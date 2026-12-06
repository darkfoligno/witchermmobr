import { escapeHtml, renderChatMessageHtml, renderPartyMemberRowHtml } from "./safeRender.js";
import { getHeroBothStances, getHeroStanceConfig } from "../data/HeroStances.js";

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

    this.initCustomModalSystem();
    this.initAuthScreen();
    this.initChat();
    this.initQuestTracker();
    this.initModals();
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
      const icon = type === "success" ? "⚔️" : type === "warning" ? "⚠️" : type === "error" ? "💀" : "🐺";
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
    window.addEventListener("local_player_update", (e) => {
      const prevLevel = this.localPlayerState?.level;
      this.localPlayerState = Object.assign(this.localPlayerState || {}, e.detail);
      this.updatePlayerHUD(this.localPlayerState);
      this.updateMinimap(this.localPlayerState);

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
              <img src="${escapeHtml(item.icon || '/assets/icons/it_brain.png')}" alt="${escapeHtml(item.name || 'Loot')}">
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

    this.socket.on("self_stats", (stats) => {
      if (this.localPlayerState) {
        Object.assign(this.localPlayerState, stats);
        this.updatePlayerHUD(this.localPlayerState);
      }
    });

    // 0.1 Troca Rápida de Herói In-Game com Cooldown de 10s
    this.socket.on("player_characters_list", (data) => {
      this.renderSwitchHeroModal(data);
    });

    this.socket.on("switch_hero_success", (data) => {
      this.closeModal("modal-switch-hero");
      if (data.player) {
        this.localPlayerState = data.player;
        this.updatePlayerHUD(data.player);
        this.updateCharacterSheet(data.player);
        if (data.skills) {
          this.setupHotbar(data.skills, data.player.heroId);
        }
        if (data.inventory) {
          this.inventory = data.inventory;
          this.renderInventory(data.inventory);
        }
      }
      this.startHeroSwitchCooldown(data.cooldownMs || 10000);
      window.dispatchEvent(new CustomEvent("local_player_hero_switched", { detail: data }));
    });

    this.socket.on("switch_hero_error", (msg) => {
      if (window.WitcherLoading) window.WitcherLoading.hide();
      this.showGameToast(msg, "warning");
      const btn = document.getElementById("btn-switch-hero");
      if (btn) btn.disabled = false;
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

    // Teclas de atalho para abrir modais
    window.addEventListener("keydown", (e) => {
      // Se ainda estiver na tela de autenticação ou seleção de personagem, não aciona atalhos do jogo
      const authScreen = document.getElementById("auth-screen");
      const selectScreen = document.getElementById("select-screen");
      if ((authScreen && !authScreen.classList.contains("hidden")) || (selectScreen && !selectScreen.classList.contains("hidden"))) {
        return;
      }

      if (document.activeElement && (document.activeElement.tagName === "INPUT" || document.activeElement.tagName === "SELECT" || document.activeElement.tagName === "TEXTAREA")) return;
      if (!e.key) return;

      const key = e.key.toLowerCase();
      if (key === "r") {
        if (this.hotbarItemBindings && this.hotbarItemBindings[7]) this.useBoundItem(7, this.hotbarItemBindings[7]);
        else window.dispatchEvent(new CustomEvent("quick_potion_intent"));
      }
      if (key === "t") {
        if (this.hotbarItemBindings && this.hotbarItemBindings[9]) this.useBoundItem(9, this.hotbarItemBindings[9]);
        else window.dispatchEvent(new CustomEvent("quick_potion_intent"));
      }
      if (key === "i") this.toggleModal("modal-inventory");
      if (key === "c") this.toggleModal("modal-character");
      if (key === "k") this.toggleModal("modal-skills");
      if (key === "p") this.toggleModal("modal-market");
      if (key === "j") this.toggleModal("modal-quests");
      if (key === "m") this.toggleModal("modal-map");
      if (key === "escape") {
        const openModal = document.querySelector(".witcher-modal:not(.hidden)");
        if (openModal) {
          openModal.classList.add("hidden");
        } else {
          this.toggleModal("modal-config");
        }
      }
      if (key === "y") this.toggleModal("modal-achievements");
      if (key === "f") this.toggleModal("modal-party");
      if (key === "l") this.toggleModal("modal-mailbox");
      if (key === "b") this.toggleModal("modal-grimoire");
      if (key === "g") {
        this.showGameToast("🛡️ Sistema de Guildas em breve!", "info");
        this.toggleModal("modal-guild");
      }
    });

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
      this.toggleModal("modal-market");
      this.socket.emit("market_browse");
    });

    window.addEventListener("open_npc_shop_dialog", (e) => {
      this.openNpcShopWindow(e.detail || {});
    });

    window.addEventListener("open_mail_dialog", () => {
      this.toggleModal("modal-mailbox");
      this.socket.emit("mail_list");
    });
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
          btn.textContent = "🙈";
        } else {
          input.type = "password";
          btn.textContent = "👁️";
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

    authForm?.addEventListener("submit", (e) => {
      e.preventDefault();
      clearError();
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
    });

    // 5. Modal Recuperar Senha (Esqueceu a Senha)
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
        quickList.innerHTML = `<button type="button" id="btn-quick-cached" class="quick-user-btn">🐺 ${escapeHtml(cachedUser)}</button>`;
        document.getElementById("btn-quick-cached")?.addEventListener("click", () => {
          clearError();
          document.getElementById("auth-username").value = cachedUser;
          const cachedPwd = localStorage.getItem("witcher_cached_pwd") || "";
          if (cachedPwd) document.getElementById("auth-password").value = cachedPwd;
          const textSpan = btnSubmit?.querySelector(".btn-text");
          if (textSpan) textSpan.textContent = `ENTRANDO COMO ${cachedUser.toUpperCase()}...`;
          if (btnSubmit) btnSubmit.disabled = true;
          this.socket.emit("auth_login", { username: cachedUser, password: cachedPwd });
        });
      } else {
        quickStrip.classList.add("hidden");
      }
    }

    this.socket.on("auth_error", (msg) => {
      showError(msg);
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
      if (data.token) localStorage.setItem("witcher_token", data.token);
      localStorage.setItem("witcher_cached_user", data.username);
      const curPwd = document.getElementById("auth-password")?.value;
      if (curPwd) localStorage.setItem("witcher_cached_pwd", curPwd);

      // Encerra áudio ambiente de login suavemente ao ingressar
      this.fadeAmbientAudio();

      document.getElementById("auth-screen").classList.add("hidden");
      this.socket.emit("get_heroes");
    });

    this.socket.on("heroes_list", (heroes) => {
      this.renderHeroesSelection(heroes);
    });

    this.socket.on("join_error", (msg) => {
      if (window.WitcherLoading) {
        window.WitcherLoading.hide();
      }
      showError(msg);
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
      if (this.audioPlaying) {
        this.masterGain.gain.setTargetAtTime(0.35, this.audioCtx.currentTime, 0.4);
        if (iconSpan) iconSpan.textContent = "🔊";
        if (labelSpan) labelSpan.textContent = "Áudio Ativo";
      } else {
        this.masterGain.gain.setTargetAtTime(0.0001, this.audioCtx.currentTime, 0.3);
        if (iconSpan) iconSpan.textContent = "🔇";
        if (labelSpan) labelSpan.textContent = "Som Ambiente";
      }
    });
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

    const archEl = document.getElementById("showcase-hero-archetype");
    if (archEl) archEl.textContent = `⚔️ ${h.archetype || "Herói de Teméria"}`;

    const hp = Number(h.hp || h.base_hp || 500);
    const energy = Number(h.energy || h.base_energy || 200);
    const attack = Number(h.attack || h.base_attack || 45);
    const defense = Number(h.defense || h.base_defense || 20);
    const speed = Math.round(Number(h.speed || h.base_speed || 120) * 0.58);

    const valHp = document.getElementById("val-hero-hp");
    const barHp = document.getElementById("bar-hero-hp");
    if (valHp) valHp.textContent = hp;
    if (barHp) barHp.style.width = `${Math.min(100, Math.round((hp / 750) * 100))}%`;

    const valEn = document.getElementById("val-hero-energy");
    const barEn = document.getElementById("bar-hero-energy");
    if (valEn) valEn.textContent = energy;
    if (barEn) barEn.style.width = `${Math.min(100, Math.round((energy / 400) * 100))}%`;

    const valAtk = document.getElementById("val-hero-attack");
    const barAtk = document.getElementById("bar-hero-attack");
    if (valAtk) valAtk.textContent = attack;
    if (barAtk) barAtk.style.width = `${Math.min(100, Math.round((attack / 80) * 100))}%`;

    const valDef = document.getElementById("val-hero-defense");
    const barDef = document.getElementById("bar-hero-defense");
    if (valDef) valDef.textContent = defense;
    if (barDef) barDef.style.width = `${Math.min(100, Math.round((defense / 35) * 100))}%`;

    const valSpd = document.getElementById("val-hero-speed");
    const barSpd = document.getElementById("bar-hero-speed");
    if (valSpd) valSpd.textContent = `${speed} px/s`;
    if (barSpd) barSpd.style.width = `${Math.min(100, Math.round((speed / 100) * 100))}%`;

    const descEl = document.getElementById("showcase-hero-desc");
    if (descEl) descEl.textContent = h.description || "Personagem explorando os reinos do Continente.";

    // Habilidades de Classe
    const skillsList = document.getElementById("showcase-skills-list");
    if (skillsList) {
      skillsList.innerHTML = "";
      const heroSkillsMap = {
        geralt: ["Aard", "Igni", "Quen", "Yrden", "Axii", "Torvelinho", "Corte Pesado", "Meditação"],
        triss: ["Bola de Fogo", "Chuva de Meteoros", "Cura Arcana", "Escudo de Chamas", "Chama Vital", "Explosão Ígnea"],
        ciri: ["Lampejo Dimensional", "Corte Temporal", "Fúria das Deusas", "Salto Etéreo", "Execução Relâmpago"],
        yennefer: ["Raios de Alzur", "Tempestade do Caos", "Corvos Espectrais", "Teletransporte", "Barreira Mística"],
        keira: ["Espinhos Arcanos", "Ilusão Hipnótica", "Névoa Protetora", "Brilho Cegante", "Vinhas Venenosas"],
        dandelion: ["Balada Heroica", "Canção Desorientadora", "Harmonia Curativa", "Grito de Provocação", "Ritmo Acelerado"],
        lambert: ["Disparo Preciso", "Virote Perfurante", "Bomba de Fragmentação", "Armadilha de Espinhos", "Investida Brutal"],
        eskel: ["Postura Defensiva", "Poção Fortalecedora", "Contra-Ataque Brutal", "Golpe Sísmico", "Pele de Ferro"],
        zoltan: ["Golpe de Machado", "Ira dos Anões", "Grito de Batalha", "Pancada com Escudo", "Resistência Anã"]
      };

      const skillNames = heroSkillsMap[h.id] || ["Golpe Básico", "Habilidade Especial", "Ataque Pesado"];
      skillNames.forEach(skName => {
        const chip = document.createElement("span");
        chip.className = "showcase-skill-chip";
        chip.style.cssText = "display: inline-flex; align-items: center; gap: 4px; padding: 3px 8px; background: rgba(200, 155, 60, 0.15); border: 1px solid rgba(200, 155, 60, 0.4); border-radius: 4px; font-size: 0.72rem; color: #f0e6d2;";
        chip.innerHTML = `✨ <span>${escapeHtml(skName)}</span>`;
        skillsList.appendChild(chip);
      });
    }
  }

  renderHeroesSelection(heroes) {
    const selectScreen = document.getElementById("select-screen");
    const container = document.getElementById("heroes-grid-container");
    const btnConfirm = document.getElementById("btn-confirm-hero");
    const btnBack = document.getElementById("btn-back-to-login");

    container.innerHTML = "";
    selectScreen.classList.remove("hidden");

    const rosterTitle = document.getElementById("roster-header-title");
    if (rosterTitle) rosterTitle.textContent = `PERSONAGENS DISPONÍVEIS (${heroes.length})`;

    if (btnBack) {
      btnBack.onclick = () => {
        selectScreen.classList.add("hidden");
        document.getElementById("auth-screen")?.classList.remove("hidden");
      };
    }

    let firstCard = null;

    heroes.forEach((h, idx) => {
      const card = document.createElement("div");
      card.className = "hero-card";
      card.dataset.heroId = h.id;

      const spriteKey = encodeURIComponent(h.sprite_key || h.sprite || h.id || "geralt");
      const portraitSrc = `/assets/portraits/${spriteKey}_bust.png`;
      const fallbackSrc = `/sprites_padronizados/${spriteKey}.png`;

      card.innerHTML = `
        <div class="hero-card-header">
          <div class="hero-avatar">
            <img src="${portraitSrc}" data-fallback="${fallbackSrc}" alt="${escapeHtml(h.name)}">
          </div>
          <div class="hero-info">
            <h3 style="margin: 0; font-size: 0.95rem; color: #f0e6d2;">${escapeHtml(h.name)}</h3>
            <span style="font-size: 0.75rem; color: #c89b3c;">${escapeHtml(h.archetype || h.title)}</span>
            <div style="font-size: 0.7rem; color: #48bb78; margin-top: 2px;">Nível 1 • Disponível</div>
          </div>
        </div>
      `;

      card.addEventListener("click", () => {
        document.querySelectorAll(".hero-card").forEach((c) => c.classList.remove("selected"));
        card.classList.add("selected");
        this.selectedHeroId = h.id;
        this.currentHero = h;
        this.updateHeroShowcase(h);
        if (btnConfirm) {
          btnConfirm.disabled = false;
          const textSpan = btnConfirm.querySelector(".btn-text");
          if (textSpan) textSpan.textContent = "ENTRAR NO CONTINENTE";
        }
      });

      container.appendChild(card);

      if (idx === 0) {
        firstCard = card;
      }
    });

    // Seleciona o primeiro herói automaticamente para popular a vitrine
    if (firstCard && heroes.length > 0) {
      firstCard.classList.add("selected");
      this.selectedHeroId = heroes[0].id;
      this.currentHero = heroes[0];
      this.updateHeroShowcase(heroes[0]);
      if (btnConfirm) {
        btnConfirm.disabled = false;
        const textSpan = btnConfirm.querySelector(".btn-text");
        if (textSpan) textSpan.textContent = "ENTRAR NO CONTINENTE";
      }
    }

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
            if (typeof this.showAuthError === "function") {
              this.showAuthError("Tempo limite de resposta do servidor ao carregar o mundo. Tente novamente.");
            } else {
              console.error("[UIManager] Tempo limite de resposta do servidor ao carregar o mundo.");
            }
          }
        }, 12000);

        const urlParams = new URLSearchParams(window.location.search);
        const testMapParam = urlParams.get("testMap") || urlParams.get("map") || undefined;

        this.socket.emit("join_game", {
          token: this.token || localStorage.getItem("witcher_token"),
          userId: this.userId,
          charName: this.username,
          heroId: this.selectedHeroId,
          testMap: testMapParam
        });
      };
    }
  }

  setupHotbar(skills, heroId) {
    this.currentSkills = skills;
    this.hotbarItemBindings = this.hotbarItemBindings || {};
    const signsBox = document.getElementById("hud-hotbar-signs");
    if (signsBox) signsBox.innerHTML = "";

    this.currentHeroSkills = skills;
    const playerLvl = this.localPlayerState?.level || 1;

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
        else if (sName.includes("aard") || sName.includes("ar") || sName.includes("vento")) signClass = "type-aard sign-aard";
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

        const defaultReqLevels = [1, 2, 5, 15, 25, 35, 45, 50];
        const reqLevel = Number(sk.required_level || sk.unlockLevel || sk.unlock_level || defaultReqLevels[slot - 1] || 1);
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
          slotDiv.addEventListener("click", () => {
            window.dispatchEvent(new CustomEvent("cast_skill_intent", { detail: { slot, targetSlot: sk.slot || sk.slot_index || slot } }));
          });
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
    const slotBag = document.getElementById("slot-bag");

    bindDrop(slotR, 7);
    bindDrop(slotF, 8);
    bindDrop(slotT, 9);

    if (slotR) {
      const bound7 = this.hotbarItemBindings[7];
      if (bound7) {
        slotR.title = `${bound7.name} [Tecla R / 7]\nItem Consumível Vinculado`;
        const img = slotR.querySelector("img");
        if (img && bound7.icon_url) img.src = bound7.icon_url;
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
        const img = slotF.querySelector("img");
        if (img && bound8.icon_url) img.src = bound8.icon_url;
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
        const img = slotT.querySelector("img");
        if (img && bound9.icon_url) img.src = bound9.icon_url;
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
    const swallow = (this.inventory || []).filter(i => (i.item_id || "").includes("swallow") || (i.item_id || "").includes("potion_red"));
    const qtyR = swallow.reduce((acc, i) => acc + (i.quantity || 1), 0);
    const rEl = document.getElementById("consumable-qty-r");
    if (rEl) rEl.innerText = qtyR > 0 ? qtyR : (this.hotbarItemBindings[7]?.quantity || 1);

    const vigor = (this.inventory || []).filter(i => (i.item_id || "").includes("energy") || (i.item_id || "").includes("potion_blue"));
    const qtyF = vigor.reduce((acc, i) => acc + (i.quantity || 1), 0);
    const fEl = document.getElementById("consumable-qty-f");
    if (fEl) fEl.innerText = qtyF > 0 ? qtyF : (this.hotbarItemBindings[8]?.quantity || 1);

    const food = (this.inventory || []).filter(i => (i.item_id || "").includes("bread") || (i.item_id || "").includes("meat") || (i.item_id || "").includes("comida"));
    const qtyT = food.reduce((acc, i) => acc + (i.quantity || 1), 0);
    const tEl = document.getElementById("consumable-qty-t");
    if (tEl) tEl.innerText = qtyT > 0 ? qtyT : (this.hotbarItemBindings[9]?.quantity || 1);
  }

  showCombatNotice(title, desc, color = "#ecc94b") {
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
      <div style="font-family: 'MedievalSharp', serif; font-size: 11px; color: #d0c8b8; margin-top: 3px;">${escapeHtml(desc)}</div>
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
    if (!hotbar || !toggleBtn) return;

    let isCollapsed = false;
    const toggle = () => {
      isCollapsed = !isCollapsed;
      hotbar.classList.toggle("collapsed", isCollapsed);
      toggleBtn.innerText = isCollapsed ? "▲" : "▼";
      toggleBtn.title = isCollapsed ? "Expandir Roda de Habilidades [Tecla H]" : "Recolher Roda de Habilidades [Tecla H]";
    };

    toggleBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      toggle();
    });

    window.addEventListener("keydown", (e) => {
      if (e.code === "KeyH" && !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) {
        toggle();
      }
    });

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
      if (iconEl) iconEl.textContent = cfg.icon;
      if (nameEl) nameEl.textContent = cfg.shortLabel;
      btn.title = `${cfg.name} [Tecla Z]\n${cfg.desc}`;
      btn.onmouseenter = (e) => {
        this.showFloatingTooltip(e, `${cfg.icon} ${cfg.name} [Z]`, isActive ? "Postura Ativa" : "Clique ou pressione [Z] para alternar", cfg.desc);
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
      if (interactive && now - this._lastStanceToggleMs < 1500) {
        const rem = ((1500 - (now - this._lastStanceToggleMs)) / 1000).toFixed(1);
        this.showGameToast(`⏳ Aguarde ${rem}s para alternar de postura novamente.`, "info");
        return;
      }
      if (interactive) this._lastStanceToggleMs = now;

      const heroKey = String(this.localPlayerState?.heroId || this.localPlayerState?.sprite || this.selectedHeroId || "geralt").toLowerCase();
      const normalized = (targetMode === "mode_b" || targetMode === "silver" || targetMode === "strong") ? "mode_b" : "mode_a";
      const cfg = getHeroStanceConfig(heroKey, normalized);

      this.syncHeroStanceUI(heroKey, normalized);
      if (this.localPlayerState) {
        this.localPlayerState.activeStance = normalized;
      }

      if (interactive) {
        this.showCombatNotice(`${cfg.icon} ${cfg.name}`, cfg.desc, cfg.color);
        if (this.socket) {
          this.socket.emit("player_toggle_stance", { stance: normalized });
        }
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

    steelBtn?.addEventListener("click", () => handleBtnClick("mode_a"));
    silverBtn?.addEventListener("click", () => handleBtnClick("mode_b"));
    agileBtn?.addEventListener("click", () => handleBtnClick("mode_a"));
    strongBtn?.addEventListener("click", () => handleBtnClick("mode_b"));

    window.addEventListener("keydown", (e) => {
      if (document.activeElement && ["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName)) return;
      if (e.repeat || !e.key) return;
      if (e.key.toLowerCase() === "z") {
        activateHeroMode(this.currentStanceMode === "mode_a" ? "mode_b" : "mode_a", true);
      }
    });
  }

  bindItemToHotbar(slot, itemData) {
    this.hotbarItemBindings[slot] = itemData;
    this.setupHotbar(this.currentSkills, this.selectedHeroId);
  }

  useBoundItem(slot, boundItem) {
    if (this.socket) {
      this.socket.emit("use_item", { inventoryId: boundItem.id, slotIndex: boundItem.slot_index });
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
      if (window.WitcherLoading) {
        window.WitcherLoading.show({
          title: "Trocando de Personagem...",
          subtitle: "Carregando personagem e mapa..."
        });
        window.WitcherLoading.progress(25);
      }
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

      <div class="skill-detail-actions" style="margin-top: 14px;">
        <button type="button" class="witcher-btn primary-btn btn-test-animation" id="btn-test-skill-anim">
          🎬 TESTAR ANIMAÇÃO (VFX)
        </button>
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

    pane.querySelector("#btn-test-skill-anim")?.addEventListener("click", () => {
      this.playSkillPreviewGame(sk);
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
        } else if (skName.includes("aard") || skName.includes("ar") || skId.includes("aard")) {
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

    cdEl.classList.remove("hidden");
    const startTime = Date.now();
    const interval = 100;

    const timer = setInterval(() => {
      const elapsed = Date.now() - startTime;
      const remainingSec = Math.max(0, (durationMs - elapsed) / 1000).toFixed(1);

      if (elapsed >= durationMs) {
        clearInterval(timer);
        cdEl.classList.add("hidden");
        cdEl.innerText = "";
      } else {
        cdEl.innerText = remainingSec;
      }
    }, interval);
  }

  updateHUD(player) {
    return this.updatePlayerHUD(player);
  }

  updatePlayerHUD(player) {
    const portraitEl = document.getElementById("hud-portrait");
    if (portraitEl && player.sprite) {
      portraitEl.style.backgroundImage = `url('/assets/portraits/${player.sprite}_bust.png')`;
      portraitEl.style.backgroundRepeat = "no-repeat";
      portraitEl.style.backgroundPosition = "center";
      portraitEl.style.backgroundSize = "contain";
    }

    if (window.location.search.includes("test_hud_50=1")) {
      player.hp = Math.round(player.maxHp * 0.5);
      player.energy = Math.round(player.maxEnergy * 0.5);
      player.exp = Math.round((player.expToNext || 100) * 0.5);
    }

    const displayName = player.heroName || player.hero?.name || player.name || "Geralt de Rívia";
    const nameEl = document.getElementById("hud-player-name");
    if (nameEl) nameEl.innerText = displayName;
    document.getElementById("hud-player-level").innerText = `Lv. ${player.level || 1}`;

    const hpPercent = Math.max(0, Math.min(100, (player.hp / player.maxHp) * 100));
    const svgHpFill = document.getElementById("svg-hp-fill");
    if (svgHpFill) {
      svgHpFill.setAttribute("width", `${(2185 * (hpPercent / 100)).toFixed(1)}`);
    }
    const legacyHpFill = document.getElementById("hud-hp-fill");
    if (legacyHpFill) legacyHpFill.style.width = `${hpPercent}%`;
    document.getElementById("hud-hp-text").innerText = `${player.hp} / ${player.maxHp}`;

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
    if (player.exp !== undefined && player.exp !== null) {
      this.lastKnownExp = Number(player.exp);
    }
    const curExp = this.lastKnownExp !== undefined ? this.lastKnownExp : (Number(player.exp) || 0);
    const maxExp = player.expToNext || Math.floor(100 * Math.pow(lvl, 1.6) + (lvl - 1) * 25);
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
    const stableGold = this.cachedGold !== undefined ? this.cachedGold : (Number(player.gold) || 50);

    const goldEl = document.getElementById("player-gold-amount");
    if (goldEl) {
      goldEl.innerText = stableGold;
    }

    // Atualiza Badges de Status nos Cabeçalhos dos Modais (The Witcher 3)
    document.querySelectorAll(".val-gold").forEach(el => {
      el.innerText = stableGold.toLocaleString();
    });
    document.querySelectorAll(".val-level").forEach(el => {
      el.innerText = `Nv. ${player.level || 1}`;
    });
    document.querySelectorAll(".val-exp-fill").forEach(el => {
      el.style.width = `${expPercent}%`;
    });

    // Buffs badges
    const buffsContainer = document.getElementById("hud-buffs-container");
    if (buffsContainer && player.buffs) {
      buffsContainer.innerHTML = "";
      if (player.isMeditating) {
        buffsContainer.innerHTML += `<span class="buff-badge">🧘 Meditando</span>`;
      }
      player.buffs.forEach((b) => {
        buffsContainer.innerHTML += `<span class="buff-badge">✨ ${b}</span>`;
      });
    }

    this.updateCharacterSheet(player);
  }

  updatePlayerStats(player) {
    if (player) {
      this.localPlayerState = Object.assign(this.localPlayerState || {}, player);
    }
    this.updatePlayerHUD(player);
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
      const spriteKey = encodeURIComponent(player.sprite || player.heroId || "geralt");
      sheetAvatar.innerHTML = `<img src="/assets/portraits/${spriteKey}_bust.png" data-fallback="/sprites_padronizados/${spriteKey}.png" style="width: 96px; height: 108px; image-rendering: pixelated; object-fit: contain;">`;
    }
    const nameEl = document.getElementById("char-sheet-name");
    const heroDisplayName = (this.currentHero && this.currentHero.name) || player.hero_name || player.heroName || player.hero?.name || "Keira Metz";
    if (nameEl) nameEl.innerText = heroDisplayName;

    const titleEl = document.getElementById("char-sheet-title");
    if (titleEl) {
      const arch = player.archetype || "Aventureiro";
      const title = player.title ? ` - ${player.title}` : "";
      titleEl.innerText = `${arch}${title}`;
    }

    const descEl = document.getElementById("char-sheet-desc");
    if (descEl) {
      descEl.innerText = player.description || "Personagem explorando os reinos do Continente.";
    }

    const lvlEl = document.getElementById("stat-level");
    if (lvlEl) lvlEl.innerText = player.level;

    const hpEl = document.getElementById("stat-hp");
    if (hpEl) hpEl.innerText = `${player.hp} / ${player.maxHp}`;

    const enEl = document.getElementById("stat-energy");
    if (enEl) enEl.innerText = `${player.energy} / ${player.maxEnergy}`;

    const atkEl = document.getElementById("stat-attack");
    if (atkEl) atkEl.innerText = player.attack || 48;

    const defEl = document.getElementById("stat-defense");
    if (defEl) defEl.innerText = player.defense || 25;

    const spdEl = document.getElementById("stat-speed");
    if (spdEl) spdEl.innerText = `${player.speed || 80} px/s`;

    const expEl = document.getElementById("stat-exp");
    const charMaxExp = player.expToNext || Math.floor(100 * Math.pow(player.level || 1, 1.6) + ((player.level || 1) - 1) * 25);
    if (expEl) expEl.innerText = `${player.exp || 0} / ${charMaxExp} EXP`;
  }

  updateMinimap(player) {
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

    // 2. Áreas de Safe Zone do mapa atual (retângulo translúcido verde/azul-claro com borda sutil)
    const activeScene = window.gameScene || window.phaserGame?.scene?.getScene("GameScene");
    const safeZones = activeScene?.safeZones;
    if (Array.isArray(safeZones) && safeZones.length > 0) {
      ctx.save();
      ctx.fillStyle = "rgba(56, 178, 172, 0.22)";
      ctx.strokeStyle = "rgba(129, 230, 217, 0.65)";
      ctx.lineWidth = 1.2;
      for (const z of safeZones) {
        const zx = cx + (Number(z.x || 0) - player.x) * worldScale;
        const zy = cy + (Number(z.y || 0) - player.y) * worldScale;
        const zw = Number(z.w || z.width || 0) * worldScale;
        const zh = Number(z.h || z.height || 0) * worldScale;
        if (zw > 0 && zh > 0) {
          ctx.fillRect(zx, zy, zw, zh);
          ctx.strokeRect(zx, zy, zw, zh);
        }
      }
      ctx.restore();
    }

    // 2.5 NPCs com missão disponível (!) ou entrega (?)
    const npcSprites = activeScene?.npcSprites;
    const npcIndicators = activeScene?.npcQuestIndicators || {};
    if (npcSprites && typeof npcSprites.entries === "function") {
      for (const [id, npc] of npcSprites.entries()) {
        if (!npc || npc.localHidden || !npc.sprite || !npc.sprite.visible) continue;
        const npcKey = String(npc.data?.id || npc.data?.npcId || id || "").toLowerCase();
        const sprKey = String(npc.data?.sprite || npcKey).toLowerCase();
        const qState = npcIndicators[npcKey] || npcIndicators[sprKey] || "none";
        if (qState !== "available" && qState !== "turn_in") continue;

        const dx = (npc.sprite.x - player.x) * worldScale;
        const dy = (npc.sprite.y - player.y) * worldScale;
        const dist = Math.hypot(dx, dy);
        let nx = cx + dx;
        let ny = cy + dy;
        if (dist > radarR - 7) {
          const ang = Math.atan2(dy, dx);
          nx = cx + Math.cos(ang) * (radarR - 7);
          ny = cy + Math.sin(ang) * (radarR - 7);
        }
        ctx.save();
        ctx.fillStyle = "#ffd700";
        ctx.strokeStyle = "#000000";
        ctx.lineWidth = 2.5;
        ctx.font = "bold 12px 'Cinzel', Georgia, serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const sym = qState === "turn_in" ? "?" : "!";
        ctx.strokeText(sym, nx, ny);
        ctx.fillText(sym, nx, ny);
        ctx.restore();
      }
    }

    // 3. Monstros Próximos (Caveira pequena p/ comuns, Caveira vermelha gigante p/ Boss)
    if (this.lastWorldEntities?.monsters) {
      for (const m of this.lastWorldEntities.monsters) {
        if (m.state === "DEAD") continue;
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
          // Monstro comum: Caveira pequena
          ctx.fillStyle = isClamped ? "#cbd5e0" : "#f7fafc";
          ctx.strokeStyle = "#000000";
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.arc(0, -0.5, 3.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillRect(-1.8, 1.8, 3.6, 1.8);
          ctx.fillStyle = "#000000";
          ctx.fillRect(-1.7, -1.3, 1.1, 1.1);
          ctx.fillRect(0.6, -1.3, 1.1, 1.1);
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

    this.socket.on("chat_broadcast", (data) => {
      const msg = document.createElement("div");
      msg.className = `chat-msg ${data.channel || "general"}`;
      msg.dataset.channel = data.channel || "general";
      msg.innerHTML = renderChatMessageHtml(data);
      container.appendChild(msg);
      this.filterChatMessages();
      container.scrollTop = container.scrollHeight;
    });

    this.socket.on("system_event", (data) => {
      const msg = document.createElement("div");
      msg.className = `chat-msg ${data.category || "events"}`;
      msg.dataset.channel = "events";
      msg.innerText = `[Aviso] ${data.text}`;
      container.appendChild(msg);
      this.filterChatMessages();
      container.scrollTop = container.scrollHeight;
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
      const msg = document.createElement("div");
      msg.className = "chat-msg loot";
      msg.dataset.channel = "loot";
      msg.innerText = `[Saque] Você obteve: ${data.item.quantity}x ${data.item.name}!`;
      container.appendChild(msg);
      this.filterChatMessages();
      container.scrollTop = container.scrollHeight;
      this.socket.emit("get_inventory");
    });

    this.socket.on("gold_gained", (data) => {
      const msg = document.createElement("div");
      msg.className = "chat-msg loot";
      msg.dataset.channel = "loot";
      msg.innerText = `[Ouro] ${data.amount >= 0 ? `+${data.amount}` : data.amount} Coroas Temerianas.`;
      container.appendChild(msg);
      this.filterChatMessages();
      container.scrollTop = container.scrollHeight;
    });

    this.socket.on("exp_gained", (data) => {
      const msg = document.createElement("div");
      msg.className = "chat-msg exp";
      msg.dataset.channel = "loot";
      msg.innerText = `[EXP] +${data.amount} Pontos de Experiência obtidos!`;
      if (data.leveledUp) {
        msg.innerHTML += ` <b style="color: #ecc94b;">⭐ SUBIU DE NÍVEL: Nv. ${data.level}! ⭐</b>`;
        window.dispatchEvent(new CustomEvent("player_level_up", { detail: { level: data.level } }));
      }
      container.appendChild(msg);
      this.filterChatMessages();
      container.scrollTop = container.scrollHeight;

      if (this.localPlayerState) {
        if (data.level) this.localPlayerState.level = data.level;
        if (data.currentExp !== undefined) this.localPlayerState.exp = data.currentExp;
        this.updatePlayerHUD(this.localPlayerState);
      }
    });

    this.socket.on("inventory_data", (data) => {
      const items = data.items || data;
      this.inventory = items;
      if (data.gold !== undefined && this.localPlayerState) {
        this.localPlayerState.gold = data.gold;
        this.updatePlayerHUD(this.localPlayerState);
      }
      this.renderInventory(items);
      this.populateMarketSellDropdown(items);
    });

    // Correio Socket Events
    this.socket.on("mail_data", (mails) => {
      this.renderMailbox(mails);
    });

    // Mercado Socket Events
    this.socket.on("market_data", (data) => {
      this.renderMarketBrowse(data.listings || []);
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
        node.style.display = "";
      } else if (tab === "party") {
        node.style.display = (ch === "party") ? "" : "none";
      } else if (tab === "guild") {
        node.style.display = (ch === "guild") ? "" : "none";
      } else if (tab === "events") {
        node.style.display = (ch === "events" || ch === "system") ? "" : "none";
      } else if (tab === "loot") {
        node.style.display = (ch === "loot" || ch === "exp") ? "" : "none";
      }
    });
  }

  initQuestTracker() {
    const btnToggle = document.getElementById("btn-toggle-quest");
    const content = document.getElementById("quest-content");
    if (btnToggle && content) {
      btnToggle.addEventListener("click", () => {
        content.classList.toggle("hidden");
        btnToggle.innerText = content.classList.contains("hidden") ? "+" : "−";
      });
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
    const filtered = allQuests.filter(q => {
      if (activeCategory === "done") return q.status === "done";
      return q.category === activeCategory && q.status !== "done";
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

    if (!this._questSocketBound && this.socket) {
      this._questSocketBound = true;
      this.characterQuestProgress = this.characterQuestProgress || {};
      this.socket.on("quest_sync_data", ({ quests } = {}) => {
        this.characterQuestProgress = {};
        for (const row of (quests || [])) {
          this.characterQuestProgress[row.quest_id] = {
            status: row.status || "active",
            progress: Number(row.progress || 0),
            target_count: Number(row.target_count || 1)
          };
        }
        if (!document.getElementById("modal-quests")?.classList.contains("hidden")) {
          this.renderQuestsList();
        }
      });
      this.socket.on("quest_accepted", (payload = {}) => {
        const { questId, targetCount, status, progress, title, description, levelReq, lore, rewardGold, rewardExp } = payload;
        if (!questId) return;
        this.characterQuestProgress = this.characterQuestProgress || {};
        this.characterQuestProgress[questId] = {
          status: status || "active",
          progress: Number(progress || 0),
          target_count: Number(targetCount || 1)
        };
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
        if (existing) {
          existing.tracked = true;
          this.showQuestDetails(existing);
        }
        this.showGameToast(`📜 Missão aceita: ${existing?.title || questId}!`, "success");
        if (!document.getElementById("modal-quests")?.classList.contains("hidden")) {
          this.renderQuestsList();
        }
      });
      this.socket.on("quest_progress", ({ questId, progress, targetCount } = {}) => {
        if (!questId) return;
        this.characterQuestProgress = this.characterQuestProgress || {};
        const prev = this.characterQuestProgress[questId] || { status: "active" };
        this.characterQuestProgress[questId] = {
          ...prev,
          progress: Number(progress || 0),
          target_count: Number(targetCount || prev.target_count || 1)
        };
        if (this.selectedNotice?.id === questId) {
          this.selectNoticeContract(this.selectedNotice);
          this.showQuestDetails(this.selectedNotice);
        }
      });
      this.socket.on("quest_completed", ({ questId, rewardGold, rewardExp } = {}) => {
        if (!questId) return;
        this.characterQuestProgress = this.characterQuestProgress || {};
        const prev = this.characterQuestProgress[questId] || {};
        this.characterQuestProgress[questId] = {
          ...prev,
          status: "completed",
          progress: Number(prev.target_count || 1),
          target_count: Number(prev.target_count || 1)
        };
        this.showGameToast(`🎉 Missão entregue! +${Number(rewardGold || 0)} Coroas, +${Number(rewardExp || 0)} EXP`, "success");
        this.renderQuestsList();
      });
    }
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
    const canTurnIn = isAccepted && (progress >= targetCount || Boolean(q.target_item_id));

    const cleanLevel = String(q.level || 1).replace(/^nv\.?\s*/i, '');
    if (lvlEl) lvlEl.textContent = `Nv. ${cleanLevel}`;
    if (catEl) catEl.textContent = q.category === "contratos" ? "🐺 CONTRATO DE BRUXO" : "📜 AVISO OFICIAL";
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
        trackBtn.textContent = `📍 VOLTAR AO NPC PARA ENTREGAR (${progress}/${targetCount})`;
        trackBtn.onclick = () => {
          const npcHint = q.npc_id ? `Fale com ${q.npc_id} em Pomar Branco` : "Volte até o NPC que entregou esta missão";
          this.showGameToast(`📜 ${npcHint} para validar a conclusão e resgatar a recompensa!`, "info");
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
    const mainObj = (q.desc || "Completar os objetivos deste contrato.").toUpperCase();
    const subObjectives = (q.objectives && q.objectives.length > 0) ? q.objectives : [{ text: q.desc, done: false }];
    const progBadge = cq ? ` (${progress}/${targetCount})` : "";

    tracker.innerHTML = `
      <div class="tw3-quest-active-item">
        <div class="tw3-quest-title">${escapeHtml(titleText)}${escapeHtml(progBadge)}</div>
        <div class="tw3-quest-main-objective">${escapeHtml(mainObj)}</div>
        <div class="tw3-quest-sub-objectives">
          ${subObjectives.map(obj => {
            const isDone = (typeof obj === 'object' ? obj.done : false) || (cq && cq.status === "completed");
            const text = typeof obj === 'object' ? obj.text : obj;
            return `
              <div class="tw3-quest-sub-step ${isDone ? 'done' : ''}">
                <span class="step-bullet">${isDone ? '✓' : '○'}</span> ${escapeHtml(text)}
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  async initBestiaryModal() {
    try {
      const res = await fetch("/api/bestiary");
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) {
          this.bestiaryData = data;
          this.renderBestiaryCategories();
          this.selectBestiaryCreature(this.bestiaryData[0]);
          return;
        }
      }
    } catch (err) {
      console.warn("[Bestiary] Falha ao consultar /api/bestiary, usando dados locais:", err);
    }

    this.bestiaryData = [
      {
        id: "afogador",
        name: "Afogador",
        category: "Necrófagos",
        danger: "AMEAÇA MODERADA • ESPADA DE PRATA",
        icon: "/assets/icons/witcher3/icon_tw3_monstruoso_001.png",
        sprite: "/assets/icons/witcher3/icon_tw3_monstruoso_001.png",
        quote: "À beira d'água, todo cuidado é pouco. Onde há carniça e lodo, haverá afogadores famintos.",
        lore: "Criaturas imundas nascidas de corpos lançados aos pântanos e rios. Atacam em bandos ferozes e costumam arrastar suas vítimas para o fundo lodoso. Seus ataques são ágeis e desferem garras venenosas.",
        weaknesses: [
          { name: "Óleo Necrófago", icon: "/assets/icons/witcher3/icon_tw3_aceite_001.png" },
          { name: "Sinal Igni", icon: "/assets/icons/witcher3/icon_tw3_runa_001.png" },
          { name: "Bomba Samum", icon: "/assets/icons/witcher3/icon_tw3_bomba_002.png" }
        ]
      },
      {
        id: "ghoul",
        name: "Ghoul Voraz",
        category: "Necrófagos",
        danger: "AMEAÇA ELEVADA • COMBATE EM GRUPO",
        icon: "/assets/icons/witcher3/icon_tw3_monstruoso_003.png",
        sprite: "/assets/icons/witcher3/icon_tw3_monstruoso_003.png",
        quote: "O cheiro de terra revolvida e carne em decomposição anuncia sua aproximação fétida.",
        lore: "Carniçais que saqueiam campos de batalha e cemitérios esquecidos. Quando feridos, entram em frenesi violento regenerando parte de seu vigor se não forem incendiados pelo sinal Igni.",
        weaknesses: [
          { name: "Óleo Necrófago", icon: "/assets/icons/witcher3/icon_tw3_aceite_001.png" },
          { name: "Sinal Igni", icon: "/assets/icons/witcher3/icon_tw3_runa_001.png" },
          { name: "Estrela Dançante", icon: "/assets/icons/witcher3/icon_tw3_bomba_001.png" }
        ]
      },
      {
        id: "nekker",
        name: "Bando de Nekkers",
        category: "Ogroides",
        danger: "AMEAÇA COLETIVA • EMBOSCADA SUBTERRÂNEA",
        icon: "/assets/icons/witcher3/icon_tw3_monstruoso_007.png",
        sprite: "/assets/icons/witcher3/icon_tw3_monstruoso_007.png",
        quote: "Um nekker sozinho é covarde; dez nekkers cercam um cavalo e o derrubam em segundos.",
        lore: "Pequenos e ferozes ogroides que constroem tocas subterrâneas intrincadas. Cavam rapidamente sob a terra e atacam saltando em grupo sobre a presa desavisada.",
        weaknesses: [
          { name: "Óleo de Ogroide", icon: "/assets/icons/witcher3/icon_tw3_aceite_005.png" },
          { name: "Vento do Norte", icon: "/assets/icons/witcher3/icon_tw3_bomba_005.png" },
          { name: "Sinal Aard", icon: "/assets/icons/witcher3/icon_tw3_runa_003.png" }
        ]
      },
      {
        id: "noonwraith",
        name: "Dama do Meio-Dia",
        category: "Espectros",
        danger: "AMEAÇA INCÓRPOREA • MALDIÇÃO DO SOL",
        icon: "/assets/icons/witcher3/icon_tw3_monstruoso_012.png",
        sprite: "/assets/icons/witcher3/icon_tw3_monstruoso_012.png",
        quote: "Dança nos campos de trigo sob o sol ardente, cegando os incautos com poeira e espelhismo.",
        lore: "Espectro vingativo nascido de donzelas mortas violentamente antes do dia de seu matrimônio. Fica incorpórea e imune a danos físicos a menos que seja aprisionada no círculo mágico do sinal Yrden ou banhada por Poeira Lunar.",
        weaknesses: [
          { name: "Sinal Yrden", icon: "/assets/icons/witcher3/icon_tw3_runa_004.png" },
          { name: "Poeira Lunar", icon: "/assets/icons/witcher3/icon_tw3_bomba_004.png" },
          { name: "Óleo de Espectro", icon: "/assets/icons/witcher3/icon_tw3_aceite_002.png" }
        ]
      },
      {
        id: "griffin",
        name: "Grifo Real",
        category: "Relíquias",
        danger: "AMEAÇA LENDÁRIA • PREDADOR AÉREO",
        icon: "/assets/icons/witcher3/icon_tw3_monstruoso_015.png",
        sprite: "/assets/icons/witcher3/icon_tw3_monstruoso_015.png",
        quote: "Metade leão, metade águia. O rei dos céus de Velen e o terror dos comboios reais.",
        lore: "Fera majestosa e letal que nidifica em picos rochosos e desce em mergulho rasante para dilacerar alvos com suas garras pontiagudas. Pode ser forçado a pousar com virotes de besta ou pelo sinal Aard.",
        weaknesses: [
          { name: "Óleo Híbrido", icon: "/assets/icons/witcher3/icon_tw3_aceite_008.png" },
          { name: "Sinal Aard", icon: "/assets/icons/witcher3/icon_tw3_runa_003.png" },
          { name: "Bomba Samum", icon: "/assets/icons/witcher3/icon_tw3_bomba_002.png" }
        ]
      },
      {
        id: "werewolf",
        name: "Lobisomem de Velen",
        category: "Feras",
        danger: "ALTA REGENERAÇÃO • AMALDIÇOADO",
        icon: "/assets/icons/witcher3/icon_tw3_monstruoso_020.png",
        sprite: "/assets/icons/witcher3/icon_tw3_monstruoso_020.png",
        quote: "O lobo dentro do homem é voraz; a besta amaldiçoada nunca dorme nem se sacia.",
        lore: "Homens aprisionados sob a maldição da licantropia. Possuem força descomunal e capacidade de regeneração acelerada que pode ser bloqueada com bombas de Dimetrio ou prata ardente.",
        weaknesses: [
          { name: "Óleo Amaldiçoado", icon: "/assets/icons/witcher3/icon_tw3_aceite_004.png" },
          { name: "Bomba Dimetrio", icon: "/assets/icons/witcher3/icon_tw3_bomba_003.png" },
          { name: "Sinal Igni", icon: "/assets/icons/witcher3/icon_tw3_runa_001.png" }
        ]
      },
      {
        id: "rat",
        name: "Rato Gigante",
        category: "Feras",
        danger: "PRAGA DE ESGOTO • VETOR DE DOENÇAS",
        icon: "/assets/icons/witcher3/icon_tw3_monstruoso_025.png",
        sprite: "/assets/icons/witcher3/icon_tw3_monstruoso_025.png",
        quote: "Roedores mutados por resíduos alquímicos que infestam as galerias de esgoto de Vizima.",
        lore: "Criaturas mutadas pelo lixo de esgotos arcanos. Embora frágeis isoladamente, atacam em enxames vorazes mordendo pernas e calcanhares.",
        weaknesses: [
          { name: "Óleo de Fera", icon: "/assets/icons/witcher3/icon_tw3_aceite_006.png" },
          { name: "Sinal Igni", icon: "/assets/icons/witcher3/icon_tw3_runa_001.png" },
          { name: "Espada de Aço", icon: "/assets/icons/witcher3/icon_tw3_arma_001.png" }
        ]
      }
    ];

    this.renderBestiaryCategories();
    this.selectBestiaryCreature(this.bestiaryData[0]);
  }

  renderBestiaryCategories() {
    const container = document.getElementById("bestiary-categories-container");
    if (!container) return;

    container.innerHTML = "";

    // Agrupa por categoria
    const grouped = {};
    for (const c of this.bestiaryData) {
      if (!grouped[c.category]) grouped[c.category] = [];
      grouped[c.category].push(c);
    }

    for (const [catName, creatures] of Object.entries(grouped)) {
      const groupDiv = document.createElement("div");
      groupDiv.className = "bestiary-cat-group";

      const titleEl = document.createElement("div");
      titleEl.className = "bestiary-cat-title";
      titleEl.innerHTML = `<span>◆ ${escapeHtml(catName.toUpperCase())}</span> <span style="font-size: 0.65rem;">(${creatures.length})</span>`;

      const listDiv = document.createElement("div");
      listDiv.className = "bestiary-cat-list";

      creatures.forEach((creature, idx) => {
        const itemEl = document.createElement("div");
        itemEl.className = `bestiary-entry-item ${creature.id === (this.activeBestiaryCreature?.id || "afogador") ? "active" : ""}`;
        itemEl.dataset.creatureId = creature.id;
        itemEl.innerHTML = `
          <img src="${escapeHtml(creature.icon)}" alt="${escapeHtml(creature.name)}" class="bestiary-entry-icon" />
          <span>${escapeHtml(creature.name)}</span>
        `;

        itemEl.addEventListener("click", () => {
          document.querySelectorAll(".bestiary-entry-item").forEach(el => el.classList.remove("active"));
          itemEl.classList.add("active");
          this.selectBestiaryCreature(creature);
        });

        listDiv.appendChild(itemEl);
      });

      // Alterna expansão
      titleEl.addEventListener("click", () => {
        listDiv.style.display = listDiv.style.display === "none" ? "block" : "none";
      });

      groupDiv.appendChild(titleEl);
      groupDiv.appendChild(listDiv);
      container.appendChild(groupDiv);
    }
  }

  selectBestiaryCreature(creature) {
    if (!creature) return;
    this.activeBestiaryCreature = creature;

    const spriteEl = document.getElementById("bestiary-creature-sprite");
    const dangerEl = document.getElementById("bestiary-creature-danger");
    const catEl = document.getElementById("bestiary-creature-category");
    const nameEl = document.getElementById("bestiary-creature-name");
    const quoteEl = document.getElementById("bestiary-creature-quote");
    const descEl = document.getElementById("bestiary-creature-desc");
    const weakListEl = document.getElementById("bestiary-weakness-icons");

    if (spriteEl) {
      spriteEl.src = creature.sprite || creature.icon;
      spriteEl.alt = creature.name;
    }
    if (dangerEl) dangerEl.textContent = creature.danger;
    if (catEl) catEl.textContent = creature.category.toUpperCase();
    if (nameEl) nameEl.textContent = creature.name;
    if (quoteEl) quoteEl.textContent = `"${creature.quote}"`;
    if (descEl) descEl.textContent = creature.lore;

    if (weakListEl) {
      weakListEl.innerHTML = (creature.weaknesses || []).map(w => `
        <div class="weakness-item-card" title="${escapeHtml(w.name)}">
          <div class="weakness-icon-box">
            <img src="${escapeHtml(w.icon)}" alt="${escapeHtml(w.name)}" />
          </div>
          <span class="weakness-label">${escapeHtml(w.name)}</span>
        </div>
      `).join('');
    }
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
    document.getElementById("btn-menu-map")?.addEventListener("click", () => this.toggleModal("modal-map"));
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

    document.getElementById("btn-cfg-discord")?.addEventListener("click", () => {
      const msg = window.WitcherI18n ? window.WitcherI18n.t("discord_coming_soon") : "🎮 Comunidade Oficial do Discord em breve! Nosso servidor está sendo preparado.";
      this.showGameToast(msg, "info");
    });

    const zoomSelect = document.getElementById("cfg-cam-zoom");
    if (zoomSelect) {
      zoomSelect.addEventListener("change", (e) => {
        const val = parseFloat(e.target.value) || 2.0;
        localStorage.setItem("witcher_cam_zoom", val);
        window.dispatchEvent(new CustomEvent("camera_zoom_changed", { detail: { zoom: val } }));
      });
      const savedZoom = localStorage.getItem("witcher_cam_zoom");
      if (savedZoom) {
        zoomSelect.value = savedZoom;
        window.dispatchEvent(new CustomEvent("camera_zoom_changed", { detail: { zoom: parseFloat(savedZoom) } }));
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
        this.socket.emit("send_chat", { text: `[Convite] Convidou ${this.contextPlayer.name} para o grupo!`, channel: "general" });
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

  showPlayerContextMenu(player, screenX, screenY) {
    this.contextPlayer = player;
    const menu = document.getElementById("player-context-menu");
    const nameEl = document.getElementById("ctx-player-name");
    if (!menu || !nameEl) return;

    nameEl.innerText = `${player.name} (Nv. ${player.level || 1})`;
    menu.style.left = `${Math.min(window.innerWidth - 180, screenX)}px`;
    menu.style.top = `${Math.min(window.innerHeight - 180, screenY)}px`;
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

    spkEl.innerText = speaker || "Avisos de Pomar Branco";
    if (titleEl) {
      if (title) {
        titleEl.innerText = title;
        titleEl.style.display = "inline-block";
      } else {
        titleEl.style.display = "none";
      }
    }
    txtEl.innerText = text;

    // Atualiza portrait grande recortando exatamente o frame frontal (0,0) quando for spritesheet 4x4
    if (portraitEl) {
      if (avatar && (avatar.startsWith("/") || avatar.startsWith("http") || avatar.startsWith("data:"))) {
        const isSheet = avatar.includes("/sprites_padronizados/") || avatar.includes("/assets/sprites/");
        if (isSheet) {
          portraitEl.innerHTML = `<div role="img" aria-label="${escapeHtml(speaker || 'NPC')}" style="width: 100%; height: 100%; background-image: url('${escapeHtml(avatar)}'); background-size: 400% 400%; background-position: 0% 0%; background-repeat: no-repeat; background-color: #140f0b;"></div>`;
        } else {
          portraitEl.innerHTML = `<img src="${escapeHtml(avatar)}" alt="${escapeHtml(speaker || 'NPC')}" style="width: 100%; height: 100%; object-fit: contain; background: #140f0b;">`;
        }
      } else {
        portraitEl.innerHTML = `📜`;
      }
    }

    // Limpa atalho numérico anterior
    if (this._npcDialogKeyHandler) {
      window.removeEventListener("keydown", this._npcDialogKeyHandler, true);
      this._npcDialogKeyHandler = null;
    }

    const choiceButtons = [];

    // Renderiza botões verticais uniformes com numeração [1], [2], [3]
    if (actionsEl) {
      actionsEl.innerHTML = "";
      if (Array.isArray(options) && options.length > 0) {
        options.forEach((opt, idx) => {
          const btn = document.createElement("button");
          btn.className = "npc-choice-btn";
          btn.innerHTML = `<span class="choice-num">[${idx + 1}]</span> <span class="choice-text">${escapeHtml(opt.text || opt.label || "Escolher")}</span>`;

          btn.addEventListener("click", () => {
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
        btnOk.innerHTML = `<span class="choice-num">[1]</span> <span class="choice-text">Continuar</span>`;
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

    // Fallback de cartas medievais autênticas se a lista estiver vazia
    const letterList = (Array.isArray(mails) && mails.length > 0) ? mails : [
      {
        id: "mail_temeria_welcome",
        subject: "Boas-vindas a Vizima & Pomar Branco",
        from_name: "Chancelaria Real de Teméria",
        body: "Saudações, forasteiro. Em nome de Sua Majestade o Rei Foltest, sua presença nestas terras foi registrada. Que sua lâmina proteja os inocentes e sua coragem enfrente as feras do Continente.",
        gold: 150,
        items: [{ itemId: "Pão Rústico de Pomar", qty: 3 }, { itemId: "Poção Andorinha", qty: 1 }],
        claimed: 0,
        is_read: 0
      },
      {
        id: "mail_dandelion_rumors",
        subject: "Contos e Boatos dos Menestréis",
        from_name: "Mestre Dandelion",
        body: "Meu caro amigo! As tavernas de Vizima sussurram sobre criaturas famintas à beira d'água e contratos generosos no Quadro de Avisos. Visite os estalajadeiros e prepare suas poções!",
        gold: 50,
        items: [{ itemId: "Cerveja de Teméria", qty: 2 }],
        claimed: 1,
        is_read: 1
      }
    ];

    if (badge) {
      badge.textContent = "0";
      badge.classList.add("hidden");
      badge.style.display = "none";
    }

    if (!listEl || !viewPane) return;
    listEl.innerHTML = "";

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
          <p style="font-size: 0.75rem; color: #f7d88c; margin: 2px 0;">🪙 Coroas de Ouro: <b>${mail.gold || 0}</b></p>
          <p style="font-size: 0.75rem; color: #cbd5e0; margin: 2px 0;">🎒 Itens: ${itemsText}</p>
        </div>
      </div>

      <div style="margin-top: 14px; display: flex; justify-content: space-between; align-items: center;">
        <button class="witcher-btn danger-btn btn-sm" id="btn-delete-mail" style="font-size: 0.72rem;">🗑️ Excluir Carta</button>
        ${mail.claimed
          ? `<span style="color: #68d391; font-size: 0.8rem; font-weight: bold;">✓ Anexos Resgatados</span>`
          : `<button class="witcher-btn primary-btn" id="btn-claim-mail" style="font-size: 0.75rem;">🎁 COLETAR ANEXOS</button>`}
      </div>
    `;

    document.getElementById("btn-claim-mail")?.addEventListener("click", () => {
      mail.claimed = 1;
      if (this.socket) this.socket.emit("mail_claim", { mailId: mail.id });
      this.renderMailDetail(mail);
    });

    document.getElementById("btn-delete-mail")?.addEventListener("click", () => {
      this.showGameToast("Carta excluída da Caixa de Correio.", "info");
      const card = document.querySelector(".mail-letter-card.selected");
      if (card) card.remove();
      viewPane.innerHTML = `<p class="empty-tip">Selecione uma correspondência para inspecionar os anexos.</p>`;
    });
  }

  renderMarketBrowse(listings) {
    const tbody = document.getElementById("market-listings-tbody");
    if (!tbody) return;
    tbody.innerHTML = "";

    if (listings.length === 0) {
      tbody.innerHTML = `<tr><td colspan="5" class="empty-tip">Nenhum item à venda no momento na Casa de Leilões.</td></tr>`;
      return;
    }

    listings.forEach((l) => {
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td><b style="color: var(--witcher-gold);">${escapeHtml(l.name)}</b></td>
        <td>${Number(l.qty) || 1}</td>
        <td>${escapeHtml(l.seller_name)}</td>
        <td><span style="color: #faf089; font-weight: bold;">💰 ${Number(l.buyout_price || l.min_price) || 0} Coroas</span></td>
        <td>
          <button class="witcher-btn primary-btn btn-buyout" data-listing-id="${escapeHtml(l.id)}" style="padding: 4px 8px; font-size: 0.68rem;">Comprar</button>
        </td>
      `;

      tr.querySelector(".btn-buyout")?.addEventListener("click", async () => {
        const ok = await window.customConfirm(`Deseja arrematar ${l.qty}x ${l.name} por ${l.buyout_price || l.min_price} Coroas?`, "Casa de Leilões");
        if (ok) {
          this.socket.emit("market_buyout", { listingId: l.id });
        }
      });

      tbody.appendChild(tr);
    });
  }

  populateMarketSellDropdown(items) {
    const select = document.getElementById("market-sell-item-select");
    if (!select) return;
    select.innerHTML = `<option value="">Selecione um item do alforje...</option>`;

    items.forEach((it) => {
      const opt = document.createElement("option");
      opt.value = it.id;
      opt.innerText = `${it.name} (${it.quantity} disponíveis)`;
      select.appendChild(opt);
    });
  }

  openModal(modalId) {
    const el = document.getElementById(modalId);
    if (!el) return;
    document.querySelectorAll(".witcher-modal").forEach((m) => m.classList.add("hidden"));
    el.classList.remove("hidden");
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
      }
      if (modalId === "modal-market") {
        this.socket.emit("market_browse");
      }
      if (modalId === "modal-map" && typeof this.loadAndRenderWorldMapFastTravel === "function") {
        this.loadAndRenderWorldMapFastTravel();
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

    const maxSlots = 60;
    const count = Array.isArray(items) ? items.length : 0;
    document.querySelectorAll(".val-slots").forEach(el => {
      el.innerText = `${count}/${maxSlots}`;
    });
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
    const isAcc = (slot) => ["acessorio", "acessorio_1", "acessorio_2", "acessorio_3", "accessory", "helm", "medallion", "amulet", "trophy", "ring"].includes(slot);
    const equippedAccessories = items.filter(i => i.equipped === 1 && isAcc(i.equip_slot));

    const slotDefinitions = [
      { id: "slot-accessory-1", slotKey: "acessorio_1", match: (i) => i.id === equippedAccessories[0]?.id || i.equip_slot === "acessorio_1" || (isAcc(i.equip_slot) && !equippedAccessories.some(ea => ea.id === i.id)), defaultIcon: "/assets/icons/slot_acessorio_1.png", label: "Acessório I" },
      { id: "slot-armor", slotKey: "vestimenta", match: (i) => ["vestimenta", "armor"].includes(i.equip_slot), defaultIcon: "/assets/icons/slot_vestimenta.png", label: "Vestimenta" },
      { id: "slot-gloves", slotKey: "luvas", match: (i) => ["luvas", "gloves"].includes(i.equip_slot), defaultIcon: "/assets/icons/slot_luvas.png", label: "Luvas" },
      { id: "slot-boots", slotKey: "botas", match: (i) => ["botas", "boots"].includes(i.equip_slot), defaultIcon: "/assets/icons/slot_botas.png", label: "Botas" },
      { id: "slot-steel-sword", slotKey: "arma_primaria", match: (i) => i.equip_slot === "arma_primaria" || i.equip_slot === "steel_sword" || (i.equip_slot === "weapon" && (i.code || i.id || "").includes("steel")), defaultIcon: "/assets/icons/slot_arma_primaria.png", label: "Arma Principal" },
      { id: "slot-silver-sword", slotKey: "arma_secundaria", match: (i) => i.equip_slot === "arma_secundaria" || i.equip_slot === "silver_sword" || (i.equip_slot === "weapon" && !(i.code || i.id || "").includes("steel")), defaultIcon: "/assets/icons/slot_arma_secundaria.png", label: "Arma Secundária" },
      { id: "slot-crossbow", slotKey: "arma_alcance", match: (i) => ["arma_alcance", "crossbow"].includes(i.equip_slot), defaultIcon: "/assets/icons/slot_arma_alcance.png", label: "Longo Alcance" },
      { id: "slot-medallion", slotKey: "acessorio_2", match: (i) => i.id === equippedAccessories[1]?.id || i.equip_slot === "acessorio_2", defaultIcon: "/assets/icons/slot_acessorio_2.png", label: "Acessório II" },
      { id: "slot-trophy", slotKey: "acessorio_3", match: (i) => i.id === equippedAccessories[2]?.id || i.equip_slot === "acessorio_3", defaultIcon: "/assets/icons/slot_acessorio_3.png", label: "Acessório III" }
    ];

    slotDefinitions.forEach(slotDef => {
      const slotEl = document.getElementById(slotDef.id);
      if (!slotEl) return;
      const equippedItem = items.find(i => i.equipped === 1 && slotDef.match(i));
      const img = slotEl.querySelector(".gear-slot-img");

      if (equippedItem) {
        slotEl.classList.add("active");
        if (img) {
          img.src = equippedItem.icon_url || typeToDefaultIcon[equippedItem.type] || slotDef.defaultIcon;
        }
        slotEl.title = `${equippedItem.name} (Equipado)\nClique para inspecionar • Duplo clique para desequipar`;
        slotEl.onclick = () => {
          document.querySelectorAll(".gear-slot, .inv-slot").forEach(s => s.classList.remove("selected"));
          slotEl.classList.add("selected");
          this.selectedInventoryItem = equippedItem;
          this.renderItemDetailsAndComparison(equippedItem, null);
          if (btnEquip) { btnEquip.disabled = false; btnEquip.textContent = "Desequipar"; }
          if (btnDrop) { btnDrop.disabled = false; }
        };
        slotEl.ondblclick = () => {
          this.socket.emit("unequip_item", { inventoryId: equippedItem.id });
        };
      } else {
        slotEl.classList.remove("active");
        if (img) img.src = slotDef.defaultIcon;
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
    for (let slot = 0; slot < 20; slot++) {
      const itemRow = bagItems[slot];
      const slotDiv = document.createElement("div");
      slotDiv.className = "inv-slot";
      slotDiv.dataset.slot = slot;

      if (itemRow) {
        slotDiv.draggable = true;
        slotDiv.title = `${itemRow.name} (Qtd: ${itemRow.quantity || 1})\nClique para inspecionar • Duplo clique para ${itemRow.equip_slot ? "equipar" : "usar"}`;

        slotDiv.addEventListener("dragstart", (e) => {
          e.dataTransfer.setData("application/json", JSON.stringify(itemRow));
        });

        const iconSrc = itemRow.icon_url || typeToDefaultIcon[itemRow.type] || "/assets/icons/it_potion_red.png";
        slotDiv.innerHTML = `
          <img src="${escapeHtml(iconSrc)}" alt="${escapeHtml(itemRow.name)}" data-fallback="/assets/icons/it_potion_red.png">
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
          if (btnEquip) {
            btnEquip.disabled = false;
            btnEquip.textContent = itemRow.equip_slot ? "Equipar" : "Consumir / Usar";
          }
          if (btnDrop) { btnDrop.disabled = false; }

          const allies = (this.partyMembers || []).filter(m => m.id !== this.localPlayerState?.id);
          if (btnSendParty) {
            if (allies.length > 0 && itemRow.equipped !== 1) {
              btnSendParty.classList.remove("hidden");
              btnSendParty.disabled = false;
            } else {
              btnSendParty.classList.add("hidden");
              btnSendParty.disabled = true;
            }
          }
        });

        slotDiv.addEventListener("dblclick", () => {
          if (itemRow.equip_slot) {
            this.socket.emit("equip_item", { inventoryId: itemRow.id });
          } else {
            this.socket.emit("use_item", { inventoryId: itemRow.id });
          }
        });
      }

      grid.appendChild(slotDiv);
    }

    // 3. Toolbar de Ações Rápidas (Equipar / Largar)
    if (btnEquip) {
      btnEquip.onclick = () => {
        if (!this.selectedInventoryItem) return;
        if (this.selectedInventoryItem.equipped === 1) {
          this.socket.emit("unequip_item", { inventoryId: this.selectedInventoryItem.id });
        } else if (this.selectedInventoryItem.equip_slot) {
          this.socket.emit("equip_item", { inventoryId: this.selectedInventoryItem.id });
        } else {
          this.socket.emit("use_item", { inventoryId: this.selectedInventoryItem.id });
        }
      };
    }

    if (btnDrop) {
      btnDrop.onclick = async () => {
        if (!this.selectedInventoryItem) return;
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

    let statsHtml = "";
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

    detailsBox.innerHTML = `
      <div style="display: flex; align-items: center; justify-content: space-between;">
        <b style="color: #ffd700; font-size: 0.88rem;">${escapeHtml(selectedItem.name)}</b>
        <span style="color: #c89b3c; font-size: 0.72rem; text-transform: uppercase;">[${escapeHtml(selectedItem.equip_slot || selectedItem.type)}]</span>
      </div>
      <div style="color: #cbd5e1; font-size: 0.76rem; margin: 4px 0 6px 0; line-height: 1.35;">
        ${escapeHtml(selectedItem.description || "Item medieval de The Witcher.")}
      </div>
      <div style="display: flex; justify-content: space-between; font-size: 0.72rem; color: #a89f91;">
        <span>💰 Valor de Venda: <b style="color: #ffd700;">${Number(selectedItem.value) || 1} Coroas</b></span>
        <span>${selectedItem.equipped ? "<b style='color: #48bb78;'>[EM USO]</b>" : "<span style='color: #a0aec0;'>[Na Mochila]</span>"}</span>
      </div>
      ${statsHtml}
    `;
  }

  showFloatingTooltip(e, title, subtitle, desc) {
    let tip = document.getElementById("tw3-floating-tooltip");
    if (!tip) {
      tip = document.createElement("div");
      tip.id = "tw3-floating-tooltip";
      tip.className = "tw3-floating-tooltip";
      document.body.appendChild(tip);
    }
    tip.innerHTML = `
      <div class="tw3-tip-title">${escapeHtml(title)}</div>
      ${subtitle ? `<div class="tw3-tip-subtitle">${escapeHtml(subtitle)}</div>` : ""}
      ${desc ? `<div class="tw3-tip-desc">${escapeHtml(desc)}</div>` : ""}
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

  renderPaperdollHeroSprite(p) {
    const canvas = document.getElementById("paperdoll-sprite-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const state = p || this.localPlayerState || this.player || {};
    const rawKey = ((state && (state.sprite || state.heroId)) || "geralt").toLowerCase();
    const cleanKey = rawKey.replace(/^hero_/, "");

    let spriteUrl = `/sprites_padronizados/${cleanKey}.png`;
    if (window.SPRITES_MANIFEST && window.SPRITES_MANIFEST[rawKey] && window.SPRITES_MANIFEST[rawKey].url) {
      spriteUrl = window.SPRITES_MANIFEST[rawKey].url;
    } else if (window.SPRITES_MANIFEST && window.SPRITES_MANIFEST[cleanKey] && window.SPRITES_MANIFEST[cleanKey].url) {
      spriteUrl = window.SPRITES_MANIFEST[cleanKey].url;
    }

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.imageSmoothingEnabled = false;

      let fw = 32;
      let fh = 48;
      let idleCol = 0;
      let idleRow = 0;

      if (img.width === 96 || Math.abs(img.width / 3 - img.height / 4) < 1) {
        fw = Math.floor(img.width / 3);
        fh = Math.floor(img.height / 4);
        idleCol = 1;
        ctx.drawImage(img, idleCol * fw, idleRow * fh, fw, fh, 0, 0, canvas.width, canvas.height);
      } else {
        fw = Math.floor(img.width / 4);
        fh = Math.floor(img.height / 4);
        idleCol = 0;
        // Para sprites HD (256x256), preserva proporção sem esticar verticalmente
        const drawW = canvas.width;
        const drawH = Math.min(canvas.height, Math.round(drawW * (fh / fw)));
        const drawX = Math.round((canvas.width - drawW) / 2);
        const drawY = canvas.height - drawH - 2;
        ctx.drawImage(img, idleCol * fw, idleRow * fh, fw, fh, drawX, drawY, drawW, drawH);
      }
    };
    img.onerror = () => {
      if (spriteUrl !== "/sprites_padronizados/geralt.png") {
        img.src = "/sprites_padronizados/geralt.png";
      }
    };
    img.src = spriteUrl;
  }

  initRegionalMaps() {
    let selectedMapId = "pomarbranco";
    let readyMapsList = [];

    const ATLAS_META = {
      pomarbranco: { group: "hub", order: 1, lvl: "Cidade Hub (Livre)", boss: "Nenhum (Zona Segura)", unlockedByDefault: true },
      encruzilhadadopomar: { group: "velen", order: 10, lvl: "Nv. 1–5", boss: "Grifo Real", unlockedByDefault: true },
      ilhatarrafa: { group: "velen", order: 11, lvl: "Nv. 6–10", boss: "Dama Bubônica (Pesta)" },
      midcopse: { group: "velen", order: 12, lvl: "Nv. 11–17", boss: "Jenny dos Bosques" },
      ruinascarbonizadas: { group: "velen", order: 13, lvl: "Nv. 18–25", boss: "Cocatriz (O Gritador)" },
      lindenvale: { group: "velen", order: 14, lvl: "Nv. 26–33", boss: "Mourntart (Bruxa Sepulcral)" },
      byways: { group: "velen", order: 15, lvl: "Nv. 34–40", boss: "Sarasti (Ekimmu)" },
      minadoirmao: { group: "velen", order: 16, lvl: "Nv. 41–45", boss: "Harrisi" },
      carvalhoancestral: { group: "velen", order: 17, lvl: "Nv. 46–50", boss: "Liche Ancestral" },
      pantanoretorcido: { group: "velen", order: 18, lvl: "Nv. 51–55", boss: "Demônio (Fiend)" },
      poleirodocorvo: { group: "velen", order: 19, lvl: "Nv. 56–60", boss: "Fetulho" },
      undvik: { group: "endgame", order: 30, lvl: "Nv. 50–60 (End-Game)", boss: "Nithral (Caçada Selvagem)" },
      kaermorhen: { group: "endgame", order: 31, lvl: "World Boss", boss: "World Boss Ativo" },
      drakkar: { group: "endgame", order: 32, lvl: "Arena 3vs3", boss: "Duelo de Skellige" }
    };

    const doFastTravel = (mapId) => {
      this.closeModal("modal-map");
      if (window.WitcherLoading) {
        window.WitcherLoading.show({
          title: "Iniciando Viagem Rápida...",
          subtitle: "Percorrendo os caminhos do Continente..."
        });
        window.WitcherLoading.progress(25);
      }
      this.socket.emit("fast_travel_to_map", { targetMapId: mapId });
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

      if (titleEl) titleEl.innerText = map.name;
      if (lvlEl) lvlEl.innerText = meta.lvl || "Região";
      if (imgEl) imgEl.src = map.bgImage || `/assets/maps/${map.id}.png`;

      const unlocked = Boolean(meta.unlockedByDefault || map.is_default_spawn);
      if (statusEl) {
        statusEl.textContent = unlocked ? "🔓 Desbloqueado" : "🧭 Via Portal / Missão";
        statusEl.style.color = unlocked ? "#9ae6b4" : "#f6e05e";
        statusEl.style.borderColor = unlocked ? "#48bb78" : "#d69e2e";
      }

      const bossText = map.boss
        ? `${map.boss.name}${map.boss.respawn_time ? ` • Respawn: ${map.boss.respawn_time}` : ""}`
        : (meta.boss || "");
      if (bossWrap) bossWrap.style.display = bossText ? "block" : "none";
      if (bossEl) bossEl.innerText = bossText;

      const monstersText = Array.isArray(map.monsters) && map.monsters.length > 0
        ? map.monsters.map((m) => m.name || m).join(", ")
        : "";
      if (monstersWrap) monstersWrap.style.display = monstersText ? "block" : "none";
      if (monstersEl) monstersEl.innerText = monstersText;
    };

    const loadAndRenderMaps = async () => {
      try {
        const res = await fetch("/api/maps/ready");
        readyMapsList = await res.json();
      } catch (err) {
        console.warn("[FastTravel] Erro ao carregar mapas:", err);
      }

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

      const listEl = document.getElementById("map-atlas-list");
      if (listEl) {
        const groups = [
          { key: "hub", label: "🏰 Cidade Hub" },
          { key: "velen", label: "⚔️ Arco 1 — Velen (Por Nível)" },
          { key: "endgame", label: "❄️ Especial / End-Game" }
        ];
        listEl.innerHTML = "";
        for (const g of groups) {
          const items = readyMapsList.filter((m) => (ATLAS_META[m.id]?.group || "velen") === g.key);
          if (items.length === 0) continue;
          const hdr = document.createElement("div");
          hdr.style.cssText = "font-size:0.72rem; color:#ecc94b; font-weight:bold; text-transform:uppercase; letter-spacing:0.6px; margin:6px 2px 2px 2px; border-bottom:1px solid #3d2c1c; padding-bottom:2px;";
          hdr.textContent = g.label;
          listEl.appendChild(hdr);

          for (const m of items) {
            const meta = ATLAS_META[m.id] || {};
            const btn = document.createElement("button");
            btn.type = "button";
            const isActive = m.id === selectedMapId;
            btn.style.cssText = `
              display:flex; justify-content:space-between; align-items:center; width:100%; text-align:left;
              padding:6px 8px; border-radius:4px; cursor:pointer; font-size:0.78rem;
              background:${isActive ? "#3a2816" : "rgba(26,20,14,0.85)"};
              border:1px solid ${isActive ? "#ecc94b" : "#4a3828"};
              color:${isActive ? "#fff5d6" : "#e2e8f0"};
            `;
            btn.innerHTML = `<span style="font-weight:bold; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escapeHtml(m.name)}</span><span style="font-size:0.68rem; color:#cbd5e0; margin-left:6px; white-space:nowrap;">${escapeHtml(meta.lvl || "")}</span>`;
            btn.onclick = () => {
              selectedMapId = m.id;
              loadAndRenderMaps();
            };
            listEl.appendChild(btn);
          }
        }
      }

      updateIntelCard(selectedMapId);
    };

    document.getElementById("btn-travel-selected-region")?.addEventListener("click", () => {
      doFastTravel(selectedMapId);
    });

    this.loadAndRenderWorldMapFastTravel = loadAndRenderMaps;
    loadAndRenderMaps();
  }

  initMobileControls() {
    const joystickZone = document.getElementById("joystick-zone");
    const thumb = document.getElementById("joystick-thumb");
    if (!joystickZone || !thumb) return;

    let isTouching = false;
    let startX = 0;
    let startY = 0;
    let lastEmitTime = 0;
    const THROTTLE_MS = 60; // 60ms throttling para envio suave via Socket
    const DEADZONE = 8; // Zona morta de 8px contra toques acidentais

    const handleStart = () => {
      isTouching = true;
      const rect = joystickZone.getBoundingClientRect();
      startX = rect.left + rect.width / 2;
      startY = rect.top + rect.height / 2;
    };

    const handleMove = (e) => {
      if (!isTouching) return;
      const touch = e.touches ? e.touches[0] : e;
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

    const handleEnd = () => {
      isTouching = false;
      thumb.style.transform = "translate(0px, 0px)";
      window.dispatchEvent(new CustomEvent("mobile_joystick_move", {
        detail: { normX: 0, normY: 0 }
      }));
    };

    joystickZone.addEventListener("touchstart", handleStart, { passive: false });
    window.addEventListener("touchmove", handleMove, { passive: false });
    window.addEventListener("touchend", handleEnd);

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

    // Notificação / Dica de orientação paisagem
    const orientationTip = document.getElementById("orientation-landscape-tip");
    const btnCloseTip = document.getElementById("btn-close-orientation-tip");
    let tipDismissed = false;

    if (btnCloseTip && orientationTip) {
      btnCloseTip.addEventListener("click", () => {
        tipDismissed = true;
        orientationTip.classList.add("hidden");
      });
    }

    const checkOrientation = () => {
      if (!orientationTip || tipDismissed) return;
      const isMobile = window.innerWidth <= 900 || ("ontouchstart" in window);
      const isPortrait = window.innerHeight > window.innerWidth;
      if (isMobile && isPortrait) {
        orientationTip.classList.remove("hidden");
      } else {
        orientationTip.classList.add("hidden");
      }
    };

    window.addEventListener("resize", checkOrientation);
    window.addEventListener("orientationchange", checkOrientation);
    setTimeout(checkOrientation, 1500);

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
            <span style="font-weight: bold; color: #ecc94b; font-size: 0.95rem;">${n.title || 'Atualização do Continente'}</span>
            <span style="font-size: 0.72rem; color: #68d391; background: #1c3324; padding: 2px 6px; border-radius: 3px;">${(n.version || '2.0.0').startsWith('v') ? n.version : 'v' + (n.version || '2.0.0')}</span>
          </div>
          <div style="font-size: 0.82rem; color: #e2e8f0; line-height: 1.45; white-space: pre-line;">${n.body || n.content || ''}</div>
          <div style="font-size: 0.68rem; color: #718096; margin-top: 6px; text-align: right;">${n.created_at ? new Date(n.created_at).toLocaleDateString() : ''}</div>
        </article>
      `).join("");
    } catch (err) {
      container.innerHTML = `<div style="color: #fc8181; padding: 12px;">Falha ao carregar novidades: ${escapeHtml(err.message)}</div>`;
    }
  }

  openNpcShopWindow({ npcId, npcName, shopItems = [], initialTab = "buy" } = {}) {
    this._activeShopNpcId = npcId;
    this._activeShopNpcName = npcName || "Mercador";
    this._activeShopItems = Array.isArray(shopItems) ? shopItems.slice(0, 20) : [];
    this._selectedShopSlot = null;

    const modal = document.getElementById("modal-npc-shop");
    const titleEl = document.getElementById("npc-shop-title");
    const goldEl = document.getElementById("npc-shop-gold");
    if (!modal) return;
    if (titleEl) titleEl.textContent = `🌿 Loja de ${this._activeShopNpcName}`;
    if (goldEl) goldEl.textContent = `💰 ${Number(this.currentGold || 0)} Coroas`;

    modal.classList.remove("hidden");
    this._switchNpcShopTab(initialTab);
    this._renderNpcShopGrid();
    this.socket?.emit("get_inventory");
  }

  _switchNpcShopTab(tab = "buy") {
    const buyPane = document.getElementById("npc-shop-buy-pane");
    const sellPane = document.getElementById("npc-shop-sell-pane");
    const btnBuy = document.getElementById("btn-npc-shop-tab-buy");
    const btnSell = document.getElementById("btn-npc-shop-tab-sell");
    const isBuy = tab === "buy";
    buyPane?.classList.toggle("hidden", !isBuy);
    sellPane?.classList.toggle("hidden", isBuy);
    btnBuy?.classList.toggle("primary-btn", isBuy);
    btnSell?.classList.toggle("primary-btn", !isBuy);
    if (!isBuy) this._renderNpcSellList();
  }

  _renderNpcShopGrid() {
    const grid = document.getElementById("npc-shop-grid");
    const selName = document.getElementById("npc-shop-sel-name");
    const selDesc = document.getElementById("npc-shop-sel-desc");
    const btn1 = document.getElementById("btn-npc-shop-buy-1");
    const btn5 = document.getElementById("btn-npc-shop-buy-5");
    if (!grid) return;

    grid.innerHTML = "";
    const items = this._activeShopItems || [];
    const fakeRich = Boolean(this.localPlayerState?.gaunterFakeRichUntil && Date.now() < this.localPlayerState.gaunterFakeRichUntil);
    for (let i = 0; i < 20; i++) {
      const entry = items[i] || null;
      const cell = document.createElement("button");
      cell.type = "button";
      cell.style.cssText = `
        height: 68px; background: rgba(14,10,7,0.92); border: 1px solid ${this._selectedShopSlot === i ? "#f6e05e" : "#4a3828"};
        border-radius: 4px; display: flex; flex-direction: column; align-items: center; justify-content: center;
        padding: 4px; cursor: ${entry ? "pointer" : "default"}; position: relative;
      `;
      if (entry) {
        const itemId = entry.item_id || entry.itemId || entry.id;
        const iconUrl = entry.icon_url || "/assets/icons/witcher3/icon_tw3_pocion_001.png";
        const shownPrice = fakeRich ? 999999999 : Number(entry.price || 0);
        cell.title = `${entry.name || itemId} — ${shownPrice} Coroas`;
        cell.innerHTML = `
          <img src="${escapeHtml(iconUrl)}" alt="${escapeHtml(entry.name || itemId)}" style="width:32px; height:32px; object-fit:contain;">
          <span style="font-size:0.65rem; color:#f6e05e; font-weight:bold; margin-top:2px;">${shownPrice}g</span>
        `;
        cell.onclick = () => {
          this._selectedShopSlot = i;
          this._renderNpcShopGrid();
          if (selName) selName.textContent = `${entry.name || itemId} (${shownPrice} Coroas)`;
          if (selDesc) selDesc.textContent = entry.desc || "Suprimento preparado para bruxos.";
          if (btn1) {
            btn1.disabled = false;
            btn1.onclick = () => this.socket?.emit("shop_buy", { npcId: this._activeShopNpcId, itemId, qty: 1 });
          }
          if (btn5) {
            btn5.disabled = false;
            btn5.onclick = () => this.socket?.emit("shop_buy", { npcId: this._activeShopNpcId, itemId, qty: 5 });
          }
        };
      } else {
        cell.disabled = true;
        cell.innerHTML = `<span style="font-size:0.62rem; color:#4a3828;">Slot ${i + 1}</span>`;
      }
      grid.appendChild(cell);
    }
    if (this._selectedShopSlot === null && btn1 && btn5) {
      btn1.disabled = true;
      btn5.disabled = true;
    }
  }

  _renderNpcSellList() {
    const list = document.getElementById("npc-shop-sell-list");
    const goldEl = document.getElementById("npc-shop-gold");
    if (goldEl) goldEl.textContent = `💰 ${Number(this.currentGold || 0)} Coroas`;
    if (!list) return;

    const inv = Array.isArray(this.cachedInventory) ? this.cachedInventory : [];
    const sellable = inv.filter((it) => !it.equipped && !it.is_equipped && Number(it.quantity || 0) > 0);
    if (sellable.length === 0) {
      list.innerHTML = `<div style="color:#718096; font-size:0.8rem; padding:12px; text-align:center;">Nenhum item disponível no alforje para venda.</div>`;
      return;
    }

    list.innerHTML = "";
    sellable.forEach((it) => {
      const unitSell = Math.max(1, Math.floor(Number(it.value || 0) * 0.5));
      const row = document.createElement("div");
      row.style.cssText = "display:flex; align-items:center; justify-content:space-between; gap:8px; padding:6px 10px; background:rgba(14,10,7,0.85); border:1px solid #4a3828; border-radius:4px;";
      row.innerHTML = `
        <div style="display:flex; align-items:center; gap:8px; min-width:0;">
          <img src="${escapeHtml(it.icon_url || "/assets/icons/witcher3/icon_tw3_pocion_001.png")}" style="width:28px; height:28px; object-fit:contain;">
          <div style="min-width:0;">
            <div style="color:#e2e8f0; font-size:0.8rem; font-weight:bold;">${escapeHtml(it.name || it.item_id)} <span style="color:#a0aec0;">x${it.quantity}</span></div>
            <div style="color:#f6e05e; font-size:0.7rem;">Valor de venda (50%): ${unitSell} Coroas/un</div>
          </div>
        </div>
        <div style="display:flex; gap:6px;">
          <button type="button" class="witcher-btn btn-sell-1" style="padding:4px 8px; font-size:0.74rem;">Vender 1 (${unitSell}g)</button>
          ${Number(it.quantity) > 1 ? `<button type="button" class="witcher-btn btn-sell-all" style="padding:4px 8px; font-size:0.74rem;">Tudo (${unitSell * Number(it.quantity)}g)</button>` : ""}
        </div>
      `;
      row.querySelector(".btn-sell-1").onclick = () => {
        this.socket?.emit("shop_sell", { npcId: this._activeShopNpcId, inventoryId: it.id, qty: 1 });
        setTimeout(() => this._renderNpcSellList(), 250);
      };
      row.querySelector(".btn-sell-all")?.addEventListener("click", () => {
        this.socket?.emit("shop_sell", { npcId: this._activeShopNpcId, inventoryId: it.id, qty: Number(it.quantity) });
        setTimeout(() => this._renderNpcSellList(), 250);
      });
      list.appendChild(row);
    });
  }
}
