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

  // Correção Final (Item 6): Configurações do Servidor (game_settings) com validação de tipo/faixa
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
      // Inclui quaisquer outras chaves existentes no banco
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

  // Correção Final (Item 6): Leitura de inventário e correio de um personagem (somente leitura)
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
