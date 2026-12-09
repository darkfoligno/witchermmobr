# 10 - Admin, Helpers, UploadValidator, MapManager, DB e join_game (Part 6)

// FILE: src/storage/mediaStorage.js (L1-L312)
```js
import crypto from "crypto";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { db } from "../db/client.js";
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "../..");
function sha256Hex(data) {
 return crypto.createHash("sha256").update(data).digest("hex");
}
function hmacSha256(key, msg) {
 return crypto.createHmac("sha256", key).update(msg).digest();
}
export function getR2Config() {
 const accountId = (process.env.R2_ACCOUNT_ID || "").trim();
 const accessKeyId = (process.env.R2_ACCESS_KEY_ID || "").trim();
 const secretAccessKey = (process.env.R2_SECRET_ACCESS_KEY || "").trim();
 const bucket = (process.env.R2_BUCKET || "").trim();
 const publicUrl = (process.env.R2_PUBLIC_URL || "").trim().replace(/\/+$/, "");
 const enabled = Boolean(accountId && accessKeyId && secretAccessKey && bucket && publicUrl);
 return { enabled, accountId, accessKeyId, secretAccessKey, bucket, publicUrl };
}
export function isR2Enabled() {
 return getR2Config().enabled;
}
export function getStorageStatus() {
 const cfg = getR2Config();
 if (cfg.enabled) {
 return {
 mode: "r2",
 persistent: true,
 publicUrl: cfg.publicUrl,
 warning: null
 };
 }
 return {
 mode: "local",
 persistent: false,
 publicUrl: null,
 warning: "uploads não persistem em produção"
 };
}
let bootWarningLogged = false;
export function logStorageBootStatus() {
 if (bootWarningLogged) return;
 bootWarningLogged = true;
 const st = getStorageStatus();
 if (st.mode === "r2") {
 console.log(`[MediaStorage] Cloudflare R2 ativo (${st.publicUrl}).`);
 } else {
 console.warn("⚠️ [MediaStorage] Cloudflare R2 não configurado (R2_* ausentes): usando disco local — uploads não persistem em produção.");
 }
}
async function uploadToR2(objectKey, buffer, contentType) {
 const cfg = getR2Config();
 const host = `${cfg.accountId}.r2.cloudflarestorage.com`;
 const cleanKey = String(objectKey).replace(/^\/+/, "");
 const canonicalUri = `/${cfg.bucket}/${cleanKey.split("/").map(encodeURIComponent).join("/")}`;
 const now = new Date();
 const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
 const dateStamp = amzDate.slice(0, 8);
 const region = "auto";
 const service = "s3";
 const payloadHash = sha256Hex(buffer);
 const canonicalHeaders =
 `content-type:${contentType}\n` +
 `host:${host}\n` +
 `x-amz-content-sha256:${payloadHash}\n` +
 `x-amz-date:${amzDate}\n`;
 const signedHeaders = "content-type;host;x-amz-content-sha256;x-amz-date";
 const canonicalRequest = [
 "PUT",
 canonicalUri,
 "",
 canonicalHeaders,
 signedHeaders,
 payloadHash
 ].join("\n");
 const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
 const stringToSign = [
 "AWS4-HMAC-SHA256",
 amzDate,
 credentialScope,
 sha256Hex(canonicalRequest)
 ].join("\n");
 const kDate = hmacSha256(`AWS4${cfg.secretAccessKey}`, dateStamp);
 const kRegion = hmacSha256(kDate, region);
 const kService = hmacSha256(kRegion, service);
 const kSigning = hmacSha256(kService, "aws4_request");
 const signature = crypto.createHmac("sha256", kSigning).update(stringToSign).digest("hex");
 const authHeader = `AWS4-HMAC-SHA256 Credential=${cfg.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;
 const url = `https://${host}${canonicalUri}`;
 const res = await fetch(url, {
 method: "PUT",
 headers: {
 "Content-Type": contentType,
 "x-amz-content-sha256": payloadHash,
 "x-amz-date": amzDate,
 Authorization: authHeader
 },
 body: buffer
 });
 if (!res.ok) {
 const errText = await res.text().catch(() => "");
 throw new Error(`Falha ao enviar para Cloudflare R2 (HTTP ${res.status}): ${errText.slice(0, 200)}`);
 }
 return {
 storage: "r2",
 url: `${cfg.publicUrl}/${cleanKey}`,
 key: cleanKey
 };
}
export async function deleteFromR2(objectKey) {
 const cfg = getR2Config();
 if (!cfg.enabled) return false;
 const host = `${cfg.accountId}.r2.cloudflarestorage.com`;
 const cleanKey = String(objectKey).replace(/^\/+/, "");
 const canonicalUri = `/${cfg.bucket}/${cleanKey.split("/").map(encodeURIComponent).join("/")}`;
 const now = new Date();
 const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
 const dateStamp = amzDate.slice(0, 8);
 const region = "auto";
 const service = "s3";
 const payloadHash = sha256Hex("");
 const canonicalHeaders =
 `host:${host}\n` +
 `x-amz-content-sha256:${payloadHash}\n` +
 `x-amz-date:${amzDate}\n`;
 const signedHeaders = "host;x-amz-content-sha256;x-amz-date";
 const canonicalRequest = ["DELETE", canonicalUri, "", canonicalHeaders, signedHeaders, payloadHash].join("\n");
 const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
 const stringToSign = ["AWS4-HMAC-SHA256", amzDate, credentialScope, sha256Hex(canonicalRequest)].join("\n");
 const kDate = hmacSha256(`AWS4${cfg.secretAccessKey}`, dateStamp);
 const kRegion = hmacSha256(kDate, region);
 const kService = hmacSha256(kRegion, service);
 const kSigning = hmacSha256(kService, "aws4_request");
 const signature = crypto.createHmac("sha256", kSigning).update(stringToSign).digest("hex");
 const res = await fetch(`https://${host}${canonicalUri}`, {
 method: "DELETE",
 headers: {
 "x-amz-content-sha256": payloadHash,
 "x-amz-date": amzDate,
 Authorization: `AWS4-HMAC-SHA256 Credential=${cfg.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`
 }
 });
 return res.ok || res.status === 404;
}
export async function uploadBackupToR2(filename, jsonString, maxKeep = 7) {
 const objectKey = `backups/${path.basename(filename)}`;
 const uploaded = await uploadToR2(objectKey, Buffer.from(jsonString, "utf8"), "application/json");
 let history = [];
 try {
 const prev = await db.execute({ sql: "SELECT meta FROM scheduler_runs WHERE job_key = 'r2_backups' LIMIT 1", args: [] });
 if (prev.rows[0]?.meta) history = JSON.parse(prev.rows[0].meta);
 } catch {}
 if (!Array.isArray(history)) history = [];
 history.unshift(objectKey);
 const toDelete = history.slice(maxKeep);
 const kept = history.slice(0, maxKeep);
 for (const oldKey of toDelete) {
 await deleteFromR2(oldKey).catch(() => {});
 }
 await db.execute({
 sql: `INSERT INTO scheduler_runs (job_key, last_run_at, meta) VALUES ('r2_backups', ?, ?)
 ON CONFLICT(job_key) DO UPDATE SET last_run_at = excluded.last_run_at, meta = excluded.meta`,
 args: [new Date().toISOString(), JSON.stringify(kept)]
 }).catch(() => {});
 return { ...uploaded, retainedCount: kept.length, prunedCount: toDelete.length };
}
export async function reconcileMediaManifest() {
 try {
 const res = await db.execute("SELECT id, key, url, storage, status FROM media_manifest");
 let markedMissing = 0;
 let markedOk = 0;
 for (const row of res.rows) {
 if (row.storage === "r2") continue;
 const rel = String(row.url || "").replace(/^\/+/, "");
 const exists = Boolean(rel && fs.existsSync(path.join(rootDir, "public", rel)));
 const nextStatus = exists ? "ok" : "missing";
 if (row.status !== nextStatus) {
 await db.execute({
 sql: "UPDATE media_manifest SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
 args: [nextStatus, row.id]
 });
 }
 if (!exists) markedMissing++;
 else markedOk++;
 }
 if (markedMissing > 0) {
 console.warn(`[MediaStorage] Reconciliação no boot: ${markedMissing} entrada(s) marcada(s) como 'missing' em media_manifest.`);
 }
 return { checked: res.rows.length, ok: markedOk, missing: markedMissing };
 } catch (err) {
 console.warn("[MediaStorage] Aviso na reconciliação de media_manifest:", err.message);
 return { checked: 0, ok: 0, missing: 0 };
 }
}
export async function listMissingMediaManifest() {
 const res = await db.execute("SELECT id, key, category, url, storage, status, updated_at FROM media_manifest WHERE status = 'missing' ORDER BY key ASC");
 return res.rows;
}
export async function saveUploadedMedia({ subdir, filename, buffer, contentType = "application/octet-stream" }) {
 const safeSubdir = String(subdir || "uploads").replace(/[^a-zA-Z0-9_/-]/g, "").replace(/^\/+|\/+$/g, "");
 const safeName = path.basename(String(filename));
 if (isR2Enabled()) {
 const objectKey = `${safeSubdir}/${safeName}`;
 return await uploadToR2(objectKey, buffer, contentType);
 }
 const targetDir = path.join(rootDir, "public", "assets", safeSubdir);
 if (!fs.existsSync(targetDir)) fs.mkdirSync(targetDir, { recursive: true });
 const targetPath = path.join(targetDir, safeName);
 fs.writeFileSync(targetPath, buffer);
 return {
 storage: "local",
 url: `/assets/${safeSubdir}/${safeName}`,
 localPath: targetPath,
 warning: "uploads não persistem em produção"
 };
}
export async function upsertMediaManifest({ key, category, url, storage = "local", width = null, height = null, frameWidth = null, frameHeight = null }) {
 const id = `mm_${category}_${key}`;
 await db.execute({
 sql: `INSERT INTO media_manifest (id, key, category, url, storage, width, height, frame_width, frame_height, updated_at)
 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
 ON CONFLICT(key) DO UPDATE SET
 category = excluded.category,
 url = excluded.url,
 storage = excluded.storage,
 width = COALESCE(excluded.width, media_manifest.width),
 height = COALESCE(excluded.height, media_manifest.height),
 frame_width = COALESCE(excluded.frame_width, media_manifest.frame_width),
 frame_height = COALESCE(excluded.frame_height, media_manifest.frame_height),
 updated_at = CURRENT_TIMESTAMP`,
 args: [id, key, category, url, storage, width, height, frameWidth, frameHeight]
 });
}
export async function deleteMediaManifest(key) {
 await db.execute({
 sql: "DELETE FROM media_manifest WHERE key = ? OR id = ?",
 args: [key, `mm_spritesheet_${key}`]
 });
}
export async function listMediaManifest(category = null) {
 if (category) {
 const res = await db.execute({
 sql: "SELECT * FROM media_manifest WHERE category = ? ORDER BY key ASC",
 args: [category]
 });
 return res.rows;
 }
 const res = await db.execute("SELECT * FROM media_manifest ORDER BY category ASC, key ASC");
 return res.rows;
}
```

// FILE: src/security/uploadValidator.js (L1-L157)
```js
import path from "path";
const IMAGE_MIMES = {
 png: { ext: ".png", mime: "image/png" },
 jpeg: { ext: ".jpg", mime: "image/jpeg" },
 webp: { ext: ".webp", mime: "image/webp" },
 gif: { ext: ".gif", mime: "image/gif" }
};
const AUDIO_MIMES = {
 mp3: { ext: ".mp3", mime: "audio/mpeg" },
 ogg: { ext: ".ogg", mime: "audio/ogg" },
 wav: { ext: ".wav", mime: "audio/wav" }
};
export function detectMagicMime(buf) {
 if (!Buffer.isBuffer(buf) || buf.length < 12) return null;
 if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 &&
 buf[4] === 0x0d && buf[5] === 0x0a && buf[6] === 0x1a && buf[7] === 0x0a) {
 return IMAGE_MIMES.png;
 }
 if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
 return IMAGE_MIMES.jpeg;
 }
 if (buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") {
 return IMAGE_MIMES.webp;
 }
 const gifSig = buf.toString("ascii", 0, 6);
 if (gifSig === "GIF87a" || gifSig === "GIF89a") {
 return IMAGE_MIMES.gif;
 }
 if (buf.toString("ascii", 0, 4) === "OggS") {
 return AUDIO_MIMES.ogg;
 }
 if (buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WAVE") {
 return AUDIO_MIMES.wav;
 }
 if (buf.toString("ascii", 0, 3) === "ID3" || (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0)) {
 return AUDIO_MIMES.mp3;
 }
 return null;
}
export function containsSvgOrScript(buf) {
 const head = buf.subarray(0, Math.min(buf.length, 2048)).toString("utf8").toLowerCase();
 return head.includes("<svg") || head.includes("<script") || head.includes("javascript:") || head.includes("onerror=");
}
export function validateBase64Upload(dataUrlOrB64, { kind = "image", maxBytes = 10 * 1024 * 1024 } = {}) {
 if (typeof dataUrlOrB64 !== "string" || !dataUrlOrB64.trim()) {
 return { ok: false, error: "Arquivo não informado." };
 }
 const trimmed = dataUrlOrB64.trim();
 let declaredMime = null;
 let b64 = trimmed;
 const dataUrlMatch = trimmed.match(/^data:([a-z0-9.+/-]+);base64,(.+)$/i);
 if (dataUrlMatch) {
 declaredMime = dataUrlMatch[1].toLowerCase();
 b64 = dataUrlMatch[2];
 if (declaredMime.includes("svg")) {
 return { ok: false, error: "Arquivos SVG não são permitidos por segurança." };
 }
 }
 const approxBytes = Math.floor((b64.length * 3) / 4);
 if (approxBytes > maxBytes) {
 return { ok: false, error: `Arquivo excede o tamanho máximo permitido (${Math.round(maxBytes / (1024 * 1024))}MB).` };
 }
 let buffer;
 try {
 buffer = Buffer.from(b64, "base64");
 } catch {
 return { ok: false, error: "Base64 inválido." };
 }
 if (buffer.length === 0) return { ok: false, error: "Arquivo vazio." };
 if (buffer.length > maxBytes) {
 return { ok: false, error: `Arquivo excede o tamanho máximo permitido (${Math.round(maxBytes / (1024 * 1024))}MB).` };
 }
 if (containsSvgOrScript(buffer)) {
 return { ok: false, error: "Conteúdo SVG/script bloqueado por segurança." };
 }
 const detected = detectMagicMime(buffer);
 if (!detected) {
 return { ok: false, error: "Tipo de arquivo não reconhecido ou formato não permitido (magic bytes inválidos)." };
 }
 if (kind === "image" && !detected.mime.startsWith("image/")) {
 return { ok: false, error: `Esperado imagem (PNG/JPG/WebP/GIF), recebido '${detected.mime}'.` };
 }
 if (kind === "audio" && !detected.mime.startsWith("audio/")) {
 return { ok: false, error: `Esperado áudio (MP3/OGG/WAV), recebido '${detected.mime}'.` };
 }
 return { ok: true, buffer, ext: detected.ext, mime: detected.mime };
}
export function sanitizeSafeKey(raw, fallback = "asset") {
 const base = path.basename(String(raw || ""));
 const withoutExt = base.replace(/\.[a-z0-9]+$/i, "");
 const clean = withoutExt.toLowerCase().replace(/[^a-z0-9_-]/g, "_").replace(/_+/g, "_").replace(/^_+|_+$/g, "").slice(0, 64);
 return clean || `${fallback}_${Date.now()}`;
}
export function safeResolveInside(baseDir, filename) {
 const raw = String(filename || "");
 if (!raw || raw.includes("..") || raw.includes("/") || raw.includes("\\") || raw.startsWith(".")) {
 return null;
 }
 const resolvedBase = path.resolve(baseDir);
 const safeName = path.basename(raw);
 if (!safeName || safeName !== raw) {
 return null;
 }
 const fullPath = path.resolve(resolvedBase, safeName);
 if (!fullPath.startsWith(resolvedBase + path.sep)) {
 return null;
 }
 return fullPath;
}
```

// FILE: src/game/MapManager.js (L1-L679)
```js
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

// FILE: src/db/client.js (L1-L83)
```js
import { createClient } from "@libsql/client";
import dotenv from "dotenv";
dotenv.config();
const url = process.env.TURSO_DATABASE_URL || "file:./database/local.db";
const authToken = process.env.TURSO_AUTH_TOKEN || "";
const rawClient = createClient({
 url,
 authToken: url.startsWith("file:") ? undefined : authToken
});
const fakeLatencyMs = Math.max(0, Number(process.env.DB_FAKE_LATENCY_MS || 0));
function sleepLatency() {
 return fakeLatencyMs > 0 ? new Promise((r) => setTimeout(r, fakeLatencyMs)) : null;
}
export const db = fakeLatencyMs > 0
 ? new Proxy(rawClient, {
 get(target, prop, receiver) {
 if (prop === "execute") {
 return async (...args) => {
 await sleepLatency();
 return target.execute(...args);
 };
 }
 if (prop === "batch") {
 return async (...args) => {
 await sleepLatency();
 return target.batch(...args);
 };
 }
 const val = Reflect.get(target, prop, receiver);
 return typeof val === "function" ? val.bind(target) : val;
 }
 })
 : rawClient;
if (fakeLatencyMs > 0) {
 console.log(`[Turso DB] Modo de latência simulada ativo: DB_FAKE_LATENCY_MS=${fakeLatencyMs}ms`);
}
export async function enableForeignKeys() {
 try {
 await db.execute("PRAGMA foreign_keys = ON");
 if (url.startsWith("file:")) {
 await db.execute("PRAGMA journal_mode = WAL");
 await db.execute("PRAGMA busy_timeout = 5000");
 }
 await db.execute(`
 DELETE FROM inventory
 WHERE rowid NOT IN (
 SELECT MIN(rowid) FROM inventory GROUP BY character_id, slot_index
 )
 `).catch(() => {});
 await db.execute("CREATE UNIQUE INDEX IF NOT EXISTS idx_inventory_char_slot ON inventory(character_id, slot_index)").catch(() => {});
 await db.execute("CREATE INDEX IF NOT EXISTS idx_inventory_char_item ON inventory(character_id, item_id)").catch(() => {});
 await db.execute("CREATE INDEX IF NOT EXISTS idx_market_status_ends ON market_listings(status, ends_at)").catch(() => {});
 await db.execute("CREATE INDEX IF NOT EXISTS idx_char_quests_char ON character_quests(character_id)").catch(() => {});
 } catch (err) {
 console.warn("[Turso DB] Aviso ao ativar PRAGMAs/índices:", err.message);
 }
}
export function closeDb() {
 try {
 if (typeof db.close === "function") {
 db.close();
 }
 } catch (err) {
 console.warn("[Turso DB] Aviso ao fechar conexão:", err.message);
 }
}
if (url.startsWith("file:")) {
 db.execute("PRAGMA busy_timeout = 5000").catch(() => {});
}
console.log(`[Turso DB] Conectado ao banco: ${url}`);
```

