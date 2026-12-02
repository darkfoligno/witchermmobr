import { db } from "../../db/client.js";
import { gameData } from "../../game/GameData.js";
import { AuthManager } from "../../network/auth.js";
import { exportDatabaseBackupJson } from "../../../scripts/backup_json.mjs";

export function registerSystemRoutes(router, { gameEngine, checkAdminAuth }) {
  // Fase 3 (Item 3.6): Rotas de consulta de auditoria e CRUD de game_events
  router.get("/audit-logs", checkAdminAuth, async (_req, res) => {
    try {
      const rs = await db.execute("SELECT * FROM admin_audit_log ORDER BY created_at DESC LIMIT 100");
      res.json({ ok: true, logs: rs.rows });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });


  // =========================================================================
  // 3. CONTROLE DE USUÁRIOS E CONTAS (USER MANAGEMENT)
  // =========================================================================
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


  // 7. SEGURANÇA & AUDITORIA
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


  // 15. RECARREGAR CACHE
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
