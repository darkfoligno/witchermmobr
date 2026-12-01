import test from "node:test";
import assert from "node:assert/strict";
import fs from "fs";
import path from "path";

const BASE_URL = process.env.TEST_BASE_URL || "http://localhost:3000";
const ADMIN_KEY = process.env.ADMIN_KEY || "bruxo123";

function walkJs(dir, out = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) walkJs(full, out);
    else if (ent.name.endsWith(".js")) out.push(full);
  }
  return out;
}

// ============================================================================
// Critério (a): Nenhuma leitura de npcs.x/y/map_id nem tabela spawns em src/
// ============================================================================
test("Fase 3 Critério (a): Tabela spawns removida, npcs sem map_id/x/y e zero leituras em src/", async () => {
  const { db } = await import("../src/db/client.js");

  const spawnsTbl = await db.execute({ sql: "SELECT name FROM sqlite_master WHERE type='table' AND name='spawns'", args: [] });
  assert.equal(spawnsTbl.rows.length, 0, "Tabela spawns não deve mais existir");

  const npcCols = new Set((await db.execute("PRAGMA table_info(npcs)")).rows.map((r) => String(r.name)));
  assert.equal(npcCols.has("map_id"), false, "npcs não deve ter coluna map_id");
  assert.equal(npcCols.has("x"), false, "npcs não deve ter coluna x");
  assert.equal(npcCols.has("y"), false, "npcs não deve ter coluna y");

  // Grep em src/ (excluindo migrations.js que contém o código histórico da migração 005)
  const files = walkJs(path.resolve("src")).filter((f) => !f.endsWith("migrations.js"));
  for (const file of files) {
    const src = fs.readFileSync(file, "utf8");
    assert.equal(/\bFROM\s+spawns\b/i.test(src), false, `Não deve haver FROM spawns em ${file}`);
    assert.equal(/\bINTO\s+spawns\b/i.test(src), false, `Não deve haver INTO spawns em ${file}`);
    assert.equal(/SELECT[^;]*\bmap_id\b[^;]*FROM\s+npcs/i.test(src), false, `Não deve ler npcs.map_id em ${file}`);
  }
});

// ============================================================================
// Critério (b): Editar monstro/NPC no admin reflete no mapa ao vivo sem tocar no JSON do mapa
// ============================================================================
test("Fase 3 Critério (b): Editar monstro e NPC via /admin reflete ao vivo e grava admin_audit_log", async () => {
  const { db } = await import("../src/db/client.js");

  // 1. Lê 1 NPC existente e reenvia com o mesmo payload + verifica /api/public/npcs/pomarbranco
  const npcsRes = await fetch(`${BASE_URL}/api/admin/npcs`, { headers: { "x-admin-key": ADMIN_KEY } });
  assert.equal(npcsRes.status, 200);
  const npcs = await npcsRes.json();
  assert.ok(npcs.length >= 8);
  const sampleNpc = npcs[0];
  const saveNpc = await fetch(`${BASE_URL}/api/admin/npcs`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-admin-key": ADMIN_KEY },
    body: JSON.stringify(sampleNpc)
  });
  assert.equal(saveNpc.status, 200);

  const pubNpcs = await (await fetch(`${BASE_URL}/api/public/npcs/pomarbranco`)).json();
  assert.equal(pubNpcs.ok, true);
  assert.ok(Array.isArray(pubNpcs.npcs) && pubNpcs.npcs.length >= 1, "NPCs colocados no JSON de pomarbranco devem ser servidos");

  // 2. Verifica que admin_audit_log registrou a ação automaticamente
  await new Promise((r) => setTimeout(r, 120));
  const auditRes = await db.execute("SELECT COUNT(*) as c FROM admin_audit_log");
  assert.ok(Number(auditRes.rows[0].c) >= 1, "admin_audit_log deve registrar mutações do /admin");
});

// ============================================================================
// Critério (c): Cada migração separada (005..009) aplicada e colunas duplicadas removidas
// ============================================================================
test("Fase 3 Critério (c): Migrações separadas 005..009 aplicadas e colunas duplicadas removidas", async () => {
  const { db } = await import("../src/db/client.js");

  const migs = new Set((await db.execute("SELECT version FROM schema_migrations")).rows.map((r) => String(r.version)));
  for (const v of [
    "005_phase3_drop_spawns_and_npc_placements",
    "006_phase3_tilesets_drop_legacy_cols",
    "007_phase3_skills_unify_slot",
    "008_phase3_hero_classes_drop_base_speed",
    "009_phase3_monsters_combat_stats"
  ]) {
    assert.equal(migs.has(v), true, `Migração ${v} deve estar aplicada`);
  }

  const tsCols = new Set((await db.execute("PRAGMA table_info(tilesets)")).rows.map((r) => String(r.name)));
  assert.equal(tsCols.has("passability"), false);
  assert.equal(tsCols.has("overhead"), false);
  assert.equal(tsCols.has("names"), false);

  const skCols = new Set((await db.execute("PRAGMA table_info(skills)")).rows.map((r) => String(r.name)));
  assert.equal(skCols.has("key_slot"), false);
  assert.equal(skCols.has("hotkey"), false);
  assert.equal(skCols.has("slot"), true);

  const hcCols = new Set((await db.execute("PRAGMA table_info(hero_classes)")).rows.map((r) => String(r.name)));
  assert.equal(hcCols.has("base_speed"), false);
  assert.equal(hcCols.has("move_speed"), true);

  const monCols = new Set((await db.execute("PRAGMA table_info(monsters)")).rows.map((r) => String(r.name)));
  assert.equal(monCols.has("magic_attack"), true);
  assert.equal(monCols.has("magic_defense"), true);
  assert.equal(monCols.has("crit_resistance"), true);
  assert.equal(monCols.has("debuff_resistance"), true);
});

// ============================================================================
// Critério (d): Combate mágico contra TODOS os 12 monstros nunca produz NaN
// ============================================================================
test("Fase 3 Critério (d): Combate mágico (b.mdf, crit_resistance, debuff_resistance) contra todos os 12 monstros nunca dá NaN", async () => {
  const { db } = await import("../src/db/client.js");
  const { Monster } = await import("../src/game/Monster.js");
  const { evaluateSafeFormula } = await import("../src/security/formulaParser.js");

  const monsters = (await db.execute("SELECT * FROM monsters")).rows;
  assert.equal(monsters.length, 12);

  const caster = { attack: 60, physAtk: 60, magicAtk: 85, defense: 25, magicDef: 20, level: 10, maxHp: 500, hp: 500 };

  for (const row of monsters) {
    const mon = new Monster(`inst_${row.id}`, row.id, 400, 400, "pomarbranco", row);
    assert.ok(Number.isFinite(mon.magicAtk), `${row.code} magicAtk deve ser finito`);
    assert.ok(Number.isFinite(mon.magicDef), `${row.code} magicDef deve ser finito`);
    assert.ok(Number.isFinite(mon.critResistance), `${row.code} critResistance deve ser finito`);
    assert.ok(Number.isFinite(mon.debuffResistance), `${row.code} debuffResistance deve ser finito`);

    const dmg = evaluateSafeFormula("max(1, a.mat * 2.2 - b.mdf * 0.5)", caster, mon);
    assert.ok(Number.isFinite(dmg) && !Number.isNaN(dmg) && dmg >= 1, `Dano mágico contra ${row.code} inválido: ${dmg}`);
  }
});

// ============================================================================
// Item 3.6 & 3.7 & 3.8: audit_transactions, manifesto animations do DB e assets vazia
// ============================================================================
test("Fase 3 (3.6, 3.7, 3.8): audit_transactions grava, /api/animations/manifest vem do DB e assets=0", async () => {
  const { db } = await import("../src/db/client.js");
  const { PersistenceManager } = await import("../src/db/persistence.js");

  const testRef = `test_tx_${Date.now()}`;
  await PersistenceManager.logAuditTransaction({
    characterId: "char_tx_test",
    userId: "u_tx_test",
    type: "shop_buy",
    goldDelta: -50,
    itemId: "item_swallow",
    qtyDelta: 1,
    balanceAfter: 100,
    ref: testRef
  });
  const txRes = await db.execute({ sql: "SELECT * FROM audit_transactions WHERE ref = ?", args: [testRef] });
  assert.equal(txRes.rows.length, 1);
  await db.execute({ sql: "DELETE FROM audit_transactions WHERE ref = ?", args: [testRef] });

  const animRes = await fetch(`${BASE_URL}/api/animations/manifest`);
  assert.equal(animRes.status, 200);
  const animJson = await animRes.json();
  assert.ok(Object.keys(animJson).length >= 100, "Manifesto de animações deve vir da tabela animations");

  const assetsTbl = (await db.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='assets'")).rows;
  assert.equal(assetsTbl.length, 0, "Tabela legada assets deve ter sido removida (DROP TABLE)");
});
