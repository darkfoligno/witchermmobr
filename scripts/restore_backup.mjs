/**
 * Fase 3.5 (Item B): Restaura um backup JSON gerado por scripts/backup_json.mjs
 * em um banco SQLite vazio temporário (ou destino especificado via --target).
 *
 * Uso: node scripts/restore_backup.mjs --input database/backups/backup_XXXX.json --target database/backups/test_restore.db
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createClient } from "@libsql/client";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");

export async function restoreBackupJson({ inputPath, targetDbPath, schemaSourceDbPath = path.join(rootDir, "database", "local.db") }) {
  if (!fs.existsSync(inputPath)) {
    throw new Error(`Arquivo de backup não encontrado: ${inputPath}`);
  }
  const backup = JSON.parse(fs.readFileSync(inputPath, "utf8"));
  if (!backup || typeof backup.tables !== "object") {
    throw new Error("Formato de backup JSON inválido (campo tables ausente).");
  }

  if (fs.existsSync(targetDbPath)) fs.unlinkSync(targetDbPath);
  const targetDir = path.dirname(targetDbPath);
  if (!fs.existsSync(targetDir)) fs.mkdirSync(targetDir, { recursive: true });

  const schemaSrc = createClient({ url: `file:${schemaSourceDbPath}` });
  const ddlRows = (await schemaSrc.execute(
    "SELECT type, name, sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY CASE type WHEN 'table' THEN 1 WHEN 'index' THEN 2 ELSE 3 END"
  )).rows;
  if (typeof schemaSrc.close === "function") schemaSrc.close();

  const target = createClient({ url: `file:${targetDbPath}` });
  try {
    await target.execute("PRAGMA foreign_keys = OFF");
    for (const ddl of ddlRows) {
      await target.execute(String(ddl.sql));
    }

    let restoredRows = 0;
    for (const [tableName, rows] of Object.entries(backup.tables)) {
      if (!Array.isArray(rows) || rows.length === 0) continue;
      if (!/^[a-zA-Z0-9_]+$/.test(tableName)) continue;

      const colsInfo = (await target.execute(`PRAGMA table_info(${tableName})`)).rows;
      const validCols = new Set(colsInfo.map((c) => String(c.name)));
      const notNullCols = colsInfo.filter((c) => c.notnull && c.dflt_value === null).map((c) => String(c.name));

      const stmts = [];
      for (const row of rows) {
        const keys = Object.keys(row).filter((k) => validCols.has(k));
        const values = keys.map((k) => row[k]);
        // Preenche colunas NOT NULL redigidas (ex: users.password_hash) com placeholder seguro no restore
        for (const reqCol of notNullCols) {
          if (!keys.includes(reqCol)) {
            keys.push(reqCol);
            values.push("__RESTORED_REQUIRE_RESET__");
          }
        }
        if (keys.length === 0) continue;
        const placeholders = keys.map(() => "?").join(", ");
        stmts.push({
          sql: `INSERT INTO ${tableName} (${keys.join(", ")}) VALUES (${placeholders})`,
          args: values
        });
      }
      if (stmts.length > 0) {
        await target.batch(stmts, "write");
        restoredRows += stmts.length;
      }
    }

    await target.execute("PRAGMA foreign_keys = ON");
    return { targetDbPath, tableCount: Object.keys(backup.tables).length, restoredRows };
  } finally {
    if (typeof target.close === "function") target.close();
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const args = process.argv.slice(2);
  const getArg = (flag) => {
    const idx = args.indexOf(flag);
    return idx >= 0 ? args[idx + 1] : null;
  };
  const inputPath = getArg("--input");
  const targetDbPath = getArg("--target") || path.join(rootDir, "database", "backups", "restored_temp.db");
  if (!inputPath) {
    console.error("Uso: node scripts/restore_backup.mjs --input <backup.json> [--target <db_path>]");
    process.exit(1);
  }
  const res = await restoreBackupJson({ inputPath: path.resolve(inputPath), targetDbPath: path.resolve(targetDbPath) });
  console.log(`[Restore Backup] Restaurado ${res.restoredRows} linhas (${res.tableCount} tabelas) em ${res.targetDbPath}`);
  process.exit(0);
}
