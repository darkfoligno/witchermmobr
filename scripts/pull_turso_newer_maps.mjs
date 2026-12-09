import { createClient } from "@libsql/client";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

const tursoUrl = String(process.env.TURSO_DATABASE_URL || "").trim();
const tursoToken = String(process.env.TURSO_AUTH_TOKEN || "").trim();
if (!tursoUrl || !tursoToken) process.exit(0);

const localPath = path.join(rootDir, "database", "local.db");
if (!fs.existsSync(localPath)) process.exit(0);

const localDb = createClient({ url: `file:${localPath}` });
const tursoDb = createClient({ url: tursoUrl, authToken: tursoToken });

const localRows = await localDb.execute("SELECT id, version FROM maps");
const localVer = Object.fromEntries(localRows.rows.map((r) => [r.id, Number(r.version || 0)]));

const tursoRows = await tursoDb.execute("SELECT * FROM maps");
let pulled = 0;
for (const tr of tursoRows.rows) {
  const tv = Number(tr.version || 0);
  const lv = localVer[tr.id] || 0;
  if (tv > lv) {
    await localDb.execute({
      sql: `UPDATE maps
            SET name = ?, width = ?, height = ?, spawn_x = ?, spawn_y = ?, ambient_theme = ?,
                draft_data = ?, published_data = ?, version = ?, is_test_only = ?,
                is_default_spawn = ?, bgm_url = ?, map_scale = ?, updated_at = ?
            WHERE id = ?`,
      args: [
        tr.name, tr.width, tr.height, tr.spawn_x, tr.spawn_y, tr.ambient_theme,
        tr.draft_data, tr.published_data, tv, tr.is_test_only ?? 0,
        tr.is_default_spawn ?? 0, tr.bgm_url ?? null, tr.map_scale ?? 1.0,
        tr.updated_at ?? null, tr.id
      ]
    });
    pulled++;
    console.log(`[PullMaps] ${tr.id}: Turso v${tv} -> local.db (era v${lv})`);
  }
}

const tvRows = await tursoDb.execute("SELECT * FROM map_versions ORDER BY version DESC LIMIT 200");
for (const mv of tvRows.rows) {
  await localDb.execute({
    sql: "INSERT OR IGNORE INTO map_versions (id, map_id, version, data, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?)",
    args: [mv.id, mv.map_id, Number(mv.version || 1), mv.data, mv.created_by || "admin", mv.created_at || null]
  });
}

if (pulled > 0) {
  console.log(`[PullMaps] ${pulled} mapa(s) mais recentes preservados do Turso para local.db.`);
} else {
  console.log("[PullMaps] Nenhum mapa mais novo no Turso para puxar.");
}
process.exit(0);
