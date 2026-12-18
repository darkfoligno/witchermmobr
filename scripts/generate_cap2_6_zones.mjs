import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

process.env.DB_MODE = "local";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");

const { db } = await import("../src/db/client.js");
const { populateSmartZonesForMap, resolveMapImageFile } = await import("../src/utils/smartMapPopulator.js");

const EXCLUDED_MAP_IDS = new Set([
  // Capítulo 1 (15)
  "ilhatarrafa", "pomarbranco", "encruzilhadadopomar", "pantanoretorcido",
  "poleirodocorvo", "ruinascarbonizadas", "undvik", "byways",
  "carvalhoancestral", "drakkar", "kaermorhen", "lindenvale",
  "minadoirmao", "midcopse", "taverna",
  // Arenas / Instâncias / Eventos especiais (6)
  "arena_cacada_imlerith", "arena_cacada_caranthir",
  "arena_cacada_eredin", "arena_cacada_geels",
  "mapa_cacada_wild_hunt", "ruinas_elficas_instancia"
]);

const apiKey = String(process.env.GEMINI_API_KEY || "").trim();
console.log(`[BatchCap2-6] GEMINI_API_KEY ativa: ${Boolean(apiKey)}`);

const res = await db.execute("SELECT id, name, width, height, published_data, draft_data FROM maps ORDER BY rowid ASC");
const out = {};
const reportRows = [];

for (const row of res.rows) {
  const mapId = String(row.id);
  if (EXCLUDED_MAP_IDS.has(mapId)) continue;

  let mapData = {};
  try { mapData = JSON.parse(row.published_data || row.draft_data || "{}"); } catch {}

  const wPx = Number(row.width) > 200 ? Number(row.width) : (Number(row.width) * 32 || 1376);
  const hPx = Number(row.height) > 200 ? Number(row.height) : (Number(row.height) * 32 || 768);
  const imgFile = resolveMapImageFile(rootDir, mapId, mapData);

  const flags = {
    safeZone: !(Array.isArray(mapData.safeZones) && mapData.safeZones.length > 0),
    chestZones: !(Array.isArray(mapData.chestZones) && mapData.chestZones.length > 0),
    fishingSpots: !(Array.isArray(mapData.fishingSpots) && mapData.fishingSpots.length > 0),
    miningNodes: !(Array.isArray(mapData.miningNodes) && mapData.miningNodes.length > 0)
  };

  const pop = await populateSmartZonesForMap({
    mapId,
    mapData,
    widthPx: wPx,
    heightPx: hPx,
    imgFilePath: imgFile,
    apiKey,
    flags
  });

  out[mapId] = {
    safeZones: flags.safeZone ? pop.safeZones : mapData.safeZones,
    chestZones: flags.chestZones ? pop.chestZones : mapData.chestZones,
    fishingSpots: flags.fishingSpots ? pop.fishingSpots : mapData.fishingSpots,
    miningNodes: flags.miningNodes ? pop.miningNodes : mapData.miningNodes
  };

  reportRows.push({
    mapId,
    safeCount: out[mapId].safeZones.length,
    chestCount: out[mapId].chestZones.length,
    fishCount: out[mapId].fishingSpots.length,
    mineCount: out[mapId].miningNodes.length,
    bfsOk: pop.stats.bfsOk ? "OK" : "ERR",
    gemini: pop.stats.usedGemini ? "AI" : "FALLBACK"
  });

  console.log(`  [${reportRows.length}] ${mapId.padEnd(32)} | Safe=${String(out[mapId].safeZones.length).padStart(2)} | Baús=${out[mapId].chestZones.length} | Pesca=${out[mapId].fishingSpots.length} | Minério=${out[mapId].miningNodes.length} | BFS=${pop.stats.bfsOk ? "OK" : "ERR"} (${pop.stats.usedGemini ? "Gemini" : "Fallback"})`);

  // Rate-limit gentil entre chamadas Gemini
  await new Promise((r) => setTimeout(r, 450));
}

const outPath = path.join(rootDir, "src", "db", "cap2_6_smart_zones.json");
fs.writeFileSync(outPath, JSON.stringify(out, null, 2), "utf8");
console.log(`\n[BatchCap2-6] Concluído! ${reportRows.length} mapas salvos em ${outPath}`);
process.exit(0);
