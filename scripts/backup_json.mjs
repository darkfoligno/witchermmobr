import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { db } from "../src/db/client.js";
import { isR2Enabled, uploadBackupToR2 } from "../src/storage/mediaStorage.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");

// Fase 3.5 (Item B): Campos sensíveis NUNCA incluídos no backup JSON
const REDACTED_USER_COLS = new Set([
  "password_hash",
  "reset_token",
  "reset_token_expires_at",
  "token_version"
]);

/**
 * Exporta todas as tabelas do banco em formato JSON estruturado (Fase 2.7 / 3.5B).
 * Remove estritamente password_hash, reset_token, reset_token_expires_at e token_version.
 */
export async function exportDatabaseBackupJson() {
  const tablesRes = await db.execute(
    "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name ASC"
  );
  const tables = {};
  const counts = {};

  for (const row of tablesRes.rows) {
    const tableName = String(row.name);
    if (!/^[a-zA-Z0-9_]+$/.test(tableName)) continue;
    const res = await db.execute(`SELECT * FROM ${tableName}`);
    if (tableName === "users") {
      const sanitized = res.rows.map((u) => {
        const clean = {};
        for (const [k, v] of Object.entries(u)) {
          if (!REDACTED_USER_COLS.has(k)) clean[k] = v;
        }
        return clean;
      });
      tables[tableName] = sanitized;
      counts[tableName] = sanitized.length;
    } else {
      tables[tableName] = res.rows;
      counts[tableName] = res.rows.length;
    }
  }

  return {
    exportedAt: new Date().toISOString(),
    tableCount: Object.keys(tables).length,
    counts,
    tables
  };
}

export async function runScheduledBackupToDisk(maxKeep = 7) {
  const payload = await exportDatabaseBackupJson();
  const stamp = new Date().toISOString().replace(/[-:T]/g, "").slice(0, 14);
  const filename = `backup_${stamp}.json`;
  const jsonStr = JSON.stringify(payload);

  // Fase 2.5 (Item E): Envia para Cloudflare R2 quando configurado (retenção das últimas 7)
  if (isR2Enabled()) {
    const r2Res = await uploadBackupToR2(filename, jsonStr, maxKeep);
    return {
      filename,
      storage: "r2",
      url: r2Res.url,
      retainedCount: r2Res.retainedCount,
      tableCount: payload.tableCount,
      counts: payload.counts
    };
  }

  console.warn("⚠️ [Backup] R2 não configurado: backup salvo apenas em disco local (não persiste em produção).");
  const backupDir = path.join(rootDir, "database", "backups");
  if (!fs.existsSync(backupDir)) fs.mkdirSync(backupDir, { recursive: true });

  // Fase 3.5 (Item B): Garante checkpoint WAL consistente e snapshot .db via VACUUM INTO quando SQLite local
  const url = process.env.TURSO_DATABASE_URL || "file:./database/local.db";
  let sqliteSnapshotPath = null;
  if (url.startsWith("file:")) {
    try {
      await db.execute("PRAGMA wal_checkpoint(TRUNCATE)");
      const dbSnap = path.join(backupDir, `backup_${stamp}.db`);
      if (fs.existsSync(dbSnap)) fs.unlinkSync(dbSnap);
      await db.execute({ sql: "VACUUM INTO ?", args: [dbSnap] });
      sqliteSnapshotPath = dbSnap;

      const dbBackups = fs.readdirSync(backupDir).filter((f) => f.startsWith("backup_") && f.endsWith(".db")).sort().reverse();
      for (const oldDb of dbBackups.slice(maxKeep)) {
        try { fs.unlinkSync(path.join(backupDir, oldDb)); } catch {}
      }
    } catch (err) {
      console.warn("[Backup] Aviso ao executar VACUUM INTO:", err.message);
    }
  }

  const filePath = path.join(backupDir, filename);
  fs.writeFileSync(filePath, jsonStr, "utf8");

  // Retém apenas os últimos `maxKeep` backups JSON
  const jsonBackups = fs
    .readdirSync(backupDir)
    .filter((f) => f.startsWith("backup_") && f.endsWith(".json"))
    .sort()
    .reverse();

  for (const oldFile of jsonBackups.slice(maxKeep)) {
    try {
      fs.unlinkSync(path.join(backupDir, oldFile));
    } catch {}
  }

  return { filename, storage: "local", filePath, sqliteSnapshotPath, tableCount: payload.tableCount, counts: payload.counts };
}

// Execução direta via CLI: node scripts/backup_json.mjs
if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const res = await runScheduledBackupToDisk();
  console.log(`[Backup JSON] Gerado ${res.filename} (${res.tableCount} tabelas) em ${res.filePath || res.url}`);
  process.exit(0);
}
