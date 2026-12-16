import { db } from "../../db/client.js";

export function registerGmRoutes(router, { gameEngine, checkAdminAuth }) {
  router.get("/gm/online", checkAdminAuth, (_req, res) => {
    try {
      const players = gameEngine?.getOnlinePlayersSummary ? gameEngine.getOnlinePlayersSummary() : [];
      res.json({ ok: true, count: players.length, players });
    } catch (err) {
      console.error("[GM] Erro em /gm/online:", err.message);
      res.status(500).json({ ok: false, error: "Erro interno ao listar jogadores online." });
    }
  });

  router.post("/gm/action", checkAdminAuth, async (req, res) => {
    try {
      const { command, params } = req.body || {};
      const actor = {
        isAdmin: true,
        userId: req.adminUser?.userId || "admin_key",
        username: req.adminUser?.username || "admin_key",
        characterId: params?.actorCharacterId || req.adminUser?.characterId || null
      };
      const result = await gameEngine.executeGmAction({
        actor,
        command,
        params: params || {},
        ip: req.ip || "127.0.0.1"
      });
      return res.status(result.ok ? 200 : (result.status || 400)).json(result);
    } catch (err) {
      console.error("[GM] Erro em /gm/action:", err.message);
      return res.status(500).json({ ok: false, error: "Erro interno ao executar comando GM." });
    }
  });

  router.get("/gm/audit", checkAdminAuth, async (_req, res) => {
    try {
      const rs = await db.execute("SELECT * FROM admin_audit_log WHERE action LIKE 'GM:%' ORDER BY created_at DESC LIMIT 50");
      res.json({ ok: true, logs: rs.rows });
    } catch (err) {
      console.error("[GM] Erro em /gm/audit:", err.message);
      res.status(500).json({ ok: false, error: "Erro interno ao carregar auditoria GM." });
    }
  });

  // === VIP & FLORINS ADMIN ===
  function syncOnlineVipState(accountId, { florins, vipDaysRemaining, vipActive, notifyText } = {}) {
    if (!gameEngine?.players) return;
    for (const p of gameEngine.players.values()) {
      if (String(p.userId) !== String(accountId)) continue;
      if (florins !== undefined) p.florins = Number(florins);
      if (vipDaysRemaining !== undefined) p.vipDaysRemaining = Number(vipDaysRemaining);
      if (vipActive !== undefined) p.vipActive = Boolean(vipActive) && p.vipDaysRemaining > 0;
      if (p.vipActive === false && p.activeSkinSource === "vip") {
        p.activeSkinId = null;
        p.activeSkinSprite = null;
        p.activeSkinSource = null;
      }
      const sock = gameEngine.io?.sockets?.sockets?.get(p.socketId);
      if (sock) {
        if (notifyText) sock.emit("system_event", { category: "system", text: notifyText });
        sock.emit("self_stats", p.toSelfStats());
      }
    }
  }

  router.get("/vip/overview", checkAdminAuth, async (req, res) => {
    try {
      await db.execute(`CREATE TABLE IF NOT EXISTS vip_payment_requests (
        id TEXT PRIMARY KEY, account_id TEXT NOT NULL, player_name TEXT, reference_code TEXT,
        picpay_payer TEXT, note TEXT, days_requested INTEGER NOT NULL DEFAULT 30,
        amount_brl REAL NOT NULL DEFAULT 20, status TEXT NOT NULL DEFAULT 'pending',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP, reviewed_at DATETIME
      )`);
      await db.execute(`CREATE TABLE IF NOT EXISTS vip_vouchers (
        code TEXT PRIMARY KEY, days INTEGER NOT NULL DEFAULT 30, used_by TEXT, used_at DATETIME
      )`);
      const q = String(req.query.q || "").trim();
      const [reqs, vouchers, usersRes, kpiVipRes, kpiPendRes] = await Promise.all([
        db.execute("SELECT * FROM vip_payment_requests ORDER BY CASE WHEN status = 'pending' THEN 0 ELSE 1 END, created_at DESC LIMIT 60"),
        db.execute("SELECT * FROM vip_vouchers ORDER BY used_at IS NOT NULL ASC, code DESC LIMIT 40"),
        q
          ? db.execute({
              sql: "SELECT id, username, email, florins, vip_active, vip_days_remaining, vip_last_deducted_date FROM users WHERE username LIKE ? OR email LIKE ? OR id LIKE ? ORDER BY vip_active DESC, username ASC LIMIT 30",
              args: [`%${q}%`, `%${q}%`, `%${q}%`]
            })
          : db.execute("SELECT id, username, email, florins, vip_active, vip_days_remaining, vip_last_deducted_date FROM users ORDER BY vip_active DESC, florins DESC, created_at DESC LIMIT 30"),
        db.execute("SELECT COUNT(*) AS cnt FROM users WHERE vip_active = 1 AND vip_days_remaining > 0"),
        db.execute("SELECT COUNT(*) AS cnt FROM vip_payment_requests WHERE status = 'pending'")
      ]);
      res.json({
        ok: true,
        kpi: {
          activeVips: Number(kpiVipRes.rows?.[0]?.cnt || 0),
          pendingRequests: Number(kpiPendRes.rows?.[0]?.cnt || 0)
        },
        requests: reqs.rows,
        vouchers: vouchers.rows,
        accounts: usersRes.rows
      });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.delete("/vip/vouchers/:code", checkAdminAuth, async (req, res) => {
    try {
      const code = String(req.params.code || "").trim();
      if (!code) return res.status(400).json({ ok: false, error: "Código inválido." });
      const del = await db.execute({
        sql: "DELETE FROM vip_vouchers WHERE code = ? AND used_by IS NULL",
        args: [code]
      });
      if (Number(del.rowsAffected || 0) !== 1) {
        return res.status(400).json({ ok: false, error: "Voucher não encontrado ou já utilizado." });
      }
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.post("/vip/picpay-review", checkAdminAuth, async (req, res) => {
    try {
      const { requestId, action, days = 30 } = req.body || {};
      const rRes = await db.execute({ sql: "SELECT * FROM vip_payment_requests WHERE id = ? LIMIT 1", args: [requestId] });
      const row = rRes.rows?.[0];
      if (!row) return res.status(404).json({ ok: false, error: "Pedido não encontrado." });
      if (row.status !== "pending") return res.status(400).json({ ok: false, error: "Pedido já revisado." });

      if (action === "reject") {
        await db.execute({ sql: "UPDATE vip_payment_requests SET status = 'rejected', reviewed_at = CURRENT_TIMESTAMP WHERE id = ?", args: [requestId] });
        return res.json({ ok: true, status: "rejected" });
      }

      const addDays = Math.max(1, Number(days || row.days_requested || 30));
      await db.execute({ sql: "UPDATE vip_payment_requests SET status = 'approved', reviewed_at = CURRENT_TIMESTAMP WHERE id = ?", args: [requestId] });
      await db.execute({
        sql: "UPDATE users SET vip_days_remaining = COALESCE(vip_days_remaining, 0) + ?, vip_active = 1 WHERE id = ?",
        args: [addDays, row.account_id]
      });
      const uRes = await db.execute({ sql: "SELECT florins, vip_days_remaining, vip_active FROM users WHERE id = ? LIMIT 1", args: [row.account_id] });
      const u = uRes.rows?.[0];
      syncOnlineVipState(row.account_id, {
        florins: u?.florins,
        vipDaysRemaining: u?.vip_days_remaining,
        vipActive: u?.vip_active,
        notifyText: `👑 Seu pagamento PicPay foi aprovado! +${addDays} dias de Plano VIP ativados.`
      });
      res.json({ ok: true, status: "approved", daysAdded: addDays });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.post("/vip/account-adjust", checkAdminAuth, async (req, res) => {
    try {
      const { accountId, addVipDays = 0, removeVipDays = 0, clearVip = false, addFlorins = 0, removeFlorins = 0 } = req.body || {};
      const uRes = await db.execute({ sql: "SELECT id, florins, vip_days_remaining, vip_active FROM users WHERE id = ? LIMIT 1", args: [accountId] });
      const u = uRes.rows?.[0];
      if (!u) return res.status(404).json({ ok: false, error: "Conta não encontrada." });

      let nextDays = Number(u.vip_days_remaining || 0);
      if (clearVip) {
        nextDays = 0;
      } else {
        nextDays = Math.max(0, nextDays + Number(addVipDays || 0) - Number(removeVipDays || 0));
      }
      const nextActive = nextDays > 0 ? 1 : 0;
      const nextFlorins = Math.max(0, Number(u.florins || 0) + Number(addFlorins || 0) - Number(removeFlorins || 0));

      await db.execute({
        sql: "UPDATE users SET vip_days_remaining = ?, vip_active = ?, florins = ? WHERE id = ?",
        args: [nextDays, nextActive, nextFlorins, accountId]
      });
      if (nextActive === 0) {
        await db.execute({ sql: "UPDATE player_skins SET equipped = 0 WHERE account_id = ? AND source = 'vip'", args: [accountId] }).catch(() => {});
      }
      syncOnlineVipState(accountId, {
        florins: nextFlorins,
        vipDaysRemaining: nextDays,
        vipActive: nextActive === 1,
        notifyText: "👑 Sua conta VIP/Florins foi atualizada pela administração."
      });
      res.json({ ok: true, florins: nextFlorins, vipDaysRemaining: nextDays, vipActive: nextActive === 1 });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.post("/vip/vouchers", checkAdminAuth, async (req, res) => {
    try {
      const days = Math.max(1, Math.min(365, Number(req.body?.days || 30)));
      const rand = () => Math.random().toString(36).slice(2, 6).toUpperCase();
      const code = `VIP${days}-${rand()}-${rand()}`;
      await db.execute({ sql: "INSERT INTO vip_vouchers (code, days) VALUES (?, ?)", args: [code, days] });
      res.json({ ok: true, code, days });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });
}
