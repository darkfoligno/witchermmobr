/**
 * VFXManager.js - Gerenciador de Efeitos Visuais Procedurais para Phaser 3
 * The Witcher MMO 2D
 * 
 * Renderiza em tempo real efeitos de combate, feitiços, sinais e habilidades
 * utilizando Graphics, Particles procedurais e Tweens nativos do Phaser 3,
 * sem requerer nenhum download ou textura externa.
 */

export const SKILL_PROCEDURAL_VFX = {
  cerys_1: "playShieldBash",
  cerys_6: "playMahakamGroundSlam",

  ciri_1: "playBlinkWithAfterImage",
  ciri_2: "playZireaelSlash",
  ciri_3: "playBlinkWithAfterImage",
  ciri_4: "playTimeDistortion",
  ciri_5: "playTimeDistortion",
  ciri_6: "playDimensionalSlaughter",

  dandelion_1: "playBardNotesBarrage",
  dandelion_2: "playBardMusicAura",
  dandelion_3: "playSonicBlade",
  dandelion_5: "playBardConeChords",
  dandelion_6: "playGrandOperaClimax",
  dandelion_8: "playBardMusicAura",

  dettlaff_3: "playChaosRavens",

  dijkstra_3: "playSummonMinions",
  dijkstra_6: "playBoltRain",

  eskel_1: "playQuenShield",
  eskel_2: "playSwordSlash",
  eskel_3: "playAardWave",
  eskel_4: "playYrdenTrap",
  eskel_5: "playIgniBurst",
  eskel_6: "playAxiiHypnosis",
  eskel_8: "playMeditationAura",

  filippa_1: "playChainLightning",
  filippa_4: "playFireball",
  filippa_6: "playElectricStorm",

  fringilla_2: "playDecoyExplosion",
  fringilla_8: "playChaosPortal",

  geralt_1: "playSwordSlash",
  geralt_2: "playIgniBurst",
  geralt_3: "playAardWave",
  geralt_4: "playQuenShield",
  geralt_5: "playYrdenTrap",
  geralt_6: "playSwordSlash",
  geralt_7: "playAxiiHypnosis",
  geralt_8: "playMeditationAura",

  hjalmar_1: "playHeavyAxeSlam",
  hjalmar_2: "playMahakamGroundSlam",
  hjalmar_4: "playHeavyAxeSlam",
  hjalmar_5: "playAxeWhirlwind",
  hjalmar_6: "playHeavyAxeSlam",

  keira_1: "playChainLightning",
  keira_4: "playChainLightning",
  keira_6: "playElectricStorm",
  keira_7: "playHealingAura",
  keira_8: "playBlinkWithAfterImage",

  lambert_1: "playCrossbowBolt",
  lambert_2: "playExplosion",
  lambert_3: "playAardWave",
  lambert_4: "playYrdenTrap",
  lambert_5: "playAlchemicalInferno",
  lambert_6: "playCrossbowBolt",
  lambert_7: "playNorthernWindBomb",

  letho_2: "playQuenShield",
  letho_3: "playAardWave",
  letho_4: "playIgniBurst",
  letho_5: "playYrdenTrap",
  letho_6: "playSwordSlash",
  letho_7: "playNorthernWindBomb",

  olgierd_1: "playSwordSlash",
  olgierd_2: "playBlinkWithAfterImage",
  olgierd_4: "playSwordSlash",

  priscilla_1: "playBardNotesBarrage",
  priscilla_2: "playBardMusicAura",
  priscilla_3: "playBardSoundwaveBurst",
  priscilla_5: "playBardConeChords",
  priscilla_6: "playGrandOperaClimax",

  regis_3: "playHealingAura",
  regis_5: "playChaosRavens",

  shani_2: "playHealingAura",
  shani_4: "playHealingAura",
  shani_6: "playHealingAura",

  syanna_7: "playCrossbowBolt",

  triss_1: "playFireball",
  triss_4: "playIgniBurst",
  triss_6: "playMeteorRain",
  triss_7: "playBlinkWithAfterImage",

  yennefer_1: "playChainLightning",
  yennefer_2: "playChaosRavens",
  yennefer_3: "playChaosPortal",
  yennefer_6: "playElectricStorm",

  zoltan_1: "playHeavyAxeSlam",
  zoltan_3: "playHeavyAxeSlam",
  zoltan_5: "playAxeWhirlwind",
  zoltan_6: "playMahakamGroundSlam"
};

const CASTER_CENTERED_PROCEDURAL = new Set([
  "playBardMusicAura",
  "playGrandOperaClimax",
  "playQuenShield",
  "playMeditationAura",
  "playAxeWhirlwind",
  "playHealingAura"
]);

const TARGET_CENTERED_PROCEDURAL = new Set([
  "playMahakamGroundSlam",
  "playTimeDistortion",
  "playDimensionalSlaughter",
  "playYrdenTrap",
  "playElectricStorm",
  "playHeavyAxeSlam",
  "playExplosion",
  "playAlchemicalInferno",
  "playNorthernWindBomb",
  "playBardSoundwaveBurst",
  "playBoltRain",
  "playMeteorRain",
  "playSummonMinions",
  "playDecoyExplosion"
]);

export class VFXManager {
  constructor(scene) {
    this.scene = scene;
    this.initProceduralTextures();
    this.initModernPacks();
  }

  /**
   * Registro e preparação de Packs Modernos de Efeitos Pixel Art (64x64, 128x128, itch.io / OpenGameArt)
   */
  initModernPacks() {
    this.vfxPacks = new Map();

    // 1. Definições Padrão de Packs Modernos da Comunidade (BDragon1727, Ansimuz, etc.)
    const defaultPacks = {
      // Exemplo: Pack de Cortes e Tâminas 64x64 em linha horizontal
      slash_64: { frameWidth: 64, frameHeight: 64, frameRate: 18, scale: 0.90, anchorY: 0.5 },
      // Exemplo: Explosão / Impacto 64x64
      impact_64: { frameWidth: 64, frameHeight: 64, frameRate: 16, scale: 0.85, anchorY: 0.5 },
      // Exemplo: Magia Arcana / Círculo Rúnico 128x128
      magic_circle_128: { frameWidth: 128, frameHeight: 128, frameRate: 15, scale: 0.55, anchorY: 0.5 },
      // Exemplo: Disparo / Projétil de Fogo 64x64
      fire_projectile_64: { frameWidth: 64, frameHeight: 64, frameRate: 20, scale: 0.80, anchorY: 0.5 }
    };

    for (const [k, cfg] of Object.entries(defaultPacks)) {
      this.vfxPacks.set(k, cfg);
    }

    // 2. Carrega packs extras configurados via JSON/Manifesto Global
    if (window.MODERN_VFX_MANIFEST && typeof window.MODERN_VFX_MANIFEST === "object") {
      for (const [k, cfg] of Object.entries(window.MODERN_VFX_MANIFEST)) {
        this.registerModernVFXPack(k, cfg);
      }
    }
  }

  /**
   * Registra um novo pacote de efeitos de pixel art moderno
   * @param {string} key - Identificador único do efeito (ex: "bdragon_slash")
   * @param {object} config - Configurações { frameWidth, frameHeight, frameRate, scale, anchorX, anchorY, blendMode }
   */
  registerModernVFXPack(key, config = {}) {
    const cleanKey = key.replace(/^pack_/, "");
    const packConfig = {
      frameWidth: config.frameWidth || 64,
      frameHeight: config.frameHeight || 64,
      frameRate: config.frameRate || 16,
      scale: config.scale !== undefined ? config.scale : (config.frameWidth >= 128 ? 0.5 : 0.85),
      anchorX: config.anchorX !== undefined ? config.anchorX : 0.5,
      anchorY: config.anchorY !== undefined ? config.anchorY : 0.5,
      blendMode: config.blendMode || Phaser.BlendModes.NORMAL,
      totalFrames: config.totalFrames || 0
    };

    this.vfxPacks.set(cleanKey, packConfig);

    // Se a textura já existir no Phaser (carregada no BootScene), cria a animação correspondente
    const animKey = `pack_${cleanKey}`;
    if (this.scene.textures.exists(animKey) && !this.scene.anims.exists(animKey)) {
      const tex = this.scene.textures.get(animKey);
      const srcW = tex.source[0]?.width || 0;
      const count = packConfig.totalFrames || (srcW > 0 ? Math.floor(srcW / packConfig.frameWidth) : 8);
      this.scene.anims.create({
        key: animKey,
        frames: this.scene.anims.generateFrameNumbers(animKey, { start: 0, end: Math.max(0, count - 1) }),
        frameRate: packConfig.frameRate,
        repeat: 0
      });
    }
  }

  /**
   * Executa um efeito de pack moderno com posicionamento e escala ajustados
   */
  playModernPackVFX(key, x, y, options = {}) {
    const cleanKey = key.replace(/^pack_/, "");
    const animKey = `pack_${cleanKey}`;
    const cfg = this.vfxPacks.get(cleanKey) || { scale: 0.8, anchorX: 0.5, anchorY: 0.5 };

    if (!this.scene.anims.exists(animKey) && !this.scene.textures.exists(animKey)) {
      return false;
    }

    const scale = options.scale !== undefined ? options.scale : cfg.scale;
    const anchorX = options.anchorX !== undefined ? options.anchorX : cfg.anchorX;
    const anchorY = options.anchorY !== undefined ? options.anchorY : cfg.anchorY;
    const depth = options.depth || 18;

    const spr = this.scene.add.sprite(x, y, animKey);
    spr.setOrigin(anchorX, anchorY);
    spr.setScale(scale);
    spr.setDepth(depth);

    if (cfg.blendMode && cfg.blendMode !== Phaser.BlendModes.NORMAL) {
      spr.setBlendMode(cfg.blendMode);
    }
    if (options.tint) {
      spr.setTint(options.tint);
    }
    if (options.angle !== undefined) {
      spr.setAngle(options.angle);
    }

    spr.play(animKey);
    spr.on("animationcomplete", () => spr.destroy());
    return true;
  }

  /**
   * Gera texturas procedurais básicas em tempo de execução para os emissores de partículas
   */
  initProceduralTextures() {
    // 1. Partícula de Faísca / Fogo (Radial Glow)
    if (!this.scene.textures.exists("vfx_spark")) {
      const canvas = document.createElement("canvas");
      canvas.width = 16;
      canvas.height = 16;
      const ctx = canvas.getContext("2d");
      const grad = ctx.createRadialGradient(8, 8, 1, 8, 8, 8);
      grad.addColorStop(0, "rgba(255, 255, 255, 1)");
      grad.addColorStop(0.4, "rgba(255, 200, 50, 0.9)");
      grad.addColorStop(1, "rgba(255, 50, 0, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 16, 16);
      this.scene.textures.addCanvas("vfx_spark", canvas);
    }

    // 2. Partícula Mágica Arcana (Ciano / Azul)
    if (!this.scene.textures.exists("vfx_magic_blue")) {
      const canvas = document.createElement("canvas");
      canvas.width = 16;
      canvas.height = 16;
      const ctx = canvas.getContext("2d");
      const grad = ctx.createRadialGradient(8, 8, 1, 8, 8, 8);
      grad.addColorStop(0, "rgba(255, 255, 255, 1)");
      grad.addColorStop(0.4, "rgba(0, 220, 255, 0.9)");
      grad.addColorStop(1, "rgba(0, 100, 255, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 16, 16);
      this.scene.textures.addCanvas("vfx_magic_blue", canvas);
    }

    // 3. Partícula Esmeralda / Dimensional (Verde Ciri)
    if (!this.scene.textures.exists("vfx_magic_green")) {
      const canvas = document.createElement("canvas");
      canvas.width = 16;
      canvas.height = 16;
      const ctx = canvas.getContext("2d");
      const grad = ctx.createRadialGradient(8, 8, 1, 8, 8, 8);
      grad.addColorStop(0, "rgba(255, 255, 255, 1)");
      grad.addColorStop(0.4, "rgba(0, 255, 150, 0.9)");
      grad.addColorStop(1, "rgba(0, 150, 50, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 16, 16);
      this.scene.textures.addCanvas("vfx_magic_green", canvas);
    }

    // 4. Partícula Púrpura / Caos (Yennefer)
    if (!this.scene.textures.exists("vfx_magic_purple")) {
      const canvas = document.createElement("canvas");
      canvas.width = 16;
      canvas.height = 16;
      const ctx = canvas.getContext("2d");
      const grad = ctx.createRadialGradient(8, 8, 1, 8, 8, 8);
      grad.addColorStop(0, "rgba(255, 255, 255, 1)");
      grad.addColorStop(0.4, "rgba(210, 50, 255, 0.9)");
      grad.addColorStop(1, "rgba(90, 0, 150, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 16, 16);
      this.scene.textures.addCanvas("vfx_magic_purple", canvas);
    }

    // 5. Partícula de Fumaça / Poeira
    if (!this.scene.textures.exists("vfx_smoke")) {
      const canvas = document.createElement("canvas");
      canvas.width = 24;
      canvas.height = 24;
      const ctx = canvas.getContext("2d");
      const grad = ctx.createRadialGradient(12, 12, 2, 12, 12, 12);
      grad.addColorStop(0, "rgba(100, 90, 80, 0.6)");
      grad.addColorStop(0.7, "rgba(60, 50, 40, 0.3)");
      grad.addColorStop(1, "rgba(40, 30, 20, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 24, 24);
      this.scene.textures.addCanvas("vfx_smoke", canvas);
    }

    // 6. Nota Musical (Dandelion)
    if (!this.scene.textures.exists("vfx_note")) {
      const canvas = document.createElement("canvas");
      canvas.width = 16;
      canvas.height = 16;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#ffd700";
      ctx.font = "bold 14px serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("♪", 8, 8);
      this.scene.textures.addCanvas("vfx_note", canvas);
    }

    if (!this.scene.textures.exists("vfx_note_double")) {
      const canvas = document.createElement("canvas");
      canvas.width = 18;
      canvas.height = 18;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#f6e05e";
      ctx.font = "bold 15px serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("♫", 9, 9);
      this.scene.textures.addCanvas("vfx_note_double", canvas);
    }

    if (!this.scene.textures.exists("vfx_clef")) {
      const canvas = document.createElement("canvas");
      canvas.width = 20;
      canvas.height = 24;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#ecc94b";
      ctx.font = "bold 18px serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("𝄞", 10, 12);
      this.scene.textures.addCanvas("vfx_clef", canvas);
    }
  }

  /**
   * Ponto de entrada central para executar qualquer habilidade pelo ID ou Slot
   */
  playSkillEffect(data) {
    const fromX = data.fromX ?? data.x ?? 0;
    const fromY = data.fromY ?? data.y ?? 0;
    const toX = data.movedPlayer ? (data.x ?? data.targetX ?? fromX) : (data.targetX ?? fromX);
    const toY = data.movedPlayer ? (data.y ?? data.targetY ?? fromY) : (data.targetY ?? fromY);
    const skillId = (data.skillId || "").toLowerCase();
    const slot = data.slot || parseInt(skillId.split("_")[1] || "1", 10) || 1;

    // Ponte direta SKILL_PROCEDURAL_VFX (23 Heróis × 8 Slots)
    const mappedMethod = SKILL_PROCEDURAL_VFX[skillId];
    if (mappedMethod && typeof this[mappedMethod] === "function") {
      if (mappedMethod === "playChaosPortal") {
        this.playChaosPortal(fromX, fromY);
        if (Math.hypot(toX - fromX, toY - fromY) > 16) {
          this.playChaosPortal(toX, toY);
        }
      } else if (CASTER_CENTERED_PROCEDURAL.has(mappedMethod)) {
        this[mappedMethod](data.x ?? fromX, data.y ?? fromY);
      } else if (TARGET_CENTERED_PROCEDURAL.has(mappedMethod)) {
        this[mappedMethod](data.targetX ?? toX, data.targetY ?? toY);
      } else {
        this[mappedMethod](fromX, fromY, data.targetX ?? toX, data.targetY ?? toY);
      }
      return;
    }

    // Garante que o disparo de virote do Lambert sempre seja renderizado em linha reta até o alvo
    if (skillId.includes("lambert") && Number(slot) === 1) {
      this.playCrossbowBolt(fromX, fromY, toX, toY);
      return;
    }

    // Se a animação cadastrada tiver weaponStyle === "none" e for RPG Maker pura, não sobrepõe corte de arma físico
    const cleanAnimId = (data.animationId || "").replace(/^anim_/, "");
    const animMeta = window.ANIMATIONS_MANIFEST?.[cleanAnimId] || window.ANIMATIONS_MANIFEST?.[data.animationId];
    if (animMeta && animMeta.weaponStyle === "none" && !data.vfxPack && data.animationId) {
      return;
    }

    // 0. Suporte a Packs Modernos de Pixel Art (itch.io / OpenGameArt / Ansimuz)
    const packKey = data.vfxPack || (data.animationId && data.animationId.startsWith("pack_") ? data.animationId : null);
    if (packKey) {
      const played = this.playModernPackVFX(packKey, toX, toY - 20, {
        angle: data.angle,
        tint: data.tint
      });
      if (played) return;
    }

    // 1. DANDELION / BARDO (Especialista em Som, Acordes, Baladas e Canções)
    if (skillId.includes("dandelion") || skillId.includes("dand") || data.animationId === "anim_song") {
      if (slot === 1) {
        this.playSonicBlade(fromX, fromY, toX, toY);
      } else if (slot === 2) {
        this.playBardMusicAura(toX, toY);
        this.playHealingAura(toX, toY);
      } else if (slot === 3) {
        this.playBardMusicAura(fromX, fromY);
      } else if (slot === 4) {
        this.playHealingAura(fromX, fromY);
      } else if (slot === 5) {
        this.playBardConeChords(fromX, fromY, toX, toY);
      } else if (slot === 6) {
        this.playBardNotesBarrage(fromX, fromY, toX, toY);
      } else {
        this.playSonicBlade(fromX, fromY, toX, toY);
      }
      return;
    }

    // 2. GERALT DE RÍVIA (Sinais de Bruxo + Espadas)
    if (skillId.includes("geralt")) {
      if (slot === 1) this.playSwordSlash(fromX, fromY, toX, toY, false);
      else if (slot === 2) this.playAardWave(fromX, fromY, toX, toY);
      else if (slot === 3) this.playIgniBurst(fromX, fromY, toX, toY);
      else if (slot === 4) this.playYrdenTrap(toX, toY);
      else if (slot === 5) this.playQuenShield(fromX, fromY);
      else if (slot === 6) this.playAxiiHypnosis(fromX, fromY, toX, toY);
      else this.playSwordSlash(fromX, fromY, toX, toY, false);
      return;
    }

    // 3. TRISS MERIGOLD (Pirocinesia e Feitiçaria)
    if (skillId.includes("triss")) {
      if (slot === 1) this.playFireball(fromX, fromY, toX, toY);
      else if (slot === 2) this.playHealingAura(toX, toY);
      else if (slot === 3) this.playIgniBurst(fromX, fromY, toX, toY);
      else if (slot === 4) this.playAlchemicalInferno(fromX, fromY);
      else if (slot === 5) this.playFireball(fromX, fromY, toX, toY);
      else if (slot === 6) this.playMeteorRain(toX, toY);
      else this.playFireball(fromX, fromY, toX, toY);
      return;
    }

    // 4. YENNEFER DE VENGERBERG (Raios e Magia do Caos)
    if (skillId.includes("yen")) {
      if (slot === 1) this.playChainLightning(fromX, fromY, toX, toY);
      else if (slot === 2) this.playChaosRavens(fromX, fromY, toX, toY);
      else if (slot === 3) this.playAardWave(fromX, fromY, toX, toY);
      else if (slot === 4) this.playElectricStorm(toX, toY);
      else if (slot === 5) this.playNorthernWindBomb(fromX, fromY);
      else if (slot === 6) this.playChaosPortal(fromX, fromY);
      else this.playChainLightning(fromX, fromY, toX, toY);
      return;
    }

    // 5. CIRI (Espaço-Tempo e Lâmina Zireael)
    if (skillId.includes("ciri")) {
      if (slot === 1) this.playZireaelSlash(fromX, fromY, toX, toY);
      else if (slot === 2) this.playAxeWhirlwind(fromX, fromY);
      else if (slot === 3) this.playDimensionalSlaughter(toX, toY);
      else if (slot === 4) this.playBlinkWithAfterImage(fromX, fromY, toX, toY);
      else if (slot === 5) this.playBlinkWithAfterImage(fromX, fromY, toX, toY);
      else if (slot === 6) this.playDimensionalSlaughter(toX, toY);
      else this.playZireaelSlash(fromX, fromY, toX, toY);
      return;
    }

    // 6. ZOLTAN CHIVAY (Machado Hendykiano e Força Anã)
    if (skillId.includes("zoltan")) {
      if (slot === 1) this.playHeavyAxeSlam(toX, toY);
      else if (slot === 2) this.playSonicBlade(fromX, fromY, toX, toY);
      else if (slot === 3) this.playMeditationAura(fromX, fromY);
      else if (slot === 4) this.playMahakamGroundSlam(toX, toY);
      else if (slot === 5) this.playAxeWhirlwind(fromX, fromY);
      else if (slot === 6) this.playHeavyAxeSlam(toX, toY);
      else this.playHeavyAxeSlam(toX, toY);
      return;
    }

    // 7. LAMBERT (Besta e Balística de Bruxo)
    if (skillId.includes("lambert")) {
      if (slot === 1) this.playCrossbowBolt(fromX, fromY, toX, toY);
      else if (slot === 2) this.playAardWave(fromX, fromY, toX, toY);
      else if (slot === 3) this.playIgniBurst(fromX, fromY, toX, toY);
      else if (slot === 4) this.playYrdenTrap(toX, toY);
      else if (slot === 5) this.playQuenShield(fromX, fromY);
      else if (slot === 6) this.playAxiiHypnosis(fromX, fromY, toX, toY);
      else this.playCrossbowBolt(fromX, fromY, toX, toY);
      return;
    }

    // 8. ESKEL (Escola do Lobo Defensivo)
    if (skillId.includes("eskel")) {
      if (slot === 1) this.playSwordSlash(fromX, fromY, toX, toY, false);
      else if (slot === 2) this.playAardWave(fromX, fromY, toX, toY);
      else if (slot === 3) this.playIgniBurst(fromX, fromY, toX, toY);
      else if (slot === 4) this.playYrdenTrap(toX, toY);
      else if (slot === 5) this.playQuenShield(fromX, fromY);
      else if (slot === 6) this.playAxiiHypnosis(fromX, fromY, toX, toY);
      else this.playSwordSlash(fromX, fromY, toX, toY, false);
      return;
    }

    // 9. KEIRA METZ (Feitiçaria Arcana e Natureza)
    if (skillId.includes("keira")) {
      if (slot === 1) this.playSonicBlade(fromX, fromY, toX, toY);
      else if (slot === 2) this.playAardWave(fromX, fromY, toX, toY);
      else if (slot === 3) this.playTimeDistortion(toX, toY);
      else if (slot === 4) this.playHealingAura(fromX, fromY);
      else if (slot === 5) this.playBlinkWithAfterImage(fromX, fromY, toX, toY);
      else if (slot === 6) this.playNorthernWindBomb(fromX, fromY);
      else this.playSonicBlade(fromX, fromY, toX, toY);
      return;
    }

    // Padrão Geral
    this.playSwordSlash(fromX, fromY, toX, toY, false);
  }

  // =========================================================================
  // 1. ATAQUE DE ESPADA NATIVO (COMPACTO & LIMPO PARA MMO)
  // =========================================================================
  playSwordSlash(fromX, fromY, toX, toY, isZireael = false) {
    const angle = Phaser.Math.Angle.Between(fromX, fromY, toX, toY);
    const g = this.scene.add.graphics();
    g.setDepth(25);

    const arcColor = isZireael ? 0x00ff99 : 0xffffff;
    const glowColor = isZireael ? 0x00cc66 : 0xcccccc;

    let progress = 0;
    const radius = 20; // Reduzido de 32 para 20 (compacto para MMO)

    this.scene.tweens.add({
      targets: { val: 0 },
      val: 1,
      duration: 130, // Mais ágil e direto
      onUpdate: (tween) => {
        g.clear();
        progress = tween.getValue();
        const startA = angle - Math.PI * 0.35 + (progress * Math.PI * 0.2);
        const endA = angle + Math.PI * 0.35;

        // Brilho exterior sutil
        g.lineStyle(3, glowColor, 0.3 * (1 - progress));
        g.beginPath();
        g.arc(fromX, fromY - 10, radius, startA, endA);
        g.strokePath();

        // Gume nítido da lâmina
        g.lineStyle(1.6, arcColor, 1 - progress * 0.5);
        g.beginPath();
        g.arc(fromX, fromY - 10, radius, startA, endA);
        g.strokePath();
      },
      onComplete: () => {
        g.destroy();
        this.createHitSparks(toX, toY - 10, isZireael ? 0x00ff99 : 0xffea00);
      }
    });
  }

  // =========================================================================
  // 2. TRISS: BOLA DE FOGO COM RASTRO E EXPLOSÃO LIMPA
  // =========================================================================
  playFireball(fromX, fromY, toX, toY) {
    // Projétil compacto
    const fireball = this.scene.add.graphics();
    fireball.setDepth(26);
    fireball.fillStyle(0xffffff, 1);
    fireball.fillCircle(0, 0, 3);
    fireball.fillStyle(0xff8800, 0.8);
    fireball.fillCircle(0, 0, 5);
    fireball.fillStyle(0xff2200, 0.35);
    fireball.fillCircle(0, 0, 8);
    fireball.setPosition(fromX, fromY - 12);

    const dist = Phaser.Math.Distance.Between(fromX, fromY, toX, toY);
    const duration = Math.max(160, Math.min(380, dist * 1.2));

    // Rastro leve de fogo
    const trailTimer = this.scene.time.addEvent({
      delay: 35,
      repeat: Math.floor(duration / 35),
      callback: () => {
        const ember = this.scene.add.image(
          fireball.x + Phaser.Math.Between(-2, 2),
          fireball.y + Phaser.Math.Between(-2, 2),
          "vfx_spark"
        );
        ember.setDepth(24);
        ember.setScale(Phaser.Math.FloatBetween(0.4, 0.7));
        this.scene.tweens.add({
          targets: ember,
          alpha: 0,
          scale: 0.1,
          duration: 180,
          onComplete: () => ember.destroy()
        });
      }
    });

    this.scene.tweens.add({
      targets: fireball,
      x: toX,
      y: toY - 12,
      duration: duration,
      ease: "Quad.easeIn",
      onComplete: () => {
        fireball.destroy();
        trailTimer.remove();
        this.playExplosion(toX, toY - 12, 0xff5500, 20); // Reduzido de 40 para 20
      }
    });
  }

  playMeteorRain(centerX, centerY) {
    for (let i = 0; i < 2; i++) {
      this.scene.time.delayedCall(i * 140, () => {
        const offX = Phaser.Math.Between(-25, 25);
        const offY = Phaser.Math.Between(-20, 20);
        this.playFireball(centerX + offX - 50, centerY + offY - 90, centerX + offX, centerY + offY);
      });
    }
  }

  playAlchemicalInferno(centerX, centerY) {
    this.playExplosion(centerX, centerY, 0xff3300, 26);
    // Anel de fogo compacto
    const ring = this.scene.add.graphics();
    ring.setDepth(20);
    this.scene.tweens.add({
      targets: { r: 5 },
      r: 32,
      duration: 300,
      onUpdate: (tween) => {
        ring.clear();
        const r = tween.getValue();
        ring.lineStyle(2, 0xffaa00, 1 - r / 32);
        ring.strokeCircle(centerX, centerY, r);
      },
      onComplete: () => ring.destroy()
    });
  }

  // =========================================================================
  // 3. YENNEFER: RAIO EM CADEIA / CHOQUE ELÉTRICO PROCEDURAL LIMPO
  // =========================================================================
  playChainLightning(fromX, fromY, toX, toY) {
    const lightning = this.scene.add.graphics();
    lightning.setDepth(26);

    const steps = 4; // Menos segmentos caóticos
    const points = [{ x: fromX, y: fromY - 12 }];
    const dx = (toX - fromX) / steps;
    const dy = (toY - fromY) / steps;

    for (let i = 1; i < steps; i++) {
      const px = fromX + dx * i + Phaser.Math.Between(-6, 6);
      const py = fromY - 12 + dy * i + Phaser.Math.Between(-6, 6);
      points.push({ x: px, y: py });
    }
    points.push({ x: toX, y: toY - 12 });

    // Desenha o relâmpago nítido
    lightning.lineStyle(2, 0xbb86fc, 0.6);
    lightning.beginPath();
    lightning.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) lightning.lineTo(points[i].x, points[i].y);
    lightning.strokePath();

    lightning.lineStyle(1.2, 0xffffff, 0.9);
    lightning.beginPath();
    lightning.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) lightning.lineTo(points[i].x, points[i].y);
    lightning.strokePath();

    this.createHitSparks(toX, toY - 12, 0xbb86fc);

    this.scene.tweens.add({
      targets: lightning,
      alpha: 0,
      duration: 140,
      onComplete: () => lightning.destroy()
    });
  }

  playElectricStorm(centerX, centerY) {
    for (let i = 0; i < 2; i++) {
      this.scene.time.delayedCall(i * 120, () => {
        const tx = centerX + Phaser.Math.Between(-20, 20);
        const ty = centerY + Phaser.Math.Between(-15, 15);
        this.playChainLightning(tx + Phaser.Math.Between(-10, 10), ty - 80, tx, ty);
      });
    }
  }

  playChaosPortal(centerX, centerY) {
    const portal = this.scene.add.graphics();
    portal.setDepth(18);
    this.scene.tweens.add({
      targets: { angle: 0 },
      angle: 360,
      duration: 500,
      onUpdate: (tween) => {
        portal.clear();
        portal.lineStyle(2, 0xd500f9, 0.7);
        portal.strokeEllipse(centerX, centerY, 22, 12);
        portal.lineStyle(1, 0xffffff, 0.8);
        portal.strokeEllipse(centerX, centerY, 14, 8);
      },
      onComplete: () => portal.destroy()
    });
  }

  playChaosRavens(fromX, fromY, toX, toY) {
    this.playChainLightning(fromX, fromY, toX, toY);
  }

  // =========================================================================
  // 4. CIRI: LAMPEJO COM PÓS-IMAGEM E GOLPES DIMENSIONAIS LIMPOS
  // =========================================================================
  playBlinkWithAfterImage(fromX, fromY, toX, toY) {
    const afterImage = this.scene.add.graphics();
    afterImage.setDepth(15);
    afterImage.fillStyle(0x00ff99, 0.4);
    afterImage.fillRoundedRect(fromX - 8, fromY - 26, 16, 26, 3);

    this.scene.tweens.add({
      targets: afterImage,
      alpha: 0,
      duration: 250,
      onComplete: () => afterImage.destroy()
    });

    const beam = this.scene.add.graphics();
    beam.setDepth(16);
    beam.lineStyle(1.8, 0x00ffcc, 0.7);
    beam.lineBetween(fromX, fromY - 14, toX, toY - 14);

    this.scene.tweens.add({
      targets: beam,
      alpha: 0,
      duration: 160,
      onComplete: () => beam.destroy()
    });

    this.createHitSparks(toX, toY - 14, 0x00ff99);
  }

  playZireaelSlash(fromX, fromY, toX, toY) {
    this.playSwordSlash(fromX, fromY, toX, toY, true);
  }

  playDimensionalSlaughter(centerX, centerY) {
    for (let i = 0; i < 2; i++) {
      this.scene.time.delayedCall(i * 90, () => {
        const offX = (i === 0 ? 16 : -16);
        const offY = (i === 0 ? -12 : 12);
        this.playZireaelSlash(centerX - offX, centerY - offY, centerX + offX, centerY + offY);
      });
    }
  }

  playTimeDistortion(centerX, centerY) {
    const wave = this.scene.add.graphics();
    wave.setDepth(15);
    this.scene.tweens.add({
      targets: { r: 4 },
      r: 28,
      duration: 300,
      onUpdate: (tween) => {
        wave.clear();
        const r = tween.getValue();
        wave.lineStyle(2, 0x00e676, 1 - r / 28);
        wave.strokeCircle(centerX, centerY, r);
      },
      onComplete: () => wave.destroy()
    });
  }

  // =========================================================================
  // 5. GERALT & ESKEL: ESCUDO QUEN, AARD, IGNI E YRDEN LIMPOS
  // =========================================================================
  playQuenShield(targetX, targetY) {
    const shield = this.scene.add.graphics();
    shield.setDepth(24);

    let t = 0;
    this.scene.tweens.add({
      targets: { val: 0 },
      val: 1,
      duration: 500,
      onUpdate: () => {
        t += 0.12;
        shield.clear();
        shield.lineStyle(1.8, 0xffd700, 0.75);
        shield.fillStyle(0xffd700, 0.08);
        shield.strokeCircle(targetX, targetY - 14, 18 + Math.sin(t));
        shield.fillCircle(targetX, targetY - 14, 18 + Math.sin(t));
      },
      onComplete: () => shield.destroy()
    });
  }

  playIgniBurst(fromX, fromY, toX, toY) {
    const angle = Phaser.Math.Angle.Between(fromX, fromY, toX, toY);
    for (let i = 0; i < 4; i++) {
      const spread = angle + Phaser.Math.FloatBetween(-0.25, 0.25);
      const spark = this.scene.add.image(fromX, fromY - 12, "vfx_spark");
      spark.setDepth(25);
      spark.setScale(0.6);
      const speed = Phaser.Math.Between(45, 75);

      this.scene.tweens.add({
        targets: spark,
        x: fromX + Math.cos(spread) * speed,
        y: fromY - 12 + Math.sin(spread) * speed,
        scale: 0.1,
        alpha: 0,
        duration: 220,
        onComplete: () => spark.destroy()
      });
    }
  }

  playAardWave(fromX, fromY, toX, toY) {
    const angle = Phaser.Math.Angle.Between(fromX, fromY, toX, toY);
    const wave = this.scene.add.graphics();
    wave.setDepth(22);

    this.scene.tweens.add({
      targets: { dist: 6 },
      dist: 45,
      duration: 200,
      onUpdate: (tween) => {
        wave.clear();
        const d = tween.getValue();
        const arcCenter = { x: fromX + Math.cos(angle) * d, y: fromY - 12 + Math.sin(angle) * d };
        wave.lineStyle(2.5, 0x00e5ff, 1 - d / 45);
        wave.beginPath();
        wave.arc(arcCenter.x, arcCenter.y, 16, angle - Math.PI * 0.25, angle + Math.PI * 0.25);
        wave.strokePath();
      },
      onComplete: () => wave.destroy()
    });
  }

  playYrdenTrap(centerX, centerY) {
    const trap = this.scene.add.graphics();
    trap.setDepth(10);

    let pulse = 0;
    this.scene.tweens.add({
      targets: { p: 0 },
      p: 1,
      duration: 900,
      onUpdate: () => {
        pulse += 0.08;
        trap.clear();
        trap.lineStyle(1.8, 0xd500f9, 0.65 + Math.sin(pulse) * 0.2);
        trap.fillStyle(0x7b1fa2, 0.1);
        trap.strokeCircle(centerX, centerY, 28);
        trap.fillCircle(centerX, centerY, 28);

        trap.lineStyle(1, 0xea80fc, 0.5);
        trap.strokeRect(centerX - 10, centerY - 10, 20, 20);
      },
      onComplete: () => trap.destroy()
    });
  }

  playAxiiHypnosis(fromX, fromY, toX, toY) {
    const spiral = this.scene.add.graphics();
    spiral.setDepth(24);
    this.scene.tweens.add({
      targets: { r: 4 },
      r: 18,
      duration: 280,
      onUpdate: (tween) => {
        spiral.clear();
        const r = tween.getValue();
        spiral.lineStyle(1.8, 0x00e676, 1 - r / 18);
        spiral.strokeCircle(toX, toY - 16, r);
      },
      onComplete: () => spiral.destroy()
    });
  }

  playMeditationAura(x, y) {
    for (let i = 0; i < 3; i++) {
      this.scene.time.delayedCall(i * 100, () => {
        const aura = this.scene.add.image(x + Phaser.Math.Between(-10, 10), y - 6, "vfx_magic_blue");
        aura.setDepth(23);
        aura.setScale(0.5);
        this.scene.tweens.add({
          targets: aura,
          y: y - 35,
          alpha: 0,
          scale: 0.2,
          duration: 400,
          onComplete: () => aura.destroy()
        });
      });
    }
  }

  // =========================================================================
  // 6. ZOLTAN: IMPACTO CONTUNDENTE E FORÇA ANÃ LIMPOS
  // =========================================================================
  playMahakamGroundSlam(centerX, centerY) {
    const shockwave = this.scene.add.graphics();
    shockwave.setDepth(12);

    this.scene.tweens.add({
      targets: { r: 6 },
      r: 32,
      duration: 280,
      onUpdate: (tween) => {
        shockwave.clear();
        const r = tween.getValue();
        shockwave.lineStyle(2.5, 0xb8860b, 1 - r / 32);
        shockwave.strokeCircle(centerX, centerY, r);
      },
      onComplete: () => shockwave.destroy()
    });

    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const smoke = this.scene.add.image(centerX, centerY, "vfx_smoke");
      smoke.setDepth(14);
      smoke.setScale(0.6);
      this.scene.tweens.add({
        targets: smoke,
        x: centerX + Math.cos(a) * 18,
        y: centerY + Math.sin(a) * 10 - 6,
        alpha: 0,
        scale: 0.8,
        duration: 300,
        onComplete: () => smoke.destroy()
      });
    }
  }

  playHeavyAxeSlam(toX, toY) {
    this.playMahakamGroundSlam(toX, toY);
    this.createHitSparks(toX, toY, 0xffcc00);
  }

  playAxeWhirlwind(centerX, centerY) {
    const whirl = this.scene.add.graphics();
    whirl.setDepth(22);
    this.scene.tweens.add({
      targets: { angle: 0 },
      angle: 360,
      duration: 300,
      onUpdate: () => {
        whirl.clear();
        whirl.lineStyle(2, 0xffffff, 0.6);
        whirl.strokeCircle(centerX, centerY - 14, 22);
        whirl.lineStyle(1.2, 0xffaa00, 0.7);
        whirl.strokeCircle(centerX, centerY - 14, 26);
      },
      onComplete: () => whirl.destroy()
    });
  }

  // =========================================================================
  // 7. LAMBERT: DISPARO DE BESTA E VENTO DO NORTE COMPACTOS
  // =========================================================================
  playCrossbowBolt(fromX, fromY, toX, toY) {
    const startY = fromY - 22;
    const endY = toY - 22;
    const angle = Phaser.Math.Angle.Between(fromX, startY, toX, endY);
    const dist = Phaser.Math.Distance.Between(fromX, startY, toX, endY);
    if (dist < 2) return;

    const bolt = this.scene.add.graphics();
    bolt.setDepth(100 + Math.floor(Math.max(fromY, toY)) + 20);

    // Virote nítido com ponta metálica brilhante e rastro dourado na direção exata do ângulo
    bolt.lineStyle(3, 0xffd700, 0.95);
    bolt.lineBetween(-Math.cos(angle) * 10, -Math.sin(angle) * 10, Math.cos(angle) * 8, Math.sin(angle) * 8);
    bolt.lineStyle(2, 0xffffff, 1);
    bolt.lineBetween(0, 0, Math.cos(angle) * 10, Math.sin(angle) * 10);
    bolt.setPosition(fromX, startY);

    const duration = Math.max(70, Math.min(340, dist * 0.55));
    this.scene.tweens.add({
      targets: bolt,
      x: toX,
      y: endY,
      duration,
      ease: "Linear",
      onComplete: () => {
        bolt.destroy();
        this.createHitSparks(toX, endY, 0xffe066);
      }
    });
  }

  playBoltRain(centerX, centerY) {
    for (let i = 0; i < 3; i++) {
      this.scene.time.delayedCall(i * 70, () => {
        const tx = centerX + Phaser.Math.Between(-18, 18);
        const ty = centerY + Phaser.Math.Between(-14, 14);
        this.playCrossbowBolt(tx - 20, ty - 80, tx, ty);
      });
    }
  }

  playNorthernWindBomb(centerX, centerY) {
    this.playExplosion(centerX, centerY, 0x80d8ff, 24);
    const frost = this.scene.add.graphics();
    frost.setDepth(11);
    frost.lineStyle(1.8, 0x00e5ff, 0.7);
    frost.fillStyle(0x00b0ff, 0.12);
    frost.strokeCircle(centerX, centerY, 28);
    frost.fillCircle(centerX, centerY, 28);

    this.scene.tweens.add({
      targets: frost,
      alpha: 0,
      duration: 650,
      onComplete: () => frost.destroy()
    });
  }

  // =========================================================================
  // 8. DANDELION: AURA MUSICAL E ACORDES ELEGANTES
  // =========================================================================
  playBardMusicAura(centerX, centerY) {
    const musicCircle = this.scene.add.graphics();
    musicCircle.setDepth(11);

    this.scene.tweens.add({
      targets: { r: 6 },
      r: 26,
      duration: 450,
      onUpdate: (tween) => {
        musicCircle.clear();
        const r = tween.getValue();
        musicCircle.lineStyle(1.8, 0xffd700, 1 - r / 26);
        musicCircle.strokeCircle(centerX, centerY, r);
      },
      onComplete: () => musicCircle.destroy()
    });

    for (let i = 0; i < 3; i++) {
      this.scene.time.delayedCall(i * 100, () => {
        const note = this.scene.add.image(
          centerX + Phaser.Math.Between(-14, 14),
          centerY - 6,
          "vfx_note"
        );
        note.setDepth(25);
        note.setScale(0.8);
        this.scene.tweens.add({
          targets: note,
          y: centerY - 35,
          alpha: 0,
          scale: 0.9,
          duration: 380,
          onComplete: () => note.destroy()
        });
      });
    }
  }

  playSonicBlade(fromX, fromY, toX, toY) {
    const angle = Phaser.Math.Angle.Between(fromX, fromY, toX, toY);
    const blade = this.scene.add.graphics();
    blade.setDepth(24);

    this.scene.tweens.add({
      targets: { d: 4 },
      d: 48,
      duration: 200,
      onUpdate: (tween) => {
        blade.clear();
        const d = tween.getValue();
        const cx = fromX + Math.cos(angle) * d;
        const cy = fromY - 14 + Math.sin(angle) * d;
        blade.lineStyle(2, 0xffea00, 1 - d / 48);
        blade.beginPath();
        blade.arc(cx, cy, 12, angle - Math.PI * 0.25, angle + Math.PI * 0.25);
        blade.strokePath();
      },
      onComplete: () => blade.destroy()
    });
  }

  playBardSoundwaveBurst(toX, toY) {
    const burst = this.scene.add.graphics();
    burst.setDepth(24);

    this.scene.tweens.add({
      targets: { r: 4 },
      r: 30,
      duration: 300,
      onUpdate: (tween) => {
        burst.clear();
        const r = tween.getValue();
        burst.lineStyle(2.5, 0xffd700, 1 - r / 30);
        burst.strokeCircle(toX, toY, r);
      },
      onComplete: () => burst.destroy()
    });

    for (let i = 0; i < 2; i++) {
      const a = (i / 2) * Math.PI * 2;
      const note = this.scene.add.image(toX, toY, i === 0 ? "vfx_note" : "vfx_note_double");
      note.setDepth(26);
      note.setScale(0.8);
      this.scene.tweens.add({
        targets: note,
        x: toX + Math.cos(a) * 22,
        y: toY + Math.sin(a) * 22 - 8,
        alpha: 0,
        scale: 0.9,
        duration: 350,
        onComplete: () => note.destroy()
      });
    }
  }

  playBardConeChords(fromX, fromY, toX, toY) {
    const angle = Phaser.Math.Angle.Between(fromX, fromY, toX, toY);
    for (let i = -1; i <= 1; i++) {
      const spread = angle + (i * 0.14);
      const chord = this.scene.add.graphics().setDepth(24);
      this.scene.tweens.add({
        targets: { d: 6 },
        d: 50,
        duration: 250,
        delay: Math.abs(i) * 25,
        onUpdate: (tween) => {
          chord.clear();
          const d = tween.getValue();
          const cx = fromX + Math.cos(spread) * d;
          const cy = fromY - 12 + Math.sin(spread) * d;
          chord.lineStyle(2, 0xffd700, 1 - d / 50);
          chord.beginPath();
          chord.arc(cx, cy, 10, spread - Math.PI * 0.2, spread + Math.PI * 0.2);
          chord.strokePath();
        },
        onComplete: () => chord.destroy()
      });
    }
  }

  playBardNotesBarrage(fromX, fromY, toX, toY) {
    for (let i = 0; i < 3; i++) {
      this.scene.time.delayedCall(i * 60, () => {
        const note = this.scene.add.image(
          fromX + Phaser.Math.Between(-6, 6),
          fromY - 14,
          i === 0 ? "vfx_clef" : (i === 1 ? "vfx_note" : "vfx_note_double")
        );
        note.setDepth(26);
        note.setScale(0.8);
        this.scene.tweens.add({
          targets: note,
          x: toX + Phaser.Math.Between(-12, 12),
          y: toY + Phaser.Math.Between(-12, 12),
          alpha: 0,
          scale: 0.9,
          duration: 300,
          onComplete: () => {
            note.destroy();
            this.createHitSparks(toX, toY, 0xffd700);
          }
        });
      });
    }
  }

  playGrandOperaClimax(fromX, fromY) {
    const clef = this.scene.add.image(fromX, fromY - 20, "vfx_clef");
    clef.setDepth(30).setScale(0.5);
    this.scene.tweens.add({
      targets: clef,
      y: fromY - 50,
      scale: 1.2,
      alpha: 0,
      duration: 600,
      onComplete: () => clef.destroy()
    });

    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const note = this.scene.add.image(fromX, fromY - 18, i % 2 === 0 ? "vfx_note" : "vfx_note_double");
      note.setDepth(28);
      note.setScale(0.8);
      this.scene.tweens.add({
        targets: note,
        x: fromX + Math.cos(a) * 35,
        y: fromY - 18 + Math.sin(a) * 28,
        alpha: 0,
        scale: 0.9,
        duration: 500,
        onComplete: () => note.destroy()
      });
    }
  }

  // =========================================================================
  // 9. REGENERAÇÃO E CURA (AURA ALQUÍMICA ASCENDENTE LIMPA)
  // =========================================================================
  playHealingAura(targetX, targetY) {
    for (let i = 0; i < 4; i++) {
      this.scene.time.delayedCall(i * 80, () => {
        const p = this.scene.add.image(
          targetX + Phaser.Math.Between(-12, 12),
          targetY - 4,
          "vfx_magic_green"
        );
        p.setDepth(25);
        p.setScale(0.5);
        this.scene.tweens.add({
          targets: p,
          y: targetY - 32,
          alpha: 0,
          scale: 0.2,
          duration: 350,
          onComplete: () => p.destroy()
        });
      });
    }
  }

  playShieldBash(fromX, fromY, toX, toY) {
    this.createHitSparks(toX, toY, 0xffffff);
  }

  // =========================================================================
  // UTILITÁRIOS: FAÍSCAS E EXPLOSÕES COMPACTAS E OTIMIZADAS PARA MMO
  // =========================================================================
  createHitSparks(x, y, color = 0xffe066) {
    for (let i = 0; i < 4; i++) {
      const a = Math.random() * Math.PI * 2;
      const dist = Phaser.Math.Between(8, 18);
      const spark = this.scene.add.image(x, y, "vfx_spark");
      spark.setDepth(28);
      spark.setTint(color);
      spark.setScale(Phaser.Math.FloatBetween(0.4, 0.7));

      this.scene.tweens.add({
        targets: spark,
        x: x + Math.cos(a) * dist,
        y: y + Math.sin(a) * dist,
        alpha: 0,
        scale: 0.1,
        duration: 150,
        onComplete: () => spark.destroy()
      });
    }
  }

  playExplosion(x, y, color = 0xff5500, radius = 22) {
    const flash = this.scene.add.graphics();
    flash.setDepth(27);
    flash.fillStyle(0xffffff, 0.9);
    flash.fillCircle(x, y, radius * 0.35);
    flash.fillStyle(color, 0.65);
    flash.fillCircle(x, y, radius * 0.65);

    this.scene.tweens.add({
      targets: flash,
      alpha: 0,
      scaleX: 1.2,
      scaleY: 1.2,
      duration: 180,
      onComplete: () => flash.destroy()
    });

    this.createHitSparks(x, y, color);
  }

  playSummonMinions(centerX, centerY) {
    for (let i = 0; i < 2; i++) {
      const offX = i === 0 ? -22 : 22;
      const shadow = this.scene.add.graphics().setDepth(20);
      shadow.fillStyle(0x1a202c, 0.85);
      shadow.fillRoundedRect(centerX + offX - 8, centerY - 26, 16, 26, 4);
      shadow.lineStyle(1.5, 0xecc94b, 0.85);
      shadow.strokeRoundedRect(centerX + offX - 8, centerY - 26, 16, 26, 4);
      this.playSwordSlash(centerX + offX, centerY, centerX, centerY, false);
      this.scene.tweens.add({
        targets: shadow,
        alpha: 0,
        duration: 2100,
        onComplete: () => shadow.destroy()
      });
    }
  }

  playDecoyExplosion(centerX, centerY) {
    const mirror = this.scene.add.graphics().setDepth(22);
    mirror.lineStyle(2, 0xb794f4, 0.9);
    mirror.fillStyle(0x9f7aea, 0.35);
    mirror.fillRoundedRect(centerX - 9, centerY - 28, 18, 28, 4);
    mirror.strokeRoundedRect(centerX - 9, centerY - 28, 18, 28, 4);
    this.scene.tweens.add({
      targets: mirror,
      scaleX: 1.25,
      scaleY: 1.25,
      alpha: 0,
      duration: 650,
      onComplete: () => {
        mirror.destroy();
        this.playExplosion(centerX, centerY - 12, 0xb794f4, 24);
      }
    });
  }

  playStanceAuraPulse(x, y, tintColor = 0xffd700) {
    const ring = this.scene.add.graphics().setDepth(19);
    this.scene.tweens.add({
      targets: { r: 6 },
      r: 28,
      duration: 340,
      onUpdate: (tween) => {
        ring.clear();
        const r = tween.getValue();
        ring.lineStyle(2.2, tintColor, Math.max(0, 0.9 - r / 30));
        ring.strokeEllipse(x, y - 4, r * 1.6, r * 0.9);
      },
      onComplete: () => ring.destroy()
    });
    this.createHitSparks(x, y - 16, tintColor);
  }
}
