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
          parsed = JSON.parse(row.published_data || row.draft_data);
        } catch {
          parsed = null;
        }

        const mapScale = Number(row.map_scale) || 1.0;
        let baseW = row.width > 200 ? row.width : (row.width * 32 || 1024);
        let baseH = row.height > 200 ? row.height : (row.height * 32 || 768);
        let wPx = Math.round(baseW * mapScale);
        let hPx = Math.round(baseH * mapScale);
        let sX = Math.round((row.spawn_x || Math.floor(baseW / 2)) * mapScale);
        let sY = Math.round((row.spawn_y || Math.floor(baseH / 2)) * mapScale);
        if (!sX || !sY || sX >= wPx || sY >= hPx || sX < 16 || sY < 16) {
          sX = Math.floor(wPx / 2);
          sY = Math.floor(hPx / 2);
        }

        if (parsed && typeof parsed === "object") {
          parsed.bgm = row.bgm_url || parsed.bgm || "";
          parsed.map_scale = mapScale;
        }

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
          mapScale: mapScale,
          map_scale: mapScale,
          spawnX: sX,
          spawnY: sY,
          ambientTheme: row.ambient_theme || "forest",
          bgmUrl: row.bgm_url || parsed?.bgm || null,
          version: row.version || 1,
          isTestOnly: !!row.is_test_only,
          isDefaultSpawn: !!row.is_default_spawn,
          collisionGrid: grid,
          collisionGridWidth: tileW,
          collisionGridHeight: tileH,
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
    const DOMESTIC_FAUNA = new Set(["ovelha", "vaca", "porco", "galinha", "gato", "rato", "cachorro"]);

    for (const [mapId, mapInfo] of this.maps.entries()) {
      if (!mapInfo.data || !mapInfo.data.spawns) continue;
      const isCombatMap = String(mapId).toLowerCase().includes("tarrafa");

      for (const sp of mapInfo.data.spawns) {
        if (!sp.monsterId) continue; // Pula NPCs que estão nos spawns
        if (isCombatMap && DOMESTIC_FAUNA.has(String(sp.monsterId).toLowerCase())) {
          continue; // Nunca spawna fauna doméstica em mapas de combate (ex: Ilha Tarrafa)
        }
        const monCount = sp.count || 1;
        const template = gameData.monsters.get(sp.monsterId);

        const mapScale = mapInfo.mapScale || 1.0;
        for (let i = 0; i < monCount; i++) {
          const monId = `mon_${mapId}_${count++}`;
          const angle = Math.random() * Math.PI * 2;
          const dist = Math.random() * (sp.radius ? (sp.radius > 10 ? sp.radius : sp.radius * 32) : 20) * mapScale;
          const baseX = (sp.tileX !== undefined ? (sp.tileX * 32 + 16) : (sp.x > 100 ? sp.x : (sp.x * 32 + 16))) * mapScale;
          const baseY = (sp.tileY !== undefined ? (sp.tileY * 32 + 16) : (sp.y > 100 ? sp.y : (sp.y * 32 + 16))) * mapScale;
          const rawX = baseX + Math.cos(angle) * dist;
          const rawY = baseY + Math.sin(angle) * dist;
          const freePos = this.findNearestWalkable(mapId, rawX, rawY, 12);

          const monster = new Monster(monId, sp.monsterId, freePos.x, freePos.y, mapId, template, this);
          this.engine.monsters.set(monId, monster);
        }
      }
    }

    console.log(`[MapManager] ${this.engine.monsters.size} instâncias de monstros criadas nos mapas.`);
  }

  findNearestWalkable(mapId, worldX, worldY, maxRadiusTiles = 12) {
    const map = this.getMap(mapId);
    if (!map || !map.collisionGrid) {
      return { x: Math.round(worldX), y: Math.round(worldY) };
    }
    const stride = map.collisionGridWidth;
    const maxRows = map.collisionGridHeight;
    const clampedX = Math.max(24, Math.min(map.width - 24, worldX));
    const clampedY = Math.max(24, Math.min(map.height - 24, worldY));

    if (!this.isBlocked(mapId, clampedX, clampedY)) {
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
            return { x: tx * 32 + 16, y: ty * 32 + 16 };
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
      const res = await db.execute("SELECT * FROM npcs WHERE is_active = 1");
      for (const row of res.rows) {
        let shopItems = [];
        let dialogueData = {};
        try { shopItems = JSON.parse(row.shop_items || "[]"); } catch {}
        try { dialogueData = JSON.parse(row.dialogue_data || "{}"); } catch {}

        const npcId = row.id;
        const mapScale = this.getMap(row.map_id)?.mapScale || 1.0;
        const x = Math.round((Number(row.x) || 500) * mapScale);
        const y = Math.round((Number(row.y) || 500) * mapScale);

        this.npcs.set(npcId, {
          id: npcId,
          npcId: npcId,
          name: row.name,
          title: row.title,
          sprite: row.sprite,
          scale: Number(row.scale) || 0.24,
          facing: row.facing || "down",
          mapId: row.map_id,
          x,
          y,
          baseX: x,
          baseY: y,
          targetX: x,
          targetY: y,
          behavior: row.behavior || "fixed",
          roleType: row.role_type || "dialogue",
          interactionRadius: Number(row.interaction_radius) || 60,
          wanderRadius: 96 * mapScale,
          moveSpeed: 35,
          nextMoveTime: Date.now() + 1500 + Math.random() * 3000,
          isMoving: false,
          shopItems,
          dialogueData
        });
      }

      // Também carrega NPCs definidos diretamente nos spawns dos mapas (se não constarem na tabela npcs)
      for (const [mapId, mapInfo] of this.maps.entries()) {
        if (!mapInfo.data?.spawns) continue;
        const mapScale = mapInfo.mapScale || 1.0;
        for (const sp of mapInfo.data.spawns) {
          if (sp.type === "npc" || sp.npcId) {
            const sid = sp.id || sp.npcId;
            if (!this.npcs.has(sid)) {
              const sx = Math.round((sp.tileX !== undefined ? (sp.tileX * 32 + 16) : (sp.x > 100 ? sp.x : (sp.x * 32 + 16))) * mapScale);
              const sy = Math.round((sp.tileY !== undefined ? (sp.tileY * 32 + 16) : (sp.y > 100 ? sp.y : (sp.y * 32 + 16))) * mapScale);
              this.npcs.set(sid, {
                id: sid,
                npcId: sp.npcId || sid,
                name: sp.name || "NPC",
                title: sp.title || "",
                sprite: sp.sprite || "gaunter",
                scale: Number(sp.scale) || 0.24,
                facing: sp.facing || "down",
                mapId: mapId,
                x: sx,
                y: sy,
                baseX: sx,
                baseY: sy,
                targetX: sx,
                targetY: sy,
                behavior: sp.behavior || "fixed",
                roleType: sp.role_type || "dialogue",
                interactionRadius: 60,
                wanderRadius: (sp.radius ? sp.radius * 32 : 96) * mapScale,
                moveSpeed: 35,
                nextMoveTime: Date.now() + 1500 + Math.random() * 3000,
                isMoving: false,
                shopItems: [],
                dialogueData: {}
              });
            }
          }
        }
      }

      console.log(`[MapManager] ${this.npcs.size} entidades de NPC ativas no motor autoritativo.`);
    } catch (err) {
      console.error("[MapManager] Erro ao carregar NPCs:", err.message);
    }
  }

  async syncWorldDataFromDB(type = "all", mapId = null) {
    try {
      console.log(`[MapManager] Sincronização autoritativa Hot-Reload (DB -> RAM): type=${type}, mapId=${mapId}`);
      if (type === "maps" || type === "draft" || type === "publish" || type === "all") {
        await this.loadAllMaps();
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
}
