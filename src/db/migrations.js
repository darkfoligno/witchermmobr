import { db } from "./client.js";

const MIGRATIONS = [
  {
    version: "001_phase1_security_user_columns",
    description: "Adiciona token_version e reset_token_expires_at na tabela users para revogação de sessão e reset seguro.",
    async up(client) {
      const info = await client.execute("PRAGMA table_info(users)");
      const cols = new Set(info.rows.map((r) => String(r.name)));

      if (!cols.has("token_version")) {
        await client.execute("ALTER TABLE users ADD COLUMN token_version INTEGER NOT NULL DEFAULT 1");
      }
      if (!cols.has("reset_token_expires_at")) {
        await client.execute("ALTER TABLE users ADD COLUMN reset_token_expires_at DATETIME");
      }
    }
  }
];

export async function runMigrations() {
  await db.execute(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version TEXT PRIMARY KEY,
      description TEXT,
      applied_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  const appliedRes = await db.execute("SELECT version FROM schema_migrations");
  const applied = new Set(appliedRes.rows.map((r) => String(r.version)));

  for (const mig of MIGRATIONS) {
    if (applied.has(mig.version)) continue;
    console.log(`[Migrations] Aplicando migração ${mig.version}: ${mig.description}`);
    await mig.up(db);
    await db.execute({
      sql: "INSERT INTO schema_migrations (version, description) VALUES (?, ?)",
      args: [mig.version, mig.description]
    });
    console.log(`[Migrations] Migração ${mig.version} aplicada com sucesso.`);
  }
}
