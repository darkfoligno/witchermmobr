import fs from "fs";
import path from "path";
import crypto from "crypto";
import { db, isLocalSqliteMode, runLocalSqliteBackup } from "../../db/client.js";
import { gameData } from "../../game/GameData.js";
import { AuthManager } from "../../network/auth.js";
import { exportDatabaseBackupJson } from "../../../scripts/backup_json.mjs";
import { scheduleRestart, cancelRestart, getRestartState } from "../../game/restartCoordinator.js";
import { getServerStatus, setServerStatus } from "../../game/serverStatus.js";
import { Player, getHeroEnergyRole } from "../../game/Player.js";
import { Monster } from "../../game/Monster.js";
import { evaluateSafeFormula } from "../../security/formulaParser.js";
import { getHeroBothStances } from "../../game/data/HeroStances.js";

export function registerSystemRoutes(router, { gameEngine, checkAdminAuth }) {
  router.get("/backup-db", checkAdminAuth, async (_req, res) => {
    try {
      const backupsDir = path.resolve(process.cwd(), "database", "backups");
      fs.mkdirSync(backupsDir, { recursive: true });
      let latest = fs.readdirSync(backupsDir)
        .filter((f) => /^local_\d{8}_\d{4}\.db$/i.test(f))
        .map((f) => ({ name: f, fullPath: path.join(backupsDir, f), mtime: fs.statSync(path.join(backupsDir, f)).mtimeMs }))
        .sort((a, b) => b.mtime - a.mtime)[0];
      if (!latest && isLocalSqliteMode) {
        const created = await runLocalSqliteBackup(5);
        if (!created.skipped) {
          latest = { name: created.file, fullPath: created.path };
        }
      }
      if (!latest) {
        const fallbackDb = path.resolve(process.cwd(), "database", "local.db");
        if (fs.existsSync(fallbackDb)) {
          return res.download(fallbackDb, "local.db");
        }
        return res.status(404).json({ ok: false, error: "Nenhum backup local encontrado." });
      }
      return res.download(latest.fullPath, latest.name);
    } catch (err) {
      return res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.post("/backup-db", checkAdminAuth, async (_req, res) => {
    try {
      const result = await runLocalSqliteBackup(5);
      return res.json({ ok: true, ...result });
    } catch (err) {
      return res.status(500).json({ ok: false, error: err.message });
    }
  });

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
        sql: "UPDATE users SET is_admin = ?, token_version = COALESCE(token_version, 1) + 1 WHERE id = ?",
        args: [newAdmin, id]
      });
      AuthManager.invalidateSessionCache(id);
      if (gameEngine?.disconnectUser) {
        gameEngine.disconnectUser(id, "Seus privilégios administrativos foram alterados. Faça login novamente.");
      }

      res.json({ ok: true, is_admin: newAdmin, message: newAdmin ? "Privilégio de Administrador concedido." : "Privilégio de Administrador revogado." });
    } catch (err) {
      console.error("[Admin/Users] Erro em toggle-admin:", err.message);
      res.status(500).json({ ok: false, error: "Erro interno ao alterar privilégios." });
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
      if (req.adminUser?.userId && req.adminUser.userId === id) {
        return res.status(400).json({ ok: false, error: "Você não pode excluir a própria conta administrativa." });
      }
      const uRes = await db.execute({ sql: "SELECT id, is_admin FROM users WHERE id = ? LIMIT 1", args: [id] });
      if (uRes.rows.length === 0) {
        return res.status(404).json({ ok: false, error: "Usuário não encontrado." });
      }
      if (Number(uRes.rows[0].is_admin || 0) === 1) {
        return res.status(403).json({ ok: false, error: "Não é permitido excluir uma conta de administrador." });
      }

      AuthManager.invalidateSessionCache(id);
      if (gameEngine?.players) {
        for (const [sid, p] of Array.from(gameEngine.players.entries())) {
          if (p.userId === id) {
            await gameEngine.removePlayer(sid).catch(() => {});
          }
        }
      }
      if (gameEngine?.disconnectUser) {
        gameEngine.disconnectUser(id, "Sua conta foi excluída pela administração.");
      }

      await db.batch([
        { sql: "DELETE FROM inventory WHERE character_id IN (SELECT id FROM characters WHERE user_id = ?)", args: [id] },
        { sql: "DELETE FROM character_quests WHERE character_id IN (SELECT id FROM characters WHERE user_id = ?)", args: [id] },
        { sql: "DELETE FROM mail WHERE to_character_id IN (SELECT id FROM characters WHERE user_id = ?)", args: [id] },
        { sql: "DELETE FROM characters WHERE user_id = ?", args: [id] },
        { sql: "DELETE FROM users WHERE id = ?", args: [id] }
      ], "write");

      res.json({ ok: true, message: "Conta de usuário e personagens associados excluídos permanentemente." });
    } catch (err) {
      console.error("[Admin/Users] Erro ao excluir usuário:", err.message);
      res.status(500).json({ ok: false, error: "Erro interno ao excluir usuário." });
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
      res.json({ ok: true, settings });
    } catch (err) {
      console.error("[Admin/Settings] Erro ao listar:", err.message);
      res.status(500).json({ ok: false, error: "Erro interno ao carregar configurações." });
    }
  });

  router.put("/settings", checkAdminAuth, async (req, res) => {
    try {
      const { key, value } = req.body || {};
      if (!key || !Object.hasOwn(SETTING_RULES, key)) {
        return res.status(400).json({ ok: false, error: `Configuração não permitida ou desconhecida: '${key}'.` });
      }
      const rule = SETTING_RULES[key];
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
      if (data?.tables?.users && Array.isArray(data.tables.users)) {
        data.tables.users = data.tables.users.map(({ password_hash, reset_token, reset_token_expires_at, ...safeUser }) => safeUser);
      }
      const stamp = new Date().toISOString().replace(/[-:T]/g, "").slice(0, 14);
      const token = crypto.randomUUID();
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="witchermmo_backup_${stamp}_${token}.json"`);
      res.send(JSON.stringify(data));
    } catch (err) {
      console.error("[Admin/Backup] Erro ao exportar:", err.message);
      res.status(500).json({ ok: false, error: "Erro interno ao exportar backup." });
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

  // 16. REINÍCIO ATÔMICO COM CONTAGEM REGRESSIVA
  router.post("/system/restart", checkAdminAuth, (req, res) => {
    const { seconds = 30, reason = "Atualização do servidor" } = req.body || {};
    const state = scheduleRestart({
      gameEngine,
      seconds,
      reason,
      actor: req.adminUser?.username || req.adminUser?.userId || "admin_key"
    });
    res.json({ ok: true, state });
  });

  router.post("/system/restart/cancel", checkAdminAuth, (_req, res) => {
    const out = cancelRestart(gameEngine);
    res.json({ ok: true, ...out, state: getRestartState() });
  });

  // 17. MODO MANUTENÇÃO / STATUS DO SERVIDOR
  router.get("/server-status", checkAdminAuth, (_req, res) => {
    res.json({ ok: true, ...getServerStatus() });
  });

  router.put("/server-status", checkAdminAuth, async (req, res) => {
    try {
      const next = await setServerStatus(req.body || {});
      if (next.offline && gameEngine?.io?.sockets?.sockets) {
        for (const sock of gameEngine.io.sockets.sockets.values()) {
          sock.emit("server_maintenance", { offline: true, message: next.message });
          setTimeout(() => { try { sock.disconnect(true); } catch {} }, 150);
        }
      }
      res.json({ ok: true, ...next });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // 18. SIMULADOR REAL DE COMBATE / DPS (POST /api/admin/simulate-combat & /admin/simulate-combat)
  router.post("/simulate-combat", checkAdminAuth, async (req, res) => {
    try {
      const heroId = String(req.body?.heroId || "geralt").trim();
      const heroLevel = Math.max(1, Math.min(99, Math.floor(Number(req.body?.heroLevel || 1))));
      const monsterId = String(req.body?.monsterId || "lobo").trim();
      const stanceParam = String(req.body?.stance || "A").toUpperCase();
      const activeStance = (stanceParam === "B" || stanceParam === "MODE_B") ? "mode_b" : "mode_a";
      const useSkills = req.body?.useSkills !== false;
      const enabledSlotsSet = Array.isArray(req.body?.enabledSkills) && req.body.enabledSkills.length > 0
        ? new Set(req.body.enabledSkills.map((n) => Number(n)))
        : new Set([1, 2, 3, 4, 5, 6, 7, 8]);

      const heroTpl = gameData.heroes.get(heroId);
      if (!heroTpl) return res.status(404).json({ ok: false, error: `Herói '${heroId}' não encontrado.` });

      let monTpl = gameData.monsters.get(monsterId);
      if (!monTpl) {
        const mRes = await db.execute({ sql: "SELECT * FROM monsters WHERE id = ? LIMIT 1", args: [monsterId] });
        monTpl = mRes.rows[0] || null;
      }
      if (!monTpl) return res.status(404).json({ ok: false, error: `Monstro '${monsterId}' não encontrado.` });

      // Constrói inventário equipado com bônus reais + melhoria (+0..+10)
      const rawEquipList = Array.isArray(req.body?.equipment)
        ? req.body.equipment
        : Object.entries(req.body?.equipment || {}).map(([slot, v]) => ({ slot, ...(typeof v === "object" ? v : { itemId: v }) }));
      const simInventory = [];
      for (const eq of rawEquipList) {
        const itemId = String(eq?.itemId || "").trim();
        if (!itemId) continue;
        const tpl = gameData.items.get(itemId);
        if (!tpl) continue;
        simInventory.push({
          id: `sim_eq_${simInventory.length + 1}`,
          item_id: itemId,
          equipped: 1,
          equipped_slot: eq.slot || tpl.equip_slot,
          equip_slot: tpl.equip_slot,
          type: tpl.type,
          durability: 100,
          upgrade_level: Math.max(0, Math.min(10, Math.floor(Number(eq?.upgradeLevel || 0)))),
          stat_bonus: tpl.stat_bonus
        });
      }

      const player = new Player({
        id: `sim_${heroId}`,
        socketId: "sim",
        userId: "sim",
        username: "Simulador",
        name: heroTpl.name || heroId,
        heroId,
        level: heroLevel,
        preloadedInventory: simInventory
      });
      player.inventory = simInventory;
      player.activeStance = activeStance;
      player.recalculateStats();

      const mon = new Monster(`sim_${monsterId}`, monsterId, 0, 0, "sim", monTpl);
      const skills = gameData.getSkillsForHero(heroId) || [];
      const roleCfg = getHeroEnergyRole(heroId);
      const stanceMods = player.getStanceMods();
      const bothStances = getHeroBothStances(heroId);
      const activeStanceInfo = activeStance === "mode_b" ? bothStances?.mode_b : bothStances?.mode_a;
      const critChanceEff = stanceMods.noCrit ? 0 : Math.min(95, Number(player.critChance || 15));
      const critMult = 1 + (critChanceEff / 100) * ((Math.max(125, Number(player.critDamage || 165)) - 100) / 100);

      const SLOT_ENERGY_PCT = { 1: 0, 2: 0.09, 3: 0.125, 4: 0.16, 5: 0.20, 6: 0.225, 7: 0.26, 8: 0.375 };
      const HEAL_SHIELD_EFFECTS = new Set(["heal", "heal_buff", "cleanse_and_heal", "cleanse_heal_aoe", "mass_heal_immunity", "shield", "shield_ally", "party_shield", "hot"]);

      let sumHit = 0;
      let hitCount = 0;
      let skillDps = 0;
      let energySpendPerSec = 0;
      const skillBreakdown = [];
      const zeroDefMon = { ...mon, defense: 0, def: 0, magicDef: 0, mdef: 0, mdf: 0 };

      if (useSkills) {
        for (const sk of skills) {
          const slotNum = Number(sk.slot || 1);
          if (slotNum > 8 || !enabledSlotsSet.has(slotNum)) continue;
          const fStr = String(sk.formula || "").trim();
          const eff = String(sk.effect_type || "").toLowerCase();
          if (["heal", "shield", "buff", "speed_up", "cleanse", "regen"].includes(eff) && !/a\.atk|a\.matk|a\.int/i.test(fStr)) {
            continue;
          }
          const isMagic = String(sk.dmg_type || "").toLowerCase() === "magic" || /a\.matk|a\.int/i.test(fStr);
          const raw = fStr && fStr !== "0"
            ? evaluateSafeFormula(fStr, player, zeroDefMon)
            : Math.round(player.attack * (Number(sk.damage_multiplier) || 1.2));
          if (!Number.isFinite(raw) || raw <= 0) continue;

          const tDef = isMagic ? (mon.magicDef ?? mon.defense ?? 0) : (mon.defense ?? 0);
          const red = tDef / (tDef + 70);
          let net = Math.max(1, Math.round(raw * (1 - red) * (Number(stanceMods.dmgMult) || 1)));
          if (isMagic && stanceMods.magicDmgMult) net = Math.round(net * Number(stanceMods.magicDmgMult));

          const cdSec = Math.max(0.6, (Number(sk.cooldown_ms || 1000) * (Number(stanceMods.cdMult) || 1)) / 1000);
          const slotPct = SLOT_ENERGY_PCT[slotNum] ?? 0.16;
          const roleCostMult = HEAL_SHIELD_EFFECTS.has(eff) ? roleCfg.healShieldCostMult : roleCfg.costMult;
          const costPct = slotNum === 1 ? 0 : slotPct * roleCostMult * (Number(stanceMods.costMult) || 1);
          energySpendPerSec += costPct / cdSec;

          const avgSkHit = Math.round(net * critMult);
          const skDps = avgSkHit / cdSec;
          sumHit += avgSkHit;
          hitCount++;
          skillDps += skDps;
          skillBreakdown.push({ slot: slotNum, name: sk.name, avgHit: avgSkHit, cdSec: Math.round(cdSec * 10) / 10, dps: Math.round(skDps * 10) / 10 });
        }
      }

      const basicRed = (mon.defense || 0) / ((mon.defense || 0) + 70);
      const basicHitAvg = Math.max(1, Math.round(Math.max(player.physAtk, player.magicAtk) * (1 - basicRed) * critMult * (Number(stanceMods.dmgMult) || 1)));
      const basicDps = basicHitAvg / (Math.max(450, player.attackSpeedMs || 800) / 1000);

      // Fator de sustentabilidade de energia (regen em combate + ganho por básico)
      const energyGainPerSec = roleCfg.combatRegenPct + (roleCfg.onBasicHitPct || 0) * (1000 / Math.max(450, player.attackSpeedMs || 800));
      const sustainRatio = energySpendPerSec > 0 ? Math.min(1, energyGainPerSec / energySpendPerSec) : 1;
      const estimatedDps = useSkills
        ? Math.max(basicDps, Math.min((skillDps * (0.45 + 0.55 * sustainRatio)) + basicDps * 0.45, basicDps * 4.5))
        : basicDps;
      const avgHitDamage = hitCount > 0 ? Math.round(sumHit / hitCount) : basicHitAvg;

      const isMagicMon = (mon.magicAtk || 0) > (mon.attack || 0);
      const monOff = Math.max(mon.attack || 10, mon.magicAtk || 10);
      const heroDef = isMagicMon ? (player.magicDef || 0) : (player.physDef || 0);
      const monHitNet = Math.max(1, monOff * (1 - heroDef / (heroDef + 70)));
      const monDps = monHitNet / (Math.max(950, mon.attackCooldown || 1350) / 1000);

      const ttkSec = Math.round((mon.maxHp / Math.max(1, estimatedDps)) * 10) / 10;
      const ttdSec = Math.round((player.maxHp / Math.max(1, monDps)) * 10) / 10;
      let verdict = "Morre";
      if (ttkSec <= ttdSec * 0.80) verdict = "Vence Solo";
      else if (ttkSec <= ttdSec * 1.15) verdict = "Arriscado";

      res.json({
        ok: true,
        hero: {
          id: heroId,
          name: heroTpl.name || heroId,
          level: heroLevel,
          stance: activeStance,
          stanceLabel: activeStanceInfo?.name || (activeStance === "mode_b" ? "Modo B" : "Modo A"),
          equippedCount: simInventory.length,
          hp: player.maxHp,
          energy: player.maxEnergy,
          atk: player.physAtk,
          matk: player.magicAtk,
          def: player.physDef,
          mdef: player.magicDef,
          critChance: critChanceEff,
          critDamage: player.critDamage,
          roleRegenPct: Math.round(roleCfg.combatRegenPct * 1000) / 10
        },
        monster: {
          id: monsterId,
          name: monTpl.name || monsterId,
          level: mon.level,
          isBoss: Boolean(mon.isBoss),
          hp: mon.maxHp,
          atk: mon.attack,
          matk: mon.magicAtk,
          def: mon.defense,
          mdef: mon.magicDef,
          attackCooldownMs: mon.attackCooldown
        },
        simulation: {
          useSkills,
          avgHitDamage,
          basicHitAvg,
          estimatedDps: Math.round(estimatedDps * 10) / 10,
          monsterDps: Math.round(monDps * 10) / 10,
          energySustainPct: Math.round(sustainRatio * 100),
          ttkSec,
          ttdSec,
          verdict,
          skillBreakdown
        }
      });
    } catch (err) {
      console.error("[Admin/SimulateCombat] Erro:", err);
      res.status(500).json({ ok: false, error: err.message });
    }
  });

}
