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
  getHeaders
} from "./admin/ui.js";
import { createSwitchesVarsModule } from "./admin/switchesVarsTab.js";
import { createSpriteManagerModule } from "./admin/spriteManagerTab.js";
import { createAnimationsModule } from "./admin/animationsTab.js";
import { createWorldBossesUsersModule } from "./admin/worldBossesUsersTab.js";
import { createBestiaryQuestsModule } from "./admin/bestiaryQuestsTab.js";
import { createNpcsModule } from "./admin/npcsTab.js";
import { createGmModule } from "./admin/gmTab.js";
import { createStatesModule } from "./admin/statesTab.js";
import { createAiAssistantModule } from "./admin/aiAssistantTab.js";

function initAdminApp() {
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
  let activePalSubTab = "A2";
  let activeFlagMode = "none";
  let rmmvTilesetsCache = [];
  let currentTilesetFlags = new Array(8192).fill(0);

  // Cache de sheets de RPG Maker MV para renderização fidedigna de mapas importados
  const rmmvSheets = {
    A1: new Image(),
    A2: new Image(),
    A3: new Image(),
    A4: new Image(),
    A5: new Image(),
    B: new Image(),
    C: new Image()
  };
  rmmvSheets.A1.src = "/assets/tilesets/rpgmaker/Outside_A1.png";
  rmmvSheets.A2.src = "/assets/tilesets/rpgmaker/Outside_A2.png";
  rmmvSheets.A3.src = "/assets/tilesets/rpgmaker/Outside_A3.png";
  rmmvSheets.A4.src = "/assets/tilesets/rpgmaker/Outside_A4.png";
  rmmvSheets.A5.src = "/assets/tilesets/rpgmaker/Outside_A5.png";
  rmmvSheets.B.src = "/assets/tilesets/rpgmaker/Outside_B.png";
  rmmvSheets.C.src = "/assets/tilesets/rpgmaker/Outside_C.png";

  Object.values(rmmvSheets).forEach((img) => {
    img.onload = () => {
      if (currentMap?.isRmmv) renderFullMapCanvas();
    };
  });

  let activeLayer = "ground";      // ground, decor, over, collision
  let activeTool = "pencil";       // pencil, rect, fill, eraser
  let editorMode = "tiles";        // tiles (F5) ou events (F6)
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
  let pendingSpawnTile = { x: 0, y: 0 };
  let currentHoverTile = { x: 0, y: 0 };
  let selectedSpawnMonsterId = null;
  let editingSpawnMonsterObj = null;
  let selectedSpawnNpcId = null;
  let editingSpawnNpcObj = null;

  // =========================================================================
  // 1. INICIALIZAÇÃO GERAL E EVENTOS DE NAVEGAÇÃO
  // =========================================================================
  async function init() {
    setupRibbonAndMenus();
    setupKeyboardShortcuts();
    setupDrawingTools();
    setupTilesetPalette();
    setupTilesetImporter();
    setupMapTree();
    setupSpriteImporter();
    setupEventModal();
    setupWorldMapsToolbar();

    await loadInitialData();
    switchTab("tab-map-editor");
  }

  async function loadInitialData() {
    try {
      await Promise.all([
        loadMapsList(),
        loadWorldMapsManager(),
        loadRmmvTilesetDefinitions(),
        loadTilesetsList(),
        loadSwitches(),
        loadVariables(),
        loadAIPresets(),
        loadSpritesLibrary(),
        loadAnimations(),
        loadMonsters(),
        loadWitcherBestiary(),
        loadAdminQuests(),
        loadSkills(),
        loadItems(),
        loadClasses(),
        loadBosses()
      ]);
    } catch (err) {
      console.error("[Studio] Erro ao carregar dados iniciais:", err);
    }
  }

  document.getElementById("btn-load-db")?.addEventListener("click", () => {
    loadInitialData();
    customAlert("Dados recarregados com sucesso do banco de dados!");
  });

  // Alternância de Abas Principais (5 Abas Principais + Menu Avançado)
  document.querySelectorAll(".engine-tab-btn:not(.dropdown-toggle)").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });
  document.getElementById("nav-btn-maps")?.addEventListener("click", () => switchTab("tab-map-editor"));
  document.getElementById("nav-btn-monsters")?.addEventListener("click", () => switchTab("tab-monsters"));
  document.getElementById("nav-btn-npcs")?.addEventListener("click", () => switchTab("tab-npcs"));
  document.getElementById("nav-btn-quests")?.addEventListener("click", () => switchTab("tab-notice-board-quests"));
  document.getElementById("nav-btn-skills")?.addEventListener("click", () => switchTab("tab-skills"));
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
    const advancedTabs = ["tab-world-maps", "tab-bosses", "tab-map-events", "tab-classes", "tab-switches", "tab-variables", "tab-ai-presets", "tab-sprite-manager", "tab-animations", "tab-witcher-bestiary", "tab-items", "tab-users", "tab-security", "tab-gm-tools", "tab-states", "tab-ai-assistant"];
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
    if (tabId === "tab-world-maps") {
      loadWorldMapsManager();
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
    if (tabId === "tab-states") {
      statesMod.loadStates();
    }
    if (tabId === "tab-ai-assistant") {
      aiAssistantMod.loadAiStatus();
    }
    if (tabId === "tab-security") {
      loadSecurityLogs();
    }
  }

  // =========================================================================
  // 2. ATALHOS DE TECLADO CLÁSSICOS DO RPG MAKER MV
  // =========================================================================
  function setupKeyboardShortcuts() {
    window.addEventListener("keydown", (e) => {
      // Ignora se estiver digitando em campos de texto
      if (["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName)) return;

      // F5 - Modo de Tiles
      if (e.key === "F5") {
        e.preventDefault();
        setEditorMode("tiles");
      }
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
      // Delete ou Backspace - Excluir entidade selecionada no mapa
      if (e.key === "Delete" || e.key === "Backspace") {
        if (selectedMapEntity) {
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
      // Ferramentas de desenho
      if (e.key.toLowerCase() === "p") setDrawTool("pencil");
      if (e.key.toLowerCase() === "r") setDrawTool("rect");
      if (e.key.toLowerCase() === "b") setDrawTool("fill");
      if (e.key.toLowerCase() === "e") setDrawTool("eraser");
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

    // Alternar Visibilidade dos Telhados / Camada de Cobertura (Overlay)
    let isOverlayVisible = true;
    document.getElementById("btn-toggle-overlay-layer")?.addEventListener("click", () => {
      isOverlayVisible = !isOverlayVisible;
      const btn = document.getElementById("btn-toggle-overlay-layer");
      if (btn) {
        btn.innerText = isOverlayVisible ? "👁️ Telhados" : "🕶️ Telhados (Oculto)";
        btn.style.opacity = isOverlayVisible ? "1" : "0.55";
        btn.style.borderColor = isOverlayVisible ? "#63b3ed" : "#a0aec0";
      }
      window._adminShowOverlay = isOverlayVisible;
      renderFullMapCanvas();
      showToast(isOverlayVisible ? "Camada de Telhados/Overlay visível." : "Camada de Telhados/Overlay oculta no editor.", "info");
    });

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

    // Modos F5 / F6 / F7
    document.getElementById("btn-mode-tiles")?.addEventListener("click", () => setEditorMode("tiles"));
    document.getElementById("btn-mode-events")?.addEventListener("click", () => setEditorMode("events"));
    document.getElementById("btn-mode-spawn")?.addEventListener("click", () => setEditorMode("spawn"));
    document.getElementById("menu-mode-tiles")?.addEventListener("click", () => setEditorMode("tiles"));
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
      setEditorMode("tiles");
      setLayer("collision");
      setDrawTool("rect");
      showToast("🧱 Modo Retângulo de Colisão ativo: arraste no mapa para pintar blocos sólidos!", "info");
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

    document.getElementById("btn-fill-entire-layer")?.addEventListener("click", async () => {
      if (!currentMap) return;
      if (!await customConfirm(`Deseja preencher TODA a camada '${activeLayer}' com o tile atual?`)) return;
      pushUndoState();
      const w = currentMap.width;
      const h = currentMap.height;
      const total = w * h;
      if (activeLayer === "collision") {
        currentMap.data.layers.collision = new Array(total).fill(1);
      } else {
        currentMap.data.layers[activeLayer] = new Array(total).fill(selectedTileIndex);
      }
      renderFullMapCanvas();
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

    document.getElementById("btn-import-rpgmaker-map")?.addEventListener("click", () => {
      document.getElementById("input-rpgmaker-json-file")?.click();
    });
    document.getElementById("input-rpgmaker-json-file")?.addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (rev) => {
        try {
          const json = JSON.parse(rev.target.result);
          importRpgMakerMap(json);
        } catch (err) {
          customAlert("Erro ao ler JSON do RPG Maker: " + err.message);
        }
      };
      reader.readAsText(file);
    });

    // Modal de Fundo Completo / Parallax Mapping Pro
    let selectedFullBgUrl = null;
    let selectedOverlayUrl = null;

    async function loadParallaxFilesList() {
      try {
        const res = await fetch("/api/admin/maps/files", { headers: getHeaders() });
        const files = await res.json();
        const selGround = document.getElementById("sel-preset-full-bg");
        const selOverlay = document.getElementById("sel-preset-overlay-bg");

        if (selGround) {
          selGround.innerHTML = '<option value="">-- Escolha uma imagem de /public/assets/maps/ --</option>';
          files.forEach(f => {
            const opt = document.createElement("option");
            opt.value = f.url;
            opt.textContent = `${f.filename} (${f.width}x${f.height} px — ${f.cols}x${f.rows} tiles)`;
            selGround.appendChild(opt);
          });
        }

        if (selOverlay) {
          selOverlay.innerHTML = '<option value="">-- 🚫 Nenhuma Camada Superior (Apenas Mapa Base de Chão) --</option>';
          
          const specificOverlays = files.filter(f => {
            const lower = f.filename.toLowerCase();
            return f.isOverlay || lower.includes("overlay") || lower.includes("telhado") || lower.includes("roof") || lower.includes("top") || lower.includes("copa");
          });

          const otherFiles = files.filter(f => !specificOverlays.includes(f));

          if (specificOverlays.length > 0) {
            const grpSpecific = document.createElement("optgroup");
            grpSpecific.label = "✨ Overlays & Telhados Detectados (Recomendados)";
            specificOverlays.forEach(f => {
              const opt = document.createElement("option");
              opt.value = f.url;
              opt.textContent = `⭐ ${f.filename} (${f.width}x${f.height} px — ${f.cols}x${f.rows} tiles)`;
              grpSpecific.appendChild(opt);
            });
            selOverlay.appendChild(grpSpecific);
          }

          if (otherFiles.length > 0) {
            const grpOther = document.createElement("optgroup");
            grpOther.label = "📁 Outras Imagens do Servidor (Requer PNG transparente)";
            otherFiles.forEach(f => {
              const opt = document.createElement("option");
              opt.value = f.url;
              const isJpg = f.filename.toLowerCase().endsWith(".jpg") || f.filename.toLowerCase().endsWith(".jpeg");
              opt.textContent = `${isJpg ? "⚠️ [JPG Opaco] " : "🖼️ "}${f.filename} (${f.width}x${f.height} px)`;
              grpOther.appendChild(opt);
            });
            selOverlay.appendChild(grpOther);
          }
        }
      } catch (e) {
        console.warn("[Parallax] Erro ao listar arquivos de mapas:", e);
      }
    }

    document.getElementById("btn-load-full-map-bg")?.addEventListener("click", async () => {
      document.getElementById("modal-full-map-bg")?.classList.remove("hidden");
      await loadParallaxFilesList();
      if (currentMap) {
        const currBg = currentMap.bgImage || currentMap.data?.bgImage || currentMap.backgroundImage;
        if (currBg) {
          const selGround = document.getElementById("sel-preset-full-bg");
          if (selGround) selGround.value = currBg;
          setFullBgPreview(currBg);
        }
        const currOv = currentMap.overlayImage || currentMap.data?.overlayImage;
        if (currOv) {
          const selOverlay = document.getElementById("sel-preset-overlay-bg");
          if (selOverlay) selOverlay.value = currOv;
          setOverlayPreview(currOv);
        }
      }
    });

    document.getElementById("btn-close-full-map-bg")?.addEventListener("click", () => {
      document.getElementById("modal-full-map-bg")?.classList.add("hidden");
    });
    document.getElementById("btn-cancel-full-map-bg")?.addEventListener("click", () => {
      document.getElementById("modal-full-map-bg")?.classList.add("hidden");
    });

    // Modal de Redimensionamento do Mapa Ativo
    document.getElementById("btn-open-resize-active-map")?.addEventListener("click", () => {
      if (!currentMap) {
        customAlert("Selecione um mapa ativo primeiro para redimensionar!");
        return;
      }
      const infoEl = document.getElementById("active-map-resize-info");
      if (infoEl) {
        infoEl.innerText = `Mapa atual: '${currentMap.name}' — Dimensões atuais: ${currentMap.width}x${currentMap.height} tiles (${currentMap.width * 32}x${currentMap.height * 32} px).`;
      }
      document.getElementById("modal-resize-active-map")?.classList.remove("hidden");
    });

    document.getElementById("btn-close-resize-active-map")?.addEventListener("click", () => {
      document.getElementById("modal-resize-active-map")?.classList.add("hidden");
    });
    document.getElementById("btn-cancel-resize-active-map")?.addEventListener("click", () => {
      document.getElementById("modal-resize-active-map")?.classList.add("hidden");
    });

    document.getElementById("btn-confirm-resize-active-map")?.addEventListener("click", async () => {
      if (!currentMap) return;
      const sizeVal = document.getElementById("sel-active-map-target-size")?.value || "80x60";
      const [twStr, thStr] = sizeVal.split("x");
      const targetW = parseInt(twStr, 10);
      const targetH = parseInt(thStr, 10);
      const totalTiles = targetW * targetH;

      const btn = document.getElementById("btn-confirm-resize-active-map");
      const oldBtnText = btn ? btn.innerText : "";
      if (btn) {
        btn.disabled = true;
        btn.innerText = "⏳ Redimensionando...";
      }

      pushUndoState();

      try {
        const oldW = currentMap.width || 32;
        const oldH = currentMap.height || 24;

        // 1. Redimensiona imagens de fundo Parallax (se houver)
        const bgUrl = currentMap.backgroundImage || currentMap.bgImage || currentMap.data?.backgroundImage || currentMap.data?.bgImage;
        if (bgUrl) {
          await new Promise((resolve) => {
            const img = new Image();
            img.crossOrigin = "anonymous";
            img.onload = () => {
              const off = smartLosslessResizeCanvas(img, targetW * 32, targetH * 32, true);
              const newUrl = off.toDataURL("image/png");
              currentMap.backgroundImage = newUrl;
              currentMap.bgImage = newUrl;
              if (currentMap.data) {
                currentMap.data.backgroundImage = newUrl;
                currentMap.data.bgImage = newUrl;
              }
              currentMap._bgImgObj = new Image();
              currentMap._bgImgObj.src = newUrl;
              resolve();
            };
            img.onerror = resolve;
            img.src = bgUrl;
          });
        }

        // 2. Redimensiona camadas de colisão e tiles
        const oldLayers = currentMap.data?.layers || {};
        const newCollision = new Array(totalTiles).fill(0);
        const newGround = new Array(totalTiles).fill(0);
        const newDecor = new Array(totalTiles).fill(-1);
        const newOver = new Array(totalTiles).fill(-1);

        for (let ny = 0; ny < targetH; ny++) {
          for (let nx = 0; nx < targetW; nx++) {
            // Bordas externas sólidas para não cair no vácuo
            if (nx === 0 || nx === targetW - 1 || ny === 0 || ny === targetH - 1) {
              newCollision[ny * targetW + nx] = 1;
            } else {
              // Mapeia colisão existente proporcionalmente
              const srcX = Math.min(oldW - 1, Math.floor((nx / targetW) * oldW));
              const srcY = Math.min(oldH - 1, Math.floor((ny / targetH) * oldH));
              const srcIdx = srcY * oldW + srcX;
              if (oldLayers.collision && oldLayers.collision[srcIdx] !== undefined) {
                newCollision[ny * targetW + nx] = oldLayers.collision[srcIdx];
              }
            }

            const srcX = Math.min(oldW - 1, Math.floor((nx / targetW) * oldW));
            const srcY = Math.min(oldH - 1, Math.floor((ny / targetH) * oldH));
            const srcIdx = srcY * oldW + srcX;
            if (oldLayers.ground && oldLayers.ground[srcIdx] !== undefined) newGround[ny * targetW + nx] = oldLayers.ground[srcIdx];
            if (oldLayers.decor && oldLayers.decor[srcIdx] !== undefined) newDecor[ny * targetW + nx] = oldLayers.decor[srcIdx];
            if (oldLayers.over && oldLayers.over[srcIdx] !== undefined) newOver[ny * targetW + nx] = oldLayers.over[srcIdx];
          }
        }

        currentMap.width = targetW;
        currentMap.height = targetH;
        if (!currentMap.data) currentMap.data = {};
        currentMap.data.width = targetW;
        currentMap.data.height = targetH;
        currentMap.data.layers = {
          ground: newGround,
          decor: newDecor,
          over: newOver,
          collision: newCollision
        };

        // 3. Calibra Spawn no centro seguro
        const spawnTx = Math.floor(targetW / 2);
        const spawnTy = Math.floor(targetH / 2);
        newCollision[spawnTy * targetW + spawnTx] = 0;
        currentMap.data.playerSpawn = {
          x: spawnTx * 32 + 16,
          y: spawnTy * 32 + 16,
          tileX: spawnTx,
          tileY: spawnTy
        };
        currentMap.spawn_x = spawnTx * 32 + 16;
        currentMap.spawn_y = spawnTy * 32 + 16;

        // 4. Renderiza e atualiza telas
        resizeMapCanvases(targetW * 32, targetH * 32);
        updateMapStatusBar();
        renderFullMapCanvas();
        renderMapGrid();
        renderMapEventsOverlay();

        // 5. Salva e publica automaticamente no banco
        await fetch(`/api/admin/maps/${currentMap.id}`, {
          method: "PUT",
          headers: getHeaders(),
          body: JSON.stringify({
            name: currentMap.name,
            mapData: currentMap.data,
            publish: true
          })
        });
        await fetch(`/api/admin/maps/${currentMap.id}/draft`, {
          method: "PUT",
          headers: getHeaders(),
          body: JSON.stringify({ draft_data: currentMap.data })
        });
        await fetch(`/api/admin/maps/${currentMap.id}/publish`, {
          method: "POST",
          headers: getHeaders()
        });

        document.getElementById("modal-resize-active-map")?.classList.add("hidden");
        showToast(`✨ Mapa '${currentMap.name}' redimensionado para ${targetW}x${targetH} tiles (${targetW * 32}x${targetH * 32} px) e sincronizado com sucesso!`, "success");
      } catch (err) {
        customAlert("Erro ao redimensionar mapa: " + err.message);
      } finally {
        if (btn) {
          btn.disabled = false;
          btn.innerText = oldBtnText;
        }
      }
    });

    // Atualizar lista da pasta
    document.getElementById("btn-refresh-parallax-files")?.addEventListener("click", async () => {
      await loadParallaxFilesList();
      showToast("Pasta /public/assets/maps/ atualizada!", "info");
    });

    // Seletor de Modo: Atual vs Novo Mapa
    document.getElementById("rad-parallax-new")?.addEventListener("change", (e) => {
      const box = document.getElementById("box-new-map-name");
      if (box) box.style.display = e.target.checked ? "flex" : "none";
      const confirmBtn = document.getElementById("btn-confirm-full-map-bg");
      if (confirmBtn) confirmBtn.textContent = "✨ Criar Novo Mapa Jogável";
    });
    document.getElementById("rad-parallax-current")?.addEventListener("change", (e) => {
      const box = document.getElementById("box-new-map-name");
      if (box) box.style.display = e.target.checked ? "none" : "flex";
      const confirmBtn = document.getElementById("btn-confirm-full-map-bg");
      if (confirmBtn) confirmBtn.textContent = "🚀 Aplicar Parallax ao Mapa";
    });

    function setFullBgPreview(url) {
      selectedFullBgUrl = url;
      const previewImg = document.getElementById("full-bg-preview-img");
      const previewBox = document.getElementById("full-bg-preview-box");
      const infoText = document.getElementById("full-bg-info-text");
      if (previewImg && previewBox) {
        previewImg.src = url;
        previewBox.style.display = "block";
        if (infoText) infoText.innerText = "Carregando imagem...";
        previewImg.onload = () => {
          const wTiles = Math.ceil(previewImg.naturalWidth / 32);
          const hTiles = Math.ceil(previewImg.naturalHeight / 32);
          if (infoText) infoText.innerText = `Dimensões: ${previewImg.naturalWidth}x${previewImg.naturalHeight} px (${wTiles} x ${hTiles} tiles de 32px)`;
        };
      }
    }

    function setOverlayPreview(url) {
      selectedOverlayUrl = url;
      const previewImg = document.getElementById("overlay-preview-img");
      const previewBox = document.getElementById("overlay-preview-box");
      const infoText = document.getElementById("overlay-info-text");
      const alertText = document.getElementById("overlay-alert-text");
      const clearBtn = document.getElementById("btn-clear-overlay-image");
      if (previewImg && previewBox) {
        previewImg.src = url;
        previewBox.style.display = "block";
        if (clearBtn) clearBtn.style.display = "inline-block";
        if (infoText) infoText.innerText = "Carregando overlay...";
        if (alertText) alertText.innerHTML = "";
        previewImg.onload = () => {
          const w = previewImg.naturalWidth;
          const h = previewImg.naturalHeight;
          const isJpg = url.toLowerCase().includes(".jpg") || url.toLowerCase().includes(".jpeg");
          if (infoText) {
            infoText.innerText = `Camada Superior: ${w}x${h} px (${Math.ceil(w/32)}x${Math.ceil(h/32)} tiles — Depth 20)`;
          }
          if (alertText) {
            if (isJpg) {
              alertText.innerHTML = `<span style="color: #f87171; font-weight: bold;">⚠️ Atenção: Este arquivo é JPG e não tem transparência! Ele cobrirá toda a tela. Recomendamos usar PNG transparente.</span>`;
            } else {
              alertText.innerHTML = `<span style="color: #34d399;">✅ Formato compatível com transparência (PNG/WebP). O quadriculado ao fundo mostra o que é transparente.</span>`;
            }
          }
        };
      }
    }

    // Mudança no Select de Fundo Ground
    document.getElementById("sel-preset-full-bg")?.addEventListener("change", (e) => {
      if (e.target.value) setFullBgPreview(e.target.value);
    });

    // Mudança no Select de Overlay
    document.getElementById("sel-preset-overlay-bg")?.addEventListener("change", (e) => {
      if (e.target.value) {
        setOverlayPreview(e.target.value);
      } else {
        selectedOverlayUrl = null;
        const previewBox = document.getElementById("overlay-preview-box");
        if (previewBox) previewBox.style.display = "none";
        const clearBtn = document.getElementById("btn-clear-overlay-image");
        if (clearBtn) clearBtn.style.display = "none";
        const alertText = document.getElementById("overlay-alert-text");
        if (alertText) alertText.innerHTML = "";
      }
    });

    // Botão de upload Fundo Ground do PC
    document.getElementById("btn-choose-from-pc-bg")?.addEventListener("click", () => {
      document.getElementById("input-upload-full-bg-file")?.click();
    });

    // Botão de upload Overlay do PC
    document.getElementById("btn-choose-from-pc-overlay")?.addEventListener("click", () => {
      document.getElementById("input-upload-overlay-file")?.click();
    });

    // Botão remover Overlay
    document.getElementById("btn-clear-overlay-image")?.addEventListener("click", () => {
      selectedOverlayUrl = null;
      const previewBox = document.getElementById("overlay-preview-box");
      if (previewBox) previewBox.style.display = "none";
      const selOverlay = document.getElementById("sel-preset-overlay-bg");
      if (selOverlay) selOverlay.value = "";
      document.getElementById("btn-clear-overlay-image").style.display = "none";
      showToast("Camada superior (overlay) removida.", "info");
    });

    // Upload do Fundo Ground via API
    document.getElementById("input-upload-full-bg-file")?.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = async (rev) => {
        const base64Data = rev.target.result;
        try {
          const res = await fetch("/api/admin/maps/upload-parallax", {
            method: "POST",
            headers: getHeaders(),
            body: JSON.stringify({ filename: file.name, base64Data, type: "ground" })
          });
          const data = await res.json();
          if (data.ok) {
            setFullBgPreview(data.url);
            await loadParallaxFilesList();
            const selGround = document.getElementById("sel-preset-full-bg");
            if (selGround) selGround.value = data.url;
            showToast(`Imagem '${data.filename}' enviada com sucesso! (${data.width}x${data.height}px)`, "success");
          } else {
            setFullBgPreview(base64Data);
            showToast("Imagem carregada localmente: " + data.error, "warning");
          }
        } catch (err) {
          setFullBgPreview(base64Data);
          showToast("Imagem carregada localmente.", "info");
        }
      };
      reader.readAsDataURL(file);
    });

    // Upload do Overlay via API
    document.getElementById("input-upload-overlay-file")?.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = async (rev) => {
        const base64Data = rev.target.result;
        try {
          const res = await fetch("/api/admin/maps/upload-parallax", {
            method: "POST",
            headers: getHeaders(),
            body: JSON.stringify({ filename: file.name, base64Data, type: "overlay" })
          });
          const data = await res.json();
          if (data.ok) {
            setOverlayPreview(data.url);
            await loadParallaxFilesList();
            const selOverlay = document.getElementById("sel-preset-overlay-bg");
            if (selOverlay) selOverlay.value = data.url;
            showToast(`Overlay '${data.filename}' enviado com sucesso!`, "success");
          } else {
            setOverlayPreview(base64Data);
            showToast("Overlay carregado localmente: " + data.error, "warning");
          }
        } catch (err) {
          setOverlayPreview(base64Data);
          showToast("Overlay carregado localmente.", "info");
        }
      };
      reader.readAsDataURL(file);
    });

    // Função inteligente de redimensionamento multi-passo (Lossless / Anti-Blur)
    function smartLosslessResizeCanvas(sourceImg, targetW, targetH, keepCrisp = true) {
      const srcW = sourceImg.naturalWidth || sourceImg.width;
      const srcH = sourceImg.naturalHeight || sourceImg.height;

      // Se já estiver no tamanho exato, retorna direto
      if (srcW === targetW && srcH === targetH) {
        const can = document.createElement("canvas");
        can.width = targetW; can.height = targetH;
        const ctx = can.getContext("2d");
        ctx.drawImage(sourceImg, 0, 0);
        return can;
      }

      // Step-Down Halving para reduções grandes (evita aliasing e perda de pixels)
      let curW = srcW;
      let curH = srcH;
      let curCanvas = document.createElement("canvas");
      curCanvas.width = curW;
      curCanvas.height = curH;
      let curCtx = curCanvas.getContext("2d");
      curCtx.drawImage(sourceImg, 0, 0);

      if (curW > targetW * 2 || curH > targetH * 2) {
        while (curW > targetW * 2 || curH > targetH * 2) {
          const nextW = Math.max(targetW, Math.floor(curW / 2));
          const nextH = Math.max(targetH, Math.floor(curH / 2));
          const nextCanvas = document.createElement("canvas");
          nextCanvas.width = nextW;
          nextCanvas.height = nextH;
          const nextCtx = nextCanvas.getContext("2d");
          nextCtx.imageSmoothingEnabled = true;
          nextCtx.imageSmoothingQuality = "high";
          nextCtx.drawImage(curCanvas, 0, 0, nextW, nextH);
          curCanvas = nextCanvas;
          curW = nextW;
          curH = nextH;
        }
      }

      // Renderização final no canvas alvo
      const finalCanvas = document.createElement("canvas");
      finalCanvas.width = targetW;
      finalCanvas.height = targetH;
      const finalCtx = finalCanvas.getContext("2d");
      finalCtx.imageSmoothingEnabled = true;
      finalCtx.imageSmoothingQuality = "high";
      finalCtx.drawImage(curCanvas, 0, 0, targetW, targetH);

      // Filtro de nitidez suave (Sharpening / Unsharp Mask) se checkbox ativado
      if (keepCrisp && targetW >= 320 && targetH >= 240) {
        try {
          const imgData = finalCtx.getImageData(0, 0, targetW, targetH);
          const data = imgData.data;
          const copy = new Uint8ClampedArray(data);
          const w = targetW;
          const h = targetH;
          const amount = 0.18; // Ganho moderado sem ruído
          for (let y = 1; y < h - 1; y++) {
            for (let x = 1; x < w - 1; x++) {
              const idx = (y * w + x) * 4;
              for (let c = 0; c < 3; c++) {
                const center = copy[idx + c];
                const up = copy[((y - 1) * w + x) * 4 + c];
                const down = copy[((y + 1) * w + x) * 4 + c];
                const left = copy[(y * w + (x - 1)) * 4 + c];
                const right = copy[(y * w + (x + 1)) * 4 + c];
                const sharpVal = center + amount * (center * 4 - up - down - left - right);
                data[idx + c] = Math.min(255, Math.max(0, sharpVal));
              }
            }
          }
          finalCtx.putImageData(imgData, 0, 0);
        } catch (e) {
          // Ignora caso haja restrição de CORS em imagem remota
        }
      }

      return finalCanvas;
    }

    // 4: Redimensionar para Tamanho Padrão RPG Maker MV (Grid 32x32) com Inteligência Lossless
    document.getElementById("btn-resize-parallax-standard")?.addEventListener("click", () => {
      let bgToUse = selectedFullBgUrl;
      if (!bgToUse && currentMap) {
        bgToUse = currentMap.bgImage || currentMap.backgroundImage || currentMap.data?.bgImage || currentMap.data?.backgroundImage;
      }
      if (!bgToUse) {
        customAlert("Selecione ou carregue uma imagem de fundo (Ground) primeiro para redimensionar!");
        return;
      }
      selectedFullBgUrl = bgToUse;
      const sizeVal = document.getElementById("sel-rpgmaker-standard-size")?.value || "auto_snap";
      const keepCrisp = document.getElementById("chk-lossless-crisp")?.checked ?? true;

      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        let tilesW = 0;
        let tilesH = 0;
        let targetW = 0;
        let targetH = 0;

        if (sizeVal === "auto_snap") {
          // Arredondamento inteligente: encaixa na grade de 32x32 mais próxima sem distorção
          tilesW = Math.max(1, Math.round(img.naturalWidth / 32));
          tilesH = Math.max(1, Math.round(img.naturalHeight / 32));
          targetW = tilesW * 32;
          targetH = tilesH * 32;
        } else {
          const [twStr, thStr] = sizeVal.split("x");
          tilesW = parseInt(twStr, 10);
          tilesH = parseInt(thStr, 10);
          targetW = tilesW * 32;
          targetH = tilesH * 32;
        }

        const offCanvas = smartLosslessResizeCanvas(img, targetW, targetH, keepCrisp);
        selectedFullBgUrl = offCanvas.toDataURL("image/png");

        const previewImg = document.getElementById("full-bg-preview-img");
        const infoText = document.getElementById("full-bg-info-text");
        const previewBox = document.getElementById("full-bg-preview-box");
        if (previewBox) previewBox.style.display = "block";
        if (previewImg) previewImg.src = selectedFullBgUrl;
        if (infoText) {
          infoText.innerText = `Padronizado: ${targetW}x${targetH} px (${tilesW}x${tilesH} Tiles de 32x32) — Padrão RPG Maker MV (Lossless)`;
        }

        // Se houver overlay carregado, redimensiona também para as mesmas dimensões exatas
        if (selectedOverlayUrl) {
          const ovImg = new Image();
          ovImg.crossOrigin = "anonymous";
          ovImg.onload = () => {
            const ovCanvas = smartLosslessResizeCanvas(ovImg, targetW, targetH, keepCrisp);
            selectedOverlayUrl = ovCanvas.toDataURL("image/png");
            const ovPreview = document.getElementById("overlay-preview-img");
            const ovInfo = document.getElementById("overlay-info-text");
            const ovBox = document.getElementById("overlay-preview-box");
            if (ovBox) ovBox.style.display = "block";
            if (ovPreview) ovPreview.src = selectedOverlayUrl;
            if (ovInfo) ovInfo.innerText = `Overlay Padronizado: ${targetW}x${targetH} px (Grid 32x32)`;
          };
          ovImg.src = selectedOverlayUrl;
        }

        showToast(`✨ Mapa padronizado para ${tilesW}x${tilesH} tiles (${targetW}x${targetH} px) com qualidade preservada!`, "success");
      };
      img.src = selectedFullBgUrl;
    });

    // Salvar e Aplicar Parallax (Mapa Atual ou Criar Novo Mapa Jogável do Zero)
    document.getElementById("btn-confirm-full-map-bg")?.addEventListener("click", () => {
      if (!selectedFullBgUrl) {
        customAlert("Selecione ou carregue uma imagem primeiro!");
        return;
      }

      const isNewMap = document.getElementById("rad-parallax-new")?.checked;
      if (!isNewMap && !currentMap) {
        customAlert("Selecione um mapa ativo primeiro ou escolha a opção 'Criar Novo Mapa Jogável'!");
        return;
      }

      const tempImg = new Image();
      tempImg.onload = async () => {
        pushUndoState();
        const wTiles = Math.ceil(tempImg.naturalWidth / 32);
        const hTiles = Math.ceil(tempImg.naturalHeight / 32);
        const totalTiles = wTiles * hTiles;

        if (isNewMap) {
          // =========================================================================
          // CRIAÇÃO DE NOVO MAPA JOGÁVEL DO ZERO (TOTALMENTE INTEGRADO AO MMO)
          // =========================================================================
          const inputName = document.getElementById("input-new-parallax-map-name")?.value.trim();
          const newMapName = inputName || `Mapa Parallax (${wTiles}x${hTiles})`;
          const newMapId = "map_parallax_" + Date.now().toString().slice(-6);

          // Grade de colisão padrão: bordas externas sólidas (1) para não cair no vácuo
          const newCollision = new Array(totalTiles).fill(0);
          for (let cy = 0; cy < hTiles; cy++) {
            for (let cx = 0; cx < wTiles; cx++) {
              if (cx === 0 || cx === wTiles - 1 || cy === 0 || cy === hTiles - 1) {
                newCollision[cy * wTiles + cx] = 1;
              }
            }
          }

          const newMapData = {
            id: newMapId,
            name: newMapName,
            width: wTiles,
            height: hTiles,
            tileSize: 32,
            bgImage: selectedFullBgUrl,
            backgroundImage: selectedFullBgUrl,
            overlayImage: selectedOverlayUrl || null,
            playerSpawn: { x: Math.floor(wTiles / 2) * 32, y: Math.floor(hTiles / 2) * 32 },
            spawns: [],
            events: [
              {
                id: `notice_${newMapId}`,
                name: `Placa de Boas-Vindas - ${newMapName}`,
                x: Math.floor(wTiles / 2) + 2,
                y: Math.floor(hTiles / 2),
                trigger: "click",
                commands: [
                  { type: "show_text", speaker: "Guia de Exploração", text: `Bem-vindo a ${newMapName}! Este mapa foi gerado em modo Parallax Pro 100% jogável.` }
                ]
              }
            ],
            layers: {
              ground: new Array(totalTiles).fill(0),
              decor: new Array(totalTiles).fill(-1),
              over: new Array(totalTiles).fill(-1),
              collision: newCollision
            },
            ambient: "forest"
          };

          try {
            // 1. Cadastra na tabela de mapas
            await fetch("/api/admin/maps", {
              method: "POST",
              headers: getHeaders(),
              body: JSON.stringify({
                id: newMapId,
                name: newMapName,
                width: wTiles * 32,
                height: hTiles * 32,
                ambient_theme: "forest",
                tilesetId: "Outside_A2"
              })
            });

            // 2. Salva o rascunho completo
            await fetch(`/api/admin/maps/${newMapId}/draft`, {
              method: "PUT",
              headers: getHeaders(),
              body: JSON.stringify({ draft_data: newMapData })
            });

            // 3. Publica para o jogo
            await fetch(`/api/admin/maps/${newMapId}/publish`, {
              method: "POST",
              headers: getHeaders()
            });

            await loadMapsList();
            await loadMapData(newMapId);
            document.getElementById("modal-full-map-bg")?.classList.add("hidden");
            showToast(`✨ Novo mapa jogável '${newMapName}' criado do zero e pronto para jogar!`, "success");
          } catch (err) {
            customAlert("Erro ao criar novo mapa: " + err.message);
          }
          return;
        }

        // =========================================================================
        // APLICAÇÃO AO MAPA ATUAL EXISTENTE
        // =========================================================================
        const oldW = currentMap.width || 32;
        const oldH = currentMap.height || 24;
        const preserve = document.getElementById("chk-preserve-collisions")?.checked !== false;

        currentMap.width = wTiles;
        currentMap.height = hTiles;
        currentMap.bgImage = selectedFullBgUrl;
        currentMap.backgroundImage = selectedFullBgUrl;
        currentMap.overlayImage = selectedOverlayUrl || null;

        if (!currentMap.data) currentMap.data = { layers: {} };
        currentMap.data.bgImage = selectedFullBgUrl;
        currentMap.data.backgroundImage = selectedFullBgUrl;
        currentMap.data.overlayImage = selectedOverlayUrl || null;
        currentMap.data.width = wTiles;
        currentMap.data.height = hTiles;

        const oldCollision = currentMap.data.layers?.collision || [];
        const newCollision = new Array(totalTiles).fill(0);

        if (preserve && oldCollision.length > 0) {
          for (let oy = 0; oy < oldH && oy < hTiles; oy++) {
            for (let ox = 0; ox < oldW && ox < wTiles; ox++) {
              newCollision[oy * wTiles + ox] = oldCollision[oy * oldW + ox] || 0;
            }
          }
        }
        currentMap.data.layers.collision = newCollision;

        // Calibra Ponto de Início / Respawn dentro dos novos limites do mapa
        let curSpX = currentMap.data?.playerSpawn?.tileX;
        let curSpY = currentMap.data?.playerSpawn?.tileY;
        if (curSpX === undefined || curSpX >= wTiles || curSpY >= hTiles || curSpX < 0 || curSpY < 0) {
          curSpX = Math.floor(wTiles / 2);
          curSpY = Math.floor(hTiles / 2);
        }
        currentMap.data.playerSpawn = { x: curSpX * 32 + 16, y: curSpY * 32 + 16, tileX: curSpX, tileY: curSpY };
        currentMap.spawn_x = curSpX * 32 + 16;
        currentMap.spawn_y = curSpY * 32 + 16;
        if (newCollision[curSpY * wTiles + curSpX] === 1) {
          newCollision[curSpY * wTiles + curSpX] = 0;
        }

        // Limpa camadas ground, decor e over para o parallax aparecer limpo
        currentMap.data.layers.ground = new Array(totalTiles).fill(0);
        currentMap.data.layers.decor = new Array(totalTiles).fill(-1);
        currentMap.data.layers.over = new Array(totalTiles).fill(-1);

        currentMap._bgImgObj = tempImg;
        if (selectedOverlayUrl) {
          currentMap._overlayImgObj = new Image();
          currentMap._overlayImgObj.src = selectedOverlayUrl;
        } else {
          currentMap._overlayImgObj = null;
        }

        resizeMapCanvases(wTiles * 32, hTiles * 32);
        updateMapStatusBar();
        renderFullMapCanvas();
        renderMapGrid();
        renderMapEventsOverlay();
        document.getElementById("modal-full-map-bg")?.classList.add("hidden");
        showToast(`🖼️ Parallax aplicado com sucesso! Resolução: ${tempImg.naturalWidth}x${tempImg.naturalHeight}px (${wTiles}x${hTiles} tiles).`, "success");

        // Salvar e publicar automaticamente no Turso SQLite
        try {
          await fetch(`/api/admin/maps/${currentMap.id}`, {
            method: "PUT",
            headers: getHeaders(),
            body: JSON.stringify({
              name: currentMap.name,
              mapData: currentMap.data,
              publish: true
            })
          });
          await fetch(`/api/admin/maps/${currentMap.id}/draft`, {
            method: "PUT",
            headers: getHeaders(),
            body: JSON.stringify({ draft_data: currentMap.data })
          });
          await fetch(`/api/admin/maps/${currentMap.id}/publish`, {
            method: "POST",
            headers: getHeaders()
          });
        } catch (e) {
          console.warn("[Parallax] Falha ao auto-salvar no banco:", e);
        }
      };
      tempImg.src = selectedFullBgUrl;
    });
  }

  function setEditorMode(mode) {
    editorMode = mode;
    const tilesBtn = document.getElementById("btn-mode-tiles");
    const eventsBtn = document.getElementById("btn-mode-events");
    const spawnBtn = document.getElementById("btn-mode-spawn");
    const menuTiles = document.getElementById("menu-mode-tiles");
    const menuEvents = document.getElementById("menu-mode-events");
    const drawTools = document.getElementById("draw-tools-group");
    const layersGroup = document.getElementById("layers-group");
    const statusMode = document.getElementById("status-editor-mode");

    tilesBtn?.classList.toggle("active", mode === "tiles");
    eventsBtn?.classList.toggle("active", mode === "events");
    spawnBtn?.classList.toggle("active", mode === "spawn");

    if (mode === "tiles") {
      menuTiles?.classList.add("active-mode");
      menuEvents?.classList.remove("active-mode");
      if (drawTools) drawTools.style.display = "flex";
      if (layersGroup) layersGroup.style.display = "flex";
      if (statusMode) statusMode.innerText = "Modo: 🎨 Tiles (F5)";
    } else if (mode === "events") {
      menuTiles?.classList.remove("active-mode");
      menuEvents?.classList.add("active-mode");
      if (drawTools) drawTools.style.display = "none";
      if (layersGroup) layersGroup.style.display = "none";
      if (statusMode) statusMode.innerText = "Modo: ⚡ Eventos (F6)";
    } else if (mode === "spawn") {
      menuTiles?.classList.remove("active-mode");
      menuEvents?.classList.remove("active-mode");
      if (drawTools) drawTools.style.display = "none";
      if (layersGroup) layersGroup.style.display = "none";
      if (statusMode) statusMode.innerText = "Modo: 🚩 Início / Respawn (F7)";
    }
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
  // 3. PALETA DE TILESETS (ABAS A, B, C, R E SELEÇÃO DINÂMICA)
  // =========================================================================
  let availableTilesets = [];
  let tilesetCols = 8;
  let tilesetRows = 16;
  let tilesetTileSize = 32;

  async function loadTilesetsList() {
    try {
      const res = await fetch("/api/admin/tilesets", { headers: getHeaders() });
      availableTilesets = await res.json();
      const select = document.getElementById("select-active-tileset");
      const propSelect = document.getElementById("prop-map-tileset");
      if (select) {
        select.innerHTML = "";
        const cats = {};
        availableTilesets.forEach((t) => {
          if (!cats[t.category]) cats[t.category] = [];
          cats[t.category].push(t);
        });
        for (const [catName, tList] of Object.entries(cats)) {
          const optGroup = document.createElement("optgroup");
          optGroup.label = catName;
          tList.forEach((t) => {
            const opt = document.createElement("option");
            opt.value = t.id;
            opt.dataset.url = t.url;
            opt.innerText = `${t.name}`;
            optGroup.appendChild(opt);
          });
          select.appendChild(optGroup);
        }
      }
      if (propSelect && select) {
        propSelect.innerHTML = select.innerHTML;
      }
    } catch (e) {
      console.warn("Falha ao listar tilesets:", e);
    }
  }

  function setupTilesetImporter() {
    document.getElementById("btn-refresh-tilesets")?.addEventListener("click", async () => {
      await loadTilesetsList();
      customAlert(`Lista de tilesets atualizada! ${availableTilesets.length} arquivos disponíveis.`);
    });

    // Ao clicar em importar tileset, abre as opções da pasta do projeto (ao invés de upload livre da máquina)
    document.getElementById("btn-import-tileset-file")?.addEventListener("click", () => {
      const modalTilesetLib = document.getElementById("modal-tileset-library");
      if (typeof window._renderTilesetLibCards === "function") {
        window._renderTilesetLibCards();
      }
      modalTilesetLib?.classList.remove("hidden");
    });

    const fileInput = document.getElementById("input-import-tileset-file");
    fileInput?.addEventListener("change", async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = async (evt) => {
        const base64Data = evt.target.result;
        const cleanName = await customPrompt("Nome identificador para o Tileset:", file.name.replace(/\.[^/.]+$/, "")) || file.name;
        try {
          const res = await fetch("/api/admin/tilesets/upload", {
            method: "POST",
            headers: getHeaders(),
            body: JSON.stringify({ id: cleanName, base64Data })
          });
          const data = await res.json();
          if (data.ok) {
            customAlert(`✨ Tileset '${cleanName}' importado com sucesso!`);
            await loadTilesetsList();
            changeActiveTileset(data.url, data.id);
          } else {
            customAlert("Erro ao importar tileset: " + (data.error || "Falha"));
          }
        } catch (err) {
          customAlert("Erro na conexão: " + err.message);
        }
      };
      reader.readAsDataURL(file);
    });
  }

  function changeActiveTileset(url, id = null) {
    tilesetImage.src = url;
    tilesetImage.onload = () => {
      tilesetTileSize = (url.includes("MV") || url.includes("Town") || url.includes("City")) ? 48 : 32;
      tilesetCols = Math.max(4, Math.floor(tilesetImage.naturalWidth / tilesetTileSize));
      tilesetRows = Math.max(4, Math.floor(tilesetImage.naturalHeight / tilesetTileSize));

      const paletteCanvas = document.getElementById("tileset-palette-canvas");
      if (paletteCanvas) {
        paletteCanvas.width = Math.min(tilesetCols * 32, 512);
        paletteCanvas.height = Math.min(tilesetRows * 32, 1024);
      }
      if (currentMap && id) {
        currentMap.tilesetId = id;
        currentMap.tilesetColumns = tilesetCols;
      }
      renderTilesetPalette();
      renderActiveTilePreview();
      renderMap();
    };
  }

  function setupTilesetPalette() {
    // Carrega sheet inicial Outside_A2 para tab A
    tilesetImage.src = "/assets/tilesets/rpgmaker/Outside_A2.png";
    tilesetImage.onload = () => {
      renderTilesetPalette();
      renderActiveTilePreview();
    };

    document.getElementById("select-active-tileset")?.addEventListener("change", (e) => {
      const opt = e.target.selectedOptions[0];
      if (opt && opt.dataset.url) {
        changeActiveTileset(opt.dataset.url, opt.value);
      }
    });

    // 5 Abas Oficiais do RPG Maker (A, B, C, D, E, R)
    document.querySelectorAll(".pal-tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        document.querySelectorAll(".pal-tab").forEach((t) => t.classList.remove("active"));
        tab.classList.add("active");
        activePalTab = tab.dataset.paltab || "A";

        const subtabsA = document.getElementById("palette-subtabs-a");
        if (subtabsA) {
          subtabsA.style.display = activePalTab === "A" ? "flex" : "none";
        }

        switchPaletteTab(activePalTab, activePalSubTab);
      });
    });

    // Sub-abas da Aba A (A1..A5)
    document.querySelectorAll(".pal-subtab").forEach((subtab) => {
      subtab.addEventListener("click", () => {
        document.querySelectorAll(".pal-subtab").forEach((st) => {
          st.classList.remove("active");
          st.style.color = "#cbd5e0";
          st.style.borderColor = "#4a3828";
        });
        subtab.classList.add("active");
        subtab.style.color = "#ecc94b";
        subtab.style.borderColor = "#ecc94b";
        activePalSubTab = subtab.dataset.subtab || "A1";
        switchPaletteTab("A", activePalSubTab);
      });
    });

    // Modos de Edição de Flags 16-Bit (Passagem, 4-Direções, Escada, Arbusto, Balcão, Dano, Terreno)
    document.querySelectorAll(".btn-flag-mode").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".btn-flag-mode").forEach((b) => {
          b.classList.remove("active");
          b.style.background = "#261e16";
        });
        btn.classList.add("active");
        btn.style.background = "#4a3828";
        activeFlagMode = btn.dataset.flagmode || "none";
        renderTilesetPalette();
      });
    });

    // Seleção com Arrastar e Soltar (Box Selection de Blocos NxM)
    const paletteCanvas = document.getElementById("tileset-palette-canvas");
    let palDragStart = null;

    paletteCanvas?.addEventListener("mousedown", (e) => {
      const rect = paletteCanvas.getBoundingClientRect();
      const x = Math.floor((e.clientX - rect.left) / 32);
      const y = Math.floor((e.clientY - rect.top) / 32);

      const maxC = 8;
      const maxR = Math.max(16, Math.floor(paletteCanvas.height / 32));
      if (x < 0 || x >= maxC || y < 0 || y >= maxR) return;

      if (activeFlagMode !== "none") {
        toggleTileFlag(x, y);
        renderTilesetPalette();
        return;
      }

      isSelectingPalette = true;
      palDragStart = { x, y };
      updatePaletteSelection(x, y, x, y);
    });

    window.addEventListener("mousemove", (e) => {
      if (!isSelectingPalette || !palDragStart) return;
      const paletteCanvas = document.getElementById("tileset-palette-canvas");
      if (!paletteCanvas) return;
      const rect = paletteCanvas.getBoundingClientRect();
      const maxC = 8;
      const maxR = Math.max(16, Math.floor(paletteCanvas.height / 32));
      const x = Math.max(0, Math.min(maxC - 1, Math.floor((e.clientX - rect.left) / 32)));
      const y = Math.max(0, Math.min(maxR - 1, Math.floor((e.clientY - rect.top) / 32)));
      updatePaletteSelection(palDragStart.x, palDragStart.y, x, y);
    });

    window.addEventListener("mouseup", () => {
      if (isSelectingPalette) {
        isSelectingPalette = false;
        palDragStart = null;
      }
    });

    // 1. Modal da Biblioteca de Tilesets do Projeto (419 PNGs organizados)
    const modalTilesetLib = document.getElementById("modal-tileset-library");
    const gridTilesetLib = document.getElementById("tileset-library-grid");
    const inputTilesetSearch = document.getElementById("tileset-search-input");
    const filterTilesetCategory = document.getElementById("tileset-category-filter");

    const renderTilesetLibCards = () => {
      if (!gridTilesetLib) return;
      gridTilesetLib.innerHTML = "";
      const search = (inputTilesetSearch?.value || "").toLowerCase().trim();
      const cat = filterTilesetCategory?.value || "all";

      const filtered = availableTilesets.filter(t => {
        const matchSearch = !search || t.name.toLowerCase().includes(search) || t.relPath.toLowerCase().includes(search);
        const matchCat = cat === "all" || t.category === cat;
        return matchSearch && matchCat;
      });

      if (filtered.length === 0) {
        gridTilesetLib.innerHTML = `<p style="grid-column: 1/-1; text-align: center; color: #a0aec0; padding: 20px;">Nenhum tileset encontrado com estes filtros.</p>`;
        return;
      }

      filtered.forEach(t => {
        const card = document.createElement("div");
        card.style.cssText = "background: #18130e; border: 1px solid #4a3828; border-radius: 6px; padding: 8px; cursor: pointer; display: flex; flex-direction: column; align-items: center; gap: 6px; transition: border-color 0.2s;";
        card.innerHTML = `
          <div style="width: 100%; height: 96px; background: #0c0907; border-radius: 4px; overflow: hidden; display: flex; align-items: center; justify-content: center;">
            <img src="${escapeHtml(t.url)}" style="max-width: 100%; max-height: 100%; object-fit: contain; image-rendering: pixelated;" loading="lazy">
          </div>
          <span style="font-size: 0.74rem; font-weight: bold; color: #f0e6d2; text-align: center; word-break: break-all;">${escapeHtml(t.name)}</span>
          <span style="font-size: 0.65rem; color: #c89b3c;">${escapeHtml(t.category)}</span>
        `;
        card.onmouseenter = () => { card.style.borderColor = "#c89b3c"; };
        card.onmouseleave = () => { card.style.borderColor = "#4a3828"; };
        card.onclick = () => {
          changeActiveTileset(t.url, t.id);
          const sel = document.getElementById("select-active-tileset");
          if (sel) sel.value = t.id;
          modalTilesetLib?.classList.add("hidden");
        };
        gridTilesetLib.appendChild(card);
      });
    };
    window._renderTilesetLibCards = renderTilesetLibCards;

    document.getElementById("btn-open-tileset-library")?.addEventListener("click", () => {
      renderTilesetLibCards();
      modalTilesetLib?.classList.remove("hidden");
    });

    document.getElementById("btn-close-tileset-lib")?.addEventListener("click", () => modalTilesetLib?.classList.add("hidden"));
    document.getElementById("btn-close-tileset-lib-footer")?.addEventListener("click", () => modalTilesetLib?.classList.add("hidden"));
    inputTilesetSearch?.addEventListener("input", renderTilesetLibCards);
    filterTilesetCategory?.addEventListener("change", renderTilesetLibCards);

    // 2. Modal de Modelos Prontos de Mapas (Templates)
    const modalMapTemplates = document.getElementById("modal-map-templates");
    document.getElementById("btn-open-map-templates")?.addEventListener("click", () => {
      modalMapTemplates?.classList.remove("hidden");
    });
    document.getElementById("btn-close-map-templates")?.addEventListener("click", () => modalMapTemplates?.classList.add("hidden"));
    document.getElementById("btn-close-map-templates-footer")?.addEventListener("click", () => modalMapTemplates?.classList.add("hidden"));

    document.querySelectorAll(".btn-apply-template").forEach(btn => {
      btn.addEventListener("click", async () => {
        const tmpl = btn.dataset.template;
        if (!currentMap) return customAlert("Selecione um mapa na árvore à esquerda antes de aplicar um modelo.");
        if (!await customConfirm(`Deseja preencher o mapa "${currentMap.name}" com o modelo selecionado? As camadas de chão, objetos e colisões serão substituídas.`)) return;

        const w = currentMap.width || 32;
        const h = currentMap.height || 24;
        const ground = new Array(w * h).fill(0);
        const decor = new Array(w * h).fill(-1);
        const over = new Array(w * h).fill(-1);
        const collision = new Array(w * h).fill(0);

        if (tmpl === "vizima_plaza") {
          currentMap.tilesetId = "vizima_base";
          for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
              const inPlaza = (8 <= x && x <= 23 && 5 <= y && y <= 18);
              const inStH = (10 <= y && y <= 13);
              const inStV = (14 <= x && x <= 17);
              if (inPlaza) ground[y * w + x] = 125 + ((x * 7 + y * 13) % 4);
              else if (inStH || inStV) ground[y * w + x] = 125 + ((x + y) % 3);
              else ground[y * w + x] = 152 + ((x * 3 + y * 5) % 4);
            }
          }
          for (let x = 0; x < w; x++) {
            if (!(14 <= x && x <= 17)) {
              decor[0 * w + x] = 80; collision[0 * w + x] = 1;
              decor[1 * w + x] = 100; collision[1 * w + x] = 1;
              decor[(h - 2) * w + x] = 80; collision[(h - 2) * w + x] = 1;
              decor[(h - 1) * w + x] = 100; collision[(h - 1) * w + x] = 1;
            }
          }
        } else if (tmpl === "kaer_morhen_courtyard") {
          currentMap.tilesetId = "witcher_base";
          ground.fill(4); // Piso de pedra rústica
          for (let x = 0; x < w; x++) {
            decor[0 * w + x] = 12; collision[0 * w + x] = 1;
            decor[1 * w + x] = 20; collision[1 * w + x] = 1;
          }
        } else if (tmpl === "pomar_branco_village") {
          currentMap.tilesetId = "witcher_base";
          ground.fill(0); // Grama verde
          for (let y = 0; y < h; y++) {
            ground[y * w + 16] = 2; // Estrada de terra
          }
        } else {
          ground.fill(1); // Chão escuro / masmorra
        }

        currentMap.layers = { ground, decor, over };
        currentMap.collision = collision;
        renderMap();

        try {
          const res = await fetch(`/api/admin/maps/${currentMap.id}`, {
            method: "PUT",
            headers: getHeaders(),
            body: JSON.stringify({ draft_data: currentMap })
          });
          const data = await res.json();
          if (data.ok) {
            customAlert(`Modelo aplicado com sucesso ao mapa "${currentMap.name}"!`);
            modalMapTemplates?.classList.add("hidden");
          }
        } catch (err) {
          customAlert("Erro ao salvar mapa: " + err.message);
        }
      });
    });
  }

  function switchPaletteTab(tab, subtab) {
    activePalTab = tab;
    let url = "/assets/tilesets/rpgmaker/Outside_A2.png";

    if (tab === "A") {
      activePalSubTab = subtab || "A2";
      if (activePalSubTab === "A1") url = "/assets/tilesets/rpgmaker/Outside_A1.png";
      else if (activePalSubTab === "A2") url = "/assets/tilesets/rpgmaker/Outside_A2.png";
      else if (activePalSubTab === "A3") url = "/assets/tilesets/rpgmaker/Outside_A3.png";
      else if (activePalSubTab === "A4") url = "/assets/tilesets/rpgmaker/Outside_A4.png";
      else if (activePalSubTab === "A5") url = "/assets/tilesets/rpgmaker/Outside_A5.png";
    } else if (tab === "B") {
      url = "/assets/tilesets/rpgmaker/Outside_B.png";
    } else if (tab === "C") {
      url = "/assets/tilesets/rpgmaker/Outside_C.png";
    } else if (tab === "D") {
      url = "/assets/tilesets/rpgmaker/Dungeon_B.png";
    } else if (tab === "E") {
      url = "/assets/tilesets/rpgmaker/SF_Outside_B.png";
    } else if (tab === "R") {
      url = "/assets/tilesets/witcher_base.png";
    }

    tilesetImage.src = url;
    tilesetImage.onload = () => {
      const canvas = document.getElementById("tileset-palette-canvas");
      if (canvas) {
        canvas.width = 256;
        if (tab === "B" || tab === "C" || tab === "D" || tab === "E") {
          canvas.height = 1024;
        } else if (tab === "A" && activePalSubTab === "A5") {
          canvas.height = 512;
        } else {
          canvas.height = 512;
        }
      }
      updatePaletteSelection(0, 0, 0, 0);
      renderTilesetPalette();
      renderActiveTilePreview();
    };
  }

  function getTileIdFromPalettePos(c, r) {
    if (activePalTab === "A") {
      if (activePalSubTab === "A1") return 2048 + (r * 8 + c) * 48;
      if (activePalSubTab === "A2") return 2816 + (r * 8 + c) * 48;
      if (activePalSubTab === "A3") return 4352 + (r * 8 + c) * 48;
      if (activePalSubTab === "A4") return 5888 + (r * 8 + c) * 48;
      if (activePalSubTab === "A5") return 1536 + (r * 8 + c);
    } else if (activePalTab === "B") {
      if (r === 0 && c === 0) return -1; // Tile 0 da Aba B é sempre borracha/vazio
      if (r < 16) return r * 8 + c;
      return (r - 16) * 8 + (c + 8);
    } else if (activePalTab === "C") {
      const idx = r < 16 ? r * 8 + c : (r - 16) * 8 + (c + 8);
      return 256 + idx;
    } else if (activePalTab === "D") {
      const idx = r < 16 ? r * 8 + c : (r - 16) * 8 + (c + 8);
      return 512 + idx;
    } else if (activePalTab === "E") {
      const idx = r < 16 ? r * 8 + c : (r - 16) * 8 + (c + 8);
      return 768 + idx;
    }
    return r * 8 + c;
  }

  function updatePaletteSelection(x1, y1, x2, y2) {
    const minCol = Math.min(x1, x2);
    const maxCol = Math.max(x1, x2);
    const minRow = Math.min(y1, y2);
    const maxRow = Math.max(y1, y2);
    const width = maxCol - minCol + 1;
    const height = maxRow - minRow + 1;

    const tiles = [];
    for (let r = minRow; r <= maxRow; r++) {
      const rowTiles = [];
      for (let c = minCol; c <= maxCol; c++) {
        rowTiles.push(getTileIdFromPalettePos(c, r));
      }
      tiles.push(rowTiles);
    }

    paletteSelection = {
      startCol: x1,
      startRow: y1,
      endCol: x2,
      endRow: y2,
      minCol,
      minRow,
      width,
      height,
      tiles
    };
    selectedTileIndex = tiles[0][0];

    const selBox = document.getElementById("tileset-selection-rect");
    if (selBox) {
      selBox.style.display = "block";
      selBox.style.left = `${minCol * 32}px`;
      selBox.style.top = `${minRow * 32}px`;
      selBox.style.width = `${width * 32}px`;
      selBox.style.height = `${height * 32}px`;
    }

    renderActiveTilePreview();
  }

  function renderTilesetPalette() {
    const canvas = document.getElementById("tileset-palette-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const isSplitSheet = (activePalTab === "B" || activePalTab === "C" || activePalTab === "D" || activePalTab === "E");

    if (isSplitSheet && tilesetImage.complete && tilesetImage.naturalWidth >= 512) {
      // Divide folha 512x512 em duas metades verticais de 256x512 na grade de 8 colunas (altura total 1024)
      ctx.drawImage(tilesetImage, 0, 0, 256, 512, 0, 0, 256, 512);
      ctx.drawImage(tilesetImage, 256, 0, 256, 512, 0, 512, 256, 512);

      // Tile 0 da Aba B é transparente/vazio (Borracha)
      if (activePalTab === "B") {
        ctx.fillStyle = "rgba(40, 25, 20, 0.85)";
        ctx.fillRect(0, 0, 32, 32);
        ctx.strokeStyle = "#e53e3e";
        ctx.lineWidth = 2;
        ctx.strokeRect(1, 1, 30, 30);
        ctx.fillStyle = "#feb2b2";
        ctx.font = "bold 13px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("🧹", 16, 16);
      }
    } else {
      ctx.drawImage(tilesetImage, 0, 0, canvas.width, canvas.height);
    }

    // Grade translúcida 32x32
    ctx.strokeStyle = "rgba(255, 255, 255, 0.18)";
    ctx.lineWidth = 1;
    for (let x = 0; x <= canvas.width; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, canvas.height);
      ctx.stroke();
    }
    for (let y = 0; y <= canvas.height; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(canvas.width, y);
      ctx.stroke();
    }

    // Renderização de Flags 16-bit quando algum modo de inspeção estiver ativo
    if (activeFlagMode !== "none") {
      const rows = Math.floor(canvas.height / 32);
      ctx.font = "bold 14px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < 8; c++) {
          const tileId = getTileIdFromPalettePos(c, r);
          const flag = getTileFlag(tileId);
          const cx = c * 32 + 16;
          const cy = r * 32 + 16;

          if (activeFlagMode === "passage") {
            if ((flag & 0x0010) !== 0) {
              ctx.fillStyle = "#ecc94b"; // Estrela Overhead
              ctx.fillText("★", cx, cy);
            } else if ((flag & 0x000F) === 0x000F) {
              ctx.fillStyle = "#f56565"; // Bloqueado
              ctx.fillText("×", cx, cy);
            } else {
              ctx.fillStyle = "#48bb78"; // Passável
              ctx.fillText("○", cx, cy);
            }
          } else if (activeFlagMode === "passage4dir") {
            // Setas direcionais
            ctx.fillStyle = (flag & 0x01) ? "#f56565" : "#48bb78"; // Down
            ctx.fillRect(c * 32 + 12, r * 32 + 24, 8, 4);
            ctx.fillStyle = (flag & 0x02) ? "#f56565" : "#48bb78"; // Left
            ctx.fillRect(c * 32 + 4, r * 32 + 12, 4, 8);
            ctx.fillStyle = (flag & 0x04) ? "#f56565" : "#48bb78"; // Right
            ctx.fillRect(c * 32 + 24, r * 32 + 12, 4, 8);
            ctx.fillStyle = (flag & 0x08) ? "#f56565" : "#48bb78"; // Up
            ctx.fillRect(c * 32 + 12, r * 32 + 4, 8, 4);
          } else if (activeFlagMode === "ladder") {
            if ((flag & 0x0020) !== 0) {
              ctx.fillStyle = "#ed8936";
              ctx.fillText("🪜", cx, cy);
            }
          } else if (activeFlagMode === "bush") {
            if ((flag & 0x0040) !== 0) {
              ctx.fillStyle = "#38a169";
              ctx.fillText("🌿", cx, cy);
            }
          } else if (activeFlagMode === "counter") {
            if ((flag & 0x0080) !== 0) {
              ctx.fillStyle = "#4299e1";
              ctx.fillText("◆", cx, cy);
            }
          } else if (activeFlagMode === "damage") {
            if ((flag & 0x0100) !== 0) {
              ctx.fillStyle = "#e53e3e";
              ctx.fillText("▲▲", cx, cy);
            }
          } else if (activeFlagMode === "terrain") {
            const tag = (flag >> 12) & 0x07;
            if (tag > 0) {
              ctx.fillStyle = "#9f7aea";
              ctx.fillText(`${tag}`, cx, cy);
            }
          }
        }
      }
    }
  }

  function renderActiveTilePreview() {
    const previewCanvas = document.getElementById("active-tile-preview");
    if (!previewCanvas) return;
    const pCtx = previewCanvas.getContext("2d");
    pCtx.imageSmoothingEnabled = false;

    const w = paletteSelection.width || 1;
    const h = paletteSelection.height || 1;
    previewCanvas.width = 32;
    previewCanvas.height = 32;
    pCtx.clearRect(0, 0, 32, 32);

    if (w === 1 && h === 1) {
      drawTile(pCtx, selectedTileIndex, 0, 0, 32, 32);
    } else {
      const sw = 32 / w;
      const sh = 32 / h;
      for (let r = 0; r < h; r++) {
        for (let c = 0; c < w; c++) {
          const tId = paletteSelection.tiles?.[r]?.[c] ?? selectedTileIndex;
          drawTile(pCtx, tId, c * sw, r * sh, sw, sh);
        }
      }
    }

    const infoEl = document.getElementById("active-tile-info");
    const coordsEl = document.getElementById("active-tile-coords");
    if (infoEl) {
      infoEl.innerText = (w > 1 || h > 1) 
        ? `Bloco ${w}x${h} (${w * h} tiles)` 
        : `Tile #${selectedTileIndex}`;
    }
    if (coordsEl) {
      coordsEl.innerText = (w > 1 || h > 1)
        ? `Col [${paletteSelection.minCol}..${paletteSelection.minCol + w - 1}], Lin [${paletteSelection.minRow}..${paletteSelection.minRow + h - 1}]`
        : `Col: ${paletteSelection.minCol}, Linha: ${paletteSelection.minRow}`;
    }
  }

  async function loadRmmvTilesetDefinitions() {
    try {
      const res = await fetch("/api/admin/tilesets/rpgmaker-definitions", { headers: getHeaders() });
      if (res.ok) {
        rmmvTilesetsCache = await res.json();
        const first = rmmvTilesetsCache[0];
        if (first && first.flags && first.flags.length > 0) {
          currentTilesetFlags = first.flags;
        }
      }
    } catch (e) {
      console.warn("Aviso ao carregar definições de tilesets:", e);
    }
  }

  function getTileFlag(tileId) {
    if (tileId < 0) return 0;
    return currentTilesetFlags[tileId] || 0;
  }

  function toggleTileFlag(c, r) {
    const tileId = getTileIdFromPalettePos(c, r);
    if (tileId < 0) return;
    let flag = currentTilesetFlags[tileId] || 0;

    if (activeFlagMode === "passage") {
      if ((flag & 0x0010) !== 0) {
        flag = (flag & ~0x0010) & ~0x000F; // Passável (○)
      } else if ((flag & 0x000F) === 0x000F) {
        flag = (flag & ~0x000F) | 0x0010; // Estrela Overhead (★)
      } else {
        flag = flag | 0x000F; // Bloqueado (×)
      }
    } else if (activeFlagMode === "passage4dir") {
      flag = (flag & ~0x000F) | (((flag & 0x000F) + 1) & 0x000F);
    } else if (activeFlagMode === "ladder") {
      flag ^= 0x0020;
    } else if (activeFlagMode === "bush") {
      flag ^= 0x0040;
    } else if (activeFlagMode === "counter") {
      flag ^= 0x0080;
    } else if (activeFlagMode === "damage") {
      flag ^= 0x0100;
    } else if (activeFlagMode === "terrain") {
      let tag = (flag >> 12) & 0x07;
      tag = (tag + 1) % 8;
      flag = (flag & 0x0FFF) | (tag << 12);
    }

    currentTilesetFlags[tileId] = flag;
    saveActiveTilesetFlags();
  }

  let saveFlagsTimeout = null;
  function saveActiveTilesetFlags() {
    clearTimeout(saveFlagsTimeout);
    saveFlagsTimeout = setTimeout(async () => {
      try {
        const tsId = currentMap?.tilesetId || "rmmv_exterior";
        await fetch(`/api/admin/tilesets/${tsId}/flags`, {
          method: "PUT",
          headers: getHeaders(),
          body: JSON.stringify({ flags: currentTilesetFlags })
        });
      } catch (e) {
        console.warn("Erro ao salvar flags do tileset:", e);
      }
    }, 1000);
  }

  // =========================================================================
  // 3.5 GERENCIADOR DE MAPAS DO MUNDO & IA GEMINI
  // =========================================================================
  async function loadWorldMapsManager() {
    const container = document.getElementById("world-maps-cards-container");
    if (!container) return;

    try {
      const res = await fetch("/api/admin/maps", { headers: getHeaders() });
      if (!res.ok) throw new Error("Erro ao listar mapas");
      const maps = await res.json();
      mapsCache = maps;

      renderWorldMapsCards(maps);
    } catch (e) {
      container.innerHTML = `<p style="color: #fc8181; padding: 20px;">Erro ao carregar mapas: ${escapeHtml(e.message)}</p>`;
    }
  }

  function renderWorldMapsCards(maps) {
    const container = document.getElementById("world-maps-cards-container");
    if (!container) return;
    const filter = (document.getElementById("filter-world-maps")?.value || "").toLowerCase().trim();

    const filtered = maps.filter(m => !filter || m.name.toLowerCase().includes(filter) || m.id.toLowerCase().includes(filter));

    if (filtered.length === 0) {
      container.innerHTML = `<p style="grid-column: 1/-1; color: #a0aec0; text-align: center; padding: 30px;">Nenhum mapa encontrado com este filtro.</p>`;
      return;
    }

    const themeIcons = {
      forest: "🌲 Floresta Selvagem",
      swamp: "🌫️ Pântano Macabro",
      city: "🏰 Cidadela Real",
      dungeon: "🗝️ Cripta / Masmorra",
      mountains: "🏔️ Montanhas / Fortaleza",
      mountains_blue: "🏔️ Kaer Morhen"
    };

    container.innerHTML = filtered.map(m => {
      const isDefault = m.is_default_spawn === 1;
      const themeLabel = themeIcons[m.ambient_theme] || m.ambient_theme || "Geral";
      const wTiles = Math.round(m.width / 32);
      const hTiles = Math.round(m.height / 32);

      return `
        <div class="world-map-card" style="background: #18120d; border: ${isDefault ? '2px solid #ecc94b' : '1px solid #4a3828'}; border-radius: 6px; padding: 14px; display: flex; flex-direction: column; justify-content: space-between; gap: 12px; box-shadow: 0 4px 12px rgba(0,0,0,0.5);">
          <div>
            <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 6px;">
              <h3 style="color: #ecc94b; margin: 0; font-size: 1.05rem; font-family: 'Cinzel', serif;">${escapeHtml(m.name)}</h3>
              ${isDefault ? `<span style="background: #744210; color: #fefcbf; border: 1px solid #ecc94b; font-size: 0.68rem; font-weight: bold; padding: 2px 6px; border-radius: 3px;">🚩 PONTO INICIAL</span>` : ''}
            </div>
            <div style="font-size: 0.74rem; color: #a0aec0; margin-bottom: 8px;">ID: <code style="color: #cbd5e0;">${m.id}</code></div>
            
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px; font-size: 0.76rem; background: #120d09; padding: 8px; border-radius: 4px; border: 1px solid #332215;">
              <div><b>Dimensões:</b> ${wTiles}x${hTiles} tiles</div>
              <div><b>Pixels:</b> ${m.width}x${m.height}px</div>
              <div><b>Tema:</b> ${themeLabel}</div>
              <div><b>Versão:</b> v${m.version || 1}</div>
            </div>
          </div>

          <div style="display: flex; gap: 6px; flex-wrap: wrap; border-top: 1px solid #3d2b1d; padding-top: 10px;">
            <button class="btn-action btn-wm-edit" data-id="${m.id}" style="background: #2b4c2f; border-color: #48bb78; color: #9ae6b4; flex: 1; min-width: 90px;" title="Carregar no Editor de Mapas">🎨 Editar</button>
            <button class="btn-action btn-wm-rename" data-id="${m.id}" data-name="${m.name}" style="background: #261e16; border-color: #705335; color: #ecc94b;" title="Renomear título deste mapa">✏️ Renomear</button>
            ${!isDefault ? `<button class="btn-action btn-wm-set-spawn" data-id="${m.id}" style="background: #4a3410; border-color: #d69e2e; color: #fefcbf;" title="Fazer os jogadores nascerem neste mapa">🚩 Ponto Inicial</button>` : ''}
            <button class="btn-action btn-wm-teleport-all" data-id="${m.id}" data-name="${m.name}" style="background: #1e3a8a; border-color: #3b82f6; color: #bfdbfe; font-weight: bold;" title="Forçar o teletransporte de todos os jogadores online para este mapa">⚡ Forçar TP Geral</button>
            <button class="btn-action btn-wm-test" data-id="${m.id}" style="background: #5b21b6; border-color: #a78bfa; color: #f5f3ff;" title="Testar jogando online">🎮 Testar</button>
            <button class="btn-action btn-wm-delete" data-id="${m.id}" data-name="${m.name}" style="background: #4a1d1d; border-color: #e53e3e; color: #feb2b2;" title="Excluir este mapa permanentemente">🗑️</button>
          </div>
        </div>
      `;
    }).join("");

    container.querySelectorAll(".btn-wm-edit").forEach(btn => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.id;
        loadMapData(id);
        switchTab("tab-map-editor");
      });
    });

    container.querySelectorAll(".btn-wm-rename").forEach(btn => {
      btn.addEventListener("click", async () => {
        const id = btn.dataset.id;
        const currentName = btn.dataset.name;
        const newName = await customPrompt(`Renomear mapa "${currentName}":`, currentName);
        if (!newName || newName.trim() === currentName) return;

        try {
          const res = await fetch(`/api/admin/maps/${id}`, {
            method: "PUT",
            headers: getHeaders(),
            body: JSON.stringify({ name: newName.trim() })
          });
          const data = await res.json();
          if (data.ok) {
            customAlert(data.message || "Mapa renomeado!");
            loadWorldMapsManager();
            loadMapsList();
          } else {
            customAlert("Erro: " + data.error);
          }
        } catch (e) {
          customAlert("Erro ao renomear: " + e.message);
        }
      });
    });

    container.querySelectorAll(".btn-wm-set-spawn").forEach(btn => {
      btn.addEventListener("click", async () => {
        const id = btn.dataset.id;
        try {
          const res = await fetch(`/api/admin/maps/${id}/set-default-spawn`, {
            method: "PUT",
            headers: getHeaders()
          });
          const data = await res.json();
          if (data.ok) {
            customAlert(data.message);
            loadWorldMapsManager();
          } else {
            customAlert("Erro: " + data.error);
          }
        } catch (e) {
          customAlert("Erro: " + e.message);
        }
      });
    });

    container.querySelectorAll(".btn-wm-teleport-all").forEach(btn => {
      btn.addEventListener("click", async () => {
        const id = btn.dataset.id;
        const name = btn.dataset.name;
        if (!await customConfirm(`Deseja FORÇAR o teletransporte de TODOS os jogadores online para o mapa "${name}" (${id}) agora?`)) return;

        try {
          const res = await fetch(`/api/admin/maps/${id}/teleport-all`, {
            method: "POST",
            headers: getHeaders()
          });
          const data = await res.json();
          if (data.ok) {
            if (typeof showToast === "function") {
              showToast(data.message || "Jogadores teletransportados com sucesso!", "success");
            }
            customAlert(data.message || `Todos os jogadores foram teletransportados para ${name}!`);
          } else {
            customAlert("Erro: " + data.error);
          }
        } catch (e) {
          customAlert("Erro ao forçar teletransporte: " + e.message);
        }
      });
    });

    container.querySelectorAll(".btn-wm-test").forEach(btn => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.id;
        window.open(`/?map=${id}`, "_blank");
      });
    });

    container.querySelectorAll(".btn-wm-delete").forEach(btn => {
      btn.addEventListener("click", async () => {
        const id = btn.dataset.id;
        const name = btn.dataset.name;
        if (!await customConfirm(`Tem certeza que deseja excluir permanentemente o mapa "${name}" (${id})?`)) return;

        try {
          const res = await fetch(`/api/admin/maps/${id}`, {
            method: "DELETE",
            headers: getHeaders()
          });
          const data = await res.json();
          if (data.ok) {
            customAlert(data.message);
            loadWorldMapsManager();
            loadMapsList();
          } else {
            customAlert("Erro ao excluir: " + data.error);
          }
        } catch (e) {
          customAlert("Erro: " + e.message);
        }
      });
    });
  }

  function setupWorldMapsToolbar() {
    document.getElementById("filter-world-maps")?.addEventListener("input", () => {
      renderWorldMapsCards(mapsCache);
    });

    document.getElementById("btn-world-map-refresh")?.addEventListener("click", () => {
      loadWorldMapsManager();
    });

    document.getElementById("btn-world-map-import")?.addEventListener("click", () => {
      document.getElementById("input-rpgmaker-json-file")?.click();
    });

    document.getElementById("btn-world-map-new")?.addEventListener("click", () => {
      document.getElementById("btn-new-map-modal")?.click();
    });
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
    const heroScale = 0.28;
    const heroH = Math.round(256 * heroScale); // 72px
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

  async function loadMapsList() {
    try {
      const res = await fetch("/api/admin/maps", { headers: getHeaders() });
      mapsCache = await res.json();
      const container = document.getElementById("map-tree-list");
      if (!container) return;
      container.innerHTML = "";

      mapsCache.forEach((m) => {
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
        container.appendChild(node);
      });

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

      const quickName = document.getElementById("map-quick-name-input");
      if (quickName) quickName.value = currentMap.name || "";

      // Garante estrutura de camadas padrão
      if (!currentMap.data.layers) currentMap.data.layers = {};
      const totalTiles = wTiles * hTiles;
      if (!currentMap.data.layers.ground) currentMap.data.layers.ground = new Array(totalTiles).fill(0);
      if (!currentMap.data.layers.decor) currentMap.data.layers.decor = new Array(totalTiles).fill(-1);
      if (!currentMap.data.layers.over) currentMap.data.layers.over = new Array(totalTiles).fill(-1);
      if (!currentMap.data.layers.collision) currentMap.data.layers.collision = new Array(totalTiles).fill(0);
      if (!currentMap.data.events) currentMap.data.events = [];

      // Seleção de tileset apropriado para mapas em tiles
      const mapTilesetId = mapRow.tilesetId || rawData.tilesetId;
      if (mapTilesetId === "witcher_base" || mapRow.id === "pomar_branco") {
        changeActiveTileset("/assets/tilesets/witcher_base.png", "witcher_base");
      }

      // Fase 3 (Item 3.5): Em mapas HD (imagem única), esconde ferramentas legadas de tile (Chão/Decor/Cobertura) mantendo Colisão como camada lógica
      const isHdMap = Boolean(currentMap.bgImage || currentMap.backgroundImage);
      document.querySelectorAll("[data-layer='ground'], [data-layer='decor'], [data-layer='over'], #btn-layer-ground, #btn-layer-decor, #btn-layer-over").forEach((el) => {
        el.style.display = isHdMap ? "none" : "";
      });
      const tilesetPanel = document.getElementById("tileset-palette-section") || document.getElementById("tileset-canvas")?.closest(".dock-section, .panel-section");
      if (tilesetPanel) tilesetPanel.style.display = isHdMap ? "none" : "";
      if (isHdMap && ["ground", "decor", "over"].includes(activeLayer)) {
        activeLayer = "collision";
      }

      // Redimensiona os canvas conforme o mapa
      resizeMapCanvases(wTiles * 32, hTiles * 32);

      renderFullMapCanvas();
      renderMapGrid();
      renderMapEventsOverlay();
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
    currentMap.data.playerSpawn = { x: pxX, y: pxY, tileX, tileY };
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
  function setupDrawingTools() {
    document.querySelectorAll(".draw-tool-btn").forEach((btn) => {
      btn.addEventListener("click", () => setDrawTool(btn.dataset.tool));
    });

    document.querySelectorAll(".layer-btn").forEach((btn) => {
      btn.addEventListener("click", () => setLayer(btn.dataset.layer));
    });

    const canvas = document.getElementById("map-editor-canvas");
    const reticle = document.getElementById("editor-mouse-reticle");

    // Rastreamento do mouse no canvas
    canvas?.parentElement?.addEventListener("mousemove", (e) => {
      if (!currentMap) return;
      const rect = canvas.getBoundingClientRect();
      const scale = currentZoom;
      const mouseX = (e.clientX - rect.left) / scale;
      const mouseY = (e.clientY - rect.top) / scale;

      const tileX = Math.floor(mouseX / 32);
      const tileY = Math.floor(mouseY / 32);

      if (tileX >= 0 && tileX < currentMap.width && tileY >= 0 && tileY < currentMap.height) {
        currentHoverTile = { x: tileX, y: tileY };
        if (reticle) {
          reticle.style.display = "block";
          reticle.style.left = `${tileX * 32 * scale}px`;
          reticle.style.top = `${tileY * 32 * scale}px`;
          const selW = paletteSelection.width || 1;
          const selH = paletteSelection.height || 1;
          const brushSize = parseInt(document.getElementById("sel-brush-size")?.value || "1", 10);
          reticle.style.width = `${selW * brushSize * 32 * scale}px`;
          reticle.style.height = `${selH * brushSize * 32 * scale}px`;
        }

        const coordsEl = document.getElementById("status-cursor-coords");
        if (coordsEl) coordsEl.innerText = `Tile X: ${tileX}, Y: ${tileY} (${tileX * 32}, ${tileY * 32} px)`;

        if (isPainting && editorMode === "tiles" && activeTool === "pencil") {
          applyTilePaint(tileX, tileY);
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

    // Pressionar botão do mouse (somente botão esquerdo pinta)
    canvas?.parentElement?.addEventListener("mousedown", (e) => {
      if (!currentMap || e.button !== 0) return;
      const rect = canvas.getBoundingClientRect();
      const tileX = Math.floor((e.clientX - rect.left) / currentZoom / 32);
      const tileY = Math.floor((e.clientY - rect.top) / currentZoom / 32);

      if (tileX < 0 || tileX >= currentMap.width || tileY < 0 || tileY >= currentMap.height) return;

      if (activeTool === "area-select") {
        isPainting = true;
        paintStartTile = { x: tileX, y: tileY };
        document.getElementById("area-select-popup")?.classList.add("hidden");
        return;
      }

      if (editorMode === "tiles") {
        isPainting = true;
        paintStartTile = { x: tileX, y: tileY };
        pushUndoState();

        if (activeTool === "pencil") applyTilePaint(tileX, tileY);
        if (activeTool === "fill") applyFloodFill(tileX, tileY);
      } else if (editorMode === "events") {
        // 1. Procura se clicou em um evento existente
        const existingEvent = currentMap.data.events?.find((ev) => {
          const ew = ev.width || 1;
          const eh = ev.height || 1;
          return tileX >= ev.x && tileX < ev.x + ew && tileY >= ev.y && tileY < ev.y + eh;
        });

        // 2. Procura se clicou em um spawn existente (monstro ou NPC)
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
          // Clicou no vazio: desseleciona e abre o seletor com as 3 opções
          selectedMapEntity = null;
          renderMapEventsOverlay();
          openEntityPickerAt(tileX, tileY);
        }
      } else if (editorMode === "spawn") {
        // Modo Ponto de Início / Respawn
        setMapPlayerSpawn(tileX, tileY);
      }
    });

    // Clique com botão direito no Canvas: Menu de Contexto Ágil
    canvas?.parentElement?.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      if (!currentMap) return;
      const rect = canvas.getBoundingClientRect();
      const tileX = Math.floor((e.clientX - rect.left) / currentZoom / 32);
      const tileY = Math.floor((e.clientY - rect.top) / currentZoom / 32);
      if (tileX < 0 || tileX >= currentMap.width || tileY < 0 || tileY >= currentMap.height) return;

      const existingEvent = currentMap.data.events?.find((ev) => {
        const ew = ev.width || 1;
        const eh = ev.height || 1;
        return tileX >= ev.x && tileX < ev.x + ew && tileY >= ev.y && tileY < ev.y + eh;
      });
      const existingSpawn = currentMap.data.spawns?.find((sp) => sp.x === tileX && sp.y === tileY);
      const colIdx = tileY * currentMap.width + tileX;
      const hasCollision = currentMap.data.layers?.collision?.[colIdx] === 1;

      const menuItems = [];

      if (existingEvent) {
        selectedMapEntity = { type: "event", data: existingEvent };
        renderMapEventsOverlay();
        menuItems.push(
          { icon: "✏️", label: `Editar Evento: ${existingEvent.name}`, action: () => openEventEditorModal(existingEvent) },
          { icon: "📋", label: "Copiar Evento (Ctrl+C)", action: () => copySelectedMapEntity() },
          { icon: "✂️", label: "Recortar Evento (Ctrl+X)", action: () => cutSelectedMapEntity() },
          { icon: "📑", label: "Clonar Evento", action: () => cloneEvent(existingEvent) },
          { icon: "🗑️", label: "Excluir Evento (Delete)", action: () => deleteSelectedMapEntity() },
          { separator: true }
        );
      } else if (existingSpawn) {
        const isMon = !!existingSpawn.monsterId;
        selectedMapEntity = { type: isMon ? "monster" : "npc", data: existingSpawn };
        renderMapEventsOverlay();
        menuItems.push(
          {
            icon: isMon ? "🐺" : "👤",
            label: `Editar ${isMon ? "Monstro" : "NPC"}: ${existingSpawn.name || existingSpawn.monsterId || existingSpawn.npcId}`,
            action: () => isMon ? openSpawnMonsterModal(tileX, tileY, existingSpawn) : openSpawnNpcModal(tileX, tileY, existingSpawn)
          },
          { icon: "📋", label: "Copiar (Ctrl+C)", action: () => copySelectedMapEntity() },
          { icon: "✂️", label: "Recortar (Ctrl+X)", action: () => cutSelectedMapEntity() },
          { icon: "🗑️", label: "Excluir (Delete)", action: () => deleteSelectedMapEntity() },
          { separator: true }
        );
      } else {
        menuItems.push(
          {
            icon: "🐺",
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
          label: `Colar '${clipboardMapEntity.data.name || clipboardMapEntity.data.monsterId || "Entidade"}' Aqui (Ctrl+V)`,
          action: () => pasteClipboardMapEntity()
        });
        menuItems.push({ separator: true });
      }

      menuItems.push(
        {
          icon: hasCollision ? "🟢" : "🚫",
          label: hasCollision ? "Liberar Colisão (Passável)" : "Bloquear Colisão (Parede/Obstáculo)",
          action: () => {
            if (!currentMap.data.layers.collision) {
              currentMap.data.layers.collision = new Array(currentMap.width * currentMap.height).fill(0);
            }
            currentMap.data.layers.collision[colIdx] = hasCollision ? 0 : 1;
            renderFullMapCanvas();
            showToast(hasCollision ? `Passagem liberada em (${tileX}, ${tileY}).` : `Colisão ativada em (${tileX}, ${tileY}).`, "info");
          }
        },
        {
          icon: "🚩",
          label: `Definir Spawn Inicial Aqui (${tileX}, ${tileY})`,
          action: () => setMapPlayerSpawn(tileX, tileY)
        },
        { separator: true },
        {
          icon: "🧹",
          label: `Apagar Camada Ativa (${activeLayer}) neste Tile`,
          action: () => {
            pushUndoState();
            if (currentMap.data.layers[activeLayer]) {
              currentMap.data.layers[activeLayer][colIdx] = 0;
              renderFullMapCanvas();
              showToast(`Tile (${tileX}, ${tileY}) apagado na camada ${activeLayer}.`, "info");
            }
          }
        },
        {
          icon: "📋",
          label: "Copiar Tile (Pipeta)",
          action: () => {
            const tId = currentMap.data.layers[activeLayer]?.[colIdx] || 0;
            paletteSelection = { x: 0, y: 0, width: 1, height: 1, tileId: tId };
            showToast(`Tile ID ${tId} copiado para o pincel.`, "info");
          }
        }
      );

      showAdminContextMenu(e.clientX, e.clientY, menuItems);
    });

    let selectedMapArea = null;

    window.addEventListener("mouseup", (e) => {
      if (!isPainting || !currentMap) return;
      isPainting = false;

      if (activeTool === "rect" && paintStartTile) {
        const rect = canvas.getBoundingClientRect();
        const endX = Math.floor((e.clientX - rect.left) / currentZoom / 32);
        const endY = Math.floor((e.clientY - rect.top) / currentZoom / 32);
        applyRectPaint(paintStartTile.x, paintStartTile.y, endX, endY);
      } else if (activeTool === "area-select" && paintStartTile) {
        const rect = canvas.getBoundingClientRect();
        const endX = Math.max(0, Math.min(currentMap.width - 1, Math.floor((e.clientX - rect.left) / currentZoom / 32)));
        const endY = Math.max(0, Math.min(currentMap.height - 1, Math.floor((e.clientY - rect.top) / currentZoom / 32)));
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

    // Ações do Menu Flutuante de Seleção de Área (Multi-Tile)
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
      if (!currentMap.data.layers) currentMap.data.layers = {};
      if (!currentMap.data.layers.collision) {
        currentMap.data.layers.collision = new Array(currentMap.width * currentMap.height).fill(0);
      }
      for (let y = selectedMapArea.y; y < selectedMapArea.y + selectedMapArea.h; y++) {
        for (let x = selectedMapArea.x; x < selectedMapArea.x + selectedMapArea.w; x++) {
          if (x >= 0 && x < currentMap.width && y >= 0 && y < currentMap.height) {
            currentMap.data.layers.collision[y * currentMap.width + x] = 1;
          }
        }
      }
      renderFullMapCanvas();
      document.getElementById("area-select-popup")?.classList.add("hidden");
      await saveMapWithCollisionLive();
      showToast(`🚫 Colisão em bloco aplicada e ativa no jogo (${selectedMapArea.w}x${selectedMapArea.h} tiles)!`, "success");
    });

    document.getElementById("btn-area-remove-collision")?.addEventListener("click", async () => {
      if (!currentMap || !selectedMapArea) return;
      pushUndoState();
      if (!currentMap.data.layers?.collision) return;
      for (let y = selectedMapArea.y; y < selectedMapArea.y + selectedMapArea.h; y++) {
        for (let x = selectedMapArea.x; x < selectedMapArea.x + selectedMapArea.w; x++) {
          if (x >= 0 && x < currentMap.width && y >= 0 && y < currentMap.height) {
            currentMap.data.layers.collision[y * currentMap.width + x] = 0;
          }
        }
      }
      renderFullMapCanvas();
      document.getElementById("area-select-popup")?.classList.add("hidden");
      await saveMapWithCollisionLive();
      showToast(`🧹 Colisão removida e sincronizada no jogo!`, "info");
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

  function applyTilePaint(x, y) {
    if (!currentMap) return;
    const brushSize = parseInt(document.getElementById("sel-brush-size")?.value || "1", 10);
    const selW = paletteSelection.width || 1;
    const selH = paletteSelection.height || 1;

    for (let by = 0; by < brushSize; by++) {
      for (let bx = 0; bx < brushSize; bx++) {
        const originX = x + bx * selW;
        const originY = y + by * selH;

        for (let r = 0; r < selH; r++) {
          for (let c = 0; c < selW; c++) {
            const tx = originX + c;
            const ty = originY + r;
            if (tx < 0 || tx >= currentMap.width || ty < 0 || ty >= currentMap.height) continue;
            const idx = ty * currentMap.width + tx;
            const tileVal = paletteSelection.tiles?.[r]?.[c] ?? selectedTileIndex;

            if (activeLayer === "collision") {
              currentMap.data.layers.collision[idx] = activeTool === "eraser" ? 0 : 1;
            } else {
              const appliedVal = activeTool === "eraser" ? (activeLayer === "ground" ? 0 : -1) : tileVal;
              currentMap.data.layers[activeLayer][idx] = appliedVal;
            }
          }
        }
      }
    }
    renderFullMapCanvas();
  }

  function autoDetectCollisions() {
    if (!currentMap) {
      customAlert("Nenhum mapa selecionado!");
      return;
    }
    pushUndoState();

    const w = currentMap.width;
    const h = currentMap.height;
    if (!currentMap.data.layers.collision) {
      currentMap.data.layers.collision = new Array(w * h).fill(0);
    }

    const canvas = document.getElementById("map-editor-canvas");
    const ctx = canvas.getContext("2d");
    const imgData = ctx.getImageData(0, 0, w * 32, h * 32);
    const data = imgData.data;

    let detectedCount = 0;

    for (let ty = 0; ty < h; ty++) {
      for (let tx = 0; tx < w; tx++) {
        const tileIdx = ty * w + tx;
        let rSum = 0, gSum = 0, bSum = 0;
        let edgeCount = 0;
        let sampleCount = 0;

        for (let py = 4; py < 28; py += 4) {
          for (let px = 4; px < 28; px += 4) {
            const pixelX = tx * 32 + px;
            const pixelY = ty * 32 + py;
            const pIdx = (pixelY * (w * 32) + pixelX) * 4;
            const r = data[pIdx];
            const g = data[pIdx + 1];
            const b = data[pIdx + 2];
            const a = data[pIdx + 3];

            if (a < 20) continue;
            rSum += r;
            gSum += g;
            bSum += b;
            sampleCount++;

            const nextIdx = (pixelY * (w * 32) + (pixelX + 2)) * 4;
            const diff = Math.abs(r - data[nextIdx]) + Math.abs(g - data[nextIdx + 1]) + Math.abs(b - data[nextIdx + 2]);
            if (diff > 55) edgeCount++;
          }
        }

        if (sampleCount === 0) continue;
        const avgR = rSum / sampleCount;
        const avgG = gSum / sampleCount;
        const avgB = bSum / sampleCount;

        // Heurísticas de detecção de obstáculos Witcher / RPG:
        // 1. Água profunda / rio: azul dominante
        const isWater = (avgB > avgR + 25 && avgB > avgG + 10 && avgB > 70);
        // 2. Telhados de casas (ardósia azul, telhas vermelhas/terracota ou palha escura)
        const isRoofBlue = (avgB > 75 && avgR < 70 && avgG < 80);
        const isRoofRed = (avgR > 130 && avgG < 80 && avgB < 70);
        // 3. Paredes de pedra / estruturas de alvenaria maciça com contraste de bordas
        const isWallOrCliff = (edgeCount >= 10 && (avgR + avgG + avgB) / 3 < 100);
        // 4. Objetos na camada decorativa ou telhados overhead
        const hasDecorOrOver = (currentMap.data.layers.decor?.[tileIdx] >= 0 || currentMap.data.layers.over?.[tileIdx] >= 0);

        if (isWater || isRoofBlue || isRoofRed || isWallOrCliff || hasDecorOrOver) {
          currentMap.data.layers.collision[tileIdx] = 1;
          detectedCount++;
        }
      }
    }

    setLayer("collision");
    renderFullMapCanvas();
    customAlert(`✨ Auto-Colisão concluída com sucesso!\n${detectedCount} blocos de obstáculos (paredes, telhados, água e penhascos) detectados e marcados automaticamente.`);
  }

  async function importRpgMakerMap(jsonData) {
    const w = jsonData.width || 32;
    const h = jsonData.height || 24;
    const totalTiles = w * h;
    const rmmvData = jsonData.data || [];

    const mapName = jsonData.displayName || (jsonData.name ? jsonData.name : "Continente RPG Maker");
    const mapId = `map_rmmv_${Date.now()}`;

    // Identifica o tile predominante de chão (A2: 2816..4351)
    let detectedBaseGround = 2816;
    for (let i = 0; i < totalTiles; i++) {
      const g = rmmvData[i];
      if (g >= 2816 && g < 4352) {
        detectedBaseGround = g;
        break;
      }
    }

    const ground = new Array(totalTiles).fill(detectedBaseGround);
    const decor = new Array(totalTiles).fill(-1);
    const over = new Array(totalTiles).fill(-1);
    const collision = new Array(totalTiles).fill(0);

    for (let i = 0; i < totalTiles; i++) {
      const g0 = rmmvData[i] || 0;
      const g1 = rmmvData[totalTiles + i] || 0;
      const d0 = rmmvData[totalTiles * 2 + i] || 0;
      const d1 = rmmvData[totalTiles * 3 + i] || 0;

      // 1. Processa g0 (Camada Baixa: Chão, Água, Paredes, Telhados no RPG Maker)
      if (g0 >= 4352 && g0 < 5888) {
        // A3: Telhados -> OVER
        over[i] = g0;
      } else if (g0 >= 5888 && g0 <= 8191) {
        // A4: Paredes -> DECOR
        decor[i] = g0;
      } else if (g0 >= 2048 && g0 < 2816) {
        // A1: Água -> GROUND
        ground[i] = g0;
      } else if (g0 > 0) {
        ground[i] = g0;
      }

      // 2. Processa g1 (Camada Superior de Autotiles: Estradas, Pontes, Muros adicionais)
      if (g1 >= 4352 && g1 < 5888) {
        over[i] = g1;
      } else if (g1 >= 5888 && g1 <= 8191) {
        decor[i] = g1;
      } else if (g1 > 0) {
        if (decor[i] === -1 && (g1 >= 1536 && g1 <= 1663)) {
          decor[i] = g1;
        } else {
          ground[i] = g1;
        }
      }

      // 3. Processa d0 (Objetos decorativos de folhas B..E)
      if (d0 > 0) {
        if (over[i] === -1 && (d0 >= 256 && d0 <= 512 && i >= w && decor[i - w] > 0)) {
          over[i] = d0;
        } else {
          decor[i] = d0;
        }
      }

      // 4. Processa d1 (Decoração de cobertura / estrelas)
      if (d1 > 0) {
        over[i] = d1;
      }

      // 5. Determinação precisa de colisão
      const isWater = (ground[i] >= 2048 && ground[i] < 2816);
      const isWall = (decor[i] >= 5888 && decor[i] <= 8191);
      const isBridge = (decor[i] >= 1536 && decor[i] <= 1600) || (ground[i] >= 2864 && ground[i] <= 2900);
      const isDoor = (decor[i] === 30 || decor[i] === 31 || decor[i] === 1537);

      if (isWater) {
        collision[i] = isBridge ? 0 : 1;
      } else if (isWall) {
        collision[i] = isDoor ? 0 : 1;
      } else if (decor[i] > 0 && !isBridge && !isDoor) {
        collision[i] = 1;
      } else {
        collision[i] = 0;
      }

      // Telhado puro: passável embaixo
      if (over[i] >= 4352 && over[i] < 5888 && !isWall && !isWater) {
        collision[i] = 0;
      }
    }

    let events = [];
    if (Array.isArray(jsonData.events)) {
      events = jsonData.events
        .filter(ev => ev && ev.x !== undefined && ev.y !== undefined)
        .map(ev => ({
          id: ev.id ? `ev_${ev.id}` : `ev_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
          name: ev.name || `Evento ${ev.id}`,
          x: ev.x,
          y: ev.y,
          trigger: "ACTION_BUTTON",
          actions: []
        }));
    }

    currentMap = {
      id: mapId,
      name: mapName,
      width: w,
      height: h,
      tilesetId: "Outside_A2",
      version: 1,
      ambient_theme: "forest",
      isRmmv: true,
      data: {
        width: w,
        height: h,
        tileSize: 32,
        tilesetId: "Outside_A2",
        isRmmv: true,
        layers: { ground, decor, over, collision },
        events: events
      }
    };

    pushUndoState();

    // 1. Salva diretamente no banco de dados SQLite para criar e aparecer na árvore
    try {
      await fetch("/api/admin/maps", {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({
          id: mapId,
          name: mapName,
          width: w,
          height: h,
          ambient_theme: "forest",
          tilesetId: "Outside_A2"
        })
      });

      await fetch(`/api/admin/maps/${mapId}/draft`, {
        method: "PUT",
        headers: getHeaders(),
        body: JSON.stringify({ draft_data: currentMap.data })
      });
    } catch (e) {
      console.warn("Aviso ao persistir rascunho inicial do mapa RPG Maker:", e);
    }

    // 2. Atualiza a árvore de mapas e seleciona o novo mapa
    await loadMapsList();
    mapsCache.push({ id: mapId, name: mapName, width: w * 32, height: h * 32, ambient_theme: "forest" });

    const quickName = document.getElementById("map-quick-name-input");
    if (quickName) quickName.value = mapName;

    resizeMapCanvases(w * 32, h * 32);
    updateMapStatusBar();
    renderFullMapCanvas();
    renderMapGrid();
    renderMapEventsOverlay();

    customAlert(`📥 Mapa RPG Maker '${mapName}' importado e salvo com sucesso!\nDimensões: ${w}x${h} Tiles (${w * 32}x${h * 32}px)\nEventos Importados: ${events.length}\nO mapa já está na lista, selecionado e pronto para edição/teste.`);
  }

  function applyRectPaint(x1, y1, x2, y2) {
    const minX = Math.max(0, Math.min(x1, x2));
    const maxX = Math.min(currentMap.width - 1, Math.max(x1, x2));
    const minY = Math.max(0, Math.min(y1, y2));
    const maxY = Math.min(currentMap.height - 1, Math.max(y1, y2));

    for (let py = minY; py <= maxY; py++) {
      for (let px = minX; px <= maxX; px++) {
        applyTilePaint(px, py);
      }
    }
  }

  function applyFloodFill(startX, startY) {
    if (!currentMap) return;
    const w = currentMap.width;
    const h = currentMap.height;
    const layer = activeLayer === "collision" ? currentMap.data.layers.collision : currentMap.data.layers[activeLayer];
    const targetTile = layer[startY * w + startX];
    const fillVal = activeTool === "eraser" ? (activeLayer === "ground" ? 0 : -1) : selectedTileIndex;

    if (targetTile === fillVal) return;

    const queue = [[startX, startY]];
    const visited = new Uint8Array(w * h);

    while (queue.length > 0) {
      const [cx, cy] = queue.pop();
      const idx = cy * w + cx;

      if (cx < 0 || cx >= w || cy < 0 || cy >= h) continue;
      if (visited[idx]) continue;
      visited[idx] = 1;

      if (layer[idx] === targetTile) {
        layer[idx] = fillVal;
        if (cx + 1 < w) queue.push([cx + 1, cy]);
        if (cx - 1 >= 0) queue.push([cx - 1, cy]);
        if (cy + 1 < h) queue.push([cx, cy + 1]);
        if (cy - 1 >= 0) queue.push([cx, cy - 1]);
      }
    }
    renderFullMapCanvas();
  }

  function pushUndoState() {
    if (!currentMap) return;
    undoStack.push(JSON.parse(JSON.stringify(currentMap.data.layers)));
    if (undoStack.length > 30) undoStack.shift();
    redoStack.length = 0;
  }

  function triggerUndo() {
    if (undoStack.length === 0 || !currentMap) return;
    redoStack.push(JSON.parse(JSON.stringify(currentMap.data.layers)));
    currentMap.data.layers = undoStack.pop();
    renderFullMapCanvas();
  }

  function triggerRedo() {
    if (redoStack.length === 0 || !currentMap) return;
    undoStack.push(JSON.parse(JSON.stringify(currentMap.data.layers)));
    currentMap.data.layers = redoStack.pop();
    renderFullMapCanvas();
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
      if (currentMap._bgImgObj.complete && currentMap._bgImgObj.naturalWidth > 0) {
        ctx.drawImage(currentMap._bgImgObj, 0, 0, w * 32, h * 32);
      }
    }

    // 1. Chão (Ground) - Se houver parallax ativo, não desenha o tile 0 genérico por cima
    const ground = currentMap.data.layers.ground || [];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const t = ground[y * w + x];
        if (bgUrl && (t <= 0 || t === null || t === undefined)) continue;
        if (t !== undefined && t >= 0) drawTile(ctx, t, x * 32, y * 32);
      }
    }

    // 2. Decoração (Decor)
    const decor = currentMap.data.layers.decor || [];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const t = decor[y * w + x];
        if (bgUrl && (t <= 0 || t === null || t === undefined)) continue;
        if (t !== undefined && t > 0) drawTile(ctx, t, x * 32, y * 32);
        else if (!bgUrl && t !== undefined && t >= 0) drawTile(ctx, t, x * 32, y * 32);
      }
    }

    // 3. Cobertura (Overhead em tiles)
    const over = currentMap.data.layers.over || [];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const t = over[y * w + x];
        if (bgUrl && (t <= 0 || t === null || t === undefined)) continue;
        if (t !== undefined && t > 0) {
          ctx.globalAlpha = 0.88;
          drawTile(ctx, t, x * 32, y * 32);
          ctx.globalAlpha = 1.0;
        } else if (!bgUrl && t !== undefined && t >= 0) {
          ctx.globalAlpha = 0.88;
          drawTile(ctx, t, x * 32, y * 32);
          ctx.globalAlpha = 1.0;
        }
      }
    }

    // 3.1 Camada Superior / Telhados Parallax (Overlay)
    let overlayUrl = currentMap.overlayImage || currentMap.data?.overlayImage;
    if (overlayUrl && !overlayUrl.startsWith("/") && !overlayUrl.startsWith("data:") && !overlayUrl.startsWith("http")) {
      overlayUrl = "/assets/maps/" + overlayUrl;
    }
    if (overlayUrl) {
      if (!currentMap._overlayImgObj || currentMap._overlayImgObj._sourceUrl !== overlayUrl) {
        currentMap._overlayImgObj = new Image();
        currentMap._overlayImgObj._sourceUrl = overlayUrl;
        currentMap._overlayImgObj.onload = () => { renderFullMapCanvas(); };
        currentMap._overlayImgObj.src = overlayUrl;
      }
      if (window._adminShowOverlay !== false && currentMap._overlayImgObj.complete && currentMap._overlayImgObj.naturalWidth > 0) {
        ctx.drawImage(currentMap._overlayImgObj, 0, 0, w * 32, h * 32);
      }
    }

    // 4. Camada de Colisão (Exibida como marcação translúcida 🚫)
    if (activeLayer === "collision") {
      const col = currentMap.data.layers.collision || [];
      ctx.fillStyle = "rgba(230, 80, 80, 0.45)";
      ctx.strokeStyle = "#e53e3e";
      ctx.lineWidth = 1;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          if (col[y * w + x] === 1) {
            ctx.fillRect(x * 32, y * 32, 32, 32);
            ctx.strokeRect(x * 32 + 0.5, y * 32 + 0.5, 31, 31);
          }
        }
      }
    }
  }

  function drawTile(ctx, tileIndex, dx, dy, dw = 32, dh = 32) {
    if (tileIndex === undefined || tileIndex < 0) return;

    if (currentMap?.isRmmv || tileIndex > 255) {
      if (tileIndex >= 1536 && tileIndex < 1664) {
        // Tile A5 (Terrenos Normais)
        const sheet = rmmvSheets.A5;
        if (!sheet || !sheet.complete) return;
        const index = tileIndex - 1536;
        const col = index % 8;
        const row = Math.floor(index / 8);
        ctx.drawImage(sheet, col * 48, row * 48, 48, 48, dx, dy, dw, dh);
        return;
      } else if (tileIndex >= 2816 && tileIndex < 4352) {
        // Autotile A2 (Chão/Terreno/Grama/Terra)
        const sheet = rmmvSheets.A2;
        if (!sheet || !sheet.complete) return;
        const kind = Math.floor((tileIndex - 2816) / 48);
        const col = kind % 8;
        const row = Math.floor(kind / 8);
        ctx.drawImage(sheet, (col * 2 + 1) * 48, (row * 3 + 1) * 48, 48, 48, dx, dy, dw, dh);
        return;
      } else if (tileIndex >= 4352 && tileIndex < 5888) {
        // Autotile A3/A4 (Paredes/Telhados)
        const sheet = rmmvSheets.A4;
        if (!sheet || !sheet.complete) return;
        const kind = Math.floor((tileIndex - 4352) / 48);
        const col = kind % 8;
        const row = Math.floor(kind / 8);
        ctx.drawImage(sheet, col * 48, row * 48, 48, 48, dx, dy, dw, dh);
        return;
      } else if (tileIndex >= 5888 && tileIndex < 8192) {
        // Autotile A4 (Muralhas de Pedra e Edifícios)
        const sheet = rmmvSheets.A4;
        if (!sheet || !sheet.complete) return;
        const kind = Math.floor((tileIndex - 5888) / 48);
        const col = kind % 8;
        const row = Math.floor(kind / 8);
        ctx.drawImage(sheet, col * 48, (row * 2) * 48, 48, 48, dx, dy, dw, dh);
        return;
      } else if (tileIndex >= 2048 && tileIndex < 2816) {
        // Autotile A1 (Água / Mar)
        const sheet = rmmvSheets.A1;
        if (!sheet || !sheet.complete) return;
        ctx.drawImage(sheet, 0, 0, 48, 48, dx, dy, dw, dh);
        return;
      } else if (tileIndex < 256) {
        // Tile B (Objetos, Decorações, Árvores)
        const sheet = (currentMap?.isRmmv && rmmvSheets.B.complete) ? rmmvSheets.B : tilesetImage;
        if (!sheet || !sheet.complete) return;
        const tileW = (sheet === tilesetImage && sheet.naturalWidth <= 256) ? 32 : 48;
        const cols = Math.max(1, Math.floor(sheet.naturalWidth / tileW));
        const col = tileIndex % cols;
        const row = Math.floor(tileIndex / cols);
        ctx.drawImage(sheet, col * tileW, row * tileW, tileW, tileW, dx, dy, dw, dh);
        return;
      } else if (tileIndex >= 256 && tileIndex < 512) {
        // Tile C (Estruturas Superiores)
        const sheet = rmmvSheets.C;
        if (!sheet || !sheet.complete) return;
        const index = tileIndex - 256;
        const col = index % 16;
        const row = Math.floor(index / 16);
        ctx.drawImage(sheet, col * 48, row * 48, 48, 48, dx, dy, dw, dh);
        return;
      }
    }

    if (!tilesetImage || !tilesetImage.complete) return;
    const tileW = 32;
    const cols = Math.max(1, Math.floor((tilesetImage.naturalWidth || tilesetImage.width || 256) / tileW));
    const col = tileIndex % cols;
    const row = Math.floor(tileIndex / cols);
    ctx.drawImage(tilesetImage, col * tileW, row * tileW, tileW, tileW, dx, dy, dw, dh);
  }

  function renderMapGrid() {
    const canvas = document.getElementById("map-grid-canvas");
    if (!canvas || !currentMap) return;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (!showGrid) return;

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

    // 4. Se houver entidade selecionada, desenha moldura dourada brilhante com cantos destacados
    if (selectedMapEntity && selectedMapEntity.data) {
      const sx = selectedMapEntity.data.x * 32;
      const sy = selectedMapEntity.data.y * 32;
      const sw = (selectedMapEntity.data.width || 1) * 32;
      const sh = (selectedMapEntity.data.height || 1) * 32;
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

  async function saveMapDraft() {
    if (!currentMap) return;
    try {
      const res = await fetch(`/api/admin/maps/${currentMap.id}/draft`, {
        method: "PUT",
        headers: getHeaders(),
        body: JSON.stringify({ draft_data: currentMap.data })
      });
      const data = await res.json();
      if (data.ok) {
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
      const res = await fetch(`/api/admin/maps/${currentMap.id}/publish`, {
        method: "POST",
        headers: getHeaders()
      });
      const data = await res.json();
      if (data.ok) {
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
    }
    selectedMapEntity = null;
    renderMapEventsOverlay();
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
      const itemIcon = foundItem?.icon_url || "/assets/icons/it_sword.png";
      const price = shopItem.price_gold || shopItem.price || 50;

      const row = document.createElement("div");
      row.style.cssText = "display:flex; justify-content:space-between; align-items:center; background:#16120e; border:1px solid #3d2c1c; border-radius:4px; padding:6px 10px;";
      row.innerHTML = `
        <div style="display:flex; align-items:center; gap:8px;">
          <img src="${escapeHtml(itemIcon)}" style="width:24px; height:24px; object-fit:contain; image-rendering:pixelated;" onerror="this.src='/assets/icons/it_brain.png'">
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
    const name = clipboardMapEntity.data?.name || clipboardMapEntity.data?.monsterId || clipboardMapEntity.data?.npcId || "Entidade";
    showToast(`'${name}' copiado (Ctrl+C). Use Ctrl+V para colar.`, "success");
  }

  function cutSelectedMapEntity() {
    if (!selectedMapEntity) return;
    copySelectedMapEntity();
    deleteSelectedMapEntity();
  }

  function pasteClipboardMapEntity() {
    if (!currentMap || !clipboardMapEntity) return;
    const targetTile = (currentHoverTile.x >= 0 && currentHoverTile.x < currentMap.width && currentHoverTile.y >= 0 && currentHoverTile.y < currentMap.height)
      ? { x: currentHoverTile.x, y: currentHoverTile.y }
      : { x: Math.min(currentMap.width - 1, (clipboardMapEntity.data.x || 0) + 1), y: Math.min(currentMap.height - 1, (clipboardMapEntity.data.y || 0) + 1) };

    const newObj = JSON.parse(JSON.stringify(clipboardMapEntity.data));
    newObj.x = targetTile.x;
    newObj.y = targetTile.y;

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
      const res = await fetch("/api/admin/monsters", { headers: getHeaders() });
      monstersCache = await res.json();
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
      const res = await fetch("/api/admin/loot-tables", { headers: getHeaders() });
      const allLoot = await res.json();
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
        <input type="number" class="drop-chance-inp" value="${d.drop_chance_percent || 50}" min="1" max="100" style="width: 44px; font-size: 0.75rem; background: #221a12; color: #ecc94b; border: 1px solid #705335; border-radius: 4px; padding: 2px;">%
        <span style="font-size: 0.72rem; color: #a89f91;">Qtd:</span>
        <input type="number" class="drop-min-inp" value="${d.min_quantity || 1}" min="1" style="width: 36px; font-size: 0.75rem; background: #221a12; color: #ecc94b; border: 1px solid #705335; border-radius: 4px; padding: 2px;">
        <span>-</span>
        <input type="number" class="drop-max-inp" value="${d.max_quantity || 1}" min="1" style="width: 36px; font-size: 0.75rem; background: #221a12; color: #ecc94b; border: 1px solid #705335; border-radius: 4px; padding: 2px;">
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
    document.getElementById("m-type").value = m.type;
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
    const payload = {
      id: document.getElementById("m-id").value,
      code: document.getElementById("m-code").value,
      name: document.getElementById("m-name").value,
      level: parseInt(document.getElementById("m-level")?.value || "1", 10),
      type: document.getElementById("m-type").value,
      behavior: document.getElementById("m-behavior").value,
      scale: parseFloat(document.getElementById("m-scale").value),
      is_boss: (parseFloat(document.getElementById("m-scale").value) >= 1.5 || document.getElementById("m-behavior").value === "world_boss_phases") ? 1 : 0,
      max_hp: parseInt(document.getElementById("m-hp").value, 10),
      attack_power: parseInt(document.getElementById("m-attack").value, 10),
      defense: parseInt(document.getElementById("m-defense").value, 10),
      magic_attack: parseInt(document.getElementById("m-magic-attack")?.value || "15", 10),
      magic_defense: parseInt(document.getElementById("m-magic-defense")?.value || "8", 10),
      crit_resistance: parseFloat(document.getElementById("m-crit-resistance")?.value || "5"),
      debuff_resistance: parseFloat(document.getElementById("m-debuff-resistance")?.value || "5"),
      move_speed: parseInt(document.getElementById("m-speed").value, 10),
      aggro_radius: parseInt(document.getElementById("m-aggro").value, 10),
      attack_range: parseInt(document.getElementById("m-range").value, 10),
      attack_cooldown_ms: parseInt(document.getElementById("m-cooldown").value, 10),
      exp_reward: parseInt(document.getElementById("m-exp").value, 10),
      sprite_key: document.getElementById("m-sprite").value,
      icon_url: document.getElementById("m-icon").value,
      debuff_type: document.getElementById("m-debuff-type")?.value || "none",
      debuff_chance: parseInt(document.getElementById("m-debuff-chance")?.value || "0", 10),
      debuff_duration: parseInt(document.getElementById("m-debuff-duration")?.value || "3", 10),
      skills: JSON.stringify({
        skill1: {
          name: document.getElementById("m-skill1-name")?.value || "Investida Feroz",
          formula: document.getElementById("m-skill1-formula")?.value || "a.atk * 1.5 - b.def",
          cooldown_ms: parseInt(document.getElementById("m-skill1-cooldown")?.value || "3000", 10),
          range: parseInt(document.getElementById("m-skill1-range")?.value || "60", 10),
          vfx_anim: document.getElementById("m-skill1-vfx")?.value || "slash",
          status_effect: document.getElementById("m-skill1-status")?.value || "none"
        },
        skill2: {
          name: document.getElementById("m-skill2-name")?.value || "Ataque Pesado",
          formula: document.getElementById("m-skill2-formula")?.value || "a.atk * 2.2 - b.def * 0.5",
          cooldown_ms: parseInt(document.getElementById("m-skill2-cooldown")?.value || "8000", 10),
          range: parseInt(document.getElementById("m-skill2-range")?.value || "120", 10),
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
    const data = await res.json();
    if (data.ok) {
      // Salva drops do monstro (ignora slots com "none")
      for (const d of currentMonsterDrops) {
        if (!d.item_id || d.item_id === "none") continue;
        await fetch("/api/admin/loot-tables", {
          method: "POST",
          headers: getHeaders(),
          body: JSON.stringify({
            monster_id: payload.id,
            item_id: d.item_id,
            drop_chance_percent: d.drop_chance_percent,
            min_quantity: d.min_quantity,
            max_quantity: d.max_quantity
          })
        });
      }
      showToast("Monstro e tabela de drops salvos com sucesso!", "success");
      await loadMonsters();
    } else {
      showToast("Erro ao salvar monstro: " + data.error, "error");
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

  async function loadSkills() {
    try {
      const res = await fetch("/api/admin/skills", { headers: getHeaders() });
      skillsCache = await res.json();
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

  document.getElementById("skill-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const id = document.getElementById("sk-id").value;
    const payload = {
      name: document.getElementById("sk-name").value,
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

  function resolveItemIconSrc(it) {
    if (!it) return "/assets/icons/slot_mochila.png";
    let icon = it.icon_url || it.icon;
    if (!icon) return "/assets/icons/slot_mochila.png";
    if (icon.startsWith("/") || icon.startsWith("http")) return icon;
    if (icon.startsWith("assets/")) return "/" + icon;
    if (icon.endsWith(".png") || icon.endsWith(".jpg") || icon.endsWith(".webp")) {
      return `/assets/icons/${icon}`;
    }
    return `/assets/icons/${icon}.png`;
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
        <img src="${escapeHtml(iconSrc)}" style="width: 24px; height: 24px; object-fit: contain; image-rendering: pixelated; border-radius: 3px; background: rgba(0,0,0,0.5); border: 1px solid #4a3822; flex-shrink: 0;" onerror="this.src='/assets/icons/slot_mochila.png'">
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
      const res = await fetch("/api/admin/items", { headers: getHeaders() });
      itemsCache = await res.json();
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
      itIconPreview.src = itIconInput.value || "/assets/icons/slot_mochila.png";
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
    document.getElementById("it-type").value = it.type || "equipment";
    document.getElementById("it-value").value = it.value;

    const iconSrc = resolveItemIconSrc(it);
    document.getElementById("it-icon").value = iconSrc;
    const prev = document.getElementById("it-icon-preview");
    if (prev) prev.src = iconSrc;

    document.getElementById("it-desc").value = it.description || "";

    const equipSlotEl = document.getElementById("it-equip-slot");
    let slot = it.equip_slot || "none";
    if (slot === "arma_primaria") slot = "weapon_main";
    else if (slot === "arma_secundaria") slot = "weapon_off";
    else if (slot === "arma_alcance") slot = "weapon_ranged";
    else if (slot === "vestimenta") slot = "armor";
    else if (slot.startsWith("acessorio_") || slot === "luvas" || slot === "botas") slot = "accessory";
    if (equipSlotEl) equipSlotEl.value = slot;

    const allowedHeroesEl = document.getElementById("it-allowed-heroes");
    if (allowedHeroesEl) allowedHeroesEl.value = it.allowed_heroes || "all";

    const rarityEl = document.getElementById("it-rarity");
    let r = (it.rarity || "comum").toLowerCase();
    if (r === "2") r = "incomum";
    if (rarityEl) rarityEl.value = r;

    let sb = {};
    try {
      sb = typeof it.stat_bonus === "string" ? JSON.parse(it.stat_bonus || "{}") : (it.stat_bonus || {});
    } catch (_) {}

    const reqLvl = document.getElementById("it-req-level");
    if (reqLvl) reqLvl.value = it.req_level || 1;
    const aucMin = document.getElementById("it-auction-min");
    if (aucMin) aucMin.value = it.auction_min || 10;
    const aucMax = document.getElementById("it-auction-max");
    if (aucMax) aucMax.value = it.auction_max || 50000;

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
    document.getElementById("it-rarity").value = "comum";
    document.getElementById("it-value").value = 100;
    document.getElementById("it-req-level").value = 1;
    document.getElementById("it-auction-min").value = 10;
    document.getElementById("it-auction-max").value = 50000;
    document.getElementById("it-bonus-atk").value = 0;
    document.getElementById("it-bonus-magic-atk").value = 0;
    document.getElementById("it-bonus-def").value = 0;
    document.getElementById("it-bonus-magic-def").value = 0;
    document.getElementById("it-bonus-hp").value = 0;
    document.getElementById("it-bonus-energy").value = 0;
    document.getElementById("it-res-debuff").value = 0;
    document.getElementById("it-res-crit").value = 0;
    document.getElementById("it-passive").value = "none";
    document.getElementById("it-icon").value = "/assets/icons/it_potion_red.png";
    const prev = document.getElementById("it-icon-preview");
    if (prev) prev.src = "/assets/icons/it_potion_red.png";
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
      type: document.getElementById("it-type").value,
      equip_slot: document.getElementById("it-equip-slot")?.value || "none",
      allowed_heroes: document.getElementById("it-allowed-heroes")?.value || "all",
      rarity: document.getElementById("it-rarity")?.value || "comum",
      value: parseInt(document.getElementById("it-value").value, 10),
      req_level: parseInt(document.getElementById("it-req-level")?.value || "1", 10),
      auction_min: parseInt(document.getElementById("it-auction-min")?.value || "10", 10),
      auction_max: parseInt(document.getElementById("it-auction-max")?.value || "50000", 10),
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
      const res = await fetch("/api/admin/heroes", { headers: getHeaders() });
      classesCache = await res.json();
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
    container.innerHTML = "<span style='font-size:0.75rem; color:#a0aec0;'>Carregando árvore de habilidades...</span>";

    try {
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
      
      let animOptions = `<option value="">-- VFX Padrão --</option>`;
      if (Array.isArray(ctx.state.animationsCache)) {
        ctx.state.animationsCache.forEach(a => {
          const isSel = (sk.animation_id === a.id || sk.animation_id === a.name || sk.animation_id === `anim_${a.name}`) ? "selected" : "";
          animOptions += `<option value="${escapeHtml(a.id)}" ${isSel}>🎬 ${escapeHtml(a.name)}</option>`;
        });
      }

      row.innerHTML = `
        <span style="font-weight:bold; font-size:0.76rem; color:${slotNum <= 8 ? '#ecc94b' : '#a0aec0'}; width:50px;">Slot ${slotNum}:</span>
        <div style="position:relative; width:26px; height:26px; cursor:pointer;" class="btn-change-sk-icon" title="Clique para escolher ícone da habilidade">
          <img src="${escapeHtml(sk.icon_url || '/assets/icons/sk_sword.png')}" class="hero-sk-icon-img" style="width:24px; height:24px; border:1px solid #705335; border-radius:3px; image-rendering:pixelated;" alt="Icon">
          <span style="position:absolute; bottom:-2px; right:-2px; font-size:8px; background:rgba(0,0,0,0.8); border-radius:2px; line-height:1;">✏️</span>
        </div>
        <input type="text" class="hero-sk-name" value="${escapeHtml(sk.name || '')}" placeholder="${isVacant ? 'Espaço Vago (Clique para nomear)' : 'Nome da Habilidade'}" style="flex:2; min-width:130px; font-size:0.75rem; background:#120e0a; color:#fff; border:1px solid #5a4228; padding:3px 6px; border-radius:3px;">
        <span style="font-size:0.70rem; color:#ecc94b; font-weight:bold;">VFX:</span>
        <select class="hero-sk-anim" style="max-width:135px; font-size:0.72rem; background:#120e0a; color:#ecc94b; border:1px solid #705335; padding:2px 4px; border-radius:3px;" title="Animação VFX executada por esta habilidade">
          ${animOptions}
        </select>
        <span style="font-size:0.70rem; color:#ecc94b; font-weight:bold;">Nv Lock:</span>
        <input type="number" class="hero-sk-level" value="${sk.required_level || 1}" min="1" max="99" style="width:40px; font-size:0.75rem; background:#120e0a; color:#ecc94b; font-weight:bold; border:1px solid #ecc94b; padding:3px; border-radius:3px; text-align:center;" title="Nível mínimo do jogador para desbloquear esta skill">
        <span style="font-size:0.70rem; color:#a0aec0;">Vigor:</span>
        <input type="number" class="hero-sk-cost" value="${sk.energy_cost || 0}" min="0" max="200" style="width:38px; font-size:0.75rem; background:#120e0a; color:#fff; border:1px solid #5a4228; padding:3px; border-radius:3px; text-align:center;">
        <span style="font-size:0.70rem; color:#a0aec0;">CD:</span>
        <input type="number" class="hero-sk-cd" value="${sk.cooldown_ms || 1000}" step="1" min="200" max="60000" style="width:48px; font-size:0.75rem; background:#120e0a; color:#fff; border:1px solid #5a4228; padding:3px; border-radius:3px; text-align:center;">ms
        <button type="button" class="btn-micro btn-test-skill" style="background:#2b6cb0; color:#fff; border:1px solid #4299e1; padding:3px 8px; border-radius:3px; cursor:pointer; font-size:0.72rem; font-weight:bold; display:flex; align-items:center; gap:4px;" title="Pré-visualizar animação desta habilidade em tempo real">
          <span>🎬</span> Testar
        </button>
      `;

      row.querySelector(".btn-change-sk-icon").onclick = () => {
        openIconPickerModal(null, null, (path) => {
          sk.icon_url = path;
          row.querySelector(".hero-sk-icon-img").src = path;
        });
      };
      row.querySelector(".hero-sk-name").onchange = (e) => sk.name = e.target.value;
      row.querySelector(".hero-sk-anim").onchange = (e) => sk.animation_id = e.target.value;
      row.querySelector(".hero-sk-level").onchange = (e) => sk.required_level = parseInt(e.target.value, 10);
      row.querySelector(".hero-sk-cost").onchange = (e) => sk.energy_cost = parseInt(e.target.value, 10);
      row.querySelector(".hero-sk-cd").onchange = (e) => sk.cooldown_ms = parseInt(e.target.value, 10);
      row.querySelector(".btn-test-skill").onclick = () => openSkillPreviewModal(sk);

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
  // MODAL: PRÉ-VISUALIZAÇÃO DE ANIMAÇÃO DA HABILIDADE (MMO CLEAN)
  // =========================================================================
  function openSkillPreviewModal(sk) {
    const modal = document.getElementById("modal-skill-preview");
    if (!modal) return;
    
    document.getElementById("preview-skill-name").textContent = `${sk.name || 'Habilidade'} (Slot ${sk.slot})`;
    document.getElementById("preview-skill-details").innerHTML = `
      <b>Custo:</b> ${sk.energy_cost || 0} Vigor • <b>Recarga:</b> ${((sk.cooldown_ms || 1000) / 1000).toFixed(1)}s • <b>Nível Lock:</b> Nv ${sk.required_level || 1}<br>
      <span style="color:#a0aec0; font-size:0.72rem;">Animação MMO Clean: compacta, rápida e sem poluição visual.</span>
    `;

    modal.classList.remove("hidden");
    runSkillPreviewCanvas();
  }

  function closeSkillPreviewModal() {
    const modal = document.getElementById("modal-skill-preview");
    if (modal) modal.classList.add("hidden");
    if (previewAnimId) {
      cancelAnimationFrame(previewAnimId);
      previewAnimId = null;
    }
  }

  document.getElementById("btn-close-skill-preview")?.addEventListener("click", closeSkillPreviewModal);
  document.getElementById("btn-dismiss-preview")?.addEventListener("click", closeSkillPreviewModal);
  document.getElementById("btn-replay-preview")?.addEventListener("click", runSkillPreviewCanvas);

  function runSkillPreviewCanvas() {
    const canvas = document.getElementById("skill-preview-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    if (previewAnimId) cancelAnimationFrame(previewAnimId);

    const startTime = performance.now();
    const duration = 1200; // 1.2 segundos ciclo de animação
    const spriteKey = (document.getElementById("cl-sprite")?.value || "geralt").toLowerCase();

    const heroImg = new Image();
    heroImg.src = `/sprites_padronizados/${spriteKey}.png`;
    const monsterImg = new Image();
    monsterImg.src = "/sprites_padronizados/m_rat_charset.png";

    function frame(now) {
      const elapsed = now - startTime;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.imageSmoothingEnabled = false;

      // 1. Piso da Arena estilo Witcher
      ctx.fillStyle = "#0d0a07";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Grid sutil
      ctx.strokeStyle = "#1e1710";
      ctx.lineWidth = 1;
      for (let x = 0; x < canvas.width; x += 20) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
        ctx.stroke();
      }
      for (let y = 0; y < canvas.height; y += 20) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
      }

      // Sombras
      const cx = canvas.width / 2 - 40;
      const cy = canvas.height / 2 + 15;
      const tx = canvas.width / 2 + 45;
      const ty = cy;

      ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
      ctx.beginPath();
      ctx.ellipse(cx, cy + 18, 16, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.ellipse(tx, ty + 18, 20, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      // 2. Animação de Golpe do Herói (lunge 12px fluido e retorno)
      let lungeX = 0;
      if (elapsed >= 180 && elapsed <= 480) {
        const p = (elapsed - 180) / 300;
        lungeX = Math.sin(p * Math.PI) * 12;
      }
      const hx = cx + lungeX;

      // Renderiza Sprite Real do Herói (4x4, 32x48 por frame, virado para a direita: Linha 2)
      if (heroImg.complete && heroImg.naturalWidth > 0) {
        const heroCols = heroImg.naturalWidth === 96 ? 3 : 4;
        const heroRows = 4;
        const heroFw = heroImg.naturalWidth / heroCols;
        const heroFh = heroImg.naturalHeight / heroRows;
        const heroCol = Math.floor((elapsed / 160) % heroCols);
        ctx.drawImage(heroImg, heroCol * heroFw, 2 * heroFh, heroFw, heroFh, hx - heroFw / 2, cy - heroFh + 24, heroFw, heroFh);
      } else {
        ctx.fillStyle = "#2b6cb0";
        ctx.fillRect(hx - 8, cy - 20, 16, 26);
        ctx.fillStyle = "#ecc94b";
        ctx.beginPath();
        ctx.arc(hx, cy - 24, 7, 0, Math.PI * 2);
        ctx.fill();
      }

      // 3. Renderiza Sprite Real do Monstro (Rato: 4x4, 71x58 por frame, virado para a esquerda: Linha 1)
      const isHit = (elapsed >= 280 && elapsed <= 550);
      const shakeX = isHit ? Math.sin((elapsed - 280) * 0.14) * 4 : 0;
      const mx = tx + shakeX;

      if (monsterImg.complete && monsterImg.naturalWidth > 0) {
        const mCols = 4;
        const mRows = 4;
        const mFw = monsterImg.naturalWidth / mCols;
        const mFh = monsterImg.naturalHeight / mRows;
        const mCol = Math.floor((elapsed / 180) % mCols);
        ctx.save();
        if (isHit) {
          ctx.filter = "brightness(1.6) sepia(1) hue-rotate(-50deg)";
        }
        ctx.drawImage(monsterImg, mCol * mFw, 1 * mFh, mFw, mFh, mx - 26, ty - 22, 52, 44);
        ctx.restore();
      } else {
        ctx.fillStyle = isHit ? "#e53e3e" : "#705335";
        ctx.fillRect(mx - 10, ty - 16, 20, 24);
      }

      // Barra de Vida e Nome do Monstro (Rato do Banco de Dados)
      ctx.fillStyle = "#111";
      ctx.fillRect(tx - 24, ty - 34, 48, 5);
      const hpWidth = isHit ? 30 : 46;
      ctx.fillStyle = "#e53e3e";
      ctx.fillRect(tx - 23, ty - 33, hpWidth, 3);
      ctx.fillStyle = "#cbd5e0";
      ctx.font = "bold 9px 'Cinzel', serif";
      ctx.fillText("Rato (Lv. 25)", tx - 24, ty - 38);

      // 4. Efeito Visual de Corte Limpo (VFX)
      if (elapsed >= 280 && elapsed <= 620) {
        const vfxP = (elapsed - 280) / 340;
        ctx.save();
        ctx.strokeStyle = "rgba(255, 255, 255, " + (1 - vfxP) + ")";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(tx - 6, ty - 4, 18, -Math.PI * 0.4, Math.PI * 0.4);
        ctx.stroke();

        ctx.strokeStyle = "rgba(99, 179, 237, " + (0.8 * (1 - vfxP)) + ")";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(tx - 6, ty - 4, 20, -Math.PI * 0.4, Math.PI * 0.4);
        ctx.stroke();

        // Faíscas compactas
        for (let i = 0; i < 4; i++) {
          const spAngle = (i / 4) * Math.PI * 2 + vfxP;
          const spDist = vfxP * 16;
          ctx.fillStyle = i % 2 === 0 ? "#ecc94b" : "#63b3ed";
          ctx.fillRect(tx + Math.cos(spAngle) * spDist, ty - 4 + Math.sin(spAngle) * spDist, 2, 2);
        }
        ctx.restore();
      }

      // 5. Texto Flutuante de Dano ao Atingir
      if (elapsed >= 300) {
        const floatP = Math.min(1, (elapsed - 300) / 450);
        ctx.fillStyle = "#ecc94b";
        ctx.font = "bold 12px 'Cinzel', serif";
        ctx.fillText("CRÍTICO! -165", tx - 24, ty - 44 - (floatP * 16));
      }

      if (elapsed < duration) {
        previewAnimId = requestAnimationFrame(frame);
      } else {
        previewAnimId = null;
      }
    }

    previewAnimId = requestAnimationFrame(frame);
  }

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
      const isMon = s.key.startsWith("m_") || s.key.includes("monster") || s.key.includes("evil") || s.key.includes("beast");
      const isHero = s.key.startsWith("hero_") || s.key.includes("actor") || ["geralt", "ciri", "yen", "triss", "dandelion", "zoltan", "vesemir"].includes(s.key);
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

  // Executa o setup da engine completa
  init();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initAdminApp);
} else {
  initAdminApp();
}
