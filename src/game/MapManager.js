import { db } from "../db/client.js";
import { Monster } from "./Monster.js";
import { gameData } from "./GameData.js";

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
      this.maps.clear();

      for (const row of res.rows) {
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

  populateMonstersFromMaps() {
    this.engine.monsters.clear();
    let count = 1;

    for (const [mapId, mapInfo] of this.maps.entries()) {
      if (!mapInfo.data || !Array.isArray(mapInfo.data.spawns) || mapInfo.data.spawns.length === 0) continue;

      const mapScale = mapInfo.mapScale || 1.0;
      for (const sp of mapInfo.data.spawns) {
        if (!sp || !sp.monsterId) continue; // Pula NPCs que estão nos spawns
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
      this.npcs.clear();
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

      // Transmite evento de atualização em tempo real para os clientes conectados
      const payload = { type, mapId, timestamp: Date.now() };
      if (mapId && this.engine.io) {
        this.engine.io.to(mapId).emit("world_data_updated", payload);
      } else if (this.engine.io) {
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
