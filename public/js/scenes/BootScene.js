export class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: "BootScene" });
  }

  preload() {
    // Limita downloads paralelos para não congelar navegadores nem estourar conexões em túnel externo (trycloudflare)
    this.load.maxParallelDownloads = 6;
    // Pré-carrega em segundo plano sem bloquear a tela inicial de Login/Registro

    // 1. Carrega Mapas Iniciais e Sprites de Sistema (cacheável pelo navegador/Cloudflare)
    const ASSET_VER = "20261206";
    this.load.image("pomarbranco", `/assets/maps/pomarbranco.png?v=${ASSET_VER}`);
    this.load.image("encruzilhadadopomar", `/assets/maps/encruzilhadadopomar.png?v=${ASSET_VER}`);
    this.load.spritesheet("system_weapons1", "/assets/system/Weapons1.png", {
      frameWidth: 96,
      frameHeight: 64
    });
    const weaponTypes = ["sword", "axe", "dagger", "lute", "bow", "arrow"];
    for (const wt of weaponTypes) {
      this.load.image(`weapon_${wt}`, `/assets/weapons/${wt}.png?v=${ASSET_VER}`);
    }
    this.load.image("vara_pesca", `/assets/items/vara_pesca.png?v=${ASSET_VER}`);
    this.load.image("picareta", `/assets/items/picareta.png?v=${ASSET_VER}`);
    this.load.image("mining_rocks_raw", `/assets/d9euoxr-01b195fd-2886-467f-ab12-18f40535bcde.png?v=${ASSET_VER}`);

    // 2. Pré-carrega APENAS o núcleo essencial no BootScene (reduz de 47 MB para ~6 MB -> carregamento em ~2s no 4G/túnel!)
    // Demais heróis/monstros carregam sob demanda (lazy-load) automaticamente no GameScene!
    const manifest = window.SPRITES_MANIFEST || {};
    const loadedKeys = new Set();
    const CORE_BOOT_KEYS = new Set([
      "geralt", "yennefer", "triss", "ciri", "dandelion", "lambert", "eskel", "zoltan", "shani", "keira", "cerys",
      "vesemir", "hathori", "gaunter", "avalach", "vivaldi", "tomira", "vernonroche", "ves", "arminho", "crach", "baraosangrento",
      "lobo", "afogador", "grifo", "rato", "ovelha"
    ]);

    const getAssetVer = (meta) => {
      const ts = meta?.updatedAt ? Date.parse(meta.updatedAt) : NaN;
      return Number.isFinite(ts) ? String(ts) : "20261206";
    };

    for (const [key, s] of Object.entries(manifest)) {
      if (!s || !s.url) continue;
      const pureKey = key.replace(/^hero_/, "");
      if (!CORE_BOOT_KEYS.has(key) && !CORE_BOOT_KEYS.has(pureKey)) continue;
      if (key.startsWith("hero_") && manifest[pureKey]) continue;
      const fw = s.frameWidth || (s.cols === 3 ? 48 : 32);
      const fh = s.frameHeight || 48;
      this.load.spritesheet(key, `${s.url}?v=${getAssetVer(s)}`, {
        frameWidth: fw,
        frameHeight: fh
      });
      loadedKeys.add(key);
    }

    // Fallbacks para heróis padrão caso o manifesto não os contenha
    const defaultHeroKeys = [
      "geralt", "triss", "ciri", "yennefer", "keira",
      "dandelion", "lambert", "eskel", "zoltan", "shani"
    ];
    for (const key of defaultHeroKeys) {
      if (!loadedKeys.has(key)) {
        const isHd = ["geralt", "triss", "ciri", "yennefer", "keira", "dandelion", "lambert", "eskel", "zoltan", "shani"].includes(key);
        const fw = isHd ? 256 : 48;
        const fh = isHd ? 256 : 48;
        this.load.spritesheet(key, `/sprites_padronizados/${key}.png?v=${ASSET_VER}`, {
          frameWidth: fw,
          frameHeight: fh
        });
        this.load.spritesheet(`hero_${key}`, `/sprites_padronizados/${key}.png?v=${ASSET_VER}`, {
          frameWidth: fw,
          frameHeight: fh
        });
      }
    }

    // 3. Carrega Sprites de Monstros e Criaturas do Continente
    const ANIMAL_FRAME_METRICS = {
      canoleta: { fw: 32, fh: 48 },
      rato: { fw: 71, fh: 58 },
      porco: { fw: 32, fh: 32 },
      galinha: { fw: 32, fh: 32 },
      ovelha: { fw: 32, fh: 32 },
      gato: { fw: 32, fh: 32 },
      vaca: { fw: 40, fh: 40 },
      cachorro: { fw: 32, fh: 32 }
    };
    const defaultMonsterKeys = [
      "endriuga", "canoleta", "liche", "aparicao", "damadapeste",
      "afogador", "lobo", "bruxaquatica", "urso", "grifo",
      "rato", "porco", "galinha", "ovelha", "gato", "vaca", "cachorro"
    ];
    for (const mKey of defaultMonsterKeys) {
      if (!loadedKeys.has(mKey)) {
        const meta = manifest[mKey];
        const fallbackDim = ANIMAL_FRAME_METRICS[mKey];
        const fw = meta?.frameWidth || fallbackDim?.fw || 256;
        const fh = meta?.frameHeight || fallbackDim?.fh || 256;
        this.load.spritesheet(mKey, `/sprites_padronizados/${mKey}.png?v=${ASSET_VER}`, {
          frameWidth: fw,
          frameHeight: fh
        });
        loadedKeys.add(mKey);
      }
    }

    this.load.spritesheet("skeleton", "/assets/sprites/browserquest/skeleton.png", { frameWidth: 64, frameHeight: 64 });
    this.load.spritesheet("goblin", "/assets/sprites/browserquest/goblin.png", { frameWidth: 64, frameHeight: 64 });
    this.load.spritesheet("ogre", "/assets/sprites/browserquest/ogre.png", { frameWidth: 64, frameHeight: 64 });
    this.load.spritesheet("deathknight", "/assets/sprites/browserquest/deathknight.png", { frameWidth: 84, frameHeight: 84 });

    // 4. Carrega as Folhas de Animações com Fatiamento Dinâmico (192x192 para 960px, 96x96 para 480px, ou strips)
    const BASE_ANIMATION_METRICS = {
      slash: { frameWidth: 192, frameHeight: 192, totalFrames: 5, scale: 0.38 },
      song: { frameWidth: 192, frameHeight: 192, totalFrames: 15, scale: 0.38 },
      lightning: { frameWidth: 96, frameHeight: 96, totalFrames: 10, scale: 0.65 },
      meditate: { frameWidth: 96, frameHeight: 96, totalFrames: 10, scale: 0.65 },
      arcane: { frameWidth: 96, frameHeight: 96, totalFrames: 10, scale: 0.65 }
    };

    const animManifest = window.ANIMATIONS_MANIFEST || {};
    const animMetrics = { ...BASE_ANIMATION_METRICS };

    // Mescla manifesto dinâmico vindo da API do servidor
    for (const [key, meta] of Object.entries(animManifest)) {
      animMetrics[key] = {
        frameWidth: meta.frameWidth || meta.cell_w || 96,
        frameHeight: meta.frameHeight || meta.cell_h || 96,
        totalFrames: meta.frames || meta.totalFrames || meta.frame_count || 10,
        startFrame: Number(meta.startFrame ?? 0),
        endFrame: Number(meta.endFrame ?? Math.max(0, (meta.frames || meta.frame_count || 10) - 1)),
        anchorOffsetX: Number(meta.anchorOffsetX || 0),
        anchorOffsetY: Number(meta.anchorOffsetY || 0),
        visualFillRatio: Number(meta.visualFillRatio || 0.75),
        fps: Number(meta.fps) || 20,
        scale: meta.scale || ((meta.frameWidth || meta.cell_w) >= 192 ? 0.42 : 0.65)
      };
    }
    window.ANIMATION_METRICS = animMetrics;

    const animNames = ["slash", "song", "lightning", "meditate", "arcane"];

    for (const anim of animNames) {
      const metric = animMetrics[anim] || { frameWidth: 96, frameHeight: 96 };
      const url = animManifest[anim]?.url || animManifest[anim]?.file || `/assets/animations/${anim}.webp`;
      this.load.spritesheet(`anim_${anim}`, url, {
        frameWidth: metric.frameWidth,
        frameHeight: metric.frameHeight
      });
    }

    // Pré-carrega pack leve 30FPS_FA01_* e steel_slash no boot; demais anim_* são carregadas sob demanda em GameScene
    for (const [key, meta] of Object.entries(animManifest)) {
      if (!animNames.includes(key) && (key.startsWith("30FPS_FA01_") || key === "steel_slash")) {
        this.load.spritesheet(`anim_${key}`, meta.url || meta.file || `/assets/animations/${key}.webp`, {
          frameWidth: meta.frameWidth,
          frameHeight: meta.frameHeight
        });
      }
    }

    // Atualiza progresso da barra (Fase 1: interface e recursos base)
    if (window.WitcherLoading) {
      window.WitcherLoading.setText?.(null, "Carregando interface e recursos base...");
    }
    this.load.on("progress", (value) => {
      if (window.WitcherLoading) {
        window.WitcherLoading.progress(Math.round(value * 85));
      }
    });
  }

  create() {
    const manifest = window.SPRITES_MANIFEST || {};

    // Função universal para criar animações no padrão 3x4 (RPG Maker VX/MV) ou 4x4 (XP/MMO) ou 1x1 (NPC estático)
    const registerAnim = (key, pattern = "4x4") => {
      if (!this.textures.exists(key)) return;
      const cleanKey = key.replace(/^hero_/, "");
      const animPrefixes = [key];
      if (cleanKey !== key) animPrefixes.push(cleanKey);
      else animPrefixes.push(`hero_${cleanKey}`);

      if (pattern === "1x1") {
        // Sprite estático de quadro único (ex: Gaunter O'Dimm)
        const dirs = ["down", "left", "right", "up"];
        for (const pfx of animPrefixes) {
          for (const d of dirs) {
            if (!this.anims.exists(`${pfx}_idle_${d}`)) {
              this.anims.create({
                key: `${pfx}_idle_${d}`,
                frames: this.anims.generateFrameNumbers(key, { frames: [0] }),
                frameRate: 1,
                repeat: -1
              });
            }
            if (!this.anims.exists(`${pfx}_walk_${d}`)) {
              this.anims.create({
                key: `${pfx}_walk_${d}`,
                frames: this.anims.generateFrameNumbers(key, { frames: [0] }),
                frameRate: 1,
                repeat: -1
              });
            }
          }
        }
        return;
      }

      if (pattern === "3x4") {
        // RPG Maker VX Ace / MV / MZ: 3 colunas x 4 linhas
        // Walk padrão ping-pong: [0, 1, 2, 1], frame parado (idle) = coluna 1 (meio)
        const dirs = [
          { name: "down", frames: [0, 1, 2, 1], idle: 1, atk: [0, 2, 1] },
          { name: "left", frames: [3, 4, 5, 4], idle: 4, atk: [3, 5, 4] },
          { name: "right", frames: [6, 7, 8, 7], idle: 7, atk: [6, 8, 7] },
          { name: "up", frames: [9, 10, 11, 10], idle: 10, atk: [9, 11, 10] }
        ];

        for (const pfx of animPrefixes) {
          for (const d of dirs) {
            if (!this.anims.exists(`${pfx}_walk_${d.name}`)) {
              this.anims.create({
                key: `${pfx}_walk_${d.name}`,
                frames: this.anims.generateFrameNumbers(key, { frames: d.frames }),
                frameRate: 10,
                repeat: -1
              });
            }
            if (!this.anims.exists(`${pfx}_idle_${d.name}`)) {
              this.anims.create({
                key: `${pfx}_idle_${d.name}`,
                frames: this.anims.generateFrameNumbers(key, { frames: [d.idle] }),
                frameRate: 1,
                repeat: -1
              });
            }
            if (!this.anims.exists(`${pfx}_atk_${d.name}`)) {
              this.anims.create({
                key: `${pfx}_atk_${d.name}`,
                frames: this.anims.generateFrameNumbers(key, { frames: d.atk }),
                frameRate: 12,
                repeat: 0
              });
            }
          }
        }
      } else {
        // Padrão Atual / IA 4 colunas x 4 linhas:
        // Na folha 4x4, a coluna 1 possui a postura neutra (com exceções especiais para Liche e Necroso)
        const cleanK = String(key || "").replace(/^hero_/, "").toLowerCase();
        let dirs;
        if (cleanK === "liche") {
          // Liche: reserva índices [2, 5, 8] (frames 3, 6, 9) exclusivamente p/ teletransporte/intangibilidade
          dirs = [
            { name: "down",  frames: [0, 1, 3],       idle: 1,  atk: [0, 1, 3] },
            { name: "left",  frames: [4, 6, 7],       idle: 4,  atk: [4, 6, 7] },
            { name: "right", frames: [9, 10, 11],     idle: 9,  atk: [9, 10, 11] },
            { name: "up",    frames: [12, 13, 14, 15], idle: 13, atk: [12, 13, 14] }
          ];
          if (!this.anims.exists("liche_teleport")) {
            this.anims.create({
              key: "liche_teleport",
              frames: this.anims.generateFrameNumbers(key, { frames: [2, 5, 8] }),
              frameRate: 8,
              repeat: 0
            });
          }
        } else if (cleanK === "necroso") {
          // Necroso: reserva índices [3, 11, 15] (frames 4, 12, 16) exclusivamente p/ HP crítico / prestes a explodir
          dirs = [
            { name: "down",  frames: [0, 1, 2],    idle: 1,  atk: [0, 1, 2] },
            { name: "left",  frames: [4, 5, 6, 7], idle: 5,  atk: [4, 5, 6] },
            { name: "right", frames: [8, 9, 10],   idle: 9,  atk: [8, 9, 10] },
            { name: "up",    frames: [12, 13, 14], idle: 13, atk: [12, 13, 14] }
          ];
          if (!this.anims.exists("necroso_critical")) {
            this.anims.create({
              key: "necroso_critical",
              frames: this.anims.generateFrameNumbers(key, { frames: [3, 11, 15, 11] }),
              frameRate: 7,
              repeat: -1
            });
          }
        } else {
          const idleCol = 1;
          dirs = [
            { name: "down", frames: [0, 1, 2, 3], idle: 0 * 4 + idleCol, atk: [0, 1, 2, 0] },
            { name: "left", frames: [4, 5, 6, 7], idle: 1 * 4 + idleCol, atk: [4, 5, 6, 4] },
            { name: "right", frames: [8, 9, 10, 11], idle: 2 * 4 + idleCol, atk: [8, 9, 10, 8] },
            { name: "up", frames: [12, 13, 14, 15], idle: 3 * 4 + idleCol, atk: [12, 13, 14, 12] }
          ];
        }

        for (const pfx of animPrefixes) {
          for (const d of dirs) {
            if (!this.anims.exists(`${pfx}_walk_${d.name}`)) {
              this.anims.create({
                key: `${pfx}_walk_${d.name}`,
                frames: this.anims.generateFrameNumbers(key, { frames: d.frames }),
                frameRate: 10,
                repeat: -1
              });
            }
            if (!this.anims.exists(`${pfx}_idle_${d.name}`)) {
              this.anims.create({
                key: `${pfx}_idle_${d.name}`,
                frames: this.anims.generateFrameNumbers(key, { frames: [d.idle] }),
                frameRate: 1,
                repeat: -1
              });
            }
            if (!this.anims.exists(`${pfx}_atk_${d.name}`)) {
              this.anims.create({
                key: `${pfx}_atk_${d.name}`,
                frames: this.anims.generateFrameNumbers(key, { frames: d.atk }),
                frameRate: 12,
                repeat: 0
              });
            }
          }
        }
      }
    };

    const inferPattern = (s) => s?.pattern || (s?.cols === 3 ? "3x4" : (s?.cols === 1 ? "1x1" : "4x4"));

    // 1. Registra animações para todos os sprites presentes no Manifesto
    for (const [key, s] of Object.entries(manifest)) {
      const pat = inferPattern(s);
      registerAnim(key, pat);
      if (s.category === "hero" || ["geralt", "triss", "ciri", "yennefer", "keira", "dandelion", "lambert", "eskel", "zoltan", "shani"].includes(key)) {
        registerAnim(`hero_${key.replace(/^hero_/, "")}`, pat);
      }
    }

    // 2. Garante os heróis padrão
    const defaultHeroKeys = [
      "geralt", "triss", "ciri", "yennefer", "keira",
      "dandelion", "lambert", "eskel", "zoltan", "shani"
    ];
    for (const key of defaultHeroKeys) {
      const pat = inferPattern(manifest[key]);
      registerAnim(key, pat);
      registerAnim(`hero_${key}`, pat);
    }

    // 3. Garante monstros padrão
    const allMonsterKeys = [
      "endriuga", "canoleta", "liche", "aparicao", "damadapeste",
      "afogador", "lobo", "bruxaquatica", "urso", "grifo",
      "rato", "porco", "galinha", "ovelha", "gato", "vaca", "cachorro"
    ];
    for (const mKey of allMonsterKeys) {
      registerAnim(mKey, inferPattern(manifest[mKey]));
    }

    // 3.1. Configuração de Mipmaps e Filtro Linear WebGL Real para Sprites e Texturas em Alta Definição (HD 2D)
    // Gera mipmaps reais via WebGL gl.generateMipmap em texturas POT (1024x1024) para eliminar cintilação, serrilhado e perda de nitidez em movimento
    const enableHeroMipmap = (texKey) => {
      const game = window.game || this.game;
      if (!game || !game.textures || !game.textures.exists(texKey)) return;
      const tex = game.textures.get(texKey);
      if (!tex || !tex.source) return;
      if (window.SPRITES_MANIFEST?.[texKey]?.filter === "nearest") {
        tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
        return;
      }

      const gl = game.renderer?.gl;
      for (const src of tex.source) {
        if (!src) continue;
        const w = src.width;
        const h = src.height;
        const isPot = (w & (w - 1)) === 0 && (h & (h - 1)) === 0 && w > 0 && h > 0;
        
        if (gl && src.glTexture?.webGLTexture) {
          const prevTex = gl.getParameter(gl.TEXTURE_BINDING_2D);
          gl.bindTexture(gl.TEXTURE_2D, src.glTexture.webGLTexture);
          if (isPot) {
            gl.generateMipmap(gl.TEXTURE_2D);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
            src.glTexture.minFilter = gl.LINEAR_MIPMAP_LINEAR;
            src.glTexture.magFilter = gl.LINEAR;
          } else {
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
            src.glTexture.minFilter = gl.LINEAR;
            src.glTexture.magFilter = gl.LINEAR;
          }
          gl.bindTexture(gl.TEXTURE_2D, prevTex || null);
          game.renderer?.resetTextures?.();
        } else {
          tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
        }
      }
    };
    window.enableHeroMipmap = enableHeroMipmap;

    const rpgMakerAnimals = new Set(["porco", "vaca", "rato", "galinha", "ovelha", "gato", "cachorro", "vizima_full_map"]);

    for (const [key, s] of Object.entries(manifest)) {
      if (rpgMakerAnimals.has(key)) {
        if (this.textures.exists(key)) this.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST);
      } else {
        enableHeroMipmap(key);
        const heroKey = `hero_${key.replace(/^hero_/, "")}`;
        enableHeroMipmap(heroKey);
      }
    }
    enableHeroMipmap("geralt");
    enableHeroMipmap("hero_geralt");

    const allTextures = this.textures.list || {};
    for (const [texKey, tex] of Object.entries(allTextures)) {
      if (!tex) continue;
      if (rpgMakerAnimals.has(texKey)) {
        tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
      } else if (!texKey.startsWith("__")) {
        tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
      }
    }

    // 4. Registro Inteligente das Animações com Contagem Real de Frames
    const animMetrics = window.ANIMATION_METRICS || {};
    const registeredAnimKeys = new Set(Object.keys(animMetrics));
    for (const name of ["slash", "heavy_slash", "hit", "fire", "lightning", "heal", "aard", "quen", "yrden", "axii", "arrow", "blink", "whirl", "vines", "song", "ice", "meditate", "arcane"]) {
      registeredAnimKeys.add(name);
    }

    for (const anim of registeredAnimKeys) {
      const animKey = `anim_${anim}`;
      if (this.textures.exists(animKey)) {
        const metric = animMetrics[anim] || { totalFrames: 10 };
        const startFrame = Math.max(0, Number(metric.startFrame ?? 0));
        const endFrame = Math.max(startFrame, Number(metric.endFrame ?? Math.max(0, (metric.totalFrames || 10) - 1)));
        if (!this.anims.exists(animKey)) {
          this.anims.create({
            key: animKey,
            frames: this.anims.generateFrameNumbers(animKey, { start: startFrame, end: endFrame }),
            frameRate: Number(metric.fps) || 20,
            repeat: 0
          });
        }
      }
    }

    // 5. Registro das Animações de Golpe de Armas do RPG Maker (Weapons1.png)
    if (this.textures.exists("system_weapons1")) {
      this.anims.create({
        key: "weapon_sword_swing",
        frames: this.anims.generateFrameNumbers("system_weapons1", { frames: [6, 7, 8] }),
        frameRate: 15,
        repeat: 0
      });
      this.anims.create({
        key: "weapon_axe_swing",
        frames: this.anims.generateFrameNumbers("system_weapons1", { frames: [18, 19, 20] }),
        frameRate: 15,
        repeat: 0
      });
    }

    // 6. Registra Tilesheet de Rochas de Mineração (grade 13 colunas x 6 linhas)
    if (this.textures.exists("mining_rocks_raw") && !this.textures.exists("mining_rocks_sheet")) {
      const rockImg = this.textures.get("mining_rocks_raw").getSourceImage();
      if (rockImg && rockImg.width && rockImg.height) {
        const frameWidth = Math.floor(rockImg.width / 13);
        const frameHeight = Math.floor(rockImg.height / 6);
        this.textures.addSpriteSheet("mining_rocks_sheet", rockImg, { frameWidth, frameHeight });
      }
    }

    console.log("[BootScene] Spritesheets universais (3x4 e 4x4) e animações carregadas com sucesso.");
    this.scene.start("GameScene");
  }
}
