/**
 * scripts/migration_002_normalize_legacy.js
 * Migração 002: converte APENAS dados legados que possuem handler real implementado no servidor:
 *   - items: item_swallow, item_energy_pot, item_thunderbolt -> formato array UseEffectSchema
 *   - monsters: bruxaquatica (rule.action = "teleport" -> rule.actions = [{ type: "teleport" }])
 *
 * Modos:
 *   node scripts/migration_002_normalize_legacy.js --dry-run
 *   node scripts/migration_002_normalize_legacy.js --up
 *   node scripts/migration_002_normalize_legacy.js --down
 */
import fs from "fs";
import path from "path";
import { db } from "../src/db/client.js";

const MIGRATION_VERSION = "002_normalize_implemented_legacy_json";

const ITEM_CONVERSIONS = {
  item_swallow: {
    legacy: '{"heal": 180}',
    normalized: JSON.stringify([{ action: "healHp", amount: 180 }])
  },
  item_energy_pot: {
    legacy: '{"energy": 100}',
    normalized: JSON.stringify([{ action: "healEnergy", amount: 100 }])
  },
  item_thunderbolt: {
    legacy: '{"buff": "thunderbolt", "ms": 30000, "attack": 15}',
    normalized: JSON.stringify([{ action: "applyBuff", buff: "thunderbolt", durationMs: 30000, amount: 15 }])
  }
};

function convertMonsterRuleUp(rawStr) {
  const obj = JSON.parse(rawStr);
  if (!Array.isArray(obj.rules)) return rawStr;
  let changed = false;
  const newRules = obj.rules.map((r) => {
    if (r.action === "teleport" && !Array.isArray(r.actions)) {
      changed = true;
      const { action, description, ...rest } = r;
      return { ...rest, actions: [{ type: "teleport" }] };
    }
    return r;
  });
  return changed ? JSON.stringify({ ...obj, rules: newRules }) : rawStr;
}

function convertMonsterRuleDown(rawStr) {
  const obj = JSON.parse(rawStr);
  if (!Array.isArray(obj.rules)) return rawStr;
  let changed = false;
  const newRules = obj.rules.map((r) => {
    if (Array.isArray(r.actions) && r.actions.length === 1 && r.actions[0]?.type === "teleport") {
      changed = true;
      const { actions, ...rest } = r;
      return { ...rest, action: "teleport", description: "Mergulha na lama e ressurge pelas costas da presa." };
    }
    return r;
  });
  return changed ? JSON.stringify({ ...obj, rules: newRules }) : rawStr;
}

async function computePlan(direction = "up") {
  const plan = [];

  for (const [id, conv] of Object.entries(ITEM_CONVERSIONS)) {
    const res = await db.execute({ sql: "SELECT id, use_effect FROM items WHERE id = ?", args: [id] });
    if (res.rows.length === 0) continue;
    const before = res.rows[0].use_effect;
    const after = direction === "up" ? conv.normalized : conv.legacy;
    if (before !== after) {
      plan.push({ table: "items", id, field: "use_effect", before, after });
    }
  }

  const monRes = await db.execute({ sql: "SELECT id, special_behaviors FROM monsters WHERE id = 'bruxaquatica'" });
  if (monRes.rows.length > 0 && monRes.rows[0].special_behaviors) {
    const before = monRes.rows[0].special_behaviors;
    const after = direction === "up" ? convertMonsterRuleUp(before) : convertMonsterRuleDown(before);
    if (before !== after) {
      plan.push({ table: "monsters", id: "bruxaquatica", field: "special_behaviors", before, after });
    }
  }

  return plan;
}

const mode = process.argv.includes("--up") ? "up" : (process.argv.includes("--down") ? "down" : "dry-run");
const plan = await computePlan(mode === "down" ? "down" : "up");

console.log(`=== MIGRATION ${MIGRATION_VERSION} [${mode.toUpperCase()}] ===`);
console.log(`Linhas a alterar: ${plan.length}`);
for (const p of plan) {
  console.log(`\n[${p.table}.${p.field}] id=${p.id}`);
  console.log(`  ANTES : ${p.before}`);
  console.log(`  DEPOIS: ${p.after}`);
}

if (mode === "dry-run") {
  console.log("\n[DRY-RUN] Nenhuma alteração gravada no banco.");
  process.exit(0);
}

if (mode === "up") {
  const backupsDir = path.resolve("database/backups");
  fs.mkdirSync(backupsDir, { recursive: true });
  const ts = new Date().toISOString().replace(/[-:T.Z]/g, "").slice(0, 14);
  const backupPath = path.join(backupsDir, `local_pre_mig002_${ts}.db`);
  fs.copyFileSync(path.resolve("database/local.db"), backupPath);
  console.log(`\n[BACKUP] Criado em ${backupPath}`);

  for (const p of plan) {
    await db.execute({
      sql: `UPDATE ${p.table} SET ${p.field} = ? WHERE id = ?`,
      args: [p.after, p.id]
    });
  }
  await db.execute({
    sql: "INSERT OR IGNORE INTO schema_migrations (version, description) VALUES (?, ?)",
    args: [MIGRATION_VERSION, "Normaliza use_effect dos 3 itens implementados e rule.actions da bruxaquatica"]
  });
  console.log(`[UP] Migração ${MIGRATION_VERSION} aplicada (${plan.length} linhas).`);
} else if (mode === "down") {
  for (const p of plan) {
    await db.execute({
      sql: `UPDATE ${p.table} SET ${p.field} = ? WHERE id = ?`,
      args: [p.after, p.id]
    });
  }
  await db.execute({
    sql: "DELETE FROM schema_migrations WHERE version = ?",
    args: [MIGRATION_VERSION]
  });
  console.log(`[DOWN] Reversão concluída (${plan.length} linhas restauradas).`);
}

process.exit(0);
