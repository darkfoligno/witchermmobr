import { db, enableForeignKeys } from "./client.js";

/**
 * Migrações versionadas centralizadas (Fase 1 -> Fase 2).
 * Aplicadas automaticamente em ordem no boot / deploy do Turso.
 */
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
  },
  {
    version: "002_normalize_implemented_legacy_json",
    description: "Normaliza use_effect dos 3 itens implementados e rule.actions da bruxaquatica",
    async up(client) {
      const itemUpdates = [
        { id: "item_swallow", use_effect: JSON.stringify([{ action: "healHp", amount: 180 }]) },
        { id: "item_thunderbolt", use_effect: JSON.stringify([{ action: "applyBuff", buff: "thunderbolt", durationMs: 30000, amount: 15 }]) },
        { id: "item_energy_pot", use_effect: JSON.stringify([{ action: "healEnergy", amount: 100 }]) }
      ];
      for (const it of itemUpdates) {
        await client.execute({ sql: "UPDATE items SET use_effect = ? WHERE id = ?", args: [it.use_effect, it.id] });
      }
      const bruxaRes = await client.execute({ sql: "SELECT id, special_behaviors FROM monsters WHERE code = 'bruxaquatica'" });
      if (bruxaRes.rows.length > 0 && bruxaRes.rows[0].special_behaviors) {
        try {
          const parsed = JSON.parse(bruxaRes.rows[0].special_behaviors);
          if (Array.isArray(parsed.rules)) {
            parsed.rules = parsed.rules.map((r) => {
              if (r.action && !r.actions) {
                const { action, ...rest } = r;
                return { ...rest, actions: [action] };
              }
              return r;
            });
            await client.execute({
              sql: "UPDATE monsters SET special_behaviors = ? WHERE id = ?",
              args: [JSON.stringify(parsed), bruxaRes.rows[0].id]
            });
          }
        } catch {}
      }
    }
  },
  {
    version: "003_items_status_hot_and_monster_buffs",
    description: "Adiciona items.status, normaliza 4 itens HoT, marca 48 unimplemented, normaliza grifo/urso/afogador",
    async up(client) {
      const info = await client.execute("PRAGMA table_info(items)");
      const cols = new Set(info.rows.map((r) => String(r.name)));
      if (!cols.has("status")) {
        await client.execute("ALTER TABLE items ADD COLUMN status TEXT NOT NULL DEFAULT 'active'");
      }
      const hotItems = [
        { id: "food_bread", use_effect: JSON.stringify([{ action: "healOverTime", hpPerSec: 10, durationMs: 10000 }]) },
        { id: "food_water", use_effect: JSON.stringify([{ action: "healOverTime", hpPerSec: 8, durationMs: 10000 }]) },
        { id: "food_wine_toussaint", use_effect: JSON.stringify([{ action: "healOverTime", hpPerSec: 25, durationMs: 15000 }]) },
        { id: "pot_swallow", use_effect: JSON.stringify([{ action: "healOverTime", hpPerSec: 30, durationMs: 10000 }]) }
      ];
      for (const it of hotItems) {
        await client.execute({
          sql: "UPDATE items SET use_effect = ?, status = 'active' WHERE id = ?",
          args: [it.use_effect, it.id]
        });
      }
      // Marca itens com use_effect legado (objeto JSON ao invés de array de ações) como 'unimplemented'
      const allItems = await client.execute("SELECT id, use_effect FROM items WHERE use_effect IS NOT NULL AND TRIM(use_effect) != ''");
      for (const row of allItems.rows) {
        try {
          const parsed = JSON.parse(row.use_effect);
          if (parsed && !Array.isArray(parsed)) {
            await client.execute({ sql: "UPDATE items SET status = 'unimplemented' WHERE id = ?", args: [row.id] });
          }
        } catch {}
      }
    }
  },
  {
    version: "004_phase2_integrity_and_hosting",
    description: "Fase 2: combat_log_seconds, corrige start_map, cria scheduler_runs, media_manifest e agregação em security_logs.",
    async up(client) {
      // 1. combat_log_seconds em game_settings (padrão 10s)
      await client.execute({
        sql: `INSERT OR IGNORE INTO game_settings (key, value) VALUES ('combat_log_seconds', '10')`,
        args: []
      });

      // 2. Corrige game_settings.start_map se apontar para mapa inexistente
      const mapsRes = await client.execute("SELECT id, is_default_spawn FROM maps");
      const mapIds = new Set(mapsRes.rows.map((r) => String(r.id)));
      const defaultMap = mapsRes.rows.find((r) => Number(r.is_default_spawn) === 1)?.id || mapsRes.rows[0]?.id || "pomarbranco";
      const startMapRes = await client.execute({ sql: "SELECT value FROM game_settings WHERE key = 'start_map' LIMIT 1", args: [] });
      let currentStart = null;
      if (startMapRes.rows.length > 0) {
        try {
          currentStart = JSON.parse(startMapRes.rows[0].value);
        } catch {
          currentStart = String(startMapRes.rows[0].value).replace(/^"|"$/g, "");
        }
      }
      if (!currentStart || !mapIds.has(String(currentStart))) {
        await client.execute({
          sql: `INSERT INTO game_settings (key, value) VALUES ('start_map', ?)
                ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
          args: [JSON.stringify(defaultMap)]
        });
      }

      // 3. Tabela scheduler_runs para persistir last_run de SCHEDULE_TIME, world_bosses e backup
      await client.execute(`
        CREATE TABLE IF NOT EXISTS scheduler_runs (
          job_key TEXT PRIMARY KEY,
          last_run_at TEXT NOT NULL,
          meta TEXT
        )
      `);

      // 4. Tabela media_manifest para manifesto persistente de sprites/animações/mapas (R2 ou local/Git)
      await client.execute(`
        CREATE TABLE IF NOT EXISTS media_manifest (
          id TEXT PRIMARY KEY,
          key TEXT NOT NULL UNIQUE,
          category TEXT NOT NULL,
          url TEXT NOT NULL,
          storage TEXT NOT NULL DEFAULT 'local',
          width INTEGER,
          height INTEGER,
          frame_width INTEGER,
          frame_height INTEGER,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `);

      // 5. Colunas de agregação em security_logs (count e last_seen_at)
      const slInfo = await client.execute("PRAGMA table_info(security_logs)");
      const slCols = new Set(slInfo.rows.map((r) => String(r.name)));
      if (!slCols.has("count")) {
        await client.execute("ALTER TABLE security_logs ADD COLUMN count INTEGER NOT NULL DEFAULT 1");
      }
      if (!slCols.has("last_seen_at")) {
        await client.execute("ALTER TABLE security_logs ADD COLUMN last_seen_at DATETIME");
      }
    }
  }
];

export async function runMigrations() {
  await enableForeignKeys();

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
