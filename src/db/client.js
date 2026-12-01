import { createClient } from "@libsql/client";
import dotenv from "dotenv";

dotenv.config();

const url = process.env.TURSO_DATABASE_URL || "file:./database/local.db";
const authToken = process.env.TURSO_AUTH_TOKEN || "";

const rawClient = createClient({
  url,
  authToken: url.startsWith("file:") ? undefined : authToken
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
    if (url.startsWith("file:")) {
      await db.execute("PRAGMA journal_mode = WAL");
      await db.execute("PRAGMA busy_timeout = 5000");
    }
  } catch (err) {
    console.warn("[Turso DB] Aviso ao ativar PRAGMAs:", err.message);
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

if (url.startsWith("file:")) {
  db.execute("PRAGMA busy_timeout = 5000").catch(() => {});
}

console.log(`[Turso DB] Conectado ao banco: ${url}`);
