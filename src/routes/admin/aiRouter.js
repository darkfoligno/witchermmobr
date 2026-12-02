import {
  getAiAssistantStatus,
  generateAiDraft,
  applyAiDraft,
  undoAiApply
} from "../../services/aiAssistant.js";

export function registerAiAssistantRoutes(router, { gameEngine, checkAdminAuth }) {
  router.get("/ai/status", checkAdminAuth, (_req, res) => {
    res.json({ ok: true, ...getAiAssistantStatus() });
  });

  router.post("/ai/draft", checkAdminAuth, async (req, res) => {
    const { targetType, prompt } = req.body || {};
    const result = await generateAiDraft({ targetType, prompt });
    return res.status(result.ok ? 200 : (result.status || 400)).json(result);
  });

  router.post("/ai/apply", checkAdminAuth, async (req, res) => {
    const { draftId } = req.body || {};
    const result = await applyAiDraft({
      draftId,
      adminUserId: req.adminUser?.username || "admin_key",
      ip: req.ip || "127.0.0.1",
      gameEngine
    });
    return res.status(result.ok ? 200 : (result.status || 400)).json(result);
  });

  router.post("/ai/undo", checkAdminAuth, async (req, res) => {
    const { undoId } = req.body || {};
    const result = await undoAiApply({
      undoId,
      adminUserId: req.adminUser?.username || "admin_key",
      ip: req.ip || "127.0.0.1",
      gameEngine
    });
    return res.status(result.ok ? 200 : (result.status || 400)).json(result);
  });
}
