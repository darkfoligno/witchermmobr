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

// Referência para shutdown gracioso (Fase 2 - Item 2.2)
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

// Fase 1.5 (Item B): Em produção, recusa iniciar se JWT_SECRET ou ADMIN_KEY forem padrão ou < 32 chars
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

// Configuração do Socket.io para baixa latência e baixo uso de RAM em hospedagem gratuita (Item 2.13)
const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  },
  transports: ["websocket"],
  perMessageDeflate: false,
  pingInterval: 25000,
  pingTimeout: 20000,
  maxHttpBufferSize: 1e5 // 100 KB
});

app.use(cors());
app.use(cookieParser());

// Fase 1.6 (Item E.4): Helmet com CSP em modo report-only + endpoint /api/csp-report
const cspViolations = [];
app.use(helmet({
  crossOriginEmbedderPolicy: false,
  contentSecurityPolicy: {
    reportOnly: true,
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'", "https://cdn.jsdelivr.net"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
      imgSrc: ["'self'", "data:", "blob:"],
      connectSrc: ["'self'", "ws:", "wss:"],
      mediaSrc: ["'self'", "blob:", "data:"],
      objectSrc: ["'none'"],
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

// Arquivos Estáticos do Frontend (Phaser 3, Sprites e Assets)
// Imagens de mapas e uploads nunca ficam em cache antigo para refletir retoques ao vivo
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

// Endpoints de mapas sempre sem cache HTTP
app.use("/api/maps", (_req, res, next) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Expires", "0");
  next();
});

// Inicialização das Migrações, Engine Autoritativa e Rede
await runMigrations();
// Fase 2 (Item 2.2): Zera is_online de sessões órfãs após crash/restart anterior
await PersistenceManager.resetAllOnlineFlags();
// Fase 2 (Item 2.5c): Limpeza de retenção (14 dias / máx 5.000 linhas) no boot
await PersistenceManager.pruneSecurityLogs(14, 5000);
// Fase 2 (Item 2.10 & 2.5D): Aviso de storage local vs R2 + reconciliação de media_manifest no boot
logStorageBootStatus();
await reconcileMediaManifest();

const gameEngine = new GameEngine(io);
await gameEngine.init();
registerSocketHandlers(io, gameEngine);
gameEngine.start();

// Rotas de API e Health Check leve para keep-alive (Fase 2 - Item 2.12)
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

// Helper rápido para ler dimensões de cabeçalho PNG sem bibliotecas externas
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

// Manifesto Universal de Sprites (Suporte 3x4, 4x4, Escala e Metadados)
app.get("/api/sprites/manifest", (req, res) => {
  const manifestPath = path.join(rootDir, "public", "sprites_padronizados", "sprites_manifest.json");
  if (fs.existsSync(manifestPath)) {
    return res.sendFile(manifestPath);
  }
  res.json({});
});

// Fase 3 (Item 3.7): Manifesto de Animações VFX — tabela `animations` é a fonte da verdade; disco serve apenas como arquivos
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

// Bootstrap público do jogo (dados necessários para carregar o cliente)
app.get("/api/game/bootstrap", async (req, res) => {
  try {
    const { gameData } = await import("./game/GameData.js");
    const heroes = Array.from(gameData.heroes.values());
    const skills = {};
    for (const h of heroes) {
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

// Quests, Contratos, Eventos e Caçadas do Continente
app.get("/api/quests", async (req, res) => {
  try {
    const { db } = await import("./db/client.js");
    const result = await db.execute("SELECT * FROM game_quests ORDER BY created_at ASC");
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Bestiário Oficial do Continente (Carregado do Banco Turso)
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

// Novidades & Atualizações Oficiais (Patch Notes para Jogadores)
app.get("/api/patch-notes", async (req, res) => {
  try {
    const { db } = await import("./db/client.js");
    const result = await db.execute("SELECT * FROM patch_notes ORDER BY created_at DESC LIMIT 15");
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Mapas Prontos e Jogáveis para Viagem Rápida (Fast Travel) — Fase 3 (3.1): lê monstros do JSON do mapa, sem tabela spawns
app.get("/api/maps/ready", async (req, res) => {
  try {
    const result = await db.execute("SELECT id, name, width, height, ambient_theme, published_data, draft_data, is_default_spawn, map_scale FROM maps");
    const monstersRes = await db.execute("SELECT id, code, name FROM monsters").catch(() => ({ rows: [] }));
    const monsterNameByKey = new Map();
    for (const mon of monstersRes.rows) {
      monsterNameByKey.set(mon.id, mon.name);
      monsterNameByKey.set(mon.code, mon.name);
    }
    const bossesRes = await db.execute("SELECT map_id, monster_id, interval_min FROM world_bosses WHERE enabled = 1").catch(() => ({ rows: [] }));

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
      const mapMonsters = (Array.isArray(pData.spawns) ? pData.spawns : [])
        .filter((s) => s.monsterId)
        .map((s) => monsterNameByKey.get(s.monsterId) || s.monsterId);
      const uniqueMonsters = [...new Set(mapMonsters)];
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
        boss: mapBoss ? { name: monsterNameByKey.get(mapBoss.monster_id) || mapBoss.monster_id, respawn_time: `${mapBoss.interval_min || 60}m` } : null
      });
    }
    res.json(uniqueMaps);
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Endpoint público sem cache para recarga ao vivo de um mapa publicado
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

// Endpoints públicos de NPCs para clientes do jogo (Fase 3 - 3.2: definição de `npcs` + posição do mapa)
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

// Rota e Painel Administrativo estilo RPG Maker
app.use("/api/admin", createAdminRouter(gameEngine));
app.get("/admin", (req, res) => {
  res.sendFile(path.join(rootDir, "public", "admin.html"));
});

// Fase 2 (Item 2.5b/c & 2.7): Flush periódico de security_logs (60s), retenção diária e backup JSON automático (6h)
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

// Fase 2 / 3.5 (Item 2.2 & L): Shutdown gracioso para SIGTERM, SIGINT e uncaughtException (timeout 3s)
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
// No Windows, child.kill('SIGINT') faz TerminateProcess sem disparar handlers JS;
// permite encaminhar SIGINT via IPC (ex.: testes automatizados de reinício real).
if (typeof process.send === "function") {
  process.on("message", (msg) => {
    if (msg === "SIGINT") process.emit("SIGINT");
  });
}

// Inicialização do Servidor HTTP
server.listen(CONFIG.PORT, () => {
  console.log("=================================================");
  console.log(`🐺 THE WITCHER MMO 2D - SERVIDOR ONLINE`);
  console.log(`📡 URL Local          : http://localhost:${CONFIG.PORT}`);
  console.log(`🎮 Capacidade Máxima  : ${CONFIG.MAX_PLAYERS} Jogadores Simultâneos`);
  console.log(`⚙️  Tick Rate          : ${CONFIG.TICK_RATE} Hz (Loop Autoritativo)`);
  console.log(`🛡️  Banco de Dados    : Turso / libSQL`);
  console.log("=================================================");
});
