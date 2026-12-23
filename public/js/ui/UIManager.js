import { escapeHtml, renderChatMessageHtml, renderPartyMemberRowHtml } from "./safeRender.js";
import { getHeroBothStances, getHeroStanceConfig } from "../data/HeroStances.js";

const EYE_OPEN_SVG = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#c8a258" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>`;
const EYE_CLOSED_SVG = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#c8a258" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-10-8-10-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 10 8 10 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>`;

const HERO_PASSIVE_SUMMARIES = {
  cerys: "Bloqueia golpes pesados com o escudo e devolve contra-ataques precisos.",
  ciri: "Teleporta-se pelo campo com alta mobilidade e golpes críticos letais.",
  dandelion: "Inspira aliados com baladas que ampliam atributos e desorientam inimigos.",
  dettlaff: "Dilacera alvos acumulando sangramento intenso e recupera vida em combate.",
  dijkstra: "Marca alvos vulneráveis e arma emboscadas que ampliam o dano da equipe.",
  eskel: "Sustenta a linha de frente com Égide do Lobo e contra-ataques defensivos.",
  filippa: "Domina o campo com prismas arcanos, silêncio e neutralização mágica.",
  fringilla: "Alterna ilusões sombrias, esquivas mágicas e rajadas de fogo nilfgaardianas.",
  geralt: "Mestre versátil de espadas e Sinais, alternando sangramento, impacto e escudo Quen.",
  hjalmar: "Entra em fúria crescente de Skellige, amplificando o poder conforme a luta avança.",
  iorveth: "Ataca à distância com altíssima precisão, esquiva ágil e evolução acelerada.",
  keira: "Combina relâmpagos de controle em grupo com barreiras protetoras e névoa.",
  lambert: "Especialista tático em besta, bombas explosivas e armadilhas de alcance.",
  letho: "Brutalidade da Escola da Víbora com golpes pesados, derrubada e veneno contínuo.",
  morkvarg: "Predador amaldiçoado com regeneração contínua e garras de sangramento profundo.",
  olgierd: "Duelista preciso que recompensa aparos perfeitos e cortes flamejantes com críticos.",
  priscilla: "Sustenta aliados em lutas longas com melodias curativas e controle suave.",
  regis: "Combina alquimia corrosiva com drenagem vital em média distância.",
  saskia: "Vanguarda dracônica de resistência extrema e habilidades de alto impacto.",
  shani: "Médica de campo focada em cura direta, purificação de efeitos e proteção.",
  syanna: "Ataca das sombras aplicando venenos letais e sangramento antes de recuar.",
  triss: "Incendeia grupos inteiros com meteoros, bolas de fogo e queimaduras contínuas.",
  vivienne: "Encantadora elemental dos ventos com altíssimo poder mágico, energia e esquiva.",
  vlodimir: "Duelista espectral de estocadas ágeis e esquiva elevada contra golpes físicos.",
  yennefer: "Conjura relâmpagos, corvos e magia arcana explosiva à distância.",
  zoltan: "Muralha anã de machado pesado, provocação em área e proteção aos aliados."
};

const HERO_STANCE_SUMMARIES = {
  cerys: {
    a: "Ergue parede de escudos para proteger aliados e contra-ataca com atordoamento.",
    b: "Marca alvo prioritário para acelerar o grupo e reduzir recargas."
  },
  ciri: {
    a: "Salta para o flanco com corte extra e esquiva elevada.",
    b: "Detona onda dimensional em área e acelera magias ao abater."
  },
  dandelion: {
    a: "Cega inimigos enfraquecidos, recupera vigor e contra-ataca ao esquivar.",
    b: "Emite ondas musicais que curam aliados, purificam e geram escudo."
  },
  dettlaff: {
    a: "Fica inatingível ao esquivar, drenando sangue e vigor próximos.",
    b: "Aplica hemorragia letal com ataques duplos e alto roubo vital."
  },
  dijkstra: {
    a: "Marca pontos fracos para o grupo e gera escudo tático.",
    b: "Cria aura anti-magia protetora que silencia conjuradores inimigos."
  },
  eskel: {
    a: "Imbui a espada com Sinais elementais e acelera outras conjurações.",
    b: "Acumula postura defensiva para provocar inimigos e erguer escudo."
  },
  filippa: {
    a: "Aumenta mobilidade e assume forma de coruja para escapar ilesa.",
    b: "Invoca coruja arcana que dispara projéteis cegantes em cada magia."
  },
  fringilla: {
    a: "Cria clone ilusório que absorve golpes, cega e concede invisibilidade.",
    b: "Dispara projéteis teleguiados que perfuram defesas mágicas."
  },
  geralt: {
    a: "Ataques em arco aplicam óleo letal e restauram vida ao abater.",
    b: "Marca o duelo com crítico crescente e apara golpes automáticos."
  },
  hjalmar: {
    a: "Amplifica o poder contra chefões e gera escudo em golpes pesados.",
    b: "Fica mais veloz e letal conforme a vida cai em frenesi."
  },
  iorveth: {
    a: "Disparos rápidos à distância com precisão crítica crescente.",
    b: "Aumenta velocidade de ataque, esquiva ágil e dano em marcados."
  },
  keira: {
    a: "Curas e escudos ricocheteiam para o aliado mais ferido.",
    b: "Conjura relâmpagos em cadeia que atordoam após sequência mágica."
  },
  lambert: {
    a: "Golpes pelas costas causam sangramento profundo e invisibilidade tática.",
    b: "Amplia o alcance e enraíza inimigos presos em armadilhas."
  },
  letho: {
    a: "Alternar espada e Sinais detona venenos acumulados em área.",
    b: "Foco em alvo único com veneno paralisante e execução brutal."
  },
  morkvarg: {
    a: "Converte golpes e uivos em cura contínua para si e aliados.",
    b: "Dilacera inimigos com sangramento que cura e reinicia avanços."
  },
  olgierd: {
    a: "Dispara cortes dimensionais que ignoram armadura e sangram.",
    b: "Resiste a golpes letais, apara ataques frontais e regenera rápido."
  },
  priscilla: {
    a: "Cria aura musical que regenera aliados e reduz recargas defensivas.",
    b: "Notas dissonantes causam dano em área, lentidão e silêncio."
  },
  regis: {
    a: "Cura aliados, purifica maldições e enfraquece o ataque inimigo.",
    b: "Garras drenam sangue para curar Régis e prolongam sangramentos."
  },
  saskia: {
    a: "Reforça defesa física e resistência elemental na linha de frente.",
    b: "Desperta forma dracônica com aura dourada e sopro ampliado."
  },
  shani: {
    a: "Dobra a potência de cura em aliados feridos com escudo.",
    b: "Aplica veneno necrótico e hemorragia que detonam dano extra."
  },
  syanna: {
    a: "Combina golpes e habilidades aplicando veneno e sangramento juntos.",
    b: "Entra em furtividade tática ao recuar com alta esquiva."
  },
  triss: {
    a: "Inimigos incendiados explodem em área espalhando chamas.",
    b: "Magias de fogo curam aliados, purificam e erguem escudo de brasas."
  },
  vivienne: {
    a: "Conjuração fluida dos ventos com alta energia e marcas de Oriol.",
    b: "Manifesta o Oriol com aura dourada, agilidade e marcas dobradas."
  },
  vlodimir: {
    a: "Esquiva espectral elevada com imunidade a controles de movimento.",
    b: "Libera energia poltergeist em área causando pânico nos inimigos."
  },
  yennefer: {
    a: "Drena energia, remove bônus inimigos e prolonga silêncio arcano.",
    b: "Entra em frenesi sem custo mágico disparando ecos arcanos."
  },
  zoltan: {
    a: "Rasga a armadura inimiga e acelera golpes em alvos sangrando.",
    b: "Imune a empurrões, ergue escudo de pedra e reflete golpes."
  }
};

export class UIManager {
  constructor(socket) {
    this.socket = socket;
    this.selectedHeroId = null;
    this.userId = null;
    this.username = null;
    this.currentHero = null;
    this.localPlayerState = null;
    this.currentSkills = [];
    this.inventory = [];
    this.currentChatTab = "general";
    this.selectedMailId = null;
    this.contextPlayer = null;
    this._errorBoxDedup = new Map();
    this._paperdollImgCache = new Map();
    this._lastBoostersHtml = "";
    this._cachedReadyMaps = null;
    this._cachedReadyMapsAt = 0;
    this._interactionLocks = new Map();
    this._openModals = new Set();

    if (typeof window !== "undefined") {
      if (!window.__uiLock) {
        window.__uiLock = {
          cooldowns: new Map(),
          inFlight: new Set(),
          openModals: new Set()
        };
      }
      window.canTriggerInteraction = (key, cooldownMs = 550) => this.canTriggerInteraction(key, cooldownMs);
      window.setInteractionInFlight = (key, active) => this.setInteractionInFlight(key, active);
    }

    if (typeof window !== "undefined" && !window.__witcherGlobalErrorBound) {
      window.__witcherGlobalErrorBound = true;
      window.addEventListener("error", (ev) => {
        if (ev?.target && ev.target !== window && ev.target.tagName) return;
        const msg = ev?.message || "Erro inesperado de execução no cliente.";
        this.showErrorBox("Erro no Cliente", msg, ev?.filename ? `${ev.filename}:${ev.lineno || 0}` : "");
      });
      window.addEventListener("unhandledrejection", (ev) => {
        const reason = ev?.reason;
        const msg = reason?.message || (typeof reason === "string" ? reason : "Falha assíncrona não tratada.");
        this.showErrorBox("Erro de Rede / Promessa", msg);
      });
    }

    this.initCustomModalSystem();
    this.initAuthScreen();
    this.initChat();
    this.initQuestTracker();
    this.initQuestSocketEvents();
    this.initModals();
    this.initDrakkarLobby();
    this.initRegionalMaps();
    this.initMobileControls();
    this.setupSwordToggle();
    this.setupHotbarCollapse();
    this.setupZoomAndHeaderControls();
    // P2.7: Delegação global de fallback de imagens e submit sem atributos inline (zero avisos CSP)
    if (typeof window !== "undefined" && !window.__witcherFallbackListenerBound) {
      window.__witcherFallbackListenerBound = true;
      document.addEventListener("error", (e) => {
        const img = e.target;
        if (img && img.tagName === "IMG" && img.dataset?.fallback && !img.dataset.fallbackApplied) {
          img.dataset.fallbackApplied = "1";
          img.src = img.dataset.fallback;
        }
      }, true);
      ["auth-form", "forgot-pwd-form", "confirm-email-form"].forEach((fid) => {
        document.getElementById(fid)?.addEventListener("submit", (ev) => ev.preventDefault());
      });
    }
    this.setupListeners();
  }

  initCustomModalSystem() {
    // 1. Container de Toasts Temático The Witcher
    let toastContainer = document.getElementById("tw3-toast-container");
    if (!toastContainer) {
      toastContainer = document.createElement("div");
      toastContainer.id = "tw3-toast-container";
      toastContainer.style.cssText = "position: fixed; top: 24px; right: 24px; z-index: 1000000; display: flex; flex-direction: column; gap: 10px; pointer-events: none; max-width: 380px; width: calc(100% - 48px);";
      document.body.appendChild(toastContainer);
    }

    const showGameToast = (msg, type = "info", duration = 3500) => {
      if (!toastContainer) return;
      const toast = document.createElement("div");
      const icon = type === "success" ? "⚔️" : type === "warning" ? "⚠️" : type === "error" ? "💀" : '<img src="/assets/icons/witchericon.png" alt="" style="width:16px;height:16px;border-radius:3px;vertical-align:middle;object-fit:cover;display:block;">';
      const borderColor = type === "success" ? "#48bb78" : type === "warning" ? "#ecc94b" : type === "error" ? "#f56565" : "#d4af37";
      toast.style.cssText = `background: rgba(18, 14, 11, 0.94); border: 1px solid ${borderColor}; box-shadow: 0 4px 15px rgba(0,0,0,0.7), 0 0 10px ${borderColor}44; border-radius: 6px; padding: 12px 16px; color: #ede3d2; font-family: 'Cinzel', Georgia, serif; font-size: 13px; display: flex; align-items: flex-start; gap: 10px; opacity: 0; transform: translateY(-10px); transition: all 0.28s ease; pointer-events: auto; backdrop-filter: blur(5px);`;
      toast.innerHTML = `<span style="font-size: 16px; line-height: 1;">${icon}</span><div style="flex: 1; line-height: 1.4; word-break: break-word;">${escapeHtml(msg).replace(/\n/g, "<br>")}</div>`;
      toastContainer.appendChild(toast);
      requestAnimationFrame(() => {
        toast.style.opacity = "1";
        toast.style.transform = "translateY(0)";
      });
      setTimeout(() => {
        toast.style.opacity = "0";
        toast.style.transform = "translateY(-10px)";
        setTimeout(() => toast.remove(), 300);
      }, duration);
    };
    this.showGameToast = showGameToast;
    window.showGameToast = showGameToast;

    // 2. Modal Customizado The Witcher (Alert, Confirm, Prompt)
    let modalEl = document.getElementById("witcher-custom-modal");
    if (!modalEl) {
      modalEl = document.createElement("div");
      modalEl.id = "witcher-custom-modal";
      modalEl.className = "witcher-modal-backdrop hidden";
      modalEl.style.cssText = "position: fixed; inset: 0; z-index: 999999; background: rgba(0,0,0,0.82); backdrop-filter: blur(5px); display: none; align-items: center; justify-content: center;";
      modalEl.innerHTML = `
        <div class="witcher-modal-box" style="background: linear-gradient(135deg, #1c1511 0%, #0d0a08 100%); border: 2px solid #b8860b; box-shadow: 0 0 25px rgba(184, 134, 11, 0.45), inset 0 0 15px rgba(0,0,0,0.8); border-radius: 8px; width: 92%; max-width: 480px; padding: 22px; color: #e2d9cc; font-family: 'Cinzel', serif; position: relative;">
          <div id="witcher-modal-header" style="display: flex; align-items: center; gap: 8px; border-bottom: 1px solid rgba(184, 134, 11, 0.3); padding-bottom: 10px; margin-bottom: 14px;">
            <span style="font-size: 20px;">⚔️</span>
            <h3 id="witcher-modal-title" style="margin: 0; font-size: 16px; color: #f1c40f; letter-spacing: 1px; font-weight: bold;">The Witcher MMO</h3>
          </div>
          <div id="witcher-modal-body" style="font-size: 13px; line-height: 1.5; color: #cfc2b0; margin-bottom: 16px; white-space: pre-wrap; font-family: 'MedievalSharp', Georgia, serif;"></div>
          <div id="witcher-modal-input-container" style="margin-bottom: 16px; display: none;">
            <input type="text" id="witcher-modal-input" style="width: 100%; box-sizing: border-box; background: rgba(0,0,0,0.6); border: 1px solid #b8860b; color: #fff; padding: 9px 12px; border-radius: 4px; font-family: inherit; font-size: 14px; outline: none;" />
          </div>
          <div id="witcher-modal-footer" style="display: flex; justify-content: flex-end; gap: 10px;">
            <button id="witcher-modal-btn-cancel" style="background: rgba(40, 20, 20, 0.85); border: 1px solid #772222; color: #e57373; padding: 8px 18px; border-radius: 4px; cursor: pointer; font-family: 'Cinzel', serif; font-size: 12px; font-weight: bold;">Cancelar</button>
            <button id="witcher-modal-btn-confirm" style="background: linear-gradient(180deg, #d4af37, #8b6508); border: 1px solid #f1c40f; color: #110e08; font-weight: bold; padding: 8px 22px; border-radius: 4px; cursor: pointer; font-family: 'Cinzel', serif; font-size: 12px; box-shadow: 0 0 10px rgba(212,175,55,0.4);">Confirmar</button>
          </div>
        </div>
      `;
      document.body.appendChild(modalEl);
    }

    const showModalDialog = ({ title = "The Witcher MMO", message = "", isConfirm = false, isPrompt = false, defaultValue = "" }) => {
      return new Promise((resolve) => {
        const titleEl = document.getElementById("witcher-modal-title");
        const bodyEl = document.getElementById("witcher-modal-body");
        const inputContainer = document.getElementById("witcher-modal-input-container");
        const inputEl = document.getElementById("witcher-modal-input");
        const btnCancel = document.getElementById("witcher-modal-btn-cancel");
        const btnConfirm = document.getElementById("witcher-modal-btn-confirm");

        if (titleEl) titleEl.innerText = title;
        if (bodyEl) bodyEl.innerText = message;

        if (isPrompt) {
          inputContainer.style.display = "block";
          inputEl.value = defaultValue || "";
          setTimeout(() => inputEl.focus(), 60);
        } else {
          inputContainer.style.display = "none";
        }

        if (isConfirm || isPrompt) {
          btnCancel.style.display = "block";
        } else {
          btnCancel.style.display = "none";
        }

        modalEl.style.display = "flex";
        modalEl.classList.remove("hidden");

        const cleanup = () => {
          modalEl.style.display = "none";
          modalEl.classList.add("hidden");
          btnConfirm.onclick = null;
          btnCancel.onclick = null;
        };

        btnConfirm.onclick = () => {
          cleanup();
          if (isPrompt) resolve(inputEl.value);
          else if (isConfirm) resolve(true);
          else resolve();
        };

        btnCancel.onclick = () => {
          cleanup();
          if (isPrompt) resolve(null);
          else if (isConfirm) resolve(false);
          else resolve();
        };
      });
    };

    window.customAlert = (msg, title = "Aviso de Teméria") => {
      showGameToast(msg, "warning");
      return Promise.resolve();
    };

    window.customConfirm = (msg, title = "Confirmação de Caçada") => {
      return showModalDialog({ title, message: msg, isConfirm: true });
    };

    window.customPrompt = (msg, def = "", title = "Entrada Requerida") => {
      return showModalDialog({ title, message: msg, isPrompt: true, defaultValue: def });
    };

    // Sobrescrita dos métodos nativos para segurança contra popups
    window.alert = (msg) => showGameToast(String(msg), "warning");
    window.confirm = (msg) => {
      console.warn("[MMO UI] Intercepted native confirm:", msg);
      return false;
    };
    window.prompt = (msg, def) => {
      console.warn("[MMO UI] Intercepted native prompt:", msg);
      return def || null;
    };
  }

  setupListeners() {
    this.socket?.on("loading_status", (payload) => {
      const msg = payload?.message ? String(payload.message) : "";
      if (!msg) return;
      const el = document.querySelector("#witcher-loading-screen .loading-status-text, #witcher-loading-screen .loading-subtitle, #loading-status-text");
      if (el) el.textContent = msg;
    });
    window.addEventListener("local_player_update", (e) => {
      const prevLevel = this.localPlayerState?.level;
      this.localPlayerState = Object.assign(this.localPlayerState || {}, e.detail);
      this.updatePlayerHUD(this.localPlayerState);
      this.updateMinimap(this.localPlayerState);
      const charModal = document.getElementById("character-modal");
      if (charModal && !charModal.classList.contains("hidden")) {
        this.updateCharacterSheet(this.localPlayerState);
      }

      // Item 3: Reavalia slots da Hotbar ao subir de nível
      if (this.currentSkills && this.currentSkills.length > 0 && prevLevel !== undefined && Number(this.localPlayerState.level) !== Number(prevLevel)) {
        this.setupHotbar(this.currentSkills, this.selectedHeroId || this.localPlayerState.heroId);
      }
    });

    window.addEventListener("skills_updated", (e) => {
      if (e.detail?.skills) {
        this.currentSkills = e.detail.skills;
        this.setupHotbar(this.currentSkills, this.selectedHeroId || this.localPlayerState?.heroId);
      }
    });

    window.addEventListener("hero_swapped", (e) => {
      if (e.detail?.skills) {
        this.currentSkills = e.detail.skills;
      }
      if (this.currentSkills) {
        this.setupHotbar(this.currentSkills, e.detail?.heroId || this.selectedHeroId || this.localPlayerState?.heroId);
      }
    });

    window.addEventListener("player_level_up", (e) => {
      window.WitcherAudio?.playSfx("level_up", 300);
      if (this.localPlayerState && Number.isFinite(Number(e?.detail?.level))) {
        this.localPlayerState.level = Number(e.detail.level);
        this.updatePlayerHUD(this.localPlayerState);
        this.updateCharacterSheet(this.localPlayerState);
        if (!document.getElementById("modal-inventory")?.classList.contains("hidden")) {
          this.renderInventory?.();
        }
      }
      if (this.currentSkills) {
        this.setupHotbar(this.currentSkills, this.selectedHeroId || this.localPlayerState?.heroId);
      }
    });

    window.addEventListener("boss_hud_update", (e) => {
      this.updateBossBar(e.detail);
    });

    window.addEventListener("boss_hud_hide", () => {
      this.hideBossBar();
    });

    // Morte e Respawn com Contagem Regressiva de 5 segundos
    this._deathCountdownInterval = null;
    window.addEventListener("local_player_died", (e) => {
      const data = e.detail || {};
      const modal = document.getElementById("modal-death-screen");
      if (modal) modal.classList.remove("hidden");

      const killerEl = document.getElementById("death-killer-msg");
      if (killerEl) {
        killerEl.textContent = data.killer ? `Você caiu em combate contra ${data.killer}.` : (data.message || "Você caiu em combate nas terras selvagens.");
      }
      const expEl = document.getElementById("death-exp-lost");
      if (expEl) {
        expEl.textContent = `-${data.lostExp || 0} EXP (10%)`;
      }
      const timerEl = document.getElementById("death-countdown-timer");
      let count = data.respawnSeconds || 5;
      if (timerEl) timerEl.textContent = count;

      if (this._deathCountdownInterval) clearInterval(this._deathCountdownInterval);
      this._deathCountdownInterval = setInterval(() => {
        count--;
        if (timerEl) timerEl.textContent = Math.max(0, count);
        if (count <= 0) {
          clearInterval(this._deathCountdownInterval);
          this._deathCountdownInterval = null;
        }
      }, 1000);
    });

    window.addEventListener("local_player_respawned", (e) => {
      const modal = document.getElementById("modal-death-screen");
      if (modal) modal.classList.add("hidden");
      if (this._deathCountdownInterval) {
        clearInterval(this._deathCountdownInterval);
        this._deathCountdownInterval = null;
      }
      if (this.localPlayerState) {
        Object.assign(this.localPlayerState, e.detail);
        this.updatePlayerHUD(this.localPlayerState);
      }
    });

    // Ranking Visual de Boss (Dano + Loot)
    this.socket?.on("boss_ranking_result", (data) => {
      const modal = document.getElementById("modal-boss-ranking");
      const listEl = document.getElementById("boss-ranking-list");
      const titleEl = document.getElementById("boss-ranking-title");
      if (!modal || !listEl) return;

      if (titleEl) {
        titleEl.textContent = `⚔️ VITÓRIA CONTRA ${data.bossName ? data.bossName.toUpperCase() : 'CHEFE'} ⚔️`;
      }

      listEl.innerHTML = "";
      (data.ranking || []).forEach(r => {
        const card = document.createElement("div");
        card.className = `boss-rank-card ${r.position === 1 ? 'first-place' : ''}`;

        const badgeIcon = r.position === 1 ? '👑 1º' : r.position === 2 ? '🥈 2º' : r.position === 3 ? '🥉 3º' : `#${r.position}`;
        const sprite = r.sprite || "geralt";

        let lootHtml = "";
        if (r.loot && r.loot.length > 0) {
          lootHtml = r.loot.map(item => `
            <span class="boss-loot-chip" title="${escapeHtml(item.name || 'Drop')} (x${Number(item.quantity) || 1})">
              ${this.renderItemIconHtml(item.icon || item.icon_url || '🦴', item.name || 'Loot', 20)}
              <span>x${Number(item.quantity) || 1}</span>
            </span>
          `).join("");
        }

        card.innerHTML = `
          <div class="boss-rank-badge pos-${Number(r.position) || 1}">${badgeIcon}</div>
          <div class="boss-rank-avatar">
            <img src="/sprites_padronizados/${encodeURIComponent(sprite)}.png" alt="${escapeHtml(r.name)}">
          </div>
          <div class="boss-rank-info">
            <div class="boss-rank-name-row">
              <span class="boss-player-name">${escapeHtml(r.name)} <small style="color:#a0aec0;font-weight:normal;">(${escapeHtml(r.hero)})</small></span>
              <div style="display:flex;align-items:center;gap:6px;">
                ${r.isLastHit ? '<span class="boss-last-hit-tag">Último Golpe</span>' : ''}
                <span class="boss-dmg-stat">${(Number(r.damage) || 0).toLocaleString()} DMG (${Number(r.percent) || 0}%)</span>
              </div>
            </div>
            <div class="boss-rank-bar-bg">
              <div class="boss-rank-bar-fill" style="width: ${Number(r.percent) || 0}%;"></div>
            </div>
          </div>
          ${lootHtml ? `<div class="boss-rank-loot">${lootHtml}</div>` : ''}
        `;
        listEl.appendChild(card);
      });

      modal.classList.remove("hidden");
    });

    document.getElementById("btn-close-boss-ranking")?.addEventListener("click", () => {
      document.getElementById("modal-boss-ranking")?.classList.add("hidden");
    });

    this.socket.off("toast");
    this.socket.on("toast", (d) => {
      this.showGameToast(d?.text || d?.message || String(d || ""));
    });

    this.socket.off("error");
    this.socket.on("error", (err) => {
      const msg = typeof err === "string" ? err : (err?.message || "Erro de comunicação com o servidor.");
      this.showErrorBox("Erro de Conexão", msg);
    });
    this.socket.off("player_characters_error");
    this.socket.on("player_characters_error", (msg) => {
      this.showErrorBox("Troca de Herói", String(msg || "Falha ao carregar personagens."));
    });
    this.socket.off("force_relogin");
    this.socket.on("force_relogin", (data) => {
      const reason = data?.reason || "O servidor executou um reset de contas. Faça login novamente.";
      this.showGameToast(reason, "warning");
      setTimeout(() => {
        try { window.location.reload(); } catch {}
      }, 1200);
    });

    const applyStatsSync = (stats) => {
      if (!stats || typeof stats !== "object") return;
      if (this.localPlayerState) {
        const prevEffLvl = Math.max(
          Number(this.localPlayerState.level || 1),
          Number(this.localPlayerState.flags?.max_unlocked_level || 1)
        );
        Object.assign(this.localPlayerState, stats);
        if (stats.flags && typeof stats.flags === "object") {
          this.localPlayerState.flags = { ...(this.localPlayerState.flags || {}), ...stats.flags };
        }
        const nextEffLvl = Math.max(
          Number(this.localPlayerState.level || 1),
          Number(this.localPlayerState.flags?.max_unlocked_level || this.localPlayerState.level || 1)
        );
        this.updatePlayerHUD(this.localPlayerState);
        this.updateCharacterSheet(this.localPlayerState);
        this.syncGmHudButton(Boolean(this.localPlayerState.isAdmin));
        if (nextEffLvl !== prevEffLvl || this._lastHotbarLevel !== nextEffLvl) {
          if (Array.isArray(this.currentSkills) && this.currentSkills.length > 0) {
            this.setupHotbar(this.currentSkills, this.selectedHeroId || this.localPlayerState.heroId);
          }
          if (!document.getElementById("modal-inventory")?.classList.contains("hidden")) {
            this.renderInventory?.();
          }
          if (!document.getElementById("modal-map-atlas")?.classList.contains("hidden")) {
            this.renderMapAtlas?.();
          }
        }
      }
    };

    this.socket.on("player_stats_updated", applyStatsSync);
    this.socket.off("skills_updated");
    this.socket.on("skills_updated", (payload) => {
      if (!payload) return;
      if (this.localPlayerState && Number.isFinite(Number(payload.level))) {
        this.localPlayerState.level = Number(payload.level);
        this.localPlayerState.flags = this.localPlayerState.flags || {};
        this.localPlayerState.flags.max_unlocked_level = Number(payload.level);
        this.updatePlayerHUD(this.localPlayerState);
        this.updateCharacterSheet(this.localPlayerState);
        if (!document.getElementById("modal-inventory")?.classList.contains("hidden")) {
          this.renderInventory?.();
        }
      }
      if (Array.isArray(payload.skills) && payload.skills.length > 0) {
        this.currentSkills = payload.skills;
      }
      if (Array.isArray(this.currentSkills) && this.currentSkills.length > 0) {
        this.setupHotbar(this.currentSkills, payload.heroId || this.selectedHeroId || this.localPlayerState?.heroId);
      }
    });

    this.socket.on("self_stats", (stats) => {
      applyStatsSync(stats);
      const ursullaSlot = document.getElementById("slot-ursulla-charm");
      if (ursullaSlot) {
        if (stats?.hasUrsullaCharm) {
          ursullaSlot.classList.remove("hidden");
          const cdEl = document.getElementById("ursulla-charm-cd");
          const cdSec = Math.ceil(Number(stats?.ursullaCharmCdMs || 0) / 1000);
          if (cdEl) cdEl.textContent = cdSec > 0 ? `${cdSec}s` : "";
        } else {
          ursullaSlot.classList.add("hidden");
        }
      }
      window.dispatchEvent(new CustomEvent("local_player_effects_updated", {
        detail: { effects: stats?.activeEffects || stats?.buffs || [] }
      }));
      const nowMs = Date.now();
      const expRem = Math.max(0, Number(stats?.expBoosterExpiresAt || 0) - nowMs);
      const goldRem = Math.max(0, Number(stats?.goldBoosterExpiresAt || 0) - nowMs);
      let bEl = document.getElementById("hud-active-boosters");
      if (expRem > 0 || goldRem > 0) {
        if (!bEl) {
          bEl = document.createElement("div");
          bEl.id = "hud-active-boosters";
          bEl.style.cssText = "position:fixed;bottom:10px;right:12px;z-index:8800;display:flex;gap:6px;pointer-events:none;";
          document.body.appendChild(bEl);
        }
        const fmtB = (ms) => { const m = Math.ceil(ms / 60000); return `${Math.floor(m / 60)}h${String(m % 60).padStart(2, "0")}m`; };
        const nextBoostersHtml = [
          expRem > 0 ? `<span style="background:rgba(15,10,6,0.88);border:1px solid #ecc94b;color:#fefcbf;padding:3px 8px;border-radius:6px;font-size:11px;font-weight:700;">⚡ EXP +50% (${fmtB(expRem)})</span>` : "",
          goldRem > 0 ? `<span style="background:rgba(15,10,6,0.88);border:1px solid #d69e2e;color:#f6e05e;padding:3px 8px;border-radius:6px;font-size:11px;font-weight:700;">🪙 Ouro +50% (${fmtB(goldRem)})</span>` : ""
        ].join("");
        if (nextBoostersHtml !== this._lastBoostersHtml) {
          this._lastBoostersHtml = nextBoostersHtml;
          bEl.innerHTML = nextBoostersHtml;
        }
      } else if (bEl) {
        this._lastBoostersHtml = "";
        bEl.remove();
      }
    });

    // 0.1 Troca Rápida de Herói In-Game com Cooldown de 10s
    this.socket.on("player_characters_list", (data) => {
      this.renderSwitchHeroModal(data);
    });

    this.socket.on("join_success", () => {
      if (this._joinTimeout) {
        clearTimeout(this._joinTimeout);
        this._joinTimeout = null;
      }
    });

    this.socket.on("map_changed", () => {
      if (this._joinTimeout) {
        clearTimeout(this._joinTimeout);
        this._joinTimeout = null;
      }
      if (this._switchHeroTimeout) {
        clearTimeout(this._switchHeroTimeout);
        this._switchHeroTimeout = null;
      }
    });

    this.socket.on("stance_cooldown", (cd = {}) => {
      const rem = Number(cd?.remainingMs || 0);
      if (rem > 0) this._startStanceCooldownTimer?.(rem);
    });

    this.socket.on("player_stance_changed", (stData = {}) => {
      if (!stData || !this.localPlayerState || stData.playerId !== this.localPlayerState.id) return;
      const heroKey = String(this.localPlayerState.heroId || this.localPlayerState.sprite || this.selectedHeroId || "geralt").toLowerCase();
      const mode = stData.stance || stData.mode || "mode_a";
      this.localPlayerState.activeStance = mode;
      this.syncHeroStanceUI(heroKey, mode);
      this._startStanceCooldownTimer?.(20000);
      if (stData.stanceName) {
        const cfg = getHeroStanceConfig(heroKey, mode);
        const sPro = cfg?.summaryPro || stData.pro || cfg?.pro || "";
        const sContra = cfg?.summaryContra || stData.contra || cfg?.contra || "";
        const noticeHtml = (sPro || sContra)
          ? `<span style="color:#68d391;font-weight:800;"><b>${escapeHtml(sPro)}</b></span>${sContra ? ` <span style="color:#9ca3af;">/</span> <span style="color:#fc8181;font-weight:800;"><b>${escapeHtml(sContra)}</b></span>` : ""}`
          : `<b>${escapeHtml(stData.desc || "")}</b>`;
        this.showCombatNotice(`${stData.icon || "⚔️"} ${stData.stanceName}`, noticeHtml, stData.color || "#ecc94b", true);
      }
    });

    this.socket.on("switch_hero_success", (data) => {
      if (this._switchHeroTimeout) {
        clearTimeout(this._switchHeroTimeout);
        this._switchHeroTimeout = null;
      }
      if (this._joinTimeout) {
        clearTimeout(this._joinTimeout);
        this._joinTimeout = null;
      }
      if (window.WitcherLoading) window.WitcherLoading.hide();
      const swBtn = document.getElementById("btn-switch-hero");
      if (swBtn) swBtn.disabled = false;
      this.closeModal("modal-switch-hero");
      this.characterQuestProgress = {};
      this.socket?.emit("quest_sync");
      if (data.player) {
        this.localPlayerState = data.player;
        this.updatePlayerHUD(data.player);
        this.updateCharacterSheet(data.player);
        if (data.skills) {
          this.setupHotbar(data.skills, data.player.heroId);
        }
        if (data.inventory) {
          this.inventory = data.inventory;
          this.cachedInventory = data.inventory;
          this.renderInventory(data.inventory);
        }
      }
      this.startHeroSwitchCooldown(data.cooldownMs || 10000);
      window.dispatchEvent(new CustomEvent("local_player_hero_switched", { detail: data }));
    });

    this.socket.on("switch_hero_error", (msg) => {
      if (this._switchHeroTimeout) {
        clearTimeout(this._switchHeroTimeout);
        this._switchHeroTimeout = null;
      }
      if (window.WitcherLoading) window.WitcherLoading.hide();
      this.showGameToast(msg, "warning");
      const btn = document.getElementById("btn-switch-hero");
      if (btn) btn.disabled = false;
    });

    this.socket.on("bestiary_updated", (payload = {}) => {
      if (payload.flags && this.localPlayerState) {
        this.localPlayerState.flags = { ...(this.localPlayerState.flags || {}), ...payload.flags };
      }
      if (payload.monsterCode && Array.isArray(this.bestiaryData)) {
        const mc = String(payload.monsterCode).toLowerCase();
        const item = this.bestiaryData.find((c) => String(c.code || c.id).toLowerCase() === mc);
        if (item && Number.isFinite(Number(payload.kills))) {
          item.kills = Number(payload.kills);
          item.unlocked = item.kills >= 20;
        }
      }
      const bestModal = document.getElementById("modal-grimoire");
      if (bestModal && !bestModal.classList.contains("hidden")) {
        this.renderBestiaryCategories?.();
      }
    });

    this.socket.on("bestiary_unlocked", (payload = {}) => {
      const mName = payload.monsterName || payload.monsterCode || "Criatura";
      this.showGameToast?.(`📖 Nova criatura desbloqueada no Bestiário: ${mName}!`, "success");
      const bestModal = document.getElementById("modal-grimoire");
      if (bestModal && !bestModal.classList.contains("hidden")) {
        this.loadBestiary?.();
      }
    });

    window.addEventListener("world_entities_update", (e) => {
      this.lastWorldEntities = e.detail;
      if (this.localPlayerState) {
        this.updateMinimap(this.localPlayerState);
      }
    });

    window.addEventListener("skill_cooldown_start", (e) => {
      this.triggerCooldownVisual(e.detail.slot || e.detail.keySlot, e.detail.cooldownMs);
    });

    window.addEventListener("toggle_inventory_intent", () => {
      this.toggleModal("modal-inventory");
      this.socket.emit("get_inventory");
    });

    window.addEventListener("quick_potion_intent", () => {
      const pot = (this.inventory || []).find((i) => i.item_id === "item_swallow" || i.item_id === "item_energy_pot");
      if (pot) {
        this.socket.emit("use_item", { inventoryId: pot.id });
      }
    });

    // Teclas de atalho consolidadas (handler único)
    if (this._globalKeyHandler) {
      window.removeEventListener("keydown", this._globalKeyHandler);
    }
    this._globalKeyHandler = (e) => {
      const authScreen = document.getElementById("auth-screen");
      const selectScreen = document.getElementById("select-screen");
      if ((authScreen && !authScreen.classList.contains("hidden")) || (selectScreen && !selectScreen.classList.contains("hidden"))) {
        return;
      }
      const inInput = Boolean(document.activeElement && ["INPUT", "SELECT", "TEXTAREA"].includes(document.activeElement.tagName));

      if (e.key === "Escape") {
        const npcDialog = document.getElementById("modal-npc-dialog");
        if (npcDialog && !npcDialog.classList.contains("hidden")) {
          e.preventDefault();
          this.closeNpcDialog();
          return;
        }
        const openModal = document.querySelector(".witcher-modal:not(.hidden)");
        if (openModal) {
          openModal.classList.add("hidden");
          this.updateTopNavActiveState();
          return;
        }
        if (!inInput) {
          this.toggleModal("modal-config");
        }
        return;
      }

      if (inInput || !e.key || e.repeat) return;

      const key = e.key.toLowerCase();
      if (key === "r") {
        if (this.hotbarItemBindings && this.hotbarItemBindings[7]) this.useBoundItem(7, this.hotbarItemBindings[7]);
        else window.dispatchEvent(new CustomEvent("quick_potion_intent"));
      } else if (key === "f") {
        if (this.hotbarItemBindings && this.hotbarItemBindings[8]) this.useBoundItem(8, this.hotbarItemBindings[8]);
        else window.dispatchEvent(new CustomEvent("quick_potion_intent"));
      } else if (key === "t") {
        if (this.hotbarItemBindings && this.hotbarItemBindings[9]) this.useBoundItem(9, this.hotbarItemBindings[9]);
        else window.dispatchEvent(new CustomEvent("quick_potion_intent"));
      } else if (key === "h" && typeof this._toggleHotbarCollapse === "function") {
        this._toggleHotbarCollapse();
      } else if (key === "z" && typeof this._toggleSwordStance === "function") {
        this._toggleSwordStance();
      } else if (key === "i") this.toggleModal("modal-inventory");
      else if (key === "c") this.toggleModal("modal-character");
      else if (key === "k") this.toggleModal("modal-skills");
      else if (key === "j") this.toggleModal("modal-quests");
      else if (key === "m") this.toggleModal("modal-map");
      else if (key === "y") this.toggleModal("modal-achievements");
      else if (key === "p") {
        e.preventDefault();
        this.toggleModal("modal-party");
      } else if (key === "l") this.toggleModal("modal-mailbox");
      else if (key === "b") this.toggleModal("modal-grimoire");
      else if (key === "g") {
        this.showGameToast("🛡️ Sistema de Guildas em breve!", "info");
        this.toggleModal("modal-guild");
      }
    };
    window.addEventListener("keydown", this._globalKeyHandler);

    // Liga o botão Destravar posicionado próximo às teclas de atalho + medição de Ping (ms)
    const btnUnstuck = document.getElementById("btn-hud-unstuck");
    if (btnUnstuck && !btnUnstuck.dataset.bound) {
      btnUnstuck.dataset.bound = "1";
      btnUnstuck.addEventListener("click", () => {
        const now = Date.now();
        if (window.__slimeRootUntil && now < window.__slimeRootUntil) {
          this.showGameToast("Você está preso na gosma! Aguarde a paralisia acabar.", "warning");
          return;
        }
        if (this._unstuckCdUntil && now < this._unstuckCdUntil) {
          const left = Math.ceil((this._unstuckCdUntil - now) / 1000);
          this.showGameToast(`⏳ Aguarde ${left}s para destravar novamente.`, "warning");
          return;
        }
        this._unstuckCdUntil = now + 10000;
        btnUnstuck.disabled = true;
        btnUnstuck.style.opacity = "0.55";
        this.socket?.emit("player_unstuck");
        setTimeout(() => {
          btnUnstuck.disabled = false;
          btnUnstuck.style.opacity = "1";
        }, 10000);
      });
    }
    if (!this._pingInterval) {
      const updatePing = async () => {
        if (document.hidden) return;
        const pingEl = document.getElementById("hud-ping-ms");
        if (!pingEl) return;
        const t0 = performance.now();
        try {
          await fetch("/api/health", { method: "GET", cache: "no-store" });
          const ms = Math.max(1, Math.round(performance.now() - t0));
          pingEl.textContent = `${ms} ms`;
          pingEl.style.color = ms <= 120 ? "#68d391" : (ms <= 260 ? "#ecc94b" : "#fc8181");
        } catch {
          pingEl.textContent = "-- ms";
        }
      };
      updatePing();
      this._pingInterval = setInterval(updatePing, 4500);
    }

    // Eventos disparados pelo GameScene
    window.addEventListener("player_clicked", (e) => {
      this.showPlayerContextMenu(e.detail.player, e.detail.screenX, e.detail.screenY);
    });

    window.addEventListener("show_npc_dialog", (e) => {
      this.showNpcDialog(
        e.detail.speaker,
        e.detail.text,
        e.detail.options,
        e.detail.avatar,
        e.detail.onSelectOption,
        e.detail.title
      );
    });

    window.addEventListener("open_market_dialog", () => {
      if (document.getElementById("modal-market")?.classList.contains("hidden")) {
        this.toggleModal("modal-market");
      } else {
        this.renderMarketBrowse(this._marketListings || []);
        this.socket.emit("market_browse");
      }
    });

    window.addEventListener("open_npc_shop_dialog", (e) => {
      this.openNpcShopWindow(e.detail || {});
    });

    window.addEventListener("open_mail_dialog", () => {
      this.toggleModal("modal-mailbox");
      this.socket.emit("mail_list");
    });

    window.addEventListener("open_rei_pescador_trade_modal", () => {
      this.openReiPescadorTradeModal();
    });
  }

  openReiPescadorTradeModal() {
    let modal = document.getElementById("modal-rei-pescador-trade");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "modal-rei-pescador-trade";
      modal.style.cssText = "position:fixed;inset:0;z-index:9500;background:rgba(6,5,4,0.82);display:flex;align-items:center;justify-content:center;padding:16px;";
      document.body.appendChild(modal);
    }

    const inv = Array.isArray(this.lastInventory) ? this.lastInventory : [];
    const totalPearls = inv
      .filter((i) => String(i.item_id || "").toLowerCase() === "perola_negra")
      .reduce((acc, i) => acc + Number(i.quantity || 0), 0);

    modal.classList.remove("hidden");
    modal.style.display = "flex";
    modal.innerHTML = `
      <div style="width:100%;max-width:440px;background:linear-gradient(180deg,#1e1812 0%,#120e0a 100%);border:2px solid #c89b3c;border-radius:10px;padding:18px;color:#f0e6d2;box-shadow:0 16px 40px rgba(0,0,0,0.9);font-family:'Cinzel',serif;" onclick="event.stopPropagation()">
        <div style="display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid rgba(200,155,60,0.35);padding-bottom:10px;margin-bottom:12px;">
          <div style="font-size:1.05rem;font-weight:800;color:#ffd54f;">🃏 Troca do Rei Pescador</div>
          <button type="button" id="btn-close-rei-trade" style="background:transparent;border:1px solid #5c462b;color:#f0e6d2;border-radius:4px;padding:2px 8px;cursor:pointer;">✕</button>
        </div>
        <p style="font-family:sans-serif;font-size:0.86rem;line-height:1.45;color:#cbd5e0;margin:0 0 12px;">
          Entregue <strong style="color:#d6bcfa;">Pérolas Negras</strong> e receba <strong style="color:#ffd54f;">1 carta aleatória de Gwent</strong> para cada pérola entregue.
        </p>
        <div style="background:rgba(0,0,0,0.35);border:1px solid #4a3828;border-radius:6px;padding:10px;margin-bottom:12px;display:flex;align-items:center;justify-content:space-between;font-family:sans-serif;font-size:0.86rem;">
          <span>Pérolas Negras na mochila:</span>
          <strong id="rei-pearls-owned" style="color:#d6bcfa;font-size:1rem;">${totalPearls}</strong>
        </div>
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:12px;">
          <input type="number" id="rei-pearls-qty" min="1" max="${Math.max(1, totalPearls)}" value="${totalPearls > 0 ? 1 : 0}" style="flex:1;padding:8px 10px;background:#0d0a08;border:1px solid #8c6d3f;border-radius:5px;color:#fff;font-size:0.95rem;">
          <button type="button" data-q="1" class="rei-q-btn" style="padding:8px 10px;background:#2a2016;border:1px solid #8c6d3f;color:#f0e6d2;border-radius:5px;cursor:pointer;">1</button>
          <button type="button" data-q="5" class="rei-q-btn" style="padding:8px 10px;background:#2a2016;border:1px solid #8c6d3f;color:#f0e6d2;border-radius:5px;cursor:pointer;">5</button>
          <button type="button" data-q="${totalPearls}" class="rei-q-btn" style="padding:8px 10px;background:#2a2016;border:1px solid #8c6d3f;color:#ffd54f;border-radius:5px;cursor:pointer;">Máx</button>
        </div>
        <div id="rei-trade-result-box" style="display:none;max-height:190px;overflow-y:auto;background:rgba(12,18,14,0.85);border:1px solid #38a169;border-radius:6px;padding:10px;margin-bottom:12px;font-family:sans-serif;font-size:0.84rem;"></div>
        <div style="display:flex;gap:8px;justify-content:flex-end;">
          <button type="button" id="btn-cancel-rei-trade" style="padding:8px 14px;background:#2d251e;border:1px solid #5c462b;color:#e2e8f0;border-radius:5px;cursor:pointer;">Fechar</button>
          <button type="button" id="btn-confirm-rei-trade" ${totalPearls <= 0 ? "disabled" : ""} style="padding:8px 16px;background:linear-gradient(180deg,#d8b76e,#906e28);border:1px solid #ffd54f;color:#140f0b;font-weight:800;border-radius:5px;cursor:pointer;opacity:${totalPearls <= 0 ? "0.5" : "1"};">Confirmar Troca</button>
        </div>
      </div>
    `;

    const close = () => {
      modal.style.display = "none";
      modal.classList.add("hidden");
    };
    modal.onclick = (e) => { if (e.target === modal) close(); };
    modal.querySelector("#btn-close-rei-trade")?.addEventListener("click", close);
    modal.querySelector("#btn-cancel-rei-trade")?.addEventListener("click", close);

    const qtyInput = modal.querySelector("#rei-pearls-qty");
    modal.querySelectorAll(".rei-q-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const q = Math.max(0, Math.min(totalPearls, Number(btn.dataset.q || 1)));
        if (qtyInput) qtyInput.value = String(q);
      });
    });

    const resultBox = modal.querySelector("#rei-trade-result-box");
    const confirmBtn = modal.querySelector("#btn-confirm-rei-trade");
    confirmBtn?.addEventListener("click", () => {
      const q = Math.max(1, Math.floor(Number(qtyInput?.value || 0)));
      if (!Number.isFinite(q) || q <= 0 || q > totalPearls) {
        if (resultBox) {
          resultBox.style.display = "block";
          resultBox.style.borderColor = "#e53e3e";
          resultBox.innerHTML = `<span style="color:#fc8181;">Quantidade inválida ou Pérolas Negras insuficientes.</span>`;
        }
        return;
      }
      confirmBtn.disabled = true;
      this.socket?.emit("rei_pescador_trade_pearls", { quantity: q });
    });

    if (this.socket) {
      this.socket.off("rei_pescador_trade_result");
      this.socket.on("rei_pescador_trade_result", (res = {}) => {
        if (confirmBtn) confirmBtn.disabled = false;
        if (!resultBox) return;
        resultBox.style.display = "block";
        if (!res.ok) {
          resultBox.style.borderColor = "#e53e3e";
          resultBox.innerHTML = `<span style="color:#fc8181;">⚠️ ${escapeHtml(res.message || "Falha na troca.")}</span>`;
          return;
        }
        resultBox.style.borderColor = "#48bb78";
        const rowsHtml = (res.cardsReceived || []).map((c) => `
          <div style="display:flex;align-items:center;gap:8px;padding:4px 0;border-bottom:1px solid rgba(255,255,255,0.06);">
            <img src="${escapeHtml(c.icon || "/assets/icons/witcher3/icon_tw3_carta_010.png")}" style="width:24px;height:24px;object-fit:contain;border-radius:3px;">
            <span style="flex:1;color:#ffd54f;font-weight:600;">${escapeHtml(c.name)}</span>
            <strong style="color:#9ae6b4;">x${Number(c.quantity || 1)}</strong>
          </div>
        `).join("");
        resultBox.innerHTML = `
          <div style="color:#9ae6b4;font-weight:700;margin-bottom:6px;">✅ Você entregou ${Number(res.pearlsSpent || 0)} Pérola(s) Negra(s) e recebeu:</div>
          ${rowsHtml}
        `;
        const nextInv = Array.isArray(this.lastInventory) ? this.lastInventory : [];
        const rem = nextInv.filter((i) => String(i.item_id || "").toLowerCase() === "perola_negra").reduce((a, i) => a + Number(i.quantity || 0), 0);
        const ownedEl = modal.querySelector("#rei-pearls-owned");
        if (ownedEl) ownedEl.textContent = String(rem);
        if (qtyInput) {
          qtyInput.max = String(Math.max(1, rem));
          if (Number(qtyInput.value) > rem) qtyInput.value = String(rem);
        }
        if (confirmBtn && rem <= 0) {
          confirmBtn.disabled = true;
          confirmBtn.style.opacity = "0.5";
        }
      });
    }
  }

  initAuthScreen() {
    const authForm = document.getElementById("auth-form");
    const btnToggle = document.getElementById("btn-toggle-register");
    const btnSubmit = document.getElementById("btn-login");
    const errorBox = document.getElementById("auth-error-box");
    let isRegisterMode = false;

    // 1. Inicializa Efeitos Visuais (Névoa Fria & Brasas Igni no Canvas)
    this.initLoginCanvasVFX();

    // 2. Inicializa Barra de Presets de Wallpaper e URL Dinâmica
    this.initWallpaperControls();

    // 3. Inicializa Áudio Ambiente Sintetizado (Web Audio API)
    this.initSynthesizedAudio();

    // 4. Alternador Universal de Visibilidade de Senhas (Eye Toggle)
    const setupPwdToggle = (btnId, inputId) => {
      const btn = document.getElementById(btnId);
      const input = document.getElementById(inputId);
      if (!btn || !input) return;
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (input.type === "password") {
          input.type = "text";
          btn.innerHTML = EYE_CLOSED_SVG;
        } else {
          input.type = "password";
          btn.innerHTML = EYE_OPEN_SVG;
        }
      });
    };

    setupPwdToggle("btn-toggle-password", "auth-password");
    setupPwdToggle("btn-toggle-password-confirm", "auth-password-confirm");
    setupPwdToggle("btn-toggle-forgot-pwd", "forgot-new-pwd");
    setupPwdToggle("btn-toggle-forgot-confirm-pwd", "forgot-confirm-pwd");

    const showError = (msg) => {
      if (errorBox) {
        errorBox.className = "auth-error-banner";
        errorBox.textContent = `⚠️ ${msg}`;
        errorBox.classList.remove("hidden");
      }
      if (btnSubmit) {
        const textSpan = btnSubmit.querySelector(".btn-text");
        if (textSpan) textSpan.textContent = isRegisterMode ? "CRIAR CONTA" : "ENTRAR NO CONTINENTE";
        btnSubmit.disabled = false;
      }
    };

    const clearError = () => {
      if (errorBox) {
        errorBox.textContent = "";
        errorBox.classList.add("hidden");
      }
    };

    // Alternar entre Login e Cadastro
    btnToggle?.addEventListener("click", () => {
      clearError();
      isRegisterMode = !isRegisterMode;
      const emailGroup = document.getElementById("group-auth-email");
      const confirmPwdGroup = document.getElementById("group-auth-confirm-password");
      const labelUsername = document.getElementById("label-auth-username");
      const inputUsername = document.getElementById("auth-username");
      const textSpan = btnSubmit?.querySelector(".btn-text");

      if (isRegisterMode) {
        emailGroup?.classList.remove("hidden");
        confirmPwdGroup?.classList.remove("hidden");
        if (labelUsername) labelUsername.textContent = "NOME DE USUÁRIO";
        if (inputUsername) inputUsername.placeholder = "Escolha seu nome de usuário...";
        if (textSpan) textSpan.textContent = "CRIAR CONTA";
        if (btnToggle) btnToggle.textContent = "Já possuo uma conta (Entrar)";
      } else {
        emailGroup?.classList.add("hidden");
        confirmPwdGroup?.classList.add("hidden");
        if (labelUsername) labelUsername.textContent = "USUÁRIO / E-MAIL";
        if (inputUsername) inputUsername.placeholder = "Digite seu usuário ou e-mail...";
        if (textSpan) textSpan.textContent = "ENTRAR NO CONTINENTE";
        if (btnToggle) btnToggle.textContent = "Criar Nova Conta";
      }
    });

    const handleAuthSubmit = (e) => {
      if (e) e.preventDefault();
      clearError();
      if (!this.socket || !this.socket.connected) {
        showError("Conectando ao servidor, aguarde...");
        try { this.socket?.connect?.(); } catch {}
        return;
      }
      const username = document.getElementById("auth-username")?.value.trim() || "";
      const password = document.getElementById("auth-password")?.value.trim() || "";

      if (isRegisterMode) {
        const email = document.getElementById("auth-email")?.value.trim() || "";
        const confirmPwd = document.getElementById("auth-password-confirm")?.value.trim() || "";

        if (!username || username.length < 3) {
          return showError("O nome de usuário deve ter pelo menos 3 caracteres.");
        }
        if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          return showError("Por favor, informe um endereço de e-mail válido.");
        }
        if (!password || password.length < 4) {
          return showError("A senha deve ter pelo menos 4 caracteres.");
        }
        if (password !== confirmPwd) {
          return showError("As senhas não coincidem. Digite a mesma senha nos dois campos.");
        }

        const textSpan = btnSubmit?.querySelector(".btn-text");
        if (textSpan) textSpan.textContent = "CRIANDO CONTA...";
        if (btnSubmit) btnSubmit.disabled = true;

        this.socket.emit("auth_register", { username, password, email });
      } else {
        if (!username || !password) {
          return showError("Preencha usuário/e-mail e senha.");
        }

        const textSpan = btnSubmit?.querySelector(".btn-text");
        if (textSpan) textSpan.textContent = "CONECTANDO AO CONTINENTE...";
        if (btnSubmit) btnSubmit.disabled = true;

        this.socket.emit("auth_login", { username, password });
      }
    };
    authForm?.addEventListener("submit", handleAuthSubmit);
    btnSubmit?.addEventListener("click", handleAuthSubmit);

    // 5. Modal Recuperar Senha (Esqueceu a Senha)
    const modalLegal = document.getElementById("modal-legal-notice");
    document.getElementById("link-legal-notice")?.addEventListener("click", (e) => {
      e.preventDefault();
      modalLegal?.classList.remove("hidden");
    });
    document.getElementById("btn-close-legal-modal")?.addEventListener("click", () => modalLegal?.classList.add("hidden"));
    document.getElementById("btn-ack-legal-modal")?.addEventListener("click", () => modalLegal?.classList.add("hidden"));

    const modalForgot = document.getElementById("modal-forgot-pwd");
    const linkForgot = document.getElementById("link-forgot-pwd");
    const btnCloseForgot = document.getElementById("btn-close-forgot-modal");
    const btnCancelForgot = document.getElementById("btn-cancel-forgot");
    const forgotForm = document.getElementById("forgot-pwd-form");
    const forgotMsgBox = document.getElementById("forgot-msg-box");

    const showForgotMsg = (msg, isSuccess = false) => {
      if (!forgotMsgBox) return;
      forgotMsgBox.textContent = (isSuccess ? "✅ " : "⚠️ ") + msg;
      forgotMsgBox.className = isSuccess ? "auth-success-banner" : "auth-error-banner";
      forgotMsgBox.classList.remove("hidden");
    };

    const hideForgotMsg = () => {
      if (!forgotMsgBox) return;
      forgotMsgBox.textContent = "";
      forgotMsgBox.classList.add("hidden");
    };

    linkForgot?.addEventListener("click", () => {
      hideForgotMsg();
      const curUser = document.getElementById("auth-username")?.value.trim();
      if (curUser) {
        const identInput = document.getElementById("forgot-identifier");
        if (identInput) identInput.value = curUser;
      }
      modalForgot?.classList.remove("hidden");
    });

    btnCloseForgot?.addEventListener("click", () => modalForgot?.classList.add("hidden"));
    btnCancelForgot?.addEventListener("click", () => modalForgot?.classList.add("hidden"));

    forgotForm?.addEventListener("submit", (e) => {
      e.preventDefault();
      hideForgotMsg();
      const identifier = document.getElementById("forgot-identifier")?.value.trim();
      const newPassword = document.getElementById("forgot-new-pwd")?.value.trim();
      const confirmPwd = document.getElementById("forgot-confirm-pwd")?.value.trim();

      if (!identifier) return showForgotMsg("Informe seu usuário ou e-mail.");
      if (!newPassword || newPassword.length < 4) return showForgotMsg("A nova senha deve ter no mínimo 4 caracteres.");
      if (newPassword !== confirmPwd) return showForgotMsg("As senhas informadas não conferem.");

      const btnSubForgot = document.getElementById("btn-submit-forgot");
      const textSpan = btnSubForgot?.querySelector(".btn-text");
      if (textSpan) textSpan.textContent = "ATUALIZANDO...";
      if (btnSubForgot) btnSubForgot.disabled = true;

      this.socket.emit("auth_forgot_password", { identifier, newPassword });
    });

    this.socket.on("forgot_password_success", (msg) => {
      showForgotMsg(msg, true);
      const btnSubForgot = document.getElementById("btn-submit-forgot");
      const textSpan = btnSubForgot?.querySelector(".btn-text");
      if (textSpan) textSpan.textContent = "REDEFINIR SENHA";
      if (btnSubForgot) btnSubForgot.disabled = false;
      setTimeout(() => {
        modalForgot?.classList.add("hidden");
        const ident = document.getElementById("forgot-identifier")?.value.trim();
        if (ident) {
          const authUser = document.getElementById("auth-username");
          if (authUser) authUser.value = ident;
        }
        if (errorBox) {
          errorBox.className = "auth-success-banner";
          errorBox.textContent = `✅ ${msg} Faça login com sua nova senha.`;
          errorBox.classList.remove("hidden");
        }
      }, 1200);
    });

    this.socket.on("forgot_password_error", (msg) => {
      showForgotMsg(msg, false);
      const btnSubForgot = document.getElementById("btn-submit-forgot");
      const textSpan = btnSubForgot?.querySelector(".btn-text");
      if (textSpan) textSpan.textContent = "REDEFINIR SENHA";
      if (btnSubForgot) btnSubForgot.disabled = false;
    });

    // 6. Modal Confirmar E-mail
    const modalConfirm = document.getElementById("modal-confirm-email");
    const linkConfirm = document.getElementById("link-confirm-email");
    const btnCloseConfirm = document.getElementById("btn-close-confirm-modal");
    const btnCancelConfirm = document.getElementById("btn-cancel-confirm-email");
    const confirmForm = document.getElementById("confirm-email-form");
    const confirmMsgBox = document.getElementById("confirm-email-box");

    const showConfirmMsg = (msg, isSuccess = false) => {
      if (!confirmMsgBox) return;
      confirmMsgBox.textContent = (isSuccess ? "✅ " : "⚠️ ") + msg;
      confirmMsgBox.className = isSuccess ? "auth-success-banner" : "auth-error-banner";
      confirmMsgBox.classList.remove("hidden");
    };

    const hideConfirmMsg = () => {
      if (!confirmMsgBox) return;
      confirmMsgBox.textContent = "";
      confirmMsgBox.classList.add("hidden");
    };

    linkConfirm?.addEventListener("click", () => {
      hideConfirmMsg();
      const curUser = document.getElementById("auth-username")?.value.trim();
      if (curUser) {
        const identInput = document.getElementById("confirm-email-identifier");
        if (identInput) identInput.value = curUser;
      }
      modalConfirm?.classList.remove("hidden");
    });

    btnCloseConfirm?.addEventListener("click", () => modalConfirm?.classList.add("hidden"));
    btnCancelConfirm?.addEventListener("click", () => modalConfirm?.classList.add("hidden"));

    document.getElementById("btn-submit-confirm-email")?.addEventListener("click", () => {
      confirmForm?.dispatchEvent(new Event("submit", { cancelable: true }));
    });
    document.getElementById("btn-submit-forgot")?.addEventListener("click", () => {
      forgotForm?.dispatchEvent(new Event("submit", { cancelable: true }));
    });

    confirmForm?.addEventListener("submit", (e) => {
      e.preventDefault();
      hideConfirmMsg();
      const identifier = document.getElementById("confirm-email-identifier")?.value.trim();
      const code = document.getElementById("confirm-email-code")?.value.trim();

      if (!identifier) return showConfirmMsg("Informe seu usuário ou e-mail.");

      const btnSubConfirm = document.getElementById("btn-submit-confirm-email");
      const textSpan = btnSubConfirm?.querySelector(".btn-text");
      if (textSpan) textSpan.textContent = "CONFIRMANDO...";
      if (btnSubConfirm) btnSubConfirm.disabled = true;

      this.socket.emit("auth_confirm_email", { identifier, code });
    });

    this.socket.on("email_confirmed_success", (msg) => {
      showConfirmMsg(msg, true);
      const btnSubConfirm = document.getElementById("btn-submit-confirm-email");
      const textSpan = btnSubConfirm?.querySelector(".btn-text");
      if (textSpan) textSpan.textContent = "CONFIRMAR E-MAIL";
      if (btnSubConfirm) btnSubConfirm.disabled = false;
      setTimeout(() => {
        modalConfirm?.classList.add("hidden");
        if (errorBox) {
          errorBox.className = "auth-success-banner";
          errorBox.textContent = `✅ ${msg}`;
          errorBox.classList.remove("hidden");
        }
      }, 1200);
    });

    this.socket.on("email_confirmed_error", (msg) => {
      showConfirmMsg(msg, false);
      const btnSubConfirm = document.getElementById("btn-submit-confirm-email");
      const textSpan = btnSubConfirm?.querySelector(".btn-text");
      if (textSpan) textSpan.textContent = "CONFIRMAR E-MAIL";
      if (btnSubConfirm) btnSubConfirm.disabled = false;
    });

    // Login Rápido Exclusivo de Contas Salvas no Cache do Usuário
    const quickStrip = document.getElementById("user-quick-login-strip");
    const quickList = document.getElementById("quick-accounts-list");
    const cachedUser = localStorage.getItem("witcher_cached_user");
    if (quickStrip && quickList) {
      if (cachedUser) {
        quickStrip.classList.remove("hidden");
        quickList.innerHTML = `<button type="button" id="btn-quick-cached" class="quick-user-btn"><img src="/assets/icons/witchericon.png" alt="" style="width:16px;height:16px;border-radius:3px;vertical-align:middle;margin-right:5px;object-fit:cover;">${escapeHtml(cachedUser)}</button>`;
        document.getElementById("btn-quick-cached")?.addEventListener("click", () => {
          clearError();
          document.getElementById("auth-username").value = cachedUser;
          document.getElementById("auth-password")?.focus();
        });
      } else {
        quickStrip.classList.add("hidden");
      }
    }

    this.socket.on("server_maintenance", (data) => {
      const msg = data?.message || "Em Manutenção...";
      const authScreen = document.getElementById("auth-screen");
      if (authScreen && !authScreen.classList.contains("hidden")) {
        showError(msg);
        return;
      }
      window.WitcherLoading?.showMaintenance(msg, async () => {
        try {
          const res = await fetch("/api/server-status", { cache: "no-store" });
          const st = await res.json();
          if (st && !st.offline) {
            window.WitcherLoading?.hideMaintenance();
            window.location.reload();
          } else if (st?.message) {
            window.WitcherLoading?.showMaintenance(st.message);
          }
        } catch {}
      });
    });

    this.socket.on("auth_error", (msg) => {
      showError(msg);
    });

    const showServerUnavailableBanner = (reasonText = "Servidor reiniciando ou indisponível no momento.") => {
      if (window.WitcherLoading) window.WitcherLoading.hide();
      let el = document.getElementById("server-unavailable-banner");
      if (!el) {
        el = document.createElement("div");
        el.id = "server-unavailable-banner";
        el.style.cssText = "position:fixed;inset:0;z-index:10050;background:rgba(10,12,14,0.88);display:flex;align-items:center;justify-content:center;padding:20px;";
        document.body.appendChild(el);
      }
      el.innerHTML = `
        <div style="max-width:440px;width:100%;background:#18130e;border:2px solid #d69e2e;border-radius:12px;padding:22px;text-align:center;color:#f7fafc;box-shadow:0 12px 36px rgba(0,0,0,0.75);">
          <div style="font-size:28px;margin-bottom:8px;">⚠️</div>
          <h3 style="margin:0 0 8px;color:#f6e05e;font-size:17px;">Servidor reiniciando ou indisponível no momento</h3>
          <p style="margin:0 0 16px;color:#cbd5e0;font-size:13px;line-height:1.45;">${escapeHtml(reasonText)}</p>
          <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
            <button type="button" id="btn-retry-server-conn" class="btn-primary" style="padding:9px 16px;cursor:pointer;">🔄 Tentar Novamente</button>
            <button type="button" id="btn-back-to-login" class="btn-secondary" style="padding:9px 16px;cursor:pointer;">🔑 Voltar ao Login</button>
          </div>
        </div>
      `;
      document.getElementById("btn-retry-server-conn")?.addEventListener("click", async () => {
        try {
          const ctrl = new AbortController();
          const t = setTimeout(() => ctrl.abort(), 6000);
          const r = await fetch("/api/health", { cache: "no-store", signal: ctrl.signal });
          clearTimeout(t);
          if (r.ok) {
            el.remove();
            if (this.token) {
              this.socket.emit("get_heroes");
            } else {
              document.getElementById("auth-screen")?.classList.remove("hidden");
            }
          } else {
            showServerUnavailableBanner(`Servidor ainda indisponível (HTTP ${r.status}). Tente novamente em alguns segundos.`);
          }
        } catch {
          showServerUnavailableBanner("Sem resposta do servidor. Aguarde alguns segundos e tente novamente.");
        }
      });
      document.getElementById("btn-back-to-login")?.addEventListener("click", () => {
        el.remove();
        document.getElementById("select-screen")?.classList.add("hidden");
        document.getElementById("auth-screen")?.classList.remove("hidden");
        if (btnSubmit) btnSubmit.disabled = false;
      });
    };

    this.socket.on("connect_error", () => {
      const authScreen = document.getElementById("auth-screen");
      const selectScreen = document.getElementById("select-screen");
      const hudOverlay = document.getElementById("hud-overlay");
      if (authScreen && !authScreen.classList.contains("hidden")) {
        showError("Servidor iniciando ou indisponível no momento. Tentando reconectar...");
      } else if (
        selectScreen?.classList.contains("hidden") &&
        hudOverlay?.classList.contains("hidden")
      ) {
        showServerUnavailableBanner("Não foi possível conectar ao servidor do jogo.");
      }
    });

    this.socket.on("register_success", (msg) => {
      clearError();
      if (errorBox) {
        errorBox.className = "auth-success-banner";
        errorBox.textContent = `✅ ${msg}`;
        errorBox.classList.remove("hidden");
      }
      isRegisterMode = false;
      document.getElementById("group-auth-email")?.classList.add("hidden");
      document.getElementById("group-auth-confirm-password")?.classList.add("hidden");
      const labelUsername = document.getElementById("label-auth-username");
      if (labelUsername) labelUsername.textContent = "USUÁRIO / E-MAIL";
      const textSpan = btnSubmit?.querySelector(".btn-text");
      if (textSpan) textSpan.textContent = "ENTRAR NO CONTINENTE";
      if (btnSubmit) btnSubmit.disabled = false;
      if (btnToggle) btnToggle.textContent = "Criar Nova Conta";
    });

    this.socket.on("auth_success", (data) => {
      clearError();
      this.userId = data.userId;
      this.username = data.username;
      this.token = data.token;
      this.isAdminAccount = Boolean(data.isAdmin || data.user?.isAdmin);
      if (data.token) {
        localStorage.setItem("witcher_token", data.token);
        if (data.isAdmin || data.user?.isAdmin) {
          const ctrl = new AbortController();
          const timeoutId = setTimeout(() => ctrl.abort(), 8000);
          fetch("/api/auth/session-cookie", {
            method: "POST",
            credentials: "same-origin",
            headers: { Authorization: `Bearer ${data.token}` },
            signal: ctrl.signal
          })
            .then((res) => {
              clearTimeout(timeoutId);
              if (!res.ok) {
                showServerUnavailableBanner(`Sessão administrativa indisponível (HTTP ${res.status}).`);
              }
            })
            .catch(() => {
              clearTimeout(timeoutId);
              showServerUnavailableBanner("Falha ou timeout ao validar sessão com o servidor.");
            });
        }
      }
      localStorage.setItem("witcher_cached_user", data.username);
      localStorage.removeItem("witcher_cached_pwd");

      // Encerra áudio ambiente de login suavemente ao ingressar
      this.fadeAmbientAudio();

      document.getElementById("auth-screen").classList.add("hidden");
      if (this._heroesLoadTimeout) clearTimeout(this._heroesLoadTimeout);
      this._heroesLoadTimeout = setTimeout(() => {
        const selHidden = document.getElementById("select-screen")?.classList.contains("hidden");
        const hudHidden = document.getElementById("hud-overlay")?.classList.contains("hidden");
        if (selHidden && hudHidden) {
          showServerUnavailableBanner("O servidor demorou para responder ao carregar seus personagens.");
        }
      }, 8000);
      this.socket.emit("get_heroes");
    });

    this.socket.on("heroes_list", (heroes) => {
      if (this._heroesLoadTimeout) {
        clearTimeout(this._heroesLoadTimeout);
        this._heroesLoadTimeout = null;
      }
      document.getElementById("server-unavailable-banner")?.remove();
      this.renderHeroesSelection(heroes);
    });

    this.socket.on("join_error", (msg) => {
      if (this._joinTimeout) {
        clearTimeout(this._joinTimeout);
        this._joinTimeout = null;
      }
      if (window.WitcherLoading) window.WitcherLoading.hide();
      if (window.WitcherLoading) {
        window.WitcherLoading.hide();
      }
      showError(msg);
      if (typeof this.showGameToast === "function") {
        this.showGameToast(`⚠️ ${msg}`, "error");
      }
      const btnConfirm = document.getElementById("btn-confirm-hero");
      if (btnConfirm) {
        btnConfirm.disabled = false;
        btnConfirm.style.opacity = "1";
      }
      document.getElementById("select-screen")?.classList.remove("hidden");
      document.getElementById("hud-overlay")?.classList.add("hidden");
    });
  }

  initLoginCanvasVFX() {
    const canvas = document.getElementById("fx-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    window.addEventListener("resize", () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    });

    // 1. Partículas de Névoa Fria
    const mistCount = 28;
    const mistParticles = [];
    for (let i = 0; i < mistCount; i++) {
      mistParticles.push({
        x: Math.random() * width,
        y: Math.random() * height,
        radius: 60 + Math.random() * 90,
        vx: 0.15 + Math.random() * 0.25,
        alpha: 0.03 + Math.random() * 0.05,
        baseAlpha: 0.03 + Math.random() * 0.05
      });
    }

    // 2. Brasas Incandescentes (Faíscas laranjas/douradas de Igni)
    const emberCount = 65;
    const emberParticles = [];
    for (let i = 0; i < emberCount; i++) {
      emberParticles.push({
        x: Math.random() * width,
        y: Math.random() * height,
        size: 1.2 + Math.random() * 2.8,
        vy: 0.5 + Math.random() * 1.4,
        swaySpeed: 0.015 + Math.random() * 0.03,
        swayAmplitude: 0.8 + Math.random() * 1.5,
        offset: Math.random() * Math.PI * 2,
        color: Math.random() > 0.4 ? "#ff6600" : (Math.random() > 0.5 ? "#ffa500" : "#ffd700"),
        alpha: 0.4 + Math.random() * 0.6
      });
    }

    let time = 0;
    const animate = () => {
      const authScreen = document.getElementById("auth-screen");
      if (!authScreen || authScreen.classList.contains("hidden")) {
        return; // Pausa a animação se a tela não estiver ativa
      }

      ctx.clearRect(0, 0, width, height);
      time += 0.02;

      // Renderiza Névoa Fria
      for (const m of mistParticles) {
        m.x += m.vx;
        if (m.x - m.radius > width) m.x = -m.radius;

        const grad = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, m.radius);
        grad.addColorStop(0, `rgba(160, 180, 205, ${m.alpha})`);
        grad.addColorStop(1, "rgba(160, 180, 205, 0)");

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      // Renderiza Brasas de Igni
      for (const e of emberParticles) {
        e.y -= e.vy;
        e.x += Math.sin(time + e.offset) * e.swayAmplitude;

        if (e.y < -10) {
          e.y = height + 10;
          e.x = Math.random() * width;
        }

        ctx.save();
        ctx.globalAlpha = e.alpha;
        ctx.fillStyle = e.color;
        ctx.shadowColor = e.color;
        ctx.shadowBlur = 6;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      requestAnimationFrame(animate);
    };

    requestAnimationFrame(animate);
  }

  initWallpaperControls() {
    const bgLayer = document.getElementById("bg-image");
    if (!bgLayer) return;

    // Presets rápidos
    const presetBtns = document.querySelectorAll(".preset-btn");
    presetBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const url = btn.dataset.url;
        if (url) {
          bgLayer.style.backgroundImage = `url('${url}')`;
        }
      });
    });

    // Campo de URL externo
    const urlInput = document.getElementById("custom-bg-input");
    const btnApply = document.getElementById("btn-apply-bg");
    const applyCustomUrl = () => {
      const url = urlInput?.value.trim();
      if (url) {
        bgLayer.style.backgroundImage = `url('${url}')`;
      }
    };

    btnApply?.addEventListener("click", applyCustomUrl);
    urlInput?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") applyCustomUrl();
    });
  }

  initSynthesizedAudio() {
    const toggleBtn = document.getElementById("btn-ambient-audio");
    const iconSpan = document.getElementById("audio-icon");
    const labelSpan = document.getElementById("audio-label");
    if (!toggleBtn) return;

    this.audioCtx = null;
    this.audioPlaying = false;
    this.masterGain = null;

    toggleBtn.addEventListener("click", () => {
      if (!this.audioCtx) {
        try {
          const AudioContextClass = window.AudioContext || window.webkitAudioContext;
          this.audioCtx = new AudioContextClass();
          this.setupProceduralAtmosphere();
        } catch (err) {
          console.warn("[WebAudio] Erro ao iniciar sintetizador de áudio:", err);
          return;
        }
      }

      if (this.audioCtx.state === "suspended") {
        this.audioCtx.resume();
      }

      this.audioPlaying = !this.audioPlaying;
      if (this.audioPlaying && window.WitcherAudio?.isChannelMuted?.("ambient")) {
        window.WitcherAudio.setChannelMuted("ambient", false);
      }
      this.syncAmbientAudioVolume();
    });
  }

  syncAmbientAudioVolume() {
    const toggleBtn = document.getElementById("btn-ambient-audio");
    const iconSpan = document.getElementById("audio-icon");
    const labelSpan = document.getElementById("audio-label");
    const svgMuted = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#c8a258" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>`;
    const svgActive = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#f5d06f" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>`;

    const eff = window.WitcherAudio?.getAmbientVolume?.() ?? 0.6;
    const active = Boolean(this.audioPlaying) && eff > 0;
    if (this.masterGain && this.audioCtx) {
      const targetGain = active ? Math.max(0, eff * 0.5) : 0;
      this.masterGain.gain.setTargetAtTime(targetGain, this.audioCtx.currentTime, 0.08);
      try {
        if (!active && this.audioCtx.state === "running") {
          this.audioCtx.suspend().catch(() => {});
        } else if (active && this.audioCtx.state === "suspended") {
          this.audioCtx.resume().catch(() => {});
        }
      } catch {}
    }
    if (toggleBtn) {
      if (iconSpan) iconSpan.innerHTML = active ? svgActive : svgMuted;
      if (labelSpan) labelSpan.textContent = active ? "Áudio Ativo" : "Som Ambiente";
    }
  }

  initAudioSettingsControls() {
    if (this._audioControlsBound) return;
    this._audioControlsBound = true;

    const elMaster = document.getElementById("cfg-vol-master");
    const elBgm = document.getElementById("cfg-vol-bgm");
    const elSfx = document.getElementById("cfg-vol-sfx");
    const elAmbient = document.getElementById("cfg-vol-ambient");

    const valMaster = document.getElementById("cfg-vol-master-val");
    const valBgm = document.getElementById("cfg-vol-bgm-val");
    const valSfx = document.getElementById("cfg-vol-sfx-val");
    const valAmbient = document.getElementById("cfg-vol-ambient-val");

    const muteAll = document.getElementById("cfg-mute-all");
    const muteBgm = document.getElementById("cfg-mute-bgm");
    const muteSfx = document.getElementById("cfg-mute-sfx");
    const muteAmbient = document.getElementById("cfg-mute-ambient");

    const setMuteBtnState = (btn, muted) => {
      if (!btn) return;
      btn.classList.toggle("is-muted", Boolean(muted));
      btn.setAttribute("aria-pressed", muted ? "true" : "false");
      btn.textContent = muted ? "Mudo" : "Ativo";
    };

    const syncUi = () => {
      const audio = window.WitcherAudio;
      if (!audio?.getSettings) return;
      const s = audio.getSettings();
      if (elMaster) elMaster.value = String(s.master);
      if (elBgm) elBgm.value = String(s.bgm);
      if (elSfx) elSfx.value = String(s.sfx);
      if (elAmbient) elAmbient.value = String(s.ambient);

      if (valMaster) valMaster.textContent = `${s.master}%`;
      if (valBgm) valBgm.textContent = `${s.bgm}%`;
      if (valSfx) valSfx.textContent = `${s.sfx}%`;
      if (valAmbient) valAmbient.textContent = `${s.ambient}%`;

      setMuteBtnState(muteAll, s.muted);
      setMuteBtnState(muteBgm, s.muted || s.mutedChannels?.bgm);
      setMuteBtnState(muteSfx, s.muted || s.mutedChannels?.sfx);
      setMuteBtnState(muteAmbient, s.muted || s.mutedChannels?.ambient);
    };

    elMaster?.addEventListener("input", (e) => {
      window.WitcherAudio?.setMasterVolume?.(e.target.value);
      syncUi();
    });
    elBgm?.addEventListener("input", (e) => {
      window.WitcherAudio?.setChannelVolume?.("bgm", e.target.value);
      syncUi();
    });
    elSfx?.addEventListener("input", (e) => {
      window.WitcherAudio?.setChannelVolume?.("sfx", e.target.value);
      syncUi();
    });
    elSfx?.addEventListener("change", () => {
      window.WitcherAudio?.playSfx?.("ui_click", 0);
    });
    elAmbient?.addEventListener("input", (e) => {
      window.WitcherAudio?.setChannelVolume?.("ambient", e.target.value);
      syncUi();
    });

    muteAll?.addEventListener("click", () => {
      window.WitcherAudio?.toggleMute?.();
      syncUi();
    });
    muteBgm?.addEventListener("click", () => {
      const s = window.WitcherAudio?.getSettings?.();
      if (!s) return;
      window.WitcherAudio?.setChannelMuted?.("bgm", !s.mutedChannels?.bgm);
      syncUi();
    });
    muteSfx?.addEventListener("click", () => {
      const s = window.WitcherAudio?.getSettings?.();
      if (!s) return;
      window.WitcherAudio?.setChannelMuted?.("sfx", !s.mutedChannels?.sfx);
      syncUi();
    });
    muteAmbient?.addEventListener("click", () => {
      const s = window.WitcherAudio?.getSettings?.();
      if (!s) return;
      window.WitcherAudio?.setChannelMuted?.("ambient", !s.mutedChannels?.ambient);
      syncUi();
    });

    window.addEventListener("witcher_audio_settings_changed", syncUi);
    syncUi();
  }

  setupProceduralAtmosphere() {
    const ctx = this.audioCtx;
    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = 0.0001;
    this.masterGain.connect(ctx.destination);

    // 1. Simulação de Vento Uivante com Ruído Branco Filtrado por BiquadFilterNode
    const bufferSize = ctx.sampleRate * 2;
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      output[i] = Math.random() * 2 - 1;
    }

    const whiteNoise = ctx.createBufferSource();
    whiteNoise.buffer = noiseBuffer;
    whiteNoise.loop = true;

    // Filtro Passa-Baixa Dinâmico (Simula rajadas de vento frio)
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = "lowpass";
    windFilter.frequency.value = 320;
    windFilter.Q.value = 3.5;

    // LFO para modular a frequência de corte do filtro simulando oscilação do vento
    const windLFO = ctx.createOscillator();
    windLFO.frequency.value = 0.18; // 0.18 Hz (respiração lenta do vento)
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 180;
    windLFO.connect(lfoGain);
    lfoGain.connect(windFilter.frequency);

    const windGain = ctx.createGain();
    windGain.gain.value = 0.18;

    whiteNoise.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(this.masterGain);

    whiteNoise.start();
    windLFO.start();

    // 2. Bordão Medieval em Quinta Justa (Ré e Lá / D2 e A2)
    // D2 = 73.42 Hz, A2 = 110.00 Hz
    const oscD = ctx.createOscillator();
    oscD.type = "sine";
    oscD.frequency.value = 73.42;

    const oscA = ctx.createOscillator();
    oscA.type = "sine";
    oscA.frequency.value = 110.00;

    const droneGain = ctx.createGain();
    droneGain.gain.value = 0.14;

    oscD.connect(droneGain);
    oscA.connect(droneGain);
    droneGain.connect(this.masterGain);

    oscD.start();
    oscA.start();
  }

  fadeAmbientAudio() {
    if (this.masterGain && this.audioCtx) {
      this.masterGain.gain.setTargetAtTime(0.0001, this.audioCtx.currentTime, 0.8);
    }
  }

  _computeHeroStatRank(pct) {
    if (pct >= 92) return { rank: "SSS", cls: "rank-sss", pips: 5 };
    if (pct >= 80) return { rank: "SS", cls: "rank-ss", pips: 5 };
    if (pct >= 66) return { rank: "S", cls: "rank-s", pips: 4 };
    if (pct >= 50) return { rank: "A", cls: "rank-a", pips: 3 };
    if (pct >= 34) return { rank: "B", cls: "rank-b", pips: 2 };
    if (pct >= 18) return { rank: "C", cls: "rank-c", pips: 2 };
    return { rank: "D", cls: "rank-d", pips: 1 };
  }

  _extractHeroCompareStats(h) {
    const st = h?.lv1Stats || {};
    const attack = Number(st.attack ?? h?.attack ?? h?.base_attack ?? 32);
    return {
      hp: Number(st.hp ?? h?.hp ?? h?.base_hp ?? 220),
      attack,
      magicAttack: Number(st.magicAttack ?? st.magic_attack ?? h?.magic_attack ?? Math.round(attack * 0.5)),
      defense: Number(st.defense ?? h?.defense ?? h?.base_defense ?? 14),
      speed: Math.round(Number(st.speed ?? h?.move_speed ?? h?.speed ?? h?.base_speed ?? 125))
    };
  }

  updateHeroShowcase(h) {
    if (!h) return;
    const spriteKey = h.sprite_key || h.sprite || h.id;
    const portraitEl = document.getElementById("showcase-portrait-img");
    if (portraitEl) {
      portraitEl.src = `/assets/portraits/${spriteKey}_bust.png`;
      portraitEl.onerror = () => { portraitEl.src = `/sprites_padronizados/${spriteKey}.png`; };
    }

    const nameEl = document.getElementById("showcase-hero-name");
    if (nameEl) nameEl.textContent = h.name;

    const titleEl = document.getElementById("showcase-hero-title");
    if (titleEl) titleEl.textContent = h.title || "";

    const lvPillEl = document.getElementById("showcase-level-pill");
    if (lvPillEl) {
      const lv = Number(h.charLevel || 1);
      if (h.isLocked) lvPillEl.textContent = "Bloqueado • Gaunter O'Dimm";
      else if (h.hasCharacter && Number(h.charOrder) === 0) lvPillEl.textContent = `Último usado • Nv. ${lv}`;
      else lvPillEl.textContent = `Nv. ${lv}`;
    }

    const pillsEl = document.getElementById("showcase-role-pills");
    if (pillsEl) {
      const role1 = String(h.archetype || "Herói").trim();
      const role2 = String(h.subclass || "").trim();
      const combined = (role2 && role2.toLowerCase() !== role1.toLowerCase()) ? `${role1} • ${role2}` : role1;
      pillsEl.innerHTML = `<span class="tw3-role-pill">${escapeHtml(combined)}</span>`;
    }

    const passiveModesEl = document.getElementById("showcase-passive-modes");
    if (passiveModesEl) {
      const heroIdKey = String(h.id || "").toLowerCase();
      const passiveText = (typeof HERO_PASSIVE_SUMMARIES !== "undefined" && HERO_PASSIVE_SUMMARIES[heroIdKey])
        ? HERO_PASSIVE_SUMMARIES[heroIdKey]
        : (h.description || "Especialista versátil em combate pelo Continente.");
      const stances = typeof getHeroBothStances === "function" ? getHeroBothStances(h.id) : null;
      const modeAName = stances?.mode_a?.name || "";
      const modeBName = stances?.mode_b?.name || "";
      const stanceDesc = (typeof HERO_STANCE_SUMMARIES !== "undefined" && HERO_STANCE_SUMMARIES[heroIdKey]) || null;
      const modesHtml = (modeAName && modeBName && stanceDesc)
        ? `
          <div class="tw3-modes-block">
            <div class="tw3-modes-heading">MODOS DE COMBATE</div>
            <div class="tw3-pm-line"><span class="tw3-pm-label">${escapeHtml(modeAName)}:</span> <span class="tw3-pm-text">${escapeHtml(stanceDesc.a)}</span></div>
            <div class="tw3-pm-line"><span class="tw3-pm-label">${escapeHtml(modeBName)}:</span> <span class="tw3-pm-text">${escapeHtml(stanceDesc.b)}</span></div>
          </div>
        `
        : "";
      passiveModesEl.innerHTML = `
        <div class="tw3-pm-line"><span class="tw3-pm-label">Passiva:</span> <span class="tw3-pm-text">${escapeHtml(passiveText)}</span></div>
        ${modesHtml}
      `;
    }

    const s = this._extractHeroCompareStats(h);
    const bounds = this._heroStatBounds || {
      hp: { min: 180, max: 360 },
      attack: { min: 20, max: 60 },
      magicAttack: { min: 10, max: 60 },
      defense: { min: 10, max: 35 },
      speed: { min: 100, max: 155 }
    };
    const normPct = (key, val) => {
      const b = bounds[key] || { min: 0, max: 100 };
      const span = Math.max(1, b.max - b.min);
      return Math.max(0, Math.min(100, Math.round(((val - b.min) / span) * 100)));
    };

    const attrDefs = [
      { key: "hp", label: "Vida", val: s.hp, svg: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#c8a258" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>` },
      { key: "attack", label: "Ataque Físico", val: s.attack, svg: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#c8a258" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 17.5L3 6V3h3l11.5 11.5"/><path d="M13 19l6-6"/><path d="M16 16l4 4"/></svg>` },
      { key: "magicAttack", label: "Poder Mágico", val: s.magicAttack, svg: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#c8a258" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>` },
      { key: "defense", label: "Defesa", val: s.defense, svg: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#c8a258" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>` },
      { key: "speed", label: "Velocidade", val: s.speed, svg: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#c8a258" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>` }
    ];

    const pcts = attrDefs.map((a) => normPct(a.key, a.val));
    const rankRowsEl = document.getElementById("showcase-rank-rows");
    if (rankRowsEl) {
      rankRowsEl.innerHTML = attrDefs.map((a, idx) => {
        const info = this._computeHeroStatRank(pcts[idx]);
        const pipsHtml = [0, 1, 2, 3, 4].map((pIdx) => `<span class="tw3-pip ${pIdx < info.pips ? "is-on" : ""}"></span>`).join("");
        return `
          <div class="tw3-rank-row">
            <span class="tw3-rank-attr">${a.svg}<span>${a.label}</span></span>
            <span class="tw3-rank-pips">${pipsHtml}</span>
            <span class="tw3-rank-badge ${info.cls}">${info.rank}</span>
          </div>
        `;
      }).join("");
    }

    // Atualiza Gráfico Radar Pentágono (centro 130,110 | raio máximo 80)
    const polyEl = document.getElementById("showcase-radar-polygon");
    const dotsEl = document.getElementById("showcase-radar-dots");
    if (polyEl) {
      const maxPct = Math.max(...pcts);
      const topRankInfo = this._computeHeroStatRank(maxPct);
      const rankStrokeMap = {
        "rank-sss": "#f5d06f",
        "rank-ss": "#e8be63",
        "rank-s": "#d98a3c",
        "rank-a": "#cfd8e3"
      };
      const radarStroke = rankStrokeMap[topRankInfo.cls] || "#e8be63";
      polyEl.setAttribute("stroke", radarStroke);

      const cx = 130;
      const cy = 110;
      const maxR = 80;
      const minR = 16;
      const pts = pcts.map((pct, i) => {
        const ang = -Math.PI / 2 + (i * Math.PI * 2) / 5;
        const r = minR + (maxR - minR) * (pct / 100);
        return [
          Math.round((cx + Math.cos(ang) * r) * 10) / 10,
          Math.round((cy + Math.sin(ang) * r) * 10) / 10
        ];
      });
      polyEl.setAttribute("points", pts.map((p) => p.join(",")).join(" "));
      if (dotsEl) {
        dotsEl.innerHTML = pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.4" fill="${radarStroke}" stroke="#17130f" stroke-width="1"/>`).join("");
      }
    }
  }

  renderHeroesSelection(heroes) {
    const selectScreen = document.getElementById("select-screen");
    const container = document.getElementById("heroes-grid-container");
    const btnConfirm = document.getElementById("btn-confirm-hero");
    const btnBack = document.getElementById("btn-back-to-login");

    container.innerHTML = "";
    selectScreen.classList.remove("hidden");

    // Calcula limites reais min/max entre todos os 26 heróis para escalar Ranks SSS..D e Radar Pentágono
    const allStats = heroes.map((h) => this._extractHeroCompareStats(h));
    const statKeys = ["hp", "attack", "magicAttack", "defense", "speed"];
    this._heroStatBounds = {};
    for (const k of statKeys) {
      const vals = allStats.map((s) => s[k]).filter((v) => Number.isFinite(v));
      this._heroStatBounds[k] = {
        min: vals.length ? Math.min(...vals) : 0,
        max: vals.length ? Math.max(...vals) : 100
      };
    }

    // Layout horizontal estilo Dispatch + filtros no topo
    const unlockedCount = heroes.filter((h) => !h.isLocked).length;
    const lockedCount = heroes.length - unlockedCount;
    const rosterTitle = document.getElementById("roster-header-title");
    if (rosterTitle) rosterTitle.textContent = `HERÓIS (${heroes.length}) • ${unlockedCount} LIBERADOS • ${lockedCount} GAUNTER`;

    if (btnBack) {
      btnBack.onclick = () => {
        selectScreen.classList.add("hidden");
        document.getElementById("auth-screen")?.classList.remove("hidden");
      };
    }

    // Ordena: desbloqueados com personagem criado (último usado primeiro) -> novos desbloqueados -> bloqueados (Gaunter)
    const sortedHeroes = [...heroes].sort((a, b) => {
      const aLocked = a.isLocked ? 1 : 0;
      const bLocked = b.isLocked ? 1 : 0;
      if (aLocked !== bLocked) return aLocked - bLocked;

      const aHas = a.hasCharacter ? 1 : 0;
      const bHas = b.hasCharacter ? 1 : 0;
      if (aHas !== bHas) return bHas - aHas;

      if (aHas && bHas) {
        const ao = Number.isFinite(Number(a.charOrder)) ? Number(a.charOrder) : 999999;
        const bo = Number.isFinite(Number(b.charOrder)) ? Number(b.charOrder) : 999999;
        if (ao !== bo) return ao - bo;
      }
      return String(a.name).localeCompare(String(b.name));
    });
    this._heroSelectFilter = this._heroSelectFilter || "all";

    const filterMount = document.getElementById("hero-filter-bar-mount");
    const filterBar = document.createElement("div");
    filterBar.className = "hero-select-filters";
    const lockOpenSvg = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#c8a258" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/></svg>`;
    const lockClosedSvg = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#c8a258" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>`;
    const filters = [
      { key: "all", html: `Todos (${heroes.length})` },
      { key: "unlocked", html: `${lockOpenSvg}<span>Desbloqueados (${unlockedCount})</span>` },
      { key: "locked", html: `${lockClosedSvg}<span>Gaunter (${lockedCount})</span>` }
    ];

    const gridWrap = container;

    const selectHeroCard = (h, cardEl) => {
      gridWrap.querySelectorAll(".hero-card").forEach((c) => c.classList.remove("selected"));
      if (cardEl) cardEl.classList.add("selected");
      this.selectedHeroId = h.id;
      this.currentHero = h;
      this.updateHeroShowcase(h);
      if (btnConfirm) {
        const textSpan = btnConfirm.querySelector(".btn-text");
        const lvNum = Number(h.charLevel || 1);
        if (h.isLocked) {
          btnConfirm.disabled = true;
          btnConfirm.style.opacity = "0.55";
          if (textSpan) textSpan.textContent = "DESBLOQUEIE COM GAUNTER O'DIMM";
        } else {
          btnConfirm.disabled = false;
          btnConfirm.style.opacity = "1";
          if (textSpan) textSpan.textContent = `ENTRAR NO CONTINENTE — ${String(h.name || "").toUpperCase()} (NV. ${lvNum})`;
        }
      }
    };

    const renderGrid = () => {
      gridWrap.innerHTML = "";
      const visible = sortedHeroes.filter((h) => {
        if (this._heroSelectFilter === "unlocked") return !h.isLocked;
        if (this._heroSelectFilter === "locked") return Boolean(h.isLocked);
        return true;
      });
      let firstUnlockedCard = null;
      let firstUnlockedHero = null;

      visible.forEach((h) => {
        const card = document.createElement("div");
        card.className = `hero-card tw3-dispatch-card${h.isLocked ? " hero-card-locked" : ""}`;
        card.dataset.heroId = h.id;

        const spriteKey = encodeURIComponent(h.sprite_key || h.sprite || h.id || "geralt");
        const portraitSrc = `/assets/portraits/${spriteKey}_bust.png`;
        const fallbackSrc = `/sprites_padronizados/${spriteKey}.png`;
        const isLastUsed = Boolean(!h.isLocked && h.hasCharacter && Number(h.charOrder) === 0);
        const lvNum = Number(h.charLevel || 1);

        card.innerHTML = `
          <span class="tw3-card-lv-badge ${h.isLocked ? "is-locked" : ""}">${h.isLocked ? lockClosedSvg : `Nv. ${lvNum}`}</span>
          ${isLastUsed ? `<span class="tw3-card-last-dot" title="Último Jogado"></span>` : ""}
          <div class="tw3-card-portrait">
            <img src="${portraitSrc}" data-fallback="${fallbackSrc}" alt="${escapeHtml(h.name)}">
          </div>
          <div class="tw3-card-plate">
            <span class="tw3-card-name">${escapeHtml(h.name)}</span>
          </div>
        `;

        card.addEventListener("click", () => selectHeroCard(h, card));
        gridWrap.appendChild(card);

        if (!firstUnlockedCard && !h.isLocked) {
          firstUnlockedCard = card;
          firstUnlockedHero = h;
        }
      });

      const defaultHero = firstUnlockedHero || visible[0];
      const defaultCard = firstUnlockedCard || gridWrap.querySelector(".hero-card");
      if (defaultHero && defaultCard) {
        selectHeroCard(defaultHero, defaultCard);
      }
    };

    filters.forEach((f) => {
      const fBtn = document.createElement("button");
      fBtn.type = "button";
      const updateStyle = () => {
        const active = this._heroSelectFilter === f.key;
        fBtn.className = `hero-filter-btn${active ? " is-active" : ""}`;
      };
      fBtn.innerHTML = f.html;
      updateStyle();
      fBtn.onclick = () => {
        this._heroSelectFilter = f.key;
        filterBar.querySelectorAll("button").forEach((b, idx) => {
          b.className = `hero-filter-btn${filters[idx].key === f.key ? " is-active" : ""}`;
        });
        renderGrid();
      };
      filterBar.appendChild(fBtn);
    });

    if (filterMount) {
      filterMount.innerHTML = "";
      filterMount.appendChild(filterBar);
    } else {
      container.parentElement?.insertBefore(filterBar, container);
    }

    const btnLeft = document.getElementById("roster-scroll-left");
    const btnRight = document.getElementById("roster-scroll-right");
    if (btnLeft) btnLeft.onclick = () => container.scrollBy({ left: -340, behavior: "smooth" });
    if (btnRight) btnRight.onclick = () => container.scrollBy({ left: 340, behavior: "smooth" });
    if (!container._wheelScrollBound) {
      container._wheelScrollBound = true;
      container.addEventListener("wheel", (e) => {
        if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
          e.preventDefault();
          container.scrollLeft += e.deltaY;
        }
      }, { passive: false });
    }
    renderGrid();

    if (btnConfirm) {
      btnConfirm.onclick = () => {
        if (!this.selectedHeroId) return;

        selectScreen.classList.add("hidden");

        // Transição imersiva com tela de carregamento The Witcher com barra
        if (window.WitcherLoading) {
          window.WitcherLoading.show({
            title: "Entrando no Continente...",
            subtitle: `Conectando ao servidor como ${this.currentHero?.name || "Bruxo"} e carregando o mapa...`
          });
        }

        // Timeout de segurança: nunca deixa a tela travada nos 10% se o servidor falhar
        if (this._joinTimeout) clearTimeout(this._joinTimeout);
        this._joinTimeout = setTimeout(() => {
          if (window.WitcherLoading && !document.getElementById("witcher-loading-screen")?.classList.contains("hidden")) {
            window.WitcherLoading.hide();
            selectScreen.classList.remove("hidden");
            btnConfirm.disabled = false;
            btnConfirm.style.opacity = "1";
            const msg = "Tempo limite de resposta do servidor ao carregar o mundo. Tente novamente.";
            if (typeof this.showGameToast === "function") this.showGameToast(`⚠️ ${msg}`, "error");
            else if (typeof this.showAuthError === "function") this.showAuthError(msg);
          }
        }, 60000);

        const urlParams = new URLSearchParams(window.location.search);
        const testMapParam = urlParams.get("testMap") || urlParams.get("map") || undefined;
        const payload = {
          token: this.token || localStorage.getItem("witcher_token"),
          userId: this.userId,
          charName: this.username,
          heroId: this.selectedHeroId,
          testMap: testMapParam
        };

        const emitJoin = () => {
          if (window.__isJoiningGame) return;
          window.__isJoiningGame = true;
          setTimeout(() => { window.__isJoiningGame = false; }, 10000);
          this.socket.emit("join_game", payload);
        };
        if (this.socket.connected) {
          emitJoin();
        } else {
          this.socket.connect();
          this.socket.once("connect", emitJoin);
        }
      };
    }
  }

  setupHotbar(skills, heroId) {
    this.currentSkills = skills;
    if (!this.hotbarItemBindings || Object.keys(this.hotbarItemBindings).length === 0) {
      try {
        const saved = JSON.parse(localStorage.getItem("witcher_quickbar_bindings") || "{}");
        if (saved && typeof saved === "object") this.hotbarItemBindings = saved;
      } catch {}
    }
    this.hotbarItemBindings = this.hotbarItemBindings || {};
    const signsBox = document.getElementById("hud-hotbar-signs");
    if (signsBox) signsBox.innerHTML = "";

    this.currentHeroSkills = skills;
    const rawLvl = Number(this.localPlayerState?.level || 1);
    const maxUnlockedLvl = Number(this.localPlayerState?.flags?.max_unlocked_level || rawLvl);
    const playerLvl = Math.max(rawLvl, maxUnlockedLvl);
    this._lastHotbarLevel = playerLvl;

    // 8 Slots na Roda HUD Medieval (Slots 1 a 8 de Habilidades do Herói)
    for (let slot = 1; slot <= 8; slot++) {
      const slotDiv = document.createElement("div");
      const keyLabel = String(slot);
      slotDiv.id = `slot-${keyLabel}`;
      slotDiv.dataset.slot = slot;

      let sk = null;
      if (slot <= 8) {
        sk = skills.find(s => Number(s.slot) === slot || Number(s.slot_index) === slot);
        if (!sk && slot <= skills.length) {
          sk = skills[slot - 1];
        }
      }

      // Detecta tipo de habilidade para borda e brilho colorido
      let signClass = "type-combat";
      if (sk) {
        const sName = (sk.name || "").toLowerCase();
        if (sName.includes("igni") || sName.includes("fogo")) signClass = "type-igni sign-igni";
        else if (sName.includes("aard") || /\bar\b/.test(sName) || sName.includes("vento")) signClass = "type-aard sign-aard";
        else if (sName.includes("quen") || sName.includes("escudo")) signClass = "type-quen sign-quen";
        else if (sName.includes("yrden") || sName.includes("armadilha") || sName.includes("caos")) signClass = "type-yrden sign-yrden";
        else if (sName.includes("axii") || sName.includes("mente") || sName.includes("veneno")) signClass = "type-axii sign-axii";
        else {
          const defaultSigns = ["type-aard sign-aard", "type-igni sign-igni", "type-yrden sign-yrden", "type-quen sign-quen", "type-axii sign-axii", "type-combat"];
          signClass = defaultSigns[slot - 1] || "type-combat";
        }
      } else if (slot === 7) {
        signClass = "type-potion";
      } else if (slot === 8) {
        signClass = "type-oil";
      } else {
        const defaultSigns = ["type-aard sign-aard", "type-igni sign-igni", "type-yrden sign-yrden", "type-quen sign-quen", "type-axii sign-axii", "type-combat"];
        signClass = defaultSigns[slot - 1] || "type-combat";
      }

      slotDiv.className = `skill-slot tw3-arc-slot tw3-wheel-slot slot-node-${slot} ${signClass}`;

      if (sk) {
        this.hotbarSlotSkillMapping = this.hotbarSlotSkillMapping || {};
        this.hotbarSlotSkillMapping[slot] = sk.slot || sk.slot_index || slot;

        const reqLevel = Number(sk.required_level ?? sk.unlockLevel ?? sk.unlock_level ?? 1);
        const isLocked = Number(playerLvl) < reqLevel;
        const iconSrc = sk.icon_url || `/assets/icons/hud_slot_${keyLabel}.png`;

        if (isLocked) {
          slotDiv.classList.add("skill-slot-locked");
          slotDiv.innerHTML = `
            <div class="skill-icon-img locked-icon-filter"><img src="${escapeHtml(iconSrc)}" alt="${escapeHtml(sk.name)}" data-fallback="/assets/icons/hud_slot_${keyLabel}.png"></div>
            <div class="skill-lock-overlay">
              <span class="lock-icon" style="font-size: 11px;">🔒</span>
            </div>
            <span class="skill-key-badge">${keyLabel}</span>
          `;
          slotDiv.addEventListener("click", () => {
            this.showGameToast(`🔒 Habilidade Bloqueada: ${sk.name} requer Nível ${reqLevel}. (Seu nível: ${playerLvl})`, "warning");
          });
          slotDiv.addEventListener("mouseenter", (e) => {
            this.showFloatingTooltip(e, `${sk.name} [${keyLabel}]`, `🔒 Requer Nível ${reqLevel}`, sk.description || "Habilidade ainda não desbloqueada.");
          });
          slotDiv.addEventListener("mousemove", (e) => {
            this.positionFloatingTooltip(e);
          });
          slotDiv.addEventListener("mouseleave", () => {
            this.hideFloatingTooltip();
          });
        } else {
          slotDiv.innerHTML = `
            <div class="skill-icon-img"><img src="${escapeHtml(iconSrc)}" alt="${escapeHtml(sk.name)}" data-fallback="/assets/icons/hud_slot_${keyLabel}.png"></div>
            <span class="skill-key-badge">${keyLabel}</span>
            <div class="skill-cooldown-overlay hidden" id="cd-${slot}"></div>
          `;
          const fireSkill = (e) => {
            if (e) {
              if (e.type === "touchstart") e.preventDefault();
              e.stopPropagation();
            }
            this.hideFloatingTooltip?.();
            const now = Date.now();
            if (slotDiv._lastFireAt && now - slotDiv._lastFireAt < 180) return;
            slotDiv._lastFireAt = now;
            window.dispatchEvent(new CustomEvent("cast_skill_intent", { detail: { slot, targetSlot: sk.slot || sk.slot_index || slot } }));
          };
          slotDiv.addEventListener("touchstart", fireSkill, { passive: false });
          slotDiv.addEventListener("click", fireSkill);
          const costStr = sk.energy_cost > 0 ? `${sk.energy_cost} Vigor` : "Livre de Vigor";
          const cdStr = `Recarga: ${((sk.cooldown_ms || 1000) / 1000).toFixed(1)}s`;
          slotDiv.addEventListener("mouseenter", (e) => {
            this.showFloatingTooltip(e, `${sk.name} [${keyLabel}]`, `${costStr} • ${cdStr}`, sk.description || "Habilidade de combate / sinal de bruxo.");
          });
          slotDiv.addEventListener("mousemove", (e) => {
            this.positionFloatingTooltip(e);
          });
          slotDiv.addEventListener("mouseleave", () => {
            this.hideFloatingTooltip();
          });
        }
      } else if (slot === 7) {
        slotDiv.innerHTML = `
          <div class="skill-icon-img"><img src="/assets/icons/witcher3/icon_tw3_pocion_001.png" alt="Poção" data-fallback="/assets/icons/hud_slot_7.png"></div>
          <span class="skill-key-badge">7</span>
        `;
        slotDiv.addEventListener("click", () => {
          window.dispatchEvent(new CustomEvent("use_consumable", { detail: { slot: 1 } }));
        });
        slotDiv.addEventListener("mouseenter", (e) => {
          this.showFloatingTooltip(e, "Poção Andorinha [7]", "Consumível Alquímico Rápido", "Regenera vitalidade acelerada ao longo do combate.");
        });
        slotDiv.addEventListener("mousemove", (e) => {
          this.positionFloatingTooltip(e);
        });
        slotDiv.addEventListener("mouseleave", () => {
          this.hideFloatingTooltip();
        });
      } else if (slot === 8) {
        slotDiv.innerHTML = `
          <div class="skill-icon-img"><img src="/assets/icons/witcher3/icon_tw3_aceite_001.png" alt="Óleo" data-fallback="/assets/icons/hud_slot_8.png"></div>
          <span class="skill-key-badge">8</span>
        `;
        slotDiv.addEventListener("click", () => {
          window.dispatchEvent(new CustomEvent("use_consumable", { detail: { slot: 2 } }));
        });
        slotDiv.addEventListener("mouseenter", (e) => {
          this.showFloatingTooltip(e, "Óleo de Lâmina [8]", "Unguento Especializado", "Aumenta o dano de corte das lâminas contra alvos.");
        });
        slotDiv.addEventListener("mousemove", (e) => {
          this.positionFloatingTooltip(e);
        });
        slotDiv.addEventListener("mouseleave", () => {
          this.hideFloatingTooltip();
        });
      } else {
        slotDiv.className = `skill-slot tw3-arc-slot tw3-wheel-slot slot-node-${slot} skill-slot-locked`;
        slotDiv.innerHTML = `
          <div class="skill-lock-overlay">
            <span class="lock-icon" style="font-size: 11px; opacity: 0.7;">🔒</span>
          </div>
          <span class="skill-key-badge">${keyLabel}</span>
        `;
        slotDiv.addEventListener("mouseenter", (e) => {
          this.showFloatingTooltip(e, `Runa Bloqueada [${keyLabel}]`, "🔒 Nível Superior Requerido", "Avance o nível do personagem para desbloquear novas runas.");
        });
        slotDiv.addEventListener("mousemove", (e) => {
          this.positionFloatingTooltip(e);
        });
        slotDiv.addEventListener("mouseleave", () => {
          this.hideFloatingTooltip();
        });
      }

      if (signsBox) signsBox.appendChild(slotDiv);
    }

    this.setupConsumableSlots();
    this.renderSkillsModal(skills);
    this.syncHeroStanceUI(heroId || this.localPlayerState?.heroId || this.selectedHeroId || "geralt", this.currentStanceMode || "mode_a");
  }

  setupConsumableSlots() {
    const bindDrop = (el, slotNum) => {
      if (!el) return;
      el.addEventListener("dragover", (e) => {
        e.preventDefault();
        el.style.transform = "scale(1.15)";
      });
      el.addEventListener("dragleave", () => {
        el.style.transform = "";
      });
      el.addEventListener("drop", (e) => {
        e.preventDefault();
        el.style.transform = "";
        try {
          const itemData = JSON.parse(e.dataTransfer.getData("application/json"));
          if (itemData) this.bindItemToHotbar(slotNum, itemData);
        } catch (err) {
          console.error("Drop err:", err);
        }
      });
    };

    const slotR = document.getElementById("slot-r");
    const slotF = document.getElementById("slot-f");
    const slotT = document.getElementById("slot-t");
    const bindHudCollapse = (btnId, targetId, hideMode = "display") => {
      const btn = document.getElementById(btnId);
      const tgt = document.getElementById(targetId);
      if (!btn || !tgt || btn._boundCollapse) return;
      btn._boundCollapse = true;
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        tgt.dataset.userToggled = "1";
        const collapsed = tgt.classList.toggle("hud-collapsed-hidden");
        if (hideMode === "display") {
          tgt.style.display = collapsed ? "none" : "";
        } else {
          tgt.style.opacity = collapsed ? "0.15" : "";
          tgt.style.pointerEvents = collapsed ? "none" : "";
        }
        btn.textContent = collapsed ? "+" : "−";
      });
    };
    bindHudCollapse("btn-toggle-minimap", "minimap-collapse-body");
    bindHudCollapse("btn-toggle-quest-tracker", "mini-quest-scroll-list");
    bindHudCollapse("btn-toggle-quick-shortcuts", "quick-shortcuts-body");
    // No mobile, inicia Missões Ativas recolhida por padrão (expande ao tocar no botão ou cabeçalho)
    const qtHeader = document.getElementById("btn-toggle-quest-tracker")?.parentElement;
    if (qtHeader && !qtHeader._boundHeaderToggle) {
      qtHeader._boundHeaderToggle = true;
      qtHeader.style.cursor = "pointer";
      qtHeader.addEventListener("click", (e) => {
        if (e.target?.id === "btn-toggle-quest-tracker") return;
        document.getElementById("btn-toggle-quest-tracker")?.click();
      });
    }
    if (document.body.classList.contains("is-mobile-ui") || window.matchMedia?.("(pointer: coarse)")?.matches || window.innerWidth <= 820 || window.innerHeight <= 600) {
      const qList = document.getElementById("mini-quest-scroll-list");
      const qBtn = document.getElementById("btn-toggle-quest-tracker");
      if (qList && !qList.classList.contains("hud-collapsed-hidden")) {
        qList.classList.add("hud-collapsed-hidden");
        qList.style.display = "none";
        if (qBtn) qBtn.textContent = "+";
      }
    }
    const btnTopHud = document.getElementById("btn-toggle-player-hud");
    if (btnTopHud && !btnTopHud._boundCollapse) {
      btnTopHud._boundCollapse = true;
      btnTopHud.addEventListener("click", (e) => {
        e.stopPropagation();
        const svg = btnTopHud.parentElement?.querySelector(".fantasy-hud-bars-layer");
        const frame = btnTopHud.parentElement?.querySelector(".fantasy-hud-frame-img");
        const effects = document.getElementById("hud-status-effects");
        const collapsed = btnTopHud.classList.toggle("is-collapsed");
        [svg, frame, effects].forEach((el) => { if (el) el.style.display = collapsed ? "none" : ""; });
        btnTopHud.textContent = collapsed ? "+" : "−";
      });
    }

    const btnMobileConfig = document.getElementById("btn-mobile-config");
    if (btnMobileConfig && !btnMobileConfig._boundCfg) {
      btnMobileConfig._boundCfg = true;
      btnMobileConfig.addEventListener("click", () => {
        document.getElementById("btn-menu-config")?.click();
      });
    }
    const bindMobProxy = (mobId, targetId) => {
      const el = document.getElementById(mobId);
      if (el && !el._boundMob) {
        el._boundMob = true;
        el.addEventListener("click", () => document.getElementById(targetId)?.click());
      }
    };
    bindMobProxy("mob-nav-menu", "btn-mobile-toggle-menus");
    bindMobProxy("mob-nav-inv", "btn-menu-inv");
    bindMobProxy("mob-nav-quests", "btn-menu-quests");
    bindMobProxy("mob-nav-chat", "btn-mobile-chat-open");
    bindMobProxy("mob-nav-map", "btn-menu-map");
    bindMobProxy("mob-nav-config", "btn-menu-config");
    bindMobProxy("mob-btn-switch-hero", "btn-switch-hero");

    const btnMobAuto = document.getElementById("btn-mobile-auto-combat");
    if (btnMobAuto && !btnMobAuto._boundMob) {
      btnMobAuto._boundMob = true;
      btnMobAuto.addEventListener("click", () => {
        window.dispatchEvent(new CustomEvent("toggle_mobile_auto_combat"));
      });
      window.addEventListener("mobile_auto_combat_state", (ev) => {
        btnMobAuto.classList.toggle("active", Boolean(ev.detail?.active));
      });
    }

    const btnMobBasicAtk = document.getElementById("btn-mobile-basic-attack");
    if (btnMobBasicAtk && !btnMobBasicAtk._boundMob) {
      btnMobBasicAtk._boundMob = true;
      const fireBasic = (e) => {
        if (e.type === "touchstart") e.preventDefault();
        window.dispatchEvent(new CustomEvent("cast_skill_intent", { detail: { slot: 1, targetSlot: 1 } }));
      };
      btnMobBasicAtk.addEventListener("touchstart", fireBasic, { passive: false });
      btnMobBasicAtk.addEventListener("click", fireBasic);
    }
    // Impede que cliques/toques em botões, painéis e modais da HUD vazem para o canvas do mapa
    const hudRoot = document.getElementById("hud-overlay");
    if (hudRoot && !hudRoot._boundStopLeak) {
      hudRoot._boundStopLeak = true;
      const stopUiLeak = (ev) => {
        const t = ev.target;
        if (!t || t === hudRoot || t.id === "witcher-vignette-overlay") return;
        if (t.tagName !== "CANVAS") {
          ev.stopPropagation();
        }
      };
      ["pointerdown", "mousedown", "touchstart"].forEach((evName) => {
        hudRoot.addEventListener(evName, stopUiLeak, false);
      });
    }
    const slotBag = document.getElementById("slot-bag");
    const slotUrsulla = document.getElementById("slot-ursulla-charm");
    if (slotUrsulla) {
      slotUrsulla.onclick = () => {
        this.socket?.emit("ursulla_charm_monster");
      };
    }

    bindDrop(slotR, 7);
    bindDrop(slotF, 8);
    bindDrop(slotT, 9);

    if (slotR) {
      const bound7 = this.hotbarItemBindings[7];
      if (bound7) {
        slotR.title = `${bound7.name} [Tecla R / 7]\nItem Consumível Vinculado`;
        this.applyItemIconToSlot(slotR, bound7.icon_url || bound7.icon, "/assets/icons/witcher3/icon_tw3_pocion_001.png", 28);
      }
      slotR.onclick = () => {
        if (this.hotbarItemBindings[7]) this.useBoundItem(7, this.hotbarItemBindings[7]);
        else window.dispatchEvent(new CustomEvent("quick_potion_intent"));
      };
    }

    if (slotF) {
      const bound8 = this.hotbarItemBindings[8];
      if (bound8) {
        slotF.title = `${bound8.name} [Tecla F / 8]\nItem Consumível Vinculado`;
        this.applyItemIconToSlot(slotF, bound8.icon_url || bound8.icon, "/assets/icons/witcher3/icon_tw3_aceite_001.png", 28);
      }
      slotF.onclick = () => {
        if (this.hotbarItemBindings[8]) this.useBoundItem(8, this.hotbarItemBindings[8]);
        else window.dispatchEvent(new CustomEvent("quick_potion_intent"));
      };
    }

    if (slotT) {
      const bound9 = this.hotbarItemBindings[9];
      if (bound9) {
        slotT.title = `${bound9.name} [Tecla T / 9]\nItem Consumível Vinculado`;
        this.applyItemIconToSlot(slotT, bound9.icon_url || bound9.icon, "/assets/icons/witcher3/icon_tw3_pocion_001.png", 28);
      }
      slotT.onclick = () => {
        if (this.hotbarItemBindings[9]) this.useBoundItem(9, this.hotbarItemBindings[9]);
        else window.dispatchEvent(new CustomEvent("quick_potion_intent"));
      };
    }

    if (slotBag) {
      slotBag.onclick = () => {
        window.dispatchEvent(new CustomEvent("toggle_inventory_intent"));
      };
    }
  }

  updateConsumableQuantities() {
    if (!this.inventory) return;
    const inv = this.inventory || [];
    const formatQuickSlotEmpty = (slotEl, qtyEl, title) => {
      if (qtyEl) {
        qtyEl.innerText = "";
        qtyEl.style.display = "none";
      }
      if (slotEl) {
        slotEl.title = title;
        const circle = slotEl.querySelector(".consumable-icon-circle");
        if (circle) circle.innerHTML = "";
      }
    };
    const slotMeta = {
      7: { title: "Atalho Rápido 1 [Tecla R] — Arraste ou atribua um consumível", qtyId: "consumable-qty-r", slotId: "slot-r" },
      8: { title: "Atalho Rápido 2 [Tecla F] — Arraste ou atribua um consumível", qtyId: "consumable-qty-f", slotId: "slot-f" },
      9: { title: "Atalho Rápido 3 [Tecla T] — Arraste ou atribua um consumível", qtyId: "consumable-qty-t", slotId: "slot-t" }
    };
    this.hotbarItemBindings = this.hotbarItemBindings || {};
    for (const sl of [7, 8, 9]) {
      const bound = this.hotbarItemBindings[sl];
      const meta = slotMeta[sl];
      const qtyEl = document.getElementById(meta.qtyId);
      const slotEl = document.getElementById(meta.slotId);
      if (bound) {
        const totalBoundQty = inv
          .filter((i) => i.item_id === bound.item_id)
          .reduce((acc, i) => acc + Number(i.quantity || 0), 0);
        if (totalBoundQty <= 0) {
          delete this.hotbarItemBindings[sl];
          try { localStorage.setItem("witcher_quickbar_bindings", JSON.stringify(this.hotbarItemBindings)); } catch {}
          formatQuickSlotEmpty(slotEl, qtyEl, meta.title);
        } else {
          bound.quantity = totalBoundQty;
          if (qtyEl) {
            qtyEl.innerText = String(totalBoundQty);
            qtyEl.style.display = "";
          }
        }
      } else {
        formatQuickSlotEmpty(slotEl, qtyEl, meta.title);
      }
    }
  }

  showCombatNotice(title, desc, color = "#ecc94b", allowHtml = false) {
    let notice = document.getElementById("hud-combat-notice");
    if (!notice) {
      notice = document.createElement("div");
      notice.id = "hud-combat-notice";
      notice.style.position = "fixed";
      notice.style.top = "115px";
      notice.style.left = "50%";
      notice.style.transform = "translateX(-50%)";
      notice.style.background = "linear-gradient(180deg, rgba(22, 18, 14, 0.96), rgba(10, 8, 6, 0.98))";
      notice.style.border = "1px solid #785a28";
      notice.style.boxShadow = "0 6px 24px rgba(0, 0, 0, 0.85), 0 0 12px rgba(200, 150, 40, 0.35)";
      notice.style.padding = "10px 24px";
      notice.style.borderRadius = "4px";
      notice.style.zIndex = "9999";
      notice.style.pointerEvents = "none";
      notice.style.textAlign = "center";
      notice.style.transition = "opacity 0.25s ease, transform 0.25s ease";
      notice.style.opacity = "0";
      document.body.appendChild(notice);
    }
    notice.innerHTML = `
      <div style="font-family: 'Cinzel', serif; font-size: 13px; font-weight: bold; color: ${escapeHtml(color)}; letter-spacing: 1px; text-transform: uppercase;">${escapeHtml(title)}</div>
      <div style="font-family: 'Inter', 'MedievalSharp', sans-serif; font-size: 12px; color: #f0e6d2; margin-top: 4px; font-weight: 700;">${allowHtml ? desc : escapeHtml(desc)}</div>
    `;
    notice.style.opacity = "1";
    notice.style.transform = "translateX(-50%) translateY(0)";

    if (this._combatNoticeTimer) clearTimeout(this._combatNoticeTimer);
    this._combatNoticeTimer = setTimeout(() => {
      if (notice) {
        notice.style.opacity = "0";
        notice.style.transform = "translateX(-50%) translateY(-10px)";
      }
    }, 2400);
  }

  setupHotbarCollapse() {
    const hotbar = document.getElementById("tw3-hotbar");
    const toggleBtn = document.getElementById("btn-toggle-hotbar");
    if (toggleBtn) toggleBtn.remove();
    if (!hotbar) return;
    hotbar.classList.remove("collapsed");

    window.addEventListener("player_entered_combat", () => {
      hotbar.classList.add("in-combat");
    });
    window.addEventListener("player_left_combat", () => {
      hotbar.classList.remove("in-combat");
    });
  }

  syncHeroStanceUI(heroId, stanceMode = null) {
    const cleanHero = String(heroId || this.localPlayerState?.heroId || this.localPlayerState?.sprite || this.selectedHeroId || "geralt").toLowerCase();
    const isWitcher = ["geralt", "lambert", "eskel"].includes(cleanHero);
    const both = getHeroBothStances(cleanHero);
    const activeKey = (stanceMode === "mode_b" || stanceMode === "silver" || stanceMode === "strong") ? "mode_b" : "mode_a";
    this.currentStanceMode = activeKey;
    this.currentSword = activeKey === "mode_b" ? "silver" : "steel";
    this.currentStance = activeKey === "mode_b" ? "strong" : "agile";

    const witcherSwordsGroup = document.getElementById("group-witcher-swords");
    const combatStancesGroup = document.getElementById("group-combat-stances");
    if (isWitcher) {
      witcherSwordsGroup?.classList.remove("hidden");
      combatStancesGroup?.classList.add("hidden");
    } else {
      witcherSwordsGroup?.classList.add("hidden");
      combatStancesGroup?.classList.remove("hidden");
    }

    const bindBtnMeta = (btn, cfg, isActive) => {
      if (!btn || !cfg) return;
      btn.classList.toggle("active", isActive);
      const iconEl = btn.querySelector(".sword-icon");
      const nameEl = btn.querySelector(".sword-name");
      if (iconEl) {
        const isModeB = btn.dataset.sword === "silver" || btn.dataset.stance === "strong";
        iconEl.innerHTML = isModeB
          ? `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2l2.5 5 5.5.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9 5.5-.8Z"/></svg>`
          : `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 17.5 3 6V3h3l11.5 11.5"/><path d="m13 19 6-6"/><path d="m16 16 4 4"/></svg>`;
      }
      if (nameEl) nameEl.textContent = cfg.shortLabel;
      const sPro = cfg.summaryPro || cfg.pro || cfg.desc || "";
      const sContra = cfg.summaryContra || cfg.contra || "";
      btn.title = `${cfg.name} [Tecla Z]\n${sPro}${sContra ? ` / ${sContra}` : ""}`;
      btn.onmouseenter = (e) => {
        const bodyHtml = `
          <div style="margin-top:4px;line-height:1.35;font-weight:700;">
            <span style="color:#68d391;"><b>${escapeHtml(sPro)}</b></span>${sContra ? ` <span style="color:#9ca3af;">/</span> <span style="color:#fc8181;"><b>${escapeHtml(sContra)}</b></span>` : ""}
          </div>
        `;
        this.showFloatingTooltip(e, `${cfg.icon} ${cfg.name} [Z]`, isActive ? "Modo Ativo (20s)" : "Clique ou [Z] para alternar (20s)", bodyHtml, { html: true });
      };
      btn.onmousemove = (e) => this.positionFloatingTooltip(e);
      btn.onmouseleave = () => this.hideFloatingTooltip();
    };

    bindBtnMeta(document.getElementById("btn-sword-steel"), both.mode_a, activeKey === "mode_a");
    bindBtnMeta(document.getElementById("btn-sword-silver"), both.mode_b, activeKey === "mode_b");
    bindBtnMeta(document.getElementById("btn-stance-agile"), both.mode_a, activeKey === "mode_a");
    bindBtnMeta(document.getElementById("btn-stance-strong"), both.mode_b, activeKey === "mode_b");
  }

  setupSwordToggle() {
    this.currentStanceMode = "mode_a";
    this.currentSword = "steel";
    this.currentStance = "agile";
    this._lastStanceToggleMs = 0;

    const steelBtn = document.getElementById("btn-sword-steel");
    const silverBtn = document.getElementById("btn-sword-silver");
    const agileBtn = document.getElementById("btn-stance-agile");
    const strongBtn = document.getElementById("btn-stance-strong");

    const activateHeroMode = (targetMode, interactive = true) => {
      const now = Date.now();
      const cdUntil = Number(this._stanceCooldownUntil || 0);
      if (interactive && now < cdUntil) {
        const rem = Math.ceil((cdUntil - now) / 1000);
        this.showGameToast(`⏳ Aguarde ${rem}s para alternar de modo novamente.`, "info");
        return;
      }
      if (interactive) {
        this._lastStanceToggleMs = now;
        this._startStanceCooldownTimer?.(20000);
      }

      const heroKey = String(this.localPlayerState?.heroId || this.localPlayerState?.sprite || this.selectedHeroId || "geralt").toLowerCase();
      const normalized = (targetMode === "mode_b" || targetMode === "silver" || targetMode === "strong") ? "mode_b" : "mode_a";
      const cfg = getHeroStanceConfig(heroKey, normalized);

      if (interactive) {
        if (this.socket) {
          this.socket.emit("player_toggle_stance", { stance: normalized });
        }
        return;
      }

      this.syncHeroStanceUI(heroKey, normalized);
      if (this.localPlayerState) {
        this.localPlayerState.activeStance = normalized;
      }

      window.dispatchEvent(new CustomEvent("combat_stance_toggled", {
        detail: { stance: normalized, heroId: heroKey, config: cfg }
      }));
      if (["geralt", "lambert", "eskel"].includes(heroKey)) {
        window.dispatchEvent(new CustomEvent("sword_toggled", {
          detail: { sword: normalized === "mode_b" ? "silver" : "steel", stance: normalized, config: cfg }
        }));
      }
    };

    const handleBtnClick = (desiredMode) => {
      if (window.innerWidth <= 820 || this.currentStanceMode === desiredMode) {
        activateHeroMode(this.currentStanceMode === "mode_a" ? "mode_b" : "mode_a", true);
      } else {
        activateHeroMode(desiredMode, true);
      }
    };

    this._startStanceCooldownTimer = (ms = 20000) => {
      const dur = Math.max(0, Number(ms) || 0);
      if (dur <= 0) return;
      this._stanceCooldownUntil = Date.now() + dur;
      if (this._stanceCdInterval) clearInterval(this._stanceCdInterval);
      const btns = ["btn-sword-steel", "btn-sword-silver", "btn-stance-agile", "btn-stance-strong"]
        .map((id) => document.getElementById(id))
        .filter(Boolean);
      const updateTimerUi = () => {
        const remMs = Number(this._stanceCooldownUntil || 0) - Date.now();
        if (remMs <= 0) {
          clearInterval(this._stanceCdInterval);
          this._stanceCdInterval = null;
          this._stanceCooldownUntil = 0;
          const hk = String(this.localPlayerState?.heroId || this.localPlayerState?.sprite || this.selectedHeroId || "geralt").toLowerCase();
          this.syncHeroStanceUI(hk, this.currentStanceMode || "mode_a");
          btns.forEach((b) => { b.style.opacity = ""; });
          return;
        }
        const remSec = Math.ceil(remMs / 1000);
        btns.forEach((b) => {
          b.style.opacity = "0.72";
          const nameEl = b.querySelector(".sword-name");
          if (nameEl) nameEl.textContent = `${remSec}s`;
        });
      };
      updateTimerUi();
      this._stanceCdInterval = setInterval(updateTimerUi, 500);
    };

    this._toggleSwordStance = () => activateHeroMode(this.currentStanceMode === "mode_a" ? "mode_b" : "mode_a", true);
    steelBtn?.addEventListener("click", () => handleBtnClick("mode_a"));
    silverBtn?.addEventListener("click", () => handleBtnClick("mode_b"));
    agileBtn?.addEventListener("click", () => handleBtnClick("mode_a"));
    strongBtn?.addEventListener("click", () => handleBtnClick("mode_b"));
  }

  bindItemToHotbar(slot, itemData) {
    this.hotbarItemBindings = this.hotbarItemBindings || {};
    this.hotbarItemBindings[slot] = itemData;
    try { localStorage.setItem("witcher_quickbar_bindings", JSON.stringify(this.hotbarItemBindings)); } catch {}
    this.setupHotbar(this.currentSkills, this.selectedHeroId);
    this.updateConsumableQuantities?.();
    const keyChar = slot === 7 ? "R" : (slot === 8 ? "F" : "T");
    this.showGameToast?.(`🧪 ${itemData?.name || "Item"} vinculado ao atalho [${keyChar}]!`, "success");
  }

  isBombItem(item) {
    if (!item) return false;
    return String(item.type || "").toLowerCase() === "bomb" || String(item.item_id || "").toLowerCase().startsWith("bomb_");
  }

  triggerItemUseOrBombAim(itemRow, fromHotbar = false) {
    if (!itemRow) return;
    if (this.isBombItem(itemRow)) {
      document.getElementById("modal-inventory")?.classList.add("hidden");
      window.dispatchEvent(new CustomEvent("start_bomb_aim", { detail: itemRow }));
      this.showCombatNotice("💣 MIRA DE BOMBA", `Clique no mapa para lançar ${itemRow.name} (ESC cancela)`, "#f6ad55");
      if (!fromHotbar) this.promptQuickbarShortcut(itemRow);
      return;
    }
    this.socket.emit("use_item", { inventoryId: itemRow.id });
    if (!fromHotbar) this.promptQuickbarShortcut(itemRow);
  }

  promptQuickbarShortcut(itemRow) {
    if (!itemRow || !itemRow.item_id) return;
    const t = String(itemRow.type || "").toLowerCase();
    if (!["consumable", "potion", "elixir", "bomb", "oil"].includes(t)) return;
    this.hotbarItemBindings = this.hotbarItemBindings || {};
    const alreadyBound = Object.values(this.hotbarItemBindings).some((b) => b && b.item_id === itemRow.item_id);
    if (alreadyBound) return;

    let pop = document.getElementById("modal-quickbar-prompt");
    if (!pop) {
      pop = document.createElement("div");
      pop.id = "modal-quickbar-prompt";
      pop.style.cssText = "position:fixed;bottom:110px;left:50%;transform:translateX(-50%);z-index:9998;background:linear-gradient(180deg,#1a140e,#0e0a07);border:2px solid #c89b3c;border-radius:8px;padding:12px 16px;box-shadow:0 8px 28px rgba(0,0,0,0.85);color:#f5ebd6;text-align:center;min-width:280px;";
      document.body.appendChild(pop);
    }
    pop.innerHTML = `
      <div style="font-size:0.82rem;font-weight:700;color:#f6e05e;margin-bottom:4px;">Quer atribuir a algum atalho?</div>
      <div style="font-size:0.72rem;color:#cbd5e0;margin-bottom:10px;">${escapeHtml(itemRow.name || itemRow.item_id)}</div>
      <div style="display:flex;gap:6px;justify-content:center;flex-wrap:wrap;">
        <button type="button" class="qb-pick-btn" data-slot="7" style="padding:5px 10px;background:#2b2116;color:#f6e05e;border:1px solid #c89b3c;border-radius:5px;cursor:pointer;font-weight:700;">[1 / R]</button>
        <button type="button" class="qb-pick-btn" data-slot="8" style="padding:5px 10px;background:#2b2116;color:#f6e05e;border:1px solid #c89b3c;border-radius:5px;cursor:pointer;font-weight:700;">[2 / F]</button>
        <button type="button" class="qb-pick-btn" data-slot="9" style="padding:5px 10px;background:#2b2116;color:#f6e05e;border:1px solid #c89b3c;border-radius:5px;cursor:pointer;font-weight:700;">[3 / T]</button>
        <button type="button" id="qb-pick-dismiss" style="padding:5px 10px;background:#2d3748;color:#cbd5e0;border:none;border-radius:5px;cursor:pointer;">Agora não</button>
      </div>
    `;
    pop.style.display = "block";
    pop.querySelectorAll(".qb-pick-btn").forEach((b) => {
      b.onclick = () => {
        const sl = Number(b.dataset.slot);
        this.hotbarItemBindings[sl] = { ...itemRow };
        this.setupHotbar(this.currentSkills, this.selectedHeroId);
        this.updateConsumableQuantities?.();
        pop.style.display = "none";
        this.showCombatNotice("⚡ Atalho Atribuído", `${itemRow.name} vinculado ao slot ${sl === 7 ? "R" : (sl === 8 ? "F" : "T")}!`, "#68d391");
      };
    });
    pop.querySelector("#qb-pick-dismiss").onclick = () => { pop.style.display = "none"; };
  }

  useBoundItem(slot, boundItem) {
    if (this.socket && boundItem) {
      const liveRow = (this.inventory || []).find((i) => i.id === boundItem.id || i.item_id === boundItem.item_id) || boundItem;
      this.triggerItemUseOrBombAim(liveRow, true);
    }
  }

  openSwitchHeroModal() {
    this.openModal("modal-switch-hero");
    const m = document.getElementById("modal-switch-hero");
    if (m) m.classList.remove("hidden");
    if (this.socket) {
      this.socket.emit("get_player_characters");
    }
  }

  renderSwitchHeroModal(data) {
    const ring = document.getElementById("switch-hero-radial-ring");
    const avatarEl = document.getElementById("switch-hero-selected-avatar");
    const nameEl = document.getElementById("switch-hero-selected-name");
    const classEl = document.getElementById("switch-hero-selected-class");
    const btnConfirm = document.getElementById("btn-confirm-switch-hero");
    if (!ring) return;
    ring.innerHTML = "";

    const characters = data.characters || [];
    const currentHeroId = data.currentHeroId || this.localPlayerState?.heroId || this.selectedHeroId;
    const isGlobalCd = (data.cooldownRemainingMs || 0) > 0 || this.heroSwitchCooldownActive;

    let selectedChar = characters.find(c => c.heroId === currentHeroId) || characters[0];

    const updateCenter = (char) => {
      selectedChar = char;
      const isCurrent = char.heroId === currentHeroId;
      const spKey = encodeURIComponent(char.spriteKey || char.heroId || "geralt");
      if (avatarEl) {
        avatarEl.innerHTML = `<img src="/assets/portraits/${spKey}_bust.png" data-fallback="/sprites_padronizados/${spKey}.png">`;
      }
      if (nameEl) nameEl.textContent = char.heroName;
      if (classEl) classEl.textContent = `${char.archetype || "Guerreiro"} • Nv. ${char.level || 1}`;
      if (btnConfirm) {
        btnConfirm.disabled = isCurrent || isGlobalCd;
        btnConfirm.textContent = isCurrent ? "✓ PERSONAGEM ATUAL" : (isGlobalCd ? "⏳ EM RECARGA..." : "⚔️ JOGAR COM ESTE PERSONAGEM");
        btnConfirm.onclick = () => {
          if (!isCurrent && !isGlobalCd) {
            this.requestHeroSwitch(char.heroId);
          }
        };
      }
    };

    const count = characters.length;
    const centerX = 230;
    const centerY = 220;

    characters.forEach((char, idx) => {
      const node = document.createElement("div");
      const isCurrent = char.heroId === currentHeroId;
      node.className = `radial-hero-node ${isCurrent ? "current" : ""}`;
      node.title = `${char.heroName} (${char.archetype || "Personagem"})\nNível ${char.level || 1}`;

      let x, y;
      if (count > 10) {
        // Layout de anéis duplos concêntricos: anel interno 9 heróis, anel externo 14 heróis
        const innerCount = 9;
        const outerCount = count - innerCount;
        if (idx < innerCount) {
          const radius = 132;
          const angle = (idx * (2 * Math.PI / innerCount)) - (Math.PI / 2);
          x = Math.round(centerX + radius * Math.cos(angle));
          y = Math.round(centerY + radius * Math.sin(angle));
        } else {
          const radius = 196;
          const outerIdx = idx - innerCount;
          const angle = (outerIdx * (2 * Math.PI / outerCount)) - (Math.PI / 2) + (Math.PI / outerCount);
          x = Math.round(centerX + radius * Math.cos(angle));
          y = Math.round(centerY + radius * Math.sin(angle));
        }
      } else {
        const radius = 160;
        const angle = (idx * (2 * Math.PI / count)) - (Math.PI / 2);
        x = Math.round(centerX + radius * Math.cos(angle));
        y = Math.round(centerY + radius * Math.sin(angle));
      }

      node.style.left = `${x}px`;
      node.style.top = `${y}px`;

      const spKey = encodeURIComponent(char.spriteKey || char.heroId || "geralt");
      node.innerHTML = `<img src="/assets/portraits/${spKey}_bust.png" data-fallback="/sprites_padronizados/${spKey}.png">`;

      node.addEventListener("click", () => {
        document.querySelectorAll(".radial-hero-node").forEach(n => n.classList.remove("selected"));
        node.classList.add("selected");
        updateCenter(char);
      });

      if (selectedChar && char.heroId === selectedChar.heroId) {
        node.classList.add("selected");
      }

      ring.appendChild(node);
    });

    if (selectedChar) {
      updateCenter(selectedChar);
    }
  }

  requestHeroSwitch(heroId) {
    if (this.heroSwitchCooldownActive) {
      this.showGameToast("⏳ Aguarde o tempo de recarga de 10 segundos para trocar de personagem novamente.", "warning");
      return;
    }
    if (this.socket) {
      const btn = document.getElementById("btn-switch-hero");
      if (btn) btn.disabled = true;
      if (this._switchHeroTimeout) clearTimeout(this._switchHeroTimeout);
      if (window.WitcherLoading) {
        window.WitcherLoading.show({
          title: "Trocando de Personagem...",
          subtitle: "Carregando spritesheet do herói..."
        });
      }
      this._switchHeroTimeout = setTimeout(() => {
        this._switchHeroTimeout = null;
        if (window.WitcherLoading) window.WitcherLoading.hide();
        const b = document.getElementById("btn-switch-hero");
        if (b) b.disabled = false;
        this.showGameToast("⚠️ O servidor não respondeu à troca de herói. Tente novamente.", "warning");
      }, 30000);
      this.socket.emit("switch_hero_in_game", { heroId });
    }
  }

  startHeroSwitchCooldown(durationMs = 10000) {
    this.heroSwitchCooldownActive = true;
    const btn = document.getElementById("btn-switch-hero");
    const cdTag = document.getElementById("btn-switch-hero-cd");
    if (btn) btn.classList.add("on-cooldown");
    if (cdTag) cdTag.classList.remove("hidden");

    const endTime = Date.now() + durationMs;
    if (this.switchCdInterval) clearInterval(this.switchCdInterval);

    this.switchCdInterval = setInterval(() => {
      const remaining = Math.max(0, endTime - Date.now());
      const secs = Math.ceil(remaining / 1000);
      if (cdTag) cdTag.textContent = `${secs}s`;

      const modalPillVal = document.getElementById("switch-hero-global-cd-val");
      if (modalPillVal) modalPillVal.textContent = `${secs}s`;

      if (remaining <= 0) {
        clearInterval(this.switchCdInterval);
        this.heroSwitchCooldownActive = false;
        if (btn) btn.classList.remove("on-cooldown");
        if (cdTag) cdTag.classList.add("hidden");
        const modalPill = document.getElementById("switch-hero-global-cd");
        if (modalPill) modalPill.classList.add("hidden");

        const actionBtns = document.querySelectorAll(".switch-hero-action-btn:not(.active-badge)");
        actionBtns.forEach(b => {
          b.disabled = false;
          b.textContent = "SELECIONAR PERSONAGEM";
        });
      }
    }, 250);
  }

  renderSkillsModal(skills) {
    const grid = document.getElementById("skills-compact-grid");
    const detailPane = document.getElementById("skill-detail-pane");
    if (!grid || !detailPane) return;
    grid.innerHTML = "";

    const skillList = Array.isArray(skills) ? [...skills] : [];
    if (!this.selectedModalSkill || !skillList.some(s => s.id === this.selectedModalSkill.id)) {
      this.selectedModalSkill = skillList[0];
    }

    skillList.forEach((sk, idx) => {
      const card = document.createElement("div");
      const sName = (sk.name || "").toLowerCase();
      let signClass = "type-combat";
      if (sName.includes("igni") || sName.includes("fogo")) signClass = "type-igni sign-igni";
      else if (sName.includes("aard") || sName.includes("ar") || sName.includes("vento")) signClass = "type-aard sign-aard";
      else if (sName.includes("quen") || sName.includes("escudo")) signClass = "type-quen sign-quen";
      else if (sName.includes("yrden") || sName.includes("armadilha") || sName.includes("caos")) signClass = "type-yrden sign-yrden";
      else if (sName.includes("axii") || sName.includes("mente") || sName.includes("veneno")) signClass = "type-axii sign-axii";

      const isSelected = this.selectedModalSkill && (this.selectedModalSkill.id === sk.id || this.selectedModalSkill.name === sk.name);
      card.className = `skill-compact-card ${signClass} ${isSelected ? "selected" : ""}`;

      const iconUrl = sk.icon_url || `/assets/icons/hud_slot_${idx + 1}.png`;
      card.innerHTML = `
        <div class="skill-card-icon-box">
          <img src="${escapeHtml(iconUrl)}" alt="${escapeHtml(sk.name)}" data-fallback="/assets/icons/hud_slot_1.png">
        </div>
        <div class="skill-card-text">
          <span class="skill-card-name">${escapeHtml(sk.name)}</span>
          <span class="skill-card-req">Nv. ${Number(sk.required_level) || 1} • ${Number(sk.energy_cost) > 0 ? `${Number(sk.energy_cost)} Vigor` : "Livre"}</span>
        </div>
      `;

      card.addEventListener("click", () => {
        document.querySelectorAll(".skill-compact-card").forEach(c => c.classList.remove("selected"));
        card.classList.add("selected");
        this.selectedModalSkill = sk;
        this.renderSkillDetail(sk);
      });

      grid.appendChild(card);
    });

    if (this.selectedModalSkill) {
      this.renderSkillDetail(this.selectedModalSkill);
    }
  }

  renderSkillDetail(sk) {
    const pane = document.getElementById("skill-detail-pane");
    if (!pane || !sk) return;

    const boundSlot = this.getBoundSlotForSkill ? this.getBoundSlotForSkill(sk) : (this.skillBindings?.[sk.id] || (sk.slot || 1));
    const cooldownSec = ((sk.cooldown_ms || 1000) / 1000).toFixed(1);
    const iconUrl = sk.icon_url || "/assets/icons/hud_slot_1.png";

    pane.innerHTML = `
      <div>
        <div class="skill-detail-header">
          <div class="skill-detail-icon-large">
            <img src="${escapeHtml(iconUrl)}" alt="${escapeHtml(sk.name)}" data-fallback="/assets/icons/hud_slot_1.png">
          </div>
          <div class="skill-detail-titles">
            <h3 class="skill-detail-title">${escapeHtml(sk.name)}</h3>
            <span class="skill-detail-req">Requer Nível ${Number(sk.required_level) || 1} • ${Number(sk.energy_cost) > 0 ? `${Number(sk.energy_cost)} Vigor / Caos` : "Livre de Custo"}</span>
          </div>
        </div>

        <div class="skill-detail-stats-row">
          <div class="detail-stat-pill">⏳ Cooldown: <strong>${cooldownSec}s</strong></div>
          <div class="detail-stat-pill">⚡ Custo: <strong>${Number(sk.energy_cost) || 0}</strong></div>
          <div class="detail-stat-pill">🎯 Alcance: <strong>${Number(sk.range_px) || 60}px</strong></div>
        </div>

        <div class="skill-detail-lore">
          <h4 class="detail-subtitle">Descrição da Habilidade</h4>
          <p class="skill-lore-desc">${escapeHtml(sk.description || "Habilidade arcana ou golpe marcial característico dos bruxos e guerreiros do Continente.")}</p>
        </div>

        <div class="skill-detail-hotkey-assign">
          <h4 class="detail-subtitle">Vincular ao Atalho Rápido [1 a 6]:</h4>
          <div class="hotbar-slot-pills">
            ${[1, 2, 3, 4, 5, 6].map(num => `
              <button type="button" class="slot-pill-btn ${boundSlot === num ? "active" : ""}" data-slot="${num}">${num}</button>
            `).join("")}
            <button type="button" class="slot-pill-btn btn-remove-binding" title="Remover do Atalho" style="color: #fc8181;">✕</button>
          </div>
        </div>
      </div>
    `;

    pane.querySelectorAll(".slot-pill-btn[data-slot]").forEach(btn => {
      btn.addEventListener("click", () => {
        const targetSlot = parseInt(btn.dataset.slot, 10);
        this.bindSkillToSlot(sk, targetSlot);
        this.renderSkillsModal(this.currentSkills);
      });
    });

    pane.querySelector(".btn-remove-binding")?.addEventListener("click", () => {
      this.unbindSkill(sk);
      this.renderSkillsModal(this.currentSkills);
    });
  }

  playSkillPreviewGame(skill) {
    const modal = document.getElementById("modal-game-skill-preview");
    if (!modal) return;
    document.getElementById("game-preview-skill-title").textContent = `🎬 Prévia: ${skill.name || 'Habilidade'}`;
    document.getElementById("game-preview-skill-desc").textContent = `${skill.description || 'Habilidade'} (Custo: ${skill.energy_cost || 0} Vigor, CD: ${((skill.cooldown_ms || 1000)/1000).toFixed(1)}s)`;
    
    modal.classList.remove("hidden");

    const canvas = document.getElementById("game-preview-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    let animId = null;
    const startTime = performance.now();
    const duration = 1200;

    const heroKey = (this.selectedHeroId || this.localPlayerState?.sprite || "geralt").toLowerCase();
    const heroImg = new Image();
    heroImg.src = `/sprites_padronizados/${heroKey}.png`;
    const monsterImg = new Image();
    monsterImg.src = "/sprites_padronizados/m_rat_charset.png";

    const frame = (now) => {
      const elapsed = now - startTime;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.imageSmoothingEnabled = false;

      // 1. Arena de Combate Estilo The Witcher
      ctx.fillStyle = "#0c0906";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Grid sutil
      ctx.strokeStyle = "#1b140d";
      ctx.lineWidth = 1;
      for (let x = 0; x < canvas.width; x += 20) {
        ctx.beginPath();
        ctx.moveTo(x, 0); ctx.lineTo(x, canvas.height); ctx.stroke();
      }
      for (let y = 0; y < canvas.height; y += 20) {
        ctx.beginPath();
        ctx.moveTo(0, y); ctx.lineTo(canvas.width, y); ctx.stroke();
      }

      // 2. Posicionamento do Herói e do Monstro
      const cx = canvas.width / 2 - 40;
      const cy = canvas.height / 2 + 15;
      const tx = canvas.width / 2 + 45;
      const ty = cy;

      // Sombras de chão
      ctx.fillStyle = "rgba(0,0,0,0.45)";
      ctx.beginPath(); ctx.ellipse(cx, cy + 18, 16, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(tx, ty + 18, 20, 7, 0, 0, Math.PI * 2); ctx.fill();

      // 3. Animação de Golpe do Herói (lunge ágil de 12px ao desferir golpe)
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
        ctx.drawImage(heroImg, heroCol * heroFw, 2 * heroFh, heroFw, heroFh, hx - 16, cy - 24, 32, 48);
      } else {
        // Fallback visual se a imagem ainda estiver carregando
        ctx.fillStyle = "#2b6cb0";
        ctx.fillRect(hx - 8, cy - 20, 16, 26);
        ctx.fillStyle = "#ecc94b";
        ctx.beginPath(); ctx.arc(hx, cy - 24, 7, 0, Math.PI * 2); ctx.fill();
      }

      // 4. Renderiza Sprite Real do Monstro (Rato: 4x4, 71x58 por frame, virado para a esquerda: Linha 1)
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

      // 5. Efeito Visual Limpo (VFX) de acordo com o tipo de habilidade
      const skName = (skill.name || "").toLowerCase();
      const skId = (skill.id || "").toLowerCase();

      if (elapsed >= 280 && elapsed <= 620) {
        const p = (elapsed - 280) / 340;
        ctx.save();

        if (skName.includes("igni") || skName.includes("fogo") || skId.includes("fire")) {
          // Igni / Fogo
          ctx.strokeStyle = `rgba(255, 120, 20, ${1 - p})`;
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.arc(tx - 4, ty - 8, 20 + p * 8, -Math.PI * 0.4, Math.PI * 0.4);
          ctx.stroke();
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2 + p;
            ctx.fillStyle = i % 2 === 0 ? "#ffdd00" : "#ff4500";
            ctx.fillRect(tx + Math.cos(a) * p * 18, ty - 8 + Math.sin(a) * p * 18, 3, 3);
          }
        } else if (skName.includes("aard") || /\bar\b/.test(skName) || skId.includes("aard")) {
          // Aard / Pulso de Ar
          ctx.strokeStyle = `rgba(180, 230, 255, ${0.9 * (1 - p)})`;
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(hx + 10 + p * 25, ty - 6, 16 + p * 6, -Math.PI * 0.35, Math.PI * 0.35);
          ctx.stroke();
        } else if (skName.includes("quen") || skName.includes("escudo")) {
          // Quen / Barreira Protetora
          ctx.strokeStyle = `rgba(72, 187, 120, ${1 - p})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(hx, cy - 8, 24, 0, Math.PI * 2);
          ctx.stroke();
        } else if (skName.includes("yrden") || skName.includes("armadilha")) {
          // Yrden / Círculo Rúnico
          ctx.strokeStyle = `rgba(180, 100, 255, ${1 - p})`;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.ellipse(tx, ty + 12, 32, 14, 0, 0, Math.PI * 2);
          ctx.stroke();
        } else if (skName.includes("axii") || skName.includes("música") || skName.includes("alaúde")) {
          // Axii / Melodia Encantadora
          for (let i = 0; i < 4; i++) {
            ctx.fillStyle = "#ecc94b";
            ctx.font = "bold 14px serif";
            ctx.fillText("♪", tx - 10 + i * 8, ty - 20 - p * 20);
          }
        } else {
          // Corte de Espada / Ataque Físico Nítido e Limpo (Raio 18px)
          ctx.strokeStyle = `rgba(255, 255, 255, ${1 - p})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(tx - 4, ty - 6, 18, -Math.PI * 0.35, Math.PI * 0.35);
          ctx.stroke();

          ctx.strokeStyle = `rgba(99, 179, 237, ${0.8 * (1 - p)})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(tx - 4, ty - 6, 20, -Math.PI * 0.35, Math.PI * 0.35);
          ctx.stroke();

          // 4 Faíscas compactas de impacto
          for (let i = 0; i < 4; i++) {
            const a = (i / 4) * Math.PI * 2 + p;
            ctx.fillStyle = i % 2 === 0 ? "#ecc94b" : "#63b3ed";
            ctx.fillRect(tx + Math.cos(a) * p * 14, ty - 6 + Math.sin(a) * p * 14, 2, 2);
          }
        }
        ctx.restore();
      }

      // 6. Texto Flutuante de Dano ao Atingir
      if (elapsed >= 300) {
        const floatP = Math.min(1, (elapsed - 300) / 450);
        ctx.fillStyle = "#ecc94b";
        ctx.font = "bold 12px 'Cinzel', serif";
        ctx.fillText("CRÍTICO! -165", tx - 22, ty - 48 - (floatP * 16));
      }

      if (elapsed < duration) {
        animId = requestAnimationFrame(frame);
      }
    };

    animId = requestAnimationFrame(frame);

    const close = () => {
      if (animId) cancelAnimationFrame(animId);
      modal.classList.add("hidden");
    };
    document.getElementById("btn-close-game-preview").onclick = close;
    document.getElementById("btn-dismiss-game-preview").onclick = close;
    document.getElementById("btn-replay-game-preview").onclick = () => this.playSkillPreviewGame(skill);
  }

  bindSkillToSlot(skill, slot) {
    this.skillBindings = this.skillBindings || {};
    this.skillBindings[skill.id] = slot;
    if (this.currentSkills) {
      const sk = this.currentSkills.find(s => s.id === skill.id);
      if (sk) sk.slot = slot;
      this.setupHotbar(this.currentSkills, this.selectedHeroId);
    }
    this.showGameToast(`[Atalhos] Habilidade "${skill.name}" vinculada ao atalho [${slot}] com sucesso!`, "success");
  }

  unbindSkill(skill) {
    this.skillBindings = this.skillBindings || {};
    delete this.skillBindings[skill.id];
    if (this.currentSkills) {
      const sk = this.currentSkills.find(s => s.id === skill.id);
      if (sk) sk.slot = null;
      this.setupHotbar(this.currentSkills, this.selectedHeroId);
    }
    this.showGameToast(`[Atalhos] Habilidade "${skill.name}" removida da barra de atalhos.`, "info");
  }

  triggerCooldownVisual(slot, durationMs) {
    const cdEl = document.getElementById(`cd-${slot}`);
    if (!cdEl) return;

    this._slotCooldownTimers = this._slotCooldownTimers || {};
    if (this._slotCooldownTimers[slot]) {
      clearInterval(this._slotCooldownTimers[slot]);
      this._slotCooldownTimers[slot] = null;
    }

    cdEl.classList.remove("hidden");
    const startTime = Date.now();
    const interval = 100;

    const timer = setInterval(() => {
      const elapsed = Date.now() - startTime;
      const remainingSec = Math.max(0, (durationMs - elapsed) / 1000).toFixed(1);

      if (elapsed >= durationMs) {
        clearInterval(timer);
        if (this._slotCooldownTimers[slot] === timer) this._slotCooldownTimers[slot] = null;
        cdEl.classList.add("hidden");
        cdEl.innerText = "";
      } else {
        cdEl.innerText = remainingSec;
      }
    }, interval);
    this._slotCooldownTimers[slot] = timer;
  }

  updateHUD(player) {
    return this.updatePlayerHUD(player);
  }

  renderHudStatusEffects(effects = [], fromTicker = false) {
    const container = document.getElementById("hud-status-effects");
    if (!container) return;
    if (!fromTicker) {
      this._lastHudEffects = Array.isArray(effects)
        ? effects.map((e) => ({ ...e }))
        : [];
      if (!this._hudEffectsTimer) {
        this._hudEffectsTimer = setInterval(() => {
          if (!Array.isArray(this._lastHudEffects) || this._lastHudEffects.length === 0) return;
          this._lastHudEffects = this._lastHudEffects
            .map((e) => ({ ...e, remainingMs: Math.max(0, Number(e.remainingMs || 0) - 1000) }))
            .filter((e) => e.remainingMs > 0);
          this.renderHudStatusEffects(this._lastHudEffects, true);
        }, 1000);
      }
    }
    const list = (Array.isArray(effects) ? effects : []).filter((e) => Number(e?.remainingMs ?? 1) > 0);
    if (list.length === 0) {
      if (container.childElementCount > 0) container.innerHTML = "";
      return;
    }

    const activeKeys = new Set();
    for (const ef of list) {
      const cls = ef.isDebuff ? "is-debuff" : "is-buff";
      const label = ef.label || ef.name || ef.key || "Efeito";
      const keySlug = String(ef.key || "shield").replace(/[^a-z0-9_]/gi, "");
      const iconUrl = ef.iconUrl || `/assets/icons/status/${keySlug}.svg`;
      const sec = Math.max(1, Math.ceil(Number(ef.remainingMs || 0) / 1000));
      activeKeys.add(keySlug);

      let badge = container.querySelector(`.hud-effect-badge[data-effect-key="${keySlug}"]`);
      if (badge) {
        badge.className = `hud-effect-badge ${cls}`;
        badge.title = `${label} (${sec}s)`;
        const timeEl = badge.querySelector(".hud-effect-time");
        if (timeEl) timeEl.textContent = `${sec}s`;
        const imgEl = badge.querySelector("img");
        if (imgEl && imgEl.getAttribute("src") !== iconUrl) {
          imgEl.setAttribute("src", iconUrl);
        }
      } else {
        badge = document.createElement("span");
        badge.className = `hud-effect-badge ${cls}`;
        badge.dataset.effectKey = keySlug;
        badge.title = `${label} (${sec}s)`;
        const img = document.createElement("img");
        img.src = iconUrl;
        img.alt = label;
        img.style.cssText = "width:20px;height:20px;object-fit:contain;display:block;";
        img.onerror = () => {
          img.onerror = null;
          img.src = "/assets/icons/status/shield.svg";
        };
        const timeSpan = document.createElement("span");
        timeSpan.className = "hud-effect-time";
        timeSpan.textContent = `${sec}s`;
        badge.appendChild(img);
        badge.appendChild(timeSpan);
        container.appendChild(badge);
      }
    }
    container.querySelectorAll(".hud-effect-badge").forEach((el) => {
      if (!activeKeys.has(el.dataset.effectKey)) el.remove();
    });
  }

  syncGmHudButton(isAdmin) {
    const existing = document.getElementById("btn-gm-hud");
    if (!isAdmin) {
      if (existing) existing.remove();
      const panel = document.getElementById("gm-quick-panel");
      if (panel) panel.remove();
      return;
    }
    const lvlEl = document.getElementById("gm-cur-lvl");
    if (lvlEl) lvlEl.textContent = String(this.localPlayerState?.level || 1);
    if (existing) return;
    const hudOverlay = document.getElementById("hud-overlay");
    if (!hudOverlay) return;

    const crownSvg = `<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#c8a258" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 18h20l-2-10-5 4-3-6-3 6-5-4-2 10z"/><path d="M4 21h16"/></svg>`;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.id = "btn-gm-hud";
    btn.className = "tw3-gm-seal-btn";
    btn.innerHTML = `${crownSvg}<span>GM</span>`;
    btn.title = "Painel Rápido GM (Level / Coroas)";
    const gmSlot = document.getElementById("hud-gm-slot");
    if (gmSlot) gmSlot.appendChild(btn);
    else hudOverlay.appendChild(btn);

    const panel = document.createElement("div");
    panel.id = "gm-quick-panel";
    panel.className = "hidden";
    panel.style.cssText = "position:fixed;top:calc(46px + env(safe-area-inset-top));left:calc(96px + env(safe-area-inset-left));z-index:86;width:220px;padding:10px;background:rgba(14,12,10,0.95);border:1px solid #7d6338;border-radius:3px;color:#f0e6d2;font-size:0.75rem;pointer-events:auto;box-shadow:0 8px 24px rgba(0,0,0,0.9);";
    panel.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;border-bottom:1px solid rgba(125,99,56,0.4);padding-bottom:4px;">
        <b style="display:inline-flex;align-items:center;gap:5px;color:#d9b86c;font-family:'Cinzel',serif;">${crownSvg}<span>Controle GM</span></b>
        <button type="button" id="gm-panel-close" style="background:none;border:none;color:#c8a258;cursor:pointer;font-weight:900;">✕</button>
      </div>
      <div style="margin-bottom:8px;">
        <div style="margin-bottom:4px;color:#cbd5e1;">Level: <b id="gm-cur-lvl" style="color:#ffd700;">1</b></div>
        <div style="display:flex;gap:6px;">
          <button type="button" id="gm-lvl-minus" style="flex:1;padding:5px;background:#3a1818;color:#feb2b2;border:1px solid #f56565;border-radius:6px;cursor:pointer;font-weight:800;">-1 Lv</button>
          <button type="button" id="gm-lvl-plus" style="flex:1;padding:5px;background:#1c4532;color:#9ae6b4;border:1px solid #48bb78;border-radius:6px;cursor:pointer;font-weight:800;">+1 Lv</button>
        </div>
      </div>
      <div>
        <div style="margin-bottom:4px;color:#cbd5e1;">Coroas (Dinheiro):</div>
        <div style="display:flex;gap:6px;">
          <input type="number" id="gm-gold-input" min="0" max="999999999" value="50" style="width:110px;padding:4px 6px;background:#101014;color:#ffd700;border:1px solid #8f6f32;border-radius:6px;font-weight:700;" />
          <button type="button" id="gm-gold-apply" style="flex:1;padding:4px 8px;background:#2d2215;color:#ffd700;border:1px solid #c8a253;border-radius:6px;cursor:pointer;font-weight:800;">Aplicar</button>
        </div>
      </div>
    `;
    hudOverlay.appendChild(panel);

    btn.addEventListener("click", () => {
      panel.classList.toggle("hidden");
      const curL = document.getElementById("gm-cur-lvl");
      const goldIn = document.getElementById("gm-gold-input");
      if (curL) curL.textContent = String(this.localPlayerState?.level || 1);
      if (goldIn) goldIn.value = String(this.localPlayerState?.gold ?? 0);
    });
    document.getElementById("gm-panel-close")?.addEventListener("click", () => panel.classList.add("hidden"));
    document.getElementById("gm-lvl-minus")?.addEventListener("click", () => {
      this.socket?.emit("gm_adjust_level", { targetPlayerId: this.localPlayerState?.id, delta: -1 });
    });
    document.getElementById("gm-lvl-plus")?.addEventListener("click", () => {
      this.socket?.emit("gm_adjust_level", { targetPlayerId: this.localPlayerState?.id, delta: 1 });
    });
    document.getElementById("gm-gold-apply")?.addEventListener("click", () => {
      const val = Number(document.getElementById("gm-gold-input")?.value || 0);
      this.socket?.emit("gm_set_gold", { targetPlayerId: this.localPlayerState?.id, gold: val });
    });
    this.socket?.off("gm_action_error");
    this.socket?.on("gm_action_error", (err) => {
      this.showGameToast?.(err?.error || "403 Forbidden", "error");
    });
  }

  updatePlayerHUD(player) {
    const applyPortraitImg = (container, key) => {
      if (!container) return;
      container.style.backgroundImage = "none";
      container.style.backgroundColor = "#12100e";
      let img = container.querySelector("img.hud-portrait-inner-img");
      if (!img) {
        container.innerHTML = "";
        img = document.createElement("img");
        img.className = "hud-portrait-inner-img";
        img.alt = "Retrato";
        img.style.cssText = "width:100%;height:100%;object-fit:cover;object-position:center top;display:block;border-radius:50%;";
        container.appendChild(img);
      }
      img.dataset.fb = "";
      img.onerror = () => {
        if (!img.dataset.fb) {
          img.dataset.fb = "1";
          img.src = `/sprites_padronizados/${key}.png`;
        }
      };
      img.src = `/assets/portraits/${key}_bust.png`;
    };

    const portraitEl = document.getElementById("hud-portrait");
    const rawPortraitId = String(player.heroId || player.sprite || "geralt").replace(/^skin_([a-z0-9]+)_\d+$/i, "$1");
    const portraitKey = encodeURIComponent(rawPortraitId);
    if (portraitEl && portraitEl.dataset.lastPortraitKey !== portraitKey) {
      portraitEl.dataset.lastPortraitKey = portraitKey;
      applyPortraitImg(portraitEl, portraitKey);
    }

    const displayName = player.heroName || player.hero?.name || player.name || "—";
    const nameEl = document.getElementById("hud-player-name");
    if (nameEl) {
      nameEl.innerText = displayName;
      nameEl.style.fontSize = displayName.length > 16 ? "0.58rem" : (displayName.length > 13 ? "0.63rem" : "0.68rem");
    }
    document.getElementById("hud-player-level").innerText = `Lv. ${player.level || 1}`;

    const hpPercent = Math.max(0, Math.min(100, (player.hp / player.maxHp) * 100));
    const svgHpFill = document.getElementById("svg-hp-fill");
    if (svgHpFill) {
      svgHpFill.setAttribute("width", `${(2185 * (hpPercent / 100)).toFixed(1)}`);
    }
    const legacyHpFill = document.getElementById("hud-hp-fill");
    if (legacyHpFill) legacyHpFill.style.width = `${hpPercent}%`;
    document.getElementById("hud-hp-text").innerText = `${player.hp} / ${player.maxHp}`;

    // Espelha dados na HUD Mobile dedicada (se presente)
    const mobPort = document.getElementById("mob-hud-portrait");
    if (mobPort && mobPort.dataset.lastPortraitKey !== portraitKey) {
      mobPort.dataset.lastPortraitKey = portraitKey;
      applyPortraitImg(mobPort, portraitKey);
    }
    const mobName = document.getElementById("mob-hud-name");
    if (mobName) mobName.innerText = player.username || displayName;
    const mobLvl = document.getElementById("mob-hud-level");
    if (mobLvl) mobLvl.innerText = `Lv.${player.level || 1}`;
    const mobHpFill = document.getElementById("mob-hp-fill");
    if (mobHpFill) mobHpFill.style.width = `${hpPercent}%`;
    const mobHpTxt = document.getElementById("mob-hp-text");
    if (mobHpTxt) mobHpTxt.innerText = `${Math.round(player.hp)} / ${Math.round(player.maxHp)}`;
    const enMax = Math.max(1, Number(player.maxEnergy || 100));
    const enCur = Math.max(0, Number(player.energy ?? enMax));
    const enPct = Math.max(0, Math.min(100, (enCur / enMax) * 100));
    const mobMpFill = document.getElementById("mob-mp-fill");
    if (mobMpFill) mobMpFill.style.width = `${enPct}%`;
    const mobMpTxt = document.getElementById("mob-mp-text");
    if (mobMpTxt) mobMpTxt.innerText = `${Math.round(enCur)} / ${Math.round(enMax)}`;
    const mobReg = document.getElementById("mob-region-title");
    const deskReg = document.getElementById("minimap-region");
    if (mobReg && deskReg) mobReg.innerText = deskReg.textContent || "POMAR BRANCO";
    this.syncGmHudButton(Boolean(player.isAdmin));
    this.renderHudStatusEffects(player.activeEffects || player.buffs || []);

    // Recurso Secundário Dinâmico por Classe / Herói (The Witcher 1)
    const heroKey = (player.sprite || player.heroId || this.selectedHeroId || "geralt").toLowerCase();
    const isWitcher = ["geralt", "lambert", "eskel"].includes(heroKey);
    const isMage = ["yennefer", "triss", "keira"].includes(heroKey);
    const isWarrior = ["vernon_roche", "roche", "zoltan", "hjalmar", "cerys"].includes(heroKey);
    const isCiri = heroKey === "ciri";
    const isRegis = heroKey === "regis";
    const isJaskier = heroKey === "jaskier";

    let resourceName = "Vigor";
    let resourceClass = "hero-resource-vigor";
    let resourceSvgGrad = "url(#mana-grad-vigor)";

    if (isMage) {
      resourceName = "Caos";
      resourceClass = "hero-resource-chaos";
      resourceSvgGrad = "url(#mana-grad-chaos)";
    } else if (isWarrior) {
      resourceName = "Fúria";
      resourceClass = "hero-resource-fury";
      resourceSvgGrad = "url(#mana-grad-vigor)";
    } else if (isCiri) {
      resourceName = "Poder Ancestral";
      resourceClass = "hero-resource-elder";
      resourceSvgGrad = "url(#mana-grad-elder)";
    } else if (isRegis) {
      resourceName = "Sede de Sangue";
      resourceClass = "hero-resource-blood";
      resourceSvgGrad = "url(#mana-grad-blood)";
    } else if (isJaskier) {
      resourceName = "Inspiração";
      resourceClass = "hero-resource-inspire";
      resourceSvgGrad = "url(#mana-grad-inspire)";
    }

    const enPercent = Math.max(0, Math.min(100, (player.energy / player.maxEnergy) * 100));
    
    // Atualiza a Barra Curva de Mana / Vigor em SVG via stroke-dashoffset (sem vazamento)
    const svgManaFill = document.getElementById("svg-mana-fill");
    if (svgManaFill) {
      const dashOffset = Math.max(0, Math.min(100, 100 - enPercent));
      svgManaFill.setAttribute("stroke-dashoffset", `${dashOffset.toFixed(1)}`);
      svgManaFill.setAttribute("stroke", resourceSvgGrad);
    }
    const energyFill = document.getElementById("hud-energy-fill");
    const energyText = document.getElementById("hud-energy-text");
    if (energyFill) {
      energyFill.style.width = `${enPercent}%`;
      energyFill.className = `fantasy-bar-fill fantasy-vigor-fill ${resourceClass}`;
    }
    if (energyText) {
      energyText.innerText = `${player.energy} / ${player.maxEnergy}`;
    }

    const vigorCavity = document.getElementById("hud-vigor-hitbox") || document.querySelector(".fantasy-vigor-cavity");
    if (vigorCavity) {
      vigorCavity.title = `${resourceName.toUpperCase()}: ${player.energy} / ${player.maxEnergy} (${Math.round(enPercent)}%)`;
      vigorCavity.onmouseenter = (e) => {
        this.showFloatingTooltip(e, `${resourceName.toUpperCase()}`, `${player.energy} / ${player.maxEnergy} (${Math.round(enPercent)}%)`, "Energia necessária para conjurar sinais e habilidades especiais.");
      };
      vigorCavity.onmousemove = (e) => {
        this.positionFloatingTooltip(e);
      };
      vigorCavity.onmouseleave = () => {
        this.hideFloatingTooltip();
      };
    }

    // Sincroniza dinamicamente os 2 Modos Exclusivos do Herói Ativo no centro da Roda ([Z])
    const targetHeroKey = String(player.heroId || player.sprite || this.selectedHeroId || "geralt").toLowerCase();
    const targetStance = player.activeStance || this.currentStanceMode || "mode_a";
    if (this._lastSyncedStanceHero !== targetHeroKey || this._lastSyncedStanceMode !== targetStance) {
      this._lastSyncedStanceHero = targetHeroKey;
      this._lastSyncedStanceMode = targetStance;
      this.syncHeroStanceUI(targetHeroKey, targetStance);
    }

    // Atualiza Barra de Experiência (EXP Padrão Ouro MMO: base 100 * lvl^1.6)
    const lvl = player.level || 1;
    const curExp = (player.exp !== undefined && player.exp !== null)
      ? Math.max(0, Number(player.exp))
      : (this.lastKnownExp !== undefined ? this.lastKnownExp : 0);
    this.lastKnownExp = curExp;
    const maxExp = Math.max(1, Number(player.expToNext || this.lastKnownExpToNext || 100));
    if (player.expToNext) this.lastKnownExpToNext = Number(player.expToNext);
    const expPercent = Math.max(0, Math.min(100, (curExp / maxExp) * 100));
    const svgExpFill = document.getElementById("svg-exp-fill");
    if (svgExpFill) {
      svgExpFill.setAttribute("width", `${(1440 * (expPercent / 100)).toFixed(1)}`);
    }
    const expFillEl = document.getElementById("hud-exp-fill");
    const expTextEl = document.getElementById("hud-exp-text");
    if (expFillEl) expFillEl.style.width = `${expPercent}%`;
    if (expTextEl) {
      expTextEl.innerText = `EXP ${Math.round(expPercent)}%`;
      expTextEl.title = `Experiência: ${curExp} / ${maxExp} (${Math.round(expPercent)}%)`;
    }
    const expCavityEl = document.getElementById("hud-exp-cavity");
    if (expCavityEl) {
      expCavityEl.title = `Experiência: ${curExp} / ${maxExp} (${Math.round(expPercent)}%)`;
    }

    if (player.gold !== undefined && player.gold !== null) {
      this.cachedGold = Number(player.gold);
    }
    const stableGold = player.gold != null ? Number(player.gold) : (this.cachedGold !== undefined ? this.cachedGold : 0);

    this.currentGold = Number(stableGold || 0);
    const goldEl = document.getElementById("player-gold-amount");
    if (goldEl) {
      goldEl.innerText = stableGold;
    }
    const shopGoldEl = document.getElementById("npc-shop-gold");
    if (shopGoldEl) {
      shopGoldEl.innerHTML = `<span class="tw-coin-dot"></span> ${Number(stableGold || 0).toLocaleString()} Coroas`;
    }

    // Padroniza ícones de moeda reais em todos os cabeçalhos/badges da UI
    if (!this._coinIconsPatched) {
      this._coinIconsPatched = true;
      document.querySelectorAll(".coin-icon-img").forEach((img) => {
        img.src = "/assets/icons/witcher3/icon_tw3_misc_251.png";
        img.style.width = "16px";
        img.style.height = "16px";
        img.style.verticalAlign = "middle";
      });
      document.querySelectorAll(".tw3-modal-stat-badge.gold").forEach((badge) => {
        if (badge.innerHTML.includes("🪙")) {
          badge.innerHTML = badge.innerHTML.replace("🪙", `<span class="tw-coin-dot"></span>`);
        }
      });
    }

    // Atualiza Badges de Status nos Cabeçalhos dos Modais (The Witcher 3)
    document.querySelectorAll(".val-gold").forEach(el => {
      el.innerText = stableGold.toLocaleString();
    });
    document.querySelectorAll(".val-level").forEach(el => {
      el.innerText = `Nv. ${player.level || 1}`;
    });
    const gsLive = window.__witcherGame?.scene?.getScene?.("GameScene");
    if (gsLive?.localPlayer && player.level) {
      gsLive.localPlayer.level = Math.max(Number(gsLive.localPlayer.level || 1), Number(player.level || 1));
    }
    document.querySelectorAll(".val-exp-fill").forEach(el => {
      el.style.width = `${expPercent}%`;
    });

    // Buffs e Debuffs visuais nítidos na HUD (com ícone e contagem regressiva)
    const buffsContainer = document.getElementById("hud-buffs-container");
    if (buffsContainer && player.buffs) {
      buffsContainer.innerHTML = "";
      if (player.isMeditating) {
        buffsContainer.innerHTML += `<span class="buff-badge"><img src="/assets/icons/status/regen.svg" alt="" style="width:13px;height:13px;vertical-align:middle;margin-right:3px;"> Meditando</span>`;
      }
      player.buffs.forEach((b) => {
        const isObj = b && typeof b === "object";
        const key = isObj ? (b.key || b.name || "buff") : String(b);
        const label = isObj ? (b.name || key) : key;
        const isArminhoAura = String(key).startsWith("aura_");
        const isDebuff = isObj && Boolean(b.isDebuff);
        const fallbackSvg = isDebuff ? "/assets/icons/status/curse.svg" : "/assets/icons/status/shield.svg";
        const icon = isArminhoAura
          ? `<img src="/assets/icons/witcher3/icon_tw3_misc_013.png" alt="" style="width:14px;height:14px;vertical-align:middle;margin-right:3px;">`
          : `<img src="${fallbackSvg}" alt="" style="width:13px;height:13px;vertical-align:middle;margin-right:3px;">`;
        const sec = isObj && b.remainingMs ? ` ${Math.ceil(Number(b.remainingMs) / 1000)}s` : "";
        const bg = isDebuff ? "rgba(120,24,24,0.9)" : "rgba(24,52,40,0.88)";
        const brd = isDebuff ? "#fc8181" : "#68d391";
        buffsContainer.innerHTML += `<span class="buff-badge" style="background:${bg}; border:1px solid ${brd}; padding:2px 6px; border-radius:4px; font-size:0.68rem; color:#f7fafc;">${icon} ${escapeHtml(label)}${sec}</span>`;
      });
    }

    this.updateCharacterSheet(player);
  }

  updatePlayerStats(player) {
    const prevLvl = Number(this._lastHotbarLevel || 0);
    if (player) {
      this.localPlayerState = Object.assign(this.localPlayerState || {}, player);
    }
    this.updatePlayerHUD(player);
    const rawLvl = Number(this.localPlayerState?.level || 1);
    const maxUnlocked = Number(this.localPlayerState?.flags?.max_unlocked_level || rawLvl);
    const effectiveLvl = Math.max(rawLvl, maxUnlocked);
    if (effectiveLvl !== prevLvl && this.currentSkills) {
      this._lastHotbarLevel = effectiveLvl;
      this.setupHotbar(this.currentSkills, this.localPlayerState?.heroId || this.selectedHeroId);
    }
  }

  updateBossBar(boss) {
    const container = document.getElementById("boss-hud-container");
    if (!container) return;
    container.classList.remove("hidden");

    const nameEl = document.getElementById("boss-name");
    const lvlEl = document.getElementById("boss-level");
    const fillEl = document.getElementById("boss-hp-fill");
    const textEl = document.getElementById("boss-hp-text");

    if (nameEl) nameEl.innerText = (boss.name || "CHEFÃO").toUpperCase();
    if (lvlEl) lvlEl.innerText = `CHEFÃO • NV. ${boss.level || 15}`;

    const maxHp = boss.maxHp || boss.hp || 1;
    const hpPercent = Math.max(0, Math.min(100, (boss.hp / maxHp) * 100));
    if (fillEl) fillEl.style.width = `${hpPercent}%`;
    if (textEl) textEl.innerText = `${Math.floor(hpPercent)}% (${boss.hp.toLocaleString()} / ${maxHp.toLocaleString()} HP)`;
  }

  hideBossBar() {
    const container = document.getElementById("boss-hud-container");
    if (container) container.classList.add("hidden");
  }

  updateCharacterSheet(player) {
    const sheetAvatar = document.getElementById("char-sheet-avatar");
    if (sheetAvatar) {
      const rawKey = String(player.heroId || player.sprite || "geralt").replace(/^skin_([a-z0-9]+)_\d+$/i, "$1");
      const spriteKey = encodeURIComponent(rawKey);
      if (sheetAvatar.dataset.lastPortraitKey !== spriteKey) {
        sheetAvatar.dataset.lastPortraitKey = spriteKey;
        sheetAvatar.innerHTML = `<img src="/assets/portraits/${spriteKey}_bust.png" data-fallback="/sprites_padronizados/${spriteKey}.png" onerror="if(!this.dataset.fb1){this.dataset.fb1='1';this.src=this.dataset.fallback;}else if(!this.dataset.fb2){this.dataset.fb2='1';this.src='/assets/portraits/geralt_bust.png';}" style="width: 96px; height: 108px; image-rendering: pixelated; object-fit: contain;">`;
      }
    }
    const nameEl = document.getElementById("char-sheet-name");
    const heroDisplayName = (this.currentHero && this.currentHero.name) || player.hero_name || player.heroName || player.hero?.name || "—";
    if (nameEl) nameEl.innerText = heroDisplayName;

    const titleEl = document.getElementById("char-sheet-title");
    if (titleEl) {
      const arch = player.archetype || "—";
      const title = player.title ? ` - ${player.title}` : "";
      titleEl.innerText = `${arch}${title}`;
    }

    const descEl = document.getElementById("char-sheet-desc");
    if (descEl) {
      descEl.innerText = player.description || "—";
    }

    const lvlEl = document.getElementById("stat-level");
    if (lvlEl) lvlEl.innerText = player.level ?? 0;

    const pdNameEl = document.getElementById("paperdoll-hero-name");
    if (pdNameEl) pdNameEl.textContent = heroDisplayName;
    const pdLevelEl = document.getElementById("paperdoll-hero-level");
    if (pdLevelEl) {
      const clsName = player.archetype || player.title || (player.sprite === "geralt" ? "Bruxo" : "Combatente");
      pdLevelEl.textContent = `${clsName} • Nv. ${player.level || 1}`;
    }
    const pdAtkEl = document.getElementById("paperdoll-val-atk");
    if (pdAtkEl) pdAtkEl.textContent = player.attack ?? player.physAtk ?? 48;
    const pdDefEl = document.getElementById("paperdoll-val-def");
    if (pdDefEl) pdDefEl.textContent = player.defense ?? player.physDef ?? 28;

    const hpEl = document.getElementById("stat-hp");
    if (hpEl) hpEl.innerText = `${player.hp ?? 0} / ${player.maxHp ?? 0}`;

    const enEl = document.getElementById("stat-energy");
    if (enEl) enEl.innerText = `${player.energy ?? 0} / ${player.maxEnergy ?? 0}`;

    const atkEl = document.getElementById("stat-attack");
    if (atkEl) atkEl.innerText = player.attack ?? 0;

    const defEl = document.getElementById("stat-defense");
    if (defEl) defEl.innerText = player.defense ?? 0;

    const spdEl = document.getElementById("stat-speed");
    if (spdEl) spdEl.innerText = `${player.speed ?? 0} px/s`;

    const expEl = document.getElementById("stat-exp");
    const charCurExp = (player.exp !== undefined && player.exp !== null)
      ? Math.max(0, Number(player.exp))
      : (this.lastKnownExp ?? 0);
    const charMaxExp = Math.max(1, Number(player.expToNext || this.lastKnownExpToNext || 100));
    if (expEl) expEl.innerText = `${charCurExp} / ${charMaxExp} EXP`;

    // Controles diretos de ADM dentro da Ficha do Personagem
    const admBox = document.getElementById("char-adm-controls");
    const isAdm = Boolean(this.isAdminAccount || player.isAdmin || this.localPlayerState?.isAdmin);
    if (admBox) {
      admBox.classList.toggle("hidden", !isAdm);
      admBox.style.display = isAdm ? "flex" : "none";
      if (isAdm) {
        const goldInput = document.getElementById("char-adm-gold-input");
        if (goldInput && document.activeElement !== goldInput && player.gold !== undefined) {
          goldInput.value = String(Math.max(0, Math.floor(Number(player.gold) || 0)));
        }
        const btnLvlDown = document.getElementById("btn-char-adm-lvl-down");
        const btnLvlUp = document.getElementById("btn-char-adm-lvl-up");
        const btnSetGold = document.getElementById("btn-char-adm-set-gold");
        const targetId = player.id || this.localPlayerState?.id;
        if (btnLvlDown && !btnLvlDown._boundAdm) {
          btnLvlDown._boundAdm = true;
          btnLvlDown.addEventListener("click", () => {
            const tid = this.localPlayerState?.id || targetId;
            if (tid) this.socket?.emit("gm_adjust_level", { targetPlayerId: tid, delta: -1 });
          });
        }
        if (btnLvlUp && !btnLvlUp._boundAdm) {
          btnLvlUp._boundAdm = true;
          btnLvlUp.addEventListener("click", () => {
            const tid = this.localPlayerState?.id || targetId;
            if (tid) this.socket?.emit("gm_adjust_level", { targetPlayerId: tid, delta: 1 });
          });
        }
        if (btnSetGold && !btnSetGold._boundAdm) {
          btnSetGold._boundAdm = true;
          btnSetGold.addEventListener("click", () => {
            const tid = this.localPlayerState?.id || targetId;
            const val = Math.max(0, Math.floor(Number(document.getElementById("char-adm-gold-input")?.value || 0)));
            if (tid) this.socket?.emit("gm_set_gold", { targetPlayerId: tid, gold: val });
          });
        }
      }
    }

    // Renderiza grade completa dos atributos avançados (16 atributos reais do personagem)
    const expRow = expEl?.closest(".stat-row") || expEl?.parentElement;
    const statsContainer = expRow?.parentElement;
    if (statsContainer) {
      let advGrid = document.getElementById("char-sheet-16-stats");
      if (!advGrid) {
        advGrid = document.createElement("div");
        advGrid.id = "char-sheet-16-stats";
        advGrid.style.cssText = "display:grid;grid-template-columns:1fr 1fr;gap:4px 10px;margin-top:8px;padding-top:8px;border-top:1px solid rgba(200,155,60,0.28);font-size:11px;color:#e2d5b5;";
        statsContainer.appendChild(advGrid);
      }
      const rows16 = [
        ["Poder Mágico", `${player.magicAtk ?? 0}`],
        ["Defesa Mágica", `${player.magicDef ?? 0}`],
        ["Chance Crít.", `${player.critChance ?? 0}%`],
        ["Dano Crít.", `${player.critDamage ?? 0}%`],
        ["Esquiva", `${player.evasion ?? 0}%`],
        ["Regen. HP", `${player.hpRegen ?? 0}/s`],
        ["Regen. Energia", `${player.energyRegen ?? 0}/s`],
        ["Res. Física", `${player.physResistance ?? 0}%`],
        ["Res. Elemental", `${player.elemResistance ?? 0}%`],
        ["Res. Debuff", `${player.debuffResistance ?? 0}%`],
        ["Res. Dano Crít.", `${player.critDamageResistance ?? player.critResistance ?? 0}%`],
        ["Maestria Skills", `+${player.skillMasteryPct ?? 0}%`]
      ];
      advGrid.innerHTML = rows16.map(([lbl, val]) =>
        `<div style="display:flex;justify-content:space-between;gap:6px;"><span style="color:#a89b82;">${lbl}:</span><strong style="color:#f6e05e;">${val}</strong></div>`
      ).join("");
    }
  }

  updateMinimap(player) {
    const nowMm = Date.now();
    if (this._lastMinimapDrawAt && (nowMm - this._lastMinimapDrawAt) < 100) return;
    this._lastMinimapDrawAt = nowMm;
    const canvas = document.getElementById("minimap-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const w = canvas.width;
    const h = canvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const radarR = Math.min(w, h) / 2 - 3;

    ctx.clearRect(0, 0, w, h);

    // 1. Máscara Circular do Radar The Witcher 3
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radarR, 0, Math.PI * 2);
    ctx.clip();

    // Fundo de Pergaminho Topográfico Medieval
    const gradBg = ctx.createRadialGradient(cx, cy, 10, cx, cy, radarR);
    gradBg.addColorStop(0, "#1c1610");
    gradBg.addColorStop(0.7, "#14100c");
    gradBg.addColorStop(1, "#0d0a08");
    ctx.fillStyle = gradBg;
    ctx.fillRect(0, 0, w, h);

    // Anéis de Alcance do Radar de Bruxo
    ctx.strokeStyle = "rgba(180, 140, 60, 0.18)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, radarR * 0.35, 0, Math.PI * 2);
    ctx.arc(cx, cy, radarR * 0.70, 0, Math.PI * 2);
    ctx.stroke();

    // Cruz Cardeal Sutil
    ctx.strokeStyle = "rgba(180, 140, 60, 0.12)";
    ctx.beginPath();
    ctx.moveTo(cx, cy - radarR); ctx.lineTo(cx, cy + radarR);
    ctx.moveTo(cx - radarR, cy); ctx.lineTo(cx + radarR, cy);
    ctx.stroke();

    // Escala do Radar: 1px de tela do minimapa = ~5px do mundo (alcance visível de ~350px)
    const worldScale = 0.18;

    // 2. Áreas de Safe Zone do mapa atual (retângulos exatos sem quantização de grade)
    const activeScene = window.gameScene || window.phaserGame?.scene?.getScene("GameScene");
    const safeZones = activeScene?.safeZones;
    if (Array.isArray(safeZones) && safeZones.length > 0) {
      ctx.save();
      ctx.fillStyle = "rgba(34, 197, 94, 0.24)";
      for (const z of safeZones) {
        const zw = Number(z?.w || z?.width || 0);
        const zh = Number(z?.h || z?.height || 0);
        if (zw <= 0 || zh <= 0) continue;
        const zx = cx + (Number(z.x || 0) - player.x) * worldScale;
        const zy = cy + (Number(z.y || 0) - player.y) * worldScale;
        const rw = Math.max(2, zw * worldScale);
        const rh = Math.max(2, zh * worldScale);
        ctx.fillRect(zx, zy, rw, rh);
      }
      ctx.restore();
    }

    // 2.5 NPCs completos no Minimapa (Missões !/?, Fast Travel, Leilão Vivaldi, Heróis Crach, Comerciantes)
    const npcSprites = activeScene?.npcSprites;
    const npcIndicators = activeScene?.npcQuestIndicators || {};
    if (npcSprites && typeof npcSprites.entries === "function") {
      for (const [id, npc] of npcSprites.entries()) {
        if (!npc || npc.localHidden || !npc.sprite || npc.sprite.visible === false) continue;
        const npcX = Number(npc.sprite.x ?? npc.data?.x ?? 0);
        const npcY = Number(npc.sprite.y ?? npc.data?.y ?? 0);
        const rawNpcId = String(npc.data?.npcId || npc.data?.id || id || "").toLowerCase();
        const npcKey = rawNpcId;
        const shortKey = npcKey.replace(/^npc_/, "");
        const sprKey = String(npc.data?.sprite || shortKey).toLowerCase();
        const combinedKey = `${shortKey} ${sprKey}`;
        const roleType = String(npc.data?.role_type || "").toLowerCase();
        const SECRET_QUEST_NPCS = new Set([
          "morvim", "magnus", "lucius", "eliah", "diana", "ursulla",
          "trevor", "altair", "sigrith", "lucian", "lysandro", "darko", "nargor"
        ]);
        const isSecretNpc = SECRET_QUEST_NPCS.has(shortKey) || SECRET_QUEST_NPCS.has(sprKey);
        const qStateRaw = isSecretNpc ? "none" : (npcIndicators[npcKey] || npcIndicators[shortKey] || npcIndicators[sprKey] || "none");
        let qState = qStateRaw;
        if (!isSecretNpc && qState !== "turn_in" && this.characterQuestProgress) {
          const hasTurnIn = Object.values(this.characterQuestProgress).some((cq) => {
            if (!cq || cq.status !== "active") return false;
            const targetNpc = String(cq.turn_in_npc_id || cq.npc_id || "").toLowerCase().replace(/^npc_/, "");
            return (targetNpc === npcKey || targetNpc === shortKey || targetNpc === sprKey) && Number(cq.progress || 0) >= Number(cq.target_count || 1);
          });
          if (hasTurnIn) qState = "turn_in";
        }
        const isTravel = /johnny|trololo|sarah|damadolago/.test(combinedKey) || roleType === "travel";
        const isVivaldi = /vivaldi|vimme/.test(combinedKey) || roleType === "auction";
        const isCrach = /crach/.test(combinedKey) || roleType === "expedition";
        const isForge = /hathori|hattori|ferreiro/.test(combinedKey) || roleType === "forge";
        const isAlchemy = /arminho|alquimista/.test(combinedKey) || roleType === "alchemy";
        const isShop = roleType === "shop" || roleType === "merchant" || /tomira|mercador|lojista|rei_pescador/.test(combinedKey);

        let sym = null;
        let fillCol = "#ffd700";
        if (qState === "turn_in") { sym = "?"; fillCol = "#ffd700"; }
        else if (qState === "available") { sym = "!"; fillCol = "#ffd700"; }
        else if (isTravel) { sym = "🌀"; fillCol = "#63b3ed"; }
        else if (isVivaldi) { sym = "🛒"; fillCol = "#ecc94b"; }
        else if (isCrach) { sym = "⚔️"; fillCol = "#90cdf4"; }
        else if (isForge) { sym = "⚒️"; fillCol = "#f6ad55"; }
        else if (isAlchemy) { sym = "⚗️"; fillCol = "#68d391"; }
        else if (isShop) { sym = "🛒"; fillCol = "#68d391"; }
        if (!sym) continue;

        const dx = (npcX - player.x) * worldScale;
        const dy = (npcY - player.y) * worldScale;
        const dist = Math.hypot(dx, dy);
        let nx = cx + dx;
        let ny = cy + dy;
        if (dist > radarR - 7) {
          const ang = Math.atan2(dy, dx);
          nx = cx + Math.cos(ang) * (radarR - 7);
          ny = cy + Math.sin(ang) * (radarR - 7);
        }
        ctx.save();
        ctx.fillStyle = "rgba(10, 12, 16, 0.82)";
        ctx.strokeStyle = fillCol;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(nx, ny, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = fillCol;
        ctx.strokeStyle = "#000000";
        ctx.lineWidth = 2.4;
        ctx.font = (sym === "!" || sym === "?") ? "bold 12px 'Cinzel', Georgia, serif" : "10px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.strokeText(sym, nx, ny);
        ctx.fillText(sym, nx, ny);
        if (qState === "turn_in" && dist > radarR - 7) {
          const ang = Math.atan2(dy, dx);
          const pulse = 0.7 + 0.3 * Math.sin(Date.now() / 220);
          ctx.save();
          ctx.translate(cx + Math.cos(ang) * (radarR - 2), cy + Math.sin(ang) * (radarR - 2));
          ctx.rotate(ang);
          ctx.fillStyle = `rgba(255, 215, 0, ${pulse})`;
          ctx.beginPath();
          ctx.moveTo(4, 0);
          ctx.lineTo(-3, -3.5);
          ctx.lineTo(-3, 3.5);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
        ctx.restore();
      }
    }

    // 2.8 Coleta alvos de monstros de missões ativas para destaque dourado pulsante no radar
    const activeQuestMonTargets = new Set();
    const qProg = this.characterQuestProgress || {};
    for (const q of (this.cachedQuestsList || [])) {
      const cq = qProg[q.id];
      if (cq && cq.status === "active" && Number(cq.progress || 0) < Number(cq.target_count || q.target_count || 1)) {
        if (q.target_type) activeQuestMonTargets.add(String(q.target_type).toLowerCase());
      }
    }

    // 3. Monstros Próximos (Pontos vermelhos p/ comuns, Caveira vermelha gigante p/ Boss, Dourado pulsante p/ Alvo de Missão)
    const minimapMonsters = (Array.isArray(this.lastWorldEntities?.monsters) && this.lastWorldEntities.monsters.length > 0)
      ? this.lastWorldEntities.monsters
      : Array.from(activeScene?.monsters?.values?.() || []).map((ms) => ({
          x: ms.x, y: ms.y, state: ms.isDying ? "DEAD" : "ALIVE",
          isBoss: Boolean(ms.isBoss || ms.data?.isBoss), code: ms.data?.code || ms.code || ""
        }));
    if (minimapMonsters.length > 0) {
      const questPulse = 0.65 + 0.35 * Math.sin(Date.now() / 240);
      for (const m of minimapMonsters) {
        if (m.state === "DEAD") continue;
        const mCode = String(m.code || m.templateId || "").toLowerCase();
        const isQuestTarget = activeQuestMonTargets.has(mCode);
        const dx = (m.x - player.x) * worldScale;
        const dy = (m.y - player.y) * worldScale;
        const dist = Math.hypot(dx, dy);

        // Limita ao raio do radar
        let mx = cx + dx;
        let my = cy + dy;
        const isClamped = dist > radarR - 7;
        if (isClamped) {
          const angle = Math.atan2(dy, dx);
          mx = cx + Math.cos(angle) * (radarR - 7);
          my = cy + Math.sin(angle) * (radarR - 7);
        }

        ctx.save();
        ctx.translate(mx, my);

        if (isQuestTarget) {
          ctx.strokeStyle = `rgba(255, 215, 0, ${questPulse})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, m.isBoss ? 9 : 6, 0, Math.PI * 2);
          ctx.stroke();
          if (isClamped) {
            const ang = Math.atan2(dy, dx);
            ctx.rotate(ang);
            ctx.fillStyle = `rgba(255, 215, 0, ${questPulse})`;
            ctx.beginPath();
            ctx.moveTo(7, 0);
            ctx.lineTo(1, -3.5);
            ctx.lineTo(1, 3.5);
            ctx.closePath();
            ctx.fill();
            ctx.rotate(-ang);
          }
        }

        if (m.isBoss) {
          // Boss do mapa: Caveira vermelha gigante destacada
          ctx.fillStyle = "#e53e3e";
          ctx.strokeStyle = "#1a0000";
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(0, -1, 6.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          // Maxilar
          ctx.fillRect(-3.2, 3, 6.4, 3.2);
          ctx.strokeRect(-3.2, 3, 6.4, 3.2);
          // Olhos e nariz escuros
          ctx.fillStyle = "#1a0000";
          ctx.beginPath();
          ctx.arc(-2.2, -1.5, 1.4, 0, Math.PI * 2);
          ctx.arc(2.2, -1.5, 1.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillRect(-0.8, 0.8, 1.6, 1.5);
        } else {
          // Monstro comum: Ponto vermelho nítido com borda contrastante
          ctx.fillStyle = "#ef4444";
          ctx.strokeStyle = "#1a0000";
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        ctx.restore();
      }
    }

    // 4. Outros Jogadores Online (Escudos Azuis com Borda Prateada)
    if (this.lastWorldEntities?.players) {
      for (const p of this.lastWorldEntities.players) {
        const dx = (p.x - player.x) * worldScale;
        const dy = (p.y - player.y) * worldScale;
        const dist = Math.hypot(dx, dy);

        let px = cx + dx;
        let py = cy + dy;
        if (dist > radarR - 5) {
          const angle = Math.atan2(dy, dx);
          px = cx + Math.cos(angle) * (radarR - 5);
          py = cy + Math.sin(angle) * (radarR - 5);
        }

        ctx.fillStyle = "#3182ce";
        ctx.strokeStyle = "#e2e8f0";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(px, py, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // 5. Marcador Central do Jogador Local (Seta Dourada de Witcher com Cone de Visão)
    ctx.save();
    ctx.translate(cx, cy);

    let angle = Math.PI / 2; // baixo
    if (player.facing === "up") angle = -Math.PI / 2;
    else if (player.facing === "down") angle = Math.PI / 2;
    else if (player.facing === "left") angle = Math.PI;
    else if (player.facing === "right") angle = 0;

    // Cone de Visão / Percepção de Bruxo
    ctx.save();
    ctx.rotate(angle);
    const fovGrad = ctx.createRadialGradient(0, 0, 4, 0, 0, 32);
    fovGrad.addColorStop(0, "rgba(236, 201, 75, 0.35)");
    fovGrad.addColorStop(1, "rgba(236, 201, 75, 0)");
    ctx.fillStyle = fovGrad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 32, -Math.PI * 0.25, Math.PI * 0.25);
    ctx.closePath();
    ctx.fill();

    // Seta Dourada / Medalhão Direcional
    ctx.fillStyle = "#ecc94b";
    ctx.strokeStyle = "#1a202c";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(8, 0);
    ctx.lineTo(-5, -5);
    ctx.lineTo(-2, 0);
    ctx.lineTo(-5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Núcleo brilhante
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(0, 0, 1.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
    ctx.restore();

    ctx.restore(); // Fecha o clip circular

    // 6. Moldura / Bezel Externo de Bronze com Marcador Cardeal "N"
    ctx.save();
    ctx.strokeStyle = "#947648";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, radarR, 0, Math.PI * 2);
    ctx.stroke();

    // Marcador do Norte
    ctx.fillStyle = "#f6e05e";
    ctx.font = "bold 9px 'Cinzel', serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("N", cx, cy - radarR + 6);
    ctx.restore();

    // Atualiza coordenadas no rodapé do minimapa
    const coordsEl = document.getElementById("minimap-coords");
    if (coordsEl) {
      coordsEl.innerText = `X: ${Math.round(player.x)}, Y: ${Math.round(player.y)}`;
    }
  }

  initChat() {
    const chatInput = document.getElementById("chat-input");
    const container = document.getElementById("chat-messages-container");
    const btnSend = document.getElementById("btn-send-chat");
    const btnToggle = document.getElementById("btn-toggle-chat");
    const chatWidget = document.getElementById("chat-widget");

    const sendMessage = () => {
      const text = chatInput.value.trim();
      if (text.length > 0) {
        let channel = this.currentChatTab === "party" ? "party" : "general";
        let whisperTarget = null;
        let cleanText = text;

        if (text.startsWith("/p ")) {
          channel = "party";
          cleanText = text.slice(3).trim();
        } else if (text.startsWith("/w ")) {
          const parts = text.slice(3).trim().split(" ");
          whisperTarget = parts[0];
          cleanText = parts.slice(1).join(" ");
          channel = "whisper";
        }

        this.socket.emit("send_chat", { text: cleanText, channel, to: whisperTarget });
        chatInput.value = "";
        chatInput.blur();
      }
    };

    chatInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        sendMessage();
        chatInput.blur();
      } else if (e.key === "Escape") {
        chatInput.blur();
      }
    });
    btnSend.addEventListener("click", () => {
      sendMessage();
      chatInput.blur();
    });

    document.getElementById("game-container")?.addEventListener("pointerdown", () => {
      if (document.activeElement === chatInput) {
        chatInput.blur();
      }
    });

    const btnMobileOpen = document.getElementById("btn-mobile-chat-open");
    if (btnMobileOpen) {
      btnMobileOpen.addEventListener("click", () => {
        chatWidget.classList.toggle("mobile-chat-open");
      });
    }

    btnToggle.addEventListener("click", () => {
      if (window.innerWidth <= 820) {
        chatWidget.classList.remove("mobile-chat-open");
      } else {
        chatWidget.classList.toggle("minimized");
        btnToggle.innerText = chatWidget.classList.contains("minimized") ? "+" : "✕";
      }
    });

    // Abas do Chat (5 abas: general, party, guild, events, loot)
    document.querySelectorAll(".chat-tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        document.querySelectorAll(".chat-tab").forEach((t) => t.classList.remove("active"));
        tab.classList.add("active");
        this.currentChatTab = tab.dataset.tab;
        this.filterChatMessages();
      });
    });

    const isTechnicalNoise = (txt) => /\/assets\/|\/sprites_padronizados\/|\.(svg|png|ogg|wav)\b|\[DEBUG\]|\{"|TypeError:/i.test(String(txt || ""));
    this.isTechnicalNoise = isTechnicalNoise;

    this.socket.off("chat_broadcast");
    this.socket.on("chat_broadcast", (data) => {
      if (isTechnicalNoise(data?.text)) return;
      const msg = document.createElement("div");
      msg.className = `chat-msg ${data.channel || "general"}`;
      msg.dataset.channel = data.channel || "general";
      msg.innerHTML = renderChatMessageHtml(data);
      container.appendChild(msg);
      this.filterChatMessages();
      container.scrollTop = container.scrollHeight;
    });

    this.socket.off("system_event");
    this.socket.on("system_event", (data) => {
      if (isTechnicalNoise(data?.text)) return;
      const msg = document.createElement("div");
      msg.className = `chat-msg ${data.category || "events"}`;
      msg.dataset.channel = "events";
      msg.innerText = `[Aviso] ${data.text}`;
      container.appendChild(msg);
      this.filterChatMessages();
      container.scrollTop = container.scrollHeight;
      if (data?.text && this.showGameToast) {
        const lower = String(data.text).toLowerCase();
        const isErr = /não pode|insuficiente|inválid|bloquead|erro|aproxime|desequipe|incompatível|volte até/.test(lower);
        const isOk = /equipou|desequipou|vendido|compra concluída|concluíd|recompensa|desbloquead/.test(lower);
        const tType = isErr ? "warning" : (isOk ? "success" : "info");
        this.showGameToast(data.text, tType, isErr ? 4200 : 2800);
      }
    });

    // Arena 3v3 Drakkar: Placar + Cronômetro 10 min + Modal de Escolha de 3 Cartas (Deck Builder)
    this.socket.off("arena_state");
    this.socket.on("arena_state", (st = {}) => {
      if (st.status === "ended") {
        document.getElementById("arena-drakkar-hud")?.remove();
        return;
      }
      let hud = document.getElementById("arena-drakkar-hud");
      if (!hud) {
        hud = document.createElement("div");
        hud.id = "arena-drakkar-hud";
        hud.style.cssText = "position:fixed; top:50px; left:50%; transform:translateX(-50%); z-index:4500; background:rgba(14,11,8,0.92); border:1px solid #c89b3c; border-radius:8px; padding:6px 14px; display:flex; align-items:center; gap:12px; color:#f0e6d2; font-size:0.8rem; box-shadow:0 4px 18px rgba(0,0,0,0.75);";
        document.body.appendChild(hud);
      }
      hud.style.display = "flex";
      const m = Math.floor(Number(st.remainingSec || 0) / 60);
      const s = Number(st.remainingSec || 0) % 60;
      const clock = `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
      hud.innerHTML = `
        <span style="color:#63b3ed; font-weight:bold;">🔵 Skellige: ${st.scoreA || 0}</span>
        <span style="color:#ecc94b; font-weight:bold;">⏱️ ${clock}</span>
        <span style="color:#fc8181; font-weight:bold;">🔴 Caçada: ${st.scoreB || 0}</span>
        <span style="font-size:0.7rem; color:#a0aec0;">Time ${escapeHtml(st.myTeam || "A")} ${st.vsBots ? "(Bots IA)" : "(PvP)"}</span>
        <button type="button" id="btn-arena-leave" style="padding:3px 8px; background:#742a2a; color:#fff; border:1px solid #fc8181; border-radius:4px; cursor:pointer; font-size:0.72rem;">Sair</button>
      `;
      hud.querySelector("#btn-arena-leave")?.addEventListener("click", () => {
        this.socket.emit("arena_leave");
      });
    });

    this.socket.off("arena_deck_offer");
    this.socket.on("arena_deck_offer", (data = {}) => {
      let overlay = document.getElementById("modal-arena-deck");
      if (!overlay) {
        overlay = document.createElement("div");
        overlay.id = "modal-arena-deck";
        overlay.className = "modal-overlay";
        overlay.style.cssText = "position:fixed; inset:0; background:rgba(0,0,0,0.78); z-index:9350; display:flex; align-items:center; justify-content:center; padding:12px;";
        document.body.appendChild(overlay);
      }
      overlay.style.display = "flex";
      const choices = data.choices || [];
      overlay.innerHTML = `
        <div class="modal-window" style="width:96vw; max-width:640px; max-height:90dvh; overflow-y:auto; background:#14100c; border:2px solid #ecc94b; border-radius:8px; padding:16px; color:#f0e6d2; text-align:center;">
          <h3 style="margin:0 0 6px 0; color:#ecc94b;">🃏 Deck Builder — Arena 3v3 Drakkar</h3>
          <p style="margin:0 0 12px 0; font-size:0.78rem; color:#cbd5e0;">Escolha 1 das 3 cartas de buff/passiva (acumula durante a partida):</p>
          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(170px, 1fr)); gap:10px;">
            ${choices.map((c) => `
              <button type="button" class="arena-card-pick" data-card-id="${escapeHtml(c.id)}" style="background:rgba(30,22,14,0.95); border:1px solid #c89b3c; border-radius:6px; padding:12px 10px; color:#f0e6d2; cursor:pointer; text-align:center; min-height:110px;">
                <div style="font-size:1.6rem;">${c.icon || "🃏"}</div>
                <div style="font-weight:bold; color:#f6e05e; margin:4px 0; font-size:0.86rem;">${escapeHtml(c.name)}</div>
                <div style="font-size:0.74rem; color:#cbd5e0;">${escapeHtml(c.desc)}</div>
              </button>
            `).join("")}
          </div>
        </div>
      `;
      overlay.querySelectorAll(".arena-card-pick").forEach((btn) => {
        btn.addEventListener("click", () => {
          overlay.querySelectorAll(".arena-card-pick").forEach((b) => { b.disabled = true; });
          this.socket.emit("arena_choose_card", { cardId: btn.dataset.cardId });
        });
      });
    });

    this.socket.off("arena_choose_card_result");
    this.socket.on("arena_choose_card_result", (res = {}) => {
      const overlay = document.getElementById("modal-arena-deck");
      if (res.ok) {
        if (overlay) overlay.style.display = "none";
      } else if (overlay) {
        overlay.querySelectorAll(".arena-card-pick").forEach((b) => { b.disabled = false; });
      }
    });

    this.socket.off("arena_left");
    this.socket.on("arena_left", () => {
      const hud = document.getElementById("arena-drakkar-hud");
      if (hud) hud.remove();
      const deck = document.getElementById("modal-arena-deck");
      if (deck) deck.style.display = "none";
    });

    this.socket.off("arena_rooms_data");
    this.socket.on("arena_rooms_data", (data = {}) => {
      this._arenaRoomsCache = Array.isArray(data.rooms) ? data.rooms : [];
    });

    this.socket.off("arena_match_ended");
    this.socket.on("arena_match_ended", (res = {}) => {
      const hud = document.getElementById("arena-drakkar-hud");
      if (hud) hud.remove();
      const deck = document.getElementById("modal-arena-deck");
      if (deck) deck.style.display = "none";
      this.showGameToast(`🏆 Arena 3v3: ${res.outcome || "Encerrada"} (${res.scoreA} × ${res.scoreB}) • Histórico: ${res.wins || 0}V / ${res.losses || 0}D`, "success");
    });

    // Banner Global de World Boss com botão de Teleporte para Kaer Morhen + Contagem Regressiva
    this.socket.on("world_boss_announced", (data = {}) => {
      const existing = document.getElementById("world-boss-global-banner");
      if (existing) existing.remove();
      const banner = document.createElement("div");
      banner.id = "world-boss-global-banner";
      banner.style.cssText = "position:fixed; top:54px; left:50%; transform:translateX(-50%); z-index:9400; background:linear-gradient(135deg, rgba(45,14,14,0.96), rgba(18,12,8,0.96)); border:2px solid #ecc94b; border-radius:8px; padding:10px 16px; max-width:92vw; display:flex; align-items:center; gap:12px; flex-wrap:wrap; justify-content:center; box-shadow:0 8px 30px rgba(0,0,0,0.85); color:#fff5d6;";
      const expiresAt = Number(data.expiresAt || (Date.now() + (Number(data.durationMin || 5) * 60000)));
      banner.innerHTML = `
        <span style="font-weight:bold; font-size:0.88rem;">👑 ${escapeHtml(data.text || `World Boss ${data.bossName || ""} ativo em Kaer Morhen!`)}</span>
        <span id="wb-banner-timer" style="font-size:0.8rem; color:#fbd38d; font-weight:bold;"></span>
        <button type="button" id="btn-wb-global-tp" style="padding:6px 12px; min-height:38px; background:#b7791f; color:#fff; border:1px solid #f6e05e; border-radius:5px; font-weight:bold; cursor:pointer; font-size:0.8rem;">⚔️ Ir para Kaer Morhen (TP)</button>
        <button type="button" id="btn-wb-global-close" style="padding:4px 8px; background:transparent; color:#cbd5e0; border:1px solid #4a5568; border-radius:4px; cursor:pointer;">✕</button>
      `;
      document.body.appendChild(banner);
      const timerEl = banner.querySelector("#wb-banner-timer");
      const iv = setInterval(() => {
        if (!document.body.contains(banner)) { clearInterval(iv); return; }
        const rem = Math.max(0, Math.floor((expiresAt - Date.now()) / 1000));
        const mm = String(Math.floor(rem / 60)).padStart(2, "0");
        const ss = String(rem % 60).padStart(2, "0");
        if (timerEl) timerEl.textContent = `⏱️ ${mm}:${ss}`;
        if (rem <= 0) { clearInterval(iv); banner.remove(); }
      }, 1000);
      banner.querySelector("#btn-wb-global-tp")?.addEventListener("click", () => {
        this.socket.emit("world_boss_teleport");
        banner.remove();
      });
      banner.querySelector("#btn-wb-global-close")?.addEventListener("click", () => banner.remove());
      setTimeout(() => banner.remove(), 45000);
    });
    this.socket.on("world_boss_ended", (data = {}) => {
      document.getElementById("world-boss-global-banner")?.remove();
      if (data?.text) {
        this.showGameToast(data.text, data.status === "DERROTADO" ? "success" : "warning");
      }
    });

    // Modal Dedicado do Mestre Ferreiro Hattori — Estilo The Witcher 3 (2 Abas: Melhorar & Sintetizar)
    const hattoriSvgs = {
      anvil: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#c8a258" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10h16v3a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4v-3z"/><path d="M2 10h4"/><path d="M20 10c1.5 0 2-1 2-2H18"/><path d="M8 17v3h8v-3"/><path d="M6 20h12"/></svg>`,
      sword: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#c8a258" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 17.5L3 6V3h3l11.5 11.5"/><path d="M13 19l6-6"/><path d="M16 16l4 4"/></svg>`,
      rune: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#c8a258" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 19 8.5 12 22 5 8.5 12 2"/><line x1="12" y1="2" x2="12" y2="22"/><line x1="5" y1="8.5" x2="19" y2="8.5"/></svg>`,
      repair: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#d4d8dd" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>`,
      dismantle: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#c8a258" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 4l5 5-11 11H4v-5L15 4z"/><path d="M12 7l5 5"/></svg>`
    };
    const hattoriStatLabels = {
      attack: "Ataque Físico",
      magic_atk: "Poder Mágico",
      defense: "Defesa",
      magic_def: "Defesa Mágica",
      hp: "Vida",
      energy: "Vigor",
      speed: "Velocidade",
      crit_chance: "Crítico (%)",
      crit_damage: "Dano Crítico (%)",
      evasion: "Esquiva (%)",
      hp_regen: "Regen. Vida",
      energy_regen: "Regen. Vigor",
      phys_resistance: "Resist. Física (%)",
      elem_resistance: "Resist. Elemental (%)",
      res_debuff: "Resist. Debuff (%)",
      res_crit: "Resist. Crítico (%)"
    };
    const hattoriRarityBorder = {
      common: "#5a4933",
      uncommon: "#4f7a49",
      rare: "#476f95",
      epic: "#7b5394",
      legendary: "#c8a258"
    };
    const formatHattoriStatsList = (statsObj = {}, synthObj = {}) => {
      const entries = Object.entries(statsObj || {}).filter(([, v]) => Number(v) > 0);
      if (entries.length === 0) return `<div style="font-size:0.70rem;color:#8e8474;font-style:italic;">Sem atributos base</div>`;
      return entries.map(([k, v]) => {
        const sVal = Number(synthObj?.[k] || 0);
        const lbl = hattoriStatLabels[k] || k;
        return `<div style="display:flex;justify-content:space-between;align-items:center;font-size:0.72rem;padding:2px 0;font-variant-numeric:tabular-nums;">
          <span style="color:#bfb4a2;">${escapeHtml(lbl)}</span>
          <span style="color:#efe2c8;font-weight:700;">+${Number(v)}${sVal > 0 ? ` <span style="color:#68d391;font-size:0.66rem;">(+${sVal} Sint.)</span>` : ""}</span>
        </div>`;
      }).join("");
    };

    this.openHattoriModal = (initialTab = "upgrade") => {
      this.closeNpcDialog?.();
      this._hattoriTab = initialTab === "synth" ? "synth" : "upgrade";
      this._hattoriLastSynthFeedback = null;
      this.socket.emit("hattori_open");
    };
    this.socket.off("hattori_result");
    this.socket.on("hattori_result", (res = {}) => {
      this.showGameToast(res.text || "Ação concluída.", res.ok ? "success" : "warning");
      window.WitcherAudio?.playSfx(res.ok ? "forge" : "ui_denied", 80);
      const panel = document.querySelector("#modal-hattori-forge > div");
      if (panel) {
        const glow = res.ok ? "0 0 28px rgba(72,187,120,0.65)" : "0 0 28px rgba(190,56,56,0.65)";
        panel.style.transition = "box-shadow 0.2s ease";
        panel.style.boxShadow = glow;
        setTimeout(() => { if (panel) panel.style.boxShadow = ""; }, 450);
      }
    });
    this.socket.off("hattori_synth_result");
    this.socket.on("hattori_synth_result", (res = {}) => {
      this._hattoriLastSynthFeedback = res;
      if (res.removedSacrificeId && this._selectedSynthSacrificeId === res.removedSacrificeId) {
        this._selectedSynthSacrificeId = null;
      }
      if (this._renderHattoriCurrent) this._renderHattoriCurrent();
    });
    this.socket.off("hattori_data");
    this.socket.on("hattori_data", (data = {}) => {
      this.closeNpcDialog?.();
      this._lastHattoriData = data;
      let overlay = document.getElementById("modal-hattori-forge");
      if (!overlay) {
        overlay = document.createElement("div");
        overlay.id = "modal-hattori-forge";
        overlay.className = "modal-overlay";
        overlay.style.cssText = "position:fixed; inset:0; background:rgba(4,3,2,0.82); z-index:9200; display:flex; align-items:center; justify-content:center; padding:10px;";
        document.body.appendChild(overlay);
      }
      overlay.classList.remove("hidden");
      overlay.style.display = "flex";
      const weapons = data.weapons || [];
      const allMats = data.materials || [];
      if (!this._selectedHattoriId || !weapons.some((w) => w.inventoryId === this._selectedHattoriId)) {
        this._selectedHattoriId = weapons[0]?.inventoryId || null;
        this._hattoriSelectedMats = {};
      }
      if (!this._selectedSynthTargetId || !weapons.some((w) => w.inventoryId === this._selectedSynthTargetId)) {
        this._selectedSynthTargetId = this._selectedHattoriId || weapons[0]?.inventoryId || null;
      }
      this._hattoriSelectedMats = this._hattoriSelectedMats || {};
      this._hattoriTab = this._hattoriTab === "synth" ? "synth" : "upgrade";

      const isMatCompatible = (matId, cat) => {
        if (matId === "mat_eter" || matId === "mat_vermillion") return true;
        if (cat === "boots") return matId === "mat_vitriol";
        if (cat === "accessory") return matId === "mat_rubedo";
        if (cat === "armor") return matId === "mat_prata_meteorica";
        return matId === "mat_lingote_aco_negro" || matId === "mat_lingote_meteorito";
      };

      const renderHattori = () => {
        const isSynthTab = this._hattoriTab === "synth";
        const sel = weapons.find((w) => w.inventoryId === this._selectedHattoriId) || weapons[0] || null;
        const coin = `<span class="tw-coin-dot"></span>`;
        const selCat = sel?.category || "weapon";

        // Clamp selected quantities to owned bag counts & compatibility
        let totalChance = 0;
        const activeMatsList = [];
        for (const m of allMats) {
          const compat = sel ? isMatCompatible(m.itemId, selCat) : false;
          const curQty = compat ? Math.max(0, Math.min(Number(m.qty || 0), Number(this._hattoriSelectedMats[m.itemId] || 0))) : 0;
          this._hattoriSelectedMats[m.itemId] = curQty;
          if (curQty > 0) {
            const addPct = curQty * Number(m.chancePerUnit || 0);
            totalChance += addPct;
            activeMatsList.push({ ...m, selectedQty: curQty, addPct });
          }
        }
        totalChance = Math.min(100, totalChance);

        let bodyHtml = "";
        if (!isSynthTab) {
          const equipsHtml = weapons.length === 0
            ? `<div style="padding:14px;text-align:center;color:#a0998b;font-size:0.78rem;">Nenhum equipamento na mochila.</div>`
            : weapons.map((w) => {
                const active = sel && w.inventoryId === sel.inventoryId;
                const rarCol = hattoriRarityBorder[String(w.rarity || "common").toLowerCase()] || "#5a4933";
                return `
                  <button type="button" class="hattori-select-row" data-id="${escapeHtml(w.inventoryId)}" style="width:100%;display:flex;align-items:center;gap:10px;padding:7px 9px;margin-bottom:5px;border-radius:3px;text-align:left;cursor:pointer;background:${active ? "linear-gradient(180deg, rgba(58,43,24,0.96), rgba(26,20,14,0.98))" : "rgba(18,15,12,0.92)"};border:1px solid ${active ? "#c8a258" : rarCol};">
                    <div style="width:36px;height:36px;border-radius:3px;border:1px solid ${rarCol};background:#0d0b09;display:flex;align-items:center;justify-content:center;flex-shrink:0;overflow:hidden;">
                      ${this.renderItemIconHtml(w.iconUrl || "", w.name, 32)}
                    </div>
                    <div style="min-width:0;flex:1;">
                      <div style="color:#efe2c8;font-size:0.76rem;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(w.name)} ${w.upgradeLevel > 0 ? `<span style="color:#d4b26a;">+${w.upgradeLevel}</span>` : ""} ${w.synthCount > 0 ? `<span style="color:#68d391;font-size:0.65rem;">[Sint.${w.synthCount}x]</span>` : ""}</div>
                      <div style="font-size:0.65rem;color:#a99b84;font-variant-numeric:tabular-nums;">Dur: <b style="color:${w.durability <= 0 ? "#fc8181" : "#e2e8f0"};">${w.durability}/${w.maxDurability}</b> ${w.equipped ? `• <span style="color:#68d391;">Equipado</span>` : ""}</div>
                    </div>
                  </button>
                `;
              }).join("");

          const matsHtml = allMats.map((m) => {
            const compat = sel ? isMatCompatible(m.itemId, selCat) : false;
            const owned = Number(m.qty || 0);
            const curQ = Number(this._hattoriSelectedMats[m.itemId] || 0);
            const disabled = !compat || owned <= 0;
            return `
              <div class="hattori-mat-row ${disabled ? "disabled" : ""}" style="display:flex;align-items:center;justify-content:space-between;gap:6px;padding:6px 8px;background:rgba(16,13,10,0.92);border:1px solid ${curQ > 0 ? "#c8a258" : "#3d2e1e"};border-radius:3px;opacity:${compat ? 1 : 0.42};">
                <div style="display:flex;align-items:center;gap:8px;min-width:0;">
                  <div style="width:28px;height:28px;border-radius:3px;border:1px solid #4a3a26;background:#0d0b09;display:flex;align-items:center;justify-content:center;flex-shrink:0;overflow:hidden;">
                    ${this.renderItemIconHtml(m.iconUrl || "", m.name, 24)}
                  </div>
                  <div style="min-width:0;">
                    <div style="font-size:0.72rem;font-weight:700;color:#efe2c8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(m.name)}</div>
                    <div style="font-size:0.64rem;color:${compat ? "#68d391" : "#a0998b"};font-variant-numeric:tabular-nums;">+${m.chancePerUnit}%/un • Mochila: <b>${owned}</b></div>
                  </div>
                </div>
                <div style="display:flex;align-items:center;gap:4px;flex-shrink:0;">
                  <button type="button" class="hattori-mat-minus" data-mat="${escapeHtml(m.itemId)}" ${curQ <= 0 ? "disabled" : ""} style="width:24px;height:24px;background:#261d14;color:#dcc288;border:1px solid #6b5332;border-radius:2px;cursor:pointer;font-weight:800;">-</button>
                  <input type="number" min="0" max="${owned}" value="${curQ}" class="hattori-mat-input" data-mat="${escapeHtml(m.itemId)}" ${!compat || owned <= 0 ? "disabled" : ""} style="width:42px;height:24px;text-align:center;font-size:0.74rem;font-weight:700;font-variant-numeric:tabular-nums;color:#efe2c8;background:#0f0c09;border:1px solid #6b5332;border-radius:2px;" />
                  <button type="button" class="hattori-mat-plus" data-mat="${escapeHtml(m.itemId)}" ${!compat || curQ >= owned ? "disabled" : ""} style="width:24px;height:24px;background:#261d14;color:#dcc288;border:1px solid #6b5332;border-radius:2px;cursor:pointer;font-weight:800;">+</button>
                  <button type="button" class="hattori-mat-plus10" data-mat="${escapeHtml(m.itemId)}" ${!compat || curQ >= owned ? "disabled" : ""} style="height:24px;padding:0 5px;background:#261d14;color:#dcc288;border:1px solid #6b5332;border-radius:2px;cursor:pointer;font-size:0.68rem;font-weight:700;">+10</button>
                </div>
              </div>
            `;
          }).join("");

          let rightHtml = `<div style="padding:20px;text-align:center;color:#a0998b;font-size:0.82rem;">Selecione um equipamento à esquerda para colocar na Bigorna.</div>`;
          if (sel) {
            const statLbl = sel.isArmorOrBoots ? "DEF / HP" : "ATK / MAT";
            const curPct = sel.upgradeLevel * 12;
            const nu = sel.nextUpgrade;
            const hasGold = nu ? Number(data.gold || 0) >= Number(nu.gold || 0) : false;
            const barColor = totalChance >= 80 ? "#5aa469" : (totalChance >= 40 ? "#c8a258" : "#a93232");
            const rarCol = hattoriRarityBorder[String(sel.rarity || "common").toLowerCase()] || "#7d6338";
            rightHtml = `
              <div style="display:flex;align-items:center;gap:12px;border-bottom:1px solid rgba(125,99,56,0.4);padding-bottom:10px;margin-bottom:10px;">
                <div style="width:52px;height:52px;border-radius:3px;border:1.5px solid ${rarCol};background:#0d0b09;display:flex;align-items:center;justify-content:center;flex-shrink:0;overflow:hidden;">
                  ${this.renderItemIconHtml(sel.iconUrl || "", sel.name, 46)}
                </div>
                <div style="min-width:0;flex:1;">
                  <div style="color:#efe2c8;font-family:'Cinzel',serif;font-size:0.96rem;font-weight:700;">${escapeHtml(sel.name)} ${sel.upgradeLevel > 0 ? `<span style="color:#c8a258;">+${sel.upgradeLevel}</span>` : ""}</div>
                  <div style="font-size:0.72rem;color:#b8ad9b;font-variant-numeric:tabular-nums;">Raridade: <b>${escapeHtml(String(sel.rarity || "common").toUpperCase())}</b> • Durabilidade: <b>${sel.durability}/${sel.maxDurability}</b>${sel.synthCount > 0 ? ` • <span style="color:#68d391;">Sintetizado ${sel.synthCount}x</span>` : ""}</div>
                </div>
              </div>
              <div style="background:rgba(16,13,10,0.92);border:1px solid #4a3a26;border-radius:3px;padding:10px;margin-bottom:10px;font-size:0.78rem;line-height:1.45;font-variant-numeric:tabular-nums;">
                <div style="display:flex;justify-content:space-between;align-items:center;">
                  <span style="color:#bfb4a2;">Bônus de Forja Atual:</span>
                  <b style="color:#68d391;">+${curPct}% ${statLbl}</b>
                </div>
                ${nu ? `
                  <div style="display:flex;justify-content:space-between;align-items:center;margin-top:4px;">
                    <span style="color:#bfb4a2;">Próximo Nível (+${sel.upgradeLevel} → +${nu.targetLevel}):</span>
                    <b style="color:#dcc288;">+${nu.bonusPreviewPct}% ${statLbl}</b>
                  </div>
                  <div style="display:flex;justify-content:space-between;align-items:center;margin-top:4px;">
                    <span style="color:#bfb4a2;">Custo da Forja:</span>
                    <span>${coin} <b style="color:${hasGold ? "#dcc288" : "#fc8181"};">${nu.gold.toLocaleString()} Coroas</b></span>
                  </div>
                  <div style="margin-top:8px;">
                    <div style="display:flex;justify-content:space-between;font-size:0.74rem;margin-bottom:3px;">
                      <span style="color:#bfb4a2;">Chance de Sucesso:</span>
                      <b style="color:${barColor};">${totalChance}%</b>
                    </div>
                    <div style="width:100%;height:7px;background:#0c0a08;border:1px solid #4a3a26;border-radius:2px;overflow:hidden;">
                      <div style="width:${totalChance}%;height:100%;background:${barColor};transition:width 0.15s ease;"></div>
                    </div>
                  </div>
                  <div style="margin-top:8px;font-size:0.70rem;color:#b8ad9b;">
                    ${activeMatsList.length > 0
                      ? `Materiais na Bigorna: ${activeMatsList.map((m) => `<b>${m.selectedQty}x ${escapeHtml(m.name)}</b> (+${m.addPct}%)`).join(", ")}`
                      : `<span style="color:#d69e2e;">Adicione materiais compatíveis à esquerda para aumentar a chance até 100%.</span>`}
                  </div>
                ` : `<div style="color:#68d391;font-weight:700;margin-top:6px;">Equipamento no nível máximo (+10).</div>`}
              </div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                ${nu ? `<button type="button" class="hattori-act" data-act="upgrade" data-id="${escapeHtml(sel.inventoryId)}" ${activeMatsList.length === 0 || !hasGold ? "disabled" : ""} style="display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:9px 10px;font-family:'Cinzel',serif;font-size:0.74rem;font-weight:700;background:linear-gradient(180deg,#6e4e1e,#422e12);color:#f3e6cc;border:1px solid #c8a258;border-radius:3px;cursor:pointer;opacity:${activeMatsList.length > 0 && hasGold ? 1 : 0.45};">${hattoriSvgs.anvil}<span>Aprimorar (${totalChance}%)</span></button>` : `<button type="button" disabled style="padding:9px 10px;font-family:'Cinzel',serif;font-size:0.74rem;background:#1e1b18;color:#7a7266;border:1px solid #3a3126;border-radius:3px;">Nível Máximo</button>`}
                <button type="button" class="hattori-act" data-act="repair" data-id="${escapeHtml(sel.inventoryId)}" ${sel.repairCost <= 0 ? "disabled" : ""} style="display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:9px 10px;font-family:'Cinzel',serif;font-size:0.74rem;font-weight:700;background:linear-gradient(180deg,#26394d,#16222e);color:#dce8f5;border:1px solid #4e7094;border-radius:3px;cursor:pointer;opacity:${sel.repairCost > 0 ? 1 : 0.45};">${hattoriSvgs.repair}<span>Reparar (${sel.repairCost}g)</span></button>
                <button type="button" class="hattori-act" data-act="dismantle" data-id="${escapeHtml(sel.inventoryId)}" ${sel.equipped ? "disabled" : ""} style="display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:9px 10px;font-family:'Cinzel',serif;font-size:0.74rem;font-weight:700;background:linear-gradient(180deg,#3d2b16,#21170b);color:#e6d7b8;border:1px solid #7d6338;border-radius:3px;cursor:pointer;opacity:${sel.equipped ? 0.45 : 1};">${hattoriSvgs.dismantle}<span>Desmontar</span></button>
                <button type="button" class="hattori-act" data-act="sell" data-id="${escapeHtml(sel.inventoryId)}" ${sel.equipped ? "disabled" : ""} style="display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:9px 10px;font-family:'Cinzel',serif;font-size:0.74rem;font-weight:700;background:linear-gradient(180deg,#521b1b,#2d0e0e);color:#f3d6d6;border:1px solid #8c3838;border-radius:3px;cursor:pointer;opacity:${sel.equipped ? 0.45 : 1};"><span>Vender (${coin} ${sel.sellPrice}g)</span></button>
              </div>
            `;
          }
          bodyHtml = `
            <div class="hattori-forge-split">
              <div style="display:flex;flex-direction:column;gap:8px;">
                <div class="tw3-shop-panel-title">Equipamentos da Mochila</div>
                <div style="max-height:180px;overflow-y:auto;padding-right:4px;">${equipsHtml}</div>
                <div class="tw3-shop-panel-title">Materiais de Forja</div>
                <div style="max-height:190px;overflow-y:auto;display:flex;flex-direction:column;gap:5px;padding-right:4px;">${matsHtml}</div>
              </div>
              <div style="background:rgba(14,11,9,0.94);border:1px solid #6b5332;border-radius:3px;padding:12px;">${rightHtml}</div>
            </div>
          `;
        } else {
          // ABA 2 — SINTETIZAR EQUIPAMENTOS (3 Áreas Limpas)
          const target = weapons.find((w) => w.inventoryId === this._selectedSynthTargetId) || weapons[0] || null;
          const compatibleSacrifices = target
            ? weapons.filter((w) => !w.equipped && w.inventoryId !== target.inventoryId && w.category === target.category)
            : [];
          if (!compatibleSacrifices.some((w) => w.inventoryId === this._selectedSynthSacrificeId)) {
            this._selectedSynthSacrificeId = compatibleSacrifices[0]?.inventoryId || null;
          }
          const sacrifice = compatibleSacrifices.find((w) => w.inventoryId === this._selectedSynthSacrificeId) || null;
          const totalMelhorias = target ? (Number(target.upgradeLevel || 0) + Number(target.synthCount || 0)) : 0;
          const synthChance = Math.max(25, 60 - (totalMelhorias * 5));
          const chanceColor = synthChance >= 50 ? "#5aa469" : (synthChance >= 35 ? "#c8a258" : "#c55a44");

          const targetListHtml = weapons.length === 0
            ? `<div style="padding:12px;color:#a0998b;font-size:0.74rem;text-align:center;">Nenhum equipamento disponível.</div>`
            : weapons.map((w) => {
                const act = target && w.inventoryId === target.inventoryId;
                const rarCol = hattoriRarityBorder[String(w.rarity || "common").toLowerCase()] || "#5a4933";
                return `
                  <button type="button" class="hattori-synth-target-row" data-id="${escapeHtml(w.inventoryId)}" style="width:100%;display:flex;align-items:center;gap:8px;padding:6px 8px;margin-bottom:5px;border-radius:3px;text-align:left;cursor:pointer;background:${act ? "linear-gradient(180deg, rgba(58,43,24,0.96), rgba(26,20,14,0.98))" : "rgba(18,15,12,0.92)"};border:1px solid ${act ? "#c8a258" : rarCol};">
                    <div style="width:34px;height:34px;border-radius:3px;border:1px solid ${rarCol};background:#0d0b09;display:flex;align-items:center;justify-content:center;flex-shrink:0;overflow:hidden;">
                      ${this.renderItemIconHtml(w.iconUrl || "", w.name, 30)}
                    </div>
                    <div style="min-width:0;flex:1;">
                      <div style="color:#efe2c8;font-size:0.74rem;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(w.name)} ${w.upgradeLevel > 0 ? `<span style="color:#d4b26a;">+${w.upgradeLevel}</span>` : ""}</div>
                      <div style="font-size:0.64rem;color:#a99b84;">${w.equipped ? `<span style="color:#68d391;">Equipado</span>` : "Mochila"}${w.synthCount > 0 ? ` • <span style="color:#dcc288;">Sint. ${w.synthCount}x</span>` : ""}</div>
                    </div>
                  </button>
                `;
              }).join("");

          const sacListHtml = compatibleSacrifices.length === 0
            ? `<div style="padding:14px;color:#a0998b;font-size:0.74rem;text-align:center;">Nenhum equipamento compatível na mochila para sacrificar.<br><span style="font-size:0.66rem;color:#7a7266;">Precisa ser da mesma categoria e não estar equipado.</span></div>`
            : compatibleSacrifices.map((w) => {
                const act = sacrifice && w.inventoryId === sacrifice.inventoryId;
                const rarCol = hattoriRarityBorder[String(w.rarity || "common").toLowerCase()] || "#5a4933";
                return `
                  <button type="button" class="hattori-synth-sac-row" data-id="${escapeHtml(w.inventoryId)}" style="width:100%;display:flex;align-items:center;gap:8px;padding:6px 8px;margin-bottom:5px;border-radius:3px;text-align:left;cursor:pointer;background:${act ? "linear-gradient(180deg, rgba(64,26,22,0.96), rgba(26,14,12,0.98))" : "rgba(18,15,12,0.92)"};border:1px solid ${act ? "#c55a44" : rarCol};">
                    <div style="width:34px;height:34px;border-radius:3px;border:1px solid ${rarCol};background:#0d0b09;display:flex;align-items:center;justify-content:center;flex-shrink:0;overflow:hidden;">
                      ${this.renderItemIconHtml(w.iconUrl || "", w.name, 30)}
                    </div>
                    <div style="min-width:0;flex:1;">
                      <div style="color:#efe2c8;font-size:0.74rem;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(w.name)} ${w.upgradeLevel > 0 ? `<span style="color:#d4b26a;">+${w.upgradeLevel}</span>` : ""}</div>
                      <div style="font-size:0.64rem;color:#a99b84;">Sacrifício${w.synthCount > 0 ? ` • Sint. ${w.synthCount}x` : ""}</div>
                    </div>
                  </button>
                `;
              }).join("");

          const sacEntries = sacrifice ? Object.entries(sacrifice.effectiveStats || {}).filter(([, v]) => Number(v) > 0) : [];
          const previewHtml = !sacrifice
            ? `<div style="font-size:0.72rem;color:#8e8474;font-style:italic;text-align:center;">Selecione um item compatível na direita para ver os ganhos possíveis.</div>`
            : (sacEntries.length === 0
              ? `<div style="font-size:0.72rem;color:#fc8181;text-align:center;">Este item não possui atributos transferíveis.</div>`
              : sacEntries.map(([k, val]) => {
                  const minG = Math.max(1, Math.round(Number(val) * 0.05));
                  const maxG = Math.max(1, Math.round(Number(val) * 0.20));
                  return `<div style="display:flex;justify-content:space-between;font-size:0.73rem;padding:2px 0;font-variant-numeric:tabular-nums;">
                    <span style="color:#bfb4a2;">${escapeHtml(hattoriStatLabels[k] || k)}</span>
                    <b style="color:#68d391;">+${minG} até +${maxG}</b>
                  </div>`;
                }).join(""));

          const fb = this._hattoriLastSynthFeedback;
          const fbHtml = fb ? `
            <div class="tw3-synth-feedback ${fb.success ? "is-success" : "is-fail"}">
              <div style="font-family:'Cinzel',serif;font-weight:700;font-size:0.76rem;color:${fb.success ? "#68d391" : "#fc8181"};">
                ${fb.success ? `Sintetização Bem-Sucedida (${fb.rolledPct}% herdado)` : "Sintetização Falhou — Faísca Apagada"}
              </div>
              ${fb.success && fb.gainedStats ? `<div style="font-size:0.70rem;color:#efe2c8;margin-top:3px;">${Object.entries(fb.gainedStats).map(([k, v]) => `+${v} ${escapeHtml(hattoriStatLabels[k] || k)}`).join(" • ")}</div>` : ""}
            </div>
          ` : "";

          bodyHtml = `
            <div class="tw3-hattori-synth-grid">
              <!-- Esquerda: Item Principal -->
              <div class="tw3-synth-col">
                <div class="tw3-shop-panel-title">Item Principal (Recebe Status)</div>
                ${target ? `
                  <div style="display:flex;align-items:center;gap:10px;padding:8px;background:rgba(16,13,10,0.92);border:1px solid #7d6338;border-radius:3px;margin-bottom:8px;">
                    <div style="width:44px;height:44px;border-radius:3px;border:1px solid ${hattoriRarityBorder[String(target.rarity || "common").toLowerCase()] || "#7d6338"};background:#0d0b09;display:flex;align-items:center;justify-content:center;flex-shrink:0;">
                      ${this.renderItemIconHtml(target.iconUrl || "", target.name, 38)}
                    </div>
                    <div style="min-width:0;flex:1;">
                      <div style="font-family:'Cinzel',serif;font-size:0.80rem;font-weight:700;color:#efe2c8;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(target.name)}</div>
                      <div style="font-size:0.68rem;color:#c8a258;font-variant-numeric:tabular-nums;">+${target.upgradeLevel} • Sint. ${target.synthCount}x</div>
                    </div>
                  </div>
                  <div style="background:rgba(14,11,9,0.9);border:1px solid #3a2e20;border-radius:3px;padding:7px 9px;margin-bottom:8px;">
                    ${formatHattoriStatsList(target.effectiveStats, target.synthBonuses)}
                  </div>
                ` : ""}
                <div style="max-height:175px;overflow-y:auto;padding-right:3px;">${targetListHtml}</div>
              </div>

              <!-- Centro: Câmara de Sintetização -->
              <div class="tw3-synth-chamber">
                <div style="text-align:center;font-family:'Cinzel',serif;font-size:0.74rem;letter-spacing:0.1em;color:#c8a258;font-weight:700;">CÂMARA DE SINTETIZAÇÃO</div>
                <div style="text-align:center;padding:10px;background:rgba(12,10,8,0.94);border:1px solid #6b5332;border-radius:3px;">
                  <div style="font-size:0.68rem;color:#a99b84;text-transform:uppercase;letter-spacing:0.06em;">Chance de Sucesso</div>
                  <div style="font-family:'Cinzel',serif;font-size:2rem;font-weight:900;color:${chanceColor};font-variant-numeric:tabular-nums;line-height:1.15;">${synthChance}%</div>
                  <div style="font-size:0.66rem;color:#8e8474;margin-top:3px;">Base 60% • -5% por melhoria (${totalMelhorias}) • Mínimo 25%</div>
                </div>
                <div style="background:rgba(12,10,8,0.92);border:1px solid #4a3a26;border-radius:3px;padding:8px 10px;">
                  <div style="font-family:'Cinzel',serif;font-size:0.68rem;color:#dcc288;font-weight:700;margin-bottom:5px;border-bottom:1px solid rgba(125,99,56,0.3);padding-bottom:3px;">PREVIEW DE GANHO (RNG 5% A 20%)</div>
                  ${previewHtml}
                </div>
                <div style="font-size:0.68rem;color:#d6a97a;background:rgba(68,26,18,0.38);border:1px solid rgba(158,58,42,0.5);border-radius:3px;padding:7px 9px;line-height:1.35;">
                  O item sacrificado será consumido (mesmo em falha). O item principal permanece intacto.
                </div>
                ${fbHtml}
                <button type="button" id="btn-hattori-synthesize" ${!target || !sacrifice || sacEntries.length === 0 ? "disabled" : ""} style="display:inline-flex;align-items:center;justify-content:center;gap:7px;width:100%;padding:11px 12px;font-family:'Cinzel',serif;font-size:0.78rem;font-weight:800;letter-spacing:0.06em;background:linear-gradient(180deg,#6e4e1e,#3c290f);color:#f3e6cc;border:1.5px solid #c8a258;border-radius:3px;cursor:pointer;opacity:${target && sacrifice && sacEntries.length > 0 ? 1 : 0.45};">
                  ${hattoriSvgs.rune}<span>SINTETIZAR EQUIPAMENTO</span>
                </button>
              </div>

              <!-- Direita: Item a Sacrificar (Mochila) -->
              <div class="tw3-synth-col">
                <div class="tw3-shop-panel-title">Item a Sacrificar (Mochila)</div>
                ${sacrifice ? `
                  <div style="display:flex;align-items:center;gap:10px;padding:8px;background:rgba(28,14,12,0.92);border:1px solid #8c3838;border-radius:3px;margin-bottom:8px;">
                    <div style="width:44px;height:44px;border-radius:3px;border:1px solid ${hattoriRarityBorder[String(sacrifice.rarity || "common").toLowerCase()] || "#8c3838"};background:#0d0b09;display:flex;align-items:center;justify-content:center;flex-shrink:0;">
                      ${this.renderItemIconHtml(sacrifice.iconUrl || "", sacrifice.name, 38)}
                    </div>
                    <div style="min-width:0;flex:1;">
                      <div style="font-family:'Cinzel',serif;font-size:0.80rem;font-weight:700;color:#efe2c8;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(sacrifice.name)}</div>
                      <div style="font-size:0.68rem;color:#e08a7b;">Será consumido</div>
                    </div>
                  </div>
                ` : ""}
                <div style="max-height:245px;overflow-y:auto;padding-right:3px;">${sacListHtml}</div>
              </div>
            </div>
          `;
        }

        overlay.innerHTML = `
          <div class="modal-window tw3-hattori-modal">
            <div class="tw3-hattori-header">
              <div style="display:flex;align-items:center;gap:10px;">
                <div class="tw3-hattori-emblem">${hattoriSvgs.anvil}</div>
                <div>
                  <h3 style="margin:0;color:#efe2c8;font-family:'Cinzel',serif;font-size:1.02rem;letter-spacing:0.06em;">FORJA DE ÉIBHEAR HATTORI</h3>
                  <div style="font-size:0.74rem;color:#dcc288;margin-top:2px;font-variant-numeric:tabular-nums;">Mestre Ferreiro de Novigrad • ${coin} <b>${Number(data.gold || 0).toLocaleString()} Coroas</b></div>
                </div>
              </div>
              <button type="button" id="btn-close-hattori" style="min-width:34px;min-height:34px;background:#1f1812;color:#efe2c8;border:1px solid #7d6338;border-radius:3px;cursor:pointer;font-weight:700;">✕</button>
            </div>
            <div class="tw3-hattori-tabs tw3-hattori-tabs-prominent">
              <button type="button" class="tw3-hattori-tab ${!isSynthTab ? "is-active" : ""}" data-tab="upgrade">
                ${hattoriSvgs.sword}
                <span class="tw3-hattori-tab-texts">
                  <strong>MELHORAR</strong>
                  <small>Forja tradicional (+1 a +10) com materiais</small>
                </span>
              </button>
              <button type="button" class="tw3-hattori-tab tw3-hattori-tab-synth ${isSynthTab ? "is-active" : ""}" data-tab="synth">
                ${hattoriSvgs.rune}
                <span class="tw3-hattori-tab-texts">
                  <strong>SINTETIZAR <em class="tw3-hattori-new-badge">NOVO</em></strong>
                  <small>Sacrifique 1 item da mochila p/ herdar até 20% dos status</small>
                </span>
              </button>
            </div>
            ${bodyHtml}
          </div>
        `;
        overlay.querySelector("#btn-close-hattori")?.addEventListener("click", () => {
          overlay.classList.add("hidden");
          overlay.style.display = "none";
        });
        overlay.querySelectorAll(".tw3-hattori-tab").forEach((tBtn) => {
          tBtn.addEventListener("click", () => {
            this._hattoriTab = tBtn.dataset.tab === "synth" ? "synth" : "upgrade";
            this._hattoriLastSynthFeedback = null;
            renderHattori();
          });
        });
        overlay.querySelectorAll(".hattori-select-row").forEach((rBtn) => {
          rBtn.addEventListener("click", () => {
            this._selectedHattoriId = rBtn.dataset.id;
            this._hattoriSelectedMats = {};
            renderHattori();
          });
        });
        overlay.querySelectorAll(".hattori-synth-target-row").forEach((rBtn) => {
          rBtn.addEventListener("click", () => {
            this._selectedSynthTargetId = rBtn.dataset.id;
            this._hattoriLastSynthFeedback = null;
            renderHattori();
          });
        });
        overlay.querySelectorAll(".hattori-synth-sac-row").forEach((rBtn) => {
          rBtn.addEventListener("click", () => {
            this._selectedSynthSacrificeId = rBtn.dataset.id;
            this._hattoriLastSynthFeedback = null;
            renderHattori();
          });
        });
        overlay.querySelector("#btn-hattori-synthesize")?.addEventListener("click", () => {
          if (!this._selectedSynthTargetId || !this._selectedSynthSacrificeId) return;
          window.WitcherAudio?.playSfx("forge", 140);
          this.socket.emit("hattori_synthesize", {
            targetInventoryId: this._selectedSynthTargetId,
            sacrificeInventoryId: this._selectedSynthSacrificeId
          });
        });
        overlay.querySelectorAll(".hattori-mat-minus").forEach((btn) => {
          btn.addEventListener("click", () => {
            const mid = btn.dataset.mat;
            this._hattoriSelectedMats[mid] = Math.max(0, Number(this._hattoriSelectedMats[mid] || 0) - 1);
            renderHattori();
          });
        });
        overlay.querySelectorAll(".hattori-mat-plus").forEach((btn) => {
          btn.addEventListener("click", () => {
            const mid = btn.dataset.mat;
            this._hattoriSelectedMats[mid] = Number(this._hattoriSelectedMats[mid] || 0) + 1;
            renderHattori();
          });
        });
        overlay.querySelectorAll(".hattori-mat-plus10").forEach((btn) => {
          btn.addEventListener("click", () => {
            const mid = btn.dataset.mat;
            const mat = allMats.find((x) => x.itemId === mid);
            const maxOwned = Number(mat?.qty || 0);
            this._hattoriSelectedMats[mid] = Math.min(maxOwned, Number(this._hattoriSelectedMats[mid] || 0) + 10);
            renderHattori();
          });
        });
        overlay.querySelectorAll(".hattori-mat-input").forEach((inp) => {
          inp.addEventListener("change", () => {
            const mid = inp.dataset.mat;
            const mat = allMats.find((x) => x.itemId === mid);
            const maxOwned = Number(mat?.qty || 0);
            const val = Math.max(0, Math.min(maxOwned, Math.floor(Number(inp.value) || 0)));
            this._hattoriSelectedMats[mid] = val;
            renderHattori();
          });
        });
        overlay.querySelectorAll(".hattori-act").forEach((btn) => {
          btn.addEventListener("click", () => {
            const act = btn.dataset.act;
            const inventoryId = btn.dataset.id;
            if (act === "repair" || act === "upgrade" || act === "dismantle") {
              window.WitcherAudio?.playSfx("forge", 150);
            } else if (act === "sell") {
              window.WitcherAudio?.playSfx("ui_buy_sell", 100);
            }
            if (act === "repair") this.socket.emit("hattori_repair_weapon", { inventoryId });
            else if (act === "upgrade") {
              const materials = Object.entries(this._hattoriSelectedMats || {})
                .filter(([, q]) => Number(q) > 0)
                .map(([itemId, qty]) => ({ itemId, qty: Number(qty) }));
              this.socket.emit("hattori_upgrade_weapon", { inventoryId, materials });
            }
            else if (act === "dismantle") this.socket.emit("hattori_dismantle_weapon", { inventoryId });
            else if (act === "sell") this.socket.emit("hattori_sell_weapon", { inventoryId });
          });
        });
      };
      this._renderHattoriCurrent = renderHattori;
      renderHattori();
    });

    // Modal Dedicado do Laboratório Alquímico do Arminho — Layout TW3 2 Painéis
    this.openArminhoLabModal = () => {
      this.closeNpcDialog?.();
      this.socket?.emit("arminho_lab_open");
    };
    this.socket.off("arminho_lab_result");
    this.socket.on("arminho_lab_result", (res = {}) => {
      this.showGameToast(res.text || "Síntese concluída.", res.ok ? "success" : "warning");
      window.WitcherAudio?.playSfx(res.ok ? "heal" : "ui_denied", 80);
      const panel = document.querySelector("#modal-arminho-lab > div");
      if (panel) {
        const glow = res.ok ? "0 0 28px rgba(72,187,120,0.75)" : "0 0 28px rgba(245,101,101,0.75)";
        panel.style.transition = "box-shadow 0.2s ease";
        panel.style.boxShadow = glow;
        setTimeout(() => { if (panel) panel.style.boxShadow = ""; }, 450);
      }
    });
    this.socket.off("arminho_lab_data");
    this.socket.on("arminho_lab_data", (data = {}) => {
      this.closeNpcDialog?.();
      let overlay = document.getElementById("modal-arminho-lab");
      if (!overlay) {
        overlay = document.createElement("div");
        overlay.id = "modal-arminho-lab";
        overlay.className = "modal-overlay";
        overlay.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,0.8);z-index:9220;display:flex;align-items:center;justify-content:center;padding:10px;";
        document.body.appendChild(overlay);
      }
      overlay.classList.remove("hidden");
      overlay.style.display = "flex";

      const mats = data.materials || [];
      const recipes = data.recipes || [];
      this._arminhoSelectedMats = this._arminhoSelectedMats || {};
      if (!this._arminhoSelectedRecipeId && recipes[0]) {
        this._arminhoSelectedRecipeId = recipes[0].id;
      }

      const renderLab = () => {
        let somaPct = 0;
        for (const m of mats) {
          const clamped = Math.max(0, Math.min(Number(m.qty || 0), Number(this._arminhoSelectedMats[m.itemId] || 0)));
          this._arminhoSelectedMats[m.itemId] = clamped;
          somaPct += clamped * Number(m.pctPerUnit || 0);
        }

        const matsHtml = mats.map((m) => {
          const owned = Number(m.qty || 0);
          const curQ = Number(this._arminhoSelectedMats[m.itemId] || 0);
          return `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;padding:5px 8px;background:rgba(16,12,8,0.94);border:1px solid ${curQ > 0 ? "#22c55e" : "#3d2e1e"};border-radius:5px;opacity:${owned > 0 ? 1 : 0.45};">
              <div style="display:flex;align-items:center;gap:7px;min-width:0;">
                ${this.renderItemIconHtml(m.iconUrl || "🧪", m.name, 26)}
                <div style="min-width:0;">
                  <div style="font-size:0.72rem;font-weight:700;color:#f5ebd6;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(m.name)}</div>
                  <div style="font-size:0.64rem;color:#68d391;">+${m.pctPerUnit}%/un · Mochila: <b>${owned}</b></div>
                </div>
              </div>
              <div style="display:flex;align-items:center;gap:4px;flex-shrink:0;">
                <button type="button" class="arminho-mat-minus" data-mat="${escapeHtml(m.itemId)}" ${curQ <= 0 ? "disabled" : ""} style="width:24px;height:24px;background:#2d2015;color:#f6e05e;border:1px solid #5a4228;border-radius:4px;cursor:pointer;font-weight:800;">-</button>
                <input type="number" min="0" max="${owned}" value="${curQ}" class="arminho-mat-input" data-mat="${escapeHtml(m.itemId)}" ${owned <= 0 ? "disabled" : ""} style="width:42px;height:24px;text-align:center;font-size:0.74rem;font-weight:800;color:#f6e05e;background:#120d08;border:1px solid #5a4228;border-radius:4px;" />
                <button type="button" class="arminho-mat-plus" data-mat="${escapeHtml(m.itemId)}" ${curQ >= owned ? "disabled" : ""} style="width:24px;height:24px;background:#2d2015;color:#f6e05e;border:1px solid #5a4228;border-radius:4px;cursor:pointer;font-weight:800;">+</button>
                <button type="button" class="arminho-mat-plus10" data-mat="${escapeHtml(m.itemId)}" ${curQ >= owned ? "disabled" : ""} style="height:24px;padding:0 5px;background:#2d2015;color:#f6e05e;border:1px solid #5a4228;border-radius:4px;cursor:pointer;font-size:0.68rem;font-weight:800;">+10</button>
              </div>
            </div>
          `;
        }).join("");

        const selRec = recipes.find((r) => r.id === this._arminhoSelectedRecipeId) || recipes[0];
        const chancePct = selRec ? (somaPct >= selRec.costPct ? 100 : Math.min(99, Math.round((somaPct / selRec.costPct) * 100))) : 0;
        const barCol = chancePct >= 80 ? "#48bb78" : (chancePct >= 40 ? "#ecc94b" : "#f56565");

        const recipesHtml = recipes.map((r) => {
          const active = selRec && selRec.id === r.id;
          const isElixir = r.id === "elixir_elfico";
          const recIconSrc = isElixir
            ? "/assets/icons/witcher3/icon_tw3_misc_010.png"
            : "/assets/icons/witcher3/icon_tw3_misc_013.png";
          return `
            <button type="button" class="arminho-rec-btn" data-rec="${escapeHtml(r.id)}" style="width:100%;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 9px;border-radius:6px;text-align:left;cursor:pointer;background:${active ? "rgba(52,38,18,0.96)" : "rgba(18,14,10,0.9)"};border:1.5px solid ${active ? "#f6e05e" : "#4a3828"};">
              <div style="display:flex;align-items:center;gap:8px;min-width:0;">
                <img src="${recIconSrc}" alt="${escapeHtml(r.name)}" style="width:24px;height:24px;object-fit:contain;vertical-align:middle;border-radius:4px;border:1.5px solid ${escapeHtml(r.color)};background:rgba(0,0,0,0.45);flex-shrink:0;">
                <div style="min-width:0;">
                  <div style="color:#f5ebd6;font-size:0.78rem;font-weight:800;">${escapeHtml(r.name)}</div>
                  <div style="color:#a89b82;font-size:0.66rem;">${escapeHtml(r.effect)}</div>
                </div>
              </div>
              <span style="font-size:0.72rem;font-weight:800;color:#f6e05e;flex-shrink:0;">${r.costPct}%</span>
            </button>
          `;
        }).join("");

        overlay.innerHTML = `
          <div class="modal-window" style="width:96vw;max-width:900px;max-height:92dvh;overflow-y:auto;background:#14100c;border:2px solid #c89b3c;border-radius:8px;padding:14px;color:#f0e6d2;">
            <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #3d2c1c;padding-bottom:8px;margin-bottom:10px;">
              <div>
                <h3 style="margin:0;color:#ecc94b;font-size:1rem;">🧪 Laboratório Alquímico do Arminho</h3>
                <div style="font-size:0.74rem;color:#a89b82;margin-top:2px;">Combine materiais alquímicos da mochila para sintetizar Auras e o Elixir Élfico.</div>
              </div>
              <button type="button" id="btn-close-arminho" style="min-width:36px;min-height:36px;background:#2d2015;color:#f0e6d2;border:1px solid #c89b3c;border-radius:5px;cursor:pointer;">✕</button>
            </div>
            <div class="tw3-shop-columns">
              <div class="tw3-shop-panel">
                <div class="tw3-shop-panel-title">🌿 Materiais Alquímicos (${somaPct}% acumulados)</div>
                <div style="max-height:320px;overflow-y:auto;display:flex;flex-direction:column;gap:5px;">${matsHtml}</div>
              </div>
              <div class="tw3-shop-panel">
                <div class="tw3-shop-panel-title">⚗️ Fórmulas de Síntese</div>
                <div style="display:flex;flex-direction:column;gap:6px;">${recipesHtml}</div>
                ${selRec ? `
                  <div style="margin-top:8px;padding:8px 10px;background:rgba(16,12,8,0.95);border:1px solid #4a3828;border-radius:5px;">
                    <div style="display:flex;justify-content:space-between;font-size:0.75rem;margin-bottom:4px;">
                      <span>Alvo: <b>${escapeHtml(selRec.name)}</b> (${somaPct}% / ${selRec.costPct}%)</span>
                      <b style="color:${barCol};">${chancePct}% sucesso</b>
                    </div>
                    <div style="width:100%;height:10px;background:#1a140e;border:1px solid #4a3828;border-radius:999px;overflow:hidden;">
                      <div style="width:${chancePct}%;height:100%;background:${barCol};transition:width 0.15s ease;"></div>
                    </div>
                    <div style="display:flex;justify-content:space-between;font-size:0.72rem;color:#cbd5e0;margin-top:6px;">
                      <span>Custo da Síntese: <b style="color:${Number(data.gold || 0) >= Number(selRec.goldCost || 0) ? "#f6e05e" : "#fc8181"};">${Number(selRec.goldCost || 0).toLocaleString()} Coroas</b></span>
                      <span>Saldo: <b style="color:#f6e05e;">${Number(data.gold || 0).toLocaleString()} Coroas</b></span>
                    </div>
                    <button type="button" id="btn-arminho-craft" class="witcher-btn primary-btn" ${somaPct <= 0 || Number(data.gold || 0) < Number(selRec.goldCost || 0) ? "disabled" : ""} style="width:100%;margin-top:8px;padding:8px;font-size:0.8rem;font-weight:800;">🧪 Sintetizar (${chancePct}% · ${Number(selRec.goldCost || 0)} Coroas)</button>
                  </div>
                ` : ""}
              </div>
            </div>
          </div>
        `;

        overlay.querySelector("#btn-close-arminho")?.addEventListener("click", () => {
          overlay.classList.add("hidden");
          overlay.style.display = "none";
        });
        overlay.querySelectorAll(".arminho-mat-minus").forEach((b) => {
          b.addEventListener("click", () => {
            const mid = b.dataset.mat;
            this._arminhoSelectedMats[mid] = Math.max(0, Number(this._arminhoSelectedMats[mid] || 0) - 1);
            renderLab();
          });
        });
        overlay.querySelectorAll(".arminho-mat-plus").forEach((b) => {
          b.addEventListener("click", () => {
            const mid = b.dataset.mat;
            this._arminhoSelectedMats[mid] = Number(this._arminhoSelectedMats[mid] || 0) + 1;
            renderLab();
          });
        });
        overlay.querySelectorAll(".arminho-mat-plus10").forEach((b) => {
          b.addEventListener("click", () => {
            const mid = b.dataset.mat;
            const mat = mats.find((x) => x.itemId === mid);
            const maxOwned = Number(mat?.qty || 0);
            this._arminhoSelectedMats[mid] = Math.min(maxOwned, Number(this._arminhoSelectedMats[mid] || 0) + 10);
            renderLab();
          });
        });
        overlay.querySelectorAll(".arminho-mat-input").forEach((inp) => {
          inp.addEventListener("change", () => {
            const mid = inp.dataset.mat;
            const mat = mats.find((x) => x.itemId === mid);
            const maxOwned = Number(mat?.qty || 0);
            const val = Math.max(0, Math.min(maxOwned, Math.floor(Number(inp.value) || 0)));
            this._arminhoSelectedMats[mid] = val;
            renderLab();
          });
        });
        overlay.querySelectorAll(".arminho-rec-btn").forEach((b) => {
          b.addEventListener("click", () => {
            this._arminhoSelectedRecipeId = b.dataset.rec;
            renderLab();
          });
        });
        overlay.querySelector("#btn-arminho-craft")?.addEventListener("click", () => {
          if (!selRec) return;
          window.WitcherAudio?.playSfx("ui_buy_sell", 80);
          const materials = Object.entries(this._arminhoSelectedMats || {})
            .filter(([, q]) => Number(q) > 0)
            .map(([itemId, qty]) => ({ itemId, qty: Number(qty) }));
          this.socket?.emit("arminho_lab_craft", { recipeId: selRec.id, materials });
        });
      };
      renderLab();
    });

    this.socket.off("shop_buy_success");
    this.socket.on("shop_buy_success", (bought) => {
      window.WitcherAudio?.playSfx("ui_buy_sell", 80);
      if (!bought) return;
      const shopModal = document.getElementById("modal-npc-shop");
      if (shopModal && !shopModal.classList.contains("hidden")) {
        this._renderTw3ShopLayout();
      }
      const t = String(bought.type || "").toLowerCase();
      if (["consumable", "potion", "elixir", "bomb", "oil"].includes(t)) {
        const invItem = (this.inventory || []).find((i) => i.item_id === bought.itemId) || {
          id: bought.inventoryId, item_id: bought.itemId, name: bought.name, type: bought.type, icon_url: bought.icon_url, quantity: bought.quantity
        };
        this.promptQuickbarShortcut(invItem);
      }
    });

    this.socket.on("kaen_hologram_granted", (data) => {
      this.showGameToast?.(data?.message || "✨ Você recebeu o Holograma de Kaen Glahel! Capítulo 6 desbloqueado!", "success");
    });

    this.socket.on("hunt_event_banner", (data = {}) => {
      let banner = document.getElementById("hunt-event-join-banner");
      if (data.status !== "lobby" && data.status !== "active") {
        banner?.remove();
        document.getElementById("hunt-event-hud")?.remove();
        return;
      }
      const inHuntMap = this.localPlayerState?.mapId === "mapa_cacada_wild_hunt";
      if (inHuntMap) {
        banner?.remove();
        return;
      }
      if (!banner) {
        banner = document.createElement("div");
        banner.id = "hunt-event-join-banner";
        banner.style.cssText = "position:fixed; top:74px; left:50%; transform:translateX(-50%); z-index:9500; background:linear-gradient(135deg, rgba(44,24,64,0.95), rgba(20,16,12,0.95)); border:1px solid #ecc94b; border-radius:8px; padding:8px 14px; display:flex; align-items:center; gap:12px; box-shadow:0 4px 18px rgba(0,0,0,0.7); color:#fefcbf; font-size:12px;";
        document.body.appendChild(banner);
      }
      banner.innerHTML = `
        <span>${escapeHtml(data.message || "🏹 Evento de Caçada (Lv 150) aberto!")}</span>
        <button type="button" id="btn-join-hunt-event" style="background:#b7791f; border:1px solid #f6e05e; color:#fff; font-weight:bold; padding:4px 10px; border-radius:5px; cursor:pointer; font-size:11px;">🏹 Entrar na Caçada</button>
      `;
      document.getElementById("btn-join-hunt-event")?.addEventListener("click", () => {
        this.socket.emit("join_hunt_event");
        banner?.remove();
      });
    });

    this.socket.on("hunt_event_state", (st = {}) => {
      document.getElementById("hunt-event-join-banner")?.remove();
      let hud = document.getElementById("hunt-event-hud");
      if (st.status !== "active" || this.localPlayerState?.mapId !== "mapa_cacada_wild_hunt") {
        hud?.remove();
        return;
      }
      if (!hud) {
        hud = document.createElement("div");
        hud.id = "hunt-event-hud";
        hud.style.cssText = "position:fixed; top:72px; left:50%; transform:translateX(-50%); z-index:9500; background:rgba(18,12,24,0.92); border:1px solid #ecc94b; border-radius:8px; padding:6px 16px; color:#fefcbf; font-family:'Cinzel',Georgia,serif; font-size:13px; font-weight:bold; letter-spacing:0.5px; box-shadow:0 4px 16px rgba(0,0,0,0.65); white-space:nowrap;";
        document.body.appendChild(hud);
      }
      const rem = Math.max(0, Number(st.remainingSec || 0));
      const mm = String(Math.floor(rem / 60)).padStart(2, "0");
      const ss = String(rem % 60).padStart(2, "0");
      hud.textContent = `🏹 CAÇADA LV. 150 | ⏱️ ${mm}:${ss} | 💀 Restantes: ${st.remainingMonsters ?? 0} / ${st.totalMonsters ?? 0}`;
    });

    this.socket.on("hunt_event_result", (res = {}) => {
      document.getElementById("hunt-event-hud")?.remove();
      document.getElementById("hunt-event-result-modal")?.remove();
      const modal = document.createElement("div");
      modal.id = "hunt-event-result-modal";
      modal.style.cssText = "position:fixed; inset:0; z-index:9900; background:rgba(0,0,0,0.72); display:flex; align-items:center; justify-content:center;";
      modal.innerHTML = `
        <div style="background:#17120d; border:2px solid #ecc94b; border-radius:10px; padding:22px 26px; max-width:420px; width:90vw; text-align:center; color:#f0e6d2; box-shadow:0 8px 30px rgba(0,0,0,0.85);">
          <h3 style="margin:0 0 8px 0; font-family:'Cinzel',Georgia,serif; color:${res.cleared ? "#f6e05e" : "#fc8181"};">
            ${res.cleared ? "🏆 CAÇADA CONCLUÍDA!" : "⏱️ TEMPO ESGOTADO NA CAÇADA"}
          </h3>
          <p style="margin:6px 0; font-size:13px;">Tempo decorrido: <strong>${res.elapsedSec || 0}s</strong></p>
          <p style="margin:6px 0; font-size:13px;">Monstros abatidos: <strong>${res.killedMonsters || 0} / ${res.totalMonsters || 0}</strong></p>
          <p style="margin:10px 0 16px 0; font-size:15px; color:#63b3ed; font-weight:bold;">💠 Recompensa: +${res.florinsReward || 1} Florin(s)!</p>
          <button type="button" id="btn-hunt-return-pomar" class="btn-primary" style="padding:8px 16px;">Voltar ao Pomar Branco</button>
          <div style="margin-top:8px; font-size:11px; color:#a0aec0;">Retorno automático em 10 segundos...</div>
        </div>
      `;
      document.body.appendChild(modal);
      document.getElementById("btn-hunt-return-pomar")?.addEventListener("click", () => {
        modal.remove();
        this.socket.emit("leave_hunt_event");
      });
      setTimeout(() => modal.remove(), 11000);
    });

    this.socket.on("hunt_event_force_return", () => {
      document.getElementById("hunt-event-hud")?.remove();
      document.getElementById("hunt-event-result-modal")?.remove();
      if (this.localPlayerState?.mapId === "mapa_cacada_wild_hunt") {
        this.socket.emit("leave_hunt_event");
      }
    });

    this.socket.off("conjunction_instance_state");
    this.socket.on("conjunction_instance_state", (st = {}) => {
      let hud = document.getElementById("conjunction-instance-hud");
      if (!st || !st.active || !String(this.localPlayerState?.mapId || "").startsWith("inst_conj_")) {
        hud?.remove();
        return;
      }
      if (!hud) {
        hud = document.createElement("div");
        hud.id = "conjunction-instance-hud";
        hud.style.cssText = "position:fixed;top:62px;left:50%;transform:translateX(-50%);z-index:9200;display:flex;align-items:center;gap:12px;background:rgba(18,10,30,0.94);border:1.5px solid #b794f4;border-radius:10px;padding:7px 14px;color:#f3e8ff;font-size:13px;font-weight:700;box-shadow:0 6px 24px rgba(0,0,0,0.6);";
        document.body.appendChild(hud);
      }
      const bossName = this.escapeHtml?.(st.bossName || "Boss") || (st.bossName || "Boss");
      const bossLv = Number(st.bossLevel || 15);
      const votedIds = Array.isArray(st.votedPlayerIds) ? st.votedPlayerIds : [];
      const myVoted = this.localPlayerState?.id && votedIds.includes(this.localPlayerState.id);
      if (st.bossDefeated) {
        hud.innerHTML = `
          <span>🌀 Conjunção Concluída: ${bossName} (Nv. ${bossLv})</span>
          <button id="btn-conjunction-leave-victory" style="background:linear-gradient(135deg,#2f855a,#38a169);border:1px solid #9ae6b4;color:#fff;padding:6px 12px;border-radius:6px;cursor:pointer;font-weight:800;">🚪 Sair para o Pomar Branco</button>
        `;
        document.getElementById("btn-conjunction-leave-victory")?.addEventListener("click", () => {
          this.socket.emit("conjunction_leave_victory");
        });
      } else {
        hud.innerHTML = `
          <span>🌀 ${bossName} (Nv. ${bossLv}) • Drops 50%</span>
          <button id="btn-conjunction-surrender" style="background:${myVoted ? "#9b2c2c" : "#2d3748"};border:1px solid ${myVoted ? "#feb2b2" : "#cbd5e0"};color:#fff;padding:5px 10px;border-radius:6px;cursor:pointer;font-weight:700;">🏳️ Desistir (${Number(st.surrenderVotes || 0)}/${Number(st.totalMembers || 1)})</button>
        `;
        document.getElementById("btn-conjunction-surrender")?.addEventListener("click", () => {
          this.socket.emit("conjunction_vote_surrender");
        });
      }
    });

    this.socket.on("open_kaen_hologram_dialog", (data = {}) => {
      const lv = Number(data?.playerLevel || this.localPlayerState?.level || 1);
      const lvOk = lv >= 50;
      const opts = [];
      if (lvOk) {
        opts.push({ text: "🌀 Teleportar para Daevon — Kaedwen (Cap. 6)", action: "kaen_tp" });
      }
      opts.push({ text: "Fechar", action: "close" });
      window.dispatchEvent(new CustomEvent("show_npc_dialog", {
        detail: {
          speaker: "Kaen Glahel (Holograma)",
          title: "Artefato Arcano Aen Elle",
          text: lvOk
            ? "Saudações, campeão de Pomar Branco. Meu holograma reconheceu seus feitos. Deseja cruzar o véu para Daevon — Kaedwen (Capítulo 6 — DLC Autoral)?"
            : `Seu espírito ainda precisa amadurecer antes de atravessar para Daevon — Kaedwen (Requer Nível 50+; atual Lv.${lv}).`,
          avatar: "/assets/items/holograma_kaen_glahel.svg",
          options: opts,
          onSelectOption: (opt) => {
            document.getElementById("modal-npc-dialog")?.classList.add("hidden");
            if (opt?.action === "kaen_tp") {
              this.socket.emit("kaen_hologram_teleport");
            }
          }
        }
      }));
    });

    this.socket.on("open_scroll_fast_travel", () => {
      this.openModal("modal-map");
      this.loadAndRenderWorldMapFastTravel?.();
    });

    this.socket.on("fast_travel_error", (msgText) => {
      if (window.WitcherLoading) {
        window.WitcherLoading.hide();
      }
      const text = typeof msgText === "string" ? msgText : (msgText?.message || "⚔️ Não foi possível viajar agora.");
      let toast = document.getElementById("combat-travel-toast");
      if (!toast) {
        toast = document.createElement("div");
        toast.id = "combat-travel-toast";
        toast.style.cssText = [
          "position:fixed",
          "top:84px",
          "left:50%",
          "transform:translateX(-50%)",
          "z-index:99999",
          "background:rgba(24,12,12,0.94)",
          "border:1px solid #e53e3e",
          "box-shadow:0 6px 24px rgba(0,0,0,0.65)",
          "color:#fed7d7",
          "padding:10px 20px",
          "border-radius:8px",
          "font-family:'Cinzel',Georgia,serif",
          "font-size:14px",
          "font-weight:bold",
          "letter-spacing:0.3px",
          "pointer-events:none",
          "transition:opacity 0.25s ease"
        ].join(";");
        document.body.appendChild(toast);
      }
      toast.textContent = text;
      toast.style.opacity = "1";
      toast.style.display = "block";
      clearTimeout(toast._hideTimer);
      toast._hideTimer = setTimeout(() => {
        toast.style.opacity = "0";
        setTimeout(() => { toast.style.display = "none"; }, 260);
      }, 3200);
    });

    this.socket.on("loot_collected", (data) => {
      const txt = `[Saque] Você obteve: ${data.item.quantity}x ${data.item.name}!`;
      if (!this.isTechnicalNoise?.(txt)) {
        const msg = document.createElement("div");
        msg.className = "chat-msg loot";
        msg.dataset.channel = "loot";
        msg.innerText = txt;
        container.appendChild(msg);
        this.filterChatMessages();
        container.scrollTop = container.scrollHeight;
      }
      this.socket.emit("get_inventory");
    });

    this.socket.on("gold_gained", (data) => {
      const txt = `[Ouro] ${data.amount >= 0 ? `+${data.amount}` : data.amount} Coroas Temerianas.`;
      if (this.isTechnicalNoise?.(txt)) return;
      const msg = document.createElement("div");
      msg.className = "chat-msg loot";
      msg.dataset.channel = "loot";
      msg.innerText = txt;
      container.appendChild(msg);
      this.filterChatMessages();
      container.scrollTop = container.scrollHeight;
    });

    this.socket.on("florins_gained", (data) => {
      const amt = Number(data?.amount || 0);
      if (Number.isFinite(Number(data?.totalFlorins))) {
        if (this.playerStats) this.playerStats.florins = Number(data.totalFlorins);
        const balEl = document.getElementById("dev-gm-florins-bal");
        if (balEl) balEl.textContent = String(Number(data.totalFlorins));
      }
      if (amt > 0) {
        const msg = document.createElement("div");
        msg.className = "chat-msg loot";
        msg.dataset.channel = "loot";
        msg.innerText = `[Florins] +${amt} Florin${amt > 1 ? "s" : ""} creditado${amt > 1 ? "s" : ""} na sua conta!`;
        container.appendChild(msg);
        this.filterChatMessages();
        container.scrollTop = container.scrollHeight;
      }
    });

    // Atualização em tempo real do Bestiário ao abater qualquer criatura
    this.socket.off("quest_progress_updated");
    this.socket.on("quest_progress_updated", (data) => {
      if (!data || !data.monsterCode) return;
      const code = String(data.monsterCode).trim();
      const killCount = Number(data.killCount ?? 0);
      this.localPlayerState = this.localPlayerState || {};
      this.localPlayerState.flags = this.localPlayerState.flags || {};
      const prev = Number(this.localPlayerState.flags[`kills_${code}`] || 0);
      this.localPlayerState.flags[`kills_${code}`] = killCount;

      // Se a criatura ainda não estava no bestiaryData local, garante que a lista re-renderize imediatamente
      if (Array.isArray(this.bestiaryData)) {
        this.renderBestiaryCategories();
        if (this.activeBestiaryCreature) {
          this.selectBestiaryCreature(this.activeBestiaryCreature);
        }
      }
      if (prev === 0) {
        this.showGameToast?.(`📖 Bestiário atualizado: nova criatura registrada (${code})!`, "success");
      }
    });

    this.socket.on("exp_gained", (data) => {
      const msg = document.createElement("div");
      msg.className = "chat-msg exp";
      msg.dataset.channel = "loot";
      msg.innerText = `[EXP] +${data.amount} Pontos de Experiência obtidos!`;
      if (this.localPlayerState) {
        const prevLvl = Number(this.localPlayerState.level || 1);
        if (data.level) this.localPlayerState.level = Number(data.level);
        if (data.currentExp !== undefined) {
          this.localPlayerState.exp = Number(data.currentExp);
          this.lastKnownExp = Number(data.currentExp);
        }
        if (data.expToNext) {
          this.localPlayerState.expToNext = Number(data.expToNext);
          this.lastKnownExpToNext = Number(data.expToNext);
        }
        this.updatePlayerHUD(this.localPlayerState);
        this.updateCharacterSheet(this.localPlayerState);
        if (data.leveledUp || (data.level && Number(data.level) !== prevLvl)) {
          if (this.currentSkills) {
            this.setupHotbar(this.currentSkills, this.selectedHeroId || this.localPlayerState.heroId);
          }
          window.dispatchEvent(new CustomEvent("player_level_up", { detail: { level: Number(data.level) } }));
        }
      }
      if (data.leveledUp) {
        msg.innerHTML += ` <b style="color: #ecc94b;">⭐ SUBIU DE NÍVEL: Nv. ${data.level}! ⭐</b>`;
      }
      container.appendChild(msg);
      this.filterChatMessages();
      container.scrollTop = container.scrollHeight;
    });

    this.socket.off("inventory_data");
    this.socket.on("inventory_data", (data) => {
      const items = data.items || data;
      this.inventory = items;
      this.cachedInventory = items;
      if (data.gold !== undefined) {
        this.currentGold = Number(data.gold || 0);
        if (this.localPlayerState) {
          this.localPlayerState.gold = this.currentGold;
          this.updatePlayerHUD(this.localPlayerState);
        } else {
          const shopGoldEl = document.getElementById("npc-shop-gold");
          if (shopGoldEl) shopGoldEl.innerHTML = `<span class="tw-coin-dot"></span> ${this.currentGold.toLocaleString()} Coroas`;
        }
      }
      this.renderInventory(items);
      this.populateMarketSellDropdown(items);
      const shopModal = document.getElementById("modal-npc-shop");
      if (shopModal && !shopModal.classList.contains("hidden")) {
        this._renderTw3ShopLayout();
      }
    });

    this.socket.off("open_runa_ofieri_modal");
    this.socket.on("open_runa_ofieri_modal", (data) => {
      this.openRunaOfieriModal(data);
    });

    this.socket.off("runa_ofieri_result");
    this.socket.on("runa_ofieri_result", (res) => {
      if (res?.ok) {
        const modal = document.getElementById("modal-runa-ofieri");
        if (modal) modal.remove();
      }
      if (res?.text) {
        this.addChatMessage?.("Sistema", res.text, res.ok ? "#68d391" : "#fc8181");
      }
    });

    // Correio Socket Events
    this.socket.off("mail_data");
    this.socket.on("mail_data", (mails) => {
      this.renderMailbox(mails);
    });

    // Mercado / Casa de Leilões Socket Events
    this.socket.off("market_data");
    this.socket.on("market_data", (data = {}) => {
      this._marketListings = Array.isArray(data.listings) ? data.listings : [];
      this._marketServerNow = Number(data.serverNow || Date.now());
      if (data.gold !== undefined) {
        this.currentGold = Number(data.gold || 0);
        if (this.localPlayerState) this.localPlayerState.gold = this.currentGold;
      }
      if (data.florins !== undefined) {
        this.currentFlorins = Number(data.florins || 0);
        if (this.localPlayerState) this.localPlayerState.florins = this.currentFlorins;
      }
      this.renderMarketBrowse(this._marketListings);
    });
  }

  filterChatMessages() {
    const container = document.getElementById("chat-messages-container");
    if (!container) return;
    const tab = this.currentChatTab;

    container.childNodes.forEach((node) => {
      if (node.nodeType !== 1) return;
      const ch = node.dataset.channel || "general";

      if (tab === "general") {
        node.style.display = (ch === "general" || ch === "global" || ch === "local") ? "" : "none";
      } else if (tab === "party") {
        node.style.display = (ch === "party") ? "" : "none";
      } else if (tab === "guild") {
        node.style.display = (ch === "guild") ? "" : "none";
      } else if (tab === "events" || tab === "system") {
        node.style.display = (ch === "events" || ch === "system" || ch === "loot" || ch === "exp") ? "" : "none";
      } else if (tab === "loot") {
        node.style.display = (ch === "loot" || ch === "exp") ? "" : "none";
      }
    });
  }

  initQuestTracker() {
    const btnToggle = document.getElementById("btn-toggle-quest");
    const content = document.getElementById("quest-content");
    const trackerBox = document.getElementById("quest-tracker");
    const isMobileViewport = window.innerWidth <= 920 || window.innerHeight <= 500 || ("ontouchstart" in window);

    if (btnToggle && content) {
      if (isMobileViewport) {
        content.classList.add("hidden");
        btnToggle.innerText = "+";
      }
      const toggleFn = () => {
        content.classList.toggle("hidden");
        btnToggle.innerText = content.classList.contains("hidden") ? "+" : "−";
      };
      btnToggle.addEventListener("click", (e) => {
        e.stopPropagation();
        toggleFn();
      });
      trackerBox?.querySelector(".quest-tracker-header, .tw3-quest-header")?.addEventListener("click", toggleFn);
    }
    this.initQuestsModal();
    this.initBestiaryModal();
  }

  initQuestsModal() {
    const tabBtns = document.querySelectorAll(".quest-tab-btn");
    tabBtns.forEach(btn => {
      btn.addEventListener("click", () => {
        tabBtns.forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        this.currentQuestCategory = btn.dataset.qcat;
        this.renderQuestsList();
      });
    });
    this.currentQuestCategory = "missoes";
    this.renderQuestsList();
  }

  async renderQuestsList() {
    const listContainer = document.getElementById("quest-list-items");
    if (!listContainer) return;

    if (!this.cachedQuestsList || this.cachedQuestsList.length === 0) {
      try {
        const res = await fetch("/api/quests");
        if (res.ok) {
          const rows = await res.json();
          this.cachedQuestsList = rows.map(r => ({
            id: r.id,
            category: r.category || "missoes",
            title: r.title,
            level: r.level_req || 1,
            desc: r.description,
            lore: r.lore || r.description,
            target_type: r.target_type,
            target_count: r.target_count || 1,
            objectives: [
              { text: r.description || "Completar os requerimentos deste contrato.", done: false }
            ],
            rewards: `${r.reward_gold || 50} Coroas • ${r.reward_exp || 150} EXP`,
            status: r.status || "active",
            tracked: false
          }));
        }
      } catch (err) {
        console.warn("[Quests] Erro ao carregar missões da API:", err);
      }
    }

    const allQuests = this.cachedQuestsList || [];
    const activeCategory = this.currentQuestCategory || "missoes";
    const progressMap = this.characterQuestProgress || {};
    // Quadro de Avisos exibe SOMENTE missões realmente aceitas (active) ou concluídas (completed) pelo jogador!
    const filtered = allQuests.filter(q => {
      const prog = progressMap[q.id];
      if (!prog) return false;
      if (activeCategory === "done") return prog.status === "completed" || prog.status === "done";
      return q.category === activeCategory && prog.status === "active";
    });

    listContainer.innerHTML = "";

    if (filtered.length === 0) {
      listContainer.innerHTML = `<div style="grid-column: 1/-1; padding: 24px; color: #a89478; font-style: italic; text-align: center;">📜 Nenhum contrato ou aviso pregado nesta categoria no momento.</div>`;
      const emptyState = document.getElementById("notice-empty-state");
      const activeView = document.getElementById("notice-active-view");
      if (emptyState) emptyState.classList.remove("hidden");
      if (activeView) activeView.classList.add("hidden");
      return;
    }

    this.initQuestSocketEvents();
    if (this.socket && !this._questSyncRequested) {
      this._questSyncRequested = true;
      this.socket.emit("quest_sync");
    }

    const progMap = this.characterQuestProgress || {};
    filtered.forEach((q, idx) => {
      const cq = progMap[q.id];
      const cleanLevel = escapeHtml(String(q.level || 1).replace(/^nv\.?\s*/i, ''));
      const sheet = document.createElement("div");
      sheet.className = `notice-parchment-sheet ${idx === 0 ? "active" : ""}`;
      const statusSeal = cq
        ? (cq.status === "completed" ? "✓ Concluída" : `⚔️ Progresso: ${Number(cq.progress || 0)}/${Number(cq.target_count || q.target_count || 1)}`)
        : (q.tracked ? "★ Rastreando" : "◆ Disponível");
      sheet.innerHTML = `
        <div class="nail-head"></div>
        <div class="notice-sheet-header">
          <span class="notice-sheet-title">${escapeHtml(q.title)}</span>
          <span class="notice-sheet-lvl">Nv. ${cleanLevel}</span>
        </div>
        <p class="notice-sheet-snippet">${escapeHtml(q.desc)}</p>
        <div class="notice-sheet-seal">${statusSeal}</div>
      `;

      sheet.addEventListener("click", () => {
        document.querySelectorAll(".notice-parchment-sheet").forEach(s => s.classList.remove("active"));
        sheet.classList.add("active");
        this.selectNoticeContract(q);
      });

      listContainer.appendChild(sheet);
    });

    // Seleciona o primeiro por padrão e atualiza o rastreador flutuante do HUD
    if (filtered[0]) {
      this.selectNoticeContract(filtered[0]);
      const trackedQuest = filtered.find(q => q.tracked) || filtered[0];
      this.showQuestDetails(trackedQuest);
    }
  }

  selectNoticeContract(q) {
    if (!q) return;
    this.selectedNotice = q;

    const emptyState = document.getElementById("notice-empty-state");
    const activeView = document.getElementById("notice-active-view");
    if (emptyState) emptyState.classList.add("hidden");
    if (activeView) activeView.classList.remove("hidden");

    const lvlEl = document.getElementById("notice-view-level");
    const catEl = document.getElementById("notice-view-category");
    const titleEl = document.getElementById("notice-view-title");
    const loreEl = document.getElementById("notice-view-lore");
    const objEl = document.getElementById("notice-view-objectives");
    const rewEl = document.getElementById("notice-view-rewards");
    const trackBtn = document.getElementById("btn-track-notice");

    const cq = (this.characterQuestProgress || {})[q.id];
    const progress = Number(cq?.progress || 0);
    const targetCount = Math.max(1, Number(cq?.target_count || q.target_count || 1));
    const isAccepted = Boolean(cq && cq.status === "active");
    const isCompleted = Boolean(cq && cq.status === "completed");
    const canTurnIn = isAccepted && (progress >= targetCount || Boolean(q.target_item_id || cq?.target_item_id));

    const cleanLevel = String(q.level || 1).replace(/^nv\.?\s*/i, '');
    if (lvlEl) lvlEl.textContent = `Nv. ${cleanLevel}`;
    if (catEl) catEl.innerHTML = q.category === "contratos" ? '<img src="/assets/icons/witchericon.png" alt="" style="width:14px;height:14px;border-radius:3px;vertical-align:middle;margin-right:4px;object-fit:cover;">CONTRATO DE BRUXO' : "📜 AVISO OFICIAL";
    if (titleEl) titleEl.textContent = q.title;
    if (loreEl) loreEl.textContent = `"${q.lore || q.desc}"`;
    if (rewEl) rewEl.innerHTML = `💰 ${escapeHtml(q.rewards)}`;

    if (objEl) {
      const progLine = isCompleted
        ? `<li style="color:#68d391;font-weight:bold;">✓ Missão concluída (${targetCount}/${targetCount})</li>`
        : (isAccepted
          ? `<li style="color:#ecc94b;font-weight:bold;">⚔️ Progresso atual: ${progress}/${targetCount}</li>`
          : `<li style="color:#a0aec0;">○ Ainda não aceita (Meta: ${targetCount})</li>`);
      objEl.innerHTML = (q.objectives || [{ text: q.desc }]).map(o => `
        <li>• ${escapeHtml(o.text || o)}</li>
      `).join('') + progLine;
    }

    if (trackBtn) {
      trackBtn.disabled = isCompleted;
      if (isCompleted) {
        trackBtn.textContent = "✓ MISSÃO CONCLUÍDA";
        trackBtn.onclick = null;
      } else if (canTurnIn) {
        trackBtn.textContent = `🎁 ENTREGAR MISSÃO (${progress}/${targetCount})`;
        trackBtn.onclick = () => {
          if (trackBtn.disabled) return;
          trackBtn.disabled = true;
          this.socket?.emit("quest_turn_in", { questId: q.id, npcId: q.npc_id || null });
          setTimeout(() => { trackBtn.disabled = false; }, 1800);
        };
      } else if (isAccepted) {
        trackBtn.textContent = `★ EM PROGRESSO (${progress}/${targetCount}) — RASTREAR`;
        trackBtn.onclick = () => {
          q.tracked = true;
          this.showQuestDetails(q);
          this.showGameToast(`Missão "${q.title}" fixada no HUD (${progress}/${targetCount}).`, "info");
        };
      } else {
        trackBtn.textContent = "⚔️ ACEITAR MISSÃO";
        trackBtn.onclick = () => {
          q.tracked = true;
          this.socket?.emit("quest_accept", { questId: q.id });
          this.showQuestDetails(q);
        };
      }
    }
  }

  showQuestDetails(q) {
    const tracker = document.getElementById("quest-content");
    if (!tracker) return;

    if (!q) {
      tracker.innerHTML = `
        <div class="tw3-quest-no-active">NENHUM CONTRATO ATIVO</div>
      `;
      return;
    }

    const cq = (this.characterQuestProgress || {})[q.id];
    const progress = Number(cq?.progress || 0);
    const targetCount = Math.max(1, Number(cq?.target_count || q.target_count || 1));
    const cleanLevel = String(q.level || 1).replace(/^nv\.?\s*/i, '');
    const titleText = `${q.title} (NV. ${cleanLevel})`.toUpperCase();
    const progBadge = cq ? ` (${progress}/${targetCount})` : "";

    // Atualiza título curto no cabeçalho do rastreador para modo colapsado no mobile
    const questHeaderTitle = document.querySelector("#quest-tracker .quest-tracker-title, #quest-tracker .tw3-quest-header-title");
    if (questHeaderTitle) {
      questHeaderTitle.textContent = `${q.title}${progBadge}`;
    }

    // Evita duplicação da descrição: exibe apenas título + objetivos únicos (sem repetir q.desc em negrito + bolinha)
    const rawObjectives = (q.objectives && q.objectives.length > 0)
      ? q.objectives
      : [{ text: q.desc || "Completar os objetivos deste contrato.", done: false }];
    const seenTexts = new Set();
    const uniqueObjectives = rawObjectives.filter((obj) => {
      const txt = String(typeof obj === "object" ? obj.text : obj || "").trim();
      const norm = txt.toLowerCase();
      if (!txt || seenTexts.has(norm)) return false;
      seenTexts.add(norm);
      return true;
    });

    tracker.innerHTML = `
      <div class="tw3-quest-active-item">
        <div class="tw3-quest-title">${escapeHtml(titleText)}${escapeHtml(progBadge)}</div>
        <div class="tw3-quest-sub-objectives">
          ${uniqueObjectives.map(obj => {
            const isDone = (typeof obj === 'object' ? obj.done : false) || (cq && cq.status === "completed");
            const rawText = String(typeof obj === 'object' ? obj.text : obj || "");
            const shortText = rawText.length > 90 ? `${rawText.slice(0, 87)}...` : rawText;
            return `
              <div class="tw3-quest-sub-step ${isDone ? 'done' : ''}">
                <span class="step-bullet">${isDone ? '✓' : '○'}</span> ${escapeHtml(shortText)}${cq ? ` <strong style="color:#ecc94b;">(${progress}/${targetCount})</strong>` : ""}
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  async loadBestiary() {
    const charId = this.localPlayerState?.id || "";
    try {
      const url = charId ? `/api/bestiary?characterId=${encodeURIComponent(charId)}` : "/api/bestiary";
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) {
          this.bestiaryData = data;
          const catFilter = document.getElementById("bestiary-category-filter");
          if (catFilter && catFilter.options.length <= 1) {
            const cats = data[0]?.categoriesMeta || [
              "Necrófago", "Constructo", "Relicto", "Vampiro", "Draconídeo",
              "Insectóide", "Híbrido", "Amaldiçoado", "Ogroide", "Fera", "Espectral", "Outros"
            ];
            for (const c of cats) {
              const opt = document.createElement("option");
              opt.value = c;
              opt.textContent = c;
              catFilter.appendChild(opt);
            }
          }
          this.renderBestiaryCategories();
          return;
        }
      }
    } catch (err) {
      console.warn("[Bestiary] Falha ao consultar /api/bestiary:", err);
    }
  }

  async initBestiaryModal() {
    this._bestiaryPage = 1;
    this._bestiaryPageSize = 8;
    if (!this._bestiaryControlsBound) {
      this._bestiaryControlsBound = true;
      document.getElementById("bestiary-search-input")?.addEventListener("input", () => {
        this._bestiaryPage = 1;
        this._bestiaryDetailId = null;
        this.renderBestiaryCategories();
      });
      document.getElementById("bestiary-category-filter")?.addEventListener("change", () => {
        this._bestiaryPage = 1;
        this._bestiaryDetailId = null;
        this.renderBestiaryCategories();
      });
      document.getElementById("bestiary-sort-select")?.addEventListener("change", () => {
        this._bestiaryPage = 1;
        this._bestiaryDetailId = null;
        this.renderBestiaryCategories();
      });
      document.getElementById("bestiary-prev-page")?.addEventListener("click", () => {
        if ((this._bestiaryPage || 1) > 1) {
          this._bestiaryPage -= 1;
          this.renderBestiaryCategories();
        }
      });
      document.getElementById("bestiary-next-page")?.addEventListener("click", () => {
        this._bestiaryPage = (this._bestiaryPage || 1) + 1;
        this.renderBestiaryCategories();
      });
    }
    await this.loadBestiary();
  }

  renderBestiaryCategories() {
    const gridEl = document.getElementById("bestiary-grid");
    const detailEl = document.getElementById("bestiary-detail-view");
    const counterEl = document.getElementById("bestiary-global-counter");
    const pageLabelEl = document.getElementById("bestiary-page-label");
    const prevBtn = document.getElementById("bestiary-prev-page");
    const nextBtn = document.getElementById("bestiary-next-page");
    const pagBar = document.getElementById("bestiary-pagination");
    if (!gridEl) return;

    const list = Array.isArray(this.bestiaryData) ? this.bestiaryData : [];
    const playerFlags = this.localPlayerState?.flags || {};
    const enriched = list.map((c) => {
      const code = String(c.code || c.id).toLowerCase();
      const kills = Math.max(Number(c.kills || 0), Number(playerFlags[`kills_${code}`] || 0));
      const unlocked = kills >= 20 || Boolean(c.unlocked);
      return { ...c, code, kills, unlocked };
    });

    const totalUnlocked = enriched.filter((c) => c.unlocked).length;
    if (counterEl) {
      counterEl.textContent = `Desbloqueados: ${totalUnlocked} / ${enriched.length}`;
    }

    if (this._bestiaryDetailId) {
      const found = enriched.find((c) => c.code === this._bestiaryDetailId);
      if (found && found.unlocked && detailEl) {
        gridEl.classList.add("hidden");
        detailEl.classList.remove("hidden");
        if (pagBar) pagBar.style.display = "none";
        this.selectBestiaryCreature(found);
        return;
      }
      this._bestiaryDetailId = null;
    }

    gridEl.classList.remove("hidden");
    detailEl?.classList.add("hidden");
    if (pagBar) pagBar.style.display = "flex";

    const q = String(document.getElementById("bestiary-search-input")?.value || "").trim().toLowerCase();
    const catFilter = String(document.getElementById("bestiary-category-filter")?.value || "ALL");
    const sortBy = String(document.getElementById("bestiary-sort-select")?.value || "level_asc");

    const filtered = enriched.filter((c) => {
      if (catFilter !== "ALL" && c.category !== catFilter) return false;
      if (q && !String(c.name || "").toLowerCase().includes(q) && !c.code.includes(q)) return false;
      return true;
    });

    filtered.sort((a, b) => {
      if (sortBy === "level_desc") return (b.level - a.level) || String(a.name).localeCompare(String(b.name), "pt-BR");
      if (sortBy === "name_asc") return String(a.name).localeCompare(String(b.name), "pt-BR");
      return (a.level - b.level) || String(a.name).localeCompare(String(b.name), "pt-BR");
    });

    const pageSize = this._bestiaryPageSize || 8;
    const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
    this._bestiaryPage = Math.max(1, Math.min(totalPages, this._bestiaryPage || 1));
    const startIdx = (this._bestiaryPage - 1) * pageSize;
    const pageItems = filtered.slice(startIdx, startIdx + pageSize);

    if (pageLabelEl) pageLabelEl.textContent = `Página ${this._bestiaryPage} de ${totalPages} (${filtered.length} criaturas)`;
    if (prevBtn) prevBtn.disabled = this._bestiaryPage <= 1;
    if (nextBtn) nextBtn.disabled = this._bestiaryPage >= totalPages;

    const TIER_LABEL = { normal: "Normal", miniboss: "Mini-Boss", boss: "Boss", world_boss: "World Boss" };
    gridEl.innerHTML = "";

    if (pageItems.length === 0) {
      gridEl.innerHTML = `<div style="grid-column:1/-1; text-align:center; padding:32px; color:#a89b82;">Nenhuma criatura encontrada com os filtros atuais.</div>`;
      return;
    }

    for (const c of pageItems) {
      const card = document.createElement("div");
      const pct = Math.min(100, Math.round((c.kills / 20) * 100));
      const bgStyle = c.pattern === "1x1"
        ? `background-image:url('${escapeHtml(c.sprite)}'); background-size:contain; background-position:center; background-repeat:no-repeat;`
        : `background-image:url('${escapeHtml(c.sprite)}'); background-size:400% 400%; background-position:33.333% 0%; background-repeat:no-repeat;`;
      const silFilter = c.unlocked ? "" : "filter: brightness(0) contrast(1.2); opacity: 0.85;";

      card.style.cssText = `
        background:rgba(20,16,12,0.92);
        border:1px solid ${c.unlocked ? "#c89b3c" : "#3a2d20"};
        border-radius:8px; padding:10px; display:flex; flex-direction:column; gap:6px;
        cursor:${c.unlocked ? "pointer" : "default"}; transition:transform 0.15s ease;
      `;
      card.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; font-size:10px;">
          <span style="color:#ecc94b; font-weight:bold; text-transform:uppercase;">${escapeHtml(c.category)}</span>
          <span style="background:rgba(200,155,60,0.18); color:#f0e6d2; padding:1px 6px; border-radius:3px;">Nv. ${c.level} · ${escapeHtml(TIER_LABEL[c.tier] || "Normal")}</span>
        </div>
        <div style="height:86px; display:flex; align-items:center; justify-content:center; background:radial-gradient(circle, rgba(200,155,60,0.12), transparent 70%); border-radius:6px;">
          <div style="width:78px; height:78px; ${bgStyle} ${silFilter}"></div>
        </div>
        <div style="font-family:'Cinzel',Georgia,serif; font-size:13px; font-weight:bold; color:${c.unlocked ? "#f6e05e" : "#a0aec0"}; text-align:center; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
          ${escapeHtml(c.unlocked ? c.name : "??? (Silhueta)")}
        </div>
        ${c.unlocked
          ? `<div style="font-size:10px; color:#9ae6b4; text-align:center;">✅ Desbloqueado (${c.kills} abates) · Clique para ler</div>`
          : `<div>
               <div style="display:flex; justify-content:space-between; font-size:10px; color:#cbd5e0; margin-bottom:3px;">
                 <span>Abates</span><span>${Math.min(20, c.kills)} / 20</span>
               </div>
               <div style="height:6px; background:#2d241b; border-radius:3px; overflow:hidden;">
                 <div style="width:${pct}%; height:100%; background:linear-gradient(90deg,#b7791f,#ecc94b);"></div>
               </div>
             </div>`
        }
      `;
      if (c.unlocked) {
        card.addEventListener("click", () => {
          this._bestiaryDetailId = c.code;
          this.renderBestiaryCategories();
        });
      }
      gridEl.appendChild(card);
    }
  }

  selectBestiaryCreature(creature) {
    const detailEl = document.getElementById("bestiary-detail-view");
    if (!creature || !detailEl) return;
    this.activeBestiaryCreature = creature;
    const TIER_LABEL = { normal: "Monstro Normal", miniboss: "Mini-Boss", boss: "Boss", world_boss: "World Boss" };
    const bgStyle = creature.pattern === "1x1"
      ? `background-image:url('${escapeHtml(creature.sprite)}'); background-size:contain; background-position:center; background-repeat:no-repeat;`
      : `background-image:url('${escapeHtml(creature.sprite)}'); background-size:400% 400%; background-position:33.333% 0%; background-repeat:no-repeat;`;

    const habitatHtml = (creature.habitat || []).map((h) => `<span style="background:rgba(72,187,120,0.16); border:1px solid #48bb78; color:#9ae6b4; padding:2px 7px; border-radius:4px; font-size:11px;">🗺️ ${escapeHtml(h)}</span>`).join(" ");
    const resHtml = (creature.resistances && creature.resistances.length > 0)
      ? creature.resistances.map((r) => `<span style="background:rgba(246,173,85,0.16); border:1px solid #ed8936; color:#fbd38d; padding:2px 7px; border-radius:4px; font-size:11px;">🛡️ ${escapeHtml(r)}</span>`).join(" ")
      : `<span style="color:#a0aec0; font-size:11px;">Sem resistências especiais</span>`;
    const skillsHtml = (creature.skills && creature.skills.length > 0)
      ? creature.skills.map((s) => `<span style="background:rgba(159,122,234,0.16); border:1px solid #9f7aea; color:#d6bcfa; padding:2px 7px; border-radius:4px; font-size:11px;">⚡ ${escapeHtml(s.name)}</span>`).join(" ")
      : `<span style="color:#a0aec0; font-size:11px;">Ataques físicos básicos</span>`;
    const dropsHtml = (creature.drops && creature.drops.length > 0)
      ? creature.drops.map((d) => `<span style="background:rgba(200,155,60,0.16); border:1px solid #c89b3c; color:#f6e05e; padding:2px 7px; border-radius:4px; font-size:11px;">💎 ${escapeHtml(d.name)} (${d.chancePct}%)</span>`).join(" ")
      : `<span style="color:#a0aec0; font-size:11px;">Sem drops cadastrados</span>`;

    detailEl.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
        <button type="button" id="bestiary-back-grid" class="btn-secondary" style="padding:5px 12px; font-size:12px;">◀ Voltar para Páginas</button>
        <span style="font-size:12px; color:#9ae6b4; font-weight:bold;">⚔️ Total de Abates: ${creature.kills}</span>
      </div>
      <div style="display:grid; grid-template-columns:220px 1fr; gap:16px; background:rgba(18,14,10,0.92); border:1px solid #c89b3c; border-radius:8px; padding:16px;">
        <div style="display:flex; flex-direction:column; align-items:center; justify-content:center; background:radial-gradient(circle, rgba(200,155,60,0.15), rgba(10,8,6,0.9)); border:1px solid #3a2d20; border-radius:8px; padding:14px;">
          <div style="width:140px; height:140px; ${bgStyle}"></div>
          <div style="margin-top:8px; font-size:11px; color:#f6e05e; font-weight:bold;">${escapeHtml(TIER_LABEL[creature.tier] || "Monstro")} · Nv. ${creature.level}</div>
          <div style="font-size:11px; color:#cbd5e0; margin-top:4px;">HP: ${creature.stats?.hp || 0} | ATK: ${creature.stats?.atk || 0} | DEF: ${creature.stats?.def || 0}</div>
        </div>
        <div style="display:flex; flex-direction:column; gap:10px;">
          <div>
            <span style="font-size:11px; color:#ecc94b; text-transform:uppercase; font-weight:bold;">${escapeHtml(creature.category)}</span>
            <h3 style="margin:2px 0 0 0; font-family:'Cinzel',Georgia,serif; font-size:20px; color:#f6e05e;">${escapeHtml(creature.name)}</h3>
          </div>
          <p style="margin:0; font-size:13px; line-height:1.5; color:#e2d5b5;">${escapeHtml(creature.lore || "")}</p>
          <div><strong style="font-size:11px; color:#a89b82;">HABITAT:</strong><div style="display:flex; flex-wrap:wrap; gap:5px; margin-top:4px;">${habitatHtml}</div></div>
          <div><strong style="font-size:11px; color:#a89b82;">RESISTÊNCIAS & IMUNIDADES:</strong><div style="display:flex; flex-wrap:wrap; gap:5px; margin-top:4px;">${resHtml}</div></div>
          <div><strong style="font-size:11px; color:#a89b82;">HABILIDADES CONHECIDAS:</strong><div style="display:flex; flex-wrap:wrap; gap:5px; margin-top:4px;">${skillsHtml}</div></div>
          <div><strong style="font-size:11px; color:#a89b82;">ESPÓLIOS:</strong><div style="display:flex; flex-wrap:wrap; gap:5px; margin-top:4px;">${dropsHtml}</div></div>
        </div>
      </div>
    `;
    document.getElementById("bestiary-back-grid")?.addEventListener("click", () => {
      this._bestiaryDetailId = null;
      this.renderBestiaryCategories();
    });
  }

  initPartySystem() {
    this.partyMembers = [];

    const inviteBtn = document.getElementById("btn-party-invite");
    const inviteInput = document.getElementById("input-party-invite");
    const leaveBtn = document.getElementById("btn-party-leave");

    inviteBtn?.addEventListener("click", () => {
      const name = inviteInput?.value.trim();
      if (!name) {
        this.showGameToast("[Grupo] Digite o nome do companheiro para convidar.", "warning");
        return;
      }
      inviteInput.value = "";
      this.socket.emit("party_invite", { targetName: name });
    });

    leaveBtn?.addEventListener("click", () => {
      this.socket.emit("party_leave");
    });

    // Convite de grupo recebido
    this.socket?.off("party_invite_received");
    this.socket?.on("party_invite_received", async (data) => {
      const accept = await window.customConfirm(
        `⚔️ ${data.fromName} (${data.fromHero}, Nv. ${data.fromLevel}) convidou você para o grupo de caça.\n\nDeseja aceitar e compartilhar EXP e Missões?`,
        "Convite de Grupo de Caçada"
      );
      if (accept) {
        this.socket.emit("party_accept", { fromId: data.fromId });
      }
    });

    // Atualização de Membros do Grupo
    this.socket?.off("party_update");
    this.socket?.on("party_update", (members) => {
      this.partyMembers = members || [];
      this.updatePartyHUD(members);
    });

    // Abas de Grupo e Amigos Online
    const tabParty = document.getElementById("tab-btn-party");
    const tabFriends = document.getElementById("tab-btn-friends");
    const partyView = document.getElementById("party-member-view");

    tabParty?.addEventListener("click", () => {
      tabParty.classList.add("active");
      tabFriends?.classList.remove("active");
      if (partyView) partyView.style.display = "";
      const friendsView = document.getElementById("friends-list-view");
      if (friendsView) friendsView.style.display = "none";
    });

    tabFriends?.addEventListener("click", () => {
      tabFriends.classList.add("active");
      tabParty?.classList.remove("active");
      if (partyView) partyView.style.display = "none";
      let friendsView = document.getElementById("friends-list-view");
      if (!friendsView) {
        friendsView = document.createElement("div");
        friendsView.id = "friends-list-view";
        friendsView.style.marginTop = "8px";
        partyView?.parentElement?.appendChild(friendsView);
      }
      friendsView.style.display = "";
      friendsView.innerHTML = `<p style="color:#8c827a; font-style:italic; padding:8px;">Buscando amigos online...</p>`;
      this.socket.emit("friends_list");
    });

    this.socket?.off("friends_data");
    this.socket?.on("friends_data", (friends) => {
      const friendsView = document.getElementById("friends-list-view");
      if (!friendsView) return;
      friendsView.innerHTML = "";
      if (!friends || friends.length === 0) {
        friendsView.innerHTML = `
          <p style="color:#a0998b; font-size:0.8rem; padding:12px; text-align:center;">
            Nenhum amigo registrado no momento.<br>
            <span style="font-size:0.72rem; color:#c89b3c;">Adicione bruxos pelo nome ou convide companheiros para a jornada.</span>
          </p>
          <div style="display:flex; gap:6px; margin-top:8px;">
            <input type="text" id="input-add-friend" placeholder="Nome de usuário do amigo..." style="flex:1; background:#0e0b08; border:1px solid #5a452e; color:#fff; padding:6px 10px; border-radius:3px; font-size:0.75rem;">
            <button class="witcher-btn primary-btn" id="btn-add-friend" style="padding:6px 10px; font-size:0.75rem;">+ Adicionar</button>
          </div>
        `;
        document.getElementById("btn-add-friend")?.addEventListener("click", () => {
          const fn = document.getElementById("input-add-friend")?.value.trim();
          if (fn) this.socket.emit("friend_add", { friendName: fn });
        });
        return;
      }

      friends.forEach(f => {
        const row = document.createElement("div");
        row.style.cssText = "display:flex; justify-content:space-between; align-items:center; background:#140f0c; border:1px solid #4a3828; padding:8px 12px; border-radius:4px; margin-bottom:6px;";
        if (f.status === "pending" && f.incoming) {
          row.innerHTML = `
            <div>
              <span style="font-size:0.85rem; font-weight:bold; color:#f0e6d2;">${escapeHtml(f.name)}</span>
              <span style="font-size:0.72rem; margin-left:8px; color:#ecc94b;">⏳ Pedido pendente</span>
            </div>
            <div style="display:flex; gap:6px;">
              <button class="witcher-btn primary-btn btn-accept-friend" data-uid="${escapeHtml(f.friendId)}" style="padding:4px 8px; font-size:0.7rem;">Aceitar</button>
              <button class="witcher-btn btn-reject-friend" data-uid="${escapeHtml(f.friendId)}" style="padding:4px 8px; font-size:0.7rem;">Recusar</button>
            </div>
          `;
        } else {
          row.innerHTML = `
            <div>
              <span style="font-size:0.85rem; font-weight:bold; color:#f0e6d2;">${escapeHtml(f.name)}</span>
              <span style="font-size:0.72rem; margin-left:8px; color:${f.isOnline ? '#48bb78' : '#718096'};">● ${f.isOnline ? 'Online (' + escapeHtml(f.hero || 'No Mundo') + ' Lv.' + (Number(f.level) || 1) + ')' : 'Offline'}</span>
            </div>
            <div>
              ${f.isOnline ? `<button class="witcher-btn btn-invite-friend" data-name="${escapeHtml(f.name)}" style="padding:4px 8px; font-size:0.7rem;">Convidar Grupo</button>` : ''}
            </div>
          `;
        }
        friendsView.appendChild(row);
      });

      friendsView.querySelectorAll(".btn-invite-friend").forEach(b => {
        b.addEventListener("click", () => {
          this.socket.emit("party_invite", { targetName: b.dataset.name });
        });
      });
      friendsView.querySelectorAll(".btn-accept-friend").forEach(b => {
        b.addEventListener("click", () => {
          this.socket.emit("friend_accept", { friendUserId: b.dataset.uid });
          setTimeout(() => this.socket.emit("friends_list"), 200);
        });
      });
      friendsView.querySelectorAll(".btn-reject-friend").forEach(b => {
        b.addEventListener("click", () => {
          this.socket.emit("friend_reject", { friendUserId: b.dataset.uid });
          setTimeout(() => this.socket.emit("friends_list"), 200);
        });
      });
    });

    this.socket.on("friend_request_received", ({ fromUserId, fromName } = {}) => {
      if (!fromUserId) return;
      let box = document.getElementById("friend-request-popup");
      if (box) box.remove();
      box = document.createElement("div");
      box.id = "friend-request-popup";
      box.style.cssText = "position:fixed;top:76px;right:18px;z-index:9999;background:#14100c;border:2px solid #c89b3c;border-radius:8px;padding:12px 14px;color:#f0e6d2;box-shadow:0 8px 24px rgba(0,0,0,0.85);max-width:300px;font-family:'Inter','Segoe UI',sans-serif;";
      box.innerHTML = `
        <div style="font-weight:800;color:#ecc94b;font-size:0.86rem;margin-bottom:4px;">🤝 Convite de Amizade</div>
        <div style="font-size:0.8rem;color:#cbd5e0;margin-bottom:10px;"><b>${escapeHtml(fromName || "Bruxo")}</b> quer adicionar você como amigo.</div>
        <div style="display:flex;gap:8px;justify-content:flex-end;">
          <button type="button" id="btn-pop-friend-reject" class="witcher-btn" style="padding:5px 10px;font-size:0.74rem;">Recusar</button>
          <button type="button" id="btn-pop-friend-accept" class="witcher-btn primary-btn" style="padding:5px 12px;font-size:0.74rem;">Aceitar</button>
        </div>
      `;
      document.body.appendChild(box);
      box.querySelector("#btn-pop-friend-accept")?.addEventListener("click", () => {
        this.socket.emit("friend_accept", { friendUserId: fromUserId });
        this.socket.emit("friends_list");
        box.remove();
      });
      box.querySelector("#btn-pop-friend-reject")?.addEventListener("click", () => {
        this.socket.emit("friend_reject", { friendUserId: fromUserId });
        this.socket.emit("friends_list");
        box.remove();
      });
    });
  }

  addPartyMember(member) {
    this.partyMembers = this.partyMembers || [];
    if (!this.partyMembers.some(m => m.name.toLowerCase() === member.name.toLowerCase())) {
      this.partyMembers.push(member);
      this.updatePartyHUD(this.partyMembers);
    }
  }

  updatePartyHUD(members) {
    const container = document.getElementById("party-hud-list");
    const alliesListInModal = document.getElementById("party-allies-list");
    if (!container) return;

    container.innerHTML = "";
    if (alliesListInModal) alliesListInModal.innerHTML = "";

    const allies = (members || []).filter(m => m.id !== this.localPlayerState?.id);

    allies.forEach(m => {
      // HUD overlay bar under player HUD
      const card = document.createElement("div");
      card.className = "party-member-hud-card";
      const sprite = m.sprite || "geralt";
      const hpPct = Math.max(0, Math.min(100, (m.hp / (m.maxHp || 1)) * 100));
      const energyPct = Math.max(0, Math.min(100, (m.energy / (m.maxEnergy || 1)) * 100));

      const isFollowing = (this._followingPartyMemberId === m.id);

      card.innerHTML = `
        <div class="party-member-avatar">
          <img src="/sprites_padronizados/${encodeURIComponent(sprite)}.png" alt="${escapeHtml(m.name)}">
        </div>
        <div class="party-member-info">
          <div class="party-member-name-row">
            <span>${escapeHtml(m.name)}</span>
            <span style="color: #48bb78;">Nv.${Number(m.level) || 1}</span>
          </div>
          <div class="party-member-hp-bar">
            <div class="party-member-hp-fill" style="width: ${hpPct}%;"></div>
          </div>
          <div class="party-member-energy-bar">
            <div class="party-member-energy-fill" style="width: ${energyPct}%;"></div>
          </div>
          <div class="party-member-actions">
            <button type="button" class="party-action-btn btn-party-follow ${isFollowing ? 'active-following' : ''}" data-id="${escapeHtml(m.id)}" data-name="${escapeHtml(m.name)}" title="Seguir Aliado">${isFollowing ? '⏹️ Parar' : '🐾 Seguir'}</button>
            <button type="button" class="party-action-btn btn-party-teleport" data-id="${escapeHtml(m.id)}" data-name="${escapeHtml(m.name)}" title="Teleportar até Aliado">🌀 Teleportar</button>
          </div>
        </div>
      `;

      card.querySelector(".btn-party-teleport")?.addEventListener("click", (e) => {
        e.stopPropagation();
        this.socket?.emit("party_teleport_to", { targetId: m.id });
      });

      card.querySelector(".btn-party-follow")?.addEventListener("click", (e) => {
        e.stopPropagation();
        const btn = e.currentTarget;
        if (this._followingPartyMemberId === m.id) {
          this._followingPartyMemberId = null;
          btn.classList.remove("active-following");
          btn.textContent = "🐾 Seguir";
          window.dispatchEvent(new CustomEvent("cancel_party_follow"));
        } else {
          this._followingPartyMemberId = m.id;
          container.querySelectorAll(".btn-party-follow").forEach(b => {
            b.classList.remove("active-following");
            b.textContent = "🐾 Seguir";
          });
          btn.classList.add("active-following");
          btn.textContent = "⏹️ Parar";
          window.dispatchEvent(new CustomEvent("start_party_follow", { detail: { targetId: m.id, targetName: m.name } }));
        }
      });

      container.appendChild(card);

      if (alliesListInModal) {
        const row = document.createElement("div");
        row.className = "party-member-row";
        row.innerHTML = renderPartyMemberRowHtml(m);
        alliesListInModal.appendChild(row);
      }
    });
  }

  toggleQuestTracker() {
    const content = document.getElementById("quest-content");
    const btnToggle = document.getElementById("btn-toggle-quest");
    if (content) {
      content.classList.toggle("hidden");
      if (btnToggle) btnToggle.innerText = content.classList.contains("hidden") ? "+" : "−";
    }
  }

  initModals() {
    this.initPartySystem();

    // Botão de Trocar de Herói In-Game com Mini Menu e Cooldown de 10s
    document.getElementById("btn-switch-hero")?.addEventListener("click", () => {
      this.openSwitchHeroModal();
    });

    document.getElementById("btn-close-switch-hero")?.addEventListener("click", () => {
      this.closeModal("modal-switch-hero");
    });

    // Top nav buttons (8 botões medievais do menu superior)
    document.getElementById("btn-menu-char")?.addEventListener("click", () => this.toggleModal("modal-character"));
    document.getElementById("btn-menu-inv")?.addEventListener("click", () => {
      this.toggleModal("modal-inventory");
      this.socket.emit("get_inventory");
    });
    document.getElementById("btn-menu-skills")?.addEventListener("click", () => this.toggleModal("modal-skills"));
    document.getElementById("btn-menu-quests")?.addEventListener("click", () => this.toggleModal("modal-quests"));
    document.getElementById("btn-menu-map")?.addEventListener("click", () => {
      this.toggleModal("modal-map");
      if (!document.getElementById("modal-map")?.classList.contains("hidden")) {
        this.loadAndRenderWorldMapFastTravel?.();
      }
    });
    document.getElementById("btn-menu-guild")?.addEventListener("click", () => {
      this.showGameToast("🛡️ Sistema de Guildas em breve!", "info");
      this.toggleModal("modal-guild");
    });
    document.getElementById("btn-menu-market")?.addEventListener("click", () => {
      this.toggleModal("modal-market");
      this.socket.emit("market_browse");
    });
    document.getElementById("btn-menu-config")?.addEventListener("click", () => this.toggleModal("modal-config"));
    document.getElementById("btn-menu-changelog")?.addEventListener("click", () => {
      this.toggleModal("modal-changelog");
      this.loadChangelogList();
    });
    document.getElementById("btn-menu-mail")?.addEventListener("click", () => {
      this.toggleModal("modal-mailbox");
      this.socket.emit("mail_list");
    });

    // Quick action buttons (4 atalhos inferiores direitos)
    document.getElementById("btn-quick-achieve")?.addEventListener("click", () => this.toggleModal("modal-achievements"));
    document.getElementById("btn-quick-party")?.addEventListener("click", () => this.toggleModal("modal-party"));
    document.getElementById("btn-quick-mail")?.addEventListener("click", () => {
      this.toggleModal("modal-mailbox");
      this.socket.emit("mail_list");
    });
    document.getElementById("btn-quick-menu")?.addEventListener("click", () => this.toggleModal("modal-grimoire"));

    // Legacy quick buttons (se existirem)
    document.getElementById("btn-quick-inv")?.addEventListener("click", () => {
      this.toggleModal("modal-inventory");
      this.socket.emit("get_inventory");
    });
    document.getElementById("btn-quick-char")?.addEventListener("click", () => this.toggleModal("modal-character"));
    document.getElementById("btn-quick-skills")?.addEventListener("click", () => this.toggleModal("modal-skills"));
    document.getElementById("btn-quick-market")?.addEventListener("click", () => {
      this.toggleModal("modal-market");
      this.socket.emit("market_browse");
    });

    // Fechar modais
    document.getElementById("btn-close-inv")?.addEventListener("click", () => this.closeModal("modal-inventory"));
    document.getElementById("btn-close-char")?.addEventListener("click", () => this.closeModal("modal-character"));
    document.getElementById("btn-close-skills")?.addEventListener("click", () => this.closeModal("modal-skills"));
    document.getElementById("btn-close-mailbox")?.addEventListener("click", () => this.closeModal("modal-mailbox"));
    document.getElementById("btn-close-market")?.addEventListener("click", () => this.closeModal("modal-market"));
    document.getElementById("btn-close-quests")?.addEventListener("click", () => this.closeModal("modal-quests"));
    document.getElementById("btn-close-map")?.addEventListener("click", () => this.closeModal("modal-map"));
    document.getElementById("btn-close-guild")?.addEventListener("click", () => this.closeModal("modal-guild"));
    document.getElementById("btn-close-config")?.addEventListener("click", () => this.closeModal("modal-config"));
    document.getElementById("btn-close-changelog")?.addEventListener("click", () => this.closeModal("modal-changelog"));
    document.getElementById("btn-close-achieve")?.addEventListener("click", () => this.closeModal("modal-achievements"));
    document.getElementById("btn-close-party")?.addEventListener("click", () => this.closeModal("modal-party"));
    document.getElementById("btn-close-grimoire")?.addEventListener("click", () => this.closeModal("modal-grimoire"));
    document.getElementById("btn-close-npc-dialog")?.addEventListener("click", () => {
      this.closeNpcDialog();
    });
    document.getElementById("btn-close-npc-shop")?.addEventListener("click", () => this.closeModal("modal-npc-shop"));
    document.getElementById("btn-npc-shop-tab-buy")?.addEventListener("click", () => this._switchNpcShopTab("buy"));
    document.getElementById("btn-npc-shop-tab-sell")?.addEventListener("click", () => this._switchNpcShopTab("sell"));
    document.getElementById("btn-npc-dialog-ok")?.addEventListener("click", () => this.closeNpcDialog());

    // Botões e Opções dentro da Configuração
    document.getElementById("btn-cfg-switch-hero")?.addEventListener("click", () => {
      this.closeModal("modal-config");
      this.openSwitchHeroModal();
    });

    document.getElementById("btn-cfg-reset-ui")?.addEventListener("click", () => {
      localStorage.removeItem("witcher_ui_prefs");
      this.showGameToast("Interface redefinida para os padrões de The Witcher!", "success");
      setTimeout(() => window.location.reload(), 600);
    });

    document.getElementById("btn-cfg-discord")?.addEventListener("click", (e) => {
      if (e.currentTarget?.tagName !== "A") {
        window.open("https://discord.gg/zS7UkAnqDV", "_blank", "noopener,noreferrer");
      }
    });

    this.initAudioSettingsControls();

    const cookieBanner = document.getElementById("cookie-consent-banner");
    if (cookieBanner) {
      const savedConsent = localStorage.getItem("witcher_cookie_consent");
      if (!savedConsent) {
        cookieBanner.classList.remove("hidden");
        cookieBanner.style.display = "flex";
      }
      const saveConsent = (val) => {
        localStorage.setItem("witcher_cookie_consent", val);
        document.cookie = `witcher_cookie_consent=${val}; path=/; max-age=31536000; SameSite=Lax`;
        cookieBanner.classList.add("hidden");
        cookieBanner.style.display = "none";
      };
      document.getElementById("btn-cookie-accept")?.addEventListener("click", () => saveConsent("accepted"));
      document.getElementById("btn-cookie-essential")?.addEventListener("click", () => saveConsent("essential"));
    }

    const zoomSelect = document.getElementById("cfg-cam-zoom");
    if (zoomSelect) {
      zoomSelect.addEventListener("change", (e) => {
        const val = parseFloat(e.target.value) || 2.0;
        localStorage.setItem("witcher_cam_zoom", val);
        window.dispatchEvent(new CustomEvent("set_game_zoom", { detail: { zoom: val } }));
      });
      const savedZoom = localStorage.getItem("witcher_cam_zoom");
      if (savedZoom) {
        zoomSelect.value = savedZoom;
        window.dispatchEvent(new CustomEvent("set_game_zoom", { detail: { zoom: parseFloat(savedZoom) } }));
      }
    }

    const vfxToggle = document.getElementById("chk-cfg-vfx");
    if (vfxToggle) {
      vfxToggle.addEventListener("change", (e) => {
        localStorage.setItem("witcher_vfx_enabled", e.target.checked ? "1" : "0");
      });
    }

    const namesToggle = document.getElementById("chk-cfg-names");
    if (namesToggle) {
      namesToggle.addEventListener("change", (e) => {
        const visible = e.target.checked;
        localStorage.setItem("witcher_show_names", visible ? "1" : "0");
        document.querySelectorAll(".player-name-tag, .monster-name-tag").forEach(el => {
          el.style.display = visible ? "block" : "none";
        });
      });
    }

    document.getElementById("btn-cfg-logout")?.addEventListener("click", async () => {
      const ok = await window.customConfirm("Deseja realmente sair do mundo e voltar à tela inicial?", "Desconectar do Continente");
      if (ok) {
        localStorage.removeItem("witcher_token");
        localStorage.removeItem("witcher_cached_user");
        localStorage.removeItem("witcher_cached_pwd");
        sessionStorage.clear();
        window.location.reload();
      }
    });

    // Fechar ao clicar no backdrop
    document.querySelectorAll(".modal-backdrop").forEach((backdrop) => {
      backdrop.addEventListener("click", () => {
        document.querySelectorAll(".witcher-modal").forEach((m) => m.classList.add("hidden"));
      });
    });

    // Abas do Mercado
    document.querySelectorAll(".market-tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".market-tab-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        const tab = btn.dataset.marketTab;
        if (tab === "browse") {
          document.getElementById("market-browse-content")?.classList.remove("hidden");
          document.getElementById("market-sell-content")?.classList.add("hidden");
          this.socket.emit("market_browse");
        } else {
          document.getElementById("market-browse-content")?.classList.add("hidden");
          document.getElementById("market-sell-content")?.classList.remove("hidden");
          this.socket.emit("get_inventory");
        }
      });
    });

    // Publicar anúncio de venda no Mercado
    document.getElementById("btn-market-publish")?.addEventListener("click", () => {
      const select = document.getElementById("market-sell-item-select");
      const invId = select?.value;
      const qty = parseInt(document.getElementById("market-sell-qty")?.value || "1", 10);
      const price = parseInt(document.getElementById("market-sell-price")?.value || "50", 10);
      const duration = parseInt(document.getElementById("market-sell-duration")?.value || "24", 10);

      if (!invId) {
        this.showGameToast("Selecione um item do alforje para vender.", "warning");
        return;
      }

      this.socket.emit("market_list_item", {
        inventoryId: invId,
        qty,
        minPrice: price,
        buyoutPrice: price,
        durationHours: duration
      });

      // Alterna de volta para browse
      document.querySelector('[data-market-tab="browse"]')?.click();
    });

    // Menu de Contexto do Jogador
    document.getElementById("ctx-btn-close")?.addEventListener("click", () => {
      document.getElementById("player-context-menu")?.classList.add("hidden");
    });

    document.getElementById("ctx-btn-whisper")?.addEventListener("click", () => {
      if (this.contextPlayer) {
        const chatInput = document.getElementById("chat-input");
        if (chatInput) {
          chatInput.value = `/w ${this.contextPlayer.name} `;
          chatInput.focus();
        }
      }
      document.getElementById("player-context-menu")?.classList.add("hidden");
    });

    document.getElementById("ctx-btn-party")?.addEventListener("click", () => {
      if (this.contextPlayer) {
        this.socket.emit("party_invite", { targetName: this.contextPlayer.name });
        this.showGameToast?.(`👥 Convite de grupo enviado para ${this.contextPlayer.name}!`, "info");
      }
      document.getElementById("player-context-menu")?.classList.add("hidden");
    });

    document.getElementById("ctx-btn-inspect")?.addEventListener("click", () => {
      if (this.contextPlayer) {
        this.showGameToast(`[Inspecionar] ${this.contextPlayer.name} - Nível ${this.contextPlayer.level || 1} (${this.contextPlayer.heroId || "Bruxo"})`, "info");
      }
      document.getElementById("player-context-menu")?.classList.add("hidden");
    });
  }

  initQuestSocketEvents() {
    if (this._questSocketBound || !this.socket) return;
    this._questSocketBound = true;
    this.characterQuestProgress = this.characterQuestProgress || {};

    this.socket.off("quest_sync_data");
    this.socket.on("quest_sync_data", ({ quests, npcIndicators } = {}) => {
      this.characterQuestProgress = {};
      for (const row of (quests || [])) {
        this.characterQuestProgress[row.quest_id] = {
          status: row.status || "active",
          progress: Number(row.progress || 0),
          target_count: Number(row.target_count || 1),
          title: row.title || row.quest_id,
          description: row.description || "",
          npc_id: row.npc_id || "",
          target_item_id: row.target_item_id || ""
        };
      }
      const gs = window.__witcherGame?.scene?.getScene?.("GameScene");
      if (gs && npcIndicators) {
        gs.npcQuestIndicators = npcIndicators;
        gs.updateNpcQuestIndicators?.(npcIndicators);
      }
      this.renderMiniQuestTracker();
      if (!document.getElementById("modal-quests")?.classList.contains("hidden")) {
        this.renderQuestsList();
      }
    });

    this.socket.off("quest_accepted");
    this.socket.on("quest_accepted", (payload = {}) => {
      this.playMissionConfirmSfx?.();
      const { questId, targetCount, status, progress, title, description, levelReq, lore, rewardGold, rewardExp } = payload;
      if (!questId) return;
      this.characterQuestProgress = this.characterQuestProgress || {};
      if (!Array.isArray(this.noticeQuestsCache)) this.noticeQuestsCache = [];
      let existing = this.noticeQuestsCache.find((q) => q.id === questId);
      if (!existing && title) {
        existing = {
          id: questId,
          title,
          desc: description || title,
          level: levelReq || "1+",
          lore: lore || description || "",
          rewards: `${Number(rewardGold || 0)} Coroas • ${Number(rewardExp || 0)} EXP`,
          target_count: Number(targetCount || 1),
          objectives: [{ text: description || title }],
          tracked: true
        };
        this.noticeQuestsCache.unshift(existing);
      }
      const resolvedTitle = title || existing?.title || questId;
      const resolvedDesc = description || existing?.desc || "";
      this.characterQuestProgress[questId] = {
        status: status || "active",
        progress: Number(progress || 0),
        target_count: Number(targetCount || 1),
        title: resolvedTitle,
        description: resolvedDesc
      };
      if (existing) {
        existing.tracked = true;
      }
      this.renderMiniQuestTracker();
      this.showGameToast(`📜 Missão aceita: ${resolvedTitle}!`, "success");
      this.socket?.emit("quest_sync");
      if (!document.getElementById("modal-quests")?.classList.contains("hidden")) {
        this.renderQuestsList();
      }
    });

    this.socket.off("quest_progress");
    this.socket.on("quest_progress", ({ questId, progress, targetCount } = {}) => {
      if (!questId) return;
      this.characterQuestProgress = this.characterQuestProgress || {};
      const prev = this.characterQuestProgress[questId] || { status: "active" };
      this.characterQuestProgress[questId] = {
        ...prev,
        progress: Number(progress || 0),
        target_count: Number(targetCount || prev.target_count || 1)
      };
      this.renderMiniQuestTracker();
      if (Number(progress || 0) >= Number(targetCount || 1)) {
        this.socket?.emit("quest_sync");
      }
      if (this.selectedNotice?.id === questId && !document.getElementById("modal-quests")?.classList.contains("hidden")) {
        this.selectNoticeContract(this.selectedNotice);
      }
    });

    this.socket.off("dlc_baltazar_timer");
    this.socket.on("dlc_baltazar_timer", ({ active, expiresAt, progress = 0, target = 10 } = {}) => {
      if (this._baltazarTimerInterval) {
        clearInterval(this._baltazarTimerInterval);
        this._baltazarTimerInterval = null;
      }
      let el = document.getElementById("dlc-baltazar-timer-hud");
      if (!active || !expiresAt) {
        if (el) el.remove();
        return;
      }
      if (!el) {
        el = document.createElement("div");
        el.id = "dlc-baltazar-timer-hud";
        el.style.cssText = "position:fixed;top:70px;left:50%;transform:translateX(-50%);z-index:9500;background:rgba(18,12,8,0.92);border:1px solid #d4af37;color:#f6e27f;padding:6px 14px;border-radius:8px;font-weight:700;font-size:13px;box-shadow:0 4px 14px rgba(0,0,0,0.6);pointer-events:none;";
        document.body.appendChild(el);
      }
      const updateTimer = () => {
        const rem = Math.max(0, Math.ceil((Number(expiresAt) - Date.now()) / 1000));
        el.textContent = `⏱️ Salvar Vattweir: ${rem}s | Denvis: ${Number(progress)}/${Number(target)}`;
        if (rem <= 0) {
          clearInterval(this._baltazarTimerInterval);
          this._baltazarTimerInterval = null;
          el.remove();
        }
      };
      updateTimer();
      this._baltazarTimerInterval = setInterval(updateTimer, 500);
    });

    this.socket.off("vip_hero_expired_switch");
    this.socket.on("vip_hero_expired_switch", ({ fallbackHeroId = "geralt" } = {}) => {
      this.socket?.emit("switch_hero_in_game", { heroId: fallbackHeroId });
    });

    this.socket.off("hero_skins_data");
    this.socket.on("hero_skins_data", ({ heroId, options = [], vipActive, vipDaysRemaining } = {}) => {
      const sel = document.getElementById("char-skin-select");
      const lbl = document.getElementById("char-skin-status-label");
      const btn = document.getElementById("btn-apply-hero-skin");
      if (!sel || !lbl) return;
      sel.innerHTML = options.map((o) => {
        const tag = o.source === "default" ? "" : (o.source === "permanent" ? " [Permanente]" : (o.source === "vip" ? ` [VIP — ${vipDaysRemaining || 0}d]` : " [Bloqueada]"));
        return `<option value="${o.id}" ${o.equipped ? "selected" : ""} ${!o.unlocked ? "disabled" : ""}>${o.name}${tag}</option>`;
      }).join("");
      const hasAnySkin = options.some((o) => o.id !== "default");
      if (!hasAnySkin) {
        lbl.textContent = "Este herói ainda não possui skins alternativas.";
      } else if (vipActive) {
        lbl.textContent = `👑 VIP ativo (${vipDaysRemaining} dias restantes): todas as skins liberadas!`;
      } else {
        lbl.textContent = "Desbloqueie jogando/farmando Florins no Dev (GM) ou via Apoio Voluntário.";
      }
      if (btn && !btn._boundSkinEvt) {
        btn._boundSkinEvt = true;
        btn.addEventListener("click", () => {
          const picked = document.getElementById("char-skin-select")?.value || "default";
          this.socket?.emit("equip_hero_skin", { heroId: this.localPlayerState?.heroId, skinId: picked });
        });
      }
    });

    this.socket.off("hero_skin_updated");
    this.socket.on("hero_skin_updated", ({ heroId } = {}) => {
      this.socket?.emit("get_hero_skins", { heroId });
    });

    const renderDevGmShop = (data) => {
      this._devGmShopData = data;
      const isAdm = Boolean(data?.isAdmin || this.isAdminAccount || this.localPlayerState?.isAdmin);
      const arenaTabBtn = document.getElementById("btn-dev-gm-arena-tab");
      if (arenaTabBtn) arenaTabBtn.classList.toggle("hidden", !isAdm);
      const florinsEl = document.getElementById("dev-gm-florins-bal");
      const vipBadge = document.getElementById("dev-gm-vip-badge");
      const body = document.getElementById("dev-gm-shop-body");
      if (!body) return;
      if (florinsEl) florinsEl.textContent = String(Number(data?.florins || 0));
      if (vipBadge) {
        if (data?.vipActive) {
          vipBadge.textContent = `Apoiador: Ativo — ${data.vipDaysRemaining}d`;
          vipBadge.classList.remove("vip-off");
          vipBadge.classList.add("vip-on");
        } else {
          vipBadge.textContent = "Apoiador: Inativo";
          vipBadge.classList.remove("vip-on");
          vipBadge.classList.add("vip-off");
        }
      }
      const tab = this._devGmActiveTab || "skins";
      document.querySelectorAll(".dev-gm-tab-btn[data-devtab]").forEach((b) => {
        b.classList.toggle("active", b.dataset.devtab === tab);
      });

      const lockBtnLoading = (btn, label = "Processando...") => {
        if (!btn) return;
        btn.disabled = true;
        btn.dataset.origText = btn.textContent;
        btn.textContent = label;
        setTimeout(() => {
          if (btn.isConnected && btn.textContent === label) {
            btn.disabled = false;
            btn.textContent = btn.dataset.origText || btn.textContent;
          }
        }, 5000);
      };

      if (tab === "skins") {
        const skins = data?.skins || [];
        body.innerHTML = `<div class="dev-gm-grid">
          ${skins.map((s) => {
            const sprUrl = `/sprites_padronizados/${encodeURIComponent(s.spriteKey || s.id)}.png`;
            const statusTag = s.ownedPermanent
              ? `<span class="dev-gm-tag emerald">✅ Permanente</span>`
              : (s.vipUnlocked ? `<span class="dev-gm-tag emerald">👑 Grátis c/ VIP</span>` : `<span class="dev-gm-tag">💠 Permanente</span>`);
            return `
            <div class="dev-gm-card">
              <div style="display:flex; flex-direction:column; gap:8px;">
                <div class="dev-gm-skin-preview" style="background-image:url('${sprUrl}');"></div>
                <div style="font-weight:700; color:#f6e05e; font-size:13px; text-align:center;">${escapeHtml(s.name)}</div>
                <div style="display:flex; justify-content:center; gap:6px; flex-wrap:wrap;">
                  <span class="dev-gm-tag">${escapeHtml(String(s.heroId || "").toUpperCase())}</span>
                  ${statusTag}
                </div>
              </div>
              <button type="button" class="witcher-btn primary-btn btn-buy-florins-skin" data-skin="${escapeHtml(s.id)}" ${s.ownedPermanent ? "disabled" : ""} style="width:100%; padding:7px; font-size:12px;">
                ${s.ownedPermanent ? "✅ Já Desbloqueada" : "Trocar • 50 Florins"}
              </button>
            </div>`;
          }).join("")}
        </div>`;
        body.querySelectorAll(".btn-buy-florins-skin").forEach((btn) => {
          btn.addEventListener("click", () => {
            lockBtnLoading(btn);
            this.socket?.emit("buy_florins_skin", { skinId: btn.dataset.skin });
          });
        });
      } else if (tab === "boosters") {
        const now = Date.now();
        const fmtRem = (ms) => {
          const diff = Math.max(0, Number(ms || 0) - now);
          if (diff <= 0) return "Inativo";
          const m = Math.ceil(diff / 60000);
          return `Ativo (${Math.floor(m / 60)}h ${m % 60}m)`;
        };
        const svgExp = `<svg width="44" height="44" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><path d="M26 10h12v8l12 24a8 8 0 0 1-7 12H21a8 8 0 0 1-7-12l12-24v-8z" fill="#2b6cb0" stroke="#90cdf4" stroke-width="3"/><path d="M20 40h24l4 8a5 5 0 0 1-4 6H20a5 5 0 0 1-4-6l4-8z" fill="#4299e1"/><path d="M34 22l-8 14h7l-2 10 9-14h-7l1-10z" fill="#fefcbf"/></svg>`;
        const svgGold = `<svg width="44" height="44" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><circle cx="32" cy="34" r="20" fill="#b7791f" stroke="#f6e05e" stroke-width="3"/><circle cx="32" cy="34" r="14" fill="#d69e2e"/><path d="M32 23v22M26 28c0-3 12-3 12 1s-12 3-12 7 12 4 12 1" fill="none" stroke="#fefcbf" stroke-width="3" stroke-linecap="round"/></svg>`;
        const svgScroll = `<svg width="44" height="44" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><rect x="16" y="12" width="32" height="40" rx="5" fill="#553c9a" stroke="#d6bcfa" stroke-width="3"/><circle cx="32" cy="32" r="10" fill="none" stroke="#f6e05e" stroke-width="2.5"/><circle cx="32" cy="32" r="4" fill="#e9d8fd"/><path d="M12 16h8M12 48h8M44 16h8M44 48h8" stroke="#d6bcfa" stroke-width="3" stroke-linecap="round"/></svg>`;
        body.innerHTML = `<div class="dev-gm-grid">
          <div class="dev-gm-card">
            <div style="display:flex; flex-direction:column; gap:8px; align-items:center; text-align:center;">
              <div class="dev-gm-item-art">${svgExp}</div>
              <h4 style="color:#f6e05e; margin:0; font-size:13.5px;">Booster de EXP +50% (2h)</h4>
              <span class="dev-gm-tag emerald">Status: ${fmtRem(data?.expBoosterExpiresAt)}</span>
              <p style="font-size:11.5px; color:#cbd5e0; margin:0; line-height:1.35;">Multiplica por 1.5x toda EXP de monstros e bosses por 2 horas (persiste ao relogar).</p>
            </div>
            <button type="button" class="witcher-btn primary-btn btn-buy-booster" data-item="booster_exp_2h" style="width:100%; padding:8px; font-size:12px;">Trocar &amp; Ativar • 5 Florins</button>
          </div>
          <div class="dev-gm-card">
            <div style="display:flex; flex-direction:column; gap:8px; align-items:center; text-align:center;">
              <div class="dev-gm-item-art">${svgGold}</div>
              <h4 style="color:#f6e05e; margin:0; font-size:13.5px;">Booster de Ouro +50% (2h)</h4>
              <span class="dev-gm-tag emerald">Status: ${fmtRem(data?.goldBoosterExpiresAt)}</span>
              <p style="font-size:11.5px; color:#cbd5e0; margin:0; line-height:1.35;">Multiplica por 1.5x todo Ouro dropado por monstros por 2 horas (persiste ao relogar).</p>
            </div>
            <button type="button" class="witcher-btn primary-btn btn-buy-booster" data-item="booster_gold_2h" style="width:100%; padding:8px; font-size:12px;">Trocar &amp; Ativar • 5 Florins</button>
          </div>
          <div class="dev-gm-card legendary">
            <div style="display:flex; flex-direction:column; gap:8px; align-items:center; text-align:center;">
              <div class="dev-gm-item-art">${svgScroll}</div>
              <h4 style="color:#e9d8fd; margin:0; font-size:13.5px;">Pergaminho de Conjunção de Esferas</h4>
              <span class="dev-gm-tag">Instância 3+ • Boss Lv+15 • Drops 50%</span>
              <p style="font-size:11.5px; color:#cbd5e0; margin:0; line-height:1.35;">Ative no inventário para liberar com Avallac'h o Portal de Monstro em Grupo com TODOS os drops elevados para 50%!</p>
            </div>
            <button type="button" id="btn-buy-conjunction-scroll" class="witcher-btn primary-btn" style="width:100%; padding:8px; font-size:12px;">Trocar Pergaminho • 10 Florins</button>
          </div>
        </div>`;
        body.querySelectorAll(".btn-buy-booster").forEach((btn) => {
          btn.addEventListener("click", () => {
            lockBtnLoading(btn);
            this.socket?.emit("buy_florins_booster", { itemId: btn.dataset.item });
          });
        });
        document.getElementById("btn-buy-conjunction-scroll")?.addEventListener("click", (ev) => {
          lockBtnLoading(ev.currentTarget);
          this.socket?.emit("buy_florins_conjunction_scroll");
        });
      } else if (tab === "gwent") {
        const cards = data?.gwentCards || [];
        body.innerHTML = `<div class="dev-gm-grid">
          ${cards.map((c) => {
            const artHtml = c.iconUrl && String(c.iconUrl).startsWith("/")
              ? `<img src="${escapeHtml(c.iconUrl)}" alt="${escapeHtml(c.name)}" style="width:44px;height:44px;object-fit:contain;border-radius:6px;">`
              : `<span style="font-size:28px;">🃏</span>`;
            const rarityLabel = String(c.rarity || "rare").toUpperCase();
            return `
            <div class="dev-gm-card">
              <div style="display:flex; flex-direction:column; gap:8px; align-items:center; text-align:center;">
                <div class="dev-gm-item-art">${artHtml}</div>
                <div style="font-weight:700; color:#f6e05e; font-size:13px;">${escapeHtml(c.name)}</div>
                <span class="dev-gm-tag">${escapeHtml(rarityLabel)}</span>
                <p style="font-size:11px; color:#cbd5e0; margin:0; line-height:1.35;">${escapeHtml(c.description || "Carta colecionável de Gwent.")}</p>
              </div>
              <button type="button" class="witcher-btn primary-btn btn-buy-gwent-card" data-item="${escapeHtml(c.id)}" style="width:100%; padding:7px; font-size:12px;">
                Trocar • 5 Florins
              </button>
            </div>`;
          }).join("")}
        </div>`;
        body.querySelectorAll(".btn-buy-gwent-card").forEach((btn) => {
          btn.addEventListener("click", () => {
            lockBtnLoading(btn);
            this.socket?.emit("buy_florins_gwent", { itemId: btn.dataset.item });
          });
        });
      } else if (tab === "heroes") {
        const owned = new Set(data?.unlockedVipHeroes || []);
        const vipHeroes = [
          { id: "saskia", name: "Saskia", title: "GUERREIRA • DRAGÃO", desc: "Espadachim dracônica com sopro flamejante e alta resistência." },
          { id: "iorveth", name: "Iorveth", title: "PATRULHEIRO • SCOIA'TAEL", desc: "Comandante élfico ágil com ataques à distância e armadilhas." },
          { id: "vivienne", name: "Vivienne", title: "ENCANTADORA • VENTO", desc: "Maga elemental ágil dos ventos, plumas cortantes, encanto ofensivo e Maldição do Oriol." }
        ];
        body.innerHTML = `<div class="dev-gm-grid">
          ${vipHeroes.map((h) => {
            const isOwned = owned.has(h.id);
            return `
            <div class="dev-gm-card legendary">
              <div style="display:flex; flex-direction:column; gap:8px; align-items:center; text-align:center;">
                <div class="dev-gm-skin-preview" style="background-image:url('/sprites_padronizados/${h.id}.png');"></div>
                <div style="font-weight:800; color:#f6e05e; font-size:14px;">${escapeHtml(h.name)}</div>
                <span class="dev-gm-tag ${isOwned ? "emerald" : ""}">${escapeHtml(h.title)}</span>
                <p style="font-size:11.5px; color:#cbd5e0; margin:0; line-height:1.35;">${escapeHtml(h.desc)}</p>
              </div>
              <button type="button" class="witcher-btn primary-btn btn-buy-vip-hero" data-hero="${h.id}" ${isOwned ? "disabled" : ""} style="width:100%; padding:8px; font-size:11.5px;">
                ${isOwned ? "✅ Desbloqueado" : "Desbloquear Permanente • 500 Florins"}
              </button>
            </div>`;
          }).join("")}
        </div>`;
        body.querySelectorAll(".btn-buy-vip-hero").forEach((btn) => {
          btn.addEventListener("click", () => {
            lockBtnLoading(btn);
            this.socket?.emit("buy_florins_vip_hero", { heroId: btn.dataset.hero });
          });
        });
      } else if (tab === "vip") {
        const nick = String(data?.username || "JOGADOR").replace(/[^a-zA-Z0-9]/g, "").toUpperCase().slice(0, 8) || "USER";
        const refCode = data?.pendingPicpayRequest?.reference_code || `VIP-${nick}-${String(Math.floor(1000 + Math.random() * 9000))}`;
        const picpayUrl = "https://link.picpay.com/p/e97cb105-61ed-4597-bca1-bae6abc1efbe";
        const paypalUrl = "https://ko-fi.com/s/565aad43e0";
        body.innerHTML = `
          <div style="padding:10px 12px; margin-bottom:12px; background:rgba(200,162,88,0.12); border:1px solid rgba(200,162,88,0.45); border-radius:6px; font-size:12px; line-height:1.45; color:#f3e9d2;">
            Projeto independente de fã, 100% gratuito: todos os heróis, itens e conteúdos podem ser desbloqueados jogando e farmando. Qualquer valor aqui é uma doação voluntária destinada exclusivamente a custear a hospedagem e manter o servidor online, sem fins lucrativos.
          </div>
          <div class="dev-gm-card legendary" style="margin-bottom:12px;">
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
              <div>
                <h4 style="margin:0; color:#f6e05e;">Apoio Voluntário à Hospedagem (30 Dias) — Contribuição Sugerida: R$ 20,00</h4>
                <span style="font-size:11.5px; color:#cbd5e0;">Agradecimento Simbólico ao Apoiador: acesso antecipado por 30 dias aos 3 heróis (Saskia, Iorveth e Vivienne) e skins — tudo 100% gratuito e desbloqueável jogando e farmando!</span>
              </div>
              <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
                <a href="${picpayUrl}" target="_blank" rel="noopener noreferrer" class="witcher-btn primary-btn" style="text-decoration:none; padding:8px 14px; display:inline-block;">Apoiar Hospedagem via PicPay (Sugestão R$ 20,00)</a>
                <a href="${paypalUrl}" target="_blank" rel="noopener noreferrer" class="witcher-btn primary-btn" style="text-decoration:none; padding:8px 14px; display:inline-block; background:linear-gradient(180deg,#0070ba,#004d82); border-color:#4fc3f7;">Fazer Doação Voluntária via PayPal</a>
              </div>
            </div>
            <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap; background:rgba(10,7,5,0.85); border:1px solid rgba(212,175,55,0.35); border-radius:6px; padding:8px 10px;">
              <span style="font-size:12px; color:#cbd5e0;">Código de Referência:</span>
              <b id="vip-ref-code" style="color:#f6e05e; font-size:13px; letter-spacing:0.6px;">${refCode}</b>
              <button type="button" id="btn-copy-vip-ref" class="witcher-btn" style="padding:4px 10px; font-size:11px; margin-left:auto;">📋 Copiar</button>
            </div>
            <div style="font-size:11px; color:#a0aec0;">Inclua este código na mensagem do PicPay ou PayPal e envie o comprovante de apoio abaixo após concluir a doação.</div>
          </div>
          ${data?.pendingPicpayRequest ? `<div style="padding:8px 12px; background:rgba(236,201,75,0.14); border:1px solid #ecc94b; border-radius:6px; font-size:12px; color:#fefcbf; margin-bottom:12px;">⏳ Doação pendente em análise: <b>${escapeHtml(data.pendingPicpayRequest.reference_code)}</b></div>` : ""}
          <div class="dev-gm-grid">
            <div class="dev-gm-card">
              <h4 style="margin:0; color:#f6e05e; font-size:13px;">Enviar Comprovante de Apoio</h4>
              <input type="text" id="vip-picpay-payer" class="dev-gm-input" placeholder="Seu nome / @ no PicPay ou PayPal">
              <input type="text" id="vip-picpay-note" class="dev-gm-input" placeholder="Observação / ID opcional">
              <button type="button" id="btn-submit-picpay-vip" class="witcher-btn primary-btn" style="margin-top:auto; width:100%; padding:8px;">Confirmar Doação</button>
            </div>
            <div class="dev-gm-card">
              <h4 style="margin:0; color:#f6e05e; font-size:13px;">Resgatar Código de Apoiador</h4>
              <p style="font-size:11px; color:#cbd5e0; margin:0;">Possui um código de agradecimento ao apoiador? Insira abaixo para ativar.</p>
              <input type="text" id="vip-voucher-input" class="dev-gm-input" placeholder="Ex: VIP30-XXXX-XXXX">
              <button type="button" id="btn-redeem-vip-voucher" class="witcher-btn" style="margin-top:auto; width:100%; padding:8px;">Resgatar Código</button>
            </div>
          </div>
        `;
        document.getElementById("btn-copy-vip-ref")?.addEventListener("click", async (ev) => {
          const btn = ev.currentTarget;
          try {
            await navigator.clipboard.writeText(refCode);
            btn.textContent = "✅ Copiado!";
            setTimeout(() => { if (btn.isConnected) btn.textContent = "📋 Copiar"; }, 1800);
          } catch {
            this.showGameToast?.(`Código: ${refCode}`);
          }
        });
        document.getElementById("btn-submit-picpay-vip")?.addEventListener("click", (ev) => {
          lockBtnLoading(ev.currentTarget, "Enviando...");
          this.socket?.emit("submit_vip_picpay_request", {
            referenceCode: document.getElementById("vip-ref-code")?.textContent || refCode,
            picpayPayer: document.getElementById("vip-picpay-payer")?.value || "",
            note: document.getElementById("vip-picpay-note")?.value || ""
          });
        });
        document.getElementById("btn-redeem-vip-voucher")?.addEventListener("click", (ev) => {
          lockBtnLoading(ev.currentTarget, "Validando...");
          this.socket?.emit("redeem_vip_voucher", { code: document.getElementById("vip-voucher-input")?.value || "" });
        });
      }
    };

    this.socket.off("dev_gm_shop_data");
    this.socket.on("dev_gm_shop_data", (data) => renderDevGmShop(data));

    if (!window._boundDevGmModalEvt) {
      window._boundDevGmModalEvt = true;
      window.addEventListener("open_dev_gm_shop_modal", (e) => {
        this._devGmActiveTab = e?.detail?.tab || "skins";
        document.getElementById("modal-dev-gm-shop")?.classList.remove("hidden");
        this.socket?.emit("get_dev_gm_shop_data");
      });
      document.getElementById("btn-close-dev-gm-shop")?.addEventListener("click", () => {
        document.getElementById("modal-dev-gm-shop")?.classList.add("hidden");
      });
      document.querySelectorAll(".dev-gm-tab-btn[data-devtab]").forEach((b) => {
        b.addEventListener("click", () => {
          const nextTab = b.dataset.devtab || "skins";
          if (nextTab === "test_arena") {
            const isAdm = Boolean(this._devGmShopData?.isAdmin || this.isAdminAccount || this.localPlayerState?.isAdmin);
            if (!isAdm) return;
            document.getElementById("modal-dev-gm-shop")?.classList.add("hidden");
            this.openAdmTestArenaModal();
            return;
          }
          this._devGmActiveTab = nextTab;
          if (this._devGmShopData) renderDevGmShop(this._devGmShopData);
        });
      });
    }

    this.initAdmTestArenaUI();
    this.initLugosColiseumUI();

    this.socket.off("quest_completed");
    this.socket.on("quest_completed", ({ questId, rewardGold, rewardExp } = {}) => {
      this.playMissionConfirmSfx?.();
      this.socket?.emit("quest_sync");
      if (!questId) return;
      this.characterQuestProgress = this.characterQuestProgress || {};
      const prev = this.characterQuestProgress[questId] || {};
      this.characterQuestProgress[questId] = {
        ...prev,
        status: "completed",
        progress: Number(prev.target_count || 1),
        target_count: Number(prev.target_count || 1)
      };
      this.renderMiniQuestTracker();
      this.showGameToast(`🎉 Missão entregue! +${Number(rewardGold || 0)} Coroas, +${Number(rewardExp || 0)} EXP`, "success");
      if (!document.getElementById("modal-quests")?.classList.contains("hidden")) {
        this.renderQuestsList();
      }
    });
  }

  renderMiniQuestTracker() {
    const tracker = document.getElementById("quest-tracker");
    if (!tracker) return;
    const progressMap = this.characterQuestProgress || {};
    const allQ = [...(this.noticeQuestsCache || []), ...(this.cachedQuestsList || [])];
    const activeEntries = Object.entries(progressMap).filter(([, p]) => p && p.status === "active");

    let listEl = document.getElementById("mini-quest-scroll-list");
    const questSvg = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#c8a258" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>`;
    const headerTitle = tracker.querySelector(".tw3-quest-tracker-title") || tracker.querySelector(".quest-tracker-title") || tracker.firstElementChild?.querySelector("span") || tracker.firstElementChild;
    if (!listEl) {
      if (headerTitle) {
        headerTitle.innerHTML = `${questSvg}<span>MISSÕES ATIVAS (${activeEntries.length})</span>`;
      } else {
        tracker.innerHTML = `<div class="tw3-quest-tracker-header"><span class="tw3-quest-tracker-title">${questSvg}<span>MISSÕES ATIVAS (${activeEntries.length})</span></span><button type="button" id="btn-toggle-quest-tracker" class="hud-collapse-btn tw3-collapse-mini" title="Ocultar / Exibir Missões">−</button></div>`;
      }
      listEl = document.createElement("div");
      listEl.id = "mini-quest-scroll-list";
      tracker.appendChild(listEl);
    } else if (headerTitle) {
      headerTitle.innerHTML = `${questSvg}<span>MISSÕES ATIVAS (${activeEntries.length})</span>`;
    }
    const wasCollapsed = listEl.classList.contains("hud-collapsed-hidden")
      || (!listEl.dataset.userToggled && (window.innerWidth <= 820 || window.innerHeight <= 600 || document.body.classList.contains("is-mobile-ui")));
    if (wasCollapsed) {
      listEl.classList.add("hud-collapsed-hidden");
      const qBtn = document.getElementById("btn-toggle-quest-tracker");
      if (qBtn) qBtn.textContent = "+";
    }
    listEl.style.cssText = "width:100%; max-width:100%; box-sizing:border-box; max-height:220px; overflow-y:auto; overflow-x:hidden; display:flex; flex-direction:column; gap:6px; margin-top:6px; padding-right:3px; text-align:left;";
    if (wasCollapsed) {
      listEl.style.display = "none";
    }

    if (activeEntries.length === 0) {
      listEl.innerHTML = `<div style="font-size:0.68rem; color:#a0998b; font-style:italic; white-space:normal;">Nenhuma missão ativa. Fale com NPCs em Pomar Branco.</div>`;
      return;
    }

    const MAP_NAMES_SHORT = {
      pomarbranco: "Pomar Branco",
      encruzilhadadopomar: "Encruzilhada do Pomar",
      ilhatarrafa: "Ilha Tarrafa",
      pantanoretorcido: "Pântano Retorcido",
      poleirodocorvo: "Poleiro do Corvo",
      ruinascarbonizadas: "Ruínas Carbonizadas",
      undvik: "Undvik",
      byways: "Byways",
      carvalhoancestral: "Carvalho Ancestral",
      kaermorhen: "Kaer Morhen",
      lindenvale: "Lindenvale",
      minadoirmao: "Mina do Irmão",
      midcopse: "Midcopse"
    };
    const MONSTER_NAMES_PT = {
      grifo: "Grifo Real",
      damadapeste: "Dama da Peste",
      jenny_dos_bosques: "Jenny dos Bosques",
      cocatriz: "Cocatriz",
      bruxasepulcral: "Bruxa Sepulcral",
      ekkimu: "Ekkimu",
      harrisi: "Harrisi",
      liche: "Liche",
      fiend: "Fiend",
      fetulho: "Fetulho",
      nithral: "Nithral",
      lobo: "Lobo",
      lobo_alpha: "Lobo Alfa",
      urso: "Urso",
      afogador: "Afogador",
      aparicao: "Aparição",
      harpia: "Harpia",
      carnical: "Carniçal",
      carnical_atroz: "Carniçal Atroz",
      arachna: "Arachna",
      endriuga: "Endriúga",
      bruxaquatica: "Bruxa Aquática",
      necroso: "Necroso",
      kikimora: "Kikimora",
      golem: "Golem"
    };
    const QUEST_MONSTER_FALLBACK = {
      q_vesemir_01: "Grifo Real",
      q_vesemir_02: "Dama da Peste",
      q_vesemir_03: "Jenny dos Bosques",
      q_vesemir_04: "Cocatriz",
      q_vesemir_05: "Bruxa Sepulcral",
      q_vesemir_06: "Ekkimu",
      q_vesemir_07: "Harrisi",
      q_vesemir_08: "Liche",
      q_vesemir_09: "Fiend",
      q_vesemir_10: "Fetulho",
      q_avallach_wild_hunt: "Nithral",
      q_roche_00: "Lobo",
      q_roche_01: "Lobo",
      q_roche_02: "Afogador",
      q_roche_03: "Aparição",
      q_roche_04: "Harpia",
      q_roche_05: "Carniçal",
      q_roche_06: "Carniçal Atroz",
      q_roche_07: "Arachna",
      q_roche_08: "Endriúga",
      q_roche_09: "Bruxa Aquática",
      q_roche_10: "Necroso"
    };
    const prettyId = (raw) => String(raw || "")
      .replace(/^(mat_|alch_|item_|mon_)/i, "")
      .replace(/_/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase())
      .trim();

    const sortedEntries = [...activeEntries].sort(([idA, progA], [idB, progB]) => {
      const isTutA = String(idA).startsWith("q_tut_") || String(progA?.category || "").toLowerCase() === "tutorial";
      const isTutB = String(idB).startsWith("q_tut_") || String(progB?.category || "").toLowerCase() === "tutorial";
      if (isTutA !== isTutB) return isTutA ? -1 : 1;
      return 0;
    });

    listEl.innerHTML = sortedEntries.map(([qid, prog]) => {
      const meta = allQ.find((q) => q.id === qid);
      const isTut = String(qid).startsWith("q_tut_") || String(prog?.category || meta?.category || "").toLowerCase() === "tutorial";
      const title = prog.title || meta?.title || qid;
      const count = Number(prog.progress || 0);
      const target = Math.max(1, Number(prog.target_count || meta?.target_count || 1));
      const done = count >= target;
      const tType = String(prog.target_type || meta?.target_type || "").toLowerCase();
      const mapId = String(prog.map_id || meta?.map_id || "").toLowerCase();
      const mapLabel = prog.map_name || meta?.map_name || MAP_NAMES_SHORT[mapId] || (mapId ? prettyId(mapId) : "");
      const rawTargetCode = String(prog.target_monster_code || meta?.target_monster_code || prog.target_id || meta?.target_id || "").toLowerCase();
      const monLabel = prog.monster_name || meta?.monster_name || prog.target_name || meta?.target_name || MONSTER_NAMES_PT[rawTargetCode] || QUEST_MONSTER_FALLBACK[qid] || (rawTargetCode ? prettyId(rawTargetCode) : "");
      const itemLabel = prog.item_name || meta?.item_name || (tType.includes("collect") ? (MONSTER_NAMES_PT[rawTargetCode] ? `Recursos de ${MONSTER_NAMES_PT[rawTargetCode]}` : prettyId(prog.target_item_id || meta?.target_item_id || rawTargetCode)) : prettyId(prog.target_item_id || meta?.target_item_id));
      const npcLabel = prog.npc_name || meta?.npc_name || prettyId(prog.npc_id || meta?.npc_id);

      let shortObj;
      let checklistHtml = "";
      if (done) {
        shortObj = isTut ? "Fale com Dev (GM) na Taverna" : (npcLabel ? `Entregue para ${npcLabel}` : "Pronta para entregar");
      } else if (qid === "q_tut_6") {
        shortObj = `Converse e explore os 4 conteúdos (${count}/4)`;
        const st = this.localPlayerState?.flags?.tut_6_steps || {};
        const subItems = [
          { key: "crach_drakkar", label: "Crach: Battle Royale Drakkar" },
          { key: "lugos_pvp", label: "Lugos: Como desafiar PVP" },
          { key: "barao_wb", label: "Barão: Horários World Boss" },
          { key: "vivaldi_auction", label: "Vivaldi: Visitar o Leilão" }
        ];
        checklistHtml = `<div style="margin-top:3px; display:flex; flex-direction:column; gap:1px;">` +
          subItems.map((si) => {
            const ok = Boolean(st[si.key]);
            return `<div style="font-size:0.6rem; color:${ok ? "#9ae6b4" : "#cbd5e0"};">${ok ? "1/1" : "0/1"} - ${si.label}</div>`;
          }).join("") + `</div>`;
      } else if (qid.startsWith("q_roche_daily_cap")) {
        shortObj = `Patrulha Diária (${count}/${target})`;
        const subs = Array.isArray(this.localPlayerState?.flags?.roche_daily_subobjectives)
          ? this.localPlayerState.flags.roche_daily_subobjectives
          : [];
        if (subs.length > 0) {
          checklistHtml = `<div style="margin-top:3px; display:flex; flex-direction:column; gap:1px;">` +
            subs.map((s) => {
              const sp = Number(s.progress || 0);
              const st = Number(s.target || 10);
              return `<div style="font-size:0.6rem; color:${sp >= st ? "#9ae6b4" : "#cbd5e0"};">${sp}/${st} - ${escapeHtml(s.monsterName)} (${escapeHtml(s.mapName)})</div>`;
            }).join("") + `</div>`;
        }
      } else if (isTut && (prog.description || meta?.description)) {
        shortObj = prog.description || meta?.description;
      } else if (tType === "collect_item" || tType === "collect" || tType === "item") {
        const cleanItem = itemLabel || title.replace(/^Coleta:\s*/i, "");
        shortObj = `Colete ${target} ${cleanItem}: ${count}/${target}`;
      } else if (tType === "talk_npc" || tType === "talk" || tType === "interact") {
        shortObj = `Fale com ${npcLabel || title}`;
      } else if (monLabel) {
        const isBossQ = Boolean(prog.monster_is_boss || meta?.monster_is_boss) || tType === "boss" || (target === 1 && /grifo|dama|jenny|cocatriz|bruxa sepulcral|ekkimu|harrisi|liche|fiend|fetulho|nithral/i.test(monLabel));
        shortObj = isBossQ
          ? `Mate o ${monLabel}: ${count}/${target}`
          : `Mate ${target} ${monLabel}: ${count}/${target}`;
      } else if (tType === "kill_any_in_map" || tType === "kill_any") {
        shortObj = `Mate ${target} inimigos${mapLabel ? ` em ${mapLabel}` : ""}: ${count}/${target}`;
      } else if (itemLabel) {
        shortObj = `Colete ${target} ${itemLabel}: ${count}/${target}`;
      } else {
        shortObj = `${title}: ${count}/${target}`;
      }
      return `
        <div style="width:100%; box-sizing:border-box; padding:5px 7px; border-radius:4px; background:rgba(16,12,8,0.92); border-left:2.5px solid ${done ? "#48bb78" : (isTut ? "#f6ad55" : "#ffca28")}; display:flex; flex-direction:column; gap:2px;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; width:100%;">
            <span style="font-size:0.7rem; font-weight:700; color:${isTut ? "#fbd38d" : "#ffd54f"}; flex:1; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${isTut ? "[TUTORIAL] " : ""}${escapeHtml(title)}</span>
            <span style="font-size:0.68rem; color:${done ? "#68d391" : "#f0e6d2"}; font-weight:700; flex-shrink:0;">${count}/${target}</span>
          </div>
          <div style="font-size:0.63rem; line-height:1.25; color:${done ? "#9ae6b4" : "#d6cfc2"}; white-space:normal;">${escapeHtml(shortObj)}</div>
          ${checklistHtml}
        </div>
      `;
    }).join("");
  }

  playMissionConfirmSfx() {
    try {
      if (window.WitcherAudio?.isChannelMuted?.("sfx") || (window.WitcherAudio?.getSfxVolume?.() ?? 1) <= 0) return;
      window.WitcherAudio?.playSfx?.("ui_confirm", 120);
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!this._missionAudioCtx) this._missionAudioCtx = new AudioCtx();
      const ctx = this._missionAudioCtx;
      if (ctx.state === "suspended") ctx.resume().catch(() => {});
      const now = ctx.currentTime;
      const notes = [523.25, 659.25, 783.99]; // C5 - E5 - G5 acorde curto medieval
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, now + i * 0.055);
        gain.gain.setValueAtTime(0.0001, now + i * 0.055);
        gain.gain.exponentialRampToValueAtTime(0.08, now + i * 0.055 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.055 + 0.22);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.055);
        osc.stop(now + i * 0.055 + 0.24);
      });
    } catch {}
  }

  showPlayerContextMenu(player, screenX, screenY) {
    this.contextPlayer = player;
    const menu = document.getElementById("player-context-menu");
    const nameEl = document.getElementById("ctx-player-name");
    if (!menu || !nameEl) return;

    if (!this._ctxExtraBound) {
      this._ctxExtraBound = true;
      document.getElementById("ctx-btn-friend")?.addEventListener("click", () => {
        if (!this.contextPlayer) return;
        this.socket?.emit("friend_add", { friendName: this.contextPlayer.name });
        this.showGameToast?.(`⭐ Pedido de amizade enviado para ${this.contextPlayer.name}!`, "info");
        menu.classList.add("hidden");
      });
      document.getElementById("ctx-btn-follow")?.addEventListener("click", () => {
        if (!this.contextPlayer) return;
        window.dispatchEvent(new CustomEvent("start_party_follow", {
          detail: { targetId: this.contextPlayer.id, targetName: this.contextPlayer.name }
        }));
        this.showGameToast?.(`👣 Seguindo ${this.contextPlayer.name}...`, "info");
        menu.classList.add("hidden");
      });
    }

    nameEl.innerText = `${player.name} (Nv. ${player.level || 1})`;
    menu.style.left = `${Math.max(8, Math.min(window.innerWidth - 190, screenX))}px`;
    menu.style.top = `${Math.max(8, Math.min(window.innerHeight - 230, screenY))}px`;
    menu.classList.remove("hidden");
  }

  closeNpcDialog() {
    const modal = document.getElementById("modal-npc-dialog");
    if (modal) modal.classList.add("hidden");
    if (this._npcDialogKeyHandler) {
      window.removeEventListener("keydown", this._npcDialogKeyHandler, true);
      this._npcDialogKeyHandler = null;
    }
    const hotbar = document.getElementById("tw3-hotbar");
    if (hotbar) hotbar.classList.remove("dialog-hidden-ui");
    const chat = document.getElementById("chat-widget");
    if (chat) chat.classList.remove("dialog-hidden-ui");
  }

  showNpcDialog(speaker, text, options = null, avatar = null, onSelectOption = null, title = null) {
    const modal = document.getElementById("modal-npc-dialog");
    const spkEl = document.getElementById("npc-dialog-speaker");
    const titleEl = document.getElementById("npc-dialog-title");
    const txtEl = document.getElementById("npc-dialog-text");
    const actionsEl = document.getElementById("npc-dialog-actions");
    const portraitEl = document.getElementById("npc-dialog-avatar") || document.querySelector(".npc-portrait-icon");
    if (!modal || !spkEl || !txtEl) return;

    // Oculta temporariamente a hotbar e o chat durante o diálogo com NPC
    const hotbar = document.getElementById("tw3-hotbar");
    if (hotbar) hotbar.classList.add("dialog-hidden-ui");
    const chat = document.getElementById("chat-widget");
    if (chat) chat.classList.add("dialog-hidden-ui");

    const isHattoriSpeaker = /hattori/i.test(String(speaker || ""));
    modal.classList.toggle("tw3-hattori-dialog", isHattoriSpeaker);
    spkEl.innerText = isHattoriSpeaker ? "ÉIBHEAR HATTORI — MESTRE FERREIRO DE NOVIGRAD" : (speaker || "Avisos de Pomar Branco");
    if (titleEl) {
      if (isHattoriSpeaker) {
        titleEl.innerText = "MESTRE FERREIRO • NOVIGRAD";
        titleEl.style.display = "inline-block";
      } else if (title) {
        titleEl.innerText = title;
        titleEl.style.display = "inline-block";
      } else {
        titleEl.style.display = "none";
      }
    }
    const isMissionDialog = Array.isArray(options) && options.some((o) =>
      o && (o.questId || /accept_|turnin_|quest|mission/i.test(String(o.action || "")) || /aceitar miss|entregar|receber/i.test(String(o.text || "")))
    );
    txtEl.style.color = isMissionDialog ? "#ffd54f" : "";
    const safeTextHtml = escapeHtml(String(text || ""))
      .replace(/(https?:\/\/[^\s<>"']+)/gi, (url) => `<a href="${url}" target="_blank" rel="noopener noreferrer" style="color:#8ea1ff;text-decoration:underline;font-weight:700;word-break:break-all;">${url}</a>`)
      .replace(/\n/g, "<br>");
    txtEl.innerHTML = safeTextHtml;

    // Atualiza portrait grande recortando automaticamente o frame frontal (0,0) com foco no rosto
    if (portraitEl) {
      const renderFallbackPortrait = () => {
        const initial = escapeHtml((String(speaker || "N").trim()[0] || "N").toUpperCase());
        portraitEl.innerHTML = `<div style="width:100%;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;background:radial-gradient(circle,#2f2418 0%,#140f0b 100%);color:#f3d285;font-weight:800;font-size:1.5rem;line-height:1;"><span>${initial}</span><span style="font-size:0.55rem;color:#c89b3c;margin-top:2px;letter-spacing:0.5px;">NPC</span></div>`;
      };

      const slugFromSpeaker = String(speaker || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "");

      let normAvatar = String(avatar || "").trim();
      if (!normAvatar && slugFromSpeaker) {
        normAvatar = `/sprites_padronizados/${slugFromSpeaker}.png`;
      }
      if (normAvatar && !normAvatar.startsWith("/") && !normAvatar.startsWith("http") && !normAvatar.startsWith("data:") && /\.(png|jpg|jpeg|webp)$/i.test(normAvatar)) {
        normAvatar = "/" + normAvatar;
      }

      if (normAvatar && (normAvatar.startsWith("/") || normAvatar.startsWith("http") || normAvatar.startsWith("data:"))) {
        const isSheet = normAvatar.includes("/sprites_padronizados/") || normAvatar.includes("/assets/sprites/");
        if (isSheet) {
          portraitEl.innerHTML = `<canvas width="96" height="96" style="display:block !important;width:96px !important;height:96px !important;opacity:1 !important;visibility:visible !important;background:radial-gradient(circle,#2a2016 0%,#140f0b 100%);border-radius:4px;"></canvas>`;
          const cvs = portraitEl.querySelector("canvas");
          const ctx2d = cvs?.getContext("2d");
          const drawSheetPortrait = (srcUrl, allowFallback) => {
            const img = new Image();
            img.onload = () => {
              if (!ctx2d || !cvs) return;
              // NPCs 256x256 são retratos/sprites únicos (1x1); 1024x1024 são folhas 4x4; 96/120 são 3x4
              const isSingle256 = (img.width === 256 && img.height === 256);
              const cols = isSingle256 ? 1 : ((img.width === 96 || img.width === 120) ? 3 : 4);
              const rows = isSingle256 ? 1 : 4;
              const fw = Math.max(1, Math.floor(img.width / cols));
              const fh = Math.max(1, Math.floor(img.height / rows));
              ctx2d.clearRect(0, 0, cvs.width, cvs.height);
              ctx2d.imageSmoothingEnabled = fw >= 48;
              ctx2d.drawImage(img, 0, 0, fw, fh, 0, 0, cvs.width, cvs.height);
            };
            img.onerror = (err) => {
              console.warn("[NPC Portrait] Falha ao carregar sprite:", srcUrl, err);
              if (allowFallback && slugFromSpeaker) {
                const altSrc = `/sprites_padronizados/${slugFromSpeaker}.png`;
                if (altSrc !== srcUrl) {
                  drawSheetPortrait(altSrc, false);
                  return;
                }
              }
              renderFallbackPortrait();
            };
            img.src = srcUrl;
          };
          drawSheetPortrait(normAvatar, true);
        } else {
          portraitEl.innerHTML = `<img src="${escapeHtml(normAvatar)}" alt="${escapeHtml(speaker || 'NPC')}" style="display:block !important;width:96px !important;height:96px !important;opacity:1 !important;visibility:visible !important;object-fit:cover;object-position:top center;background:#140f0b;border-radius:4px;">`;
          const imgEl = portraitEl.querySelector("img");
          if (imgEl) {
            imgEl.onerror = (err) => {
              console.warn("[NPC Portrait] Falha ao carregar imagem:", normAvatar, err);
              if (slugFromSpeaker) {
                this.showNpcDialog(speaker, text, options, `/sprites_padronizados/${slugFromSpeaker}.png`, onSelectOption, title);
              } else {
                renderFallbackPortrait();
              }
            };
          }
        }
      } else {
        renderFallbackPortrait();
      }
    }

    // Limpa atalho numérico anterior
    if (this._npcDialogKeyHandler) {
      window.removeEventListener("keydown", this._npcDialogKeyHandler, true);
      this._npcDialogKeyHandler = null;
    }

    const choiceButtons = [];

    // Renderiza botões verticais limpos (sem numeração no texto e com destaque amarelo para missões)
    if (actionsEl) {
      actionsEl.innerHTML = "";
      if (Array.isArray(options) && options.length > 0) {
        options.forEach((opt, idx) => {
          const btn = document.createElement("button");
          const rawOptText = String(opt.text || opt.label || "Escolher").replace(/^\s*\d+\s*[-–]\s*/, "").trim();
          const actStr = String(opt.action || "");
          const isMissionOpt = Boolean(
            opt.questId
            || /quest|mission|arminho_collect|wild_hunt_boss|accept_|turnin_/i.test(actStr)
            || /miss[aã]o|aceitar|entregar|receber/i.test(rawOptText)
          );
          btn.className = isMissionOpt ? "npc-choice-btn npc-choice-quest" : "npc-choice-btn";
          if (isMissionOpt) {
            btn.style.cssText = "color:#ffca28;border-color:rgba(255,202,40,0.75);font-weight:700;";
          }
          if (isHattoriSpeaker) {
            const dlgIcons = {
              open_hattori_forge: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#c8a258" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10h16v3a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4v-3z"/><path d="M8 17v3h8v-3"/><path d="M6 20h12"/></svg>`,
              open_hattori_synth: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#c8a258" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 19 8.5 12 22 5 8.5 12 2"/><line x1="12" y1="2" x2="12" y2="22"/></svg>`,
              close: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#a99b84" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>`
            };
            const ic = dlgIcons[actStr] || `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#c8a258" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 17.5L3 6V3h3l11.5 11.5"/></svg>`;
            btn.innerHTML = `<span style="display:inline-flex;align-items:center;gap:8px;">${ic}<span class="choice-text">${escapeHtml(rawOptText)}</span></span>`;
          } else {
            btn.innerHTML = `<span class="choice-text">${escapeHtml(rawOptText)}</span>`;
          }

          btn.addEventListener("click", () => {
            if (btn._clickedOnce) return;
            btn._clickedOnce = true;
            this.closeNpcDialog();
            if (onSelectOption) {
              onSelectOption(opt, idx);
            } else if (opt.action === "open_shop") {
              this.toggleModal("modal-market");
            } else if (opt.onClick) {
              opt.onClick();
            }
          });

          actionsEl.appendChild(btn);
          choiceButtons.push(btn);
        });
      } else {
        const btnOk = document.createElement("button");
        btnOk.className = "npc-choice-btn";
        btnOk.id = "btn-npc-dialog-ok";
        btnOk.innerHTML = `<span class="choice-text">Continuar</span>`;
        btnOk.addEventListener("click", () => {
          this.closeNpcDialog();
        });
        actionsEl.appendChild(btnOk);
        choiceButtons.push(btnOk);
      }
    }

    // Suporte a teclas numéricas 1 a 9 e Escape para navegação rápida de diálogo
    this._npcDialogKeyHandler = (e) => {
      if (modal.classList.contains("hidden")) return;
      if (document.activeElement && ["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName)) return;

      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        this.closeNpcDialog();
        return;
      }

      const num = parseInt(e.key, 10);
      if (!isNaN(num) && num >= 1 && num <= choiceButtons.length) {
        e.preventDefault();
        e.stopPropagation();
        const btnToTrigger = choiceButtons[num - 1];
        if (btnToTrigger) {
          btnToTrigger.click();
        }
      }
    };
    window.addEventListener("keydown", this._npcDialogKeyHandler, true);

    modal.classList.remove("hidden");
  }

  renderMailbox(mails) {
    const listEl = document.getElementById("mailbox-items-list");
    const viewPane = document.getElementById("mailbox-view-pane");
    const badge = document.getElementById("mail-badge");

    const letterList = Array.isArray(mails) ? mails : [];
    const unclaimedCount = letterList.filter((m) => !Number(m.claimed || 0)).length;

    if (badge) {
      badge.textContent = String(unclaimedCount);
      if (unclaimedCount > 0) {
        badge.classList.remove("hidden");
        badge.style.display = "inline-flex";
      } else {
        badge.classList.add("hidden");
        badge.style.display = "none";
      }
    }

    if (!listEl || !viewPane) return;
    listEl.innerHTML = "";

    if (letterList.length === 0) {
      listEl.innerHTML = `<p class="empty-tip" style="padding:16px;text-align:center;color:#a89f91;">Nenhuma correspondência na caixa de entrada.</p>`;
      viewPane.innerHTML = `<p class="empty-tip">Sua caixa de correio está vazia.</p>`;
      return;
    }

    letterList.forEach((m, idx) => {
      const itemEl = document.createElement("div");
      itemEl.className = `mail-letter-card ${idx === 0 ? "selected" : ""}`;

      itemEl.innerHTML = `
        <div class="mail-letter-title">${m.claimed ? "✉️" : "📬"} ${escapeHtml(m.subject)}</div>
        <div class="mail-letter-from">De: <b>${escapeHtml(m.from_name)}</b> ${m.claimed ? "(Resgatado)" : "• 🪙 Anexos Pendentes"}</div>
      `;

      itemEl.addEventListener("click", () => {
        document.querySelectorAll(".mail-letter-card").forEach(e => e.classList.remove("selected"));
        itemEl.classList.add("selected");
        this.renderMailDetail(m);
      });

      listEl.appendChild(itemEl);
    });

    this.renderMailDetail(letterList[0]);
  }

  renderMailDetail(mail) {
    const viewPane = document.getElementById("mailbox-view-pane");
    if (!viewPane || !mail) return;

    const items = mail.items || [];
    let itemsText = items.map(i => `<b>${Number(i.qty) || 1}x ${escapeHtml(i.itemId)}</b>`).join(", ");
    if (!itemsText) itemsText = "Nenhum item em anexo.";

    viewPane.innerHTML = `
      <div class="parchment-sheet">
        <div class="parchment-wax-seal" title="Selo Real de Teméria">⚜️</div>
        <h3 style="color: #ffd700; font-family: 'Cinzel', serif; margin: 0 0 4px 0; font-size: 1.05rem;">${escapeHtml(mail.subject)}</h3>
        <p style="font-size: 0.72rem; color: #a89f91; margin-bottom: 12px;">Remetente: <b style="color: #f7d88c;">${escapeHtml(mail.from_name)}</b></p>
        <p style="font-size: 0.8rem; line-height: 1.5; color: #d6cfc7; margin-bottom: 16px; background: rgba(0,0,0,0.3); padding: 10px; border-radius: 3px; border: 1px dashed #543d1d;">${escapeHtml(mail.body)}</p>

        <div style="background: rgba(15, 11, 8, 0.7); border: 1.5px solid #6b5329; padding: 10px 14px; border-radius: 4px;">
          <h4 style="color: #ffd700; font-family: 'Cinzel', serif; font-size: 0.75rem; margin: 0 0 6px 0;">📦 ANEXOS DA CORRESPONDÊNCIA:</h4>
          <p style="font-size: 0.75rem; color: #f7d88c; margin: 2px 0;">🪙 Coroas de Ouro: <b>${Number(mail.gold) || 0}</b></p>
          <p style="font-size: 0.75rem; color: #cbd5e0; margin: 2px 0;">🎒 Itens: ${itemsText}</p>
        </div>
      </div>

      <div style="margin-top: 14px; display: flex; justify-content: flex-end; align-items: center;">
        ${mail.claimed
          ? `<span style="color: #68d391; font-size: 0.8rem; font-weight: bold;">✓ Anexos Resgatados</span>`
          : `<button class="witcher-btn primary-btn" id="btn-claim-mail" style="font-size: 0.75rem;">🎁 COLETAR ANEXOS</button>`}
      </div>
    `;

    const claimBtn = document.getElementById("btn-claim-mail");
    claimBtn?.addEventListener("click", () => {
      claimBtn.disabled = true;
      claimBtn.textContent = "Resgatando...";
      if (this.socket) this.socket.emit("mail_claim", { mailId: mail.id });
    });
  }

  canSellItemForFlorins(itemRow) {
    if (!itemRow) return false;
    const id = String(itemRow.item_id || itemRow.id || "").trim().toLowerCase();
    const code = String(itemRow.code || "").trim().toLowerCase();
    const name = String(itemRow.name || "").trim().toLowerCase();
    const type = String(itemRow.type || "").trim().toLowerCase();
    const rarity = String(itemRow.rarity || "").trim().toLowerCase();
    const upg = Number(itemRow.upgrade_level ?? 0);
    const ores = new Set([
      "mat_prata_meteorica", "mat_rubedo", "mat_vitriol",
      "mat_lingote_aco_negro", "mat_lingote_meteorito", "mat_eter",
      "mat_vermillion", "mat_lingote_dimeritio", "item_fragmento_elfico"
    ]);
    const equips = new Set(["weapon", "armor", "boots", "accessory", "gloves", "helm", "amulet", "ring", "equipment"]);
    if (id.startsWith("gwent_") || id.startsWith("card_") || code.startsWith("gwent_") || type === "gwent_card" || type === "card" || type === "gwent" || name.includes("carta de gwent")) return true;
    if (equips.has(type) && Number.isFinite(upg) && upg >= 1) return true;
    if (id === "pergaminho_conjuncao_esferas") return true;
    if (ores.has(id) || id.startsWith("mat_lingote_") || id.startsWith("minerio_") || id.includes("minerio") || id.includes("lingote") || type === "ore" || type === "minerio") return true;
    if (rarity === "legendary") return true;
    return false;
  }

  renderMarketBrowse(listings) {
    const modal = document.getElementById("modal-market");
    const winEl = modal?.querySelector(".modal-window, .witcher-window");
    if (!modal || !winEl) return;

    winEl.style.maxWidth = "980px";
    winEl.style.width = "96vw";

    this._marketListings = Array.isArray(listings) ? listings : (this._marketListings || []);
    this._marketTab = this._marketTab || "explore";
    this._marketSearch = this._marketSearch || "";
    this._marketCategory = this._marketCategory || "all";
    this._marketCurrencyFilter = this._marketCurrencyFilter || "all";
    this._marketSellCurrency = this._marketSellCurrency || "gold";
    this._marketPage = Math.max(1, Number(this._marketPage || 1));

    const myId = this.localPlayerState?.id || this.localPlayerState?.characterId || "";
    const liveGold = Number(this.localPlayerState?.gold ?? this.currentGold ?? 0);
    const liveFlorins = Number(this.localPlayerState?.florins ?? this.currentFlorins ?? 0);
    const inv = (Array.isArray(this.inventory) && this.inventory.length > 0)
      ? this.inventory
      : (Array.isArray(this.cachedInventory) ? this.cachedInventory : []);
    const sellableInv = inv.filter((i) => !Number(i.equipped || i.is_equipped || 0) && Number(i.quantity || 0) > 0);

    const rarColors = {
      common: "#9ca3af",
      uncommon: "#22c55e",
      rare: "#3b82f6",
      epic: "#a855f7",
      legendary: "#f59e0b"
    };
    const rarLabels = {
      common: "Comum",
      uncommon: "Incomum",
      rare: "Raro",
      epic: "Épico",
      legendary: "Lendário"
    };

    const getCat = (l) => {
      const id = String(l.item_id || "").toLowerCase();
      const t = String(l.type || "").toLowerCase();
      const s = String(l.equip_slot || "").toLowerCase();
      if (id.startsWith("gwent_") || t === "quest") return "gwent";
      if (t === "weapon" || s.includes("weapon") || s.includes("arma")) return "weapons";
      if (t === "boots" || s === "botas" || s === "boots") return "boots";
      if (t === "accessory" || s.includes("acessorio") || s === "accessory") return "amulets";
      if (t === "armor" || s === "armor" || s === "vestimenta") return "armors";
      if (["potion", "elixir", "consumable", "food", "oil", "bomb", "ammo"].includes(t)) return "consumables";
      if (t === "material") return "materials";
      return "other";
    };

    const formatRemaining = (endsAtMs) => {
      const diffMs = Math.max(0, Number(endsAtMs || 0) - Date.now());
      const minsTotal = Math.floor(diffMs / 60000);
      const h = Math.floor(minsTotal / 60);
      const m = minsTotal % 60;
      return `Termina em ${h}h ${m}m`;
    };

    let filtered = this._marketListings.slice();
    if (this._marketTab === "watching") {
      filtered = filtered.filter((l) => Boolean(l.is_watching));
    } else if (this._marketTab === "my_bids") {
      filtered = filtered.filter((l) => Number(l.my_bid || 0) > 0 || l.highest_bidder_id === myId || l.bidder_character_id === myId);
    } else if (this._marketTab === "my_listings") {
      filtered = filtered.filter((l) => l.seller_character_id === myId);
    }

    if (this._marketTab === "explore") {
      const q = this._marketSearch.trim().toLowerCase();
      if (q) {
        filtered = filtered.filter((l) => String(l.name || "").toLowerCase().includes(q));
      }
      if (this._marketCategory && this._marketCategory !== "all") {
        filtered = filtered.filter((l) => getCat(l) === this._marketCategory);
      }
      if (this._marketCurrencyFilter && this._marketCurrencyFilter !== "all") {
        filtered = filtered.filter((l) => (l.currency === "florins" ? "florins" : "gold") === this._marketCurrencyFilter);
      }
    }

    const pageSize = 8;
    const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
    if (this._marketPage > totalPages) this._marketPage = totalPages;
    const pageRows = filtered.slice((this._marketPage - 1) * pageSize, this._marketPage * pageSize);

    const tabs = [
      { id: "explore", label: "Explorar" },
      { id: "watching", label: "Acompanhando" },
      { id: "my_bids", label: "Meus lances" },
      { id: "sell", label: "Vender" },
      { id: "my_listings", label: "Meus anúncios" }
    ];

    const renderCard = (l) => {
      const rKey = String(l.rarity || "common").toLowerCase();
      const rCol = rarColors[rKey] || "#9ca3af";
      const rLbl = rarLabels[rKey] || rKey;
      const bidCount = Number(l.bid_count || 0);
      const curBid = Number(l.current_bid || 0);
      const displayPrice = curBid > 0 ? curBid : Number(l.min_price || 1);
      const minNextBid = curBid > 0 ? curBid + 1 : Number(l.min_price || 1);
      const buyoutPrice = Number(l.buyout_price || 0);
      const isMine = l.seller_character_id === myId;
      const isHighest = (l.highest_bidder_id || l.bidder_character_id) === myId && curBid > 0;
      const priceLabel = curBid > 0 ? "Lance atual" : "Lance inicial";
      const isFlorins = l.currency === "florins";
      const currencyUnit = isFlorins ? "Florins" : "Coroas";
      const currencyBadge = isFlorins
        ? `<span style="background:rgba(128,90,213,0.28);border:1px solid #b794f4;color:#e9d8fd;padding:1px 6px;border-radius:4px;font-size:0.68rem;font-weight:700;">💠 Florins</span>`
        : `<span style="background:rgba(183,121,31,0.22);border:1px solid #ecc94b;color:#fefcbf;padding:1px 6px;border-radius:4px;font-size:0.68rem;font-weight:700;">🪙 Coroas</span>`;
      const upgBadge = Number(l.upgrade_level || 0) > 0
        ? `<span style="color:#68d391;font-weight:800;margin-left:4px;">+${Number(l.upgrade_level)}</span>`
        : "";
      const bossBadge = l.target_boss_name
        ? `<span style="background:rgba(155,44,44,0.3);border:1px solid #fc8181;color:#fed7d7;padding:1px 6px;border-radius:4px;font-size:0.68rem;font-weight:700;">👹 Boss: ${escapeHtml(l.target_boss_name)}</span>`
        : "";
      const priceHtml = isFlorins
        ? `<b style="color:#d6bcfa;">💠 ${displayPrice.toLocaleString("pt-BR")} Florins</b>`
        : `<img src="/assets/icons/witcher3/icon_tw3_misc_251.png" alt="" style="width:15px;height:15px;vertical-align:middle;"> <b style="color:#f6e05e;">${displayPrice.toLocaleString("pt-BR")}</b>`;

      return `
        <div class="ah-card" data-listing-card="${escapeHtml(l.id)}" style="${isFlorins ? "border-color:rgba(183,148,244,0.45);" : ""}">
          <div class="ah-card-left">
            <div class="ah-card-icon" style="border-color:${rCol};">
              ${this.renderItemIconHtml(l.icon_url || "/assets/icons/witcher3/icon_tw3_misc_010.png", l.name, 40)}
            </div>
            <div style="min-width:0;">
              <div style="font-size:0.9rem;font-weight:800;color:${rCol};display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                <span>${escapeHtml(l.name)}${upgBadge}</span>
                <span style="color:#f6e05e;font-size:0.78rem;">x${Number(l.qty || 1)}</span>
                ${currencyBadge}
                ${bossBadge}
              </div>
              <div style="font-size:0.74rem;color:#cbd5e0;margin-top:2px;display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <span style="color:${rCol};font-weight:700;">${escapeHtml(rLbl)}</span>
                <span>•</span>
                <span>${priceLabel}: ${priceHtml}</span>
                ${buyoutPrice > 0 ? `<span>•</span><span>Buyout: <b style="color:${isFlorins ? "#d6bcfa" : "#f6e05e"};">${buyoutPrice.toLocaleString("pt-BR")} ${currencyUnit}</b></span>` : ""}
                <span>•</span>
                <span>${bidCount} ${bidCount === 1 ? "lance" : "lances"}</span>
                <span>•</span>
                <span style="color:#a89b82;">${formatRemaining(l.ends_at_ms)}</span>
              </div>
              <div style="font-size:0.68rem;color:#8c827a;margin-top:2px;">
                Vendedor: <b>${escapeHtml(l.seller_name || "Bruxo")}</b>
                ${isHighest ? `<span style="color:#68d391;font-weight:700;margin-left:8px;">✓ Seu lance está vencendo</span>` : ""}
              </div>
            </div>
          </div>
          <div class="ah-card-right">
            <button type="button" class="ah-info-btn" data-ah-info="${escapeHtml(l.id)}" title="Detalhes do item">i</button>
            <button type="button" class="witcher-btn btn-sm" data-ah-watch="${escapeHtml(l.id)}" style="padding:5px 8px;font-size:0.72rem;" title="Acompanhar leilão">${l.is_watching ? "★" : "☆"}</button>
            ${isMine ? `
              ${bidCount === 0
                ? `<button type="button" class="witcher-btn danger-btn" data-ah-cancel="${escapeHtml(l.id)}" style="padding:6px 10px;font-size:0.74rem;">Cancelar</button>`
                : `<span style="font-size:0.72rem;color:#a89b82;padding:4px 8px;">Em disputa (${bidCount} lances)</span>`}
            ` : `
              <input type="number" class="ah-bid-input" data-ah-bid-input="${escapeHtml(l.id)}" min="${minNextBid}" value="${minNextBid}" placeholder="Lance (${currencyUnit})">
              <button type="button" class="witcher-btn primary-btn" data-ah-bid="${escapeHtml(l.id)}" style="padding:6px 12px;font-size:0.76rem;font-weight:800;">Dar lance</button>
              ${buyoutPrice > 0 ? `<button type="button" class="witcher-btn" data-ah-buyout="${escapeHtml(l.id)}" style="padding:6px 10px;font-size:0.74rem;background:${isFlorins ? "#553c9a" : "#744210"};border-color:${isFlorins ? "#b794f4" : "#f6e05e"};color:#fff;">Comprar (${buyoutPrice})</button>` : ""}
            `}
          </div>
        </div>
      `;
    };

    const selectedSellItem = sellableInv.find((it) => it.id === this._marketSellItemId) || null;
    const canSellSelectedInFlorins = selectedSellItem ? this.canSellItemForFlorins(selectedSellItem) : false;
    if (this._marketSellCurrency === "florins" && selectedSellItem && !canSellSelectedInFlorins) {
      this._marketSellCurrency = "gold";
    }
    const sellFlorinsTooltip = "Disponível apenas para Cartas de Gwent, Equipamentos +1+, Pergaminhos de Boss, Minérios e Itens Lendários";

    const sellSectionHtml = `
      <div class="ah-sell-box">
        <div class="ah-sell-field" style="grid-column:1/-1;">
          <label for="ah-sell-item">Item da Mochila:</label>
          <select id="ah-sell-item">
            <option value="">Selecione um item não equipado...</option>
            ${sellableInv.map((it) => {
              const upgTxt = Number(it.upgrade_level || 0) > 0 ? ` +${Number(it.upgrade_level)}` : "";
              const flTag = this.canSellItemForFlorins(it) ? " [Aceita Florins]" : "";
              return `<option value="${escapeHtml(it.id)}" ${this._marketSellItemId === it.id ? "selected" : ""}>${escapeHtml(it.name)}${upgTxt} (x${Number(it.quantity || 1)})${flTag}</option>`;
            }).join("")}
          </select>
        </div>
        <div class="ah-sell-field" style="grid-column:1/-1;">
          <label>Moeda do Anúncio:</label>
          <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">
            <label style="display:flex;align-items:center;gap:6px;cursor:pointer;padding:6px 10px;border-radius:6px;background:rgba(183,121,31,0.18);border:1px solid ${this._marketSellCurrency === "gold" ? "#ecc94b" : "#4a3828"};color:#fefcbf;font-size:0.8rem;">
              <input type="radio" name="ah-sell-currency" value="gold" ${this._marketSellCurrency === "gold" ? "checked" : ""}>
              <span>🪙 Coroas (Ouro)</span>
            </label>
            <label title="${!selectedSellItem || canSellSelectedInFlorins ? "Anunciar em Florins (0% taxa)" : sellFlorinsTooltip}" style="display:flex;align-items:center;gap:6px;cursor:${selectedSellItem && !canSellSelectedInFlorins ? "not-allowed" : "pointer"};opacity:${selectedSellItem && !canSellSelectedInFlorins ? "0.45" : "1"};padding:6px 10px;border-radius:6px;background:rgba(128,90,213,0.18);border:1px solid ${this._marketSellCurrency === "florins" ? "#b794f4" : "#4a3828"};color:#e9d8fd;font-size:0.8rem;">
              <input type="radio" name="ah-sell-currency" value="florins" ${this._marketSellCurrency === "florins" ? "checked" : ""} ${selectedSellItem && !canSellSelectedInFlorins ? "disabled" : ""}>
              <span>💠 Florins (Cash)</span>
            </label>
            ${selectedSellItem && !canSellSelectedInFlorins ? `<span style="font-size:0.72rem;color:#feb2b2;">⚠️ ${sellFlorinsTooltip}</span>` : ""}
          </div>
        </div>
        <div class="ah-sell-field">
          <label for="ah-sell-qty">Quantidade:</label>
          <input type="number" id="ah-sell-qty" min="1" max="999" value="1">
        </div>
        <div class="ah-sell-field">
          <label for="ah-sell-min">${this._marketSellCurrency === "florins" ? "Lance Inicial (Florins):" : "Lance Inicial (Coroas):"}</label>
          <input type="number" id="ah-sell-min" min="1" max="10000000" value="${this._marketSellCurrency === "florins" ? "10" : "100"}">
        </div>
        <div class="ah-sell-field">
          <label for="ah-sell-buyout">${this._marketSellCurrency === "florins" ? "Buyout Imediato (Florins, opc.):" : "Buyout Imediato (Coroas, opc.):"}</label>
          <input type="number" id="ah-sell-buyout" min="1" max="10000000" placeholder="Opcional">
        </div>
        <div class="ah-sell-field">
          <label for="ah-sell-dur">Duração:</label>
          <select id="ah-sell-dur">
            <option value="6">6 horas</option>
            <option value="12">12 horas</option>
            <option value="24" selected>24 horas</option>
            <option value="48">48 horas</option>
            <option value="72">72 horas</option>
          </select>
        </div>
        <div style="grid-column:1/-1;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-top:4px;">
          <span style="font-size:0.74rem;color:#a89b82;">${this._marketSellCurrency === "florins" ? "Taxa em Florins: 0% · Máximo de 5 anúncios ativos." : "Taxa de listagem: 5% · Máximo de 5 anúncios ativos simultâneos."}</span>
          <button type="button" id="ah-btn-publish" class="witcher-btn primary-btn" style="padding:8px 16px;font-size:0.8rem;">Criar Anúncio</button>
        </div>
      </div>
    `;

    winEl.innerHTML = `
      <div class="ah-shell">
        <div class="ah-header">
          <div>
            <h2>Casa de Leilões</h2>
            <div class="ah-subtitle">Equipamentos, cartas de Gwent, minérios e pergaminhos • Coroas ou Florins</div>
          </div>
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
            <span style="background:rgba(183,121,31,0.22);border:1px solid #ecc94b;color:#f6e05e;padding:4px 10px;border-radius:999px;font-size:0.76rem;font-weight:800;">🪙 ${liveGold.toLocaleString("pt-BR")} Coroas</span>
            <span style="background:rgba(128,90,213,0.25);border:1px solid #b794f4;color:#e9d8fd;padding:4px 10px;border-radius:999px;font-size:0.76rem;font-weight:800;">💠 ${liveFlorins.toLocaleString("pt-BR")} Florins</span>
            <button type="button" id="ah-btn-close" class="witcher-btn" style="padding:6px 12px;font-size:0.78rem;">Fechar</button>
          </div>
        </div>

        <div class="ah-tabs">
          ${tabs.map((t) => `<button type="button" class="ah-tab-btn ${this._marketTab === t.id ? "active" : ""}" data-ah-tab="${t.id}">${t.label}</button>`).join("")}
        </div>

        ${this._marketTab === "explore" ? `
          <div class="ah-search-bar">
            <input type="text" id="ah-search-input" value="${escapeHtml(this._marketSearch)}" placeholder="Buscar item">
            <select id="ah-cat-select">
              <option value="all" ${this._marketCategory === "all" ? "selected" : ""}>Todos os itens</option>
              <option value="weapons" ${this._marketCategory === "weapons" ? "selected" : ""}>Armas</option>
              <option value="armors" ${this._marketCategory === "armors" ? "selected" : ""}>Armaduras</option>
              <option value="boots" ${this._marketCategory === "boots" ? "selected" : ""}>Botas</option>
              <option value="amulets" ${this._marketCategory === "amulets" ? "selected" : ""}>Amuletos</option>
              <option value="consumables" ${this._marketCategory === "consumables" ? "selected" : ""}>Consumíveis</option>
              <option value="materials" ${this._marketCategory === "materials" ? "selected" : ""}>Materiais</option>
              <option value="gwent" ${this._marketCategory === "gwent" ? "selected" : ""}>Cartas de Gwent</option>
            </select>
            <select id="ah-currency-filter">
              <option value="all" ${this._marketCurrencyFilter === "all" ? "selected" : ""}>Todas Moedas</option>
              <option value="gold" ${this._marketCurrencyFilter === "gold" ? "selected" : ""}>🪙 Somente Coroas</option>
              <option value="florins" ${this._marketCurrencyFilter === "florins" ? "selected" : ""}>💠 Somente Florins</option>
            </select>
            <button type="button" id="ah-btn-search" class="witcher-btn primary-btn" style="padding:6px 14px;font-size:0.78rem;">Buscar</button>
          </div>
        ` : ""}

        ${this._marketTab === "sell" ? sellSectionHtml : `
          <div class="ah-list">
            ${pageRows.length === 0
              ? `<div style="text-align:center;padding:34px 12px;color:#8c827a;font-size:0.82rem;">Nenhum anúncio encontrado nesta aba.</div>`
              : pageRows.map(renderCard).join("")}
          </div>
        `}

        <div class="ah-footer">
          <div style="display:flex;align-items:center;gap:6px;">
            <button type="button" id="ah-page-prev" class="witcher-btn" ${this._marketPage <= 1 ? "disabled" : ""} style="padding:4px 10px;font-size:0.74rem;">Voltar</button>
            <span style="color:#f0e6d2;font-weight:700;padding:0 6px;">${this._marketPage} / ${totalPages}</span>
            <button type="button" id="ah-page-next" class="witcher-btn" ${this._marketPage >= totalPages ? "disabled" : ""} style="padding:4px 10px;font-size:0.74rem;">Mais anúncios</button>
          </div>
          <div style="color:#a89b82;">Até 5 anúncios ao mesmo tempo</div>
          <div style="font-weight:800;color:#f6e05e;"><span class="tw-coin-dot"></span> ${liveGold.toLocaleString("pt-BR")} Coroas</div>
        </div>
      </div>
    `;

    winEl.querySelector("#ah-btn-close")?.addEventListener("click", () => this.closeModal("modal-market"));

    winEl.querySelectorAll("[data-ah-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this._marketTab = btn.dataset.ahTab;
        this._marketPage = 1;
        if (this._marketTab === "sell") this.socket?.emit("get_inventory");
        else this.socket?.emit("market_browse");
        this.renderMarketBrowse(this._marketListings);
      });
    });

    const applySearch = () => {
      this._marketSearch = winEl.querySelector("#ah-search-input")?.value || "";
      this._marketCategory = winEl.querySelector("#ah-cat-select")?.value || "all";
      this._marketCurrencyFilter = winEl.querySelector("#ah-currency-filter")?.value || "all";
      this._marketPage = 1;
      this.renderMarketBrowse(this._marketListings);
    };
    winEl.querySelector("#ah-btn-search")?.addEventListener("click", applySearch);
    winEl.querySelector("#ah-search-input")?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") applySearch();
    });
    winEl.querySelector("#ah-cat-select")?.addEventListener("change", applySearch);
    winEl.querySelector("#ah-currency-filter")?.addEventListener("change", applySearch);

    winEl.querySelector("#ah-sell-item")?.addEventListener("change", (e) => {
      this._marketSellItemId = e.target.value || "";
      this.renderMarketBrowse(this._marketListings);
    });
    winEl.querySelectorAll('input[name="ah-sell-currency"]').forEach((rEl) => {
      rEl.addEventListener("change", (e) => {
        this._marketSellCurrency = e.target.value === "florins" ? "florins" : "gold";
        this.renderMarketBrowse(this._marketListings);
      });
    });

    winEl.querySelector("#ah-page-prev")?.addEventListener("click", () => {
      if (this._marketPage > 1) {
        this._marketPage--;
        this.renderMarketBrowse(this._marketListings);
      }
    });
    winEl.querySelector("#ah-page-next")?.addEventListener("click", () => {
      if (this._marketPage < totalPages) {
        this._marketPage++;
        this.renderMarketBrowse(this._marketListings);
      }
    });

    winEl.querySelector("#ah-btn-publish")?.addEventListener("click", () => {
      const invId = winEl.querySelector("#ah-sell-item")?.value;
      const currency = this._marketSellCurrency === "florins" ? "florins" : "gold";
      const qty = parseInt(winEl.querySelector("#ah-sell-qty")?.value || "1", 10);
      const minPrice = parseInt(winEl.querySelector("#ah-sell-min")?.value || "1", 10);
      const buyoutRaw = winEl.querySelector("#ah-sell-buyout")?.value;
      const buyoutPrice = buyoutRaw ? parseInt(buyoutRaw, 10) : null;
      const durationHours = parseInt(winEl.querySelector("#ah-sell-dur")?.value || "24", 10);
      if (!invId) return this.showGameToast("Selecione um item da mochila para anunciar.", "warning");
      this.socket?.emit("market_list_item", { inventoryId: invId, currency, qty, minPrice, buyoutPrice, durationHours });
      this._marketTab = "my_listings";
    });

    winEl.querySelectorAll("[data-ah-buyout]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.socket?.emit("market_buyout", { listingId: btn.dataset.ahBuyout });
      });
    });

    winEl.querySelectorAll("[data-ah-watch]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.socket?.emit("market_watch", { listingId: btn.dataset.ahWatch });
      });
    });

    winEl.querySelectorAll("[data-ah-cancel]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.socket?.emit("market_cancel", { listingId: btn.dataset.ahCancel });
      });
    });

    winEl.querySelectorAll("[data-ah-bid]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const lid = btn.dataset.ahBid;
        const input = winEl.querySelector(`[data-ah-bid-input="${CSS.escape(lid)}"]`);
        const bidAmount = parseInt(input?.value || "0", 10);
        if (!bidAmount || bidAmount <= 0) return this.showGameToast("Informe um lance válido em Coroas.", "warning");
        this.socket?.emit("market_bid", { listingId: lid, bidAmount });
      });
    });

    winEl.querySelectorAll("[data-ah-info]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const l = this._marketListings.find((x) => x.id === btn.dataset.ahInfo);
        if (!l) return;
        let sb = {};
        try { sb = typeof l.stat_bonus === "string" ? JSON.parse(l.stat_bonus || "{}") : (l.stat_bonus || {}); } catch {}
        const statsTxt = Object.entries(sb).filter(([, v]) => Number(v) !== 0).map(([k, v]) => `${k}: ${v > 0 ? "+" : ""}${v}`).join(" · ");
        await window.customAlert?.(
          `${l.name} (x${l.qty || 1})\nRaridade: ${String(l.rarity || "common").toUpperCase()}\n\n${l.description || "Sem descrição."}${statsTxt ? `\n\nAtributos: ${statsTxt}` : ""}`,
          "Detalhes do Item"
        );
      });
    });
  }

  populateMarketSellDropdown() {
    const modal = document.getElementById("modal-market");
    if (modal && !modal.classList.contains("hidden") && this._marketTab === "sell") {
      this.renderMarketBrowse(this._marketListings || []);
    }
  }

  canTriggerInteraction(key, cooldownMs = 550) {
    if (!key) return true;
    const k = String(key);
    const lock = (typeof window !== "undefined" && window.__uiLock) ? window.__uiLock : null;
    const map = lock ? lock.cooldowns : this._interactionLocks;
    if (lock?.inFlight?.has(k)) return false;

    const modalEl = document.getElementById(k) || document.querySelector(`[data-modal-type="${CSS.escape ? CSS.escape(k) : k}"]`);
    if (modalEl && !modalEl.classList.contains("hidden") && modalEl.style.display !== "none") {
      return false;
    }

    const now = Date.now();
    const lastAt = Number(map.get(k) || 0);
    if (now - lastAt < cooldownMs) return false;
    map.set(k, now);
    return true;
  }

  setInteractionInFlight(key, active) {
    if (!key || typeof window === "undefined" || !window.__uiLock) return;
    if (active) window.__uiLock.inFlight.add(String(key));
    else window.__uiLock.inFlight.delete(String(key));
  }

  deduplicateModalElement(modalId, modalType = null) {
    if (modalId) {
      const allById = document.querySelectorAll(`[id="${modalId}"]`);
      if (allById.length > 1) {
        allById.forEach((node, idx) => {
          if (idx > 0) node.remove();
        });
      }
    }
    if (modalType) {
      const allByType = document.querySelectorAll(`[data-modal-type="${modalType}"]`);
      if (allByType.length > 1) {
        allByType.forEach((node, idx) => {
          if (idx > 0) node.remove();
        });
      }
    }
  }

  initDrakkarLobby() {
    if (this._drakkarLobbyBound) return;
    this._drakkarLobbyBound = true;
    this._drakkarRooms = [];
    this._drakkarCurrentRoom = null;

    document.getElementById("btn-drakkar-exit-arena")?.addEventListener("click", () => {
      this.socket?.emit("drakkar_exit_to_pomar");
    });

    document.getElementById("btn-close-drakkar-lobby")?.addEventListener("click", () => {
      document.getElementById("modal-drakkar-lobby")?.classList.add("hidden");
    });
    document.getElementById("btn-drakkar-create-room")?.addEventListener("click", () => {
      this.socket?.emit("drakkar_lobby_create", { withParty: false });
    });
    document.getElementById("btn-drakkar-create-party")?.addEventListener("click", () => {
      this.socket?.emit("drakkar_lobby_create", { withParty: true });
    });
    document.getElementById("btn-drakkar-refresh-rooms")?.addEventListener("click", () => {
      this.socket?.emit("drakkar_lobby_list");
    });
    document.getElementById("btn-drakkar-toggle-ready")?.addEventListener("click", () => {
      this.socket?.emit("drakkar_lobby_toggle_ready");
    });
    document.getElementById("btn-drakkar-switch-team")?.addEventListener("click", () => {
      this.socket?.emit("drakkar_lobby_switch_team");
    });
    document.getElementById("btn-drakkar-leave-room")?.addEventListener("click", () => {
      this.socket?.emit("drakkar_lobby_leave");
    });
    document.getElementById("btn-drakkar-admin-test-list")?.addEventListener("click", () => {
      this.socket?.emit("drakkar_lobby_admin_test");
    });
    document.getElementById("btn-drakkar-admin-test-room")?.addEventListener("click", () => {
      this.socket?.emit("drakkar_lobby_admin_test");
    });

    const sendRoomChat = () => {
      const inp = document.getElementById("drakkar-chat-input");
      const txt = String(inp?.value || "").trim();
      if (!txt) return;
      this.socket?.emit("drakkar_lobby_chat", { text: txt });
      if (inp) inp.value = "";
    };
    document.getElementById("btn-drakkar-chat-send")?.addEventListener("click", sendRoomChat);
    document.getElementById("drakkar-chat-input")?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); sendRoomChat(); }
    });

    this.socket.off("drakkar_rooms_list");
    this.socket.on("drakkar_rooms_list", ({ rooms = [] } = {}) => {
      this._drakkarRooms = Array.isArray(rooms) ? rooms : [];
      this.renderDrakkarLobbyUI();
    });

    this.socket.off("drakkar_lobby_state");
    this.socket.on("drakkar_lobby_state", ({ rooms = [], room = null } = {}) => {
      this._drakkarRooms = Array.isArray(rooms) ? rooms : [];
      this._drakkarCurrentRoom = room || null;
      this.renderDrakkarLobbyUI();
    });

    this.socket.off("drakkar_lobby_update");
    this.socket.on("drakkar_lobby_update", ({ room = null } = {}) => {
      this._drakkarCurrentRoom = room || null;
      this.renderDrakkarLobbyUI();
    });

    this.socket.off("drakkar_lobby_left");
    this.socket.on("drakkar_lobby_left", () => {
      this._drakkarCurrentRoom = null;
      this.renderDrakkarLobbyUI();
    });

    this.socket.off("drakkar_lobby_action_result");
    this.socket.on("drakkar_lobby_action_result", (res = {}) => {
      if (res.room) {
        this._drakkarCurrentRoom = res.room;
        this.renderDrakkarLobbyUI();
      } else if (!res.ok && res.error) {
        this.showGameToast(res.error, "warning");
      }
    });

    this.socket.off("drakkar_match_started");
    this.socket.on("drakkar_match_started", () => {
      this._drakkarCurrentRoom = null;
      document.getElementById("modal-drakkar-lobby")?.classList.add("hidden");
    });
  }

  openDrakkarLobbyModal() {
    this.openModal("modal-drakkar-lobby");
    this.socket?.emit("drakkar_lobby_list");
    this.renderDrakkarLobbyUI();
  }

  renderDrakkarLobbyUI() {
    const roomsView = document.getElementById("drakkar-rooms-view");
    const roomView = document.getElementById("drakkar-room-view");
    if (!roomsView || !roomView) return;

    const isAdmin = Boolean(this.localPlayerState?.isAdmin);
    document.getElementById("btn-drakkar-admin-test-list")?.classList.toggle("hidden", !isAdmin);
    document.getElementById("btn-drakkar-admin-test-room")?.classList.toggle("hidden", !isAdmin);

    const room = this._drakkarCurrentRoom;
    if (!room) {
      roomsView.classList.remove("hidden");
      roomView.classList.add("hidden");
      const listEl = document.getElementById("drakkar-rooms-list");
      if (!listEl) return;
      const rooms = Array.isArray(this._drakkarRooms) ? this._drakkarRooms : [];
      if (rooms.length === 0) {
        listEl.innerHTML = `<div class="drakkar-empty-msg">Nenhuma sala aberta no momento. Crie uma nova sala 3v3 ou inscreva seu grupo!</div>`;
        return;
      }
      listEl.innerHTML = rooms.map((r) => `
        <div class="drakkar-room-card">
          <div>
            <strong style="color:#e6cf99;font-family:'Cinzel',serif;font-size:0.86rem;">${escapeHtml(r.name)}</strong>
            <div style="font-size:0.74rem;color:#a99b84;">${r.totalPlayers}/6 Guerreiros (Lobo ${r.countA}/3 • Corvo ${r.countB}/3) • ${r.status === "countdown" ? `Iniciando em ${r.countdownSec}s` : "Aguardando"}</div>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="btn-secondary drakkar-join-btn" data-room="${escapeHtml(r.id)}" data-party="0" data-team="A">Entrar Lobo</button>
            <button type="button" class="btn-secondary drakkar-join-btn" data-room="${escapeHtml(r.id)}" data-party="0" data-team="B">Entrar Corvo</button>
            <button type="button" class="btn-primary drakkar-join-btn" data-room="${escapeHtml(r.id)}" data-party="1">Inscrever Grupo</button>
          </div>
        </div>
      `).join("");
      listEl.querySelectorAll(".drakkar-join-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          this.socket?.emit("drakkar_lobby_join", {
            roomId: btn.dataset.room,
            withParty: btn.dataset.party === "1",
            preferredTeam: btn.dataset.team || null
          });
        });
      });
      return;
    }

    roomsView.classList.add("hidden");
    roomView.classList.remove("hidden");

    const myId = this.localPlayerState?.id;
    const renderSlots = (arr, containerId) => {
      const box = document.getElementById(containerId);
      if (!box) return;
      let html = "";
      for (let i = 0; i < 3; i++) {
        const m = arr[i];
        if (!m) {
          html += `<div class="drakkar-slot-card is-empty">Vaga Aberta (Aguardando Guerreiro)</div>`;
        } else {
          const sk = encodeURIComponent(m.sprite || m.heroId || "geralt");
          html += `
            <div class="drakkar-slot-card ${m.ready ? "is-ready" : ""}">
              <img class="drakkar-slot-avatar" src="/assets/portraits/${sk}_bust.png" data-fallback="/sprites_padronizados/${sk}.png" alt="${escapeHtml(m.name)}">
              <div style="flex:1;min-width:0;">
                <div style="font-size:0.78rem;font-weight:700;color:#efe2c8;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(m.name)}</div>
                <div style="font-size:0.68rem;color:#a99b84;">Nv. ${Number(m.level || 1)}</div>
              </div>
              <span class="drakkar-ready-pill ${m.ready ? "ok" : "wait"}">${m.ready ? "PRONTO" : "Aguardando"}</span>
            </div>
          `;
        }
      }
      box.innerHTML = html;
    };

    renderSlots(room.teamA || [], "drakkar-team-a-slots");
    renderSlots(room.teamB || [], "drakkar-team-b-slots");

    const countA = (room.teamA || []).length;
    const countB = (room.teamB || []).length;
    const readyCount = [...(room.teamA || []), ...(room.teamB || [])].filter((m) => m.ready).length;
    const missing = Math.max(0, 6 - (countA + countB));

    const aCntEl = document.getElementById("drakkar-team-a-count");
    const bCntEl = document.getElementById("drakkar-team-b-count");
    if (aCntEl) aCntEl.textContent = `${countA}/3`;
    if (bCntEl) bCntEl.textContent = `${countB}/3`;

    const titleEl = document.getElementById("drakkar-room-title");
    if (titleEl) titleEl.textContent = room.name || "Sala 3v3";

    const statusEl = document.getElementById("drakkar-room-status");
    const cdEl = document.getElementById("drakkar-countdown-box");
    if (room.status === "countdown") {
      if (statusEl) statusEl.textContent = "6/6 Prontos! Teleportando para o Drakkar...";
      if (cdEl) {
        cdEl.textContent = `${room.countdownSec}s`;
        cdEl.classList.remove("hidden");
      }
    } else {
      if (cdEl) cdEl.classList.add("hidden");
      if (statusEl) {
        statusEl.textContent = missing > 0
          ? `Aguardando completar 3 jogadores em cada equipe — Faltam ${missing}`
          : `Equipes completas (6/6) — ${readyCount}/6 Prontos`;
      }
    }

    const mySlot = [...(room.teamA || []), ...(room.teamB || [])].find((m) => m.playerId === myId);
    const readyBtn = document.getElementById("btn-drakkar-toggle-ready");
    if (readyBtn) {
      readyBtn.textContent = mySlot?.ready ? "CANCELAR PRONTO" : "PRONTO";
    }

    const chatLog = document.getElementById("drakkar-chat-log");
    if (chatLog) {
      chatLog.innerHTML = (room.chat || []).map((c) => `<div><strong style="color:#c8a258;">${escapeHtml(c.sender)}:</strong> ${escapeHtml(c.text)}</div>`).join("");
      chatLog.scrollTop = chatLog.scrollHeight;
    }
  }

  openModal(modalId) {
    this.deduplicateModalElement(modalId);
    const el = document.getElementById(modalId);
    if (!el) return;
    if (!el.classList.contains("hidden")) {
      return;
    }
    document.querySelectorAll(".witcher-modal").forEach((m) => {
      if (m.id !== modalId) m.classList.add("hidden");
    });
    el.classList.remove("hidden");
    this._openModals.add(modalId);
  }

  toggleModal(modalId) {
    const el = document.getElementById(modalId);
    if (!el) return;

    const isHidden = el.classList.contains("hidden");
    document.querySelectorAll(".witcher-modal").forEach((m) => m.classList.add("hidden"));
    if (isHidden) {
      el.classList.remove("hidden");
      if (modalId === "modal-inventory") {
        this.renderInventory(this.inventory || []);
      }
      if (modalId === "modal-character") {
        this.updateCharacterSheet(this.localPlayerState);
        this.socket?.emit("get_hero_skins", { heroId: this.localPlayerState?.heroId });
      }
      if (modalId === "modal-market") {
        el.querySelector("#ah-btn-close")?.addEventListener("click", () => this.closeModal("modal-market"));
        this.renderMarketBrowse(this._marketListings || []);
        this.socket.emit("market_browse");
        this.socket.emit("get_inventory");
      }
      if (modalId === "modal-map" && typeof this.loadAndRenderWorldMapFastTravel === "function") {
        this.loadAndRenderWorldMapFastTravel();
      }
      if (modalId === "modal-grimoire" && typeof this.loadBestiary === "function") {
        this._bestiaryDetailId = null;
        this.loadBestiary();
      }
      if (modalId === "modal-quests" && typeof this.renderQuestsList === "function") {
        this.renderQuestsList();
      }
    }
    this.updateTopNavActiveState();
  }

  closeModal(modalId) {
    document.getElementById(modalId)?.classList.add("hidden");
    this.updateTopNavActiveState();
  }

  updateTopNavActiveState() {
    const modalMap = {
      "modal-character": "btn-menu-char",
      "modal-inventory": "btn-menu-inv",
      "modal-skills": "btn-menu-skills",
      "modal-quests": "btn-menu-quests",
      "modal-map": "btn-menu-map",
      "modal-market": "btn-menu-market",
      "modal-changelog": "btn-menu-changelog",
      "modal-config": "btn-menu-config"
    };
    document.querySelectorAll(".top-nav-btn").forEach(b => b.classList.remove("active"));
    for (const [mId, btnId] of Object.entries(modalMap)) {
      const modal = document.getElementById(mId);
      if (modal && !modal.classList.contains("hidden")) {
        document.getElementById(btnId)?.classList.add("active");
        break;
      }
    }
  }

  async openItemInteractionModal(item, slot) {
    const isEquippable = item.type === "weapon" || item.type === "armor";

    const choice = await window.customConfirm(
      `Item: ${item.name} (${item.type.toUpperCase()})\n` +
      `Qtd: ${item.quantity || 1}\n` +
      `Descrição: ${item.description || "Item medieval."}\n\n` +
      `Deseja ${isEquippable ? "equipar este item no personagem" : "usar este consumível agora"}?`,
      "Mochila de The Witcher"
    );

    if (choice) {
      this.socket.emit("use_item", { inventoryId: item.id, slotIndex: slot });
    }
  }

  openRunaOfieriModal(data) {
    if (!data || !data.inventoryId) return;
    const prev = document.getElementById("modal-runa-ofieri");
    if (prev) prev.remove();

    const nat = data.naturalStats || {};
    const cur = data.currentOffsets || {};
    const ATTRS = [
      { key: "hp", label: "HP", step: 8 },
      { key: "energy", label: "Energia", step: 4 },
      { key: "attack", label: "ATK Físico", step: 1 },
      { key: "magicAtk", label: "MATK (Sinais)", step: 1 },
      { key: "defense", label: "DEF Física", step: 1 },
      { key: "magicDef", label: "MDEF", step: 1 }
    ];

    const state = {};
    for (const a of ATTRS) {
      const cap = Math.floor(Math.max(0, Number(nat[a.key] || 0)) * 0.20);
      const aligned = Math.trunc(Number(cur[a.key] || 0) / a.step) * a.step;
      state[a.key] = Math.max(-cap, Math.min(cap, aligned));
    }

    const modal = document.createElement("div");
    modal.id = "modal-runa-ofieri";
    modal.style.cssText = "position:fixed;inset:0;z-index:9999;background:rgba(6,8,12,0.82);display:flex;align-items:center;justify-content:center;padding:16px;";
    modal.innerHTML = `
      <div style="width:100%;max-width:480px;background:#14171d;border:2px solid #d4af37;border-radius:10px;padding:18px;color:#edf2f7;font-family:inherit;box-shadow:0 12px 36px rgba(0,0,0,0.75);">
        <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid rgba(212,175,55,0.35);padding-bottom:10px;margin-bottom:12px;">
          <div>
            <div style="font-size:16px;font-weight:800;color:#ffd166;">🔮 Redistribuição Ofieri</div>
            <div style="font-size:12px;color:#a0aec0;">${data.heroName || "Herói"} (Lv. ${data.level || 1}) • Limite ±20% natural • Soma Zero</div>
          </div>
          <button id="btn-close-runa-ofieri" style="background:none;border:none;color:#cbd5e0;font-size:20px;cursor:pointer;">✕</button>
        </div>
        <div id="ofieri-budget-bar" style="padding:8px 10px;border-radius:6px;margin-bottom:12px;font-size:13px;font-weight:700;text-align:center;"></div>
        <div id="ofieri-rows-wrap" style="display:flex;flex-direction:column;gap:8px;margin-bottom:14px;"></div>
        <div style="font-size:11px;color:#94a3b8;margin-bottom:12px;">Conversão: 1 ATK = 1 MATK = 1 DEF = 1 MDEF = 8 HP = 4 Energia. Uso substitui ajuste anterior.</div>
        <div style="display:flex;gap:8px;justify-content:flex-end;">
          <button id="btn-reset-runa-ofieri" style="padding:8px 12px;border-radius:6px;border:1px solid #4a5568;background:#2d3748;color:#e2e8f0;cursor:pointer;font-weight:600;">Restaurar Padrão</button>
          <button id="btn-confirm-runa-ofieri" style="padding:8px 14px;border-radius:6px;border:1px solid #d4af37;background:#975a16;color:#fff;cursor:pointer;font-weight:700;">Confirmar Redistribuição</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    const rowsWrap = modal.querySelector("#ofieri-rows-wrap");
    const budgetBar = modal.querySelector("#ofieri-budget-bar");
    const btnConfirm = modal.querySelector("#btn-confirm-runa-ofieri");

    const renderRows = () => {
      let budget = 0;
      for (const a of ATTRS) budget += state[a.key] / a.step;

      const isZero = budget === 0;
      budgetBar.style.background = isZero ? "rgba(56,161,105,0.2)" : "rgba(229,62,62,0.2)";
      budgetBar.style.border = `1px solid ${isZero ? "#48bb78" : "#f56565"}`;
      budgetBar.style.color = isZero ? "#9ae6b4" : "#feb2b2";
      budgetBar.textContent = isZero
        ? "Saldo: 0 pts (Pronto para confirmar)"
        : `Saldo: ${budget > 0 ? `+${budget}` : budget} pts (Ajuste até ficar em 0)`;

      btnConfirm.disabled = !isZero;
      btnConfirm.style.opacity = isZero ? "1" : "0.5";

      rowsWrap.innerHTML = "";
      for (const a of ATTRS) {
        const baseVal = Number(nat[a.key] || 0);
        const cap = Math.floor(baseVal * 0.20);
        const off = state[a.key];
        const finalVal = baseVal + off;
        const row = document.createElement("div");
        row.style.cssText = "display:flex;align-items:center;justify-content:space-between;background:rgba(255,255,255,0.04);padding:7px 10px;border-radius:6px;";
        row.innerHTML = `
          <div>
            <div style="font-size:13px;font-weight:700;">${a.label} <span style="font-size:11px;color:#94a3b8;">(±${a.step}/clique, máx ±${cap})</span></div>
            <div style="font-size:11px;color:#cbd5e0;">Base: ${baseVal} → Final: <b style="color:${off > 0 ? "#68d391" : (off < 0 ? "#fc8181" : "#fff")}">${finalVal}</b> (${off >= 0 ? `+${off}` : off})</div>
          </div>
          <div style="display:flex;gap:6px;">
            <button data-act="sub" style="width:28px;height:28px;border-radius:5px;border:1px solid #4a5568;background:#1a202c;color:#fc8181;font-weight:800;cursor:pointer;">-</button>
            <button data-act="add" style="width:28px;height:28px;border-radius:5px;border:1px solid #4a5568;background:#1a202c;color:#68d391;font-weight:800;cursor:pointer;">+</button>
          </div>
        `;
        row.querySelector('[data-act="sub"]').onclick = () => {
          if (state[a.key] - a.step >= -cap) {
            state[a.key] -= a.step;
            renderRows();
          }
        };
        row.querySelector('[data-act="add"]').onclick = () => {
          if (state[a.key] + a.step <= cap) {
            state[a.key] += a.step;
            renderRows();
          }
        };
        rowsWrap.appendChild(row);
      }
    };

    renderRows();
    modal.querySelector("#btn-close-runa-ofieri").onclick = () => modal.remove();
    modal.querySelector("#btn-reset-runa-ofieri").onclick = () => {
      for (const a of ATTRS) state[a.key] = 0;
      renderRows();
    };
    btnConfirm.onclick = () => {
      this.socket.emit("confirm_runa_ofieri", { inventoryId: data.inventoryId, offsets: state });
    };
  }

  renderInventory(items) {
    this.inventory = items;
    const grid = document.getElementById("backpack-grid");
    const btnEquip = document.getElementById("btn-equip-selected-item");
    const btnSendParty = document.getElementById("btn-send-party-item");
    const btnDrop = document.getElementById("btn-drop-selected-item");
    const popoverSend = document.getElementById("popover-send-party-item");
    const selectTarget = document.getElementById("select-party-member-target");
    const btnConfirmSend = document.getElementById("btn-confirm-send-party");
    const btnCloseSend = document.getElementById("btn-close-send-party");

    if (!grid) return;
    grid.innerHTML = "";

    if (btnSendParty) {
      btnSendParty.classList.add("hidden");
      btnSendParty.disabled = true;
    }
    if (popoverSend) popoverSend.classList.add("hidden");

    // Configuração das Abas de Filtro do Alforje The Witcher 3
    this.invCurrentFilter = this.invCurrentFilter || "all";
    const filterTabs = document.querySelectorAll(".inv-filter-btn");
    filterTabs.forEach(tab => {
      tab.classList.toggle("active", tab.dataset.filter === this.invCurrentFilter);
      tab.onclick = () => {
        this.invCurrentFilter = tab.dataset.filter || "all";
        this.renderInventory(this.inventory);
      };
    });

    const maxSlots = Number(this.localPlayerState?.maxInventorySlots || 60);
    const count = Array.isArray(items) ? items.filter((i) => !Number(i.equipped)).length : 0;
    document.querySelectorAll(".val-slots").forEach(el => {
      el.innerText = `${count}/${maxSlots}`;
    });
    const moedaAntigaTotal = Array.isArray(items)
      ? items.filter((i) => i.item_id === "moeda_antiga").reduce((acc, i) => acc + Number(i.quantity || 0), 0)
      : 0;
    const slotsEl = document.querySelector(".val-slots");
    if (slotsEl && slotsEl.parentElement) {
      let badge = document.getElementById("inv-moeda-antiga-badge");
      if (!badge) {
        badge = document.createElement("span");
        badge.id = "inv-moeda-antiga-badge";
        badge.style.cssText = "margin-left:10px;padding:2px 8px;border-radius:4px;background:rgba(212,175,55,0.16);border:1px solid rgba(212,175,55,0.45);color:#ffd166;font-size:11px;font-weight:700;";
        slotsEl.parentElement.appendChild(badge);
      }
      badge.textContent = `🪙 Moedas Antigas: ${moedaAntigaTotal.toLocaleString()}`;
    }
    this.updateConsumableQuantities();

    this.selectedInventoryItem = null;
    if (btnEquip) { btnEquip.disabled = true; btnEquip.textContent = "Equipar / Usar"; }
    if (btnDrop) { btnDrop.disabled = true; }

    const typeToDefaultIcon = {
      potion: "/assets/icons/it_potion_red.png",
      oil: "/assets/icons/it_oil.png",
      weapon: "/assets/icons/it_silver_sword.png",
      armor: "/assets/icons/it_armor.png",
      material: "/assets/icons/it_pelt.png",
      currency: "/assets/icons/it_gold.png"
    };

    // 1. Mapeamento e Renderização dos 9 Slots de Equipamentos Universais de RPG
    const isEquipSlot = (slot, type) => {
      const s = String(slot || "").toLowerCase();
      const t = String(type || "").toLowerCase();
      if (s && !["none", "consumable", "material", "currency", "quest"].includes(s)) return true;
      return ["weapon", "armor", "boots", "gloves", "accessory"].includes(t);
    };
    const isAccSlot = (slot) => ["acessorio", "acessorio_1", "acessorio_2", "acessorio_3", "accessory", "amulet", "ring"].includes(String(slot || "").toLowerCase());
    const usedGearIds = new Set();
    const pickGearItem = (predicate) => {
      const found = items.find((i) => Number(i.equipped) === 1 && !usedGearIds.has(i.id) && predicate(i));
      if (found) usedGearIds.add(found.id);
      return found || null;
    };

    const slotDefinitions = [
      { id: "slot-armor", slotKey: "vestimenta", match: (i) => ["vestimenta", "armor"].includes(String(i.equip_slot || "").toLowerCase()), defaultIcon: "/assets/icons/slot_vestimenta.png", label: "Vestimenta" },
      { id: "slot-gloves", slotKey: "luvas", match: (i) => ["luvas", "gloves"].includes(String(i.equip_slot || "").toLowerCase()), defaultIcon: "/assets/icons/slot_luvas.png", label: "Luvas" },
      { id: "slot-boots", slotKey: "botas", match: (i) => ["botas", "boots"].includes(String(i.equip_slot || "").toLowerCase()), defaultIcon: "/assets/icons/slot_botas.png", label: "Botas" },
      { id: "slot-steel-sword", slotKey: "arma_primaria", match: (i) => ["arma_primaria", "mainhand", "steel_sword", "weapon"].includes(String(i.equip_slot || "").toLowerCase()), defaultIcon: "/assets/icons/slot_arma_primaria.png", label: "Arma Principal" },
      { id: "slot-silver-sword", slotKey: "arma_secundaria", match: (i) => ["arma_secundaria", "offhand", "silver_sword"].includes(String(i.equip_slot || "").toLowerCase()), defaultIcon: "/assets/icons/slot_arma_secundaria.png", label: "Arma Secundária" },
      { id: "slot-crossbow", slotKey: "arma_alcance", match: (i) => ["arma_alcance", "ranged", "crossbow"].includes(String(i.equip_slot || "").toLowerCase()), defaultIcon: "/assets/icons/slot_arma_alcance.png", label: "Longo Alcance" },
      { id: "slot-medallion", slotKey: "acessorio_2", match: (i) => ["acessorio_2", "medallion", "helm"].includes(String(i.equip_slot || "").toLowerCase()), defaultIcon: "/assets/icons/slot_acessorio_2.png", label: "Medalhão / Elmo" },
      { id: "slot-trophy", slotKey: "acessorio_3", match: (i) => ["acessorio_3", "trophy"].includes(String(i.equip_slot || "").toLowerCase()), defaultIcon: "/assets/icons/slot_acessorio_3.png", label: "Troféu" },
      { id: "slot-accessory-1", slotKey: "acessorio_1", match: (i) => isAccSlot(i.equip_slot), defaultIcon: "/assets/icons/slot_acessorio_1.png", label: "Acessório I" }
    ];

    const isProtectedDrop = (it) => !it || String(it.type || "").toLowerCase() === "quest" || Boolean(it.is_quest) || Number(it.tradeable) === 0;

    slotDefinitions.forEach(slotDef => {
      const slotEl = document.getElementById(slotDef.id);
      if (!slotEl) return;
      const equippedItem = pickGearItem(slotDef.match);

      if (equippedItem) {
        slotEl.classList.add("active");
        const iconVal = equippedItem.icon_url || equippedItem.icon || typeToDefaultIcon[equippedItem.type] || slotDef.defaultIcon;
        this.applyItemIconToSlot(slotEl, iconVal, slotDef.defaultIcon, 34, ".gear-slot-img");
        slotEl.title = `${equippedItem.name} (Equipado)\nClique para inspecionar • Duplo clique para desequipar`;
        slotEl.onclick = () => {
          document.querySelectorAll(".gear-slot, .inv-slot").forEach(s => s.classList.remove("selected"));
          slotEl.classList.add("selected");
          this.selectedInventoryItem = equippedItem;
          this.renderItemDetailsAndComparison(equippedItem, null);
          if (btnEquip) { btnEquip.disabled = false; btnEquip.textContent = "Desequipar"; }
          if (btnDrop) { btnDrop.disabled = isProtectedDrop(equippedItem); }
        };
        slotEl.ondblclick = () => {
          this.socket.emit("unequip_item", { inventoryId: equippedItem.id });
        };
      } else {
        slotEl.classList.remove("active");
        this.applyItemIconToSlot(slotEl, slotDef.defaultIcon, slotDef.defaultIcon, 34, ".gear-slot-img");
        slotEl.title = `Slot Vazio: ${slotDef.label}`;
        slotEl.onclick = null;
        slotEl.ondblclick = null;
      }
    });

    // Atualização do Palco Paperdoll Central (Nome, Nível e Resumo Rápido de Ataque/Defesa)
    const p = this.localPlayerState || this.player || {};
    const heroNameEl = document.getElementById("paperdoll-hero-name");
    const heroLevelEl = document.getElementById("paperdoll-hero-level");
    const heroAtkEl = document.getElementById("paperdoll-val-atk");
    const heroDefEl = document.getElementById("paperdoll-val-def");

    if (heroNameEl) {
      heroNameEl.textContent = p.heroName || p.name || "Geralt de Rívia";
    }
    if (heroLevelEl) {
      const clsName = p.archetype || p.title || (p.sprite === "geralt" ? "Bruxo" : "Combatente");
      heroLevelEl.textContent = `${clsName} • Nv. ${p.level || 1}`;
    }
    if (heroAtkEl) {
      heroAtkEl.textContent = p.attack || p.physAtk || 48;
    }
    if (heroDefEl) {
      heroDefEl.textContent = p.defense || p.physDef || 28;
    }
    this.renderPaperdollHeroSprite(p);

    // 2. Renderização dos 20 Slots da Mochila com Filtro
    const isMatchFilter = (item) => {
      if (!this.invCurrentFilter || this.invCurrentFilter === "all") return true;
      const type = (item.type || "").toLowerCase();
      const slot = (item.equip_slot || "").toLowerCase();
      if (this.invCurrentFilter === "weapon") return type === "weapon" || slot.includes("arma");
      if (this.invCurrentFilter === "armor") return ["armor", "vestimenta", "luvas", "botas"].includes(type) || ["vestimenta", "luvas", "botas"].includes(slot);
      if (this.invCurrentFilter === "alchemy") return ["potion", "oil", "material"].includes(type);
      if (this.invCurrentFilter === "quest") return type === "quest" || item.is_quest;
      return true;
    };

    const bagItems = items.filter(i => !i.equipped && isMatchFilter(i));
    for (let slot = 0; slot < maxSlots; slot++) {
      const itemRow = bagItems[slot];
      const slotDiv = document.createElement("div");
      slotDiv.className = "inv-slot";
      slotDiv.dataset.slot = slot;

      if (itemRow) {
        const rarityColors = {
          common: "#9ca3af",
          uncommon: "#22c55e",
          rare: "#3b82f6",
          epic: "#a855f7",
          legendary: "#f59e0b"
        };
        const rKey = String(itemRow.rarity || "common").toLowerCase();
        const rBorder = rarityColors[rKey] || "#9ca3af";
        slotDiv.style.border = `2px solid ${rBorder}`;
        slotDiv.style.boxShadow = `inset 0 0 8px ${rBorder}33`;
        slotDiv.draggable = true;
        slotDiv.title = `${itemRow.name} [${rKey.toUpperCase()}] (Qtd: ${itemRow.quantity || 1})\nClique para inspecionar • Duplo clique para ${isEquipSlot(itemRow.equip_slot, itemRow.type) ? "equipar" : "usar"}`;

        slotDiv.addEventListener("dragstart", (e) => {
          e.dataTransfer.setData("application/json", JSON.stringify(itemRow));
        });

        const iconSrc = itemRow.icon_url || itemRow.icon || typeToDefaultIcon[itemRow.type] || "🧪";
        slotDiv.innerHTML = `
          ${this.renderItemIconHtml(iconSrc, itemRow.name, 34)}
          ${Number(itemRow.quantity) > 1 ? `<span class="inv-slot-qty">${Number(itemRow.quantity)}</span>` : ""}
        `;

        slotDiv.addEventListener("click", () => {
          document.querySelectorAll(".gear-slot, .inv-slot").forEach(s => s.classList.remove("selected"));
          slotDiv.classList.add("selected");
          this.selectedInventoryItem = itemRow;

          // Encontra o item atualmente equipado no mesmo slot para comparação
          let currentEquipped = null;
          if (itemRow.equip_slot) {
            const slotDef = slotDefinitions.find(sd => sd.match(itemRow));
            if (slotDef) {
              currentEquipped = items.find(i => i.equipped === 1 && slotDef.match(i));
            }
          }

          this.renderItemDetailsAndComparison(itemRow, currentEquipped);
          const canEquipThis = isEquipSlot(itemRow.equip_slot, itemRow.type);
          if (btnEquip) {
            btnEquip.disabled = false;
            btnEquip.textContent = canEquipThis ? "Equipar" : "Consumir / Usar";
          }
          if (btnDrop) { btnDrop.disabled = isProtectedDrop(itemRow); }

          const allies = (this.partyMembers || []).filter(m => m.id !== this.localPlayerState?.id);
          const itType = String(itemRow.type || "").toLowerCase();
          const itSlot = String(itemRow.equip_slot || "").toLowerCase();
          const itId = String(itemRow.item_id || itemRow.code || "").toLowerCase();
          const itName = String(itemRow.name || "").toLowerCase();
          const blockedPartySend = Number(itemRow.tradeable ?? 1) === 0
            || ["quest", "mission", "card", "gwent_card", "gwent", "carta", "material", "materials", "craft", "ore", "minerio"].includes(itType)
            || itSlot === "quest"
            || itId.startsWith("gwent_")
            || itId.startsWith("card_")
            || itId.startsWith("mat_")
            || itId.startsWith("alch_")
            || itId === "perola"
            || itId === "perola_negra"
            || itId === "key_bau"
            || itName.includes("carta de gwent");
          const btnBindR = document.getElementById("btn-bind-quick-r");
          const btnBindF = document.getElementById("btn-bind-quick-f");
          const btnBindT = document.getElementById("btn-bind-quick-t");
          const isQuickConsumable = !canEquipThis && (
            ["consumable", "potion", "elixir", "bomb", "oil", "food"].includes(itType)
            || Boolean(itemRow.use_effect)
          );
          [
            [btnBindR, 7],
            [btnBindF, 8],
            [btnBindT, 9]
          ].forEach(([bEl, sl]) => {
            if (!bEl) return;
            bEl.classList.toggle("hidden", !isQuickConsumable);
            bEl.disabled = !isQuickConsumable;
            bEl.onclick = isQuickConsumable ? () => this.bindItemToHotbar(sl, { ...itemRow }) : null;
          });

          if (btnSendParty) {
            if (allies.length > 0 && itemRow.equipped !== 1 && !blockedPartySend) {
              btnSendParty.classList.remove("hidden");
              btnSendParty.disabled = false;
            } else {
              btnSendParty.classList.add("hidden");
              btnSendParty.disabled = true;
            }
          }
        });

        slotDiv.addEventListener("dblclick", () => {
          if (isEquipSlot(itemRow.equip_slot, itemRow.type)) {
            this.socket.emit("equip_item", { inventoryId: itemRow.id });
          } else {
            this.triggerItemUseOrBombAim(itemRow, false);
          }
        });
      }

      grid.appendChild(slotDiv);
    }

    // 3. Toolbar de Ações Rápidas (Equipar / Largar)
    if (btnEquip) {
      btnEquip.onclick = () => {
        if (!this.selectedInventoryItem) return;
        if (Number(this.selectedInventoryItem.equipped) === 1) {
          this.socket.emit("unequip_item", { inventoryId: this.selectedInventoryItem.id });
        } else if (isEquipSlot(this.selectedInventoryItem.equip_slot, this.selectedInventoryItem.type)) {
          this.socket.emit("equip_item", { inventoryId: this.selectedInventoryItem.id });
        } else {
          this.triggerItemUseOrBombAim(this.selectedInventoryItem, false);
        }
      };
    }

    if (btnDrop) {
      btnDrop.onclick = async () => {
        if (!this.selectedInventoryItem) return;
        if (isProtectedDrop(this.selectedInventoryItem)) {
          this.showGameToast("Itens de missão ou vinculados não podem ser descartados.", "warning");
          return;
        }
        const ok = await window.customConfirm(`Deseja realmente largar "${this.selectedInventoryItem.name}" no chão do Continente?`, "Descartar Item");
        if (ok) {
          this.socket.emit("drop_item", { inventoryId: this.selectedInventoryItem.id });
        }
      };
    }

    if (btnSendParty) {
      btnSendParty.onclick = () => {
        if (!this.selectedInventoryItem) return;
        const allies = (this.partyMembers || []).filter(m => m.id !== this.localPlayerState?.id);
        if (allies.length === 0) {
          this.showGameToast("Você precisa de aliados no grupo para transferir itens.", "warning");
          return;
        }
        if (selectTarget) {
          selectTarget.innerHTML = allies.map(a => `<option value="${escapeHtml(a.id)}">${escapeHtml(a.name)} (${escapeHtml(a.hero || 'Aliado')}, Nv.${Number(a.level) || 1})</option>`).join("");
        }
        const descEl = document.getElementById("send-party-item-desc");
        if (descEl) descEl.textContent = `Enviar [${this.selectedInventoryItem.name}] para:`;
        if (popoverSend) popoverSend.classList.remove("hidden");
      };
    }

    if (btnConfirmSend) {
      btnConfirmSend.onclick = () => {
        if (!this.selectedInventoryItem || !selectTarget) return;
        const targetId = selectTarget.value;
        if (targetId) {
          this.socket.emit("party_transfer_item", {
            inventoryId: this.selectedInventoryItem.id,
            targetPlayerId: targetId
          });
          if (popoverSend) popoverSend.classList.add("hidden");
        }
      };
    }

    if (btnCloseSend) {
      btnCloseSend.onclick = () => {
        if (popoverSend) popoverSend.classList.add("hidden");
      };
    }
  }

  renderItemDetailsAndComparison(selectedItem, currentEquipped) {
    const detailsBox = document.getElementById("item-details-box");
    if (!detailsBox || !selectedItem) return;

    const parseBonus = (raw) => {
      if (!raw) return {};
      if (typeof raw === "object") return raw;
      try { return JSON.parse(raw); } catch { return {}; }
    };

    const selBonus = parseBonus(selectedItem.stat_bonus);
    const curBonus = currentEquipped ? parseBonus(currentEquipped.stat_bonus) : {};

    const rawAllowed = String(selectedItem.allowed_heroes || "all").trim();
    const allowedDisplay = (!rawAllowed || rawAllowed.toLowerCase() === "all" || rawAllowed === "*")
      ? "Todos os Heróis"
      : rawAllowed.split(",").map((h) => h.trim()).filter(Boolean).map((h) => h.charAt(0).toUpperCase() + h.slice(1)).join(", ");
    let statsHtml = `<div style="font-size:11px;color:#90cdf4;margin-bottom:5px;"><b>Restrição:</b> ${escapeHtml(allowedDisplay)}</div>`;
    const statKeys = ["attack", "defense", "hp", "energy"];
    const statLabels = { attack: "Ataque", defense: "Defesa", hp: "Vida", energy: "Energia" };

    const hasStats = statKeys.some(k => selBonus[k] !== undefined || curBonus[k] !== undefined);

    if (hasStats) {
      statsHtml += `<div class="compare-stats-grid" style="margin-top: 8px; padding-top: 6px; border-top: 1px dashed rgba(200,155,60,0.3); font-size: 0.74rem;">`;
      if (currentEquipped) {
        statsHtml += `<div style="color: #c89b3c; font-weight: bold; margin-bottom: 4px;">Comparação com Equipado (${escapeHtml(currentEquipped.name)}):</div>`;
      }
      for (const k of statKeys) {
        const selVal = selBonus[k] || 0;
        const curVal = curBonus[k] || 0;
        const diff = selVal - curVal;

        if (selVal > 0 || curVal > 0) {
          let diffBadge = "";
          if (currentEquipped) {
            if (diff > 0) diffBadge = `<span style="color: #48bb78; font-weight: bold; margin-left: 6px;">(+${diff} ⬆)</span>`;
            else if (diff < 0) diffBadge = `<span style="color: #f56565; font-weight: bold; margin-left: 6px;">(${diff} ⬇)</span>`;
            else diffBadge = `<span style="color: #a0aec0; margin-left: 6px;">(=)</span>`;
          }
          statsHtml += `<div style="display: flex; justify-content: space-between; margin-bottom: 2px;">
            <span style="color: #d6cfc7;">${statLabels[k]}:</span>
            <span><b style="color: #ecc94b;">+${selVal}</b>${diffBadge}</span>
          </div>`;
        }
      }
      statsHtml += `</div>`;
    }

    let synthTooltipHtml = "";
    const synthCnt = Number(selectedItem.synth_count || 0);
    let synthObj = selectedItem.synth_bonuses;
    if (typeof synthObj === "string") {
      try { synthObj = JSON.parse(synthObj); } catch { synthObj = null; }
    }
    const synthEntries = (synthObj && typeof synthObj === "object")
      ? Object.entries(synthObj).filter(([, v]) => Number(v) > 0)
      : [];
    if (synthCnt > 0 || synthEntries.length > 0) {
      const sLabels = {
        attack: "ATK", magic_atk: "MATK", defense: "DEF", magic_def: "MDEF",
        hp: "HP", energy: "Vigor", speed: "VEL", crit_chance: "CRIT%",
        crit_damage: "CDMG%", evasion: "ESQ%", hp_regen: "Regen HP",
        energy_regen: "Regen Vigor", phys_resistance: "Res. Fís%", elem_resistance: "Res. Elem%"
      };
      synthTooltipHtml = `
        <div style="margin-top:6px;padding:6px 8px;background:rgba(24,42,30,0.45);border:1px solid rgba(104,211,145,0.4);border-radius:3px;">
          <div style="font-size:0.70rem;font-weight:700;color:#68d391;margin-bottom:3px;font-family:'Cinzel',serif;">Sintetizado ${Math.max(1, synthCnt)}x</div>
          <div style="display:flex;flex-wrap:wrap;gap:6px;font-size:0.70rem;color:#dcc288;font-variant-numeric:tabular-nums;">
            ${synthEntries.map(([k, v]) => `<span>+${Number(v)} ${escapeHtml(sLabels[k] || k)} (Sint.)</span>`).join("")}
          </div>
        </div>
      `;
    }

    let dirgonHtml = "";
    if (selectedItem.item_id === "arm_dirgon_en_gowdie") {
      const upgLvl = Math.max(0, Math.min(10, Number(selectedItem.upgrade_level || 0)));
      const invArr = this.inventoryItems || [];
      const qtyOf = (id) => invArr.filter((i) => i.item_id === id).reduce((s, i) => s + Number(i.quantity || 0), 0);
      const qAz = qtyOf("alch_mutagenico_azul");
      const qVm = qtyOf("alch_mutagenico_vermelho");
      const qVd = qtyOf("alch_mutagenico_verde");
      dirgonHtml = `
        <div style="margin-top:8px;padding-top:8px;border-top:1px dashed rgba(236,201,75,0.4);">
          <div style="font-size:0.74rem;color:#ecc94b;font-weight:bold;margin-bottom:4px;">
            ⚗️ Fortalecimento Mutagênico: +${upgLvl}/10 (+${upgLvl * 5}% bônus)
          </div>
          ${upgLvl < 10 ? `
            <div style="display:flex;gap:4px;flex-wrap:wrap;">
              <button type="button" class="btn-dirgon-mut" data-mut="alch_mutagenico_azul" ${qAz < 1 ? "disabled" : ""} style="flex:1;min-width:84px;padding:4px 6px;font-size:0.68rem;background:#1e3a5f;color:#90cdf4;border:1px solid #4299e1;border-radius:4px;cursor:pointer;">🔵 Azul (${qAz})</button>
              <button type="button" class="btn-dirgon-mut" data-mut="alch_mutagenico_vermelho" ${qVm < 1 ? "disabled" : ""} style="flex:1;min-width:84px;padding:4px 6px;font-size:0.68rem;background:#5b1f1f;color:#feb2b2;border:1px solid #f56565;border-radius:4px;cursor:pointer;">🔴 Vermelho (${qVm})</button>
              <button type="button" class="btn-dirgon-mut" data-mut="alch_mutagenico_verde" ${qVd < 1 ? "disabled" : ""} style="flex:1;min-width:84px;padding:4px 6px;font-size:0.68rem;background:#1c4532;color:#9ae6b4;border:1px solid #48bb78;border-radius:4px;cursor:pointer;">🟢 Verde (${qVd})</button>
            </div>
          ` : `<div style="font-size:0.7rem;color:#48bb78;">Fortalecimento máximo alcançado!</div>`}
        </div>
      `;
    }

    detailsBox.innerHTML = `
      <div style="display: flex; align-items: center; justify-content: space-between;">
        <b style="color: #ffd700; font-size: 0.88rem;">${escapeHtml(selectedItem.name)}</b>
        <span style="color: #c89b3c; font-size: 0.72rem; text-transform: uppercase;">[${escapeHtml(selectedItem.equip_slot || selectedItem.type)}]</span>
      </div>
      <div style="color: #cbd5e1; font-size: 0.76rem; margin: 4px 0 6px 0; line-height: 1.35;">
        ${escapeHtml(selectedItem.description || "Item medieval de The Witcher.")}
      </div>
      <div style="display: flex; justify-content: space-between; font-size: 0.72rem; color: #a89f91;">
        <span><span class="tw-coin-dot"></span> Valor de Venda (10%): <b style="color: #ffd700;">${Math.max(1, Math.floor(Number(selectedItem.value || 0) * 0.10))} Coroas</b></span>
        <span>${selectedItem.equipped ? "<b style='color: #48bb78;'>[EM USO]</b>" : "<span style='color: #a0aec0;'>[Na Mochila]</span>"}</span>
      </div>
      ${statsHtml}
      ${synthTooltipHtml}
      ${dirgonHtml}
    `;

    detailsBox.querySelectorAll(".btn-dirgon-mut").forEach((btn) => {
      btn.addEventListener("click", () => {
        const mutId = btn.getAttribute("data-mut");
        if (mutId) {
          this.socket?.emit("strengthen_dirgon", { armorInventoryId: selectedItem.id, mutagenItemId: mutId });
        }
      });
    });
  }

  showFloatingTooltip(e, title, subtitle, desc, opts = {}) {
    // Nunca abre tooltip flutuante ao tocar em habilidades/HUD no celular (atrapalha o combate!)
    if (window.matchMedia?.("(pointer: coarse)").matches || window.innerWidth <= 920 || ("ontouchstart" in window)) {
      return;
    }
    let tip = document.getElementById("tw3-floating-tooltip");
    if (!tip) {
      tip = document.createElement("div");
      tip.id = "tw3-floating-tooltip";
      tip.className = "tw3-floating-tooltip";
      document.body.appendChild(tip);
    }
    const descHtml = opts?.html ? String(desc || "") : escapeHtml(desc);
    tip.innerHTML = `
      <div class="tw3-tip-title">${escapeHtml(title)}</div>
      ${subtitle ? `<div class="tw3-tip-subtitle">${escapeHtml(subtitle)}</div>` : ""}
      ${desc ? `<div class="tw3-tip-desc">${descHtml}</div>` : ""}
    `;
    tip.style.display = "block";
    this.positionFloatingTooltip(e);
  }

  positionFloatingTooltip(e) {
    const tip = document.getElementById("tw3-floating-tooltip");
    if (!tip || tip.style.display === "none") return;
    const pad = 14;
    let x = (e.clientX || 0) + pad;
    let y = (e.clientY || 0) + pad;
    const rect = tip.getBoundingClientRect();
    if (x + rect.width > window.innerWidth - 12) {
      x = (e.clientX || 0) - rect.width - pad;
    }
    if (y + rect.height > window.innerHeight - 12) {
      y = (e.clientY || 0) - rect.height - pad;
    }
    tip.style.left = `${Math.max(10, x)}px`;
    tip.style.top = `${Math.max(10, y)}px`;
  }

  hideFloatingTooltip() {
    const tip = document.getElementById("tw3-floating-tooltip");
    if (tip) {
      tip.style.display = "none";
    }
  }

  showErrorBox(titulo = "Erro", mensagem = "Ocorreu um erro inesperado.", detalhes = "") {
    if (typeof document === "undefined") return;
    const key = `${titulo}::${mensagem}`;
    const now = Date.now();
    const last = this._errorBoxDedup?.get(key) || 0;
    if (now - last < 5000) return;
    this._errorBoxDedup?.set(key, now);

    let stack = document.getElementById("witcher-global-error-stack");
    if (!stack) {
      stack = document.createElement("div");
      stack.id = "witcher-global-error-stack";
      stack.style.cssText = "position:fixed;top:14px;right:14px;z-index:10090;display:flex;flex-direction:column;gap:8px;max-width:380px;width:calc(100vw - 28px);pointer-events:none;";
      document.body.appendChild(stack);
    }
    const card = document.createElement("div");
    card.style.cssText = "pointer-events:auto;background:linear-gradient(145deg,#1a120d,#110c09);border:1.5px solid #c53030;box-shadow:0 8px 28px rgba(0,0,0,0.75), inset 0 0 0 1px rgba(214,158,46,0.35);border-radius:10px;padding:12px 14px;color:#f7fafc;font-size:13px;";
    card.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">
        <span style="font-weight:800;color:#f6e05e;font-family:Cinzel,serif;">⚠️ ${escapeHtml(titulo)}</span>
        <button type="button" class="btn-close-err-box" style="background:#742a2a;border:1px solid #feb2b2;color:#fff;border-radius:4px;padding:2px 8px;cursor:pointer;font-size:11px;font-weight:700;">Fechar</button>
      </div>
      <div style="color:#fed7d7;line-height:1.4;">${escapeHtml(mensagem)}</div>
      ${detalhes ? `<div style="margin-top:6px;font-size:11px;color:#a0aec0;word-break:break-word;">${escapeHtml(detalhes)}</div>` : ""}
    `;
    card.querySelector(".btn-close-err-box")?.addEventListener("click", () => card.remove());
    stack.appendChild(card);
    setTimeout(() => { if (card.isConnected) card.remove(); }, 12000);
  }

  renderPaperdollHeroSprite(p) {
    const modal = document.getElementById("modal-character");
    if (modal && modal.classList.contains("hidden")) return;
    const canvas = document.getElementById("paperdoll-sprite-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const state = p || this.localPlayerState || this.player || {};
    const rawKey = String(state.sprite || state.heroId || this.selectedHeroId || "geralt").toLowerCase();
    const cleanKey = rawKey.replace(/^hero_/, "");
    const meta = window.SPRITES_MANIFEST?.[cleanKey] || window.SPRITES_MANIFEST?.[rawKey] || null;
    const spriteUrl = meta?.url || `/sprites_padronizados/${cleanKey}.png`;

    const drawFromImg = (img) => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.imageSmoothingEnabled = false;

      const cols = Number(meta?.cols) || (img.width === 96 ? 3 : 4);
      const rows = Number(meta?.rows) || 4;
      const fw = Number(meta?.frameWidth) || Math.floor(img.width / cols);
      const fh = Number(meta?.frameHeight) || Math.floor(img.height / rows);
      const idleCol = cols === 3 ? 1 : 0;
      const idleRow = 0;

      const scale = Math.min(canvas.width / fw, canvas.height / fh);
      const drawW = Math.round(fw * scale);
      const drawH = Math.round(fh * scale);
      const drawX = Math.round((canvas.width - drawW) / 2);
      const drawY = Math.round(canvas.height - drawH);
      ctx.drawImage(img, idleCol * fw, idleRow * fh, fw, fh, drawX, drawY, drawW, drawH);
    };

    const cached = this._paperdollImgCache?.get(spriteUrl);
    if (cached && cached.complete && cached.naturalWidth > 0) {
      drawFromImg(cached);
      return;
    }
    if (this._paperdollLoadingUrl === spriteUrl) return;
    this._paperdollLoadingUrl = spriteUrl;

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      this._paperdollLoadingUrl = null;
      this._paperdollImgCache?.set(spriteUrl, img);
      drawFromImg(img);
    };
    img.onerror = () => {
      this._paperdollLoadingUrl = null;
      img.onerror = null;
      if (spriteUrl !== "/sprites_padronizados/geralt.png") {
        const fbCached = this._paperdollImgCache?.get("/sprites_padronizados/geralt.png");
        if (fbCached && fbCached.complete && fbCached.naturalWidth > 0) {
          drawFromImg(fbCached);
        } else {
          img.src = "/sprites_padronizados/geralt.png";
        }
      }
    };
    img.src = spriteUrl;
  }

  initRegionalMaps() {
    let selectedMapId = this.localPlayerState?.mapId || "pomarbranco";
    let selectedChapterTab = null;
    let readyMapsList = [];

    const CHAPTER_TABS = [
      { key: "prologo", label: "Prólogo" },
      { key: "cap1", label: "Cap. 1 — Reinos do Norte" },
      { key: "cap2", label: "Cap. 2 — Continente" },
      { key: "cap3", label: "Cap. 3 — Toussaint" },
      { key: "cap4", label: "Cap. 4 — Skellige" },
      { key: "cap5", label: "Cap. 5 — Ofieri" },
      { key: "cap6", label: "Cap. 6 — DLC (Lv 50+)" },
      { key: "cacada", label: "Caçada Selvagem" }
    ];

    const ATLAS_META = {
      // Prólogo (NÃO é Capítulo 1)
      pomarbranco: { group: "prologo", order: 1, lvl: "Cidade Hub (Livre)", boss: "Nenhum (Zona Segura)", unlockedByDefault: true, req: "Sempre aberto" },
      // Cap. 1 — Reinos do Norte (Encruzilhada do Pomar até Poleiro do Corvo)
      encruzilhadadopomar: { group: "cap1", order: 10, lvl: "Nv. 1–5", boss: "Grifo Real", unlockedByDefault: true, req: "Sempre aberto" },
      ilhatarrafa: { group: "cap1", order: 11, lvl: "Nv. 6–10", boss: "Dama da Peste", req: "Derrote Grifo + Vesemir" },
      midcopse: { group: "cap1", order: 12, lvl: "Nv. 11–17", boss: "Jenny dos Bosques", req: "Derrote Dama da Peste + Vesemir" },
      ruinascarbonizadas: { group: "cap1", order: 13, lvl: "Nv. 18–25", boss: "Cocatriz", req: "Derrote Jenny + Vesemir" },
      lindenvale: { group: "cap1", order: 14, lvl: "Nv. 26–33", boss: "Bruxa Sepulcral", req: "Derrote Cocatriz + Vesemir" },
      byways: { group: "cap1", order: 15, lvl: "Nv. 34–40", boss: "Ekkimu", req: "Derrote Bruxa Sepulcral + Vesemir" },
      minadoirmao: { group: "cap1", order: 16, lvl: "Nv. 41–45", boss: "Harrisi", req: "Derrote Ekkimu + Vesemir" },
      carvalhoancestral: { group: "cap1", order: 17, lvl: "Nv. 46–50", boss: "Liche Ancestral", req: "Derrote Harrisi + Vesemir" },
      pantanoretorcido: { group: "cap1", order: 18, lvl: "Nv. 51–55", boss: "Demônio (Fiend)", req: "Derrote Liche + Vesemir" },
      poleirodocorvo: { group: "cap1", order: 19, lvl: "Nv. 56–60", boss: "Fetulho", req: "Derrote Fiend + Vesemir" },
      // Cap. 2 — Continente (Apiário de Honeyfill até Mundo Pintado da Mansão)
      apiario_de_honeyfill: { group: "cap2", order: 20, lvl: "Nv. 60–68", boss: "Fantasma Apiário", req: "Progressão Cap. 2" },
      florestas_de_flotsam: { group: "cap2", order: 21, lvl: "Nv. 60–68", boss: "Rainha Endriúga", req: "Progressão Cap. 2" },
      margens_do_rio_pontar: { group: "cap2", order: 22, lvl: "Nv. 62–68", boss: "Kayran", req: "Progressão Cap. 2" },
      cripta_real_de_vizima: { group: "cap2", order: 23, lvl: "Nv. 65–73", boss: "Estrige", req: "Progressão Cap. 2" },
      esgotos_de_vizima: { group: "cap2", order: 24, lvl: "Nv. 65–73", boss: "Zeugl", req: "Progressão Cap. 2" },
      catacumbas_da_ilha_do_templo: { group: "cap2", order: 25, lvl: "Nv. 68–78", boss: "Katakan", req: "Progressão Cap. 2" },
      ruas_e_esgotos_de_oxenfurt: { group: "cap2", order: 26, lvl: "Nv. 70–78", boss: "Sapo Príncipe", req: "Progressão Cap. 2" },
      planicie_da_nevoa_kaedwen: { group: "cap2", order: 27, lvl: "Nv. 70–78", boss: "Draugir", req: "Progressão Cap. 2" },
      ruinas_de_kaer_morhen: { group: "cap2", order: 28, lvl: "Nv. 72–83", boss: "Espanto", req: "Progressão Cap. 2" },
      mansao_von_everec: { group: "cap2", order: 29, lvl: "Nv. 75–85", boss: "Etéreo", req: "Progressão Cap. 2" },
      undvik: { group: "cap1", order: 30, lvl: "Nv. 50–72 (End-Game)", boss: "Nithral", req: "200 Frag. Élficos + Avallac'h" },
      kaermorhen: { group: "prologo", order: 31, lvl: "World Boss", boss: "World Boss Ativo", req: "Portal em Pomar Branco" },
      drakkar: { group: "prologo", order: 32, lvl: "Arena 3vs3", boss: "Duelo de Skellige", req: "Arena PvP" },
      // Cap. 3 — Toussaint
      moinho_de_dulcinea: { group: "cap3", order: 40, lvl: "Nv. 80–85", boss: "Golyat", req: "Desbloqueie Cap. 3" },
      arena_do_torneio_de_beauclair: { group: "cap3", order: 41, lvl: "Nv. 80–85", boss: "Shaelmaar", req: "Desbloqueie Cap. 3" },
      vinhedos_de_coronata_e_vermentino: { group: "cap3", order: 42, lvl: "Nv. 80–85", boss: "Gruteiro", req: "Desbloqueie Cap. 3" },
      ruinas_de_trastamara: { group: "cap3", order: 43, lvl: "Nv. 85–90", boss: "Liche Ancião", req: "Desbloqueie Cap. 3" },
      monte_gorgon: { group: "cap3", order: 44, lvl: "Nv. 85–90", boss: "Basilisco de Prata", req: "Desbloqueie Cap. 3" },
      picos_de_sansretour: { group: "cap3", order: 45, lvl: "Nv. 85–90", boss: "Arquegrifo", req: "Desbloqueie Cap. 3" },
      ruinas_do_castelo_de_zurbarran: { group: "cap3", order: 46, lvl: "Nv. 85–90", boss: "Korrigan", req: "Desbloqueie Cap. 3" },
      tesham_mutna: { group: "cap3", order: 47, lvl: "Nv. 90–95", boss: "Protofleder", req: "Desbloqueie Cap. 3" },
      caverna_do_sonegado_anciao: { group: "cap3", order: 48, lvl: "Nv. 90–95", boss: "Orianna", req: "Desbloqueie Cap. 3" },
      terra_das_mil_fabulas: { group: "cap3", order: 49, lvl: "Nv. 90–95", boss: "Bruxa Má", req: "Desbloqueie Cap. 3" },
      // Cap. 4 — Skellige
      costa_de_ard_skellig: { group: "cap4", order: 50, lvl: "Nv. 95–99", boss: "Ekhnidea", req: "Desbloqueie Cap. 4" },
      penhascos_de_spikeroog: { group: "cap4", order: 51, lvl: "Nv. 95–99", boss: "Melusine", req: "Desbloqueie Cap. 4" },
      floresta_de_fayrlund: { group: "cap4", order: 52, lvl: "Nv. 95–99", boss: "Kernun", req: "Desbloqueie Cap. 4" },
      jardim_de_freya: { group: "cap4", order: 53, lvl: "Nv. 95–99", boss: "Morkvarg", req: "Desbloqueie Cap. 4" },
      ilha_de_eldberg: { group: "cap4", order: 54, lvl: "Nv. 95–99", boss: "Chernobog", req: "Desbloqueie Cap. 4" },
      slorvag: { group: "cap4", order: 55, lvl: "Nv. 95–99", boss: "Hym", req: "Desbloqueie Cap. 4" },
      undvik_skellige: { group: "cap4", order: 56, lvl: "Nv. 95–99", boss: "Gigante de Gelo", req: "Desbloqueie Cap. 4" },
      montanhas_de_an_skellig: { group: "cap4", order: 57, lvl: "Nv. 95–99", boss: "Morvudd", req: "Desbloqueie Cap. 4" },
      montanha_careca_ilha_sagrada: { group: "cap4", order: 58, lvl: "Nv. 95–99", boss: "As 3 Moiras", req: "Desbloqueie Cap. 4" },
      altar_submerso_de_skellige: { group: "cap4", order: 59, lvl: "Nv. 95–99", boss: "Dagon & Kraken", req: "Desbloqueie Cap. 4" },
      // Cap. 5 — Ofieri
      dunas_da_costa_de_ofieri: { group: "cap5", order: 60, lvl: "Nv. 100–115", boss: "Aeschna", req: "Desbloqueie Cap. 5" },
      oasis_de_zangvebar: { group: "cap5", order: 61, lvl: "Nv. 100–115", boss: "Armadilha Solar", req: "Desbloqueie Cap. 5" },
      deserto_de_korath: { group: "cap5", order: 62, lvl: "Nv. 115–125", boss: "Verme de Areia", req: "Desbloqueie Cap. 5" },
      ruinas_do_templo_solar: { group: "cap5", order: 63, lvl: "Nv. 115–125", boss: "Ifrit", req: "Desbloqueie Cap. 5" },
      canion_das_sombras_escaldantes: { group: "cap5", order: 64, lvl: "Nv. 125–135", boss: "Chorabash", req: "Desbloqueie Cap. 5" },
      catacumbas_dos_sultoes_antigos: { group: "cap5", order: 65, lvl: "Nv. 125–135", boss: "Therazane", req: "Desbloqueie Cap. 5" },
      fortaleza_de_obsidiana: { group: "cap5", order: 66, lvl: "Nv. 125–135", boss: "Dragão Vermelho", req: "Desbloqueie Cap. 5" },
      sea_of_sands: { group: "cap5", order: 67, lvl: "Nv. 135–150", boss: "Manticora", req: "Desbloqueie Cap. 5" },
      torre_dos_ventos_de_ofieri: { group: "cap5", order: 68, lvl: "Nv. 135–150", boss: "Djinn", req: "Desbloqueie Cap. 5" },
      palacio_astral_de_ofieri: { group: "cap5", order: 69, lvl: "Nv. 135–150", boss: "Gaunter O'Dimm", req: "Desbloqueie Cap. 5" },
      // Cap. 6 — DLC Autoral (Lv 50+)
      dlc_daevon_kaedwen: { group: "cap6", order: 70, lvl: "Dinâmico Lv 50+ (J+0)", boss: "Lúgubre, o Dullahan", req: "Nível 50+" },
      dlc_vattweir: { group: "cap6", order: 71, lvl: "Dinâmico Lv 50+ (J+2)", boss: "Escuridão do Templo", req: "Derrote Lúgubre (Cap. 6)" },
      dlc_tauren_sodden: { group: "cap6", order: 72, lvl: "Dinâmico Lv 50+ (J+3)", boss: "Rainha Branca", req: "Derrote Escuridão do Templo" },
      dlc_callejan: { group: "cap6", order: 73, lvl: "Dinâmico Lv 50+ (J+4)", boss: "Shaw Okami", req: "Derrote Rainha Branca" },
      dlc_casa_das_lagrimas: { group: "cap6", order: 74, lvl: "Dinâmico Lv 50+ (J+5)", boss: "Helel", req: "Derrote Shaw Okami" },
      dlc_kaer_levr: { group: "cap6", order: 75, lvl: "Dinâmico Lv 50+ (J+6)", boss: "Nargor", req: "2x Obake, 2x Prestcha, 2x Helel" },
      dlc_castelo_rhys: { group: "cap6", order: 76, lvl: "Dinâmico Lv 50+ (J+7)", boss: "Darko, o Sombrio", req: "Derrote Nargor" },
      dlc_caed_myrkvid: { group: "cap6", order: 77, lvl: "Dinâmico Lv 50+ (J+8)", boss: "Nightfall", req: "2x Etéreo do Darko" },
      dlc_gruta_do_diabo: { group: "cap6", order: 78, lvl: "Dinâmico Lv 50+ (J+9)", boss: "Verdum, o Corruptor", req: "Derrote Nightfall" },
      dlc_fortaleza_primordial: { group: "cap6", order: 79, lvl: "Dinâmico Lv 50+ (J+10)", boss: "Lysandro, o Primordial", req: "Derrote Verdum (Cap. 6)" },
      // Caçada Selvagem
      arena_cacada_imlerith: { group: "cacada", order: 80, lvl: "Nv. 90 (Caçada)", boss: "Imlerith", req: "Avallac'h (Fim Cap. 2)" },
      arena_cacada_caranthir: { group: "cacada", order: 81, lvl: "Nv. 105 (Caçada)", boss: "Caranthir", req: "Avallac'h (Fim Cap. 3)" },
      arena_cacada_eredin: { group: "cacada", order: 82, lvl: "Nv. 110 (Caçada)", boss: "Eredin", req: "Avallac'h (Fim Cap. 4)" },
      arena_cacada_geels: { group: "cacada", order: 83, lvl: "Nv. 160 (Caçada)", boss: "Ge'els", req: "Avallac'h (Fim Cap. 5)" }
    };

    const isMapUnlockedForClient = (mapId) => {
      if (this.localPlayerState?.isAdmin) return true;
      const meta = ATLAS_META[mapId] || {};
      if (meta.unlockedByDefault) return true;
      const flags = this.playerStats?.flags || this.localPlayerState?.flags || {};
      const unlockedList = Array.isArray(flags.unlocked_maps) ? flags.unlocked_maps : [];
      if (unlockedList.includes(mapId)) return true;
      const lv = Number(this.playerStats?.level || this.localPlayerState?.level || 1);
      const hasHologram = Number(flags.has_kaen_hologram || 0) === 1 || (Array.isArray(this.cachedInventory) && this.cachedInventory.some((i) => i.item_id === "holograma_kaen_glahel" && Number(i.quantity || 0) >= 1));
      if (String(mapId).startsWith("dlc_") && lv >= 50 && hasHologram) {
        if (mapId === "dlc_daevon_kaedwen") return true;
        const dk = flags.dlc_kills || {};
        if (mapId === "dlc_vattweir") return Number(dk.dlc_boss_lugubre || 0) >= 1;
        if (mapId === "dlc_tauren_sodden") return Number(dk.dlc_escuridao_templo || 0) >= 1;
        if (mapId === "dlc_callejan") return Number(dk.dlc_rainha_branca || 0) >= 1;
        if (mapId === "dlc_casa_das_lagrimas") return Number(dk.dlc_shaw_okami || 0) >= 1;
        if (mapId === "dlc_kaer_levr") return Number(dk.dlc_obake || 0) >= 2 && Number(dk.dlc_prestcha || 0) >= 2 && Number(dk.dlc_helel || 0) >= 2;
        if (mapId === "dlc_castelo_rhys") return Number(dk.dlc_boss_nargor || 0) >= 1;
        if (mapId === "dlc_caed_myrkvid") return Number(dk.dlc_etereo_darko || 0) >= 2;
        if (mapId === "dlc_gruta_do_diabo") return Number(dk.dlc_nightfall || 0) >= 1;
        if (mapId === "dlc_fortaleza_primordial") return Number(dk.dlc_boss_verdum || 0) >= 1;
      }
      return false;
    };

    const getScrollCount = () => {
      const inv = Array.isArray(this.cachedInventory) ? this.cachedInventory : [];
      return inv.filter((i) => i.item_id === "pergaminho_viagem_rapida").reduce((s, i) => s + Number(i.quantity || 0), 0);
    };

    const doFastTravel = (mapId) => {
      if (String(this.localPlayerState?.mapId || "").startsWith("inst_conj_")) {
        this.addChatMessage?.("Sistema", "Você está em uma Instância de Conjunção. Derrote o Boss ou vote na bandeira de desistência para sair.", "system");
        return;
      }
      this.closeModal("modal-map");
      if (window.WitcherLoading) {
        window.WitcherLoading.show({
          title: "Viajando...",
          subtitle: "Conectando ao novo mapa..."
        });
      }
      this.socket.emit("fast_travel_to_map", { targetMapId: mapId });
    };

    const formatRespawnTime = (sec) => {
      const s = Math.max(0, Math.floor(Number(sec || 0)));
      if (s < 60) return `${s}s`;
      const m = Math.floor(s / 60);
      const rem = s % 60;
      return rem > 0 ? `${m}m ${String(rem).padStart(2, "0")}s` : `${m}m`;
    };

    const updateIntelCard = (mapId) => {
      const map = readyMapsList.find((m) => m.id === mapId) || readyMapsList[0];
      if (!map) return;
      const meta = ATLAS_META[map.id] || {};
      const titleEl = document.getElementById("region-intel-title");
      const lvlEl = document.getElementById("region-intel-level");
      const statusEl = document.getElementById("region-intel-status");
      const imgEl = document.getElementById("region-intel-preview-img");
      const bossEl = document.getElementById("region-intel-boss");
      const bossWrap = document.getElementById("region-intel-boss-wrap");
      const monstersEl = document.getElementById("region-intel-monsters");
      const monstersWrap = document.getElementById("region-intel-monsters-wrap");
      const travelBtn = document.getElementById("btn-travel-selected-region");

      const isAdmin = Boolean(this.localPlayerState?.isAdmin);
      const unlocked = isMapUnlockedForClient(map.id);
      const currentMapId = this.localPlayerState?.mapId || "pomarbranco";
      const scrollQty = getScrollCount();
      if (travelBtn) {
        travelBtn.style.display = isAdmin ? "inline-flex" : "none";
      }
      let scrollBtn = document.getElementById("btn-scroll-travel-selected-region");
      if (!scrollBtn && travelBtn?.parentElement) {
        scrollBtn = document.createElement("button");
        scrollBtn.id = "btn-scroll-travel-selected-region";
        scrollBtn.type = "button";
        scrollBtn.className = "btn-primary";
        scrollBtn.style.cssText = "padding:6px 10px; font-size:0.78rem; margin-left:6px; background:linear-gradient(135deg,#2b6cb0,#1a365d); border:1px solid #63b3ed;";
        scrollBtn.addEventListener("click", () => {
          this.closeModal("modal-map");
          if (window.WitcherLoading) {
            window.WitcherLoading.show({ title: "Pergaminho de Viagem...", subtitle: "Teleportando pelo Continente..." });
          }
          this.socket.emit("fast_travel_with_scroll", { targetMapId: selectedMapId });
        });
        travelBtn.parentElement.appendChild(scrollBtn);
      }
      if (scrollBtn) {
        const canUseScroll = unlocked && map.id !== currentMapId && scrollQty > 0;
        scrollBtn.style.display = (unlocked && map.id !== currentMapId) ? "inline-flex" : "none";
        scrollBtn.disabled = !canUseScroll;
        scrollBtn.style.opacity = canUseScroll ? "1" : "0.55";
        scrollBtn.textContent = scrollQty > 0
          ? `📜 Viajar (1 Pergaminho · ${scrollQty}x)`
          : "📜 Sem Pergaminho";
      }

      if (titleEl) titleEl.innerText = map.name + (map.id === currentMapId ? " (Você está aqui)" : "");
      if (lvlEl) lvlEl.innerText = meta.lvl || "Região";
      if (imgEl) imgEl.src = map.bgImage || `/assets/maps/${map.id}.png`;

      if (statusEl) {
        let reqText = meta.req || "Via Portal / Missão";
        if (!unlocked && String(map.id).startsWith("dlc_")) {
          const flags = this.playerStats?.flags || this.localPlayerState?.flags || {};
          const hasHologram = Number(flags.has_kaen_hologram || 0) === 1 || (Array.isArray(this.cachedInventory) && this.cachedInventory.some((i) => i.item_id === "holograma_kaen_glahel" && Number(i.quantity || 0) >= 1));
          if (!hasHologram) {
            const reqQuests = ["q_trevor_wraiths", "q_magnus_bosses", "q_morvim_zurbaran", "q_altair_feiticeiras", "q_ursulla_300", "q_lucius_trovoada", "q_eliah_rubedo", "q_sigrith_poder", "q_diana_espada"];
            const progMap = this.characterQuestProgress || {};
            const done = reqQuests.filter((qid) => progMap[qid]?.status === "completed").length;
            const miss = Math.max(0, reqQuests.length - done);
            reqText = `Faltam ${miss}/${reqQuests.length} missões do Pomar Branco (Holograma de Kaen Glahel)`;
          }
        }
        statusEl.textContent = unlocked ? "🔓 Desbloqueado" : `🔒 Bloqueado (${reqText})`;
        statusEl.style.color = unlocked ? "#9ae6b4" : "#fc8181";
        statusEl.style.borderColor = unlocked ? "#48bb78" : "#e53e3e";
      }

      const bossText = map.boss
        ? `${map.boss.name}${map.boss.respawn_time ? ` • Respawn: ${map.boss.respawn_time}` : ""}`
        : (meta.boss || "");
      if (bossWrap) bossWrap.style.display = bossText ? "block" : "none";
      if (bossEl) bossEl.innerText = bossText;

      // Guia de Criaturas, Respawn ao Vivo e Drops (loot_tables)
      const details = Array.isArray(map.monsterDetails) ? map.monsterDetails : [];
      if (monstersWrap) monstersWrap.style.display = (details.length > 0 || (map.monsters && map.monsters.length > 0)) ? "block" : "none";
      if (monstersEl) {
        if (details.length > 0) {
          monstersEl.innerHTML = details.map((md) => {
            const statusHtml = md.nextRespawnInSec > 0
              ? `<span class="atlas-respawn-cd" data-respawn-sec="${md.nextRespawnInSec}" style="color:#f6ad55; font-weight:bold;">⏱️ Respawn em ${formatRespawnTime(md.nextRespawnInSec)}</span>`
              : `<span style="color:#68d391; font-weight:bold;">🟢 Vivo (${md.aliveCount}/${md.totalCount})</span>`;
            const dropsHtml = (md.drops && md.drops.length > 0)
              ? md.drops.map((d) => `<span style="display:inline-block; background:rgba(200,155,60,0.16); border:1px solid rgba(200,155,60,0.38); border-radius:3px; padding:1px 5px; font-size:0.68rem; color:#f0e6d2; margin:2px 3px 0 0;">${escapeHtml(d.name)} <strong style="color:#ecc94b;">(${d.chance}%)</strong></span>`).join("")
              : `<span style="font-size:0.68rem; color:#a0aec0; font-style:italic;">Sem drops cadastrados</span>`;
            return `
              <div style="background:rgba(15,12,9,0.75); border:1px solid ${md.isBoss ? "#c89b3c" : "#3d2c1c"}; border-radius:5px; padding:6px 8px; margin-top:5px;">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; flex-wrap:wrap; font-size:0.75rem;">
                  <strong style="color:${md.isBoss ? "#f6e05e" : "#f0e6d2"};">${md.isBoss ? "👑 " : "⚔️ "}${escapeHtml(md.name)} <span style="color:#a0aec0; font-weight:normal;">(Nv.${md.level})</span></strong>
                  <span style="font-size:0.7rem; color:#cbd5e0;">Respawn: <strong>${formatRespawnTime(md.respawnSec)}</strong> • ${statusHtml}</span>
                </div>
                <div style="margin-top:3px; line-height:1.35;">${dropsHtml}</div>
              </div>
            `;
          }).join("");
        } else {
          monstersEl.innerText = Array.isArray(map.monsters) ? map.monsters.map((m) => m.name || m).join(", ") : "";
        }
      }

      if (this._atlasRespawnTimer) clearInterval(this._atlasRespawnTimer);
      this._atlasRespawnTimer = setInterval(() => {
        const modal = document.getElementById("modal-map");
        if (!modal || modal.classList.contains("hidden")) return;
        modal.querySelectorAll(".atlas-respawn-cd").forEach((el) => {
          let sec = Number(el.dataset.respawnSec || 0);
          if (sec > 1) {
            sec -= 1;
            el.dataset.respawnSec = String(sec);
            el.textContent = `⏱️ Respawn em ${formatRespawnTime(sec)}`;
          } else {
            el.textContent = "🟢 Renascendo...";
            el.style.color = "#68d391";
          }
        });
      }, 1000);
    };

    let isLoadingMaps = false;

    const renderMapsList = () => {
      if (!Array.isArray(readyMapsList) || readyMapsList.length === 0) {
        readyMapsList = [{ id: "pomarbranco", name: "Pomar Branco", is_default_spawn: 1 }];
      }

      const seenIds = new Set();
      readyMapsList = readyMapsList.filter((m) => {
        if (!m || !m.id || seenIds.has(m.id)) return false;
        seenIds.add(m.id);
        return true;
      }).sort((a, b) => (ATLAS_META[a.id]?.order ?? 99) - (ATLAS_META[b.id]?.order ?? 99));

      if (!readyMapsList.some((m) => m.id === selectedMapId)) {
        selectedMapId = readyMapsList[0].id;
      }

      const currentMapId = this.localPlayerState?.mapId || "pomarbranco";
      if (!selectedChapterTab) {
        selectedChapterTab = ATLAS_META[currentMapId]?.group || "prologo";
        selectedMapId = currentMapId;
      }

      const listEl = document.getElementById("map-atlas-list");
      if (listEl) {
        listEl.innerHTML = "";

        // Abas por Capítulo no topo do Atlas
        const tabsBar = document.createElement("div");
        tabsBar.style.cssText = "display:flex; flex-wrap:wrap; gap:4px; margin-bottom:8px; padding-bottom:6px; border-bottom:1px solid #4a3828;";
        for (const tab of CHAPTER_TABS) {
          const tabMaps = readyMapsList.filter((m) => (ATLAS_META[m.id]?.group || "cap2") === tab.key);
          if (tabMaps.length === 0) continue;
          const isTabActive = selectedChapterTab === tab.key;
          const tBtn = document.createElement("button");
          tBtn.type = "button";
          tBtn.textContent = tab.label;
          tBtn.style.cssText = `
            padding:4px 7px; font-size:0.7rem; border-radius:4px; cursor:pointer; font-weight:bold;
            background:${isTabActive ? "#c89b3c" : "rgba(26,20,14,0.9)"};
            color:${isTabActive ? "#1a120b" : "#e2e8f0"};
            border:1px solid ${isTabActive ? "#f6e05e" : "#4a3828"};
          `;
          tBtn.onclick = () => {
            selectedChapterTab = tab.key;
            if (tabMaps.length > 0 && !tabMaps.some((m) => m.id === selectedMapId)) {
              selectedMapId = tabMaps[0].id;
            }
            renderMapsList();
          };
          tabsBar.appendChild(tBtn);
        }
        listEl.appendChild(tabsBar);

        const items = readyMapsList.filter((m) => (ATLAS_META[m.id]?.group || "cap2") === selectedChapterTab);
        for (const m of items) {
          const meta = ATLAS_META[m.id] || {};
          const btn = document.createElement("button");
          btn.type = "button";
          const isActive = m.id === selectedMapId;
          const isHere = m.id === currentMapId;
          const unlocked = isMapUnlockedForClient(m.id);

          // Badge de Missão Ativa / Entregar Missão
          let questBadgeHtml = "";
          const qProgMap = this.characterQuestProgress || {};
          const mapMonCodes = new Set((m.monsterDetails || []).map((md) => String(md.code || "").toLowerCase()));
          for (const q of (this.cachedQuestsList || [])) {
            const cq = qProgMap[q.id];
            if (!cq || cq.status !== "active") continue;
            const isReady = Number(cq.progress || 0) >= Number(cq.target_count || q.target_count || 1);
            const matchesMap = String(q.map_id || "") === m.id || mapMonCodes.has(String(q.target_type || "").toLowerCase()) || (isReady && m.id === "pomarbranco");
            if (matchesMap) {
              questBadgeHtml = isReady
                ? `<span style="background:#b7791f; color:#fff; border-radius:3px; padding:1px 5px; font-size:0.64rem; margin-left:4px; white-space:nowrap;">⭐ Entregar</span>`
                : `<span style="background:rgba(236,201,75,0.22); color:#f6e05e; border:1px solid #ecc94b; border-radius:3px; padding:1px 5px; font-size:0.64rem; margin-left:4px; white-space:nowrap;">📜 Missão</span>`;
              if (isReady) break;
            }
          }
          const hereBadgeHtml = isHere
            ? `<span style="background:#2f855a; color:#fff; border-radius:3px; padding:1px 5px; font-size:0.63rem; margin-left:4px; white-space:nowrap;">📍 Você está aqui</span>`
            : "";
          const lockBadgeHtml = unlocked
            ? `<span style="color:#68d391; font-size:0.66rem; margin-right:4px;">🔓</span>`
            : `<span style="color:#fc8181; font-size:0.66rem; margin-right:4px;" title="${escapeHtml(meta.req || "Bloqueado")}">🔒</span>`;

          btn.style.cssText = `
            display:flex; justify-content:space-between; align-items:center; width:100%; text-align:left;
            padding:6px 8px; border-radius:4px; cursor:pointer; font-size:0.78rem; margin-bottom:4px;
            background:${isActive ? "#3a2816" : "rgba(26,20,14,0.85)"};
            border:1px solid ${isActive ? "#ecc94b" : (isHere ? "#48bb78" : (questBadgeHtml ? "#d69e2e" : "#4a3828"))};
            color:${isActive ? "#fff5d6" : (unlocked ? "#e2e8f0" : "#a0aec0")};
            opacity:${unlocked ? "1" : "0.78"};
          `;
          btn.innerHTML = `<span style="font-weight:bold; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${lockBadgeHtml}${escapeHtml(m.name)}${hereBadgeHtml}${questBadgeHtml}</span><span style="font-size:0.68rem; color:#cbd5e0; margin-left:6px; white-space:nowrap;">${escapeHtml(meta.lvl || "")}</span>`;
          btn.onclick = () => {
            selectedMapId = m.id;
            renderMapsList();
          };
          listEl.appendChild(btn);
        }
      }

      updateIntelCard(selectedMapId);
    };

    const loadAndRenderMaps = async (forceRefresh = false) => {
      if (!this.localPlayerState) return;
      const now = Date.now();
      if (!forceRefresh && Array.isArray(this._cachedReadyMaps) && this._cachedReadyMaps.length > 0 && (now - this._cachedReadyMapsAt) < 60000) {
        readyMapsList = this._cachedReadyMaps;
        renderMapsList();
        return;
      }
      if (isLoadingMaps) return;
      isLoadingMaps = true;
      try {
        const res = await fetch("/api/maps/ready");
        if (!res.ok) {
          throw new Error(`HTTP ${res.status} ao carregar Atlas de Mapas`);
        }
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) {
          readyMapsList = data;
          this._cachedReadyMaps = data;
          this._cachedReadyMapsAt = Date.now();
        }
      } catch (err) {
        console.warn("[FastTravel] Erro ao carregar mapas:", err);
        this.showErrorBox("Atlas de Mapas", "Não foi possível carregar a lista de regiões.", err?.message || "");
      } finally {
        isLoadingMaps = false;
      }
      renderMapsList();
    };

    document.getElementById("btn-travel-selected-region")?.addEventListener("click", () => {
      doFastTravel(selectedMapId);
    });

    this.loadAndRenderWorldMapFastTravel = loadAndRenderMaps;
  }

  initMobileControls() {
    const joystickZone = document.getElementById("joystick-zone");
    const thumb = document.getElementById("joystick-thumb");
    if (!joystickZone || !thumb) return;

    let activeTouchId = null;
    let startX = 0;
    let startY = 0;
    let lastEmitTime = 0;
    const THROTTLE_MS = 50; // 50ms throttling suave para envio via Socket
    const DEADZONE = 8; // Zona morta de 8px contra toques acidentais

    const resetJoystick = () => {
      if (activeTouchId === null) return;
      activeTouchId = null;
      thumb.style.transform = "translate(0px, 0px)";
      window.dispatchEvent(new CustomEvent("mobile_joystick_move", {
        detail: { normX: 0, normY: 0 }
      }));
    };

    const findTouchById = (touchList, id) => {
      if (!touchList || id === null) return null;
      for (let i = 0; i < touchList.length; i++) {
        if (touchList[i].identifier === id) return touchList[i];
      }
      return null;
    };

    const handleStart = (e) => {
      e.preventDefault();
      if (activeTouchId !== null) return;
      const touch = e.changedTouches ? e.changedTouches[0] : e;
      if (!touch) return;
      activeTouchId = touch.identifier !== undefined ? touch.identifier : "mouse";
      const rect = joystickZone.getBoundingClientRect();
      startX = rect.left + rect.width / 2;
      startY = rect.top + rect.height / 2;
    };

    const handleMove = (e) => {
      if (activeTouchId === null) return;
      const touch = e.touches ? (findTouchById(e.changedTouches, activeTouchId) || findTouchById(e.touches, activeTouchId)) : e;
      if (!touch) return;
      if (e.cancelable) e.preventDefault();
      const dx = touch.clientX - startX;
      const dy = touch.clientY - startY;
      const dist = Math.hypot(dx, dy);

      // Deadzone check
      if (dist < DEADZONE) {
        thumb.style.transform = "translate(0px, 0px)";
        const now = Date.now();
        if (now - lastEmitTime >= THROTTLE_MS) {
          lastEmitTime = now;
          window.dispatchEvent(new CustomEvent("mobile_joystick_move", {
            detail: { normX: 0, normY: 0 }
          }));
        }
        return;
      }

      const clampedDist = Math.min(45, dist);
      const angle = Math.atan2(dy, dx);

      const moveX = Math.cos(angle) * clampedDist;
      const moveY = Math.sin(angle) * clampedDist;

      thumb.style.transform = `translate(${moveX}px, ${moveY}px)`;

      const now = Date.now();
      if (now - lastEmitTime >= THROTTLE_MS) {
        lastEmitTime = now;
        window.dispatchEvent(new CustomEvent("mobile_joystick_move", {
          detail: {
            normX: moveX / 45,
            normY: moveY / 45
          }
        }));
      }
    };

    const handleEnd = (e) => {
      if (activeTouchId === null) return;
      if (e.changedTouches) {
        const ended = findTouchById(e.changedTouches, activeTouchId);
        if (!ended && e.touches && e.touches.length > 0) return;
      }
      resetJoystick();
    };

    joystickZone.addEventListener("touchstart", handleStart, { passive: false });
    window.addEventListener("touchmove", handleMove, { passive: false });
    window.addEventListener("touchend", handleEnd);
    window.addEventListener("touchcancel", handleEnd);
    window.addEventListener("blur", resetJoystick);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) resetJoystick();
    });

    // Toggles mobile para Menus Completos, Mochila/Inventário, Chat e Rastreador de Missões
    const btnToggleMenus = document.getElementById("btn-mobile-toggle-menus");
    const btnFullscreen = document.getElementById("btn-mobile-fullscreen");
    const menusDrawer = document.getElementById("mobile-menus-drawer");

    if (btnFullscreen) {
      btnFullscreen.addEventListener("click", (e) => {
        e.stopPropagation();
        const docEl = document.documentElement;
        if (!document.fullscreenElement && !document.webkitFullscreenElement) {
          const req = docEl.requestFullscreen || docEl.webkitRequestFullscreen;
          if (req) req.call(docEl).catch?.(() => {});
          btnFullscreen.classList.add("active");
        } else {
          const exit = document.exitFullscreen || document.webkitExitFullscreen;
          if (exit) exit.call(document).catch?.(() => {});
          btnFullscreen.classList.remove("active");
        }
      });
    }
    const btnMobileInv = document.getElementById("btn-mobile-open-inv");
    const btnToggleChat = document.getElementById("btn-mobile-toggle-chat");
    const btnToggleQuest = document.getElementById("btn-mobile-toggle-quest");
    const chatContainer = document.getElementById("chat-container") || document.querySelector(".chat-box, .hud-chat");
    const questTracker = document.getElementById("quest-tracker") || document.querySelector(".quest-tracker, #hud-quest-tracker");

    if (btnToggleMenus && menusDrawer) {
      btnToggleMenus.addEventListener("click", (e) => {
        e.stopPropagation();
        menusDrawer.classList.toggle("hidden");
        const isOpen = !menusDrawer.classList.contains("hidden");
        btnToggleMenus.classList.toggle("active", isOpen);
        btnToggleMenus.textContent = isOpen ? "✕ Ocultar" : "☰ Menus";
      });
      menusDrawer.querySelectorAll(".mobile-drawer-item").forEach((itemBtn) => {
        itemBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          const targetId = itemBtn.dataset.target;
          menusDrawer.classList.add("hidden");
          btnToggleMenus.classList.remove("active");
          btnToggleMenus.textContent = "☰ Menus";
          if (targetId === "btn-menu-inv") {
            window.dispatchEvent(new CustomEvent("toggle_inventory_intent"));
          } else if (targetId) {
            document.getElementById(targetId)?.click();
          }
        });
      });
    }

    if (btnMobileInv) {
      btnMobileInv.addEventListener("click", (e) => {
        e.stopPropagation();
        window.dispatchEvent(new CustomEvent("toggle_inventory_intent"));
      });
    }

    if (window.innerWidth <= 900) {
      if (chatContainer) chatContainer.classList.add("mobile-hud-collapsed");
      if (questTracker) questTracker.classList.add("mobile-hud-collapsed");
    }
    if (btnToggleChat && chatContainer) {
      btnToggleChat.addEventListener("click", (e) => {
        e.stopPropagation();
        chatContainer.classList.toggle("mobile-hud-collapsed");
        btnToggleChat.classList.toggle("active", !chatContainer.classList.contains("mobile-hud-collapsed"));
      });
    }
    if (btnToggleQuest && questTracker) {
      btnToggleQuest.addEventListener("click", (e) => {
        e.stopPropagation();
        questTracker.classList.toggle("mobile-hud-collapsed");
        btnToggleQuest.classList.toggle("active", !questTracker.classList.contains("mobile-hud-collapsed"));
      });
    }

    // Botões touch de habilidade, ataque básico, poção e interagir no pad mobile
    document.querySelectorAll(".touch-action-btn").forEach((btn) => {
      const trigger = (e) => {
        e.preventDefault();
        const action = btn.dataset.action;
        if (action === "potion") {
          window.dispatchEvent(new CustomEvent("quick_potion_intent"));
          return;
        }
        if (action === "interact") {
          window.dispatchEvent(new CustomEvent("space_action_intent"));
          return;
        }
        const slot = parseInt(btn.dataset.slot || "1", 10);
        window.dispatchEvent(new CustomEvent("cast_skill_intent", { detail: { slot } }));
      };
      btn.addEventListener("touchstart", trigger, { passive: false });
      btn.addEventListener("click", trigger);
    });

    // Permite jogar livremente em retrato ou paisagem no celular sem exibir aviso bloqueante
    const orientationTip = document.getElementById("orientation-landscape-tip");
    if (orientationTip) orientationTip.classList.add("hidden");

    // Suporte para ligar/desligar controles touch nas configurações
    const touchSetting = localStorage.getItem("witcher_touch_controls");
    const mobileControlsElem = document.getElementById("mobile-controls");
    if (mobileControlsElem && touchSetting === "disabled") {
      mobileControlsElem.style.display = "none";
    }
  }

  setupZoomAndHeaderControls() {
    // 1. Controles de Zoom na Tela (Botões + / − e Indicador de Ciclo)
    const isTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
    const isMobile = window.innerWidth <= 920 || window.innerHeight <= 500 || isTouch;
    const defaultInitialZoom = isMobile ? 1.25 : 1.35;
    const zoomLevels = [0.75, 1.0, 1.25, 1.35, 1.5];
    let currentZoomIndex = zoomLevels.indexOf(defaultInitialZoom) !== -1 ? zoomLevels.indexOf(defaultInitialZoom) : 3;
    let activeZoom = defaultInitialZoom;

    const zoomLabel = document.getElementById("zoom-value-label");
    if (zoomLabel) {
      zoomLabel.innerText = `${activeZoom.toFixed(2).replace(/\.?0+$/, "")}x`;
    }

    const applyZoom = (newZoom) => {
      activeZoom = Math.max(0.6, Math.min(2.0, Math.round(newZoom * 100) / 100));
      if (zoomLabel) {
        zoomLabel.innerText = `${activeZoom.toFixed(2).replace(/\.?0+$/, "")}x`;
      }
      window.dispatchEvent(new CustomEvent("set_game_zoom", { detail: { zoom: activeZoom } }));
    };

    document.getElementById("btn-zoom-in")?.addEventListener("click", () => {
      applyZoom(activeZoom + 0.15);
    });

    document.getElementById("btn-zoom-out")?.addEventListener("click", () => {
      applyZoom(activeZoom - 0.15);
    });

    document.getElementById("btn-zoom-cycle")?.addEventListener("click", () => {
      currentZoomIndex = (currentZoomIndex + 1) % zoomLevels.length;
      applyZoom(zoomLevels[currentZoomIndex]);
    });

    window.addEventListener("game_zoom_updated", (e) => {
      if (e.detail?.zoom !== undefined) {
        activeZoom = Math.round(e.detail.zoom * 100) / 100;
        if (zoomLabel) {
          zoomLabel.innerText = `${activeZoom.toFixed(2).replace(/\.?0+$/, "")}x`;
        }
      }
    });

    // 2. Botão de Ocultar / Mostrar Menus do Topo da Página (Modo Imersivo)
    const btnToggleTopMenu = document.getElementById("btn-toggle-top-menu");
    const topBar = document.querySelector(".top-menu-bar.tw1-top-bar");
    const toggleIcon = document.getElementById("top-menu-toggle-icon");
    const toggleText = document.getElementById("top-menu-toggle-text");

    let isTopMenuHidden = window.innerWidth <= 768;
    if (isTopMenuHidden) {
      if (topBar) topBar.classList.add("top-menu-collapsed");
      if (btnToggleTopMenu) btnToggleTopMenu.classList.add("collapsed-state");
      if (toggleIcon) toggleIcon.innerText = "▼";
      if (toggleText) toggleText.innerText = "Mostrar Menus";
    }

    btnToggleTopMenu?.addEventListener("click", (e) => {
      e.stopPropagation();
      isTopMenuHidden = !isTopMenuHidden;
      if (topBar) {
        topBar.classList.toggle("top-menu-collapsed", isTopMenuHidden);
      }
      if (btnToggleTopMenu) {
        btnToggleTopMenu.classList.toggle("collapsed-state", isTopMenuHidden);
      }
      if (toggleIcon) {
        toggleIcon.innerText = isTopMenuHidden ? "▼" : "▲";
      }
      if (toggleText) {
        toggleText.innerText = isTopMenuHidden ? "Mostrar Menus" : "Ocultar Menus";
      }
    });
  }

  async loadChangelogList() {
    const container = document.getElementById("changelog-list-container");
    if (!container) return;
    try {
      const res = await fetch("/api/patch-notes");
      const notes = await res.json();
      if (!Array.isArray(notes) || notes.length === 0) {
        container.innerHTML = `<div style="text-align: center; color: #a0aec0; padding: 24px;">Nenhuma atualização registrada no momento. O servidor está rodando a versão estável 2.0.0.</div>`;
        return;
      }
      container.innerHTML = notes.map(n => `
        <article style="background: rgba(22, 17, 13, 0.85); border: 1px solid #5a452e; border-radius: 4px; padding: 12px; margin-bottom: 8px;">
          <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #3d2d1e; padding-bottom: 6px; margin-bottom: 8px;">
            <span style="font-weight: bold; color: #ecc94b; font-size: 0.95rem;">${escapeHtml(n.title || "Atualização do Continente")}</span>
            <span style="font-size: 0.72rem; color: #68d391; background: #1c3324; padding: 2px 6px; border-radius: 3px;">${escapeHtml((n.version || "2.0.0").startsWith("v") ? n.version : "v" + (n.version || "2.0.0"))}</span>
          </div>
          <div style="font-size: 0.82rem; color: #e2e8f0; line-height: 1.45; white-space: pre-line;">${escapeHtml(n.body || n.content || "")}</div>
          <div style="font-size: 0.68rem; color: #718096; margin-top: 6px; text-align: right;">${n.created_at ? escapeHtml(new Date(n.created_at).toLocaleDateString()) : ""}</div>
        </article>
      `).join("");
    } catch (err) {
      container.innerHTML = `<div style="color: #fc8181; padding: 12px;">Falha ao carregar novidades: ${escapeHtml(err.message)}</div>`;
    }
  }

  openNpcShopWindow({ npcId, npcName, shopItems = [] } = {}) {
    this.closeNpcDialog?.();
    this._activeShopNpcId = npcId;
    this._activeShopNpcName = npcName || "Mercador";
    this._activeShopItems = Array.isArray(shopItems) ? shopItems : [];
    this._selectedShopSlot = null;
    this._selectedSellInvId = null;
    this._shopActiveMode = "buy";
    this._shopBuyQty = 1;
    this._shopSellQty = 1;

    if (!this._boundNpcShopData && this.socket) {
      this._boundNpcShopData = true;
      this.socket.on("npc_shop_data", (payload = {}) => {
        if (payload.npcId && payload.npcId === this._activeShopNpcId && Array.isArray(payload.shopItems)) {
          this._activeShopItems = payload.shopItems;
          if (payload.npcName) this._activeShopNpcName = payload.npcName;
          const m = document.getElementById("modal-npc-shop");
          if (m && !m.classList.contains("hidden")) {
            this._renderTw3ShopLayout();
          }
        }
      });
    }

    const modal = document.getElementById("modal-npc-shop");
    if (!modal) return;
    modal.classList.remove("hidden");
    this._renderTw3ShopLayout();
    this.socket?.emit("npc_shop_open", { npcId });
    this.socket?.emit("get_inventory");
  }

  _renderTw3ShopLayout() {
    const modal = document.getElementById("modal-npc-shop");
    const winEl = modal?.querySelector(".witcher-window");
    if (!modal || !winEl) return;

    winEl.style.maxWidth = "1160px";
    winEl.style.width = "96vw";

    const liveGold = Number(this.localPlayerState?.gold ?? this.currentGold ?? 0);
    this.currentGold = liveGold;
    const inv = (Array.isArray(this.inventory) && this.inventory.length > 0)
      ? this.inventory
      : (Array.isArray(this.cachedInventory) ? this.cachedInventory : []);
    const bagCount = inv.filter((i) => !Number(i.equipped)).length;
    const maxSlots = Number(this.localPlayerState?.maxInventorySlots || 60);
    const plyLvl = Number(this.localPlayerState?.level || 1);
    const plyExp = Number(this.localPlayerState?.exp || 0);
    const plyExpNext = Number(this.localPlayerState?.expToNext || 150);

    const rarColors = {
      common: "#9ca3af",
      uncommon: "#22c55e",
      rare: "#3b82f6",
      epic: "#a855f7",
      legendary: "#f59e0b"
    };

    const sellable = inv.filter((it) => !it.equipped && !it.is_equipped && Number(it.quantity || 0) > 0);
    const merchantItems = (this._activeShopItems || []).filter(Boolean);
    const fakeRich = Boolean(this.localPlayerState?.gaunterFakeRichUntil && Date.now() < this.localPlayerState.gaunterFakeRichUntil);

    const selSell = sellable.find((i) => i.id === this._selectedSellInvId) || null;
    const selBuy = (this._selectedShopSlot !== null && merchantItems[this._selectedShopSlot]) ? merchantItems[this._selectedShopSlot] : null;
    const activeEntry = this._shopActiveMode === "sell" ? (selSell || selBuy) : (selBuy || selSell);
    const activeMode = this._shopActiveMode === "sell" && selSell ? "sell" : (selBuy ? "buy" : (selSell ? "sell" : "buy"));

    const buildDetailsCard = (entry, mode) => {
      if (!entry) {
        return `<div class="tw3-shop-details-empty">Clique em qualquer item da <b>Loja (esquerda)</b> para comprar ou da <b>Mochila (direita)</b> para vender e comparar atributos.</div>`;
      }
      const itemId = entry.item_id || entry.itemId || entry.id;
      const iconUrl = entry.icon_url || entry.icon || "/assets/icons/witcher3/icon_tw3_misc_010.png";
      const rarKey = String(entry.rarity || "common").toLowerCase();
      const rarCol = rarColors[rarKey] || "#9ca3af";
      const unitPrice = mode === "sell"
        ? Math.max(1, Math.floor(Number(entry.value || 0) * 0.10))
        : (fakeRich ? 999999999 : Number(entry.price || 0));

      let sb = {};
      try { sb = typeof entry.stat_bonus === "string" ? JSON.parse(entry.stat_bonus || "{}") : (entry.stat_bonus || {}); } catch {}
      const slotGrp = (sl) => {
        const s = String(sl || "").toLowerCase();
        if (["arma_primaria", "mainhand", "weapon", "weapon_any", "weapon_main", "steel_sword"].includes(s)) return "w_main";
        if (["arma_secundaria", "offhand", "weapon_off", "silver_sword"].includes(s)) return "w_off";
        if (["vestimenta", "armor"].includes(s)) return "armor";
        if (["botas", "boots"].includes(s)) return "boots";
        if (s.includes("acessorio") || s === "accessory") return "acc";
        return "";
      };
      const grp = slotGrp(entry.equip_slot);
      const eqItem = (mode === "buy" && grp) ? inv.find((it) => Number(it.equipped) === 1 && slotGrp(it.equip_slot) === grp) : null;
      let eqSb = {};
      if (eqItem) { try { eqSb = typeof eqItem.stat_bonus === "string" ? JSON.parse(eqItem.stat_bonus || "{}") : (eqItem.stat_bonus || {}); } catch {} }

      const metricDefs = [
        ["ATK", (o) => Number(o.attack || o.atk || 0)],
        ["MAT", (o) => Number(o.magic_atk || o.magicAtk || 0)],
        ["DEF", (o) => Number(o.defense || o.def || 0)],
        ["MDEF", (o) => Number(o.magic_def || o.magicDef || 0)],
        ["HP", (o) => Number(o.hp || 0)],
        ["VEL", (o) => Number(o.speed || 0)],
        ["CRIT%", (o) => Number(o.crit_chance || 0)],
        ["CDMG%", (o) => Number(o.crit_damage || 0)],
        ["ESQ%", (o) => Number(o.evasion || 0)]
      ];
      const diffs = [];
      for (const [lbl, fn] of metricDefs) {
        const vNew = fn(sb);
        const vOld = eqItem ? fn(eqSb) : 0;
        if (vNew !== 0 || vOld !== 0) {
          const d = vNew - vOld;
          const col = eqItem ? (d > 0 ? "#68d391" : (d < 0 ? "#fc8181" : "#cbd5e0")) : (vNew > 0 ? "#68d391" : "#fc8181");
          const diffTxt = eqItem ? ` (${d >= 0 ? "+" : ""}${d})` : "";
          diffs.push(`<span style="color:${col};font-weight:700;margin-right:10px;display:inline-block;">${lbl} ${vNew > 0 ? "+" : ""}${vNew}${diffTxt}</span>`);
        }
      }

      const maxQty = mode === "buy" ? 20 : Math.max(1, Number(entry.quantity || 1));
      const rawQty = mode === "buy" ? Number(this._shopBuyQty || 1) : Number(this._shopSellQty || 1);
      const qty = Math.max(1, Math.min(maxQty, rawQty));
      const totalVal = unitPrice * qty;

      return `
        <div>
          <div style="display:flex;align-items:center;gap:12px;">
            <div style="border:2px solid ${rarCol};border-radius:8px;padding:4px;background:#0e0b08;flex-shrink:0;">${this.renderItemIconHtml(iconUrl, entry.name || itemId, 64)}</div>
            <div style="min-width:0;flex:1;">
              <div style="color:${rarCol};font-size:0.95rem;font-weight:800;line-height:1.25;">${escapeHtml(entry.name || itemId)}</div>
              <div style="font-size:0.72rem;color:#a89b82;margin-top:4px;display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                <span>${escapeHtml(rarKey.toUpperCase())}</span>
                <span>•</span>
                <span>${mode === "sell" ? "Venda (10%):" : "Compra:"} <span class="tw-coin-dot"></span> <b style="color:#f6e05e;">${unitPrice.toLocaleString("pt-BR")}</b>/un</span>
              </div>
            </div>
          </div>
          <div style="font-size:0.78rem;color:#d6cfc2;line-height:1.45;margin-top:10px;">${escapeHtml(entry.desc || entry.description || "Item de The Witcher.")}</div>
          ${diffs.length > 0 ? `<div style="margin-top:10px;padding:8px 10px;background:rgba(18,14,10,0.92);border:1px solid #4a3828;border-radius:6px;font-size:0.74rem;line-height:1.5;">${diffs.join("")}${eqItem ? `<div style="color:#9ca3af;font-size:0.68rem;margin-top:4px;">Comparado com equipado: <b>${escapeHtml(eqItem.name)}</b></div>` : ""}</div>` : ""}
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:14px;padding-top:10px;border-top:1px solid #2d2318;flex-wrap:wrap;">
          <div style="display:inline-flex;align-items:center;gap:4px;background:#14100c;border:1px solid #5a4228;border-radius:4px;padding:2px 4px;">
            <button type="button" id="tw3-qty-minus" style="width:26px;height:26px;background:#2d2015;color:#f6e05e;border:none;border-radius:3px;cursor:pointer;font-weight:800;">-</button>
            <span id="tw3-qty-val" style="min-width:26px;text-align:center;font-size:0.8rem;font-weight:700;color:#f0e6d2;">${qty}</span>
            <button type="button" id="tw3-qty-plus" style="width:26px;height:26px;background:#2d2015;color:#f6e05e;border:none;border-radius:3px;cursor:pointer;font-weight:800;">+</button>
          </div>
          ${mode === "buy" ? `
            <button type="button" id="tw3-btn-buy" class="witcher-btn primary-btn" style="padding:7px 14px;font-size:0.78rem;flex:1;">Comprar ${qty}x (<span class="tw-coin-dot"></span> ${totalVal.toLocaleString("pt-BR")})</button>
          ` : `
            <button type="button" id="tw3-btn-sell-qty" class="witcher-btn primary-btn" style="padding:7px 14px;font-size:0.78rem;flex:1;">Vender (10%: <span class="tw-coin-dot"></span> ${totalVal.toLocaleString("pt-BR")})</button>
          `}
        </div>
      `;
    };

    winEl.innerHTML = `
      <div class="tw3-shop-header">
        <div>
          <h3 id="npc-shop-title" style="margin:0;color:#ecc94b;font-size:1.05rem;">LOJA — ${escapeHtml(String(this._activeShopNpcName || "MERCADOR").toUpperCase())}</h3>
          <div style="font-size:0.74rem;color:#a89b82;margin-top:2px;">Nv. ${plyLvl} · ${plyExp.toLocaleString("pt-BR")} / ${plyExpNext.toLocaleString("pt-BR")} EXP</div>
        </div>
        <div style="display:flex;align-items:center;gap:14px;">
          <div style="font-size:0.78rem;color:#cbd5e0;">Mochila: <b style="color:#f6e05e;">${bagCount}/${maxSlots}</b></div>
          <div id="npc-shop-gold" style="font-size:0.86rem;font-weight:800;color:#f6e05e;"><span class="tw-coin-dot"></span> ${liveGold.toLocaleString("pt-BR")} Coroas</div>
          <button type="button" id="btn-close-npc-shop" style="min-width:32px;min-height:32px;background:#2d2015;color:#f0e6d2;border:1px solid #c89b3c;border-radius:4px;cursor:pointer;">✕</button>
        </div>
      </div>
      <div class="tw3-shop-columns">
        <div class="tw3-shop-panel">
          <div class="tw3-shop-panel-title">⚖️ Estoque da Loja (Comprar)</div>
          <div class="tw3-shop-icon-grid" id="tw3-buy-grid">
            ${merchantItems.length === 0 ? `<div style="grid-column:1/-1;color:#718096;font-size:0.76rem;padding:16px;text-align:center;">Sem estoque.</div>` : merchantItems.map((entry, idx) => {
              const itemId = entry.item_id || entry.itemId || entry.id;
              const rKey = String(entry.rarity || "common").toLowerCase();
              const rCol = rarColors[rKey] || "#9ca3af";
              const price = fakeRich ? 999999999 : Number(entry.price || 0);
              const sel = this._shopActiveMode !== "sell" && this._selectedShopSlot === idx;
              return `
                <button type="button" class="tw3-shop-tile ${sel ? "active" : ""}" data-buy-idx="${idx}" style="border-color:${sel ? "#f6e05e" : rCol};" title="${escapeHtml(entry.name || itemId)} — ${price.toLocaleString("pt-BR")}">
                  ${this.renderItemIconHtml(entry.icon_url || entry.icon || "/assets/icons/witcher3/icon_tw3_misc_010.png", entry.name || itemId, 48)}
                  <span class="tw3-tile-price"><span class="tw-coin-dot"></span>${price.toLocaleString("pt-BR")}</span>
                </button>
              `;
            }).join("")}
          </div>
        </div>
        <div class="tw3-shop-panel">
          <div class="tw3-shop-panel-title">🔍 Detalhes &amp; Comparação</div>
          <div class="tw3-shop-details-box" id="tw3-center-details">${buildDetailsCard(activeEntry, activeMode)}</div>
        </div>
        <div class="tw3-shop-panel">
          <div class="tw3-shop-panel-title">🎒 Mochila do Jogador (Vender 10%)</div>
          <div class="tw3-shop-icon-grid" id="tw3-sell-grid">
            ${sellable.length === 0 ? `<div style="grid-column:1/-1;color:#718096;font-size:0.76rem;padding:16px;text-align:center;">Mochila vazia.</div>` : sellable.map((it) => {
              const rKey = String(it.rarity || "common").toLowerCase();
              const rCol = rarColors[rKey] || "#9ca3af";
              const sel = this._shopActiveMode === "sell" && selSell && selSell.id === it.id;
              const sellVal = Math.max(1, Math.floor(Number(it.value || 0) * 0.10));
              return `
                <button type="button" class="tw3-shop-tile ${sel ? "active" : ""}" data-sell-id="${escapeHtml(it.id)}" style="border-color:${sel ? "#f6e05e" : rCol};" title="${escapeHtml(it.name)} (x${it.quantity}) — Venda: ${sellVal.toLocaleString("pt-BR")}">
                  ${this.renderItemIconHtml(it.icon_url || it.icon || "/assets/icons/witcher3/icon_tw3_misc_010.png", it.name, 48)}
                  ${Number(it.quantity) > 1 ? `<span class="tw3-tile-qty">x${Number(it.quantity)}</span>` : ""}
                  <span class="tw3-tile-price"><span class="tw-coin-dot"></span>${sellVal.toLocaleString("pt-BR")}</span>
                </button>
              `;
            }).join("")}
          </div>
        </div>
      </div>
    `;

    winEl.querySelector("#btn-close-npc-shop")?.addEventListener("click", () => this.closeModal("modal-npc-shop"));

    winEl.querySelectorAll("[data-sell-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this._selectedSellInvId = btn.dataset.sellId;
        this._shopActiveMode = "sell";
        this._shopSellQty = 1;
        this._renderTw3ShopLayout();
      });
    });
    winEl.querySelectorAll("[data-buy-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this._selectedShopSlot = Number(btn.dataset.buyIdx);
        this._shopActiveMode = "buy";
        this._shopBuyQty = 1;
        this._renderTw3ShopLayout();
      });
    });

    winEl.querySelector("#tw3-qty-minus")?.addEventListener("click", () => {
      if (activeMode === "sell") {
        this._shopSellQty = Math.max(1, (this._shopSellQty || 1) - 1);
      } else {
        this._shopBuyQty = Math.max(1, (this._shopBuyQty || 1) - 1);
      }
      this._renderTw3ShopLayout();
    });
    winEl.querySelector("#tw3-qty-plus")?.addEventListener("click", () => {
      if (activeMode === "sell" && selSell) {
        const maxQ = Math.max(1, Number(selSell.quantity || 1));
        this._shopSellQty = Math.min(maxQ, (this._shopSellQty || 1) + 1);
      } else {
        this._shopBuyQty = Math.min(20, (this._shopBuyQty || 1) + 1);
      }
      this._renderTw3ShopLayout();
    });
    winEl.querySelector("#tw3-btn-buy")?.addEventListener("click", () => {
      if (!selBuy) return;
      const itemId = selBuy.item_id || selBuy.itemId || selBuy.id;
      this.socket?.emit("shop_buy", { npcId: this._activeShopNpcId, itemId, qty: this._shopBuyQty || 1 });
    });
    winEl.querySelector("#tw3-btn-sell-qty")?.addEventListener("click", () => {
      if (!selSell) return;
      const maxQ = Math.max(1, Number(selSell.quantity || 1));
      const qty = Math.max(1, Math.min(maxQ, Number(this._shopSellQty || 1)));
      window.WitcherAudio?.playSfx("ui_buy_sell", 80);
      this.socket?.emit("shop_sell", { npcId: this._activeShopNpcId, inventoryId: selSell.id, qty });
      if (qty >= maxQ) this._selectedSellInvId = null;
      this._shopSellQty = 1;
    });
  }

  _switchNpcShopTab() {}
  _renderNpcShopGrid() { this._renderTw3ShopLayout(); }
  _renderNpcSellList() { this._renderTw3ShopLayout(); }

  isImageIconUrl(val) {
    return typeof val === "string" && (val.startsWith("/") || val.startsWith("http"));
  }

  renderItemIconHtml(icon, alt = "", sizePx = 28) {
    const val = String(icon || "🎒").trim();
    if (this.isImageIconUrl(val)) {
      return `<img src="${escapeHtml(val)}" alt="${escapeHtml(alt)}" style="width:${sizePx}px; height:${sizePx}px; object-fit:contain; border-radius:4px;">`;
    }
    const fontSize = Math.max(15, Math.round(sizePx * 0.68));
    return `<span class="item-emoji-icon" aria-label="${escapeHtml(alt)}" style="display:inline-flex; align-items:center; justify-content:center; width:${sizePx}px; height:${sizePx}px; font-size:${fontSize}px; line-height:1; border-radius:6px; background:radial-gradient(circle at 35% 30%, rgba(56,42,24,0.92), rgba(18,14,10,0.96)); border:1px solid rgba(200,155,60,0.52); box-shadow:inset 0 1px 2px rgba(255,235,170,0.18), 0 2px 4px rgba(0,0,0,0.55); text-shadow:0 1px 2px rgba(0,0,0,0.75); flex-shrink:0; user-select:none;">${escapeHtml(val)}</span>`;
  }

  applyItemIconToSlot(slotEl, icon, defaultImgSrc, sizePx = 32, imgSelector = "img") {
    if (!slotEl) return;
    const val = String(icon || "").trim();
    const img = slotEl.querySelector(imgSelector);
    let emojiEl = slotEl.querySelector(".slot-emoji-icon");
    if (this.isImageIconUrl(val)) {
      if (img) {
        img.style.display = "";
        img.src = val;
      }
      if (emojiEl) emojiEl.style.display = "none";
    } else if (val) {
      if (img) img.style.display = "none";
      if (!emojiEl) {
        emojiEl = document.createElement("span");
        emojiEl.className = "slot-emoji-icon";
        const fontSize = Math.max(16, Math.round(sizePx * 0.72));
        emojiEl.style.cssText = `display:inline-flex; align-items:center; justify-content:center; width:100%; height:100%; font-size:${fontSize}px; line-height:1; user-select:none; pointer-events:none;`;
        if (img && img.parentElement) {
          img.insertAdjacentElement("afterend", emojiEl);
        } else {
          slotEl.prepend(emojiEl);
        }
      }
      emojiEl.style.display = "inline-flex";
      emojiEl.textContent = val;
    } else {
      if (img && defaultImgSrc) {
        img.style.display = "";
        img.src = defaultImgSrc;
      }
      if (emojiEl) emojiEl.style.display = "none";
    }
  }

  initAdmTestArenaUI() {
    if (this._admTestArenaBound) return;
    this._admTestArenaBound = true;
    this._admArenaTab = "bosses";
    this._admArenaSelected = [];
    this._admArenaCatalog = { bosses: [], monsters: [] };

    const esc = (s) => String(s || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c]));

    this.socket?.off("adm_test_arena_catalog_result");
    this.socket?.on("adm_test_arena_catalog_result", (res) => {
      if (!res?.ok) {
        this.showGameToast?.(res?.error || "Falha ao carregar catálogo da Arena de Testes.", "error");
        return;
      }
      this._admArenaCatalog = {
        bosses: Array.isArray(res.bosses) ? res.bosses : [],
        monsters: Array.isArray(res.monsters) ? res.monsters : []
      };
      this.renderAdmTestArena();
    });

    this.socket?.off("adm_enter_test_arena_result");
    this.socket?.on("adm_enter_test_arena_result", (res) => {
      const btn = document.getElementById("btn-adm-enter-test-arena");
      if (btn) {
        btn.disabled = (this._admArenaSelected?.length || 0) < 1;
        btn.textContent = "Entrar na Arena de Testes";
      }
      if (!res?.ok) {
        this.showGameToast?.(res?.error || "Falha ao entrar na Arena de Testes.", "error");
        return;
      }
      document.getElementById("modal-adm-test-arena")?.classList.add("hidden");
      document.getElementById("modal-dev-gm-shop")?.classList.add("hidden");
      this.syncAdmTestArenaHud("arena_de_testes_adm");
    });

    document.getElementById("btn-close-adm-test-arena")?.addEventListener("click", () => {
      document.getElementById("modal-adm-test-arena")?.classList.add("hidden");
    });

    document.querySelectorAll(".adm-arena-tabs .dev-gm-tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        this._admArenaTab = btn.dataset.arenatab || "bosses";
        this.renderAdmTestArena();
      });
    });

    document.getElementById("adm-arena-search")?.addEventListener("input", () => {
      this.renderAdmTestArena();
    });

    document.getElementById("btn-adm-arena-clear")?.addEventListener("click", () => {
      this._admArenaSelected = [];
      this.renderAdmTestArena();
    });

    document.getElementById("btn-adm-enter-test-arena")?.addEventListener("click", () => {
      const selected = Array.isArray(this._admArenaSelected) ? this._admArenaSelected : [];
      if (selected.length < 1 || selected.length > 3) return;
      const btn = document.getElementById("btn-adm-enter-test-arena");
      if (btn) {
        btn.disabled = true;
        btn.textContent = "Preparando Arena...";
      }
      const lvlInput = document.getElementById("adm-arena-level-input");
      const rawLvl = lvlInput ? Number(lvlInput.value) : null;
      this.socket?.emit("adm_enter_test_arena", {
        monsterCodes: selected.map((x) => x.code),
        playerLevel: Number.isFinite(rawLvl) && rawLvl >= 1 ? rawLvl : undefined
      });
    });

    const applyAdmLevelFromInput = (inputId) => {
      const el = document.getElementById(inputId);
      const val = Number(el?.value);
      if (!Number.isFinite(val) || val < 1 || val > 150) {
        this.showGameToast?.("Informe um nível válido entre 1 e 150.", "warn");
        return;
      }
      this.socket?.emit("adm_set_test_level", { level: Math.round(val) });
    };

    document.getElementById("btn-adm-arena-apply-level")?.addEventListener("click", () => {
      applyAdmLevelFromInput("adm-arena-level-input");
    });
    document.getElementById("btn-adm-hud-apply-level")?.addEventListener("click", () => {
      applyAdmLevelFromInput("adm-hud-level-input");
    });

    this.socket?.off("adm_set_test_level_result");
    this.socket?.on("adm_set_test_level_result", (res) => {
      if (!res?.ok) {
        this.showGameToast?.(res?.error || "Falha ao atualizar nível.", "error");
        return;
      }
      const modalInp = document.getElementById("adm-arena-level-input");
      const hudInp = document.getElementById("adm-hud-level-input");
      if (modalInp) modalInp.value = String(res.level);
      if (hudInp) hudInp.value = String(res.level);
      this.showGameToast?.(`Nível atualizado para ${res.level}!`, "success");
    });

    document.getElementById("btn-adm-hud-swap")?.addEventListener("click", () => {
      this.openAdmTestArenaModal();
    });

    document.getElementById("btn-adm-hud-exit")?.addEventListener("click", () => {
      this.socket?.emit("adm_leave_test_arena");
    });

    this._escHtmlArena = esc;
  }

  openAdmTestArenaModal() {
    const isAdm = Boolean(this._devGmShopData?.isAdmin || this.isAdminAccount || this.localPlayerState?.isAdmin);
    if (!isAdm) return;
    const curLvl = Number(this.localPlayerState?.level || 1);
    const modalInp = document.getElementById("adm-arena-level-input");
    if (modalInp) modalInp.value = String(curLvl);
    document.getElementById("modal-adm-test-arena")?.classList.remove("hidden");
    this.renderAdmTestArena();
    if (!this._admArenaCatalog?.bosses?.length && !this._admArenaCatalog?.monsters?.length) {
      this.socket?.emit("adm_test_arena_catalog");
    }
  }

  syncAdmTestArenaHud(mapId) {
    const hud = document.getElementById("adm-test-arena-hud");
    if (!hud) return;
    const isAdm = Boolean(this._devGmShopData?.isAdmin || this.isAdminAccount || this.localPlayerState?.isAdmin);
    const show = isAdm && mapId === "arena_de_testes_adm";
    hud.classList.toggle("hidden", !show);
    if (show) {
      const hudInp = document.getElementById("adm-hud-level-input");
      if (hudInp) hudInp.value = String(Number(this.localPlayerState?.level || 1));
    }
  }

  renderAdmTestArena() {
    const esc = this._escHtmlArena || ((s) => String(s || ""));
    const tab = this._admArenaTab || "bosses";
    document.querySelectorAll(".adm-arena-tabs .dev-gm-tab-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.arenatab === tab);
    });

    const selected = Array.isArray(this._admArenaSelected) ? this._admArenaSelected : [];
    const pill = document.getElementById("adm-arena-count-pill");
    if (pill) pill.textContent = `Selecionados: ${selected.length}/3`;

    const enterBtn = document.getElementById("btn-adm-enter-test-arena");
    if (enterBtn) {
      enterBtn.disabled = selected.length < 1 || selected.length > 3;
      enterBtn.textContent = "Entrar na Arena de Testes";
    }

    const hintEl = document.getElementById("adm-arena-hint");
    if (hintEl) {
      hintEl.textContent = selected.length === 0
        ? "Escolha entre 1 e 3 criaturas para iniciar."
        : `${selected.length} criatura(s) pronta(s) para invocação na Arena de Testes.`;
    }

    const slotsEl = document.getElementById("adm-arena-slots");
    if (slotsEl) {
      slotsEl.innerHTML = [0, 1, 2].map((idx) => {
        const item = selected[idx];
        if (!item) {
          return `<div class="adm-arena-slot"><span>Slot ${idx + 1}: Vazio</span></div>`;
        }
        return `<div class="adm-arena-slot filled">
          <span><b>${esc(item.name)}</b> (Nv. ${Number(item.level || 1)})</span>
          <button type="button" class="adm-arena-slot-remove" data-slot-idx="${idx}">Remover</button>
        </div>`;
      }).join("");
      slotsEl.querySelectorAll(".adm-arena-slot-remove").forEach((btn) => {
        btn.addEventListener("click", () => {
          const idx = Number(btn.dataset.slotIdx);
          this._admArenaSelected.splice(idx, 1);
          this.renderAdmTestArena();
        });
      });
    }

    const gridEl = document.getElementById("adm-arena-grid");
    if (!gridEl) return;
    const list = tab === "bosses" ? (this._admArenaCatalog?.bosses || []) : (this._admArenaCatalog?.monsters || []);
    const q = String(document.getElementById("adm-arena-search")?.value || "").trim().toLowerCase();
    const filtered = q
      ? list.filter((m) => m.name.toLowerCase().includes(q) || m.code.toLowerCase().includes(q))
      : list;

    if (!list.length) {
      gridEl.innerHTML = `<p style="color:#cbd5e0;">Carregando catálogo de criaturas...</p>`;
      return;
    }
    if (!filtered.length) {
      gridEl.innerHTML = `<p style="color:#cbd5e0;">Nenhuma criatura encontrada para "${esc(q)}".</p>`;
      return;
    }

    const selCodes = new Set(selected.map((x) => x.code));
    gridEl.innerHTML = `<div class="adm-arena-grid">
      ${filtered.map((m) => {
        const isSel = selCodes.has(m.code);
        const spr = encodeURIComponent(m.sprite_key || m.code);
        return `<div class="adm-arena-card ${isSel ? "selected" : ""}" data-code="${esc(m.code)}">
          <div class="dev-gm-skin-preview" style="background-image:url('/sprites_padronizados/${spr}.webp'), url('/sprites_padronizados/${spr}.png');"></div>
          <div class="adm-arena-card-name">${esc(m.name)}</div>
          <div class="adm-arena-card-meta">Nv. ${Number(m.level || 1)} &bull; ${m.is_boss ? "Boss" : "Monstro"}</div>
        </div>`;
      }).join("")}
    </div>`;

    gridEl.querySelectorAll(".adm-arena-card").forEach((card) => {
      card.addEventListener("click", () => {
        const code = card.dataset.code;
        const foundIdx = this._admArenaSelected.findIndex((x) => x.code === code);
        if (foundIdx >= 0) {
          this._admArenaSelected.splice(foundIdx, 1);
          this.renderAdmTestArena();
          return;
        }
        if (this._admArenaSelected.length >= 3) {
          this.showGameToast?.("Limite máximo de 3 criaturas por sessão na Arena de Testes.", "warn");
          return;
        }
        const entry = filtered.find((x) => x.code === code);
        if (entry) {
          this._admArenaSelected.push(entry);
          this.renderAdmTestArena();
        }
      });
    });
  }

  initLugosColiseumUI() {
    if (this._lugosColiseumBound) return;
    this._lugosColiseumBound = true;
    this._lugosPvpTab = "rooms";
    this._lugosRankTab = "characters";
    this._lugosPassStatus = { passes: 0, boughtToday: 0, dailyLimit: 5, price: 150 };
    this._lugosPvpData = { rooms: [], candidates: [], passStatus: this._lugosPassStatus };
    this._activePvpInviteId = null;

    const esc = (s) => String(s || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c]));
    this._escLugos = esc;

    window.addEventListener("open_lugos_pvp_rooms_modal", () => {
      document.getElementById("modal-lugos-pvp")?.classList.remove("hidden");
      this.socket?.emit("pvp_rooms_list");
    });

    window.addEventListener("open_lugos_battle_pass_modal", () => {
      document.getElementById("modal-lugos-battle-pass")?.classList.remove("hidden");
      this.socket?.emit("lugos_get_pass_status");
    });

    window.addEventListener("open_lugos_ranking_modal", (e) => {
      const t = e?.detail?.type || "characters";
      this._lugosRankTab = t;
      document.getElementById("modal-lugos-rankings")?.classList.remove("hidden");
      this.socket?.emit("lugos_get_rankings", { type: t });
    });

    document.getElementById("btn-close-lugos-pvp")?.addEventListener("click", () => {
      document.getElementById("modal-lugos-pvp")?.classList.add("hidden");
    });
    document.getElementById("btn-close-lugos-pass")?.addEventListener("click", () => {
      document.getElementById("modal-lugos-battle-pass")?.classList.add("hidden");
    });
    document.getElementById("btn-close-lugos-rankings")?.addEventListener("click", () => {
      document.getElementById("modal-lugos-rankings")?.classList.add("hidden");
    });
    document.getElementById("btn-pvp-shortcut-buy-pass")?.addEventListener("click", () => {
      document.getElementById("modal-lugos-battle-pass")?.classList.remove("hidden");
      this.socket?.emit("lugos_get_pass_status");
    });

    document.querySelectorAll("[data-pvptab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this._lugosPvpTab = btn.dataset.pvptab || "rooms";
        this.renderLugosPvpRoomsModal();
      });
    });

    document.querySelectorAll("[data-ranktab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this._lugosRankTab = btn.dataset.ranktab || "characters";
        this.socket?.emit("lugos_get_rankings", { type: this._lugosRankTab });
      });
    });

    this.socket?.off("lugos_pass_status");
    this.socket?.on("lugos_pass_status", (status) => {
      this._lugosPassStatus = status || this._lugosPassStatus;
      this.renderLugosBattlePassModal();
    });

    this.socket?.off("lugos_buy_pass_result");
    this.socket?.on("lugos_buy_pass_result", (res) => {
      if (res?.status) this._lugosPassStatus = res.status;
      this.renderLugosBattlePassModal();
      if (!document.getElementById("modal-lugos-pvp")?.classList.contains("hidden")) {
        this.socket?.emit("pvp_rooms_list");
      }
      if (res?.ok) {
        this.showGameToast?.("Passe de Batalha adquirido!", "success");
      } else {
        this.showGameToast?.(res?.error || "Não foi possível comprar o Passe.", "error");
      }
    });

    this.socket?.off("lugos_rankings_data");
    this.socket?.on("lugos_rankings_data", ({ type, rows } = {}) => {
      this._lugosRankTab = type || this._lugosRankTab;
      this.renderLugosRankingsModal(rows || []);
    });

    this.socket?.off("pvp_rooms_list_data");
    this.socket?.on("pvp_rooms_list_data", (data) => {
      this._lugosPvpData = data || { rooms: [], candidates: [], passStatus: this._lugosPassStatus };
      if (data?.passStatus) this._lugosPassStatus = data.passStatus;
      this.renderLugosPvpRoomsModal();
    });

    this.socket?.off("pvp_room_error");
    this.socket?.on("pvp_room_error", (msg) => {
      this.showGameToast?.(msg || "Erro no Coliseu PVP.", "error");
    });

    this.socket?.off("pvp_room_joined");
    this.socket?.on("pvp_room_joined", () => {
      document.getElementById("modal-lugos-pvp")?.classList.add("hidden");
    });

    this.socket?.off("pvp_duel_started");
    this.socket?.on("pvp_duel_started", () => {
      document.getElementById("modal-lugos-pvp")?.classList.add("hidden");
      document.getElementById("modal-pvp-invite-popup")?.classList.add("hidden");
    });

    this.socket?.off("pvp_duel_invite");
    this.socket?.on("pvp_duel_invite", ({ inviteId, fromName } = {}) => {
      this._activePvpInviteId = inviteId;
      const pop = document.getElementById("modal-pvp-invite-popup");
      const txt = document.getElementById("pvp-invite-text");
      if (txt) txt.textContent = `${fromName || "Um guerreiro"} te desafiou para um duelo 1 VS 1 na Arena de Beauclair`;
      pop?.classList.remove("hidden");
      clearTimeout(this._pvpInviteHideTimer);
      this._pvpInviteHideTimer = setTimeout(() => {
        pop?.classList.add("hidden");
      }, 30000);
    });

    document.getElementById("btn-pvp-invite-accept")?.addEventListener("click", () => {
      if (!this._activePvpInviteId) return;
      document.getElementById("modal-pvp-invite-popup")?.classList.add("hidden");
      this.socket?.emit("pvp_respond_invite", { inviteId: this._activePvpInviteId, accept: true });
      this._activePvpInviteId = null;
    });

    document.getElementById("btn-pvp-invite-decline")?.addEventListener("click", () => {
      if (!this._activePvpInviteId) return;
      document.getElementById("modal-pvp-invite-popup")?.classList.add("hidden");
      this.socket?.emit("pvp_respond_invite", { inviteId: this._activePvpInviteId, accept: false });
      this._activePvpInviteId = null;
    });

    this.socket?.off("pvp_duel_state");
    this.socket?.on("pvp_duel_state", (state) => {
      this.renderPvpDuelHud(state);
    });

    this.socket?.off("pvp_duel_ended");
    this.socket?.on("pvp_duel_ended", (res) => {
      document.getElementById("pvp-duel-hud")?.classList.add("hidden");
      this.syncPvpDuelHudForMap("pomarbranco");
      if (res) {
        const reasonMap = { ko: "Nocaute", surrender: "Rendição", disconnect: "Desconexão", timeout: "Tempo Esgotado" };
        const reasonLabel = reasonMap[res.reason] || "Fim do Duelo";
        this.showGameToast?.(`${res.winnerName} venceu ${res.loserName} no Coliseu (${reasonLabel})!`, "success");
      }
    });

    document.getElementById("btn-pvp-surrender")?.addEventListener("click", () => {
      this.socket?.emit("pvp_surrender");
    });
  }

  syncPvpDuelHudForMap(mapId) {
    const inPvp = String(mapId || "").startsWith("pvp_beauclair_");
    const hud = document.getElementById("pvp-duel-hud");
    if (hud && !inPvp) hud.classList.add("hidden");
    const switchBtn = document.getElementById("btn-switch-hero") || document.getElementById("btn-open-hero-switch");
    if (switchBtn) {
      switchBtn.disabled = inPvp;
      switchBtn.style.opacity = inPvp ? "0.4" : "";
      switchBtn.style.pointerEvents = inPvp ? "none" : "";
    }
  }

  renderPvpDuelHud(state) {
    const hud = document.getElementById("pvp-duel-hud");
    const fightersEl = document.getElementById("pvp-duel-fighters");
    const timerEl = document.getElementById("pvp-duel-timer");
    const actionsEl = document.getElementById("pvp-duel-actions");
    if (!hud || !state) return;
    const esc = this._escLugos || ((s) => String(s || ""));
    hud.classList.remove("hidden");

    const renderFighter = (f, labelFallback) => {
      if (!f) {
        return `<div class="pvp-fighter-box"><div class="pvp-fighter-label"><span>${esc(labelFallback)}</span><span>--</span></div><div class="pvp-fighter-bar"><div class="pvp-fighter-fill" style="width:0%"></div></div></div>`;
      }
      const pct = f.maxHp > 0 ? Math.max(0, Math.min(100, Math.round((f.hp / f.maxHp) * 100))) : 0;
      return `<div class="pvp-fighter-box">
        <div class="pvp-fighter-label"><span>${esc(f.name)} (Nv. ${Number(f.level || 1)})</span><span>${Number(f.hp || 0)} / ${Number(f.maxHp || 0)}</span></div>
        <div class="pvp-fighter-bar"><div class="pvp-fighter-fill" style="width:${pct}%"></div></div>
      </div>`;
    };
    if (fightersEl) {
      fightersEl.innerHTML = renderFighter(state.host, "Desafiante") + renderFighter(state.guest, "Aguardando Oponente...");
    }
    if (timerEl) {
      if (state.status === "waiting") {
        timerEl.textContent = "Aguardando oponente entrar na sala...";
      } else if (!state.timerStarted) {
        timerEl.textContent = "Aguardando primeiro golpe... (05:00)";
      } else {
        const sec = Math.max(0, Number(state.remainingSec || 0));
        const mm = String(Math.floor(sec / 60)).padStart(2, "0");
        const ss = String(sec % 60).padStart(2, "0");
        timerEl.textContent = `Tempo Restante: ${mm}:${ss}`;
      }
    }
    if (actionsEl) {
      const btn = document.getElementById("btn-pvp-surrender");
      if (btn) {
        const span = btn.querySelector("span");
        if (span) span.textContent = state.status === "waiting" ? "Fechar Sala e Voltar ao Pomar Branco" : "Render-se";
      }
    }
  }

  renderLugosBattlePassModal() {
    const body = document.getElementById("lugos-pass-body");
    if (!body) return;
    const st = this._lugosPassStatus || { passes: 0, boughtToday: 0, dailyLimit: 5, price: 150 };
    const canBuy = Number(st.boughtToday || 0) < Number(st.dailyLimit || 5);
    body.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:12px;">
        <div class="dev-gm-card" style="padding:12px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
            <span style="color:#cbd5e0;">Passes no Inventário:</span>
            <b style="color:#f6e05e;font-size:1.05rem;">${Number(st.passes || 0)}</b>
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <span style="color:#cbd5e0;">Compras hoje (reseta às 00:01 BRT):</span>
            <b style="color:${canBuy ? "#9ae6b4" : "#fc8181"};">${Number(st.boughtToday || 0)}/${Number(st.dailyLimit || 5)}</b>
          </div>
        </div>
        <button type="button" id="btn-confirm-buy-battle-pass" class="witcher-btn primary-btn" style="padding:10px;" ${canBuy ? "" : "disabled"}>
          ${canBuy ? "Comprar Passe de Batalha (150 Coroas)" : "Limite Diário Atingido (5/5)"}
        </button>
      </div>
    `;
    document.getElementById("btn-confirm-buy-battle-pass")?.addEventListener("click", () => {
      this.socket?.emit("lugos_buy_battle_pass");
    });
  }

  renderLugosPvpRoomsModal() {
    const esc = this._escLugos || ((s) => String(s || ""));
    const tab = this._lugosPvpTab || "rooms";
    document.querySelectorAll("[data-pvptab]").forEach((b) => {
      b.classList.toggle("active", b.dataset.pvptab === tab);
    });
    const st = this._lugosPassStatus || { passes: 0 };
    const pill = document.getElementById("pvp-pass-count-pill");
    if (pill) pill.textContent = `Passes: ${Number(st.passes || 0)}`;

    const body = document.getElementById("lugos-pvp-body");
    if (!body) return;

    if (tab === "create") {
      body.innerHTML = `
        <div class="dev-gm-grid">
          <div class="dev-gm-card">
            <h4 style="margin:0;color:#f6e05e;">Criar Sala Aberta</h4>
            <p style="font-size:12px;color:#cbd5e0;">Qualquer jogador pode entrar para duelar com você na Arena de Beauclair. Requer 1 Passe de Batalha.</p>
            <button type="button" id="btn-pvp-create-open" class="witcher-btn primary-btn" style="margin-top:auto;">Criar Sala Aberta</button>
          </div>
          <div class="dev-gm-card">
            <h4 style="margin:0;color:#f6e05e;">Criar Sala com Senha</h4>
            <p style="font-size:12px;color:#cbd5e0;">Proteja a sala com uma senha para duelar apenas com quem você convidar.</p>
            <input type="text" id="pvp-create-pass-input" class="dev-gm-input" placeholder="Digite a senha da sala...">
            <button type="button" id="btn-pvp-create-locked" class="witcher-btn primary-btn" style="margin-top:auto;">Criar Sala com Senha</button>
          </div>
        </div>
      `;
      document.getElementById("btn-pvp-create-open")?.addEventListener("click", () => {
        this.socket?.emit("pvp_create_room", { password: "" });
      });
      document.getElementById("btn-pvp-create-locked")?.addEventListener("click", () => {
        const pw = document.getElementById("pvp-create-pass-input")?.value || "";
        if (!pw.trim()) return this.showGameToast?.("Informe uma senha para criar sala privada.", "warn");
        this.socket?.emit("pvp_create_room", { password: pw });
      });
      return;
    }

    if (tab === "invite") {
      const candidates = this._lugosPvpData?.candidates || [];
      if (!candidates.length) {
        body.innerHTML = `<p style="color:#cbd5e0;">Nenhum oponente disponível online no momento.</p>`;
        return;
      }
      body.innerHTML = `<div class="pvp-room-list">
        ${candidates.map((c) => `
          <div class="pvp-room-row">
            <div>
              <b style="color:#f6e05e;">${esc(c.name)}</b>
              <div style="font-size:12px;color:#cbd5e0;">Herói: ${esc(c.heroId)} &bull; Nv. ${Number(c.level || 1)}</div>
            </div>
            <button type="button" class="witcher-btn primary-btn btn-pvp-invite-player" data-pid="${esc(c.id)}">Desafiar</button>
          </div>
        `).join("")}
      </div>`;
      body.querySelectorAll(".btn-pvp-invite-player").forEach((btn) => {
        btn.addEventListener("click", () => {
          this.socket?.emit("pvp_send_invite", { targetPlayerId: btn.dataset.pid });
        });
      });
      return;
    }

    // tab === "rooms"
    const rooms = this._lugosPvpData?.rooms || [];
    if (!rooms.length) {
      body.innerHTML = `<p style="color:#cbd5e0;">Nenhuma sala aberta no momento. Crie uma sala ou convide um oponente!</p>`;
      return;
    }
    body.innerHTML = `<div class="pvp-room-list">
      ${rooms.map((r) => `
        <div class="pvp-room-row">
          <div>
            <b style="color:#f6e05e;">Sala de ${esc(r.hostName)}</b>
            <div style="font-size:12px;color:#cbd5e0;">Herói: ${esc(r.hostHero)} &bull; Nv. ${Number(r.hostLevel || 1)} &bull; ${r.hasPassword ? "Com Senha" : "Aberta"}</div>
          </div>
          <div style="display:flex;gap:8px;align-items:center;">
            ${r.hasPassword ? `<input type="password" class="dev-gm-input pvp-join-pw" data-rid="${esc(r.id)}" placeholder="Senha..." style="width:130px;">` : ""}
            <button type="button" class="witcher-btn primary-btn btn-pvp-join-room" data-rid="${esc(r.id)}">Entrar</button>
          </div>
        </div>
      `).join("")}
    </div>`;
    body.querySelectorAll(".btn-pvp-join-room").forEach((btn) => {
      btn.addEventListener("click", () => {
        const rid = btn.dataset.rid;
        const pwInput = body.querySelector(`.pvp-join-pw[data-rid="${rid}"]`);
        this.socket?.emit("pvp_join_room", { roomId: rid, password: pwInput?.value || "" });
      });
    });
  }

  renderLugosRankingsModal(rows = []) {
    const esc = this._escLugos || ((s) => String(s || ""));
    const tab = this._lugosRankTab || "characters";
    document.querySelectorAll("[data-ranktab]").forEach((b) => {
      b.classList.toggle("active", b.dataset.ranktab === tab);
    });
    const titleEl = document.getElementById("lugos-ranking-title");
    if (titleEl) {
      titleEl.textContent = tab === "pvp"
        ? "RANKING DE PVP — COLISEU"
        : (tab === "pve" ? "RANKING DE PVE — CAÇADORES" : "RANKING DE PERSONAGENS (TOP 10)");
    }
    const body = document.getElementById("lugos-rankings-body");
    if (!body) return;
    if (!rows.length) {
      body.innerHTML = `<p style="color:#cbd5e0;">Nenhum registro encontrado ainda neste ranking.</p>`;
      return;
    }
    if (tab === "pvp") {
      body.innerHTML = `<table class="pvp-ranking-table">
        <thead><tr><th>Posição</th><th>Nome do Usuário</th><th>Vitórias</th><th>Derrotas</th></tr></thead>
        <tbody>${rows.map((r) => `<tr><td>#${r.pos}</td><td>${esc(r.username)}</td><td>${r.wins}</td><td>${r.losses}</td></tr>`).join("")}</tbody>
      </table>`;
      return;
    }
    if (tab === "pve") {
      body.innerHTML = `<table class="pvp-ranking-table">
        <thead><tr><th>Posição</th><th>Nome do Usuário</th><th>Capítulo</th><th>Mapa Atual</th></tr></thead>
        <tbody>${rows.map((r) => `<tr><td>#${r.pos}</td><td>${esc(r.username)}</td><td>Capítulo ${r.chapter}</td><td>${esc(r.mapName)}</td></tr>`).join("")}</tbody>
      </table>`;
      return;
    }
    body.innerHTML = `<table class="pvp-ranking-table">
      <thead><tr><th>Posição</th><th>Nome do Usuário</th><th>Personagem</th><th>Level</th></tr></thead>
      <tbody>${rows.map((r) => `<tr><td>#${r.pos}</td><td>${esc(r.username)}</td><td>${esc(r.characterName)}</td><td>${r.level}</td></tr>`).join("")}</tbody>
    </table>`;
  }
}
