import { db } from "../../db/client.js";

export function registerGmRoutes(router, { gameEngine, checkAdminAuth }) {
  router.get("/gm/online", checkAdminAuth, (_req, res) => {
    try {
      const players = gameEngine?.getOnlinePlayersSummary ? gameEngine.getOnlinePlayersSummary() : [];
      res.json({ ok: true, count: players.length, players });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.post("/gm/action", checkAdminAuth, async (req, res) => {
    try {
      const { command, params } = req.body || {};
      const actor = {
        isAdmin: true,
        userId: req.adminUser?.userId || "admin_key",
        username: req.adminUser?.username || "admin_key",
        characterId: null
      };
      const result = await gameEngine.executeGmAction({
        actor,
        command,
        params: params || {},
        ip: req.ip || "127.0.0.1"
      });
      return res.status(result.ok ? 200 : (result.status || 400)).json(result);
    } catch (err) {
      return res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.get("/gm/audit", checkAdminAuth, async (_req, res) => {
    try {
      const rs = await db.execute("SELECT * FROM admin_audit_log WHERE action LIKE 'GM:%' ORDER BY created_at DESC LIMIT 50");
      res.json({ ok: true, logs: rs.rows });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });
}
