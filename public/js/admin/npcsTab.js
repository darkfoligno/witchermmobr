import { escapeHtml, showToast, customAlert, customConfirm, getHeaders } from "./ui.js";

export function createNpcsModule(ctx) {
  // =========================================================================
  // MÓDULO DE GERENCIAMENTO DE NPCS & DIÁLOGOS (RPG MAKER MMO STUDIO)
  // =========================================================================
  let npcsCache = [];
  let currentNpcDialoguePages = [];
  let currentNpcShopItems = [];
  let npcFilterMode = "all";

  async function loadNpcs() {
    try {
      const res = await fetch("/api/admin/npcs", { headers: getHeaders() });
      if (!res.ok) throw new Error("Falha ao buscar NPCs");
      npcsCache = await res.json();
      ctx.state.npcsCache = npcsCache;
      populateNpcSpriteDropdown();
      populateNpcMapDropdown();
      renderFilteredNpcs();
      if (npcsCache.length > 0) {
        populateNpcForm(npcsCache[0]);
      } else {
        createNewNpc();
      }
    } catch (err) {
      console.error("[NPCs] Erro ao carregar:", err);
    }
  }

  function populateNpcSpriteDropdown() {
    const sel = document.getElementById("npc-sprite-select");
    if (!sel) return;
    const currentVal = sel.value;
    sel.innerHTML = "";
    
    if (Array.isArray(ctx.state.spritesCache) && ctx.state.spritesCache.length > 0) {
      ctx.state.spritesCache.forEach(s => {
        const opt = document.createElement("option");
        opt.value = s.key;
        const fw = s.frame_w || s.frameWidth || 48;
        const fh = s.frame_h || s.frameHeight || 48;
        const typeDesc = (s.cols === 1 || s.pattern === "1x1" || s.key === "gaunter") ? "1x1 Estático" : `${fw}x${fh}`;
        opt.textContent = `${s.key} (${typeDesc} - ${s.category || 'sprite'})`;
        sel.appendChild(opt);
      });
    } else {
      const sprites = [
        { key: "gaunter", label: "gaunter (1x1 Estático HD - NPC)" },
        { key: "geralt", label: "geralt (4x4 HD - Bruxo)" },
        { key: "yennefer", label: "yennefer (4x4 HD - Feiticeira)" },
        { key: "ciri", label: "ciri (4x4 HD - Heroína)" },
        { key: "triss", label: "triss (4x4 HD - Feiticeira)" },
        { key: "dandelion", label: "dandelion (4x4 HD - Bardo)" },
        { key: "shani", label: "shani (4x4 HD - Médica)" },
        { key: "priscilla", label: "priscilla (4x4 HD - Cantora)" },
        { key: "regis", label: "regis (4x4 HD - Vampiro Superior)" },
        { key: "dijkstra", label: "dijkstra (4x4 HD - Espião)" },
        { key: "keira", label: "keira (4x4 HD - Feiticeira)" },
        { key: "lambert", label: "lambert (4x4 HD - Bruxo)" },
        { key: "eskel", label: "eskel (4x4 HD - Bruxo)" },
        { key: "letho", label: "letho (4x4 HD - Bruxo Serpente)" },
        { key: "morkvarg", label: "morkvarg (4x4 HD - Lobisomem)" },
        { key: "aparicao", label: "aparicao (4x4 HD - Monstro)" },
        { key: "damadapeste", label: "damadapeste (4x4 HD - Boss)" },
        { key: "canoleta", label: "canoleta (Padrão 32x48 - Plebeu)" }
      ];

      sprites.forEach(s => {
        const opt = document.createElement("option");
        opt.value = s.key;
        opt.textContent = s.label;
        sel.appendChild(opt);
      });
    }

    if (currentVal) sel.value = currentVal;
  }

  function populateNpcMapDropdown() {
    const sel = document.getElementById("npc-map-select");
    if (!sel) return;
    const currentVal = sel.value;
    sel.innerHTML = `
      <option value="pomarbranco">Pomar Branco (HD)</option>
      <option value="encruzilhadadopomar">Encruzilhada do Pomar (HD)</option>
      <option value="ilhatarrafa">Ilha Tarrafa (HD)</option>
      <option value="vizima">Vizima (Capital Real)</option>
      <option value="kaer_morhen">Kaer Morhen</option>
    `;
    if (currentVal && currentVal !== "vila_teste_hd") sel.value = currentVal;
    else sel.value = "pomarbranco";
  }

  function renderFilteredNpcs() {
    const list = document.getElementById("npcs-list");
    if (!list) return;
    list.innerHTML = "";

    const filtered = npcsCache.filter(npc => {
      if (npcFilterMode === "all") return true;
      if (npcFilterMode === "dialogue") return npc.role_type === "dialogue";
      if (npcFilterMode === "merchant") return npc.role_type === "merchant";
      if (npcFilterMode === "quest") return npc.role_type === "quest_giver";
      return true;
    });

    if (filtered.length === 0) {
      list.innerHTML = "<div style='padding:12px; font-size:0.75rem; color:#718096; text-align:center;'>Nenhum NPC encontrado.</div>";
      return;
    }

    filtered.forEach(npc => {
      const item = document.createElement("div");
      item.className = "entity-item";
      item.dataset.id = npc.id;
      item.style = "display:flex; align-items:center; gap:8px; padding:6px 10px; cursor:pointer; border-bottom:1px solid #2d241c;";

      const roleIcon = {
        dialogue: "💬",
        merchant: "💰",
        quest_giver: "📜",
        teleporter: "⛵",
        blacksmith: "⚒️",
        guard: "🛡️"
      }[npc.role_type] || "🧙‍♂️";

      item.innerHTML = `
        <span style="font-size:1.1rem;">${roleIcon}</span>
        <div style="flex:1; overflow:hidden;">
          <div style="font-size:0.82rem; font-weight:bold; color:#ecc94b; white-space:nowrap; text-overflow:ellipsis; overflow:hidden;">${npc.name}</div>
          <div style="font-size:0.68rem; color:#a0aec0;">${npc.title || npc.role_type} • ${npc.map_id}</div>
        </div>
      `;

      item.onclick = () => {
        document.querySelectorAll("#npcs-list .entity-item").forEach(el => el.classList.remove("active"));
        item.classList.add("active");
        populateNpcForm(npc);
      };

      list.appendChild(item);
    });
  }

  let activeNpcDialoguePageIndex = 0;

  function populateNpcForm(npc) {
    if (document.getElementById("npc-id")) document.getElementById("npc-id").value = npc.id || "";
    if (document.getElementById("npc-name")) document.getElementById("npc-name").value = npc.name || "";
    if (document.getElementById("npc-title")) document.getElementById("npc-title").value = npc.title || "";
    if (document.getElementById("npc-sprite-select")) document.getElementById("npc-sprite-select").value = npc.sprite || "gaunter";
    const nScale = npc.scale || 0.24;
    if (document.getElementById("npc-scale")) document.getElementById("npc-scale").value = nScale;
    if (document.getElementById("npc-scale-slider")) document.getElementById("npc-scale-slider").value = nScale;
    if (document.getElementById("npc-scale-val")) document.getElementById("npc-scale-val").innerText = nScale;
    if (document.getElementById("npc-facing")) document.getElementById("npc-facing").value = npc.facing || "down";
    if (document.getElementById("npc-avatar-url")) document.getElementById("npc-avatar-url").value = npc.avatar_url || "";
    if (document.getElementById("npc-map-select")) document.getElementById("npc-map-select").value = (npc.map_id === "vila_teste_hd" ? "pomarbranco" : (npc.map_id || "pomarbranco"));
    if (document.getElementById("npc-x")) document.getElementById("npc-x").value = npc.x || 600;
    if (document.getElementById("npc-y")) document.getElementById("npc-y").value = npc.y || 620;
    if (document.getElementById("npc-radius")) document.getElementById("npc-radius").value = npc.interaction_radius || 96;
    if (document.getElementById("npc-is-active")) document.getElementById("npc-is-active").checked = npc.is_active !== 0;
    if (document.getElementById("npc-has-collision")) document.getElementById("npc-has-collision").checked = npc.has_collision !== 0;
    if (document.getElementById("npc-role-type")) document.getElementById("npc-role-type").value = npc.role_type || "dialogue";
    if (document.getElementById("npc-behavior")) document.getElementById("npc-behavior").value = npc.behavior || "static";

    updateNpcLivePreview(npc);
    renderNpcMinimap();

    let dlgObj = null;
    try {
      dlgObj = typeof npc.dialogue_data === "string" ? JSON.parse(npc.dialogue_data) : npc.dialogue_data;
    } catch { dlgObj = null; }

    currentNpcDialoguePages = (dlgObj && dlgObj.pages && Array.isArray(dlgObj.pages)) ? dlgObj.pages : (Array.isArray(dlgObj) ? dlgObj : [
      {
        id: "page_1",
        speaker: npc.name || "NPC",
        title: npc.title || "",
        text: "Saudações, forasteiro.",
        options: [{ label: "Adeus.", action: "close" }]
      }
    ]);
    activeNpcDialoguePageIndex = 0;
    renderNpcDialoguePages();

    let shopArr = [];
    try {
      shopArr = typeof npc.shop_items === "string" ? JSON.parse(npc.shop_items) : (npc.shop_items || []);
    } catch { shopArr = []; }
    currentNpcShopItems = Array.isArray(shopArr) ? shopArr : [];
    renderNpcShopItems();
  }

  function updateNpcLivePreview(npc) {
    const imgEl = document.getElementById("npc-preview-img");
    const nameEl = document.getElementById("npc-preview-name");
    const subEl = document.getElementById("npc-preview-sub");
    if (!imgEl || !nameEl || !subEl) return;

    const spriteKey = (npc && npc.sprite) || document.getElementById("npc-sprite-select")?.value || "gaunter";
    imgEl.src = `/sprites_padronizados/${spriteKey}.png?v=${Date.now()}`;
    nameEl.textContent = (npc && npc.name) || document.getElementById("npc-name")?.value || "NPC";
    const sc = (npc && npc.scale) || document.getElementById("npc-scale")?.value || 0.24;
    subEl.textContent = ((npc && npc.title) || document.getElementById("npc-title")?.value || "Personagem") + ` (escala: ${sc})`;
    ctx.actions.updateNpcScaleComparator();
  }

  function saveCurrentNpcPageFromForm() {
    if (!currentNpcDialoguePages || currentNpcDialoguePages.length === 0) return;
    const activePage = currentNpcDialoguePages[activeNpcDialoguePageIndex];
    if (!activePage) return;
    const idEl = document.getElementById("active-page-id");
    const spkEl = document.getElementById("active-page-speaker");
    const titEl = document.getElementById("active-page-title");
    const txtEl = document.getElementById("active-page-text");
    if (idEl) activePage.id = idEl.value.trim();
    if (spkEl) activePage.speaker = spkEl.value.trim();
    if (titEl) activePage.title = titEl.value.trim();
    if (txtEl) activePage.text = txtEl.value;
  }

  function renderNpcDialoguePages() {
    const sidebar = document.getElementById("npc-dialogue-pages-sidebar");
    const editorPane = document.getElementById("npc-dialogue-page-editor-pane");
    if (!sidebar || !editorPane) return;

    if (!Array.isArray(currentNpcDialoguePages) || currentNpcDialoguePages.length === 0) {
      currentNpcDialoguePages = [
        {
          id: "page_1",
          speaker: document.getElementById("npc-name")?.value || "NPC",
          title: document.getElementById("npc-title")?.value || "",
          text: "Saudações, forasteiro.",
          options: [{ label: "Adeus.", action: "close" }]
        }
      ];
    }

    if (activeNpcDialoguePageIndex >= currentNpcDialoguePages.length) {
      activeNpcDialoguePageIndex = Math.max(0, currentNpcDialoguePages.length - 1);
    }

    // 1. Renderiza Sidebar
    sidebar.innerHTML = "";
    currentNpcDialoguePages.forEach((page, idx) => {
      if (!page.id) page.id = `page_${idx + 1}`;
      if (!page.options) page.options = [];

      const item = document.createElement("div");
      const isActive = idx === activeNpcDialoguePageIndex;
      item.style.cssText = `
        padding: 6px 8px;
        border-radius: 4px;
        cursor: pointer;
        background: ${isActive ? "#3d2b17" : "#14100c"};
        border: 1px solid ${isActive ? "#ecc94b" : "#4a3828"};
        transition: all 0.15s ease;
      `;

      const snippet = (page.text || "(Sem texto)").slice(0, 22) + ((page.text || "").length > 22 ? "..." : "");
      item.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <strong style="font-size:0.75rem; color:${isActive ? '#f6e05e' : '#e2e8f0'};">📖 ${idx + 1}. ${page.id}</strong>
          <span style="font-size:0.65rem; color:#a0aec0; background:rgba(0,0,0,0.4); padding:1px 4px; border-radius:3px;">${page.options.length} opç</span>
        </div>
        <div style="font-size:0.68rem; color:#718096; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; margin-top:2px;">
          ${snippet}
        </div>
      `;

      item.onclick = () => {
        saveCurrentNpcPageFromForm();
        activeNpcDialoguePageIndex = idx;
        renderNpcDialoguePages();
      };

      sidebar.appendChild(item);
    });

    // 2. Renderiza Painel Direito (Página Ativa)
    const activePage = currentNpcDialoguePages[activeNpcDialoguePageIndex];
    if (!activePage) return;

    editorPane.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #4a3828; padding-bottom:8px; flex-wrap:wrap; gap:8px;">
        <div style="display:flex; align-items:center; gap:8px;">
          <span style="color:#ecc94b; font-weight:bold; font-size:0.86rem;">📖 Página ${activeNpcDialoguePageIndex + 1}:</span>
          <input type="text" id="active-page-id" value="${activePage.id || ''}" placeholder="id_da_pagina" style="width:120px; background:#120e0b; border:1px solid #5a4228; color:#f6e05e; padding:3px 6px; font-size:0.75rem; border-radius:3px; font-family:monospace;" title="ID desta página para referências de 'Ir para Página'">
        </div>
        <div style="display:flex; align-items:center; gap:6px;">
          <input type="text" id="active-page-speaker" value="${activePage.speaker || ''}" placeholder="Locutor (ex: Gaunter)" style="width:130px; background:#120e0b; border:1px solid #5a4228; color:#fff; padding:3px 6px; font-size:0.75rem; border-radius:3px;">
          <input type="text" id="active-page-title" value="${activePage.title || ''}" placeholder="Título (ex: Mercador)" style="width:110px; background:#120e0b; border:1px solid #5a4228; color:#a0aec0; padding:3px 6px; font-size:0.75rem; border-radius:3px;">
          <button type="button" id="btn-del-active-page" class="btn-micro danger" style="padding:2px 8px; font-size:0.75rem;">✕ Excluir</button>
        </div>
      </div>

      <!-- Falas do NPC -->
      <div>
        <label style="display:block; font-size:0.74rem; color:#cbd5e0; margin-bottom:3px; font-weight:bold;">💬 Falas do NPC / Narração:</label>
        <textarea id="active-page-text" rows="3" style="width:100%; box-sizing:border-box; background:#120e0b; border:1px solid #5a4228; color:#fff; padding:8px; border-radius:4px; font-size:0.82rem; resize:vertical; font-family:'MedievalSharp', Georgia, serif;">${activePage.text || ''}</textarea>
      </div>

      <!-- Opções de Resposta do Jogador -->
      <div style="background: #14100c; border: 1px solid #4a3828; border-radius: 5px; padding: 10px;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
          <div style="display:flex; align-items:center; gap:6px;">
            <span style="font-size:0.9rem;">💬</span>
            <span style="font-size:0.76rem; color:#ecc94b; font-weight:bold;">Opções de Resposta & Ações Resultantes:</span>
          </div>
          <button type="button" id="btn-add-active-page-option" class="btn-micro" style="background:#234e52; color:#e6fffa; font-size:0.72rem; padding:3px 8px; cursor:pointer;">+ Adicionar Resposta</button>
        </div>
        <div id="active-page-options-list" style="display:flex; flex-direction:column; gap:6px;"></div>
      </div>
    `;

    document.getElementById("active-page-id").onchange = (e) => {
      activePage.id = e.target.value.trim();
      renderNpcDialoguePages();
    };
    document.getElementById("active-page-speaker").onchange = (e) => activePage.speaker = e.target.value;
    document.getElementById("active-page-title").onchange = (e) => activePage.title = e.target.value;
    document.getElementById("active-page-text").oninput = (e) => {
      activePage.text = e.target.value;
      const snippet = (e.target.value || "(Sem texto)").slice(0, 22) + (e.target.value.length > 22 ? "..." : "");
      const sbItem = sidebar.children[activeNpcDialoguePageIndex];
      if (sbItem) {
        const textEl = sbItem.querySelector("div:last-child");
        if (textEl) textEl.textContent = snippet;
      }
    };

    document.getElementById("btn-del-active-page").onclick = async () => {
      if (currentNpcDialoguePages.length <= 1) {
        customAlert("O NPC precisa ter pelo menos 1 página de diálogo.");
        return;
      }
      if (await customConfirm(`Deseja excluir a página ${activeNpcDialoguePageIndex + 1}?`)) {
        currentNpcDialoguePages.splice(activeNpcDialoguePageIndex, 1);
        activeNpcDialoguePageIndex = Math.max(0, activeNpcDialoguePageIndex - 1);
        renderNpcDialoguePages();
      }
    };

    document.getElementById("btn-add-active-page-option").onclick = () => {
      activePage.options.push({ label: "Nova Opção", action: "close" });
      renderNpcDialoguePages();
    };

    const optList = document.getElementById("active-page-options-list");
    if (!activePage.options || activePage.options.length === 0) {
      optList.innerHTML = `<span style="font-size:0.72rem; color:#718096; font-style:italic;">Nenhuma resposta cadastrada. Clique em '+ Adicionar Resposta'.</span>`;
    } else {
      activePage.options.forEach((opt, oIdx) => {
        const optRow = document.createElement("div");
        optRow.style.cssText = "display:flex; gap:6px; align-items:center; background:#18130e; padding:6px 8px; border-radius:4px; border:1px solid #4a3828; flex-wrap:wrap;";

        let pageOptionsHtml = "";
        currentNpcDialoguePages.forEach((p, pIdx) => {
          const isSel = (opt.targetPage === p.id) || (opt.target === p.id) || (!opt.targetPage && !opt.target && pIdx === 0);
          pageOptionsHtml += `<option value="${p.id}" ${isSel ? 'selected' : ''}>Pág ${pIdx + 1}: ${p.id}</option>`;
        });

        const optLabel = opt.label || opt.text || "";
        const optAction = opt.action || "close";

        optRow.innerHTML = `
          <span style="color:#a0aec0; font-weight:bold; font-size:0.74rem;">[${oIdx + 1}]</span>
          <input type="text" class="opt-text" value="${optLabel}" placeholder="Texto da escolha do jogador..." style="flex:1; min-width:130px; background:#120e0b; border:1px solid #5a4228; color:#fff; padding:3px 6px; font-size:0.75rem; border-radius:3px;">
          <select class="opt-action" style="background:#120e0b; border:1px solid #5a4228; color:#f6e05e; padding:3px 6px; font-size:0.75rem; border-radius:3px;">
            <option value="close" ${optAction === 'close' ? 'selected' : ''}>🚪 Fechar Diálogo</option>
            <option value="page" ${(optAction === 'page' || optAction === 'goto_page') ? 'selected' : ''}>➡️ Ir para Página</option>
            <option value="open_shop" ${(optAction === 'shop' || optAction === 'open_shop' || optAction === 'open_npc_shop') ? 'selected' : ''}>🛒 Abrir Loja (20 Slots / Vender 50%)</option>
            <option value="open_market" ${optAction === 'open_market' ? 'selected' : ''}>🏛️ Abrir Casa de Leilões</option>
            <option value="accept_quest" ${(optAction === 'quest' || optAction === 'accept_quest') ? 'selected' : ''}>📜 Aceitar / Entregar Missão</option>
            <option value="turn_in_quest" ${optAction === 'turn_in_quest' ? 'selected' : ''}>🎁 Entregar Missão Concluída</option>
            <option value="portal_hub" ${optAction === 'portal_hub' ? 'selected' : ''}>🌀 Hub de Portais (Avallac'h)</option>
            <option value="wild_hunt_boss" ${optAction === 'wild_hunt_boss' ? 'selected' : ''}>⚔️ Portal Chefe Caçada Selvagem</option>
            <option value="loan_request" ${optAction === 'loan_request' ? 'selected' : ''}>💰 Solicitar Empréstimo (Vivaldi)</option>
            <option value="roche_daily" ${optAction === 'roche_daily' ? 'selected' : ''}>🛡️ Missão Diária (Roche)</option>
            <option value="ves_daily" ${optAction === 'ves_daily' ? 'selected' : ''}>⚔️ Diária por Herói (Ves)</option>
            <option value="ves_coliseum" ${optAction === 'ves_coliseum' ? 'selected' : ''}>🏟️ Coliseu PvP (Ves)</option>
            <option value="gaunter_meta" ${optAction === 'gaunter_meta' ? 'selected' : ''}>👁️ Visão Metagame (Gaunter)</option>
            <option value="gaunter_riddle" ${optAction === 'gaunter_riddle' ? 'selected' : ''}>❓ Enigmas Canônicos (Gaunter)</option>
            <option value="gaunter_cards" ${optAction === 'gaunter_cards' ? 'selected' : ''}>🃏 Trocar Cartas Gwent (Gaunter)</option>
            <option value="barao_duel" ${optAction === 'barao_duel' ? 'selected' : ''}>🥊 Duelo valendo Coroas (Barão)</option>
            <option value="barao_world_boss" ${optAction === 'barao_world_boss' ? 'selected' : ''}>👹 World Boss Kaer Morhen (Barão)</option>
            <option value="arminho_heal" ${optAction === 'arminho_heal' ? 'selected' : ''}>💚 Curar 100% PV (Arminho)</option>
            <option value="arminho_collect" ${optAction === 'arminho_collect' ? 'selected' : ''}>🌿 Coleta por Mapa (Arminho)</option>
            <option value="crach_train" ${optAction === 'crach_train' ? 'selected' : ''}>⏳ Treinar Herói Offline (Crach)</option>
            <option value="crach_claim" ${optAction === 'crach_claim' ? 'selected' : ''}>🎓 Resgatar Herói (Crach)</option>
            <option value="crach_drakkar" ${optAction === 'crach_drakkar' ? 'selected' : ''}>⛵ Duelar no Drakkar 3v3 (Crach)</option>
            <option value="heal" ${optAction === 'heal' ? 'selected' : ''}>❤️ Curar / Descansar</option>
          </select>
          <div class="opt-page-target-wrap" style="display:${(optAction === 'page' || optAction === 'goto_page') ? 'inline-flex' : 'none'}; align-items:center; gap:4px;">
            <span style="font-size:0.7rem; color:#cbd5e0;">Destino:</span>
            <select class="opt-target-page" style="background:#120e0b; border:1px solid #5a4228; color:#63b3ed; padding:3px 6px; font-size:0.75rem; border-radius:3px;">
              ${pageOptionsHtml}
            </select>
          </div>
          <input type="text" class="opt-quest-id" value="${opt.questId || ''}" placeholder="questId (se missão)" style="display:${(optAction === 'quest' || optAction === 'accept_quest' || optAction === 'turn_in_quest') ? 'inline-block' : 'none'}; width:135px; background:#120e0b; border:1px solid #5a4228; color:#9ae6b4; padding:3px 6px; font-size:0.72rem; border-radius:3px; font-family:monospace;">
          <button type="button" class="btn-micro danger btn-del-opt" style="padding:2px 6px; font-size:0.7rem;">✕</button>
        `;

        optRow.querySelector(".opt-text").onchange = (e) => {
          opt.label = e.target.value;
          opt.text = e.target.value;
        };
        optRow.querySelector(".opt-action").onchange = (e) => {
          opt.action = e.target.value;
          const targetWrap = optRow.querySelector(".opt-page-target-wrap");
          const questInp = optRow.querySelector(".opt-quest-id");
          if (targetWrap) targetWrap.style.display = (opt.action === "page" || opt.action === "goto_page") ? "inline-flex" : "none";
          if (questInp) questInp.style.display = (opt.action === "quest" || opt.action === "accept_quest" || opt.action === "turn_in_quest") ? "inline-block" : "none";
          if ((opt.action === "page" || opt.action === "goto_page") && !opt.targetPage && !opt.target) {
            opt.targetPage = currentNpcDialoguePages[0]?.id || "page_1";
            opt.target = opt.targetPage;
          }
        };
        optRow.querySelector(".opt-quest-id")?.addEventListener("change", (e) => {
          opt.questId = e.target.value.trim();
        });
        optRow.querySelector(".opt-target-page")?.addEventListener("change", (e) => {
          opt.targetPage = e.target.value;
          opt.target = e.target.value;
        });
        optRow.querySelector(".btn-del-opt").onclick = () => {
          activePage.options.splice(oIdx, 1);
          renderNpcDialoguePages();
        };

        optList.appendChild(optRow);
      });
    }
  }

  // Mini-Mapa Interativo de NPCs
  const NPC_MAP_VISUALS = {
    "pomarbranco": { img: "/assets/maps/pomarbranco.png", width: 1376, height: 768 },
    "ilhatarrafa": { img: "/assets/maps/ilhatarrafa.png", width: 1376, height: 768 },
    "encruzilhadadopomar": { img: "/assets/maps/encruzilhadadopomar.png", width: 1376, height: 768 },
    "map_parallax_751753": { img: "/assets/maps/pomarbranco.png", width: 2048, height: 1600 },
    "vizima": { img: "/assets/maps/vizima_full.png", width: 1024, height: 768 },
    "kaer_morhen": { img: "/assets/maps/kaerm.jpeg", width: 1280, height: 960 }
  };

  let minimapCachedImage = null;
  let minimapCurrentMapId = null;

  function renderNpcMinimap() {
    const canvas = document.getElementById("npc-minimap-canvas");
    if (!canvas) return;
    const container = document.getElementById("npc-minimap-container");
    if (container) {
      canvas.width = container.clientWidth || 300;
      canvas.height = container.clientHeight || 260;
    }

    const mapId = document.getElementById("npc-map-select")?.value || "pomarbranco";
    const mapInfo = NPC_MAP_VISUALS[mapId] || NPC_MAP_VISUALS["pomarbranco"];

    const xVal = parseFloat(document.getElementById("npc-x")?.value) || 600;
    const yVal = parseFloat(document.getElementById("npc-y")?.value) || 620;
    const radius = parseFloat(document.getElementById("npc-radius")?.value) || 96;

    const coordsDisplay = document.getElementById("npc-minimap-coords-display");
    if (coordsDisplay) {
      coordsDisplay.textContent = `📍 X: ${Math.round(xVal)}, Y: ${Math.round(yVal)} | Raio: ${radius}px`;
    }

    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    function drawMinimapContents(img) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (img) {
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      } else {
        ctx.fillStyle = "#16120e";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }

      // Projeção de coordenadas
      const scaleX = canvas.width / mapInfo.width;
      const scaleY = canvas.height / mapInfo.height;
      const cx = xVal * scaleX;
      const cy = yVal * scaleY;
      const rx = radius * scaleX;
      const ry = radius * scaleY;

      // Círculo de Raio de Interação
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(236, 201, 75, 0.25)";
      ctx.fill();
      ctx.strokeStyle = "#ecc94b";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 3]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Pin / Marcador de Posição
      ctx.beginPath();
      ctx.arc(cx, cy, 6, 0, Math.PI * 2);
      ctx.fillStyle = "#e53e3e";
      ctx.fill();
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 2;
      ctx.stroke();

      // Ponto central dourado
      ctx.beginPath();
      ctx.arc(cx, cy, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = "#ecc94b";
      ctx.fill();

      // Rótulo
      ctx.font = "bold 10px sans-serif";
      ctx.fillStyle = "#fff";
      ctx.textAlign = "center";
      ctx.shadowColor = "#000";
      ctx.shadowBlur = 4;
      const npcName = document.getElementById("npc-name")?.value || "NPC";
      ctx.fillText(npcName, cx, Math.max(12, cy - 10));
      ctx.shadowBlur = 0;
    }

    if (minimapCachedImage && minimapCurrentMapId === mapId) {
      drawMinimapContents(minimapCachedImage);
    } else {
      const img = new Image();
      img.src = mapInfo.img;
      img.onload = () => {
        minimapCachedImage = img;
        minimapCurrentMapId = mapId;
        drawMinimapContents(img);
      };
      img.onerror = () => {
        drawMinimapContents(null);
      };
    }
  }

  function setupNpcMinimapEvents() {
    const canvas = document.getElementById("npc-minimap-canvas");
    if (!canvas) return;

    function handleMapClick(e) {
      const mapId = document.getElementById("npc-map-select")?.value || "pomarbranco";
      const mapInfo = NPC_MAP_VISUALS[mapId] || NPC_MAP_VISUALS["pomarbranco"];
      const rect = canvas.getBoundingClientRect();
      const clickX = e.clientX - rect.left;
      const clickY = e.clientY - rect.top;

      const scaleX = canvas.width / mapInfo.width;
      const scaleY = canvas.height / mapInfo.height;

      const worldX = Math.round(Math.max(0, Math.min(mapInfo.width, clickX / scaleX)));
      const worldY = Math.round(Math.max(0, Math.min(mapInfo.height, clickY / scaleY)));

      const xInput = document.getElementById("npc-x");
      const yInput = document.getElementById("npc-y");
      if (xInput) xInput.value = worldX;
      if (yInput) yInput.value = worldY;

      renderNpcMinimap();
    }

    canvas.addEventListener("click", handleMapClick);

    // Botões de preset de raio
    document.querySelectorAll(".btn-radius-preset").forEach(btn => {
      btn.addEventListener("click", () => {
        const rad = parseInt(btn.dataset.radius, 10);
        const radInput = document.getElementById("npc-radius");
        if (radInput) radInput.value = rad;
        renderNpcMinimap();
      });
    });

    document.getElementById("npc-x")?.addEventListener("input", () => renderNpcMinimap());
    document.getElementById("npc-y")?.addEventListener("input", () => renderNpcMinimap());
    document.getElementById("npc-radius")?.addEventListener("input", () => renderNpcMinimap());
    document.getElementById("npc-map-select")?.addEventListener("change", () => {
      minimapCachedImage = null;
      renderNpcMinimap();
    });
  }

  function renderNpcShopItems() {
    const container = document.getElementById("npc-shop-items-list");
    if (!container) return;
    container.innerHTML = "";

    if (currentNpcShopItems.length === 0) {
      container.innerHTML = "<span style='font-size:0.75rem; color:#718096; font-style:italic;'>Nenhum item à venda. Clique em '+ Adicionar Item à Loja' (até 20 slots).</span>";
      return;
    }

    const catalogItems = Array.isArray(ctx.state.itemsCache) ? ctx.state.itemsCache : [];
    currentNpcShopItems.forEach((item, idx) => {
      const curItemId = item.item_id || item.itemId || item.id || "";
      const row = document.createElement("div");
      row.style = "display:flex; gap:8px; align-items:center; background:#1a1510; padding:6px 10px; border-radius:4px; border:1px solid #5a4228; flex-wrap:wrap;";
      const optsHtml = [`<option value="">-- Item do Banco --</option>`]
        .concat(catalogItems.map((it) => `<option value="${it.id}" ${it.id === curItemId ? "selected" : ""}>${it.name} (${it.value || 0}g)</option>`))
        .join("");

      row.innerHTML = `
        <span style="font-size:0.7rem; color:#a0aec0; font-weight:bold;">#${idx + 1}</span>
        <select class="shop-item-select" style="flex:2; min-width:160px; background:#120e0b; border:1px solid #705335; color:#fff; padding:3px 6px; font-size:0.75rem; border-radius:3px;">${optsHtml}</select>
        <input type="text" class="shop-item-name" value="${item.name || ''}" placeholder="Nome do item" style="flex:2; min-width:120px; background:#120e0b; border:1px solid #705335; color:#fff; padding:3px 6px; font-size:0.75rem; border-radius:3px;">
        <span style="font-size:0.72rem; color:#ecc94b;">Preço:</span>
        <input type="number" class="shop-item-price" value="${item.price ?? 100}" min="0" style="width:76px; background:#120e0b; border:1px solid #705335; color:#ecc94b; padding:3px 6px; font-size:0.75rem; border-radius:3px;">
        <input type="text" class="shop-item-desc" value="${item.desc || ''}" placeholder="Descrição / Efeito" style="flex:2; min-width:140px; background:#120e0b; border:1px solid #705335; color:#a0aec0; padding:3px 6px; font-size:0.75rem; border-radius:3px;">
        <button type="button" class="btn-micro danger btn-del-shop" style="padding:3px 6px;">✕</button>
      `;

      row.querySelector(".shop-item-select").onchange = (e) => {
        const chosenId = e.target.value;
        const found = catalogItems.find((x) => x.id === chosenId);
        if (found) {
          item.item_id = found.id;
          item.name = found.name;
          item.price = Number(found.value || 50);
          item.desc = found.description || "";
          item.icon_url = found.icon_url || "";
          renderNpcShopItems();
        }
      };
      row.querySelector(".shop-item-name").onchange = (e) => item.name = e.target.value;
      row.querySelector(".shop-item-price").onchange = (e) => item.price = parseInt(e.target.value, 10) || 0;
      row.querySelector(".shop-item-desc").onchange = (e) => item.desc = e.target.value;
      row.querySelector(".btn-del-shop").onclick = () => {
        currentNpcShopItems.splice(idx, 1);
        renderNpcShopItems();
      };

      container.appendChild(row);
    });
  }

  function createNewNpc() {
    const newNpc = {
      id: "novo_npc_" + Math.floor(Math.random() * 900 + 100),
      name: "Novo Personagem",
      title: "Viajante",
      sprite: "gaunter",
      scale: 0.24,
      facing: "down",
      avatar_url: "/sprites_padronizados/gaunter.png",
      map_id: "pomarbranco",
      x: 680,
      y: 400,
      interaction_radius: 60,
      is_active: 1,
      has_collision: 1,
      role_type: "dialogue",
      behavior: "static",
      dialogue_data: {
        pages: [
          {
            id: "page_intro",
            speaker: "Novo Personagem",
            text: "Olá, forasteiro. O que procura?",
            options: [{ text: "Adeus.", action: "close" }]
          }
        ]
      },
      shop_items: []
    };
    populateNpcForm(newNpc);
  }

  // Ouvintes de eventos da aba de NPCs
  document.getElementById("btn-new-npc")?.addEventListener("click", createNewNpc);

  document.getElementById("btn-add-dialogue-page")?.addEventListener("click", () => {
    saveCurrentNpcPageFromForm();
    const nextIdx = currentNpcDialoguePages.length + 1;
    currentNpcDialoguePages.push({
      id: `page_${nextIdx}`,
      speaker: document.getElementById("npc-name")?.value || "NPC",
      title: document.getElementById("npc-title")?.value || "",
      text: "",
      options: [{ label: "Adeus.", action: "close" }]
    });
    activeNpcDialoguePageIndex = currentNpcDialoguePages.length - 1;
    renderNpcDialoguePages();
  });

  // Assistente Gemini IA para NPCs


  document.getElementById("btn-add-shop-item")?.addEventListener("click", () => {
    currentNpcShopItems.push({
      name: "Novo Item Raro",
      price: 250,
      desc: "Item misterioso vendido por este mercador."
    });
    renderNpcShopItems();
  });

  document.getElementById("npc-sprite-select")?.addEventListener("change", () => {
    updateNpcLivePreview();
    renderNpcMinimap();
  });
  const nScaleInp = document.getElementById("npc-scale");
  const nScaleSlider = document.getElementById("npc-scale-slider");
  const nScaleVal = document.getElementById("npc-scale-val");
  if (nScaleInp && nScaleSlider) {
    nScaleSlider.addEventListener("input", (e) => {
      nScaleInp.value = e.target.value;
      if (nScaleVal) nScaleVal.innerText = e.target.value;
      updateNpcLivePreview();
    });
    nScaleInp.addEventListener("input", (e) => {
      nScaleSlider.value = e.target.value;
      if (nScaleVal) nScaleVal.innerText = e.target.value;
      updateNpcLivePreview();
    });
  } else if (nScaleInp) {
    nScaleInp.addEventListener("input", () => updateNpcLivePreview());
  }
  document.getElementById("npc-name")?.addEventListener("input", () => {
    updateNpcLivePreview();
    renderNpcMinimap();
  });
  document.getElementById("npc-title")?.addEventListener("input", () => updateNpcLivePreview());

  // Inicializa eventos do mini-mapa
  setupNpcMinimapEvents();

  // Filtros de NPCs
  const npcFilterBtns = [
    { id: "filter-npcs-all", mode: "all" },
    { id: "filter-npcs-dialogue", mode: "dialogue" },
    { id: "filter-npcs-merchant", mode: "merchant" },
    { id: "filter-npcs-quest", mode: "quest" }
  ];
  npcFilterBtns.forEach(fb => {
    document.getElementById(fb.id)?.addEventListener("click", () => {
      npcFilterBtns.forEach(b => document.getElementById(b.id)?.classList.remove("active"));
      document.getElementById(fb.id)?.classList.add("active");
      npcFilterMode = fb.mode;
      renderFilteredNpcs();
    });
  });

  // Salvar NPC
  document.getElementById("npc-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    saveCurrentNpcPageFromForm();

    const payload = {
      id: document.getElementById("npc-id").value.trim(),
      name: document.getElementById("npc-name").value.trim(),
      title: document.getElementById("npc-title").value.trim(),
      sprite: document.getElementById("npc-sprite-select").value,
      scale: parseFloat(document.getElementById("npc-scale").value) || 0.24,
      facing: document.getElementById("npc-facing").value,
      avatar_url: document.getElementById("npc-avatar-url").value.trim(),
      map_id: document.getElementById("npc-map-select").value,
      x: parseFloat(document.getElementById("npc-x").value) || 0,
      y: parseFloat(document.getElementById("npc-y").value) || 0,
      interaction_radius: parseFloat(document.getElementById("npc-radius").value) || 96,
      is_active: document.getElementById("npc-is-active").checked ? 1 : 0,
      has_collision: document.getElementById("npc-has-collision").checked ? 1 : 0,
      role_type: document.getElementById("npc-role-type").value,
      behavior: document.getElementById("npc-behavior").value,
      dialogue_data: { pages: currentNpcDialoguePages },
      shop_items: currentNpcShopItems,
      quest_ids: []
    };

    try {
      const res = await fetch("/api/admin/npcs", {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (data.ok) {
        showToast("✨ NPC salvo com sucesso no banco de dados!", "success");
        await loadNpcs();
      } else {
        customAlert("Erro ao salvar NPC: " + data.error);
      }
    } catch (err) {
      customAlert("Erro de conexão ao salvar NPC: " + err.message);
    }
  });

  // Excluir NPC
  document.getElementById("btn-delete-npc")?.addEventListener("click", async () => {
    const npcId = document.getElementById("npc-id")?.value;
    if (!npcId) return;
    if (!await customConfirm(`Deseja realmente excluir o NPC "${npcId}"?`)) return;

    try {
      const res = await fetch(`/api/admin/npcs/${npcId}`, {
        method: "DELETE",
        headers: getHeaders()
      });
      const data = await res.json();
      if (data.ok) {
        customAlert("NPC excluído com sucesso!");
        await loadNpcs();
      } else {
        customAlert("Erro ao excluir NPC: " + data.error);
      }
    } catch (err) {
      customAlert("Erro de conexão ao excluir NPC: " + err.message);
    }
  });

  // =========================================================================
  // 🗺️ UPLOAD DIRETO DE MAPAS HD (.PNG / .JPG / .JFIF)
  // =========================================================================
  document.getElementById("btn-open-upload-hd-map")?.addEventListener("click", () => {
    document.getElementById("modal-upload-hd-map")?.classList.remove("hidden");
    const nameInput = document.getElementById("hd-map-name-input");
    const idInput = document.getElementById("hd-map-id-input");
    const statusEl = document.getElementById("hd-map-upload-status");
    if (statusEl) statusEl.textContent = "";
    if (nameInput && !nameInput.value) nameInput.value = "Novo Mapa HD";
    if (idInput && !idInput.value) idInput.value = "novo_mapa_hd_" + Math.floor(Math.random() * 1000);
  });

  document.getElementById("btn-close-upload-hd-modal")?.addEventListener("click", () => {
    document.getElementById("modal-upload-hd-map")?.classList.add("hidden");
  });
  document.getElementById("btn-cancel-upload-hd")?.addEventListener("click", () => {
    document.getElementById("modal-upload-hd-map")?.classList.add("hidden");
  });

  document.getElementById("form-upload-hd-map")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const nameInput = document.getElementById("hd-map-name-input");
    const idInput = document.getElementById("hd-map-id-input");
    const fileInput = document.getElementById("hd-map-file-input");
    const statusEl = document.getElementById("hd-map-upload-status");
    const submitBtn = document.getElementById("btn-submit-upload-hd");

    const file = fileInput?.files?.[0];
    if (!file) {
      showToast("Selecione um arquivo de imagem!", "warning");
      return;
    }

    const mapName = nameInput.value.trim() || "Mapa HD";
    const mapId = idInput.value.trim().toLowerCase().replace(/[^a-z0-9_]/g, "_");

    if (statusEl) statusEl.innerHTML = `<span style="color:#ecc94b;">⏳ Processando imagem e gerando mapa HD autoritativo...</span>`;
    if (submitBtn) submitBtn.disabled = true;

    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const res = await fetch("/api/admin/maps/upload-hd", {
          method: "POST",
          headers: getHeaders(),
          body: JSON.stringify({
            filename: file.name,
            base64Data: reader.result,
            mapId,
            mapName
          })
        });
        const data = await res.json();
        if (data.ok) {
          if (statusEl) statusEl.innerHTML = `<span style="color:#48bb78;">✅ ${data.message}</span>`;
          showToast(`Mapa HD '${mapName}' criado e processado com sucesso!`, "success");
          document.getElementById("modal-upload-hd-map")?.classList.add("hidden");
          await ctx.actions.loadMapsList();
          await ctx.actions.loadMapData(mapId);
        } else {
          if (statusEl) statusEl.innerHTML = `<span style="color:#f56565;">❌ ${data.error || 'Erro ao processar mapa.'}</span>`;
          showToast(data.error || "Erro ao processar mapa", "error");
        }
      } catch (err) {
        if (statusEl) statusEl.innerHTML = `<span style="color:#f56565;">❌ Falha na conexão: ${err.message}</span>`;
        showToast("Falha na requisição: " + err.message, "error");
      } finally {
        if (submitBtn) submitBtn.disabled = false;
      }
    };
    reader.readAsDataURL(file);
  });

  return {
    loadNpcs,
    populateNpcSpriteDropdown,
    populateNpcMapDropdown,
    renderFilteredNpcs,
    populateNpcForm,
    updateNpcLivePreview,
    renderNpcDialoguePages,
    renderNpcMinimap,
    renderNpcShopItems,
    createNewNpc,
    getNpcsCache: () => npcsCache,
    setNpcsCache: (v) => { npcsCache = v; }
  };
}
