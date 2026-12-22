import { escapeHtml, showToast, customAlert, customConfirm, getHeaders, apiFetch, asArray } from "./ui.js";

export function createBestiaryQuestsModule(ctx) {
  // =========================================================================
  // ABA BESTIÁRIO DO CONTINENTE (THE WITCHER 3 CRUD)
  // =========================================================================
  let bestiaryCache = [];
  let selectedBestiaryId = null;

  async function loadWitcherBestiary() {
    try {
      bestiaryCache = asArray(await apiFetch("/api/admin/bestiary"));
      renderWitcherBestiaryList();
      if (bestiaryCache.length > 0 && !selectedBestiaryId) {
        populateBestiaryForm(bestiaryCache[0]);
      }
    } catch (err) {
      console.error("[Bestiary Admin] Erro:", err);
    }
  }

  function renderWitcherBestiaryList() {
    const list = document.getElementById("witcher-bestiary-list");
    if (!list) return;
    list.innerHTML = "";

    bestiaryCache.forEach((entry) => {
      const item = document.createElement("div");
      item.className = `entity-item ${entry.id === selectedBestiaryId ? "active" : ""}`;
      item.style.display = "flex";
      item.style.alignItems = "center";
      item.style.gap = "8px";
      item.style.padding = "6px 8px";
      item.style.cursor = "pointer";
      item.style.borderBottom = "1px solid #2d2015";

      item.innerHTML = `
        <img src="${entry.icon || '/assets/icons/witcher3/icon_tw3_monstruoso_001.png'}" style="width:28px; height:28px; object-fit:contain; border:1px solid #5a4223; border-radius:3px; background:#000;">
        <div style="flex:1; overflow:hidden;">
          <div style="font-weight:bold; font-size:0.82rem; color:#f6e05e; white-space:nowrap; text-overflow:ellipsis; overflow:hidden;">${entry.name}</div>
          <div style="font-size:0.7rem; color:#a0aec0;">${entry.category}</div>
        </div>
      `;
      item.addEventListener("click", () => {
        document.querySelectorAll("#witcher-bestiary-list .entity-item").forEach(i => i.classList.remove("active"));
        item.classList.add("active");
        selectedBestiaryId = entry.id;
        populateBestiaryForm(entry);
      });
      list.appendChild(item);
    });
  }

  function populateBestiaryForm(entry) {
    if (!entry) return;
    selectedBestiaryId = entry.id;
    const idEl = document.getElementById("bestiary-id");
    const nameEl = document.getElementById("bestiary-name");
    const catEl = document.getElementById("bestiary-category");
    const dangerEl = document.getElementById("bestiary-danger");
    const iconEl = document.getElementById("bestiary-icon");
    const quoteEl = document.getElementById("bestiary-quote");
    const loreEl = document.getElementById("bestiary-lore");

    if (idEl) idEl.value = entry.id || "";
    if (nameEl) nameEl.value = entry.name || "";
    if (catEl) catEl.value = entry.category || "Necrófagos";
    if (dangerEl) dangerEl.value = entry.danger || "";
    if (iconEl) iconEl.value = entry.icon || "";
    const preview = document.getElementById("bestiary-icon-preview");
    if (preview) preview.src = entry.icon || "/assets/icons/witcher3/icon_tw3_monstruoso_001.png";
    if (quoteEl) quoteEl.value = entry.quote || "";
    if (loreEl) loreEl.value = entry.lore || "";

    const weaks = Array.isArray(entry.weaknesses) ? entry.weaknesses : [];
    const w1n = document.getElementById("bestiary-weak-1-name");
    const w1i = document.getElementById("bestiary-weak-1-icon");
    const w2n = document.getElementById("bestiary-weak-2-name");
    const w2i = document.getElementById("bestiary-weak-2-icon");
    const w3n = document.getElementById("bestiary-weak-3-name");
    const w3i = document.getElementById("bestiary-weak-3-icon");

    if (w1n) w1n.value = weaks[0]?.name || "";
    if (w1i) w1i.value = weaks[0]?.icon || "";
    if (w2n) w2n.value = weaks[1]?.name || "";
    if (w2i) w2i.value = weaks[1]?.icon || "";
    if (w3n) w3n.value = weaks[2]?.name || "";
    if (w3i) w3i.value = weaks[2]?.icon || "";
  }

  document.getElementById("bestiary-icon")?.addEventListener("input", (e) => {
    const preview = document.getElementById("bestiary-icon-preview");
    if (preview) preview.src = e.target.value.trim();
  });

  // Upload Direto de Ícone / Foto para o Bestiário
  const bestiaryFileInput = document.getElementById("bestiary-icon-file-input");
  document.getElementById("btn-upload-bestiary-icon")?.addEventListener("click", () => {
    bestiaryFileInput?.click();
  });
  document.getElementById("bestiary-icon-preview")?.addEventListener("click", () => {
    bestiaryFileInput?.click();
  });

  bestiaryFileInput?.addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const base64Data = reader.result;
        const monsterId = document.getElementById("bestiary-id")?.value.trim();
        showToast("Enviando ilustração para o continente...", "info");

        const res = await fetch("/api/admin/bestiary/upload-icon", {
          method: "POST",
          headers: getHeaders(),
          body: JSON.stringify({
            filename: file.name,
            base64Data,
            monsterId
          })
        });
        const data = await res.json();
        if (data.ok) {
          const iconEl = document.getElementById("bestiary-icon");
          const prevEl = document.getElementById("bestiary-icon-preview");
          if (iconEl) iconEl.value = data.url;
          if (prevEl) prevEl.src = data.url;
          showToast("📸 Ilustração do Bestiário atualizada com sucesso!", "success");
        } else {
          showToast("Erro no upload: " + (data.error || "Falha desconhecida"), "error");
        }
      } catch (err) {
        showToast("Falha de conexão no upload: " + err.message, "error");
      }
    };
    reader.readAsDataURL(file);
  });

  document.getElementById("btn-pick-bestiary-icon")?.addEventListener("click", () => {
    ctx.actions.openIconPickerModal("bestiary-icon", "bestiary-icon-preview");
  });

  document.getElementById("btn-new-bestiary-entry")?.addEventListener("click", () => {
    selectedBestiaryId = null;
    document.getElementById("witcher-bestiary-form")?.reset();
    const idEl = document.getElementById("bestiary-id");
    if (idEl) idEl.value = `criatura_${Date.now()}`;
  });

  document.getElementById("witcher-bestiary-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const id = document.getElementById("bestiary-id").value.trim();
    const name = document.getElementById("bestiary-name").value.trim();
    const category = document.getElementById("bestiary-category").value;
    const danger = document.getElementById("bestiary-danger").value.trim();
    const icon = document.getElementById("bestiary-icon").value.trim();
    const quote = document.getElementById("bestiary-quote").value.trim();
    const lore = document.getElementById("bestiary-lore").value.trim();

    const weaknesses = [];
    const w1 = document.getElementById("bestiary-weak-1-name")?.value.trim();
    if (w1) weaknesses.push({ name: w1, icon: document.getElementById("bestiary-weak-1-icon")?.value.trim() || "" });
    const w2 = document.getElementById("bestiary-weak-2-name")?.value.trim();
    if (w2) weaknesses.push({ name: w2, icon: document.getElementById("bestiary-weak-2-icon")?.value.trim() || "" });
    const w3 = document.getElementById("bestiary-weak-3-name")?.value.trim();
    if (w3) weaknesses.push({ name: w3, icon: document.getElementById("bestiary-weak-3-icon")?.value.trim() || "" });

    try {
      const res = await fetch("/api/admin/bestiary", {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({ id, name, category, danger, icon, sprite: icon, quote, lore, weaknesses })
      });
      const data = await res.json();
      if (data.ok) {
        customAlert("📖 " + data.message);
        selectedBestiaryId = id;
        await loadWitcherBestiary();
      } else {
        customAlert("Erro: " + data.error);
      }
    } catch (err) {
      customAlert("Falha ao salvar no Bestiário: " + err.message);
    }
  });

  document.getElementById("btn-delete-bestiary-entry")?.addEventListener("click", async () => {
    if (!selectedBestiaryId) {
      customAlert("Nenhuma criatura selecionada para excluir.");
      return;
    }
    if (!await customConfirm(`Deseja realmente excluir a criatura [${selectedBestiaryId}] do Bestiário?`)) return;
    try {
      const res = await fetch(`/api/admin/bestiary/${selectedBestiaryId}`, {
        method: "DELETE",
        headers: getHeaders()
      });
      const data = await res.json();
      if (data.ok) {
        customAlert("Criatura excluída do Bestiário com sucesso.");
        selectedBestiaryId = null;
        await loadWitcherBestiary();
      } else {
        customAlert("Erro: " + data.error);
      }
    } catch (err) {
      customAlert("Erro ao excluir: " + err.message);
    }
  });

  // =========================================================================
  // ABA QUADRO DE AVISOS & MISSÕES (THE WITCHER 3 CRUD PROGRAMADO)
  // =========================================================================
  let questsCache = [];
  let selectedQuestId = null;

  function populateQuestDropdowns() {
    // Alvos / Monstros
    const targetSel = document.getElementById("quest-target-id");
    if (targetSel) {
      targetSel.innerHTML = "";
      const defaultOpt = document.createElement("option");
      defaultOpt.value = "";
      defaultOpt.textContent = "-- Selecione o Alvo / Monstro --";
      targetSel.appendChild(defaultOpt);

      if (Array.isArray(ctx.state.monstersCache) && ctx.state.monstersCache.length > 0) {
        ctx.state.monstersCache.forEach((m) => {
          const opt = document.createElement("option");
          opt.value = m.id;
          opt.textContent = `👹 ${m.name || m.id} (Nv. ${m.level || 1} - ${m.archetype || 'Monstro'})`;
          targetSel.appendChild(opt);
        });
      }
    }

    // Itens Recompensa
    const itemSel = document.getElementById("quest-reward-item-id");
    if (itemSel) {
      itemSel.innerHTML = "";
      const noItemOpt = document.createElement("option");
      noItemOpt.value = "";
      noItemOpt.textContent = "Nenhum item";
      itemSel.appendChild(noItemOpt);

      if (Array.isArray(ctx.state.itemsCache) && ctx.state.itemsCache.length > 0) {
        ctx.state.itemsCache.forEach((it) => {
          const opt = document.createElement("option");
          opt.value = it.id;
          opt.textContent = `🗡️ ${it.name} [${(it.type || '').toUpperCase()}]`;
          itemSel.appendChild(opt);
        });
      }
    }

    // Mapas
    const mapSel = document.getElementById("quest-map-id");
    if (mapSel && Array.isArray(ctx.state.mapsCache) && ctx.state.mapsCache.length > 0) {
      mapSel.innerHTML = "";
      ctx.state.mapsCache.forEach((mp) => {
        const opt = document.createElement("option");
        opt.value = mp.id;
        opt.textContent = `🗺️ ${mp.name || mp.id}`;
        mapSel.appendChild(opt);
      });
    }
  }

  async function loadAdminQuests() {
    try {
      populateQuestDropdowns();
      questsCache = asArray(await apiFetch("/api/admin/quests"));
      renderAdminQuestsList();
      if (questsCache.length > 0 && !selectedQuestId) {
        populateQuestForm(questsCache[0]);
      }
    } catch (err) {
      console.error("[Quests Admin] Erro:", err);
    }
  }

  function classifyQuestGroup(q) {
    const id = String(q?.id || "").toLowerCase();
    const npc = String(q?.npc_id || "").toLowerCase();
    const cat = String(q?.category || "").toLowerCase();
    if (id.includes("tutorial") || id === "q_primeiro_passo") return { key: "tutorial", label: "Tutorial" };
    if (npc === "vesemir" || id.startsWith("q_vesemir_") || id.startsWith("q_ves_best_")) {
      if (cat === "bestiary" || cat === "bestiario" || id.includes("best")) return { key: "bestiario_vesemir", label: "Bestiário - Vesemir" };
      return { key: "principal_vesemir", label: "Principal - Vesemir" };
    }
    if (npc === "arminho" || id.startsWith("q_arminho_") || cat === "arminho_resources") return { key: "recursos_arminho", label: "Recursos - Arminho" };
    if (npc === "vernonroche" || id.startsWith("q_roche_") || cat === "roche_daily") return { key: "diaria_roche", label: "Diária - Vernon Roche" };
    if (npc === "ves" || id.startsWith("q_ves_") || cat === "ves_daily") return { key: "diaria_ves", label: "Diária - Ves" };
    if (npc === "gaunter" || id.startsWith("q_gaunter_") || cat === "gaunter_pacts") return { key: "pactos_gaunter", label: "Pactos - Gaunter" };
    if (npc.startsWith("npc_dlc_") || id.startsWith("q_dlc_")) return { key: "dlc", label: "Capítulo 6 (DLC)" };
    return { key: "secundarias", label: "Secundárias" };
  }

  function validateQuestIntegrity(q, qIdSet) {
    const issues = [];
    const maps = Array.isArray(ctx.state.mapsCache) ? ctx.state.mapsCache : [];
    const monsters = Array.isArray(ctx.state.monstersCache) ? ctx.state.monstersCache : [];
    const items = Array.isArray(ctx.state.itemsCache) ? ctx.state.itemsCache : [];
    const mapSet = new Set(maps.map((m) => String(m.id)));
    const monSet = new Set(monsters.flatMap((m) => [String(m.id), String(m.code || "")].filter(Boolean)));
    const itemSet = new Set(items.map((it) => String(it.id)));

    if (q.prerequisite_quest_id && !qIdSet.has(String(q.prerequisite_quest_id))) {
      issues.push(`prereq:${q.prerequisite_quest_id}`);
    }
    if (q.map_id && mapSet.size > 0 && !mapSet.has(String(q.map_id))) {
      issues.push(`mapa:${q.map_id}`);
    }
    if (q.reward_item_id && itemSet.size > 0 && !itemSet.has(String(q.reward_item_id))) {
      issues.push(`recompensa:${q.reward_item_id}`);
    }
    if (q.target_item_id && itemSet.size > 0 && !itemSet.has(String(q.target_item_id))) {
      issues.push(`item_alvo:${q.target_item_id}`);
    }
    const skipMonCheck = ["bestiary_count", "roche_patrol", "kill_any", "gaunter_pact"].includes(String(q.target_type || ""));
    const targetMon = skipMonCheck
      ? ""
      : (q.target_monster_code || ((q.target_type === "kill_monster" || q.target_type === "kill") ? q.target_id : ""));
    if (targetMon && monSet.size > 0 && !monSet.has(String(targetMon))) {
      issues.push(`alvo:${targetMon}`);
    }
    return issues;
  }

  function renderAdminQuestsList() {
    const list = document.getElementById("admin-quests-list");
    if (!list) return;
    list.innerHTML = "";

    const filterGroup = document.getElementById("filter-quest-category")?.value || "all";
    const qIdSet = new Set(questsCache.map((q) => String(q.id)));
    let totalBroken = 0;
    const enriched = questsCache.map((q) => {
      const grp = classifyQuestGroup(q);
      const issues = validateQuestIntegrity(q, qIdSet);
      if (issues.length > 0) totalBroken++;
      return { q, grp, issues };
    });

    const summaryEl = document.getElementById("admin-quests-summary");
    if (summaryEl) {
      summaryEl.innerHTML = `Total no banco: <b>${questsCache.length}</b> • Integridade: <span style="color:${totalBroken === 0 ? "#68d391" : "#fc8181"}">${totalBroken === 0 ? "OK (0 erros)" : `${totalBroken} alerta(s)`}</span>`;
    }

    const filtered = enriched.filter(({ grp }) => filterGroup === "all" || grp.key === filterGroup);
    const groupOrder = [
      "tutorial", "principal_vesemir", "bestiario_vesemir", "recursos_arminho",
      "diaria_roche", "diaria_ves", "pactos_gaunter", "secundarias", "dlc"
    ];
    const buckets = new Map();
    for (const item of filtered) {
      if (!buckets.has(item.grp.key)) buckets.set(item.grp.key, { label: item.grp.label, items: [] });
      buckets.get(item.grp.key).items.push(item);
    }

    const orderedKeys = groupOrder.filter((k) => buckets.has(k));
    for (const key of orderedKeys) {
      const bucket = buckets.get(key);
      const hdr = document.createElement("div");
      hdr.style.cssText = "padding: 5px 8px; margin-top: 4px; background: #1e1812; border-bottom: 1px solid #4a3723; color: #c8a258; font-size: 0.72rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.4px;";
      hdr.textContent = `${bucket.label} (${bucket.items.length})`;
      list.appendChild(hdr);

      bucket.items.forEach(({ q: quest, issues }) => {
        const item = document.createElement("div");
        item.className = `entity-item ${quest.id === selectedQuestId ? "active" : ""}`;
        item.style.display = "flex";
        item.style.flexDirection = "column";
        item.style.gap = "2px";
        item.style.padding = "6px 8px";
        item.style.cursor = "pointer";

        const tgt = quest.target_monster_code || quest.target_item_id || quest.target_id || quest.target_type || "-";
        const cnt = quest.target_count || quest.required_count || 1;
        const pre = quest.prerequisite_quest_id ? ` • Pré: ${quest.prerequisite_quest_id}` : "";
        const rew = `${Number(quest.reward_gold || 0)}g / ${Number(quest.reward_exp || 0)}xp${quest.reward_item_id ? ` + ${quest.reward_item_id}` : ""}`;
        const badge = issues.length === 0
          ? `<span style="color:#68d391; font-weight:700;">OK</span>`
          : `<span style="color:#fc8181; font-weight:700;">ERRO (${issues.join(", ")})</span>`;

        item.innerHTML = `
          <div style="display:flex; justify-content:space-between; gap:6px; align-items:center;">
            <span style="font-weight:bold; font-size:0.78rem; color:#ffd700; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${quest.title}</span>
            <span style="font-size:0.65rem;">${badge}</span>
          </div>
          <div style="font-size:0.66rem; color:#a89f91;">${quest.map_id || "Mundo"} • Alvo: ${tgt} x${cnt}${pre}</div>
          <div style="font-size:0.65rem; color:#8f8578;">Recompensa: ${rew}</div>
        `;

        item.addEventListener("click", () => {
          document.querySelectorAll("#admin-quests-list .entity-item").forEach(i => i.classList.remove("active"));
          item.classList.add("active");
          selectedQuestId = quest.id;
          populateQuestForm(quest);
        });
        list.appendChild(item);
      });
    }
  }

  function populateQuestForm(q) {
    if (!q) return;
    selectedQuestId = q.id;
    populateQuestDropdowns();
    const titleEl = document.getElementById("quest-editor-title");
    if (titleEl) titleEl.innerText = `Editar Missão: ${q.title}`;

    const setVal = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.value = val !== undefined && val !== null ? val : "";
    };

    setVal("quest-id", q.id);
    setVal("quest-category", q.category || "missoes");
    setVal("quest-title", q.title);
    setVal("quest-level-req", q.level_req || "Nv. 1+");
    setVal("quest-status", q.status || "active");
    setVal("quest-target-type", q.target_type || "kill_monster");
    setVal("quest-target-id", q.target_id || (ctx.state.monstersCache.some(m => m.id === q.target_type) ? q.target_type : ""));
    setVal("quest-target-count", q.target_count || 1);
    setVal("quest-map-id", q.map_id || "vizima");
    setVal("quest-reward-item-id", q.reward_item_id || "");
    setVal("quest-reward-item-count", q.reward_item_count || 1);
    setVal("quest-reward-gold", q.reward_gold || 50);
    setVal("quest-reward-exp", q.reward_exp || 150);
    setVal("quest-npc-id", q.npc_id || "");
    setVal("quest-prereq-id", q.prerequisite_quest_id || "");
    setVal("quest-description", q.description || "");
    setVal("quest-lore", q.lore || "");
  }

  document.getElementById("filter-quest-category")?.addEventListener("change", () => {
    renderAdminQuestsList();
  });

  document.getElementById("btn-new-quest-entry")?.addEventListener("click", () => {
    selectedQuestId = null;
    document.getElementById("admin-quest-form")?.reset();
    populateQuestDropdowns();
    const idEl = document.getElementById("quest-id");
    if (idEl) idEl.value = `q_${Date.now()}`;
    const titleEl = document.getElementById("quest-editor-title");
    if (titleEl) titleEl.innerText = "Nova Missão do Quadro de Avisos";
  });

  document.getElementById("admin-quest-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const id = document.getElementById("quest-id").value.trim();
    const category = document.getElementById("quest-category").value;
    const title = document.getElementById("quest-title").value.trim();
    const level_req = document.getElementById("quest-level-req").value.trim();
    const status = document.getElementById("quest-status").value;
    const target_type = document.getElementById("quest-target-type").value.trim();
    const target_id = document.getElementById("quest-target-id")?.value.trim() || "";
    const target_count = Number(document.getElementById("quest-target-count").value) || 1;
    const map_id = document.getElementById("quest-map-id")?.value || "vizima";
    const reward_item_id = document.getElementById("quest-reward-item-id")?.value || "";
    const reward_gold = Number(document.getElementById("quest-reward-gold").value) || 0;
    const reward_exp = Number(document.getElementById("quest-reward-exp").value) || 0;
    const npc_id = document.getElementById("quest-npc-id")?.value.trim() || "";
    const prerequisite_quest_id = document.getElementById("quest-prereq-id")?.value.trim() || null;
    const description = document.getElementById("quest-description").value.trim();
    const lore = document.getElementById("quest-lore").value.trim();

    try {
      const res = await fetch("/api/admin/quests", {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({
          id, category, title, level_req, status,
          target_type: target_id || target_type,
          target_id: target_id || target_type,
          target_monster_code: target_id || target_type,
          target_count, map_id, reward_item_id,
          reward_gold, reward_exp, npc_id, prerequisite_quest_id, description, lore
        })
      });
      const data = await res.json();
      if (data.ok) {
        showToast("📜 " + data.message, "success");
        selectedQuestId = id;
        await loadAdminQuests();
      } else {
        showToast("Erro: " + data.error, "error");
      }
    } catch (err) {
      showToast("Falha ao salvar missão: " + err.message, "error");
    }
  });

  document.getElementById("btn-delete-quest-entry")?.addEventListener("click", async () => {
    if (!selectedQuestId) {
      customAlert("Nenhuma missão selecionada para excluir.");
      return;
    }
    if (!await customConfirm(`Deseja realmente excluir a missão [${selectedQuestId}] do Quadro de Avisos?`)) return;
    try {
      const res = await fetch(`/api/admin/quests/${selectedQuestId}`, {
        method: "DELETE",
        headers: getHeaders()
      });
      const data = await res.json();
      if (data.ok) {
        customAlert("Missão removida com sucesso.");
        selectedQuestId = null;
        await loadAdminQuests();
      } else {
        customAlert("Erro: " + data.error);
      }
    } catch (err) {
      customAlert("Erro ao excluir: " + err.message);
    }
  });

  return {
    loadWitcherBestiary,
    renderWitcherBestiaryList,
    populateBestiaryForm,
    populateQuestDropdowns,
    loadAdminQuests,
    renderAdminQuestsList,
    populateQuestForm
  };
}
