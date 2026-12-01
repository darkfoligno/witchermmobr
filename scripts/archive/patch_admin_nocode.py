import re

with open('public/js/admin.js', 'r', encoding='utf-8') as f:
    content = f.read()

# Define the start and end of the block to replace
start_needle = "  async function openSpawnMonsterModal(tileX, tileY, existingSpawn = null) {"
end_needle = "  function populateSwitchesDropdown() {"

start_pos = content.find(start_needle)
end_pos = content.find(end_needle)

assert start_pos != -1, "start_needle not found"
assert end_pos != -1, "end_needle not found"
assert start_pos < end_pos, "start_pos >= end_pos"

nocode_replacement = '''  // =========================================================================
  // MODAL: SELETOR VISUAL DE INIMIGO / MONSTRO / ANIMAL (SINCRONIZADO COM BD)
  // =========================================================================
  async function openSpawnMonsterModal(tileX, tileY, existingSpawn = null) {
    if (!monstersCache || monstersCache.length === 0) {
      await loadMonsters();
    }
    editingSpawnMonsterObj = existingSpawn;
    pendingSpawnTile = { x: tileX, y: tileY };

    const modal = document.getElementById("modal-spawn-monster");
    const grid = document.getElementById("spawn-monster-cards-grid");
    const titleEl = document.getElementById("spawn-monster-modal-title");
    const searchInput = document.getElementById("search-mon-modal");
    if (!modal || !grid) return;

    if (titleEl) {
      titleEl.innerText = existingSpawn ? `🐺 Editar Inimigo / Animal (${tileX}, ${tileY})` : `🐺 Adicionar Inimigo / Animal (${tileX}, ${tileY})`;
    }

    selectedSpawnMonsterId = existingSpawn?.monsterId || monstersCache[0]?.id || "afogador";
    const initialMon = monstersCache.find(m => m.id === selectedSpawnMonsterId) || monstersCache[0];

    document.getElementById("spawn-mon-count").value = existingSpawn?.count || 1;
    document.getElementById("spawn-mon-radius").value = existingSpawn?.radius !== undefined 
      ? existingSpawn.radius 
      : (initialMon?.aggro_radius ? Math.floor(initialMon.aggro_radius / 32) : 2);
    document.getElementById("spawn-mon-respawn").value = existingSpawn?.respawnTime !== undefined 
      ? existingSpawn.respawnTime 
      : ((initialMon?.respawn_sec !== undefined && initialMon?.respawn_sec !== null) ? initialMon.respawn_sec : 20);

    const renderMonsterCards = (filter = "") => {
      grid.innerHTML = "";
      const term = filter.trim().toLowerCase();
      const filtered = (monstersCache || []).filter(m => {
        if (!term) return true;
        return (m.name && m.name.toLowerCase().includes(term)) || 
               (m.id && m.id.toLowerCase().includes(term)) ||
               (m.type && m.type.toLowerCase().includes(term));
      });

      if (filtered.length === 0) {
        grid.innerHTML = `<div style="grid-column: 1/-1; color: #a0aec0; text-align: center; padding: 16px; font-size: 0.8rem;">Nenhum monstro ou criatura encontrado para "${filter}".</div>`;
        return;
      }

      filtered.forEach((m) => {
        const card = document.createElement("div");
        card.className = "monster-picker-card";
        card.dataset.id = m.id;
        const isSel = (m.id === selectedSpawnMonsterId);
        card.style.cssText = `
          display: flex; flex-direction: column; align-items: center; justify-content: center;
          background: ${isSel ? "#4a1d1d" : "#1a1410"};
          border: 2px solid ${isSel ? "#e53e3e" : "#3d2d1e"};
          border-radius: 4px; padding: 6px; cursor: pointer; transition: all 0.15s ease;
        `;

        const cv = document.createElement("canvas");
        cv.width = 44;
        cv.height = 44;
        cv.style.cssText = "background: #0c0906; border-radius: 3px; margin-bottom: 4px;";
        drawMonsterStaticPreview(cv, m.sprite_key || m.id);

        const nameEl = document.createElement("div");
        nameEl.style.cssText = "color: #ecc94b; font-size: 0.72rem; font-weight: bold; text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; width: 100%;";
        nameEl.innerText = m.name;

        const lvlEl = document.createElement("div");
        lvlEl.style.cssText = "color: #a0aec0; font-size: 0.65rem; text-align: center;";
        lvlEl.innerText = `Nv. ${m.level || 1} • ${m.type || 'Fera'}`;

        card.appendChild(cv);
        card.appendChild(nameEl);
        card.appendChild(lvlEl);

        card.addEventListener("click", () => {
          grid.querySelectorAll(".monster-picker-card").forEach(c => {
            c.style.background = "#1a1410";
            c.style.borderColor = "#3d2d1e";
          });
          card.style.background = "#4a1d1d";
          card.style.borderColor = "#e53e3e";
          selectedSpawnMonsterId = m.id;
          
          // Sincronização 100% direta com os atributos do banco
          document.getElementById("spawn-mon-respawn").value = (m.respawn_sec !== undefined && m.respawn_sec !== null) ? m.respawn_sec : 20;
          document.getElementById("spawn-mon-radius").value = m.aggro_radius ? Math.floor(m.aggro_radius / 32) : 2;
          
          updateSelectedMonsterPreview(m);
        });

        grid.appendChild(card);
      });
    };

    if (searchInput) {
      searchInput.value = "";
      searchInput.oninput = (e) => renderMonsterCards(e.target.value);
    }
    renderMonsterCards();

    if (initialMon) updateSelectedMonsterPreview(initialMon);
    modal.classList.remove("hidden");
  }

  function updateSelectedMonsterPreview(m) {
    const cv = document.getElementById("spawn-mon-preview-canvas");
    const nameEl = document.getElementById("spawn-mon-preview-name");
    const infoEl = document.getElementById("spawn-mon-preview-info");
    const respawn = (m.respawn_sec !== undefined && m.respawn_sec !== null) ? m.respawn_sec : 20;
    if (nameEl) nameEl.innerText = `${m.name} (Nv. ${m.level || 1})`;
    if (infoEl) infoEl.innerText = `HP: ${m.max_hp || 50} • Tipo: ${m.type || 'Fera'} • Respawn: ${respawn}s • Raio: ${m.aggro_radius ? Math.floor(m.aggro_radius/32) : 2} tiles • Escala: ${m.scale || 0.32}`;
    if (cv) drawMonsterStaticPreview(cv, m.sprite_key || m.id);
  }

  function closeSpawnMonsterModal() {
    document.getElementById("modal-spawn-monster")?.classList.add("hidden");
    editingSpawnMonsterObj = null;
  }

  // =========================================================================
  // MODAL: SELETOR VISUAL DE NPC (COM COMPORTAMENTOS E ATALHOS NO-CODE)
  // =========================================================================
  async function openSpawnNpcModal(tileX, tileY, existingSpawn = null) {
    if (!npcsCache || npcsCache.length === 0) {
      await loadNpcs();
    }
    // Remove qualquer animal da lista de NPCs caso conste no cache
    const animalSprites = new Set(["vaca", "porco", "galinha", "gato", "ovelha", "cachorro"]);
    const validNpcs = (npcsCache || []).filter(n => !animalSprites.has(n.sprite) && !animalSprites.has(n.id));

    editingSpawnNpcObj = existingSpawn;
    pendingSpawnTile = { x: tileX, y: tileY };

    const modal = document.getElementById("modal-spawn-npc");
    const grid = document.getElementById("spawn-npc-cards-grid");
    const titleEl = document.getElementById("spawn-npc-modal-title");
    const searchInput = document.getElementById("search-npc-modal");
    if (!modal || !grid) return;

    if (titleEl) {
      titleEl.innerText = existingSpawn ? `👤 Editar NPC (${tileX}, ${tileY})` : `👤 Adicionar NPC (${tileX}, ${tileY})`;
    }

    selectedSpawnNpcId = existingSpawn?.npcId || validNpcs[0]?.id || "gaunter";
    const initialNpc = validNpcs.find(n => n.id === selectedSpawnNpcId) || validNpcs[0];

    document.getElementById("spawn-npc-facing").value = existingSpawn?.facing || "down";
    document.getElementById("spawn-npc-scale").value = existingSpawn?.scale || initialNpc?.scale || 0.24;
    
    const movSelect = document.getElementById("spawn-npc-movement");
    const wanderBox = document.getElementById("box-npc-wander-radius");
    const wanderInput = document.getElementById("spawn-npc-wander-radius");
    if (movSelect) {
      movSelect.value = existingSpawn?.movement || "look_player";
      const updateWanderVis = () => {
        if (wanderBox) wanderBox.style.display = (movSelect.value === "wander" || movSelect.value === "patrol") ? "block" : "none";
      };
      movSelect.onchange = updateWanderVis;
      updateWanderVis();
    }
    if (wanderInput) wanderInput.value = existingSpawn?.wanderRadius || 3;

    const renderNpcCards = (filter = "") => {
      grid.innerHTML = "";
      const term = filter.trim().toLowerCase();
      const filtered = validNpcs.filter(n => {
        if (!term) return true;
        return (n.name && n.name.toLowerCase().includes(term)) || 
               (n.title && n.title.toLowerCase().includes(term)) ||
               (n.id && n.id.toLowerCase().includes(term));
      });

      if (filtered.length === 0) {
        grid.innerHTML = `<div style="grid-column: 1/-1; color: #a0aec0; text-align: center; padding: 16px; font-size: 0.8rem;">Nenhum NPC encontrado para "${filter}".</div>`;
        return;
      }

      filtered.forEach((n) => {
        const card = document.createElement("div");
        card.className = "npc-picker-card";
        card.dataset.id = n.id;
        const isSel = (n.id === selectedSpawnNpcId);
        card.style.cssText = `
          display: flex; flex-direction: column; align-items: center; justify-content: center;
          background: ${isSel ? "#1e3a29" : "#1a1410"};
          border: 2px solid ${isSel ? "#48bb78" : "#3d2d1e"};
          border-radius: 4px; padding: 6px; cursor: pointer; transition: all 0.15s ease;
        `;

        const cv = document.createElement("canvas");
        cv.width = 44;
        cv.height = 44;
        cv.style.cssText = "background: #0c0906; border-radius: 3px; margin-bottom: 4px;";
        drawMonsterStaticPreview(cv, n.sprite || n.id);

        const nameEl = document.createElement("div");
        nameEl.style.cssText = "color: #ecc94b; font-size: 0.72rem; font-weight: bold; text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; width: 100%;";
        nameEl.innerText = n.name;

        const tEl = document.createElement("div");
        tEl.style.cssText = "color: #9ae6b4; font-size: 0.65rem; text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; width: 100%;";
        tEl.innerText = n.title || "Personagem";

        card.appendChild(cv);
        card.appendChild(nameEl);
        card.appendChild(tEl);

        card.addEventListener("click", () => {
          grid.querySelectorAll(".npc-picker-card").forEach(c => {
            c.style.background = "#1a1410";
            c.style.borderColor = "#3d2d1e";
          });
          card.style.background = "#1e3a29";
          card.style.borderColor = "#48bb78";
          selectedSpawnNpcId = n.id;
          updateSelectedNpcPreview(n);
          if (n.scale) document.getElementById("spawn-npc-scale").value = n.scale;
        });

        grid.appendChild(card);
      });
    };

    if (searchInput) {
      searchInput.value = "";
      searchInput.oninput = (e) => renderNpcCards(e.target.value);
    }
    renderNpcCards();

    if (initialNpc) updateSelectedNpcPreview(initialNpc);
    modal.classList.remove("hidden");
  }

  function updateSelectedNpcPreview(n) {
    const cv = document.getElementById("spawn-npc-preview-canvas");
    const nameEl = document.getElementById("spawn-npc-preview-name");
    const infoEl = document.getElementById("spawn-npc-preview-info");
    if (nameEl) nameEl.innerText = `${n.name} (« ${n.title || 'NPC'} »)`;
    if (infoEl) infoEl.innerText = `Sprite: ${n.sprite || n.id} • Escala: ${n.scale || 0.24} • Função: ${n.role_type || 'Diálogo'}`;
    if (cv) drawMonsterStaticPreview(cv, n.sprite || n.id);
  }

  function closeSpawnNpcModal() {
    document.getElementById("modal-spawn-npc")?.classList.add("hidden");
    editingSpawnNpcObj = null;
  }

  // =========================================================================
  // SETUP MODAL: SELETOR DE ENTIDADES, SPAWNS E CONSTRUTOR NO-CODE
  // =========================================================================
  function setupEventModal() {
    // Listeners do Seletor de Entidades Rápido
    document.getElementById("btn-close-entity-picker")?.addEventListener("click", closeEntityPicker);
    document.getElementById("btn-pick-add-monster")?.addEventListener("click", () => {
      closeEntityPicker();
      openSpawnMonsterModal(pendingSpawnTile.x, pendingSpawnTile.y);
    });
    document.getElementById("btn-pick-add-npc")?.addEventListener("click", () => {
      closeEntityPicker();
      openSpawnNpcModal(pendingSpawnTile.x, pendingSpawnTile.y);
    });
    document.getElementById("btn-pick-add-event")?.addEventListener("click", () => {
      closeEntityPicker();
      createNewEventAt(pendingSpawnTile.x, pendingSpawnTile.y);
    });

    // Listeners do Modal de Monstro / Animal
    document.getElementById("btn-close-spawn-monster-modal")?.addEventListener("click", closeSpawnMonsterModal);
    document.getElementById("btn-cancel-spawn-monster")?.addEventListener("click", closeSpawnMonsterModal);
    document.getElementById("btn-confirm-spawn-monster")?.addEventListener("click", () => {
      if (!currentMap) return;
      if (!currentMap.data.spawns) currentMap.data.spawns = [];
      const count = parseInt(document.getElementById("spawn-mon-count").value, 10) || 1;
      const radius = parseInt(document.getElementById("spawn-mon-radius").value, 10) || 2;
      const respawnTime = parseInt(document.getElementById("spawn-mon-respawn").value, 10) || 20;

      if (editingSpawnMonsterObj) {
        editingSpawnMonsterObj.monsterId = selectedSpawnMonsterId;
        editingSpawnMonsterObj.count = count;
        editingSpawnMonsterObj.radius = radius;
        editingSpawnMonsterObj.respawnTime = respawnTime;
        showToast("Configurações do monstro atualizadas!", "success");
      } else {
        const newSpawn = {
          id: `spawn_${selectedSpawnMonsterId}_${Date.now()}`,
          monsterId: selectedSpawnMonsterId,
          tileX: pendingSpawnTile.x,
          tileY: pendingSpawnTile.y,
          x: pendingSpawnTile.x,
          y: pendingSpawnTile.y,
          count,
          radius,
          respawnTime
        };
        currentMap.data.spawns.push(newSpawn);
        selectedMapEntity = { type: "monster", data: newSpawn };
        showToast("Monstro/Animal adicionado ao mapa com precisão no grid!", "success");
      }
      closeSpawnMonsterModal();
      renderMapEventsOverlay();
      saveMapDraft();
    });

    // Listeners do Modal de NPC
    document.getElementById("btn-close-spawn-npc-modal")?.addEventListener("click", closeSpawnNpcModal);
    document.getElementById("btn-cancel-spawn-npc")?.addEventListener("click", closeSpawnNpcModal);

    // Atalhos Rápidos No-Code do NPC
    document.getElementById("btn-npc-quick-shop")?.addEventListener("click", () => {
      closeSpawnNpcModal();
      document.querySelector('[data-tab="tab-shops"]')?.click();
      showToast(`Abrindo gerenciador de lojas para vincular itens ao NPC.`, "info");
    });
    document.getElementById("btn-npc-quick-dialog")?.addEventListener("click", () => {
      closeSpawnNpcModal();
      document.querySelector('[data-tab="tab-npcs"]')?.click();
      showToast(`Abrindo editor de diálogos & missões do NPC.`, "info");
    });
    document.getElementById("btn-npc-ai-generate")?.addEventListener("click", async () => {
      const prompt = document.getElementById("input-npc-ai-prompt")?.value?.trim();
      if (!prompt) return showToast("Digite uma instrução para a IA gerar o NPC.", "warning");
      const btn = document.getElementById("btn-npc-ai-generate");
      btn.innerText = "Gerando...";
      btn.disabled = true;
      try {
        const res = await fetch("/api/admin/npcs/ai-generate", {
          method: "POST",
          headers: getHeaders(),
          body: JSON.stringify({ prompt })
        });
        const json = await res.json();
        if (json.ok && json.data) {
          showToast(`✨ NPC e diálogos gerados com sucesso pela IA (${json.source})!`, "success");
          await loadNpcs();
          openSpawnNpcModal(pendingSpawnTile.x, pendingSpawnTile.y);
        } else {
          showToast("Erro ao gerar com IA: " + (json.error || "Desconhecido"), "error");
        }
      } catch (err) {
        showToast("Falha na chamada da IA: " + err.message, "error");
      } finally {
        btn.innerText = "✨ Gerar com IA";
        btn.disabled = false;
      }
    });

    document.getElementById("btn-confirm-spawn-npc")?.addEventListener("click", () => {
      if (!currentMap) return;
      if (!currentMap.data.spawns) currentMap.data.spawns = [];
      const facing = document.getElementById("spawn-npc-facing").value || "down";
      const scale = parseFloat(document.getElementById("spawn-npc-scale").value) || 0.24;
      const movement = document.getElementById("spawn-npc-movement")?.value || "look_player";
      const wanderRadius = parseInt(document.getElementById("spawn-npc-wander-radius")?.value, 10) || 3;
      const npcObj = (npcsCache || []).find(n => n.id === selectedSpawnNpcId);

      if (editingSpawnNpcObj) {
        editingSpawnNpcObj.npcId = selectedSpawnNpcId;
        editingSpawnNpcObj.name = npcObj?.name || selectedSpawnNpcId;
        editingSpawnNpcObj.title = npcObj?.title || "";
        editingSpawnNpcObj.sprite = npcObj?.sprite || selectedSpawnNpcId;
        editingSpawnNpcObj.facing = facing;
        editingSpawnNpcObj.scale = scale;
        editingSpawnNpcObj.movement = movement;
        editingSpawnNpcObj.wanderRadius = wanderRadius;
        showToast("Configurações do NPC atualizadas!", "success");
      } else {
        const newSpawn = {
          id: `spawn_npc_${Date.now()}`,
          type: "npc",
          npcId: selectedSpawnNpcId,
          name: npcObj?.name || selectedSpawnNpcId,
          title: npcObj?.title || "",
          sprite: npcObj?.sprite || selectedSpawnNpcId,
          scale,
          tileX: pendingSpawnTile.x,
          tileY: pendingSpawnTile.y,
          x: pendingSpawnTile.x,
          y: pendingSpawnTile.y,
          facing,
          movement,
          wanderRadius
        };
        currentMap.data.spawns.push(newSpawn);
        selectedMapEntity = { type: "npc", data: newSpawn };
        showToast("NPC posicionado no mapa com precisão absoluta no grid!", "success");
      }
      closeSpawnNpcModal();
      renderMapEventsOverlay();
      saveMapDraft();
    });

    // Listeners do Construtor No-Code de Eventos
    document.getElementById("btn-close-event-modal")?.addEventListener("click", closeEventModal);
    document.getElementById("btn-cancel-event")?.addEventListener("click", closeEventModal);
    document.getElementById("btn-clone-event")?.addEventListener("click", () => {
      if (!activeEvent) return;
      cloneEvent(activeEvent);
    });

    document.getElementById("event-editor-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      saveActiveEvent();
    });

    document.getElementById("btn-delete-event")?.addEventListener("click", async () => {
      if (!activeEvent || !currentMap) return;
      const ok = await customConfirm(`Excluir permanentemente o evento '${activeEvent.name}'?`);
      if (ok) {
        const evIdx = currentMap.data.events.indexOf(activeEvent);
        if (evIdx !== -1) currentMap.data.events.splice(evIdx, 1);
        selectedMapEntity = null;
        closeEventModal();
        renderMapEventsOverlay();
        updateMapStatusBar();
        saveMapDraft();
        showToast("Evento excluído.", "info");
      }
    });

    // Botões Dinâmicos No-Code: + Condição, + Ação ENTÃO, + Ação SENÃO
    document.getElementById("btn-add-condition-row")?.addEventListener("click", () => {
      if (!activeEvent) return;
      if (!activeEvent.conditions) activeEvent.conditions = [];
      activeEvent.conditions.push({ type: "level", op: ">=", value: 5 });
      renderConditionsList();
    });

    document.getElementById("btn-add-then-action-row")?.addEventListener("click", () => {
      if (!activeEvent) return;
      if (!activeEvent.thenActions) activeEvent.thenActions = [];
      activeEvent.thenActions.push({ type: "show_dialog", speaker: "Narrador", text: "Você interage com o ponto de interesse." });
      renderActionsList("then");
    });

    document.getElementById("btn-add-else-action-row")?.addEventListener("click", () => {
      if (!activeEvent) return;
      if (!activeEvent.elseActions) activeEvent.elseActions = [];
      activeEvent.elseActions.push({ type: "show_dialog", speaker: "Aviso", text: "Você não cumpre os requisitos necessários." });
      renderActionsList("else");
    });

    // Assistente IA No-Code (Gemini)
    document.getElementById("btn-ev-ai-generate")?.addEventListener("click", async () => {
      const prompt = document.getElementById("ev-ai-prompt")?.value?.trim();
      if (!prompt) return showToast("Digite uma instrução para a IA gerar o evento.", "warning");
      const btn = document.getElementById("btn-ev-ai-generate");
      btn.innerText = "Gerando...";
      btn.disabled = true;
      try {
        const res = await fetch("/api/admin/events/ai-generate", {
          method: "POST",
          headers: getHeaders(),
          body: JSON.stringify({ prompt })
        });
        const json = await res.json();
        if (json.ok && json.data) {
          const d = json.data;
          if (d.name) document.getElementById("ev-name").value = d.name;
          if (d.graphic) document.getElementById("ev-graphic").value = d.graphic;
          if (d.trigger) document.getElementById("ev-trigger-select").value = d.trigger;
          if (d.triggerConfig?.scheduleTime) document.getElementById("ev-trigger-param").value = d.triggerConfig.scheduleTime;
          else if (d.triggerConfig?.targetMonster) document.getElementById("ev-trigger-param").value = d.triggerConfig.targetMonster;

          activeEvent.conditions = d.conditions || [];
          activeEvent.thenActions = d.thenActions || [];
          activeEvent.elseActions = d.elseActions || [];

          renderConditionsList();
          renderActionsList("then");
          renderActionsList("else");
          showToast(`✨ Evento No-Code gerado com sucesso pela IA (${json.source})!`, "success");
        } else {
          showToast("Erro ao gerar evento com IA: " + (json.error || "Desconhecido"), "error");
        }
      } catch (err) {
        showToast("Falha na chamada da IA: " + err.message, "error");
      } finally {
        btn.innerText = "✨ Gerar com IA";
        btn.disabled = false;
      }
    });
  }

  // =========================================================================
  // CONSTRUTOR NO-CODE: RENDERIZAÇÃO DE GATILHOS, CONDIÇÕES E AÇÕES VISUAIS
  // =========================================================================
  function openEventEditorModal(ev) {
    activeEvent = ev;
    activeEventPageIndex = 0;

    document.getElementById("ev-modal-title").innerText = `⚡ Construtor No-Code: ${ev.name}`;
    document.getElementById("ev-id").value = ev.id;
    document.getElementById("ev-name").value = ev.name;
    document.getElementById("ev-x").value = ev.x;
    document.getElementById("ev-y").value = ev.y;
    document.getElementById("ev-graphic").value = ev.graphic || "canoleta";

    // Inicializa estruturas No-Code se ainda não existirem
    if (!ev.trigger) ev.trigger = "PLAYER_INTERACT_E";
    document.getElementById("ev-trigger-select").value = ev.trigger;
    document.getElementById("ev-trigger-param").value = ev.triggerConfig?.param || ev.triggerConfig?.scheduleTime || ev.triggerConfig?.targetMonster || "";

    if (!ev.conditions) {
      ev.conditions = [];
      // Migração suave de dados legados do RPG Maker se houver
      const oldCond = ev.pages?.[0]?.conditions;
      if (oldCond?.levelValid) ev.conditions.push({ type: "level", op: ">=", value: oldCond.levelValue || 5 });
      if (oldCond?.goldValid) ev.conditions.push({ type: "gold", qty: oldCond.goldValue || 50 });
      if (oldCond?.itemValid) ev.conditions.push({ type: "item", itemId: oldCond.itemId || "it_silver_sword", qty: oldCond.itemQty || 1 });
      if (oldCond?.switch1Valid) ev.conditions.push({ type: "switch", switchId: oldCond.switch1Id || 1, state: "ON" });
    }

    if (!ev.thenActions) {
      ev.thenActions = [];
      const oldCmds = ev.pages?.[0]?.commands || ev.commands || [];
      oldCmds.forEach(cmd => {
        if (cmd.code === "SHOW_TEXT") ev.thenActions.push({ type: "show_dialog", speaker: "NPC", text: cmd.text });
        else if (cmd.code === "TRANSFER_PLAYER") ev.thenActions.push({ type: "teleport", mapId: cmd.mapId, x: cmd.x, y: cmd.y });
        else if (cmd.code === "MMO_GIVE_REWARD") ev.thenActions.push({ type: "give_reward", gold: cmd.gold || 0, exp: cmd.exp || 0 });
        else if (cmd.code === "MMO_OPEN_SHOP") ev.thenActions.push({ type: "open_shop", shopId: "shop_geral" });
        else if (cmd.code === "MMO_SPAWN_MONSTER") ev.thenActions.push({ type: "spawn_monster", monsterId: cmd.monsterId, count: 1 });
      });
    }

    if (!ev.elseActions) ev.elseActions = [];

    renderConditionsList();
    renderActionsList("then");
    renderActionsList("else");

    document.getElementById("modal-event-editor")?.classList.remove("hidden");
  }

  function closeEventModal() {
    document.getElementById("modal-event-editor")?.classList.add("hidden");
    activeEvent = null;
  }

  // Renderiza Lista Dinâmica de Condições (SE)
  function renderConditionsList() {
    const container = document.getElementById("ev-conditions-list");
    if (!container || !activeEvent) return;
    container.innerHTML = "";

    if (!activeEvent.conditions || activeEvent.conditions.length === 0) {
      container.innerHTML = `<div style="color: #718096; font-size: 0.78rem; text-align: center; padding: 6px;">Nenhuma condição configurada (o evento sempre executará).</div>`;
      return;
    }

    activeEvent.conditions.forEach((c, idx) => {
      const row = document.createElement("div");
      row.style.cssText = "display: flex; gap: 8px; align-items: center; background: #13171d; border: 1px solid #2d3748; padding: 6px 10px; border-radius: 4px; flex-wrap: wrap;";

      const typeSel = document.createElement("select");
      typeSel.style.cssText = "background: #090c10; color: #63b3ed; border: 1px solid #4a5568; padding: 4px; border-radius: 3px; font-size: 0.78rem; font-weight: bold;";
      typeSel.innerHTML = `
        <option value="level" ${c.type === "level" ? "selected" : ""}>Nível do Jogador</option>
        <option value="item" ${c.type === "item" ? "selected" : ""}>Possui Item</option>
        <option value="gold" ${c.type === "gold" ? "selected" : ""}>Quantidade de Ouro</option>
        <option value="quest" ${c.type === "quest" ? "selected" : ""}>Missão / Quest</option>
        <option value="switch" ${c.type === "switch" ? "selected" : ""}>Switch / Flag Global</option>
        <option value="variable" ${c.type === "variable" ? "selected" : ""}>Variável do Jogo</option>
        <option value="party" ${c.type === "party" ? "selected" : ""}>Em Grupo (Party)</option>
        <option value="rng" ${c.type === "rng" ? "selected" : ""}>Probabilidade RNG (%)</option>
        <option value="time_of_day" ${c.type === "time_of_day" ? "selected" : ""}>Horário do Dia</option>
      `;

      const paramsContainer = document.createElement("div");
      paramsContainer.style.cssText = "display: flex; gap: 6px; align-items: center; flex: 1;";

      const updateParams = () => {
        paramsContainer.innerHTML = "";
        const curType = typeSel.value;
        c.type = curType;

        if (curType === "level") {
          paramsContainer.innerHTML = `
            <select class="cond-op" style="background:#090c10; color:#fff; border:1px solid #4a5568; padding:3px; font-size:0.75rem;">
              <option value=">=" ${c.op === ">=" ? "selected" : ""}>&gt;=</option>
              <option value="<=" ${c.op === "<=" ? "selected" : ""}>&lt;=</option>
              <option value="==" ${c.op === "==" ? "selected" : ""}>==</option>
            </select>
            <input type="number" class="cond-val" min="1" max="100" value="${c.value || 5}" style="width: 55px; background:#090c10; color:#fff; border:1px solid #4a5568; padding:3px; font-size:0.75rem;">
          `;
          paramsContainer.querySelector(".cond-op").onchange = (e) => c.op = e.target.value;
          paramsContainer.querySelector(".cond-val").oninput = (e) => c.value = parseInt(e.target.value, 10) || 1;
        } else if (curType === "item") {
          paramsContainer.innerHTML = `
            <select class="cond-item" style="background:#090c10; color:#fff; border:1px solid #4a5568; padding:3px; font-size:0.75rem;">
              <option value="it_silver_sword" ${c.itemId === "it_silver_sword" ? "selected" : ""}>Espada de Prata</option>
              <option value="it_steel_sword" ${c.itemId === "it_steel_sword" ? "selected" : ""}>Espada de Aço</option>
              <option value="it_amulet" ${c.itemId === "it_amulet" ? "selected" : ""}>Medalhão do Lobo</option>
              <option value="it_potion_red" ${c.itemId === "it_potion_red" ? "selected" : ""}>Extrato de Andorinha</option>
              <option value="it_potion_blue" ${c.itemId === "it_potion_blue" ? "selected" : ""}>Poção de Maribor</option>
              <option value="it_oil" ${c.itemId === "it_oil" ? "selected" : ""}>Óleo de Necrófago</option>
            </select>
            <span style="color:#a0aec0; font-size:0.75rem;">Qtd:</span>
            <input type="number" class="cond-qty" min="1" max="999" value="${c.qty || 1}" style="width: 50px; background:#090c10; color:#fff; border:1px solid #4a5568; padding:3px; font-size:0.75rem;">
          `;
          paramsContainer.querySelector(".cond-item").onchange = (e) => c.itemId = e.target.value;
          paramsContainer.querySelector(".cond-qty").oninput = (e) => c.qty = parseInt(e.target.value, 10) || 1;
        } else if (curType === "gold") {
          paramsContainer.innerHTML = `
            <span style="color:#a0aec0; font-size:0.75rem;">Mínimo:</span>
            <input type="number" class="cond-gold" min="1" max="999999" value="${c.qty || 50}" style="width: 75px; background:#090c10; color:#ecc94b; border:1px solid #4a5568; padding:3px; font-size:0.75rem;">
            <span style="color:#ecc94b; font-size:0.75rem;">Coroas</span>
          `;
          paramsContainer.querySelector(".cond-gold").oninput = (e) => c.qty = parseInt(e.target.value, 10) || 0;
        } else if (curType === "quest") {
          paramsContainer.innerHTML = `
            <input type="text" class="cond-quest" placeholder="ID da Quest (ex: q_pomar)" value="${c.questId || 'q_pomar'}" style="background:#090c10; color:#fff; border:1px solid #4a5568; padding:3px; font-size:0.75rem; flex:1;">
            <select class="cond-quest-state" style="background:#090c10; color:#fff; border:1px solid #4a5568; padding:3px; font-size:0.75rem;">
              <option value="active" ${c.state === "active" ? "selected" : ""}>Em Andamento</option>
              <option value="completed" ${c.state === "completed" ? "selected" : ""}>Concluída</option>
            </select>
          `;
          paramsContainer.querySelector(".cond-quest").oninput = (e) => c.questId = e.target.value;
          paramsContainer.querySelector(".cond-quest-state").onchange = (e) => c.state = e.target.value;
        } else if (curType === "switch") {
          paramsContainer.innerHTML = `
            <span style="color:#a0aec0; font-size:0.75rem;">Switch #</span>
            <input type="number" class="cond-sw-id" min="1" max="100" value="${c.switchId || 1}" style="width: 50px; background:#090c10; color:#fff; border:1px solid #4a5568; padding:3px; font-size:0.75rem;">
            <select class="cond-sw-state" style="background:#090c10; color:#fff; border:1px solid #4a5568; padding:3px; font-size:0.75rem;">
              <option value="ON" ${c.state === "ON" ? "selected" : ""}>LIGADO (ON)</option>
              <option value="OFF" ${c.state === "OFF" ? "selected" : ""}>DESLIGADO (OFF)</option>
            </select>
          `;
          paramsContainer.querySelector(".cond-sw-id").oninput = (e) => c.switchId = parseInt(e.target.value, 10) || 1;
          paramsContainer.querySelector(".cond-sw-state").onchange = (e) => c.state = e.target.value;
        } else if (curType === "variable") {
          paramsContainer.innerHTML = `
            <span style="color:#a0aec0; font-size:0.75rem;">Var #</span>
            <input type="number" class="cond-var-id" min="1" max="100" value="${c.variableId || 1}" style="width: 45px; background:#090c10; color:#fff; border:1px solid #4a5568; padding:3px; font-size:0.75rem;">
            <select class="cond-var-op" style="background:#090c10; color:#fff; border:1px solid #4a5568; padding:3px; font-size:0.75rem;">
              <option value=">=" ${c.op === ">=" ? "selected" : ""}>&gt;=</option>
              <option value="<=" ${c.op === "<=" ? "selected" : ""}>&lt;=</option>
              <option value="==" ${c.op === "==" ? "selected" : ""}>==</option>
            </select>
            <input type="number" class="cond-var-val" value="${c.value || 1}" style="width: 55px; background:#090c10; color:#fff; border:1px solid #4a5568; padding:3px; font-size:0.75rem;">
          `;
          paramsContainer.querySelector(".cond-var-id").oninput = (e) => c.variableId = parseInt(e.target.value, 10) || 1;
          paramsContainer.querySelector(".cond-var-op").onchange = (e) => c.op = e.target.value;
          paramsContainer.querySelector(".cond-var-val").oninput = (e) => c.value = parseInt(e.target.value, 10) || 0;
        } else if (curType === "party") {
          paramsContainer.innerHTML = `
            <select class="cond-party" style="background:#090c10; color:#fff; border:1px solid #4a5568; padding:3px; font-size:0.75rem;">
              <option value="true" ${c.inParty ? "selected" : ""}>Sim (Está em Grupo)</option>
              <option value="false" ${!c.inParty ? "selected" : ""}>Não (Jogador Solo)</option>
            </select>
          `;
          paramsContainer.querySelector(".cond-party").onchange = (e) => c.inParty = e.target.value === "true";
        } else if (curType === "rng") {
          paramsContainer.innerHTML = `
            <span style="color:#a0aec0; font-size:0.75rem;">Chance:</span>
            <input type="number" class="cond-rng" min="1" max="100" value="${c.chance || 50}" style="width: 55px; background:#090c10; color:#fff; border:1px solid #4a5568; padding:3px; font-size:0.75rem;">
            <span style="color:#a0aec0; font-size:0.75rem;">%</span>
          `;
          paramsContainer.querySelector(".cond-rng").oninput = (e) => c.chance = parseInt(e.target.value, 10) || 50;
        } else if (curType === "time_of_day") {
          paramsContainer.innerHTML = `
            <select class="cond-period" style="background:#090c10; color:#fff; border:1px solid #4a5568; padding:3px; font-size:0.75rem;">
              <option value="day" ${c.period === "day" ? "selected" : ""}>Dia (Luz Solar)</option>
              <option value="night" ${c.period === "night" ? "selected" : ""}>Noite (Sob a Lua)</option>
              <option value="dawn" ${c.period === "dawn" ? "selected" : ""}>Madrugada / Alvorecer</option>
            </select>
          `;
          paramsContainer.querySelector(".cond-period").onchange = (e) => c.period = e.target.value;
        }
      };

      typeSel.onchange = updateParams;
      updateParams();

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.innerText = "🗑️";
      delBtn.style.cssText = "background: #742a2a; border: 1px solid #e53e3e; color: #fff; cursor: pointer; padding: 3px 6px; border-radius: 3px;";
      delBtn.onclick = () => {
        activeEvent.conditions.splice(idx, 1);
        renderConditionsList();
      };

      row.appendChild(typeSel);
      row.appendChild(paramsContainer);
      row.appendChild(delBtn);
      container.appendChild(row);
    });
  }

  // Renderiza Lista Dinâmica de Ações (ENTÃO ou SENÃO)
  function renderActionsList(branch = "then") {
    const listId = branch === "then" ? "ev-then-actions-list" : "ev-else-actions-list";
    const container = document.getElementById(listId);
    if (!container || !activeEvent) return;
    container.innerHTML = "";

    const actions = branch === "then" ? activeEvent.thenActions : activeEvent.elseActions;
    if (!actions || actions.length === 0) {
      container.innerHTML = `<div style="color: #718096; font-size: 0.78rem; text-align: center; padding: 6px;">Nenhuma ação cadastrada nesta ramificação.</div>`;
      return;
    }

    actions.forEach((act, idx) => {
      const row = document.createElement("div");
      row.style.cssText = "display: flex; gap: 8px; align-items: center; background: #13171d; border: 1px solid #2d3748; padding: 6px 10px; border-radius: 4px; flex-wrap: wrap;";

      const typeSel = document.createElement("select");
      typeSel.style.cssText = "background: #090c10; color: #68d391; border: 1px solid #276749; padding: 4px; border-radius: 3px; font-size: 0.78rem; font-weight: bold;";
      typeSel.innerHTML = `
        <option value="show_dialog" ${act.type === "show_dialog" ? "selected" : ""}>💬 Exibir Diálogo / Fala</option>
        <option value="teleport" ${act.type === "teleport" ? "selected" : ""}>🚪 Teleportar Jogador</option>
        <option value="give_item" ${act.type === "give_item" ? "selected" : ""}>🎁 Conceder / Remover Item</option>
        <option value="give_reward" ${act.type === "give_reward" ? "selected" : ""}>💰 Conceder Ouro / EXP</option>
        <option value="open_shop" ${act.type === "open_shop" ? "selected" : ""}>🛒 Abrir Loja / Comércio</option>
        <option value="spawn_monster" ${act.type === "spawn_monster" ? "selected" : ""}>🐺 Invocar Monstro / Boss</option>
        <option value="toggle_switch" ${act.type === "toggle_switch" ? "selected" : ""}>🎛️ Ligar/Desligar Switch</option>
        <option value="play_fx" ${act.type === "play_fx" ? "selected" : ""}>✨ Tocar Efeito Visual (FX)</option>
        <option value="quest_progress" ${act.type === "quest_progress" ? "selected" : ""}>📜 Atualizar Quest</option>
      `;

      const paramsContainer = document.createElement("div");
      paramsContainer.style.cssText = "display: flex; gap: 6px; align-items: center; flex: 1; flex-wrap: wrap;";

      const updateParams = () => {
        paramsContainer.innerHTML = "";
        const curType = typeSel.value;
        act.type = curType;

        if (curType === "show_dialog") {
          paramsContainer.innerHTML = `
            <input type="text" class="act-speaker" placeholder="Personagem" value="${act.speaker || 'Narrador'}" style="width: 100px; background:#090c10; color:#ecc94b; border:1px solid #4a5568; padding:3px; font-size:0.75rem;">
            <input type="text" class="act-text" placeholder="Texto da fala..." value="${act.text || ''}" style="flex:1; min-width: 160px; background:#090c10; color:#fff; border:1px solid #4a5568; padding:3px; font-size:0.75rem;">
          `;
          paramsContainer.querySelector(".act-speaker").oninput = (e) => act.speaker = e.target.value;
          paramsContainer.querySelector(".act-text").oninput = (e) => act.text = e.target.value;
        } else if (curType === "teleport") {
          paramsContainer.innerHTML = `
            <select class="act-map" style="background:#090c10; color:#fff; border:1px solid #4a5568; padding:3px; font-size:0.75rem;">
              <option value="pomarbranco" ${act.mapId === "pomarbranco" ? "selected" : ""}>Pomar Branco</option>
              <option value="ilhatarrafa" ${act.mapId === "ilhatarrafa" ? "selected" : ""}>Ilha Tarrafa</option>
              <option value="encruzilhadadopomar" ${act.mapId === "encruzilhadadopomar" ? "selected" : ""}>Encruzilhada do Pomar</option>
            </select>
            <span style="color:#a0aec0; font-size:0.75rem;">Tile X:</span>
            <input type="number" class="act-tx" min="0" max="200" value="${act.x || 15}" style="width: 45px; background:#090c10; color:#fff; border:1px solid #4a5568; padding:3px; font-size:0.75rem;">
            <span style="color:#a0aec0; font-size:0.75rem;">Tile Y:</span>
            <input type="number" class="act-ty" min="0" max="200" value="${act.y || 15}" style="width: 45px; background:#090c10; color:#fff; border:1px solid #4a5568; padding:3px; font-size:0.75rem;">
          `;
          paramsContainer.querySelector(".act-map").onchange = (e) => act.mapId = e.target.value;
          paramsContainer.querySelector(".act-tx").oninput = (e) => act.x = parseInt(e.target.value, 10) || 0;
          paramsContainer.querySelector(".act-ty").oninput = (e) => act.y = parseInt(e.target.value, 10) || 0;
        } else if (curType === "give_item") {
          paramsContainer.innerHTML = `
            <select class="act-item" style="background:#090c10; color:#fff; border:1px solid #4a5568; padding:3px; font-size:0.75rem;">
              <option value="it_silver_sword" ${act.itemId === "it_silver_sword" ? "selected" : ""}>Espada de Prata</option>
              <option value="it_steel_sword" ${act.itemId === "it_steel_sword" ? "selected" : ""}>Espada de Aço</option>
              <option value="it_amulet" ${act.itemId === "it_amulet" ? "selected" : ""}>Medalhão do Lobo</option>
              <option value="it_potion_red" ${act.itemId === "it_potion_red" ? "selected" : ""}>Extrato de Andorinha</option>
              <option value="it_potion_blue" ${act.itemId === "it_potion_blue" ? "selected" : ""}>Poção de Maribor</option>
              <option value="it_oil" ${act.itemId === "it_oil" ? "selected" : ""}>Óleo de Necrófago</option>
            </select>
            <span style="color:#a0aec0; font-size:0.75rem;">Qtd (+/-):</span>
            <input type="number" class="act-qty" min="-999" max="999" value="${act.qty || 1}" style="width: 55px; background:#090c10; color:#fff; border:1px solid #4a5568; padding:3px; font-size:0.75rem;">
          `;
          paramsContainer.querySelector(".act-item").onchange = (e) => act.itemId = e.target.value;
          paramsContainer.querySelector(".act-qty").oninput = (e) => act.qty = parseInt(e.target.value, 10) || 1;
        } else if (curType === "give_reward") {
          paramsContainer.innerHTML = `
            <span style="color:#ecc94b; font-size:0.75rem;">+Coroas:</span>
            <input type="number" class="act-gold" min="0" value="${act.gold || 50}" style="width: 65px; background:#090c10; color:#ecc94b; border:1px solid #4a5568; padding:3px; font-size:0.75rem;">
            <span style="color:#63b3ed; font-size:0.75rem;">+EXP:</span>
            <input type="number" class="act-exp" min="0" value="${act.exp || 100}" style="width: 65px; background:#090c10; color:#63b3ed; border:1px solid #4a5568; padding:3px; font-size:0.75rem;">
          `;
          paramsContainer.querySelector(".act-gold").oninput = (e) => act.gold = parseInt(e.target.value, 10) || 0;
          paramsContainer.querySelector(".act-exp").oninput = (e) => act.exp = parseInt(e.target.value, 10) || 0;
        } else if (curType === "open_shop") {
          paramsContainer.innerHTML = `
            <input type="text" class="act-shop" placeholder="ID da Loja (ex: shop_geral)" value="${act.shopId || 'shop_geral'}" style="background:#090c10; color:#fff; border:1px solid #4a5568; padding:3px; font-size:0.75rem; flex:1;">
          `;
          paramsContainer.querySelector(".act-shop").oninput = (e) => act.shopId = e.target.value;
        } else if (curType === "spawn_monster") {
          paramsContainer.innerHTML = `
            <select class="act-mon" style="background:#090c10; color:#fff; border:1px solid #4a5568; padding:3px; font-size:0.75rem;">
              <option value="afogador" ${act.monsterId === "afogador" ? "selected" : ""}>Afogador</option>
              <option value="aparicao" ${act.monsterId === "aparicao" ? "selected" : ""}>Aparição</option>
              <option value="damadapeste" ${act.monsterId === "damadapeste" ? "selected" : ""}>Dama da Peste</option>
              <option value="lobo" ${act.monsterId === "lobo" ? "selected" : ""}>Lobo</option>
              <option value="bruxaquatica" ${act.monsterId === "bruxaquatica" ? "selected" : ""}>Bruxa Aquática</option>
              <option value="urso" ${act.monsterId === "urso" ? "selected" : ""}>Urso</option>
              <option value="grifo" ${act.monsterId === "grifo" ? "selected" : ""}>Grifo</option>
            </select>
            <span style="color:#a0aec0; font-size:0.75rem;">Qtd:</span>
            <input type="number" class="act-m-count" min="1" max="10" value="${act.count || 1}" style="width: 45px; background:#090c10; color:#fff; border:1px solid #4a5568; padding:3px; font-size:0.75rem;">
          `;
          paramsContainer.querySelector(".act-mon").onchange = (e) => act.monsterId = e.target.value;
          paramsContainer.querySelector(".act-m-count").oninput = (e) => act.count = parseInt(e.target.value, 10) || 1;
        } else if (curType === "toggle_switch") {
          paramsContainer.innerHTML = `
            <span style="color:#a0aec0; font-size:0.75rem;">Switch #</span>
            <input type="number" class="act-sw" min="1" max="100" value="${act.switchId || 1}" style="width: 45px; background:#090c10; color:#fff; border:1px solid #4a5568; padding:3px; font-size:0.75rem;">
            <select class="act-sw-state" style="background:#090c10; color:#fff; border:1px solid #4a5568; padding:3px; font-size:0.75rem;">
              <option value="ON" ${act.state === "ON" ? "selected" : ""}>LIGAR (ON)</option>
              <option value="OFF" ${act.state === "OFF" ? "selected" : ""}>DESLIGAR (OFF)</option>
            </select>
          `;
          paramsContainer.querySelector(".act-sw").oninput = (e) => act.switchId = parseInt(e.target.value, 10) || 1;
          paramsContainer.querySelector(".act-sw-state").onchange = (e) => act.state = e.target.value;
        } else if (curType === "play_fx") {
          paramsContainer.innerHTML = `
            <select class="act-fx-anim" style="background:#090c10; color:#fff; border:1px solid #4a5568; padding:3px; font-size:0.75rem;">
              <option value="anim_heal" ${act.animKey === "anim_heal" ? "selected" : ""}>Cura Rúnica (Heal)</option>
              <option value="anim_blink" ${act.animKey === "anim_blink" ? "selected" : ""}>Portal Místico (Blink)</option>
              <option value="anim_meditate" ${act.animKey === "anim_meditate" ? "selected" : ""}>Luz Dourada (Meditar)</option>
              <option value="anim_fire" ${act.animKey === "anim_fire" ? "selected" : ""}>Fogo Mágico (Igni)</option>
            </select>
          `;
          paramsContainer.querySelector(".act-fx-anim").onchange = (e) => act.animKey = e.target.value;
        } else if (curType === "quest_progress") {
          paramsContainer.innerHTML = `
            <input type="text" class="act-q-id" placeholder="ID Quest" value="${act.questId || 'q_pomar'}" style="width: 90px; background:#090c10; color:#fff; border:1px solid #4a5568; padding:3px; font-size:0.75rem;">
            <select class="act-q-act" style="background:#090c10; color:#fff; border:1px solid #4a5568; padding:3px; font-size:0.75rem;">
              <option value="start" ${act.action === "start" ? "selected" : ""}>Iniciar Missão</option>
              <option value="advance" ${act.action === "advance" ? "selected" : ""}>Avançar Etapa</option>
              <option value="finish" ${act.action === "finish" ? "selected" : ""}>Concluir Missão</option>
            </select>
          `;
          paramsContainer.querySelector(".act-q-id").oninput = (e) => act.questId = e.target.value;
          paramsContainer.querySelector(".act-q-act").onchange = (e) => act.action = e.target.value;
        }
      };

      typeSel.onchange = updateParams;
      updateParams();

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.innerText = "🗑️";
      delBtn.style.cssText = "background: #742a2a; border: 1px solid #e53e3e; color: #fff; cursor: pointer; padding: 3px 6px; border-radius: 3px;";
      delBtn.onclick = () => {
        actions.splice(idx, 1);
        renderActionsList(branch);
      };

      row.appendChild(typeSel);
      row.appendChild(paramsContainer);
      row.appendChild(delBtn);
      container.appendChild(row);
    });
  }

  // =========================================================================
  // SALVAMENTO AUTORITATIVO DO EVENTO NO-CODE
  // =========================================================================
  async function saveActiveEvent() {
    if (!activeEvent || !currentMap) return;
    activeEvent.name = document.getElementById("ev-name").value.trim() || activeEvent.name;
    activeEvent.graphic = document.getElementById("ev-graphic").value;

    const trigVal = document.getElementById("ev-trigger-select")?.value || "PLAYER_INTERACT_E";
    const trigParam = document.getElementById("ev-trigger-param")?.value?.trim() || "";

    activeEvent.trigger = trigVal;
    activeEvent.triggerConfig = {
      param: trigParam,
      scheduleTime: trigVal === "AUTO_SCHEDULE_TIME" ? trigParam : undefined,
      targetMonster: trigVal === "BOSS_DEFEATED" ? trigParam : undefined
    };

    // Mapeia para compatibilidade legada com triggers numéricos (1 = step, 0 = interact)
    activeEvent.triggerTypeNum = (trigVal === "PLAYER_STEP") ? 1 : 0;

    // Constrói comandos legados equivalentes para clientes antigos
    const legacyCmds = [];
    (activeEvent.thenActions || []).forEach(act => {
      if (act.type === "show_dialog") legacyCmds.push({ code: "SHOW_TEXT", text: act.text, speaker: act.speaker });
      else if (act.type === "teleport") legacyCmds.push({ code: "TRANSFER_PLAYER", mapId: act.mapId, x: act.x, y: act.y });
      else if (act.type === "give_reward") legacyCmds.push({ code: "MMO_GIVE_REWARD", gold: act.gold, exp: act.exp });
      else if (act.type === "open_shop") legacyCmds.push({ code: "MMO_OPEN_SHOP", shopId: act.shopId });
      else if (act.type === "spawn_monster") legacyCmds.push({ code: "MMO_SPAWN_MONSTER", monsterId: act.monsterId });
      else if (act.type === "play_fx") legacyCmds.push({ code: "PLAY_FX", animKey: act.animKey });
    });
    activeEvent.commands = legacyCmds;

    if (!activeEvent.pages) activeEvent.pages = [];
    activeEvent.pages[0] = {
      conditions: activeEvent.conditions,
      commands: legacyCmds,
      trigger: trigVal
    };

    renderMapEventsOverlay();
    updateMapStatusBar();
    closeEventModal();
    
    try {
      await saveMapDraft();
      showToast(`⚡ Evento No-Code '${activeEvent.name}' salvo com sucesso!`, "success");
    } catch (err) {
      showToast(`Evento '${activeEvent.name}' salvo localmente.`, "info");
    }
  }

'''

new_content = content[:start_pos] + nocode_replacement + content[end_pos:]
with open('public/js/admin.js', 'w', encoding='utf-8') as f:
    f.write(new_content)

print('Patch applied successfully!')
