/**
 * scripts/migration_003_items_status_and_monsters.js
 * Migração 003:
 *  1. Adiciona coluna items.status TEXT NOT NULL DEFAULT 'active'
 *  2. Converte os 4 itens de cura ao longo do tempo (food_bread, food_water, food_wine_toussaint, pot_swallow)
 *     para o formato array UseEffectSchema [{ action: "healOverTime", hpPerSec, durationMs }] e status='active'.
 *  3. Marca os 48 itens restantes sem handler (incluindo tool_torch, que não tem sistema de luz) como status='unimplemented'.
 *  4. Converte special_behaviors de grifo (teleport + buff_speed) e urso (buff_defense) para rule.actions[]
 *     e remove 'water' de afogador.immunities.
 *
 * Modos: --dry-run | --up | --down
 */
import fs from "fs";
import path from "path";
import { db } from "../src/db/client.js";
import { UseEffectSchema, validateWithSchema } from "../src/security/schemas.js";

const MIGRATION_VERSION = "003_items_status_hot_and_monster_buffs";

const HOT_ITEMS = {
  food_bread: {
    legacy: '{"effect":"heal_over_time","hp_per_sec":10,"duration":10000}',
    normalized: JSON.stringify([{ action: "healOverTime", hpPerSec: 10, durationMs: 10000 }])
  },
  food_water: {
    legacy: '{"effect":"heal_over_time","hp_per_sec":8,"duration":10000}',
    normalized: JSON.stringify([{ action: "healOverTime", hpPerSec: 8, durationMs: 10000 }])
  },
  food_wine_toussaint: {
    legacy: '{"effect":"heal_over_time","hp_per_sec":20,"duration":15000}',
    normalized: JSON.stringify([{ action: "healOverTime", hpPerSec: 20, durationMs: 15000 }])
  },
  pot_swallow: {
    legacy: '{"effect":"heal_over_time","hp_per_sec":30,"duration":6000}',
    normalized: JSON.stringify([{ action: "healOverTime", hpPerSec: 30, durationMs: 6000 }])
  }
};

const MONSTER_UPDATES = {
  grifo: {
    normalized: JSON.stringify({
      description: "Monstro lendário predador com asas colossais e bico cortante de águia.",
      rules: [
        { trigger: "onTimer", intervalMs: 12000, actions: [{ type: "teleport" }] },
        { trigger: "onHpBelow", threshold: 30, once: true, actions: [{ type: "buff_speed", durationMs: 8000 }] }
      ]
    })
  },
  urso: {
    normalized: JSON.stringify({
      description: "Fera colossal de garras pesadas e resistência extrema a dano físico.",
      rules: [
        { trigger: "onHpBelow", threshold: 40, once: true, actions: [{ type: "buff_defense", durationMs: 8000 }] }
      ]
    })
  },
  afogador: {
    normalized: JSON.stringify({
      immunities: [],
      description: "Necrófago anfíbio rápido que ataca em bando nas margens dos rios e pântanos."
    })
  }
};

const mode = process.argv.includes("--up") ? "up" : (process.argv.includes("--down") ? "down" : "dry-run");

const cols = new Set((await db.execute("PRAGMA table_info(items)")).rows.map((r) => String(r.name)));
const needsStatusCol = !cols.has("status");

const allItems = (await db.execute(`SELECT id, use_effect${needsStatusCol ? "" : ", status"} FROM items ORDER BY id`)).rows;
const hotPlan = [];
const unimplPlan = [];

for (const it of allItems) {
  if (HOT_ITEMS[it.id]) {
    const targetEff = mode === "down" ? HOT_ITEMS[it.id].legacy : HOT_ITEMS[it.id].normalized;
    if (it.use_effect !== targetEff || (!needsStatusCol && it.status !== "active")) {
      hotPlan.push({ id: it.id, before: it.use_effect, after: targetEff });
    }
    continue;
  }
  if (it.use_effect && String(it.use_effect).trim() !== "") {
    const valid = validateWithSchema(UseEffectSchema, it.use_effect, 16384).ok;
    if (!valid) {
      const targetStatus = mode === "down" ? "active" : "unimplemented";
      if (needsStatusCol || it.status !== targetStatus) {
        unimplPlan.push({ id: it.id, beforeStatus: it.status || "active", afterStatus: targetStatus });
      }
    }
  }
}

const monPlan = [];
for (const [id, spec] of Object.entries(MONSTER_UPDATES)) {
  const row = (await db.execute({ sql: "SELECT id, special_behaviors FROM monsters WHERE id = ?", args: [id] })).rows[0];
  if (!row) continue;
  if (mode !== "down" && row.special_behaviors !== spec.normalized) {
    monPlan.push({ id, before: row.special_behaviors, after: spec.normalized });
  }
}

console.log(`=== MIGRATION ${MIGRATION_VERSION} [${mode.toUpperCase()}] ===`);
console.log(`Coluna items.status necessária: ${needsStatusCol}`);
console.log(`Itens heal_over_time a converter: ${hotPlan.length} (${hotPlan.map(x => x.id).join(", ")})`);
console.log(`Itens a marcar como ${mode === "down" ? "active" : "unimplemented"}: ${unimplPlan.length}`);
console.log(`Monstros a normalizar: ${monPlan.length} (${monPlan.map(x => x.id).join(", ")})`);

if (mode === "dry-run") {
  for (const h of hotPlan) console.log(`  [HOT] ${h.id}: ${h.before} -> ${h.after}`);
  for (const m of monPlan) console.log(`  [MON] ${m.id}: ${m.after}`);
  console.log("[DRY-RUN] Nenhuma alteração gravada no banco.");
  process.exit(0);
}

if (mode === "up") {
  const backupsDir = path.resolve("database/backups");
  fs.mkdirSync(backupsDir, { recursive: true });
  const ts = new Date().toISOString().replace(/[-:T.Z]/g, "").slice(0, 14);
  const backupPath = path.join(backupsDir, `local_pre_mig003_${ts}.db`);
  fs.copyFileSync(path.resolve("database/local.db"), backupPath);
  console.log(`[BACKUP] Criado em ${backupPath}`);

  if (needsStatusCol) {
    await db.execute("ALTER TABLE items ADD COLUMN status TEXT NOT NULL DEFAULT 'active'");
  }
  for (const h of hotPlan) {
    await db.execute({ sql: "UPDATE items SET use_effect = ?, status = 'active' WHERE id = ?", args: [h.after, h.id] });
  }
  for (const u of unimplPlan) {
    await db.execute({ sql: "UPDATE items SET status = 'unimplemented' WHERE id = ?", args: [u.id] });
  }
  for (const m of monPlan) {
    await db.execute({ sql: "UPDATE monsters SET special_behaviors = ? WHERE id = ?", args: [m.after, m.id] });
  }
  await db.execute({
    sql: "INSERT OR IGNORE INTO schema_migrations (version, description) VALUES (?, ?)",
    args: [MIGRATION_VERSION, "Adiciona items.status, normaliza 4 itens HoT, marca 48 unimplemented, normaliza grifo/urso/afogador"]
  });
  console.log(`[UP] Migração ${MIGRATION_VERSION} aplicada com sucesso.`);
} else if (mode === "down") {
  for (const h of hotPlan) {
    await db.execute({ sql: "UPDATE items SET use_effect = ?, status = 'active' WHERE id = ?", args: [h.after, h.id] });
  }
  for (const u of unimplPlan) {
    await db.execute({ sql: "UPDATE items SET status = 'active' WHERE id = ?", args: [u.id] });
  }
  await db.execute({ sql: "DELETE FROM schema_migrations WHERE version = ?", args: [MIGRATION_VERSION] });
  console.log(`[DOWN] Reversão de ${MIGRATION_VERSION} concluída.`);
}

process.exit(0);
