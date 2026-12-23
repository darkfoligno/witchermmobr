import crypto from "node:crypto";
import { AuthManager, isValidDisplayName } from "./auth.js";
import { db } from "../db/client.js";
import { Player } from "../game/Player.js";
import { withPlayerLock } from "../game/playerLock.js";
import { getServerStatus } from "../game/serverStatus.js";
import { gameData } from "../game/GameData.js";
import { PersistenceManager } from "../db/persistence.js";
import { CONFIG } from "../config/config.js";
import { UseEffectSchema, validateWithSchema } from "../security/schemas.js";
import WitcherItemEffects from "../game/WitcherItemEffects.js";
import { getHeroStanceConfig } from "../game/data/HeroStances.js";
import { rpgMakerStatForLevel as rpgMakerStat, rpgMakerNextLevelExp } from "../game/rpgMakerCurves.js";
import { resolveSafeSpawn, waitAndResolveSafeZoneSpawn } from "../game/spawnUtils.js";
import { getUnlockedMapSetForPlayer, collectEligiblePoolForPlayer, computeScaledQuestReward, pickValidDropForMonsters, hasKaenHologram, getKaenHologramProgress, KAEN_POMAR_REQUIRED_QUESTS } from "../game/QuestPools.js";
import { EXCLUDED_BESTIARY_CODES, getEligibleCap15BestiaryCodes, ROCHE_CHAPTER_MAPS } from "../data/bestiaryLore.js";
import { pickRandomConjunctionBossMetadata, parseItemMetadata, formatConjunctionScrollDisplayName } from "../game/conjunctionScrollUtils.js";
import { canSellItemForFlorins, MarketListingInputSchema } from "../game/auctionFlorinsPolicy.js";
import { syncCharacterProgression } from "../game/progressionSync.js";
import { recordAndCheckAntiMacro, clearAntiMacroForPlayer } from "../security/antiMacro.js";

// 14 Heróis bloqueados inicialmente para contas não-admin (desbloqueio via cartas de Gwent com Gaunter O'Dimm)
// 9 Iniciais sempre liberados: ciri, dandelion, eskel, geralt, keira, lambert, triss, yennefer, zoltan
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

const VIP_HERO_IDS = new Set(["saskia", "iorveth", "vivienne"]);

async function getUnlockedVipHeroesForUser(userId) {
  const unlocked = new Set();
  if (!userId) return unlocked;
  try {
    const uRes = await db.execute({
      sql: "SELECT vip_active, vip_days_remaining FROM users WHERE id = ? LIMIT 1",
      args: [userId]
    });
    const u = uRes.rows?.[0];
    if (u && Boolean(u.vip_active) && Number(u.vip_days_remaining || 0) > 0) {
      for (const h of VIP_HERO_IDS) unlocked.add(h);
      return unlocked;
    }
    const permRes = await db.execute({
      sql: "SELECT hero_id FROM player_unlocked_vip_heroes WHERE account_id = ?",
      args: [userId]
    });
    for (const r of permRes.rows || []) {
      const hid = String(r.hero_id || "").toLowerCase();
      if (VIP_HERO_IDS.has(hid)) unlocked.add(hid);
    }
  } catch {}
  return unlocked;
}

async function syncPlayerVipAndSkins(player) {
  if (!player || !player.userId) return;
  try {
    const uRes = await db.execute({
      sql: "SELECT florins, vip_active, vip_days_remaining, exp_booster_expires_at, gold_booster_expires_at FROM users WHERE id = ? LIMIT 1",
      args: [player.userId]
    });
    const u = uRes.rows?.[0];
    if (u) {
      player.florins = Number(u.florins || 0);
      player.vipDaysRemaining = Number(u.vip_days_remaining || 0);
      player.vipActive = Boolean(u.vip_active) && player.vipDaysRemaining > 0;
      player.expBoosterExpiresAt = Number(u.exp_booster_expires_at || 0);
      player.goldBoosterExpiresAt = Number(u.gold_booster_expires_at || 0);
    }
    const hid = String(player.heroId || "").toLowerCase();
    const skRes = await db.execute({
      sql: `SELECT ps.skin_id, ps.source, sc.sprite_key
            FROM player_skins ps
            JOIN skin_catalog sc ON sc.id = ps.skin_id
            WHERE ps.account_id = ? AND ps.hero_id = ? AND ps.equipped = 1
            LIMIT 1`,
      args: [player.userId, hid]
    });
    const eq = skRes.rows?.[0];
    if (eq && (eq.source === "permanent" || player.vipActive)) {
      player.activeSkinId = eq.skin_id;
      player.activeSkinSprite = eq.sprite_key;
      player.activeSkinSource = eq.source;
    } else {
      player.activeSkinId = null;
      player.activeSkinSprite = null;
      player.activeSkinSource = null;
    }
  } catch (err) {
    console.warn("[VIP/Skins] Falha ao sincronizar VIP/Skins:", err.message);
  }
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

// 1.4 Extração do IP real atrás de proxy reverso (respeitando TRUST_PROXY)
export function getSocketClientIp(socket) {
  const trustProxy = process.env.TRUST_PROXY !== "false";
  const xff = socket?.handshake?.headers?.["x-forwarded-for"];
  if (trustProxy && typeof xff === "string" && xff.trim()) {
    return xff.split(",")[0].trim();
  }
  return socket?.handshake?.address || "unknown";
}

// 1.5 Rate-limiter por IP e por Socket com janela deslizante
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

// Limpeza periódica de buckets expirados (evita crescimento infinito em 512MB RAM)
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of ipRateBuckets.entries()) {
    if (now >= v.resetAt) ipRateBuckets.delete(k);
  }
}, 60000).unref();

// Proteção contra força bruta em logins
const loginAttempts = new Map(); // key -> { attempts: number, lockUntil: number }
const partyInvites = new Map(); // targetCharId -> { fromCharId, partyId, expiresAt }

setInterval(() => {
  const now = Date.now();
  for (const [k, rec] of loginAttempts.entries()) {
    if (!rec || (rec.lockUntil && now >= rec.lockUntil) || (rec.lastAt && now - rec.lastAt > 900000)) {
      loginAttempts.delete(k);
    }
  }
  for (const [k, inv] of partyInvites.entries()) {
    if (!inv || now >= inv.expiresAt) partyInvites.delete(k);
  }
}, 60000).unref();

export function registerSocketHandlers(io, gameEngine) {
  // Coleta lista exata de sprite_keys (monstros, NPCs e jogadores) necessários para pré-carregar no cliente antes de renderizar o mapa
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

  io.on("connection", (socket) => {
    let currentPlayer = null;
    let authenticatedUser = null;
    const clientIp = getSocketClientIp(socket);
    const socketRateBuckets = new Map();

    // Token Bucket / Flood Limiter global por socket (> 45 eventos/seg -> throttle / flood extremo -> desconexão)
    let floodWindowStart = Date.now();
    let floodCount = 0;
    let floodViolations = 0;
    socket.use((_packet, next) => {
      const now = Date.now();
      if (now - floodWindowStart >= 1000) {
        floodWindowStart = now;
        floodCount = 1;
        return next();
      }
      floodCount += 1;
      if (floodCount > 45) {
        floodViolations += 1;
        if (floodViolations >= 5) {
          socket.emit("system_event", { category: "system", text: "Conexão encerrada por excesso de pacotes." });
          socket.disconnect(true);
          return;
        }
        return;
      }
      return next();
    });

    // Helper para registrar setTimeout por jogador e limpar automaticamente no disconnect
    const registerPlayerTimer = (player, fn, delayMs) => {
      if (!player) return setTimeout(fn, delayMs);
      if (!player.timers) player.timers = new Set();
      const handle = setTimeout(() => {
        player.timers?.delete(handle);
        fn();
      }, delayMs);
      player.timers.add(handle);
      return handle;
    };

    const clearPlayerTimers = (player) => {
      if (!player?.timers) return;
      for (const t of player.timers) clearTimeout(t);
      player.timers.clear();
    };

    // 1.10 Wrapper seguro global (safeHandler: try/catch + token bucket 60/s burst 100 + payload <= 16KB)
    const sockBucket = { tokens: 100, lastRefill: Date.now(), overflows: 0 };
    const safeHandler = (eventName, handler) => async (...args) => {
      if (gameEngine?.shuttingDown) return;
      try {
        if (eventName !== "disconnect") {
          const nowTs = Date.now();
          const elapsedSec = Math.max(0, (nowTs - sockBucket.lastRefill) / 1000);
          sockBucket.tokens = Math.min(100, sockBucket.tokens + elapsedSec * 60);
          sockBucket.lastRefill = nowTs;
          if (sockBucket.tokens < 1) {
            if (eventName === "player_move_input") {
              return;
            }
            sockBucket.overflows += 1;
            if (sockBucket.overflows >= 30) {
              console.warn(`[RateLimit] Socket ${socket.id} (${clientIp}) excedeu 30 estouros; desconectando.`);
              socket.disconnect(true);
            }
            return;
          }
          sockBucket.tokens -= 1;
        }
        if (currentPlayer && eventName !== "ping" && eventName !== "disconnect") {
          currentPlayer.lastActivityAt = Date.now();
        }
        if (args.length > 0 && args[0] !== undefined && args[0] !== null) {
          const payloadStr = typeof args[0] === "string" ? args[0] : JSON.stringify(args[0]);
          if (payloadStr && payloadStr.length > 16384) {
            return socket.emit("system_event", { category: "system", text: "Payload excedeu o tamanho máximo permitido." });
          }
        }
        await handler(...args);
      } catch (err) {
        console.error(`[SOCKET ERR] ${eventName} (ip=${clientIp}):`, err);
        socket.emit("system_event", { category: "system", text: "Erro interno ao processar ação." });
      }
    };
    const safeOn = (event, fn) => rawOn(event, safeHandler(event, async (payload = {}, ...rest) => fn(payload ?? {}, ...rest)));
    const rawOn = socket.on.bind(socket);
    socket.on = (eventName, handler) => safeOn(eventName, handler);

    const enforceLimit = (action, maxPerSocket, maxPerIp, windowMs, errorEvent = "system_event") => {
      const okSock = checkRateLimit(socketRateBuckets, action, maxPerSocket, windowMs);
      const okIp = checkRateLimit(ipRateBuckets, `${action}:${clientIp}`, maxPerIp, windowMs);
      if (!okSock || !okIp) {
        if (errorEvent === "auth_error") {
          socket.emit("auth_error", "Muitas requisições em pouco tempo. Aguarde alguns segundos.");
        } else {
          socket.emit("system_event", { category: "system", text: "Muitas ações em pouco tempo. Aguarde um instante." });
        }
        return false;
      }
      return true;
    };

    // 0. Verificação de Token de Handshake (checa token_version e banimento no banco)
    const handshakeToken = socket.handshake.auth?.token;
    if (handshakeToken) {
      AuthManager.verifySession(handshakeToken).then((session) => {
        if (session) {
          authenticatedUser = session;
          socket.data.userId = session.userId;
        }
      }).catch(() => {});
    }

    // 1. Obter Lista dos Heróis de The Witcher (com trava dos 13 heróis de Gaunter, último personagem usado e stats reais do Nv 1)
    socket.on("get_heroes", async () => {
      if (!enforceLimit("get_heroes", 10, 30, 10000)) return;
      const isAdmin = Boolean(authenticatedUser?.isAdmin || currentPlayer?.isAdmin);
      const uid = authenticatedUser?.userId || currentPlayer?.userId || null;
      const unlockedSet = (!isAdmin && uid) ? await getUnlockedGwentHeroesForUser(uid) : new Set();
      const unlockedVipSet = (!isAdmin && uid) ? await getUnlockedVipHeroesForUser(uid) : new Set();

      const charByHero = new Map();
      if (uid) {
        try {
          const charRes = await db.execute({
            sql: "SELECT hero_id, level, experience, updated_at FROM characters WHERE user_id = ? ORDER BY updated_at DESC, level DESC",
            args: [uid]
          });
          (charRes.rows || []).forEach((row, idx) => {
            const hid = String(row.hero_id || "").toLowerCase();
            if (hid && !charByHero.has(hid)) {
              charByHero.set(hid, {
                level: Number(row.level || 1),
                xp: Number(row.experience || 0),
                updatedAt: row.updated_at || null,
                order: idx
              });
            }
          });
        } catch (err) {
          console.error("[get_heroes] Erro ao carregar personagens do usuário:", err?.message || err);
        }
      }

      const heroesList = Array.from(gameData.heroes.values()).map((h) => {
        const hid = String(h.id || "").toLowerCase();
        const isGwentLocked = !isAdmin && LOCKED_GWENT_HEROES.has(hid) && !unlockedSet.has(hid);
        const isVipLocked = !isAdmin && VIP_HERO_IDS.has(hid) && !unlockedVipSet.has(hid);
        const isLocked = isGwentLocked || isVipLocked;
        const charInfo = charByHero.get(hid) || null;
        return {
          ...h,
          isLocked,
          hasCharacter: Boolean(charInfo),
          charLevel: charInfo ? charInfo.level : null,
          lastPlayedAt: charInfo ? charInfo.updatedAt : null,
          charOrder: charInfo ? charInfo.order : 999999,
          unlockSource: VIP_HERO_IDS.has(hid)
            ? "Requer VIP ativo ou Desbloqueio Permanente na Loja de Florins"
            : (LOCKED_GWENT_HEROES.has(hid) ? "Gaunter O'Dimm (Cartas de Gwent)" : null),
          lv1Stats: computeHeroLv1Stats(h),
          skills: gameData.getSkillsForHero(h.id)
        };
      });

      heroesList.sort((a, b) => {
        if (a.isLocked !== b.isLocked) return a.isLocked ? 1 : -1;
        if (a.hasCharacter !== b.hasCharacter) return a.hasCharacter ? -1 : 1;
        if (a.hasCharacter && b.hasCharacter && a.charOrder !== b.charOrder) {
          return a.charOrder - b.charOrder;
        }
        return String(a.name).localeCompare(String(b.name));
      });

      socket.emit("heroes_list", heroesList);
    });

    // 2. Login com Proteção contra Força Bruta, XSS e Race Condition
    const hasUnsafeAuthChars = (v) => typeof v !== "string" || v.length > 128 || /[<>\x00-\x1f\x7f]/.test(v);

    socket.on("auth_login", async (payload = {}) => {
      if (socket._authInFlight) {
        return socket.emit("auth_error", "Autenticação em andamento. Aguarde...");
      }
      if (!enforceLimit("auth_login", 10, 30, 60000, "auth_error")) return;
      const { username, password } = payload || {};
      if (hasUnsafeAuthChars(username) || typeof password !== "string" || password.length === 0 || password.length > 128) {
        PersistenceManager.logSecurityViolation(null, null, "AUTH_INPUT_REJECTED", "Payload inválido ou suspeito em auth_login", clientIp);
        return socket.emit("auth_error", "Usuário ou senha inválidos.");
      }
      const rateKey = `${clientIp}_${username.toLowerCase().trim()}`;
      const record = loginAttempts.get(rateKey);

      if (record && record.lockUntil > Date.now()) {
        const remainingSec = Math.ceil((record.lockUntil - Date.now()) / 1000);
        return socket.emit("auth_error", `Muitas tentativas incorretas. Conta bloqueada temporariamente. Aguarde ${remainingSec}s.`);
      }

      socket._authInFlight = true;
      try {
        const res = await AuthManager.login(username, password);
        if (!res.success) {
          const prev = record || { attempts: 0, lockUntil: 0 };
          prev.attempts += 1;
          if (prev.attempts >= 5) {
            prev.lockUntil = Date.now() + 5 * 60 * 1000;
          }
          loginAttempts.set(rateKey, prev);
          PersistenceManager.logSecurityViolation(null, null, "LOGIN_FAILED", `Falha de login para '${username.slice(0, 40)}'`, clientIp);
          return socket.emit("auth_error", res.reason);
        }

        const maint = getServerStatus();
        if (maint.offline && !res.user.isAdmin) {
          return socket.emit("auth_error", maint.message);
        }

        loginAttempts.delete(rateKey);
        authenticatedUser = { userId: res.user.id, username: res.user.username, isAdmin: res.user.isAdmin, tokenVersion: res.user.tokenVersion };
        socket.data.userId = res.user.id;
        socket.data.isAdmin = Boolean(res.user.isAdmin);
        socket.emit("auth_success", {
          token: res.token,
          userId: res.user.id,
          username: res.user.username,
          isAdmin: res.user.isAdmin,
          characters: res.characters
        });
      } catch (err) {
        console.error("[Socket auth_login]", err?.message || err);
        return socket.emit("auth_error", "Erro ao autenticar: falha no servidor");
      } finally {
        socket._authInFlight = false;
      }
    });

    // 3. Registro com E-mail (rate-limited + anti-XSS + lock)
    socket.on("auth_register", async (payload = {}) => {
      const maint = getServerStatus();
      if (maint.offline) {
        return socket.emit("auth_error", maint.message);
      }
      if (socket._authInFlight) {
        return socket.emit("auth_error", "Requisição em andamento. Aguarde...");
      }
      if (!enforceLimit("auth_register", 5, 10, 60000, "auth_error")) return;
      const { username, password, email } = payload || {};
      if (hasUnsafeAuthChars(username) || (email && hasUnsafeAuthChars(email)) || typeof password !== "string" || password.length > 128) {
        PersistenceManager.logSecurityViolation(null, null, "REGISTER_INPUT_REJECTED", "Payload inválido em auth_register", clientIp);
        return socket.emit("auth_error", "Dados de cadastro inválidos.");
      }
      socket._authInFlight = true;
      try {
        const res = await AuthManager.register(username, password, email);
        if (!res.success) {
          return socket.emit("auth_error", res.reason);
        }
        socket.emit("register_success", res.message);
      } catch (err) {
        console.error("[Socket auth_register]", err?.message || err);
        return socket.emit("auth_error", "Erro ao criar conta: falha no servidor");
      } finally {
        socket._authInFlight = false;
      }
    });

    // 3.1. Recuperar Senha (desativado durante manutenção + anti-brute-force + anti-XSS + lock)
    socket.on("auth_forgot_password", async (payload = {}) => {
      const maint = getServerStatus();
      if (maint.offline) {
        return socket.emit("forgot_password_error", maint.message);
      }
      if (socket._authInFlight) {
        return socket.emit("forgot_password_error", "Requisição em andamento. Aguarde...");
      }
      if (!enforceLimit("auth_forgot_password", 3, 6, 60000, "forgot_password_error")) return;
      const { identifier, newPassword, resetToken } = payload || {};
      if (hasUnsafeAuthChars(identifier) || (resetToken && hasUnsafeAuthChars(resetToken))) {
        PersistenceManager.logSecurityViolation(null, null, "FORGOT_INPUT_REJECTED", "Payload inválido em auth_forgot_password", clientIp);
        return socket.emit("forgot_password_error", "Solicitação inválida.");
      }
      const forgotKey = `forgot_${clientIp}_${String(identifier || "").toLowerCase().trim()}`;
      const fRec = loginAttempts.get(forgotKey);
      if (fRec && fRec.lockUntil > Date.now()) {
        return socket.emit("forgot_password_error", "Muitas tentativas. Aguarde alguns minutos.");
      }
      socket._authInFlight = true;
      try {
        const res = await AuthManager.resetPassword(identifier, newPassword, resetToken || null);
        if (!res.success) {
          const prev = fRec || { attempts: 0, lockUntil: 0 };
          prev.attempts += 1;
          if (prev.attempts >= 5) prev.lockUntil = Date.now() + 10 * 60 * 1000;
          loginAttempts.set(forgotKey, prev);
          return socket.emit("forgot_password_error", res.reason);
        }
        loginAttempts.delete(forgotKey);
        if (res.userId) {
          gameEngine.disconnectUser(res.userId, "Sua senha foi redefinida. Faça login novamente.");
        }
        socket.emit("forgot_password_success", res.message);
      } finally {
        socket._authInFlight = false;
      }
    });

    // 3.2. Confirmar E-mail (bloqueado em manutenção + rate-limited + anti-XSS)
    safeOn("auth_confirm_email", async ({ identifier, code } = {}) => {
      const maint = getServerStatus();
      if (maint.offline) {
        return socket.emit("email_confirmed_error", maint.message);
      }
      if (!enforceLimit("auth_confirm_email", 4, 8, 60000, "email_confirmed_error")) return;
      if (hasUnsafeAuthChars(identifier) || (code && hasUnsafeAuthChars(code))) {
        return socket.emit("email_confirmed_error", "Dados inválidos.");
      }
      const res = await AuthManager.confirmEmail(identifier, code);
      if (!res.success) {
        socket.emit("email_confirmed_error", res.reason);
        return socket.emit("auth_error", res.reason);
      }
      socket.emit("email_confirmed_success", res.message);
    });

    // 4. Entrar no Jogo (Anti-Spoofing Estrito: Nunca aceita userId arbitrário do cliente)
    // Fase 3.5 (Item G): Regex de nome NÃO bloqueia join_game de personagens já existentes (apenas criação/rename)
    socket.on("join_game", async (payload = {}) => {
      if (socket._joinInFlight) return;
      socket._joinInFlight = true;
      try {
        if (gameEngine?.shuttingDown) {
          return socket.emit("join_error", "🔄 Servidor em atualização. Aguarde alguns segundos para reconectar.");
        }
        const { token, heroId, charName } = payload;
        // Identificação estritamente autoritativa via sessão verificada no banco (JWT + token_version + !is_banned)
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
        const maintJoin = getServerStatus();
        if (maintJoin.offline && !authPayload.isAdmin) {
          socket.emit("server_maintenance", { offline: true, message: maintJoin.message });
          return socket.emit("join_error", maintJoin.message);
        }
        authenticatedUser = authPayload;
        socket.data.userId = authPayload.userId;
        socket.data.isAdmin = Boolean(authPayload.isAdmin);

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
        if (!authPayload.isAdmin && VIP_HERO_IDS.has(normHeroId)) {
          const unlockedVip = await getUnlockedVipHeroesForUser(finalUserId);
          if (!unlockedVip.has(normHeroId)) {
            return socket.emit("join_error", `🔒 ${hero.name} requer VIP ativo ou Desbloqueio Permanente na Loja de Florins! Seu progresso está preservado.`);
          }
        }
        const charId = `char_${finalUserId}_${heroId}`;
        const trainRes = await db.execute({ sql: "SELECT flags FROM characters WHERE user_id = ?", args: [finalUserId] });
        const inActiveTraining = (trainRes.rows || []).some((r) => {
          try {
            const fl = JSON.parse(r.flags || "{}");
            return fl.crach_training && fl.crach_training.heroId === heroId && Date.now() < Number(fl.crach_training.endsAt || 0);
          } catch { return false; }
        });
        if (inActiveTraining) {
          return socket.emit("join_error", `Este herói está em treinamento com Crach an Craite! Entre com outro herói para resgatá-lo ao término.`);
        }

        return await withPlayerLock(finalUserId, async () => {
        const buildJoinSuccess = (p, mInfo, { reconnected = false } = {}) => ({
          ...(reconnected ? { reconnected: true } : {}),
          mapEpoch: Number(p.mapEpoch || 1),
          player: p.toSnapshot(),
          movementConfig: {
            baseSpeedScale: Number(gameData.settings?.get("base_speed_scale")) || CONFIG.MOVEMENT?.BASE_SPEED_SCALE || 1.1,
            moveSpeed: p.moveSpeed,
            speed: Math.round(p.baseSpeed)
          },
          skills: gameData.getSkillsForHero(p.heroId || heroId),
          inventory: p.inventory || [],
          chests: gameEngine.getChestsForMap(p.mapId),
          map: {
            id: mInfo.id,
            name: mInfo.name,
            version: mInfo.version,
            nativeWidth: mInfo.nativeWidth,
            nativeHeight: mInfo.nativeHeight,
            mapScale: mInfo.mapScale,
            map_scale: mInfo.mapScale,
            imageUrl: mInfo.imageUrl,
            imageVersion: mInfo.imageVersion,
            requiredSprites: collectRequiredSpritesForMap(mInfo),
            ...mInfo.data
          }
        });

        // B2: Escoa eventual save pendente antes de carregar o personagem do banco
        await PersistenceManager.flushPendingSave(charId);

        // Fase 5 (5.12): Verifica combat-log ANTES de derrubar/limpar sessões antigas
        let existingCombatLogEntry = null;
        for (const [oldSid, existingP] of gameEngine.players.entries()) {
          if (existingP.id === charId && existingP.isCombatLogging) {
            existingCombatLogEntry = { oldSid, player: existingP };
            break;
          }
        }
        if (existingCombatLogEntry) {
          const restored = existingCombatLogEntry.player;
          if (restored.combatLogTimer) {
            clearTimeout(restored.combatLogTimer);
            restored.combatLogTimer = null;
          }
          restored.isCombatLogging = false;
          gameEngine.players.delete(existingCombatLogEntry.oldSid);
          gameEngine.resetPlayerAoi(existingCombatLogEntry.oldSid);
          const oldCombatSock = io.sockets.sockets.get(existingCombatLogEntry.oldSid);
          if (oldCombatSock && oldCombatSock.id !== socket.id) {
            try {
              for (const r of Array.from(oldCombatSock.rooms || [])) {
                if (r !== oldCombatSock.id) oldCombatSock.leave(r);
              }
            } catch {}
          }
          restored.socketId = socket.id;
          restored.isAdmin = !!authPayload.isAdmin;
          restored.mapEpoch = Number(restored.mapEpoch || 1) + 1;
          if (socket.disconnected) {
            await PersistenceManager.setCharacterOnline(charId, false).catch(() => {});
            return;
          }
          gameEngine.addPlayer(socket.id, restored);
          currentPlayer = restored;
          restored.isLoadingMap = true;
          restored.mapLoadStartedAt = Date.now();
          socket.join(restored.mapId);
          const restoredMap = gameEngine.mapManager.getMapStrict(restored.mapId) || gameEngine.mapManager.getDefaultMap();
          socket.emit("join_success", buildJoinSuccess(restored, restoredMap, { reconnected: true }));
          const restoredReady = gameEngine.buildMapReadyPayload(restored.mapId, restored);
          if (restoredReady) socket.emit("map_ready_payload", restoredReady);
          const restoredManifest = gameEngine.buildMapSyncManifest(restored.mapId, restored);
          if (restoredManifest) socket.emit("map_sync_manifest", restoredManifest);
          return;
        }

        // B5: Limpa sessão anterior no mesmo socket ANTES de carregar do banco (evita rollback de progresso)
        if (currentPlayer) {
          socket.leave(currentPlayer.mapId);
          await gameEngine.removePlayer(socket.id);
          currentPlayer = null;
        }

        // Bloqueio unificado de Duplo Login / Multi-Aba: salva e derruba sessão antiga da mesma conta/personagem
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
            } catch {}
            const oldSock = io.sockets.sockets.get(oldSid);
            if (oldSock) {
              try {
                for (const r of Array.from(oldSock.rooms || [])) {
                  if (r !== oldSock.id) oldSock.leave(r);
                }
              } catch {}
              const dupMsg = "Sua conta foi conectada em outra aba/dispositivo.";
              oldSock.emit("kicked", dupMsg);
              oldSock.emit("auth_error", dupMsg);
              oldSock.emit("force_disconnect", { reason: dupMsg });
              oldSock.emit("system_event", { category: "system", text: dupMsg });
              oldSock.emit("session_replaced", { reason: dupMsg });
              oldSock.disconnect(true);
            }
            gameEngine.resetPlayerAoi(oldSid);
            await gameEngine.removePlayer(oldSid);
          }
        }

        const defaultMap = gameEngine.mapManager.getMapStrict("pomarbranco") || (gameEngine.mapManager.getDefaultMap ? gameEngine.mapManager.getDefaultMap() : null);
        const defaultMapId = "pomarbranco";
        // Fase 3.6 (Item C): Carrega personagem + inventário em 1 único db.batch (1 round-trip)
        const loadedBundle = await AuthManager.loadCharacterWithInventory(charId, finalUserId);
        let charRow = loadedBundle.charRow;
        let preloadedInventory = loadedBundle.inventory;
        let targetMapId = (charRow && charRow.map_id && charRow.map_id !== "drakkar" && !charRow.map_id.startsWith("map_parallax") && !(String(charRow.map_id).startsWith("inst_conj_") && !gameEngine.conjunctionInstances.has(charRow.map_id)) && gameEngine.mapManager.getMapStrict(charRow.map_id)) ? charRow.map_id : defaultMapId;

        // 1.6 Teleporte rápido via ?testMap=ID_DO_MAPA restrito estritamente a administradores
        const testMapObj = (payload.testMap && authPayload.isAdmin) ? gameEngine.mapManager.getMapStrict(payload.testMap) : null;
        const allowTestMap = Boolean(testMapObj);
        if (allowTestMap) {
          targetMapId = testMapObj.id;
        }

        const mapInfo = gameEngine.mapManager.getMapStrict(targetMapId) || defaultMap;

        // Ponto de spawn inicial seguro dentro de Safe Zone / área válida do mapa (sem sobrepor outro jogador)
        const freeStart = await waitAndResolveSafeZoneSpawn({
          mapManager: gameEngine.mapManager,
          map: mapInfo,
          playersMap: gameEngine.players,
          socket
        });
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

          // Se o personagem já existe no banco, atualiza imediatamente para o mapa de teste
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
          // Identidade sempre pelo username da conta (todos os jogadores compartilham os 23 heróis canônicos)
          const initialCharName = String(authPayload.username || authenticatedUser?.username || hero.name || "Bruxo").trim();

          const createTx = await db.transaction("write");
          try {
            await createTx.execute({
              sql: `INSERT INTO characters 
                    (id, user_id, hero_id, name, level, experience, current_hp, max_hp, current_energy, max_energy, pos_x, pos_y, map_id, gold)
                    VALUES (?, ?, ?, ?, 1, 0, ?, ?, ?, ?, ?, ?, ?, 50)`,
              args: [charId, finalUserId, heroId, initialCharName, hero.base_hp, hero.base_hp, hero.base_energy, hero.base_energy, startPosX, startPosY, targetMapId]
            });
            await createTx.commit();
          } catch (createErr) {
            await createTx.rollback().catch(() => {});
            if (String(createErr?.message || "").includes("UNIQUE") && String(createErr?.message || "").includes("characters.name")) {
              await db.execute({
                sql: `INSERT INTO characters 
                      (id, user_id, hero_id, name, level, experience, current_hp, max_hp, current_energy, max_energy, pos_x, pos_y, map_id, gold)
                      VALUES (?, ?, ?, ?, 1, 0, ?, ?, ?, ?, ?, ?, ?, 50)
                      ON CONFLICT(id) DO NOTHING`,
                args: [charId, finalUserId, heroId, `${initialCharName} (${heroId})`, hero.base_hp, hero.base_hp, hero.base_energy, hero.base_energy, startPosX, startPosY, targetMapId]
              });
            } else {
              throw createErr;
            }
          }
          await PersistenceManager.grantInitialEquipment(charId, hero).catch((eqErr) => {
            console.warn(`[Join] Aviso ao conceder equipamento inicial (${charId}):`, eqErr?.message);
          });
          preloadedInventory = await PersistenceManager.getInventory(charId);

          charRow = {
            id: charId,
            user_id: finalUserId,
            hero_id: heroId,
            name: initialCharName,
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

        // Fase 2 (Item 2.8): Fallback seguro se characters.map_id não existir mais (sem resetar posição válida salva)
        if (!gameEngine.mapManager.getMapStrict(charRow.map_id)) {
          charRow.map_id = defaultMapId;
          charRow.pos_x = startPosX;
          charRow.pos_y = startPosY;
          await db.execute({
            sql: "UPDATE characters SET map_id = ?, pos_x = ?, pos_y = ? WHERE id = ?",
            args: [charRow.map_id, charRow.pos_x, charRow.pos_y, charRow.id]
          }).catch(() => {});
        }

        const activeMapInfo = gameEngine.mapManager.getMapStrict(charRow.map_id) || mapInfo;
        const mapMaxW = (activeMapInfo.width && activeMapInfo.width > 200) ? activeMapInfo.width : ((activeMapInfo.data?.width || 32) * 32);
        const mapMaxH = (activeMapInfo.height && activeMapInfo.height > 200) ? activeMapInfo.height : ((activeMapInfo.data?.height || 24) * 32);

        let finalPosX = Number(charRow.pos_x);
        let finalPosY = Number(charRow.pos_y);
        const hasSafeZones = Array.isArray(activeMapInfo?.safeZones) && activeMapInfo.safeZones.length > 0;
        const inSafeZone = hasSafeZones ? Boolean(gameEngine.mapManager?.isInSafeZone?.(charRow.map_id, finalPosX, finalPosY)) : true;
        const posInvalid = !Number.isFinite(finalPosX) || !Number.isFinite(finalPosY)
          || finalPosX < 16 || finalPosX >= mapMaxW - 16 || finalPosY < 16 || finalPosY >= mapMaxH - 16
          || Boolean(gameEngine.mapManager?.isBlocked?.(charRow.map_id, finalPosX, finalPosY))
          || !inSafeZone;
        if (posInvalid) {
          const safePos = await waitAndResolveSafeZoneSpawn({
            mapManager: gameEngine.mapManager,
            map: activeMapInfo,
            playersMap: gameEngine.players,
            excludePlayerId: charRow.id,
            socket
          });
          finalPosX = safePos.x;
          finalPosY = safePos.y;
          charRow.pos_x = finalPosX;
          charRow.pos_y = finalPosY;
          await db.execute({
            sql: "UPDATE characters SET pos_x = ?, pos_y = ? WHERE id = ?",
            args: [finalPosX, finalPosY, charRow.id]
          }).catch(console.error);
        }

        // B5: Checagem anti-fantasma imediatamente antes de criar/adicionar Player (zero await entre checagem e addPlayer)
        if (socket.disconnected) {
          await PersistenceManager.setCharacterOnline(charId, false).catch(() => {});
          return;
        }

        const player = new Player({
          id: charRow.id,
          socketId: socket.id,
          userId: finalUserId,
          username: authPayload.username || authenticatedUser?.username || charRow.name,
          name: charRow.name,
          heroId: heroId,
          x: finalPosX,
          y: finalPosY,
          mapId: charRow.map_id,
          hp: charRow.current_hp,
          energy: charRow.current_energy,
          level: charRow.level,
          exp: charRow.experience,
          gold: Number.isFinite(Number(charRow.gold)) ? Number(charRow.gold) : 50,
          flags: charRow.flags || "{}",
          preloadedInventory: preloadedInventory || [],
          gameEngine: gameEngine
        });
        player.gameEngine = gameEngine;
        player.isAdmin = !!authPayload.isAdmin;
        player.spawnProtectionUntil = Date.now() + 5000;
        await syncPlayerVipAndSkins(player);
        // A9: Garante que nenhum jogador entre preso com HP <= 0
        if (!Number.isFinite(player.hp) || player.hp <= 0) {
          const safeSpawn = resolveSafeSpawn(gameEngine.mapManager, activeMapInfo, null, {
            activePlayers: Array.from(gameEngine.players.values()),
            excludePlayerId: player.id
          });
          player.x = safeSpawn.x;
          player.y = safeSpawn.y;
          player.hp = Math.max(1, Math.round(player.maxHp * 0.25));
          player.isDead = false;
        }
        const pendingDjinnExp = Number(player.flags?.pending_djinn_exp || 0);
        if (pendingDjinnExp > 0) {
          delete player.flags.pending_djinn_exp;
          player.addExp(pendingDjinnExp);
        }

        player.inventory = preloadedInventory || [];
        // Sincroniza Pacto de O'Dimm da conta (user_id) caso tenha sido aceito em outro herói
        if (player.userId && !player.flags?.gaunter_quest) {
          try {
            const accRows = (await db.execute({ sql: "SELECT flags FROM characters WHERE user_id = ?", args: [player.userId] })).rows || [];
            for (const ar of accRows) {
              if (!ar?.flags) continue;
              const fl = JSON.parse(ar.flags || "{}");
              if (fl?.gaunter_quest) {
                player.flags = player.flags || {};
                player.flags.gaunter_quest = fl.gaunter_quest;
                player.markDirty?.("flags");
                break;
              }
            }
          } catch {}
        }
        // Auto-inicia a Missão 1 do Tutorial (Primeiro Passo) se ainda não concluído
        if (player.flags?.tutorial_completed !== true) {
          try {
            const tutRes = await db.execute({
              sql: "SELECT quest_id FROM character_quests WHERE character_id = ? AND quest_id LIKE 'q_tut_%' LIMIT 1",
              args: [player.id]
            });
            if (!tutRes.rows?.length) {
              await db.execute({
                sql: `INSERT OR IGNORE INTO character_quests (id, character_id, quest_id, status, progress, target_count)
                      VALUES (?, ?, 'q_tut_1', 'active', 1, 1)`,
                args: [`cq_${player.id}_q_tut_1`, player.id]
              });
            }
          } catch (tutErr) {
            console.warn("[Tutorial] Aviso ao auto-iniciar q_tut_1:", tutErr?.message);
          }
        }
        player.recalculateStats();
        if (Number(player.flags?.max_unlocked_level || 1) !== Number(player.level || 1)) {
          await syncCharacterProgression(player.id, player.level, {
            livePlayer: player,
            io: null,
            exp: player.exp,
            healFull: false
          });
        }
        currentPlayer = player;
        player.isLoadingMap = true;
        player.mapLoadStartedAt = Date.now();
        gameEngine.resetPlayerAoi(socket.id);
        gameEngine.addPlayer(socket.id, player);
        socket.join(player.mapId);
        PersistenceManager.setCharacterOnline(player.id, true).catch(() => {});

        socket.emit("join_success", buildJoinSuccess(player, mapInfo));
        const joinReadyPayload = gameEngine.buildMapReadyPayload(player.mapId, player);
        if (joinReadyPayload) socket.emit("map_ready_payload", joinReadyPayload);
        const joinManifest = gameEngine.buildMapSyncManifest(player.mapId, player);
        if (joinManifest) socket.emit("map_sync_manifest", joinManifest);
        await checkAndGrantKaenHologram(player, socket).catch(() => {});
        if (gameEngine?.getHuntEventState) {
          const heSt = gameEngine.getHuntEventState();
          if (heSt.status === "lobby" || heSt.status === "active") {
            socket.emit("hunt_event_banner", {
              status: heSt.status,
              lobbyEndsAt: heSt.lobbyEndsAt,
              endsAt: heSt.endsAt,
              message: heSt.status === "lobby"
                ? `🏹 EVENTO DE CAÇADA (Lv. 150) aberto (${heSt.lobbyRemainingSec}s)!`
                : `🏹 CAÇADA LV. 150 ATIVA! Restantes: ${heSt.remainingMonsters}/${heSt.totalMonsters}`
            });
            if (player.mapId === heSt.mapId) {
              gameEngine.huntEvent.participants.add(player.id);
              socket.emit("hunt_event_state", heSt);
            }
          }
        }
        });
      } catch (err) {
        console.error("[Join] Erro ao entrar no jogo:", err);
        socket.emit("join_error", "Erro ao carregar personagem no banco.");
      } finally {
        socket._joinInFlight = false;
      }
    });

    // 5. Movimentação Autoritativa (Token Bucket + Sliding X/Y + Reconciliação com throttle de 100ms)
    safeOn("player_move_input", (targetPos = {}) => {
      if (!currentPlayer || currentPlayer.hp <= 0) return;
      if (currentPlayer.isLoadingMap && currentPlayer.mapLoadStartedAt > 0 && (Date.now() - currentPlayer.mapLoadStartedAt) <= 15000) return;
      if (currentPlayer.slimeRootUntil && Date.now() < currentPlayer.slimeRootUntil) {
        socket.emit("correct_position", { x: currentPlayer.x, y: currentPlayer.y, reason: "slime_root" });
        return;
      }

      const { x, y, seq } = targetPos || {};
      const prevX = currentPlayer.x;
      const prevY = currentPlayer.y;
      const res = currentPlayer.validateAndMove(x, y);
      if (!res.extremeTeleport && !res.rateLimited && Number.isFinite(Number(seq))) {
        currentPlayer.lastMoveSeq = Number(seq);
      }
      if (res.valid) {
        if (currentPlayer._gatheringActive && Math.hypot(currentPlayer.x - prevX, currentPlayer.y - prevY) > 4) {
          gameEngine.gatheringSystem?.cancel(currentPlayer.id, "Coleta cancelada ao se mover.");
        }
        if (currentPlayer._supportHealChannel && (Math.hypot(currentPlayer.x - currentPlayer._supportHealChannel.startX, currentPlayer.y - currentPlayer._supportHealChannel.startY) > 6 || Math.hypot(currentPlayer.x - prevX, currentPlayer.y - prevY) > 1)) {
          gameEngine.cancelSupportHeal(currentPlayer, "Cura cancelada! Você precisa permanecer parado por 10 segundos.");
        }
      }
      if (!res.valid && (res.extremeTeleport || res.collision)) {
        const now = Date.now();
        if (!socket._lastCorrectPosAt || (now - socket._lastCorrectPosAt) >= 120) {
          socket._lastCorrectPosAt = now;
          socket.emit("correct_position", {
            x: currentPlayer.x,
            y: currentPlayer.y,
            reason: res.extremeTeleport ? "speed" : "collision",
            ...(seq !== undefined ? { seq } : {})
          });
        }
        if (res.extremeTeleport) {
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

    // Ferramentas GM/Admin Blindadas (Validação estrita de sessão + banco role/is_admin = 1)
    const verifyStrictAdminInDb = async (actionName) => {
      const uid = authenticatedUser?.userId || currentPlayer?.userId;
      const ip = socket.handshake?.headers?.["x-forwarded-for"] || socket.handshake?.address || "unknown";
      if (!uid || !authenticatedUser?.isAdmin || !currentPlayer?.isAdmin) {
        await db.execute({
          sql: "INSERT INTO security_logs (id, user_id, event_type, details, ip_address) VALUES (?, ?, 'admin_forbidden_attempt', ?, ?)",
          args: [`sec_${crypto.randomUUID()}`, uid || null, `403 Blocked: ${actionName}`, String(ip).slice(0, 80)]
        }).catch(() => {});
        socket.emit("gm_action_error", { status: 403, error: "403 Forbidden: Acesso restrito ao Administrador." });
        return false;
      }
      const r = await db.execute({ sql: "SELECT id, is_admin FROM users WHERE id = ? LIMIT 1", args: [uid] });
      if (!r.rows?.length || Number(r.rows[0].is_admin) !== 1) {
        await db.execute({
          sql: "INSERT INTO security_logs (id, user_id, event_type, details, ip_address) VALUES (?, ?, 'admin_forbidden_attempt', ?, ?)",
          args: [`sec_${crypto.randomUUID()}`, uid, `403 DB mismatch: ${actionName}`, String(ip).slice(0, 80)]
        }).catch(() => {});
        socket.emit("gm_action_error", { status: 403, error: "403 Forbidden: Conta não autorizada no banco." });
        return false;
      }
      return true;
    };

    safeOn("gm_adjust_level", async ({ targetPlayerId, delta } = {}) => {
      if (!(await verifyStrictAdminInDb("gm_adjust_level"))) return;
      const d = Number(delta) >= 0 ? 1 : -1;
      let target = null;
      if (targetPlayerId) {
        for (const p of gameEngine.players.values()) {
          if (p.id === targetPlayerId) { target = p; break; }
        }
      }
      if (!target) target = currentPlayer;
      if (!target) return;
      const nextLvl = Math.max(1, Math.min(99, Number(target.level || 1) + d));
      await syncCharacterProgression(target.id, nextLvl, {
        livePlayer: target,
        io: gameEngine.io,
        exp: 0,
        healFull: true
      });
      if (target.socketId) {
        gameEngine.io.to(target.socketId).emit("system_event", { category: "system", text: `👑 GM ajustou o nível de ${target.username || target.name} para Lv.${nextLvl}.` });
      }
      if (target !== currentPlayer) {
        socket.emit("system_event", { category: "system", text: `👑 Nível de ${target.username || target.name} atualizado para Lv.${nextLvl}.` });
      }
    });

    safeOn("gm_set_gold", async ({ targetPlayerId, gold } = {}) => {
      if (!(await verifyStrictAdminInDb("gm_set_gold"))) return;
      const parsedGold = Math.floor(Number(gold));
      if (!Number.isFinite(parsedGold) || parsedGold < 0 || parsedGold > 999999999) {
        return socket.emit("gm_action_error", { status: 400, error: "Valor de Coroas inválido." });
      }
      let target = null;
      if (targetPlayerId) {
        for (const p of gameEngine.players.values()) {
          if (p.id === targetPlayerId) { target = p; break; }
        }
      }
      if (!target) target = currentPlayer;
      if (!target) return;
      target.gold = parsedGold;
      target.markDirty?.("gold");
      await db.execute({
        sql: "UPDATE characters SET gold = ? WHERE id = ?",
        args: [parsedGold, target.id]
      });
      if (target.socketId) {
        gameEngine.io.to(target.socketId).emit("inventory_data", { items: target.inventory, gold: target.gold });
        gameEngine.io.to(target.socketId).emit("self_stats", target.toSelfStats());
        gameEngine.io.to(target.socketId).emit("system_event", { category: "system", text: `👑 GM definiu o saldo de ${target.username || target.name} para ${parsedGold} Coroas.` });
      }
      if (target !== currentPlayer) {
        socket.emit("system_event", { category: "system", text: `👑 Saldo de ${target.username || target.name} definido para ${parsedGold} Coroas.` });
      }
    });

    // Salto de emergência para destravar colisão (bloqueado em combate/Arena/World Boss/Barão + cooldown 10s)
    safeOn("player_unstuck_jump", () => {
      if (!currentPlayer || currentPlayer.hp <= 0 || currentPlayer.isDead) return;
      if (currentPlayer.slimeRootUntil && Date.now() < currentPlayer.slimeRootUntil) {
        return socket.emit("system_event", { category: "system", text: "Você está preso na gosma! Aguarde a paralisia acabar." });
      }
      if (
        currentPlayer.arenaRoomId ||
        currentPlayer._inBaraoDuel ||
        getCombatLockRemainingSec(currentPlayer) > 0 ||
        gameEngine.activeWorldBosses?.has(currentPlayer.mapId)
      ) {
        return socket.emit("system_event", { category: "system", text: "⛔ Não é possível usar Destravar durante combate, Arena, duelo ou World Boss." });
      }
      const now = Date.now();
      if (currentPlayer._lastUnstuckJump && now - currentPlayer._lastUnstuckJump < 10000) return;
      const safePos = gameEngine.mapManager?.findNearestWalkableTile(currentPlayer.mapId, currentPlayer.x, currentPlayer.y, 160);
      if (
        !safePos ||
        !Number.isFinite(safePos.x) ||
        !Number.isFinite(safePos.y) ||
        gameEngine.mapManager?.isBlocked?.(currentPlayer.mapId, safePos.x, safePos.y)
      ) {
        return;
      }
      currentPlayer._lastUnstuckJump = now;
      currentPlayer.x = safePos.x;
      currentPlayer.y = safePos.y;
      currentPlayer.lastMoveTime = now;
      socket.emit("correct_position", { x: safePos.x, y: safePos.y });
    });

    // 5.1 Viagem Rápida pelo Mapa do Continente (Fast Travel)
    const getCombatLockRemainingSec = (player) => {
      if (!player) return 0;
      const now = Date.now();
      // Se algum monstro vivo no mesmo mapa estiver com aggro ativo no jogador, renova lastCombatTime
      for (const mon of gameEngine.monsters.values()) {
        if (mon.mapId === player.mapId && mon.state !== "DEAD" && mon.targetPlayerId === player.id) {
          player.lastCombatTime = now;
          break;
        }
      }
      const elapsed = now - (player.lastCombatTime || 0);
      if (elapsed < 8000) {
        return Math.max(1, Math.ceil((8000 - elapsed) / 1000));
      }
      return 0;
    };

    const checkAndGrantKaenHologram = async (player, sock) => {
      if (!player?.id) return false;
      const prog = await getKaenHologramProgress(player);
      if (prog.completedCount < prog.totalRequired) return false;
      const alreadyInv = (player.inventory || []).some((i) => i.item_id === "holograma_kaen_glahel" && Number(i.quantity || 0) >= 1);
      const alreadyFlag = Number(player.flags?.has_kaen_hologram || 0) === 1;
      if (alreadyInv && alreadyFlag) return false;

      if (!alreadyInv) {
        const addRes = await PersistenceManager.addItemToInventory(
          player.id,
          "holograma_kaen_glahel",
          1,
          player.maxInventorySlots || 60,
          { skipLock: true }
        );
        if (!addRes?.success) {
          await db.execute({
            sql: `INSERT INTO mail (id, to_character_id, from_name, subject, body, gold, items, expires_at)
                  VALUES (?, ?, 'Kaen Glahel', 'Holograma de Kaen Glahel', 'Seu alforje estava cheio! Resgate o Holograma de Kaen Glahel aqui.', 0, ?, datetime('now', '+30 days'))`,
            args: [`mail_${crypto.randomUUID()}`, player.id, JSON.stringify([{ itemId: "holograma_kaen_glahel", qty: 1 }])]
          }).catch(() => {});
        }
        player.inventory = await PersistenceManager.getInventory(player.id);
      }
      player.flags = player.flags || {};
      player.flags.has_kaen_hologram = 1;
      player.markDirty?.("flags");
      await db.execute({
        sql: "UPDATE characters SET flags = ? WHERE id = ?",
        args: [JSON.stringify(player.flags), player.id]
      }).catch(() => {});

      sock?.emit("inventory_data", { items: player.inventory, gold: player.gold });
      sock?.emit("self_stats", player.toSelfStats());
      sock?.emit("kaen_hologram_granted", {
        message: "✨ Você concluiu todas as missões do Pomar Branco e recebeu o Holograma de Kaen Glahel! O Capítulo 6 (DLC Autoral) foi desbloqueado!"
      });
      sock?.emit("system_event", {
        category: "quest",
        text: "✨ Você concluiu todas as missões do Pomar Branco e recebeu o Holograma de Kaen Glahel! O Capítulo 6 (DLC Autoral) foi desbloqueado!"
      });
      return true;
    };

    const doFastTravel = async (targetMapId, { bypassCombatCheck = false, bypassUnlockCheck = false, allowLeaveConjunction = false, allowPvpInstance = false, preferredTile = null } = {}) => {
      if (!currentPlayer) return;
      if (!allowLeaveConjunction && String(currentPlayer.mapId || "").startsWith("inst_conj_")) {
        socket.emit("fast_travel_error", "Você está em uma Instância de Conjunção. Derrote o Boss ou vote na bandeira de desistência para sair.");
        return;
      }
      if (!allowPvpInstance && (currentPlayer.pvpDuelRoomId || String(currentPlayer.mapId || "").startsWith("pvp_beauclair_"))) {
        socket.emit("fast_travel_error", "Você está em um duelo na Arena PVP! Use Render-se ou finalize o duelo para sair.");
        return;
      }
      if (currentPlayer.hp <= 0 || currentPlayer.isDead) {
        socket.emit("fast_travel_error", "💀 Você não pode viajar enquanto estiver derrotado!");
        return;
      }
      if (currentPlayer.arenaRoomId && !bypassCombatCheck) {
        socket.emit("fast_travel_error", "⚔️ Não é possível usar Viagem Rápida durante uma partida na Arena!");
        return;
      }

      const isPomarOrSafe = currentPlayer.mapId === "pomarbranco"
        || Boolean(gameEngine?.mapManager?.isInSafeZone?.(currentPlayer.mapId, currentPlayer.x, currentPlayer.y));
      if (isPomarOrSafe) {
        currentPlayer.inCombat = false;
        currentPlayer.lastCombatTime = 0;
        bypassCombatCheck = true;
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

      const targetMap = gameEngine.mapManager.getMapStrict(targetMapId);
      if (!targetMap) {
        socket.emit("fast_travel_error", "Mapa de destino não encontrado no Continente.");
        return;
      }
      const isAdmin = Boolean(authenticatedUser?.isAdmin || currentPlayer?.isAdmin);
      // 1.6 Mapas de teste (is_test_only) só podem ser acessados por administradores (exceto instância PVP autorizada)
      if (targetMap.isTestOnly && !isAdmin && !allowPvpInstance) {
        socket.emit("fast_travel_error", "Este mapa é restrito à área de testes da administração.");
        return;
      }
      if (!isAdmin && !bypassUnlockCheck) {
        const isDlcMap = targetMap.data?.chapter === 6 || String(targetMapId).startsWith("dlc_");
        if (isDlcMap) {
          if (Number(currentPlayer?.level || 1) < 50) {
            socket.emit("fast_travel_error", "🔒 O Capítulo 6 (Mapa Extra DLC) requer no mínimo Nível 50!");
            return;
          }
          if (!hasKaenHologram(currentPlayer)) {
            const kp = await getKaenHologramProgress(currentPlayer);
            socket.emit("fast_travel_error", `🔒 Faltam ${kp.missingCount}/${kp.totalRequired} missões do Pomar Branco para obter o Holograma de Kaen Glahel!`);
            return;
          }
        }
        const baseOpen = new Set(["pomarbranco", "encruzilhadadopomar"]);
        const unlocked = new Set(Array.isArray(currentPlayer?.flags?.unlocked_maps) ? currentPlayer.flags.unlocked_maps : []);
        if (targetMapId === "dlc_daevon_kaedwen" && Number(currentPlayer?.level || 1) >= 50 && hasKaenHologram(currentPlayer)) {
          unlocked.add("dlc_daevon_kaedwen");
        }
        if (!baseOpen.has(targetMapId) && !unlocked.has(targetMapId)) {
          const lockMsg = String(targetMapId).startsWith("dlc_")
            ? "🔒 Mapa DLC bloqueado! Requisito mínimo Lv 50, Holograma de Kaen Glahel e conclusão da fase anterior."
            : "🔒 Mapa bloqueado! Derrote o Boss anterior, entregue o contrato ao Vesemir e fale com Avallac'h em Pomar Branco.";
          socket.emit("fast_travel_error", lockMsg);
          return;
        }
      }

      const mapScale = Number(targetMap.mapScale || targetMap.data?.map_scale || 1.0);
      const safeZones = targetMap.safeZones || targetMap.data?.safeZones || targetMap.data?.safe_zones || [];
      let preferred = null;
      if (preferredTile && Number.isFinite(Number(preferredTile.x)) && Number.isFinite(Number(preferredTile.y))) {
        const px = Number(preferredTile.x);
        const py = Number(preferredTile.y);
        preferred = {
          x: Math.round((px > 120 ? px : px * 32 + 16) * mapScale),
          y: Math.round((py > 120 ? py : py * 32 + 16) * mapScale)
        };
      }
      if (!preferred && Array.isArray(safeZones) && safeZones.length > 0) {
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
          preferred = { x: Math.round(zx + zw * 0.5), y: Math.round(zy + zh * 0.5) };
          break;
        }
      }
      const resolvedSpawn = await waitAndResolveSafeZoneSpawn({
        mapManager: gameEngine.mapManager,
        map: targetMap,
        playersMap: gameEngine.players,
        excludePlayerId: currentPlayer.id,
        socket,
        preferred
      });
      const spawnX = resolvedSpawn.x;
      const spawnY = resolvedSpawn.y;

      const oldMapId = currentPlayer.mapId;
      const duelMonId = `barao_duel_${currentPlayer.id}`;
      if (gameEngine.monsters.has(duelMonId)) {
        gameEngine.monsters.delete(duelMonId);
        socket.emit("monster_despawned", { instanceId: duelMonId });
      }
      currentPlayer._inBaraoDuel = false;
      currentPlayer._baraoBet = 0;
      currentPlayer._baraoCheated = false;
      currentPlayer.buffs?.delete("necro_antiheal");

      socket.leave(oldMapId);
      io.to(oldMapId).emit("player_left", { id: currentPlayer.id });

      currentPlayer.mapId = targetMap.id;
      currentPlayer.mapEpoch = Number(currentPlayer.mapEpoch || 1) + 1;
      currentPlayer.isLoadingMap = true;
      currentPlayer.mapLoadStartedAt = Date.now();
      currentPlayer.x = spawnX;
      currentPlayer.y = spawnY;
      currentPlayer.spawnProtectionUntil = Date.now() + 5000;
      if (targetMap.id !== "pomarbranco") {
        gameEngine.cleanupLocalCowPunisher?.(currentPlayer.id);
      }
      gameEngine.resetPlayerAoi(socket.id);

      try {
        await db.execute({
          sql: "UPDATE characters SET map_id = ?, pos_x = ?, pos_y = ? WHERE id = ?",
          args: [targetMap.id, spawnX, spawnY, currentPlayer.id]
        });
      } catch (err) {
        console.error("[FastTravel] Erro ao persistir mapa:", err);
      }

      socket.join(targetMap.id);

      let requiredSprites = [];
      try {
        requiredSprites = collectRequiredSpritesForMap(targetMap);
      } catch (sprErr) {
        console.warn("[FastTravel] Aviso ao coletar requiredSprites:", sprErr.message);
      }

      socket.emit("fast_travel_success", {
        mapEpoch: Number(currentPlayer.mapEpoch || 1),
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
          requiredSprites,
          ...targetMap.data
        }
      });
      const readyPayload = gameEngine.buildMapReadyPayload(targetMap.id, currentPlayer);
      if (readyPayload) socket.emit("map_ready_payload", readyPayload);
      const syncManifest = gameEngine.buildMapSyncManifest(targetMap.id, currentPlayer);
      if (syncManifest) socket.emit("map_sync_manifest", syncManifest);

      // Dispara eventos autoritativos de entrada no mapa (MAP_ENTER)
      if (targetMap.data?.events) {
        for (const ev of targetMap.data.events) {
          if (ev.trigger === "MAP_ENTER" || ev.trigger === "ON_MAP_ENTER") {
            handleAuthoritativeEvent(ev, "map_enter");
          }
        }
      }
    };

    socket.on("player_unstuck", async () => {
      if (!currentPlayer) return;
      const now = Date.now();
      if (currentPlayer.slimeRootUntil && now < currentPlayer.slimeRootUntil) {
        return socket.emit("system_event", { category: "system", text: "Você está preso na gosma! Aguarde a paralisia acabar." });
      }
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

    safeOn("fast_travel_to_map", async ({ targetMapId } = {}) => {
      if (!targetMapId) return;
      await doFastTravel(targetMapId);
    });

    safeOn("fast_travel_with_scroll", async ({ targetMapId } = {}) => {
      if (!currentPlayer || !targetMapId) return;
      if (String(currentPlayer.mapId || "").startsWith("inst_conj_")) {
        return socket.emit("fast_travel_error", "Você está em uma Instância de Conjunção. Derrote o Boss ou vote na bandeira de desistência para sair.");
      }
      return withPlayerLock(currentPlayer.id, async () => {
        if (currentPlayer.hp <= 0 || currentPlayer.isDead) {
          return socket.emit("fast_travel_error", "💀 Você não pode usar o Pergaminho enquanto estiver derrotado!");
        }
        if (currentPlayer.arenaRoomId) {
          return socket.emit("fast_travel_error", "⚔️ Não é possível usar o Pergaminho dentro da Arena!");
        }
        // Bloqueia uso durante combate ativo contra Boss
        let inBossCombat = false;
        for (const mon of gameEngine.monsters.values()) {
          if (mon.mapId !== currentPlayer.mapId || mon.hp <= 0 || mon.state === "DEAD") continue;
          const isBossLike = Boolean(mon.isBoss || mon.template?.is_boss || mon.isWorldBoss);
          if (isBossLike && mon.targetPlayerId === currentPlayer.id) {
            inBossCombat = true;
            break;
          }
        }
        if (inBossCombat) {
          return socket.emit("fast_travel_error", "👑 Não é possível usar o Pergaminho de Viagem Rápida durante combate ativo contra um Boss!");
        }

        const targetMap = gameEngine.mapManager.getMapStrict(targetMapId);
        if (!targetMap) {
          return socket.emit("fast_travel_error", "Mapa de destino não encontrado.");
        }
        const isAdmin = Boolean(authenticatedUser?.isAdmin || currentPlayer?.isAdmin);
        if (targetMap.isTestOnly && !isAdmin) {
          return socket.emit("fast_travel_error", "Este mapa é restrito à administração.");
        }
        if (!isAdmin) {
          const isDlcMap = targetMap.data?.chapter === 6 || String(targetMapId).startsWith("dlc_");
          if (isDlcMap) {
            if (Number(currentPlayer.level || 1) < 50) {
              return socket.emit("fast_travel_error", "🔒 O Capítulo 6 (DLC) requer no mínimo Nível 50!");
            }
            if (!hasKaenHologram(currentPlayer)) {
              const kp = await getKaenHologramProgress(currentPlayer);
              return socket.emit("fast_travel_error", `🔒 Faltam ${kp.missingCount}/${kp.totalRequired} missões do Pomar Branco para obter o Holograma de Kaen Glahel!`);
            }
          }
          const unlockedSet = getUnlockedMapSetForPlayer(currentPlayer);
          unlockedSet.add("pomarbranco");
          if (!unlockedSet.has(targetMapId)) {
            return socket.emit("fast_travel_error", "🔒 Mapa de destino ainda bloqueado! Desbloqueie-o primeiro antes de usar o Pergaminho.");
          }
        }

        const invRes = await db.execute({
          sql: "SELECT id, quantity FROM inventory WHERE character_id = ? AND item_id = 'pergaminho_viagem_rapida' AND quantity >= 1 LIMIT 1",
          args: [currentPlayer.id]
        });
        const scrollRow = invRes.rows?.[0];
        if (!scrollRow) {
          return socket.emit("fast_travel_error", "📜 Você precisa de pelo menos 1x Pergaminho de Viagem Rápida no inventário!");
        }

        const updRes = Number(scrollRow.quantity) > 1
          ? await db.execute({ sql: "UPDATE inventory SET quantity = quantity - 1 WHERE id = ? AND quantity >= 1", args: [scrollRow.id] })
          : await db.execute({ sql: "DELETE FROM inventory WHERE id = ? AND quantity >= 1", args: [scrollRow.id] });
        if (Number(updRes.rowsAffected || 0) !== 1) {
          return socket.emit("fast_travel_error", "Falha ao consumir o Pergaminho de Viagem Rápida.");
        }

        currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
        socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
        socket.emit("system_event", { category: "system", text: `📜 1x Pergaminho de Viagem Rápida consumido. Teleportando para ${targetMap.name || targetMapId}...` });
        await doFastTravel(targetMapId, { bypassCombatCheck: true, bypassUnlockCheck: true });
      });
    });

    safeOn("kaen_hologram_teleport", async () => {
      if (!currentPlayer) return;
      const isAdmin = Boolean(authenticatedUser?.isAdmin || currentPlayer?.isAdmin);
      if (!isAdmin) {
        if (Number(currentPlayer.level || 1) < 50) {
          return socket.emit("fast_travel_error", "🔒 O Capítulo 6 (DLC Autoral) requer no mínimo Nível 50!");
        }
        if (!hasKaenHologram(currentPlayer)) {
          const kp = await getKaenHologramProgress(currentPlayer);
          return socket.emit("fast_travel_error", `🔒 Faltam ${kp.missingCount}/${kp.totalRequired} missões do Pomar Branco para obter o Holograma de Kaen Glahel!`);
        }
      }
      for (const mon of gameEngine.monsters.values()) {
        if (mon.mapId !== currentPlayer.mapId || mon.hp <= 0 || mon.state === "DEAD") continue;
        if ((mon.isBoss || mon.template?.is_boss || mon.isWorldBoss) && mon.targetPlayerId === currentPlayer.id) {
          return socket.emit("fast_travel_error", "👑 Não é possível usar o Holograma durante combate ativo contra um Boss!");
        }
      }
      await doFastTravel("dlc_daevon_kaedwen", { bypassCombatCheck: true, bypassUnlockCheck: true });
    });

    safeOn("join_hunt_event", async () => {
      if (!currentPlayer) return;
      if (String(currentPlayer.mapId || "").startsWith("inst_conj_")) {
        return socket.emit("fast_travel_error", "Você está em uma Instância de Conjunção. Derrote o Boss ou vote na bandeira de desistência para sair.");
      }
      const cfg = await gameEngine?.getHuntEventConfig?.();
      const minLevel = Number(cfg?.min_level ?? gameEngine?.huntEvent?.minLevel ?? 100);
      if (Number(currentPlayer.level || 1) < minLevel) {
        return socket.emit("fast_travel_error", `A Caçada Selvagem é um evento Endgame de grupo e exige Nível ${minLevel}+.`);
      }
      const heSt = gameEngine?.getHuntEventState?.();
      if (!heSt || (heSt.status !== "lobby" && heSt.status !== "active")) {
        return socket.emit("fast_travel_error", "🏹 Não há nenhum Evento de Caçada ativo no momento.");
      }
      gameEngine.huntEvent.participants.add(currentPlayer.id);
      await doFastTravel("mapa_cacada_wild_hunt", { bypassCombatCheck: true, bypassUnlockCheck: true });
      socket.emit("hunt_event_state", gameEngine.getHuntEventState());
    });

    safeOn("leave_hunt_event", async () => {
      if (!currentPlayer) return;
      await doFastTravel("pomarbranco", { bypassCombatCheck: true, bypassUnlockCheck: true });
    });

    // 5.2 Obter Personagens e Níveis do Jogador para Troca Rápida In-Game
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
        const unlockedVip = isAdminUser ? null : await getUnlockedVipHeroesForUser(uid);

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
            if (VIP_HERO_IDS.has(norm)) {
              return unlockedVip && unlockedVip.has(norm);
            }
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

    // 5.3 Trocar de Herói In-Game com Cooldown de 10 Segundos protegido por withPlayerLock
    safeOn("switch_hero_in_game", async ({ heroId } = {}) => {
      if (!currentPlayer) return;
      if (currentPlayer.pvpDuelRoomId || String(currentPlayer.mapId || "").startsWith("pvp_beauclair_")) {
        return socket.emit("switch_hero_error", "Não é possível trocar de personagem na Arena PVP!");
      }
      if (currentPlayer.arenaRoomId) {
        return socket.emit("switch_hero_error", "⚔️ Não é possível trocar de herói durante uma partida na Arena 3v3 de Drakkar!");
      }
      const tr = currentPlayer.flags?.crach_training;
      if (tr && tr.heroId === heroId && Date.now() < Number(tr.endsAt || 0)) {
        return socket.emit("switch_hero_error", `Este herói está em treinamento com Crach an Craite! Resgate-o ao término.`);
      }

      const lockedId = currentPlayer.id;
      return withPlayerLock(lockedId, async () => {
        try {
          if (!currentPlayer || currentPlayer.id !== lockedId || currentPlayer.hp <= 0) {
            return socket.emit("switch_hero_error", "Você precisa estar vivo e conectado para trocar de herói.");
          }

          const inSafeOrPomarSwitch = currentPlayer.mapId === "pomarbranco"
            || Boolean(gameEngine?.mapManager?.isInSafeZone?.(currentPlayer.mapId, currentPlayer.x, currentPlayer.y));
          if (inSafeOrPomarSwitch) {
            currentPlayer.inCombat = false;
            currentPlayer.lastCombatTime = 0;
          } else {
            const combatRemainingSec = getCombatLockRemainingSec(currentPlayer);
            if (combatRemainingSec > 0) {
              return socket.emit("switch_hero_error", `⚔️ Você não pode trocar de herói durante o combate! Aguarde ${combatRemainingSec}s.`);
            }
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
          if (!isAdminSwitch && VIP_HERO_IDS.has(normSwitchHero)) {
            const unlockedVip = await getUnlockedVipHeroesForUser(currentPlayer.userId);
            if (!unlockedVip.has(normSwitchHero)) {
              return socket.emit("switch_hero_error", `🔒 ${hero.name} requer VIP ativo ou Desbloqueio Permanente na Loja de Florins! Seu progresso está preservado.`);
            }
          }

          // B6: Salva progresso do herói atual antes de prosseguir e aborta se falhar
          const saved = await PersistenceManager.savePlayer(currentPlayer, { force: true });
          if (!saved?.ok) {
            return socket.emit("switch_hero_error", "Falha ao salvar o progresso do herói atual. Tente novamente.");
          }

          // Atualiza cooldown após validação/save
          currentPlayer.lastHeroSwitch = now;
          const oldCharId = currentPlayer.id;

          // 2. Executa TODOS os awaits de banco ANTES de mutar currentPlayer
          const userId = currentPlayer.userId;
          const charId = `char_${userId}_${heroId}`;
          let charRow = await AuthManager.loadCharacter(charId, userId);

          if (!charRow) {
            const safeHeroCharName = String(authenticatedUser?.username || currentPlayer.username || currentPlayer.name || "Bruxo").trim() || "Bruxo";
            try {
              await db.execute({
                sql: `INSERT INTO characters 
                      (id, user_id, hero_id, name, level, experience, current_hp, max_hp, current_energy, max_energy, pos_x, pos_y, map_id, gold)
                      VALUES (?, ?, ?, ?, 1, 0, ?, ?, ?, ?, ?, ?, ?, 50)
                      ON CONFLICT(id) DO NOTHING`,
                args: [charId, userId, heroId, safeHeroCharName, hero.base_hp, hero.base_hp, hero.base_energy, hero.base_energy, currentPlayer.x, currentPlayer.y, currentPlayer.mapId]
              });
            } catch (insErr) {
              if (String(insErr?.message || "").includes("UNIQUE") && String(insErr?.message || "").includes("characters.name")) {
                await db.execute({
                  sql: `INSERT INTO characters 
                        (id, user_id, hero_id, name, level, experience, current_hp, max_hp, current_energy, max_energy, pos_x, pos_y, map_id, gold)
                        VALUES (?, ?, ?, ?, 1, 0, ?, ?, ?, ?, ?, ?, ?, 50)
                        ON CONFLICT(id) DO NOTHING`,
                  args: [charId, userId, heroId, `${safeHeroCharName} (${heroId})`, hero.base_hp, hero.base_hp, hero.base_energy, hero.base_energy, currentPlayer.x, currentPlayer.y, currentPlayer.mapId]
                });
              } else {
                throw insErr;
              }
            }
            await PersistenceManager.grantInitialEquipment(charId, hero).catch(() => {});
            charRow = (await AuthManager.loadCharacter(charId, userId)) || {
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

          const newInventory = await PersistenceManager.getInventory(charRow.id);
          if (!currentPlayer || currentPlayer.id !== lockedId) return;

          // 3. Somente após todos os awaits: aplica estado do novo herói de forma síncrona
          currentPlayer.id = charRow.id;
          currentPlayer.username = currentPlayer.username || authenticatedUser?.username || charRow.name;
          currentPlayer.name = charRow.name || hero.name;
          currentPlayer.switchHero(heroId, charRow);
          currentPlayer.inventory = newInventory;
          if (currentPlayer.userId && !currentPlayer.flags?.gaunter_quest) {
            try {
              const accRows = (await db.execute({ sql: "SELECT flags FROM characters WHERE user_id = ?", args: [currentPlayer.userId] })).rows || [];
              for (const ar of accRows) {
                if (!ar?.flags) continue;
                const fl = JSON.parse(ar.flags || "{}");
                if (fl?.gaunter_quest) {
                  currentPlayer.flags = currentPlayer.flags || {};
                  currentPlayer.flags.gaunter_quest = fl.gaunter_quest;
                  currentPlayer.markDirty?.("flags");
                  break;
                }
              }
            } catch {}
          }
          currentPlayer.invalidatePassivesCache?.();
          await syncPlayerVipAndSkins(currentPlayer);
          currentPlayer.recalculateStats();
          db.execute({
            sql: "UPDATE characters SET pos_x = ?, pos_y = ?, map_id = ? WHERE id = ?",
            args: [Math.round(currentPlayer.x), Math.round(currentPlayer.y), currentPlayer.mapId, currentPlayer.id]
          }).catch(() => {});
        const pendingDjinnSwitchExp = Number(currentPlayer.flags?.pending_djinn_exp || 0);
        if (pendingDjinnSwitchExp > 0) {
          delete currentPlayer.flags.pending_djinn_exp;
          currentPlayer.addExp(pendingDjinnSwitchExp);
        }

        // Atualiza índice playersById e Grupo (Party) se o ID do personagem mudou
        if (oldCharId !== currentPlayer.id) {
          if (gameEngine.playersById?.get(oldCharId) === currentPlayer) {
            gameEngine.playersById.delete(oldCharId);
          }
          gameEngine.playersById?.set(currentPlayer.id, currentPlayer);

          if (gameEngine.partyReconnectTimers?.has(oldCharId)) {
            const oldGrace = gameEngine.partyReconnectTimers.get(oldCharId);
            gameEngine.partyReconnectTimers.delete(oldCharId);
            gameEngine.partyReconnectTimers.set(currentPlayer.id, oldGrace);
          }

          if (currentPlayer.partyId && gameEngine.parties.has(currentPlayer.partyId)) {
            const party = gameEngine.parties.get(currentPlayer.partyId);
            if (party.members.has(oldCharId)) {
              const orderedMembers = Array.from(party.members).map((id) => (id === oldCharId ? currentPlayer.id : id));
              party.members = new Set(orderedMembers);
            } else {
              party.members.add(currentPlayer.id);
            }
            if (party.leaderId === oldCharId) {
              party.leaderId = currentPlayer.id;
            }
            const partySnap = gameEngine.buildPartySnapshot(party);
            for (const memId of party.members) {
              const mp = gameEngine.findPlayerById(memId);
              if (mp) {
                io.to(mp.socketId).emit("party_update", partySnap);
              }
            }
          }
        }

        // 5. Obtém as habilidades exatas do novo herói
        const heroSkills = gameData.getSkillsForHero(heroId);

        // 6. Notifica o jogador local e reseta AOI para sincronizar sprite/nome novos para todos no mapa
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
        socket.emit("self_stats", currentPlayer.toSelfStats());

        // 7. Notifica todos no mapa para atualizar a renderização do sprite do jogador
        io.to(currentPlayer.mapId).emit("player_hero_switched", {
          id: currentPlayer.id,
          oldId: oldCharId,
          socketId: socket.id,
          userId: currentPlayer.userId,
          heroId: currentPlayer.heroId,
          heroName: currentPlayer.hero?.name || hero.name,
          spriteKey: hero.sprite_key || heroId,
          name: currentPlayer.username || currentPlayer.name,
          username: currentPlayer.username || currentPlayer.name,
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

    // 6. Lançamento de Habilidades (1 a 8)
    safeOn("player_cast_skill", ({ slot, targetData } = {}) => {
      if (currentPlayer) {
        const am = recordAndCheckAntiMacro(currentPlayer, "player_cast_skill", Date.now(), clientIp);
        if (am.suspicious) {
          if (currentPlayer._antiMacroThrottleUntil && Date.now() < currentPlayer._antiMacroThrottleUntil) return;
          currentPlayer._antiMacroThrottleUntil = Date.now() + am.throttleMs;
        }
      }
      if (currentPlayer?._gatheringActive) {
        gameEngine.gatheringSystem?.cancel(currentPlayer.id, "Coleta cancelada ao atacar.");
      }
      if (currentPlayer?._supportHealChannel) {
        gameEngine.cancelSupportHeal(currentPlayer, "Cura cancelada! Você precisa permanecer parado por 10 segundos.");
      }
      if (!currentPlayer || currentPlayer.hp <= 0) return;

      // Quebra proteção de renascimento ao atacar ou lançar habilidade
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
        const skillMetaObj = result.skillId ? gameData.skillsById?.get(result.skillId) : null;
        io.to(currentPlayer.mapId).emit("skill_executed", {
          playerId: currentPlayer.id,
          slot,
          skillId: result.skillId,
          skillName: result.skillName,
          animationId: result.animationId,
          vfx_override: skillMetaObj?.vfx_override || null,
          targetMode: skillMetaObj?.target_mode || null,
          range: skillMetaObj?.range ?? null,
          aoeRadius: skillMetaObj?.aoe_radius ?? null,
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

    // 6.1 Alternância de Postura / Modo Exclusivo do Herói ([Z]) — Cooldown obrigatório de 20s
    socket.on("player_toggle_stance", ({ stance } = {}) => {
      if (!currentPlayer || currentPlayer.hp <= 0 || currentPlayer.isDead) return;
      const now = Date.now();
      const COOLDOWN_MS = 20000;
      if (currentPlayer.lastStanceToggle && now - currentPlayer.lastStanceToggle < COOLDOWN_MS) {
        const remainingMs = COOLDOWN_MS - (now - currentPlayer.lastStanceToggle);
        const remSec = Math.ceil(remainingMs / 1000);
        socket.emit("stance_cooldown", { remainingMs, cooldownMs: COOLDOWN_MS });
        socket.emit("system_event", { category: "combat", text: `⏳ Aguarde ${remSec}s para alternar de modo novamente.` });
        return;
      }
      const nextStance = (stance === "mode_b" || stance === "silver" || stance === "strong") ? "mode_b" : "mode_a";
      currentPlayer.setStance(nextStance);
      const cfg = getHeroStanceConfig(currentPlayer.heroId, nextStance);
      socket.emit("self_stats", currentPlayer.toSelfStats());
      socket.emit("stance_cooldown", { remainingMs: COOLDOWN_MS, cooldownMs: COOLDOWN_MS });
      io.to(currentPlayer.mapId).emit("player_stance_changed", {
        playerId: currentPlayer.id,
        heroId: currentPlayer.heroId,
        stance: nextStance,
        stanceName: cfg.name,
        pro: cfg.pro || "",
        contra: cfg.contra || "",
        desc: cfg.desc || "",
        tint: cfg.tint,
        color: cfg.color,
        icon: cfg.icon
      });
    });

    // 7. Chat com Abas e Canais (Geral, Grupo, Guilda, Sussurro) + Rate-Limit + Escape HTML no servidor (#23)
    const escapeHtmlServer = (str) => String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");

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

      if (channel === "party") {
        if (!currentPlayer.partyId) {
          return socket.emit("system_event", { category: "system", text: "Você não pertence a nenhum grupo no momento." });
        }
        const party = gameEngine.parties.get(currentPlayer.partyId);
        if (!party) {
          return socket.emit("system_event", { category: "system", text: "Grupo não encontrado." });
        }
        for (const memberId of party.members) {
          const p = gameEngine.findPlayerById ? gameEngine.findPlayerById(memberId) : Array.from(gameEngine.players.values()).find((pl) => pl.id === memberId);
          if (p) {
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
        return;
      }

      // Canal Geral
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

    // 7.5 SISTEMA DE GRUPO (PARTY) E AMIGOS ONLINE
    safeOn("party_invite", ({ targetName } = {}) => {
      if (!currentPlayer || !targetName) return;
      const targetClean = String(targetName).trim().toLowerCase();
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

      partyInvites.set(targetPlayer.id, {
        fromCharId: currentPlayer.id,
        partyId: currentPlayer.partyId || null,
        expiresAt: Date.now() + 60000
      });

      io.to(targetPlayer.socketId).emit("party_invite_received", {
        fromName: currentPlayer.name,
        fromHero: currentPlayer.hero?.name || "Bruxo",
        fromLevel: currentPlayer.level,
        fromId: currentPlayer.id
      });

      socket.emit("system_event", { category: "system", text: `Convite de grupo enviado para "${targetPlayer.name}".` });
    });

    safeOn("party_accept", ({ fromId } = {}) => {
      if (!currentPlayer || !fromId) return;
      const invite = partyInvites.get(currentPlayer.id);
      if (!invite || invite.fromCharId !== fromId || Date.now() > invite.expiresAt) {
        partyInvites.delete(currentPlayer.id);
        return socket.emit("system_event", { category: "system", text: "Convite de grupo inválido ou expirado." });
      }
      partyInvites.delete(currentPlayer.id);

      const leaderPlayer = gameEngine.findPlayerById ? gameEngine.findPlayerById(fromId) : Array.from(gameEngine.players.values()).find((p) => p.id === fromId);
      if (!leaderPlayer) {
        return socket.emit("system_event", { category: "system", text: "O líder do grupo não está mais online." });
      }

      // Remove o jogador de qualquer grupo anterior antes de entrar no novo
      if (currentPlayer.partyId && gameEngine.parties.has(currentPlayer.partyId)) {
        const oldParty = gameEngine.parties.get(currentPlayer.partyId);
        oldParty.members.delete(currentPlayer.id);
        if (oldParty.members.size <= 1) {
          for (const remId of oldParty.members) {
            const remP = gameEngine.findPlayerById?.(remId);
            if (remP) {
              remP.partyId = null;
              io.to(remP.socketId).emit("party_update", []);
            }
          }
          gameEngine.parties.delete(currentPlayer.partyId);
        }
        currentPlayer.partyId = null;
      }

      let partyId = leaderPlayer.partyId;
      if (!partyId || !gameEngine.parties.has(partyId)) {
        partyId = `party_${crypto.randomUUID()}`;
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

      // Sincroniza estado da party para todos os membros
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

    socket.on("party_leave", () => {
      if (!currentPlayer || !currentPlayer.partyId) return;
      const partyId = currentPlayer.partyId;
      const party = gameEngine.parties.get(partyId);
      if (party) {
        party.members.delete(currentPlayer.id);
        currentPlayer.partyId = null;

        if (party.members.size <= 1) {
          // Desfaz a party se sobrou apenas 1 ou nenhum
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
          // Se o líder saiu, passa liderança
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

    // Transferência direta de itens entre membros do mesmo grupo (lock ordenado + transação única + auditoria)
    socket.on("party_transfer_item", async ({ inventoryId, targetPlayerId }) => {
      if (!currentPlayer || currentPlayer.isDead || !inventoryId || !targetPlayerId || targetPlayerId === currentPlayer.id) return;
      const [firstId, secondId] = [String(currentPlayer.id), String(targetPlayerId)].sort();
      return withPlayerLock(firstId, () => withPlayerLock(secondId, async () => {
        if (!currentPlayer.partyId || !gameEngine.parties.has(currentPlayer.partyId)) {
          return socket.emit("system_event", { category: "system", text: "Você precisa pertencer a um grupo para transferir itens." });
        }

        const party = gameEngine.parties.get(currentPlayer.partyId);
        if (!party.members.has(targetPlayerId)) {
          return socket.emit("system_event", { category: "system", text: "O destinatário não faz parte do seu grupo." });
        }

        let targetPlayer = null;
        for (const p of gameEngine.players.values()) {
          if (p.id === targetPlayerId) {
            targetPlayer = p;
            break;
          }
        }

        if (!targetPlayer) {
          return socket.emit("system_event", { category: "system", text: "O aliado do grupo está offline no momento." });
        }

        try {
          currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
          const itemRow = (currentPlayer.inventory || []).find(i => i.id === inventoryId);
          if (!itemRow) {
            return socket.emit("system_event", { category: "system", text: "Item não encontrado no seu inventário." });
          }
          if (Number(itemRow.equipped) === 1) {
            return socket.emit("system_event", { category: "system", text: "Desequipe o item antes de enviá-lo para um aliado." });
          }

          const itemName = itemRow.name || itemRow.code || "Item";
          const transferItemId = itemRow.item_id || itemRow.code;
          const transferDef = gameData.items?.get(transferItemId) || itemRow;
          const isTradeable = Number(itemRow.tradeable ?? transferDef?.tradeable ?? 1) !== 0;
          const itemTypeLower = String(itemRow.type || transferDef?.type || "").toLowerCase();
          const itemSlotLower = String(itemRow.equip_slot || transferDef?.equip_slot || "").toLowerCase();
          const itemIdLower = String(transferItemId || "").toLowerCase();
          const itemNameLower = String(itemName || "").toLowerCase();
          const isQuestOrCard = ["quest", "mission", "card", "gwent_card", "gwent", "carta"].includes(itemTypeLower)
            || itemSlotLower === "quest"
            || itemIdLower.startsWith("gwent_")
            || itemIdLower.startsWith("card_")
            || itemIdLower === "key_bau"
            || itemNameLower.includes("carta de gwent");
          const isMaterialItem = ["material", "materials", "craft", "ore", "minerio"].includes(itemTypeLower)
            || itemIdLower.startsWith("mat_")
            || itemIdLower.startsWith("alch_")
            || itemIdLower === "perola"
            || itemIdLower === "perola_negra";
          if (isQuestOrCard || isMaterialItem) {
            return socket.emit("system_event", { category: "system", text: "Itens de Missão/Cartas e Materiais não podem ser enviados para o grupo." });
          }
          if (!isTradeable) {
            return socket.emit("system_event", { category: "system", text: "Este item está vinculado e não pode ser transferido." });
          }
          const isEquipment = ["weapon", "armor", "boots", "accessory", "gloves", "helm", "amulet", "ring", "equipment"].includes(itemTypeLower);
          const itemDur = Number(itemRow.durability ?? 100);
          const itemMaxDur = Number(itemRow.max_durability ?? 100);
          const itemUpg = Number(itemRow.upgrade_level ?? 0);

          // Débito do doador + crédito do receptor + auditoria dentro de uma única transação SQLite
          const tx = await db.transaction("write");
          try {
            if (itemRow.quantity > 1) {
              const decRes = await tx.execute({
                sql: "UPDATE inventory SET quantity = quantity - 1 WHERE id = ? AND character_id = ? AND quantity >= 1",
                args: [itemRow.id, currentPlayer.id]
              });
              if (Number(decRes.rowsAffected || 0) !== 1) {
                await tx.rollback();
                return socket.emit("system_event", { category: "system", text: "Item já transferido ou indisponível." });
              }
            } else {
              const delRes = await tx.execute({
                sql: "DELETE FROM inventory WHERE id = ? AND character_id = ? AND quantity >= 1",
                args: [itemRow.id, currentPlayer.id]
              });
              if (Number(delRes.rowsAffected || 0) !== 1) {
                await tx.rollback();
                return socket.emit("system_event", { category: "system", text: "Item já transferido ou indisponível." });
              }
            }

            const existingTarget = !isEquipment
              ? await tx.execute({
                  sql: "SELECT id, quantity FROM inventory WHERE character_id = ? AND item_id = ? AND COALESCE(upgrade_level, 0) = 0 LIMIT 1",
                  args: [targetPlayer.id, transferItemId]
                })
              : { rows: [] };
            if (existingTarget.rows.length > 0) {
              await tx.execute({
                sql: "UPDATE inventory SET quantity = quantity + 1 WHERE id = ?",
                args: [existingTarget.rows[0].id]
              });
            } else {
              const usedRes = await tx.execute({
                sql: "SELECT slot_index FROM inventory WHERE character_id = ?",
                args: [targetPlayer.id]
              });
              const usedSlots = new Set(usedRes.rows.map(r => Number(r.slot_index)));
              const targetMaxSlots = Math.max(60, Number(targetPlayer.maxInventorySlots || 60));
              let freeSlot = -1;
              for (let i = 0; i < targetMaxSlots; i++) {
                if (!usedSlots.has(i)) { freeSlot = i; break; }
              }
              if (freeSlot === -1) {
                await tx.rollback();
                return socket.emit("system_event", { category: "system", text: `O inventário de ${targetPlayer.name} está cheio!` });
              }
              await tx.execute({
                sql: "INSERT INTO inventory (id, character_id, item_id, slot_index, quantity, equipped, durability, max_durability, upgrade_level) VALUES (?, ?, ?, ?, 1, 0, ?, ?, ?)",
                args: [`inv_pt_${crypto.randomUUID()}`, targetPlayer.id, transferItemId, freeSlot, itemDur, itemMaxDur, itemUpg]
              });
            }

            await tx.execute({
              sql: `INSERT INTO audit_transactions (id, character_id, user_id, type, gold_delta, item_id, qty_delta, balance_after, ref)
                    VALUES (?, ?, ?, 'party_transfer_item', 0, ?, -1, ?, ?)`,
              args: [`tx_pt_${crypto.randomUUID()}`, currentPlayer.id, currentPlayer.userId || null, transferItemId, currentPlayer.gold || 0, targetPlayer.id]
            });
            await tx.commit();
          } catch (txErr) {
            await tx.rollback().catch(() => {});
            throw txErr;
          }

          targetPlayer.inventory = await PersistenceManager.getInventory(targetPlayer.id);
          currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);

          socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
          socket.emit("self_stats", currentPlayer.toSelfStats());
          io.to(targetPlayer.socketId).emit("inventory_data", { items: targetPlayer.inventory, gold: targetPlayer.gold });
          io.to(targetPlayer.socketId).emit("self_stats", targetPlayer.toSelfStats());

          socket.emit("system_event", { category: "system", text: `🎁 Você enviou [${itemName}] para seu aliado ${targetPlayer.name}!` });
          io.to(targetPlayer.socketId).emit("system_event", { category: "system", text: `🎁 ${currentPlayer.name} enviou [${itemName}] para o seu inventário!` });
        } catch (err) {
          console.error("[Party] Erro na transferência de item:", err.message);
          socket.emit("system_event", { category: "system", text: "Erro ao transferir item para o aliado." });
        }
      }));
    });

    // Teletransporte rápido até membro do grupo
    safeOn("party_teleport_to", async ({ targetId } = {}) => {
      if (!currentPlayer || !targetId || currentPlayer.isDead) {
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

      const targetPlayer = gameEngine.findPlayerById ? gameEngine.findPlayerById(targetId) : Array.from(gameEngine.players.values()).find((p) => p.id === targetId);
      if (!targetPlayer) {
        return socket.emit("system_event", { category: "system", text: "O aliado do grupo não está online no momento." });
      }

      const destMapId = targetPlayer.mapId;
      const destMap = gameEngine.mapManager.getMapStrict(destMapId);
      const isAdmin = Boolean(authenticatedUser?.isAdmin || currentPlayer?.isAdmin);
      if (String(currentPlayer.mapId || "").startsWith("inst_conj_") || String(destMapId || "").startsWith("inst_conj_")) {
        return socket.emit("fast_travel_error", "Você está em uma Instância de Conjunção. Derrote o Boss ou vote na bandeira de desistência para sair.");
      }
      if (currentPlayer.arenaRoomId || targetPlayer.arenaRoomId || destMapId === "drakkar") {
        return socket.emit("fast_travel_error", "⚔️ Não é possível teletransportar para dentro ou fora da Arena.");
      }
      if (destMap?.isTestOnly && !isAdmin) {
        return socket.emit("fast_travel_error", "Este mapa é restrito à área de testes da administração.");
      }
      if (!isAdmin) {
        const baseOpen = new Set(["pomarbranco", "encruzilhadadopomar"]);
        const unlocked = new Set(Array.isArray(currentPlayer?.flags?.unlocked_maps) ? currentPlayer.flags.unlocked_maps : []);
        if (!baseOpen.has(destMapId) && !unlocked.has(destMapId)) {
          return socket.emit("fast_travel_error", "🔒 Você ainda não desbloqueou o mapa onde seu aliado se encontra!");
        }
      }

      const safeDest = gameEngine.mapManager?.findNearestWalkableTile(destMapId, targetPlayer.x + 28, targetPlayer.y + 28, 128);
      const destX = safeDest?.x ?? targetPlayer.x;
      const destY = safeDest?.y ?? targetPlayer.y;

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

    // AMIGOS ONLINE (usa coluna real character_id da tabela friends para armazenar userId)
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

    const sendFriendsListToUser = async (userId, targetSocketId) => {
      if (!userId || !targetSocketId) return;
      try {
        const res = await db.execute({
          sql: "SELECT f.*, u.username as friend_name FROM friends f JOIN users u ON f.friend_id = u.id WHERE f.character_id = ? AND f.status = 'accepted'",
          args: [userId]
        });
        const pendingRes = await db.execute({
          sql: "SELECT f.*, u.username as sender_name FROM friends f JOIN users u ON f.character_id = u.id WHERE f.friend_id = ? AND f.status = 'pending'",
          args: [userId]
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
          return { id: r.id, friendId: r.friend_id, name: r.friend_name || "Companheiro", status: "accepted", incoming: false, isOnline, hero: currentHero, level };
        });
        for (const pr of pendingRes.rows) {
          list.unshift({ id: pr.id, friendId: pr.character_id, name: pr.sender_name || "Bruxo", status: "pending", incoming: true, isOnline: false, hero: null, level: 1 });
        }
        io.to(targetSocketId).emit("friends_data", list);
      } catch {}
    };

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

    // Fase 3.5 (Item K): Aceitar, recusar e remover amizade na tabela friends
    socket.on("friend_accept", async ({ friendUserId } = {}) => {
      if (!currentPlayer || !friendUserId) return;
      try {
        const updFriend = await db.execute({
          sql: "UPDATE friends SET status = 'accepted' WHERE character_id = ? AND friend_id = ? AND status = 'pending'",
          args: [friendUserId, currentPlayer.userId]
        });
        if (Number(updFriend.rowsAffected || 0) !== 1) {
          return socket.emit("system_event", { category: "system", text: "Solicitação de amizade não encontrada ou já processada." });
        }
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

    // 8. Inventário & Equipamento
    socket.on("get_inventory", async () => {
      if (!currentPlayer) return;
      currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
      socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
    });

    socket.on("use_item", async ({ inventoryId, targetX, targetY } = {}) => {
      if (!currentPlayer || currentPlayer.hp <= 0) return;
      if (currentPlayer.pvpDuelRoomId || String(currentPlayer.mapId || "").startsWith("pvp_beauclair_")) {
        return socket.emit("system_event", { category: "system", text: "Itens, poções e consumíveis são proibidos na Arena PVP!" });
      }
      return withPlayerLock(currentPlayer.id, async () => {
      try {
        const itemRow = (currentPlayer.inventory || []).find((i) => i.id === inventoryId);
        if (!itemRow) {
          return socket.emit("system_event", { category: "system", text: "⚠️ Item não encontrado no inventário." });
        }

        const itemDef = gameData.items?.get(itemRow.item_id) || gameData.items?.get(itemRow.code);
        if (itemRow.status === "unimplemented" || itemDef?.status === "unimplemented") {
          return socket.emit("system_event", { category: "system", text: "Este item ainda não está disponível para uso." });
        }

        if (itemRow.item_id === "pergaminho_viagem_rapida") {
          if (String(currentPlayer.mapId || "").startsWith("inst_conj_")) {
            return socket.emit("system_event", { category: "system", text: "Você está em uma Instância de Conjunção. Derrote o Boss ou vote na bandeira de desistência para sair." });
          }
          socket.emit("open_scroll_fast_travel");
          return;
        }

        if (itemRow.item_id === "pergaminho_conjuncao_esferas") {
          if (Number(itemRow.quantity || 0) < 1) {
            return socket.emit("system_event", { category: "system", text: "⚠️ Você não possui Pergaminho de Conjunção de Esferas." });
          }
          let scrollMeta = parseItemMetadata(itemRow.metadata);
          if (!scrollMeta?.target_boss_code) {
            scrollMeta = pickRandomConjunctionBossMetadata();
            await db.execute({
              sql: "UPDATE inventory SET metadata = ? WHERE id = ? AND character_id = ?",
              args: [JSON.stringify(scrollMeta), itemRow.id, currentPlayer.id]
            }).catch(() => {});
            currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
            socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
          }
          currentPlayer.flags = currentPlayer.flags || {};
          currentPlayer.flags.conjunction_portal_armed = 1;
          currentPlayer.flags.conjunction_scroll_inv_id = itemRow.id;
          currentPlayer.flags.conjunction_target_boss_code = scrollMeta.target_boss_code;
          currentPlayer.flags.conjunction_target_boss_name = scrollMeta.target_boss_name;
          await db.execute({
            sql: "UPDATE characters SET flags = ? WHERE id = ?",
            args: [JSON.stringify(currentPlayer.flags), currentPlayer.id]
          });
          socket.emit("self_stats", currentPlayer.toSelfStats());
          socket.emit("system_event", {
            category: "quest",
            text: `🌀 ${formatConjunctionScrollDisplayName(scrollMeta)} ativado! Fale com Avallac'h no Pomar Branco com um grupo de pelo menos 3 jogadores.`
          });
          return;
        }

        if (itemRow.item_id === "holograma_kaen_glahel") {
          for (const mon of gameEngine.monsters.values()) {
            if (mon.mapId !== currentPlayer.mapId || mon.hp <= 0 || mon.state === "DEAD") continue;
            if ((mon.isBoss || mon.template?.is_boss || mon.isWorldBoss) && mon.targetPlayerId === currentPlayer.id) {
              return socket.emit("system_event", { category: "combat", text: "👑 Não é possível ativar o Holograma de Kaen Glahel durante combate contra um Boss!" });
            }
          }
          socket.emit("open_kaen_hologram_dialog", {
            levelOk: Number(currentPlayer.level || 1) >= 50,
            playerLevel: Number(currentPlayer.level || 1)
          });
          return;
        }

        // Bola de Cristal (Sigrith): ativável 1x por dia no horário de Brasília, concede 1 item aleatório do banco sem consumir a relíquia
        if (itemRow.item_id === "item_bola_cristal") {
          const todayBrt = getBrtResetKey();
          currentPlayer.flags = currentPlayer.flags || {};
          if (currentPlayer.flags.bola_cristal_last_date === todayBrt) {
            return socket.emit("system_event", {
              category: "system",
              text: "🔮 A Bola de Cristal já foi ativada hoje (Horário de Brasília). Aguarde até 00:00 BRT!"
            });
          }
          const randRes = await db.execute(
            "SELECT id, name FROM items WHERE id != 'item_bola_cristal' AND COALESCE(status, 'active') != 'unimplemented' ORDER BY RANDOM() LIMIT 1"
          );
          const picked = randRes.rows?.[0];
          if (!picked) {
            return socket.emit("system_event", { category: "system", text: "🔮 A Bola de Cristal brilhou, mas nenhum item pôde ser conjurado." });
          }
          currentPlayer.flags.bola_cristal_last_date = todayBrt;
          await db.execute({
            sql: "UPDATE characters SET flags = ? WHERE id = ?",
            args: [JSON.stringify(currentPlayer.flags), currentPlayer.id]
          });
          const addRand = await PersistenceManager.addItemToInventory(
            currentPlayer.id,
            picked.id,
            1,
            currentPlayer.maxInventorySlots || 60,
            { skipLock: true }
          );
          if (!addRand?.success) {
            await db.execute({
              sql: `INSERT INTO mail (id, to_character_id, from_name, subject, body, gold, items, expires_at)
                    VALUES (?, ?, 'Bola de Cristal', 'Item Conjurado', 'Seu alforje estava cheio ao ativar a Bola de Cristal.', 0, ?, datetime('now', '+30 days'))`,
              args: [`mail_${crypto.randomUUID()}`, currentPlayer.id, JSON.stringify([{ itemId: picked.id, qty: 1 }])]
            }).catch(() => {});
            socket.emit("system_event", { category: "system", text: `🔮 A Bola de Cristal conjurou "${picked.name}" e enviou ao seu Correio!` });
          } else {
            currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
            socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
            socket.emit("system_event", { category: "system", text: `🔮 A Bola de Cristal concedeu: ${picked.name}!` });
          }
          socket.emit("self_stats", currentPlayer.toSelfStats());
          return;
        }

        // Runa Ofieri: abre modal de redistribuição sem consumir o item antes da confirmação
        if (itemRow.item_id === "runa_ofieri") {
          const nat = currentPlayer.getNaturalBaseStats();
          return socket.emit("open_runa_ofieri_modal", {
            inventoryId: itemRow.id,
            heroId: currentPlayer.heroId,
            heroName: currentPlayer.hero?.name || currentPlayer.name,
            level: currentPlayer.level,
            naturalStats: {
              hp: nat.hp,
              energy: nat.energy,
              attack: nat.physAtk,
              magicAtk: nat.magicAtk,
              defense: nat.physDef,
              magicDef: nat.magicDef
            },
            currentOffsets: currentPlayer.flags?.runa_ofieri_offsets || {
              hp: 0, energy: 0, attack: 0, magicAtk: 0, defense: 0, magicDef: 0
            }
          });
        }

        // Validação rigorosa de allowed_heroes para consumíveis de Bruxo, Amaldiçoados, Elixires e Tônicos
        const rawUseAllowed = itemDef?.allowed_heroes ?? itemRow?.allowed_heroes ?? "all";
        if (rawUseAllowed && String(rawUseAllowed).trim().toLowerCase() !== "all" && String(rawUseAllowed).trim() !== "*") {
          const allowedUseList = String(rawUseAllowed).split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
          const curHeroId = String(currentPlayer.heroId || "").trim().toLowerCase();
          if (allowedUseList.length > 0 && !allowedUseList.includes(curHeroId)) {
            const heroDisplay = currentPlayer.hero?.name || currentPlayer.name || "Seu herói";
            return socket.emit("system_event", {
              category: "system",
              text: `${heroDisplay} não pode consumir "${itemRow.name}" — restrito a outra linhagem/classe.`
            });
          }
        }

        const consumePre = async (qtyToTake) => {
          const q = Math.max(1, Math.floor(Number(qtyToTake) || 1));
          const curQ = Number(itemRow.quantity || 0);
          if (curQ < q) return false;
          if (curQ > q) {
            const updRes = await db.execute({
              sql: "UPDATE inventory SET quantity = quantity - ? WHERE id = ? AND character_id = ? AND quantity >= ?",
              args: [q, itemRow.id, currentPlayer.id, q]
            });
            if (Number(updRes.rowsAffected || 0) !== 1) return false;
            itemRow.quantity = curQ - q;
          } else {
            const delRes = await db.execute({
              sql: "DELETE FROM inventory WHERE id = ? AND character_id = ? AND quantity >= ?",
              args: [itemRow.id, currentPlayer.id, q]
            });
            if (Number(delRes.rowsAffected || 0) !== 1) return false;
            currentPlayer.inventory = currentPlayer.inventory.filter((i) => i.id !== itemRow.id);
          }
          await db.execute({ sql: "DELETE FROM inventory WHERE character_id = ? AND quantity <= 0", args: [currentPlayer.id] }).catch(() => {});
          return true;
        };

        let used = false;
        let message = "";

        const targetPos = (Number.isFinite(Number(targetX)) && Number.isFinite(Number(targetY)))
          ? { x: Number(targetX), y: Number(targetY) }
          : null;
        const effectRes = await WitcherItemEffects.onUseItem(currentPlayer, itemRow, itemDef, gameEngine, targetPos);
        if (effectRes.used) {
          const needConsume = effectRes.consume !== false;
          const consumeQty = Math.max(1, Number(effectRes.consumeQty || 1));
          if (needConsume) {
            const okConsumed = await consumePre(consumeQty);
            if (!okConsumed) return;
          }
          used = true;
          message = effectRes.message;
        } else if (itemRow.use_effect || itemDef?.use_effect) {
          // 1.1 Execução segura de use_effect: valida ações e canHeal(true) ANTES de consumir no banco
          let rawUseEff = itemRow.use_effect || itemDef?.use_effect;
          let parsedArr = null;
          try {
            const obj = typeof rawUseEff === "string" ? JSON.parse(rawUseEff) : rawUseEff;
            if (Array.isArray(obj)) parsedArr = obj;
          } catch {}
          const VALID_ACTIONS = new Set(["healHp", "healHpPct", "healEnergy", "healEnergyPct", "healOverTime", "applyBuff", "setSwitch", "addVar", "expBooster", "goldBooster"]);
          const validActs = Array.isArray(parsedArr) ? parsedArr.filter((a) => a && VALID_ACTIONS.has(a.action)) : [];
          if (validActs.length > 0) {
            const hasHealAction = validActs.some((a) => ["healHp", "healHpPct", "healOverTime"].includes(a.action));
            if (hasHealAction && currentPlayer.canHeal && !currentPlayer.canHeal(true)) {
              return socket.emit("system_event", {
                category: "system",
                text: currentPlayer.getEquippedPassives?.().blocksHealItems
                  ? "O Amuleto das Moiras bloqueia o uso de itens de cura!"
                  : "Uma maldição impede qualquer cura agora!"
              });
            }
            const okConsumed = await consumePre(1);
            if (!okConsumed) return;
            const notes = [];
            for (const act of validActs) {
              if (act.action === "healHpPct" && Number(act.pct) > 0) {
                const amt = Math.max(1, Math.round(currentPlayer.maxHp * (Number(act.pct) / 100)));
                currentPlayer.heal(amt, { isItem: true });
                notes.push(`+${amt} HP (${act.pct}%)`);
              } else if (act.action === "healEnergyPct" && Number(act.pct) > 0) {
                const amt = Math.max(1, Math.round(currentPlayer.maxEnergy * (Number(act.pct) / 100)));
                currentPlayer.energy = Math.min(currentPlayer.maxEnergy, currentPlayer.energy + amt);
                notes.push(`+${amt} Energia (${act.pct}%)`);
              } else if (act.action === "healHp") {
                currentPlayer.heal(act.amount, { isItem: true });
                notes.push(`+${act.amount} HP`);
              } else if (act.action === "healEnergy") {
                currentPlayer.energy = Math.min(currentPlayer.maxEnergy, currentPlayer.energy + act.amount);
                notes.push(`+${act.amount} Vigor`);
              } else if (act.action === "healOverTime") {
                currentPlayer.buffs.set("heal_over_time", {
                  expiresAt: Date.now() + act.durationMs,
                  hpPerSec: act.hpPerSec
                });
                notes.push(`+${act.hpPerSec} HP/s por ${Math.round(act.durationMs / 1000)}s`);
              } else if (act.action === "applyBuff") {
                currentPlayer.buffs.set(act.buff, { expiresAt: Date.now() + act.durationMs, amount: act.amount || 0 });
                notes.push(`Buff ${act.buff}`);
              } else if (act.action === "setSwitch") {
                if (act.scope === "global") {
                  await db.execute({ sql: "UPDATE game_switches SET value = ? WHERE id = ?", args: [act.value ? 1 : 0, act.switchId] });
                } else {
                  await db.execute({
                    sql: "INSERT INTO character_switches (character_id, switch_id, is_active) VALUES (?, ?, ?) ON CONFLICT(character_id, switch_id) DO UPDATE SET is_active = excluded.is_active",
                    args: [currentPlayer.id, act.switchId, act.value ? 1 : 0]
                  });
                }
                notes.push("Gatilho ativado");
              } else if (act.action === "expBooster" && currentPlayer.userId) {
                const dur = Math.max(60_000, Number(act.durationMs || 7200000));
                const nextExpAt = Math.max(Date.now(), Number(currentPlayer.expBoosterExpiresAt || 0)) + dur;
                currentPlayer.expBoosterExpiresAt = nextExpAt;
                await db.execute({ sql: "UPDATE users SET exp_booster_expires_at = ? WHERE id = ?", args: [nextExpAt, currentPlayer.userId] });
                notes.push("+50% EXP (2h)");
              } else if (act.action === "goldBooster" && currentPlayer.userId) {
                const dur = Math.max(60_000, Number(act.durationMs || 7200000));
                const nextGoldAt = Math.max(Date.now(), Number(currentPlayer.goldBoosterExpiresAt || 0)) + dur;
                currentPlayer.goldBoosterExpiresAt = nextGoldAt;
                await db.execute({ sql: "UPDATE users SET gold_booster_expires_at = ? WHERE id = ?", args: [nextGoldAt, currentPlayer.userId] });
                notes.push("+50% Ouro (2h)");
              } else if (act.action === "addVar") {
                if (act.scope === "global") {
                  await db.execute({ sql: "UPDATE game_variables SET value = value + ? WHERE id = ?", args: [act.delta, act.variableId] });
                } else {
                  await db.execute({
                    sql: "INSERT INTO character_variables (character_id, variable_id, value) VALUES (?, ?, ?) ON CONFLICT(character_id, variable_id) DO UPDATE SET value = value + excluded.value",
                    args: [currentPlayer.id, act.variableId, act.delta]
                  });
                }
                notes.push("Progresso atualizado");
              }
            }
            if (notes.length > 0) {
              used = true;
              message = `Você usou ${itemRow.name || "item"} (${notes.join(", ")})!`;
            }
          }
        }

        if (used) {
          socket.emit("system_event", { category: "system", text: message });
          if (["potion", "food", "elixir", "consumable"].includes(String(itemRow.type || "").toLowerCase())) {
            gameEngine.onGaunterPlayerHeal?.(currentPlayer);
          }
          socket.emit("self_stats", currentPlayer.toSelfStats());
          socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
        }
      } catch (err) {
        console.error("[Item] Erro ao consumir item:", err.message);
      }
      });
    });

    socket.on("equip_item", async ({ inventoryId, targetSlot } = {}) => {
      if (!currentPlayer) return;
      await withPlayerLock(currentPlayer.id, async () => {
      try {
        const itemRow = (currentPlayer.inventory || []).find((i) => i.id === inventoryId);
        const itemTpl = itemRow ? (gameData?.items?.get?.(itemRow.item_id) || itemRow) : null;
        const itemType = String(itemTpl?.type || itemRow?.type || "").trim().toLowerCase();
        if (!itemRow || itemType === "consumable" || itemType === "material") {
          return socket.emit("system_event", { category: "system", text: "Este item não pode ser equipado em nenhum slot de armadura ou arma." });
        }
        const rawSlot = String(itemTpl?.equip_slot || itemRow?.equip_slot || "").trim().toLowerCase();
        const nonEquipSlots = new Set(["", "none", "consumable", "material", "currency", "quest"]);
        let resolvedSlot = !nonEquipSlots.has(rawSlot) ? rawSlot : null;
        if (!resolvedSlot && itemTpl?.type) {
          const t = String(itemTpl.type).toLowerCase();
          if (t === "weapon") resolvedSlot = "arma_primaria";
          else if (t === "armor") resolvedSlot = "vestimenta";
          else if (t === "boots") resolvedSlot = "botas";
          else if (t === "gloves") resolvedSlot = "luvas";
          else if (t === "accessory") resolvedSlot = "acessorio_1";
        }
        if (!itemRow || !resolvedSlot) {
          return socket.emit("system_event", { category: "system", text: "Este item não pode ser equipado em nenhum slot de armadura ou arma." });
        }
        const isDualSlotSword = resolvedSlot === "weapon_any" || /^sw_(steel|silver)_/i.test(String(itemRow.item_id || ""));
        if (isDualSlotSword) {
          const reqTarget = String(targetSlot || "").trim().toLowerCase();
          if (reqTarget === "arma_secundaria" || reqTarget === "offhand" || reqTarget === "weapon_off") {
            resolvedSlot = "arma_secundaria";
          } else if (reqTarget === "arma_primaria" || reqTarget === "mainhand" || reqTarget === "weapon_main") {
            resolvedSlot = "arma_primaria";
          } else {
            // Se já existe arma principal equipada e a secundária está livre, equipa automaticamente na secundária!
            const hasMain = (currentPlayer.inventory || []).some((i) => i.equipped === 1 && i.id !== itemRow.id && ["arma_primaria", "mainhand", "weapon", "steel_sword"].includes(String(i.equip_slot || "").toLowerCase()));
            const hasOff = (currentPlayer.inventory || []).some((i) => i.equipped === 1 && i.id !== itemRow.id && ["arma_secundaria", "offhand", "silver_sword"].includes(String(i.equip_slot || "").toLowerCase()));
            resolvedSlot = (hasMain && !hasOff) ? "arma_secundaria" : "arma_primaria";
          }
        }
        itemRow.equip_slot = resolvedSlot;
        let itemBonus = {};
        try {
          const rawB = itemTpl.stat_bonus ?? itemTpl.stats_bonus ?? itemRow.stat_bonus;
          itemBonus = typeof rawB === "string" ? JSON.parse(rawB) : (rawB || {});
        } catch (e) {}
        const reqLevel = Number(itemTpl.required_level ?? itemTpl.min_level ?? itemRow.required_level ?? itemRow.min_level ?? itemBonus.required_level ?? itemBonus.min_level ?? 0);
        if (reqLevel > 0 && Number(currentPlayer.level || 1) < reqLevel) {
          return socket.emit("system_event", { category: "system", text: `Nível insuficiente para equipar ${itemRow.name} (requer Nv. ${reqLevel}).` });
        }
        const isUniversalSlot = ["boots", "botas", "accessory", "acessorio", "acessorio_1", "acessorio_2", "acessorio_3", "helm", "medallion", "amulet", "trophy", "ring"].includes(String(resolvedSlot || "").toLowerCase());
        const rawAllowed = isUniversalSlot ? null : (itemTpl.allowed_heroes ?? itemTpl.hero_id ?? itemTpl.required_class ?? itemRow.allowed_heroes ?? itemRow.hero_id ?? itemRow.required_class ?? itemBonus.allowed_heroes ?? itemBonus.hero_id ?? itemBonus.required_class ?? null);
        if (rawAllowed) {
          let allowedList = [];
          if (Array.isArray(rawAllowed)) {
            allowedList = rawAllowed;
          } else if (typeof rawAllowed === "string") {
            const trimmed = rawAllowed.trim();
            if (trimmed.startsWith("[")) {
              try { allowedList = JSON.parse(trimmed); } catch (e) { allowedList = [trimmed]; }
            } else if (trimmed) {
              allowedList = trimmed.split(",").map(s => s.trim()).filter(Boolean);
            }
          }
          const normalizedAllowed = allowedList.map(v => String(v).trim().toLowerCase()).filter(Boolean);
          const curHero = String(currentPlayer.heroId || "").trim().toLowerCase();
          const heroClassMeta = gameData?.getHeroClass ? gameData.getHeroClass(currentPlayer.heroId) : null;
          const curArch = String(heroClassMeta?.archetype || currentPlayer.hero?.archetype || "").trim().toLowerCase();
          const isUniversal = normalizedAllowed.includes("all") || normalizedAllowed.includes("*");
          const isOwnInitWeapon = String(itemRow.item_id || "").toLowerCase() === `wpn_init_${curHero}`;
          if (!isUniversal && !isOwnInitWeapon && normalizedAllowed.length > 0 && !normalizedAllowed.includes(curHero) && (!curArch || !normalizedAllowed.includes(curArch))) {
            const heroDisplay = currentPlayer.hero?.name || currentPlayer.name || "Seu herói";
            const archDisplay = heroClassMeta?.archetype || currentPlayer.hero?.archetype || "esta classe";
            return socket.emit("system_event", {
              category: "system",
              text: `${heroDisplay} (${archDisplay}) não pode equipar "${itemRow.name}" — equipamento incompatível com este arquétipo.`
            });
          }
        }

        // Normalização de grupos de slots (mainhand/weapon/arma_primaria, armor/vestimenta, boots/botas, etc.)
        const getSlotGroup = (slot) => {
          const s = String(slot || "").toLowerCase();
          if (["acessorio", "acessorio_1", "acessorio_2", "acessorio_3", "accessory", "helm", "medallion", "amulet", "trophy", "ring"].includes(s)) return "accessory";
          if (["arma_primaria", "mainhand", "weapon", "steel_sword"].includes(s)) return "weapon_main";
          if (["arma_secundaria", "offhand", "silver_sword"].includes(s)) return "weapon_off";
          if (["arma_alcance", "ranged", "crossbow"].includes(s)) return "weapon_ranged";
          if (["vestimenta", "armor"].includes(s)) return "armor";
          if (["luvas", "gloves"].includes(s)) return "gloves";
          if (["botas", "boots"].includes(s)) return "boots";
          return s;
        };
        const targetGroup = getSlotGroup(itemRow.equip_slot);

        const tx = await db.transaction("write");
        try {
          if (targetGroup === "accessory") {
            const equippedAccs = (currentPlayer.inventory || []).filter(i => Number(i.equipped) === 1 && getSlotGroup(i.equipped_slot || i.equip_slot) === "accessory" && i.id !== itemRow.id);
            if (equippedAccs.length >= 2) {
              const toUnequip = equippedAccs[0];
              await tx.execute({ sql: "UPDATE inventory SET equipped = 0, equipped_slot = NULL WHERE id = ? AND character_id = ?", args: [toUnequip.id, currentPlayer.id] });
              toUnequip.equipped = 0;
              toUnequip.equipped_slot = null;
            }
            const remainingSlots = new Set(
              (currentPlayer.inventory || []).filter(i => Number(i.equipped) === 1 && getSlotGroup(i.equipped_slot || i.equip_slot) === "accessory" && i.id !== itemRow.id).map(i => i.equipped_slot || i.equip_slot)
            );
            resolvedSlot = remainingSlots.has("acessorio_1") ? "acessorio_2" : "acessorio_1";
            itemRow.equip_slot = resolvedSlot;
          } else {
            const sameGroupEquipped = (currentPlayer.inventory || []).filter(
              (i) => getSlotGroup(i.equipped_slot || i.equip_slot) === targetGroup && Number(i.equipped) === 1 && i.id !== itemRow.id
            );
            for (const prevItem of sameGroupEquipped) {
              await tx.execute({ sql: "UPDATE inventory SET equipped = 0, equipped_slot = NULL WHERE id = ? AND character_id = ?", args: [prevItem.id, currentPlayer.id] });
              prevItem.equipped = 0;
              prevItem.equipped_slot = null;
            }
          }

          await tx.execute({ sql: "UPDATE inventory SET equipped = 0, equipped_slot = NULL WHERE character_id = ? AND equipped = 1 AND equipped_slot = ? AND id != ?", args: [currentPlayer.id, resolvedSlot, itemRow.id] });
          await tx.execute({ sql: "UPDATE inventory SET equipped = 1, equipped_slot = ? WHERE id = ? AND character_id = ?", args: [resolvedSlot, itemRow.id, currentPlayer.id] });
          await tx.commit();
        } catch (txErr) {
          await tx.rollback().catch(() => {});
          throw txErr;
        }
        itemRow.equipped = 1;
        itemRow.equipped_slot = resolvedSlot;
        itemRow.equip_slot = resolvedSlot;

        // Recalcula atributos do personagem
        currentPlayer.recalculateStats();

        socket.emit("system_event", { category: "system", text: `Você equipou ${itemRow.name}!` });
        socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
        socket.emit("self_stats", currentPlayer.toSelfStats());
      } catch (err) {
        console.error("[Item] Erro ao equipar item:", err.message);
        socket.emit("system_event", { category: "system", text: `❌ Erro ao equipar item: ${err.message}` });
      }
      });
      await PersistenceManager.savePlayer(currentPlayer);
    });

    // Evento de Baús de Tesouro e resincronização completa de AOI (garante nome + sprite corretos de todos)
    socket.on("request_world_sync", () => {
      if (!currentPlayer) return;
      gameEngine.resetPlayerAoi(socket.id);
      if (currentPlayer.mapId) {
        const readyPayload = gameEngine.buildMapReadyPayload(currentPlayer.mapId, currentPlayer);
        if (readyPayload) socket.emit("map_ready_payload", readyPayload);
      }
    });

    socket.on("request_map_ready_payload", () => {
      if (!currentPlayer || !currentPlayer.mapId) return;
      const readyPayload = gameEngine.buildMapReadyPayload(currentPlayer.mapId, currentPlayer);
      if (readyPayload) socket.emit("map_ready_payload", readyPayload);
    });

    socket.on("request_map_sync_manifest", () => {
      if (!currentPlayer || !currentPlayer.mapId) return;
      const manifest = gameEngine.buildMapSyncManifest(currentPlayer.mapId, currentPlayer);
      if (manifest) socket.emit("map_sync_manifest", manifest);
    });

    socket.on("map_client_ready_ack", ({ mapId, mapEpoch } = {}) => {
      if (!currentPlayer) return;
      if (mapId && mapId !== currentPlayer.mapId) return;
      if (Number.isFinite(Number(mapEpoch)) && Number(mapEpoch) !== Number(currentPlayer.mapEpoch || 1)) return;
      currentPlayer.isLoadingMap = false;
      currentPlayer.mapLoadStartedAt = 0;
      currentPlayer.spawnProtectionUntil = Math.max(Number(currentPlayer.spawnProtectionUntil || 0), Date.now() + 3000);
      gameEngine.resetPlayerAoi(socket.id);
      socket.emit("map_ack_confirmed", { mapId: currentPlayer.mapId, mapEpoch: Number(currentPlayer.mapEpoch || 1) });
    });

    socket.on("request_map_chests", () => {
      if (!currentPlayer) return;
      socket.emit("map_chests", {
        mapId: currentPlayer.mapId,
        chests: gameEngine.getChestsForMap(currentPlayer.mapId)
      });
    });

    socket.on("chest_open", async ({ chestId } = {}) => {
      if (!currentPlayer || !chestId) return;
      if (!enforceLimit("chest_open", 4, 8, 5000)) return;
      const amChest = recordAndCheckAntiMacro(currentPlayer, "chest_open", Date.now(), clientIp);
      if (amChest.suspicious) {
        if (currentPlayer._antiMacroChestUntil && Date.now() < currentPlayer._antiMacroChestUntil) return;
        currentPlayer._antiMacroChestUntil = Date.now() + amChest.throttleMs;
      }
      if (!socket._interactKeyCooldowns) socket._interactKeyCooldowns = new Map();
      const chestKey = `chest:${currentPlayer.id}:${chestId}`;
      const nowChest = Date.now();
      if (nowChest - Number(socket._interactKeyCooldowns.get(chestKey) || 0) < 600) return;
      socket._interactKeyCooldowns.set(chestKey, nowChest);

      return withPlayerLock(currentPlayer.id, async () => {
        const chest = gameEngine.chests.get(chestId);
        if (!chest || chest.opening || chest.mapId !== currentPlayer.mapId) {
          return socket.emit("system_event", { category: "system", text: "Este baú já foi aberto por outro aventureiro." });
        }

        const dist = Math.hypot(currentPlayer.x - chest.x, currentPlayer.y - chest.y);
        if (dist > 90) {
          return socket.emit("system_event", { category: "system", text: "Chegue mais perto do baú (<= 90px) para abri-lo." });
        }

        // Exige 1x key_bau na mochila antes de abrir o baú
        const keyRow = (currentPlayer.inventory || []).find((i) => i.item_id === "key_bau" && Number(i.quantity || 0) >= 1);
        if (!keyRow) {
          return socket.emit("system_event", { category: "system", text: "🔑 Você precisa de 1 Chave de Baú para abrir este baú!" });
        }

        // Trava síncrona ANTES de qualquer await para impedir abertura dupla
        chest.opening = true;
        gameEngine.chests.delete(chestId);

        // Consome 1x key_bau atomicamente antes de gerar espólio
        let keyRes;
        try {
          if (Number(keyRow.quantity || 0) > 1) {
            keyRes = await db.execute({
              sql: "UPDATE inventory SET quantity = quantity - 1 WHERE id = ? AND character_id = ? AND quantity >= 1",
              args: [keyRow.id, currentPlayer.id]
            });
          } else {
            keyRes = await db.execute({
              sql: "DELETE FROM inventory WHERE id = ? AND character_id = ? AND quantity >= 1",
              args: [keyRow.id, currentPlayer.id]
            });
          }
        } catch (kErr) {
          chest.opening = false;
          gameEngine.chests.set(chestId, chest);
          throw kErr;
        }
        if (Number(keyRes?.rowsAffected || 0) !== 1) {
          chest.opening = false;
          gameEngine.chests.set(chestId, chest);
          return;
        }
        await db.execute({ sql: "DELETE FROM inventory WHERE character_id = ? AND quantity <= 0", args: [currentPlayer.id] }).catch(() => {});

        io.to(chest.mapId).emit("chest_opened", {
          chestId,
          openedBy: currentPlayer.name,
          x: chest.x,
          y: chest.y
        });

        try {
          const validItems = Array.from(gameData.items.values()).filter((it) => {
            if (!it || it.status === "unimplemented") return false;
            if (it.id === "item_gold" || it.id === "key_bau") return false;
            if (String(it.type || "").toLowerCase() === "quest") return false;
            if (Number(it.tradeable ?? 1) === 0) return false;
            return true;
          });
          const pickRandomItem = () => (validItems.length ? validItems[Math.floor(Math.random() * validItems.length)] : null);

          const roll = Math.random();
          const parts = [];

          // 3 faixas iguais de 33,3%: (1) 50-300 moedas | (2) 50-300 moedas + 1 item | (3) 1 item
          if (roll < 2 / 3) {
            const goldAmt = 50 + Math.floor(Math.random() * 251);
            await PersistenceManager.earnGold(currentPlayer, goldAmt, "chest_open", { skipLock: true });
            parts.push(`🪙 ${goldAmt} Coroas`);
          }
          if (roll >= 1 / 3) {
            const picked = pickRandomItem();
            if (picked) {
              const addRes = await PersistenceManager.addItemToInventory(currentPlayer.id, picked.id, 1, currentPlayer.maxInventorySlots || 60, { skipLock: true });
              if (addRes?.success) {
                parts.push(`${picked.icon || "✨"} 1x ${picked.name}`);
              } else {
                await db.execute({
                  sql: `INSERT INTO mail (id, to_character_id, from_name, subject, body, gold, items, expires_at)
                        VALUES (?, ?, 'Baú de Tesouro', 'Item de Baú (Alforje Cheio)', 'Seu alforje estava cheio ao abrir o baú. O item foi enviado para o correio.', 0, ?, datetime('now', '+30 days'))`,
                  args: [`mail_${crypto.randomUUID()}`, currentPlayer.id, JSON.stringify([{ itemId: picked.id, qty: 1 }])]
                });
                parts.push(`📬 1x ${picked.name} (Correio)`);
              }
            }
          }

          const rewardText = parts.join(" + ") || "🪙 50 Coroas";
          currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
          socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
          socket.emit("self_stats", currentPlayer.toSelfStats());
          socket.emit("system_event", { category: "loot", text: `🧰 Baú aberto (1x Chave de Baú usada)! Você ganhou: ${rewardText}` });
        } catch (err) {
          console.error("[TreasureChest] Erro ao abrir baú:", err.message);
        }
      });
    });

    socket.on("unequip_item", async ({ inventoryId }) => {
      if (!currentPlayer) return;
      await withPlayerLock(currentPlayer.id, async () => {
      try {
        const itemRow = (currentPlayer.inventory || []).find((i) => i.id === inventoryId);
        if (!itemRow) {
          return socket.emit("system_event", { category: "system", text: "⚠️ Item não encontrado no inventário para desequipar." });
        }

        const updRes = await db.execute({ sql: "UPDATE inventory SET equipped = 0, equipped_slot = NULL WHERE id = ? AND character_id = ?", args: [itemRow.id, currentPlayer.id] });
        if (Number(updRes.rowsAffected || 0) !== 1) return;
        itemRow.equipped = 0;
        itemRow.equipped_slot = null;

        currentPlayer.recalculateStats();

        socket.emit("system_event", { category: "system", text: `Você desequipou ${itemRow.name}.` });
        socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
        socket.emit("self_stats", currentPlayer.toSelfStats());
      } catch (err) {
        console.error("[Item] Erro ao desequipar item:", err.message);
        socket.emit("system_event", { category: "system", text: `❌ Erro ao desequipar item: ${err.message}` });
      }
      });
      await PersistenceManager.savePlayer(currentPlayer);
    });

    socket.on("drop_item", async ({ inventoryId }) => {
      if (!currentPlayer) return;
      let shouldSave = false;
      await withPlayerLock(currentPlayer.id, async () => {
      try {
        const itemRow = (currentPlayer.inventory || []).find((i) => i.id === inventoryId);
        if (!itemRow) {
          return socket.emit("system_event", { category: "system", text: "⚠️ Item não encontrado no inventário para desequipar." });
        }

        const delRes = await db.execute({ sql: "DELETE FROM inventory WHERE id = ? AND character_id = ?", args: [itemRow.id, currentPlayer.id] });
        if (Number(delRes.rowsAffected || 0) !== 1) return;
        currentPlayer.inventory = currentPlayer.inventory.filter((i) => i.id !== itemRow.id);

        if (itemRow.equipped === 1) {
          currentPlayer.recalculateStats();
          shouldSave = true;
          socket.emit("self_stats", currentPlayer.toSelfStats());
        }

        socket.emit("system_event", { category: "system", text: `Você largou ${itemRow.name} no chão do Continente.` });
        socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
      } catch (err) {
        console.error("[Item] Erro ao largar item:", err.message);
      }
      });
      if (shouldSave) {
        await PersistenceManager.savePlayer(currentPlayer);
      }
    });

    // 9. Correio (Mailbox)
    socket.on("mail_list", async () => {
      if (!currentPlayer) return;
      try {
        const res = await db.execute({
          sql: "SELECT * FROM mail WHERE to_character_id = ? ORDER BY created_at DESC",
          args: [currentPlayer.id]
        });
        const mails = res.rows.map((m) => ({
          ...m,
          items: JSON.parse(m.items || "[]")
        }));
        socket.emit("mail_data", mails);
      } catch (err) {
        console.error("[Mail] Erro ao listar mensagens:", err.message);
      }
    });

    socket.on("mail_claim", async ({ mailId }) => {
      if (!currentPlayer) return;
      return withPlayerLock(currentPlayer.id, async () => {
      try {
          let mail = null;
          let nextGold = currentPlayer.gold;

          const tx = await db.transaction("write");
          try {
            const claimRes = await tx.execute({
              sql: "UPDATE mail SET claimed = 1, read = 1 WHERE id = ? AND to_character_id = ? AND claimed = 0",
              args: [mailId, currentPlayer.id]
            });
            if (Number(claimRes.rowsAffected || 0) !== 1) {
              await tx.rollback();
              return;
            }
            const mailRes = await tx.execute({
              sql: "SELECT * FROM mail WHERE id = ? AND to_character_id = ? LIMIT 1",
              args: [mailId, currentPlayer.id]
            });
            if (mailRes.rows.length === 0) {
              await tx.rollback();
              return;
            }
            mail = mailRes.rows[0];
            if (Number(mail.gold || 0) > 0) {
              const gRes = await tx.execute({
                sql: "UPDATE characters SET gold = MIN(1000000000, gold + ?) WHERE id = ? RETURNING gold",
                args: [Number(mail.gold), currentPlayer.id]
              });
              if (gRes.rows?.length) {
                nextGold = Number(gRes.rows[0].gold);
              }
              await tx.execute({
                sql: `INSERT INTO audit_transactions (id, character_id, user_id, type, gold_delta, balance_after, ref, ip)
                      VALUES (?, ?, ?, 'mail_claim', ?, ?, ?, ?)`,
                args: [`tx_${crypto.randomUUID()}`, currentPlayer.id, currentPlayer.userId || null, Number(mail.gold), nextGold, mailId, clientIp || "127.0.0.1"]
              });
            }
            await tx.commit();
          } catch (txErr) {
            await tx.rollback().catch(() => {});
            throw txErr;
          }

          if (Number(mail.gold || 0) > 0) {
            currentPlayer.gold = nextGold;
            currentPlayer._goldPersistedValue = nextGold;
            socket.emit("gold_gained", { amount: Number(mail.gold) });
          }

          // Concede itens verificando capacidade tudo-ou-nada; itens que não couberem retornam para nova carta
          const items = JSON.parse(mail.items || "[]");
          const unaddedItems = [];
          for (const it of items) {
            const addRes = await PersistenceManager.addItemToInventory(
              currentPlayer.id,
              it.itemId,
              it.qty || 1,
              currentPlayer.maxInventorySlots || 60,
              { skipLock: true, meta: it.meta || null }
            );
            if (!addRes?.success) {
              unaddedItems.push(it);
            }
          }
          if (unaddedItems.length > 0) {
            await db.execute({
              sql: `INSERT INTO mail (id, to_character_id, from_name, subject, body, gold, items, expires_at)
                    VALUES (?, ?, 'Correio (Devolução)', 'Alforje Cheio — Itens Mantidos', 'Alguns itens não couberam na mochila e foram mantidos no correio.', 0, ?, datetime('now', '+30 days'))`,
              args: [`mail_${crypto.randomUUID()}`, currentPlayer.id, JSON.stringify(unaddedItems)]
            });
          }

          currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);

          socket.emit("system_event", {
            category: "system",
            text: unaddedItems.length > 0
              ? "Mochila cheia para parte dos itens! Os itens restantes continuam no Correio."
              : "Recompensas da carta resgatadas com sucesso!"
          });
          socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });

          // Atualiza correio
          const updatedMails = await db.execute({
            sql: "SELECT * FROM mail WHERE to_character_id = ? ORDER BY created_at DESC",
            args: [currentPlayer.id]
          });
          socket.emit("mail_data", updatedMails.rows.map((m) => ({ ...m, items: JSON.parse(m.items || "[]") })));
        } catch (err) {
          console.error("[Mail] Erro ao resgatar carta:", err.message);
        }
      });
    });

    // 10. Mercado de Jogadores (Leilão)
    const emitMarketData = async () => {
      if (!currentPlayer) return;
      await gameEngine.processMarketSettlement?.();
      const res = await db.execute({
        sql: `SELECT ml.*, it.name, it.icon_url, it.rarity, it.type, it.description, it.stat_bonus, it.equip_slot, it.value
              FROM market_listings ml
              JOIN items it ON ml.item_id = it.id
              WHERE ml.status = 'active' AND ml.ends_at > CURRENT_TIMESTAMP
              ORDER BY ml.created_at DESC LIMIT 200`,
        args: []
      });
      const watchRes = await db.execute({
        sql: "SELECT listing_id FROM market_watchlist WHERE character_id = ?",
        args: [currentPlayer.id]
      });
      const watchSet = new Set(watchRes.rows.map((r) => r.listing_id));
      const myBidsRes = await db.execute({
        sql: "SELECT listing_id, MAX(amount) as max_bid FROM market_bids WHERE bidder_character_id = ? GROUP BY listing_id",
        args: [currentPlayer.id]
      });
      const myBidMap = new Map(myBidsRes.rows.map((r) => [r.listing_id, Number(r.max_bid || 0)]));

      const listings = res.rows.map((r) => {
        let parsedMeta = null;
        try { parsedMeta = r.item_meta ? JSON.parse(r.item_meta) : null; } catch {}
        const innerMeta = parsedMeta?.metadata || parsedMeta;
        const upgradeLevel = Number(parsedMeta?.upgrade_level || 0);
        const isScroll = r.item_id === "pergaminho_conjuncao_esferas";
        const displayName = (isScroll && innerMeta?.target_boss_name)
          ? formatConjunctionScrollDisplayName(innerMeta)
          : r.name;
        return {
          ...r,
          name: displayName,
          currency: r.currency === "florins" ? "florins" : "gold",
          upgrade_level: upgradeLevel,
          target_boss_code: innerMeta?.target_boss_code || null,
          target_boss_name: innerMeta?.target_boss_name || null,
          bid_count: Number(r.bid_count || 0),
          highest_bidder_id: r.highest_bidder_id || r.bidder_character_id || null,
          is_watching: watchSet.has(r.id),
          my_bid: myBidMap.get(r.id) || 0,
          ends_at_ms: r.ends_at ? Date.parse(String(r.ends_at).replace(" ", "T") + (String(r.ends_at).includes("Z") ? "" : "Z")) : Date.now()
        };
      });
      socket.emit("market_data", {
        listings,
        serverNow: Date.now(),
        gold: Number(currentPlayer.gold || 0),
        florins: Number(currentPlayer.florins || 0)
      });
    };

    socket.on("market_browse", async () => {
      if (!enforceLimit("market_browse", 10, 30, 15000)) return;
      if (currentPlayer) {
        gameEngine.markTutorial6Substep?.(currentPlayer, socket, "vivaldi_auction").catch(() => {});
      }
      try {
        await emitMarketData();
      } catch (err) {
        console.error("[Market] Erro ao listar leilões:", err.message);
      }
    });

    socket.on("market_watch", async ({ listingId } = {}) => {
      if (!currentPlayer || !listingId) return;
      try {
        const ex = await db.execute({
          sql: "SELECT 1 FROM market_watchlist WHERE character_id = ? AND listing_id = ?",
          args: [currentPlayer.id, listingId]
        });
        if (ex.rows.length > 0) {
          await db.execute({ sql: "DELETE FROM market_watchlist WHERE character_id = ? AND listing_id = ?", args: [currentPlayer.id, listingId] });
        } else {
          await db.execute({ sql: "INSERT OR IGNORE INTO market_watchlist (character_id, listing_id) VALUES (?, ?)", args: [currentPlayer.id, listingId] });
        }
        await emitMarketData();
      } catch (err) {
        console.error("[Market] Erro em market_watch:", err.message);
      }
    });

    socket.on("market_list_item", async (payload = {}, cb = null) => {
      const reply = (ok, msg, extra = {}) => {
        if (!ok) socket.emit("system_event", { category: "system", text: msg });
        if (typeof cb === "function") cb({ ok, status: ok ? 200 : 400, error: ok ? null : msg, ...extra });
      };
      if (!currentPlayer) return reply(false, "Jogador não autenticado.");
      if (!enforceLimit("market_list_item", 5, 15, 30000)) return reply(false, "Muitas requisições em sequência.");
      const parsedInput = MarketListingInputSchema.safeParse({
        inventoryId: payload?.inventoryId,
        currency: payload?.currency || "gold",
        qty: Number(payload?.qty ?? 1),
        minPrice: Number(payload?.minPrice),
        buyoutPrice: (payload?.buyoutPrice !== null && payload?.buyoutPrice !== undefined && payload?.buyoutPrice !== "") ? Number(payload.buyoutPrice) : null,
        durationHours: Number(payload?.durationHours ?? 24)
      });
      if (!parsedInput.success) {
        return reply(false, parsedInput.error.issues?.[0]?.message || "Quantidade, moeda ou preço inválido para o leilão.");
      }
      const { inventoryId, currency, qty, minPrice, buyoutPrice, durationHours } = parsedInput.data;
      return withPlayerLock(currentPlayer.id, async () => {
      try {
        const invRow = (currentPlayer.inventory || []).find((i) => i.id === inventoryId);
        if (!invRow || Number(invRow.quantity || 0) < qty) {
          return reply(false, "Item não encontrado ou quantidade insuficiente no alforje.");
        }
        if (Number(invRow.equipped || invRow.is_equipped || 0) === 1) {
          return reply(false, "Desequipe o item antes de anunciá-lo no leilão.");
        }

        const itemDef = gameData.items?.get(invRow.item_id) || invRow;
        if (currency === "florins" && !canSellItemForFlorins(itemDef, invRow)) {
          return reply(false, "Este item só pode ser anunciado em Coroas (Ouro). Florins é permitido apenas para Cartas de Gwent, Equipamentos +1+, Pergaminhos de Boss, Minérios e Itens Lendários.");
        }

        const invMeta = parseItemMetadata(invRow.metadata);
        const itemMetaJson = JSON.stringify({
          durability: Number(invRow.durability ?? 100),
          max_durability: Number(invRow.max_durability ?? 100),
          upgrade_level: Number(invRow.upgrade_level ?? 0),
          ...(invMeta ? {
            metadata: invMeta,
            ...(invMeta.target_boss_code ? { target_boss_code: invMeta.target_boss_code, target_boss_name: invMeta.target_boss_name } : {})
          } : {})
        });
        const feePct = currency === "florins" ? 0 : (Number(gameData.getSetting("market_listing_fee_pct", 5)) || 0);
        const listingFee = feePct > 0 ? Math.max(1, Math.ceil(minPrice * (feePct / 100))) : 0;
        const listingId = `list_${crypto.randomUUID()}`;
        let nextGoldAfterTx = currentPlayer.gold;

        const tx = await db.transaction("write");
        try {
          const cntRes = await tx.execute({
            sql: "SELECT COUNT(*) as c FROM market_listings WHERE seller_character_id = ? AND status = 'active' AND ends_at > CURRENT_TIMESTAMP",
            args: [currentPlayer.id]
          });
          if (Number(cntRes.rows?.[0]?.c || 0) >= 5) {
            await tx.rollback();
            return reply(false, "Você atingiu o limite máximo de 5 anúncios ativos ao mesmo tempo.");
          }

          if (listingFee > 0) {
            const gRes = await tx.execute({
              sql: "UPDATE characters SET gold = gold - ? WHERE id = ? AND gold >= ? RETURNING gold",
              args: [listingFee, currentPlayer.id, listingFee]
            });
            if (!gRes.rows?.length) {
              await tx.rollback();
              return reply(false, `Ouro insuficiente para a taxa de listagem (${listingFee} ouro).`);
            }
            nextGoldAfterTx = Number(gRes.rows[0].gold);
            await tx.execute({
              sql: `INSERT INTO audit_transactions (id, character_id, user_id, type, gold_delta, item_id, qty_delta, balance_after, ref)
                    VALUES (?, ?, ?, 'market_listing_fee', ?, ?, ?, ?, ?)`,
              args: [`tx_${crypto.randomUUID()}`, currentPlayer.id, currentPlayer.userId || null, -listingFee, invRow.item_id, qty, nextGoldAfterTx, `fee_${feePct}pct`]
            });
          }

          const invDbRes = await tx.execute({
            sql: "SELECT quantity, COALESCE(equipped, 0) as equipped FROM inventory WHERE id = ? AND character_id = ? LIMIT 1",
            args: [invRow.id, currentPlayer.id]
          });
          if (!invDbRes.rows?.length || Number(invDbRes.rows[0].equipped) === 1 || Number(invDbRes.rows[0].quantity) < qty) {
            await tx.rollback();
            return reply(false, "Item indisponível ou equipado no inventário.");
          }
          if (Number(invDbRes.rows[0].quantity) > qty) {
            await tx.execute({
              sql: "UPDATE inventory SET quantity = quantity - ? WHERE id = ? AND character_id = ? AND quantity >= ?",
              args: [qty, invRow.id, currentPlayer.id, qty]
            });
          } else {
            await tx.execute({
              sql: "DELETE FROM inventory WHERE id = ? AND character_id = ? AND quantity >= ?",
              args: [invRow.id, currentPlayer.id, qty]
            });
          }
          await tx.execute({
            sql: `INSERT INTO market_listings 
                  (id, seller_character_id, seller_user_id, seller_name, item_id, qty, min_price, buyout_price, duration_h, ends_at, item_meta, currency)
                  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now', '+' || ? || ' hours'), ?, ?)`,
            args: [listingId, currentPlayer.id, currentPlayer.userId || null, currentPlayer.name, invRow.item_id, qty, minPrice, buyoutPrice || null, durationHours, durationHours, itemMetaJson, currency]
          });
          await tx.commit();
        } catch (txErr) {
          await tx.rollback().catch(() => {});
          throw txErr;
        }

        currentPlayer.gold = nextGoldAfterTx;
        currentPlayer._goldPersistedValue = nextGoldAfterTx;
        currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);

        socket.emit("system_event", {
          category: "system",
          text: currency === "florins"
            ? "👑 Seu item foi colocado em leilão por Florins com sucesso!"
            : "Seu item foi colocado em leilão com sucesso!"
        });
        socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
        socket.emit("self_stats", currentPlayer.toSelfStats());
        await emitMarketData();
        reply(true, "Anúncio criado", { listingId, currency });
      } catch (err) {
        console.error("[Market] Erro ao criar anúncio:", err.message);
        reply(false, "Erro interno ao criar anúncio.");
      }
      });
    });

    socket.on("market_buyout", async ({ listingId } = {}, cb = null) => {
      const reply = (ok, msg, extra = {}) => {
        if (!ok) socket.emit("system_event", { category: "system", text: msg });
        if (typeof cb === "function") cb({ ok, status: ok ? 200 : 400, error: ok ? null : msg, ...extra });
      };
      if (!currentPlayer) return reply(false, "Jogador não autenticado.");
      return withPlayerLock(currentPlayer.id, async () => {
      try {
          let listing = null;
          let nextBuyerGold = currentPlayer.gold;
          let nextBuyerFlorins = Number(currentPlayer.florins || 0);
          let nextSellerFlorins = null;
          let sellerUserIdResolved = null;
          let prevBidderId = null;
          let prevBidRefund = 0;
          let prevBidderNextGold = null;
          let prevBidderNextFlorins = null;

          const tx = await db.transaction("write");
          try {
            const listRes = await tx.execute({
              sql: "SELECT * FROM market_listings WHERE id = ? AND status = 'active' AND ends_at > CURRENT_TIMESTAMP LIMIT 1",
              args: [listingId]
            });
            if (listRes.rows.length === 0) {
              await tx.rollback();
              return reply(false, "Este anúncio já foi vendido ou expirou.");
            }
            listing = listRes.rows[0];
            sellerUserIdResolved = listing.seller_user_id || null;
            if (!sellerUserIdResolved) {
              const sRes = await tx.execute({ sql: "SELECT user_id FROM characters WHERE id = ? LIMIT 1", args: [listing.seller_character_id] });
              sellerUserIdResolved = sRes.rows?.[0]?.user_id || null;
            }
            if (listing.seller_character_id === currentPlayer.id || (sellerUserIdResolved && currentPlayer.userId && sellerUserIdResolved === currentPlayer.userId)) {
              await tx.rollback();
              return reply(false, "Você não pode comprar o próprio anúncio (mesma conta).");
            }
            const currency = listing.currency === "florins" ? "florins" : "gold";
            const buyoutPrice = Number(listing.buyout_price || 0);
            const curBid = Number(listing.current_bid || 0);
            if (buyoutPrice <= 0 || buyoutPrice < curBid) {
              await tx.rollback();
              return reply(false, "Este anúncio não permite compra imediata válida.");
            }

            if (currency === "florins") {
              if (!currentPlayer.userId) {
                await tx.rollback();
                return reply(false, "Conta inválida para transação em Florins.");
              }
              const fRes = await tx.execute({
                sql: "UPDATE users SET florins = florins - ? WHERE id = ? AND florins >= ? RETURNING florins",
                args: [buyoutPrice, currentPlayer.userId, buyoutPrice]
              });
              if (!fRes.rows?.length) {
                await tx.rollback();
                return reply(false, "Você não possui Florins suficientes para comprar este item.");
              }
              nextBuyerFlorins = Number(fRes.rows[0].florins);
            } else {
              const gRes = await tx.execute({
                sql: "UPDATE characters SET gold = gold - ? WHERE id = ? AND gold >= ? RETURNING gold",
                args: [buyoutPrice, currentPlayer.id, buyoutPrice]
              });
              if (!gRes.rows?.length) {
                await tx.rollback();
                return reply(false, "Você não possui coroas suficientes para comprar este item.");
              }
              nextBuyerGold = Number(gRes.rows[0].gold);
            }

            const markRes = await tx.execute({
              sql: "UPDATE market_listings SET status = 'sold' WHERE id = ? AND status = 'active' AND ends_at > CURRENT_TIMESTAMP",
              args: [listingId]
            });
            if (Number(markRes.rowsAffected || 0) !== 1) {
              await tx.rollback();
              return reply(false, "Outro jogador arrematou este item instantes antes.");
            }

            prevBidderId = listing.highest_bidder_id || listing.bidder_character_id || null;
            prevBidRefund = curBid;
            if (prevBidderId && prevBidRefund > 0) {
              if (currency === "florins") {
                const pbRes = await tx.execute({ sql: "SELECT user_id FROM characters WHERE id = ? LIMIT 1", args: [prevBidderId] });
                const prevUid = pbRes.rows?.[0]?.user_id || null;
                if (prevUid) {
                  const refF = await tx.execute({
                    sql: "UPDATE users SET florins = florins + ? WHERE id = ? RETURNING florins",
                    args: [prevBidRefund, prevUid]
                  });
                  if (refF.rows?.length) prevBidderNextFlorins = Number(refF.rows[0].florins);
                }
              } else {
                const refRes = await tx.execute({
                  sql: "UPDATE characters SET gold = MIN(1000000000, gold + ?) WHERE id = ? RETURNING gold",
                  args: [prevBidRefund, prevBidderId]
                });
                if (refRes.rows?.length) {
                  prevBidderNextGold = Number(refRes.rows[0].gold);
                }
              }
            }

            const buyerMailId = `mail_${crypto.randomUUID()}`;
            let parsedMeta = null;
            if (listing.item_meta) {
              try { parsedMeta = JSON.parse(listing.item_meta); } catch {}
            }
            const buyerMailPayload = JSON.stringify([{
              itemId: listing.item_id,
              qty: listing.qty,
              ...(parsedMeta ? { meta: parsedMeta } : {})
            }]);

            if (currency === "florins") {
              if (sellerUserIdResolved) {
                const sCred = await tx.execute({
                  sql: "UPDATE users SET florins = florins + ? WHERE id = ? RETURNING florins",
                  args: [buyoutPrice, sellerUserIdResolved]
                });
                if (sCred.rows?.length) nextSellerFlorins = Number(sCred.rows[0].florins);
              }
              await tx.execute({
                sql: `INSERT INTO mail (id, to_character_id, from_name, subject, body, gold, items, expires_at)
                      VALUES (?, ?, 'Casa de Leilões', 'Item Vendido (Florins)!', ?, 0, '[]', datetime('now', '+30 days'))`,
                args: [`mail_${crypto.randomUUID()}`, listing.seller_character_id, `Seu item foi vendido por ${buyoutPrice} Florins (taxa 0%). O saldo já foi creditado na sua conta.`]
              });
              await tx.execute({
                sql: `INSERT INTO audit_transactions (id, character_id, user_id, type, gold_delta, item_id, qty_delta, balance_after, ref, ip)
                      VALUES (?, ?, ?, 'market_buyout_florins', 0, ?, ?, ?, ?, ?)`,
                args: [`tx_${crypto.randomUUID()}`, currentPlayer.id, currentPlayer.userId || null, listing.item_id, listing.qty, nextBuyerFlorins, `${listingId}:-${buyoutPrice}f:seller=${sellerUserIdResolved}`, clientIp || "127.0.0.1"]
              });
            } else {
              const payout = Math.round(buyoutPrice * 0.95);
              await tx.execute({
                sql: `INSERT INTO mail (id, to_character_id, from_name, subject, body, gold, items, expires_at)
                      VALUES (?, ?, 'Casa de Leilões', 'Item Vendido!', 'Seu item foi arrematado. Segue o pagamento após dedução de 5% de taxa.', ?, '[]', datetime('now', '+30 days'))`,
                args: [`mail_${crypto.randomUUID()}`, listing.seller_character_id, payout]
              });
              await tx.execute({
                sql: `INSERT INTO audit_transactions (id, character_id, user_id, type, gold_delta, item_id, qty_delta, balance_after, ref, ip)
                      VALUES (?, ?, ?, 'market_buyout', ?, ?, ?, ?, ?, ?)`,
                args: [`tx_${crypto.randomUUID()}`, currentPlayer.id, currentPlayer.userId || null, -buyoutPrice, listing.item_id, listing.qty, nextBuyerGold, listingId, clientIp || "127.0.0.1"]
              });
            }

            await tx.execute({
              sql: `INSERT INTO mail (id, to_character_id, from_name, subject, body, gold, items, expires_at)
                    VALUES (?, ?, 'Casa de Leilões', 'Compra no Mercado', 'Item arrematado com sucesso na Casa de Leilões.', 0, ?, datetime('now', '+30 days'))`,
              args: [buyerMailId, currentPlayer.id, buyerMailPayload]
            });
            await tx.commit();

            if (currency === "florins") {
              currentPlayer.florins = nextBuyerFlorins;
              if (sellerUserIdResolved && nextSellerFlorins !== null) {
                for (const pl of gameEngine.players.values()) {
                  if (pl && pl.userId === sellerUserIdResolved) {
                    pl.florins = nextSellerFlorins;
                    if (pl.socketId) {
                      io.to(pl.socketId).emit("florins_gained", { amount: buyoutPrice, totalFlorins: nextSellerFlorins });
                      io.to(pl.socketId).emit("self_stats", pl.toSelfStats());
                      io.to(pl.socketId).emit("system_event", { category: "reward", text: `👑 Seu item no leilão foi vendido por +${buyoutPrice} Florins!` });
                    }
                  }
                }
              }
            } else {
              currentPlayer.gold = nextBuyerGold;
              currentPlayer._goldPersistedValue = nextBuyerGold;
              socket.emit("gold_gained", { amount: -Number(listing.buyout_price) });
            }

            if (prevBidderId && (prevBidderNextGold !== null || prevBidderNextFlorins !== null)) {
              const onlinePrev = gameEngine.findPlayerById ? gameEngine.findPlayerById(prevBidderId) : Array.from(gameEngine.players.values()).find((p) => p.id === prevBidderId);
              if (onlinePrev) {
                if (currency === "florins" && prevBidderNextFlorins !== null) {
                  onlinePrev.florins = prevBidderNextFlorins;
                } else if (prevBidderNextGold !== null) {
                  onlinePrev.gold = prevBidderNextGold;
                  onlinePrev._goldPersistedValue = prevBidderNextGold;
                }
                io.to(onlinePrev.socketId).emit("inventory_data", { items: onlinePrev.inventory, gold: onlinePrev.gold });
                io.to(onlinePrev.socketId).emit("self_stats", onlinePrev.toSelfStats());
                io.to(onlinePrev.socketId).emit("system_event", {
                  category: "system",
                  text: currency === "florins"
                    ? `👑 Outro jogador comprou o item. Seu lance de ${prevBidRefund} Florins foi devolvido.`
                    : `💰 Outro jogador comprou o item. Seu lance de ${prevBidRefund} ouro foi devolvido.`
                });
              }
            }

            // Auto-resgate best-effort: se falhar ou alforje cheio, o item já está garantido no Correio
            let claimedDirectly = false;
            try {
              const addRes = await PersistenceManager.addItemToInventory(
                currentPlayer.id,
                listing.item_id,
                listing.qty,
                currentPlayer.maxInventorySlots || 60,
                { skipLock: true, meta: parsedMeta }
              );
              if (addRes?.success) {
                await db.execute({ sql: "UPDATE mail SET claimed = 1 WHERE id = ?", args: [buyerMailId] }).catch(() => {});
                claimedDirectly = true;
              }
            } catch {}

            currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
            socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
            socket.emit("self_stats", currentPlayer.toSelfStats());
            socket.emit("system_event", {
              category: "system",
              text: claimedDirectly
                ? "Compra realizada com sucesso! O item está no seu alforje."
                : "📬 Compra realizada! O item foi entregue no seu Correio."
            });
            await emitMarketData();
            reply(true, "Compra concluída", { listingId, currency, claimedDirectly });
          } catch (txErr) {
            await tx.rollback().catch(() => {});
            throw txErr;
          }
        } catch (err) {
          console.error("[Market] Erro na compra imediata:", err.message);
          socket.emit("system_event", { category: "system", text: "❌ Falha ao concluir compra na Casa de Leilões. Tente novamente." });
          reply(false, "Erro ao concluir compra na Casa de Leilões.");
        }
      });
    });

    // 11. Interação Autoritativa com Eventos do Continente e No-Code
    const handleAuthoritativeEvent = async (ev, triggerSource) => {
      if (!currentPlayer || !ev) return;
      try {
        if (!ev || !ev.id) return;

        // 1. Avaliação Autoritativa de Condições (SE)
        let conditionsPassed = true;
        const condList = ev.conditions || ev.pages?.[0]?.conditions;

        if (Array.isArray(condList) && condList.length > 0) {
          for (const c of condList) {
            if (c.type === "level") {
              const pLvl = currentPlayer.level || 1;
              if (c.op === ">=" && pLvl < c.value) { conditionsPassed = false; break; }
              if (c.op === "<=" && pLvl > c.value) { conditionsPassed = false; break; }
              if (c.op === "==" && pLvl !== c.value) { conditionsPassed = false; break; }
            } else if (c.type === "gold") {
              const pGold = currentPlayer.gold || 0;
              if (pGold < c.qty) { conditionsPassed = false; break; }
            } else if (c.type === "item") {
              const itemRow = await db.execute({
                sql: "SELECT quantity FROM inventory WHERE character_id = ? AND item_id = ?",
                args: [currentPlayer.id, c.itemId]
              });
              const qty = itemRow.rows[0]?.quantity || 0;
              if (qty < (c.qty || 1)) { conditionsPassed = false; break; }
            } else if (c.type === "switch") {
              const swScope = c.scope || "player";
              let isActive = false;
              if (swScope === "global") {
                const swRow = await db.execute({
                  sql: "SELECT value, is_active FROM game_switches WHERE id = ?",
                  args: [c.switchId]
                });
                isActive = !!(swRow.rows[0]?.value || swRow.rows[0]?.is_active);
              } else {
                const swRow = await db.execute({
                  sql: "SELECT is_active FROM character_switches WHERE character_id = ? AND switch_id = ?",
                  args: [currentPlayer.id, c.switchId]
                });
                isActive = !!swRow.rows[0]?.is_active;
              }
              const expected = (c.state === "ON" || c.state === 1);
              if (isActive !== expected) { conditionsPassed = false; break; }
            } else if (c.type === "variable") {
              const varScope = c.scope || "player";
              let curVal = 0;
              if (varScope === "global") {
                const varRow = await db.execute({
                  sql: "SELECT value FROM game_variables WHERE id = ?",
                  args: [c.variableId]
                });
                curVal = Number(varRow.rows[0]?.value) || 0;
              } else {
                const varRow = await db.execute({
                  sql: "SELECT value FROM character_variables WHERE character_id = ? AND variable_id = ?",
                  args: [currentPlayer.id, c.variableId]
                });
                curVal = Number(varRow.rows[0]?.value) || 0;
              }
              const targetVal = Number(c.value) || 0;
              const op = c.op || ">=";
              if (op === ">=" && curVal < targetVal) { conditionsPassed = false; break; }
              if (op === "<=" && curVal > targetVal) { conditionsPassed = false; break; }
              if (op === "==" && curVal !== targetVal) { conditionsPassed = false; break; }
              if (op === ">" && curVal <= targetVal) { conditionsPassed = false; break; }
              if (op === "<" && curVal >= targetVal) { conditionsPassed = false; break; }
            } else if (c.type === "party") {
              if (c.inParty && !currentPlayer.partyId) { conditionsPassed = false; break; }
              if (!c.inParty && currentPlayer.partyId) { conditionsPassed = false; break; }
            } else if (c.type === "rng") {
              const roll = Math.random() * 100;
              if (roll > (c.chance || 50)) { conditionsPassed = false; break; }
            }
          }
        }

        // 2. Seleção de Ações (ENTÃO ou SENÃO)
        const actionsToRun = conditionsPassed 
          ? (ev.thenActions || ev.actions || ev.commands || ev.pages?.[0]?.commands || []) 
          : (ev.elseActions || []);

        const clientActions = [];
        for (const act of actionsToRun) {
          if (act.type === "give_reward" || act.code === "MMO_GIVE_REWARD") {
            const rewardKey = `ev_rew_${currentPlayer.mapId}_${ev.id}`;
            if (!currentPlayer._eventRewardLocks) currentPlayer._eventRewardLocks = new Set();
            if (currentPlayer._eventRewardLocks.has(rewardKey) || currentPlayer.flags?.[rewardKey]) {
              continue;
            }
            currentPlayer._eventRewardLocks.add(rewardKey);
            currentPlayer.flags = currentPlayer.flags || {};
            currentPlayer.flags[rewardKey] = Date.now();
            const addGold = Number(act.gold) || 0;
            const addExp = Number(act.exp) || 0;
            if (addGold > 0) {
              await PersistenceManager.earnGold(currentPlayer, addGold, "event_give_reward");
              socket.emit("system_event", { category: "reward", text: `+${addGold} Coroas obtidas pelo evento!` });
            }
            if (addExp > 0) {
              currentPlayer.addExp(addExp);
              socket.emit("system_event", { category: "reward", text: `+${addExp} EXP obtida pelo evento!` });
            }
            clientActions.push({ type: "reward_received", gold: addGold, exp: addExp });
          } else if (act.type === "mirror_random_teleport") {
            const nowM = Date.now();
            if (currentPlayer._portalCooldownUntil && nowM < currentPlayer._portalCooldownUntil) continue;
            const targets = Array.isArray(act.targets) && act.targets.length > 0
              ? act.targets
              : [{ x: 19, y: 8 }, { x: 19, y: 7 }, { x: 21, y: 6 }, { x: 22, y: 5 }];
            const chosen = targets[Math.floor(Math.random() * targets.length)];
            const curMapInfo = gameEngine.mapManager.getMap(currentPlayer.mapId);
            const mScale = Number(curMapInfo?.mapScale || 1.0);
            const px = Math.round((Number(chosen.x) * 32 + 16) * mScale);
            const py = Math.round((Number(chosen.y) * 32 + 16) * mScale);
            currentPlayer._portalCooldownUntil = nowM + 900;
            currentPlayer.x = px;
            currentPlayer.y = py;
            currentPlayer.isMoving = false;
            currentPlayer.resetMovementBudget?.();
            clientActions.push({ type: "teleport", x: px, y: py });
            socket.emit("mirror_teleport_flash", { x: px, y: py });
          } else if (act.type === "teleport" || act.code === "TRANSFER_PLAYER") {
            const destMap = act.mapId || currentPlayer.mapId;
            const destTx = act.x !== undefined ? act.x : 15;
            const destTy = act.y !== undefined ? act.y : 15;
            if (destMap !== currentPlayer.mapId) {
              const pref = (act.x !== undefined && act.y !== undefined) ? { x: Number(act.x), y: Number(act.y) } : null;
              await doFastTravel(destMap, { bypassUnlockCheck: true, preferredTile: pref });
            } else {
              const curMapInfo = gameEngine.mapManager.getMap(currentPlayer.mapId);
              const mScale = Number(curMapInfo?.mapScale || 1.0);
              const px = Math.round((destTx * 32 + 16) * mScale);
              const py = Math.round((destTy * 32 + 16) * mScale);
              currentPlayer.x = px;
              currentPlayer.y = py;
              currentPlayer.resetMovementBudget?.();
              clientActions.push({ type: "teleport", x: px, y: py });
            }
          } else if (act.type === "open_shop" || act.code === "MMO_OPEN_SHOP") {
            clientActions.push({ type: "open_market", shopId: act.shopId });
          } else if (act.type === "show_dialog" || act.code === "SHOW_TEXT") {
            clientActions.push({ type: "show_text", speaker: act.speaker || "NPC", text: act.text });
          } else if (act.type === "play_fx" || act.code === "PLAY_FX") {
            clientActions.push({ type: "play_anim", animKey: act.animKey || "anim_heal", sound: act.sound });
          } else if (act.type === "toggle_switch" || act.code === "CONTROL_SWITCHES") {
            const sId = act.switchId || 1;
            const sVal = (act.state === "ON" || act.value === 1) ? 1 : 0;
            const sScope = act.scope || "player";
            if (sScope === "global") {
              await db.execute({
                sql: "INSERT INTO game_switches (id, name, value, updated_at) VALUES (?, 'Switch_' || ?, ?, CURRENT_TIMESTAMP) ON CONFLICT(id) DO UPDATE SET value = ?, updated_at = CURRENT_TIMESTAMP",
                args: [sId, sId, sVal, sVal]
              });
            } else {
              await db.execute({
                sql: "INSERT INTO character_switches (character_id, switch_id, is_active, updated_at) VALUES (?, ?, ?, CURRENT_TIMESTAMP) ON CONFLICT(character_id, switch_id) DO UPDATE SET is_active = ?, updated_at = CURRENT_TIMESTAMP",
                args: [currentPlayer.id, sId, sVal, sVal]
              });
            }
          } else if (act.type === "set_variable" || act.code === "CONTROL_VARIABLES") {
            const vId = act.variableId || 1;
            const vOp = act.op || "=";
            const vVal = Number(act.value) || 0;
            const vScope = act.scope || "player";
            if (vScope === "global") {
              const curRow = await db.execute({ sql: "SELECT value FROM game_variables WHERE id = ?", args: [vId] });
              const curVal = curRow.rows.length > 0 ? (Number(curRow.rows[0].value) || 0) : 0;
              let finalVal = vVal;
              if (vOp === "+") finalVal = curVal + vVal;
              else if (vOp === "-") finalVal = curVal - vVal;
              await db.execute({
                sql: "INSERT INTO game_variables (id, name, value, updated_at) VALUES (?, 'Var_' || ?, ?, CURRENT_TIMESTAMP) ON CONFLICT(id) DO UPDATE SET value = ?, updated_at = CURRENT_TIMESTAMP",
                args: [vId, vId, finalVal, finalVal]
              });
            } else {
              const curRow = await db.execute({ sql: "SELECT value FROM character_variables WHERE character_id = ? AND variable_id = ?", args: [currentPlayer.id, vId] });
              const curVal = curRow.rows.length > 0 ? (Number(curRow.rows[0].value) || 0) : 0;
              let finalVal = vVal;
              if (vOp === "+") finalVal = curVal + vVal;
              else if (vOp === "-") finalVal = curVal - vVal;
              await db.execute({
                sql: "INSERT INTO character_variables (character_id, variable_id, value, updated_at) VALUES (?, ?, ?, CURRENT_TIMESTAMP) ON CONFLICT(character_id, variable_id) DO UPDATE SET value = ?, updated_at = CURRENT_TIMESTAMP",
                args: [currentPlayer.id, vId, finalVal, finalVal]
              });
            }
          } else {
            clientActions.push(act);
          }
        }

        socket.emit("event_actions", {
          eventId: ev.id,
          actions: clientActions
        });
      } catch (err) {
        console.error("[Socket] Erro na execução autoritativa de evento:", err.message);
      }
    };

    // 11. Interação com Botão de Ação / Clique (PLAYER_INTERACT_E)
    socket.on("tile_interact", async ({ eventId, tileX, tileY } = {}) => {
      if (!currentPlayer) return;
      const hasId = Boolean(eventId && typeof eventId === "string");
      const hasCoords = Number.isFinite(Number(tileX)) && Number.isFinite(Number(tileY));
      if (!hasId && !hasCoords) return;
      const now = Date.now();
      if (socket._lastEventInteractTime && (now - socket._lastEventInteractTime < 450)) return;
      socket._lastEventInteractTime = now;
      if (!socket._interactKeyCooldowns) socket._interactKeyCooldowns = new Map();
      const interactKey = `tile:${currentPlayer.id}:${hasId ? eventId : `${tileX}_${tileY}`}`;
      if (now - Number(socket._interactKeyCooldowns.get(interactKey) || 0) < 600) return;
      socket._interactKeyCooldowns.set(interactKey, now);

      const map = gameEngine.mapManager.getMapStrict(currentPlayer.mapId);
      if (!map || !map.data || !map.data.events) return;
      const mapScale = Number(map.mapScale || 1.0);

      const ev = hasId
        ? map.data.events.find((e) => e.id === eventId)
        : map.data.events.find((e) => {
            const ew = Math.max(1, Number(e.width || e.w || 1));
            const eh = Math.max(1, Number(e.height || e.h || 1));
            const tx = Number(tileX);
            const ty = Number(tileY);
            return (tx >= e.x && tx < e.x + ew && ty >= e.y && ty < e.y + eh)
              || (Math.abs(e.x - tx) <= 1 && Math.abs(e.y - ty) <= 1);
          });
      if (ev) {
        const ew = Math.max(1, Number(ev.width || ev.w || 1));
        const eh = Math.max(1, Number(ev.height || ev.h || 1));
        const minX = ev.x * 32 * mapScale;
        const maxX = (ev.x + ew) * 32 * mapScale;
        const minY = ev.y * 32 * mapScale;
        const maxY = (ev.y + eh) * 32 * mapScale;
        const clampedX = Math.max(minX, Math.min(maxX, currentPlayer.x));
        const clampedY = Math.max(minY, Math.min(maxY, currentPlayer.y));
        const dist = Math.hypot(currentPlayer.x - clampedX, currentPlayer.y - clampedY);
        if (dist > 96 * mapScale) {
          console.warn(`[Security] Jogador ${currentPlayer.name} tentou interagir com evento ${ev.name} fora do alcance (${dist.toFixed(1)}px).`);
          return;
        }
        await handleAuthoritativeEvent(ev, "interact");
      }
    });

    // 11.1 Gatilho de Passar por Cima (PLAYER_STEP / Player Touch)
    socket.on("player_step_event", async ({ eventId, tileX, tileY } = {}) => {
      if (!currentPlayer) return;
      const hasId = Boolean(eventId && typeof eventId === "string");
      const hasCoords = Number.isFinite(Number(tileX)) && Number.isFinite(Number(tileY));
      if (!hasId && !hasCoords) return;
      const now = Date.now();
      if (socket._lastEventStepTime && (now - socket._lastEventStepTime < 400)) return;
      socket._lastEventStepTime = now;

      const map = gameEngine.mapManager.getMapStrict(currentPlayer.mapId);
      if (!map || !map.data || !map.data.events) return;
      const mapScale = Number(map.mapScale || 1.0);

      const ev = hasId
        ? map.data.events.find((e) => e.id === eventId)
        : map.data.events.find((e) => e.x === Number(tileX) && e.y === Number(tileY) && (e.trigger === 1 || e.trigger === "PLAYER_STEP" || e.triggerTypeNum === 1));
      if (ev) {
        // Cooldown server-side de 1000ms por (player.id, eventId) contra spam de pacotes simultâneos
        const evKey = `${currentPlayer.id}:${ev.id || `${ev.x}_${ev.y}`}`;
        if (!currentPlayer._floorEventCooldowns) currentPlayer._floorEventCooldowns = new Map();
        const lastEvTs = currentPlayer._floorEventCooldowns.get(evKey) || 0;
        if (now - lastEvTs < 1000) return;
        currentPlayer._floorEventCooldowns.set(evKey, now);

        const ew = Math.max(1, Number(ev.width || ev.w || 1));
        const eh = Math.max(1, Number(ev.height || ev.h || 1));
        const minX = ev.x * 32 * mapScale;
        const maxX = (ev.x + ew) * 32 * mapScale;
        const minY = ev.y * 32 * mapScale;
        const maxY = (ev.y + eh) * 32 * mapScale;
        const clampedX = Math.max(minX, Math.min(maxX, currentPlayer.x));
        const clampedY = Math.max(minY, Math.min(maxY, currentPlayer.y));
        const dist = Math.hypot(currentPlayer.x - clampedX, currentPlayer.y - clampedY);
        if (dist > 64 * mapScale) {
          console.warn(`[Security] Jogador ${currentPlayer.name} pisou fora do alcance (${dist.toFixed(1)}px).`);
          return;
        }
        await handleAuthoritativeEvent(ev, "step");
      }
    });

    // 11.2 Compra de Itens em Loja 100% Autoritativa (valida NPC no mapa, proximidade, catálogo da loja, preço real, qty e nível)
    socket.on("npc_shop_open", ({ npcId } = {}) => {
      if (!currentPlayer || !npcId) return;
      const npc = gameEngine.mapManager.npcs.get(npcId)
        || Array.from(gameEngine.mapManager.npcs.values()).find((n) => n.id === npcId || n.npcId === npcId || n.code === npcId);
      if (!npc) return;
      const isTomira = String(npc.id || npcId).toLowerCase() === "tomira";
      const rawList = Array.isArray(npc.shopItems) ? npc.shopItems : [];
      const enriched = rawList
        .filter((entry) => {
          const iid = String(entry.itemId || entry.item_id || entry.id || "");
          return iid && (!isTomira || !iid.startsWith("bomb_"));
        })
        .map((entry) => {
          const iid = String(entry.itemId || entry.item_id || entry.id || "");
          const def = gameData.items?.get(iid);
          return {
            ...entry,
            itemId: iid,
            name: def?.name || entry.name || iid,
            icon_url: def?.icon_url || entry.icon_url || def?.icon || "",
            description: def?.description || entry.description || "",
            rarity: def?.rarity || entry.rarity || "common",
            stat_bonus: def?.stat_bonus || entry.stat_bonus || "{}",
            equip_slot: def?.equip_slot || entry.equip_slot || "none",
            type: def?.type || entry.type || "consumable",
            value: def?.value ?? entry.value ?? entry.price ?? 0
          };
        });
      socket.emit("npc_shop_data", { npcId: npc.id || npcId, npcName: npc.name || "Mercador", shopItems: enriched });
    });

    socket.on("shop_buy", async ({ npcId, itemId, qty = 1 } = {}) => {
      if (!currentPlayer || currentPlayer.isDead) return;
      if (!enforceLimit("shop_buy", 10, 30, 10000)) return;

      return withPlayerLock(currentPlayer.id, async () => {
      try {
          const safeQty = Math.floor(Number(qty ?? 1));
          if (!Number.isInteger(safeQty) || safeQty <= 0 || safeQty > 99) {
            return socket.emit("system_event", { category: "system", text: "Quantidade de compra inválida (1 a 99)." });
          }
          if (!npcId || !itemId) {
            return socket.emit("system_event", { category: "system", text: "Dados da loja inválidos." });
          }

          // 1. Valida que o NPC existe (sem trava de distância)
          const npc = gameEngine.mapManager.npcs.get(npcId)
            || Array.from(gameEngine.mapManager.npcs.values()).find((n) => n.id === npcId || n.npcId === npcId || n.code === npcId);
          if (!npc) {
            return socket.emit("system_event", { category: "system", text: "Comerciante não encontrado." });
          }

          // 2. Valida que o item pertence à loja daquele NPC e usa o preço autoritativo do servidor
          const shopList = Array.isArray(npc.shopItems) ? npc.shopItems : [];
          const shopEntry = shopList.find((s) => (s.item_id || s.itemId || s.id) === itemId);
          if (!shopEntry) {
            return socket.emit("system_event", { category: "system", text: "Este item não está à venda nesta loja." });
          }

          // Fase 1.7: Bloqueia venda de itens marcados como 'unimplemented'
          const itemDef = gameData.items?.get(itemId);
          if (itemDef && itemDef.status === "unimplemented") {
            return socket.emit("system_event", { category: "system", text: "Este item está temporariamente indisponível para compra." });
          }

          const reqLevel = Number(shopEntry.required_level || 1);
          if (currentPlayer.level < reqLevel) {
            return socket.emit("system_event", { category: "system", text: `Nível ${reqLevel} necessário para comprar este item.` });
          }

          const fakeRichActive = currentPlayer._gaunterFakeRichUntil && Date.now() < currentPlayer._gaunterFakeRichUntil;
          const unitPrice = fakeRichActive ? 999999999 : Number(shopEntry.price);
          if (!Number.isFinite(unitPrice) || unitPrice < 0 || (!fakeRichActive && unitPrice > 10000000)) {
            return socket.emit("system_event", { category: "system", text: "Preço do item inválido na loja." });
          }
          const goldCost = unitPrice * safeQty;
          if (!Number.isSafeInteger(goldCost) || goldCost < 0) {
            return socket.emit("system_event", { category: "system", text: "Valor total inválido." });
          }

          // 3. Dedução atômica de ouro no banco (spendGold antes de entregar item)
          const spendRes = await PersistenceManager.spendGold(currentPlayer, goldCost, "shop_buy", { skipLock: true });
          if (!spendRes.ok) {
            return socket.emit("system_event", { category: "system", text: "Você não possui coroas suficientes para comprar este item." });
          }
          PersistenceManager.logAuditTransaction({
            characterId: currentPlayer.id,
            userId: currentPlayer.userId,
            type: "shop_buy",
            goldDelta: -goldCost,
            itemId,
            qtyDelta: safeQty,
            balanceAfter: currentPlayer.gold,
            ref: npcId,
            ip: clientIp
          });
          socket.emit("gold_gained", { amount: -goldCost });

          const addRes = await PersistenceManager.addItemToInventory(currentPlayer.id, itemId, safeQty, currentPlayer.maxInventorySlots || 60, { skipLock: true });
          if (!addRes?.success) {
            await PersistenceManager.earnGold(currentPlayer, goldCost, "shop_buy_refund", { skipLock: true });
            socket.emit("gold_gained", { amount: goldCost });
            socket.emit("self_stats", currentPlayer.toSelfStats());
            return socket.emit("system_event", { category: "system", text: addRes?.reason || "Inventário cheio! Compra estornada." });
          }
          currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);

          socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
          socket.emit("self_stats", currentPlayer.toSelfStats());
          const boughtRow = currentPlayer.inventory.find((i) => i.item_id === itemId);
          const boughtTpl = gameData.items.get(itemId);
          socket.emit("shop_buy_success", {
            inventoryId: boughtRow?.id || null,
            itemId,
            name: boughtTpl?.name || boughtRow?.name || itemId,
            type: boughtTpl?.type || boughtRow?.type || "consumable",
            icon_url: boughtTpl?.icon_url || boughtTpl?.icon || "",
            quantity: boughtRow?.quantity || safeQty
          });
          socket.emit("system_event", { category: "system", text: `Compra concluída (${safeQty}x) por ${goldCost} Coroas!` });
        } catch (err) {
          console.error("[Shop] Erro ao comprar item da loja:", err.message);
          socket.emit("system_event", { category: "system", text: `❌ Erro ao comprar item: ${err.message}` });
        }
      });
    });

    // Confirmação server-authoritative da Runa Ofieri (soma zero + ±20% rígido por atributo + não acumulável)
    socket.on("confirm_runa_ofieri", async ({ inventoryId, offsets } = {}) => {
      if (!currentPlayer || currentPlayer.isDead) return;
      return withPlayerLock(currentPlayer.id, async () => {
        try {
          const itemRow = (currentPlayer.inventory || []).find((i) => i.id === inventoryId && i.item_id === "runa_ofieri" && Number(i.quantity || 0) >= 1);
          if (!itemRow) {
            return socket.emit("runa_ofieri_result", { ok: false, text: "Runa Ofieri não encontrada no inventário." });
          }
          if (!offsets || typeof offsets !== "object") {
            return socket.emit("runa_ofieri_result", { ok: false, text: "Dados de redistribuição inválidos." });
          }

          const ALLOWED_KEYS = new Set(["hp", "energy", "attack", "magicAtk", "defense", "magicDef"]);
          for (const k of Object.keys(offsets)) {
            if (!ALLOWED_KEYS.has(k)) {
              return socket.emit("runa_ofieri_result", { ok: false, text: `Atributo não permitido na Runa Ofieri: ${k}` });
            }
          }

          const nat = currentPlayer.getNaturalBaseStats();
          const natMap = {
            hp: nat.hp,
            energy: nat.energy,
            attack: nat.physAtk,
            magicAtk: nat.magicAtk,
            defense: nat.physDef,
            magicDef: nat.magicDef
          };
          const WEIGHTS = { hp: 8, energy: 4, attack: 1, magicAtk: 1, defense: 1, magicDef: 1 };

          const validated = {};
          let budgetSum = 0;
          for (const k of ALLOWED_KEYS) {
            const rawVal = Number(offsets[k] ?? 0);
            if (!Number.isFinite(rawVal) || !Number.isInteger(rawVal)) {
              return socket.emit("runa_ofieri_result", { ok: false, text: `Valor inválido para ${k}.` });
            }
            const step = WEIGHTS[k];
            if (rawVal % step !== 0) {
              return socket.emit("runa_ofieri_result", { ok: false, text: `${k} deve variar em múltiplos de ${step}.` });
            }
            const maxDelta = Math.floor(Math.max(0, natMap[k]) * 0.20);
            if (Math.abs(rawVal) > maxDelta) {
              return socket.emit("runa_ofieri_result", { ok: false, text: `${k} excede o limite de ±20% (±${maxDelta}).` });
            }
            validated[k] = rawVal;
            budgetSum += (rawVal / step);
          }

          if (budgetSum !== 0) {
            return socket.emit("runa_ofieri_result", { ok: false, text: `Soma líquida deve ser 0 (saldo atual: ${budgetSum}).` });
          }

          // Consome exatamente 1 unidade de runa_ofieri
          let consRes;
          if (Number(itemRow.quantity || 1) > 1) {
            consRes = await db.execute({
              sql: "UPDATE inventory SET quantity = quantity - 1 WHERE id = ? AND character_id = ? AND quantity >= 1",
              args: [itemRow.id, currentPlayer.id]
            });
          } else {
            consRes = await db.execute({
              sql: "DELETE FROM inventory WHERE id = ? AND character_id = ?",
              args: [itemRow.id, currentPlayer.id]
            });
          }
          if (Number(consRes?.rowsAffected || 0) !== 1) {
            return socket.emit("runa_ofieri_result", { ok: false, text: "Falha ao consumir Runa Ofieri." });
          }

          // Substitui (não acumula) os offsets anteriores no personagem
          currentPlayer.flags = currentPlayer.flags || {};
          currentPlayer.flags.runa_ofieri_offsets = validated;
          currentPlayer.markDirty?.("flags");
          await db.execute({
            sql: "UPDATE characters SET flags = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
            args: [JSON.stringify(currentPlayer.flags), currentPlayer.id]
          });

          currentPlayer.recalculateStats();
          currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
          socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
          socket.emit("self_stats", currentPlayer.toSelfStats());
          socket.emit("runa_ofieri_result", { ok: true, text: "✨ Redistribuição Ofieri aplicada com sucesso!" });
        } catch (err) {
          console.error("[confirm_runa_ofieri ERR]", err);
          socket.emit("runa_ofieri_result", { ok: false, text: "Erro interno ao aplicar Runa Ofieri." });
        }
      });
    });

    // Venda de item para NPC pagando exatamente 50% do valor cadastrado no banco de dados
    socket.on("shop_sell", async ({ npcId, inventoryId, qty = 1 } = {}) => {
      if (!currentPlayer || currentPlayer.isDead) return;
      if (!enforceLimit("shop_sell", 10, 30, 10000)) return;

      return withPlayerLock(currentPlayer.id, async () => {
      try {
          const safeQty = Math.floor(Number(qty ?? 1));
          if (!Number.isInteger(safeQty) || safeQty <= 0 || safeQty > 999) {
            return socket.emit("system_event", { category: "system", text: "Quantidade de venda inválida." });
          }
          const npc = gameEngine.mapManager.npcs.get(npcId)
            || Array.from(gameEngine.mapManager.npcs.values()).find((n) => n.id === npcId || n.npcId === npcId || n.code === npcId);
          if (!npc) {
            return socket.emit("system_event", { category: "system", text: "Comerciante não encontrado." });
          }

          const invRow = (currentPlayer.inventory || []).find((i) => i.id === inventoryId);
          if (!invRow || Number(invRow.quantity || 0) < safeQty) {
            return socket.emit("system_event", { category: "system", text: "Item ou quantidade insuficiente no inventário." });
          }
          if (invRow.equipped || invRow.is_equipped) {
            return socket.emit("system_event", { category: "system", text: "Desequipe o item antes de vendê-lo." });
          }

          const itemDef = gameData.items?.get(invRow.item_id);
          const sellType = String(itemDef?.type || invRow.type || "").toLowerCase();
          const isSellBlocked = Number(itemDef?.tradeable ?? invRow.tradeable ?? 1) === 0
            || sellType === "quest"
            || sellType === "currency"
            || invRow.item_id === "item_florins"
            || invRow.item_id === "holograma_kaen_glahel"
            || invRow.item_id === "pergaminho_conjuncao_esferas"
            || invRow.item_id === "runa_ofieri"
            || String(invRow.equip_slot || "").toLowerCase() === "quest"
            || invRow.item_id === "key_bau"
            || String(invRow.item_id || "").startsWith("card_")
            || sellType === "gwent_card"
            || sellType === "card";
          if (isSellBlocked) {
            return socket.emit("system_event", { category: "system", text: "Este item não pode ser vendido a comerciantes." });
          }

          const dbValue = Number(itemDef?.value ?? invRow.value ?? 0);
          const isFullSell = Number(itemDef?.full_sell_value ?? invRow.full_sell_value ?? 0) === 1;
          const unitSellPrice = isFullSell ? Math.max(1, Math.floor(dbValue)) : Math.max(1, Math.floor(dbValue * 0.10));
          const totalGold = unitSellPrice * safeQty;

          let sellRes;
          if (Number(invRow.quantity) > safeQty) {
            sellRes = await db.execute({
              sql: "UPDATE inventory SET quantity = quantity - ? WHERE id = ? AND character_id = ? AND quantity >= ?",
              args: [safeQty, invRow.id, currentPlayer.id, safeQty]
            });
          } else {
            sellRes = await db.execute({
              sql: "DELETE FROM inventory WHERE id = ? AND character_id = ? AND quantity >= ?",
              args: [invRow.id, currentPlayer.id, safeQty]
            });
          }
          if (Number(sellRes?.rowsAffected || 0) !== 1) {
            return socket.emit("system_event", { category: "system", text: "Item ou quantidade insuficiente para venda." });
          }

          await PersistenceManager.earnGold(currentPlayer, totalGold, "shop_sell", { skipLock: true });
          currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);

          PersistenceManager.logAuditTransaction({
            characterId: currentPlayer.id,
            userId: currentPlayer.userId,
            type: "shop_sell",
            goldDelta: totalGold,
            itemId: invRow.item_id,
            qtyDelta: -safeQty,
            balanceAfter: currentPlayer.gold,
            ref: npcId,
            ip: clientIp
          });

          socket.emit("gold_gained", { amount: totalGold });
          socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
          socket.emit("self_stats", currentPlayer.toSelfStats());
          socket.emit("system_event", { category: "reward", text: `💰 Vendido ${safeQty}x ${itemDef?.name || invRow.name || invRow.item_id} por ${totalGold} Coroas (10%).` });
        } catch (err) {
          console.error("[Shop] Erro ao vender item:", err.message);
          socket.emit("system_event", { category: "system", text: `❌ Erro ao vender item: ${err.message}` });
        }
      });
    });

    // Fase 5 (5.8): Lance (market_bid) e Cancelar Anúncio (market_cancel) transacionais
    socket.on("market_bid", async ({ listingId, bidAmount } = {}, cb = null) => {
      const reply = (ok, msg, extra = {}) => {
        if (!ok) socket.emit("system_event", { category: "system", text: msg });
        if (typeof cb === "function") cb({ ok, status: ok ? 200 : 400, error: ok ? null : msg, ...extra });
      };
      if (!currentPlayer) return reply(false, "Jogador não autenticado.");
      const safeBid = Number(bidAmount);
      if (!Number.isInteger(safeBid) || safeBid <= 0 || safeBid > 10000000) {
        return reply(false, "Valor de lance inválido (use número inteiro positivo).");
      }
      return withPlayerLock(currentPlayer.id, async () => {
      try {
          let nextBidderGold = currentPlayer.gold;
          let nextBidderFlorins = Number(currentPlayer.florins || 0);
          let prevBidderId = null;
          let refundAmt = 0;
          let prevBidderNextGold = null;
          let prevBidderNextFlorins = null;
          let currency = "gold";

          const tx = await db.transaction("write");
          try {
            const listRes = await tx.execute({
              sql: "SELECT * FROM market_listings WHERE id = ? AND status = 'active' AND ends_at > CURRENT_TIMESTAMP LIMIT 1",
              args: [listingId]
            });
            if (listRes.rows.length === 0) {
              await tx.rollback();
              return reply(false, "Anúncio não encontrado ou encerrado.");
            }
            const listing = listRes.rows[0];
            currency = listing.currency === "florins" ? "florins" : "gold";
            let sellerUserIdResolved = listing.seller_user_id || null;
            if (!sellerUserIdResolved) {
              const sRes = await tx.execute({ sql: "SELECT user_id FROM characters WHERE id = ? LIMIT 1", args: [listing.seller_character_id] });
              sellerUserIdResolved = sRes.rows?.[0]?.user_id || null;
            }
            if (listing.seller_character_id === currentPlayer.id || (sellerUserIdResolved && currentPlayer.userId && sellerUserIdResolved === currentPlayer.userId)) {
              await tx.rollback();
              return reply(false, "Você não pode dar lance no próprio anúncio (mesma conta).");
            }
            if (listing.buyout_price && safeBid >= Number(listing.buyout_price)) {
              await tx.rollback();
              return reply(false, "Use a compra imediata (buyout) para valores iguais ou acima do preço de buyout.");
            }
            const minRequired = Math.max(Number(listing.min_price || 1), Number(listing.current_bid || 0) + 1);
            if (safeBid < minRequired) {
              await tx.rollback();
              return reply(false, `Lance mínimo necessário: ${minRequired} ${currency === "florins" ? "Florins" : "Coroas"}.`);
            }

            if (currency === "florins") {
              if (!currentPlayer.userId) {
                await tx.rollback();
                return reply(false, "Conta inválida para lance em Florins.");
              }
              const fRes = await tx.execute({
                sql: "UPDATE users SET florins = florins - ? WHERE id = ? AND florins >= ? RETURNING florins",
                args: [safeBid, currentPlayer.userId, safeBid]
              });
              if (!fRes.rows?.length) {
                await tx.rollback();
                return reply(false, "Florins insuficientes para este lance.");
              }
              nextBidderFlorins = Number(fRes.rows[0].florins);
            } else {
              const gRes = await tx.execute({
                sql: "UPDATE characters SET gold = gold - ? WHERE id = ? AND gold >= ? RETURNING gold",
                args: [safeBid, currentPlayer.id, safeBid]
              });
              if (!gRes.rows?.length) {
                await tx.rollback();
                return reply(false, "Ouro insuficiente para este lance.");
              }
              nextBidderGold = Number(gRes.rows[0].gold);
            }

            const bidUpd = await tx.execute({
              sql: "UPDATE market_listings SET current_bid = ?, highest_bidder_id = ?, bidder_character_id = ?, bid_count = COALESCE(bid_count, 0) + 1 WHERE id = ? AND status = 'active' AND ends_at > CURRENT_TIMESTAMP AND COALESCE(current_bid, 0) < ?",
              args: [safeBid, currentPlayer.id, currentPlayer.id, listingId, safeBid]
            });
            if (Number(bidUpd.rowsAffected || 0) !== 1) {
              await tx.rollback();
              return reply(false, "O anúncio foi encerrado ou recebeu um lance maior no mesmo instante.");
            }

            await tx.execute({
              sql: "INSERT INTO market_bids (id, listing_id, bidder_character_id, amount) VALUES (?, ?, ?, ?)",
              args: [`bid_${crypto.randomUUID()}`, listingId, currentPlayer.id, safeBid]
            });

            prevBidderId = listing.highest_bidder_id || listing.bidder_character_id || null;
            refundAmt = Number(listing.current_bid || 0);
            if (prevBidderId && refundAmt > 0) {
              if (currency === "florins") {
                const pbRes = await tx.execute({ sql: "SELECT user_id FROM characters WHERE id = ? LIMIT 1", args: [prevBidderId] });
                const prevUid = pbRes.rows?.[0]?.user_id || null;
                if (prevUid) {
                  const refF = await tx.execute({
                    sql: "UPDATE users SET florins = florins + ? WHERE id = ? RETURNING florins",
                    args: [refundAmt, prevUid]
                  });
                  if (refF.rows?.length) prevBidderNextFlorins = Number(refF.rows[0].florins);
                }
              } else {
                const refRes = await tx.execute({
                  sql: "UPDATE characters SET gold = MIN(1000000000, gold + ?) WHERE id = ? RETURNING gold",
                  args: [refundAmt, prevBidderId]
                });
                if (refRes.rows?.length) {
                  prevBidderNextGold = Number(refRes.rows[0].gold);
                }
              }
            }

            await tx.execute({
              sql: `INSERT INTO audit_transactions (id, character_id, user_id, type, gold_delta, item_id, qty_delta, balance_after, ref)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
              args: [
                `tx_${crypto.randomUUID()}`,
                currentPlayer.id,
                currentPlayer.userId || null,
                currency === "florins" ? "market_bid_florins" : "market_bid",
                currency === "florins" ? 0 : -safeBid,
                listing.item_id,
                listing.qty,
                currency === "florins" ? nextBidderFlorins : nextBidderGold,
                currency === "florins" ? `${listingId}:-${safeBid}f` : listingId
              ]
            });
            await tx.commit();
          } catch (txErr) {
            await tx.rollback().catch(() => {});
            throw txErr;
          }

          if (currency === "florins") {
            currentPlayer.florins = nextBidderFlorins;
          } else {
            currentPlayer.gold = nextBidderGold;
            currentPlayer._goldPersistedValue = nextBidderGold;
          }

          if (prevBidderId && (prevBidderNextGold !== null || prevBidderNextFlorins !== null)) {
            const onlinePrev = gameEngine.findPlayerById ? gameEngine.findPlayerById(prevBidderId) : Array.from(gameEngine.players.values()).find((p) => p.id === prevBidderId);
            if (onlinePrev) {
              if (currency === "florins" && prevBidderNextFlorins !== null) {
                onlinePrev.florins = prevBidderNextFlorins;
              } else if (prevBidderNextGold !== null) {
                onlinePrev.gold = prevBidderNextGold;
                onlinePrev._goldPersistedValue = prevBidderNextGold;
              }
              io.to(onlinePrev.socketId).emit("inventory_data", { items: onlinePrev.inventory, gold: onlinePrev.gold });
              io.to(onlinePrev.socketId).emit("self_stats", onlinePrev.toSelfStats());
              io.to(onlinePrev.socketId).emit("system_event", {
                category: "system",
                text: currency === "florins"
                  ? `👑 Seu lance de ${refundAmt} Florins foi superado e devolvido automaticamente.`
                  : `💰 Seu lance de ${refundAmt} Coroas foi superado e devolvido automaticamente.`
              });
            }
          }

          socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
          socket.emit("self_stats", currentPlayer.toSelfStats());
          socket.emit("system_event", {
            category: "system",
            text: currency === "florins"
              ? `👑 Lance de ${safeBid} Florins registrado com sucesso!`
              : `Lance de ${safeBid} Coroas registrado com sucesso!`
          });
          await emitMarketData();
          reply(true, "Lance registrado", { listingId, currency, bidAmount: safeBid });
        } catch (err) {
          console.error("[Market] Erro em market_bid:", err.message);
          reply(false, "Erro ao registrar lance.");
        }
      });
    });

    socket.on("market_cancel", async ({ listingId } = {}) => {
      if (!currentPlayer) return;
      return withPlayerLock(currentPlayer.id, async () => {
      try {
          let listing = null;
          const tx = await db.transaction("write");
          try {
            const listRes = await tx.execute({
              sql: "SELECT * FROM market_listings WHERE id = ? AND status = 'active' AND ends_at > CURRENT_TIMESTAMP LIMIT 1",
              args: [listingId]
            });
            if (listRes.rows.length === 0) {
              await tx.rollback();
              return socket.emit("system_event", { category: "system", text: "Anúncio não encontrado." });
            }
            listing = listRes.rows[0];
            if (listing.seller_character_id !== currentPlayer.id) {
              await tx.rollback();
              return socket.emit("system_event", { category: "system", text: "Apenas o vendedor pode cancelar este anúncio." });
            }
            if (Number(listing.bid_count || 0) > 0 || listing.highest_bidder_id || listing.bidder_character_id) {
              await tx.rollback();
              return socket.emit("system_event", { category: "system", text: "Não é possível cancelar um anúncio que já recebeu lances." });
            }
            const cancelRes = await tx.execute({
              sql: "UPDATE market_listings SET status = 'cancelled' WHERE id = ? AND status = 'active' AND COALESCE(bid_count, 0) = 0",
              args: [listingId]
            });
            if (Number(cancelRes.rowsAffected || 0) !== 1) {
              await tx.rollback();
              return socket.emit("system_event", { category: "system", text: "Este anúncio já foi encerrado, recebeu lance ou foi cancelado." });
            }
            await tx.execute({
              sql: `INSERT INTO audit_transactions (id, character_id, user_id, type, gold_delta, item_id, qty_delta, ref)
                    VALUES (?, ?, ?, 'market_cancel', 0, ?, ?, ?)`,
              args: [`tx_${crypto.randomUUID()}`, currentPlayer.id, currentPlayer.userId || null, listing.item_id, listing.qty, listingId]
            });
            await tx.commit();
          } catch (txErr) {
            await tx.rollback().catch(() => {});
            throw txErr;
          }

          let cancelMeta = null;
          if (listing.item_meta) {
            try { cancelMeta = JSON.parse(listing.item_meta); } catch {}
          }
          const addCancelRes = await PersistenceManager.addItemToInventory(
            currentPlayer.id,
            listing.item_id,
            Number(listing.qty || 1),
            currentPlayer.maxInventorySlots || 60,
            { skipLock: true, meta: cancelMeta }
          );
          if (!addCancelRes?.success) {
            const payload = JSON.stringify([{ itemId: listing.item_id, qty: Number(listing.qty || 1), ...(cancelMeta ? { meta: cancelMeta } : {}) }]);
            await db.execute({
              sql: `INSERT INTO mail (id, to_character_id, from_name, subject, body, gold, items, expires_at)
                    VALUES (?, ?, 'Casa de Leilões', 'Anúncio Cancelado (Alforje Cheio)', 'Seu alforje estava cheio ao cancelar o anúncio. O item foi enviado ao seu Correio.', 0, ?, datetime('now', '+30 days'))`,
              args: [`mail_${crypto.randomUUID()}`, currentPlayer.id, payload]
            });
            socket.emit("system_event", { category: "system", text: "📬 Inventário cheio! O item cancelado foi enviado para o seu Correio." });
          } else {
            socket.emit("system_event", { category: "system", text: "Anúncio cancelado! O item foi devolvido à sua mochila." });
          }
          currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
          socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
          await emitMarketData();
        } catch (err) {
          console.error("[Market] Erro em market_cancel:", err.message);
        }
      });
    });

    // Fase 5 (5.10): Missões por personagem (quest_sync, quest_accept, quest_progress, quest_turn_in)
    socket.on("quest_sync", async () => {
      if (!currentPlayer) return;
      try {
        const [res, gqRes] = await Promise.all([
          db.execute({
            sql: `SELECT cq.quest_id, cq.status, cq.progress, cq.target_count,
                         COALESCE(gq.title, cq.quest_id) AS title,
                         COALESCE(gq.description, '') AS description,
                         COALESCE(gq.npc_id, '') AS npc_id,
                         COALESCE(gq.target_type, '') AS target_type,
                         COALESCE(gq.target_id, '') AS target_id,
                         COALESCE(gq.target_monster_code, '') AS target_monster_code,
                         COALESCE(gq.target_item_id, '') AS target_item_id,
                         COALESCE(gq.map_id, '') AS map_id,
                         COALESCE(gq.prerequisite_quest_id, '') AS prerequisite_quest_id,
                         COALESCE(m.name, '') AS monster_name,
                         COALESCE(m.is_boss, 0) AS monster_is_boss,
                         COALESCE(it.name, '') AS item_name,
                         COALESCE(n.name, '') AS npc_name,
                         COALESCE(mp.name, '') AS map_name
                  FROM character_quests cq
                  LEFT JOIN game_quests gq ON gq.id = cq.quest_id
                  LEFT JOIN monsters m ON LOWER(m.id) = LOWER(COALESCE(NULLIF(gq.target_monster_code, ''), gq.target_id))
                  LEFT JOIN items it ON LOWER(it.id) = LOWER(gq.target_item_id)
                  LEFT JOIN npcs n ON LOWER(n.id) = LOWER(gq.npc_id)
                  LEFT JOIN maps mp ON LOWER(mp.id) = LOWER(gq.map_id)
                  WHERE cq.character_id = ? AND COALESCE(gq.status, 'active') != 'hidden'`,
            args: [currentPlayer.id]
          }),
          db.execute("SELECT id, npc_id, min_level, max_level, target_count, prerequisite_quest_id FROM game_quests WHERE COALESCE(status, 'active') != 'hidden'")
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
        const doneSet = new Set((res.rows || []).filter((r) => r.status === "completed").map((r) => r.quest_id));
        const npcIndicators = {};
        const lvl = Number(currentPlayer.level || 1);
        for (const gq of (gqRes.rows || [])) {
          const qid = String(gq.id || "");
          if (qid.startsWith("q_roche_daily_") || qid.startsWith("q_ves_daily_") || qid.startsWith("q_gaunter_")) continue;
          let npcKey = gq.npc_id || null;
          if (!npcKey && qid.startsWith("q_ves_")) npcKey = "ves";
          if (!npcKey) continue;
          const cq = progMap.get(gq.id);
          if (cq && cq.status === "active") {
            const req = Number(cq.target_count || gq.target_count || 1);
            if (Number(cq.progress || 0) >= req) {
              npcIndicators[npcKey] = "turn_in";
            }
          } else if (!cq) {
            const minL = Number(gq.min_level || 1);
            const maxL = gq.max_level != null && Number(gq.max_level) > 0 ? Number(gq.max_level) : Infinity;
            const pre = String(gq.prerequisite_quest_id || "").trim();
            if (lvl >= minL && lvl <= maxL && (!pre || doneSet.has(pre))) {
              if (npcIndicators[npcKey] !== "turn_in") npcIndicators[npcKey] = "available";
            }
          }
        }
        const today = getBrtResetKey();
        const f = currentPlayer.flags || {};

        // Vernon Roche: ? somente se diária ativa e completa; ! somente se elegível hoje e sem diária ativa
        const activeRoche = (res.rows || []).find((r) => r.status === "active" && String(r.quest_id || "").startsWith("q_roche_daily_cap"));
        if (activeRoche) {
          if (Number(activeRoche.progress || 0) >= Math.max(1, Number(activeRoche.target_count || 1))) {
            npcIndicators.vernonroche = "turn_in";
          }
        } else if (!(f.roche_daily_date === today && f.roche_daily_done) && npcIndicators.vernonroche !== "turn_in") {
          if (buildRocheDailyOffer(currentPlayer)?.ok) {
            npcIndicators.vernonroche = "available";
          }
        }

        // Ves: ? somente se q_ves_daily_100 ativa e completa; ! somente se não fez hoje e não está ativa
        const activeVes = progMap.get("q_ves_daily_100");
        if (activeVes && activeVes.status === "active") {
          if (Number(activeVes.progress || 0) >= Math.max(1, Number(activeVes.target_count || 100))) {
            npcIndicators.ves = "turn_in";
          }
        } else if (!(f.ves_daily_date === today && f.ves_daily_done) && npcIndicators.ves !== "turn_in") {
          npcIndicators.ves = "available";
        }

        // Gaunter O'Dimm: ? somente se pacto ativo e completo; nunca ! enquanto pacto está ativo
        if (gaunterQ && gaunterQ.id) {
          const activeGaunter = progMap.get(gaunterQ.id);
          if (activeGaunter && activeGaunter.status === "active" && Number(activeGaunter.progress || 0) >= Math.max(1, Number(activeGaunter.target_count || 1))) {
            npcIndicators.gaunter = "turn_in";
          }
        }
        socket.emit("quest_sync_data", { quests: enrichedQuests, npcIndicators });
      } catch (err) {
        console.error("[Quest] Erro em quest_sync:", err.message);
        socket.emit("quest_sync_data", { quests: [], npcIndicators: {} });
      }
    });

    socket.on("quest_preview", async ({ questId } = {}) => {
      if (!currentPlayer || !questId) return;
      try {
        const qRes = await db.execute({ sql: "SELECT * FROM game_quests WHERE id = ? LIMIT 1", args: [questId] });
        if (qRes.rows.length === 0) {
          return socket.emit("quest_preview_data", { ok: false, questId, error: "Missão não encontrada." });
        }
        const q = qRes.rows[0];
        let rewardItemName = null;
        if (q.reward_item_id) {
          const it = gameData.items.get(q.reward_item_id);
          rewardItemName = it?.name || q.reward_item_id;
        }
        socket.emit("quest_preview_data", {
          ok: true,
          quest: {
            id: q.id,
            title: q.title,
            description: q.description || "",
            category: q.category || "missoes",
            min_level: Number(q.min_level || 1),
            target_count: Math.max(1, Number(q.target_count || q.required_count || 1)),
            reward_gold: Number(q.reward_gold || 0),
            reward_exp: Number(q.reward_exp || 0),
            reward_item_id: q.reward_item_id || null,
            reward_item_name: rewardItemName,
            reward_item_count: Math.max(1, Number(q.reward_item_count || 1)),
            prerequisite_quest_id: q.prerequisite_quest_id || null
          }
        });
      } catch (err) {
        socket.emit("quest_preview_data", { ok: false, questId, error: err.message });
      }
    });

    socket.on("quest_accept", async ({ questId } = {}) => {
      if (!currentPlayer || !questId) return;
      return withPlayerLock(currentPlayer.id, async () => {
        let txStarted = false;
        try {
          const qRes = await db.execute({ sql: "SELECT * FROM game_quests WHERE id = ? LIMIT 1", args: [questId] });
          if (qRes.rows.length === 0) return socket.emit("system_event", { category: "system", text: "Missão não encontrada." });
          const q = qRes.rows[0];
          if (String(q.status || "active") === "hidden") {
            return socket.emit("system_event", { category: "system", text: "Esta missão não está disponível no momento." });
          }

          // Aceitar missão sem bloqueio de distância em pixels ou max_level (apenas recomendado)
          const minLvl = Number(q.min_level || 1);
          if (currentPlayer.level < minLvl) {
            return socket.emit("system_event", { category: "system", text: `Nível ${minLvl} necessário para aceitar "${q.title}".` });
          }
          // Validação de pré-requisito de cadeia de missões (prerequisite_quest_id)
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
          let initialProgress = 0;
          if (q.target_type === "bestiary_count") {
            const st = await computeVesemirBestiaryState(currentPlayer);
            initialProgress = Math.min(targetCount, Number(st?.unlockedCount || 0));
          } else if (q.target_item_id) {
            const owned = (currentPlayer.inventory || [])
              .filter((i) => i.item_id === q.target_item_id && Number(i.quantity || 0) > 0)
              .reduce((acc, i) => acc + Number(i.quantity || 0), 0);
            initialProgress = Math.min(targetCount, owned);
          }

          await db.execute("BEGIN");
          txStarted = true;
          const insRes = await db.execute({
            sql: `INSERT OR IGNORE INTO character_quests (id, character_id, quest_id, status, progress, target_count)
                  VALUES (?, ?, ?, 'active', ?, ?)`,
            args: [`cq_${currentPlayer.id}_${questId}`, currentPlayer.id, questId, initialProgress, targetCount]
          });
          if (Number(insRes.rowsAffected || 0) === 0) {
            const isDailyQuest = /^q_(roche_|ves_daily_)/.test(String(questId));
            const todayKey = getBrtResetKey();
            const f = currentPlayer.flags || {};
            const alreadyDoneToday = String(questId).startsWith("q_roche_")
              ? f.roche_daily_date === todayKey
              : f.ves_daily_date === todayKey;
            let reactivated = false;
            if (isDailyQuest && !alreadyDoneToday) {
              const reRes = await db.execute({
                sql: "UPDATE character_quests SET status = 'active', progress = 0, target_count = ?, updated_at = CURRENT_TIMESTAMP WHERE character_id = ? AND quest_id = ? AND status = 'completed'",
                args: [targetCount, currentPlayer.id, questId]
              });
              reactivated = Number(reRes.rowsAffected || 0) > 0;
            }
            if (!reactivated) {
              await db.execute("ROLLBACK");
              txStarted = false;
              return socket.emit("system_event", { category: "system", text: "Você já possui ou concluiu esta missão." });
            }
          }
          await db.execute("COMMIT");
          txStarted = false;

          // Entregas iniciais do Tutorial com trava anti-farm (1x por personagem)
          const TUT_GRANTS = {
            q_tut_2: {
              flag: "tutorial_grant_2",
              items: [
                { itemId: "mat_lingote_meteorito", qty: 2, label: "Lingote de Meteorito" },
                { itemId: "mat_lingote_aco_negro", qty: 1, label: "Lingote de Aço Negro" }
              ]
            },
            q_tut_3: {
              flag: "tutorial_grant_3",
              items: [
                { itemId: "alch_mutagenico_azul", qty: 8, label: "Mutagênico Azul" }
              ]
            },
            q_tut_4: {
              flag: "tutorial_grant_4",
              items: [
                { itemId: "vara_pesca", qty: 1, label: "Vara de Pesca" },
                { itemId: "picareta", qty: 1, label: "Picareta" }
              ]
            }
          };
          const grantSpec = TUT_GRANTS[questId];
          if (grantSpec) {
            currentPlayer.flags = currentPlayer.flags || {};
            if (!currentPlayer.flags[grantSpec.flag]) {
              currentPlayer.flags[grantSpec.flag] = true;
              currentPlayer.markDirty?.("flags");
              await db.execute({
                sql: "UPDATE characters SET flags = ? WHERE id = ?",
                args: [JSON.stringify(currentPlayer.flags), currentPlayer.id]
              });
              const mailFallback = [];
              for (const gi of grantSpec.items) {
                const addRes = await PersistenceManager.addItemToInventory(
                  currentPlayer.id,
                  gi.itemId,
                  gi.qty,
                  currentPlayer.maxInventorySlots || 60,
                  { skipLock: true }
                );
                if (!addRes?.success) {
                  mailFallback.push({ itemId: gi.itemId, qty: gi.qty });
                }
              }
              if (mailFallback.length > 0) {
                await db.execute({
                  sql: `INSERT INTO mail (id, to_character_id, from_name, subject, body, gold, items, expires_at)
                        VALUES (?, ?, 'Dev (GM)', 'Suprimentos do Tutorial', 'Seu alforje estava cheio! Resgate os itens do Tutorial aqui.', 0, ?, datetime('now', '+30 days'))`,
                  args: [`mail_${crypto.randomUUID()}`, currentPlayer.id, JSON.stringify(mailFallback)]
                }).catch(() => {});
                socket.emit("system_event", { category: "system", text: "Alforje cheio! Os suprimentos do Tutorial foram enviados ao seu Correio." });
              }
              currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
              socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
            }
          }
        if (questId === "q_diana_espada") {
          const addSword = await PersistenceManager.addItemToInventory(
            currentPlayer.id,
            "sw_prata_melitele",
            1,
            currentPlayer.maxInventorySlots || 60
          );
          if (!addSword?.success) {
            await db.execute({
              sql: `INSERT INTO mail (id, to_character_id, from_name, subject, body, gold, items, expires_at)
                    VALUES (?, ?, 'Diana', 'Espada de Prata de Melitele', 'Seu alforje estava cheio! Resgate a espada de Diana aqui.', 0, ?, datetime('now', '+30 days'))`,
              args: [`mail_${crypto.randomUUID()}`, currentPlayer.id, JSON.stringify([{ itemId: "sw_prata_melitele", qty: 1 }])]
            }).catch(() => {});
            socket.emit("system_event", { category: "system", text: "📬 Alforje cheio! A Espada de Prata de Melitele foi enviada ao seu Correio." });
          } else {
            currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
            socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
            socket.emit("system_event", { category: "system", text: "⚔️ Diana entregou a Espada de Prata de Melitele! Equipe-a e derrote 20 monstros." });
          }
        }
        if (questId === "q_dlc_02") {
          if (!currentPlayer.flags || typeof currentPlayer.flags !== "object") currentPlayer.flags = {};
          const expiresAt = Date.now() + 120000;
          currentPlayer.flags.dlc_baltazar_timer_end = expiresAt;
          currentPlayer.markDirty?.("flags");
          await db.execute({ sql: "UPDATE characters SET flags = ? WHERE id = ?", args: [JSON.stringify(currentPlayer.flags), currentPlayer.id] });
          socket.emit("dlc_baltazar_timer", { active: true, expiresAt, progress: 0, target: 10 });
          socket.emit("system_event", { category: "system", text: "⏱️ Cronômetro de Baltazar iniciado: derrote 10 Denvis em 2 minutos sem matar nenhum outro monstro!" });
        } else if (questId === "q_dlc_03") {
          if (!currentPlayer.flags || typeof currentPlayer.flags !== "object") currentPlayer.flags = {};
          currentPlayer.flags.dlc_afflair_failed = false;
          currentPlayer.markDirty?.("flags");
          await db.execute({ sql: "UPDATE characters SET flags = ? WHERE id = ?", args: [JSON.stringify(currentPlayer.flags), currentPlayer.id] });
        } else if (questId === "q_dlc_04") {
          if (!currentPlayer.flags || typeof currentPlayer.flags !== "object") currentPlayer.flags = {};
          currentPlayer.flags.dlc_vespera_kills = {};
          currentPlayer.markDirty?.("flags");
          await db.execute({ sql: "UPDATE characters SET flags = ? WHERE id = ?", args: [JSON.stringify(currentPlayer.flags), currentPlayer.id] });
        } else if (questId === "q_dlc_07") {
          if (!currentPlayer.flags || typeof currentPlayer.flags !== "object") currentPlayer.flags = {};
          currentPlayer.flags.sylvanna_dlc_active = true;
          currentPlayer.flags.diedToCorvinoInRhys = false;
          currentPlayer.markDirty?.("flags");
          await db.execute({ sql: "UPDATE characters SET flags = ? WHERE id = ?", args: [JSON.stringify(currentPlayer.flags), currentPlayer.id] });
          const addPkg = await PersistenceManager.addItemToInventory(currentPlayer.id, "quest_encomenda_sylvanna", 1, currentPlayer.maxInventorySlots || 60);
          if (!addPkg?.success) {
            await db.execute({
              sql: `INSERT INTO mail (id, to_character_id, from_name, subject, body, gold, items, expires_at)
                    VALUES (?, ?, 'Sylvanna', 'Encomenda de Sylvanna', 'Seu alforje estava cheio! Resgate a encomenda para Darko aqui.', 0, ?, datetime('now', '+30 days'))`,
              args: [`mail_${crypto.randomUUID()}`, currentPlayer.id, JSON.stringify([{ itemId: "quest_encomenda_sylvanna", qty: 1 }])]
            }).catch(() => {});
          } else {
            currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
            socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
          }
          socket.emit("system_event", { category: "system", text: "📦 Sylvanna entregou a Encomenda! Fale com Darko pacificamente (sem morrer para Corvino e sem atacá-lo)." });
        }
        socket.emit("quest_accepted", {
          questId,
          targetCount,
          status: "active",
          progress: initialProgress,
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
        if (txStarted) {
          try { await db.execute("ROLLBACK"); } catch {}
        }
        console.error("[Quest] Erro em quest_accept:", err.message);
        socket.emit("system_event", { category: "system", text: `Erro ao aceitar missão: ${err.message}` });
      }
      });
    });

    socket.on("quest_turn_in", async ({ questId, npcId } = {}) => {
      if (!currentPlayer) {
        return socket.emit("system_event", { category: "system", text: "⚠️ Sessão não sincronizada. Recarregue a página para entregar a missão." });
      }
      if (!questId) {
        return socket.emit("system_event", { category: "system", text: "⚠️ ID da missão inválido ao tentar entregar." });
      }
      console.log(`[QuestTurnIn] Tentativa: char=${currentPlayer.name} (${currentPlayer.id}) quest=${questId} npc=${npcId} map=${currentPlayer.mapId} pos=(${Math.round(currentPlayer.x)},${Math.round(currentPlayer.y)})`);
      let shouldPostSave = false;
      await withPlayerLock(currentPlayer.id, async () => {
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

          // Entrega de missão sem bloqueio de distância ou divergência estrita de npcId (apenas loga aviso)
          const normNpc = (v) => String(v || "").trim().replace(/^npc_/i, "").toLowerCase();
          const requiredNpcId = String(q.npc_id || "").trim();
          const reqNorm = normNpc(requiredNpcId);
          if (reqNorm && npcId && normNpc(npcId) !== reqNorm) {
            console.warn(`[QuestTurnIn] Aviso: npcId divergente (esperado=${requiredNpcId}, recebido=${npcId}) para quest=${questId}; permitindo entrega.`);
          }

          const needed = Math.max(1, Number(cq.target_count || 1));
          let invStacksToConsume = [];
          let multiConsumeItems = [];

          if (questId === "q_altair_feiticeiras") {
            const sorceressIds = new Set(["gwent_philippa", "gwent_filippa", "gwent_fringilla"]);
            const matchingStacks = (currentPlayer.inventory || []).filter(
              (i) => sorceressIds.has(String(i.item_id || "").toLowerCase()) && Number(i.quantity || 0) > 0
            );
            const totalOwned = matchingStacks.reduce((acc, i) => acc + Number(i.quantity || 0), 0);
            if (totalOwned < 5) {
              return socket.emit("system_event", {
                category: "system",
                text: `Cartas de feiticeiras insuficientes (Filippa Eilhart / Fringilla Vigo: ${totalOwned}/5).`
              });
            }
            multiConsumeItems.push({ stacks: matchingStacks, qty: 5 });
          } else if (questId === "q_lucius_trovoada") {
            const reqMutagens = [
              { id: "alch_mutagenico_azul", label: "Mutagênico Azul", qty: 2 },
              { id: "alch_mutagenico_vermelho", label: "Mutagênico Vermelho", qty: 2 },
              { id: "alch_mutagenico_verde", label: "Mutagênico Verde", qty: 2 },
            ];
            for (const rm of reqMutagens) {
              const matchingStacks = (currentPlayer.inventory || []).filter((i) => i.item_id === rm.id && Number(i.quantity || 0) > 0);
              const totalOwned = matchingStacks.reduce((acc, i) => acc + Number(i.quantity || 0), 0);
              if (totalOwned < rm.qty) {
                return socket.emit("system_event", {
                  category: "system",
                  text: `Itens necessários insuficientes: ${rm.label} (${totalOwned}/${rm.qty}).`
                });
              }
              multiConsumeItems.push({ stacks: matchingStacks, qty: rm.qty });
            }
          } else if (questId === "q_dlc_09") {
            const reqMuts = [
              { id: "quest_mutagenico_chortor", label: "Mutagênico de Chortor", qty: 1 },
              { id: "quest_mutagenico_venfayla", label: "Mutagênico de Venfayla", qty: 1 },
              { id: "quest_mutagenico_verdum", label: "Mutagênico de Verdum", qty: 1 },
            ];
            for (const rm of reqMuts) {
              const matchingStacks = (currentPlayer.inventory || []).filter((i) => i.item_id === rm.id && Number(i.quantity || 0) > 0);
              const totalOwned = matchingStacks.reduce((acc, i) => acc + Number(i.quantity || 0), 0);
              if (totalOwned < rm.qty) {
                return socket.emit("system_event", {
                  category: "system",
                  text: `Itens necessários insuficientes: ${rm.label} (${totalOwned}/${rm.qty}).`
                });
              }
              multiConsumeItems.push({ stacks: matchingStacks, qty: rm.qty });
            }
          } else if (questId === "q_dlc_05" && !new Set(["cerys", "ciri", "filippa", "fringilla", "keira", "priscilla", "shani", "syanna", "triss", "yennefer", "saskia", "vivienne"]).has(String(currentPlayer.heroId || "").toLowerCase())) {
            return socket.emit("system_event", { category: "system", text: "Apenas uma personagem feminina pode concluir a missão de Lirienne!" });
          } else if (q.target_item_id) {
            const matchingStacks = (currentPlayer.inventory || []).filter((i) => i.item_id === q.target_item_id && Number(i.quantity || 0) > 0);
            const totalOwned = matchingStacks.reduce((acc, i) => acc + Number(i.quantity || 0), 0);
            if (totalOwned < needed) {
              return socket.emit("system_event", { category: "system", text: `Itens necessários para entrega insuficientes (${totalOwned}/${needed}).` });
            }
            invStacksToConsume = matchingStacks;
          } else if (Number(cq.progress || 0) < needed) {
            return socket.emit("system_event", { category: "system", text: `Progresso insuficiente (${cq.progress}/${needed}). Derrote o alvo antes de retornar.` });
          }

          const rewardGold = Number.isFinite(Number(q.reward_gold)) ? Math.max(0, Number(q.reward_gold)) : 0;
          const rewardExp = Number.isFinite(Number(q.reward_exp)) ? Math.max(0, Number(q.reward_exp)) : 0;
          const rewardItemId = String(q.reward_item_id || "").trim();
          const rewardItemCount = Math.max(1, Number(q.reward_item_count || 1));

          // Valida coluna real de EXP em characters antes da transação
          const charColsInfo = await db.execute("PRAGMA table_info(characters)");
          const charColsSet = new Set((charColsInfo.rows || []).map((r) => String(r.name)));
          const expCol = charColsSet.has("experience") ? "experience" : "exp";

          const nextFlags = { ...(currentPlayer.flags || {}) };
          if (String(questId).startsWith("q_roche_")) {
            nextFlags.roche_daily_date = getBrtResetKey();
            nextFlags.roche_daily_done = true;
            nextFlags.roche_daily_subobjectives = [];
          } else if (String(questId).startsWith("q_ves_daily_")) {
            nextFlags.ves_daily_date = getBrtResetKey();
            nextFlags.ves_daily_done = true;
          } else if (questId === "q_dlc_07") {
            nextFlags.sylvanna_dlc_active = false;
          } else if (questId === "q_dlc_10") {
            nextFlags.kaen_glahel_completed = true;
          } else if (questId === "q_tut_6") {
            nextFlags.tutorial_completed = true;
          }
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
            q_vesemir_10: "apiario_de_honeyfill",
            q_vesemir_11: "florestas_de_flotsam",
            q_vesemir_12: "margens_do_rio_pontar",
            q_vesemir_13: "catacumbas_da_ilha_do_templo",
            q_vesemir_14: "cripta_real_de_vizima",
            q_vesemir_15: "esgotos_de_vizima",
            q_vesemir_16: "planicie_da_nevoa_kaedwen",
            q_vesemir_17: "ruas_e_esgotos_de_oxenfurt",
            q_vesemir_18: "mansao_von_everec",
            q_vesemir_19: "ruinas_de_kaer_morhen",
            q_vesemir_20: "arena_do_torneio_de_beauclair",
            q_vesemir_21: "moinho_de_dulcinea",
            q_vesemir_22: "vinhedos_de_coronata_e_vermentino",
            q_vesemir_23: "monte_gorgon",
            q_vesemir_24: "picos_de_sansretour",
            q_vesemir_25: "ruinas_de_trastamara",
            q_vesemir_26: "ruinas_do_castelo_de_zurbarran",
            q_vesemir_27: "caverna_do_sonegado_anciao",
            q_vesemir_28: "terra_das_mil_fabulas",
            q_vesemir_29: "tesham_mutna",
            q_vesemir_30: "altar_submerso_de_skellige",
            q_vesemir_31: "costa_de_ard_skellig",
            q_vesemir_32: "floresta_de_fayrlund",
            q_vesemir_33: "ilha_de_eldberg",
            q_vesemir_34: "jardim_de_freya",
            q_vesemir_35: "montanha_careca_ilha_sagrada",
            q_vesemir_36: "montanhas_de_an_skellig",
            q_vesemir_37: "penhascos_de_spikeroog",
            q_vesemir_38: "slorvag",
            q_vesemir_39: "undvik_skellige",
            q_vesemir_40: "dunas_da_costa_de_ofieri",
            q_vesemir_41: "oasis_de_zangvebar",
            q_vesemir_42: "deserto_de_korath",
            q_vesemir_43: "ruinas_do_templo_solar",
            q_vesemir_44: "canion_das_sombras_escaldantes",
            q_vesemir_45: "catacumbas_dos_sultoes_antigos",
            q_vesemir_46: "fortaleza_de_obsidiana",
            q_vesemir_47: "palacio_astral_de_ofieri",
            q_vesemir_48: "sea_of_sands",
            q_vesemir_49: "torre_dos_ventos_de_ofieri"
          };
          const nextUnlockMap = VESEMIR_NEXT_MAP[questId] || null;
          if (nextUnlockMap) {
            nextFlags[`unlock_ready_${nextUnlockMap}`] = true;
          }

          const tx = await db.transaction("write");
          try {
            const updRes = (q.target_item_id || multiConsumeItems.length > 0)
              ? await tx.execute({
                  sql: "UPDATE character_quests SET status = 'completed', progress = ?, updated_at = CURRENT_TIMESTAMP WHERE character_id = ? AND quest_id = ? AND status = 'active'",
                  args: [needed, currentPlayer.id, questId]
                })
              : await tx.execute({
                  sql: "UPDATE character_quests SET status = 'completed', progress = ?, updated_at = CURRENT_TIMESTAMP WHERE character_id = ? AND quest_id = ? AND status = 'active' AND progress >= ?",
                  args: [needed, currentPlayer.id, questId, needed]
                });
            if (Number(updRes.rowsAffected || 0) !== 1) {
              await tx.rollback();
              return socket.emit("system_event", { category: "system", text: "Esta missão já foi concluída ou o progresso ainda é insuficiente." });
            }

            const consumeBatch = multiConsumeItems.length > 0
              ? multiConsumeItems
              : (invStacksToConsume.length > 0 ? [{ stacks: invStacksToConsume, qty: needed }] : []);

            for (const entry of consumeBatch) {
              let rem = entry.qty;
              for (const stackRow of entry.stacks) {
                if (rem <= 0) break;
                const rowQty = Number(stackRow.quantity || 0);
                const take = Math.min(rem, rowQty);
                const cRes = rowQty > take
                  ? await tx.execute({ sql: "UPDATE inventory SET quantity = quantity - ? WHERE id = ? AND character_id = ? AND quantity >= ?", args: [take, stackRow.id, currentPlayer.id, take] })
                  : await tx.execute({ sql: "DELETE FROM inventory WHERE id = ? AND character_id = ? AND quantity >= ?", args: [stackRow.id, currentPlayer.id, take] });
                if (Number(cRes.rowsAffected || 0) !== 1) {
                  await tx.rollback();
                  return socket.emit("system_event", { category: "system", text: "Itens necessários para entrega insuficientes." });
                }
                rem -= take;
              }
            }
            if (consumeBatch.length > 0) {
              await tx.execute({ sql: "DELETE FROM inventory WHERE character_id = ? AND quantity <= 0", args: [currentPlayer.id] });
            }

            await tx.execute({
              sql: `UPDATE characters SET flags = ?, ${expCol} = COALESCE(${expCol}, 0) WHERE id = ?`,
              args: [JSON.stringify(nextFlags), currentPlayer.id]
            });
            await tx.commit();
          } catch (txErr) {
            await tx.rollback().catch(() => {});
            throw txErr;
          }

          // Somente após o commit: aplica flags e EXP em memória
          currentPlayer.flags = nextFlags;
          currentPlayer.markDirty?.("flags");
          if (questId === "q_tut_6") {
            const needToUp = Math.max(1, currentPlayer.getExpRequired(currentPlayer.level) - Number(currentPlayer.exp || 0));
            const lvlRes = currentPlayer.addExp(needToUp, { skipImmediateSave: true });
            if (lvlRes?.leveledUp) {
              socket.emit("player_leveled_up", { playerId: currentPlayer.id, newLevel: currentPlayer.level });
              gameEngine.io?.to(currentPlayer.mapId).emit("player_level_up", { playerId: currentPlayer.id, newLevel: currentPlayer.level });
              socket.emit("system_event", { category: "quest", text: `Tutorial completo! Você subiu para o Nível ${currentPlayer.level} e recebeu +350 Coroas!` });
            }
          } else if (rewardExp > 0) {
            currentPlayer.addExp(rewardExp, { skipImmediateSave: true });
          }
          if (rewardGold > 0) {
            await PersistenceManager.earnGold(currentPlayer, rewardGold, "quest_turn_in", { skipLock: true });
          }

          if (rewardItemId) {
            const addRewardRes = await PersistenceManager.addItemToInventory(
              currentPlayer.id,
              rewardItemId,
              rewardItemCount,
              currentPlayer.maxInventorySlots || 60,
              { skipLock: true }
            );
            if (!addRewardRes?.success) {
              const mailPayload = JSON.stringify([{ itemId: rewardItemId, qty: rewardItemCount }]);
              await db.execute({
                sql: `INSERT INTO mail (id, to_character_id, from_name, subject, body, gold, items, expires_at)
                      VALUES (?, ?, 'Contratos de Bruxo', ?, 'Seu alforje estava cheio ao entregar a missão. Resgate a recompensa aqui.', 0, ?, datetime('now', '+30 days'))`,
                args: [`mail_${crypto.randomUUID()}`, currentPlayer.id, `Recompensa: ${q.title || questId}`, mailPayload]
              }).catch(() => {});
              socket.emit("system_event", { category: "system", text: "📬 Alforje cheio! O item da missão foi enviado ao seu Correio." });
            }
          }
          currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
          shouldPostSave = true;

          await db.execute({
            sql: `INSERT INTO audit_transactions (id, character_id, user_id, type, gold_delta, item_id, qty_delta, balance_after, ref)
                  VALUES (?, ?, ?, 'quest_turn_in', ?, ?, ?, ?, ?)`,
            args: [`tx_qti_${crypto.randomUUID()}`, currentPlayer.id, currentPlayer.userId || null, rewardGold, rewardItemId || null, rewardItemId ? rewardItemCount : 0, currentPlayer.gold, questId]
          }).catch(() => {});

          if (nextUnlockMap) {
            const nextMapInfo = gameEngine.mapManager.getMap(nextUnlockMap);
            const nextMapName = nextMapInfo?.name || nextUnlockMap;
            socket.emit("system_event", {
              category: "system",
              text: `✨ Vesemir aprovou seu contrato! Fale com Avallac'h em Pomar Branco para desbloquear "${nextMapName}" no Atlas [M]!`
            });
          }

          if (questId === "q_dlc_10") {
            socket.emit("system_event", {
              category: "system",
              text: "✨ Kaen Glahel enfraqueceu Lysandro permanentemente para você (-15% ATK e -15% Clarividência)!"
            });
          }
          console.log(`[QuestTurnIn] SUCESSO: char=${currentPlayer.name} quest=${questId} +${rewardGold}g +${rewardExp}exp`);
          socket.emit("quest_completed", { questId, rewardGold, rewardExp, rewardItemId, rewardItemCount });
          socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
          socket.emit("self_stats", currentPlayer.toSelfStats());
          if (KAEN_POMAR_REQUIRED_QUESTS.includes(String(questId))) {
            await checkAndGrantKaenHologram(currentPlayer, socket).catch(() => {});
          }
          if (currentPlayer._flagsDirty) {
            currentPlayer._flagsDirty = false;
          }
        } catch (err) {
          console.error("[Quest] Erro em quest_turn_in:", err.message);
          socket.emit("system_event", { category: "system", text: `❌ Erro ao entregar missão: ${err.message}` });
        }
      });
      if (shouldPostSave && currentPlayer) {
        await PersistenceManager.savePlayer(currentPlayer).catch(() => {});
      }
    });

    // Capítulo 6 DLC: Reiniciar tentativa de missão ativa (Baltazar / Rei Afflair / Véspera / Sylvanna)
    socket.on("dlc_restart_quest", async ({ questId } = {}) => {
      if (!currentPlayer || !questId) return;
      if (!["q_dlc_02", "q_dlc_03", "q_dlc_04", "q_dlc_07"].includes(questId)) return;
      try {
        const res = await db.execute({
          sql: "SELECT status, target_count FROM character_quests WHERE character_id = ? AND quest_id = ? AND status = 'active' LIMIT 1",
          args: [currentPlayer.id, questId]
        });
        if (!res.rows?.length) {
          return socket.emit("system_event", { category: "system", text: "Aceite a missão primeiro antes de reiniciar." });
        }
        const targetCount = Number(res.rows[0].target_count || 1);
        await db.execute({
          sql: "UPDATE character_quests SET progress = 0, updated_at = CURRENT_TIMESTAMP WHERE character_id = ? AND quest_id = ? AND status = 'active'",
          args: [currentPlayer.id, questId]
        });
        if (!currentPlayer.flags || typeof currentPlayer.flags !== "object") currentPlayer.flags = {};
        if (questId === "q_dlc_02") {
          const expiresAt = Date.now() + 120000;
          currentPlayer.flags.dlc_baltazar_timer_end = expiresAt;
          socket.emit("dlc_baltazar_timer", { active: true, expiresAt, progress: 0, target: 10 });
          socket.emit("system_event", { category: "system", text: "⏱️ Tentativa reiniciada! Derrote 10 Denvis em 2 minutos." });
        } else if (questId === "q_dlc_03") {
          currentPlayer.flags.dlc_afflair_failed = false;
          socket.emit("system_event", { category: "system", text: "🔄 Tentativa do Rei Afflair reiniciada! Derrote a Rainha Branca sem matar cópias de Alex." });
        } else if (questId === "q_dlc_04") {
          currentPlayer.flags.dlc_vespera_kills = {};
          socket.emit("system_event", { category: "system", text: "🔄 Tentativa de Véspera reiniciada!" });
        } else if (questId === "q_dlc_07") {
          currentPlayer.flags.sylvanna_dlc_active = true;
          currentPlayer.flags.diedToCorvinoInRhys = false;
          const hasPkg = (currentPlayer.inventory || []).some((i) => i.item_id === "quest_encomenda_sylvanna" && Number(i.quantity || 0) > 0);
          if (!hasPkg) {
            await PersistenceManager.addItemToInventory(currentPlayer.id, "quest_encomenda_sylvanna", 1, currentPlayer.maxInventorySlots || 60);
            currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
            socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
          }
          socket.emit("system_event", { category: "system", text: "🔄 Tentativa da Sylvanna reiniciada! Entregue a encomenda ao Darko sem morrer para Corvino." });
        }
        currentPlayer.markDirty?.("flags");
        await db.execute({ sql: "UPDATE characters SET flags = ? WHERE id = ?", args: [JSON.stringify(currentPlayer.flags), currentPlayer.id] });
        socket.emit("quest_progress", { questId, progress: 0, targetCount });
      } catch (err) {
        console.error("[DLC] Erro em dlc_restart_quest:", err.message);
      }
    });

    // Capítulo 6 DLC: Interação pacífica com Darko (Missão 7 - Sylvanna)
    socket.on("dlc_interact_darko", async () => {
      if (!currentPlayer || currentPlayer.isDead || currentPlayer.mapId !== "dlc_castelo_rhys") return;
      try {
        const qRes = await db.execute({
          sql: "SELECT status, progress FROM character_quests WHERE character_id = ? AND quest_id = 'q_dlc_07' AND status = 'active' LIMIT 1",
          args: [currentPlayer.id]
        });
        if (!qRes.rows?.length || Number(qRes.rows[0].progress || 0) >= 1) return;
        if (currentPlayer.flags?.diedToCorvinoInRhys) {
          return socket.emit("system_event", { category: "system", text: "⚔️ Você morreu para um Corvino! Darko não aceita falar com você — fale com Sylvanna para reiniciar." });
        }
        let darkoMon = null;
        for (const m of gameEngine.monsters.values()) {
          if (m && m.mapId === "dlc_castelo_rhys" && m.state !== "DEAD" && (m.code === "dlc_boss_darko" || m.template?.code === "dlc_boss_darko")) {
            darkoMon = m;
            break;
          }
        }
        if (!darkoMon) {
          return socket.emit("system_event", { category: "system", text: "Darko não está presente no salão no momento." });
        }
        if (darkoMon.damageContributors && darkoMon.damageContributors.size > 0) {
          return socket.emit("system_event", { category: "system", text: "⚔️ Darko já entrou em combate! Não é mais possível entregar a encomenda pacificamente." });
        }
        const stack = (currentPlayer.inventory || []).find((i) => i.item_id === "quest_encomenda_sylvanna" && Number(i.quantity || 0) > 0);
        if (!stack) {
          return socket.emit("system_event", { category: "system", text: "Você não possui a Encomenda de Sylvanna no inventário." });
        }
        const rowQty = Number(stack.quantity || 0);
        if (rowQty > 1) {
          await db.execute({ sql: "UPDATE inventory SET quantity = quantity - 1 WHERE id = ? AND character_id = ?", args: [stack.id, currentPlayer.id] });
        } else {
          await db.execute({ sql: "DELETE FROM inventory WHERE id = ? AND character_id = ?", args: [stack.id, currentPlayer.id] });
        }
        await db.execute({
          sql: "UPDATE character_quests SET progress = 1, updated_at = CURRENT_TIMESTAMP WHERE character_id = ? AND quest_id = 'q_dlc_07' AND status = 'active'",
          args: [currentPlayer.id]
        });
        currentPlayer.flags.sylvanna_dlc_active = false;
        currentPlayer.markDirty?.("flags");
        await db.execute({ sql: "UPDATE characters SET flags = ? WHERE id = ?", args: [JSON.stringify(currentPlayer.flags), currentPlayer.id] });
        currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
        socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
        socket.emit("quest_progress", { questId: "q_dlc_07", progress: 1, targetCount: 1 });
        socket.emit("system_event", { category: "system", text: "📜 Darko recebeu a Encomenda de Sylvanna em paz! Retorne à Sylvanna para concluir a missão." });
      } catch (err) {
        console.error("[DLC] Erro em dlc_interact_darko:", err.message);
      }
    });

    // Capítulo 6 DLC: Teleportes dos 10 NPCs com validação server-side de travas
    safeOn("dlc_teleport", async ({ npcId, targetMapId } = {}) => {
      if (!currentPlayer || !targetMapId) return;
      if (targetMapId !== "pomarbranco") {
        if (Number(currentPlayer.level || 1) < 50) {
          const msg = `🔒 O Capítulo 6 (Mapa Extra DLC) requer no mínimo Nível 50! (Atual: Lv ${currentPlayer.level || 1})`;
          socket.emit("dlc_teleport_blocked", { message: msg });
          return socket.emit("fast_travel_error", msg);
        }
        if (!hasKaenHologram(currentPlayer)) {
          const kp = await getKaenHologramProgress(currentPlayer);
          const msg = `🔒 Faltam ${kp.missingCount}/${kp.totalRequired} missões do Pomar Branco para obter o Holograma de Kaen Glahel!`;
          socket.emit("dlc_teleport_blocked", { message: msg });
          return socket.emit("fast_travel_error", msg);
        }
      }
      const dk = currentPlayer.flags?.dlc_kills || {};
      const cLug = Number(dk.dlc_boss_lugubre || 0);
      const cEsc = Number(dk.dlc_escuridao_templo || 0);
      const cRai = Number(dk.dlc_rainha_branca || 0);
      const cSha = Number(dk.dlc_shaw_okami || 0);
      const cOba = Number(dk.dlc_obake || 0);
      const cPre = Number(dk.dlc_prestcha || 0);
      const cHel = Number(dk.dlc_helel || 0);
      const cNar = Number(dk.dlc_boss_nargor || 0);
      const cEte = Number(dk.dlc_etereo_darko || 0);
      const cNig = Number(dk.dlc_nightfall || 0);
      const cVer = Number(dk.dlc_boss_verdum || 0);
      const cLys = Number(dk.dlc_boss_lysandro || 0);

      const NEXT_UNLOCK_CHECKS = {
        dlc_vattweir: { ok: cLug >= 1, msg: `🔒 Derrote Lúgubre ao menos 1 vez para desbloquear Vattweir! (${Math.min(1, cLug)}/1)` },
        dlc_tauren_sodden: { ok: cEsc >= 1, msg: `🔒 Derrote Escuridão do Templo ao menos 1 vez para desbloquear Tauren! (${Math.min(1, cEsc)}/1)` },
        dlc_callejan: { ok: cRai >= 1, msg: `🔒 Derrote a Rainha Branca ao menos 1 vez para desbloquear Callejan! (${Math.min(1, cRai)}/1)` },
        dlc_casa_das_lagrimas: { ok: cSha >= 1, msg: `🔒 Derrote Shaw Okami ao menos 1 vez para desbloquear a Casa das Lágrimas! (${Math.min(1, cSha)}/1)` },
        dlc_kaer_levr: {
          ok: cOba >= 2 && cPre >= 2 && cHel >= 2,
          msg: `🔒 Derrote cada inimigo da Casa das Lágrimas 2 vezes! (Obake ${Math.min(2, cOba)}/2, Prestcha ${Math.min(2, cPre)}/2, Helel ${Math.min(2, cHel)}/2)`
        },
        dlc_castelo_rhys: { ok: cNar >= 1, msg: `🔒 Derrote Nargor ao menos 1 vez para desbloquear o Castelo Rhys! (${Math.min(1, cNar)}/1)` },
        dlc_caed_myrkvid: { ok: cEte >= 2, msg: `🔒 Derrote o Etéreo do Darko ao menos 2 vezes para desbloquear Caed Myrkvid! (${Math.min(2, cEte)}/2)` },
        dlc_gruta_do_diabo: { ok: cNig >= 1, msg: `🔒 Derrote Nightfall ao menos 1 vez para desbloquear a Gruta do Diabo! (${Math.min(1, cNig)}/1)` },
        dlc_fortaleza_primordial: { ok: cVer >= 1, msg: `🔒 Derrote Verdum ao menos 1 vez para desbloquear a Fortaleza Primordial! (${Math.min(1, cVer)}/1)` }
      };

      if (npcId === "npc_dlc_kaen_glahel" && targetMapId === "pomarbranco" && cLys < 1) {
        const msg = `🔒 Derrote Lysandro, o Primordial ao menos 1 vez para liberar o retorno ao Pomar Branco por Kaen Glahel! (${Math.min(1, cLys)}/1)`;
        socket.emit("dlc_teleport_blocked", { message: msg });
        return socket.emit("fast_travel_error", msg);
      }
      const check = NEXT_UNLOCK_CHECKS[targetMapId];
      if (check && !check.ok) {
        socket.emit("dlc_teleport_blocked", { message: check.msg });
        return socket.emit("fast_travel_error", check.msg);
      }
      await doFastTravel(targetMapId, { bypassUnlockCheck: true });
    });

    // === NPC DEV (GM): Loja de Florins, Skins, Boosters, Heróis VIP e PicPay VIP ===
    async function emitDevGmShopData() {
      if (!currentPlayer?.userId) return;
      await syncPlayerVipAndSkins(currentPlayer);
      const [skinsCat, ownedSkins, unlockedVip, pendingReq, gwentRes] = await Promise.all([
        db.execute("SELECT id, hero_id, name, sprite_key, description, price_florins FROM skin_catalog WHERE is_active = 1 ORDER BY hero_id ASC"),
        db.execute({ sql: "SELECT skin_id, source, equipped FROM player_skins WHERE account_id = ?", args: [currentPlayer.userId] }),
        db.execute({ sql: "SELECT hero_id FROM player_unlocked_vip_heroes WHERE account_id = ?", args: [currentPlayer.userId] }),
        db.execute({ sql: "SELECT id, reference_code, status, created_at FROM vip_payment_requests WHERE account_id = ? AND status = 'pending' ORDER BY created_at DESC LIMIT 1", args: [currentPlayer.userId] }),
        db.execute("SELECT id, name, description, rarity, icon_url FROM items WHERE id LIKE 'gwent_%' ORDER BY name ASC")
      ]);
      const ownedMap = new Map(ownedSkins.rows.map((r) => [r.skin_id, r]));
      const skins = skinsCat.rows.map((s) => {
        const own = ownedMap.get(s.id);
        return {
          id: s.id,
          heroId: s.hero_id,
          name: s.name,
          spriteKey: s.sprite_key,
          description: s.description,
          priceFlorins: 50,
          ownedPermanent: own?.source === "permanent",
          vipUnlocked: Boolean(currentPlayer.vipActive),
          equipped: Boolean(own?.equipped) && (own?.source === "permanent" || currentPlayer.vipActive)
        };
      });
      socket.emit("dev_gm_shop_data", {
        florins: Number(currentPlayer.florins || 0),
        vipActive: Boolean(currentPlayer.vipActive),
        vipDaysRemaining: Number(currentPlayer.vipDaysRemaining || 0),
        expBoosterExpiresAt: Number(currentPlayer.expBoosterExpiresAt || 0),
        goldBoosterExpiresAt: Number(currentPlayer.goldBoosterExpiresAt || 0),
        skins,
        unlockedVipHeroes: unlockedVip.rows.map((r) => String(r.hero_id).toLowerCase()),
        gwentCards: (gwentRes.rows || []).map((g) => ({
          id: g.id,
          name: g.name,
          description: g.description || "",
          rarity: g.rarity || "rare",
          iconUrl: g.icon_url || "",
          priceFlorins: 5
        })),
        pendingPicpayRequest: pendingReq.rows?.[0] || null,
        username: currentPlayer.username || currentPlayer.name,
        isAdmin: Boolean(authenticatedUser?.isAdmin || currentPlayer?.isAdmin)
      });
    }

    socket.on("get_dev_gm_shop_data", async () => {
      if (!currentPlayer) return;
      await emitDevGmShopData();
    });

    socket.on("buy_florins_skin", async ({ skinId } = {}) => {
      if (!currentPlayer?.userId || !skinId) return;
      try {
        const catRes = await db.execute({ sql: "SELECT id, hero_id, name, sprite_key FROM skin_catalog WHERE id = ? AND is_active = 1 LIMIT 1", args: [String(skinId)] });
        const skin = catRes.rows?.[0];
        if (!skin) return socket.emit("system_event", { category: "system", text: "Skin não encontrada." });

        const ownRes = await db.execute({
          sql: "SELECT source FROM player_skins WHERE account_id = ? AND skin_id = ? LIMIT 1",
          args: [currentPlayer.userId, skin.id]
        });
        if (ownRes.rows?.[0]?.source === "permanent") {
          return socket.emit("system_event", { category: "system", text: `Você já possui "${skin.name}" permanentemente!` });
        }

        const debRes = await db.execute({
          sql: "UPDATE users SET florins = florins - 50 WHERE id = ? AND florins >= 50",
          args: [currentPlayer.userId]
        });
        if (Number(debRes.rowsAffected || 0) !== 1) {
          return socket.emit("system_event", { category: "system", text: "Florins insuficientes! São necessários 50 Florins." });
        }

        await db.execute({
          sql: "UPDATE player_skins SET equipped = 0 WHERE account_id = ? AND hero_id = ?",
          args: [currentPlayer.userId, skin.hero_id]
        });
        await db.execute({
          sql: `INSERT INTO player_skins (id, account_id, hero_id, skin_id, source, equipped)
                VALUES (?, ?, ?, ?, 'permanent', 1)
                ON CONFLICT(account_id, hero_id, skin_id) DO UPDATE SET source = 'permanent', equipped = 1`,
          args: [`ps_${currentPlayer.userId}_${skin.id}`, currentPlayer.userId, skin.hero_id, skin.id]
        });
        await syncPlayerVipAndSkins(currentPlayer);
        socket.emit("self_stats", currentPlayer.toSelfStats());
        socket.emit("system_event", { category: "system", text: `✨ Skin "${skin.name}" adquirida permanentemente por 50 Florins!` });
        await emitDevGmShopData();
      } catch (err) {
        socket.emit("system_event", { category: "system", text: `Erro ao comprar skin: ${err.message}` });
      }
    });

    socket.on("buy_florins_booster", async ({ itemId } = {}) => {
      if (!currentPlayer?.userId) return;
      if (itemId !== "booster_exp_2h" && itemId !== "booster_gold_2h") return;
      try {
        const debRes = await db.execute({
          sql: "UPDATE users SET florins = florins - 5 WHERE id = ? AND florins >= 5",
          args: [currentPlayer.userId]
        });
        if (Number(debRes.rowsAffected || 0) !== 1) {
          return socket.emit("system_event", { category: "system", text: "Florins insuficientes! São necessários 5 Florins." });
        }
        await syncPlayerVipAndSkins(currentPlayer);
        const now = Date.now();
        const addMs = 2 * 60 * 60 * 1000;
        if (itemId === "booster_exp_2h") {
          const nextExp = Math.max(now, Number(currentPlayer.expBoosterExpiresAt || 0)) + addMs;
          await db.execute({ sql: "UPDATE users SET exp_booster_expires_at = ? WHERE id = ?", args: [nextExp, currentPlayer.userId] });
          currentPlayer.expBoosterExpiresAt = nextExp;
          socket.emit("system_event", { category: "system", text: "⚡ Booster de EXP +50% ativado/estendido por +2 horas!" });
        } else {
          const nextGold = Math.max(now, Number(currentPlayer.goldBoosterExpiresAt || 0)) + addMs;
          await db.execute({ sql: "UPDATE users SET gold_booster_expires_at = ? WHERE id = ?", args: [nextGold, currentPlayer.userId] });
          currentPlayer.goldBoosterExpiresAt = nextGold;
          socket.emit("system_event", { category: "system", text: "🪙 Booster de Ouro +50% ativado/estendido por +2 horas!" });
        }
        socket.emit("self_stats", currentPlayer.toSelfStats());
        await emitDevGmShopData();
      } catch (err) {
        socket.emit("system_event", { category: "system", text: `Erro ao ativar booster: ${err.message}` });
      }
    });

    socket.on("buy_florins_conjunction_scroll", async () => {
      if (!currentPlayer?.userId) return;
      return withPlayerLock(currentPlayer.id, async () => {
        try {
          const debRes = await db.execute({
            sql: "UPDATE users SET florins = florins - 10 WHERE id = ? AND florins >= 10",
            args: [currentPlayer.userId]
          });
          if (Number(debRes.rowsAffected || 0) !== 1) {
            return socket.emit("system_event", { category: "system", text: "Florins insuficientes! São necessários 10 Florins." });
          }
          const addRes = await PersistenceManager.addItemToInventory(
            currentPlayer.id,
            "pergaminho_conjuncao_esferas",
            1,
            currentPlayer.maxInventorySlots || 60,
            { skipLock: true }
          );
          if (!addRes?.success) {
            await db.execute({
              sql: `INSERT INTO mail (id, to_character_id, from_name, subject, body, gold, items, expires_at)
                    VALUES (?, ?, 'Loja de Florins', 'Pergaminho de Conjunção', 'Seu alforje estava cheio ao comprar o Pergaminho de Conjunção de Esferas.', 0, ?, datetime('now', '+30 days'))`,
              args: [`mail_${crypto.randomUUID()}`, currentPlayer.id, JSON.stringify([{ itemId: "pergaminho_conjuncao_esferas", qty: 1 }])]
            }).catch(() => {});
          }
          await syncPlayerVipAndSkins(currentPlayer);
          currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
          socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
          socket.emit("self_stats", currentPlayer.toSelfStats());
          const boughtName = formatConjunctionScrollDisplayName(addRes?.metadata);
          socket.emit("system_event", {
            category: "system",
            text: addRes?.success
              ? `🌀 ${boughtName} adquirido por 10 Florins!`
              : `🌀 ${boughtName} adquirido por 10 Florins e enviado ao seu Correio!`
          });
          await emitDevGmShopData();
        } catch (err) {
          socket.emit("system_event", { category: "system", text: `Erro ao comprar pergaminho: ${err.message}` });
        }
      });
    });

    socket.on("buy_florins_gwent", async ({ itemId } = {}) => {
      if (!currentPlayer?.userId || !itemId) return;
      const gwentId = String(itemId).trim();
      if (!gwentId.startsWith("gwent_")) return;
      return withPlayerLock(currentPlayer.id, async () => {
        try {
          const itemRes = await db.execute({
            sql: "SELECT id, name FROM items WHERE id = ? AND id LIKE 'gwent_%' LIMIT 1",
            args: [gwentId]
          });
          const gItem = itemRes.rows?.[0];
          if (!gItem) {
            return socket.emit("system_event", { category: "system", text: "Carta de Gwent não encontrada." });
          }
          const debRes = await db.execute({
            sql: "UPDATE users SET florins = florins - 5 WHERE id = ? AND florins >= 5",
            args: [currentPlayer.userId]
          });
          if (Number(debRes.rowsAffected || 0) !== 1) {
            return socket.emit("system_event", { category: "system", text: "Florins insuficientes! São necessários 5 Florins." });
          }
          const addRes = await PersistenceManager.addItemToInventory(
            currentPlayer.id,
            gItem.id,
            1,
            currentPlayer.maxInventorySlots || 60,
            { skipLock: true }
          );
          if (!addRes?.success) {
            await db.execute({
              sql: `INSERT INTO mail (id, to_character_id, from_name, subject, body, gold, items, expires_at)
                    VALUES (?, ?, 'Loja de Florins', ?, 'Seu alforje estava cheio ao comprar a Carta de Gwent.', 0, ?, datetime('now', '+30 days'))`,
              args: [`mail_${crypto.randomUUID()}`, currentPlayer.id, gItem.name, JSON.stringify([{ itemId: gItem.id, qty: 1 }])]
            }).catch(() => {});
          }
          await syncPlayerVipAndSkins(currentPlayer);
          currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
          socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
          socket.emit("self_stats", currentPlayer.toSelfStats());
          socket.emit("system_event", {
            category: "system",
            text: addRes?.success
              ? `${gItem.name} adquirida por 5 Florins!`
              : `${gItem.name} adquirida por 5 Florins e enviada ao seu Correio!`
          });
          await emitDevGmShopData();
        } catch (err) {
          socket.emit("system_event", { category: "system", text: `Erro ao comprar carta: ${err.message}` });
        }
      });
    });

    socket.on("buy_florins_vip_hero", async ({ heroId } = {}) => {
      if (!currentPlayer?.userId || !heroId) return;
      const hid = String(heroId).toLowerCase();
      if (!VIP_HERO_IDS.has(hid)) return;
      try {
        const hasRes = await db.execute({
          sql: "SELECT 1 FROM player_unlocked_vip_heroes WHERE account_id = ? AND hero_id = ? LIMIT 1",
          args: [currentPlayer.userId, hid]
        });
        if (hasRes.rows?.length) {
          return socket.emit("system_event", { category: "system", text: `Você já desbloqueou ${hid} permanentemente!` });
        }
        const debRes = await db.execute({
          sql: "UPDATE users SET florins = florins - 500 WHERE id = ? AND florins >= 500",
          args: [currentPlayer.userId]
        });
        if (Number(debRes.rowsAffected || 0) !== 1) {
          return socket.emit("system_event", { category: "system", text: "Florins insuficientes! São necessários 500 Florins." });
        }
        await db.execute({
          sql: "INSERT OR IGNORE INTO player_unlocked_vip_heroes (id, account_id, hero_id) VALUES (?, ?, ?)",
          args: [`puh_${currentPlayer.userId}_${hid}`, currentPlayer.userId, hid]
        });
        await syncPlayerVipAndSkins(currentPlayer);
        socket.emit("self_stats", currentPlayer.toSelfStats());
        socket.emit("system_event", { category: "system", text: `👑 Herói ${hid.toUpperCase()} desbloqueado PERMANENTEMENTE!` });
        await emitDevGmShopData();
      } catch (err) {
        socket.emit("system_event", { category: "system", text: `Erro ao desbloquear herói: ${err.message}` });
      }
    });

    socket.on("get_hero_skins", async ({ heroId } = {}) => {
      if (!currentPlayer?.userId) return;
      const hid = String(heroId || currentPlayer.heroId || "").toLowerCase();
      await syncPlayerVipAndSkins(currentPlayer);
      const [catRes, ownRes] = await Promise.all([
        db.execute({ sql: "SELECT id, hero_id, name, sprite_key, description FROM skin_catalog WHERE hero_id = ? AND is_active = 1", args: [hid] }),
        db.execute({ sql: "SELECT skin_id, source, equipped FROM player_skins WHERE account_id = ? AND hero_id = ?", args: [currentPlayer.userId, hid] })
      ]);
      const ownMap = new Map(ownRes.rows.map((r) => [r.skin_id, r]));
      const options = [
        {
          id: "default",
          name: "Padrão (Original)",
          spriteKey: hid,
          unlocked: true,
          source: "default",
          equipped: !currentPlayer.activeSkinId
        },
        ...catRes.rows.map((s) => {
          const own = ownMap.get(s.id);
          const perm = own?.source === "permanent";
          const unlocked = perm || Boolean(currentPlayer.vipActive);
          return {
            id: s.id,
            name: s.name,
            spriteKey: s.sprite_key,
            unlocked,
            source: perm ? "permanent" : (currentPlayer.vipActive ? "vip" : "locked"),
            vipDaysRemaining: Number(currentPlayer.vipDaysRemaining || 0),
            equipped: currentPlayer.activeSkinId === s.id
          };
        })
      ];
      socket.emit("hero_skins_data", { heroId: hid, options, vipActive: Boolean(currentPlayer.vipActive), vipDaysRemaining: Number(currentPlayer.vipDaysRemaining || 0) });
    });

    socket.on("equip_hero_skin", async ({ heroId, skinId } = {}) => {
      if (!currentPlayer?.userId) return;
      const hid = String(heroId || currentPlayer.heroId || "").toLowerCase();
      await syncPlayerVipAndSkins(currentPlayer);
      if (!skinId || skinId === "default") {
        await db.execute({ sql: "UPDATE player_skins SET equipped = 0 WHERE account_id = ? AND hero_id = ?", args: [currentPlayer.userId, hid] });
        await syncPlayerVipAndSkins(currentPlayer);
        socket.emit("self_stats", currentPlayer.toSelfStats());
        socket.emit("system_event", { category: "system", text: "🎭 Aparência restaurada para o visual Padrão." });
        return socket.emit("hero_skin_updated", { heroId: hid, skinId: "default" });
      }
      const catRes = await db.execute({ sql: "SELECT id, hero_id, name, sprite_key FROM skin_catalog WHERE id = ? AND hero_id = ? AND is_active = 1 LIMIT 1", args: [String(skinId), hid] });
      const skin = catRes.rows?.[0];
      if (!skin) return socket.emit("system_event", { category: "system", text: "Skin inválida para este herói." });

      const ownRes = await db.execute({ sql: "SELECT source FROM player_skins WHERE account_id = ? AND skin_id = ? LIMIT 1", args: [currentPlayer.userId, skin.id] });
      const isPerm = ownRes.rows?.[0]?.source === "permanent";
      if (!isPerm && !currentPlayer.vipActive) {
        return socket.emit("system_event", { category: "system", text: "🔒 Skin bloqueada! Compre por 50 Florins ou ative o Plano VIP." });
      }
      await db.execute({ sql: "UPDATE player_skins SET equipped = 0 WHERE account_id = ? AND hero_id = ?", args: [currentPlayer.userId, hid] });
      await db.execute({
        sql: `INSERT INTO player_skins (id, account_id, hero_id, skin_id, source, equipped)
              VALUES (?, ?, ?, ?, ?, 1)
              ON CONFLICT(account_id, hero_id, skin_id) DO UPDATE SET equipped = 1`,
        args: [`ps_${currentPlayer.userId}_${skin.id}`, currentPlayer.userId, hid, skin.id, isPerm ? "permanent" : "vip"]
      });
      await syncPlayerVipAndSkins(currentPlayer);
      socket.emit("self_stats", currentPlayer.toSelfStats());
      socket.emit("system_event", { category: "system", text: `✨ Aparência alterada para "${skin.name}"!` });
      socket.emit("hero_skin_updated", { heroId: hid, skinId: skin.id });
    });

    socket.on("submit_vip_picpay_request", async ({ referenceCode, picpayPayer, note } = {}) => {
      if (!currentPlayer?.userId) return;
      const payer = String(picpayPayer || "").trim();
      if (!payer) return socket.emit("system_event", { category: "system", text: "Informe seu nome ou @ do PicPay." });
      const reqId = `vreq_${crypto.randomUUID()}`;
      const ref = String(referenceCode || `VIP-${(currentPlayer.username || currentPlayer.name || "USER").slice(0, 10)}`).trim();
      await db.execute({
        sql: `INSERT INTO vip_payment_requests (id, account_id, player_name, reference_code, picpay_payer, note, days_requested, amount_brl, status)
              VALUES (?, ?, ?, ?, ?, ?, 30, 20, 'pending')`,
        args: [reqId, currentPlayer.userId, currentPlayer.username || currentPlayer.name, ref, payer, String(note || "").slice(0, 200)]
      });
      socket.emit("system_event", { category: "system", text: `📨 Pedido VIP enviado para aprovação! Código: ${ref}` });
      await emitDevGmShopData();
    });

    socket.on("redeem_vip_voucher", async ({ code } = {}) => {
      if (!currentPlayer?.userId) return;
      const cleanCode = String(code || "").trim().toUpperCase();
      if (!cleanCode) return socket.emit("system_event", { category: "system", text: "Informe o código do voucher VIP." });
      try {
        const vRes = await db.execute({ sql: "SELECT code, days FROM vip_vouchers WHERE UPPER(code) = ? AND used_by IS NULL LIMIT 1", args: [cleanCode] });
        const v = vRes.rows?.[0];
        if (!v) return socket.emit("system_event", { category: "system", text: "❌ Voucher inválido ou já utilizado." });
        const upd = await db.execute({
          sql: "UPDATE vip_vouchers SET used_by = ?, used_at = CURRENT_TIMESTAMP WHERE code = ? AND used_by IS NULL",
          args: [currentPlayer.userId, v.code]
        });
        if (Number(upd.rowsAffected || 0) !== 1) return socket.emit("system_event", { category: "system", text: "❌ Voucher já utilizado." });
        const addDays = Math.max(1, Number(v.days || 30));
        await db.execute({
          sql: "UPDATE users SET vip_days_remaining = COALESCE(vip_days_remaining, 0) + ?, vip_active = 1 WHERE id = ?",
          args: [addDays, currentPlayer.userId]
        });
        await syncPlayerVipAndSkins(currentPlayer);
        socket.emit("self_stats", currentPlayer.toSelfStats());
        socket.emit("system_event", { category: "system", text: `👑 Voucher resgatado! +${addDays} dias de VIP ativados.` });
        await emitDevGmShopData();
      } catch (err) {
        socket.emit("system_event", { category: "system", text: `Erro ao resgatar voucher: ${err.message}` });
      }
    });

    // Amuleto de Ursulla: encanta o monstro mais próximo por 30s (cooldown longo de 120s)
    socket.on("ursulla_charm_monster", () => {
      if (!currentPlayer || currentPlayer.isDead || currentPlayer.hp <= 0) return;
      if (!currentPlayer.getEquippedPassives?.().ursullaCharm) {
        return socket.emit("system_event", { category: "combat", text: "Equipe o Amuleto de Ursulla para usar esta habilidade." });
      }
      const now = Date.now();
      if (currentPlayer.ursullaCharmCooldownUntil && now < currentPlayer.ursullaCharmCooldownUntil) {
        const sec = Math.ceil((currentPlayer.ursullaCharmCooldownUntil - now) / 1000);
        return socket.emit("system_event", { category: "combat", text: `⏳ Amuleto de Ursulla em recarga (${sec}s).` });
      }
      let nearest = null;
      let bestDist = 340;
      for (const mon of gameEngine.monsters.values()) {
        if (!mon || mon.mapId !== currentPlayer.mapId || mon.state === "DEAD" || mon.hp <= 0) continue;
        if (mon.isBoss || mon.template?.is_boss || mon.isAlliedSummon || mon.isAllyPet || mon.ownerPlayerId) continue;
        const d = Math.hypot(mon.x - currentPlayer.x, mon.y - currentPlayer.y);
        if (d < bestDist) {
          bestDist = d;
          nearest = mon;
        }
      }
      if (!nearest) {
        return socket.emit("system_event", { category: "combat", text: "Nenhum monstro comum próximo o suficiente para encantar." });
      }
      nearest.isAlliedSummon = true;
      nearest.isAllyPet = true;
      nearest.ownerPlayerId = currentPlayer.id;
      nearest.ursullaCharmExpiresAt = now + 30000;
      nearest.targetPlayerId = null;
      nearest.state = "FOLLOW";
      currentPlayer.ursullaCharmCooldownUntil = now + 120000;
      socket.emit("self_stats", currentPlayer.toSelfStats());
      socket.emit("system_event", {
        category: "combat",
        text: `🟣 Amuleto de Ursulla: "${nearest.name || "Monstro"}" tornou-se seu aliado por 30s!`
      });
    });

    // Morvim -> Gaunter O'Dimm: registra conversa sobre Zurbarán e avança q_morvim_zurbaran
    socket.on("morvim_gaunter_talk", async () => {
      if (!currentPlayer) return;
      await withPlayerLock(currentPlayer.id, async () => {
        try {
          const cqRes = await db.execute({
            sql: "SELECT id, progress, target_count FROM character_quests WHERE character_id = ? AND quest_id = 'q_morvim_zurbaran' AND status = 'active' LIMIT 1",
            args: [currentPlayer.id]
          });
          if (!cqRes.rows?.length) return;
          if (!currentPlayer.flags || typeof currentPlayer.flags !== "object") currentPlayer.flags = {};
          currentPlayer.flags.morvim_gaunter_told = true;
          await db.execute({
            sql: "UPDATE character_quests SET progress = 1, updated_at = CURRENT_TIMESTAMP WHERE character_id = ? AND quest_id = 'q_morvim_zurbaran' AND status = 'active'",
            args: [currentPlayer.id]
          });
          await db.execute({
            sql: "UPDATE characters SET flags = ? WHERE id = ?",
            args: [JSON.stringify(currentPlayer.flags), currentPlayer.id]
          });
          socket.emit("quest_progress", { questId: "q_morvim_zurbaran", progress: 1, targetCount: 1 });
        } catch (err) {
          console.error("[Quest] Erro em morvim_gaunter_talk:", err.message);
        }
      });
    });

    // Dirgon En Gowdie: fortalece a armadura consumindo um mutagênico (+5% por nível, máx +10)
    socket.on("strengthen_dirgon", async ({ armorInventoryId, mutagenItemId } = {}) => {
      if (!currentPlayer) return;
      const validMutagens = new Set(["alch_mutagenico_azul", "alch_mutagenico_vermelho", "alch_mutagenico_verde"]);
      if (!armorInventoryId || !validMutagens.has(mutagenItemId)) {
        return socket.emit("system_event", { category: "system", text: "Selecione um mutagênico válido (azul, vermelho ou verde)." });
      }
      await withPlayerLock(currentPlayer.id, async () => {
        try {
          const armorRow = (currentPlayer.inventory || []).find(
            (i) => i.id === armorInventoryId && i.item_id === "arm_dirgon_en_gowdie"
          );
          if (!armorRow) {
            return socket.emit("system_event", { category: "system", text: "Armadura Dirgon En Gowdie não encontrada na mochila." });
          }
          const curLvl = Math.max(0, Number(armorRow.upgrade_level || 0));
          if (curLvl >= 10) {
            return socket.emit("system_event", { category: "system", text: "✨ Dirgon En Gowdie já atingiu o fortalecimento máximo (+10 / +50%)." });
          }
          const mutRow = (currentPlayer.inventory || []).find(
            (i) => i.item_id === mutagenItemId && Number(i.quantity || 0) > 0
          );
          if (!mutRow) {
            return socket.emit("system_event", { category: "system", text: "Você não possui esse mutagênico na mochila." });
          }
          const nextLvl = curLvl + 1;
          const tx = await db.transaction("write");
          try {
            const mRes = Number(mutRow.quantity || 0) > 1
              ? await tx.execute({ sql: "UPDATE inventory SET quantity = quantity - 1 WHERE id = ? AND character_id = ? AND quantity >= 1", args: [mutRow.id, currentPlayer.id] })
              : await tx.execute({ sql: "DELETE FROM inventory WHERE id = ? AND character_id = ? AND quantity >= 1", args: [mutRow.id, currentPlayer.id] });
            if (Number(mRes.rowsAffected || 0) !== 1) {
              await tx.rollback();
              return socket.emit("system_event", { category: "system", text: "Falha ao consumir o mutagênico." });
            }
            const aRes = await tx.execute({
              sql: "UPDATE inventory SET upgrade_level = ? WHERE id = ? AND character_id = ? AND COALESCE(upgrade_level, 0) < 10",
              args: [nextLvl, armorRow.id, currentPlayer.id]
            });
            if (Number(aRes.rowsAffected || 0) !== 1) {
              await tx.rollback();
              return socket.emit("system_event", { category: "system", text: "Não foi possível fortalecer a Dirgon En Gowdie." });
            }
            await tx.commit();
          } catch (txErr) {
            await tx.rollback().catch(() => {});
            throw txErr;
          }
          currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
          currentPlayer.recalculateStats();
          await PersistenceManager.savePlayer(currentPlayer, { force: true }).catch(() => {});
          socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
          socket.emit("self_stats", currentPlayer.toSelfStats());
          socket.emit("system_event", {
            category: "system",
            text: `✨ Dirgon En Gowdie fortalecida para +${nextLvl} (+${nextLvl * 5}% de bônus)!`
          });
        } catch (err) {
          console.error("[Dirgon] Erro em strengthen_dirgon:", err.message);
          socket.emit("system_event", { category: "system", text: `❌ Erro ao fortalecer armadura: ${err.message}` });
        }
      });
    });

    // Avallac'h: Efetiva desbloqueios pendentes (unlock_ready_<map>) no Atlas [M] e lista portais desbloqueados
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
        // Inclui Kaer Morhen se houver missão de World Boss ativa ou world_boss habilitado para kaermorhen
        const hasWbQuest = (cqRes.rows || []).some((r) =>
          r.status === "active" && (String(r.map_id) === "kaermorhen" || String(r.category).toLowerCase().includes("boss") || String(r.title).toLowerCase().includes("kaer morhen"))
        );
        if (hasWbQuest && !portalsMap.has("kaermorhen")) {
          const km = gameEngine.mapManager.getMap("kaermorhen");
          if (km) portalsMap.set(km.id, { mapId: km.id, name: km.name, questTitle: "World Boss: Kaer Morhen", status: "active" });
        }
        // Libera entrada do Capítulo 6 (Mapa Extra DLC) para jogadores Lv >= 50
        if (Number(currentPlayer.level || 1) >= 50 && !portalsMap.has("dlc_daevon_kaedwen")) {
          const dlc1 = gameEngine.mapManager.getMap("dlc_daevon_kaedwen");
          if (dlc1) {
            portalsMap.set(dlc1.id, {
              mapId: dlc1.id,
              name: dlc1.name,
              questTitle: "Cap. 6 — Mapa Extra DLC (Lv 50+)",
              status: "unlocked"
            });
          }
        }
        socket.emit("avallach_portal_list_data", { portals: Array.from(portalsMap.values()) });
      } catch (err) {
        console.error("[Avallach] Erro ao listar portais:", err.message);
        socket.emit("avallach_portal_list_data", { portals: [] });
      }
    });

    // Avallac'h: "Me leve até o Chefe da Caçada Selvagem, estou pronto!"
    socket.on("avallach_wild_hunt_boss", async () => {
      if (!currentPlayer || currentPlayer.isDead) return;
      return withPlayerLock(currentPlayer.id, async () => {
      try {
          const killsFetulho = Number(currentPlayer.flags?.kills_fetulho || 0);
          const combatRemainingSec = getCombatLockRemainingSec(currentPlayer);
          if (combatRemainingSec > 0 || currentPlayer.arenaRoomId || currentPlayer._inBaraoDuel) {
            return socket.emit("avallach_wild_hunt_result", {
              ok: false,
              killsFetulho,
              fragQty: 0,
              missing: [],
              message: "Não é possível abrir o portal da Caçada Selvagem durante combate, duelo ou Arena."
            });
          }
          const fragRows = (currentPlayer.inventory || []).filter((i) => i.item_id === "item_fragmento_elfico" && Number(i.quantity || 0) > 0);
          const fragQty = fragRows.reduce((acc, i) => acc + Number(i.quantity || 0), 0);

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

          // Consome exatamente 200 Fragmentos Élficos validando rowsAffected === 1
          let remFrag = 200;
          for (const fr of fragRows) {
            if (remFrag <= 0) break;
            const rq = Number(fr.quantity || 0);
            const take = Math.min(remFrag, rq);
            const fRes = rq > take
              ? await db.execute({ sql: "UPDATE inventory SET quantity = quantity - ? WHERE id = ? AND character_id = ? AND quantity >= ?", args: [take, fr.id, currentPlayer.id, take] })
              : await db.execute({ sql: "DELETE FROM inventory WHERE id = ? AND character_id = ? AND quantity >= ?", args: [fr.id, currentPlayer.id, take] });
            if (Number(fRes.rowsAffected || 0) !== 1) return;
            remFrag -= take;
          }
          await db.execute({ sql: "DELETE FROM inventory WHERE character_id = ? AND quantity <= 0", args: [currentPlayer.id] }).catch(() => {});
          currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
          socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
          socket.emit("avallach_wild_hunt_result", { ok: true, message: "Os 200 Fragmentos Élficos ressoaram! Portal aberto para Undvik — Campo de Gelo!" });
          await doFastTravel("undvik");
        } catch (err) {
          console.error("[Avallach] Erro ao abrir portal da Caçada Selvagem:", err.message);
        }
      });
    });

    // Avallac'h: 4 Bosses da Caçada Selvagem (Imlerith, Caranthir, Eredin, Ge'els)
    socket.on("avallach_wild_hunt_tier", async ({ bossKey } = {}) => {
      if (!currentPlayer || currentPlayer.isDead) return;
      const TIER_CFG = {
        boss_imlerith: {
          arenaMap: "arena_cacada_imlerith",
          name: "Imlerith (Lv 90)",
          bestiaryAny: ["etereo", "draugir", "katakan", "sapo_principe"],
          mapUnlock: "moinho_de_dulcinea",
          reqText: "Requisito: Concluir o Capítulo 2 (derrote o boss final do Cap. 2 / desbloqueie Toussaint)."
        },
        boss_caranthir: {
          arenaMap: "arena_cacada_caranthir",
          name: "Caranthir (Lv 105)",
          bestiaryAny: ["protofleder", "orianna", "bruxa_ma"],
          mapUnlock: "costa_de_ard_skellig",
          reqText: "Requisito: Concluir o Capítulo 3 — Toussaint (derrote os bosses finais de Toussaint / desbloqueie Skellige)."
        },
        boss_eredin: {
          arenaMap: "arena_cacada_eredin",
          name: "Eredin (Lv 110)",
          bestiaryAny: ["dagon", "boss_morkvarg", "gigante_de_gelo", "sibilante"],
          mapUnlock: "dunas_da_costa_de_ofieri",
          reqText: "Requisito: Concluir o Capítulo 4 — Skellige (derrote os bosses finais de Skellige / desbloqueie Ofieri)."
        },
        boss_geels: {
          arenaMap: "arena_cacada_geels",
          name: "Ge'els (Lv 160)",
          bestiaryAny: ["gaunter_odimm_boss"],
          mapUnlock: null,
          reqText: "Requisito: Concluir o Capítulo 5 — Ofieri (derrote Gaunter O'Dimm)."
        }
      };
      const cfg = TIER_CFG[String(bossKey || "")];
      if (!cfg) return;
      return withPlayerLock(currentPlayer.id, async () => {
        try {
          if (getCombatLockRemainingSec(currentPlayer) > 0 || currentPlayer.arenaRoomId || currentPlayer._inBaraoDuel) {
            return socket.emit("avallach_wild_hunt_result", {
              ok: false,
              message: "Não é possível abrir o portal da Caçada Selvagem durante combate, duelo ou Arena."
            });
          }
          let allowed = Boolean(currentPlayer.isAdmin);
          if (!allowed) {
            const unlockedMaps = new Set(Array.isArray(currentPlayer.flags?.unlocked_maps) ? currentPlayer.flags.unlocked_maps : []);
            if (cfg.mapUnlock && unlockedMaps.has(cfg.mapUnlock)) {
              allowed = true;
            } else {
              const placeholders = cfg.bestiaryAny.map(() => "?").join(",");
              const bRes = await db.execute({
                sql: `SELECT 1 FROM bestiary WHERE character_id = ? AND monster_code IN (${placeholders}) AND kills > 0 LIMIT 1`,
                args: [currentPlayer.id, ...cfg.bestiaryAny]
              });
              if (bRes.rows?.length) allowed = true;
            }
          }
          if (!allowed) {
            return socket.emit("avallach_wild_hunt_result", { ok: false, message: `🔒 Portal selado para ${cfg.name}!\n\n${cfg.reqText}` });
          }
          socket.emit("avallach_wild_hunt_result", { ok: true, message: `Portal aberto para enfrentar ${cfg.name}!` });
          await doFastTravel(cfg.arenaMap, { bypassUnlockCheck: true });
        } catch (err) {
          console.error("[Avallach] Erro em avallach_wild_hunt_tier:", err.message);
        }
      });
    });

    // Avallac'h: Portal de Monstro em Grupo (3+ jogadores, Pergaminho de Conjunção de Esferas)
    safeOn("avallach_conjunction_portal", async () => {
      if (!currentPlayer) return;
      return withPlayerLock(currentPlayer.id, async () => {
        try {
          if (currentPlayer.hp <= 0 || currentPlayer.isDead) {
            return socket.emit("avallach_conjunction_result", { ok: false, message: "💀 Você não pode abrir o portal enquanto estiver derrotado." });
          }
          if (currentPlayer.arenaRoomId || String(currentPlayer.mapId || "").startsWith("inst_conj_")) {
            return socket.emit("avallach_conjunction_result", { ok: false, message: "⚠️ Você não pode abrir outro portal de Conjunção a partir desta área." });
          }
          if (Number(currentPlayer.flags?.conjunction_portal_armed || 0) !== 1) {
            return socket.emit("avallach_conjunction_result", {
              ok: false,
              message: "🌀 Ative primeiro o Pergaminho de Conjunção de Esferas no seu inventário!"
            });
          }

          const armedScrollId = currentPlayer.flags?.conjunction_scroll_inv_id || null;
          let scrollRes = armedScrollId
            ? await db.execute({
                sql: "SELECT id, quantity, metadata FROM inventory WHERE id = ? AND character_id = ? AND item_id = 'pergaminho_conjuncao_esferas' AND quantity >= 1 LIMIT 1",
                args: [armedScrollId, currentPlayer.id]
              })
            : { rows: [] };
          if (!scrollRes.rows?.length) {
            scrollRes = await db.execute({
              sql: "SELECT id, quantity, metadata FROM inventory WHERE character_id = ? AND item_id = 'pergaminho_conjuncao_esferas' AND quantity >= 1 LIMIT 1",
              args: [currentPlayer.id]
            });
          }
          const scrollRow = scrollRes.rows?.[0];
          if (!scrollRow) {
            return socket.emit("avallach_conjunction_result", {
              ok: false,
              message: "🌀 Você precisa possuir pelo menos 1x Pergaminho de Conjunção de Esferas no inventário."
            });
          }
          let scrollMeta = parseItemMetadata(scrollRow.metadata);
          if (!scrollMeta?.target_boss_code) {
            if (currentPlayer.flags?.conjunction_target_boss_code) {
              scrollMeta = {
                target_boss_code: currentPlayer.flags.conjunction_target_boss_code,
                target_boss_name: currentPlayer.flags.conjunction_target_boss_name || currentPlayer.flags.conjunction_target_boss_code
              };
            } else {
              scrollMeta = pickRandomConjunctionBossMetadata();
            }
          }

          const party = currentPlayer.partyId ? gameEngine.parties.get(currentPlayer.partyId) : null;
          if (!party || !party.members) {
            return socket.emit("avallach_conjunction_result", {
              ok: false,
              message: "Requisito: estar em um grupo com pelo menos 3 jogadores no total (atual: 1/3)."
            });
          }

          const onlineAliveMembers = [];
          for (const memId of party.members) {
            const mp = gameEngine.findPlayerById ? gameEngine.findPlayerById(memId) : Array.from(gameEngine.players.values()).find((p) => p && p.id === memId);
            if (mp && mp.hp > 0 && !mp.isDead && mp.socketId && !mp.arenaRoomId) {
              onlineAliveMembers.push(mp);
            }
          }
          if (party.members.size < 3 || onlineAliveMembers.length < 3) {
            return socket.emit("avallach_conjunction_result", {
              ok: false,
              message: `Requisito: estar em um grupo com pelo menos 3 jogadores no total (atual: ${onlineAliveMembers.length}/3).`
            });
          }

          // Consome exatamente 1x Pergaminho somente ao abrir o portal com sucesso
          let delRes;
          if (Number(scrollRow.quantity) > 1) {
            delRes = await db.execute({
              sql: "UPDATE inventory SET quantity = quantity - 1 WHERE id = ? AND character_id = ? AND quantity >= 1",
              args: [scrollRow.id, currentPlayer.id]
            });
          } else {
            delRes = await db.execute({
              sql: "DELETE FROM inventory WHERE id = ? AND character_id = ? AND quantity = 1",
              args: [scrollRow.id, currentPlayer.id]
            });
          }
          if ((delRes?.rowsAffected ?? 0) === 0) {
            return socket.emit("avallach_conjunction_result", { ok: false, message: "Falha ao consumir o Pergaminho de Conjunção de Esferas." });
          }

          currentPlayer.flags = currentPlayer.flags || {};
          currentPlayer.flags.conjunction_portal_armed = 0;
          delete currentPlayer.flags.conjunction_scroll_inv_id;
          delete currentPlayer.flags.conjunction_target_boss_code;
          delete currentPlayer.flags.conjunction_target_boss_name;
          await db.execute({
            sql: "UPDATE characters SET flags = ? WHERE id = ?",
            args: [JSON.stringify(currentPlayer.flags), currentPlayer.id]
          });
          currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
          socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
          socket.emit("self_stats", currentPlayer.toSelfStats());

          const created = gameEngine.createConjunctionInstance(currentPlayer, onlineAliveMembers, {
            targetBossCode: scrollMeta.target_boss_code
          });
          if (!created?.ok) {
            return socket.emit("avallach_conjunction_result", { ok: false, message: created?.error || "Erro ao criar instância de Conjunção." });
          }

          const { instanceId, boss, tplMap, playerSpawnX, playerSpawnY } = created;
          let requiredSprites = [];
          try {
            requiredSprites = collectRequiredSpritesForMap(tplMap);
          } catch {}
          if (boss?.sprite && !requiredSprites.includes(boss.sprite)) {
            requiredSprites.push(boss.sprite);
          }

          for (const member of onlineAliveMembers) {
            const mSock = io.sockets.sockets.get(member.socketId);
            const oldMapId = member.mapId;
            if (mSock) {
              mSock.leave(oldMapId);
              mSock.join(instanceId);
            }
            io.to(oldMapId).emit("player_left", { id: member.id });
            member.mapId = instanceId;
            member.x = playerSpawnX;
            member.y = playerSpawnY;
            member.spawnProtectionUntil = Date.now() + 5000;
            gameEngine.resetPlayerAoi(member.socketId);
            if (mSock) {
              mSock.emit("fast_travel_success", {
                player: member.toSnapshot(),
                map: {
                  id: instanceId,
                  baseMapId: "ruinas_elficas_instancia",
                  isConjunctionInstance: true,
                  name: tplMap.name,
                  version: tplMap.version,
                  nativeWidth: tplMap.nativeWidth,
                  nativeHeight: tplMap.nativeHeight,
                  mapScale: tplMap.mapScale,
                  map_scale: tplMap.mapScale,
                  imageUrl: tplMap.imageUrl,
                  imageVersion: tplMap.imageVersion,
                  requiredSprites,
                  ...tplMap.data
                }
              });
              mSock.emit("system_event", {
                category: "boss",
                text: `🌀 Conjunção de Esferas iniciada! Boss conjurado: ${boss.template?.name || "Boss"} (Nv. ${boss.level}) — TODOS os drops em 50%!`
              });
            }
          }

          gameEngine.broadcastConjunctionState(instanceId);
          socket.emit("avallach_conjunction_result", { ok: true, instanceId, bossName: boss.template?.name || "Boss", bossLevel: boss.level });
        } catch (err) {
          console.error("[Avallach] Erro em avallach_conjunction_portal:", err.message);
          socket.emit("avallach_conjunction_result", { ok: false, message: "Erro interno ao abrir Portal de Conjunção." });
        }
      });
    });

    safeOn("conjunction_leave_victory", async () => {
      if (!currentPlayer) return;
      const instId = currentPlayer.mapId;
      if (!String(instId || "").startsWith("inst_conj_") || !gameEngine.conjunctionInstances.has(instId)) {
        return;
      }
      const inst = gameEngine.conjunctionInstances.get(instId);
      if (!inst.bossDefeated) {
        return socket.emit("system_event", {
          category: "system",
          text: "⚠️ O Boss ainda está vivo! Derrote-o ou vote na bandeira de desistência para sair."
        });
      }
      await doFastTravel("pomarbranco", { bypassCombatCheck: true, bypassUnlockCheck: true, allowLeaveConjunction: true });
      socket.emit("conjunction_instance_state", { active: false });
      let rem = 0;
      for (const p of gameEngine.players.values()) {
        if (p && p.mapId === instId) rem++;
      }
      if (rem <= 0) {
        gameEngine.destroyConjunctionInstance(instId);
      } else {
        gameEngine.broadcastConjunctionState(instId);
      }
    });

    safeOn("conjunction_vote_surrender", async () => {
      if (!currentPlayer) return;
      const instId = currentPlayer.mapId;
      if (!String(instId || "").startsWith("inst_conj_") || !gameEngine.conjunctionInstances.has(instId)) {
        return;
      }
      const inst = gameEngine.conjunctionInstances.get(instId);
      if (inst.bossDefeated) return;
      if (inst.surrenderVotes.has(currentPlayer.id)) {
        inst.surrenderVotes.delete(currentPlayer.id);
      } else {
        inst.surrenderVotes.add(currentPlayer.id);
      }
      const statePayload = gameEngine.getConjunctionStatePayload(instId);
      gameEngine.broadcastConjunctionState(instId);
      if (statePayload.totalMembers > 0 && statePayload.surrenderVotes >= statePayload.totalMembers) {
        const membersToExit = [];
        for (const p of gameEngine.players.values()) {
          if (p && p.mapId === instId) membersToExit.push(p);
        }
        const pomarMap = gameEngine.mapManager.getMapStrict("pomarbranco");
        const pSpawn = pomarMap?.data?.playerSpawn || { x: pomarMap?.nativeSpawnX || 600, y: pomarMap?.nativeSpawnY || 400 };
        const pScale = Number(pomarMap?.mapScale || 1.0);
        const destX = Math.round(Number(pSpawn.x || 600) * pScale);
        const destY = Math.round(Number(pSpawn.y || 400) * pScale);
        let reqSprites = [];
        try { reqSprites = collectRequiredSpritesForMap(pomarMap); } catch {}
        for (const mp of membersToExit) {
          const mSock = io.sockets.sockets.get(mp.socketId);
          if (mSock) {
            mSock.leave(instId);
            mSock.join("pomarbranco");
          }
          mp.mapId = "pomarbranco";
          mp.x = destX;
          mp.y = destY;
          mp.spawnProtectionUntil = Date.now() + 5000;
          gameEngine.resetPlayerAoi(mp.socketId);
          await db.execute({
            sql: "UPDATE characters SET map_id = ?, pos_x = ?, pos_y = ? WHERE id = ?",
            args: ["pomarbranco", destX, destY, mp.id]
          }).catch(() => {});
          if (mSock) {
            mSock.emit("fast_travel_success", {
              player: mp.toSnapshot(),
              map: {
                id: pomarMap.id,
                name: pomarMap.name,
                version: pomarMap.version,
                nativeWidth: pomarMap.nativeWidth,
                nativeHeight: pomarMap.nativeHeight,
                mapScale: pomarMap.mapScale,
                map_scale: pomarMap.mapScale,
                imageUrl: pomarMap.imageUrl,
                imageVersion: pomarMap.imageVersion,
                requiredSprites: reqSprites,
                ...pomarMap.data
              }
            });
            mSock.emit("conjunction_instance_state", { active: false });
            mSock.emit("system_event", {
              category: "system",
              text: "🏳️ Desistência unânime aprovada! Todos retornaram ao Pomar Branco."
            });
          }
        }
        gameEngine.destroyConjunctionInstance(instId);
      }
    });

    // Helper: Data de referência BRT com reset às 00:01 America/Sao_Paulo
    const getBrtResetKey = () => {
      const now = new Date();
      const brStr = now.toLocaleString("sv-SE", { timeZone: "America/Sao_Paulo" }); // "YYYY-MM-DD HH:MM:SS"
      const [datePart, timePart] = brStr.split(" ");
      const [hh, mm] = (timePart || "00:00").split(":").map(Number);
      if (hh === 0 && mm < 1) {
        const yest = new Date(now.getTime() - 24 * 3600 * 1000);
        return yest.toLocaleString("sv-SE", { timeZone: "America/Sao_Paulo" }).split(" ")[0];
      }
      return datePart;
    };

    // === VESEMIR: Missão Progressiva do Bestiário (Cap. 1 a Cap. 5, degraus de 5 em 5 até 155) ===
    const computeVesemirBestiaryState = async (player) => {
      const validCodes = getEligibleCap15BestiaryCodes(gameData);
      const totalCreatures = validCodes.size;
      const unlockedSet = new Set();
      const accId = player.userId || null;
      const pbkRs = await db.execute({
        sql: accId
          ? "SELECT monster_code, MAX(kills) as kills, MAX(unlocked) as unlocked FROM player_bestiary_kills WHERE account_id = ? OR character_id = ? GROUP BY monster_code"
          : "SELECT monster_code, kills, unlocked FROM player_bestiary_kills WHERE character_id = ?",
        args: accId ? [accId, player.id] : [player.id]
      }).catch(() => ({ rows: [] }));
      for (const r of pbkRs.rows || []) {
        const c = String(r.monster_code || "").toLowerCase();
        if (validCodes.has(c) && (Number(r.kills || 0) >= 20 || Number(r.unlocked || 0) === 1)) {
          unlockedSet.add(c);
        }
      }
      if (accId) {
        const accChars = await db.execute({ sql: "SELECT flags FROM characters WHERE user_id = ?", args: [accId] }).catch(() => ({ rows: [] }));
        for (const ch of accChars.rows || []) {
          if (!ch?.flags) continue;
          try {
            const fl = JSON.parse(ch.flags || "{}");
            for (const [k, v] of Object.entries(fl)) {
              if (k.startsWith("kills_") && Number(v) >= 20) {
                const c = k.slice(6).toLowerCase();
                if (validCodes.has(c)) unlockedSet.add(c);
              }
            }
          } catch {}
        }
      } else {
        for (const [k, v] of Object.entries(player.flags || {})) {
          if (k.startsWith("kills_") && Number(v) >= 20) {
            const c = k.slice(6).toLowerCase();
            if (validCodes.has(c)) unlockedSet.add(c);
          }
        }
      }
      const unlockedCount = unlockedSet.size;

      const [gqBestRes, cqBestRes] = await Promise.all([
        db.execute("SELECT id, title, description, target_count, reward_gold, reward_exp, prerequisite_quest_id FROM game_quests WHERE id LIKE 'q_ves_best_%' ORDER BY id ASC"),
        db.execute({ sql: "SELECT quest_id, status, progress, target_count FROM character_quests WHERE character_id = ? AND quest_id LIKE 'q_ves_best_%'", args: [player.id] })
      ]);
      const cqMap = new Map((cqBestRes.rows || []).map((r) => [r.quest_id, r]));
      let activeQuest = null;
      let nextOfferQuest = null;
      for (const gq of (gqBestRes.rows || [])) {
        const cq = cqMap.get(gq.id);
        const target = Math.max(1, Number(gq.target_count || 5));
        if (cq?.status === "active") {
          const syncedProg = Math.min(target, unlockedCount);
          if (syncedProg !== Number(cq.progress || 0)) {
            await db.execute({
              sql: "UPDATE character_quests SET progress = ?, updated_at = CURRENT_TIMESTAMP WHERE character_id = ? AND quest_id = ? AND status = 'active'",
              args: [syncedProg, player.id, gq.id]
            }).catch(() => {});
          }
          activeQuest = {
            id: gq.id,
            title: gq.title,
            description: gq.description,
            progress: syncedProg,
            target_count: target,
            reward_gold: Number(gq.reward_gold || 0),
            reward_exp: Number(gq.reward_exp || 0),
            canTurnIn: syncedProg >= target
          };
          break;
        }
        if (!cq) {
          const pre = gq.prerequisite_quest_id;
          if (!pre || cqMap.get(pre)?.status === "completed") {
            nextOfferQuest = {
              id: gq.id,
              title: gq.title,
              description: gq.description,
              target_count: target,
              reward_gold: Number(gq.reward_gold || 0),
              reward_exp: Number(gq.reward_exp || 0),
              retroactiveReady: unlockedCount >= target
            };
            break;
          }
        }
      }

      const completedAll = !activeQuest && !nextOfferQuest && (gqBestRes.rows || []).length > 0;
      const refQ = activeQuest || nextOfferQuest;
      const nextTarget = refQ ? Number(refQ.target_count) : totalCreatures;
      const canTurnIn = Boolean(activeQuest?.canTurnIn);
      const rewardGold = refQ ? Number(refQ.reward_gold || 0) : 0;
      const rewardExp = refQ ? Number(refQ.reward_exp || 0) : 0;
      const rewardFlorins = 2 + Math.floor(nextTarget / 30);

      return {
        totalCreatures,
        unlockedCount,
        nextTarget,
        canTurnIn,
        completedAll,
        activeQuest,
        nextOfferQuest,
        rewardGold,
        rewardExp,
        rewardFlorins
      };
    };

    socket.on("vesemir_bestiary_status", async () => {
      if (!currentPlayer) return;
      try {
        const st = await computeVesemirBestiaryState(currentPlayer);
        socket.emit("vesemir_bestiary_status_result", { ok: true, ...st });
      } catch (err) {
        socket.emit("vesemir_bestiary_status_result", { ok: false, error: err.message });
      }
    });

    socket.on("vesemir_bestiary_turn_in", async () => {
      if (!currentPlayer) return;
      return withPlayerLock(currentPlayer.id, async () => {
        try {
          const st = await computeVesemirBestiaryState(currentPlayer);
          if (st.completedAll) {
            return socket.emit("vesemir_bestiary_turn_in_result", { ok: false, message: "Você já completou todas as metas do Bestiário do Continente!", ...st });
          }
          if (!st.canTurnIn) {
            return socket.emit("vesemir_bestiary_turn_in_result", {
              ok: false,
              message: `Complete ${st.nextTarget} criaturas no Bestiário (20 abates cada) para resgatar esta recompensa (${st.unlockedCount}/${st.nextTarget}).`,
              ...st
            });
          }
          currentPlayer.flags = currentPlayer.flags || {};
          currentPlayer.flags.vesemir_bestiary_milestone = st.nextTarget;
          currentPlayer.markDirty?.("flags");

          await PersistenceManager.earnGold(currentPlayer, st.rewardGold, "vesemir_bestiary", { skipLock: true });
          const flRes = await PersistenceManager.earnFlorins(currentPlayer, st.rewardFlorins, "vesemir_bestiary");
          currentPlayer.addExp(st.rewardExp, { skipImmediateSave: true });
          await db.execute({
            sql: "UPDATE characters SET experience = ?, level = ?, max_hp = ?, max_energy = ?, flags = ? WHERE id = ?",
            args: [currentPlayer.exp || 0, currentPlayer.level || 1, currentPlayer.maxHp, currentPlayer.maxEnergy, JSON.stringify(currentPlayer.flags), currentPlayer.id]
          });
          if (currentPlayer.userId) {
            await db.execute({
              sql: `UPDATE characters
                    SET flags = json_set(CASE WHEN json_valid(flags) THEN flags ELSE '{}' END, '$.vesemir_bestiary_milestone', ?)
                    WHERE user_id = ? AND id != ?`,
              args: [st.nextTarget, currentPlayer.userId, currentPlayer.id]
            }).catch(() => {});
          }

          const nextSt = await computeVesemirBestiaryState(currentPlayer);
          socket.emit("self_stats", currentPlayer.toSelfStats());
          socket.emit("inventory_data", { items: currentPlayer.inventory || [], gold: currentPlayer.gold });
          socket.emit("florins_gained", { amount: st.rewardFlorins, totalFlorins: flRes?.florins ?? currentPlayer.florins });
          socket.emit("system_event", {
            category: "quest",
            text: `📖 Meta do Bestiário (${st.nextTarget} criaturas) entregue ao Vesemir! +${st.rewardGold} Coroas, +${st.rewardExp} EXP, +${st.rewardFlorins} Florins!`
          });
          socket.emit("vesemir_bestiary_turn_in_result", { ok: true, claimedMilestone: st.nextTarget, ...nextSt });
        } catch (err) {
          socket.emit("vesemir_bestiary_turn_in_result", { ok: false, message: err.message });
        }
      });
    });

    // 1. VERNON ROCHE: Missão Diária do Capítulo Atual (1x/dia, reset 00:00 America/Sao_Paulo)
    const buildRocheDailyOffer = (player) => {
      const f = player.flags || {};
      const unlocked = new Set(Array.isArray(f.discovered_maps) ? f.discovered_maps.map((x) => String(x).toLowerCase()) : []);
      if (player.mapId) unlocked.add(String(player.mapId).toLowerCase());
      for (const [k, v] of Object.entries(f)) {
        if (k.startsWith("unlock_ready_") && v) {
          unlocked.add(k.slice("unlock_ready_".length).toLowerCase());
        }
      }
      // Capítulo atual: o capítulo mais alto (1..5) com ao menos 1 mapa já desbloqueado
      let currentChapter = 0;
      for (let ch = 1; ch <= 5; ch++) {
        const list = ROCHE_CHAPTER_MAPS[ch] || [];
        if (list.some((m) => unlocked.has(m.mapId))) {
          currentChapter = ch;
        }
      }
      if (currentChapter === 0) {
        return { ok: false, reason: "A patrulha diária libera assim que você iniciar o Capítulo 1 (Encruzilhada do Pomar)." };
      }
      const pLvl = Math.max(1, Number(player.level || 1));
      const eligibleMaps = (ROCHE_CHAPTER_MAPS[currentChapter] || []).filter(
        (m) => unlocked.has(m.mapId) && pLvl >= Number(m.minLvl || 1)
      );
      if (eligibleMaps.length === 0) {
        return {
          ok: false,
          reason: `Você está no Capítulo ${currentChapter}, mas ainda não possui nível suficiente para patrulhar os mapas desbloqueados deste capítulo.`
        };
      }
      const subObjectives = eligibleMaps.map((m) => ({
        mapId: m.mapId,
        mapName: m.mapName,
        monsterId: m.monsterId,
        monsterName: m.monsterName,
        target: 10,
        progress: 0
      }));
      const targetCount = subObjectives.length * 10;
      const chapBaseGold = [0, 350, 900, 1800, 3200, 5200][currentChapter] || 350;
      const chapBaseExp = [0, 600, 8000, 28000, 75000, 180000][currentChapter] || 600;
      const rewardGold = chapBaseGold + subObjectives.length * 180 * currentChapter;
      const rewardExp = Math.round(chapBaseExp + subObjectives.length * 350 * Math.pow(currentChapter, 2.2));
      const questId = `q_roche_daily_cap${currentChapter}`;
      const title = `Patrulha Diária — Capítulo ${currentChapter}`;
      const checklistText = subObjectives.map((s) => `• Derrote 10 ${s.monsterName} em ${s.mapName}`).join("\n");
      return {
        ok: true,
        offer: {
          questId,
          chapter: currentChapter,
          title,
          description: `Patrulha do Capítulo ${currentChapter} (${subObjectives.length} mapa(s) desbloqueado(s)):\n${checklistText}`,
          subObjectives,
          targetCount,
          rewardGold,
          rewardExp
        }
      };
    };

    socket.on("roche_daily_interact", async () => {
      if (!currentPlayer) return;
      try {
        const today = getBrtResetKey();
        const f = currentPlayer.flags || {};
        if (f.roche_daily_date === today && f.roche_daily_done) {
          return socket.emit("roche_daily_result", {
            ok: false,
            text: "Você já cumpriu sua patrulha diária para os Listras Azuis hoje. Volte após 00:00 (Horário de Brasília)."
          });
        }
        const activeRes = await db.execute({
          sql: `SELECT cq.*, gq.title, gq.description FROM character_quests cq
                JOIN game_quests gq ON gq.id = cq.quest_id
                WHERE cq.character_id = ? AND cq.status = 'active' AND cq.quest_id LIKE 'q_roche_daily_cap%' LIMIT 1`,
          args: [currentPlayer.id]
        });
        if (activeRes.rows.length > 0) {
          const aq = activeRes.rows[0];
          const subs = Array.isArray(f.roche_daily_subobjectives) ? f.roche_daily_subobjectives : [];
          const checklist = subs.map((s) => `• ${s.monsterName} (${s.mapName}): ${s.progress}/${s.target}`).join("\n");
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
            text: `Sua patrulha "${aq.title}" está em andamento (${aq.progress}/${aq.target_count}):\n${checklist || aq.description}`
          });
        }

        const built = buildRocheDailyOffer(currentPlayer);
        if (!built.ok) {
          return socket.emit("roche_daily_result", { ok: false, text: built.reason });
        }
        currentPlayer._pendingRocheOffer = built.offer;
        return socket.emit("roche_daily_result", {
          ok: true,
          offer: built.offer,
          text: `${built.offer.description}\n\nRecompensas: ${built.offer.rewardGold} Coroas + ${built.offer.rewardExp} EXP`
        });
      } catch (err) {
        console.error("[Roche] Erro:", err.message);
      }
    });

    socket.on("roche_daily_accept", async () => {
      if (!currentPlayer) return;
      return withPlayerLock(currentPlayer.id, async () => {
        const today = getBrtResetKey();
        const f = currentPlayer.flags || {};
        if (f.roche_daily_date === today && f.roche_daily_done) {
          return socket.emit("roche_daily_result", { ok: false, text: "Diária já concluída hoje. Volte após 00:00 BRT." });
        }
        const offer = currentPlayer._pendingRocheOffer || buildRocheDailyOffer(currentPlayer).offer;
        if (!offer) {
          return socket.emit("roche_daily_result", { ok: false, text: "Nenhuma oferta de patrulha disponível no momento." });
        }
        currentPlayer._pendingRocheOffer = null;

        await db.execute({
          sql: `INSERT INTO game_quests (id, category, title, level_req, min_level, max_level, description, lore, target_type, target_id, target_monster_code, target_count, required_count, reward_gold, reward_exp, reward_item_id, reward_item_count, map_id, npc_id, status)
                VALUES (?, 'roche_daily', ?, 'Nv. 1+', 1, 99, ?, 'Patrulha diária dos Listras Azuis.', 'roche_patrol', ?, '', ?, ?, ?, ?, '', 1, 'pomarbranco', 'vernonroche', 'active')
                ON CONFLICT(id) DO UPDATE SET title=excluded.title, description=excluded.description, target_count=excluded.target_count, required_count=excluded.required_count, reward_gold=excluded.reward_gold, reward_exp=excluded.reward_exp`,
          args: [offer.questId, offer.title, offer.description, `cap_${offer.chapter}`, offer.targetCount, offer.targetCount, offer.rewardGold, offer.rewardExp]
        });

        await db.execute({
          sql: `INSERT INTO character_quests (id, character_id, quest_id, status, progress, target_count, updated_at)
                VALUES (?, ?, ?, 'active', 0, ?, CURRENT_TIMESTAMP)
                ON CONFLICT(id) DO UPDATE SET status='active', progress=0, target_count=excluded.target_count, updated_at=CURRENT_TIMESTAMP`,
          args: [`cq_${currentPlayer.id}_${offer.questId}`, currentPlayer.id, offer.questId, offer.targetCount]
        });

        currentPlayer.flags = currentPlayer.flags || {};
        currentPlayer.flags.roche_daily_date = today;
        currentPlayer.flags.roche_daily_done = false;
        currentPlayer.flags.roche_daily_subobjectives = offer.subObjectives;
        currentPlayer.markDirty?.("flags");
        await db.execute({ sql: "UPDATE characters SET flags = ? WHERE id = ?", args: [JSON.stringify(currentPlayer.flags), currentPlayer.id] });

        socket.emit("self_stats", currentPlayer.toSelfStats());
        socket.emit("quest_accepted", {
          questId: offer.questId,
          targetCount: offer.targetCount,
          status: "active",
          progress: 0,
          title: offer.title,
          description: offer.description
        });
        socket.emit("roche_daily_result", {
          ok: true,
          accepted: true,
          questId: offer.questId,
          text: `Patrulha aceita: "${offer.title}"! Conclua os objetivos e volte até mim.`
        });
      });
    });

    // 2. VES: Diária de Grind Fixa (100 inimigos em qualquer mapa, 1x/dia, reset 00:00 America/Sao_Paulo)
    const computeVesDailyReward = (level) => {
      const lv = Math.max(1, Number(level || 1));
      const rewardGold = 450 + lv * 110;
      const rewardExp = Math.round(rpgMakerNextLevelExp(Math.min(149, lv)) * 0.22);
      return { rewardGold, rewardExp };
    };

    socket.on("ves_daily_interact", async () => {
      if (!currentPlayer) return;
      try {
        const today = getBrtResetKey();
        const f = currentPlayer.flags || {};
        if (f.ves_daily_date === today && f.ves_daily_done) {
          return socket.emit("ves_daily_result", {
            ok: false,
            text: "Você já completou o treino diário de 100 inimigos com a Ves hoje. Volte após 00:00 (Horário de Brasília)!"
          });
        }
        const activeRes = await db.execute({
          sql: `SELECT cq.*, gq.title FROM character_quests cq
                JOIN game_quests gq ON gq.id = cq.quest_id
                WHERE cq.character_id = ? AND cq.status = 'active' AND cq.quest_id = 'q_ves_daily_100' LIMIT 1`,
          args: [currentPlayer.id]
        });
        if (activeRes.rows.length > 0) {
          const aq = activeRes.rows[0];
          if (Number(aq.progress || 0) >= Number(aq.target_count || 100)) {
            return socket.emit("ves_daily_result", {
              ok: true,
              canTurnIn: true,
              questId: "q_ves_daily_100",
              text: `Mandou bem! Você derrotou ${aq.progress}/100 inimigos. Quer receber sua recompensa de hoje?`
            });
          }
          return socket.emit("ves_daily_result", {
            ok: false,
            text: `Continue o treino! Progresso atual: ${aq.progress}/100 inimigos derrotados em qualquer mapa.`
          });
        }

        const { rewardGold, rewardExp } = computeVesDailyReward(currentPlayer.level);
        const offer = {
          questId: "q_ves_daily_100",
          title: "Treino Diário da Ves (100 Inimigos)",
          description: "Mate 100 inimigos em qualquer mapa de combate e volte até a Ves.",
          targetCount: 100,
          rewardGold,
          rewardExp
        };
        socket.emit("ves_daily_result", {
          ok: true,
          offer,
          text: `${offer.description}\n\nRecompensas: ${rewardGold} Coroas + ${rewardExp} EXP`
        });
      } catch (err) {
        console.error("[Ves] Erro:", err.message);
      }
    });

    socket.on("ves_daily_accept", async () => {
      if (!currentPlayer) return;
      return withPlayerLock(currentPlayer.id, async () => {
        const today = getBrtResetKey();
        const f = currentPlayer.flags || {};
        if (f.ves_daily_date === today && f.ves_daily_done) {
          return socket.emit("ves_daily_result", { ok: false, text: "Diária da Ves já concluída hoje. Volte após 00:00 BRT." });
        }
        const { rewardGold, rewardExp } = computeVesDailyReward(currentPlayer.level);
        await db.execute({
          sql: "UPDATE game_quests SET reward_gold = ?, reward_exp = ? WHERE id = 'q_ves_daily_100'",
          args: [rewardGold, rewardExp]
        });
        await db.execute({
          sql: `INSERT INTO character_quests (id, character_id, quest_id, status, progress, target_count, updated_at)
                VALUES (?, ?, 'q_ves_daily_100', 'active', 0, 100, CURRENT_TIMESTAMP)
                ON CONFLICT(id) DO UPDATE SET status='active', progress=0, target_count=100, updated_at=CURRENT_TIMESTAMP`,
          args: [`cq_${currentPlayer.id}_q_ves_daily_100`, currentPlayer.id]
        });
        currentPlayer.flags = currentPlayer.flags || {};
        currentPlayer.flags.ves_daily_date = today;
        currentPlayer.flags.ves_daily_done = false;
        currentPlayer.markDirty?.("flags");
        await db.execute({ sql: "UPDATE characters SET flags = ? WHERE id = ?", args: [JSON.stringify(currentPlayer.flags), currentPlayer.id] });

        socket.emit("quest_accepted", {
          questId: "q_ves_daily_100",
          targetCount: 100,
          status: "active",
          progress: 0,
          title: "Treino Diário da Ves (100 Inimigos)",
          description: "Mate 100 inimigos em qualquer mapa de combate."
        });
        socket.emit("ves_daily_result", {
          ok: true,
          accepted: true,
          questId: "q_ves_daily_100",
          text: "Missão aceita! Derrote 100 inimigos em qualquer mapa e volte até mim."
        });
      });
    });

    // 3. GAUNTER O'DIMM: Metagame (4ª parede), 30 Enigmas Canônicos e Troca de Cartas Gwent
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
          ? "Ah, e vejo que trouxe companhia em grupo! Dividir a glória com amigos torna tão mais fácil quebrar um pacto depois, não acha?"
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
        delete f.gaunter_riddle_id;
      }
      let idx = (f.gaunter_riddle_id !== undefined && riddles[Number(f.gaunter_riddle_id)]) ? Number(f.gaunter_riddle_id) : null;
      if (idx === null) {
        let answered = Array.isArray(f.gaunter_riddle_answered) ? f.gaunter_riddle_answered : [];
        let available = riddles.map((_, i) => i).filter((i) => !answered.includes(i));
        if (available.length === 0) {
          answered = [];
          f.gaunter_riddle_answered = [];
          available = riddles.map((_, i) => i);
        }
        idx = available[Math.floor(Math.random() * available.length)];
        f.gaunter_riddle_id = idx;
        currentPlayer.flags = f;
        currentPlayer.markDirty?.("flags");
      }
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
            await PersistenceManager.addItemToInventory(currentPlayer.id, prize.id, 1, currentPlayer.maxInventorySlots || 60, { skipLock: true });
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

    // Missões Dinâmicas Aleatórias do Gaunter O'Dimm ("Me dê uma missão nova" — Modelos A, B, C)
    socket.on("gaunter_quest_status", () => {
      if (!currentPlayer) return;
      socket.emit("gaunter_quest_status_result", {
        quest: currentPlayer.flags?.gaunter_quest || null,
        offer: currentPlayer._pendingGaunterOffer || null
      });
    });

    socket.on("gaunter_request_quest", async () => {
      if (!currentPlayer) return;
      return withPlayerLock(currentPlayer.id, async () => {
        currentPlayer.flags = currentPlayer.flags || {};
        if (currentPlayer.flags.gaunter_quest) {
          return socket.emit("gaunter_quest_result", { ok: true, quest: currentPlayer.flags.gaunter_quest });
        }
        if (currentPlayer._pendingGaunterOffer) {
          return socket.emit("gaunter_quest_result", { ok: true, offer: currentPlayer._pendingGaunterOffer });
        }

        const pLvl = Math.max(1, Number(currentPlayer.level || 1));
        const eligibleCodes = getEligibleCap15BestiaryCodes(gameData);
        const cap15NormalPool = [];
        const cap15MapPool = [];
        const cap15BossPool = [];

        for (let ch = 1; ch <= 5; ch++) {
          for (const mEntry of (ROCHE_CHAPTER_MAPS[ch] || [])) {
            if (pLvl < Number(mEntry.minLvl || 1)) continue;
            const mInfo = gameEngine.mapManager.getMap(mEntry.mapId);
            if (!mInfo) continue;
            cap15MapPool.push({ mapId: mEntry.mapId, mapName: mEntry.mapName || mInfo.name, minLvl: mEntry.minLvl });
            const spawns = [...(mInfo.spawns || []), ...(mInfo.monsters || [])];
            const seen = new Set();
            for (const sp of spawns) {
              const k = String(sp.monsterId || sp.code || sp.id || "").toLowerCase();
              if (!k || seen.has(k)) continue;
              seen.add(k);
              const tpl = gameData.monsters.get(k) || Array.from(gameData.monsters.values()).find((x) => String(x.code || "").toLowerCase() === k);
              if (!tpl) continue;
              const codeLow = String(tpl.code || tpl.id).toLowerCase();
              if (!eligibleCodes.has(codeLow)) continue;
              if (tpl.is_boss) {
                cap15BossPool.push({ mapId: mEntry.mapId, mapName: mEntry.mapName || mInfo.name, id: codeLow, name: tpl.name, level: Number(tpl.level || mEntry.minLvl) });
              } else {
                cap15NormalPool.push({ mapId: mEntry.mapId, mapName: mEntry.mapName || mInfo.name, id: codeLow, name: tpl.name, level: Number(tpl.level || mEntry.minLvl) });
              }
            }
          }
        }

        if (cap15NormalPool.length === 0) {
          cap15NormalPool.push({ mapId: "encruzilhadadopomar", mapName: "Encruzilhada do Pomar", id: "lobo", name: "Lobo Selvagem", level: 2 });
        }
        if (cap15MapPool.length === 0) {
          cap15MapPool.push({ mapId: "encruzilhadadopomar", mapName: "Encruzilhada do Pomar", minLvl: 2 });
        }

        // Heróis realmente desbloqueados na conta do jogador + nível real de cada herói
        let unlockedHeroIds = new Set(["geralt", "ciri", "yennefer", "triss", "vesemir", "jaskier", "zoltan", "lambert", "eskel"]);
        const heroLevels = new Map();
        heroLevels.set(String(currentPlayer.heroId || "geralt").toLowerCase(), pLvl);
        try {
          if (currentPlayer.userId) {
            const gwentSet = await getUnlockedGwentHeroesForUser(currentPlayer.userId);
            for (const hid of gwentSet) unlockedHeroIds.add(String(hid).toLowerCase());
            const chRows = (await db.execute({ sql: "SELECT hero_id, level FROM characters WHERE user_id = ?", args: [currentPlayer.userId] })).rows || [];
            for (const r of chRows) {
              if (r?.hero_id) {
                const hidLow = String(r.hero_id).toLowerCase();
                unlockedHeroIds.add(hidLow);
                heroLevels.set(hidLow, Math.max(Number(heroLevels.get(hidLow) || 1), Number(r.level || 1)));
              }
            }
          }
        } catch {}
        const availableHeroes = Array.from(unlockedHeroIds)
          .map((hid) => ({
            id: hid,
            name: gameData.heroClasses?.get?.(hid)?.name || hid.charAt(0).toUpperCase() + hid.slice(1),
            level: Number(heroLevels.get(hid) || 1)
          }))
          .filter((h) => h.id);
        if (availableHeroes.length === 0) availableHeroes.push({ id: currentPlayer.heroId || "geralt", name: currentPlayer.heroId || "Geralt", level: pLvl });

        // Sorteia 1 dos 3 modelos (A, B, C)
        const models = cap15BossPool.length > 0 ? ["A", "B", "C"] : ["A", "B"];
        const chosenModel = models[Math.floor(Math.random() * models.length)];
        let offer = null;

        if (chosenModel === "A") {
          const target = cap15NormalPool[Math.floor(Math.random() * cap15NormalPool.length)];
          const qty = [20, 30, 50][Math.floor(Math.random() * 3)];
          const mult = qty === 50 ? 2.1 : (qty === 30 ? 1.55 : 1.25);
          const { rewardGold, rewardExp } = computeScaledQuestReward(pLvl, target.level, "normal", mult);
          offer = {
            id: `gdq_${Date.now()}`,
            model: "A",
            kind: "no_death_hunt",
            title: `Pacto Sem Morrer: ${qty}x ${target.name}`,
            description: `Derrote ${qty} ${target.name} (${target.mapName}) sem morrer nenhuma vez!`,
            mapId: target.mapId,
            mapName: target.mapName,
            monsterId: target.id,
            monsterName: target.name,
            targetCount: qty,
            progress: 0,
            completed: false,
            rewardGold,
            rewardExp,
            createdAt: Date.now()
          };
        } else if (chosenModel === "B") {
          // Garante par (mapa, herói) onde o herói sorteado possui nível suficiente para o mapa
          const validPairs = [];
          for (const mp of cap15MapPool) {
            for (const hr of availableHeroes) {
              if (hr.level >= Number(mp.minLvl || 1)) validPairs.push({ mp, hr });
            }
          }
          const pickedPair = validPairs.length > 0
            ? validPairs[Math.floor(Math.random() * validPairs.length)]
            : { mp: cap15MapPool[0], hr: { id: String(currentPlayer.heroId || "geralt").toLowerCase(), name: currentPlayer.heroId || "Geralt", level: pLvl } };
          const mPicked = pickedPair.mp;
          const hPicked = pickedPair.hr;
          const qty = [10, 20, 30][Math.floor(Math.random() * 3)];
          const mult = qty === 30 ? 1.65 : (qty === 20 ? 1.35 : 1.1);
          const { rewardGold, rewardExp } = computeScaledQuestReward(hPicked.level, mPicked.minLvl, "normal", mult);
          offer = {
            id: `gdq_${Date.now()}`,
            model: "B",
            kind: "hero_trial",
            title: `Prova de Identidade: ${hPicked.name}`,
            description: `Derrote ${qty} inimigos em ${mPicked.mapName} usando ${hPicked.name}!`,
            mapId: mPicked.mapId,
            mapName: mPicked.mapName,
            requiredHeroId: hPicked.id,
            requiredHeroName: hPicked.name,
            targetCount: qty,
            progress: 0,
            completed: false,
            rewardGold,
            rewardExp,
            createdAt: Date.now()
          };
        } else {
          const bPicked = cap15BossPool[Math.floor(Math.random() * cap15BossPool.length)];
          const { rewardGold, rewardExp } = computeScaledQuestReward(pLvl, bPicked.level, "boss", 2.2);
          offer = {
            id: `gdq_${Date.now()}`,
            model: "C",
            kind: "boss_challenge",
            title: `Desafio ao Chefe: ${bPicked.name}`,
            description: `Derrote o Chefe ${bPicked.name} de ${bPicked.mapName} 10 vezes!`,
            mapId: bPicked.mapId,
            mapName: bPicked.mapName,
            bossId: bPicked.id,
            bossName: bPicked.name,
            targetCount: 10,
            progress: 0,
            completed: false,
            rewardGold,
            rewardExp,
            createdAt: Date.now()
          };
        }

        currentPlayer._pendingGaunterOffer = offer;
        socket.emit("gaunter_quest_result", { ok: true, offer });
      });
    });

    socket.on("gaunter_accept_quest", async () => {
      if (!currentPlayer) return;
      return withPlayerLock(currentPlayer.id, async () => {
        if (currentPlayer.flags?.gaunter_quest) {
          return socket.emit("gaunter_quest_result", { ok: true, quest: currentPlayer.flags.gaunter_quest });
        }
        const offer = currentPlayer._pendingGaunterOffer;
        if (!offer) {
          return socket.emit("gaunter_quest_result", { ok: false, error: "Nenhuma oferta pendente do Gaunter." });
        }
        currentPlayer._pendingGaunterOffer = null;
        currentPlayer.flags = currentPlayer.flags || {};
        currentPlayer.flags.gaunter_quest = offer;
        gameEngine.persistGaunterQuest(currentPlayer);
        socket.emit("gaunter_quest_result", { ok: true, quest: offer });
        socket.emit("system_event", { category: "quest", text: `Pacto de O'Dimm aceito: ${offer.title}!` });
      });
    });

    socket.on("gaunter_decline_quest", () => {
      if (!currentPlayer) return;
      currentPlayer._pendingGaunterOffer = null;
      socket.emit("gaunter_quest_result", { ok: true, quest: null, offer: null });
    });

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
          const tx = await db.transaction("write");
          try {
            const res = invItem.quantity > 1
              ? await tx.execute({ sql: "UPDATE inventory SET quantity = quantity - 1 WHERE id = ? AND quantity >= 1", args: [invItem.id] })
              : await tx.execute({ sql: "DELETE FROM inventory WHERE id = ? AND quantity >= 1", args: [invItem.id] });
            if (Number(res.rowsAffected || 0) !== 1) {
              await tx.rollback();
              return socket.emit("gaunter_quest_result", { ok: false, quest: gq });
            }
            await tx.commit();
          } catch (e) {
            await tx.rollback().catch(() => {});
            throw e;
          }
        } else if (!gq.completed && Number(gq.progress || 0) < Number(gq.targetCount || 1)) {
          socket.emit("system_event", { category: "system", text: `Pacto ainda incompleto (${gq.progress}/${gq.targetCount}).` });
          return socket.emit("gaunter_quest_result", { ok: false, quest: gq });
        }

        const rewardGold = Number(gq.rewardGold || 150);
        const maxSafeGaunterExp = Math.max(100, Math.round(rpgMakerNextLevelExp(Math.min(149, Number(currentPlayer.level || 1))) * 0.50));
        const rewardExp = Math.min(maxSafeGaunterExp, Math.max(0, Number(gq.rewardExp || 120)));
        if (rewardGold > 0) {
          await PersistenceManager.earnGold(currentPlayer, rewardGold, "gaunter_turn_in", { skipLock: true });
        }
        if (rewardExp > 0) currentPlayer.addExp(rewardExp);
        delete currentPlayer.flags.gaunter_quest;

        // 15% de chance de artefato raro / pacto do Gaunter
        let bonusText = "";
        if (Math.random() < 0.15) {
          const gaunterPool = Array.from(gameData.items.values()).filter((it) => {
            const id = String(it.id || "");
            return id.startsWith("item_do_gaunter_") || id === "item_fragmento_elfico";
          });
          if (gaunterPool.length > 0) {
            const picked = gaunterPool[Math.floor(Math.random() * gaunterPool.length)];
            await PersistenceManager.addItemToInventory(currentPlayer.id, picked.id, 1, currentPlayer.maxInventorySlots || 60, { skipLock: true });
            bonusText = ` + ${picked.icon || "⏳"} 1x ${picked.name}`;
          }
        }

        await db.execute({
          sql: "UPDATE characters SET experience = ?, level = ?, max_hp = ?, max_energy = ?, flags = ? WHERE id = ?",
          args: [currentPlayer.exp || 0, currentPlayer.level || 1, currentPlayer.maxHp, currentPlayer.maxEnergy, JSON.stringify(currentPlayer.flags), currentPlayer.id]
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

    socket.on("gaunter_cards_list", () => {
      if (!currentPlayer) return;
      const cards = (currentPlayer.inventory || []).filter((it) => {
        const nm = String(it.name || "");
        return (nm.startsWith("Carta de Gwent_") || nm.startsWith("Carta de Gwent")) && Number(it.quantity || 0) >= 50;
      });
      socket.emit("gaunter_cards_data", { cards });
    });

    safeOn("gaunter_cards_trade", async ({ inventoryId } = {}) => {
      if (!currentPlayer || !inventoryId) return;
      const CARD_TO_HERO = {
        gwent_cerys: "cerys", gwent_dettlaff: "dettlaff", gwent_filippa: "filippa", gwent_philippa: "filippa",
        gwent_fringilla: "fringilla", gwent_hjalmar: "hjalmar", gwent_letho: "letho",
        gwent_morkvarg: "morkvarg", gwent_olgierd: "olgierd", gwent_von_everec: "olgierd", gwent_priscilla: "priscilla",
        gwent_regis: "regis", gwent_shani: "shani", gwent_dijkstra: "dijkstra",
        gwent_syanna: "syanna", gwent_vlodimir: "vlodimir"
      };
      return withPlayerLock(currentPlayer.id, async () => {
        const row = (currentPlayer.inventory || []).find((i) => i.id === inventoryId);
        if (!row || Number(row.quantity || 0) < 50) {
          return socket.emit("gaunter_cards_trade_result", { ok: false, text: "São necessárias pelo menos 50 cartas para selar este pacto." });
        }
        const itemKey = String(row.item_id || "").toLowerCase();
        const heroId = CARD_TO_HERO[itemKey] || null;
        if (!heroId) {
          return socket.emit("gaunter_cards_trade_result", { ok: false, text: "Esta carta não corresponde a nenhum herói desbloqueável." });
        }

        const cRes = Number(row.quantity) > 50
          ? await db.execute({ sql: "UPDATE inventory SET quantity = quantity - 50 WHERE id = ? AND character_id = ? AND quantity >= 50", args: [row.id, currentPlayer.id] })
          : await db.execute({ sql: "DELETE FROM inventory WHERE id = ? AND character_id = ? AND quantity >= 50", args: [row.id, currentPlayer.id] });
        if (Number(cRes.rowsAffected || 0) !== 1) {
          return socket.emit("gaunter_cards_trade_result", { ok: false, text: "Cartas insuficientes." });
        }
        currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);

        currentPlayer.flags = currentPlayer.flags || {};
        currentPlayer.flags.unlocked_gwent_heroes = currentPlayer.flags.unlocked_gwent_heroes || [];
        if (!currentPlayer.flags.unlocked_gwent_heroes.includes(heroId)) {
          currentPlayer.flags.unlocked_gwent_heroes.push(heroId);
        }
        await db.execute({ sql: "UPDATE characters SET flags = ? WHERE id = ?", args: [JSON.stringify(currentPlayer.flags), currentPlayer.id] });
        socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
        socket.emit("gaunter_cards_trade_result", { ok: true, text: `🃏 Pacto selado! Tomei 50 cartas e o herói "${heroId}" agora responde ao seu chamado!` });
      });
    });

    // 3.5. REI PESCADOR: Troca de Pérolas Negras por Cartas Aleatórias de Gwent (1:1)
    socket.on("rei_pescador_trade_pearls", async (payload = {}) => {
      if (!currentPlayer || currentPlayer.isDead) return;
      if (!enforceLimit("rei_pescador_trade_pearls", 6, 20, 10000)) return;
      const qty = Math.max(1, Math.min(999, Math.floor(Number(payload?.quantity) || 0)));
      if (!Number.isFinite(qty) || qty <= 0) {
        return socket.emit("rei_pescador_trade_result", { ok: false, message: "Quantidade inválida para troca." });
      }

      await runPlayerLock(currentPlayer.id, async () => {
        const invRows = await db.execute({
          sql: "SELECT id, quantity FROM inventory WHERE character_id = ? AND item_id = 'perola_negra' ORDER BY quantity ASC",
          args: [currentPlayer.id]
        });
        const totalPearls = (invRows.rows || []).reduce((acc, r) => acc + Number(r.quantity || 0), 0);
        if (totalPearls < qty) {
          return socket.emit("rei_pescador_trade_result", {
            ok: false,
            message: `Você possui apenas ${totalPearls} Pérola(s) Negra(s) no inventário.`
          });
        }

        const gwentPool = Array.from(gameData.items?.values() || []).filter((it) => {
          const id = String(it?.id || "").toLowerCase();
          const t = String(it?.type || "").toLowerCase();
          const nm = String(it?.name || "");
          return (id.startsWith("gwent_") || t === "gwent_card" || nm.startsWith("Carta de Gwent"))
            && String(it?.status || "active") !== "unimplemented";
        });
        if (gwentPool.length === 0) {
          return socket.emit("rei_pescador_trade_result", {
            ok: false,
            message: "Nenhuma carta de Gwent disponível no catálogo."
          });
        }

        // Consome qty de perola_negra
        let remaining = qty;
        for (const row of invRows.rows || []) {
          if (remaining <= 0) break;
          const rowQty = Number(row.quantity || 0);
          if (rowQty <= remaining) {
            await db.execute({ sql: "DELETE FROM inventory WHERE id = ? AND character_id = ?", args: [row.id, currentPlayer.id] });
            remaining -= rowQty;
          } else {
            await db.execute({ sql: "UPDATE inventory SET quantity = quantity - ? WHERE id = ? AND character_id = ?", args: [remaining, row.id, currentPlayer.id] });
            remaining = 0;
          }
        }

        // Sorteia 1 carta aleatória de Gwent para cada Pérola Negra entregue
        const receivedMap = new Map();
        for (let i = 0; i < qty; i++) {
          const picked = gwentPool[Math.floor(Math.random() * gwentPool.length)];
          const cur = receivedMap.get(picked.id) || {
            id: picked.id,
            name: picked.name,
            icon: picked.icon_url || picked.icon || "/assets/icons/witcher3/icon_tw3_carta_010.png",
            rarity: picked.rarity || "rare",
            quantity: 0
          };
          cur.quantity += 1;
          receivedMap.set(picked.id, cur);
        }

        const cardsReceived = Array.from(receivedMap.values());
        for (const card of cardsReceived) {
          await PersistenceManager.addItemToInventory(currentPlayer.id, card.id, card.quantity);
        }

        currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
        socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
        socket.emit("rei_pescador_trade_result", {
          ok: true,
          pearlsSpent: qty,
          cardsReceived
        });
      });
    });

    socket.on("tutorial_substep", async ({ step } = {}) => {
      if (!currentPlayer || !step) return;
      await gameEngine.markTutorial6Substep?.(currentPlayer, socket, String(step));
    });

    // 4. BARÃO SANGUINÁRIO: World Boss Kaer Morhen
    safeOn("barao_world_boss_check", async () => {
      if (!currentPlayer) return;
      gameEngine.markTutorial6Substep?.(currentPlayer, socket, "barao_wb").catch(() => {});
      try {
        const activeWb = gameEngine.activeWorldBoss && Date.now() < gameEngine.activeWorldBoss.expiresAt
          ? gameEngine.activeWorldBoss
          : null;
        const liveMon = activeWb
          ? (gameEngine.monsters.get(activeWb.instanceId) || Array.from(gameEngine.monsters.values()).find((m) => m && m.state !== "DEAD" && m.isWorldBoss))
          : null;
        if (!activeWb || !liveMon || liveMon.state === "DEAD") {
          return socket.emit("barao_world_boss_result", {
            ok: false,
            text: "Nenhum World Boss ativo no momento! Horários oficiais (Brasília — 10:00, 14:00, 18:00 e 22:00): Seg/Qui: Volet Meir | Qua/Sex: Caseiro | Ter/Sáb/Dom: Ruehin."
          });
        }
        const remMin = Math.max(1, Math.ceil((activeWb.expiresAt - Date.now()) / 60000));
        const today = getBrtResetKey();
        const qId = "q_barao_world_boss";
        await db.execute({
          sql: `INSERT INTO game_quests (id, category, title, level_req, min_level, max_level, description, lore, target_type, target_id, target_monster_code, target_count, reward_gold, reward_exp, reward_item_id, reward_item_count, map_id, npc_id, status)
                VALUES (?, 'cacadas', 'Cerco ao World Boss', 'Nv. 1+', 1, 99, 'Enfrente o World Boss em Kaer Morhen e retorne ao Barão Sanguinário.', 'Um terror ancestral surgiu em Kaer Morhen.', 'kill_monster', ?, ?, 1, 5000, 10000, '', 1, 'kaermorhen', 'baraosangrento', 'active')
                ON CONFLICT(id) DO UPDATE SET target_id = excluded.target_id, target_monster_code = excluded.target_monster_code`,
          args: [qId, activeWb.monsterId, activeWb.monsterId]
        });
        await db.execute({
          sql: "INSERT OR IGNORE INTO character_quests (id, character_id, quest_id, status, progress, target_count, updated_at) VALUES (?, ?, ?, 'active', 0, 1, CURRENT_TIMESTAMP)",
          args: [`cq_${currentPlayer.id}_${qId}_${today}`, currentPlayer.id, qId]
        });
        socket.emit("quest_accepted", { questId: qId, targetCount: 1, status: "active", progress: 0, title: "Cerco ao World Boss", description: `Enfrente ${activeWb.bossName} em Kaer Morhen (${remMin} min restantes).` });
        socket.emit("barao_world_boss_result", {
          ok: true,
          text: `👑 ${activeWb.bossName} está ativo em Kaer Morhen (${remMin} min restantes)! Registrei sua caçada — use o botão de teleporte ou fale com Avallac'h para entrar na arena!`
        });
      } catch (err) {
        console.error("[Barao WB] Erro:", err.message);
      }
    });

    // 5. ARMINHO: Cura 100% PV + Coleta nos 10 Mapas Desbloqueados
    socket.on("arminho_heal", () => {
      if (!currentPlayer || currentPlayer.isDead || currentPlayer.hp <= 0) return;
      if (currentPlayer.arenaRoomId || currentPlayer._inBaraoDuel || getCombatLockRemainingSec(currentPlayer) > 0) {
        return socket.emit("arminho_heal_result", { ok: false, text: "Não é possível receber a bênção de Arminho durante combate, duelo ou Arena." });
      }
      const nowAr = Date.now();
      if (currentPlayer._lastArminhoHealAt && (nowAr - currentPlayer._lastArminhoHealAt) < 180000) {
        const remS = Math.ceil((180000 - (nowAr - currentPlayer._lastArminhoHealAt)) / 1000);
        return socket.emit("arminho_heal_result", { ok: false, text: `Aguarde ${remS}s antes de pedir outra cura a Arminho.` });
      }
      if (currentPlayer.canHeal && !currentPlayer.canHeal(false)) {
        return socket.emit("arminho_heal_result", { ok: false, text: "Que estranho... minha magia de cura recua diante de uma maldição sobre você. Nenhuma cura pode tocá-lo agora!" });
      }
      const healRes = currentPlayer.heal(currentPlayer.maxHp);
      if (healRes?.blocked) {
        return socket.emit("arminho_heal_result", { ok: false, text: "Que estranho... minha magia de cura recua diante de uma maldição sobre você." });
      }
      currentPlayer._lastArminhoHealAt = nowAr;
      currentPlayer.energy = currentPlayer.maxEnergy;
      socket.emit("self_stats", currentPlayer.toSelfStats());
      socket.emit("arminho_heal_result", { ok: true, text: "Que a brisa de Skellige feche suas feridas, bruxo. Sua vitalidade e energia estão restauradas!" });
    });

    // NPCs de Apoio (Sarah, Johnny, Dama do Lago, Trololo): Canalização obrigatória de 10 segundos parado
    safeOn("npc_support_heal", ({ npcId } = {}) => {
      if (!currentPlayer || currentPlayer.isDead || currentPlayer.hp <= 0) return;
      if (currentPlayer.arenaRoomId || currentPlayer._inBaraoDuel || getCombatLockRemainingSec(currentPlayer) > 0) {
        return socket.emit("npc_support_heal_result", { ok: false, text: "Não é possível receber cura de apoio durante combate, duelo ou Arena." });
      }
      if (currentPlayer._supportHealChannel) {
        return socket.emit("npc_support_heal_result", { ok: false, text: "Você já está recebendo uma cura! Permaneça parado." });
      }
      const nowH = Date.now();
      if (currentPlayer._lastNpcSupportHealAt && (nowH - currentPlayer._lastNpcSupportHealAt) < 15000) {
        const remS = Math.ceil((15000 - (nowH - currentPlayer._lastNpcSupportHealAt)) / 1000);
        return socket.emit("npc_support_heal_result", { ok: false, text: `Aguarde ${remS}s antes de pedir cura novamente.` });
      }
      if ((currentPlayer._gaunterNoHealUntil && nowH < currentPlayer._gaunterNoHealUntil) || currentPlayer.getEquippedPassives?.().blocksHealItems) {
        return socket.emit("npc_support_heal_result", { ok: false, text: "Uma maldição impede qualquer cura de fechar suas feridas agora!" });
      }
      const id = String(npcId || "").toLowerCase();
      const mapObj = gameEngine.mapManager?.getMap?.(currentPlayer.mapId);
      const mapSpawns = [...(mapObj?.npcs || []), ...(mapObj?.data?.spawns || [])];
      const npcMatch = mapSpawns.find((n) => String(n?.npcId || n?.id || "").toLowerCase() === id);
      if (npcMatch) {
        const nx = Number(npcMatch.x) > 120 ? Number(npcMatch.x) : Number(npcMatch.tileX ?? npcMatch.x ?? 0) * 32 + 16;
        const ny = Number(npcMatch.y) > 120 ? Number(npcMatch.y) : Number(npcMatch.tileY ?? npcMatch.y ?? 0) * 32 + 16;
        if (Math.hypot(currentPlayer.x - nx, currentPlayer.y - ny) > 220) {
          return socket.emit("npc_support_heal_result", { ok: false, text: "Aproxime-se do curandeiro para iniciar a cura." });
        }
      }
      const lines = {
        sarah: "Prontinho! Fiz uma mágica de púero bem quentinha! Você tá novinho em folha, hehehe!",
        johnny: "Tomei emprestado um pouco de brilho do sol do pântano pra você! Agora tá 100% inteiro, amigo!",
        damadolago: "Que as águas cristalinas lavem suas chagas e restaurem tua força vital, bruxo.",
        trololo: "Trololo passa erva boa de Redânia! Hoomano forte de novo! Agora não morre perto dos barcos!"
      };
      currentPlayer._supportHealChannel = {
        npcId: id,
        startX: currentPlayer.x,
        startY: currentPlayer.y,
        mapId: currentPlayer.mapId,
        startedAt: nowH,
        endsAt: nowH + 10000,
        successText: lines[id] || "Cura concluída! Vitalidade restaurada."
      };
      socket.emit("npc_support_heal_started", { npcId: id, durationMs: 10000 });
    });

    safeOn("npc_teleport_pomar", async () => {
      if (!currentPlayer) return;
      if (currentPlayer._inBaraoDuel) {
        return socket.emit("fast_travel_error", "Não é possível usar este teleporte durante duelo.");
      }
      if (currentPlayer.mapId === "drakkar" || currentPlayer.arenaRoomId) {
        gameEngine.arenaManager?.leaveRoom?.(currentPlayer);
        gameEngine.drakkarLobby?.leaveRoom?.(currentPlayer);
        currentPlayer.isDead = false;
        currentPlayer.hp = currentPlayer.maxHp;
        currentPlayer.energy = currentPlayer.maxEnergy;
        currentPlayer.inCombat = false;
        await doFastTravel("pomarbranco", { bypassCombatCheck: true, bypassUnlockCheck: true });
        return;
      }
      if (currentPlayer.isDead || currentPlayer.hp <= 0) return;
      await doFastTravel("pomarbranco");
    });

    safeOn("drakkar_exit_to_pomar", async () => {
      if (!currentPlayer) return;
      if (currentPlayer.mapId !== "drakkar" && !currentPlayer.arenaRoomId) return;
      gameEngine.arenaManager?.leaveRoom?.(currentPlayer);
      gameEngine.drakkarLobby?.leaveRoom?.(currentPlayer);
      currentPlayer.isDead = false;
      currentPlayer.hp = currentPlayer.maxHp;
      currentPlayer.energy = currentPlayer.maxEnergy;
      currentPlayer.inCombat = false;
      await doFastTravel("pomarbranco", { bypassCombatCheck: true, bypassUnlockCheck: true });
    });

    socket.on("arminho_collect_list", async () => {
      if (!currentPlayer) return;
      const [rs, cqRs] = await Promise.all([
        db.execute("SELECT id, title, description, map_id, target_item_id, target_count, reward_gold, reward_exp, reward_item_id, reward_item_count, prerequisite_quest_id FROM game_quests WHERE id LIKE 'q_arminho_%' ORDER BY id ASC"),
        db.execute({ sql: "SELECT quest_id, status, progress, target_count FROM character_quests WHERE character_id = ? AND quest_id LIKE 'q_arminho_%'", args: [currentPlayer.id] })
      ]);
      const cqMap = new Map((cqRs.rows || []).map((r) => [r.quest_id, r]));
      const doneSet = new Set((cqRs.rows || []).filter((r) => r.status === "completed").map((r) => r.quest_id));
      const available = (rs.rows || []).filter((q) => {
        const cq = cqMap.get(q.id);
        if (cq?.status === "completed") return false;
        if (cq?.status === "active") return true;
        return !q.prerequisite_quest_id || doneSet.has(q.prerequisite_quest_id);
      });
      socket.emit("arminho_collect_data", { quests: available });
    });

    // 6. CRACH AN CRAITE: Treino Offline (2, 4, 8, 12h) + Resgatar + Drakkar 3v3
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

    safeOn("crach_train_start", async ({ heroId, hours } = {}) => {
      if (!currentPlayer || !heroId) return;
      const hKey = String(hours || "2");
      const rates = gameData.getSetting("crach_training_rates_json", {
        "2": { gold: 100, exp: 350 },
        "4": { gold: 200, exp: 800 },
        "8": { gold: 400, exp: 1800 },
        "12": { gold: 600, exp: 3000 }
      });
      if (!Object.hasOwn(rates, hKey)) {
        return socket.emit("crach_train_result", { ok: false, text: "Duração de treino inválida (escolha 2, 4, 8 ou 12 horas)." });
      }
      const cfg = rates[hKey];
      if (currentPlayer.flags?.crach_training) {
        return socket.emit("crach_train_result", { ok: false, text: "Já tens um guerreiro suando no pátio comigo! Resgate-o antes de enviar outro." });
      }
      if (heroId === currentPlayer.heroId) {
        return socket.emit("crach_train_result", { ok: false, text: "Não dá para treinar o corpo que estás usando agora, rapaz! Troque de herói primeiro." });
      }
      const ownRes = await db.execute({
        sql: "SELECT id FROM characters WHERE user_id = ? AND hero_id = ? LIMIT 1",
        args: [currentPlayer.userId, heroId]
      });
      if (ownRes.rows.length === 0) {
        return socket.emit("crach_train_result", { ok: false, text: "Herói não encontrado na sua conta." });
      }
      const normHero = String(heroId).toLowerCase();
      if (!currentPlayer.isAdmin && LOCKED_GWENT_HEROES.has(normHero)) {
        const unlocked = await getUnlockedGwentHeroesForUser(currentPlayer.userId);
        if (!unlocked.has(normHero)) {
          return socket.emit("crach_train_result", { ok: false, text: "Este herói ainda está bloqueado." });
        }
      }
      return withPlayerLock(currentPlayer.id, async () => {
        const cost = Number(cfg.gold || 100);
        const spendRes = await PersistenceManager.spendGold(currentPlayer, cost, "crach_train", { skipLock: true });
        if (!spendRes.ok) {
          return socket.emit("crach_train_result", { ok: false, text: `Faltam coroas no seu bolso! Preciso de ${cost} Coroas para pagar instrutores e hidromel.` });
        }
        const endsAt = Date.now() + Number(hKey) * 3600 * 1000;
        currentPlayer.flags = currentPlayer.flags || {};
        currentPlayer.flags.crach_training = { heroId, hours: Number(hKey), exp: Number(cfg.exp || 300), endsAt };
        try {
          await db.execute({
            sql: "UPDATE characters SET flags = ? WHERE id = ?",
            args: [JSON.stringify(currentPlayer.flags), currentPlayer.id]
          });
        } catch (err) {
          delete currentPlayer.flags.crach_training;
          await PersistenceManager.earnGold(currentPlayer, cost, "crach_train_refund", { skipLock: true });
          return socket.emit("crach_train_result", { ok: false, text: "Erro ao iniciar treinamento." });
        }
        socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
        socket.emit("self_stats", currentPlayer.toSelfStats());
        await gameEngine.advanceTutorialQuest?.(currentPlayer, socket, "q_tut_5", 1);
        socket.emit("crach_train_result", { ok: true, text: `Feito! ${heroId} já está treinando duro por ${hKey} horas. Volte para resgatá-lo quando terminar!` });
      });
    });

    safeOn("crach_train_claim", async () => {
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
      const heroRowRes = await db.execute({
        sql: "SELECT id, level, experience FROM characters WHERE user_id = ? AND hero_id = ? LIMIT 1",
        args: [currentPlayer.userId, tr.heroId]
      });
      if (heroRowRes.rows.length > 0) {
        const hRow = heroRowRes.rows[0];
        let newLvl = Math.max(1, Number(hRow.level || 1));
        let newExp = Math.max(0, Number(hRow.experience || 0)) + expGain;
        const heroDef = gameData.heroes?.get(tr.heroId) || {};
        const expParams = typeof heroDef.exp_curve === "string" ? (() => { try { return JSON.parse(heroDef.exp_curve); } catch { return {}; } })() : (heroDef.exp_curve || {});
        while (newLvl < 99) {
          const req = rpgMakerNextLevelExp(newLvl, expParams);
          if (newExp >= req) {
            newExp -= req;
            newLvl += 1;
          } else {
            break;
          }
        }
        await db.execute({
          sql: "UPDATE characters SET level = ?, experience = ? WHERE id = ?",
          args: [newLvl, newExp, hRow.id]
        });
      }
      delete currentPlayer.flags.crach_training;
      await db.execute({
        sql: "UPDATE characters SET flags = ? WHERE id = ?",
        args: [JSON.stringify(currentPlayer.flags), currentPlayer.id]
      });
      socket.emit("crach_claim_result", { ok: true, text: `Haha! ${tr.heroId} voltou mais forte que um urso de Ard Skellig e ganhou +${expGain} EXP!` });
    });

    socket.on("crach_drakkar_enter", async () => {
      if (!currentPlayer) return;
      const existing = gameEngine.drakkarLobby?.findPlayerRoom?.(currentPlayer.id);
      socket.emit("drakkar_lobby_state", {
        rooms: gameEngine.drakkarLobby?.listRooms?.() || [],
        room: existing ? gameEngine.drakkarLobby._serializeRoom(existing) : null
      });
    });

    socket.on("drakkar_lobby_list", () => {
      if (!currentPlayer) return;
      const existing = gameEngine.drakkarLobby?.findPlayerRoom?.(currentPlayer.id);
      socket.emit("drakkar_lobby_state", {
        rooms: gameEngine.drakkarLobby?.listRooms?.() || [],
        room: existing ? gameEngine.drakkarLobby._serializeRoom(existing) : null
      });
    });

    safeOn("drakkar_lobby_create", async ({ withParty = false } = {}) => {
      if (!currentPlayer) return;
      const res = gameEngine.drakkarLobby.createRoom(currentPlayer, { withParty: Boolean(withParty) });
      socket.emit("drakkar_lobby_action_result", res);
    });

    safeOn("drakkar_lobby_join", async ({ roomId, withParty = false, preferredTeam = null } = {}) => {
      if (!currentPlayer || !roomId) return;
      const res = gameEngine.drakkarLobby.joinRoom(currentPlayer, roomId, {
        withParty: Boolean(withParty),
        preferredTeam: preferredTeam === "A" || preferredTeam === "B" ? preferredTeam : null
      });
      socket.emit("drakkar_lobby_action_result", res);
    });

    safeOn("drakkar_lobby_leave", async () => {
      if (!currentPlayer) return;
      gameEngine.drakkarLobby.leaveRoom(currentPlayer);
    });

    safeOn("drakkar_lobby_toggle_ready", async () => {
      if (!currentPlayer) return;
      const res = gameEngine.drakkarLobby.toggleReady(currentPlayer);
      if (!res.ok) socket.emit("drakkar_lobby_action_result", res);
    });

    safeOn("drakkar_lobby_switch_team", async () => {
      if (!currentPlayer) return;
      const res = gameEngine.drakkarLobby.switchTeam(currentPlayer);
      if (!res.ok) socket.emit("drakkar_lobby_action_result", res);
    });

    safeOn("drakkar_lobby_chat", async ({ text } = {}) => {
      if (!currentPlayer) return;
      gameEngine.drakkarLobby.sendChat(currentPlayer, text);
    });

    safeOn("drakkar_lobby_admin_test", async () => {
      if (!currentPlayer) return;
      const res = gameEngine.drakkarLobby.startAdminTest(currentPlayer);
      if (!res.ok) socket.emit("drakkar_lobby_action_result", res);
    });

    // Arena 3v3 Drakkar: Listar salas, escolher carta do Deck Builder, atacar bot IA e sair da sala
    socket.on("arena_list_rooms", () => {
      socket.emit("arena_rooms_data", { rooms: gameEngine.arenaManager?.listOpenRooms() || [] });
    });

    socket.on("arena_choose_card", ({ cardId } = {}) => {
      if (!currentPlayer || !cardId) return;
      const res = gameEngine.arenaManager?.chooseDeckCard(currentPlayer, cardId);
      socket.emit("arena_choose_card_result", res || { ok: false });
    });

    safeOn("arena_attack_bot", ({ botId } = {}) => {
      if (!currentPlayer || !currentPlayer.arenaRoomId || !botId || currentPlayer.isDead) return;
      if (!enforceLimit("arena_attack_bot", 6, 15, 3000)) return;
      const room = gameEngine.arenaManager?.getRoom(currentPlayer.arenaRoomId);
      if (!room || room.status !== "active") return;
      const bot = room.bots?.find((b) => b.id === botId && !b.isDead);
      if (!bot) return;
      if (Math.hypot(bot.x - currentPlayer.x, bot.y - currentPlayer.y) > 240) return;
      const now = Date.now();
      const cdMs = Math.max(400, (currentPlayer.attackSpeedMs || 800) * 0.8);
      if (currentPlayer._lastArenaBotAtkAt && (now - currentPlayer._lastArenaBotAtkAt) < cdMs) return;
      currentPlayer._lastArenaBotAtkAt = now;

      const dmg = Math.max(15, Math.round(currentPlayer.attack * 1.15));
      const res = gameEngine.arenaManager?.damageBot(currentPlayer.arenaRoomId, botId, dmg, currentPlayer);
      if (res && !res.friendly && currentPlayer._arenaMods?.lifestealPct > 0) {
        currentPlayer.heal(Math.round(res.damageTaken * (currentPlayer._arenaMods.lifestealPct / 100)));
        socket.emit("self_stats", currentPlayer.toSelfStats());
      }
    });

    safeOn("arena_leave", async () => {
      if (!currentPlayer) return;
      const wasInArena = Boolean(currentPlayer.arenaRoomId);
      gameEngine.arenaManager?.leaveRoom(currentPlayer);
      if (wasInArena) {
        currentPlayer.hp = currentPlayer.maxHp;
      }
      socket.emit("arena_left", { ok: true });
      socket.emit("self_stats", currentPlayer.toSelfStats());
      if (currentPlayer.mapId === "drakkar") {
        await doFastTravel("pomarbranco", { bypassCombatCheck: true });
      }
    });

    safeOn("start_fishing", async (payload = {}) => {
      if (!currentPlayer) return;
      await gameEngine.gatheringSystem?.startFishing(currentPlayer, socket, payload);
    });

    safeOn("start_mining", async (payload = {}) => {
      if (!currentPlayer) return;
      await gameEngine.gatheringSystem?.startMining(currentPlayer, socket, payload);
    });

    // 7. HATTORI (MESTRE FERREIRO EM POMAR BRANCO): Vender, Reparar, Desmontar e Melhorar (+1 a +10)
    const HATTORI_FORGE_MATS = [
      "mat_eter", "mat_vermillion", "mat_vitriol", "mat_rubedo",
      "mat_prata_meteorica", "mat_lingote_aco_negro", "mat_lingote_meteorito"
    ];
    const HATTORI_UPGRADE_TIERS = [
      null,
      { gold: 180 }, { gold: 300 }, { gold: 480 }, { gold: 720 }, { gold: 1050 },
      { gold: 1450 }, { gold: 1950 }, { gold: 2600 }, { gold: 3500 }, { gold: 4800 }
    ];
    const isHattoriWeapon = (it) => {
      const sl = String(it?.equip_slot || "").toLowerCase();
      const t = String(it?.type || "").toLowerCase();
      return ["weapon", "armor", "boots", "accessory"].includes(t)
        || ["weapon", "weapon_any", "mainhand", "offhand", "ranged", "arma_primaria", "arma_secundaria", "arma_alcance", "armor", "vestimenta", "boots", "botas", "acessorio_1", "acessorio_2", "accessory"].includes(sl)
        || sl.includes("weapon") || sl.includes("arma") || sl.includes("sword") || sl.includes("espada");
    };
    const HATTORI_MAT_LABELS = {
      mat_eter: "Éter (+5% sucesso)",
      mat_vermillion: "Vermillion (+2% sucesso)",
      mat_vitriol: "Vitriol",
      mat_rubedo: "Rubedo",
      mat_prata_meteorica: "Prata Meteórica",
      mat_lingote_aco_negro: "Lingote de Aço Negro",
      mat_lingote_meteorito: "Lingote de Meteorito"
    };
    const getForgeMatName = (matId) => {
      const tplName = gameData.items.get(matId)?.name;
      if (tplName && !String(tplName).startsWith("mat_")) return tplName;
      return HATTORI_MAT_LABELS[matId] || String(matId || "Material").replace(/^mat_/, "").replace(/_/g, " ");
    };
    const HATTORI_RARITY_MATS = {
      common: { matQty: 1, goldMult: 1.0 },
      uncommon: { matQty: 2, goldMult: 1.25 },
      rare: { matQty: 3, goldMult: 1.5 },
      epic: { matQty: 5, goldMult: 1.85 },
      legendary: { matQty: 8, goldMult: 2.25 }
    };
    const FORGE_MAT_CHANCE = {
      mat_vitriol: 40,
      mat_rubedo: 35,
      mat_prata_meteorica: 40,
      mat_lingote_aco_negro: 25,
      mat_lingote_meteorito: 40,
      mat_eter: 5,
      mat_vermillion: 2
    };
    const getEquipForgeCategory = (item) => {
      const sl = String(item?.equip_slot || "").toLowerCase();
      const t = String(item?.type || "").toLowerCase();
      if (t === "boots" || sl === "botas" || sl === "boots") return "boots";
      if (t === "accessory" || sl.includes("acessorio") || sl.includes("amulet")) return "accessory";
      if (t === "armor" || sl === "vestimenta" || sl === "armor") return "armor";
      return "weapon";
    };
    const isMatCompatibleForCategory = (matId, cat) => {
      if (matId === "mat_eter" || matId === "mat_vermillion") return true;
      if (cat === "boots") return matId === "mat_vitriol";
      if (cat === "accessory") return matId === "mat_rubedo";
      if (cat === "armor") return matId === "mat_prata_meteorica";
      return matId === "mat_lingote_aco_negro" || matId === "mat_lingote_meteorito";
    };
    const getHattoriUpgradeSpec = (weapon, targetLevel) => {
      const base = HATTORI_UPGRADE_TIERS[targetLevel];
      if (!base) return null;
      const rarKey = String(weapon?.rarity || "common").toLowerCase();
      const rarSpec = HATTORI_RARITY_MATS[rarKey] || HATTORI_RARITY_MATS.common;
      return {
        targetLevel,
        rarity: rarKey,
        gold: Math.round(base.gold * rarSpec.goldMult),
        bonusPreviewPct: targetLevel * 12
      };
    };
    const parseEquipStatsObj = (rawVal) => {
      if (!rawVal) return {};
      let v = rawVal;
      try {
        for (let i = 0; i < 2 && typeof v === "string"; i++) {
          const tr = v.trim();
          if (!tr || tr === "{}") return {};
          v = JSON.parse(tr);
        }
      } catch {
        return {};
      }
      return v && typeof v === "object" && !Array.isArray(v) ? v : {};
    };
    const extractCanonicalEquipStats = (rawItem, tpl) => {
      const base = parseEquipStatsObj(tpl?.stat_bonus ?? tpl?.stats_bonus ?? rawItem?.stat_bonus);
      const upg = Math.max(0, Math.min(10, Number(rawItem?.upgrade_level || 0)));
      const isDirgon = (rawItem?.item_id || rawItem?.id) === "arm_dirgon_en_gowdie";
      const upgMult = 1 + upg * (isDirgon ? 0.05 : 0.12);
      const synth = parseEquipStatsObj(rawItem?.synth_bonuses);
      const out = {};
      const addVal = (key, val) => {
        const n = Number(val || 0);
        if (Number.isFinite(n) && n > 0) out[key] = (out[key] || 0) + n;
      };
      addVal("attack", Math.round(Number(base.attack || base.atk || base.physAtk || base.phys_atk || 0) * upgMult));
      addVal("magic_atk", Math.round(Number(base.magic_atk || base.magicAtk || base.matk || 0) * upgMult));
      addVal("defense", Math.round(Number(base.defense || base.def || base.armor || base.phys_def || 0) * upgMult));
      addVal("magic_def", Math.round(Number(base.magic_def || base.magicDef || base.mdef || 0) * upgMult));
      addVal("hp", Math.round(Number(base.hp || base.max_hp || base.maxHp || 0) * upgMult));
      addVal("energy", Math.round(Number(base.energy || base.max_energy || base.maxEnergy || 0) * upgMult));
      addVal("speed", Number(base.speed || 0));
      addVal("crit_chance", Number(base.crit_chance || 0));
      addVal("crit_damage", Number(base.crit_damage || 0));
      addVal("evasion", Number(base.evasion || 0));
      addVal("hp_regen", Number(base.hp_regen || 0));
      addVal("energy_regen", Number(base.energy_regen || 0));
      addVal("phys_resistance", Number(base.phys_resistance || 0));
      addVal("elem_resistance", Number(base.elem_resistance || 0));
      addVal("res_debuff", Number(base.res_debuff || base.debuff_resistance || 0));
      addVal("res_crit", Number(base.res_crit || base.crit_resistance || 0));
      for (const [k, v] of Object.entries(synth)) {
        addVal(k, v);
      }
      return out;
    };
    const buildHattoriPayload = (player) => {
      const inv = player.inventory || [];
      const weapons = inv.filter(isHattoriWeapon).map((w) => {
        const dur = Number(w.durability ?? 100);
        const maxDur = Number(w.max_durability ?? 100);
        const upg = Math.max(0, Math.min(10, Number(w.upgrade_level || 0)));
        const synthCount = Math.max(0, Number(w.synth_count || 0));
        const synthBonuses = parseEquipStatsObj(w.synth_bonuses);
        const nextSpec = upg < 10 ? getHattoriUpgradeSpec(w, upg + 1) : null;
        const baseValue = Number(w.value ?? gameData.items?.get(w.item_id)?.value ?? 0);
        const isFullSell = Number(w.full_sell_value ?? gameData.items?.get(w.item_id)?.full_sell_value ?? 0) === 1;
        const sellPrice = isFullSell ? Math.max(1, Math.floor(baseValue)) : Math.max(1, Math.floor(baseValue * 0.10));
        const repairCost = dur < maxDur ? Math.max(10, Math.round((maxDur - dur) * 1.5)) : 0;
        const cat = getEquipForgeCategory(w);
        const isArmorOrBoots = cat === "armor" || cat === "boots";
        const tpl = gameData.items.get(w.item_id);
        return {
          inventoryId: w.id,
          itemId: w.item_id,
          name: w.name,
          iconUrl: w.icon_url || w.icon || tpl?.icon || "",
          rarity: w.rarity || "common",
          category: cat,
          isArmorOrBoots,
          equipped: Number(w.equipped || 0) === 1,
          durability: dur,
          maxDurability: maxDur,
          upgradeLevel: upg,
          synthCount,
          synthBonuses,
          effectiveStats: extractCanonicalEquipStats(w, tpl),
          sellPrice,
          repairCost,
          nextUpgrade: nextSpec
        };
      });
      const materials = HATTORI_FORGE_MATS.map((matId) => {
        const qty = inv.filter((i) => i.item_id === matId).reduce((acc, i) => acc + Number(i.quantity || 0), 0);
        const tpl = gameData.items.get(matId);
        return {
          itemId: matId,
          name: getForgeMatName(matId),
          iconUrl: tpl?.icon_url || tpl?.icon || "",
          chancePerUnit: FORGE_MAT_CHANCE[matId] || 0,
          qty
        };
      });
      return { gold: Number(player.gold || 0), weapons, materials };
    };

    socket.on("hattori_open", () => {
      if (!currentPlayer) return;
      socket.emit("hattori_data", buildHattoriPayload(currentPlayer));
    });

    socket.on("hattori_sell_weapon", async ({ inventoryId } = {}) => {
      if (!currentPlayer || !inventoryId) return;
      return withPlayerLock(currentPlayer.id, async () => {
        const w = (currentPlayer.inventory || []).find((i) => i.id === inventoryId && isHattoriWeapon(i));
        if (!w) return socket.emit("hattori_result", { ok: false, text: "Arma não encontrada no inventário." });
        if (Number(w.equipped || 0) === 1) return socket.emit("hattori_result", { ok: false, text: "Desequipe a arma antes de vendê-la." });
        const delRes = await db.execute({ sql: "DELETE FROM inventory WHERE id = ? AND character_id = ?", args: [w.id, currentPlayer.id] });
        if (Number(delRes.rowsAffected || 0) !== 1) return socket.emit("hattori_result", { ok: false, text: "Item já vendido." });
        const baseValue = Number(w.value ?? gameData.items?.get(w.item_id)?.value ?? 0);
        const gain = Math.max(1, Math.floor(baseValue * 0.10));
        await PersistenceManager.earnGold(currentPlayer, gain, "hattori_sell_weapon", { skipLock: true });
        currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
        socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
        socket.emit("self_stats", currentPlayer.toSelfStats());
        socket.emit("hattori_data", buildHattoriPayload(currentPlayer));
        socket.emit("hattori_result", { ok: true, text: `💰 Arma "${w.name}" vendida por ${gain} Coroas!` });
      });
    });

    socket.on("hattori_repair_weapon", async ({ inventoryId } = {}) => {
      if (!currentPlayer || !inventoryId) return;
      return withPlayerLock(currentPlayer.id, async () => {
        const w = (currentPlayer.inventory || []).find((i) => i.id === inventoryId && isHattoriWeapon(i));
        if (!w) return socket.emit("hattori_result", { ok: false, text: "Arma não encontrada." });
        const dur = Number(w.durability ?? 100);
        const maxDur = Number(w.max_durability ?? 100);
        if (dur >= maxDur) return socket.emit("hattori_result", { ok: false, text: "Esta arma já está com 100% de durabilidade." });
        const cost = Math.max(10, Math.round((maxDur - dur) * 1.5));
        const spendRes = await PersistenceManager.spendGold(currentPlayer, cost, "hattori_repair_weapon", { skipLock: true });
        if (!spendRes.ok) return socket.emit("hattori_result", { ok: false, text: `Ouro insuficiente (${cost} Coroas necessárias).` });
        try {
          const updRes = await db.execute({ sql: "UPDATE inventory SET durability = ? WHERE id = ? AND character_id = ?", args: [maxDur, w.id, currentPlayer.id] });
          if (Number(updRes.rowsAffected || 0) !== 1) {
            await PersistenceManager.earnGold(currentPlayer, cost, "hattori_repair_refund", { skipLock: true });
            return socket.emit("hattori_result", { ok: false, text: "Falha ao reparar arma." });
          }
        } catch (repErr) {
          await PersistenceManager.earnGold(currentPlayer, cost, "hattori_repair_refund", { skipLock: true });
          return socket.emit("hattori_result", { ok: false, text: "Erro ao reparar arma." });
        }
        w.durability = maxDur;
        currentPlayer.recalculateStats();
        socket.emit("self_stats", currentPlayer.toSelfStats());
        socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
        socket.emit("hattori_data", buildHattoriPayload(currentPlayer));
        socket.emit("hattori_result", { ok: true, text: `🛠️ "${w.name}" reparada (${maxDur}/${maxDur}) por ${cost} Coroas!` });
      });
    });

    socket.on("hattori_dismantle_weapon", async ({ inventoryId } = {}) => {
      if (!currentPlayer || !inventoryId) return;
      return withPlayerLock(currentPlayer.id, async () => {
        const w = (currentPlayer.inventory || []).find((i) => i.id === inventoryId && isHattoriWeapon(i));
        if (!w) return socket.emit("hattori_result", { ok: false, text: "Arma não encontrada." });
        if (Number(w.equipped || 0) === 1) return socket.emit("hattori_result", { ok: false, text: "Desequipe a arma antes de desmontar." });

        const rar = String(w.rarity || "common").toLowerCase();
        const pool = rar === "legendary" || rar === "epic"
          ? ["mat_lingote_meteorito", "mat_prata_meteorica", "mat_eter"]
          : rar === "rare"
            ? ["mat_vitriol", "mat_rubedo", "mat_prata_meteorica"]
            : ["mat_lingote_aco_negro", "mat_vermillion", "mat_vitriol"];
        const chosenMat = pool[Math.floor(Math.random() * pool.length)];
        const weaponValue = Number(w.value ?? gameData.items?.get(w.item_id)?.value ?? 0);
        const valueTier = Math.max(0, Math.floor(weaponValue / 500));
        const qtyGain = Math.max(1, Math.min(5, 1 + Math.min(2, valueTier) + Math.floor(Number(w.upgrade_level || 0) / 4)));

        const delRes = await db.execute({ sql: "DELETE FROM inventory WHERE id = ? AND character_id = ?", args: [w.id, currentPlayer.id] });
        if (Number(delRes.rowsAffected || 0) !== 1) return socket.emit("hattori_result", { ok: false, text: "Arma já removida." });

        const addMatRes = await PersistenceManager.addItemToInventory(currentPlayer.id, chosenMat, qtyGain, currentPlayer.maxInventorySlots || 60, { skipLock: true });
        let sentToMail = false;
        if (!addMatRes?.success) {
          try {
            const mailRes = await db.execute({
              sql: `INSERT INTO mail (id, to_character_id, from_name, subject, body, gold, items, expires_at)
                    VALUES (?, ?, 'Hattori', 'Materiais de Desmontagem (Alforje Cheio)', 'Seu alforje estava cheio. Os materiais da desmontagem foram enviados ao correio.', 0, ?, datetime('now', '+30 days'))`,
              args: [`mail_${crypto.randomUUID()}`, currentPlayer.id, JSON.stringify([{ itemId: chosenMat, qty: qtyGain }])]
            });
            sentToMail = Number(mailRes?.rowsAffected || 0) > 0;
          } catch (mailErr) {
            sentToMail = false;
          }
          if (!sentToMail) {
            await PersistenceManager.addItemToInventory(currentPlayer.id, w.item_id, 1, currentPlayer.maxInventorySlots || 60, {
              skipLock: true,
              meta: { durability: w.durability ?? 100, max_durability: w.max_durability ?? 100, upgrade_level: w.upgrade_level ?? 0 }
            }).catch(() => {});
            currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
            socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
            return socket.emit("hattori_result", { ok: false, text: "Erro ao entregar materiais do desmonte. Sua arma foi preservada." });
          }
        }
        currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
        const matName = gameData.items.get(chosenMat)?.name || chosenMat;
        socket.emit("self_stats", currentPlayer.toSelfStats());
        socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
        socket.emit("hattori_data", buildHattoriPayload(currentPlayer));
        socket.emit("hattori_result", {
          ok: true,
          text: addMatRes?.success
            ? `⚒️ "${w.name}" desmontado! Recebeu ${qtyGain}x ${matName}.`
            : `⚒️ "${w.name}" desmontado! Alforje cheio: ${qtyGain}x ${matName} enviado ao Correio.`
        });
      });
    });

    socket.on("hattori_upgrade_weapon", async ({ inventoryId, materials = [] } = {}) => {
      if (!currentPlayer || !inventoryId) return;
      return withPlayerLock(currentPlayer.id, async () => {
        const w = (currentPlayer.inventory || []).find((i) => i.id === inventoryId && isHattoriWeapon(i));
        if (!w) return socket.emit("hattori_result", { ok: false, text: "Equipamento não encontrado." });
        const curLvl = Math.max(0, Math.min(10, Number(w.upgrade_level || 0)));
        if (curLvl >= 10) return socket.emit("hattori_result", { ok: false, text: "Este equipamento já atingiu o aprimoramento máximo (+10)!" });
        const tier = getHattoriUpgradeSpec(w, curLvl + 1);
        if (Number(currentPlayer.gold || 0) < tier.gold) {
          return socket.emit("hattori_result", { ok: false, text: `Ouro insuficiente (${tier.gold} Coroas necessárias).` });
        }

        if (!Array.isArray(materials) || materials.length > 20) {
          return socket.emit("hattori_result", { ok: false, text: "Limite máximo de 20 entradas de materiais por forja." });
        }
        const cat = getEquipForgeCategory(w);
        const mergedMats = new Map();
        for (const m of materials) {
          const mid = String(m?.itemId || "").trim();
          const qty = Math.floor(Number(m?.qty || 0));
          if (!mid || qty <= 0) continue;
          if (!FORGE_MAT_CHANCE[mid] || !isMatCompatibleForCategory(mid, cat)) {
            return socket.emit("hattori_result", { ok: false, text: `Material "${getForgeMatName(mid)}" não é compatível com este equipamento.` });
          }
          mergedMats.set(mid, (mergedMats.get(mid) || 0) + qty);
        }
        if (mergedMats.size === 0) {
          return socket.emit("hattori_result", { ok: false, text: "Selecione pelo menos 1 material compatível para tentar o aprimoramento." });
        }

        let totalChance = 0;
        const rowsToConsume = [];
        for (const [mid, reqQty] of mergedMats.entries()) {
          const ownedTotal = (currentPlayer.inventory || []).filter((i) => i.item_id === mid).reduce((acc, i) => acc + Number(i.quantity || 0), 0);
          if (ownedTotal < reqQty) {
            return socket.emit("hattori_result", { ok: false, text: `Quantidade insuficiente de ${getForgeMatName(mid)} (${ownedTotal}/${reqQty}).` });
          }
          totalChance += reqQty * FORGE_MAT_CHANCE[mid];
          rowsToConsume.push({ mid, reqQty });
        }
        totalChance = Math.min(100, totalChance);

        // Consome ouro atomicamente ANTES dos materiais
        const spendRes = await PersistenceManager.spendGold(currentPlayer, tier.gold, "hattori_upgrade", { skipLock: true });
        if (!spendRes.ok) {
          return socket.emit("hattori_result", { ok: false, text: `Ouro insuficiente (${tier.gold} Coroas necessárias).` });
        }

        // Consome todos os materiais selecionados atomicamente validando rowsAffected === 1
        try {
          for (const [mid, reqQty] of mergedMats.entries()) {
            let rem = reqQty;
            const matchingRows = (currentPlayer.inventory || []).filter((i) => i.item_id === mid && Number(i.quantity || 0) > 0);
            for (const mr of matchingRows) {
              if (rem <= 0) break;
              const take = Math.min(rem, Number(mr.quantity || 0));
              let cRes;
              if (Number(mr.quantity) > take) {
                cRes = await db.execute({ sql: "UPDATE inventory SET quantity = quantity - ? WHERE id = ? AND character_id = ? AND quantity >= ?", args: [take, mr.id, currentPlayer.id, take] });
              } else {
                cRes = await db.execute({ sql: "DELETE FROM inventory WHERE id = ? AND character_id = ? AND quantity >= ?", args: [mr.id, currentPlayer.id, take] });
              }
              if (Number(cRes.rowsAffected || 0) !== 1) {
                throw new Error("MATERIAL_CONSUME_CONFLICT");
              }
              rem -= take;
            }
          }
          await db.execute({ sql: "DELETE FROM inventory WHERE character_id = ? AND quantity <= 0", args: [currentPlayer.id] }).catch(() => {});
        } catch (matErr) {
          await PersistenceManager.earnGold(currentPlayer, tier.gold, "hattori_upgrade_refund", { skipLock: true }).catch(() => {});
          currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
          socket.emit("self_stats", currentPlayer.toSelfStats());
          socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
          socket.emit("hattori_data", buildHattoriPayload(currentPlayer));
          return socket.emit("hattori_result", { ok: false, text: "Falha ao consumir materiais; seu ouro foi estornado. Tente novamente." });
        }

        const roll = Math.random() * 100;
        const success = roll <= totalChance;
        if (success) {
          const nextLvl = curLvl + 1;
          await db.execute({ sql: "UPDATE inventory SET upgrade_level = ? WHERE id = ? AND character_id = ?", args: [nextLvl, w.id, currentPlayer.id] });
          w.upgrade_level = nextLvl;
          if (nextLvl >= 1 && isHattoriWeapon(w)) {
            await gameEngine.advanceTutorialQuest?.(currentPlayer, socket, "q_tut_2", 1);
          }
        }
        currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
        currentPlayer.recalculateStats();
        socket.emit("self_stats", currentPlayer.toSelfStats());
        socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
        socket.emit("hattori_data", buildHattoriPayload(currentPlayer));
        socket.emit("hattori_result", {
          ok: success,
          text: success
            ? `Forja concluída (${totalChance}% de chance)! "${w.name}" agora é +${curLvl + 1} (+${(curLvl + 1) * 12}% bônus).`
            : `A forja falhou (${totalChance}% de chance). Os materiais foram consumidos, mas "${w.name}" permanece em +${curLvl}.`
        });
      });
    });

    socket.on("hattori_synthesize", async ({ targetInventoryId, sacrificeInventoryId } = {}) => {
      if (!currentPlayer) return;
      if (!targetInventoryId || !sacrificeInventoryId || typeof targetInventoryId !== "string" || typeof sacrificeInventoryId !== "string") {
        return socket.emit("hattori_result", { ok: false, text: "Selecione o item principal e o item a sacrificar." });
      }
      if (targetInventoryId === sacrificeInventoryId) {
        return socket.emit("hattori_result", { ok: false, text: "O item sacrificado não pode ser o mesmo que o item principal." });
      }
      return withPlayerLock(currentPlayer.id, async () => {
        await PersistenceManager.ensureInventoryEquipSlotSchema();
        const pairRes = await db.execute({
          sql: `SELECT inv.id, inv.character_id, inv.item_id, COALESCE(inv.equipped, 0) as equipped,
                       COALESCE(inv.upgrade_level, 0) as upgrade_level,
                       inv.synth_bonuses, COALESCE(inv.synth_count, 0) as synth_count,
                       it.name, it.type, COALESCE(inv.equipped_slot, it.equip_slot) as equip_slot,
                       it.stat_bonus, it.rarity
                FROM inventory inv
                JOIN items it ON inv.item_id = it.id
                WHERE inv.id IN (?, ?) AND inv.character_id = ?`,
          args: [targetInventoryId, sacrificeInventoryId, currentPlayer.id]
        });
        const target = (pairRes.rows || []).find((r) => r.id === targetInventoryId);
        const sacrifice = (pairRes.rows || []).find((r) => r.id === sacrificeInventoryId);
        if (!target || !sacrifice) {
          return socket.emit("hattori_result", { ok: false, text: "Um dos equipamentos não foi encontrado na sua mochila." });
        }
        if (!isHattoriWeapon(target) || !isHattoriWeapon(sacrifice)) {
          return socket.emit("hattori_result", { ok: false, text: "Apenas equipamentos válidos podem ser sintetizados." });
        }
        if (Number(sacrifice.equipped || 0) === 1) {
          return socket.emit("hattori_result", { ok: false, text: "Desequipe o item antes de sacrificá-lo na sintetização." });
        }
        const targetCat = getEquipForgeCategory(target);
        const sacCat = getEquipForgeCategory(sacrifice);
        if (targetCat !== sacCat) {
          return socket.emit("hattori_result", { ok: false, text: "Os dois equipamentos precisam pertencer à mesma categoria/slot." });
        }

        const totalMelhorias = Math.max(0, Number(target.upgrade_level || 0)) + Math.max(0, Number(target.synth_count || 0));
        const successChance = Math.max(25, 60 - (totalMelhorias * 5));
        const sacTpl = gameData.items.get(sacrifice.item_id);
        const sacStats = extractCanonicalEquipStats(sacrifice, sacTpl);
        const eligibleKeys = Object.entries(sacStats).filter(([, val]) => Number(val) > 0);
        if (eligibleKeys.length === 0) {
          return socket.emit("hattori_result", { ok: false, text: "O item sacrificado não possui atributos transferíveis." });
        }

        const roll = Math.random() * 100;
        const success = roll < successChance;
        let rolledPct = 0;
        const gainedStats = {};

        const tx = await db.transaction("write");
        try {
          const delRes = await tx.execute({
            sql: "DELETE FROM inventory WHERE id = ? AND character_id = ? AND COALESCE(equipped, 0) = 0",
            args: [sacrifice.id, currentPlayer.id]
          });
          if (Number(delRes.rowsAffected || 0) !== 1) {
            await tx.rollback();
            return socket.emit("hattori_result", { ok: false, text: "Item sacrificado indisponível ou equipado." });
          }

          if (success) {
            const pct = 0.05 + Math.random() * 0.15;
            rolledPct = Math.round(pct * 1000) / 10;
            const prevSynth = parseEquipStatsObj(target.synth_bonuses);
            const nextSynth = { ...prevSynth };
            for (const [statKey, rawVal] of eligibleKeys) {
              const gain = Math.max(1, Math.round(Number(rawVal) * pct));
              gainedStats[statKey] = gain;
              nextSynth[statKey] = Number(nextSynth[statKey] || 0) + gain;
            }
            const upRes = await tx.execute({
              sql: "UPDATE inventory SET synth_bonuses = ?, synth_count = COALESCE(synth_count, 0) + 1 WHERE id = ? AND character_id = ?",
              args: [JSON.stringify(nextSynth), target.id, currentPlayer.id]
            });
            if (Number(upRes.rowsAffected || 0) !== 1) {
              await tx.rollback();
              return socket.emit("hattori_result", { ok: false, text: "Falha ao gravar bônus no equipamento principal." });
            }
          }
          await tx.commit();
        } catch (txErr) {
          try { await tx.rollback(); } catch {}
          console.error("[Hattori Synthesize]", txErr);
          return socket.emit("hattori_result", { ok: false, text: "Erro na transação de sintetização." });
        }

        currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
        currentPlayer.recalculateStats();
        const updatedTarget = buildHattoriPayload(currentPlayer).weapons.find((w) => w.inventoryId === target.id) || null;
        socket.emit("self_stats", currentPlayer.toSelfStats());
        socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
        socket.emit("hattori_data", buildHattoriPayload(currentPlayer));

        const resultText = success
          ? `Sintetização concluída (${successChance}% chance · ${rolledPct}% herdado)! "${target.name}" absorveu novos atributos.`
          : `A sintetização falhou (${successChance}% chance). "${sacrifice.name}" foi consumido, mas "${target.name}" permanece intacto.`;
        socket.emit("hattori_synth_result", {
          success,
          chance: successChance,
          rolledPct,
          gainedStats,
          targetItem: updatedTarget,
          removedSacrificeId: sacrifice.id,
          text: resultText
        });
        socket.emit("hattori_result", { ok: success, text: resultText });
      });
    });

    // 7.5 Laboratório Alquímico do Arminho (Pomar Branco)
    const ARMINHO_MAT_PCT = {
      alch_sangue_monstro: 1,
      alch_olho_monstro: 2,
      alch_cerebro_monstro: 3,
      alch_coracao_monstro: 4,
      alch_couro_monstro: 5,
      alch_essencia_magica: 6,
      alch_trofeu_monstro: 8,
      alch_mutagenico_vermelho: 12,
      alch_mutagenico_azul: 14,
      alch_mutagenico_verde: 15
    };
    const ARMINHO_RECIPES = [
      { id: "aura_vitalidade", name: "Aura de Vitalidade", color: "#22c55e", colorName: "Verde", costPct: 150, goldCost: 200, durationSec: 360, effect: "+50% HP Máximo por 360s" },
      { id: "aura_imunidade", name: "Aura de Imunidade", color: "#3b82f6", colorName: "Azul", costPct: 100, goldCost: 150, durationSec: 240, effect: "Imune a todos os debuffs por 240s" },
      { id: "aura_mana", name: "Aura de Mana", color: "#a855f7", colorName: "Lilás", costPct: 150, goldCost: 200, durationSec: 360, effect: "+50% Energia Máxima por 360s" },
      { id: "aura_necromancia", name: "Aura de Necromancia", color: "#111111", colorName: "Preta", costPct: 200, goldCost: 350, durationSec: 360, effect: "Invoca mascote monstro aliado (< seu nível) por 360s" },
      { id: "elixir_elfico", name: "Elixir Élfico", color: "#f59e0b", colorName: "Lendário", costPct: 112, goldCost: 120, durationSec: 0, effect: "Entrega 1x Elixir Élfico (45% chance de +1 LV UP)" }
    ];
    const buildArminhoPayload = (player) => {
      const inv = player.inventory || [];
      const materials = Object.entries(ARMINHO_MAT_PCT).map(([itemId, pct]) => {
        const tpl = gameData.items.get(itemId);
        const qty = inv.filter((i) => i.item_id === itemId).reduce((acc, i) => acc + Number(i.quantity || 0), 0);
        return {
          itemId,
          name: tpl?.name || itemId,
          iconUrl: tpl?.icon_url || tpl?.icon || "",
          pctPerUnit: pct,
          qty
        };
      });
      return { materials, recipes: ARMINHO_RECIPES, gold: Number(player.gold || 0) };
    };

    socket.on("arminho_lab_open", () => {
      if (!currentPlayer) return;
      socket.emit("arminho_lab_data", buildArminhoPayload(currentPlayer));
    });

    socket.on("arminho_lab_craft", async ({ recipeId, materials = [] } = {}) => {
      if (!currentPlayer || !recipeId) return;
      return withPlayerLock(currentPlayer.id, async () => {
        const recipe = ARMINHO_RECIPES.find((r) => r.id === recipeId);
        if (!recipe) return socket.emit("arminho_lab_result", { ok: false, text: "Fórmula alquímica desconhecida." });

        const merged = new Map();
        for (const m of (Array.isArray(materials) ? materials : [])) {
          const mid = String(m?.itemId || "").trim();
          const qty = Math.floor(Number(m?.qty || 0));
          if (!mid || qty <= 0 || !ARMINHO_MAT_PCT[mid]) continue;
          merged.set(mid, (merged.get(mid) || 0) + qty);
        }
        if (merged.size === 0) {
          return socket.emit("arminho_lab_result", { ok: false, text: "Selecione pelo menos 1 material alquímico." });
        }

        let somaPct = 0;
        for (const [mid, reqQty] of merged.entries()) {
          const owned = (currentPlayer.inventory || []).filter((i) => i.item_id === mid).reduce((acc, i) => acc + Number(i.quantity || 0), 0);
          if (owned < reqQty) {
            return socket.emit("arminho_lab_result", { ok: false, text: `Material insuficiente: ${gameData.items.get(mid)?.name || mid} (${owned}/${reqQty}).` });
          }
          somaPct += reqQty * ARMINHO_MAT_PCT[mid];
        }

        const goldCost = Number(recipe.goldCost || 150);
        if (Number(currentPlayer.gold || 0) < goldCost) {
          return socket.emit("arminho_lab_result", { ok: false, text: `Coroas insuficientes! Necessário: ${goldCost} Coroas.` });
        }
        const goldSpend = await PersistenceManager.spendGold(currentPlayer, goldCost, "arminho_lab_craft", { skipLock: true });
        if (!goldSpend?.success) {
          return socket.emit("arminho_lab_result", { ok: false, text: `Coroas insuficientes (${goldCost}g).` });
        }

        // Consome materiais selecionados atomicamente validando rowsAffected === 1
        try {
          for (const [mid, reqQty] of merged.entries()) {
            let rem = reqQty;
            const rows = (currentPlayer.inventory || []).filter((i) => i.item_id === mid && Number(i.quantity || 0) > 0);
            for (const row of rows) {
              if (rem <= 0) break;
              const take = Math.min(rem, Number(row.quantity || 0));
              let cRes;
              if (Number(row.quantity) > take) {
                cRes = await db.execute({ sql: "UPDATE inventory SET quantity = quantity - ? WHERE id = ? AND character_id = ? AND quantity >= ?", args: [take, row.id, currentPlayer.id, take] });
              } else {
                cRes = await db.execute({ sql: "DELETE FROM inventory WHERE id = ? AND character_id = ? AND quantity >= ?", args: [row.id, currentPlayer.id, take] });
              }
              if (Number(cRes.rowsAffected || 0) !== 1) {
                throw new Error("ALCH_CONSUME_CONFLICT");
              }
              rem -= take;
            }
          }
          await db.execute({ sql: "DELETE FROM inventory WHERE character_id = ? AND quantity <= 0", args: [currentPlayer.id] }).catch(() => {});
        } catch (alchErr) {
          currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
          socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
          socket.emit("arminho_lab_data", buildArminhoPayload(currentPlayer));
          return socket.emit("arminho_lab_result", { ok: false, text: "Falha ao consumir materiais alquímicos. Tente novamente." });
        }

        const finalChance = somaPct >= recipe.costPct ? 100 : Math.min(99, Math.round((somaPct / recipe.costPct) * 100));
        const success = Math.random() * 100 <= finalChance;
        let resultMsg = "";

        if (success) {
          const now = Date.now();
          if (recipe.id === "elixir_elfico") {
            const addElixirRes = await PersistenceManager.addItemToInventory(currentPlayer.id, "elixir_elfico", 1, currentPlayer.maxInventorySlots || 60, { skipLock: true });
            if (addElixirRes?.success) {
              resultMsg = `Síntese perfeita (${finalChance}%)! Você recebeu 1x Elixir Élfico!`;
            } else {
              await db.execute({
                sql: `INSERT INTO mail (id, to_character_id, from_name, subject, body, gold, items, expires_at)
                      VALUES (?, ?, 'Laboratório do Arminho', 'Elixir Élfico (Alforje Cheio)', 'Seu alforje estava cheio. Seu Elixir Élfico foi enviado ao correio.', 0, ?, datetime('now', '+30 days'))`,
                args: [`mail_${crypto.randomUUID()}`, currentPlayer.id, JSON.stringify([{ itemId: "elixir_elfico", qty: 1 }])]
              });
              resultMsg = `Síntese perfeita (${finalChance}%)! Alforje cheio: 1x Elixir Élfico enviado ao Correio.`;
            }
            await gameEngine.advanceTutorialQuest?.(currentPlayer, socket, "q_tut_3", 1);
          } else {
            currentPlayer.buffs.set(recipe.id, { expiresAt: now + recipe.durationSec * 1000, color: recipe.color });
            if (recipe.id === "aura_necromancia") {
              const pet = gameEngine.spawnNecromancyPet?.(currentPlayer);
              resultMsg = `💀 ${recipe.name} ativa (${finalChance}%)! Mascote aliado ${pet?.name || ""} invocado por ${recipe.durationSec}s!`;
            } else {
              currentPlayer.recalculateStats?.();
              resultMsg = `✨ ${recipe.name} ativada (${finalChance}%)! (${recipe.effect})`;
            }
          }
        } else {
          resultMsg = `💨 A síntese falhou (${finalChance}% de chance). Os materiais foram consumidos.`;
        }

        currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
        socket.emit("self_stats", currentPlayer.toSelfStats());
        socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
        socket.emit("arminho_lab_data", buildArminhoPayload(currentPlayer));
        socket.emit("arminho_lab_result", { ok: success, text: resultMsg });
      });
    });

    // 8. Teleporte de Evento de World Boss para Kaer Morhen (bloqueado fora do evento para não-admins)
    socket.on("world_boss_teleport", async () => {
      if (!currentPlayer || currentPlayer.isDead) return;
      if (String(currentPlayer.mapId || "").startsWith("inst_conj_")) {
        return socket.emit("fast_travel_error", "Você está em uma Instância de Conjunção. Derrote o Boss ou vote na bandeira de desistência para sair.");
      }
      const isAdmin = Boolean(authenticatedUser?.isAdmin || currentPlayer?.isAdmin);
      const wb = gameEngine.activeWorldBoss;
      if (!isAdmin && (!wb || Date.now() >= wb.expiresAt)) {
        return socket.emit("system_event", { category: "boss", text: "🔒 Kaer Morhen está selada! O teleporte só abre durante um evento ativo de World Boss." });
      }
      await doFastTravel(wb?.mapId || "kaermorhen");
    });

    socket.on("admin_spawn_junior", ({ mapId } = {}) => {
      const isAdmin = Boolean(authenticatedUser?.isAdmin || currentPlayer?.isAdmin);
      if (!isAdmin) return;
      const res = gameEngine.spawnJuniorEvent(mapId || null);
      socket.emit("admin_spawn_junior_result", res);
      if (!res?.ok) {
        socket.emit("system_event", { category: "system", text: res?.reason || "Falha ao invocar Filho da Puta Júnior." });
      }
    });

    socket.on("adm_test_arena_catalog", async () => {
      const isAdmin = Boolean(authenticatedUser?.isAdmin || currentPlayer?.isAdmin);
      if (!isAdmin || !currentPlayer) {
        return socket.emit("adm_test_arena_catalog_result", { ok: false, error: "Acesso restrito à administração." });
      }
      const catalog = await gameEngine.getAdmTestArenaCatalog();
      socket.emit("adm_test_arena_catalog_result", { ok: true, ...catalog });
    });

    socket.on("adm_set_test_level", async ({ level } = {}) => {
      const isAdmin = Boolean(authenticatedUser?.isAdmin || currentPlayer?.isAdmin);
      if (!isAdmin || !currentPlayer) {
        return socket.emit("adm_set_test_level_result", { ok: false, error: "Acesso restrito à administração." });
      }
      const res = await gameEngine.setAdmPlayerLevel(currentPlayer, level);
      if (res?.ok) {
        socket.emit("self_stats", currentPlayer.toSelfStats());
        socket.emit("system_event", { category: "system", text: `Nível atualizado para ${res.level}!` });
      } else {
        socket.emit("system_event", { category: "system", text: res?.error || "Falha ao atualizar nível." });
      }
      socket.emit("adm_set_test_level_result", res);
    });

    socket.on("adm_enter_test_arena", async ({ monsterCodes, playerLevel } = {}) => {
      const isAdmin = Boolean(authenticatedUser?.isAdmin || currentPlayer?.isAdmin);
      if (!isAdmin || !currentPlayer) {
        return socket.emit("adm_enter_test_arena_result", { ok: false, error: "Acesso restrito à administração." });
      }
      if (playerLevel !== undefined && playerLevel !== null && Number.isFinite(Number(playerLevel))) {
        const lvlRes = await gameEngine.setAdmPlayerLevel(currentPlayer, playerLevel);
        if (lvlRes?.ok) {
          socket.emit("self_stats", currentPlayer.toSelfStats());
        }
      }
      const res = await gameEngine.admTestArenaEnter(currentPlayer, monsterCodes);
      if (!res?.ok) {
        socket.emit("adm_enter_test_arena_result", { ok: false, error: res?.error || "Falha ao iniciar Arena de Testes." });
        socket.emit("system_event", { category: "system", text: res?.error || "Falha ao iniciar Arena de Testes." });
        return;
      }
      await doFastTravel("arena_de_testes_adm", {
        bypassCombatCheck: true,
        bypassUnlockCheck: true,
        preferredTile: { x: res.spawnX, y: res.spawnY }
      });
      socket.emit("adm_enter_test_arena_result", { ok: true, spawned: res.spawned });
      const names = (res.spawned || []).map((s) => s.name).join(", ");
      socket.emit("system_event", { category: "system", text: `Arena de Testes iniciada com: ${names}` });
    });

    socket.on("adm_leave_test_arena", async () => {
      const isAdmin = Boolean(authenticatedUser?.isAdmin || currentPlayer?.isAdmin);
      if (!isAdmin || !currentPlayer) return;
      await doFastTravel("taverna", { bypassCombatCheck: true, bypassUnlockCheck: true });
    });

    // === LUGOS LOUCO: PASSE DE BATALHA, RANKINGS & SALAS PVP 1v1 ===
    const attachReturnToPomar = (p, travelFn) => {
      if (!p) return;
      p._returnToPomarFn = async () => {
        await travelFn("pomarbranco", {
          bypassCombatCheck: true,
          bypassUnlockCheck: true,
          allowPvpInstance: true,
          preferredTile: { x: 15, y: 22 }
        });
      };
    };

    const emitInventoryAndStats = () => {
      if (!currentPlayer) return;
      socket.emit("self_stats", currentPlayer.toSelfStats());
      socket.emit("inventory_sync", currentPlayer.inventory || []);
    };

    socket.on("lugos_get_pass_status", async () => {
      if (!currentPlayer) return;
      const status = await gameEngine.getPlayerBattlePassStatus(currentPlayer);
      socket.emit("lugos_pass_status", status);
    });

    socket.on("lugos_buy_battle_pass", async () => {
      if (!currentPlayer) return;
      return withPlayerLock(currentPlayer.id, async () => {
        const res = await gameEngine.buyBattlePass(currentPlayer);
        if (res.ok) emitInventoryAndStats();
        socket.emit("lugos_buy_pass_result", res);
      });
    });

    socket.on("lugos_get_rankings", async ({ type = "characters" } = {}) => {
      if (!currentPlayer) return;
      const rows = await gameEngine.getColiseumRankings(type);
      socket.emit("lugos_rankings_data", { type, rows });
    });

    socket.on("pvp_rooms_list", async () => {
      if (!currentPlayer) return;
      const passStatus = await gameEngine.getPlayerBattlePassStatus(currentPlayer);
      socket.emit("pvp_rooms_list_data", {
        rooms: gameEngine.listOpenPvpRooms(),
        candidates: gameEngine.listPvpOnlineCandidates(currentPlayer.id),
        passStatus
      });
    });

    socket.on("pvp_create_room", async ({ password = "" } = {}) => {
      if (!currentPlayer) return;
      attachReturnToPomar(currentPlayer, doFastTravel);
      const res = gameEngine.createPvpRoom(currentPlayer, { password });
      if (!res.ok) {
        return socket.emit("pvp_room_error", res.error);
      }
      await doFastTravel(res.room.instanceMapId, {
        bypassCombatCheck: true,
        bypassUnlockCheck: true,
        allowPvpInstance: true,
        preferredTile: { x: 8, y: 12 }
      });
      socket.emit("pvp_room_joined", { roomId: res.room.id, role: "host", instanceMapId: res.room.instanceMapId });
      gameEngine.broadcastPvpDuelState(res.room);
    });

    socket.on("pvp_cancel_room", async () => {
      if (!currentPlayer) return;
      const res = gameEngine.cancelEmptyPvpRoom(currentPlayer);
      if (res.ok) {
        await doFastTravel("pomarbranco", {
          bypassCombatCheck: true,
          bypassUnlockCheck: true,
          allowPvpInstance: true,
          preferredTile: { x: 15, y: 22 }
        });
        socket.emit("pvp_room_cancelled", { ok: true });
      }
    });

    const enterExistingPvpRoomAsGuest = async (roomId, password = "") => {
      if (!currentPlayer) return;
      attachReturnToPomar(currentPlayer, doFastTravel);
      const res = await gameEngine.joinPvpRoom(currentPlayer, roomId, { password });
      if (!res.ok) {
        return socket.emit("pvp_room_error", res.error);
      }
      const host = res.host;
      if (host && !host._returnToPomarFn) {
        host._returnToPomarFn = async () => {
          host.mapId = "pomarbranco";
          host.x = 480;
          host.y = 704;
        };
      }
      await doFastTravel(res.room.instanceMapId, {
        bypassCombatCheck: true,
        bypassUnlockCheck: true,
        allowPvpInstance: true,
        preferredTile: { x: 34, y: 12 }
      });
      emitInventoryAndStats();
      const hostSock = io.sockets.sockets.get(host?.socketId);
      if (hostSock) {
        hostSock.emit("self_stats", host.toSelfStats());
        hostSock.emit("inventory_sync", host.inventory || []);
        hostSock.emit("pvp_duel_started", { roomId: res.room.id });
      }
      socket.emit("pvp_duel_started", { roomId: res.room.id });
      gameEngine.broadcastPvpDuelState(res.room);
    };

    socket.on("pvp_join_room", async ({ roomId, password = "" } = {}) => {
      await enterExistingPvpRoomAsGuest(roomId, password);
    });

    socket.on("pvp_send_invite", async ({ targetPlayerId } = {}) => {
      if (!currentPlayer || !targetPlayerId) return;
      const target = gameEngine.players.get(targetPlayerId);
      if (!target) {
        return socket.emit("pvp_room_error", "Oponente não está mais online.");
      }
      if (target.pvpDuelRoomId || target.arenaRoomId || String(target.mapId || "").startsWith("inst_conj_")) {
        return socket.emit("pvp_room_error", "Este jogador já está em outra arena ou instância.");
      }
      if (gameEngine.getPlayerBattlePassCount(currentPlayer) < 1) {
        return socket.emit("pvp_room_error", "Você precisa de 1 Passe de Batalha para desafiar outro jogador.");
      }
      let room = currentPlayer.pvpDuelRoomId ? gameEngine.pvpRooms.get(currentPlayer.pvpDuelRoomId) : null;
      if (!room) {
        attachReturnToPomar(currentPlayer, doFastTravel);
        const created = gameEngine.createPvpRoom(currentPlayer, { password: "" });
        if (!created.ok) return socket.emit("pvp_room_error", created.error);
        room = created.room;
        await doFastTravel(room.instanceMapId, {
          bypassCombatCheck: true,
          bypassUnlockCheck: true,
          allowPvpInstance: true,
          preferredTile: { x: 8, y: 12 }
        });
        socket.emit("pvp_room_joined", { roomId: room.id, role: "host", instanceMapId: room.instanceMapId });
        gameEngine.broadcastPvpDuelState(room);
      }
      const inviteId = crypto.randomUUID().slice(0, 8);
      gameEngine.pvpInvites.set(inviteId, {
        id: inviteId,
        roomId: room.id,
        fromId: currentPlayer.id,
        fromName: currentPlayer.name,
        toId: target.id,
        expiresAt: Date.now() + 30000
      });
      const targetSock = io.sockets.sockets.get(target.socketId);
      targetSock?.emit("pvp_duel_invite", {
        inviteId,
        roomId: room.id,
        fromId: currentPlayer.id,
        fromName: currentPlayer.name
      });
      socket.emit("system_event", { category: "system", text: `Convite de duelo enviado para ${target.name}.` });
    });

    socket.on("pvp_respond_invite", async ({ inviteId, accept = false } = {}) => {
      if (!currentPlayer || !inviteId) return;
      const inv = gameEngine.pvpInvites.get(inviteId);
      gameEngine.pvpInvites.delete(inviteId);
      if (!inv || inv.toId !== currentPlayer.id || Date.now() > inv.expiresAt) {
        return socket.emit("pvp_room_error", "Convite de duelo expirado ou inválido.");
      }
      const fromPlayer = gameEngine.players.get(inv.fromId);
      const fromSock = fromPlayer ? io.sockets.sockets.get(fromPlayer.socketId) : null;
      if (!accept) {
        fromSock?.emit("system_event", { category: "system", text: `${currentPlayer.name} recusou o convite de duelo.` });
        return;
      }
      await enterExistingPvpRoomAsGuest(inv.roomId, "");
    });

    socket.on("pvp_surrender", async () => {
      if (!currentPlayer?.pvpDuelRoomId) return;
      const room = gameEngine.pvpRooms.get(currentPlayer.pvpDuelRoomId);
      if (!room) return;
      if (room.status === "waiting" && room.hostId === currentPlayer.id) {
        gameEngine.cancelEmptyPvpRoom(currentPlayer);
        await doFastTravel("pomarbranco", {
          bypassCombatCheck: true,
          bypassUnlockCheck: true,
          allowPvpInstance: true,
          preferredTile: { x: 15, y: 22 }
        });
        return;
      }
      if (room.status === "fighting") {
        const winnerId = String(room.hostId) === String(currentPlayer.id) ? room.guestId : room.hostId;
        await gameEngine.finishPvpDuel(room.id, winnerId, "surrender");
      }
    });

    // Fase 4B: Comandos de GM via Socket (exige is_admin no servidor + auditoria)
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

    // 12. Desconexão com Combat-Log (limpeza unificada em GameEngine.removePlayer)
    socket.on("disconnect", async () => {
      if (gameEngine?.shuttingDown) return;
      if (!currentPlayer) {
        await gameEngine.removePlayer(socket.id).catch((err) => console.error("[Disconnect]", err));
        return;
      }

      if (currentPlayer.pvpDuelRoomId) {
        const pvpRoom = gameEngine.pvpRooms.get(currentPlayer.pvpDuelRoomId);
        if (pvpRoom) {
          if (pvpRoom.status === "waiting") {
            gameEngine.cancelEmptyPvpRoom(currentPlayer);
          } else if (pvpRoom.status === "fighting") {
            const winnerId = String(pvpRoom.hostId) === String(currentPlayer.id) ? pvpRoom.guestId : pvpRoom.hostId;
            await gameEngine.finishPvpDuel(pvpRoom.id, winnerId, "disconnect").catch(() => {});
          }
        }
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
            await gameEngine.removePlayer(sid).catch((err) => console.error("[Disconnect]", err));
          }
        }, combatLogSec * 1000);
        return;
      }

      await gameEngine.removePlayer(socket.id).catch((err) => console.error("[Disconnect]", err));
    });
  });
}
