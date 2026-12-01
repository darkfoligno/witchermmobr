/**
 * Fase 2 (Item 2.10): Migra os 13 blobs PNG da tabela `assets` para arquivos estáticos
 * em public/assets/sprites/ (versionáveis no Git), popula `media_manifest` e limpa a tabela `assets`.
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { db } from "../src/db/client.js";
import { runMigrations } from "../src/db/migrations.js";
import { upsertMediaManifest } from "../src/storage/mediaStorage.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");

await runMigrations();

const spritesDir = path.join(rootDir, "public", "assets", "sprites");
if (!fs.existsSync(spritesDir)) fs.mkdirSync(spritesDir, { recursive: true });

// 1. Extrai os blobs da tabela `assets` para public/assets/sprites/
const res = await db.execute("SELECT id, name, category, mime, data, width, height FROM assets");
let extracted = 0;

for (const row of res.rows) {
  const cleanKey = String(row.name || row.id).replace(/[^a-zA-Z0-9_-]/g, "_").toLowerCase();
  const ext = String(row.mime || "").includes("webp") ? ".webp" : ".png";
  const filename = `${cleanKey}${ext}`;
  const outPath = path.join(spritesDir, filename);

  if (row.data && !fs.existsSync(outPath)) {
    let raw = row.data;
    if (typeof raw === "string") {
      const b64 = raw.includes(",") ? raw.split(",")[1] : raw;
      fs.writeFileSync(outPath, Buffer.from(b64, "base64"));
      extracted++;
    } else if (raw instanceof Uint8Array || Buffer.isBuffer(raw)) {
      fs.writeFileSync(outPath, Buffer.from(raw));
      extracted++;
    }
  }

  await upsertMediaManifest({
    key: cleanKey,
    category: row.category || "spritesheet",
    url: `/assets/sprites/${filename}`,
    storage: "git",
    width: row.width || null,
    height: row.height || null
  });
}

// 2. Limpa os blobs pesados da tabela `assets` (não gravaremos mais nela)
if (res.rows.length > 0) {
  await db.execute("DELETE FROM assets");
}

// 3. Registra no media_manifest todos os sprites existentes em public/assets/sprites/ e public/assets/characters/
const scanDirs = [
  { dir: spritesDir, urlPrefix: "/assets/sprites", category: "spritesheet" },
  { dir: path.join(rootDir, "public", "assets", "characters"), urlPrefix: "/assets/characters", category: "character" }
];

let indexed = 0;
for (const { dir, urlPrefix, category } of scanDirs) {
  if (!fs.existsSync(dir)) continue;
  for (const file of fs.readdirSync(dir)) {
    if (!/\.(png|webp|jpg|jpeg)$/i.test(file)) continue;
    const key = path.parse(file).name.toLowerCase();
    await upsertMediaManifest({
      key,
      category,
      url: `${urlPrefix}/${file}`,
      storage: "git"
    });
    indexed++;
  }
}

const manifestCount = (await db.execute("SELECT COUNT(*) as cnt FROM media_manifest")).rows[0].cnt;
const remainingAssets = (await db.execute("SELECT COUNT(*) as cnt FROM assets")).rows[0].cnt;

console.log(`[Migração 2.10] Blobs extraídos=${extracted} | Arquivos indexados=${indexed} | media_manifest=${manifestCount} | assets restantes=${remainingAssets}`);
process.exit(0);
