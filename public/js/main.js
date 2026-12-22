// Em produção, silencia logs verbosos no console do navegador para dificultar engenharia reversa
try {
  const h = String(window.location.hostname || "").toLowerCase();
  if (h && h !== "localhost" && h !== "127.0.0.1") {
    console.log = () => {};
    console.debug = () => {};
  }
} catch {}

// Limpa cache local antigo após reset zero do banco de dados
try {
  const RESET_EPOCH = "20261206_zero_v1";
  if (localStorage.getItem("witcher_reset_epoch") !== RESET_EPOCH) {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem("witcher_reset_epoch", RESET_EPOCH);
  }
} catch {}

import { GAME_CONFIG } from "./config.js";
import { BootScene } from "./scenes/BootScene.js";
import { GameScene } from "./scenes/GameScene.js";
import { UIManager } from "./ui/UIManager.js";
import { initSessionResume } from "./ui/SessionResume.js";
import "./ui/LoadingScreen.js";
import "./audio/AudioManager.js";

// Conexão com o servidor Socket.io (origem dinâmica + fallback polling para Render / Cloudflare Tunnel / 4G)
const socket = io(window.location.origin, {
  transports: ["websocket", "polling"],
  reconnection: true,
  reconnectionAttempts: Infinity,
  reconnectionDelay: 1000,
  reconnectionDelayMax: 5000,
  timeout: 20000
});

// Inicialização imediata da interface DOM respeitando document.readyState (isolada antes do Phaser/áudio)
let uiManager;
function showBootError(err) {
  console.error("[Boot UI]", err);
  const box = document.getElementById("auth-error-box");
  if (box) {
    box.textContent = "⚠️ Erro ao iniciar interface: " + (err?.message || err);
    box.className = "auth-error-banner";
    box.classList.remove("hidden");
  }
}
function syncMobileBodyClass() {
  try {
    const isTouch = ("ontouchstart" in window) || (navigator.maxTouchPoints > 0) || Boolean(window.matchMedia?.("(pointer: coarse)")?.matches);
    const isMobileUa = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent || "");
    const isSmallViewport = window.innerWidth <= 960 || (window.innerHeight <= 520 && window.innerWidth <= 1024);
    const isMob = Boolean(isMobileUa || (isTouch && isSmallViewport));
    document.body.classList.toggle("is-mobile-ui", isMob);
    if (isMob) {
      const wheel = document.getElementById("tw3-skills-wheel");
      const util = document.getElementById("hud-hotbar-utility");
      const hotbar = document.getElementById("tw3-hotbar");
      [wheel, util, hotbar].forEach((el) => {
        if (!el) return;
        ["left", "top", "right", "bottom", "transform"].forEach((prop) => { el.style[prop] = ""; });
      });
      document.querySelectorAll(".skill-slot.tw3-wheel-slot").forEach((slotEl) => {
        ["left", "top", "right", "bottom", "transform"].forEach((prop) => { slotEl.style[prop] = ""; });
      });
    }
  } catch {}
}
window.syncMobileBodyClass = syncMobileBodyClass;

function bindAuthAndUI() {
  syncMobileBodyClass();
  if (uiManager) return;
  try {
    uiManager = new UIManager(socket);
    window.uiManager = uiManager;
    initSessionResume({ socket, uiManager });
    window.WitcherAudio?.playIntroBgm();
  } catch (err) {
    showBootError(err);
  }
}
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", bindAuthAndUI, { once: true });
} else {
  bindAuthAndUI();
}

// Verificação assíncrona de Modo Manutenção
(async function checkInitialMaintenance() {
  try {
    const res = await fetch("/api/server-status", { cache: "no-store" });
    if (!res.ok) return;
    const st = await res.json();
    if (st?.offline) {
      window.WitcherLoading?.showMaintenance(st.message, async () => {
        const again = await fetch("/api/server-status", { cache: "no-store" }).then((r) => r.json()).catch(() => null);
        if (again && !again.offline) {
          window.WitcherLoading?.hideMaintenance();
          window.location.reload();
        } else if (again?.message) {
          window.WitcherLoading?.showMaintenance(again.message);
        }
      });
    } else {
      const loadingEl = document.getElementById("witcher-loading-screen");
      if (loadingEl && loadingEl.classList.contains("hidden")) {
        loadingEl.style.display = "none";
        loadingEl.style.pointerEvents = "none";
      }
    }
  } catch {}
})();

// Carregamento prévio assíncrono dos Manifestos sem travar a abertura da tela de Login/Registro
window.SPRITES_MANIFEST = window.SPRITES_MANIFEST || {};
window.ANIMATIONS_MANIFEST = window.ANIMATIONS_MANIFEST || {};
fetch("/api/sprites/manifest").then((r) => r.json()).then((d) => { window.SPRITES_MANIFEST = d || {}; }).catch(() => {});
fetch("/api/animations/manifest").then((r) => r.json()).then((d) => { window.ANIMATIONS_MANIFEST = d || {}; }).catch(() => {});

// Configuração e Inicialização do Phaser 3 (isolada para nunca bloquear o login)
let game = null;
try {
  const config = {
    ...GAME_CONFIG,
    scene: [BootScene, GameScene]
  };
  game = new Phaser.Game(config);
  window.phaserGame = game;
  if (game?.scale?.resize) {
    const _origScaleResize = game.scale.resize.bind(game.scale);
    game.scale.resize = (rw, rh) => {
      if (document.hidden) return game.scale;
      const w = Number(rw);
      const h = Number(rh);
      if (!Number.isFinite(w) || !Number.isFinite(h) || w < 1 || h < 1) return game.scale;
      return _origScaleResize(Math.max(320, Math.round(w)), Math.max(240, Math.round(h)));
    };
  }
  window.__witcherGame = game;
} catch (err) {
  showBootError(err);
}

// Redimensionamento e rotação suave (retrato <-> paisagem) em dispositivos móveis sem precisar de Modo Desktop
let _resizeDebounce = null;
const handleViewportResize = () => {
  syncMobileBodyClass();
  if (_resizeDebounce) clearTimeout(_resizeDebounce);
  _resizeDebounce = setTimeout(() => {
    if (document.hidden) return;
    syncMobileBodyClass();
    const container = document.getElementById("game-container");
    const cw = container?.clientWidth || 0;
    const ch = container?.clientHeight || 0;
    const w = Math.max(320, cw || window.innerWidth || document.documentElement.clientWidth || 1280);
    const h = Math.max(240, ch || window.innerHeight || document.documentElement.clientHeight || 720);
    if (game?.scale?.resize) {
      game.scale.resize(w, h);
    }
    const gs = game?.scene?.getScene?.("GameScene");
    if (gs && gs._sceneCreated && gs.cameras?.main) {
      gs.cameras.main.setViewport(0, 0, w, h);
      if (gs.localPlayerSprite) {
        gs.cameras.main.startFollow(gs.localPlayerSprite, true, 0.12, 0.12);
      }
    }
  }, 150);
};
window.addEventListener("resize", handleViewportResize);
window.addEventListener("orientationchange", handleViewportResize);

// Quando o jogador entra no mundo com sucesso
socket.on("join_success", (data) => {
  window.__isJoiningGame = false;
  if (uiManager._joinTimeout) {
    clearTimeout(uiManager._joinTimeout);
    uiManager._joinTimeout = null;
  }
  const joinSig = `${data?.player?.id || ""}:${data?.map?.id || ""}:${Number(data?.mapEpoch ?? data?.player?.mapEpoch ?? 1)}`;
  const nowJoin = Date.now();
  if (window.__lastJoinSig === joinSig && nowJoin - Number(window.__lastJoinAt || 0) < 1200) {
    return;
  }
  window.__lastJoinSig = joinSig;
  window.__lastJoinAt = nowJoin;
  console.log(`[MMO] Entrada confirmada como ${data.player.name} (${data.player.heroId}).`);

  // Atualiza o nome da região no minimapa
  const regionElem = document.getElementById("minimap-region");
  if (regionElem) {
    regionElem.textContent = (data.map && data.map.name) ? data.map.name.toUpperCase() : "POMAR BRANCO";
  }

  // Configura a Hotbar de Habilidades da Classe Escolhida
  syncMobileBodyClass();
  uiManager.setupHotbar(data.skills, data.player.heroId);
  syncMobileBodyClass();

  // Tenta travar orientação paisagem no mobile de forma segura
  try {
    const isMobile = window.matchMedia?.("(pointer: coarse)")?.matches || window.innerWidth <= 920;
    if (isMobile && screen.orientation?.lock) {
      screen.orientation.lock("landscape").catch(() => {});
    }
  } catch {}

  // Mantém a tela de transição ativa até o mapa, eventos e assets do jogador terminarem 100% de carregar
  if (window.WitcherLoading) {
    window.WitcherLoading.show({
      title: `Entrando em ${(data.map && data.map.name) ? data.map.name : "Pomar Branco"}...`,
      subtitle: "Conectando ao mapa e sincronizando entidades...",
      failsafeMs: 5000
    });
  }

  // Salva payload pendente para eliminar race condition quando BootScene ainda está terminando
  window.__pendingJoinData = {
    socket,
    player: data.player,
    map: data.map,
    chests: data.chests || []
  };

  // Garante viewport/escala do canvas sincronizados com a tela atual (especialmente mobile)
  const vw = Math.max(320, window.innerWidth || document.documentElement.clientWidth || 844);
  const vh = Math.max(240, window.innerHeight || document.documentElement.clientHeight || 390);
  game?.scale?.resize?.(vw, vh);

  // Conecta o GameScene do Phaser ao Socket (GameScene só libera o LoadingScreen quando o mapa terminar de renderizar!)
  const gameScene = game.scene.getScene("GameScene");
  if (gameScene && gameScene._sceneCreated) {
    window.__pendingJoinData = null;
    gameScene.setSocket(socket, data.player, data.map, data.chests || []);
    game.scene.bringToTop("GameScene");
  } else {
    const bootScene = game.scene.getScene("BootScene");
    const bootRunning = Boolean(bootScene && bootScene.sys?.isActive?.());
    if (!bootRunning) {
      game.scene.start("GameScene");
    }
  }

  // Atualiza HUD, Ficha do Personagem e Inventário com os atributos e itens
  uiManager.localPlayerState = Object.assign(uiManager.localPlayerState || {}, data.player);
  uiManager.updatePlayerStats(data.player);
  uiManager.updateCharacterSheet(data.player);
  if (data.inventory) {
    uiManager.inventory = data.inventory;
    uiManager.renderInventory(data.inventory);
  }
  uiManager.characterQuestProgress = {};
  uiManager.initQuestSocketEvents?.();
  uiManager.renderMiniQuestTracker();
  socket.emit("quest_sync");
});
