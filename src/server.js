import fs from "fs";
import crypto from "crypto";
import express from "express";
import http from "http";
import { Server } from "socket.io";
import cors from "cors";
import helmet from "helmet";
import path from "path";
import cookieParser from "cookie-parser";
import { fileURLToPath } from "url";
import { CONFIG } from "./config/config.js";
import { createClient } from "@libsql/client";
import { db, isLocalSqliteMode, runLocalSqliteBackup } from "./db/client.js";
import { runMigrations } from "./db/migrations.js";
import { PersistenceManager } from "./db/persistence.js";
import { gameData } from "./game/GameData.js";
import { GameEngine } from "./game/GameEngine.js";
import { executeGracefulShutdown } from "./game/shutdown.js";
import { setRestartPerformer } from "./game/restartCoordinator.js";
import { loadServerStatus, getServerStatus } from "./game/serverStatus.js";
import { registerSocketHandlers } from "./network/socketHandlers.js";
import { AuthManager } from "./network/auth.js";
import { createAdminRouter } from "./routes/adminRoutes.js";
import { getStorageStatus, logStorageBootStatus, reconcileMediaManifest } from "./storage/mediaStorage.js";
import { runScheduledBackupToDisk } from "../scripts/backup_json.mjs";

// Referência para shutdown gracioso (Fase 2 - Item 2.2)
let shutdownHandler = null;
const SERVER_BUILD_ID = Date.now().toString(36);

process.on("unhandledRejection", (reason) => {
  console.error("[Process] Unhandled Promise Rejection:", reason);
});
process.on("uncaughtException", (err) => {
  console.error("[Process] Uncaught Exception:", err);
  if (err?.code === "EADDRINUSE" || err?.code === "EACCES" || err?.fatal) {
    if (typeof shutdownHandler === "function") {
      shutdownHandler("uncaughtException", 1);
    } else {
      process.exit(1);
    }
  }
});

function validateProductionSecrets() {
  if (process.env.NODE_ENV !== "production") return;
  const jwtSecret = process.env.JWT_SECRET || "";
  const adminKey = process.env.ADMIN_KEY || "";
  if (!jwtSecret || jwtSecret.length < 32) {
    console.warn("[Security] Aviso: JWT_SECRET ausente ou curto em produção (< 32 chars).");
  }
  if (!adminKey || adminKey.length < 32) {
    console.warn("[Security] Aviso: ADMIN_KEY ausente ou curto em produção (< 32 chars).");
  }
}
validateProductionSecrets();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");

const app = express();
app.disable("x-powered-by");
const trustProxyRaw = process.env.TRUST_PROXY;
const trustProxyVal = trustProxyRaw === undefined
  ? 1
  : (trustProxyRaw === "true" ? true : (trustProxyRaw === "false" ? false : Number(trustProxyRaw) || 1));
app.set("trust proxy", trustProxyVal);

const server = http.createServer(app);

const allowedCorsOrigins = new Set([
  "https://www.whitewolfmmo.com",
  "https://whitewolfmmo.com",
  "https://playwitchermmo.squareweb.app",
  ...String(process.env.CORS_ORIGINS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
]);

const isOriginAllowed = (origin, reqHost = "") => {
  if (!origin) return true;
  if (allowedCorsOrigins.has(origin)) return true;
  if (process.env.NODE_ENV !== "production" && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) {
    return true;
  }
  try {
    if (reqHost && new URL(origin).host.toLowerCase() === reqHost) return true;
  } catch {}
  return false;
};

// Configuração do Socket.io compatível com produção (whitewolfmmo.com / squareweb.app) e localhost em dev
const io = new Server(server, {
  cors: {
    origin: (origin, cb) => cb(null, isOriginAllowed(origin)),
    methods: ["GET", "POST"],
    credentials: true
  },
  transports: ["websocket", "polling"],
  allowEIO3: true,
  perMessageDeflate: false,
  pingInterval: 25000,
  pingTimeout: 90000,
  connectionStateRecovery: {
    maxDisconnectionDuration: 120000,
    skipMiddlewares: true
  },
  maxHttpBufferSize: 1e5 // 100 KB
});

app.use((req, res, next) => {
  const reqHost = String(req.get("x-forwarded-host") || req.get("host") || "").toLowerCase();
  return cors({
    origin: (origin, cb) => cb(null, isOriginAllowed(origin, reqHost)),
    credentials: true
  })(req, res, next);
});
app.use(cookieParser());
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  next();
});

// Fase 1.6 (Item E.4): Helmet com CSP em modo report-only + compatibilidade com HTTPS/WSS externos
const cspViolations = [];
app.use(helmet({
  crossOriginEmbedderPolicy: false,
  crossOriginResourcePolicy: false,
  contentSecurityPolicy: {
    reportOnly: true,
    directives: {
      defaultSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'", "https:", "data:", "blob:", "ws:", "wss:"],
      scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'", "https:", "data:", "blob:"],
      scriptSrcAttr: ["'unsafe-inline'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https:", "data:"],
      fontSrc: ["'self'", "https:", "data:"],
      imgSrc: ["'self'", "https:", "data:", "blob:"],
      connectSrc: ["'self'", "https:", "ws:", "wss:"],
      mediaSrc: ["'self'", "https:", "blob:", "data:"],
      workerSrc: ["'self'", "blob:", "data:"],
      objectSrc: ["'none'"],
      upgradeInsecureRequests: null,
      reportUri: ["/api/csp-report"]
    }
  }
}));
app.post("/api/csp-report", express.json({ type: ["application/csp-report", "application/json"], limit: "16kb" }), (req, res) => {
  const report = req.body?.["csp-report"] || req.body;
  if (report && typeof report === "object" && !Array.isArray(report) && cspViolations.length < 200) {
    cspViolations.push({
      ts: new Date().toISOString(),
      violatedDirective: String(report["violated-directive"] || report.effectiveDirective || "").slice(0, 120),
      blockedUri: String(report["blocked-uri"] || report.blockedURL || "").slice(0, 200),
      documentUri: String(report["document-uri"] || report.documentURL || "").slice(0, 200)
    });
  }
  res.status(204).end();
});
function safeTimingEqual(aStr, bStr) {
  if (typeof aStr !== "string" || typeof bStr !== "string" || !aStr || !bStr) return false;
  const a = Buffer.from(aStr, "utf8");
  const b = Buffer.from(bStr, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

app.get("/api/csp-report", (req, res) => {
  const providedKey = String(req.headers["x-admin-key"] || req.query?.key || "");
  if (!CONFIG.ADMIN_KEY || !safeTimingEqual(providedKey, String(CONFIG.ADMIN_KEY))) {
    return res.status(403).json({ ok: false, error: "Acesso restrito." });
  }
  res.json({ count: cspViolations.length, violations: cspViolations });
});

app.use(express.json({ limit: "512kb" }));
app.use(express.urlencoded({ extended: true, limit: "512kb" }));

function computeClientBuildId(pubDir) {
  let maxMtime = 0;
  const walk = (p) => {
    try {
      const st = fs.statSync(p);
      if (st.isDirectory()) {
        for (const ent of fs.readdirSync(p)) {
          walk(path.join(p, ent));
        }
      } else if (st.mtimeMs > maxMtime) {
        maxMtime = st.mtimeMs;
      }
    } catch {}
  };
  walk(path.join(pubDir, "js"));
  walk(path.join(pubDir, "css"));
  walk(path.join(pubDir, "index.html"));
  return String(Math.floor(maxMtime || Date.now()));
}

const CLIENT_BUILD_ID = computeClientBuildId(path.join(rootDir, "public"));

const extractAdminCookieToken = (req) => {
  const raw = String(req.headers.cookie || "");
  for (const part of raw.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    if (part.slice(0, idx).trim() === "witcher_admin_session") {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return "";
};

// Proteção total de /admin, /adm e /admin.html via sessão ADM logada ou HTTP Basic Auth
const buildAdminCookie = (req, jwtToken) => {
  const isHttps = Boolean(req.secure || String(req.headers["x-forwarded-proto"] || "").includes("https"));
  return `witcher_admin_session=${encodeURIComponent(jwtToken)}; Path=/; HttpOnly; SameSite=Lax${isHttps ? "; Secure" : ""}; Max-Age=604800`;
};
const requireAdminPageAuth = async (req, res, next) => {
  res.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive");
  const auth = String(req.headers.authorization || "");
  const bearerJwt = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  const queryJwt = typeof req.query?.token === "string" ? req.query.token.trim() : "";
  const cookieToken = extractAdminCookieToken(req);
  const jwtToken = cookieToken || bearerJwt || queryJwt;

  if (jwtToken) {
    try {
      const user = await AuthManager.verifySession(jwtToken);
      if (user && user.isAdmin) {
        if (!cookieToken) {
          res.setHeader("Set-Cookie", buildAdminCookie(req, jwtToken));
        }
        req.adminUser = user;
        return next();
      }
      if (user && !user.isAdmin) {
        return res.status(403).send("Acesso Negado (403): restrito a administradores.");
      }
    } catch {}
  }

  const expectedAdminKey = String(process.env.ADMIN_KEY || CONFIG.ADMIN_KEY || "");
  if (auth.startsWith("Basic ") && expectedAdminKey.length >= 8) {
    try {
      const decoded = Buffer.from(auth.slice(6), "base64").toString("utf8");
      const colonIdx = decoded.indexOf(":");
      const pass = colonIdx >= 0 ? decoded.slice(colonIdx + 1) : decoded;
      if (safeTimingEqual(pass, expectedAdminKey)) {
        return next();
      }
    } catch {}
  }

  if (req.query?.basic === "1") {
    res.setHeader("WWW-Authenticate", 'Basic realm="Witcher MMO Admin Studio"');
    return res.status(401).send("Acesso Negado");
  }
  return res.status(403).send("Acesso Negado (403): faça login com a conta ADM no jogo para acessar o painel.");
};
const SECRET_ADMIN_PATH = String(process.env.ADMIN_PATH || "/portal-kaer-morhen-9x7k2m").replace(/\/+$/, "") || "/portal-kaer-morhen-9x7k2m";
app.use(["/admin", "/admin/*", "/adm", "/adm/*", "/admin.html", "/diagnostico.html", "/hud_test.html"], (_req, res) => {
  return res.status(404).send("Not Found");
});
app.use(SECRET_ADMIN_PATH, requireAdminPageAuth);

// Fallback automático .png/.jpg -> .webp, .wav -> .ogg, /assets/sprites/* -> sprites_padronizados e /assets/uploads/* -> maps/sprites_padronizados
app.use((req, res, next) => {
  if (req.method !== "GET" && req.method !== "HEAD") return next();
  const cleanRel = req.path.replace(/^\/+/, "");
  if (req.path.startsWith("/assets/uploads/") || req.path.startsWith("/assets/maps/")) {
    res.setHeader("Cache-Control", "no-cache, must-revalidate");
    const isUploads = req.path.startsWith("/assets/uploads/");
    const origPath = path.join(rootDir, "public", cleanRel);
    const m = req.path.match(/^\/assets\/(?:uploads|maps)\/(.+)\.(png|jpe?g|webp)$/i);
    if (m) {
      const baseName = m[1];
      const webpSameDir = path.join(rootDir, "public", "assets", isUploads ? "uploads" : "maps", `${baseName}.webp`);
      const origExists = fs.existsSync(origPath);
      const webpExists = fs.existsSync(webpSameDir);

      // Se ambos existem no mesmo diretório, serve sempre o mais recente por mtimeMs
      if (origExists && webpExists && origPath !== webpSameDir) {
        const origMt = fs.statSync(origPath).mtimeMs || 0;
        const webpMt = fs.statSync(webpSameDir).mtimeMs || 0;
        if (webpMt > origMt) {
          res.type("image/webp");
          return res.sendFile(webpSameDir);
        }
        return res.sendFile(origPath);
      }
      if (origExists) {
        return res.sendFile(origPath);
      }
      // Só faz fallback entre diretórios quando o arquivo exato NÃO existe
      const candidates = [
        path.join(rootDir, "public", "assets", "uploads", `${baseName}.webp`),
        path.join(rootDir, "public", "assets", "uploads", `${baseName}.png`),
        path.join(rootDir, "public", "assets", "maps", `${baseName}.webp`),
        path.join(rootDir, "public", "assets", "maps", `${baseName}.png`),
        path.join(rootDir, "public", "sprites_padronizados", `${baseName}.webp`)
      ];
      let bestCand = null;
      let bestMt = -1;
      for (const cand of candidates) {
        if (fs.existsSync(cand)) {
          const mt = fs.statSync(cand).mtimeMs || 0;
          if (mt > bestMt) {
            bestMt = mt;
            bestCand = cand;
          }
        }
      }
      if (bestCand) {
        if (bestCand.endsWith(".webp")) res.type("image/webp");
        return res.sendFile(bestCand);
      }
    }
  }
  if (req.path.startsWith("/assets/sprites/")) {
    const origSprite = path.join(rootDir, "public", cleanRel);
    if (!fs.existsSync(origSprite)) {
      const m = req.path.match(/^\/assets\/sprites\/(.+)\.(png|jpe?g|webp)$/i);
      if (m) {
        const baseName = m[1];
        const webpCand = path.join(rootDir, "public", "sprites_padronizados", `${baseName}.webp`);
        if (fs.existsSync(webpCand)) {
          res.type("image/webp");
          return res.sendFile(webpCand);
        }
        const pngCand = path.join(rootDir, "public", "sprites_padronizados", `${baseName}.png`);
        if (fs.existsSync(pngCand)) {
          res.type("image/png");
          return res.sendFile(pngCand);
        }
      }
    }
  }
  if (req.path.startsWith("/assets/icons/witcher3/")) {
    const origIcon = path.join(rootDir, "public", cleanRel);
    if (!fs.existsSync(origIcon)) {
      const m = req.path.match(/^\/assets\/icons\/witcher3\/icon_tw3_(consumivel|alch|quest|moeda)_(\d+)\.(png|webp)$/i);
      if (m) {
        const aliasMap = { consumivel: "comida", alch: "alquimia", quest: "misc", moeda: "joya" };
        const mappedCat = aliasMap[m[1].toLowerCase()];
        const num = m[2];
        const candWebp = path.join(rootDir, "public", "assets", "icons", "witcher3", `icon_tw3_${mappedCat}_${num}.webp`);
        if (fs.existsSync(candWebp)) {
          res.type("image/webp");
          return res.sendFile(candWebp);
        }
      }
    }
  }
  if (req.path.startsWith("/assets/tilesets/") && /\.(png|jpe?g)$/i.test(req.path)) {
    const origTs = path.join(rootDir, "public", cleanRel);
    if (!fs.existsSync(origTs)) {
      const tsWebp = origTs.replace(/\.[^./\\]+$/, ".webp");
      if (fs.existsSync(tsWebp)) {
        res.type("image/webp");
        return res.sendFile(tsWebp);
      }
    }
  }
  if (req.path.startsWith("/assets/vfx/")) {
    const vfxSub = req.path.slice("/assets/vfx/".length);
    const vfxOrig = path.join(rootDir, "public", "assets", "animations", "vfx", vfxSub);
    if (fs.existsSync(vfxOrig) && fs.statSync(vfxOrig).isFile()) {
      return res.sendFile(vfxOrig);
    }
    if (/\.(png|jpe?g)$/i.test(vfxOrig)) {
      const vfxWebp = vfxOrig.replace(/\.[^./\\]+$/, ".webp");
      if (fs.existsSync(vfxWebp)) {
        res.type("image/webp");
        return res.sendFile(vfxWebp);
      }
    }
  }
  if (/\.(png|jpe?g|wav)$/i.test(req.path)) {
    const origPath = path.join(rootDir, "public", cleanRel);
    if (!fs.existsSync(origPath)) {
      const isWav = req.path.toLowerCase().endsWith(".wav");
      const altExt = isWav ? ".ogg" : ".webp";
      const altPath = origPath.replace(/\.[^./\\]+$/, altExt);
      if (fs.existsSync(altPath)) {
        res.type(altExt === ".webp" ? "image/webp" : "audio/ogg");
        return res.sendFile(altPath);
      }
    }
  }
  next();
});

function sendVersionedHtml(res, filePath) {
  let html = fs.readFileSync(filePath, "utf8");
  html = html.replace(
    /(<(?:script|link)\b[^>]*?\b(?:src|href)\s*=\s*["'])(\/(?:js|css)\/[^"'?#]+)(?:\?[^"']*)?(["'])/gi,
    `$1$2?v=${SERVER_BUILD_ID}$3`
  );
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Expires", "0");
  return res.send(html);
}

app.get(["/", "/index.html"], (_req, res) => {
  return sendVersionedHtml(res, path.join(rootDir, "public", "index.html"));
});

app.get("/js/smartCollisionDetector.js", (_req, res) => {
  res.setHeader("Content-Type", "application/javascript; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, must-revalidate");
  res.sendFile(path.join(rootDir, "src", "utils", "smartCollisionDetector.js"));
});

// Bloqueio explícito (404) contra exposição de Git, .env, bancos SQLite, código-fonte e backups
app.use((req, res, next) => {
  const p = String(req.path || "").toLowerCase();
  if (
    /^\/(\.git|\.env|database|src|scripts|package\.json|package-lock\.json|ecosystem\.config)/i.test(p) ||
    /\.(db|db-wal|db-shm|sqlite|sql|bak|pem|key|env)$/i.test(p)
  ) {
    return res.status(404).end();
  }
  next();
});

// Zero cache global e noindex para TODAS as rotas /api/*
app.use("/api", (_req, res, next) => {
  res.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive");
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Expires", "0");
  next();
});

// Arquivos Estáticos do Frontend (Phaser 3, Sprites e Assets)
app.use(express.static(path.join(rootDir, "public"), {
  dotfiles: "deny",
  etag: true,
  maxAge: 0,
  setHeaders: (res, filePath) => {
    const norm = String(filePath || "").replace(/\\/g, "/");
    if (norm.includes("/assets/maps/") || norm.includes("/assets/uploads/")) {
      res.setHeader("Cache-Control", "no-cache, must-revalidate");
    } else if (norm.endsWith(".html")) {
      res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
      res.setHeader("Pragma", "no-cache");
      res.setHeader("Expires", "0");
    } else if (!norm.includes("/lib/") && (norm.endsWith(".js") || norm.endsWith(".css"))) {
      res.setHeader("Cache-Control", "no-cache");
      if (norm.endsWith(".js")) {
        res.setHeader("Content-Type", "application/javascript; charset=utf-8");
      }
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

// Inicialização das Migrações, Engine Autoritativa e Rede (protegida contra falhas transitórias no boot)
try {
  await runMigrations();
} catch (err) {
  console.error("[Boot] Erro em runMigrations (continuando boot):", err?.message || err);
}
try {
  await loadServerStatus();
  await PersistenceManager.resetAllOnlineFlags();
  await PersistenceManager.pruneSecurityLogs(14, 5000);
  logStorageBootStatus();
  await reconcileMediaManifest();
} catch (err) {
  console.error("[Boot] Erro em inicialização auxiliar:", err?.message || err);
}

const gameEngine = new GameEngine(io);
try {
  await gameEngine.init();
} catch (err) {
  console.error("[Boot] Erro crítico em gameEngine.init:", err?.message || err);
}
registerSocketHandlers(io, gameEngine);
gameEngine.start();

// Rotas de API e Health Check leve para keep-alive (Fase 2 - Item 2.12)
// Rotas de API e Health Check leve para keep-alive (Fase 2 - Item 2.12)
app.get("/api/server-status", (_req, res) => {
  try {
    res.setHeader("Cache-Control", "no-store");
    res.json(getServerStatus());
  } catch (err) {
    res.json({ offline: false, preset: "beta", message: "", warning: err.message });
  }
});

const authHttpHits = new Map(); // ip -> { count, windowStart }
const AUTH_RATE_WINDOW_MS = 15 * 60 * 1000;
const AUTH_RATE_MAX_REQ = 10;
const authRateLimiter = (req, res, next) => {
  const ip = req.ip || req.socket?.remoteAddress || "127.0.0.1";
  const now = Date.now();
  const rec = authHttpHits.get(ip);
  if (!rec || now - rec.windowStart > AUTH_RATE_WINDOW_MS) {
    authHttpHits.set(ip, { count: 1, windowStart: now });
    return next();
  }
  rec.count += 1;
  if (rec.count > AUTH_RATE_MAX_REQ) {
    return res.status(429).json({ ok: false, error: "Muitas tentativas de autenticação. Aguarde 15 minutos." });
  }
  return next();
};

app.use(["/api/auth/login", "/api/auth/register", "/api/auth/forgot", "/api/auth/reset", "/api/auth/verify"], authRateLimiter, (_req, res, next) => {
  const st = getServerStatus();
  if (st.offline) {
    return res.status(503).json({ ok: false, error: st.message, maintenance: true });
  }
  next();
});

app.post("/api/auth/login", async (req, res) => {
  try {
    const { username, password } = req.body || {};
    const out = await AuthManager.login(username, password);
    if (!out.success) return res.status(401).json({ ok: false, error: out.reason });
    if (out.user?.isAdmin && out.token) {
      res.setHeader("Set-Cookie", buildAdminCookie(req, out.token));
    }
    return res.json({ ok: true, token: out.token, user: out.user, characters: out.characters });
  } catch (err) {
    console.error("[HTTP Auth Login]", err);
    return res.status(500).json({ ok: false, error: "Erro interno ao autenticar: " + (err?.message || "falha no banco") });
  }
});

app.post("/api/auth/session-cookie", async (req, res) => {
  try {
    const auth = String(req.headers.authorization || "");
    const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
    if (!token) return res.status(401).json({ ok: false });
    const user = await AuthManager.verifySession(token);
    if (!user || !user.isAdmin) return res.status(403).json({ ok: false });
    res.setHeader("Set-Cookie", buildAdminCookie(req, token));
    return res.json({ ok: true });
  } catch {
    return res.status(401).json({ ok: false });
  }
});

app.post("/api/auth/register", async (req, res) => {
  try {
    const { username, password, email } = req.body || {};
    const out = await AuthManager.register(username, password, email);
    if (!out.success) return res.status(400).json({ ok: false, error: out.reason });
    return res.json({ ok: true, message: out.message });
  } catch (err) {
    console.error("[HTTP Auth Register]", err);
    return res.status(500).json({ ok: false, error: "Erro interno ao registrar: " + (err?.message || "falha no banco") });
  }
});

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
    clientBuild: CLIENT_BUILD_ID,
    timestamp: new Date().toISOString()
  });
});

// Helper rápido com cache em memória para ler dimensões de cabeçalho PNG sem bibliotecas externas
const pngDimsCache = new Map();
function getPngDimensions(filePath) {
  if (pngDimsCache.has(filePath)) return pngDimsCache.get(filePath);
  try {
    const buf = Buffer.alloc(24);
    const fd = fs.openSync(filePath, "r");
    fs.readSync(fd, buf, 0, 24, 0);
    fs.closeSync(fd);
    if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4E && buf[3] === 0x47) {
      const dims = { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
      pngDimsCache.set(filePath, dims);
      return dims;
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
        name: a.name,
        key,
        url,
        frameW,
        frameH,
        frameWidth: frameW,
        frameHeight: frameH,
        cols,
        rows,
        frames,
        frameCount: frames,
        totalFrames: frames,
        fps: Number(a.fps) || 16,
        frameRate: Number(a.fps) || 16,
        scale: a.scale !== undefined && a.scale !== null ? Number(a.scale) : 0.55,
        range_px: a.range_px !== undefined && a.range_px !== null ? Number(a.range_px) : 160,
        origin: a.origin || "target",
        offsetX: a.offset_x || 0,
        offsetY: a.offset_y || 0,
        offset_x: a.offset_x || 0,
        offset_y: a.offset_y || 0,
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
    const LOCKED_STARTERS = new Set([
      "vlodimir", "cerys", "filippa", "priscilla", "shani", "syanna", "fringilla",
      "olgierd", "dijkstra", "dettlaff", "hjalmar", "letho", "morkvarg", "regis"
    ]);
    const allHeroes = Array.from(gameData.heroes.values());
    const heroes = allHeroes.filter((h) => !LOCKED_STARTERS.has(String(h.id || "").toLowerCase()));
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

// Bestiário Oficial do Continente (Cache estático em memória: carregado 1x no boot, invalidado apenas pelo /admin)
let bestiaryStaticCache = null;
let bestiaryCacheAt = 0;
const BESTIARY_CACHE_TTL_MS = 24 * 60 * 60 * 1000;

app.get("/api/bestiary", async (req, res) => {
  try {
    const { db } = await import("./db/client.js");
    const { BESTIARY_CATEGORIES, EXCLUDED_BESTIARY_CODES, resolveBestiaryCategory, resolveBestiaryLore } = await import("./data/bestiaryLore.js");
    const now = Date.now();
    if (!bestiaryStaticCache || (now - bestiaryCacheAt) >= BESTIARY_CACHE_TTL_MS) {
      if (gameData?.monsters?.size > 0 && gameEngine?.mapManager?.maps?.size > 0) {
        const mobsRows = Array.from(gameData.monsters.values()).sort((a, b) => (Number(a.level || 1) - Number(b.level || 1)) || String(a.name || "").localeCompare(String(b.name || "")));
        const lootRows = [];
        const itemsCache = gameEngine?.loot?.itemsCache || new Map();
        for (const [monId, rows] of (gameEngine?.loot?.lootTables?.entries?.() || [])) {
          for (const lr of (rows || [])) {
            const it = itemsCache.get(lr.item_id) || gameData.items?.get(lr.item_id);
            lootRows.push({
              monster_id: monId,
              item_id: lr.item_id,
              drop_chance_percent: lr.drop_chance_percent,
              item_name: it?.name || lr.item_id,
              rarity: it?.rarity || "common"
            });
          }
        }
        lootRows.sort((a, b) => Number(b.drop_chance_percent || 0) - Number(a.drop_chance_percent || 0));
        const mapsRows = Array.from(gameEngine.mapManager.maps.values()).map((mp) => ({
          id: mp.id,
          name: mp.name,
          published_data: JSON.stringify(mp.data || {}),
          draft_data: null
        }));
        bestiaryStaticCache = {
          mobsRs: { rows: mobsRows },
          legacyBestRs: { rows: [] },
          lootRs: { rows: lootRows },
          mapsRs: { rows: mapsRows },
          wbRs: { rows: [] }
        };
        bestiaryCacheAt = now;
      } else {
        const [mobsRs, legacyBestRs, lootRs, mapsRs, wbRs] = await Promise.all([
          db.execute("SELECT id, code, name, type, level, max_hp, attack_power, magic_attack, defense, magic_defense, is_boss, tier, sprite_key, skills, special_behaviors FROM monsters ORDER BY level ASC, name ASC"),
          db.execute("SELECT * FROM bestiary").catch(() => ({ rows: [] })),
          db.execute(`
            SELECT lt.monster_id, lt.item_id, lt.drop_chance_percent, i.name AS item_name, i.rarity
            FROM loot_tables lt
            LEFT JOIN items i ON i.id = lt.item_id
            ORDER BY lt.drop_chance_percent DESC
          `).catch(() => ({ rows: [] })),
          db.execute("SELECT id, name, published_data, draft_data FROM maps").catch(() => ({ rows: [] })),
          db.execute("SELECT monster_id, map_id FROM world_bosses").catch(() => ({ rows: [] }))
        ]);
        bestiaryStaticCache = { mobsRs, legacyBestRs, lootRs, mapsRs, wbRs };
        bestiaryCacheAt = now;
      }
    }
    const { mobsRs, legacyBestRs, lootRs, mapsRs, wbRs } = bestiaryStaticCache;

    const charId = String(req.query.characterId || "").trim();
    const killsByCode = new Map();
    if (charId) {
      const chOwner = await db.execute({ sql: "SELECT user_id, flags FROM characters WHERE id = ? LIMIT 1", args: [charId] }).catch(() => ({ rows: [] }));
      const accountId = chOwner.rows?.[0]?.user_id || null;
      const pbk = await db.execute({
        sql: accountId
          ? "SELECT monster_code, MAX(kills) as kills, MAX(unlocked) as unlocked FROM player_bestiary_kills WHERE account_id = ? OR character_id = ? GROUP BY monster_code"
          : "SELECT monster_code, kills, unlocked FROM player_bestiary_kills WHERE character_id = ?",
        args: accountId ? [accountId, charId] : [charId]
      }).catch(() => ({ rows: [] }));
      for (const r of pbk.rows || []) {
        killsByCode.set(String(r.monster_code).toLowerCase(), { kills: Number(r.kills || 0), unlocked: Number(r.unlocked || 0) === 1 });
      }
      const allChars = accountId
        ? await db.execute({ sql: "SELECT flags FROM characters WHERE user_id = ?", args: [accountId] }).catch(() => ({ rows: [] }))
        : chOwner;
      for (const row of allChars.rows || []) {
        if (!row?.flags) continue;
        try {
          const fl = JSON.parse(row.flags || "{}");
          for (const [k, v] of Object.entries(fl)) {
            if (k.startsWith("kills_") && Number(v) > 0) {
              const mc = k.slice(6).toLowerCase();
              const prev = killsByCode.get(mc)?.kills || 0;
              const best = Math.max(prev, Number(v));
              killsByCode.set(mc, { kills: best, unlocked: best >= 20 });
            }
          }
        } catch {}
      }
    }

    let spritesManifest = {};
    try {
      const manPath = path.join(process.cwd(), "public", "sprites_padronizados", "sprites_manifest.json");
      if (fs.existsSync(manPath)) spritesManifest = JSON.parse(fs.readFileSync(manPath, "utf8"));
    } catch {}

    const legacyMap = new Map((legacyBestRs.rows || []).map((r) => [String(r.id).toLowerCase(), r]));
    const dropsByMonster = new Map();
    for (const lr of (lootRs.rows || [])) {
      const mid = String(lr.monster_id || "").toLowerCase();
      if (!mid) continue;
      if (!dropsByMonster.has(mid)) dropsByMonster.set(mid, []);
      dropsByMonster.get(mid).push({
        itemId: lr.item_id,
        name: lr.item_name || lr.item_id,
        chancePct: Number(lr.drop_chance_percent || 0),
        rarity: lr.rarity || "common"
      });
    }

    const habitatByCode = new Map();
    for (const mp of (mapsRs.rows || [])) {
      let d = {};
      try { d = JSON.parse(mp.published_data || mp.draft_data || "{}"); } catch {}
      const spList = [...(d.monsterSpawns || []), ...(d.spawns || [])];
      for (const sp of spList) {
        if (sp.type === "npc" || sp.npcId) continue;
        const c = String(sp.templateId || sp.monsterId || sp.code || "").toLowerCase();
        if (!c) continue;
        if (!habitatByCode.has(c)) habitatByCode.set(c, new Set());
        habitatByCode.get(c).add(mp.name || mp.id);
      }
    }
    const mapNameMap = new Map((mapsRs.rows || []).map((m) => [m.id, m.name || m.id]));
    for (const wb of (wbRs.rows || [])) {
      const c = String(wb.monster_id || "").toLowerCase();
      if (!habitatByCode.has(c)) habitatByCode.set(c, new Set());
      habitatByCode.get(c).add(mapNameMap.get(wb.map_id) || wb.map_id);
    }

    const list = [];
    for (const m of mobsRs.rows || []) {
      const code = String(m.code || m.id).toLowerCase();
      if (EXCLUDED_BESTIARY_CODES.has(code)) continue;
      const category = resolveBestiaryCategory(m);
      const loreText = resolveBestiaryLore(m, category);
      const leg = legacyMap.get(code) || {};
      let sb = {};
      try { sb = typeof m.special_behaviors === "string" ? JSON.parse(m.special_behaviors || "{}") : (m.special_behaviors || {}); } catch {}
      if (sb.homeMapId) {
        if (!habitatByCode.has(code)) habitatByCode.set(code, new Set());
        habitatByCode.get(code).add(mapNameMap.get(sb.homeMapId) || sb.homeMapId);
      }
      const habitats = habitatByCode.has(code) ? [...habitatByCode.get(code)] : ["Continente / Instância Especial"];

      let skillsObj = {};
      try { skillsObj = typeof m.skills === "string" ? JSON.parse(m.skills || "{}") : (m.skills || {}); } catch {}
      const skillsList = Object.values(skillsObj).filter((s) => s && typeof s === "object" && s.name).map((s) => ({
        name: s.name,
        status: s.status || "none"
      }));

      const resistances = [];
      if (sb.physDmgReductionPct > 0) resistances.push(`-${sb.physDmgReductionPct}% Dano Físico`);
      if (sb.magicDmgReductionPct > 0) resistances.push(`-${sb.magicDmgReductionPct}% Dano Mágico`);
      if (sb.physBlockChance > 0) resistances.push(`${sb.physBlockChance}% Bloqueio Físico`);
      if (sb.physDodgeChance > 0) resistances.push(`${sb.physDodgeChance}% Esquiva`);
      if (Array.isArray(sb.immunities) && sb.immunities.length > 0) resistances.push(`Imune: ${sb.immunities.join(", ")}`);

      const sk = String(m.sprite_key || code);
      const manMeta = spritesManifest[sk] || {};
      const isBq = ["skeleton", "goblin", "ogre", "deathknight"].includes(sk.toLowerCase());
      const spriteUrl = isBq ? `/assets/sprites/browserquest/${sk}.png` : (manMeta.url || `/sprites_padronizados/${sk}.png`);
      const pattern = isBq ? "4x4" : (manMeta.pattern || "4x4");

      const ws = typeof leg.weaknesses === "string" ? JSON.parse(leg.weaknesses || "[]") : (leg.weaknesses || []);
      const fixedWs = ws.map((w) => ({
        ...w,
        icon: String(w.icon || "").includes("icon_tw3_espada_002") ? "/assets/icons/sk_sword.png" : w.icon
      }));
      const kInfo = killsByCode.get(code) || { kills: 0, unlocked: false };

      list.push({
        id: code,
        code,
        name: m.name,
        level: Number(m.level || 1),
        tier: String(m.tier || (m.is_boss ? "boss" : "normal")),
        category,
        danger: leg.danger || (m.is_boss ? "AMEAÇA CRÍTICA • ESPADA DE PRATA" : "AMEAÇA DE CAÇA"),
        sprite: spriteUrl,
        icon: spriteUrl,
        pattern,
        quote: leg.quote || "",
        lore: loreText,
        habitat: habitats,
        stats: {
          hp: Number(m.max_hp || 0),
          atk: Number(m.attack_power || 0),
          matk: Number(m.magic_attack || 0),
          def: Number(m.defense || 0),
          mdef: Number(m.magic_defense || 0)
        },
        resistances,
        skills: skillsList,
        weaknesses: fixedWs,
        drops: (dropsByMonster.get(code) || []).slice(0, 8),
        kills: kInfo.kills,
        unlocked: kInfo.kills >= 20 || kInfo.unlocked,
        requiredKills: 20,
        categoriesMeta: BESTIARY_CATEGORIES
      });
    }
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

// Mapas Prontos e Jogáveis para Atlas [M] (cache estático em memória + respawn ao vivo)
let mapsReadyStaticCache = null;
let mapsReadyCacheAt = 0;
const MAPS_READY_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
function invalidateMapsReadyCache() {
  mapsReadyStaticCache = null;
  mapsReadyCacheAt = 0;
  bestiaryStaticCache = null;
  bestiaryCacheAt = 0;
}
app.locals.invalidateStaticCaches = invalidateMapsReadyCache;

app.get("/api/maps/ready", async (req, res) => {
  try {
    const now = Date.now();
    if (!mapsReadyStaticCache || (now - mapsReadyCacheAt) >= MAPS_READY_CACHE_TTL_MS) {
      if (gameEngine?.mapManager?.maps?.size > 0 && gameData?.monsters?.size > 0) {
        const memMaps = [];
        for (const mp of gameEngine.mapManager.maps.values()) {
          memMaps.push({
            id: mp.id,
            name: mp.name,
            width: mp.width,
            height: mp.height,
            ambient_theme: mp.ambientTheme || "temeria_forest",
            published_data: JSON.stringify(mp.data || {}),
            is_default_spawn: mp.isDefaultSpawn ? 1 : 0,
            is_test_only: mp.isTestOnly ? 1 : 0,
            map_scale: mp.mapScale || 1.0
          });
        }
        const monsterByKey = new Map();
        for (const mon of gameData.monsters.values()) {
          monsterByKey.set(mon.id, mon);
          if (mon.code) monsterByKey.set(mon.code, mon);
        }
        const dropsByMonsterKey = new Map();
        const itemsCache = gameEngine?.loot?.itemsCache || new Map();
        for (const [monId, rows] of (gameEngine?.loot?.lootTables?.entries?.() || [])) {
          const mRec = monsterByKey.get(monId);
          const keys = new Set([monId]);
          if (mRec?.id) keys.add(mRec.id);
          if (mRec?.code) keys.add(mRec.code);
          for (const lr of (rows || [])) {
            const it = itemsCache.get(lr.item_id) || gameData.items?.get(lr.item_id);
            const dropObj = {
              itemId: lr.item_id,
              name: it?.name || lr.item_id,
              chance: Math.round(Number(lr.drop_chance_percent || 0) * 10) / 10,
              rarity: it?.rarity || "common"
            };
            for (const k of keys) {
              if (!dropsByMonsterKey.has(k)) dropsByMonsterKey.set(k, []);
              const arr = dropsByMonsterKey.get(k);
              if (!arr.some((d) => d.itemId === dropObj.itemId)) arr.push(dropObj);
            }
          }
        }
        mapsReadyStaticCache = { maps: memMaps, monsterByKey, dropsByMonsterKey, bosses: [] };
        mapsReadyCacheAt = now;
      } else {
      let activeReadDb = db;
      let result = null;
      try {
        result = await activeReadDb.execute("SELECT id, name, width, height, ambient_theme, published_data, is_default_spawn, map_scale, is_test_only FROM maps");
      } catch (dbErr) {
        console.warn("[GET /api/maps/ready] Falha ao consultar DB principal (tentando local.db/memória):", dbErr?.message || dbErr);
        try {
          activeReadDb = createClient({ url: "file:database/local.db" });
          result = await activeReadDb.execute("SELECT id, name, width, height, ambient_theme, published_data, is_default_spawn, map_scale, is_test_only FROM maps");
        } catch (localErr) {
          console.warn("[GET /api/maps/ready] Fallback local.db indisponível:", localErr?.message || localErr);
        }
      }
      if (result && Array.isArray(result.rows) && result.rows.length > 0) {
        const monstersRes = await activeReadDb.execute("SELECT id, code, name, level, respawn_sec, is_boss FROM monsters").catch(() => ({ rows: [] }));
        const lootRes = await activeReadDb.execute(`
          SELECT lt.monster_id, lt.item_id, lt.drop_chance_percent, i.name AS item_name, i.rarity
          FROM loot_tables lt
          LEFT JOIN items i ON i.id = lt.item_id
          ORDER BY lt.drop_chance_percent DESC
        `).catch(() => ({ rows: [] }));

        const monsterByKey = new Map();
        for (const mon of (monstersRes.rows || [])) {
          monsterByKey.set(mon.id, mon);
          if (mon.code) monsterByKey.set(mon.code, mon);
        }

        const dropsByMonsterKey = new Map();
        for (const lr of (lootRes.rows || [])) {
          const mRec = monsterByKey.get(lr.monster_id);
          const keys = new Set([lr.monster_id]);
          if (mRec?.id) keys.add(mRec.id);
          if (mRec?.code) keys.add(mRec.code);
          const dropObj = {
            itemId: lr.item_id,
            name: lr.item_name || lr.item_id,
            chance: Math.round(Number(lr.drop_chance_percent || 0) * 10) / 10,
            rarity: lr.rarity || "common"
          };
          for (const k of keys) {
            if (!dropsByMonsterKey.has(k)) dropsByMonsterKey.set(k, []);
            const arr = dropsByMonsterKey.get(k);
            if (!arr.some((d) => d.itemId === dropObj.itemId)) arr.push(dropObj);
          }
        }

        const bossesRes = await activeReadDb.execute("SELECT map_id, monster_id, interval_min FROM world_bosses WHERE enabled = 1").catch(() => ({ rows: [] }));
        mapsReadyStaticCache = { maps: result.rows, monsterByKey, dropsByMonsterKey, bosses: bossesRes.rows || [] };
        mapsReadyCacheAt = now;
      } else if (!mapsReadyStaticCache) {
        // Fallback 100% em memória (MapManager + GameData + LootSystem) caso Turso e local.db estejam indisponíveis
        const memMaps = [];
        for (const mp of (gameEngine?.mapManager?.maps?.values?.() || [])) {
          memMaps.push({
            id: mp.id,
            name: mp.name,
            width: mp.width,
            height: mp.height,
            ambient_theme: mp.ambientTheme || "temeria_forest",
            published_data: JSON.stringify(mp.data || {}),
            is_default_spawn: mp.isDefaultSpawn ? 1 : 0,
            is_test_only: mp.isTestOnly ? 1 : 0,
            map_scale: mp.mapScale || 1.0
          });
        }
        const monsterByKey = new Map();
        for (const mon of (gameData?.monsters?.values?.() || [])) {
          monsterByKey.set(mon.id, mon);
          if (mon.code) monsterByKey.set(mon.code, mon);
        }
        const dropsByMonsterKey = new Map();
        const itemsCache = gameEngine?.loot?.itemsCache || new Map();
        for (const [monId, rows] of (gameEngine?.loot?.lootTables?.entries?.() || [])) {
          const mRec = monsterByKey.get(monId);
          const keys = new Set([monId]);
          if (mRec?.id) keys.add(mRec.id);
          if (mRec?.code) keys.add(mRec.code);
          for (const lr of (rows || [])) {
            const it = itemsCache.get(lr.item_id);
            const dropObj = {
              itemId: lr.item_id,
              name: it?.name || lr.item_id,
              chance: Math.round(Number(lr.drop_chance_percent || 0) * 10) / 10,
              rarity: it?.rarity || "common"
            };
            for (const k of keys) {
              if (!dropsByMonsterKey.has(k)) dropsByMonsterKey.set(k, []);
              const arr = dropsByMonsterKey.get(k);
              if (!arr.some((d) => d.itemId === dropObj.itemId)) arr.push(dropObj);
            }
          }
        }
        mapsReadyStaticCache = { maps: memMaps, monsterByKey, dropsByMonsterKey, bosses: [] };
        mapsReadyCacheAt = now;
      }
      }
    }

    const { maps: mapRows, monsterByKey, dropsByMonsterKey, bosses } = mapsReadyStaticCache;
    const seenIds = new Set();
    const seenNames = new Set();
    const uniqueMaps = [];

    for (const m of (mapRows || [])) {
      try {
        const normName = String(m?.name || "").toLowerCase().replace(/[^a-z0-9]/g, "");
        if (!m?.id || seenIds.has(m.id) || seenNames.has(normName)) continue;
        seenIds.add(m.id);
        seenNames.add(normName);

        let pData = {};
        try { pData = JSON.parse(m.published_data || "{}"); } catch (e) {}
        if (pData?.isTestOnly || Number(m.is_test_only || 0) === 1 || m.id === "arena_de_testes_adm") continue;
        const rawSpawns = Array.isArray(pData.spawns) ? pData.spawns.filter((s) => s && s.monsterId) : [];
        const uniqueMonsterKeys = [...new Set(rawSpawns.map((s) => s.monsterId))];
        const uniqueMonsters = uniqueMonsterKeys.map((k) => monsterByKey.get(k)?.name || k);

        // Estado ao vivo das instâncias deste mapa no GameEngine (respawn countdown + vivos/total)
        const liveInMap = [];
        for (const inst of (gameEngine?.monsters?.values?.() || [])) {
          if (inst && inst.mapId === m.id && !inst.isTemporarySummon) liveInMap.push(inst);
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

        const mapBoss = (bosses || []).find((b) => b.map_id === m.id);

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
      } catch (mapErr) {
        console.warn("[GET /api/maps/ready] Mapa ignorado por erro de parsing:", m?.id, mapErr?.message);
      }
    }
    res.json(uniqueMaps);
  } catch (err) {
    console.error("[GET /api/maps/ready]", err);
    res.status(500).json({ ok: false, error: err?.message || "Erro interno ao carregar mapas." });
  }
});

// Endpoint público sem draft_data para recarga ao vivo de um mapa publicado
app.get("/api/maps/:id", async (req, res) => {
  try {
    const mapId = String(req.params.id || "").trim();
    const rs = await db.execute({
      sql: "SELECT id, name, width, height, spawn_x, spawn_y, map_scale, version, ambient_theme, bgm_url, published_data FROM maps WHERE id = ? LIMIT 1",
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

// Rota e Painel Administrativo estilo RPG Maker (limite 50mb apenas para uploads admin)
app.use("/api/admin", express.json({ limit: "50mb" }), (req, res, next) => {
  if (req.method !== "GET") {
    res.on("finish", invalidateMapsReadyCache);
  }
  next();
}, createAdminRouter(gameEngine));
app.get("/favicon.ico", (_req, res) => {
  const favPath = path.join(publicDir, "assets", "favicon.png");
  if (fs.existsSync(favPath)) return res.sendFile(favPath);
  return res.status(204).end();
});

app.get(SECRET_ADMIN_PATH, (_req, res) => {
  return sendVersionedHtml(res, path.join(rootDir, "public", "admin.html"));
});

app.use((err, req, res, _next) => {
  console.error("[Express Error]", req.method, req.originalUrl, err?.message || err);
  if (res.headersSent) return;
  const isProd = process.env.NODE_ENV === "production";
  res.status(err?.status || 500).json({ ok: false, error: isProd ? "Erro interno do servidor" : (err?.message || "Erro interno do servidor") });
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
  if (isLocalSqliteMode) {
    runLocalSqliteBackup(5)
      .then((r) => { if (!r.skipped) console.log(`[Backup SQLite WAL] ${r.file} (${r.sizeMb} MB) salvo.`); })
      .catch((err) => console.error("[Backup SQLite WAL] Falha:", err.message));
  }
}, 6 * 60 * 60 * 1000);
const vipDailyInterval = setInterval(() => {
  gameEngine.processDailyVipDeduction().catch(() => {});
}, 60_000);
setTimeout(() => {
  gameEngine.processDailyVipDeduction().catch(() => {});
}, 5_000);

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
setRestartPerformer((sig, code) => gracefulShutdown(sig, code));
process.on("SIGTERM", () => gracefulShutdown("SIGTERM", 0));
process.on("SIGINT", () => gracefulShutdown("SIGINT", 0));
// No Windows, child.kill('SIGINT') faz TerminateProcess sem disparar handlers JS;
// permite encaminhar SIGINT via IPC (ex.: testes automatizados de reinício real).
if (typeof process.send === "function") {
  process.on("message", (msg) => {
    if (msg === "SIGINT") process.emit("SIGINT");
  });
}

// Inicialização do Servidor HTTP (com índices únicos COLLATE NOCASE para evitar colisão de nomes)
(async () => {
  try {
    await db.execute("CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username_nocase ON users(username COLLATE NOCASE)");
    await db.execute("CREATE UNIQUE INDEX IF NOT EXISTS idx_characters_name_nocase ON characters(name COLLATE NOCASE)");
  } catch (idxErr) {
    console.error("[Boot] Erro ao criar índices COLLATE NOCASE:", idxErr.message);
  }
  server.listen(CONFIG.PORT, "0.0.0.0", () => {
    const rssMb = Math.round(process.memoryUsage().rss / 1048576);
    console.log("=================================================");
    console.log(`🐺 THE WITCHER MMO 2D - SERVIDOR ONLINE`);
    console.log(`📡 URL Local          : http://localhost:${CONFIG.PORT}`);
    console.log(`🎮 Capacidade Máxima  : ${CONFIG.MAX_PLAYERS} Jogadores Simultâneos`);
    console.log(`⚙️  Tick Rate          : ${CONFIG.TICK_RATE} Hz (Loop Autoritativo)`);
    console.log(`🛡️  Banco de Dados    : ${isLocalSqliteMode ? "SQLite Local (WAL)" : "Turso / libSQL"}`);
    console.log(`🧠 Memória (RSS)      : ${rssMb} MB`);
    console.log("=================================================");
  });
})();
