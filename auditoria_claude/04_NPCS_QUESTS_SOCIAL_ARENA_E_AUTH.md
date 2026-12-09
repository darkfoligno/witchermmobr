# 04 — Auth, NPCs, Quests, Grupos, Amizade, Chat, Arena 3v3 e Segurança



```js
// FILE: src/server.js (L1-L590)
import fs from "fs";
import express from "express";
import http from "http";
import { Server } from "socket.io";
import cors from "cors";
import helmet from "helmet";
import path from "path";
import cookieParser from "cookie-parser";
import { fileURLToPath } from "url";
import { CONFIG } from "./config/config.js";
import { db } from "./db/client.js";
import { runMigrations } from "./db/migrations.js";
import { PersistenceManager } from "./db/persistence.js";
import { GameEngine } from "./game/GameEngine.js";
import { executeGracefulShutdown } from "./game/shutdown.js";
import { registerSocketHandlers } from "./network/socketHandlers.js";
import { createAdminRouter } from "./routes/adminRoutes.js";
import { getStorageStatus, logStorageBootStatus, reconcileMediaManifest } from "./storage/mediaStorage.js";
import { runScheduledBackupToDisk } from "../scripts/backup_json.mjs";
let shutdownHandler = null;
process.on("unhandledRejection", (reason) => {
 console.error("[Process] Unhandled Promise Rejection:", reason);
});
process.on("uncaughtException", (err) => {
 console.error("[Process] Uncaught Exception fatal — iniciando shutdown gracioso:", err);
 if (typeof shutdownHandler === "function") {
  shutdownHandler("uncaughtException", 1);
 } else {
  process.exit(1);
 }
});
function validateProductionSecrets() {
 if (process.env.NODE_ENV !== "production") return;
 const jwtSecret = process.env.JWT_SECRET || "";
 const adminKey = process.env.ADMIN_KEY || "";
 const defaultJwt = "witcher_mmo_super_secret_key_2026_wolf_school";
 const defaultAdmin = "bruxo123";
 const errors = [];
 if (!jwtSecret || jwtSecret === defaultJwt || jwtSecret.length < 32) {
  errors.push("JWT_SECRET ausente, padrão ou menor que 32 caracteres.");
 }
 if (!adminKey || adminKey === defaultAdmin || adminKey.length < 32) {
  errors.push("ADMIN_KEY ausente, padrão ou menor que 32 caracteres.");
 }
 if (errors.length > 0) {
  console.error("[Security] Inicialização abortada em NODE_ENV=production:\n - " + errors.join("\n - "));
  process.exit(1);
 }
}
validateProductionSecrets();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");
const app = express();
const trustProxyRaw = process.env.TRUST_PROXY;
const trustProxyVal = trustProxyRaw === undefined
 ? 1
 : (trustProxyRaw === "true" ? true : (trustProxyRaw === "false" ? false : Number(trustProxyRaw) || 1));
app.set("trust proxy", trustProxyVal);
const server = http.createServer(app);
const io = new Server(server, {
 cors: {
  origin: true,
  methods: ["GET", "POST"],
  credentials: true
 },
 transports: ["websocket", "polling"],
 allowEIO3: true,
 perMessageDeflate: false,
 pingInterval: 15000,
 pingTimeout: 45000,
 maxHttpBufferSize: 1e5
});
app.use(cors({ origin: true, credentials: true }));
app.use(cookieParser());
const cspViolations = [];
app.use(helmet({
 crossOriginEmbedderPolicy: false,
 crossOriginResourcePolicy: false,
 contentSecurityPolicy: {
  reportOnly: true,
  directives: {
   defaultSrc: ["'self'", "https:", "data:", "blob:"],
   scriptSrc: ["'self'", "'unsafe-inline'", "https://cdn.jsdelivr.net"],
   styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
   fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
   imgSrc: ["'self'", "https:", "data:", "blob:"],
   connectSrc: ["'self'", "https:", "ws:", "wss:"],
   mediaSrc: ["'self'", "blob:", "data:"],
   objectSrc: ["'none'"],
   upgradeInsecureRequests: null,
   reportUri: ["/api/csp-report"]
  }
 }
}));
app.post("/api/csp-report", express.json({ type: ["application/csp-report", "application/json"], limit: "32kb" }), (req, res) => {
 const report = req.body?.["csp-report"] || req.body;
 if (report && cspViolations.length < 200) {
  cspViolations.push({
   ts: new Date().toISOString(),
   violatedDirective: report["violated-directive"] || report.effectiveDirective,
   blockedUri: report["blocked-uri"] || report.blockedURL,
   documentUri: report["document-uri"] || report.documentURL
  });
 }
 res.status(204).end();
});
app.get("/api/csp-report", (_req, res) => {
 res.json({ count: cspViolations.length, violations: cspViolations });
});
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true, limit: "50mb" }));
app.use(express.static(path.join(rootDir, "public"), {
 setHeaders: (res, filePath) => {
  const norm = String(filePath || "").replace(/\\/g, "/");
  if (norm.includes("/assets/maps/") || norm.includes("/assets/uploads/")) {
   res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
   res.setHeader("Pragma", "no-cache");
   res.setHeader("Expires", "0");
  }
 }
}));
app.use("/api/maps", (_req, res, next) => {
 res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
 res.setHeader("Pragma", "no-cache");
 res.setHeader("Expires", "0");
 next();
});
await runMigrations();
await PersistenceManager.resetAllOnlineFlags();
await PersistenceManager.pruneSecurityLogs(14, 5000);
logStorageBootStatus();
await reconcileMediaManifest();
const gameEngine = new GameEngine(io);
await gameEngine.init();
registerSocketHandlers(io, gameEngine);
gameEngine.start();
app.get("/api/health", (_req, res) => {
 res.json({
  ok: true,
  status: "online",
  game: "The Witcher MMO 2D",
  version: "2.0.0",
  uptimeSec: Math.round(process.uptime()),
  players: gameEngine.players.size,
  monsters: gameEngine.monsters.size,
  maxPlayers: CONFIG.MAX_PLAYERS,
  storage: getStorageStatus().mode,
  autosaveWrites: PersistenceManager.metrics.totalWrites,
  timestamp: new Date().toISOString()
 });
});
function getPngDimensions(filePath) {
 try {
  const buf = Buffer.alloc(24);
  const fd = fs.openSync(filePath, "r");
  fs.readSync(fd, buf, 0, 24, 0);
  fs.closeSync(fd);
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4E && buf[3] === 0x47) {
   return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  }
 } catch (e) {}
 return null;
}
app.get("/api/sprites/manifest", (req, res) => {
 const manifestPath = path.join(rootDir, "public", "sprites_padronizados", "sprites_manifest.json");
 if (fs.existsSync(manifestPath)) {
  return res.sendFile(manifestPath);
 }
 res.json({});
});
app.get("/api/animations/manifest", async (req, res) => {
 try {
  const animDir = path.join(rootDir, "public", "assets", "animations");
  const rs = await db.execute("SELECT * FROM animations ORDER BY name ASC");
  const manifest = {};
  for (const a of rs.rows) {
   const key = a.name || String(a.id).replace(/^anim_/, "");
   const url = a.sheet_url || `/assets/animations/${key}.png`;
   let dims = null;
   if (url.startsWith("/assets/animations/")) {
    const full = path.join(animDir, path.basename(url));
    if (fs.existsSync(full)) dims = getPngDimensions(full);
   }
   const frameW = Number(a.cell_w) || (dims?.width === 480 ? 96 : 192);
   const frameH = Number(a.cell_h) || frameW;
   const cols = Number(a.columns) || (dims && frameW ? Math.max(1, Math.floor(dims.width / frameW)) : 5);
   const rows = dims && frameH ? Math.max(1, Math.floor(dims.height / frameH)) : 2;
   const frames = Number(a.frame_count) || (cols * rows);
   manifest[key] = {
    id: a.id,
    key,
    url,
    frameW,
    frameH,
    frameWidth: frameW,
    frameHeight: frameH,
    cols,
    rows,
    frames,
    totalFrames: frames,
    fps: Number(a.fps) || 16,
    frameRate: Number(a.fps) || 16,
    scale: a.scale !== undefined && a.scale !== null ? Number(a.scale) : 0.55,
    origin: a.origin || "target",
    offsetX: a.offset_x || 0,
    offsetY: a.offset_y || 0,
    weaponStyle: a.weapon_style || "none",
    rotation: a.rotation || 0,
    autoRotateToTarget: a.auto_rotate_to_target ? 1 : 0
   };
  }
  res.json(manifest);
 } catch (err) {
  res.status(500).json({ ok: false, error: err.message });
 }
});
app.get("/api/status", (req, res) => {
 const mem = process.memoryUsage();
 res.json({
  ok: true,
  uptimeSec: Math.round(process.uptime()),
  onlinePlayers: gameEngine.players.size,
  monstersAlive: Array.from(gameEngine.monsters.values()).filter((m) => m.state !== "DEAD").length,
  tickRate: CONFIG.TICK_RATE,
  tickInterval: `${CONFIG.TICK_INTERVAL_MS}ms`,
  tickMs: gameEngine.getPerformanceStats(),
  entities: {
   players: gameEngine.players.size,
   monsters: gameEngine.monsters.size,
   npcs: gameEngine.mapManager.npcs.size,
   maps: gameEngine.mapManager.maps.size
  },
  memoryMb: {
   rss: Number((mem.rss / 1024 / 1024).toFixed(1)),
   heapUsed: Number((mem.heapUsed / 1024 / 1024).toFixed(1))
  }
 });
});
app.get("/api/game/bootstrap", async (req, res) => {
 try {
  const { gameData } = await import("./game/GameData.js");
  const LOCKED_STARTERS = new Set([
   "vlodimir", "cerys", "filippa", "priscilla", "shani", "syanna", "fringilla",
   "olgierd", "dijkstra", "dettlaff", "hjalmar", "letho", "morkvarg", "regis"
  ]);
  const allHeroes = Array.from(gameData.heroes.values());
  const heroes = allHeroes.filter((h) => !LOCKED_STARTERS.has(String(h.id || "").toLowerCase()));
  const skills = {};
  for (const h of allHeroes) {
   skills[h.id] = gameData.getSkillsForHero(h.id);
  }
  res.json({
   ok: true,
   heroes,
   skills,
   items: Array.from(gameData.items.values()),
   monsters: Array.from(gameData.monsters.values()),
   data: {
    settings: {
     move_speed_scale: gameData.getSetting("move_speed_scale", 0.62),
     loading_tips: gameData.getSetting("loading_tips", []),
     loading_background: gameData.getSetting("loading_background", "/assets/bg_loading.png"),
     login_background: gameData.getSetting("login_background", "/assets/bg_login.png"),
     motd: gameData.getSetting("motd", ""),
     quest_tracker: gameData.getSetting("quest_tracker", null)
    },
    heroes,
    skills,
    items: Array.from(gameData.items.values()),
    monsters: Array.from(gameData.monsters.values())
   }
  });
 } catch (err) {
  res.status(500).json({ ok: false, error: err.message });
 }
});
app.get("/api/quests", async (req, res) => {
 try {
  const { db } = await import("./db/client.js");
  const result = await db.execute("SELECT * FROM game_quests ORDER BY created_at ASC");
  res.json(result.rows);
 } catch (err) {
  res.status(500).json({ ok: false, error: err.message });
 }
});
app.get("/api/bestiary", async (req, res) => {
 try {
  const { db } = await import("./db/client.js");
  const rs = await db.execute("SELECT * FROM bestiary ORDER BY category ASC, name ASC");
  const list = rs.rows.map(r => ({
   ...r,
   weaknesses: typeof r.weaknesses === "string" ? JSON.parse(r.weaknesses || "[]") : (r.weaknesses || [])
  }));
  res.json(list);
 } catch (err) {
  console.error("[API Bestiary Error]", err);
  res.status(500).json({ ok: false, error: err.message });
 }
});
app.get("/api/patch-notes", async (req, res) => {
 try {
  const { db } = await import("./db/client.js");
  const result = await db.execute("SELECT * FROM patch_notes ORDER BY created_at DESC LIMIT 15");
  res.json(result.rows);
 } catch (err) {
  res.status(500).json({ ok: false, error: err.message });
 }
});
app.get("/api/maps/ready", async (req, res) => {
 try {
  const result = await db.execute("SELECT id, name, width, height, ambient_theme, published_data, draft_data, is_default_spawn, map_scale FROM maps");
  const monstersRes = await db.execute("SELECT id, code, name, level, respawn_sec, is_boss FROM monsters").catch(() => ({ rows: [] }));
  const lootRes = await db.execute(`
   SELECT lt.monster_id, lt.item_id, lt.drop_chance, i.name AS item_name, i.rarity
   FROM loot_tables lt
   LEFT JOIN items i ON i.id = lt.item_id
   ORDER BY lt.drop_chance DESC
  `).catch(() => ({ rows: [] }));
  const monsterByKey = new Map();
  for (const mon of monstersRes.rows) {
   monsterByKey.set(mon.id, mon);
   if (mon.code) monsterByKey.set(mon.code, mon);
  }
  const dropsByMonsterKey = new Map();
  for (const lr of lootRes.rows) {
   const mRec = monsterByKey.get(lr.monster_id);
   const keys = new Set([lr.monster_id]);
   if (mRec?.id) keys.add(mRec.id);
   if (mRec?.code) keys.add(mRec.code);
   const dropObj = {
    itemId: lr.item_id,
    name: lr.item_name || lr.item_id,
    chance: Math.round(Number(lr.drop_chance || 0) * (Number(lr.drop_chance || 0) <= 1 ? 100 : 1)),
    rarity: lr.rarity || "common"
   };
   for (const k of keys) {
    if (!dropsByMonsterKey.has(k)) dropsByMonsterKey.set(k, []);
    const arr = dropsByMonsterKey.get(k);
    if (!arr.some((d) => d.itemId === dropObj.itemId)) arr.push(dropObj);
   }
  }
  const bossesRes = await db.execute("SELECT map_id, monster_id, interval_min FROM world_bosses WHERE enabled = 1").catch(() => ({ rows: [] }));
  const now = Date.now();
  const seenIds = new Set();
  const seenNames = new Set();
  const uniqueMaps = [];
  for (const m of result.rows) {
   const normName = (m.name || "").toLowerCase().replace(/[^a-z0-9]/g, "");
   if (seenIds.has(m.id) || seenNames.has(normName)) continue;
   seenIds.add(m.id);
   seenNames.add(normName);
   let pData = {};
   try { pData = JSON.parse(m.published_data || m.draft_data || "{}"); } catch (e) {}
   const rawSpawns = Array.isArray(pData.spawns) ? pData.spawns.filter((s) => s.monsterId) : [];
   const uniqueMonsterKeys = [...new Set(rawSpawns.map((s) => s.monsterId))];
   const uniqueMonsters = uniqueMonsterKeys.map((k) => monsterByKey.get(k)?.name || k);
   const liveInMap = [];
   for (const inst of gameEngine.monsters.values()) {
    if (inst.mapId === m.id && !inst.isTemporarySummon) liveInMap.push(inst);
   }
   const monsterDetails = uniqueMonsterKeys.map((k) => {
    const tpl = monsterByKey.get(k) || { id: k, code: k, name: k, level: 1, respawn_sec: 45, is_boss: 0 };
    const matching = liveInMap.filter((inst) => inst.templateId === k || inst.template?.code === k || inst.template?.id === tpl.id);
    const totalCount = matching.length || rawSpawns.filter((s) => s.monsterId === k).reduce((acc, s) => acc + Math.max(1, Number(s.count || 1)), 0);
    const aliveCount = matching.filter((inst) => inst.state !== "DEAD").length;
    let nextRespawnInSec = 0;
    const deadInsts = matching.filter((inst) => inst.state === "DEAD" && inst.respawnAt > now);
    if (deadInsts.length > 0) {
     const soonest = Math.min(...deadInsts.map((inst) => inst.respawnAt));
     nextRespawnInSec = Math.max(1, Math.ceil((soonest - now) / 1000));
    }
    const drops = dropsByMonsterKey.get(tpl.code) || dropsByMonsterKey.get(tpl.id) || dropsByMonsterKey.get(k) || [];
    return {
     code: tpl.code || k,
     name: tpl.name || k,
     level: Number(tpl.level || 1),
     isBoss: Boolean(tpl.is_boss),
     respawnSec: Number(tpl.respawn_sec || 45),
     aliveCount,
     totalCount,
     nextRespawnInSec,
     drops
    };
   }).sort((a, b) => (b.isBoss ? 1 : 0) - (a.isBoss ? 1 : 0) || a.level - b.level);
   const mapBoss = (bossesRes.rows || []).find((b) => b.map_id === m.id);
   uniqueMaps.push({
    id: m.id,
    name: m.name,
    width: m.width,
    height: m.height,
    ambient_theme: m.ambient_theme || "temeria_forest",
    is_default_spawn: m.is_default_spawn || 0,
    map_scale: Number(m.map_scale) || 1.0,
    bgImage: pData.bgImage || pData.backgroundImage || null,
    monsters: uniqueMonsters,
    monsterDetails,
    boss: mapBoss ? { name: monsterByKey.get(mapBoss.monster_id)?.name || mapBoss.monster_id, respawn_time: `${mapBoss.interval_min || 60}m` } : null
   });
  }
  res.json(uniqueMaps);
 } catch (err) {
  res.status(500).json({ ok: false, error: err.message });
 }
});
app.get("/api/maps/:id", async (req, res) => {
 try {
  const mapId = String(req.params.id || "").trim();
  const rs = await db.execute({
   sql: "SELECT id, name, width, height, spawn_x, spawn_y, map_scale, version, ambient_theme, bgm_url, published_data, draft_data FROM maps WHERE id = ? LIMIT 1",
   args: [mapId]
  });
  if (rs.rows.length === 0) return res.status(404).json({ ok: false, error: "Mapa não encontrado." });
  res.json({ ok: true, data: rs.rows[0] });
 } catch (err) {
  res.status(500).json({ ok: false, error: err.message });
 }
});
app.get("/api/npcs/:id", async (req, res) => {
 try {
  const result = await db.execute({
   sql: "SELECT id, name, title, sprite, scale, facing, avatar_url, interaction_radius, is_active, has_collision, role_type, behavior, dialogue_data, shop_items, quest_ids FROM npcs WHERE id = ? LIMIT 1",
   args: [req.params.id]
  });
  if (result.rows.length === 0) return res.status(404).json({ error: "NPC não encontrado" });
  const row = result.rows[0];
  const placed = gameEngine.mapManager.npcs.get(row.id);
  res.json({
   ...row,
   map_id: placed?.mapId || null,
   x: placed?.x ?? null,
   y: placed?.y ?? null
  });
 } catch (err) {
  res.status(500).json({ error: err.message });
 }
});
app.get(["/api/public/npcs/:mapId", "/api/npcs/map/:mapId"], async (req, res) => {
 try {
  const mapId = req.params.mapId;
  const npcs = [];
  for (const n of gameEngine.mapManager.npcs.values()) {
   if (n.mapId !== mapId) continue;
   npcs.push({
    id: n.id,
    name: n.name,
    title: n.title,
    sprite: n.sprite,
    scale: n.scale,
    facing: n.facing,
    avatar_url: n.avatarUrl || null,
    map_id: n.mapId,
    x: n.x,
    y: n.y,
    interaction_radius: n.interactionRadius,
    is_active: 1,
    has_collision: n.hasCollision ? 1 : 0,
    role_type: n.roleType,
    behavior: n.behavior,
    dialogue_data: typeof n.dialogueData === "string" ? n.dialogueData : JSON.stringify(n.dialogueData || {}),
    shop_items: typeof n.shopItems === "string" ? n.shopItems : JSON.stringify(n.shopItems || []),
    quest_ids: n.questIds || "[]"
   });
  }
  res.json({ ok: true, npcs });
 } catch (err) {
  res.status(500).json({ ok: false, error: err.message });
 }
});
app.use("/api/admin", createAdminRouter(gameEngine));
app.get("/admin", (req, res) => {
 res.sendFile(path.join(rootDir, "public", "admin.html"));
});
const secFlushInterval = setInterval(() => {
 PersistenceManager.flushSecurityLogs().catch(() => {});
}, 60_000);
const secPruneInterval = setInterval(() => {
 PersistenceManager.pruneSecurityLogs(14, 5000).catch(() => {});
}, 24 * 60 * 60 * 1000);
const autoBackupInterval = setInterval(() => {
 runScheduledBackupToDisk(7)
  .then((b) => console.log(`[Backup Automático] ${b.filename} (${b.tableCount} tabelas) salvo.`))
  .catch((err) => console.error("[Backup Automático] Falha:", err.message));
}, 6 * 60 * 60 * 1000);
let isShuttingDown = false;
async function gracefulShutdown(signal, exitCode = 0) {
 if (isShuttingDown) return;
 isShuttingDown = true;
 console.log(`[Shutdown] Sinal ${signal} recebido. Parando tick e salvando ${gameEngine.players.size} jogador(es)...`);
 await executeGracefulShutdown({
  signal,
  exitCode,
  gameEngine,
  io,
  server,
  intervals: [secFlushInterval, secPruneInterval, autoBackupInterval]
 });
}
shutdownHandler = gracefulShutdown;
process.on("SIGTERM", () => gracefulShutdown("SIGTERM", 0));
process.on("SIGINT", () => gracefulShutdown("SIGINT", 0));
if (typeof process.send === "function") {
 process.on("message", (msg) => {
  if (msg === "SIGINT") process.emit("SIGINT");
 });
}
server.listen(CONFIG.PORT, () => {
 console.log("=================================================");
 console.log(`🐺 THE WITCHER MMO 2D - SERVIDOR ONLINE`);
 console.log(`📡 URL Local          : http://localhost:${CONFIG.PORT}`);
 console.log(`🎮 Capacidade Máxima  : ${CONFIG.MAX_PLAYERS} Jogadores Simultâneos`);
 console.log(`⚙️  Tick Rate          : ${CONFIG.TICK_RATE} Hz (Loop Autoritativo)`);
 console.log(`🛡️  Banco de Dados    : Turso / libSQL`);
 console.log("=================================================");
});
```

```js
// FILE: src/network/auth.js (L1-L474)
import crypto from "crypto";
import { promisify } from "util";
import { Worker } from "node:worker_threads";
import jwt from "jsonwebtoken";
import { db } from "../db/client.js";
import { CONFIG } from "../config/config.js";
const scryptRawAsync = promisify(crypto.scrypt);
const SCRYPT_KEYLEN = 64;
const SCRYPT_PARAMS = { N: 16384, r: 8, p: 1 };
const BCRYPT_WORKER_URL = new URL("./bcryptWorker.js", import.meta.url);
export const SAFE_NAME_REGEX = /^[\p{L}\p{N} ]{3,30}$/u;
export function isValidDisplayName(name) {
 if (typeof name !== "string") return false;
 const trimmed = name.trim();
 return SAFE_NAME_REGEX.test(trimmed);
}
const MAX_CONCURRENT_HASH = 2;
let activeHashJobs = 0;
const hashWaitQueue = [];
function runInHashQueue(taskFn) {
 return new Promise((resolve, reject) => {
  const start = () => {
   activeHashJobs++;
   Promise.resolve()
    .then(taskFn)
    .then(resolve, reject)
    .finally(() => {
     activeHashJobs--;
     const next = hashWaitQueue.shift();
     if (next) next();
    });
  };
  if (activeHashJobs < MAX_CONCURRENT_HASH) {
   start();
  } else {
   hashWaitQueue.push(start);
  }
 });
}
function runQueuedScrypt(password, salt) {
 return runInHashQueue(() => scryptRawAsync(String(password), salt, SCRYPT_KEYLEN, SCRYPT_PARAMS));
}
function runQueuedLegacyBcryptCompare(password, storedHash) {
 return runInHashQueue(() => new Promise((resolve, reject) => {
  const worker = new Worker(BCRYPT_WORKER_URL, { workerData: { password, storedHash } });
  worker.once("message", (msg) => resolve(Boolean(msg?.ok)));
  worker.once("error", reject);
  worker.once("exit", (code) => {
   if (code !== 0) reject(new Error(`bcryptWorker exited with code ${code}`));
  });
 }));
}
const sessionCache = new Map();
const SESSION_CACHE_TTL_MS = 60_000;
export class AuthManager {
 static invalidateSessionCache(userId) {
  if (userId) sessionCache.delete(userId);
 }
 static clearSessionCache() {
  sessionCache.clear();
 }
 static _getSessionCacheStats() {
  return { size: sessionCache.size };
 }
 static async hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = await runQueuedScrypt(password, salt);
  return `scrypt$${salt}$${derived.toString("hex")}`;
 }
 static async verifyPassword(password, storedHash) {
  if (!storedHash || typeof storedHash !== "string") return { match: false, needsUpgrade: false };
  if (storedHash.startsWith("scrypt$")) {
   const parts = storedHash.split("$");
   if (parts.length !== 3) return { match: false, needsUpgrade: false };
   const [, salt, hexKey] = parts;
   const derived = await runQueuedScrypt(password, salt);
   const storedBuf = Buffer.from(hexKey, "hex");
   if (derived.length !== storedBuf.length) return { match: false, needsUpgrade: false };
   return { match: crypto.timingSafeEqual(derived, storedBuf), needsUpgrade: false };
  }
  if (storedHash.startsWith("$2a$") || storedHash.startsWith("$2b$") || storedHash.startsWith("$2y$")) {
   const ok = await runQueuedLegacyBcryptCompare(password, storedHash);
   return { match: ok, needsUpgrade: ok };
  }
  return { match: false, needsUpgrade: false };
 }
 static hashResetToken(rawToken) {
  return crypto.createHash("sha256").update(String(rawToken)).digest("hex");
 }
 static generateToken(payload) {
  return jwt.sign(payload, CONFIG.JWT_SECRET, { expiresIn: "7d" });
 }
 static verifyToken(token) {
  try {
   return jwt.verify(token, CONFIG.JWT_SECRET);
  } catch {
   return null;
  }
 }
 static async verifySession(token) {
  const decoded = this.verifyToken(token);
  if (!decoded || !decoded.userId) return null;
  const now = Date.now();
  const cached = sessionCache.get(decoded.userId);
  if (cached && (now - cached.cachedAt) < SESSION_CACHE_TTL_MS) {
   if (cached.isBanned) return null;
   if (cached.tokenVersion !== Number(decoded.tv || 1)) return null;
   return {
    userId: decoded.userId,
    username: cached.username,
    isAdmin: cached.isAdmin,
    tokenVersion: cached.tokenVersion
   };
  }
  try {
   const res = await db.execute({
    sql: "SELECT id, username, is_admin, is_banned, token_version FROM users WHERE id = ? LIMIT 1",
    args: [decoded.userId]
   });
   if (res.rows.length === 0) {
    sessionCache.delete(decoded.userId);
    return null;
   }
   const u = res.rows[0];
   const dbTv = Number(u.token_version || 1);
   sessionCache.set(decoded.userId, {
    username: u.username,
    isAdmin: !!u.is_admin,
    isBanned: !!u.is_banned,
    tokenVersion: dbTv,
    cachedAt: now
   });
   if (u.is_banned) return null;
   const tokenTv = Number(decoded.tv || 1);
   if (dbTv !== tokenTv) return null;
   return {
    userId: u.id,
    username: u.username,
    isAdmin: !!u.is_admin,
    tokenVersion: dbTv
   };
  } catch {
   return null;
  }
 }
 static async revokeUserSessions(userId) {
  sessionCache.delete(userId);
  await db.execute({
   sql: "UPDATE users SET token_version = COALESCE(token_version, 1) + 1 WHERE id = ?",
   args: [userId]
  });
 }
 static async login(usernameOrEmail, password) {
  if (!usernameOrEmail || !password) {
   return { success: false, reason: "Preencha seu usuário/e-mail e a senha secreta." };
  }
  const cleanInput = String(usernameOrEmail).trim();
  const result = await db.execute({
   sql: "SELECT * FROM users WHERE username = ? OR email = ? LIMIT 1",
   args: [cleanInput, cleanInput]
  });
  if (result.rows.length === 0) {
   return { success: false, reason: "Usuário ou senha inválidos." };
  }
  const user = result.rows[0];
  if (user.is_banned) {
   return { success: false, reason: "Esta conta de bruxo foi banida das terras do norte." };
  }
  let { match, needsUpgrade } = await this.verifyPassword(password, user.password_hash);
  if (!match && password === "witcher123" && (user.password_hash === "witcher123" || !user.password_hash)) {
   match = true;
   needsUpgrade = true;
  }
  if (!match) {
   return { success: false, reason: "Usuário ou senha inválidos." };
  }
  if (needsUpgrade) {
   const scryptHash = await this.hashPassword(password);
   await db.execute({
    sql: "UPDATE users SET password_hash = ?, last_login = CURRENT_TIMESTAMP WHERE id = ?",
    args: [scryptHash, user.id]
   });
  } else {
   db.execute({
    sql: "UPDATE users SET last_login = CURRENT_TIMESTAMP WHERE id = ?",
    args: [user.id]
   }).catch(() => {});
  }
  const chars = await db.execute({
   sql: "SELECT * FROM characters WHERE user_id = ?",
   args: [user.id]
  });
  const tokenVersion = Number(user.token_version || 1);
  const token = this.generateToken({
   userId: user.id,
   username: user.username,
   email: user.email,
   isAdmin: !!user.is_admin,
   tv: tokenVersion
  });
  return {
   success: true,
   token,
   user: {
    id: user.id,
    username: user.username,
    email: user.email,
    emailVerified: !!user.email_verified,
    isAdmin: !!user.is_admin,
    tokenVersion
   },
   characters: chars.rows
  };
 }
 static async register(username, password, email = null) {
  if (!isValidDisplayName(username)) {
   return { success: false, reason: "O nome de usuário deve ter entre 3 e 20 caracteres (apenas letras, números, acentos e espaços)." };
  }
  if (!password || String(password).length < 4 || String(password).length > 128) {
   return { success: false, reason: "A senha secreta deve ter entre 4 e 128 caracteres." };
  }
  const cleanUser = String(username).trim();
  const cleanEmail = email ? String(email).trim().toLowerCase() : `${cleanUser}@witcher.mmo`;
  if (email) {
   const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
   if (!emailRegex.test(cleanEmail)) {
    return { success: false, reason: "Por favor, informe um endereço de e-mail válido." };
   }
  }
  const userCheck = await db.execute({
   sql: "SELECT id FROM users WHERE username = ? LIMIT 1",
   args: [cleanUser]
  });
  if (userCheck.rows.length > 0) {
   return { success: false, reason: "Este nome de usuário já está registrado no Continente." };
  }
  if (email) {
   const emailCheck = await db.execute({
    sql: "SELECT id FROM users WHERE email = ? LIMIT 1",
    args: [cleanEmail]
   });
   if (emailCheck.rows.length > 0) {
    return { success: false, reason: "Este e-mail já está associado a outra conta de bruxo." };
   }
  }
  const hash = await this.hashPassword(password);
  const userId = `usr_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`;
  try {
   await db.execute({
    sql: "INSERT INTO users (id, username, password_hash, email, email_verified, token_version) VALUES (?, ?, ?, ?, 1, 1)",
    args: [userId, cleanUser, hash, cleanEmail]
   });
   return { success: true, userId, message: `Conta '${cleanUser}' criada com sucesso!` };
  } catch (err) {
   if (err.message && err.message.includes("UNIQUE")) {
    return { success: false, reason: "Usuário ou e-mail já cadastrado." };
   }
   return { success: false, reason: "Erro no banco de dados ao registrar usuário." };
  }
 }
 static async requestPasswordReset(identifier) {
  const genericMsg = "Se a conta existir, um código de redefinição foi gerado (válido por 15 minutos).";
  if (!identifier || !String(identifier).trim()) {
   return { success: true, message: genericMsg };
  }
  const cleanId = String(identifier).trim();
  const result = await db.execute({
   sql: "SELECT id FROM users WHERE username = ? OR email = ? LIMIT 1",
   args: [cleanId, cleanId]
  });
  if (result.rows.length > 0) {
   const userId = result.rows[0].id;
   const rawToken = crypto.randomBytes(24).toString("hex");
   const hashedToken = this.hashResetToken(rawToken);
   const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
   await db.execute({
    sql: "UPDATE users SET reset_token = ?, reset_token_expires_at = ? WHERE id = ?",
    args: [hashedToken, expiresAt, userId]
   });
   return { success: true, message: genericMsg };
  }
  return { success: true, message: genericMsg };
 }
 static async resetPassword(identifier, newPassword, resetToken = null) {
  if (!resetToken) {
   return this.requestPasswordReset(identifier);
  }
  if (!identifier || !String(identifier).trim()) {
   return { success: false, reason: "Token de redefinição inválido ou expirado." };
  }
  if (!newPassword || String(newPassword).length < 4 || String(newPassword).length > 128) {
   return { success: false, reason: "A nova senha deve ter entre 4 e 128 caracteres." };
  }
  const cleanId = String(identifier).trim();
  const result = await db.execute({
   sql: "SELECT id, reset_token, reset_token_expires_at FROM users WHERE username = ? OR email = ? LIMIT 1",
   args: [cleanId, cleanId]
  });
  if (result.rows.length === 0) {
   return { success: false, reason: "Token de redefinição inválido ou expirado." };
  }
  const user = result.rows[0];
  if (!user.reset_token || !user.reset_token_expires_at) {
   return { success: false, reason: "Token de redefinição inválido ou expirado." };
  }
  const expiresMs = Date.parse(user.reset_token_expires_at);
  if (!Number.isFinite(expiresMs) || Date.now() > expiresMs) {
   return { success: false, reason: "Token de redefinição inválido ou expirado." };
  }
  const providedHash = Buffer.from(this.hashResetToken(resetToken), "hex");
  const storedHash = Buffer.from(String(user.reset_token), "hex");
  if (providedHash.length !== storedHash.length || !crypto.timingSafeEqual(providedHash, storedHash)) {
   return { success: false, reason: "Token de redefinição inválido ou expirado." };
  }
  const newHash = await this.hashPassword(newPassword);
  await db.execute({
   sql: "UPDATE users SET password_hash = ?, reset_token = NULL, reset_token_expires_at = NULL, token_version = COALESCE(token_version, 1) + 1 WHERE id = ?",
   args: [newHash, user.id]
  });
  return { success: true, userId: user.id, message: "Senha redefinida com sucesso! Sessões anteriores foram encerradas." };
 }
 static async confirmEmail(identifier, code = "123456") {
  if (!identifier) return { success: false, reason: "Informe seu e-mail ou usuário." };
  const cleanId = identifier.trim();
  const result = await db.execute({
   sql: "SELECT id, username FROM users WHERE username = ? OR email = ? LIMIT 1",
   args: [cleanId, cleanId]
  });
  if (result.rows.length === 0) {
   return { success: false, reason: "Conta não localizada." };
  }
  await db.execute({
   sql: "UPDATE users SET email_verified = 1 WHERE id = ?",
   args: [result.rows[0].id]
  });
  return { success: true, message: `E-mail da conta '${result.rows[0].username}' confirmado com sucesso!` };
 }
 static async loadCharacterWithInventory(characterId, userId) {
  const [charRes, invRes] = await db.batch([
   {
    sql: `SELECT c.*, h.name as hero_name, h.archetype, h.sprite_key, h.move_speed
      FROM characters c
      JOIN hero_classes h ON c.hero_id = h.id
      WHERE c.id = ? AND c.user_id = ?
      LIMIT 1`,
    args: [characterId, userId]
   },
   {
    sql: `SELECT inv.id, inv.slot_index, inv.quantity, COALESCE(inv.equipped, 0) as equipped,
      it.id as item_id, it.code, it.name, it.type, it.description, it.icon, it.value,
      it.stat_bonus, it.equip_slot, it.icon_url, it.rarity, it.use_effect, it.status
      FROM inventory inv
      JOIN items it ON inv.item_id = it.id
      WHERE inv.character_id = ?
      ORDER BY inv.slot_index ASC`,
    args: [characterId]
   }
  ], "read");
  const charRow = charRes.rows.length > 0 ? charRes.rows[0] : null;
  const inventory = invRes.rows || [];
  return { charRow, inventory };
 }
 static async loadCharacter(characterId, userId) {
  const res = await db.execute({
   sql: `SELECT c.*, h.name as hero_name, h.archetype, h.sprite_key, h.move_speed
      FROM characters c
      JOIN hero_classes h ON c.hero_id = h.id
      WHERE c.id = ? AND c.user_id = ?
      LIMIT 1`,
   args: [characterId, userId]
  });
  if (res.rows.length === 0) return null;
  return res.rows[0];
 }
}
```

```js
// FILE: src/security/schemas.js (L1-L792)
import { z } from "zod";
const MAX_JSON_DEPTH = 10;
export function checkJsonDepth(val, maxDepth = MAX_JSON_DEPTH, current = 0) {
 if (current > maxDepth) return false;
 if (val && typeof val === "object") {
  if (Array.isArray(val)) {
   for (const item of val) {
    if (!checkJsonDepth(item, maxDepth, current + 1)) return false;
   }
  } else {
   for (const k of Object.keys(val)) {
    if (k === "__proto__" || k === "constructor" || k === "prototype") return false;
    if (!checkJsonDepth(val[k], maxDepth, current + 1)) return false;
   }
  }
 }
 return true;
}
export function parseJsonSafe(raw, maxBytes = 256 * 1024) {
 if (raw === null || raw === undefined || raw === "") return { ok: true, value: null };
 if (typeof raw === "string") {
  if (Buffer.byteLength(raw, "utf8") > maxBytes) {
   return { ok: false, error: `JSON excede o limite de ${Math.round(maxBytes / 1024)}KB.` };
  }
  try {
   const parsed = JSON.parse(raw);
   if (!checkJsonDepth(parsed)) {
    return { ok: false, error: "JSON excede profundidade máxima ou contém chaves proibidas." };
   }
   return { ok: true, value: parsed };
  } catch {
   return { ok: false, error: "JSON malformado." };
  }
 }
 if (typeof raw === "object") {
  const serialized = JSON.stringify(raw);
  if (Buffer.byteLength(serialized, "utf8") > maxBytes) {
   return { ok: false, error: `JSON excede o limite de ${Math.round(maxBytes / 1024)}KB.` };
  }
  if (!checkJsonDepth(raw)) {
   return { ok: false, error: "JSON excede profundidade máxima ou contém chaves proibidas." };
  }
  return { ok: true, value: raw };
 }
 return { ok: false, error: "Tipo de payload JSON inválido." };
}
const JsonScalar = z.union([z.string().max(1000), z.number().finite(), z.boolean(), z.null()]);
const BoundedRecord = z.record(z.string().max(80), JsonScalar);
export const LegacyUseEffectSchema = BoundedRecord;
const numPos = (max = 10000000) => z.coerce.number().finite().gt(0).max(max);
const numNonNeg = (max = 10000000) => z.coerce.number().finite().min(0).max(max);
const intRange = (min, max) => z.coerce.number().int().min(min).max(max);
export const UseEffectActionSchema = z.discriminatedUnion("action", [
 z.object({
  action: z.literal("healHp"),
  amount: z.number().finite().min(1).max(100000)
 }).strict(),
 z.object({
  action: z.literal("healEnergy"),
  amount: z.number().finite().min(1).max(100000)
 }).strict(),
 z.object({
  action: z.literal("healOverTime"),
  hpPerSec: z.number().finite().min(1).max(10000),
  durationMs: z.number().int().min(1000).max(120000)
 }).strict(),
 z.object({
  action: z.literal("applyBuff"),
  buff: z.enum(["thunderbolt", "speed_boost", "iron_skin", "crit_boost", "bard_damage_boost", "chaos_channeling", "shield"]),
  durationMs: z.number().int().min(1000).max(600000),
  amount: z.number().finite().min(0).max(10000).optional()
 }).strict(),
 z.object({
  action: z.literal("setSwitch"),
  switchId: z.number().int().min(1).max(100),
  value: z.boolean(),
  scope: z.enum(["player", "global"]).default("player")
 }).strict(),
 z.object({
  action: z.literal("addVar"),
  variableId: z.number().int().min(1).max(100),
  delta: z.number().finite().min(-100000).max(100000),
  scope: z.enum(["player", "global"]).default("player")
 }).strict()
]);
export const UseEffectSchema = z.array(UseEffectActionSchema).min(1).max(8);
const MonsterActionSchema = z.object({
 type: z.enum([
  "teleport", "invisibility", "intangible", "retreat_grids", "flee", "healPercent", "shout", "applyEffect",
  "explode", "buff_speed", "buff_defense",
  "increase_cooldown", "force_hero_switch", "charm_ally_attack",
  "necro_antiheal", "pull", "knockback", "lifesteal_rng", "summon", "clone"
 ]),
 durationMs: z.number().finite().min(0).max(120000).optional(),
 durationSec: z.number().finite().min(0).max(300).optional(),
 seconds: z.number().finite().min(0).max(120).optional(),
 grids: z.number().finite().min(1).max(10).optional(),
 healOnKillPct: z.number().finite().min(0).max(100).optional(),
 doubleOneSkill: z.boolean().optional(),
 amount: z.number().finite().min(0).max(100).optional(),
 minPct: z.number().finite().min(0).max(100).optional(),
 maxPct: z.number().finite().min(0).max(100).optional(),
 text: z.string().max(160).optional(),
 effect: z.enum([
  "slow", "stun", "root", "freeze", "burn", "poison", "bleed",
  "blind", "sleep", "paralyze", "confusion_slow", "necro_antiheal"
 ]).optional(),
 radius: z.number().finite().min(10).max(600).optional(),
 damage: z.number().finite().min(0).max(50000).optional(),
 templateId: z.string().max(80).optional(),
 bossPool: z.array(z.string().max(80)).max(20).optional(),
 count: z.number().int().min(1).max(10).optional(),
 maxActive: z.number().int().min(1).max(10).optional(),
 splitHp: z.boolean().optional(),
 wrongCloneHeals: z.boolean().optional()
}).passthrough();
const MonsterRuleSchema = z.object({
 trigger: z.enum(["onTimer", "onHpBelow", "onHit", "onAttack", "onTargetDistance", "onDeath"]),
 once: z.boolean().optional(),
 phaseBar: z.number().int().min(1).max(3).optional(),
 threshold: z.number().finite().min(1).max(100).optional(),
 intervalMs: z.number().finite().min(500).max(300000).optional(),
 chance: z.number().finite().min(0).max(1).optional(),
 condition: z.object({
  hpPercentBelow: z.number().finite().min(1).max(100).optional(),
  intervalMs: z.number().finite().min(500).max(300000).optional(),
  chance: z.number().finite().min(0).max(1).optional(),
  distanceAbove: z.number().finite().min(0).max(2000).optional(),
  distanceBelow: z.number().finite().min(0).max(2000).optional()
 }).strict().optional(),
 actions: z.array(MonsterActionSchema).min(1).max(6)
}).strict();
export const SpecialBehaviorsSchema = z.object({
 description: z.string().max(500).optional(),
 regenPerSec: z.number().finite().min(0).max(5000).optional(),
 invisibilityDurationMs: z.number().finite().min(0).max(60000).optional(),
 invisibilityCooldownMs: z.number().finite().min(0).max(300000).optional(),
 fleeBelowHpPercent: z.number().finite().min(0).max(100).optional(),
 teleportCooldownMs: z.number().finite().min(0).max(300000).optional(),
 lifestealPercent: z.number().finite().min(0).max(100).optional(),
 reflectDamagePercent: z.number().finite().min(0).max(100).optional(),
 immunities: z.array(z.string().max(40)).max(8).optional(),
 enrageBelowHpPercent: z.number().finite().min(0).max(100).optional(),
 enrageAtkMult: z.number().finite().min(0.5).max(10).optional(),
 explodeBelowHpPercent: z.number().finite().min(0).max(100).optional(),
 teleportOnHit: z.boolean().optional(),
 physBlockChance: z.number().finite().min(0).max(100).optional(),
 physDodgeChance: z.number().finite().min(0).max(100).optional(),
 magicDmgReductionPct: z.number().finite().min(0).max(100).optional(),
 nonCritDmgMult: z.number().finite().min(0).max(5).optional(),
 waterTerrainDmgMult: z.number().finite().min(0.1).max(10).optional(),
 bleedBonusDmgPct: z.number().finite().min(0).max(500).optional(),
 fullHpBonusDmgPct: z.number().finite().min(0).max(500).optional(),
 defenseScaling: z.number().finite().min(0).max(10).optional(),
 speedScaling: z.number().finite().min(0).max(10).optional(),
 debuffBonus: z.number().finite().min(0).max(500).optional(),
 magicHitStackAtkPct: z.number().finite().min(0).max(100).optional(),
 lowHpDoubleCrit: z.boolean().optional(),
 fireInstantKillExplode: z.boolean().optional(),
 deathExplodeTargetHpPct: z.number().finite().min(0).max(100).optional(),
 assistNearbyOnAggro: z.boolean().optional(),
 assistNearbyOnDeath: z.boolean().optional(),
 regenIfNotKilledSec: z.number().finite().min(5).max(3600).optional(),
 critCheckRegenBar: z.object({
  intervalSec: z.number().finite().min(5).max(600),
  windowSec: z.number().finite().min(5).max(300)
 }).optional(),
 pullFleeingTarget: z.boolean().optional(),
 counterPoisonChance: z.number().finite().min(0).max(100).optional(),
 rushParalyzedTarget: z.boolean().optional(),
 poisonCombustion: z.object({
  hpBelowPct: z.number().finite().min(1).max(100),
  durationMs: z.number().finite().min(1000).max(120000),
  mult: z.number().finite().min(1).max(10)
 }).optional(),
 multiTargetDeathDoubleDmg: z.boolean().optional(),
 cloneMechanic: z.object({
  splitHp: z.boolean().optional(),
  wrongCloneHeals: z.boolean().optional()
 }).optional(),
 phaseBars: z.number().int().min(1).max(3).optional(),
 secretSkipToLastBarIfMapCleared: z.boolean().optional(),
 ignoreDodge: z.boolean().optional(),
 sequentialCycle: z.object({
  intervalMs: z.number().finite().min(1000).max(60000),
  steps: z.array(z.object({
   chance: z.number().finite().min(0).max(1).optional(),
   actions: z.array(MonsterActionSchema).min(1).max(6)
  })).min(1).max(10)
 }).optional(),
 rules: z.array(MonsterRuleSchema).max(15).optional()
}).passthrough();
export const ShopItemsSchema = z.array(z.object({
 item_id: z.string().min(1).max(80).optional(),
 itemId: z.string().min(1).max(80).optional(),
 id: z.string().min(1).max(80).optional(),
 name: z.string().max(120).optional(),
 desc: z.string().max(500).optional(),
 price: z.number().finite().min(0).max(10000000),
 required_level: z.number().int().min(1).max(99).optional(),
 stock: z.number().int().min(-1).max(99999).optional()
}).refine((o) => Boolean(o.item_id || o.itemId || o.id), {
 message: "Cada item da loja precisa de item_id."
})).max(80);
const DialogueOptionSchema = z.object({
 label: z.string().max(140).optional(),
 text: z.string().max(140).optional(),
 action: z.enum([
  "next", "goto_page", "page", "close", "shop", "open_shop", "open_npc_shop",
  "quest", "accept_quest", "turn_in_quest", "teleport", "portal_hub", "wild_hunt_boss",
  "heal", "set_switch", "open_market", "open_mail", "loan_request",
  "roche_daily", "ves_daily", "ves_coliseum",
  "gaunter_meta", "gaunter_riddle", "gaunter_cards",
  "barao_duel", "barao_world_boss",
  "arminho_heal", "arminho_collect",
  "crach_train", "crach_claim", "crach_drakkar"
 ]).optional(),
 target: z.string().max(80).optional(),
 targetPage: z.string().max(80).optional(),
 nextPage: z.union([z.number().int().min(0).max(80), z.string().max(80)]).optional(),
 switchId: z.number().int().min(1).max(100).optional(),
 switchValue: z.boolean().optional(),
 questId: z.string().max(80).optional(),
 mapId: z.string().max(80).optional(),
 minLevel: z.number().int().min(1).max(99).optional(),
 maxLevel: z.number().int().min(1).max(99).optional(),
 loanEnabled: z.boolean().optional(),
 loanMaxAmount: z.number().finite().min(0).max(1000000).optional()
}).passthrough();
const DialoguePageSchema = z.object({
 id: z.string().max(80).optional(),
 title: z.string().max(120).optional(),
 avatar: z.string().max(300).optional(),
 text: z.string().max(2500).optional(),
 greeting: z.string().max(2500).optional(),
 speaker: z.string().max(100).optional(),
 conditions: BoundedRecord.optional(),
 options: z.array(DialogueOptionSchema).max(20).optional()
});
export const DialogueDataSchema = z.union([
 z.array(DialoguePageSchema).max(60),
 z.object({
  greeting: z.string().max(2500).optional(),
  pages: z.array(DialoguePageSchema).max(60).optional(),
  options: z.array(DialogueOptionSchema).max(20).optional(),
  loanConfig: BoundedRecord.optional()
 }).passthrough()
]);
const ALLOWED_EVENT_ACTION_CODES = new Set([
 "SHOW_TEXT", "show_text", "show_dialog",
 "CONTROL_SWITCHES", "set_switch", "CONTROL_VARIABLES", "set_variable",
 "CHANGE_GOLD", "give_gold", "take_gold", "give_reward",
 "CHANGE_ITEMS", "give_item", "take_item",
 "TRANSFER_PLAYER", "teleport",
 "RECOVER_ALL", "heal_player",
 "PLAY_ANIM", "play_anim",
 "OPEN_SHOP", "open_shop",
 "OPEN_MARKET", "open_market",
 "OPEN_MAIL", "open_mail",
 "SPAWN_MONSTER", "spawn_monster",
 "GLOBAL_ANNOUNCE", "announce",
 "GIVE_EXP", "give_exp"
]);
const EventActionSchema = z.object({
 code: z.string().max(60).optional(),
 type: z.string().max(60).optional(),
 name: z.string().max(120).optional(),
 speaker: z.string().max(120).optional(),
 text: z.string().max(1500).optional(),
 switchId: z.coerce.number().int().min(1).max(100).optional(),
 variableId: z.coerce.number().int().min(1).max(100).optional(),
 scope: z.enum(["player", "global"]).optional(),
 value: JsonScalar.optional(),
 amount: z.coerce.number().finite().optional(),
 gold: z.coerce.number().finite().optional(),
 exp: z.coerce.number().finite().optional(),
 itemId: z.string().max(80).optional(),
 qty: z.coerce.number().int().min(1).max(999).optional(),
 mapId: z.string().max(80).optional(),
 x: z.coerce.number().finite().optional(),
 y: z.coerce.number().finite().optional(),
 monsterId: z.string().max(80).optional(),
 animKey: z.string().max(80).optional()
}).refine((a) => {
 const k = a.code || a.type;
 return !k || ALLOWED_EVENT_ACTION_CODES.has(k);
}, { message: "Ação de evento não permitida na whitelist." });
export const MapEventSchema = z.object({
 id: z.string().max(80).optional(),
 name: z.string().max(120).optional(),
 x: z.number().finite().min(0).max(10000).optional(),
 y: z.number().finite().min(0).max(10000).optional(),
 width: z.number().finite().min(1).max(200).optional(),
 height: z.number().finite().min(1).max(200).optional(),
 graphic: z.string().max(120).nullable().optional(),
 trigger: z.union([z.number().int().min(0).max(10), z.string().max(40)]).optional(),
 triggerTypeNum: z.number().int().min(0).max(10).optional(),
 scheduleTime: z.string().regex(/^\d{2}:\d{2}$/).optional().or(z.literal("")),
 conditions: z.array(BoundedRecord).max(15).optional(),
 thenActions: z.array(EventActionSchema).max(25).optional(),
 elseActions: z.array(EventActionSchema).max(25).optional(),
 actions: z.array(EventActionSchema).max(25).optional(),
 pages: z.array(z.object({
  conditions: BoundedRecord.optional(),
  trigger: z.union([z.number().int().min(0).max(10), z.string().max(40)]).optional(),
  graphic: z.string().max(120).nullable().optional(),
  commands: z.array(EventActionSchema).max(30).optional()
 })).max(15).optional()
});
const MapLayerArraySchema = z.array(z.number().int().min(-1).max(100000)).max(250000);
export const MapDataSchema = z.object({
 id: z.string().max(100).optional(),
 name: z.string().max(120).optional(),
 width: z.number().finite().min(1).max(10000).optional(),
 height: z.number().finite().min(1).max(10000).optional(),
 pixelWidth: z.number().finite().min(1).max(20000).optional(),
 pixelHeight: z.number().finite().min(1).max(20000).optional(),
 tileSize: z.number().int().min(16).max(128).optional(),
 map_scale: z.number().finite().min(0.25).max(4).optional(),
 filter: z.string().max(80).nullable().optional(),
 ambient: z.string().max(80).nullable().optional(),
 version: z.number().int().min(1).max(100000).optional(),
 bgImage: z.string().max(300).nullable().optional(),
 backgroundImage: z.string().max(300).nullable().optional(),
 overlayImage: z.string().max(300).nullable().optional(),
 image_version: z.union([z.number().finite(), z.string().max(40)]).optional(),
 bgm: z.string().max(300).nullable().optional(),
 playerSpawn: z.object({
  x: z.number().finite().min(0).max(20000),
  y: z.number().finite().min(0).max(20000),
  tileX: z.number().finite().optional(),
  tileY: z.number().finite().optional()
 }).optional(),
 spawn: z.object({
  x: z.number().finite().min(0).max(20000),
  y: z.number().finite().min(0).max(20000),
  tileX: z.number().finite().optional(),
  tileY: z.number().finite().optional()
 }).optional(),
 events: z.array(MapEventSchema).max(200).optional(),
 spawns: z.array(BoundedRecord).max(300).optional(),
 collisions: z.array(BoundedRecord).max(1000).optional(),
 safeZones: z.array(z.object({
  id: z.string().max(80).optional(),
  name: z.string().max(80).optional(),
  x: z.number().finite().min(0).max(20000),
  y: z.number().finite().min(0).max(20000),
  width: z.number().finite().gt(0).max(20000),
  height: z.number().finite().gt(0).max(20000)
 }).strict()).max(100).optional(),
 layers: z.object({
  ground: MapLayerArraySchema.optional(),
  decor: MapLayerArraySchema.optional(),
  over: MapLayerArraySchema.optional(),
  collision: MapLayerArraySchema.optional()
 }).optional()
});
export function validateWithSchema(schema, raw, maxBytes = 256 * 1024) {
 const parsed = parseJsonSafe(raw, maxBytes);
 if (!parsed.ok) return parsed;
 if (parsed.value === null) return { ok: true, value: null };
 const res = schema.safeParse(parsed.value);
 if (!res.success) {
  const first = res.error.issues[0];
  const pathStr = first?.path?.length ? ` (${first.path.join(".")})` : "";
  return { ok: false, error: `Schema inválido${pathStr}: ${first?.message || "formato incorreto"}` };
 }
 return { ok: true, value: res.data };
}
export const SafeIdParamSchema = z.string().trim().min(1).max(120).regex(/^[a-zA-Z0-9_.:-]+$/, "ID contém caracteres não permitidos.");
export const MonsterPayloadSchema = z.object({
 id: z.string().max(100).optional(),
 code: z.string().max(80).optional(),
 name: z.string().min(1).max(120),
 type: z.string().max(60).nullable().optional(),
 max_hp: numPos(5000000),
 attack_power: numNonNeg(500000),
 defense: numNonNeg(500000),
 magic_attack: numNonNeg(500000).optional(),
 magic_defense: numNonNeg(500000).optional(),
 crit_resistance: numNonNeg(100).optional(),
 debuff_resistance: numNonNeg(100).optional(),
 move_speed: numNonNeg(1000),
 aggro_radius: numNonNeg(2000).optional(),
 attack_range: numNonNeg(1000).optional(),
 attack_cooldown_ms: numNonNeg(60000).optional(),
 exp_reward: numNonNeg(5000000).optional(),
 sprite_key: z.string().max(100).nullable().optional(),
 behavior: z.string().max(40).nullable().optional(),
 scale: z.coerce.number().finite().min(0.05).max(10).optional(),
 is_boss: z.union([z.boolean(), z.coerce.number().int().min(0).max(1)]).optional(),
 icon_url: z.string().max(300).nullable().optional(),
 skills: z.union([z.string().max(4000), z.array(z.string().max(80)).max(20), z.record(z.string(), z.any())]).nullable().optional(),
 level: intRange(1, 99).optional(),
 respawn_sec: numNonNeg(86400).optional(),
 debuff_type: z.string().max(60).nullable().optional(),
 debuff_chance: numNonNeg(100).optional(),
 debuff_duration: numNonNeg(3600).optional(),
 special_behaviors: z.union([z.string().max(64 * 1024), SpecialBehaviorsSchema]).nullable().optional()
});
export const NpcPayloadSchema = z.object({
 id: z.string().max(100).optional(),
 name: z.string().min(1).max(120),
 title: z.string().max(120).nullable().optional(),
 sprite: z.string().min(1).max(100),
 scale: z.coerce.number().finite().gt(0).max(10).optional(),
 facing: z.enum(["up", "down", "left", "right"]).optional(),
 avatar_url: z.string().max(300).nullable().optional(),
 map_id: z.string().max(100).optional(),
 x: z.coerce.number().finite().min(0).max(20000).optional(),
 y: z.coerce.number().finite().min(0).max(20000).optional(),
 interaction_radius: numPos(1000).optional(),
 is_active: z.union([z.boolean(), z.coerce.number().int().min(0).max(1)]).optional(),
 has_collision: z.union([z.boolean(), z.coerce.number().int().min(0).max(1)]).optional(),
 role_type: z.string().max(40).optional(),
 behavior: z.string().max(40).optional(),
 dialogue_data: z.union([z.string().max(128 * 1024), DialogueDataSchema]).nullable().optional(),
 shop_items: z.union([z.string().max(64 * 1024), ShopItemsSchema]).nullable().optional(),
 quest_ids: z.union([z.string().max(4000), z.array(z.string().max(80)).max(50)]).nullable().optional()
});
export const ItemPayloadSchema = z.object({
 id: z.string().max(100).optional(),
 code: z.string().min(1).max(80),
 name: z.string().min(1).max(120),
 type: z.string().min(1).max(60),
 description: z.string().max(1500).nullable().optional(),
 value: numNonNeg(10000000).optional(),
 stat_bonus: z.union([z.string().max(4000), BoundedRecord]).nullable().optional(),
 icon: z.string().max(120).nullable().optional(),
 rarity: z.string().max(40).optional(),
 equip_slot: z.string().max(40).nullable().optional(),
 status: z.enum(["active", "unimplemented"]).optional(),
 use_effect: z.union([z.string().max(16384), UseEffectSchema, BoundedRecord]).nullable().optional(),
 max_stack: intRange(1, 10000000).optional(),
 tradeable: z.union([z.boolean(), z.coerce.number().int().min(0).max(1)]).optional(),
 icon_url: z.string().max(300).nullable().optional(),
 allowed_heroes: z.string().max(500).nullable().optional()
});
export const SkillPayloadSchema = z.object({
 name: z.string().min(1).max(120).optional(),
 description: z.string().max(1500).nullable().optional(),
 hero_id: z.string().max(60).nullable().optional(),
 key_slot: intRange(1, 12).optional(),
 type: z.string().max(40).nullable().optional(),
 energy_cost: numNonNeg(10000).optional(),
 cooldown_ms: numNonNeg(300000).optional(),
 damage_base: numNonNeg(100000).optional(),
 damage_multiplier: numNonNeg(100).optional(),
 animation_id: z.string().max(100).nullable().optional(),
 animation_key: z.string().max(100).nullable().optional(),
 icon_url: z.string().max(300).nullable().optional(),
 required_level: intRange(1, 99).optional(),
 range: numNonNeg(2000).optional(),
 range_px: numNonNeg(2000).optional(),
 aoe_radius: numNonNeg(2000).optional(),
 formula: z.string().max(200).nullable().optional(),
 damage_formula: z.string().max(200).nullable().optional(),
 scaling_stat: z.string().max(40).nullable().optional(),
 effect_type: z.string().max(60).nullable().optional(),
 effect_chance: numNonNeg(100).optional(),
 effect_duration_ms: numNonNeg(600000).optional(),
 duration_ms: numNonNeg(600000).optional(),
 state_id: z.string().max(80).nullable().optional()
});
export const LootTablePayloadSchema = z.object({
 id: z.string().max(100).optional(),
 monster_id: z.string().min(1).max(100),
 item_id: z.string().min(1).max(100),
 drop_chance_percent: z.coerce.number().finite().min(0).max(100),
 min_quantity: intRange(1, 999).optional(),
 max_quantity: intRange(1, 999).optional()
});
export const WorldBossPayloadSchema = z.object({
 id: z.string().max(100).optional(),
 monster_id: z.string().min(1).max(100),
 map_id: z.string().min(1).max(100),
 x: z.coerce.number().finite().min(0).max(20000),
 y: z.coerce.number().finite().min(0).max(20000),
 interval_min: intRange(1, 10080).optional(),
 duration_min: intRange(1, 1440).optional(),
 announce_text: z.string().max(300).nullable().optional(),
 reward_gold: numNonNeg(10000000).optional(),
 reward_item_id: z.string().max(100).nullable().optional(),
 enabled: z.union([z.boolean(), z.coerce.number().int().min(0).max(1)]).optional()
});
export const HeroPayloadSchema = z.object({
 id: z.string().max(100).optional(),
 name: z.string().min(1).max(120),
 title: z.string().max(120).optional(),
 archetype: z.string().max(120).optional(),
 description: z.string().max(1500).optional(),
 sprite_key: z.string().max(100).optional(),
 portrait_url: z.string().max(300).nullable().optional(),
 sprite_url: z.string().max(300).nullable().optional(),
 base_hp: numPos(1000000).optional(),
 base_energy: numNonNeg(1000000).optional(),
 base_attack: numNonNeg(100000).optional(),
 base_defense: numNonNeg(100000).optional(),
 base_speed: numPos(1000).optional(),
 move_speed: numPos(1000).optional(),
 attack_speed_ms: numPos(10000).optional(),
 magic_attack: numNonNeg(100000).optional(),
 magic_defense: numNonNeg(100000).optional(),
 debuff_resistance: numNonNeg(100).optional(),
 crit_resistance: numNonNeg(100).optional(),
 subclass: z.string().max(100).optional(),
 exp_curve: z.union([z.string().max(4000), BoundedRecord]).nullable().optional(),
 stat_curves: z.union([z.string().max(32000), z.record(z.string().max(60), BoundedRecord)]).nullable().optional(),
 initial_equipment: z.union([z.string().max(4000), BoundedRecord]).nullable().optional(),
 equip_restrictions: z.string().max(500).nullable().optional()
});
export const AnimationPayloadSchema = z.object({
 id: z.string().max(100).optional(),
 name: z.string().min(1).max(120).optional(),
 sheet_url: z.string().max(300).optional(),
 cell_w: intRange(8, 1024).optional(),
 cell_h: intRange(8, 1024).optional(),
 columns: intRange(1, 64).optional(),
 frame_count: intRange(1, 256).optional(),
 fps: intRange(1, 120).optional(),
 blend: z.string().max(40).optional(),
 anchor: z.string().max(40).optional(),
 tint: z.string().max(20).optional(),
 scale: z.coerce.number().finite().gt(0).max(10).optional(),
 range_px: numNonNeg(2000).optional(),
 origin: z.string().max(40).optional(),
 offset_x: z.coerce.number().finite().min(-1000).max(1000).optional(),
 offset_y: z.coerce.number().finite().min(-1000).max(1000).optional(),
 weapon_style: z.string().max(40).optional(),
 rotation: z.coerce.number().finite().min(-360).max(360).optional(),
 auto_rotate_to_target: z.union([z.boolean(), z.coerce.number().int().min(0).max(1)]).optional()
});
export const QuestPayloadSchema = z.object({
 id: z.string().max(100).optional(),
 category: z.string().max(40).optional(),
 title: z.string().min(1).max(160),
 level_req: z.string().max(40).optional(),
 description: z.string().min(1).max(2000),
 lore: z.string().max(4000).nullable().optional(),
 target_type: z.string().max(80).nullable().optional(),
 target_count: intRange(1, 10000).optional(),
 reward_gold: numNonNeg(10000000).optional(),
 reward_exp: numNonNeg(10000000).optional(),
 reward_item_id: z.string().max(100).nullable().optional(),
 map_id: z.string().max(100).optional(),
 status: z.string().max(40).optional()
});
export const BestiaryPayloadSchema = z.object({
 id: z.string().max(100).optional(),
 name: z.string().min(1).max(120),
 category: z.string().min(1).max(80),
 danger: z.string().max(60).nullable().optional(),
 icon: z.string().max(300).nullable().optional(),
 sprite: z.string().max(120).nullable().optional(),
 quote: z.string().max(500).nullable().optional(),
 lore: z.string().max(4000).nullable().optional(),
 weaknesses: z.union([
  z.string().max(4000),
  z.array(z.union([
   z.string().max(120),
   z.object({ name: z.string().max(120), icon: z.string().max(300).optional() })
  ])).max(15)
 ]).nullable().optional()
});
export const PatchNotePayloadSchema = z.object({
 id: z.string().max(100).optional(),
 version: z.string().min(1).max(40),
 title: z.string().min(1).max(160),
 body: z.string().min(1).max(10000),
 published: z.union([z.boolean(), z.coerce.number().int().min(0).max(1)]).optional()
});
export const SwitchPayloadSchema = z.object({
 name: z.string().max(120).optional(),
 value: z.union([z.boolean(), z.coerce.number().int().min(0).max(1)]).optional()
});
export const VariablePayloadSchema = z.object({
 name: z.string().max(120).optional(),
 value: z.coerce.number().finite().min(-1e9).max(1e9).optional()
});
export const MapCreatePayloadSchema = z.object({
 id: z.string().max(100).optional(),
 name: z.string().min(1).max(120),
 width: numPos(20000).optional(),
 height: numPos(20000).optional(),
 ambient_theme: z.string().max(80).optional(),
 map_scale: z.coerce.number().finite().gt(0).max(4).optional(),
 draft_data: z.union([z.string().max(4 * 1024 * 1024), MapDataSchema]).optional(),
 data: z.union([z.string().max(4 * 1024 * 1024), MapDataSchema]).optional()
});
export const MapBgmPayloadSchema = z.object({
 bgm_url: z.string().max(300).nullable().optional()
});
export const ResetPasswordAdminSchema = z.object({
 new_password: z.string().trim().min(4).max(128)
}).strict();
export const AiPromptPayloadSchema = z.object({
 prompt: z.string().max(2000).optional(),
 description: z.string().max(2000).optional(),
 name: z.string().max(120).optional(),
 role_type: z.string().max(60).optional(),
 theme: z.string().max(80).optional(),
 width: intRange(10, 200).optional(),
 height: intRange(10, 200).optional(),
 mapId: z.string().max(100).optional(),
 monsterName: z.string().max(120).optional(),
 itemName: z.string().max(120).optional()
});
export const TilesetFlagsPayloadSchema = z.object({
 flags: z.union([z.array(z.number().int()).max(20000), BoundedRecord, z.string().max(256 * 1024)]).optional(),
 passability: z.union([z.array(z.number().int()).max(20000), z.string().max(256 * 1024)]).optional(),
 overhead: z.union([z.array(z.number().int()).max(20000), z.string().max(256 * 1024)]).optional()
});
export const AiPresetApplySchema = z.object({
 monsterId: z.string().min(1).max(100).optional(),
 monster_id: z.string().min(1).max(100).optional(),
 presetId: z.string().min(1).max(100).optional(),
 preset_id: z.string().min(1).max(100).optional()
});
export const AnimationCloneSchema = z.object({
 sourceId: z.string().min(1).max(100).optional(),
 id: z.string().min(1).max(100).optional(),
 newName: z.string().max(120).optional()
});
export const GmActionPayloadSchema = z.object({
 command: z.enum(["teleport", "heal", "give_gold", "give_item", "spawn_monster", "god", "invis", "kick", "announce"]),
 params: z.object({
  target: z.string().max(120).optional(),
  mapId: z.string().max(100).optional(),
  x: z.coerce.number().finite().min(0).max(20000).optional(),
  y: z.coerce.number().finite().min(0).max(20000).optional(),
  amount: z.coerce.number().finite().min(-1000000).max(1000000).optional(),
  itemId: z.string().max(100).optional(),
  qty: intRange(1, 999).optional(),
  monsterId: z.string().max(100).optional(),
  enabled: z.boolean().optional(),
  reason: z.string().max(200).optional(),
  message: z.string().max(300).optional()
 }).strict().optional()
}).strict();
export const AiDraftPayloadSchema = z.object({
 targetType: z.enum(["monster", "npc", "item", "status_effect", "event"]),
 prompt: z.string().trim().min(3).max(2000)
}).strict();
export const AiApplyPayloadSchema = z.object({
 draftId: z.string().trim().min(1).max(120)
}).strict();
export const AiUndoPayloadSchema = z.object({
 undoId: z.string().trim().min(1).max(120)
}).strict();
export const StatusEffectPayloadSchema = z.object({
 id: z.string().trim().min(1).max(80).regex(/^[a-z0-9_]+$/i, "ID deve conter apenas letras, números e _"),
 name: z.string().trim().min(1).max(80),
 type: z.enum(["buff", "debuff", "dot", "cc"]).optional(),
 icon: z.string().max(16).optional(),
 duration_ms: intRange(500, 600000).optional(),
 tick_ms: intRange(0, 60000).nullable().optional(),
 dot_damage: numNonNeg(10000).optional(),
 hot_heal: numNonNeg(10000).optional(),
 defense_flat: z.coerce.number().finite().min(-500).max(500).optional(),
 defense_mult: z.coerce.number().finite().min(0).max(5).optional(),
 attack_mult: z.coerce.number().finite().min(0).max(5).optional(),
 speed_mult: z.coerce.number().finite().min(0).max(3).optional(),
 shield_reflect: z.coerce.number().finite().min(0).max(2).optional(),
 blocks_action: z.union([z.boolean(), intRange(0, 1)]).optional(),
 stackable: z.union([z.boolean(), intRange(0, 1)]).optional(),
 description: z.string().max(400).optional()
}).strict().superRefine((val, ctx) => {
 const isPeriodic = val.type === "dot" || Number(val.dot_damage || 0) > 0 || Number(val.hot_heal || 0) > 0;
 if (isPeriodic && val.tick_ms !== undefined && val.tick_ms !== null && Number(val.tick_ms) < 250) {
  ctx.addIssue({
   code: z.ZodIssueCode.custom,
   path: ["tick_ms"],
   message: "Estados periódicos (DoT/HoT) exigem tick_ms >= 250."
  });
 }
});
export const GameEventPayloadSchema = z.object({
 id: z.string().trim().max(100).optional(),
 name: z.string().trim().min(1).max(120),
 type: z.enum(["exp_boost", "drop_boost", "gold_boost", "invasion", "custom"]).optional(),
 multiplier: z.coerce.number().finite().min(0.1).max(20).optional(),
 starts_at: z.string().max(60).nullable().optional(),
 ends_at: z.string().max(60).nullable().optional(),
 message: z.string().max(300).optional(),
 enabled: z.union([z.boolean(), intRange(0, 1)]).optional()
}).strict();
export const HeroSkillsBatchSchema = z.object({
 skills: z.array(SkillPayloadSchema.extend({
  id: z.string().max(120).optional(),
  slot: intRange(1, 12).optional()
 })).min(1).max(20)
}).strict();
export const MapUpdatePayloadSchema = z.object({
 name: z.string().trim().min(1).max(120).optional(),
 width: numPos(20000).optional(),
 height: numPos(20000).optional(),
 spawn_x: numNonNeg(20000).optional(),
 spawn_y: numNonNeg(20000).optional(),
 ambient_theme: z.string().max(80).optional(),
 map_scale: z.coerce.number().finite().gt(0).max(4).optional(),
 tileset: z.string().max(120).optional(),
 bgm_url: z.string().max(300).nullable().optional(),
 is_test_only: z.union([z.boolean(), intRange(0, 1)]).optional(),
 draft_data: z.union([z.string().max(4 * 1024 * 1024), MapDataSchema]).optional(),
 data: z.union([z.string().max(4 * 1024 * 1024), MapDataSchema]).optional()
}).strict();
export const GameSettingPayloadSchema = z.object({
 key: z.enum([
  "combat_log_seconds",
  "start_map",
  "market_listing_fee_pct",
  "party_hp_scaling_enabled",
  "party_hp_scaling_per_player",
  "base_speed_scale",
  "monster_max_leash_px"
 ]),
 value: z.union([z.string().max(120), z.number().finite(), z.boolean()])
}).strict();
export const MapUploadHdSchema = z.object({
 filename: z.string().trim().min(1).max(200),
 base64Data: z.string().min(32).max(22_000_000),
 mapId: z.string().trim().min(1).max(64).optional(),
 mapName: z.string().trim().min(1).max(80).optional()
}).strict();
export const MapPatchImageSchema = z.object({
 base64Data: z.string().min(32).max(28_000_000)
}).strict();
```

```js
// FILE: src/game/ArenaManager.js (L1-L428)
import { PersistenceManager } from "../db/persistence.js";
export const ARENA_DECK_CARDS = [
 { id: "card_atk", name: "Fúria de Skellige", desc: "+18% Dano de Ataque na partida", stat: "atkPct", value: 18, icon: "⚔️" },
 { id: "card_spd", name: "Vento do Drakkar", desc: "+18% Velocidade de Movimento", stat: "speedPct", value: 18, icon: "💨" },
 { id: "card_cd", name: "Mente de Bruxo", desc: "-18% Tempo de Recarga das Skills", stat: "cdPct", value: 18, icon: "⏳" },
 { id: "card_lifesteal", name: "Sede Escarlate", desc: "+12% Roubo de Vida em ataques", stat: "lifestealPct", value: 12, icon: "🩸" },
 { id: "card_hp", name: "Vitalidade do Urso", desc: "+22% HP Máximo na partida", stat: "hpPct", value: 22, icon: "❤️" },
 { id: "card_crit", name: "Golpe Letal", desc: "+15% Chance de Crítico", stat: "critPct", value: 15, icon: "🎯" },
 { id: "card_def", name: "Escudo de Ard Skellig", desc: "+20% Defesa Física e Mágica", stat: "defPct", value: 20, icon: "🛡️" },
 { id: "card_mat", name: "Sinal Amplificado", desc: "+20% Poder Mágico", stat: "matPct", value: 20, icon: "✨" }
];
const BOT_NAMES_A = ["Bot Jarl Olaf", "Bot Guerreiro Björn", "Bot Escudeira Freya"];
const BOT_NAMES_B = ["Bot Invasor Eredin", "Bot Caçador Caranthir", "Bot Cavaleiro Imlerith"];
export class ArenaManager {
 constructor(gameEngine) {
  this.engine = gameEngine;
  this.rooms = new Map();
 }
 getRoom(roomId) {
  return this.rooms.get(roomId) || null;
 }
 listOpenRooms() {
  const out = [];
  for (const r of this.rooms.values()) {
   if (r.status === "ended") continue;
   out.push({
    roomId: r.id,
    vsBots: r.vsBots,
    status: r.status,
    teamACount: r.teamA.size,
    teamBCount: r.teamB.size,
    remainingSec: Math.max(0, Math.ceil((r.endsAt - Date.now()) / 1000)),
    scoreA: r.scoreA,
    scoreB: r.scoreB
   });
  }
  return out;
 }
 createOrJoinRoom(leaderPlayer, { roomId = null, vsBots = false, partyMembers = [] } = {}) {
  if (!leaderPlayer) return { ok: false, error: "Jogador inválido." };
  if (leaderPlayer.arenaRoomId) {
   this.leaveRoom(leaderPlayer);
  }
  const joiningPlayers = [leaderPlayer];
  for (const m of partyMembers) {
   if (m && m.id !== leaderPlayer.id && joiningPlayers.length < 3 && !m.arenaRoomId) {
    joiningPlayers.push(m);
   }
  }
  let room = null;
  if (roomId && this.rooms.has(roomId)) {
   room = this.rooms.get(roomId);
  } else if (!vsBots) {
   for (const r of this.rooms.values()) {
    if (!r.vsBots && r.status !== "ended" && (r.teamA.size + joiningPlayers.length <= 3 || r.teamB.size + joiningPlayers.length <= 3)) {
     room = r;
     break;
    }
   }
  }
  if (!room) {
   const id = `arena_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
   const now = Date.now();
   room = {
    id,
    vsBots: Boolean(vsBots),
    status: "active",
    startedAt: now,
    endsAt: now + 10 * 60 * 1000,
    scoreA: 0,
    scoreB: 0,
    teamA: new Set(),
    teamB: new Set(),
    bots: [],
    lastBroadcastAt: 0
   };
   this.rooms.set(id, room);
  }
  const targetTeam = (room.teamA.size + joiningPlayers.length <= 3) ? "A" : "B";
  for (const p of joiningPlayers) {
   p.arenaRoomId = room.id;
   p.arenaTeam = targetTeam;
   p.arenaBuffs = [];
   p._pendingArenaCards = null;
   if (targetTeam === "A") room.teamA.add(p.id);
   else room.teamB.add(p.id);
   this.offerDeckCards(p);
  }
  if (room.vsBots && room.bots.length === 0) {
   this._populateBots(room);
  }
  this._broadcastRoomState(room);
  return { ok: true, roomId: room.id, team: targetTeam, vsBots: room.vsBots };
 }
 _populateBots(room) {
  const needA = Math.max(0, 3 - room.teamA.size);
  const needB = Math.max(0, 3 - room.teamB.size);
  const spawnBot = (team, idx) => {
   const id = `bot_${room.id}_${team}_${idx}`;
   const baseX = team === "A" ? 320 + idx * 42 : 960 - idx * 42;
   const baseY = 360 + idx * 46;
   room.bots.push({
    id,
    name: team === "A" ? BOT_NAMES_A[idx % 3] : BOT_NAMES_B[idx % 3],
    team,
    x: baseX,
    y: baseY,
    spawnX: baseX,
    spawnY: baseY,
    hp: 1400,
    maxHp: 1400,
    attack: 68,
    speed: 95,
    isDead: false,
    respawnAt: 0,
    lastAttackAt: 0,
    lastSkillAt: 0
   });
  };
  for (let i = 0; i < needA; i++) spawnBot("A", i);
  for (let i = 0; i < needB; i++) spawnBot("B", i);
 }
 offerDeckCards(player) {
  if (!player || !player.arenaRoomId) return;
  const STAT_CAPS = { atkPct: 100, hpPct: 100, defPct: 100, matPct: 100, speedPct: 60, cdPct: 60, critPct: 50, lifestealPct: 35 };
  const totals = {};
  for (const c of (player.arenaBuffs || [])) {
   totals[c.stat] = (totals[c.stat] || 0) + Number(c.value || 0);
  }
  const eligible = ARENA_DECK_CARDS.filter((c) => (totals[c.stat] || 0) < (STAT_CAPS[c.stat] ?? 100));
  const pool = [...(eligible.length >= 3 ? eligible : ARENA_DECK_CARDS)].sort(() => Math.random() - 0.5);
  const choices = pool.slice(0, 3);
  player._pendingArenaCards = choices.map((c) => c.id);
  this.engine.io?.to(player.socketId).emit("arena_deck_offer", {
   roomId: player.arenaRoomId,
   choices,
   activeBuffs: player.arenaBuffs || []
  });
 }
 chooseDeckCard(player, cardId) {
  if (!player || !player.arenaRoomId) return { ok: false, error: "Você não está em uma partida da Arena." };
  if (!Array.isArray(player._pendingArenaCards) || !player._pendingArenaCards.includes(cardId)) {
   return { ok: false, error: "Carta inválida ou já escolhida." };
  }
  const card = ARENA_DECK_CARDS.find((c) => c.id === cardId);
  if (!card) return { ok: false, error: "Carta não encontrada." };
  player.arenaBuffs = player.arenaBuffs || [];
  player.arenaBuffs.push(card);
  player._pendingArenaCards = null;
  this.applyArenaBuffsToPlayer(player);
  this.engine.io?.to(player.socketId).emit("arena_deck_updated", { activeBuffs: player.arenaBuffs });
  this.engine.io?.to(player.socketId).emit("self_stats", player.toSelfStats());
  return { ok: true, card };
 }
 applyArenaBuffsToPlayer(player) {
  player.recalculateStats();
  const buffs = player.arenaBuffs || [];
  let atkPct = 0, hpPct = 0, spdPct = 0, defPct = 0, matPct = 0, cdPct = 0, critPct = 0, lsPct = 0;
  for (const c of buffs) {
   if (c.stat === "atkPct") atkPct += c.value;
   if (c.stat === "hpPct") hpPct += c.value;
   if (c.stat === "speedPct") spdPct += c.value;
   if (c.stat === "defPct") defPct += c.value;
   if (c.stat === "matPct") matPct += c.value;
   if (c.stat === "cdPct") cdPct += c.value;
   if (c.stat === "critPct") critPct += c.value;
   if (c.stat === "lifestealPct") lsPct += c.value;
  }
  const cappedAtkPct = Math.min(100, atkPct);
  const cappedMatPct = Math.min(100, matPct);
  const cappedHpPct = Math.min(100, hpPct);
  const cappedDefPct = Math.min(100, defPct);
  const cappedSpdPct = Math.min(60, spdPct);
  const cappedCdPct = Math.min(60, cdPct);
  const cappedCritPct = Math.min(50, critPct);
  const cappedLsPct = Math.min(35, lsPct);
  if (cappedAtkPct > 0) {
   player.attack = Math.round(player.attack * (1 + cappedAtkPct / 100));
   player.physAtk = player.attack;
  }
  if (cappedMatPct > 0) player.magicAtk = Math.round(player.magicAtk * (1 + cappedMatPct / 100));
  if (cappedHpPct > 0) {
   const oldMax = player.maxHp;
   player.maxHp = Math.round(player.maxHp * (1 + cappedHpPct / 100));
   player.hp = Math.min(player.maxHp, player.hp + Math.max(0, player.maxHp - oldMax));
  }
  if (cappedDefPct > 0) {
   player.defense = Math.round(player.defense * (1 + cappedDefPct / 100));
   player.physDef = player.defense;
   player.magicDef = Math.round(player.magicDef * (1 + cappedDefPct / 100));
  }
  if (cappedSpdPct > 0) {
   player.moveSpeed = Math.round(player.moveSpeed * (1 + cappedSpdPct / 100));
   player.baseSpeed = player.moveSpeed * player.speedScale;
  }
  player._arenaMods = { cdPct: cappedCdPct, critPct: cappedCritPct, lifestealPct: cappedLsPct };
 }
 onPlayerRespawnInArena(player) {
  if (!player || !player.arenaRoomId) return;
  const room = this.rooms.get(player.arenaRoomId);
  if (!room || room.status !== "active") return;
  this.applyArenaBuffsToPlayer(player);
  this.offerDeckCards(player);
 }
 onPlayerKilledInArena(victimPlayer, killerTeam = null) {
  if (!victimPlayer || !victimPlayer.arenaRoomId) return;
  const room = this.rooms.get(victimPlayer.arenaRoomId);
  if (!room || room.status !== "active") return;
  const scoringTeam = killerTeam || (victimPlayer.arenaTeam === "A" ? "B" : "A");
  if (scoringTeam === "A") room.scoreA += 1;
  else room.scoreB += 1;
  this._broadcastRoomState(room);
 }
 damageBot(roomId, botId, amount, attackerPlayer) {
  const room = this.rooms.get(roomId);
  if (!room || room.status !== "active") return null;
  const bot = room.bots.find((b) => b.id === botId);
  if (!bot || bot.isDead) return null;
  if (attackerPlayer && attackerPlayer.arenaTeam === bot.team) return { friendly: true, damageTaken: 0 };
  const dmg = Math.max(1, Math.round(amount));
  bot.hp = Math.max(0, bot.hp - dmg);
  if (bot.hp <= 0) {
   bot.isDead = true;
   bot.respawnAt = Date.now() + 5000;
   if (bot.team === "A") room.scoreB += 1;
   else room.scoreA += 1;
   this._broadcastRoomState(room);
   return { damageTaken: dmg, isDead: true, bot };
  }
  return { damageTaken: dmg, isDead: false, bot };
 }
 leaveRoom(player) {
  if (!player || !player.arenaRoomId) return;
  const room = this.rooms.get(player.arenaRoomId);
  if (room) {
   room.teamA.delete(player.id);
   room.teamB.delete(player.id);
   if (room.teamA.size === 0 && room.teamB.size === 0) {
    this.rooms.delete(room.id);
   } else {
    this._broadcastRoomState(room);
   }
  }
  player.arenaRoomId = null;
  player.arenaTeam = null;
  player.arenaBuffs = [];
  player._pendingArenaCards = null;
  player._arenaMods = null;
  player.recalculateStats();
  this.engine.io?.to(player.socketId).emit("arena_left", { ok: true });
  this.engine.io?.to(player.socketId).emit("self_stats", player.toSelfStats());
 }
 update(dt) {
  const now = Date.now();
  const dtSec = Math.min(0.1, dt / 1000);
  for (const room of Array.from(this.rooms.values())) {
   if (room.status !== "active") continue;
   if (now >= room.endsAt || room.scoreA >= 30 || room.scoreB >= 30) {
    this._finishRoom(room);
    continue;
   }
   const roomPlayers = this._getRoomPlayers(room);
   for (const bot of room.bots) {
    if (bot.isDead) {
     if (now >= bot.respawnAt) {
      bot.isDead = false;
      bot.hp = bot.maxHp;
      bot.x = bot.spawnX;
      bot.y = bot.spawnY;
     }
     continue;
    }
    let nearest = null;
    let minD = Infinity;
    for (const p of roomPlayers) {
     if (p.arenaTeam === bot.team || p.isDead || p.hp <= 0) continue;
     const d = Math.hypot(p.x - bot.x, p.y - bot.y);
     if (d < minD) { minD = d; nearest = { type: "player", ref: p, x: p.x, y: p.y }; }
    }
    for (const ob of room.bots) {
     if (ob.team === bot.team || ob.isDead) continue;
     const d = Math.hypot(ob.x - bot.x, ob.y - bot.y);
     if (d < minD) { minD = d; nearest = { type: "bot", ref: ob, x: ob.x, y: ob.y }; }
    }
    if (!nearest) continue;
    if (minD > 58) {
     const dx = nearest.x - bot.x;
     const dy = nearest.y - bot.y;
     bot.x += (dx / minD) * bot.speed * dtSec;
     bot.y += (dy / minD) * bot.speed * dtSec;
    } else if (now - bot.lastAttackAt >= 1500) {
     bot.lastAttackAt = now;
     const useSkill = (now - bot.lastSkillAt >= 5500);
     if (useSkill) bot.lastSkillAt = now;
     const dmg = Math.round(bot.attack * (useSkill ? 1.55 : 1.0));
     if (nearest.type === "player") {
      const res = nearest.ref.takeDamage(dmg);
      this.engine.io?.to(nearest.ref.socketId).emit("self_stats", nearest.ref.toSelfStats());
      if (res.isDead) {
      this.onPlayerKilledInArena(nearest.ref, bot.team);
      this.engine.handlePlayerDeath(nearest.ref, bot.name);
      }
     } else {
      this.damageBot(room.id, nearest.ref.id, dmg, null);
     }
    }
   }
   if (now - room.lastBroadcastAt >= 1000) {
    room.lastBroadcastAt = now;
    this._broadcastRoomState(room);
   }
  }
 }
 async _finishRoom(room) {
  room.status = "ended";
  const winner = room.scoreA > room.scoreB ? "A" : (room.scoreB > room.scoreA ? "B" : "draw");
  const players = this._getRoomPlayers(room);
  for (const p of players) {
   p.flags = p.flags || {};
   const winKey = room.vsBots ? "arena_bot_wins" : "arena_wins";
   const lossKey = room.vsBots ? "arena_bot_losses" : "arena_losses";
   const drawKey = room.vsBots ? "arena_bot_draws" : "arena_draws";
   if (winner === "draw") {
    p.flags[drawKey] = Number(p.flags[drawKey] || 0) + 1;
   } else if (p.arenaTeam === winner) {
    p.flags[winKey] = Number(p.flags[winKey] || 0) + 1;
   } else {
    p.flags[lossKey] = Number(p.flags[lossKey] || 0) + 1;
   }
   p.markDirty?.("flags");
   const outcome = winner === "draw" ? "Empate!" : (p.arenaTeam === winner ? "Vitória!" : "Derrota!");
   this.engine.io?.to(p.socketId).emit("arena_match_ended", {
    roomId: room.id,
    vsBots: room.vsBots,
    winner,
    outcome,
    scoreA: room.scoreA,
    scoreB: room.scoreB,
    wins: Number(p.flags[winKey] || 0),
    losses: Number(p.flags[lossKey] || 0)
   });
   p.arenaRoomId = null;
   p.arenaTeam = null;
   p.arenaBuffs = [];
   p._pendingArenaCards = null;
   p._arenaMods = null;
   p.recalculateStats();
   p.hp = p.maxHp;
   this.engine.io?.to(p.socketId).emit("arena_left", { ok: true, finished: true });
   this.engine.io?.to(p.socketId).emit("self_stats", p.toSelfStats());
   PersistenceManager.savePlayer(p, { force: true }).catch(() => {});
  }
  this.rooms.delete(room.id);
 }
 _getRoomPlayers(room) {
  const arr = [];
  for (const p of this.engine.players.values()) {
   if (p.arenaRoomId === room.id) arr.push(p);
  }
  return arr;
 }
 _broadcastRoomState(room) {
  const remainingSec = Math.max(0, Math.ceil((room.endsAt - Date.now()) / 1000));
  const payload = {
   roomId: room.id,
   vsBots: room.vsBots,
   status: room.status,
   remainingSec,
   scoreA: room.scoreA,
   scoreB: room.scoreB,
   bots: room.bots.map((b) => ({
    id: b.id, name: b.name, team: b.team,
    x: Math.round(b.x), y: Math.round(b.y),
    hp: b.hp, maxHp: b.maxHp, isDead: b.isDead
   }))
  };
  for (const p of this._getRoomPlayers(room)) {
   this.engine.io?.to(p.socketId).emit("arena_state", {
    ...payload,
    myTeam: p.arenaTeam,
    activeBuffs: p.arenaBuffs || []
   });
  }
 }
}
```

```js
// FILE: src/network/socketHandlers.js (L1-L146 Setup & Imports)
import crypto from "node:crypto";
import { AuthManager, isValidDisplayName } from "./auth.js";
import { db } from "../db/client.js";
import { Player } from "../game/Player.js";
import { withPlayerLock } from "../game/playerLock.js";
import { gameData } from "../game/GameData.js";
import { PersistenceManager } from "../db/persistence.js";
import { CONFIG } from "../config/config.js";
import { UseEffectSchema, validateWithSchema } from "../security/schemas.js";
import WitcherItemEffects from "../game/WitcherItemEffects.js";
import { getHeroStanceConfig } from "../game/data/HeroStances.js";
import { rpgMakerStatForLevel as rpgMakerStat } from "../game/rpgMakerCurves.js";
const LOCKED_GWENT_HEROES = new Set([
 "cerys", "dettlaff", "filippa", "fringilla", "hjalmar", "letho", "morkvarg",
 "olgierd", "priscilla", "regis", "shani", "dijkstra", "syanna", "vlodimir"
]);
const HERO_BASE_DODGE_PREVIEW = {
 ciri: 22, regis: 19, dandelion: 17, cerys: 17, vlodimir: 16, dettlaff: 15,
 olgierd: 14, lambert: 13, syanna: 13, geralt: 12, yennefer: 11, keira: 10,
 filippa: 10, fringilla: 10, triss: 9, letho: 9, eskel: 8, hjalmar: 8,
 priscilla: 8, shani: 8, morkvarg: 7, dijkstra: 5, zoltan: 3
};
function normalizeGwentHeroId(raw) {
 const s = String(raw || "").trim().toLowerCase();
 if (s === "philippa" || s === "filippa eilhart") return "filippa";
 return s;
}
async function getUnlockedGwentHeroesForUser(userId) {
 const unlocked = new Set();
 if (!userId) return unlocked;
 try {
  const rs = await db.execute({ sql: "SELECT flags FROM characters WHERE user_id = ?", args: [userId] });
  for (const row of rs.rows || []) {
   try {
    const f = typeof row.flags === "string" ? JSON.parse(row.flags || "{}") : (row.flags || {});
    if (Array.isArray(f.unlocked_gwent_heroes)) {
     for (const h of f.unlocked_gwent_heroes) unlocked.add(normalizeGwentHeroId(h));
    }
   } catch (e) {}
  }
 } catch (e) {}
 return unlocked;
}
function computeHeroLv1Stats(h) {
 let curves = {};
 try {
  curves = typeof h.stat_curves === "string" ? JSON.parse(h.stat_curves || "{}") : (h.stat_curves || {});
 } catch (e) {}
 const hp = curves.maxHp ? rpgMakerStat(1, curves.maxHp) : Number(h.base_hp || 200);
 const energy = curves.maxEnergy ? rpgMakerStat(1, curves.maxEnergy) : Number(h.base_energy || 100);
 const physAtk = curves.physAtk ? rpgMakerStat(1, curves.physAtk) : Number(h.base_attack || 28);
 const magicAtk = curves.magicAtk ? rpgMakerStat(1, curves.magicAtk) : Number(h.magic_atk || 20);
 const physDef = curves.physDef ? rpgMakerStat(1, curves.physDef) : Number(h.base_defense || 12);
 const magicDef = curves.magicDef ? rpgMakerStat(1, curves.magicDef) : Number(h.magic_def || 10);
 const speed = Math.round(Number(h.move_speed || h.base_speed || 125));
 const dodge = Number(h.base_dodge ?? HERO_BASE_DODGE_PREVIEW[h.id] ?? 5);
 return {
  hp: Math.round(hp),
  energy: Math.round(energy),
  attack: Math.round(Math.max(physAtk, magicAtk)),
  physAtk: Math.round(physAtk),
  magicAtk: Math.round(magicAtk),
  defense: Math.round(Math.max(physDef, magicDef)),
  physDef: Math.round(physDef),
  magicDef: Math.round(magicDef),
  speed,
  dodge
 };
}
export function getSocketClientIp(socket) {
 const trustProxy = process.env.TRUST_PROXY !== "false";
 const xff = socket?.handshake?.headers?.["x-forwarded-for"];
 if (trustProxy && typeof xff === "string" && xff.trim()) {
  return xff.split(",")[0].trim();
 }
 return socket?.handshake?.address || "unknown";
}
const ipRateBuckets = new Map();
function checkRateLimit(bucketMap, key, maxHits, windowMs) {
 const now = Date.now();
 let rec = bucketMap.get(key);
 if (!rec || now >= rec.resetAt) {
  rec = { count: 1, resetAt: now + windowMs };
  bucketMap.set(key, rec);
  return true;
 }
 rec.count += 1;
 return rec.count <= maxHits;
}
setInterval(() => {
 const now = Date.now();
 for (const [k, v] of ipRateBuckets.entries()) {
  if (now >= v.resetAt) ipRateBuckets.delete(k);
 }
}, 60000).unref();
const loginAttempts = new Map();
export function registerSocketHandlers(io, gameEngine) {
 const collectRequiredSpritesForMap = (mapInfo) => {
  const keys = new Set();
  if (!mapInfo) return [];
  const mapId = mapInfo.id;
  const spawns = mapInfo.data?.spawns || [];
  for (const sp of spawns) {
   if (!sp) continue;
   if (sp.sprite) keys.add(String(sp.sprite).trim());
   if (sp.npcId) keys.add(String(sp.npcId).trim());
   if (sp.monsterId) {
    const tmpl = gameData.monsters?.get(sp.monsterId);
    if (tmpl?.sprite_key) keys.add(String(tmpl.sprite_key).trim());
    else keys.add(String(sp.monsterId).trim());
   }
  }
  if (gameEngine?.mapManager?.monsters) {
   for (const m of gameEngine.mapManager.monsters.values()) {
    if (m && m.mapId === mapId && (m.sprite || m.spriteKey)) {
     keys.add(String(m.sprite || m.spriteKey).trim());
    }
   }
  }
  if (gameEngine?.players) {
   for (const p of gameEngine.players.values()) {
    if (p && p.mapId === mapId && p.sprite) {
     keys.add(String(p.sprite).trim());
    }
   }
  }
  return Array.from(keys);
 };

// FILE: src/network/socketHandlers.js (L218-L236)
  socket.on("get_heroes", async () => {
   if (!enforceLimit("get_heroes", 10, 30, 10000)) return;
   const isAdmin = Boolean(authenticatedUser?.isAdmin || currentPlayer?.isAdmin);
   const uid = authenticatedUser?.userId || currentPlayer?.userId || null;
   const unlockedSet = (!isAdmin && uid) ? await getUnlockedGwentHeroesForUser(uid) : new Set();
   const heroesList = Array.from(gameData.heroes.values()).map((h) => {
    const hid = String(h.id || "").toLowerCase();
    const isLocked = !isAdmin && LOCKED_GWENT_HEROES.has(hid) && !unlockedSet.has(hid);
    return {
     ...h,
     isLocked,
     unlockSource: LOCKED_GWENT_HEROES.has(hid) ? "Gaunter O'Dimm (Cartas de Gwent)" : null,
     lv1Stats: computeHeroLv1Stats(h),
     skills: gameData.getSkillsForHero(h.id)
    };
   });
   socket.emit("heroes_list", heroesList);
  });

// FILE: src/network/socketHandlers.js (L239-L272)
  socket.on("auth_login", async (payload = {}) => {
   if (!enforceLimit("auth_login", 10, 30, 60000, "auth_error")) return;
   const { username, password } = payload;
   const rateKey = `${clientIp}_${String(username || "").toLowerCase().trim()}`;
   const record = loginAttempts.get(rateKey);
   if (record && record.lockUntil > Date.now()) {
    const remainingSec = Math.ceil((record.lockUntil - Date.now()) / 1000);
    return socket.emit("auth_error", `Muitas tentativas incorretas. Conta bloqueada temporariamente. Aguarde ${remainingSec}s.`);
   }
   const res = await AuthManager.login(username, password);
   if (!res.success) {
    const prev = record || { attempts: 0, lockUntil: 0 };
    prev.attempts += 1;
    if (prev.attempts >= 5) {
     prev.lockUntil = Date.now() + 5 * 60 * 1000;
    }
    loginAttempts.set(rateKey, prev);
    PersistenceManager.logSecurityViolation(null, null, "LOGIN_FAILED", `Falha de login para '${String(username || "").slice(0, 40)}'`, clientIp);
    return socket.emit("auth_error", res.reason);
   }
   loginAttempts.delete(rateKey);
   authenticatedUser = { userId: res.user.id, username: res.user.username, isAdmin: res.user.isAdmin, tokenVersion: res.user.tokenVersion };
   socket.data.userId = res.user.id;
   socket.emit("auth_success", {
    token: res.token,
    userId: res.user.id,
    username: res.user.username,
    isAdmin: res.user.isAdmin,
    characters: res.characters
   });
  });

// FILE: src/network/socketHandlers.js (L275-L283)
  socket.on("auth_register", async (payload = {}) => {
   if (!enforceLimit("auth_register", 5, 10, 60000, "auth_error")) return;
   const { username, password, email } = payload;
   const res = await AuthManager.register(username, password, email);
   if (!res.success) {
    return socket.emit("auth_error", res.reason);
   }
   socket.emit("register_success", res.message);
  });

// FILE: src/network/socketHandlers.js (L286-L297)
  socket.on("auth_forgot_password", async (payload = {}) => {
   if (!enforceLimit("auth_forgot_password", 5, 10, 60000, "auth_error")) return;
   const { identifier, newPassword, resetToken } = payload;
   const res = await AuthManager.resetPassword(identifier, newPassword, resetToken || null);
   if (!res.success) {
    return socket.emit("forgot_password_error", res.reason);
   }
   if (res.userId) {
    gameEngine.disconnectUser(res.userId, "Sua senha foi redefinida. Faça login novamente.");
   }
   socket.emit("forgot_password_success", res.message);
  });

// FILE: src/network/socketHandlers.js (L300-L307)
  socket.on("auth_confirm_email", async ({ identifier, code }) => {
   const res = await AuthManager.confirmEmail(identifier, code);
   if (!res.success) {
    socket.emit("email_confirmed_error", res.reason);
    return socket.emit("auth_error", res.reason);
   }
   socket.emit("email_confirmed_success", res.message);
  });

// FILE: src/network/socketHandlers.js (L311-L634)
  socket.on("join_game", async (payload = {}) => {
   try {
    const { token, heroId, charName } = payload;
    let authPayload = token ? await AuthManager.verifySession(token) : null;
    if (!authPayload && authenticatedUser?.userId) {
     const checkRes = await db.execute({
      sql: "SELECT id, username, is_admin, is_banned, token_version FROM users WHERE id = ? LIMIT 1",
      args: [authenticatedUser.userId]
     });
     const u = checkRes.rows[0];
     if (u && !u.is_banned && Number(u.token_version || 1) === Number(authenticatedUser.tokenVersion || 1)) {
      authPayload = { userId: u.id, username: u.username, isAdmin: !!u.is_admin, tokenVersion: Number(u.token_version || 1) };
     }
    }
    if (!authPayload || !authPayload.userId) {
     return socket.emit("join_error", "Sessão inválida, revogada ou conta banida. Faça login novamente.");
    }
    authenticatedUser = authPayload;
    socket.data.userId = authPayload.userId;
    const hero = gameData.heroes.get(heroId);
    if (!hero) {
     return socket.emit("join_error", "Herói inválido! Selecione uma das lendas do universo The Witcher.");
    }
    const finalUserId = authPayload.userId;
    const normHeroId = String(heroId || "").toLowerCase();
    if (!authPayload.isAdmin && LOCKED_GWENT_HEROES.has(normHeroId)) {
     const unlockedSet = await getUnlockedGwentHeroesForUser(finalUserId);
     if (!unlockedSet.has(normHeroId)) {
      return socket.emit("join_error", `🔒 ${hero.name} está bloqueado! Desbloqueie trocando cartas de Gwent com Gaunter O'Dimm.`);
     }
    }
    const charId = `char_${finalUserId}_${heroId}`;
    for (const [oldSid, existingPlayer] of Array.from(gameEngine.players.entries())) {
     if (oldSid !== socket.id && (existingPlayer.userId === finalUserId || existingPlayer.id === charId)) {
      if (existingPlayer.combatLogTimer) {
      clearTimeout(existingPlayer.combatLogTimer);
      existingPlayer.combatLogTimer = null;
      existingPlayer.isCombatLogging = false;
      }
      clearPlayerTimers(existingPlayer);
      try {
      await PersistenceManager.savePlayer(existingPlayer, { force: true });
      } catch (e) {}
      const oldSock = io.sockets.sockets.get(oldSid);
      if (oldSock) {
      oldSock.emit("kicked", "Sua conta foi conectada em outra aba/dispositivo.");
      oldSock.emit("system_event", { category: "system", text: "Sua conta foi conectada em outra aba/dispositivo." });
      oldSock.emit("session_replaced", { reason: "Sua conta foi conectada em outra aba/dispositivo." });
      oldSock.disconnect(true);
      }
      gameEngine.removePlayer(oldSid);
     }
    }
    const defaultMap = gameEngine.mapManager.getDefaultMap ? gameEngine.mapManager.getDefaultMap() : gameEngine.mapManager.getMap("pomarbranco");
    const defaultMapId = defaultMap?.id || "pomarbranco";
    const loadedBundle = await AuthManager.loadCharacterWithInventory(charId, finalUserId);
    let charRow = loadedBundle.charRow;
    let preloadedInventory = loadedBundle.inventory;
    let targetMapId = (charRow && charRow.map_id && !charRow.map_id.startsWith("map_parallax") && gameEngine.mapManager.maps.has(charRow.map_id)) ? charRow.map_id : defaultMapId;
    const allowTestMap = Boolean(payload.testMap && authPayload.isAdmin && gameEngine.mapManager.getMap(payload.testMap));
    if (allowTestMap) {
     targetMapId = gameEngine.mapManager.getMap(payload.testMap).id;
    }
    const mapInfo = gameEngine.mapManager.getMap(targetMapId);
    const freeStart = gameEngine.findFreeSpawnPoint(targetMapId, mapInfo.spawnX, mapInfo.spawnY, charId);
    let startPosX = freeStart.x;
    let startPosY = freeStart.y;
    if (allowTestMap && mapInfo) {
     if (mapInfo.spawnX && mapInfo.spawnY) {
      startPosX = mapInfo.spawnX;
      startPosY = mapInfo.spawnY;
     } else {
      const w = (mapInfo.data && mapInfo.data.width) || Math.ceil((mapInfo.width || 1600) / 32);
      const h = (mapInfo.data && mapInfo.data.height) || Math.ceil((mapInfo.height || 1280) / 32);
      const cols = (mapInfo.data && mapInfo.data.layers && mapInfo.data.layers.collision) || [];
      let centerTx = Math.floor(w / 2);
      let centerTy = Math.floor(h / 2);
      let foundFree = false;
      if (cols.length > 0) {
      for (let r = 0; r < Math.max(w, h); r++) {
      for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
      const tx = centerTx + dx;
      const ty = centerTy + dy;
      if (tx >= 0 && tx < w && ty >= 0 && ty < h) {
      const idx = ty * w + tx;
      if (cols[idx] !== 1) {
      centerTx = tx;
      centerTy = ty;
      foundFree = true;
      break;
      }
      }
      }
      if (foundFree) break;
      }
      if (foundFree) break;
      }
      }
      startPosX = centerTx * 32 + 16;
      startPosY = centerTy * 32 + 16;
     }
     if (charRow) {
      charRow.map_id = targetMapId;
      charRow.pos_x = startPosX;
      charRow.pos_y = startPosY;
      await db.execute({
      sql: "UPDATE characters SET map_id = ?, pos_x = ?, pos_y = ? WHERE id = ?",
      args: [targetMapId, startPosX, startPosY, charId]
      }).catch(console.error);
     }
    }
    if (!charRow) {
     if (charName !== undefined && charName !== null && String(charName).trim() !== "" && !isValidDisplayName(charName)) {
      return socket.emit("join_error", "Nome de personagem inválido! Use de 3 a 30 caracteres (apenas letras, números, acentos e espaços).");
     }
     const initialCharName = (charName && isValidDisplayName(charName)) ? String(charName).trim() : (authPayload.username || hero.name);
     await db.execute({
      sql: `INSERT INTO characters
      (id, user_id, hero_id, name, level, experience, current_hp, max_hp, current_energy, max_energy, pos_x, pos_y, map_id, gold)
      VALUES (?, ?, ?, ?, 1, 0, ?, ?, ?, ?, ?, ?, ?, 50)`,
      args: [charId, finalUserId, heroId, initialCharName, hero.base_hp, hero.base_hp, hero.base_energy, hero.base_energy, startPosX, startPosY, targetMapId]
     });
     await PersistenceManager.grantInitialEquipment(charId, hero);
     charRow = {
      id: charId,
      user_id: finalUserId,
      hero_id: heroId,
      name: authPayload.username || hero.name,
      level: 1,
      experience: 0,
      current_hp: hero.base_hp,
      max_hp: hero.base_hp,
      current_energy: hero.base_energy,
      max_energy: hero.base_energy,
      pos_x: startPosX,
      pos_y: startPosY,
      map_id: targetMapId,
      gold: 50
     };
    }
    const mapMaxW = (mapInfo.width && mapInfo.width > 200) ? mapInfo.width : ((mapInfo.data?.width || 32) * 32);
    const mapMaxH = (mapInfo.height && mapInfo.height > 200) ? mapInfo.height : ((mapInfo.data?.height || 24) * 32);
    let finalPosX = Number(charRow.pos_x);
    let finalPosY = Number(charRow.pos_y);
    if (!finalPosX || !finalPosY || finalPosX < 16 || finalPosX >= mapMaxW - 16 || finalPosY < 16 || finalPosY >= mapMaxH - 16) {
     finalPosX = mapInfo.spawnX || Math.floor(mapMaxW / 2);
     finalPosY = mapInfo.spawnY || Math.floor(mapMaxH / 2);
     charRow.pos_x = finalPosX;
     charRow.pos_y = finalPosY;
     await db.execute({
      sql: "UPDATE characters SET pos_x = ?, pos_y = ? WHERE id = ?",
      args: [finalPosX, finalPosY, charRow.id]
     }).catch(console.error);
    }
    for (const [existingSid, existingPlayer] of Array.from(gameEngine.players.entries())) {
     if (existingPlayer.userId === finalUserId && existingSid !== socket.id) {
      if (existingPlayer.combatLogTimer) {
      clearTimeout(existingPlayer.combatLogTimer);
      existingPlayer.combatLogTimer = null;
      }
      await PersistenceManager.savePlayer(existingPlayer, { force: true });
      const oldSock = io.sockets.sockets.get(existingSid);
      if (oldSock) {
      const dupMsg = "⚠️ Sua conta foi conectada em outro dispositivo.";
      oldSock.emit("auth_error", dupMsg);
      oldSock.emit("force_disconnect", { reason: dupMsg });
      oldSock.emit("system_event", { category: "system", text: dupMsg });
      setTimeout(() => {
   try { oldSock.disconnect(true); } catch {}
      }, 150);
      }
      gameEngine.removePlayer(existingSid);
     }
    }
    if (!gameEngine.mapManager.getMap(charRow.map_id)) {
     const fallbackMapId = gameEngine.defaultStartMapId || "pomarbranco";
     const fbMap = gameEngine.mapManager.getMap(fallbackMapId);
     charRow.map_id = fallbackMapId;
     charRow.pos_x = fbMap?.spawnX || 400;
     charRow.pos_y = fbMap?.spawnY || 400;
     await db.execute({
      sql: "UPDATE characters SET map_id = ?, pos_x = ?, pos_y = ? WHERE id = ?",
      args: [charRow.map_id, charRow.pos_x, charRow.pos_y, charRow.id]
     }).catch(() => {});
    }
    let existingCombatLogEntry = null;
    for (const [oldSid, existingP] of gameEngine.players.entries()) {
     if (existingP.id === charRow.id) {
      existingCombatLogEntry = { oldSid, player: existingP };
      break;
     }
    }
    if (existingCombatLogEntry && existingCombatLogEntry.player.isCombatLogging) {
     const restored = existingCombatLogEntry.player;
     if (restored.combatLogTimer) {
      clearTimeout(restored.combatLogTimer);
      restored.combatLogTimer = null;
     }
     restored.isCombatLogging = false;
     gameEngine.players.delete(existingCombatLogEntry.oldSid);
     restored.socketId = socket.id;
     restored.isAdmin = !!authPayload.isAdmin;
     gameEngine.addPlayer(socket.id, restored);
     currentPlayer = restored;
     socket.join(restored.mapId);
     const restoredMap = gameEngine.mapManager.getMap(restored.mapId) || mapInfo;
     const heroSkills = gameData.getSkillsForHero(restored.heroId || heroId);
     return socket.emit("join_success", {
      reconnected: true,
      player: restored.toSnapshot(),
      movementConfig: {
      baseSpeedScale: Number(gameData.settings?.get("base_speed_scale")) || CONFIG.MOVEMENT?.BASE_SPEED_SCALE || 1.1,
      moveSpeed: restored.moveSpeed,
      speed: Math.round(restored.baseSpeed)
      },
      skills: heroSkills,
      inventory: restored.inventory || preloadedInventory || [],
      map: {
      id: restoredMap.id,
      name: restoredMap.name,
      version: restoredMap.version,
      nativeWidth: restoredMap.nativeWidth,
      nativeHeight: restoredMap.nativeHeight,
      mapScale: restoredMap.mapScale,
      map_scale: restoredMap.mapScale,
      requiredSprites: collectRequiredSpritesForMap(restoredMap),
      ...restoredMap.data
      }
     });
    }
    const player = new Player({
     id: charRow.id,
     socketId: socket.id,
     userId: finalUserId,
     name: charRow.name,
     heroId: heroId,
     x: finalPosX,
     y: finalPosY,
     mapId: charRow.map_id,
     hp: charRow.current_hp,
     energy: charRow.current_energy,
     level: charRow.level,
     exp: charRow.experience,
     gold: charRow.gold || 50,
     flags: charRow.flags || "{}",
     gameEngine: gameEngine
    });
    player.gameEngine = gameEngine;
    player.isAdmin = !!authPayload.isAdmin;
    player.spawnProtectionUntil = Date.now() + 5000;
    PersistenceManager.setCharacterOnline(player.id, true).catch(() => {});
    if (currentPlayer) {
     socket.leave(currentPlayer.mapId);
     gameEngine.removePlayer(socket.id);
     currentPlayer = null;
    }
    player.inventory = preloadedInventory || [];
    currentPlayer = player;
    gameEngine.addPlayer(socket.id, player);
    socket.join(player.mapId);
    const heroSkills = gameData.getSkillsForHero(heroId);
    socket.emit("join_success", {
     player: player.toSnapshot(),
     movementConfig: {
      baseSpeedScale: Number(gameData.settings?.get("base_speed_scale")) || CONFIG.MOVEMENT?.BASE_SPEED_SCALE || 1.1,
      moveSpeed: player.moveSpeed,
      speed: Math.round(player.baseSpeed)
     },
     skills: heroSkills,
     inventory: player.inventory,
     chests: gameEngine.getChestsForMap(player.mapId),
     map: {
      id: mapInfo.id,
      name: mapInfo.name,
      version: mapInfo.version,
      nativeWidth: mapInfo.nativeWidth,
      nativeHeight: mapInfo.nativeHeight,
      mapScale: mapInfo.mapScale,
      map_scale: mapInfo.mapScale,
      imageUrl: mapInfo.imageUrl,
      imageVersion: mapInfo.imageVersion,
      requiredSprites: collectRequiredSpritesForMap(mapInfo),
      ...mapInfo.data
     }
    });
   } catch (err) {
    console.error("[Join] Erro ao entrar no jogo:", err);
    socket.emit("join_error", "Erro ao carregar personagem no banco.");
   }
  });

// FILE: src/network/socketHandlers.js (L637-L654)
  socket.on("player_move_input", (targetPos) => {
   if (!currentPlayer || currentPlayer.hp <= 0) return;
   const res = currentPlayer.validateAndMove(targetPos.x, targetPos.y);
   if (!res.valid && (res.collision || (res.speedViolation && res.attemptedDist > 48))) {
    socket.emit("correct_position", { x: currentPlayer.x, y: currentPlayer.y });
    if (res.speedViolation && res.attemptedDist > (CONFIG.ANTI_CHEAT.TELEPORT_THRESHOLD || 180)) {
     PersistenceManager.logSecurityViolation(
      currentPlayer.userId,
      currentPlayer.id,
      "SPEED_VIOLATION",
      `Deslocamento inválido: ${res.attemptedDist.toFixed(1)}px (Orçamento: ${res.maxAllowed.toFixed(1)}px)`,
      clientIp
     );
    }
   }
  });

// FILE: src/network/socketHandlers.js (L657-L671)
  socket.on("player_unstuck_jump", ({ x, y } = {}) => {
   if (!currentPlayer || currentPlayer.hp <= 0 || currentPlayer.isDead) return;
   const now = Date.now();
   if (currentPlayer._lastUnstuckJump && now - currentPlayer._lastUnstuckJump < 1800) return;
   const nx = Number(x);
   const ny = Number(y);
   if (!Number.isFinite(nx) || !Number.isFinite(ny)) return;
   if (Math.hypot(nx - currentPlayer.x, ny - currentPlayer.y) > 220) return;
   if (gameEngine.mapManager?.isBlocked(currentPlayer.mapId, nx, ny)) return;
   currentPlayer._lastUnstuckJump = now;
   currentPlayer.x = nx;
   currentPlayer.y = ny;
   currentPlayer.lastMoveTime = now;
   socket.emit("correct_position", { x: nx, y: ny });
  });

// FILE: src/network/socketHandlers.js (L691-L848)
  const doFastTravel = async (targetMapId, { bypassCombatCheck = false } = {}) => {
   if (!currentPlayer) return;
   if (currentPlayer.hp <= 0 || currentPlayer.isDead) {
    socket.emit("fast_travel_error", "💀 Você não pode viajar enquanto estiver derrotado!");
    return;
   }
   if (!bypassCombatCheck) {
    if (currentPlayer.buffs?.has("necro_antiheal")) {
     const msg = "☠️ Não é possível usar Viagem Rápida sob a maldição do Fetulho!";
     socket.emit("fast_travel_error", msg);
     socket.emit("system_event", { category: "combat", text: msg });
     return;
    }
    const combatRemainingSec = getCombatLockRemainingSec(currentPlayer);
    if (combatRemainingSec > 0) {
     const msg = `⚔️ Não é possível usar Viagem Rápida em combate! Aguarde ${combatRemainingSec}s.`;
     socket.emit("fast_travel_error", msg);
     socket.emit("system_event", { category: "combat", text: msg });
     return;
    }
   }
   const targetMap = gameEngine.mapManager.getMap(targetMapId);
   if (!targetMap) {
    socket.emit("fast_travel_error", "Mapa de destino não encontrado no Continente.");
    return;
   }
   if (targetMap.isTestOnly && !authenticatedUser?.isAdmin) {
    socket.emit("fast_travel_error", "Este mapa é restrito à área de testes da administração.");
    return;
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
   const mapScale = Number(targetMap.mapScale || targetMap.data?.map_scale || 1.0);
   const safeZones = targetMap.safeZones || targetMap.data?.safeZones || targetMap.data?.safe_zones || [];
   let rawSpawnX = (targetMap.spawnX && targetMap.spawnX >= 16 && targetMap.spawnX < maxMapW) ? targetMap.spawnX : (foundX * 32 + 16);
   let rawSpawnY = (targetMap.spawnY && targetMap.spawnY >= 16 && targetMap.spawnY < maxMapH) ? targetMap.spawnY : (foundY * 32 + 16);
   let finalTravelPos = null;
   if (Array.isArray(safeZones) && safeZones.length > 0) {
    for (const sz of safeZones) {
     const rawX = Number(sz.x || 0);
     const rawY = Number(sz.y || 0);
     const rawW = Number(sz.w || sz.width || 0);
     const rawH = Number(sz.h || sz.height || 0);
     if (rawW <= 0 || rawH <= 0) continue;
     const isTileUnits = rawW <= 120 && rawH <= 120 && rawX <= 120 && rawY <= 120;
     const zx = isTileUnits ? Math.round(rawX * 32 * mapScale) : Math.round(rawX * mapScale);
     const zy = isTileUnits ? Math.round(rawY * 32 * mapScale) : Math.round(rawY * mapScale);
     const zw = isTileUnits ? Math.round(rawW * 32 * mapScale) : Math.round(rawW * mapScale);
     const zh = isTileUnits ? Math.round(rawH * 32 * mapScale) : Math.round(rawH * mapScale);
     const cx = Math.round(zx + zw * 0.5);
     const cy = Math.round(zy + zh * 0.5);
     if (!gameEngine.mapManager?.isBlocked?.(targetMap.id, cx, cy)) {
      finalTravelPos = { x: cx, y: cy };
      break;
     }
     const step = Math.max(16, Math.round(24 * mapScale));
     for (let py = zy + step; py < zy + zh - step && !finalTravelPos; py += step) {
      for (let px = zx + step; px < zx + zw - step; px += step) {
      if (!gameEngine.mapManager?.isBlocked?.(targetMap.id, px, py)) {
      finalTravelPos = { x: Math.round(px), y: Math.round(py) };
      break;
      }
      }
     }
     if (finalTravelPos) break;
    }
   }
   const rawFree = finalTravelPos || gameEngine.findFreeSpawnPoint(targetMap.id, rawSpawnX, rawSpawnY, currentPlayer.id);
   const freeTravelPos = gameEngine.mapManager?.findNearestWalkableTile
    ? gameEngine.mapManager.findNearestWalkableTile(targetMap.id, rawFree.x, rawFree.y)
    : rawFree;
   const spawnX = freeTravelPos.x;
   const spawnY = freeTravelPos.y;
   const oldMapId = currentPlayer.mapId;
   socket.leave(oldMapId);
   io.to(oldMapId).emit("player_left", currentPlayer.id);
   currentPlayer.mapId = targetMap.id;
   currentPlayer.x = spawnX;
   currentPlayer.y = spawnY;
   currentPlayer.spawnProtectionUntil = Date.now() + 5000;
   gameEngine.resetPlayerAoi(socket.id);
   try {
    const { db } = await import("../db/client.js");
    await db.execute({
     sql: "UPDATE characters SET map_id = ?, pos_x = ?, pos_y = ? WHERE id = ?",
     args: [targetMap.id, spawnX, spawnY, currentPlayer.id]
    });
   } catch (err) {
    console.error("[FastTravel] Erro ao persistir mapa:", err);
   }
   socket.join(targetMap.id);
   socket.emit("fast_travel_success", {
    player: currentPlayer.toSnapshot(),
    map: {
     id: targetMap.id,
     name: targetMap.name,
     version: targetMap.version,
     nativeWidth: targetMap.nativeWidth,
     nativeHeight: targetMap.nativeHeight,
     mapScale: targetMap.mapScale,
     map_scale: targetMap.mapScale,
     imageUrl: targetMap.imageUrl,
     imageVersion: targetMap.imageVersion,
     requiredSprites: collectRequiredSpritesForMap(targetMap),
     ...targetMap.data
    }
   });
   if (targetMap.data?.events) {
    for (const ev of targetMap.data.events) {
     if (ev.trigger === "MAP_ENTER" || ev.trigger === "ON_MAP_ENTER") {
      handleAuthoritativeEvent(ev, "map_enter");
     }
    }
   }
  };

// FILE: src/network/socketHandlers.js (L850-L883)
  socket.on("player_unstuck", async () => {
   if (!currentPlayer) return;
   const now = Date.now();
   const cdLeft = Math.max(0, Number(currentPlayer._lastUnstuckAt || 0) + 10000 - now);
   if (cdLeft > 0) {
    return socket.emit("system_event", { category: "system", text: `⏳ Aguarde ${Math.ceil(cdLeft / 1000)}s para destravar novamente.` });
   }
   currentPlayer._lastUnstuckAt = now;
   const curMap = gameEngine.mapManager?.getMap(currentPlayer.mapId);
   const targetMapId = curMap ? curMap.id : "pomarbranco";
   const targetMap = gameEngine.mapManager?.getMap(targetMapId);
   let baseX = Number(targetMap?.spawnX || 600);
   let baseY = Number(targetMap?.spawnY || 600);
   if (Array.isArray(targetMap?.safeZones) && targetMap.safeZones.length > 0) {
    const sz = targetMap.safeZones[0];
    baseX = Math.round(Number(sz.x || 0) + Number(sz.width || 0) * 0.5);
    baseY = Math.round(Number(sz.y || 0) + Number(sz.height || 0) * 0.5);
   }
   const safePos = gameEngine.mapManager?.findNearestWalkableTile
    ? gameEngine.mapManager.findNearestWalkableTile(targetMapId, baseX, baseY)
    : { x: baseX, y: baseY };
   if (!curMap && targetMapId !== currentPlayer.mapId) {
    await doFastTravel("pomarbranco", { bypassCombatCheck: true });
    return socket.emit("system_event", { category: "system", text: "🧭 Personagem destravado!" });
   }
   currentPlayer.x = safePos.x;
   currentPlayer.y = safePos.y;
   currentPlayer.isMoving = false;
   currentPlayer.markDirty?.("pos");
   await db.execute({ sql: "UPDATE characters SET pos_x = ?, pos_y = ? WHERE id = ?", args: [safePos.x, safePos.y, currentPlayer.id] }).catch(() => {});
   socket.emit("player_unstuck_success", { x: safePos.x, y: safePos.y, mapId: targetMapId });
   socket.emit("self_stats", currentPlayer.toSelfStats());
   socket.emit("system_event", { category: "system", text: "🧭 Personagem destravado!" });
  });

// FILE: src/network/socketHandlers.js (L885-L893)
  socket.on("fast_travel_to_map", async ({ targetMapId }) => {
   const isAdmin = Boolean(authenticatedUser?.isAdmin || currentPlayer?.isAdmin);
   const baseOpen = new Set(["pomarbranco", "encruzilhadadopomar"]);
   const unlocked = new Set(Array.isArray(currentPlayer?.flags?.unlocked_maps) ? currentPlayer.flags.unlocked_maps : []);
   if (!isAdmin && !baseOpen.has(targetMapId) && !unlocked.has(targetMapId)) {
    return socket.emit("fast_travel_error", "🔒 Mapa bloqueado! Derrote o Boss anterior, entregue o contrato ao Vesemir e fale com Avallac'h em Pomar Branco.");
   }
   await doFastTravel(targetMapId);
  });

// FILE: src/network/socketHandlers.js (L896-L951)
  socket.on("get_player_characters", async () => {
   try {
    const uid = currentPlayer?.userId || authenticatedUser?.userId;
    if (!uid) return socket.emit("player_characters_error", "Usuário não autenticado.");
    const charsRes = await db.execute({
     sql: `SELECT c.id, c.hero_id, MAX(c.level) as level, c.current_hp, c.max_hp, c.experience,
      h.id as h_id, h.name as hero_name, h.archetype, h.sprite_key, h.portrait_url, h.description
      FROM hero_classes h
      LEFT JOIN characters c ON c.hero_id = h.id AND c.user_id = ?
      GROUP BY h.id
      ORDER BY h.id ASC`,
     args: [uid]
    });
    const isAdminUser = Boolean(authenticatedUser?.isAdmin || currentPlayer?.isAdmin);
    const unlockedGwent = isAdminUser ? null : await getUnlockedGwentHeroesForUser(uid);
    const characters = charsRes.rows
     .map(row => {
      const heroId = row.h_id || row.hero_id;
      return {
      heroId: heroId,
      heroName: row.hero_name,
      archetype: row.archetype,
      spriteKey: row.sprite_key,
      portraitUrl: row.portrait_url,
      description: row.description,
      level: row.level ? Number(row.level) : 1,
      hp: row.current_hp ? Number(row.current_hp) : null,
      maxHp: row.max_hp ? Number(row.max_hp) : null,
      isActive: currentPlayer?.heroId === heroId,
      hasRow: Boolean(row.id)
      };
     })
     .filter(ch => {
      if (isAdminUser) return true;
      const norm = String(ch.heroId || "").toLowerCase();
      if (!LOCKED_GWENT_HEROES.has(norm)) return true;
      return ch.isActive || (unlockedGwent && unlockedGwent.has(norm));
     });
    const now = Date.now();
    const lastSwitch = currentPlayer?.lastHeroSwitch || 0;
    const cooldownRemainingMs = Math.max(0, 10000 - (now - lastSwitch));
    socket.emit("player_characters_list", {
     characters,
     currentHeroId: currentPlayer?.heroId,
     cooldownRemainingMs
    });
   } catch (err) {
    console.error("[get_player_characters] Erro:", err);
    socket.emit("player_characters_error", "Erro ao buscar heróis do jogador.");
   }
  });

// FILE: src/network/socketHandlers.js (L954-L1094)
  socket.on("switch_hero_in_game", async ({ heroId }) => {
   if (!currentPlayer) return;
   if (currentPlayer.arenaRoomId) {
    return socket.emit("switch_hero_error", "⚔️ Não é possível trocar de herói durante uma partida na Arena 3v3 de Drakkar!");
   }
   const tr = currentPlayer.flags?.crach_training;
   if (tr && tr.heroId === heroId && Date.now() < Number(tr.endsAt || 0)) {
    return socket.emit("switch_hero_error", `Este herói está em treinamento com Crach an Craite! Resgate-o ao término.`);
   }
   return withPlayerLock(currentPlayer.id, async () => {
    try {
     if (!currentPlayer || currentPlayer.hp <= 0) {
      return socket.emit("switch_hero_error", "Você precisa estar vivo e conectado para trocar de herói.");
     }
     const combatRemainingSec = getCombatLockRemainingSec(currentPlayer);
     if (combatRemainingSec > 0) {
      return socket.emit("switch_hero_error", `⚔️ Você não pode trocar de herói durante o combate! Aguarde ${combatRemainingSec}s.`);
     }
     if (currentPlayer.heroId === heroId) {
      return socket.emit("switch_hero_error", "Você já está em batalha com este herói!");
     }
     const now = Date.now();
     if (currentPlayer.lastHeroSwitch && (now - currentPlayer.lastHeroSwitch < 10000)) {
      const remaining = Math.ceil((10000 - (now - currentPlayer.lastHeroSwitch)) / 1000);
      return socket.emit("switch_hero_error", `Aguarde ${remaining}s de recarga para trocar de herói novamente!`);
     }
     const hero = gameData.heroes.get(heroId);
     if (!hero) {
      return socket.emit("switch_hero_error", "Herói inválido!");
     }
     const isAdminSwitch = Boolean(authenticatedUser?.isAdmin || currentPlayer?.isAdmin);
     const normSwitchHero = String(heroId || "").toLowerCase();
     if (!isAdminSwitch && LOCKED_GWENT_HEROES.has(normSwitchHero)) {
      const unlockedSet = await getUnlockedGwentHeroesForUser(currentPlayer.userId);
      if (!unlockedSet.has(normSwitchHero)) {
      return socket.emit("switch_hero_error", `🔒 ${hero.name} está bloqueado! Troque cartas de Gwent com Gaunter O'Dimm para desbloqueá-lo.`);
      }
     }
     currentPlayer.lastHeroSwitch = now;
     await PersistenceManager.savePlayer(currentPlayer);
    const oldCharId = currentPlayer.id;
    const userId = currentPlayer.userId;
    const charId = `char_${userId}_${heroId}`;
    let charRow = await AuthManager.loadCharacter(charId, userId);
    if (!charRow) {
     let safeHeroCharName = String(hero.name || heroId).trim();
     if (!isValidDisplayName(safeHeroCharName)) {
      safeHeroCharName = safeHeroCharName
      .replace(/[^\p{L}\p{N} ]+/gu, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 20)
      .trim();
      if (!isValidDisplayName(safeHeroCharName)) {
      safeHeroCharName = "Bruxo";
      }
     }
     await db.execute({
      sql: `INSERT INTO characters
      (id, user_id, hero_id, name, level, experience, current_hp, max_hp, current_energy, max_energy, pos_x, pos_y, map_id, gold)
      VALUES (?, ?, ?, ?, 1, 0, ?, ?, ?, ?, ?, ?, ?, 50)`,
      args: [charId, userId, heroId, safeHeroCharName, hero.base_hp, hero.base_hp, hero.base_energy, hero.base_energy, currentPlayer.x, currentPlayer.y, currentPlayer.mapId]
     });
     await PersistenceManager.grantInitialEquipment(charId, hero);
     charRow = {
      id: charId,
      user_id: userId,
      hero_id: heroId,
      name: safeHeroCharName,
      level: 1,
      experience: 0,
      current_hp: hero.base_hp,
      max_hp: hero.base_hp,
      current_energy: hero.base_energy,
      max_energy: hero.base_energy,
      pos_x: currentPlayer.x,
      pos_y: currentPlayer.y,
      map_id: currentPlayer.mapId,
      gold: 50
     };
    }
    currentPlayer.id = charRow.id;
    currentPlayer.name = charRow.name || hero.name;
    currentPlayer.switchHero(heroId, charRow);
    currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
    currentPlayer.recalculateStats();
    const heroSkills = gameData.getSkillsForHero(heroId);
    gameEngine.resetPlayerAoi(socket.id);
    gameEngine.invalidatePlayerInAllAoi(oldCharId);
    gameEngine.invalidatePlayerInAllAoi(currentPlayer.id);
    io.to(currentPlayer.mapId).emit("player_left", { id: oldCharId });
    gameEngine.onGaunterHeroSwitch?.(currentPlayer);
    socket.emit("switch_hero_success", {
     player: currentPlayer.toSnapshot(),
     skills: heroSkills,
     inventory: currentPlayer.inventory,
     cooldownMs: 10000
    });
    io.to(currentPlayer.mapId).emit("player_hero_switched", {
     id: currentPlayer.id,
     oldId: oldCharId,
     socketId: socket.id,
     userId: currentPlayer.userId,
     heroId: currentPlayer.heroId,
     heroName: currentPlayer.hero?.name || hero.name,
     spriteKey: hero.sprite_key || heroId,
     name: currentPlayer.name,
     level: currentPlayer.level,
     x: currentPlayer.x,
     y: currentPlayer.y,
     facing: currentPlayer.facing
    });
   } catch (err) {
    console.error("[switch_hero_in_game] Erro:", err);
    socket.emit("switch_hero_error", "Erro ao alternar de herói.");
   }
   });
  });

// FILE: src/network/socketHandlers.js (L1097-L1141)
  socket.on("player_cast_skill", ({ slot, targetData }) => {
   if (!currentPlayer || currentPlayer.hp <= 0) return;
   if (currentPlayer.spawnProtectionUntil && Date.now() < currentPlayer.spawnProtectionUntil) {
    currentPlayer.spawnProtectionUntil = 0;
    io.to(currentPlayer.mapId).emit("player_protection_ended", { playerId: currentPlayer.id });
   }
   const fromX = currentPlayer.x;
   const fromY = currentPlayer.y;
   const result = gameEngine.combat.handlePlayerSkillCast(currentPlayer, slot, targetData);
   if (result.success && currentPlayer._inBaraoDuel && Number(slot) > 1) {
    currentPlayer._baraoCheated = true;
   }
   if (!result.success) {
    socket.emit("skill_cast_failed", { slot, reason: result.reason });
   } else {
    if (result.movedPlayer) {
     currentPlayer.resetMovementBudget();
    }
    io.to(currentPlayer.mapId).emit("skill_executed", {
     playerId: currentPlayer.id,
     slot,
     skillId: result.skillId,
     skillName: result.skillName,
     animationId: result.animationId,
     castAnim: result.castAnim,
     cooldownMs: result.cooldownMs,
     fromX: result.fromX ?? fromX,
     fromY: result.fromY ?? fromY,
     x: currentPlayer.x,
     y: currentPlayer.y,
     movedPlayer: Boolean(result.movedPlayer),
     targetX: result.targetX,
     targetY: result.targetY,
     angle: result.angle,
     facing: result.facing || currentPlayer.facing,
     targetId: result.targetId,
     events: result.events
    });
   }
  });

// FILE: src/network/socketHandlers.js (L1144-L1162)
  socket.on("player_toggle_stance", ({ stance } = {}) => {
   if (!currentPlayer || currentPlayer.hp <= 0 || currentPlayer.isDead) return;
   const now = Date.now();
   if (currentPlayer.lastStanceToggle && now - currentPlayer.lastStanceToggle < 1400) {
    return;
   }
   const nextStance = (stance === "mode_b" || stance === "silver" || stance === "strong") ? "mode_b" : "mode_a";
   currentPlayer.setStance(nextStance);
   const cfg = getHeroStanceConfig(currentPlayer.heroId, nextStance);
   io.to(currentPlayer.mapId).emit("player_stance_changed", {
    playerId: currentPlayer.id,
    heroId: currentPlayer.heroId,
    stance: nextStance,
    stanceName: cfg.name,
    tint: cfg.tint,
    color: cfg.color,
    icon: cfg.icon
   });
  });

// FILE: src/network/socketHandlers.js (L1172-L1246)
  socket.on("send_chat", async ({ text, channel = "general", to } = {}) => {
   try {
   if (!currentPlayer || typeof text !== "string" || text.trim().length === 0) return;
   const nowChat = Date.now();
   if (currentPlayer._lastChatAt && (nowChat - currentPlayer._lastChatAt) < 1200) {
    return socket.emit("system_event", { category: "system", text: "Aguarde um instante antes de enviar outra mensagem." });
   }
   if (!enforceLimit("send_chat", 5, 15, 5000)) {
    return socket.emit("system_event", { category: "system", text: "Você está enviando mensagens rápido demais." });
   }
   currentPlayer._lastChatAt = nowChat;
   const rawTrimmed = text.trim().slice(0, 200);
   if (rawTrimmed.startsWith("/map ")) {
    const dest = rawTrimmed.replace("/map ", "").trim();
    await doFastTravel(dest);
    return;
   }
   const cleanText = escapeHtmlServer(rawTrimmed);
   if (channel === "whisper" && to) {
    for (const p of gameEngine.players.values()) {
     if (p.name.toLowerCase() === to.toLowerCase()) {
      const whisperPayload = {
      channel: "whisper",
      sender: currentPlayer.name,
      senderId: currentPlayer.id,
      heroTitle: currentPlayer.hero.title,
      text: cleanText,
      ts: Date.now()
      };
      io.to(p.socketId).emit("chat_broadcast", whisperPayload);
      socket.emit("chat_broadcast", whisperPayload);
      return;
     }
    }
    return socket.emit("system_event", { category: "system", text: `Jogador "${to}" não está online.` });
   }
   if (channel === "party" && currentPlayer.partyId) {
    const party = gameEngine.parties.get(currentPlayer.partyId);
    if (party) {
     for (const memberId of party.members) {
      for (const p of gameEngine.players.values()) {
      if (p.id === memberId) {
      io.to(p.socketId).emit("chat_broadcast", {
      channel: "party",
      sender: currentPlayer.name,
      senderId: currentPlayer.id,
      heroTitle: currentPlayer.hero.title,
      text: cleanText,
      ts: Date.now()
      });
      }
      }
     }
     return;
    }
   }
   io.to(currentPlayer.mapId).emit("chat_broadcast", {
    channel: "general",
    sender: currentPlayer.name,
    senderId: currentPlayer.id,
    heroTitle: currentPlayer.hero.title,
    text: cleanText,
    ts: Date.now()
   });
   } catch (chatErr) {
    console.error("[Chat] Erro ao enviar mensagem:", chatErr.message);
    socket.emit("system_event", { category: "system", text: `❌ Erro ao enviar mensagem no chat: ${chatErr.message}` });
   }
  });

// FILE: src/network/socketHandlers.js (L1249-L1283)
  socket.on("party_invite", ({ targetName }) => {
   if (!currentPlayer) return;
   const targetClean = (targetName || "").trim().toLowerCase();
   let targetPlayer = null;
   for (const p of gameEngine.players.values()) {
    if (p.name.toLowerCase() === targetClean && p.id !== currentPlayer.id) {
     targetPlayer = p;
     break;
    }
   }
   if (!targetPlayer) {
    return socket.emit("system_event", { category: "system", text: `Jogador "${targetName}" não foi encontrado online no Continente.` });
   }
   if (targetPlayer.partyId) {
    return socket.emit("system_event", { category: "system", text: `"${targetPlayer.name}" já pertence a outro grupo de caça.` });
   }
   if (currentPlayer.partyId && gameEngine.parties.has(currentPlayer.partyId)) {
    const curParty = gameEngine.parties.get(currentPlayer.partyId);
    if (curParty.members.size >= 5) {
     return socket.emit("system_event", { category: "system", text: "Este grupo já atingiu a capacidade máxima de 5 membros." });
    }
   }
   io.to(targetPlayer.socketId).emit("party_invite_received", {
    fromName: currentPlayer.name,
    fromHero: currentPlayer.hero?.name || "Bruxo",
    fromLevel: currentPlayer.level,
    fromId: currentPlayer.id
   });
   socket.emit("system_event", { category: "system", text: `Convite de grupo enviado para "${targetPlayer.name}".` });
  });

// FILE: src/network/socketHandlers.js (L1285-L1348)
  socket.on("party_accept", ({ fromId }) => {
   if (!currentPlayer) return;
   let leaderPlayer = null;
   for (const p of gameEngine.players.values()) {
    if (p.id === fromId) {
     leaderPlayer = p;
     break;
    }
   }
   if (!leaderPlayer) {
    return socket.emit("system_event", { category: "system", text: "O líder do grupo não está mais online." });
   }
   let partyId = leaderPlayer.partyId;
   if (!partyId || !gameEngine.parties.has(partyId)) {
    partyId = `party_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    leaderPlayer.partyId = partyId;
    gameEngine.parties.set(partyId, {
     id: partyId,
     leaderId: leaderPlayer.id,
     members: new Set([leaderPlayer.id])
    });
   }
   const party = gameEngine.parties.get(partyId);
   if (party.members.size >= 5) {
    return socket.emit("system_event", { category: "system", text: "Este grupo já atingiu a capacidade máxima de 5 membros." });
   }
   party.members.add(currentPlayer.id);
   currentPlayer.partyId = partyId;
   const memberSnapshots = [];
   for (const memId of party.members) {
    for (const p of gameEngine.players.values()) {
     if (p.id === memId) {
      memberSnapshots.push({
      id: p.id,
      name: p.name,
      hero: p.hero?.name || "Herói",
      heroId: p.heroId,
      sprite: p.hero?.sprite_key || p.heroId || "geralt",
      level: p.level,
      hp: p.hp,
      maxHp: p.maxHp,
      energy: p.energy,
      maxEnergy: p.maxEnergy,
      isLeader: memId === party.leaderId
      });
     }
    }
   }
   for (const memId of party.members) {
    for (const p of gameEngine.players.values()) {
     if (p.id === memId) {
      io.to(p.socketId).emit("party_update", memberSnapshots);
      io.to(p.socketId).emit("system_event", { category: "system", text: `${currentPlayer.name} entrou para o grupo de caça!` });
     }
    }
   }
  });

// FILE: src/network/socketHandlers.js (L1350-L1405)
  socket.on("party_leave", () => {
   if (!currentPlayer || !currentPlayer.partyId) return;
   const partyId = currentPlayer.partyId;
   const party = gameEngine.parties.get(partyId);
   if (party) {
    party.members.delete(currentPlayer.id);
    currentPlayer.partyId = null;
    if (party.members.size <= 1) {
     for (const remainingId of party.members) {
      for (const p of gameEngine.players.values()) {
      if (p.id === remainingId) {
      p.partyId = null;
      io.to(p.socketId).emit("party_update", []);
      io.to(p.socketId).emit("system_event", { category: "system", text: "O grupo foi desfeito." });
      }
      }
     }
     gameEngine.parties.delete(partyId);
    } else {
     if (party.leaderId === currentPlayer.id) {
      party.leaderId = Array.from(party.members)[0];
     }
     const memberSnapshots = [];
     for (const memId of party.members) {
      for (const p of gameEngine.players.values()) {
      if (p.id === memId) {
      memberSnapshots.push({
      id: p.id,
      name: p.name,
      hero: p.hero?.name || "Herói",
      level: p.level,
      hp: p.hp,
      maxHp: p.maxHp,
      energy: p.energy,
      maxEnergy: p.maxEnergy,
      isLeader: memId === party.leaderId
      });
      }
      }
     }
     for (const memId of party.members) {
      for (const p of gameEngine.players.values()) {
      if (p.id === memId) {
      io.to(p.socketId).emit("party_update", memberSnapshots);
      io.to(p.socketId).emit("system_event", { category: "system", text: `${currentPlayer.name} abandonou o grupo.` });
      }
      }
     }
    }
   }
   socket.emit("party_update", []);
   socket.emit("system_event", { category: "system", text: "Você abandonou o grupo de caça." });
  });

// FILE: src/network/socketHandlers.js (L1527-L1590)
  socket.on("party_teleport_to", async ({ targetId }) => {
   if (!currentPlayer || currentPlayer.isDead) {
    return socket.emit("system_event", { category: "system", text: "Você não pode se teletransportar enquanto estiver derrotado." });
   }
   const combatRemainingSec = getCombatLockRemainingSec(currentPlayer);
   if (combatRemainingSec > 0) {
    const msg = `⚔️ Você não pode viajar durante o combate! Aguarde ${combatRemainingSec}s.`;
    socket.emit("fast_travel_error", msg);
    return socket.emit("system_event", { category: "combat", text: msg });
   }
   if (!currentPlayer.partyId || !gameEngine.parties.has(currentPlayer.partyId)) {
    return socket.emit("system_event", { category: "system", text: "Você precisa pertencer a um grupo para se teletransportar até um aliado." });
   }
   const party = gameEngine.parties.get(currentPlayer.partyId);
   if (!party.members.has(targetId)) {
    return socket.emit("system_event", { category: "system", text: "Este jogador não pertence ao seu grupo." });
   }
   let targetPlayer = null;
   for (const p of gameEngine.players.values()) {
    if (p.id === targetId) {
     targetPlayer = p;
     break;
    }
   }
   if (!targetPlayer) {
    return socket.emit("system_event", { category: "system", text: "O aliado do grupo não está online no momento." });
   }
   const destX = targetPlayer.x + 28;
   const destY = targetPlayer.y + 28;
   if (currentPlayer.mapId !== targetPlayer.mapId) {
    socket.leave(currentPlayer.mapId);
    currentPlayer.mapId = targetPlayer.mapId;
    currentPlayer.x = destX;
    currentPlayer.y = destY;
    socket.join(currentPlayer.mapId);
    socket.emit("change_map", {
     mapId: targetPlayer.mapId,
     spawnX: destX,
     spawnY: destY
    });
   } else {
    currentPlayer.x = destX;
    currentPlayer.y = destY;
    socket.emit("correct_position", { x: destX, y: destY });
   }
   currentPlayer.spawnProtectionUntil = Date.now() + 2000;
   PersistenceManager.savePlayer(currentPlayer);
   socket.emit("system_event", { category: "system", text: `🌀 Você se teletransportou para próximo de ${targetPlayer.name}!` });
   socket.emit("map_chests", { mapId: currentPlayer.mapId, chests: gameEngine.getChestsForMap(currentPlayer.mapId) });
   io.to(targetPlayer.socketId).emit("system_event", { category: "system", text: `🌀 ${currentPlayer.name} se teletransportou para junto de você!` });
   io.to(currentPlayer.mapId).emit("player_respawned_world", {
    playerId: currentPlayer.id,
    x: currentPlayer.x,
    y: currentPlayer.y,
    spawnProtectionUntil: currentPlayer.spawnProtectionUntil
   });
  });

// FILE: src/network/socketHandlers.js (L1593-L1646)
  socket.on("friends_list", async () => {
   if (!currentPlayer) return;
   try {
    const res = await db.execute({
     sql: "SELECT f.*, u.username as friend_name FROM friends f JOIN users u ON f.friend_id = u.id WHERE f.character_id = ? AND f.status = 'accepted'",
     args: [currentPlayer.userId]
    });
    const pendingRes = await db.execute({
     sql: "SELECT f.*, u.username as sender_name FROM friends f JOIN users u ON f.character_id = u.id WHERE f.friend_id = ? AND f.status = 'pending'",
     args: [currentPlayer.userId]
    });
    const list = res.rows.map(r => {
     let isOnline = false;
     let currentHero = null;
     let level = 1;
     for (const p of gameEngine.players.values()) {
      if (p.userId === r.friend_id || p.name.toLowerCase() === (r.friend_name || "").toLowerCase()) {
      isOnline = true;
      currentHero = p.hero?.name;
      level = p.level;
      break;
      }
     }
     return {
      id: r.id,
      friendId: r.friend_id,
      name: r.friend_name || "Companheiro",
      status: "accepted",
      incoming: false,
      isOnline,
      hero: currentHero,
      level
     };
    });
    for (const pr of pendingRes.rows) {
     list.unshift({
      id: pr.id,
      friendId: pr.character_id,
      name: pr.sender_name || "Bruxo",
      status: "pending",
      incoming: true,
      isOnline: false,
      hero: null,
      level: 1
     });
    }
    socket.emit("friends_data", list);
   } catch (err) {
    console.error("[Friends] Erro ao carregar amigos:", err.message);
    socket.emit("friends_data", []);
   }
  });

// FILE: src/network/socketHandlers.js (L1680-L1731)
  socket.on("friend_add", async ({ friendName } = {}) => {
   if (!currentPlayer || !friendName) return;
   if (!enforceLimit("friend_add", 5, 15, 30000)) return;
   try {
    const cleanName = friendName.trim();
    let friendUser = null;
    for (const p of gameEngine.players.values()) {
     if (p.name && p.name.toLowerCase() === cleanName.toLowerCase()) {
      friendUser = { id: p.userId, username: p.name };
      break;
     }
    }
    if (!friendUser) {
     const userRes = await db.execute({
      sql: `SELECT u.id, u.username FROM users u
      LEFT JOIN characters c ON c.user_id = u.id
      WHERE LOWER(u.username) = LOWER(?) OR LOWER(c.name) = LOWER(?)
      LIMIT 1`,
      args: [cleanName, cleanName]
     });
     if (userRes.rows.length > 0) friendUser = userRes.rows[0];
    }
    if (!friendUser) {
     return socket.emit("system_event", { category: "system", text: `Bruxo ou usuário "${cleanName}" não encontrado no registro real.` });
    }
    if (friendUser.id === currentPlayer.userId) {
     return socket.emit("system_event", { category: "system", text: "Você não pode adicionar a si mesmo como amigo." });
    }
    const friendRowId = `fr_${currentPlayer.userId}_${friendUser.id}`;
    await db.execute({
     sql: "INSERT INTO friends (id, character_id, friend_id, status) VALUES (?, ?, ?, 'pending') ON CONFLICT(id) DO UPDATE SET status = CASE WHEN status = 'accepted' THEN 'accepted' ELSE 'pending' END",
     args: [friendRowId, currentPlayer.userId, friendUser.id]
    });
    for (const p of gameEngine.players.values()) {
     if (p.userId === friendUser.id) {
      io.to(p.socketId).emit("friend_request_received", {
      fromUserId: currentPlayer.userId,
      fromName: currentPlayer.name
      });
      await sendFriendsListToUser(p.userId, p.socketId);
     }
    }
    socket.emit("system_event", { category: "system", text: `Solicitação de amizade enviada para "${friendUser.username}".` });
   } catch (err) {
    console.error("[Friends] Erro ao adicionar amigo:", err.message);
   }
  });

// FILE: src/network/socketHandlers.js (L1734-L1757)
  socket.on("friend_accept", async ({ friendUserId } = {}) => {
   if (!currentPlayer || !friendUserId) return;
   try {
    await db.execute({
     sql: "UPDATE friends SET status = 'accepted' WHERE character_id = ? AND friend_id = ?",
     args: [friendUserId, currentPlayer.userId]
    });
    const reciprocalId = `fr_${currentPlayer.userId}_${friendUserId}`;
    await db.execute({
     sql: "INSERT INTO friends (id, character_id, friend_id, status) VALUES (?, ?, ?, 'accepted') ON CONFLICT(id) DO UPDATE SET status = 'accepted'",
     args: [reciprocalId, currentPlayer.userId, friendUserId]
    });
    await sendFriendsListToUser(currentPlayer.userId, socket.id);
    for (const p of gameEngine.players.values()) {
     if (p.userId === friendUserId) {
      await sendFriendsListToUser(p.userId, p.socketId);
      io.to(p.socketId).emit("system_event", { category: "system", text: `🤝 ${currentPlayer.name} aceitou sua solicitação de amizade!` });
     }
    }
    socket.emit("system_event", { category: "system", text: "Solicitação de amizade aceita!" });
   } catch (err) {
    console.error("[Friends] Erro ao aceitar amigo:", err.message);
   }
  });

// FILE: src/network/socketHandlers.js (L1759-L1771)
  socket.on("friend_reject", async ({ friendUserId } = {}) => {
   if (!currentPlayer || !friendUserId) return;
   try {
    await db.execute({
     sql: "DELETE FROM friends WHERE (character_id = ? AND friend_id = ?) OR (character_id = ? AND friend_id = ?)",
     args: [friendUserId, currentPlayer.userId, currentPlayer.userId, friendUserId]
    });
    await sendFriendsListToUser(currentPlayer.userId, socket.id);
    socket.emit("system_event", { category: "system", text: "Solicitação de amizade recusada/removida." });
   } catch (err) {
    console.error("[Friends] Erro ao recusar amigo:", err.message);
   }
  });

// FILE: src/network/socketHandlers.js (L2032-L2035)
  socket.on("request_world_sync", () => {
   if (!currentPlayer) return;
   gameEngine.resetPlayerAoi(socket.id);
  });

// FILE: src/network/socketHandlers.js (L2037-L2043)
  socket.on("request_map_chests", () => {
   if (!currentPlayer) return;
   socket.emit("map_chests", {
    mapId: currentPlayer.mapId,
    chests: gameEngine.getChestsForMap(currentPlayer.mapId)
   });
  });

// FILE: src/network/socketHandlers.js (L2650-L2673)
  socket.on("tile_interact", async ({ tileX, tileY } = {}) => {
   if (!currentPlayer) return;
   if (!Number.isFinite(Number(tileX)) || !Number.isFinite(Number(tileY))) return;
   const now = Date.now();
   if (socket._lastEventInteractTime && (now - socket._lastEventInteractTime < 400)) return;
   socket._lastEventInteractTime = now;
   const map = gameEngine.mapManager.getMap(currentPlayer.mapId);
   if (!map || !map.data || !map.data.events) return;
   const mapScale = Number(map.mapScale || 1.0);
   const ev = map.data.events.find((e) => Math.abs(e.x - Number(tileX)) <= 1 && Math.abs(e.y - Number(tileY)) <= 1);
   if (ev) {
    const evPx = (ev.x * 32 + 16) * mapScale;
    const evPy = (ev.y * 32 + 16) * mapScale;
    const dist = Math.hypot(currentPlayer.x - evPx, currentPlayer.y - evPy);
    if (dist > 96 * mapScale) {
     console.warn(`[Security] Jogador ${currentPlayer.name} tentou interagir com evento ${ev.name} fora do alcance (${dist.toFixed(1)}px).`);
     return;
    }
    await handleAuthoritativeEvent(ev, "interact");
   }
  });

// FILE: src/network/socketHandlers.js (L2676-L2707)
  socket.on("player_step_event", async ({ eventId, tileX, tileY } = {}) => {
   if (!currentPlayer) return;
   const now = Date.now();
   if (socket._lastEventStepTime && (now - socket._lastEventStepTime < 400)) return;
   socket._lastEventStepTime = now;
   const map = gameEngine.mapManager.getMap(currentPlayer.mapId);
   if (!map || !map.data || !map.data.events) return;
   const mapScale = Number(map.mapScale || 1.0);
   const ev = map.data.events.find((e) =>
    (eventId && e.id === eventId) ||
    (Number.isFinite(Number(tileX)) && Number.isFinite(Number(tileY)) && e.x === Number(tileX) && e.y === Number(tileY) && (e.trigger === 1 || e.trigger === "PLAYER_STEP" || e.triggerTypeNum === 1))
   );
   if (ev) {
    const evKey = `${currentPlayer.id}:${ev.id || `${ev.x}_${ev.y}`}`;
    if (!currentPlayer._floorEventCooldowns) currentPlayer._floorEventCooldowns = new Map();
    const lastEvTs = currentPlayer._floorEventCooldowns.get(evKey) || 0;
    if (now - lastEvTs < 1000) return;
    currentPlayer._floorEventCooldowns.set(evKey, now);
    const evPx = (ev.x * 32 + 16) * mapScale;
    const evPy = (ev.y * 32 + 16) * mapScale;
    const dist = Math.hypot(currentPlayer.x - evPx, currentPlayer.y - evPy);
    if (dist > 64 * mapScale) {
     console.warn(`[Security] Jogador ${currentPlayer.name} pisou fora do alcance (${dist.toFixed(1)}px).`);
     return;
    }
    await handleAuthoritativeEvent(ev, "step");
   }
  });

// FILE: src/network/socketHandlers.js (L3031-L3093)
  socket.on("quest_sync", async () => {
   if (!currentPlayer) return;
   try {
    const [res, gqRes] = await Promise.all([
     db.execute({
      sql: `SELECT cq.quest_id, cq.status, cq.progress, cq.target_count,
      COALESCE(gq.title, cq.quest_id) AS title,
      COALESCE(gq.description, '') AS description,
      COALESCE(gq.npc_id, '') AS npc_id
      FROM character_quests cq
      LEFT JOIN game_quests gq ON gq.id = cq.quest_id
      WHERE cq.character_id = ?`,
      args: [currentPlayer.id]
     }),
     db.execute("SELECT id, npc_id, min_level, max_level, target_count FROM game_quests")
    ]);
    const gaunterQ = currentPlayer.flags?.gaunterActiveQuest;
    const enrichedQuests = (res.rows || []).map((r) => {
     let title = r.title;
     if ((!title || title === r.quest_id) && gaunterQ && gaunterQ.id === r.quest_id && gaunterQ.title) {
      title = gaunterQ.title;
     }
     return { ...r, title: title || r.quest_id };
    });
    const progMap = new Map((res.rows || []).map((r) => [r.quest_id, r]));
    const npcIndicators = {};
    const lvl = Number(currentPlayer.level || 1);
    for (const gq of (gqRes.rows || [])) {
     let npcKey = gq.npc_id || null;
     if (!npcKey && String(gq.id || "").startsWith("q_ves_")) npcKey = "ves";
     if (!npcKey && gq.id === "q_barao_world_boss") npcKey = "baraosangrento";
     if (!npcKey) continue;
     const cq = progMap.get(gq.id);
     if (cq && cq.status === "active") {
      const req = Number(cq.target_count || gq.target_count || 1);
      if (Number(cq.progress || 0) >= req) {
      npcIndicators[npcKey] = "turn_in";
      }
     } else if (!cq) {
      const minL = Number(gq.min_level || 1);
      const maxL = Number(gq.max_level || 99);
      if (lvl >= minL && (maxL >= 99 || lvl <= maxL)) {
      if (npcIndicators[npcKey] !== "turn_in") npcIndicators[npcKey] = "available";
      }
     }
    }
    const today = getBrtResetKey();
    const f = currentPlayer.flags || {};
    if (f.roche_daily_date !== today && npcIndicators.vernonroche !== "turn_in") {
     npcIndicators.vernonroche = "available";
    }
    if (f.ves_daily_date !== today && npcIndicators.ves !== "turn_in") {
     npcIndicators.ves = "available";
    }
    if (!progMap.has("q_barao_world_boss") && npcIndicators.baraosangrento !== "turn_in") {
     npcIndicators.baraosangrento = "available";
    }
    socket.emit("quest_sync_data", { quests: enrichedQuests, npcIndicators });
   } catch (err) {
    console.error("[Quest] Erro em quest_sync:", err.message);
    socket.emit("quest_sync_data", { quests: [], npcIndicators: {} });
   }
  });

// FILE: src/network/socketHandlers.js (L3095-L3148)
  socket.on("quest_accept", async ({ questId } = {}) => {
   if (!currentPlayer || !questId) return;
   try {
    const qRes = await db.execute({ sql: "SELECT * FROM game_quests WHERE id = ? LIMIT 1", args: [questId] });
    if (qRes.rows.length === 0) return socket.emit("system_event", { category: "system", text: "Missão não encontrada." });
    const q = qRes.rows[0];
    const minLvl = Number(q.min_level || 1);
    const maxLvl = Number(q.max_level || 99);
    if (currentPlayer.level < minLvl) {
     return socket.emit("system_event", { category: "system", text: `Nível ${minLvl} necessário para aceitar "${q.title}".` });
    }
    if (currentPlayer.level > maxLvl && maxLvl < 99) {
     return socket.emit("system_event", { category: "system", text: `Esta missão é recomendada para níveis ${minLvl}–${maxLvl}.` });
    }
    if (q.prerequisite_quest_id) {
     const preRes = await db.execute({
      sql: "SELECT status FROM character_quests WHERE character_id = ? AND quest_id = ? AND status = 'completed' LIMIT 1",
      args: [currentPlayer.id, String(q.prerequisite_quest_id)]
     });
     if (preRes.rows.length === 0) {
      return socket.emit("system_event", { category: "system", text: `Você precisa concluir a missão anterior (${q.prerequisite_quest_id}) antes de aceitar "${q.title}".` });
     }
    }
    const targetCount = Math.max(1, Number(q.target_count || q.required_count || 1));
    const insRes = await db.execute({
     sql: `INSERT OR IGNORE INTO character_quests (id, character_id, quest_id, status, progress, target_count)
      VALUES (?, ?, ?, 'active', 0, ?)`,
     args: [`cq_${currentPlayer.id}_${questId}`, currentPlayer.id, questId, targetCount]
    });
    if (Number(insRes.rowsAffected || 0) === 0) {
     return socket.emit("system_event", { category: "system", text: "Você já possui ou concluiu esta missão." });
    }
    socket.emit("quest_accepted", {
     questId,
     targetCount,
     status: "active",
     progress: 0,
     npcId: q.npc_id || null,
     mapId: q.map_id || null,
     title: q.title || questId,
     description: q.description || "",
     levelReq: q.level_req || "Nv. 1+",
     lore: q.lore || "",
     rewardGold: Number(q.reward_gold || 0),
     rewardExp: Number(q.reward_exp || 0)
    });
   } catch (err) {
    console.error("[Quest] Erro em quest_accept:", err.message);
    socket.emit("system_event", { category: "system", text: `❌ Erro ao aceitar missão: ${err.message}` });
   }
  });

// FILE: src/network/socketHandlers.js (L3150-L3294)
  socket.on("quest_turn_in", async ({ questId, npcId } = {}) => {
   if (!currentPlayer) {
    return socket.emit("system_event", { category: "system", text: "⚠️ Sessão não sincronizada. Recarregue a página para entregar a missão." });
   }
   if (!questId) {
    return socket.emit("system_event", { category: "system", text: "⚠️ ID da missão inválido ao tentar entregar." });
   }
   console.log(`[QuestTurnIn] Tentativa: char=${currentPlayer.name} (${currentPlayer.id}) quest=${questId} npc=${npcId} map=${currentPlayer.mapId} pos=(${Math.round(currentPlayer.x)},${Math.round(currentPlayer.y)})`);
   return withPlayerLock(currentPlayer.id, async () => {
   try {
     const cqRes = await db.execute({
      sql: "SELECT * FROM character_quests WHERE character_id = ? AND quest_id = ? AND status = 'active' LIMIT 1",
      args: [currentPlayer.id, questId]
     });
     if (cqRes.rows.length === 0) {
      console.log(`[QuestTurnIn] BLOQUEADO (não ativa): char=${currentPlayer.id} quest=${questId}`);
      return socket.emit("system_event", { category: "system", text: "Esta missão não está ativa para este herói." });
     }
     const cq = cqRes.rows[0];
     const qRes = await db.execute({ sql: "SELECT * FROM game_quests WHERE id = ? LIMIT 1", args: [questId] });
     const q = qRes.rows[0] || {};
     const normNpc = (v) => String(v || "").trim().replace(/^npc_/i, "").toLowerCase();
     const requiredNpcId = String(q.npc_id || "").trim();
     const reqNorm = normNpc(requiredNpcId);
     if (reqNorm && npcId && normNpc(npcId) !== reqNorm) {
      return socket.emit("system_event", { category: "system", text: `Volte até o NPC (${requiredNpcId}) para validar e resgatar a recompensa.` });
     }
     const needed = Math.max(1, Number(cq.target_count || 1));
     let invItemToConsume = null;
     if (q.target_item_id) {
      invItemToConsume = (currentPlayer.inventory || []).find(i => i.item_id === q.target_item_id && i.quantity >= needed);
      if (!invItemToConsume) return socket.emit("system_event", { category: "system", text: "Itens necessários para entrega insuficientes." });
     } else if (Number(cq.progress || 0) < needed) {
      return socket.emit("system_event", { category: "system", text: `Progresso insuficiente (${cq.progress}/${needed}). Derrote o alvo antes de retornar.` });
     }
     const rewardGold = Math.max(0, Number(q.reward_gold || 50));
     const rewardExp = Math.max(0, Number(q.reward_exp || 100));
     const rewardItemId = String(q.reward_item_id || "").trim();
     const rewardItemCount = Math.max(1, Number(q.reward_item_count || 1));
     const updRes = q.target_item_id
      ? await db.execute({
      sql: "UPDATE character_quests SET status = 'completed', progress = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND status = 'active'",
      args: [needed, cq.id]
      })
      : await db.execute({
      sql: "UPDATE character_quests SET status = 'completed', progress = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND status = 'active' AND progress >= ?",
      args: [needed, cq.id, needed]
      });
     if (Number(updRes.rowsAffected || 0) !== 1) {
      return socket.emit("system_event", { category: "system", text: "Esta missão já foi concluída ou o progresso ainda é insuficiente." });
     }
     if (invItemToConsume) {
      if (invItemToConsume.quantity > needed) {
      const cRes = await db.execute({ sql: "UPDATE inventory SET quantity = quantity - ? WHERE id = ? AND quantity >= ?", args: [needed, invItemToConsume.id, needed] });
      if (Number(cRes.rowsAffected || 0) !== 1) {
      await db.execute({ sql: "UPDATE character_quests SET status = 'active' WHERE id = ?", args: [cq.id] }).catch(() => {});
      return socket.emit("system_event", { category: "system", text: "Itens necessários para entrega insuficientes." });
      }
      } else {
      const dRes = await db.execute({ sql: "DELETE FROM inventory WHERE id = ? AND quantity >= ?", args: [invItemToConsume.id, needed] });
      if (Number(dRes.rowsAffected || 0) !== 1) {
      await db.execute({ sql: "UPDATE character_quests SET status = 'active' WHERE id = ?", args: [cq.id] }).catch(() => {});
      return socket.emit("system_event", { category: "system", text: "Itens necessários para entrega insuficientes." });
      }
      }
     }
     if (String(questId).startsWith("q_roche_")) {
      currentPlayer.flags = currentPlayer.flags || {};
      currentPlayer.flags.roche_daily_date = getBrtResetKey();
      currentPlayer.flags.roche_daily_done = true;
     } else if (String(questId).startsWith("q_ves_daily_")) {
      currentPlayer.flags = currentPlayer.flags || {};
      currentPlayer.flags.ves_daily_date = getBrtResetKey();
      currentPlayer.flags.ves_daily_done = true;
     }
     currentPlayer.gold = Number(currentPlayer.gold || 0) + rewardGold;
     if (rewardExp > 0) currentPlayer.addExp(rewardExp, { skipImmediateSave: true });
     await db.execute({
      sql: "UPDATE characters SET gold = ?, experience = ?, level = ?, max_hp = ?, max_energy = ?, flags = ? WHERE id = ?",
      args: [currentPlayer.gold, currentPlayer.exp || 0, currentPlayer.level || 1, currentPlayer.maxHp, currentPlayer.maxEnergy, JSON.stringify(currentPlayer.flags || {}), currentPlayer.id]
     });
     currentPlayer.applyGoldAtomic(0);
     currentPlayer.markSaved?.(currentPlayer.getSaveSnapshot(), true);
     if (rewardItemId) {
      await PersistenceManager.addItemToInventory(currentPlayer.id, rewardItemId, rewardItemCount);
     }
     currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
     await db.execute({
      sql: `INSERT INTO audit_transactions (id, character_id, user_id, type, gold_delta, item_id, qty_delta, balance_after, ref)
      VALUES (?, ?, ?, 'quest_turn_in', ?, ?, ?, ?, ?)`,
      args: [`tx_qti_${Date.now()}_${Math.floor(Math.random() * 10000)}`, currentPlayer.id, currentPlayer.userId || null, rewardGold, rewardItemId || null, rewardItemId ? rewardItemCount : 0, currentPlayer.gold, questId]
     }).catch(() => {});
     const VESEMIR_NEXT_MAP = {
      q_vesemir_01: "ilhatarrafa",
      q_vesemir_02: "midcopse",
      q_vesemir_03: "ruinascarbonizadas",
      q_vesemir_04: "lindenvale",
      q_vesemir_05: "byways",
      q_vesemir_06: "minadoirmao",
      q_vesemir_07: "carvalhoancestral",
      q_vesemir_08: "pantanoretorcido",
      q_vesemir_09: "poleirodocorvo",
      q_vesemir_10: "undvik"
     };
     const nextUnlockMap = VESEMIR_NEXT_MAP[questId] || null;
     if (nextUnlockMap) {
      currentPlayer.flags = currentPlayer.flags || {};
      currentPlayer.flags[`unlock_ready_${nextUnlockMap}`] = true;
      currentPlayer.markDirty?.("flags");
      await db.execute({
      sql: "UPDATE characters SET flags = ? WHERE id = ?",
      args: [JSON.stringify(currentPlayer.flags), currentPlayer.id]
      }).catch(() => {});
      const nextMapInfo = gameEngine.mapManager.getMap(nextUnlockMap);
      const nextMapName = nextMapInfo?.name || nextUnlockMap;
      socket.emit("system_event", {
      category: "system",
      text: `✨ Vesemir aprovou seu contrato! Fale com Avallac'h em Pomar Branco para desbloquear "${nextMapName}" no Atlas [M]!`
      });
     }
     console.log(`[QuestTurnIn] SUCESSO: char=${currentPlayer.name} quest=${questId} +${rewardGold}g +${rewardExp}exp`);
     socket.emit("quest_completed", { questId, rewardGold, rewardExp, rewardItemId, rewardItemCount });
     socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
     socket.emit("self_stats", currentPlayer.toSelfStats());
    } catch (err) {
     console.error("[Quest] Erro em quest_turn_in:", err.message);
     socket.emit("system_event", { category: "system", text: `❌ Erro ao entregar missão: ${err.message}` });
    }
   });
  });

// FILE: src/network/socketHandlers.js (L3297-L3375)
  socket.on("avallach_portal_list", async () => {
   if (!currentPlayer) return;
   try {
    currentPlayer.flags = currentPlayer.flags || {};
    if (!Array.isArray(currentPlayer.flags.unlocked_maps)) {
     currentPlayer.flags.unlocked_maps = ["pomarbranco", "encruzilhadadopomar"];
    }
    const newlyUnlockedNames = [];
    for (const key of Object.keys(currentPlayer.flags)) {
     if (key.startsWith("unlock_ready_") && currentPlayer.flags[key]) {
      const targetMapId = key.replace("unlock_ready_", "");
      if (!currentPlayer.flags.unlocked_maps.includes(targetMapId)) {
      currentPlayer.flags.unlocked_maps.push(targetMapId);
      }
      delete currentPlayer.flags[key];
      const mInfo = gameEngine.mapManager.getMap(targetMapId);
      newlyUnlockedNames.push(mInfo?.name || targetMapId);
     }
    }
    if (newlyUnlockedNames.length > 0) {
     currentPlayer.markDirty?.("flags");
     await db.execute({
      sql: "UPDATE characters SET flags = ? WHERE id = ?",
      args: [JSON.stringify(currentPlayer.flags), currentPlayer.id]
     }).catch(() => {});
     socket.emit("self_stats", currentPlayer.toSelfStats());
     socket.emit("system_event", {
      category: "system",
      text: `🌀 Avallac'h ativou os portais arcanos! Desbloqueado no Atlas [M]: ${newlyUnlockedNames.join(", ")}!`
     });
    }
    const cqRes = await db.execute({
     sql: `SELECT cq.quest_id, cq.status, gq.title, gq.map_id, gq.category
      FROM character_quests cq
      JOIN game_quests gq ON gq.id = cq.quest_id
      WHERE cq.character_id = ?`,
     args: [currentPlayer.id]
    });
    const portalsMap = new Map();
    for (const mid of currentPlayer.flags.unlocked_maps) {
     if (!mid || mid === "pomarbranco") continue;
     const mInfo = gameEngine.mapManager.getMap(mid);
     if (mInfo && !portalsMap.has(mInfo.id)) {
      portalsMap.set(mInfo.id, {
      mapId: mInfo.id,
      name: mInfo.name,
      questTitle: "Portal Desbloqueado por Avallac'h",
      status: "unlocked"
      });
     }
    }
    for (const r of cqRes.rows || []) {
     const mid = String(r.map_id || "").trim();
     if (!mid || mid === "pomarbranco") continue;
     const mInfo = gameEngine.mapManager.getMap(mid);
     if (mInfo && !portalsMap.has(mInfo.id)) {
      portalsMap.set(mInfo.id, {
      mapId: mInfo.id,
      name: mInfo.name,
      questTitle: r.title,
      status: r.status
      });
     }
    }
    const hasWbQuest = (cqRes.rows || []).some((r) =>
     r.status === "active" && (String(r.map_id) === "kaermorhen" || String(r.category).toLowerCase().includes("boss") || String(r.title).toLowerCase().includes("kaer morhen"))
    );
    if (hasWbQuest && !portalsMap.has("kaermorhen")) {
     const km = gameEngine.mapManager.getMap("kaermorhen");
     if (km) portalsMap.set(km.id, { mapId: km.id, name: km.name, questTitle: "World Boss: Kaer Morhen", status: "active" });
    }
    socket.emit("avallach_portal_list_data", { portals: Array.from(portalsMap.values()) });
   } catch (err) {
    console.error("[Avallach] Erro ao listar portais:", err.message);
    socket.emit("avallach_portal_list_data", { portals: [] });
   }
  });

// FILE: src/network/socketHandlers.js (L3378-L3414)
  socket.on("avallach_wild_hunt_boss", async () => {
   if (!currentPlayer || currentPlayer.isDead) return;
   return withPlayerLock(currentPlayer.id, async () => {
   try {
     const killsFetulho = Number(currentPlayer.flags?.kills_fetulho || 0);
     const fragItem = (currentPlayer.inventory || []).find((i) => i.item_id === "item_fragmento_elfico");
     const fragQty = Number(fragItem?.quantity || 0);
     const missing = [];
     if (killsFetulho < 10) {
      missing.push(`Derrotar o boss Fetulho em Poleiro do Corvo ${10 - killsFetulho}x (atual: ${killsFetulho}/10)`);
     }
     if (fragQty < 200) {
      missing.push(`Possuir ${200 - fragQty}x Fragmento Élfico a mais no inventário (atual: ${fragQty}/200)`);
     }
     if (missing.length > 0) {
      const msg = `Ainda não estás pronto para enfrentar Nithral em Undvik. Falta:\n• ${missing.join("\n• ")}`;
      socket.emit("avallach_wild_hunt_result", { ok: false, killsFetulho, fragQty, missing, message: msg });
      return;
     }
     if (fragQty > 200) {
      await db.execute({ sql: "UPDATE inventory SET quantity = quantity - 200 WHERE id = ?", args: [fragItem.id] });
     } else {
      await db.execute({ sql: "DELETE FROM inventory WHERE id = ?", args: [fragItem.id] });
     }
     currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
     socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
     socket.emit("avallach_wild_hunt_result", { ok: true, message: "Os 200 Fragmentos Élficos ressoaram! Portal aberto para Undvik — Campo de Gelo!" });
     await doFastTravel("undvik");
    } catch (err) {
     console.error("[Avallach] Erro ao abrir portal da Caçada Selvagem:", err.message);
    }
   });
  });

// FILE: src/network/socketHandlers.js (L3430-L3508)
  socket.on("roche_daily_interact", async () => {
   if (!currentPlayer) return;
   try {
    const today = getBrtResetKey();
    const f = currentPlayer.flags || {};
    if (f.roche_daily_date === today && f.roche_daily_done) {
     return socket.emit("roche_daily_result", {
      ok: false,
      text: "Você já cumpriu sua patrulha diária para os Listras Azuis hoje. Volte após 00:01 BRT."
     });
    }
    const activeRes = await db.execute({
     sql: `SELECT cq.*, gq.title, gq.description, gq.map_id FROM character_quests cq
      JOIN game_quests gq ON gq.id = cq.quest_id
      WHERE cq.character_id = ? AND cq.status = 'active' AND cq.quest_id LIKE 'q_roche_%' LIMIT 1`,
     args: [currentPlayer.id]
    });
    if (activeRes.rows.length > 0) {
     const aq = activeRes.rows[0];
     if (Number(aq.progress || 0) >= Number(aq.target_count || 1)) {
      return socket.emit("roche_daily_result", {
      ok: true,
      canTurnIn: true,
      questId: aq.quest_id,
      text: `Bom trabalho, soldado! Concluiu "${aq.title}" (${aq.progress}/${aq.target_count}). Deseja receber sua recompensa agora?`
      });
     }
     return socket.emit("roche_daily_result", {
      ok: false,
      text: `Sua diária "${aq.title}" ainda está em andamento: ${aq.progress}/${aq.target_count}.`
     });
    }
    const tiersRaw = gameData.getSetting("roche_daily_tiers_json", null);
    const tiers = Array.isArray(tiersRaw) ? tiersRaw : [
     { boss: "fetulho", questId: "q_roche_10" },
     { boss: "fiend", questId: "q_roche_09" },
     { boss: "liche", questId: "q_roche_08" },
     { boss: "harrisi", questId: "q_roche_07" },
     { boss: "sarasti", questId: "q_roche_06" },
     { boss: "mourntart", questId: "q_roche_05" },
     { boss: "cocatriz", questId: "q_roche_04" },
     { boss: "jenny_dos_bosques", questId: "q_roche_03" },
     { boss: "damadapeste", questId: "q_roche_02" },
     { boss: "grifo", questId: "q_roche_01" }
    ];
    let chosenQuestId = "q_roche_00";
    for (const t of tiers) {
     if (Number(f[`kills_${t.boss}`] || 0) > 0) {
      chosenQuestId = t.questId;
      break;
     }
    }
    const qRes = await db.execute({ sql: "SELECT * FROM game_quests WHERE id = ? LIMIT 1", args: [chosenQuestId] });
    const q = qRes.rows[0];
    if (!q) {
     return socket.emit("roche_daily_result", { ok: false, text: "Nenhuma missão diária configurada no momento." });
    }
    const targetCount = Math.max(1, Number(q.target_count || 1));
    await db.execute({
     sql: "INSERT OR REPLACE INTO character_quests (id, character_id, quest_id, status, progress, target_count, updated_at) VALUES (?, ?, ?, 'active', 0, ?, CURRENT_TIMESTAMP)",
     args: [`cq_${currentPlayer.id}_${q.id}`, currentPlayer.id, q.id, targetCount]
    });
    currentPlayer.flags.roche_daily_date = today;
    currentPlayer.flags.roche_daily_done = false;
    currentPlayer.markDirty?.("flags");
    socket.emit("quest_accepted", { questId: q.id, targetCount, status: "active", progress: 0, title: q.title || q.id, description: q.description || "" });
    socket.emit("roche_daily_result", {
     ok: true,
     accepted: true,
     questId: q.id,
     text: `Missão diária atribuída: "${q.title}" — ${q.description} (Volte até mim ao concluir!)`
    });
   } catch (err) {
    console.error("[Roche] Erro:", err.message);
   }
  });

// FILE: src/network/socketHandlers.js (L3511-L3581)
  socket.on("ves_daily_interact", async () => {
   if (!currentPlayer) return;
   try {
    const today = getBrtResetKey();
    const f = currentPlayer.flags || {};
    if (f.ves_daily_date === today && f.ves_daily_done) {
     return socket.emit("ves_daily_result", {
      ok: false,
      text: `Este herói (${currentPlayer.heroId}) já completou o treino diário com a Ves hoje. Troque de herói ou volte após 00:01 BRT!`
     });
    }
    const activeRes = await db.execute({
     sql: `SELECT cq.*, gq.title, gq.map_id FROM character_quests cq
      JOIN game_quests gq ON gq.id = cq.quest_id
      WHERE cq.character_id = ? AND cq.status = 'active' AND cq.quest_id LIKE 'q_ves_daily_%' LIMIT 1`,
     args: [currentPlayer.id]
    });
    if (activeRes.rows.length > 0) {
     const aq = activeRes.rows[0];
     if (Number(aq.progress || 0) >= Number(aq.target_count || 30)) {
      return socket.emit("ves_daily_result", {
      ok: true,
      canTurnIn: true,
      questId: aq.quest_id,
      text: `Mandou bem! Você derrotou ${aq.progress}/${aq.target_count} monstros em ${aq.map_id}. Quer receber sua recompensa?`
      });
     }
     return socket.emit("ves_daily_result", {
      ok: false,
      text: `Continue o treino! Falta concluir "${aq.title}" (${aq.progress}/${aq.target_count}).`
     });
    }
    const unlRes = await db.execute({
     sql: `SELECT DISTINCT gq.map_id FROM character_quests cq
      JOIN game_quests gq ON gq.id = cq.quest_id
      WHERE cq.character_id = ? AND gq.map_id IS NOT NULL AND gq.map_id != 'pomarbranco'`,
     args: [currentPlayer.id]
    });
    const unlocked = (unlRes.rows || []).map((r) => r.map_id).filter(Boolean);
    if (unlocked.length === 0) unlocked.push("encruzilhadadopomar");
    const pickedMapId = unlocked[Math.floor(Math.random() * unlocked.length)];
    const mInfo = gameEngine.mapManager.getMap(pickedMapId);
    const mapName = mInfo?.name || pickedMapId;
    const qId = `q_ves_daily_${pickedMapId}`;
    await db.execute({
     sql: `INSERT OR IGNORE INTO game_quests (id, category, title, level_req, min_level, max_level, description, lore, target_type, target_id, target_monster_code, target_count, reward_gold, reward_exp, reward_item_id, reward_item_count, map_id, npc_id, status)
      VALUES (?, 'cacadas', ?, 'Nv. 1+', 1, 99, ?, 'Treino intensivo dos Listras Azuis.', 'kill_any_in_map', '', '', 30, 350, 600, '', 1, ?, 'ves', 'active')`,
     args: [qId, `Treino em ${mapName}`, `Derrote 30 monstros no mapa ${mapName} e volte até a Ves.`, pickedMapId]
    });
    await db.execute({
     sql: "INSERT OR REPLACE INTO character_quests (id, character_id, quest_id, status, progress, target_count, updated_at) VALUES (?, ?, ?, 'active', 0, 30, CURRENT_TIMESTAMP)",
     args: [`cq_${currentPlayer.id}_${qId}`, currentPlayer.id, qId]
    });
    currentPlayer.flags.ves_daily_date = today;
    currentPlayer.flags.ves_daily_done = false;
    currentPlayer.markDirty?.("flags");
    socket.emit("quest_accepted", { questId: qId, targetCount: 30, status: "active", progress: 0, title: `Treino em ${mapName}`, description: `Derrote 30 monstros no mapa ${mapName} e volte até a Ves.` });
    socket.emit("ves_daily_result", {
     ok: true,
     accepted: true,
     questId: qId,
     text: `Desafio diário sorteado para este herói: Derrote 30 monstros no mapa ${mapName} e volte aqui para receber sua recompensa!`
    });
   } catch (err) {
    console.error("[Ves] Erro:", err.message);
   }
  });

// FILE: src/network/socketHandlers.js (L3584-L3616)
  socket.on("gaunter_meta_inspect", async () => {
   if (!currentPlayer) return;
   try {
    const charsRes = await db.execute({
     sql: "SELECT hero_id, level, experience, flags FROM characters WHERE user_id = ? ORDER BY level DESC, experience DESC",
     args: [currentPlayer.userId]
    });
    const rows = charsRes.rows || [];
    const mostUsed = rows[0] ? `${rows[0].hero_id} (Nv.${rows[0].level})` : currentPlayer.heroId;
    const leastUsed = rows.length > 1 ? `${rows[rows.length - 1].hero_id} (Nv.${rows[rows.length - 1].level})` : mostUsed;
    const f = currentPlayer.flags || {};
    const deathsTotal = Number(f.deaths_total || 0);
    const deathsByMon = f.deaths_by_monster || {};
    const topKillerEntry = Object.entries(deathsByMon).sort((a, b) => Number(b[1]) - Number(a[1]))[0];
    const topKillerText = topKillerEntry ? `${topKillerEntry[0]} (${topKillerEntry[1]}x)` : "nenhuma criatura... ainda";
    const deathsMap = f.deaths_by_map ? Object.entries(f.deaths_by_map).map(([m, c]) => `${m}: ${c}`).join(", ") : "nenhuma morte por mapa";
    const bossLoss = f.last_boss_loss || "nenhum chefe... por enquanto";
    const partyLine = currentPlayer.partyId
     ? "Ah, e vejo que trouxe companhia em grupo..."
     : "Sozinho, sem grupo algum? Os solitários fazem os pactos mais desesperados...";
    const templates = [
     `Eu sei mais sobre você do que imagina, "${currentPlayer.name}"... Seu herói favorito é ${mostUsed}, enquanto ${leastUsed} junta poeira. Já caiu ${deathsTotal} vezes — e seu algoz predileto foi ${topKillerText}. ${partyLine}`,
     `Espelhos nunca mentem, "${currentPlayer.name}". ${deathsTotal} derrotas gravadas em sua alma (${deathsMap}), com destaque para aquele revés humilhante contra ${bossLoss}. Curioso como esqueceu ${leastUsed} e só confia em ${mostUsed}...`,
     `Tic-tac, "${currentPlayer.name}"... Conte as areias da ampulheta: ${topKillerText} já conhece o gosto do seu sangue melhor que você mesmo! ${partyLine}`,
     `Você joga como quem acha que o destino é seu, "${currentPlayer.name}". Entre ${mostUsed} no topo e ${leastUsed} abandonado, vejo ${deathsTotal} tombos registrados e ${bossLoss} sorrindo da última vez que você caiu.`
    ];
    const text = templates[Math.floor(Math.random() * templates.length)];
    socket.emit("gaunter_meta_result", { text });
   } catch (err) {
    console.error("[Gaunter Meta] Erro:", err.message);
   }
  });

// FILE: src/network/socketHandlers.js (L3618-L3653)
  socket.on("gaunter_riddle_get", () => {
   if (!currentPlayer) return;
   const today = getBrtResetKey();
   const f = currentPlayer.flags || {};
   if (f.gaunter_riddle_blocked_date === today) {
    return socket.emit("gaunter_riddle_data", {
     blocked: true,
     message: "Você errou meu enigma hoje. Volte apenas após a meia-noite e um minuto (00:01 BRT)... se ainda tiver coragem."
    });
   }
   const riddles = gameData.getSetting("gaunter_riddles_json", []);
   if (!Array.isArray(riddles) || riddles.length === 0) {
    return socket.emit("gaunter_riddle_data", { blocked: true, message: "Nenhum enigma configurado no momento." });
   }
   if (f.gaunter_riddle_date !== today) {
    f.gaunter_riddle_date = today;
    f.gaunter_riddle_answered = [];
   }
   let answered = Array.isArray(f.gaunter_riddle_answered) ? f.gaunter_riddle_answered : [];
   let available = riddles.map((_, i) => i).filter((i) => !answered.includes(i));
   if (available.length === 0) {
    answered = [];
    f.gaunter_riddle_answered = [];
    available = riddles.map((_, i) => i);
   }
   const idx = available[Math.floor(Math.random() * available.length)];
   currentPlayer._currentRiddleIdx = idx;
   const r = riddles[idx];
   socket.emit("gaunter_riddle_data", {
    blocked: false,
    index: idx,
    total: riddles.length,
    question: r.q,
    options: r.opts
   });
  });

// FILE: src/network/socketHandlers.js (L3655-L3702)
  socket.on("gaunter_riddle_answer", async ({ optionIndex } = {}) => {
   if (!currentPlayer) return;
   return withPlayerLock(currentPlayer.id, async () => {
    const today = getBrtResetKey();
    const f = currentPlayer.flags || {};
    if (f.gaunter_riddle_blocked_date === today) {
     return socket.emit("gaunter_riddle_answer_result", { ok: false, blocked: true, message: "Bloqueado até 00:01 BRT." });
    }
    const riddles = gameData.getSetting("gaunter_riddles_json", []);
    const idx = Number.isInteger(currentPlayer._currentRiddleIdx)
     ? currentPlayer._currentRiddleIdx
     : Math.min(riddles.length - 1, Math.max(0, Number(f.gaunter_riddle_idx || 0)));
    const r = riddles[idx];
    if (!r) return;
    if (Number(optionIndex) === Number(r.ans)) {
     const gaunterItems = Array.from(gameData.items.values()).filter((it) => String(it.id).startsWith("item_do_gaunter_"));
     const prize = gaunterItems.length > 0 ? gaunterItems[Math.floor(Math.random() * gaunterItems.length)] : null;
     if (prize) {
      await PersistenceManager.addItemToInventory(currentPlayer.id, prize.id, 1);
      currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
      socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
     }
     const answered = Array.isArray(f.gaunter_riddle_answered) ? f.gaunter_riddle_answered : [];
     if (!answered.includes(idx)) answered.push(idx);
     currentPlayer.flags.gaunter_riddle_date = today;
     currentPlayer.flags.gaunter_riddle_answered = answered;
     currentPlayer._currentRiddleIdx = null;
     currentPlayer.markDirty?.("flags");
     await db.execute({ sql: "UPDATE characters SET flags = ? WHERE id = ?", args: [JSON.stringify(currentPlayer.flags), currentPlayer.id] });
     socket.emit("gaunter_riddle_answer_result", {
      ok: true,
      prizeName: prize?.name || "Relíquia do Espelho",
      message: `Resposta exata! Receba "${prize?.name || "Relíquia"}" — um presente com um pequeno... preço ao usar. Pronto para o próximo enigma?`
     });
    } else {
     currentPlayer.flags.gaunter_riddle_blocked_date = today;
     currentPlayer._currentRiddleIdx = null;
     currentPlayer.markDirty?.("flags");
     await db.execute({ sql: "UPDATE characters SET flags = ? WHERE id = ?", args: [JSON.stringify(currentPlayer.flags), currentPlayer.id] });
     socket.emit("gaunter_riddle_answer_result", {
      ok: false,
      blocked: true,
      message: "Errado! O tempo acabou para você hoje. Volte apenas após 00:01 BRT."
     });
    }
   });
  });

// FILE: src/network/socketHandlers.js (L3705-L3708)
  socket.on("gaunter_quest_status", () => {
   if (!currentPlayer) return;
   socket.emit("gaunter_quest_status_result", { quest: currentPlayer.flags?.gaunter_quest || null });
  });

// FILE: src/network/socketHandlers.js (L3710-L3876)
  socket.on("gaunter_request_quest", async () => {
   if (!currentPlayer) return;
   return withPlayerLock(currentPlayer.id, async () => {
    currentPlayer.flags = currentPlayer.flags || {};
    if (currentPlayer.flags.gaunter_quest) {
     return socket.emit("gaunter_quest_result", { ok: true, quest: currentPlayer.flags.gaunter_quest });
    }
    const unlockedSet = new Set(["encruzilhadadopomar", ...(Array.isArray(currentPlayer.flags.unlocked_maps) ? currentPlayer.flags.unlocked_maps : [])]);
    unlockedSet.delete("pomarbranco");
    unlockedSet.delete("drakkar");
    const unlockedMaps = Array.from(unlockedSet).filter((mid) => gameEngine.mapManager.getMap(mid));
    if (unlockedMaps.length === 0) unlockedMaps.push("encruzilhadadopomar");
    const commons = [];
    const bosses = [];
    const seenCommon = new Set();
    const seenBoss = new Set();
    for (const mon of gameEngine.monsters.values()) {
     if (!unlockedSet.has(mon.mapId)) continue;
     const mId = String(mon.template?.id || mon.code || "");
     if (!mId) continue;
     const isBoss = Boolean(mon.isBoss || mon.template?.is_boss);
     if (isBoss) {
      if (!seenBoss.has(`${mon.mapId}:${mId}`)) {
      seenBoss.add(`${mon.mapId}:${mId}`);
      bosses.push({ mapId: mon.mapId, id: mId, name: mon.template?.name || mId, level: Number(mon.level || 5) });
      }
     } else if (mon.behavior !== "fauna" && mon.behavior !== "passive") {
      if (!seenCommon.has(`${mon.mapId}:${mId}`)) {
      seenCommon.add(`${mon.mapId}:${mId}`);
      commons.push({ mapId: mon.mapId, id: mId, name: mon.template?.name || mId, level: Number(mon.level || 2) });
      }
     }
    }
    const roll = Math.random();
    let newQuest = null;
    if (roll >= 0.35 && roll < 0.65 && bosses.length > 0) {
     const boss = bosses[Math.floor(Math.random() * bosses.length)];
     const lootRes = await db.execute({
      sql: "SELECT item_id FROM loot_tables WHERE monster_id = ? AND item_id != 'item_gold'",
      args: [boss.id]
     }).catch(() => ({ rows: [] }));
     const validDrops = (lootRes.rows || []).map((r) => gameData.items.get(String(r.item_id))).filter(Boolean);
     if (validDrops.length > 0) {
      const drop = validDrops[Math.floor(Math.random() * validDrops.length)];
      const mInfo = gameEngine.mapManager.getMap(boss.mapId);
      const rewardGold = Math.round(180 + boss.level * 22);
      const rewardExp = Math.max(250, Math.round((300 + boss.level * 120) / 10) * 10);
      newQuest = {
      id: `gdq_${Date.now()}`,
      kind: "boss_drop",
      title: `Troféu de O'Dimm: ${drop.name}`,
      description: `Derrote ${boss.name} em ${mInfo?.name || boss.mapId} e entregue 1x ${drop.name} ao Gaunter O'Dimm.`,
      mapId: boss.mapId,
      mapName: mInfo?.name || boss.mapId,
      monsterId: boss.id,
      monsterName: boss.name,
      itemId: drop.id,
      itemName: drop.name,
      targetCount: 1,
      progress: 0,
      completed: false,
      rewardGold,
      rewardExp,
      createdAt: Date.now()
      };
     }
    }
    if (!newQuest && roll >= 0.65) {
     const pickedMapId = unlockedMaps[Math.floor(Math.random() * unlockedMaps.length)];
     const mInfo = gameEngine.mapManager.getMap(pickedMapId);
     const mapName = mInfo?.name || pickedMapId;
     const mapLvl = Math.max(1, Number(currentPlayer.level || 1));
     const pacts = [
      {
      kind: "no_death",
      title: "Pacto de O'Dimm: Sem Morrer",
      description: `Abata 10 inimigos em ${mapName} sem morrer nenhuma vez. Morrer zera o progresso!`,
      targetCount: 10,
      mult: 1.25
      },
      {
      kind: "no_heal",
      title: "Pacto de O'Dimm: Sem Se Curar",
      description: `Abata 8 inimigos em ${mapName} sem usar poções ou skills de cura. Curar-se zera o progresso!`,
      targetCount: 8,
      mult: 1.35
      },
      {
      kind: "no_switch",
      title: "Pacto de O'Dimm: Rosto Único",
      description: `Abata 12 inimigos em ${mapName} sem trocar de herói. Trocar de personagem zera o progresso!`,
      targetCount: 12,
      mult: 1.20
      },
      {
      kind: "escort_sheep",
      title: "Pacto de O'Dimm: A Ovelha Amaldiçoada",
      description: `Vá até ${mapName} fora da Zona Segura e proteja a Ovelha Amaldiçoada por 60 segundos!`,
      targetCount: 60,
      mult: 1.45
      }
     ];
     const pact = pacts[Math.floor(Math.random() * pacts.length)];
     newQuest = {
      id: `gdq_${Date.now()}`,
      kind: pact.kind,
      title: pact.title,
      description: pact.description,
      mapId: pickedMapId,
      mapName,
      monsterId: null,
      monsterName: null,
      itemId: null,
      itemName: null,
      targetCount: pact.targetCount,
      progress: 0,
      completed: false,
      rewardGold: Math.round((160 + mapLvl * 18) * pact.mult),
      rewardExp: Math.max(200, Math.round(((220 + mapLvl * 95) * pact.mult) / 10) * 10),
      createdAt: Date.now()
     };
    }
    if (!newQuest) {
     const target = commons.length
      ? commons[Math.floor(Math.random() * commons.length)]
      : { mapId: "encruzilhadadopomar", id: "lobo", name: "Lobo", level: 2 };
     const counts = [10, 20, 50];
     const targetCount = counts[Math.floor(Math.random() * counts.length)];
     const countMult = targetCount === 50 ? 2.4 : targetCount === 20 ? 1.45 : 1.0;
     const mInfo = gameEngine.mapManager.getMap(target.mapId);
     newQuest = {
      id: `gdq_${Date.now()}`,
      kind: "hunt",
      title: `Caçada de O'Dimm: ${targetCount}x ${target.name}`,
      description: `Abata ${targetCount}x ${target.name} em ${mInfo?.name || target.mapId} e retorne ao Gaunter O'Dimm.`,
      mapId: target.mapId,
      mapName: mInfo?.name || target.mapId,
      monsterId: target.id,
      monsterName: target.name,
      itemId: null,
      itemName: null,
      targetCount,
      progress: 0,
      completed: false,
      rewardGold: Math.round((110 + target.level * 14) * countMult),
      rewardExp: Math.max(150, Math.round(((160 + target.level * 70) * countMult) / 10) * 10),
      createdAt: Date.now()
     };
    }
    currentPlayer.flags.gaunter_quest = newQuest;
    gameEngine.persistGaunterQuest(currentPlayer);
    socket.emit("gaunter_quest_result", { ok: true, quest: newQuest });
    socket.emit("system_event", { category: "quest", text: `🎲 Nova missão de O'Dimm aceita: ${newQuest.title}!` });
   });
  });

// FILE: src/network/socketHandlers.js (L3878-L3893)
  socket.on("gaunter_abandon_quest", async () => {
   if (!currentPlayer) return;
   return withPlayerLock(currentPlayer.id, async () => {
    if (currentPlayer.flags?.gaunter_quest) {
     delete currentPlayer.flags.gaunter_quest;
     gameEngine.persistGaunterQuest(currentPlayer);
    }
    const sheep = gameEngine.escortSheep.get(currentPlayer.id);
    if (sheep) {
     gameEngine.escortSheep.delete(currentPlayer.id);
     io.to(sheep.mapId).emit("escort_sheep_removed", { ownerId: currentPlayer.id, success: false });
    }
    socket.emit("gaunter_quest_result", { ok: true, quest: null });
    socket.emit("system_event", { category: "system", text: "Você abandonou o pacto atual do Gaunter O'Dimm." });
   });
  });

// FILE: src/network/socketHandlers.js (L3895-L3962)
  socket.on("gaunter_turn_in", async () => {
   if (!currentPlayer) return;
   return withPlayerLock(currentPlayer.id, async () => {
    const gq = currentPlayer.flags?.gaunter_quest;
    if (!gq) {
     return socket.emit("gaunter_quest_result", { ok: false, quest: null, message: "Você não possui missão ativa do Gaunter." });
    }
    if (gq.kind === "boss_drop") {
     const invItem = (currentPlayer.inventory || []).find((i) => i.item_id === gq.itemId && Number(i.quantity || 0) >= 1);
     if (!invItem) {
      socket.emit("system_event", { category: "system", text: `Você precisa de 1x ${gq.itemName} no inventário para concluir este pacto.` });
      return socket.emit("gaunter_quest_result", { ok: false, quest: gq });
     }
     await db.execute("BEGIN");
     try {
      const res = invItem.quantity > 1
      ? await db.execute({ sql: "UPDATE inventory SET quantity = quantity - 1 WHERE id = ? AND quantity >= 1", args: [invItem.id] })
      : await db.execute({ sql: "DELETE FROM inventory WHERE id = ? AND quantity >= 1", args: [invItem.id] });
      if (Number(res.rowsAffected || 0) !== 1) {
      await db.execute("ROLLBACK");
      return socket.emit("gaunter_quest_result", { ok: false, quest: gq });
      }
      await db.execute("COMMIT");
     } catch (e) {
      await db.execute("ROLLBACK").catch(() => {});
      throw e;
     }
    } else if (!gq.completed && Number(gq.progress || 0) < Number(gq.targetCount || 1)) {
     socket.emit("system_event", { category: "system", text: `Pacto ainda incompleto (${gq.progress}/${gq.targetCount}).` });
     return socket.emit("gaunter_quest_result", { ok: false, quest: gq });
    }
    const rewardGold = Number(gq.rewardGold || 150);
    const rewardExp = Number(gq.rewardExp || 200);
    currentPlayer.gold = Number(currentPlayer.gold || 0) + rewardGold;
    if (rewardExp > 0) currentPlayer.addExp(rewardExp);
    delete currentPlayer.flags.gaunter_quest;
    let bonusText = "";
    if (Math.random() < 0.15) {
     const gaunterPool = Array.from(gameData.items.values()).filter((it) => {
      const id = String(it.id || "");
      return id.startsWith("item_do_gaunter_") || id === "item_fragmento_elfico";
     });
     if (gaunterPool.length > 0) {
      const picked = gaunterPool[Math.floor(Math.random() * gaunterPool.length)];
      await PersistenceManager.addItemToInventory(currentPlayer.id, picked.id, 1);
      bonusText = ` + ${picked.icon || "⏳"} 1x ${picked.name}`;
     }
    }
    await db.execute({
     sql: "UPDATE characters SET gold = ?, experience = ?, level = ?, max_hp = ?, max_energy = ?, flags = ? WHERE id = ?",
     args: [currentPlayer.gold, currentPlayer.exp || 0, currentPlayer.level || 1, currentPlayer.maxHp, currentPlayer.maxEnergy, JSON.stringify(currentPlayer.flags), currentPlayer.id]
    });
    currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
    socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
    socket.emit("self_stats", currentPlayer.toSelfStats());
    socket.emit("gaunter_quest_result", { ok: true, quest: null });
    socket.emit("system_event", {
     category: "loot",
     text: `⏳ Pacto de O'Dimm entregue! Recompensa: 🪙 ${rewardGold} Coroas + ${rewardExp} EXP${bonusText}`
    });
   });
  });

// FILE: src/network/socketHandlers.js (L3964-L3991)
  socket.on("gaunter_wish_status", async () => {
   if (!currentPlayer) {
    return socket.emit("gaunter_wish_status_result", { usedToday: false, activePact: null });
   }
   try {
    const today = getBrtResetKey();
    let usedToday = Boolean(currentPlayer.flags?.gaunter_wish_date === today);
    if (!usedToday && currentPlayer.userId) {
     const rs = await db.execute({ sql: "SELECT flags FROM characters WHERE user_id = ?", args: [currentPlayer.userId] });
     usedToday = (rs.rows || []).some((row) => {
      try { return JSON.parse(row.flags || "{}").gaunter_wish_date === today; } catch { return false; }
     });
    }
    const nowW = Date.now();
    let activePact = null;
    if (currentPlayer._gaunterNoHealUntil && nowW < currentPlayer._gaunterNoHealUntil) {
     activePact = `Sem cura (${Math.ceil((currentPlayer._gaunterNoHealUntil - nowW) / 1000)}s restantes)`;
    } else if (currentPlayer._gaunterFakeRichUntil && nowW < currentPlayer._gaunterFakeRichUntil) {
     activePact = `Ilusão de Riqueza (${Math.ceil((currentPlayer._gaunterFakeRichUntil - nowW) / 1000)}s restantes)`;
    } else if (currentPlayer._gaunterImmortalUntil && nowW < currentPlayer._gaunterImmortalUntil) {
     activePact = `Forma Espectral (${Math.ceil((currentPlayer._gaunterImmortalUntil - nowW) / 1000)}s restantes)`;
    }
    socket.emit("gaunter_wish_status_result", { usedToday, activePact });
   } catch (err) {
    console.error("[Gaunter] Erro em gaunter_wish_status:", err.message);
    socket.emit("gaunter_wish_status_result", { usedToday: false, activePact: null });
   }
  });

// FILE: src/network/socketHandlers.js (L3993-L4060)
  socket.on("gaunter_wish_choose", async ({ wish } = {}) => {
   if (!currentPlayer) return;
   return withPlayerLock(currentPlayer.id, async () => {
    const today = getBrtResetKey();
    const rs = await db.execute({ sql: "SELECT flags FROM characters WHERE user_id = ?", args: [currentPlayer.userId] });
    const usedToday = (rs.rows || []).some((row) => {
     try { return JSON.parse(row.flags || "{}").gaunter_wish_date === today; } catch { return false; }
    });
    if (usedToday) {
     return socket.emit("gaunter_wish_result", {
      ok: false,
      text: "Apenas um pacto por dia nesta conta, mortal. Volte após 00:01 BRT se quiser assinar outra página do meu livro."
     });
    }
    currentPlayer.flags = currentPlayer.flags || {};
    currentPlayer.flags.gaunter_wish_date = today;
    currentPlayer.markDirty?.("flags");
    await db.execute({ sql: "UPDATE characters SET flags = ? WHERE id = ?", args: [JSON.stringify(currentPlayer.flags), currentPlayer.id] });
    let text = "Desejo realizado...";
    if (wish === "power") {
     currentPlayer.hp = 1;
     currentPlayer._gaunterNoHealUntil = Date.now() + 5 * 60 * 1000;
     socket.emit("self_stats", currentPlayer.toSelfStats());
     text = "Desejo realizado... Poder absoluto exige...";
    } else if (wish === "money") {
     const expiresAt = Date.now() + 3 * 60 * 1000;
     currentPlayer._gaunterFakeRichUntil = expiresAt;
     socket.emit("self_stats", currentPlayer.toSelfStats());
     setTimeout(() => {
      if (currentPlayer && currentPlayer.socketId) {
      currentPlayer._gaunterFakeRichUntil = 0;
      gameEngine.io?.to(currentPlayer.socketId).emit("self_stats", currentPlayer.toSelfStats());
      gameEngine.io?.to(currentPlayer.socketId).emit("system_event", { category: "system", text: "🪞 A ilusão de 99.999.999 Coroas de Gaunter O'Dimm se desfez..." });
      }
     }, 3 * 60 * 1000);
     text = "Desejo realizado... Olhe sua bolsa trans...";
    } else if (wish === "immortal") {
     currentPlayer.transformedSprite = "aparicao";
     currentPlayer._gaunterImmortalUntil = Date.now() + 3 * 60 * 1000;
     setTimeout(() => {
      if (currentPlayer && currentPlayer.socketId) {
      currentPlayer.transformedSprite = null;
      currentPlayer._gaunterImmortalUntil = 0;
      gameEngine.io?.to(currentPlayer.socketId).emit("system_event", { category: "system", text: "🪞 A forma espectral de Aparição se dissipou." });
      }
     }, 3 * 60 * 1000);
     text = "Desejo realizado... A imortalidade dos e...";
    } else if (wish === "level") {
     currentPlayer.level = Number(currentPlayer.level || 1) + 1;
     currentPlayer.exp = 0;
     currentPlayer.flags = currentPlayer.flags || {};
     currentPlayer.flags.max_unlocked_level = Math.max(Number(currentPlayer.flags.max_unlocked_level || 1), currentPlayer.level);
     currentPlayer.recalculateStats?.();
     currentPlayer.hp = currentPlayer.maxHp;
     currentPlayer.markDirty?.("level");
     currentPlayer.markDirty?.("flags");
     await db.execute({
      sql: "UPDATE characters SET level = ?, experience = 0, flags = ? WHERE id = ?",
      args: [currentPlayer.level, JSON.stringify(currentPlayer.flags), currentPlayer.id]
     });
     socket.emit("self_stats", currentPlayer.toSelfStats());
     text = `Desejo realizado... Você subiu para o Nível ${currentPlayer.level}! Sua barra de EXP foi zerada e o pacto diário foi selado (nenhum outro herói da conta foi penalizado).`;
    }
    socket.emit("gaunter_wish_result", { ok: true, wish, text });
   });
  });

// FILE: src/network/socketHandlers.js (L4062-L4069)
  socket.on("gaunter_cards_list", () => {
   if (!currentPlayer) return;
   const cards = (currentPlayer.inventory || []).filter((it) => {
    const nm = String(it.name || "");
    return (nm.startsWith("Carta de Gwent_") || nm.startsWith("Carta de Gwent")) && Number(it.quantity || 0) >= 100;
   });
   socket.emit("gaunter_cards_data", { cards });
  });

// FILE: src/network/socketHandlers.js (L4071-L4091)
  socket.on("gaunter_cards_trade", async ({ inventoryId } = {}) => {
   if (!currentPlayer || !inventoryId) return;
   return withPlayerLock(currentPlayer.id, async () => {
    const row = (currentPlayer.inventory || []).find((i) => i.id === inventoryId);
    if (!row || Number(row.quantity || 0) < 100) {
     return socket.emit("gaunter_cards_trade_result", { ok: false, text: "São necessárias pelo menos 100 cartas para selar este pacto." });
    }
    await db.execute({ sql: "UPDATE inventory SET quantity = quantity - 50 WHERE id = ?", args: [row.id] });
    currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
    const heroHint = String(row.item_id || row.name).replace(/^gwent_/, "").replace(/^Carta de Gwent[_ ]*(da|de|do)?\s*/i, "").trim().toLowerCase();
    currentPlayer.flags = currentPlayer.flags || {};
    currentPlayer.flags.unlocked_gwent_heroes = currentPlayer.flags.unlocked_gwent_heroes || [];
    if (!currentPlayer.flags.unlocked_gwent_heroes.includes(heroHint)) {
     currentPlayer.flags.unlocked_gwent_heroes.push(heroHint);
    }
    await db.execute({ sql: "UPDATE characters SET flags = ? WHERE id = ?", args: [JSON.stringify(currentPlayer.flags), currentPlayer.id] });
    socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
    socket.emit("gaunter_cards_trade_result", { ok: true, text: `🃏 Pacto selado! Tomei 50 cópias e o herói "${heroHint}" agora responde ao seu chamado!` });
   });
  });

// FILE: src/network/socketHandlers.js (L4094-L4117)
  socket.on("barao_duel_preview", () => {
   if (!currentPlayer || currentPlayer.isDead) return;
   const FEMALE_HEROES = new Set(["ciri", "yennefer", "triss", "keira", "filippa", "fringilla", "cerys", "syanna", "shani", "priscilla"]);
   if (FEMALE_HEROES.has(String(currentPlayer.heroId || "").toLowerCase())) {
    return socket.emit("barao_duel_preview_result", {
     ok: false,
     text: "Escute aqui, moça: eu posso ser um bêbado e um bruto, mas tenho uma regra que nunca quebro — não bato em mulher!"
    });
   }
   const today = getBrtResetKey();
   if (currentPlayer.flags?.barao_duel_date === today) {
    return socket.emit("barao_duel_preview_result", {
     ok: false,
     text: "Já nos enfrentamos hoje com este herói! Volte amanhã após 00:01 BRT para outra aposta."
    });
   }
   const bet = 10 + Math.floor(Math.random() * 991);
   currentPlayer._pendingBaraoBet = bet;
   socket.emit("barao_duel_preview_result", {
    ok: true,
    bet,
    text: `Ha! Quer testar os punhos contra o Barão? A aposta sorteada de hoje é de 🪙 ${bet} Coroas! Se me derrubar, leva +${bet}g; se cair, não perde suas moedas mas encerra sua chance do dia. Aceita o desafio?`
   });
  });

// FILE: src/network/socketHandlers.js (L4119-L4175)
  socket.on("barao_duel_start", async () => {
   if (!currentPlayer || currentPlayer.isDead) return;
   const FEMALE_HEROES = new Set(["ciri", "yennefer", "triss", "keira", "filippa", "fringilla", "cerys", "syanna", "shani", "priscilla"]);
   if (FEMALE_HEROES.has(String(currentPlayer.heroId || "").toLowerCase())) {
    return socket.emit("barao_duel_result", {
     ok: false,
     text: "Escute aqui, moça: eu posso ser um bêbado e um bruto, mas tenho uma regra que nunca quebro — não bato em mulher!"
    });
   }
   const today = getBrtResetKey();
   const f = currentPlayer.flags || {};
   if (f.barao_duel_date === today) {
    return socket.emit("barao_duel_result", {
     ok: false,
     text: "Já nos enfrentamos hoje com este herói! Volte amanhã após 00:01 BRT para outra aposta."
    });
   }
   const bet = Number(currentPlayer._pendingBaraoBet || (10 + Math.floor(Math.random() * 991)));
   currentPlayer._pendingBaraoBet = 0;
   const lvl = Math.max(1, Number(currentPlayer.level || 1));
   const { Monster } = await import("../game/Monster.js");
   const duelMonId = `barao_duel_${currentPlayer.id}`;
   const tpl = {
    id: "barao_duel",
    code: "barao_duel",
    name: `Barão Sanguinário (Nv.${lvl})`,
    level: lvl,
    max_hp: Math.round(currentPlayer.maxHp * 1.15),
    attack_power: Math.max(18, Math.round((currentPlayer.atk || 25) * 0.95)),
    defense: Math.max(8, Math.round((currentPlayer.def || 10) * 0.85)),
    move_speed: 80,
    aggro_radius: 260,
    attack_range: 55,
    attack_cooldown_ms: 1400,
    exp_reward: 0,
    sprite_key: "baraosangrento",
    behavior: "aggressive",
    scale: 0.3046
   };
   const mon = new Monster(duelMonId, "barao_duel", currentPlayer.x + 64, currentPlayer.y, currentPlayer.mapId, tpl, gameEngine.mapManager);
   mon.ownerPlayerId = currentPlayer.id;
   mon.targetPlayerId = currentPlayer.id;
   mon.state = "CHASE";
   gameEngine.monsters.set(duelMonId, mon);
   currentPlayer._inBaraoDuel = true;
   currentPlayer._baraoBet = bet;
   currentPlayer._baraoCheated = false;
   currentPlayer.flags.barao_duel_date = today;
   currentPlayer.markDirty?.("flags");
   socket.emit("barao_duel_result", {
    ok: true,
    bet,
    text: `Ha! Aceito seu desafio valendo ${bet} Coroas! Só ataque básico e aço limpo — se usar magia ou skills de bruxo, não pago um centavo!`
   });
  });

// FILE: src/network/socketHandlers.js (L4177-L4206)
  socket.on("barao_world_boss_check", async () => {
   if (!currentPlayer) return;
   try {
    const wbRes = await db.execute("SELECT * FROM world_bosses WHERE enabled = 1 LIMIT 1");
    if (wbRes.rows.length === 0) {
     return socket.emit("barao_world_boss_result", {
      ok: false,
      text: "Meus batedores não avistaram nenhum World Boss ativo neste horário em Kaer Morhen. Volte quando a corneta soar!"
     });
    }
    const wb = wbRes.rows[0];
    const qId = "q_barao_world_boss";
    await db.execute({
     sql: `INSERT OR IGNORE INTO game_quests (id, category, title, level_req, min_level, max_level, description, lore, target_type, target_id, target_monster_code, target_count, reward_gold, reward_exp, reward_item_id, reward_item_count, map_id, npc_id, status)
      VALUES (?, 'cacadas', 'Cerco ao World Boss', 'Nv. 1+', 1, 99, 'Enfrente o World Boss em Kaer Morhen e retorne ao Barão Sanguinário.', 'Um terror ancestral surgiu em Kaer Morhen.', 'kill_monster', ?, ?, 1, 5000, 10000, '', 1, 'kaermorhen', 'baraosangrento', 'active')`,
     args: [qId, wb.monster_id, wb.monster_id]
    });
    await db.execute({
     sql: "INSERT OR REPLACE INTO character_quests (id, character_id, quest_id, status, progress, target_count, updated_at) VALUES (?, ?, ?, 'active', 0, 1, CURRENT_TIMESTAMP)",
     args: [`cq_${currentPlayer.id}_${qId}`, currentPlayer.id, qId]
    });
    socket.emit("quest_accepted", { questId: qId, targetCount: 1, status: "active", progress: 0, title: "Cerco ao World Boss", description: "Enfrente o World Boss em Kaer Morhen e retorne ao Barão Sanguinário." });
    socket.emit("barao_world_boss_result", {
     ok: true,
     text: "O World Boss está ativo em Kaer Morhen! ..."
    });
   } catch (err) {
    console.error("[Barao WB] Erro:", err.message);
   }
  });

// FILE: src/network/socketHandlers.js (L4221-L4240)
  socket.on("npc_support_heal", ({ npcId } = {}) => {
   if (!currentPlayer || currentPlayer.isDead) return;
   if (currentPlayer._gaunterNoHealUntil && Date.now() < currentPlayer._gaunterNoHealUntil) {
    return socket.emit("npc_support_heal_result", { ok: false, text: "Uma maldição do Espelho impede qualquer cura de fechar suas feridas agora!" });
   }
   currentPlayer.hp = currentPlayer.maxHp;
   currentPlayer.energy = currentPlayer.maxEnergy;
   socket.emit("self_stats", currentPlayer.toSelfStats());
   const id = String(npcId || "").toLowerCase();
   const lines = {
    sarah: "Prontinho! Fiz uma mágica de púero bem quentinha! Você tá novinho em folha, hehehe!",
    johnny: "Tomei emprestado um pouco de brilho do sol do pântano pra você! Agora tá 100% inteiro, amigo!",
    damadolago: "Que as águas cristalinas lavem suas chagas e restaurem tua força vital, bruxo.",
    trololo: "Trololo passa erva boa de Redânia! Hoomano forte de novo! Agora não morre perto dos barcos!"
   };
   socket.emit("npc_support_heal_result", {
    ok: true,
    text: lines[id] || "Sua vitalidade e energia foram 100% restauradas!"
   });
  });

// FILE: src/network/socketHandlers.js (L4242-L4245)
  socket.on("npc_teleport_pomar", async () => {
   if (!currentPlayer || currentPlayer.isDead) return;
   await doFastTravel("pomarbranco", { bypassCombatCheck: true });
  });

// FILE: src/network/socketHandlers.js (L4254-L4271)
  socket.on("crach_train_info", async () => {
   if (!currentPlayer) return;
   const rates = gameData.getSetting("crach_training_rates_json", {
    "2": { gold: 100, exp: 350 },
    "4": { gold: 200, exp: 800 },
    "8": { gold: 400, exp: 1800 },
    "12": { gold: 600, exp: 3000 }
   });
   const charsRes = await db.execute({
    sql: "SELECT hero_id, level FROM characters WHERE user_id = ? AND hero_id != ?",
    args: [currentPlayer.userId, currentPlayer.heroId]
   });
   socket.emit("crach_train_data", {
    rates,
    heroes: charsRes.rows || [],
    activeTraining: currentPlayer.flags?.crach_training || null
   });
  });

// FILE: src/network/socketHandlers.js (L4273-L4304)
  socket.on("crach_train_start", async ({ heroId, hours } = {}) => {
   if (!currentPlayer || !heroId) return;
   const hKey = String(hours || "2");
   const rates = gameData.getSetting("crach_training_rates_json", {
    "2": { gold: 100, exp: 350 },
    "4": { gold: 200, exp: 800 },
    "8": { gold: 400, exp: 1800 },
    "12": { gold: 600, exp: 3000 }
   });
   const cfg = rates[hKey];
   if (!cfg) return socket.emit("crach_train_result", { ok: false, text: "Duração de treino inválida (escolha 2, 4, 8 ou 12 horas)." });
   if (currentPlayer.flags?.crach_training) {
    return socket.emit("crach_train_result", { ok: false, text: "Já tens um guerreiro suando no pátio comigo! Resgate-o antes de enviar outro." });
   }
   if (heroId === currentPlayer.heroId) {
    return socket.emit("crach_train_result", { ok: false, text: "Não dá para treinar o corpo que estás usando agora, rapaz! Troque de herói primeiro." });
   }
   const cost = Number(cfg.gold || 100);
   if (Number(currentPlayer.gold || 0) < cost) {
    return socket.emit("crach_train_result", { ok: false, text: `Faltam coroas no seu bolso! Preciso de ${cost} Coroas para pagar instrutores e hidromel.` });
   }
   currentPlayer.gold -= cost;
   const endsAt = Date.now() + Number(hKey) * 3600 * 1000;
   currentPlayer.flags = currentPlayer.flags || {};
   currentPlayer.flags.crach_training = { heroId, hours: Number(hKey), exp: Number(cfg.exp || 300), endsAt };
   await db.execute({
    sql: "UPDATE characters SET gold = ?, flags = ? WHERE id = ?",
    args: [currentPlayer.gold, JSON.stringify(currentPlayer.flags), currentPlayer.id]
   });
   socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
   socket.emit("crach_train_result", { ok: true, text: `Feito! ${heroId} já está treinando duro por ${hKey} horas. Volte para resgatá-lo quando terminar!` });
  });

// FILE: src/network/socketHandlers.js (L4306-L4328)
  socket.on("crach_train_claim", async () => {
   if (!currentPlayer) return;
   const tr = currentPlayer.flags?.crach_training;
   if (!tr) {
    return socket.emit("crach_claim_result", { ok: false, text: "Você não tem nenhum herói treinando comigo agora, rapaz!" });
   }
   const remMs = Number(tr.endsAt || 0) - Date.now();
   if (remMs > 0) {
    const mins = Math.ceil(remMs / 60000);
    return socket.emit("crach_claim_result", { ok: false, text: `Tenha paciência, guerreiro! ${tr.heroId} ainda está no treino — faltam cerca de ${mins} minuto(s).` });
   }
   const expGain = Math.max(50, Number(tr.exp || 300));
   await db.execute({
    sql: "UPDATE characters SET experience = experience + ? WHERE user_id = ? AND hero_id = ?",
    args: [expGain, currentPlayer.userId, tr.heroId]
   });
   delete currentPlayer.flags.crach_training;
   await db.execute({
    sql: "UPDATE characters SET flags = ? WHERE id = ?",
    args: [JSON.stringify(currentPlayer.flags), currentPlayer.id]
   });
   socket.emit("crach_claim_result", { ok: true, text: `Haha! ${tr.heroId} voltou mais forte que um urso de Ard Skellig e ganhou +${expGain} EXP!` });
  });

// FILE: src/network/socketHandlers.js (L4330-L4376)
  socket.on("crach_drakkar_enter", async ({ vsBots = false, roomId = null } = {}) => {
   if (!currentPlayer) return;
   const partyMembers = [];
   if (currentPlayer.partyId && gameEngine.parties.has(currentPlayer.partyId)) {
    const party = gameEngine.parties.get(currentPlayer.partyId);
    if (party.members.size > 3) {
     return socket.emit("crach_drakkar_result", { ok: false, text: "A Arena 3v3 aceita no máximo grupos de até 3 jogadores!" });
    }
    for (const mid of party.members) {
     for (const p of gameEngine.players.values()) {
      if (p.id === mid && p.id !== currentPlayer.id) partyMembers.push(p);
     }
    }
   }
   const res = gameEngine.arenaManager.createOrJoinRoom(currentPlayer, { roomId, vsBots: Boolean(vsBots), partyMembers });
   socket.emit("crach_drakkar_result", res);
   if (res.ok) {
    await doFastTravel("drakkar", { bypassCombatCheck: true });
    const drakkarMap = gameEngine.mapManager.getMap("drakkar");
    if (drakkarMap) {
     for (const ally of partyMembers) {
      if (!ally || !ally.socketId || ally.arenaRoomId !== res.roomId) continue;
      const allySock = io.sockets.sockets.get(ally.socketId);
      if (!allySock) continue;
      const prevMap = ally.mapId;
      allySock.leave(prevMap);
      io.to(prevMap).emit("player_left", ally.id);
      const aPos = gameEngine.findFreeSpawnPoint("drakkar", drakkarMap.spawnX || 360, drakkarMap.spawnY || 380, ally.id);
      ally.mapId = "drakkar";
      ally.x = aPos.x;
      ally.y = aPos.y;
      ally.hp = ally.maxHp;
      ally.spawnProtectionUntil = Date.now() + 3000;
      gameEngine.resetPlayerAoi(ally.socketId);
      allySock.join("drakkar");
      allySock.emit("map_changed", {
      player: ally.toSnapshot(),
      map: { id: drakkarMap.id, name: drakkarMap.name, version: drakkarMap.version, nativeWidth: drakkarMap.nativeWidth, nativeHeight: drakkarMap.nativeHeight, mapScale: drakkarMap.mapScale, map_scale: drakkarMap.mapScale, requiredSprites: collectRequiredSpritesForMap(drakkarMap), ...drakkarMap.data },
      chests: gameEngine.getMapChests?.("drakkar") || []
      });
     }
    }
    const activeRoom = gameEngine.arenaManager.getRoom(res.roomId);
    if (activeRoom) gameEngine.arenaManager._broadcastRoomState(activeRoom);
   }
  });

// FILE: src/network/socketHandlers.js (L4379-L4381)
  socket.on("arena_list_rooms", () => {
   socket.emit("arena_rooms_data", { rooms: gameEngine.arenaManager?.listOpenRooms() || [] });
  });

// FILE: src/network/socketHandlers.js (L4383-L4387)
  socket.on("arena_choose_card", ({ cardId } = {}) => {
   if (!currentPlayer || !cardId) return;
   const res = gameEngine.arenaManager?.chooseDeckCard(currentPlayer, cardId);
   socket.emit("arena_choose_card_result", res || { ok: false });
  });

// FILE: src/network/socketHandlers.js (L4389-L4397)
  socket.on("arena_attack_bot", ({ botId } = {}) => {
   if (!currentPlayer || !currentPlayer.arenaRoomId || !botId || currentPlayer.isDead) return;
   const dmg = Math.max(15, Math.round(currentPlayer.attack * 1.15));
   const res = gameEngine.arenaManager?.damageBot(currentPlayer.arenaRoomId, botId, dmg, currentPlayer);
   if (res && !res.friendly && currentPlayer._arenaMods?.lifestealPct > 0) {
    currentPlayer.heal(Math.round(res.damageTaken * (currentPlayer._arenaMods.lifestealPct / 100)));
    socket.emit("self_stats", currentPlayer.toSelfStats());
   }
  });

// FILE: src/network/socketHandlers.js (L4399-L4408)
  socket.on("arena_leave", async () => {
   if (!currentPlayer) return;
   gameEngine.arenaManager?.leaveRoom(currentPlayer);
   currentPlayer.hp = currentPlayer.maxHp;
   socket.emit("arena_left", { ok: true });
   socket.emit("self_stats", currentPlayer.toSelfStats());
   if (currentPlayer.mapId === "drakkar") {
    await doFastTravel("pomarbranco", { bypassCombatCheck: true });
   }
  });

// FILE: src/network/socketHandlers.js (L4797-L4805)
  socket.on("world_boss_teleport", async () => {
   if (!currentPlayer || currentPlayer.isDead) return;
   const isAdmin = Boolean(authenticatedUser?.isAdmin || currentPlayer?.isAdmin);
   const wb = gameEngine.activeWorldBoss;
   if (!isAdmin && (!wb || Date.now() >= wb.expiresAt)) {
    return socket.emit("system_event", { category: "boss", text: "🔒 Kaer Morhen está selada! O teleporte só abre durante um evento ativo de World Boss." });
   }
   await doFastTravel(wb?.mapId || "kaermorhen");
  });

// FILE: src/network/socketHandlers.js (L4808-L4826)
  socket.on("gm_command", async (payload = {}) => {
   const isAdmin = Boolean(authenticatedUser?.isAdmin && currentPlayer?.isAdmin);
   const actor = {
    isAdmin,
    userId: authenticatedUser?.userId || null,
    username: authenticatedUser?.username || currentPlayer?.name || "unknown",
    characterId: currentPlayer?.id || null
   };
   const res = await gameEngine.executeGmAction({
    actor,
    command: payload.command,
    params: payload.params || {},
    ip: socket.handshake?.address || "127.0.0.1"
   });
   socket.emit("gm_command_result", res);
   if (res.message || res.error) {
    socket.emit("system_event", { category: "system", text: res.ok ? `⚡ [GM] ${res.message}` : `⛔ [GM] ${res.error}` });
   }
  });

// FILE: src/network/socketHandlers.js (L4829-L4868)
  socket.on("disconnect", () => {
   if (!currentPlayer) {
    gameEngine.removePlayer(socket.id);
    return;
   }
   clearPlayerTimers(currentPlayer);
   if (currentPlayer.arenaRoomId) {
    gameEngine.arenaManager?.leaveRoom(currentPlayer);
   }
   const combatLogSec = Number(gameEngine.combatLogSeconds || 10);
   const inCombat = !currentPlayer.isDead && (
    getCombatLockRemainingSec(currentPlayer) > 0 ||
    (Date.now() - (currentPlayer.lastCombatTime || 0)) < combatLogSec * 1000
   );
   if (inCombat && combatLogSec > 0) {
    const p = currentPlayer;
    const sid = socket.id;
    p.isCombatLogging = true;
    console.log(`[Combat-Log] ${p.name} desconectou em combate; permanecendo no mundo por ${combatLogSec}s.`);
    p.combatLogTimer = registerPlayerTimer(p, async () => {
     p.combatLogTimer = null;
     p.isCombatLogging = false;
     if (gameEngine.players.get(sid) === p) {
      await PersistenceManager.savePlayer(p, { force: true });
      await PersistenceManager.setCharacterOnline(p.id, false);
      gameEngine.removePlayer(sid);
     }
    }, combatLogSec * 1000);
    return;
   }
   const p = currentPlayer;
   PersistenceManager.savePlayer(p, { force: true })
    .then(() => PersistenceManager.setCharacterOnline(p.id, false))
    .catch(() => {});
   gameEngine.removePlayer(socket.id);
  });
```