import crypto from "node:crypto";
import { db } from "../../db/client.js";
import { AuthManager } from "../../network/auth.js";
import { syncCharacterProgression } from "../../game/progressionSync.js";

async function recordAdminAuditLog({ req, action, targetUserId = null, targetUsername = null, details = {} }) {
  try {
    const adminActor = req?.adminUser?.username || req?.adminUser?.userId || "ADMIN_KEY";
    await db.execute({
      sql: `INSERT INTO admin_audit_logs (id, admin_actor, action, target_user_id, target_username, details_json)
            VALUES (?, ?, ?, ?, ?, ?)`,
      args: [
        crypto.randomUUID(),
        String(adminActor),
        String(action),
        targetUserId ? String(targetUserId) : null,
        targetUsername ? String(targetUsername) : null,
        JSON.stringify(details || {})
      ]
    });
  } catch (err) {
    console.warn("[AdminAudit] Falha ao gravar admin_audit_logs:", err.message);
  }
}

function findOnlinePlayersForUser(gameEngine, userId) {
  const list = [];
  if (!gameEngine?.players) return list;
  for (const [sid, p] of gameEngine.players.entries()) {
    if (p.userId === userId) list.push({ socketId: sid, player: p });
  }
  return list;
}

function findOnlinePlayerByCharId(gameEngine, charId) {
  if (!gameEngine?.players) return null;
  for (const [sid, p] of gameEngine.players.entries()) {
    if (p.charId === charId || p.id === charId) return { socketId: sid, player: p };
  }
  return null;
}

async function syncLiveInventory(gameEngine, charId) {
  const online = findOnlinePlayerByCharId(gameEngine, charId);
  if (!online) return;
  const { socketId, player } = online;
  try {
    if (typeof gameEngine.reloadPlayerInventory === "function") {
      await gameEngine.reloadPlayerInventory(player);
    } else {
      const invRes = await db.execute({
        sql: `SELECT inv.*, i.name, i.type, i.description, i.value, i.stat_bonus, i.icon, i.icon_url, i.rarity, i.equip_slot, i.use_effect, i.max_stack, i.allowed_heroes
              FROM inventory inv
              LEFT JOIN items i ON i.id = inv.item_id
              WHERE inv.character_id = ?
              ORDER BY inv.slot_index ASC`,
        args: [charId]
      });
      player.inventory = invRes.rows;
    }
    gameEngine.io?.to(socketId).emit("inventory_update", { inventory: player.inventory || [] });
  } catch (err) {
    console.warn("[Admin/Users] Erro ao sincronizar inventário ao vivo:", err.message);
  }
}

export function registerUsersRoutes(router, { gameEngine, checkAdminAuth }) {
  // 1. LISTAGEM & DASHBOARD DE CONTAS EM TEMPO REAL
  router.get("/users", checkAdminAuth, async (req, res) => {
    try {
      const page = Math.max(1, parseInt(req.query.page || "1", 10));
      const limit = Math.max(1, Math.min(100, parseInt(req.query.limit || "15", 10)));
      const search = (req.query.search || "").trim();
      const roleFilter = (req.query.role || "all").trim().toLowerCase();
      const statusFilter = (req.query.status || "all").trim().toLowerCase();
      const sortBy = (req.query.sort || "created_at").trim().toLowerCase();

      const liveByUser = new Map();
      if (gameEngine?.players) {
        for (const [sid, p] of gameEngine.players.entries()) {
          if (!p.userId) continue;
          const sock = gameEngine.io?.sockets?.sockets?.get(sid);
          const pingMs = Number(sock?.conn?.ping ?? p.pingMs ?? p.latencyMs ?? 0) || null;
          if (!liveByUser.has(p.userId)) {
            liveByUser.set(p.userId, {
              charId: p.charId || p.id,
              charName: p.name,
              mapId: p.mapId,
              level: p.level,
              pingMs
            });
          }
        }
      }

      // Estatísticas globais rápidas
      const statsRes = await db.execute(`
        SELECT
          COUNT(*) as total_users,
          SUM(CASE WHEN COALESCE(is_admin, 0) = 1 OR COALESCE(role, 'player') IN ('admin', 'gm') THEN 1 ELSE 0 END) as admins_gms,
          SUM(CASE WHEN COALESCE(is_banned, 0) = 1 THEN 1 ELSE 0 END) as banned_count,
          SUM(CASE WHEN COALESCE(vip_active, 0) = 1 AND COALESCE(vip_days_remaining, 0) > 0 THEN 1 ELSE 0 END) as vip_active_count
        FROM users
      `);
      const stRow = statsRes.rows[0] || {};

      let whereClauses = [];
      let args = [];

      if (search) {
        whereClauses.push(`(
          u.username LIKE ? OR u.email LIKE ? OR u.id LIKE ?
          OR EXISTS (SELECT 1 FROM characters c2 WHERE c2.user_id = u.id AND c2.name LIKE ?)
        )`);
        const s = `%${search}%`;
        args.push(s, s, s, s);
      }

      if (roleFilter === "admin") {
        whereClauses.push("(COALESCE(u.role, 'player') = 'admin' OR (u.is_admin = 1 AND COALESCE(u.role, 'player') != 'gm'))");
      } else if (roleFilter === "gm") {
        whereClauses.push("COALESCE(u.role, 'player') = 'gm'");
      } else if (roleFilter === "player" || roleFilter === "user") {
        whereClauses.push("COALESCE(u.is_admin, 0) = 0 AND COALESCE(u.role, 'player') = 'player'");
      }

      if (statusFilter === "banned") {
        whereClauses.push("COALESCE(u.is_banned, 0) = 1");
      } else if (statusFilter === "active") {
        whereClauses.push("COALESCE(u.is_banned, 0) = 0");
      } else if (statusFilter === "vip") {
        whereClauses.push("COALESCE(u.vip_active, 0) = 1 AND COALESCE(u.vip_days_remaining, 0) > 0");
      }

      const onlineUserIds = Array.from(liveByUser.keys());
      if (statusFilter === "online") {
        if (onlineUserIds.length === 0) {
          return res.json({
            ok: true,
            users: [],
            total: 0,
            page: 1,
            totalPages: 1,
            limit,
            stats: {
              totalUsers: Number(stRow.total_users || 0),
              onlineNow: 0,
              vipActive: Number(stRow.vip_active_count || 0),
              adminsAndGms: Number(stRow.admins_gms || 0),
              bannedCount: Number(stRow.banned_count || 0)
            }
          });
        }
        const ph = onlineUserIds.map(() => "?").join(",");
        whereClauses.push(`u.id IN (${ph})`);
        args.push(...onlineUserIds);
      } else if (statusFilter === "offline" && onlineUserIds.length > 0) {
        const ph = onlineUserIds.map(() => "?").join(",");
        whereClauses.push(`u.id NOT IN (${ph})`);
        args.push(...onlineUserIds);
      }

      const whereSql = whereClauses.length > 0 ? "WHERE " + whereClauses.join(" AND ") : "";
      const countRes = await db.execute({ sql: `SELECT COUNT(*) as total FROM users u ${whereSql}`, args: [...args] });
      const total = Number(countRes.rows[0]?.total || 0);
      const totalPages = Math.max(1, Math.ceil(total / limit));
      const offset = (page - 1) * limit;

      let orderSql = "u.created_at DESC";
      if (sortBy === "last_login") orderSql = "COALESCE(u.last_login, '') DESC, u.created_at DESC";
      else if (sortBy === "florins") orderSql = "COALESCE(u.florins, 0) DESC, u.created_at DESC";
      else if (sortBy === "level") orderSql = "COALESCE((SELECT MAX(c.level) FROM characters c WHERE c.user_id = u.id), 0) DESC, u.created_at DESC";
      else if (sortBy === "gold") orderSql = "COALESCE((SELECT SUM(c.gold) FROM characters c WHERE c.user_id = u.id), 0) DESC, u.created_at DESC";

      const usersRes = await db.execute({
        sql: `SELECT u.id, u.username, u.email, u.is_admin, COALESCE(u.role, CASE WHEN u.is_admin = 1 THEN 'admin' ELSE 'player' END) as role,
                     u.is_banned, u.ban_reason, u.ban_expires_at,
                     COALESCE(u.florins, 0) as florins, COALESCE(u.vip_active, 0) as vip_active, COALESCE(u.vip_days_remaining, 0) as vip_days_remaining,
                     u.created_at, u.last_login
              FROM users u
              ${whereSql}
              ORDER BY ${orderSql}
              LIMIT ? OFFSET ?`,
        args: [...args, limit, offset]
      });

      const userIds = usersRes.rows.map((u) => u.id);
      const charsByUser = {};
      if (userIds.length > 0) {
        const ph = userIds.map(() => "?").join(",");
        const charsRes = await db.execute({
          sql: `SELECT id, user_id, hero_id, name, level, experience, current_hp, max_hp, current_energy, max_energy, pos_x, pos_y, map_id, gold, is_online, flags
                FROM characters WHERE user_id IN (${ph}) ORDER BY level DESC, name ASC`,
          args: userIds
        });
        for (const c of charsRes.rows) {
          if (!charsByUser[c.user_id]) charsByUser[c.user_id] = [];
          charsByUser[c.user_id].push(c);
        }
      }

      const users = usersRes.rows.map((u) => {
        const live = liveByUser.get(u.id) || null;
        const chars = charsByUser[u.id] || [];
        return {
          ...u,
          is_online: live ? 1 : 0,
          live_map_id: live?.mapId || null,
          live_ping_ms: live?.pingMs || null,
          live_char_id: live?.charId || null,
          characters: chars,
          characters_count: chars.length
        };
      });

      res.json({
        ok: true,
        users,
        total,
        page,
        totalPages,
        limit,
        stats: {
          totalUsers: Number(stRow.total_users || 0),
          onlineNow: liveByUser.size,
          vipActive: Number(stRow.vip_active_count || 0),
          adminsAndGms: Number(stRow.admins_gms || 0),
          bannedCount: Number(stRow.banned_count || 0)
        }
      });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // 2. CRIAR NOVA CONTA PELO PAINEL
  router.post("/users", checkAdminAuth, async (req, res) => {
    try {
      const { username, email, password, role = "player", florins = 0, vip_days = 0 } = req.body;
      const cleanUser = String(username || "").trim();
      const cleanEmail = String(email || "").trim().toLowerCase();
      if (cleanUser.length < 3) return res.status(400).json({ ok: false, error: "Usuário deve ter ao menos 3 caracteres." });
      if (!cleanEmail.includes("@")) return res.status(400).json({ ok: false, error: "E-mail inválido." });
      if (!password || String(password).length < 4) return res.status(400).json({ ok: false, error: "Senha deve ter ao menos 4 caracteres." });

      const dup = await db.execute({
        sql: "SELECT id FROM users WHERE LOWER(username) = LOWER(?) OR LOWER(email) = LOWER(?) LIMIT 1",
        args: [cleanUser, cleanEmail]
      });
      if (dup.rows.length > 0) {
        return res.status(409).json({ ok: false, error: "Usuário ou e-mail já cadastrado." });
      }

      const id = crypto.randomUUID();
      const passwordHash = await AuthManager.hashPassword(String(password));
      const cleanRole = ["player", "gm", "admin"].includes(role) ? role : "player";
      const isAdmin = cleanRole === "admin" || cleanRole === "gm" ? 1 : 0;
      const cleanFlorins = Math.max(0, parseInt(florins || 0, 10) || 0);
      const cleanVipDays = Math.max(0, parseInt(vip_days || 0, 10) || 0);
      const vipActive = cleanVipDays > 0 ? 1 : 0;

      await db.execute({
        sql: `INSERT INTO users (id, username, password_hash, email, is_admin, role, is_banned, florins, vip_days_remaining, vip_active, email_verified)
              VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?, 1)`,
        args: [id, cleanUser, passwordHash, cleanEmail, isAdmin, cleanRole, cleanFlorins, cleanVipDays, vipActive]
      });

      await recordAdminAuditLog({
        req,
        action: "CREATE_USER",
        targetUserId: id,
        targetUsername: cleanUser,
        details: { email: cleanEmail, role: cleanRole, florins: cleanFlorins, vip_days: cleanVipDays }
      });

      res.json({ ok: true, user: { id, username: cleanUser, email: cleanEmail, role: cleanRole, florins: cleanFlorins, vip_days_remaining: cleanVipDays }, message: `Conta '${cleanUser}' criada com sucesso.` });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // 3. DETALHES COMPLETOS DA CONTA + AUDITORIA
  router.get("/users/:id", checkAdminAuth, async (req, res) => {
    try {
      const { id } = req.params;
      const uRes = await db.execute({
        sql: `SELECT id, username, email, is_admin, COALESCE(role, CASE WHEN is_admin = 1 THEN 'admin' ELSE 'player' END) as role,
                     is_banned, ban_reason, ban_expires_at,
                     COALESCE(florins, 0) as florins, COALESCE(vip_active, 0) as vip_active, COALESCE(vip_days_remaining, 0) as vip_days_remaining,
                     created_at, last_login
              FROM users WHERE id = ? LIMIT 1`,
        args: [id]
      });
      if (uRes.rows.length === 0) return res.status(404).json({ ok: false, error: "Usuário não encontrado." });

      const charsRes = await db.execute({
        sql: `SELECT id, user_id, hero_id, name, level, experience, current_hp, max_hp, current_energy, max_energy, pos_x, pos_y, map_id, gold, is_online, flags, created_at
              FROM characters WHERE user_id = ? ORDER BY level DESC, name ASC`,
        args: [id]
      });

      const logsRes = await db.execute({
        sql: `SELECT * FROM admin_audit_logs WHERE target_user_id = ? ORDER BY created_at DESC LIMIT 50`,
        args: [id]
      });

      const onlineList = findOnlinePlayersForUser(gameEngine, id);
      const user = {
        ...uRes.rows[0],
        is_online: onlineList.length > 0 ? 1 : 0,
        live_map_id: onlineList[0]?.player?.mapId || null
      };

      res.json({ ok: true, user, characters: charsRes.rows, audit_logs: logsRes.rows });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // 4. EDITAR DADOS DA CONTA & PRIVILÉGIOS
  router.put("/users/:id", checkAdminAuth, async (req, res) => {
    try {
      const { id } = req.params;
      const uRes = await db.execute({ sql: "SELECT * FROM users WHERE id = ? LIMIT 1", args: [id] });
      if (uRes.rows.length === 0) return res.status(404).json({ ok: false, error: "Usuário não encontrado." });
      const prev = uRes.rows[0];

      const cleanUser = req.body.username !== undefined ? String(req.body.username).trim() : prev.username;
      const cleanEmail = req.body.email !== undefined ? String(req.body.email).trim().toLowerCase() : prev.email;
      const nextRole = ["player", "gm", "admin"].includes(req.body.role) ? req.body.role : (prev.role || (prev.is_admin ? "admin" : "player"));
      const nextIsAdmin = nextRole === "admin" || nextRole === "gm" ? 1 : 0;

      if (cleanUser.length < 3) return res.status(400).json({ ok: false, error: "Usuário deve ter ao menos 3 caracteres." });
      if (!cleanEmail.includes("@")) return res.status(400).json({ ok: false, error: "E-mail inválido." });

      let passwordSql = "";
      const args = [cleanUser, cleanEmail, nextRole, nextIsAdmin];
      let pwdChanged = false;
      if (req.body.new_password && String(req.body.new_password).trim().length >= 4) {
        const hash = await AuthManager.hashPassword(String(req.body.new_password).trim());
        passwordSql = ", password_hash = ?, token_version = COALESCE(token_version, 1) + 1";
        args.push(hash);
        pwdChanged = true;
      } else if (nextIsAdmin !== Number(prev.is_admin || 0) || nextRole !== prev.role) {
        passwordSql = ", token_version = COALESCE(token_version, 1) + 1";
      }
      args.push(id);

      await db.execute({
        sql: `UPDATE users SET username = ?, email = ?, role = ?, is_admin = ?${passwordSql} WHERE id = ?`,
        args
      });

      AuthManager.invalidateSessionCache(id);
      if (pwdChanged || nextRole !== prev.role) {
        gameEngine?.disconnectUser?.(id, "Os dados/privilégios da sua conta foram atualizados pela administração.");
      }

      await recordAdminAuditLog({
        req,
        action: pwdChanged ? "RESET_PASSWORD" : "UPDATE_USER",
        targetUserId: id,
        targetUsername: cleanUser,
        details: {
          before: { username: prev.username, email: prev.email, role: prev.role || (prev.is_admin ? "admin" : "player") },
          after: { username: cleanUser, email: cleanEmail, role: nextRole, pwdChanged }
        }
      });

      res.json({ ok: true, message: "Dados da conta atualizados com sucesso." });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // 5. AJUSTAR FLORINS COM MOTIVO OBRIGATÓRIO
  router.post("/users/:id/adjust-florins", checkAdminAuth, async (req, res) => {
    try {
      const { id } = req.params;
      const { mode = "add", amount = 0, reason = "" } = req.body;
      const cleanReason = String(reason || "").trim();
      if (!cleanReason) return res.status(400).json({ ok: false, error: "Informe o motivo do ajuste de Florins para auditoria." });
      const val = Math.max(0, parseInt(amount, 10) || 0);

      const uRes = await db.execute({ sql: "SELECT id, username, COALESCE(florins, 0) as florins FROM users WHERE id = ? LIMIT 1", args: [id] });
      if (uRes.rows.length === 0) return res.status(404).json({ ok: false, error: "Usuário não encontrado." });
      const prev = Number(uRes.rows[0].florins || 0);
      let next = prev;
      if (mode === "set") next = val;
      else if (mode === "subtract") next = Math.max(0, prev - val);
      else next = prev + val;

      await db.execute({ sql: "UPDATE users SET florins = ? WHERE id = ?", args: [next, id] });

      for (const { socketId, player } of findOnlinePlayersForUser(gameEngine, id)) {
        player.florins = next;
        gameEngine.io?.to(socketId).emit("florins_updated", { florins: next });
      }

      await recordAdminAuditLog({
        req,
        action: "ADJUST_FLORINS",
        targetUserId: id,
        targetUsername: uRes.rows[0].username,
        details: { mode, amount: val, before: prev, after: next, reason: cleanReason }
      });

      res.json({ ok: true, florins: next, message: `Florins atualizados: ${prev} -> ${next}` });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // 6. AJUSTAR VIP (DIAS OU DATA)
  router.post("/users/:id/adjust-vip", checkAdminAuth, async (req, res) => {
    try {
      const { id } = req.params;
      const { mode = "add_days", days = 0, expires_at = null, reason = "Ajuste administrativo" } = req.body;
      const uRes = await db.execute({
        sql: "SELECT id, username, COALESCE(vip_days_remaining, 0) as vip_days_remaining, COALESCE(vip_active, 0) as vip_active FROM users WHERE id = ? LIMIT 1",
        args: [id]
      });
      if (uRes.rows.length === 0) return res.status(404).json({ ok: false, error: "Usuário não encontrado." });
      const prevDays = Number(uRes.rows[0].vip_days_remaining || 0);
      let nextDays = prevDays;

      if (mode === "set_date" && expires_at) {
        const diffMs = new Date(expires_at).getTime() - Date.now();
        nextDays = Math.max(0, Math.ceil(diffMs / 86400000));
      } else if (mode === "set_days") {
        nextDays = Math.max(0, parseInt(days, 10) || 0);
      } else if (mode === "remove_days") {
        nextDays = Math.max(0, prevDays - Math.max(0, parseInt(days, 10) || 0));
      } else {
        nextDays = prevDays + Math.max(0, parseInt(days, 10) || 0);
      }
      const nextActive = nextDays > 0 ? 1 : 0;

      await db.execute({
        sql: "UPDATE users SET vip_days_remaining = ?, vip_active = ? WHERE id = ?",
        args: [nextDays, nextActive, id]
      });

      for (const { socketId, player } of findOnlinePlayersForUser(gameEngine, id)) {
        player.vipActive = nextActive === 1;
        player.vipDaysRemaining = nextDays;
        gameEngine.io?.to(socketId).emit("vip_status_updated", { vip_active: nextActive, vip_days_remaining: nextDays });
      }

      await recordAdminAuditLog({
        req,
        action: "ADJUST_VIP",
        targetUserId: id,
        targetUsername: uRes.rows[0].username,
        details: { mode, before_days: prevDays, after_days: nextDays, vip_active: nextActive, reason: String(reason || "") }
      });

      res.json({ ok: true, vip_days_remaining: nextDays, vip_active: nextActive, message: `VIP atualizado: ${nextDays} dia(s) (${nextActive ? "Ativo" : "Inativo"})` });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // 7. BANIR / DESBANIR (COM MOTIVO E DURAÇÃO)
  router.post("/users/:id/ban", checkAdminAuth, async (req, res) => {
    try {
      const { id } = req.params;
      const { banned = true, reason = "", duration_hours = 0 } = req.body;
      const uRes = await db.execute({ sql: "SELECT id, username, is_banned FROM users WHERE id = ? LIMIT 1", args: [id] });
      if (uRes.rows.length === 0) return res.status(404).json({ ok: false, error: "Usuário não encontrado." });

      const newBanned = banned ? 1 : 0;
      const hours = Number(duration_hours || 0);
      const expiresAt = newBanned && hours > 0 ? new Date(Date.now() + hours * 3600000).toISOString() : null;
      const cleanReason = newBanned ? String(reason || "Violação das regras do servidor").trim() : null;

      await db.execute({
        sql: "UPDATE users SET is_banned = ?, ban_reason = ?, ban_expires_at = ?, token_version = COALESCE(token_version, 1) + 1 WHERE id = ?",
        args: [newBanned, cleanReason, expiresAt, id]
      });
      AuthManager.invalidateSessionCache(id);
      if (newBanned === 1) {
        gameEngine?.disconnectUser?.(id, `Sua conta foi banida: ${cleanReason}`);
      }

      await recordAdminAuditLog({
        req,
        action: newBanned ? "BAN_USER" : "UNBAN_USER",
        targetUserId: id,
        targetUsername: uRes.rows[0].username,
        details: { reason: cleanReason, duration_hours: hours || "permanente", expires_at: expiresAt }
      });

      res.json({ ok: true, is_banned: newBanned, message: newBanned ? "Usuário banido e desconectado." : "Banimento removido." });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // Retrocompatibilidade toggle-ban / toggle-admin
  router.post("/users/:id/toggle-ban", checkAdminAuth, async (req, res) => {
    try {
      const { id } = req.params;
      const uRes = await db.execute({ sql: "SELECT id, is_banned, username FROM users WHERE id = ?", args: [id] });
      if (uRes.rows.length === 0) return res.status(404).json({ ok: false, error: "Usuário não encontrado." });
      const newBanned = uRes.rows[0].is_banned ? 0 : 1;
      await db.execute({ sql: "UPDATE users SET is_banned = ?, token_version = COALESCE(token_version, 1) + 1 WHERE id = ?", args: [newBanned, id] });
      AuthManager.invalidateSessionCache(id);
      if (newBanned === 1) gameEngine?.disconnectUser?.(id, "Sua conta foi banida pela administração.");
      await recordAdminAuditLog({ req, action: newBanned ? "BAN_USER" : "UNBAN_USER", targetUserId: id, targetUsername: uRes.rows[0].username, details: { quickToggle: true } });
      res.json({ ok: true, is_banned: newBanned, message: newBanned ? "Usuário banido." : "Banimento removido." });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // 8. KICKAR JOGADOR ONLINE
  router.post("/users/:id/kick", checkAdminAuth, async (req, res) => {
    try {
      const { id } = req.params;
      const reason = String(req.body?.reason || "Você foi desconectado pela administração.").trim();
      const uRes = await db.execute({ sql: "SELECT id, username FROM users WHERE id = ? LIMIT 1", args: [id] });
      if (uRes.rows.length === 0) return res.status(404).json({ ok: false, error: "Usuário não encontrado." });

      const online = findOnlinePlayersForUser(gameEngine, id);
      if (online.length === 0) return res.status(400).json({ ok: false, error: "Usuário não está online no momento." });

      gameEngine?.disconnectUser?.(id, reason);
      await recordAdminAuditLog({ req, action: "KICK_USER", targetUserId: id, targetUsername: uRes.rows[0].username, details: { reason } });

      res.json({ ok: true, message: `Jogador '${uRes.rows[0].username}' desconectado.` });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // 9. WHISPER DE SISTEMA AO VIVO
  router.post("/users/:id/whisper", checkAdminAuth, async (req, res) => {
    try {
      const { id } = req.params;
      const msg = String(req.body?.message || "").trim();
      if (!msg) return res.status(400).json({ ok: false, error: "Mensagem vazia." });
      const online = findOnlinePlayersForUser(gameEngine, id);
      if (online.length === 0) return res.status(400).json({ ok: false, error: "Usuário está offline." });

      for (const { socketId } of online) {
        gameEngine.io?.to(socketId).emit("system_event", { category: "system", text: `📢 [Administração]: ${msg}` });
      }
      await recordAdminAuditLog({ req, action: "WHISPER_USER", targetUserId: id, details: { message: msg } });
      res.json({ ok: true, message: "Mensagem enviada em tempo real." });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // 10. REDEFINIR SENHA
  router.post("/users/:id/reset-password", checkAdminAuth, async (req, res) => {
    try {
      const { id } = req.params;
      const newPwd = String(req.body?.new_password || "").trim();
      if (newPwd.length < 4) return res.status(400).json({ ok: false, error: "A nova senha deve ter no mínimo 4 caracteres." });
      const uRes = await db.execute({ sql: "SELECT id, username FROM users WHERE id = ? LIMIT 1", args: [id] });
      if (uRes.rows.length === 0) return res.status(404).json({ ok: false, error: "Usuário não encontrado." });

      const hash = await AuthManager.hashPassword(newPwd);
      await db.execute({ sql: "UPDATE users SET password_hash = ?, token_version = COALESCE(token_version, 1) + 1 WHERE id = ?", args: [hash, id] });
      AuthManager.invalidateSessionCache(id);
      gameEngine?.disconnectUser?.(id, "Sua senha foi redefinida pela administração. Faça login novamente.");

      await recordAdminAuditLog({ req, action: "RESET_PASSWORD", targetUserId: id, targetUsername: uRes.rows[0].username, details: {} });
      res.json({ ok: true, message: "Senha redefinida e sessões revogadas com sucesso." });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // 11. EXCLUIR CONTA (COM DUPLA CONFIRMAÇÃO)
  router.delete("/users/:id", checkAdminAuth, async (req, res) => {
    try {
      const { id } = req.params;
      if (req.adminUser?.userId && req.adminUser.userId === id) {
        return res.status(400).json({ ok: false, error: "Você não pode excluir a própria conta administrativa." });
      }
      const uRes = await db.execute({ sql: "SELECT id, username, is_admin FROM users WHERE id = ? LIMIT 1", args: [id] });
      if (uRes.rows.length === 0) return res.status(404).json({ ok: false, error: "Usuário não encontrado." });
      if (Number(uRes.rows[0].is_admin || 0) === 1) {
        return res.status(403).json({ ok: false, error: "Não é permitido excluir uma conta de administrador." });
      }

      AuthManager.invalidateSessionCache(id);
      for (const { socketId } of findOnlinePlayersForUser(gameEngine, id)) {
        await gameEngine.removePlayer(socketId).catch(() => {});
      }
      gameEngine?.disconnectUser?.(id, "Sua conta foi excluída pela administração.");

      await db.batch([
        { sql: "DELETE FROM inventory WHERE character_id IN (SELECT id FROM characters WHERE user_id = ?)", args: [id] },
        { sql: "DELETE FROM character_quests WHERE character_id IN (SELECT id FROM characters WHERE user_id = ?)", args: [id] },
        { sql: "DELETE FROM mail WHERE to_character_id IN (SELECT id FROM characters WHERE user_id = ?)", args: [id] },
        { sql: "DELETE FROM characters WHERE user_id = ?", args: [id] },
        { sql: "DELETE FROM users WHERE id = ?", args: [id] }
      ], "write");

      await recordAdminAuditLog({
        req,
        action: "DELETE_USER",
        targetUserId: id,
        targetUsername: uRes.rows[0].username,
        details: { deleted: true }
      });

      res.json({ ok: true, message: `Conta '${uRes.rows[0].username}' excluída permanentemente.` });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // 12. CRIAR PERSONAGEM PARA UMA CONTA
  router.post("/users/:id/characters", checkAdminAuth, async (req, res) => {
    try {
      const { id } = req.params;
      const { name, hero_id = "geralt", level = 1, gold = 0, map_id = "pomarbranco" } = req.body;
      const cleanName = String(name || "").trim();
      if (cleanName.length < 2) return res.status(400).json({ ok: false, error: "Nome do personagem muito curto." });

      const uRes = await db.execute({ sql: "SELECT id, username FROM users WHERE id = ? LIMIT 1", args: [id] });
      if (uRes.rows.length === 0) return res.status(404).json({ ok: false, error: "Usuário não encontrado." });

      const hRes = await db.execute({ sql: "SELECT * FROM hero_classes WHERE id = ? LIMIT 1", args: [hero_id] });
      const hc = hRes.rows[0] || { base_hp: 250, base_energy: 100 };
      const charId = crypto.randomUUID();
      const lv = Math.max(1, Math.min(150, parseInt(level, 10) || 1));
      const cleanGold = Math.max(0, parseInt(gold, 10) || 0);

      await db.execute({
        sql: `INSERT INTO characters (id, user_id, hero_id, name, level, experience, current_hp, max_hp, current_energy, max_energy, pos_x, pos_y, map_id, gold, is_online, flags)
              VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?, ?, 240, 260, ?, ?, 0, '{}')`,
        args: [charId, id, hero_id, cleanName, lv, hc.base_hp || 250, hc.base_hp || 250, hc.base_energy || 100, hc.base_energy || 100, map_id, cleanGold]
      });

      await recordAdminAuditLog({
        req,
        action: "CREATE_CHARACTER",
        targetUserId: id,
        targetUsername: uRes.rows[0].username,
        details: { charId, name: cleanName, hero_id, level: lv, gold: cleanGold, map_id }
      });

      res.json({ ok: true, charId, message: `Personagem '${cleanName}' criado.` });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // 13. ATUALIZAR / TELEPORTAR PERSONAGEM (BANCO + TEMPO REAL)
  router.put("/characters/:charId", checkAdminAuth, async (req, res) => {
    try {
      const { charId } = req.params;
      const cRes = await db.execute({
        sql: `SELECT c.*, u.username FROM characters c LEFT JOIN users u ON u.id = c.user_id WHERE c.id = ? LIMIT 1`,
        args: [charId]
      });
      if (cRes.rows.length === 0) return res.status(404).json({ ok: false, error: "Personagem não encontrado." });
      const prev = cRes.rows[0];

      let flagsObj = {};
      try { flagsObj = prev.flags ? JSON.parse(prev.flags) : {}; } catch {}

      let nextName = req.body.name !== undefined ? String(req.body.name).trim() : prev.name;
      let nextHero = req.body.hero_id !== undefined ? String(req.body.hero_id).trim() : prev.hero_id;
      let nextLevel = req.body.level !== undefined ? Math.max(1, Math.min(150, parseInt(req.body.level, 10) || 1)) : Number(prev.level || 1);
      let nextExp = req.body.experience !== undefined ? Math.max(0, parseInt(req.body.experience, 10) || 0) : Number(prev.experience || 0);
      let nextGold = req.body.gold !== undefined ? Math.max(0, parseInt(req.body.gold, 10) || 0) : Number(prev.gold || 0);
      let nextMap = req.body.map_id !== undefined ? String(req.body.map_id).trim() : prev.map_id;
      let nextX = req.body.pos_x !== undefined ? Number(req.body.pos_x) : Number(prev.pos_x || 240);
      let nextY = req.body.pos_y !== undefined ? Number(req.body.pos_y) : Number(prev.pos_y || 260);
      let nextHp = req.body.current_hp !== undefined ? Math.max(1, parseInt(req.body.current_hp, 10) || 1) : Number(prev.current_hp || prev.max_hp || 250);
      let nextEnergy = req.body.current_energy !== undefined ? Math.max(0, parseInt(req.body.current_energy, 10) || 0) : Number(prev.current_energy || prev.max_energy || 100);

      if (req.body.attribute_points !== undefined) flagsObj.attributePoints = Math.max(0, parseInt(req.body.attribute_points, 10) || 0);
      if (req.body.talent_points !== undefined) flagsObj.talentPoints = Math.max(0, parseInt(req.body.talent_points, 10) || 0);

      const quick = req.body.quick_action;
      if (quick === "heal_full") {
        nextHp = Number(prev.max_hp || 250);
        nextEnergy = Number(prev.max_energy || 100);
      } else if (quick === "unstuck_pomar") {
        nextMap = "pomarbranco";
        nextX = 240;
        nextY = 260;
      } else if (quick === "reset_points") {
        flagsObj.attributePoints = 0;
        flagsObj.talentPoints = 0;
        flagsObj.spentAttributes = {};
      }

      flagsObj.max_unlocked_level = nextLevel;
      await db.execute({
        sql: `UPDATE characters
              SET name = ?, hero_id = ?, level = ?, experience = ?, gold = ?,
                  current_hp = ?, current_energy = ?, map_id = ?, pos_x = ?, pos_y = ?, flags = ?, updated_at = CURRENT_TIMESTAMP
              WHERE id = ?`,
        args: [nextName, nextHero, nextLevel, nextExp, nextGold, nextHp, nextEnergy, nextMap, nextX, nextY, JSON.stringify(flagsObj), charId]
      });

      const isTeleport = Boolean(req.body.teleport || quick === "unstuck_pomar" || nextMap !== prev.map_id);
      const online = findOnlinePlayerByCharId(gameEngine, charId);
      if (online) {
        const { socketId, player } = online;
        player.name = nextName;
        player.heroId = nextHero;
        player.gold = nextGold;
        player.hp = nextHp;
        player.energy = nextEnergy;
        player.flags = flagsObj;
        await syncCharacterProgression(charId, nextLevel, {
          livePlayer: player,
          io: gameEngine.io,
          exp: nextExp,
          healFull: quick === "heal_full"
        });

        if (isTeleport && typeof gameEngine.transferPlayerToMap === "function" && nextMap !== player.mapId) {
          await gameEngine.transferPlayerToMap(socketId, nextMap, nextX, nextY).catch(() => {});
        } else if (isTeleport) {
          player.x = nextX;
          player.y = nextY;
          gameEngine.io?.to(socketId).emit("player_teleported", { mapId: nextMap, x: nextX, y: nextY });
        }
      }

      await recordAdminAuditLog({
        req,
        action: isTeleport ? "TELEPORT_CHARACTER" : "UPDATE_CHARACTER",
        targetUserId: prev.user_id,
        targetUsername: prev.username,
        details: {
          charId,
          charName: nextName,
          quick_action: quick || null,
          before: { level: prev.level, gold: prev.gold, map_id: prev.map_id, pos_x: prev.pos_x, pos_y: prev.pos_y },
          after: { level: nextLevel, gold: nextGold, map_id: nextMap, pos_x: nextX, pos_y: nextY }
        }
      });

      res.json({ ok: true, message: isTeleport ? `Personagem '${nextName}' teleportado para ${nextMap} (${nextX}, ${nextY}).` : `Personagem '${nextName}' atualizado.` });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // 14. REMOVER PERSONAGEM
  router.delete("/characters/:charId", checkAdminAuth, async (req, res) => {
    try {
      const { charId } = req.params;
      const cRes = await db.execute({
        sql: `SELECT c.id, c.user_id, c.name, u.username FROM characters c LEFT JOIN users u ON u.id = c.user_id WHERE c.id = ? LIMIT 1`,
        args: [charId]
      });
      if (cRes.rows.length === 0) return res.status(404).json({ ok: false, error: "Personagem não encontrado." });
      const ch = cRes.rows[0];

      const online = findOnlinePlayerByCharId(gameEngine, charId);
      if (online) {
        await gameEngine.removePlayer(online.socketId).catch(() => {});
        gameEngine.io?.to(online.socketId).disconnect(true);
      }

      await db.batch([
        { sql: "DELETE FROM inventory WHERE character_id = ?", args: [charId] },
        { sql: "DELETE FROM character_quests WHERE character_id = ?", args: [charId] },
        { sql: "DELETE FROM mail WHERE to_character_id = ?", args: [charId] },
        { sql: "DELETE FROM characters WHERE id = ?", args: [charId] }
      ], "write");

      await recordAdminAuditLog({
        req,
        action: "DELETE_CHARACTER",
        targetUserId: ch.user_id,
        targetUsername: ch.username,
        details: { charId, charName: ch.name }
      });

      res.json({ ok: true, message: `Personagem '${ch.name}' removido.` });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // 15. INVENTÁRIO DO PERSONAGEM
  router.get("/characters/:charId/inventory", checkAdminAuth, async (req, res) => {
    try {
      const { charId } = req.params;
      const invRes = await db.execute({
        sql: `SELECT inv.*, i.name, i.type, i.rarity, i.icon, i.icon_url, i.equip_slot, i.max_stack
              FROM inventory inv
              LEFT JOIN items i ON i.id = inv.item_id
              WHERE inv.character_id = ?
              ORDER BY inv.equipped DESC, inv.slot_index ASC`,
        args: [charId]
      });
      res.json({ ok: true, inventory: invRes.rows });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // 16. ADICIONAR ITEM AO INVENTÁRIO
  router.post("/characters/:charId/inventory/give", checkAdminAuth, async (req, res) => {
    try {
      const { charId } = req.params;
      const { item_id, quantity = 1 } = req.body;
      const qty = Math.max(1, parseInt(quantity, 10) || 1);

      const cRes = await db.execute({
        sql: "SELECT c.id, c.user_id, c.name, u.username FROM characters c LEFT JOIN users u ON u.id = c.user_id WHERE c.id = ? LIMIT 1",
        args: [charId]
      });
      if (cRes.rows.length === 0) return res.status(404).json({ ok: false, error: "Personagem não encontrado." });

      const itemRes = await db.execute({ sql: "SELECT id, name, max_stack, max_durability FROM items WHERE id = ? LIMIT 1", args: [item_id] });
      if (itemRes.rows.length === 0) return res.status(404).json({ ok: false, error: "Item não encontrado no catálogo." });
      const item = itemRes.rows[0];
      const maxStack = Number(item.max_stack || 1);

      let invId = null;
      if (maxStack > 1) {
        const existing = await db.execute({
          sql: "SELECT id, quantity FROM inventory WHERE character_id = ? AND item_id = ? AND COALESCE(equipped, 0) = 0 LIMIT 1",
          args: [charId, item.id]
        });
        if (existing.rows.length > 0) {
          invId = existing.rows[0].id;
          const newQty = Number(existing.rows[0].quantity || 0) + qty;
          await db.execute({ sql: "UPDATE inventory SET quantity = ? WHERE id = ?", args: [newQty, invId] });
        }
      }

      if (!invId) {
        invId = crypto.randomUUID();
        const slotRes = await db.execute({ sql: "SELECT COALESCE(MAX(slot_index), -1) + 1 as next_slot FROM inventory WHERE character_id = ?", args: [charId] });
        const nextSlot = Number(slotRes.rows[0]?.next_slot || 0);
        const dur = Number(item.max_durability || 0);
        await db.execute({
          sql: `INSERT INTO inventory (id, character_id, item_id, slot_index, quantity, equipped, durability, max_durability, upgrade_level)
                VALUES (?, ?, ?, ?, ?, 0, ?, ?, 0)`,
          args: [invId, charId, item.id, nextSlot, qty, dur, dur]
        });
      }

      await syncLiveInventory(gameEngine, charId);

      await recordAdminAuditLog({
        req,
        action: "GIVE_ITEM",
        targetUserId: cRes.rows[0].user_id,
        targetUsername: cRes.rows[0].username,
        details: { charId, charName: cRes.rows[0].name, item_id: item.id, item_name: item.name, quantity: qty }
      });

      res.json({ ok: true, invId, message: `${qty}x ${item.name} adicionado ao inventário de ${cRes.rows[0].name}.` });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // 17. EDITAR QUANTIDADE DE ITEM NO INVENTÁRIO
  router.put("/characters/:charId/inventory/:invId", checkAdminAuth, async (req, res) => {
    try {
      const { charId, invId } = req.params;
      const qty = Math.max(1, parseInt(req.body?.quantity, 10) || 1);
      const rowRes = await db.execute({
        sql: `SELECT inv.item_id, inv.quantity, c.user_id, c.name as char_name, u.username
              FROM inventory inv
              LEFT JOIN characters c ON c.id = inv.character_id
              LEFT JOIN users u ON u.id = c.user_id
              WHERE inv.id = ? AND inv.character_id = ? LIMIT 1`,
        args: [invId, charId]
      });
      if (rowRes.rows.length === 0) return res.status(404).json({ ok: false, error: "Item no inventário não encontrado." });

      await db.execute({ sql: "UPDATE inventory SET quantity = ? WHERE id = ? AND character_id = ?", args: [qty, invId, charId] });
      await syncLiveInventory(gameEngine, charId);

      await recordAdminAuditLog({
        req,
        action: "UPDATE_ITEM",
        targetUserId: rowRes.rows[0].user_id,
        targetUsername: rowRes.rows[0].username,
        details: { charId, invId, item_id: rowRes.rows[0].item_id, before_qty: rowRes.rows[0].quantity, after_qty: qty }
      });

      res.json({ ok: true, message: "Quantidade atualizada." });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // 18. REMOVER ITEM DO INVENTÁRIO
  router.delete("/characters/:charId/inventory/:invId", checkAdminAuth, async (req, res) => {
    try {
      const { charId, invId } = req.params;
      const rowRes = await db.execute({
        sql: `SELECT inv.item_id, inv.quantity, c.user_id, c.name as char_name, u.username
              FROM inventory inv
              LEFT JOIN characters c ON c.id = inv.character_id
              LEFT JOIN users u ON u.id = c.user_id
              WHERE inv.id = ? AND inv.character_id = ? LIMIT 1`,
        args: [invId, charId]
      });
      if (rowRes.rows.length === 0) return res.status(404).json({ ok: false, error: "Item no inventário não encontrado." });

      await db.execute({ sql: "DELETE FROM inventory WHERE id = ? AND character_id = ?", args: [invId, charId] });
      await syncLiveInventory(gameEngine, charId);

      await recordAdminAuditLog({
        req,
        action: "REMOVE_ITEM",
        targetUserId: rowRes.rows[0].user_id,
        targetUsername: rowRes.rows[0].username,
        details: { charId, invId, item_id: rowRes.rows[0].item_id, quantity: rowRes.rows[0].quantity }
      });

      res.json({ ok: true, message: "Item removido do inventário." });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // 19. LOG GERAL DE AUDITORIA ADMINISTRATIVA
  router.get("/audit-logs", checkAdminAuth, async (req, res) => {
    try {
      const page = Math.max(1, parseInt(req.query.page || "1", 10));
      const limit = Math.max(1, Math.min(100, parseInt(req.query.limit || "30", 10)));
      const search = (req.query.search || "").trim();
      const actionFilter = (req.query.action || "all").trim();
      const userId = (req.query.user_id || "").trim();

      const where = [];
      const args = [];
      if (userId) {
        where.push("target_user_id = ?");
        args.push(userId);
      }
      if (actionFilter && actionFilter !== "all") {
        where.push("action = ?");
        args.push(actionFilter);
      }
      if (search) {
        where.push("(target_username LIKE ? OR target_user_id LIKE ? OR admin_actor LIKE ? OR details_json LIKE ?)");
        const s = `%${search}%`;
        args.push(s, s, s, s);
      }
      const whereSql = where.length > 0 ? "WHERE " + where.join(" AND ") : "";
      const cRes = await db.execute({ sql: `SELECT COUNT(*) as total FROM admin_audit_logs ${whereSql}`, args });
      const total = Number(cRes.rows[0]?.total || 0);
      const offset = (page - 1) * limit;

      const lRes = await db.execute({
        sql: `SELECT * FROM admin_audit_logs ${whereSql} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
        args: [...args, limit, offset]
      });
      res.json({ ok: true, logs: lRes.rows, total, page, totalPages: Math.max(1, Math.ceil(total / limit)) });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // RESET GLOBAL DE CONTAS (WIPE TOTAL)
  router.post("/users/reset-all", checkAdminAuth, async (req, res) => {
    try {
      const { mode, confirmText } = req.body || {};
      if (confirmText !== "RESETAR TUDO") {
        return res.status(400).json({ ok: false, error: "Confirmação inválida. Digite exatamente RESETAR TUDO." });
      }
      if (mode !== "reset_keep_logins" && mode !== "wipe_non_admins") {
        return res.status(400).json({ ok: false, error: "Modo de reset inválido." });
      }

      // 1. Notifica e desconecta todos os jogadores em memória antes da transação para evitar save-back obsoleto
      let disconnectedPlayers = 0;
      const connectedEntries = gameEngine?.players ? Array.from(gameEngine.players.entries()) : [];
      for (const [sid] of connectedEntries) {
        disconnectedPlayers += 1;
        try {
          const sock = gameEngine.io?.sockets?.sockets?.get(sid);
          if (sock) {
            sock.emit("force_relogin", {
              reason: "O servidor executou um reset de contas. Faça login novamente."
            });
            sock.disconnect(true);
          }
        } catch {}
      }
      if (gameEngine?.players?.clear) gameEngine.players.clear();
      if (gameEngine?.partyManager?.parties?.clear) gameEngine.partyManager.parties.clear();
      if (gameEngine?.partyManager?.invites?.clear) gameEngine.partyManager.invites.clear();
      if (gameEngine?.combatSystem?.cooldowns?.clear) gameEngine.combatSystem.cooldowns.clear();
      if (gameEngine?.bestiaryKillsCache?.clear) gameEngine.bestiaryKillsCache.clear();
      if (gameEngine?.escortSheep?.clear) gameEngine.escortSheep.clear();
      if (gameEngine?.drakkarLobby?.rooms?.clear) {
        gameEngine.drakkarLobby.rooms.clear();
        if (gameEngine.drakkarLobby.playerRoom?.clear) gameEngine.drakkarLobby.playerRoom.clear();
      }
      if (gameEngine?.arenaManager) {
        if (gameEngine.arenaManager.activeMatch) gameEngine.arenaManager.activeMatch = null;
        if (gameEngine.arenaManager.queue?.clear) gameEngine.arenaManager.queue.clear();
      }

      // 2. Transação atômica SQLite em TODAS as tabelas de progresso de jogadores
      const tablesToClear = [
        "inventory",
        "character_switches",
        "character_variables",
        "character_quests",
        "friends",
        "mail",
        "market_bids",
        "market_watchlist",
        "market_listings",
        "player_bestiary_kills",
        "player_skins",
        "player_unlocked_vip_heroes",
        "pvp_pass_purchases",
        "pvp_coliseum_stats",
        "vip_payment_requests",
        "characters"
      ];

      const clearedTables = [];
      let deletedNonAdminUsers = 0;
      const tx = await db.transaction("write");
      try {
        for (const tbl of tablesToClear) {
          const exists = await tx.execute({
            sql: "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?",
            args: [tbl]
          });
          if (exists.rows?.length > 0) {
            await tx.execute(`DELETE FROM ${tbl}`);
            clearedTables.push(tbl);
          }
        }

        const voucherExists = await tx.execute("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'vip_vouchers'");
        if (voucherExists.rows?.length > 0) {
          await tx.execute("UPDATE vip_vouchers SET used_by = NULL, used_at = NULL");
          clearedTables.push("vip_vouchers (reset)");
        }

        if (mode === "wipe_non_admins") {
          const delUsers = await tx.execute(
            "DELETE FROM users WHERE COALESCE(is_admin, 0) = 0 AND LOWER(COALESCE(role, 'player')) NOT IN ('admin', 'gm')"
          );
          deletedNonAdminUsers = Number(delUsers.rowsAffected || 0);
        }

        await tx.execute(
          `UPDATE users
           SET florins = 0,
               vip_days_remaining = 0,
               vip_active = 0,
               vip_last_deducted_date = NULL,
               exp_booster_expires_at = NULL,
               gold_booster_expires_at = NULL`
        );
        clearedTables.push("users (progress reset)");

        await tx.commit();
      } catch (txErr) {
        try { await tx.rollback(); } catch {}
        throw txErr;
      }

      await recordAdminAuditLog({
        req,
        action: "WIPE_ALL_ACCOUNTS",
        details: { mode, clearedTables, deletedNonAdminUsers, disconnectedPlayers }
      });

      res.json({
        ok: true,
        mode,
        clearedTables,
        deletedNonAdminUsers,
        disconnectedPlayers,
        message: mode === "wipe_non_admins"
          ? `Wipe concluído: ${deletedNonAdminUsers} contas não-ADM removidas e todo o progresso zerado.`
          : "Reset concluído: todo o progresso de todas as contas foi zerado (logins/senhas preservados)."
      });
    } catch (err) {
      console.error("[Admin/Users ResetAll]", err);
      res.status(500).json({ ok: false, error: err.message });
    }
  });
}
