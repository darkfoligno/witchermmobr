import { createClient } from "@libsql/client";
import dotenv from "dotenv";

dotenv.config();

const url = process.env.TURSO_DATABASE_URL || "file:./database/local.db";
const authToken = process.env.TURSO_AUTH_TOKEN || "";

export const db = createClient({
  url,
  authToken: url.startsWith("file:") ? undefined : authToken
});

console.log(`[Turso DB] Conectado ao banco: ${url}`);
