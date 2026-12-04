import {
  getAiAssistantStatus,
  generateAiDraft,
  applyAiDraft,
  undoAiApply,
  generateSkillEffectWithGemini,
  callGeminiJson
} from "../../services/aiAssistant.js";
import { db } from "../../db/client.js";
import { gameData } from "../../game/GameData.js";

export function registerAiAssistantRoutes(router, { gameEngine, checkAdminAuth }) {
  router.get("/ai/status", checkAdminAuth, (_req, res) => {
    res.json({ ok: true, ...getAiAssistantStatus() });
  });

  router.post("/ai/config", checkAdminAuth, async (req, res) => {
    try {
      const { apiKey, model, test } = req.body || {};
      const cleanKey = String(apiKey || "").trim();
      const cleanModel = String(model || "gemini-flash-latest").trim() || "gemini-flash-latest";
      if (cleanKey) {
        await db.execute({
          sql: "INSERT INTO game_settings (key, value) VALUES ('gemini_api_key', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
          args: [cleanKey]
        });
        process.env.GEMINI_API_KEY = cleanKey;
      }
      await db.execute({
        sql: "INSERT INTO game_settings (key, value) VALUES ('gemini_model', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        args: [cleanModel]
      });
      process.env.GEMINI_MODEL = cleanModel;
      await gameData.loadAll();

      let testOk = null;
      if (test) {
        const ping = await callGeminiJson(
          "Responda apenas JSON: {\"ok\": true, \"pong\": \"gemini\"}",
          "ping",
          { apiKey: cleanKey || undefined, model: cleanModel }
        );
        testOk = Boolean(ping && ping.ok);
      }
      return res.json({ ok: true, testOk, ...getAiAssistantStatus() });
    } catch (err) {
      return res.status(502).json({ ok: false, error: err.message });
    }
  });

  router.post("/ai/skill-effect", checkAdminAuth, async (req, res) => {
    const { mode, prompt, context } = req.body || {};
    const result = await generateSkillEffectWithGemini({ mode, prompt, context });
    return res.status(result.ok ? 200 : (result.status || 400)).json(result);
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
