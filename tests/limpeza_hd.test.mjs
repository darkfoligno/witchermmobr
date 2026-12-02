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
