import fs from "fs";
import path from "path";
import { createClient } from "@libsql/client";
import dotenv from "dotenv";

dotenv.config();

const useLocalMode = String(process.env.DB_MODE || "").trim().toLowerCase() === "local" || !String(process.env.TURSO_DATABASE_URL || "").trim();
const url = useLocalMode ? "file:./database/local.db" : String(process.env.TURSO_DATABASE_URL).trim();
const authToken = useLocalMode ? "" : (process.env.TURSO_AUTH_TOKEN || "");
export const isLocalSqliteMode = url.startsWith("file:");
export const dbUrl = url;

const rawClient = createClient({
  url,
  authToken: isLocalSqliteMode ? undefined : authToken
});

// Fase 3.5 (Item A): Modo de teste DB_FAKE_LATENCY_MS (padrão 0 = desligado) para simular latência de Turso remoto
const fakeLatencyMs = Math.max(0, Number(process.env.DB_FAKE_LATENCY_MS || 0));
function sleepLatency() {
  return fakeLatencyMs > 0 ? new Promise((r) => setTimeout(r, fakeLatencyMs)) : null;
}

export const db = fakeLatencyMs > 0
  ? new Proxy(rawClient, {
      get(target, prop, receiver) {
        if (prop === "execute") {
          return async (...args) => {
            await sleepLatency();
            return target.execute(...args);
          };
        }
        if (prop === "batch") {
          return async (...args) => {
            await sleepLatency();
            return target.batch(...args);
          };
        }
        const val = Reflect.get(target, prop, receiver);
        return typeof val === "function" ? val.bind(target) : val;
      }
    })
  : rawClient;

if (fakeLatencyMs > 0) {
  console.log(`[Turso DB] Modo de latência simulada ativo: DB_FAKE_LATENCY_MS=${fakeLatencyMs}ms`);
}

export async function enableForeignKeys() {
  try {
    await db.execute("PRAGMA foreign_keys = ON");
    if (isLocalSqliteMode) {
      await db.execute("PRAGMA journal_mode = WAL");
      await db.execute("PRAGMA synchronous = NORMAL");
      await db.execute("PRAGMA busy_timeout = 5000");
      await db.execute("PRAGMA cache_size = -32000");
    }
    // Limpa eventuais conflitos de slot_index antes de garantir índice único e índices de performance
    await db.execute(`
      DELETE FROM inventory
      WHERE slot_index IS NOT NULL
        AND rowid NOT IN (
          SELECT MIN(rowid) FROM inventory WHERE slot_index IS NOT NULL GROUP BY character_id, slot_index
        )
    `).catch((e) => console.warn("[Turso DB] Aviso ao limpar duplicatas de inventory:", e.message));
    await db.execute("CREATE UNIQUE INDEX IF NOT EXISTS idx_inventory_char_slot ON inventory(character_id, slot_index)").catch((e) => console.warn("[Turso DB] Erro ao criar idx_inventory_char_slot:", e.message));
    await db.execute("CREATE INDEX IF NOT EXISTS idx_inventory_char_item ON inventory(character_id, item_id)").catch((e) => console.warn("[Turso DB] Erro ao criar idx_inventory_char_item:", e.message));
    await db.execute("CREATE INDEX IF NOT EXISTS idx_market_status_ends ON market_listings(status, ends_at)").catch((e) => console.warn("[Turso DB] Erro ao criar idx_market_status_ends:", e.message));
    await db.execute("CREATE INDEX IF NOT EXISTS idx_char_quests_char ON character_quests(character_id)").catch((e) => console.warn("[Turso DB] Erro ao criar idx_char_quests_char:", e.message));
    await db.execute("ALTER TABLE characters ADD COLUMN save_ts INTEGER DEFAULT 0").catch(() => {});
    await db.execute(`
      DELETE FROM friends
      WHERE rowid NOT IN (
        SELECT MIN(rowid) FROM friends GROUP BY character_id, friend_id
      )
    `).catch(() => {});
    await db.execute("CREATE UNIQUE INDEX IF NOT EXISTS idx_friends_pair ON friends(character_id, friend_id)").catch((e) => console.warn("[Turso DB] Erro ao criar idx_friends_pair:", e.message));
    await db.execute("CREATE INDEX IF NOT EXISTS idx_friends_friend_id ON friends(friend_id)").catch((e) => console.warn("[Turso DB] Erro ao criar idx_friends_friend_id:", e.message));
  } catch (err) {
    console.warn("[Turso DB] Aviso ao ativar PRAGMAs/índices:", err.message);
  }
}

export function closeDb() {
  try {
    if (typeof db.close === "function") {
      db.close();
    }
  } catch (err) {
    console.warn("[Turso DB] Aviso ao fechar conexão:", err.message);
  }
}

export async function runLocalSqliteBackup(maxKeep = 5) {
  if (!isLocalSqliteMode) {
    return { skipped: true, reason: "Not running in local SQLite mode" };
  }
  const backupsDir = path.resolve(process.cwd(), "database", "backups");
  fs.mkdirSync(backupsDir, { recursive: true });
  const now = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}`;
  const fileName = `local_${stamp}.db`;
  const targetPath = path.join(backupsDir, fileName);
  const safeSqlPath = targetPath.replace(/\\/g, "/").replace(/'/g, "''");
  if (fs.existsSync(targetPath)) {
    fs.unlinkSync(targetPath);
  }
  await db.execute(`VACUUM INTO '${safeSqlPath}'`);
  const sizeMb = +(fs.statSync(targetPath).size / 1048576).toFixed(2);

  // Mantém apenas os últimos N backups local_*.db
  const all = fs.readdirSync(backupsDir)
    .filter((f) => /^local_\d{8}_\d{4}\.db$/i.test(f))
    .map((f) => ({ name: f, fullPath: path.join(backupsDir, f), mtime: fs.statSync(path.join(backupsDir, f)).mtimeMs }))
    .sort((a, b) => b.mtime - a.mtime);
  for (const old of all.slice(maxKeep)) {
    try { fs.unlinkSync(old.fullPath); } catch {}
  }
  return { skipped: false, file: fileName, path: targetPath, sizeMb };
}

if (isLocalSqliteMode) {
  await enableForeignKeys();
}

console.log(`[DB] Conectado (${isLocalSqliteMode ? "SQLite Local WAL" : "Turso / libSQL"}): ${url}`);
