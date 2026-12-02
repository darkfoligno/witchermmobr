import fs from "fs";
import path from "path";
import { db } from "../../db/client.js";
import { saveUploadedMedia, upsertMediaManifest } from "../../storage/mediaStorage.js";
import { MapDataSchema, validateWithSchema } from "../../security/schemas.js";
import { validateBase64Upload, sanitizeSafeKey, safeResolveInside } from "../../security/uploadValidator.js";

// =========================================================================
// HELPER PARA DETECTAR DIMENSÕES DE IMAGENS DE PARALLAX (PNG, WEBP, JPEG)
// =========================================================================
function getImageDimensions(filePath) {
  try {
    const buf = fs.readFileSync(filePath);
    // PNG: 0x89 50 4E 47
    if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4E && buf[3] === 0x47) {
      return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
    }
    // WebP: RIFF .... WEBP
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
    // JPEG: 0xFF 0xD8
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
  // 8. EDITOR DE MAPAS & TILESETS
  
  // Listar Imagens Prontas para Parallax Mapping em /public/assets/maps/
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
          // Prioriza webp no topo da listagem para alta performance
          if (a.isWebp && !b.isWebp) return -1;
          if (!a.isWebp && b.isWebp) return 1;
          return a.filename.localeCompare(b.filename);
        });

      res.json(imageFiles);
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // Upload Direto do PC para a pasta /public/assets/maps/ (Parallax Mapping)
  router.post("/maps/upload-parallax", checkAdminAuth, async (req, res) => {
    try {
      const { filename, base64Data, type } = req.body;
      if (!filename || !base64Data) {
        return res.status(400).json({ ok: false, error: "Nome de arquivo e dados base64 são obrigatórios." });
      }

      // 1.8 Validação de magic bytes, MIME real, bloqueio de SVG/script e limite de 15MB
      const upCheck = validateBase64Upload(base64Data, { kind: "image", maxBytes: 15 * 1024 * 1024 });
      if (!upCheck.ok) {
        return res.status(400).json({ ok: false, error: upCheck.error });
      }
      const cleanKey = sanitizeSafeKey(filename, "map");
      const cleanName = `${cleanKey}${upCheck.ext}`;
      const buffer = upCheck.buffer;

      const mapsDir = path.join(rootDir, "public", "assets", "maps");
      if (!fs.existsSync(mapsDir)) fs.mkdirSync(mapsDir, { recursive: true });

      const targetPath = safeResolveInside(mapsDir, cleanName);
      if (!targetPath) return res.status(400).json({ ok: false, error: "Nome de arquivo inválido." });
      fs.writeFileSync(targetPath, buffer);

      // Se não for webp, gera automaticamente uma versão webp de alta qualidade (quality=92)
      let webpFilename = null;
      if (!cleanName.endsWith(".webp")) {
        try {
          const targetWebpPath = safeResolveInside(mapsDir, `${cleanKey}.webp`);
          if (targetWebpPath) {
            await runHeavyTask(() => execFileAsync("python", ["-c", "import sys; from PIL import Image; Image.open(sys.argv[1]).save(sys.argv[2], 'WEBP', quality=92, method=6)", targetPath, targetWebpPath], { timeout: 20000 }));
            if (fs.existsSync(targetWebpPath)) {
              webpFilename = `${cleanKey}.webp`;
            }
          }
        } catch (webpErr) {
          console.warn("[Upload Parallax] Aviso ao converter para WebP:", webpErr.message);
        }
      }

      const dims = getImageDimensions(targetPath);
      const cols = Math.ceil(dims.width / 32);
      const rows = Math.ceil(dims.height / 32);

      res.json({
        ok: true,
        filename: webpFilename || cleanName,
        originalFilename: cleanName,
        webpFilename: webpFilename,
        url: `/assets/maps/${webpFilename || cleanName}`,
        width: dims.width,
        height: dims.height,
        cols,
        rows,
        type: type || "ground",
        message: `Imagem '${cleanName}' salva com sucesso em /public/assets/maps/ (${dims.width}x${dims.height}px - ${cols}x${rows} tiles)${webpFilename ? ` e versão WebP otimizada gerada (${webpFilename})!` : '!'}`
      });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // 0.2 UPLOAD DIRETO DE MAPA HD (.png / .jpg / .jfif / .webp) VIA ADMIN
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

      // Executa scripts/process_map.py (somente geração de arquivos png/webp/json)
      const processScript = path.join(rootDir, "scripts", "process_map.py");
      try {
        await runHeavyTask(() => execFileAsync("python", [processScript, "--input", rawTempPath, "--map-id", cleanId, "--map-name", cleanMapName], { cwd: rootDir, encoding: "utf8", timeout: 60000 }));
      } catch (pyErr) {
        console.error("[Upload HD Map] Erro ao executar process_map.py:", pyErr.message);
        return res.status(500).json({ ok: false, error: `Falha ao processar mapa HD com Python: ${pyErr.message}` });
      } finally {
        try { if (fs.existsSync(rawTempPath)) fs.unlinkSync(rawTempPath); } catch (_) {}
      }

      // Lê o JSON gerado pelo script e grava no banco via libSQL (local/Turso) com draft_data + published_data + map_versions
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

      // Recarrega todos os mapas no MapManager autoritativo do MMO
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

  // 0.3 GERENCIAMENTO DE MÚSICA AMBIENTE (BGM)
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

      // Atualiza na tabela maps do SQLite
      await db.execute({
        sql: "UPDATE maps SET bgm_url = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
        args: [bgm_url || null, mapId]
      });

      // Atualiza também dentro dos JSONs draft_data e published_data se existirem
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

      // Atualiza no arquivo JSON estático do mapa se existir
      const mapJsonPath = path.join(rootDir, "public", "assets", "maps", `${mapId}.json`);
      if (fs.existsSync(mapJsonPath)) {
        try {
          const mJson = JSON.parse(fs.readFileSync(mapJsonPath, "utf8"));
          mJson.bgm = bgm_url || "";
          fs.writeFileSync(mapJsonPath, JSON.stringify(mJson, null, 2), "utf8");
        } catch (e) {}
      }

      // Recarrega MapManager autoritativo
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

  // Atualizar Propriedades, Renomear ou Salvar Dados Completos do Mapa
  router.put("/maps/:id", checkAdminAuth, async (req, res) => {
    try {
      const { name, ambient_theme, draft_data, mapData, publish, data } = req.body;
      const targetData = draft_data || mapData || data;
      
      if (targetData) {
        // 1.2 Validação Zod do JSON de mapa (rejeita com 400 se inválido ou muito profundo)
        const mapCheck = validateWithSchema(MapDataSchema, targetData, 4 * 1024 * 1024);
        if (!mapCheck.ok) {
          return res.status(400).json({ ok: false, error: `Dados de mapa inválidos: ${mapCheck.error}` });
        }
        const dataObj = mapCheck.value || {};
        const mapScale = req.body.map_scale !== undefined ? parseFloat(req.body.map_scale) : (dataObj.map_scale !== undefined ? parseFloat(dataObj.map_scale) : null);
        if (mapScale !== null && !isNaN(mapScale)) {
          dataObj.map_scale = mapScale;
        }
        const rawW = dataObj.width ? dataObj.width : null;
        const rawH = dataObj.height ? dataObj.height : null;
        const widthPx = rawW ? (rawW > 200 ? rawW : rawW * 32) : null;
        const heightPx = rawH ? (rawH > 200 ? rawH : rawH * 32) : null;

        let spawnX = dataObj.playerSpawn?.x || (dataObj.spawn_x ? parseInt(dataObj.spawn_x, 10) : null);
        let spawnY = dataObj.playerSpawn?.y || (dataObj.spawn_y ? parseInt(dataObj.spawn_y, 10) : null);
        if (widthPx && heightPx) {
          if (!spawnX || !spawnY || spawnX >= widthPx || spawnY >= heightPx || spawnX < 16 || spawnY < 16) {
            spawnX = Math.floor(widthPx / 2);
            spawnY = Math.floor(heightPx / 2);
            dataObj.playerSpawn = { x: spawnX, y: spawnY, tileX: Math.floor(spawnX / 32), tileY: Math.floor(spawnY / 32) };
          }
        }
        const dataStr = JSON.stringify(dataObj);

        // Sempre publica se publish for true ou omitido para garantir sincronização total com o MMO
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
      if (gameEngine.io) {
        const updatedMap = gameEngine.mapManager.getMap(req.params.id);
        gameEngine.io.emit("map_collision_updated", {
          mapId: req.params.id,
          map: updatedMap?.data,
          mapScale: updatedMap?.mapScale || 1.0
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
      
      const rawW = dataObj.width ? dataObj.width : null;
      const rawH = dataObj.height ? dataObj.height : null;
      const widthPx = rawW ? (rawW > 200 ? rawW : rawW * 32) : null;
      const heightPx = rawH ? (rawH > 200 ? rawH : rawH * 32) : null;

      let spawnX = dataObj.playerSpawn?.x || (dataObj.spawn_x ? parseInt(dataObj.spawn_x, 10) : null);
      let spawnY = dataObj.playerSpawn?.y || (dataObj.spawn_y ? parseInt(dataObj.spawn_y, 10) : null);
      if (widthPx && heightPx) {
        if (!spawnX || !spawnY || spawnX >= widthPx || spawnY >= heightPx || spawnX < 16 || spawnY < 16) {
          spawnX = Math.floor(widthPx / 2);
          spawnY = Math.floor(heightPx / 2);
          dataObj.playerSpawn = { x: spawnX, y: spawnY, tileX: Math.floor(spawnX / 32), tileY: Math.floor(spawnY / 32) };
        }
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
      const mapRes = await db.execute({ sql: "SELECT draft_data, version FROM maps WHERE id = ? LIMIT 1", args: [req.params.id] });
      if (mapRes.rows.length === 0) return res.status(404).json({ ok: false, error: "Mapa não encontrado." });
      const row = mapRes.rows[0];
      const newVersion = (row.version || 1) + 1;
      
      let widthPx = null;
      let heightPx = null;
      let spawnX = null;
      let spawnY = null;
      try {
        const dObj = JSON.parse(row.draft_data || "{}");
        if (dObj.width && dObj.height) {
          widthPx = dObj.width > 200 ? dObj.width : dObj.width * 32;
          heightPx = dObj.height > 200 ? dObj.height : dObj.height * 32;
        }
        if (dObj.playerSpawn) {
          spawnX = dObj.playerSpawn.x;
          spawnY = dObj.playerSpawn.y;
        }
        if (widthPx && heightPx) {
          if (!spawnX || !spawnY || spawnX >= widthPx || spawnY >= heightPx || spawnX < 16 || spawnY < 16) {
            spawnX = Math.floor(widthPx / 2);
            spawnY = Math.floor(heightPx / 2);
          }
        }
      } catch (e) {}

      await db.execute({
        sql: `UPDATE maps 
              SET published_data = draft_data, 
                  width = COALESCE(?, width), 
                  height = COALESCE(?, height), 
                  spawn_x = COALESCE(?, spawn_x), 
                  spawn_y = COALESCE(?, spawn_y), 
                  version = ?, 
                  updated_at = CURRENT_TIMESTAMP 
              WHERE id = ?`,
        args: [widthPx, heightPx, spawnX, spawnY, newVersion, req.params.id]
      });

      // Fase 2 (Item 2.9): Versionamento de mapas — grava snapshot em map_versions e mantém últimas 20 versões
      const versionId = `mv_${req.params.id}_v${newVersion}_${Date.now()}`;
      await db.execute({
        sql: `INSERT INTO map_versions (id, map_id, version, data, created_by) VALUES (?, ?, ?, ?, ?)`,
        args: [versionId, req.params.id, newVersion, row.draft_data || "{}", req.adminUser?.username || "admin"]
      });
      await db.execute({
        sql: `DELETE FROM map_versions WHERE map_id = ? AND id NOT IN (
                SELECT id FROM map_versions WHERE map_id = ? ORDER BY version DESC, created_at DESC LIMIT 20
              )`,
        args: [req.params.id, req.params.id]
      });

      if (gameEngine && gameEngine.mapManager) {
        await gameEngine.mapManager.syncWorldDataFromDB("publish", req.params.id);
      }
      if (gameEngine.io) {
        const updatedMap = gameEngine.mapManager.getMap(req.params.id);
        gameEngine.io.emit("map_collision_updated", {
          mapId: req.params.id,
          map: updatedMap?.data,
          mapScale: updatedMap?.mapScale || 1.0
        });
      }
      res.json({ ok: true, version: newVersion, versionId, message: `Mapa publicado com sucesso na versão ${newVersion}!` });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // Fase 2 (Item 2.9): Listar versões publicadas e fazer rollback de mapa
  // Fase 4D: Teste de alcançabilidade (BFS) do mapa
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
      // Fase 3.5 (Item D): Preserva colocações atuais de NPCs ao fazer rollback para snapshots antigos (pré-005)
      let restoredDataStr = snap.data || "{}";
      try {
        const curMapRes = await db.execute({ sql: "SELECT published_data, draft_data FROM maps WHERE id = ? LIMIT 1", args: [mapId] });
        const curRaw = curMapRes.rows[0]?.published_data || curMapRes.rows[0]?.draft_data || "{}";
        const curObj = JSON.parse(curRaw);
        const snapObj = JSON.parse(restoredDataStr);
        if (!Array.isArray(snapObj.spawns)) snapObj.spawns = [];
        const curNpcPlacements = (Array.isArray(curObj.spawns) ? curObj.spawns : []).filter((s) => s && (s.type === "npc" || s.npcId));
        const existingNpcIds = new Set(snapObj.spawns.filter((s) => s && (s.type === "npc" || s.npcId)).map((s) => s.npcId || s.id));
        for (const npcSp of curNpcPlacements) {
          const nid = npcSp.npcId || npcSp.id;
          if (!existingNpcIds.has(nid)) {
            snapObj.spawns.push(npcSp);
          }
        }
        restoredDataStr = JSON.stringify(snapObj);
      } catch (_) {}

      await db.execute({
        sql: `UPDATE maps SET draft_data = ?, published_data = ?, version = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
        args: [restoredDataStr, restoredDataStr, snap.version, mapId]
      });
      if (gameEngine && gameEngine.mapManager) {
        await gameEngine.mapManager.syncWorldDataFromDB("publish", mapId);
        await gameEngine.mapManager.syncWorldDataFromDB("npcs", mapId);
      }

      // Fase 2.5 (Item F): Transmite colisão/spawns atualizados ao vivo e realoca jogadores dentro de bloco via findNearestWalkable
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


  // Excluir Mapa do Mundo (Item 2.8: Bloqueia exclusão se houver referências ativas)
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

  // Tornar Ponto Inicial / Spawn Principal do Jogo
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

  // Forçar Teletransporte de TODOS os jogadores online para um mapa específico
  router.post("/maps/:id/teleport-all", checkAdminAuth, async (req, res) => {
    try {
      const mapId = req.params.id;
      const targetMap = gameEngine.mapManager.getMap(mapId);
      if (!targetMap) {
        return res.status(404).json({ ok: false, error: `Mapa '${mapId}' não encontrado.` });
      }

      // Calcula centro ou spawn livre de colisão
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


  // TILESET DEFINITIONS & 16-BIT FLAGS DO RPG MAKER
  router.get("/tilesets/rpgmaker-definitions", checkAdminAuth, async (req, res) => {
    try {
      const result = await db.execute("SELECT id, name, image_url, columns, tile_size, mode, tileset_names, flags FROM tilesets ORDER BY id ASC");
      res.json(result.rows.map(r => ({
        ...r,
        tileset_names: r.tileset_names ? JSON.parse(r.tileset_names) : [],
        flags: r.flags ? JSON.parse(r.flags) : []
      })));
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.put("/tilesets/:id/flags", checkAdminAuth, async (req, res) => {
    try {
      const { flags } = req.body;
      if (!Array.isArray(flags)) return res.status(400).json({ ok: false, error: "Flags devem ser um array de 16-bit inteiros." });
      await db.execute({
        sql: "UPDATE tilesets SET flags = ? WHERE id = ?",
        args: [JSON.stringify(flags), req.params.id]
      });
      res.json({ ok: true, message: `Flags do tileset '${req.params.id}' salvas com sucesso!` });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });


  // 12. TILESETS
  router.get("/tilesets", checkAdminAuth, async (req, res) => {
    try {
      const baseDir = path.join(rootDir, "public", "assets", "tilesets");
      function scanTilesets(dir, prefix = "") {
        let list = [];
        if (!fs.existsSync(dir)) return list;
        const entries = fs.readdirSync(dir, { withFileTypes: true });
        for (const entry of entries) {
          const rel = prefix ? prefix + "/" + entry.name : entry.name;
          const full = path.join(dir, entry.name);
          if (entry.isDirectory()) {
            if (entry.name !== "PSD" && entry.name !== "promo") {
              list = list.concat(scanTilesets(full, rel));
            }
          } else if (/\.(png|jpg|jpeg|webp)$/i.test(entry.name)) {
            const cleanId = rel.replace(/\.[a-z0-9]+$/i, "").replace(/[\/\\\s-]/g, "_").toLowerCase();
            let category = "Geral";
            const relLower = rel.toLowerCase();
            if (relLower.startsWith("outside_") || relLower.startsWith("dungeon_") || relLower.startsWith("inside_") || relLower.startsWith("world_")) category = "RPG Maker MV/MZ Oficial";
            else if (relLower.includes("castle")) category = "Castelos & Fortalezas";
            else if (relLower.includes("dungeon") || relLower.includes("cave")) category = "Masmorras & Cavernas";
            else if (relLower.includes("interior")) category = "Interiores & Casas";
            else if (relLower.includes("ruin")) category = "Ruínas Antigas";
            else if (relLower.includes("town") || relLower.includes("city") || relLower.includes("village")) category = "Cidades & Vilas";
            else if (relLower.includes("nature") || relLower.includes("forest") || relLower.includes("tree")) category = "Florestas & Natureza";
            else if (relLower.includes("dead swamp") || relLower.includes("horror") || relLower.includes("swamp")) category = "Pântano & Terror";
            else if (relLower.includes("ship") || relLower.includes("port") || relLower.includes("boat")) category = "Navios & Portos";
            else if (relLower.includes("snow") || relLower.includes("desert")) category = "Neve & Deserto";
            else if (relLower.includes("building")) category = "Construções";
            else if (relLower.includes("system")) category = "RPG Maker System & Ícones";
            else if (relLower.includes("browserquest") || relLower.includes("bq_")) category = "BrowserQuest";
            else if (relLower.includes("rmvx")) category = "RPG Maker VX (32x32)";
            else if (relLower.includes("rmmv")) category = "RPG Maker MV (48x48)";
            else if (relLower.includes("props") || relLower.includes("candle") || relLower.includes("torch") || relLower.includes("decorative")) category = "Objetos & Decoração";

            list.push({
              id: cleanId,
              name: entry.name.replace(/\.[a-z0-9]+$/i, "").replace(/_/g, " "),
              relPath: rel.replace(/\\/g, "/"),
              url: "/assets/tilesets/" + rel.replace(/\\/g, "/"),
              category
            });
          }
        }
        return list;
      }

      const list = scanTilesets(baseDir);
      res.json(list);
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.post("/tilesets/upload", checkAdminAuth, async (req, res) => {
    try {
      const { id, base64Data } = req.body;
      if (!id || !base64Data) return res.status(400).json({ ok: false, error: "ID e imagem são obrigatórios." });

      const upCheck = validateBase64Upload(base64Data, { kind: "image", maxBytes: 10 * 1024 * 1024 });
      if (!upCheck.ok) {
        return res.status(400).json({ ok: false, error: upCheck.error });
      }
      const cleanId = sanitizeSafeKey(id, "tileset");
      const buffer = upCheck.buffer;

      const tilesetDir = path.join(rootDir, "public", "assets", "tilesets");
      if (!fs.existsSync(tilesetDir)) fs.mkdirSync(tilesetDir, { recursive: true });

      const filePath = safeResolveInside(tilesetDir, `${cleanId}.png`);
      if (!filePath) return res.status(400).json({ ok: false, error: "ID de tileset inválido." });
      fs.writeFileSync(filePath, buffer);

      res.json({
        ok: true,
        id: cleanId,
        url: `/assets/tilesets/${cleanId}.png`,
        message: `Tileset '${cleanId}' enviado com sucesso!`
      });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

}
