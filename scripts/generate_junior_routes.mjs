import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { db } from "../src/db/client.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_PATH = path.resolve(__dirname, "../src/db/junior_escape_routes.json");

const NON_CAMPAIGN_MAPS = new Set([
  "pomarbranco",
  "taverna",
  "undvik",
  "mapa_cacada_wild_hunt",
  "ruinas_elficas_instancia",
  "kaermorhen",
  "drakkar",
  "arena_pvp",
  "arena_cacada_caranthir",
  "arena_cacada_eredin",
  "arena_cacada_geels",
  "arena_cacada_imlerith"
]);

function bresenhamLine(x0, y0, x1, y1) {
  const pts = [];
  let cx = x0;
  let cy = y0;
  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;

  while (true) {
    pts.push({ x: cx, y: cy });
    if (cx === x1 && cy === y1) break;
    const e2 = 2 * err;
    if (e2 > -dy) {
      err -= dy;
      cx += sx;
    }
    if (e2 < dx) {
      err += dx;
      cy += sy;
    }
  }
  return pts;
}

function toTile(v, isPxHint) {
  const n = Number(v);
  if (!Number.isFinite(n)) return 0;
  return (isPxHint || n >= 64) ? Math.floor(n / 32) : Math.floor(n);
}

async function main() {
  const [mapsRes, monRes, questsRes] = await Promise.all([
    db.execute("SELECT id, name, published_data FROM maps ORDER BY id ASC"),
    db.execute("SELECT id, level FROM monsters"),
    db.execute("SELECT map_id, max_level FROM game_quests WHERE id LIKE 'q_vesemir_%'")
  ]);

  const monLevel = new Map(monRes.rows.map((r) => [String(r.id), Number(r.level || 1)]));
  const questMaxLv = new Map(questsRes.rows.map((r) => [String(r.map_id), Number(r.max_level || 1)]));

  // Selecionar os 60 mapas oficiais (Caps 1-6: 10 por capítulo)
  const allMaps = [];
  for (const r of mapsRes.rows) {
    if (NON_CAMPAIGN_MAPS.has(r.id)) continue;
    let d = {};
    try { d = JSON.parse(r.published_data || "{}"); } catch {}
    if (d.isTestOnly || d.isInstanceTemplate || d.isHuntEventMap) continue;
    allMaps.push({ id: r.id, name: r.name || d.name || r.id, d });
  }

  // Ordenar por capítulo / progressão
  const routes = {};
  for (const m of allMaps) {
    const d = m.d;
    const w = Math.max(20, Number(d.width) || 43);
    const h = Math.max(15, Number(d.height) || 24);

    // Calcular level máximo real do mapa
    let maxLv = questMaxLv.get(m.id) || 1;
    for (const sp of (d.spawns || [])) {
      if (sp?.monsterId && monLevel.has(sp.monsterId)) {
        maxLv = Math.max(maxLv, monLevel.get(sp.monsterId));
      }
    }
    if (String(m.id).startsWith("dlc_")) maxLv = Math.max(maxLv, 60);

    let spawnTile;
    let escapeTile;

    if (m.id === "encruzilhadadopomar") {
      spawnTile = { x: 21, y: 13 };
      escapeTile = { x: 41, y: 7 };
    } else {
      const safeSet = new Set();
      let safeCx = 0;
      let safeCy = 0;
      const safeArr = Array.isArray(d.safeZones) ? d.safeZones : [];
      for (const z of safeArr) {
        const isPx = Number(z.width) >= 32 || Number(z.x) >= w || Number(z.y) >= h;
        const tx = Number.isFinite(Number(z.tileX)) ? Math.floor(Number(z.tileX)) : toTile(z.x, isPx);
        const ty = Number.isFinite(Number(z.tileY)) ? Math.floor(Number(z.tileY)) : toTile(z.y, isPx);
        safeSet.add(`${tx},${ty}`);
        safeCx += tx;
        safeCy += ty;
      }
      if (safeArr.length > 0) {
        safeCx = Math.round(safeCx / safeArr.length);
        safeCy = Math.round(safeCy / safeArr.length);
      } else {
        const ps = d.playerSpawn || d.spawn || { x: 5, y: 7 };
        safeCx = Number.isFinite(Number(ps.tileX)) ? Math.floor(Number(ps.tileX)) : toTile(ps.x, Number(ps.x) >= w);
        safeCy = Number.isFinite(Number(ps.tileY)) ? Math.floor(Number(ps.tileY)) : toTile(ps.y, Number(ps.y) >= h);
        safeSet.add(`${safeCx},${safeCy}`);
      }

      // Encontrar tile próximo à Safe Zone (2..4 tiles da borda), porém FORA dela
      let bestSpawn = null;
      let bestSpawnScore = Infinity;
      for (let ty = 2; ty <= h - 3; ty++) {
        for (let tx = 2; tx <= w - 3; tx++) {
          if (safeSet.has(`${tx},${ty}`)) continue;
          let minDistToSafe = Infinity;
          for (const sk of safeSet) {
            const [sx, sy] = sk.split(",").map(Number);
            const dist = Math.hypot(tx - sx, ty - sy);
            if (dist < minDistToSafe) minDistToSafe = dist;
          }
          if (minDistToSafe >= 2.0 && minDistToSafe <= 4.5) {
            const score = Math.abs(minDistToSafe - 3.0);
            if (score < bestSpawnScore) {
              bestSpawnScore = score;
              bestSpawn = { x: tx, y: ty };
            }
          }
        }
      }
      spawnTile = bestSpawn || {
        x: Math.min(w - 3, Math.max(2, safeCx + (safeCx < w / 2 ? 3 : -3))),
        y: Math.min(h - 3, Math.max(2, safeCy))
      };

      // Extremo oposto do mapa garantindo percurso longo (18-35+ tiles)
      const candidates = [
        { x: 1, y: 1 },
        { x: w - 2, y: 1 },
        { x: 1, y: h - 2 },
        { x: w - 2, y: h - 2 },
        { x: w - 2, y: Math.floor(h / 2) },
        { x: 1, y: Math.floor(h / 2) }
      ];
      let bestEsc = candidates[0];
      let maxDist = -1;
      for (const c of candidates) {
        const dist = Math.hypot(c.x - spawnTile.x, c.y - spawnTile.y);
        if (dist > maxDist) {
          maxDist = dist;
          bestEsc = c;
        }
      }
      escapeTile = bestEsc;
    }

    const pathTiles = bresenhamLine(spawnTile.x, spawnTile.y, escapeTile.x, escapeTile.y);
    routes[m.id] = {
      mapId: m.id,
      mapName: m.name,
      maxLevel: maxLv,
      width: w,
      height: h,
      spawnTile,
      escapeTile,
      steps: pathTiles.length,
      path: pathTiles
    };
  }

  fs.writeFileSync(OUT_PATH, JSON.stringify(routes, null, 2), "utf8");
  const keys = Object.keys(routes);
  console.log(`[JuniorRoutes] Total de mapas mapeados: ${keys.length}`);
  console.log("[JuniorRoutes] encruzilhadadopomar:", JSON.stringify({ spawn: routes.encruzilhadadopomar?.spawnTile, escape: routes.encruzilhadadopomar?.escapeTile, steps: routes.encruzilhadadopomar?.steps }));
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
