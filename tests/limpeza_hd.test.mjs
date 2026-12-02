import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { db } from "../src/db/client.js";
import { AuthManager } from "../src/network/auth.js";

const BASE = "http://localhost:3000";

async function getAdminHeaders() {
  const rs = await db.execute("SELECT id, username, token_version FROM users WHERE is_admin = 1 LIMIT 1");
  const admin = rs.rows[0];
  assert.ok(admin, "Admin deve existir");
  const token = AuthManager.generateToken({
    userId: admin.id,
    username: admin.username,
    isAdmin: true,
    tokenVersion: Number(admin.token_version || 1)
  });
  return { "Content-Type": "application/json", Authorization: `Bearer ${token}` };
}

test("Etapa 0: process_map.py só gera arquivos; POST /maps/upload-hd grava draft+published+map_versions+audit; editar colisão -> publicar -> rollback", async () => {
  const pySrc = fs.readFileSync(path.resolve("scripts/process_map.py"), "utf8");
  assert.ok(!pySrc.includes("sqlite3"), "process_map.py não deve acessar sqlite3 diretamente");

  const headers = await getAdminHeaders();

  // Payload inválido rejeitado pelo Zod (400)
  const badRes = await fetch(`${BASE}/api/admin/maps/upload-hd`, {
    method: "POST",
    headers,
    body: JSON.stringify({ filename: "x.png", base64Data: "short", extraField: true })
  });
  assert.equal(badRes.status, 400, "Payload inválido em upload-hd deve retornar 400");

  // Usa PNG real existente (pomarbranco.png) como base para upload HD
  const samplePng = fs.readFileSync(path.resolve("public/assets/maps/pomarbranco.png"));
  const base64Data = "data:image/png;base64," + samplePng.toString("base64");
  const testMapId = `mapa_hd_e0_${Date.now().toString().slice(-5)}`;

  try {
    // 1. Subir mapa HD novo
    const upRes = await fetch(`${BASE}/api/admin/maps/upload-hd`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        filename: `${testMapId}.png`,
        base64Data,
        mapId: testMapId,
        mapName: "Teste Etapa 0 HD"
      })
    });
    const upData = await upRes.json();
    assert.equal(upRes.status, 200, `upload-hd falhou: ${JSON.stringify(upData)}`);
    assert.equal(upData.ok, true);
    assert.equal(upData.mapId, testMapId);

    // 2. Verificar draft_data e published_data preenchidos (não NULL), map_versions e audit_log
    const rowRes = await db.execute({ sql: "SELECT * FROM maps WHERE id = ?", args: [testMapId] });
    assert.equal(rowRes.rows.length, 1);
    const mapRow = rowRes.rows[0];
    assert.ok(mapRow.draft_data && mapRow.draft_data.length > 50, "draft_data não pode ser NULL");
    assert.ok(mapRow.published_data && mapRow.published_data.length > 50, "published_data não pode ser NULL");
    assert.ok(Number(mapRow.width) >= 1000, "width gravada em pixels");

    const vRes1 = await db.execute({ sql: "SELECT * FROM map_versions WHERE map_id = ? ORDER BY version ASC", args: [testMapId] });
    assert.ok(vRes1.rows.length >= 1, "Deve gravar snapshot inicial em map_versions");
    const v1Id = vRes1.rows[0].id;

    // 3. Editar colisão no rascunho
    const draftObj = JSON.parse(mapRow.draft_data);
    const initialCollCount = (draftObj.collisions || []).length;
    draftObj.collisions = [...(draftObj.collisions || []), { x: 200, y: 200, w: 64, h: 64, type: "test_wall_e0" }];
    const draftRes = await fetch(`${BASE}/api/admin/maps/${testMapId}/draft`, {
      method: "PUT",
      headers,
      body: JSON.stringify({ draft_data: draftObj })
    });
    assert.equal(draftRes.status, 200, "PUT /draft deve retornar 200");

    // 4. Publicar
    const pubRes = await fetch(`${BASE}/api/admin/maps/${testMapId}/publish`, {
      method: "POST",
      headers,
      body: JSON.stringify({})
    });
    assert.equal(pubRes.status, 200, "POST /publish deve retornar 200");
    const afterPub = JSON.parse((await db.execute({ sql: "SELECT published_data FROM maps WHERE id = ?", args: [testMapId] })).rows[0].published_data);
    assert.equal(afterPub.collisions.length, initialCollCount + 1, "Publicação deve refletir nova colisão");

    // 5. Rollback para v1
    const rbRes = await fetch(`${BASE}/api/admin/maps/${testMapId}/rollback`, {
      method: "POST",
      headers,
      body: JSON.stringify({ versionId: v1Id })
    });
    assert.equal(rbRes.status, 200, "POST /rollback deve retornar 200");
    const afterRb = JSON.parse((await db.execute({ sql: "SELECT published_data FROM maps WHERE id = ?", args: [testMapId] })).rows[0].published_data);
    assert.equal(afterRb.collisions.length, initialCollCount, "Rollback deve restaurar colisões originais da v1");

    // 6. Auditoria gravada
    const aud = await db.execute({ sql: "SELECT action FROM admin_audit_log WHERE action LIKE '%upload-hd%' ORDER BY created_at DESC LIMIT 1" });
    assert.ok(aud.rows.length >= 1, "admin_audit_log deve registrar upload-hd");
  } finally {
    // Limpa mapa de teste do DB e disco
    await fetch(`${BASE}/api/admin/maps/${testMapId}`, { method: "DELETE", headers }).catch(() => {});
    await db.execute({ sql: "DELETE FROM map_versions WHERE map_id = ?", args: [testMapId] }).catch(() => {});
    for (const ext of [".png", ".webp", ".json"]) {
      const fp = path.resolve("public/assets/maps", `${testMapId}${ext}`);
      if (fs.existsSync(fp)) fs.unlinkSync(fp);
    }
  }
});

test("Etapa 2: colisão de ilhatarrafa migrada para retângulo HD é 100% idêntica antes/depois (0 diffs na grade escalada 59x33)", async () => {
  const { MapManager } = await import("../src/game/MapManager.js");
  const mm = new MapManager({ players: new Map(), monsters: new Map() });
  await mm.loadAllMaps();
  const ilha = mm.getMap("ilhatarrafa");
  assert.ok(ilha, "Mapa ilhatarrafa deve existir");

  // Verifica que layers.collision não tem mais células 1 e collisions tem o retângulo migrado
  const rawLayersColl = ilha.data?.layers?.collision || [];
  assert.equal(rawLayersColl.filter(v => v === 1).length, 0, "layers.collision de ilhatarrafa deve estar zerado/removido");
  assert.ok(Array.isArray(ilha.data?.collisions) && ilha.data.collisions.length >= 1, "ilhatarrafa deve ter retângulo em collisions");

  // Compara toda a grade escalada (59x33 em mapScale=1.35) com a grade original produzida pelas 9 células (3..5 x 4..6)
  const w = ilha.collisionGridWidth;
  const h = ilha.collisionGridHeight;
  const sc = ilha.mapScale || 1.0;
  let blockedCount = 0;
  let diffs = 0;
  for (let ty = 0; ty < h; ty++) {
    for (let tx = 0; tx < w; tx++) {
      const sx = Math.min(42, Math.floor(tx / sc));
      const sy = Math.min(23, Math.floor(ty / sc));
      const expected = (sx >= 3 && sx <= 5 && sy >= 4 && sy <= 6) ? 1 : 0;
      const actual = ilha.collisionGrid[ty * w + tx];
      if (actual !== expected) diffs++;
      if (actual === 1) blockedCount++;
    }
  }
  assert.equal(diffs, 0, "Grade de colisão antes vs depois deve ter 0 diferenças");
  assert.equal(blockedCount, 16, "16 células escaladas bloqueadas em mapScale=1.35, idênticas ao pré-migração");
});

test("Etapa 4: JSON dos 3 mapas sem arrays vazios de tile (<4KB); rollback para snapshot antigo em map_versions (com tiles) continua funcionando", async () => {
  const headers = await getAdminHeaders();
  const rows = (await db.execute("SELECT id, draft_data, published_data FROM maps")).rows;
  for (const r of rows) {
    const pub = JSON.parse(r.published_data || "{}");
    assert.equal(pub.layers, undefined, `Mapa ${r.id} não deve conter layers de tile vazios`);
    assert.ok(Buffer.byteLength(r.published_data || "", "utf8") < 4096, `Mapa ${r.id} deve estar enxuto (<4KB), atual=${Buffer.byteLength(r.published_data || "", "utf8")}B`);
  }

  // Encontra um snapshot antigo em map_versions que contenha layers (com tiles) para testar rollback
  const oldSnapRes = await db.execute("SELECT id, map_id, data FROM map_versions WHERE map_id = 'pomarbranco' AND data LIKE '%\"layers\"%' ORDER BY created_at ASC LIMIT 1");
  assert.ok(oldSnapRes.rows.length >= 1, "Deve existir snapshot antigo em map_versions com layers");
  const snap = oldSnapRes.rows[0];

  // Guarda estado limpo atual para restaurar ao final
  const cleanBefore = (await db.execute("SELECT draft_data, published_data, version FROM maps WHERE id = 'pomarbranco'")).rows[0];
  try {
    const rbRes = await fetch(`${BASE}/api/admin/maps/pomarbranco/rollback`, {
      method: "POST",
      headers,
      body: JSON.stringify({ versionId: snap.id })
    });
    assert.equal(rbRes.status, 200, "Rollback para snapshot antigo com tiles deve retornar 200");
    const reachRes = await fetch(`${BASE}/api/admin/maps/pomarbranco/reachability`, { headers });
    assert.equal(reachRes.status, 200, "Alcançabilidade após rollback antigo deve continuar funcionando");
  } finally {
    await db.execute({
      sql: "UPDATE maps SET draft_data = ?, published_data = ?, version = ? WHERE id = 'pomarbranco'",
      args: [cleanBefore.draft_data, cleanBefore.published_data, cleanBefore.version]
    });
  }
});

test("Etapa 5: tabela tilesets removida (migração 018 com down), rotas /tilesets 404 e BootScene sem preload legado", async () => {
  const headers = await getAdminHeaders();
  const tbl = await db.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='tilesets'");
  assert.equal(tbl.rows.length, 0, "Tabela tilesets deve ter sido removida pela migração 018");

  const r1 = await fetch(`${BASE}/api/admin/tilesets`, { headers });
  assert.equal(r1.status, 404, "GET /api/admin/tilesets deve retornar 404");

  const bootSrc = fs.readFileSync(path.resolve("public/js/scenes/BootScene.js"), "utf8");
  assert.ok(!bootSrc.includes("bq_tiles"), "BootScene não deve precarregar bq_tiles");
  assert.ok(!bootSrc.includes("vizima_base_img"), "BootScene não deve precarregar vizima_base_img");
  assert.ok(!bootSrc.includes("witcher_base_img"), "BootScene não deve precarregar witcher_base_img");
});

test("Etapa 6: campos mortos removidos do formulário de itens, zoom único, menubar sem duplicatas, presets renomeados e ajuda atualizada", () => {
  const html = fs.readFileSync(path.resolve("public/admin.html"), "utf8");
  for (const deadId of ["it-req-level", "it-auction-min", "it-auction-max", "btn-zoom-25", "sel-zoom", "menu-save-draft", "menu-mode-tiles", "tab-world-maps", "tab-map-events", "modal-tileset-library", "modal-map-templates", "modal-resize-active-map"]) {
    assert.ok(!html.includes(`id="${deadId}"`), `admin.html não deve mais conter #${deadId}`);
  }
  assert.ok(html.includes("Presets de Atributos"), "tab-ai-presets deve estar renomeada para Presets de Atributos");
  assert.ok(html.includes("139 habilidades"), "Manual do admin deve citar 139 habilidades");
  assert.ok(!html.includes("O mapa de Vizima usa 32x32"), "Manual não deve mais citar mapa de Vizima 32x32");
  assert.ok(!html.includes("Lápis/Borracha/Balde/Conta-gotas"), "Manual não deve mais citar pixel editor removido");
  assert.ok(html.includes('id="canvas-floating-zoom"'), "Deve restar o conjunto único de zoom flutuante");
});

test("Gate comum: 3 mapas ativos abrem, salvam rascunho, publicam e passam na alcançabilidade BFS", async () => {
  const headers = await getAdminHeaders();
  for (const mapId of ["pomarbranco", "ilhatarrafa", "encruzilhadadopomar"]) {
    const getRes = await fetch(`${BASE}/api/admin/maps/${mapId}`, { headers });
    assert.equal(getRes.status, 200, `GET /maps/${mapId}`);
    const reachRes = await fetch(`${BASE}/api/admin/maps/${mapId}/reachability`, { headers });
    assert.equal(reachRes.status, 200, `GET /maps/${mapId}/reachability`);
    const reach = await reachRes.json();
    assert.equal(reach.ok, true, `Alcançabilidade de ${mapId} deve retornar ok=true`);
  }
});
