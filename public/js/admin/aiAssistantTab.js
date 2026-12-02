import { showToast, getHeaders } from "./ui.js";

export function createAiAssistantModule() {
  let lastDraftId = null;
  let lastUndoId = null;

  async function loadAiStatus() {
    try {
      const res = await fetch("/api/admin/ai/status", { headers: getHeaders() });
      const data = await res.json();
      const badge = document.getElementById("ai-assistant-status-badge");
      if (badge) {
        if (data.aiEnabled) {
          badge.textContent = "🟢 Ativo (AI_ENABLED=true)";
          badge.style.color = "#68d391";
        } else {
          badge.textContent = "⚪ Desativado (AI_ENABLED=false por padrão)";
          badge.style.color = "#ecc94b";
        }
      }
    } catch {
      // ignore
    }
  }

  document.getElementById("btn-ai-assist-draft")?.addEventListener("click", async () => {
    const targetType = document.getElementById("ai-assist-target")?.value || "monster";
    const prompt = document.getElementById("ai-assist-prompt")?.value?.trim() || "";
    const outEl = document.getElementById("ai-assist-draft-json");
    const valEl = document.getElementById("ai-assist-validation");
    try {
      const res = await fetch("/api/admin/ai/draft", {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({ targetType, prompt })
      });
      const data = await res.json();
      if (data.ok && data.draft) {
        lastDraftId = data.draft.draftId;
        if (outEl) outEl.value = JSON.stringify(data.draft.payload, null, 2);
        if (valEl) valEl.textContent = `✅ Rascunho validado (${data.draft.draftId}) — revise antes de aplicar.`;
        document.getElementById("btn-ai-assist-apply")?.removeAttribute("disabled");
        showToast("Rascunho gerado e validado!", "success");
      } else {
        if (valEl) valEl.textContent = `⚠️ ${data.error || "Não foi possível gerar rascunho."}`;
        showToast(data.error || "Erro ao gerar rascunho.", "warning");
      }
    } catch (err) {
      showToast("Falha na requisição: " + err.message, "error");
    }
  });

  document.getElementById("btn-ai-assist-apply")?.addEventListener("click", async () => {
    if (!lastDraftId) return showToast("Gere um rascunho primeiro.", "warning");
    try {
      const res = await fetch("/api/admin/ai/apply", {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({ draftId: lastDraftId })
      });
      const data = await res.json();
      if (data.ok) {
        lastUndoId = data.undoId || null;
        if (lastUndoId) document.getElementById("btn-ai-assist-undo")?.removeAttribute("disabled");
        showToast(data.message || "Rascunho aplicado!", "success");
      } else {
        showToast(data.error || "Falha ao aplicar.", "error");
      }
    } catch (err) {
      showToast("Erro: " + err.message, "error");
    }
  });

  document.getElementById("btn-ai-assist-undo")?.addEventListener("click", async () => {
    if (!lastUndoId) return showToast("Nada para desfazer.", "warning");
    try {
      const res = await fetch("/api/admin/ai/undo", {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({ undoId: lastUndoId })
      });
      const data = await res.json();
      if (data.ok) {
        lastUndoId = null;
        document.getElementById("btn-ai-assist-undo")?.setAttribute("disabled", "true");
        showToast(data.message || "Alteração desfeita!", "success");
      } else {
        showToast(data.error || "Falha ao desfazer.", "error");
      }
    } catch (err) {
      showToast("Erro: " + err.message, "error");
    }
  });

  return { loadAiStatus };
}
