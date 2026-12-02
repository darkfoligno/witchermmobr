import { escapeHtml, showToast, customAlert, customPrompt, getHeaders } from "./ui.js";

export function createSwitchesVarsModule(ctx) {
  // =========================================================================
  // 7. ABA SWITCHES GLOBAIS (0001..0100)
  // =========================================================================
  async function loadSwitches() {
    try {
      const res = await fetch("/api/admin/switches", { headers: getHeaders() });
      ctx.state.switchesCache = await res.json();
      renderSwitchesTable();
    } catch (err) {
      console.error("[Switches] Erro ao carregar:", err);
    }
  }

  function renderSwitchesTable() {
    const tbody = document.getElementById("switches-table-body");
    if (!tbody) return;
    tbody.innerHTML = "";

    const filter = (document.getElementById("filter-switches")?.value || "").toLowerCase().trim();

    ctx.state.switchesCache
      .filter((s) => {
        if (!filter) return true;
        const padded = String(s.id).padStart(4, "0");
        return (s.name || "").toLowerCase().includes(filter) || String(s.id).includes(filter) || padded.includes(filter);
      })
      .forEach((s) => {
        const tr = document.createElement("tr");
        tr.innerHTML = `
          <td><strong>${String(s.id).padStart(4, "0")}</strong></td>
          <td>
            <input type="text" value="${escapeHtml(s.name)}" class="table-inline-input" data-id="${Number(s.id)}">
          </td>
          <td>
            <span class="switch-status-pill ${s.value ? "on" : "off"}">${s.value ? "ON (Ligado)" : "OFF (Desligado)"}</span>
          </td>
          <td>
            <button class="btn-toggle-switch" data-id="${Number(s.id)}" data-val="${s.value ? 0 : 1}">
              ${s.value ? "Desligar (OFF)" : "Ligar (ON)"}
            </button>
          </td>
        `;

        tr.querySelector(".btn-toggle-switch")?.addEventListener("click", async (e) => {
          const id = e.target.dataset.id;
          const val = parseInt(e.target.dataset.val, 10);
          await updateSwitch(id, null, val);
        });

        tr.querySelector(".table-inline-input")?.addEventListener("change", async (e) => {
          const id = e.target.dataset.id;
          await updateSwitch(id, e.target.value.trim(), null);
        });

        tbody.appendChild(tr);
      });
  }

  async function updateSwitch(id, name, value) {
    try {
      const res = await fetch(`/api/admin/switches/${id}`, {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({ name, value })
      });
      const data = await res.json();
      if (data.ok) {
        await loadSwitches();
      }
    } catch (err) {
      customAlert("Falha ao atualizar switch: " + err.message);
    }
  }

  document.getElementById("filter-switches")?.addEventListener("input", renderSwitchesTable);
  document.getElementById("btn-refresh-switches")?.addEventListener("click", loadSwitches);

  // =========================================================================
  // 8. ABA VARIÁVEIS DE JOGO (0001..0100)
  // =========================================================================
  async function loadVariables() {
    try {
      const res = await fetch("/api/admin/variables", { headers: getHeaders() });
      ctx.state.variablesCache = await res.json();
      renderVariablesTable();
    } catch (err) {
      console.error("[Variables] Erro ao carregar:", err);
    }
  }

  function renderVariablesTable() {
    const tbody = document.getElementById("variables-table-body");
    if (!tbody) return;
    tbody.innerHTML = "";

    const filter = (document.getElementById("filter-variables")?.value || "").toLowerCase().trim();

    ctx.state.variablesCache
      .filter((v) => {
        if (!filter) return true;
        const padded = String(v.id).padStart(4, "0");
        return (v.name || "").toLowerCase().includes(filter) || String(v.id).includes(filter) || padded.includes(filter);
      })
      .forEach((v) => {
        const tr = document.createElement("tr");
        tr.innerHTML = `
          <td><strong>${String(v.id).padStart(4, "0")}</strong></td>
          <td>
            <input type="text" value="${escapeHtml(v.name)}" class="table-inline-input" data-id="${Number(v.id)}">
          </td>
          <td><strong style="color: #61afef;">${Number(v.value) || 0}</strong></td>
          <td>
            <div style="display: flex; gap: 4px; align-items: center;">
              <button class="btn-micro" data-action="sub" data-id="${Number(v.id)}" data-cur="${Number(v.value) || 0}">-1</button>
              <button class="btn-micro" data-action="add" data-id="${Number(v.id)}" data-cur="${Number(v.value) || 0}">+1</button>
              <button class="btn-micro" data-action="zero" data-id="${Number(v.id)}">Zerar</button>
              <button class="btn-micro highlight" data-action="set" data-id="${Number(v.id)}">Definir...</button>
            </div>
          </td>
        `;

        tr.querySelectorAll("button[data-action]").forEach((btn) => {
          btn.addEventListener("click", async () => {
            const act = btn.dataset.action;
            const id = btn.dataset.id;
            let cur = parseInt(btn.dataset.cur || "0", 10);
            if (act === "add") await updateVariable(id, null, cur + 1);
            if (act === "sub") await updateVariable(id, null, Math.max(0, cur - 1));
            if (act === "zero") await updateVariable(id, null, 0);
            if (act === "set") {
              const val = await customPrompt("Novo valor para a variável:", cur);
              if (val !== null) await updateVariable(id, null, parseInt(val, 10) || 0);
            }
          });
        });

        tr.querySelector(".table-inline-input")?.addEventListener("change", async (e) => {
          const id = e.target.dataset.id;
          await updateVariable(id, e.target.value.trim(), null);
        });

        tbody.appendChild(tr);
      });
  }

  async function updateVariable(id, name, value) {
    try {
      const res = await fetch(`/api/admin/variables/${id}`, {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({ name, value })
      });
      const data = await res.json();
      if (data.ok) {
        await loadVariables();
      }
    } catch (err) {
      customAlert("Falha ao atualizar variável: " + err.message);
    }
  }

  document.getElementById("filter-variables")?.addEventListener("input", renderVariablesTable);
  document.getElementById("btn-refresh-variables")?.addEventListener("click", loadVariables);

  // =========================================================================
  // 9. ABA PRESETS DE IA DE MONSTROS MMO (COMPORTAMENTOS PADRÃO)
  // =========================================================================
  async function loadAIPresets() {
    try {
      const res = await fetch("/api/admin/ai-presets", { headers: getHeaders() });
      ctx.state.aiPresetsCache = await res.json();
      renderAIPresetsCards();
    } catch (err) {
      console.error("[AIPresets] Erro ao carregar:", err);
    }
  }

  function renderAIPresetsCards() {
    const container = document.getElementById("ai-presets-cards-container");
    if (!container) return;
    container.innerHTML = "";

    ctx.state.aiPresetsCache.forEach((preset) => {
      const card = document.createElement("div");
      card.className = "ai-preset-card";
      const d = preset.defaults || {};

      let optionsHtml = ctx.state.monstersCache.map((m) => `<option value="${m.id}">${m.name} (${m.code})</option>`).join("");

      card.innerHTML = `
        <div class="ai-card-header">
          <span class="ai-preset-icon">${preset.icon || "🐺"}</span>
          <div>
            <div class="ai-preset-title">${preset.name}</div>
            <span class="ai-preset-behavior-badge">${preset.behavior}</span>
          </div>
        </div>
        <p class="ai-preset-desc">${preset.description}</p>
        <div class="ai-preset-stats-row">
          <div class="ai-stat-item"><span class="label">Aggro Raio</span><span class="val">${d.aggro_radius} px</span></div>
          <div class="ai-stat-item"><span class="label">Alcance</span><span class="val">${d.attack_range} px</span></div>
          <div class="ai-stat-item"><span class="label">Cooldown</span><span class="val">${d.attack_cooldown_ms} ms</span></div>
        </div>
        <div class="ai-apply-section">
          <select class="ai-monster-select">${optionsHtml}</select>
          <button class="btn-apply-ai" data-preset="${preset.id}">⚡ Aplicar ao Monstro</button>
        </div>
      `;

      card.querySelector(".btn-apply-ai")?.addEventListener("click", async (e) => {
        const monsterId = card.querySelector(".ai-monster-select")?.value;
        const presetId = e.target.dataset.preset;
        if (!monsterId) return;

        try {
          const res = await fetch("/api/admin/ai-presets/apply", {
            method: "POST",
            headers: getHeaders(),
            body: JSON.stringify({ monsterId, presetId })
          });
          const data = await res.json();
          if (data.ok) {
            customAlert("⚡ " + data.message);
            await ctx.actions.loadMonsters();
          } else {
            customAlert("Erro: " + data.error);
          }
        } catch (err) {
          customAlert("Falha ao aplicar IA: " + err.message);
        }
      });

      container.appendChild(card);
    });
  }


  return {
    loadSwitches,
    renderSwitchesTable,
    updateSwitch,
    loadVariables,
    renderVariablesTable,
    updateVariable,
    loadAIPresets,
    renderAIPresetsCards
  };
}
