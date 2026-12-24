/**
 * The Witcher MMO 2D - RPG Maker MV Engine & Database Studio
 * Modular ES Entrypoint (public/js/admin.js -> public/js/admin/*)
 */
import {
  escapeHtml,
  showToast,
  customConfirm,
  customPrompt,
  customAlert,
  showAdminContextMenu,
  showAdminShortcutsModal,
  getHeaders,
  asArray,
  apiFetch
} from "./admin/ui.js?v=20261223_freeTestSandbox";
import { createSwitchesVarsModule } from "./admin/switchesVarsTab.js?v=20261223_freeTestSandbox";
import { createSpriteManagerModule } from "./admin/spriteManagerTab.js?v=20261223_freeTestSandbox";
import { createAnimationsModule } from "./admin/animationsTab.js?v=20261223_freeTestSandbox";
import { createVfxShowcaseModule } from "./admin/vfxShowcaseTab.js?v=20261224_vfxShowcase";
import { createWorldBossesUsersModule } from "./admin/worldBossesUsersTab.js?v=20261223_freeTestSandbox";
import { detectSmartCollisionsFromRgba } from "/js/smartCollisionDetector.js?v=20261223_freeTestSandbox";
import { createBestiaryQuestsModule } from "./admin/bestiaryQuestsTab.js?v=20261223_freeTestSandbox";
import { createNpcsModule } from "./admin/npcsTab.js?v=20261223_freeTestSandbox";
import { createGmModule } from "./admin/gmTab.js?v=20261223_freeTestSandbox";
import { createStatesModule } from "./admin/statesTab.js?v=20261223_freeTestSandbox";
import { createAiAssistantModule } from "./admin/aiAssistantTab.js?v=20261223_freeTestSandbox";
import { initMapClonePatchTool } from "./admin/mapClonePatchTool.js?v=20261223_freeTestSandbox";

function initAdminApp() {
  const _itIconPreviewFallbackEl = document.getElementById("it-icon-preview");
  if (_itIconPreviewFallbackEl) {
    _itIconPreviewFallbackEl.addEventListener("error", () => {
      if (!_itIconPreviewFallbackEl.src.endsWith("/assets/icons/slot_mochila.png")) {
        _itIconPreviewFallbackEl.src = "/assets/icons/slot_mochila.png";
      }
    });
  }
  const adminKeyInput = document.getElementById("admin-key-input");

  // Cache de Dados Compartilhado entre Módulos
  const sharedState = {
    monstersCache: [],
    itemsCache: [],
    skillsCache: [],
    classesCache: [],
    switchesCache: [],
    variablesCache: [],
    aiPresetsCache: [],
    spritesCache: [],
    mapsCache: [],
    npcsCache: [],
    questsCache: [],
    animationsCache: []
  };
  let monstersCache = sharedState.monstersCache;
  let itemsCache = sharedState.itemsCache;
  let skillsCache = sharedState.skillsCache;
  let classesCache = sharedState.classesCache;
  let switchesCache = sharedState.switchesCache;
  let variablesCache = sharedState.variablesCache;
  let aiPresetsCache = sharedState.aiPresetsCache;
  let spritesCache = sharedState.spritesCache;
  let mapsCache = sharedState.mapsCache;
  let npcsCache = sharedState.npcsCache;

  // Proxy de getters/setters para manter 100% de sincronia entre variáveis locais e módulos
  const ctx = {
    state: {
      get monstersCache() { return monstersCache; },
      set monstersCache(v) { monstersCache = v; sharedState.monstersCache = v; },
      get itemsCache() { return itemsCache; },
      set itemsCache(v) { itemsCache = v; sharedState.itemsCache = v; },
      get skillsCache() { return skillsCache; },
      set skillsCache(v) { skillsCache = v; sharedState.skillsCache = v; },
      get classesCache() { return classesCache; },
      set classesCache(v) { classesCache = v; sharedState.classesCache = v; },
      get switchesCache() { return switchesCache; },
      set switchesCache(v) { switchesCache = v; sharedState.switchesCache = v; },
      get variablesCache() { return variablesCache; },
      set variablesCache(v) { variablesCache = v; sharedState.variablesCache = v; },
      get aiPresetsCache() { return aiPresetsCache; },
      set aiPresetsCache(v) { aiPresetsCache = v; sharedState.aiPresetsCache = v; },
      get spritesCache() { return spritesCache; },
      set spritesCache(v) { spritesCache = v; sharedState.spritesCache = v; },
      get mapsCache() { return mapsCache; },
      set mapsCache(v) { mapsCache = v; sharedState.mapsCache = v; },
      get npcsCache() { return npcsCache; },
      set npcsCache(v) { npcsCache = v; sharedState.npcsCache = v; },
      get questsCache() { return sharedState.questsCache; },
      set questsCache(v) { sharedState.questsCache = v; },
      get animationsCache() { return sharedState.animationsCache; },
      set animationsCache(v) { sharedState.animationsCache = v; }
    },
    actions: {
      loadMonsters: () => loadMonsters(),
      loadMapsList: () => loadMapsList(),
      loadMapData: (id) => loadMapData(id),
      switchTab: (id) => switchTab(id),
      openIconPickerModal: (...a) => openIconPickerModal(...a),
      openSpriteBrowserModal: (...a) => openSpriteBrowserModal(...a),
      updateNpcScaleComparator: () => updateNpcScaleComparator(),
      renderMapEventsOverlay: () => renderMapEventsOverlay(),
      populateNpcSpriteDropdown: () => npcsMod.populateNpcSpriteDropdown(),
      populateQuestDropdowns: () => bestiaryQuestsMod.populateQuestDropdowns()
    }
  };

  // Estado do Editor de Mapas
  let currentMap = null;
  let tilesetImage = new Image();
  let selectedTileIndex = 0;

  // Seleção Retangular de Múltiplos Tiles (Arrastar e Estampar Blocos NxM)
  let paletteSelection = {
    startCol: 0,
    startRow: 0,
    endCol: 0,
    endRow: 0,
    minCol: 0,
    minRow: 0,
    width: 1,
    height: 1,
    tiles: [[0]]
  };
  let isSelectingPalette = false;
  let activePalTab = "A";
  let activeLayer = "collision";
  let activeTool = "rect";         // rect (colisão HD), area-select
  let editorMode = "events";       // events (F6), collision, spawn (F7)
  let currentZoom = 1.0;
  let showGrid = true;
  let isPainting = false;
  let paintStartTile = null;

  // Pilha de Undo / Redo
  const undoStack = [];
  const redoStack = [];

  // Estado de Evento Ativo
  let activeEvent = null;

  // Estado de Entidades, Spawns e Clipboard no Mapa
  let selectedMapEntity = null; // { type: 'event'|'monster'|'npc', data: obj }
  let clipboardMapEntity = null; // { type, data }
  let pendingMoveEntity = null; // { type, data, colIdx? }
  let pendingSpawnTile = { x: 0, y: 0 };
  let currentHoverTile = { x: 0, y: 0 };
  let selectedSpawnMonsterId = null;
  let editingSpawnMonsterObj = null;
  let selectedSpawnNpcId = null;
  let editingSpawnNpcObj = null;
  let pendingAutoZones = null; // { safeZones, chestZones, fishingSpots, miningNodes }

  // =========================================================================
  // 1. INICIALIZAÇÃO GERAL E EVENTOS DE NAVEGAÇÃO
  // =========================================================================
  async function init() {
    setupRibbonAndMenus();
    setupKeyboardShortcuts();
    setupDrawingTools();
    setupMapTree();
    setupSpriteImporter();
    setupEventModal();
    setupServerStatusControls();

    await loadInitialData();
    switchTab("tab-map-editor");
  }

  async function loadInitialData() {
    try {
      await Promise.all([
        loadMapsList(),
        loadSwitches(),
        loadVariables(),
        loadAIPresets(),
        loadSpritesLibrary(),
        loadAnimations(),
        loadMonsters(),
        loadNpcs(),
        loadWitcherBestiary(),
        loadAdminQuests(),
        loadSkills(),
        loadItems(),
        loadClasses(),
        loadBosses(),
        loadServerStatus()
      ]);
    } catch (err) {
      console.error("[Studio] Erro ao carregar dados iniciais:", err);
    }
  }

  document.getElementById("btn-load-db")?.addEventListener("click", async () => {
    await loadInitialData();
    customAlert("Dados recarregados com sucesso do banco de dados!");
  });

  function renderServerStatusUI(st) {
    const badge = document.getElementById("admin-server-status-badge");
    const pillBtn = document.getElementById("btn-server-status-popover");
    const toggle = document.getElementById("admin-maint-toggle");
    const presetSel = document.getElementById("admin-maint-preset");
    const msgInput = document.getElementById("admin-maint-message");
    const offline = Boolean(st?.offline);
    if (badge) {
      badge.textContent = offline ? "🔴 MANUTENÇÃO" : "🟢 ONLINE";
    }
    if (pillBtn) pillBtn.classList.toggle("is-maint", offline);
    if (toggle) toggle.checked = offline;
    if (presetSel && st?.preset) presetSel.value = st.preset;
    if (msgInput && st?.message) msgInput.value = st.message;
  }

  (function initToolbarDropdowns() {
    const pairs = [
      { btn: "btn-server-status-popover", menu: "admin-server-status-popover" },
      { btn: "btn-map-menu-dropdown", menu: "map-menu-dropdown" },
      { btn: "btn-zones-dropdown", menu: "zones-dropdown-menu" }
    ];
    const closeAll = () => pairs.forEach((p) => document.getElementById(p.menu)?.classList.add("hidden"));
    pairs.forEach(({ btn, menu }) => {
      const btnEl = document.getElementById(btn);
      const menuEl = document.getElementById(menu);
      btnEl?.addEventListener("click", (e) => {
        e.stopPropagation();
        const wasHidden = menuEl?.classList.contains("hidden");
        closeAll();
        if (wasHidden) menuEl?.classList.remove("hidden");
      });
      menuEl?.addEventListener("click", (e) => {
        if (menu !== "admin-server-status-popover" && e.target.closest("button")) {
          closeAll();
        } else {
          e.stopPropagation();
        }
      });
    });
    document.addEventListener("click", closeAll);
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeAll(); });
  })();

  async function loadServerStatus() {
    try {
      const st = await apiFetch("/api/admin/server-status");
      renderServerStatusUI(st);
    } catch (e) {
      console.warn("[Admin] Erro ao carregar server-status:", e.message);
    }
  }

  function setupServerStatusControls() {
    const presetSel = document.getElementById("admin-maint-preset");
    const msgInput = document.getElementById("admin-maint-message");
    const btnSave = document.getElementById("btn-save-server-status");
    const presetTexts = {
      beta: "Próxima etapa da fase Beta não está liberada ainda...",
      maintenance: "Em Manutenção...",
      updating: "Atualizando..."
    };
    presetSel?.addEventListener("change", () => {
      if (msgInput && presetTexts[presetSel.value]) {
        msgInput.value = presetTexts[presetSel.value];
      }
    });
    btnSave?.addEventListener("click", async () => {
      try {
        const offline = Boolean(document.getElementById("admin-maint-toggle")?.checked);
        const preset = presetSel?.value || "beta";
        const message = (msgInput?.value || "").trim() || presetTexts.beta;
        const st = await apiFetch("/api/admin/server-status", {
          method: "PUT",
          headers: getHeaders(),
          body: JSON.stringify({ offline, preset, message })
        });
        renderServerStatusUI(st);
        showToast(st.offline ? "Modo Manutenção ATIVADO (jogadores desconectados)." : "Servidor ONLINE para jogadores!", st.offline ? "warning" : "success");
      } catch (e) {
        showToast("Erro ao salvar status do servidor: " + e.message, "error");
      }
    });
  }

  // Alternância de Abas Principais (5 Abas Principais + Menu Avançado)
  document.querySelectorAll(".engine-tab-btn:not(.dropdown-toggle)").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });
  document.getElementById("nav-btn-maps")?.addEventListener("click", () => switchTab("tab-map-editor"));
  document.getElementById("nav-btn-monsters")?.addEventListener("click", () => switchTab("tab-monsters"));
  document.getElementById("nav-btn-npcs")?.addEventListener("click", () => switchTab("tab-npcs"));
  document.getElementById("nav-btn-quests")?.addEventListener("click", () => switchTab("tab-notice-board-quests"));
  document.getElementById("nav-btn-skills")?.addEventListener("click", () => switchTab("tab-skills"));
  document.getElementById("nav-btn-vfx-showcase")?.addEventListener("click", () => switchTab("tab-vfx-showcase"));
  document.getElementById("nav-btn-witcher-bestiary")?.addEventListener("click", () => switchTab("tab-witcher-bestiary"));

  // Dropdown Avançado
  const btnDropdownAdv = document.getElementById("btn-dropdown-advanced");
  const menuDropdownAdv = document.getElementById("menu-dropdown-advanced");
  if (btnDropdownAdv && menuDropdownAdv) {
    btnDropdownAdv.addEventListener("click", (e) => {
      e.stopPropagation();
      menuDropdownAdv.classList.toggle("hidden");
    });
    document.addEventListener("click", (e) => {
      if (!btnDropdownAdv.contains(e.target) && !menuDropdownAdv.contains(e.target)) {
        menuDropdownAdv.classList.add("hidden");
      }
    });
    menuDropdownAdv.querySelectorAll(".dropdown-item").forEach((item) => {
      item.addEventListener("click", () => {
        const tab = item.dataset.tab;
        if (tab) switchTab(tab);
        menuDropdownAdv.classList.add("hidden");
      });
    });
  }

  document.querySelectorAll("[data-open-tab]").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.openTab));
  });

  function switchTab(tabId) {
    document.querySelectorAll(".engine-tab-btn").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".engine-tab-content").forEach((c) => c.classList.remove("active"));

    const targetBtn = document.querySelector(`.engine-tab-btn[data-tab="${tabId}"]`);
    const targetContent = document.getElementById(tabId);

    if (targetBtn) targetBtn.classList.add("active");
    if (targetContent) targetContent.classList.add("active");

    // Destaca o botão ⚙️ Avançado caso uma aba avançada esteja ativa
    const advancedTabs = ["tab-bosses", "tab-classes", "tab-switches", "tab-variables", "tab-ai-presets", "tab-sprite-manager", "tab-animations", "tab-vfx-showcase", "tab-witcher-bestiary", "tab-items", "tab-users", "tab-security", "tab-gm-tools", "tab-states", "tab-ai-assistant"];
    const btnAdv = document.getElementById("btn-dropdown-advanced");
    if (btnAdv) {
      if (advancedTabs.includes(tabId)) {
        btnAdv.classList.add("active");
      } else {
        btnAdv.classList.remove("active");
      }
    }

    // A toolbar do editor de mapas só deve ficar visível na aba de edição de mapas
    const toolbar = document.querySelector(".rpg-quick-toolbar");
    if (toolbar) {
      if (tabId === "tab-map-editor") {
        toolbar.classList.remove("hidden-toolbar");
      } else {
        toolbar.classList.add("hidden-toolbar");
      }
    }

    // Ao mudar para abas de formulário/banco de dados, reseta o scroll para o topo para sempre exibir o cabeçalho e sprite
    if (tabId === "tab-npcs" || tabId === "tab-monsters" || tabId === "tab-witcher-bestiary" || tabId === "tab-notice-board-quests" || tabId === "tab-classes" || tabId === "tab-skills" || tabId === "tab-items" || tabId === "tab-users") {
      const pane = document.querySelector(`#${tabId} .editor-pane`) || document.querySelector(`#${tabId} .rpg-data-view`);
      if (pane) pane.scrollTop = 0;
    }

    if (tabId === "tab-map-editor" && currentMap) {
      renderFullMapCanvas();
      renderMapGrid();
      renderMapEventsOverlay();
    }
    if (tabId === "tab-npcs") {
      loadNpcs();
    }
    if (tabId === "tab-monsters") {
      loadMonsters();
    }
    if (tabId === "tab-witcher-bestiary") {
      loadWitcherBestiary();
    }
    if (tabId === "tab-notice-board-quests") {
      loadAdminQuests();
    }
    if (tabId === "tab-users") {
      loadUsers();
    }
    if (tabId === "tab-gm-tools") {
      gmMod.loadGmPanel();
    }
    if (tabId === "tab-vip-florins") {
      loadAdminVipOverview();
    }
    if (tabId === "tab-states") {
      statesMod.loadStates();
    }
    if (tabId === "tab-ai-assistant") {
      aiAssistantMod.loadAiStatus();
    }
    if (tabId === "tab-security") {
      loadSecurityLogs();
    }
    if (tabId === "tab-vfx-showcase") {
      vfxShowcaseMod.load();
    }
  }

  // =========================================================================
  // 2. ATALHOS DE TECLADO CLÁSSICOS DO RPG MAKER MV
  // =========================================================================
  function setupKeyboardShortcuts() {
    window.addEventListener("keydown", (e) => {
      // Ignora se estiver digitando em campos de texto
      if (["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName)) return;

      // F6 - Modo de Eventos
      if (e.key === "F6") {
        e.preventDefault();
        setEditorMode("events");
      }
      // F7 - Modo Ponto de Início / Respawn
      if (e.key === "F7") {
        e.preventDefault();
        setEditorMode("spawn");
      }
      // F8 - Gerenciador de NPCs & Diálogos
      if (e.key === "F8") {
        e.preventDefault();
        switchTab("tab-npcs");
      }
      // F9 - Banco de Dados de Monstros
      if (e.key === "F9") {
        e.preventDefault();
        switchTab("tab-monsters");
      }
      // Delete ou Backspace - Excluir bloco de colisão, zona ou entidade selecionada no mapa
      if (e.key === "Delete" || e.key === "Backspace") {
        if (selectedCollisionIdx >= 0 && currentMap?.data?.collisions?.[selectedCollisionIdx]) {
          e.preventDefault();
          deleteCollisionAt(selectedCollisionIdx);
        } else if (selectedRespawnZoneIdx >= 0 && currentMap?.data?.respawnZones?.[selectedRespawnZoneIdx]) {
          e.preventDefault();
          pushUndoState();
          currentMap.data.respawnZones.splice(selectedRespawnZoneIdx, 1);
          selectedRespawnZoneIdx = -1;
          renderFullMapCanvas();
          renderMapXRaySidebar();
          saveMapDraft();
        } else if (selectedChestZoneIdx >= 0 && currentMap?.data?.chestZones?.[selectedChestZoneIdx]) {
          e.preventDefault();
          pushUndoState();
          currentMap.data.chestZones.splice(selectedChestZoneIdx, 1);
          selectedChestZoneIdx = -1;
          renderFullMapCanvas();
          renderMapXRaySidebar();
          saveMapDraft();
        } else if (selectedMapEntity) {
          e.preventDefault();
          deleteSelectedMapEntity();
        }
      }
      // Ctrl+C - Copiar entidade selecionada
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "c" && !e.shiftKey) {
        if (selectedMapEntity) {
          e.preventDefault();
          copySelectedMapEntity();
        }
      }
      // Ctrl+X - Recortar entidade selecionada
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "x") {
        if (selectedMapEntity) {
          e.preventDefault();
          cutSelectedMapEntity();
        }
      }
      // Ctrl+V - Colar entidade da área de transferência
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "v") {
        if (clipboardMapEntity) {
          e.preventDefault();
          pasteClipboardMapEntity();
        }
      }
      // Ctrl+S - Salvar Rascunho
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        saveMapDraft();
      }
      // Ctrl+Z - Desfazer
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !e.shiftKey) {
        e.preventDefault();
        triggerUndo();
      }
      // Ctrl+Y - Refazer
      if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === "y" || (e.shiftKey && e.key.toLowerCase() === "z"))) {
        e.preventDefault();
        triggerRedo();
      }
    });
  }

  function setupRibbonAndMenus() {
    // Menu Dropdown Arquivo
    document.getElementById("menu-save-draft")?.addEventListener("click", saveMapDraft);
    document.getElementById("menu-publish-map")?.addEventListener("click", publishMapLive);
    document.getElementById("menu-sync-server")?.addEventListener("click", syncServerCache);

    // Toolbar Botões Rápidos
    document.getElementById("tb-save")?.addEventListener("click", saveMapDraft);
    document.getElementById("tb-publish")?.addEventListener("click", publishMapLive);
    document.getElementById("tb-undo")?.addEventListener("click", triggerUndo);
    document.getElementById("tb-redo")?.addEventListener("click", triggerRedo);

    // Atalhos & Documentação MMO
    document.getElementById("btn-show-shortcuts")?.addEventListener("click", showAdminShortcutsModal);
    document.getElementById("btn-show-mmo-docs")?.addEventListener("click", () => openHelpTopic("maps"));

    // Teste Rápido no Jogo e Edição Rápida de Nome
    document.getElementById("btn-quick-playtest-map")?.addEventListener("click", async () => {
      if (!currentMap) {
        customAlert("Selecione um mapa para testar!");
        return;
      }
      try {
        await saveMapDraft();
        await publishMapLive();
        window.open(`/?map=${currentMap.id}`, "_blank");
      } catch (err) {
        customAlert("Erro ao testar mapa no jogo: " + err.message);
      }
    });

    const quickNameInput = document.getElementById("map-quick-name-input");
    quickNameInput?.addEventListener("change", async (e) => {
      if (!currentMap) return;
      const newName = e.target.value.trim();
      if (!newName || newName === currentMap.name) return;
      currentMap.name = newName;
      try {
        await fetch(`/api/admin/maps/${currentMap.id}`, {
          method: "PUT",
          headers: getHeaders(),
          body: JSON.stringify({ name: newName })
        });
        await loadMapsList();
        document.querySelectorAll(".tree-node").forEach((node, idx) => {
          if (mapsCache[idx]?.id === currentMap.id) node.classList.add("active");
        });
      } catch (err) {
        console.warn("Erro ao renomear mapa:", err);
      }
    });

    // Modos F6 / F7 / Colisão HD
    document.getElementById("btn-mode-events")?.addEventListener("click", () => setEditorMode("events"));
    document.getElementById("btn-mode-spawn")?.addEventListener("click", () => setEditorMode("spawn"));
    document.getElementById("btn-boss-spawn-tool")?.addEventListener("click", () => {
      setEditorMode("bossspawn");
      showToast("👹 Clique no mapa para posicionar o Ponto de Spawn do Boss da Instância.", "info");
    });
    document.getElementById("menu-mode-events")?.addEventListener("click", () => setEditorMode("events"));

    // Zoom
    document.getElementById("sel-zoom")?.addEventListener("change", (e) => setCanvasZoom(parseFloat(e.target.value)));
    document.getElementById("slider-zoom")?.addEventListener("input", (e) => setCanvasZoom(parseFloat(e.target.value) / 100));
    document.getElementById("btn-zoom-25")?.addEventListener("click", () => setCanvasZoom(0.25));
    document.getElementById("btn-zoom-50")?.addEventListener("click", () => setCanvasZoom(0.5));
    document.getElementById("btn-zoom-100")?.addEventListener("click", () => setCanvasZoom(1.0));
    document.getElementById("btn-zoom-200")?.addEventListener("click", () => setCanvasZoom(2.0));
    document.getElementById("float-zoom-25")?.addEventListener("click", () => setCanvasZoom(0.25));
    document.getElementById("float-zoom-50")?.addEventListener("click", () => setCanvasZoom(0.5));
    document.getElementById("float-zoom-100")?.addEventListener("click", () => setCanvasZoom(1.0));
    document.getElementById("float-zoom-200")?.addEventListener("click", () => setCanvasZoom(2.0));
    document.getElementById("float-zoom-in")?.addEventListener("click", () => setCanvasZoom(currentZoom + 0.25));
    document.getElementById("float-zoom-out")?.addEventListener("click", () => setCanvasZoom(currentZoom - 0.25));

    // Grade
    document.getElementById("chk-grid")?.addEventListener("change", (e) => {
      showGrid = e.target.checked;
      renderMapGrid();
    });

    // Ferramentas de Agilidade (Fundo Completo, Auto-Colisão, Retângulo Colisão, Alcançabilidade BFS, Preencher, Importar)
    document.getElementById("btn-auto-detect-collision")?.addEventListener("click", autoDetectCollisions);
    document.getElementById("btn-rect-collision-tool")?.addEventListener("click", () => {
      setEditorMode("collision");
      setDrawTool("rect");
      showToast("🧱 Modo Retângulo de Colisão HD ativo: arraste para criar, clique para mover/redimensionar, Delete para apagar!", "info");
    });
    document.getElementById("btn-erase-collision-tool")?.addEventListener("click", () => {
      setEditorMode("collision-erase");
      showToast("🧹 Borracha de Colisão ativa: clique em qualquer bloco vermelho no mapa para removê-lo!", "info");
    });
    document.getElementById("btn-safe-zone-tool")?.addEventListener("click", () => {
      setEditorMode("safezone");
      showToast("🛡️ Safe Zone: arraste com Botão Esquerdo para pintar e Botão Direito para apagar!", "info");
    });
    document.getElementById("btn-respawn-zone-tool")?.addEventListener("click", () => {
      setEditorMode("respawnzone");
      showToast("🔄 Zona de Respawn (Tile a Tile): clique/arraste nos tiles para marcar ou clique de novo para apagar.", "info");
    });
    document.getElementById("btn-chest-zone-tool")?.addEventListener("click", () => {
      setEditorMode("chestzone");
      showToast("🧰 Zona de Baús (Tile a Tile): clique/arraste nos tiles para marcar ou clique de novo para apagar.", "info");
    });
    document.getElementById("btn-hunt-zone-tool")?.addEventListener("click", () => {
      setEditorMode("huntzone");
      showToast("🏹 Área Caçada: arraste com Botão Esquerdo para pintar e Botão Direito para apagar!", "info");
    });
    document.getElementById("btn-clear-huntzones")?.addEventListener("click", async () => {
      if (!currentMap?.data) return;
      const count = Array.isArray(currentMap.data.huntSpawnTiles) ? currentMap.data.huntSpawnTiles.length : 0;
      if (count === 0) return showToast("Não há tiles de Área Caçada para apagar.", "info");
      if (!await customConfirm(`Apagar todos os ${count} tiles da Área Caçada deste mapa?`)) return;
      pushUndoState();
      currentMap.data.huntSpawnTiles = [];
      renderFullMapCanvas();
      renderMapEventsOverlay();
      renderMapXRaySidebar();
      markMapDirty();
      showToast("🧹 Área Caçada removida no rascunho local! Clique em 'Salvar e Publicar' para aplicar.", "warning");
    });
    document.getElementById("btn-clear-safezones")?.addEventListener("click", () => {
      if (!currentMap?.data) return;
      pushUndoState();
      currentMap.data.safeZones = [];
      selectedSafeZoneIdx = -1;
      renderFullMapCanvas();
      renderMapEventsOverlay();
      renderMapXRaySidebar();
      markMapDirty();
      showToast("🧹 Todas as Safe Zones removidas no rascunho local! Clique em 'Salvar e Publicar' para aplicar.", "warning");
    });
    document.getElementById("btn-reload-map-draft")?.addEventListener("click", async () => {
      if (!currentMap?.id) return;
      await loadMapData(currentMap.id);
      clearMapDirty();
      showToast("🔄 Mapa recarregado do banco (alterações locais descartadas).", "info");
    });
    document.getElementById("btn-fishing-spot-tool")?.addEventListener("click", () => {
      setEditorMode("fishingspot");
      showToast("🎣 Modo Ponto de Pesca ativo: clique na beira da água para colocar ou remover um ponto de pesca.", "info");
    });
    document.getElementById("btn-mining-node-tool")?.addEventListener("click", () => {
      setEditorMode("miningnode");
      showToast("⛏️ Modo Rocha de Mineração ativo: clique para colocar ou remover uma rocha minerável.", "info");
    });
    document.getElementById("btn-test-reachability")?.addEventListener("click", async () => {
      if (!currentMap) return showToast("Nenhum mapa carregado.", "warning");
      try {
        const res = await fetch(`/api/admin/maps/${encodeURIComponent(currentMap.id)}/reachability`, { headers: getHeaders() });
        const r = await res.json();
        if (!r.ok) return customAlert("Erro ao testar alcançabilidade: " + (r.error || "desconhecido"));
        const msg = `Mapa: ${r.mapId} (${r.width}x${r.height})\nSpawn: (${r.spawnTile.tx}, ${r.spawnTile.ty})\nTiles alcançáveis: ${r.reachableTiles}/${r.totalWalkable}\nNPCs inalcançáveis: ${r.unreachableNpcs.length}\nEventos inalcançáveis: ${r.unreachableEvents.length}`;
        customAlert(msg);
      } catch (err) {
        customAlert("Falha na verificação BFS: " + err.message);
      }
    });

    document.getElementById("btn-toggle-left-dock")?.addEventListener("click", () => {
      const dock = document.querySelector(".rpg-left-dock");
      if (!dock) return;
      if (dock.style.display === "none") {
        dock.style.display = "flex";
        document.getElementById("btn-toggle-left-dock").innerText = "◀ Tela Ampla";
      } else {
        dock.style.display = "none";
        document.getElementById("btn-toggle-left-dock").innerText = "▶ Painel Lateral";
      }
    });

  }

  function updateContextualMapTools() {
    const mapId = String(currentMap?.id || "");
    const isInstanceMap = mapId === "ruinas_elficas_instancia" || Boolean(currentMap?.data?.isInstanceTemplate);
    const isHuntMap = mapId === "mapa_cacada_wild_hunt" || Boolean(currentMap?.data?.isHuntEventMap);

    const bossSpawnBtn = document.getElementById("btn-boss-spawn-tool");
    const huntZoneBtn = document.getElementById("btn-hunt-zone-tool");
    const huntClearBtn = document.getElementById("btn-clear-huntzones");
    const xrayHuntGroup = document.getElementById("xray-group-huntzones");
    if (bossSpawnBtn) bossSpawnBtn.classList.toggle("hidden", !isInstanceMap);
    if (huntZoneBtn) huntZoneBtn.classList.toggle("hidden", !isHuntMap);
    if (huntClearBtn) huntClearBtn.classList.toggle("hidden", !isHuntMap);
    if (xrayHuntGroup) xrayHuntGroup.classList.toggle("hidden", !isHuntMap);

    if ((editorMode === "bossspawn" && !isInstanceMap) || (editorMode === "huntzone" && !isHuntMap)) {
      setEditorMode("events");
    }
  }

  function setEditorMode(mode) {
    editorMode = mode === "tiles" ? "collision" : mode;
    const eventsBtn = document.getElementById("btn-mode-events");
    const spawnBtn = document.getElementById("btn-mode-spawn");
    const bossSpawnBtn = document.getElementById("btn-boss-spawn-tool");
    const rectCollBtn = document.getElementById("btn-rect-collision-tool");
    const eraseCollBtn = document.getElementById("btn-erase-collision-tool");
    const safeZoneBtn = document.getElementById("btn-safe-zone-tool");
    const respawnZoneBtn = document.getElementById("btn-respawn-zone-tool");
    const chestZoneBtn = document.getElementById("btn-chest-zone-tool");
    const huntZoneBtn = document.getElementById("btn-hunt-zone-tool");
    const fishBtn = document.getElementById("btn-fishing-spot-tool");
    const mineBtn = document.getElementById("btn-mining-node-tool");
    const menuEvents = document.getElementById("menu-mode-events");
    const statusMode = document.getElementById("status-editor-mode");

    eventsBtn?.classList.toggle("active", editorMode === "events");
    spawnBtn?.classList.toggle("active", editorMode === "spawn");
    bossSpawnBtn?.classList.toggle("active", editorMode === "bossspawn");
    rectCollBtn?.classList.toggle("active", editorMode === "collision");
    eraseCollBtn?.classList.toggle("active", editorMode === "collision-erase");
    safeZoneBtn?.classList.toggle("active", editorMode === "safezone");
    respawnZoneBtn?.classList.toggle("active", editorMode === "respawnzone");
    chestZoneBtn?.classList.toggle("active", editorMode === "chestzone");
    huntZoneBtn?.classList.toggle("active", editorMode === "huntzone");
    fishBtn?.classList.toggle("active", editorMode === "fishingspot");
    mineBtn?.classList.toggle("active", editorMode === "miningnode");

    if (editorMode === "collision") {
      menuEvents?.classList.remove("active-mode");
      if (statusMode) statusMode.innerText = "Modo: 🧱 Colisão HD (Retângulo)";
    } else if (editorMode === "collision-erase") {
      menuEvents?.classList.remove("active-mode");
      if (statusMode) statusMode.innerText = "Modo: 🧹 Apagar Colisão (Clique no bloco)";
    } else if (editorMode === "safezone") {
      menuEvents?.classList.remove("active-mode");
      if (statusMode) statusMode.innerText = "Modo: 🛡️ Safe Zone (Clique/Arraste Tile a Tile)";
    } else if (editorMode === "respawnzone") {
      menuEvents?.classList.remove("active-mode");
      if (statusMode) statusMode.innerText = "Modo: 🔄 Zona de Respawn (Clique/Arraste Tile a Tile)";
    } else if (editorMode === "chestzone") {
      menuEvents?.classList.remove("active-mode");
      if (statusMode) statusMode.innerText = "Modo: 🧰 Zona de Baús (Clique/Arraste Tile a Tile)";
    } else if (editorMode === "fishingspot") {
      menuEvents?.classList.remove("active-mode");
      if (statusMode) statusMode.innerText = "Modo: 🎣 Ponto de Pesca (Clique para adicionar/remover)";
    } else if (editorMode === "miningnode") {
      menuEvents?.classList.remove("active-mode");
      if (statusMode) statusMode.innerText = "Modo: ⛏️ Rocha de Mineração (Clique para adicionar/remover)";
    } else if (editorMode === "clone-patch") {
      menuEvents?.classList.remove("active-mode");
      if (statusMode) statusMode.innerText = "Modo: 🩹 Retocar Mapa (Carimbo)";
    } else if (editorMode === "events") {
      menuEvents?.classList.add("active-mode");
      if (statusMode) statusMode.innerText = "Modo: ⚡ Eventos (F6)";
    } else if (editorMode === "spawn") {
      menuEvents?.classList.remove("active-mode");
      if (statusMode) statusMode.innerText = "Modo: 🚩 Início / Respawn (F7)";
    }
    clonePatchTool?.setActive(editorMode === "clone-patch");
    renderMapEventsOverlay();
  }

  function renderMap() {
    renderFullMapCanvas();
    renderMapGrid();
    renderMapEventsOverlay();
    updateMapStatusBar();
  }

  function applyZoom() {
    const stack = document.getElementById("canvas-layers-stack");
    const container = document.getElementById("canvas-zoom-container");
    if (stack && currentMap) {
      const wPx = currentMap.width * 32;
      const hPx = currentMap.height * 32;
      stack.style.transform = `scale(${currentZoom})`;
      stack.style.transformOrigin = "top left";
      if (container) {
        container.style.width = `${Math.ceil(wPx * currentZoom)}px`;
        container.style.height = `${Math.ceil(hPx * currentZoom)}px`;
      }
    }
  }

  function setCanvasZoom(z) {
    currentZoom = Math.max(0.25, Math.min(3.0, z));
    applyZoom();
    const sel = document.getElementById("sel-zoom");
    if (sel) {
      if (Math.abs(currentZoom - 1.0) < 0.01) sel.value = "1.0";
      else if (Math.abs(currentZoom - 0.25) < 0.01) sel.value = "0.25";
      else if (Math.abs(currentZoom - 0.5) < 0.01) sel.value = "0.5";
      else if (Math.abs(currentZoom - 0.75) < 0.01) sel.value = "0.75";
      else if (Math.abs(currentZoom - 1.5) < 0.01) sel.value = "1.5";
      else if (Math.abs(currentZoom - 2.0) < 0.01) sel.value = "2.0";
      else sel.value = String(currentZoom);
    }
    const slider = document.getElementById("slider-zoom");
    if (slider) slider.value = Math.round(currentZoom * 100);
    const badge = document.getElementById("zoom-val-badge");
    if (badge) badge.innerText = `${Math.round(currentZoom * 100)}%`;
    const fBadge = document.getElementById("float-zoom-badge");
    if (fBadge) fBadge.innerText = `${Math.round(currentZoom * 100)}%`;

    ["btn-zoom-25", "btn-zoom-50", "btn-zoom-100", "btn-zoom-200", "float-zoom-25", "float-zoom-50", "float-zoom-100", "float-zoom-200"].forEach((id) => {
      document.getElementById(id)?.classList.remove("active");
    });
    if (Math.abs(currentZoom - 0.25) < 0.01) {
      document.getElementById("btn-zoom-25")?.classList.add("active");
      document.getElementById("float-zoom-25")?.classList.add("active");
    } else if (Math.abs(currentZoom - 0.5) < 0.01) {
      document.getElementById("btn-zoom-50")?.classList.add("active");
      document.getElementById("float-zoom-50")?.classList.add("active");
    } else if (Math.abs(currentZoom - 1.0) < 0.01) {
      document.getElementById("btn-zoom-100")?.classList.add("active");
      document.getElementById("float-zoom-100")?.classList.add("active");
    } else if (Math.abs(currentZoom - 2.0) < 0.01) {
      document.getElementById("btn-zoom-200")?.classList.add("active");
      document.getElementById("float-zoom-200")?.classList.add("active");
    }
  }

  // =========================================================================
  // 4. ÁRVORE DE MAPAS HIERÁRQUICA (MAP TREE)
  // =========================================================================
  function setupMapTree() {
    document.getElementById("btn-new-map-modal")?.addEventListener("click", () => {
      const title = document.getElementById("map-props-title");
      if (title) title.innerText = "Criar Novo Mapa";
      const idInp = document.getElementById("prop-map-id");
      if (idInp) { idInp.value = ""; idInp.readOnly = false; }
      const nameInp = document.getElementById("prop-map-name");
      if (nameInp) nameInp.value = "";
      const wInp = document.getElementById("prop-map-width");
      if (wInp) wInp.value = 64;
      const hInp = document.getElementById("prop-map-height");
      if (hInp) hInp.value = 50;
      const scaleInp = document.getElementById("prop-map-scale");
      const scaleSlider = document.getElementById("prop-map-scale-slider");
      const scaleVal = document.getElementById("prop-map-scale-val");
      if (scaleInp) scaleInp.value = "1.0";
      if (scaleSlider) scaleSlider.value = "1.0";
      if (scaleVal) scaleVal.innerText = "1.0x";
      document.getElementById("modal-map-props")?.classList.remove("hidden");
    });

    document.getElementById("btn-edit-map-props")?.addEventListener("click", () => {
      if (!currentMap) {
        showToast("Selecione um mapa na árvore para ver propriedades.", "warning");
        return;
      }
      const title = document.getElementById("map-props-title");
      if (title) title.innerText = `Propriedades do Mapa: ${currentMap.name}`;
      const idInp = document.getElementById("prop-map-id");
      if (idInp) { idInp.value = currentMap.id; idInp.readOnly = true; }
      const nameInp = document.getElementById("prop-map-name");
      if (nameInp) nameInp.value = currentMap.name || "";
      const wInp = document.getElementById("prop-map-width");
      if (wInp) wInp.value = currentMap.width || 64;
      const hInp = document.getElementById("prop-map-height");
      if (hInp) hInp.value = currentMap.height || 50;
      const spX = document.getElementById("prop-map-spawn-x");
      if (spX) spX.value = currentMap.data?.spawnX || Math.floor(currentMap.width / 2);
      const spY = document.getElementById("prop-map-spawn-y");
      if (spY) spY.value = currentMap.data?.spawnY || Math.floor(currentMap.height / 2);
      const mScale = currentMap.map_scale || currentMap.data?.map_scale || 1.35;
      const scaleInp = document.getElementById("prop-map-scale");
      const scaleSlider = document.getElementById("prop-map-scale-slider");
      const scaleVal = document.getElementById("prop-map-scale-val");
      if (scaleInp) scaleInp.value = mScale;
      if (scaleSlider) scaleSlider.value = mScale;
      if (scaleVal) scaleVal.innerText = `${mScale}x`;
      renderMapScalePreview(mScale);
      document.getElementById("modal-map-props")?.classList.remove("hidden");
    });

    document.getElementById("btn-duplicate-map")?.addEventListener("click", async () => {
      if (!currentMap) {
        showToast("Selecione um mapa na árvore para duplicar.", "warning");
        return;
      }
      const newId = `${currentMap.id}_copia_${Date.now().toString().slice(-4)}`;
      const newName = `${currentMap.name} (Cópia)`;
      if (!await customConfirm(`Deseja duplicar o mapa "${currentMap.name}"?\nNovo ID: ${newId}`)) return;

      const clonedData = JSON.parse(JSON.stringify(currentMap.data || {}));
      try {
        const res = await fetch("/api/admin/maps", {
          method: "POST",
          headers: getHeaders(),
          body: JSON.stringify({
            id: newId,
            name: newName,
            width: currentMap.width,
            height: currentMap.height,
            ambient: currentMap.ambient_theme || "forest",
            data: clonedData
          })
        });
        const data = await res.json();
        if (data.ok) {
          showToast(`Mapa duplicado com sucesso: "${newName}"!`, "success");
          await loadMapsList();
          await loadMapData(newId);
        } else {
          showToast("Erro ao duplicar mapa: " + data.error, "error");
        }
      } catch (err) {
        showToast("Erro de conexão ao duplicar mapa: " + err.message, "error");
      }
    });

    document.getElementById("btn-close-map-props")?.addEventListener("click", () => {
      document.getElementById("modal-map-props")?.classList.add("hidden");
    });
    document.getElementById("btn-cancel-map-props")?.addEventListener("click", () => {
      document.getElementById("modal-map-props")?.classList.add("hidden");
    });

    document.getElementById("form-map-props")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const id = document.getElementById("prop-map-id").value.trim();
      const name = document.getElementById("prop-map-name").value.trim();
      const width = parseInt(document.getElementById("prop-map-width").value, 10);
      const height = parseInt(document.getElementById("prop-map-height").value, 10);
      const ambient_theme = document.getElementById("prop-map-ambient")?.value || "forest";
      const tilesetId = document.getElementById("prop-map-tileset")?.value || "rmmv_outside";
      const spawnX = parseInt(document.getElementById("prop-map-spawn-x")?.value || "32", 10);
      const spawnY = parseInt(document.getElementById("prop-map-spawn-y")?.value || "25", 10);
      const mapScale = parseFloat(document.getElementById("prop-map-scale")?.value || "1.0");

      const isEditing = document.getElementById("prop-map-id").readOnly;
      const url = isEditing ? `/api/admin/maps/${id}` : "/api/admin/maps";
      const method = isEditing ? "PUT" : "POST";

      try {
        const payload = isEditing ? {
          name,
          ambient_theme,
          tilesetId,
          spawnX,
          spawnY,
          map_scale: mapScale
        } : { id, name, width, height, ambient_theme, tilesetId, spawnX, spawnY, map_scale: mapScale };

        const res = await fetch(url, {
          method,
          headers: getHeaders(),
          body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (data.ok) {
          showToast(isEditing ? `Propriedades de '${name}' salvas com sucesso!` : "Mapa criado com sucesso!", "success");
          document.getElementById("modal-map-props")?.classList.add("hidden");
          await loadMapsList();
          await loadMapData(id);
        } else {
          showToast("Erro: " + data.error, "error");
        }
      } catch (err) {
        showToast("Falha ao salvar mapa: " + err.message, "error");
      }
    });

    const pScaleInp = document.getElementById("prop-map-scale");
    const pScaleSlider = document.getElementById("prop-map-scale-slider");
    const pScaleVal = document.getElementById("prop-map-scale-val");
    if (pScaleInp && pScaleSlider) {
      pScaleSlider.addEventListener("input", (e) => {
        pScaleInp.value = e.target.value;
        if (pScaleVal) pScaleVal.innerText = `${parseFloat(e.target.value).toFixed(2)}x`;
        renderMapScalePreview(e.target.value);
      });
      pScaleInp.addEventListener("input", (e) => {
        pScaleSlider.value = e.target.value;
        if (pScaleVal) pScaleVal.innerText = `${parseFloat(e.target.value || 1.0).toFixed(2)}x`;
        renderMapScalePreview(e.target.value);
      });
    }
  }

  // ==========================================
  // COMPARADORES VISUAIS EM TEMPO REAL & PRÉVIA DO MAPA
  // ==========================================
  const previewImgCache = new Map();
  function loadPreviewImage(url) {
    if (previewImgCache.has(url)) return Promise.resolve(previewImgCache.get(url));
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => { previewImgCache.set(url, img); resolve(img); };
      img.onerror = () => reject(new Error("Failed to load " + url));
      img.src = url;
    });
  }

  async function renderMapScalePreview(scaleVal) {
    const canvas = document.getElementById("prop-map-preview-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const cw = canvas.width;
    const ch = canvas.height;
    ctx.clearRect(0, 0, cw, ch);

    const txtEl = document.getElementById("prop-map-preview-scale-text");
    if (txtEl) txtEl.innerText = `${parseFloat(scaleVal).toFixed(2)}x`;

    let bgUrl = currentMap?.bgImage || currentMap?.backgroundImage || currentMap?.data?.bgImage || currentMap?.data?.backgroundImage;
    if (currentMap?.id === "vizima") bgUrl = "/assets/maps/vizima_full.png";
    if (currentMap?.id === "kaer_morhen") bgUrl = "/assets/maps/kaerm.jpeg";
    if (currentMap?.id === "pomarbranco" && (!bgUrl || bgUrl.includes("pomar_branco_full"))) bgUrl = "/assets/maps/pomarbranco.png";
    if (currentMap?.id === "ilhatarrafa" && (!bgUrl || bgUrl.includes("ilha_tarrafa_full"))) bgUrl = "/assets/maps/ilhatarrafa.png";
    if (currentMap?.id === "encruzilhadadopomar" && !bgUrl) bgUrl = "/assets/maps/encruzilhadadopomar.png";
    if (bgUrl && !bgUrl.startsWith("/") && !bgUrl.startsWith("http") && !bgUrl.startsWith("data:")) bgUrl = "/assets/maps/" + bgUrl;
    if (!bgUrl) bgUrl = "/assets/maps/pomarbranco.png";

    try {
      const mapImg = await loadPreviewImage(bgUrl);
      const sc = parseFloat(scaleVal) || 1.0;
      const srcW = Math.round(cw / sc);
      const srcH = Math.round(ch / sc);
      const srcX = Math.max(0, Math.floor((mapImg.naturalWidth - srcW) / 2));
      const srcY = Math.max(0, Math.floor((mapImg.naturalHeight - srcH) / 2));

      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(mapImg, srcX, srcY, srcW, srcH, 0, 0, cw, ch);
    } catch {
      ctx.fillStyle = "#1e291e";
      ctx.fillRect(0, 0, cw, ch);
      ctx.strokeStyle = "#2d3748";
      const ts = Math.round(32 * (parseFloat(scaleVal) || 1.0));
      for (let x = 0; x < cw; x += ts) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, ch); ctx.stroke();
      }
      for (let y = 0; y < ch; y += ts) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(cw, y); ctx.stroke();
      }
    }

    try {
      const heroImg = await loadPreviewImage("/sprites_padronizados/geralt.png");
      const heroH = 72;
      const heroW = 72;
      const heroX = Math.round((cw - heroW) / 2);
      const heroY = Math.round((ch - heroH) / 2 + 10);

      ctx.fillStyle = "rgba(0, 0, 0, 0.5)";
      ctx.beginPath();
      ctx.ellipse(cw / 2, heroY + heroH - 2, 22, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      const fw = heroImg.naturalWidth >= 1024 ? 256 : (heroImg.naturalWidth / 4);
      const fh = heroImg.naturalHeight >= 1024 ? 256 : (heroImg.naturalHeight / 4);
      ctx.drawImage(heroImg, fw, 0, fw, fh, heroX, heroY, heroW, heroH);

      ctx.fillStyle = "#ffd700";
      ctx.font = "bold 11px Cinzel, serif";
      ctx.textAlign = "center";
      ctx.fillText("Geralt (0.28x)", cw / 2, heroY - 6);
    } catch (e) {}
  }

  async function renderScaleComparator(heroCanvasId, targetCanvasId, targetSpriteKey, targetScale, targetName, pxLabelId, valLabelId, nameLabelId) {
    const heroCanvas = document.getElementById(heroCanvasId);
    const targetCanvas = document.getElementById(targetCanvasId);
    if (!heroCanvas || !targetCanvas) return;

    const hCtx = heroCanvas.getContext("2d");
    const tCtx = targetCanvas.getContext("2d");
    hCtx.clearRect(0, 0, heroCanvas.width, heroCanvas.height);
    tCtx.clearRect(0, 0, targetCanvas.width, targetCanvas.height);

    const baselineY = 138;
    const TARGET_GERALT_PX = 60;
    const heroScale = TARGET_GERALT_PX / 256;
    const heroH = TARGET_GERALT_PX; // 60px (100% Geralt)
    const heroW = heroH;

    // 1. Desenha o Herói Geralt no heroCanvas
    try {
      const heroImg = await loadPreviewImage("/sprites_padronizados/geralt.png");
      const fw = heroImg.naturalWidth >= 1024 ? 256 : (heroImg.naturalWidth / 4);
      const fh = heroImg.naturalHeight >= 1024 ? 256 : (heroImg.naturalHeight / 4);
      const hx = Math.round((heroCanvas.width - heroW) / 2);
      const hy = baselineY - heroH;

      hCtx.fillStyle = "rgba(0, 0, 0, 0.4)";
      hCtx.beginPath();
      hCtx.ellipse(heroCanvas.width / 2, baselineY, 18, 5, 0, 0, Math.PI * 2);
      hCtx.fill();

      hCtx.imageSmoothingEnabled = true;
      hCtx.drawImage(heroImg, fw, 0, fw, fh, hx, hy, heroW, heroH);
    } catch (e) {}

    // 2. Desenha o Monstro ou NPC no targetCanvas
    try {
      const cleanKey = (targetSpriteKey || "afogador").replace(/^hero_/, "");
      let imgUrl = `/sprites_padronizados/${cleanKey}.png`;
      const targetImg = await loadPreviewImage(imgUrl);

      const nw = targetImg.naturalWidth;
      const nh = targetImg.naturalHeight;
      const is1x1 = nw === nh && nw <= 256;
      const is4x4 = nw >= 1024 || (nw / 4 === nh / 4);
      const is3x4 = (nw / 3 === nh / 4);

      let fw = 256, fh = 256, srcX = 0, srcY = 0;
      if (is1x1) {
        fw = nw; fh = nh; srcX = 0; srcY = 0;
      } else if (is4x4) {
        fw = Math.floor(nw / 4); fh = Math.floor(nh / 4);
        srcX = fw; srcY = 0;
      } else if (is3x4) {
        fw = Math.floor(nw / 3); fh = Math.floor(nh / 4);
        srcX = fw; srcY = 0;
      } else {
        fw = nw; fh = nh; srcX = 0; srcY = 0;
      }

      const numScale = parseFloat(targetScale) || 0.34;
      const targetH = Math.round(fh * numScale);
      const targetW = Math.round(fw * numScale);
      const tx = Math.round((targetCanvas.width - targetW) / 2);
      const ty = baselineY - targetH;

      tCtx.fillStyle = "rgba(0, 0, 0, 0.45)";
      tCtx.beginPath();
      tCtx.ellipse(targetCanvas.width / 2, baselineY, Math.max(14, targetW * 0.35), Math.max(4, targetW * 0.12), 0, 0, Math.PI * 2);
      tCtx.fill();

      tCtx.imageSmoothingEnabled = true;
      tCtx.drawImage(targetImg, srcX, srcY, fw, fh, tx, ty, targetW, targetH);

      const pxEl = document.getElementById(pxLabelId);
      if (pxEl) pxEl.innerText = `${targetH}px`;
      const valEl = document.getElementById(valLabelId);
      if (valEl) valEl.innerText = numScale.toFixed(2);
      const nameEl = document.getElementById(nameLabelId);
      if (nameEl) nameEl.innerText = targetName || "Alvo";
    } catch (e) {
      console.warn("Erro ao renderizar alvo no comparador:", e);
    }
  }

  function updateMonsterScaleComparator() {
    const scale = parseFloat(document.getElementById("m-scale")?.value || "0.34") || 0.34;
    const sprite = document.getElementById("m-sprite")?.value || "afogador";
    const name = document.getElementById("m-name")?.value || "Monstro";
    renderScaleComparator("m-comp-hero-canvas", "m-comp-target-canvas", sprite, scale, name, "m-comp-px", "m-comp-val", "m-comp-name");
  }

  function updateNpcScaleComparator() {
    const scale = parseFloat(document.getElementById("npc-scale")?.value || "0.24") || 0.24;
    const sprite = document.getElementById("npc-sprite-select")?.value || "gaunter";
    const name = document.getElementById("npc-name")?.value || "NPC";
    renderScaleComparator("npc-comp-hero-canvas", "npc-comp-target-canvas", sprite, scale, name, "npc-comp-px", "npc-comp-val", "npc-comp-name");
  }

  const ADMIN_CHAPTER_GROUPS = [
    { key: "prologo", label: "🏰 Prólogo & Hub" },
    { key: "cap1", label: "🌲 Cap. 1 — Reinos do Norte" },
    { key: "cap2", label: "🗺️ Cap. 2 — Continente" },
    { key: "cap3", label: "🍷 Cap. 3 — Toussaint" },
    { key: "cap4", label: "⛵ Cap. 4 — Skellige" },
    { key: "cap5", label: "🏜️ Cap. 5 — Ofieri" },
    { key: "cap6", label: "🗡️ Cap. 6 — DLC Autoral (Lv 50+)" },
    { key: "cacada", label: "⚔️ Caçada Selvagem & Instâncias" },
    { key: "other", label: "📁 Outros Mapas" }
  ];

  const ADMIN_MAP_CHAPTER_META = {
    pomarbranco: { group: "prologo", order: 1 },
    taverna: { group: "prologo", order: 2 },
    kaermorhen: { group: "prologo", order: 3 },
    drakkar: { group: "prologo", order: 4 },
    encruzilhadadopomar: { group: "cap1", order: 10 },
    ilhatarrafa: { group: "cap1", order: 11 },
    midcopse: { group: "cap1", order: 12 },
    ruinascarbonizadas: { group: "cap1", order: 13 },
    lindenvale: { group: "cap1", order: 14 },
    byways: { group: "cap1", order: 15 },
    minadoirmao: { group: "cap1", order: 16 },
    carvalhoancestral: { group: "cap1", order: 17 },
    pantanoretorcido: { group: "cap1", order: 18 },
    poleirodocorvo: { group: "cap1", order: 19 },
    undvik: { group: "cap1", order: 20 },
    apiario_de_honeyfill: { group: "cap2", order: 21 },
    florestas_de_flotsam: { group: "cap2", order: 22 },
    margens_do_rio_pontar: { group: "cap2", order: 23 },
    cripta_real_de_vizima: { group: "cap2", order: 24 },
    esgotos_de_vizima: { group: "cap2", order: 25 },
    catacumbas_da_ilha_do_templo: { group: "cap2", order: 26 },
    ruas_e_esgotos_de_oxenfurt: { group: "cap2", order: 27 },
    planicie_da_nevoa_kaedwen: { group: "cap2", order: 28 },
    ruinas_de_kaer_morhen: { group: "cap2", order: 29 },
    mansao_von_everec: { group: "cap2", order: 30 },
    moinho_de_dulcinea: { group: "cap3", order: 40 },
    arena_do_torneio_de_beauclair: { group: "cap3", order: 41 },
    vinhedos_de_coronata_e_vermentino: { group: "cap3", order: 42 },
    ruinas_de_trastamara: { group: "cap3", order: 43 },
    monte_gorgon: { group: "cap3", order: 44 },
    picos_de_sansretour: { group: "cap3", order: 45 },
    ruinas_do_castelo_de_zurbarran: { group: "cap3", order: 46 },
    tesham_mutna: { group: "cap3", order: 47 },
    caverna_do_sonegado_anciao: { group: "cap3", order: 48 },
    terra_das_mil_fabulas: { group: "cap3", order: 49 },
    costa_de_ard_skellig: { group: "cap4", order: 50 },
    penhascos_de_spikeroog: { group: "cap4", order: 51 },
    floresta_de_fayrlund: { group: "cap4", order: 52 },
    jardim_de_freya: { group: "cap4", order: 53 },
    ilha_de_eldberg: { group: "cap4", order: 54 },
    slorvag: { group: "cap4", order: 55 },
    undvik_skellige: { group: "cap4", order: 56 },
    montanhas_de_an_skellig: { group: "cap4", order: 57 },
    montanha_careca_ilha_sagrada: { group: "cap4", order: 58 },
    altar_submerso_de_skellige: { group: "cap4", order: 59 },
    dunas_da_costa_de_ofieri: { group: "cap5", order: 60 },
    oasis_de_zangvebar: { group: "cap5", order: 61 },
    deserto_de_korath: { group: "cap5", order: 62 },
    ruinas_do_templo_solar: { group: "cap5", order: 63 },
    canion_das_sombras_escaldantes: { group: "cap5", order: 64 },
    catacumbas_dos_sultoes_antigos: { group: "cap5", order: 65 },
    fortaleza_de_obsidiana: { group: "cap5", order: 66 },
    sea_of_sands: { group: "cap5", order: 67 },
    torre_dos_ventos_de_ofieri: { group: "cap5", order: 68 },
    palacio_astral_de_ofieri: { group: "cap5", order: 69 },
    dlc_daevon_kaedwen: { group: "cap6", order: 70 },
    dlc_vattweir: { group: "cap6", order: 71 },
    dlc_tauren_sodden: { group: "cap6", order: 72 },
    dlc_callejan: { group: "cap6", order: 73 },
    dlc_casa_das_lagrimas: { group: "cap6", order: 74 },
    dlc_kaer_levr: { group: "cap6", order: 75 },
    dlc_castelo_rhys: { group: "cap6", order: 76 },
    dlc_caed_myrkvid: { group: "cap6", order: 77 },
    dlc_gruta_do_diabo: { group: "cap6", order: 78 },
    dlc_fortaleza_primordial: { group: "cap6", order: 79 },
    arena_cacada_imlerith: { group: "cacada", order: 80 },
    arena_cacada_caranthir: { group: "cacada", order: 81 },
    arena_cacada_eredin: { group: "cacada", order: 82 },
    arena_cacada_geels: { group: "cacada", order: 83 },
    mapa_cacada_wild_hunt: { group: "cacada", order: 84 },
    ruinas_elficas_instancia: { group: "cacada", order: 85 }
  };

  async function loadMapsList() {
    try {
      mapsCache = asArray(await apiFetch("/api/admin/maps"));
      const container = document.getElementById("map-tree-list");
      if (!container) return;
      container.innerHTML = "";

      const buckets = new Map(ADMIN_CHAPTER_GROUPS.map((g) => [g.key, []]));
      for (const m of mapsCache) {
        const meta = ADMIN_MAP_CHAPTER_META[m.id];
        const gKey = meta?.group || (String(m.id || "").startsWith("dlc_") ? "cap6" : "other");
        (buckets.get(gKey) || buckets.get("other")).push(m);
      }

      for (const g of ADMIN_CHAPTER_GROUPS) {
        const list = buckets.get(g.key) || [];
        if (list.length === 0) continue;
        list.sort((a, b) => {
          const oa = ADMIN_MAP_CHAPTER_META[a.id]?.order ?? 999;
          const ob = ADMIN_MAP_CHAPTER_META[b.id]?.order ?? 999;
          if (oa !== ob) return oa - ob;
          return String(a.name || a.id).localeCompare(String(b.name || b.id), "pt-BR");
        });

        const details = document.createElement("details");
        details.className = "map-chapter-group";
        details.open = true;
        details.style.cssText = "border-bottom:1px solid #2c2219;";

        const summary = document.createElement("summary");
        summary.style.cssText = "cursor:pointer; padding:6px 8px; background:linear-gradient(90deg,#231a12,#16110c); color:#f6e05e; font-family:'Cinzel',serif; font-size:0.76rem; font-weight:700; display:flex; align-items:center; justify-content:space-between; user-select:none; border-bottom:1px solid #2c2219;";
        summary.innerHTML = `<span>${g.label}</span><span style="background:#3a2b1d; color:#ecc94b; border:1px solid #6b5336; border-radius:10px; padding:0 6px; font-size:0.68rem; font-family:sans-serif;">${list.length}</span>`;
        details.appendChild(summary);

        list.forEach((m) => {
        const node = document.createElement("div");
        node.className = `tree-node ${currentMap && currentMap.id === m.id ? "active" : ""}`;
        node.style.display = "flex";
        node.style.alignItems = "center";
        node.style.justifyContent = "space-between";
        node.style.padding = "5px 8px";
        node.style.borderBottom = "1px solid #201a14";
        node.style.cursor = "pointer";

        const iconTheme = m.id === "vizima" ? "🏰" : m.ambient_theme === "swamp" ? "🐊" : m.ambient_theme === "mountains_blue" ? "🏔️" : "🌲";
        const wTiles = m.width >= 200 ? Math.floor(m.width / 32) : m.width;
        const hTiles = m.height >= 200 ? Math.floor(m.height / 32) : m.height;
        const wPx = m.width >= 200 ? m.width : m.width * 32;
        const hPx = m.height >= 200 ? m.height : m.height * 32;
        const isDefaultSpawn = m.is_default_spawn === 1 || m.is_default_spawn === true;

        node.innerHTML = `
          <div style="display:flex; align-items:center; gap:6px; flex:1; min-width:0;">
            <span style="font-size: 14px; flex-shrink:0;">${iconTheme}</span>
            <div style="display:flex; flex-direction:column; line-height:1.2; min-width:0;">
              <div style="display:flex; align-items:center; gap:4px; flex-wrap:wrap;">
                <span class="map-label-txt" style="font-weight:600; color:#fff; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(m.name)}</span>
                ${isDefaultSpawn ? '<span class="badge-spawn-start" style="background:#b7791f; color:#fff; font-size:9px; font-weight:bold; padding:1px 5px; border-radius:3px; border:1px solid #ecc94b;" title="Ponto de Partida Inicial do MMO">🚩 PARTIDA</span>' : ''}
              </div>
              <span style="font-size:10px; color:#a89f91;">${escapeHtml(m.id)} • ${wTiles}x${hTiles} tiles (${wPx}x${hPx}px)</span>
            </div>
          </div>
          <div style="display:flex; align-items:center; gap:3px; flex-shrink:0;">
            <button class="btn-set-spawn-node" title="${isDefaultSpawn ? 'Este já é o Ponto de Partida Inicial' : 'Definir como Ponto de Partida Inicial do Jogo'}" style="background:none; border:none; color:${isDefaultSpawn ? '#ecc94b' : '#718096'}; cursor:pointer; font-size:13px; padding:2px 4px;">${isDefaultSpawn ? '⭐' : '☆'}</button>
            <button class="btn-rename-node" title="Renomear este mapa" style="background:none; border:none; color:#ecc94b; cursor:pointer; font-size:12px; padding:2px 4px;">✏️</button>
          </div>
        `;

        // Clique simples: Carrega mapa
        node.addEventListener("click", (e) => {
          if (e.target.closest("button")) return;
          loadMapData(m.id);
        });

        // Duplo clique: Abre propriedades do mapa
        node.addEventListener("dblclick", (e) => {
          if (e.target.closest("button")) return;
          loadMapData(m.id).then(() => {
            document.getElementById("btn-edit-map-props")?.click();
          });
        });

        // Clique com botão direito: Menu de Contexto
        node.addEventListener("contextmenu", (e) => {
          e.preventDefault();
          loadMapData(m.id);

          showAdminContextMenu(e.clientX, e.clientY, [
            {
              icon: "🗺️",
              label: `Abrir "${m.name}"`,
              action: () => loadMapData(m.id)
            },
            {
              icon: "⚙️",
              label: "Propriedades do Mapa",
              action: () => {
                loadMapData(m.id).then(() => document.getElementById("btn-edit-map-props")?.click());
              }
            },
            {
              icon: "📋",
              label: "Duplicar Mapa",
              action: () => {
                loadMapData(m.id).then(() => document.getElementById("btn-duplicate-map")?.click());
              }
            },
            {
              icon: "🚩",
              label: "Definir Ponto de Partida Inicial",
              action: async () => {
                try {
                  const r = await fetch(`/api/admin/maps/${m.id}/set-default-spawn`, { method: "PUT", headers: getHeaders() });
                  const d = await r.json();
                  if (d.ok) {
                    showToast(`🚩 '${m.name}' definido como Ponto Inicial do MMO!`, "success");
                    loadMapsList();
                  } else {
                    showToast("Erro: " + d.error, "error");
                  }
                } catch(err) {
                  showToast("Falha: " + err.message, "error");
                }
              }
            },
            {
              icon: "🎮",
              label: "Testar no Jogo Online",
              action: () => window.open(`/?testMap=${m.id}`, "_blank")
            },
            { separator: true },
            {
              icon: "🗑️",
              label: `Excluir "${m.name}"`,
              danger: true,
              action: async () => {
                if (m.id === "vizima") {
                  showToast("O mapa principal de Vizima não pode ser excluído.", "warning");
                  return;
                }
                if (!await customConfirm(`Tem certeza que deseja excluir permanentemente o mapa "${m.name}" (${m.id})?`)) return;
                try {
                  const res = await fetch(`/api/admin/maps/${m.id}`, { method: "DELETE", headers: getHeaders() });
                  const data = await res.json();
                  if (data.ok) {
                    showToast(`Mapa '${m.name}' excluído com sucesso!`, "success");
                    await loadMapsList();
                    if (mapsCache.length > 0) loadMapData(mapsCache[0].id);
                  } else {
                    showToast("Erro ao excluir: " + data.error, "error");
                  }
                } catch(e) {
                  showToast("Erro de conexão: " + e.message, "error");
                }
              }
            }
          ]);
        });

        // Definir como ponto de partida (Spawn Inicial)
        node.querySelector(".btn-set-spawn-node")?.addEventListener("click", async (e) => {
          e.stopPropagation();
          try {
            const res = await fetch(`/api/admin/maps/${m.id}/set-default-spawn`, {
              method: "PUT",
              headers: getHeaders()
            });
            const d = await res.json();
            if (d.ok) {
              showToast(`🚩 '${m.name}' definido como o Ponto de Partida Inicial do jogo!`, "success");
              await loadMapsList();
            } else {
              showToast("Erro ao definir ponto de partida: " + d.error, "error");
            }
          } catch (err) {
            showToast("Falha na conexão: " + err.message, "error");
          }
        });

        node.querySelector(".btn-rename-node")?.addEventListener("click", async (e) => {
          e.stopPropagation();
          const newName = await customPrompt(`Digite o novo nome para o mapa '${m.name}':`, m.name);
          if (newName && newName.trim() && newName.trim() !== m.name) {
            try {
              const r = await fetch(`/api/admin/maps/${m.id}`, {
                method: "PUT",
                headers: getHeaders(),
                body: JSON.stringify({ name: newName.trim() })
              });
              const d = await r.json();
              if (d.ok) {
                await loadMapsList();
                if (currentMap && currentMap.id === m.id) {
                  currentMap.name = newName.trim();
                  updateMapStatusBar();
                }
              } else {
                customAlert("Erro ao renomear: " + (d.error || "falha"));
              }
            } catch (err) {
              customAlert("Erro de conexão ao renomear: " + err.message);
            }
          }
        });
        details.appendChild(node);
        });
        container.appendChild(details);
      }

      if (!currentMap && mapsCache.length > 0) {
        // Seleciona preferencialmente o mapa de partida
        const defaultMap = mapsCache.find(m => m.is_default_spawn === 1 || m.is_default_spawn === true) || mapsCache[0];
        await loadMapData(defaultMap.id);
      }
    } catch (err) {
      console.error("[MapTree] Erro ao carregar lista de mapas:", err);
    }
  }

  async function loadMapData(mapId) {
    clonePatchTool?.onMapChanged();
    try {
      const res = await fetch(`/api/admin/maps/${mapId}`, { headers: getHeaders() });
      const mapRow = await res.json();
      const rawData = mapRow.draft_data || mapRow.published_data || {};
      
      const wTiles = mapRow.width >= 200 ? Math.floor(mapRow.width / 32) : (mapRow.width || 64);
      const hTiles = mapRow.height >= 200 ? Math.floor(mapRow.height / 32) : (mapRow.height || 50);

      // Resolução inteligente da imagem de fundo Parallax
      let bgUrl = mapRow.bgImage || rawData.bgImage || mapRow.backgroundImage || rawData.backgroundImage;
      if (mapRow.id === "vizima") bgUrl = "/assets/maps/vizima_full.png";
      if (mapRow.id === "kaer_morhen") bgUrl = "/assets/maps/kaerm.jpeg";
      if (mapRow.id === "pomarbranco" && (!bgUrl || bgUrl.includes("pomar_branco_full"))) bgUrl = "/assets/maps/pomarbranco.png";
      if (mapRow.id === "ilhatarrafa" && (!bgUrl || bgUrl.includes("ilha_tarrafa_full"))) bgUrl = "/assets/maps/ilhatarrafa.png";
      if (mapRow.id === "encruzilhadadopomar" && !bgUrl) bgUrl = "/assets/maps/encruzilhadadopomar.png";
      if (bgUrl && !bgUrl.startsWith("/") && !bgUrl.startsWith("data:") && !bgUrl.startsWith("http")) {
        bgUrl = "/assets/maps/" + bgUrl;
      }

      let overlayUrl = mapRow.overlayImage || rawData.overlayImage;
      if (overlayUrl && !overlayUrl.startsWith("/") && !overlayUrl.startsWith("data:") && !overlayUrl.startsWith("http")) {
        overlayUrl = "/assets/maps/" + overlayUrl;
      }

      currentMap = {
        id: mapRow.id,
        name: mapRow.name,
        width: wTiles,
        height: hTiles,
        version: mapRow.version || 1,
        ambient_theme: mapRow.ambient_theme || "forest",
        map_scale: mapRow.map_scale || rawData.map_scale || 1.0,
        bgImage: bgUrl || null,
        backgroundImage: bgUrl || null,
        overlayImage: overlayUrl || null,
        data: rawData
      };

      if (currentMap.data?.isRmmv) {
        currentMap.isRmmv = true;
      }
      updateContextualMapTools();

      const quickName = document.getElementById("map-quick-name-input");
      if (quickName) quickName.value = currentMap.name || "";

      // Garante estrutura HD (colisões em retângulos, eventos e spawns — sem criar arrays de tile vazios)
      if (!Array.isArray(currentMap.data.collisions)) currentMap.data.collisions = [];
      if (!Array.isArray(currentMap.data.events)) currentMap.data.events = [];
      if (!Array.isArray(currentMap.data.spawns)) currentMap.data.spawns = [];
      activeLayer = "collision";

      // Redimensiona os canvas conforme o mapa
      resizeMapCanvases(wTiles * 32, hTiles * 32);

      renderFullMapCanvas();
      renderMapGrid();
      renderMapEventsOverlay();
      updateContextualMapTools();
      updateMapStatusBar();

      // Atualiza seleção na árvore
      document.querySelectorAll(".tree-node").forEach((node, idx) => {
        if (mapsCache[idx]?.id === mapId) node.classList.add("active");
        else node.classList.remove("active");
      });
    } catch (err) {
      console.error("[MapData] Erro ao carregar mapa:", err);
    }
  }

  function resizeMapCanvases(wPx, hPx) {
    ["map-editor-canvas", "map-grid-canvas", "map-events-overlay-canvas"].forEach((id) => {
      const c = document.getElementById(id);
      if (c) {
        c.width = wPx;
        c.height = hPx;
      }
    });
  }

  async function setMapPlayerSpawn(tileX, tileY) {
    if (!currentMap) return;
    const pxX = tileX * 32 + 16;
    const pxY = tileY * 32 + 16;

    if (!currentMap.data) currentMap.data = {};
    const canonicalSpawn = { x: pxX, y: pxY, tileX, tileY };
    currentMap.data.playerSpawn = canonicalSpawn;
    currentMap.data.spawn = { ...canonicalSpawn };
    currentMap.spawn_x = pxX;
    currentMap.spawn_y = pxY;

    // Se o tile clicado tiver colisão sólida, desmarca a colisão automaticamente para o jogador não ficar preso
    if (currentMap.data.layers && currentMap.data.layers.collision) {
      const idx = tileY * currentMap.width + tileX;
      if (currentMap.data.layers.collision[idx] === 1) {
        currentMap.data.layers.collision[idx] = 0;
        showToast("Colisão removida do tile de respawn para permitir movimentação livre!", "info");
      }
    }

    renderMapEventsOverlay();
    updateMapStatusBar();

    try {
      await saveMapDraft();
      showToast(`🚩 Ponto de Respawn inicial definido em (${tileX}, ${tileY}) [${pxX}x${pxY}px] e salvo no banco!`, "success");
    } catch (err) {
      showToast(`🚩 Ponto de Respawn definido em (${tileX}, ${tileY})`, "info");
    }
  }

  function updateMapStatusBar() {
    if (!currentMap) return;
    const dimEl = document.getElementById("status-map-dimensions");
    const evEl = document.getElementById("status-events-count");
    const spawnEl = document.getElementById("status-spawn-coords");
    if (dimEl) dimEl.innerText = `Tamanho: ${currentMap.width} x ${currentMap.height} Tiles (${currentMap.width * 32} x ${currentMap.height * 32} px)`;
    if (evEl) evEl.innerText = `Eventos: ${currentMap.data.events?.length || 0}`;

    let sTx = currentMap.data?.playerSpawn?.tileX ?? (currentMap.spawn_x ? Math.floor(currentMap.spawn_x / 32) : Math.floor(currentMap.width / 2));
    let sTy = currentMap.data?.playerSpawn?.tileY ?? (currentMap.spawn_y ? Math.floor(currentMap.spawn_y / 32) : Math.floor(currentMap.height / 2));
    if (spawnEl) spawnEl.innerText = `🚩 Início (Spawn): (${sTx}, ${sTy}) [${sTx * 32 + 16}x${sTy * 32 + 16}px]`;
  }

  // =========================================================================
  // 5. FERRAMENTAS DE PINTURA E RENDERIZAÇÃO DO CANVAS DO MAPA
  // =========================================================================
  let selectedCollisionIdx = -1;
  let collisionDragState = null;
  let selectedSafeZoneIdx = -1;
  let safeZoneDragState = null;
  let selectedRespawnZoneIdx = -1;
  let selectedChestZoneIdx = -1;
  let customZoneDragState = null;
  let entityDragState = null;
  let spawnResizeHandleRect = null;
  let spawnResizeDragState = null;
  let pendingAutoCollisionRects = [];
  let hoverAutoCollisionIdx = -1;
  let collisionEraseDragVisited = null;

  function carveCollisionTileAt(tileX, tileY) {
    if (!currentMap?.data || !Array.isArray(currentMap.data.collisions)) return false;
    const tx1 = tileX * 32;
    const ty1 = tileY * 32;
    const tx2 = tx1 + 32;
    const ty2 = ty1 + 32;
    let changed = false;
    const next = [];
    for (const box of currentMap.data.collisions) {
      const bx1 = Number(box.x || 0);
      const by1 = Number(box.y || 0);
      const bw = Number(box.w !== undefined ? box.w : (box.width || 32));
      const bh = Number(box.h !== undefined ? box.h : (box.height || 32));
      const bx2 = bx1 + bw;
      const by2 = by1 + bh;
      const ix1 = Math.max(bx1, tx1);
      const iy1 = Math.max(by1, ty1);
      const ix2 = Math.min(bx2, tx2);
      const iy2 = Math.min(by2, ty2);
      if (ix1 >= ix2 || iy1 >= iy2) {
        next.push(box);
        continue;
      }
      changed = true;
      const bType = box.type || "manual";
      if (iy1 > by1) next.push({ x: bx1, y: by1, w: bw, h: iy1 - by1, type: bType });
      if (iy2 < by2) next.push({ x: bx1, y: iy2, w: bw, h: by2 - iy2, type: bType });
      const midH = iy2 - iy1;
      if (midH > 0) {
        if (ix1 > bx1) next.push({ x: bx1, y: iy1, w: ix1 - bx1, h: midH, type: bType });
        if (ix2 < bx2) next.push({ x: ix2, y: iy1, w: bx2 - ix2, h: midH, type: bType });
      }
    }
    if (changed) {
      currentMap.data.collisions = next;
      selectedCollisionIdx = -1;
    }
    return changed;
  }
  let clonePatchTool = null;
  let isInGamePreviewMode = false;
  let inGamePreviewRafId = null;
  const inGamePreviewImgCache = new Map();
  let inGamePreviewVer = Date.now();

  function getPreviewSpriteImg(url, cacheBust = false) {
    if (!url) return null;
    const finalUrl = cacheBust ? `${url}${url.includes("?") ? "&" : "?"}v=${inGamePreviewVer}` : url;
    let img = inGamePreviewImgCache.get(finalUrl);
    if (!img) {
      img = new Image();
      img.src = finalUrl;
      inGamePreviewImgCache.set(finalUrl, img);
    }
    return (img.complete && img.naturalWidth > 0) ? img : null;
  }

  function drawInGamePreviewEntities(ctx, now) {
    if (!currentMap?.data) return;
    ctx.imageSmoothingEnabled = false;
    const d = currentMap.data;

    // 1. Portais animados (Pomar Branco + todos os eventos de teleporte do mapa)
    const portalImg = getPreviewSpriteImg("/sprites_padronizados/portal.png");
    const drawPortalAt = (tx, ty, phase = 0) => {
      const dx = tx * 32 + 16;
      const dy = ty * 32 + 16;
      if (portalImg) {
        const cols = 3;
        const fw = Math.floor(portalImg.naturalWidth / cols);
        const fh = portalImg.naturalHeight;
        const frameIdx = (Math.floor(now / 140) + phase) % cols;
        ctx.drawImage(portalImg, frameIdx * fw, 0, fw, fh, dx - 20, dy - 29, 40, 40);
      } else {
        ctx.save();
        ctx.beginPath();
        ctx.arc(dx, dy, 12, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(56, 189, 248, 0.45)";
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = "#a855f7";
        ctx.stroke();
        ctx.restore();
      }
    };
    if (currentMap.id === "pomarbranco") {
      // Placa animada da Taverna em (24, 11)
      const signX = 24 * 32 + 16;
      const signY = 11 * 32 + 10;
      const sway = Math.sin(now / 520) * 0.04;
      const glow = 0.25 + 0.15 * Math.sin(now / 360);
      ctx.save();
      ctx.translate(signX, signY);
      ctx.rotate(sway);
      ctx.fillStyle = `rgba(245, 158, 11, ${glow})`;
      ctx.beginPath();
      ctx.arc(0, 4, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#3b2314";
      ctx.strokeStyle = "#c89b3c";
      ctx.lineWidth = 2;
      ctx.fillRect(-28, -10, 56, 18);
      ctx.strokeRect(-28, -10, 56, 18);
      ctx.fillStyle = "#fef08a";
      ctx.font = "bold 9px Cinzel, Georgia, serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("TAVERNA", 0, -1);
      ctx.restore();
    }
    for (const ev of (d.events || [])) {
      if (Array.isArray(ev?.actions) && ev.actions.some((a) => a?.type === "teleport")) {
        const ex = Number(ev.x || 0);
        const ey = Number(ev.y || 0);
        const ew = Math.max(1, Number(ev.width || 1));
        const eh = Math.max(1, Number(ev.height || 1));
        for (let px = ex; px < ex + ew; px++) {
          for (let py = ey; py < ey + eh; py++) {
            drawPortalAt(px, py, px + py);
          }
        }
      } else if (Array.isArray(ev?.actions) && ev.actions.some((a) => a?.type === "mirror_random_teleport")) {
        const mx = Number(ev.x || 0) * 32 + 16;
        const my = Number(ev.y || 0) * 32 + 16;
        ctx.save();
        ctx.translate(mx, my);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = "rgba(186, 230, 253, 0.35)";
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 2;
        ctx.fillRect(-9, -9, 18, 18);
        ctx.strokeRect(-9, -9, 18, 18);
        ctx.restore();
      }
    }
    const previewSlime = Array.isArray(d.slimeTiles) ? d.slimeTiles : [];
    for (const st of previewSlime) {
      const sx = Number(st.x || 0) * 32 + 16;
      const sy = Number(st.y || 0) * 32 + 16;
      ctx.save();
      ctx.fillStyle = "rgba(34, 197, 94, 0.45)";
      ctx.beginPath();
      ctx.ellipse(sx, sy + 2, 13, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#86efac";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    }

    // 2. Pontos de Pesca (brilho animado na água)
    for (const fs of (d.fishingSpots || [])) {
      const tx = Number(fs.tileX ?? (Number(fs.x) > 100 ? Math.floor(Number(fs.x) / 32) : Number(fs.x || 0)));
      const ty = Number(fs.tileY ?? (Number(fs.y) > 100 ? Math.floor(Number(fs.y) / 32) : Number(fs.y || 0)));
      const fx = tx * 32 + 16;
      const fy = ty * 32 + 16;
      const pulse = 0.5 + 0.5 * Math.sin(now / 260 + tx + ty);
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(fx, fy + 4, 10 + pulse * 4, 5 + pulse * 2, 0, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(144, 205, 244, ${0.45 + pulse * 0.4})`;
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.font = "12px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("🐟", fx, fy + 4);
      ctx.restore();
    }

    // 3. Rochas de Mineração
    for (const mn of (d.miningNodes || [])) {
      const tx = Number(mn.tileX ?? (Number(mn.x) > 100 ? Math.floor(Number(mn.x) / 32) : Number(mn.x || 0)));
      const ty = Number(mn.tileY ?? (Number(mn.y) > 100 ? Math.floor(Number(mn.y) / 32) : Number(mn.y || 0)));
      const mx = tx * 32 + 16;
      const my = ty * 32 + 18;
      ctx.save();
      ctx.fillStyle = "#4a5568";
      ctx.strokeStyle = "#cbd5e0";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(mx - 12, my + 8);
      ctx.lineTo(mx - 8, my - 8);
      ctx.lineTo(mx + 2, my - 11);
      ctx.lineTo(mx + 12, my - 3);
      ctx.lineTo(mx + 10, my + 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#63b3ed";
      ctx.fillRect(mx - 3, my - 5, 4, 4);
      ctx.fillRect(mx + 3, my - 1, 3, 3);
      ctx.restore();
    }

    // 4. Baús de Tesouro (chestZones / chests)
    const chestList = [...(d.chestZones || []), ...(d.chests || [])];
    for (const ch of chestList) {
      const rawX = Number(ch.x || 0);
      const rawY = Number(ch.y || 0);
      const rawW = Number(ch.w || ch.width || 1);
      const rawH = Number(ch.h || ch.height || 1);
      const isTile = rawW <= 60 && rawH <= 60 && rawX <= 60 && rawY <= 60;
      const cx = (isTile ? rawX * 32 : rawX) + 16;
      const cy = (isTile ? rawY * 32 : rawY) + 18;
      ctx.save();
      ctx.fillStyle = "#744210";
      ctx.strokeStyle = "#f6e05e";
      ctx.lineWidth = 2;
      ctx.fillRect(cx - 10, cy - 8, 20, 14);
      ctx.strokeRect(cx - 10, cy - 8, 20, 14);
      ctx.fillStyle = "#ecc94b";
      ctx.fillRect(cx - 2, cy - 3, 4, 5);
      ctx.restore();
    }

    // 5. NPCs, Monstros e Bosses com escala real e cache-busting
    const facingRowMap = { down: 0, left: 1, right: 2, up: 3 };
    const spawns = d.spawns || [];
    spawnResizeHandleRect = null;
    for (const sp of spawns) {
      const tx = Number.isFinite(Number(sp.tileX))
        ? Number(sp.tileX)
        : (Number(sp.x) > 100 ? Math.floor(Number(sp.x) / 32) : Number(sp.x || 0));
      const ty = Number.isFinite(Number(sp.tileY))
        ? Number(sp.tileY)
        : (Number(sp.y) > 100 ? Math.floor(Number(sp.y) / 32) : Number(sp.y || 0));
      const cx = (tx * 32) + 16;
      const cy = (ty * 32) + 28;
      let drawnH = 44;
      let drawnW = 36;
      if (sp.npcId) {
        const tpl = (npcsCache || []).find((n) => n.id === sp.npcId || n.sprite === sp.npcId);
        const sprKey = sp.sprite || tpl?.sprite || sp.npcId;
        const img = getPreviewSpriteImg(`/sprites_padronizados/${sprKey}.png`, true);
        const npcScale = Number(sp.scale || tpl?.scale || (String(sprKey || "").toLowerCase() === "nargor" ? 4.0 : 1.0));
        const targetH = Math.round(44 * Math.max(0.5, Math.min(5.0, npcScale)));
        drawnH = targetH;
        if (img) {
          const isGrid4x4 = img.naturalWidth >= 96 && img.naturalHeight >= 96 && img.naturalWidth !== img.naturalHeight * 1;
          const cols = isGrid4x4 ? (img.naturalWidth === 96 ? 3 : 4) : 1;
          const rows = isGrid4x4 ? 4 : 1;
          const fw = img.naturalWidth / cols;
          const fh = img.naturalHeight / rows;
          const col = cols > 1 ? (Math.floor(now / 260) % cols) : 0;
          const row = rows > 1 ? (facingRowMap[sp.facing] ?? 0) : 0;
          const dw = Math.round((fw / Math.max(1, fh)) * targetH);
          drawnW = Math.max(24, dw);
          ctx.drawImage(img, col * fw, row * fh, fw, fh, cx - dw / 2, cy - targetH, dw, targetH);
        }
        ctx.save();
        ctx.font = "bold 9px Inter, sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = "#000";
        ctx.fillText(sp.name || tpl?.name || sp.npcId, cx + 1, cy - targetH - 5);
        ctx.fillStyle = "#f6e05e";
        ctx.fillText(sp.name || tpl?.name || sp.npcId, cx, cy - targetH - 6);
        ctx.restore();
      } else if (sp.monsterId) {
        const tpl = (monstersCache || []).find((m) => m.id === sp.monsterId || m.code === sp.monsterId);
        const sprKey = sp.sprite || tpl?.sprite_key || tpl?.sprite || sp.monsterId;
        const img = getPreviewSpriteImg(`/sprites_padronizados/${sprKey}.png`, true);
        const codeLow = String(sp.monsterId || "").toLowerCase();
        const dbScale = Number(sp.scale || sp.size_scale || tpl?.scale || 0);
        const canonPct = Number(tpl?.canon_scale_pct || 0);
        const baseH = canonPct > 0
          ? Math.round(60 * (canonPct / 100))
          : (tpl?.is_boss ? 86 : (codeLow === "lugubre" ? 72 : 54));
        const targetH = dbScale > 0 ? Math.max(28, Math.min(240, Math.round(256 * dbScale))) : Math.max(28, Math.min(240, baseH));
        drawnH = targetH;
        if (img) {
          const cols = img.naturalWidth >= 96 ? 4 : 1;
          const rows = img.naturalHeight >= 96 ? 4 : 1;
          const fw = img.naturalWidth / cols;
          const fh = img.naturalHeight / rows;
          const col = cols > 1 ? (Math.floor(now / 220) % cols) : 0;
          const dw = Math.round((fw / Math.max(1, fh)) * targetH);
          drawnW = Math.max(24, dw);
          ctx.drawImage(img, col * fw, 0, fw, fh, cx - dw / 2, cy - targetH, dw, targetH);
        } else {
          ctx.save();
          ctx.beginPath();
          ctx.arc(cx, cy - 16, tpl?.is_boss ? 14 : 10, 0, Math.PI * 2);
          ctx.fillStyle = tpl?.is_boss ? "rgba(229, 62, 62, 0.85)" : "rgba(237, 137, 54, 0.85)";
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = "#fff5f5";
          ctx.stroke();
          ctx.restore();
        }
        const label = (currentMap.id === "pomarbranco" && (codeLow === "verdum" || codeLow === "lugubre"))
          ? "?"
          : `Nv.${tpl?.level || 1} ${sp.name || tpl?.name || sp.monsterId}`;
        ctx.save();
        ctx.font = "bold 9px Inter, sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = "#000";
        ctx.fillText(label, cx + 1, cy - targetH - 5);
        ctx.fillStyle = label === "?" ? "#ffd700" : "#feb2b2";
        ctx.fillText(label, cx, cy - targetH - 6);
        ctx.restore();
      }
      if (selectedMapEntity?.data === sp) {
        const bx = cx - drawnW / 2;
        const by = cy - drawnH;
        const hx = bx + drawnW;
        const hy = by;
        ctx.save();
        ctx.strokeStyle = "#f6e05e";
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 3]);
        ctx.strokeRect(bx, by, drawnW, drawnH);
        ctx.setLineDash([]);
        ctx.fillStyle = "#f6e05e";
        ctx.strokeStyle = "#140f0b";
        ctx.lineWidth = 1.5;
        ctx.fillRect(hx - 5, hy - 5, 10, 10);
        ctx.strokeRect(hx - 5, hy - 5, 10, 10);
        ctx.restore();
        spawnResizeHandleRect = {
          x: hx,
          y: hy,
          origH: drawnH,
          kind: sp.npcId ? "npc" : "monster",
          sp
        };
      }
    }
  }

  let _activeResizeSpawn = null;
  function getEntityEffectiveScale(sp) {
    if (!sp) return 1;
    if (sp.npcId) {
      const tpl = (npcsCache || []).find((n) => n.id === sp.npcId || n.sprite === sp.npcId);
      const val = Number(sp.visualScale ?? sp.scale ?? tpl?.scale ?? 1.0);
      return Number.isFinite(val) && val > 0 ? val : 1.0;
    }
    const tpl = (monstersCache || []).find((m) => m.id === sp.monsterId || m.code === sp.monsterId);
    const val = Number(sp.scale || sp.size_scale || tpl?.scale || 0.25);
    return Number.isFinite(val) && val > 0 ? val : 0.25;
  }

  function applyLiveEntityScale(sp, newScale, syncInputs = true) {
    if (!sp) return;
    const isNpc = Boolean(sp.npcId);
    const minS = isNpc ? 0.5 : 0.05;
    const maxS = isNpc ? 5.0 : 8.0;
    const clamped = Math.round(Math.max(minS, Math.min(maxS, Number(newScale))) * 1000) / 1000;
    sp.scale = clamped;
    if (isNpc) sp.visualScale = clamped;
    const pxH = isNpc ? Math.round(44 * Math.max(0.5, Math.min(5.0, clamped))) : Math.max(28, Math.min(240, Math.round(256 * clamped)));
    if (syncInputs) {
      const slider = document.getElementById("resize-bar-slider");
      const inp = document.getElementById("resize-bar-input");
      const pxLbl = document.getElementById("resize-bar-px-label");
      if (slider) slider.value = String(Math.min(Number(slider.max), Math.max(Number(slider.min), clamped)));
      if (inp) inp.value = String(clamped);
      if (pxLbl) pxLbl.textContent = `${pxH}px`;
    }
    renderMapEventsOverlay();
  }

  function openEntityResizeBar(sp) {
    const bar = document.getElementById("map-entity-resize-bar");
    if (!bar || !sp) return;
    _activeResizeSpawn = sp;
    const isNpc = Boolean(sp.npcId);
    const tpl = isNpc
      ? (npcsCache || []).find((n) => n.id === sp.npcId || n.sprite === sp.npcId)
      : (monstersCache || []).find((m) => m.id === sp.monsterId || m.code === sp.monsterId);
    const titleEl = document.getElementById("resize-bar-entity-title");
    const slider = document.getElementById("resize-bar-slider");
    const inp = document.getElementById("resize-bar-input");
    if (titleEl) {
      titleEl.textContent = `${isNpc ? "NPC" : "Inimigo"}: ${sp.name || tpl?.name || sp.npcId || sp.monsterId}`;
    }
    if (slider) {
      slider.min = isNpc ? "0.5" : "0.10";
      slider.max = isNpc ? "5.0" : "1.50";
      slider.step = isNpc ? "0.05" : "0.01";
    }
    if (inp) {
      inp.min = isNpc ? "0.5" : "0.05";
      inp.max = isNpc ? "5.0" : "8.0";
      inp.step = isNpc ? "0.05" : "0.01";
    }
    const curScale = getEntityEffectiveScale(sp);
    applyLiveEntityScale(sp, curScale, true);
    bar.classList.remove("hidden");
  }

  function closeEntityResizeBar() {
    _activeResizeSpawn = null;
    document.getElementById("map-entity-resize-bar")?.classList.add("hidden");
  }

  let _autoSaveResizeTimer = null;
  function scheduleAutoSaveEntityScale() {
    clearTimeout(_autoSaveResizeTimer);
    _autoSaveResizeTimer = setTimeout(() => {
      saveSelectedEntityScale(true);
    }, 420);
  }

  async function saveSelectedEntityScale(silent = false) {
    const sp = _activeResizeSpawn;
    if (!sp || !currentMap) return;
    const isNpc = Boolean(sp.npcId);
    const entityId = isNpc ? sp.npcId : sp.monsterId;
    const inp = document.getElementById("resize-bar-input");
    const numScale = Number(inp?.value ?? sp.scale);
    const minS = isNpc ? 0.5 : 0.05;
    const maxS = isNpc ? 5.0 : 8.0;
    if (!Number.isFinite(numScale) || numScale < minS || numScale > maxS) {
      if (!silent) showToast(`Escala inválida! Use um valor entre ${minS} e ${maxS}.`, "error");
      return;
    }
    const cleanScale = Math.round(numScale * 1000) / 1000;
    const btn = document.getElementById("btn-resize-bar-save");
    if (btn && !silent) { btn.disabled = true; btn.textContent = "Salvando..."; }
    try {
      if (isNpc) {
        const npcRow = (npcsCache || []).find((n) => n.id === entityId || n.sprite === entityId);
        if (npcRow) {
          const payload = { ...npcRow, scale: cleanScale };
          const res = await fetch("/api/admin/npcs", {
            method: "POST",
            headers: getHeaders(),
            body: JSON.stringify(payload)
          });
          const data = await res.json().catch(() => ({ ok: false, error: `HTTP ${res.status}` }));
          if (!res.ok || !data?.ok) {
            showToast(data?.error || `Erro ao salvar NPC (HTTP ${res.status})`, "error");
            return;
          }
          npcRow.scale = cleanScale;
          const npcIdInp = document.getElementById("npc-id")?.value;
          if (npcIdInp === npcRow.id) {
            const npcScaleEl = document.getElementById("npc-scale");
            if (npcScaleEl) npcScaleEl.value = String(cleanScale);
            if (typeof updateNpcScaleComparator === "function") updateNpcScaleComparator();
          }
        }
      } else {
        const monRow = (monstersCache || []).find((m) => m.id === entityId || m.code === entityId);
        if (monRow) {
          const payload = { ...monRow, scale: cleanScale };
          const res = await fetch("/api/admin/monsters", {
            method: "POST",
            headers: getHeaders(),
            body: JSON.stringify(payload)
          });
          const data = await res.json().catch(() => ({ ok: false, error: `HTTP ${res.status}` }));
          if (!res.ok || !data?.ok) {
            showToast(data?.error || `Erro ao salvar monstro (HTTP ${res.status})`, "error");
            return;
          }
          monRow.scale = cleanScale;
          const mIdInp = document.getElementById("m-id")?.value;
          if (mIdInp === monRow.id || mIdInp === monRow.code) {
            const mScaleEl = document.getElementById("m-scale");
            if (mScaleEl) mScaleEl.value = String(cleanScale);
            if (typeof updateMonsterScaleComparator === "function") updateMonsterScaleComparator();
          }
          if (typeof renderFilteredMonsters === "function") renderFilteredMonsters();
        }
      }

      // Atualiza também todos os spawns equivalentes no mapa aberto e salva rascunho
      for (const s of (currentMap.data?.spawns || [])) {
        if ((isNpc && s.npcId === entityId) || (!isNpc && (s.monsterId === entityId || s === sp))) {
          s.scale = cleanScale;
          if (isNpc) s.visualScale = cleanScale;
        }
      }
      applyLiveEntityScale(sp, cleanScale, true);
      await saveMapDraft();
      if (!silent) {
        showToast(`Escala (${cleanScale}) salva e sincronizada com ${isNpc ? "NPCs" : "Monstros & Fauna"}!`, "success");
      }
    } catch (err) {
      showToast(`Falha ao salvar tamanho: ${err?.message || err}`, "error");
    } finally {
      if (btn && !silent) { btn.disabled = false; btn.textContent = "Salvar Tamanho"; }
    }
  }

  document.getElementById("resize-bar-slider")?.addEventListener("input", (e) => {
    if (!_activeResizeSpawn) return;
    applyLiveEntityScale(_activeResizeSpawn, Number(e.target.value), true);
    scheduleAutoSaveEntityScale();
  });
  document.getElementById("resize-bar-input")?.addEventListener("input", (e) => {
    if (!_activeResizeSpawn) return;
    const v = Number(e.target.value);
    if (Number.isFinite(v) && v > 0) {
      applyLiveEntityScale(_activeResizeSpawn, v, false);
      const isNpc = Boolean(_activeResizeSpawn.npcId);
      const pxH = isNpc ? Math.round(44 * Math.max(0.5, Math.min(5.0, v))) : Math.max(28, Math.min(240, Math.round(256 * v)));
      const pxLbl = document.getElementById("resize-bar-px-label");
      const slider = document.getElementById("resize-bar-slider");
      if (pxLbl) pxLbl.textContent = `${pxH}px`;
      if (slider) slider.value = String(Math.min(Number(slider.max), Math.max(Number(slider.min), v)));
      scheduleAutoSaveEntityScale();
    }
  });
  document.getElementById("btn-resize-bar-save")?.addEventListener("click", () => saveSelectedEntityScale());
  document.getElementById("btn-resize-bar-close")?.addEventListener("click", () => closeEntityResizeBar());
  document.getElementById("btn-resize-bar-props")?.addEventListener("click", () => {
    if (!_activeResizeSpawn) return;
    const sp = _activeResizeSpawn;
    const tx = Number(sp.tileX ?? sp.x ?? 0);
    const ty = Number(sp.tileY ?? sp.y ?? 0);
    if (sp.monsterId) openSpawnMonsterModal(tx, ty, sp);
    else openSpawnNpcModal(tx, ty, sp);
  });

  function toggleInGamePreviewMode() {
    isInGamePreviewMode = !isInGamePreviewMode;
    if (isInGamePreviewMode) inGamePreviewVer = Date.now();
    const btn = document.getElementById("btn-ingame-preview");
    if (btn) {
      btn.classList.toggle("active", isInGamePreviewMode);
      btn.style.background = isInGamePreviewMode ? "#285e61" : "#1d4044";
      btn.style.borderColor = isInGamePreviewMode ? "#81e6d9" : "#4fd1c5";
      btn.textContent = isInGamePreviewMode ? "👁️ Sair da Prévia" : "👁️ Prévia In-Game";
    }
    const gridEl = document.getElementById("map-grid-overlay");
    if (gridEl) {
      const chkGrid = document.getElementById("chk-grid");
      gridEl.style.display = isInGamePreviewMode ? "none" : (chkGrid?.checked ? "block" : "none");
    }
    const reticle = document.getElementById("editor-mouse-reticle");
    if (reticle && isInGamePreviewMode) reticle.style.display = "none";

    if (inGamePreviewRafId) {
      cancelAnimationFrame(inGamePreviewRafId);
      inGamePreviewRafId = null;
    }
    renderFullMapCanvas();
    renderMapEventsOverlay();

    if (isInGamePreviewMode) {
      let lastTick = 0;
      const tickPreview = (ts) => {
        if (!isInGamePreviewMode) return;
        if (ts - lastTick >= 60) {
          lastTick = ts;
          try {
            renderMapEventsOverlay();
          } catch (err) {
            isInGamePreviewMode = false;
            inGamePreviewRafId = null;
            return;
          }
        }
        inGamePreviewRafId = requestAnimationFrame(tickPreview);
      };
      inGamePreviewRafId = requestAnimationFrame(tickPreview);
      showToast("👁️ Prévia In-Game ativada! Zoom e arraste liberados para inspeção.", "info");
    } else {
      showToast("🛠️ Camadas técnicas do editor restauradas.", "info");
    }
  }
  document.getElementById("btn-ingame-preview")?.addEventListener("click", toggleInGamePreviewMode);

  function findGatheringSpotAt(px, py) {
    if (!currentMap?.data) return null;
    const fish = (currentMap.data.fishingSpots || []).find((item) => Math.hypot(px - Number(item.px ?? item.x ?? 0), py - Number(item.py ?? item.y ?? 0)) <= 20);
    if (fish) return { type: "fishingspot", data: fish };
    const mine = (currentMap.data.miningNodes || []).find((item) => Math.hypot(px - Number(item.px ?? item.x ?? 0), py - Number(item.py ?? item.y ?? 0)) <= 20);
    if (mine) return { type: "miningnode", data: mine };
    return null;
  }

  function getCanvasPointerCoords(canvas, e) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = rect.width > 0 ? (canvas.width / rect.width) : (1 / (currentZoom || 1));
    const scaleY = rect.height > 0 ? (canvas.height / rect.height) : (1 / (currentZoom || 1));
    const px = Math.max(0, Math.min(canvas.width, (e.clientX - rect.left) * scaleX));
    const py = Math.max(0, Math.min(canvas.height, (e.clientY - rect.top) * scaleY));
    return {
      px: Math.round(px),
      py: Math.round(py),
      tileX: Math.floor(px / 32),
      tileY: Math.floor(py / 32)
    };
  }

  function hitTestCollisionHandle(box, px, py) {
    const bw = box.w !== undefined ? box.w : (box.width || 32);
    const bh = box.h !== undefined ? box.h : (box.height || 32);
    const r = 10;
    const corners = [
      { id: "resize-nw", cx: box.x, cy: box.y },
      { id: "resize-ne", cx: box.x + bw, cy: box.y },
      { id: "resize-sw", cx: box.x, cy: box.y + bh },
      { id: "resize-se", cx: box.x + bw, cy: box.y + bh }
    ];
    for (const c of corners) {
      if (Math.abs(px - c.cx) <= r && Math.abs(py - c.cy) <= r) return c.id;
    }
    return null;
  }

  function deleteCollisionAt(idx) {
    if (!currentMap || !Array.isArray(currentMap.data?.collisions)) return false;
    if (idx < 0 || idx >= currentMap.data.collisions.length) return false;
    pushUndoState();
    currentMap.data.collisions.splice(idx, 1);
    if (selectedCollisionIdx === idx) selectedCollisionIdx = -1;
    else if (selectedCollisionIdx > idx) selectedCollisionIdx--;
    renderFullMapCanvas();
    renderMapEventsOverlay();
    renderMapXRaySidebar();
    saveMapDraft();
    showToast(`🗑️ Bloco de colisão #${idx + 1} removido (Ctrl+Z para desfazer).`, "info");
    return true;
  }

  function findCollisionRectAt(px, py) {
    const list = currentMap?.data?.collisions || [];
    for (let i = list.length - 1; i >= 0; i--) {
      const b = list[i];
      const bw = b.w !== undefined ? b.w : (b.width || 32);
      const bh = b.h !== undefined ? b.h : (b.height || 32);
      if (px >= b.x && px <= b.x + bw && py >= b.y && py <= b.y + bh) return i;
    }
    return -1;
  }

  function setupDrawingTools() {
    document.querySelectorAll(".draw-tool-btn").forEach((btn) => {
      btn.addEventListener("click", () => setDrawTool(btn.dataset.tool));
    });

    document.querySelectorAll(".layer-btn").forEach((btn) => {
      btn.addEventListener("click", () => setLayer(btn.dataset.layer));
    });

    // Proposta de Auto-Colisão: Sensibilidade, IA Visual, Substituir Auto, Substituir Todas, Somar, Descartar
    const applyAutoCollisionProposal = (mode) => {
      if (!currentMap || pendingAutoCollisionRects.length === 0) return;
      pushUndoState();
      if (!Array.isArray(currentMap.data.collisions)) currentMap.data.collisions = [];
      if (mode === "replace_all") {
        currentMap.data.collisions = [...pendingAutoCollisionRects];
      } else if (mode === "replace_auto") {
        currentMap.data.collisions = currentMap.data.collisions.filter((c) => !String(c?.type || "").startsWith("auto_detected"));
        currentMap.data.collisions.push(...pendingAutoCollisionRects);
      } else {
        currentMap.data.collisions.push(...pendingAutoCollisionRects);
      }
      const added = pendingAutoCollisionRects.length;
      pendingAutoCollisionRects = [];
      document.getElementById("auto-collision-proposal-bar")?.classList.add("hidden");
      renderFullMapCanvas();
      renderMapXRaySidebar();
      saveMapDraft();
      showToast(`✅ ${added} retângulos aplicados (${mode === "replace_all" ? "todas substituídas" : mode === "replace_auto" ? "auto-colisões substituídas, manuais preservadas" : "somados às existentes"}).`, "success");
    };

    document.getElementById("btn-approve-replace-auto")?.addEventListener("click", () => applyAutoCollisionProposal("replace_auto"));
    document.getElementById("btn-approve-replace-all")?.addEventListener("click", () => applyAutoCollisionProposal("replace_all"));
    document.getElementById("btn-approve-auto-collision")?.addEventListener("click", () => applyAutoCollisionProposal("add"));

    document.querySelectorAll(".ac-sens-btn").forEach((btn) => {
      btn.addEventListener("click", () => autoDetectCollisions(btn.dataset.acSens || "standard"));
    });

    document.getElementById("btn-ai-auto-collision")?.addEventListener("click", async () => {
      if (!currentMap?.id) return;
      const btn = document.getElementById("btn-ai-auto-collision");
      if (btn) { btn.disabled = true; btn.textContent = "⏳ Analisando com Gemini..."; }
      try {
        const res = await fetch(`/api/admin/maps/${encodeURIComponent(currentMap.id)}/ai-auto-collision`, {
          method: "POST",
          headers: getHeaders()
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          showToast(data.error || "Erro ao analisar mapa com IA Visual", "error");
          return;
        }
        pendingAutoCollisionRects = data.rects || [];
        setEditorMode("collision");
        renderFullMapCanvas();
        const txt = document.getElementById("auto-collision-proposal-text");
        const st = data.stats || {};
        if (txt) txt.textContent = `IA Visual: ${pendingAutoCollisionRects.length} blocos | ${st.freePct ?? "?"}% livre | BFS OK`;
        showToast(`✨ IA Visual concluiu: ${pendingAutoCollisionRects.length} blocos propostos.`, "success");
      } catch (e) {
        showToast("Erro de rede na IA Visual: " + e.message, "error");
      } finally {
        if (btn) { btn.disabled = false; btn.textContent = "✨ Analisar com IA Visual (Gemini)"; }
      }
    });

    document.getElementById("btn-discard-auto-collision")?.addEventListener("click", () => {
      pendingAutoCollisionRects = [];
      document.getElementById("auto-collision-proposal-bar")?.classList.add("hidden");
      renderFullMapCanvas();
      showToast("Proposta de Auto-Colisão descartada.", "info");
    });

    const runAutoPopulateZones = async () => {
      if (!currentMap?.id) return;
      const btn = document.getElementById("btn-ai-populate-zones");
      const regenBtn = document.getElementById("btn-az-regen");
      if (btn) btn.disabled = true;
      if (regenBtn) regenBtn.disabled = true;
      const flags = {
        safeZone: document.getElementById("chk-az-safe")?.checked !== false,
        chestZones: document.getElementById("chk-az-chest")?.checked !== false,
        fishingSpots: document.getElementById("chk-az-fish")?.checked !== false,
        miningNodes: document.getElementById("chk-az-mine")?.checked !== false
      };
      showToast("✨ Analisando mapa (BFS + Gemini Vision)...", "info");
      try {
        const res = await fetch(`/api/admin/maps/${encodeURIComponent(currentMap.id)}/ai-populate-zones`, {
          method: "POST",
          headers: getHeaders(),
          body: JSON.stringify({ flags })
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          showToast(data.error || "Erro ao gerar Auto-Zonas.", "error");
          return;
        }
        pendingAutoZones = {
          safeZones: Array.isArray(data.safeZones) ? data.safeZones : [],
          chestZones: Array.isArray(data.chestZones) ? data.chestZones : [],
          fishingSpots: Array.isArray(data.fishingSpots) ? data.fishingSpots : [],
          miningNodes: Array.isArray(data.miningNodes) ? data.miningNodes : []
        };
        document.getElementById("auto-zones-proposal-bar")?.classList.remove("hidden");
        const txt = document.getElementById("auto-zones-proposal-text");
        if (txt) {
          txt.textContent = `✨ Prévia: ${pendingAutoZones.safeZones.length} Safe · ${pendingAutoZones.chestZones.length} Baús · ${pendingAutoZones.fishingSpots.length} Pesca · ${pendingAutoZones.miningNodes.length} Minério (clique para remover)`;
        }
        renderMapEventsOverlay();
        showToast("✨ Prévia de Auto-Zonas pronta! Clique em qualquer item para removê-lo antes de aprovar.", "success");
      } catch (e) {
        showToast("Erro de rede em Auto-Zonas: " + e.message, "error");
      } finally {
        if (btn) btn.disabled = false;
        if (regenBtn) regenBtn.disabled = false;
      }
    };
    document.getElementById("btn-ai-populate-zones")?.addEventListener("click", runAutoPopulateZones);
    document.getElementById("btn-az-regen")?.addEventListener("click", runAutoPopulateZones);

    const applyPendingAutoZones = (mode) => {
      if (!currentMap?.data || !pendingAutoZones) return;
      pushUndoState();
      const useSafe = document.getElementById("chk-az-safe")?.checked !== false;
      const useChest = document.getElementById("chk-az-chest")?.checked !== false;
      const useFish = document.getElementById("chk-az-fish")?.checked !== false;
      const useMine = document.getElementById("chk-az-mine")?.checked !== false;

      if (mode === "replace") {
        if (useSafe) currentMap.data.safeZones = [...pendingAutoZones.safeZones];
        if (useChest) currentMap.data.chestZones = [...pendingAutoZones.chestZones];
        if (useFish) currentMap.data.fishingSpots = [...pendingAutoZones.fishingSpots];
        if (useMine) currentMap.data.miningNodes = [...pendingAutoZones.miningNodes];
      } else {
        if (useSafe) currentMap.data.safeZones = [...(currentMap.data.safeZones || []), ...pendingAutoZones.safeZones];
        if (useChest) currentMap.data.chestZones = [...(currentMap.data.chestZones || []), ...pendingAutoZones.chestZones];
        if (useFish) currentMap.data.fishingSpots = [...(currentMap.data.fishingSpots || []), ...pendingAutoZones.fishingSpots];
        if (useMine) currentMap.data.miningNodes = [...(currentMap.data.miningNodes || []), ...pendingAutoZones.miningNodes];
      }
      pendingAutoZones = null;
      document.getElementById("auto-zones-proposal-bar")?.classList.add("hidden");
      renderFullMapCanvas();
      renderMapEventsOverlay();
      renderMapXRaySidebar();
      markMapDirty();
      showToast(mode === "replace" ? "✅ Auto-Zonas aplicadas (substituídas)!" : "➕ Auto-Zonas somadas às existentes!", "success");
    };
    document.getElementById("btn-az-replace")?.addEventListener("click", () => applyPendingAutoZones("replace"));
    document.getElementById("btn-az-merge")?.addEventListener("click", () => applyPendingAutoZones("merge"));
    document.getElementById("btn-az-discard")?.addEventListener("click", () => {
      pendingAutoZones = null;
      document.getElementById("auto-zones-proposal-bar")?.classList.add("hidden");
      renderMapEventsOverlay();
      showToast("Prévia de Auto-Zonas descartada.", "info");
    });

    const wireXrayClear = (btnId, arrKey, label) => {
      document.getElementById(btnId)?.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!currentMap?.data) return;
        const arr = Array.isArray(currentMap.data[arrKey]) ? currentMap.data[arrKey] : [];
        if (arr.length === 0) return showToast(`Nenhum item em ${label} para limpar.`, "info");
        pushUndoState();
        currentMap.data[arrKey] = [];
        if (arrKey === "safeZones") selectedSafeZoneIdx = -1;
        if (arrKey === "chestZones") selectedChestZoneIdx = -1;
        if (selectedMapEntity && ((arrKey === "fishingSpots" && selectedMapEntity.type === "fishingspot") || (arrKey === "miningNodes" && selectedMapEntity.type === "miningnode"))) {
          selectedMapEntity = null;
        }
        renderFullMapCanvas();
        renderMapEventsOverlay();
        renderMapXRaySidebar();
        markMapDirty();
        showToast(`🧹 ${label} limpo!`, "warning");
      });
    };
    wireXrayClear("btn-xray-clear-safezones", "safeZones", "Safe Zones");
    wireXrayClear("btn-xray-clear-chestzones", "chestZones", "Zonas de Baús");
    wireXrayClear("btn-xray-clear-fishingspots", "fishingSpots", "Pontos de Pesca");
    wireXrayClear("btn-xray-clear-miningnodes", "miningNodes", "Rochas de Minério");

    const canvas = document.getElementById("map-editor-canvas");
    const reticle = document.getElementById("editor-mouse-reticle");

    // Módulo modular de Carimbo / Retoque de Mapa HD (Clone Patch)
    clonePatchTool = initMapClonePatchTool({
      getCurrentMap: () => currentMap,
      getHeaders,
      showToast,
      customAlert,
      customConfirm,
      renderFullMapCanvas,
      renderMapGrid,
      renderMapEventsOverlay,
      getCanvasPointerCoords,
      setEditorMode,
      getEditorMode: () => editorMode
    });

    // Rastreamento do mouse no canvas (coordenadas precisas independente de zoom/scroll)
    canvas?.parentElement?.addEventListener("mousemove", (e) => {
      if (!currentMap) return;
      if (clonePatchTool?.isActive()) {
        if (reticle) reticle.style.display = "none";
        const { px, py, tileX, tileY } = getCanvasPointerCoords(canvas, e);
        const coordsEl = document.getElementById("status-cursor-coords");
        if (coordsEl) coordsEl.innerText = `Tile X: ${tileX}, Y: ${tileY} (${px}, ${py} px)`;

        if (pendingAutoCollisionRects.length > 0) {
          const prevHover = hoverAutoCollisionIdx;
          hoverAutoCollisionIdx = pendingAutoCollisionRects.findIndex((b) => px >= b.x && px < b.x + b.w && py >= b.y && py < b.y + b.h);
          canvas.style.cursor = hoverAutoCollisionIdx >= 0 ? "pointer" : "";
          if (prevHover !== hoverAutoCollisionIdx) renderFullMapCanvas();
        } else if (hoverAutoCollisionIdx !== -1) {
          hoverAutoCollisionIdx = -1;
          canvas.style.cursor = "";
        }

        if (editorMode === "collision-erase" && collisionEraseDragVisited) {
          const tk = `${tileX},${tileY}`;
          if (!collisionEraseDragVisited.has(tk)) {
            collisionEraseDragVisited.add(tk);
            if (carveCollisionTileAt(tileX, tileY)) {
              renderFullMapCanvas();
            }
          }
          return;
        }
        clonePatchTool.handleMouseMove(e, canvas);
        return;
      }
      const { px, py, tileX, tileY } = getCanvasPointerCoords(canvas, e);

      if (tileX >= 0 && tileX < currentMap.width && tileY >= 0 && tileY < currentMap.height) {
        currentHoverTile = { x: tileX, y: tileY };
        if (reticle) {
          if (editorMode === "collision" || editorMode === "collision-erase" || editorMode === "safezone" || editorMode === "respawnzone" || editorMode === "chestzone") {
            reticle.style.display = "none";
          } else {
            reticle.style.display = "block";
            reticle.style.left = `${tileX * 32}px`;
            reticle.style.top = `${tileY * 32}px`;
            reticle.style.width = "32px";
            reticle.style.height = "32px";
          }
        }

        const coordsEl = document.getElementById("status-cursor-coords");
        if (coordsEl) coordsEl.innerText = `Tile X: ${tileX}, Y: ${tileY} (${px}, ${py} px)`;

        if (pendingAutoCollisionRects.length > 0) {
          const prevHover = hoverAutoCollisionIdx;
          hoverAutoCollisionIdx = pendingAutoCollisionRects.findIndex((b) => px >= b.x && px < b.x + b.w && py >= b.y && py < b.y + b.h);
          canvas.style.cursor = hoverAutoCollisionIdx >= 0 ? "pointer" : "";
          if (prevHover !== hoverAutoCollisionIdx) renderFullMapCanvas();
        } else if (hoverAutoCollisionIdx !== -1) {
          hoverAutoCollisionIdx = -1;
          canvas.style.cursor = "";
        }

        if (editorMode === "collision-erase" && collisionEraseDragVisited) {
          const tk = `${tileX},${tileY}`;
          if (!collisionEraseDragVisited.has(tk)) {
            collisionEraseDragVisited.add(tk);
            if (carveCollisionTileAt(tileX, tileY)) {
              renderFullMapCanvas();
            }
          }
          return;
        }

        // Pintura/remoção contínua tile-a-tile para Safe Zone, Respawn e Baús
        if (window.__tileZonePaintState && currentMap?.data) {
          const st = window.__tileZonePaintState;
          const tk = `${tileX},${tileY}`;
          if (!st.visited.has(tk)) {
            st.visited.add(tk);
            if (typeof window.__applyZoneTileAction === "function") {
              window.__applyZoneTileAction(st.mode, tileX, tileY, st.action);
              renderFullMapCanvas();
              renderMapEventsOverlay();
            }
          }
          return;
        }
        // Arraste ativo de Safe Zone (Criar, Mover ou Redimensionar)
        if (editorMode === "safezone" && safeZoneDragState) {
          const st = safeZoneDragState;
          if (st.mode === "move" && currentMap?.data?.safeZones?.[st.rectIdx]) {
            const sz = currentMap.data.safeZones[st.rectIdx];
            sz.x = Math.max(0, Math.round(st.origRect.x + (px - st.startPx)));
            sz.y = Math.max(0, Math.round(st.origRect.y + (py - st.startPy)));
            renderMapEventsOverlay();
            return;
          }
          if (st.mode === "resize" && currentMap?.data?.safeZones?.[st.rectIdx]) {
            const sz = currentMap.data.safeZones[st.rectIdx];
            sz.width = Math.max(24, Math.round(st.origRect.width + (px - st.startPx)));
            sz.height = Math.max(24, Math.round(st.origRect.height + (py - st.startPy)));
            renderMapEventsOverlay();
            return;
          }
          renderMapEventsOverlay();
          const ovCanvas = document.getElementById("map-events-overlay-canvas");
          if (ovCanvas) {
            const ovCtx = ovCanvas.getContext("2d");
            const x = Math.min(st.startPx, px);
            const y = Math.min(st.startPy, py);
            const w = Math.max(8, Math.abs(px - st.startPx));
            const h = Math.max(8, Math.abs(py - st.startPy));
            ovCtx.save();
            ovCtx.fillStyle = "rgba(56, 178, 172, 0.30)";
            ovCtx.strokeStyle = "#48bb78";
            ovCtx.lineWidth = 2;
            ovCtx.setLineDash([6, 4]);
            ovCtx.fillRect(x, y, w, h);
            ovCtx.strokeRect(x, y, w, h);
            ovCtx.setLineDash([]);
            ovCtx.fillStyle = "#c6f6d5";
            ovCtx.font = "bold 12px Inter, sans-serif";
            ovCtx.fillText(`🛡️ ${w}×${h}px`, x + 4, Math.max(14, y - 4));
            ovCtx.restore();
          }
          return;
        }
        if ((editorMode === "respawnzone" || editorMode === "chestzone") && customZoneDragState) {
          const st = customZoneDragState;
          const isResp = editorMode === "respawnzone";
          const arrKey = isResp ? "respawnZones" : "chestZones";
          const zonesArr = currentMap?.data?.[arrKey];
          if (st.mode === "move" && zonesArr?.[st.rectIdx]) {
            const z = zonesArr[st.rectIdx];
            const dx = Math.round(px - st.startPx);
            const dy = Math.round(py - st.startPy);
            z.x = Math.max(0, Math.round(st.origRect.x + dx));
            z.y = Math.max(0, Math.round(st.origRect.y + dy));
            if (Array.isArray(st.origPoints)) {
              z.points = st.origPoints.map((pt) => ({ x: Math.max(0, Math.round(pt.x + dx)), y: Math.max(0, Math.round(pt.y + dy)) }));
            }
            renderMapEventsOverlay();
            return;
          }
          if (st.mode === "resize" && zonesArr?.[st.rectIdx]) {
            const z = zonesArr[st.rectIdx];
            z.width = Math.max(24, Math.round(st.origRect.width + (px - st.startPx)));
            z.height = Math.max(24, Math.round(st.origRect.height + (py - st.startPy)));
            renderMapEventsOverlay();
            return;
          }
          if (st.mode === "free") {
            const lastPt = st.points[st.points.length - 1];
            if (!lastPt || Math.hypot(px - lastPt.x, py - lastPt.y) >= 8) {
              st.points.push({ x: Math.round(px), y: Math.round(py) });
            }
          }
          renderMapEventsOverlay();
          const ovCanvas = document.getElementById("map-events-overlay-canvas");
          if (ovCanvas) {
            const ovCtx = ovCanvas.getContext("2d");
            ovCtx.save();
            ovCtx.fillStyle = isResp ? "rgba(56, 189, 248, 0.28)" : "rgba(246, 173, 85, 0.28)";
            ovCtx.strokeStyle = isResp ? "#38bdf8" : "#f6ad55";
            ovCtx.lineWidth = 2.5;
            ovCtx.setLineDash([6, 4]);
            if (st.mode === "free" && st.points.length >= 2) {
              ovCtx.beginPath();
              ovCtx.moveTo(st.points[0].x, st.points[0].y);
              for (let i = 1; i < st.points.length; i++) ovCtx.lineTo(st.points[i].x, st.points[i].y);
              ovCtx.closePath();
              ovCtx.fill();
              ovCtx.stroke();
            } else {
              const x = Math.min(st.startPx, px);
              const y = Math.min(st.startPy, py);
              const w = Math.max(8, Math.abs(px - st.startPx));
              const h = Math.max(8, Math.abs(py - st.startPy));
              ovCtx.fillRect(x, y, w, h);
              ovCtx.strokeRect(x, y, w, h);
            }
            ovCtx.restore();
          }
          return;
        }

        if (spawnResizeDragState && currentMap) {
          const st = spawnResizeDragState;
          const newH = Math.max(24, Math.min(260, st.origH + (st.startPy - py)));
          const minS = st.kind === "npc" ? 0.5 : 0.1;
          const maxS = st.kind === "npc" ? 5.0 : 1.5;
          const rawS = st.kind === "npc" ? (newH / 44) : (newH / 256);
          const cleanS = Math.round(Math.max(minS, Math.min(maxS, rawS)) * 100) / 100;
          applyLiveEntityScale(st.sp, cleanS, true);
          return;
        }
        // Arraste ativo de colisão HD (criar, mover ou redimensionar)
        if (entityDragState && currentMap) {
          const dx = px - entityDragState.startPx;
          const dy = py - entityDragState.startPy;
          const nx = Math.max(8, Math.min(canvas.width - 8, Math.round(entityDragState.origX + dx)));
          const ny = Math.max(8, Math.min(canvas.height - 8, Math.round(entityDragState.origY + dy)));
          entityDragState.entity.data.x = nx;
          entityDragState.entity.data.y = ny;
          entityDragState.entity.data.px = nx;
          entityDragState.entity.data.py = ny;
          entityDragState.moved = Math.hypot(dx, dy) > 2;
          renderMapEventsOverlay();
          return;
        }
        if (editorMode === "collision" && collisionDragState) {
          const st = collisionDragState;
          if (st.mode === "create") {
            renderMapEventsOverlay();
            const ovCanvas = document.getElementById("map-events-overlay-canvas");
            if (ovCanvas) {
              const ovCtx = ovCanvas.getContext("2d");
              const x = Math.min(st.startPx, px);
              const y = Math.min(st.startPy, py);
              const w = Math.max(4, Math.abs(px - st.startPx));
              const h = Math.max(4, Math.abs(py - st.startPy));
              ovCtx.save();
              ovCtx.fillStyle = "rgba(229, 62, 62, 0.35)";
              ovCtx.strokeStyle = "#f6e05e";
              ovCtx.lineWidth = 2;
              ovCtx.setLineDash([6, 4]);
              ovCtx.fillRect(x, y, w, h);
              ovCtx.strokeRect(x, y, w, h);
              ovCtx.setLineDash([]);
              ovCtx.fillStyle = "#fff";
              ovCtx.font = "bold 12px Inter, sans-serif";
              ovCtx.fillText(`${w}x${h}px`, x + 4, Math.max(14, y - 4));
              ovCtx.restore();
            }
          } else if (st.mode === "move" && st.rectIdx >= 0) {
            const box = currentMap.data.collisions?.[st.rectIdx];
            if (box) {
              const bw = box.w !== undefined ? box.w : (box.width || 32);
              const bh = box.h !== undefined ? box.h : (box.height || 32);
              box.x = Math.max(0, Math.min(canvas.width - bw, Math.round(st.origRect.x + (px - st.startPx))));
              box.y = Math.max(0, Math.min(canvas.height - bh, Math.round(st.origRect.y + (py - st.startPy))));
              renderFullMapCanvas();
            }
          } else if (st.mode.startsWith("resize-") && st.rectIdx >= 0) {
            const box = currentMap.data.collisions?.[st.rectIdx];
            if (box) {
              const o = st.origRect;
              let nx = o.x, ny = o.y, nw = o.w, nh = o.h;
              const dx = px - st.startPx;
              const dy = py - st.startPy;
              if (st.mode.includes("e")) nw = Math.max(8, o.w + dx);
              if (st.mode.includes("s")) nh = Math.max(8, o.h + dy);
              if (st.mode.includes("w")) {
                const maxShift = o.w - 8;
                const shift = Math.min(maxShift, dx);
                nx = Math.max(0, o.x + shift);
                nw = o.w - (nx - o.x);
              }
              if (st.mode.includes("n")) {
                const maxShift = o.h - 8;
                const shift = Math.min(maxShift, dy);
                ny = Math.max(0, o.y + shift);
                nh = o.h - (ny - o.y);
              }
              box.x = Math.round(nx);
              box.y = Math.round(ny);
              box.w = Math.round(nw);
              box.h = Math.round(nh);
              renderFullMapCanvas();
            }
          }
          return;
        }

        if (isPainting && activeTool === "area-select" && paintStartTile) {
          renderMapEventsOverlay();
          const ovCanvas = document.getElementById("map-events-overlay-canvas");
          if (ovCanvas) {
            const ovCtx = ovCanvas.getContext("2d");
            const minX = Math.min(paintStartTile.x, tileX) * 32;
            const maxX = (Math.max(paintStartTile.x, tileX) + 1) * 32;
            const minY = Math.min(paintStartTile.y, tileY) * 32;
            const maxY = (Math.max(paintStartTile.y, tileY) + 1) * 32;
            ovCtx.save();
            ovCtx.fillStyle = "rgba(99, 179, 237, 0.28)";
            ovCtx.strokeStyle = "#ecc94b";
            ovCtx.lineWidth = 2;
            ovCtx.setLineDash([6, 4]);
            ovCtx.fillRect(minX, minY, maxX - minX, maxY - minY);
            ovCtx.strokeRect(minX, minY, maxX - minX, maxY - minY);
            ovCtx.restore();
          }
        }
      } else {
        if (reticle) reticle.style.display = "none";
      }
    });

    canvas?.parentElement?.addEventListener("mouseleave", () => {
      if (reticle) reticle.style.display = "none";
    });

    // Pressionar botão do mouse (botão esquerdo ou botão direito em modos de pintura de zona)
    canvas?.parentElement?.addEventListener("mousedown", (e) => {
      const isZonePaintMode = editorMode === "huntzone" || editorMode === "safezone" || editorMode === "respawnzone" || editorMode === "chestzone";
      if (!currentMap || (e.button !== 0 && !(e.button === 2 && isZonePaintMode))) return;
      if (clonePatchTool?.isActive()) {
        clonePatchTool.handleMouseDown(e, canvas);
        return;
      }
      const { px, py, tileX, tileY } = getCanvasPointerCoords(canvas, e);

      if (tileX < 0 || tileX >= currentMap.width || tileY < 0 || tileY >= currentMap.height) return;

      if (pendingMoveEntity && e.button === 0 && currentMap) {
        pushUndoState();
        const { type: mvType, data: mvData, colIdx } = pendingMoveEntity;
        if (mvType === "fishingspot" || mvType === "miningnode") {
          mvData.x = px; mvData.y = py; mvData.px = px; mvData.py = py;
        } else if (mvType === "collision" && typeof colIdx === "number" && currentMap.data.collisions?.[colIdx]) {
          currentMap.data.collisions[colIdx].x = tileX * 32;
          currentMap.data.collisions[colIdx].y = tileY * 32;
        } else if (mvType === "chestzone" || mvType === "safezone" || mvType === "huntzone") {
          mvData.tileX = tileX; mvData.tileY = tileY;
          mvData.x = tileX * 32; mvData.y = tileY * 32;
          mvData.id = `${mvType === "chestzone" ? "cz" : (mvType === "safezone" ? "sz" : "hz")}_${tileX}_${tileY}`;
          mvData.name = `${mvType === "chestzone" ? "Baús" : (mvType === "safezone" ? "Safe" : "Caçada")} (${tileX},${tileY})`;
        } else if (mvType === "boss_spawn" && currentMap.data.bossSpawnPoint) {
          currentMap.data.bossSpawnPoint.x = tileX * 32 + 16;
          currentMap.data.bossSpawnPoint.y = tileY * 32 + 16;
          currentMap.data.bossSpawnPoint.tileX = tileX;
          currentMap.data.bossSpawnPoint.tileY = tileY;
        } else if (mvData) {
          mvData.x = tileX; mvData.y = tileY;
          mvData.tileX = tileX; mvData.tileY = tileY;
        }
        pendingMoveEntity = null;
        renderFullMapCanvas();
        renderMapEventsOverlay();
        renderMapXRaySidebar();
        markMapDirty();
        saveMapDraft();
        showToast(`Movido para (${tileX}, ${tileY})!`, "success");
        return;
      }

      if (pendingAutoZones && e.button === 0) {
        const useSafe = document.getElementById("chk-az-safe")?.checked !== false;
        const useChest = document.getElementById("chk-az-chest")?.checked !== false;
        const useFish = document.getElementById("chk-az-fish")?.checked !== false;
        const useMine = document.getElementById("chk-az-mine")?.checked !== false;
        let removedPreview = false;
        if (useFish && Array.isArray(pendingAutoZones.fishingSpots)) {
          const idx = pendingAutoZones.fishingSpots.findIndex((f) => Math.hypot(px - Number(f.px ?? f.x ?? 0), py - Number(f.py ?? f.y ?? 0)) <= 18);
          if (idx >= 0) { pendingAutoZones.fishingSpots.splice(idx, 1); removedPreview = true; }
        }
        if (!removedPreview && useMine && Array.isArray(pendingAutoZones.miningNodes)) {
          const idx = pendingAutoZones.miningNodes.findIndex((m) => Math.hypot(px - Number(m.px ?? m.x ?? 0), py - Number(m.py ?? m.y ?? 0)) <= 18);
          if (idx >= 0) { pendingAutoZones.miningNodes.splice(idx, 1); removedPreview = true; }
        }
        if (!removedPreview && useChest && Array.isArray(pendingAutoZones.chestZones)) {
          const idx = pendingAutoZones.chestZones.findIndex((c) => px >= c.x && px < c.x + (c.width || 32) && py >= c.y && py < c.y + (c.height || 32));
          if (idx >= 0) { pendingAutoZones.chestZones.splice(idx, 1); removedPreview = true; }
        }
        if (!removedPreview && useSafe && Array.isArray(pendingAutoZones.safeZones)) {
          const idx = pendingAutoZones.safeZones.findIndex((s) => px >= s.x && px < s.x + (s.width || 32) && py >= s.y && py < s.y + (s.height || 32));
          if (idx >= 0) { pendingAutoZones.safeZones.splice(idx, 1); removedPreview = true; }
        }
        if (removedPreview) {
          const txt = document.getElementById("auto-zones-proposal-text");
          if (txt) {
            txt.textContent = `✨ Prévia: ${pendingAutoZones.safeZones.length} Safe · ${pendingAutoZones.chestZones.length} Baús · ${pendingAutoZones.fishingSpots.length} Pesca · ${pendingAutoZones.miningNodes.length} Minério (clique para remover)`;
          }
          renderMapEventsOverlay();
          return;
        }
      }

      if (pendingAutoCollisionRects.length > 0 && e.button === 0) {
        const hitPendingIdx = pendingAutoCollisionRects.findIndex((b) => px >= b.x && px < b.x + b.w && py >= b.y && py < b.y + b.h);
        if (hitPendingIdx >= 0) {
          pendingAutoCollisionRects.splice(hitPendingIdx, 1);
          hoverAutoCollisionIdx = -1;
          const totalTiles = Math.max(1, currentMap.width * currentMap.height);
          const blockedTiles = pendingAutoCollisionRects.reduce((acc, b) => acc + Math.round((b.w / 32) * (b.h / 32)), 0);
          const freePct = Math.max(0, 100 - (blockedTiles / totalTiles) * 100).toFixed(1);
          const txt = document.getElementById("auto-collision-proposal-text");
          if (txt) txt.textContent = `Proposta: ${pendingAutoCollisionRects.length} blocos | ${freePct}% livre (clique num bloco amarelo para remover)`;
          renderFullMapCanvas();
          return;
        }
      }

      if (activeTool === "area-select") {
        isPainting = true;
        paintStartTile = { x: tileX, y: tileY };
        document.getElementById("area-select-popup")?.classList.add("hidden");
        return;
      }

      if (editorMode === "huntzone" || editorMode === "safezone" || editorMode === "respawnzone" || editorMode === "chestzone") {
        const zoneCfg = {
          safezone: { arrKey: "safeZones", prefix: "sz", label: "Safe" },
          respawnzone: { arrKey: "respawnZones", prefix: "rz", label: "Respawn" },
          chestzone: { arrKey: "chestZones", prefix: "cz", label: "Baús" }
        };
        const applyTile = (modeKey, tx, ty, forcedAction = null) => {
          if (!currentMap?.data) return null;
          if (modeKey === "huntzone") {
            if (!Array.isArray(currentMap.data.huntSpawnTiles)) currentMap.data.huntSpawnTiles = [];
            const arr = currentMap.data.huntSpawnTiles;
            const hitIdx = arr.findIndex((t) => Number(t.x) === tx && Number(t.y) === ty);
            const doRemove = forcedAction ? (forcedAction === "remove") : (hitIdx >= 0);
            if (doRemove) {
              if (hitIdx >= 0) arr.splice(hitIdx, 1);
              return "remove";
            }
            if (hitIdx < 0) arr.push({ x: tx, y: ty });
            return "add";
          }
          const cfg = zoneCfg[modeKey];
          if (!cfg) return null;
          if (!Array.isArray(currentMap.data[cfg.arrKey])) currentMap.data[cfg.arrKey] = [];
          const arr = currentMap.data[cfg.arrKey];
          const cx = tx * 32 + 16;
          const cy = ty * 32 + 16;
          const hitIdx = arr.findIndex((z) => {
            if (!z) return false;
            if (z.shape === "tile" && Number(z.tileX) === tx && Number(z.tileY) === ty) return true;
            return cx >= Number(z.x || 0) && cx <= Number(z.x || 0) + Number(z.width || 0)
              && cy >= Number(z.y || 0) && cy <= Number(z.y || 0) + Number(z.height || 0);
          });
          const doRemove = forcedAction ? (forcedAction === "remove") : (hitIdx >= 0);
          if (doRemove) {
            if (hitIdx >= 0) arr.splice(hitIdx, 1);
            return "remove";
          }
          if (hitIdx < 0) {
            arr.push({
              id: `${cfg.prefix}_${tx}_${ty}`,
              name: `${cfg.label} (${tx},${ty})`,
              shape: "tile",
              tileX: tx,
              tileY: ty,
              x: tx * 32,
              y: ty * 32,
              width: 32,
              height: 32
            });
          }
          return "add";
        };
        window.__applyZoneTileAction = applyTile;
        pushUndoState();
        const forcedAction = e.button === 2 ? "remove" : "add";
        const act = applyTile(editorMode, tileX, tileY, forcedAction);
        window.__tileZonePaintState = { mode: editorMode, action: act, visited: new Set([`${tileX},${tileY}`]) };
        renderFullMapCanvas();
        renderMapEventsOverlay();
        renderMapXRaySidebar();
        markMapDirty();
        return;
      }

      if (editorMode === "fishingspot" || editorMode === "miningnode") {
        const isFish = editorMode === "fishingspot";
        const arrKey = isFish ? "fishingSpots" : "miningNodes";
        if (!Array.isArray(currentMap.data[arrKey])) currentMap.data[arrKey] = [];
        const arr = currentMap.data[arrKey];
        const hitIdx = arr.findIndex((item) => Math.hypot(px - Number(item.px ?? item.x ?? 0), py - Number(item.py ?? item.y ?? 0)) <= 20);
        if (hitIdx >= 0) {
          const item = arr[hitIdx];
          const spotType = isFish ? "fishingspot" : "miningnode";
          selectedMapEntity = { type: spotType, data: item };
          pushUndoState();
          entityDragState = {
            entity: selectedMapEntity,
            startPx: px,
            startPy: py,
            origX: Number(item.px ?? item.x ?? 0),
            origY: Number(item.py ?? item.y ?? 0),
            moved: false
          };
          renderMapEventsOverlay();
          showToast(isFish ? "🎣 Ponto de Pesca selecionado! Arraste para mover, Ctrl+X para recortar ou Delete para apagar." : "⛏️ Rocha selecionada! Arraste para mover, Ctrl+X para recortar ou Delete para apagar.", "info");
        } else {
          pushUndoState();
          const idx = arr.length + 1;
          const entry = isFish
            ? { id: `fish_${Date.now()}_${idx}`, x: Math.round(px), y: Math.round(py), px: Math.round(px), py: Math.round(py), direction: "down" }
            : { id: `mine_${Date.now()}_${idx}`, x: Math.round(px), y: Math.round(py), px: Math.round(px), py: Math.round(py) };
          arr.push(entry);
          selectedMapEntity = { type: isFish ? "fishingspot" : "miningnode", data: entry };
          showToast(isFish ? `🎣 Ponto de Pesca #${idx} adicionado!` : `⛏️ Rocha de Mineração #${idx} adicionada!`, "success");
          renderMapEventsOverlay();
          saveMapDraft();
        }
        return;
      }

      if (editorMode === "collision-erase") {
        pushUndoState();
        collisionEraseDragVisited = new Set([`${tileX},${tileY}`]);
        if (carveCollisionTileAt(tileX, tileY)) {
          renderFullMapCanvas();
        } else {
          showToast("Nenhum bloco de colisão neste tile.", "warning");
        }
        return;
      }

      if (editorMode === "collision") {
        if (!Array.isArray(currentMap.data.collisions)) currentMap.data.collisions = [];
        // 1. Verifica handles de redimensionamento do retângulo selecionado
        if (selectedCollisionIdx >= 0 && currentMap.data.collisions[selectedCollisionIdx]) {
          const box = currentMap.data.collisions[selectedCollisionIdx];
          const handle = hitTestCollisionHandle(box, px, py);
          if (handle) {
            pushUndoState();
            const bw = box.w !== undefined ? box.w : (box.width || 32);
            const bh = box.h !== undefined ? box.h : (box.height || 32);
            collisionDragState = { mode: handle, rectIdx: selectedCollisionIdx, startPx: px, startPy: py, origRect: { x: box.x, y: box.y, w: bw, h: bh } };
            return;
          }
        }
        // 2. Verifica clique dentro de um retângulo existente para selecionar/mover
        const hitIdx = findCollisionRectAt(px, py);
        if (hitIdx >= 0) {
          selectedCollisionIdx = hitIdx;
          const box = currentMap.data.collisions[hitIdx];
          const bw = box.w !== undefined ? box.w : (box.width || 32);
          const bh = box.h !== undefined ? box.h : (box.height || 32);
          pushUndoState();
          collisionDragState = { mode: "move", rectIdx: hitIdx, startPx: px, startPy: py, origRect: { x: box.x, y: box.y, w: bw, h: bh } };
          renderFullMapCanvas();
          renderMapXRaySidebar();
          return;
        }
        // 3. Arrastar no vazio para criar um novo retângulo de colisão HD
        selectedCollisionIdx = -1;
        collisionDragState = { mode: "create", rectIdx: -1, startPx: px, startPy: py };
        renderFullMapCanvas();
        return;
      } else if (editorMode === "events") {
        if (spawnResizeHandleRect && Math.hypot(px - spawnResizeHandleRect.x, py - spawnResizeHandleRect.y) <= 12) {
          pushUndoState();
          spawnResizeDragState = {
            sp: spawnResizeHandleRect.sp,
            kind: spawnResizeHandleRect.kind,
            origH: spawnResizeHandleRect.origH,
            startPy: py
          };
          return;
        }
        // 1. Procura se clicou em um evento existente
        const existingEvent = currentMap.data.events?.find((ev) => {
          const ew = ev.width || 1;
          const eh = ev.height || 1;
          return tileX >= ev.x && tileX < ev.x + ew && tileY >= ev.y && tileY < ev.y + eh;
        });

        // 2. Procura se clicou em um spawn existente (monstro ou NPC) ou ponto de pesca/mineração
        const existingSpawn = currentMap.data.spawns?.find((sp) => sp.x === tileX && sp.y === tileY);
        const existingSpot = findGatheringSpotAt(px, py);

        if (existingEvent) {
          selectedMapEntity = { type: "event", data: existingEvent };
          renderMapEventsOverlay();
          openEventEditorModal(existingEvent);
        } else if (existingSpawn) {
          if (existingSpawn.monsterId) {
            selectedMapEntity = { type: "monster", data: existingSpawn };
            renderMapEventsOverlay();
            openEntityResizeBar(existingSpawn);
          } else {
            selectedMapEntity = { type: "npc", data: existingSpawn };
            renderMapEventsOverlay();
            openEntityResizeBar(existingSpawn);
          }
        } else if (existingSpot) {
          selectedMapEntity = existingSpot;
          pushUndoState();
          entityDragState = {
            entity: existingSpot,
            startPx: px,
            startPy: py,
            origX: Number(existingSpot.data.px ?? existingSpot.data.x ?? 0),
            origY: Number(existingSpot.data.py ?? existingSpot.data.y ?? 0),
            moved: false
          };
          renderMapEventsOverlay();
          showToast(existingSpot.type === "fishingspot" ? "🎣 Ponto de Pesca selecionado! Arraste para mover, Ctrl+X para recortar ou Delete para apagar." : "⛏️ Rocha selecionada! Arraste para mover, Ctrl+X para recortar ou Delete para apagar.", "info");
        } else {
          // Clicou no vazio: desseleciona e abre o seletor com as 3 opções
          selectedMapEntity = null;
          closeEntityResizeBar();
          renderMapEventsOverlay();
          openEntityPickerAt(tileX, tileY);
        }
      } else if (editorMode === "spawn") {
        // Modo Ponto de Início / Respawn
        setMapPlayerSpawn(tileX, tileY);
      } else if (editorMode === "bossspawn") {
        if (!currentMap?.data) return;
        pushUndoState();
        currentMap.data.bossSpawnPoint = {
          x: tileX * 32 + 16,
          y: tileY * 32 + 16,
          tileX,
          tileY
        };
        renderFullMapCanvas();
        renderMapEventsOverlay();
        markMapDirty();
        showToast(`👹 Spawn do Boss da Instância definido em (${tileX}, ${tileY})!`, "success");
      }
    });

    // Clique com botão direito no Canvas: Menu de Contexto Ágil (suprimido em modos de pintura de zona)
    canvas?.parentElement?.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      if (pendingMoveEntity) {
        pendingMoveEntity = null;
        showToast("Movimentação cancelada.", "info");
        return;
      }
      if (!currentMap) return;
      if (editorMode === "huntzone" || editorMode === "safezone" || editorMode === "respawnzone" || editorMode === "chestzone") return;
      const { px, py, tileX, tileY } = getCanvasPointerCoords(canvas, e);
      if (tileX < 0 || tileX >= currentMap.width || tileY < 0 || tileY >= currentMap.height) return;

      if (editorMode === "fishingspot" || editorMode === "miningnode") {
        const hitSpot = findGatheringSpotAt(px, py);
        if (hitSpot) {
          pushUndoState();
          if (hitSpot.type === "fishingspot") {
            currentMap.data.fishingSpots = (currentMap.data.fishingSpots || []).filter((f) => f !== hitSpot.data && f.id !== hitSpot.data.id);
          } else {
            currentMap.data.miningNodes = (currentMap.data.miningNodes || []).filter((m) => m !== hitSpot.data && m.id !== hitSpot.data.id);
          }
          if (selectedMapEntity?.data === hitSpot.data) selectedMapEntity = null;
          renderMapEventsOverlay();
          saveMapDraft();
          showToast("🗑️ Ponto removido!", "info");
        }
        return;
      }

      if (pendingMoveEntity && e.button === 0 && currentMap) {
        pushUndoState();
        const { type: mvType, data: mvData, colIdx } = pendingMoveEntity;
        if (mvType === "fishingspot" || mvType === "miningnode") {
          mvData.x = px; mvData.y = py; mvData.px = px; mvData.py = py;
        } else if (mvType === "collision" && typeof colIdx === "number" && currentMap.data.collisions?.[colIdx]) {
          currentMap.data.collisions[colIdx].x = tileX * 32;
          currentMap.data.collisions[colIdx].y = tileY * 32;
        } else if (mvType === "chestzone" || mvType === "safezone" || mvType === "huntzone") {
          mvData.tileX = tileX; mvData.tileY = tileY;
          mvData.x = tileX * 32; mvData.y = tileY * 32;
          mvData.id = `${mvType === "chestzone" ? "cz" : (mvType === "safezone" ? "sz" : "hz")}_${tileX}_${tileY}`;
          mvData.name = `${mvType === "chestzone" ? "Baús" : (mvType === "safezone" ? "Safe" : "Caçada")} (${tileX},${tileY})`;
        } else if (mvType === "boss_spawn" && currentMap.data.bossSpawnPoint) {
          currentMap.data.bossSpawnPoint.x = tileX * 32 + 16;
          currentMap.data.bossSpawnPoint.y = tileY * 32 + 16;
          currentMap.data.bossSpawnPoint.tileX = tileX;
          currentMap.data.bossSpawnPoint.tileY = tileY;
        } else if (mvData) {
          mvData.x = tileX; mvData.y = tileY;
          mvData.tileX = tileX; mvData.tileY = tileY;
        }
        pendingMoveEntity = null;
        renderFullMapCanvas();
        renderMapEventsOverlay();
        renderMapXRaySidebar();
        markMapDirty();
        saveMapDraft();
        showToast(`Movido para (${tileX}, ${tileY})!`, "success");
        return;
      }

      if (pendingAutoZones && e.button === 0) {
        const useSafe = document.getElementById("chk-az-safe")?.checked !== false;
        const useChest = document.getElementById("chk-az-chest")?.checked !== false;
        const useFish = document.getElementById("chk-az-fish")?.checked !== false;
        const useMine = document.getElementById("chk-az-mine")?.checked !== false;
        let removedPreview = false;
        if (useFish && Array.isArray(pendingAutoZones.fishingSpots)) {
          const idx = pendingAutoZones.fishingSpots.findIndex((f) => Math.hypot(px - Number(f.px ?? f.x ?? 0), py - Number(f.py ?? f.y ?? 0)) <= 18);
          if (idx >= 0) { pendingAutoZones.fishingSpots.splice(idx, 1); removedPreview = true; }
        }
        if (!removedPreview && useMine && Array.isArray(pendingAutoZones.miningNodes)) {
          const idx = pendingAutoZones.miningNodes.findIndex((m) => Math.hypot(px - Number(m.px ?? m.x ?? 0), py - Number(m.py ?? m.y ?? 0)) <= 18);
          if (idx >= 0) { pendingAutoZones.miningNodes.splice(idx, 1); removedPreview = true; }
        }
        if (!removedPreview && useChest && Array.isArray(pendingAutoZones.chestZones)) {
          const idx = pendingAutoZones.chestZones.findIndex((c) => px >= c.x && px < c.x + (c.width || 32) && py >= c.y && py < c.y + (c.height || 32));
          if (idx >= 0) { pendingAutoZones.chestZones.splice(idx, 1); removedPreview = true; }
        }
        if (!removedPreview && useSafe && Array.isArray(pendingAutoZones.safeZones)) {
          const idx = pendingAutoZones.safeZones.findIndex((s) => px >= s.x && px < s.x + (s.width || 32) && py >= s.y && py < s.y + (s.height || 32));
          if (idx >= 0) { pendingAutoZones.safeZones.splice(idx, 1); removedPreview = true; }
        }
        if (removedPreview) {
          const txt = document.getElementById("auto-zones-proposal-text");
          if (txt) {
            txt.textContent = `✨ Prévia: ${pendingAutoZones.safeZones.length} Safe · ${pendingAutoZones.chestZones.length} Baús · ${pendingAutoZones.fishingSpots.length} Pesca · ${pendingAutoZones.miningNodes.length} Minério (clique para remover)`;
          }
          renderMapEventsOverlay();
          return;
        }
      }

      if (pendingAutoCollisionRects.length > 0 && e.button === 0) {
        const hitPendingIdx = pendingAutoCollisionRects.findIndex((b) => px >= b.x && px < b.x + b.w && py >= b.y && py < b.y + b.h);
        if (hitPendingIdx >= 0) {
          pendingAutoCollisionRects.splice(hitPendingIdx, 1);
          hoverAutoCollisionIdx = -1;
          const totalTiles = Math.max(1, currentMap.width * currentMap.height);
          const blockedTiles = pendingAutoCollisionRects.reduce((acc, b) => acc + Math.round((b.w / 32) * (b.h / 32)), 0);
          const freePct = Math.max(0, 100 - (blockedTiles / totalTiles) * 100).toFixed(1);
          const txt = document.getElementById("auto-collision-proposal-text");
          if (txt) txt.textContent = `Proposta: ${pendingAutoCollisionRects.length} blocos | ${freePct}% livre (clique num bloco amarelo para remover)`;
          renderFullMapCanvas();
          return;
        }
      }

      const existingEvent = currentMap.data.events?.find((ev) => {
        const ew = ev.width || 1;
        const eh = ev.height || 1;
        return tileX >= ev.x && tileX < ev.x + ew && tileY >= ev.y && tileY < ev.y + eh;
      });
      const existingSpawn = currentMap.data.spawns?.find((sp) => sp.x === tileX && sp.y === tileY);
      const existingSpot = findGatheringSpotAt(px, py);
      const existingChestZone = (currentMap.data.chestZones || []).find((z) => {
        const tx = z.tileX ?? Math.floor((z.x || 0) / 32);
        const ty = z.tileY ?? Math.floor((z.y || 0) / 32);
        return tx === tileX && ty === tileY;
      });
      const existingSafeZone = (currentMap.data.safeZones || []).find((z) => {
        const tx = z.tileX ?? Math.floor((z.x || 0) / 32);
        const ty = z.tileY ?? Math.floor((z.y || 0) / 32);
        return tx === tileX && ty === tileY;
      });
      const existingHuntTile = (currentMap.data.huntSpawnTiles || []).find((z) => {
        const tx = z.tileX ?? Math.floor((z.x || 0) / 32);
        const ty = z.tileY ?? Math.floor((z.y || 0) / 32);
        return tx === tileX && ty === tileY;
      });
      const bsp = currentMap.data.bossSpawnPoint;
      const existingBossSpawn = bsp && ((bsp.tileX ?? bsp.x) === tileX && (bsp.tileY ?? bsp.y) === tileY) ? bsp : null;
      const hitColIdx = findCollisionRectAt(px, py);

      const startMove = (entityObj) => {
        pendingMoveEntity = entityObj;
        showToast("Clique no tile de destino para mover (botão direito cancela).", "info");
      };

      const menuItems = [];
      if (hitColIdx >= 0) {
        menuItems.push(
          { icon: "✋", label: `Mover Colisão #${hitColIdx + 1}`, action: () => startMove({ type: "collision", colIdx: hitColIdx, data: currentMap.data.collisions[hitColIdx] }) },
          { icon: "🗑️", label: `Remover Bloco de Colisão #${hitColIdx + 1}`, action: () => deleteCollisionAt(hitColIdx) },
          { separator: true }
        );
      }

      if (existingEvent) {
        selectedMapEntity = { type: "event", data: existingEvent };
        renderMapEventsOverlay();
        menuItems.push(
          { icon: "✏️", label: `Editar Evento: ${existingEvent.name}`, action: () => openEventEditorModal(existingEvent) },
          { icon: "✋", label: "Mover Evento (clique destino)", action: () => startMove({ type: "event", data: existingEvent }) },
          { icon: "📋", label: "Copiar Evento (Ctrl+C)", action: () => { selectedMapEntity = { type: "event", data: existingEvent }; copySelectedMapEntity(); } },
          { icon: "✂️", label: "Recortar Evento (Ctrl+X)", action: () => { selectedMapEntity = { type: "event", data: existingEvent }; cutSelectedMapEntity(); } },
          { icon: "📑", label: "Clonar Evento", action: () => cloneEvent(existingEvent) },
          { icon: "🗑️", label: "Excluir Evento (Delete)", action: () => { selectedMapEntity = { type: "event", data: existingEvent }; deleteSelectedMapEntity(); } },
          { separator: true }
        );
      }
      if (existingSpawn) {
        const isMon = !!existingSpawn.monsterId;
        const spType = isMon ? "monster" : "npc";
        selectedMapEntity = { type: spType, data: existingSpawn };
        renderMapEventsOverlay();
        menuItems.push(
          {
            icon: isMon ? "🐾" : "👤",
            label: `Editar ${isMon ? "Monstro" : "NPC"}: ${existingSpawn.name || existingSpawn.monsterId || existingSpawn.npcId}`,
            action: () => isMon ? openSpawnMonsterModal(tileX, tileY, existingSpawn) : openSpawnNpcModal(tileX, tileY, existingSpawn)
          },
          { icon: "✋", label: `Mover ${isMon ? "Monstro" : "NPC"} (clique destino)`, action: () => startMove({ type: spType, data: existingSpawn }) },
          { icon: "📋", label: "Copiar (Ctrl+C)", action: () => { selectedMapEntity = { type: spType, data: existingSpawn }; copySelectedMapEntity(); } },
          { icon: "✂️", label: "Recortar (Ctrl+X)", action: () => { selectedMapEntity = { type: spType, data: existingSpawn }; cutSelectedMapEntity(); } },
          { icon: "🗑️", label: "Excluir (Delete)", action: () => { selectedMapEntity = { type: spType, data: existingSpawn }; deleteSelectedMapEntity(); } },
          { separator: true }
        );
      }
      if (existingSpot) {
        selectedMapEntity = existingSpot;
        renderMapEventsOverlay();
        const isFishSpot = existingSpot.type === "fishingspot";
        menuItems.push(
          { icon: "✋", label: `Mover ${isFishSpot ? "Ponto de Pesca" : "Rocha"} (clique destino)`, action: () => startMove(existingSpot) },
          { icon: "📋", label: `Copiar ${isFishSpot ? "Ponto de Pesca" : "Rocha"} (Ctrl+C)`, action: () => { selectedMapEntity = existingSpot; copySelectedMapEntity(); } },
          { icon: "✂️", label: `Recortar ${isFishSpot ? "Ponto de Pesca" : "Rocha"} (Ctrl+X)`, action: () => { selectedMapEntity = existingSpot; cutSelectedMapEntity(); } },
          { icon: "🗑️", label: `Excluir ${isFishSpot ? "Ponto de Pesca" : "Rocha"} (Delete)`, action: () => { selectedMapEntity = existingSpot; deleteSelectedMapEntity(); } },
          { separator: true }
        );
      }
      if (existingChestZone) {
        const czEntity = { type: "chestzone", data: existingChestZone };
        menuItems.push(
          { icon: "✋", label: "Mover Spawn de Baú (clique destino)", action: () => startMove(czEntity) },
          { icon: "✂️", label: "Recortar Spawn de Baú (Ctrl+X)", action: () => { selectedMapEntity = czEntity; cutSelectedMapEntity(); } },
          { icon: "🗑️", label: "Excluir Spawn de Baú", action: () => { selectedMapEntity = czEntity; deleteSelectedMapEntity(); } },
          { separator: true }
        );
      }
      if (existingSafeZone) {
        const szEntity = { type: "safezone", data: existingSafeZone };
        menuItems.push(
          { icon: "✋", label: "Mover Safe Zone (clique destino)", action: () => startMove(szEntity) },
          { icon: "✂️", label: "Recortar Safe Zone (Ctrl+X)", action: () => { selectedMapEntity = szEntity; cutSelectedMapEntity(); } },
          { icon: "🗑️", label: "Excluir Safe Zone", action: () => { selectedMapEntity = szEntity; deleteSelectedMapEntity(); } },
          { separator: true }
        );
      }
      if (existingHuntTile) {
        const hzEntity = { type: "huntzone", data: existingHuntTile };
        menuItems.push(
          { icon: "✋", label: "Mover Tile Área Caçada (clique destino)", action: () => startMove(hzEntity) },
          { icon: "✂️", label: "Recortar Tile Área Caçada (Ctrl+X)", action: () => { selectedMapEntity = hzEntity; cutSelectedMapEntity(); } },
          { icon: "🗑️", label: "Excluir Tile Área Caçada", action: () => { selectedMapEntity = hzEntity; deleteSelectedMapEntity(); } },
          { separator: true }
        );
      }
      if (existingBossSpawn) {
        const bsEntity = { type: "boss_spawn", data: existingBossSpawn };
        menuItems.push(
          { icon: "✋", label: "Mover Spawn Boss Instância (clique destino)", action: () => startMove(bsEntity) },
          { icon: "🗑️", label: "Excluir Spawn Boss Instância", action: () => { selectedMapEntity = bsEntity; deleteSelectedMapEntity(); } },
          { separator: true }
        );
      }

      if (!existingEvent && !existingSpawn && !existingSpot && !existingChestZone && !existingSafeZone) {
        menuItems.push(
          {
            icon: "🐾",
            label: `Adicionar Inimigo / Animal (${tileX}, ${tileY})`,
            action: () => openSpawnMonsterModal(tileX, tileY)
          },
          {
            icon: "👤",
            label: `Adicionar NPC (${tileX}, ${tileY})`,
            action: () => openSpawnNpcModal(tileX, tileY)
          },
          {
            icon: "⚡",
            label: `Criar Evento RPG Maker (${tileX}, ${tileY})`,
            action: () => createNewEventAt(tileX, tileY)
          },
          { separator: true }
        );
      }

      if (clipboardMapEntity) {
        menuItems.push({
          icon: "📋",
          label: `Colar '${clipboardMapEntity.data.name || clipboardMapEntity.data.monsterId || clipboardMapEntity.type}' Aqui (Ctrl+V)`,
          action: () => pasteClipboardMapEntity({ x: tileX, y: tileY })
        });
        menuItems.push({ separator: true });
      }

      menuItems.push(
        {
          icon: "🚫",
          label: "Adicionar Bloco de Colisão HD Aqui (32x32)",
          action: () => {
            pushUndoState();
            if (!Array.isArray(currentMap.data.collisions)) currentMap.data.collisions = [];
            currentMap.data.collisions.push({ x: tileX * 32, y: tileY * 32, w: 32, h: 32, type: "manual_hd_rect" });
            renderFullMapCanvas();
            renderMapXRaySidebar();
            showToast(`Colisão HD adicionada em (${tileX * 32}, ${tileY * 32}).`, "info");
          }
        },
        {
          icon: "🚩",
          label: `Definir Spawn Inicial Aqui (${tileX}, ${tileY})`,
          action: () => setMapPlayerSpawn(tileX, tileY)
        }
      );

      showAdminContextMenu(e.clientX, e.clientY, menuItems);
    });

    let selectedMapArea = null;

    window.addEventListener("mouseup", (e) => {
      if (clonePatchTool?.isActive() && currentMap) {
        if (clonePatchTool.handleMouseUp(e, canvas)) return;
      }
      if (collisionEraseDragVisited) {
        collisionEraseDragVisited = null;
        renderFullMapCanvas();
        renderMapXRaySidebar();
        saveMapDraft();
        return;
      }
      if (window.__tileZonePaintState) {
        window.__tileZonePaintState = null;
        renderMapXRaySidebar();
        markMapDirty();
        return;
      }
      if (editorMode === "safezone" && safeZoneDragState && currentMap) {
        const st = safeZoneDragState;
        safeZoneDragState = null;
        if (st.mode === "move" || st.mode === "resize") {
          renderFullMapCanvas();
          renderMapEventsOverlay();
          renderMapXRaySidebar();
          saveMapDraft();
          showToast(st.mode === "move" ? "🛡️ Safe Zone movida!" : "🛡️ Safe Zone redimensionada!", "success");
          return;
        }
        const { px, py } = getCanvasPointerCoords(canvas, e);
        const x = Math.min(st.startPx, px);
        const y = Math.min(st.startPy, py);
        const width = Math.abs(px - st.startPx);
        const height = Math.abs(py - st.startPy);
        if (width >= 16 && height >= 16) {
          pushUndoState();
          if (!Array.isArray(currentMap.data.safeZones)) currentMap.data.safeZones = [];
          const szIdx = currentMap.data.safeZones.length + 1;
          currentMap.data.safeZones.push({
            id: `sz_${Date.now()}_${szIdx}`,
            name: `Zona Segura #${szIdx}`,
            x: Math.round(x),
            y: Math.round(y),
            width: Math.round(width),
            height: Math.round(height)
          });
          selectedSafeZoneIdx = currentMap.data.safeZones.length - 1;
          renderFullMapCanvas();
          renderMapEventsOverlay();
          renderMapXRaySidebar();
          saveMapDraft();
          showToast(`🛡️ Safe Zone #${szIdx} criada (${Math.round(width)}×${Math.round(height)}px)!`, "success");
        } else {
          renderMapEventsOverlay();
        }
        return;
      }
      if ((editorMode === "respawnzone" || editorMode === "chestzone") && customZoneDragState && currentMap) {
        const st = customZoneDragState;
        customZoneDragState = null;
        const isResp = editorMode === "respawnzone";
        const arrKey = isResp ? "respawnZones" : "chestZones";
        if (!Array.isArray(currentMap.data[arrKey])) currentMap.data[arrKey] = [];
        const zonesArr = currentMap.data[arrKey];
        const prefix = isResp ? "rz" : "cz";
        const labelBase = isResp ? "Zona Respawn" : "Zona Baús";

        if (st.mode === "move" || st.mode === "resize") {
          renderFullMapCanvas();
          renderMapEventsOverlay();
          renderMapXRaySidebar();
          saveMapDraft();
          showToast(isResp ? "🔄 Zona de Respawn atualizada!" : "🧰 Zona de Baús atualizada!", "success");
          return;
        }
        if (st.mode === "free") {
          const pts = st.points || [];
          if (pts.length >= 3) {
            const xs = pts.map((p) => p.x);
            const ys = pts.map((p) => p.y);
            const minX = Math.min(...xs);
            const minY = Math.min(...ys);
            const maxX = Math.max(...xs);
            const maxY = Math.max(...ys);
            if ((maxX - minX) >= 16 && (maxY - minY) >= 16) {
              pushUndoState();
              const idx = zonesArr.length + 1;
              zonesArr.push({
                id: `${prefix}_${Date.now()}_${idx}`,
                name: `${labelBase} #${idx}`,
                shape: "poly",
                points: pts,
                x: Math.round(minX),
                y: Math.round(minY),
                width: Math.round(maxX - minX),
                height: Math.round(maxY - minY)
              });
              if (isResp) selectedRespawnZoneIdx = zonesArr.length - 1; else selectedChestZoneIdx = zonesArr.length - 1;
              renderFullMapCanvas();
              renderMapEventsOverlay();
              renderMapXRaySidebar();
              saveMapDraft();
              showToast(`${isResp ? "🔄" : "🧰"} ${labelBase} #${idx} criada (traço livre)!`, "success");
              return;
            }
          }
          renderMapEventsOverlay();
          return;
        }
        const { px, py } = getCanvasPointerCoords(canvas, e);
        const x = Math.min(st.startPx, px);
        const y = Math.min(st.startPy, py);
        const width = Math.abs(px - st.startPx);
        const height = Math.abs(py - st.startPy);
        if (width >= 16 && height >= 16) {
          pushUndoState();
          const idx = zonesArr.length + 1;
          zonesArr.push({
            id: `${prefix}_${Date.now()}_${idx}`,
            name: `${labelBase} #${idx}`,
            shape: "rect",
            x: Math.round(x),
            y: Math.round(y),
            width: Math.round(width),
            height: Math.round(height)
          });
          if (isResp) selectedRespawnZoneIdx = zonesArr.length - 1; else selectedChestZoneIdx = zonesArr.length - 1;
          renderFullMapCanvas();
          renderMapEventsOverlay();
          renderMapXRaySidebar();
          saveMapDraft();
          showToast(`${isResp ? "🔄" : "🧰"} ${labelBase} #${idx} criada (${Math.round(width)}×${Math.round(height)}px)!`, "success");
        } else {
          renderMapEventsOverlay();
        }
        return;
      }
      if (spawnResizeDragState && currentMap) {
        spawnResizeDragState = null;
        markMapDirty();
        saveSelectedEntityScale(true);
        return;
      }
      if (entityDragState && currentMap) {
        const wasMoved = entityDragState.moved;
        entityDragState = null;
        if (wasMoved) {
          renderMapEventsOverlay();
          saveMapDraft();
        }
        return;
      }
      if (editorMode === "collision" && collisionDragState && currentMap) {
        const st = collisionDragState;
        collisionDragState = null;
        if (st.mode === "create") {
          const { px, py } = getCanvasPointerCoords(canvas, e);
          const x = Math.min(st.startPx, px);
          const y = Math.min(st.startPy, py);
          const w = Math.abs(px - st.startPx);
          const h = Math.abs(py - st.startPy);
          if (w >= 8 && h >= 8) {
            pushUndoState();
            if (!Array.isArray(currentMap.data.collisions)) currentMap.data.collisions = [];
            currentMap.data.collisions.push({ x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h), type: "manual_hd_rect" });
            selectedCollisionIdx = currentMap.data.collisions.length - 1;
            renderFullMapCanvas();
            renderMapEventsOverlay();
            renderMapXRaySidebar();
            saveMapDraft();
          } else {
            renderMapEventsOverlay();
          }
        } else {
          renderFullMapCanvas();
          renderMapXRaySidebar();
          saveMapDraft();
        }
        return;
      }
      if (!isPainting || !currentMap) return;
      isPainting = false;

      if (activeTool === "area-select" && paintStartTile) {
        const { tileX: endXRaw, tileY: endYRaw } = getCanvasPointerCoords(canvas, e);
        const endX = Math.max(0, Math.min(currentMap.width - 1, endXRaw));
        const endY = Math.max(0, Math.min(currentMap.height - 1, endYRaw));
        const minX = Math.min(paintStartTile.x, endX);
        const maxX = Math.max(paintStartTile.x, endX);
        const minY = Math.min(paintStartTile.y, endY);
        const maxY = Math.max(paintStartTile.y, endY);
        const wTiles = maxX - minX + 1;
        const hTiles = maxY - minY + 1;
        selectedMapArea = { x: minX, y: minY, w: wTiles, h: hTiles };

        const popup = document.getElementById("area-select-popup");
        if (popup) {
          popup.classList.remove("hidden");
          const info = document.getElementById("area-select-info");
          if (info) info.textContent = `Área: (${minX}, ${minY}) até (${maxX}, ${maxY}) • ${wTiles}x${hTiles} tiles (${wTiles * 32}x${hTiles * 32} px)`;
          const vp = document.getElementById("canvas-container-viewport");
          const vpRect = vp ? vp.getBoundingClientRect() : { left: 0, top: 0 };
          popup.style.left = `${Math.min(window.innerWidth - 270, Math.max(10, e.clientX - vpRect.left + 15))}px`;
          popup.style.top = `${Math.min(window.innerHeight - 200, Math.max(10, e.clientY - vpRect.top + 15))}px`;
        }
      }
      paintStartTile = null;
    });

    // Ações do Menu Flutuante de Seleção de Área (Multi-Tile -> Retângulos HD)
    async function saveMapWithCollisionLive() {
      if (!currentMap) return;
      try {
        const res = await fetch(`/api/admin/maps/${currentMap.id}`, {
          method: "PUT",
          headers: getHeaders(),
          body: JSON.stringify({
            name: currentMap.name,
            ambient_theme: currentMap.ambient_theme,
            map_scale: currentMap.map_scale,
            mapData: currentMap.data,
            publish: true
          })
        });
        const data = await res.json();
        if (!data.ok) {
          showToast("Erro ao sincronizar colisão: " + data.error, "error");
        }
      } catch (err) {
        showToast("Falha na rede ao salvar colisão: " + err.message, "error");
      }
    }

    document.getElementById("btn-area-apply-collision")?.addEventListener("click", async () => {
      if (!currentMap || !selectedMapArea) return;
      pushUndoState();
      if (!Array.isArray(currentMap.data.collisions)) currentMap.data.collisions = [];
      currentMap.data.collisions.push({
        x: selectedMapArea.x * 32,
        y: selectedMapArea.y * 32,
        w: selectedMapArea.w * 32,
        h: selectedMapArea.h * 32,
        type: "manual_hd_rect"
      });
      renderFullMapCanvas();
      renderMapXRaySidebar();
      document.getElementById("area-select-popup")?.classList.add("hidden");
      await saveMapWithCollisionLive();
      showToast(`🚫 Colisão HD aplicada e ativa no jogo (${selectedMapArea.w * 32}x${selectedMapArea.h * 32} px)!`, "success");
    });

    document.getElementById("btn-area-remove-collision")?.addEventListener("click", async () => {
      if (!currentMap || !selectedMapArea) return;
      pushUndoState();
      const ax1 = selectedMapArea.x * 32, ay1 = selectedMapArea.y * 32;
      const ax2 = ax1 + selectedMapArea.w * 32, ay2 = ay1 + selectedMapArea.h * 32;
      if (Array.isArray(currentMap.data.collisions)) {
        currentMap.data.collisions = currentMap.data.collisions.filter((b) => {
          const bw = b.w !== undefined ? b.w : (b.width || 32);
          const bh = b.h !== undefined ? b.h : (b.height || 32);
          const overlaps = !(b.x + bw <= ax1 || b.x >= ax2 || b.y + bh <= ay1 || b.y >= ay2);
          return !overlaps;
        });
      }
      selectedCollisionIdx = -1;
      renderFullMapCanvas();
      renderMapXRaySidebar();
      document.getElementById("area-select-popup")?.classList.add("hidden");
      await saveMapWithCollisionLive();
      showToast(`🧹 Colisões na área removidas e sincronizadas no jogo!`, "info");
    });

    document.getElementById("btn-area-bind-event")?.addEventListener("click", () => {
      if (!currentMap || !selectedMapArea) return;
      document.getElementById("area-select-popup")?.classList.add("hidden");
      createNewEventAt(selectedMapArea.x, selectedMapArea.y, selectedMapArea.w, selectedMapArea.h);
    });

    document.getElementById("btn-close-area-popup")?.addEventListener("click", () => {
      document.getElementById("area-select-popup")?.classList.add("hidden");
      renderMapEventsOverlay();
    });

    // Duplo clique no canvas (abre editor da entidade ou seletor de criação)
    canvas?.parentElement?.addEventListener("dblclick", (e) => {
      if (!currentMap) return;
      const rect = canvas.getBoundingClientRect();
      const tileX = Math.floor((e.clientX - rect.left) / currentZoom / 32);
      const tileY = Math.floor((e.clientY - rect.top) / currentZoom / 32);
      if (tileX >= 0 && tileX < currentMap.width && tileY >= 0 && tileY < currentMap.height) {
        const existingEvent = currentMap.data.events?.find((ev) => {
          const ew = ev.width || 1;
          const eh = ev.height || 1;
          return tileX >= ev.x && tileX < ev.x + ew && tileY >= ev.y && tileY < ev.y + eh;
        });
        const existingSpawn = currentMap.data.spawns?.find((sp) => sp.x === tileX && sp.y === tileY);
        if (existingEvent) {
          selectedMapEntity = { type: "event", data: existingEvent };
          renderMapEventsOverlay();
          openEventEditorModal(existingEvent);
        } else if (existingSpawn) {
          if (existingSpawn.monsterId) {
            selectedMapEntity = { type: "monster", data: existingSpawn };
            renderMapEventsOverlay();
            openSpawnMonsterModal(tileX, tileY, existingSpawn);
          } else {
            selectedMapEntity = { type: "npc", data: existingSpawn };
            renderMapEventsOverlay();
            openSpawnNpcModal(tileX, tileY, existingSpawn);
          }
        } else {
          openEntityPickerAt(tileX, tileY);
        }
      }
    });
  }

  function setDrawTool(tool) {
    activeTool = tool;
    document.querySelectorAll(".draw-tool-btn").forEach((btn) => {
      if (btn.dataset.tool === tool) btn.classList.add("active");
      else btn.classList.remove("active");
    });
  }

  function setLayer(layer) {
    activeLayer = layer;
    document.querySelectorAll(".layer-btn").forEach((btn) => {
      if (btn.dataset.layer === layer) btn.classList.add("active");
      else btn.classList.remove("active");
    });
    const layerNames = { ground: "1: Chão", decor: "2: Decor", over: "3: Cobertura", collision: "🚫 Colisão" };
    const statusLayer = document.getElementById("status-active-layer");
    if (statusLayer) statusLayer.innerText = `Camada: ${layerNames[layer] || layer}`;
    renderFullMapCanvas();
  }

  function autoDetectCollisions(sensitivity = "standard") {
    if (!currentMap) {
      customAlert("Nenhum mapa selecionado!");
      return;
    }
    const sens = ["light", "standard", "strict"].includes(sensitivity) ? sensitivity : "standard";
    document.querySelectorAll(".ac-sens-btn").forEach((b) => {
      const act = b.dataset.acSens === sens;
      b.classList.toggle("active", act);
      b.style.borderColor = act ? "#ecc94b" : "";
      b.style.color = act ? "#ecc94b" : "";
    });

    const w = currentMap.width;
    const h = currentMap.height;
    const wPx = w * 32;
    const hPx = h * 32;

    // Lê pixels da imagem HD original (sem sobreposição de colisões já pintadas)
    const offCanvas = document.createElement("canvas");
    offCanvas.width = wPx;
    offCanvas.height = hPx;
    const offCtx = offCanvas.getContext("2d");
    if (currentMap._bgImgObj && currentMap._bgImgObj.complete && currentMap._bgImgObj.naturalWidth > 0) {
      offCtx.drawImage(currentMap._bgImgObj, 0, 0, wPx, hPx);
    } else {
      const mainCanvas = document.getElementById("map-editor-canvas");
      if (!mainCanvas) return;
      offCtx.drawImage(mainCanvas, 0, 0, wPx, hPx);
    }

    let imgData;
    try {
      imgData = offCtx.getImageData(0, 0, wPx, hPx);
    } catch (err) {
      customAlert("Não foi possível ler pixels da imagem HD: " + err.message);
      return;
    }
    const result = detectSmartCollisionsFromRgba({
      data: imgData.data,
      widthPx: wPx,
      heightPx: hPx,
      tileSize: 32,
      mapData: currentMap.data || {},
      fallbackSpawn: { x: Number(currentMap.spawn_x ?? 5), y: Number(currentMap.spawn_y ?? 7) },
      sensitivity: sens
    });
    const proposed = result.rects;
    const stats = result.stats;

    pendingAutoCollisionRects = proposed;
    setEditorMode("collision");
    renderFullMapCanvas();

    const bar = document.getElementById("auto-collision-proposal-bar");
    const txt = document.getElementById("auto-collision-proposal-text");
    if (proposed.length === 0) {
      if (bar) bar.classList.add("hidden");
      showToast(`Auto-Colisão: nenhum obstáculo grande detectado (${stats.freePct}% livre, ${stats.entitiesChecked} spawns conectados via BFS).`, "info");
    } else {
      const msg = `${proposed.length} blocos criados | ${stats.freePct}% do mapa livre | ${stats.entitiesChecked} spawns/NPCs conectados via BFS${stats.carvedPaths > 0 ? ` (${stats.carvedPaths} corredor(es) abertos)` : ""}.`;
      if (txt) txt.textContent = `Proposta: ${msg}`;
      if (bar) bar.classList.remove("hidden");
      showToast(`✨ Auto-Colisão: ${msg} Clique em Aprovar ou Descartar.`, "info");
    }
  }

  function snapshotMapEditorState() {
    if (!currentMap || !currentMap.data) return null;
    const snap = {
      collisions: Array.isArray(currentMap.data.collisions) ? currentMap.data.collisions : [],
      safeZones: Array.isArray(currentMap.data.safeZones) ? currentMap.data.safeZones : [],
      respawnZones: Array.isArray(currentMap.data.respawnZones) ? currentMap.data.respawnZones : [],
      chestZones: Array.isArray(currentMap.data.chestZones) ? currentMap.data.chestZones : [],
      huntSpawnTiles: Array.isArray(currentMap.data.huntSpawnTiles) ? currentMap.data.huntSpawnTiles : [],
      fishingSpots: Array.isArray(currentMap.data.fishingSpots) ? currentMap.data.fishingSpots : [],
      miningNodes: Array.isArray(currentMap.data.miningNodes) ? currentMap.data.miningNodes : [],
      spawns: Array.isArray(currentMap.data.spawns) ? currentMap.data.spawns : [],
      events: Array.isArray(currentMap.data.events) ? currentMap.data.events : []
    };
    return JSON.parse(JSON.stringify(snap));
  }

  function applyMapEditorSnapshot(snap) {
    if (!currentMap || !currentMap.data || !snap) return;
    currentMap.data.collisions = Array.isArray(snap.collisions) ? snap.collisions : [];
    currentMap.data.safeZones = Array.isArray(snap.safeZones) ? snap.safeZones : [];
    currentMap.data.respawnZones = Array.isArray(snap.respawnZones) ? snap.respawnZones : [];
    currentMap.data.chestZones = Array.isArray(snap.chestZones) ? snap.chestZones : [];
    currentMap.data.huntSpawnTiles = Array.isArray(snap.huntSpawnTiles) ? snap.huntSpawnTiles : [];
    currentMap.data.fishingSpots = Array.isArray(snap.fishingSpots) ? snap.fishingSpots : [];
    currentMap.data.miningNodes = Array.isArray(snap.miningNodes) ? snap.miningNodes : [];
    currentMap.data.spawns = Array.isArray(snap.spawns) ? snap.spawns : [];
    currentMap.data.events = Array.isArray(snap.events) ? snap.events : [];
    selectedCollisionIdx = -1;
    selectedSafeZoneIdx = -1;
    selectedRespawnZoneIdx = -1;
    selectedChestZoneIdx = -1;
    renderFullMapCanvas();
    renderMapEventsOverlay();
    renderMapXRaySidebar();
    updateMapStatusBar();
  }

  function pushUndoState() {
    const snap = snapshotMapEditorState();
    if (!snap) return;
    undoStack.push(snap);
    if (undoStack.length > 30) undoStack.shift();
    redoStack.length = 0;
  }

  function triggerUndo() {
    if (clonePatchTool?.isActive()) {
      clonePatchTool.undo();
      return;
    }
    if (undoStack.length === 0 || !currentMap) return;
    const cur = snapshotMapEditorState();
    if (cur) redoStack.push(cur);
    applyMapEditorSnapshot(undoStack.pop());
  }

  function triggerRedo() {
    if (clonePatchTool?.isActive()) {
      clonePatchTool.redo();
      return;
    }
    if (redoStack.length === 0 || !currentMap) return;
    const cur = snapshotMapEditorState();
    if (cur) undoStack.push(cur);
    applyMapEditorSnapshot(redoStack.pop());
  }

  function renderFullMapCanvas() {
    const canvas = document.getElementById("map-editor-canvas");
    if (!canvas || !currentMap) return;
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;

    const w = currentMap.width;
    const h = currentMap.height;

    ctx.fillStyle = "#161b22";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // 0. Fundo Completo de Alta Definição (Parallax Ground)
    let bgUrl = currentMap.bgImage || currentMap.data?.bgImage || currentMap.backgroundImage || currentMap.data?.backgroundImage;
    if (currentMap.id === "vizima" && (!bgUrl || bgUrl === "vizima_full_map")) bgUrl = "/assets/maps/vizima_full.png";
    if (currentMap.id === "kaer_morhen" && !bgUrl) bgUrl = "/assets/maps/kaerm.jpeg";
    if (currentMap.id === "pomarbranco" && (!bgUrl || bgUrl.includes("pomar_branco_full"))) bgUrl = "/assets/maps/pomarbranco.png";
    if (currentMap.id === "ilhatarrafa" && (!bgUrl || bgUrl.includes("ilha_tarrafa_full"))) bgUrl = "/assets/maps/ilhatarrafa.png";
    if (currentMap.id === "encruzilhadadopomar" && !bgUrl) bgUrl = "/assets/maps/encruzilhadadopomar.png";
    if (bgUrl && !bgUrl.startsWith("/") && !bgUrl.startsWith("data:") && !bgUrl.startsWith("http")) {
      bgUrl = "/assets/maps/" + bgUrl;
    }

    if (bgUrl) {
      if (!currentMap._bgImgObj || currentMap._bgImgObj._sourceUrl !== bgUrl) {
        currentMap._bgImgObj = new Image();
        currentMap._bgImgObj._sourceUrl = bgUrl;
        currentMap._bgImgObj.onload = () => {
          renderFullMapCanvas();
        };
        currentMap._bgImgObj.onerror = () => {
          console.warn("[MapViewer] Não foi possível carregar a imagem de fundo:", bgUrl);
        };
        currentMap._bgImgObj.src = bgUrl;
      }
      const patchedCanvas = clonePatchTool?.getWorkingCanvas(currentMap.id);
      if (patchedCanvas) {
        ctx.drawImage(patchedCanvas, 0, 0, w * 32, h * 32);
      } else if (currentMap._bgImgObj.complete && currentMap._bgImgObj.naturalWidth > 0) {
        ctx.drawImage(currentMap._bgImgObj, 0, 0, w * 32, h * 32);
      }
    }

    // 4. Colisões HD (ocultas temporariamente na Prévia In-Game ou quando 'Ocultar Colisões/Grade' está ativo)
    if (isInGamePreviewMode || clonePatchTool?.shouldHideOverlays()) return;
    const hdRects = currentMap.data?.collisions || [];
    if (hdRects.length > 0) {
      for (let i = 0; i < hdRects.length; i++) {
        const box = hdRects[i];
        const bw = box.w !== undefined ? box.w : (box.width || 32);
        const bh = box.h !== undefined ? box.h : (box.height || 32);
        const isSel = i === selectedCollisionIdx;
        ctx.fillStyle = isSel ? "rgba(246, 224, 94, 0.32)" : "rgba(230, 80, 80, 0.32)";
        ctx.strokeStyle = isSel ? "#f6e05e" : "#fc8181";
        ctx.lineWidth = isSel ? 2.5 : 1.5;
        ctx.fillRect(box.x, box.y, bw, bh);
        ctx.strokeRect(box.x + 0.5, box.y + 0.5, Math.max(1, bw - 1), Math.max(1, bh - 1));
        if (isSel) {
          ctx.fillStyle = "#f6e05e";
          ctx.strokeStyle = "#1a202c";
          ctx.lineWidth = 1;
          const hs = 8;
          const corners = [
            [box.x, box.y],
            [box.x + bw, box.y],
            [box.x, box.y + bh],
            [box.x + bw, box.y + bh]
          ];
          for (const [cx, cy] of corners) {
            ctx.fillRect(cx - hs / 2, cy - hs / 2, hs, hs);
            ctx.strokeRect(cx - hs / 2, cy - hs / 2, hs, hs);
          }
        }
      }
    }
    if (pendingAutoCollisionRects.length > 0) {
      ctx.save();
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      pendingAutoCollisionRects.forEach((box, idx) => {
        const isHover = idx === hoverAutoCollisionIdx;
        ctx.fillStyle = isHover ? "rgba(229, 62, 62, 0.45)" : "rgba(236, 201, 75, 0.28)";
        ctx.strokeStyle = isHover ? "#fc8181" : "#ecc94b";
        ctx.fillRect(box.x, box.y, box.w, box.h);
        ctx.strokeRect(box.x + 0.5, box.y + 0.5, box.w - 1, box.h - 1);
      });
      ctx.restore();
    }
    const safeZones = Array.isArray(currentMap.data?.safeZones) ? currentMap.data.safeZones : [];
    if (safeZones.length > 0 && !clonePatchTool?.shouldHideOverlays()) {
      ctx.save();
      safeZones.forEach((sz, idx) => {
        const isSel = idx === selectedSafeZoneIdx;
        ctx.fillStyle = isSel ? "rgba(72, 187, 120, 0.34)" : "rgba(56, 178, 172, 0.24)";
        ctx.strokeStyle = isSel ? "#f6e05e" : "#48bb78";
        ctx.lineWidth = isSel ? 2.5 : 2;
        ctx.setLineDash(isSel ? [] : [6, 3]);
        ctx.fillRect(sz.x, sz.y, sz.width, sz.height);
        ctx.strokeRect(sz.x + 0.5, sz.y + 0.5, sz.width - 1, sz.height - 1);
        ctx.setLineDash([]);
        ctx.fillStyle = "rgba(12, 32, 28, 0.85)";
        ctx.fillRect(sz.x + 4, sz.y + 4, Math.min(sz.width - 8, 118), 18);
        ctx.fillStyle = "#c6f6d5";
        ctx.font = "bold 10px Inter, sans-serif";
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(`🛡️ ${sz.name || "Safe Zone"}`, sz.x + 8, sz.y + 13);
      });
      ctx.restore();
    }
    const drawCustomZones = (zones, selIdx, fillRgba, selFillRgba, strokeCol, icon, fallbackName) => {
      if (!Array.isArray(zones) || zones.length === 0 || clonePatchTool?.shouldHideOverlays()) return;
      ctx.save();
      zones.forEach((z, idx) => {
        const isSel = idx === selIdx;
        ctx.fillStyle = isSel ? selFillRgba : fillRgba;
        ctx.strokeStyle = isSel ? "#f6e05e" : strokeCol;
        ctx.lineWidth = isSel ? 2.5 : 2;
        ctx.setLineDash(isSel ? [] : [6, 3]);
        if (z.shape === "poly" && Array.isArray(z.points) && z.points.length >= 3) {
          ctx.beginPath();
          ctx.moveTo(z.points[0].x, z.points[0].y);
          for (let i = 1; i < z.points.length; i++) ctx.lineTo(z.points[i].x, z.points[i].y);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else {
          ctx.fillRect(z.x, z.y, z.width, z.height);
          ctx.strokeRect(z.x + 0.5, z.y + 0.5, z.width - 1, z.height - 1);
        }
        ctx.setLineDash([]);
        ctx.fillStyle = "rgba(12, 18, 28, 0.85)";
        ctx.fillRect(z.x + 4, z.y + 4, Math.min(Math.max(40, z.width - 8), 128), 18);
        ctx.fillStyle = "#f7fafc";
        ctx.font = "bold 10px Inter, sans-serif";
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(`${icon} ${z.name || fallbackName}`, z.x + 8, z.y + 13);
      });
      ctx.restore();
    };
    drawCustomZones(currentMap.data?.respawnZones, selectedRespawnZoneIdx, "rgba(56, 189, 248, 0.22)", "rgba(56, 189, 248, 0.34)", "#38bdf8", "🔄", "Respawn");
    drawCustomZones(currentMap.data?.chestZones, selectedChestZoneIdx, "rgba(246, 173, 85, 0.22)", "rgba(246, 173, 85, 0.34)", "#f6ad55", "🧰", "Baús");
    if (Array.isArray(currentMap.data?.huntSpawnTiles) && currentMap.data.huntSpawnTiles.length > 0 && !window.ingamePreviewActive) {
      ctx.save();
      ctx.fillStyle = "rgba(159, 122, 234, 0.24)";
      ctx.strokeStyle = "#ecc94b";
      ctx.lineWidth = 1;
      for (const ht of currentMap.data.huntSpawnTiles) {
        const hx = Number(ht.x || 0) * 32;
        const hy = Number(ht.y || 0) * 32;
        ctx.fillRect(hx, hy, 32, 32);
        ctx.strokeRect(hx + 0.5, hy + 0.5, 31, 31);
      }
      ctx.restore();
    }
    const legacyCol = currentMap.data?.layers?.collision || [];
    if (legacyCol.length > 0) {
      ctx.fillStyle = "rgba(230, 80, 80, 0.45)";
      ctx.strokeStyle = "#e53e3e";
      ctx.lineWidth = 1;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          if (legacyCol[y * w + x] === 1) {
            ctx.fillRect(x * 32, y * 32, 32, 32);
            ctx.strokeRect(x * 32 + 0.5, y * 32 + 0.5, 31, 31);
          }
        }
      }
    }
  }

  function renderMapGrid() {
    const canvas = document.getElementById("map-grid-canvas");
    if (!canvas || !currentMap) return;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (!showGrid || clonePatchTool?.shouldHideOverlays()) return;

    ctx.strokeStyle = "rgba(255, 255, 255, 0.12)";
    ctx.lineWidth = 1;
    const wPx = currentMap.width * 32;
    const hPx = currentMap.height * 32;

    for (let x = 0; x <= wPx; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, hPx);
      ctx.stroke();
    }
    for (let y = 0; y <= hPx; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(wPx, y + 0.5);
      ctx.stroke();
    }
  }

  function renderMapEventsOverlay() {
    const canvas = document.getElementById("map-events-overlay-canvas");
    if (!canvas || !currentMap) return;
    if (isInGamePreviewMode) {
      const ctxP = canvas.getContext("2d");
      ctxP.clearRect(0, 0, canvas.width, canvas.height);
      drawInGamePreviewEntities(ctxP, performance.now());
      return;
    }
    if (clonePatchTool?.shouldHideOverlays()) {
      canvas.getContext("2d").clearRect(0, 0, canvas.width, canvas.height);
      return;
    }
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // 1. Renderiza o Ponto de Início / Respawn do Jogador (🚩 Spawn Point Oficial)
    let spawnTileX = null;
    let spawnTileY = null;
    if (currentMap.data?.playerSpawn) {
      spawnTileX = currentMap.data.playerSpawn.tileX !== undefined ? currentMap.data.playerSpawn.tileX : Math.floor(currentMap.data.playerSpawn.x / 32);
      spawnTileY = currentMap.data.playerSpawn.tileY !== undefined ? currentMap.data.playerSpawn.tileY : Math.floor(currentMap.data.playerSpawn.y / 32);
    } else if (currentMap.spawn_x && currentMap.spawn_y) {
      spawnTileX = Math.floor(currentMap.spawn_x / 32);
      spawnTileY = Math.floor(currentMap.spawn_y / 32);
    }

    if (spawnTileX !== null && spawnTileY !== null && spawnTileX >= 0 && spawnTileY >= 0 && spawnTileX < currentMap.width && spawnTileY < currentMap.height) {
      const spPx = spawnTileX * 32;
      const spPy = spawnTileY * 32;

      ctx.save();
      // Base tática circular dourada com pulso
      ctx.fillStyle = editorMode === "spawn" ? "rgba(236, 201, 75, 0.45)" : "rgba(236, 201, 75, 0.25)";
      ctx.strokeStyle = "#ecc94b";
      ctx.lineWidth = editorMode === "spawn" ? 2.5 : 1.5;
      ctx.beginPath();
      ctx.ellipse(spPx + 16, spPy + 22, 14, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Mastro da Bandeira
      ctx.strokeStyle = "#d69e2e";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(spPx + 16, spPy + 22);
      ctx.lineTo(spPx + 16, spPy - 4);
      ctx.stroke();

      // Tecido da Bandeira (Vermelho Bruxo)
      ctx.fillStyle = "#e53e3e";
      ctx.beginPath();
      ctx.moveTo(spPx + 16, spPy - 4);
      ctx.lineTo(spPx + 30, spPy + 2);
      ctx.lineTo(spPx + 16, spPy + 8);
      ctx.closePath();
      ctx.fill();

      // Placa superior estilizada com coordenadas
      ctx.fillStyle = "rgba(12, 9, 6, 0.92)";
      ctx.strokeStyle = "#ecc94b";
      ctx.lineWidth = 1;
      const labelW = 100;
      const labelH = 18;
      const lx = spPx + 16 - labelW / 2;
      const ly = spPy - 26;
      ctx.fillRect(lx, ly, labelW, labelH);
      ctx.strokeRect(lx, ly, labelW, labelH);

      ctx.fillStyle = "#f6e05e";
      ctx.font = "bold 9px 'Cinzel', serif, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`🚩 SPAWN (${spawnTileX}, ${spawnTileY})`, spPx + 16, ly + labelH / 2);
      ctx.restore();
    }

    if (currentMap.data?.bossSpawnPoint) {
      const bp = currentMap.data.bossSpawnPoint;
      const bTx = bp.tileX !== undefined ? bp.tileX : Math.floor(Number(bp.x || 0) / 32);
      const bTy = bp.tileY !== undefined ? bp.tileY : Math.floor(Number(bp.y || 0) / 32);
      const bPx = bTx * 32;
      const bPy = bTy * 32;
      ctx.save();
      ctx.fillStyle = "rgba(159, 122, 234, 0.35)";
      ctx.strokeStyle = "#d6bcfa";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(bPx + 16, bPy + 16, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "rgba(18, 10, 28, 0.92)";
      ctx.fillRect(bPx + 16 - 58, bPy - 24, 116, 18);
      ctx.strokeRect(bPx + 16 - 58, bPy - 24, 116, 18);
      ctx.fillStyle = "#e9d8fd";
      ctx.font = "bold 9px 'Cinzel', serif, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`👹 BOSS (${bTx}, ${bTy})`, bPx + 16, bPy - 15);
      ctx.restore();
    }

    // 2. Renderiza os Monstros e Animais / Fauna (Spawns)
    const spawns = currentMap.data.spawns || [];
    spawns.forEach((sp) => {
      const px = sp.x * 32;
      const py = sp.y * 32;

      if (sp.monsterId) {
        const monTemplate = (monstersCache || []).find(m => m.id === sp.monsterId || m.code === sp.monsterId);
        const monLvl = monTemplate?.level || 1;

        // Se tiver raio > 0, desenha círculo tracejado do raio de perambulação
        if (sp.radius && sp.radius > 0) {
          const radiusPx = (sp.radius > 10 ? sp.radius : sp.radius * 32);
          ctx.save();
          ctx.strokeStyle = "rgba(229, 62, 62, 0.4)";
          ctx.lineWidth = 1;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.arc(px + 16, py + 16, radiusPx, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // Caixa de Monstro (vermelho escuro com borda carmesim ou dourada se selecionado)
        const isSel = selectedMapEntity && selectedMapEntity.data === sp;
        ctx.fillStyle = isSel ? "rgba(180, 40, 40, 0.85)" : "rgba(120, 20, 20, 0.65)";
        ctx.strokeStyle = isSel ? "#ffd700" : "#e53e3e";
        ctx.lineWidth = isSel ? 2.5 : 1.5;
        ctx.fillRect(px, py, 32, 32);
        ctx.strokeRect(px + 1, py + 1, 30, 30);

        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 9px 'JetBrains Mono', monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(sp.count > 1 ? `🐺x${sp.count}` : "🐺", px + 16, py + 12);

        ctx.font = "bold 7px sans-serif";
        ctx.fillStyle = "#feb2b2";
        ctx.fillText(`Nv.${monLvl}`, px + 16, py + 23);

        // Desenha área circular discreta se o monstro tiver Perambulação > 0 tiles
        const roamTiles = Number(sp.roamRadius ?? (sp.moveMode === "roam" ? sp.radius : 0)) || 0;
        if (sp.moveMode === "roam" && roamTiles > 0) {
          ctx.save();
          ctx.beginPath();
          ctx.arc(px + 16, py + 16, roamTiles * 32, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(246, 173, 85, 0.10)";
          ctx.fill();
          ctx.strokeStyle = "rgba(246, 173, 85, 0.55)";
          ctx.lineWidth = 1.5;
          ctx.setLineDash([5, 4]);
          ctx.stroke();
          ctx.restore();
        }
      } else if (sp.type === "npc" || sp.npcId) {
        // Caixa de NPC (verde esmeralda)
        const isSel = selectedMapEntity && selectedMapEntity.data === sp;
        ctx.fillStyle = isSel ? "rgba(39, 103, 73, 0.85)" : "rgba(30, 70, 50, 0.65)";
        ctx.strokeStyle = isSel ? "#ffd700" : "#48bb78";
        ctx.lineWidth = isSel ? 2.5 : 1.5;
        ctx.fillRect(px, py, 32, 32);
        ctx.strokeRect(px + 1, py + 1, 30, 30);

        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 9px 'JetBrains Mono', monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("👤", px + 16, py + 12);

        ctx.font = "bold 7px sans-serif";
        ctx.fillStyle = "#9ae6b4";
        const shortName = (sp.name || sp.npcId || "NPC").slice(0, 6);
        ctx.fillText(shortName, px + 16, py + 23);
      }
    });

    // 3. Renderiza os Eventos do Mapa (EV)
    const events = currentMap.data.events || [];
    events.forEach((ev) => {
      const px = ev.x * 32;
      const py = ev.y * 32;
      const ew = (ev.width || 1) * 32;
      const eh = (ev.height || 1) * 32;
      const isSel = selectedMapEntity && selectedMapEntity.data === ev;

      // Caixa de Evento clássica do RPG Maker (azul/dourada)
      ctx.fillStyle = isSel ? "rgba(66, 153, 225, 0.85)" : (editorMode === "events" ? "rgba(43, 92, 143, 0.7)" : "rgba(43, 92, 143, 0.3)");
      ctx.strokeStyle = isSel ? "#ffd700" : "#61afef";
      ctx.lineWidth = isSel ? 2.5 : 2;
      ctx.fillRect(px, py, ew, eh);
      ctx.strokeRect(px + 1, py + 1, ew - 2, eh - 2);

      // Ícone EV
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 10px 'JetBrains Mono', monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const isArea = (ev.width && ev.width > 1) || (ev.height && ev.height > 1);
      ctx.fillText(isArea ? `EV (${ev.width}x${ev.height})` : "EV", px + ew / 2, py + eh / 2);
    });

    // 3.5. Renderiza Pontos de Pesca (fishingSpots) e Rochas de Mineração (miningNodes)
    (currentMap.data.fishingSpots || []).forEach((fs) => {
      const fx = Number(fs.px ?? fs.x ?? 0);
      const fy = Number(fs.py ?? fs.y ?? 0);
      ctx.save();
      ctx.fillStyle = "rgba(49, 130, 206, 0.35)";
      ctx.strokeStyle = "#4fd1c5";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(fx, fy, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.font = "13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("🎣", fx, fy);
      ctx.restore();
    });
    (currentMap.data.miningNodes || []).forEach((mn) => {
      const mx = Number(mn.px ?? mn.x ?? 0);
      const my = Number(mn.py ?? mn.y ?? 0);
      ctx.save();
      ctx.fillStyle = "rgba(113, 128, 150, 0.45)";
      ctx.strokeStyle = "#ed8936";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(mx, my, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.font = "13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("⛏️", mx, my);
      ctx.restore();
    });

    // 3.6. Prévia interativa de Auto-Zonas (IA)
    if (pendingAutoZones) {
      const useSafe = document.getElementById("chk-az-safe")?.checked !== false;
      const useChest = document.getElementById("chk-az-chest")?.checked !== false;
      const useFish = document.getElementById("chk-az-fish")?.checked !== false;
      const useMine = document.getElementById("chk-az-mine")?.checked !== false;
      ctx.save();
      if (useSafe) {
        for (const s of pendingAutoZones.safeZones || []) {
          ctx.fillStyle = "rgba(72, 187, 120, 0.42)";
          ctx.strokeStyle = "#48bb78";
          ctx.lineWidth = 1.5;
          ctx.fillRect(s.x, s.y, s.width || 32, s.height || 32);
          ctx.strokeRect(s.x + 0.5, s.y + 0.5, (s.width || 32) - 1, (s.height || 32) - 1);
        }
      }
      if (useChest) {
        for (const c of pendingAutoZones.chestZones || []) {
          ctx.fillStyle = "rgba(246, 173, 85, 0.48)";
          ctx.strokeStyle = "#ed8936";
          ctx.lineWidth = 2;
          ctx.fillRect(c.x, c.y, c.width || 32, c.height || 32);
          ctx.strokeRect(c.x + 0.5, c.y + 0.5, (c.width || 32) - 1, (c.height || 32) - 1);
          ctx.font = "12px sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("🧰", c.x + 16, c.y + 16);
        }
      }
      if (useFish) {
        for (const f of pendingAutoZones.fishingSpots || []) {
          const fx = Number(f.px ?? f.x ?? 0);
          const fy = Number(f.py ?? f.y ?? 0);
          ctx.fillStyle = "rgba(56, 178, 172, 0.55)";
          ctx.strokeStyle = "#81e6d9";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(fx, fy, 15, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.font = "13px sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("🎣", fx, fy);
        }
      }
      if (useMine) {
        for (const m of pendingAutoZones.miningNodes || []) {
          const mx = Number(m.px ?? m.x ?? 0);
          const my = Number(m.py ?? m.y ?? 0);
          ctx.fillStyle = "rgba(237, 137, 54, 0.55)";
          ctx.strokeStyle = "#fbd38d";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(mx, my, 15, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.font = "13px sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("⛏️", mx, my);
        }
      }
      ctx.restore();
    }

    // 4. Se houver entidade selecionada, desenha moldura dourada brilhante com cantos destacados
    if (selectedMapEntity && selectedMapEntity.data) {
      const isGatheringSpot = selectedMapEntity.type === "fishingspot" || selectedMapEntity.type === "miningnode";
      const sx = isGatheringSpot
        ? Number(selectedMapEntity.data.px ?? selectedMapEntity.data.x ?? 0) - 16
        : selectedMapEntity.data.x * 32;
      const sy = isGatheringSpot
        ? Number(selectedMapEntity.data.py ?? selectedMapEntity.data.y ?? 0) - 16
        : selectedMapEntity.data.y * 32;
      const sw = isGatheringSpot ? 32 : (selectedMapEntity.data.width || 1) * 32;
      const sh = isGatheringSpot ? 32 : (selectedMapEntity.data.height || 1) * 32;
      ctx.save();
      ctx.strokeStyle = "#ffd700";
      ctx.lineWidth = 2.5;
      ctx.setLineDash([5, 3]);
      ctx.strokeRect(sx - 2, sy - 2, sw + 4, sh + 4);
      ctx.restore();
    }

    // Atualiza o Raio-X do Mapa em tempo real
    renderMapXRaySidebar();
  }

  let hasUnsavedMapChanges = false;
  function markMapDirty() {
    hasUnsavedMapChanges = true;
    const tbSave = document.getElementById("tb-save");
    if (tbSave) {
      if (!tbSave.dataset.origLabel) tbSave.dataset.origLabel = tbSave.textContent;
      tbSave.textContent = "💾 Salvar*";
    }
    const tbPublish = document.getElementById("tb-publish");
    if (tbPublish) {
      if (!tbPublish.dataset.origLabel) tbPublish.dataset.origLabel = tbPublish.textContent;
      tbPublish.textContent = "● Publicar*";
    }
    const pubBtn = document.getElementById("btn-publish-map");
    if (pubBtn) {
      if (!pubBtn.dataset.origLabel) pubBtn.dataset.origLabel = pubBtn.textContent;
      pubBtn.textContent = "● Salvar e Publicar*";
    }
  }
  function clearMapDirty() {
    hasUnsavedMapChanges = false;
    ["tb-save", "tb-publish", "btn-publish-map"].forEach((id) => {
      const btn = document.getElementById(id);
      if (btn && btn.dataset.origLabel) btn.textContent = btn.dataset.origLabel;
    });
  }

  async function saveMapDraft(explicit = false) {
    if (!currentMap) return;
    if (!explicit) {
      markMapDirty();
      return;
    }
    try {
      const res = await fetch(`/api/admin/maps/${currentMap.id}/draft`, {
        method: "PUT",
        headers: getHeaders(),
        body: JSON.stringify({ draft_data: currentMap.data })
      });
      const data = await res.json();
      if (data.ok) {
        clearMapDirty();
        customAlert("💾 " + data.message);
      } else {
        customAlert("Erro ao salvar: " + data.error);
      }
    } catch (err) {
      customAlert("Falha ao salvar rascunho: " + err.message);
    }
  }

  async function publishMapLive() {
    if (!currentMap) return;
    if (!await customConfirm(`Publicar '${currentMap.name}' oficialmente no servidor?\nTodos os jogadores online verão a nova versão do mapa.`)) return;

    try {
      // Garante que o rascunho atual (incluindo posições movidas de NPCs/eventos) seja salvo antes de publicar
      await fetch(`/api/admin/maps/${currentMap.id}/draft`, {
        method: "PUT",
        headers: getHeaders(),
        body: JSON.stringify({ draft_data: currentMap.data })
      });
      const res = await fetch(`/api/admin/maps/${currentMap.id}/publish`, {
        method: "POST",
        headers: getHeaders()
      });
      const data = await res.json();
      if (data.ok) {
        clearMapDirty();
        customAlert("🚀 " + data.message);
      } else {
        customAlert("Erro ao publicar: " + data.error);
      }
    } catch (err) {
      customAlert("Falha ao publicar mapa: " + err.message);
    }
  }

  async function syncServerCache() {
    try {
      const res = await fetch("/api/admin/reload-cache", { method: "POST", headers: getHeaders() });
      const data = await res.json();
      if (data.ok) customAlert("⚡ " + data.message);
      else customAlert("Erro: " + data.error);
    } catch (err) {
      customAlert("Falha na sincronização: " + err.message);
    }
  }

  // =========================================================================
  // GERENCIAMENTO DE ENTIDADES, SPAWNS E CLIPBOARD NO MAPA
  // =========================================================================
  function deleteSelectedMapEntity() {
    if (!currentMap || !selectedMapEntity) return;
    pushUndoState();
    const { type, data } = selectedMapEntity;
    if (type === "event") {
      if (currentMap.data?.events) {
        currentMap.data.events = currentMap.data.events.filter(ev => ev !== data && ev.id !== data.id);
      }
      showToast(`Evento '${data.name || data.id}' excluído.`, "info");
    } else if (type === "monster" || type === "npc") {
      if (currentMap.data?.spawns) {
        currentMap.data.spawns = currentMap.data.spawns.filter(sp => sp !== data && sp.id !== data.id);
      }
      showToast(`${type === "monster" ? "Monstro/Animal" : "NPC"} '${data.name || data.monsterId || data.npcId}' excluído.`, "info");
    } else if (type === "fishingspot") {
      if (currentMap.data?.fishingSpots) {
        currentMap.data.fishingSpots = currentMap.data.fishingSpots.filter(fs => fs !== data && fs.id !== data.id);
      }
      showToast("🎣 Ponto de Pesca excluído.", "info");
    } else if (type === "miningnode") {
      if (currentMap.data?.miningNodes) {
        currentMap.data.miningNodes = currentMap.data.miningNodes.filter(mn => mn !== data && mn.id !== data.id);
      }
      showToast("⛏️ Rocha de Mineração excluída.", "info");
    } else if (type === "chestzone") {
      if (currentMap.data?.chestZones) {
        currentMap.data.chestZones = currentMap.data.chestZones.filter(z => z !== data && z.id !== data.id);
      }
      showToast("🧰 Spawn de Baú excluído.", "info");
    } else if (type === "safezone") {
      if (currentMap.data?.safeZones) {
        currentMap.data.safeZones = currentMap.data.safeZones.filter(z => z !== data && z.id !== data.id);
      }
      showToast("🛡️ Safe Zone excluída.", "info");
    } else if (type === "huntzone") {
      if (currentMap.data?.huntSpawnTiles) {
        currentMap.data.huntSpawnTiles = currentMap.data.huntSpawnTiles.filter(z => z !== data && z.id !== data.id);
      }
      showToast("🏹 Tile de Área Caçada excluído.", "info");
    } else if (type === "boss_spawn") {
      if (currentMap.data) currentMap.data.bossSpawnPoint = null;
      showToast("👑 Spawn de Boss Instância excluído.", "info");
    }
    selectedMapEntity = null;
    renderFullMapCanvas();
    renderMapEventsOverlay();
    renderMapXRaySidebar();
    markMapDirty();
    saveMapDraft();
  }

  // =========================================================================
  // RAIO-X DO MAPA (PAINEL LATERAL DIREITO DE ENTIDADES, NPCS E EVENTOS)
  // =========================================================================
  function centerMapOnTile(tx, ty) {
    const wrapper = document.getElementById("canvas-scroll-wrapper");
    if (!wrapper || !currentMap) return;
    const px = tx * 32 * currentZoom;
    const py = ty * 32 * currentZoom;
    wrapper.scrollTo({
      left: Math.max(0, px - wrapper.clientWidth / 2 + (16 * currentZoom)),
      top: Math.max(0, py - wrapper.clientHeight / 2 + (16 * currentZoom)),
      behavior: "smooth"
    });
    const reticle = document.getElementById("editor-mouse-reticle");
    if (reticle) {
      reticle.style.left = `${tx * 32 * currentZoom}px`;
      reticle.style.top = `${ty * 32 * currentZoom}px`;
      reticle.style.width = `${32 * currentZoom}px`;
      reticle.style.height = `${32 * currentZoom}px`;
      reticle.style.display = "block";
      reticle.style.borderColor = "#f6e05e";
      reticle.style.boxShadow = "0 0 20px #f6e05e, inset 0 0 10px #f6e05e";
      setTimeout(() => {
        if (reticle) {
          reticle.style.boxShadow = "";
          reticle.style.borderColor = "";
        }
      }, 1600);
    }
  }

  function renderMapXRaySidebar() {
    const npcsListEl = document.getElementById("xray-list-npcs");
    const monstersListEl = document.getElementById("xray-list-monsters");
    const eventsListEl = document.getElementById("xray-list-events");
    const countNpcsEl = document.getElementById("xray-count-npcs");
    const countMonstersEl = document.getElementById("xray-count-monsters");
    const countEventsEl = document.getElementById("xray-count-events");
    const searchVal = (document.getElementById("input-xray-search")?.value || "").toLowerCase().trim();

    if (!npcsListEl || !monstersListEl || !eventsListEl) return;
    npcsListEl.innerHTML = "";
    monstersListEl.innerHTML = "";
    eventsListEl.innerHTML = "";

    if (!currentMap || !currentMap.data) {
      if (countNpcsEl) countNpcsEl.textContent = "0";
      if (countMonstersEl) countMonstersEl.textContent = "0";
      if (countEventsEl) countEventsEl.textContent = "0";
      return;
    }

    const spawns = currentMap.data.spawns || [];
    const events = currentMap.data.events || [];

    const npcs = spawns.filter(s => !s.monsterId);
    const monsters = spawns.filter(s => !!s.monsterId);

    // 1. NPCs
    let visibleNpcs = npcs;
    if (searchVal) {
      visibleNpcs = npcs.filter(s => {
        const foundNpc = npcsCache.find(n => n.id === s.npcId);
        const name = (foundNpc?.name || s.name || s.npcId || "").toLowerCase();
        return name.includes(searchVal);
      });
    }
    if (countNpcsEl) countNpcsEl.textContent = npcs.length;

    if (visibleNpcs.length === 0) {
      npcsListEl.innerHTML = `<div style="color:#718096; font-size:0.72rem; padding:4px;">Nenhum NPC no mapa</div>`;
    } else {
      visibleNpcs.forEach((s) => {
        const foundNpc = npcsCache.find(n => n.id === s.npcId);
        const displayName = foundNpc?.name || s.name || s.npcId || "NPC";
        const itemEl = document.createElement("div");
        itemEl.className = "xray-item";
        itemEl.innerHTML = `
          <div class="xray-item-info" title="Centralizar no mapa: ${escapeHtml(displayName)} (${Number(s.x) || 0}, ${Number(s.y) || 0})">
            <span>👤</span>
            <span class="xray-item-name">${escapeHtml(displayName)}</span>
            <span class="xray-item-coords">${Number(s.x) || 0}, ${Number(s.y) || 0}</span>
          </div>
          <div class="xray-item-actions">
            <button type="button" class="btn-xray-action btn-xray-edit" title="Editar NPC">✏️</button>
            <button type="button" class="btn-xray-action btn-xray-delete" title="Remover NPC">🗑️</button>
          </div>
        `;
        itemEl.querySelector(".xray-item-info").addEventListener("click", () => {
          centerMapOnTile(s.x, s.y);
          selectedMapEntity = { type: "npc", data: s };
          renderMapEventsOverlay();
        });
        itemEl.querySelector(".btn-xray-edit").addEventListener("click", (e) => {
          e.stopPropagation();
          centerMapOnTile(s.x, s.y);
          selectedMapEntity = { type: "npc", data: s };
          renderMapEventsOverlay();
          openSpawnNpcModal(s.x, s.y, s);
        });
        itemEl.querySelector(".btn-xray-delete").addEventListener("click", async (e) => {
          e.stopPropagation();
          if (await customConfirm(`Remover NPC '${displayName}' nas coordenadas (${s.x}, ${s.y})?`)) {
            selectedMapEntity = { type: "npc", data: s };
            deleteSelectedMapEntity();
            renderMapXRaySidebar();
          }
        });
        npcsListEl.appendChild(itemEl);
      });
    }

    // 2. Monstros & Fauna
    let visibleMonsters = monsters;
    if (searchVal) {
      visibleMonsters = monsters.filter(s => {
        const foundMon = monstersCache.find(m => m.id === s.monsterId || m.code === s.monsterId);
        const name = (foundMon?.name || s.name || s.monsterId || "").toLowerCase();
        return name.includes(searchVal);
      });
    }
    if (countMonstersEl) countMonstersEl.textContent = monsters.length;

    if (visibleMonsters.length === 0) {
      monstersListEl.innerHTML = `<div style="color:#718096; font-size:0.72rem; padding:4px;">Nenhum monstro/animal</div>`;
    } else {
      visibleMonsters.forEach((s) => {
        const foundMon = monstersCache.find(m => m.id === s.monsterId || m.code === s.monsterId);
        const displayName = foundMon?.name || s.name || s.monsterId || "Inimigo";
        const icon = displayName.toLowerCase().includes("vaca") ? "🐄" :
                     displayName.toLowerCase().includes("ovelha") ? "🐑" :
                     displayName.toLowerCase().includes("porco") ? "🐖" :
                     displayName.toLowerCase().includes("lobo") ? "🐺" : "👹";
        const itemEl = document.createElement("div");
        itemEl.className = "xray-item";
        itemEl.innerHTML = `
          <div class="xray-item-info" title="Centralizar no mapa: ${escapeHtml(displayName)} (${Number(s.x) || 0}, ${Number(s.y) || 0})">
            <span>${icon}</span>
            <span class="xray-item-name">${escapeHtml(displayName)}</span>
            <span class="xray-item-coords">${Number(s.x) || 0}, ${Number(s.y) || 0}</span>
          </div>
          <div class="xray-item-actions">
            <button type="button" class="btn-xray-action btn-xray-edit" title="Editar Monstro">✏️</button>
            <button type="button" class="btn-xray-action btn-xray-delete" title="Remover Monstro">🗑️</button>
          </div>
        `;
        itemEl.querySelector(".xray-item-info").addEventListener("click", () => {
          centerMapOnTile(s.x, s.y);
          selectedMapEntity = { type: "monster", data: s };
          renderMapEventsOverlay();
        });
        itemEl.querySelector(".btn-xray-edit").addEventListener("click", (e) => {
          e.stopPropagation();
          centerMapOnTile(s.x, s.y);
          selectedMapEntity = { type: "monster", data: s };
          renderMapEventsOverlay();
          openSpawnMonsterModal(s.x, s.y, s);
        });
        itemEl.querySelector(".btn-xray-delete").addEventListener("click", async (e) => {
          e.stopPropagation();
          if (await customConfirm(`Remover '${displayName}' nas coordenadas (${s.x}, ${s.y})?`)) {
            selectedMapEntity = { type: "monster", data: s };
            deleteSelectedMapEntity();
            renderMapXRaySidebar();
          }
        });
        monstersListEl.appendChild(itemEl);
      });
    }

    // 3. Eventos No-Code
    let visibleEvents = events;
    if (searchVal) {
      visibleEvents = events.filter(ev => {
        const name = (ev.name || ev.id || "").toLowerCase();
        return name.includes(searchVal);
      });
    }
    if (countEventsEl) countEventsEl.textContent = events.length;

    if (visibleEvents.length === 0) {
      eventsListEl.innerHTML = `<div style="color:#718096; font-size:0.72rem; padding:4px;">Nenhum evento no mapa</div>`;
    } else {
      visibleEvents.forEach((ev) => {
        const displayName = ev.name || ev.id || "Evento";
        const itemEl = document.createElement("div");
        itemEl.className = "xray-item";
        itemEl.innerHTML = `
          <div class="xray-item-info" title="Centralizar no mapa: ${escapeHtml(displayName)} (${Number(ev.x) || 0}, ${Number(ev.y) || 0})">
            <span>⚡</span>
            <span class="xray-item-name">${escapeHtml(displayName)}</span>
            <span class="xray-item-coords">${Number(ev.x) || 0}, ${Number(ev.y) || 0}</span>
          </div>
          <div class="xray-item-actions">
            <button type="button" class="btn-xray-action btn-xray-edit" title="Editar Evento">✏️</button>
            <button type="button" class="btn-xray-action btn-xray-delete" title="Remover Evento">🗑️</button>
          </div>
        `;
        itemEl.querySelector(".xray-item-info").addEventListener("click", () => {
          centerMapOnTile(ev.x, ev.y);
          selectedMapEntity = { type: "event", data: ev };
          renderMapEventsOverlay();
        });
        itemEl.querySelector(".btn-xray-edit").addEventListener("click", (e) => {
          e.stopPropagation();
          centerMapOnTile(ev.x, ev.y);
          selectedMapEntity = { type: "event", data: ev };
          renderMapEventsOverlay();
          openEventEditorModal(ev);
        });
        itemEl.querySelector(".btn-xray-delete").addEventListener("click", async (e) => {
          e.stopPropagation();
          if (await customConfirm(`Remover evento '${displayName}' nas coordenadas (${ev.x}, ${ev.y})?`)) {
            selectedMapEntity = { type: "event", data: ev };
            deleteSelectedMapEntity();
            renderMapXRaySidebar();
          }
        });
        eventsListEl.appendChild(itemEl);
      });
    }

    // 4. Colisões HD (lista interativa com seleção e exclusão)
    const colListEl = document.getElementById("xray-list-collisions");
    const countColEl = document.getElementById("xray-count-collisions");
    const statusColEl = document.getElementById("status-active-layer");
    const collisions = currentMap.data.collisions || [];
    if (countColEl) countColEl.textContent = String(collisions.length);
    if (statusColEl) statusColEl.innerText = `Colisões: ${collisions.length}`;
    if (colListEl) {
      colListEl.innerHTML = "";
      if (collisions.length === 0) {
        colListEl.innerHTML = `<div style="color:#718096; font-size:0.72rem; padding:4px;">Nenhum retângulo de colisão</div>`;
      } else {
        collisions.forEach((box, idx) => {
          const bw = box.w !== undefined ? box.w : (box.width || 32);
          const bh = box.h !== undefined ? box.h : (box.height || 32);
          const itemEl = document.createElement("div");
          itemEl.className = "xray-item" + (idx === selectedCollisionIdx ? " active" : "");
          itemEl.style.borderLeft = idx === selectedCollisionIdx ? "3px solid #f6e05e" : "3px solid #fc8181";
          itemEl.innerHTML = `
            <div style="flex:1; min-width:0;">
              <div style="font-size:0.74rem; color:#fed7d7; font-weight:bold;">#${idx + 1} ${escapeHtml(box.type || "rect")}</div>
              <div style="font-size:0.68rem; color:#a0aec0;">(${Math.round(box.x)}, ${Math.round(box.y)}) ${Math.round(bw)}×${Math.round(bh)}px</div>
            </div>
            <button type="button" class="btn-micro btn-xray-del-col" title="Excluir retângulo" style="background:#5c1d1d; color:#fed7d7; padding:2px 6px;">🗑️</button>
          `;
          itemEl.addEventListener("click", () => {
            selectedCollisionIdx = idx;
            setEditorMode("collision");
            renderFullMapCanvas();
            renderMapXRaySidebar();
          });
          itemEl.querySelector(".btn-xray-del-col").addEventListener("click", (e) => {
            e.stopPropagation();
            pushUndoState();
            currentMap.data.collisions.splice(idx, 1);
            if (selectedCollisionIdx === idx) selectedCollisionIdx = -1;
            else if (selectedCollisionIdx > idx) selectedCollisionIdx--;
            renderFullMapCanvas();
            renderMapXRaySidebar();
            saveMapDraft();
          });
          colListEl.appendChild(itemEl);
        });
      }
    }

    // 5. Safe Zones (Zonas Seguras)
    const szListEl = document.getElementById("xray-list-safezones");
    const countSzEl = document.getElementById("xray-count-safezones");
    const safeZones = Array.isArray(currentMap.data.safeZones) ? currentMap.data.safeZones : [];
    if (countSzEl) countSzEl.textContent = String(safeZones.length);
    if (szListEl) {
      szListEl.innerHTML = "";
      if (safeZones.length === 0) {
        szListEl.innerHTML = `<div style="color:#718096; font-size:0.72rem; padding:4px;">Nenhuma Zona Segura</div>`;
      } else {
        safeZones.forEach((sz, idx) => {
          const itemEl = document.createElement("div");
          itemEl.className = "xray-item" + (idx === selectedSafeZoneIdx ? " active" : "");
          itemEl.style.borderLeft = idx === selectedSafeZoneIdx ? "3px solid #f6e05e" : "3px solid #48bb78";
          itemEl.innerHTML = `
            <div style="flex:1; min-width:0;">
              <div style="font-size:0.74rem; color:#c6f6d5; font-weight:bold;">🛡️ ${escapeHtml(sz.name || `Safe Zone #${idx + 1}`)}</div>
              <div style="font-size:0.68rem; color:#a0aec0;">(${Math.round(sz.x)}, ${Math.round(sz.y)}) ${Math.round(sz.width)}×${Math.round(sz.height)}px</div>
            </div>
            <button type="button" class="btn-micro btn-xray-del-sz" title="Excluir Safe Zone" style="background:#5c1d1d; color:#fed7d7; padding:2px 6px;">🗑️</button>
          `;
          itemEl.addEventListener("click", () => {
            selectedSafeZoneIdx = idx;
            setEditorMode("safezone");
            renderFullMapCanvas();
            renderMapXRaySidebar();
          });
          itemEl.querySelector(".btn-xray-del-sz").addEventListener("click", (e) => {
            e.stopPropagation();
            pushUndoState();
            currentMap.data.safeZones.splice(idx, 1);
            if (selectedSafeZoneIdx === idx) selectedSafeZoneIdx = -1;
            else if (selectedSafeZoneIdx > idx) selectedSafeZoneIdx--;
            renderFullMapCanvas();
            renderMapXRaySidebar();
            saveMapDraft();
          });
          szListEl.appendChild(itemEl);
        });
      }
    }

    const renderCustomZoneXRay = (listId, countId, arrKey, selIdx, setSelIdx, modeName, icon, borderColor, textColor, emptyLabel) => {
      const listEl = document.getElementById(listId);
      const countEl = document.getElementById(countId);
      const arr = Array.isArray(currentMap.data[arrKey]) ? currentMap.data[arrKey] : [];
      if (countEl) countEl.textContent = String(arr.length);
      if (!listEl) return;
      listEl.innerHTML = "";
      if (arr.length === 0) {
        listEl.innerHTML = `<div style="color:#718096; font-size:0.72rem; padding:4px;">${emptyLabel}</div>`;
        return;
      }
      arr.forEach((z, idx) => {
        const itemEl = document.createElement("div");
        itemEl.className = "xray-item" + (idx === selIdx ? " active" : "");
        itemEl.style.borderLeft = idx === selIdx ? "3px solid #f6e05e" : `3px solid ${borderColor}`;
        itemEl.innerHTML = `
          <div style="flex:1; min-width:0;">
            <div style="font-size:0.74rem; color:${textColor}; font-weight:bold;">${icon} ${escapeHtml(z.name || `#${idx + 1}`)}</div>
            <div style="font-size:0.68rem; color:#a0aec0;">${z.shape === "poly" ? "Traço Livre" : "Retângulo"} (${Math.round(z.x)}, ${Math.round(z.y)}) ${Math.round(z.width)}×${Math.round(z.height)}px</div>
          </div>
          <button type="button" class="btn-micro btn-xray-del-cz" title="Excluir Zona" style="background:#5c1d1d; color:#fed7d7; padding:2px 6px;">🗑️</button>
        `;
        itemEl.addEventListener("click", () => {
          setSelIdx(idx);
          setEditorMode(modeName);
          renderFullMapCanvas();
          renderMapXRaySidebar();
        });
        itemEl.querySelector(".btn-xray-del-cz").addEventListener("click", (e) => {
          e.stopPropagation();
          pushUndoState();
          currentMap.data[arrKey].splice(idx, 1);
          const cur = selIdx;
          if (cur === idx) setSelIdx(-1);
          else if (cur > idx) setSelIdx(cur - 1);
          renderFullMapCanvas();
          renderMapXRaySidebar();
          saveMapDraft();
        });
        listEl.appendChild(itemEl);
      });
    };
    renderCustomZoneXRay("xray-list-respawnzones", "xray-count-respawnzones", "respawnZones", selectedRespawnZoneIdx, (v) => { selectedRespawnZoneIdx = v; }, "respawnzone", "🔄", "#38bdf8", "#bee3f8", "Nenhuma Zona de Respawn");
    renderCustomZoneXRay("xray-list-chestzones", "xray-count-chestzones", "chestZones", selectedChestZoneIdx, (v) => { selectedChestZoneIdx = v; }, "chestzone", "🧰", "#f6ad55", "#feebc8", "Nenhuma Zona de Baús");

    // 8. Área Caçada (tiles de spawn da Caçada Selvagem)
    const hzListEl = document.getElementById("xray-list-huntzones");
    const countHzEl = document.getElementById("xray-count-huntzones");
    const huntTiles = Array.isArray(currentMap.data.huntSpawnTiles) ? currentMap.data.huntSpawnTiles : [];
    if (countHzEl) countHzEl.textContent = String(huntTiles.length);
    if (hzListEl) {
      hzListEl.innerHTML = "";
      if (huntTiles.length === 0) {
        hzListEl.innerHTML = `<div style="color:#718096; font-size:0.72rem; padding:4px;">Nenhum tile de Área Caçada</div>`;
      } else {
        const itemEl = document.createElement("div");
        itemEl.className = "xray-item";
        itemEl.style.borderLeft = "3px solid #ecc94b";
        itemEl.innerHTML = `
          <div style="flex:1; min-width:0;">
            <div style="font-size:0.74rem; color:#fefcbf; font-weight:bold;">🏹 ${huntTiles.length} tile(s) pintado(s)</div>
            <div style="font-size:0.68rem; color:#a0aec0;">Esq. pinta • Dir. apaga</div>
          </div>
          <button type="button" class="btn-micro btn-xray-clear-hz" title="Limpar toda a Área Caçada" style="background:#5c1d1d; color:#fed7d7; padding:2px 6px;">🗑️</button>
        `;
        itemEl.querySelector(".btn-xray-clear-hz")?.addEventListener("click", (e) => {
          e.stopPropagation();
          pushUndoState();
          currentMap.data.huntSpawnTiles = [];
          renderFullMapCanvas();
          renderMapEventsOverlay();
          renderMapXRaySidebar();
          markMapDirty();
          showToast("🧹 Área Caçada limpa no rascunho local!", "warning");
        });
        hzListEl.appendChild(itemEl);
      }
    }
    renderCustomZoneXRay("xray-list-chestzones", "xray-count-chestzones", "chestZones", selectedChestZoneIdx, (v) => { selectedChestZoneIdx = v; }, "chestzone", "🧰", "#f6ad55", "#feebc8", "Nenhuma Zona de Baús");

    // 7.1 & 7.2 Pontos de Pesca e Rochas de Minério no Raio-X
    const renderGatherXRay = (listId, countId, arrKey, entityType, modeName, icon, borderColor, textColor, emptyLabel) => {
      const listEl = document.getElementById(listId);
      const countEl = document.getElementById(countId);
      const arr = Array.isArray(currentMap.data[arrKey]) ? currentMap.data[arrKey] : [];
      if (countEl) countEl.textContent = String(arr.length);
      if (!listEl) return;
      listEl.innerHTML = "";
      if (arr.length === 0) {
        listEl.innerHTML = `<div style="color:#718096; font-size:0.72rem; padding:4px;">${emptyLabel}</div>`;
        return;
      }
      arr.forEach((pt, idx) => {
        const px = Math.round(Number(pt.px ?? pt.x ?? 0));
        const py = Math.round(Number(pt.py ?? pt.y ?? 0));
        const tx = Math.floor(px / 32);
        const ty = Math.floor(py / 32);
        const isSel = selectedMapEntity?.data === pt;
        const itemEl = document.createElement("div");
        itemEl.className = "xray-item" + (isSel ? " active" : "");
        itemEl.style.borderLeft = isSel ? "3px solid #f6e05e" : `3px solid ${borderColor}`;
        itemEl.innerHTML = `
          <div style="flex:1; min-width:0;">
            <div style="font-size:0.74rem; color:${textColor}; font-weight:bold;">${icon} #${idx + 1} (Tile ${tx},${ty})</div>
            <div style="font-size:0.68rem; color:#a0aec0;">(${px}, ${py} px)</div>
          </div>
          <button type="button" class="btn-micro btn-xray-del-gather" title="Excluir ponto" style="background:#5c1d1d; color:#fed7d7; padding:2px 6px;">🗑️</button>
        `;
        itemEl.addEventListener("click", () => {
          selectedMapEntity = { type: entityType, data: pt };
          setEditorMode(modeName);
          renderMapEventsOverlay();
        });
        itemEl.querySelector(".btn-xray-del-gather")?.addEventListener("click", (e) => {
          e.stopPropagation();
          pushUndoState();
          currentMap.data[arrKey].splice(idx, 1);
          if (selectedMapEntity?.data === pt) selectedMapEntity = null;
          renderMapEventsOverlay();
          renderMapXRaySidebar();
          markMapDirty();
        });
        listEl.appendChild(itemEl);
      });
    };
    renderGatherXRay("xray-list-fishingspots", "xray-count-fishingspots", "fishingSpots", "fishingspot", "fishingspot", "🎣", "#4fd1c5", "#e6fffa", "Nenhum Ponto de Pesca");
    renderGatherXRay("xray-list-miningnodes", "xray-count-miningnodes", "miningNodes", "miningnode", "miningnode", "⛏️", "#ed8936", "#feebc8", "Nenhuma Rocha de Minério");
  }

  // Toggle do Painel Raio-X
  const xraySidebarEl = document.getElementById("map-xray-sidebar");
  document.getElementById("btn-toggle-xray")?.addEventListener("click", () => {
    xraySidebarEl?.classList.toggle("collapsed");
  });
  document.getElementById("tb-toggle-xray")?.addEventListener("click", () => {
    xraySidebarEl?.classList.toggle("collapsed");
  });
  document.getElementById("input-xray-search")?.addEventListener("input", renderMapXRaySidebar);

  // =========================================================================
  // MODAL IN-PLACE: CONFIGURADOR RÁPIDO DE LOJA DO NPC NO MAPA
  // =========================================================================
  let quickShopNpcId = null;
  let quickShopWorkingItems = [];

  function openQuickShopModal(npcId) {
    quickShopNpcId = npcId;
    const modal = document.getElementById("modal-quick-shop-editor");
    if (!modal) return;

    const npc = npcsCache.find(n => n.id === npcId);
    const npcNameEl = document.getElementById("quick-shop-npc-name");
    const npcSubEl = document.getElementById("quick-shop-npc-sub");
    if (npcNameEl) npcNameEl.textContent = npc ? (npc.name || npc.id) : (npcId || "NPC");
    if (npcSubEl) npcSubEl.textContent = npc ? `ID: ${npc.id} | Função: Mercador` : "";

    quickShopWorkingItems = [];
    if (npc && Array.isArray(npc.shop_items)) {
      quickShopWorkingItems = JSON.parse(JSON.stringify(npc.shop_items));
    }

    const selItem = document.getElementById("quick-shop-item-select");
    if (selItem) {
      selItem.innerHTML = itemsCache.map(it => `<option value="${escapeHtml(it.id)}">${escapeHtml(it.name)} (${escapeHtml(it.type || "item")})</option>`).join("");
    }

    renderQuickShopItemsList();
    modal.classList.remove("hidden");
  }

  function closeQuickShopModal() {
    const modal = document.getElementById("modal-quick-shop-editor");
    if (modal) modal.classList.add("hidden");
    quickShopNpcId = null;
    quickShopWorkingItems = [];
  }

  function renderQuickShopItemsList() {
    const tableEl = document.getElementById("quick-shop-items-table");
    const countEl = document.getElementById("quick-shop-items-count");
    if (!tableEl) return;
    tableEl.innerHTML = "";

    if (countEl) countEl.textContent = `${quickShopWorkingItems.length} itens`;

    if (quickShopWorkingItems.length === 0) {
      tableEl.innerHTML = `<div style="color:#718096; font-size:0.75rem; text-align:center; padding:16px;">Nenhum item à venda nesta loja ainda. Adicione itens acima.</div>`;
      return;
    }

    quickShopWorkingItems.forEach((shopItem, idx) => {
      const foundItem = itemsCache.find(it => it.id === shopItem.item_id);
      const itemName = foundItem ? foundItem.name : (shopItem.name || shopItem.item_id);
      const itemIcon = resolveItemIconSrc(foundItem || { icon: "⚔️" });
      const price = shopItem.price_gold || shopItem.price || 50;

      const row = document.createElement("div");
      row.style.cssText = "display:flex; justify-content:space-between; align-items:center; background:#16120e; border:1px solid #3d2c1c; border-radius:4px; padding:6px 10px;";
      row.innerHTML = `
        <div style="display:flex; align-items:center; gap:8px;">
          ${renderAdminIconHtml(itemIcon, 24)}
          <div>
            <div style="color:#e2e8f0; font-size:0.8rem; font-weight:600;">${escapeHtml(itemName)}</div>
            <div style="color:#a0aec0; font-size:0.7rem;">ID: ${escapeHtml(shopItem.item_id)}</div>
          </div>
        </div>
        <div style="display:flex; align-items:center; gap:10px;">
          <div style="color:#ecc94b; font-weight:bold; font-size:0.82rem; display:flex; align-items:center; gap:4px;">
            <span>🪙</span> ${Number(price) || 0} ouro
          </div>
          <button type="button" class="btn-micro" style="background:#5c2020; border:1px solid #fc8181; color:#fed7d7; padding:2px 6px; cursor:pointer;" title="Remover item da loja">🗑️</button>
        </div>
      `;
      row.querySelector("button").addEventListener("click", () => {
        quickShopWorkingItems.splice(idx, 1);
        renderQuickShopItemsList();
      });
      tableEl.appendChild(row);
    });
  }

  document.getElementById("btn-quick-shop-add-item")?.addEventListener("click", () => {
    const selItem = document.getElementById("quick-shop-item-select");
    const priceInput = document.getElementById("quick-shop-price-input");
    if (!selItem || !priceInput) return;
    const itemId = selItem.value;
    const price = parseInt(priceInput.value, 10) || 50;
    if (!itemId) return;

    quickShopWorkingItems.push({
      item_id: itemId,
      price_gold: price
    });
    renderQuickShopItemsList();
    showToast("Item adicionado à lista da loja!", "info");
  });

  document.getElementById("btn-close-quick-shop-modal")?.addEventListener("click", closeQuickShopModal);
  document.getElementById("btn-cancel-quick-shop")?.addEventListener("click", closeQuickShopModal);

  document.getElementById("btn-save-quick-shop")?.addEventListener("click", async () => {
    if (!quickShopNpcId) return;
    const targetNpc = npcsCache.find(n => n.id === quickShopNpcId);
    if (!targetNpc) {
      showToast("NPC não encontrado no cache.", "error");
      return;
    }

    targetNpc.shop_items = quickShopWorkingItems;
    targetNpc.role_type = "merchant";

    try {
      const res = await fetch("/api/admin/npcs", {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify(targetNpc)
      });
      const data = await res.json();
      if (data.ok) {
        showToast("🛒 Loja do NPC salva com sucesso no banco de dados!", "success");
        if (currentMap?.data?.spawns) {
          const spawn = currentMap.data.spawns.find(s => s.npcId === quickShopNpcId);
          if (spawn) {
            spawn.shop_items = quickShopWorkingItems;
            saveMapDraft();
          }
        }
        closeQuickShopModal();
      } else {
        customAlert("Erro ao salvar loja: " + (data.error || "Desconhecido"));
      }
    } catch (err) {
      customAlert("Erro de conexão ao salvar loja: " + err.message);
    }
  });

  function copySelectedMapEntity() {
    if (!selectedMapEntity) return;
    clipboardMapEntity = JSON.parse(JSON.stringify(selectedMapEntity));
    const name = clipboardMapEntity.type === "fishingspot"
      ? "Ponto de Pesca"
      : (clipboardMapEntity.type === "miningnode"
          ? "Rocha de Mineração"
          : (clipboardMapEntity.data?.name || clipboardMapEntity.data?.monsterId || clipboardMapEntity.data?.npcId || "Entidade"));
    showToast(`'${name}' copiado (Ctrl+C). Use Ctrl+V para colar.`, "success");
  }

  function cutSelectedMapEntity() {
    if (!selectedMapEntity) return;
    copySelectedMapEntity();
    deleteSelectedMapEntity();
  }

  function pasteClipboardMapEntity(targetOverride = null) {
    if (!currentMap || !clipboardMapEntity) return;
    pushUndoState();
    const targetTile = targetOverride
      ? targetOverride
      : ((currentHoverTile.x >= 0 && currentHoverTile.x < currentMap.width && currentHoverTile.y >= 0 && currentHoverTile.y < currentMap.height)
          ? { x: currentHoverTile.x, y: currentHoverTile.y }
          : { x: Math.min(currentMap.width - 1, (clipboardMapEntity.data.x || 0) + 1), y: Math.min(currentMap.height - 1, (clipboardMapEntity.data.y || 0) + 1) });

    const newObj = JSON.parse(JSON.stringify(clipboardMapEntity.data));
    if (clipboardMapEntity.type === "chestzone" || clipboardMapEntity.type === "safezone" || clipboardMapEntity.type === "huntzone") {
      const arrKey = clipboardMapEntity.type === "chestzone" ? "chestZones" : (clipboardMapEntity.type === "safezone" ? "safeZones" : "huntSpawnTiles");
      const prefix = clipboardMapEntity.type === "chestzone" ? "cz" : (clipboardMapEntity.type === "safezone" ? "sz" : "hz");
      const label = clipboardMapEntity.type === "chestzone" ? "Baús" : (clipboardMapEntity.type === "safezone" ? "Safe" : "Caçada");
      newObj.id = `${prefix}_${targetTile.x}_${targetTile.y}`;
      newObj.name = `${label} (${targetTile.x},${targetTile.y})`;
      newObj.tileX = targetTile.x;
      newObj.tileY = targetTile.y;
      newObj.x = targetTile.x * 32;
      newObj.y = targetTile.y * 32;
      newObj.width = 32;
      newObj.height = 32;
      if (!Array.isArray(currentMap.data[arrKey])) currentMap.data[arrKey] = [];
      currentMap.data[arrKey].push(newObj);
      selectedMapEntity = { type: clipboardMapEntity.type, data: newObj };
      renderFullMapCanvas();
      renderMapEventsOverlay();
      renderMapXRaySidebar();
      markMapDirty();
      saveMapDraft();
      showToast(`${label} colado em (${targetTile.x}, ${targetTile.y})!`, "success");
      return;
    }
    if (clipboardMapEntity.type === "fishingspot" || clipboardMapEntity.type === "miningnode") {
      const px = targetTile.x * 32 + 16;
      const py = targetTile.y * 32 + 16;
      newObj.x = px;
      newObj.y = py;
      newObj.px = px;
      newObj.py = py;
      if (clipboardMapEntity.type === "fishingspot") {
        newObj.id = `fish_${Date.now()}`;
        if (!Array.isArray(currentMap.data.fishingSpots)) currentMap.data.fishingSpots = [];
        currentMap.data.fishingSpots.push(newObj);
        showToast(`🎣 Ponto de Pesca colado em (${targetTile.x}, ${targetTile.y})!`, "success");
      } else {
        newObj.id = `mine_${Date.now()}`;
        if (!Array.isArray(currentMap.data.miningNodes)) currentMap.data.miningNodes = [];
        currentMap.data.miningNodes.push(newObj);
        showToast(`⛏️ Rocha de Mineração colada em (${targetTile.x}, ${targetTile.y})!`, "success");
      }
      selectedMapEntity = { type: clipboardMapEntity.type, data: newObj };
      renderMapEventsOverlay();
      saveMapDraft();
      return;
    }
    newObj.x = targetTile.x;
    newObj.y = targetTile.y;
    newObj.tileX = targetTile.x;
    newObj.tileY = targetTile.y;

    if (clipboardMapEntity.type === "event") {
      newObj.id = `EV_${Date.now().toString().slice(-4)}`;
      newObj.name = (newObj.name || "Evento") + "_copia";
      if (!currentMap.data.events) currentMap.data.events = [];
      currentMap.data.events.push(newObj);
      selectedMapEntity = { type: "event", data: newObj };
      showToast(`Evento '${newObj.name}' colado em (${newObj.x}, ${newObj.y})!`, "success");
    } else {
      if (!currentMap.data.spawns) currentMap.data.spawns = [];
      newObj.id = `spawn_${Date.now().toString().slice(-4)}`;
      currentMap.data.spawns.push(newObj);
      selectedMapEntity = { type: clipboardMapEntity.type, data: newObj };
      showToast(`${clipboardMapEntity.type === "monster" ? "Monstro/Animal" : "NPC"} colado em (${newObj.x}, ${newObj.y})!`, "success");
    }

    renderMapEventsOverlay();
    saveMapDraft();
  }

  function cloneEvent(ev) {
    if (!currentMap || !ev) return;
    const newEv = JSON.parse(JSON.stringify(ev));
    newEv.id = `EV_${Date.now().toString().slice(-4)}`;
    newEv.name = (newEv.name || "Evento") + "_clone";
    newEv.x = Math.min(currentMap.width - 1, ev.x + 1);
    newEv.y = Math.min(currentMap.height - 1, ev.y + 1);
    if (!currentMap.data.events) currentMap.data.events = [];
    currentMap.data.events.push(newEv);
    selectedMapEntity = { type: "event", data: newEv };
    renderMapEventsOverlay();
    saveMapDraft();
    closeEventModal();
    showToast(`Evento clonado com sucesso em (${newEv.x}, ${newEv.y})!`, "success");
  }

  function createNewEventAt(x, y, w = 1, h = 1) {
    if (!currentMap) return;
    if (!currentMap.data.events) currentMap.data.events = [];
    const evNum = currentMap.data.events.length + 1;
    const newEv = {
      id: `ev_${Date.now()}`,
      name: `EV_${String(evNum).padStart(3, "0")}_Evento`,
      x,
      y,
      width: w,
      height: h,
      graphic: "canoleta",
      trigger: "PLAYER_INTERACT_E",
      triggerConfig: {},
      conditions: [],
      thenActions: [
        { type: "show_dialog", speaker: "Narrador", text: "Você examina este ponto de interesse." }
      ],
      elseActions: [],
      commands: [
        { code: "SHOW_TEXT", speaker: "Narrador", text: "Você examina este ponto de interesse." }
      ]
    };
    currentMap.data.events.push(newEv);
    selectedMapEntity = { type: "event", data: newEv };
    renderMapEventsOverlay();
    openEventEditorModal(newEv);
    showToast(`Novo evento criado em (${x}, ${y})!`, "success");
  }

  function openEntityPickerAt(tileX, tileY) {
    pendingSpawnTile = { x: tileX, y: tileY };
    const modal = document.getElementById("modal-map-entity-picker");
    const titleEl = document.getElementById("entity-picker-title");
    if (titleEl) titleEl.innerText = `📍 Adicionar ao Mapa (Tile ${tileX}, ${tileY})`;
    if (modal) modal.classList.remove("hidden");
  }

  function closeEntityPicker() {
    document.getElementById("modal-map-entity-picker")?.classList.add("hidden");
  }

  function drawMonsterStaticPreview(canvas, spriteKey) {
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const spriteObj = (Array.isArray(spritesCache) && spritesCache.find(s => s.key === spriteKey)) || (window.adminSpritesManifest && window.adminSpritesManifest[spriteKey]);
    const img = new Image();
    img.src = spriteObj?.url || `/sprites_padronizados/${spriteKey}.png`;
    img.onload = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const isStatic1x1 = (spriteObj && spriteObj.cols === 1) || spriteKey === "gaunter";
      if (isStatic1x1) {
        const scale = Math.min(canvas.width / img.width, canvas.height / img.height);
        const dw = img.width * scale;
        const dh = img.height * scale;
        ctx.drawImage(img, 0, 0, img.width, img.height, (canvas.width - dw) / 2, canvas.height - dh, dw, dh);
      } else {
        const cols = spriteObj?.cols || (img.width === 96 || img.width === 120 ? 3 : 4);
        const rows = spriteObj?.rows || 4;
        const fw = spriteObj?.frame_w || spriteObj?.frameWidth || Math.floor(img.width / cols);
        const fh = spriteObj?.frame_h || spriteObj?.frameHeight || Math.floor(img.height / rows);
        const idleCol = cols === 3 ? 1 : 1;
        const scale = Math.min((canvas.width - 4) / fw, (canvas.height - 4) / fh);
        const dw = fw * scale;
        const dh = fh * scale;
        const dx = (canvas.width - dw) / 2;
        const dy = canvas.height - dh - 2;
        ctx.drawImage(img, idleCol * fw, 0, fw, fh, dx, dy, dw, dh);
      }
    };
  }

  // =========================================================================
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

    const initRoam = existingSpawn
      ? Number(existingSpawn.roamRadius ?? (existingSpawn.moveMode === "roam" ? (existingSpawn.radius ?? 0) : 0))
      : 0;
    const initMode = existingSpawn?.moveMode || (initRoam > 0 ? "roam" : "stationary");
    const initBehavior = existingSpawn?.behavior || initialMon?.behavior || "passive";

    document.getElementById("spawn-mon-count").value = existingSpawn?.count || 1;
    const modeSel = document.getElementById("spawn-mon-move-mode");
    const radInput = document.getElementById("spawn-mon-radius");
    const behSel = document.getElementById("spawn-mon-behavior");
    if (modeSel) modeSel.value = initMode;
    if (radInput) radInput.value = initMode === "roam" ? Math.max(1, initRoam) : 0;
    if (behSel) behSel.value = initBehavior === "aggressive" ? "aggressive" : "passive";
    document.getElementById("spawn-mon-respawn").value = existingSpawn?.respawnTime !== undefined 
      ? existingSpawn.respawnTime 
      : ((initialMon?.respawn_sec !== undefined && initialMon?.respawn_sec !== null) ? initialMon.respawn_sec : 20);
    const statChk = document.getElementById("spawn-mon-stationary");
    if (statChk) {
      statChk.checked = Boolean(existingSpawn?.stationary || existingSpawn?.pinned || (currentMap?.id === "taverna" && tileY <= 8));
    }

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
          
          // Sincronização com os atributos do banco mantendo modo Parado (0 tiles) por padrão
          document.getElementById("spawn-mon-respawn").value = (m.respawn_sec !== undefined && m.respawn_sec !== null) ? m.respawn_sec : 20;
          const behEl = document.getElementById("spawn-mon-behavior");
          if (behEl) behEl.value = (m.behavior === "aggressive" || m.is_boss) ? "aggressive" : "passive";
          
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
    const rawSc = Number(existingSpawn?.visualScale ?? existingSpawn?.scale ?? initialNpc?.scale);
    document.getElementById("spawn-npc-scale").value = (Number.isFinite(rawSc) && rawSc >= 0.5 && rawSc <= 5.0) ? rawSc : 1;
    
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
    document.getElementById("spawn-mon-move-mode")?.addEventListener("change", (e) => {
      const radEl = document.getElementById("spawn-mon-radius");
      if (!radEl) return;
      if (e.target.value === "stationary") {
        radEl.value = "0";
      } else if (Number(radEl.value) <= 0) {
        radEl.value = "3";
      }
    });
    document.getElementById("spawn-mon-radius")?.addEventListener("input", (e) => {
      const modeEl = document.getElementById("spawn-mon-move-mode");
      if (!modeEl) return;
      modeEl.value = Number(e.target.value) > 0 ? "roam" : "stationary";
    });
    document.getElementById("btn-close-spawn-monster-modal")?.addEventListener("click", closeSpawnMonsterModal);
    document.getElementById("btn-cancel-spawn-monster")?.addEventListener("click", closeSpawnMonsterModal);
    document.getElementById("btn-confirm-spawn-monster")?.addEventListener("click", () => {
      if (!currentMap) return;
      if (!currentMap.data.spawns) currentMap.data.spawns = [];
      const count = parseInt(document.getElementById("spawn-mon-count").value, 10) || 1;
      const rawRadius = Math.max(0, parseInt(document.getElementById("spawn-mon-radius").value, 10) || 0);
      const moveMode = document.getElementById("spawn-mon-move-mode")?.value || (rawRadius > 0 ? "roam" : "stationary");
      const roamRadius = moveMode === "roam" ? Math.max(1, rawRadius) : 0;
      const behavior = document.getElementById("spawn-mon-behavior")?.value || "passive";
      const respawnTime = parseInt(document.getElementById("spawn-mon-respawn").value, 10) || 20;
      const stationary = Boolean(document.getElementById("spawn-mon-stationary")?.checked);

      if (editingSpawnMonsterObj) {
        editingSpawnMonsterObj.monsterId = selectedSpawnMonsterId;
        editingSpawnMonsterObj.count = count;
        editingSpawnMonsterObj.moveMode = stationary ? "stationary" : moveMode;
        editingSpawnMonsterObj.roamRadius = stationary ? 0 : roamRadius;
        editingSpawnMonsterObj.radius = stationary ? 0 : roamRadius;
        editingSpawnMonsterObj.behavior = stationary ? "passive" : behavior;
        editingSpawnMonsterObj.respawnTime = respawnTime;
        editingSpawnMonsterObj.stationary = stationary;
        editingSpawnMonsterObj.pinned = stationary;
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
          moveMode: stationary ? "stationary" : moveMode,
          roamRadius: stationary ? 0 : roamRadius,
          radius: stationary ? 0 : roamRadius,
          behavior: stationary ? "passive" : behavior,
          respawnTime,
          stationary,
          pinned: stationary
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

    // Atalhos Rápidos No-Code do NPC (In-Place no Mapa)
    document.getElementById("btn-npc-quick-shop")?.addEventListener("click", () => {
      const npcId = selectedSpawnNpcId;
      if (!npcId) {
        showToast("Selecione um NPC acima para configurar a sua loja.", "warning");
        return;
      }
      openQuickShopModal(npcId);
    });
    document.getElementById("btn-npc-quick-dialog")?.addEventListener("click", () => {
      const npcId = selectedSpawnNpcId;
      closeSpawnNpcModal();
      document.querySelector('[data-tab="tab-npcs"]')?.click();
      const found = npcsCache.find(n => n.id === npcId);
      if (found) {
        populateNpcForm(found);
      }
      const dialFieldset = document.getElementById("npc-dialogue-pages-sidebar")?.parentElement;
      if (dialFieldset) {
        dialFieldset.scrollIntoView({ behavior: "smooth", block: "center" });
        dialFieldset.style.boxShadow = "0 0 15px #63b3ed";
        setTimeout(() => { dialFieldset.style.boxShadow = ""; }, 2000);
      }
      showToast("Editor de diálogos aberto para o NPC selecionado!", "info");
    });

    document.getElementById("btn-confirm-spawn-npc")?.addEventListener("click", () => {
      if (!currentMap) return;
      if (!currentMap.data.spawns) currentMap.data.spawns = [];
      const facing = document.getElementById("spawn-npc-facing").value || "down";
      const parsedScale = parseFloat(document.getElementById("spawn-npc-scale").value);
      const scale = (Number.isFinite(parsedScale) && parsedScale >= 0.5 && parsedScale <= 5.0) ? parsedScale : 1;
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
  }

  // =========================================================================
  // CONSTRUTOR NO-CODE: RENDERIZAÇÃO DE GATILHOS, CONDIÇÕES E AÇÕES VISUAIS
  // =========================================================================
  function openEventEditorModal(ev) {
    activeEvent = ev;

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
        <option value="switch" ${c.type === "switch" ? "selected" : ""}>Switch / Interruptor</option>
        <option value="variable" ${c.type === "variable" ? "selected" : ""}>Variável Numérica</option>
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
          if (!c.scope) c.scope = "player";
          paramsContainer.innerHTML = `
            <select class="cond-sw-scope" style="background:#090c10; color:#ecc94b; border:1px solid #4a5568; padding:3px; font-size:0.75rem; font-weight:bold;">
              <option value="player" ${c.scope === "player" ? "selected" : ""}>Do Jogador (Individual)</option>
              <option value="global" ${c.scope === "global" ? "selected" : ""}>Global (Servidor Inteiro)</option>
            </select>
            <span style="color:#a0aec0; font-size:0.75rem;">#</span>
            <input type="number" class="cond-sw-id" min="1" max="100" value="${c.switchId || 1}" style="width: 45px; background:#090c10; color:#fff; border:1px solid #4a5568; padding:3px; font-size:0.75rem;">
            <select class="cond-sw-state" style="background:#090c10; color:#fff; border:1px solid #4a5568; padding:3px; font-size:0.75rem;">
              <option value="ON" ${c.state === "ON" ? "selected" : ""}>LIGADO (ON)</option>
              <option value="OFF" ${c.state === "OFF" ? "selected" : ""}>DESLIGADO (OFF)</option>
            </select>
          `;
          paramsContainer.querySelector(".cond-sw-scope").onchange = (e) => c.scope = e.target.value;
          paramsContainer.querySelector(".cond-sw-id").oninput = (e) => c.switchId = parseInt(e.target.value, 10) || 1;
          paramsContainer.querySelector(".cond-sw-state").onchange = (e) => c.state = e.target.value;
        } else if (curType === "variable") {
          if (!c.scope) c.scope = "player";
          paramsContainer.innerHTML = `
            <select class="cond-var-scope" style="background:#090c10; color:#ecc94b; border:1px solid #4a5568; padding:3px; font-size:0.75rem; font-weight:bold;">
              <option value="player" ${c.scope === "player" ? "selected" : ""}>Do Jogador (Individual)</option>
              <option value="global" ${c.scope === "global" ? "selected" : ""}>Global (Servidor Inteiro)</option>
            </select>
            <span style="color:#a0aec0; font-size:0.75rem;">#</span>
            <input type="number" class="cond-var-id" min="1" max="100" value="${c.variableId || 1}" style="width: 40px; background:#090c10; color:#fff; border:1px solid #4a5568; padding:3px; font-size:0.75rem;">
            <select class="cond-var-op" style="background:#090c10; color:#fff; border:1px solid #4a5568; padding:3px; font-size:0.75rem;">
              <option value=">=" ${c.op === ">=" ? "selected" : ""}>&gt;=</option>
              <option value="<=" ${c.op === "<=" ? "selected" : ""}>&lt;=</option>
              <option value="==" ${c.op === "==" ? "selected" : ""}>==</option>
            </select>
            <input type="number" class="cond-var-val" value="${c.value || 1}" style="width: 50px; background:#090c10; color:#fff; border:1px solid #4a5568; padding:3px; font-size:0.75rem;">
          `;
          paramsContainer.querySelector(".cond-var-scope").onchange = (e) => c.scope = e.target.value;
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
        <option value="set_variable" ${act.type === "set_variable" ? "selected" : ""}>🔢 Alterar Variável</option>
        <option value="play_fx" ${act.type === "play_fx" ? "selected" : ""}>✨ Tocar Efeito Visual (FX)</option>
      `;

      const paramsContainer = document.createElement("div");
      paramsContainer.style.cssText = "display: flex; gap: 6px; align-items: center; flex: 1; flex-wrap: wrap;";

      const updateParams = () => {
        paramsContainer.innerHTML = "";
        const curType = typeSel.value;
        act.type = curType;

        if (curType === "show_dialog") {
          paramsContainer.innerHTML = `
            <input type="text" class="act-speaker" placeholder="Personagem" value="${escapeHtml(act.speaker || 'Narrador')}" style="width: 100px; background:#090c10; color:#ecc94b; border:1px solid #4a5568; padding:3px; font-size:0.75rem;">
            <input type="text" class="act-text" placeholder="Texto da fala..." value="${escapeHtml(act.text || '')}" style="flex:1; min-width: 160px; background:#090c10; color:#fff; border:1px solid #4a5568; padding:3px; font-size:0.75rem;">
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
            <input type="text" class="act-shop" placeholder="ID da Loja (ex: shop_geral)" value="${escapeHtml(act.shopId || 'shop_geral')}" style="background:#090c10; color:#fff; border:1px solid #4a5568; padding:3px; font-size:0.75rem; flex:1;">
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
          if (!act.scope) act.scope = "player";
          paramsContainer.innerHTML = `
            <select class="act-sw-scope" style="background:#090c10; color:#ecc94b; border:1px solid #4a5568; padding:3px; font-size:0.75rem; font-weight:bold;">
              <option value="player" ${act.scope === "player" ? "selected" : ""}>Do Jogador (Individual)</option>
              <option value="global" ${act.scope === "global" ? "selected" : ""}>Global (Servidor Inteiro)</option>
            </select>
            <span style="color:#a0aec0; font-size:0.75rem;">#</span>
            <input type="number" class="act-sw" min="1" max="100" value="${act.switchId || 1}" style="width: 45px; background:#090c10; color:#fff; border:1px solid #4a5568; padding:3px; font-size:0.75rem;">
            <select class="act-sw-state" style="background:#090c10; color:#fff; border:1px solid #4a5568; padding:3px; font-size:0.75rem;">
              <option value="ON" ${act.state === "ON" ? "selected" : ""}>LIGAR (ON)</option>
              <option value="OFF" ${act.state === "OFF" ? "selected" : ""}>DESLIGAR (OFF)</option>
            </select>
          `;
          paramsContainer.querySelector(".act-sw-scope").onchange = (e) => act.scope = e.target.value;
          paramsContainer.querySelector(".act-sw").oninput = (e) => act.switchId = parseInt(e.target.value, 10) || 1;
          paramsContainer.querySelector(".act-sw-state").onchange = (e) => act.state = e.target.value;
        } else if (curType === "set_variable") {
          if (!act.scope) act.scope = "player";
          paramsContainer.innerHTML = `
            <select class="act-var-scope" style="background:#090c10; color:#ecc94b; border:1px solid #4a5568; padding:3px; font-size:0.75rem; font-weight:bold;">
              <option value="player" ${act.scope === "player" ? "selected" : ""}>Do Jogador (Individual)</option>
              <option value="global" ${act.scope === "global" ? "selected" : ""}>Global (Servidor Inteiro)</option>
            </select>
            <span style="color:#a0aec0; font-size:0.75rem;">#</span>
            <input type="number" class="act-var-id" min="1" max="100" value="${act.variableId || 1}" style="width: 40px; background:#090c10; color:#fff; border:1px solid #4a5568; padding:3px; font-size:0.75rem;">
            <select class="act-var-op" style="background:#090c10; color:#fff; border:1px solid #4a5568; padding:3px; font-size:0.75rem;">
              <option value="=" ${act.op === "=" ? "selected" : ""}>Definir (=)</option>
              <option value="+" ${act.op === "+" ? "selected" : ""}>Somar (+)</option>
              <option value="-" ${act.op === "-" ? "selected" : ""}>Subtrair (-)</option>
            </select>
            <input type="number" class="act-var-val" value="${act.value || 1}" style="width: 50px; background:#090c10; color:#fff; border:1px solid #4a5568; padding:3px; font-size:0.75rem;">
          `;
          paramsContainer.querySelector(".act-var-scope").onchange = (e) => act.scope = e.target.value;
          paramsContainer.querySelector(".act-var-id").oninput = (e) => act.variableId = parseInt(e.target.value, 10) || 1;
          paramsContainer.querySelector(".act-var-op").onchange = (e) => act.op = e.target.value;
          paramsContainer.querySelector(".act-var-val").oninput = (e) => act.value = parseInt(e.target.value, 10) || 0;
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
            <input type="text" class="act-q-id" placeholder="ID Quest" value="${escapeHtml(act.questId || 'q_pomar')}" style="width: 90px; background:#090c10; color:#fff; border:1px solid #4a5568; padding:3px; font-size:0.75rem;">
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


  const switchesVarsMod = createSwitchesVarsModule(ctx);
  const { loadSwitches, loadVariables, loadAIPresets } = switchesVarsMod;

  const spriteManagerMod = createSpriteManagerModule(ctx);
  const { setupSpriteImporter, loadSpritesLibrary } = spriteManagerMod;

  // =========================================================================
  // 11. ABAS COMPLEMENTARES: MONSTROS, SKILLS, ITENS, HERÓIS, BOSSES
  // =========================================================================
  let monsterFilterMode = "all"; // 'all', 'common', 'boss'

  function renderFilteredMonsters() {
    const list = document.getElementById("monsters-list");
    if (!list) return;
    list.innerHTML = "";

    const filtered = monstersCache.filter((m) => {
      const isBoss = m.is_boss || m.type === "relic" || (m.scale && m.scale >= 1.5) || (m.max_hp && m.max_hp >= 1000);
      if (monsterFilterMode === "common") return !isBoss;
      if (monsterFilterMode === "boss") return isBoss;
      return true;
    });

    const activeId = document.getElementById("m-id")?.value;

    filtered.forEach((m) => {
      const isBoss = m.is_boss || m.type === "relic" || (m.scale && m.scale >= 1.5) || (m.max_hp && m.max_hp >= 1000);
      const div = document.createElement("div");
      div.className = `entity-item ${activeId === m.id ? "active" : ""}`;
      div.dataset.id = m.id;
      div.style.cursor = "pointer";
      div.innerHTML = `<span>${isBoss ? "👑" : "👹"}</span> <span style="flex:1; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escapeHtml(m.name)}</span> <span style="font-size:0.68rem; background:#241910; color:#ecc94b; border:1px solid #705335; border-radius:3px; padding:1px 5px; font-weight:bold;">LV ${Number(m.level) || 1}</span>`;

      // 1. Clique simples: Seleciona e carrega dados
      div.addEventListener("click", () => {
        document.querySelectorAll("#monsters-list .entity-item").forEach(el => el.classList.remove("active"));
        div.classList.add("active");
        populateMonsterForm(m);
      });

      // 2. Duplo clique: Seleciona e foca imediatamente no campo de nome
      div.addEventListener("dblclick", () => {
        document.querySelectorAll("#monsters-list .entity-item").forEach(el => el.classList.remove("active"));
        div.classList.add("active");
        populateMonsterForm(m);
        const nameInput = document.getElementById("m-name");
        if (nameInput) {
          nameInput.focus();
          nameInput.select();
        }
        showToast(`Editando "${m.name}". Modifique os valores e clique em Salvar.`, "info");
      });

      // 3. Clique com botão direito: Menu de Contexto
      div.addEventListener("contextmenu", (e) => {
        e.preventDefault();
        document.querySelectorAll("#monsters-list .entity-item").forEach(el => el.classList.remove("active"));
        div.classList.add("active");
        populateMonsterForm(m);

        showAdminContextMenu(e.clientX, e.clientY, [
          {
            icon: "✏️",
            label: `Editar "${m.name}"`,
            action: () => {
              const nameInput = document.getElementById("m-name");
              if (nameInput) { nameInput.focus(); nameInput.select(); }
            }
          },
          {
            icon: "📋",
            label: "Duplicar Monstro (Clonar)",
            action: async () => {
              const cloneId = "m_" + Date.now().toString().slice(-6);
              const cloneName = `${m.name} (Cópia)`;
              const payload = { ...m, id: cloneId, code: `${m.code || 'monstro'}_copia`, name: cloneName };
              try {
                const res = await fetch("/api/admin/monsters", {
                  method: "POST",
                  headers: getHeaders(),
                  body: JSON.stringify(payload)
                });
                const data = await res.json();
                if (data.ok) {
                  showToast(`Monstro duplicado com sucesso: "${cloneName}"!`, "success");
                  await loadMonsters();
                } else {
                  showToast("Erro ao duplicar monstro: " + data.error, "error");
                }
              } catch (err) {
                showToast("Erro de conexão ao duplicar: " + err.message, "error");
              }
            }
          },
          {
            icon: "👁️",
            label: "Testar Animação de Caminhada",
            action: () => {
              const canvas = document.getElementById("monster-walk-preview-canvas");
              if (canvas) canvas.scrollIntoView({ behavior: "smooth", block: "center" });
              startMonsterWalkAnim();
            }
          },
          { separator: true },
          {
            icon: "🗑️",
            label: `Excluir "${m.name}"`,
            danger: true,
            action: () => deleteActiveMonster()
          }
        ]);
      });

      list.appendChild(div);
    });
  }

  document.getElementById("filter-monsters-all")?.addEventListener("click", (e) => {
    monsterFilterMode = "all";
    document.querySelectorAll(".monster-filter-pills .btn-micro").forEach(b => b.classList.remove("active"));
    e.target.classList.add("active");
    renderFilteredMonsters();
  });
  document.getElementById("filter-monsters-common")?.addEventListener("click", (e) => {
    monsterFilterMode = "common";
    document.querySelectorAll(".monster-filter-pills .btn-micro").forEach(b => b.classList.remove("active"));
    e.target.classList.add("active");
    renderFilteredMonsters();
  });
  document.getElementById("filter-monsters-boss")?.addEventListener("click", (e) => {
    monsterFilterMode = "boss";
    document.querySelectorAll(".monster-filter-pills .btn-micro").forEach(b => b.classList.remove("active"));
    e.target.classList.add("active");
    renderFilteredMonsters();
  });

  async function loadMonsters() {
    try {
      monstersCache = asArray(await apiFetch("/api/admin/monsters"));
      renderFilteredMonsters();
      if (monstersCache.length > 0) populateMonsterForm(monstersCache[0]);
    } catch (err) {
      console.error("[Monsters] Erro ao carregar:", err);
    }
  }

  let currentMonsterDrops = [];

  async function loadDropsForMonster(monsterId) {
    const container = document.getElementById("monster-drops-container");
    if (!container) return;
    container.innerHTML = "<span style='font-size:0.75rem; color:#7f848e;'>Carregando drops...</span>";
    try {
      const allLoot = asArray(await apiFetch("/api/admin/loot-tables"));
      currentMonsterDrops = allLoot.filter((l) => l.monster_id === monsterId);
      renderMonsterDrops();
    } catch (e) {
      container.innerHTML = "<span style='font-size:0.75rem; color:#e53e3e;'>Erro ao carregar drops.</span>";
    }
  }

  function renderMonsterDrops() {
    const container = document.getElementById("monster-drops-container");
    if (!container) return;
    container.innerHTML = "";
    if (currentMonsterDrops.length === 0) {
      container.innerHTML = "<span style='font-size:0.75rem; color:#7f848e; font-style:italic;'>Nenhum drop configurado para este monstro. Clique em '+ Adicionar Drop'.</span>";
      return;
    }

    currentMonsterDrops.forEach((d, idx) => {
      const row = document.createElement("div");
      row.style = "display: flex; gap: 6px; align-items: center; background: #1a1410; padding: 4px 8px; border-radius: 4px; border: 1px solid #4a3828;";

      let itemOptions = `<option value="none" ${(!d.item_id || d.item_id === "none") ? "selected" : ""}>-- Nenhum (Slot Vazio / Desativado) --</option>` + itemsCache.map((it) => `<option value="${escapeHtml(it.id)}" ${it.id === d.item_id ? "selected" : ""}>${escapeHtml(it.name)}</option>`).join("");
      row.innerHTML = `
        <select class="drop-item-sel" style="flex: 2; font-size: 0.75rem; background: #221a12; color: #ecc94b; border: 1px solid #705335; border-radius: 4px; padding: 2px;">
          ${itemOptions}
        </select>
        <span style="font-size: 0.72rem; color: #a89f91;">Chance:</span>
        <input type="number" class="drop-chance-inp" value="${d.drop_chance_percent || 50}" min="0" max="100" step="0.01" style="width: 56px; font-size: 0.75rem; background: #221a12; color: #ecc94b; border: 1px solid #705335; border-radius: 4px; padding: 2px;">%
        <span style="font-size: 0.72rem; color: #a89f91;">Qtd:</span>
        <input type="number" class="drop-min-inp" value="${d.min_quantity || 1}" min="1" style="width: 58px; font-size: 0.75rem; background: #221a12; color: #ecc94b; border: 1px solid #705335; border-radius: 4px; padding: 2px;">
        <span>-</span>
        <input type="number" class="drop-max-inp" value="${d.max_quantity || 1}" min="1" style="width: 58px; font-size: 0.75rem; background: #221a12; color: #ecc94b; border: 1px solid #705335; border-radius: 4px; padding: 2px;">
        <button type="button" class="btn-micro danger" style="padding: 2px 6px; font-size: 0.7rem;" title="Remover Drop">✕</button>
      `;

      row.querySelector(".drop-item-sel").onchange = (e) => d.item_id = e.target.value;
      row.querySelector(".drop-chance-inp").onchange = (e) => d.drop_chance_percent = parseFloat(e.target.value);
      row.querySelector(".drop-min-inp").onchange = (e) => d.min_quantity = parseInt(e.target.value, 10);
      row.querySelector(".drop-max-inp").onchange = (e) => d.max_quantity = parseInt(e.target.value, 10);
      row.querySelector(".btn-micro.danger").onclick = async () => {
        if (d.id) {
          await fetch(`/api/admin/loot-tables/${d.id}`, { method: "DELETE", headers: getHeaders() });
        }
        currentMonsterDrops.splice(idx, 1);
        renderMonsterDrops();
      };
      container.appendChild(row);
    });
  }

  document.getElementById("btn-add-monster-drop")?.addEventListener("click", () => {
    const defaultItem = itemsCache.length > 0 ? itemsCache[0].id : "item_gold";
    currentMonsterDrops.push({
      monster_id: document.getElementById("m-id").value,
      item_id: defaultItem,
      drop_chance_percent: 50.0,
      min_quantity: 1,
      max_quantity: 1
    });
    renderMonsterDrops();
  });

  // =========================================================================
  // SISTEMA DE PREVIEW ANIMADO E UPLOAD DE SPRITE DO MONSTRO (ANDANDO 4-DIR)
  // =========================================================================
  let monsterWalkAnimTimer = null;
  let monsterWalkFrame = 0;
  let monsterWalkDir = 0; // 0=down, 1=left, 2=right, 3=up
  let monsterWalkImg = new Image();

  function updateMonsterWalkPreview() {
    const spriteKey = document.getElementById("m-sprite")?.value;
    if (!spriteKey || spriteKey === "none") {
      const canvas = document.getElementById("monster-walk-preview-canvas");
      if (canvas) {
        const ctx = canvas.getContext("2d");
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = "#a0aec0";
        ctx.font = "10px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("Sem Gráfico", canvas.width / 2, canvas.height / 2);
      }
      return;
    }

    const spriteObj = spritesCache.find(s => s.key === spriteKey);
    const spriteUrl = spriteObj?.url || `/sprites_padronizados/${spriteKey}.png`;

    monsterWalkImg = new Image();
    monsterWalkImg.crossOrigin = "anonymous";
    monsterWalkImg.onload = () => {
      startMonsterWalkAnim();
    };
    monsterWalkImg.src = spriteUrl;
  }

  function startMonsterWalkAnim() {
    if (monsterWalkAnimTimer) clearInterval(monsterWalkAnimTimer);
    monsterWalkFrame = 0;
    const speedMs = parseInt(document.getElementById("m-walk-speed")?.value, 10) || 180;
    monsterWalkAnimTimer = setInterval(renderMonsterWalkFrame, speedMs);
  }

  function renderMonsterWalkFrame() {
    const canvas = document.getElementById("monster-walk-preview-canvas");
    if (!canvas || !monsterWalkImg.complete || !monsterWalkImg.width) return;
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const w = monsterWalkImg.width;
    const h = monsterWalkImg.height;

    // Detecção Inteligente de Padrão RPG Maker (VX Ace vs MV vs 8 Chars):
    const is12x8 = (w === 384 && h === 256) || (w === 576 && h === 384) || (w % 12 === 0 && h % 8 === 0 && Math.abs((w / 12) - (h / 8)) < 4 && w >= 288);
    const is3x4 = is12x8 ? false : ((w === 96 && h === 128) || (w === 144 && h === 192) || (w % 3 === 0 && h % 4 === 0 && Math.abs((w / 3) - (h / 4)) < 4));

    let cols = 3;
    let rows = 4;
    let charOffsetCol = 0;
    let charOffsetRow = 0;
    let formatLabel = "VX Ace 3x4 (32x32px)";

    if (is12x8) {
      cols = 12;
      rows = 8;
      const charIndex = parseInt(document.getElementById("m-char-index")?.value || "0", 10);
      charOffsetCol = (charIndex % 4) * 3;
      charOffsetRow = Math.floor(charIndex / 4) * 4;
      formatLabel = `Folha 8-Chars (Monstro ${charIndex + 1})`;
      const charGridCont = document.getElementById("monster-char-index-container");
      if (charGridCont) charGridCont.style.display = "block";
    } else {
      const charGridCont = document.getElementById("monster-char-index-container");
      if (charGridCont) charGridCont.style.display = "none";
      if (!is3x4 && w % 4 === 0 && h % 4 === 0) {
        cols = 4;
        rows = 4;
        formatLabel = "Grid 4x4 (Custom)";
      } else {
        cols = 3;
        rows = 4;
        formatLabel = (w === 96 || (w / 3) === 32) ? "RPG Maker VX Ace (32x32px)" : "RPG Maker MV (48x48px)";
      }
    }

    const fw = Math.floor(w / cols);
    const fh = Math.floor(h / rows);

    let colIdx = 0;
    if (cols === 3 || is12x8) {
      const pingPong = [0, 1, 2, 1];
      colIdx = pingPong[monsterWalkFrame % 4];
    } else {
      colIdx = monsterWalkFrame % cols;
    }

    const sx = (charOffsetCol + colIdx) * fw;
    const sy = (charOffsetRow + (monsterWalkDir % rows)) * fh;

    const scale = Math.min(canvas.width / fw, canvas.height / fh) * 0.92;
    const dw = Math.round(fw * scale);
    const dh = Math.round(fh * scale);
    const dx = Math.round((canvas.width - dw) / 2);
    const dy = Math.round((canvas.height - dh) / 2);

    ctx.drawImage(monsterWalkImg, sx, sy, fw, fh, dx, dy, dw, dh);
    monsterWalkFrame++;

    const statusEl = document.getElementById("monster-preview-status");
    if (statusEl) statusEl.textContent = formatLabel;
  }

  // Controles de Direção do Preview
  document.querySelectorAll(".btn-walk-dir").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".btn-walk-dir").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      monsterWalkDir = parseInt(btn.dataset.dir || "0", 10);
    });
  });

  // Upload Direto de Sprite do Monstro (.PNG / .WEBP)
  const btnUploadMonster = document.getElementById("btn-upload-monster-sprite");
  const inputUploadMonster = document.getElementById("input-upload-monster-sprite");
  const previewBoxMonster = document.getElementById("monster-walk-preview-box");

  // Modal Seletor de Personagem (Folha RPG Maker com 8 personagens)
  function openRpgMaker8CharModal(img, onSelectChar) {
    const modal = document.getElementById("modal-select-rpgmaker-char");
    const grid = document.getElementById("rpgmaker-8char-selector-grid");
    if (!modal || !grid) return;
    grid.innerHTML = "";

    const fw = Math.floor(img.width / 12);
    const fh = Math.floor(img.height / 8);

    for (let i = 0; i < 8; i++) {
      const colOffset = (i % 4) * 3;
      const rowOffset = Math.floor(i / 4) * 4;

      const cell = document.createElement("div");
      cell.style.cssText = "display: flex; flex-direction: column; align-items: center; gap: 4px; background: #1a140f; border: 1.5px solid #5a422d; border-radius: 4px; padding: 6px; cursor: pointer; transition: all 0.2s;";

      const cvs = document.createElement("canvas");
      cvs.width = fw;
      cvs.height = fh;
      const ctx = cvs.getContext("2d");
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, (colOffset + 1) * fw, rowOffset * fh, fw, fh, 0, 0, fw, fh);

      cell.innerHTML = `<span style="font-size: 0.72rem; color: #ecc94b; font-weight: bold;">Herói/Monstro #${i + 1}</span>`;
      cell.prepend(cvs);

      cell.onmouseenter = () => { cell.style.borderColor = "#ffd700"; cell.style.background = "#2b1f14"; };
      cell.onmouseleave = () => { cell.style.borderColor = "#5a422d"; cell.style.background = "#1a140f"; };
      cell.onclick = () => {
        modal.classList.add("hidden");
        modal.style.display = "none";
        onSelectChar(i);
      };

      grid.appendChild(cell);
    }

    modal.classList.remove("hidden");
    modal.style.display = "flex";
  }

  const closeCharModal = () => {
    const modal = document.getElementById("modal-select-rpgmaker-char");
    if (modal) {
      modal.classList.add("hidden");
      modal.style.display = "none";
    }
  };
  document.getElementById("btn-close-char-modal")?.addEventListener("click", closeCharModal);
  document.getElementById("btn-cancel-char-modal")?.addEventListener("click", closeCharModal);

  async function uploadMonsterSpriteSheet(cleanKey, base64Data, cols, rows, fw, fh, pattern, charIndex = 0) {
    try {
      const res = await fetch("/api/admin/sprites/upload", {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({
          key: cleanKey,
          base64Data,
          cols,
          rows,
          frame_w: fw,
          frame_h: fh,
          pattern,
          scale: 1.0,
          category: "monster"
        })
      });
      const data = await res.json();
      if (data.ok) {
        showToast(`Sprite '${cleanKey}' enviado com sucesso!`, "success");
        await loadSpritesLibrary();
        const spriteSel = document.getElementById("m-sprite");
        if (spriteSel) spriteSel.value = cleanKey;
        const charIdxInp = document.getElementById("m-char-index");
        if (charIdxInp) charIdxInp.value = String(charIndex);
        const fwInp = document.getElementById("m-frame-w");
        const fhInp = document.getElementById("m-frame-h");
        if (fwInp) fwInp.value = fw;
        if (fhInp) fhInp.value = fh;
        updateMonsterWalkPreview();
      } else {
        showToast("Erro ao enviar sprite: " + data.error, "error");
      }
    } catch (err) {
      showToast("Erro de rede no upload: " + err.message, "error");
    }
  }

  btnUploadMonster?.addEventListener("click", () => inputUploadMonster?.click());
  previewBoxMonster?.addEventListener("click", () => inputUploadMonster?.click());

  inputUploadMonster?.addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (rev) => {
      const base64Data = rev.target.result;
      const cleanKey = "m_" + file.name.replace(/\.[^/.]+$/, "").toLowerCase().replace(/[^a-z0-9_]/g, "_");

      const img = new Image();
      img.onload = async () => {
        const w = img.width;
        const h = img.height;
        let cols = 4, rows = 4, pattern = "4x4";
        if (w === 384 || (w / 12 === h / 8)) {
          cols = 12; rows = 8; pattern = "8chars_12x8";
        } else if (w === 96 || (w / 3 === h / 4)) {
          cols = 3; rows = 4; pattern = "3x4";
        }
        const fw = Math.floor(w / cols);
        const fh = Math.floor(h / rows);

        if (cols === 12 && rows === 8) {
          openRpgMaker8CharModal(img, (selectedCharIdx) => {
            uploadMonsterSpriteSheet(cleanKey, base64Data, cols, rows, fw, fh, pattern, selectedCharIdx);
          });
        } else {
          uploadMonsterSpriteSheet(cleanKey, base64Data, cols, rows, fw, fh, pattern, 0);
        }
      };
      img.src = base64Data;
    };
    reader.readAsDataURL(file);
  });

  document.getElementById("m-sprite")?.addEventListener("change", updateMonsterWalkPreview);
  document.getElementById("m-char-index")?.addEventListener("change", updateMonsterWalkPreview);
  document.getElementById("m-walk-speed")?.addEventListener("change", startMonsterWalkAnim);

  // Botão + Novo Monstro
  document.getElementById("btn-new-monster")?.addEventListener("click", () => {
    const newId = "m_" + Date.now().toString().slice(-6);
    document.getElementById("m-id").value = newId;
    document.getElementById("m-code").value = "novo_monstro";
    document.getElementById("m-name").value = "Novo Monstro";
    const titleEl = document.getElementById("monster-editor-title");
    if (titleEl) titleEl.textContent = "Criar Novo Monstro (Cadastrar)";
    document.querySelectorAll("#monsters-list .entity-item").forEach(el => el.classList.remove("active"));
    document.getElementById("m-type").value = "necrophage";
    document.getElementById("m-behavior").value = "aggressive";
    document.getElementById("m-scale").value = "0.34";
    if (document.getElementById("m-scale-slider")) document.getElementById("m-scale-slider").value = "0.34";
    if (document.getElementById("m-scale-val")) document.getElementById("m-scale-val").innerText = "0.34";
    document.getElementById("m-hp").value = "150";
    document.getElementById("m-attack").value = "20";
    document.getElementById("m-defense").value = "5";
    document.getElementById("m-speed").value = "65";
    document.getElementById("m-aggro").value = "160";
    document.getElementById("m-range").value = "35";
    document.getElementById("m-cooldown").value = "1400";
    document.getElementById("m-exp").value = "30";
    if (document.getElementById("m-level")) document.getElementById("m-level").value = "1";
    document.getElementById("m-icon").value = "/assets/icons/it_brain.png";
    const iconImg = document.getElementById("m-icon-preview-img");
    if (iconImg) iconImg.src = "/assets/icons/it_brain.png";

    if (document.getElementById("monster-special-behaviors-json")) {
      document.getElementById("monster-special-behaviors-json").value = "";
    }

    const pane = document.querySelector("#tab-monsters .editor-pane");
    if (pane) {
      pane.scrollTop = 0;
      pane.scrollTo({ top: 0, behavior: "smooth" });
    }
    const uploadBtn = document.getElementById("btn-upload-monster-sprite");
    if (uploadBtn) {
      uploadBtn.scrollIntoView({ behavior: "smooth", block: "center" });
      uploadBtn.style.transform = "scale(1.05)";
      uploadBtn.style.transition = "transform 0.3s ease";
      setTimeout(() => uploadBtn.style.transform = "scale(1)", 600);
    }
    showToast("Novo monstro pronto! Use o botão verde acima para carregar o sprite andando.", "info");
  });

  // Botões de rolagem da barra de abas inferior
  document.getElementById("btn-tabs-scroll-left")?.addEventListener("click", () => {
    const bar = document.getElementById("main-engine-tabs-bar");
    if (bar) bar.scrollBy({ left: -220, behavior: "smooth" });
  });
  document.getElementById("btn-tabs-scroll-right")?.addEventListener("click", () => {
    const bar = document.getElementById("main-engine-tabs-bar");
    if (bar) bar.scrollBy({ left: 220, behavior: "smooth" });
  });

  function populateMonsterForm(m) {
    const pane = document.querySelector("#tab-monsters .editor-pane");
    if (pane) pane.scrollTop = 0;

    document.getElementById("m-id").value = m.id;
    document.getElementById("m-code").value = m.code;
    document.getElementById("m-name").value = m.name;
    const elLevel = document.getElementById("m-level");
    if (elLevel) elLevel.value = m.level || 1;
    const elType = document.getElementById("m-type");
    if (elType) {
      const tVal = m.type || "beast";
      if (tVal && !Array.from(elType.options).some((o) => o.value === tVal)) {
        const opt = document.createElement("option");
        opt.value = tVal;
        opt.textContent = tVal;
        elType.appendChild(opt);
      }
      elType.value = tVal;
    }
    document.getElementById("m-behavior").value = m.behavior || "passive";
    const mSc = m.scale || 0.34;
    document.getElementById("m-scale").value = mSc;
    if (document.getElementById("m-scale-slider")) document.getElementById("m-scale-slider").value = mSc;
    if (document.getElementById("m-scale-val")) document.getElementById("m-scale-val").innerText = mSc;
    document.getElementById("m-hp").value = m.max_hp;
    document.getElementById("m-attack").value = m.attack_power;
    document.getElementById("m-defense").value = m.defense;
    if (document.getElementById("m-magic-attack")) document.getElementById("m-magic-attack").value = m.magic_attack ?? 15;
    if (document.getElementById("m-magic-defense")) document.getElementById("m-magic-defense").value = m.magic_defense ?? 8;
    if (document.getElementById("m-crit-resistance")) document.getElementById("m-crit-resistance").value = m.crit_resistance ?? 5;
    if (document.getElementById("m-debuff-resistance")) document.getElementById("m-debuff-resistance").value = m.debuff_resistance ?? 5;
    document.getElementById("m-speed").value = m.move_speed;
    document.getElementById("m-aggro").value = m.aggro_radius;
    document.getElementById("m-range").value = m.attack_range;
    const cdVal = m.attack_cooldown_ms || 1400;
    document.getElementById("m-cooldown").value = cdVal;
    const cdSec = document.getElementById("m-cooldown-sec");
    if (cdSec) cdSec.value = (cdVal / 1000).toFixed(1);

    const respVal = m.respawn_time || 30000;
    const mResp = document.getElementById("m-respawn");
    if (mResp) mResp.value = respVal;
    const respSec = document.getElementById("m-respawn-sec");
    if (respSec) respSec.value = Math.round(respVal / 1000);

    document.getElementById("m-exp").value = m.exp_reward;
    document.getElementById("m-sprite").value = m.sprite_key;
    document.getElementById("m-icon").value = m.icon_url || "";
    const iconImg = document.getElementById("m-icon-preview-img");
    if (iconImg) iconImg.src = m.icon_url || "/assets/icons/it_brain.png";
    updateMonsterScaleComparator();
    
    const debType = document.getElementById("m-debuff-type");
    if (debType) debType.value = m.debuff_type || "none";
    const debChance = document.getElementById("m-debuff-chance");
    if (debChance) debChance.value = m.debuff_chance || 0;
    const debDur = document.getElementById("m-debuff-duration");
    if (debDur) debDur.value = m.debuff_duration || 3;

    // Habilidades Especiais da Criatura (Fórmulas RPG Maker)
    let s1 = {};
    let s2 = {};
    try {
      if (m.skills) {
        const parsed = typeof m.skills === "string" ? JSON.parse(m.skills) : m.skills;
        s1 = parsed.skill1 || parsed[0] || {};
        s2 = parsed.skill2 || parsed[1] || {};
      }
    } catch(e) {}

    const elS1Name = document.getElementById("m-skill1-name");
    if (elS1Name) elS1Name.value = s1.name || "Investida Feroz";
    const elS1Formula = document.getElementById("m-skill1-formula");
    if (elS1Formula) elS1Formula.value = s1.formula || "a.atk * 1.5 - b.def";
    const elS1Cd = document.getElementById("m-skill1-cooldown");
    if (elS1Cd) elS1Cd.value = s1.cooldown_ms || 3000;
    const elS1Range = document.getElementById("m-skill1-range");
    if (elS1Range) elS1Range.value = s1.range || 60;
    const elS1Vfx = document.getElementById("m-skill1-vfx");
    if (elS1Vfx) elS1Vfx.value = s1.vfx_anim || "slash";
    const elS1Status = document.getElementById("m-skill1-status");
    if (elS1Status) elS1Status.value = s1.status_effect || "none";

    const elS2Name = document.getElementById("m-skill2-name");
    if (elS2Name) elS2Name.value = s2.name || (m.scale >= 1.5 ? "Explosão Devastadora" : "Ataque Pesado");
    const elS2Formula = document.getElementById("m-skill2-formula");
    if (elS2Formula) elS2Formula.value = s2.formula || "a.atk * 2.2 - b.def * 0.5";
    const elS2Cd = document.getElementById("m-skill2-cooldown");
    if (elS2Cd) elS2Cd.value = s2.cooldown_ms || 8000;
    const elS2Range = document.getElementById("m-skill2-range");
    if (elS2Range) elS2Range.value = s2.range || 120;
    const elS2Vfx = document.getElementById("m-skill2-vfx");
    if (elS2Vfx) elS2Vfx.value = s2.vfx_anim || "heavy_slash";
    const elS2Status = document.getElementById("m-skill2-status");
    if (elS2Status) elS2Status.value = s2.status_effect || "none";

    const elSpecial = document.getElementById("monster-special-behaviors-json");
    if (elSpecial) {
      if (m.special_behaviors) {
        try {
          const parsedSb = typeof m.special_behaviors === "string" ? JSON.parse(m.special_behaviors) : m.special_behaviors;
          elSpecial.value = JSON.stringify(parsedSb, null, 2);
        } catch (e) {
          elSpecial.value = m.special_behaviors;
        }
      } else {
        elSpecial.value = "";
      }
    }

    loadDropsForMonster(m.id);
    updateMonsterWalkPreview();
  }

  // =========================================================================
  // ⚡ 1. PRÉ-CONFIGURAÇÕES DE ARQUÉTIPOS DE IA (FRACO, NORMAL, FORTE, BOSS, WORLD BOSS)
  // =========================================================================
  const applyMonsterArchetypePreset = (presetKey) => {
    const presets = {
      weak: {
        level: 1, hp: 90, attack: 12, defense: 3, speed: 55, aggro: 120, range: 35, cooldown: 1600,
        exp: 15, scale: 0.85, behavior: "passive", nameTag: "Lacaio Fraco",
        s1: { name: "Mordiscada Rápida", formula: "a.atk * 1.1 - b.def", cd: 3000, range: 40, vfx: "bite", status: "none" },
        s2: { name: "Arranhão", formula: "a.atk * 1.3 - b.def", cd: 6000, range: 40, vfx: "claw", status: "none" }
      },
      normal: {
        level: 5, hp: 240, attack: 25, defense: 8, speed: 65, aggro: 160, range: 35, cooldown: 1400,
        exp: 45, scale: 1.0, behavior: "passive", nameTag: "Criatura Selvagem",
        s1: { name: "Investida Feroz", formula: "a.atk * 1.5 - b.def", cd: 3500, range: 60, vfx: "thrust", status: "none" },
        s2: { name: "Golpe Dilacerante", formula: "a.atk * 1.8 - b.def * 0.7", cd: 7000, range: 60, vfx: "heavy_slash", status: "bleed" }
      },
      strong: {
        level: 12, hp: 680, attack: 55, defense: 18, speed: 75, aggro: 220, range: 45, cooldown: 1200,
        exp: 140, scale: 1.25, behavior: "pack_hunter", nameTag: "Elite em Bando",
        s1: { name: "Dilaceração Cruel", formula: "a.atk * 1.7 - b.def * 0.8", cd: 2800, range: 60, vfx: "claw", status: "bleed" },
        s2: { name: "Uivo Ameaçador de Bando", formula: "a.atk * 2.0 - b.def * 0.5", cd: 8000, range: 120, vfx: "whirl", status: "stun" }
      },
      boss: {
        level: 25, hp: 2900, attack: 115, defense: 36, speed: 85, aggro: 320, range: 60, cooldown: 1000,
        exp: 750, scale: 1.8, behavior: "aggressive", nameTag: "Chefe de Área",
        s1: { name: "Golpe Demolidor de Solo", formula: "a.atk * 1.9 - b.def * 0.6", cd: 3000, range: 80, vfx: "smash", status: "stun" },
        s2: { name: "Explosão Sísmica Catastrófica", formula: "a.atk * 2.8 - b.def * 0.4", cd: 9000, range: 160, vfx: "earthquake", status: "burn" }
      },
      worldboss: {
        level: 50, hp: 14000, attack: 240, defense: 70, speed: 95, aggro: 450, range: 90, cooldown: 800,
        exp: 3500, scale: 2.4, behavior: "world_boss_phases", nameTag: "Boss Mundial Supremo",
        s1: { name: "Vórtice Dimensional Aniquilador", formula: "a.atk * 2.4 - b.def * 0.3", cd: 2500, range: 120, vfx: "whirl", status: "bleed" },
        s2: { name: "Cataclismo de Fogo & Gelo", formula: "a.atk * 3.5 - b.mdf * 0.2", cd: 10000, range: 240, vfx: "fire", status: "burn" }
      }
    };

    const p = presets[presetKey];
    if (!p) return;

    if (document.getElementById("m-level")) document.getElementById("m-level").value = p.level;
    document.getElementById("m-hp").value = p.hp;
    document.getElementById("m-attack").value = p.attack;
    document.getElementById("m-defense").value = p.defense;
    document.getElementById("m-speed").value = p.speed;
    document.getElementById("m-aggro").value = p.aggro;
    document.getElementById("m-range").value = p.range;
    document.getElementById("m-cooldown").value = p.cooldown;
    document.getElementById("m-exp").value = p.exp;
    document.getElementById("m-scale").value = p.scale;
    if (document.getElementById("m-scale-slider")) document.getElementById("m-scale-slider").value = p.scale;
    if (document.getElementById("m-scale-val")) document.getElementById("m-scale-val").innerText = p.scale;
    document.getElementById("m-behavior").value = p.behavior;

    const elS1Name = document.getElementById("m-skill1-name");
    if (elS1Name) elS1Name.value = p.s1.name;
    const elS1Formula = document.getElementById("m-skill1-formula");
    if (elS1Formula) elS1Formula.value = p.s1.formula;
    const elS1Cd = document.getElementById("m-skill1-cooldown");
    if (elS1Cd) elS1Cd.value = p.s1.cd;
    const elS1Range = document.getElementById("m-skill1-range");
    if (elS1Range) elS1Range.value = p.s1.range;
    const elS1Vfx = document.getElementById("m-skill1-vfx");
    if (elS1Vfx) elS1Vfx.value = p.s1.vfx;
    const elS1Status = document.getElementById("m-skill1-status");
    if (elS1Status) elS1Status.value = p.s1.status;

    const elS2Name = document.getElementById("m-skill2-name");
    if (elS2Name) elS2Name.value = p.s2.name;
    const elS2Formula = document.getElementById("m-skill2-formula");
    if (elS2Formula) elS2Formula.value = p.s2.formula;
    const elS2Cd = document.getElementById("m-skill2-cooldown");
    if (elS2Cd) elS2Cd.value = p.s2.cd;
    const elS2Range = document.getElementById("m-skill2-range");
    if (elS2Range) elS2Range.value = p.s2.range;
    const elS2Vfx = document.getElementById("m-skill2-vfx");
    if (elS2Vfx) elS2Vfx.value = p.s2.vfx;
    const elS2Status = document.getElementById("m-skill2-status");
    if (elS2Status) elS2Status.value = p.s2.status;

    showToast(`Preset aplicado: "${p.nameTag}" (LV ${p.level}, HP ${p.hp}, ATK ${p.attack})!`, "success");
    document.getElementById("btn-simulate-monster-combat")?.click();
  };

  document.getElementById("btn-preset-weak")?.addEventListener("click", () => applyMonsterArchetypePreset("weak"));
  document.getElementById("btn-preset-normal")?.addEventListener("click", () => applyMonsterArchetypePreset("normal"));
  document.getElementById("btn-preset-strong")?.addEventListener("click", () => applyMonsterArchetypePreset("strong"));
  document.getElementById("btn-preset-boss")?.addEventListener("click", () => applyMonsterArchetypePreset("boss"));
  document.getElementById("btn-preset-worldboss")?.addEventListener("click", () => applyMonsterArchetypePreset("worldboss"));

  // =========================================================================
  // ⚔️ 3. PRESETS RÁPIDOS DE HABILIDADES DE IA DE CRIATURA
  // =========================================================================
  document.querySelectorAll(".btn-monster-skill-preset").forEach(btn => {
    btn.addEventListener("click", () => {
      const type = btn.dataset.preset;
      const skillPresets = {
        bite: { slot: 1, name: "Mordida Feroz", formula: "a.atk * 1.4 - b.def", cd: 2500, range: 40, vfx: "bite", status: "none" },
        charge: { slot: 1, name: "Investida Atordoante", formula: "a.atk * 1.6 - b.def", cd: 4500, range: 110, vfx: "thrust", status: "stun" },
        bleed: { slot: 1, name: "Corte Dilacerante", formula: "a.atk * 1.5 - b.def", cd: 3000, range: 50, vfx: "claw", status: "bleed" },
        howl: { slot: 1, name: "Uivo de Bando", formula: "a.atk * 0.8", cd: 7500, range: 200, vfx: "whirl", status: "none" },
        poison: { slot: 1, name: "Sopro Venenoso", formula: "a.atk * 1.3 - b.mdf", cd: 4000, range: 90, vfx: "poison", status: "poison" },
        drain: { slot: 1, name: "Drenar Vida", formula: "a.atk * 1.8 - b.def * 0.5", cd: 5000, range: 45, vfx: "drain", status: "bleed" },
        fire: { slot: 2, name: "Chamas Vorazes", formula: "a.atk * 2.4 - b.mdf * 0.4", cd: 7000, range: 130, vfx: "fire", status: "burn" },
        freeze: { slot: 2, name: "Geada Paralisante", formula: "a.atk * 2.0 - b.mdf * 0.5", cd: 8000, range: 100, vfx: "ice", status: "freeze" }
      };

      const p = skillPresets[type];
      if (!p) return;

      const prefix = p.slot === 1 ? "m-skill1" : "m-skill2";
      if (document.getElementById(`${prefix}-name`)) document.getElementById(`${prefix}-name`).value = p.name;
      if (document.getElementById(`${prefix}-formula`)) document.getElementById(`${prefix}-formula`).value = p.formula;
      if (document.getElementById(`${prefix}-cooldown`)) document.getElementById(`${prefix}-cooldown`).value = p.cd;
      if (document.getElementById(`${prefix}-range`)) document.getElementById(`${prefix}-range`).value = p.range;
      if (document.getElementById(`${prefix}-vfx`)) document.getElementById(`${prefix}-vfx`).value = p.vfx;
      if (document.getElementById(`${prefix}-status`)) document.getElementById(`${prefix}-status`).value = p.status;

      showToast(`Habilidade ${p.slot} preenchida com preset "${p.name}"!`, "success");
    });
  });

  document.getElementById("btn-simulate-monster-combat")?.addEventListener("click", () => {
    const mHp = parseInt(document.getElementById("m-hp").value, 10) || 150;
    const mAtk = parseInt(document.getElementById("m-attack").value, 10) || 20;
    const mDef = parseInt(document.getElementById("m-defense").value, 10) || 6;
    const mCd = parseInt(document.getElementById("m-cooldown").value, 10) || 1400;

    // Aventureiro nível 3 padrão (HP: 480, ATK: 48, DEF: 22, ATK_CD: 800ms)
    const pAtk = 48, pDef = 22, pAtkCd = 800, pMaxHp = 480;
    const pDmgPerHit = Math.max(1, pAtk - mDef);
    const pHitsToKill = Math.ceil(mHp / pDmgPerHit);
    const ttkSeconds = ((pHitsToKill * pAtkCd) / 1000).toFixed(1);

    const mDmgPerHit = Math.max(1, mAtk - pDef);
    const mHitsDuringFight = Math.floor((pHitsToKill * pAtkCd) / mCd);
    const totalDmgTaken = mHitsDuringFight * mDmgPerHit;
    const playerRemainingHp = Math.max(0, pMaxHp - totalDmgTaken);

    let rating = "🟢 Fácil (Iniciante)";
    if (totalDmgTaken >= pMaxHp * 0.75) rating = "🔴 Letal / Nível de Chefe";
    else if (totalDmgTaken >= pMaxHp * 0.35) rating = "🟡 Desafiador (Equilibrado)";

    const resEl = document.getElementById("monster-sim-results");
    if (resEl) {
      resEl.innerHTML = `
        <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap: 6px; margin-top: 4px; background:#1e1812; padding:8px; border-radius:4px; border:1px solid #705335;">
          <div><b>Dano Player/Golpe:</b> <span style="color:#ecc94b;">${pDmgPerHit}</span></div>
          <div><b>Golpes p/ Abate:</b> <span style="color:#ecc94b;">${pHitsToKill} hits</span></div>
          <div><b>Tempo de Abate (TTK):</b> <span style="color:#ecc94b;">${ttkSeconds}s</span></div>
          <div><b>Dano Total Sofrido:</b> <span style="color:#e53e3e;">${totalDmgTaken} HP</span></div>
          <div><b>HP Restante Player:</b> <span style="color:#48bb78;">${playerRemainingHp} / ${pMaxHp}</span></div>
          <div><b>Classificação:</b> <b>${rating}</b></div>
        </div>
      `;
    }
  });

  document.getElementById("monster-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const saveBtns = Array.from(document.querySelectorAll('button[type="submit"][form="monster-form"], #monster-form button[type="submit"]'));
    saveBtns.forEach(b => { b._origText = b.textContent; b.disabled = true; b.textContent = "⏳ Salvando..."; });
    try {
      const parseNum = (v, fb = 0) => {
        const n = parseFloat(String(v ?? "").replace(",", "."));
        return Number.isFinite(n) ? n : fb;
      };
      const rawName = (document.getElementById("m-name")?.value || "").trim();
      if (!rawName) {
        showToast("❌ Erro ao salvar: Informe o nome do monstro.", "error");
        return;
      }
      const slugCode = rawName.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "") || "monstro";
      const rawId = (document.getElementById("m-id")?.value || "").trim() || `m_${slugCode}`;
      const rawCode = (document.getElementById("m-code")?.value || "").trim() || rawId;
      const rawType = (document.getElementById("m-type")?.value || "").trim() || "Feras";
      const rawScale = parseNum(document.getElementById("m-scale")?.value, NaN);
      const safeScale = Number.isFinite(rawScale) && rawScale >= 0.05 ? rawScale : 0.34;
      const prevMon = (monstersCache || []).find((x) => x.id === rawId);
      const computedBoss = (safeScale >= 0.48 || document.getElementById("m-behavior")?.value === "world_boss_phases" || prevMon?.is_boss) ? 1 : 0;

      const payload = {
        id: rawId,
        code: rawCode,
        name: rawName || rawCode,
        level: Math.max(1, parseInt(document.getElementById("m-level")?.value || "1", 10) || 1),
        type: rawType,
        behavior: document.getElementById("m-behavior")?.value || "passive",
        scale: safeScale,
        is_boss: computedBoss,
        max_hp: Math.max(1, parseInt(document.getElementById("m-hp")?.value || "100", 10) || 100),
        attack_power: Math.max(0, parseInt(document.getElementById("m-attack")?.value || "10", 10) || 0),
        defense: Math.max(0, parseInt(document.getElementById("m-defense")?.value || "5", 10) || 0),
        magic_attack: Math.max(0, parseInt(document.getElementById("m-magic-attack")?.value || "15", 10) || 0),
        magic_defense: Math.max(0, parseInt(document.getElementById("m-magic-defense")?.value || "8", 10) || 0),
        crit_resistance: Math.max(0, parseFloat(document.getElementById("m-crit-resistance")?.value || "5") || 0),
        debuff_resistance: Math.max(0, parseFloat(document.getElementById("m-debuff-resistance")?.value || "5") || 0),
        move_speed: Math.max(0, parseInt(document.getElementById("m-speed")?.value || "70", 10) || 70),
        aggro_radius: Math.max(0, parseInt(document.getElementById("m-aggro")?.value || "200", 10) || 200),
        attack_range: Math.max(0, parseInt(document.getElementById("m-range")?.value || "55", 10) || 55),
        attack_cooldown_ms: Math.max(100, parseInt(document.getElementById("m-cooldown")?.value || "1400", 10) || 1400),
        exp_reward: Math.max(0, parseInt(document.getElementById("m-exp")?.value || "25", 10) || 0),
        sprite_key: document.getElementById("m-sprite")?.value || "",
        icon_url: document.getElementById("m-icon")?.value || "",
        debuff_type: document.getElementById("m-debuff-type")?.value || "none",
        debuff_chance: parseInt(document.getElementById("m-debuff-chance")?.value || "0", 10) || 0,
        debuff_duration: parseInt(document.getElementById("m-debuff-duration")?.value || "3", 10) || 3,
        skills: JSON.stringify({
          skill1: {
            name: document.getElementById("m-skill1-name")?.value || "Investida Feroz",
            formula: document.getElementById("m-skill1-formula")?.value || "a.atk * 1.5 - b.def",
            cooldown_ms: parseInt(document.getElementById("m-skill1-cooldown")?.value || "3000", 10) || 3000,
            range: parseInt(document.getElementById("m-skill1-range")?.value || "60", 10) || 60,
            vfx_anim: document.getElementById("m-skill1-vfx")?.value || "slash",
            status_effect: document.getElementById("m-skill1-status")?.value || "none"
          },
          skill2: {
            name: document.getElementById("m-skill2-name")?.value || "Ataque Pesado",
            formula: document.getElementById("m-skill2-formula")?.value || "a.atk * 2.2 - b.def * 0.5",
            cooldown_ms: parseInt(document.getElementById("m-skill2-cooldown")?.value || "8000", 10) || 8000,
            range: parseInt(document.getElementById("m-skill2-range")?.value || "120", 10) || 120,
            vfx_anim: document.getElementById("m-skill2-vfx")?.value || "heavy_slash",
            status_effect: document.getElementById("m-skill2-status")?.value || "none"
          }
        }),
        special_behaviors: document.getElementById("monster-special-behaviors-json")?.value?.trim() || null
      };

      const res = await fetch("/api/admin/monsters", {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify(payload)
      });
      const data = await res.json().catch(() => ({ ok: false, error: `HTTP ${res.status}` }));
      if (!res.ok || !data.ok) {
        showToast("❌ Erro ao salvar: " + (data.error || `HTTP ${res.status}`), "error");
        return;
      }

      for (const d of currentMonsterDrops) {
        if (!d.item_id || d.item_id === "none") continue;
        let minQ = Math.max(1, parseInt(d.min_quantity || 1, 10) || 1);
        let maxQ = Math.max(1, parseInt(d.max_quantity || minQ, 10) || 1);
        if (minQ > maxQ) [minQ, maxQ] = [maxQ, minQ];
        const dropRes = await fetch("/api/admin/loot-tables", {
          method: "POST",
          headers: getHeaders(),
          body: JSON.stringify({
            ...(d.id ? { id: String(d.id) } : {}),
            monster_id: data.id || payload.id,
            item_id: d.item_id,
            drop_chance_percent: Math.max(0, Math.min(100, parseFloat(String(d.drop_chance_percent ?? 10).replace(",", ".")) || 10)),
            min_quantity: minQ,
            max_quantity: maxQ
          })
        });
        if (!dropRes.ok) {
          const dropErr = await dropRes.json().catch(() => ({}));
          showToast(`⚠️ Monstro salvo, mas erro no drop ${d.item_id}: ${dropErr.error || dropRes.status}`, "warning");
        }
      }
      showToast("✅ Alterações salvas no banco e aplicadas ao servidor!", "success");
      await loadMonsters();
    } catch (err) {
      showToast("❌ Erro ao salvar: " + (err?.message || err), "error");
    } finally {
      saveBtns.forEach(b => { b.disabled = false; if (b._origText) b.textContent = b._origText; });
    }
  });

  const mScaleInp = document.getElementById("m-scale");
  const mScaleSlider = document.getElementById("m-scale-slider");
  const mScaleVal = document.getElementById("m-scale-val");
  if (mScaleInp && mScaleSlider) {
    mScaleSlider.addEventListener("input", (e) => {
      mScaleInp.value = e.target.value;
      if (mScaleVal) mScaleVal.innerText = e.target.value;
      updateMonsterScaleComparator();
    });
    mScaleInp.addEventListener("input", (e) => {
      mScaleSlider.value = e.target.value;
      if (mScaleVal) mScaleVal.innerText = e.target.value;
      updateMonsterScaleComparator();
    });
  }
  document.getElementById("m-sprite")?.addEventListener("input", () => updateMonsterScaleComparator());
  document.getElementById("m-name")?.addEventListener("input", () => updateMonsterScaleComparator());

  // Sincronização de Cooldown e Respawn em Segundos <-> Milissegundos
  document.getElementById("m-cooldown-sec")?.addEventListener("input", (e) => {
    const sec = parseFloat(e.target.value) || 1.4;
    const el = document.getElementById("m-cooldown");
    if (el) el.value = Math.round(sec * 1000);
  });
  document.getElementById("m-respawn-sec")?.addEventListener("input", (e) => {
    const sec = parseFloat(e.target.value) || 30;
    const el = document.getElementById("m-respawn");
    if (el) el.value = Math.round(sec * 1000);
  });

  // Exclusão de Monstro (Botões Topo e Base)
  const deleteActiveMonster = async () => {
    const id = document.getElementById("m-id")?.value;
    const name = document.getElementById("m-name")?.value || id;
    if (!id) {
      showToast("Nenhum monstro selecionado para excluir.", "warning");
      return;
    }
    if (!await customConfirm(`Tem certeza que deseja excluir permanentemente o monstro "${name}" (${id})?\nEsta ação removerá o monstro do banco de dados e todas as suas regras de loot associadas.`)) {
      return;
    }
    try {
      const res = await fetch(`/api/admin/monsters/${encodeURIComponent(id)}`, {
        method: "DELETE",
        headers: getHeaders()
      });
      const data = await res.json();
      if (data.ok) {
        showToast(`Monstro "${name}" excluído com sucesso!`, "success");
        await loadMonsters();
      } else {
        showToast("Erro ao excluir monstro: " + (data.error || "Erro desconhecido"), "error");
      }
    } catch (err) {
      showToast("Erro de rede ao excluir: " + err.message, "error");
    }
  };

  document.getElementById("btn-delete-monster")?.addEventListener("click", deleteActiveMonster);
  document.getElementById("btn-delete-monster-top")?.addEventListener("click", deleteActiveMonster);

  async function syncSkillFormSelects() {
    if (!Array.isArray(ctx.state.animationsCache) || ctx.state.animationsCache.length === 0) {
      try {
        const aRes = await fetch("/api/admin/animations", { headers: getHeaders() });
        if (aRes.ok) ctx.state.animationsCache = await aRes.json();
      } catch {}
    }
    const animSel = document.getElementById("sk-anim");
    if (animSel && Array.isArray(ctx.state.animationsCache) && ctx.state.animationsCache.length > 0) {
      const cur = animSel.value;
      animSel.innerHTML = ctx.state.animationsCache.map((a) => {
        const val = a.id.startsWith("anim_") ? a.id : `anim_${a.name || a.id}`;
        return `<option value="${escapeHtml(val)}">${escapeHtml(val)} (${escapeHtml(a.name || a.id)})</option>`;
      }).join("");
      if (cur && Array.from(animSel.options).some((o) => o.value === cur)) animSel.value = cur;
    }

    const ownerSel = document.getElementById("sk-owner-hero");
    if (ownerSel) {
      try {
        const hRes = await fetch("/api/admin/heroes", { headers: getHeaders() });
        if (hRes.ok) {
          const heroes = await hRes.json();
          const curH = ownerSel.value;
          ownerSel.innerHTML = `<option value="generic">📦 Catálogo Pronta / Sem Vínculo Fixo (generic)</option>` +
            heroes.map((h) => `<option value="${escapeHtml(h.id)}">${escapeHtml(h.name)} (${escapeHtml(h.id)})</option>`).join("");
          if (curH) ownerSel.value = curH;
        }
      } catch {}
    }
  }

  document.getElementById("btn-new-skill")?.addEventListener("click", async () => {
    await syncSkillFormSelects();
    document.getElementById("sk-id").value = `sk_custom_${Date.now().toString().slice(-5)}`;
    document.getElementById("sk-name").value = "";
    document.getElementById("sk-slot").value = 1;
    document.getElementById("sk-cost").value = 15;
    document.getElementById("sk-cd").value = 1800;
    if (document.getElementById("sk-level")) document.getElementById("sk-level").value = 1;
    document.getElementById("sk-dmg").value = 1.5;
    if (document.getElementById("sk-range")) document.getElementById("sk-range").value = 65;
    if (document.getElementById("sk-owner-hero")) document.getElementById("sk-owner-hero").value = "generic";
    if (document.getElementById("sk-formula")) document.getElementById("sk-formula").value = "a.atk * 3.5 - b.def * 1.5";
    if (document.getElementById("sk-target-mode")) document.getElementById("sk-target-mode").value = "single_enemy";
    if (document.getElementById("sk-effect-type")) document.getElementById("sk-effect-type").value = "damage";
    if (document.getElementById("sk-dur")) document.getElementById("sk-dur").value = 3000;
    document.getElementById("sk-desc").value = "";
    document.getElementById("sk-name")?.focus();
    showToast("Esboço de nova habilidade pronto! Configure e salve para disponibilizar no seletor de heróis.", "info");
  });

  async function loadSkills() {
    try {
      await syncSkillFormSelects();
      skillsCache = asArray(await apiFetch("/api/admin/skills"));
      const titleEl = document.getElementById("skills-list-title");
      if (titleEl) titleEl.textContent = `Habilidades (${skillsCache.length} Total)`;
      const list = document.getElementById("skills-list");
      if (!list) return;
      list.innerHTML = "";

      skillsCache.forEach((s) => {
        const div = document.createElement("div");
        div.className = "entity-item";
        div.innerHTML = `<span>⚔️</span> <span>[Slot ${Number(s.slot) || 1}] ${escapeHtml(s.name)} (${escapeHtml(s.hero_id)})</span>`;
        div.addEventListener("click", () => populateSkillForm(s));
        list.appendChild(div);
      });

      if (skillsCache.length > 0) populateSkillForm(skillsCache[0]);
    } catch (err) {
      console.error("[Skills] Erro ao carregar:", err);
    }
  }

  function populateSkillForm(s) {
    document.getElementById("sk-id").value = s.id;
    document.getElementById("sk-name").value = s.name;
    document.getElementById("sk-slot").value = s.slot;
    document.getElementById("sk-cost").value = s.energy_cost;
    document.getElementById("sk-cd").value = s.cooldown_ms;
    const lvlEl = document.getElementById("sk-level");
    if (lvlEl) lvlEl.value = s.required_level || 1;
    document.getElementById("sk-dmg").value = s.damage_multiplier;
    const rangeEl = document.getElementById("sk-range");
    if (rangeEl) rangeEl.value = s.range || 65;
    
    // Preset de range
    const presetEl = document.getElementById("sk-range-preset");
    if (presetEl) {
      const standardRanges = ["40", "80", "150", "250", "400", "120"];
      presetEl.value = standardRanges.includes(String(s.range)) ? String(s.range) : "custom";
    }

    const heroEl = document.getElementById("sk-owner-hero");
    if (heroEl) heroEl.value = s.hero_id || "generic";

    const formulaEl = document.getElementById("sk-formula");
    if (formulaEl) formulaEl.value = s.formula || "";
    const targetEl = document.getElementById("sk-target-mode");
    if (targetEl) targetEl.value = s.target_mode || "single_enemy";
    const effectEl = document.getElementById("sk-effect-type");
    if (effectEl) effectEl.value = s.effect_type || "damage";
    const durEl = document.getElementById("sk-dur");
    if (durEl) durEl.value = s.duration_ms || 3000;
    document.getElementById("sk-anim").value = s.animation_id || "anim_slash";
    
    const iconUrl = s.icon_url || "/assets/icons/sk_aard.png";
    document.getElementById("sk-icon").value = iconUrl;
    const iconPreview = document.getElementById("sk-icon-preview");
    if (iconPreview) iconPreview.src = iconUrl;
    const iconSelect = document.getElementById("sk-icon-select");
    if (iconSelect) iconSelect.value = iconUrl;

    document.getElementById("sk-desc").value = s.description || "";
  }

  // Interações de Habilidade
  document.getElementById("btn-toggle-formula-helper")?.addEventListener("click", () => {
    const box = document.getElementById("formula-helper-box");
    if (box) box.style.display = box.style.display === "none" ? "block" : "none";
  });

  document.querySelectorAll(".btn-formula-preset").forEach((btn) => {
    btn.addEventListener("click", () => {
      const formulaInp = document.getElementById("sk-formula");
      if (formulaInp) formulaInp.value = btn.dataset.formula;
    });
  });

  document.getElementById("sk-range-preset")?.addEventListener("change", (e) => {
    if (e.target.value !== "custom") {
      const rangeEl = document.getElementById("sk-range");
      if (rangeEl) rangeEl.value = e.target.value;
    }
  });

  document.getElementById("sk-icon-select")?.addEventListener("change", (e) => {
    const iconInp = document.getElementById("sk-icon");
    const iconPreview = document.getElementById("sk-icon-preview");
    if (iconInp) iconInp.value = e.target.value;
    if (iconPreview) iconPreview.src = e.target.value;
  });

  document.getElementById("btn-sk-ai-generate")?.addEventListener("click", async () => {
    const prompt = document.getElementById("sk-ai-prompt")?.value?.trim() || "";
    if (!prompt) return showToast("Descreva o efeito desejado para a habilidade.", "warning");
    const btn = document.getElementById("btn-sk-ai-generate");
    const origTxt = btn.textContent;
    btn.disabled = true;
    btn.textContent = "⏳ Gerando...";
    try {
      const res = await fetch("/api/admin/ai/skill-effect", {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({
          mode: "hero_skill",
          prompt,
          context: {
            id: document.getElementById("sk-id")?.value,
            name: document.getElementById("sk-name")?.value,
            hero: document.getElementById("sk-owner-hero")?.value
          }
        })
      });
      const json = await res.json();
      if (json.ok && json.data) {
        const d = json.data;
        if (d.effect_type && document.getElementById("sk-effect-type")) document.getElementById("sk-effect-type").value = d.effect_type;
        if (d.target_mode && document.getElementById("sk-target-mode")) document.getElementById("sk-target-mode").value = d.target_mode;
        if (d.formula !== undefined && document.getElementById("sk-formula")) document.getElementById("sk-formula").value = d.formula;
        if (d.damage_multiplier !== undefined && document.getElementById("sk-dmg")) document.getElementById("sk-dmg").value = d.damage_multiplier;
        if (d.energy_cost !== undefined && document.getElementById("sk-cost")) document.getElementById("sk-cost").value = d.energy_cost;
        if (d.cooldown_ms !== undefined && document.getElementById("sk-cd")) document.getElementById("sk-cd").value = d.cooldown_ms;
        if (d.range !== undefined && document.getElementById("sk-range")) document.getElementById("sk-range").value = d.range;
        if (d.duration_ms !== undefined && document.getElementById("sk-dur")) document.getElementById("sk-dur").value = d.duration_ms;
        if (d.animation_id && document.getElementById("sk-anim")) document.getElementById("sk-anim").value = d.animation_id;
        if (d.description && document.getElementById("sk-desc")) document.getElementById("sk-desc").value = d.description;
        showToast("Efeito da habilidade gerado pelo Gemini! Clique em Atualizar para salvar.", "success");
      } else {
        showToast(json.error || "Falha ao gerar efeito com Gemini.", "error");
      }
    } catch (err) {
      showToast(`Erro Gemini: ${err.message}`, "error");
    } finally {
      btn.disabled = false;
      btn.textContent = origTxt;
    }
  });

  document.getElementById("btn-mon-ai-generate")?.addEventListener("click", async () => {
    const prompt = document.getElementById("mon-ai-prompt")?.value?.trim() || "";
    if (!prompt) return showToast("Descreva o comportamento/habilidade do inimigo.", "warning");
    const btn = document.getElementById("btn-mon-ai-generate");
    const origTxt = btn.textContent;
    btn.disabled = true;
    btn.textContent = "⏳ Gerando...";
    try {
      const res = await fetch("/api/admin/ai/skill-effect", {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({
          mode: "monster_behavior",
          prompt,
          context: {
            id: document.getElementById("m-id")?.value,
            name: document.getElementById("m-name")?.value,
            level: document.getElementById("m-level")?.value
          }
        })
      });
      const json = await res.json();
      if (json.ok && json.data) {
        const el = document.getElementById("monster-special-behaviors-json");
        if (el) el.value = JSON.stringify(json.data, null, 2);
        showToast("Comportamento/efeito do inimigo gerado pelo Gemini! Salve o monstro para aplicar.", "success");
      } else {
        showToast(json.error || "Falha ao gerar efeito do inimigo.", "error");
      }
    } catch (err) {
      showToast(`Erro Gemini: ${err.message}`, "error");
    } finally {
      btn.disabled = false;
      btn.textContent = origTxt;
    }
  });

  document.getElementById("skill-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const id = (document.getElementById("sk-id").value || "").trim() || `sk_${Date.now()}`;
    const payload = {
      name: document.getElementById("sk-name").value,
      slot: parseInt(document.getElementById("sk-slot")?.value || "1", 10) || 1,
      hero_id: document.getElementById("sk-owner-hero")?.value || "generic",
      energy_cost: parseInt(document.getElementById("sk-cost").value, 10),
      cooldown_ms: parseInt(document.getElementById("sk-cd").value, 10),
      required_level: parseInt(document.getElementById("sk-level")?.value || "1", 10),
      damage_multiplier: parseFloat(document.getElementById("sk-dmg").value),
      range: parseInt(document.getElementById("sk-range")?.value || "65", 10),
      formula: document.getElementById("sk-formula")?.value || "",
      target_mode: document.getElementById("sk-target-mode")?.value || "single_enemy",
      effect_type: document.getElementById("sk-effect-type")?.value || "damage",
      duration_ms: parseInt(document.getElementById("sk-dur")?.value || "3000", 10),
      animation_id: document.getElementById("sk-anim").value,
      icon_url: document.getElementById("sk-icon").value,
      description: document.getElementById("sk-desc").value
    };

    const res = await fetch(`/api/admin/skills/${id}`, {
      method: "POST",
      headers: getHeaders(),
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (data.ok) {
      customAlert("Habilidade atualizada com sucesso!");
      await loadSkills();
    } else {
      customAlert("Erro: " + data.error);
    }
  });

  // =========================================================================
  // 10. ABA ITENS & ALQUIMIA (DATABASE F9) COM FILTROS, PAGINAÇÃO E SCRIPTS
  // =========================================================================
  let itemsCurrentPage = 1;
  const itemsPerPage = 14;
  let filteredItems = [];
  let selectedItemId = null;

  const ITEM_SCRIPT_PRESETS = {
    teleport_spawn: {
      preset_name: "Teletransporte ao Ponto de Spawn",
      switch_id: 12,
      switch_action: "on",
      variable_id: 0,
      variable_op: "none",
      variable_val: 0,
      condition_type: "none",
      condition_param: "",
      custom_script: `// 🌀 Teletransporte Imediato ao Ponto de Spawn Seguro\nplayer.teleportToSpawn();\nplayer.restoreHpPercent(50);\nplayer.restoreEnergyPercent(50);\nplayer.showNotice("🌀 As runas antigas te transportaram ao refúgio seguro!", "#63b3ed");\nswitches.set(12, true);`
    },
    switch_secret_door: {
      preset_name: "Alavanca / Chave Mágica de Portão",
      switch_id: 12,
      switch_action: "toggle",
      variable_id: 0,
      variable_op: "none",
      variable_val: 0,
      condition_type: "none",
      condition_param: "",
      custom_script: `// 🔓 Ativação de Mecanismo / Switch de Portão\nconst isOpen = switches.toggle(12);\nif (isOpen) {\n  player.showNotice("🔓 Mecanismo antigo ativado! O portão se abriu.", "#ecc94b");\n} else {\n  player.showNotice("🔒 O mecanismo rangeu e o portão se trancou.", "#a0aec0");\n}`
    },
    dungeon_key: {
      preset_name: "Chave de Masmorra com Contador de Baús",
      switch_id: 0,
      switch_action: "none",
      variable_id: 5,
      variable_op: "add",
      variable_val: 1,
      condition_type: "has_item",
      condition_param: "1",
      custom_script: `// 🗝️ Abertura de Baú Antigo / Masmorra\nvariables.add(5, 1);\nconst totalChests = variables.get(5);\nplayer.showNotice("🗝️ Fechadura arrombada! Baús abertos nesta masmorra: " + totalChests, "#ecc94b");\nplayer.addGold(Math.floor(Math.random() * 80 + 40));`
    },
    witcher_might_buff: {
      preset_name: "Bênção de Força do Bruxo (60s)",
      switch_id: 0,
      switch_action: "none",
      variable_id: 0,
      variable_op: "none",
      variable_val: 0,
      condition_type: "min_level",
      condition_param: "5",
      custom_script: `// ⚔️ Frenesi de Combate / Bênção de Força\nif (player.level < 5) {\n  player.showNotice("Nível 5 necessário para suportar o poder deste elixir!", "#e53e3e");\n  return false;\n}\nplayer.addBuff("witcher_might", 60000, { attack_bonus: 30, magic_atk_bonus: 30, crit_chance: 15 });\nplayer.showNotice("⚡ Frenesi de Bruxo Ativado (+30% Dano, +15% Crítico por 60s)!", "#ecc94b");`
    },
    purification_antidote: {
      preset_name: "Elixir de Purificação e Antídoto Total",
      switch_id: 0,
      switch_action: "none",
      variable_id: 0,
      variable_op: "none",
      variable_val: 0,
      condition_type: "none",
      condition_param: "",
      custom_script: `// 🧪 Purificação Total e Cura\nplayer.removeDebuffs(["poison", "bleed", "burn", "silence", "slow"]);\nplayer.addHp(250);\nplayer.showNotice("💚 Todos os venenos foram purificados (+250 HP)!", "#48bb78");`
    },
    tome_knowledge: {
      preset_name: "Tomo de Conhecimento Ancestral",
      switch_id: 0,
      switch_action: "none",
      variable_id: 0,
      variable_op: "none",
      variable_val: 0,
      condition_type: "none",
      condition_param: "",
      custom_script: `// 📜 Tomo de Conhecimento (+1.000 EXP)\nplayer.addExp(1000);\nplayer.showNotice("📜 Segredos arcanos foram absorvidos (+1.000 EXP)!", "#ecc94b");`
    },
    summon_wolf: {
      preset_name: "Invocador de Companheiro Lobo Fantasma",
      switch_id: 15,
      switch_action: "on",
      variable_id: 0,
      variable_op: "none",
      variable_val: 0,
      condition_type: "hero_specific",
      condition_param: "witchers",
      custom_script: `// 🐺 Invocação de Lobo Fantasma\nplayer.summonCompanion("wolf_spirit", 90000);\nswitches.set(15, true);\nplayer.showNotice("🐺 O Lobo Espectral surge das sombras para lutar ao seu lado!", "#63b3ed");`
    },
    mutagen_ascension: {
      preset_name: "Ascensão de Mutagênico Maior",
      switch_id: 0,
      switch_action: "none",
      variable_id: 8,
      variable_op: "add",
      variable_val: 5,
      condition_type: "min_level",
      condition_param: "10",
      custom_script: `// 🧬 Mutação Permanente do Bruxo\nvariables.add(8, 5);\nplayer.addPermanentStat("max_hp", 50);\nplayer.addPermanentStat("attack_power", 5);\nplayer.showNotice("🧬 Mutação completada com sucesso (+50 Vida Max, +5 Ataque)! Pontos de Mutação: " + variables.get(8), "#48bb78");`
    },
    unlock_skill_slot: {
      preset_name: "Desbloqueio de Habilidade Secreta",
      switch_id: 20,
      switch_action: "on",
      variable_id: 0,
      variable_op: "none",
      variable_val: 0,
      condition_type: "min_level",
      condition_param: "15",
      custom_script: `// ⚔️ Desbloqueio de Habilidade Rúnica Slot 7/8\nswitches.set(20, true);\nplayer.unlockSkillSlot(7);\nplayer.showNotice("🔓 O Slot 7 da sua Árvore de Habilidades foi desbloqueado permanentemente!", "#ecc94b");`
    },
    gwent_card_fusion: {
      preset_name: "Fusão de Cartas de Gwent / Desbloqueio de Herói",
      switch_id: 25,
      switch_action: "on",
      variable_id: 10,
      variable_op: "add",
      variable_val: 1,
      condition_type: "has_item",
      condition_param: "5",
      custom_script: `// 🃏 Fusão no Círculo de Poder de Gaunter O'Dimm\nif (!player.hasItemCount(item.id, 5)) {\n  player.showNotice("São necessárias 5 cópias desta Carta de Gwent para a fusão ancestral!", "#e53e3e");\n  return false;\n}\nplayer.consumeItem(item.id, 5);\nswitches.set(25, true);\nvariables.add(10, 1);\nplayer.showNotice("🃏 PACTO CELEBRADO! Novo Herói lendário desbloqueado para sua conta!", "#ecc94b");`
    },
    witcher_senses: {
      preset_name: "Sentidos de Bruxo / Visão Oculta",
      switch_id: 0,
      switch_action: "none",
      variable_id: 0,
      variable_op: "none",
      variable_val: 0,
      condition_type: "none",
      condition_param: "",
      custom_script: `// 👁️ Sentidos de Bruxo (Revelação de Espectros e Segredos)\nplayer.addBuff("witcher_senses", 45000, { reveal_hidden: true, move_speed: 10 });\nplayer.showNotice("👁️ Sentidos de Bruxo Aguçados! Espectros e passagens ocultas revelados por 45s.", "#ecc94b");`
    },
    coin_pouch: {
      preset_name: "Bolsa de Coroas Antigas",
      switch_id: 0,
      switch_action: "none",
      variable_id: 0,
      variable_op: "none",
      variable_val: 0,
      condition_type: "none",
      condition_param: "",
      custom_script: `// 💰 Abertura de Bolsa de Moedas Antigas\nconst goldGain = Math.floor(Math.random() * 350 + 150);\nplayer.addGold(goldGain);\nplayer.showNotice("💰 Você desamarrou a bolsa e encontrou +" + goldGain + " Coroas de Teméria!", "#ecc94b");`
    }
  };

  function initItemSwitchesAndVariablesDropdowns() {
    const swSel = document.getElementById("it-switch-id");
    if (swSel && swSel.options.length <= 1) {
      for (let i = 1; i <= 100; i++) {
        const opt = document.createElement("option");
        opt.value = i;
        opt.textContent = `#${String(i).padStart(4, "0")} - Switch ${i}`;
        swSel.appendChild(opt);
      }
    }
    const varSel = document.getElementById("it-variable-id");
    if (varSel && varSel.options.length <= 1) {
      for (let i = 1; i <= 100; i++) {
        const opt = document.createElement("option");
        opt.value = i;
        opt.textContent = `#${String(i).padStart(4, "0")} - Variável ${i}`;
        varSel.appendChild(opt);
      }
    }
  }

  function isImageIconUrl(val) {
    return typeof val === "string" && (val.startsWith("/") || val.startsWith("http"));
  }

  function resolveItemIconSrc(it) {
    if (!it) return "🎒";
    const icon = String(it.icon_url || it.icon || "").trim();
    if (!icon) return "🎒";
    if (icon.startsWith("/") || icon.startsWith("http")) return icon;
    if (icon.startsWith("assets/")) return "/" + icon;
    if (/\.(png|jpg|jpeg|webp|svg)$/i.test(icon)) {
      return `/assets/icons/${icon}`;
    }
    return icon;
  }

  function renderAdminIconHtml(iconVal, sizePx = 24) {
    const val = String(iconVal || "🎒").trim();
    if (isImageIconUrl(val)) {
      return `<img src="${escapeHtml(val)}" style="width:${sizePx}px; height:${sizePx}px; object-fit:contain; image-rendering:pixelated; border-radius:3px; background:rgba(0,0,0,0.5); border:1px solid #4a3822; flex-shrink:0;" onerror="this.src='/assets/icons/slot_mochila.png'">`;
    }
    const fontSize = Math.max(13, Math.round(sizePx * 0.72));
    return `<span style="display:inline-flex; align-items:center; justify-content:center; width:${sizePx}px; height:${sizePx}px; font-size:${fontSize}px; line-height:1; border-radius:3px; background:rgba(0,0,0,0.5); border:1px solid #4a3822; flex-shrink:0; user-select:none;">${escapeHtml(val)}</span>`;
  }

  function updateAdminIconPreview(imgEl, iconVal) {
    if (!imgEl) return;
    const val = String(iconVal || "").trim();
    const parent = imgEl.parentElement;
    let emojiEl = parent ? parent.querySelector(".admin-emoji-preview") : null;
    if (isImageIconUrl(val)) {
      imgEl.style.display = "";
      imgEl.src = val;
      if (emojiEl) emojiEl.style.display = "none";
    } else {
      imgEl.style.display = "none";
      if (parent) {
        if (!emojiEl) {
          emojiEl = document.createElement("span");
          emojiEl.className = "admin-emoji-preview";
          emojiEl.style.cssText = "display:inline-flex; align-items:center; justify-content:center; width:36px; height:36px; font-size:24px; line-height:1; border-radius:4px; background:rgba(0,0,0,0.5); border:1px solid #4a3822; user-select:none;";
          imgEl.insertAdjacentElement("afterend", emojiEl);
        }
        emojiEl.style.display = "inline-flex";
        emojiEl.textContent = val || "🎒";
      }
    }
  }

  function getItemRarityColor(rarity) {
    const r = (rarity || "comum").toLowerCase();
    switch (r) {
      case "incomum": return "#68d391";
      case "raro": return "#63b3ed";
      case "magico": return "#b794f4";
      case "épico":
      case "epico": return "#9f7aea";
      case "bruxo": return "#ecc94b";
      case "lendário":
      case "lendario": return "#f6ad55";
      case "reliquia": return "#ed8936";
      default: return "#cbd5e0";
    }
  }

  function renderItemsList() {
    const list = document.getElementById("items-list");
    if (!list) return;
    list.innerHTML = "";

    const search = (document.getElementById("filter-item-search")?.value || "").toLowerCase().trim();
    const typeFilter = document.getElementById("filter-item-type")?.value || "all";
    const rarityFilter = document.getElementById("filter-item-rarity")?.value || "all";

    filteredItems = (itemsCache || []).filter((it) => {
      if (search) {
        const nameMatch = (it.name || "").toLowerCase().includes(search);
        const codeMatch = (it.code || "").toLowerCase().includes(search);
        const idMatch = (it.id || "").toLowerCase().includes(search);
        if (!nameMatch && !codeMatch && !idMatch) return false;
      }
      if (typeFilter !== "all" && it.type !== typeFilter) return false;
      if (rarityFilter !== "all") {
        const r = (it.rarity || "comum").toLowerCase();
        if (r !== rarityFilter.toLowerCase()) return false;
      }
      return true;
    });

    const totalPages = Math.max(1, Math.ceil(filteredItems.length / itemsPerPage));
    if (itemsCurrentPage > totalPages) itemsCurrentPage = totalPages;
    if (itemsCurrentPage < 1) itemsCurrentPage = 1;

    const pageInfo = document.getElementById("items-page-info");
    if (pageInfo) {
      pageInfo.textContent = `Pág ${itemsCurrentPage}/${totalPages} (${filteredItems.length} itens)`;
    }

    const startIndex = (itemsCurrentPage - 1) * itemsPerPage;
    const pageItems = filteredItems.slice(startIndex, startIndex + itemsPerPage);

    if (pageItems.length === 0) {
      list.innerHTML = `<div style="padding:16px; text-align:center; color:#718096; font-size:0.8rem;">Nenhum item encontrado com os filtros selecionados.</div>`;
      return;
    }

    pageItems.forEach((it) => {
      const div = document.createElement("div");
      div.className = "entity-item" + (selectedItemId === it.id ? " active" : "");
      div.style.cssText = "display: flex; align-items: center; gap: 8px; padding: 6px 10px; cursor: pointer; border-bottom: 1px solid #1e1710;";

      const iconSrc = resolveItemIconSrc(it);
      const color = getItemRarityColor(it.rarity);

      div.innerHTML = `
        ${renderAdminIconHtml(iconSrc, 24)}
        <div style="flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
          <div style="font-weight: 600; font-size: 0.82rem; color: ${color}; overflow: hidden; text-overflow: ellipsis;">${escapeHtml(it.name)}</div>
          <div style="font-size: 0.7rem; color: #718096; display: flex; gap: 6px;">
            <span>${escapeHtml(it.type || "equip")}</span>
            <span>• Nv ${Number(it.req_level) || 1}</span>
            <span>• ${Number(it.value) || 0} 💰</span>
          </div>
        </div>
      `;

      div.addEventListener("click", () => {
        selectedItemId = it.id;
        document.querySelectorAll("#items-list .entity-item").forEach(el => el.classList.remove("active"));
        div.classList.add("active");
        populateItemForm(it);
      });

      list.appendChild(div);
    });
  }

  async function loadItems() {
    try {
      initItemSwitchesAndVariablesDropdowns();
      itemsCache = asArray(await apiFetch("/api/admin/items"));
      renderItemsList();
      if (itemsCache.length > 0 && !selectedItemId) {
        selectedItemId = itemsCache[0].id;
        populateItemForm(itemsCache[0]);
      }
    } catch (err) {
      console.error("[Items] Erro:", err);
    }
  }

  // Event Listeners de Filtro e Paginação de Itens
  document.getElementById("filter-item-search")?.addEventListener("input", () => {
    itemsCurrentPage = 1;
    renderItemsList();
  });
  document.getElementById("filter-item-type")?.addEventListener("change", () => {
    itemsCurrentPage = 1;
    renderItemsList();
  });
  document.getElementById("filter-item-rarity")?.addEventListener("change", () => {
    itemsCurrentPage = 1;
    renderItemsList();
  });
  document.getElementById("btn-items-prev")?.addEventListener("click", () => {
    if (itemsCurrentPage > 1) {
      itemsCurrentPage--;
      renderItemsList();
    }
  });
  document.getElementById("btn-items-next")?.addEventListener("click", () => {
    const totalPages = Math.max(1, Math.ceil(filteredItems.length / itemsPerPage));
    if (itemsCurrentPage < totalPages) {
      itemsCurrentPage++;
      renderItemsList();
    }
  });

  // Ícone Preview ao vivo
  const itIconInput = document.getElementById("it-icon");
  const itIconPreview = document.getElementById("it-icon-preview");
  if (itIconInput && itIconPreview) {
    itIconInput.addEventListener("input", () => {
      updateAdminIconPreview(itIconPreview, itIconInput.value || "🎒");
    });
  }

  // Preset Selector de Mecânicas de Itens
  document.getElementById("it-script-preset")?.addEventListener("change", (e) => {
    const key = e.target.value;
    if (key === "none" || !ITEM_SCRIPT_PRESETS[key]) return;
    const p = ITEM_SCRIPT_PRESETS[key];
    const swIdEl = document.getElementById("it-switch-id");
    if (swIdEl) swIdEl.value = p.switch_id || 0;
    const swActEl = document.getElementById("it-switch-action");
    if (swActEl) swActEl.value = p.switch_action || "none";

    const varIdEl = document.getElementById("it-variable-id");
    if (varIdEl) varIdEl.value = p.variable_id || 0;
    const varOpEl = document.getElementById("it-variable-op");
    if (varOpEl) varOpEl.value = p.variable_op || "none";
    const varValEl = document.getElementById("it-variable-val");
    if (varValEl) varValEl.value = p.variable_val || 1;

    const condTypeEl = document.getElementById("it-condition-type");
    if (condTypeEl) condTypeEl.value = p.condition_type || "none";
    const condParamEl = document.getElementById("it-condition-param");
    if (condParamEl) condParamEl.value = p.condition_param || "";

    const scriptEl = document.getElementById("it-custom-script");
    if (scriptEl) scriptEl.value = p.custom_script || "";

    validateItemCustomScript();
  });

  // Validador de Sintaxe JS em Tempo Real
  function validateItemCustomScript() {
    const badge = document.getElementById("script-validation-badge");
    const script = document.getElementById("it-custom-script")?.value || "";
    if (!badge) return true;

    if (!script.trim()) {
      badge.textContent = "⚪ Vazio (Padrão)";
      badge.style.background = "#2d3748";
      badge.style.color = "#a0aec0";
      return true;
    }

    try {
      new Function("player", "switches", "variables", "item", script);
      badge.textContent = "✅ Sintaxe JS Válida!";
      badge.style.background = "#22543d";
      badge.style.color = "#68d391";
      return true;
    } catch (err) {
      badge.textContent = "❌ " + err.message;
      badge.style.background = "#742a2a";
      badge.style.color = "#fc8181";
      return false;
    }
  }

  document.getElementById("btn-validate-script")?.addEventListener("click", () => {
    const ok = validateItemCustomScript();
    if (ok) showToast("Sintaxe JavaScript validada com sucesso!", "success");
    else showToast("Erro de sintaxe encontrado no script!", "error");
  });

  document.getElementById("it-custom-script")?.addEventListener("input", validateItemCustomScript);

  // Modal / Seletor de Galeria de Ícones do Item
  document.getElementById("btn-open-item-icons")?.addEventListener("click", () => {
    openIconPickerModal("it-icon", "it-icon-preview");
  });

  function populateItemForm(it) {
    initItemSwitchesAndVariablesDropdowns();
    const formEl = document.getElementById("item-form");
    const itemStatus = it.status === "unimplemented" ? "unimplemented" : "active";
    if (formEl) {
      formEl.dataset.status = itemStatus;
      formEl.dataset.rawUseEffect = it.use_effect ? (typeof it.use_effect === "string" ? it.use_effect : JSON.stringify(it.use_effect)) : "";
      let warnBanner = document.getElementById("it-unimplemented-warning");
      if (!warnBanner) {
        warnBanner = document.createElement("div");
        warnBanner.id = "it-unimplemented-warning";
        warnBanner.style.cssText = "display:none;background:#451a03;border:1px solid #f59e0b;color:#fde68a;padding:10px 12px;border-radius:6px;margin-bottom:12px;font-size:12px;line-height:1.4;";
        formEl.prepend(warnBanner);
      }
      if (itemStatus === "unimplemented") {
        warnBanner.textContent = "⚠️ Item marcado como NÃO IMPLEMENTADO (status: unimplemented): bloqueado para venda em lojas, drops de monstros e consumo no jogo.";
        warnBanner.style.display = "block";
      } else {
        warnBanner.style.display = "none";
      }
    }
    document.getElementById("it-id").value = it.id;
    document.getElementById("it-id").readOnly = true;
    document.getElementById("it-code").value = it.code;
    document.getElementById("it-name").value = it.name;
    const typeEl = document.getElementById("it-type");
    if (typeEl) {
      const tVal = String(it.type || "equipment").trim() || "equipment";
      if (!Array.from(typeEl.options).some((o) => o.value === tVal)) {
        const opt = document.createElement("option");
        opt.value = tVal;
        opt.textContent = `Custom: ${tVal}`;
        typeEl.appendChild(opt);
      }
      typeEl.value = tVal;
    }
    document.getElementById("it-value").value = it.value;

    const iconSrc = resolveItemIconSrc(it);
    document.getElementById("it-icon").value = iconSrc;
    const prev = document.getElementById("it-icon-preview");
    if (prev) updateAdminIconPreview(prev, iconSrc);

    document.getElementById("it-desc").value = it.description || "";

    const equipSlotEl = document.getElementById("it-equip-slot");
    let slot = it.equip_slot || "none";
    if (slot === "arma_primaria") slot = "weapon_main";
    else if (slot === "arma_secundaria") slot = "weapon_off";
    else if (slot === "arma_alcance") slot = "weapon_ranged";
    else if (slot === "vestimenta") slot = "armor";
    else if (slot === "botas" || slot === "boots") slot = "botas";
    else if (slot === "weapon_any") slot = "weapon_any";
    else if (slot.startsWith("acessorio_") || slot === "luvas") slot = "accessory";
    if (equipSlotEl) {
      if (!Array.from(equipSlotEl.options).some((o) => o.value === slot)) {
        const opt = document.createElement("option");
        opt.value = slot;
        opt.textContent = `Custom: ${slot}`;
        equipSlotEl.appendChild(opt);
      }
      equipSlotEl.value = slot;
    }

    const allowedHeroesEl = document.getElementById("it-allowed-heroes");
    if (allowedHeroesEl) {
      const ahVal = String(it.allowed_heroes || "all").trim();
      if (!Array.from(allowedHeroesEl.options).some((o) => o.value === ahVal)) {
        const opt = document.createElement("option");
        opt.value = ahVal;
        opt.textContent = `Custom: ${ahVal}`;
        allowedHeroesEl.appendChild(opt);
      }
      allowedHeroesEl.value = ahVal;
    }

    const rarityEl = document.getElementById("it-rarity");
    const rarMap = { comum: "common", incomum: "uncommon", raro: "rare", "épico": "epic", epico: "epic", "lendário": "legendary", lendario: "legendary", "2": "uncommon" };
    let r = String(it.rarity || "common").trim().toLowerCase();
    r = rarMap[r] || r;
    if (rarityEl) rarityEl.value = r;

    let sb = {};
    try {
      sb = typeof it.stat_bonus === "string" ? JSON.parse(it.stat_bonus || "{}") : (it.stat_bonus || {});
    } catch (_) {}

    const bAtk = document.getElementById("it-bonus-atk");
    const atkVal = sb.atk ?? sb.attack ?? sb.attack_bonus ?? it.bonus_atk ?? 0;
    if (bAtk) bAtk.value = atkVal;

    const bMAtk = document.getElementById("it-bonus-magic-atk");
    if (bMAtk) bMAtk.value = sb.magic_atk || 0;

    const bDef = document.getElementById("it-bonus-def");
    const defVal = sb.def ?? sb.defense ?? sb.defense_bonus ?? it.bonus_def ?? 0;
    if (bDef) bDef.value = defVal;

    const bMDef = document.getElementById("it-bonus-magic-def");
    if (bMDef) bMDef.value = sb.magic_def || 0;

    const bHp = document.getElementById("it-bonus-hp");
    const hpVal = sb.hp ?? sb.heal ?? it.bonus_hp ?? 0;
    if (bHp) bHp.value = hpVal;

    const bEnergy = document.getElementById("it-bonus-energy");
    const energyVal = sb.energy ?? it.bonus_energy ?? 0;
    if (bEnergy) bEnergy.value = energyVal;

    const resDebuff = document.getElementById("it-res-debuff");
    if (resDebuff) resDebuff.value = sb.res_debuff || 0;
    const resCrit = document.getElementById("it-res-crit");
    if (resCrit) resCrit.value = sb.res_crit || 0;

    const passEl = document.getElementById("it-passive");
    if (passEl) passEl.value = it.passive || "none";

    // Decodifica use_effect para as mecânicas avançadas e scripts
    let ue = {};
    try {
      ue = typeof it.use_effect === "string" ? JSON.parse(it.use_effect || "{}") : (it.use_effect || {});
    } catch (_) {}

    const presetEl = document.getElementById("it-script-preset");
    if (presetEl) presetEl.value = ue.preset || "none";

    const swIdEl = document.getElementById("it-switch-id");
    if (swIdEl) swIdEl.value = ue.switch_id || 0;
    const swActEl = document.getElementById("it-switch-action");
    if (swActEl) swActEl.value = ue.switch_action || "none";

    const varIdEl = document.getElementById("it-variable-id");
    if (varIdEl) varIdEl.value = ue.variable_id || 0;
    const varOpEl = document.getElementById("it-variable-op");
    if (varOpEl) varOpEl.value = ue.variable_op || "none";
    const varValEl = document.getElementById("it-variable-val");
    if (varValEl) varValEl.value = ue.variable_val || 1;

    const condTypeEl = document.getElementById("it-condition-type");
    if (condTypeEl) condTypeEl.value = ue.condition_type || "none";
    const condParamEl = document.getElementById("it-condition-param");
    if (condParamEl) condParamEl.value = ue.condition_param || "";

    const scriptEl = document.getElementById("it-custom-script");
    if (scriptEl) scriptEl.value = ue.custom_script || "";

    validateItemCustomScript();
  }

  document.getElementById("btn-new-item")?.addEventListener("click", () => {
    selectedItemId = null;
    const formEl = document.getElementById("item-form");
    if (formEl) {
      formEl.dataset.status = "active";
      formEl.dataset.rawUseEffect = "";
      const warnBanner = document.getElementById("it-unimplemented-warning");
      if (warnBanner) warnBanner.style.display = "none";
    }
    document.querySelectorAll("#items-list .entity-item").forEach(el => el.classList.remove("active"));
    initItemSwitchesAndVariablesDropdowns();
    document.getElementById("it-id").value = "it_" + Math.floor(Math.random() * 8999 + 1000);
    document.getElementById("it-id").readOnly = false;
    document.getElementById("it-code").value = "novo_item";
    document.getElementById("it-name").value = "Novo Artefato de Bruxo";
    document.getElementById("it-type").value = "equipment";
    document.getElementById("it-equip-slot").value = "weapon_main";
    document.getElementById("it-allowed-heroes").value = "all";
    document.getElementById("it-rarity").value = "common";
    document.getElementById("it-value").value = 100;
    document.getElementById("it-bonus-atk").value = 0;
    document.getElementById("it-bonus-magic-atk").value = 0;
    document.getElementById("it-bonus-def").value = 0;
    document.getElementById("it-bonus-magic-def").value = 0;
    document.getElementById("it-bonus-hp").value = 0;
    document.getElementById("it-bonus-energy").value = 0;
    document.getElementById("it-res-debuff").value = 0;
    document.getElementById("it-res-crit").value = 0;
    document.getElementById("it-passive").value = "none";
    document.getElementById("it-icon").value = "🧪";
    const prev = document.getElementById("it-icon-preview");
    if (prev) updateAdminIconPreview(prev, "🧪");
    document.getElementById("it-desc").value = "Propriedades e atributos do equipamento...";
    document.getElementById("it-script-preset").value = "none";
    document.getElementById("it-switch-id").value = 0;
    document.getElementById("it-switch-action").value = "none";
    document.getElementById("it-variable-id").value = 0;
    document.getElementById("it-variable-op").value = "none";
    document.getElementById("it-variable-val").value = 1;
    document.getElementById("it-condition-type").value = "none";
    document.getElementById("it-condition-param").value = "";
    document.getElementById("it-custom-script").value = "";
    validateItemCustomScript();
  });

  document.getElementById("item-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const statBonus = {
      atk: parseInt(document.getElementById("it-bonus-atk")?.value || "0", 10),
      magic_atk: parseInt(document.getElementById("it-bonus-magic-atk")?.value || "0", 10),
      def: parseInt(document.getElementById("it-bonus-def")?.value || "0", 10),
      magic_def: parseInt(document.getElementById("it-bonus-magic-def")?.value || "0", 10),
      hp: parseInt(document.getElementById("it-bonus-hp")?.value || "0", 10),
      energy: parseInt(document.getElementById("it-bonus-energy")?.value || "0", 10),
      res_debuff: parseInt(document.getElementById("it-res-debuff")?.value || "0", 10),
      res_crit: parseInt(document.getElementById("it-res-crit")?.value || "0", 10)
    };

    const formEl = document.getElementById("item-form");
    const itemStatus = formEl?.dataset?.status === "unimplemented" ? "unimplemented" : "active";
    const rawUseEffect = formEl?.dataset?.rawUseEffect || "";
    let finalUseEffect = null;
    if (rawUseEffect && rawUseEffect.trim() !== "") {
      finalUseEffect = rawUseEffect;
    }

    const payload = {
      id: document.getElementById("it-id").value,
      code: document.getElementById("it-code").value,
      name: document.getElementById("it-name").value,
      type: document.getElementById("it-type")?.value || "equipment",
      equip_slot: document.getElementById("it-equip-slot")?.value || "none",
      allowed_heroes: document.getElementById("it-allowed-heroes")?.value || "all",
      rarity: document.getElementById("it-rarity")?.value || "common",
      value: parseInt(document.getElementById("it-value").value, 10),
      stat_bonus: statBonus,
      passive: document.getElementById("it-passive")?.value || "none",
      icon_url: document.getElementById("it-icon").value,
      use_effect: finalUseEffect,
      status: itemStatus,
      description: document.getElementById("it-desc").value
    };

    const res = await fetch("/api/admin/items", {
      method: "POST",
      headers: getHeaders(),
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (data.ok) {
      showToast("Item salvo com sucesso!", "success");
      selectedItemId = payload.id;
      await loadItems();
    } else {
      customAlert("Erro ao salvar: " + data.error);
    }
  });

  document.getElementById("btn-delete-item")?.addEventListener("click", async () => {
    const id = document.getElementById("it-id").value;
    if (!id || !await customConfirm(`Tem certeza que deseja excluir o item '${id}'?`)) return;
    const res = await fetch(`/api/admin/items/${id}`, {
      method: "DELETE",
      headers: getHeaders()
    });
    const data = await res.json();
    if (data.ok) {
      showToast("Item removido com sucesso!", "info");
      selectedItemId = null;
      await loadItems();
    } else {
      customAlert("Erro ao remover: " + data.error);
    }
  });

  // =========================================================================
  // 12. GERENCIADOR DE HERÓIS & PERSONAGENS (CLASSES)
  // =========================================================================
  async function loadClasses() {
    try {
      classesCache = asArray(await apiFetch("/api/admin/heroes"));
      const list = document.getElementById("classes-list");
      if (!list) return;
      list.innerHTML = "";

      classesCache.forEach((cl) => {
        const div = document.createElement("div");
        div.className = "entity-item";
        div.innerHTML = `<span>🧙‍♂️</span> <span>${escapeHtml(cl.name)} (${escapeHtml(cl.title || cl.archetype || "")})</span>`;
        div.addEventListener("click", () => populateHeroForm(cl));
        list.appendChild(div);
      });

      if (classesCache.length > 0) populateHeroForm(classesCache[0]);
      initHeroWalkPreview();
    } catch (err) {
      console.error("[Classes] Erro:", err);
    }
  }

  let heroWalkImg = new Image();
  let heroWalkFrame = 0;
  let heroWalkDir = 0;
  let heroWalkInterval = null;

  function initHeroWalkPreview() {
    const canvas = document.getElementById("hero-walk-preview-canvas");
    if (!canvas) return;

    // Direction buttons
    document.querySelectorAll(".btn-hero-walk-dir").forEach(btn => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".btn-hero-walk-dir").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        heroWalkDir = parseInt(btn.dataset.dir || "0", 10);
      });
    });

    // Upload hero sprite directly from PC
    const btnUpload = document.getElementById("btn-upload-hero-sprite");
    const inputUpload = document.getElementById("input-upload-hero-sprite");
    const previewBox = document.getElementById("hero-walk-preview-box");

    btnUpload?.addEventListener("click", () => inputUpload?.click());
    previewBox?.addEventListener("click", () => inputUpload?.click());

    inputUpload?.addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = async (rev) => {
        const base64Data = rev.target.result;
        const cleanKey = "hero_" + file.name.replace(/\.[^/.]+$/, "").toLowerCase().replace(/[^a-z0-9_]/g, "_");

        const img = new Image();
        img.onload = async () => {
          const w = img.width;
          const h = img.height;
          let cols = 4, rows = 4, pattern = "4x4";
          if (w / 3 === h / 4 || w === 96 || w === 144) {
            cols = 3; rows = 4; pattern = "3x4";
          } else if (w / 12 === h / 8 || (w === 384 && h === 256) || (w === 576 && h === 384)) {
            cols = 12; rows = 8; pattern = "12x8";
          }

          const fw = Math.floor(w / cols);
          const fh = Math.floor(h / rows);

          try {
            const res = await fetch("/api/admin/sprites", {
              method: "POST",
              headers: getHeaders(),
              body: JSON.stringify({
                key: cleanKey,
                name: file.name.replace(/\.[^/.]+$/, ""),
                image_data: base64Data,
                frame_width: fw,
                frame_height: fh,
                cols,
                rows,
                pattern,
                scale: 1.0
              })
            });
            const data = await res.json();
            if (data.ok) {
              showToast("Sprite do personagem enviado com sucesso!", "success");
              await loadSpritesLibrary();
              const sel = document.getElementById("cl-sprite");
              if (sel) {
                let opt = sel.querySelector(`option[value="${cleanKey}"]`);
                if (!opt) {
                  opt = document.createElement("option");
                  opt.value = cleanKey;
                  opt.textContent = `${cleanKey} (${fw}x${fh})`;
                  sel.appendChild(opt);
                }
                sel.value = cleanKey;
              }
              updateHeroWalkImage(cleanKey);
            } else {
              showToast("Erro ao enviar sprite: " + (data.error || "Falha desconhecida"), "error");
            }
          } catch (err) {
            showToast("Erro de rede ao enviar sprite: " + err.message, "error");
          }
        };
        img.src = base64Data;
      };
      reader.readAsDataURL(file);
    });

    document.getElementById("cl-sprite")?.addEventListener("change", (e) => {
      const spKey = e.target.value;
      updateHeroWalkImage(spKey);
      const foundSprite = spritesCache.find(s => s.key === spKey);
      const frameWInput = document.getElementById("cl-frame-w");
      const frameHInput = document.getElementById("cl-frame-h");
      if (frameWInput) frameWInput.value = foundSprite?.frame_w || foundSprite?.frameWidth || 48;
      if (frameHInput) frameHInput.value = foundSprite?.frame_h || foundSprite?.frameHeight || 48;
    });

    if (!heroWalkInterval) {
      heroWalkInterval = setInterval(renderHeroWalkTick, 180);
    }
  }

  function updateHeroWalkImage(spriteKey) {
    if (!spriteKey) return;
    const paths = [
      `/sprites_padronizados/${spriteKey}.png`,
      `/assets/characters/${spriteKey}.png`,
      `/assets/monsters/${spriteKey}.png`,
      `/assets/${spriteKey}.png`
    ];
    let idx = 0;
    const tryNext = () => {
      if (idx >= paths.length) {
        heroWalkImg.src = `/sprites_padronizados/geralt.png`;
        return;
      }
      heroWalkImg.src = paths[idx++];
    };
    heroWalkImg.onerror = tryNext;
    tryNext();
  }

  function renderHeroWalkTick() {
    const canvas = document.getElementById("hero-walk-preview-canvas");
    if (!canvas || !heroWalkImg.complete || !heroWalkImg.width) return;
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const w = heroWalkImg.width;
    const h = heroWalkImg.height;

    const is12x8 = (w === 384 && h === 256) || (w === 576 && h === 384) || (w % 12 === 0 && h % 8 === 0 && Math.abs((w / 12) - (h / 8)) < 4 && w >= 288);
    const is3x4 = is12x8 ? false : ((w === 96 && h === 128) || (w === 144 && h === 192) || (w % 3 === 0 && h % 4 === 0 && Math.abs((w / 3) - (h / 4)) < 4));

    let cols = 3;
    let rows = 4;
    let charOffsetCol = 0;
    let charOffsetRow = 0;
    let formatLabel = "VX Ace 3x4 (32x32px)";

    if (is12x8) {
      cols = 12;
      rows = 8;
      formatLabel = "Folha 8-Chars (384x256 / 576x384)";
    } else if (!is3x4 && w % 4 === 0 && h % 4 === 0) {
      cols = 4;
      rows = 4;
      formatLabel = "Grid 4x4 (Custom)";
    } else {
      cols = 3;
      rows = 4;
      formatLabel = (w === 96 || (w / 3) === 32) ? "RPG Maker VX Ace (32x32px)" : "RPG Maker MV (48x48px)";
    }

    const fw = Math.floor(w / cols);
    const fh = Math.floor(h / rows);

    let colIdx = 0;
    if (cols === 3 || is12x8) {
      const pingPong = [0, 1, 2, 1];
      colIdx = pingPong[heroWalkFrame % 4];
    } else {
      colIdx = heroWalkFrame % cols;
    }

    const sx = (charOffsetCol + colIdx) * fw;
    const sy = (charOffsetRow + (heroWalkDir % rows)) * fh;

    const scale = Math.min(canvas.width / fw, canvas.height / fh) * 0.92;
    const dw = Math.round(fw * scale);
    const dh = Math.round(fh * scale);
    const dx = Math.round((canvas.width - dw) / 2);
    const dy = Math.round((canvas.height - dh) / 2);

    ctx.drawImage(heroWalkImg, sx, sy, fw, fh, dx, dy, dw, dh);
    heroWalkFrame++;

    const statusEl = document.getElementById("hero-preview-status");
    if (statusEl) statusEl.textContent = formatLabel;
  }

  let currentHeroSkills = [];

  function populateHeroEquipmentSelects(initialEquip = {}) {
    const wSel = document.getElementById("cl-init-weapon");
    const aSel = document.getElementById("cl-init-armor");
    const amSel = document.getElementById("cl-init-amulet");

    if (wSel) {
      wSel.innerHTML = `<option value="wp_iron_sword">Espada de Aço Básica (wp_iron_sword)</option>` +
        itemsCache.filter(it => it.type === "weapon" || it.id.startsWith("wp_")).map(it => `<option value="${escapeHtml(it.id)}" ${it.id === initialEquip.weapon ? "selected" : ""}>${escapeHtml(it.name)} (${escapeHtml(it.id)})</option>`).join("");
      if (initialEquip.weapon) wSel.value = initialEquip.weapon;
    }
    if (aSel) {
      aSel.innerHTML = `<option value="arm_kaer_morhen">Armadura de Kaer Morhen (arm_kaer_morhen)</option>` +
        itemsCache.filter(it => it.type === "armor" || it.id.startsWith("arm_")).map(it => `<option value="${escapeHtml(it.id)}" ${it.id === initialEquip.armor ? "selected" : ""}>${escapeHtml(it.name)} (${escapeHtml(it.id)})</option>`).join("");
      if (initialEquip.armor) aSel.value = initialEquip.armor;
    }
    if (amSel) {
      amSel.innerHTML = `<option value="am_wolf">Medalhão do Lobo (am_wolf)</option>` +
        itemsCache.filter(it => it.type === "amulet" || it.type === "accessory" || it.id.startsWith("am_")).map(it => `<option value="${escapeHtml(it.id)}" ${it.id === initialEquip.amulet ? "selected" : ""}>${escapeHtml(it.name)} (${escapeHtml(it.id)})</option>`).join("");
      if (initialEquip.amulet) amSel.value = initialEquip.amulet;
    }
  }

  let selectedHeroClass = null;
  let selectedHeroExpCurve = { base: 30, extra: 20, accA: 30, accB: 30 };
  let selectedHeroStatCurves = {
    hp: { val1: 520, val99: 5800, gamma: 1.05 },
    energy: { val1: 200, val99: 1800, gamma: 1.0 },
    physAtk: { val1: 52, val99: 510, gamma: 1.05 },
    magicAtk: { val1: 35, val99: 380, gamma: 1.1 },
    physDef: { val1: 24, val99: 260, gamma: 1.0 },
    magicDef: { val1: 20, val99: 230, gamma: 1.0 },
    speed: { val1: 125, val99: 185, gamma: 0.95 }
  };
  let activeCurveType = "exp";
  let previewAnimId = null;

  async function loadHeroSkills(heroId) {
    const container = document.getElementById("hero-skills-container");
    if (!container) return;
    container.innerHTML = "<span style='font-size:0.75rem; color:#a0aec0;'>Carregando árvore de habilidades e sincronizando banco...</span>";

    try {
      // Garante sincronia 100% ao vivo com as tabelas `animations` e `skills` do banco de dados
      if (!Array.isArray(ctx.state.animationsCache) || ctx.state.animationsCache.length === 0) {
        const aRes = await fetch("/api/admin/animations", { headers: getHeaders() });
        if (aRes.ok) ctx.state.animationsCache = await aRes.json();
      }
      if (!Array.isArray(skillsCache) || skillsCache.length === 0) {
        const sRes = await fetch("/api/admin/skills", { headers: getHeaders() });
        if (sRes.ok) skillsCache = await sRes.json();
      }

      const res = await fetch(`/api/admin/heroes/${heroId}/skills`, { headers: getHeaders() });
      const rawSkills = await res.json();
      
      // Garante SEMPRE 16 slots visíveis (slots 1..8 ativos e 9..16 como espaços vagos/evolução)
      currentHeroSkills = [];
      const skillMap = new Map();
      if (Array.isArray(rawSkills)) {
        rawSkills.forEach(s => skillMap.set(Number(s.slot), s));
      }

      for (let s = 1; s <= 16; s++) {
        if (skillMap.has(s)) {
          currentHeroSkills.push(skillMap.get(s));
        } else {
          const isSlotActive = s <= 8;
          currentHeroSkills.push({
            id: `${heroId}_${s}`,
            hero_id: heroId,
            slot: s,
            name: isSlotActive ? `Habilidade ${s}` : `[Slot Vago ${s} - Disponível]`,
            required_level: isSlotActive ? [1, 2, 4, 6, 8, 10, 12, 15][s - 1] : 15 + (s - 8) * 3,
            energy_cost: isSlotActive ? s * 10 : 0,
            cooldown_ms: isSlotActive ? 800 + s * 400 : 2000,
            range: 60,
            damage_multiplier: 1.0 + (s * 0.15),
            icon_url: isSlotActive ? '/assets/icons/sk_sword.png' : '/assets/icons/clean_icon_char.png',
            animation_id: 'anim_slash',
            cast_anim: 'lunge',
            is_vacant: !isSlotActive
          });
        }
      }

      renderHeroSkillsTable();
    } catch(err) {
      container.innerHTML = `<span style='font-size:0.75rem; color:#e53e3e;'>Erro ao carregar habilidades: ${escapeHtml(err.message)}</span>`;
    }
  }

  function renderHeroSkillsTable() {
    const container = document.getElementById("hero-skills-container");
    if (!container) return;
    container.innerHTML = "";

    if (!currentHeroSkills || currentHeroSkills.length === 0) {
      container.innerHTML = "<span style='font-size:0.75rem; color:#a0aec0; font-style:italic;'>Nenhuma habilidade cadastrada.</span>";
      return;
    }

    currentHeroSkills.forEach((sk, idx) => {
      const slotNum = sk.slot || (idx + 1);
      const isVacant = slotNum > 8 && (!sk.name || sk.name.includes("[Slot Vago"));
      const row = document.createElement("div");
      row.style = `display:flex; align-items:center; gap:8px; background:${isVacant ? '#120d09' : '#19130d'}; padding:6px 10px; border-radius:4px; border:1px ${isVacant ? 'dashed #4a3828' : 'solid #5a4228'}; flex-wrap:wrap; opacity:${isVacant ? '0.85' : '1'};`;
      
      let animOptions = `<option value="anim_slash">-- VFX Padrão (anim_slash) --</option>`;
      if (Array.isArray(ctx.state.animationsCache)) {
        ctx.state.animationsCache.forEach(a => {
          const val = a.id.startsWith("anim_") ? a.id : `anim_${a.name || a.id}`;
          const isSel = (sk.animation_id === val || sk.animation_id === a.id || sk.animation_id === a.name || sk.animation_id === `anim_${a.name}`) ? "selected" : "";
          animOptions += `<option value="${escapeHtml(val)}" ${isSel}>🎬 ${escapeHtml(a.name || a.id)}</option>`;
        });
      }

      let dbSkillOptions = `<option value="">📋 Usar Habilidade Pronta do Banco...</option>`;
      if (Array.isArray(skillsCache) && skillsCache.length > 0) {
        const sortedSkills = [...skillsCache].sort((a, b) => {
          const ag = a.hero_id === "generic" ? 0 : 1;
          const bg = b.hero_id === "generic" ? 0 : 1;
          if (ag !== bg) return ag - bg;
          return String(a.name || "").localeCompare(String(b.name || ""));
        });
        sortedSkills.forEach((dbSk) => {
          const ownerTag = dbSk.hero_id === "generic" ? "Catálogo" : dbSk.hero_id;
          dbSkillOptions += `<option value="${escapeHtml(dbSk.id)}">[${escapeHtml(ownerTag)}] ${escapeHtml(dbSk.name)} (${escapeHtml(dbSk.animation_id || "anim_slash")})</option>`;
        });
      }

      const REAL_EFFECT_OPTIONS = [
        ["damage", "Dano Direto"],
        ["heal", "Cura"],
        ["shield", "Escudo"],
        ["stun", "Atordoamento (stun)"],
        ["freeze", "Congelamento (freeze)"],
        ["burn", "Queimadura (burn)"],
        ["bleed", "Sangramento (bleed)"],
        ["poison", "Veneno (poison)"],
        ["slow", "Lentidão (slow)"],
        ["root", "Enraizamento (root)"],
        ["fear", "Medo (fear)"],
        ["silence", "Silêncio (silence)"],
        ["blind", "Cegueira (blind)"],
        ["taunt", "Provocar (taunt)"],
        ["knockback", "Empurrão (knockback)"],
        ["pull", "Puxão (pull)"],
        ["dispel", "Dispel (Remover Buffs)"],
        ["cleanse", "Purificar (cleanse)"],
        ["atk_up", "Buff Força (atk_up)"],
        ["def_up", "Buff Defesa (def_up)"],
        ["speed_up", "Buff Velocidade (speed_up)"],
        ["cc_immune", "Imunidade CC (cc_immune)"],
        ["invulnerable", "Invulnerável (invulnerable)"],
        ["stealth", "Furtividade (stealth)"],
        ["transformation", "Transformação"],
        ["summon_minions", "Invocação"]
      ];
      const curEff = String(sk.effect_type || "damage");
      let effOptions = REAL_EFFECT_OPTIONS.map(([val, lbl]) => `<option value="${val}" ${curEff === val ? "selected" : ""}>${lbl}</option>`).join("");
      if (!REAL_EFFECT_OPTIONS.some(([v]) => v === curEff)) {
        effOptions = `<option value="${escapeHtml(curEff)}" selected>${escapeHtml(curEff)}</option>` + effOptions;
      }
      const SLOT_DEFAULT_PCT = { 1: 0, 2: 9, 3: 12.5, 4: 16, 5: 20, 6: 22.5, 7: 26, 8: 37.5 };
      const costPctVal = SLOT_DEFAULT_PCT[slotNum] ?? Number(sk.energy_cost || 0);

      row.innerHTML = `
        <span style="font-weight:bold; font-size:0.76rem; color:${slotNum <= 9 ? '#ecc94b' : '#a0aec0'}; width:50px;">Slot ${slotNum}:</span>
        <div style="position:relative; width:26px; height:26px; cursor:pointer;" class="btn-change-sk-icon" title="Clique para escolher ícone da habilidade">
          <img src="${escapeHtml(sk.icon_url || '/assets/icons/sk_sword.png')}" class="hero-sk-icon-img" style="width:24px; height:24px; border:1px solid #705335; border-radius:3px; image-rendering:pixelated;" alt="Icon">
          <span style="position:absolute; bottom:-2px; right:-2px; font-size:8px; background:rgba(0,0,0,0.8); border-radius:2px; line-height:1;">✏️</span>
        </div>
        <select class="hero-sk-db-preset" style="max-width:150px; font-size:0.71rem; background:#141a14; color:#68d391; border:1px solid #2f855a; padding:2px 4px; border-radius:3px;" title="Importar configuração pronta do banco">
          ${dbSkillOptions}
        </select>
        <input type="text" class="hero-sk-name" value="${escapeHtml(sk.name || '')}" placeholder="${isVacant ? 'Espaço Vago (Clique para nomear)' : 'Nome da Habilidade'}" style="flex:1.4; min-width:120px; font-size:0.75rem; background:#120e0a; color:#fff; border:1px solid #5a4228; padding:3px 6px; border-radius:3px;">
        <span style="font-size:0.68rem; color:#90cdf4;">Fórmula:</span>
        <input type="text" class="hero-sk-formula" value="${escapeHtml(sk.formula || '')}" placeholder="Ex: a.atk * 1.6" style="width:125px; font-size:0.72rem; font-family:monospace; background:#0d1117; color:#90cdf4; border:1px solid #2b6cb0; padding:3px 5px; border-radius:3px;" title="Fórmula de dano/cura (ex: a.atk * 1.5)">
        <span style="font-size:0.68rem; color:#a0aec0;">Mult:</span>
        <input type="number" class="hero-sk-mult" value="${Number(sk.damage_multiplier ?? 1.0)}" step="0.1" min="0" max="20" style="width:46px; font-size:0.72rem; background:#120e0a; color:#fff; border:1px solid #5a4228; padding:3px; border-radius:3px; text-align:center;" title="Multiplicador fallback">
        <span style="font-size:0.68rem; color:#b794f4;">Status:</span>
        <select class="hero-sk-effect" style="max-width:130px; font-size:0.71rem; background:#14101d; color:#d6bcfa; border:1px solid #6b46c1; padding:2px 4px; border-radius:3px;" title="Efeito/Status do motor">
          ${effOptions}
        </select>
        <span style="font-size:0.68rem; color:#ecc94b; font-weight:bold;">VFX:</span>
        <select class="hero-sk-anim" style="max-width:130px; font-size:0.71rem; background:#120e0a; color:#ecc94b; border:1px solid #705335; padding:2px 4px; border-radius:3px;" title="Animação VFX do jogo">
          ${animOptions}
        </select>
        <span style="font-size:0.68rem; color:#ecc94b; font-weight:bold;">Nv:</span>
        <input type="number" class="hero-sk-level" value="${sk.required_level || 1}" min="1" max="99" style="width:38px; font-size:0.72rem; background:#120e0a; color:#ecc94b; font-weight:bold; border:1px solid #ecc94b; padding:3px; border-radius:3px; text-align:center;" title="Nível mínimo para desbloquear">
        <span style="font-size:0.68rem; color:#a0aec0;">Custo(%):</span>
        <input type="number" class="hero-sk-cost" value="${costPctVal}" step="0.5" min="0" max="100" style="width:44px; font-size:0.72rem; background:#120e0a; color:#81e6d9; border:1px solid #2c7a7b; padding:3px; border-radius:3px; text-align:center;" title="Custo percentual do pool de energia">
        <span style="font-size:0.68rem; color:#a0aec0;">CD:</span>
        <input type="number" class="hero-sk-cd" value="${sk.cooldown_ms || 1000}" step="100" min="200" max="60000" style="width:52px; font-size:0.72rem; background:#120e0a; color:#fff; border:1px solid #5a4228; padding:3px; border-radius:3px; text-align:center;">ms
        <button type="button" class="btn-micro btn-edit-skill-vfx" style="background:#2b6cb0; color:#fff; border:1px solid #4299e1; padding:3px 7px; border-radius:3px; cursor:pointer; font-size:0.71rem; font-weight:bold;" title="Abrir Editor Visual de VFX desta habilidade">🎬 VFX</button>
      `;

      row.querySelector(".hero-sk-db-preset").onchange = (e) => {
        const pickedId = e.target.value;
        if (!pickedId) return;
        const tpl = (skillsCache || []).find((x) => x.id === pickedId);
        if (!tpl) return;
        sk.name = tpl.name;
        sk.description = tpl.description || "";
        sk.energy_cost = Number(tpl.energy_cost) || 0;
        sk.cooldown_ms = Number(tpl.cooldown_ms) || 1000;
        sk.range = Number(tpl.range) || 60;
        sk.damage_multiplier = Number(tpl.damage_multiplier) || 1.0;
        sk.target_mode = tpl.target_mode || "single_enemy";
        sk.effect_type = tpl.effect_type || "damage";
        sk.duration_ms = Number(tpl.duration_ms) || 0;
        sk.animation_id = tpl.animation_id || "anim_slash";
        sk.cast_anim = tpl.cast_anim || "lunge";
        sk.icon_url = tpl.icon_url || "/assets/icons/sk_sword.png";
        sk.formula = tpl.formula || "";
        sk.is_vacant = false;
        renderHeroSkillsTable();
        showToast(`Habilidade "${tpl.name}" vinculada ao Slot ${slotNum}! Clique em Salvar Habilidades para gravar.`, "info");
      };

      row.querySelector(".btn-change-sk-icon").onclick = () => {
        openIconPickerModal(null, null, (path) => {
          sk.icon_url = path;
          row.querySelector(".hero-sk-icon-img").src = path;
        });
      };
      row.querySelector(".hero-sk-name").onchange = (e) => sk.name = e.target.value;
      row.querySelector(".hero-sk-formula").onchange = (e) => sk.formula = e.target.value;
      row.querySelector(".hero-sk-mult").onchange = (e) => sk.damage_multiplier = parseFloat(e.target.value) || 1.0;
      row.querySelector(".hero-sk-effect").onchange = (e) => sk.effect_type = e.target.value;
      row.querySelector(".hero-sk-anim").onchange = (e) => sk.animation_id = e.target.value;
      row.querySelector(".hero-sk-level").onchange = (e) => sk.required_level = parseInt(e.target.value, 10) || 1;
      row.querySelector(".hero-sk-cost").onchange = (e) => sk.energy_cost = parseFloat(e.target.value) || 0;
      row.querySelector(".hero-sk-cd").onchange = (e) => sk.cooldown_ms = parseInt(e.target.value, 10) || 1000;
      row.querySelector(".btn-edit-skill-vfx").onclick = () => openSkillVfxEditorModal(sk);

      container.appendChild(row);
    });
  }

  async function saveHeroSkills() {
    const heroId = document.getElementById("cl-id")?.value;
    if (!heroId || currentHeroSkills.length === 0) return;

    try {
      const res = await fetch(`/api/admin/heroes/${heroId}/skills`, {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({ skills: currentHeroSkills })
      });
      const data = await res.json();
      if (data.ok) {
        showToast("Árvore de 16 habilidades e níveis de desbloqueio salvos com sucesso!", "success");
      }
    } catch(err) {
      showToast("Erro ao salvar habilidades do herói: " + err.message, "error");
    }
  }

  document.getElementById("btn-save-hero-skills")?.addEventListener("click", saveHeroSkills);

  // =========================================================================
  // MODAL: EDITOR VISUAL DE VFX EMBUTIDO NA HABILIDADE
  // =========================================================================
  let activeVfxSkillRef = null;
  let skVfxRafId = null;
  const skVfxImgCache = new Map();

  function getSkillVfxCfg(sk) {
    let cfg = sk?.vfx_config || {};
    if (typeof cfg === "string") {
      try { cfg = JSON.parse(cfg); } catch { cfg = {}; }
    }
    return cfg && typeof cfg === "object" ? cfg : {};
  }

  function resolveAnimEntry(animId) {
    const list = Array.isArray(ctx.state.animationsCache) ? ctx.state.animationsCache : [];
    const clean = String(animId || "anim_slash").replace(/^anim_/, "");
    return list.find((a) => a.id === animId || a.id === clean || a.name === clean || `anim_${a.name}` === animId) || null;
  }

  function resolveAnimUrl(animId) {
    const found = resolveAnimEntry(animId);
    const clean = String(animId || "anim_slash").replace(/^anim_/, "");
    const rawUrl = found?.url || `/assets/animations/${clean}.png`;
    return (rawUrl.startsWith("/") || rawUrl.startsWith("http") || rawUrl.startsWith("data:")) ? rawUrl : `/assets/animations/${rawUrl}`;
  }

  function drawSkillVfxPreviewLoop(once = false) {
    if (skVfxRafId) { cancelAnimationFrame(skVfxRafId); skVfxRafId = null; }
    const canvas = document.getElementById("skill-vfx-live-canvas");
    if (!canvas) return;
    const ctx2d = canvas.getContext("2d");

    const animId = document.getElementById("sk-vfx-anim-id")?.value || "anim_slash";
    const scale = parseFloat(document.getElementById("sk-vfx-scale")?.value || "1.0") || 1.0;
    const rangePx = Math.max(20, parseInt(document.getElementById("sk-vfx-range")?.value || "120", 10) || 120);
    const color = document.getElementById("sk-vfx-color")?.value || "#ffffff";
    const colorSec = document.getElementById("sk-vfx-color-sec")?.value || "#ecc94b";
    const duration = Math.max(150, parseInt(document.getElementById("sk-vfx-duration")?.value || "750", 10) || 750);
    const opacity = Math.max(0.2, Math.min(1, parseFloat(document.getElementById("sk-vfx-opacity")?.value || "1.0") || 1.0));
    const rotDeg = parseInt(document.getElementById("sk-vfx-rotation")?.value || "0", 10) || 0;
    const loopOn = !once && Boolean(document.getElementById("chk-sk-vfx-loop")?.checked);

    const url = resolveAnimUrl(animId);
    let img = skVfxImgCache.get(url);
    if (!img) {
      img = new Image();
      img.src = url;
      skVfxImgCache.set(url, img);
    }

    const startTime = performance.now();
    const renderFrame = (now) => {
      const modal = document.getElementById("modal-skill-vfx-editor");
      if (!modal || modal.classList.contains("hidden")) { skVfxRafId = null; return; }

      const elapsed = now - startTime;
      const progress = loopOn ? ((elapsed % duration) / duration) : Math.min(1, elapsed / duration);

      ctx2d.clearRect(0, 0, canvas.width, canvas.height);
      ctx2d.fillStyle = "#0e0c0a";
      ctx2d.fillRect(0, 0, canvas.width, canvas.height);

      // Chão neutro com grade
      ctx2d.strokeStyle = "#1d1813";
      ctx2d.lineWidth = 1;
      for (let x = 0; x < canvas.width; x += 24) {
        ctx2d.beginPath(); ctx2d.moveTo(x, 0); ctx2d.lineTo(x, canvas.height); ctx2d.stroke();
      }
      for (let y = 0; y < canvas.height; y += 24) {
        ctx2d.beginPath(); ctx2d.moveTo(0, y); ctx2d.lineTo(canvas.width, y); ctx2d.stroke();
      }

      const cx = canvas.width / 2;
      const cy = canvas.height / 2 + 8;

      // Marcador visual de alcance (px)
      const visualRad = Math.min(110, Math.max(18, rangePx * 0.42));
      ctx2d.save();
      ctx2d.strokeStyle = colorSec;
      ctx2d.globalAlpha = 0.45;
      ctx2d.lineWidth = 1.5;
      ctx2d.setLineDash([5, 4]);
      ctx2d.beginPath();
      ctx2d.arc(cx, cy, visualRad, 0, Math.PI * 2);
      ctx2d.stroke();
      ctx2d.setLineDash([]);
      ctx2d.fillStyle = colorSec;
      ctx2d.font = "bold 10px monospace";
      ctx2d.textAlign = "center";
      ctx2d.fillText(`Alcance: ${rangePx}px`, cx, cy + visualRad + 13);
      ctx2d.restore();

      // Desenha VFX real (spritesheet 5 colunas ou fallback geométrico)
      ctx2d.save();
      ctx2d.translate(cx, cy);
      if (rotDeg) ctx2d.rotate((rotDeg * Math.PI) / 180);
      ctx2d.globalAlpha = opacity;

      if (img.complete && img.naturalWidth > 0) {
        const entry = resolveAnimEntry(animId);
        const isPvfx = Boolean(entry?.isPvfx);
        const fw = isPvfx ? Math.max(8, Number(entry.frameWidth || 64)) : Math.max(32, Math.floor(img.naturalWidth / 5));
        const fh = isPvfx ? Math.max(8, Number(entry.frameHeight || 64)) : fw;
        const cols = Math.max(1, Math.floor(img.naturalWidth / fw));
        const rows = Math.max(1, Math.floor(img.naturalHeight / fh));
        const totalFrames = isPvfx ? Math.max(1, Number(entry.frameCount || (cols * rows))) : Math.min(cols * rows, 25);
        const fIdx = Math.min(totalFrames - 1, Math.floor(progress * totalFrames));
        const col = fIdx % cols;
        const row = Math.floor(fIdx / cols);
        const baseDisplay = isPvfx ? Math.max(48, Math.min(112, Math.round(Math.max(fw, fh) * (fw <= 48 ? 1.8 : 1.1)))) : 96;
        const dw = Math.round(baseDisplay * scale);
        const dh = Math.round((fh / Math.max(1, fw)) * dw);
        ctx2d.imageSmoothingEnabled = false;
        ctx2d.drawImage(img, col * fw, row * fh, fw, fh, -dw / 2, -dh / 2, dw, dh);
        if (color.toLowerCase() !== "#ffffff") {
          ctx2d.globalCompositeOperation = "source-atop";
          ctx2d.fillStyle = color;
          ctx2d.globalAlpha = 0.38 * opacity;
          ctx2d.fillRect(-dw / 2, -dh / 2, dw, dh);
        }
        const badge = document.getElementById("sk-vfx-frame-badge");
        if (badge) badge.textContent = `Quadro ${fIdx + 1}/${totalFrames} • ${scale.toFixed(1)}x`;
      } else {
        ctx2d.strokeStyle = color;
        ctx2d.lineWidth = 3;
        ctx2d.beginPath();
        ctx2d.arc(0, 0, Math.round(42 * scale * (0.3 + 0.7 * progress)), 0, Math.PI * 2);
        ctx2d.stroke();
      }
      ctx2d.restore();

      if (loopOn || progress < 1) {
        skVfxRafId = requestAnimationFrame(renderFrame);
      } else {
        skVfxRafId = null;
      }
    };
    skVfxRafId = requestAnimationFrame(renderFrame);
  }

  function populateSkillVfxAnimDropdown(catFilter = "all", selectedId = null) {
    const animSel = document.getElementById("sk-vfx-anim-id");
    if (!animSel) return;
    const allList = Array.isArray(ctx.state.animationsCache) ? ctx.state.animationsCache : [];
    const filtered = allList.filter((a) => {
      if (catFilter === "all") return true;
      if (catFilter === "rpgmaker") return !a.isPvfx;
      return String(a.category || "").toLowerCase() === String(catFilter).toLowerCase();
    });
    let opts = catFilter === "all" || catFilter === "rpgmaker" ? `<option value="anim_slash">🎬 Padrão (anim_slash)</option>` : "";
    filtered.forEach((a) => {
      const val = a.isPvfx ? a.id : (a.id.startsWith("anim_") ? a.id : `anim_${a.name || a.id}`);
      opts += `<option value="${escapeHtml(val)}">${a.isPvfx ? "✨" : "🎬"} ${escapeHtml(a.name || a.id)}</option>`;
    });
    animSel.innerHTML = opts;
    if (selectedId) animSel.value = selectedId;
  }

  async function openSkillVfxEditorModal(sk) {
    activeVfxSkillRef = sk;
    const modal = document.getElementById("modal-skill-vfx-editor");
    if (!modal) return;
    if (!ctx.state.pvfxCatalog) {
      try {
        const pvRes = await fetch("/assets/vfx/pvfx_catalog.json");
        if (pvRes.ok) {
          const pvJson = await pvRes.json();
          ctx.state.pvfxCatalog = pvJson;
          const mergedMap = new Map();
          for (const e of (pvJson.effects || [])) {
            mergedMap.set(e.id, {
              id: e.id, name: `[PVFX ${e.category}] ${e.name}`, category: e.category, isPvfx: true,
              url: e.url, frameWidth: e.frameWidth, frameHeight: e.frameHeight, frameCount: e.frameCount, fps: e.fps, loop: e.loop
            });
          }
          for (const dbAnim of (ctx.state.animationsCache || [])) {
            const prev = mergedMap.get(dbAnim.id) || {};
            mergedMap.set(dbAnim.id, { ...prev, ...dbAnim, isPvfx: prev.isPvfx || String(dbAnim.id || "").startsWith("pvfx:") });
          }
          ctx.state.animationsCache = Array.from(mergedMap.values());
        }
      } catch (_) {}
    }
    document.getElementById("sk-vfx-modal-title").textContent = `${sk.name || "Habilidade"} (Slot ${sk.slot || 1})`;

    const catSel = document.getElementById("sk-vfx-category-filter");
    const curAnimEntry = resolveAnimEntry(sk.animation_id);
    const initialCat = curAnimEntry?.isPvfx ? curAnimEntry.category : "all";
    if (catSel) {
      const cats = Array.isArray(ctx.state.pvfxCatalog?.categories) ? ctx.state.pvfxCatalog.categories : [];
      catSel.innerHTML = `<option value="all">Todas as Categorias (${(ctx.state.animationsCache || []).length})</option><option value="rpgmaker">🎬 RPG Maker Clássico</option>` +
        cats.map((c) => `<option value="${escapeHtml(c)}">✨ PVFX: ${escapeHtml(c)}</option>`).join("");
      catSel.value = initialCat;
    }
    populateSkillVfxAnimDropdown(initialCat, sk.animation_id || "anim_slash");

    const cfg = getSkillVfxCfg(sk);
    const scaleVal = Number(cfg.scale || 1.0);
    document.getElementById("sk-vfx-range").value = Number(cfg.range || sk.range || 120);
    document.getElementById("sk-vfx-scale").value = scaleVal;
    document.getElementById("sk-vfx-scale-val").textContent = `${scaleVal.toFixed(1)}x`;
    document.getElementById("sk-vfx-color").value = cfg.color || "#ffffff";
    document.getElementById("sk-vfx-color-sec").value = cfg.colorSecondary || "#ecc94b";
    document.getElementById("sk-vfx-duration").value = Number(cfg.duration || 750);
    document.getElementById("sk-vfx-opacity").value = Number(cfg.opacity ?? 1.0);
    document.getElementById("sk-vfx-rotation").value = Number(cfg.rotation || 0);

    modal.classList.remove("hidden");
    drawSkillVfxPreviewLoop(false);
  }

  document.getElementById("btn-close-skill-vfx-editor")?.addEventListener("click", () => {
    document.getElementById("modal-skill-vfx-editor")?.classList.add("hidden");
    if (skVfxRafId) { cancelAnimationFrame(skVfxRafId); skVfxRafId = null; }
  });
  document.getElementById("sk-vfx-category-filter")?.addEventListener("change", (e) => {
    populateSkillVfxAnimDropdown(e.target.value, null);
    drawSkillVfxPreviewLoop(false);
  });
  document.getElementById("btn-sk-vfx-play")?.addEventListener("click", () => drawSkillVfxPreviewLoop(true));
  ["sk-vfx-anim-id", "sk-vfx-range", "sk-vfx-scale", "sk-vfx-color", "sk-vfx-color-sec", "sk-vfx-duration", "sk-vfx-opacity", "sk-vfx-rotation", "chk-sk-vfx-loop"].forEach((id) => {
    document.getElementById(id)?.addEventListener("input", () => {
      if (id === "sk-vfx-scale") {
        const v = parseFloat(document.getElementById("sk-vfx-scale")?.value || "1.0") || 1.0;
        document.getElementById("sk-vfx-scale-val").textContent = `${v.toFixed(1)}x`;
      }
      drawSkillVfxPreviewLoop(false);
    });
  });
  document.getElementById("btn-save-skill-vfx")?.addEventListener("click", async () => {
    if (!activeVfxSkillRef) return;
    const animId = document.getElementById("sk-vfx-anim-id")?.value || "anim_slash";
    const range = Math.max(20, parseInt(document.getElementById("sk-vfx-range")?.value || "120", 10) || 120);
    const vfxCfg = {
      scale: parseFloat(document.getElementById("sk-vfx-scale")?.value || "1.0") || 1.0,
      color: document.getElementById("sk-vfx-color")?.value || "#ffffff",
      colorSecondary: document.getElementById("sk-vfx-color-sec")?.value || "#ecc94b",
      duration: Math.max(150, parseInt(document.getElementById("sk-vfx-duration")?.value || "750", 10) || 750),
      opacity: Math.max(0.2, Math.min(1, parseFloat(document.getElementById("sk-vfx-opacity")?.value || "1.0") || 1.0)),
      rotation: parseInt(document.getElementById("sk-vfx-rotation")?.value || "0", 10) || 0,
      range
    };
    activeVfxSkillRef.animation_id = animId;
    activeVfxSkillRef.range = range;
    activeVfxSkillRef.vfx_config = JSON.stringify(vfxCfg);
    renderHeroSkillsTable();
    await saveHeroSkills();
    document.getElementById("modal-skill-vfx-editor")?.classList.add("hidden");
    if (skVfxRafId) { cancelAnimationFrame(skVfxRafId); skVfxRafId = null; }
  });

  // =========================================================================
  // MODAL: SIMULADOR REAL DE COMBATE / DPS (POST /api/admin/simulate-combat)
  // =========================================================================
  const SIM_EQUIP_SLOTS = [
    { key: "arma_primaria", label: "Arma Principal", match: (it) => ["weapon", "arma_primaria", "mainhand", "steel_sword", "weapon_any"].includes(String(it.equip_slot || "").toLowerCase()) || String(it.type || "").toLowerCase() === "weapon" },
    { key: "arma_secundaria", label: "Arma Secundária", match: (it) => ["arma_secundaria", "offhand", "silver_sword", "weapon_any"].includes(String(it.equip_slot || "").toLowerCase()) },
    { key: "vestimenta", label: "Armadura", match: (it) => ["vestimenta", "armor"].includes(String(it.equip_slot || "").toLowerCase()) || String(it.type || "").toLowerCase() === "armor" },
    { key: "botas", label: "Botas", match: (it) => ["botas", "boots"].includes(String(it.equip_slot || "").toLowerCase()) || String(it.type || "").toLowerCase() === "boots" },
    { key: "luvas", label: "Luvas", match: (it) => ["luvas", "gloves"].includes(String(it.equip_slot || "").toLowerCase()) || String(it.type || "").toLowerCase() === "gloves" },
    { key: "acessorio_1", label: "Acessório 1", match: (it) => ["acessorio", "acessorio_1", "acessorio_2", "accessory", "amulet", "ring", "trophy"].includes(String(it.equip_slot || "").toLowerCase()) || String(it.type || "").toLowerCase() === "accessory" },
    { key: "acessorio_2", label: "Acessório 2", match: (it) => ["acessorio", "acessorio_1", "acessorio_2", "accessory", "amulet", "ring", "trophy"].includes(String(it.equip_slot || "").toLowerCase()) || String(it.type || "").toLowerCase() === "accessory" }
  ];

  function refreshSimulatorHeroStances() {
    const hSel = document.getElementById("sim-hero-id");
    const stSel = document.getElementById("sim-stance");
    if (!hSel || !stSel) return;
    const hid = hSel.value || "geralt";
    const both = window.HERO_STANCES?.[hid] || null;
    const labelA = both?.mode_a?.name ? `Modo A — ${both.mode_a.name}` : "Modo A";
    const labelB = both?.mode_b?.name ? `Modo B — ${both.mode_b.name}` : "Modo B";
    const curVal = stSel.value || "A";
    stSel.innerHTML = `<option value="A">${escapeHtml(labelA)}</option><option value="B">${escapeHtml(labelB)}</option>`;
    stSel.value = curVal;
  }

  function openCombatSimulatorModal() {
    const modal = document.getElementById("modal-combat-simulator");
    if (!modal) return;
    const hSel = document.getElementById("sim-hero-id");
    const mSel = document.getElementById("sim-monster-id");
    if (hSel && Array.isArray(classesCache)) {
      const curH = document.getElementById("cl-id")?.value || hSel.value || "geralt";
      hSel.innerHTML = classesCache.map((h) => `<option value="${escapeHtml(h.id)}" ${h.id === curH ? "selected" : ""}>${escapeHtml(h.name || h.id)}</option>`).join("");
    }
    refreshSimulatorHeroStances();
    if (mSel && Array.isArray(monstersCache)) {
      const sortedM = [...monstersCache].sort((a, b) => Number(b.is_boss || 0) - Number(a.is_boss || 0) || Number(a.level || 1) - Number(b.level || 1));
      mSel.innerHTML = sortedM.map((m) => `<option value="${escapeHtml(m.id)}">${m.is_boss ? "👑 " : ""}Nv.${m.level || 1} ${escapeHtml(m.name || m.id)}</option>`).join("");
    }

    const eqGrid = document.getElementById("sim-equipment-grid");
    if (eqGrid && !eqGrid.dataset.built) {
      eqGrid.dataset.built = "1";
      const allItems = Array.isArray(itemsCache) ? itemsCache : [];
      eqGrid.innerHTML = SIM_EQUIP_SLOTS.map((sl) => {
        const opts = allItems.filter(sl.match).map((it) => `<option value="${escapeHtml(it.id)}">${escapeHtml(it.name || it.id)}</option>`).join("");
        return `
          <div style="display:flex; align-items:center; gap:4px; background:#0b0806; border:1px solid #3a2b1c; padding:4px 6px; border-radius:4px;">
            <span style="font-size:0.68rem; color:#a0aec0; width:72px; flex-shrink:0;">${sl.label}:</span>
            <select class="sim-eq-item" data-slot="${sl.key}" style="flex:1; min-width:0; background:#14100c; color:#fff; border:1px solid #5a4228; padding:2px 4px; border-radius:3px; font-size:0.7rem;">
              <option value="">-- Nenhum --</option>
              ${opts}
            </select>
            <input type="number" class="sim-eq-upg" data-slot="${sl.key}" value="0" min="0" max="10" title="Melhoria (+0 a +10)" style="width:36px; background:#14100c; color:#ecc94b; border:1px solid #5a4228; padding:2px; border-radius:3px; font-size:0.7rem; text-align:center;">
          </div>
        `;
      }).join("");
    }

    const skChecks = document.getElementById("sim-skills-checks");
    if (skChecks && !skChecks.dataset.built) {
      skChecks.dataset.built = "1";
      skChecks.innerHTML = [1, 2, 3, 4, 5, 6, 7, 8].map((s) => `
        <label style="display:inline-flex; align-items:center; gap:3px; cursor:pointer;">
          <input type="checkbox" class="sim-sk-slot-chk" value="${s}" checked> S${s}
        </label>
      `).join("");
    }

    modal.classList.remove("hidden");
  }

  document.getElementById("sim-hero-id")?.addEventListener("change", refreshSimulatorHeroStances);
  document.getElementById("btn-sim-upgrade-all")?.addEventListener("click", () => {
    const val = Math.max(0, Math.min(10, parseInt(document.getElementById("sim-upgrade-all-val")?.value || "0", 10) || 0));
    document.querySelectorAll(".sim-eq-upg").forEach((inp) => { inp.value = String(val); });
  });
  document.getElementById("btn-open-combat-sim")?.addEventListener("click", openCombatSimulatorModal);
  document.getElementById("btn-close-combat-sim")?.addEventListener("click", () => {
    document.getElementById("modal-combat-simulator")?.classList.add("hidden");
  });
  document.getElementById("btn-run-combat-sim")?.addEventListener("click", async () => {
    const heroId = document.getElementById("sim-hero-id")?.value;
    const heroLevel = Number(document.getElementById("sim-hero-level")?.value || 10);
    const monsterId = document.getElementById("sim-monster-id")?.value;
    const stance = document.getElementById("sim-stance")?.value || "A";
    const useSkills = document.getElementById("sim-use-skills")?.value !== "0";
    const enabledSkills = Array.from(document.querySelectorAll(".sim-sk-slot-chk:checked")).map((c) => Number(c.value));
    const equipment = [];
    document.querySelectorAll(".sim-eq-item").forEach((sel) => {
      if (!sel.value) return;
      const slot = sel.dataset.slot;
      const upg = Number(document.querySelector(`.sim-eq-upg[data-slot="${slot}"]`)?.value || 0);
      equipment.push({ slot, itemId: sel.value, upgradeLevel: upg });
    });
    const resEl = document.getElementById("sim-combat-result");
    if (!heroId || !monsterId || !resEl) return;
    resEl.innerHTML = "⏳ Simulando combate com as fórmulas reais...";
    try {
      const resp = await fetch("/api/admin/simulate-combat", {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({ heroId, heroLevel, monsterId, stance, useSkills, enabledSkills, equipment })
      });
      const data = await resp.json();
      if (!data.ok) {
        resEl.innerHTML = `<span style="color:#fc8181;">Erro: ${escapeHtml(data.error || "Falha na simulação")}</span>`;
        return;
      }
      const { hero: h, monster: m, simulation: s } = data;
      const vColor = s.verdict === "Vence Solo" ? "#68d391" : (s.verdict === "Arriscado" ? "#f6e05e" : "#fc8181");
      const skillsSummary = Array.isArray(s.skillBreakdown) && s.skillBreakdown.length > 0
        ? `<div style="margin-top:8px; font-size:0.72rem; color:#cbd5e0; border-top:1px solid #2d3748; padding-top:6px;"><b>Rotação:</b> ${s.skillBreakdown.map((b) => `S${b.slot} ${escapeHtml(b.name)} (~${b.avgHit} dmg / ${b.cdSec}s)`).join(" • ")}</div>`
        : "";
      resEl.innerHTML = `
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:10px;">
          <div style="background:#16120c; border:1px solid #4a3828; padding:8px; border-radius:4px;">
            <div style="color:#ecc94b; font-weight:bold; margin-bottom:4px;">🧙 ${escapeHtml(h.name)} (Lv. ${h.level}) · <span style="color:#90cdf4;">${escapeHtml(h.stanceLabel || "")}</span></div>
            <div>HP: <b>${h.hp}</b> | Energia: <b>${h.energy}</b> | Equips: <b>${h.equippedCount || 0}</b></div>
            <div>ATK: <b>${h.atk}</b> | MATK: <b>${h.matk}</b></div>
            <div>DEF: <b>${h.def}</b> | MDEF: <b>${h.mdef}</b></div>
            <div>Crit: <b>${h.critChance}%</b> (${h.critDamage}%) | Regen: <b>${h.roleRegenPct}%/s</b></div>
          </div>
          <div style="background:#161010; border:1px solid #5c2b29; padding:8px; border-radius:4px;">
            <div style="color:#fc8181; font-weight:bold; margin-bottom:4px;">${m.isBoss ? "👑 " : '<img src="/assets/icons/witchericon.png" alt="" style="width:14px;height:14px;border-radius:3px;vertical-align:middle;object-fit:cover;margin-right:4px;">'}${escapeHtml(m.name)} (Lv. ${m.level})</div>
            <div>HP: <b>${m.hp}</b></div>
            <div>ATK: <b>${m.atk}</b> | MATK: <b>${m.matk}</b></div>
            <div>DEF: <b>${m.def}</b> | MDEF: <b>${m.mdef}</b></div>
            <div>Intervalo Ataque: <b>${m.attackCooldownMs}ms</b></div>
          </div>
        </div>
        <div style="background:#121917; border:1px solid #2c7a7b; padding:10px; border-radius:4px;">
          <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:8px;">
            <div>
              <div>Dano Médio/Skill: <b>${s.avgHitDamage}</b> (Básico: ${s.basicHitAvg}) | DPS Real: <b style="color:#81e6d9;">${s.estimatedDps}</b></div>
              <div>TTK (Abater): <b style="color:#68d391;">${s.ttkSec}s</b> | TTD (Morrer): <b style="color:#feb2b2;">${s.ttdSec}s</b> (DPS Inimigo: ${s.monsterDps} · Sustain: ${s.energySustainPct}%)</div>
            </div>
            <div style="font-size:1rem; font-weight:900; color:${vColor}; border:1px solid ${vColor}; padding:4px 10px; border-radius:4px;">
              ${escapeHtml(s.verdict)}
            </div>
          </div>
          ${skillsSummary}
        </div>
      `;
    } catch (err) {
      resEl.innerHTML = `<span style="color:#fc8181;">Erro: ${escapeHtml(err.message)}</span>`;
    }
  });

  // =========================================================================
  // MOTOR MATEMÁTICO & GRÁFICO INTERATIVO DE CURVAS RPG MAKER MV / MZ
  // =========================================================================
  function calcRpgExpForLevel(level, p) {
    const lvl = Math.max(1, Math.min(99, Math.floor(level)));
    if (lvl <= 1) return 0;
    const base = Number(p.base || 30);
    const extra = Number(p.extra || 20);
    const accA = Number(p.accA || 30);
    const accB = Number(p.accB || 30);

    let total = 0;
    for (let i = 1; i < lvl; i++) {
      let value = Math.round((base * Math.pow(i - 1, 0.9 + accA / 250) * i * (i + 1)) / (6 + extra * 0.1));
      value += Math.round((value * (i - 1) * accB) / 2000);
      total += value;
    }
    return total;
  }

  function calcRpgStatForLevel(level, curve, fallback1 = 500, fallbackGain = 35) {
    const lvl = Math.max(1, Math.min(99, Math.floor(level)));
    if (lvl === 1) return Number(curve?.val1 || fallback1);
    if (curve && curve.val1 !== undefined && curve.val99 !== undefined) {
      const val1 = Number(curve.val1);
      const val99 = Number(curve.val99);
      const gamma = Number(curve.gamma || 1.0);
      const progress = (lvl - 1) / 98;
      return Math.round(val1 + (val99 - val1) * Math.pow(progress, gamma));
    }
    return Math.round(fallback1 + (lvl - 1) * fallbackGain);
  }

  function openRpgCurveEditorModal() {
    const modal = document.getElementById("modal-rpg-curve-editor");
    if (!modal) return;

    const heroName = document.getElementById("cl-name")?.value || "Personagem";
    document.getElementById("curve-hero-name").textContent = heroName;

    // Sincroniza curvas com o herói atual selecionado
    if (selectedHeroClass) {
      try {
        if (selectedHeroClass.exp_curve) {
          selectedHeroExpCurve = typeof selectedHeroClass.exp_curve === "string" ? JSON.parse(selectedHeroClass.exp_curve) : selectedHeroClass.exp_curve;
        }
      } catch(e) {}
      try {
        if (selectedHeroClass.stat_curves) {
          selectedHeroStatCurves = typeof selectedHeroClass.stat_curves === "string" ? JSON.parse(selectedHeroClass.stat_curves) : selectedHeroClass.stat_curves;
        }
      } catch(e) {}
    }

    // Inicializa valores nos inputs de EXP
    document.getElementById("exp-base").value = selectedHeroExpCurve.base || 30;
    document.getElementById("lbl-exp-base").textContent = selectedHeroExpCurve.base || 30;
    document.getElementById("exp-extra").value = selectedHeroExpCurve.extra || 20;
    document.getElementById("lbl-exp-extra").textContent = selectedHeroExpCurve.extra || 20;
    document.getElementById("exp-acca").value = selectedHeroExpCurve.accA || 30;
    document.getElementById("lbl-exp-acca").textContent = selectedHeroExpCurve.accA || 30;
    document.getElementById("exp-accb").value = selectedHeroExpCurve.accB || 30;
    document.getElementById("lbl-exp-accb").textContent = selectedHeroExpCurve.accB || 30;

    modal.classList.remove("hidden");
    switchCurveTab("exp");
  }

  function closeRpgCurveEditorModal() {
    const modal = document.getElementById("modal-rpg-curve-editor");
    if (modal) modal.classList.add("hidden");
  }

  document.getElementById("btn-open-curve-editor")?.addEventListener("click", openRpgCurveEditorModal);
  document.getElementById("btn-close-curve-editor")?.addEventListener("click", closeRpgCurveEditorModal);

  function switchCurveTab(tabKey) {
    activeCurveType = tabKey;
    document.querySelectorAll("#curve-tabs-bar button").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.curve === tabKey);
    });

    const isExp = tabKey === "exp";
    const expPanel = document.getElementById("panel-curve-exp");
    const statPanel = document.getElementById("panel-curve-stat");
    if (expPanel) expPanel.style.display = isExp ? "flex" : "none";
    if (statPanel) statPanel.style.display = isExp ? "none" : "flex";

    const titles = {
      exp: "Curva de EXP Acumulada (Nível 1 a 99)",
      hp: "Curva de Vida Máxima (HP)",
      energy: "Curva de Vigor / Energia Máxima",
      physAtk: "Curva de Ataque Físico (a.atk)",
      magicAtk: "Curva de Ataque Mágico (a.mat)",
      physDef: "Curva de Defesa Física (b.def)",
      magicDef: "Curva de Defesa Mágica (b.mdf)",
      speed: "Curva de Velocidade de Movimento (px/s)"
    };
    document.getElementById("curve-canvas-title").textContent = `Gráfico: ${titles[tabKey] || tabKey} (Nível 1 a 99)`;

    if (!isExp) {
      document.getElementById("panel-stat-title").textContent = `⚙️ Parâmetros: ${titles[tabKey] || tabKey}`;
      const curve = selectedHeroStatCurves[tabKey] || { val1: 50, val99: 500, gamma: 1.05 };
      document.getElementById("stat-val1").value = curve.val1 || 50;
      document.getElementById("stat-val99").value = curve.val99 || 500;
      document.getElementById("stat-gamma").value = curve.gamma || 1.05;
      document.getElementById("lbl-stat-gamma").textContent = curve.gamma || 1.05;
    }

    renderCurveChart();
  }

  document.querySelectorAll("#curve-tabs-bar button").forEach(btn => {
    btn.addEventListener("click", () => switchCurveTab(btn.dataset.curve));
  });

  // Eventos de alteração dos sliders de EXP
  ["exp-base", "exp-extra", "exp-acca", "exp-accb"].forEach(id => {
    document.getElementById(id)?.addEventListener("input", (e) => {
      const key = id === "exp-base" ? "base" : id === "exp-extra" ? "extra" : id === "exp-acca" ? "accA" : "accB";
      selectedHeroExpCurve[key] = Number(e.target.value);
      document.getElementById(`lbl-${id}`).textContent = e.target.value;
      renderCurveChart();
    });
  });

  // Eventos de alteração dos inputs de Atributos
  ["stat-val1", "stat-val99", "stat-gamma"].forEach(id => {
    document.getElementById(id)?.addEventListener("input", (e) => {
      if (activeCurveType === "exp") return;
      selectedHeroStatCurves[activeCurveType] = selectedHeroStatCurves[activeCurveType] || {};
      if (id === "stat-val1") selectedHeroStatCurves[activeCurveType].val1 = Number(e.target.value);
      if (id === "stat-val99") selectedHeroStatCurves[activeCurveType].val99 = Number(e.target.value);
      if (id === "stat-gamma") {
        selectedHeroStatCurves[activeCurveType].gamma = Number(e.target.value);
        document.getElementById("lbl-stat-gamma").textContent = e.target.value;
      }
      renderCurveChart();
    });
  });

  // Presets rápidos de EXP
  document.getElementById("btn-preset-exp-default")?.addEventListener("click", () => {
    selectedHeroExpCurve = { base: 30, extra: 20, accA: 30, accB: 30 };
    updateExpSlidersUI();
  });
  document.getElementById("btn-preset-exp-fast")?.addEventListener("click", () => {
    selectedHeroExpCurve = { base: 22, extra: 15, accA: 25, accB: 20 };
    updateExpSlidersUI();
  });
  document.getElementById("btn-preset-exp-hard")?.addEventListener("click", () => {
    selectedHeroExpCurve = { base: 38, extra: 28, accA: 35, accB: 35 };
    updateExpSlidersUI();
  });
  document.getElementById("btn-preset-exp-late")?.addEventListener("click", () => {
    selectedHeroExpCurve = { base: 28, extra: 20, accA: 35, accB: 40 };
    updateExpSlidersUI();
  });

  function updateExpSlidersUI() {
    document.getElementById("exp-base").value = selectedHeroExpCurve.base;
    document.getElementById("lbl-exp-base").textContent = selectedHeroExpCurve.base;
    document.getElementById("exp-extra").value = selectedHeroExpCurve.extra;
    document.getElementById("lbl-exp-extra").textContent = selectedHeroExpCurve.extra;
    document.getElementById("exp-acca").value = selectedHeroExpCurve.accA;
    document.getElementById("lbl-exp-acca").textContent = selectedHeroExpCurve.accA;
    document.getElementById("exp-accb").value = selectedHeroExpCurve.accB;
    document.getElementById("lbl-exp-accb").textContent = selectedHeroExpCurve.accB;
    renderCurveChart();
  }

  // Presets rápidos de Atributos
  document.getElementById("btn-preset-stat-early")?.addEventListener("click", () => applyStatGammaPreset(0.8));
  document.getElementById("btn-preset-stat-linear")?.addEventListener("click", () => applyStatGammaPreset(1.0));
  document.getElementById("btn-preset-stat-standard")?.addEventListener("click", () => applyStatGammaPreset(1.1));
  document.getElementById("btn-preset-stat-late")?.addEventListener("click", () => applyStatGammaPreset(1.45));

  function applyStatGammaPreset(gamma) {
    if (activeCurveType === "exp") return;
    selectedHeroStatCurves[activeCurveType] = selectedHeroStatCurves[activeCurveType] || {};
    selectedHeroStatCurves[activeCurveType].gamma = gamma;
    document.getElementById("stat-gamma").value = gamma;
    document.getElementById("lbl-stat-gamma").textContent = gamma;
    renderCurveChart();
  }

  // Renderizador do Canvas do Gráfico
  function renderCurveChart(hoverLevel = null) {
    const canvas = document.getElementById("rpg-curve-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const padLeft = 60;
    const padRight = 20;
    const padTop = 20;
    const padBottom = 35;
    const chartW = w - padLeft - padRight;
    const chartH = h - padTop - padBottom;

    // Fundo do gráfico
    ctx.fillStyle = "#0a0705";
    ctx.fillRect(0, 0, w, h);

    // Calcula valores de 1 a 99
    const values = [];
    for (let lvl = 1; lvl <= 99; lvl++) {
      if (activeCurveType === "exp") {
        values.push(calcRpgExpForLevel(lvl, selectedHeroExpCurve));
      } else {
        values.push(calcRpgStatForLevel(lvl, selectedHeroStatCurves[activeCurveType], 50, 3));
      }
    }

    const minVal = values[0] || 0;
    const maxVal = Math.max(1, values[values.length - 1] || 1);

    // Linhas de grade horizontais e rótulos Y
    ctx.lineWidth = 1;
    ctx.strokeStyle = "#261d15";
    ctx.fillStyle = "#a0aec0";
    ctx.font = "10px monospace";
    ctx.textAlign = "right";

    const ySteps = 5;
    for (let i = 0; i <= ySteps; i++) {
      const y = padTop + (chartH / ySteps) * i;
      const v = Math.round(maxVal - (maxVal - minVal) * (i / ySteps));

      ctx.beginPath();
      ctx.moveTo(padLeft, y);
      ctx.lineTo(w - padRight, y);
      ctx.stroke();

      let label = v >= 1000000 ? (v / 1000000).toFixed(1) + "M" : v >= 1000 ? (v / 1000).toFixed(1) + "k" : v;
      ctx.fillText(label, padLeft - 8, y + 3);
    }

    // Linhas de grade verticais e rótulos X (Níveis 1, 10, 20.. 90, 99)
    ctx.textAlign = "center";
    const xMilestones = [1, 10, 20, 30, 40, 50, 60, 70, 80, 90, 99];
    xMilestones.forEach(lvl => {
      const x = padLeft + ((lvl - 1) / 98) * chartW;
      ctx.beginPath();
      ctx.moveTo(x, padTop);
      ctx.lineTo(x, padTop + chartH);
      ctx.stroke();

      ctx.fillText("N" + lvl, x, h - 14);
    });

    // Cores temáticas por curva
    const colors = {
      exp: { stroke: "#63b3ed", fillTop: "rgba(99, 179, 237, 0.35)", fillBot: "rgba(99, 179, 237, 0.0)" },
      hp: { stroke: "#fc8181", fillTop: "rgba(252, 129, 129, 0.35)", fillBot: "rgba(252, 129, 129, 0.0)" },
      energy: { stroke: "#f6e05e", fillTop: "rgba(246, 224, 94, 0.35)", fillBot: "rgba(246, 224, 94, 0.0)" },
      physAtk: { stroke: "#f6ad55", fillTop: "rgba(246, 173, 85, 0.35)", fillBot: "rgba(246, 173, 85, 0.0)" },
      magicAtk: { stroke: "#b794f4", fillTop: "rgba(183, 148, 244, 0.35)", fillBot: "rgba(183, 148, 244, 0.0)" },
      physDef: { stroke: "#68d391", fillTop: "rgba(104, 211, 145, 0.35)", fillBot: "rgba(104, 211, 145, 0.0)" },
      magicDef: { stroke: "#4fd1c5", fillTop: "rgba(79, 209, 197, 0.35)", fillBot: "rgba(79, 209, 197, 0.0)" },
      speed: { stroke: "#e2e8f0", fillTop: "rgba(226, 232, 240, 0.35)", fillBot: "rgba(226, 232, 240, 0.0)" }
    };
    const c = colors[activeCurveType] || colors.exp;

    // Área sob a curva com gradiente
    const grad = ctx.createLinearGradient(0, padTop, 0, padTop + chartH);
    grad.addColorStop(0, c.fillTop);
    grad.addColorStop(1, c.fillBot);

    ctx.beginPath();
    ctx.moveTo(padLeft, padTop + chartH);
    for (let lvl = 1; lvl <= 99; lvl++) {
      const x = padLeft + ((lvl - 1) / 98) * chartW;
      const v = values[lvl - 1];
      const y = padTop + chartH - ((v - minVal) / (maxVal - minVal || 1)) * chartH;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(padLeft + chartW, padTop + chartH);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    // Linha da curva
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = c.stroke;
    ctx.beginPath();
    for (let lvl = 1; lvl <= 99; lvl++) {
      const x = padLeft + ((lvl - 1) / 98) * chartW;
      const v = values[lvl - 1];
      const y = padTop + chartH - ((v - minVal) / (maxVal - minVal || 1)) * chartH;
      if (lvl === 1) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Pontos nos marcos principais
    xMilestones.forEach(lvl => {
      const x = padLeft + ((lvl - 1) / 98) * chartW;
      const v = values[lvl - 1];
      const y = padTop + chartH - ((v - minVal) / (maxVal - minVal || 1)) * chartH;
      ctx.fillStyle = c.stroke;
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.fill();
    });

    // Cursor / Interação ao passar o mouse
    if (hoverLevel && hoverLevel >= 1 && hoverLevel <= 99) {
      const hx = padLeft + ((hoverLevel - 1) / 98) * chartW;
      const hv = values[hoverLevel - 1];
      const hy = padTop + chartH - ((hv - minVal) / (maxVal - minVal || 1)) * chartH;
      const prevVal = hoverLevel > 1 ? values[hoverLevel - 2] : 0;
      const gain = hoverLevel > 1 ? (hv - prevVal) : hv;

      // Linha guia vertical pontilhada
      ctx.strokeStyle = "#ecc94b";
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(hx, padTop);
      ctx.lineTo(hx, padTop + chartH);
      ctx.stroke();
      ctx.setLineDash([]);

      // Ponto de destaque
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "#ecc94b";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(hx, hy, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Tooltip flutuante no canvas
      const tipText = `Nv ${hoverLevel}: ${hv.toLocaleString()} (+${gain.toLocaleString()})`;
      ctx.font = "bold 11px sans-serif";
      const tw = ctx.measureText(tipText).width + 12;
      let tx = hx - tw / 2;
      if (tx < padLeft) tx = padLeft;
      if (tx + tw > w - padRight) tx = w - padRight - tw;
      const ty = Math.max(padTop + 14, hy - 14);

      ctx.fillStyle = "rgba(18, 14, 10, 0.9)";
      ctx.strokeStyle = "#ecc94b";
      ctx.lineWidth = 1;
      ctx.fillRect(tx, ty - 12, tw, 18);
      ctx.strokeRect(tx, ty - 12, tw, 18);

      ctx.fillStyle = "#ecc94b";
      ctx.textAlign = "left";
      ctx.fillText(tipText, tx + 6, ty + 1);

      // Atualiza texto embaixo do canvas
      document.getElementById("curve-hover-readout").innerHTML = `
        <span><b>Nível ${hoverLevel}:</b> <span style="color:#ecc94b; font-weight:bold;">${hv.toLocaleString()}</span> (Ganho neste nível: <b style="color:#68d391;">+${gain.toLocaleString()}</b>)</span>
        <span style="color:#a0aec0;">${activeCurveType === 'exp' ? 'EXP Acumulada RPG Maker' : 'Atributo Base'}</span>
      `;
    }

    // Atualiza tabela de milestones rápidos
    const msRow = document.getElementById("curve-milestones-row");
    if (msRow) {
      const sampleLevels = [1, 10, 20, 30, 50, 75, 99];
      msRow.innerHTML = sampleLevels.map(lvl => {
        const val = values[lvl - 1];
        return `
          <div style="background:#1b140d; border:1px solid #5a4228; border-radius:3px; padding:3px 6px; text-align:center;">
            <span style="color:#a0aec0; display:block; font-size:0.68rem;">Nv ${lvl}</span>
            <b style="color:${c.stroke};">${val.toLocaleString()}</b>
          </div>
        `;
      }).join("");
    }
  }

  // Interação do mouse com o canvas
  const curveCanvas = document.getElementById("rpg-curve-canvas");
  if (curveCanvas) {
    curveCanvas.addEventListener("mousemove", (e) => {
      const rect = curveCanvas.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const scaleX = curveCanvas.width / rect.width;
      const canvasX = mouseX * scaleX;

      const padLeft = 60;
      const padRight = 20;
      const chartW = curveCanvas.width - padLeft - padRight;

      if (canvasX >= padLeft && canvasX <= curveCanvas.width - padRight) {
        const lvl = Math.round(1 + ((canvasX - padLeft) / chartW) * 98);
        renderCurveChart(lvl);
      }
    });

    curveCanvas.addEventListener("mouseleave", () => {
      renderCurveChart(null);
    });
  }

  // Salvar / Aplicar Curvas ao Herói
  document.getElementById("btn-apply-curves")?.addEventListener("click", () => {
    // Sincroniza médias nos inputs da tela principal
    const hp = selectedHeroStatCurves.hp || { val1: 520, val99: 5800 };
    const en = selectedHeroStatCurves.energy || { val1: 200, val99: 1800 };
    const atk = selectedHeroStatCurves.physAtk || { val1: 52, val99: 510 };
    const def = selectedHeroStatCurves.physDef || { val1: 24, val99: 260 };

    if (document.getElementById("cl-hp-per-level")) document.getElementById("cl-hp-per-level").value = Math.round((hp.val99 - hp.val1) / 98);
    if (document.getElementById("cl-energy-per-level")) document.getElementById("cl-energy-per-level").value = Math.round((en.val99 - en.val1) / 98);
    if (document.getElementById("cl-atk-per-level")) document.getElementById("cl-atk-per-level").value = Math.round((atk.val99 - atk.val1) / 98);
    if (document.getElementById("cl-def-per-level")) document.getElementById("cl-def-per-level").value = Math.round((def.val99 - def.val1) / 98);

    closeRpgCurveEditorModal();
    showToast("Curvas RPG Maker (EXP e Atributos Nv 1-99) aplicadas ao herói com sucesso!", "success");
  });

  document.getElementById("btn-reset-curves")?.addEventListener("click", () => {
    selectedHeroExpCurve = { base: 30, extra: 20, accA: 30, accB: 30 };
    selectedHeroStatCurves = {
      hp: { val1: 520, val99: 5800, gamma: 1.05 },
      energy: { val1: 200, val99: 1800, gamma: 1.0 },
      physAtk: { val1: 52, val99: 510, gamma: 1.05 },
      magicAtk: { val1: 35, val99: 380, gamma: 1.1 },
      physDef: { val1: 24, val99: 260, gamma: 1.0 },
      magicDef: { val1: 20, val99: 230, gamma: 1.0 },
      speed: { val1: 125, val99: 185, gamma: 0.95 }
    };
    updateExpSlidersUI();
    showToast("Curvas restauradas para o padrão oficial RPG Maker MV.", "info");
  });

  function populateHeroForm(cl) {
    selectedHeroClass = cl;
    try {
      selectedHeroExpCurve = typeof cl.exp_curve === "string" ? JSON.parse(cl.exp_curve) : (cl.exp_curve || { base: 30, extra: 20, accA: 30, accB: 30 });
    } catch(e) {
      selectedHeroExpCurve = { base: 30, extra: 20, accA: 30, accB: 30 };
    }
    try {
      selectedHeroStatCurves = typeof cl.stat_curves === "string" ? JSON.parse(cl.stat_curves) : (cl.stat_curves || {});
    } catch(e) {
      selectedHeroStatCurves = {};
    }
    const pane = document.querySelector("#tab-classes .editor-pane");
    if (pane) pane.scrollTop = 0;

    document.getElementById("cl-id").value = cl.id;
    document.getElementById("cl-id").readOnly = true;
    document.getElementById("cl-name").value = cl.name;
    document.getElementById("cl-title").value = cl.title || "";
    document.getElementById("cl-archetype").value = cl.archetype || "Bruxo Combatente";
    const subSel = document.getElementById("cl-subclass");
    if (subSel) subSel.value = cl.subclass || "Escola do Lobo";

    const heroSpKey = cl.sprite_key || "geralt";
    document.getElementById("cl-sprite").value = heroSpKey;
    updateHeroWalkImage(heroSpKey);

    const foundHeroSprite = spritesCache.find(s => s.key === heroSpKey);
    const frameWInput = document.getElementById("cl-frame-w");
    const frameHInput = document.getElementById("cl-frame-h");
    if (frameWInput) frameWInput.value = foundHeroSprite?.frame_w || foundHeroSprite?.frameWidth || 48;
    if (frameHInput) frameHInput.value = foundHeroSprite?.frame_h || foundHeroSprite?.frameHeight || 48;

    const avatarInput = document.getElementById("cl-avatar");
    if (avatarInput) avatarInput.value = cl.portrait_url || cl.icon_url || "/assets/icons/clean_icon_char.png";
    const avatarImg = document.getElementById("cl-avatar-preview-img");
    if (avatarImg) avatarImg.src = cl.portrait_url || cl.icon_url || "/assets/icons/clean_icon_char.png";

    // Curva de Atributos por Level Up
    const hpPerLvl = document.getElementById("cl-hp-per-level");
    if (hpPerLvl) hpPerLvl.value = cl.hp_per_level || 35;
    const energyPerLvl = document.getElementById("cl-energy-per-level");
    if (energyPerLvl) energyPerLvl.value = cl.energy_per_level || 15;
    const atkPerLvl = document.getElementById("cl-atk-per-level");
    if (atkPerLvl) atkPerLvl.value = cl.attack_per_level || 4;
    const defPerLvl = document.getElementById("cl-def-per-level");
    if (defPerLvl) defPerLvl.value = cl.defense_per_level || 2;

    document.getElementById("cl-hp").value = cl.base_hp;
    document.getElementById("cl-energy").value = cl.base_energy;
    document.getElementById("cl-attack").value = cl.base_attack || 48;
    const elMagAtk = document.getElementById("cl-magic-attack");
    if (elMagAtk) elMagAtk.value = cl.magic_attack || 35;
    document.getElementById("cl-defense").value = cl.base_defense || 22;
    const elMagDef = document.getElementById("cl-magic-defense");
    if (elMagDef) elMagDef.value = cl.magic_defense || 18;
    const elMoveSpd = document.getElementById("cl-move-speed");
    if (elMoveSpd) elMoveSpd.value = cl.move_speed || cl.base_speed || 125;
    const elAtkSpd = document.getElementById("cl-attack-speed");
    if (elAtkSpd) elAtkSpd.value = cl.attack_speed_ms || 800;
    const elResDebuff = document.getElementById("cl-res-debuff");
    if (elResDebuff) elResDebuff.value = cl.debuff_resistance || 20;
    const elResCrit = document.getElementById("cl-res-crit");
    if (elResCrit) elResCrit.value = cl.crit_resistance || 15;

    const critR = document.getElementById("cl-crit-rate");
    if (critR) critR.value = cl.crit_rate || 10;
    const critD = document.getElementById("cl-crit-dmg");
    if (critD) critD.value = cl.crit_dmg || 150;
    const dodge = document.getElementById("cl-dodge");
    if (dodge) dodge.value = cl.dodge || 8;
    const hpReg = document.getElementById("cl-hp-regen");
    if (hpReg) hpReg.value = cl.hp_regen || 5;
    const enReg = document.getElementById("cl-energy-regen");
    if (enReg) enReg.value = cl.energy_regen || 8;
    const resPhys = document.getElementById("cl-res-phys");
    if (resPhys) resPhys.value = cl.res_phys || 15;
    const resElem = document.getElementById("cl-res-elem");
    if (resElem) resElem.value = cl.res_elem || 10;
    const eqRest = document.getElementById("cl-equip-restrict");
    if (eqRest) eqRest.value = cl.equip_restrictions || cl.equip_restrict || "witcher_all";

    // Equipamentos Iniciais
    let initEquip = {};
    try {
      if (cl.initial_equipment) {
        initEquip = typeof cl.initial_equipment === "string" ? JSON.parse(cl.initial_equipment) : cl.initial_equipment;
      }
    } catch(e) {}
    populateHeroEquipmentSelects(initEquip);

    document.getElementById("cl-desc").value = cl.description || "";

    // Carrega habilidades do herói com seus níveis de desbloqueio
    loadHeroSkills(cl.id);
  }

  document.getElementById("btn-new-hero")?.addEventListener("click", () => {
    const pane = document.querySelector("#tab-classes .editor-pane");
    if (pane) pane.scrollTop = 0;

    const newId = "heroi_" + Math.floor(Math.random() * 899 + 100);
    document.getElementById("cl-id").value = newId;
    document.getElementById("cl-id").readOnly = false;
    document.getElementById("cl-name").value = "Novo Herói de Teméria";
    document.getElementById("cl-title").value = "Guerreiro Lendário";
    document.getElementById("cl-archetype").value = "Bruxo Combatente";
    if (document.getElementById("cl-subclass")) document.getElementById("cl-subclass").value = "Escola do Lobo";
    document.getElementById("cl-sprite").value = "geralt";
    updateHeroWalkImage("geralt");

    const avatarInput = document.getElementById("cl-avatar");
    if (avatarInput) avatarInput.value = "/assets/icons/clean_icon_char.png";
    const avatarImg = document.getElementById("cl-avatar-preview-img");
    if (avatarImg) avatarImg.src = "/assets/icons/clean_icon_char.png";

    if (document.getElementById("cl-hp-per-level")) document.getElementById("cl-hp-per-level").value = 35;
    if (document.getElementById("cl-energy-per-level")) document.getElementById("cl-energy-per-level").value = 15;
    if (document.getElementById("cl-atk-per-level")) document.getElementById("cl-atk-per-level").value = 4;
    if (document.getElementById("cl-def-per-level")) document.getElementById("cl-def-per-level").value = 2;

    document.getElementById("cl-hp").value = 500;
    document.getElementById("cl-energy").value = 200;
    document.getElementById("cl-attack").value = 50;
    if (document.getElementById("cl-magic-attack")) document.getElementById("cl-magic-attack").value = 35;
    document.getElementById("cl-defense").value = 22;
    if (document.getElementById("cl-magic-defense")) document.getElementById("cl-magic-defense").value = 18;
    if (document.getElementById("cl-move-speed")) document.getElementById("cl-move-speed").value = 125;
    if (document.getElementById("cl-attack-speed")) document.getElementById("cl-attack-speed").value = 800;
    if (document.getElementById("cl-res-debuff")) document.getElementById("cl-res-debuff").value = 20;
    if (document.getElementById("cl-res-crit")) document.getElementById("cl-res-crit").value = 15;
    document.getElementById("cl-crit-rate").value = 10;
    document.getElementById("cl-crit-dmg").value = 150;
    document.getElementById("cl-dodge").value = 8;
    document.getElementById("cl-hp-regen").value = 5;
    document.getElementById("cl-energy-regen").value = 8;
    document.getElementById("cl-res-phys").value = 15;
    document.getElementById("cl-res-elem").value = 10;
    document.getElementById("cl-equip-restrict").value = "witcher_all";
    document.getElementById("cl-desc").value = "História e feitos heroicos...";

    populateHeroEquipmentSelects({});
    currentHeroSkills = [];
    renderHeroSkillsTable();
    showToast("Novo herói pronto para criação!", "info");
  });

  document.getElementById("class-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const heroId = document.getElementById("cl-id").value;
    const initialEquipment = {
      weapon: document.getElementById("cl-init-weapon")?.value || "wp_iron_sword",
      armor: document.getElementById("cl-init-armor")?.value || "arm_kaer_morhen",
      amulet: document.getElementById("cl-init-amulet")?.value || "am_wolf"
    };

    const payload = {
      id: heroId,
      name: document.getElementById("cl-name").value,
      title: document.getElementById("cl-title").value,
      archetype: document.getElementById("cl-archetype").value,
      subclass: document.getElementById("cl-subclass")?.value || "Escola do Lobo",
      sprite_key: document.getElementById("cl-sprite").value,
      portrait_url: document.getElementById("cl-avatar")?.value || "/assets/icons/clean_icon_char.png",
      base_hp: parseInt(document.getElementById("cl-hp").value, 10),
      base_energy: parseInt(document.getElementById("cl-energy").value, 10),
      base_attack: parseInt(document.getElementById("cl-attack").value, 10),
      magic_attack: parseInt(document.getElementById("cl-magic-attack")?.value || "35", 10),
      base_defense: parseInt(document.getElementById("cl-defense").value, 10),
      magic_defense: parseInt(document.getElementById("cl-magic-defense")?.value || "18", 10),
      base_speed: parseInt(document.getElementById("cl-move-speed")?.value || "125", 10),
      move_speed: parseInt(document.getElementById("cl-move-speed")?.value || "125", 10),
      attack_speed_ms: parseInt(document.getElementById("cl-attack-speed")?.value || "800", 10),
      debuff_resistance: parseInt(document.getElementById("cl-res-debuff")?.value || "20", 10),
      crit_resistance: parseInt(document.getElementById("cl-res-crit")?.value || "15", 10),
      crit_rate: parseInt(document.getElementById("cl-crit-rate")?.value || "10", 10),
      crit_dmg: parseInt(document.getElementById("cl-crit-dmg")?.value || "150", 10),
      dodge: parseInt(document.getElementById("cl-dodge")?.value || "8", 10),
      hp_regen: parseInt(document.getElementById("cl-hp-regen")?.value || "5", 10),
      energy_regen: parseInt(document.getElementById("cl-energy-regen")?.value || "8", 10),
      res_phys: parseInt(document.getElementById("cl-res-phys")?.value || "15", 10),
      res_elem: parseInt(document.getElementById("cl-res-elem")?.value || "10", 10),
      hp_per_level: parseInt(document.getElementById("cl-hp-per-level")?.value || "35", 10),
      energy_per_level: parseInt(document.getElementById("cl-energy-per-level")?.value || "15", 10),
      attack_per_level: parseInt(document.getElementById("cl-atk-per-level")?.value || "4", 10),
      defense_per_level: parseInt(document.getElementById("cl-def-per-level")?.value || "2", 10),
      equip_restrictions: document.getElementById("cl-equip-restrict")?.value || "witcher_all",
      initial_equipment: JSON.stringify(initialEquipment),
      exp_curve: JSON.stringify(selectedHeroExpCurve || { base: 30, extra: 20, accA: 30, accB: 30 }),
      stat_curves: JSON.stringify(selectedHeroStatCurves || {}),
      description: document.getElementById("cl-desc").value
    };

    try {
      const res = await fetch("/api/admin/heroes", {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (data.ok) {
        // Se houver habilidades editadas na tabela, salva elas também
        if (currentHeroSkills.length > 0) {
          await saveHeroSkills();
        }
        showToast("Personagem, subclasse, curvas de nível e equipamentos salvos com sucesso!", "success");
        await loadClasses();
      } else {
        showToast("Erro ao salvar personagem: " + data.error, "error");
      }
    } catch(err) {
      showToast("Erro de conexão ao salvar: " + err.message, "error");
    }
  });

  document.getElementById("btn-delete-hero")?.addEventListener("click", async () => {
    const id = document.getElementById("cl-id").value;
    if (!id || !await customConfirm(`Tem certeza que deseja excluir o personagem '${id}'?`)) return;
    try {
      const res = await fetch(`/api/admin/heroes/${id}`, {
        method: "DELETE",
        headers: getHeaders()
      });
      const data = await res.json();
      if (data.ok) {
        showToast("Personagem removido com sucesso!", "success");
        await loadClasses();
      } else {
        showToast("Erro ao remover: " + data.error, "error");
      }
    } catch(err) {
      showToast("Erro ao remover: " + err.message, "error");
    }
  });

  // =========================================================================
  // 🎨 MODAL: SELETOR VISUAL DE ÍCONES E RETRATOS (166+ ÍCONES)
  // =========================================================================
  let iconsCache = [];
  let activeIconInputId = null;
  let activeIconPreviewImgId = null;
  let activeIconCallback = null;
  let iconFilterCategory = "all";
  let iconGridPageSize = 80;
  let currentIconLimit = 80;

  async function openIconPickerModal(inputId, imgId, callback = null) {
    activeIconInputId = inputId;
    activeIconPreviewImgId = imgId;
    activeIconCallback = callback;
    currentIconLimit = 80;

    const modal = document.getElementById("modal-icon-picker");
    if (!modal) return;
    modal.classList.remove("hidden");

    if (iconsCache.length === 0) {
      try {
        const res = await fetch("/api/admin/icons", { headers: getHeaders() });
        iconsCache = await res.json();
      } catch(e) {
        console.error("Erro ao carregar ícones:", e);
      }
    }
    renderIconPickerGrid();
  }

  function closeIconPickerModal() {
    const modal = document.getElementById("modal-icon-picker");
    if (modal) modal.classList.add("hidden");
    activeIconCallback = null;
  }

  function renderIconPickerGrid() {
    const grid = document.getElementById("icon-picker-grid");
    const countEl = document.getElementById("icon-picker-count");
    if (!grid) return;
    grid.innerHTML = "";

    const query = document.getElementById("icon-picker-search")?.value.toLowerCase().trim() || "";

    const filtered = iconsCache.filter(item => {
      if (iconFilterCategory === "icons" && item.category !== "Ícone") return false;
      if (iconFilterCategory === "portraits" && item.category !== "Retrato") return false;
      if (query && !item.name.toLowerCase().includes(query)) return false;
      return true;
    });

    if (countEl) countEl.textContent = `${filtered.length} itens encontrados (exibindo ${Math.min(filtered.length, currentIconLimit)})`;

    const visibleItems = filtered.slice(0, currentIconLimit);

    visibleItems.forEach(item => {
      const tile = document.createElement("div");
      tile.style = "display:flex; flex-direction:column; align-items:center; gap:4px; padding:6px; background:#1c1712; border:1px solid #4a3828; border-radius:4px; cursor:pointer; text-align:center; transition:all 0.15s ease;";
      tile.onmouseenter = () => { tile.style.borderColor = "#ecc94b"; tile.style.background = "#2a2118"; };
      tile.onmouseleave = () => { tile.style.borderColor = "#4a3828"; tile.style.background = "#1c1712"; };
      tile.innerHTML = `
        <img src="${escapeHtml(item.path)}" loading="lazy" style="width:36px; height:36px; object-fit:contain; image-rendering:pixelated;" alt="${escapeHtml(item.name)}" onerror="this.src='/assets/icons/slot_mochila.png'">
        <span style="font-size:0.68rem; color:#cbd5e0; word-break:break-all; max-width:68px; line-height:1.2;">${escapeHtml(item.name)}</span>
      `;
      tile.onclick = () => {
        if (activeIconInputId) {
          const inp = document.getElementById(activeIconInputId);
          if (inp) {
            inp.value = item.path;
            inp.dispatchEvent(new Event("change"));
          }
        }
        if (activeIconPreviewImgId) {
          const img = document.getElementById(activeIconPreviewImgId);
          if (img) img.src = item.path;
        }
        if (typeof activeIconCallback === "function") {
          activeIconCallback(item.path, item);
        }
        showToast(`Ícone selecionado: ${item.name}`, "info");
        closeIconPickerModal();
      };
      grid.appendChild(tile);
    });

    if (filtered.length > currentIconLimit) {
      const loadMoreBtn = document.createElement("button");
      loadMoreBtn.className = "btn-micro";
      loadMoreBtn.style = "grid-column: 1 / -1; margin: 10px auto; padding: 8px 16px; background: #2b5c8f; border: 1px solid #63b3ed; color: #fff; font-weight: bold; cursor: pointer; border-radius: 4px;";
      loadMoreBtn.textContent = `➕ Carregar mais ${Math.min(80, filtered.length - currentIconLimit)} ícones (${filtered.length - currentIconLimit} restantes)`;
      loadMoreBtn.onclick = () => {
        currentIconLimit += iconGridPageSize;
        renderIconPickerGrid();
      };
      grid.appendChild(loadMoreBtn);
    }
  }

  document.getElementById("btn-pick-monster-icon")?.addEventListener("click", () => {
    openIconPickerModal("m-icon", "m-icon-preview-img");
  });
  document.getElementById("btn-pick-hero-icon")?.addEventListener("click", () => {
    openIconPickerModal("cl-avatar", "cl-avatar-preview-img");
  });
  document.getElementById("btn-close-icon-picker")?.addEventListener("click", closeIconPickerModal);
  document.getElementById("btn-cancel-icon-picker")?.addEventListener("click", closeIconPickerModal);
  document.getElementById("icon-picker-search")?.addEventListener("input", renderIconPickerGrid);

  document.getElementById("filter-icons-all")?.addEventListener("click", (e) => {
    iconFilterCategory = "all";
    document.querySelectorAll("#modal-icon-picker .btn-micro").forEach(b => b.classList.remove("active"));
    e.target.classList.add("active");
    renderIconPickerGrid();
  });
  document.getElementById("filter-icons-icons")?.addEventListener("click", (e) => {
    iconFilterCategory = "icons";
    document.querySelectorAll("#modal-icon-picker .btn-micro").forEach(b => b.classList.remove("active"));
    e.target.classList.add("active");
    renderIconPickerGrid();
  });
  document.getElementById("filter-icons-portraits")?.addEventListener("click", (e) => {
    iconFilterCategory = "portraits";
    document.querySelectorAll("#modal-icon-picker .btn-micro").forEach(b => b.classList.remove("active"));
    e.target.classList.add("active");
    renderIconPickerGrid();
  });

  // Atualização de preview ao digitar no input
  document.getElementById("m-icon")?.addEventListener("input", (e) => {
    const img = document.getElementById("m-icon-preview-img");
    if (img && e.target.value) img.src = e.target.value;
  });
  document.getElementById("cl-avatar")?.addEventListener("input", (e) => {
    const img = document.getElementById("cl-avatar-preview-img");
    if (img && e.target.value) img.src = e.target.value;
  });

  // =========================================================================
  // 📁 MODAL: NAVEGADOR DE SPRITES DA PASTA DO JOGO (public/assets/sprites)
  // =========================================================================
  let activeSpriteTargetSelectId = null;
  let spriteFilterCategory = "all";

  function openSpriteBrowserModal(targetSelectId) {
    activeSpriteTargetSelectId = targetSelectId;
    const modal = document.getElementById("modal-sprite-browser");
    if (!modal) return;
    modal.classList.remove("hidden");
    renderSpriteBrowserGrid();
  }

  function closeSpriteBrowserModal() {
    const modal = document.getElementById("modal-sprite-browser");
    if (modal) modal.classList.add("hidden");
  }

  function renderSpriteBrowserGrid() {
    const grid = document.getElementById("sprite-browser-grid");
    const countEl = document.getElementById("sprite-browser-count");
    if (!grid) return;
    grid.innerHTML = "";

    const query = document.getElementById("sprite-browser-search")?.value.toLowerCase().trim() || "";

    const filtered = spritesCache.filter(s => {
      const isMon = s.category === "monster" || s.key.startsWith("m_") || s.key.includes("monster") || s.key.includes("evil") || s.key.includes("beast");
      const isHero = s.category === "hero" || s.key.startsWith("hero_") || s.key.includes("actor") || ["geralt", "ciri", "yen", "triss", "dandelion", "zoltan", "vesemir"].includes(s.key);
      const isVxAce = (s.frame_width === 32 || s.cols === 3) || s.key.includes("vxace");

      if (spriteFilterCategory === "monsters" && !isMon) return false;
      if (spriteFilterCategory === "heroes" && !isHero) return false;
      if (spriteFilterCategory === "vxace" && !isVxAce) return false;
      if (query && !s.key.toLowerCase().includes(query) && !(s.name && s.name.toLowerCase().includes(query))) return false;
      return true;
    });

    if (countEl) countEl.textContent = `${filtered.length} spritesheets na pasta do jogo`;

    filtered.forEach(s => {
      const card = document.createElement("div");
      card.style = "display:flex; flex-direction:column; align-items:center; gap:6px; padding:8px; background:#18130d; border:1px solid #4a3828; border-radius:4px; cursor:pointer; text-align:center; transition:all 0.15s ease;";
      card.onmouseenter = () => { card.style.borderColor = "#38a169"; card.style.background = "#221a12"; };
      card.onmouseleave = () => { card.style.borderColor = "#4a3828"; card.style.background = "#18130d"; };

      const imgUrl = s.url || `/sprites_padronizados/${s.key}.png`;
      card.innerHTML = `
        <div style="width:72px; height:72px; background:#0d0a07; border:1px solid #3d2c1c; border-radius:4px; display:flex; align-items:center; justify-content:center; overflow:hidden;">
          <img src="${escapeHtml(imgUrl)}" style="max-width:100%; max-height:100%; image-rendering:pixelated;" alt="${escapeHtml(s.key)}">
        </div>
        <span style="font-size:0.75rem; color:#ecc94b; font-weight:bold; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; max-width:120px;">${escapeHtml(s.name || s.key)}</span>
        <span style="font-size:0.68rem; color:#a0aec0;">${Number(s.cols) || 3}x${Number(s.rows) || 4} (${Number(s.frame_width) || 32}x${Number(s.frame_height) || 48}px)</span>
      `;

      card.onclick = () => {
        if (activeSpriteTargetSelectId) {
          const sel = document.getElementById(activeSpriteTargetSelectId);
          if (sel) {
            let opt = sel.querySelector(`option[value="${s.key}"]`);
            if (!opt) {
              opt = document.createElement("option");
              opt.value = s.key;
              opt.textContent = `${s.name || s.key} (${s.frame_width || 32}x${s.frame_height || 48})`;
              sel.appendChild(opt);
            }
            sel.value = s.key;
            sel.dispatchEvent(new Event("change"));
          }
        }
        showToast(`Sprite selecionado da pasta: ${s.key}`, "success");
        closeSpriteBrowserModal();
      };

      grid.appendChild(card);
    });
  }

  document.getElementById("btn-browse-game-sprites")?.addEventListener("click", () => {
    openSpriteBrowserModal("m-sprite");
  });
  document.getElementById("btn-browse-hero-sprites")?.addEventListener("click", () => {
    openSpriteBrowserModal("cl-sprite");
  });
  document.getElementById("btn-close-sprite-browser")?.addEventListener("click", closeSpriteBrowserModal);
  document.getElementById("btn-cancel-sprite-browser")?.addEventListener("click", closeSpriteBrowserModal);
  document.getElementById("sprite-browser-search")?.addEventListener("input", renderSpriteBrowserGrid);

  document.getElementById("filter-sprites-all")?.addEventListener("click", (e) => {
    spriteFilterCategory = "all";
    document.querySelectorAll("#modal-sprite-browser .btn-micro").forEach(b => b.classList.remove("active"));
    e.target.classList.add("active");
    renderSpriteBrowserGrid();
  });
  document.getElementById("filter-sprites-monsters")?.addEventListener("click", (e) => {
    spriteFilterCategory = "monsters";
    document.querySelectorAll("#modal-sprite-browser .btn-micro").forEach(b => b.classList.remove("active"));
    e.target.classList.add("active");
    renderSpriteBrowserGrid();
  });
  document.getElementById("filter-sprites-heroes")?.addEventListener("click", (e) => {
    spriteFilterCategory = "heroes";
    document.querySelectorAll("#modal-sprite-browser .btn-micro").forEach(b => b.classList.remove("active"));
    e.target.classList.add("active");
    renderSpriteBrowserGrid();
  });
  document.getElementById("filter-sprites-vxace")?.addEventListener("click", (e) => {
    spriteFilterCategory = "vxace";
    document.querySelectorAll("#modal-sprite-browser .btn-micro").forEach(b => b.classList.remove("active"));
    e.target.classList.add("active");
    renderSpriteBrowserGrid();
  });


  const animationsMod = createAnimationsModule(ctx);
  const { loadAnimations, populateVfxActorsDropdowns } = animationsMod;
  const vfxShowcaseMod = createVfxShowcaseModule(ctx);

  const worldBossesUsersMod = createWorldBossesUsersModule(ctx);
  const { loadBosses, loadUsers, loadSecurityLogs, openHelpTopic } = worldBossesUsersMod;

  const bestiaryQuestsMod = createBestiaryQuestsModule(ctx);
  const { loadWitcherBestiary, populateQuestDropdowns, loadAdminQuests } = bestiaryQuestsMod;

  const npcsMod = createNpcsModule(ctx);
  const { loadNpcs, populateNpcSpriteDropdown, populateNpcMapDropdown, populateNpcForm } = npcsMod;

  const gmMod = createGmModule(ctx);
  const statesMod = createStatesModule(ctx);
  const aiAssistantMod = createAiAssistantModule(ctx);

  // =========================================================================
  // 🎵 GERENCIADOR DE MÚSICA AMBIENTE (BGM)
  // =========================================================================
  let bgmAudioPreview = null;

  async function loadBgmDropdown() {
    const sel = document.getElementById("select-active-map-bgm");
    if (!sel) return;
    try {
      const res = await fetch("/api/admin/bgm/list", { headers: getHeaders() });
      const data = await res.json();
      if (data.ok && Array.isArray(data.files)) {
        sel.innerHTML = '<option value="">-- Nenhuma Música (Silêncio) --</option>';
        data.files.forEach(f => {
          const opt = document.createElement("option");
          opt.value = f.url;
          opt.textContent = `${f.filename} (${Math.round(f.size / 1024)} KB)`;
          sel.appendChild(opt);
        });
      }
    } catch (e) {
      console.warn("Erro ao carregar lista de BGM:", e);
    }
  }

  document.getElementById("btn-open-map-bgm")?.addEventListener("click", async () => {
    document.getElementById("modal-map-bgm")?.classList.remove("hidden");
    await loadBgmDropdown();
    const sel = document.getElementById("select-active-map-bgm");
    const statusEl = document.getElementById("map-bgm-status");
    if (statusEl) statusEl.textContent = "";

    const curBgm = currentMap?.bgm_url || currentMap?.data?.bgm || currentMap?.published_data?.bgm || "";
    if (sel && curBgm) {
      sel.value = curBgm;
      if (!sel.value && curBgm) {
        const opt = document.createElement("option");
        opt.value = curBgm;
        opt.textContent = curBgm;
        sel.appendChild(opt);
        sel.value = curBgm;
      }
    }
  });

  document.getElementById("btn-close-map-bgm-modal")?.addEventListener("click", () => {
    if (bgmAudioPreview) { bgmAudioPreview.pause(); bgmAudioPreview = null; }
    document.getElementById("modal-map-bgm")?.classList.add("hidden");
  });
  document.getElementById("btn-cancel-map-bgm")?.addEventListener("click", () => {
    if (bgmAudioPreview) { bgmAudioPreview.pause(); bgmAudioPreview = null; }
    document.getElementById("modal-map-bgm")?.classList.add("hidden");
  });

  document.getElementById("btn-preview-bgm-play")?.addEventListener("click", () => {
    const sel = document.getElementById("select-active-map-bgm");
    const url = sel?.value;
    if (!url) {
      showToast("Selecione uma faixa para ouvir a prévia!", "info");
      return;
    }
    if (bgmAudioPreview) bgmAudioPreview.pause();
    bgmAudioPreview = new Audio(url);
    bgmAudioPreview.volume = 0.5;
    bgmAudioPreview.play().catch(err => showToast("Erro ao reproduzir: " + err.message, "error"));
  });

  document.getElementById("btn-preview-bgm-stop")?.addEventListener("click", () => {
    if (bgmAudioPreview) {
      bgmAudioPreview.pause();
      bgmAudioPreview = null;
    }
  });

  document.getElementById("btn-upload-bgm-file")?.addEventListener("click", () => {
    const fileInput = document.getElementById("input-upload-bgm-file");
    const statusEl = document.getElementById("map-bgm-status");
    const file = fileInput?.files?.[0];
    if (!file) {
      showToast("Selecione um arquivo de áudio para enviar!", "warning");
      return;
    }

    if (statusEl) statusEl.textContent = "⏳ Enviando áudio BGM...";

    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const res = await fetch("/api/admin/bgm/upload", {
          method: "POST",
          headers: getHeaders(),
          body: JSON.stringify({ filename: file.name, base64Data: reader.result })
        });
        const data = await res.json();
        if (data.ok) {
          if (statusEl) statusEl.innerHTML = `<span style="color:#48bb78;">✅ ${escapeHtml(data.message)}</span>`;
          showToast(data.message, "success");
          await loadBgmDropdown();
          const sel = document.getElementById("select-active-map-bgm");
          if (sel) sel.value = data.url;
        } else {
          if (statusEl) statusEl.innerHTML = `<span style="color:#f56565;">❌ ${escapeHtml(data.error)}</span>`;
          showToast(data.error, "error");
        }
      } catch (err) {
        if (statusEl) statusEl.innerHTML = `<span style="color:#f56565;">❌ Falha na conexão: ${escapeHtml(err.message)}</span>`;
        showToast(err.message, "error");
      }
    };
    reader.readAsDataURL(file);
  });

  document.getElementById("btn-save-map-bgm")?.addEventListener("click", async () => {
    if (!currentMap) {
      showToast("Nenhum mapa ativo selecionado!", "warning");
      return;
    }
    const sel = document.getElementById("select-active-map-bgm");
    const bgmUrl = sel?.value || "";
    const statusEl = document.getElementById("map-bgm-status");

    try {
      const res = await fetch(`/api/admin/maps/${currentMap.id}/bgm`, {
        method: "PUT",
        headers: getHeaders(),
        body: JSON.stringify({ bgm_url: bgmUrl })
      });
      const data = await res.json();
      if (data.ok) {
        currentMap.bgm_url = bgmUrl;
        if (currentMap.data) currentMap.data.bgm = bgmUrl;
        if (statusEl) statusEl.innerHTML = `<span style="color:#48bb78;">✅ BGM salvo no mapa com sucesso!</span>`;
        showToast("Música Ambiente (BGM) salva para este mapa!", "success");
        if (bgmAudioPreview) { bgmAudioPreview.pause(); bgmAudioPreview = null; }
        setTimeout(() => document.getElementById("modal-map-bgm")?.classList.add("hidden"), 600);
      } else {
        showToast(data.error || "Erro ao salvar BGM", "error");
      }
    } catch (err) {
      showToast("Erro na requisição: " + err.message, "error");
    }
  });

  // Fase 2 (Item 2.10 & 2.9): Aviso de storage local (R2 não configurado) + botão de rollback de versão de mapa
  (async function initPhase2AdminHelpers() {
    try {
      const stRes = await fetch("/api/admin/storage-status", { headers: getHeaders() });
      if (stRes.ok) {
        const st = await stRes.json();
        if (st.mode === "local" && st.warning) {
          const banner = document.createElement("div");
          banner.id = "admin-storage-warning";
          banner.style.cssText = "background:#451a03;color:#fde68a;border-bottom:1px solid #f59e0b;padding:6px 14px;font-size:12px;text-align:center;font-weight:600;";
          banner.textContent = "⚠️ Storage/Backup local (desenvolvimento): uploads e backups estão apenas em disco local e não persistem em produção. Configure R2_* no .env para Cloudflare R2.";
          document.body.prepend(banner);
        }
      }
      const missRes = await fetch("/api/admin/media-manifest/missing", { headers: getHeaders() });
      if (missRes.ok) {
        const missData = await missRes.json();
        if (missData.count > 0) {
          const mBanner = document.createElement("div");
          mBanner.id = "admin-missing-media-warning";
          mBanner.style.cssText = "background:#450a0a;color:#fecaca;border-bottom:1px solid #ef4444;padding:6px 14px;font-size:12px;text-align:center;";
          const names = missData.missing.slice(0, 6).map((x) => x.key).join(", ");
          mBanner.textContent = `⚠️ ${missData.count} recurso(s) ausente(s) em media_manifest (status=missing): ${names}${missData.count > 6 ? "..." : ""}`;
          document.body.prepend(mBanner);
        }
      }
    } catch (_) {}

    const publishBtn = document.getElementById("btn-publish-map");
    if (publishBtn && !document.getElementById("btn-rollback-map")) {
      const rbBtn = document.createElement("button");
      rbBtn.id = "btn-rollback-map";
      rbBtn.type = "button";
      rbBtn.className = publishBtn.className;
      rbBtn.style.marginLeft = "6px";
      rbBtn.textContent = "↩ Rollback";
      rbBtn.addEventListener("click", async () => {
        if (!currentMap?.id) return;
        const vRes = await fetch(`/api/admin/maps/${encodeURIComponent(currentMap.id)}/versions`, { headers: getHeaders() });
        const vData = await vRes.json();
        const versions = vData.versions || [];
        if (versions.length === 0) {
          return customAlert("Nenhuma versão anterior publicada para este mapa.");
        }
        const listText = versions.slice(0, 10).map((v) => `v${v.version} (${v.created_at})`).join("\n");
        const chosen = prompt(`Escolha o número da versão para restaurar em '${currentMap.id}':\n${listText}`, String(versions[0].version));
        if (!chosen) return;
        const rRes = await fetch(`/api/admin/maps/${encodeURIComponent(currentMap.id)}/rollback`, {
          method: "POST",
          headers: getHeaders(),
          body: JSON.stringify({ version: Number(chosen) })
        });
        const rData = await rRes.json();
        if (rData.ok) {
          showToast(rData.message, "success");
          await loadMapsList();
        } else {
          customAlert("Erro no rollback: " + (rData.error || "desconhecido"));
        }
      });
      publishBtn.insertAdjacentElement("afterend", rbBtn);
    }
  })();

  async function loadAdminVipOverview() {
    const q = document.getElementById("vip-account-search")?.value?.trim() || "";
    const reqList = document.getElementById("vip-picpay-requests-list");
    const accList = document.getElementById("vip-accounts-list");
    const vList = document.getElementById("vip-vouchers-list");
    const kpiActive = document.getElementById("vip-kpi-active");
    const kpiPending = document.getElementById("vip-kpi-pending");
    if (!reqList || !accList || !vList) return;

    const showLoadErr = (msg) => {
      const errHtml = `<div style="padding:10px; background:#2d1616; border:1px solid #e53e3e; border-radius:6px; color:#fed7d7; font-size:12px; display:flex; justify-content:space-between; align-items:center; gap:8px;">
        <span>❌ Erro ao carregar: ${escapeHtml(msg)}</span>
        <button type="button" class="btn-action btn-vip-retry">🔄 Tentar novamente</button>
      </div>`;
      reqList.innerHTML = errHtml;
      accList.innerHTML = errHtml;
      vList.innerHTML = errHtml;
      document.querySelectorAll(".btn-vip-retry").forEach((b) => b.addEventListener("click", loadAdminVipOverview));
    };

    try {
      const res = await fetch(`/api/admin/vip/overview?q=${encodeURIComponent(q)}`, { headers: getHeaders(), credentials: "include" });
      let data = null;
      try { data = await res.json(); } catch {}
      if (!res.ok || !data?.ok) {
        const errMsg = data?.error || `HTTP ${res.status} (${res.statusText || "Falha de autenticação/servidor"})`;
        return showLoadErr(errMsg);
      }

      if (kpiActive) kpiActive.textContent = String(Number(data.kpi?.activeVips || 0));
      if (kpiPending) kpiPending.textContent = String(Number(data.kpi?.pendingRequests || 0));

      const accs = data.accounts || [];
      accList.innerHTML = accs.length
        ? `<table style="width:100%; border-collapse:collapse; font-size:12px;">
            <thead>
              <tr style="text-align:left; color:#f6e05e; border-bottom:1px solid #4a3828;">
                <th style="padding:6px;">Jogador</th>
                <th style="padding:6px;">Status VIP &amp; Dias</th>
                <th style="padding:6px;">Florins</th>
                <th style="padding:6px;">Ações Rápidas</th>
              </tr>
            </thead>
            <tbody>
              ${accs.map((a) => `
                <tr style="border-bottom:1px solid #2d2219;">
                  <td style="padding:8px 6px;">
                    <b style="color:#f4e4c1;">${escapeHtml(a.username || "-")}</b><br>
                    <span style="color:#a0aec0; font-size:11px;">${escapeHtml(a.email || a.id)}</span>
                  </td>
                  <td style="padding:8px 6px;">
                    <span style="color:${a.vip_active ? "#68d391" : "#a0aec0"}; font-weight:700;">
                      ${a.vip_active ? `👑 Ativo (${Number(a.vip_days_remaining || 0)}d)` : "Inativo"}
                    </span>
                  </td>
                  <td style="padding:8px 6px; color:#f6e05e; font-weight:700;">💠 ${Number(a.florins || 0)}</td>
                  <td style="padding:8px 6px;">
                    <div style="display:flex; gap:4px; flex-wrap:wrap; align-items:center;">
                      <input type="number" class="vip-fl-input" data-id="${escapeHtml(a.id)}" value="50" min="1" style="width:58px; background:#0e0a07; color:#fff; border:1px solid #5a4228; padding:3px 5px; border-radius:4px;">
                      <button type="button" class="btn-action btn-vip-fl-add" data-id="${escapeHtml(a.id)}">+ Florins</button>
                      <button type="button" class="btn-action btn-vip-fl-rem" data-id="${escapeHtml(a.id)}">- Florins</button>
                      <button type="button" class="btn-action btn-vip-adj" data-id="${escapeHtml(a.id)}" data-addfl="50">+50</button>
                      <button type="button" class="btn-action btn-vip-adj" data-id="${escapeHtml(a.id)}" data-addfl="500">+500</button>
                      <span style="color:#5a4228;">|</span>
                      <input type="number" class="vip-days-input" data-id="${escapeHtml(a.id)}" value="30" min="1" style="width:52px; background:#0e0a07; color:#fff; border:1px solid #5a4228; padding:3px 5px; border-radius:4px;">
                      <button type="button" class="btn-action btn-vip-days-add" data-id="${escapeHtml(a.id)}">+ Dias VIP</button>
                      <button type="button" class="btn-action btn-vip-days-rem" data-id="${escapeHtml(a.id)}">- Dias VIP</button>
                      <button type="button" class="btn-action save btn-vip-adj" data-id="${escapeHtml(a.id)}" data-addvip="30">+30d VIP</button>
                      <button type="button" class="btn-action btn-vip-adj" data-id="${escapeHtml(a.id)}" data-clearvip="1" style="background:#742a2a;">Remover VIP</button>
                    </div>
                  </td>
                </tr>
              `).join("")}
            </tbody>
          </table>`
        : `<p style="color:#a0aec0; margin:0;">Nenhuma conta encontrada.</p>`;

      const sendAdjust = async (payload) => {
        const r = await fetch("/api/admin/vip/account-adjust", {
          method: "POST",
          headers: getHeaders(),
          credentials: "include",
          body: JSON.stringify(payload)
        });
        const j = await r.json().catch(() => ({}));
        if (r.ok && j.ok) {
          showToast("Conta atualizada!", "success");
          loadAdminVipOverview();
        } else {
          showToast(j.error || `Erro HTTP ${r.status}`, "error");
        }
      };

      accList.querySelectorAll(".btn-vip-adj").forEach((btn) => {
        btn.addEventListener("click", () => sendAdjust({
          accountId: btn.dataset.id,
          addVipDays: Number(btn.dataset.addvip || 0),
          removeVipDays: Number(btn.dataset.remvip || 0),
          clearVip: btn.dataset.clearvip === "1",
          addFlorins: Number(btn.dataset.addfl || 0),
          removeFlorins: Number(btn.dataset.remfl || 0)
        }));
      });
      accList.querySelectorAll(".btn-vip-fl-add, .btn-vip-fl-rem").forEach((btn) => {
        btn.addEventListener("click", () => {
          const id = btn.dataset.id;
          const val = Math.max(1, Number(accList.querySelector(`.vip-fl-input[data-id="${id}"]`)?.value || 0));
          sendAdjust(btn.classList.contains("btn-vip-fl-add") ? { accountId: id, addFlorins: val } : { accountId: id, removeFlorins: val });
        });
      });
      accList.querySelectorAll(".btn-vip-days-add, .btn-vip-days-rem").forEach((btn) => {
        btn.addEventListener("click", () => {
          const id = btn.dataset.id;
          const val = Math.max(1, Number(accList.querySelector(`.vip-days-input[data-id="${id}"]`)?.value || 0));
          sendAdjust(btn.classList.contains("btn-vip-days-add") ? { accountId: id, addVipDays: val } : { accountId: id, removeVipDays: val });
        });
      });

      const reqs = data.requests || [];
      reqList.innerHTML = reqs.length
        ? `<table style="width:100%; border-collapse:collapse; font-size:12px;">
            <thead>
              <tr style="text-align:left; color:#f6e05e; border-bottom:1px solid #4a3828;">
                <th style="padding:6px;">Jogador</th>
                <th style="padding:6px;">Código Ref.</th>
                <th style="padding:6px;">Pagador PicPay</th>
                <th style="padding:6px;">Data/Hora</th>
                <th style="padding:6px;">Status</th>
                <th style="padding:6px;">Ações</th>
              </tr>
            </thead>
            <tbody>
              ${reqs.map((r) => `
                <tr style="border-bottom:1px solid #2d2219;">
                  <td style="padding:6px;"><b>${escapeHtml(r.player_name || r.account_id)}</b></td>
                  <td style="padding:6px;"><code>${escapeHtml(r.reference_code)}</code></td>
                  <td style="padding:6px;">${escapeHtml(r.picpay_payer || "-")}</td>
                  <td style="padding:6px; color:#a0aec0;">${escapeHtml(r.created_at || "-")}</td>
                  <td style="padding:6px;"><b style="color:${r.status === "pending" ? "#f6e05e" : (r.status === "approved" ? "#68d391" : "#fc8181")}">${escapeHtml(r.status)}</b></td>
                  <td style="padding:6px;">
                    ${r.status === "pending" ? `
                      <button type="button" class="btn-action save btn-vip-approve" data-id="${escapeHtml(r.id)}">✅ Aprovar (+30d VIP)</button>
                      <button type="button" class="btn-action btn-vip-reject" data-id="${escapeHtml(r.id)}" style="background:#742a2a;">❌ Rejeitar</button>
                    ` : "-"}
                  </td>
                </tr>
              `).join("")}
            </tbody>
          </table>`
        : `<p style="color:#a0aec0; margin:0;">Nenhum pedido PicPay pendente.</p>`;

      reqList.querySelectorAll(".btn-vip-approve, .btn-vip-reject").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const action = btn.classList.contains("btn-vip-approve") ? "approve" : "reject";
          const r = await fetch("/api/admin/vip/picpay-review", {
            method: "POST",
            headers: getHeaders(),
            credentials: "include",
            body: JSON.stringify({ requestId: btn.dataset.id, action, days: 30 })
          });
          const j = await r.json().catch(() => ({}));
          if (r.ok && j.ok) {
            showToast(action === "approve" ? "VIP aprovado (+30 dias)!" : "Pedido rejeitado.", "success");
            loadAdminVipOverview();
          } else {
            showToast(j.error || `Erro HTTP ${r.status}`, "error");
          }
        });
      });

      const vouchers = data.vouchers || [];
      vList.innerHTML = vouchers.length
        ? `<table style="width:100%; border-collapse:collapse; font-size:12px;">
            <thead>
              <tr style="text-align:left; color:#f6e05e; border-bottom:1px solid #4a3828;">
                <th style="padding:5px;">Código</th>
                <th style="padding:5px;">Dias</th>
                <th style="padding:5px;">Status</th>
                <th style="padding:5px;">Ações</th>
              </tr>
            </thead>
            <tbody>
              ${vouchers.map((v) => `
                <tr style="border-bottom:1px solid #2d2219;">
                  <td style="padding:5px;"><code>${escapeHtml(v.code)}</code></td>
                  <td style="padding:5px;">${Number(v.days || 30)}d</td>
                  <td style="padding:5px;">${v.used_by ? `<span style="color:#a0aec0;">Usado por ${escapeHtml(v.used_by)}</span>` : `<b style="color:#68d391;">Disponível</b>`}</td>
                  <td style="padding:5px;">
                    <button type="button" class="btn-action btn-vip-copy-voucher" data-code="${escapeHtml(v.code)}">📋 Copiar</button>
                    ${!v.used_by ? `<button type="button" class="btn-action btn-vip-del-voucher" data-code="${escapeHtml(v.code)}" style="background:#742a2a;">🗑️ Excluir</button>` : ""}
                  </td>
                </tr>
              `).join("")}
            </tbody>
          </table>`
        : `<p style="color:#a0aec0; margin:0;">Nenhum voucher gerado ainda.</p>`;

      vList.querySelectorAll(".btn-vip-copy-voucher").forEach((b) => {
        b.addEventListener("click", async () => {
          await navigator.clipboard?.writeText(b.dataset.code || "").catch(() => {});
          showToast(`Copiado: ${b.dataset.code}`, "success");
        });
      });
      vList.querySelectorAll(".btn-vip-del-voucher").forEach((b) => {
        b.addEventListener("click", async () => {
          const r = await fetch(`/api/admin/vip/vouchers/${encodeURIComponent(b.dataset.code)}`, {
            method: "DELETE",
            headers: getHeaders(),
            credentials: "include"
          });
          const j = await r.json().catch(() => ({}));
          if (r.ok && j.ok) {
            showToast("Voucher excluído.", "success");
            loadAdminVipOverview();
          } else {
            showToast(j.error || `Erro HTTP ${r.status}`, "error");
          }
        });
      });

      if (!window._boundAdminVipBtns) {
        window._boundAdminVipBtns = true;
        document.getElementById("btn-vip-refresh")?.addEventListener("click", loadAdminVipOverview);
        document.getElementById("btn-vip-account-search")?.addEventListener("click", loadAdminVipOverview);
        document.getElementById("admin-key-input")?.addEventListener("change", () => {
          if (document.getElementById("tab-vip-florins")?.classList.contains("active")) {
            loadAdminVipOverview();
          }
        });
        document.getElementById("btn-vip-gen-voucher")?.addEventListener("click", async () => {
          const days = Math.max(1, Math.min(365, Number(document.getElementById("vip-voucher-days")?.value || 30)));
          const r = await fetch("/api/admin/vip/vouchers", {
            method: "POST",
            headers: getHeaders(),
            credentials: "include",
            body: JSON.stringify({ days })
          });
          const j = await r.json().catch(() => ({}));
          if (r.ok && j.ok) {
            const box = document.getElementById("vip-voucher-created-box");
            if (box) {
              box.classList.remove("hidden");
              box.innerHTML = `🎟️ Voucher criado: <b>${escapeHtml(j.code)}</b> (${j.days} dias)`;
            }
            loadAdminVipOverview();
          } else {
            showToast(j.error || `Erro HTTP ${r.status}`, "error");
          }
        });
      }
    } catch (err) {
      showLoadErr(err?.message || "Falha de rede");
    }
  }

  // Executa o setup da engine completa
  init();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initAdminApp);
} else {
  initAdminApp();
}
