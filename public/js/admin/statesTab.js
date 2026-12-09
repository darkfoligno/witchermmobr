import { escapeHtml, showToast, customAlert, customConfirm, getHeaders, apiFetch, asArray } from "./ui.js";

export function createStatesModule() {
  let statesCache = [];

  async function loadStates() {
    try {
      statesCache = asArray(await apiFetch("/api/admin/status-effects"));
      const list = document.getElementById("states-list");
      if (!list) return;
      list.innerHTML = "";
      statesCache.forEach((st) => {
        const div = document.createElement("div");
        div.className = "entity-item";
        div.innerHTML = `<img src="${escapeHtml(st.icon_url || `/assets/icons/status/${st.id}.svg`)}" alt="" style="width:18px;height:18px;object-fit:contain;vertical-align:middle;"> <span><b>${escapeHtml(st.name)}</b> <small style="color:#a0aec0;">(${escapeHtml(st.id)})</small></span>`;
        div.addEventListener("click", () => populateStateForm(st));
        list.appendChild(div);
      });
      if (statesCache.length > 0 && !document.getElementById("st-id")?.value) {
        populateStateForm(statesCache[0]);
      }
    } catch (err) {
      showToast("Erro ao carregar Estados: " + err.message, "error");
    }
  }

  function populateStateForm(st) {
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.value = v ?? ""; };
    set("st-id", st.id);
    set("st-name", st.name);
    set("st-type", st.category || st.type || "buff");
    set("st-icon", st.icon || "");
    set("st-duration", st.default_duration_ms ?? st.duration_ms ?? 6000);
    set("st-tick", st.tick_interval_ms ?? st.tick_ms ?? 1000);
    set("st-dot", st.dot_damage ?? 0);
    set("st-hot", st.hot_heal ?? 0);
    set("st-def-flat", st.defense_flat ?? 0);
    set("st-def-mult", st.defense_mult ?? 1);
    set("st-atk-mult", st.attack_mult ?? 1);
    set("st-spd-mult", st.speed_mult ?? 1);
    set("st-reflect", st.shield_reflect ?? 0);
    set("st-potency", st.potency_pct ?? 0);
    set("st-tint", st.tint_color || "");
    set("st-icon-url", st.icon_url || "");
    set("st-chat-msg", st.chat_message || "");
    set("st-desc", st.description || "");
    const blk = document.getElementById("st-blocks-action");
    if (blk) blk.checked = Boolean(st.blocks_action);
    const bm = document.getElementById("st-blocks-move");
    if (bm) bm.checked = Boolean(st.blocks_move);
    const ba = document.getElementById("st-blocks-attack");
    if (ba) ba.checked = Boolean(st.blocks_attack);
    const bs = document.getElementById("st-blocks-skill");
    if (bs) bs.checked = Boolean(st.blocks_skill);
    const stk = document.getElementById("st-stackable");
    if (stk) stk.checked = Boolean(st.stackable);
  }

  document.getElementById("btn-new-state")?.addEventListener("click", () => {
    populateStateForm({ id: `state_${Date.now()}`, name: "Novo Estado", type: "buff", icon: "✨", duration_ms: 5000, tick_ms: 1000, defense_mult: 1, attack_mult: 1, speed_mult: 1 });
  });

  document.getElementById("state-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const payload = {
      id: document.getElementById("st-id")?.value.trim(),
      name: document.getElementById("st-name")?.value.trim(),
      type: document.getElementById("st-type")?.value || "buff",
      category: document.getElementById("st-type")?.value || "buff",
      icon: document.getElementById("st-icon")?.value || "",
      duration_ms: Number(document.getElementById("st-duration")?.value || 6000),
      default_duration_ms: Number(document.getElementById("st-duration")?.value || 6000),
      tick_ms: Number(document.getElementById("st-tick")?.value || 1000),
      tick_interval_ms: Number(document.getElementById("st-tick")?.value || 1000),
      dot_damage: Number(document.getElementById("st-dot")?.value || 0),
      hot_heal: Number(document.getElementById("st-hot")?.value || 0),
      defense_flat: Number(document.getElementById("st-def-flat")?.value || 0),
      defense_mult: Number(document.getElementById("st-def-mult")?.value ?? 1),
      attack_mult: Number(document.getElementById("st-atk-mult")?.value ?? 1),
      speed_mult: Number(document.getElementById("st-spd-mult")?.value ?? 1),
      shield_reflect: Number(document.getElementById("st-reflect")?.value || 0),
      potency_pct: Number(document.getElementById("st-potency")?.value || 0),
      tint_color: document.getElementById("st-tint")?.value.trim() || "",
      icon_url: document.getElementById("st-icon-url")?.value.trim() || "",
      chat_message: document.getElementById("st-chat-msg")?.value.trim() || "",
      blocks_action: Boolean(document.getElementById("st-blocks-action")?.checked),
      blocks_move: Boolean(document.getElementById("st-blocks-move")?.checked),
      blocks_attack: Boolean(document.getElementById("st-blocks-attack")?.checked),
      blocks_skill: Boolean(document.getElementById("st-blocks-skill")?.checked),
      stackable: Boolean(document.getElementById("st-stackable")?.checked),
      description: document.getElementById("st-desc")?.value || ""
    };
    try {
      const exists = statesCache.some((s) => s.id === payload.id);
      const url = exists ? `/api/admin/status-effects/${encodeURIComponent(payload.id)}` : "/api/admin/status-effects";
      const res = await fetch(url, {
        method: exists ? "PUT" : "POST",
        headers: getHeaders(),
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (data.ok) {
        showToast(data.message || "Estado salvo!", "success");
        await loadStates();
      } else {
        customAlert("Erro ao salvar Estado: " + (data.error || "desconhecido"));
      }
    } catch (err) {
      customAlert("Erro: " + err.message);
    }
  });

  document.getElementById("btn-delete-state")?.addEventListener("click", async () => {
    const id = document.getElementById("st-id")?.value.trim();
    if (!id) return;
    if (!await customConfirm(`Excluir o estado '${id}'?`)) return;
    try {
      const res = await fetch(`/api/admin/status-effects/${encodeURIComponent(id)}`, {
        method: "DELETE",
        headers: getHeaders()
      });
      const data = await res.json();
      if (data.ok) {
        showToast("Estado excluído!", "success");
        document.getElementById("st-id").value = "";
        await loadStates();
      } else {
        customAlert("Erro ao excluir: " + (data.error || "desconhecido"));
      }
    } catch (err) {
      customAlert("Erro: " + err.message);
    }
  });

  return { loadStates, populateStateForm };
}
