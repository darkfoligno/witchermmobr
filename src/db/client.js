import { createClient } from "@libsql/client";
import dotenv from "dotenv";

dotenv.config();

const url = process.env.TURSO_DATABASE_URL || "file:./database/local.db";
const authToken = process.env.TURSO_AUTH_TOKEN || "";

export const db = createClient({
  url,
  authToken: url.startsWith("file:") ? undefined : authToken
});

export async function enableForeignKeys() {
  try {
    await db.execute("PRAGMA foreign_keys = ON");
  } catch (err) {
    console.warn("[Turso DB] Aviso ao ativar PRAGMA foreign_keys:", err.message);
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

console.log(`[Turso DB] Conectado ao banco: ${url}`);
