import { GAME_CONFIG } from "./config.js";
import { BootScene } from "./scenes/BootScene.js";
import { GameScene } from "./scenes/GameScene.js";
import { UIManager } from "./ui/UIManager.js";
import "./ui/LoadingScreen.js";

// Conexão com o servidor Socket.io
const socket = io({ transports: ["websocket"] });

// Inicialização da interface DOM
const uiManager = new UIManager(socket);
window.uiManager = uiManager;

// Carregamento prévio do Manifesto Universal de Sprites (Suporte 3x4, 4x4, Escala e Metadados)
try {
  const resp = await fetch("/api/sprites/manifest");
  window.SPRITES_MANIFEST = await resp.json();
} catch (e) {
  window.SPRITES_MANIFEST = {};
}

// Carregamento prévio do Manifesto Inteligente de Animações VFX (Detecção 192x192, 96x96, etc.)
try {
  const respAnim = await fetch("/api/animations/manifest");
  window.ANIMATIONS_MANIFEST = await respAnim.json();
} catch (e) {
  window.ANIMATIONS_MANIFEST = {};
}

// Configuração e Inicialização do Phaser 3
const config = {
  ...GAME_CONFIG,
  scene: [BootScene, GameScene]
};

const game = new Phaser.Game(config);
window.__witcherGame = game;

// Quando o jogador entra no mundo com sucesso
socket.on("join_success", (data) => {
  if (uiManager._joinTimeout) {
    clearTimeout(uiManager._joinTimeout);
    uiManager._joinTimeout = null;
  }
  console.log(`[MMO] Entrada confirmada como ${data.player.name} (${data.player.heroId}).`);

  // Atualiza o nome da região no minimapa
  const regionElem = document.getElementById("minimap-region");
  if (regionElem) {
    regionElem.textContent = (data.map && data.map.name) ? data.map.name.toUpperCase() : "VIZIMA — CAPITAL REAL DE TEMÉRIA";
  }

  // Configura a Hotbar de Habilidades da Classe Escolhida
  uiManager.setupHotbar(data.skills, data.player.heroId);

  // Conecta o GameScene do Phaser ao Socket
  const gameScene = game.scene.getScene("GameScene");
  if (gameScene) {
    gameScene.setSocket(socket, data.player, data.map);
  }

  // Finaliza a barra de carregamento e exibe o mundo e HUD com suavidade
  if (window.WitcherLoading) {
    window.WitcherLoading.progress(100);
    setTimeout(() => {
      window.WitcherLoading.hide();
      document.getElementById("hud-overlay")?.classList.remove("hidden");
    }, 400);
  } else {
    document.getElementById("hud-overlay")?.classList.remove("hidden");
  }

  // Atualiza HUD, Ficha do Personagem e Inventário com os atributos e itens
  uiManager.localPlayerState = Object.assign(uiManager.localPlayerState || {}, data.player);
  uiManager.updatePlayerStats(data.player);
  uiManager.updateCharacterSheet(data.player);
  if (data.inventory) {
    uiManager.inventory = data.inventory;
    uiManager.renderInventory(data.inventory);
  }
});
