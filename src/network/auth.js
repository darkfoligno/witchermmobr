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

// Fase 1.5/1.6 (Itens G/F): Fila de concorrência para hash/verificação (máximo 2 simultâneos)
// Tanto scrypt quanto bcrypt legado (em Worker Thread) rodam fora do loop principal 20 Hz.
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

// Fase 2 (Item 2.15): Cache em RAM de token_version / is_banned para zero consultas ao banco por evento de socket
const sessionCache = new Map(); // userId -> { username, isAdmin, isBanned, tokenVersion, cachedAt }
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

    // Fallback legado para hashes bcrypt existentes rodando em Worker Thread (fora do loop 20 Hz)
    if (storedHash.startsWith("$2a$") || storedHash.startsWith("$2b$") || storedHash.startsWith("$2y$")) {
      const ok = await runQueuedLegacyBcryptCompare(password, storedHash);
      return { match: ok, needsUpgrade: ok };
    }

    return { match: false, needsUpgrade: false };
  }

  static hashResetToken(rawToken) {
    return crypto.createHash("sha256").update(String(rawToken)).digest("hex");
  }

  /**
   * Gera token JWT de sessão com versão de revogação (tv).
   */
  static generateToken(payload) {
    return jwt.sign(payload, CONFIG.JWT_SECRET, { expiresIn: "7d" });
  }

  /**
   * Valida assinatura JWT (síncrono).
   */
  static verifyToken(token) {
    try {
      return jwt.verify(token, CONFIG.JWT_SECRET, { algorithms: ["HS256"] });
    } catch {
      return null;
    }
  }

  /**
   * Valida JWT + checa token_version e is_banned no banco de dados (revogação real).
   */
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

  /**
   * Autentica usuário com Turso e crypto.scrypt assíncrono (não trava o tick 20 Hz).
   * Suporta login por nome de usuário OU e-mail.
   */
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
    if (!user.password_hash) {
      return { success: false, reason: "Usuário ou senha inválidos." };
    }

    const { match, needsUpgrade } = await this.verifyPassword(password, user.password_hash);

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
      // Atualiza last_login sem bloquear o retorno do login nem causar contenção de lock em rajadas
      db.execute({
        sql: "UPDATE users SET last_login = CURRENT_TIMESTAMP WHERE id = ?",
        args: [user.id]
      }).catch(() => {});
    }

    const chars = await db.execute({
      sql: "SELECT * FROM characters WHERE user_id = ? ORDER BY updated_at DESC, level DESC",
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

  /**
   * Registra uma nova conta no Turso usando crypto.scrypt assíncrono.
   */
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

  /**
   * 1.9 Solicitação de Recuperação de Senha:
   * Gera token aleatório, armazena SHA-256 + expiração (15 min) e NUNCA revela se a conta existe.
   */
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

  /**
   * 1.9 Redefinição de Senha com token hash + expiração + invalidação de sessões anteriores (token_version++).
   */
  static async resetPassword(identifier, newPassword, resetToken = null) {
    // Se não informou resetToken, trata como pedido de envio de código sem revelar se a conta existe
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
    this.invalidateSessionCache(user.id);

    return { success: true, userId: user.id, message: "Senha redefinida com sucesso! Sessões anteriores foram encerradas." };
  }

  /**
   * Confirmação de E-mail
   */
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

  /**
   * Carrega personagem + inventário em um único db.batch (1 round-trip de rede - Fase 3.6 Item C).
   */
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
        sql: `SELECT inv.*, COALESCE(inv.equipped, 0) as equipped,
                     it.id as item_id, it.code, it.name, it.type, it.description, it.icon, it.value,
                     it.stat_bonus, COALESCE(inv.equipped_slot, it.equip_slot) as equip_slot,
                     it.icon_url, it.rarity, it.use_effect, it.status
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

  /**
   * Carrega um personagem específico com verificação de posse.
   */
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
