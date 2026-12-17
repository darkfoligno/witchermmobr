import { createClient } from "@libsql/client";
import { DatabaseSync } from "node:sqlite";
import dotenv from "dotenv";

dotenv.config();

const tursoUrl = process.env.TURSO_DATABASE_URL;
const tursoToken = process.env.TURSO_AUTH_TOKEN;

if (!tursoUrl || !tursoToken || tursoUrl.startsWith("file:")) {
  console.error("❌ Defina TURSO_DATABASE_URL (libsql://...) e TURSO_AUTH_TOKEN no ambiente antes de rodar este script.");
  process.exit(1);
}

const localDb = new DatabaseSync("database/local.db", { readOnly: true });
const remoteDb = createClient({ url: tursoUrl, authToken: tursoToken });

function makeCreateIfNotExists(sql) {
  return String(sql || "")
    .replace(/^CREATE TABLE\s+(?!IF NOT EXISTS)/i, "CREATE TABLE IF NOT EXISTS ")
    .replace(/^CREATE UNIQUE INDEX\s+(?!IF NOT EXISTS)/i, "CREATE UNIQUE INDEX IF NOT EXISTS ")
    .replace(/^CREATE INDEX\s+(?!IF NOT EXISTS)/i, "CREATE INDEX IF NOT EXISTS ");
}

const BASE_TABLE_PRIORITY = [
  "users", "hero_classes", "maps", "status_effects", "items", "monsters",
  "npcs", "game_quests", "animations", "server_settings", "game_settings",
  "game_switches", "game_variables"
];

function topoSortTables(tables) {
  const byName = new Map(tables.map((t) => [t.name, t]));
  const deps = new Map();
  for (const t of tables) {
    const fks = localDb.prepare(`PRAGMA foreign_key_list("${t.name}")`).all();
    const parents = new Set();
    for (const fk of fks) {
      if (fk.table && fk.table !== t.name && byName.has(fk.table)) {
        parents.add(fk.table);
      }
    }
    deps.set(t.name, parents);
  }

  const ordered = [];
  const visited = new Set();
  const visiting = new Set();

  function visit(name) {
    if (visited.has(name) || visiting.has(name)) return;
    visiting.add(name);
    for (const parent of deps.get(name) || []) {
      visit(parent);
    }
    visiting.delete(name);
    visited.add(name);
    const tbl = byName.get(name);
    if (tbl) ordered.push(tbl);
  }

  for (const baseName of BASE_TABLE_PRIORITY) {
    if (byName.has(baseName)) visit(baseName);
  }
  for (const t of tables) visit(t.name);
  return ordered;
}

async function main() {
  await remoteDb.execute("PRAGMA foreign_keys = OFF;");

  const rawTables = localDb
    .prepare("SELECT name, sql FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
    .all();
  const tables = topoSortTables(rawTables);

  // 1. Cria primeiro a estrutura de TODAS as tabelas antes de inserir dados
  for (const tbl of tables) {
    if (!tbl.sql) continue;
    await remoteDb.execute(makeCreateIfNotExists(tbl.sql));
  }

  // 2. Insere os dados respeitando prioridade base + ordem topológica
  for (const tbl of tables) {
    if (!tbl.sql) continue;
    const rows = localDb.prepare(`SELECT * FROM "${tbl.name}"`).all();
    if (rows.length === 0) {
      console.log(`• ${tbl.name}: 0 linhas`);
      continue;
    }
    if (tbl.name === "loot_tables") {
      await remoteDb.execute("DELETE FROM loot_tables");
    }
    const cols = Object.keys(rows[0]);
    const placeholders = cols.map(() => "?").join(", ");
    const colList = cols.map((c) => `"${c}"`).join(", ");
    const insertSql = `INSERT OR REPLACE INTO "${tbl.name}" (${colList}) VALUES (${placeholders})`;

    const isConstraintErr = (e) => /SQLITE_CONSTRAINT|FOREIGN KEY|UNIQUE constraint|constraint failed/i.test(`${e?.code || ""} ${e?.message || ""}`);

    let synced = 0;
    let skipped = 0;
    const BATCH_SIZE = 100;
    for (let i = 0; i < rows.length; i += BATCH_SIZE) {
      const slice = rows.slice(i, i + BATCH_SIZE);
      const stmts = [
        { sql: "PRAGMA defer_foreign_keys = ON;", args: [] },
        ...slice.map((r) => ({ sql: insertSql, args: cols.map((c) => (r[c] === undefined ? null : r[c])) }))
      ];
      try {
        await remoteDb.batch(stmts, "write");
        synced += slice.length;
      } catch (batchErr) {
        if (!isConstraintErr(batchErr)) {
          throw batchErr;
        }
        for (const r of slice) {
          try {
            await remoteDb.execute({ sql: insertSql, args: cols.map((c) => (r[c] === undefined ? null : r[c])) });
            synced++;
          } catch (rowErr) {
            if (isConstraintErr(rowErr)) {
              skipped++;
              console.warn(`⚠️ [${tbl.name}] Linha órfã ignorada (${rowErr.message})`);
            } else {
              throw rowErr;
            }
          }
        }
      }
    }
    console.log(`✅ ${tbl.name}: ${synced} linhas sincronizadas${skipped ? ` (${skipped} órfãs ignoradas)` : ""}`);
  }

  const indexes = localDb
    .prepare("SELECT name, sql FROM sqlite_master WHERE type = 'index' AND sql IS NOT NULL AND name NOT LIKE 'sqlite_%'")
    .all();
  for (const idx of indexes) {
    await remoteDb.execute(makeCreateIfNotExists(idx.sql)).catch(() => {});
  }

  await remoteDb.execute("PRAGMA foreign_keys = ON");
  console.log("🚀 Migração completa para o Turso finalizada com sucesso!");
}

main().catch((err) => {
  console.error("❌ Erro na migração para o Turso:", err);
  process.exit(1);
});
