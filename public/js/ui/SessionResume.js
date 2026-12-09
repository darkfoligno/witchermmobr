export function initSessionResume({ socket, uiManager }) {
  if (!socket) return;

  let inGame = false;
  let pendingAutoResume = false;
  let lastHeroId = null;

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
    inGame = true;
    pendingAutoResume = false;
    if (data?.player?.heroId) lastHeroId = data.player.heroId;
    hideBanner();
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

  socket.on("disconnect", () => {
    if (!inGame && !uiManager?.localPlayerState) return;
    pendingAutoResume = true;
    window.WitcherLoading?.show({
      title: "Servidor atualizando...",
      subtitle: "Seu progresso foi salvo. Reconectando automaticamente...",
      failsafeMs: 0
    });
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
      socket.emit("join_game", { token: parsed.token, heroId: parsed.heroId });
      return true;
    } catch {
      return false;
    }
  };

  socket.on("connect", async () => {
    if (tryResumeFromStorage()) return;

    const nextBuild = await fetchBuildId();
    if (nextBuild) {
      if (window.__clientBuild && nextBuild !== window.__clientBuild) {
        if (pendingAutoResume || inGame) {
          const { token, heroId } = getResumeCreds();
          if (token && heroId) {
            try {
              sessionStorage.setItem("witcher_resume", JSON.stringify({ token, heroId, ts: Date.now() }));
            } catch {}
          }
          window.location.reload();
          return;
        }
        window.__clientBuild = nextBuild;
      } else if (!window.__clientBuild) {
        window.__clientBuild = nextBuild;
      }
    }

    if (pendingAutoResume) {
      pendingAutoResume = false;
      const { token, heroId } = getResumeCreds();
      if (token && heroId) {
        socket.emit("join_game", { token, heroId });
      } else {
        window.WitcherLoading?.hide(true);
      }
    }
  });
}
