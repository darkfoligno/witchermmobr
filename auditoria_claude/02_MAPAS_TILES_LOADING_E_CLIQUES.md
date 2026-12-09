# 02 — Mapas, Tiles, Loading Real, Cliques e Troca de Herói



```js
// FILE: src/game/MapManager.js (L1-L679)
import { db } from "../db/client.js";
import { Monster } from "./Monster.js";
import { gameData } from "./GameData.js";
export class MapManager {
 constructor(gameEngine) {
  this.engine = gameEngine;
  this.maps = new Map();
  this.npcs = new Map();
  this.testRooms = new Map();
 }
 async loadAllMaps() {
  try {
   const res = await db.execute("SELECT * FROM maps");
   this.maps.clear();
   for (const row of res.rows) {
    let parsed = null;
    try {
     parsed = row.published_data ? JSON.parse(row.published_data) : { spawns: [], events: [], collisions: [], safeZones: [] };
    } catch {
     parsed = { spawns: [], events: [], collisions: [], safeZones: [] };
    }
    const mapScale = Number(row.map_scale) || 1.0;
    let baseW = row.width > 200 ? row.width : (row.width * 32 || 1024);
    let baseH = row.height > 200 ? row.height : (row.height * 32 || 768);
    let wPx = Math.round(baseW * mapScale);
    let hPx = Math.round(baseH * mapScale);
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
    const imageVersion = Number(parsed?.image_version) || Number(rawBg.includes("?v=") ? rawBg.split("?v=")[1] : 0) || Number(row.version) || 1;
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
    const mapBoxes = parsed?.collisions || [];
    const layerColl = parsed?.layers?.collision || parsed?.collision || [];
    const tileW = Math.ceil(wPx / 32);
    const tileH = Math.ceil(hPx / 32);
    const grid = new Array(tileW * tileH).fill(0);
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
    this.maps.set(row.id, {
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
     data: parsed
    });
   }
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
   if (npc.mapId === map.id) npcs.push(npc);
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
   events: Array.isArray(map.data?.events) ? map.data.events : [],
   spawns: Array.isArray(map.data?.spawns) ? map.data.spawns : [],
   npcs,
   spawnX: map.spawnX,
   spawnY: map.spawnY,
   playerSpawn: map.data?.playerSpawn || { x: map.nativeSpawnX, y: map.nativeSpawnY }
  };
 }
 getDefaultMap() {
  for (const [id, m] of this.maps.entries()) {
   if (m.isDefaultSpawn || (m.name && m.name.toLowerCase().includes("pomar"))) {
    return m;
   }
  }
  if (this.maps.has("pomarbranco")) return this.maps.get("pomarbranco");
  if (this.maps.has("pomar_branco")) return this.maps.get("pomar_branco");
  return this.getMap("pomarbranco");
 }
 getMap(mapId) {
  if (mapId && this.maps.has(mapId)) return this.maps.get(mapId);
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
  for (const [id, m] of this.maps.entries()) {
   if (m.isDefaultSpawn || (m.name && m.name.toLowerCase().includes("pomar"))) {
    return m;
   }
  }
  if (this.maps.has("map_parallax_751753")) return this.maps.get("map_parallax_751753");
  if (this.maps.has("pomar_branco")) return this.maps.get("pomar_branco");
  if (this.maps.has("vizima")) return this.maps.get("vizima");
  if (this.maps.has("kaer_morhen")) return this.maps.get("kaer_morhen");
  const firstMap = this.maps.values().next().value;
  if (firstMap) return firstMap;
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
 populateMonstersFromMaps() {
  this.engine.monsters.clear();
  let count = 1;
  for (const [mapId, mapInfo] of this.maps.entries()) {
   if (!mapInfo.data || !Array.isArray(mapInfo.data.spawns) || mapInfo.data.spawns.length === 0) continue;
   const mapScale = mapInfo.mapScale || 1.0;
   for (const sp of mapInfo.data.spawns) {
    if (!sp || !sp.monsterId) continue;
    const monCount = Math.max(1, Number(sp.count) || 1);
    const template = gameData.monsters.get(sp.monsterId);
    const roamTiles = Math.max(0, Number(sp.roamRadius ?? sp.roam_radius ?? (sp.moveMode === "roam" ? (sp.radius ?? 0) : 0)) || 0);
    const moveMode = sp.moveMode || (roamTiles > 0 ? "roam" : "stationary");
    const roamRadiusPx = moveMode === "roam" ? Math.round(roamTiles * 32 * mapScale) : 0;
    const spawnBehavior = sp.behavior || null;
    const baseX = Math.round((sp.tileX !== undefined ? (sp.tileX * 32 + 16) : (Number(sp.x) > 100 ? Number(sp.x) : (Number(sp.x) * 32 + 16))) * mapScale);
    const baseY = Math.round((sp.tileY !== undefined ? (sp.tileY * 32 + 16) : (Number(sp.y) > 100 ? Number(sp.y) : (Number(sp.y) * 32 + 16))) * mapScale);
    for (let i = 0; i < monCount; i++) {
     const monId = `mon_${mapId}_${count++}`;
     let rawX = baseX;
     let rawY = baseY;
     if (monCount > 1 && i > 0) {
      const angle = (i / monCount) * Math.PI * 2;
      const spread = Math.max(24, Math.min(roamRadiusPx || 36, 48));
      rawX = Math.round(baseX + Math.cos(angle) * spread);
      rawY = Math.round(baseY + Math.sin(angle) * spread);
     }
     const freePos = this.findNearestWalkable(mapId, rawX, rawY, 12, { avoidSafeZone: true });
     const monster = new Monster(monId, sp.monsterId, freePos.x, freePos.y, mapId, template, this, {
      moveMode,
      roamRadiusPx,
      behavior: spawnBehavior
     });
     this.engine.monsters.set(monId, monster);
    }
   }
  }
  if (this.engine?.socketAoiState) {
   this.engine.socketAoiState.clear();
  }
  console.log(`[MapManager] ${this.engine.monsters.size} instâncias de monstros criadas nos mapas.`);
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
  if (tx < 0 || tx >= stride || ty < 0 || ty >= maxRows) return true;
  const idx = ty * stride + tx;
  return map.collisionGrid[idx] === 1;
 }
 async loadNpcsFromDB() {
  try {
   this.npcs.clear();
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
    for (const sp of mapInfo.data.spawns) {
     if (sp.type === "npc" || sp.npcId) {
      const defId = sp.npcId || sp.id;
      const def = npcDefs.get(defId) || null;
      const entityKey = def ? def.id : (sp.id || defId);
      const sx = Math.round((sp.tileX !== undefined ? (sp.tileX * 32 + 16) : (Number(sp.x) > 100 ? Number(sp.x) : (Number(sp.x || 15) * 32 + 16))) * mapScale);
      const sy = Math.round((sp.tileY !== undefined ? (sp.tileY * 32 + 16) : (Number(sp.y) > 100 ? Number(sp.y) : (Number(sp.y || 15) * 32 + 16))) * mapScale);
      this.npcs.set(entityKey, {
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
   if (type === "monsters" || type === "spawns" || type === "all") {
    await gameData.loadAll();
    this.populateMonstersFromMaps();
   }
   if (type === "npcs" || type === "all") {
    await this.loadNpcsFromDB();
   }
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
 checkMapReachability(mapId) {
  const map = this.maps.get(mapId);
  if (!map) return { ok: false, error: `Mapa '${mapId}' não encontrado.` };
  const w = Math.max(1, Number(map.data?.width || Math.round((map.width || 1024) / 32)));
  const h = Math.max(1, Number(map.data?.height || Math.round((map.height || 1024) / 32)));
  const tileW = 32;
  const rawCols = map.data?.layers?.collision || [];
  const cols = new Uint8Array(w * h);
  for (let i = 0; i < Math.min(rawCols.length, cols.length); i++) {
   if (rawCols[i] === 1) cols[i] = 1;
  }
  const hdBoxes = map.data?.collisions || [];
  for (const box of hdBoxes) {
   const bw = box.w !== undefined ? box.w : (box.width !== undefined ? box.width : 32);
   const bh = box.h !== undefined ? box.h : (box.height !== undefined ? box.height : 32);
   const minTx = Math.max(0, Math.floor((Number(box.x) || 0) / tileW));
   const maxTx = Math.min(w - 1, Math.floor(((Number(box.x) || 0) + bw) / tileW));
   const minTy = Math.max(0, Math.floor((Number(box.y) || 0) / tileW));
   const maxTy = Math.min(h - 1, Math.floor(((Number(box.y) || 0) + bh) / tileW));
   for (let ty = minTy; ty <= maxTy; ty++) {
    for (let tx = minTx; tx <= maxTx; tx++) {
     cols[ty * w + tx] = 1;
    }
   }
  }
  const rawSpawnX = Number(map.data?.playerSpawn?.x ?? map.spawnX ?? (w * tileW) / 2);
  const rawSpawnY = Number(map.data?.playerSpawn?.y ?? map.spawnY ?? (h * tileW) / 2);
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
```

```js
// FILE: src/routes/admin/mapsRouter.js (L1-L1134)
import fs from "fs";
import path from "path";
import { db } from "../../db/client.js";
import { saveUploadedMedia, upsertMediaManifest } from "../../storage/mediaStorage.js";
import { MapDataSchema, validateWithSchema } from "../../security/schemas.js";
import { validateBase64Upload, sanitizeSafeKey, safeResolveInside } from "../../security/uploadValidator.js";
function getImageDimensions(filePath) {
 try {
  const buf = fs.readFileSync(filePath);
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4E && buf[3] === 0x47) {
   return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  }
  if (buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") {
   const type = buf.toString("ascii", 12, 16);
   if (type === "VP8X") {
    const width = 1 + buf.readUIntLE(24, 3);
    const height = 1 + buf.readUIntLE(27, 3);
    return { width, height };
   }
   if (type === "VP8 ") {
    const width = buf.readUInt16LE(26) & 0x3fff;
    const height = buf.readUInt16LE(28) & 0x3fff;
    return { width, height };
   }
   if (type === "VP8L") {
    const b1 = buf[21];
    const b2 = buf[22];
    const b3 = buf[23];
    const b4 = buf[24];
    const width = 1 + (((b2 & 0x3f) << 8) | b1);
    const height = 1 + (((b4 & 0xf) << 10) | (b3 << 2) | ((b2 & 0xc0) >> 6));
    return { width, height };
   }
  }
  if (buf[0] === 0xFF && buf[1] === 0xD8) {
   let offset = 2;
   while (offset < buf.length) {
    if (buf[offset] !== 0xFF) break;
    const marker = buf[offset + 1];
    if (marker === 0xC0 || marker === 0xC2) {
     return { height: buf.readUInt16BE(offset + 5), width: buf.readUInt16BE(offset + 7) };
    }
    const len = buf.readUInt16BE(offset + 2);
    offset += 2 + len;
   }
  }
 } catch (e) {}
 return { width: 1024, height: 1024 };
}
export function registerMapsRoutes(router, { gameEngine, checkAdminAuth, runHeavyTask, execFileAsync, rootDir }) {
 router.get("/maps/files", checkAdminAuth, async (req, res) => {
  try {
   const mapsDir = path.join(rootDir, "public", "assets", "maps");
   if (!fs.existsSync(mapsDir)) fs.mkdirSync(mapsDir, { recursive: true });
   const files = fs.readdirSync(mapsDir);
   const validExts = [".webp", ".png", ".jpg", ".jpeg"];
   const imageFiles = files
    .filter(f => validExts.some(ext => f.toLowerCase().endsWith(ext)))
    .map(f => {
     const fullPath = path.join(mapsDir, f);
     const stat = fs.statSync(fullPath);
     const dims = getImageDimensions(fullPath);
     const cols = Math.ceil(dims.width / 32);
     const rows = Math.ceil(dims.height / 32);
     const isOverlay = f.toLowerCase().includes("overlay") || f.toLowerCase().includes("telhado") || f.toLowerCase().includes("top");
     const isWebp = f.toLowerCase().endsWith(".webp");
     return {
      filename: f,
      url: `/assets/maps/${f}`,
      width: dims.width,
      height: dims.height,
      cols,
      rows,
      sizeKB: Math.round(stat.size / 1024),
      isOverlay,
      isWebp
     };
    })
    .sort((a, b) => {
     if (a.isWebp && !b.isWebp) return -1;
     if (!a.isWebp && b.isWebp) return 1;
     return a.filename.localeCompare(b.filename);
    });
   res.json(imageFiles);
  } catch (err) {
   res.status(500).json({ ok: false, error: err.message });
  }
 });
 router.post("/maps/:id/patch-image", checkAdminAuth, async (req, res) => {
  try {
   const mapId = String(req.params.id || "").trim();
   const { base64Data } = req.body || {};
   if (!base64Data) {
    return res.status(400).json({ ok: false, error: "Imagem base64 é obrigatória." });
   }
   const mapRes = await db.execute({
    sql: "SELECT id, name, draft_data, published_data FROM maps WHERE id = ? LIMIT 1",
    args: [mapId]
   });
   if (mapRes.rows.length === 0) {
    return res.status(404).json({ ok: false, error: `Mapa '${mapId}' não encontrado.` });
   }
   const mapRow = mapRes.rows[0];
   const upCheck = validateBase64Upload(base64Data, { kind: "image", maxBytes: 20 * 1024 * 1024 });
   if (!upCheck.ok) {
    return res.status(400).json({ ok: false, error: upCheck.error });
   }
   const mapsDir = path.join(rootDir, "public", "assets", "maps");
   const backupsDir = path.join(mapsDir, "backups");
   if (!fs.existsSync(mapsDir)) fs.mkdirSync(mapsDir, { recursive: true });
   if (!fs.existsSync(backupsDir)) fs.mkdirSync(backupsDir, { recursive: true });
   const cleanId = sanitizeSafeKey(mapId, "map");
   let draftObj = {};
   let pubObj = {};
   try { draftObj = JSON.parse(mapRow.draft_data || "{}"); } catch {}
   try { pubObj = JSON.parse(mapRow.published_data || "{}"); } catch {}
   const rawCurrBg = String(pubObj.bgImage || draftObj.bgImage || `/assets/maps/${cleanId}.png`).split("?")[0];
   const currBase = path.basename(rawCurrBg) || `${cleanId}.png`;
   const existingPath = safeResolveInside(mapsDir, currBase);
   const ts = Date.now();
   let backupFilename = null;
   if (existingPath && fs.existsSync(existingPath)) {
    const origExt = path.extname(currBase) || ".png";
    backupFilename = `${cleanId}_${ts}${origExt}`;
    const backupPath = safeResolveInside(backupsDir, backupFilename);
    if (backupPath) fs.copyFileSync(existingPath, backupPath);
   }
   const targetFilename = `${cleanId}${upCheck.ext}`;
   const stored = await saveUploadedMedia({
    category: "maps",
    filename: targetFilename,
    buffer: upCheck.buffer,
    contentType: upCheck.mime || "image/png"
   });
   await upsertMediaManifest({
    key: `map_${cleanId}`,
    category: "maps",
    filename: targetFilename,
    url: stored.url,
    sizeBytes: upCheck.buffer.length
   }).catch(() => {});
   const targetDiskPath = safeResolveInside(mapsDir, targetFilename);
   const dims = (targetDiskPath && fs.existsSync(targetDiskPath)) ? getImageDimensions(targetDiskPath) : { width: 0, height: 0 };
   const versionedUrl = `${stored.url}?v=${ts}`;
   draftObj.bgImage = versionedUrl;
   draftObj.backgroundImage = versionedUrl;
   draftObj.image_version = ts;
   pubObj.bgImage = versionedUrl;
   pubObj.backgroundImage = versionedUrl;
   pubObj.image_version = ts;
   await db.execute({
    sql: "UPDATE maps SET draft_data = ?, published_data = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
    args: [JSON.stringify(draftObj), JSON.stringify(pubObj), mapId]
   });
   await db.execute({
    sql: `INSERT INTO admin_audit_log (id, admin_user_id, action, target, details, ip)
      VALUES (?, ?, 'PATCH_MAP_IMAGE', ?, ?, ?)`,
    args: [
     `aud_patch_${ts}_${Math.floor(Math.random() * 10000)}`,
     String(req.adminActor?.username || "admin_key"),
     mapId,
     JSON.stringify({ bgImage: versionedUrl, backup: backupFilename, width: dims.width, height: dims.height }),
     String(req.ip || "127.0.0.1")
    ]
   }).catch(() => {});
   if (gameEngine?.mapManager?.syncWorldDataFromDB) {
    await gameEngine.mapManager.syncWorldDataFromDB("publish", mapId);
   }
   if (gameEngine?.io) {
    const livePayload = gameEngine.mapManager?.buildLiveMapPayload(mapId);
    if (livePayload) {
     gameEngine.io.to(mapId).emit("map_live_updated", livePayload);
    }
    gameEngine.io.emit("world_data_updated", {
     type: "map_image",
     mapId,
     bgImage: versionedUrl,
     imageUrl: stored.url,
     imageVersion: ts
    });
   }
   res.json({
    ok: true,
    mapId,
    bgImage: versionedUrl,
    imageVersion: ts,
    backupFilename,
    width: dims.width,
    height: dims.height,
    message: `Retoque salvo em '${mapRow.name}' (${dims.width}×${dims.height}px)! Backup anterior: ${backupFilename || "n/a"}.`
   });
  } catch (err) {
   res.status(500).json({ ok: false, error: err.message });
  }
 });
 router.post("/maps/upload-hd", checkAdminAuth, async (req, res) => {
  try {
   const { filename, base64Data, mapId, mapName } = req.body;
   if (!filename || !base64Data) {
    return res.status(400).json({ ok: false, error: "Arquivo de imagem do mapa e dados em base64 são obrigatórios." });
   }
   const upCheck = validateBase64Upload(base64Data, { kind: "image", maxBytes: 15 * 1024 * 1024 });
   if (!upCheck.ok) {
    return res.status(400).json({ ok: false, error: upCheck.error });
   }
   const cleanId = sanitizeSafeKey(mapId || path.parse(filename).name || "novo_mapa_hd", "mapa_hd");
   const cleanMapName = String(mapName || cleanId).replace(/["'`\\]/g, "").slice(0, 80);
   const mapsDir = path.join(rootDir, "public", "assets", "maps");
   if (!fs.existsSync(mapsDir)) fs.mkdirSync(mapsDir, { recursive: true });
   const rawTempPath = safeResolveInside(mapsDir, `raw_${cleanId}${upCheck.ext}`);
   if (!rawTempPath) return res.status(400).json({ ok: false, error: "ID de mapa inválido." });
   fs.writeFileSync(rawTempPath, upCheck.buffer);
   const processScript = path.join(rootDir, "scripts", "process_map.py");
   try {
    await runHeavyTask(() => execFileAsync("python", [processScript, "--input", rawTempPath, "--map-id", cleanId, "--map-name", cleanMapName], { cwd: rootDir, encoding: "utf8", timeout: 60000 }));
   } catch (pyErr) {
    console.error("[Upload HD Map] Erro ao executar process_map.py:", pyErr.message);
    return res.status(500).json({ ok: false, error: `Falha ao processar mapa HD com Python: ${pyErr.message}` });
   } finally {
    try { if (fs.existsSync(rawTempPath)) fs.unlinkSync(rawTempPath); } catch (_) {}
   }
   const metaPath = safeResolveInside(mapsDir, `${cleanId}.json`);
   if (!metaPath || !fs.existsSync(metaPath)) {
    return res.status(500).json({ ok: false, error: "Arquivo JSON de metadados do mapa não foi gerado." });
   }
   const mapMeta = JSON.parse(fs.readFileSync(metaPath, "utf8"));
   const pixelW = Math.max(64, Number(mapMeta.pixelWidth) || Number(mapMeta.width) * 32 || 1024);
   const pixelH = Math.max(64, Number(mapMeta.pixelHeight) || Number(mapMeta.height) * 32 || 768);
   const spawnX = Math.max(16, Math.min(pixelW - 16, Number(mapMeta.playerSpawn?.x) || Math.floor(pixelW / 2)));
   const spawnY = Math.max(16, Math.min(pixelH - 16, Number(mapMeta.playerSpawn?.y) || Math.floor(pixelH / 2)));
   const ambient = String(mapMeta.ambient || "temeria_forest").slice(0, 64);
   const existing = await db.execute({ sql: "SELECT version FROM maps WHERE id = ? LIMIT 1", args: [cleanId] });
   const nextVersion = existing.rows.length > 0 ? Number(existing.rows[0].version || 1) + 1 : 1;
   mapMeta.version = nextVersion;
   mapMeta.map_scale = Number(mapMeta.map_scale) || 1.0;
   const serialized = JSON.stringify(mapMeta);
   await db.execute({
    sql: `INSERT INTO maps (id, name, width, height, spawn_x, spawn_y, ambient_theme, draft_data, published_data, version, is_test_only, is_default_spawn, map_scale, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, CURRENT_TIMESTAMP)
      ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      width = excluded.width,
      height = excluded.height,
      spawn_x = excluded.spawn_x,
      spawn_y = excluded.spawn_y,
      ambient_theme = excluded.ambient_theme,
      draft_data = excluded.draft_data,
      published_data = excluded.published_data,
      version = excluded.version,
      map_scale = excluded.map_scale,
      updated_at = CURRENT_TIMESTAMP`,
    args: [cleanId, cleanMapName, pixelW, pixelH, spawnX, spawnY, ambient, serialized, serialized, nextVersion, mapMeta.map_scale]
   });
   const versionId = `mv_${cleanId}_v${nextVersion}_${Date.now()}`;
   await db.execute({
    sql: `INSERT INTO map_versions (id, map_id, version, data, created_by)
      VALUES (?, ?, ?, ?, ?)`,
    args: [versionId, cleanId, nextVersion, serialized, req.adminUser?.username || "admin"]
   });
   await gameEngine.mapManager.loadAllMaps();
   res.json({
    ok: true,
    mapId: cleanId,
    mapName: cleanMapName,
    version: nextVersion,
    versionId,
    urlPng: `/assets/maps/${cleanId}.png`,
    urlWebp: `/assets/maps/${cleanId}.webp`,
    urlJson: `/assets/maps/${cleanId}.json`,
    message: `Mapa HD '${cleanMapName}' (${cleanId}) importado, processado e registrado com sucesso!`
   });
  } catch (err) {
   console.error("[Admin Upload HD Map]", err);
   res.status(500).json({ ok: false, error: err.message });
  }
 });
 router.get("/bgm/list", checkAdminAuth, async (req, res) => {
  try {
   const bgmDir = path.join(rootDir, "public", "assets", "audio", "bgm");
   if (!fs.existsSync(bgmDir)) fs.mkdirSync(bgmDir, { recursive: true });
   const files = fs.readdirSync(bgmDir)
    .filter(f => f.endsWith(".mp3") || f.endsWith(".ogg") || f.endsWith(".wav") || f.endsWith(".m4a"))
    .map(f => {
     const stats = fs.statSync(path.join(bgmDir, f));
     return {
      filename: f,
      name: f.substring(0, f.lastIndexOf(".")),
      url: `/assets/audio/bgm/${f}`,
      size: stats.size
     };
    });
   res.json({ ok: true, files });
  } catch (err) {
   res.status(500).json({ ok: false, error: err.message });
  }
 });
 router.post("/bgm/upload", checkAdminAuth, async (req, res) => {
  try {
   const { filename, base64Data } = req.body;
   if (!filename || !base64Data) {
    return res.status(400).json({ ok: false, error: "Nome de arquivo e áudio base64 são obrigatórios." });
   }
   const upCheck = validateBase64Upload(base64Data, { kind: "audio", maxBytes: 12 * 1024 * 1024 });
   if (!upCheck.ok) {
    return res.status(400).json({ ok: false, error: upCheck.error });
   }
   const bgmDir = path.join(rootDir, "public", "assets", "audio", "bgm");
   if (!fs.existsSync(bgmDir)) fs.mkdirSync(bgmDir, { recursive: true });
   const cleanName = `${sanitizeSafeKey(filename, "bgm")}${upCheck.ext}`;
   const targetPath = safeResolveInside(bgmDir, cleanName);
   if (!targetPath) return res.status(400).json({ ok: false, error: "Nome de arquivo inválido." });
   fs.writeFileSync(targetPath, upCheck.buffer);
   res.json({
    ok: true,
    filename: cleanName,
    url: `/assets/audio/bgm/${cleanName}`,
    message: `Trilha BGM '${cleanName}' enviada com sucesso!`
   });
  } catch (err) {
   res.status(500).json({ ok: false, error: err.message });
  }
 });
 router.put("/maps/:id/bgm", checkAdminAuth, async (req, res) => {
  try {
   const { bgm_url } = req.body;
   const mapId = req.params.id;
   await db.execute({
    sql: "UPDATE maps SET bgm_url = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
    args: [bgm_url || null, mapId]
   });
   const mapRes = await db.execute({ sql: "SELECT draft_data, published_data FROM maps WHERE id = ? LIMIT 1", args: [mapId] });
   if (mapRes.rows.length > 0) {
    let draftObj = {};
    let pubObj = {};
    try { draftObj = JSON.parse(mapRes.rows[0].draft_data || "{}"); } catch(e) {}
    try { pubObj = JSON.parse(mapRes.rows[0].published_data || "{}"); } catch(e) {}
    draftObj.bgm = bgm_url || "";
    pubObj.bgm = bgm_url || "";
    await db.execute({
     sql: "UPDATE maps SET draft_data = ?, published_data = ? WHERE id = ?",
     args: [JSON.stringify(draftObj), JSON.stringify(pubObj), mapId]
    });
   }
   const mapJsonPath = path.join(rootDir, "public", "assets", "maps", `${mapId}.json`);
   if (fs.existsSync(mapJsonPath)) {
    try {
     const mJson = JSON.parse(fs.readFileSync(mapJsonPath, "utf8"));
     mJson.bgm = bgm_url || "";
     fs.writeFileSync(mapJsonPath, JSON.stringify(mJson, null, 2), "utf8");
    } catch (e) {}
   }
   await gameEngine.mapManager.loadAllMaps();
   res.json({ ok: true, mapId, bgm_url, message: "Música de fundo (BGM) atualizada com sucesso!" });
  } catch (err) {
   res.status(500).json({ ok: false, error: err.message });
  }
 });
 router.get("/maps", checkAdminAuth, async (req, res) => {
  try {
   const result = await db.execute("SELECT id, name, width, height, version, ambient_theme, bgm_url, is_test_only, is_default_spawn, map_scale, updated_at FROM maps ORDER BY name ASC");
   res.json(result.rows);
  } catch (err) {
   res.status(500).json({ ok: false, error: err.message });
  }
 });
 router.get("/maps/:id", checkAdminAuth, async (req, res) => {
  try {
   const result = await db.execute({ sql: "SELECT * FROM maps WHERE id = ? LIMIT 1", args: [req.params.id] });
   if (result.rows.length === 0) return res.status(404).json({ ok: false, error: "Mapa não encontrado." });
   const row = result.rows[0];
   res.json({
    ...row,
    draft_data: JSON.parse(row.draft_data || "{}"),
    published_data: JSON.parse(row.published_data || "{}")
   });
  } catch (err) {
   res.status(500).json({ ok: false, error: err.message });
  }
 });
 router.post("/maps", checkAdminAuth, async (req, res) => {
  try {
   const { id, name, width, height, ambient_theme, tilesetId, spawn_x, spawn_y } = req.body;
   const cleanId = (id || name || "novo_mapa").toLowerCase().replace(/[^a-z0-9_]/g, "_");
   const rawW = parseInt(width, 10) || 64;
   const rawH = parseInt(height, 10) || 50;
   const widthPx = rawW > 200 ? rawW : rawW * 32;
   const heightPx = rawH > 200 ? rawH : rawH * 32;
   const tilesW = Math.ceil(widthPx / 32);
   const tilesH = Math.ceil(heightPx / 32);
   let spawnX = parseInt(spawn_x, 10);
   let spawnY = parseInt(spawn_y, 10);
   if (!spawnX || !spawnY || spawnX >= widthPx || spawnY >= heightPx || spawnX < 16 || spawnY < 16) {
    spawnX = Math.floor(widthPx / 2);
    spawnY = Math.floor(heightPx / 2);
   }
   const emptyData = {
    width: tilesW,
    height: tilesH,
    tileSize: 32,
    tilesetId: tilesetId || "witcher_base",
    layers: {
     ground: new Array(tilesW * tilesH).fill(0),
     decor: new Array(tilesW * tilesH).fill(-1),
     over: new Array(tilesW * tilesH).fill(-1),
     collision: new Array(tilesW * tilesH).fill(0)
    },
    playerSpawn: { x: spawnX, y: spawnY, tileX: Math.floor(spawnX / 32), tileY: Math.floor(spawnY / 32) },
    spawns: [],
    events: [],
    ambient: ambient_theme || "forest",
    bgm: ""
   };
   const dataStr = JSON.stringify(emptyData);
   await db.execute({
    sql: `INSERT INTO maps (id, name, width, height, spawn_x, spawn_y, ambient_theme, draft_data, published_data, version)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
      ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      width = excluded.width,
      height = excluded.height,
      spawn_x = excluded.spawn_x,
      spawn_y = excluded.spawn_y,
      ambient_theme = excluded.ambient_theme`,
    args: [cleanId, name || cleanId, widthPx, heightPx, spawnX, spawnY, ambient_theme || "forest", dataStr, dataStr]
   });
   await gameEngine.mapManager.loadAllMaps();
   res.json({ ok: true, id: cleanId, message: `Novo mapa '${name}' criado com sucesso!` });
  } catch (err) {
   res.status(500).json({ ok: false, error: err.message });
  }
 });
 router.put("/maps/:id", checkAdminAuth, async (req, res) => {
  try {
   const { name, ambient_theme, draft_data, mapData, publish, data } = req.body;
   const targetData = draft_data || mapData || data;
   if (targetData) {
    const mapCheck = validateWithSchema(MapDataSchema, targetData, 4 * 1024 * 1024);
    if (!mapCheck.ok) {
     return res.status(400).json({ ok: false, error: `Dados de mapa inválidos: ${mapCheck.error}` });
    }
    const dataObj = mapCheck.value || {};
   if (Array.isArray(dataObj.spawns)) {
    for (const sp of dataObj.spawns) {
     if (sp && Number.isFinite(Number(sp.x)) && Number.isFinite(Number(sp.y)) && Number(sp.x) <= 200 && Number(sp.y) <= 200) {
      sp.tileX = Number(sp.x);
      sp.tileY = Number(sp.y);
     }
    }
   }
    const mapScale = req.body.map_scale !== undefined ? parseFloat(req.body.map_scale) : (dataObj.map_scale !== undefined ? parseFloat(dataObj.map_scale) : null);
    if (mapScale !== null && !isNaN(mapScale)) {
     dataObj.map_scale = mapScale;
    }
    const rawW = dataObj.width ? dataObj.width : null;
    const rawH = dataObj.height ? dataObj.height : null;
    const widthPx = rawW ? (rawW > 200 ? rawW : rawW * 32) : null;
    const heightPx = rawH ? (rawH > 200 ? rawH : rawH * 32) : null;
    const prevRes = await db.execute({ sql: "SELECT spawn_x, spawn_y FROM maps WHERE id = ? LIMIT 1", args: [req.params.id] });
    const prevSpawnX = Number(prevRes.rows[0]?.spawn_x || 0);
    const prevSpawnY = Number(prevRes.rows[0]?.spawn_y || 0);
    const rawSpawn = dataObj.playerSpawn || dataObj.spawn || null;
    let spawnX = rawSpawn?.x !== undefined ? Math.round(Number(rawSpawn.x)) : (rawSpawn?.tileX !== undefined ? Math.round(Number(rawSpawn.tileX) * 32 + 16) : (dataObj.spawn_x ? parseInt(dataObj.spawn_x, 10) : null));
    let spawnY = rawSpawn?.y !== undefined ? Math.round(Number(rawSpawn.y)) : (rawSpawn?.tileY !== undefined ? Math.round(Number(rawSpawn.tileY) * 32 + 16) : (dataObj.spawn_y ? parseInt(dataObj.spawn_y, 10) : null));
    if (widthPx && heightPx) {
     if (!spawnX || !spawnY || spawnX >= widthPx || spawnY >= heightPx || spawnX < 16 || spawnY < 16) {
      spawnX = Math.floor(widthPx / 2);
      spawnY = Math.floor(heightPx / 2);
     }
     const canonicalSpawn = { x: spawnX, y: spawnY, tileX: Math.floor(spawnX / 32), tileY: Math.floor(spawnY / 32) };
     dataObj.playerSpawn = canonicalSpawn;
     dataObj.spawn = { ...canonicalSpawn };
    }
    const imgVersion = Date.now();
    if (publish !== false) {
     const rawBg = String(dataObj.bgImage || dataObj.backgroundImage || `/assets/maps/${req.params.id}.png`).split("?")[0];
     const versionedBg = `${rawBg}?v=${imgVersion}`;
     dataObj.bgImage = versionedBg;
     dataObj.backgroundImage = versionedBg;
     dataObj.image_version = imgVersion;
    }
    const dataStr = JSON.stringify(dataObj);
    if (publish !== false) {
     await db.execute({
      sql: `UPDATE maps
      SET name = COALESCE(?, name),
      ambient_theme = COALESCE(?, ambient_theme),
      map_scale = COALESCE(?, map_scale),
      draft_data = ?,
      published_data = ?,
      width = COALESCE(?, width),
      height = COALESCE(?, height),
      spawn_x = COALESCE(?, spawn_x),
      spawn_y = COALESCE(?, spawn_y),
      updated_at = CURRENT_TIMESTAMP
      WHERE id = ?`,
      args: [name || null, ambient_theme || null, mapScale || null, dataStr, dataStr, widthPx, heightPx, spawnX, spawnY, req.params.id]
     });
    } else {
     await db.execute({
      sql: `UPDATE maps
      SET name = COALESCE(?, name),
      ambient_theme = COALESCE(?, ambient_theme),
      map_scale = COALESCE(?, map_scale),
      draft_data = ?,
      width = COALESCE(?, width),
      height = COALESCE(?, height),
      spawn_x = COALESCE(?, spawn_x),
      spawn_y = COALESCE(?, spawn_y),
      updated_at = CURRENT_TIMESTAMP
      WHERE id = ?`,
      args: [name || null, ambient_theme || null, mapScale || null, dataStr, widthPx, heightPx, spawnX, spawnY, req.params.id]
     });
    }
    req._spawnChanged = publish !== false && Number.isFinite(spawnX) && Number.isFinite(spawnY) && (spawnX !== prevSpawnX || spawnY !== prevSpawnY);
   } else {
    const mapScale = req.body.map_scale !== undefined ? parseFloat(req.body.map_scale) : null;
    if (!name && mapScale === null) return res.status(400).json({ ok: false, error: "Nome do mapa obrigatório." });
    await db.execute({
     sql: "UPDATE maps SET name = COALESCE(?, name), ambient_theme = COALESCE(?, ambient_theme), map_scale = COALESCE(?, map_scale), updated_at = CURRENT_TIMESTAMP WHERE id = ?",
     args: [name || null, ambient_theme || null, mapScale || null, req.params.id]
    });
   }
   if (gameEngine && gameEngine.mapManager) {
    await gameEngine.mapManager.syncWorldDataFromDB("publish", req.params.id);
   }
   const updatedMap = gameEngine?.mapManager?.getMap(req.params.id);
   if (req._spawnChanged && updatedMap) {
    await db.execute({
     sql: "UPDATE characters SET pos_x = ?, pos_y = ? WHERE map_id = ?",
     args: [updatedMap.spawnX, updatedMap.spawnY, req.params.id]
    });
    if (gameEngine?.players) {
     for (const p of gameEngine.players.values()) {
      if (p.mapId === req.params.id) {
      p.x = updatedMap.spawnX;
      p.y = updatedMap.spawnY;
      p.resetMovementBudget?.();
      p.markDirty?.("position");
      if (gameEngine.io && p.socketId) {
      gameEngine.io.to(p.socketId).emit("correct_position", { x: updatedMap.spawnX, y: updatedMap.spawnY });
      }
      }
     }
    }
   }
   if (gameEngine?.io && updatedMap) {
    const livePayload = gameEngine.mapManager.buildLiveMapPayload(req.params.id);
    if (livePayload) {
     gameEngine.io.to(req.params.id).emit("map_live_updated", livePayload);
    }
    gameEngine.io.emit("map_collision_updated", {
     mapId: req.params.id,
     map: updatedMap.data,
     mapScale: updatedMap.mapScale || 1.0,
     nativeWidth: updatedMap.nativeWidth,
     nativeHeight: updatedMap.nativeHeight,
     safeZones: updatedMap.data?.safeZones || []
    });
   }
   res.json({ ok: true, message: `Mapa '${name || req.params.id}' salvo e sincronizado com sucesso!` });
  } catch (err) {
   res.status(500).json({ ok: false, error: err.message });
  }
 });
 router.put("/maps/:id/draft", checkAdminAuth, async (req, res) => {
  try {
   const { draft_data } = req.body;
   const mapCheck = validateWithSchema(MapDataSchema, draft_data, 4 * 1024 * 1024);
   if (!mapCheck.ok) {
    return res.status(400).json({ ok: false, error: `draft_data inválido: ${mapCheck.error}` });
   }
   const dataObj = mapCheck.value || {};
   if (Array.isArray(dataObj.spawns)) {
    for (const sp of dataObj.spawns) {
     if (sp && Number.isFinite(Number(sp.x)) && Number.isFinite(Number(sp.y)) && Number(sp.x) <= 200 && Number(sp.y) <= 200) {
      sp.tileX = Number(sp.x);
      sp.tileY = Number(sp.y);
     }
    }
   }
   const rawW = dataObj.width ? dataObj.width : null;
   const rawH = dataObj.height ? dataObj.height : null;
   const widthPx = rawW ? (rawW > 200 ? rawW : rawW * 32) : null;
   const heightPx = rawH ? (rawH > 200 ? rawH : rawH * 32) : null;
   const rawDraftSpawn = dataObj.playerSpawn || dataObj.spawn || null;
   let spawnX = null;
   let spawnY = null;
   if (rawDraftSpawn) {
    if (Number.isFinite(Number(rawDraftSpawn.x))) {
     spawnX = Math.round(Number(rawDraftSpawn.x));
    } else if (Number.isFinite(Number(rawDraftSpawn.tileX))) {
     spawnX = Math.round(Number(rawDraftSpawn.tileX) * 32 + 16);
    }
    if (Number.isFinite(Number(rawDraftSpawn.y))) {
     spawnY = Math.round(Number(rawDraftSpawn.y));
    } else if (Number.isFinite(Number(rawDraftSpawn.tileY))) {
     spawnY = Math.round(Number(rawDraftSpawn.tileY) * 32 + 16);
    }
   }
   if (!Number.isFinite(spawnX) && dataObj.spawn_x) spawnX = parseInt(dataObj.spawn_x, 10);
   if (!Number.isFinite(spawnY) && dataObj.spawn_y) spawnY = parseInt(dataObj.spawn_y, 10);
   if (widthPx && heightPx) {
    if (!spawnX || !spawnY || spawnX >= widthPx || spawnY >= heightPx || spawnX < 16 || spawnY < 16) {
     spawnX = Math.floor(widthPx / 2);
     spawnY = Math.floor(heightPx / 2);
    }
    const canonicalSpawn = { x: spawnX, y: spawnY, tileX: Math.floor(spawnX / 32), tileY: Math.floor(spawnY / 32) };
    dataObj.playerSpawn = canonicalSpawn;
    dataObj.spawn = { ...canonicalSpawn };
   }
   const dataStr = JSON.stringify(dataObj);
   await db.execute({
    sql: `UPDATE maps
      SET draft_data = ?,
      width = COALESCE(?, width),
      height = COALESCE(?, height),
      spawn_x = COALESCE(?, spawn_x),
      spawn_y = COALESCE(?, spawn_y),
      updated_at = CURRENT_TIMESTAMP
      WHERE id = ?`,
    args: [dataStr, widthPx, heightPx, spawnX, spawnY, req.params.id]
   });
   if (gameEngine && gameEngine.mapManager) {
    await gameEngine.mapManager.syncWorldDataFromDB("draft", req.params.id);
   }
   res.json({ ok: true, message: "Rascunho do mapa salvo no banco!" });
  } catch (err) {
   res.status(500).json({ ok: false, error: err.message });
  }
 });
 router.post("/maps/:id/publish", checkAdminAuth, async (req, res) => {
  try {
   const mapId = req.params.id;
   const mapRes = await db.execute({ sql: "SELECT draft_data, published_data, version, spawn_x, spawn_y FROM maps WHERE id = ? LIMIT 1", args: [mapId] });
   if (mapRes.rows.length === 0) return res.status(404).json({ ok: false, error: "Mapa não encontrado." });
   const row = mapRes.rows[0];
   let prevSpawnX = Number(row.spawn_x || 0);
   let prevSpawnY = Number(row.spawn_y || 0);
   try {
    const prevPub = JSON.parse(row.published_data || "{}");
    const ps = prevPub.playerSpawn || prevPub.spawn || null;
    if (ps) {
     if (Number.isFinite(Number(ps.x))) prevSpawnX = Math.round(Number(ps.x));
     else if (Number.isFinite(Number(ps.tileX))) prevSpawnX = Math.round(Number(ps.tileX) * 32 + 16);
     if (Number.isFinite(Number(ps.y))) prevSpawnY = Math.round(Number(ps.y));
     else if (Number.isFinite(Number(ps.tileY))) prevSpawnY = Math.round(Number(ps.tileY) * 32 + 16);
    }
   } catch (_) {}
   const newVersion = (row.version || 1) + 1;
   const imgVersion = Date.now();
   let widthPx = null;
   let heightPx = null;
   let spawnX = null;
   let spawnY = null;
   let publishedStr = row.draft_data || "{}";
   try {
    const dObj = JSON.parse(row.draft_data || "{}");
    if (dObj.width && dObj.height) {
     widthPx = dObj.width > 200 ? dObj.width : dObj.width * 32;
     heightPx = dObj.height > 200 ? dObj.height : dObj.height * 32;
    }
    const rawSpawn = dObj.playerSpawn || dObj.spawn || null;
    if (rawSpawn) {
     if (Number.isFinite(Number(rawSpawn.x))) {
      spawnX = Math.round(Number(rawSpawn.x));
     } else if (Number.isFinite(Number(rawSpawn.tileX))) {
      spawnX = Math.round(Number(rawSpawn.tileX) * 32 + 16);
     }
     if (Number.isFinite(Number(rawSpawn.y))) {
      spawnY = Math.round(Number(rawSpawn.y));
     } else if (Number.isFinite(Number(rawSpawn.tileY))) {
      spawnY = Math.round(Number(rawSpawn.tileY) * 32 + 16);
     }
    }
    if (widthPx && heightPx) {
     if (!spawnX || !spawnY || spawnX >= widthPx || spawnY >= heightPx || spawnX < 16 || spawnY < 16) {
      spawnX = Math.floor(widthPx / 2);
      spawnY = Math.floor(heightPx / 2);
     }
    }
    if (Number.isFinite(spawnX) && Number.isFinite(spawnY)) {
     const canonicalSpawn = { x: spawnX, y: spawnY, tileX: Math.floor(spawnX / 32), tileY: Math.floor(spawnY / 32) };
     dObj.playerSpawn = canonicalSpawn;
     dObj.spawn = { ...canonicalSpawn };
    }
    const rawBg = String(dObj.bgImage || dObj.backgroundImage || `/assets/maps/${mapId}.png`).split("?")[0];
    const versionedBg = `${rawBg}?v=${imgVersion}`;
    dObj.bgImage = versionedBg;
    dObj.backgroundImage = versionedBg;
    dObj.image_version = imgVersion;
    dObj.version = newVersion;
    if (dObj.layers && Array.isArray(dObj.layers.collision)) {
     delete dObj.collisions;
     delete dObj.collisionGrid;
    }
    publishedStr = JSON.stringify(dObj);
   } catch (e) {}
   await db.execute({
    sql: `UPDATE maps
      SET draft_data = ?,
      published_data = ?,
      width = COALESCE(?, width),
      height = COALESCE(?, height),
      spawn_x = COALESCE(?, spawn_x),
      spawn_y = COALESCE(?, spawn_y),
      version = ?,
      updated_at = CURRENT_TIMESTAMP
      WHERE id = ?`,
    args: [publishedStr, publishedStr, widthPx, heightPx, spawnX, spawnY, newVersion, mapId]
   });
   const versionId = `mv_${mapId}_v${newVersion}_${imgVersion}`;
   await db.execute({
    sql: `INSERT INTO map_versions (id, map_id, version, data, created_by) VALUES (?, ?, ?, ?, ?)`,
    args: [versionId, mapId, newVersion, publishedStr, req.adminUser?.username || "admin"]
   });
   await db.execute({
    sql: `DELETE FROM map_versions WHERE map_id = ? AND id NOT IN (
      SELECT id FROM map_versions WHERE map_id = ? ORDER BY version DESC, created_at DESC LIMIT 20
      )`,
    args: [mapId, mapId]
   });
   if (gameEngine && gameEngine.mapManager) {
    await gameEngine.mapManager.syncWorldDataFromDB("publish", mapId);
   }
   const updatedMap = gameEngine?.mapManager?.getMap(mapId);
   const cleanCollisionLayer = Array.isArray(updatedMap?.collisionGrid)
    ? Array.from(updatedMap.collisionGrid)
    : (Array.isArray(updatedMap?.data?.layers?.collision) ? updatedMap.data.layers.collision : null);
   if (cleanCollisionLayer && gameEngine?.io) {
    gameEngine.io.to(mapId).emit("map_collisions_updated", {
     mapId,
     collision: cleanCollisionLayer,
     width: updatedMap?.collisionGridWidth || null,
     height: updatedMap?.collisionGridHeight || null
    });
   }
   const spawnChanged = Number.isFinite(spawnX) && Number.isFinite(spawnY) && (spawnX !== prevSpawnX || spawnY !== prevSpawnY);
   let updatedCharactersCount = 0;
   if (spawnChanged && updatedMap) {
    const worldSpawnX = updatedMap.spawnX;
    const worldSpawnY = updatedMap.spawnY;
    const updRes = await db.execute({
     sql: "UPDATE characters SET pos_x = ?, pos_y = ? WHERE map_id = ?",
     args: [worldSpawnX, worldSpawnY, mapId]
    });
    updatedCharactersCount = Number(updRes?.rowsAffected || 0);
    if (gameEngine?.players) {
     for (const p of gameEngine.players.values()) {
      if (p.mapId === mapId) {
      p.x = worldSpawnX;
      p.y = worldSpawnY;
      p.resetMovementBudget?.();
      p.markDirty?.("position");
      if (gameEngine.io && p.socketId) {
      gameEngine.io.to(p.socketId).emit("correct_position", { x: worldSpawnX, y: worldSpawnY });
      }
      }
     }
    }
   }
   if (gameEngine?.io && updatedMap) {
    const livePayload = gameEngine.mapManager.buildLiveMapPayload(mapId);
    if (livePayload) {
     gameEngine.io.to(mapId).emit("map_live_updated", livePayload);
    }
    gameEngine.io.emit("map_collision_updated", {
     mapId,
     map: updatedMap.data,
     mapScale: updatedMap.mapScale || 1.0,
     nativeWidth: updatedMap.nativeWidth,
     nativeHeight: updatedMap.nativeHeight,
     safeZones: updatedMap.data?.safeZones || []
    });
   }
   res.json({
    ok: true,
    version: newVersion,
    imageVersion: imgVersion,
    versionId,
    spawnChanged,
    updatedCharactersCount,
    spawnX: updatedMap?.spawnX ?? spawnX,
    spawnY: updatedMap?.spawnY ?? spawnY,
    message: `Mapa publicado com sucesso na versão ${newVersion}!`
   });
  } catch (err) {
   res.status(500).json({ ok: false, error: err.message });
  }
 });
 router.get("/maps/:id/reachability", checkAdminAuth, (req, res) => {
  try {
   const report = gameEngine?.mapManager?.checkMapReachability(req.params.id);
   if (!report || !report.ok) {
    return res.status(404).json(report || { ok: false, error: "Mapa não encontrado." });
   }
   return res.json(report);
  } catch (err) {
   return res.status(500).json({ ok: false, error: err.message });
  }
 });
 router.get("/maps/:id/versions", checkAdminAuth, async (req, res) => {
  try {
   const rs = await db.execute({
    sql: "SELECT id, map_id, version, created_by, created_at FROM map_versions WHERE map_id = ? ORDER BY version DESC, created_at DESC LIMIT 20",
    args: [req.params.id]
   });
   res.json({ ok: true, versions: rs.rows });
  } catch (err) {
   res.status(500).json({ ok: false, error: err.message });
  }
 });
 router.post("/maps/:id/rollback", checkAdminAuth, async (req, res) => {
  try {
   const mapId = req.params.id;
   const { versionId, version } = req.body || {};
   const verRes = versionId
    ? await db.execute({ sql: "SELECT * FROM map_versions WHERE id = ? AND map_id = ? LIMIT 1", args: [versionId, mapId] })
    : await db.execute({ sql: "SELECT * FROM map_versions WHERE map_id = ? AND version = ? ORDER BY created_at DESC LIMIT 1", args: [mapId, Number(version)] });
   if (verRes.rows.length === 0) {
    return res.status(404).json({ ok: false, error: "Versão do mapa não encontrada para rollback." });
   }
   const snap = verRes.rows[0];
   const restoredDataStr = snap.data || "{}";
   await db.execute({
    sql: `UPDATE maps SET draft_data = ?, published_data = ?, version = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
    args: [restoredDataStr, restoredDataStr, snap.version, mapId]
   });
   if (gameEngine && gameEngine.mapManager) {
    await gameEngine.mapManager.syncWorldDataFromDB("publish", mapId);
    await gameEngine.mapManager.syncWorldDataFromDB("npcs", mapId);
   }
   const updatedMap = gameEngine?.mapManager?.getMap(mapId);
   if (gameEngine?.io && updatedMap) {
    gameEngine.io.emit("map_collision_updated", {
     mapId,
     map: updatedMap.data,
     mapScale: updatedMap.mapScale || 1.0
    });
   }
   let relocatedCount = 0;
   if (gameEngine?.players && gameEngine?.mapManager) {
    for (const p of gameEngine.players.values()) {
     if (p.mapId === mapId && gameEngine.mapManager.isBlocked(mapId, p.x, p.y)) {
      const safe = gameEngine.mapManager.findNearestWalkable(mapId, p.x, p.y, 20);
      p.x = safe.x;
      p.y = safe.y;
      if (typeof p.resetMovementBudget === "function") p.resetMovementBudget();
      if (gameEngine.io && p.socketId) {
      gameEngine.io.to(p.socketId).emit("correct_position", { x: p.x, y: p.y });
      }
      relocatedCount++;
     }
    }
   }
   res.json({
    ok: true,
    mapId,
    restoredVersion: snap.version,
    versionId: snap.id,
    relocatedPlayers: relocatedCount,
    message: `Mapa '${mapId}' restaurado para a versão ${snap.version}!${relocatedCount > 0 ? ` (${relocatedCount} jogador(es) realocado(s))` : ""}`
   });
  } catch (err) {
   res.status(500).json({ ok: false, error: err.message });
  }
 });
 router.delete("/maps/:id", checkAdminAuth, async (req, res) => {
  try {
   const mapId = req.params.id;
   const countRes = await db.execute("SELECT count(*) as c FROM maps");
   if ((countRes.rows[0]?.c || 0) <= 1) {
    return res.status(400).json({ ok: false, error: "Não é permitido excluir o único mapa do mundo." });
   }
   const mapMeta = await db.execute({ sql: "SELECT is_default_spawn FROM maps WHERE id = ? LIMIT 1", args: [mapId] });
   if (Number(mapMeta.rows[0]?.is_default_spawn) === 1) {
    return res.status(409).json({ ok: false, error: `Não é possível excluir '${mapId}': mapa é o spawn padrão (is_default_spawn=1).` });
   }
   const refs = [];
   const chars = await db.execute({ sql: "SELECT COUNT(*) as c FROM characters WHERE map_id = ?", args: [mapId] });
   if (Number(chars.rows[0]?.c || 0) > 0) refs.push(`characters (${chars.rows[0].c})`);
   const wb = await db.execute({ sql: "SELECT COUNT(*) as c FROM world_bosses WHERE map_id = ?", args: [mapId] });
   if (Number(wb.rows[0]?.c || 0) > 0) refs.push(`world_bosses (${wb.rows[0].c})`);
   if (refs.length > 0) {
    return res.status(409).json({ ok: false, error: `Não é possível excluir o mapa '${mapId}': em uso em ${refs.join(", ")}.` });
   }
   await db.execute({ sql: "DELETE FROM maps WHERE id = ?", args: [mapId] });
   await gameEngine.mapManager.loadAllMaps();
   res.json({ ok: true, message: `Mapa '${mapId}' excluído do mundo com sucesso!` });
  } catch (err) {
   res.status(500).json({ ok: false, error: err.message });
  }
 });
 router.put("/maps/:id/set-default-spawn", checkAdminAuth, async (req, res) => {
  try {
   const mapId = req.params.id;
   const exists = await db.execute({ sql: "SELECT id, name, spawn_x, spawn_y FROM maps WHERE id = ? LIMIT 1", args: [mapId] });
   if (exists.rows.length === 0) return res.status(404).json({ ok: false, error: "Mapa não encontrado." });
   await db.execute("UPDATE maps SET is_default_spawn = 0");
   await db.execute({ sql: "UPDATE maps SET is_default_spawn = 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?", args: [mapId] });
   await gameEngine.mapManager.loadAllMaps();
   res.json({ ok: true, message: `O mapa '${exists.rows[0].name}' agora é o Ponto Inicial (Spawn Principal) do jogo!` });
  } catch (err) {
   res.status(500).json({ ok: false, error: err.message });
  }
 });
 router.post("/maps/:id/teleport-all", checkAdminAuth, async (req, res) => {
  try {
   const mapId = req.params.id;
   const targetMap = gameEngine.mapManager.getMap(mapId);
   if (!targetMap) {
    return res.status(404).json({ ok: false, error: `Mapa '${mapId}' não encontrado.` });
   }
   const w = (targetMap.data && targetMap.data.width) || Math.ceil((targetMap.width || 1600) / 32);
   const h = (targetMap.data && targetMap.data.height) || Math.ceil((targetMap.height || 1280) / 32);
   const cols = (targetMap.data && targetMap.data.layers && targetMap.data.layers.collision) || [];
   let centerTx = Math.floor(w / 2);
   let centerTy = Math.floor(h / 2);
   let foundX = centerTx;
   let foundY = centerTy;
   let found = false;
   for (let r = 0; r < Math.max(w, h); r++) {
    for (let dx = -r; dx <= r; dx++) {
     for (let dy = -r; dy <= r; dy++) {
      const tx = centerTx + dx;
      const ty = centerTy + dy;
      if (tx >= 1 && tx < w - 1 && ty >= 1 && ty < h - 1) {
      const idx = ty * w + tx;
      if (cols[idx] === 0 || cols[idx] === undefined) {
      foundX = tx;
      foundY = ty;
      found = true;
      break;
      }
      }
     }
     if (found) break;
    }
    if (found) break;
   }
   const maxMapW = (targetMap.width && targetMap.width > 200) ? targetMap.width : (w * 32);
   const maxMapH = (targetMap.height && targetMap.height > 200) ? targetMap.height : (h * 32);
   const spawnX = (targetMap.spawnX && targetMap.spawnX >= 16 && targetMap.spawnX < maxMapW) ? targetMap.spawnX : (foundX * 32 + 16);
   const spawnY = (targetMap.spawnY && targetMap.spawnY >= 16 && targetMap.spawnY < maxMapH) ? targetMap.spawnY : (foundY * 32 + 16);
   let count = 0;
   if (gameEngine.players && gameEngine.players.size > 0) {
    for (const [socketId, player] of gameEngine.players.entries()) {
     const oldMapId = player.mapId;
     const socket = gameEngine.io ? gameEngine.io.sockets.sockets.get(socketId) : null;
     if (socket) {
      socket.leave(oldMapId);
      socket.to(oldMapId).emit("player_left", player.id);
     }
     player.mapId = targetMap.id;
     player.x = spawnX;
     player.y = spawnY;
     player.spawnProtectionUntil = Date.now() + 5000;
     if (socket) {
      socket.join(targetMap.id);
      socket.emit("fast_travel_success", {
      player: player.toSnapshot(),
      map: {
      id: targetMap.id,
      name: targetMap.name,
      version: targetMap.version,
      ...targetMap.data
      }
      });
     }
     try {
      await db.execute({
      sql: "UPDATE characters SET map_id = ?, pos_x = ?, pos_y = ? WHERE id = ?",
      args: [targetMap.id, spawnX, spawnY, player.id]
      });
     } catch (e) {
      console.error("[TeleportAll] Erro ao persistir posição:", e);
     }
     count++;
    }
   }
   if (gameEngine.io) {
    gameEngine.io.emit("chat_message", {
     sender: "[ADMIN]",
     text: `⚡ Todos os jogadores foram reunidos e teletransportados para ${targetMap.name}!`,
     channel: "system",
     time: new Date().toLocaleTimeString()
    });
   }
   res.json({
    ok: true,
    count,
    message: `${count} jogador(es) online foram teletransportados para o mapa '${targetMap.name}'!`
   });
  } catch (err) {
   console.error("[TeleportAll] Erro:", err);
   res.status(500).json({ ok: false, error: err.message });
  }
 });
}
```

```js
// FILE: public/js/scenes/GameScene.js (L1-L5964)
import { VFXManager, SKILL_PROCEDURAL_VFX } from "../vfx/VFXManager.js";
export class GameScene extends Phaser.Scene {
 constructor() {
  super({ key: "GameScene" });
  this.socket = null;
  this.localPlayer = null;
  this.localPlayerSprite = null;
  this.targetSelectionSprite = null;
  this.selectedTargetId = null;
  this.vfx = null;
  this.otherPlayers = new Map();
  this.monsters = new Map();
  this.mapEvents = [];
  this.cursors = null;
  this.wasd = null;
  this.lastInputTime = 0;
  this.mobileMove = { normX: 0, normY: 0 };
  this.mapLayers = null;
  this._loadedMapTextureKeys = new Set();
  this._buildingMapId = null;
  this._activeWeaponOverlays = new Set();
 }
 preload() {
  const v = Date.now();
  const lpcSpecs = [
   { key: "lpc_sword",  url: `/assets/weapons/lpc/lpc_sword.png?v=${v}`,  fw: 192, fh: 192 },
   { key: "lpc_saber",  url: `/assets/weapons/lpc/lpc_saber.png?v=${v}`,  fw: 128, fh: 128 },
   { key: "lpc_dagger", url: `/assets/weapons/lpc/lpc_dagger.png?v=${v}`, fw: 64,  fh: 64  },
   { key: "lpc_axe",    url: `/assets/weapons/lpc/lpc_axe.png?v=${v}`,    fw: 192, fh: 192 },
   { key: "lpc_bow",    url: `/assets/weapons/lpc/lpc_bow.png?v=${v}`,    fw: 64,  fh: 64  }
  ];
  for (const s of lpcSpecs) {
   if (!this.textures.exists(s.key)) {
    this.load.spritesheet(s.key, s.url, { frameWidth: s.fw, frameHeight: s.fh });
   }
  }
  if (!this.textures.exists("treasure_chest_sprite")) {
   this.load.image("treasure_chest_sprite", "/assets/sprites/browserquest/chest.png");
  }
 }
 create() {
  if (!this.textures.exists("__placeholder_sprite")) {
   const g = this.make.graphics({ x: 0, y: 0, add: false });
   g.fillStyle(0x2b1d2e, 0.9);
   g.fillRoundedRect(2, 2, 28, 44, 6);
   g.lineStyle(2, 0xd4af37, 1);
   g.strokeRoundedRect(2, 2, 28, 44, 6);
   g.fillStyle(0xd4af37, 1);
   g.fillCircle(16, 18, 6);
   g.generateTexture("__placeholder_sprite", 32, 48);
   g.destroy();
  }
  this.load.on("loaderror", (file) => {
   console.warn(`[GameScene] Falha ao carregar recurso '${file?.key || file?.url}'; usando placeholder visual.`);
  });
  this.physics.world.setBounds(0, 0, 2048, 1600);
  this.cameras.main.setBounds(0, 0, 2048, 1600);
  const isTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
  const isMobile = window.innerWidth <= 920 || window.innerHeight <= 500 || isTouch;
  const cappedDpr = isMobile ? Math.min(window.devicePixelRatio || 1, 1.5) : Math.min(window.devicePixelRatio || 1, 2);
  this.textResolution = cappedDpr;
  if (isMobile && this.game?.canvas && (window.devicePixelRatio || 1) > 1.5) {
   const targetW = Math.round(window.innerWidth * cappedDpr);
   const targetH = Math.round(window.innerHeight * cappedDpr);
   if (this.game.canvas.width > targetW || this.game.canvas.height > targetH) {
    this.scale?.resize?.(window.innerWidth, window.innerHeight);
   }
  }
  const initialZoom = isMobile ? 1.25 : 1.4;
  this.cameras.main.setZoom(initialZoom);
  this.currentZoom = initialZoom;
  this.cameras.main.roundPixels = false;
  this.cameras.main.setRoundPixels(false);
  this.vfx = new VFXManager(this);
  this.targetSelectionSprite = this.add.graphics().setDepth(5).setVisible(false);
  if (this.input.keyboard) {
   this.input.keyboard.preventDefault = false;
   this.input.keyboard.clearCaptures();
  }
  this.cursors = this.input.keyboard.createCursorKeys();
  if (this.input.keyboard) {
   this.input.keyboard.removeCapture([
    Phaser.Input.Keyboard.KeyCodes.UP,
    Phaser.Input.Keyboard.KeyCodes.DOWN,
    Phaser.Input.Keyboard.KeyCodes.LEFT,
    Phaser.Input.Keyboard.KeyCodes.RIGHT,
    Phaser.Input.Keyboard.KeyCodes.SPACE,
    Phaser.Input.Keyboard.KeyCodes.SHIFT
   ]);
  }
  this.wasd = {
   W: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W, false),
   A: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A, false),
   S: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S, false),
   D: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D, false)
  };
  this.unstuckKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.J, false);
  this._lastUnstuckJumpMs = 0;
  window.addEventListener("keydown", (e) => {
   if (document.activeElement && ["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName)) return;
   if (e.repeat || !e.key) return;
   const npcDialog = document.getElementById("modal-npc-dialog");
   if (npcDialog && !npcDialog.classList.contains("hidden")) return;
   const kLower = e.key.toLowerCase();
   if (e.key >= "1" && e.key <= "6") {
    const slot = parseInt(e.key, 10);
    this.castSkill(slot);
   } else if (e.key === "7" || kLower === "r") {
    this.castSkill(7);
   } else if (e.key === "8" || kLower === "f") {
    this.castSkill(8);
   } else if (e.key === "9" || kLower === "t") {
    this.castSkill(9);
   } else if (e.key === "0") {
    this.castSkill(10);
   } else if (e.key === "F9") {
    if (this.localPlayer?.isAdmin) {
     e.preventDefault();
     this.toggleDebugCollisionOverlay();
    }
   }
  });
  window.addEventListener("mobile_joystick_move", (e) => {
   this.mobileMove = e.detail;
  });
  window.addEventListener("cast_skill_intent", (e) => {
   this.castSkill(e.detail.slot || e.detail.keySlot || 1, e.detail.targetSlot);
  });
  window.addEventListener("combat_stance_toggled", (e) => {
   const cfg = e.detail?.config;
   if (this.localPlayerSprite && cfg) {
    this.vfx?.playStanceAuraPulse(this.localPlayerSprite.x, this.localPlayerSprite.y, cfg.tint || 0xffd700);
    this.localPlayerSprite.setTint(cfg.tint || 0xffd700);
    this.time.delayedCall(200, () => {
     if (this.localPlayerSprite && !this.isDead) this.localPlayerSprite.clearTint();
    });
   }
  });
  window.addEventListener("blur", () => {
   this.mobileMove = { normX: 0, normY: 0 };
   this.autoWalkTarget = null;
   this.isLocalMoving = false;
  });
  document.addEventListener("visibilitychange", () => {
   if (document.hidden) {
    this.mobileMove = { normX: 0, normY: 0 };
    this.autoWalkTarget = null;
    this.isLocalMoving = false;
   }
  });
  window.addEventListener("space_action_intent", () => {
   this.handleInteractIntent();
  });
  window.addEventListener("player_level_up", (e) => {
   this.showLevelUpAnimation(e.detail.level);
  });
  window.addEventListener("camera_zoom_changed", (e) => {
   if (e.detail?.zoom) {
    this.cameras.main.setZoom(e.detail.zoom);
   }
  });
  this.followTargetId = null;
  this.followTargetName = null;
  window.addEventListener("start_party_follow", (e) => {
   this.followTargetId = e.detail?.targetId;
   this.followTargetName = e.detail?.targetName;
  });
  window.addEventListener("cancel_party_follow", () => {
   this.followTargetId = null;
   this.followTargetName = null;
  });
  this.input.on("pointerdown", (pointer) => {
   if (pointer?.event?.target && pointer.event.target !== this.game.canvas) return;
   if (this._hasOpenHtmlModal()) return;
   const isTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
   const isMobile = window.innerWidth <= 920 || window.innerHeight <= 500 || isTouch;
   const cvsH = this.scale.height || window.innerHeight;
   if (isMobile && pointer.x < 180 && pointer.y > cvsH - 180) {
    return;
   }
   const worldPoint = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
   this.handleWorldClick(worldPoint.x, worldPoint.y, pointer.x, pointer.y);
  });
  this.setupAmbientAtmosphere();
  this._sceneCreated = true;
  if (window.__pendingJoinData) {
   const pending = window.__pendingJoinData;
   window.__pendingJoinData = null;
   this.setSocket(pending.socket, pending.player, pending.map, pending.chests || []);
   this.scene.bringToTop("GameScene");
  }
 }
 async setSocket(socket, localPlayerData, mapData = null, initialChests = []) {
  if (!this._sceneCreated) {
   window.__pendingJoinData = { socket, player: localPlayerData, map: mapData, chests: initialChests || [] };
   return;
  }
  this.socket = socket;
  this.localPlayer = localPlayerData;
  if (window.WitcherLoading) {
   window.WitcherLoading.show({
    title: `Carregando ${mapData?.name || "Continente"}...`,
    subtitle: "Carregando mapa e sprites..."
   });
  }
  if (mapData) {
   await this.loadAndRenderMap(mapData);
  } else {
   this.buildFallbackMap();
  }
  if (Array.isArray(initialChests) && initialChests.length > 0) {
   this.syncMapChests?.(initialChests);
  }
  document.getElementById("hud-overlay")?.classList.remove("hidden");
  await new Promise((r) => requestAnimationFrame(r));
  if (window.WitcherLoading) {
   window.WitcherLoading.progress(100);
   window.WitcherLoading.hide();
  }
  if (this.localPlayerSprite) {
   this.localPlayerSprite.destroy();
   this.localPlayerSprite = null;
  }
  if (this.localPlayerNameText) {
   this.localPlayerNameText.destroy();
   this.localPlayerNameText = null;
  }
  if (this.localPlayerShadow) {
   this.localPlayerShadow.destroy();
   this.localPlayerShadow = null;
  }
  const initialSprite = localPlayerData.sprite || "geralt";
  const initLocalDepth = 100 + Math.floor(localPlayerData.y);
  if (this.textures.exists(initialSprite)) {
   if (window.enableHeroMipmap) {
    window.enableHeroMipmap(initialSprite);
   } else {
    this.textures.get(initialSprite)?.setFilter(Phaser.Textures.FilterMode.LINEAR);
   }
  }
  this.localPlayerShadow = this.add.ellipse(localPlayerData.x, localPlayerData.y, 28, 10, 0x000000, 0.35);
  this.localPlayerShadow.setDepth(initLocalDepth - 1);
  this.localPlayerSprite = this.add.sprite(localPlayerData.x, localPlayerData.y, initialSprite, 0);
  this.applyHeroAppearance(this.localPlayerSprite, initialSprite, localPlayerData.facing || "down");
  this.localPlayerSprite.setDepth(initLocalDepth);
  if (this.cameras?.main) {
   this.cameras.main.startFollow(this.localPlayerSprite, true, 0.12, 0.12);
  }
  this.localPlayerNameText = this.add.text(localPlayerData.x, localPlayerData.y - this.localPlayerSprite.displayHeight - 6, localPlayerData.name, {
   fontFamily: '"Cinzel", "MedievalSharp", Georgia, serif',
   fontSize: "11px",
   fontStyle: "bold",
   color: "#f6e05e",
   stroke: "#000000",
   strokeThickness: 3,
   resolution: 3
  }).setOrigin(0.5).setDepth(initLocalDepth + 1);
  this.cameras.main.startFollow(this.localPlayerSprite, true, 0.075, 0.075);
  this.cameras.main.setFollowOffset(0, -35);
  this.cameras.main.setDeadzone(30, 24);
  this.camLookAhead = { x: 0, y: 0 };
  const isTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
  const isMobile = window.innerWidth <= 920 || window.innerHeight <= 500 || isTouch;
  const defaultInitialZoom = isMobile ? 1.25 : 1.35;
  this.currentZoom = defaultInitialZoom;
  this.cameras.main.setZoom(defaultInitialZoom);
  this.setGameZoom = (targetZoom, animate = true) => {
   const minZ = this.calculateMinZoom();
   const maxZ = 2.5;
   this.currentZoom = Phaser.Math.Clamp(Math.round(targetZoom * 100) / 100, minZ, maxZ);
   if (animate) {
    this.cameras.main.zoomTo(this.currentZoom, 280, 'Cubic.easeOut');
   } else {
    this.cameras.main.setZoom(this.currentZoom);
   }
   window.dispatchEvent(new CustomEvent("game_zoom_updated", { detail: { zoom: this.currentZoom, minZoom: minZ, maxZoom: maxZ } }));
  };
  this.setGameZoom(defaultInitialZoom, false);
  this.scale.on("resize", (gameSize) => {
   this.handleResize(gameSize);
  });
  window.addEventListener("resize", () => {
   this.handleResize();
  });
  window.addEventListener("set_game_zoom", (e) => {
   if (e.detail?.zoom !== undefined) {
    this.setGameZoom(e.detail.zoom, true);
   } else if (e.detail?.delta !== undefined) {
    this.setGameZoom(this.currentZoom + e.detail.delta, true);
   }
  });
  this.input.on("wheel", (pointer, gameObjects, deltaX, deltaY, deltaZ) => {
   const delta = deltaY < 0 ? 0.15 : -0.15;
   this.setGameZoom(this.currentZoom + delta, true);
  });
  this.input.addPointer(1);
  this.input.on("pointermove", (pointer) => {
   if (this.input.pointer1 && this.input.pointer2 && this.input.pointer1.isDown && this.input.pointer2.isDown) {
    const dist = Phaser.Math.Distance.Between(
     this.input.pointer1.x, this.input.pointer1.y,
     this.input.pointer2.x, this.input.pointer2.y
    );
    if (this.lastPinchDist) {
     const pinchDelta = (dist - this.lastPinchDist) * 0.005;
     if (Math.abs(pinchDelta) > 0.01) {
      this.setGameZoom(this.currentZoom + pinchDelta, false);
     }
    }
    this.lastPinchDist = dist;
   } else {
    this.lastPinchDist = null;
   }
  });
  [
   "world_update", "skill_executed", "combat_event", "event_actions", "correct_position",
   "player_died", "player_respawned", "player_respawned_world", "player_protection_ended",
   "monster_scale_updated", "npc_scale_updated", "npc_moved", "world_data_updated", "map_collisions_updated", "player_left",
   "fast_travel_success", "map_collision_updated", "map_live_updated", "player_hero_switched", "player_stance_changed"
  ].forEach((evName) => this.socket.off(evName));
  this._worldPlayersCache = new Map();
  this._worldMonstersCache = new Map();
  this._activeVfxCount = 0;
  this._maxActiveVfx = 24;
  this._activeAoECount = 0;
  this._maxActiveAoE = 4;
  this._maxStatusIcons = 4;
  if (typeof window.showAllDamageNumbers === "undefined") {
   window.showAllDamageNumbers = false;
  }
  this.socket.on("world_update", (data) => this.handleWorldUpdate(data));
  this.chestSprites = this.chestSprites || new Map();
  this.socket.on("map_chests", (data) => this.syncMapChests(data?.chests || []));
  this.socket.on("chest_spawned", (chest) => {
   if (chest && (!chest.mapId || chest.mapId === this.currentMapId)) {
    this.renderTreasureChest(chest);
   }
  });
  this.socket.on("chest_opened", (data) => {
   if (data?.chestId) this.removeTreasureChest(data.chestId);
  });
  this.escortSheepSprites = this.escortSheepSprites || new Map();
  this.socket.on("escort_sheep_update", (sheep) => this.renderOrUpdateEscortSheep(sheep));
  this.socket.on("escort_sheep_removed", (data) => this.removeEscortSheep(data?.ownerId, Boolean(data?.success)));
  this.socket.emit("request_map_chests");
  this.socket.emit("request_world_sync");
  this.socket.on("skill_executed", (data) => this.handleSkillExecuted(data));
  this.socket.on("combat_event", (evt) => this.handleCombatEvent(evt));
  this.socket.on("player_stance_changed", (stData) => {
   if (!stData || stData.playerId === this.localPlayer?.id) return;
   const other = this.otherPlayers.get(stData.playerId);
   if (other) {
    this.vfx?.playStanceAuraPulse(other.x, other.y, stData.tint || 0xffd700);
    other.setTint(stData.tint || 0xffd700);
    this.time.delayedCall(200, () => {
     if (other.active) other.clearTint();
    });
    if (stData.stanceName) {
     this.showFloatingText(other.x, other.y - 44, `${stData.icon || "⚔️"} ${stData.stanceName}`, stData.color || "#ecc94b", false);
    }
   }
  });
  this.socket.on("event_actions", (data) => this.handleEventActions(data));
  this.socket.on("correct_position", (pos) => {
   if (this.localPlayerSprite && pos && Number.isFinite(Number(pos.x)) && Number.isFinite(Number(pos.y))) {
    this.localPlayerSprite.x = Number(pos.x);
    this.localPlayerSprite.y = Number(pos.y);
    if (this.localPlayerShadow) this.localPlayerShadow.setPosition(pos.x, pos.y);
    if (this.localPlayerNameText) {
     this.localPlayerNameText.x = pos.x;
     this.localPlayerNameText.y = pos.y - this.localPlayerSprite.displayHeight - 6;
    }
    this.updateSafeZoneHud(pos.x, pos.y);
   }
  });
  this.socket.on("player_died", (data) => {
   this.mobileMove = { normX: 0, normY: 0 };
   this.autoWalkTarget = null;
   this.followTargetId = null;
   this.isLocalMoving = false;
   this.isDead = true;
   if (this.localPlayerSprite) {
    this.localPlayerSprite.anims.stop();
    this.localPlayerSprite.setVisible(false);
   }
   if (this.localPlayerShadow) this.localPlayerShadow.setVisible(false);
   if (this.localNameTag) this.localNameTag.setVisible(false);
   window.dispatchEvent(new CustomEvent("local_player_died", { detail: data }));
  });
  this.socket.on("player_left", (payload) => {
   const pid = typeof payload === "string" ? payload : payload?.id;
   if (!pid) return;
   this._worldPlayersCache?.delete(pid);
   const sp = this.otherPlayers?.get(pid);
   if (sp) {
    if (sp.shadow) sp.shadow.destroy();
    if (sp.nameTag) sp.nameTag.destroy();
    if (sp.nameText) sp.nameText.destroy();
    if (sp.hpBarBg) sp.hpBarBg.destroy();
    if (sp.hpBarFill) sp.hpBarFill.destroy();
    sp.destroy();
    this.otherPlayers.delete(pid);
   }
  });
  this.socket.on("player_unstuck_success", (data) => {
   if (!data) return;
   this.autoWalkTarget = null;
   this.clickMoveTarget = null;
   this.followTargetId = null;
   this.isLocalMoving = false;
   if (this.localPlayerSprite && Number.isFinite(data.x) && Number.isFinite(data.y)) {
    this.localPlayerSprite.setPosition(data.x, data.y);
    if (this.localPlayerShadow) this.localPlayerShadow.setPosition(data.x, data.y);
    if (this.localPlayerNameText) {
     this.localPlayerNameText.setPosition(data.x, data.y - this.localPlayerSprite.displayHeight - 6);
    }
    this.cameras.main?.centerOn(data.x, data.y);
    this.updateSafeZoneHud?.(data.x, data.y);
   }
  });
  this.socket.on("player_respawned", (data) => {
   this.isDead = false;
   const rx = Number(data.x ?? this.localPlayerSprite?.x ?? 464);
   const ry = Number(data.y ?? this.localPlayerSprite?.y ?? 144);
   if (this.localPlayer) {
    this.localPlayer.x = rx;
    this.localPlayer.y = ry;
    this.localPlayer.isDead = false;
   }
   const cachedSelf = this._worldPlayersCache?.get(this.localPlayer?.id || data.id);
   if (cachedSelf) {
    cachedSelf.isDead = false;
    cachedSelf.x = rx;
    cachedSelf.y = ry;
   }
   if (this.localPlayerSprite) {
    this.localPlayerSprite.clearTint();
    this.localPlayerSprite.setAlpha(1);
    this.localPlayerSprite.setVisible(true);
    this.localPlayerSprite.anims.stop();
    const sprKey = this.localPlayerSprite.texture?.key || this.localPlayer?.heroId || "geralt";
    this.localPlayerSprite.setFrame(this.getNeutralFrame(sprKey, "down"));
    this.localPlayerSprite.x = rx;
    this.localPlayerSprite.y = ry;
    this.localPlayerSprite.setDepth(100 + Math.floor(ry));
    if (this.localPlayerShadow) {
     this.localPlayerShadow.setPosition(rx, ry);
     this.localPlayerShadow.setDepth(99 + Math.floor(ry));
     this.localPlayerShadow.setVisible(true);
    }
    if (this.localNameTag) {
     this.localNameTag.setPosition(rx, ry - (this.localPlayerSprite.displayHeight || 48) - 6);
     this.localNameTag.setDepth(101 + Math.floor(ry));
     this.localNameTag.setVisible(true);
    }
    this.cameras?.main?.centerOn?.(rx, ry);
    this.showRespawnProtectionEffect(this.localPlayerSprite, data.protectionSeconds || 2);
   }
   window.dispatchEvent(new CustomEvent("local_player_respawned", { detail: data }));
  });
  this.socket.on("player_respawned_world", (data) => {
   const rx = Number(data.x ?? 464);
   const ry = Number(data.y ?? 144);
   const cached = this._worldPlayersCache?.get(data.playerId);
   if (cached) {
    cached.isDead = false;
    cached.x = rx;
    cached.y = ry;
   }
   const other = this.otherPlayers.get(data.playerId);
   if (other) {
    other.clearTint?.();
    other.setAlpha?.(1);
    other.setVisible?.(true);
    other.anims?.stop?.();
    const sprKey = other.texture?.key || other.heroKey || "geralt";
    other.setFrame?.(this.getNeutralFrame(sprKey, "down"));
    other.x = rx;
    other.y = ry;
    other._targetX = rx;
    other._targetY = ry;
    other.setDepth?.(100 + Math.floor(ry));
    if (other.shadow) {
     other.shadow.setPosition(rx, ry);
     other.shadow.setDepth(99 + Math.floor(ry));
     other.shadow.setVisible(true);
    }
    if (other.nameTag) {
     other.nameTag.setPosition(rx, ry - (other.displayHeight || 48) - 6);
     other.nameTag.setDepth(101 + Math.floor(ry));
     other.nameTag.setVisible(true);
    }
    this.showRespawnProtectionEffect(other, 2);
   }
  });
  this.socket.on("player_protection_ended", (data) => {
   if (this.localPlayerSprite && data.playerId === this.localPlayerId) {
    this.removeRespawnProtectionEffect(this.localPlayerSprite);
   }
  });
  this.socket.on("map_collisions_updated", (data) => {
   if (!data || !Array.isArray(data.collision)) return;
   if (data.mapId && this.currentMapId && data.mapId !== this.currentMapId) return;
   this.collisionGrid = data.collision;
   if (Number(data.width) > 0) this.collisionGridWidth = Number(data.width);
   if (Number(data.height) > 0) this.collisionGridHeight = Number(data.height);
   if (this.currentMapData?.layers) {
    this.currentMapData.layers.collision = data.collision;
   }
   console.log(`[MMO] Colisões do mapa '${data.mapId || this.currentMapId}' atualizadas ao vivo (${data.collision.length} tiles).`);
  });
  this.socket.on("monster_scale_updated", (data) => {
   console.log(`[MMO] Escala do monstro '${data.code || data.sprite}' atualizada em tempo real para ${data.scale}x.`);
   for (const [instId, mSprite] of this.monsters.entries()) {
    const sprKey = mSprite.texture?.key;
    if (sprKey === data.sprite || sprKey === data.code || mSprite.monsterCode === data.code || mSprite.monsterCode === data.monsterId) {
     mSprite.setScale(data.scale);
     const shadowW = Math.round(Math.max(28, mSprite.displayWidth * 0.45));
     const shadowH = Math.round(Math.max(10, shadowW * 0.32));
     if (mSprite.shadow) mSprite.shadow.setSize(shadowW, shadowH);
     if (mSprite.nameTag) mSprite.nameTag.setY(mSprite.y - mSprite.displayHeight - 14);
    }
   }
  });
  this.socket.on("npc_scale_updated", (data) => {
   console.log(`[MMO] Escala do NPC '${data.name || data.sprite}' atualizada em tempo real para ${data.scale}x.`);
   if (this.npcSprites) {
    for (const [id, npc] of this.npcSprites.entries()) {
     if (id === data.npcId || npc.data?.id === data.npcId || npc.sprite?.texture?.key === data.sprite) {
      if (npc.sprite) {
      npc.sprite.setScale(data.scale);
      const shadowW = Math.round(Math.max(18, npc.sprite.displayWidth * 0.45));
      const shadowH = Math.round(Math.max(6, shadowW * 0.32));
      if (npc.shadow) npc.shadow.setSize(shadowW, shadowH);
      if (npc.nameTag) npc.nameTag.setY(npc.sprite.y - npc.sprite.displayHeight - 16);
      if (npc.titleTag) npc.titleTag.setY(npc.sprite.y - npc.sprite.displayHeight - 4);
      if (npc.icon) npc.icon.setY(npc.sprite.y - npc.sprite.displayHeight - 26);
      }
     }
    }
   }
  });
  this.socket.on("npc_moved", (data) => {
   if (!this.npcSprites) return;
   const npc = this.npcSprites.get(data.npcId);
   if (!npc || !npc.sprite) return;
   const spr = npc.sprite;
   const targetX = data.x;
   const targetY = data.y;
   if (data.isMoving) {
    this.tweens.add({
     targets: [spr],
     x: targetX,
     y: targetY,
     duration: 120,
     ease: "Linear",
     onUpdate: () => {
      const d = 100 + Math.floor(spr.y);
      spr.setDepth(d);
      if (npc.shadow) { npc.shadow.setPosition(spr.x, spr.y); npc.shadow.setDepth(d - 1); }
      if (npc.nameTag) { npc.nameTag.setPosition(spr.x, spr.y - spr.displayHeight - 16); npc.nameTag.setDepth(d + 1); }
      if (npc.titleTag) { npc.titleTag.setPosition(spr.x, spr.y - spr.displayHeight - 4); npc.titleTag.setDepth(d + 1); }
      if (npc.icon) { npc.icon.setPosition(spr.x, spr.y - spr.displayHeight - 26); npc.icon.setDepth(d + 2); }
     }
    });
    const sprKey = spr.texture?.key;
    const walkKey = `${sprKey}_walk_${data.facing || "down"}`;
    if (this.anims.exists(walkKey)) {
     spr.play(walkKey, true);
    }
   } else {
    const d = 100 + Math.floor(targetY);
    spr.setPosition(targetX, targetY).setDepth(d);
    if (npc.shadow) npc.shadow.setPosition(targetX, targetY).setDepth(d - 1);
    if (npc.nameTag) npc.nameTag.setPosition(targetX, targetY - spr.displayHeight - 16).setDepth(d + 1);
    if (npc.titleTag) npc.titleTag.setPosition(targetX, targetY - spr.displayHeight - 4).setDepth(d + 1);
    if (npc.icon) npc.icon.setPosition(targetX, targetY - spr.displayHeight - 26).setDepth(d + 2);
    const sprKey = spr.texture?.key;
    const idleKey = `${sprKey}_idle_${data.facing || "down"}`;
    if (this.anims.exists(idleKey)) {
     spr.play(idleKey, true);
    }
   }
  });
  this.socket.on("barao_duel_ended", (res) => {
   this.setNpcLocalHidden("baraosangrento", false);
   if (res?.text) {
    window.dispatchEvent(new CustomEvent("show_npc_dialog", {
     detail: {
      speaker: "Barão Sanguinário",
      title: "Resultado do Duelo",
      text: res.text,
      avatar: "/sprites_padronizados/baraosangrento.png",
      options: [{ text: "Fechar", action: "close" }],
      onSelectOption: () => document.getElementById("modal-npc-dialog")?.classList.add("hidden")
     }
    }));
   }
  });
  this.socket.on("world_data_updated", async (data) => {
   console.log(`[MMO] Sincronização Hot-Reload recebida: type=${data.type}, mapId=${data.mapId}`);
   if (!data.mapId || data.mapId === this.currentMapId || (this.currentMapId && this.currentMapId.includes(data.mapId))) {
    try {
     if (data.type === "map_image" && data.bgImage) {
      const newKey = `map_bg_${this.currentMapId}_v${data.imageVersion || data.version || Date.now()}`;
      if (Array.isArray(this.mapTileLayers)) {
      for (let i = this.mapTileLayers.length - 1; i >= 0; i--) {
      const layer = this.mapTileLayers[i];
      if (layer && layer.depth === 0) {
      if (layer.destroy) layer.destroy();
      this.mapTileLayers.splice(i, 1);
      }
      }
      }
      if (this._loadedMapTextureKeys) {
      for (const oldK of this._loadedMapTextureKeys) {
      if (this.textures.exists(oldK)) this.textures.remove(oldK);
      }
      this._loadedMapTextureKeys.clear();
      }
      this._renderParallaxLayer(newKey, data.bgImage, 0, this.currentMapScale || 1.0);
      return;
     }
     const res = await fetch(`/api/maps/${this.currentMapId}?t=${Date.now()}`, { cache: "no-store" });
     const json = await res.json();
     if (json.ok && json.data) {
      const mapObj = json.data.published_data ? JSON.parse(json.data.published_data) : (json.data.draft_data ? JSON.parse(json.data.draft_data) : null);
      if (mapObj) {
      mapObj.id = json.data.id;
      mapObj.name = json.data.name || mapObj.name;
      mapObj.mapScale = Number(json.data.map_scale) || 1.0;
      mapObj.map_scale = mapObj.mapScale;
      mapObj.imageVersion = data.version || mapObj.image_version || json.data.version || Date.now();
      mapObj.nativeWidth = json.data.width > 200 ? json.data.width : (json.data.width * 32 || 1376);
      mapObj.nativeHeight = json.data.height > 200 ? json.data.height : (json.data.height * 32 || 768);
      if (this._loadedMapTextureKeys) {
      for (const oldK of this._loadedMapTextureKeys) {
      if (this.textures.exists(oldK)) this.textures.remove(oldK);
      }
      this._loadedMapTextureKeys.clear();
      }
      await this.buildMapFromData(mapObj);
      if (this.localPlayerSprite) {
      this.updateSafeZoneHud(this.localPlayerSprite.x, this.localPlayerSprite.y);
      }
      }
     }
    } catch (e) {
     console.warn("[MMO] Falha ao atualizar dados visuais do mapa:", e.message);
    }
   }
  });
  this.socket.on("map_collision_updated", (data) => {
   if (data && (data.mapId === this.currentMapId || !this.currentMapId) && data.map) {
    console.log(`[MMO] Sincronização de colisão do mapa '${data.mapId}' recebida do servidor.`);
    const mScale = Number(data.mapScale || this.currentMapScale || 1.0);
    const mapPayload = {
     ...data.map,
     nativeWidth: data.nativeWidth || data.map.nativeWidth,
     nativeHeight: data.nativeHeight || data.map.nativeHeight
    };
    this.buildMapCollisionGrid(mapPayload, mScale);
    this._syncSafeZonesFromMap({ ...mapPayload, safeZones: data.safeZones ?? data.map.safeZones }, mScale);
    if (this.debugCollisionActive) this.renderDebugCollisionOverlay();
    if (this.localPlayerSprite) {
     this.updateSafeZoneHud(this.localPlayerSprite.x, this.localPlayerSprite.y);
    }
   }
  });
  this.socket.on("map_live_updated", (data) => {
   this.handleMapLiveUpdated(data);
  });
  this.socket.on("player_hero_switched", (data) => {
   const isLocal = this.localPlayer && (
    data.id === this.localPlayer.id ||
    (data.oldId && data.oldId === this.localPlayer.id) ||
    data.socketId === this.socket?.id ||
    (data.userId && data.userId === this.localPlayer.userId)
   );
   if (isLocal) {
    if (data.oldId && this.otherPlayers.has(data.oldId)) {
     const oldSp = this.otherPlayers.get(data.oldId);
     if (oldSp.nameTag) oldSp.nameTag.destroy();
     if (oldSp.shadow) oldSp.shadow.destroy();
     oldSp.destroy();
     this.otherPlayers.delete(data.oldId);
    }
    if (data.oldId) this._worldPlayersCache?.delete(data.oldId);
    if (this.otherPlayers.has(data.id)) {
     const oldSp = this.otherPlayers.get(data.id);
     if (oldSp.nameTag) oldSp.nameTag.destroy();
     if (oldSp.shadow) oldSp.shadow.destroy();
     oldSp.destroy();
     this.otherPlayers.delete(data.id);
    }
    this.localPlayer.id = data.id;
    this.localPlayer.heroId = data.heroId;
    this.localPlayer.sprite = data.spriteKey;
    this.localPlayer.name = data.name;
    this.localPlayer.level = data.level;
    if (this.localPlayerSprite) {
     this.applyHeroAppearance(this.localPlayerSprite, data.spriteKey, this.localPlayer.facing || data.facing || "down");
     if (this.localPlayerNameText) {
      this.localPlayerNameText.setText(`${data.name} [Nv.${data.level}]`);
      this.localPlayerNameText.y = this.localPlayerSprite.y - this.localPlayerSprite.displayHeight - 6;
     }
    }
   } else {
    if (this._worldPlayersCache) {
     if (data.oldId) this._worldPlayersCache.delete(data.oldId);
     const prevC = this._worldPlayersCache.get(data.id) || { id: data.id };
     prevC.name = data.name || prevC.name;
     prevC.sprite = data.spriteKey || prevC.sprite;
     prevC.level = data.level || prevC.level;
     if (data.x !== undefined) prevC.x = data.x;
     if (data.y !== undefined) prevC.y = data.y;
     this._worldPlayersCache.set(data.id, prevC);
    }
    if (data.oldId && this.otherPlayers.has(data.oldId)) {
     const oldSp = this.otherPlayers.get(data.oldId);
     this.otherPlayers.delete(data.oldId);
     this.otherPlayers.set(data.id, oldSp);
    }
    const otherSprite = this.otherPlayers.get(data.id);
    if (otherSprite) {
     otherSprite.heroKey = data.spriteKey;
     this.applyHeroAppearance(otherSprite, data.spriteKey, data.facing || "down");
     if (otherSprite.nameTag) {
      otherSprite.nameTag.setText(data.name || otherSprite.playerName || "");
      otherSprite.nameTag.y = otherSprite.y - otherSprite.displayHeight - 6;
     }
    }
   }
  });
  if (this._boundBombAim) window.removeEventListener("start_bomb_aim", this._boundBombAim);
  this._boundBombAim = (e) => {
   const item = e.detail;
   if (!item || !item.id) return;
   this.startBombAimMode(item);
  };
  window.addEventListener("start_bomb_aim", this._boundBombAim);
  this.input.on("pointermove", (pointer) => {
   if (!this._bombAimItem || !this._bombAimGfx) return;
   const wp = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
   this._drawBombAimPreview(wp.x, wp.y);
  });
  this.input.keyboard?.on("keydown-ESC", () => this.cancelBombAimMode());
  if (this._boundOnLocalHeroSwitched) {
   window.removeEventListener("local_player_hero_switched", this._boundOnLocalHeroSwitched);
  }
  this._boundOnLocalHeroSwitched = async (e) => {
   const p = e.detail?.player;
   if (!p || !this.localPlayer) {
    if (window.WitcherLoading) window.WitcherLoading.hide();
    return;
   }
   if (window.WitcherLoading) {
    window.WitcherLoading.show({
     title: `Trocando para ${p.heroName || p.name || "Herói"}`,
     subtitle: "Carregando spritesheet do herói..."
    });
   }
   this._isLoadingMapAssets = true;
   this.cleanupBeforeHeroSwitch(p);
   if (this.otherPlayers) {
    this.otherPlayers.forEach((op) => {
     if (op.shadow) op.shadow.destroy();
     if (op.nameTag) op.nameTag.destroy();
     if (op.nameText) op.nameText.destroy();
     if (op.hpBarBg) op.hpBarBg.destroy();
     if (op.hpBarFill) op.hpBarFill.destroy();
     if (typeof op.destroy === "function") op.destroy();
    });
    this.otherPlayers.clear();
   }
   this._worldPlayersCache?.clear();
   try {
    const heroKey = String(p.sprite || "").trim();
    const heroMeta = heroKey ? (window.SPRITES_MANIFEST || {})[heroKey] : null;
    if (heroKey && heroMeta?.url && !this.isSlicedSpriteReady(heroKey)) {
     if (this.load.isLoading()) {
      await new Promise((r) => this.load.once("complete", r));
     }
     if (this.textures.exists(heroKey) && !this._hasValidTexture(heroKey)) {
      this.textures.remove(heroKey);
     }
     const fw = Number(heroMeta.frameWidth || 256);
     const fh = Number(heroMeta.frameHeight || 256);
     this.load.spritesheet(heroKey, `${heroMeta.url}?v=20261206`, { frameWidth: fw, frameHeight: fh });
     await this._awaitPhaserLoad(1, `Carregando sprite de ${p.heroName || p.name || heroKey}...`);
     if (this.isSlicedSpriteReady(heroKey)) {
      if (window.enableHeroMipmap) window.enableHeroMipmap(heroKey);
      this.ensureHeroAnimations(heroKey);
     }
    }
    this.localPlayer.id = p.id || this.localPlayer.id;
    this.localPlayer.heroId = p.heroId;
    this.localPlayer.sprite = p.sprite;
    this.localPlayer.name = p.name;
    this.localPlayer.level = p.level;
    if (e.detail?.map && e.detail.map.id && e.detail.map.id !== this.currentMapId) {
     this.clearOtherEntities();
     await this.loadAndRenderMap(e.detail.map, { keepLoadingOpen: true });
    }
    if (this.localPlayerSprite) {
     if (Number.isFinite(p.x) && Number.isFinite(p.y)) {
      this.localPlayerSprite.setPosition(p.x, p.y);
      if (this.localPlayerShadow) this.localPlayerShadow.setPosition(p.x, p.y);
     }
     this.applyHeroAppearance(this.localPlayerSprite, p.sprite, this.localPlayer.facing || p.facing || "down");
     if (this.localPlayerNameText) {
      this.localPlayerNameText.setText(`${p.heroName || p.name} [Nv.${p.level}]`);
      this.localPlayerNameText.setPosition(this.localPlayerSprite.x, this.localPlayerSprite.y - this.localPlayerSprite.displayHeight - 6);
     }
     this.cameras.main.startFollow(this.localPlayerSprite, true, 0.075, 0.075);
     this.cameras.main.setFollowOffset(0, -35);
    }
    this.socket?.emit("quest_sync");
    await new Promise((r) => requestAnimationFrame(r));
   } finally {
    this._isLoadingMapAssets = false;
    if (window.WitcherLoading) {
     window.WitcherLoading.progress(100);
     window.WitcherLoading.hide();
    }
   }
  };
  window.addEventListener("local_player_hero_switched", this._boundOnLocalHeroSwitched);
  const handleMapTransition = async (data) => {
   if (!data?.map) return;
   this.mobileMove = { normX: 0, normY: 0 };
   this.autoWalkTarget = null;
   this.followTargetId = null;
   this.isLocalMoving = false;
   this.syncMapChests([]);
   this.socket?.emit("request_map_chests");
   this.socket?.emit("request_world_sync");
   if (window.WitcherLoading) {
    window.WitcherLoading.show({
     title: `Viajando para: ${data.map.name || data.map.id}`,
     subtitle: "Carregando mapa e sprites..."
    });
   }
   this.selectedTargetId = null;
   if (this.targetSelectionSprite) this.targetSelectionSprite.setVisible(false);
   document.getElementById("target-hud")?.classList.add("hidden");
   this._lastInSafeZone = null;
   this.clearOtherEntities();
   const loadedOk = await this.loadAndRenderMap(data.map, { keepLoadingOpen: true });
   if (!loadedOk) return;
   this.renderSafeZonesOverlay();
   if (this.localPlayerSprite && data.player) {
    this.localPlayerSprite.x = data.player.x;
    this.localPlayerSprite.y = data.player.y;
    const targetWPx = (data.map.width && data.map.width > 200) ? data.map.width : ((data.map.width || 43) * 32);
    const targetHPx = (data.map.height && data.map.height > 200) ? data.map.height : ((data.map.height || 24) * 32);
    this.updateMapBounds(this.mapWidthPx || targetWPx, this.mapHeightPx || targetHPx);
    this.cameras.main.startFollow(this.localPlayerSprite, true, 0.075, 0.075);
    this.cameras.main.setFollowOffset(0, -35);
    this.cameras.main.setDeadzone(30, 24);
    this.cameras.main.centerOn(data.player.x, data.player.y);
    this.updateSafeZoneHud(data.player.x, data.player.y);
    this.showRespawnProtectionEffect(this.localPlayerSprite, 5);
   }
   const regionEl = document.getElementById("minimap-region");
   if (regionEl) regionEl.innerText = (data.map.name || "CONTINENTE").toUpperCase();
   await new Promise((r) => requestAnimationFrame(r));
   this._isLoadingMapAssets = false;
   if (window.WitcherLoading) {
    window.WitcherLoading.progress(100);
    window.WitcherLoading.hide();
   }
  };
  this.socket.on("fast_travel_success", handleMapTransition);
  this.socket.on("map_changed", handleMapTransition);
  this.socket.on("map_state", handleMapTransition);
 }
 showRespawnProtectionEffect(sprite, durationSec = 5) {
  if (!sprite) return;
  this.removeRespawnProtectionEffect(sprite);
  const txt = this.add.text(sprite.x, sprite.y - 55, `🛡️ Protegido (${durationSec}s)`, {
   fontFamily: "Inter, sans-serif",
   fontSize: "12px",
   fontStyle: "bold",
   fill: "#f6e05e",
   stroke: "#000000",
   strokeThickness: 3
  }).setOrigin(0.5).setDepth(200);
  const aura = this.add.circle(sprite.x, sprite.y - 16, 24, 0xffd700, 0.25).setDepth(sprite.depth - 1);
  this.tweens.add({
   targets: aura,
   scaleX: 1.3,
   scaleY: 1.3,
   alpha: 0.1,
   duration: 600,
   yoyo: true,
   repeat: Math.floor((durationSec * 1000) / 1200)
  });
  sprite._protectionFx = { txt, aura };
  this.time.delayedCall(durationSec * 1000, () => {
   this.removeRespawnProtectionEffect(sprite);
  });
 }
 removeRespawnProtectionEffect(sprite) {
  if (sprite && sprite._protectionFx) {
   if (sprite._protectionFx.txt) sprite._protectionFx.txt.destroy();
   if (sprite._protectionFx.aura) sprite._protectionFx.aura.destroy();
   sprite._protectionFx = null;
  }
 }
 clearOtherEntities() {
  this.selectedTargetId = null;
  this.autoAttackTargetId = null;
  this.combatTargetId = null;
  if (this.targetSelectionSprite) {
   this.targetSelectionSprite.setVisible(false);
  }
  this.otherPlayers.forEach((p) => {
   if (p.shadow) p.shadow.destroy();
   if (p.nameTag) p.nameTag.destroy();
   if (p.sprite) p.sprite.destroy();
   if (p.nameText) p.nameText.destroy();
   if (p.hpBarBg) p.hpBarBg.destroy();
   if (p.hpBarFill) p.hpBarFill.destroy();
   if (typeof p.destroy === "function") p.destroy();
  });
  this.otherPlayers.clear();
  this.monsters.forEach((m) => {
   if (m.shadow) m.shadow.destroy();
   if (m.nameTag) m.nameTag.destroy();
   if (m.hpBar) m.hpBar.destroy();
   if (m.sprite) m.sprite.destroy();
   if (m.nameText) m.nameText.destroy();
   if (m.hpBarBg) m.hpBarBg.destroy();
   if (m.hpBarFill) m.hpBarFill.destroy();
   if (typeof m.destroy === "function") m.destroy();
  });
  this.monsters.clear();
  if (this._worldMonstersCache) this._worldMonstersCache.clear();
  if (this._worldPlayersCache) this._worldPlayersCache.clear();
 }
 syncPlayerAuraVisual(sprite, activeAura) {
  if (!sprite || !sprite.active) return;
  if (!activeAura || !activeAura.color) {
   if (sprite.auraRing) {
    sprite.auraRing.destroy();
    sprite.auraRing = null;
    sprite._auraColor = null;
   }
   return;
  }
  const colorNum = parseInt(String(activeAura.color).replace("#", ""), 16) || 0x22c55e;
  if (!sprite.auraRing || sprite._auraColor !== activeAura.color) {
   if (sprite.auraRing) sprite.auraRing.destroy();
   const ring = this.add.ellipse(sprite.x, sprite.y - 14, 48, 26, colorNum, 0.24).setDepth((sprite.depth || 100) - 1);
   ring.setStrokeStyle(2.5, colorNum, 0.85);
   this.tweens.add({ targets: ring, scaleX: 1.16, scaleY: 1.16, alpha: { from: 0.85, to: 0.4 }, duration: 700, yoyo: true, repeat: -1 });
   sprite.auraRing = ring;
   sprite._auraColor = activeAura.color;
  }
  sprite.auraRing.setPosition(sprite.x, sprite.y - 12);
  sprite.auraRing.setDepth((sprite.depth || 100) - 1);
  sprite.auraRing.setVisible(sprite.visible);
 }
 getNormalizedHumanScale(spriteKey, resolvedTexKey = null) {
  const cleanKey = String(spriteKey || "geralt").replace(/^hero_/, "").toLowerCase();
  const TARGET_GERALT_PX = 60;
  const targetPx = cleanKey === "zoltan"
   ? Math.round(TARGET_GERALT_PX * 0.80)
   : (cleanKey === "arminho" ? Math.round(TARGET_GERALT_PX * 1.18) : TARGET_GERALT_PX);
  let texKey = resolvedTexKey;
  if (!texKey || !this.textures.exists(texKey)) {
   if (this.textures.exists(spriteKey)) texKey = spriteKey;
   else if (this.textures.exists(`hero_${cleanKey}`)) texKey = `hero_${cleanKey}`;
   else if (this.textures.exists(cleanKey)) texKey = cleanKey;
  }
  if (!texKey || !this.textures.exists(texKey)) return 0.28;
  this._humanContentHeightCache = this._humanContentHeightCache || new Map();
  let contentH = this._humanContentHeightCache.get(texKey);
  if (!contentH) {
   try {
    const tex = this.textures.get(texKey);
    const frame = tex.get(0);
    const src = tex.getSourceImage();
    if (frame && src && frame.width > 0 && frame.height > 0) {
     const cv = document.createElement("canvas");
     cv.width = frame.width;
     cv.height = frame.height;
     const ctx = cv.getContext("2d", { willReadFrequently: true });
     ctx.drawImage(src, frame.cutX || 0, frame.cutY || 0, frame.width, frame.height, 0, 0, frame.width, frame.height);
     const data = ctx.getImageData(0, 0, frame.width, frame.height).data;
     let minY = frame.height;
     let maxY = -1;
     for (let y = 0; y < frame.height; y++) {
      const rowOff = y * frame.width * 4;
      let rowOpaque = 0;
      for (let x = 0; x < frame.width; x++) {
      if (data[rowOff + x * 4 + 3] > 24) rowOpaque++;
      }
      if (rowOpaque >= 4) {
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      }
     }
     contentH = maxY >= minY ? (maxY - minY + 1) : frame.height;
    }
   } catch {
    contentH = 0;
   }
   if (!contentH || contentH < 12) {
    const meta = window.SPRITES_MANIFEST?.[spriteKey] || window.SPRITES_MANIFEST?.[`hero_${cleanKey}`] || window.SPRITES_MANIFEST?.[cleanKey];
    contentH = Number(meta?.frameHeight || meta?.frameWidth || 205);
   }
   this._humanContentHeightCache.set(texKey, contentH);
  }
  return Number((targetPx / contentH).toFixed(4));
 }
 getHeroScale(spriteKey) {
  return this.getNormalizedHumanScale(spriteKey);
 }
 getNeutralFrame(spriteKey, facing = "down") {
  const cleanKey = (spriteKey || "geralt").replace(/^hero_/, "");
  const meta = window.SPRITES_MANIFEST?.[spriteKey] || window.SPRITES_MANIFEST?.[`hero_${cleanKey}`] || window.SPRITES_MANIFEST?.[cleanKey];
  const is1x1 = (meta && meta.pattern === "1x1") || (meta && meta.cols === 1 && meta.rows === 1);
  if (is1x1) return 0;
  const rowMap = { down: 0, left: 1, right: 2, up: 3 };
  const row = rowMap[facing] !== undefined ? rowMap[facing] : 0;
  const is3x4 = meta && (meta.pattern === "3x4" || meta.cols === 3);
  if (is3x4) {
   return row * 3 + 1;
  }
  if (String(cleanKey).toLowerCase() === "liche" && facing === "left") return 4;
  const neutralCol = 1;
  return row * 4 + neutralCol;
 }
 ensureHeroAnimations(key) {
  if (!key) return;
  const cleanKey = key.replace(/^hero_/, "");
  let validTex = null;
  if (this.textures.exists(key)) validTex = key;
  else if (this.textures.exists(`hero_${cleanKey}`)) validTex = `hero_${cleanKey}`;
  else if (this.textures.exists(cleanKey)) validTex = cleanKey;
  if (!validTex) return;
  const manifest = window.SPRITES_MANIFEST || {};
  const meta = manifest[key] || manifest[`hero_${cleanKey}`] || manifest[cleanKey] || {};
  const pattern = meta.pattern || (meta.cols === 3 ? "3x4" : (meta.cols === 1 ? "1x1" : "4x4"));
  const animPrefixes = [key];
  if (cleanKey !== key) animPrefixes.push(cleanKey);
  else animPrefixes.push(`hero_${cleanKey}`);
  if (pattern === "1x1") {
   const dirs = ["down", "left", "right", "up"];
   for (const pfx of animPrefixes) {
    for (const d of dirs) {
     if (!this.anims.exists(`${pfx}_walk_${d}`)) {
      this.anims.create({
      key: `${pfx}_walk_${d}`,
      frames: this.anims.generateFrameNumbers(validTex, { frames: [0] }),
      frameRate: 1,
      repeat: -1
      });
     }
     if (!this.anims.exists(`${pfx}_idle_${d}`)) {
      this.anims.create({
      key: `${pfx}_idle_${d}`,
      frames: this.anims.generateFrameNumbers(validTex, { frames: [0] }),
      frameRate: 1,
      repeat: -1
      });
     }
    }
   }
   return;
  }
  if (pattern === "3x4") {
   const dirs = [
    { name: "down", frames: [0, 1, 2, 1], idle: 1, atk: [0, 2, 1] },
    { name: "left", frames: [3, 4, 5, 4], idle: 4, atk: [3, 5, 4] },
    { name: "right", frames: [6, 7, 8, 7], idle: 7, atk: [6, 8, 7] },
    { name: "up", frames: [9, 10, 11, 10], idle: 10, atk: [9, 11, 10] }
   ];
   for (const pfx of animPrefixes) {
    for (const d of dirs) {
     if (!this.anims.exists(`${pfx}_walk_${d.name}`)) {
      this.anims.create({
      key: `${pfx}_walk_${d.name}`,
      frames: this.anims.generateFrameNumbers(validTex, { frames: d.frames }),
      frameRate: 10,
      repeat: -1
      });
     }
     if (!this.anims.exists(`${pfx}_idle_${d.name}`)) {
      this.anims.create({
      key: `${pfx}_idle_${d.name}`,
      frames: this.anims.generateFrameNumbers(validTex, { frames: [d.idle] }),
      frameRate: 1,
      repeat: -1
      });
     }
    }
   }
  } else {
   const cleanLow = String(cleanKey || "").toLowerCase();
   let dirs;
   if (cleanLow === "liche") {
    dirs = [
     { name: "down",  frames: [0, 1, 3],       idle: 1,  atk: [0, 1, 3] },
     { name: "left",  frames: [4, 6, 7],       idle: 4,  atk: [4, 6, 7] },
     { name: "right", frames: [9, 10, 11],     idle: 9,  atk: [9, 10, 11] },
     { name: "up",    frames: [12, 13, 14, 15], idle: 13, atk: [12, 13, 14] }
    ];
    if (!this.anims.exists("liche_teleport")) {
     this.anims.create({
      key: "liche_teleport",
      frames: this.anims.generateFrameNumbers(validTex, { frames: [2, 5, 8] }),
      frameRate: 8,
      repeat: 0
     });
    }
   } else if (cleanLow === "necroso") {
    dirs = [
     { name: "down",  frames: [0, 1, 2],    idle: 1,  atk: [0, 1, 2] },
     { name: "left",  frames: [4, 5, 6, 7], idle: 5,  atk: [4, 5, 6] },
     { name: "right", frames: [8, 9, 10],   idle: 9,  atk: [8, 9, 10] },
     { name: "up",    frames: [12, 13, 14], idle: 13, atk: [12, 13, 14] }
    ];
    if (!this.anims.exists("necroso_critical")) {
     this.anims.create({
      key: "necroso_critical",
      frames: this.anims.generateFrameNumbers(validTex, { frames: [3, 11, 15, 11] }),
      frameRate: 7,
      repeat: -1
     });
    }
   } else {
    const idleCol = 1;
    dirs = [
     { name: "down", frames: [0, 1, 2, 3], idle: 0 * 4 + idleCol, atk: [0, 1, 2, 0] },
     { name: "left", frames: [4, 5, 6, 7], idle: 1 * 4 + idleCol, atk: [4, 5, 6, 4] },
     { name: "right", frames: [8, 9, 10, 11], idle: 2 * 4 + idleCol, atk: [8, 9, 10, 8] },
     { name: "up", frames: [12, 13, 14, 15], idle: 3 * 4 + idleCol, atk: [12, 13, 14, 12] }
    ];
   }
   for (const pfx of animPrefixes) {
    for (const d of dirs) {
     if (!this.anims.exists(`${pfx}_walk_${d.name}`)) {
      this.anims.create({
      key: `${pfx}_walk_${d.name}`,
      frames: this.anims.generateFrameNumbers(validTex, { frames: d.frames }),
      frameRate: 10,
      repeat: -1
      });
     }
     if (!this.anims.exists(`${pfx}_idle_${d.name}`)) {
      this.anims.create({
      key: `${pfx}_idle_${d.name}`,
      frames: this.anims.generateFrameNumbers(validTex, { frames: [d.idle] }),
      frameRate: 1,
      repeat: -1
      });
     }
     if (!this.anims.exists(`${pfx}_atk_${d.name}`)) {
      this.anims.create({
      key: `${pfx}_atk_${d.name}`,
      frames: this.anims.generateFrameNumbers(validTex, { frames: d.atk }),
      frameRate: 12,
      repeat: 0
      });
     }
    }
   }
  }
 }
 isSlicedSpriteReady(key) {
  if (!key || !this.textures.exists(key)) return false;
  const tex = this.textures.get(key);
  return Boolean(tex && tex.frameTotal > 1);
 }
 applyHeroAppearance(sprite, heroKey, facing = "down") {
  if (!sprite || !heroKey) return;
  let targetKey = heroKey;
  if (!this.textures.exists(targetKey)) {
   if (this.textures.exists(`hero_${targetKey}`)) targetKey = `hero_${targetKey}`;
   else if (targetKey.startsWith("hero_") && this.textures.exists(targetKey.replace(/^hero_/, ""))) targetKey = targetKey.replace(/^hero_/, "");
  }
  if (!this.isSlicedSpriteReady(targetKey)) {
   const cleanKey = String(heroKey).replace(/^hero_/, "");
   const meta = window.SPRITES_MANIFEST?.[targetKey] || window.SPRITES_MANIFEST?.[cleanKey];
   if (meta && meta.url && this.load) {
    this._lazyLoadingSprites = this._lazyLoadingSprites || new Set();
    if (!this._lazyLoadingSprites.has(cleanKey)) {
     this._lazyLoadingSprites.add(cleanKey);
     const fw = meta.frameWidth || (meta.cols === 3 ? 48 : 32);
     const fh = meta.frameHeight || 48;
     this.load.spritesheet(cleanKey, `${meta.url}?v=20261206`, { frameWidth: fw, frameHeight: fh });
     this.load.once(`filecomplete-spritesheet-${cleanKey}`, () => {
      this._lazyLoadingSprites.delete(cleanKey);
      if (sprite && sprite.active && sprite.scene) {
      this.applyHeroAppearance(sprite, cleanKey, facing);
      }
     });
     this.load.start();
    }
   }
   sprite.setVisible(false);
   return;
  }
  sprite._currentAppliedHeroKey = heroKey;
  sprite._currentResolvedKey = targetKey;
  if (sprite.anims) {
   sprite.anims.stop();
  }
  this.ensureHeroAnimations(targetKey);
  const neutralFrame = this.getNeutralFrame(targetKey, facing);
  sprite.setTexture(targetKey, neutralFrame);
  sprite.setVisible(true);
  if (window.enableHeroMipmap) window.enableHeroMipmap(targetKey);
  else this.textures.get(targetKey)?.setFilter(Phaser.Textures.FilterMode.LINEAR);
  const scale = this.getHeroScale(targetKey);
  sprite.setScale(scale);
  sprite.setOrigin(0.5, 0.96);
  sprite.setFrame(neutralFrame);
 }
 calculateMinZoom() {
  if (!this.mapWidthPx || !this.mapHeightPx || this.mapWidthPx <= 0 || this.mapHeightPx <= 0) {
   return 0.6;
  }
  const cam = this.cameras.main;
  const vpWidth = cam.width || this.scale.width || window.innerWidth;
  const vpHeight = cam.height || this.scale.height || window.innerHeight;
  const requiredZoomX = vpWidth / this.mapWidthPx;
  const requiredZoomY = vpHeight / this.mapHeightPx;
  const minFitZoom = Math.max(requiredZoomX, requiredZoomY);
  return Math.max(0.6, Math.ceil(minFitZoom * 100) / 100);
 }
 handleResize(gameSize) {
  if (this.mapWidthPx && this.mapHeightPx) {
   this.cameras.main.setBounds(0, 0, this.mapWidthPx, this.mapHeightPx);
   if (this.physics && this.physics.world) {
    this.physics.world.setBounds(0, 0, this.mapWidthPx, this.mapHeightPx);
   }
   const minZ = this.calculateMinZoom();
   if (this.currentZoom < minZ) {
    if (this.setGameZoom) this.setGameZoom(minZ, false);
    else this.cameras.main.setZoom(minZ);
   }
  }
  if (this.localPlayerSprite && this.cameras.main) {
   this.cameras.main.centerOn(this.localPlayerSprite.x, this.localPlayerSprite.y);
  }
 }
 updateMapBounds(wPx, hPx) {
  if (!wPx || !hPx) return;
  this.mapWidthPx = wPx;
  this.mapHeightPx = hPx;
  this.cameras.main.setBounds(0, 0, this.mapWidthPx, this.mapHeightPx);
  if (this.physics && this.physics.world) {
   this.physics.world.setBounds(0, 0, this.mapWidthPx, this.mapHeightPx);
  }
  const minZ = this.calculateMinZoom();
  if (this.currentZoom < minZ) {
   if (this.setGameZoom) this.setGameZoom(minZ, false);
   else this.cameras.main.setZoom(minZ);
  }
 }
 _isPermanentTexture(key) {
  if (!key) return true;
  const perm = [
   "vizima_full_map", "bq_tiles", "vizima_base_img", "witcher_base_img",
   "system_weapons1", "default_tiles", "skeleton", "goblin", "ogre", "deathknight"
  ];
  if (perm.includes(key)) return true;
  if (key.startsWith("anim_") || key.startsWith("hero_") || key.startsWith("weapon_")) return true;
  if (window.SPRITES_MANIFEST && window.SPRITES_MANIFEST[key]) return true;
  return false;
 }
 _cleanupOldMapTextures(newMapId) {
  if (!this._loadedMapTextureKeys) this._loadedMapTextureKeys = new Set();
  const toRemove = [];
  for (const key of this._loadedMapTextureKeys) {
   if (!this._isPermanentTexture(key)) {
    if (!newMapId || !key.includes(newMapId)) {
     toRemove.push(key);
    }
   }
  }
  for (const key of toRemove) {
   try {
    if (this.textures.exists(key)) {
     this.textures.remove(key);
    }
    this._loadedMapTextureKeys.delete(key);
   } catch (err) {
    console.warn(`[AntiLeak] Erro ao descarregar textura ${key}:`, err);
   }
  }
 }
 _renderParallaxLayer(texKey, imgUrl, depth = 0, scale = 1.0) {
  return new Promise((resolve) => {
   const currentBuildingId = this.currentMapId;
   const doRender = () => {
    if (this.currentMapId !== currentBuildingId) {
     resolve(null);
     return;
    }
    if (!this.textures.exists(texKey)) {
     resolve(null);
     return;
    }
    const isPixelArtMap = texKey === "vizima_full_map";
    const filterMode = isPixelArtMap ? Phaser.Textures.FilterMode.NEAREST : Phaser.Textures.FilterMode.LINEAR;
    const tex = this.textures.get(texKey);
    if (tex) {
     tex.setFilter(filterMode);
    }
    const srcImg = tex?.getSourceImage();
    const realW = srcImg?.width || tex?.source?.[0]?.width || 0;
    const realH = srcImg?.height || tex?.source?.[0]?.height || 0;
    if (realW <= 0 || realH <= 0) {
     resolve(null);
     return;
    }
    const gl = this.renderer.gl;
    const maxTexSize = gl ? gl.getParameter(gl.MAX_TEXTURE_SIZE) : 4096;
    const safeLimit = Math.min(maxTexSize || 2048, 2048);
    if ((realW > safeLimit || realH > safeLimit) && srcImg) {
     console.log(`[Safe Parallax Chunking] Mapa '${texKey}' (${realW}x${realH}px) excede ${safeLimit}px. Renderizando em blocos de 1024x1024...`);
     const chunkSize = 1024;
     const cols = Math.ceil(realW / chunkSize);
     const rows = Math.ceil(realH / chunkSize);
     for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
      const sx = c * chunkSize;
      const sy = r * chunkSize;
      const sw = Math.min(chunkSize, realW - sx);
      const sh = Math.min(chunkSize, realH - sy);
      const chunkKey = `${texKey}_chk_${c}_${r}`;
      if (!this.textures.exists(chunkKey)) {
      const canvas = document.createElement("canvas");
      canvas.width = sw;
      canvas.height = sh;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(srcImg, sx, sy, sw, sh, 0, 0, sw, sh);
      this.textures.addCanvas(chunkKey, canvas);
      this._loadedMapTextureKeys.add(chunkKey);
      }
      const chunkTex = this.textures.get(chunkKey);
      if (chunkTex) {
      chunkTex.setFilter(filterMode);
      }
      const chunkImg = this.add.image(sx * scale, sy * scale, chunkKey).setOrigin(0).setScale(scale).setDepth(depth);
      this.mapTileLayers.push(chunkImg);
      }
     }
    } else {
     if (tex) {
      tex.setFilter(filterMode);
     }
     const fullImg = this.add.image(0, 0, texKey).setOrigin(0).setScale(scale).setDepth(depth);
     this.mapTileLayers.push(fullImg);
     this._loadedMapTextureKeys.add(texKey);
    }
    resolve({ width: Math.round(realW * scale), height: Math.round(realH * scale) });
   };
   if (this._hasValidTexture(texKey)) {
    doRender();
   } else {
    let loadUrl = imgUrl;
    if (typeof loadUrl === "string" && !loadUrl.startsWith("/") && !loadUrl.startsWith("http") && !loadUrl.startsWith("data:")) {
     loadUrl = "/assets/maps/" + loadUrl;
    }
    const loadNativeImage = (url, triedFallback = false) => {
     const img = new Image();
     img.crossOrigin = "anonymous";
     img.onload = () => {
      if (this.currentMapId !== currentBuildingId) {
      resolve(null);
      return;
      }
      if (this.textures.exists(texKey)) {
      this.textures.remove(texKey);
      }
      this.textures.addImage(texKey, img);
      doRender();
     };
     img.onerror = () => {
      if (!triedFallback && typeof url === "string") {
      const altUrl = url.includes(".png")
      ? url.replace(/\.png(\?.*)?$/i, ".webp$1")
      : (url.includes(".webp") ? url.replace(/\.webp(\?.*)?$/i, ".png$1") : null);
      if (altUrl && altUrl !== url) {
      loadNativeImage(altUrl, true);
      return;
      }
      }
      resolve(null);
     };
     img.src = url;
    };
    loadNativeImage(loadUrl, false);
   }
  });
 }
 _resolveNativeMapDims(map) {
  const rawW = Number(map?.nativeWidth || map?.data?.nativeWidth || 0);
  const rawH = Number(map?.nativeHeight || map?.data?.nativeHeight || 0);
  if (rawW > 200 && rawH > 200) return { baseW: rawW, baseH: rawH };
  const dataW = Number(map?.data?.width || map?.width || 43);
  const dataH = Number(map?.data?.height || map?.height || 24);
  return {
   baseW: dataW > 200 ? dataW : dataW * 32,
   baseH: dataH > 200 ? dataH : dataH * 32
  };
 }
 _syncSafeZonesFromMap(map, mapScale = 1.0) {
  const raw = Array.isArray(map?.safeZones) ? map.safeZones : (Array.isArray(map?.data?.safeZones) ? map.data.safeZones : []);
  this.safeZones = raw
   .filter((z) => z && Number.isFinite(Number(z.x)) && Number.isFinite(Number(z.y)) && Number(z.width) > 0 && Number(z.height) > 0)
   .map((z, idx) => ({
    id: z.id || `sz_${idx}`,
    name: z.name || "Zona Segura",
    x: Number(z.x) * mapScale,
    y: Number(z.y) * mapScale,
    width: Number(z.width) * mapScale,
    height: Number(z.height) * mapScale
   }));
  this.renderSafeZonesOverlay();
 }
 renderSafeZonesOverlay() {
  if (this._safeZoneVisuals) {
   for (const obj of this._safeZoneVisuals) {
    try { obj.destroy(); } catch (e) {}
   }
  }
  this._safeZoneVisuals = [];
  if (!Array.isArray(this.safeZones) || this.safeZones.length === 0 || !this.add) return;
  const g = this.add.graphics().setDepth(6);
  for (const z of this.safeZones) {
   g.fillStyle(0x38b2ac, 0.11);
   g.fillRect(z.x, z.y, z.width, z.height);
   g.lineStyle(2, 0x68d391, 0.65);
   g.strokeRect(z.x, z.y, z.width, z.height);
   const lbl = this.add.text(z.x + 8, z.y + 6, `🛡️ ${z.name || "Zona Segura"}`, {
    fontFamily: "Inter, sans-serif",
    fontSize: "11px",
    fontStyle: "bold",
    color: "#c6f6d5",
    backgroundColor: "rgba(10, 28, 22, 0.65)",
    padding: { x: 5, y: 2 }
   }).setDepth(7);
   this._safeZoneVisuals.push(lbl);
  }
  this._safeZoneVisuals.push(g);
 }
 isPointInSafeZone(worldX, worldY) {
  if (!Array.isArray(this.safeZones) || this.safeZones.length === 0) return false;
  for (const z of this.safeZones) {
   if (worldX >= z.x && worldX <= z.x + z.width && worldY >= z.y && worldY <= z.y + z.height) {
    return true;
   }
  }
  return false;
 }
 updateSafeZoneHud(worldX, worldY) {
  const inSafe = this.isPointInSafeZone(worldX, worldY);
  if (this._lastInSafeZone === inSafe) return;
  this._lastInSafeZone = inSafe;
  const badge = document.getElementById("hud-safezone-badge");
  if (badge) {
   badge.classList.toggle("hidden", !inSafe);
  }
 }
 handleMapLiveUpdated(data) {
  if (!data || !data.mapId || (this.currentMapId && data.mapId !== this.currentMapId)) return;
  console.log(`[MMO] map_live_updated recebido para '${data.mapId}' (v=${data.imageVersion || data.version || "?"})`);
  const mapScale = Number(data.mapScale || data.map_scale || this.currentMapScale || 1.0);
  this.currentMapScale = mapScale;
  const liveMapObj = {
   id: data.mapId,
   name: data.name || this.currentMapId,
   mapScale,
   map_scale: mapScale,
   nativeWidth: data.nativeWidth,
   nativeHeight: data.nativeHeight,
   collisions: Array.isArray(data.collisions) ? data.collisions : [],
   layers: data.layers || {},
   safeZones: Array.isArray(data.safeZones) ? data.safeZones : [],
   events: Array.isArray(data.events) ? data.events : [],
   spawns: Array.isArray(data.spawns) ? data.spawns : []
  };
  this.buildMapCollisionGrid(liveMapObj, mapScale);
  if (this.debugCollisionActive) {
   this.renderDebugCollisionOverlay();
  }
  this._syncSafeZonesFromMap(liveMapObj, mapScale);
  this._lastInSafeZone = null;
  if (this.localPlayerSprite) {
   this.updateSafeZoneHud(this.localPlayerSprite.x, this.localPlayerSprite.y);
  }
  if (this.monsters && this.monsters.size > 0) {
   for (const mon of this.monsters.values()) {
    if (mon.sprite) mon.sprite.destroy();
    if (mon.shadow) mon.shadow.destroy();
    if (mon.nameText) mon.nameText.destroy();
    if (mon.hpBarBg) mon.hpBarBg.destroy();
    if (mon.hpBarFill) mon.hpBarFill.destroy();
    if (mon.statusText) mon.statusText.destroy();
   }
   this.monsters.clear();
  }
  this.mapEvents = liveMapObj.events;
  if (Array.isArray(this.eventMarks)) {
   for (const m of this.eventMarks) {
    if (m && m.destroy) m.destroy();
   }
  }
  this.eventMarks = [];
  for (const ev of this.mapEvents) {
   if (!ev.isQuestGiver && !ev.showIndicator) continue;
   const rawX = ev.x > 100 ? ev.x : (ev.x * 32 + 16);
   const rawY = ev.y > 100 ? ev.y : (ev.y * 32 + 16 - 14);
   const ex = Math.round(rawX * mapScale);
   const ey = Math.round(rawY * mapScale);
   const mark = this.add.text(ex, ey, "!", {
    fontFamily: "Cinzel, serif",
    fontSize: "14px",
    fontStyle: "bold",
    color: "#f6e05e",
    stroke: "#000",
    strokeThickness: 3
   }).setOrigin(0.5).setDepth(22);
   this.eventMarks.push(mark);
  }
  this.setupNpcs(liveMapObj);
  const incomingBase = String(data.imageUrl || data.bgImage || "").split("?")[0];
  const incomingVer = String(data.imageVersion || Date.now());
  if (incomingBase && (incomingVer !== this.currentMapImageVersion || incomingBase !== this.currentMapBaseImageUrl)) {
   const oldKey = this.currentMapBgKey;
   const newKey = `map_bg_${data.mapId}_v${incomingVer}`;
   const versionedUrl = `${incomingBase}?v=${incomingVer}`;
   if (this.textures.exists(newKey)) {
    this.textures.remove(newKey);
   }
   this.load.image(newKey, versionedUrl);
   this.load.once("complete", () => {
    if (!this.textures.exists(newKey)) return;
    if (Array.isArray(this.mapTileLayers)) {
     for (let i = this.mapTileLayers.length - 1; i >= 0; i--) {
      const layer = this.mapTileLayers[i];
      if (layer && layer.depth === 0) {
      if (layer.destroy) layer.destroy();
      this.mapTileLayers.splice(i, 1);
      }
     }
    }
    if (oldKey && oldKey !== newKey && this.textures.exists(oldKey)) {
     this.textures.remove(oldKey);
    }
    this.currentMapImageVersion = incomingVer;
    this.currentMapBaseImageUrl = incomingBase;
    this.currentMapBgKey = newKey;
    this._renderParallaxLayer(newKey, versionedUrl, 0, mapScale);
   });
   this.load.start();
  }
 }
 buildMapCollisionGrid(map, mapScale = 1.0) {
  if (!map) return;
  const isVizima = map.id === "vizima";
  const { baseW, baseH } = this._resolveNativeMapDims(map);
  let initWPx = Math.round(baseW * mapScale);
  let initHPx = Math.round(baseH * mapScale);
  let tileW = Math.ceil(initWPx / 32);
  let tileH = Math.ceil(initHPx / 32);
  this.collisionGridWidth = tileW;
  this.collisionGridHeight = tileH;
  if (isVizima) {
   const collData = this.cache?.json?.get("vizima_collision");
   this.collisionGrid = collData?.collisions || null;
   return;
  }
  const grid = new Array(tileW * tileH).fill(0);
  const mapBoxes = map.collisions || map.data?.collisions || [];
  const layerColl = map.layers?.collision || map.data?.layers?.collision || map.data?.collision || [];
  if (Array.isArray(layerColl) && layerColl.length > 0) {
   const srcTileW = (map.data?.width && map.data.width < 200) ? map.data.width : ((map.width && map.width < 200) ? map.width : Math.round(baseW / 32));
   const srcTileH = (map.data?.height && map.data.height < 200) ? map.data.height : ((map.height && map.height < 200) ? map.height : Math.round(baseH / 32));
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
  this.collisionGrid = grid;
 }
 _hasValidTexture(key) {
  if (!key || !this.textures?.exists(key)) return false;
  const tex = this.textures.get(key);
  if (!tex || tex.key === "__MISSING") return false;
  const w = tex.source?.[0]?.width || tex.getSourceImage?.()?.width || 0;
  return w > 0;
 }
 async _awaitPhaserLoad(totalQueued = 1, label = "Carregando cenário...") {
  if (totalQueued <= 0 && this.load.list.size === 0) {
   if (window.WitcherLoading) window.WitcherLoading.progress(100);
   return;
  }
  const denom = Math.max(1, totalQueued || this.load.list.size || 1);
  await new Promise((resolve) => {
   let finished = false;
   const onProgress = (v) => {
    if (window.WitcherLoading) {
     const pct = Math.round(v * 100);
     const doneCount = Math.min(denom, Math.round(v * denom));
     window.WitcherLoading.progress(pct);
     window.WitcherLoading.setText(null, `${label} (${doneCount}/${denom})`);
    }
   };
   const onError = (file) => {
    console.error(`[MapLoader] Erro ao carregar asset (404/rede): ${file?.key || "?"} -> ${file?.src || "?"}`);
   };
   const done = () => {
    if (finished) return;
    finished = true;
    clearTimeout(safetyTimer);
    this.load.off("progress", onProgress);
    this.load.off("loaderror", onError);
    this.load.off("complete", done);
    resolve();
   };
   const safetyTimer = setTimeout(() => {
    console.warn(`[MapLoader] Timeout de segurança (12s) em _awaitPhaserLoad (${label}). Prosseguindo.`);
    done();
   }, 12000);
   this.load.on("progress", onProgress);
   this.load.on("loaderror", onError);
   this.load.once("complete", done);
   this.load.start();
  });
 }
 async loadMapAssets(map) {
  if (!map || !this.load) return;
  if (this.load.isLoading()) {
   await new Promise((r) => this.load.once("complete", r));
  }
  const isVizima = map.id === "vizima";
  const spriteKeys = new Set();
  if (Array.isArray(map.requiredSprites)) {
   for (const k of map.requiredSprites) {
    if (k && typeof k === "string") spriteKeys.add(k.trim());
   }
  }
  const mapSpawns = map.spawns || map.data?.spawns || [];
  for (const sp of mapSpawns) {
   if (!sp) continue;
   if (sp.sprite) spriteKeys.add(String(sp.sprite).trim());
   if (sp.npcId) spriteKeys.add(String(sp.npcId).trim());
   if (sp.monsterId) spriteKeys.add(String(sp.monsterId).trim());
  }
  if (this.localPlayer?.sprite) spriteKeys.add(String(this.localPlayer.sprite).trim());
  if (this._worldPlayersCache) {
   for (const p of this._worldPlayersCache.values()) {
    if (p?.sprite) spriteKeys.add(String(p.sprite).trim());
   }
  }
  if (this._worldMonstersCache) {
   for (const m of this._worldMonstersCache.values()) {
    if (m?.sprite) spriteKeys.add(String(m.sprite).trim());
   }
  }
  if (window.SPRITES_MANIFEST?.bau) spriteKeys.add("bau");
  if (window.SPRITES_MANIFEST?.chest) spriteKeys.add("chest");
  let bgUrl = map.bgImage || map.data?.bgImage || map.backgroundImage || map.data?.backgroundImage || map.imageUrl || (isVizima && this.textures.exists("vizima_full_map") ? "vizima_full_map" : null);
  if (map.id === "kaer_morhen" && !bgUrl) bgUrl = "/assets/maps/kaerm.jpeg";
  if (map.id === "vizima" && !bgUrl) bgUrl = "/assets/maps/vizima_full.png";
  if (map.id === "ilhatarrafa" && !bgUrl) bgUrl = "/assets/maps/ilhatarrafa.png";
  if (map.id === "pomarbranco" && !bgUrl) bgUrl = "/assets/maps/pomarbranco.png";
  if (map.id === "encruzilhadadopomar" && !bgUrl) bgUrl = "/assets/maps/encruzilhadadopomar.png";
  if (bgUrl && !bgUrl.startsWith("/") && !bgUrl.startsWith("data:") && !bgUrl.startsWith("http") && bgUrl !== "vizima_full_map") {
   bgUrl = "/assets/maps/" + bgUrl;
  }
  let queued = 0;
  const loadedSpriteKeys = [];
  if (bgUrl && bgUrl !== "vizima_full_map" && !String(bgUrl).startsWith("data:")) {
   const baseBgUrl = String(bgUrl).split("?")[0];
   const imgVer = map.imageVersion || map.image_version || map.data?.image_version || (String(bgUrl).includes("?v=") ? String(bgUrl).split("?v=")[1] : "");
   const finalBgUrl = imgVer ? `${baseBgUrl}?v=${imgVer}` : baseBgUrl;
   const bgKey = isVizima ? "vizima_full_map" : `map_bg_${map.id}${imgVer ? `_v${imgVer}` : ""}`;
   if (!this._hasValidTexture(bgKey)) {
    if (this.textures.exists(bgKey)) this.textures.remove(bgKey);
    this.load.image(bgKey, finalBgUrl);
    queued++;
   }
  }
  const manifest = window.SPRITES_MANIFEST || {};
  for (const rawKey of spriteKeys) {
   if (!rawKey) continue;
   const meta = manifest[rawKey];
   if (!meta || !meta.url) continue;
   if (this.isSlicedSpriteReady(rawKey) && this._hasValidTexture(rawKey)) {
    loadedSpriteKeys.push(rawKey);
    continue;
   }
   if (this.textures.exists(rawKey) && !this._hasValidTexture(rawKey)) {
    this.textures.remove(rawKey);
   }
   const fw = Number(meta.frameWidth || 256);
   const fh = Number(meta.frameHeight || 256);
   this.load.spritesheet(rawKey, `${meta.url}?v=20261206`, { frameWidth: fw, frameHeight: fh });
   loadedSpriteKeys.push(rawKey);
   queued++;
  }
  await this._awaitPhaserLoad(queued, "Carregando mapa e sprites");
  for (const k of loadedSpriteKeys) {
   if (this.isSlicedSpriteReady(k)) {
    if (window.enableHeroMipmap) window.enableHeroMipmap(k);
    this.ensureHeroAnimations(k);
   }
  }
 }
 async loadAndRenderMap(mapData, { keepLoadingOpen = false } = {}) {
  if (!mapData) return false;
  const token = (this._mapLoadToken = (this._mapLoadToken || 0) + 1);
  this._isLoadingMapAssets = true;
  if (window.WitcherLoading) {
   window.WitcherLoading.show({
    title: `Carregando ${mapData.name || "Mapa"}...`,
    subtitle: "Carregando mapa e sprites..."
   });
  }
  try {
   await this.buildMapFromData(mapData, token);
   if (token !== this._mapLoadToken) return false;
   if (!keepLoadingOpen) {
    await new Promise((r) => requestAnimationFrame(r));
    if (token !== this._mapLoadToken) return false;
   }
   return true;
  } finally {
   if (!keepLoadingOpen && token === this._mapLoadToken) {
    this._isLoadingMapAssets = false;
    if (window.WitcherLoading) {
     window.WitcherLoading.progress(100);
     window.WitcherLoading.hide();
    }
   }
  }
 }
 async buildMapFromData(map, token = null) {
  this._isLoadingMapAssets = true;
  if (this.mapTileLayers) {
   for (const t of this.mapTileLayers) {
    if (t && t.destroy) t.destroy();
   }
  }
  this.mapTileLayers = [];
  this._cleanupOldMapTextures(map.id);
  this._buildingMapId = map.id;
  await this.loadMapAssets(map);
  if (token !== null && token !== this._mapLoadToken) return;
  const regionElem = document.getElementById("minimap-region");
  if (regionElem && map && map.name) {
   let displayName = map.name.trim().toUpperCase();
   if (map.id === "vizima" && !displayName.includes("CAPITAL")) {
    displayName = "VIZIMA — CAPITAL REAL";
   }
   regionElem.textContent = displayName;
   if (displayName.length > 22) {
    regionElem.style.fontSize = "0.58rem";
   } else if (displayName.length > 15) {
    regionElem.style.fontSize = "0.64rem";
   } else {
    regionElem.style.fontSize = "0.72rem";
   }
  }
  const isVizima = map.id === "vizima";
  const mapScale = Number(map.map_scale || map.mapScale || map.data?.map_scale) || 1.0;
  const { baseW, baseH } = this._resolveNativeMapDims(map);
  let initWPx = Math.round(baseW * mapScale);
  let initHPx = Math.round(baseH * mapScale);
  let tileW = Math.ceil(initWPx / 32);
  let tileH = Math.ceil(initHPx / 32);
  const w = tileW;
  const h = tileH;
  this.mapEvents = map.events || [];
  this._syncSafeZonesFromMap(map, mapScale);
  this._lastInSafeZone = null;
  this.currentMapId = map.id;
  this.currentMapScale = mapScale;
  this.currentMapWidth = tileW;
  this.currentMapHeight = tileH;
  this.collisionGridWidth = tileW;
  this.collisionGridHeight = tileH;
  const bgmTrack = map.bgm_url || map.bgm || map.data?.bgm_url || map.data?.bgm;
  this.playBgm(bgmTrack);
  this.mapWidthPx = initWPx;
  this.mapHeightPx = initHPx;
  this.buildMapCollisionGrid(map, mapScale);
  const renderMode = map.renderMode || map.data?.renderMode || (
   (map.tilemapData || map.tilemapUrl) ? "tilemap" : "parallax"
  );
  if (renderMode === "tilemap" && (map.tilemapData || map.tilemapUrl)) {
   const tilemapKey = `tiled_map_${map.id}`;
   const isBq = map.tilesetId === "bq_tilesheet";
   const tilesetKey = isBq ? "bq_tiles" : ((map.tilesetId === "witcher_base") ? "witcher_base_img" : "vizima_base_img");
   const buildTiled = () => {
    try {
     const tmap = this.make.tilemap({ key: tilemapKey });
     const tileset = tmap.addTilesetImage(map.tilesetName || "tileset", tilesetKey, 32, 32);
     if (tileset) {
      const groundL = tmap.createLayer("Ground", tileset, 0, 0)?.setDepth(1);
      if (groundL) this.mapTileLayers.push(groundL);
      const decorL = tmap.createLayer("Decor", tileset, 0, 0)?.setDepth(3);
      if (decorL) this.mapTileLayers.push(decorL);
      const overL = tmap.createLayer("Overlay", tileset, 0, 0)?.setDepth(50000);
      if (overL) this.mapTileLayers.push(overL);
      const collL = tmap.getLayer("Collision");
      if (collL && collL.data) {
      const grid = [];
      for (let y = 0; y < tmap.height; y++) {
      for (let x = 0; x < tmap.width; x++) {
      const tile = collL.data[y]?.[x];
      grid.push((tile && tile.index > 0) ? 1 : 0);
      }
      }
      this.collisionGrid = grid;
      }
     }
    } catch (tErr) {
     console.warn("[Tilemap Mode] Aviso ao renderizar Tiled JSON:", tErr);
    }
   };
   if (map.tilemapData) {
    if (!this.cache.tilemap.has(tilemapKey)) {
     this.cache.tilemap.add(tilemapKey, { format: 1, data: map.tilemapData });
    }
    buildTiled();
   } else if (map.tilemapUrl) {
    this.load.tilemapTiledJSON(tilemapKey, map.tilemapUrl);
    this.load.once(`filecomplete-tilemapJSON-${tilemapKey}`, buildTiled);
    this.load.start();
   }
  }
  let bgUrl = map.bgImage || map.data?.bgImage || map.backgroundImage || map.data?.backgroundImage || map.imageUrl || (isVizima && this.textures.exists("vizima_full_map") ? "vizima_full_map" : null);
  if (map.id === "kaer_morhen" && !bgUrl) bgUrl = "/assets/maps/kaerm.jpeg";
  if (map.id === "vizima" && !bgUrl) bgUrl = "/assets/maps/vizima_full.png";
  if (map.id === "ilhatarrafa" && !bgUrl) bgUrl = "/assets/maps/ilhatarrafa.png";
  if (map.id === "pomarbranco" && !bgUrl) bgUrl = "/assets/maps/pomarbranco.png";
  if (map.id === "encruzilhadadopomar" && !bgUrl) bgUrl = "/assets/maps/encruzilhadadopomar.png";
  if (bgUrl && !bgUrl.startsWith("/") && !bgUrl.startsWith("data:") && !bgUrl.startsWith("http") && bgUrl !== "vizima_full_map") {
   bgUrl = "/assets/maps/" + bgUrl;
  }
  let parallaxPromise = Promise.resolve();
  if (bgUrl) {
   const baseBgUrl = String(bgUrl).split("?")[0];
   const imgVer = map.imageVersion || map.image_version || map.data?.image_version || (String(bgUrl).includes("?v=") ? String(bgUrl).split("?v=")[1] : "");
   const finalBgUrl = (imgVer && bgUrl !== "vizima_full_map" && !String(bgUrl).startsWith("data:")) ? `${baseBgUrl}?v=${imgVer}` : bgUrl;
   const bgKey = isVizima ? "vizima_full_map" : `map_bg_${map.id}${imgVer ? `_v${imgVer}` : ""}`;
   this.currentMapImageVersion = String(imgVer || "");
   this.currentMapBaseImageUrl = baseBgUrl;
   this.currentMapBgKey = bgKey;
   parallaxPromise = this._renderParallaxLayer(bgKey, finalBgUrl, -1000, mapScale).then((dims) => {
    if (dims && dims.width > 0 && dims.height > 0) {
     this.updateMapBounds(Math.max(initWPx, dims.width), Math.max(initHPx, dims.height));
    }
   });
  }
  const isBq = map.tilesetId === "bq_tilesheet";
  const tilesetKey = isBq ? "bq_tiles" : ((map.tilesetId === "witcher_base") ? "witcher_base_img" : "vizima_base_img");
  if (map.layers) {
   if (map.layers.ground) {
    for (let y = 0; y < h; y++) {
     for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      const tileIdx = map.layers.ground[idx];
      const shouldRender = bgUrl ? (tileIdx && tileIdx > 0) : (tileIdx !== undefined && tileIdx >= 0);
      if (shouldRender) {
      const tileImg = this.add.image(x * 32, y * 32, tilesetKey, tileIdx).setOrigin(0).setDepth(1);
      this.mapTileLayers.push(tileImg);
      }
     }
    }
   }
   if (map.layers.decor) {
    for (let y = 0; y < h; y++) {
     for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      const decorIdx = map.layers.decor[idx];
      const shouldRender = bgUrl ? (decorIdx && decorIdx > 0) : (decorIdx !== undefined && decorIdx >= 0);
      if (shouldRender) {
      const decorImg = this.add.image(x * 32, y * 32, tilesetKey, decorIdx).setOrigin(0).setDepth(3);
      this.mapTileLayers.push(decorImg);
      }
     }
    }
   }
   if (map.layers.over) {
    for (let y = 0; y < h; y++) {
     for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      const overIdx = map.layers.over[idx];
      const shouldRender = bgUrl ? (overIdx && overIdx > 0) : (overIdx !== undefined && overIdx >= 0);
      if (shouldRender) {
      const overImg = this.add.image(x * 32, y * 32, tilesetKey, overIdx).setOrigin(0).setDepth(50000);
      this.mapTileLayers.push(overImg);
      }
     }
    }
   }
  }
  this.updateMapBounds(this.mapWidthPx || (w * 32), this.mapHeightPx || (h * 32));
  if (this.localPlayerSprite) {
   this.cameras.main.startFollow(this.localPlayerSprite, true, 0.1, 0.1);
   this.cameras.main.setFollowOffset(0, -35);
   this.cameras.main.setDeadzone(30, 24);
  }
  const isTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
  const isMobile = window.innerWidth <= 920 || window.innerHeight <= 500 || isTouch;
  const defaultZoom = isMobile ? 1.25 : 1.4;
  if (this.setGameZoom) {
   this.setGameZoom(defaultZoom, false);
  } else {
   this.cameras.main.setZoom(defaultZoom);
   this.currentZoom = defaultZoom;
  }
  if (this.eventMarks) {
   for (const m of this.eventMarks) {
    if (m && m.destroy) m.destroy();
   }
  }
  this.eventMarks = [];
  for (const ev of this.mapEvents) {
   if (!ev.isQuestGiver && !ev.showIndicator) continue;
   const rawX = ev.x > 100 ? ev.x : (ev.x * 32 + 16);
   const rawY = ev.y > 100 ? ev.y : (ev.y * 32 + 16 - 14);
   const ex = Math.round(rawX * mapScale);
   const ey = Math.round(rawY * mapScale);
   const mark = this.add.text(ex, ey, "!", {
    fontFamily: "Cinzel, serif",
    fontSize: "14px",
    fontStyle: "bold",
    color: "#f6e05e",
    stroke: "#000",
    strokeThickness: 3
   }).setOrigin(0.5).setDepth(22);
   this.eventMarks.push(mark);
   this.tweens.add({
    targets: mark,
    y: ey - 5,
    duration: 700,
    yoyo: true,
    repeat: -1
   });
  }
  await parallaxPromise;
  this.setupWindowGlows(isVizima);
  this.setupNpcs(map);
  this._isLoadingMapAssets = false;
  if (this._pendingWorldData) {
   const pending = this._pendingWorldData;
   this._pendingWorldData = null;
   this.handleWorldUpdate(pending);
  }
 }
 setupNpcs(map) {
  if (!this.npcSprites) {
   this.npcSprites = new Map();
  } else {
   for (const [id, npc] of this.npcSprites.entries()) {
    if (npc.sprite) npc.sprite.destroy();
    if (npc.shadow) npc.shadow.destroy();
    if (npc.nameTag) npc.nameTag.destroy();
    if (npc.titleTag) npc.titleTag.destroy();
    if (npc.icon) npc.icon.destroy();
   }
   this.npcSprites.clear();
  }
  const mapSpawns = map.spawns || map.data?.spawns || [];
  const npcSpawns = mapSpawns.filter(sp => sp.type === "npc" || sp.npcId);
  const mapScale = Number(map.map_scale || map.mapScale || map.data?.map_scale) || 1.0;
  for (const n of npcSpawns) {
   const rawX = n.tileX !== undefined ? (n.tileX * 32 + 16) : (n.x > 100 ? n.x : (n.x * 32 + 16));
   const rawY = n.tileY !== undefined ? (n.tileY * 32 + 16) : (n.y > 100 ? n.y : (n.y * 32 + 16));
   const nx = Math.round(rawX * mapScale);
   const ny = Math.round(rawY * mapScale);
   const spriteKey = n.sprite || n.npcId || "gaunter";
   const npcScale = this.getNormalizedHumanScale(spriteKey);
   const depth = 100 + Math.floor(ny);
   if (window.enableHeroMipmap) window.enableHeroMipmap(spriteKey);
   const npcTexReady = this.isSlicedSpriteReady(spriteKey);
   const spr = this.add.sprite(nx, ny, npcTexReady ? spriteKey : "__placeholder_sprite", 0).setOrigin(0.5, 0.96).setScale(npcScale).setDepth(depth).setAlpha(1).setVisible(true);
   if (npcTexReady) {
    const neutralFrame = this.getNeutralFrame(spriteKey, n.facing || "down");
    spr.setFrame(neutralFrame);
    spr.setInteractive({ useHandCursor: true });
   } else {
    spr.setInteractive(new Phaser.Geom.Rectangle(-24, -56, 48, 60), Phaser.Geom.Rectangle.Contains);
    if (spr.input) spr.input.cursor = "pointer";
   }
   const initH = npcTexReady ? spr.displayHeight : 48;
   const initW = npcTexReady ? spr.displayWidth : 34;
   const shadowW = Math.round(Math.max(22, initW * 0.48));
   const shadowH = Math.round(Math.max(8, shadowW * 0.34));
   const shadow = this.add.ellipse(nx, ny, shadowW, shadowH, 0x000000, 0.35).setDepth(depth - 1);
   const nameTag = this.add.text(nx, ny - initH - 16, n.name || "NPC", {
    fontFamily: '"Cinzel", "MedievalSharp", Georgia, serif',
    fontSize: "11px",
    fontStyle: "bold",
    color: "#ffffff",
    stroke: "#000000",
    strokeThickness: 3,
    resolution: 3
   }).setOrigin(0.5).setDepth(depth + 1);
   let titleTag = null;
   if (n.title) {
    titleTag = this.add.text(nx, ny - initH - 4, `« ${n.title} »`, {
     fontFamily: '"Cinzel", "MedievalSharp", Georgia, serif',
     fontSize: "9px",
     fontStyle: "italic",
     color: "#ecc94b",
     stroke: "#000000",
     strokeThickness: 2,
     resolution: 3
    }).setOrigin(0.5).setDepth(depth + 1);
   }
   const icon = this.add.text(nx, ny - initH - (n.title ? 28 : 26), "💬", {
    fontSize: "14px"
   }).setOrigin(0.5).setDepth(depth + 2);
   const iconTween = this.tweens.add({
    targets: icon,
    y: icon.y - 4,
    duration: 800,
    yoyo: true,
    repeat: -1,
    ease: "Sine.easeInOut"
   });
   const openDialog = () => {
    if (this._hasOpenHtmlModal()) return;
    if (npcEntry.localHidden) return;
    const nowClick = Date.now();
    if (nowClick - (this._lastNpcClickMs || 0) < 220) return;
    this._lastNpcClickMs = nowClick;
    this.openNpcConversation(n);
   };
   spr.on("pointerdown", openDialog);
   nameTag.setInteractive({ useHandCursor: true }).on("pointerdown", openDialog);
   icon.setInteractive({ useHandCursor: true }).on("pointerdown", openDialog);
   if (!npcTexReady) {
    const meta = window.SPRITES_MANIFEST?.[spriteKey];
    if (meta && meta.url && this.load) {
     const fw = meta.frameWidth || (meta.cols === 3 ? 48 : 32);
     const fh = meta.frameHeight || 48;
     this.load.spritesheet(spriteKey, `${meta.url}?v=20261206`, { frameWidth: fw, frameHeight: fh });
     this.load.once(`filecomplete-spritesheet-${spriteKey}`, () => {
      if (!spr || !spr.active || !spr.scene) return;
      const nf = this.getNeutralFrame(spriteKey, n.facing || "down");
      spr.setTexture(spriteKey, nf);
      spr.setScale(this.getNormalizedHumanScale(spriteKey));
      spr.setOrigin(0.5, 0.96);
      spr.setVisible(true);
      spr.removeInteractive();
      spr.setInteractive({ useHandCursor: true });
      const hNow = spr.displayHeight || 48;
      if (nameTag?.active) nameTag.setY(ny - hNow - 16);
      if (titleTag?.active) titleTag.setY(ny - hNow - 4);
      if (icon?.active) icon.setY(ny - hNow - (n.title ? 28 : 26));
     });
     this.load.start();
    }
   }
   const npcId = n.id || n.npcId;
   const npcEntry = {
    sprite: spr,
    shadow: shadow,
    nameTag: nameTag,
    titleTag: titleTag,
    icon: icon,
    iconTween: iconTween,
    openDialog: openDialog,
    localHidden: false,
    data: n
   };
   this.npcSprites.set(npcId, npcEntry);
  }
  this.updateNpcQuestIndicators(this.npcQuestIndicators || {});
  this.socket?.emit("quest_sync");
 }
 setNpcLocalHidden(npcKeyOrId, hidden) {
  if (!this.npcSprites) return;
  const keyLower = String(npcKeyOrId || "").toLowerCase();
  for (const [id, npc] of this.npcSprites.entries()) {
   const sprKey = String(npc.data?.sprite || npc.data?.npcId || id || "").toLowerCase();
   if (String(id).toLowerCase() === keyLower || sprKey === keyLower) {
    npc.localHidden = Boolean(hidden);
    if (npc.sprite) {
     npc.sprite.setVisible(!hidden);
     if (hidden) npc.sprite.disableInteractive();
     else npc.sprite.setInteractive({ useHandCursor: true });
    }
    if (npc.shadow) npc.shadow.setVisible(!hidden);
    if (npc.nameTag) npc.nameTag.setVisible(!hidden);
    if (npc.titleTag) npc.titleTag.setVisible(!hidden);
    if (npc.icon) npc.icon.setVisible(!hidden);
   }
  }
 }
 updateNpcQuestIndicators(indicators = {}) {
  if (!this.npcSprites) return;
  for (const [id, npc] of this.npcSprites.entries()) {
   const icon = npc.icon;
   const spr = npc.sprite;
   if (!icon || !spr) continue;
   const npcKey = String(npc.data?.id || npc.data?.npcId || id || "").toLowerCase();
   const sprKey = String(npc.data?.sprite || npcKey).toLowerCase();
   const state = indicators[npcKey] || indicators[sprKey] || "none";
   const baseOffset = npc.data?.title ? 30 : 28;
   if (state === "turn_in") {
    icon.setText("?").setStyle({
     fontFamily: '"Cinzel", "MedievalSharp", Georgia, serif',
     fontSize: "24px",
     fontStyle: "bold",
     color: "#ffd700",
     stroke: "#000000",
     strokeThickness: 5,
     resolution: 3
    });
   } else if (state === "available") {
    icon.setText("!").setStyle({
     fontFamily: '"Cinzel", "MedievalSharp", Georgia, serif',
     fontSize: "24px",
     fontStyle: "bold",
     color: "#ffd700",
     stroke: "#000000",
     strokeThickness: 5,
     resolution: 3
    });
   } else {
    icon.setText("💬").setStyle({
     fontSize: "14px",
     fontStyle: "normal",
     color: "#ffffff",
     stroke: "#000000",
     strokeThickness: 0
    });
   }
   icon.setY(spr.y - spr.displayHeight - baseOffset);
   if (npc.iconTween) {
    npc.iconTween.stop();
   }
   npc.iconTween = this.tweens.add({
    targets: icon,
    y: icon.y - 5,
    duration: 750,
    yoyo: true,
    repeat: -1,
    ease: "Sine.easeInOut"
   });
  }
 }
 playBgm(bgmUrl) {
  if (!bgmUrl) {
   this.stopBgm();
   return;
  }
  let resolvedUrl = bgmUrl;
  if (!resolvedUrl.startsWith("http") && !resolvedUrl.startsWith("/")) {
   resolvedUrl = "/assets/audio/bgm/" + resolvedUrl;
  }
  if (this.currentBgmUrl === resolvedUrl && this.currentBgmAudio && !this.currentBgmAudio.paused) {
   return;
  }
  this.stopBgm();
  this.currentBgmUrl = resolvedUrl;
  try {
   const audio = new Audio(resolvedUrl);
   audio.loop = true;
   const savedVol = localStorage.getItem("witcher_bgm_volume");
   audio.volume = savedVol !== null ? parseFloat(savedVol) : 0.45;
   if (localStorage.getItem("witcher_bgm_muted") === "true") {
    audio.muted = true;
   }
   this.currentBgmAudio = audio;
   const playPromise = audio.play();
   if (playPromise !== undefined) {
    playPromise.catch((err) => {
     const onUserGesture = () => {
      if (this.currentBgmAudio && this.currentBgmAudio.paused) {
      this.currentBgmAudio.play().catch(() => {});
      }
      window.removeEventListener("pointerdown", onUserGesture);
      window.removeEventListener("keydown", onUserGesture);
     };
     window.addEventListener("pointerdown", onUserGesture, { once: true });
     window.addEventListener("keydown", onUserGesture, { once: true });
    });
   }
   window.witcherBgm = {
    audio: this.currentBgmAudio,
    toggleMute: () => {
     if (!this.currentBgmAudio) return false;
     this.currentBgmAudio.muted = !this.currentBgmAudio.muted;
     localStorage.setItem("witcher_bgm_muted", this.currentBgmAudio.muted ? "true" : "false");
     return this.currentBgmAudio.muted;
    },
    setVolume: (v) => {
     const vol = Math.max(0, Math.min(1, parseFloat(v)));
     if (this.currentBgmAudio) this.currentBgmAudio.volume = vol;
     localStorage.setItem("witcher_bgm_volume", String(vol));
    },
    isMuted: () => this.currentBgmAudio ? this.currentBgmAudio.muted : (localStorage.getItem("witcher_bgm_muted") === "true")
   };
  } catch (err) {
   console.warn("[BGM] Erro ao iniciar música ambiente:", err);
  }
 }
 stopBgm() {
  if (this.currentBgmAudio) {
   try {
    this.currentBgmAudio.pause();
    this.currentBgmAudio.currentTime = 0;
   } catch (e) {}
   this.currentBgmAudio = null;
  }
  this.currentBgmUrl = null;
 }
 async openNpcConversation(npcData) {
  let dialogueData = null;
  let fullNpc = null;
  const npcId = npcData.npcId || npcData.id;
  if (String(npcId || "").toLowerCase() === "vivaldi") {
   document.getElementById("modal-npc-dialog")?.classList.add("hidden");
   window.dispatchEvent(new CustomEvent("open_market_dialog"));
   return;
  }
  try {
   const res = await fetch(`/api/npcs/${encodeURIComponent(npcId)}`);
   if (res.ok) {
    fullNpc = await res.json();
    dialogueData = typeof fullNpc.dialogue_data === "string" ? JSON.parse(fullNpc.dialogue_data) : fullNpc.dialogue_data;
   } else {
    window.uiManager?.showGameToast?.(`⚠️ Erro ao carregar NPC (${npcId}): HTTP ${res.status}`, "warning");
   }
  } catch (err) {
   dialogueData = null;
   window.uiManager?.showGameToast?.(`⚠️ Falha de conexão ao falar com ${npcData.name || npcId}: ${err?.message || "sem resposta"}`, "error");
  }
  let shopItems = [];
  try {
   const rawShop = fullNpc?.shop_items ?? npcData.shopItems ?? "[]";
   shopItems = typeof rawShop === "string" ? JSON.parse(rawShop) : (Array.isArray(rawShop) ? rawShop : []);
  } catch { shopItems = []; }
  const defaultAvatar = fullNpc?.avatar_url || npcData.avatar_url || `/sprites_padronizados/${npcData.sprite || npcId || "gaunter"}.png`;
  const pages = (dialogueData && Array.isArray(dialogueData.pages) && dialogueData.pages.length > 0)
   ? dialogueData.pages
   : [{
     id: "page_intro",
     speaker: npcData.name || "Habitante",
     title: npcData.title || "",
     text: `Saudações, bruxo. Em que posso ajudar?`,
     avatar: defaultAvatar,
     options: [{ text: "Até logo.", action: "close" }]
    }];
  const uiMgr = window.uiManager;
  if (this.socket) {
   await new Promise((resolve) => {
    let done = false;
    const finish = () => { if (!done) { done = true; resolve(); } };
    const t = setTimeout(finish, 350);
    this.socket.once("quest_sync_data", () => {
     clearTimeout(t);
     setTimeout(finish, 15);
    });
    this.socket.emit("quest_sync");
   });
  }
  const showPage = (pageId) => {
   const page = pages.find((p) => p.id === pageId) || pages[0];
   const playerLvl = Math.max(
    Number(this.localPlayer?.level || 1),
    Number(uiMgr?.localPlayerState?.level || 1)
   );
   if (this.localPlayer) this.localPlayer.level = playerLvl;
   const progMap = uiMgr?.characterQuestProgress || {};
   const isQuestOptionVisible = (opt) => {
    if (!opt || !opt.questId) return true;
    const cq = progMap[opt.questId];
    if (cq?.status === "completed") return false;
    if (cq?.status === "active") return true;
    if (opt.minLevel && playerLvl < Number(opt.minLevel)) return false;
    return true;
   };
   const isQuestBranchVisible = (targetId, visited = new Set()) => {
    if (!targetId || visited.has(targetId)) return true;
    visited.add(targetId);
    const targetPage = pages.find((p) => p.id === targetId);
    if (!targetPage || !Array.isArray(targetPage.options)) return true;
    const directQuests = targetPage.options.filter(
     (o) => (o.action === "accept_quest" || o.action === "quest") && o.questId
    );
    if (directQuests.length > 0) {
     return directQuests.some((o) => isQuestOptionVisible(o));
    }
    const subLinks = targetPage.options.filter(
     (o) => (o.action === "goto_page" || o.action === "page") && (o.target || o.targetPage) && !/^voltar$/i.test(String(o.text || "").trim())
    );
    if (subLinks.length > 0) {
     const isQuestContainer = subLinks.every((o) => {
      const subP = pages.find((p) => p.id === (o.target || o.targetPage));
      return subP && (subP.options || []).some((so) => (so.action === "accept_quest" || so.action === "quest") && so.questId);
     });
     if (isQuestContainer) {
      return subLinks.some((o) => isQuestBranchVisible(o.target || o.targetPage, new Set(visited)));
     }
    }
    return true;
   };
   const resolvedOptions = (page.options || [])
    .filter((opt) => {
     if ((opt.action === "accept_quest" || opt.action === "quest") && opt.questId) {
      return isQuestOptionVisible(opt);
     }
     const dest = opt.target || opt.targetPage;
     if ((opt.action === "goto_page" || opt.action === "page") && dest && !/^voltar$/i.test(String(opt.text || "").trim())) {
      return isQuestBranchVisible(dest);
     }
     return true;
    })
    .map((opt) => {
     const copy = { ...opt };
     if ((copy.action === "accept_quest" || copy.action === "quest") && copy.questId) {
      const cq = progMap[copy.questId];
      if (cq?.status === "active") {
      const p = Number(cq.progress || 0);
      const t = Math.max(1, Number(cq.target_count || 1));
      if (p >= t) {
      copy.text = `🎁 [ENTREGAR] ${copy.text || copy.label || "Resgatar Recompensa"} (${p}/${t})`;
      copy._questState = "ready";
      } else {
      copy.text = `⚔️ [Em Progresso ${p}/${t}] ${copy.text || copy.label || "Missão"}`;
      copy._questState = "in_progress";
      }
      }
     }
     return copy;
    });
   if (page.id === "page_intro" || !page.id) {
    const normN = (v) => String(v || "").trim().replace(/^npc_/i, "").toLowerCase();
    const curNpcNorm = normN(npcId);
    const readyQuestsForNpc = Object.entries(progMap).filter(([qid, cq]) => {
     if (!cq || cq.status !== "active") return false;
     if (Number(cq.progress || 0) < Math.max(1, Number(cq.target_count || 1))) return false;
     let qNpc = normN(cq.npc_id);
     if (!qNpc && qid.startsWith("q_vesemir_")) qNpc = "vesemir";
     if (!qNpc && qid.startsWith("q_arminho_")) qNpc = "arminho";
     if (!qNpc && qid.startsWith("q_roche_")) qNpc = "vernonroche";
     if (!qNpc && qid.startsWith("q_ves_")) qNpc = "ves";
     if (!qNpc && qid === "q_barao_world_boss") qNpc = "baraosangrento";
     if (!qNpc && qid === "q_avallach_wild_hunt") qNpc = "avalach";
     return qNpc && qNpc === curNpcNorm;
    });
    for (const [qid, cq] of readyQuestsForNpc) {
     if (!resolvedOptions.some((o) => o.action === "turn_in_quest" && o.questId === qid)) {
      resolvedOptions.unshift({
      text: `🎁 [ENTREGAR] ${cq.title || qid} (${cq.progress}/${cq.target_count})`,
      action: "turn_in_quest",
      questId: qid
      });
     }
    }
   }
   if (String(npcId || "").toLowerCase() === "gaunter" && (page.id === "page_intro" || !page.id)) {
    if (!resolvedOptions.some((o) => o.action === "gaunter_dynamic_quest")) {
     resolvedOptions.unshift({
      text: "🎲 Me dê uma missão nova (Pactos de O'Dimm)",
      action: "gaunter_dynamic_quest"
     });
    }
   }
   if (String(npcId || "").toLowerCase() === "arminho" && (page.id === "page_intro" || !page.id)) {
    if (!resolvedOptions.some((o) => o.action === "open_arminho_lab")) {
     resolvedOptions.unshift({
      text: "🧪 Laboratório Alquímico",
      action: "open_arminho_lab"
     });
    }
   }
   window.dispatchEvent(new CustomEvent("show_npc_dialog", {
    detail: {
     speaker: page.speaker || npcData.name,
     title: page.title || npcData.title,
     text: page.text,
     avatar: page.avatar || defaultAvatar,
     options: resolvedOptions,
     onSelectOption: (opt) => {
      const act = opt.action || "close";
      const destPage = opt.target || opt.targetPage;
      if ((act === "goto_page" || act === "page") && destPage) {
      showPage(destPage);
      } else if (act === "open_shop" || act === "shop" || act === "open_npc_shop") {
      document.getElementById("modal-npc-dialog")?.classList.add("hidden");
      window.dispatchEvent(new CustomEvent("open_npc_shop_dialog", {
      detail: {
      npcId,
      npcName: npcData.name || fullNpc?.name || "Mercador",
      shopItems,
      initialTab: opt.shopTab || "buy"
      }
      }));
      } else if (act === "open_hattori_forge") {
      document.getElementById("modal-npc-dialog")?.classList.add("hidden");
      window.uiManager?.openHattoriModal?.();
      } else if (act === "open_arminho_lab") {
      document.getElementById("modal-npc-dialog")?.classList.add("hidden");
      window.uiManager?.openArminhoLabModal?.();
      } else if (act === "open_market") {
      document.getElementById("modal-npc-dialog")?.classList.add("hidden");
      window.dispatchEvent(new CustomEvent("open_market_dialog"));
      } else if ((act === "accept_quest" || act === "quest") && opt.questId) {
      if (opt._questState === "ready") {
      if (this._turnInLockUntil && Date.now() < this._turnInLockUntil) return;
      this._turnInLockUntil = Date.now() + 1800;
      this.socket?.once("quest_completed", () => {
      this._turnInLockUntil = 0;
      this.socket?.emit("quest_sync");
      showPage("page_intro");
      });
      this.socket?.emit("quest_turn_in", { questId: opt.questId, npcId });
      } else if (opt._questState === "completed") {
      window.dispatchEvent(new CustomEvent("show_npc_dialog", {
      detail: {
      speaker: npcData.name,
      title: npcData.title,
      text: "Você já concluiu este contrato e recebeu sua recompensa!",
      avatar: defaultAvatar,
      options: [{ text: "Voltar", action: "goto_page", target: page.id }],
      onSelectOption: () => showPage(page.id)
      }
      }));
      } else if (opt._questState === "in_progress") {
      window.dispatchEvent(new CustomEvent("show_npc_dialog", {
      detail: {
      speaker: npcData.name,
      title: npcData.title,
      text: "O alvo ainda não foi derrotado! Cumpra o contrato e volte até mim para validar a conclusão.",
      avatar: defaultAvatar,
      options: [{ text: "Entendido.", action: "goto_page", target: page.id }],
      onSelectOption: () => showPage(page.id)
      }
      }));
      } else if (opt._levelBlocked) {
      const rangeLabel = opt._maxLevel < 99 ? `níveis ${opt._minLevel} a ${opt._maxLevel}` : `nível ${opt._minLevel}+`;
      window.dispatchEvent(new CustomEvent("show_npc_dialog", {
      detail: {
      speaker: npcData.name,
      title: npcData.title,
      text: `Este contrato exige ${rangeLabel}. Seu herói ativo está no nível ${playerLvl}.`,
      avatar: defaultAvatar,
      options: [{ text: "Voltar", action: "goto_page", target: page.id }],
      onSelectOption: () => showPage(page.id)
      }
      }));
      } else {
      this.socket?.once("quest_accepted", () => {
      if (destPage) showPage(destPage);
      else showPage("page_intro");
      });
      this.socket?.emit("quest_accept", { questId: opt.questId });
      }
      } else if (act === "turn_in_quest" && opt.questId) {
      if (this._turnInLockUntil && Date.now() < this._turnInLockUntil) return;
      this._turnInLockUntil = Date.now() + 1800;
      this.socket?.once("quest_completed", () => {
      this._turnInLockUntil = 0;
      this.socket?.emit("quest_sync");
      });
      this.socket?.emit("quest_turn_in", { questId: opt.questId, npcId });
      } else if (act === "portal_hub") {
      this.socket?.once("avallach_portal_list_data", ({ portals = [] } = {}) => {
      const portalOpts = portals.map((pt) => ({
      text: `🌀 Viajar para ${pt.name} (${pt.questTitle})`,
      action: "teleport",
      mapId: pt.mapId
      }));
      portalOpts.push({ text: "Voltar", action: "goto_page", target: "page_intro" });
      window.dispatchEvent(new CustomEvent("show_npc_dialog", {
      detail: {
      speaker: npcData.name,
      title: npcData.title,
      text: portals.length > 0
      ? "Estes são os portais ressoando com suas missões ativas e regiões desbloqueadas. Para onde devo canalizar o portal?"
      : "Nenhum portal regional está sintonizado ...",
      avatar: defaultAvatar,
      options: portalOpts,
      onSelectOption: (pOpt) => {
      if (pOpt.action === "teleport" && pOpt.mapId) {
      if (window.WitcherLoading) {
      window.WitcherLoading.show({
      title: `Viajando para ${pOpt.name || pOpt.mapId}...`,
      subtitle: "Atravessando o portal de Avallac'h..."
      });
      }
      this.socket?.emit("fast_travel_to_map", { targetMapId: pOpt.mapId });
      } else if (pOpt.action === "goto_page") {
      showPage(pOpt.target || "page_intro");
      }
      }
      }
      }));
      });
      this.socket?.emit("avallach_portal_list");
      } else if (act === "wild_hunt_boss") {
      this.socket?.once("avallach_wild_hunt_result", (res) => {
      if (res && !res.ok) {
      window.dispatchEvent(new CustomEvent("show_npc_dialog", {
      detail: {
      speaker: npcData.name,
      title: npcData.title,
      text: res.message || "Você ainda não cumpre os requisitos para enfrentar Nithral em Undvik.",
      avatar: defaultAvatar,
      options: [{ text: "Entendido. Voltarei quando estiver pronto.", action: "goto_page", target: "page_intro" }],
      onSelectOption: () => showPage("page_intro")
      }
      }));
      }
      });
      this.socket?.emit("avallach_wild_hunt_boss");
      } else if (act === "loan_request") {
      const loanText = opt.loanEnabled
      ? `Posso liberar um empréstimo de até ${opt.loanMaxAmount || 500} Coroas com juros anões moderados.`
      : "Ha! Empréstimo sem garantias reais, brux...";
      window.dispatchEvent(new CustomEvent("show_npc_dialog", {
      detail: {
      speaker: npcData.name,
      title: npcData.title,
      text: loanText,
      avatar: defaultAvatar,
      options: [{ text: "Entendido, Vimme.", action: "goto_page", target: "page_intro" }],
      onSelectOption: () => showPage("page_intro")
      }
      }));
      } else if (act === "teleport" && opt.mapId) {
      if (window.WitcherLoading) {
      window.WitcherLoading.show({
      title: "Viajando...",
      subtitle: "Atravessando o portal..."
      });
      }
      this.socket?.emit("fast_travel_to_map", { targetMapId: opt.mapId });
      } else if (act === "roche_daily") {
      this.socket?.once("roche_daily_result", (res) => {
      const opts = res.canTurnIn
      ? [
      { text: "🎁 Receber Recompensa", action: "turn_in_quest", questId: res.questId },
      { text: "Voltar", action: "goto_page", target: "page_intro" }
      ]
      : [{ text: "Entendido, Comandante.", action: "goto_page", target: "page_intro" }];
      window.dispatchEvent(new CustomEvent("show_npc_dialog", {
      detail: {
      speaker: npcData.name,
      title: npcData.title,
      text: res.text,
      avatar: defaultAvatar,
      options: opts,
      onSelectOption: (o) => o.action === "turn_in_quest"
      ? this.socket?.emit("quest_turn_in", { questId: o.questId, npcId })
      : showPage("page_intro")
      }
      }));
      });
      this.socket?.emit("roche_daily_interact");
      } else if (act === "ves_daily") {
      this.socket?.once("ves_daily_result", (res) => {
      const opts = res.canTurnIn
      ? [
      { text: "🎁 Receber Recompensa", action: "turn_in_quest", questId: res.questId },
      { text: "Voltar", action: "goto_page", target: "page_intro" }
      ]
      : [{ text: "Certo, Ves.", action: "goto_page", target: "page_intro" }];
      window.dispatchEvent(new CustomEvent("show_npc_dialog", {
      detail: {
      speaker: npcData.name,
      title: npcData.title,
      text: res.text,
      avatar: defaultAvatar,
      options: opts,
      onSelectOption: (o) => o.action === "turn_in_quest"
      ? this.socket?.emit("quest_turn_in", { questId: o.questId, npcId })
      : showPage("page_intro")
      }
      }));
      });
      this.socket?.emit("ves_daily_interact");
      } else if (act === "ves_coliseum") {
      window.dispatchEvent(new CustomEvent("show_npc_dialog", {
      detail: {
      speaker: npcData.name,
      title: npcData.title,
      text: "O Coliseu (PvP) ainda está sendo preparado pelos armeiros de Redânia. Em breve os duelos estarão liberados!",
      avatar: defaultAvatar,
      options: [{ text: "Voltar", action: "goto_page", target: "page_intro" }],
      onSelectOption: () => showPage("page_intro")
      }
      }));
      } else if (act === "gaunter_dynamic_quest") {
      const openGaunterQuestModal = (q) => {
      if (!q) {
      window.dispatchEvent(new CustomEvent("show_npc_dialog", {
      detail: {
      speaker: npcData.name,
      title: npcData.title,
      text: "Ah... procura um novo entretenimento? Po...",
      avatar: defaultAvatar,
      options: [
      { text: "🎲 Me dê uma missão nova", action: "req_new" },
      { text: "Voltar", action: "back" }
      ],
      onSelectOption: (o) => {
      if (o.action === "req_new") {
      this.socket?.once("gaunter_quest_result", (res) => openGaunterQuestModal(res?.quest || null));
      this.socket?.emit("gaunter_request_quest");
      } else {
      showPage("page_intro");
      }
      }
      }
      }));
      return;
      }
      const progStr = q.kind === "escort_sheep" ? `${q.progress}s / ${q.targetCount}s` : `${q.progress} / ${q.targetCount}`;
      const statusBadge = q.completed ? "✅ PRONTA PARA ENTREGA" : `Em andamento (${progStr})`;
      const opts = [];
      if (q.completed || q.kind === "boss_drop") {
      opts.push({ text: "🎁 Entregar Missão ao Gaunter", action: "turn_in" });
      }
      opts.push({ text: "❌ Abandonar Missão", action: "abandon" });
      opts.push({ text: "Voltar", action: "back" });
      window.dispatchEvent(new CustomEvent("show_npc_dialog", {
      detail: {
      speaker: npcData.name,
      title: npcData.title,
      text: `📜 ${q.title}\n${q.description}\n\n🗺️ Mapa: ${q.mapName} • ${statusBadge}\n💰 Recompensa: ${q.rewardGold} Coroas + ${q.rewardExp} EXP (+15% chance de artefato de O'Dimm)`,
      avatar: defaultAvatar,
      options: opts,
      onSelectOption: (o) => {
      if (o.action === "turn_in") {
      this.socket?.once("gaunter_quest_result", (res) => {
      if (res?.ok) showPage("page_intro");
      else openGaunterQuestModal(res?.quest || q);
      });
      this.socket?.emit("gaunter_turn_in");
      } else if (o.action === "abandon") {
      this.socket?.once("gaunter_quest_result", () => openGaunterQuestModal(null));
      this.socket?.emit("gaunter_abandon_quest");
      } else {
      showPage("page_intro");
      }
      }
      }
      }));
      };
      this.socket?.once("gaunter_quest_status_result", (res) => openGaunterQuestModal(res?.quest || null));
      this.socket?.emit("gaunter_quest_status");
      } else if (act === "gaunter_meta") {
      this.socket?.once("gaunter_meta_result", (res) => {
      window.dispatchEvent(new CustomEvent("show_npc_dialog", {
      detail: {
      speaker: npcData.name,
      title: npcData.title,
      text: res.text,
      avatar: defaultAvatar,
      options: [{ text: "Perturbador...", action: "goto_page", target: "page_intro" }],
      onSelectOption: () => showPage("page_intro")
      }
      }));
      });
      this.socket?.emit("gaunter_meta_inspect");
      } else if (act === "gaunter_wish") {
      let wishHandled = false;
      const openWishMenu = ({ usedToday = false, activePact = null } = {}) => {
      if (wishHandled) return;
      wishHandled = true;
      const pactLine = activePact ? `\n\n⏳ Pacto ativo: ${activePact}` : "";
      if (usedToday) {
      return window.dispatchEvent(new CustomEvent("show_npc_dialog", {
      detail: {
      speaker: npcData.name,
      title: npcData.title,
      text: `Ah, meu amigo apressado... Você já assinou seu pacto hoje! Volte após 00:01 BRT se quiser tentar a sorte novamente.${pactLine}`,
      avatar: defaultAvatar,
      options: [{ text: "Voltar", action: "goto_page", target: "page_intro" }],
      onSelectOption: () => showPage("page_intro")
      }
      }));
      }
      const wishOpts = [
      { text: "⚔️ Quero muito poder!", wish: "power" },
      { text: "💰 Preciso de muito dinheiro!", wish: "money" },
      { text: "👻 Quero ser imortal!", wish: "immortal" },
      { text: "⭐ Quero subir de nível!", wish: "level" },
      { text: "Pensar melhor...", wish: null }
      ];
      window.dispatchEvent(new CustomEvent("show_npc_dialog", {
      detail: {
      speaker: npcData.name,
      title: "Senhor Espelho",
      text: `Hehehe! Adoro quando um mortal pede um desejo! Escolha com sabedoria — cada palavra tem o seu preço exato:${pactLine}`,
      avatar: defaultAvatar,
      options: wishOpts,
      onSelectOption: (wOpt) => {
      if (!wOpt.wish) return showPage("page_intro");
      this.socket?.once("gaunter_wish_result", (res) => {
      this.cameras.main.shake(320, 0.01);
      this.cameras.main.flash(450, 210, 40, 40);
      if (this.localPlayerSprite) {
      this.showFloatingText(this.localPlayerSprite.x, this.localPlayerSprite.y - 60, "DESEJO REALIZADO...", "#ffd700", true);
      }
      window.dispatchEvent(new CustomEvent("show_npc_dialog", {
      detail: {
      speaker: npcData.name,
      title: "Pacto Selado",
      text: res?.text || "Desejo realizado...",
      avatar: defaultAvatar,
      options: [{ text: "O que você fez?!", action: "close" }],
      onSelectOption: () => document.getElementById("modal-npc-dialog")?.classList.add("hidden")
      }
      }));
      });
      this.socket?.emit("gaunter_wish_choose", { wish: wOpt.wish });
      }
      }
      }));
      };
      const wishTimeout = setTimeout(() => openWishMenu({ usedToday: false }), 1500);
      this.socket?.once("gaunter_wish_status_result", (res) => {
      clearTimeout(wishTimeout);
      openWishMenu(res || {});
      });
      this.socket?.emit("gaunter_wish_status");
      } else if (act === "gaunter_riddle") {
      const askNextRiddle = () => {
      this.socket?.once("gaunter_riddle_data", (rd) => {
      if (rd.blocked) {
      window.dispatchEvent(new CustomEvent("show_npc_dialog", {
      detail: {
      speaker: npcData.name,
      title: npcData.title,
      text: rd.message,
      avatar: defaultAvatar,
      options: [{ text: "Voltar", action: "goto_page", target: "page_intro" }],
      onSelectOption: () => showPage("page_intro")
      }
      }));
      return;
      }
      const rOpts = (rd.options || []).map((oText, idx) => ({
      text: oText,
      optionIndex: idx
      }));
      rOpts.push({ text: "Desistir por agora", optionIndex: -1 });
      window.dispatchEvent(new CustomEvent("show_npc_dialog", {
      detail: {
      speaker: npcData.name,
      title: `Enigma ${Number(rd.index || 0) + 1}/${rd.total || 30}`,
      text: rd.question,
      avatar: defaultAvatar,
      options: rOpts,
      onSelectOption: (picked) => {
      if (picked.optionIndex < 0) return showPage("page_intro");
      this.socket?.once("gaunter_riddle_answer_result", (ansRes) => {
      window.dispatchEvent(new CustomEvent("show_npc_dialog", {
      detail: {
      speaker: npcData.name,
      title: npcData.title,
      text: ansRes.message,
      avatar: defaultAvatar,
      options: ansRes.ok
      ? [
      { text: "Próximo enigma!", goNext: true },
      { text: "Voltar", goNext: false }
      ]
      : [{ text: "Entendido...", goNext: false }],
      onSelectOption: (nOpt) => nOpt.goNext ? askNextRiddle() : showPage("page_intro")
      }
      }));
      });
      this.socket?.emit("gaunter_riddle_answer", { optionIndex: picked.optionIndex });
      }
      }
      }));
      });
      this.socket?.emit("gaunter_riddle_get");
      };
      askNextRiddle();
      } else if (act === "gaunter_cards") {
      this.socket?.once("gaunter_cards_data", ({ cards = [] } = {}) => {
      const cOpts = cards.map((c) => ({
      text: `🃏 Trocar 50x ${c.name} (possui ${c.quantity})`,
      inventoryId: c.id
      }));
      cOpts.push({ text: "Voltar", inventoryId: null });
      window.dispatchEvent(new CustomEvent("show_npc_dialog", {
      detail: {
      speaker: npcData.name,
      title: "Troca de Cartas de Gwent",
      text: cards.length > 0
      ? "Vejo que reuniu pelo menos 100 cópias. Entregue-me 50 delas e eu liberarei o herói correspondente:"
      : "Você precisa ter pelo menos 100 cópias de uma mesma Carta de Gwent no inventário para trocar 50 pelo herói.",
      avatar: defaultAvatar,
      options: cOpts,
      onSelectOption: (cOpt) => {
      if (cOpt.inventoryId) {
      this.socket?.once("gaunter_cards_trade_result", (res) => {
      window.dispatchEvent(new CustomEvent("show_npc_dialog", {
      detail: {
      speaker: npcData.name,
      title: npcData.title,
      text: res.text,
      avatar: defaultAvatar,
      options: [{ text: "Voltar", action: "goto_page", target: "page_intro" }],
      onSelectOption: () => showPage("page_intro")
      }
      }));
      });
      this.socket?.emit("gaunter_cards_trade", { inventoryId: cOpt.inventoryId });
      } else showPage("page_intro");
      }
      }
      }));
      });
      this.socket?.emit("gaunter_cards_list");
      } else if (act === "barao_duel") {
      this.socket?.once("barao_duel_preview_result", (prev) => {
      if (!prev?.ok) {
      return window.dispatchEvent(new CustomEvent("show_npc_dialog", {
      detail: {
      speaker: npcData.name,
      title: npcData.title,
      text: prev?.text || "Duelo indisponível no momento.",
      avatar: defaultAvatar,
      options: [{ text: "Entendido.", action: "goto_page", target: "page_intro" }],
      onSelectOption: () => showPage("page_intro")
      }
      }));
      }
      window.dispatchEvent(new CustomEvent("show_npc_dialog", {
      detail: {
      speaker: npcData.name,
      title: `Aposta: 🪙 ${prev.bet} Coroas`,
      text: prev.text,
      avatar: defaultAvatar,
      options: [
      { text: `🥊 Confirmar Duelo (Vale ${prev.bet} Coroas!)`, confirm: true },
      { text: "Recusar por agora", confirm: false }
      ],
      onSelectOption: (choice) => {
      if (!choice.confirm) return showPage("page_intro");
      this.socket?.once("barao_duel_result", (res) => {
      if (res?.ok) this.setNpcLocalHidden("baraosangrento", true);
      window.dispatchEvent(new CustomEvent("show_npc_dialog", {
      detail: {
      speaker: npcData.name,
      title: npcData.title,
      text: res.text,
      avatar: defaultAvatar,
      options: [{ text: res.ok ? "À luta!" : "Entendido.", action: "close" }],
      onSelectOption: () => document.getElementById("modal-npc-dialog")?.classList.add("hidden")
      }
      }));
      });
      this.socket?.emit("barao_duel_start");
      }
      }
      }));
      });
      this.socket?.emit("barao_duel_preview");
      } else if (act === "barao_world_boss") {
      this.socket?.once("barao_world_boss_result", (res) => {
      window.dispatchEvent(new CustomEvent("show_npc_dialog", {
      detail: {
      speaker: npcData.name,
      title: npcData.title,
      text: res.text,
      avatar: defaultAvatar,
      options: [{ text: "Entendido.", action: "goto_page", target: "page_intro" }],
      onSelectOption: () => showPage("page_intro")
      }
      }));
      });
      this.socket?.emit("barao_world_boss_check");
      } else if (act === "arminho_heal") {
      this.socket?.once("arminho_heal_result", (res) => {
      window.dispatchEvent(new CustomEvent("show_npc_dialog", {
      detail: {
      speaker: npcData.name,
      title: npcData.title,
      text: res.text,
      avatar: defaultAvatar,
      options: [{ text: "Obrigado, Arminho.", action: "goto_page", target: "page_intro" }],
      onSelectOption: () => showPage("page_intro")
      }
      }));
      });
      this.socket?.emit("arminho_heal");
      } else if (act === "support_heal") {
      this.socket?.once("npc_support_heal_result", (res) => {
      window.dispatchEvent(new CustomEvent("show_npc_dialog", {
      detail: {
      speaker: npcData.name,
      title: npcData.title,
      text: res?.text || "Sua vitalidade foi restaurada!",
      avatar: defaultAvatar,
      options: [{ text: "Obrigado!", action: "goto_page", target: "page_intro" }],
      onSelectOption: () => showPage("page_intro")
      }
      }));
      });
      this.socket?.emit("npc_support_heal", { npcId });
      } else if (act === "teleport_pomar_branco") {
      document.getElementById("modal-npc-dialog")?.classList.add("hidden");
      this.socket?.emit("npc_teleport_pomar");
      } else if (act === "arminho_collect") {
      this.socket?.once("arminho_collect_data", ({ quests = [] } = {}) => {
      const liveProg = uiMgr?.characterQuestProgress || {};
      const aOpts = quests
      .filter((q) => liveProg[q.id]?.status !== "completed")
      .map((q) => {
      const cq = liveProg[q.id];
      if (cq?.status === "active") {
      const p = Number(cq.progress || 0);
      const t = Math.max(1, Number(cq.target_count || q.target_count || 1));
      return {
      text: p >= t
      ? `🎁 [ENTREGAR] ${q.title} (${p}/${t})`
      : `⚔️ [Em Progresso ${p}/${t}] ${q.title}`,
      questId: q.id
      };
      }
      return {
      text: `📜 ${q.title} (${q.map_id})`,
      questId: q.id
      };
      });
      aOpts.push({ text: "Voltar", questId: null });
      window.dispatchEvent(new CustomEvent("show_npc_dialog", {
      detail: {
      speaker: npcData.name,
      title: "Coleta de Recursos",
      text: "Escolha em qual das regiões você deseja buscar recursos para meus rituais:",
      avatar: defaultAvatar,
      options: aOpts,
      onSelectOption: (aOpt) => {
      if (aOpt.questId) {
      const cq = (uiMgr?.characterQuestProgress || {})[aOpt.questId];
      if (cq?.status === "active") this.socket?.emit("quest_turn_in", { questId: aOpt.questId, npcId });
      else this.socket?.emit("quest_accept", { questId: aOpt.questId });
      } else {
      showPage("page_intro");
      }
      }
      }
      }));
      });
      this.socket?.emit("arminho_collect_list");
      } else if (act === "crach_train") {
      this.socket?.once("crach_train_data", ({ rates = {}, heroes = [], activeTraining } = {}) => {
      if (activeTraining) {
      window.dispatchEvent(new CustomEvent("show_npc_dialog", {
      detail: {
      speaker: npcData.name,
      title: npcData.title,
      text: `O herói "${activeTraining.heroId}" já está treinando (${activeTraining.hours}h). Use 'Resgatar herói' quando o tempo terminar.`,
      avatar: defaultAvatar,
      options: [{ text: "Voltar", action: "goto_page", target: "page_intro" }],
      onSelectOption: () => showPage("page_intro")
      }
      }));
      return;
      }
      const hOpts = heroes.map((h) => ({ text: `⚔️ Treinar ${h.hero_id} (Nv.${h.level})`, heroId: h.hero_id }));
      hOpts.push({ text: "Voltar", heroId: null });
      window.dispatchEvent(new CustomEvent("show_npc_dialog", {
      detail: {
      speaker: npcData.name,
      title: "Treino de Skellige",
      text: heroes.length > 0 ? "Qual dos seus outros heróis deseja deixar treinando?" : "Crie ou tenha outro herói disponível antes de iniciar o treino offline.",
      avatar: defaultAvatar,
      options: hOpts,
      onSelectOption: (hOpt) => {
      if (!hOpt.heroId) return showPage("page_intro");
      const durOpts = ["2", "4", "8", "12"].map((hr) => ({
      text: `⏳ ${hr} horas — ${rates[hr]?.gold || 100} Coroas (+${rates[hr]?.exp || 300} EXP)`,
      hours: hr
      }));
      durOpts.push({ text: "Voltar", hours: null });
      window.dispatchEvent(new CustomEvent("show_npc_dialog", {
      detail: {
      speaker: npcData.name,
      title: `Treinar ${hOpt.heroId}`,
      text: "Escolha a duração do treinamento:",
      avatar: defaultAvatar,
      options: durOpts,
      onSelectOption: (dOpt) => {
      if (dOpt.hours) {
      this.socket?.once("crach_train_result", (res) => {
      window.dispatchEvent(new CustomEvent("show_npc_dialog", {
      detail: {
      speaker: npcData.name,
      title: npcData.title,
      text: res.text,
      avatar: defaultAvatar,
      options: [{ text: "Entendido, Jarl.", action: "goto_page", target: "page_intro" }],
      onSelectOption: () => showPage("page_intro")
      }
      }));
      });
      this.socket?.emit("crach_train_start", { heroId: hOpt.heroId, hours: dOpt.hours });
      } else showPage("page_intro");
      }
      }
      }));
      }
      }
      }));
      });
      this.socket?.emit("crach_train_info");
      } else if (act === "crach_claim") {
      this.socket?.once("crach_claim_result", (res) => {
      window.dispatchEvent(new CustomEvent("show_npc_dialog", {
      detail: {
      speaker: npcData.name,
      title: npcData.title,
      text: res.text,
      avatar: defaultAvatar,
      options: [{ text: "Voltar", action: "goto_page", target: "page_intro" }],
      onSelectOption: () => showPage("page_intro")
      }
      }));
      });
      this.socket?.emit("crach_train_claim");
      } else if (act === "crach_drakkar") {
      this.socket?.once("crach_drakkar_result", (res) => {
      if (res && !res.ok) {
      window.dispatchEvent(new CustomEvent("show_npc_dialog", {
      detail: {
      speaker: npcData.name,
      title: npcData.title,
      text: res.text,
      avatar: defaultAvatar,
      options: [{ text: "Entendido.", action: "goto_page", target: "page_intro" }],
      onSelectOption: () => showPage("page_intro")
      }
      }));
      } else {
      document.getElementById("modal-npc-dialog")?.classList.add("hidden");
      }
      });
      this.socket?.emit("crach_drakkar_enter");
      } else {
      document.getElementById("modal-npc-dialog")?.classList.add("hidden");
      }
     }
    }
   }));
  };
  showPage("page_intro");
 }
 buildFallbackMap() {
  for (let x = 0; x < 2048; x += 32) {
   for (let y = 0; y < 1600; y += 32) {
    const t = this.add.image(x, y, "witcher_base_img");
    t.setCrop(0, 0, 32, 32);
    t.setOrigin(0).setDepth(1);
   }
  }
 }
 isSolid(worldX, worldY) {
  const maxPxX = this.mapWidthPx || ((this.currentMapWidth || 32) * 32);
  const maxPxY = this.mapHeightPx || ((this.currentMapHeight || 24) * 32);
  if (worldX < 0 || worldX >= maxPxX || worldY < 0 || worldY >= maxPxY) return true;
  if (!this.collisionGrid || !Array.isArray(this.collisionGrid)) return false;
  const stride = this.collisionGridWidth || this.currentMapWidth || 32;
  const maxRows = this.collisionGridHeight || this.currentMapHeight || 24;
  const tx = Math.floor(worldX / 32);
  const ty = Math.floor(worldY / 32);
  if (tx < 0 || tx >= stride || ty < 0 || ty >= maxRows) return true;
  const idx = ty * stride + tx;
  if (idx < 0 || idx >= this.collisionGrid.length) return true;
  return this.collisionGrid[idx] === 1;
 }
 isEntityBlocked(_tx, _ty, _curX = null, _curY = null) {
  return false;
 }
 performUnstuckJump() {
  if (!this.localPlayerSprite || this.isDead || this._isJumpingUnstuck) return;
  const now = Date.now();
  if (now - (this._lastUnstuckJumpMs || 0) < 2000) return;
  const curX = this.localPlayerSprite.x;
  const curY = this.localPlayerSprite.y;
  let freePos = null;
  const dirs = [
   [0, -1], [1, 0], [0, 1], [-1, 0],
   [1, -1], [1, 1], [-1, 1], [-1, -1]
  ];
  for (let r = 24; r <= 192; r += 16) {
   for (const [dx, dy] of dirs) {
    const px = curX + dx * r;
    const py = curY + dy * r;
    if (!this.isSolid(px, py) && !this.isEntityBlocked(px, py)) {
     freePos = { x: px, y: py };
     break;
    }
   }
   if (freePos) break;
  }
  if (!freePos) {
   window.uiManager?.showGameToast?.("Nenhum ponto livre encontrado por perto.", "warning");
   return;
  }
  this._lastUnstuckJumpMs = now;
  this._isJumpingUnstuck = true;
  const spr = this.localPlayerSprite;
  const startX = curX;
  const startY = curY;
  this.tweens.addCounter({
   from: 0,
   to: 1,
   duration: 220,
   ease: "Sine.easeInOut",
   onUpdate: (tw) => {
    const t = tw.getValue();
    const lx = Phaser.Math.Linear(startX, freePos.x, t);
    const ly = Phaser.Math.Linear(startY, freePos.y, t);
    const arcY = Math.sin(t * Math.PI) * 24;
    spr.x = lx;
    spr.y = ly - arcY;
    if (this.localPlayerShadow) this.localPlayerShadow.setPosition(lx, ly);
    if (this.localPlayerNameText) this.localPlayerNameText.setPosition(lx, spr.y - spr.displayHeight - 6);
   },
   onComplete: () => {
    spr.x = freePos.x;
    spr.y = freePos.y;
    if (this.localPlayerShadow) this.localPlayerShadow.setPosition(freePos.x, freePos.y);
    if (this.localPlayerNameText) this.localPlayerNameText.setPosition(freePos.x, freePos.y - spr.displayHeight - 6);
    this._isJumpingUnstuck = false;
    this.socket?.emit("player_unstuck_jump", { x: freePos.x, y: freePos.y });
   }
  });
 }
 update(time, delta) {
  this.updateAmbientAtmosphere(time, delta);
  this.updateTargetSelectionIndicator(time);
  this.updateActiveWeaponOverlays();
  if (this._isLoadingMapAssets) return;
  if (!this.localPlayerSprite || !this.socket) return;
  if (this.isDead) return;
  if (document.activeElement && (document.activeElement.tagName === "INPUT" || document.activeElement.tagName === "TEXTAREA" || document.activeElement.tagName === "SELECT")) return;
  this.updateSafeZoneHud(this.localPlayerSprite.x, this.localPlayerSprite.y);
  if (this.isSolid(this.localPlayerSprite.x, this.localPlayerSprite.y)) {
   const curX = this.localPlayerSprite.x;
   const curY = this.localPlayerSprite.y;
   let freePos = null;
   for (let r = 16; r <= 96; r += 16) {
    const testDirs = [
     { x: 0, y: r }, { x: 0, y: -r }, { x: r, y: 0 }, { x: -r, y: 0 },
     { x: r, y: r }, { x: -r, y: r }, { x: r, y: -r }, { x: -r, y: -r }
    ];
    for (const d of testDirs) {
     if (!this.isSolid(curX + d.x, curY + d.y)) {
      freePos = { x: curX + d.x, y: curY + d.y };
      break;
     }
    }
    if (freePos) break;
   }
   if (freePos) {
    this.localPlayerSprite.x = freePos.x;
    this.localPlayerSprite.y = freePos.y;
    this.socket.emit("player_move_input", { x: freePos.x, y: freePos.y });
   }
  }
  const dt = Math.min((delta || 16.6) / 1000, 0.05);
  this.interpolateRemoteEntities(dt);
  const serverSpeed = Number(this.localPlayer?.speed) || 0;
  const serverScale = Number(this.localPlayer?.baseSpeedScale) || 1.1;
  const baseSpeed = serverSpeed > 0 ? serverSpeed : Math.round((Number(this.localPlayer?.moveSpeed) || 125) * serverScale);
  let dx = 0;
  let dy = 0;
  const isNpcDialogOpen = !document.getElementById("modal-npc-dialog")?.classList.contains("hidden");
  if (!isNpcDialogOpen) {
   if (this.unstuckKey && Phaser.Input.Keyboard.JustDown(this.unstuckKey)) {
    this.performUnstuckJump();
   }
   if (this.cursors.left.isDown || this.wasd.A.isDown) dx -= 1;
   if (this.cursors.right.isDown || this.wasd.D.isDown) dx += 1;
   if (this.cursors.up.isDown || this.wasd.W.isDown) dy -= 1;
   if (this.cursors.down.isDown || this.wasd.S.isDown) dy += 1;
   if (this.mobileMove.normX !== 0 || this.mobileMove.normY !== 0) {
    dx += this.mobileMove.normX;
    dy += this.mobileMove.normY;
   }
   if (dx !== 0 || dy !== 0) {
    if (this.followTargetId) {
     this.followTargetId = null;
     this.followTargetName = null;
     window.dispatchEvent(new CustomEvent("cancel_party_follow"));
    }
    if (this.autoAttackTargetId) {
     this.autoAttackTargetId = null;
    }
   } else if (this.autoAttackTargetId) {
    const targetMon = this.monsters.get(this.autoAttackTargetId);
    if (!targetMon || !targetMon.visible || targetMon.isDying) {
     this.autoAttackTargetId = null;
    } else {
     const fdx = targetMon.x - this.localPlayerSprite.x;
     const fdy = targetMon.y - this.localPlayerSprite.y;
     const fdist = Math.hypot(fdx, fdy);
     const heroKey = this.localPlayer?.heroId || this.localPlayer?.sprite || "geralt";
     const attackRange = (heroKey === "lambert") ? 350 : 65;
     if (fdist > attackRange) {
      dx = fdx / fdist;
      dy = fdy / fdist;
     } else {
      this.autoAttackTargetId = null;
      this.castSkill(1);
     }
    }
   } else if (this.followTargetId) {
    const allyObj = this.otherPlayers.get(this.followTargetId);
    const allySprite = allyObj?.sprite || allyObj;
    if (allySprite && allySprite.x !== undefined) {
     const fdx = allySprite.x - this.localPlayerSprite.x;
     const fdy = allySprite.y - this.localPlayerSprite.y;
     const fdist = Math.hypot(fdx, fdy);
     if (fdist > 60) {
      dx = fdx / fdist;
      dy = fdy / fdist;
     }
    } else {
     this.followTargetId = null;
    }
   }
  }
  if (dx !== 0 || dy !== 0) {
   const len = Math.hypot(dx, dy);
   const ndx = (dx / len) * baseSpeed * dt;
   const ndy = (dy / len) * baseSpeed * dt;
   let nextX = this.localPlayerSprite.x;
   let nextY = this.localPlayerSprite.y;
   const curX = this.localPlayerSprite.x;
   const curY = this.localPlayerSprite.y;
   const canMoveX = !this.isSolid(nextX + ndx - 9, nextY) && !this.isSolid(nextX + ndx + 9, nextY)
    && !this.isEntityBlocked(nextX + ndx, nextY, curX, curY);
   if (canMoveX) {
    nextX += ndx;
   }
   const canMoveY = !this.isSolid(nextX, nextY + ndy - 6) && !this.isSolid(nextX, nextY + ndy + 6)
    && !this.isEntityBlocked(nextX, nextY + ndy, curX, curY);
   if (canMoveY) {
    nextY += ndy;
   }
   const maxW = (this.mapWidthPx || ((this.currentMapWidth || 32) * 32)) - 16;
   const maxH = (this.mapHeightPx || ((this.currentMapHeight || 24) * 32)) - 16;
   nextX = Math.max(16, Math.min(maxW, nextX));
   nextY = Math.max(16, Math.min(maxH, nextY));
   const targetX = nextX;
   const targetY = nextY;
   const now = Date.now();
   if (now - this.lastInputTime > 45) {
    this.lastInputTime = now;
    this.socket.emit("player_move_input", { x: targetX, y: targetY });
   }
   this.localPlayerSprite.x = targetX;
   this.localPlayerSprite.y = targetY;
   this.localPlayerNameText.x = targetX;
   this.localPlayerNameText.y = targetY - this.localPlayerSprite.displayHeight - 6;
   if (this.localPlayerShadow) {
    this.localPlayerShadow.setPosition(targetX, targetY);
   }
   if (this.localPlayerSprite._protectionFx?.aura) {
    this.localPlayerSprite._protectionFx.aura.setPosition(targetX, targetY - 16);
   }
   if (this.localPlayerSprite._protectionFx?.txt) {
    this.localPlayerSprite._protectionFx.txt.setPosition(targetX, targetY - 55);
   }
   this.updateSafeZoneHud(targetX, targetY);
   const tileWorldPx = 32 * (this.currentMapScale || 1.0);
   const curTileX = Math.floor(targetX / tileWorldPx);
   const curTileY = Math.floor(targetY / tileWorldPx);
   if (this.lastTileX !== curTileX || this.lastTileY !== curTileY) {
    this.lastTileX = curTileX;
    this.lastTileY = curTileY;
    if (this.mapEvents) {
     const stepEvent = this.mapEvents.find(e => {
      if (e.trigger !== 1 && e.trigger !== "PLAYER_STEP" && e.triggerTypeNum !== 1) return false;
      const ew = Math.max(1, e.width || e.w || 1);
      const eh = Math.max(1, e.height || e.h || 1);
      return curTileX >= e.x && curTileX < e.x + ew && curTileY >= e.y && curTileY < e.y + eh;
     });
     if (stepEvent) {
      this.socket.emit("player_step_event", { eventId: stepEvent.id, tileX: curTileX, tileY: curTileY });
     }
    }
   }
   const targetLookX = dx !== 0 ? (dx > 0 ? 50 : -50) : 0;
   const targetLookY = dy !== 0 ? (dy > 0 ? 38 : -38) : 0;
   if (!this.camLookAhead) this.camLookAhead = { x: 0, y: 0 };
   this.camLookAhead.x += (targetLookX - this.camLookAhead.x) * 0.06;
   this.camLookAhead.y += (targetLookY - this.camLookAhead.y) * 0.06;
   this.cameras.main.setFollowOffset(-this.camLookAhead.x, -this.camLookAhead.y);
   const spriteKey = this.localPlayerSprite.texture?.key || this.localPlayer.sprite || "geralt";
   if (Math.abs(dx) > Math.abs(dy)) {
    this.localPlayer.facing = dx > 0 ? "right" : "left";
   } else {
    this.localPlayer.facing = dy > 0 ? "down" : "up";
   }
   this._lastLocalMovingTime = time;
   if (!this.isAttacking) {
    this.ensureHeroAnimations(spriteKey);
    const cleanKey = spriteKey.replace(/^hero_/, "");
    const facing = this.localPlayer.facing || "down";
    const animCandidates = [
     `${spriteKey}_walk_${facing}`,
     `hero_${cleanKey}_walk_${facing}`,
     `${cleanKey}_walk_${facing}`
    ];
    const foundAnim = animCandidates.find(k => this.anims.exists(k));
    if (foundAnim) {
     this.localPlayerSprite.anims.timeScale = Math.max(0.85, Math.min(1.5, baseSpeed / 195));
     this.localPlayerSprite.anims.play(foundAnim, true);
    }
   }
  } else {
   if (this.camLookAhead) {
    this.camLookAhead.x += (0 - this.camLookAhead.x) * 0.05;
    this.camLookAhead.y += (0 - this.camLookAhead.y) * 0.05;
    this.cameras.main.setFollowOffset(-this.camLookAhead.x, -this.camLookAhead.y);
   }
   if (!this.isAttacking) {
    const timeSinceMove = time - (this._lastLocalMovingTime || 0);
    if (timeSinceMove > 100) {
     const spriteKey = this.localPlayerSprite.texture?.key || this.localPlayer.sprite || "geralt";
     const facing = this.localPlayer.facing || "down";
     if (this.localPlayerSprite.anims.isPlaying) {
      this.localPlayerSprite.anims.stop();
     }
     const neutralFrame = this.getNeutralFrame(spriteKey, facing);
     this.localPlayerSprite.setFrame(neutralFrame);
    }
   }
  }
  const localDepth = 100 + Math.floor(this.localPlayerSprite.y);
  this.localPlayerSprite.setDepth(localDepth);
  if (this.localPlayerNameText) {
   this.localPlayerNameText.x = this.localPlayerSprite.x;
   this.localPlayerNameText.y = this.localPlayerSprite.y - this.localPlayerSprite.displayHeight - 6;
   this.localPlayerNameText.setDepth(localDepth + 1);
  }
  if (this.localPlayerShadow) {
   this.localPlayerShadow.setPosition(this.localPlayerSprite.x, this.localPlayerSprite.y);
   this.localPlayerShadow.setDepth(localDepth - 1);
  }
 }
 interpolateRemoteEntities(dt) {
  const lerpAlpha = 1 - Math.exp(-12 * Math.max(0.001, dt));
  for (const pSprite of this.otherPlayers.values()) {
   if (pSprite._targetX !== undefined && pSprite._targetY !== undefined) {
    const oldX = pSprite.x;
    const oldY = pSprite.y;
    pSprite.x = Phaser.Math.Linear(pSprite.x, pSprite._targetX, lerpAlpha);
    pSprite.y = Phaser.Math.Linear(pSprite.y, pSprite._targetY, lerpAlpha);
    const moveDist = Math.hypot(pSprite.x - oldX, pSprite.y - oldY);
    const speedPxSec = moveDist / Math.max(0.008, dt);
    if (pSprite.anims && pSprite.anims.isPlaying) {
     pSprite.anims.timeScale = Math.max(0.75, Math.min(1.5, speedPxSec / 190));
    }
    const opDepth = 100 + Math.floor(pSprite.y);
    pSprite.setDepth(opDepth);
    if (pSprite.shadow) {
     pSprite.shadow.setPosition(pSprite.x, pSprite.y);
     pSprite.shadow.setDepth(opDepth - 1);
    }
    if (pSprite.nameTag) {
     pSprite.nameTag.x = pSprite.x;
     pSprite.nameTag.y = pSprite.y - pSprite.displayHeight - 6;
     pSprite.nameTag.setDepth(opDepth + 1);
    }
   }
  }
  for (const mSprite of this.monsters.values()) {
   if (!mSprite.visible || mSprite.isDying) continue;
   if (mSprite._targetX !== undefined && mSprite._targetY !== undefined) {
    const oldX = mSprite.x;
    const oldY = mSprite.y;
    mSprite.x = Phaser.Math.Linear(mSprite.x, mSprite._targetX, lerpAlpha);
    mSprite.y = Phaser.Math.Linear(mSprite.y, mSprite._targetY, lerpAlpha);
    const moveDist = Math.hypot(mSprite.x - oldX, mSprite.y - oldY);
    const speedPxSec = moveDist / Math.max(0.008, dt);
    if (mSprite.anims && mSprite.anims.isPlaying) {
     mSprite.anims.timeScale = Math.max(0.65, Math.min(1.45, speedPxSec / 105));
    }
    const mDepth = 100 + Math.floor(mSprite.y);
    mSprite.setDepth(mDepth);
    if (mSprite.shadow) {
     mSprite.shadow.setPosition(mSprite.x, mSprite.y);
     mSprite.shadow.setDepth(mDepth - 1);
    }
    const isBoss = !!mSprite._isBoss;
    if (mSprite.nameTag) {
     mSprite.nameTag.x = mSprite.x;
     mSprite.nameTag.y = mSprite.y - mSprite.displayHeight - (isBoss ? 24 : 14);
     mSprite.nameTag.setDepth(mDepth + 1);
    }
    if (mSprite.hpBar && mSprite._hp !== undefined && mSprite._maxHp) {
     this.drawMonsterHpBar(mSprite, mSprite._hp, mSprite._maxHp, isBoss, mDepth);
    }
   }
  }
 }
 drawMonsterHpBar(mSprite, hp, maxHp, isBoss, mDepth) {
  if (!mSprite.hpBar) return;
  mSprite.hpBar.clear();
  mSprite.hpBar.setDepth(mDepth + 1);
  const barW = isBoss ? 64 : 36;
  const barH = isBoss ? 7 : 5;
  const barY = mSprite.y - mSprite.displayHeight - (isBoss ? 10 : 6);
  if (isBoss) {
   mSprite.hpBar.fillStyle(0x000000, 0.85);
   mSprite.hpBar.fillRect(mSprite.x - barW / 2 - 3, barY - 2, barW + 6, barH + 4);
   mSprite.hpBar.lineStyle(2, 0xd4af37, 1);
   mSprite.hpBar.strokeRect(mSprite.x - barW / 2 - 2, barY - 1, barW + 4, barH + 2);
   mSprite.hpBar.fillStyle(0xf1c40f, 1);
   mSprite.hpBar.fillTriangle(mSprite.x - 5, barY - 1, mSprite.x + 5, barY - 1, mSprite.x, barY - 6);
  } else {
   mSprite.hpBar.fillStyle(0x000000, 0.95);
   mSprite.hpBar.fillRect(mSprite.x - barW / 2 - 1, barY - 1, barW + 2, barH + 2);
  }
  mSprite.hpBar.fillStyle(0x221111, 0.9);
  mSprite.hpBar.fillRect(mSprite.x - barW / 2, barY, barW, barH);
  const hpPercent = Math.max(0, hp / maxHp);
  const fillW = Math.round(barW * hpPercent);
  if (fillW > 0) {
   mSprite.hpBar.fillStyle(isBoss ? 0xc53030 : 0xe53e3e, 1);
   mSprite.hpBar.fillRect(mSprite.x - barW / 2, barY, fillW, barH);
   mSprite.hpBar.fillStyle(isBoss ? 0xfbd38d : 0xff8888, 0.7);
   mSprite.hpBar.fillRect(mSprite.x - barW / 2, barY, fillW, isBoss ? 2 : 1);
  }
  const st = mSprite._specialTimer;
  if (st && st.remainingMs > 0 && st.totalMs > 0) {
   const tBarY = barY + barH + 3;
   const pct = Math.max(0, Math.min(1, st.remainingMs / st.totalMs));
   const tColor = st.type === "crit" ? 0xf6e05e : 0x63b3ed;
   mSprite.hpBar.fillStyle(0x000000, 0.85);
   mSprite.hpBar.fillRect(mSprite.x - barW / 2 - 1, tBarY - 1, barW + 2, 5);
   mSprite.hpBar.fillStyle(tColor, 1);
   mSprite.hpBar.fillRect(mSprite.x - barW / 2, tBarY, Math.round(barW * pct), 3);
   if (!mSprite.timerTag) {
    mSprite.timerTag = this.add.text(mSprite.x, tBarY + 6, "", {
     fontSize: "9px", fontFamily: "Cinzel, serif", fontStyle: "bold",
     color: "#f6e05e", stroke: "#000000", strokeThickness: 3
    }).setOrigin(0.5, 0).setDepth(mDepth + 2);
   }
   const secs = Math.ceil(st.remainingMs / 1000);
   mSprite.timerTag.setVisible(true);
   mSprite.timerTag.setColor(st.type === "crit" ? "#f6e05e" : "#90cdf4");
   mSprite.timerTag.setText(`⏱ ${secs}s ${st.label}`);
   mSprite.timerTag.setPosition(mSprite.x, tBarY + 5);
   mSprite.timerTag.setDepth(mDepth + 2);
  } else if (mSprite.timerTag) {
   mSprite.timerTag.destroy();
   mSprite.timerTag = null;
  }
 }
 handleWorldUpdate(rawData) {
  let data = rawData;
  if (rawData && rawData.d === 1) {
   if (!this._worldPlayersCache) this._worldPlayersCache = new Map();
   if (!this._worldMonstersCache) this._worldMonstersCache = new Map();
   if (Array.isArray(rawData.rp)) {
    for (const id of rawData.rp) this._worldPlayersCache.delete(id);
   }
   if (Array.isArray(rawData.rm)) {
    for (const id of rawData.rm) {
     this._worldMonstersCache.delete(id);
     const ms = this.monsters.get(id);
     if (ms?.timerTag) {
      ms.timerTag.destroy();
      ms.timerTag = null;
     }
    }
   }
   if (Array.isArray(rawData.p)) {
    for (const cp of rawData.p) {
     const prev = this._worldPlayersCache.get(cp.i) || { id: cp.i };
     if (cp.n !== undefined) prev.name = cp.n;
     if (cp.s !== undefined) prev.sprite = cp.s;
     if (cp.x !== undefined) prev.x = cp.x;
     if (cp.y !== undefined) prev.y = cp.y;
     if (cp.f !== undefined) prev.facing = cp.f;
     if (cp.m !== undefined) prev.isMoving = Boolean(cp.m);
     if (cp.h !== undefined) prev.hp = cp.h;
     if (cp.mh !== undefined) prev.maxHp = cp.mh;
     if (cp.l !== undefined) prev.level = cp.l;
     if (cp.d !== undefined) prev.isDead = Boolean(cp.d);
     if (cp.au !== undefined) prev.activeAura = cp.au;
     this._worldPlayersCache.set(cp.i, prev);
    }
   }
   if (Array.isArray(rawData.m)) {
    for (const cm of rawData.m) {
     const prev = this._worldMonstersCache.get(cm.i) || { id: cm.i, instanceId: cm.i };
     if (cm.c !== undefined) prev.code = cm.c;
     if (cm.n !== undefined) prev.name = cm.n;
     if (cm.s !== undefined) prev.sprite = cm.s;
     if (cm.sc !== undefined) prev.scale = cm.sc;
     if (cm.x !== undefined) prev.x = cm.x;
     if (cm.y !== undefined) prev.y = cm.y;
     if (cm.f !== undefined) prev.facing = cm.f;
     if (cm.mv !== undefined) prev.isMoving = Boolean(cm.mv);
     if (cm.h !== undefined) prev.hp = cm.h;
     if (cm.mh !== undefined) prev.maxHp = cm.mh;
     if (cm.l !== undefined) prev.level = cm.l;
     if (cm.st !== undefined) prev.state = cm.st;
     if (cm.ib !== undefined) prev.isBoss = Boolean(cm.ib);
     if (cm.pb !== undefined) prev.phaseBar = cm.pb;
     if (cm.it !== undefined) prev.isIntangible = Boolean(cm.it);
     if (cm.tm !== undefined) prev.specialTimer = cm.tm;
     this._worldMonstersCache.set(cm.i, prev);
    }
   }
   data = {
    t: rawData.t,
    players: Array.from(this._worldPlayersCache.values()),
    monsters: Array.from(this._worldMonstersCache.values())
   };
  }
  if (!data || !Array.isArray(data.players) || !Array.isArray(data.monsters)) return;
  if (this._isLoadingMapAssets) {
   this._pendingWorldData = data;
   return;
  }
  window.dispatchEvent(new CustomEvent("world_entities_update", {
   detail: { players: data.players, monsters: data.monsters }
  }));
  const activePIds = new Set();
  for (const p of data.players) {
   const isLocal = this.localPlayer && (
    p.id === this.localPlayer.id ||
    (this.socket && p.socketId === this.socket.id) ||
    (p.userId && p.userId === this.localPlayer.userId)
   );
   if (isLocal) {
    window.dispatchEvent(new CustomEvent("local_player_update", { detail: p }));
    if (p.speed) this.localPlayer.speed = p.speed;
    if (p.moveSpeed) this.localPlayer.moveSpeed = p.moveSpeed;
    if (this.localPlayerSprite) {
     if (p.sprite && this.localPlayerSprite._currentAppliedHeroKey !== p.sprite) {
      this.localPlayer.sprite = p.sprite;
      this.applyHeroAppearance(this.localPlayerSprite, p.sprite, this.localPlayer.facing || "down");
     }
     this.syncPlayerAuraVisual?.(this.localPlayerSprite, p.activeAura);
     const drift = Math.hypot(p.x - this.localPlayerSprite.x, p.y - this.localPlayerSprite.y);
     const isMovingLocally = Boolean(this.mobileMove && (Math.abs(this.mobileMove.normX) > 0.05 || Math.abs(this.mobileMove.normY) > 0.05)) || Boolean(this.isLocalMoving);
     if (drift > 280) {
      this.localPlayerSprite.x = p.x;
      this.localPlayerSprite.y = p.y;
     } else if (drift > (isMovingLocally ? 95 : 38)) {
      this.localPlayerSprite.x = Phaser.Math.Linear(this.localPlayerSprite.x, p.x, 0.18);
      this.localPlayerSprite.y = Phaser.Math.Linear(this.localPlayerSprite.y, p.y, 0.18);
     }
    }
    continue;
   }
   activePIds.add(p.id);
   let pSprite = this.otherPlayers.get(p.id);
   if (!pSprite) {
    const pKey = p.sprite || "geralt";
    const initialPDepth = 100 + Math.floor(p.y);
    pSprite = this.add.sprite(p.x, p.y, pKey, 0);
    this.applyHeroAppearance(pSprite, pKey, p.facing || "down");
    pSprite.setDepth(initialPDepth);
    pSprite.shadow = this.add.ellipse(p.x, p.y, 28, 10, 0x000000, 0.35).setDepth(initialPDepth - 1);
    pSprite.nameTag = this.add.text(p.x, p.y - pSprite.displayHeight - 6, p.name, {
     fontFamily: '"Cinzel", "MedievalSharp", Georgia, serif',
     fontSize: "11px",
     fontStyle: "bold",
     color: "#ffffff",
     stroke: "#000000",
     strokeThickness: 3,
     resolution: 3
    }).setOrigin(0.5).setDepth(initialPDepth + 1);
    pSprite.setInteractive({ useHandCursor: true });
    pSprite.playerId = p.id;
    pSprite.playerName = p.name;
    pSprite._targetX = p.x;
    pSprite._targetY = p.y;
    this.otherPlayers.set(p.id, pSprite);
   }
   if (p.isDead) {
    pSprite.setVisible(false);
    if (pSprite.shadow) pSprite.shadow.setVisible(false);
    if (pSprite.nameTag) pSprite.nameTag.setVisible(false);
    continue;
   } else if (!pSprite.visible) {
    pSprite.setVisible(true);
    if (pSprite.shadow) pSprite.shadow.setVisible(true);
    if (pSprite.nameTag) pSprite.nameTag.setVisible(true);
   }
   pSprite._targetX = p.x;
   pSprite._targetY = p.y;
   if (Math.hypot(p.x - pSprite.x, p.y - pSprite.y) > 180) {
    pSprite.x = p.x;
    pSprite.y = p.y;
   }
   const pKey = p.sprite || "geralt";
   if (p.name && pSprite.nameTag && pSprite.playerName !== p.name) {
    pSprite.playerName = p.name;
    pSprite.nameTag.setText(p.name);
   }
   this.syncPlayerAuraVisual?.(pSprite, p.activeAura);
   if (pSprite._currentAppliedHeroKey !== pKey) {
    pSprite.heroKey = pKey;
    this.applyHeroAppearance(pSprite, pKey, p.facing || "down");
   }
   const actualPKey = pSprite.texture?.key || pKey;
   if (p.isMoving) {
    pSprite._lastMoveTime = Date.now();
    this.ensureHeroAnimations(actualPKey);
    const cleanPKey = actualPKey.replace(/^hero_/, "");
    const facing = p.facing || "down";
    const animCandidates = [
     `${actualPKey}_walk_${facing}`,
     `hero_${cleanPKey}_walk_${facing}`,
     `${cleanPKey}_walk_${facing}`
    ];
    const foundAnim = animCandidates.find(k => this.anims.exists(k));
    if (foundAnim) {
     pSprite.anims.play(foundAnim, true);
    }
   } else {
    const timeSinceMove = Date.now() - (pSprite._lastMoveTime || 0);
    if (timeSinceMove > 120) {
     if (pSprite.anims.isPlaying) {
      pSprite.anims.stop();
     }
     const neutralFrame = this.getNeutralFrame(actualPKey, p.facing || 'down');
     pSprite.setFrame(neutralFrame);
    }
   }
  }
  for (const [id, sprite] of this.otherPlayers.entries()) {
   if (!activePIds.has(id)) {
    if (sprite.nameTag) sprite.nameTag.destroy();
    if (sprite.shadow) sprite.shadow.destroy();
    sprite.destroy();
    this.otherPlayers.delete(id);
   }
  }
  for (const m of data.monsters) {
   let mSprite = this.monsters.get(m.instanceId);
   if (!mSprite) {
    const mKey = m.sprite;
    if (!mKey || !this.isSlicedSpriteReady(mKey)) continue;
    const initialMDepth = 100 + Math.floor(m.y);
    if (window.enableHeroMipmap) window.enableHeroMipmap(mKey);
    this.ensureHeroAnimations(mKey);
    const mMeta = window.SPRITES_MANIFEST?.[mKey];
    mSprite = this.add.sprite(m.x, m.y, mKey, 0).setOrigin(0.5, 0.96).setDepth(initialMDepth).setVisible(true);
    const monScale = (m.scale !== undefined && m.scale !== null && Number(m.scale) > 0)
     ? Number(m.scale)
     : ((mMeta && mMeta.scale) ? mMeta.scale : (m.isBoss ? 0.48 : 0.34));
    mSprite.setScale(monScale);
    const shadowW = Math.round(Math.max(28, mSprite.displayWidth * 0.48));
    const shadowH = Math.round(Math.max(10, shadowW * 0.34));
    mSprite.shadow = this.add.ellipse(m.x, m.y, shadowW, shadowH, 0x000000, 0.35).setDepth(initialMDepth - 1);
    mSprite.hpBar = this.add.graphics().setDepth(initialMDepth + 1);
    mSprite._targetX = m.x;
    mSprite._targetY = m.y;
    const monsterLevel = m.level || 1;
    const displayName = m.isBoss ? `👑 Nv. ${monsterLevel} · ${m.name}` : `Nv. ${monsterLevel} · ${m.name}`;
    mSprite.nameTag = this.add.text(m.x, m.y - mSprite.displayHeight - 14, displayName, {
     fontFamily: '"Cinzel", "MedievalSharp", Georgia, serif',
     fontSize: m.isBoss ? "12px" : "10px",
     fontStyle: "bold",
     color: m.isBoss ? "#f6e05e" : "#fc8181",
     stroke: "#000000",
     strokeThickness: 3,
     resolution: 3
    }).setOrigin(0.5).setDepth(initialMDepth + 1);
    mSprite.setInteractive({ useHandCursor: true });
    mSprite.instanceId = m.instanceId;
    mSprite.monsterCode = m.templateId || m.code || m.name?.toLowerCase();
    mSprite.on("pointerdown", () => this.handleWorldClick(mSprite.x, mSprite.y - (mSprite.displayHeight * 0.4), 0, 0));
    this.monsters.set(m.instanceId, mSprite);
   }
   if (m.state === "DEAD") {
    this.handleMonsterDeath(m.instanceId, mSprite);
   } else {
    if (mSprite.isDying) return;
    const mTexKey = mSprite.texture?.key || m.sprite;
    mSprite.setVisible(this.isSlicedSpriteReady(mTexKey));
    if (!mSprite.input || !mSprite.input.enabled) {
     mSprite.setInteractive({ useHandCursor: true });
    }
    const currentMonScale = (m.scale !== undefined && m.scale !== null && Number(m.scale) > 0)
     ? Number(m.scale)
     : ((window.SPRITES_MANIFEST?.[m.sprite]?.scale) || (m.isBoss ? 0.48 : 0.34));
    if (Math.abs(mSprite.scaleX - currentMonScale) > 0.005) {
     mSprite.setScale(currentMonScale);
     const shadowW = Math.round(Math.max(28, mSprite.displayWidth * 0.45));
     const shadowH = Math.round(Math.max(10, shadowW * 0.32));
     if (mSprite.shadow) {
      mSprite.shadow.setSize(shadowW, shadowH);
     }
     if (mSprite.nameTag) {
      mSprite.nameTag.setY(m.y - mSprite.displayHeight - 14);
     }
    }
    if (mSprite.shadow) {
     mSprite.shadow.setVisible(true);
     mSprite.shadow.setPosition(mSprite.x, mSprite.y + 1);
    }
    mSprite.hpBar.setVisible(true);
    mSprite.nameTag.setVisible(true);
    const monsterLevel = m.level || 1;
    const displayName = m.isBoss ? `👑 Nv. ${monsterLevel} · ${m.name}` : `Nv. ${monsterLevel} · ${m.name}`;
    if (mSprite.nameTag && mSprite.nameTag.text !== displayName) {
     mSprite.nameTag.setText(displayName);
    }
    const targetAlpha = m.isInvisible ? 0.22 : 1;
    mSprite.alpha = targetAlpha;
    if (mSprite.nameTag) mSprite.nameTag.alpha = targetAlpha;
    if (mSprite.hpBar) mSprite.hpBar.alpha = targetAlpha;
    const distToTarget = Math.hypot(mSprite.x - m.x, mSprite.y - m.y);
    if (m.teleported || distToTarget > 180) {
     mSprite.x = m.x;
     mSprite.y = m.y;
     mSprite._targetX = m.x;
     mSprite._targetY = m.y;
     if (m.teleported) {
      this.showFloatingText(m.x, m.y - 20, "TELEPORTE!", "#bd93f9", false);
      mSprite.setTint(0xbd93f9);
      this.time.delayedCall(220, () => mSprite.clearTint());
     }
    } else {
     mSprite._targetX = m.x;
     mSprite._targetY = m.y;
    }
    mSprite._hp = m.hp;
    mSprite._specialTimer = m.specialTimer || null;
    mSprite._maxHp = m.maxHp;
    mSprite._isBoss = !!m.isBoss;
    const mDepth = 100 + Math.floor(mSprite.y);
    mSprite.setDepth(mDepth);
    if (mSprite.shadow) {
     mSprite.shadow.setPosition(mSprite.x, mSprite.y);
     mSprite.shadow.setDepth(mDepth - 1);
    }
    const distToLocal = this.localPlayerSprite
     ? Math.hypot(mSprite.x - this.localPlayerSprite.x, mSprite.y - this.localPlayerSprite.y)
     : 0;
    const showOverhead = Boolean(
     mSprite._isBoss ||
     mSprite._isHovered ||
     m.id === this.selectedTargetId ||
     m.id === this.combatTargetId ||
     distToLocal <= 220
    );
    if (mSprite.nameTag) {
     mSprite.nameTag.setVisible(showOverhead);
     mSprite.nameTag.x = mSprite.x;
     mSprite.nameTag.y = mSprite.y - mSprite.displayHeight - (mSprite._isBoss ? 24 : 14);
     mSprite.nameTag.setDepth(mDepth + 1);
    }
    if (showOverhead) {
     this.drawMonsterHpBar(mSprite, m.hp, m.maxHp, mSprite._isBoss, mDepth);
    } else if (mSprite.hpBar) {
     mSprite.hpBar.clear();
    }
    const sKey = mSprite.texture?.key || m.sprite || "endriuga";
    const cleanMKey = String(sKey).replace(/^hero_/, "").toLowerCase();
    this.ensureHeroAnimations(sKey);
    if (cleanMKey === "necroso" && m.maxHp > 0 && (m.hp / m.maxHp) <= 0.20 && this.anims.exists("necroso_critical")) {
     mSprite.anims.play("necroso_critical", true);
    } else if (cleanMKey === "liche" && mSprite._inLicheTeleport) {
    } else if (cleanMKey === "liche" && mSprite._prevLicheX !== undefined &&..."liche_teleport")) {
     mSprite._inLicheTeleport = true;
     mSprite.setAlpha(0.75);
     mSprite.anims.play("liche_teleport", true);
     mSprite.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
      if (mSprite && mSprite.active) {
      mSprite._inLicheTeleport = false;
      mSprite.setAlpha(1);
      }
     });
    } else if (m.isMoving) {
     mSprite._lastMoveTime = Date.now();
     const mFacing = m.facing || 'down';
     const animCandidates = [
      `${sKey}_walk_${mFacing}`,
      `hero_${cleanMKey}_walk_${mFacing}`,
      `${cleanMKey}_walk_${mFacing}`
     ];
     const foundAnim = animCandidates.find(k => this.anims.exists(k));
     if (foundAnim) {
      mSprite.anims.play(foundAnim, true);
     }
    } else {
     const timeSinceMove = Date.now() - (mSprite._lastMoveTime || 0);
     if (timeSinceMove > 150) {
      if (mSprite.anims.isPlaying) {
      mSprite.anims.stop();
      }
      const neutralFrame = this.getNeutralFrame(sKey, m.facing || 'down');
      mSprite.setFrame(neutralFrame);
     }
    }
    if (cleanMKey === "liche") {
     mSprite._prevLicheX = m.x;
     mSprite._prevLicheY = m.y;
    }
   }
  }
 }
 startBombAimMode(item) {
  this.cancelBombAimMode();
  this._bombAimItem = item;
  this._bombAimGfx = this.add.graphics().setDepth(99999);
  const idLow = String(item.item_id || item.code || "").toLowerCase();
  this._bombAimShape = idLow.includes("samum") ? "square" : "circle";
  this._bombAimRadius = idLow.includes("ventos") || idLow.includes("northern") ? 160 : (idLow.includes("samum") ? 96 : 288);
  if (this.localPlayerSprite) this._drawBombAimPreview(this.localPlayerSprite.x, this.localPlayerSprite.y);
  if (this.game?.canvas) this.game.canvas.style.cursor = "crosshair";
 }
 _drawBombAimPreview(wx, wy) {
  if (!this._bombAimGfx) return;
  const g = this._bombAimGfx;
  g.clear();
  g.lineStyle(2, 0xf6e05e, 0.95);
  g.fillStyle(0xf6ad55, 0.18);
  const r = this._bombAimRadius || 160;
  if (this._bombAimShape === "square") {
   g.fillRect(wx - r, wy - r, r * 2, r * 2);
   g.strokeRect(wx - r, wy - r, r * 2, r * 2);
  } else {
   g.fillCircle(wx, wy, r);
   g.strokeCircle(wx, wy, r);
  }
 }
 cancelBombAimMode() {
  this._bombAimItem = null;
  if (this._bombAimGfx) {
   this._bombAimGfx.destroy();
   this._bombAimGfx = null;
  }
  if (this.game?.canvas) this.game.canvas.style.cursor = "default";
 }
 _hasOpenHtmlModal() {
  return Boolean(document.querySelector(
   ".modal-overlay:not(.hidden), .witcher-mo..."
  ));
 }
 handleWorldClick(worldX, worldY, screenX, screenY) {
  if (this._isLoadingMapAssets) return;
  if (this._hasOpenHtmlModal()) return;
  if (this._bombAimItem) {
   const bomb = this._bombAimItem;
   this.cancelBombAimMode();
   this.socket?.emit("use_item", { inventoryId: bomb.id, targetX: Math.round(worldX), targetY: Math.round(worldY) });
   return;
  }
  if (this.npcSprites && this.npcSprites.size > 0) {
   for (const npc of this.npcSprites.values()) {
    if (!npc || npc.localHidden || !npc.sprite || !npc.sprite.visible) continue;
    const bodyCenterY = npc.sprite.y - ((npc.sprite.displayHeight || 48) * 0.45);
    if (Math.hypot(worldX - npc.sprite.x, worldY - bodyCenterY) <= 38) {
     npc.openDialog?.();
     return;
    }
   }
  }
  for (const [id, sprite] of this.monsters.entries()) {
   if (sprite.visible && !sprite.isDying) {
    const bodyCenterY = sprite.y - (sprite.displayHeight * 0.4);
    const hitRadius = Math.max(36, sprite.displayWidth * 0.6);
    if (Math.hypot(worldX - sprite.x, worldY - bodyCenterY) <= hitRadius) {
     this.selectedTargetId = id;
     this.combatTargetId = id;
     this.updateTargetRing(sprite.x, sprite.y);
     window.dispatchEvent(new CustomEvent("monster_target_selected", {
      detail: { id, sprite: sprite.texture?.key, x: sprite.x, y: sprite.y }
     }));
     const distToMon = Math.hypot(sprite.x - this.localPlayerSprite.x, sprite.y - this.localPlayerSprite.y);
     const heroKey = this.localPlayer?.heroId || this.localPlayer?.sprite || "geralt";
     const attackRange = (heroKey === "lambert") ? 350 : 65;
     if (distToMon <= attackRange) {
      this.autoAttackTargetId = null;
      this.castSkill(1);
     } else {
      this.autoAttackTargetId = id;
     }
     return;
    }
   }
  }
  this.autoAttackTargetId = null;
  if (this.selectedTargetId) {
   this.selectedTargetId = null;
   if (this.targetSelectionSprite) this.targetSelectionSprite.setVisible(false);
   window.dispatchEvent(new CustomEvent("monster_target_deselected"));
  }
  for (const [id, sprite] of this.otherPlayers.entries()) {
   const torsoY = sprite.y - 24;
   if (Math.hypot(worldX - sprite.x, worldY - torsoY) <= 46 || Math.hypot(worldX - sprite.x, worldY - sprite.y) <= 40) {
    const cached = this._worldPlayersCache?.get?.(id);
    const pName = sprite.playerName || cached?.name || "Jogador";
    const pLvl = Number(cached?.level || sprite.playerLevel || 1);
    window.dispatchEvent(new CustomEvent("player_clicked", {
     detail: {
      player: { id, name: pName, level: pLvl },
      id,
      name: pName,
      screenX,
      screenY
     }
    }));
    return;
   }
  }
  this.showClickMarker(worldX, worldY);
  const tileWorldPx = 32 * (this.currentMapScale || 1.0);
  const tileX = Math.floor(worldX / tileWorldPx);
  const tileY = Math.floor(worldY / tileWorldPx);
  const clickedEvent = this.mapEvents.find((e) => {
   const ew = Math.max(1, e.width || e.w || 1);
   const eh = Math.max(1, e.height || e.h || 1);
   return (tileX >= e.x && tileX < e.x + ew && tileY >= e.y && tileY < e.y + eh) ||
      (Math.abs(e.x - tileX) <= 1 && Math.abs(e.y - tileY) <= 1);
  });
  if (clickedEvent) {
   this.socket.emit("tile_interact", { tileX: clickedEvent.x, tileY: clickedEvent.y });
  }
 }
 handleInteractIntent() {
  if (!this.localPlayerSprite || !this.socket) return;
  if (this.chestSprites && this.chestSprites.size > 0) {
   let nearestId = null;
   let nearestDist = 92;
   for (const [cid, entry] of this.chestSprites.entries()) {
    const d = Math.hypot(this.localPlayerSprite.x - entry.x, this.localPlayerSprite.y - entry.y);
    if (d <= nearestDist) {
     nearestDist = d;
     nearestId = cid;
    }
   }
   if (nearestId) {
    this.socket.emit("chest_open", { chestId: nearestId });
    return;
   }
  }
  const tileWorldPx = 32 * (this.currentMapScale || 1.0);
  const px = Math.floor(this.localPlayerSprite.x / tileWorldPx);
  const py = Math.floor(this.localPlayerSprite.y / tileWorldPx);
  const ev = this.mapEvents.find((e) => {
   const ew = Math.max(1, e.width || e.w || 1);
   const eh = Math.max(1, e.height || e.h || 1);
   return (px >= e.x - 1 && px <= e.x + ew && py >= e.y - 1 && py <= e.y + eh) ||
      (Math.abs(e.x - px) <= 1.5 && Math.abs(e.y - py) <= 1.5);
  });
  if (ev) {
   this.socket.emit("tile_interact", { tileX: ev.x, tileY: ev.y });
  } else {
   this.socket.emit("tile_interact", { tileX: px, tileY: py });
  }
 }
 syncMapChests(chests = []) {
  if (!this.chestSprites) this.chestSprites = new Map();
  const keepIds = new Set(chests.map((c) => c.id));
  for (const cid of Array.from(this.chestSprites.keys())) {
   if (!keepIds.has(cid)) this.removeTreasureChest(cid);
  }
  for (const ch of chests) {
   this.renderTreasureChest(ch);
  }
 }
 renderTreasureChest(chest) {
  if (!chest || !chest.id) return;
  if (!this.chestSprites) this.chestSprites = new Map();
  if (this.chestSprites.has(chest.id)) return;
  const container = this.add.container(chest.x, chest.y).setDepth(Math.max(8, Math.round(chest.y)));
  const aura = this.add.circle(0, 3, 18, 0xffd700, 0.24);
  const ring = this.add.circle(0, 3, 19).setStrokeStyle(1.5, 0xf6e05e, 0.72);
  let spriteObj;
  if (this.textures.exists("treasure_chest_sprite")) {
   this.textures.get("treasure_chest_sprite")?.setFilter?.(Phaser.Textures.FilterMode.NEAREST);
   spriteObj = this.add.image(0, 0, "treasure_chest_sprite").setDisplaySize(34, 34).setOrigin(0.5);
  } else {
   spriteObj = this.add.rectangle(0, 0, 28, 24, 0x8b5a2b).setStrokeStyle(2, 0xf6e05e);
   this.load.image("treasure_chest_sprite", "/assets/sprites/browserquest/chest.png");
   this.load.once("filecomplete-image-treasure_chest_sprite", () => {
    if (!container.scene || !container.active) return;
    this.textures.get("treasure_chest_sprite")?.setFilter?.(Phaser.Textures.FilterMode.NEAREST);
    const img = this.add.image(0, 0, "treasure_chest_sprite").setDisplaySize(34, 34).setOrigin(0.5);
    container.replace(spriteObj, img, true);
   });
   this.load.start();
  }
  container.add([aura, ring, spriteObj]);
  container.setSize(40, 40);
  container.setInteractive({ useHandCursor: true });
  container.on("pointerdown", (pointer, localX, localY, event) => {
   if (event?.stopPropagation) event.stopPropagation();
   if (this.socket) this.socket.emit("chest_open", { chestId: chest.id });
  });
  this.chestSprites.set(chest.id, { container, x: chest.x, y: chest.y });
 }
 removeTreasureChest(chestId) {
  if (!this.chestSprites) return;
  const entry = this.chestSprites.get(chestId);
  if (entry?.container) {
   entry.container.destroy(true);
  }
  this.chestSprites.delete(chestId);
 }
 renderOrUpdateEscortSheep(sheep) {
  if (!sheep || !sheep.ownerId) return;
  if (sheep.mapId && sheep.mapId !== this.currentMapId) {
   this.removeEscortSheep(sheep.ownerId, false);
   return;
  }
  if (!this.escortSheepSprites) this.escortSheepSprites = new Map();
  let entry = this.escortSheepSprites.get(sheep.ownerId);
  if (!entry) {
   const container = this.add.container(sheep.x, sheep.y).setDepth(Math.max(10, Math.round(sheep.y)));
   const aura = this.add.circle(0, 4, 18, 0xc89b3c, 0.25);
   const icon = this.add.text(0, 0, "🐑", { fontSize: "26px", resolution: this.textResolution || 1.5 }).setOrigin(0.5);
   const label = this.add.text(0, -24, "Ovelha 0/60s", {
    fontSize: "11px",
    fontFamily: "Cinzel, serif",
    color: "#f6e05e",
    stroke: "#000000",
    strokeThickness: 3,
    resolution: this.textResolution || 1.5
   }).setOrigin(0.5);
   const hpBg = this.add.rectangle(0, -14, 34, 4, 0x1a1a1a).setOrigin(0.5);
   const hpFill = this.add.rectangle(-17, -14, 34, 4, 0x48bb78).setOrigin(0, 0.5);
   container.add([aura, icon, hpBg, hpFill, label]);
   entry = { container, label, hpFill };
   this.escortSheepSprites.set(sheep.ownerId, entry);
  }
  entry.container.setPosition(sheep.x, sheep.y);
  entry.container.setDepth(Math.max(10, Math.round(sheep.y)));
  const hpPct = Math.max(0, Math.min(1, Number(sheep.hp || 0) / Math.max(1, Number(sheep.maxHp || 1))));
  entry.hpFill.width = Math.round(34 * hpPct);
  entry.hpFill.setFillStyle(hpPct > 0.4 ? 0x48bb78 : 0xe53e3e);
  entry.label.setText(sheep.paused ? `⚠️ Pausa (${sheep.elapsedSec}s/60s)` : `🐑 ${sheep.elapsedSec}s/60s`);
 }
 removeEscortSheep(ownerId, success = false) {
  if (!ownerId || !this.escortSheepSprites) return;
  const entry = this.escortSheepSprites.get(ownerId);
  if (entry?.container) {
   if (success) {
    const fx = this.add.circle(entry.container.x, entry.container.y, 26, 0xf6e05e, 0.65).setDepth(999);
    this.tweens.add({ targets: fx, alpha: 0, scale: 2, duration: 450, onComplete: () => fx.destroy() });
   }
   entry.container.destroy(true);
  }
  this.escortSheepSprites.delete(ownerId);
 }
 showClickMarker(x, y) {
  if (this.currentClickMarker && this.currentClickMarker.destroy) {
   this.currentClickMarker.destroy();
   this.currentClickMarker = null;
  }
  const ring = this.add.graphics().setDepth(7);
  ring.setPosition(x, y);
  ring.lineStyle(2, 0x50fa7b, 0.9);
  ring.strokeEllipse(0, 0, 22, 11);
  this.currentClickMarker = ring;
  this.tweens.add({
   targets: ring,
   alpha: 0,
   duration: 300,
   ease: "Cubic.easeOut",
   onComplete: () => {
    if (this.currentClickMarker === ring) {
     this.currentClickMarker = null;
    }
    ring.destroy();
   }
  });
 }
 showRangeCircle(x, y, radius) {
  const circle = this.add.graphics().setDepth(6);
  circle.lineStyle(1.5, 0xe5c378, 0.6);
  circle.strokeCircle(x, y, radius);
  this.tweens.add({
   targets: circle,
   alpha: 0,
   duration: 400,
   onComplete: () => circle.destroy()
  });
 }
 handleMonsterDeath(monsterId, mSprite = null) {
  if (!mSprite) mSprite = this.monsters.get(monsterId);
  if (this.selectedTargetId === monsterId) {
   this.selectedTargetId = null;
   if (this.combatTargetId === monsterId) this.combatTargetId = null;
   if (this.targetSelectionSprite) this.targetSelectionSprite.setVisible(false);
   window.dispatchEvent(new CustomEvent("monster_target_deselected"));
   window.dispatchEvent(new CustomEvent("clear_target_hud"));
  }
  if (this.autoAttackTargetId === monsterId) {
   this.autoAttackTargetId = null;
  }
  if (!mSprite) return;
  if (mSprite.isDying || !mSprite.visible) return;
  mSprite.isDying = true;
  mSprite.disableInteractive();
  if (mSprite.anims && mSprite.anims.isPlaying) mSprite.anims.stop();
  if (mSprite.shadow) mSprite.shadow.setVisible(false);
  if (mSprite.hpBar) {
   mSprite.hpBar.clear();
   mSprite.hpBar.setVisible(false);
  }
  if (mSprite.nameTag) mSprite.nameTag.setVisible(false);
  if (mSprite.timerTag) {
   mSprite.timerTag.destroy();
   mSprite.timerTag = null;
  }
  mSprite._specialTimer = null;
  mSprite.setTint(0xff2222);
  const origScaleY = mSprite.scaleY;
  this.tweens.add({
   targets: mSprite,
   alpha: 0,
   scaleY: 0.05,
   y: mSprite.y + 4,
   duration: 220,
   ease: "Quad.easeIn",
   onComplete: () => {
    mSprite.setVisible(false);
    mSprite.isDying = false;
    mSprite.clearTint();
    mSprite.setScale(mSprite.scaleX, origScaleY);
    mSprite.alpha = 1;
   }
  });
 }
 updateTargetSelectionIndicator(time = 0) {
  if (!this.targetSelectionSprite) return;
  if (this.selectedTargetId) {
   const mon = this.monsters.get(this.selectedTargetId);
   if (mon && mon.visible && !mon.isDying) {
    this.targetSelectionSprite.setVisible(true);
    this.targetSelectionSprite.clear();
    const rW = Math.max(36, (mon.displayWidth || 36) * 0.55);
    const rH = Math.max(16, rW * 0.45);
    const cx = mon.x;
    const cy = mon.y;
    const pulse = 1 + Math.sin((time || Date.now()) * 0.007) * 0.08;
    const effW = rW * pulse;
    const effH = rH * pulse;
    this.targetSelectionSprite.lineStyle(2, 0xd4af37, 0.95);
    this.targetSelectionSprite.strokeEllipse(cx, cy, effW, effH);
    const distY = effH * 0.5 + 4;
    const distX = effW * 0.5 + 4;
    this.targetSelectionSprite.fillStyle(0xe53e3e, 0.95);
    this.targetSelectionSprite.fillTriangle(cx - 3, cy - distY - 5, cx + 3, cy - distY - 5, cx, cy - distY);
    this.targetSelectionSprite.fillTriangle(cx - 3, cy + distY + 5, cx + 3, cy + distY + 5, cx, cy + distY);
    this.targetSelectionSprite.fillTriangle(cx - distX - 5, cy - 3, cx - distX - 5, cy + 3, cx - distX, cy);
    this.targetSelectionSprite.fillTriangle(cx + distX + 5, cy - 3, cx + distX + 5, cy + 3, cx + distX, cy);
    this.targetSelectionSprite.setDepth(mon.depth ? mon.depth - 1 : 99);
   } else {
    this.targetSelectionSprite.setVisible(false);
    this.selectedTargetId = null;
    if (this.combatTargetId === this.selectedTargetId) this.combatTargetId = null;
   }
  } else {
   this.targetSelectionSprite.setVisible(false);
  }
 }
 showAoETelegraph(x, y, radius, duration = 280, color = 0xd4af37) {
  if ((this._activeAoECount || 0) >= (this._maxActiveAoE || 4)) return;
  this._activeAoECount = (this._activeAoECount || 0) + 1;
  this.time.delayedCall(duration + 40, () => {
   this._activeAoECount = Math.max(0, (this._activeAoECount || 1) - 1);
  });
  const gfx = this.add.graphics().setDepth(6);
  gfx.setPosition(x, y);
  this.monsters.forEach((mon) => {
   if (mon.visible && !mon.isDying) {
    const d = Math.hypot(mon.x - x, mon.y - y);
    if (d <= radius + 24) {
     const monRing = this.add.graphics().setDepth(mon.depth ? mon.depth - 1 : 7);
     monRing.lineStyle(2, 0xff4444, 0.85);
     monRing.fillStyle(0xff2222, 0.22);
     const rW = Math.max(28, (mon.displayWidth || 32) * 0.52);
     monRing.fillEllipse(mon.x, mon.y, rW, rW * 0.45);
     monRing.strokeEllipse(mon.x, mon.y, rW, rW * 0.45);
     this.tweens.add({
      targets: monRing,
      alpha: 0,
      duration: Math.max(220, duration),
      onComplete: () => monRing.destroy()
     });
    }
   }
  });
  gfx.lineStyle(2, color, 0.85);
  gfx.fillStyle(color, 0.12);
  gfx.fillCircle(0, 0, radius);
  gfx.strokeCircle(0, 0, radius);
  gfx.setScale(0.35);
  this.tweens.add({
   targets: gfx,
   scale: 1.0,
   duration: Math.round(duration * 0.45),
   ease: "Quad.easeOut",
   onComplete: () => {
    this.tweens.add({
     targets: gfx,
     alpha: 0,
     duration: Math.round(duration * 0.55),
     ease: "Quad.easeIn",
     onComplete: () => gfx.destroy()
    });
   }
  });
 }
 updateTargetRing(x, y) {
  this.updateTargetSelectionIndicator();
 }
 castSkill(slot, targetSkillSlot = null) {
  if (!this.socket || this.isDead) return;
  if (slot === 10 || slot === 0) {
   window.dispatchEvent(new CustomEvent("toggle_inventory_intent"));
   return;
  }
  if (slot === 9) {
   window.dispatchEvent(new CustomEvent("quick_potion_intent"));
   return;
  }
  if (this.selectedTargetId && this.localPlayerSprite) {
   const targetMon = this.monsters.get(this.selectedTargetId);
   if (targetMon && targetMon.visible && !targetMon.isDying) {
    const dist = Math.hypot(targetMon.x - this.localPlayerSprite.x, targetMon.y - this.localPlayerSprite.y);
    const heroKey = this.localPlayer?.heroId || this.localPlayer?.sprite || "geralt";
    const skillMeta = window.uiManager?.currentHeroSkills?.[slot - 1];
    const skillRange = Number(skillMeta?.range) || ((heroKey === "lambert" && slot === 1) ? 380 : (Number(slot) === 1 ? 85 : 240));
    const maxRange = Math.max(skillRange, 100);
    if (dist > maxRange + 40) {
     this.showFloatingText(this.localPlayerSprite.x, this.localPlayerSprite.y - 40, "Alvo Fora de Alcance!", "#ffaa44", false);
     this.showAoETelegraph(this.localPlayerSprite.x, this.localPlayerSprite.y, maxRange, 350, 0xffaa44);
    }
   } else {
    this.selectedTargetId = null;
    this.autoAttackTargetId = null;
    if (this.targetSelectionSprite) this.targetSelectionSprite.setVisible(false);
   }
  }
  const pointer = this.input.activePointer;
  const worldPoint = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
  const isActivelyMoving = (this.cursors.left.isDown || this.wasd.A.isDown ||
      this.cursors.right.isDown || this.wasd.D.isDown ||
      this.cursors.up.isDown || this.wasd.W.isDown ||
      this.cursors.down.isDown || this.wasd.S.isDown ||
      this.mobileMove.normX !== 0 || this.mobileMove.normY !== 0);
  let aimX = null;
  let aimY = null;
  let aimAngle = null;
  let activeTargetId = null;
  if (this.selectedTargetId) {
   const targetMon = this.monsters.get(this.selectedTargetId);
   if (targetMon && targetMon.visible && !targetMon.isDying) {
    aimX = targetMon.x;
    aimY = targetMon.y;
    activeTargetId = this.selectedTargetId;
   }
  }
  if (!activeTargetId && this.localPlayerSprite && this.monsters?.size > 0) {
   const heroKey = this.localPlayer?.heroId || this.localPlayer?.sprite || "geralt";
   const skillMeta = window.uiManager?.currentHeroSkills?.[slot - 1];
   const searchR = Math.max(Number(skillMeta?.range) || ((heroKey === "lambert" && slot === 1) ? 380 : 240), 140) + 40;
   const fMap = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 };
   const faceAng = fMap[this.localPlayer?.facing || "down"] ?? 0;
   let bestId = null;
   let bestMon = null;
   let bestScore = Infinity;
   for (const [mId, mon] of this.monsters.entries()) {
    if (!mon || !mon.visible || mon.isDying) continue;
    const dP = Math.hypot(mon.x - this.localPlayerSprite.x, mon.y - this.localPlayerSprite.y);
    if (dP > searchR) continue;
    const ang = Math.atan2(mon.y - this.localPlayerSprite.y, mon.x - this.localPlayerSprite.x);
    let diff = Math.abs(ang - faceAng);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    const score = dP + (diff <= Math.PI * 0.45 ? 0 : 160);
    if (score < bestScore) {
     bestScore = score;
     bestId = mId;
     bestMon = mon;
    }
   }
   if (bestId && bestMon) {
    this.selectedTargetId = bestId;
    activeTargetId = bestId;
    aimX = bestMon.x;
    aimY = bestMon.y;
    if (this.targetSelectionSprite) {
     this.targetSelectionSprite.setPosition(bestMon.x, bestMon.y + 14);
     this.targetSelectionSprite.setVisible(true);
    }
   }
  }
  if (this.localPlayerSprite) {
   if (aimX !== null && aimY !== null) {
    const dx = aimX - this.localPlayerSprite.x;
    const dy = aimY - this.localPlayerSprite.y;
    aimAngle = Math.atan2(dy, dx);
    if (Math.abs(dx) > Math.abs(dy)) {
     this.localPlayer.facing = dx > 0 ? "right" : "left";
    } else if (Math.abs(dy) > 0.01) {
     this.localPlayer.facing = dy > 0 ? "down" : "up";
    }
   } else {
    const facing = this.localPlayer?.facing || "down";
    const projDist = 280;
    aimX = this.localPlayerSprite.x + (facing === "right" ? projDist : facing === "left" ? -projDist : 0);
    aimY = this.localPlayerSprite.y + (facing === "down" ? projDist : facing === "up" ? -projDist : 0);
    aimAngle = Math.atan2(aimY - this.localPlayerSprite.y, aimX - this.localPlayerSprite.x);
   }
   const spriteKey = this.localPlayer.sprite || "geralt";
   const isMage = ["keira", "yennefer", "triss"].includes(spriteKey);
   const atkKey = `${spriteKey}_atk_${this.localPlayer.facing}`;
   if (this.anims.exists(atkKey)) {
    this.isAttacking = true;
    this.localPlayerSprite.anims.play(atkKey, true);
    this.localPlayerSprite.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
     this.isAttacking = false;
     if (!this.localPlayer?.isMoving && this.localPlayerSprite) {
      if (this.localPlayerSprite.anims.isPlaying) {
      this.localPlayerSprite.anims.stop();
      }
      const neutralFrame = this.getNeutralFrame(spriteKey, this.localPlayer.facing || "down");
      this.localPlayerSprite.setFrame(neutralFrame);
     }
    });
   }
   if (Number(slot) === 1) {
    this.playWeaponSwing(this.localPlayerSprite, spriteKey, this.localPlayer.facing, {
     targetX: aimX !== null ? aimX : worldPoint.x,
     targetY: aimY !== null ? aimY : worldPoint.y,
     targetId: activeTargetId
    });
   }
  }
  const actualSlot = targetSkillSlot || window.uiManager?.hotbarSlotSkillMapping?.[slot] || slot;
  this.socket.emit("player_cast_skill", {
   slot: Number(actualSlot),
   targetData: {
    x: aimX !== null ? aimX : worldPoint.x,
    y: aimY !== null ? aimY : worldPoint.y,
    targetId: activeTargetId,
    angle: aimAngle,
    facing: this.localPlayer?.facing || "down"
   }
  });
 }
 handleSkillExecuted(data) {
  if (data.playerId === this.localPlayer?.id) {
   window.dispatchEvent(new CustomEvent("skill_cooldown_start", {
    detail: { slot: data.slot, cooldownMs: data.cooldownMs || 1000 }
   }));
  }
  if (data.movedPlayer && Number.isFinite(Number(data.x)) && Number.isFinite(Number(data.y))) {
   if (data.playerId === this.localPlayer?.id && this.localPlayerSprite) {
    this.tweens.add({
     targets: this.localPlayerSprite,
     x: Number(data.x),
     y: Number(data.y),
     duration: 95,
     ease: "Quad.easeOut",
     onUpdate: () => {
      if (this.localPlayerShadow && this.localPlayerSprite) {
      this.localPlayerShadow.setPosition(this.localPlayerSprite.x, this.localPlayerSprite.y);
      }
      if (this.localPlayerNameText && this.localPlayerSprite) {
      this.localPlayerNameText.x = this.localPlayerSprite.x;
      this.localPlayerNameText.y = this.localPlayerSprite.y - this.localPlayerSprite.displayHeight - 6;
      }
     },
     onComplete: () => {
      if (this.localPlayer) {
      this.localPlayer.x = Number(data.x);
      this.localPlayer.y = Number(data.y);
      }
     }
    });
   } else {
    const otherSprite = this.otherPlayers.get(data.playerId);
    if (otherSprite) {
     this.tweens.add({
      targets: otherSprite,
      x: Number(data.x),
      y: Number(data.y),
      duration: 95,
      ease: "Quad.easeOut"
     });
    }
   }
  }
  if (data.playerId === this.localPlayer?.id && this.localPlayerSprite) {
   if (data.castAnim === "lunge" && !data.movedPlayer) {
    if (Number(data.slot) !== 1) {
     const facing = this.localPlayer.facing || "down";
     const origX = this.localPlayerSprite.x;
     const origY = this.localPlayerSprite.y;
     let lungeDx = 0;
     let lungeDy = 0;
     if (facing === "up") lungeDy = -6;
     else if (facing === "down") lungeDy = 6;
     else if (facing === "left") lungeDx = -6;
     else if (facing === "right") lungeDx = 6;
     this.tweens.add({
      targets: this.localPlayerSprite,
      x: origX + lungeDx,
      y: origY + lungeDy,
      duration: 80,
      yoyo: true,
      onComplete: () => {
      if (this.localPlayerSprite) {
      this.localPlayerSprite.x = origX;
      this.localPlayerSprite.y = origY;
      }
      }
     });
    }
   } else if (data.castAnim === "spin") {
    this.tweens.add({
     targets: this.localPlayerSprite,
     angle: 360,
     duration: 250,
     onComplete: () => { this.localPlayerSprite.angle = 0; }
    });
   } else if (data.castAnim === "cast" || ["keira", "yennefer", "triss", "filippa", "fringilla"].includes(this.localPlayer?.sprite)) {
    const baseScale = this.getHeroScale(this.localPlayer?.sprite || "geralt");
    this.tweens.add({
     targets: this.localPlayerSprite,
     scaleX: baseScale * 1.06,
     scaleY: baseScale * 1.06,
     duration: 120,
     yoyo: true,
     ease: "Quad.easeOut",
     onComplete: () => {
      if (this.localPlayerSprite) {
      this.localPlayerSprite.setScale(baseScale);
      }
     }
    });
   }
  } else if (data.playerId && Number(data.slot) === 1) {
   const otherSprite = this.otherPlayers.get(data.playerId);
   if (otherSprite) {
    this.playWeaponSwing(otherSprite, otherSprite.heroKey || otherSprite.texture?.key, data.facing || "down", {
     targetX: data.targetX || data.x,
     targetY: data.targetY || data.y,
     targetId: data.targetId
    });
   }
  }
  const lowerSkillId = (data.skillId || "").toLowerCase();
  const isBasicAttack = (Number(data.slot) === 1);
  const rawImpactX = data.targetX || data.x;
  const rawImpactY = data.targetY || data.y;
  if (this.vfx) {
   if (isBasicAttack) {
    const sx = data.x || data.fromX || rawImpactX;
    const sy = (data.y || data.fromY || rawImpactY) - 18;
    const tx = data.targetX || sx;
    const ty = (data.targetY || sy) - 18;
    const isFireBasic = /triss|fire|igni|chama/i.test(`${lowerSkillId} ${data.skillName || ""} ${data.heroId || ""}`);
    const isArcaneBasic = /yennefer|keira|filippa|fringilla|raio|arcan|magic/i.test(`${lowerSkillId} ${data.skillName || ""} ${data.heroId || ""}`);
    const isRangedBasic = Math.hypot(tx - sx, ty - sy) > 55 || isFireBasic || isArcaneBasic;
    if (isRangedBasic) {
     const color = isFireBasic ? 0xff6b2b : (isArcaneBasic ? 0x9f7aea : 0xf6e05e);
     const orb = this.add.circle(sx, sy, isFireBasic ? 6 : 5, color, 0.92).setDepth(500);
     this.tweens.add({
      targets: orb,
      x: tx,
      y: ty,
      duration: 160,
      ease: "Linear",
      onComplete: () => {
      orb.destroy();
      const pop = this.add.circle(tx, ty, 9, color, 0.55).setDepth(500);
      this.tweens.add({ targets: pop, alpha: 0, scale: 1.5, duration: 130, onComplete: () => pop.destroy() });
      }
     });
    }
   } else {
    this.vfx.playSkillEffect(data);
   }
  }
  const rawAnimKey = data.vfx_key || data.animationId || "anim_slash";
  const resolvedAnimKey = this.anims.exists(rawAnimKey)
   ? rawAnimKey
   : (this.anims.exists("anim_hit") ? "anim_hit" : (this.anims.exists("anim_slash") ? "anim_slash" : null));
  const animKey = resolvedAnimKey || rawAnimKey;
  const animCleanKey = animKey.replace(/^anim_/, "");
  const animMeta = window.ANIMATIONS_MANIFEST?.[animCleanKey] || window.ANIMATIONS_MANIFEST?.[animKey] || {};
  const isUltimateSlot = Number(data.slot) === 8;
  if (resolvedAnimKey && this.anims.exists(resolvedAnimKey)) {
   let target = null;
   if (data.targetId) {
    target = this.monsters.get(data.targetId) || this.otherPlayers.get(data.targetId);
    if (!target && this.localPlayerSprite?.playerId === data.targetId) {
     target = this.localPlayerSprite;
    }
   }
   const targetHeight = target?.displayHeight || (target?.height ? target.height * (target.scaleY || 1) : 48);
   const centerY = rawImpactY - (targetHeight * 0.5);
   const facing = data.facing || this.localPlayer?.facing || "down";
   const isMelee = (animKey.includes("slash") || animKey.includes("hit") || animKey.includes("thrust") || animKey.includes("claw") || animKey.includes("heavy"));
   let dirOffX = 0;
   let dirOffY = 0;
   if (isMelee) {
    if (facing === "right") dirOffX = 18;
    else if (facing === "left") dirOffX = -18;
    else if (facing === "up") dirOffY = -18;
    else if (facing === "down") dirOffY = 18;
   }
   let basePosX = rawImpactX;
   let basePosY = centerY;
   const originMode = animMeta.origin || "target";
   if (originMode === "caster" || originMode === "caster_allies_area") {
    basePosX = data.x || rawImpactX;
    basePosY = (data.y || rawImpactY) - 24;
   } else if (originMode === "ground") {
    basePosX = rawImpactX;
    basePosY = rawImpactY;
   } else if (originMode === "allies_area") {
    basePosX = (data.x || rawImpactX) + 20;
    basePosY = (data.y || rawImpactY) - 24;
   }
   const finalOffX = Number(animMeta.offsetX || animMeta.offset_x) || 0;
   const finalOffY = Number(animMeta.offsetY || animMeta.offset_y) || 0;
   const finalX = basePosX + dirOffX + finalOffX;
   const finalY = basePosY + dirOffY + finalOffY;
   const animSprite = this.add.sprite(finalX, finalY, animKey);
   animSprite.setOrigin(0.5, 0.5);
   const vfxDepth = (target?.depth || (100 + Math.floor(finalY))) + 5;
   animSprite.setDepth(vfxDepth);
   if (animMeta.autoRotateToTarget || animMeta.auto_rotate_to_target) {
    const rad = Phaser.Math.Angle.Between(data.x || rawImpactX, data.y || rawImpactY, rawImpactX, rawImpactY);
    animSprite.setRotation(rad);
   } else if (animMeta.rotation) {
    animSprite.setAngle(Number(animMeta.rotation));
   }
   const metric = window.ANIMATION_METRICS?.[animCleanKey];
   const fw = metric?.frameWidth || 96;
   let targetScale = Number(animMeta.scale) || 0.65;
   if (!animMeta.scale) {
    if (fw >= 192) targetScale = 0.38;
    else if (fw <= 64) targetScale = 0.90;
    else targetScale = 0.65;
   }
   if (isBasicAttack) {
    targetScale *= 0.55;
    if (animSprite.anims) animSprite.anims.timeScale = 1.65;
   } else if (isUltimateSlot) {
    targetScale *= 1.35;
   }
   animSprite.setScale(targetScale);
   animSprite.play(resolvedAnimKey);
   animSprite.on("animationcomplete", () => animSprite.destroy());
   if (originMode === "caster_allies_area" && this.otherPlayers) {
    this.otherPlayers.forEach((other) => {
     const dist = Phaser.Math.Distance.Between(data.x, data.y, other.x, other.y);
     if (dist < 180) {
      const allyDepth = (other.depth || (100 + Math.floor(other.y))) + 5;
      const allySprite = this.add.sprite(other.x, other.y - 20, animKey);
      allySprite.setOrigin(0.5, 0.5).setDepth(allyDepth).setScale(targetScale * 0.85).setAlpha(0.8);
      allySprite.play(animKey);
      allySprite.on("animationcomplete", () => allySprite.destroy());
     }
    });
   }
  }
  if (data.events && data.events.length > 0) {
   const isLocalCaster = !data.casterId || data.casterId === this.localPlayer?.id || data.playerId === this.localPlayer?.id;
   const combatHits = data.events.filter(ev => ev.type === "combat_hit");
   if (isLocalCaster && combatHits.length >= 3) {
    this.showFloatingText(rawImpactX, rawImpactY - 48, `🎯 ${combatHits.length} ALVOS ATINGIDOS!`, "#f6e05e", true);
   }
   if (isLocalCaster && combatHits.length > 0) {
    const areaRadius = Math.max(70, combatHits.length > 1 ? 120 : 80);
    this.showAoETelegraph(rawImpactX, rawImpactY, areaRadius, 260, 0xd4af37);
   }
   for (const ev of data.events) {
    if (ev.type === "combat_hit") {
     const mSprite = this.monsters.get(ev.targetId);
     const monX = ev.x || mSprite?.x || rawImpactX;
     const monY = ev.y || mSprite?.y || rawImpactY;
     const isCurrentTarget = ev.targetId === this.selectedTargetId || ev.targetId === this.combatTargetId;
     const shouldShowDamage = Boolean(window.showAllDamageNumbers || isLocalCaster || isCurrentTarget || ev.targetId === this.localPlayer?.id);
     if (ev.intangible) {
      if (shouldShowDamage) this.showFloatingText(monX, monY - 25, "INTANGÍVEL!", "#b794f4", true);
      if (mSprite) {
      mSprite.setTint(0xb794f4);
      this.time.delayedCall(160, () => mSprite.clearTint());
      }
     } else if (ev.immune) {
      if (shouldShowDamage) this.showFloatingText(monX, monY - 25, "IMUNE", "#00d2ff", true);
      if (mSprite) {
      mSprite.setTint(0x00d2ff);
      this.time.delayedCall(160, () => mSprite.clearTint());
      }
     } else if (ev.isReflected) {
      if (shouldShowDamage) this.showFloatingText(monX, monY - 35, `REFLETIDO! -${ev.damage}`, "#ff79c6", true);
      if (this.localPlayerSprite && ev.targetId === this.localPlayer?.id) {
      this.localPlayerSprite.setTint(0xff79c6);
      this.time.delayedCall(150, () => this.localPlayerSprite.clearTint());
      }
     } else {
      if (shouldShowDamage) {
      const hitText = ev.isCrit ? `CRÍTICO! -${ev.damage}` : `-${ev.damage}`;
      const hitColor = ev.isCrit ? "#ecc94b" : "#ff3333";
      this.showFloatingText(monX, monY - 25, hitText, hitColor, ev.isCrit);
      }
      if (mSprite && mSprite.visible && !mSprite.isDying) {
      mSprite.setTint(0xffffff);
      this.time.delayedCall(50, () => {
      if (mSprite.visible && !mSprite.isDying) {
      mSprite.setTint(0xff2222);
      this.time.delayedCall(80, () => {
      if (!mSprite.isDying) mSprite.clearTint();
      });
      } else {
      mSprite.clearTint();
      }
      });
      const impactKey = this.anims.exists("anim_hit") ? "anim_hit" : (this.anims.exists("anim_slash") ? "anim_slash" : null);
      if (impactKey && (this._activeVfxCount || 0) < (this._maxActiveVfx || 24)) {
      this._activeVfxCount = (this._activeVfxCount || 0) + 1;
      const targetH = mSprite.displayHeight || 40;
      const hitVfx = this.add.sprite(monX, monY - targetH * 0.45, impactKey)
      .setOrigin(0.5, 0.5)
      .setDepth((mSprite.depth || 100) + 4)
      .setScale(0.65);
      hitVfx.play(impactKey);
      hitVfx.on("animationcomplete", () => {
      this._activeVfxCount = Math.max(0, (this._activeVfxCount || 1) - 1);
      hitVfx.destroy();
      });
      }
      }
     }
     if (ev.isDead) {
      this.handleMonsterDeath(ev.targetId, mSprite);
     }
    } else if (ev.type === "keira_dome") {
     const r = Math.max(120, Number(ev.radius || 135));
     const dur = Math.max(4000, Number(ev.durationMs || 8000));
     const cx = Number(ev.x ?? this.localPlayerSprite?.x ?? 0);
     const cy = Number(ev.y ?? this.localPlayerSprite?.y ?? 0);
     const dome = this.add.circle(cx, cy - 12, r, 0x63b3ed, 0.14).setDepth(95);
     dome.setStrokeStyle(3, 0x90cdf4, 0.85);
     const domeTween = this.tweens.add({
      targets: dome,
      alpha: { from: 0.9, to: 0.45 },
      duration: 700,
      yoyo: true,
      repeat: -1
     });
     this.time.delayedCall(dur, () => {
      domeTween?.stop?.();
      dome?.destroy?.();
     });
    } else if (ev.type === "debuff_applied") {
     const tgt = ev.playerId === this.localPlayer?.id ? this.localPlayerSprite : this.otherPlayers.get(ev.playerId);
     if (tgt) {
      const dbMap = {
      poison: { label: "☠️ ENVENENADO!", color: "#48bb78", tint: 0x48bb78 },
      bleed: { label: "🩸 SANGRANDO!", color: "#fc8181", tint: 0xe53e3e },
      burn: { label: "🔥 QUEIMANDO!", color: "#f6ad55", tint: 0xed8936 },
      slow: { label: "❄️ LENTO!", color: "#63b3ed", tint: 0x63b3ed }
      };
      const st = dbMap[ev.effect] || { label: `⚠️ ${String(ev.effect || "DEBUFF").toUpperCase()}`, color: "#fc8181", tint: 0xe53e3e };
      this.showFloatingText(tgt.x, tgt.y - 52, st.label, st.color, true);
      tgt.setTint?.(st.tint);
      this.time.delayedCall(600, () => {
      if (tgt?.active && !this.isDead) tgt.clearTint?.();
      });
     }
    } else if (ev.type === "player_dot") {
     const tgt = ev.playerId === this.localPlayer?.id ? this.localPlayerSprite : this.otherPlayers.get(ev.playerId);
     if (tgt) {
      const dotMap = {
      poison: { icon: "☠️", color: "#48bb78", tint: 0x48bb78 },
      bleed: { icon: "🩸", color: "#fc8181", tint: 0xe53e3e },
      burn: { icon: "🔥", color: "#f6ad55", tint: 0xed8936 }
      };
      const st = dotMap[ev.effect] || dotMap.poison;
      this.showFloatingText(tgt.x, tgt.y - 42, `-${ev.damage} ${st.icon}`, st.color, false);
      tgt.setTint?.(st.tint);
      this.time.delayedCall(350, () => {
      if (tgt?.active && !this.isDead) tgt.clearTint?.();
      });
     }
    } else if (ev.type === "heal") {
     const healTarget = ev.playerId === this.localPlayer?.id ? this.localPlayerSprite : (this.otherPlayers.get(ev.playerId) || { x: data.x, y: data.y });
     if (healTarget) {
      this.showFloatingText(healTarget.x, healTarget.y - 35, `+${ev.amount} HP`, "#48bb78", false);
     }
    } else if (ev.type === "teleport" && !data.movedPlayer) {
     const tpSprite = ev.playerId === this.localPlayer?.id ? this.localPlayerSprite : this.otherPlayers.get(ev.playerId);
     if (tpSprite && Number.isFinite(Number(ev.x)) && Number.isFinite(Number(ev.y))) {
      tpSprite.x = Number(ev.x);
      tpSprite.y = Number(ev.y);
     }
    } else if (ev.type === "player_transformed") {
     const targetSprite = ev.playerId === this.localPlayer?.id ? this.localPlayerSprite : this.otherPlayers.get(ev.playerId);
     if (targetSprite && ev.sprite && this.isSlicedSpriteReady(ev.sprite)) {
      targetSprite.setTexture(ev.sprite, 0);
      if (window.enableHeroMipmap) window.enableHeroMipmap(ev.sprite);
      const scale = this.getHeroScale(ev.sprite);
      targetSprite.setScale(scale);
      this.showFloatingText(targetSprite.x, targetSprite.y - 45, "TRANSFORMAÇÃO!", "#ff5555", true);
      targetSprite.setTint(0xff2222);
      this.time.delayedCall(300, () => targetSprite.clearTint());
     }
    }
   }
  }
 }
 handleCombatEvent(evt) {
  if (evt.type === "monster_attack") {
   const isLocal = !evt.targetPlayerId || evt.targetPlayerId === this.localPlayer?.id;
   const targetSprite = isLocal ? this.localPlayerSprite : this.otherPlayers.get(evt.targetPlayerId);
   if (isLocal) {
    if (evt.monsterId) {
     this.combatTargetId = evt.monsterId;
     this.lastCombatTime = Date.now();
    }
    if (this.localPlayerSprite) {
     if (evt.missed) {
      this.showFloatingText(this.localPlayerSprite.x, this.localPlayerSprite.y - 30, "ESQUIVA!", "#63b3ed", false);
     } else if (evt.absorbed && (!evt.damage || evt.damage <= 0)) {
      this.showFloatingText(this.localPlayerSprite.x, this.localPlayerSprite.y - 30, "ABSORVIDO!", "#ecc94b", false);
     } else {
      this.showFloatingText(this.localPlayerSprite.x, this.localPlayerSprite.y - 30, `-${evt.damage}`, "#ff3333", false);
      this.localPlayerSprite.setTint(0xff3333);
      this.time.delayedCall(120, () => this.localPlayerSprite.clearTint());
     }
    }
    const vignette = document.getElementById("witcher-vignette-overlay");
    if (vignette) {
     vignette.classList.add("damage-pulse");
     setTimeout(() => vignette.classList.remove("damage-pulse"), 160);
    }
   } else if (targetSprite) {
    if (window.showAllDamageNumbers) {
     this.showFloatingText(targetSprite.x, targetSprite.y - 30, `-${evt.damage}`, "#fc8181", false);
    }
    targetSprite.setTint(0xff3333);
    this.time.delayedCall(120, () => targetSprite.clearTint());
   }
   if (evt.monsterId && targetSprite) {
    const mSprite = this.monsters.get(evt.monsterId);
    if (mSprite && mSprite.visible && !mSprite.isDying) {
     const angle = Phaser.Math.Angle.Between(mSprite.x, mSprite.y, targetSprite.x, targetSprite.y);
     this.tweens.add({
      targets: mSprite,
      x: mSprite.x + Math.cos(angle) * 14,
      y: mSprite.y + Math.sin(angle) * 14,
      duration: 80,
      yoyo: true,
      ease: "Quad.easeOut"
     });
    }
    const skillVfx = (evt.vfx && this.anims.exists(evt.vfx)) ? evt.vfx : null;
    const clawAnim = skillVfx || (this.anims.exists("anim_claw") ? "anim_claw" : (this.anims.exists("anim_hit") ? "anim_hit" : "anim_slash"));
    if (clawAnim && this.anims.exists(clawAnim)) {
     const claw = this.add.sprite(targetSprite.x, targetSprite.y - 20, clawAnim)
      .setOrigin(0.5, 0.5)
      .setDepth(targetSprite.depth + 2)
      .setScale(0.7)
      .setTint(0xff4444);
     claw.play(clawAnim);
     claw.on("animationcomplete", () => claw.destroy());
    }
   }
  } else if (evt.type === "combat_hit") {
   if (evt.targetId) {
    this.combatTargetId = evt.targetId;
    this.lastCombatTime = Date.now();
   }
   if (this.anims.exists("anim_hit")) {
    const hitAnim = this.add.sprite(evt.x, evt.y - 24, "anim_hit").setOrigin(0.5, 0.5).setDepth((100 + Math.floor(evt.y)) + 5).setScale(0.65);
    hitAnim.play("anim_hit");
    hitAnim.on("animationcomplete", () => hitAnim.destroy());
   }
  }
 }
 handleEventActions(data) {
  if (data.actions) {
   for (const act of data.actions) {
    if (act.type === "show_text") {
     window.dispatchEvent(new CustomEvent("show_npc_dialog", {
      detail: { speaker: act.speaker, text: act.text }
     }));
    } else if (act.type === "open_market") {
     window.dispatchEvent(new CustomEvent("open_market_dialog"));
    } else if (act.type === "reward_received") {
     const gold = act.gold || 0;
     const exp = act.exp || 0;
     if (gold > 0) this.showFloatingText(this.localPlayerSprite.x, this.localPlayerSprite.y - 45, `+${gold} Coroas`, "#ecc94b", false);
     if (exp > 0) this.showFloatingText(this.localPlayerSprite.x, this.localPlayerSprite.y - 65, `+${exp} EXP`, "#63b3ed", false);
    } else if (act.type === "open_mail") {
     window.dispatchEvent(new CustomEvent("open_mail_dialog"));
    } else if (act.type === "teleport") {
     if (act.x !== undefined && act.y !== undefined && this.localPlayerSprite) {
      this.localPlayerSprite.x = act.x;
      this.localPlayerSprite.y = act.y;
      this.socket.emit("player_move_input", { x: act.x, y: act.y });
      this.showFloatingText(act.x, act.y - 30, "Teleportado!", "#8be9fd", false);
     }
    } else if (act.type === "heal") {
     const amt = act.amount || 100;
     this.showFloatingText(this.localPlayerSprite.x, this.localPlayerSprite.y - 35, `+${amt} HP (Restaurado)`, "#50fa7b", false);
     if (this.anims.exists("anim_heal")) {
      const hAnim = this.add.sprite(this.localPlayerSprite.x, this.localPlayerSprite.y, "anim_heal").setDepth((this.localPlayerSprite.depth || 100) + 5);
      hAnim.play("anim_heal");
      hAnim.on("animationcomplete", () => hAnim.destroy());
     }
    } else if (act.type === "play_anim") {
     const aKey = act.animKey || "anim_heal";
     if (this.anims.exists(aKey) && this.localPlayerSprite) {
      const aSpr = this.add.sprite(this.localPlayerSprite.x, this.localPlayerSprite.y, aKey).setDepth((this.localPlayerSprite.depth || 100) + 5);
      aSpr.play(aKey);
      aSpr.on("animationcomplete", () => aSpr.destroy());
     }
    }
   }
  }
 }
 showLevelUpAnimation(level) {
  if (!this.localPlayerSprite) return;
  const px = this.localPlayerSprite.x;
  const py = this.localPlayerSprite.y;
  if (this.anims.exists("anim_meditate")) {
   const aura = this.add.sprite(px, py - 10, "anim_meditate").setDepth((this.localPlayerSprite.depth || 100) + 5).setTint(0xffd700);
   aura.play("anim_meditate");
   aura.on("animationcomplete", () => aura.destroy());
  }
  const lvlText = this.add.text(px, py - 50, `⭐ LEVEL UP! NÍVEL ${level} ⭐`, {
   fontFamily: '"Cinzel", "MedievalSharp", Georgia, serif',
   fontSize: "14px",
   fontStyle: "bold",
   color: "#ffd700",
   stroke: "#000000",
   strokeThickness: 4,
   resolution: 3
  }).setOrigin(0.5).setDepth(60000);
  this.tweens.add({
   targets: lvlText,
   y: py - 95,
   scale: 1.25,
   alpha: 0,
   duration: 1800,
   ease: "Cubic.easeOut",
   onComplete: () => lvlText.destroy()
  });
  this.cameras.main.flash(300, 255, 215, 0, false);
 }
 cleanupBeforeHeroSwitch(nextPlayer = null) {
  if (this._activeWeaponOverlays) {
   for (const ov of this._activeWeaponOverlays) {
    if (ov && ov.active) ov.destroy();
   }
   this._activeWeaponOverlays.clear();
  }
  if (this.localPlayerSprite) {
   this.tweens.killTweensOf(this.localPlayerSprite);
   this.localPlayerSprite.angle = 0;
   this.localPlayerSprite._inBasicLunge = false;
   this.localPlayerSprite.anims?.stop();
  }
  this.isAttacking = false;
  this.autoAttackTargetId = null;
  this.clickMoveTarget = null;
  const idsToPurge = [this.localPlayer?.id, nextPlayer?.id].filter(Boolean);
  for (const pid of idsToPurge) {
   this._worldPlayersCache?.delete(pid);
   if (this.otherPlayers?.has(pid)) {
    const dup = this.otherPlayers.get(pid);
    if (dup.nameTag) dup.nameTag.destroy();
    if (dup.shadow) dup.shadow.destroy();
    dup.destroy();
    this.otherPlayers.delete(pid);
   }
  }
 }
 updateActiveWeaponOverlays() {
  if (!this._activeWeaponOverlays || this._activeWeaponOverlays.size === 0) return;
  for (const ov of this._activeWeaponOverlays) {
   if (!ov || !ov.active || !ov._ownerSprite || !ov._ownerSprite.active) {
    if (ov && ov.active) ov.destroy();
    this._activeWeaponOverlays.delete(ov);
    continue;
   }
   const owner = ov._ownerSprite;
   ov.setPosition(owner.x + (ov._offX || 0), owner.y + (ov._offY || -24));
   ov.setDepth(ov._facing === "up" ? (owner.depth - 1) : (owner.depth + 2));
  }
 }
 getBasicAttackStyle(heroKey) {
  const k = String(heroKey || "").replace(/^hero_/, "").toLowerCase();
  if (k === "olgierd") return "saber";
  if (["geralt", "ciri", "eskel", "letho", "cerys"].includes(k)) return "sword";
  if (["dandelion", "priscilla"].includes(k)) return "lute";
  if (["sigismund", "syanna", "vlodimir"].includes(k)) return "dagger";
  if (k === "lambert") return "bow";
  if (["regis", "morkvarg", "dettlaff"].includes(k)) return "claws";
  if (["zoltan", "hjalmar"].includes(k)) return "axe";
  return "magic";
 }
 ensureLpcWeaponAnims() {
  if (this._lpcWeaponAnimsReady) return;
  this._lpcWeaponAnimsReady = true;
  const defs = [
   { key: "lpc_sword",  cols: 6, fps: 26 },
   { key: "lpc_saber",  cols: 6, fps: 26 },
   { key: "lpc_dagger", cols: 8, fps: 36 },
   { key: "lpc_axe",    cols: 6, fps: 22 },
   { key: "lpc_bow",    cols: 8, fps: 32 }
  ];
  const rowDirs = ["up", "left", "down", "right"];
  for (const d of defs) {
   if (!this.textures.exists(d.key)) continue;
   for (let r = 0; r < 4; r++) {
    const animKey = `${d.key}_${rowDirs[r]}`;
    if (this.anims.exists(animKey)) continue;
    const start = r * d.cols;
    const end = start + d.cols - 1;
    this.anims.create({
     key: animKey,
     frames: this.anims.generateFrameNumbers(d.key, { start, end }),
     frameRate: d.fps,
     repeat: 0
    });
   }
  }
 }
 playWeaponSwing(heroSprite, heroKey, facing = "down", opts = {}) {
  if (!heroSprite || !heroSprite.active) return;
  this.ensureLpcWeaponAnims();
  const cleanKey = String(heroKey || "geralt").replace(/^hero_/, "").toLowerCase();
  const style = this.getBasicAttackStyle(cleanKey);
  const zoltanMult = 1.0;
  const dir = ["up", "left", "down", "right"].includes(facing) ? facing : "down";
  if (!heroSprite._inBasicLunge) {
   heroSprite._inBasicLunge = true;
   const nudgeX = dir === "left" ? -3 : (dir === "right" ? 3 : 0);
   const nudgeY = dir === "up" ? -3 : (dir === "down" ? 3 : 0);
   this.tweens.add({
    targets: heroSprite,
    x: heroSprite.x + nudgeX,
    y: heroSprite.y + nudgeY,
    duration: 65,
    ease: "Quad.easeOut",
    yoyo: true,
    onComplete: () => {
     if (heroSprite && heroSprite.active) heroSprite._inBasicLunge = false;
    }
   });
  }
  const originX = heroSprite.x;
  const originY = heroSprite.y - Math.round(24 * zoltanMult);
  let tx = Number(opts.targetX);
  let ty = Number(opts.targetY);
  if (opts.targetId) {
   const tgt = this.monsters?.get(opts.targetId) || this.otherPlayers?.get(opts.targetId);
   if (tgt && tgt.visible) {
    tx = tgt.x;
    ty = tgt.y - Math.round((tgt.displayHeight || 48) * 0.45);
   }
  }
  if (!Number.isFinite(tx) || !Number.isFinite(ty)) {
   const reach = (style === "bow" || style === "magic" || style === "lute") ? 140 : 32;
   tx = originX + (dir === "right" ? reach : dir === "left" ? -reach : 0);
   ty = originY + (dir === "down" ? reach : dir === "up" ? -reach : 0);
  }
  const aimRad = Math.atan2(ty - originY, tx - originX);
  const aimDeg = Phaser.Math.RadToDeg(aimRad);
  const lpcMap = {
   sword:  { tex: "lpc_sword",  scale: 0.72 * zoltanMult, offY: -24 * zoltanMult },
   saber:  { tex: "lpc_saber",  scale: 0.78 * zoltanMult, offY: -24 * zoltanMult },
   axe:    { tex: "lpc_axe",    scale: 0.72 * zoltanMult, offY: -24 * zoltanMult },
   dagger: { tex: "lpc_dagger", scale: 0.88 * zoltanMult, offY: -24 * zoltanMult },
   bow:    { tex: "lpc_bow",    scale: 0.88 * zoltanMult, offY: -24 * zoltanMult }
  };
  if (lpcMap[style]) {
   const cfg = lpcMap[style];
   const animKey = `${cfg.tex}_${dir}`;
   if (this.textures.exists(cfg.tex) && this.anims.exists(animKey)) {
    const wpnSpr = this.add.sprite(heroSprite.x, heroSprite.y + cfg.offY, cfg.tex, 0)
     .setOrigin(0.5, 0.5)
     .setScale(cfg.scale)
     .setDepth(dir === "up" ? (heroSprite.depth - 1) : (heroSprite.depth + 2));
    wpnSpr._ownerSprite = heroSprite;
    wpnSpr._offX = 0;
    wpnSpr._offY = cfg.offY;
    wpnSpr._facing = dir;
    if (!this._activeWeaponOverlays) this._activeWeaponOverlays = new Set();
    this._activeWeaponOverlays.add(wpnSpr);
    wpnSpr.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
     this._activeWeaponOverlays?.delete(wpnSpr);
     if (wpnSpr && wpnSpr.active) wpnSpr.destroy();
    });
    wpnSpr.play(animKey);
   }
   if (style === "bow") {
    const hasArrowTex = this.textures.exists("weapon_arrow");
    let arrow;
    if (hasArrowTex) {
     const af = this.textures.get("weapon_arrow").get(0);
     const isVert = af ? (af.height > af.width) : false;
     const aScale = (isVert ? 18 : 6) / Math.max(8, Number(af?.height || 18));
     arrow = this.add.image(originX, originY, "weapon_arrow")
      .setOrigin(0.5, 0.5)
      .setScale(aScale)
      .setDepth(heroSprite.depth + 4)
      .setAngle(isVert ? (aimDeg + 90) : aimDeg);
    } else {
     arrow = this.add.rectangle(originX, originY, 16, 2.5, 0xe2e8f0)
      .setDepth(heroSprite.depth + 4)
      .setAngle(aimDeg);
    }
    const dist = Math.hypot(tx - originX, ty - originY);
    const travelMs = Math.max(100, Math.min(220, Math.round(dist * 0.55)));
    this.tweens.add({
     targets: arrow,
     x: tx,
     y: ty,
     duration: travelMs,
     ease: "Linear",
     onComplete: () => arrow.destroy()
    });
   }
   return;
  }
  if (style === "lute") {
   const notes = ["♪", "♫", "♪"];
   notes.forEach((sym, i) => {
    const note = this.add.text(originX, originY, sym, {
     fontSize: "13px",
     fontStyle: "bold",
     color: "#ffd700",
     stroke: "#000000",
     strokeThickness: 2.5
    }).setOrigin(0.5).setDepth(heroSprite.depth + 4);
    this.tweens.add({
     targets: note,
     x: tx + (i - 1) * 8,
     y: ty - 6 + (i === 1 ? -7 : 5),
     alpha: { from: 1, to: 0 },
     scale: { from: 0.85, to: 1.25 },
     duration: 220,
     delay: i * 45,
     ease: "Quad.easeOut",
     onComplete: () => note.destroy()
    });
   });
   return;
  }
  if (style === "claws") {
   const cx = Math.hypot(tx - originX, ty - originY) < 90 ? tx : (originX + Math.cos(aimRad) * 24);
   const cy = Math.hypot(tx - originX, ty - originY) < 90 ? ty : (originY + Math.sin(aimRad) * 24);
   const clawGfx = this.add.graphics().setDepth(heroSprite.depth + 4);
   clawGfx.lineStyle(2, 0xdc2626, 0.9);
   for (const offset of [-5, 0, 5]) {
    clawGfx.beginPath();
    clawGfx.arc(cx + offset - 4, cy + 4, 14, -Math.PI * 0.65, -Math.PI * 0.1, false);
    clawGfx.strokePath();
   }
   this.tweens.add({
    targets: clawGfx,
    alpha: 0,
    duration: 160,
    ease: "Quad.easeOut",
    onComplete: () => clawGfx.destroy()
   });
   return;
  }
  const glow = this.add.circle(originX, originY, 5, 0x38bdf8, 0.75).setDepth(heroSprite.depth + 3);
  this.tweens.add({ targets: glow, scale: 1.5, alpha: 0, duration: 110, onComplete: () => glow.destroy() });
  const bolt = this.add.circle(originX, originY, 4.5, 0xc084fc, 0.95).setDepth(heroSprite.depth + 4);
  bolt.setStrokeStyle(1.5, 0xe0f2fe, 0.85);
  const dist = Math.hypot(tx - originX, ty - originY);
  const travelMs = Math.max(110, Math.min(210, Math.round(dist * 0.65)));
  this.tweens.add({
   targets: bolt,
   x: tx,
   y: ty,
   duration: travelMs,
   ease: "Quad.easeOut",
   onComplete: () => {
    const burst = this.add.circle(tx, ty, 5, 0x38bdf8, 0.65).setDepth(heroSprite.depth + 4);
    this.tweens.add({ targets: burst, scale: 1.9, alpha: 0, duration: 110, onComplete: () => burst.destroy() });
    bolt.destroy();
   }
  });
 }
 showFloatingText(x, y, text, color, isCrit) {
  const jitterX = x + (Math.random() * 24 - 12);
  const txt = this.add.text(jitterX, y, text, {
   fontFamily: '"Cinzel", "MedievalSharp", Georgia, serif',
   fontSize: isCrit ? "16px" : "13px",
   fontStyle: "bold",
   color,
   stroke: "#000000",
   strokeThickness: isCrit ? 4 : 3,
   resolution: 3
  }).setOrigin(0.5).setDepth(60000).setScale(0.7);
  this.tweens.add({
   targets: txt,
   scale: isCrit ? 1.35 : 1.15,
   duration: 80,
   ease: "Back.easeOut",
   onComplete: () => {
    this.tweens.add({
     targets: txt,
     y: y - 38,
     scale: 1.0,
     alpha: 0,
     duration: 750,
     ease: "Quad.easeOut",
     onComplete: () => txt.destroy()
    });
   }
  });
 }
 toggleDebugCollisionOverlay() {
  if (!this.localPlayer?.isAdmin) return;
  this.debugCollisionActive = !this.debugCollisionActive;
  if (!this.debugCollisionActive) {
   if (this.debugCollisionGfx) {
    this.debugCollisionGfx.clear();
    this.debugCollisionGfx.setVisible(false);
   }
   if (this.debugCollisionText) this.debugCollisionText.setVisible(false);
   return;
  }
  this.renderDebugCollisionOverlay();
 }
 renderDebugCollisionOverlay() {
  if (!this.debugCollisionActive) return;
  if (!this.debugCollisionGfx) {
   this.debugCollisionGfx = this.add.graphics().setDepth(99990);
  }
  if (!this.debugCollisionText) {
   this.debugCollisionText = this.add.text(12, 92, "", {
    fontSize: "12px",
    fontFamily: "Consolas, monospace",
    color: "#f6e05e",
    backgroundColor: "rgba(0,0,0,0.75)",
    padding: { x: 8, y: 4 }
   }).setScrollFactor(0).setDepth(99991);
  }
  const g = this.debugCollisionGfx;
  g.clear().setVisible(true);
  const cols = Array.isArray(this.collisionGrid) ? this.collisionGrid : [];
  const w = this.collisionGridWidth || this.currentMapWidth || 43;
  const h = this.collisionGridHeight || this.currentMapHeight || 24;
  const tileSize = 32;
  g.fillStyle(0xff3333, 0.28);
  g.lineStyle(1, 0xff6666, 0.45);
  for (let y = 0; y < h; y++) {
   for (let x = 0; x < w; x++) {
    if (cols[y * w + x] === 1) {
     g.fillRect(x * tileSize, y * tileSize, tileSize, tileSize);
     g.strokeRect(x * tileSize, y * tileSize, tileSize, tileSize);
    }
   }
  }
  const me = this.localPlayerSprite || this.localPlayer;
  if (me) {
   g.lineStyle(2, 0x48bb78, 0.9);
   g.strokeCircle(me.x, me.y, 14);
   this.debugCollisionText.setVisible(true).setText(
    `DEBUG COLISÃO HD (F9) | Mapa: ${this.currentMapId || "?"} (${w}x${h}) | Tile: (${Math.floor(me.x / 32)}, ${Math.floor(me.y / 32)}) | Px: (${Math.round(me.x)}, ${Math.round(me.y)})`
   );
  }
 }
}
```

```js
// FILE: public/js/scenes/BootScene.js (L1-L448)
export class BootScene extends Phaser.Scene {
 constructor() {
  super({ key: "BootScene" });
 }
 preload() {
  this.load.maxParallelDownloads = 6;
  if (window.WitcherLoading) {
   window.WitcherLoading.show({
    title: "Carregando o Universo The Witcher...",
    subtitle: "Baixando mapas HD, spritesheets animados e magias arcanas..."
   });
  }
  const ASSET_VER = "20261206";
  this.load.image("pomarbranco", `/assets/maps/pomarbranco.png?v=${ASSET_VER}`);
  this.load.image("encruzilhadadopomar", `/assets/maps/encruzilhadadopomar.png?v=${ASSET_VER}`);
  this.load.spritesheet("system_weapons1", "/assets/system/Weapons1.png", {
   frameWidth: 96,
   frameHeight: 64
  });
  const weaponTypes = ["sword", "axe", "dagger", "lute", "bow", "arrow"];
  for (const wt of weaponTypes) {
   this.load.image(`weapon_${wt}`, `/assets/weapons/${wt}.png?v=${ASSET_VER}`);
  }
  const manifest = window.SPRITES_MANIFEST || {};
  const loadedKeys = new Set();
  const CORE_BOOT_KEYS = new Set([
   "geralt", "yennefer", "triss", "ciri", "dandelion", "lambert", "eskel", "zoltan", "shani", "keira", "cerys",
   "vesemir", "hathori", "gaunter", "avalach", "vivaldi", "tomira", "vernonroche", "ves", "arminho", "crach", "baraosangrento",
   "lobo", "afogador", "grifo", "rato", "ovelha"
  ]);
  for (const [key, s] of Object.entries(manifest)) {
   if (!s || !s.url) continue;
   const pureKey = key.replace(/^hero_/, "");
   if (!CORE_BOOT_KEYS.has(key) && !CORE_BOOT_KEYS.has(pureKey)) continue;
   if (key.startsWith("hero_") && manifest[pureKey]) continue;
   const fw = s.frameWidth || (s.cols === 3 ? 48 : 32);
   const fh = s.frameHeight || 48;
   this.load.spritesheet(key, `${s.url}?v=${ASSET_VER}`, {
    frameWidth: fw,
    frameHeight: fh
   });
   loadedKeys.add(key);
  }
  const defaultHeroKeys = [
   "geralt", "triss", "ciri", "yennefer", "keira",
   "dandelion", "lambert", "eskel", "zoltan", "shani"
  ];
  for (const key of defaultHeroKeys) {
   if (!loadedKeys.has(key)) {
    const isHd = ["geralt", "triss", "ciri", "yennefer", "keira", "dandelion", "lambert", "eskel", "zoltan", "shani"].includes(key);
    const fw = isHd ? 256 : 48;
    const fh = isHd ? 256 : 48;
    this.load.spritesheet(key, `/sprites_padronizados/${key}.png?v=${Date.now()}`, {
     frameWidth: fw,
     frameHeight: fh
    });
    this.load.spritesheet(`hero_${key}`, `/sprites_padronizados/${key}.png?v=${Date.now()}`, {
     frameWidth: fw,
     frameHeight: fh
    });
   }
  }
  const defaultMonsterKeys = [
   "endriuga", "canoleta", "liche", "aparicao", "damadapeste",
   "afogador", "lobo", "bruxaquatica", "urso", "grifo",
   "rato", "porco", "galinha", "ovelha", "gato", "vaca", "cachorro"
  ];
  for (const mKey of defaultMonsterKeys) {
   if (!loadedKeys.has(mKey)) {
    const meta = manifest[mKey];
    const fw = meta?.frameWidth || 256;
    const fh = meta?.frameHeight || 256;
    this.load.spritesheet(mKey, `/sprites_padronizados/${mKey}.png?v=${Date.now()}`, {
     frameWidth: fw,
     frameHeight: fh
    });
    loadedKeys.add(mKey);
   }
  }
  this.load.spritesheet("skeleton", "/assets/sprites/browserquest/skeleton.png", { frameWidth: 64, frameHeight: 64 });
  this.load.spritesheet("goblin", "/assets/sprites/browserquest/goblin.png", { frameWidth: 64, frameHeight: 64 });
  this.load.spritesheet("ogre", "/assets/sprites/browserquest/ogre.png", { frameWidth: 64, frameHeight: 64 });
  this.load.spritesheet("deathknight", "/assets/sprites/browserquest/deathknight.png", { frameWidth: 84, frameHeight: 84 });
  const BASE_ANIMATION_METRICS = {
   slash: { frameWidth: 192, frameHeight: 192, totalFrames: 5, scale: 0.38 },
   song: { frameWidth: 192, frameHeight: 192, totalFrames: 15, scale: 0.38 },
   lightning: { frameWidth: 96, frameHeight: 96, totalFrames: 10, scale: 0.65 },
   meditate: { frameWidth: 96, frameHeight: 96, totalFrames: 10, scale: 0.65 },
   arcane: { frameWidth: 96, frameHeight: 96, totalFrames: 10, scale: 0.65 }
  };
  const animManifest = window.ANIMATIONS_MANIFEST || {};
  const animMetrics = { ...BASE_ANIMATION_METRICS };
  for (const [key, meta] of Object.entries(animManifest)) {
   animMetrics[key] = {
    frameWidth: meta.frameWidth || meta.cell_w || 96,
    frameHeight: meta.frameHeight || meta.cell_h || 96,
    totalFrames: meta.totalFrames || meta.frame_count || 10,
    scale: meta.scale || ((meta.frameWidth || meta.cell_w) >= 192 ? 0.38 : 0.65)
   };
  }
  window.ANIMATION_METRICS = animMetrics;
  const animNames = ["slash", "song", "lightning", "meditate", "arcane"];
  for (const anim of animNames) {
   const metric = animMetrics[anim] || { frameWidth: 96, frameHeight: 96 };
   this.load.spritesheet(`anim_${anim}`, `/assets/animations/${anim}.png`, {
    frameWidth: metric.frameWidth,
    frameHeight: metric.frameHeight
   });
  }
  for (const [key, meta] of Object.entries(animManifest)) {
   if (!animNames.includes(key)) {
    this.load.spritesheet(`anim_${key}`, meta.url || meta.file || `/assets/animations/${key}.png`, {
     frameWidth: meta.frameWidth,
     frameHeight: meta.frameHeight
    });
   }
  }
  this.load.on("progress", (value) => {
   if (window.WitcherLoading) {
    window.WitcherLoading.progress(Math.round(value * 85));
   }
  });
 }
 create() {
  const manifest = window.SPRITES_MANIFEST || {};
  const registerAnim = (key, pattern = "4x4") => {
   if (!this.textures.exists(key)) return;
   const cleanKey = key.replace(/^hero_/, "");
   const animPrefixes = [key];
   if (cleanKey !== key) animPrefixes.push(cleanKey);
   else animPrefixes.push(`hero_${cleanKey}`);
   if (pattern === "1x1") {
    const dirs = ["down", "left", "right", "up"];
    for (const pfx of animPrefixes) {
     for (const d of dirs) {
      if (!this.anims.exists(`${pfx}_idle_${d}`)) {
      this.anims.create({
      key: `${pfx}_idle_${d}`,
      frames: this.anims.generateFrameNumbers(key, { frames: [0] }),
      frameRate: 1,
      repeat: -1
      });
      }
      if (!this.anims.exists(`${pfx}_walk_${d}`)) {
      this.anims.create({
      key: `${pfx}_walk_${d}`,
      frames: this.anims.generateFrameNumbers(key, { frames: [0] }),
      frameRate: 1,
      repeat: -1
      });
      }
     }
    }
    return;
   }
   if (pattern === "3x4") {
    const dirs = [
     { name: "down", frames: [0, 1, 2, 1], idle: 1, atk: [0, 2, 1] },
     { name: "left", frames: [3, 4, 5, 4], idle: 4, atk: [3, 5, 4] },
     { name: "right", frames: [6, 7, 8, 7], idle: 7, atk: [6, 8, 7] },
     { name: "up", frames: [9, 10, 11, 10], idle: 10, atk: [9, 11, 10] }
    ];
    for (const pfx of animPrefixes) {
     for (const d of dirs) {
      if (!this.anims.exists(`${pfx}_walk_${d.name}`)) {
      this.anims.create({
      key: `${pfx}_walk_${d.name}`,
      frames: this.anims.generateFrameNumbers(key, { frames: d.frames }),
      frameRate: 7,
      repeat: -1
      });
      }
      if (!this.anims.exists(`${pfx}_idle_${d.name}`)) {
      this.anims.create({
      key: `${pfx}_idle_${d.name}`,
      frames: this.anims.generateFrameNumbers(key, { frames: [d.idle] }),
      frameRate: 1,
      repeat: -1
      });
      }
      if (!this.anims.exists(`${pfx}_atk_${d.name}`)) {
      this.anims.create({
      key: `${pfx}_atk_${d.name}`,
      frames: this.anims.generateFrameNumbers(key, { frames: d.atk }),
      frameRate: 12,
      repeat: 0
      });
      }
     }
    }
   } else {
    const cleanK = String(key || "").replace(/^hero_/, "").toLowerCase();
    let dirs;
    if (cleanK === "liche") {
     dirs = [
      { name: "down",  frames: [0, 1, 3],       idle: 1,  atk: [0, 1, 3] },
      { name: "left",  frames: [4, 6, 7],       idle: 4,  atk: [4, 6, 7] },
      { name: "right", frames: [9, 10, 11],     idle: 9,  atk: [9, 10, 11] },
      { name: "up",    frames: [12, 13, 14, 15], idle: 13, atk: [12, 13, 14] }
     ];
     if (!this.anims.exists("liche_teleport")) {
      this.anims.create({
      key: "liche_teleport",
      frames: this.anims.generateFrameNumbers(key, { frames: [2, 5, 8] }),
      frameRate: 8,
      repeat: 0
      });
     }
    } else if (cleanK === "necroso") {
     dirs = [
      { name: "down",  frames: [0, 1, 2],    idle: 1,  atk: [0, 1, 2] },
      { name: "left",  frames: [4, 5, 6, 7], idle: 5,  atk: [4, 5, 6] },
      { name: "right", frames: [8, 9, 10],   idle: 9,  atk: [8, 9, 10] },
      { name: "up",    frames: [12, 13, 14], idle: 13, atk: [12, 13, 14] }
     ];
     if (!this.anims.exists("necroso_critical")) {
      this.anims.create({
      key: "necroso_critical",
      frames: this.anims.generateFrameNumbers(key, { frames: [3, 11, 15, 11] }),
      frameRate: 7,
      repeat: -1
      });
     }
    } else {
     const idleCol = 1;
     dirs = [
      { name: "down", frames: [0, 1, 2, 3], idle: 0 * 4 + idleCol, atk: [0, 1, 2, 0] },
      { name: "left", frames: [4, 5, 6, 7], idle: 1 * 4 + idleCol, atk: [4, 5, 6, 4] },
      { name: "right", frames: [8, 9, 10, 11], idle: 2 * 4 + idleCol, atk: [8, 9, 10, 8] },
      { name: "up", frames: [12, 13, 14, 15], idle: 3 * 4 + idleCol, atk: [12, 13, 14, 12] }
     ];
    }
    for (const pfx of animPrefixes) {
     for (const d of dirs) {
      if (!this.anims.exists(`${pfx}_walk_${d.name}`)) {
      this.anims.create({
      key: `${pfx}_walk_${d.name}`,
      frames: this.anims.generateFrameNumbers(key, { frames: d.frames }),
      frameRate: 7,
      repeat: -1
      });
      }
      if (!this.anims.exists(`${pfx}_idle_${d.name}`)) {
      this.anims.create({
      key: `${pfx}_idle_${d.name}`,
      frames: this.anims.generateFrameNumbers(key, { frames: [d.idle] }),
      frameRate: 1,
      repeat: -1
      });
      }
      if (!this.anims.exists(`${pfx}_atk_${d.name}`)) {
      this.anims.create({
      key: `${pfx}_atk_${d.name}`,
      frames: this.anims.generateFrameNumbers(key, { frames: d.atk }),
      frameRate: 12,
      repeat: 0
      });
      }
     }
    }
   }
  };
  for (const [key, s] of Object.entries(manifest)) {
   registerAnim(key, s.pattern);
   if (s.category === "hero" || ["geralt", "triss", "ciri", "yennefer", "keira", "dandelion", "lambert", "eskel", "zoltan", "shani"].includes(key)) {
    registerAnim(`hero_${key.replace(/^hero_/, "")}`, s.pattern);
   }
  }
  const defaultHeroKeys = [
   "geralt", "triss", "ciri", "yennefer", "keira",
   "dandelion", "lambert", "eskel", "zoltan", "shani"
  ];
  for (const key of defaultHeroKeys) {
   registerAnim(key, manifest[key]?.pattern || "4x4");
   registerAnim(`hero_${key}`, manifest[key]?.pattern || "4x4");
  }
  const allMonsterKeys = [
   "endriuga", "canoleta", "liche", "aparicao", "damadapeste",
   "afogador", "lobo", "bruxaquatica", "urso", "grifo",
   "rato", "porco", "galinha", "ovelha", "gato", "vaca", "cachorro"
  ];
  for (const mKey of allMonsterKeys) {
   registerAnim(mKey, manifest[mKey]?.pattern || "4x4");
  }
  const enableHeroMipmap = (texKey) => {
   const game = window.game || this.game;
   if (!game || !game.textures || !game.textures.exists(texKey)) return;
   const tex = game.textures.get(texKey);
   if (!tex || !tex.source) return;
   if (window.SPRITES_MANIFEST?.[texKey]?.filter === "nearest") {
    tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
    return;
   }
   const gl = game.renderer?.gl;
   for (const src of tex.source) {
    if (!src) continue;
    const w = src.width;
    const h = src.height;
    const isPot = (w & (w - 1)) === 0 && (h & (h - 1)) === 0 && w > 0 && h > 0;
    if (gl && src.glTexture?.webGLTexture) {
     const prevTex = gl.getParameter(gl.TEXTURE_BINDING_2D);
     gl.bindTexture(gl.TEXTURE_2D, src.glTexture.webGLTexture);
     if (isPot) {
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      src.glTexture.minFilter = gl.LINEAR_MIPMAP_LINEAR;
      src.glTexture.magFilter = gl.LINEAR;
     } else {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      src.glTexture.minFilter = gl.LINEAR;
      src.glTexture.magFilter = gl.LINEAR;
     }
     gl.bindTexture(gl.TEXTURE_2D, prevTex || null);
     game.renderer?.resetTextures?.();
    } else {
     tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
    }
   }
  };
  window.enableHeroMipmap = enableHeroMipmap;
  const rpgMakerAnimals = new Set(["porco", "vaca", "rato", "galinha", "ovelha", "gato", "cachorro", "vizima_full_map"]);
  for (const [key, s] of Object.entries(manifest)) {
   if (rpgMakerAnimals.has(key)) {
    if (this.textures.exists(key)) this.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST);
   } else {
    enableHeroMipmap(key);
    const heroKey = `hero_${key.replace(/^hero_/, "")}`;
    enableHeroMipmap(heroKey);
   }
  }
  enableHeroMipmap("geralt");
  enableHeroMipmap("hero_geralt");
  const allTextures = this.textures.list || {};
  for (const [texKey, tex] of Object.entries(allTextures)) {
   if (!tex) continue;
   if (rpgMakerAnimals.has(texKey)) {
    tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
   } else if (!texKey.startsWith("__")) {
    tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
   }
  }
  const animMetrics = window.ANIMATION_METRICS || {};
  const registeredAnimKeys = new Set(Object.keys(animMetrics));
  for (const name of ["slash", "heavy_slash", "hit", "fire", "lightning", "heal", "aard", "quen", "yrden", "axii", "arrow", "blink", "whirl", "vines", "song", "ice", "meditate", "arcane"]) {
   registeredAnimKeys.add(name);
  }
  for (const anim of registeredAnimKeys) {
   const animKey = `anim_${anim}`;
   if (this.textures.exists(animKey)) {
    const metric = animMetrics[anim] || { totalFrames: 10 };
    const endFrame = Math.max(0, (metric.totalFrames || 10) - 1);
    if (!this.anims.exists(animKey)) {
     this.anims.create({
      key: animKey,
      frames: this.anims.generateFrameNumbers(animKey, { start: 0, end: endFrame }),
      frameRate: 16,
      repeat: 0
     });
    }
   }
  }
  if (this.textures.exists("system_weapons1")) {
   this.anims.create({
    key: "weapon_sword_swing",
    frames: this.anims.generateFrameNumbers("system_weapons1", { frames: [6, 7, 8] }),
    frameRate: 15,
    repeat: 0
   });
   this.anims.create({
    key: "weapon_axe_swing",
    frames: this.anims.generateFrameNumbers("system_weapons1", { frames: [18, 19, 20] }),
    frameRate: 15,
    repeat: 0
   });
  }
  if (window.WitcherLoading) {
   window.WitcherLoading.progress(100);
   setTimeout(() => {
    window.WitcherLoading.hide();
   }, 500);
  }
  console.log("[BootScene] Spritesheets universais (3x4 e 4x4) e animações carregadas com sucesso.");
  this.scene.start("GameScene");
 }
}
```

```js
// FILE: public/js/ui/LoadingScreen.js (L1-L263)
export class LoadingScreen {
 constructor() {
  this.container = null;
  this.progressBarFill = null;
  this.progressPercent = null;
  this.titleEl = null;
  this.subtitleEl = null;
  this.tipEl = null;
  this.tips = [
   "DICA: O sinal de Igni é altamente eficaz contra monstros vulneráveis ao fogo.",
   "DICA: Lembre-se de aplicar óleos em suas espadas antes de enfrentar feras poderosas.",
   "DICA: O sinal de Quen absorve dano vital e pode salvar sua vida em momentos críticos.",
   "DICA: Monstros comuns são neutros e só atacam quando agredidos. Evite puxar muitos ao mesmo tempo.",
   "DICA: O Leiloeiro na vila permite comprar e vender itens raros entre jogadores.",
   "DICA: Verifique seu Correio na caixa vermelha para resgatar vendas do mercado e recompensas.",
   "DICA: Meditar restaura completamente sua vida e energia quando você estiver fora de combate.",
   "DICA: Ciri possui o Lampejo, permitindo atravessar obstáculos e surpreender inimigos."
  ];
  this.tipIndex = 0;
  this.tipTimer = null;
  this.injectStyles();
  this.initDOM();
 }
 injectStyles() {
  if (document.getElementById("witcher-loading-styles")) return;
  const style = document.createElement("style");
  style.id = "witcher-loading-styles";
  style.textContent = `
   .loading-screen-overlay {
    position: fixed;
    inset: 0;
    z-index: 9999999;
    display: flex;
    align-items: center;
    justify-content: center;
    background: radial-gradient(circle at center, #1c1510 0%, #0a0806 100%);
    transition: opacity 0.4s ease-out;
    opacity: 1;
   }
   .loading-screen-overlay.hidden {
    opacity: 0;
    pointer-events: none;
    display: none;
   }
   .loading-bg-backdrop {
    position: absolute;
    inset: 0;
    background-image: url('/assets/bg_loading.png');
    background-size: cover;
    background-position: center;
    opacity: 0.35;
    filter: blur(2px);
   }
   .loading-content-box {
    position: relative;
    z-index: 2;
    display: flex;
    flex-direction: column;
    align-items: center;
    max-width: 620px;
    width: 90%;
    text-align: center;
   }
   .loading-box-frame {
    background: rgba(18, 14, 10, 0.94);
    border: 2px solid #705335;
    border-radius: 8px;
    padding: 24px 32px;
    width: 100%;
    box-shadow: 0 10px 40px rgba(0,0,0,0.8), inset 0 0 30px rgba(112,83,53,0.15);
    display: flex;
    flex-direction: column;
    align-items: center;
   }
   .loading-wolf-medallion {
    font-size: 2.4rem;
    margin-bottom: 8px;
    filter: drop-shadow(0 0 10px rgba(236, 201, 75, 0.5));
    animation: wolfPulse 2s infinite alternate;
   }
   @keyframes wolfPulse {
    0% { transform: scale(1); filter: drop-shadow(0 0 6px rgba(236,201,75,0.4)); }
    100% { transform: scale(1.08); filter: drop-shadow(0 0 16px rgba(236,201,75,0.8)); }
   }
   .loading-main-title {
    color: #ecc94b;
    font-family: 'Cinzel', serif, Georgia;
    font-size: 1.35rem;
    margin: 0 0 6px 0;
    letter-spacing: 1px;
    text-shadow: 0 2px 8px rgba(0,0,0,0.8);
   }
   .loading-sub-title {
    color: #cbd5e0;
    font-size: 0.85rem;
    margin: 0 0 18px 0;
   }
   .sword-progress-container {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 8px;
    position: relative;
   }
   .sword-hilt {
    font-size: 1.3rem;
   }
   .sword-blade-track {
    flex: 1;
    height: 14px;
    background: #0a0806;
    border: 1px solid #705335;
    border-radius: 7px;
    overflow: hidden;
    position: relative;
   }
   .sword-blade-fill {
    height: 100%;
    background: linear-gradient(90deg, #9ae6b4, #48bb78, #ecc94b);
    border-radius: 7px;
    transition: width 0.3s ease;
   }
   .sword-runes-layer {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: space-around;
    font-size: 0.65rem;
    color: rgba(255,255,255,0.25);
    pointer-events: none;
   }
   .sword-wolf-runner {
    font-size: 1.1rem;
   }
   .loading-percent-text {
    color: #ecc94b;
    font-weight: bold;
    font-size: 0.85rem;
    margin-top: 8px;
   }
   .loading-tips-box {
    margin-top: 14px;
    background: rgba(14, 10, 8, 0.85);
    border: 1px solid #4a3828;
    border-radius: 6px;
    padding: 10px 16px;
    display: flex;
    gap: 10px;
    align-items: center;
    color: #f6e05e;
    font-size: 0.8rem;
    width: 100%;
    box-sizing: border-box;
   }
  `;
  document.head.appendChild(style);
 }
 initDOM() {
  let el = document.getElementById("witcher-loading-screen");
  if (!el) {
   el = document.createElement("div");
   el.id = "witcher-loading-screen";
   el.className = "loading-screen-overlay hidden";
   el.innerHTML = ``;
   document.body.appendChild(el);
  }
  this.container = el;
  this.progressBarFill = el.querySelector("#loading-bar-fill");
  this.progressPercent = el.querySelector("#loading-percent");
  this.titleEl = el.querySelector("#loading-title");
  this.subtitleEl = el.querySelector("#loading-subtitle");
  this.tipEl = el.querySelector("#loading-tip-text");
 }
 show({ title = "Entrando em Pomar Branco...", subtitle = "Carregando o Mundo..." } = {}) {
  if (this._hideTimer) {
   clearTimeout(this._hideTimer);
   this._hideTimer = null;
  }
  this._shownAt = Date.now();
  if (this.titleEl) this.titleEl.innerText = title;
  if (this.subtitleEl) this.subtitleEl.innerText = subtitle;
  this.progress(0);
  this.container.classList.remove("hidden");
  if (this.tipTimer) clearInterval(this.tipTimer);
  this.tipTimer = setInterval(() => {
   this.tipIndex = (this.tipIndex + 1) % this.tips.length;
   if (this.tipEl) this.tipEl.innerText = this.tips[this.tipIndex];
  }, 4500);
 }
 progress(percent) {
  const p = Math.max(0, Math.min(100, Math.round(percent)));
  if (this.progressBarFill) this.progressBarFill.style.width = `${p}%`;
  if (this.progressPercent) this.progressPercent.innerText = `${p}%`;
 }
 setText(title, subtitle) {
  if (this.titleEl && title) this.titleEl.innerText = title;
  if (this.subtitleEl && subtitle) this.subtitleEl.innerText = subtitle;
 }
 hide() {
  if (this._hideTimer) {
   clearTimeout(this._hideTimer);
   this._hideTimer = null;
  }
  if (this.failsafeTimer) {
   clearTimeout(this.failsafeTimer);
   this.failsafeTimer = null;
  }
  this.progress(100);
  const elapsed = Date.now() - (this._shownAt || 0);
  const waitMs = Math.max(0, 600 - elapsed);
  const finishHide = () => {
   this._hideTimer = null;
   this.container.classList.add("hidden");
   if (this.tipTimer) {
    clearInterval(this.tipTimer);
    this.tipTimer = null;
   }
  };
  if (waitMs > 0) {
   this._hideTimer = setTimeout(finishHide, waitMs);
  } else {
   finishHide();
  }
 }
}
window.WitcherLoading = new LoadingScreen();
```

```js
// FILE: public/js/main.js (L1-L138)
try {
 const RESET_EPOCH = "20261206_zero_v1";
 if (localStorage.getItem("witcher_reset_epoch") !== RESET_EPOCH) {
  localStorage.clear();
  sessionStorage.clear();
  localStorage.setItem("witcher_reset_epoch", RESET_EPOCH);
 }
} catch {}
import { GAME_CONFIG } from "./config.js";
import { BootScene } from "./scenes/BootScene.js";
import { GameScene } from "./scenes/GameScene.js";
import { UIManager } from "./ui/UIManager.js";
import "./ui/LoadingScreen.js";
const socket = io(window.location.origin, {
 transports: ["websocket", "polling"],
 reconnection: true,
 reconnectionAttempts: Infinity,
 reconnectionDelay: 1000,
 reconnectionDelayMax: 5000,
 timeout: 20000
});
const uiManager = new UIManager(socket);
window.uiManager = uiManager;
try {
 const resp = await fetch("/api/sprites/manifest");
 window.SPRITES_MANIFEST = await resp.json();
} catch (e) {
 window.SPRITES_MANIFEST = {};
}
try {
 const respAnim = await fetch("/api/animations/manifest");
 window.ANIMATIONS_MANIFEST = await respAnim.json();
} catch (e) {
 window.ANIMATIONS_MANIFEST = {};
}
const config = {
 ...GAME_CONFIG,
 scene: [BootScene, GameScene]
};
const game = new Phaser.Game(config);
window.__witcherGame = game;
let _resizeDebounce = null;
const handleViewportResize = () => {
 if (_resizeDebounce) clearTimeout(_resizeDebounce);
 _resizeDebounce = setTimeout(() => {
  const w = Math.max(320, window.innerWidth || document.documentElement.clientWidth || 844);
  const h = Math.max(240, window.innerHeight || document.documentElement.clientHeight || 390);
  if (game?.scale?.resize) {
   game.scale.resize(w, h);
  }
  const gs = game?.scene?.getScene?.("GameScene");
  if (gs && gs._sceneCreated && gs.cameras?.main) {
   gs.cameras.main.setViewport(0, 0, w, h);
   if (gs.localPlayerSprite) {
    gs.cameras.main.startFollow(gs.localPlayerSprite, true, 0.12, 0.12);
   }
  }
 }, 150);
};
window.addEventListener("resize", handleViewportResize);
window.addEventListener("orientationchange", handleViewportResize);
socket.on("join_success", (data) => {
 if (uiManager._joinTimeout) {
  clearTimeout(uiManager._joinTimeout);
  uiManager._joinTimeout = null;
 }
 console.log(`[MMO] Entrada confirmada como ${data.player.name} (${data.player.heroId}).`);
 const regionElem = document.getElementById("minimap-region");
 if (regionElem) {
  regionElem.textContent = (data.map && data.map.name) ? data.map.name.toUpperCase() : "POMAR BRANCO";
 }
 uiManager.setupHotbar(data.skills, data.player.heroId);
 if (window.WitcherLoading) {
  window.WitcherLoading.show({
   title: `Entrando em ${(data.map && data.map.name) ? data.map.name : "Pomar Branco"}...`,
   subtitle: "Carregando mapa, eventos, NPCs e sprites..."
  });
 }
 window.__pendingJoinData = {
  socket,
  player: data.player,
  map: data.map,
  chests: data.chests || []
 };
 const gameScene = game.scene.getScene("GameScene");
 if (gameScene && gameScene._sceneCreated) {
  window.__pendingJoinData = null;
  gameScene.setSocket(socket, data.player, data.map, data.chests || []);
  game.scene.bringToTop("GameScene");
 } else {
  const bootScene = game.scene.getScene("BootScene");
  const bootRunning = Boolean(bootScene && bootScene.sys?.isActive?.());
  if (!bootRunning) {
   game.scene.start("GameScene");
  }
 }
 uiManager.localPlayerState = Object.assign(uiManager.localPlayerState || {}, data.player);
 uiManager.updatePlayerStats(data.player);
 uiManager.updateCharacterSheet(data.player);
 if (data.inventory) {
  uiManager.inventory = data.inventory;
  uiManager.renderInventory(data.inventory);
 }
 uiManager.characterQuestProgress = {};
 uiManager.initQuestSocketEvents?.();
 uiManager.renderMiniQuestTracker();
 socket.emit("quest_sync");
});
```