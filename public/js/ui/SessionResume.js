export function initSessionResume({ socket, uiManager }) {
  if (!socket || socket.__sessionResumeBound) return;
  socket.__sessionResumeBound = true;

  let inGame = false;
  let pendingAutoResume = false;
  let lastHeroId = null;
  let disconnectGraceTimer = null;
  let pendingVisibilityGrace = false;
  let lastServerPacketAt = Date.now();

  if (typeof socket.onAny === "function") {
    socket.onAny(() => {
      lastServerPacketAt = Date.now();
    });
  }

  const clearGraceTimers = () => {
    if (disconnectGraceTimer) {
      clearTimeout(disconnectGraceTimer);
      disconnectGraceTimer = null;
    }
    pendingVisibilityGrace = false;
  };

  const emitJoinOnce = (payload) => {
    if (window.__isJoiningGame) return false;
    window.__isJoiningGame = true;
    setTimeout(() => { window.__isJoiningGame = false; }, 10000);
    socket.emit("join_game", payload);
    return true;
  };

  const ensureBanner = () => {
    let el = document.getElementById("witcher-restart-banner");
    if (!el) {
      el = document.createElement("div");
      el.id = "witcher-restart-banner";
      el.style.cssText = [
        "position:fixed", "top:0", "left:50%", "transform:translateX(-50%)",
        "z-index:99999", "padding:8px 18px", "border-radius:0 0 8px 8px",
        "background:linear-gradient(135deg,#3b1212,#1c0a0a)", "color:#f6e05e",
        "border:1px solid #c89b3c", "border-top:none", "font-family:Cinzel,serif",
        "font-size:0.86rem", "font-weight:700", "box-shadow:0 4px 16px rgba(0,0,0,0.65)",
        "display:none", "text-align:center", "max-width:92vw"
      ].join(";");
      document.body.appendChild(el);
    }
    return el;
  };

  const hideBanner = () => {
    const el = document.getElementById("witcher-restart-banner");
    if (el) el.style.display = "none";
  };

  const fetchBuildId = async () => {
    try {
      const res = await fetch("/api/health", { cache: "no-store" });
      if (!res.ok) return null;
      const data = await res.json();
      return data?.clientBuild ? String(data.clientBuild) : null;
    } catch {
      return null;
    }
  };

  fetchBuildId().then((b) => {
    if (b && !window.__clientBuild) window.__clientBuild = b;
  });

  const getResumeCreds = () => ({
    token: localStorage.getItem("witcher_token") || "",
    heroId: uiManager?.localPlayerState?.heroId || uiManager?.selectedHeroId || lastHeroId || ""
  });

  socket.on("join_success", (data) => {
    window.__isJoiningGame = false;
    inGame = true;
    pendingAutoResume = false;
    clearGraceTimers();
    if (data?.player?.heroId) lastHeroId = data.player.heroId;
    hideBanner();
  });

  socket.on("join_error", () => {
    window.__isJoiningGame = false;
  });

  socket.on("switch_hero_success", (data) => {
    if (data?.player?.heroId) lastHeroId = data.player.heroId;
  });

  socket.on("server_restart_countdown", (data = {}) => {
    if (data.cancelled) {
      hideBanner();
      return;
    }
    const banner = ensureBanner();
    const rem = Math.max(0, Number(data.remainingSec || 0));
    const reason = data.reason ? ` — ${data.reason}` : "";
    banner.textContent = `⏳ Servidor reiniciando em ${rem}s${reason}. Seu progresso será salvo automaticamente.`;
    banner.style.display = "block";
  });

  socket.on("server_restarting", () => {
    const banner = ensureBanner();
    banner.textContent = "🔄 Servidor reiniciando agora... Reconectando automaticamente.";
    banner.style.display = "block";
  });

  let consecutiveHealthFails = 0;
  let healthProbeTimer = null;

  const stopHealthProbe = () => {
    if (healthProbeTimer) {
      clearInterval(healthProbeTimer);
      healthProbeTimer = null;
    }
    consecutiveHealthFails = 0;
  };

  const startDisconnectedUi = () => {
    if (socket.connected && (Date.now() - lastServerPacketAt) < 15000) {
      pendingAutoResume = false;
      hideBanner();
      return;
    }
    const banner = ensureBanner();
    banner.textContent = "🔄 Conexão oscilou — reconectando automaticamente...";
    banner.style.display = "block";
    if (!healthProbeTimer) {
      consecutiveHealthFails = 0;
      healthProbeTimer = setInterval(async () => {
        if (document.hidden) return;
        try {
          const ctrl = new AbortController();
          const t = setTimeout(() => ctrl.abort(), 4000);
          const res = await fetch("/api/health", { cache: "no-store", signal: ctrl.signal });
          clearTimeout(t);
          if (res.ok) {
            consecutiveHealthFails = 0;
          } else {
            consecutiveHealthFails += 1;
          }
        } catch {
          consecutiveHealthFails += 1;
        }
        if (consecutiveHealthFails >= 3) {
          const b = ensureBanner();
          b.textContent = "⚠️ Servidor reiniciando ou indisponível (3 falhas). Aguarde reconexão automática...";
          b.style.display = "block";
        }
      }, 5000);
    }
  };

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && pendingVisibilityGrace) {
      pendingVisibilityGrace = false;
      if (socket.connected) {
        pendingAutoResume = false;
        hideBanner();
        return;
      }
      if (disconnectGraceTimer) clearTimeout(disconnectGraceTimer);
      disconnectGraceTimer = setTimeout(() => {
        disconnectGraceTimer = null;
        if (!socket.connected && pendingAutoResume) {
          startDisconnectedUi();
        }
      }, 5000);
    }
  });

  socket.on("disconnect", () => {
    if (!inGame && !uiManager?.localPlayerState) return;
    pendingAutoResume = true;
    if (document.hidden) {
      pendingVisibilityGrace = true;
      return;
    }
    if (disconnectGraceTimer) clearTimeout(disconnectGraceTimer);
    disconnectGraceTimer = setTimeout(() => {
      disconnectGraceTimer = null;
      if (!socket.connected && pendingAutoResume) {
        startDisconnectedUi();
      }
    }, 1500);
  });

  const tryResumeFromStorage = () => {
    try {
      const raw = sessionStorage.getItem("witcher_resume");
      if (!raw) return false;
      sessionStorage.removeItem("witcher_resume");
      const parsed = JSON.parse(raw);
      if (!parsed?.token || !parsed?.heroId) return false;
      if (Date.now() - Number(parsed.ts || 0) > 120000) return false;
      lastHeroId = parsed.heroId;
      window.WitcherLoading?.show({
        title: "Retomando sessão...",
        subtitle: "Entrando automaticamente no Continente...",
        failsafeMs: 30000
      });
      emitJoinOnce({ token: parsed.token, heroId: parsed.heroId });
      return true;
    } catch {
      return false;
    }
  };

  socket.on("connect", async () => {
    stopHealthProbe();
    clearGraceTimers();
    if (socket.recovered) {
      pendingAutoResume = false;
      hideBanner();
      return;
    }
    if (tryResumeFromStorage()) return;

    const nextBuild = await fetchBuildId();
    if (nextBuild) {
      if (window.__clientBuild && nextBuild !== window.__clientBuild) {
        window.__clientBuild = nextBuild;
        if (inGame) {
          const b = ensureBanner();
          b.innerHTML = `✨ Nova versão disponível no servidor. <button type="button" onclick="window.location.reload()" style="margin-left:8px;padding:2px 8px;border-radius:4px;border:1px solid #f6e05e;background:#744210;color:#fff;cursor:pointer;">Atualizar</button>`;
          b.style.display = "block";
        }
      } else if (!window.__clientBuild) {
        window.__clientBuild = nextBuild;
      }
    }

    if (pendingAutoResume) {
      pendingAutoResume = false;
      hideBanner();
      const { token, heroId } = getResumeCreds();
      if (token && heroId) {
        emitJoinOnce({ token, heroId });
      }
    }
  });
}
