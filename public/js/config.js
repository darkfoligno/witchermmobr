export const GAME_CONFIG = {
  type: Phaser.AUTO,
  parent: "game-container",
  width: window.innerWidth,
  height: window.innerHeight,
  pixelArt: false,       // Desativado para renderização suave de texturas 2D HD e mapas ilustrados
  roundPixels: true,
  resolution: Math.min(window.devicePixelRatio || 1, 2),
  antialias: true,
  antialiasGL: true,
  render: {
    pixelArt: false,
    antialias: true,
    antialiasGL: true,
    roundPixels: true,
    mipmapFilter: 'LINEAR_MIPMAP_LINEAR'
  },
  backgroundColor: "#1c241a",
  physics: {
    default: "arcade",
    arcade: {
      gravity: { y: 0 },
      debug: false
    }
  },
  scale: {
    mode: Phaser.Scale.RESIZE,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    autoRound: true
  },
  input: {
    keyboard: {
      target: window,
      capture: false
    }
  }
};
