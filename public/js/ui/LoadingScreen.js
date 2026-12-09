export class LoadingScreen {
  constructor() {
    this.container = null;
    this.progressBarFill = null;
    this.progressPercent = null;
    this.titleEl = null;
    this.subtitleEl = null;
    this.tipEl = null;
    this.tips = [
      "DICA: O sinal de Igni é altamente eficaz contra monstros vulneráveis ao fogo.",
      "DICA: Lembre-se de aplicar óleos em suas espadas antes de enfrentar feras poderosas.",
      "DICA: O sinal de Quen absorve dano vital e pode salvar sua vida em momentos críticos.",
      "DICA: Monstros comuns são neutros e só atacam quando agredidos. Evite puxar muitos ao mesmo tempo.",
      "DICA: O Leiloeiro na vila permite comprar e vender itens raros entre jogadores.",
      "DICA: Verifique seu Correio na caixa vermelha para resgatar vendas do mercado e recompensas.",
      "DICA: Meditar restaura completamente sua vida e energia quando você estiver fora de combate.",
      "DICA: Ciri possui o Lampejo, permitindo atravessar obstáculos e surpreender inimigos."
    ];
    this.tipIndex = 0;
    this.tipTimer = null;
    this.failsafeTimer = null;
    this._showToken = 0;
    this.injectStyles();
    this.initDOM();
  }

  injectStyles() {
    if (document.getElementById("witcher-loading-styles")) return;
    const style = document.createElement("style");
    style.id = "witcher-loading-styles";
    style.textContent = `
      .loading-screen-overlay {
        position: fixed;
        inset: 0;
        z-index: 9999999;
        display: flex;
        align-items: center;
        justify-content: center;
        background: radial-gradient(circle at center, #1c1510 0%, #0a0806 100%);
        transition: opacity 0.4s ease-out;
        opacity: 1;
      }
      .loading-screen-overlay.hidden {
        opacity: 0 !important;
        pointer-events: none !important;
        display: none !important;
        z-index: -1 !important;
      }
      .loading-bg-backdrop {
        position: absolute;
        inset: 0;
        background-image: url('/assets/bg_loading.png');
        background-size: cover;
        background-position: center;
        opacity: 0.35;
        filter: blur(2px);
      }
      .loading-content-box {
        position: relative;
        z-index: 2;
        display: flex;
        flex-direction: column;
        align-items: center;
        max-width: 620px;
        width: 90%;
        text-align: center;
      }
      .loading-box-frame {
        background: rgba(18, 14, 10, 0.94);
        border: 2px solid #705335;
        border-radius: 8px;
        padding: 24px 32px;
        width: 100%;
        box-shadow: 0 10px 40px rgba(0,0,0,0.8), inset 0 0 30px rgba(112,83,53,0.15);
        display: flex;
        flex-direction: column;
        align-items: center;
      }
      .loading-wolf-medallion {
        font-size: 2.4rem;
        margin-bottom: 8px;
        filter: drop-shadow(0 0 10px rgba(236, 201, 75, 0.5));
        animation: wolfPulse 2s infinite alternate;
      }
      @keyframes wolfPulse {
        0% { transform: scale(1); filter: drop-shadow(0 0 6px rgba(236,201,75,0.4)); }
        100% { transform: scale(1.08); filter: drop-shadow(0 0 16px rgba(236,201,75,0.8)); }
      }
      .loading-main-title {
        color: #ecc94b;
        font-family: 'Cinzel', serif, Georgia;
        font-size: 1.35rem;
        margin: 0 0 6px 0;
        letter-spacing: 1px;
        text-shadow: 0 2px 8px rgba(0,0,0,0.8);
      }
      .loading-sub-title {
        color: #cbd5e0;
        font-size: 0.85rem;
        margin: 0 0 18px 0;
      }
      .sword-progress-container {
        width: 100%;
        display: flex;
        align-items: center;
        gap: 8px;
        position: relative;
      }
      .sword-hilt {
        font-size: 1.3rem;
      }
      .sword-blade-track {
        flex: 1;
        height: 14px;
        background: #0a0806;
        border: 1px solid #705335;
        border-radius: 7px;
        overflow: hidden;
        position: relative;
      }
      .sword-blade-fill {
        height: 100%;
        background: linear-gradient(90deg, #9ae6b4, #48bb78, #ecc94b);
        border-radius: 7px;
        transition: width 0.3s ease;
      }
      .sword-runes-layer {
        position: absolute;
        inset: 0;
        display: flex;
        align-items: center;
        justify-content: space-around;
        font-size: 0.65rem;
        color: rgba(255,255,255,0.25);
        pointer-events: none;
      }
      .sword-wolf-runner {
        font-size: 1.1rem;
      }
      .loading-percent-text {
        color: #ecc94b;
        font-weight: bold;
        font-size: 0.85rem;
        margin-top: 8px;
      }
      .loading-tips-box {
        margin-top: 14px;
        background: rgba(14, 10, 8, 0.85);
        border: 1px solid #4a3828;
        border-radius: 6px;
        padding: 10px 16px;
        display: flex;
        gap: 10px;
        align-items: center;
        color: #f6e05e;
        font-size: 0.8rem;
        width: 100%;
        box-sizing: border-box;
      }
    `;
    document.head.appendChild(style);
  }

  initDOM() {
    let el = document.getElementById("witcher-loading-screen");
    if (!el) {
      el = document.createElement("div");
      el.id = "witcher-loading-screen";
      el.className = "loading-screen-overlay hidden";
      el.innerHTML = `
        <div class="loading-bg-backdrop"></div>
        <div class="loading-content-box">
          <div class="loading-box-frame medieval-panel">
            <div class="loading-wolf-medallion">🐺</div>
            <h2 id="loading-title" class="loading-main-title">Entrando em Novigrad...</h2>
            <p id="loading-subtitle" class="loading-sub-title">Carregando o mundo e sincronizando entidades...</p>

            <!-- Barra de Progresso em forma de Espada de Prata -->
            <div class="sword-progress-container">
              <div class="sword-hilt">⚔️</div>
              <div class="sword-blade-track">
                <div id="loading-bar-fill" class="sword-blade-fill" style="width: 15%;"></div>
                <div class="sword-runes-layer">ᚠ ᚢ ᚦ ᚨ ᚱ ᚲ ᚷ ᚹ</div>
              </div>
              <div class="sword-wolf-runner">🐺</div>
            </div>
            <div id="loading-percent" class="loading-percent-text">15%</div>
            <button id="loading-retry-btn" class="hidden" style="margin-top:16px; padding:10px 24px; background:linear-gradient(135deg,#8b6220,#c59b46); border:1px solid #ecc94b; border-radius:6px; color:#111; font-family:'Cinzel',serif; font-weight:700; font-size:0.95rem; cursor:pointer; box-shadow:0 4px 14px rgba(0,0,0,0.6);">🔄 Tentar Novamente</button>
          </div>

          <div class="loading-tips-box">
            <span class="tip-icon">📜</span>
            <span id="loading-tip-text" class="tip-text">${this.tips[0]}</span>
          </div>
        </div>
      `;
      document.body.appendChild(el);
    }

    this.container = el;
    this.progressBarFill = el.querySelector("#loading-bar-fill");
    this.progressPercent = el.querySelector("#loading-percent");
    this.titleEl = el.querySelector("#loading-title");
    this.subtitleEl = el.querySelector("#loading-subtitle");
    this.tipEl = el.querySelector("#loading-tip-text");
    this.progressWrapEl = el.querySelector(".sword-progress-container");
    this.tipsBoxEl = el.querySelector(".loading-tips-box");
    this.retryBtnEl = el.querySelector("#loading-retry-btn");
  }

  _armFailsafe(token = this._showToken) {
    if (this.failsafeTimer) {
      clearTimeout(this.failsafeTimer);
      this.failsafeTimer = null;
    }
    const ms = Number(this._failsafeMs);
    if (!Number.isFinite(ms) || ms <= 0) return;
    this.failsafeTimer = setTimeout(() => {
      if (this._showToken === token) {
        this.hide(true, token);
      }
    }, ms);
  }

  show({ title = "Entrando em Pomar Branco...", subtitle = "Carregando o Mundo...", failsafeMs = 60000 } = {}) {
    this._showToken = (this._showToken || 0) + 1;
    const token = this._showToken;
    this._failsafeMs = failsafeMs;
    if (this._hideTimer) {
      clearTimeout(this._hideTimer);
      this._hideTimer = null;
    }
    this._shownAt = Date.now();
    if (this.titleEl) this.titleEl.innerText = title;
    if (this.subtitleEl) this.subtitleEl.innerText = subtitle;
    this.progress(0);
    if (this.container) {
      this.container.style.zIndex = "9999999";
      this.container.style.display = "flex";
      this.container.style.pointerEvents = "auto";
      this.container.classList.remove("hidden");
    }

    if (this.tipTimer) clearInterval(this.tipTimer);
    this.tipTimer = setInterval(() => {
      this.tipIndex = (this.tipIndex + 1) % this.tips.length;
      if (this.tipEl) this.tipEl.innerText = this.tips[this.tipIndex];
    }, 4500);

    this._armFailsafe(token);
    return token;
  }

  progress(percent) {
    const p = Math.max(0, Math.min(100, Math.round(percent)));
    if (this.progressBarFill) this.progressBarFill.style.width = `${p}%`;
    if (this.progressPercent) this.progressPercent.innerText = `${p}%`;
    if (p > 0 && p < 100 && this.container && !this.container.classList.contains("hidden")) {
      this._armFailsafe(this._showToken);
    }
  }

  setText(title, subtitle) {
    if (this.titleEl && title) this.titleEl.innerText = title;
    if (this.subtitleEl && subtitle) this.subtitleEl.innerText = subtitle;
  }

  showMaintenance(message = "Em Manutenção...", onRetry = null) {
    this._maintenanceActive = true;
    this._showToken = (this._showToken || 0) + 1;
    if (this._hideTimer) { clearTimeout(this._hideTimer); this._hideTimer = null; }
    if (this.failsafeTimer) { clearTimeout(this.failsafeTimer); this.failsafeTimer = null; }
    if (this.tipTimer) { clearInterval(this.tipTimer); this.tipTimer = null; }
    if (this.titleEl) this.titleEl.innerText = "Aviso do Continente";
    if (this.subtitleEl) this.subtitleEl.innerText = message || "Em Manutenção...";
    if (this.progressWrapEl) this.progressWrapEl.style.display = "none";
    if (this.progressPercent) this.progressPercent.style.display = "none";
    if (this.tipsBoxEl) this.tipsBoxEl.style.display = "none";
    if (this.retryBtnEl) {
      this.retryBtnEl.classList.remove("hidden");
      this.retryBtnEl.onclick = async () => {
        if (typeof onRetry === "function") await onRetry();
      };
    }
    document.getElementById("auth-screen")?.classList.add("hidden");
    document.getElementById("character-screen")?.classList.add("hidden");
    if (this.container) {
      this.container.style.zIndex = "9999999";
      this.container.style.display = "flex";
      this.container.style.pointerEvents = "auto";
      this.container.classList.remove("hidden");
    }
  }

  hideMaintenance() {
    this._maintenanceActive = false;
    if (this.progressWrapEl) this.progressWrapEl.style.display = "";
    if (this.progressPercent) this.progressPercent.style.display = "";
    if (this.tipsBoxEl) this.tipsBoxEl.style.display = "";
    if (this.retryBtnEl) this.retryBtnEl.classList.add("hidden");
    if (this.container) {
      this.container.classList.add("hidden");
      this.container.style.display = "none";
      this.container.style.pointerEvents = "none";
      this.container.style.zIndex = "-1";
    }
  }

  hide(force = false, token = undefined) {
    if (this._maintenanceActive) return;
    if (token !== undefined && token !== null && token !== this._showToken && !force) {
      return;
    }
    const hideToken = this._showToken;
    if (this._hideTimer) {
      clearTimeout(this._hideTimer);
      this._hideTimer = null;
    }
    if (this.failsafeTimer) {
      clearTimeout(this.failsafeTimer);
      this.failsafeTimer = null;
    }
    this.progress(100);
    const elapsed = Date.now() - (this._shownAt || 0);
    const waitMs = force ? 0 : Math.max(0, 600 - elapsed);
    const finishHide = () => {
      this._hideTimer = null;
      if (!force && hideToken !== this._showToken) return;
      if (this.container) {
        this.container.classList.add("hidden");
        this.container.style.display = "none";
        this.container.style.pointerEvents = "none";
        this.container.style.zIndex = "-1";
      }
      if (this.tipTimer) {
        clearInterval(this.tipTimer);
        this.tipTimer = null;
      }
    };
    if (waitMs > 0) {
      this._hideTimer = setTimeout(finishHide, waitMs);
    } else {
      finishHide();
    }
  }
}

// Instância global compatível com CONTRACT §6
window.WitcherLoading = new LoadingScreen();
