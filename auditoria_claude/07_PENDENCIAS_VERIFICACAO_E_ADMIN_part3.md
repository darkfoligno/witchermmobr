## src/routes/admin/mapsRouter.js
```js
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
 message: `<texto>`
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

## src/routes/admin/mediaRouter.js
```js
import fs from "fs";
import path from "path";
import { db } from "../../db/client.js";
import {
 saveUploadedMedia,
 upsertMediaManifest,
 deleteMediaManifest,
 deleteFromR2,
 listMediaManifest,
 listMissingMediaManifest,
 getStorageStatus
} from "../../storage/mediaStorage.js";
import { validateBase64Upload, sanitizeSafeKey, safeResolveInside } from "../../security/uploadValidator.js";
export function registerMediaRoutes(router, { checkAdminAuth, rootDir }) {
 router.get("/media-manifest/missing", checkAdminAuth, async (_req, res) => {
 try {
 const missing = await listMissingMediaManifest();
 res.json({ ok: true, count: missing.length, missing });
 } catch (err) {
 res.status(500).json({ ok: false, error: err.message });
 }
 });
 router.get("/storage-status", checkAdminAuth, (_req, res) => {
 res.json({ ok: true, ...getStorageStatus() });
 });
 router.get("/sprites", checkAdminAuth, async (req, res) => {
 try {
 const spritesDir = path.join(rootDir, "public", "sprites_padronizados");
 const manifestPath = path.join(spritesDir, "sprites_manifest.json");
 let manifest = {};
 if (fs.existsSync(manifestPath)) {
 try { manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8")); } catch(e) {}
 }
 const spriteList = [];
 const files = fs.existsSync(spritesDir) ? fs.readdirSync(spritesDir).filter(f => f.endsWith(".png")) : [];
 for (const f of files) {
 const key = f.replace(".png", "");
 if (manifest[key]) {
 spriteList.push({
 ...manifest[key],
 filename: f,
 frame_w: manifest[key].frameWidth,
 frame_h: manifest[key].frameHeight
 });
 } else {
 let totalW = 128, totalH = 192;
 try {
 const buf = fs.readFileSync(path.join(spritesDir, f));
 totalW = buf.readUInt32BE(16);
 totalH = buf.readUInt32BE(20);
 } catch(e) {}
 const cols = (totalW / 3 === totalH / 4) ? 3 : 4;
 const rows = 4;
 const frameWidth = Math.floor(totalW / cols);
 const frameHeight = Math.floor(totalH / rows);
 spriteList.push({
 key,
 filename: f,
 url: `/sprites_padronizados/${f}`,
 cols,
 rows,
 frame_w: frameWidth,
 frame_h: frameHeight,
 frameWidth,
 frameHeight,
 pattern: cols === 3 ? "3x4" : "4x4",
 scale: 1.0,
 category: "monster",
 totalW,
 totalH
 });
 }
 }
 const charsDir = path.join(rootDir, "public", "assets", "characters");
 if (fs.existsSync(charsDir)) {
 const charFiles = fs.readdirSync(charsDir);
 charFiles.filter(f => f.endsWith(".png") && !f.startsWith("!")).forEach(f => {
 const key = f.replace(".png", "");
 try {
 const buf = fs.readFileSync(path.join(charsDir, f));
 const totalW = buf.readUInt32BE(16);
 const totalH = buf.readUInt32BE(20);
 let frame_w = 48;
 let frame_h = 48;
 let charsCount = 8;
 let sheetType = "rpgmaker_8chars";
 if (f.startsWith("$") || (totalW <= 384 && totalH <= 384 && totalW / 3 === totalH / 4)) {
 frame_w = Math.round(totalW / 3);
 frame_h = Math.round(totalH / 4);
 charsCount = 1;
 sheetType = "single_3x4";
 } else if (totalW === 576 && totalH === 384) {
 frame_w = 48;
 frame_h = 48;
 charsCount = 8;
 sheetType = "rpgmaker_8chars";
 } else if (totalW === 384 && totalH === 256) {
 frame_w = 32;
 frame_h = 32;
 charsCount = 8;
 sheetType = "rpgmaker_8chars";
 } else {
 frame_w = Math.round(totalW / 12);
 frame_h = Math.round(totalH / 8);
 charsCount = 8;
 sheetType = "rpgmaker_8chars";
 }
 spriteList.push({
 key,
 filename: f,
 url: `/assets/characters/${f}`,
 frame_w,
 frame_h,
 frameWidth: frame_w,
 frameHeight: frame_h,
 rows: 4,
 cols: 3,
 total_w: totalW,
 total_h: totalH,
 totalW,
 totalH,
 pattern: "3x4",
 type: sheetType,
 characters_count: charsCount
 });
 } catch (e) {}
 });
 }
 const dbManifest = await listMediaManifest("spritesheet").catch(() => []);
 const existingKeys = new Set(spriteList.map((s) => s.key));
 for (const row of dbManifest) {
 if (existingKeys.has(row.key)) {
 if (row.storage === "r2" && row.url) {
 const match = spriteList.find((s) => s.key === row.key);
 if (match) match.url = row.url;
 }
 continue;
 }
 spriteList.push({
 key: row.key,
 filename: `${row.key}.png`,
 url: row.url,
 storage: row.storage,
 frame_w: row.frame_width || 32,
 frame_h: row.frame_height || 48,
 frameWidth: row.frame_width || 32,
 frameHeight: row.frame_height || 48,
 total_w: row.width || 128,
 total_h: row.height || 192,
 totalW: row.width || 128,
 totalH: row.height || 192,
 rows: 4,
 cols: 4,
 pattern: "4x4"
 });
 }
 res.json(spriteList);
 } catch (err) {
 res.status(500).json({ ok: false, error: err.message });
 }
 });
 router.post("/sprites/upload", checkAdminAuth, async (req, res) => {
 try {
 let { key, base64Data, cols, rows, frame_w, frame_h, pattern, scale, category } = req.body;
 if (!key || !base64Data) {
 return res.status(400).json({ ok: false, error: "Chave do sprite e dados base64 são obrigatórios." });
 }
 const upCheck = validateBase64Upload(base64Data, { kind: "image", maxBytes: 8 * 1024 * 1024 });
 if (!upCheck.ok) {
 return res.status(400).json({ ok: false, error: upCheck.error });
 }
 const cleanKey = sanitizeSafeKey(key, "sprite");
 const buffer = upCheck.buffer;
 let totalW = 128;
 let totalH = 192;
 try {
 if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
 totalW = buffer.readUInt32BE(16);
 totalH = buffer.readUInt32BE(20);
 }
 } catch(e) {}
 const ratio = totalW / totalH;
 if (!cols && !pattern) {
 if (Math.abs(ratio - 1.5) < 0.08 || (totalW === 384 && totalH === 256) || (totalW === 576 && totalH === 384)) {
 cols = 12;
 rows = 8;
 pattern = "8chars_12x8";
 } else if (Math.abs(ratio - 0.75) < 0.08 || (totalW === 96 && totalH === 128) || (totalW === 144 && totalH === 192)) {
 cols = 3;
 rows = 4;
 pattern = "3x4";
 } else if (totalW === 128 && totalH === 192) {
 cols = 4;
 rows = 4;
 pattern = "4x4";
 }
 }
 cols = Number(cols) || (pattern === "3x4" ? 3 : (pattern === "8chars_12x8" ? 12 : 4));
 rows = Number(rows) || (pattern === "8chars_12x8" ? 8 : 4);
 const frameWidth = Number(frame_w) || Math.floor(totalW / cols);
 const frameHeight = Number(frame_h) || Math.floor(totalH / rows);
 pattern = pattern || (cols === 3 ? "3x4" : (cols === 12 ? "8chars_12x8" : "4x4"));
 scale = Number(scale) || 1.0;
 category = category || "hero";
 const spritesDir = path.join(rootDir, "public", "sprites_padronizados");
 if (!fs.existsSync(spritesDir)) fs.mkdirSync(spritesDir, { recursive: true });
 const filePath = path.join(spritesDir, `${cleanKey}.png`);
 fs.writeFileSync(filePath, buffer);
 const metadata = {
 key: cleanKey,
 url: `/sprites_padronizados/${cleanKey}.png`,
 cols,
 rows,
 frameWidth,
 frameHeight,
 pattern,
 scale,
 category,
 totalW,
 totalH,
 updatedAt: new Date().toISOString()
 };
 const manifestPath = path.join(spritesDir, "sprites_manifest.json");
 let manifest = {};
 if (fs.existsSync(manifestPath)) {
 try { manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8")); } catch(e) {}
 }
 manifest[cleanKey] = metadata;
 fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), "utf8");
 const uploaded = await saveUploadedMedia({
 subdir: "sprites",
 filename: `${cleanKey}.png`,
 buffer,
 contentType: "image/png"
 });
 await upsertMediaManifest({
 key: cleanKey,
 category: "spritesheet",
 url: uploaded.storage === "r2" ? uploaded.url : `/sprites_padronizados/${cleanKey}.png`,
 storage: uploaded.storage,
 width: totalW,
 height: totalH,
 frameWidth,
 frameHeight
 });
 res.json({
 ok: true,
 key: cleanKey,
 url: uploaded.storage === "r2" ? uploaded.url : `/sprites_padronizados/${cleanKey}.png`,
 storage: uploaded.storage,
 warning: uploaded.warning || null,
 metadata,
 message: `<texto>`
 });
 } catch (err) {
 res.status(500).json({ ok: false, error: err.message });
 }
 });
 router.delete("/sprites/:key", checkAdminAuth, async (req, res) => {
 try {
 const rawKey = req.params.key;
 if (!rawKey || rawKey.includes("..") || rawKey.includes("/") || rawKey.includes("\\")) {
 return res.status(400).json({ ok: false, error: "Chave de sprite inválida." });
 }
 const cleanKey = sanitizeSafeKey(rawKey, "");
 if (!cleanKey) return res.status(400).json({ ok: false, error: "Chave do sprite inválida." });
 const [monRefs, heroRefs, npcRefs, bestRefs] = await Promise.all([
 db.execute({ sql: "SELECT id, name FROM monsters WHERE sprite_key = ?", args: [cleanKey] }),
 db.execute({ sql: "SELECT id, name FROM hero_classes WHERE sprite_key = ?", args: [cleanKey] }),
 db.execute({ sql: "SELECT id, name FROM npcs WHERE sprite = ?", args: [cleanKey] }),
 db.execute({ sql: "SELECT id, name FROM bestiary WHERE sprite = ?", args: [cleanKey] })
 ]);
 const references = [
 ...monRefs.rows.map(r => ({ table: "monsters", id: r.id, name: r.name })),
 ...heroRefs.rows.map(r => ({ table: "hero_classes", id: r.id, name: r.name })),
 ...npcRefs.rows.map(r => ({ table: "npcs", id: r.id, name: r.name })),
 ...bestRefs.rows.map(r => ({ table: "bestiary", id: r.id, name: r.name }))
 ];
 if (references.length > 0) {
 return res.status(409).json({
 ok: false,
 error: `<texto>`,
 references
 });
 }
 let manifestRow = null;
 try {
 const mRes = await db.execute({
 sql: "SELECT key, url, storage FROM media_manifest WHERE key = ? OR id = ? LIMIT 1",
 args: [cleanKey, `mm_spritesheet_${cleanKey}`]
 });
 manifestRow = mRes.rows[0] || null;
 } catch {}
 const spritesDir = path.join(rootDir, "public", "sprites_padronizados");
 const assetsSpritesDir = path.join(rootDir, "public", "assets", "sprites");
 const publicDir = path.join(rootDir, "public");
 const candidatePaths = [
 safeResolveInside(spritesDir, `${cleanKey}.png`),
 safeResolveInside(spritesDir, `${cleanKey}.webp`),
 safeResolveInside(assetsSpritesDir, `${cleanKey}.png`),
 safeResolveInside(assetsSpritesDir, `${cleanKey}.webp`)
 ].filter(Boolean);
 if (manifestRow?.storage === "local" && manifestRow.url) {
 const rel = String(manifestRow.url).replace(/^\/+/, "");
 const resolved = safeResolveInside(publicDir, rel);
 if (resolved && !candidatePaths.includes(resolved)) candidatePaths.push(resolved);
 }
 for (const filePath of candidatePaths) {
 if (fs.existsSync(filePath)) {
 try { fs.unlinkSync(filePath); } catch (e) { console.error("[Delete Sprite] Erro ao excluir arquivo:", filePath, e); }
 }
 }
 if (manifestRow?.storage === "r2") {
 const r2PublicBase = String(process.env.R2_PUBLIC_URL || "").replace(/\/+$/, "");
 let objectKey = "";
 if (manifestRow.url && r2PublicBase && manifestRow.url.startsWith(r2PublicBase + "/")) {
 objectKey = manifestRow.url.slice(r2PublicBase.length + 1);
 } else if (manifestRow.url && /^https?:\/\//i.test(manifestRow.url)) {
 try { objectKey = new URL(manifestRow.url).pathname.replace(/^\/+/, ""); } catch {}
 }
 if (objectKey) {
 await deleteFromR2(objectKey).catch(e => console.error("[Delete Sprite] Erro ao excluir do R2:", e));
 }
 }
 const manifestPath = path.join(spritesDir, "sprites_manifest.json");
 if (fs.existsSync(manifestPath)) {
 try {
 const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
 if (manifest[cleanKey]) {
 delete manifest[cleanKey];
 fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), "utf8");
 }
 } catch (e) {
 console.error("[Delete Sprite] Erro ao atualizar manifest:", e);
 }
 }
 await deleteMediaManifest(cleanKey);
 return res.json({ ok: true, message: `Sprite '${cleanKey}' excluído com sucesso.` });
 } catch (err) {
 console.error("[Delete Sprite] Erro:", err);
 return res.status(500).json({ ok: false, error: err.message });
 }
 });
 router.get("/icons", checkAdminAuth, async (req, res) => {
 try {
 const iconsBaseDir = path.join(process.cwd(), "public", "assets", "icons");
 const portraitsDir = path.join(process.cwd(), "public", "assets", "portraits");
 const results = [];
 function scanDirRecursive(dir, relPrefix = "/assets/icons", cat = "Ícone") {
 if (!fs.existsSync(dir)) return;
 const entries = fs.readdirSync(dir, { withFileTypes: true });
 for (const entry of entries) {
 const fullPath = path.join(dir, entry.name);
 if (entry.isDirectory()) {
 scanDirRecursive(fullPath, `${relPrefix}/${entry.name}`, cat);
 } else if (/\.(png|webp|jpg)$/i.test(entry.name)) {
 results.push({
 name: entry.name.replace(/\.[^/.]+$/, ""),
 path: `${relPrefix}/${entry.name}`,
 category: cat
 });
 }
 }
 }
 scanDirRecursive(iconsBaseDir, "/assets/icons", "Ícone");
 if (fs.existsSync(portraitsDir)) {
 const portraitFiles = fs.readdirSync(portraitsDir).filter(f => /\.(png|webp|jpg)$/i.test(f));
 for (const file of portraitFiles) {
 results.push({
 name: file.replace(/\.[^/.]+$/, ""),
 path: `/assets/portraits/${file}`,
 category: "Retrato"
 });
 }
 }
 res.json(results);
 } catch (err) {
 res.status(500).json({ ok: false, error: err.message });
 }
 });
}
```
