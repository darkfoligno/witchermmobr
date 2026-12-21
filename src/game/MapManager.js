import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { db } from "../db/client.js";
import { Monster } from "./Monster.js";
import { gameData } from "./GameData.js";

const __mmDir = path.dirname(fileURLToPath(import.meta.url));
const __mmPublicDir = path.resolve(__mmDir, "../../public");

function resolveMapImageMtimeMs(baseUrl, mapId) {
  try {
    const cleanRel = String(baseUrl || "").split("?")[0].replace(/^\/+/, "");
    const baseName = path.basename(cleanRel || `${mapId}.png`).replace(/\.(png|jpe?g|webp)$/i, "");
    const candidates = [
      cleanRel ? path.join(__mmPublicDir, cleanRel) : null,
      path.join(__mmPublicDir, "assets", "uploads", `${baseName}.png`),
      path.join(__mmPublicDir, "assets", "uploads", `${baseName}.webp`),
      path.join(__mmPublicDir, "assets", "maps", `${baseName}.webp`),
      path.join(__mmPublicDir, "assets", "maps", `${baseName}.png`)
    ].filter(Boolean);
    let newest = 0;
    for (const p of candidates) {
      if (fs.existsSync(p)) {
        const mt = Math.floor(fs.statSync(p).mtimeMs || 0);
        if (mt > newest) newest = mt;
      }
    }
    return newest;
  } catch {
    return 0;
  }
}

export class MapManager {
  constructor(gameEngine) {
    this.engine = gameEngine;
    this.maps = new Map();         // mapId -> map metadata & parsed JSON
    this.npcs = new Map();         // npcId -> active server NPC entity
    this.testRooms = new Map();    // token -> test room metadata
  }

  async loadAllMaps() {
    try {
      const res = await db.execute("SELECT * FROM maps");
      const nextMaps = new Map();

      for (const row of res.rows) {
        try {
          let parsed = null;
          try {
            // REGRA DE OURO: O jogo vivo lê EXCLUSIVAMENTE published_data (nunca mistura draft_data nem inventa spawns)
            parsed = row.published_data ? JSON.parse(row.published_data) : { spawns: [], events: [], collisions: [], safeZones: [] };
          } catch {
            parsed = { spawns: [], events: [], collisions: [], safeZones: [] };
          }

        const mapScale = Number(row.map_scale) || 1.0;
        let baseW = row.width > 200 ? row.width : (row.width * 32 || 1024);
        let baseH = row.height > 200 ? row.height : (row.height * 32 || 768);
        let wPx = Math.round(baseW * mapScale);
        let hPx = Math.round(baseH * mapScale);

        // Fonte única da verdade para spawn: playerSpawn/spawn do JSON (em pixels nativos) > row.spawn_x/y > centro
        let nativeSpawnX = null;
        let nativeSpawnY = null;
        const jsonSpawn = parsed?.playerSpawn || parsed?.spawn || null;
        if (jsonSpawn) {
          if (Number.isFinite(Number(jsonSpawn.x))) {
            nativeSpawnX = Number(jsonSpawn.x);
          } else if (Number.isFinite(Number(jsonSpawn.tileX))) {
            nativeSpawnX = Number(jsonSpawn.tileX) * 32 + 16;
          }
          if (Number.isFinite(Number(jsonSpawn.y))) {
            nativeSpawnY = Number(jsonSpawn.y);
          } else if (Number.isFinite(Number(jsonSpawn.tileY))) {
            nativeSpawnY = Number(jsonSpawn.tileY) * 32 + 16;
          }
        }
        if (!Number.isFinite(nativeSpawnX) || nativeSpawnX < 16 || nativeSpawnX >= baseW) {
          nativeSpawnX = (row.spawn_x && row.spawn_x >= 16 && row.spawn_x < baseW) ? Number(row.spawn_x) : Math.floor(baseW / 2);
        }
        if (!Number.isFinite(nativeSpawnY) || nativeSpawnY < 16 || nativeSpawnY >= baseH) {
          nativeSpawnY = (row.spawn_y && row.spawn_y >= 16 && row.spawn_y < baseH) ? Number(row.spawn_y) : Math.floor(baseH / 2);
        }

        let sX = Math.round(nativeSpawnX * mapScale);
        let sY = Math.round(nativeSpawnY * mapScale);
        if (!sX || !sY || sX >= wPx || sY >= hPx || sX < 16 || sY < 16) {
          sX = Math.floor(wPx / 2);
          sY = Math.floor(hPx / 2);
        }

        const rawBg = String(parsed?.bgImage || parsed?.backgroundImage || `/assets/maps/${row.id}.png`);
        const baseImageUrl = rawBg.split("?")[0];
        const diskMtime = resolveMapImageMtimeMs(baseImageUrl, row.id);
        const imageVersion = diskMtime || Number(parsed?.image_version) || Number(rawBg.includes("?v=") ? rawBg.split("?v=")[1] : 0) || Number(row.version) || 1;
        const versionedBg = `${baseImageUrl}?v=${imageVersion}`;

        if (parsed && typeof parsed === "object") {
          parsed.bgm = row.bgm_url || parsed.bgm || "";
          parsed.map_scale = mapScale;
          parsed.nativeWidth = baseW;
          parsed.nativeHeight = baseH;
          parsed.bgImage = versionedBg;
          parsed.backgroundImage = versionedBg;
          parsed.image_version = imageVersion;
          const canonicalSpawn = {
            x: Math.round(nativeSpawnX),
            y: Math.round(nativeSpawnY),
            tileX: Math.floor(nativeSpawnX / 32),
            tileY: Math.floor(nativeSpawnY / 32)
          };
          parsed.playerSpawn = canonicalSpawn;
          parsed.spawn = canonicalSpawn;
        }

        // Safe Zones escaladas uma única vez por mapScale (coordenadas de mundo)
        const rawSafeZones = Array.isArray(parsed?.safeZones) ? parsed.safeZones : [];
        const scaledSafeZones = rawSafeZones
          .filter((z) => z && Number.isFinite(Number(z.x)) && Number.isFinite(Number(z.y)) && Number(z.width) > 0 && Number(z.height) > 0)
          .map((z, idx) => ({
            id: z.id || `sz_${idx}`,
            name: z.name || "Zona Segura",
            x: Number(z.x) * mapScale,
            y: Number(z.y) * mapScale,
            width: Number(z.width) * mapScale,
            height: Number(z.height) * mapScale
          }));

        const scaleZonesList = (rawList, prefix) => (Array.isArray(rawList) ? rawList : [])
          .filter((z) => z && (
            (Array.isArray(z.points) && z.points.length >= 3) ||
            (Number.isFinite(Number(z.x)) && Number.isFinite(Number(z.y)) && Number(z.width) > 0 && Number(z.height) > 0)
          ))
          .map((z, idx) => {
            if (Array.isArray(z.points) && z.points.length >= 3) {
              const pts = z.points.map((pt) => ({ x: Number(pt.x) * mapScale, y: Number(pt.y) * mapScale }));
              const xs = pts.map((p) => p.x);
              const ys = pts.map((p) => p.y);
              const minX = Math.min(...xs);
              const minY = Math.min(...ys);
              const maxX = Math.max(...xs);
              const maxY = Math.max(...ys);
              return {
                id: z.id || `${prefix}_${idx}`,
                name: z.name || prefix,
                shape: "poly",
                points: pts,
                x: minX,
                y: minY,
                width: Math.max(8, maxX - minX),
                height: Math.max(8, maxY - minY)
              };
            }
            return {
              id: z.id || `${prefix}_${idx}`,
              name: z.name || prefix,
              shape: "rect",
              x: Number(z.x) * mapScale,
              y: Number(z.y) * mapScale,
              width: Number(z.width) * mapScale,
              height: Number(z.height) * mapScale
            };
          });

        const scaledRespawnZones = scaleZonesList(parsed?.respawnZones, "rz");
        const scaledChestZones = scaleZonesList(parsed?.chestZones, "cz");
        const scaledFishingSpots = (Array.isArray(parsed?.fishingSpots) ? parsed.fishingSpots : []).map((s, idx) => {
          const rx = Number(s?.px ?? s?.x ?? 0);
          const ry = Number(s?.py ?? s?.y ?? 0);
          return {
            id: s?.id || `fish_${idx + 1}`,
            x: Math.round(rx * mapScale),
            y: Math.round(ry * mapScale),
            px: Math.round(rx),
            py: Math.round(ry),
            direction: s?.direction || "down"
          };
        });
        const scaledMiningNodes = (Array.isArray(parsed?.miningNodes) ? parsed.miningNodes : []).map((m, idx) => {
          const rx = Number(m?.px ?? m?.x ?? 0);
          const ry = Number(m?.py ?? m?.y ?? 0);
          return {
            id: m?.id || `mine_${idx + 1}`,
            x: Math.round(rx * mapScale),
            y: Math.round(ry * mapScale),
            px: Math.round(rx),
            py: Math.round(ry),
            frame: m?.frame
          };
        });

        // Constrói a malha de colisão unificada combinando caixas delineadas e camadas pintadas
        const mapBoxes = parsed?.collisions || [];
        const layerColl = parsed?.layers?.collision || parsed?.collision || [];
        const tileW = Math.ceil(wPx / 32);
        const tileH = Math.ceil(hPx / 32);
        const grid = new Array(tileW * tileH).fill(0);

        // 1. Camada pintada de colisão (layers.collision)
        if (Array.isArray(layerColl) && layerColl.length > 0) {
          const srcTileW = (parsed?.width && parsed.width < 200) ? parsed.width : Math.ceil(baseW / 32);
          const srcTileH = (parsed?.height && parsed.height < 200) ? parsed.height : Math.ceil(baseH / 32);
          for (let ty = 0; ty < tileH; ty++) {
            for (let tx = 0; tx < tileW; tx++) {
              const srcX = Math.min(srcTileW - 1, Math.floor(tx / mapScale));
              const srcY = Math.min(srcTileH - 1, Math.floor(ty / mapScale));
              if (layerColl[srcY * srcTileW + srcX] === 1) {
                grid[ty * tileW + tx] = 1;
              }
            }
          }
        }

        // 2. Caixas de colisão delineadas no mapa HD
        if (Array.isArray(mapBoxes) && mapBoxes.length > 0) {
          for (const box of mapBoxes) {
            const bw = (box.w !== undefined ? box.w : (box.width !== undefined ? box.width : 32)) * mapScale;
            const bh = (box.h !== undefined ? box.h : (box.height !== undefined ? box.height : 32)) * mapScale;
            const bx = box.x * mapScale;
            const by = box.y * mapScale;
            const minTx = Math.max(0, Math.floor(bx / 32));
            const maxTx = Math.min(tileW - 1, Math.floor((bx + bw) / 32));
            const minTy = Math.max(0, Math.floor(by / 32));
            const maxTy = Math.min(tileH - 1, Math.floor((by + bh) / 32));
            for (let ty = minTy; ty <= maxTy; ty++) {
              for (let tx = minTx; tx <= maxTx; tx++) {
                grid[ty * tileW + tx] = 1;
              }
            }
          }
        }

        nextMaps.set(row.id, {
          id: row.id,
          name: row.name,
          width: wPx,
          height: hPx,
          nativeWidth: baseW,
          nativeHeight: baseH,
          mapScale: mapScale,
          map_scale: mapScale,
          spawnX: sX,
          spawnY: sY,
          nativeSpawnX,
          nativeSpawnY,
          imageUrl: baseImageUrl,
          imageVersion,
          ambientTheme: row.ambient_theme || "forest",
          bgmUrl: row.bgm_url || parsed?.bgm || null,
          version: row.version || 1,
          isTestOnly: !!row.is_test_only,
          isDefaultSpawn: !!row.is_default_spawn,
          collisionGrid: grid,
          collisionGridWidth: tileW,
          collisionGridHeight: tileH,
          safeZones: scaledSafeZones,
          respawnZones: scaledRespawnZones,
          chestZones: scaledChestZones,
          fishingSpots: scaledFishingSpots,
          miningNodes: scaledMiningNodes,
          data: parsed
        });
        } catch (mapErr) {
          console.error(`[MapManager] Erro ao processar mapa '${row?.id}':`, mapErr.message);
        }
      }

      this.maps = nextMaps;
      console.log(`[MapManager] ${this.maps.size} mapas carregados do banco Turso.`);
      this.populateMonstersFromMaps();
      await this.loadNpcsFromDB();
    } catch (err) {
      console.error("[MapManager] Erro ao carregar mapas:", err.message);
    }
  }

  buildLiveMapPayload(mapId) {
    const map = this.getMap(mapId);
    if (!map) return null;
    const npcs = [];
    for (const npc of this.npcs.values()) {
      if (npc.mapId !== map.id) continue;
      if ((String(npc.npcId || "").toLowerCase() === "trevor" || String(npc.sprite || "").toLowerCase() === "trevor") && map.id !== "pomarbranco") continue;
      npcs.push(npc);
    }
    return {
      mapId: map.id,
      name: map.name,
      version: map.version,
      mapScale: map.mapScale || 1.0,
      map_scale: map.mapScale || 1.0,
      nativeWidth: map.nativeWidth,
      nativeHeight: map.nativeHeight,
      imageUrl: map.imageUrl || `/assets/maps/${map.id}.png`,
      imageVersion: map.imageVersion || map.version || Date.now(),
      bgImage: map.data?.bgImage || `${map.imageUrl || `/assets/maps/${map.id}.png`}?v=${map.imageVersion || 1}`,
      collisions: Array.isArray(map.data?.collisions) ? map.data.collisions : [],
      layers: map.data?.layers || {},
      safeZones: Array.isArray(map.data?.safeZones) ? map.data.safeZones : [],
      respawnZones: Array.isArray(map.data?.respawnZones) ? map.data.respawnZones : [],
      chestZones: Array.isArray(map.data?.chestZones) ? map.data.chestZones : [],
      fishingSpots: Array.isArray(map.data?.fishingSpots) ? map.data.fishingSpots : [],
      miningNodes: Array.isArray(map.data?.miningNodes) ? map.data.miningNodes : [],
      portals: Array.isArray(map.data?.portals) ? map.data.portals : [],
      events: Array.isArray(map.data?.events) ? map.data.events : [],
      spawns: Array.isArray(map.data?.spawns) ? map.data.spawns : [],
      npcs,
      spawnX: map.spawnX,
      spawnY: map.spawnY,
      playerSpawn: map.data?.playerSpawn || { x: map.nativeSpawnX, y: map.nativeSpawnY }
    };
  }

  getDefaultMap() {
    for (const m of this.maps.values()) {
      if (m.isDefaultSpawn) return m;
    }
    if (this.maps.has("pomarbranco")) return this.maps.get("pomarbranco");
    if (this.maps.has("pomar_branco")) return this.maps.get("pomar_branco");
    for (const m of this.maps.values()) return m;
    return null;
  }

  getMapStrict(mapId) {
    if (!mapId) return null;
    if (String(mapId).startsWith("inst_conj_")) {
      const tpl = this.maps.get("ruinas_elficas_instancia");
      if (!tpl) return null;
      return { ...tpl, id: mapId, baseMapId: "ruinas_elficas_instancia", isConjunctionInstance: true };
    }
    if (String(mapId).startsWith("pvp_beauclair_")) {
      const tpl = this.maps.get("arena_pvp_beauclair");
      if (!tpl) return null;
      return { ...tpl, id: mapId, baseMapId: "arena_pvp_beauclair", isPvpColiseumInstance: true };
    }
    return this.maps.get(mapId) || null;
  }

  getMap(mapId) {
    if (mapId && String(mapId).startsWith("inst_conj_")) {
      const tpl = this.maps.get("ruinas_elficas_instancia");
      if (tpl) return { ...tpl, id: mapId, baseMapId: "ruinas_elficas_instancia", isConjunctionInstance: true };
    }
    if (mapId && String(mapId).startsWith("pvp_beauclair_")) {
      const tpl = this.maps.get("arena_pvp_beauclair");
      if (tpl) return { ...tpl, id: mapId, baseMapId: "arena_pvp_beauclair", isPvpColiseumInstance: true };
    }
    if (mapId && this.maps.has(mapId)) return this.maps.get(mapId);

    // Procura por alias ou nome aproximado
    if (mapId) {
      const lower = String(mapId).toLowerCase();
      if (lower === "pomar_branco" || lower === "pomar" || lower === "white_orchard" || lower === "pomarbranco") {
        for (const [id, m] of this.maps.entries()) {
          if (id === "pomarbranco") return m;
          if (id === "map_parallax_751753" || (m.name && m.name.toLowerCase().includes("pomar"))) {
            return m;
          }
        }
      }
      for (const [id, m] of this.maps.entries()) {
        if (id.toLowerCase() === lower || (m.name && m.name.toLowerCase().includes(lower))) {
          return m;
        }
      }
    }

    // Default de spawn padrão (Pomar Branco)
    for (const [id, m] of this.maps.entries()) {
      if (m.isDefaultSpawn || (m.name && m.name.toLowerCase().includes("pomar"))) {
        return m;
      }
    }
    if (this.maps.has("map_parallax_751753")) return this.maps.get("map_parallax_751753");
    if (this.maps.has("pomar_branco")) return this.maps.get("pomar_branco");
    if (this.maps.has("vizima")) return this.maps.get("vizima");
    if (this.maps.has("kaer_morhen")) return this.maps.get("kaer_morhen");

    // Retorna o primeiro mapa existente do banco
    const firstMap = this.maps.values().next().value;
    if (firstMap) return firstMap;

    // Fallback de segurança contra nulo
    return {
      id: "vizima",
      name: "Vizima",
      width: 1024,
      height: 768,
      spawnX: 512,
      spawnY: 448,
      ambientTheme: "forest",
      version: 1,
      data: { width: 32, height: 24, layers: { ground: [], collision: [] } }
    };
  }

  populateMonstersFromMaps(onlyMapId = null) {
    for (const [mId, m] of this.engine.monsters.entries()) {
      if (onlyMapId && m.mapId !== onlyMapId) continue;
      if (m.isWorldBoss || m.isTemporarySummon || String(mId).startsWith("barao_duel_")) continue;
      this.engine.monsters.delete(mId);
    }
    let count = 1;
    const targetMaps = onlyMapId
      ? (this.maps.has(onlyMapId) ? [[onlyMapId, this.maps.get(onlyMapId)]] : [])
      : Array.from(this.maps.entries());

    for (const [mapId, mapInfo] of targetMaps) {
      if (!mapInfo.data || !Array.isArray(mapInfo.data.spawns) || mapInfo.data.spawns.length === 0) continue;

      const mapScale = mapInfo.mapScale || 1.0;
      for (const sp of mapInfo.data.spawns) {
        if (!sp || !sp.monsterId) continue; // Pula NPCs que estão nos spawns
        const template = gameData.monsters.get(sp.monsterId);
        if (!template) continue;
        const monCount = Math.max(1, Number(sp.count) || 1);

        const roamTiles = Math.max(0, Number(sp.roamRadius ?? sp.roam_radius ?? (sp.moveMode === "roam" ? (sp.radius ?? 0) : 0)) || 0);
        const rawBaseX = Number.isFinite(Number(sp.tileX)) ? (Number(sp.tileX) * 32 + 16) : (Number(sp.x) > 100 ? Number(sp.x) : (Number(sp.x || 0) * 32 + 16));
        const rawBaseY = Number.isFinite(Number(sp.tileY)) ? (Number(sp.tileY) * 32 + 16) : (Number(sp.y) > 100 ? Number(sp.y) : (Number(sp.y || 0) * 32 + 16));
        const isShowcaseSpawn = Boolean(
          sp.pinned ||
          sp.isShowcase ||
          (mapId === "taverna" && rawBaseY <= 8 * 32 + 24)
        );
        const isStationary = Boolean(
          isShowcaseSpawn ||
          sp.stationary ||
          sp.moveMode === "stationary" ||
          sp.move_mode === "stationary"
        );
        const moveMode = isStationary ? "stationary" : (sp.moveMode || (roamTiles > 0 ? "roam" : "stationary"));
        const roamRadiusPx = (!isStationary && moveMode === "roam") ? Math.round(roamTiles * 32 * mapScale) : 0;
        const spawnBehavior = isShowcaseSpawn ? "passive" : (sp.behavior || null);

        const baseX = Math.round(rawBaseX * mapScale);
        const baseY = Math.round(rawBaseY * mapScale);

        for (let i = 0; i < monCount; i++) {
          const monId = `mon_${mapId}_${count++}`;
          let rawX = baseX;
          let rawY = baseY;
          if (!isStationary && monCount > 1 && i > 0) {
            const angle = (i / monCount) * Math.PI * 2;
            const spread = Math.max(24, Math.min(roamRadiusPx || 36, 48));
            rawX = Math.round(baseX + Math.cos(angle) * spread);
            rawY = Math.round(baseY + Math.sin(angle) * spread);
          }
          const freePos = isStationary
            ? { x: baseX, y: baseY }
            : this.findNearestWalkable(mapId, rawX, rawY, 12, { avoidSafeZone: true });

          const monster = new Monster(monId, sp.monsterId, freePos.x, freePos.y, mapId, template, this, {
            moveMode,
            roamRadiusPx,
            behavior: spawnBehavior,
            stationary: isStationary,
            pinned: isShowcaseSpawn,
            isShowcase: isShowcaseSpawn
          });
          monster.gameEngine = this.engine;
          if (sp.monsterId === "udalryk") {
            monster.isProtectedUdalryk = true;
            monster.isAlliedSummon = true;
            monster.noUnstuck = true;
            monster.noRespawn = true;
          } else if (sp.monsterId === "nocnica_hym_miniboss") {
            monster.isHymNocnica = true;
            monster.hymEventActive = false;
            monster.noRespawn = true;
            monster.behavior = "passive";
          }
          this.engine.monsters.set(monId, monster);
        }
      }
    }

    if (this.engine?.socketAoiState) {
      this.engine.socketAoiState.clear();
    }
    console.log(`[MapManager] ${this.engine.monsters.size} instâncias de monstros ativas nos mapas${onlyMapId ? ` (mapa ${onlyMapId})` : ""}.`);
  }

  tileToWorld(mapId, tileX, tileY) {
    const map = this.getMap(mapId);
    const scale = Number(map?.mapScale || 1.0);
    return {
      x: Math.round((Number(tileX) * 32 + 16) * scale),
      y: Math.round((Number(tileY) * 32 + 16) * scale)
    };
  }

  worldToTile(mapId, worldX, worldY) {
    const map = this.getMap(mapId);
    const scale = Number(map?.mapScale || 1.0);
    const tilePx = 32 * scale;
    return {
      tileX: Math.floor(Number(worldX) / tilePx),
      tileY: Math.floor(Number(worldY) / tilePx)
    };
  }

  isInSafeZone(mapId, worldX, worldY) {
    const map = this.getMap(mapId);
    if (!map || !Array.isArray(map.safeZones) || map.safeZones.length === 0) return false;
    for (const z of map.safeZones) {
      if (worldX >= z.x && worldX <= z.x + z.width && worldY >= z.y && worldY <= z.y + z.height) {
        return true;
      }
    }
    return false;
  }

  isPointInZone(zone, worldX, worldY) {
    if (!zone) return false;
    if (worldX < zone.x || worldX > zone.x + zone.width || worldY < zone.y || worldY > zone.y + zone.height) {
      return false;
    }
    if (zone.shape === "poly" && Array.isArray(zone.points) && zone.points.length >= 3) {
      let inside = false;
      const pts = zone.points;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const xi = pts[i].x;
        const yi = pts[i].y;
        const xj = pts[j].x;
        const yj = pts[j].y;
        const intersect = ((yi > worldY) !== (yj > worldY))
          && (worldX < ((xj - xi) * (worldY - yi)) / ((yj - yi) || 1e-9) + xi);
        if (intersect) inside = !inside;
      }
      return inside;
    }
    return true;
  }

  pickRandomPointInZones(mapId, zoneKey, isValidFn = null, nearPos = null) {
    const map = this.getMap(mapId);
    const zones = Array.isArray(map?.[zoneKey]) ? map[zoneKey] : [];
    if (zones.length === 0) return null;

    // Se nearPos for informado, prioriza zonas próximas a essa coordenada
    let pool = zones;
    if (nearPos && Number.isFinite(nearPos.x) && Number.isFinite(nearPos.y) && zones.length > 1) {
      const sorted = [...zones].sort((a, b) => {
        const da = Math.hypot((a.x + a.width / 2) - nearPos.x, (a.y + a.height / 2) - nearPos.y);
        const db = Math.hypot((b.x + b.width / 2) - nearPos.x, (b.y + b.height / 2) - nearPos.y);
        return da - db;
      });
      pool = sorted.slice(0, Math.min(2, sorted.length));
    }

    const weights = pool.map((z) => Math.max(100, Number(z.width || 32) * Number(z.height || 32)));
    const totalW = weights.reduce((s, w) => s + w, 0);

    for (let attempt = 0; attempt < 50; attempt++) {
      let r = Math.random() * totalW;
      let z = pool[0];
      for (let i = 0; i < pool.length; i++) {
        r -= weights[i];
        if (r <= 0) { z = pool[i]; break; }
      }
      const rx = Math.round(z.x + Math.random() * Math.max(4, z.width));
      const ry = Math.round(z.y + Math.random() * Math.max(4, z.height));
      if (!this.isPointInZone(z, rx, ry)) continue;
      if (this.isBlocked(mapId, rx, ry)) continue;
      if (typeof isValidFn === "function" && !isValidFn(rx, ry)) continue;
      return { x: rx, y: ry };
    }

    // Fallback determinístico no centro de uma zona do pool
    for (const z of pool) {
      const cx = Math.round(z.x + z.width / 2);
      const cy = Math.round(z.y + z.height / 2);
      const pos = this.findNearestWalkable(mapId, cx, cy, 8);
      if (pos && !this.isBlocked(mapId, pos.x, pos.y) && (!isValidFn || isValidFn(pos.x, pos.y))) {
        return pos;
      }
    }
    return null;
  }

  findNearestWalkableTile(mapId, x, y, maxRadiusPx = 512) {
    const map = this.getMap(mapId);
    if (!map || !map.collisionGrid) {
      return { x: Math.round(x), y: Math.round(y) };
    }
    const clampedX = Math.max(24, Math.min(map.width - 24, Number(x) || map.spawnX || 400));
    const clampedY = Math.max(24, Math.min(map.height - 24, Number(y) || map.spawnY || 400));
    const isSafeWithMargin = (px, py) => {
      if (this.isBlocked(mapId, px, py)) return false;
      const m = 14;
      return !this.isBlocked(mapId, px - m, py) && !this.isBlocked(mapId, px + m, py)
        && !this.isBlocked(mapId, px, py - m) && !this.isBlocked(mapId, px, py + m);
    };
    if (isSafeWithMargin(clampedX, clampedY)) {
      return { x: Math.round(clampedX), y: Math.round(clampedY) };
    }
    for (let r = 16; r <= maxRadiusPx; r += 16) {
      const steps = Math.max(8, Math.round((2 * Math.PI * r) / 16));
      for (let i = 0; i < steps; i++) {
        const ang = (i / steps) * Math.PI * 2;
        const nx = Math.round(clampedX + Math.cos(ang) * r);
        const ny = Math.round(clampedY + Math.sin(ang) * r);
        if (nx < 24 || nx > map.width - 24 || ny < 24 || ny > map.height - 24) continue;
        if (isSafeWithMargin(nx, ny)) return { x: nx, y: ny };
      }
    }
    return this.findNearestWalkable(mapId, clampedX, clampedY, 24);
  }

  findNearestWalkable(mapId, worldX, worldY, maxRadiusTiles = 12, options = {}) {
    const avoidSafeZone = Boolean(options?.avoidSafeZone);
    const map = this.getMap(mapId);
    if (!map || !map.collisionGrid) {
      return { x: Math.round(worldX), y: Math.round(worldY) };
    }
    const stride = map.collisionGridWidth;
    const maxRows = map.collisionGridHeight;
    const clampedX = Math.max(24, Math.min(map.width - 24, worldX));
    const clampedY = Math.max(24, Math.min(map.height - 24, worldY));

    const isValidPos = (px, py) => !this.isBlocked(mapId, px, py) && (!avoidSafeZone || !this.isInSafeZone(mapId, px, py));

    if (isValidPos(clampedX, clampedY)) {
      return { x: Math.round(clampedX), y: Math.round(clampedY) };
    }

    const startTx = Math.max(1, Math.min(stride - 2, Math.floor(clampedX / 32)));
    const startTy = Math.max(1, Math.min(maxRows - 2, Math.floor(clampedY / 32)));

    // Busca em espiral pelo tile caminhável mais próximo
    for (let r = 1; r <= maxRadiusTiles; r++) {
      for (let dx = -r; dx <= r; dx++) {
        for (let dy = -r; dy <= r; dy++) {
          if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
          const tx = startTx + dx;
          const ty = startTy + dy;
          if (tx < 1 || tx >= stride - 1 || ty < 1 || ty >= maxRows - 1) continue;
          if (map.collisionGrid[ty * stride + tx] === 0) {
            const cx = tx * 32 + 16;
            const cy = ty * 32 + 16;
            if (!avoidSafeZone || !this.isInSafeZone(mapId, cx, cy)) {
              return { x: cx, y: cy };
            }
          }
        }
      }
    }

    return { x: Math.round(map.spawnX || clampedX), y: Math.round(map.spawnY || clampedY) };
  }

  isBlocked(mapId, worldX, worldY) {
    const map = this.getMap(mapId);
    if (!map || !map.collisionGrid) return false;
    const stride = map.collisionGridWidth;
    const maxRows = map.collisionGridHeight;
    const tx = Math.floor(worldX / 32);
    const ty = Math.floor(worldY / 32);
    if (tx < 0 || tx >= stride || ty < 0 || ty >= maxRows) return true; // Fora dos limites é bloqueado
    const idx = ty * stride + tx;
    return map.collisionGrid[idx] === 1;
  }

  async loadNpcsFromDB() {
    try {
      const nextNpcs = new Map();
      // Fase 3 (3.2): Definição vem da tabela `npcs`; colocação (mapId, x, y) vem EXCLUSIVAMENTE do JSON do mapa.
      const res = await db.execute("SELECT * FROM npcs WHERE is_active = 1");
      const npcDefs = new Map();
      for (const row of res.rows) {
        let shopItems = [];
        let dialogueData = {};
        try { shopItems = JSON.parse(row.shop_items || "[]"); } catch {}
        try { dialogueData = JSON.parse(row.dialogue_data || "{}"); } catch {}
        npcDefs.set(row.id, { ...row, shopItems, dialogueData });
      }

      for (const [mapId, mapInfo] of this.maps.entries()) {
        if (!Array.isArray(mapInfo.data?.spawns)) continue;
        const mapScale = mapInfo.mapScale || 1.0;
        let npcSeq = 1;
        for (const sp of mapInfo.data.spawns) {
          if (sp.type === "npc" || sp.npcId) {
            const defId = sp.npcId || sp.id;
            const defIdLow = String(defId || "").toLowerCase();
            if ((defIdLow === "trevor" || String(sp.sprite || "").toLowerCase() === "trevor") && mapId !== "pomarbranco") {
              continue;
            }
            const def = npcDefs.get(defId) || null;
            const rawSpawnId = sp.id || defId || `npc_${npcSeq++}`;
            const spawnId = defId && !String(rawSpawnId).includes(String(defId)) ? `${rawSpawnId}_${defId}` : rawSpawnId;
            const entityKey = `${mapId}:${spawnId}`;
            const rawSx = Number.isFinite(Number(sp.tileX)) ? (Number(sp.tileX) * 32 + 16) : (Number(sp.x) > 100 ? Number(sp.x) : (Number(sp.x || 15) * 32 + 16));
            const rawSy = Number.isFinite(Number(sp.tileY)) ? (Number(sp.tileY) * 32 + 16) : (Number(sp.y) > 100 ? Number(sp.y) : (Number(sp.y || 15) * 32 + 16));
            const sx = Math.round(rawSx * mapScale);
            const sy = Math.round(rawSy * mapScale);

            nextNpcs.set(entityKey, {
              id: entityKey,
              npcId: def ? def.id : defId,
              name: def?.name || sp.name || "NPC",
              title: def?.title || sp.title || "",
              sprite: def?.sprite || sp.sprite || "gaunter",
              avatarUrl: def?.avatar_url || null,
              scale: Number(sp.scale ?? def?.scale ?? 0.24) || 0.24,
              facing: sp.facing || def?.facing || "down",
              mapId: mapId,
              x: sx,
              y: sy,
              baseX: sx,
              baseY: sy,
              targetX: sx,
              targetY: sy,
              behavior: def?.behavior || sp.behavior || "fixed",
              roleType: def?.role_type || sp.role_type || "dialogue",
              interactionRadius: Number(def?.interaction_radius) || 60,
              hasCollision: def ? !!def.has_collision : true,
              wanderRadius: (sp.radius ? sp.radius * 32 : 96) * mapScale,
              moveSpeed: 35,
              nextMoveTime: Date.now() + 1500 + Math.random() * 3000,
              isMoving: false,
              shopItems: def?.shopItems || [],
              dialogueData: def?.dialogueData || {},
              questIds: def?.quest_ids || "[]"
            });
          }
        }
      }

      this.npcs = nextNpcs;
      console.log(`[MapManager] ${this.npcs.size} entidades de NPC ativas no motor autoritativo (colocação via JSON do mapa).`);
    } catch (err) {
      console.error("[MapManager] Erro ao carregar NPCs:", err.message);
    }
  }

  async syncWorldDataFromDB(type = "all", mapId = null) {
    try {
      console.log(`[MapManager] Sincronização autoritativa Hot-Reload (DB -> RAM): type=${type}, mapId=${mapId}`);
      if (type === "maps" || type === "draft" || type === "publish" || type === "all") {
        await this.loadAllMaps();
        if (mapId) {
          this.relocateEntitiesOutOfCollision(mapId);
        } else {
          for (const mid of this.maps.keys()) this.relocateEntitiesOutOfCollision(mid);
        }
      }
      if (type === "monsters" || type === "spawns" || type === "publish" || type === "all") {
        await gameData.loadAll();
        this.populateMonstersFromMaps(mapId || null);
      }
      if (type === "npcs" || type === "publish" || type === "all") {
        await this.loadNpcsFromDB();
      }

      // Transmite evento de atualização em tempo real para TODOS os clientes conectados
      const payload = { type, mapId, version: Date.now(), timestamp: Date.now() };
      if (this.engine.io) {
        this.engine.io.emit("world_data_updated", payload);
      }
      return { success: true, timestamp: payload.timestamp };
    } catch (err) {
      console.error("[MapManager] Erro no hot-reload syncWorldDataFromDB:", err.message);
      return { success: false, error: err.message };
    }
  }

  /**
   * Fase 4D: Teste de alcançabilidade (BFS 4-direções) a partir do spawn do mapa
   * verificando se todos os NPCs e eventos do mapa são alcançáveis.
   */
  checkMapReachability(mapId) {
    const map = this.maps.get(mapId);
    if (!map) return { ok: false, error: `Mapa '${mapId}' não encontrado.` };
    const mapScale = map.mapScale || 1.0;
    const w = Math.max(1, map.collisionGridWidth || Math.ceil((map.width || 1024) / 32));
    const h = Math.max(1, map.collisionGridHeight || Math.ceil((map.height || 1024) / 32));
    const tileW = 32;
    const cols = new Uint8Array(w * h);
    if (Array.isArray(map.collisionGrid) && map.collisionGrid.length >= w * h) {
      for (let i = 0; i < w * h; i++) {
        if (map.collisionGrid[i] === 1) cols[i] = 1;
      }
    } else {
      const hdBoxes = map.data?.collisions || [];
      for (const box of hdBoxes) {
        const bw = (box.w !== undefined ? box.w : (box.width !== undefined ? box.width : 32)) * mapScale;
        const bh = (box.h !== undefined ? box.h : (box.height !== undefined ? box.height : 32)) * mapScale;
        const bx = (Number(box.x) || 0) * mapScale;
        const by = (Number(box.y) || 0) * mapScale;
        const minTx = Math.max(0, Math.floor(bx / tileW));
        const maxTx = Math.min(w - 1, Math.floor((bx + bw) / tileW));
        const minTy = Math.max(0, Math.floor(by / tileW));
        const maxTy = Math.min(h - 1, Math.floor((by + bh) / tileW));
        for (let ty = minTy; ty <= maxTy; ty++) {
          for (let tx = minTx; tx <= maxTx; tx++) {
            cols[ty * w + tx] = 1;
          }
        }
      }
    }

    const rawSpawnX = Number(map.spawnX ?? ((map.data?.playerSpawn?.x ?? (w * tileW) / 2) * mapScale));
    const rawSpawnY = Number(map.spawnY ?? ((map.data?.playerSpawn?.y ?? (h * tileW) / 2) * mapScale));
    const safeSpawn = this.findNearestWalkable(mapId, rawSpawnX, rawSpawnY) || { x: rawSpawnX, y: rawSpawnY };
    const startTx = Math.max(0, Math.min(w - 1, Math.floor(safeSpawn.x / tileW)));
    const startTy = Math.max(0, Math.min(h - 1, Math.floor(safeSpawn.y / tileW)));

    const isWalkable = (tx, ty) => {
      if (tx < 0 || ty < 0 || tx >= w || ty >= h) return false;
      return cols[ty * w + tx] !== 1;
    };

    let totalWalkable = 0;
    for (let i = 0; i < w * h; i++) {
      if (cols[i] !== 1) totalWalkable++;
    }

    const visited = new Uint8Array(w * h);
    const queue = [];
    if (isWalkable(startTx, startTy)) {
      visited[startTy * w + startTx] = 1;
      queue.push(startTx, startTy);
    }

    let head = 0;
    let reachableTiles = 0;
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    while (head < queue.length) {
      const cx = queue[head++];
      const cy = queue[head++];
      reachableTiles++;
      for (const [dx, dy] of dirs) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const nIdx = ny * w + nx;
        if (!visited[nIdx] && cols[nIdx] !== 1) {
          visited[nIdx] = 1;
          queue.push(nx, ny);
        }
      }
    }

    const isNearReachable = (tx, ty, radius = 2) => {
      for (let dy = -radius; dy <= radius; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
          const nx = tx + dx;
          const ny = ty + dy;
          if (nx >= 0 && ny >= 0 && nx < w && ny < h && visited[ny * w + nx] === 1) {
            return true;
          }
        }
      }
      return false;
    };

    const unreachableNpcs = [];
    for (const npc of this.npcs.values()) {
      if (npc.mapId !== mapId) continue;
      const ntx = Math.max(0, Math.min(w - 1, Math.floor(Number(npc.x || 0) / tileW)));
      const nty = Math.max(0, Math.min(h - 1, Math.floor(Number(npc.y || 0) / tileW)));
      if (!isNearReachable(ntx, nty, 2)) {
        unreachableNpcs.push({ id: npc.id, name: npc.name, tx: ntx, ty: nty });
      }
    }

    const unreachableEvents = [];
    const events = Array.isArray(map.data?.events) ? map.data.events : [];
    for (const ev of events) {
      const etx = Math.max(0, Math.min(w - 1, Number(ev.x || 0)));
      const ety = Math.max(0, Math.min(h - 1, Number(ev.y || 0)));
      if (!isNearReachable(etx, ety, 2)) {
        unreachableEvents.push({ id: ev.id, name: ev.name || ev.id, tx: etx, ty: ety });
      }
    }

    return {
      ok: true,
      mapId,
      width: w,
      height: h,
      spawnTile: { tx: startTx, ty: startTy },
      reachableTiles,
      totalWalkable,
      unreachableNpcs,
      unreachableEvents
    };
  }

  /**
   * Fase 5 (5.4): Ao pintar colisão ao vivo no editor, realoca jogadores e monstros presos no bloco novo.
   */
  relocateEntitiesOutOfCollision(mapId) {
    let relocatedPlayers = 0;
    let relocatedMonsters = 0;
    if (!this.maps.has(mapId)) return { relocatedPlayers, relocatedMonsters };

    if (this.engine?.players) {
      for (const p of this.engine.players.values()) {
        if (p.mapId !== mapId) continue;
        if (this.isBlocked(mapId, p.x, p.y)) {
          const safe = this.findNearestWalkable(mapId, p.x, p.y, 12);
          p.x = safe.x;
          p.y = safe.y;
          p.markDirty?.("position");
          if (this.engine.io && p.socketId) {
            this.engine.io.to(p.socketId).emit("correct_position", { x: p.x, y: p.y });
          }
          relocatedPlayers++;
        }
      }
    }

    if (this.engine?.monsters) {
      for (const m of this.engine.monsters.values()) {
        if (m.mapId !== mapId || m.state === "DEAD") continue;
        if (m.isUnstuckDisabled?.() || m.stationary || m.pinned || (mapId === "taverna" && m.y <= 9 * 32)) continue;
        if (this.isBlocked(mapId, m.x, m.y) || this.isInSafeZone(mapId, m.x, m.y)) {
          const safe = this.findNearestWalkable(mapId, m.x, m.y, 12, { avoidSafeZone: true });
          m.x = safe.x;
          m.y = safe.y;
          relocatedMonsters++;
        }
      }
    }
    return { relocatedPlayers, relocatedMonsters };
  }
}
