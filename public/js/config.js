export const GAME_CONFIG = {
  type: Phaser.AUTO,
  parent: "game-container",
  width: Math.max(320, Number(window.innerWidth) || 1280),
  height: Math.max(240, Number(window.innerHeight) || 720),
  pixelArt: false,       // Desativado para renderização suave de texturas 2D HD e mapas ilustrados
  roundPixels: true,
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
    autoCenter: Phaser.Scale.NO_CENTER,
    min: { width: 320, height: 240 }
  },
  input: {
    keyboard: {
      target: window,
      capture: false
    }
  }
};
