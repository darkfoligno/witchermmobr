# 10 - Admin, Helpers, UploadValidator, MapManager, DB e join_game (Part 5)

// FILE: src/routes/admin/mediaRouter.js (L1-L442)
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
 message: `Sprite '${cleanKey}' salvo com sucesso! (${pattern}, ${frameWidth}x${frameHeight} px, Escala ${scale}x)`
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
 error: `Sprite '${cleanKey}' está em uso por ${references.length} registro(s) e não pode ser excluído.`,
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
 } else if (manifestRow.url && /^https?:\/\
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

// FILE: src/routes/admin/systemRouter.js (L1-L381)
```js
import { db } from "../../db/client.js";
import { gameData } from "../../game/GameData.js";
import { AuthManager } from "../../network/auth.js";
import { exportDatabaseBackupJson } from "../../../scripts/backup_json.mjs";
export function registerSystemRoutes(router, { gameEngine, checkAdminAuth }) {
 router.get("/audit-logs", checkAdminAuth, async (_req, res) => {
 try {
 const rs = await db.execute("SELECT * FROM admin_audit_log ORDER BY created_at DESC LIMIT 100");
 res.json({ ok: true, logs: rs.rows });
 } catch (err) {
 res.status(500).json({ ok: false, error: err.message });
 }
 });
 router.get("/users", checkAdminAuth, async (req, res) => {
 try {
 const page = Math.max(1, parseInt(req.query.page || "1", 10));
 const limit = Math.max(1, Math.min(100, parseInt(req.query.limit || "10", 10)));
 const search = (req.query.search || "").trim();
 const roleFilter = req.query.role || "all";
 const statusFilter = req.query.status || "all";
 let whereClauses = [];
 let args = [];
 if (search) {
 whereClauses.push("(u.username LIKE ? OR u.email LIKE ? OR u.id LIKE ?)");
 const s = `%${search}%`;
 args.push(s, s, s);
 }
 if (roleFilter === "admin") {
 whereClauses.push("u.is_admin = 1");
 } else if (roleFilter === "user") {
 whereClauses.push("u.is_admin = 0");
 }
 if (statusFilter === "banned") {
 whereClauses.push("u.is_banned = 1");
 } else if (statusFilter === "active") {
 whereClauses.push("u.is_banned = 0");
 }
 const whereSql = whereClauses.length > 0 ? "WHERE " + whereClauses.join(" AND ") : "";
 const countRes = await db.execute({
 sql: `SELECT COUNT(*) as total FROM users u ${whereSql}`,
 args: [...args]
 });
 const total = Number(countRes.rows[0]?.total || 0);
 const totalPages = Math.max(1, Math.ceil(total / limit));
 const offset = (page - 1) * limit;
 const usersRes = await db.execute({
 sql: `SELECT u.id, u.username, u.email, u.is_admin, u.is_banned, u.created_at, u.last_login
 FROM users u
 ${whereSql}
 ORDER BY u.created_at DESC
 LIMIT ? OFFSET ?`,
 args: [...args, limit, offset]
 });
 const userIds = usersRes.rows.map(u => u.id);
 let charsByUser = {};
 if (userIds.length > 0) {
 const placeholders = userIds.map(() => "?").join(",");
 const charsRes = await db.execute({
 sql: `SELECT id, user_id, hero_id, name, level, map_id, gold, is_online FROM characters WHERE user_id IN (${placeholders})`,
 args: userIds
 });
 charsRes.rows.forEach(c => {
 if (!charsByUser[c.user_id]) charsByUser[c.user_id] = [];
 charsByUser[c.user_id].push(c);
 });
 }
 const onlineUserIds = new Set();
 if (gameEngine?.players) {
 for (const [_, p] of gameEngine.players.entries()) {
 if (p.userId) onlineUserIds.add(p.userId);
 }
 }
 const usersWithDetails = usersRes.rows.map(u => {
 const chars = charsByUser[u.id] || [];
 const isOnline = onlineUserIds.has(u.id) || chars.some(c => c.is_online === 1);
 return {
 ...u,
 is_online: isOnline ? 1 : 0,
 characters: chars,
 characters_count: chars.length
 };
 });
 let finalUsers = usersWithDetails;
 if (statusFilter === "online") {
 finalUsers = finalUsers.filter(u => u.is_online === 1);
 }
 res.json({
 ok: true,
 users: finalUsers,
 total,
 page,
 totalPages,
 limit
 });
 } catch (err) {
 res.status(500).json({ ok: false, error: err.message });
 }
 });
 router.post("/users/:id/toggle-ban", checkAdminAuth, async (req, res) => {
 try {
 const { id } = req.params;
 const userRes = await db.execute({ sql: "SELECT id, is_banned, username FROM users WHERE id = ?", args: [id] });
 if (userRes.rows.length === 0) return res.status(404).json({ ok: false, error: "Usuário não encontrado." });
 const currentBanned = userRes.rows[0].is_banned ? 1 : 0;
 const newBanned = currentBanned === 1 ? 0 : 1;
 await db.execute({
 sql: "UPDATE users SET is_banned = ?, token_version = COALESCE(token_version, 1) + 1 WHERE id = ?",
 args: [newBanned, id]
 });
 AuthManager.invalidateSessionCache(id);
 if (newBanned === 1 && gameEngine?.disconnectUser) {
 gameEngine.disconnectUser(id, "Sua conta foi banida pela administração.");
 }
 res.json({ ok: true, is_banned: newBanned, message: newBanned ? "Usuário banido e desconectado com sucesso." : "Banimento removido." });
 } catch (err) {
 res.status(500).json({ ok: false, error: err.message });
 }
 });
 router.post("/users/:id/toggle-admin", checkAdminAuth, async (req, res) => {
 try {
 const { id } = req.params;
 const userRes = await db.execute({ sql: "SELECT id, is_admin FROM users WHERE id = ?", args: [id] });
 if (userRes.rows.length === 0) return res.status(404).json({ ok: false, error: "Usuário não encontrado." });
 const currentAdmin = userRes.rows[0].is_admin ? 1 : 0;
 const newAdmin = currentAdmin === 1 ? 0 : 1;
 await db.execute({
 sql: "UPDATE users SET is_admin = ? WHERE id = ?",
 args: [newAdmin, id]
 });
 AuthManager.invalidateSessionCache(id);
 res.json({ ok: true, is_admin: newAdmin, message: newAdmin ? "Privilégio de Administrador concedido." : "Privilégio de Administrador revogado." });
 } catch (err) {
 res.status(500).json({ ok: false, error: err.message });
 }
 });
 router.post("/users/:id/reset-password", checkAdminAuth, async (req, res) => {
 try {
 const { id } = req.params;
 const { new_password } = req.body;
 if (!new_password || new_password.trim().length < 4) {
 return res.status(400).json({ ok: false, error: "A nova senha deve ter no mínimo 4 caracteres." });
 }
 const hash = await AuthManager.hashPassword(new_password.trim());
 await db.execute({
 sql: "UPDATE users SET password_hash = ?, token_version = COALESCE(token_version, 1) + 1 WHERE id = ?",
 args: [hash, id]
 });
 AuthManager.invalidateSessionCache(id);
 if (gameEngine?.disconnectUser) {
 gameEngine.disconnectUser(id, "Sua senha foi redefinida pela administração. Faça login novamente.");
 }
 res.json({ ok: true, message: "Senha redefinida e sessões anteriores revogadas com sucesso." });
 } catch (err) {
 res.status(500).json({ ok: false, error: err.message });
 }
 });
 router.delete("/users/:id", checkAdminAuth, async (req, res) => {
 try {
 const { id } = req.params;
 AuthManager.invalidateSessionCache(id);
 if (gameEngine?.disconnectUser) {
 gameEngine.disconnectUser(id, "Sua conta foi excluída pela administração.");
 }
 await db.execute({ sql: "DELETE FROM inventory WHERE character_id IN (SELECT id FROM characters WHERE user_id = ?)", args: [id] });
 await db.execute({ sql: "DELETE FROM characters WHERE user_id = ?", args: [id] });
 await db.execute({ sql: "DELETE FROM users WHERE id = ?", args: [id] });
 res.json({ ok: true, message: "Conta de usuário e personagens associados excluídos permanentemente." });
 } catch (err) {
 res.status(500).json({ ok: false, error: err.message });
 }
 });
 router.get("/security-logs", checkAdminAuth, async (req, res) => {
 try {
 const result = await db.execute("SELECT * FROM security_logs ORDER BY created_at DESC LIMIT 50");
 res.json(result.rows);
 } catch (err) {
 res.status(500).json({ ok: false, error: err.message });
 }
 });
 router.get("/audit-transactions", checkAdminAuth, async (req, res) => {
 try {
 const result = await db.execute("SELECT * FROM audit_transactions ORDER BY created_at DESC LIMIT 50");
 res.json(result.rows);
 } catch (err) {
 res.status(500).json({ ok: false, error: err.message });
 }
 });
 const SETTING_RULES = {
 combat_log_seconds: { type: "int", min: 0, max: 60, defaultValue: "10", label: "Tempo de trava em combate (s)" },
 start_map: { type: "map", defaultValue: "pomarbranco", label: "Mapa inicial padrão" },
 market_listing_fee_pct: { type: "number", min: 0, max: 50, defaultValue: "5", label: "Taxa de anúncio no leilão (%)" },
 party_hp_scaling_enabled: { type: "boolean", defaultValue: "true", label: "Escalonamento de HP em grupo" },
 party_hp_scaling_per_player: { type: "number", min: 0, max: 2, defaultValue: "0.35", label: "Bônus de HP por jogador extra no grupo" },
 base_speed_scale: { type: "number", min: 0.4, max: 3.0, defaultValue: "1.1", label: "Escala de velocidade base (BASE_SPEED_SCALE)" },
 monster_max_leash_px: { type: "int", min: 200, max: 2000, defaultValue: "650", label: "Raio máximo de perseguição de monstros (px)" }
 };
 router.get("/settings", checkAdminAuth, async (_req, res) => {
 try {
 const rs = await db.execute("SELECT key, value FROM game_settings ORDER BY key ASC");
 const map = new Map(rs.rows.map(r => [String(r.key), r]));
 const settings = Object.entries(SETTING_RULES).map(([key, rule]) => ({
 key,
 value: map.has(key) ? String(map.get(key).value) : rule.defaultValue,
 type: rule.type,
 min: rule.min ?? null,
 max: rule.max ?? null,
 label: rule.label
 }));
 for (const row of rs.rows) {
 if (!SETTING_RULES[row.key]) {
 settings.push({ key: row.key, value: String(row.value), type: "string", label: row.key });
 }
 }
 res.json({ ok: true, settings });
 } catch (err) {
 res.status(500).json({ ok: false, error: err.message });
 }
 });
 router.put("/settings", checkAdminAuth, async (req, res) => {
 try {
 const { key, value } = req.body || {};
 const rule = SETTING_RULES[key];
 if (!rule) {
 return res.status(400).json({ ok: false, error: `Configuração não permitida ou desconhecida: '${key}'.` });
 }
 let normalizedValue;
 if (rule.type === "int") {
 const n = Number(value);
 if (!Number.isInteger(n) || n < rule.min || n > rule.max) {
 return res.status(400).json({ ok: false, error: `'${key}' deve ser inteiro entre ${rule.min} e ${rule.max}.` });
 }
 normalizedValue = String(n);
 } else if (rule.type === "number") {
 const n = Number(value);
 if (!Number.isFinite(n) || n < rule.min || n > rule.max) {
 return res.status(400).json({ ok: false, error: `'${key}' deve ser número entre ${rule.min} e ${rule.max}.` });
 }
 normalizedValue = String(n);
 } else if (rule.type === "boolean") {
 const s = String(value).toLowerCase();
 if (s !== "true" && s !== "false" && s !== "1" && s !== "0") {
 return res.status(400).json({ ok: false, error: `'${key}' deve ser booleano (true/false).` });
 }
 normalizedValue = (s === "true" || s === "1") ? "true" : "false";
 } else if (rule.type === "map") {
 const mId = String(value || "").trim();
 const mRes = await db.execute({ sql: "SELECT id FROM maps WHERE id = ? LIMIT 1", args: [mId] });
 if (mRes.rows.length === 0) {
 return res.status(400).json({ ok: false, error: `Mapa '${mId}' não encontrado.` });
 }
 normalizedValue = mId;
 }
 await db.execute({
 sql: `INSERT INTO game_settings (key, value) VALUES (?, ?)
 ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
 args: [key, normalizedValue]
 });
 await gameData.loadAll();
 if (key === "base_speed_scale" && gameEngine?.players) {
 const newScale = Number(normalizedValue) || 1.1;
 for (const p of gameEngine.players.values()) {
 p.speedScale = newScale;
 p.baseSpeed = p.moveSpeed * newScale;
 p.resetMovementBudget?.();
 }
 }
 res.json({ ok: true, key, value: normalizedValue });
 } catch (err) {
 res.status(500).json({ ok: false, error: err.message });
 }
 });
 router.get("/characters/:id/assets", checkAdminAuth, async (req, res) => {
 try {
 const charId = String(req.params.id || "").trim();
 const charRes = await db.execute({
 sql: "SELECT id, user_id, hero_id, name, level, gold, map_id, pos_x, pos_y FROM characters WHERE id = ? LIMIT 1",
 args: [charId]
 });
 if (charRes.rows.length === 0) {
 return res.status(404).json({ ok: false, error: "Personagem não encontrado." });
 }
 const invRes = await db.execute({
 sql: `SELECT inv.id, inv.item_id, inv.quantity, inv.equipped, inv.slot_index, it.name AS item_name, it.type AS item_type, it.rarity
 FROM inventory inv
 LEFT JOIN items it ON it.id = inv.item_id
 WHERE inv.character_id = ?
 ORDER BY inv.equipped DESC, inv.slot_index ASC`,
 args: [charId]
 });
 const mailRes = await db.execute({
 sql: `SELECT id, from_name, subject, body, gold, items, claimed, created_at
 FROM mail
 WHERE to_character_id = ?
 ORDER BY created_at DESC LIMIT 50`,
 args: [charId]
 });
 res.json({
 ok: true,
 character: charRes.rows[0],
 inventory: invRes.rows || [],
 mail: mailRes.rows || []
 });
 } catch (err) {
 res.status(500).json({ ok: false, error: err.message });
 }
 });
 router.get("/backup/export", checkAdminAuth, async (_req, res) => {
 try {
 const data = await exportDatabaseBackupJson();
 const stamp = new Date().toISOString().replace(/[-:T]/g, "").slice(0, 14);
 res.setHeader("Content-Type", "application/json; charset=utf-8");
 res.setHeader("Content-Disposition", `attachment; filename="witchermmo_backup_${stamp}.json"`);
 res.send(JSON.stringify(data));
 } catch (err) {
 res.status(500).json({ ok: false, error: err.message });
 }
 });
 router.post("/reload-cache", checkAdminAuth, async (req, res) => {
 try {
 await gameData.loadAll();
 await gameEngine.mapManager.loadAllMaps();
 if (gameEngine?.loot) await gameEngine.loot.init();
 res.json({ ok: true, message: "Cache recarregado com sucesso no servidor!" });
 } catch (err) {
 res.status(500).json({ ok: false, error: err.message });
 }
 });
}
```

// FILE: src/services/aiAssistant.js (L1-L457)
```js
import { db } from "../db/client.js";
import { gameData } from "../game/GameData.js";
import { MonsterPayloadSchema, NpcPayloadSchema, ItemPayloadSchema } from "../security/schemas.js";
const draftsStore = new Map();
const undoStore = new Map();
export const SUPPORTED_EVENT_ACTION_TYPES = [
 "show_message",
 "give_gold",
 "heal",
 "set_switch",
 "teleport",
 "give_item",
 "set_variable"
];
export function getGeminiConfig() {
 const dbKey = gameData.getSetting ? gameData.getSetting("gemini_api_key", "") : "";
 const dbModel = gameData.getSetting ? gameData.getSetting("gemini_model", "") : "";
 const apiKey = String(process.env.GEMINI_API_KEY || dbKey || "").trim();
 const model = String(process.env.GEMINI_MODEL || dbModel || "gemini-flash-latest").trim();
 const maskedKey = apiKey.length > 8 ? `${apiKey.slice(0, 5)}...${apiKey.slice(-4)}` : (apiKey ? "***" : "");
 return { apiKey, model, hasApiKey: Boolean(apiKey), maskedKey };
}
export function isAiEnabled() {
 const { hasApiKey } = getGeminiConfig();
 return hasApiKey || String(process.env.AI_ENABLED || "false").toLowerCase() === "true";
}
export function getAiAssistantStatus() {
 const { hasApiKey, maskedKey, model } = getGeminiConfig();
 return {
 aiEnabled: isAiEnabled(),
 hasApiKey,
 maskedKey,
 model,
 supportedTargets: ["monster", "npc", "item", "status_effect", "event", "hero_skill", "monster_behavior"]
 };
}
export async function buildLiveDbContext() {
 const [mapsRes, itemsRes, monsRes, npcsRes, statesRes] = await Promise.all([
 db.execute("SELECT id, name FROM maps ORDER BY id ASC LIMIT 30").catch(() => ({ rows: [] })),
 db.execute("SELECT id, code, name, type FROM items WHERE COALESCE(status,'active') != 'unimplemented' ORDER BY id ASC LIMIT 80").catch(() => ({ rows: [] })),
 db.execute("SELECT id, code, name FROM monsters ORDER BY id ASC LIMIT 40").catch(() => ({ rows: [] })),
 db.execute("SELECT id, name FROM npcs ORDER BY id ASC LIMIT 40").catch(() => ({ rows: [] })),
 db.execute("SELECT id, name, type, duration_ms FROM status_effects ORDER BY id ASC LIMIT 40").catch(() => ({ rows: [] }))
 ]);
 return {
 eventActionTypes: SUPPORTED_EVENT_ACTION_TYPES,
 maps: mapsRes.rows.map(r => ({ id: r.id, name: r.name })),
 items: itemsRes.rows.map(r => ({ id: r.id, code: r.code, name: r.name, type: r.type })),
 monsters: monsRes.rows.map(r => ({ id: r.id, code: r.code, name: r.name })),
 npcs: npcsRes.rows.map(r => ({ id: r.id, name: r.name })),
 statusEffects: statesRes.rows.map(r => ({ id: r.id, name: r.name, type: r.type, duration_ms: r.duration_ms }))
 };
}
function slugify(text, fallback) {
 const s = String(text || "")
 .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
 .toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 32);
 return s || fallback;
}
function buildDeterministicDraft(targetType, prompt, liveCtx) {
 const cleanPrompt = String(prompt || "").trim().slice(0, 500);
 const slug = slugify(cleanPrompt.split(/\s+/).slice(0, 3).join("_"), `${targetType}_${Date.now()}`);
 const id = `ai_${targetType}_${slug}`;
 if (targetType === "monster") {
 return {
 id, code: slug, name: cleanPrompt.slice(0, 50) || "Monstro Rascunho IA",
 type: "necrophage", level: 5, max_hp: 320, attack_power: 28, defense: 12,
 magic_attack: 15, magic_defense: 10, move_speed: 95, aggro_radius: 180,
 attack_range: 48, attack_cooldown_ms: 1400, exp_reward: 65,
 sprite_key: "afogador", behavior: "aggressive", scale: 0.28, respawn_sec: 30
 };
 }
 if (targetType === "npc") {
 return {
 id, name: cleanPrompt.slice(0, 50) || "NPC Rascunho IA", title: "Viajante do Continente",
 sprite: "vesemir", scale: 0.24, facing: "down", interaction_radius: 60,
 is_active: 1, has_collision: 1, role_type: "dialogue", behavior: "static",
 dialogue_data: { pages: [{ id: "p1", speaker: cleanPrompt.slice(0, 30) || "NPC", text: `Saudações, bruxo. (${cleanPrompt.slice(0, 120)})`, options: [{ text: "Adeus.", action: "close" }] }] },
 shop_items: []
 };
 }
 if (targetType === "item") {
 return {
 id, code: slug, name: cleanPrompt.slice(0, 50) || "Item Rascunho IA",
 type: "consumable", rarity: "rare", price: 150,
 description: cleanPrompt.slice(0, 200) || "Criado via Assistente de IA.",
 icon_url: "/assets/icons/slot_mochila.png", use_effect: { healHp: 80 }
 };
 }
 if (targetType === "status_effect") {
 return {
 id, name: cleanPrompt.slice(0, 50) || "Estado Rascunho IA",
 type: "buff", icon: "✨", duration_ms: 6000, tick_ms: 1000,
 dot_damage: 0, hot_heal: 15, defense_flat: 10, defense_mult: 1.0,
 attack_mult: 1.1, speed_mult: 1.0, shield_reflect: 0,
 blocks_action: 0, stackable: 0, description: cleanPrompt.slice(0, 200)
 };
 }
 const defaultMapId = liveCtx?.maps?.[0]?.id || "pomarbranco";
 const potionItem = (liveCtx?.items || []).find(i => /pot|pocao|swallow/i.test(i.id) || /po[çc][ãa]o/i.test(i.name));
 return {
 id,
 mapId: defaultMapId,
 x: 16,
 y: 16,
 name: cleanPrompt.slice(0, 50) || "Evento Rascunho IA",
 trigger: "PLAYER_INTERACT_E",
 conditions: [],
 thenActions: [
 ...(potionItem ? [{ type: "give_item", itemId: potionItem.id, qty: 1 }] : []),
 { type: "show_message", text: cleanPrompt.slice(0, 180) || "Evento acionado!" }
 ],
 elseActions: []
 };
}
export async function callGeminiJson(systemInstruction, userPrompt, overrideConfig = {}) {
 const cfg = getGeminiConfig();
 const apiKey = String(overrideConfig.apiKey || cfg.apiKey || "").trim();
 const model = String(overrideConfig.model || cfg.model || "gemini-flash-latest").trim();
 if (!apiKey) return null;
 const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
 const res = await fetch(url, {
 method: "POST",
 headers: {
 "Content-Type": "application/json",
 "X-goog-api-key": apiKey
 },
 body: JSON.stringify({
 contents: [{ role: "user", parts: [{ text: `${systemInstruction}\n\nPedido do admin: ${userPrompt}` }] }],
 generationConfig: { responseMimeType: "application/json", temperature: 0.25 }
 })
 });
 if (!res.ok) {
 const errBody = await res.text().catch(() => "");
 throw new Error(`Gemini HTTP ${res.status}${errBody ? `: ${errBody.slice(0, 140)}` : ""}`);
 }
 const body = await res.json();
 const rawText = body?.candidates?.[0]?.content?.parts?.[0]?.text || "";
 const cleaned = rawText.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
 return JSON.parse(cleaned);
}
export async function generateSkillEffectWithGemini({ mode, prompt, context = {} } = {}) {
 const { hasApiKey, model } = getGeminiConfig();
 if (!hasApiKey) {
 return { ok: false, status: 400, error: "Gemini API Key não configurada no /admin." };
 }
 const cleanPrompt = String(prompt || "").trim();
 if (cleanPrompt.length < 4) {
 return { ok: false, status: 400, error: "Descreva o efeito desejado (mínimo 4 caracteres)." };
 }
 const systemInstruction = mode === "monster_behavior"
 ? [
 "Você é o Assistente de IA do motor de combate de The Witcher MMO 2D.",
 "Gere APENAS um objeto JSON válido para o campo `special_behaviors` de um monstro/boss.",
 "Campos suportados: immunities (array de 'physical','magic','fire','poison','stun'), fleeBelowHpPercent (number 0-90), enrageBelowHpPercent (number 0-90), enrageAtkMult (number 1.1-2.5), reflectDamagePercent (number 0-50), healOnHitPercent (number 0-50), periodicAoEDamage (number), periodicCooldownMs (number), summonCode (string), description (string).",
 `Contexto do monstro: ${JSON.stringify(context)}`
 ].join("\n")
 : [
 "Você é o Assistente de IA do motor de habilidades de heróis de The Witcher MMO 2D.",
 "Gere APENAS um objeto JSON válido com os campos exatos da habilidade:",
 "{ effect_type, target_mode, formula, damage_multiplier, energy_cost, cooldown_ms, range, duration_ms, animation_id, description }",
 "Valores permitidos:",
 "- effect_type: 'damage' | 'magic_damage' | 'dot' | 'aoe' | 'projectile' | 'heal' | 'buff' | 'shield' | 'dash' | 'stun'",
 "- target_mode: 'single_enemy' | 'aoe_enemies' | 'line' | 'self' | 'ally'",
 "- formula: use variáveis 'a.atk', 'a.mat', 'b.def', 'b.mdef' (ex: 'a.atk * 1.6 - b.def * 0.25' ou 'a.mat * 1.8 - b.mdef * 0.2')",
 "- animation_id: 'anim_slash' | 'anim_fire' | 'anim_ice' | 'anim_lightning' | 'anim_heal' | 'anim_shield' | 'anim_shadow'",
 `Contexto da habilidade: ${JSON.stringify(context)}`
 ].join("\n");
 try {
 const data = await callGeminiJson(systemInstruction, cleanPrompt);
 return { ok: true, data, model };
 } catch (err) {
 return { ok: false, status: 502, error: `Falha ao consultar Gemini: ${err.message}` };
 }
}
async function callGeminiForDraft(targetType, prompt, liveCtx) {
 const systemInstruction = [
 "Você é o Assistente de IA do painel /admin de The Witcher MMO 2D.",
 "Responda EXCLUSIVAMENTE com um objeto JSON válido (sem markdown, sem comentários).",
 `Tipo solicitado: ${targetType}.`,
 "Use SOMENTE IDs existentes no banco ao vivo abaixo:",
 JSON.stringify(liveCtx),
 targetType === "event"
 ? `Para eventos, retorne: { id, mapId, x, y, name, trigger: "PLAYER_INTERACT_E", conditions: [], thenActions: [...], elseActions: [] }. Use apenas action.type em ${JSON.stringify(SUPPORTED_EVENT_ACTION_TYPES)}.`
 : ""
 ].join("\n");
 return callGeminiJson(systemInstruction, prompt);
}
function validateDraftPayload(targetType, payload) {
 if (targetType === "monster") {
 const res = MonsterPayloadSchema.safeParse(payload);
 return res.success ? { ok: true } : { ok: false, errors: res.error.issues.map(i => `${i.path.join(".")}: ${i.message}`) };
 }
 if (targetType === "npc") {
 const res = NpcPayloadSchema.safeParse(payload);
 return res.success ? { ok: true } : { ok: false, errors: res.error.issues.map(i => `${i.path.join(".")}: ${i.message}`) };
 }
 if (targetType === "item") {
 const res = ItemPayloadSchema.safeParse(payload);
 return res.success ? { ok: true } : { ok: false, errors: res.error.issues.map(i => `${i.path.join(".")}: ${i.message}`) };
 }
 if (targetType === "event") {
 if (!payload || !payload.id || !payload.name) return { ok: false, errors: ["id e name são obrigatórios"] };
 const actions = [...(payload.thenActions || []), ...(payload.elseActions || [])];
 for (const act of actions) {
 if (!SUPPORTED_EVENT_ACTION_TYPES.includes(act.type)) {
 return { ok: false, errors: [`Ação de evento sem handler no servidor: ${act.type}`] };
 }
 }
 return { ok: true };
 }
 if (!payload || !payload.id || !payload.name) {
 return { ok: false, errors: ["id e name são obrigatórios"] };
 }
 return { ok: true };
}
export async function generateAiDraft({ targetType, prompt }) {
 if (!isAiEnabled()) {
 return {
 ok: false,
 status: 503,
 aiEnabled: false,
 error: "Assistente de IA desativado (AI_ENABLED=false). Defina AI_ENABLED=true no ambiente para gerar rascunhos."
 };
 }
 const type = String(targetType || "").trim().toLowerCase();
 if (!["monster", "npc", "item", "status_effect", "event"].includes(type)) {
 return { ok: false, status: 400, error: `Tipo de alvo inválido: ${type}` };
 }
 const cleanPrompt = String(prompt || "").trim();
 if (cleanPrompt.length < 3) {
 return { ok: false, status: 400, error: "Prompt muito curto (mínimo 3 caracteres)." };
 }
 const liveCtx = await buildLiveDbContext();
 let payload = null;
 let source = "local_structured_draft";
 const { hasApiKey } = getGeminiConfig();
 if (hasApiKey) {
 try {
 payload = await callGeminiForDraft(type, cleanPrompt, liveCtx);
 source = "gemini_api";
 } catch (err) {
 return { ok: false, status: 502, error: `Falha ao consultar Gemini: ${err.message}` };
 }
 } else {
 payload = buildDeterministicDraft(type, cleanPrompt, liveCtx);
 }
 const validation = validateDraftPayload(type, payload);
 if (!validation.ok) {
 return { ok: false, status: 400, error: "Rascunho rejeitado pela validação de schema.", details: validation.errors };
 }
 const draftId = `draft_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
 const draft = {
 draftId,
 targetType: type,
 prompt: cleanPrompt,
 source,
 payload,
 validation,
 contextSummary: {
 maps: liveCtx.maps.length,
 items: liveCtx.items.length,
 monsters: liveCtx.monsters.length,
 npcs: liveCtx.npcs.length,
 statusEffects: liveCtx.statusEffects.length
 },
 createdAt: new Date().toISOString()
 };
 draftsStore.set(draftId, draft);
 if (draftsStore.size > 100) {
 const firstKey = draftsStore.keys().next().value;
 draftsStore.delete(firstKey);
 }
 return { ok: true, draft };
}
export async function applyAiDraft({ draftId, adminUserId = "admin_key", ip = "127.0.0.1", gameEngine = null }) {
 const draft = draftsStore.get(String(draftId || ""));
 if (!draft) return { ok: false, status: 404, error: "Rascunho não encontrado ou expirado." };
 const validation = validateDraftPayload(draft.targetType, draft.payload);
 if (!validation.ok) {
 return { ok: false, status: 400, error: "Validação falhou antes de aplicar.", details: validation.errors };
 }
 const p = draft.payload;
 let table = null;
 let prevRow = null;
 if (draft.targetType === "event") {
 table = "maps";
 const targetMapId = String(p.mapId || "pomarbranco");
 const mRes = await db.execute({ sql: "SELECT id, published_data, draft_data FROM maps WHERE id = ? LIMIT 1", args: [targetMapId] });
 if (mRes.rows.length === 0) return { ok: false, status: 404, error: `Mapa '${targetMapId}' não encontrado.` };
 prevRow = mRes.rows[0];
 const pubData = JSON.parse(prevRow.published_data || "{}");
 const draftData = JSON.parse(prevRow.draft_data || prevRow.published_data || "{}");
 if (!Array.isArray(pubData.events)) pubData.events = [];
 if (!Array.isArray(draftData.events)) draftData.events = [];
 const evObj = {
 id: p.id,
 name: p.name,
 x: Number(p.x ?? 16),
 y: Number(p.y ?? 16),
 trigger: p.trigger || "PLAYER_INTERACT_E",
 conditions: p.conditions || [],
 thenActions: p.thenActions || [],
 elseActions: p.elseActions || []
 };
 pubData.events = [...pubData.events.filter(e => e.id !== evObj.id), evObj];
 draftData.events = [...draftData.events.filter(e => e.id !== evObj.id), evObj];
 await db.execute({
 sql: "UPDATE maps SET published_data = ?, draft_data = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
 args: [JSON.stringify(pubData), JSON.stringify(draftData), targetMapId]
 });
 if (gameEngine?.mapManager) {
 await gameEngine.mapManager.syncWorldDataFromDB("maps", targetMapId);
 }
 const undoId = `undo_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
 undoStore.set(undoId, { undoId, table: "maps", id: targetMapId, targetType: "event", prevRow, createdAt: new Date().toISOString() });
 await db.execute({
 sql: `INSERT INTO admin_audit_log (id, admin_user_id, action, target, details, ip)
 VALUES (?, ?, 'AI_APPLY:event', ?, ?, ?)`,
 args: [`aud_ai_${Date.now()}_${Math.floor(Math.random() * 10000)}`, String(adminUserId), `${targetMapId}:${evObj.id}`, JSON.stringify({ draftId, undoId }).slice(0, 1000), ip]
 }).catch(() => {});
 return { ok: true, undoId, id: evObj.id, mapId: targetMapId, table: "maps", event: evObj, message: `Evento '${evObj.name}' aplicado no mapa '${targetMapId}'.` };
 }
 if (draft.targetType === "status_effect") {
 table = "status_effects";
 const prev = await db.execute({ sql: "SELECT * FROM status_effects WHERE id = ?", args: [p.id] });
 prevRow = prev.rows[0] || null;
 await db.execute({
 sql: `INSERT INTO status_effects
 (id, name, type, icon, duration_ms, tick_ms, dot_damage, hot_heal, defense_flat, defense_mult, attack_mult, speed_mult, shield_reflect, blocks_action, stackable, description)
 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
 ON CONFLICT(id) DO UPDATE SET name=excluded.name, type=excluded.type, duration_ms=excluded.duration_ms, description=excluded.description`,
 args: [p.id, p.name, p.type, p.icon, p.duration_ms, p.tick_ms, p.dot_damage, p.hot_heal, p.defense_flat, p.defense_mult, p.attack_mult, p.speed_mult, p.shield_reflect, p.blocks_action ? 1 : 0, p.stackable ? 1 : 0, p.description]
 });
 } else if (draft.targetType === "monster") {
 table = "monsters";
 const prev = await db.execute({ sql: "SELECT * FROM monsters WHERE id = ?", args: [p.id] });
 prevRow = prev.rows[0] || null;
 await db.execute({
 sql: `INSERT INTO monsters (id, code, name, type, level, max_hp, attack_power, defense, magic_attack, magic_defense, move_speed, aggro_radius, attack_range, attack_cooldown_ms, exp_reward, sprite_key, behavior, scale, respawn_sec)
 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
 ON CONFLICT(id) DO UPDATE SET name=excluded.name, max_hp=excluded.max_hp, attack_power=excluded.attack_power`,
 args: [p.id, p.code, p.name, p.type, p.level, p.max_hp, p.attack_power, p.defense, p.magic_attack, p.magic_defense, p.move_speed, p.aggro_radius, p.attack_range, p.attack_cooldown_ms, p.exp_reward, p.sprite_key, p.behavior, p.scale, p.respawn_sec]
 });
 } else if (draft.targetType === "npc") {
 table = "npcs";
 const prev = await db.execute({ sql: "SELECT * FROM npcs WHERE id = ?", args: [p.id] });
 prevRow = prev.rows[0] || null;
 await db.execute({
 sql: `INSERT INTO npcs (id, name, title, sprite, scale, facing, interaction_radius, is_active, has_collision, role_type, behavior, dialogue_data, shop_items)
 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
 ON CONFLICT(id) DO UPDATE SET name=excluded.name, title=excluded.title, dialogue_data=excluded.dialogue_data`,
 args: [p.id, p.name, p.title, p.sprite, p.scale, p.facing, p.interaction_radius, p.is_active, p.has_collision, p.role_type, p.behavior, JSON.stringify(p.dialogue_data || {}), JSON.stringify(p.shop_items || [])]
 });
 } else if (draft.targetType === "item") {
 table = "items";
 const prev = await db.execute({ sql: "SELECT * FROM items WHERE id = ?", args: [p.id] });
 prevRow = prev.rows[0] || null;
 await db.execute({
 sql: `INSERT INTO items (id, code, name, type, rarity, price, description, icon_url, use_effect)
 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
 ON CONFLICT(id) DO UPDATE SET name=excluded.name, description=excluded.description, price=excluded.price`,
 args: [p.id, p.code, p.name, p.type, p.rarity, p.price, p.description, p.icon_url, JSON.stringify(p.use_effect || {})]
 });
 }
 await gameData.loadAll();
 const undoId = `undo_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
 undoStore.set(undoId, { undoId, table, id: p.id, targetType: draft.targetType, prevRow, createdAt: new Date().toISOString() });
 await db.execute({
 sql: `INSERT INTO admin_audit_log (id, admin_user_id, action, target, details, ip)
 VALUES (?, ?, ?, ?, ?, ?)`,
 args: [`aud_ai_${Date.now()}_${Math.floor(Math.random() * 10000)}`, String(adminUserId), `AI_APPLY:${draft.targetType}`, p.id, JSON.stringify({ draftId, undoId }).slice(0, 1000), ip]
 }).catch(() => {});
 return { ok: true, undoId, id: p.id, table, message: `Rascunho '${p.name}' aplicado em ${table}. Você pode desfazer a qualquer momento.` };
}
export async function undoAiApply({ undoId, adminUserId = "admin_key", ip = "127.0.0.1", gameEngine = null }) {
 const entry = undoStore.get(String(undoId || ""));
 if (!entry) return { ok: false, status: 404, error: "Registro de Desfazer não encontrado ou já utilizado." };
 const ALLOWED_TABLES = new Set(["status_effects", "monsters", "npcs", "items", "maps"]);
 if (!ALLOWED_TABLES.has(entry.table)) {
 return { ok: false, status: 400, error: "Tabela de desfazer inválida." };
 }
 if (entry.table === "maps" && entry.prevRow) {
 await db.execute({
 sql: "UPDATE maps SET published_data = ?, draft_data = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
 args: [entry.prevRow.published_data, entry.prevRow.draft_data, entry.id]
 });
 if (gameEngine?.mapManager) {
 await gameEngine.mapManager.syncWorldDataFromDB("maps", entry.id);
 }
 } else if (!entry.prevRow) {
 await db.execute({ sql: `DELETE FROM ${entry.table} WHERE id = ?`, args: [entry.id] });
 } else {
 const cols = Object.keys(entry.prevRow);
 const placeholders = cols.map(() => "?").join(", ");
 await db.execute({
 sql: `INSERT OR REPLACE INTO ${entry.table} (${cols.join(", ")}) VALUES (${placeholders})`,
 args: cols.map((c) => entry.prevRow[c])
 });
 }
 undoStore.delete(undoId);
 await gameData.loadAll();
 await db.execute({
 sql: `INSERT INTO admin_audit_log (id, admin_user_id, action, target, details, ip)
 VALUES (?, ?, ?, ?, ?, ?)`,
 args: [`aud_aiu_${Date.now()}_${Math.floor(Math.random() * 10000)}`, String(adminUserId), `AI_UNDO:${entry.targetType}`, entry.id, JSON.stringify({ undoId, restored: Boolean(entry.prevRow) }), ip]
 }).catch(() => {});
 return { ok: true, id: entry.id, table: entry.table, message: `Alteração em ${entry.table} ('${entry.id}') desfeita com sucesso!` };
}
```

