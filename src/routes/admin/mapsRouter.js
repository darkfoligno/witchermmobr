import fs from "fs";
import path from "path";
import { db } from "../../db/client.js";
import { saveUploadedMedia, upsertMediaManifest } from "../../storage/mediaStorage.js";
import { MapDataSchema, SafeIdParamSchema, validateWithSchema } from "../../security/schemas.js";
import { validateBase64Upload, sanitizeSafeKey, safeResolveInside } from "../../security/uploadValidator.js";
import { resolveSafeSpawn } from "../../game/spawnUtils.js";
import { convertGeminiBoxesToTilesAndValidate } from "../../utils/smartCollisionDetector.js";
import { populateSmartZonesForMap, resolveMapImageFile } from "../../utils/smartMapPopulator.js";

// =========================================================================
// HELPER PARA DETECTAR DIMENSÕES DE IMAGENS DE PARALLAX (PNG, WEBP, JPEG)
// =========================================================================
function getImageDimensions(filePath) {
  let fd = null;
  try {
    fd = fs.openSync(filePath, "r");
    const buf = Buffer.alloc(65536);
    const bytesRead = fs.readSync(fd, buf, 0, buf.length, 0);
    const slice = buf.subarray(0, bytesRead);
    // PNG: 0x89 50 4E 47
    if (slice[0] === 0x89 && slice[1] === 0x50 && slice[2] === 0x4E && slice[3] === 0x47) {
      return { width: slice.readUInt32BE(16), height: slice.readUInt32BE(20) };
    }
    // WebP: RIFF .... WEBP
    if (slice.toString("ascii", 0, 4) === "RIFF" && slice.toString("ascii", 8, 12) === "WEBP") {
      const type = slice.toString("ascii", 12, 16);
      if (type === "VP8X") {
        const width = 1 + slice.readUIntLE(24, 3);
        const height = 1 + slice.readUIntLE(27, 3);
        return { width, height };
      }
      if (type === "VP8 ") {
        const width = slice.readUInt16LE(26) & 0x3fff;
        const height = slice.readUInt16LE(28) & 0x3fff;
        return { width, height };
      }
      if (type === "VP8L") {
        const b1 = slice[21];
        const b2 = slice[22];
        const b3 = slice[23];
        const b4 = slice[24];
        const width = 1 + (((b2 & 0x3f) << 8) | b1);
        const height = 1 + (((b4 & 0xf) << 10) | (b3 << 2) | ((b2 & 0xc0) >> 6));
        return { width, height };
      }
    }
    // JPEG: 0xFF 0xD8
    if (slice[0] === 0xFF && slice[1] === 0xD8) {
      let offset = 2;
      while (offset + 9 < slice.length) {
        if (slice[offset] !== 0xFF) break;
        const marker = slice[offset + 1];
        if (marker === 0xC0 || marker === 0xC2) {
          return { height: slice.readUInt16BE(offset + 5), width: slice.readUInt16BE(offset + 7) };
        }
        const len = slice.readUInt16BE(offset + 2);
        if (len < 2) break;
        offset += 2 + len;
      }
    }
  } catch (e) {} finally {
    if (fd !== null) {
      try { fs.closeSync(fd); } catch {}
    }
  }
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

  // 0.3 RETOQUE CIRÚRGICO DE IMAGEM HD DO MAPA (CLONE PATCH) COM BACKUP AUTOMÁTICO E CACHE-BUSTING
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

      // Descobre o arquivo atual do mapa para gerar cópia de segurança antes de sobrescrever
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
        subdir: "maps",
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
      // Gera/sobrescreve também a versão .webp oficial em maps/ e remove cópias conflitantes em uploads/
      if (targetDiskPath && fs.existsSync(targetDiskPath)) {
        const webpDiskPath = safeResolveInside(mapsDir, `${cleanId}.webp`);
        if (webpDiskPath && webpDiskPath !== targetDiskPath) {
          await execFileAsync("python", [
            "-c",
            "import sys; from PIL import Image; Image.open(sys.argv[1]).convert('RGBA').save(sys.argv[2], format='WEBP', quality=90, method=3)",
            targetDiskPath,
            webpDiskPath
          ], { cwd: rootDir, timeout: 25000 }).catch((e) => console.warn("[Retouch] Aviso ao gerar .webp:", e.message));
        }
        const uploadsDir = path.join(rootDir, "public", "assets", "uploads");
        for (const ext of [".png", ".jpg", ".jpeg", ".webp"]) {
          const oldUp = safeResolveInside(uploadsDir, `${cleanId}${ext}`);
          if (oldUp && fs.existsSync(oldUp)) {
            try { fs.unlinkSync(oldUp); } catch {}
          }
        }
      }
      const dims = (targetDiskPath && fs.existsSync(targetDiskPath)) ? getImageDimensions(targetDiskPath) : { width: 0, height: 0 };
      const versionedUrl = `${stored.url}?v=${ts}`;
      req.app?.locals?.invalidateStaticCaches?.();

      // Preserva 100% de collisions, safeZones, spawns, events e playerSpawn; atualiza bgImage, backgroundImage e image_version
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
          String(req.adminUser?.username || req.adminUser?.userId || "admin_key"),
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
      const pixelW = Math.max(64, Math.min(12800, Number(mapMeta.pixelWidth) || Number(mapMeta.width) * 32 || 1024));
      const pixelH = Math.max(64, Math.min(12800, Number(mapMeta.pixelHeight) || Number(mapMeta.height) * 32 || 768));
      const spawnX = Math.max(16, Math.min(pixelW - 16, Number(mapMeta.playerSpawn?.x) || Math.floor(pixelW / 2)));
      const spawnY = Math.max(16, Math.min(pixelH - 16, Number(mapMeta.playerSpawn?.y) || Math.floor(pixelH / 2)));
      const ambient = String(mapMeta.ambient || "temeria_forest").slice(0, 64);

      const existing = await db.execute({ sql: "SELECT version, published_data FROM maps WHERE id = ? LIMIT 1", args: [cleanId] });
      if (existing.rows.length > 0 && existing.rows[0].published_data) {
        const curV = Number(existing.rows[0].version || 1);
        await db.execute({
          sql: "INSERT INTO map_versions (id, map_id, version, data, created_by) VALUES (?, ?, ?, ?, ?)",
          args: [`mv_${cleanId}_bak_${Date.now()}`, cleanId, curV, existing.rows[0].published_data, req.adminUser?.username || "admin_key"]
        }).catch(() => {});
      }
      const maxVRes = await db.execute({ sql: "SELECT COALESCE(MAX(version), 0) as mv FROM map_versions WHERE map_id = ?", args: [cleanId] });
      const nextVersion = Math.max(existing.rows.length > 0 ? Number(existing.rows[0].version || 1) : 0, Number(maxVRes.rows?.[0]?.mv || 0)) + 1;
      mapMeta.version = nextVersion;
      mapMeta.map_scale = Math.max(0.25, Math.min(4, Number(mapMeta.map_scale) || 1.0));
      if (Array.isArray(mapMeta.spawns)) {
        for (const sp of mapMeta.spawns) {
          if (sp && sp.count !== undefined) sp.count = Math.max(1, Math.min(50, Number(sp.count) || 1));
        }
      }
      const pngPath = safeResolveInside(mapsDir, `${cleanId}.png`);
      if (pngPath && fs.existsSync(pngPath)) {
        const upPng = await saveUploadedMedia({ subdir: "maps", filename: `${cleanId}.png`, buffer: fs.readFileSync(pngPath), contentType: "image/png" });
        if (upPng?.url) {
          mapMeta.bgImage = `${upPng.url}?v=${Date.now()}`;
          mapMeta.backgroundImage = mapMeta.bgImage;
        }
      }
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
      const mapId = String(req.params.id || "").trim();
      const idCheck = SafeIdParamSchema.safeParse(mapId);
      if (!idCheck.success) {
        return res.status(400).json({ ok: false, error: "ID de mapa inválido." });
      }
      const cleanBgm = String(bgm_url || "").trim();
      if (cleanBgm && !cleanBgm.startsWith("/assets/") && !cleanBgm.startsWith("https://")) {
        return res.status(400).json({ ok: false, error: "URL de BGM inválida (use /assets/... ou https://...)." });
      }

      // Atualiza na tabela maps do SQLite
      await db.execute({
        sql: "UPDATE maps SET bgm_url = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
        args: [cleanBgm || null, mapId]
      });

      // Atualiza também dentro dos JSONs draft_data e published_data se existirem
      const mapRes = await db.execute({ sql: "SELECT draft_data, published_data FROM maps WHERE id = ? LIMIT 1", args: [mapId] });
      if (mapRes.rows.length > 0) {
        let draftObj = {};
        let pubObj = {};
        try { draftObj = JSON.parse(mapRes.rows[0].draft_data || "{}"); } catch(e) {}
        try { pubObj = JSON.parse(mapRes.rows[0].published_data || "{}"); } catch(e) {}
        draftObj.bgm = cleanBgm;
        pubObj.bgm = cleanBgm;
        await db.execute({
          sql: "UPDATE maps SET draft_data = ?, published_data = ? WHERE id = ?",
          args: [JSON.stringify(draftObj), JSON.stringify(pubObj), mapId]
        });
      }

      // Atualiza no arquivo JSON estático do mapa se existir
      const mapJsonPath = safeResolveInside(path.join(rootDir, "public", "assets", "maps"), `${mapId}.json`);
      if (mapJsonPath && fs.existsSync(mapJsonPath)) {
        try {
          const mJson = JSON.parse(fs.readFileSync(mapJsonPath, "utf8"));
          mJson.bgm = cleanBgm;
          fs.writeFileSync(mapJsonPath, JSON.stringify(mJson, null, 2), "utf8");
        } catch (e) {}
      }

      // Recarrega MapManager autoritativo
      await gameEngine.mapManager.loadAllMaps();

      res.json({ ok: true, mapId, bgm_url: cleanBgm, message: "Música de fundo (BGM) atualizada com sucesso!" });
    } catch (err) {
      res.status(500).json({ ok: false, error: "Erro interno ao atualizar BGM." });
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

  // Atualizar Propriedades, Renomear ou Salvar Rascunho (sem sobrescrever published_data)
  router.put("/maps/:id", checkAdminAuth, async (req, res) => {
    try {
      const { name, ambient_theme, draft_data, mapData, data } = req.body;
      const targetData = draft_data || mapData || data;

      if (targetData) {
        const mapCheck = validateWithSchema(MapDataSchema, targetData, 4 * 1024 * 1024);
        if (!mapCheck.ok) {
          return res.status(400).json({ ok: false, error: `Dados de mapa inválidos: ${mapCheck.error}` });
        }
        const dataObj = mapCheck.value || {};
        if (Array.isArray(dataObj.spawns)) {
          for (const sp of dataObj.spawns) {
            if (!sp) continue;
            if (Number.isFinite(Number(sp.x)) && Number.isFinite(Number(sp.y)) && Number(sp.x) <= 400 && Number(sp.y) <= 400) {
              sp.tileX = Number(sp.x);
              sp.tileY = Number(sp.y);
            }
            if (sp.count !== undefined) sp.count = Math.max(1, Math.min(50, Number(sp.count) || 1));
          }
        }
        const rawScale = req.body.map_scale !== undefined ? parseFloat(req.body.map_scale) : (dataObj.map_scale !== undefined ? parseFloat(dataObj.map_scale) : null);
        const mapScale = (rawScale !== null && Number.isFinite(rawScale)) ? Math.max(0.25, Math.min(4, rawScale)) : null;
        if (mapScale !== null) dataObj.map_scale = mapScale;

        const rawW = dataObj.width ? Number(dataObj.width) : null;
        const rawH = dataObj.height ? Number(dataObj.height) : null;
        const widthPx = rawW ? Math.min(12800, rawW > 400 ? rawW : rawW * 32) : null;
        const heightPx = rawH ? Math.min(12800, rawH > 400 ? rawH : rawH * 32) : null;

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
        const dataStr = JSON.stringify(dataObj);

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
          args: [name || null, ambient_theme || null, mapScale, dataStr, widthPx, heightPx, spawnX, spawnY, req.params.id]
        });
      } else {
        const rawScale = req.body.map_scale !== undefined ? parseFloat(req.body.map_scale) : null;
        const mapScale = (rawScale !== null && Number.isFinite(rawScale)) ? Math.max(0.25, Math.min(4, rawScale)) : null;
        if (!name && mapScale === null) return res.status(400).json({ ok: false, error: "Nome do mapa obrigatório." });
        await db.execute({
          sql: "UPDATE maps SET name = COALESCE(?, name), ambient_theme = COALESCE(?, ambient_theme), map_scale = COALESCE(?, map_scale), updated_at = CURRENT_TIMESTAMP WHERE id = ?",
          args: [name || null, ambient_theme || null, mapScale, req.params.id]
        });
      }

      req.app?.locals?.invalidateStaticCaches?.();
      res.json({ ok: true, message: `Rascunho do mapa '${name || req.params.id}' salvo com sucesso! Use /publish para publicar.` });
    } catch (err) {
      console.error("[Admin/Maps] Erro em PUT /maps/:id:", err.message);
      res.status(500).json({ ok: false, error: "Erro interno ao salvar rascunho do mapa." });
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
      // Sincroniza x/y com tileX/tileY em spawns e events para nunca divergir após mover/colar no /admin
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
      const maxVRes = await db.execute({ sql: "SELECT COALESCE(MAX(version), 0) as mv FROM map_versions WHERE map_id = ?", args: [mapId] });
      const newVersion = Math.max(Number(row.version || 0), Number(maxVRes.rows?.[0]?.mv || 0)) + 1;
      const imgVersion = Date.now();

      const draftCheck = validateWithSchema(MapDataSchema, row.draft_data || "{}", 4 * 1024 * 1024);
      if (!draftCheck.ok) {
        return res.status(400).json({ ok: false, error: `Rascunho inválido para publicação: ${draftCheck.error}` });
      }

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
        // Sincroniza estruturas de colisão (remove colisões legadas duplicadas para que tiles apagados não voltem)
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

      // Fase 2 (Item 2.9): Versionamento de mapas — grava snapshot em map_versions e mantém últimas 20 versões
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
        await repairMapSpawn(mapId).catch((e) => console.warn("[Publish] Aviso ao reparar spawn:", e.message));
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

      // Se o ponto de início do mapa mudou, sincroniza personagens já existentes nesse mapa (DB + conectados)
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

      req.app?.locals?.invalidateStaticCaches?.();
      if (gameEngine?.io && updatedMap) {
        const livePayload = gameEngine.mapManager.buildLiveMapPayload(mapId);
        if (livePayload) {
          gameEngine.io.to(mapId).emit("map_live_updated", livePayload);
          gameEngine.io.to(mapId).emit("map_hot_reload", livePayload);
        }
        gameEngine.io.emit("map_collision_updated", {
          mapId,
          map: updatedMap.data,
          mapScale: updatedMap.mapScale || 1.0,
          nativeWidth: updatedMap.nativeWidth,
          nativeHeight: updatedMap.nativeHeight,
          safeZones: updatedMap.data?.safeZones || [],
          respawnZones: updatedMap.data?.respawnZones || [],
          chestZones: updatedMap.data?.chestZones || []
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
      const restoredDataStr = snap.data || "{}";
      let snapObj = {};
      try { snapObj = JSON.parse(restoredDataStr); } catch {}
      const maxVRes = await db.execute({ sql: "SELECT COALESCE(MAX(version), 0) as mv FROM map_versions WHERE map_id = ?", args: [mapId] });
      const curMapRes = await db.execute({ sql: "SELECT version FROM maps WHERE id = ? LIMIT 1", args: [mapId] });
      const nextVersion = Math.max(Number(curMapRes.rows?.[0]?.version || 0), Number(maxVRes.rows?.[0]?.mv || 0)) + 1;
      const rScale = Math.max(0.25, Math.min(4, Number(snapObj.map_scale || 1.0)));
      const rawW = Number(snapObj.pixelWidth || snapObj.width || 0);
      const rawH = Number(snapObj.pixelHeight || snapObj.height || 0);
      const rWidth = rawW > 0 ? Math.min(12800, rawW > 400 ? rawW : rawW * 32) : null;
      const rHeight = rawH > 0 ? Math.min(12800, rawH > 400 ? rawH : rawH * 32) : null;
      const rSpawnX = Number.isFinite(Number(snapObj.playerSpawn?.x)) ? Number(snapObj.playerSpawn.x) : null;
      const rSpawnY = Number.isFinite(Number(snapObj.playerSpawn?.y)) ? Number(snapObj.playerSpawn.y) : null;
      const rBgm = snapObj.bgm || null;

      await db.execute({
        sql: `UPDATE maps
              SET draft_data = ?, published_data = ?, version = ?,
                  width = COALESCE(?, width), height = COALESCE(?, height),
                  spawn_x = COALESCE(?, spawn_x), spawn_y = COALESCE(?, spawn_y),
                  map_scale = ?, bgm_url = COALESCE(?, bgm_url),
                  updated_at = CURRENT_TIMESTAMP
              WHERE id = ?`,
        args: [restoredDataStr, restoredDataStr, nextVersion, rWidth, rHeight, rSpawnX, rSpawnY, rScale, rBgm, mapId]
      });
      await db.execute({
        sql: "INSERT INTO map_versions (id, map_id, version, data, created_by) VALUES (?, ?, ?, ?, ?)",
        args: [`mv_${mapId}_rb_${nextVersion}_${Date.now()}`, mapId, nextVersion, restoredDataStr, req.adminUser?.username || "admin_key"]
      }).catch(() => {});
      if (gameEngine && gameEngine.mapManager) {
        await gameEngine.mapManager.syncWorldDataFromDB("publish", mapId);
        await gameEngine.mapManager.syncWorldDataFromDB("npcs", mapId);
      }

      const updatedMap = gameEngine?.mapManager?.getMapStrict(mapId);
      if (gameEngine?.io && updatedMap) {
        gameEngine.io.to(mapId).emit("map_collision_updated", {
          mapId,
          map: updatedMap.data,
          mapScale: updatedMap.mapScale || 1.0
        });
      }
      let relocatedCount = 0;
      if (gameEngine?.players && gameEngine?.mapManager) {
        for (const p of gameEngine.players.values()) {
          if (p.mapId === mapId && gameEngine.mapManager.isBlocked(mapId, p.x, p.y)) {
            const safe = gameEngine.mapManager.findNearestWalkableTile(mapId, p.x, p.y, 160);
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
        newVersion: nextVersion,
        versionId: snap.id,
        relocatedPlayers: relocatedCount,
        message: `Mapa '${mapId}' restaurado para snapshot v${snap.version} (nova versão v${nextVersion})!${relocatedCount > 0 ? ` (${relocatedCount} jogador(es) realocado(s))` : ""}`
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

  async function repairMapSpawn(targetMapId, { dry = false } = {}) {
    const map = gameEngine?.mapManager?.getMapStrict?.(targetMapId);
    if (!map) return { mapId: targetMapId, ok: false, reason: "NOT_FOUND" };
    const mapScale = Number(map.mapScale || map.data?.map_scale || 1.0);
    const wTiles = (map.data && map.data.width) || Math.ceil((map.width || 1600) / (32 * mapScale));
    const hTiles = (map.data && map.data.height) || Math.ceil((map.height || 1280) / (32 * mapScale));
    const maxW = (map.width && map.width > 200) ? map.width : Math.round(wTiles * 32 * mapScale);
    const maxH = (map.height && map.height > 200) ? map.height : Math.round(hTiles * 32 * mapScale);
    const curX = Number(map.spawnX || 0);
    const curY = Number(map.spawnY || 0);
    const outOfBounds = !Number.isFinite(curX) || !Number.isFinite(curY) || curX < 16 || curX >= maxW - 16 || curY < 16 || curY >= maxH - 16;
    const blocked = !outOfBounds && Boolean(gameEngine.mapManager?.isBlocked?.(targetMapId, curX, curY));
    const needsRepair = outOfBounds || blocked;
    if (!needsRepair) {
      return { mapId: targetMapId, ok: true, needsRepair: false, repaired: false, before: { x: curX, y: curY }, after: { x: curX, y: curY } };
    }
    const next = resolveSafeSpawn(gameEngine.mapManager, map);
    if (!dry) {
      const rs = await db.execute({ sql: "SELECT published_data, draft_data FROM maps WHERE id = ? LIMIT 1", args: [targetMapId] });
      const row = rs.rows?.[0];
      const patchSpawnJson = (raw) => {
        if (!raw) return raw;
        try {
          const obj = JSON.parse(raw);
          const sp = { x: next.x, y: next.y, tileX: Math.floor(next.x / 32), tileY: Math.floor(next.y / 32) };
          obj.playerSpawn = sp;
          obj.spawn = { ...sp };
          return JSON.stringify(obj);
        } catch {
          return raw;
        }
      };
      const nextPub = patchSpawnJson(row?.published_data);
      const nextDraft = patchSpawnJson(row?.draft_data);
      await db.execute({
        sql: "UPDATE maps SET spawn_x = ?, spawn_y = ?, published_data = COALESCE(?, published_data), draft_data = COALESCE(?, draft_data), updated_at = CURRENT_TIMESTAMP WHERE id = ?",
        args: [next.x, next.y, nextPub, nextDraft, targetMapId]
      });
      map.spawnX = next.x;
      map.spawnY = next.y;
    }
    return { mapId: targetMapId, ok: true, needsRepair: true, repaired: !dry, before: { x: curX, y: curY }, after: next };
  }

  router.post("/maps/repair-spawns", checkAdminAuth, async (req, res) => {
    try {
      const { mapId = null, dry = false } = req.body || {};
      const targetIds = mapId
        ? [String(mapId)]
        : Array.from(gameEngine?.mapManager?.maps?.keys() || []);
      const results = [];
      for (const id of targetIds) {
        results.push(await repairMapSpawn(id, { dry: Boolean(dry) }));
      }
      res.json({ ok: true, dry: Boolean(dry), repairedCount: results.filter((r) => r.repaired).length, results });
    } catch (err) {
      console.error("[RepairSpawns] Erro:", err);
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // Forçar Teletransporte de TODOS os jogadores online para um mapa específico
  router.post("/maps/:id/teleport-all", checkAdminAuth, async (req, res) => {
    try {
      const mapId = req.params.id;
      const targetMap = gameEngine.mapManager.getMapStrict(mapId);
      if (!targetMap) {
        return res.status(404).json({ ok: false, error: `Mapa '${mapId}' não encontrado.` });
      }

      const safeSpawn = gameEngine.mapManager.findNearestWalkableTile(
        targetMap.id,
        targetMap.spawnX || 400,
        targetMap.spawnY || 400,
        160
      );
      const spawnX = safeSpawn?.x || targetMap.spawnX || 400;
      const spawnY = safeSpawn?.y || targetMap.spawnY || 400;

      let count = 0;
      const dbBatch = [];
      if (gameEngine.players && gameEngine.players.size > 0) {
        for (const [socketId, player] of gameEngine.players.entries()) {
          const oldMapId = player.mapId;
          const socket = gameEngine.io ? gameEngine.io.sockets.sockets.get(socketId) : null;
          if (socket) {
            socket.leave(oldMapId);
            gameEngine.io.to(oldMapId).emit("player_left", player.id);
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

          dbBatch.push({
            sql: "UPDATE characters SET map_id = ?, pos_x = ?, pos_y = ? WHERE id = ?",
            args: [targetMap.id, spawnX, spawnY, player.id]
          });
          count++;
        }
      }
      if (dbBatch.length > 0) {
        await db.batch(dbBatch, "write");
      }

      if (gameEngine.io) {
        gameEngine.io.to(targetMap.id).emit("system_event", {
          category: "system",
          text: `⚡ Todos os jogadores foram reunidos e teletransportados para ${targetMap.name}!`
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

  // Auto-Colisão Opcional com IA Visual (Gemini 2.5 Flash)
  router.post("/maps/:id/ai-auto-collision", checkAdminAuth, async (req, res) => {
    try {
      const apiKey = String(process.env.GEMINI_API_KEY || "").trim();
      if (!apiKey) {
        return res.status(400).json({
          ok: false,
          missingKey: true,
          error: "GEMINI_API_KEY não configurada. Adicione GEMINI_API_KEY no .env ou nas variáveis de ambiente da Square Cloud para usar a IA Visual."
        });
      }

      const mapId = req.params.id;
      const mRes = await db.execute({
        sql: "SELECT id, name, width, height, spawn_x, spawn_y, draft_data, published_data FROM maps WHERE id = ? LIMIT 1",
        args: [mapId]
      });
      if (mRes.rows.length === 0) return res.status(404).json({ ok: false, error: "Mapa não encontrado." });
      const row = mRes.rows[0];
      let mapData = {};
      try { mapData = JSON.parse(row.draft_data || row.published_data || "{}"); } catch {}

      const wPx = Number(row.width) > 200 ? Number(row.width) : (Number(row.width) * 32 || 1376);
      const hPx = Number(row.height) > 200 ? Number(row.height) : (Number(row.height) * 32 || 768);
      const cols = Math.floor(wPx / 32);
      const rows = Math.floor(hPx / 32);

      const bgClean = String(mapData.bgImage || "").split("?")[0].replace(/^\/+/, "");
      const bgBase = bgClean ? path.basename(bgClean).replace(/\.[^./\\]+$/, "") : mapId;
      const candidates = [
        path.join(rootDir, "public", "assets", "maps", `${mapId}.webp`),
        path.join(rootDir, "public", "assets", "maps", `${mapId}.png`),
        path.join(rootDir, "public", "assets", "maps", `${bgBase}.webp`),
        path.join(rootDir, "public", "assets", "maps", `${bgBase}.png`)
      ];
      const imgFile = candidates.find((p) => fs.existsSync(p));
      if (!imgFile) return res.status(404).json({ ok: false, error: "Imagem do mapa não encontrada no servidor." });

      const mimeType = imgFile.toLowerCase().endsWith(".webp") ? "image/webp" : "image/png";
      const base64Data = fs.readFileSync(imgFile).toString("base64");

      const prompt = [
        `Você é um level designer especialista em RPG Top-Down 3/4.`,
        `Analise esta imagem LIMPA (${wPx}x${hPx} px) e detecte obstáculos físicos usando coordenadas normalizadas box_2d: [ymin, xmin, ymax, xmax] de 0 a 1000.`,
        `NUNCA MARCAR (100% CAMINHÁVEL): escadas/degraus (stairs, steps), pisos de pedra/lajes/calçamentos (stone floor, flagstones, pavement), pátios abertos (courtyard, plaza), estradas de terra, grama, musgo, neve no chão, pontes, poças rasas e pedrinhas soltas.`,
        `MARCAR APENAS OBSTÁCULOS VERTICAIS/INTRANSPONÍVEIS (base/pegada justa):`,
        `- Troncos/bases de árvores e matas densas fechadas nas bordas (NÃO a grama aberta perto delas);`,
        `- Base física de altares, estátuas, obeliscos, pilares, casas e moinhos (NÃO o pátio ao redor);`,
        `- Muros/muretas em segmentos estreitos acompanhando a parede (PROIBIDO desenhar retângulo gigante engolindo pátio interno);`,
        `- Água profunda intransponível e penhascos verticais.`,
        `Cada box_2d deve abraçar firmemente UM único obstáculo físico, sem cobrir áreas abertas.`,
        `Retorne JSON estrito: {"obstacles":[{"box_2d":[ymin,xmin,ymax,xmax],"category":"tree_trunk|wall_segment|building_base|statue_or_altar|deep_water|cliff|large_boulder","label":"..."}]}`
      ].join("\n");

      const gemModels = ["gemini-2.5-flash", "gemini-3.5-flash-lite"];
      let gemRes = null;
      let gemJson = null;
      for (const modelName of gemModels) {
        const gemUrl = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${encodeURIComponent(apiKey)}`;
        gemRes = await fetch(gemUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{
              parts: [
                { text: prompt },
                { inline_data: { mime_type: mimeType, data: base64Data } }
              ]
            }],
            generationConfig: { responseMimeType: "application/json", temperature: 0.1 }
          })
        });
        gemJson = await gemRes.json().catch(() => ({}));
        if (gemRes.ok) break;
        if (gemRes.status === 503) {
          await new Promise((r) => setTimeout(r, 800));
          gemRes = await fetch(gemUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [{
                parts: [
                  { text: prompt },
                  { inline_data: { mime_type: mimeType, data: base64Data } }
                ]
              }],
              generationConfig: { responseMimeType: "application/json", temperature: 0.1 }
            })
          });
          gemJson = await gemRes.json().catch(() => ({}));
          if (gemRes.ok) break;
        }
      }
      if (!gemRes?.ok) {
        return res.status(502).json({ ok: false, error: `Erro na API Gemini: ${gemJson?.error?.message || gemRes?.status || "indisponível"}` });
      }

      const rawText = gemJson?.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
      const parsed = JSON.parse(rawText);
      const obstacles = Array.isArray(parsed) ? parsed : (parsed.obstacles || []);

      const validated = convertGeminiBoxesToTilesAndValidate(obstacles, wPx, hPx, mapData, 32, {
        x: Number(row.spawn_x ?? 5),
        y: Number(row.spawn_y ?? 7)
      });

      res.json({ ok: true, rects: validated.rects, stats: validated.stats, rejectedCount: validated.rejectedCount });
    } catch (err) {
      console.error("[AiAutoCollision] Erro:", err);
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // Auto-Zonas & Coleta com IA Visual + BFS (Safe Zone, Baús, Pesca, Minério)
  router.post("/maps/:id/ai-populate-zones", checkAdminAuth, async (req, res) => {
    try {
      const mapId = req.params.id;
      const mRes = await db.execute({
        sql: "SELECT id, name, width, height, spawn_x, spawn_y, draft_data, published_data FROM maps WHERE id = ? LIMIT 1",
        args: [mapId]
      });
      if (mRes.rows.length === 0) return res.status(404).json({ ok: false, error: "Mapa não encontrado." });
      const row = mRes.rows[0];
      let mapData = {};
      try { mapData = JSON.parse(row.draft_data || row.published_data || "{}"); } catch {}

      const wPx = Number(row.width) > 200 ? Number(row.width) : (Number(row.width) * 32 || 1376);
      const hPx = Number(row.height) > 200 ? Number(row.height) : (Number(row.height) * 32 || 768);
      const imgFile = resolveMapImageFile(rootDir, mapId, mapData);
      const apiKey = String(process.env.GEMINI_API_KEY || "").trim();
      const bodyFlags = req.body?.flags || req.body || {};
      const flags = {
        safeZone: bodyFlags.safeZone !== false,
        chestZones: bodyFlags.chestZones !== false,
        fishingSpots: bodyFlags.fishingSpots !== false,
        miningNodes: bodyFlags.miningNodes !== false
      };

      const result = await populateSmartZonesForMap({
        mapId,
        mapData,
        widthPx: wPx,
        heightPx: hPx,
        imgFilePath: imgFile,
        apiKey,
        flags
      });
      res.json({ ok: true, ...result });
    } catch (err) {
      console.error("[AI-PopulateZones] Erro:", err);
      res.status(500).json({ ok: false, error: err.message });
    }
  });
}
