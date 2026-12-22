import { VFXManager, SKILL_PROCEDURAL_VFX } from "../vfx/VFXManager.js";
import { PVFX_ALIASES, normalizePvfxEffect, resolvePvfxKey } from "../vfx/VFXNormalizer.js";
import { WeatherParallaxManager } from "../vfx/WeatherParallaxManager.js";

export class GameScene extends Phaser.Scene {
  static CONTINUOUS_FLYING_SPRITES = new Set([
    "harpia", "harpia_celaeno", "erinia", "sereia", "tatterwing", "royal_wyvern",
    "basilisco", "basilisco_de_prata", "grifo", "arquegrifo", "cocatriz", "opinicus",
    "lagaz", "mosca_da_zerrikania", "silfide_arcana", "aparicao", "aparicaonoturna",
    "damadapeste", "jenny_dos_bosques", "tordo", "beannshie", "nocnica", "penitente",
    "hym", "djinn", "ifrit", "miasma", "volet_meir", "dlc_escuridao_templo",
    "dlc_boss_verdum", "dlc_helel", "dlc_corvino", "dlc_matinta_pereira"
  ]);

  static PVFX_ALIASES = PVFX_ALIASES;

  static HERO_CANON_SCALE = {
    zoltan: 0.80,
    shani: 0.91, priscilla: 0.91, ciri: 0.92, triss: 0.93, cerys: 0.93, vivienne: 0.93,
    keira: 0.94, fringilla: 0.95, yennefer: 0.95, filippa: 0.95, syanna: 0.95, saskia: 0.97,
    dandelion: 0.98, iorveth: 0.98, regis: 0.99, vlodimir: 0.99,
    geralt: 1.00, lambert: 1.00, eskel: 1.01, olgierd: 1.02,
    dettlaff: 1.06, hjalmar: 1.07, dijkstra: 1.09, letho: 1.10, morkvarg: 1.12,
    arminho: 1.18, npc_dev_gm: 1.15
  };

  static MONSTER_CANON_PCT = {
    // Faixa 1 (65% - 85%)
    rato: 65, dlc_grigori: 75, dlc_corvino: 75, ovelha: 75, porco: 78, nekker: 80, knocker: 82, barbegazi: 85,
    // Faixa 2 (100% - 118%)
    lobo: 102, vaca: 105, javali_selvagem: 105, javali_de_toussaint: 105, assassino_da_salamandra: 105,
    dlc_alex_tauren: 105, sereia: 105, rusalka: 105, silfide_arcana: 105, warg: 106, sucubo: 106, moola: 106,
    pantera: 108, erinia: 108, harpia: 108, tordo: 108, cavaleiro_amaldicoado: 110, geels_reflexo: 110,
    afogador: 110, carnical: 110, barghest: 110, vibora_de_zerrikania: 110,
    guerreiro_vodyanoi: 112, barroso: 112, devoradora: 112, perfuroso: 112, aparicao: 112, plumard: 112,
    endriuga: 112, kikimore: 112, tatterwing: 112, afogador_mortal: 114, rotfiend: 114, nevoloso: 114,
    aracnomorfo: 114, verme: 114, caranguejo_das_dunas: 114, dlc_obake: 114, carnical_atroz: 115,
    aparicaonoturna: 115, hirikka: 115, miasma: 115, dlc_jagruma: 115, necroso: 116, dlc_chortor: 116, vigilosaur: 118,
    // Faixa 3 (120% - 140%)
    verdum: 120, bruxaquatica: 124, nekker_warrior: 124, cerberus_cacada: 125, lugubre: 125,
    fantasma_da_cinderela: 125, endriuga_macho: 126, equinope: 126, lobo_mau: 126, ulfhedinn: 128,
    dlc_mabel: 128, dlc_soldados_ordem: 128, guerreiroendriuga: 130, dlc_asper: 130, bloedzuiger: 130,
    mago_de_ofieri: 130, dlc_denvis: 130, dlc_matinta_pereira: 130, urso: 132, gargula: 132,
    basilisco: 132, centopeia_gigante: 132, lamia: 132, bruxa_lamuriosa: 132, beannshie: 132,
    ignis_fatuus: 132, pryskirniks: 132, harpia_celaeno: 132, fugas: 134, abaya: 134,
    mosca_da_zerrikania: 134, dlc_thalorien: 134, dlc_prestcha: 134, royal_wyvern: 135, elemental_do_fogo: 135,
    armored_hound: 135, nocnica: 135, bes: 136, dlc_aspidochelone: 136, dlc_karkan: 136,
    penitente: 136, tumulir: 136, garkain: 136, berserker: 138, anfisbena: 138, dlc_etereo_darko: 138,
    dlc_schatten: 138, dlc_venfayla: 138, golem: 140, troll_do_gelo: 140, dlc_bassalto: 140, dlc_sussurrador: 140,
    // Faixa 4 (145% - 168%)
    lobisomem_ch2: 146, arquespora: 146, sylvano: 148, jackapace: 148, protego: 148,
    aracnaquintinosa: 150, arachna: 150, bullvore: 152, lagaz: 152, opinicus: 152, peryton: 152,
    esfinge: 155, elemental_da_terra: 158, koshchey: 158, troll_de_pedra: 158, elemental_de_gelo: 158,
    gigaescorpiao: 158, aranha_gigante_da_zerrikania: 158, dao: 160, yghern: 160, ciclope: 165, kraken: 168,
    // Faixa 5 (155% - 178%)
    damadapeste: 155, jenny_dos_bosques: 155, bruxasepulcral: 158, katakan: 158, striga: 158,
    orianna: 158, bruxa_ma: 158, gaunter_odimm_boss: 158, sibilante: 158, tecela: 158,
    etereo: 160, ekkimu: 160, alquimista: 160, boss_morkvarg: 162, dlc_shaw_okami: 162,
    liche: 164, hym: 164, ekhnidea: 164, dlc_boss_darko: 164, boss_geels: 164,
    liche_anciao: 166, melusine: 166, protofleder: 166, ifrit: 166, dlc_boss_lugubre: 166,
    dlc_rainha_branca: 166, dlc_helel: 166, boss_caranthir: 166, nithral: 168,
    boss_eredin: 170, dlc_nightfall: 170, dlc_boss_lysandro: 170, boss_imlerith: 176, dlc_boss_nargor: 178,
    // Faixa 6 (185% - 208%)
    cocatriz: 185, fetulho: 185, o_fantasma_apiario: 185, grifo: 188, harrisi: 188,
    rainha_endriuga: 188, sapo_principe: 188, korrigan: 188, draugir: 192, shaelmaar: 192,
    gruteiro: 192, basilisco_de_prata: 194, aeschna: 194, armadilha_solar: 194, djinn: 195,
    arquegrifo: 198, kernun: 198, chernobog: 198, manticora: 200, dlc_escuridao_templo: 200, dlc_boss_verdum: 200,
    // Faixa 7 (215% - 260%)
    fiend: 218, frightener: 218, zeugl: 218, morvudd: 222, golyat: 225, caseiro: 225,
    chorabash: 228, kayran: 235, therazane: 235, verme_de_areia: 238, gigante_de_gelo: 238,
    volet_meir: 238, dagon: 245, ruehin: 252, dragao_vermelho: 260
  };

  constructor() {
    super({ key: "GameScene" });
    this.socket = null;
    this.localPlayer = null;
    this.localPlayerSprite = null;
    this.targetSelectionSprite = null;
    this.selectedTargetId = null;
    this.vfx = null;

    this.otherPlayers = new Map();   // id -> sprite
    this.monsters = new Map();       // instanceId -> sprite
    this.mapEvents = [];             // Lista de eventos interativos do mapa

    this.cursors = null;
    this.wasd = null;
    this.lastInputTime = 0;
    this.mobileMove = { normX: 0, normY: 0 };
    this.mapLayers = null;
    this._loadedMapTextureKeys = new Set();
    this._buildingMapId = null;
    this._activeWeaponOverlays = new Set();
    this._loadingWeaponUrls = new Set();
  }

  _ensureWeaponTextureImg(key, url) {
    if (!key || !url || !this.textures || this.textures.exists(key)) return;
    if (this._loadingWeaponUrls?.has(key)) return;
    this._loadingWeaponUrls?.add(key);
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        if (this.textures && !this.textures.exists(key)) {
          this.textures.addImage(key, img);
        }
      } catch (_) {}
    };
    img.src = url;
  }

  async _preloadWeaponsAsync() {
    try {
      const resp = await fetch("/assets/weapons/weapons_manifest.json");
      if (!resp.ok) return;
      const wMan = await resp.json();
      if (!wMan || typeof wMan !== "object") return;
      this.weaponsManifest = wMan;
      window.WEAPONS_MANIFEST = wMan;
      for (const [wid, wMeta] of Object.entries(wMan)) {
        if (wMeta?.url) this._ensureWeaponTextureImg(wid, wMeta.url);
      }
    } catch (_) {}
  }

  preload() {
    const v = Date.now();
    const lpcSpecs = [
      { key: "lpc_sword",  url: `/assets/weapons/lpc/lpc_sword.png?v=${v}`,  fw: 192, fh: 192 },
      { key: "lpc_saber",  url: `/assets/weapons/lpc/lpc_saber.png?v=${v}`,  fw: 128, fh: 128 },
      { key: "lpc_dagger", url: `/assets/weapons/lpc/lpc_dagger.png?v=${v}`, fw: 64,  fh: 64  },
      { key: "lpc_axe",    url: `/assets/weapons/lpc/lpc_axe.png?v=${v}`,    fw: 192, fh: 192 },
      { key: "lpc_bow",    url: `/assets/weapons/lpc/lpc_bow.png?v=${v}`,    fw: 64,  fh: 64  }
    ];
    for (const s of lpcSpecs) {
      if (!this.textures.exists(s.key)) {
        this.load.spritesheet(s.key, s.url, { frameWidth: s.fw, frameHeight: s.fh });
      }
    }
    if (!this.textures.exists("treasure_chest_sprite")) {
      this.load.image("treasure_chest_sprite", "/assets/sprites/browserquest/chest.png");
    }
    if (!this.textures.exists("pomar_portal_sheet")) {
      this.load.spritesheet("pomar_portal_sheet", "/sprites_padronizados/portal.png", { frameWidth: 80, frameHeight: 80 });
    }
  }

  create() {
    // Fase 2.5 (Item D): Textura placeholder procedural + handler seguro de loaderror (nunca quebra a cena se recurso falhar)
    if (!this.textures.exists("__placeholder_sprite")) {
      const g = this.make.graphics({ x: 0, y: 0, add: false });
      g.fillStyle(0x2b1d2e, 0.9);
      g.fillRoundedRect(2, 2, 28, 44, 6);
      g.lineStyle(2, 0xd4af37, 1);
      g.strokeRoundedRect(2, 2, 28, 44, 6);
      g.fillStyle(0xd4af37, 1);
      g.fillCircle(16, 18, 6);
      g.generateTexture("__placeholder_sprite", 32, 48);
      g.destroy();
    }
    this.load.on("loaderror", (file) => {
      console.warn(`[GameScene] Falha ao carregar recurso '${file?.key || file?.url}'; usando placeholder visual.`);
    });

    // 1. Configuração de Câmera e Mundo (Zoom responsivo para mobile e desktop)
    this.physics.world.setBounds(0, 0, 2048, 1600);
    this.cameras.main.setBounds(0, 0, 2048, 1600);
    const isTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
    const isMobile = window.innerWidth <= 920 || window.innerHeight <= 500 || isTouch;
    // Performance Mobile: limita devicePixelRatio do canvas em telas 3x para manter FPS alto e estável sem aquecer o aparelho
    const cappedDpr = isMobile ? Math.min(window.devicePixelRatio || 1, 1.5) : Math.min(window.devicePixelRatio || 1, 2);
    this.textResolution = cappedDpr;
    if (isMobile && this.game?.canvas && (window.devicePixelRatio || 1) > 1.5) {
      const targetW = Math.round(window.innerWidth * cappedDpr);
      const targetH = Math.round(window.innerHeight * cappedDpr);
      if (this.game.canvas.width > targetW || this.game.canvas.height > targetH) {
        this.scale?.resize?.(window.innerWidth, window.innerHeight);
      }
    }
    // No celular, zoom equilibrado entre 1.0 e 1.35; no desktop 1.4 para nitidez e imersão
    const initialZoom = isMobile ? 1.25 : 1.4;
    this.cameras.main.setZoom(initialZoom);
    this.currentZoom = initialZoom;
    this.cameras.main.roundPixels = false;
    this.cameras.main.setRoundPixels(false);

    // 1.1 Inicializa Gerenciador de Efeitos Visuais (VFX) & carrega armas 60 FPS sem tocar no Phaser.Loader
    this.vfx = new VFXManager(this);
    setTimeout(() => this._preloadWeaponsAsync(), 700);

    // 2. Anel de Seleção de Alvo (Dourado/Vermelho sob os pés)
    this.targetSelectionSprite = this.add.graphics().setDepth(5).setVisible(false);

    // 3. Teclado (WASD + Setas + Atalhos Numéricos 1 a 10)
    // Desativa captura e preventDefault global do Phaser para não bloquear digitação em inputs HTML
    if (this.input.keyboard) {
      this.input.keyboard.preventDefault = false;
      this.input.keyboard.clearCaptures();
    }

    this.cursors = this.input.keyboard.createCursorKeys();
    // Garante que setas, espaço e shift não tenham captura preventDefault
    if (this.input.keyboard) {
      this.input.keyboard.removeCapture([
        Phaser.Input.Keyboard.KeyCodes.UP,
        Phaser.Input.Keyboard.KeyCodes.DOWN,
        Phaser.Input.Keyboard.KeyCodes.LEFT,
        Phaser.Input.Keyboard.KeyCodes.RIGHT,
        Phaser.Input.Keyboard.KeyCodes.SPACE,
        Phaser.Input.Keyboard.KeyCodes.SHIFT
      ]);
    }

    this.wasd = {
      W: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W, false),
      A: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A, false),
      S: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S, false),
      D: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D, false)
    };
    this.unstuckKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.J, false);
    this._lastUnstuckJumpMs = 0;

    if (!this.pvfxCatalogMap) {
      this.pvfxCatalogMap = new Map();
      Promise.all([
        fetch("/assets/animations/vfx/pvfx_catalog.json").then((r) => (r.ok ? r.json() : null)).catch(() => null),
        fetch("/api/animations/manifest").then((r) => (r.ok ? r.json() : null)).catch(() => null)
      ])
        .then(([json, manifest]) => {
          if (json && Array.isArray(json.effects)) {
            for (const eff of json.effects) {
              this.pvfxCatalogMap.set(eff.id, eff);
            }
            for (const [aliasKey, targetKey] of Object.entries(GameScene.PVFX_ALIASES)) {
              const targetEff = this.pvfxCatalogMap.get(targetKey);
              if (targetEff && !this.pvfxCatalogMap.has(aliasKey)) {
                this.pvfxCatalogMap.set(aliasKey, { ...targetEff, id: aliasKey });
              }
            }
          }
          if (manifest && typeof manifest === "object") {
            for (const dbAnim of Object.values(manifest)) {
              if (dbAnim && typeof dbAnim.id === "string" && dbAnim.id.startsWith("pvfx:")) {
                const base = this.pvfxCatalogMap.get(dbAnim.id) || {};
                this.pvfxCatalogMap.set(dbAnim.id, { ...base, ...dbAnim });
              }
            }
          }
        })
        .catch(() => {});
    }

    if (this._windowAbort) this._windowAbort.abort();
    this._windowAbort = new AbortController();
    const winSig = this._windowAbort.signal;
    this.events.once("shutdown", () => {
      this._windowAbort?.abort();
      if (Array.isArray(this._boundSocketHandlers)) {
        for (const [ev, fn] of this._boundSocketHandlers) {
          this.socket?.off?.(ev, fn);
        }
        this._boundSocketHandlers = [];
      }
    });

    // Atalhos 1 a 6 (Sinais/Habilidades), R, F, T (Consumíveis), 0 (Mochila)
    window.addEventListener("keydown", (e) => {
      if (document.activeElement && ["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName)) return;
      if (e.repeat || !e.key) return;
      const npcDialog = document.getElementById("modal-npc-dialog");
      if (npcDialog && !npcDialog.classList.contains("hidden")) return;
      const kLower = e.key.toLowerCase();
      if (e.key >= "1" && e.key <= "6") {
        const slot = parseInt(e.key, 10);
        this.castSkill(slot);
      } else if (e.key === "7" || kLower === "r") {
        this.castSkill(7);
      } else if (e.key === "8" || kLower === "f") {
        this.castSkill(8);
      } else if (e.key === "9" || kLower === "t") {
        this.castSkill(9);
      } else if (e.key === "0") {
        this.castSkill(10);
      } else if (e.key === "F9") {
        // Fase 4D (#5): Tecla de debug de colisão HD (exclusiva para isAdmin em this.localPlayer)
        if (this.localPlayer?.isAdmin) {
          e.preventDefault();
          this.toggleDebugCollisionOverlay();
        }
      }
    });

    // 4. Listeners Globais da UI
    window.addEventListener("mobile_joystick_move", (e) => {
      this.mobileMove = e.detail;
    }, { signal: winSig });

    window.addEventListener("cast_skill_intent", (e) => {
      this.castSkill(e.detail.slot || e.detail.keySlot || 1, e.detail.targetSlot);
    }, { signal: winSig });

    window.addEventListener("combat_stance_toggled", (e) => {
      const cfg = e.detail?.config;
      if (this.localPlayerSprite && cfg) {
        this.vfx?.playStanceAuraPulse(this.localPlayerSprite.x, this.localPlayerSprite.y, cfg.tint || 0xffd700);
        this.localPlayerSprite.setTint(cfg.tint || 0xffd700);
        this.time.delayedCall(200, () => {
          if (this.localPlayerSprite && !this.isDead) this.localPlayerSprite.clearTint();
        });
      }
    }, { signal: winSig });

    window.addEventListener("local_player_effects_updated", (e) => {
      const raw = e.detail?.effects || [];
      this._localEffects = raw.map((ef) => ({
        k: ef.key || ef.k,
        iconUrl: ef.iconUrl || `/assets/icons/status/${ef.key || ef.k || "shield"}.svg`,
        tint: ef.tintColor || ef.tint || "",
        debuff: Boolean(ef.isDebuff ?? ef.debuff)
      }));
      if (!this.isDead && this.localPlayerSprite) {
        this.updateEntityStatusBadges("local", this.localPlayerNameText || this.localNameTag, this._localEffects);
        this.updateEntityStatusAura("local", this.localPlayerSprite, this._localEffects);
      }
    }, { signal: winSig });

    window.addEventListener("blur", () => {
      this.mobileMove = { normX: 0, normY: 0 };
      this.autoWalkTarget = null;
      this.isLocalMoving = false;
    }, { signal: winSig });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        this.mobileMove = { normX: 0, normY: 0 };
        this.autoWalkTarget = null;
        this.isLocalMoving = false;
      }
    }, { signal: winSig });

    window.addEventListener("space_action_intent", () => {
      this.handleInteractIntent();
    }, { signal: winSig });

    window.addEventListener("toggle_mobile_auto_combat", () => {
      this._mobileAutoCombat = !this._mobileAutoCombat;
      if (!this._mobileAutoCombat) {
        this.autoAttackTargetId = null;
      } else if (this.localPlayerSprite && this.monsters) {
        let bestId = null;
        let bestDist = 420;
        for (const [mid, m] of this.monsters.entries()) {
          if (!m?.sprite || m.hp <= 0 || m.isDead || m.isAlliedSummon) continue;
          const d = Phaser.Math.Distance.Between(this.localPlayerSprite.x, this.localPlayerSprite.y, m.sprite.x, m.sprite.y);
          if (d < bestDist) {
            bestDist = d;
            bestId = mid;
          }
        }
        if (bestId) this.autoAttackTargetId = bestId;
      }
      window.dispatchEvent(new CustomEvent("mobile_auto_combat_state", { detail: { active: this._mobileAutoCombat } }));
    }, { signal: winSig });

    window.addEventListener("player_level_up", (e) => {
      this.showLevelUpAnimation(e.detail.level);
    }, { signal: winSig });

    window.addEventListener("camera_zoom_changed", (e) => {
      if (e.detail?.zoom) {
        this.cameras.main.setZoom(e.detail.zoom);
      }
    }, { signal: winSig });

    this.followTargetId = null;
    this.followTargetName = null;
    window.addEventListener("start_party_follow", (e) => {
      this.followTargetId = e.detail?.targetId;
      this.followTargetName = e.detail?.targetName;
    }, { signal: winSig });
    window.addEventListener("cancel_party_follow", () => {
      this.followTargetId = null;
      this.followTargetName = null;
    }, { signal: winSig });

    // Redimensionamento de tela, Zoom e Pinch-to-Zoom registrados uma única vez no create()
    this.scale.on("resize", (gameSize) => {
      this.handleResize(gameSize);
    });
    window.addEventListener("resize", () => {
      this.handleResize();
    }, { signal: winSig });
    window.addEventListener("set_game_zoom", (e) => {
      if (e.detail?.zoom !== undefined) {
        this.setGameZoom?.(e.detail.zoom, true);
      } else if (e.detail?.delta !== undefined) {
        this.setGameZoom?.((this.currentZoom || 1.35) + e.detail.delta, true);
      }
    }, { signal: winSig });
    this.input.on("wheel", (pointer, gameObjects, deltaX, deltaY) => {
      const delta = deltaY < 0 ? 0.15 : -0.15;
      this.setGameZoom?.((this.currentZoom || 1.35) + delta, true);
    });
    this.input.addPointer(1);
    this.input.on("pointermove", (pointer) => {
      if (this._bombAimItem && this._bombAimGfx) {
        const wp = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
        this._drawBombAimPreview(wp.x, wp.y);
      }
      if (this.input.pointer1 && this.input.pointer2 && this.input.pointer1.isDown && this.input.pointer2.isDown) {
        const dist = Phaser.Math.Distance.Between(
          this.input.pointer1.x, this.input.pointer1.y,
          this.input.pointer2.x, this.input.pointer2.y
        );
        if (this.lastPinchDist) {
          const pinchDelta = (dist - this.lastPinchDist) * 0.005;
          if (Math.abs(pinchDelta) > 0.01) {
            this.setGameZoom(this.currentZoom + pinchDelta, false);
          }
        }
        this.lastPinchDist = dist;
      } else {
        this.lastPinchDist = null;
      }
    });
    this.input.keyboard?.on("keydown-ESC", () => this.cancelBombAimMode());

    // 5. Clique no Mundo (Seleção de Alvo, Interação com Jogadores e Tiles)
    this.isPointerOverUi = (pointer) => {
      const tgt = pointer?.event?.target;
      if (tgt && tgt.tagName !== "CANVAS") return true;
      if (this._hasOpenHtmlModal?.()) return true;
      return false;
    };

    this.input.on("pointerdown", (pointer) => {
      if (this._entityClickHandledAt && (performance.now() - this._entityClickHandledAt) < 80) return;
      if (this.isPointerOverUi(pointer)) return;
      // Proteção mobile: se o toque ocorreu na área do joystick virtual (canto inferior esquerdo), ignora
      const isTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
      const isMobile = document.body.classList.contains("is-mobile-ui") || window.innerWidth <= 920 || window.innerHeight <= 500 || isTouch;
      const cvsH = this.scale.height || window.innerHeight;
      if (isMobile && pointer.x < 180 && pointer.y > cvsH - 180) {
        return;
      }
      const worldPoint = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
      this.handleWorldClick(worldPoint.x, worldPoint.y, pointer.x, pointer.y);
    });

    // 6. Prompt 2: Sistema Leve de Partículas Ambientais (Poeira e Folhas Secas com Vento)
    this.setupAmbientAtmosphere();
    this._sceneCreated = true;

    // Se join_success chegou antes de GameScene.create() terminar, aplica agora com tela de transição até o mapa renderizar!
    if (window.__pendingJoinData) {
      const pending = window.__pendingJoinData;
      window.__pendingJoinData = null;
      this.setSocket(pending.socket, pending.player, pending.map, pending.chests || []);
      this.scene.bringToTop("GameScene");
    }
  }

  async setSocket(socket, localPlayerData, mapData = null, initialChests = []) {
    if (!this._sceneCreated) {
      window.__pendingJoinData = { socket, player: localPlayerData, map: mapData, chests: initialChests || [] };
      return;
    }
    this.socket = socket;
    this.localPlayer = localPlayerData;
    this.currentMapEpoch = Number(localPlayerData?.mapEpoch || 1);
    this.isMapTransitioning = true;

    // 1. Fase 2: Conectando ao mapa e sincronizando entidades + Fase 3: Carregando cenário, NPCs e criaturas
    if (window.WitcherLoading) {
      window.WitcherLoading.show({
        title: `Carregando ${mapData?.name || "Continente"}...`,
        subtitle: "Conectando ao mapa e sincronizando entidades...",
        failsafeMs: 5000
      });
    }
    try {
      window.WitcherLoading?.progress?.(20);
      let initialManifest = (this._lastMapSyncManifest && mapData && this._lastMapSyncManifest.mapId === mapData.id)
        ? this._lastMapSyncManifest
        : null;
      if (!initialManifest && mapData?.id) {
        initialManifest = await new Promise((resolve) => {
          let settled = false;
          const finish = (m) => {
            if (settled) return;
            settled = true;
            clearTimeout(tmo);
            socket?.off?.("map_sync_manifest", onMan);
            resolve(m || null);
          };
          const onMan = (m) => {
            if (m && m.mapId === mapData.id) {
              this._lastMapSyncManifest = m;
              finish(m);
            }
          };
          const tmo = setTimeout(() => {
            console.warn("[GameScene] Timeout de segurança (5000ms) aguardando manifesto inicial do mapa.");
            finish(null);
          }, 5000);
          socket?.on?.("map_sync_manifest", onMan);
          socket?.emit?.("request_map_sync_manifest");
        });
      }

      window.WitcherLoading?.setSubtitle?.("Carregando cenário, NPCs e criaturas...");
      window.WitcherLoading?.progress?.(35);
      if (mapData) {
        await this.loadAndRenderMap(mapData, { keepLoadingOpen: true });
      } else {
        this.buildFallbackMap();
      }
      const batchKeys = new Set([localPlayerData?.sprite || "geralt"]);
      for (const rk of (mapData?.requiredSprites || [])) if (rk) batchKeys.add(rk);
      for (const n of (initialManifest?.npcs || [])) if (n?.sprite) batchKeys.add(n.sprite);
      for (const grp of [initialManifest?.enemies?.normals, initialManifest?.enemies?.miniBosses, initialManifest?.enemies?.bosses]) {
        for (const m of (grp || [])) if (m?.sprite) batchKeys.add(m.sprite);
      }
      await this._loadSpritesBatch(Array.from(batchKeys), "Carregando cenário, NPCs e criaturas...");
      window.WitcherLoading?.progress?.(85);
    } catch (err) {
      console.error("[GameScene] Falha ao carregar mapa inicial, usando fallback:", err);
      this.buildFallbackMap();
    }
    const vw = Math.max(320, window.innerWidth || document.documentElement.clientWidth || 844);
    const vh = Math.max(240, window.innerHeight || document.documentElement.clientHeight || 390);
    this.scale?.resize?.(vw, vh);
    if (this.cameras?.main) {
      this.cameras.main.setViewport(0, 0, vw, vh);
      if (this.localPlayerSprite) {
        this.cameras.main.startFollow(this.localPlayerSprite, false, 0.14, 0.14);
        this.cameras.main.centerOn(this.localPlayerSprite.x, this.localPlayerSprite.y);
      }
    }
    if (Array.isArray(initialChests) && initialChests.length > 0) {
      this.syncMapChests?.(initialChests);
    }
    document.getElementById("hud-overlay")?.classList.remove("hidden");

    // 2. Limpa sprite anterior se estiver trocando de herói
    if (this.localPlayerSprite) {
      this.localPlayerSprite.destroy();
      this.localPlayerSprite = null;
    }
    if (this.localPlayerNameText) {
      this.localPlayerNameText.destroy();
      this.localPlayerNameText = null;
    }
    if (this.localPlayerShadow) {
      this.localPlayerShadow.destroy();
      this.localPlayerShadow = null;
    }

    // Sprite do Jogador Local (Autêntico Witcher HD com sombra e profundidade dinâmicas)
    const initialSprite = localPlayerData.sprite || "geralt";
    const initLocalDepth = 100 + Math.floor(localPlayerData.y);

    // Garante filtro com mipmap para texturas em alta definição (ex.: Geralt 256x256)
    if (this.textures.exists(initialSprite)) {
      if (window.enableHeroMipmap) {
        window.enableHeroMipmap(initialSprite);
      } else {
        this.textures.get(initialSprite)?.setFilter(Phaser.Textures.FilterMode.LINEAR);
      }
    }

    // Sombra oval escura semitransparente (alpha 0.35) exatamente nos pés do personagem
    this.localPlayerShadow = this.add.ellipse(localPlayerData.x, localPlayerData.y, 28, 10, 0x000000, 0.35);
    this.localPlayerShadow.setDepth(initLocalDepth - 1);

    this.localPlayerSprite = this.add.sprite(localPlayerData.x, localPlayerData.y, initialSprite, 0);
    this.localPlayerSprite.body?.setImmovable?.(true);
    this.localPlayerSprite.body?.setPushable?.(false);
    this.applyHeroAppearance(this.localPlayerSprite, initialSprite, localPlayerData.facing || "down");
    this.localPlayerSprite.setDepth(initLocalDepth);
    if (this.cameras?.main) {
      this.cameras.main.startFollow(this.localPlayerSprite, false, 0.12, 0.12);
      this.cameras.main.centerOn(this.localPlayerSprite.x, this.localPlayerSprite.y);
    }

    this.localPlayerNameText = this.add.text(localPlayerData.x, localPlayerData.y - this.localPlayerSprite.displayHeight - 6, localPlayerData.username || localPlayerData.name, {
      fontFamily: '"Cinzel", "MedievalSharp", Georgia, serif',
      fontSize: "11px",
      fontStyle: "bold",
      color: "#f6e05e",
      stroke: "#000000",
      strokeThickness: 3,
      resolution: 3
    }).setOrigin(0.5).setDepth(initLocalDepth + 1);

    if (this._lastMapSyncManifest && mapData && this._lastMapSyncManifest.mapId === mapData.id) {
      const m = this._lastMapSyncManifest;
      const allEnemies = [
        ...(m?.enemies?.normals || []),
        ...(m?.enemies?.miniBosses || []),
        ...(m?.enemies?.bosses || [])
      ];
      this.handleWorldUpdate({
        mapId: mapData.id,
        mapEpoch: m.mapEpoch ?? this.currentMapEpoch,
        monsters: allEnemies,
        players: m.otherPlayers || []
      });
    }

    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    this.isMapTransitioning = false;
    this.socket?.emit("map_client_ready_ack", {
      mapId: mapData?.id || this.currentMapId,
      mapEpoch: this.currentMapEpoch
    });
    if (window.WitcherLoading) {
      window.WitcherLoading.progress(100);
      window.WitcherLoading.hide();
    }

    // 2.1 Câmera Dinâmica Cinematográfica com Interpolação Suave
    this.cameras.main.startFollow(this.localPlayerSprite, false, 0.075, 0.075);
    this.cameras.main.setFollowOffset(0, -35);
    this.cameras.main.setDeadzone(30, 24);
    this.camLookAhead = { x: 0, y: 0 };

    // 2.2 Sistema de Zoom Dinâmico com Controle por Botão, Roda do Mouse e Pinch Touch
    const isTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
    const isMobile = window.innerWidth <= 920 || window.innerHeight <= 500 || isTouch;
    const defaultInitialZoom = isMobile ? 1.25 : 1.35;
    this.currentZoom = defaultInitialZoom;
    this.cameras.main.setZoom(defaultInitialZoom);
    this.setGameZoom(defaultInitialZoom, false);

    // 3. Remove TODOS os ouvintes anteriores para evitar duplicação
    [
      "world_update", "map_chests", "chest_spawned", "chest_opened",
      "escort_sheep_update", "escort_sheep_removed",
      "skill_executed", "combat_event", "event_actions", "correct_position",
      "player_died", "player_respawned", "player_respawned_world", "player_protection_ended",
      "player_unstuck_success", "monster_scale_updated", "npc_scale_updated", "npc_moved",
      "world_data_updated", "map_collisions_updated", "player_left",
      "fast_travel_success", "map_changed", "map_state",
      "map_collision_updated", "map_live_updated", "map_hot_reload", "player_hero_switched", "player_stance_changed"
    ].forEach((evName) => this.socket.off(evName));

    // Fase 5 (5.2 & 5.6): Cache delta de entidades + pool/limites globais de VFX e AoE
    this._worldPlayersCache = new Map();
    this._worldMonstersCache = new Map();
    this._activeVfxCount = 0;
    this._maxActiveVfx = 24;
    this._activeAoECount = 0;
    this._maxActiveAoE = 4;
    this._maxStatusIcons = 4;
    if (typeof window.showAllDamageNumbers === "undefined") {
      window.showAllDamageNumbers = false;
    }
    if (Array.isArray(this._boundSocketHandlers)) {
      for (const [ev, fn] of this._boundSocketHandlers) {
        this.socket?.off?.(ev, fn);
      }
    }
    this._boundSocketHandlers = [];
    const onSock = (ev, fn) => {
      this._boundSocketHandlers.push([ev, fn]);
      this.socket.on(ev, fn);
    };

    onSock("world_update", (data) => this.handleWorldUpdate(data));
    onSock("map_ready_payload", (payload) => {
      if (!payload || !payload.mapId) return;
      if (Number.isFinite(Number(payload.mapEpoch)) && this.currentMapEpoch > 0 && Number(payload.mapEpoch) < this.currentMapEpoch) {
        return;
      }
      this._lastMapReadyPayload = payload;
      if (this._pendingMapReadyResolve && payload.mapId === this._pendingTransitionMapId) {
        const resFn = this._pendingMapReadyResolve;
        this._pendingMapReadyResolve = null;
        resFn(payload);
      }
    });
    onSock("map_sync_manifest", (manifest) => {
      if (!manifest || !manifest.mapId) return;
      if (Number.isFinite(Number(manifest.mapEpoch)) && this.currentMapEpoch > 0 && Number(manifest.mapEpoch) < this.currentMapEpoch) {
        return;
      }
      this._lastMapSyncManifest = manifest;
      if (this._pendingManifestResolve && manifest.mapId === this._pendingTransitionMapId) {
        const resFn = this._pendingManifestResolve;
        this._pendingManifestResolve = null;
        resFn(manifest);
      }
    });
    this.chestSprites = this.chestSprites || new Map();
    onSock("map_chests", (data) => this.syncMapChests(data?.chests || []));
    onSock("chest_spawned", (chest) => {
      if (chest && (!chest.mapId || chest.mapId === this.currentMapId)) {
        this.renderTreasureChest(chest);
      }
    });
    onSock("chest_opened", (data) => {
      if (data?.chestId) this.removeTreasureChest(data.chestId);
    });
    this.escortSheepSprites = this.escortSheepSprites || new Map();
    onSock("escort_sheep_update", (sheep) => this.renderOrUpdateEscortSheep(sheep));
    onSock("escort_sheep_removed", (data) => this.removeEscortSheep(data?.ownerId, Boolean(data?.success)));
    this.socket.emit("request_map_chests");
    this.socket.emit("request_world_sync");
    onSock("skill_executed", (data) => this.handleSkillExecuted(data));
    onSock("vfx_runtime_updated", (upd) => {
      if (!upd) return;
      if (upd.cleanKey && upd.manifestEntry) {
        window.ANIMATIONS_MANIFEST = window.ANIMATIONS_MANIFEST || {};
        window.ANIMATIONS_MANIFEST[upd.cleanKey] = upd.manifestEntry;
        if (upd.animId && this.anims?.exists?.(upd.animId)) {
          this.anims.remove(upd.animId);
        }
      }
      if ((upd.type === "skill" && upd.skillId) || upd.type === "all") {
        const lists = [window.uiManager?.currentHeroSkills, window.uiManager?.currentSkills];
        const idSet = Array.isArray(upd.updatedSkillIds) ? new Set(upd.updatedSkillIds) : null;
        for (const arr of lists) {
          if (!Array.isArray(arr)) continue;
          for (const sk of arr) {
            if (!sk) continue;
            const matchSingle = upd.skillId && (sk.id === upd.skillId || sk.code === upd.skillId);
            const matchAll = upd.type === "all" && ((idSet && (idSet.has(sk.id) || idSet.has(sk.code))) || (upd.sourceAnimId && sk.animation_id === upd.sourceAnimId));
            if (matchSingle || matchAll) {
              if (upd.animation_id) sk.animation_id = upd.animation_id;
              if (upd.range !== undefined && matchSingle) sk.range = upd.range;
              if (matchSingle && upd.vfx_override !== undefined) sk.vfx_override = upd.vfx_override || null;
            }
          }
        }
      }
    });
    onSock("skill_cast_failed", (d) => {
      if (this._predictedSkillVfx && d?.slot !== undefined) {
        this._predictedSkillVfx.delete(`slot_${Number(d.slot)}`);
      }
    });
    onSock("combat_event", (evt) => this.handleCombatEvent(evt));
    onSock("player_fishing_start", (data) => {
      if (!data) return;
      const isMe = !data.playerId || data.playerId === this.localPlayer?.id;
      const spr = isMe ? this.localPlayerSprite : this.otherPlayers?.get(data.playerId);
      if (spr) this.startFishingAnimation(data.playerId || "local", spr, data, data.durationMs || 20000);
    });
    onSock("player_fishing_end", (data) => {
      if (!data) return;
      this.stopFishingAnimation(data.playerId || "local", data.resultText || data.message || null, data.success !== false);
    });
    onSock("player_mining_start", (data) => {
      if (!data) return;
      const isMe = !data.playerId || data.playerId === this.localPlayer?.id;
      const spr = isMe ? this.localPlayerSprite : this.otherPlayers?.get(data.playerId);
      const rockEntry = (this._miningNodeEntries || []).find((n) => n.id === data.nodeId || (Math.hypot(n.x - Number(data.x || 0), n.y - Number(data.y || 0)) < 24));
      if (spr) this.startMiningAnimation(data.playerId || "local", spr, { ...data, rockContainer: rockEntry?.container || null }, data.durationMs || 10000);
    });
    onSock("player_mining_end", (data) => {
      if (!data) return;
      this.stopMiningAnimation(data.playerId || "local", data.resultText || data.message || null, data.success !== false);
    });
    onSock("player_stance_changed", (stData) => {
      if (!stData || stData.playerId === this.localPlayer?.id) return;
      const other = this.otherPlayers.get(stData.playerId);
      if (other) {
        this.vfx?.playStanceAuraPulse(other.x, other.y, stData.tint || 0xffd700);
        other.setTint(stData.tint || 0xffd700);
        this.time.delayedCall(200, () => {
          if (other.active) other.clearTint();
        });
        if (stData.stanceName) {
          this.showFloatingText(other.x, other.y - 44, `${stData.icon || "⚔️"} ${stData.stanceName}`, stData.color || "#ecc94b", false);
        }
      }
    });
    onSock("event_actions", (data) => this.handleEventActions(data));
    onSock("npc_support_heal_started", (data) => {
      const dur = Math.max(1000, Number(data?.durationMs || 10000));
      this.startSupportHealChannelUi(dur);
    });
    onSock("npc_support_heal_cancelled", (data) => {
      this.stopSupportHealChannelUi();
      const msg = data?.text || "Cura cancelada! Você precisa permanecer parado por 10 segundos.";
      window.uiManager?.showNotification?.(msg, "warning");
      if (this.localPlayerSprite) {
        this.showFloatingText(this.localPlayerSprite.x, this.localPlayerSprite.y - 48, "Cura cancelada!", "#fc8181", false);
      }
    });
    onSock("npc_support_heal_result", (res) => {
      this.stopSupportHealChannelUi();
      if (res?.ok && res?.completed) {
        window.WitcherAudio?.playSfx?.("heal", 120);
        window.uiManager?.showNotification?.("Cura concluída! Vitalidade restaurada.", "success");
        if (this.localPlayerSprite) {
          this.showFloatingText(this.localPlayerSprite.x, this.localPlayerSprite.y - 48, "Vitalidade Restaurada!", "#68d391", true);
        }
      } else if (res?.text && !res?.ok) {
        window.uiManager?.showNotification?.(res.text, "warning");
      }
    });
    onSock("slime_root_started", (data) => {
      const dur = Math.max(1000, Number(data?.durationMs || 5000));
      const endsAt = Number(data?.endsAt || (Date.now() + dur));
      this.slimeRootUntil = endsAt;
      window.__slimeRootUntil = endsAt;
      this.clickMoveTarget = null;
      this.autoAttackTargetId = null;
      this.startSlimeRootUi(dur);
    });
    onSock("slime_root_ended", () => {
      this.slimeRootUntil = 0;
      window.__slimeRootUntil = 0;
      this.stopSlimeRootUi();
    });
    onSock("mirror_teleport_flash", (data) => {
      if (data && Number.isFinite(Number(data.x)) && Number.isFinite(Number(data.y))) {
        this.playMirrorFlash(Number(data.x), Number(data.y));
      }
    });
    onSock("correct_position", (pos) => {
      if (this.isDead) return;
      if (this.localPlayerSprite && pos && Number.isFinite(Number(pos.x)) && Number.isFinite(Number(pos.y))) {
        const px = Number(pos.x);
        const py = Number(pos.y);
        const reason = String(pos.reason || "server");
        const isExplicitTp = reason === "teleport" || reason === "respawn" || reason === "map_change" || Boolean(pos.force);
        const seq = Number(pos.seq);
        const drift = Math.hypot(px - this.localPlayerSprite.x, py - this.localPlayerSprite.y);
        const isMovingOrRecent = Boolean(this.isLocalMoving)
          || (Date.now() - (this._lastLocalMoveAt || 0) < 550)
          || (Date.now() - (this._lastSkillCastAt || 0) < 550);

        const pushDebug = (applied) => {
          if (!Array.isArray(window.__moveDebugEvents)) window.__moveDebugEvents = [];
          window.__moveDebugEvents.push({
            ts: Date.now(),
            source: "correct_position",
            reason,
            distPx: Math.round(drift * 100) / 100,
            clientPos: { x: Math.round(this.localPlayerSprite.x), y: Math.round(this.localPlayerSprite.y) },
            serverPos: { x: Math.round(px), y: Math.round(py) },
            seq: Number.isFinite(seq) ? seq : null,
            applied
          });
          if (window.__moveDebugEvents.length > 100) window.__moveDebugEvents.shift();
        };

        const recordPullDiag = (source, fromX, fromY, toX, toY) => {
          const dist = Math.round(Math.hypot(toX - fromX, toY - fromY));
          if (isExplicitTp || dist <= 40) return;
          const entry = {
            ts: Date.now(),
            source,
            fromX: Math.round(fromX),
            fromY: Math.round(fromY),
            toX: Math.round(toX),
            toY: Math.round(toY),
            dist,
            moveSeq: this._moveSeq || 0,
            serverSeq: Number.isFinite(seq) ? seq : null,
            reason
          };
          if (!Array.isArray(window.__PULL_DIAG)) window.__PULL_DIAG = [];
          window.__PULL_DIAG.push(entry);
          if (window.__PULL_DIAG.length > 50) window.__PULL_DIAG.shift();
          console.warn("[PULL-DETECTED]", entry);
        };

        if (!isExplicitTp && Number.isFinite(seq) && seq < (this._moveSeq || 0)) {
          pushDebug(false);
          return;
        }
        if (!isExplicitTp && !Number.isFinite(seq) && isMovingOrRecent) {
          pushDebug(false);
          return;
        }
        if (!isExplicitTp && reason === "speed" && (isMovingOrRecent || drift < 160)) {
          pushDebug(false);
          return;
        }
        if (!isExplicitTp && drift <= 32) {
          pushDebug(false);
          return;
        }
        if (isExplicitTp || drift > 260) {
          recordPullDiag("correct_position", this.localPlayerSprite.x, this.localPlayerSprite.y, px, py);
          this.clickMoveTarget = null;
          this.autoWalkTarget = null;
          this.movePath = null;
          this.isLocalMoving = false;
          this.localPlayerSprite.body?.setVelocity?.(0, 0);
          this.localPlayerSprite.x = px;
          this.localPlayerSprite.y = py;
          pushDebug(true);
        } else if (!isMovingOrRecent) {
          const nextLx = Phaser.Math.Linear(this.localPlayerSprite.x, px, 0.28);
          const nextLy = Phaser.Math.Linear(this.localPlayerSprite.y, py, 0.28);
          recordPullDiag("correct_position_lerp", this.localPlayerSprite.x, this.localPlayerSprite.y, nextLx, nextLy);
          this.localPlayerSprite.x = nextLx;
          this.localPlayerSprite.y = nextLy;
          pushDebug(true);
        } else {
          pushDebug(false);
        }
        if (this.localPlayerShadow) this.localPlayerShadow.setPosition(this.localPlayerSprite.x, this.localPlayerSprite.y);
        if (this.localPlayerNameText) {
          this.localPlayerNameText.x = this.localPlayerSprite.x;
          this.localPlayerNameText.y = this.localPlayerSprite.y - this.localPlayerSprite.displayHeight - 6;
        }
        this.updateSafeZoneHud(this.localPlayerSprite.x, this.localPlayerSprite.y);
      }
    });
    onSock("player_died", (data) => {
      this.mobileMove = { normX: 0, normY: 0 };
      this.autoWalkTarget = null;
      this.followTargetId = null;
      this.autoAttackTargetId = null;
      this.isLocalMoving = false;
      this.isAttacking = false;
      this.isDead = true;
      window.WitcherAudio?.playSfx("death", 250);
      if (this.localPlayerSprite) {
        const origKey = this.localPlayer?.sprite || "geralt";
        if (this.textures?.exists(origKey) && this.localPlayerSprite.texture?.key !== origKey) {
          this.localPlayerSprite.setTexture(origKey);
        }
        this.localPlayerSprite.body?.setVelocity?.(0, 0);
        this.localPlayerSprite.body?.setEnable?.(false);
        this.resetSpriteTransform(this.localPlayerSprite);
        this.localPlayerSprite.anims.stop();
        this.localPlayerSprite.setVisible(false);
      }
      if (this.localPlayerShadow) this.localPlayerShadow.setVisible(false);
      if (this.localNameTag) this.localNameTag.setVisible(false);
      if (this.localPlayerNameText) this.localPlayerNameText.setVisible(false);
      this._localEffects = [];
      this.updateEntityStatusBadges("local", null, []);
      this.updateEntityStatusAura("local", this.localPlayerSprite, []);
      window.dispatchEvent(new CustomEvent("local_player_died", { detail: data }));
    });
    onSock("player_left", (payload) => {
      const pid = typeof payload === "string" ? payload : payload?.id;
      if (!pid) return;
      this._worldPlayersCache?.delete(pid);
      const sp = this.otherPlayers?.get(pid);
      if (sp) {
        this.updateEntityStatusBadges(pid, null, []);
        this.updateEntityStatusAura(pid, sp, []);
        this._destroyOtherPlayerSprite(sp);
        this.otherPlayers.delete(pid);
      }
    });

    onSock("player_unstuck_success", (data) => {
      if (!data) return;
      this.autoWalkTarget = null;
      this.clickMoveTarget = null;
      this.followTargetId = null;
      this.isLocalMoving = false;
      if (this.localPlayerSprite && Number.isFinite(data.x) && Number.isFinite(data.y)) {
        this.localPlayerSprite.setPosition(data.x, data.y);
        if (this.localPlayerShadow) this.localPlayerShadow.setPosition(data.x, data.y);
        if (this.localPlayerNameText) {
          this.localPlayerNameText.setPosition(data.x, data.y - this.localPlayerSprite.displayHeight - 6);
        }
        this.cameras.main?.centerOn(data.x, data.y);
        this.updateSafeZoneHud?.(data.x, data.y);
      }
    });

    onSock("player_respawned", (data) => {
      this.isDead = false;
      this.mobileMove = { normX: 0, normY: 0 };
      this.autoWalkTarget = null;
      this.clickMoveTarget = null;
      this.followTargetId = null;
      this.autoAttackTargetId = null;
      this.isLocalMoving = false;
      const rx = Number(data.x ?? this.localPlayerSprite?.x ?? 464);
      const ry = Number(data.y ?? this.localPlayerSprite?.y ?? 144);
      if (this.localPlayer) {
        this.localPlayer.x = rx;
        this.localPlayer.y = ry;
        this.localPlayer.isDead = false;
      }
      const cachedSelf = this._worldPlayersCache?.get(this.localPlayer?.id || data.id);
      if (cachedSelf) {
        cachedSelf.isDead = false;
        cachedSelf.x = rx;
        cachedSelf.y = ry;
      }
      if (this.localPlayerSprite) {
        const origKey = this.localPlayer?.sprite || "geralt";
        this.resetSpriteTransform(this.localPlayerSprite);
        this.localPlayerSprite.body?.setEnable?.(true);
        this.localPlayerSprite.body?.setImmovable?.(true);
        this.localPlayerSprite.body?.setPushable?.(false);
        this.localPlayerSprite.body?.setVelocity?.(0, 0);
        this.isAttacking = false;
        this.applyHeroAppearance(this.localPlayerSprite, origKey, "down");
        this.localPlayerSprite.clearTint();
        this.localPlayerSprite.setAlpha(1);
        this.localPlayerSprite.setVisible(true);
        this.localPlayerSprite.anims.stop();
        this.localPlayerSprite.setPosition(rx, ry);
        this.localPlayerSprite.setDepth(100 + Math.floor(ry));
        if (this.localPlayerShadow) {
          this.localPlayerShadow.setPosition(rx, ry);
          this.localPlayerShadow.setDepth(99 + Math.floor(ry));
          this.localPlayerShadow.setVisible(true);
        }
        if (this.localNameTag) {
          this.localNameTag.setPosition(rx, ry - (this.localPlayerSprite.displayHeight || 48) - 6);
          this.localNameTag.setDepth(101 + Math.floor(ry));
          this.localNameTag.setVisible(true);
        }
        if (this.localPlayerNameText) {
          this.localPlayerNameText.setPosition(rx, ry - (this.localPlayerSprite.displayHeight || 48) - 6);
          this.localPlayerNameText.setDepth(101 + Math.floor(ry));
          this.localPlayerNameText.setVisible(true);
        }
        this.cameras?.main?.centerOn?.(rx, ry);
        this.showRespawnProtectionEffect(this.localPlayerSprite, data.protectionSeconds || 2);
      }
      window.dispatchEvent(new CustomEvent("local_player_respawned", { detail: data }));
    });
    onSock("player_respawned_world", (data) => {
      const rx = Number(data.x ?? 464);
      const ry = Number(data.y ?? 144);
      const cached = this._worldPlayersCache?.get(data.playerId);
      if (cached) {
        cached.isDead = false;
        cached.x = rx;
        cached.y = ry;
      }
      const other = this.otherPlayers.get(data.playerId);
      if (other) {
        this.resetSpriteTransform(other);
        other.clearTint?.();
        other.setAlpha?.(1);
        other.setVisible?.(true);
        other.anims?.stop?.();
        const sprKey = other.texture?.key || other.heroKey || "geralt";
        other.setFrame?.(this.getNeutralFrame(sprKey, "down"));
        other.x = rx;
        other.y = ry;
        other._targetX = rx;
        other._targetY = ry;
        other.setDepth?.(100 + Math.floor(ry));
        if (other.shadow) {
          other.shadow.setPosition(rx, ry);
          other.shadow.setDepth(99 + Math.floor(ry));
          other.shadow.setVisible(true);
        }
        if (other.nameTag) {
          other.nameTag.setPosition(rx, ry - (other.displayHeight || 48) - 6);
          other.nameTag.setDepth(101 + Math.floor(ry));
          other.nameTag.setVisible(true);
        }
        this.showRespawnProtectionEffect(other, 2);
      }
    });
    onSock("player_protection_ended", (data) => {
      if (this.localPlayerSprite && data.playerId === this.localPlayerId) {
        this.removeRespawnProtectionEffect(this.localPlayerSprite);
      }
    });

    onSock("map_collisions_updated", (data) => {
      if (!data || !Array.isArray(data.collision)) return;
      if (data.mapId && this.currentMapId && data.mapId !== this.currentMapId) return;
      this.collisionGrid = data.collision;
      if (Number(data.width) > 0) this.collisionGridWidth = Number(data.width);
      if (Number(data.height) > 0) this.collisionGridHeight = Number(data.height);
      if (this.currentMapData?.layers) {
        this.currentMapData.layers.collision = data.collision;
      }
      console.log(`[MMO] Colisões do mapa '${data.mapId || this.currentMapId}' atualizadas ao vivo (${data.collision.length} tiles).`);
    });

    onSock("monster_scale_updated", (data) => {
      console.log(`[MMO] Escala do monstro '${data.code || data.sprite}' atualizada em tempo real para ${data.scale}x.`);
      for (const [instId, mSprite] of this.monsters.entries()) {
        const sprKey = mSprite.texture?.key;
        if (sprKey === data.sprite || sprKey === data.code || mSprite.monsterCode === data.code || mSprite.monsterCode === data.monsterId) {
          this.applyMonsterScale(mSprite, { ...data, isBoss: mSprite._isBoss, sprite: sprKey, code: mSprite.monsterCode });
          const shadowW = Math.round(Math.max(24, mSprite.displayWidth * 0.45));
          const shadowH = Math.round(Math.max(8, shadowW * 0.32));
          if (mSprite.shadow) mSprite.shadow.setSize(shadowW, shadowH);
          if (mSprite.nameTag) mSprite.nameTag.setY(mSprite.y - mSprite.displayHeight - (mSprite._isBoss ? 24 : 14));
        }
      }
    });

    onSock("npc_scale_updated", (data) => {
      console.log(`[MMO] Escala do NPC '${data.name || data.sprite}' atualizada em tempo real para ${data.scale}x.`);
      if (this.npcSprites) {
        for (const [id, npc] of this.npcSprites.entries()) {
          if (id === data.npcId || npc.data?.id === data.npcId || npc.sprite?.texture?.key === data.sprite) {
            if (npc.sprite) {
              npc.sprite.setScale(data.scale);
              const shadowW = Math.round(Math.max(18, npc.sprite.displayWidth * 0.45));
              const shadowH = Math.round(Math.max(6, shadowW * 0.32));
              if (npc.shadow) npc.shadow.setSize(shadowW, shadowH);
              if (npc.nameTag) npc.nameTag.setY(npc.sprite.y - npc.sprite.displayHeight - 16);
              if (npc.titleTag) npc.titleTag.setY(npc.sprite.y - npc.sprite.displayHeight - 4);
              if (npc.icon) npc.icon.setY(npc.sprite.y - npc.sprite.displayHeight - 26);
            }
          }
        }
      }
    });

    // Sincronização de Movimento de NPCs no Servidor (wander, patrol, look_at_player)
    onSock("npc_moved", (data) => {
      if (!this.npcSprites) return;
      const npc = this.npcSprites.get(data.npcId);
      if (!npc || !npc.sprite) return;

      const spr = npc.sprite;
      const targetX = data.x;
      const targetY = data.y;

      if (data.isMoving) {
        this.tweens.add({
          targets: [spr],
          x: targetX,
          y: targetY,
          duration: 120,
          ease: "Linear",
          onUpdate: () => {
            const d = 100 + Math.floor(spr.y);
            spr.setDepth(d);
            if (npc.shadow) { npc.shadow.setPosition(spr.x, spr.y); npc.shadow.setDepth(d - 1); }
            if (npc.nameTag) { npc.nameTag.setPosition(spr.x, spr.y - spr.displayHeight - 16); npc.nameTag.setDepth(d + 1); }
            if (npc.titleTag) { npc.titleTag.setPosition(spr.x, spr.y - spr.displayHeight - 4); npc.titleTag.setDepth(d + 1); }
            if (npc.icon) { npc.icon.setPosition(spr.x, spr.y - spr.displayHeight - 26); npc.icon.setDepth(d + 2); }
          }
        });

        const sprKey = spr.texture?.key;
        const walkKey = `${sprKey}_walk_${data.facing || "down"}`;
        if (this.anims.exists(walkKey)) {
          spr.play(walkKey, true);
        }
      } else {
        const d = 100 + Math.floor(targetY);
        spr.setPosition(targetX, targetY).setDepth(d);
        if (npc.shadow) npc.shadow.setPosition(targetX, targetY).setDepth(d - 1);
        if (npc.nameTag) npc.nameTag.setPosition(targetX, targetY - spr.displayHeight - 16).setDepth(d + 1);
        if (npc.titleTag) npc.titleTag.setPosition(targetX, targetY - spr.displayHeight - 4).setDepth(d + 1);
        if (npc.icon) npc.icon.setPosition(targetX, targetY - spr.displayHeight - 26).setDepth(d + 2);

        const sprKey = spr.texture?.key;
        const idleKey = `${sprKey}_idle_${data.facing || "down"}`;
        if (this.anims.exists(idleKey)) {
          spr.play(idleKey, true);
        }
      }
    });

    // Indicadores de missão em NPCs são encaminhados pelo UIManager (dono único dos listeners quest_*)
    // Sincronização Hot-Reload do Mundo (Sem Refresh / F5)
    onSock("world_data_updated", async (data) => {
      console.log(`[MMO] Sincronização Hot-Reload recebida: type=${data.type}, mapId=${data.mapId}`);
      if (!data.mapId || data.mapId === this.currentMapId || (this.currentMapId && this.currentMapId.includes(data.mapId))) {
        try {
          if (data.type === "map_image" && data.bgImage) {
            const newKey = `map_bg_${this.currentMapId}_v${data.imageVersion || data.version || Date.now()}`;
            if (Array.isArray(this.mapTileLayers)) {
              for (let i = this.mapTileLayers.length - 1; i >= 0; i--) {
                const layer = this.mapTileLayers[i];
                if (layer && layer.depth === 0) {
                  if (layer.destroy) layer.destroy();
                  this.mapTileLayers.splice(i, 1);
                }
              }
            }
            if (this._loadedMapTextureKeys) {
              for (const oldK of this._loadedMapTextureKeys) {
                if (this.textures.exists(oldK)) this.textures.remove(oldK);
              }
              this._loadedMapTextureKeys.clear();
            }
            this._renderParallaxLayer(newKey, data.bgImage, 0, this.currentMapScale || 1.0);
            return;
          }
          const res = await fetch(`/api/maps/${this.currentMapId}?t=${Date.now()}`, { cache: "no-store" });
          const json = await res.json();
          if (json.ok && json.data) {
            const mapObj = json.data.published_data ? JSON.parse(json.data.published_data) : (json.data.draft_data ? JSON.parse(json.data.draft_data) : null);
            if (mapObj) {
              mapObj.id = json.data.id;
              mapObj.name = json.data.name || mapObj.name;
              mapObj.mapScale = Number(json.data.map_scale) || 1.0;
              mapObj.map_scale = mapObj.mapScale;
              mapObj.imageVersion = data.version || mapObj.image_version || json.data.version || Date.now();
              mapObj.nativeWidth = json.data.width > 200 ? json.data.width : (json.data.width * 32 || 1376);
              mapObj.nativeHeight = json.data.height > 200 ? json.data.height : (json.data.height * 32 || 768);
              if (this._loadedMapTextureKeys) {
                for (const oldK of this._loadedMapTextureKeys) {
                  if (this.textures.exists(oldK)) this.textures.remove(oldK);
                }
                this._loadedMapTextureKeys.clear();
              }
              await this.buildMapFromData(mapObj);
              if (this.localPlayerSprite) {
                this.updateSafeZoneHud(this.localPlayerSprite.x, this.localPlayerSprite.y);
              }
            }
          }
        } catch (e) {
          console.warn("[MMO] Falha ao atualizar dados visuais do mapa:", e.message);
        }
      }
    });

    onSock("map_collision_updated", (data) => {
      if (data && (data.mapId === this.currentMapId || !this.currentMapId) && data.map) {
        console.log(`[MMO] Sincronização de colisão do mapa '${data.mapId}' recebida do servidor.`);
        const mScale = Number(data.mapScale || this.currentMapScale || 1.0);
        const mapPayload = {
          ...data.map,
          nativeWidth: data.nativeWidth || data.map.nativeWidth,
          nativeHeight: data.nativeHeight || data.map.nativeHeight
        };
        this.buildMapCollisionGrid(mapPayload, mScale);
        this._syncSafeZonesFromMap({ ...mapPayload, safeZones: data.safeZones ?? data.map.safeZones }, mScale);
        if (this.debugCollisionActive) this.renderDebugCollisionOverlay();
        if (this.localPlayerSprite) {
          this.updateSafeZoneHud(this.localPlayerSprite.x, this.localPlayerSprite.y);
        }
      }
    });

    onSock("map_live_updated", (data) => {
      this.handleMapLiveUpdated(data);
    });
    onSock("map_hot_reload", (data) => {
      this.handleMapLiveUpdated(data);
    });

    // 0. Troca Rápida de Herói In-Game (Local e Remoto)
    onSock("player_hero_switched", (data) => {
      const isLocal = this.localPlayer && (
        data.id === this.localPlayer.id ||
        (data.oldId && data.oldId === this.localPlayer.id) ||
        data.socketId === this.socket?.id ||
        (data.userId && data.userId === this.localPlayer.userId)
      );

      if (isLocal) {
        // Limpa qualquer duplicata que tenha sido inserida em otherPlayers
        if (data.oldId && this.otherPlayers.has(data.oldId)) {
          this._destroyOtherPlayerSprite(this.otherPlayers.get(data.oldId));
          this.otherPlayers.delete(data.oldId);
        }
        if (data.oldId) this._worldPlayersCache?.delete(data.oldId);
        if (this.otherPlayers.has(data.id)) {
          this._destroyOtherPlayerSprite(this.otherPlayers.get(data.id));
          this.otherPlayers.delete(data.id);
        }

        this.localPlayer.id = data.id;
        this.localPlayer.heroId = data.heroId;
        this.localPlayer.sprite = data.spriteKey;
        this.localPlayer.username = data.username || this.localPlayer.username || data.name;
        this.localPlayer.name = this.localPlayer.username;
        this.localPlayer.level = data.level;

        if (this.localPlayerSprite) {
          this.applyHeroAppearance(this.localPlayerSprite, data.spriteKey, this.localPlayer.facing || data.facing || "down");
          if (this.localPlayerNameText) {
            this.localPlayerNameText.setText(this.localPlayer.username);
            this.localPlayerNameText.y = this.localPlayerSprite.y - this.localPlayerSprite.displayHeight - 6;
          }
        }
      } else {
        if (this._worldPlayersCache) {
          if (data.oldId) this._worldPlayersCache.delete(data.oldId);
          const prevC = this._worldPlayersCache.get(data.id) || { id: data.id };
          prevC.name = data.name || prevC.name;
          prevC.sprite = data.spriteKey || prevC.sprite;
          prevC.level = data.level || prevC.level;
          if (data.x !== undefined) prevC.x = data.x;
          if (data.y !== undefined) prevC.y = data.y;
          this._worldPlayersCache.set(data.id, prevC);
        }
        if (data.oldId && this.otherPlayers.has(data.oldId)) {
          const oldSp = this.otherPlayers.get(data.oldId);
          this.otherPlayers.delete(data.oldId);
          this.otherPlayers.set(data.id, oldSp);
        }
        const otherSprite = this.otherPlayers.get(data.id);
        if (otherSprite) {
          otherSprite.heroKey = data.spriteKey;
          this.applyHeroAppearance(otherSprite, data.spriteKey, data.facing || "down");
          if (otherSprite.nameTag) {
            otherSprite.nameTag.setText(data.username || data.name || otherSprite.playerName || "");
            otherSprite.nameTag.y = otherSprite.y - otherSprite.displayHeight - 6;
          }
        }
      }
    });

    // Listener de modo de mira de Bombas (Tópico 2B)
    if (this._boundBombAim) window.removeEventListener("start_bomb_aim", this._boundBombAim);
    this._boundBombAim = (e) => {
      const item = e.detail;
      if (!item || !item.id) return;
      this.startBombAimMode(item);
    };
    window.addEventListener("start_bomb_aim", this._boundBombAim);

    if (this._boundOnLocalHeroSwitched) {
      window.removeEventListener("local_player_hero_switched", this._boundOnLocalHeroSwitched);
    }
    this._boundOnLocalHeroSwitched = async (e) => {
      const p = e.detail?.player;
      if (!p || !this.localPlayer) return;

      this.cleanupBeforeHeroSwitch(p);

      try {
        // Carrega o spritesheet do novo herói silenciosamente (sem tela de loading nem apagar entidades do mapa)
        const heroKey = String(p.sprite || "").trim();
        const heroMeta = heroKey ? (window.SPRITES_MANIFEST || {})[heroKey] : null;
        if (heroKey && heroMeta?.url && !this.isSlicedSpriteReady(heroKey)) {
          if (this.load.isLoading()) {
            await new Promise((r) => this.load.once("complete", r));
          }
          if (this.textures.exists(heroKey) && !this._hasValidTexture(heroKey)) {
            this.textures.remove(heroKey);
          }
          const fw = Number(heroMeta.frameWidth || 256);
          const fh = Number(heroMeta.frameHeight || 256);
          this.load.spritesheet(heroKey, `${heroMeta.url}?v=20261206`, { frameWidth: fw, frameHeight: fh });
          await this._awaitPhaserLoad(1);
          if (this.isSlicedSpriteReady(heroKey)) {
            if (window.enableHeroMipmap) window.enableHeroMipmap(heroKey);
            this.ensureHeroAnimations(heroKey);
          }
        }

        this.localPlayer.id = p.id || this.localPlayer.id;
        this.localPlayer.heroId = p.heroId;
        this.localPlayer.sprite = p.sprite;
        this.localPlayer.username = p.username || this.localPlayer.username || p.name;
        this.localPlayer.name = this.localPlayer.username;
        this.localPlayer.level = p.level;

        if (this.localPlayerSprite) {
          // Mantém exatamente a posição atual do jogador no mapa (troca suave e instantânea)
          this.applyHeroAppearance(this.localPlayerSprite, p.sprite, this.localPlayer.facing || p.facing || "down");
          if (this.localPlayerNameText) {
            this.localPlayerNameText.setText(this.localPlayer.username || `${p.heroName || p.name} [Nv.${p.level}]`);
            this.localPlayerNameText.setPosition(this.localPlayerSprite.x, this.localPlayerSprite.y - this.localPlayerSprite.displayHeight - 6);
          }
        }

        this.socket?.emit("quest_sync");
      } catch (err) {
        console.warn("[GameScene] Erro na troca suave de herói:", err);
      }
    };
    window.addEventListener("local_player_hero_switched", this._boundOnLocalHeroSwitched);

    const handleMapTransition = async (data) => {
      await this.transitionToMap(data);
    };

    onSock("fast_travel_success", handleMapTransition);
    onSock("map_changed", handleMapTransition);
    onSock("map_state", handleMapTransition);
  }

  showRespawnProtectionEffect(sprite, durationSec = 5) {
    if (!sprite) return;
    this.removeRespawnProtectionEffect(sprite);
    // Sem ícone de escudo amarelo flutuando quando não há buff/escudo real ativo
  }

  removeRespawnProtectionEffect(sprite) {
    if (sprite && sprite._protectionFx) {
      if (sprite._protectionFx.txt) sprite._protectionFx.txt.destroy();
      if (sprite._protectionFx.aura) sprite._protectionFx.aura.destroy();
      sprite._protectionFx = null;
    }
  }

  resetSpriteTransform(sprite) {
    if (!sprite) return;
    this.tweens?.killTweensOf?.(sprite);
    sprite.setOrigin?.(0.5, 1);
    sprite.setAngle?.(0);
    sprite.setRotation?.(0);
    sprite.setFlipX?.(false);
    sprite.setFlipY?.(false);
    if (typeof sprite.scaleY === "number" && sprite.scaleY < 0) {
      sprite.setScale?.(Math.abs(sprite.scaleX || 1), Math.abs(sprite.scaleY || 1));
    }
    sprite.clearTint?.();
    const eKey = sprite === this.localPlayerSprite ? "local" : sprite.playerId;
    if (eKey) this.updateEntityStatusAura(eKey, sprite, []);
    sprite._inBasicLunge = false;
  }

  _getStatusTintColor(effects = []) {
    const customHex = effects.find((e) => e?.tint && /^#[0-9a-f]{6}$/i.test(String(e.tint)))?.tint;
    if (customHex) return parseInt(customHex.slice(1), 16);
    const keys = new Set(effects.map((e) => String(e?.k || e?.key || "").toLowerCase()));
    if (keys.has("poison")) return 0x48bb78;
    if (keys.has("burn") || keys.has("igni_burn")) return 0xed8936;
    if (keys.has("bleed") || keys.has("antiheal") || keys.has("necro_antiheal")) return 0xe53e3e;
    if (keys.has("slow") || keys.has("freeze") || keys.has("root")) return 0x63b3ed;
    if (keys.has("stun") || keys.has("paralyze") || keys.has("fear") || keys.has("blind") || keys.has("confusion") || keys.has("confusion_slow")) return 0xb794f4;
    if (effects.some((e) => !e.debuff && !e.isDebuff)) return 0xf6e05e;
    return null;
  }

  _ensureStatusIconTexture(key, iconUrl) {
    const texKey = `status_ico_${key}`;
    if (this.textures?.exists(texKey)) return texKey;
    this._loadingStatusIcons = this._loadingStatusIcons || new Set();
    if (!this._loadingStatusIcons.has(texKey) && this.load && iconUrl) {
      this._loadingStatusIcons.add(texKey);
      this.load.svg(texKey, iconUrl, { width: 14, height: 14 });
      this.load.once(`filecomplete-svg-${texKey}`, () => {
        this._loadingStatusIcons?.delete(texKey);
        if (this._statusBadgeContainers) {
          this._statusBadgeContainers.forEach((en) => { en.sig = ""; });
        }
      });
      if (!this.load.isLoading()) this.load.start();
    }
    return null;
  }

  updateEntityStatusBadges(entityKey, nameTag, effects = []) {
    this._statusBadgeContainers = this._statusBadgeContainers || new Map();
    const list = Array.isArray(effects) ? effects.slice(0, this._maxStatusIcons || 6) : [];
    let entry = this._statusBadgeContainers.get(entityKey);
    if (!nameTag || !nameTag.visible || list.length === 0) {
      if (entry) {
        entry.container?.destroy?.(true);
        this._statusBadgeContainers.delete(entityKey);
      }
      return;
    }
    const sig = list.map((e) => `${e.k}:${e.debuff ? 1 : 0}:${this.textures?.exists(`status_ico_${e.k}`) ? 1 : 0}`).join(",");
    if (!entry || entry.sig !== sig) {
      if (entry) entry.container?.destroy?.(true);
      const container = this.add.container(nameTag.x, nameTag.y - 16).setDepth((nameTag.depth || 105) + 2);
      const step = 19;
      const startX = -((list.length - 1) * step) / 2;
      list.forEach((ef, idx) => {
        const x = startX + idx * step;
        const borderCol = ef.debuff ? 0xe53e3e : 0xecc94b;
        const box = this.add.rectangle(x, 0, 16, 16, 0x111318, 0.88).setStrokeStyle(1.5, borderCol, 1);
        const iconUrl = ef.iconUrl || `/assets/icons/status/${ef.k || "shield"}.svg`;
        const texKey = this._ensureStatusIconTexture(ef.k || "shield", iconUrl);
        if (texKey) {
          const img = this.add.image(x, 0, texKey).setDisplaySize(13, 13);
          container.add([box, img]);
        } else {
          const fallbackDot = this.add.circle(x, 0, 4, borderCol, 0.95);
          container.add([box, fallbackDot]);
        }
      });
      entry = { container, sig };
      this._statusBadgeContainers.set(entityKey, entry);
    }
    entry.container.setPosition(nameTag.x, nameTag.y - 16);
    entry.container.setDepth((nameTag.depth || 105) + 2);
    entry.container.setVisible(true);
  }

  updateEntityStatusAura(entityKey, sprite, effects = []) {
    this._statusAuras = this._statusAuras || new Map();
    const list = Array.isArray(effects) ? effects : [];
    const color = this._getStatusTintColor(list);
    let aura = this._statusAuras.get(entityKey);
    if (!sprite || !sprite.visible || list.length === 0 || !color) {
      if (aura) {
        this.tweens?.killTweensOf?.(aura);
        aura.destroy();
        this._statusAuras.delete(entityKey);
      }
      if (sprite && sprite.active && !sprite.auraRing) sprite.clearTint?.();
      return;
    }
    if (!aura || aura._color !== color) {
      if (aura) {
        this.tweens?.killTweensOf?.(aura);
        aura.destroy();
      }
      aura = this.add.ellipse(sprite.x, sprite.y - 4, 38, 16, color, 0.34).setDepth((sprite.depth || 100) - 1);
      aura.setStrokeStyle(1.5, color, 0.85);
      aura._color = color;
      this.tweens.add({ targets: aura, scaleX: 1.18, scaleY: 1.18, alpha: { from: 0.7, to: 0.3 }, duration: 650, yoyo: true, repeat: -1 });
      this._statusAuras.set(entityKey, aura);
    }
    aura.setPosition(sprite.x, sprite.y - 4);
    aura.setDepth((sprite.depth || 100) - 1);
    aura.setVisible(sprite.visible);
    sprite.setTint(color);
  }

  purgePreviousMapEntities() {
    this._mapTransitionToken = (this._mapTransitionToken || 0) + 1;
    this.mobileMove = { normX: 0, normY: 0 };
    this.autoWalkTarget = null;
    this.followTargetId = null;
    this.isLocalMoving = false;
    this._worldPlayersCache?.clear();
    this._worldMonstersCache?.clear();
    this._pendingWorldData = null;
    this.syncMapChests([]);
    this._lastInSafeZone = null;
    document.getElementById("target-hud")?.classList.add("hidden");
    this.clearOtherEntities();

    if (Array.isArray(this.mapTileLayers)) {
      for (const t of this.mapTileLayers) t?.destroy?.();
      this.mapTileLayers = [];
    }
    if (Array.isArray(this.eventMarks)) {
      for (const m of this.eventMarks) m?.destroy?.();
      this.eventMarks = [];
    }
    if (Array.isArray(this.windowGlows)) {
      for (const g of this.windowGlows) g?.destroy?.();
      this.windowGlows = [];
    }
    if (this._activeWeaponOverlays) {
      for (const w of this._activeWeaponOverlays) w?.destroy?.();
      this._activeWeaponOverlays.clear();
    }
    if (this.safeZoneOverlay) {
      this.safeZoneOverlay.destroy?.();
      this.safeZoneOverlay = null;
    }
  }

  async _loadSpritesBatch(spriteKeys = [], label = "Carregando sprites...") {
    const keys = Array.from(new Set((spriteKeys || []).map(k => String(k || "").trim()).filter(Boolean)));
    const toQueue = [];
    for (const key of keys) {
      if (!this.isSlicedSpriteReady(key)) {
        const meta = window.SPRITES_MANIFEST?.[key];
        if (meta && meta.url && this._loadSheetOnce(key, meta)) {
          toQueue.push({ key, meta });
        }
      }
    }
    if (toQueue.length > 0) {
      await this._awaitPhaserLoad(toQueue.length, label);
      for (const { key, meta } of toQueue) {
        this._repairSpriteSheetIfNeeded(key, meta);
        if (this.isSlicedSpriteReady(key)) {
          if (window.enableHeroMipmap) window.enableHeroMipmap(key);
          this.ensureHeroAnimations(key);
        }
      }
    }
    return { queued: toQueue.length, total: keys.length };
  }

  async validateLoadedMapIntegrity(manifest, data) {
    const errors = [];
    const expected = manifest?.expectedCounts || {};
    const allEnemies = [
      ...(manifest?.enemies?.normals || []),
      ...(manifest?.enemies?.miniBosses || []),
      ...(manifest?.enemies?.bosses || [])
    ];

    // 1. Auto-recuperação de sprites pendentes
    const missingSprites = [];
    for (const m of allEnemies) {
      if (!m || m.state === "DEAD") continue;
      const ms = this.monsters?.get(m.instanceId);
      if (!ms || !ms.visible || !ms.active || !ms.texture || ms.texture.key === "__MISSING" || !m.name || Number(m.level) < 1) {
        if (m.sprite) missingSprites.push(m.sprite);
      }
    }
    if (missingSprites.length > 0) {
      await this._loadSpritesBatch(missingSprites, "Recuperando sprites pendentes...");
      this.handleWorldUpdate({
        mapId: data.map.id,
        mapEpoch: manifest?.mapEpoch ?? this.currentMapEpoch,
        monsters: allEnemies,
        players: manifest?.otherPlayers || []
      });
    }

    // 2. Auditoria final pós-recuperação
    const finalMissing = [];
    for (const m of allEnemies) {
      if (!m || m.state === "DEAD") continue;
      const ms = this.monsters?.get(m.instanceId);
      if (!ms || !ms.visible || !ms.active || !ms.texture || ms.texture.key === "__MISSING") {
        finalMissing.push(`${m.name || m.code || m.instanceId} (${m.sprite || "?"})`);
      }
    }
    if (finalMissing.length > 0) {
      errors.push(`Entidades pendentes: ${finalMissing.slice(0, 5).join(", ")}`);
    }
    if (this.currentMapId !== "pomarbranco" && this.npcSprites) {
      for (const [npcKey, entry] of Array.from(this.npcSprites.entries())) {
        const nid = String(entry?.data?.npcId || entry?.data?.id || npcKey || "").toLowerCase();
        const spr = String(entry?.data?.sprite || "").toLowerCase();
        if (nid.includes("trevor") || spr.includes("trevor")) {
          entry?.iconTween?.stop?.();
          entry?.sprite?.destroy?.();
          entry?.shadow?.destroy?.();
          entry?.nameTag?.destroy?.();
          entry?.titleTag?.destroy?.();
          entry?.icon?.destroy?.();
          this.npcSprites.delete(npcKey);
        }
      }
    }
    if (errors.length > 0) {
      window.uiManager?.showErrorBox?.("Aviso de Integridade do Mapa", errors.join(" | "));
    }
    return {
      ok: errors.length === 0,
      errors,
      actualCounts: {
        npcs: this.npcSprites?.size || 0,
        monsters: this.monsters?.size || 0,
        chests: this.chestSprites?.size || 0
      },
      expectedCounts: expected
    };
  }

  async transitionToMap(data) {
    if (!data?.map) return;
    if (this._transitionInFlight) {
      this._queuedTransitionData = data;
      return;
    }
    this._transitionInFlight = true;
    const seq = (this._mapTransitionSeq = (this._mapTransitionSeq || 0) + 1);
    const isStale = () => seq !== this._mapTransitionSeq;
    const tStart = Date.now();
    this.isMapTransitioning = true;
    this._isLoadingMapAssets = true;
    this._pendingTransitionMapId = data.map.id;
    const incomingEpoch = Number(data.mapEpoch ?? data.player?.mapEpoch ?? 0);
    if (incomingEpoch > 0) {
      this.currentMapEpoch = Math.max(Number(this.currentMapEpoch || 0), incomingEpoch);
    }
    const L = window.WitcherLoading;
    const loadingToken = L ? L.show({
      title: `Viajando para: ${data.map.name || data.map.id}`,
      subtitle: "Conectando ao mapa e sincronizando entidades...",
      failsafeMs: 5000
    }) : undefined;

    const report = { mapId: data.map.id, mapEpoch: this.currentMapEpoch, stages: [] };
    const runStage = async (num, pctStart, pctEnd, label, fn) => {
      if (isStale()) return null;
      L?.progress?.(pctStart);
      L?.setSubtitle?.(`Etapa ${num}/10: ${label}`);
      const st0 = performance.now();
      const res = await fn();
      report.stages.push({ stage: num, label, ms: Math.round(performance.now() - st0), ok: res !== false });
      if (!isStale()) L?.progress?.(pctEnd);
      return res;
    };

    try {
      let manifest = null;
      // Etapa 1: Sincronia Cliente <-> Servidor
      await runStage(1, 2, 10, "Sincronizando com o servidor...", async () => {
        this.purgeAllWorldEntities();
        manifest = (this._lastMapSyncManifest && this._lastMapSyncManifest.mapId === data.map.id && Number(this._lastMapSyncManifest.mapEpoch || 0) >= this.currentMapEpoch)
          ? this._lastMapSyncManifest
          : null;
        if (!manifest) {
          manifest = await new Promise((resolve) => {
            this._pendingManifestResolve = resolve;
            this.socket?.emit("request_map_sync_manifest");
            setTimeout(() => {
              if (this._pendingManifestResolve === resolve) {
                this._pendingManifestResolve = null;
                resolve(null);
              }
            }, 4000);
          });
        }
        return Boolean(manifest);
      });
      if (isStale()) return;

      // Etapa 2: Carregando Mapa
      let loadedOk = false;
      await runStage(2, 12, 25, "Carregando cenário do mapa...", async () => {
        for (let attempt = 1; attempt <= 3; attempt++) {
          if (isStale()) return false;
          loadedOk = await this.loadAndRenderMap(data.map, { keepLoadingOpen: true });
          if (loadedOk || isStale()) break;
          if (attempt < 3) await new Promise((r) => setTimeout(r, 300 * attempt));
        }
        return loadedOk;
      });
      if (!loadedOk || isStale()) return;

      // Etapa 3: Carregando Colisões
      await runStage(3, 26, 35, "Carregando malha de colisões...", async () => {
        const mScale = Number(data.map.map_scale || data.map.mapScale || 1.0);
        if (manifest?.collisions) {
          this.buildMapCollisionGrid({ ...data.map, collisions: manifest.collisions }, mScale);
        }
        return true;
      });
      if (isStale()) return;

      // Etapa 4: Carregando Safe Zones
      await runStage(4, 36, 42, "Carregando áreas seguras (Safe Zones)...", async () => {
        const mScale = Number(data.map.map_scale || data.map.mapScale || 1.0);
        if (manifest?.safeZones) {
          this._syncSafeZonesFromMap({ ...data.map, safeZones: manifest.safeZones }, mScale);
        }
        this.renderSafeZonesOverlay();
        return true;
      });
      if (isStale()) return;

      // Etapa 5: Carregando Spawns de Baús
      await runStage(5, 43, 50, "Carregando baús e tesouros...", async () => {
        const chestsList = manifest?.chests || this._lastMapReadyPayload?.chests || [];
        if (Array.isArray(chestsList)) this.syncMapChests(chestsList);
        else this.socket?.emit("request_map_chests");
        return true;
      });
      if (isStale()) return;

      // Etapa 6: Carregando Eventos do Mapa
      await runStage(6, 51, 58, "Carregando eventos, coleta e portais...", async () => {
        if (manifest?.events && typeof this.syncGatherableNodes === "function") {
          this.syncGatherableNodes(manifest.events);
        }
        return true;
      });
      if (isStale()) return;

      // Etapa 7: Carregando NPCs
      await runStage(7, 59, 68, "Carregando NPCs da região...", async () => {
        const npcKeys = (manifest?.npcs || []).map(n => n?.sprite).filter(Boolean);
        await this._loadSpritesBatch(npcKeys, "Carregando NPCs da região...");
        return true;
      });
      if (isStale()) return;

      // Etapa 8: Carregando Inimigos e Mini-Bosses
      await runStage(8, 69, 78, "Carregando monstros e mini-bosses...", async () => {
        const mobKeys = [
          ...(manifest?.enemies?.normals || []),
          ...(manifest?.enemies?.miniBosses || [])
        ].map(m => m?.sprite).filter(Boolean);
        await this._loadSpritesBatch(mobKeys, "Carregando monstros e mini-bosses...");
        return true;
      });
      if (isStale()) return;

      // Etapa 9: Carregando Bosses
      await runStage(9, 79, 88, "Carregando chefes da região...", async () => {
        const bossKeys = (manifest?.enemies?.bosses || []).map(m => m?.sprite).filter(Boolean);
        await this._loadSpritesBatch(bossKeys, "Carregando chefes da região...");
        return true;
      });
      if (isStale()) return;

      // Etapa 10: Preparando e Validando Integridade do Mapa
      await runStage(10, 89, 98, "Preparando e validando integridade do mapa...", async () => {
        this._isLoadingMapAssets = false;
        if (this.localPlayerSprite && data.player) {
          this.localPlayerSprite.x = data.player.x;
          this.localPlayerSprite.y = data.player.y;
          const targetWPx = (data.map.width && data.map.width > 200) ? data.map.width : ((data.map.width || 43) * 32);
          const targetHPx = (data.map.height && data.map.height > 200) ? data.map.height : ((data.map.height || 24) * 32);
          this.updateMapBounds(this.mapWidthPx || targetWPx, this.mapHeightPx || targetHPx);
          const vw = Math.max(320, window.innerWidth || document.documentElement.clientWidth || 844);
          const vh = Math.max(240, window.innerHeight || document.documentElement.clientHeight || 390);
          this.scale?.resize?.(vw, vh);
          this.cameras.main.setViewport(0, 0, vw, vh);
          this.cameras.main.startFollow(this.localPlayerSprite, false, 0.14, 0.14);
          this.cameras.main.setFollowOffset(0, -35);
          this.cameras.main.setDeadzone(30, 24);
          this.cameras.main.centerOn(data.player.x, data.player.y);
          this.updateSafeZoneHud(data.player.x, data.player.y);
        }

        const regionEl = document.getElementById("minimap-region");
        if (regionEl) regionEl.innerText = (data.map.name || "CONTINENTE").toUpperCase();

        const allEnemies = [
          ...(manifest?.enemies?.normals || []),
          ...(manifest?.enemies?.miniBosses || []),
          ...(manifest?.enemies?.bosses || [])
        ];
        if (manifest && manifest.mapId === data.map.id) {
          this.handleWorldUpdate({
            mapId: data.map.id,
            mapEpoch: manifest.mapEpoch ?? this.currentMapEpoch,
            monsters: allEnemies,
            players: manifest.otherPlayers || []
          });
        } else {
          this.socket?.emit("request_world_sync");
        }

        const audit = await this.validateLoadedMapIntegrity(manifest, data);
        report.integrity = audit;
        return audit.ok;
      });
      if (isStale()) return;

      L?.progress?.(100);
      L?.setSubtitle?.("Pronto!");
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      if (isStale()) return;

      // Envia ACK real ao servidor liberando world_update e proteção pós-spawn
      this.socket?.emit("map_client_ready_ack", {
        mapId: data.map.id,
        mapEpoch: this.currentMapEpoch,
        report
      });
      if (this.localPlayerSprite && data.player) {
        this.cameras.main.centerOn(this.localPlayerSprite.x, this.localPlayerSprite.y);
      }
    } finally {
      this._pendingTransitionResolve = null;
      this._pendingMapReadyResolve = null;
      this._pendingManifestResolve = null;
      this._pendingTransitionMapId = null;
      this._transitionInFlight = false;
      const queuedNext = this._queuedTransitionData;
      this._queuedTransitionData = null;
      if (queuedNext) {
        queueMicrotask(() => this.transitionToMap(queuedNext));
        return;
      }
      if (!isStale()) {
        this.isMapTransitioning = false;
        this._isLoadingMapAssets = false;
        if (this.localPlayerSprite) this.localPlayerSprite.setVisible(true);
        if (L) {
          L.progress(100);
          L.hide(false, loadingToken);
        }
      }
    }
  }

  clearOtherEntities() {
    this.clearPomarBrancoEffects?.();
    this.selectedTargetId = null;
    this.autoAttackTargetId = null;
    this.combatTargetId = null;
    if (this.targetSelectionSprite) {
      this.targetSelectionSprite.setVisible(false);
    }

    this.otherPlayers.forEach((p) => {
      if (p.sprite?.auraRing) p.sprite.auraRing.destroy();
      if (p.sprite?._protectionFx?.txt) p.sprite._protectionFx.txt.destroy();
      if (p.sprite?._protectionFx?.aura) p.sprite._protectionFx.aura.destroy();
      if (p.shadow) p.shadow.destroy();
      if (p.nameTag) p.nameTag.destroy();
      if (p.sprite) p.sprite.destroy();
      if (p.nameText) p.nameText.destroy();
      if (p.hpBarBg) p.hpBarBg.destroy();
      if (p.hpBarFill) p.hpBarFill.destroy();
      if (typeof p.destroy === "function") p.destroy();
    });
    this.otherPlayers.clear();

    this.monsters.forEach((m) => {
      if (m.shadow) m.shadow.destroy();
      if (m.nameTag) m.nameTag.destroy();
      if (m.hpBar) m.hpBar.destroy();
      if (m.sprite) m.sprite.destroy();
      if (m.nameText) m.nameText.destroy();
      if (m.statusText) m.statusText.destroy();
      if (m.hpBarBg) m.hpBarBg.destroy();
      if (m.hpBarFill) m.hpBarFill.destroy();
      if (typeof m.destroy === "function") m.destroy();
    });
    this.monsters.clear();

    if (this.npcSprites && this.npcSprites.size > 0) {
      for (const npc of this.npcSprites.values()) {
        if (npc.iconTween) npc.iconTween.stop?.();
        if (npc.sprite) npc.sprite.destroy();
        if (npc.shadow) npc.shadow.destroy();
        if (npc.nameTag) npc.nameTag.destroy();
        if (npc.titleTag) npc.titleTag.destroy();
        if (npc.icon) npc.icon.destroy();
      }
      this.npcSprites.clear();
    }

    if (this.chestSprites && this.chestSprites.size > 0) {
      this.chestSprites.forEach((entry) => entry?.container?.destroy?.(true));
      this.chestSprites.clear();
    }
    if (Array.isArray(this._groundZones) && this._groundZones.length > 0) {
      this._groundZones.forEach((z) => {
        z.timer?.remove?.(false);
        z.tween?.stop?.();
        z.outer?.destroy?.();
        z.inner?.destroy?.();
      });
      this._groundZones = [];
    }
    if (this.escortSheepSprites && this.escortSheepSprites.size > 0) {
      this.escortSheepSprites.forEach((entry) => entry?.container?.destroy?.(true));
      this.escortSheepSprites.clear();
    }
    if (this._statusBadgeContainers) {
      this._statusBadgeContainers.forEach((entry) => entry?.container?.destroy?.(true));
      this._statusBadgeContainers.clear();
    }
    if (typeof this.clearGatherableNodes === "function") {
      this.clearGatherableNodes();
    }
    if (this._statusAuras) {
      this._statusAuras.forEach((aura) => { this.tweens?.killTweensOf?.(aura); aura?.destroy?.(); });
      this._statusAuras.clear();
    }
    // Limpa caches delta AOI para NUNCA carregar lobos/monstros de um mapa para outro (ex.: Encruzilhada -> Pomar Branco)
    if (this._worldMonstersCache) this._worldMonstersCache.clear();
    if (this._worldPlayersCache) this._worldPlayersCache.clear();
  }

  purgeAllWorldEntities() {
    this.purgePreviousMapEntities();
    this.clearOtherEntities();
    this.tweens?.killAll?.();
    if (this.children?.list) {
      for (const child of [...this.children.list]) {
        if (child && child._isWorldEntity) {
          child.destroy?.(true);
        }
      }
    }
  }

  syncPlayerAuraVisual(sprite, activeAura) {
    if (!sprite || !sprite.active) return;
    if (!activeAura || !activeAura.color) {
      if (sprite.auraRing) {
        sprite.auraRing.destroy();
        sprite.auraRing = null;
        sprite._auraColor = null;
      }
      return;
    }
    const colorNum = parseInt(String(activeAura.color).replace("#", ""), 16) || 0x22c55e;
    if (!sprite.auraRing || sprite._auraColor !== activeAura.color) {
      if (sprite.auraRing) sprite.auraRing.destroy();
      const ring = this.add.ellipse(sprite.x, sprite.y - 14, 48, 26, colorNum, 0.24).setDepth((sprite.depth || 100) - 1);
      ring.setStrokeStyle(2.5, colorNum, 0.85);
      this.tweens.add({ targets: ring, scaleX: 1.16, scaleY: 1.16, alpha: { from: 0.85, to: 0.4 }, duration: 700, yoyo: true, repeat: -1 });
      sprite.auraRing = ring;
      sprite._auraColor = activeAura.color;
    }
    sprite.auraRing.setPosition(sprite.x, sprite.y - 12);
    sprite.auraRing.setDepth((sprite.depth || 100) - 1);
    sprite.auraRing.setVisible(sprite.visible);
  }

  applyMonsterScale(sprite, monsterData = {}) {
    if (!sprite) return 1;
    const texKey0 = sprite.texture?.key;
    if (!texKey0 || texKey0 === "__placeholder_sprite" || !this.isSlicedSpriteReady(texKey0)) {
      sprite._needsRescale = true;
      sprite._monsterScaleData = monsterData;
      return 1;
    }
    sprite._needsRescale = false;
    const TARGET_GERALT_PX = 60;
    const fh = sprite.frame?.realHeight || sprite.frame?.height || sprite.height || 64;
    const rawKey = String(monsterData.templateId || monsterData.code || monsterData.sprite || sprite.monsterCode || sprite.texture?.key || "").toLowerCase();
    const isBoss = Boolean(monsterData.isBoss || monsterData.is_boss === 1 || sprite._isBoss);
    const tierStr = String(monsterData.tier || "").toLowerCase();
    const isMini = tierStr === "miniboss" || Boolean(monsterData.isMiniBoss || monsterData.is_mini_boss);

    // Fonte única de verdade: monsters.scale do banco (calibrada em relação ao Geralt = 60px)
    // Piso mínimo legível = 28px (0.45x Geralt) | Teto responsivo = 240px (4.0x Geralt)
    const minPx = Math.max(28, Math.round(TARGET_GERALT_PX * 0.45));
    const maxPx = TARGET_GERALT_PX * 4.0;
    const dbScale = Number(monsterData.scale || 0);
    const conjMult = monsterData.isConjunctionBoss ? Math.max(1, Number(monsterData.conjunctionScaleMult || 4.0)) : 1.0;
    let targetPx;
    if (Number.isFinite(dbScale) && dbScale > 0.05) {
      targetPx = 256 * dbScale;
    } else {
      const dbPct = Number(monsterData.canonScalePct || monsterData.canon_scale_pct || 0);
      const mapPct = GameScene.MONSTER_CANON_PCT[rawKey] || 0;
      let canonPct = dbPct > 0 ? dbPct : mapPct;
      if (!canonPct || canonPct <= 0) {
        if (isBoss && !isMini) canonPct = 170;
        else if (isMini) canonPct = 138;
        else canonPct = 112;
      }
      targetPx = TARGET_GERALT_PX * (canonPct / 100);
    }
    targetPx = Math.max(minPx, Math.min(maxPx, targetPx));
    const scale = (targetPx / Math.max(1, fh)) * conjMult;
    sprite.setOrigin(0.5, 1);
    sprite.setScale(scale);
    if (sprite.input?.hitArea?.setSize) {
      sprite.input.hitArea.setSize(sprite.width, sprite.height);
    }
    sprite._appliedMonsterScaleKey = sprite.texture?.key || rawKey;
    return scale;
  }

  rescalePendingSprites() {
    if (this.monsters) {
      for (const mSprite of this.monsters.values()) {
        if (mSprite?._needsRescale && mSprite.active && this.isSlicedSpriteReady(mSprite.texture?.key)) {
          this.applyMonsterScale(mSprite, mSprite._monsterScaleData || {});
          if (mSprite.nameTag?.active) {
            mSprite.nameTag.setY(mSprite.y - mSprite.displayHeight - 14);
          }
        }
      }
    }
    if (this.npcSprites) {
      for (const npc of this.npcSprites.values()) {
        const sp = npc?.sprite;
        const sKey = sp?.texture?.key;
        if (sp?._needsRescale && sp.active && sKey && this.isSlicedSpriteReady(sKey)) {
          sp._needsRescale = false;
          const rawCs = Number(npc.data?.visualScale ?? npc.data?.scale);
          const csMult = (Number.isFinite(rawCs) && rawCs >= 0.5 && rawCs <= 5.0) ? rawCs : 1.0;
          sp.setScale(this.getNormalizedHumanScale(npc.data?.sprite || sKey, sKey) * csMult);
          sp.setOrigin(0.5, 1);
          const hNow = sp.displayHeight || 48;
          if (npc.nameTag?.active) npc.nameTag.setY(sp.y - hNow - 16);
          if (npc.titleTag?.active) npc.titleTag.setY(sp.y - hNow - 4);
          if (npc.icon?.active) npc.icon.setY(sp.y - hNow - (npc.data?.title ? 28 : 26));
          if (npc.iconTween?.active) npc.iconTween.stop?.();
        }
      }
    }
  }

  getNormalizedHumanScale(spriteKey, resolvedTexKey = null) {
    const cleanKey = String(spriteKey || "geralt").replace(/^hero_/, "").toLowerCase();
    const TARGET_GERALT_PX = 60;
    const canonMult = GameScene.HERO_CANON_SCALE[cleanKey] ?? 1.0;
    const targetPx = Math.round(TARGET_GERALT_PX * canonMult);

    let texKey = resolvedTexKey;
    if (!texKey || !this.textures.exists(texKey)) {
      if (this.textures.exists(spriteKey)) texKey = spriteKey;
      else if (this.textures.exists(`hero_${cleanKey}`)) texKey = `hero_${cleanKey}`;
      else if (this.textures.exists(cleanKey)) texKey = cleanKey;
    }
    if (!texKey || !this.textures.exists(texKey)) return 0.28;

    const expectSliced = Boolean(
      window.SPRITES_MANIFEST?.[spriteKey] ||
      window.SPRITES_MANIFEST?.[`hero_${cleanKey}`] ||
      window.SPRITES_MANIFEST?.[cleanKey]
    );
    if (expectSliced && !this.isSlicedSpriteReady(texKey)) {
      return 0.28;
    }

    this._humanContentHeightCache = this._humanContentHeightCache || new Map();
    let contentH = this._humanContentHeightCache.get(texKey);
    if (!contentH) {
      try {
        const tex = this.textures.get(texKey);
        const frame = tex.get(0);
        const src = tex.getSourceImage();
        if (frame && src && frame.width > 0 && frame.height > 0) {
          const cv = document.createElement("canvas");
          cv.width = frame.width;
          cv.height = frame.height;
          const ctx = cv.getContext("2d", { willReadFrequently: true });
          ctx.drawImage(src, frame.cutX || 0, frame.cutY || 0, frame.width, frame.height, 0, 0, frame.width, frame.height);
          const data = ctx.getImageData(0, 0, frame.width, frame.height).data;
          let minY = frame.height;
          let maxY = -1;
          for (let y = 0; y < frame.height; y++) {
            const rowOff = y * frame.width * 4;
            let rowOpaque = 0;
            for (let x = 0; x < frame.width; x++) {
              if (data[rowOff + x * 4 + 3] > 24) rowOpaque++;
            }
            if (rowOpaque >= 4) {
              if (y < minY) minY = y;
              if (y > maxY) maxY = y;
            }
          }
          contentH = maxY >= minY ? (maxY - minY + 1) : frame.height;
        }
      } catch {
        contentH = 0;
      }
      if (!contentH || contentH < 12) {
        const meta = window.SPRITES_MANIFEST?.[spriteKey] || window.SPRITES_MANIFEST?.[`hero_${cleanKey}`] || window.SPRITES_MANIFEST?.[cleanKey];
        contentH = Number(meta?.frameHeight || meta?.frameWidth || 205);
      }
      this._humanContentHeightCache.set(texKey, contentH);
    }
    return Number((targetPx / contentH).toFixed(4));
  }

  getHeroScale(spriteKey) {
    return this.getNormalizedHumanScale(spriteKey);
  }

  getNeutralFrame(spriteKey, facing = "down") {
    const cleanKey = (spriteKey || "geralt").replace(/^hero_/, "");
    const meta = window.SPRITES_MANIFEST?.[spriteKey] || window.SPRITES_MANIFEST?.[`hero_${cleanKey}`] || window.SPRITES_MANIFEST?.[cleanKey];
    const is1x1 = (meta && meta.pattern === "1x1") || (meta && meta.cols === 1 && meta.rows === 1);
    if (is1x1) return 0;

    const rowMap = { down: 0, left: 1, right: 2, up: 3 };
    const row = rowMap[facing] !== undefined ? rowMap[facing] : 0;

    const is3x4 = meta && (meta.pattern === "3x4" || meta.cols === 3);
    if (is3x4) {
      return row * 3 + 1; // Padrão RPG Maker 3x4: coluna 1 é a neutra
    }

    // Padrão 4x4:
    // Liche reserva índice 5 (frame 6) para teletransporte, então usa índice 4 como neutro de 'left'
    if (String(cleanKey).toLowerCase() === "liche" && facing === "left") return 4;
    const neutralCol = 1;
    return row * 4 + neutralCol;
  }

  ensureHeroAnimations(key) {
    if (!key) return;
    const cleanKey = key.replace(/^hero_/, "");
    let validTex = null;
    if (this.textures.exists(key)) validTex = key;
    else if (this.textures.exists(`hero_${cleanKey}`)) validTex = `hero_${cleanKey}`;
    else if (this.textures.exists(cleanKey)) validTex = cleanKey;
    if (!validTex) return;

    const manifest = window.SPRITES_MANIFEST || {};
    const meta = manifest[key] || manifest[`hero_${cleanKey}`] || manifest[cleanKey] || {};
    const pattern = meta.pattern || (meta.cols === 3 ? "3x4" : (meta.cols === 1 ? "1x1" : "4x4"));

    const animPrefixes = [key];
    if (cleanKey !== key) animPrefixes.push(cleanKey);
    else animPrefixes.push(`hero_${cleanKey}`);

    if (pattern === "1x1") {
      const dirs = ["down", "left", "right", "up"];
      for (const pfx of animPrefixes) {
        for (const d of dirs) {
          if (!this.anims.exists(`${pfx}_walk_${d}`)) {
            this.anims.create({
              key: `${pfx}_walk_${d}`,
              frames: this.anims.generateFrameNumbers(validTex, { frames: [0] }),
              frameRate: 1,
              repeat: -1
            });
          }
          if (!this.anims.exists(`${pfx}_idle_${d}`)) {
            this.anims.create({
              key: `${pfx}_idle_${d}`,
              frames: this.anims.generateFrameNumbers(validTex, { frames: [0] }),
              frameRate: 1,
              repeat: -1
            });
          }
        }
      }
      return;
    }

    if (pattern === "3x4") {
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
              frames: this.anims.generateFrameNumbers(validTex, { frames: d.frames }),
              frameRate: 10,
              repeat: -1
            });
          }
          if (!this.anims.exists(`${pfx}_idle_${d.name}`)) {
            this.anims.create({
              key: `${pfx}_idle_${d.name}`,
              frames: this.anims.generateFrameNumbers(validTex, { frames: [d.idle] }),
              frameRate: 1,
              repeat: -1
            });
          }
        }
      }
    } else {
      // 4x4 (com regras especiais para Liche e Necroso)
      const cleanLow = String(cleanKey || "").toLowerCase();
      let dirs;
      if (cleanLow === "liche") {
        dirs = [
          { name: "down",  frames: [0, 1, 3],       idle: 1,  atk: [0, 1, 3] },
          { name: "left",  frames: [4, 6, 7],       idle: 4,  atk: [4, 6, 7] },
          { name: "right", frames: [9, 10, 11],     idle: 9,  atk: [9, 10, 11] },
          { name: "up",    frames: [12, 13, 14, 15], idle: 13, atk: [12, 13, 14] }
        ];
        if (!this.anims.exists("liche_teleport")) {
          this.anims.create({
            key: "liche_teleport",
            frames: this.anims.generateFrameNumbers(validTex, { frames: [2, 5, 8] }),
            frameRate: 8,
            repeat: 0
          });
        }
      } else if (cleanLow === "necroso") {
        dirs = [
          { name: "down",  frames: [0, 1, 2],    idle: 1,  atk: [0, 1, 2] },
          { name: "left",  frames: [4, 5, 6, 7], idle: 5,  atk: [4, 5, 6] },
          { name: "right", frames: [8, 9, 10],   idle: 9,  atk: [8, 9, 10] },
          { name: "up",    frames: [12, 13, 14], idle: 13, atk: [12, 13, 14] }
        ];
        if (!this.anims.exists("necroso_critical")) {
          this.anims.create({
            key: "necroso_critical",
            frames: this.anims.generateFrameNumbers(validTex, { frames: [3, 11, 15, 11] }),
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
              frames: this.anims.generateFrameNumbers(validTex, { frames: d.frames }),
              frameRate: 10,
              repeat: -1
            });
          }
          if (!this.anims.exists(`${pfx}_idle_${d.name}`)) {
            this.anims.create({
              key: `${pfx}_idle_${d.name}`,
              frames: this.anims.generateFrameNumbers(validTex, { frames: [d.idle] }),
              frameRate: 1,
              repeat: -1
            });
          }
          if (!this.anims.exists(`${pfx}_atk_${d.name}`)) {
            this.anims.create({
              key: `${pfx}_atk_${d.name}`,
              frames: this.anims.generateFrameNumbers(validTex, { frames: d.atk }),
              frameRate: 12,
              repeat: 0
            });
          }
        }
      }
    }
  }

  _assetVer(meta) {
    const ts = meta?.updatedAt ? Date.parse(meta.updatedAt) : NaN;
    return Number.isFinite(ts) ? String(ts) : "20261206";
  }

  _repairSpriteSheetIfNeeded(key, meta) {
    if (!key || !meta || !this.textures?.exists(key)) return false;
    const cols = Number(meta.cols || 0);
    const rows = Number(meta.rows || 0);
    if (cols <= 0 || rows <= 0) return false;
    const tex = this.textures.get(key);
    if (!tex) return false;
    const expected = cols * rows;
    const actualNoBase = Math.max(0, Number(tex.frameTotal || 0) - 1);
    if (tex.frameTotal === expected || actualNoBase === expected) return true;
    const srcImg = tex.getSourceImage?.();
    const iw = Number(srcImg?.width || 0);
    const ih = Number(srcImg?.height || 0);
    if (iw <= 0 || ih <= 0) return false;
    const fw = Math.floor(iw / cols);
    const fh = Math.floor(ih / rows);
    if (fw <= 0 || fh <= 0) return false;
    this.textures.remove(key);
    this.textures.addSpriteSheet(key, srcImg, { frameWidth: fw, frameHeight: fh });
    this.rescalePendingSprites();
    return true;
  }

  _loadSheetOnce(key, meta) {
    if (!key || !meta?.url || !this.load) return false;
    if (this.isSlicedSpriteReady(key) && this._hasValidTexture(key)) {
      this._repairSpriteSheetIfNeeded(key, meta);
      return false;
    }
    if (this.textures.exists(key) && !this._hasValidTexture(key)) {
      this.textures.remove(key);
    }
    const fw = Number(meta.frameWidth || (meta.cols === 3 ? 48 : 256));
    const fh = Number(meta.frameHeight || (meta.rows ? 256 : 48));
    this.load.spritesheet(key, `${meta.url}?v=${this._assetVer(meta)}`, { frameWidth: fw, frameHeight: fh });
    return true;
  }

  _removeMonsterSprite(id) {
    const ms = this.monsters?.get(id);
    if (!ms) return;
    if (ms.shadow) ms.shadow.destroy();
    if (ms.nameTag) ms.nameTag.destroy();
    if (ms.hpBar) ms.hpBar.destroy();
    if (ms.timerTag) {
      ms.timerTag.destroy();
      ms.timerTag = null;
    }
    ms.destroy();
    this.monsters.delete(id);
  }

  isSlicedSpriteReady(key) {
    if (!key || !this.textures.exists(key)) return false;
    const tex = this.textures.get(key);
    return Boolean(tex && tex.frameTotal > 1);
  }

  applyHeroAppearance(sprite, heroKey, facing = "down") {
    if (!sprite || !heroKey) return;

    // Resolve a chave correta da textura registrada no Phaser
    let targetKey = heroKey;
    if (!this.textures.exists(targetKey)) {
      if (this.textures.exists(`hero_${targetKey}`)) targetKey = `hero_${targetKey}`;
      else if (targetKey.startsWith("hero_") && this.textures.exists(targetKey.replace(/^hero_/, ""))) targetKey = targetKey.replace(/^hero_/, "");
    }

    if (!this.isSlicedSpriteReady(targetKey)) {
      // Lazy-load sob demanda para heróis/NPCs não pré-carregados no BootScene (acelera muito o carregamento inicial!)
      const cleanKey = String(heroKey).replace(/^hero_/, "");
      const meta = window.SPRITES_MANIFEST?.[targetKey] || window.SPRITES_MANIFEST?.[cleanKey];
      if (meta && meta.url && this.load) {
        this._lazyLoadingSprites = this._lazyLoadingSprites || new Set();
        if (!this._lazyLoadingSprites.has(cleanKey)) {
          this._lazyLoadingSprites.add(cleanKey);
          const fw = meta.frameWidth || (meta.cols === 3 ? 48 : 32);
          const fh = meta.frameHeight || 48;
          this.load.spritesheet(cleanKey, `${meta.url}?v=20261206`, { frameWidth: fw, frameHeight: fh });
          this.load.once(`filecomplete-spritesheet-${cleanKey}`, () => {
            this._lazyLoadingSprites.delete(cleanKey);
            if (sprite && sprite.active && sprite.scene) {
              this.applyHeroAppearance(sprite, cleanKey, facing);
            }
          });
          this.load.start();
        }
      }
      sprite.setVisible(false);
      return;
    }

    // Registra chave aplicada no sprite para evitar re-execução desnecessária a cada tick
    sprite._currentAppliedHeroKey = heroKey;
    sprite._currentResolvedKey = targetKey;

    // 1. Para animação ativa imediatamente para evitar frame conflitante
    if (sprite.anims) {
      sprite.anims.stop();
    }

    // 2. Garante que animações existam para o novo herói
    this.ensureHeroAnimations(targetKey);

    // 3. Obtém o frame neutro e aplica textura COM o frame especificado (evitando __BASE 1024x1024)
    const neutralFrame = this.getNeutralFrame(targetKey, facing);
    sprite.setTexture(targetKey, neutralFrame);
    sprite.setVisible(true);

    // 4. Mipmap linear suave e seguro (não quebra WebGL com texturas NPOT)
    if (window.enableHeroMipmap) window.enableHeroMipmap(targetKey);
    else this.textures.get(targetKey)?.setFilter(Phaser.Textures.FilterMode.LINEAR);

    // 5. Aplica escala proporcional calibrada
    const scale = this.getHeroScale(targetKey);
    sprite.setScale(scale);

    // 6. Redefine a ancoragem exata nos pés (0.5, 0.96) para nunca flutuar sobre a sombra
    sprite.setOrigin(0.5, 0.96);

    // 7. Garante o frame neutro selecionado
    sprite.setFrame(neutralFrame);
  }

  setGameZoom(targetZoom, animate = true) {
    const cam = this.cameras?.main;
    if (!cam) return;
    const minZ = this.calculateMinZoom();
    const maxZ = 2.5;
    this.currentZoom = Phaser.Math.Clamp(Math.round(Number(targetZoom || 1.35) * 100) / 100, minZ, maxZ);
    if (animate && typeof cam.zoomTo === "function") {
      cam.zoomTo(this.currentZoom, 280, "Cubic.easeOut");
    } else {
      cam.setZoom(this.currentZoom);
    }
    this.syncCameraBounds();
    window.dispatchEvent(new CustomEvent("game_zoom_updated", { detail: { zoom: this.currentZoom, minZoom: minZ, maxZoom: maxZ } }));
  }

  syncCameraBounds() {
    const cam = this.cameras?.main;
    if (!cam || !this.mapWidthPx || !this.mapHeightPx) return;
    const zoom = cam.zoom || this.currentZoom || 1;
    const vpW = (cam.width || this.scale?.width || window.innerWidth) / zoom;
    const vpH = (cam.height || this.scale?.height || window.innerHeight) / zoom;
    const bx = this.mapWidthPx <= vpW ? -Math.round((vpW - this.mapWidthPx) * 0.5) : 0;
    const bw = this.mapWidthPx <= vpW ? Math.round(vpW) : this.mapWidthPx;
    const by = this.mapHeightPx <= vpH ? -Math.round((vpH - this.mapHeightPx) * 0.5) : 0;
    const bh = this.mapHeightPx <= vpH ? Math.round(vpH) : this.mapHeightPx;
    cam.setBounds(bx, by, bw, bh);
  }

  calculateMinZoom() {
    if (!this.mapWidthPx || !this.mapHeightPx || this.mapWidthPx <= 0 || this.mapHeightPx <= 0) {
      return 0.6;
    }
    const cam = this.cameras.main;
    const vpWidth = cam.width || this.scale.width || window.innerWidth;
    const vpHeight = cam.height || this.scale.height || window.innerHeight;
    const requiredZoomX = vpWidth / this.mapWidthPx;
    const requiredZoomY = vpHeight / this.mapHeightPx;
    // Zoom mínimo necessário para cobrir tanto largura quanto altura da viewport, bloqueando bordas pretas
    const minFitZoom = Math.max(requiredZoomX, requiredZoomY);
    return Math.max(0.6, Math.ceil(minFitZoom * 100) / 100);
  }

  handleResize(gameSize) {
    if (this.mapWidthPx && this.mapHeightPx) {
      if (this.physics && this.physics.world) {
        this.physics.world.setBounds(0, 0, this.mapWidthPx, this.mapHeightPx);
      }
      const minZ = this.calculateMinZoom();
      if (this.currentZoom < minZ) {
        if (this.setGameZoom) this.setGameZoom(minZ, false);
        else this.cameras.main.setZoom(minZ);
      }
      this.syncCameraBounds();
    }
    if (this.localPlayerSprite && this.cameras.main) {
      this.cameras.main.centerOn(this.localPlayerSprite.x, this.localPlayerSprite.y);
    }
  }

  updateMapBounds(wPx, hPx) {
    if (!wPx || !hPx) return;
    this.mapWidthPx = wPx;
    this.mapHeightPx = hPx;

    if (this.physics && this.physics.world) {
      this.physics.world.setBounds(0, 0, this.mapWidthPx, this.mapHeightPx);
    }

    const minZ = this.calculateMinZoom();
    if (this.currentZoom < minZ) {
      if (this.setGameZoom) this.setGameZoom(minZ, false);
      else this.cameras.main.setZoom(minZ);
    }
    this.syncCameraBounds();
  }

  _isPermanentTexture(key) {
    if (!key) return true;
    const perm = [
      "vizima_full_map", "bq_tiles", "vizima_base_img", "witcher_base_img",
      "system_weapons1", "default_tiles", "skeleton", "goblin", "ogre", "deathknight"
    ];
    if (perm.includes(key)) return true;
    if (key.startsWith("anim_") || key.startsWith("hero_") || key.startsWith("weapon_")) return true;
    if (window.SPRITES_MANIFEST && window.SPRITES_MANIFEST[key]) return true;
    return false;
  }

  _destroyOtherPlayerSprite(sprite) {
    if (!sprite) return;
    if (sprite.auraRing) {
      this.tweens?.killTweensOf?.(sprite.auraRing);
      sprite.auraRing.destroy();
      sprite.auraRing = null;
    }
    if (typeof this.removeRespawnProtectionEffect === "function") {
      this.removeRespawnProtectionEffect(sprite);
    } else if (sprite._protectionFx) {
      if (sprite._protectionFx.txt) sprite._protectionFx.txt.destroy();
      if (sprite._protectionFx.aura) sprite._protectionFx.aura.destroy();
      sprite._protectionFx = null;
    }
    if (sprite.nameTag) sprite.nameTag.destroy();
    if (sprite.nameText) sprite.nameText.destroy();
    if (sprite.shadow) sprite.shadow.destroy();
    if (sprite.hpBarBg) sprite.hpBarBg.destroy();
    if (sprite.hpBarFill) sprite.hpBarFill.destroy();
    sprite.destroy();
  }

  _cleanupOldMapTextures(newMapId) {
    if (!this._loadedMapTextureKeys) this._loadedMapTextureKeys = new Set();
    const toRemove = [];
    const expectedPrefix = newMapId ? `map_bg_${newMapId}` : "";
    for (const key of this._loadedMapTextureKeys) {
      if (!this._isPermanentTexture(key)) {
        const isCurrentMapTex = Boolean(
          expectedPrefix &&
          (key === expectedPrefix || key.startsWith(`${expectedPrefix}_v`) || key.startsWith(`${expectedPrefix}_chk_`))
        );
        if (!isCurrentMapTex) {
          toRemove.push(key);
        }
      }
    }
    for (const key of toRemove) {
      try {
        if (this.textures.exists(key)) {
          this.textures.remove(key);
        }
        this._loadedMapTextureKeys.delete(key);
      } catch (err) {
        console.warn(`[AntiLeak] Erro ao descarregar textura ${key}:`, err);
      }
    }
  }

  _renderParallaxLayer(texKey, imgUrl, depth = 0, scale = 1.0, token = null) {
    return new Promise((resolve) => {
      const currentBuildingId = this.currentMapId;
      const doRender = () => {
        if ((token !== null && token !== this._mapLoadToken) || this.currentMapId !== currentBuildingId) {
          resolve(null);
          return;
        }
        if (!this.textures.exists(texKey)) {
          resolve(null);
          return;
        }

        const isPixelArtMap = texKey === "vizima_full_map";
        const filterMode = isPixelArtMap ? Phaser.Textures.FilterMode.NEAREST : Phaser.Textures.FilterMode.LINEAR;

        const tex = this.textures.get(texKey);
        if (tex) {
          tex.setFilter(filterMode);
        }
        const srcImg = tex?.getSourceImage();
        const realW = srcImg?.width || tex?.source?.[0]?.width || 0;
        const realH = srcImg?.height || tex?.source?.[0]?.height || 0;

        if (realW <= 0 || realH <= 0) {
          resolve(null);
          return;
        }

        // WebGL Mobile Crash Protection:
        // Texturas maiores que 2048x2048 podem travar GPUs mobile com MAX_TEXTURE_SIZE=2048
        const gl = this.renderer.gl;
        const maxTexSize = gl ? gl.getParameter(gl.MAX_TEXTURE_SIZE) : 4096;
        const safeLimit = Math.min(maxTexSize || 2048, 2048);

        if ((realW > safeLimit || realH > safeLimit) && srcImg) {
          console.log(`[Safe Parallax Chunking] Mapa '${texKey}' (${realW}x${realH}px) excede ${safeLimit}px. Renderizando em blocos de 1024x1024...`);
          const chunkSize = 1024;
          const cols = Math.ceil(realW / chunkSize);
          const rows = Math.ceil(realH / chunkSize);

          for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
              const sx = c * chunkSize;
              const sy = r * chunkSize;
              const sw = Math.min(chunkSize, realW - sx);
              const sh = Math.min(chunkSize, realH - sy);

              const chunkKey = `${texKey}_chk_${c}_${r}`;
              if (!this.textures.exists(chunkKey)) {
                const canvas = document.createElement("canvas");
                canvas.width = sw;
                canvas.height = sh;
                const ctx = canvas.getContext("2d");
                ctx.drawImage(srcImg, sx, sy, sw, sh, 0, 0, sw, sh);
                this.textures.addCanvas(chunkKey, canvas);
                this._loadedMapTextureKeys.add(chunkKey);
              }
              const chunkTex = this.textures.get(chunkKey);
              if (chunkTex) {
                chunkTex.setFilter(filterMode);
              }

              const chunkImg = this.add.image(sx * scale, sy * scale, chunkKey).setOrigin(0).setScale(scale).setDepth(depth);
              this.mapTileLayers.push(chunkImg);
            }
          }
        } else {
          if (tex) {
            tex.setFilter(filterMode);
          }
          const fullImg = this.add.image(0, 0, texKey).setOrigin(0).setScale(scale).setDepth(depth);
          this.mapTileLayers.push(fullImg);
          this._loadedMapTextureKeys.add(texKey);
        }

        resolve({ width: Math.round(realW * scale), height: Math.round(realH * scale) });
      };

      if (this._hasValidTexture(texKey)) {
        doRender();
      } else {
        let loadUrl = imgUrl;
        if (typeof loadUrl === "string" && !loadUrl.startsWith("/") && !loadUrl.startsWith("http") && !loadUrl.startsWith("data:")) {
          loadUrl = "/assets/maps/" + loadUrl;
        }

        // Carregamento isolado via HTMLImageElement + textures.addImage (zero conflito com a fila Phaser this.load de sprites!)
        const loadNativeImage = (url, triedFallback = false) => {
          const img = new Image();
          img.crossOrigin = "anonymous";
          img.onload = () => {
            if ((token !== null && token !== this._mapLoadToken) || this.currentMapId !== currentBuildingId) {
              resolve(null);
              return;
            }
            if (this.textures.exists(texKey)) {
              this.textures.remove(texKey);
            }
            this.textures.addImage(texKey, img);
            doRender();
          };
          img.onerror = () => {
            if (!triedFallback && typeof url === "string") {
              const altUrl = url.includes(".png")
                ? url.replace(/\.png(\?.*)?$/i, ".webp$1")
                : (url.includes(".webp") ? url.replace(/\.webp(\?.*)?$/i, ".png$1") : null);
              if (altUrl && altUrl !== url) {
                loadNativeImage(altUrl, true);
                return;
              }
            }
            resolve(null);
          };
          img.src = url;
        };
        loadNativeImage(loadUrl, false);
      }
    });
  }

  _resolveNativeMapDims(map) {
    const rawW = Number(map?.nativeWidth || map?.data?.nativeWidth || 0);
    const rawH = Number(map?.nativeHeight || map?.data?.nativeHeight || 0);
    if (rawW > 200 && rawH > 200) return { baseW: rawW, baseH: rawH };
    const dataW = Number(map?.data?.width || map?.width || 43);
    const dataH = Number(map?.data?.height || map?.height || 24);
    return {
      baseW: dataW > 200 ? dataW : dataW * 32,
      baseH: dataH > 200 ? dataH : dataH * 32
    };
  }

  _syncSafeZonesFromMap(map, mapScale = 1.0) {
    const raw = Array.isArray(map?.safeZones) ? map.safeZones : (Array.isArray(map?.data?.safeZones) ? map.data.safeZones : []);
    this.safeZones = raw
      .filter((z) => z && Number.isFinite(Number(z.x)) && Number.isFinite(Number(z.y)) && Number(z.width) > 0 && Number(z.height) > 0)
      .map((z, idx) => ({
        id: z.id || `sz_${idx}`,
        name: z.name || "Zona Segura",
        x: Number(z.x) * mapScale,
        y: Number(z.y) * mapScale,
        width: Number(z.width) * mapScale,
        height: Number(z.height) * mapScale
      }));
    this.renderSafeZonesOverlay();
  }

  clearPomarBrancoEffects() {
    if (this._pomarTimers) {
      for (const t of this._pomarTimers) {
        try { t.remove?.(false); } catch {}
        try { clearInterval(t); } catch {}
      }
      this._pomarTimers = [];
    }
    if (this._pomarVisuals) {
      for (const obj of this._pomarVisuals) {
        try { obj.destroy?.(); } catch {}
      }
      this._pomarVisuals = [];
    }
    this._pomarPortalPos = null;
    if (this._safeZoneVisuals) {
      for (const obj of this._safeZoneVisuals) {
        try { this.tweens?.killTweensOf?.(obj); } catch {}
        try { obj.destroy?.(); } catch {}
      }
      this._safeZoneVisuals = [];
    }
    this.weatherParallax?.destroy?.();
    try { this.weatherAtmosphere?.destroy?.(); } catch {}
    this.stopSlimeRootUi?.();
    this.slimeRootUntil = 0;
    window.__slimeRootUntil = 0;
  }

  renderPomarBrancoPortal(map, mapScale = 1.0) {
    this.clearPomarBrancoEffects();
    if (!map || !this.add) return;

    this._pomarVisuals = [];
    this._pomarTimers = [];
    this._activeMapEvents = Array.isArray(map.events)
      ? map.events
      : (Array.isArray(map.data?.events) ? map.data.events : []);

    const drakkarExitBtn = document.getElementById("btn-drakkar-exit-arena");
    if (drakkarExitBtn) {
      drakkarExitBtn.classList.toggle("hidden", String(map?.id || "") !== "drakkar");
    }
    if (!this.weatherParallax) {
      this.weatherParallax = new WeatherParallaxManager(this);
    }
    this.weatherParallax.initForMap(map);
    try {
      if (!this.weatherAtmosphere && window.WeatherAtmosphere) {
        this.weatherAtmosphere = window.WeatherAtmosphere.create(this);
      }
      this.weatherAtmosphere?.initForMap?.(map);
    } catch (wxErr) {
      console.warn("[WeatherAtmosphere] Falha não-crítica ao iniciar atmosfera:", wxErr);
    }

    // Poças de gosma pegajosa em Callejan (dlc_callejan)
    const slimeTiles = Array.isArray(map.data?.slimeTiles)
      ? map.data.slimeTiles
      : (map.id === "dlc_callejan"
        ? [
            { x: 7, y: 10 }, { x: 7, y: 11 }, { x: 7, y: 13 }, { x: 9, y: 15 }, { x: 10, y: 16 }, { x: 12, y: 7 },
            { x: 16, y: 13 }, { x: 17, y: 13 }, { x: 24, y: 13 }, { x: 25, y: 13 }, { x: 26, y: 13 }, { x: 29, y: 17 },
            { x: 31, y: 16 }, { x: 34, y: 13 }, { x: 34, y: 10 }, { x: 32, y: 9 }, { x: 33, y: 9 }
          ]
        : []);
    if (slimeTiles.length > 0) {
      const slimeGfx = this.add.graphics().setDepth(5);
      for (const st of slimeTiles) {
        const sx = Math.round((Number(st.x) * 32 + 16) * mapScale);
        const sy = Math.round((Number(st.y) * 32 + 16) * mapScale);
        slimeGfx.fillStyle(0x14532d, 0.55);
        slimeGfx.fillEllipse(sx, sy + 2 * mapScale, 28 * mapScale, 18 * mapScale);
        slimeGfx.fillStyle(0x4ade80, 0.45);
        slimeGfx.fillEllipse(sx - 2 * mapScale, sy, 20 * mapScale, 12 * mapScale);
        slimeGfx.fillStyle(0xbbf7d0, 0.55);
        slimeGfx.fillCircle(sx + 4 * mapScale, sy - 2 * mapScale, 2.5 * mapScale);
        slimeGfx.fillCircle(sx - 5 * mapScale, sy + 2 * mapScale, 2.0 * mapScale);
      }
      this.tweens.add({
        targets: slimeGfx,
        alpha: { from: 0.78, to: 1.0 },
        duration: 1200,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut"
      });
      this._pomarVisuals.push(slimeGfx);
    }

    const customPortals = Array.isArray(map.portals)
      ? map.portals
      : (Array.isArray(map.data?.portals) ? map.data.portals : []);

    if (map.id !== "pomarbranco" && customPortals.length === 0) return;

    if (map.id === "pomarbranco") {
      const signX = Math.round((24 * 32 + 16) * mapScale);
      const signY = Math.round((11 * 32 + 10) * mapScale);
      const signDepth = 100 + Math.floor(signY) + 40;
      const signContainer = this.add.container(signX, signY).setDepth(signDepth);

      const lanternGlow = this.add.ellipse(0, 4 * mapScale, 68 * mapScale, 36 * mapScale, 0xf59e0b, 0.24);
      const boardGfx = this.add.graphics();
      const bw = Math.round(74 * mapScale);
      const bh = Math.round(24 * mapScale);
      // Correntes de ferro superiores
      boardGfx.lineStyle(Math.max(1.5, 2 * mapScale), 0x718096, 0.95);
      boardGfx.beginPath();
      boardGfx.moveTo(-bw * 0.34, -bh * 0.5 - 8 * mapScale);
      boardGfx.lineTo(-bw * 0.34, -bh * 0.5);
      boardGfx.moveTo(bw * 0.34, -bh * 0.5 - 8 * mapScale);
      boardGfx.lineTo(bw * 0.34, -bh * 0.5);
      boardGfx.strokePath();
      // Placa de madeira e borda de ferro/latão
      boardGfx.fillStyle(0x2d1a0e, 0.96);
      boardGfx.fillRoundedRect(-bw / 2, -bh / 2, bw, bh, 4 * mapScale);
      boardGfx.lineStyle(Math.max(1.5, 2 * mapScale), 0xc89b3c, 0.95);
      boardGfx.strokeRoundedRect(-bw / 2, -bh / 2, bw, bh, 4 * mapScale);
      // Lanterna quente à esquerda + indicador de entrada abaixo
      boardGfx.fillStyle(0xf6ad55, 0.95);
      boardGfx.fillCircle(-bw / 2 + 7 * mapScale, 0, 3 * mapScale);
      boardGfx.fillStyle(0xf6e05e, 0.9);
      boardGfx.fillTriangle(-5 * mapScale, bh / 2 + 3 * mapScale, 5 * mapScale, bh / 2 + 3 * mapScale, 0, bh / 2 + 9 * mapScale);

      const signLabel = this.add.text(3 * mapScale, 0, "TAVERNA", {
        fontFamily: "'Cinzel', Georgia, serif",
        fontSize: `${Math.max(10, Math.round(10 * mapScale))}px`,
        fontStyle: "bold",
        color: "#fef08a",
        stroke: "#120a04",
        strokeThickness: 3
      }).setOrigin(0.5, 0.5);

      signContainer.add([lanternGlow, boardGfx, signLabel]);
      signContainer.setName("pomar_taverna_sign");

      this.tweens.add({
        targets: signContainer,
        angle: { from: -2.2, to: 2.2 },
        duration: 1800,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut"
      });
      this.tweens.add({
        targets: lanternGlow,
        alpha: { from: 0.16, to: 0.36 },
        scaleX: { from: 0.94, to: 1.08 },
        scaleY: { from: 0.94, to: 1.08 },
        duration: 1100,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut"
      });
      this._pomarVisuals.push(signContainer);
    }

    const strips = [];
    for (const p of customPortals) {
      const xs = Number(p.xStart ?? p.x ?? 0);
      const xe = Number(p.xEnd ?? xs);
      const pyTile = Number(p.y ?? 0);
      if (Number.isFinite(xs) && Number.isFinite(xe) && Number.isFinite(pyTile)) {
        strips.push({ xStart: xs, xEnd: xe, y: pyTile, isPomarMain: false });
      }
    }
    if (strips.length === 0) return;

    const first = strips[0];
    const centerTileX = (first.xStart + first.xEnd) / 2;
    const px = Math.round((centerTileX * 32 + 16) * mapScale);
    const py = Math.round((first.y * 32 + 16) * mapScale);
    if (map.id === "pomarbranco") {
      this._pomarPortalPos = { x: px, y: py };
    }

    const expectedMapId = map.id;
    const spawnPortalSprite = () => {
      if (!this.add || this.currentMapId !== expectedMapId) return;
      if (this.anims.exists("anim_pomar_portal")) {
        this.anims.remove("anim_pomar_portal");
      }
      if (this.textures.exists("pomar_portal_sheet")) {
        this.anims.create({
          key: "anim_pomar_portal",
          frames: this.anims.generateFrameNumbers("pomar_portal_sheet", { start: 0, end: 2 }),
          frameRate: 8,
          repeat: -1
        });
      }

      for (const st of strips) {
        const sCenterX = Math.round((((st.xStart + st.xEnd) / 2) * 32 + 16) * mapScale);
        const sY = Math.round((st.y * 32 + 16) * mapScale);
        const spanW = Math.max(1, st.xEnd - st.xStart + 1) * 32 * mapScale;
        const depth = 100 + Math.floor(sY);
        const glowOuter = this.add.ellipse(sCenterX, sY - 4, spanW, 34 * mapScale, 0x7c3aed, 0.28).setDepth(depth - 2);
        const glowInner = this.add.ellipse(sCenterX, sY - 6, spanW * 0.86, 20 * mapScale, 0x38bdf8, 0.25).setDepth(depth - 1);
        this.tweens.add({
          targets: [glowOuter, glowInner],
          alpha: { from: 0.20, to: 0.48 },
          scaleX: { from: 0.96, to: 1.04 },
          scaleY: { from: 0.92, to: 1.12 },
          duration: 1100,
          yoyo: true,
          repeat: -1,
          ease: "Sine.easeInOut"
        });
        this._pomarVisuals.push(glowOuter, glowInner);

        if (this.textures.exists("pomar_portal_sheet")) {
          for (let tx = st.xStart; tx <= st.xEnd; tx++) {
            const sx = Math.round((tx * 32 + 16) * mapScale);
            const portalSpr = this.add.sprite(sx, sY, "pomar_portal_sheet", 0)
              .setOrigin(0.5, 0.72)
              .setScale(0.52 * mapScale)
              .setDepth(depth);
            if (this.anims.exists("anim_pomar_portal")) {
              portalSpr.play({ key: "anim_pomar_portal", startFrame: (tx - st.xStart) % 3 });
            }
            this.tweens.add({
              targets: portalSpr,
              scaleX: { from: 0.50 * mapScale, to: 0.56 * mapScale },
              scaleY: { from: 0.50 * mapScale, to: 0.56 * mapScale },
              duration: 1400,
              yoyo: true,
              repeat: -1,
              ease: "Sine.easeInOut"
            });
            this._pomarVisuals.push(portalSpr);
          }
        }
      }
    };

    if (this.textures.exists("pomar_portal_sheet")) {
      spawnPortalSprite();
    } else {
      this.load.spritesheet("pomar_portal_sheet", "/sprites_padronizados/portal.png", { frameWidth: 80, frameHeight: 80 });
      this.load.once("filecomplete-spritesheet-pomar_portal_sheet", spawnPortalSprite);
      this.load.start();
    }
  }

  _attachPomarNpcSpecialFx(npcKey, spr, nx, ny) {
    if (this.currentMapId !== "pomarbranco" || !spr || !this.add) return;
    const key = String(npcKey || "").toLowerCase();
    const portal = this._pomarPortalPos || { x: Math.round((37 * 32 + 16) * (this.currentMapScale || 1.35)), y: Math.round((11 * 32 + 16) * (this.currentMapScale || 1.35)) };
    const baseDepth = 100 + Math.floor(ny);

    if (key === "lysandro" || key === "lisandro" || key === "darko" || key === "nargor") {
      if (key === "nargor" && Math.abs(spr.scaleX || 0) < 0.7) {
        spr.setScale(0.72);
      }
      if (portal.x < nx) spr.setFlipX(true);
      const baseScaleX = spr.scaleX;
      const baseScaleY = spr.scaleY;
      this.tweens.add({
        targets: spr,
        scaleY: baseScaleY * 1.045,
        scaleX: baseScaleX * 0.98,
        duration: 680,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut"
      });
    }

    if (key === "lysandro" || key === "lisandro") {
      const auraBack = this.add.ellipse(nx, ny - 18, 52, 56, 0x9333ea, 0.28).setDepth(baseDepth - 1);
      const auraRing = this.add.ellipse(nx, ny - 2, 46, 18, 0xc084fc, 0.42).setStrokeStyle(1.5, 0xe9d5ff, 0.85).setDepth(baseDepth - 1);
      this.tweens.add({
        targets: [auraBack, auraRing],
        alpha: { from: 0.25, to: 0.65 },
        scaleX: { from: 0.90, to: 1.16 },
        scaleY: { from: 0.90, to: 1.16 },
        duration: 950,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut"
      });
      this._pomarVisuals.push(auraBack, auraRing);
    }

    if (key === "darko") {
      const orbX = nx + (portal.x < nx ? -16 : 16);
      const orbY = ny - 28;
      const darkOrb = this.add.circle(orbX, orbY, 9, 0x1e1b4b, 0.92).setStrokeStyle(2, 0x9333ea, 0.95).setDepth(baseDepth + 3);
      this.tweens.add({
        targets: darkOrb,
        scale: { from: 0.82, to: 1.25 },
        alpha: { from: 0.75, to: 1 },
        duration: 500,
        yoyo: true,
        repeat: -1
      });
      this._pomarVisuals.push(darkOrb);

      const crowTimer = this.time.addEvent({
        delay: 1400,
        loop: true,
        callback: () => {
          if (this.currentMapId !== "pomarbranco" || !spr.active) return;
          const crow = this.add.graphics({ x: orbX, y: orbY }).setDepth(baseDepth + 6);
          crow.fillStyle(0x0f0a1a, 0.95);
          crow.lineStyle(1.5, 0x9333ea, 0.9);
          crow.beginPath();
          crow.moveTo(-10, 2);
          crow.lineTo(-3, -5);
          crow.lineTo(0, 0);
          crow.lineTo(3, -5);
          crow.lineTo(10, 2);
          crow.lineTo(0, 4);
          crow.closePath();
          crow.fillPath();
          crow.strokePath();

          this.tweens.add({
            targets: crow,
            x: portal.x,
            y: portal.y - 18 + (Math.random() * 18 - 9),
            scaleX: { from: 0.9, to: 1.2 },
            scaleY: { from: 0.9, to: 0.75 },
            alpha: { from: 1, to: 0.2 },
            duration: 900,
            ease: "Quad.easeIn",
            onComplete: () => crow.destroy()
          });
        }
      });
      this._pomarTimers.push(crowTimer);
    }

    if (key === "nargor") {
      const cracks = this.add.graphics({ x: nx, y: ny + 2 }).setDepth(baseDepth - 2);
      cracks.lineStyle(2, 0x38bdf8, 0.85);
      const rays = [
        [0, 0, -22, -8, -32, -2],
        [0, 0, 20, -6, 30, 3],
        [0, 0, -14, 10, -26, 15],
        [0, 0, 16, 9, 28, 13],
        [0, 0, 2, -13, -5, -20]
      ];
      for (const [x0, y0, x1, y1, x2, y2] of rays) {
        cracks.beginPath();
        cracks.moveTo(x0, y0);
        cracks.lineTo(x1, y1);
        cracks.lineTo(x2, y2);
        cracks.strokePath();
      }
      cracks.lineStyle(1, 0xe0f2fe, 0.7);
      cracks.strokeEllipse(0, 0, 48, 18);
      this.tweens.add({
        targets: cracks,
        alpha: { from: 0.65, to: 1 },
        duration: 1200,
        yoyo: true,
        repeat: -1
      });
      this._pomarVisuals.push(cracks);
    }
  }

  _ensureSafeZoneDomeTexture() {
    if (this.textures?.exists("vfx_safe_zone_dome")) return true;
    if (!this.textures?.addCanvas) return false;
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext("2d");
    const cx = 128;
    const cy = 128;
    const r = 120;

    // Interior quase invisível indo até borda sutil
    const grad = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
    grad.addColorStop(0, "rgba(215, 200, 145, 0.02)");
    grad.addColorStop(0.72, "rgba(215, 200, 145, 0.05)");
    grad.addColorStop(1, "rgba(215, 200, 145, 0.09)");
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();

    // Contorno externo fino em ouro-celeste translúcido
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(235, 212, 140, 0.42)";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Segundo anel interno muito sutil
    ctx.beginPath();
    ctx.arc(cx, cy, r - 6, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(170, 225, 235, 0.16)";
    ctx.lineWidth = 1;
    ctx.stroke();

    // Reflexo curvo sutil de domo na parte superior
    ctx.beginPath();
    ctx.arc(cx, cy, r - 10, -Math.PI * 0.80, -Math.PI * 0.20, false);
    ctx.strokeStyle = "rgba(255, 250, 230, 0.16)";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.stroke();

    this.textures.addCanvas("vfx_safe_zone_dome", c);
    return true;
  }

  _cleanupSafeZoneOverlays() {
    if (this._safeZoneVisuals) {
      for (const obj of this._safeZoneVisuals) {
        try { this.tweens?.killTweensOf?.(obj); } catch {}
        try { obj.destroy(); } catch {}
      }
    }
    this._safeZoneVisuals = [];
    if (this._safeZoneTextureKeys && this.textures) {
      for (const key of this._safeZoneTextureKeys) {
        try {
          if (this.textures.exists(key)) this.textures.remove(key);
        } catch {}
      }
    }
    this._safeZoneTextureKeys = [];
  }

  renderSafeZonesOverlay() {
    this._cleanupSafeZoneOverlays();
    if (!this.add || !this.textures?.addCanvas || !Array.isArray(this.safeZones) || this.safeZones.length === 0) return;

    // Agrupa tiles/retângulos contíguos de Safe Zone por BFS (1 cluster = 1 textura estática em canvas)
    const zones = this.safeZones.filter((z) => z && Number(z.width) > 0 && Number(z.height) > 0);
    if (zones.length === 0) return;

    const visited = new Uint8Array(zones.length);
    const touches = (a, b) => !(
      (a.x + a.width + 4) < b.x ||
      (b.x + b.width + 4) < a.x ||
      (a.y + a.height + 4) < b.y ||
      (b.y + b.height + 4) < a.y
    );

    const pad = 10;
    let clusterIdx = 0;

    for (let i = 0; i < zones.length; i++) {
      if (visited[i]) continue;
      visited[i] = 1;
      const queue = [i];
      const clusterZones = [zones[i]];
      let minX = zones[i].x;
      let minY = zones[i].y;
      let maxX = zones[i].x + zones[i].width;
      let maxY = zones[i].y + zones[i].height;

      while (queue.length > 0) {
        const curIdx = queue.shift();
        const cur = zones[curIdx];
        for (let j = 0; j < zones.length; j++) {
          if (visited[j]) continue;
          if (touches(cur, zones[j])) {
            visited[j] = 1;
            queue.push(j);
            clusterZones.push(zones[j]);
            minX = Math.min(minX, zones[j].x);
            minY = Math.min(minY, zones[j].y);
            maxX = Math.max(maxX, zones[j].x + zones[j].width);
            maxY = Math.max(maxY, zones[j].y + zones[j].height);
          }
        }
      }

      const tileW = Math.max(8, Math.min(...clusterZones.map((z) => Number(z.width) || 32)));
      const tileH = Math.max(8, Math.min(...clusterZones.map((z) => Number(z.height) || 32)));
      const cellSet = new Set();
      const cells = [];

      for (const z of clusterZones) {
        const gx0 = Math.round((z.x - minX) / tileW);
        const gy0 = Math.round((z.y - minY) / tileH);
        const spanX = Math.max(1, Math.round(z.width / tileW));
        const spanY = Math.max(1, Math.round(z.height / tileH));
        for (let dx = 0; dx < spanX; dx++) {
          for (let dy = 0; dy < spanY; dy++) {
            const gx = gx0 + dx;
            const gy = gy0 + dy;
            const key = `${gx},${gy}`;
            if (!cellSet.has(key)) {
              cellSet.add(key);
              cells.push([gx, gy]);
            }
          }
        }
      }

      const boxW = Math.max(1, Math.ceil(maxX - minX));
      const boxH = Math.max(1, Math.ceil(maxY - minY));
      const cw = boxW + pad * 2;
      const ch = boxH + pad * 2;

      const c = document.createElement("canvas");
      c.width = cw;
      c.height = ch;
      const ctx = c.getContext("2d");

      // 1. Preenchimento interno verde esmeralda translúcido somente nos tiles da Safe Zone (unidos sem grade)
      const grad = ctx.createRadialGradient(cw * 0.5, ch * 0.5, Math.min(cw, ch) * 0.08, cw * 0.5, ch * 0.5, Math.max(cw, ch) * 0.55);
      grad.addColorStop(0, "rgba(34, 197, 94, 0.14)");
      grad.addColorStop(0.75, "rgba(42, 204, 124, 0.19)");
      grad.addColorStop(1, "rgba(52, 211, 153, 0.24)");
      ctx.fillStyle = grad;

      const drawW = Math.ceil(tileW);
      const drawH = Math.ceil(tileH);
      for (const [gx, gy] of cells) {
        ctx.fillRect(pad + Math.floor(gx * tileW), pad + Math.floor(gy * tileH), drawW, drawH);
      }

      // 2. Leve arco superior de cúpula translúcida recortado dentro dos tiles da Safe Zone
      ctx.save();
      ctx.beginPath();
      for (const [gx, gy] of cells) {
        ctx.rect(pad + Math.floor(gx * tileW), pad + Math.floor(gy * tileH), drawW, drawH);
      }
      ctx.clip();
      ctx.beginPath();
      ctx.ellipse(cw * 0.5, pad + boxH * 0.12, boxW * 0.48, Math.max(12, boxH * 0.24), 0, Math.PI * 1.05, Math.PI * 1.95);
      ctx.strokeStyle = "rgba(167, 243, 208, 0.20)";
      ctx.lineWidth = 4;
      ctx.lineCap = "round";
      ctx.stroke();
      ctx.restore();

      // 3. Contorno externo contínuo (apenas arestas sem vizinho na Safe Zone)
      ctx.save();
      ctx.strokeStyle = "rgba(74, 222, 128, 0.72)";
      ctx.lineWidth = 2.5;
      ctx.lineCap = "round";
      ctx.shadowColor = "rgba(74, 222, 128, 0.65)";
      ctx.shadowBlur = 6;
      ctx.beginPath();
      for (const [gx, gy] of cells) {
        const x0 = pad + gx * tileW;
        const y0 = pad + gy * tileH;
        const x1 = x0 + tileW;
        const y1 = y0 + tileH;
        if (!cellSet.has(`${gx},${gy - 1}`)) { ctx.moveTo(x0, y0); ctx.lineTo(x1, y0); }
        if (!cellSet.has(`${gx},${gy + 1}`)) { ctx.moveTo(x0, y1); ctx.lineTo(x1, y1); }
        if (!cellSet.has(`${gx - 1},${gy}`)) { ctx.moveTo(x0, y0); ctx.lineTo(x0, y1); }
        if (!cellSet.has(`${gx + 1},${gy}`)) { ctx.moveTo(x1, y0); ctx.lineTo(x1, y1); }
      }
      ctx.stroke();
      ctx.restore();

      const texKey = `safe_zone_cluster_${this.currentMapId || "map"}_${clusterIdx++}_${Date.now()}`;
      this.textures.addCanvas(texKey, c);
      this._safeZoneTextureKeys.push(texKey);

      const domeImg = this.add.image(minX - pad, minY - pad, texKey);
      domeImg.setOrigin(0, 0);
      domeImg.setDepth(5);
      this._safeZoneVisuals.push(domeImg);
    }
  }

  isPointInSafeZone(worldX, worldY) {
    if (!Array.isArray(this.safeZones) || this.safeZones.length === 0) return false;
    for (const z of this.safeZones) {
      if (worldX >= z.x && worldX <= z.x + z.width && worldY >= z.y && worldY <= z.y + z.height) {
        return true;
      }
    }
    return false;
  }

  updateSafeZoneHud(worldX, worldY) {
    const inSafe = this.isPointInSafeZone(worldX, worldY);
    if (this._lastInSafeZone === inSafe) return;
    this._lastInSafeZone = inSafe;
    this.isAttacking = false;
    const badge = document.getElementById("hud-safezone-badge");
    if (badge) {
      badge.classList.toggle("hidden", !inSafe);
    }
  }

  handleMapLiveUpdated(data) {
    if (!data || !data.mapId || (this.currentMapId && data.mapId !== this.currentMapId)) return;
    console.log(`[MMO] map_live_updated recebido para '${data.mapId}' (v=${data.imageVersion || data.version || "?"})`);

    const mapScale = Number(data.mapScale || data.map_scale || this.currentMapScale || 1.0);
    this.currentMapScale = mapScale;

    const liveMapObj = {
      id: data.mapId,
      name: data.name || this.currentMapId,
      mapScale,
      map_scale: mapScale,
      nativeWidth: data.nativeWidth,
      nativeHeight: data.nativeHeight,
      collisions: Array.isArray(data.collisions) ? data.collisions : [],
      layers: data.layers || {},
      safeZones: Array.isArray(data.safeZones) ? data.safeZones : [],
      portals: Array.isArray(data.portals) ? data.portals : [],
      events: Array.isArray(data.events) ? data.events : [],
      spawns: Array.isArray(data.spawns) ? data.spawns : []
    };
    this.renderPomarBrancoPortal(liveMapObj, mapScale);

    // 1. Reconstrói colisão e atualiza overlay F9 se estiver aberto
    this.buildMapCollisionGrid(liveMapObj, mapScale);
    if (this.debugCollisionActive) {
      this.renderDebugCollisionOverlay();
    }

    // 2. Reconstrói Safe Zones e atualiza badge na HUD
    this._syncSafeZonesFromMap(liveMapObj, mapScale);
    this._lastInSafeZone = null;
    if (this.localPlayerSprite) {
      this.updateSafeZoneHud(this.localPlayerSprite.x, this.localPlayerSprite.y);
    }

    // 3. Atualiza eventos, NPCs e limpa sprites de monstros antigos (remove imediatamente entidades excluídas no /admin)
    if (this.monsters && this.monsters.size > 0) {
      for (const mon of this.monsters.values()) {
        if (mon.sprite) mon.sprite.destroy();
        if (mon.shadow) mon.shadow.destroy();
        if (mon.nameText) mon.nameText.destroy();
        if (mon.hpBarBg) mon.hpBarBg.destroy();
        if (mon.hpBarFill) mon.hpBarFill.destroy();
        if (mon.statusText) mon.statusText.destroy();
      }
      this.monsters.clear();
    }

    if (this.npcSprites && this.npcSprites.size > 0) {
      for (const npc of this.npcSprites.values()) {
        if (npc.iconTween) npc.iconTween.stop?.();
        if (npc.sprite) npc.sprite.destroy();
        if (npc.shadow) npc.shadow.destroy();
        if (npc.nameTag) npc.nameTag.destroy();
        if (npc.titleTag) npc.titleTag.destroy();
        if (npc.icon) npc.icon.destroy();
      }
      this.npcSprites.clear();
    }
    this.mapEvents = liveMapObj.events;
    if (Array.isArray(this.eventMarks)) {
      for (const m of this.eventMarks) {
        if (m && m.destroy) m.destroy();
      }
    }
    this.eventMarks = [];
    for (const ev of this.mapEvents) {
      if (!ev.isQuestGiver && !ev.showIndicator) continue;
      const rawX = ev.x > 100 ? ev.x : (ev.x * 32 + 16);
      const rawY = ev.y > 100 ? ev.y : (ev.y * 32 + 16 - 14);
      const ex = Math.round(rawX * mapScale);
      const ey = Math.round(rawY * mapScale);
      const mark = this.add.text(ex, ey, "!", {
        fontFamily: "Cinzel, serif",
        fontSize: "14px",
        fontStyle: "bold",
        color: "#f6e05e",
        stroke: "#000",
        strokeThickness: 3
      }).setOrigin(0.5).setDepth(22);
      this.eventMarks.push(mark);
    }
    this.setupNpcs(liveMapObj);

    // 4. Recarga real da textura HD no Phaser sem precisar de Ctrl+F5
    const incomingBase = String(data.imageUrl || data.bgImage || "").split("?")[0];
    const incomingVer = String(data.imageVersion || Date.now());
    if (incomingBase && (incomingVer !== this.currentMapImageVersion || incomingBase !== this.currentMapBaseImageUrl)) {
      const oldKey = this.currentMapBgKey;
      const newKey = `map_bg_${data.mapId}_v${incomingVer}`;
      const versionedUrl = `${incomingBase}?v=${incomingVer}`;

      if (this.textures.exists(newKey)) {
        this.textures.remove(newKey);
      }

      this.load.image(newKey, versionedUrl);
      this.load.once("complete", () => {
        if (!this.textures.exists(newKey)) return;
        // Remove sprites de fundo antigos (depth === 0)
        if (Array.isArray(this.mapTileLayers)) {
          for (let i = this.mapTileLayers.length - 1; i >= 0; i--) {
            const layer = this.mapTileLayers[i];
            if (layer && layer.depth === 0) {
              if (layer.destroy) layer.destroy();
              this.mapTileLayers.splice(i, 1);
            }
          }
        }
        // Limpa textura anterior da memória
        if (oldKey && oldKey !== newKey && this.textures.exists(oldKey)) {
          this.textures.remove(oldKey);
        }
        this.currentMapImageVersion = incomingVer;
        this.currentMapBaseImageUrl = incomingBase;
        this.currentMapBgKey = newKey;
        this._renderParallaxLayer(newKey, versionedUrl, 0, mapScale);
      });
      this.load.start();
    }
  }

  buildMapCollisionGrid(map, mapScale = 1.0) {
    if (!map) return;
    const isVizima = map.id === "vizima";
    const { baseW, baseH } = this._resolveNativeMapDims(map);
    let initWPx = Math.round(baseW * mapScale);
    let initHPx = Math.round(baseH * mapScale);
    let tileW = Math.ceil(initWPx / 32);
    let tileH = Math.ceil(initHPx / 32);

    this.collisionGridWidth = tileW;
    this.collisionGridHeight = tileH;

    if (isVizima) {
      const collData = this.cache?.json?.get("vizima_collision");
      this.collisionGrid = collData?.collisions || null;
      return;
    }

    const grid = new Array(tileW * tileH).fill(0);
    const mapBoxes = map.collisions || map.data?.collisions || [];
    const layerColl = map.layers?.collision || map.data?.layers?.collision || map.data?.collision || [];

    // 1. Camada de colisão pintada no editor de mapas
    if (Array.isArray(layerColl) && layerColl.length > 0) {
      const srcTileW = (map.data?.width && map.data.width < 200) ? map.data.width : ((map.width && map.width < 200) ? map.width : Math.round(baseW / 32));
      const srcTileH = (map.data?.height && map.data.height < 200) ? map.data.height : ((map.height && map.height < 200) ? map.height : Math.round(baseH / 32));
      for (let ty = 0; ty < tileH; ty++) {
        for (let tx = 0; tx < tileW; tx++) {
          const srcX = Math.min(srcTileW - 1, Math.floor(tx / mapScale));
          const srcY = Math.min(srcTileH - 1, Math.floor(ty / mapScale));
          if (layerColl[srcY * srcTileW + srcX] === 1) {
            grid[ty * tileW + tx] = 1;
          }
        }
      }
    }

    // 2. Caixas de colisão delineadas no mapa
    if (Array.isArray(mapBoxes) && mapBoxes.length > 0) {
      for (const box of mapBoxes) {
        const bw = (box.w !== undefined ? box.w : (box.width !== undefined ? box.width : 32)) * mapScale;
        const bh = (box.h !== undefined ? box.h : (box.height !== undefined ? box.height : 32)) * mapScale;
        const bx = box.x * mapScale;
        const by = box.y * mapScale;
        const minTx = Math.max(0, Math.floor(bx / 32));
        const maxTx = Math.min(tileW - 1, Math.floor((bx + bw) / 32));
        const minTy = Math.max(0, Math.floor(by / 32));
        const maxTy = Math.min(tileH - 1, Math.floor((by + bh) / 32));
        for (let ty = minTy; ty <= maxTy; ty++) {
          for (let tx = minTx; tx <= maxTx; tx++) {
            grid[ty * tileW + tx] = 1;
          }
        }
      }
    }

    this.collisionGrid = grid;
  }

  _hasValidTexture(key) {
    if (!key || !this.textures?.exists(key)) return false;
    const tex = this.textures.get(key);
    if (!tex || tex.key === "__MISSING") return false;
    const w = tex.source?.[0]?.width || tex.getSourceImage?.()?.width || 0;
    return w > 0;
  }

  async _awaitPhaserLoad(totalQueued = 1, label = "Carregando cenário...") {
    this._lastLoadFailures = [];
    if (totalQueued <= 0 && this.load.list.size === 0) {
      if (window.WitcherLoading) {
        window.WitcherLoading.progress(this.isMapTransitioning ? 85 : 100);
      }
      return;
    }
    const denom = Math.max(1, totalQueued || this.load.list.size || 1);
    const failedFiles = [];
    await new Promise((resolve) => {
      let finished = false;
      const onProgress = (v) => {
        if (window.WitcherLoading) {
          const pct = this.isMapTransitioning ? Math.round(30 + v * 55) : Math.round(v * 100);
          const doneCount = Math.min(denom, Math.round(v * denom));
          window.WitcherLoading.progress(pct);
          window.WitcherLoading.setText(null, `Carregando cenário e criaturas (${doneCount}/${denom} arquivos)...`);
        }
      };
      const onError = (file) => {
        const key = file?.key || "?";
        failedFiles.push(key);
        console.error(`[MapLoader] Erro ao carregar asset (404/rede): ${key} -> ${file?.src || "?"}`);
      };
      const done = () => {
        if (finished) return;
        finished = true;
        this._lastLoadFailures = failedFiles;
        clearTimeout(safetyTimer);
        this.load.off("progress", onProgress);
        this.load.off("loaderror", onError);
        this.load.off("complete", done);
        resolve();
      };
      const safetyTimer = setTimeout(() => {
        console.warn(`[MapLoader] Timeout de segurança (5000ms) em _awaitPhaserLoad (${label}). Prosseguindo.`);
        done();
      }, 5000);
      this.load.on("progress", onProgress);
      this.load.on("loaderror", onError);
      this.load.once("complete", done);
      this.load.start();
    });
  }

  async loadMapAssets(map) {
    if (!map || !this.load) return;
    if (this.load.isLoading()) {
      await new Promise((r) => this.load.once("complete", r));
    }
    const isVizima = map.id === "vizima";
    const spriteKeys = new Set();

    // 1. Coleta sprite_keys enviados pelo servidor (monstros ativos, NPCs e jogadores no mapa)
    if (Array.isArray(map.requiredSprites)) {
      for (const k of map.requiredSprites) {
        if (k && typeof k === "string") spriteKeys.add(k.trim());
      }
    }

    // 2. Coleta spawns do próprio JSON do mapa (NPCs e monstros)
    const mapSpawns = map.spawns || map.data?.spawns || [];
    for (const sp of mapSpawns) {
      if (!sp) continue;
      if (sp.sprite) spriteKeys.add(String(sp.sprite).trim());
      if (sp.npcId) spriteKeys.add(String(sp.npcId).trim());
      if (sp.monsterId) spriteKeys.add(String(sp.monsterId).trim());
    }

    // 3. Jogador local + jogadores/monstros já em cache de AOI + baú se existir no manifesto
    if (this.localPlayer?.sprite) spriteKeys.add(String(this.localPlayer.sprite).trim());
    if (this._worldPlayersCache) {
      for (const p of this._worldPlayersCache.values()) {
        if (p?.sprite) spriteKeys.add(String(p.sprite).trim());
      }
    }
    if (this._worldMonstersCache) {
      for (const m of this._worldMonstersCache.values()) {
        if (m?.sprite) spriteKeys.add(String(m.sprite).trim());
      }
    }
    if (window.SPRITES_MANIFEST?.bau) spriteKeys.add("bau");
    if (window.SPRITES_MANIFEST?.chest) spriteKeys.add("chest");

    // 4. Resolve fundo do mapa (bgImage)
    let bgUrl = map.bgImage || map.data?.bgImage || map.backgroundImage || map.data?.backgroundImage || map.imageUrl || (isVizima && this.textures.exists("vizima_full_map") ? "vizima_full_map" : null);
    if (map.id === "kaer_morhen" && !bgUrl) bgUrl = "/assets/maps/kaerm.jpeg";
    if (map.id === "vizima" && !bgUrl) bgUrl = "/assets/maps/vizima_full.png";
    if (map.id === "ilhatarrafa" && !bgUrl) bgUrl = "/assets/maps/ilhatarrafa.png";
    if (map.id === "pomarbranco" && !bgUrl) bgUrl = "/assets/maps/pomarbranco.png";
    if (map.id === "encruzilhadadopomar" && !bgUrl) bgUrl = "/assets/maps/encruzilhadadopomar.png";
    if (bgUrl && !bgUrl.startsWith("/") && !bgUrl.startsWith("data:") && !bgUrl.startsWith("http") && bgUrl !== "vizima_full_map") {
      bgUrl = "/assets/maps/" + bgUrl;
    }

    let queued = 0;
    const loadedSpriteKeys = [];

    if (bgUrl && bgUrl !== "vizima_full_map" && !String(bgUrl).startsWith("data:")) {
      const baseBgUrl = String(bgUrl).split("?")[0];
      const imgVer = map.imageVersion || map.image_version || map.data?.image_version || (String(bgUrl).includes("?v=") ? String(bgUrl).split("?v=")[1] : "");
      const finalBgUrl = imgVer ? `${baseBgUrl}?v=${imgVer}` : baseBgUrl;
      const bgKey = isVizima ? "vizima_full_map" : `map_bg_${map.id}${imgVer ? `_v${imgVer}` : ""}`;
      if (!isVizima) {
        if (!this._loadedMapTextureKeys) this._loadedMapTextureKeys = new Set();
        for (const oldKey of Array.from(this._loadedMapTextureKeys)) {
          if (oldKey.startsWith(`map_bg_${map.id}`) && oldKey !== bgKey) {
            if (this.textures.exists(oldKey)) this.textures.remove(oldKey);
            this._loadedMapTextureKeys.delete(oldKey);
          }
        }
        this._loadedMapTextureKeys.add(bgKey);
      }
      if (!this._hasValidTexture(bgKey)) {
        if (this.textures.exists(bgKey)) this.textures.remove(bgKey);
        this.load.image(bgKey, finalBgUrl);
        queued++;
      }
    }

    const manifest = window.SPRITES_MANIFEST || {};
    for (const rawKey of spriteKeys) {
      if (!rawKey) continue;
      const meta = manifest[rawKey];
      if (!meta || !meta.url) continue;
      if (this._loadSheetOnce(rawKey, meta)) {
        queued++;
      }
      loadedSpriteKeys.push(rawKey);
    }

    await this._awaitPhaserLoad(queued, "Carregando mapa e sprites");

    // 5. Repara fatiamento se necessário, ativa mipmaps e registra animações antes de spawnar entidades
    for (const k of loadedSpriteKeys) {
      if (manifest[k]) this._repairSpriteSheetIfNeeded(k, manifest[k]);
      if (this.isSlicedSpriteReady(k)) {
        if (window.enableHeroMipmap) window.enableHeroMipmap(k);
        this.ensureHeroAnimations(k);
      }
    }
  }

  async loadAndRenderMap(mapData, { keepLoadingOpen = false } = {}) {
    if (!mapData) return false;
    const token = (this._mapLoadToken = (this._mapLoadToken || 0) + 1);
    this._isLoadingMapAssets = true;
    let ok = false;
    if (this.localPlayerSprite) this.localPlayerSprite.setVisible(false);
    if (!keepLoadingOpen && window.WitcherLoading) {
      window.WitcherLoading.show({
        title: `Carregando ${mapData.name || "Mapa"}...`,
        subtitle: "Carregando cenário, NPCs e criaturas...",
        failsafeMs: 5000
      });
    }
    try {
      const built = await Promise.race([
        this.buildMapFromData(mapData, token),
        new Promise((resolve) => setTimeout(() => {
          console.warn(`[MapLoader] Timeout de segurança (5000ms) ao renderizar mapa ${mapData.id || "?"}.`);
          resolve(true);
        }, 5000))
      ]);
      if (!built || token !== this._mapLoadToken) return false;
      if (!keepLoadingOpen) {
        await new Promise((r) => requestAnimationFrame(r));
        if (token !== this._mapLoadToken) return false;
      }
      ok = true;
      return true;
    } finally {
      if (this.localPlayerSprite) this.localPlayerSprite.setVisible(true);
      if (token === this._mapLoadToken && (!keepLoadingOpen || !ok)) {
        this._isLoadingMapAssets = false;
        if (window.WitcherLoading) {
          window.WitcherLoading.progress(100);
          window.WitcherLoading.hide();
        }
      }
    }
  }

  async buildMapFromData(map, token = null) {
    this._isLoadingMapAssets = true;
    // 0. Destrói os objetos/imagens do mapa anterior ANTES de remover suas texturas (evita crash glTexture null no render loop!)
    if (this.mapTileLayers) {
      for (const t of this.mapTileLayers) {
        if (t && t.destroy) t.destroy();
      }
    }
    this.mapTileLayers = [];
    this._cleanupOldMapTextures(map.id);
    this._buildingMapId = map.id;

    // 0.5. Pré-carrega TODOS os assets reais deste mapa (fundo + monstros + NPCs + jogadores) antes de renderizar
    await this.loadMapAssets(map);
    if (token !== null && token !== this._mapLoadToken) return false;

    // Atualiza dinamicamente o título do minimapa de acordo com o mapa atual
    const regionElem = document.getElementById("minimap-region");
    if (regionElem && map && map.name) {
      let displayName = map.name.trim().toUpperCase();
      if (map.id === "vizima" && !displayName.includes("CAPITAL")) {
        displayName = "VIZIMA — CAPITAL REAL";
      }
      regionElem.textContent = displayName;
      if (displayName.length > 22) {
        regionElem.style.fontSize = "0.58rem";
      } else if (displayName.length > 15) {
        regionElem.style.fontSize = "0.64rem";
      } else {
        regionElem.style.fontSize = "0.72rem";
      }
    }

    const isVizima = map.id === "vizima";
    const mapScale = Number(map.map_scale || map.mapScale || map.data?.map_scale) || 1.0;
    const { baseW, baseH } = this._resolveNativeMapDims(map);
    let initWPx = Math.round(baseW * mapScale);
    let initHPx = Math.round(baseH * mapScale);
    let tileW = Math.ceil(initWPx / 32);
    let tileH = Math.ceil(initHPx / 32);
    const w = tileW;
    const h = tileH;

    this.mapEvents = map.events || [];
    this._syncSafeZonesFromMap(map, mapScale);
    this._lastInSafeZone = null;
    this.currentMapId = map.id;
    window.witcherUI?.syncAdmTestArenaHud?.(map.id);
    window.witcherUI?.syncPvpDuelHudForMap?.(map.id);
    this.renderPomarBrancoPortal(map, mapScale);
    this.renderMapGatherables(map, mapScale);
    this.currentMapScale = mapScale;
    this.currentMapWidth = tileW;
    this.currentMapHeight = tileH;
    this.collisionGridWidth = tileW;
    this.collisionGridHeight = tileH;

    // 0. Música Ambiente (BGM) do Mapa: Pomar Branco -> vilarejoprincipal.ogg, demais -> battle.ogg
    if (window.WitcherAudio) {
      window.WitcherAudio.playMapBgm(map.id);
    } else {
      const bgmTrack = map.bgm_url || map.bgm || map.data?.bgm_url || map.data?.bgm;
      this.playBgm(bgmTrack);
    }

    this.mapWidthPx = initWPx;
    this.mapHeightPx = initHPx;

    // Constrói malha de colisão unificada (caixas delineadas + camadas pintadas no editor)
    this.buildMapCollisionGrid(map, mapScale);

    // 1. Arquitetura Híbrida de Mapas: "parallax" (default) ou "tilemap"
    const renderMode = map.renderMode || map.data?.renderMode || (
      (map.tilemapData || map.tilemapUrl) ? "tilemap" : "parallax"
    );

    // MODO TILEMAP (Tiled JSON / LDtk)
    if (renderMode === "tilemap" && (map.tilemapData || map.tilemapUrl)) {
      const tilemapKey = `tiled_map_${map.id}`;
      const isBq = map.tilesetId === "bq_tilesheet";
      const tilesetKey = isBq ? "bq_tiles" : ((map.tilesetId === "witcher_base") ? "witcher_base_img" : "vizima_base_img");

      const buildTiled = () => {
        try {
          const tmap = this.make.tilemap({ key: tilemapKey });
          const tileset = tmap.addTilesetImage(map.tilesetName || "tileset", tilesetKey, 32, 32);
          if (tileset) {
            const groundL = tmap.createLayer("Ground", tileset, 0, 0)?.setDepth(1);
            if (groundL) this.mapTileLayers.push(groundL);
            const decorL = tmap.createLayer("Decor", tileset, 0, 0)?.setDepth(3);
            if (decorL) this.mapTileLayers.push(decorL);
            // Telhados / copas com depth: 50000 garantido acima de qualquer entidade
            const overL = tmap.createLayer("Overlay", tileset, 0, 0)?.setDepth(50000);
            if (overL) this.mapTileLayers.push(overL);

            // Extrai camada de colisão do Tiled para grade 32x32
            const collL = tmap.getLayer("Collision");
            if (collL && collL.data) {
              const grid = [];
              for (let y = 0; y < tmap.height; y++) {
                for (let x = 0; x < tmap.width; x++) {
                  const tile = collL.data[y]?.[x];
                  grid.push((tile && tile.index > 0) ? 1 : 0);
                }
              }
              this.collisionGrid = grid;
            }
          }
        } catch (tErr) {
          console.warn("[Tilemap Mode] Aviso ao renderizar Tiled JSON:", tErr);
        }
      };

      if (map.tilemapData) {
        if (!this.cache.tilemap.has(tilemapKey)) {
          this.cache.tilemap.add(tilemapKey, { format: 1, data: map.tilemapData });
        }
        buildTiled();
      } else if (map.tilemapUrl) {
        await new Promise((resolve) => {
          let settled = false;
          const done = () => {
            if (settled) return;
            settled = true;
            resolve();
          };
          const timer = setTimeout(done, 10000);
          this.load.once(`filecomplete-tilemapJSON-${tilemapKey}`, () => {
            clearTimeout(timer);
            buildTiled();
            done();
          });
          this.load.once("loaderror", (fileObj) => {
            if (fileObj?.key === tilemapKey) {
              clearTimeout(timer);
              done();
            }
          });
          this.load.tilemapTiledJSON(tilemapKey, map.tilemapUrl);
          this.load.start();
        });
      }
    }

    // MODO PARALLAX (HD Background + Overlay de Telhados + Chunks seguros se > 2048px)
    // Prioriza sempre bgImage (que recebe o retoque/versão mais recente) sobre backgroundImage
    let bgUrl = map.bgImage || map.data?.bgImage || map.backgroundImage || map.data?.backgroundImage || map.imageUrl || (isVizima && this.textures.exists("vizima_full_map") ? "vizima_full_map" : null);
    if (map.id === "kaer_morhen" && !bgUrl) bgUrl = "/assets/maps/kaerm.jpeg";
    if (map.id === "vizima" && !bgUrl) bgUrl = "/assets/maps/vizima_full.png";
    if (map.id === "ilhatarrafa" && !bgUrl) bgUrl = "/assets/maps/ilhatarrafa.png";
    if (map.id === "pomarbranco" && !bgUrl) bgUrl = "/assets/maps/pomarbranco.png";
    if (map.id === "encruzilhadadopomar" && !bgUrl) bgUrl = "/assets/maps/encruzilhadadopomar.png";
    if (bgUrl && !bgUrl.startsWith("/") && !bgUrl.startsWith("data:") && !bgUrl.startsWith("http") && bgUrl !== "vizima_full_map") {
      bgUrl = "/assets/maps/" + bgUrl;
    }

    let parallaxOk = !bgUrl;
    let parallaxPromise = Promise.resolve();
    if (bgUrl) {
      const baseBgUrl = String(bgUrl).split("?")[0];
      const imgVer = map.imageVersion || map.image_version || map.data?.image_version || (String(bgUrl).includes("?v=") ? String(bgUrl).split("?v=")[1] : "");
      const finalBgUrl = (imgVer && bgUrl !== "vizima_full_map" && !String(bgUrl).startsWith("data:")) ? `${baseBgUrl}?v=${imgVer}` : bgUrl;
      const bgKey = isVizima ? "vizima_full_map" : `map_bg_${map.id}${imgVer ? `_v${imgVer}` : ""}`;
      this.currentMapImageVersion = String(imgVer || "");
      this.currentMapBaseImageUrl = baseBgUrl;
      this.currentMapBgKey = bgKey;
      parallaxPromise = this._renderParallaxLayer(bgKey, finalBgUrl, -1000, mapScale, token).then((dims) => {
        if (dims && dims.width > 0 && dims.height > 0) {
          parallaxOk = true;
          this.updateMapBounds(Math.max(initWPx, dims.width), Math.max(initHPx, dims.height));
        }
      });
    }

    // Camadas em Tiles legadas (Renderizadas apenas se houver tiles > 0 ou sem Parallax)
    const isBq = map.tilesetId === "bq_tilesheet";
    const tilesetKey = isBq ? "bq_tiles" : ((map.tilesetId === "witcher_base") ? "witcher_base_img" : "vizima_base_img");

    if (map.layers) {
      // Camada de Chão / Piso (Ground): renderiza todos se não houver Parallax, ou pisos sobrepostos (> 0) se houver Parallax
      if (map.layers.ground) {
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const idx = y * w + x;
            const tileIdx = map.layers.ground[idx];
            const shouldRender = bgUrl ? (tileIdx && tileIdx > 0) : (tileIdx !== undefined && tileIdx >= 0);
            if (shouldRender) {
              const tileImg = this.add.image(x * 32, y * 32, tilesetKey, tileIdx).setOrigin(0).setDepth(1);
              this.mapTileLayers.push(tileImg);
            }
          }
        }
      }

      // Decor layer: se houver parallax, ignora tiles <= 0
      if (map.layers.decor) {
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const idx = y * w + x;
            const decorIdx = map.layers.decor[idx];
            const shouldRender = bgUrl ? (decorIdx && decorIdx > 0) : (decorIdx !== undefined && decorIdx >= 0);
            if (shouldRender) {
              const decorImg = this.add.image(x * 32, y * 32, tilesetKey, decorIdx).setOrigin(0).setDepth(3);
              this.mapTileLayers.push(decorImg);
            }
          }
        }
      }

      // Over layer: se houver parallax, ignora tiles <= 0
      if (map.layers.over) {
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const idx = y * w + x;
            const overIdx = map.layers.over[idx];
            const shouldRender = bgUrl ? (overIdx && overIdx > 0) : (overIdx !== undefined && overIdx >= 0);
            if (shouldRender) {
              const overImg = this.add.image(x * 32, y * 32, tilesetKey, overIdx).setOrigin(0).setDepth(50000);
              this.mapTileLayers.push(overImg);
            }
          }
        }
      }
    }

    this.updateMapBounds(this.mapWidthPx || (w * 32), this.mapHeightPx || (h * 32));

    // Reativa o acompanhamento suave da câmera no jogador e calibra o zoom padrão
    if (this.localPlayerSprite) {
      this.cameras.main.startFollow(this.localPlayerSprite, false, 0.1, 0.1);
      this.cameras.main.setFollowOffset(0, -35);
      this.cameras.main.setDeadzone(30, 24);
    }

    const isTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
    const isMobile = window.innerWidth <= 920 || window.innerHeight <= 500 || isTouch;
    const defaultZoom = isMobile ? 1.25 : 1.4;
    if (this.setGameZoom) {
      this.setGameZoom(defaultZoom, false);
    } else {
      this.cameras.main.setZoom(defaultZoom);
      this.currentZoom = defaultZoom;
    }

    // Indicador visual sobre eventos especiais / quests (não polui monstros nem triggers de fundo)
    if (this.eventMarks) {
      for (const m of this.eventMarks) {
        if (m && m.destroy) m.destroy();
      }
    }
    this.eventMarks = [];
    for (const ev of this.mapEvents) {
      if (!ev.isQuestGiver && !ev.showIndicator) continue;
      const rawX = ev.x > 100 ? ev.x : (ev.x * 32 + 16);
      const rawY = ev.y > 100 ? ev.y : (ev.y * 32 + 16 - 14);
      const ex = Math.round(rawX * mapScale);
      const ey = Math.round(rawY * mapScale);
      const mark = this.add.text(ex, ey, "!", {
        fontFamily: "Cinzel, serif",
        fontSize: "14px",
        fontStyle: "bold",
        color: "#f6e05e",
        stroke: "#000",
        strokeThickness: 3
      }).setOrigin(0.5).setDepth(22);
      this.eventMarks.push(mark);

      this.tweens.add({
        targets: mark,
        y: ey - 5,
        duration: 700,
        yoyo: true,
        repeat: -1
      });
    }

    // Aguarda fundo parallax ficar 100% montado antes de liberar NPCs e entidades do mundo
    await parallaxPromise;
    if (!parallaxOk) return false;
    if (token !== null && token !== this._mapLoadToken) return false;

    // Prompt 2: Brilho Quente Suave (Glow Alaranjado) nas Janelas Iluminadas das Casas
    this.setupWindowGlows(isVizima);

    // Renderização e Interatividade de NPCs (Gaunter O'Dimm e outros) já com texturas prontas
    this.setupNpcs(map);

    // Libera renderização de entidades e aplica imediatamente o último estado de mundo recebido durante o loading
    this._isLoadingMapAssets = false;
    if (this._pendingWorldData) {
      const pending = this._pendingWorldData;
      this._pendingWorldData = null;
      this.handleWorldUpdate(pending);
    }
    return true;
  }

  setupNpcs(map) {
    if (!this.npcSprites) {
      this.npcSprites = new Map();
    } else {
      for (const [id, npc] of this.npcSprites.entries()) {
        if (npc.sprite) npc.sprite.destroy();
        if (npc.shadow) npc.shadow.destroy();
        if (npc.nameTag) npc.nameTag.destroy();
        if (npc.titleTag) npc.titleTag.destroy();
        if (npc.icon) npc.icon.destroy();
      }
      this.npcSprites.clear();
    }

    if (!map || (map.id && this.currentMapId && map.id !== this.currentMapId)) return;
    const mapSpawns = map.spawns || map.data?.spawns || [];
    const npcSpawns = mapSpawns.filter((sp) => {
      if (sp.type !== "npc" && !sp.npcId) return false;
      const nid = String(sp.npcId || sp.id || "").toLowerCase();
      const spr = String(sp.sprite || "").toLowerCase();
      const nm = String(sp.name || "").toLowerCase();
      if ((nid.includes("trevor") || spr.includes("trevor") || nm.includes("trevor")) && map.id !== "pomarbranco") return false;
      return true;
    });

    const mapScale = Number(map.map_scale || map.mapScale || map.data?.map_scale) || 1.0;
    for (const n of npcSpawns) {
      const rawX = n.tileX !== undefined ? (n.tileX * 32 + 16) : (n.x > 100 ? n.x : (n.x * 32 + 16));
      const rawY = n.tileY !== undefined ? (n.tileY * 32 + 16) : (n.y > 100 ? n.y : (n.y * 32 + 16));
      const nx = Math.round(rawX * mapScale);
      const ny = Math.round(rawY * mapScale);
      const spriteKey = n.sprite || n.npcId || "gaunter";
      const rawCustomScale = Number(n.visualScale ?? n.scale);
      const customScaleMult = (Number.isFinite(rawCustomScale) && rawCustomScale >= 0.5 && rawCustomScale <= 5.0) ? rawCustomScale : 1.0;
      const npcScale = this.getNormalizedHumanScale(spriteKey) * customScaleMult;
      const depth = 100 + Math.floor(ny);

      if (window.enableHeroMipmap) window.enableHeroMipmap(spriteKey);

      // Sprite do NPC com âncora exata nos pés + lazy-load automático se o sprite não veio no BootScene (evita NPC invisível e hitbox 1x1!)
      const npcTexReady = this.isSlicedSpriteReady(spriteKey);
      const spr = this.add.sprite(nx, ny, npcTexReady ? spriteKey : "__placeholder_sprite", 0).setOrigin(0.5, 1).setScale(npcScale).setDepth(depth).setAlpha(1).setVisible(true);
      spr._customScaleMult = customScaleMult;
      spr._isWorldEntity = true;
      if (npcTexReady) {
        const neutralFrame = this.getNeutralFrame(spriteKey, n.facing || "down");
        spr.setFrame(neutralFrame);
        spr.setInteractive({ useHandCursor: true });
      } else {
        // Hitbox generosa enquanto a spritesheet carrega (evita hitbox 1x1 do placeholder!)
        spr.setInteractive(new Phaser.Geom.Rectangle(-24, -56, 48, 60), Phaser.Geom.Rectangle.Contains);
        if (spr.input) spr.input.cursor = "pointer";
      }

      const initH = npcTexReady ? spr.displayHeight : 48;
      const initW = npcTexReady ? spr.displayWidth : 34;

      // Sombra oval realista sob os pés dimensionada proporcionalmente
      const shadowW = Math.round(Math.max(22, initW * 0.48));
      const shadowH = Math.round(Math.max(8, shadowW * 0.34));
      const shadow = this.add.ellipse(nx, ny, shadowW, shadowH, 0x000000, 0.35).setDepth(depth - 1);
      shadow._isWorldEntity = true;

      // Placa de Nome
      const nameTag = this.add.text(nx, ny - initH - 16, n.name || "NPC", {
        fontFamily: '"Cinzel", "MedievalSharp", Georgia, serif',
        fontSize: "11px",
        fontStyle: "bold",
        color: "#ffffff",
        stroke: "#000000",
        strokeThickness: 3,
        resolution: 3
      }).setOrigin(0.5).setDepth(depth + 1);
      nameTag._isWorldEntity = true;

      // Subtítulo dourado
      let titleTag = null;
      if (n.title) {
        titleTag = this.add.text(nx, ny - initH - 4, `« ${n.title} »`, {
          fontFamily: '"Cinzel", "MedievalSharp", Georgia, serif',
          fontSize: "9px",
          fontStyle: "italic",
          color: "#ecc94b",
          stroke: "#000000",
          strokeThickness: 2,
          resolution: 3
        }).setOrigin(0.5).setDepth(depth + 1);
        titleTag._isWorldEntity = true;
      }

      // Ícone animado "💬" sobre a cabeça
      const icon = this.add.text(nx, ny - initH - (n.title ? 28 : 26), "💬", {
        fontSize: "14px"
      }).setOrigin(0.5).setDepth(depth + 2);
      icon._isWorldEntity = true;

      const iconTween = this.tweens.add({
        targets: icon,
        y: icon.y - 4,
        duration: 800,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut"
      });

      const openDialog = (pointer, localX, localY, event) => {
        event?.stopPropagation?.();
        pointer?.event?.stopPropagation?.();
        this._entityClickHandledAt = performance.now();
        if (this._hasOpenHtmlModal()) return;
        if (npcEntry.localHidden) return;
        const nowClick = Date.now();
        if (nowClick - (this._lastNpcClickMs || 0) < 220) return;
        this._lastNpcClickMs = nowClick;
        this.openNpcConversation(n);
      };

      spr.on("pointerdown", openDialog);
      nameTag.setInteractive({ useHandCursor: true }).on("pointerdown", openDialog);
      icon.setInteractive({ useHandCursor: true }).on("pointerdown", openDialog);

      if (!npcTexReady) {
        const meta = window.SPRITES_MANIFEST?.[spriteKey];
        if (meta && meta.url && this.load) {
          const fw = meta.frameWidth || (meta.cols === 3 ? 48 : 32);
          const fh = meta.frameHeight || 48;
          const expectedMapId = map.id;
          this.load.spritesheet(spriteKey, `${meta.url}?v=${this._assetVer(meta)}`, { frameWidth: fw, frameHeight: fh });
          this.load.once(`filecomplete-spritesheet-${spriteKey}`, () => {
            this._repairSpriteSheetIfNeeded(spriteKey, meta);
            if (this.currentMapId !== expectedMapId || !spr || !spr.active || !spr.scene) return;
            if ((String(n.npcId || n.id || "").toLowerCase().includes("trevor") || String(spriteKey).toLowerCase().includes("trevor")) && this.currentMapId !== "pomarbranco") {
              spr.destroy();
              shadow?.destroy?.();
              nameTag?.destroy?.();
              titleTag?.destroy?.();
              icon?.destroy?.();
              return;
            }
            this._humanContentHeightCache?.delete(spriteKey);
            const nf = this.getNeutralFrame(spriteKey, n.facing || "down");
            spr.setTexture(spriteKey, nf);
            spr.setScale(this.getNormalizedHumanScale(spriteKey) * (spr._customScaleMult || 1.0));
            spr.setOrigin(0.5, 1);
            spr.setVisible(true);
            // Recria a hitArea real baseada na textura carregada (corrige NPCs sem clique!)
            spr.removeInteractive();
            spr.setInteractive({ useHandCursor: true });
            const hNow = spr.displayHeight || 48;
            if (nameTag?.active) nameTag.setY(ny - hNow - 16);
            if (titleTag?.active) titleTag.setY(ny - hNow - 4);
            if (icon?.active) icon.setY(ny - hNow - (n.title ? 28 : 26));
          });
          this.load.start();
        }
      }

      const npcId = n.id || n.npcId;
      this._attachPomarNpcSpecialFx(n.sprite || npcId, spr, nx, ny);
      const npcEntry = {
        sprite: spr,
        shadow: shadow,
        nameTag: nameTag,
        titleTag: titleTag,
        icon: icon,
        iconTween: iconTween,
        openDialog: openDialog,
        localHidden: false,
        data: n
      };
      this.npcSprites.set(npcId, npcEntry);
    }

    this.updateNpcQuestIndicators(this.npcQuestIndicators || {});
    this.socket?.emit("quest_sync");
  }

  setNpcLocalHidden(npcKeyOrId, hidden) {
    if (!this.npcSprites) return;
    const keyLower = String(npcKeyOrId || "").toLowerCase();
    for (const [id, npc] of this.npcSprites.entries()) {
      const sprKey = String(npc.data?.sprite || npc.data?.npcId || id || "").toLowerCase();
      if (String(id).toLowerCase() === keyLower || sprKey === keyLower) {
        npc.localHidden = Boolean(hidden);
        if (npc.sprite) {
          npc.sprite.setVisible(!hidden);
          if (hidden) npc.sprite.disableInteractive();
          else npc.sprite.setInteractive({ useHandCursor: true });
        }
        if (npc.shadow) npc.shadow.setVisible(!hidden);
        if (npc.nameTag) npc.nameTag.setVisible(!hidden);
        if (npc.titleTag) npc.titleTag.setVisible(!hidden);
        if (npc.icon) npc.icon.setVisible(!hidden);
      }
    }
  }

  updateNpcQuestIndicators(indicators = {}) {
    if (!this.npcSprites) return;
    const SECRET_QUEST_NPCS = new Set([
      "morvim", "magnus", "lucius", "eliah", "diana", "ursulla",
      "trevor", "altair", "sigrith", "lucian", "lysandro", "darko", "nargor"
    ]);
    for (const [id, npc] of this.npcSprites.entries()) {
      const icon = npc.icon;
      const spr = npc.sprite;
      if (!icon || !spr) continue;
      const npcKey = String(npc.data?.id || npc.data?.npcId || id || "").toLowerCase().replace(/^npc_/, "");
      const sprKey = String(npc.data?.sprite || npcKey).toLowerCase();
      const isSecretNpc = SECRET_QUEST_NPCS.has(npcKey) || SECRET_QUEST_NPCS.has(sprKey);
      const state = isSecretNpc ? "none" : (indicators[npcKey] || indicators[sprKey] || "none");
      const baseOffset = npc.data?.title ? 30 : 28;
      if (state === "turn_in") {
        icon.setText("?").setStyle({
          fontFamily: '"Cinzel", "MedievalSharp", Georgia, serif',
          fontSize: "24px",
          fontStyle: "bold",
          color: "#ffd700",
          stroke: "#000000",
          strokeThickness: 5,
          resolution: 3
        });
      } else if (state === "available") {
        icon.setText("!").setStyle({
          fontFamily: '"Cinzel", "MedievalSharp", Georgia, serif',
          fontSize: "24px",
          fontStyle: "bold",
          color: "#ffd700",
          stroke: "#000000",
          strokeThickness: 5,
          resolution: 3
        });
      } else {
        icon.setText("💬").setStyle({
          fontSize: "14px",
          fontStyle: "normal",
          color: "#ffffff",
          stroke: "#000000",
          strokeThickness: 0
        });
      }
      icon.setY(spr.y - spr.displayHeight - baseOffset);
      if (npc.iconTween) {
        npc.iconTween.stop();
      }
      npc.iconTween = this.tweens.add({
        targets: icon,
        y: icon.y - 5,
        duration: 750,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut"
      });
    }
  }

  playBgm(bgmUrl) {
    if (window.WitcherAudio) {
      if (!bgmUrl) {
        window.WitcherAudio.stopBgm();
        return;
      }
      window.WitcherAudio.playBgmUrl(bgmUrl);
      return;
    }
  }

  stopBgm() {
    window.WitcherAudio?.stopBgm?.();
    if (this.currentBgmAudio) {
      try {
        this.currentBgmAudio.pause();
        this.currentBgmAudio.currentTime = 0;
      } catch (e) {}
      this.currentBgmAudio = null;
    }
    this.currentBgmUrl = null;
  }

  canTriggerInteraction(key, cooldownMs = 550) {
    if (typeof window.canTriggerInteraction === "function") {
      return window.canTriggerInteraction(key, cooldownMs);
    }
    if (!this._localInteractLocks) this._localInteractLocks = new Map();
    const k = String(key || "default");
    const now = Date.now();
    const prev = Number(this._localInteractLocks.get(k) || 0);
    if (now - prev < cooldownMs) return false;
    this._localInteractLocks.set(k, now);
    return true;
  }

  async openNpcConversation(npcData) {
    let dialogueData = null;
    let fullNpc = null;
    const npcId = npcData.npcId || npcData.id;
    if (!this.canTriggerInteraction(`npc:${npcId}`, 600)) return;
    if (this._npcDialogInFlight) return;
    const existingNpcModal = document.getElementById("modal-npc-dialog");
    if (existingNpcModal && !existingNpcModal.classList.contains("hidden") && existingNpcModal.dataset.activeNpcId === String(npcId)) {
      return;
    }
    if (String(npcId || "").toLowerCase() === "vivaldi") {
      document.getElementById("modal-npc-dialog")?.classList.add("hidden");
      window.dispatchEvent(new CustomEvent("open_market_dialog"));
      return;
    }
    this._npcDialogInFlight = true;
    try {
      const res = await fetch(`/api/npcs/${encodeURIComponent(npcId)}`);
      if (res.ok) {
        fullNpc = await res.json();
        dialogueData = typeof fullNpc.dialogue_data === "string" ? JSON.parse(fullNpc.dialogue_data) : fullNpc.dialogue_data;
      } else {
        window.uiManager?.showGameToast?.(`⚠️ Erro ao carregar NPC (${npcId}): HTTP ${res.status}`, "warning");
      }
    } catch (err) {
      dialogueData = null;
      window.uiManager?.showGameToast?.(`⚠️ Falha de conexão ao falar com ${npcData.name || npcId}: ${err?.message || "sem resposta"}`, "error");
    } finally {
      this._npcDialogInFlight = false;
    }
    if (existingNpcModal) existingNpcModal.dataset.activeNpcId = String(npcId || "");

    let shopItems = [];
    try {
      const rawShop = fullNpc?.shop_items ?? npcData.shopItems ?? "[]";
      shopItems = typeof rawShop === "string" ? JSON.parse(rawShop) : (Array.isArray(rawShop) ? rawShop : []);
    } catch { shopItems = []; }

    const defaultAvatar = fullNpc?.avatar_url || npcData.avatar_url || `/sprites_padronizados/${npcData.sprite || npcId || "gaunter"}.png`;
    const pages = (dialogueData && Array.isArray(dialogueData.pages) && dialogueData.pages.length > 0)
      ? dialogueData.pages
      : [{
          id: "page_intro",
          speaker: npcData.name || "Habitante",
          title: npcData.title || "",
          text: `Saudações, bruxo. Em que posso ajudar?`,
          avatar: defaultAvatar,
          options: [{ text: "Até logo.", action: "close" }]
        }];

    // Sincroniza progresso de missões antes de montar as opções do NPC (evita estado defasado!)
    const uiMgr = window.uiManager;
    if (this.socket) {
      await new Promise((resolve) => {
        let done = false;
        const finish = () => { if (!done) { done = true; resolve(); } };
        const t = setTimeout(finish, 350);
        this.socket.once("quest_sync_data", () => {
          clearTimeout(t);
          setTimeout(finish, 15);
        });
        this.socket.emit("quest_sync");
      });
    }

    const showPage = (pageId) => {
      const page = pages.find((p) => p.id === pageId) || pages[0];
      const playerLvl = Math.max(
        Number(this.localPlayer?.level || 1),
        Number(uiMgr?.localPlayerState?.level || 1)
      );
      if (this.localPlayer) this.localPlayer.level = playerLvl;
      const progMap = uiMgr?.characterQuestProgress || {};

      // Verifica se uma opção de missão pode ser exibida (oculta concluídas e acima do nível atual)
      const isQuestOptionVisible = (opt) => {
        if (!opt || !opt.questId) return true;
        const cq = progMap[opt.questId];
        if (cq?.status === "completed") return false;
        if (cq?.status === "active") return true;
        if (opt.minLevel && playerLvl < Number(opt.minLevel)) return false;
        return true;
      };

      // Verifica recursivamente se uma página-destino de missões tem ao menos uma missão elegível
      const isQuestBranchVisible = (targetId, visited = new Set()) => {
        if (!targetId || visited.has(targetId)) return true;
        visited.add(targetId);
        const targetPage = pages.find((p) => p.id === targetId);
        if (!targetPage || !Array.isArray(targetPage.options)) return true;

        const directQuests = targetPage.options.filter(
          (o) => (o.action === "accept_quest" || o.action === "quest") && o.questId
        );
        if (directQuests.length > 0) {
          return directQuests.some((o) => isQuestOptionVisible(o));
        }

        const subLinks = targetPage.options.filter(
          (o) => (o.action === "goto_page" || o.action === "page") && (o.target || o.targetPage) && !/^voltar$/i.test(String(o.text || "").trim())
        );
        if (subLinks.length > 0) {
          const isQuestContainer = subLinks.every((o) => {
            const subP = pages.find((p) => p.id === (o.target || o.targetPage));
            return subP && (subP.options || []).some((so) => (so.action === "accept_quest" || so.action === "quest") && so.questId);
          });
          if (isQuestContainer) {
            return subLinks.some((o) => isQuestBranchVisible(o.target || o.targetPage, new Set(visited)));
          }
        }
        return true;
      };

      const resolvedOptions = (page.options || [])
        .filter((opt) => {
          if ((opt.action === "accept_quest" || opt.action === "quest") && opt.questId) {
            return isQuestOptionVisible(opt);
          }
          const dest = opt.target || opt.targetPage;
          if ((opt.action === "goto_page" || opt.action === "page") && dest && !/^voltar$/i.test(String(opt.text || "").trim())) {
            return isQuestBranchVisible(dest);
          }
          return true;
        })
        .map((opt) => {
          const copy = { ...opt };
          if ((copy.action === "accept_quest" || copy.action === "quest") && copy.questId) {
            const cq = progMap[copy.questId];
            if (cq?.status === "active") {
              const p = Number(cq.progress || 0);
              const t = Math.max(1, Number(cq.target_count || 1));
              if (p >= t) {
                copy.text = `🎁 [ENTREGAR] ${copy.text || copy.label || "Resgatar Recompensa"} (${p}/${t})`;
                copy._questState = "ready";
              } else {
                copy.text = `⚔️ [Em Progresso ${p}/${t}] ${copy.text || copy.label || "Missão"}`;
                copy._questState = "in_progress";
              }
            }
          }
          if (copy.action === "dlc_teleport" && copy.mapId) {
            const dk = uiMgr?.localPlayerState?.flags?.dlc_kills || this.localPlayer?.flags?.dlc_kills || {};
            const reqMap = {
              dlc_vattweir: [Math.min(1, Number(dk.dlc_boss_lugubre || 0)), 1],
              dlc_tauren_sodden: [Math.min(1, Number(dk.dlc_escuridao_templo || 0)), 1],
              dlc_callejan: [Math.min(1, Number(dk.dlc_rainha_branca || 0)), 1],
              dlc_casa_das_lagrimas: [Math.min(1, Number(dk.dlc_shaw_okami || 0)), 1],
              dlc_kaer_levr: [Math.min(2, Number(dk.dlc_obake || 0)) + Math.min(2, Number(dk.dlc_prestcha || 0)) + Math.min(2, Number(dk.dlc_helel || 0)), 6],
              dlc_castelo_rhys: [Math.min(1, Number(dk.dlc_boss_nargor || 0)), 1],
              dlc_caed_myrkvid: [Math.min(2, Number(dk.dlc_etereo_darko || 0)), 2],
              dlc_gruta_do_diabo: [Math.min(1, Number(dk.dlc_nightfall || 0)), 1],
              dlc_fortaleza_primordial: [Math.min(1, Number(dk.dlc_boss_verdum || 0)), 1]
            };
            const req = (npcId === "npc_dlc_kaen_glahel" && copy.mapId === "pomarbranco")
              ? [Math.min(1, Number(dk.dlc_boss_lysandro || 0)), 1]
              : reqMap[copy.mapId];
            if (req) {
              const [cur, need] = req;
              copy.text = cur >= need ? `✅ ${copy.text} (${cur}/${need})` : `🔒 ${copy.text} (${cur}/${need})`;
            }
          }
          return copy;
        });

      // Injeta atalho direto "🎁 [ENTREGAR]" no topo do diálogo inicial de QUALQUER NPC que tenha missão pronta para entrega
      if (page.id === "page_intro" || !page.id) {
        const normN = (v) => String(v || "").trim().replace(/^npc_/i, "").toLowerCase();
        const curNpcNorm = normN(npcId);
        const readyQuestsForNpc = Object.entries(progMap).filter(([qid, cq]) => {
          if (!cq || cq.status !== "active") return false;
          if (Number(cq.progress || 0) < Math.max(1, Number(cq.target_count || 1))) return false;
          let qNpc = normN(cq.npc_id);
          if (!qNpc && qid.startsWith("q_vesemir_")) qNpc = "vesemir";
          if (!qNpc && qid.startsWith("q_arminho_")) qNpc = "arminho";
          if (!qNpc && qid.startsWith("q_roche_")) qNpc = "vernonroche";
          if (!qNpc && qid.startsWith("q_ves_")) qNpc = "ves";
          if (!qNpc && qid === "q_barao_world_boss") qNpc = "baraosangrento";
          if (!qNpc && qid === "q_avallach_wild_hunt") qNpc = "avalach";
          return qNpc && qNpc === curNpcNorm;
        });
        for (const [qid, cq] of readyQuestsForNpc) {
          if (!resolvedOptions.some((o) => o.action === "turn_in_quest" && o.questId === qid)) {
            resolvedOptions.unshift({
              text: `🎁 [ENTREGAR] ${cq.title || qid} (${cq.progress}/${cq.target_count})`,
              action: "turn_in_quest",
              questId: qid
            });
          }
        }
      }

      // Injeta atalho do Tutorial Oficial (Dev GM na Taverna)
      if (String(npcId || "").toLowerCase() === "npc_dev_gm" && (page.id === "page_intro" || !page.id)) {
        const TUT_CHAIN = [
          { id: "q_tut_1", title: "Primeiro Passo", next: "q_tut_2" },
          { id: "q_tut_2", title: "Melhorando Armas e Equipamentos", next: "q_tut_3" },
          { id: "q_tut_3", title: "Usando o Laboratório", next: "q_tut_4" },
          { id: "q_tut_4", title: "Pescando e Minerando", next: "q_tut_5" },
          { id: "q_tut_5", title: "Treinando Personagens", next: "q_tut_6" },
          { id: "q_tut_6", title: "Explorando os Conteúdos do Jogo", next: null }
        ];
        // Remove botão genérico de entregar duplicado caso seja q_tut_*
        const tutIds = new Set(TUT_CHAIN.map((t) => t.id));
        const filtered = resolvedOptions.filter((o) => !tutIds.has(o.questId));
        resolvedOptions.length = 0;
        resolvedOptions.push(...filtered);

        let injected = false;
        for (const step of TUT_CHAIN) {
          const cq = progMap[step.id];
          if (cq?.status === "active") {
            const prog = Number(cq.progress || 0);
            const tgt = Math.max(1, Number(cq.target_count || 1));
            if (prog >= tgt) {
              resolvedOptions.unshift({
                text: step.id === "q_tut_6"
                  ? "COMPLETAR TUTORIAL (+1 LEVEL UP + 350 Coroas)"
                  : `Completar ${step.title}`,
                action: "tutorial_complete_step",
                questId: step.id,
                nextQuestId: step.next
              });
            } else {
              resolvedOptions.unshift({
                text: `[Tutorial em Progresso ${prog}/${tgt}] ${step.title}`,
                action: "tutorial_status_info",
                questId: step.id
              });
            }
            injected = true;
            break;
          }
        }
        if (!injected) {
          for (let i = 0; i < TUT_CHAIN.length; i++) {
            const cur = TUT_CHAIN[i];
            const cq = progMap[cur.id];
            if (!cq) {
              const prevDone = i === 0 || progMap[TUT_CHAIN[i - 1].id]?.status === "completed";
              if (prevDone) {
                resolvedOptions.unshift({
                  text: `Iniciar ${cur.title}`,
                  action: "tutorial_offer_step",
                  questId: cur.id
                });
              }
              break;
            }
          }
        }
      }

      // Injeta opção "Me dê uma missão nova" no diálogo introdutório do Gaunter O'Dimm (sem duplicar se já existir)
      if (String(npcId || "").toLowerCase() === "gaunter" && (page.id === "page_intro" || !page.id)) {
        if (!resolvedOptions.some((o) => o.action === "gaunter_dynamic_quest" || o.action === "gaunter_quest")) {
          resolvedOptions.unshift({
            text: "Me dê uma missão nova (Pactos de O'Dimm)",
            action: "gaunter_dynamic_quest"
          });
        }
      }
      // Injeta opção permanente "📖 Missão do Bestiário" no diálogo introdutório do Vesemir
      if (String(npcId || "").toLowerCase() === "vesemir" && (page.id === "page_intro" || !page.id)) {
        if (!resolvedOptions.some((o) => o.action === "vesemir_bestiary_quest")) {
          resolvedOptions.push({
            text: "📖 Missão do Bestiário",
            action: "vesemir_bestiary_quest"
          });
        }
      }

      // Injeta opção "🌀 Acessar Portal de Monstro em Grupo" no Avallac'h quando o Pergaminho de Conjunção estiver armado
      if ((String(npcId || "").toLowerCase() === "avalach" || String(npcId || "").toLowerCase() === "avallach") && (page.id === "page_intro" || !page.id)) {
        const isArmed = Number(window.uiManager?.localPlayerState?.flags?.conjunction_portal_armed || 0) === 1;
        if (isArmed && !resolvedOptions.some((o) => o.action === "avallach_conjunction_portal")) {
          resolvedOptions.unshift({
            text: "🌀 Acessar Portal de Monstro em Grupo",
            action: "avallach_conjunction_portal"
          });
        }
      }

      // Injeta opções da Forja & Sintetização no diálogo introdutório do Hattori (sem emojis)
      if (/hattori|hathori/i.test(String(npcId || "")) && (page.id === "page_intro" || !page.id)) {
        const cleaned = resolvedOptions
          .filter((o) => o && o.action !== "open_hattori_forge" && o.action !== "open_hattori_synth" && o.action !== "close")
          .map((o) => ({
            ...o,
            text: String(o.text || "").replace(/^[\u{1F300}-\u{1FAFF}\u2600-\u27BF]+\s*/gu, "").trim()
          }));
        resolvedOptions = [
          { text: "Forja: Melhorar (+1 a +10) e Desmontar Equipamentos", action: "open_hattori_forge" },
          { text: "Sintetizar Equipamentos (Sacrificar item da mochila p/ herdar até 20% dos status)", action: "open_hattori_synth" },
          ...cleaned,
          { text: "Despedir-se", action: "close" }
        ];
      }

      // Injeta opção "Laboratório Alquímico" no diálogo introdutório do Arminho
      if (String(npcId || "").toLowerCase() === "arminho" && (page.id === "page_intro" || !page.id)) {
        if (!resolvedOptions.some((o) => o.action === "open_arminho_lab")) {
          resolvedOptions.unshift({
            text: "🧪 Laboratório Alquímico",
            action: "open_arminho_lab"
          });
        }
      }

      window.dispatchEvent(new CustomEvent("show_npc_dialog", {
        detail: {
          speaker: page.speaker || npcData.name,
          title: page.title || npcData.title,
          text: page.text,
          avatar: page.avatar || defaultAvatar,
          options: resolvedOptions,
          onSelectOption: (opt) => {
            const act = opt.action || (opt.nextPage ? "goto_page" : "close");
            const destPage = opt.target || opt.targetPage || opt.nextPage;
            if ((act === "goto_page" || act === "page") && destPage) {
              if (destPage === "page_drakkar_info") {
                this.socket?.emit("tutorial_substep", { step: "crach_drakkar" });
              } else if (destPage === "page_how_pvp") {
                this.socket?.emit("tutorial_substep", { step: "lugos_pvp" });
              } else if (destPage === "page_wb_schedule") {
                this.socket?.emit("tutorial_substep", { step: "barao_wb" });
              }
              showPage(destPage);
            } else if (act === "open_shop" || act === "shop" || act === "open_npc_shop") {
              document.getElementById("modal-npc-dialog")?.classList.add("hidden");
              window.dispatchEvent(new CustomEvent("open_npc_shop_dialog", {
                detail: {
                  npcId,
                  npcName: npcData.name || fullNpc?.name || "Mercador",
                  shopItems,
                  initialTab: opt.shopTab || "buy"
                }
              }));
            } else if (act === "open_hattori_forge") {
              document.getElementById("modal-npc-dialog")?.classList.add("hidden");
              window.uiManager?.openHattoriModal?.("upgrade");
            } else if (act === "open_hattori_synth") {
              document.getElementById("modal-npc-dialog")?.classList.add("hidden");
              window.uiManager?.openHattoriModal?.("synth");
            } else if (act === "open_arminho_lab") {
              document.getElementById("modal-npc-dialog")?.classList.add("hidden");
              window.uiManager?.openArminhoLabModal?.();
            } else if (act === "open_market") {
              this.socket?.emit("tutorial_substep", { step: "vivaldi_auction" });
              document.getElementById("modal-npc-dialog")?.classList.add("hidden");
              window.dispatchEvent(new CustomEvent("open_market_dialog"));
            } else if (act === "tutorial_offer_step" && opt.questId) {
              const TUT_OFFER_COPY = {
                q_tut_2: {
                  title: "Melhorando Armas e Equipamentos",
                  text: "Vou lhe entregar 2x Lingote de Meteorito e 1x Lingote de Aço Negro. Vá até a Forja do Hattori em Pomar Branco e melhore uma arma para +1!\n\nRecompensas: 120 Coroas + 90 EXP",
                  btn: "Aceitar Missão"
                },
                q_tut_3: {
                  title: "Usando o Laboratório",
                  text: "Tome 8x Mutagênico Azul. Vá até o druida Arminho em Pomar Branco e crie 1 Elixir Élfico no Laboratório!\n\nRecompensas: 150 Coroas + 120 EXP",
                  btn: "Aceitar Missão"
                },
                q_tut_4: {
                  title: "Pescando e Minerando",
                  text: "Tome sua Vara de Pesca e sua Picareta! Use a Vara nos pontos brilhantes da água para pescar e a Picareta nas rochas para minerar minérios. Conclua 1 pesca em Pomar Branco!\n\nRecompensas: 180 Coroas + 150 EXP",
                  btn: "Aceitar Missão"
                },
                q_tut_5: {
                  title: "Treinando Personagens",
                  text: "Você pode deixar outro herói treinando offline com Crach an Craite para evoluir enquanto joga (ele não pode ser usado durante o treino). Coloque um herói para treinar!\n\nRecompensas: 220 Coroas + 180 EXP",
                  btn: "Aceitar Missão"
                },
                q_tut_6: {
                  title: "Explorando os Conteúdos do Jogo",
                  text: "Fale com Crach (Drakkar), Lugos (como desafiar no PVP), Barão (Horários dos World Bosses) e visite o Leilão pelo Vivaldi.\n\nRecompensa: +1 LEVEL UP garantido + 350 Coroas",
                  btn: "Aceitar Missão"
                }
              };
              const info = TUT_OFFER_COPY[opt.questId] || { title: opt.text, text: "Deseja iniciar esta etapa do Tutorial?", btn: "Aceitar Missão" };
              window.dispatchEvent(new CustomEvent("show_npc_dialog", {
                detail: {
                  speaker: npcData.name,
                  title: `Tutorial: ${info.title}`,
                  text: info.text,
                  avatar: defaultAvatar,
                  options: [
                    { text: info.btn, confirm: true },
                    { text: "Recusar", confirm: false }
                  ],
                  onSelectOption: (choice) => {
                    if (!choice.confirm) return showPage("page_intro");
                    if (this._acceptLockUntil && Date.now() < this._acceptLockUntil) return;
                    this._acceptLockUntil = Date.now() + 1500;
                    this.socket?.once("quest_accepted", () => {
                      this._acceptLockUntil = 0;
                      this.socket?.emit("quest_sync");
                      showPage("page_intro");
                    });
                    this.socket?.emit("quest_accept", { questId: opt.questId });
                  }
                }
              }));
            } else if (act === "tutorial_complete_step" && opt.questId) {
              if (this._turnInLockUntil && Date.now() < this._turnInLockUntil) return;
              this._turnInLockUntil = Date.now() + 1800;
              this.socket?.once("quest_completed", () => {
                this._turnInLockUntil = 0;
                this.socket?.emit("quest_sync");
                if (opt.nextQuestId) {
                  // Oferece imediatamente a próxima etapa do tutorial com Aceitar / Recusar
                  setTimeout(() => {
                    const nextTitles = {
                      q_tut_2: "Melhorando Armas e Equipamentos",
                      q_tut_3: "Usando o Laboratório",
                      q_tut_4: "Pescando e Minerando",
                      q_tut_5: "Treinando Personagens",
                      q_tut_6: "Explorando os Conteúdos do Jogo"
                    };
                    showPage("page_intro");
                    const TUT_OFFER_BTN = document.querySelector("#npc-dialog-actions .npc-choice-btn");
                    if (TUT_OFFER_BTN && TUT_OFFER_BTN.textContent.includes(nextTitles[opt.nextQuestId] || "")) {
                      TUT_OFFER_BTN.click();
                    }
                  }, 180);
                } else {
                  document.getElementById("modal-npc-dialog")?.classList.add("hidden");
                }
              });
              this.socket?.emit("quest_turn_in", { questId: opt.questId, npcId });
            } else if (act === "tutorial_status_info" && opt.questId) {
              const prog = progMap[opt.questId];
              window.dispatchEvent(new CustomEvent("show_npc_dialog", {
                detail: {
                  speaker: npcData.name,
                  title: "Tutorial em Andamento",
                  text: prog?.description || "Conclua o objetivo atual e retorne até mim na Taverna do Pomar Branco.",
                  avatar: defaultAvatar,
                  options: [{ text: "Voltar", action: "goto_page", target: "page_intro" }],
                  onSelectOption: () => showPage("page_intro")
                }
              }));
            } else if (act === "open_rei_pescador_trade") {
              document.getElementById("modal-npc-dialog")?.classList.add("hidden");
              window.dispatchEvent(new CustomEvent("open_rei_pescador_trade_modal"));
            } else if (act === "open_dev_gm_shop" || act === "open_dev_gm_vip") {
              document.getElementById("modal-npc-dialog")?.classList.add("hidden");
              window.dispatchEvent(new CustomEvent("open_dev_gm_shop_modal", {
                detail: { tab: act === "open_dev_gm_vip" ? "vip" : "skins" }
              }));
            } else if (act === "open_lugos_pvp_rooms") {
              document.getElementById("modal-npc-dialog")?.classList.add("hidden");
              window.dispatchEvent(new CustomEvent("open_lugos_pvp_rooms_modal"));
            } else if (act === "open_lugos_battle_pass") {
              document.getElementById("modal-npc-dialog")?.classList.add("hidden");
              window.dispatchEvent(new CustomEvent("open_lugos_battle_pass_modal"));
            } else if (act === "open_ranking_characters" || act === "open_ranking_pvp" || act === "open_ranking_pve") {
              document.getElementById("modal-npc-dialog")?.classList.add("hidden");
              const rankType = act === "open_ranking_pvp" ? "pvp" : (act === "open_ranking_pve" ? "pve" : "characters");
              window.dispatchEvent(new CustomEvent("open_lugos_ranking_modal", { detail: { type: rankType } }));
            } else if (act === "open_url" && opt.url) {
              window.open(opt.url, "_blank", "noopener,noreferrer");
            } else if ((act === "accept_quest" || act === "quest") && opt.questId) {
              if (opt._questState === "ready") {
                if (this._turnInLockUntil && Date.now() < this._turnInLockUntil) return;
                this._turnInLockUntil = Date.now() + 1800;
                this.socket?.once("quest_completed", () => {
                  this._turnInLockUntil = 0;
                  this.socket?.emit("quest_sync");
                  showPage("page_intro");
                });
                this.socket?.emit("quest_turn_in", { questId: opt.questId, npcId });
              } else if (opt._questState === "completed") {
                window.dispatchEvent(new CustomEvent("show_npc_dialog", {
                  detail: {
                    speaker: npcData.name,
                    title: npcData.title,
                    text: "Você já concluiu este contrato e recebeu sua recompensa!",
                    avatar: defaultAvatar,
                    options: [{ text: "Voltar", action: "goto_page", target: page.id }],
                    onSelectOption: () => showPage(page.id)
                  }
                }));
              } else if (opt._questState === "in_progress") {
                window.dispatchEvent(new CustomEvent("show_npc_dialog", {
                  detail: {
                    speaker: npcData.name,
                    title: npcData.title,
                    text: "O alvo ainda não foi derrotado! Cumpra o contrato e volte até mim para validar a conclusão.",
                    avatar: defaultAvatar,
                    options: [{ text: "Entendido.", action: "goto_page", target: page.id }],
                    onSelectOption: () => showPage(page.id)
                  }
                }));
              } else if (opt._levelBlocked) {
                const rangeLabel = opt._maxLevel < 99 ? `níveis ${opt._minLevel} a ${opt._maxLevel}` : `nível ${opt._minLevel}+`;
                window.dispatchEvent(new CustomEvent("show_npc_dialog", {
                  detail: {
                    speaker: npcData.name,
                    title: npcData.title,
                    text: `Este contrato exige ${rangeLabel}. Seu herói ativo está no nível ${playerLvl}.`,
                    avatar: defaultAvatar,
                    options: [{ text: "Voltar", action: "goto_page", target: page.id }],
                    onSelectOption: () => showPage(page.id)
                  }
                }));
              } else {
                const openQuestOffer = (questId, onCancel) => {
                  const renderOffer = (q) => {
                    const rewards = [];
                    if (Number(q?.reward_gold || 0) > 0) rewards.push(`${q.reward_gold} Coroas`);
                    if (Number(q?.reward_exp || 0) > 0) rewards.push(`${q.reward_exp} EXP`);
                    if (q?.reward_item_name || q?.reward_item_id) {
                      const cnt = Math.max(1, Number(q.reward_item_count || 1));
                      rewards.push(`${cnt}x ${q.reward_item_name || q.reward_item_id}`);
                    }
                    const rewardStr = rewards.length > 0 ? rewards.join(" + ") : "Progressão de Missão";
                    const summary = q?.description || opt.text || "Deseja aceitar este contrato?";
                    window.dispatchEvent(new CustomEvent("show_npc_dialog", {
                      detail: {
                        speaker: npcData.name,
                        title: `Oferta de Missão: ${q?.title || questId}`,
                        text: `${summary}\n\nRecompensas: ${rewardStr}`,
                        avatar: defaultAvatar,
                        options: [
                          { text: "Aceitar Missão", confirm: true },
                          { text: "Recusar", confirm: false }
                        ],
                        onSelectOption: (choice) => {
                          if (!choice.confirm) {
                            if (typeof onCancel === "function") onCancel();
                            else showPage(page.id);
                            return;
                          }
                          if (this._acceptLockUntil && Date.now() < this._acceptLockUntil) return;
                          this._acceptLockUntil = Date.now() + 1500;
                          this.socket?.once("quest_accepted", () => {
                            this._acceptLockUntil = 0;
                            if (destPage) showPage(destPage);
                            else showPage("page_intro");
                          });
                          this.socket?.emit("quest_accept", { questId });
                        }
                      }
                    }));
                  };
                  let handled = false;
                  const t = setTimeout(() => {
                    if (!handled) {
                      handled = true;
                      renderOffer({ id: questId, title: opt.text || questId, description: "" });
                    }
                  }, 900);
                  this.socket?.once("quest_preview_data", (res) => {
                    if (handled) return;
                    handled = true;
                    clearTimeout(t);
                    renderOffer(res?.ok && res.quest ? res.quest : { id: questId, title: opt.text || questId, description: "" });
                  });
                  this.socket?.emit("quest_preview", { questId });
                };
                openQuestOffer(opt.questId);
              }
            } else if (act === "turn_in_quest" && opt.questId) {
              if (this._turnInLockUntil && Date.now() < this._turnInLockUntil) return;
              this._turnInLockUntil = Date.now() + 1800;
              this.socket?.once("quest_completed", () => {
                this._turnInLockUntil = 0;
                this.socket?.emit("quest_sync");
              });
              this.socket?.emit("quest_turn_in", { questId: opt.questId, npcId });
            } else if (act === "portal_hub") {
              this.socket?.once("avallach_portal_list_data", ({ portals = [] } = {}) => {
                const portalOpts = portals.map((pt) => ({
                  text: `🌀 Viajar para ${pt.name} (${pt.questTitle})`,
                  action: "teleport",
                  mapId: pt.mapId
                }));
                portalOpts.push({ text: "Voltar", action: "goto_page", target: "page_intro" });
                window.dispatchEvent(new CustomEvent("show_npc_dialog", {
                  detail: {
                    speaker: npcData.name,
                    title: npcData.title,
                    text: portals.length > 0
                      ? "Estes são os portais ressoando com suas missões ativas e regiões desbloqueadas. Para onde devo canalizar o portal?"
                      : "Nenhum portal regional está sintonizado ainda. Fale com Vesemir para aceitar seu próximo contrato ou aceite minha missão contra a Caçada Selvagem.",
                    avatar: defaultAvatar,
                    options: portalOpts,
                    onSelectOption: (pOpt) => {
                      if (pOpt.action === "teleport" && pOpt.mapId) {
                        if (window.WitcherLoading) {
                          window.WitcherLoading.show({
                            title: `Viajando para ${pOpt.name || pOpt.mapId}...`,
                            subtitle: "Atravessando o portal de Avallac'h..."
                          });
                        }
                        this.socket?.emit("fast_travel_to_map", { targetMapId: pOpt.mapId });
                      } else if (pOpt.action === "goto_page") {
                        showPage(pOpt.target || "page_intro");
                      }
                    }
                  }
                }));
              });
              this.socket?.emit("avallach_portal_list");
            } else if (act === "wild_hunt_boss") {
              this.socket?.once("avallach_wild_hunt_result", (res) => {
                if (res && !res.ok) {
                  window.dispatchEvent(new CustomEvent("show_npc_dialog", {
                    detail: {
                      speaker: npcData.name,
                      title: npcData.title,
                      text: res.message || "Você ainda não cumpre os requisitos para enfrentar Nithral em Undvik.",
                      avatar: defaultAvatar,
                      options: [{ text: "Entendido. Voltarei quando estiver pronto.", action: "goto_page", target: "page_intro" }],
                      onSelectOption: () => showPage("page_intro")
                    }
                  }));
                }
              });
              this.socket?.emit("avallach_wild_hunt_boss");
            } else if (act === "avallach_conjunction_portal") {
              this.socket?.once("avallach_conjunction_result", (res) => {
                if (res && !res.ok) {
                  window.dispatchEvent(new CustomEvent("show_npc_dialog", {
                    detail: {
                      speaker: npcData.name,
                      title: npcData.title,
                      text: res.message || "Não foi possível abrir o Portal de Conjunção.",
                      avatar: defaultAvatar,
                      options: [{ text: "Entendido.", action: "goto_page", target: "page_intro" }],
                      onSelectOption: () => showPage("page_intro")
                    }
                  }));
                } else {
                  document.getElementById("modal-npc-dialog")?.classList.add("hidden");
                }
              });
              this.socket?.emit("avallach_conjunction_portal");
            } else if (act === "wild_hunt_tier" && opt.bossKey) {
              this.socket?.once("avallach_wild_hunt_result", (res) => {
                if (res && !res.ok) {
                  window.dispatchEvent(new CustomEvent("show_npc_dialog", {
                    detail: {
                      speaker: npcData.name,
                      title: npcData.title,
                      text: res.message || "Você ainda não cumpre os requisitos para este portal.",
                      avatar: defaultAvatar,
                      options: [{ text: "Entendido.", action: "goto_page", target: "page_intro" }],
                      onSelectOption: () => showPage("page_intro")
                    }
                  }));
                }
              });
              this.socket?.emit("avallach_wild_hunt_tier", { bossKey: opt.bossKey });
            } else if (act === "vesemir_bestiary_quest") {
              const showVesemirBestiaryPage = (st) => {
                if (st.completedAll) {
                  return window.dispatchEvent(new CustomEvent("show_npc_dialog", {
                    detail: {
                      speaker: npcData.name,
                      title: "Estudo do Bestiário",
                      text: `Incrível, bruxo! Você já desbloqueou e entregou todas as ${st.totalCreatures} espécies elegíveis dos Capítulos 1 a 5 no Bestiário.`,
                      avatar: defaultAvatar,
                      options: [{ text: "Voltar", action: "goto_page", target: "page_intro" }],
                      onSelectOption: () => showPage("page_intro")
                    }
                  }));
                }

                if (st.nextOfferQuest && !st.activeQuest) {
                  const nq = st.nextOfferQuest;
                  const readyNote = nq.retroactiveReady
                    ? `\n\nVocê já possui ${st.unlockedCount}/${nq.target_count} registros elegíveis desbloqueados!`
                    : `\n\nSeu progresso atual: ${st.unlockedCount}/${nq.target_count} registros (Cap. 1 a 5).`;
                  return window.dispatchEvent(new CustomEvent("show_npc_dialog", {
                    detail: {
                      speaker: npcData.name,
                      title: `Oferta de Missão: ${nq.title}`,
                      text: `${nq.description}${readyNote}\n\nRecompensas: ${nq.reward_gold} Coroas + ${nq.reward_exp} EXP`,
                      avatar: defaultAvatar,
                      options: [
                        { text: "Aceitar Missão", confirm: true },
                        { text: "Recusar", confirm: false }
                      ],
                      onSelectOption: (choice) => {
                        if (!choice.confirm) return showPage("page_intro");
                        if (this._acceptLockUntil && Date.now() < this._acceptLockUntil) return;
                        this._acceptLockUntil = Date.now() + 1500;
                        this.socket?.once("quest_accepted", () => {
                          this._acceptLockUntil = 0;
                          this.socket?.emit("quest_sync");
                          this.socket?.once("vesemir_bestiary_status_result", (nst) => {
                            if (nst?.ok) showVesemirBestiaryPage(nst);
                            else showPage("page_intro");
                          });
                          this.socket?.emit("vesemir_bestiary_status");
                        });
                        this.socket?.emit("quest_accept", { questId: nq.id });
                      }
                    }
                  }));
                }

                const aq = st.activeQuest;
                const msg = aq?.canTurnIn
                  ? `Excelente caçada! Você já domina ${aq.progress}/${aq.target_count} espécies elegíveis dos Capítulos 1 a 5.\n\nRecompensa pronta: ${aq.reward_gold} Coroas + ${aq.reward_exp} EXP!`
                  : `Meta ativa (${aq?.title || "Bestiário"}): ${aq?.progress ?? st.unlockedCount}/${aq?.target_count ?? st.nextTarget} espécies elegíveis dos Capítulos 1 a 5 (20 abates cada).`;
                const opts = [];
                if (aq?.canTurnIn) {
                  opts.push({ text: `Concluir ${aq.title} (${aq.progress}/${aq.target_count})`, action: "vesemir_bestiary_turn_in", questId: aq.id });
                }
                opts.push({ text: "Voltar", action: "goto_page", target: "page_intro" });
                window.dispatchEvent(new CustomEvent("show_npc_dialog", {
                  detail: {
                    speaker: npcData.name,
                    title: "Estudo do Bestiário",
                    text: msg,
                    avatar: defaultAvatar,
                    options: opts,
                    onSelectOption: (subOpt) => {
                      if (subOpt.action === "vesemir_bestiary_turn_in" && subOpt.questId) {
                        if (this._turnInLockUntil && Date.now() < this._turnInLockUntil) return;
                        this._turnInLockUntil = Date.now() + 1800;
                        this.socket?.once("quest_completed", () => {
                          this._turnInLockUntil = 0;
                          this.socket?.emit("quest_sync");
                          this.socket?.once("vesemir_bestiary_status_result", (nst) => {
                            if (nst?.ok) showVesemirBestiaryPage(nst);
                            else showPage("page_intro");
                          });
                          this.socket?.emit("vesemir_bestiary_status");
                        });
                        this.socket?.emit("quest_turn_in", { questId: subOpt.questId, npcId: "vesemir" });
                      } else {
                        showPage("page_intro");
                      }
                    }
                  }
                }));
              };
              this.socket?.once("vesemir_bestiary_status_result", (st) => {
                if (st?.ok) showVesemirBestiaryPage(st);
              });
              this.socket?.emit("vesemir_bestiary_status");
            } else if (act === "loan_request") {
              const loanText = opt.loanEnabled
                ? `Posso liberar um empréstimo de até ${opt.loanMaxAmount || 500} Coroas com juros anões moderados.`
                : "Ha! Empréstimo sem garantias reais, bruxo? Os cofres de Vivaldi não se sustentam com promessas de caçadores de monstros! Volte quando tiver contratos pagos ou use nossa Casa de Leilões para fazer ouro honesto.";
              window.dispatchEvent(new CustomEvent("show_npc_dialog", {
                detail: {
                  speaker: npcData.name,
                  title: npcData.title,
                  text: loanText,
                  avatar: defaultAvatar,
                  options: [{ text: "Entendido, Vimme.", action: "goto_page", target: "page_intro" }],
                  onSelectOption: () => showPage("page_intro")
                }
              }));
            } else if (act === "teleport" && opt.mapId) {
              if (window.WitcherLoading) {
                window.WitcherLoading.show({
                  title: "Viajando...",
                  subtitle: "Atravessando o portal..."
                });
              }
              this.socket?.emit("fast_travel_to_map", { targetMapId: opt.mapId });
            } else if (act === "dlc_teleport" && opt.mapId) {
              this.socket?.once("dlc_teleport_blocked", ({ message } = {}) => {
                window.dispatchEvent(new CustomEvent("show_npc_dialog", {
                  detail: {
                    speaker: npcData.name,
                    title: npcData.title,
                    text: message || "Você ainda não cumpriu os requisitos para avançar.",
                    avatar: defaultAvatar,
                    options: [{ text: "Entendido.", action: "goto_page", target: "page_intro" }],
                    onSelectOption: () => showPage("page_intro")
                  }
                }));
              });
              this.socket?.emit("dlc_teleport", { npcId, targetMapId: opt.mapId });
            } else if (act === "dlc_restart_quest" && opt.questId) {
              this.socket?.emit("dlc_restart_quest", { questId: opt.questId });
              document.getElementById("modal-npc-dialog")?.classList.add("hidden");
            } else if (act === "roche_daily") {
              this.socket?.once("roche_daily_result", (res) => {
                if (res?.offer) {
                  return window.dispatchEvent(new CustomEvent("show_npc_dialog", {
                    detail: {
                      speaker: npcData.name,
                      title: `Oferta Diária: ${res.offer.title}`,
                      text: res.text,
                      avatar: defaultAvatar,
                      options: [
                        { text: "Aceitar Missão", action: "accept_roche" },
                        { text: "Recusar", action: "decline" }
                      ],
                      onSelectOption: (o) => {
                        if (o.action === "accept_roche") {
                          this.socket?.once("roche_daily_result", (accRes) => {
                            this.socket?.emit("quest_sync");
                            window.dispatchEvent(new CustomEvent("show_npc_dialog", {
                              detail: {
                                speaker: npcData.name,
                                title: npcData.title,
                                text: accRes?.text || "Patrulha aceita!",
                                avatar: defaultAvatar,
                                options: [{ text: "À ordem, Comandante.", action: "back" }],
                                onSelectOption: () => showPage("page_intro")
                              }
                            }));
                          });
                          this.socket?.emit("roche_daily_accept");
                        } else {
                          showPage("page_intro");
                        }
                      }
                    }
                  }));
                }
                const opts = res?.canTurnIn
                  ? [
                      { text: "Receber Recompensa", action: "turn_in_quest", questId: res.questId },
                      { text: "Voltar", action: "goto_page", target: "page_intro" }
                    ]
                  : [{ text: "Entendido, Comandante.", action: "goto_page", target: "page_intro" }];
                window.dispatchEvent(new CustomEvent("show_npc_dialog", {
                  detail: {
                    speaker: npcData.name,
                    title: npcData.title,
                    text: res?.text || "Nenhuma patrulha disponível.",
                    avatar: defaultAvatar,
                    options: opts,
                    onSelectOption: (o) => {
                      if (o.action === "turn_in_quest") {
                        this.socket?.once("quest_completed", () => {
                          this.socket?.emit("quest_sync");
                          showPage("page_intro");
                        });
                        this.socket?.emit("quest_turn_in", { questId: o.questId, npcId });
                      } else {
                        showPage("page_intro");
                      }
                    }
                  }
                }));
              });
              this.socket?.emit("roche_daily_interact");
            } else if (act === "ves_daily") {
              this.socket?.once("ves_daily_result", (res) => {
                if (res?.offer) {
                  return window.dispatchEvent(new CustomEvent("show_npc_dialog", {
                    detail: {
                      speaker: npcData.name,
                      title: `Oferta Diária: ${res.offer.title}`,
                      text: res.text,
                      avatar: defaultAvatar,
                      options: [
                        { text: "Aceitar Missão", action: "accept_ves" },
                        { text: "Recusar", action: "decline" }
                      ],
                      onSelectOption: (o) => {
                        if (o.action === "accept_ves") {
                          this.socket?.once("ves_daily_result", (accRes) => {
                            this.socket?.emit("quest_sync");
                            window.dispatchEvent(new CustomEvent("show_npc_dialog", {
                              detail: {
                                speaker: npcData.name,
                                title: npcData.title,
                                text: accRes?.text || "Treino aceito!",
                                avatar: defaultAvatar,
                                options: [{ text: "Certo, Ves.", action: "back" }],
                                onSelectOption: () => showPage("page_intro")
                              }
                            }));
                          });
                          this.socket?.emit("ves_daily_accept");
                        } else {
                          showPage("page_intro");
                        }
                      }
                    }
                  }));
                }
                const opts = res?.canTurnIn
                  ? [
                      { text: "Receber Recompensa", action: "turn_in_quest", questId: res.questId },
                      { text: "Voltar", action: "goto_page", target: "page_intro" }
                    ]
                  : [{ text: "Certo, Ves.", action: "goto_page", target: "page_intro" }];
                window.dispatchEvent(new CustomEvent("show_npc_dialog", {
                  detail: {
                    speaker: npcData.name,
                    title: npcData.title,
                    text: res?.text || "Nenhuma missão diária disponível.",
                    avatar: defaultAvatar,
                    options: opts,
                    onSelectOption: (o) => {
                      if (o.action === "turn_in_quest") {
                        this.socket?.once("quest_completed", () => {
                          this.socket?.emit("quest_sync");
                          showPage("page_intro");
                        });
                        this.socket?.emit("quest_turn_in", { questId: o.questId, npcId });
                      } else {
                        showPage("page_intro");
                      }
                    }
                  }
                }));
              });
              this.socket?.emit("ves_daily_interact");
            } else if (act === "ves_coliseum") {
              window.dispatchEvent(new CustomEvent("show_npc_dialog", {
                detail: {
                  speaker: npcData.name,
                  title: npcData.title,
                  text: "O Coliseu (PvP) ainda está sendo preparado pelos armeiros de Redânia. Em breve os duelos estarão liberados!",
                  avatar: defaultAvatar,
                  options: [{ text: "Voltar", action: "goto_page", target: "page_intro" }],
                  onSelectOption: () => showPage("page_intro")
                }
              }));
            } else if (act === "gaunter_dynamic_quest" || act === "gaunter_quest") {
              const openGaunterQuestModal = (q, offer = null) => {
                if (offer && !q) {
                  return window.dispatchEvent(new CustomEvent("show_npc_dialog", {
                    detail: {
                      speaker: npcData.name,
                      title: `Pacto de O'Dimm: ${offer.title}`,
                      text: `${offer.description}\n\nMapa: ${offer.mapName}\nRecompensa: ${offer.rewardGold} Coroas + ${offer.rewardExp} EXP`,
                      avatar: defaultAvatar,
                      options: [
                        { text: "Aceitar Missão", action: "accept_offer" },
                        { text: "Recusar", action: "decline_offer" }
                      ],
                      onSelectOption: (o) => {
                        if (o.action === "accept_offer") {
                          this.socket?.once("gaunter_quest_result", (res) => openGaunterQuestModal(res?.quest || null, null));
                          this.socket?.emit("gaunter_accept_quest");
                        } else {
                          this.socket?.emit("gaunter_decline_quest");
                          showPage("page_intro");
                        }
                      }
                    }
                  }));
                }
                if (!q) {
                  window.dispatchEvent(new CustomEvent("show_npc_dialog", {
                    detail: {
                      speaker: npcData.name,
                      title: npcData.title,
                      text: "Ah... procura um novo entretenimento? Posso sortear um Pacto de O'Dimm sob medida para o seu nível atual.",
                      avatar: defaultAvatar,
                      options: [
                        { text: "Me dê uma missão nova", action: "req_new" },
                        { text: "Voltar", action: "back" }
                      ],
                      onSelectOption: (o) => {
                        if (o.action === "req_new") {
                          this.socket?.once("gaunter_quest_result", (res) => openGaunterQuestModal(res?.quest || null, res?.offer || null));
                          this.socket?.emit("gaunter_request_quest");
                        } else {
                          showPage("page_intro");
                        }
                      }
                    }
                  }));
                  return;
                }
                const progStr = `${q.progress} / ${q.targetCount}`;
                const statusBadge = q.completed ? "PRONTA PARA ENTREGA" : `Em andamento (${progStr})`;
                const opts = [];
                if (q.completed) {
                  opts.push({ text: "Entregar Missão ao Gaunter", action: "turn_in" });
                }
                opts.push({ text: "Abandonar Pacto", action: "abandon" });
                opts.push({ text: "Voltar", action: "back" });

                window.dispatchEvent(new CustomEvent("show_npc_dialog", {
                  detail: {
                    speaker: npcData.name,
                    title: npcData.title,
                    text: `${q.title}\n${q.description}\n\nMapa: ${q.mapName} • ${statusBadge}\nRecompensa: ${q.rewardGold} Coroas + ${q.rewardExp} EXP (+15% chance de artefato de O'Dimm)`,
                    avatar: defaultAvatar,
                    options: opts,
                    onSelectOption: (o) => {
                      if (o.action === "turn_in") {
                        this.socket?.once("gaunter_quest_result", (res) => {
                          if (res?.ok) showPage("page_intro");
                          else openGaunterQuestModal(res?.quest || q, null);
                        });
                        this.socket?.emit("gaunter_turn_in");
                      } else if (o.action === "abandon") {
                        this.socket?.once("gaunter_quest_result", () => openGaunterQuestModal(null, null));
                        this.socket?.emit("gaunter_abandon_quest");
                      } else {
                        showPage("page_intro");
                      }
                    }
                  }
                }));
              };
              this.socket?.once("gaunter_quest_status_result", (res) => openGaunterQuestModal(res?.quest || null, res?.offer || null));
              this.socket?.emit("gaunter_quest_status");
            } else if (act === "gaunter_meta") {
              this.socket?.once("gaunter_meta_result", (res) => {
                window.dispatchEvent(new CustomEvent("show_npc_dialog", {
                  detail: {
                    speaker: npcData.name,
                    title: npcData.title,
                    text: res.text,
                    avatar: defaultAvatar,
                    options: [{ text: "Perturbador...", action: "goto_page", target: "page_intro" }],
                    onSelectOption: () => showPage("page_intro")
                  }
                }));
              });
              this.socket?.emit("gaunter_meta_inspect");
            } else if (act === "gaunter_riddle") {
              const askNextRiddle = () => {
                this.socket?.once("gaunter_riddle_data", (rd) => {
                  if (rd.blocked) {
                    window.dispatchEvent(new CustomEvent("show_npc_dialog", {
                      detail: {
                        speaker: npcData.name,
                        title: npcData.title,
                        text: rd.message,
                        avatar: defaultAvatar,
                        options: [{ text: "Voltar", action: "goto_page", target: "page_intro" }],
                        onSelectOption: () => showPage("page_intro")
                      }
                    }));
                    return;
                  }
                  const rOpts = (rd.options || []).map((oText, idx) => ({
                    text: oText,
                    optionIndex: idx
                  }));
                  rOpts.push({ text: "Desistir por agora", optionIndex: -1 });
                  window.dispatchEvent(new CustomEvent("show_npc_dialog", {
                    detail: {
                      speaker: npcData.name,
                      title: `Enigma ${Number(rd.index || 0) + 1}/${rd.total || 30}`,
                      text: rd.question,
                      avatar: defaultAvatar,
                      options: rOpts,
                      onSelectOption: (picked) => {
                        if (picked.optionIndex < 0) return showPage("page_intro");
                        this.socket?.once("gaunter_riddle_answer_result", (ansRes) => {
                          window.dispatchEvent(new CustomEvent("show_npc_dialog", {
                            detail: {
                              speaker: npcData.name,
                              title: npcData.title,
                              text: ansRes.message,
                              avatar: defaultAvatar,
                              options: ansRes.ok
                                ? [
                                    { text: "Próximo enigma!", goNext: true },
                                    { text: "Voltar", goNext: false }
                                  ]
                                : [{ text: "Entendido...", goNext: false }],
                              onSelectOption: (nOpt) => nOpt.goNext ? askNextRiddle() : showPage("page_intro")
                            }
                          }));
                        });
                        this.socket?.emit("gaunter_riddle_answer", { optionIndex: picked.optionIndex });
                      }
                    }
                  }));
                });
                this.socket?.emit("gaunter_riddle_get");
              };
              askNextRiddle();
            } else if (act === "gaunter_cards") {
              this.socket?.once("gaunter_cards_data", ({ cards = [] } = {}) => {
                const cOpts = cards.map((c) => ({
                  text: `🃏 Trocar 50x ${c.name} (possui ${c.quantity})`,
                  inventoryId: c.id
                }));
                cOpts.push({ text: "Voltar", inventoryId: null });
                window.dispatchEvent(new CustomEvent("show_npc_dialog", {
                  detail: {
                    speaker: npcData.name,
                    title: "Troca de Cartas de Gwent",
                    text: cards.length > 0
                      ? "Vejo que reuniu pelo menos 100 cópias. Entregue-me 50 delas e eu liberarei o herói correspondente:"
                      : "Você precisa ter pelo menos 100 cópias de uma mesma Carta de Gwent no inventário para trocar 50 pelo herói.",
                    avatar: defaultAvatar,
                    options: cOpts,
                    onSelectOption: (cOpt) => {
                      if (cOpt.inventoryId) {
                        this.socket?.once("gaunter_cards_trade_result", (res) => {
                          window.dispatchEvent(new CustomEvent("show_npc_dialog", {
                            detail: {
                              speaker: npcData.name,
                              title: npcData.title,
                              text: res.text,
                              avatar: defaultAvatar,
                              options: [{ text: "Voltar", action: "goto_page", target: "page_intro" }],
                              onSelectOption: () => showPage("page_intro")
                            }
                          }));
                        });
                        this.socket?.emit("gaunter_cards_trade", { inventoryId: cOpt.inventoryId });
                      } else showPage("page_intro");
                    }
                  }
                }));
              });
              this.socket?.emit("gaunter_cards_list");
            } else if (act === "barao_world_boss") {
              this.socket?.once("barao_world_boss_result", (res) => {
                window.dispatchEvent(new CustomEvent("show_npc_dialog", {
                  detail: {
                    speaker: npcData.name,
                    title: npcData.title,
                    text: res.text,
                    avatar: defaultAvatar,
                    options: [{ text: "Entendido.", action: "goto_page", target: "page_intro" }],
                    onSelectOption: () => showPage("page_intro")
                  }
                }));
              });
              this.socket?.emit("barao_world_boss_check");
            } else if (act === "arminho_heal") {
              this.socket?.once("arminho_heal_result", (res) => {
                window.dispatchEvent(new CustomEvent("show_npc_dialog", {
                  detail: {
                    speaker: npcData.name,
                    title: npcData.title,
                    text: res.text,
                    avatar: defaultAvatar,
                    options: [{ text: "Obrigado, Arminho.", action: "goto_page", target: "page_intro" }],
                    onSelectOption: () => showPage("page_intro")
                  }
                }));
              });
              this.socket?.emit("arminho_heal");
            } else if (act === "support_heal") {
              document.getElementById("modal-npc-dialog")?.classList.add("hidden");
              this.socket?.emit("npc_support_heal", { npcId });
            } else if (act === "teleport_pomar_branco") {
              document.getElementById("modal-npc-dialog")?.classList.add("hidden");
              this.socket?.emit("npc_teleport_pomar");
            } else if (act === "arminho_collect") {
              this.socket?.once("arminho_collect_data", ({ quests = [] } = {}) => {
                const liveProg = uiMgr?.characterQuestProgress || {};
                const inv = uiMgr?.inventoryItems || [];
                const countItem = (itemId) => itemId
                  ? inv.filter((i) => i.item_id === itemId).reduce((s, i) => s + Number(i.quantity || 0), 0)
                  : 0;
                const aOpts = quests
                  .filter((q) => liveProg[q.id]?.status !== "completed")
                  .map((q) => {
                    const cq = liveProg[q.id];
                    const t = Math.max(1, Number(cq?.target_count || q.target_count || 1));
                    const owned = q.target_item_id ? countItem(q.target_item_id) : Number(cq?.progress || 0);
                    if (cq?.status === "active") {
                      return {
                        text: owned >= t
                          ? `Entregar Recursos / Concluir: ${q.title} (${Math.min(owned, t)}/${t})`
                          : `[Em Progresso ${Math.min(owned, t)}/${t}] ${q.title}`,
                        questId: q.id,
                        ready: owned >= t
                      };
                    }
                    return {
                      text: `${q.title} (${owned}/${t})`,
                      questId: q.id
                    };
                  });
                aOpts.push({ text: "Voltar", questId: null });
                window.dispatchEvent(new CustomEvent("show_npc_dialog", {
                  detail: {
                    speaker: npcData.name,
                    title: "Buscar Recursos para o Arminho",
                    text: quests.length > 0
                      ? (quests[0]?.description || "Traga-me os ingredientes corretos de cada região para minhas pesquisas alquímicas:")
                      : "Você já concluiu todas as minhas pesquisas de recursos do Continente!",
                    avatar: defaultAvatar,
                    options: aOpts,
                    onSelectOption: (aOpt) => {
                      if (aOpt.questId) {
                        const cq = (uiMgr?.characterQuestProgress || {})[aOpt.questId];
                        if (cq?.status === "active") {
                          if (this._turnInLockUntil && Date.now() < this._turnInLockUntil) return;
                          this._turnInLockUntil = Date.now() + 1800;
                          this.socket?.once("quest_completed", () => {
                            this._turnInLockUntil = 0;
                            this.socket?.emit("quest_sync");
                            showPage("page_intro");
                          });
                          this.socket?.emit("quest_turn_in", { questId: aOpt.questId, npcId });
                        } else {
                          const qObj = quests.find((item) => item.id === aOpt.questId) || {};
                          const rewards = [];
                          if (Number(qObj.reward_gold || 0) > 0) rewards.push(`${qObj.reward_gold} Coroas`);
                          if (Number(qObj.reward_exp || 0) > 0) rewards.push(`${qObj.reward_exp} EXP`);
                          if (qObj.reward_item_id) rewards.push(`1x ${qObj.reward_item_id}`);
                          window.dispatchEvent(new CustomEvent("show_npc_dialog", {
                            detail: {
                              speaker: npcData.name,
                              title: `Oferta de Missão: ${qObj.title || aOpt.questId}`,
                              text: `${qObj.description || `Coletar recursos em ${qObj.map_id || "região"}.`}\n\nRecompensas: ${rewards.join(" + ") || "EXP e Coroas"}`,
                              avatar: defaultAvatar,
                              options: [
                                { text: "Aceitar Missão", confirm: true },
                                { text: "Recusar", confirm: false }
                              ],
                              onSelectOption: (choice) => {
                                if (!choice.confirm) return showPage("page_intro");
                                if (this._acceptLockUntil && Date.now() < this._acceptLockUntil) return;
                                this._acceptLockUntil = Date.now() + 1500;
                                this.socket?.once("quest_accepted", () => {
                                  this._acceptLockUntil = 0;
                                  this.socket?.emit("quest_sync");
                                  showPage("page_intro");
                                });
                                this.socket?.emit("quest_accept", { questId: aOpt.questId });
                              }
                            }
                          }));
                        }
                      } else {
                        showPage("page_intro");
                      }
                    }
                  }
                }));
              });
              this.socket?.emit("arminho_collect_list");
            } else if (act === "crach_train") {
              this.socket?.once("crach_train_data", ({ rates = {}, heroes = [], activeTraining } = {}) => {
                if (activeTraining) {
                  window.dispatchEvent(new CustomEvent("show_npc_dialog", {
                    detail: {
                      speaker: npcData.name,
                      title: npcData.title,
                      text: `O herói "${activeTraining.heroId}" já está treinando (${activeTraining.hours}h). Use 'Resgatar herói' quando o tempo terminar.`,
                      avatar: defaultAvatar,
                      options: [{ text: "Voltar", action: "goto_page", target: "page_intro" }],
                      onSelectOption: () => showPage("page_intro")
                    }
                  }));
                  return;
                }
                const hOpts = heroes.map((h) => ({ text: `⚔️ Treinar ${h.hero_id} (Nv.${h.level})`, heroId: h.hero_id }));
                hOpts.push({ text: "Voltar", heroId: null });
                window.dispatchEvent(new CustomEvent("show_npc_dialog", {
                  detail: {
                    speaker: npcData.name,
                    title: "Treino de Skellige",
                    text: heroes.length > 0 ? "Qual dos seus outros heróis deseja deixar treinando?" : "Crie ou tenha outro herói disponível antes de iniciar o treino offline.",
                    avatar: defaultAvatar,
                    options: hOpts,
                    onSelectOption: (hOpt) => {
                      if (!hOpt.heroId) return showPage("page_intro");
                      const durOpts = ["2", "4", "8", "12"].map((hr) => ({
                        text: `⏳ ${hr} horas — ${rates[hr]?.gold || 100} Coroas (+${rates[hr]?.exp || 300} EXP)`,
                        hours: hr
                      }));
                      durOpts.push({ text: "Voltar", hours: null });
                      window.dispatchEvent(new CustomEvent("show_npc_dialog", {
                        detail: {
                          speaker: npcData.name,
                          title: `Treinar ${hOpt.heroId}`,
                          text: "Escolha a duração do treinamento:",
                          avatar: defaultAvatar,
                          options: durOpts,
                          onSelectOption: (dOpt) => {
                            if (dOpt.hours) {
                              this.socket?.once("crach_train_result", (res) => {
                                window.dispatchEvent(new CustomEvent("show_npc_dialog", {
                                  detail: {
                                    speaker: npcData.name,
                                    title: npcData.title,
                                    text: res.text,
                                    avatar: defaultAvatar,
                                    options: [{ text: "Entendido, Jarl.", action: "goto_page", target: "page_intro" }],
                                    onSelectOption: () => showPage("page_intro")
                                  }
                                }));
                              });
                              this.socket?.emit("crach_train_start", { heroId: hOpt.heroId, hours: dOpt.hours });
                            } else showPage("page_intro");
                          }
                        }
                      }));
                    }
                  }
                }));
              });
              this.socket?.emit("crach_train_info");
            } else if (act === "crach_claim") {
              this.socket?.once("crach_claim_result", (res) => {
                window.dispatchEvent(new CustomEvent("show_npc_dialog", {
                  detail: {
                    speaker: npcData.name,
                    title: npcData.title,
                    text: res.text,
                    avatar: defaultAvatar,
                    options: [{ text: "Voltar", action: "goto_page", target: "page_intro" }],
                    onSelectOption: () => showPage("page_intro")
                  }
                }));
              });
              this.socket?.emit("crach_train_claim");
            } else if (act === "open_drakkar_lobby" || act === "crach_drakkar") {
              document.getElementById("modal-npc-dialog")?.classList.add("hidden");
              window.uiManager?.openDrakkarLobbyModal?.();
            } else if (act === "lucius_mission") {
              const cq = (uiMgr?.characterQuestProgress || {}).q_lucius_trovoada;
              const inv = uiMgr?.inventoryItems || [];
              const countItem = (id) => inv.filter((i) => i.item_id === id).reduce((s, i) => s + Number(i.quantity || 0), 0);
              const showSimple = (text, opts) => {
                window.dispatchEvent(new CustomEvent("show_npc_dialog", {
                  detail: {
                    speaker: npcData.name,
                    title: npcData.title,
                    text,
                    avatar: defaultAvatar,
                    options: opts,
                    onSelectOption: (o) => {
                      if (o.action === "accept_lucius") {
                        this.socket?.emit("quest_accept", { questId: "q_lucius_trovoada" });
                        document.getElementById("modal-npc-dialog")?.classList.add("hidden");
                      } else if (o.action === "turnin_lucius") {
                        this.socket?.emit("quest_turn_in", { questId: "q_lucius_trovoada", npcId: "lucius" });
                        document.getElementById("modal-npc-dialog")?.classList.add("hidden");
                      } else if (o.action === "back") {
                        showPage("page_intro");
                      } else {
                        document.getElementById("modal-npc-dialog")?.classList.add("hidden");
                      }
                    }
                  }
                }));
              };
              if (cq?.status === "completed") {
                showSimple("Já lhe entreguei a Trovoada Superiora. Não desperdice meu trabalho.", [{ text: "Voltar", action: "back" }, { text: "Até logo.", action: "close" }]);
              } else if (cq?.status === "active") {
                const az = countItem("alch_mutagenico_azul");
                const vm = countItem("alch_mutagenico_vermelho");
                const vd = countItem("alch_mutagenico_verde");
                if (az >= 2 && vm >= 2 && vd >= 2) {
                  showSimple("Vejo que trouxe todos os mutagênicos. Pronto para trocar pela Trovoada Superiora?", [
                    { text: "🎁 Entregar 2x Azul, 2x Vermelho, 2x Verde (Trovoada Superiora)", action: "turnin_lucius" },
                    { text: "Voltar", action: "back" }
                  ]);
                } else {
                  showSimple(`Ainda faltam mutagênicos (Azul: ${az}/2, Vermelho: ${vm}/2, Verde: ${vd}/2). Volte quando tiver todos.`, [
                    { text: "Voltar", action: "back" },
                    { text: "Até logo.", action: "close" }
                  ]);
                }
              } else {
                const distinctElixirs = new Set(
                  inv
                    .filter((i) => (i.type === "elixir" || String(i.item_id || "").startsWith("elixir_")) && Number(i.quantity || 0) > 0)
                    .map((i) => i.item_id)
                );
                if (distinctElixirs.size >= 2) {
                  showSimple(
                    "Tá..tudo bem,vejo que você investiu em elixires,me traga 2 mutagenicos azul,2 mutagenico vermelho,e 2 verdes que eu lhe entrego o melhor item alquimico que voce poderia ter",
                    [
                      { text: "Aceitar missão", action: "accept_lucius" },
                      { text: "Agora não.", action: "back" }
                    ]
                  );
                } else {
                  showSimple("Não..não a nenhum motivo ainda para eu te achar útil.", [{ text: "Voltar", action: "back" }, { text: "Até logo.", action: "close" }]);
                }
              }
            } else if (act === "morvim_mission") {
              const cq = (uiMgr?.characterQuestProgress || {}).q_morvim_zurbaran;
              const heroKey = String(this.localPlayer?.heroId || uiMgr?.localPlayerState?.heroId || "").toLowerCase();
              const showSimple = (text, opts) => {
                window.dispatchEvent(new CustomEvent("show_npc_dialog", {
                  detail: {
                    speaker: npcData.name,
                    title: npcData.title,
                    text,
                    avatar: defaultAvatar,
                    options: opts,
                    onSelectOption: (o) => {
                      if (o.action === "accept_morvim") {
                        this.socket?.emit("quest_accept", { questId: "q_morvim_zurbaran" });
                        document.getElementById("modal-npc-dialog")?.classList.add("hidden");
                      } else if (o.action === "turnin_morvim") {
                        this.socket?.emit("quest_turn_in", { questId: "q_morvim_zurbaran", npcId: "morvim" });
                        document.getElementById("modal-npc-dialog")?.classList.add("hidden");
                      } else if (o.action === "back") {
                        showPage("page_intro");
                      } else {
                        document.getElementById("modal-npc-dialog")?.classList.add("hidden");
                      }
                    }
                  }
                }));
              };
              if (cq?.status === "completed") {
                showSimple("Use o Elixir de Bunipp com sabedoria. Ainda há muito sobre Zurbarán que preciso descobrir.", [{ text: "Voltar", action: "back" }, { text: "Até logo.", action: "close" }]);
              } else if (cq?.status === "active") {
                if (Number(cq.progress || 0) >= 1) {
                  showSimple(
                    "Então foi isso que aquele mercador de espelhos revelou sobre Zurbarán... Terrível, mas eu precisava saber. Tome isto como prometido.",
                    [
                      { text: "🎁 Relatar o que Gaunter disse (Receber Elixir de Bunipp)", action: "turnin_morvim" },
                      { text: "Voltar", action: "back" }
                    ]
                  );
                } else {
                  showSimple("Ainda não falou com aquele careca segurando uma caveira? Pergunte a ele o que vai acontecer com Zurbarán daqui algumas décadas.", [
                    { text: "Voltar", action: "back" },
                    { text: "Até logo.", action: "close" }
                  ]);
                }
              } else if (heroKey === "ciri" || heroKey === "geralt") {
                showSimple(
                  "Hm..ok..já que insisti,vai até aquele careca ali segurando uma caveira,e pergunta pra ele o que vai acontecer com Zurbarán daqui algumas décadas..depois retorne a mim",
                  [
                    { text: "Aceitar missão", action: "accept_morvim" },
                    { text: "Agora não.", action: "back" }
                  ]
                );
              } else {
                showSimple("não...não tenho interesse na sua ajuda em nada.", [{ text: "Voltar", action: "back" }, { text: "Até logo.", action: "close" }]);
              }
            } else if (act === "magnus_mission") {
              const cq = (uiMgr?.characterQuestProgress || {}).q_magnus_bosses;
              const showSimple = (text, opts) => {
                window.dispatchEvent(new CustomEvent("show_npc_dialog", {
                  detail: {
                    speaker: npcData.name,
                    title: npcData.title,
                    text,
                    avatar: defaultAvatar,
                    options: opts,
                    onSelectOption: (o) => {
                      if (o.action === "accept_magnus") {
                        this.socket?.emit("quest_accept", { questId: "q_magnus_bosses" });
                        document.getElementById("modal-npc-dialog")?.classList.add("hidden");
                      } else if (o.action === "turnin_magnus") {
                        this.socket?.emit("quest_turn_in", { questId: "q_magnus_bosses", npcId: "magnus" });
                        document.getElementById("modal-npc-dialog")?.classList.add("hidden");
                      } else if (o.action === "back") {
                        showPage("page_intro");
                      } else {
                        document.getElementById("modal-npc-dialog")?.classList.add("hidden");
                      }
                    }
                  }
                }));
              };
              if (cq?.status === "completed") {
                showSimple("Você já concluiu minha prova e recebeu a Dirgon En Gowdie. Honre essa armadura.", [{ text: "Voltar", action: "back" }, { text: "Até logo.", action: "close" }]);
              } else if (cq?.status === "active") {
                const prog = Number(cq.progress || 0);
                if (prog >= 3) {
                  showSimple("Impressionante. Você derrotou três chefes diferentes do bestiário. Receba sua recompensa.", [
                    { text: "🎁 Receber Dirgon En Gowdie", action: "turnin_magnus" },
                    { text: "Voltar", action: "back" }
                  ]);
                } else {
                  showSimple(`Você já derrotou ${prog}/3 chefes diferentes do bestiário. Derrote 3 bosses de mapas diferentes e retorne até mim.`, [
                    { text: "Voltar", action: "back" },
                    { text: "Até logo.", action: "close" }
                  ]);
                }
              } else {
                showSimple(
                  "Claro!me mostre o que você sabe,derrote 3 monstros diferentes do bestiário e depois retorne até mim.",
                  [
                    { text: "Aceitar missão", action: "accept_magnus" },
                    { text: "Agora não.", action: "back" }
                  ]
                );
              }
            } else if (act === "altair_mission") {
              const cq = (uiMgr?.characterQuestProgress || {}).q_altair_feiticeiras;
              const inv = uiMgr?.inventoryItems || [];
              const sorceressTotal = inv
                .filter((i) => ["gwent_philippa", "gwent_filippa", "gwent_fringilla"].includes(String(i.item_id || "").toLowerCase()))
                .reduce((s, i) => s + Number(i.quantity || 0), 0);
              const showSimple = (text, opts) => {
                window.dispatchEvent(new CustomEvent("show_npc_dialog", {
                  detail: {
                    speaker: npcData.name,
                    title: npcData.title,
                    text,
                    avatar: defaultAvatar,
                    options: opts,
                    onSelectOption: (o) => {
                      if (o.action === "accept_altair") {
                        this.socket?.emit("quest_accept", { questId: "q_altair_feiticeiras" });
                        document.getElementById("modal-npc-dialog")?.classList.add("hidden");
                      } else if (o.action === "turnin_altair") {
                        this.socket?.emit("quest_turn_in", { questId: "q_altair_feiticeiras", npcId: "altair" });
                        document.getElementById("modal-npc-dialog")?.classList.add("hidden");
                      } else if (o.action === "back") {
                        showPage("page_intro");
                      } else {
                        document.getElementById("modal-npc-dialog")?.classList.add("hidden");
                      }
                    }
                  }
                }));
              };
              if (cq?.status === "completed") {
                showSimple("Já concluímos nossa troca. Faça bom uso das 40 cartas de Mephisto Vampiro Superior.", [{ text: "Voltar", action: "back" }, { text: "Até logo.", action: "close" }]);
              } else if (cq?.status === "active") {
                if (sorceressTotal >= 5) {
                  showSimple(`Vejo que reuniu ${sorceressTotal}/5 cartas de feiticeiras (Filippa / Fringilla Vigo). Deseja trocar por 40 cartas de Mephisto Vampiro Superior?`, [
                    { text: "🃏 Entregar 5 cartas de feiticeiras (40x Mephisto Vampiro Superior)", action: "turnin_altair" },
                    { text: "Voltar", action: "back" }
                  ]);
                } else {
                  showSimple(`Ainda faltam cartas de feiticeiras (Filippa Eilhart / Fringilla Vigo): ${sorceressTotal}/5. Volte quando tiver as 5.`, [
                    { text: "Voltar", action: "back" },
                    { text: "Até logo.", action: "close" }
                  ]);
                }
              } else {
                showSimple(
                  "Ok..estou em busca de feiticeiras que possam saber o paradeiro de minha irmã,então me entregue 5 cartas de feiticeiras que trocarei com você por algo que irá te ajudar muito.",
                  [
                    { text: "Aceitar missão", action: "accept_altair" },
                    { text: "Agora não.", action: "back" }
                  ]
                );
              }
            } else if (act === "trevor_mission") {
              const cq = (uiMgr?.characterQuestProgress || {}).q_trevor_wraiths;
              const showSimple = (text, opts) => {
                window.dispatchEvent(new CustomEvent("show_npc_dialog", {
                  detail: {
                    speaker: npcData.name,
                    title: npcData.title,
                    text,
                    avatar: defaultAvatar,
                    options: opts,
                    onSelectOption: (o) => {
                      if (o.action === "accept_trevor") {
                        this.socket?.emit("quest_accept", { questId: "q_trevor_wraiths" });
                        document.getElementById("modal-npc-dialog")?.classList.add("hidden");
                      } else if (o.action === "turnin_trevor") {
                        this.socket?.emit("quest_turn_in", { questId: "q_trevor_wraiths", npcId: "trevor" });
                        document.getElementById("modal-npc-dialog")?.classList.add("hidden");
                      } else if (o.action === "back") {
                        showPage("page_intro");
                      } else {
                        document.getElementById("modal-npc-dialog")?.classList.add("hidden");
                      }
                    }
                  }
                }));
              };
              if (cq?.status === "completed") {
                showSimple("Obrigado mais uma vez pela ajuda no cemitério. Cuide bem da Espada Élfica de Varus.", [{ text: "Voltar", action: "back" }, { text: "Até logo.", action: "close" }]);
              } else if (cq?.status === "active") {
                const prog = Number(cq.progress || 0);
                if (prog >= 20) {
                  showSimple("O cemitério finalmente está em paz para que eu possa homenagear Cerlina. Muito obrigado, receba esta lâmina.", [
                    { text: "🎁 Receber Espada Élfica de Varus", action: "turnin_trevor" },
                    { text: "Voltar", action: "back" }
                  ]);
                } else {
                  showSimple(`Progresso atual: ${prog}/20 Aparições derrotadas. Assim que limpar o cemitério, retorne até mim.`, [
                    { text: "Voltar", action: "back" },
                    { text: "Até logo.", action: "close" }
                  ]);
                }
              } else {
                showSimple(
                  "Claro! derrote 20 aparições para mim,assim terei o cemitério livre para prestar uma homenagem para minha querida Cerlina que infelizmente não está mais entre a gente.",
                  [
                    { text: "Aceitar missão", action: "accept_trevor" },
                    { text: "Agora não.", action: "back" }
                  ]
                );
              }
            } else if (act === "eliah_mission") {
              const cq = (uiMgr?.characterQuestProgress || {}).q_eliah_rubedo;
              const inv = uiMgr?.inventoryItems || [];
              const rubedoQty = inv.filter((i) => i.item_id === "mat_rubedo").reduce((s, i) => s + Number(i.quantity || 0), 0);
              const showSimple = (text, opts) => {
                window.dispatchEvent(new CustomEvent("show_npc_dialog", {
                  detail: {
                    speaker: npcData.name,
                    title: npcData.title,
                    text,
                    avatar: defaultAvatar,
                    options: opts,
                    onSelectOption: (o) => {
                      if (o.action === "accept_eliah") {
                        this.socket?.emit("quest_accept", { questId: "q_eliah_rubedo" });
                        document.getElementById("modal-npc-dialog")?.classList.add("hidden");
                      } else if (o.action === "turnin_eliah") {
                        this.socket?.emit("quest_turn_in", { questId: "q_eliah_rubedo", npcId: "eliah" });
                        document.getElementById("modal-npc-dialog")?.classList.add("hidden");
                      } else if (o.action === "back") {
                        showPage("page_intro");
                      } else {
                        document.getElementById("modal-npc-dialog")?.classList.add("hidden");
                      }
                    }
                  }
                }));
              };
              if (cq?.status === "completed") {
                showSimple("Os rubedos salvaram minha poção! Espero que o Amuleto da Raposa mantenha você longe de problemas.", [{ text: "Voltar", action: "back" }, { text: "Até logo.", action: "close" }]);
              } else if (cq?.status === "active") {
                if (rubedoQty >= 10) {
                  showSimple("Perfeito! Você conseguiu todos os 10 Rubedos. Aqui está o que prometi.", [
                    { text: "🎁 Entregar 10 Rubedos (Receber Amuleto da Raposa)", action: "turnin_eliah" },
                    { text: "Voltar", action: "back" }
                  ]);
                } else {
                  showSimple(`Você possui ${rubedoQty}/10 Rubedos. Traga 10 rubedos e eu entrego o Amuleto da Raposa.`, [
                    { text: "Voltar", action: "back" },
                    { text: "Até logo.", action: "close" }
                  ]);
                }
              } else {
                showSimple(
                  "Claro!eu estava precisando mesmo de alguns ingredientes para fazer uma poção,não sei se vai ter aqui nessa época..mas se você conseguir 10 rubedos me ajudaria muito.",
                  [
                    { text: "Aceitar missão", action: "accept_eliah" },
                    { text: "Agora não.", action: "back" }
                  ]
                );
              }
            } else if (act === "sigrith_mission") {
              const cq = (uiMgr?.characterQuestProgress || {}).q_sigrith_poder;
              const showSimple = (text, opts) => {
                window.dispatchEvent(new CustomEvent("show_npc_dialog", {
                  detail: {
                    speaker: npcData.name,
                    title: npcData.title,
                    text,
                    avatar: defaultAvatar,
                    options: opts,
                    onSelectOption: (o) => {
                      if (o.action === "accept_sigrith") {
                        this.socket?.emit("quest_accept", { questId: "q_sigrith_poder" });
                        document.getElementById("modal-npc-dialog")?.classList.add("hidden");
                      } else if (o.action === "turnin_sigrith") {
                        this.socket?.emit("quest_turn_in", { questId: "q_sigrith_poder", npcId: "sigrith" });
                        document.getElementById("modal-npc-dialog")?.classList.add("hidden");
                      } else if (o.action === "back") {
                        showPage("page_intro");
                      } else {
                        document.getElementById("modal-npc-dialog")?.classList.add("hidden");
                      }
                    }
                  }
                }));
              };
              if (cq?.status === "completed") {
                showSimple("Cuide bem da Bola de Cristal. Ela só responde uma vez por dia no horário de Brasília.", [{ text: "Voltar", action: "back" }, { text: "Até logo.", action: "close" }]);
              } else if (cq?.status === "active") {
                if (Number(cq.progress || 0) >= 1) {
                  showSimple("Senti toda essa energia mágica me restaurar! Muito obrigada, fique com minha Bola de Cristal.", [
                    { text: "🔮 Receber Bola de Cristal", action: "turnin_sigrith" },
                    { text: "Voltar", action: "back" }
                  ]);
                } else {
                  showSimple("Use uma habilidade de buff, cura ou suporte de custo alto de energia bem perto de mim para restaurar meu poder.", [
                    { text: "Voltar", action: "back" },
                    { text: "Até logo.", action: "close" }
                  ]);
                }
              } else {
                showSimple(
                  "Ah sim porfavor,eu estou precisando de um pouco de poder magico,minha magia por algum motivo só esta enfraquecendo,voce pode me ajudar?",
                  [
                    { text: "Aceitar missão", action: "accept_sigrith" },
                    { text: "Agora não.", action: "back" }
                  ]
                );
              }
            } else if (act === "diana_mission") {
              const cq = (uiMgr?.characterQuestProgress || {}).q_diana_espada;
              const showSimple = (text, opts) => {
                window.dispatchEvent(new CustomEvent("show_npc_dialog", {
                  detail: {
                    speaker: npcData.name,
                    title: npcData.title,
                    text,
                    avatar: defaultAvatar,
                    options: opts,
                    onSelectOption: (o) => {
                      if (o.action === "accept_diana") {
                        this.socket?.emit("quest_accept", { questId: "q_diana_espada" });
                        document.getElementById("modal-npc-dialog")?.classList.add("hidden");
                      } else if (o.action === "turnin_diana") {
                        this.socket?.emit("quest_turn_in", { questId: "q_diana_espada", npcId: "diana" });
                        document.getElementById("modal-npc-dialog")?.classList.add("hidden");
                      } else if (o.action === "back") {
                        showPage("page_intro");
                      } else {
                        document.getElementById("modal-npc-dialog")?.classList.add("hidden");
                      }
                    }
                  }
                }));
              };
              if (cq?.status === "completed") {
                showSimple("Haha, sabia que a Espada de Prata de Melitele ia cair bem em você! Continue ficando mais forte com ela.", [{ text: "Voltar", action: "back" }, { text: "Até logo.", action: "close" }]);
              } else if (cq?.status === "active") {
                const prog = Number(cq.progress || 0);
                if (prog >= 20) {
                  showSimple("Uau, 20 monstros derrotados com a Espada de Prata de Melitele! Pode ficar com ela e tome mais 400 moedas!", [
                    { text: "🎁 Receber 400 moedas (e manter a espada)", action: "turnin_diana" },
                    { text: "Voltar", action: "back" }
                  ]);
                } else {
                  showSimple(`Progresso: ${prog}/20 monstros derrotados com a Espada de Prata de Melitele equipada.`, [
                    { text: "Voltar", action: "back" },
                    { text: "Até logo.", action: "close" }
                  ]);
                }
              } else {
                showSimple(
                  "Pra já!toma essa espada,derrota 20 monstros com ela e depois volta até mim,quero ver se ela é boa hehe.",
                  [
                    { text: "Aceitar missão (Receber Espada de Prata de Melitele)", action: "accept_diana" },
                    { text: "Agora não.", action: "back" }
                  ]
                );
              }
            } else if (act === "ursulla_mission") {
              const cq = (uiMgr?.characterQuestProgress || {}).q_ursulla_300;
              const showSimple = (text, opts) => {
                window.dispatchEvent(new CustomEvent("show_npc_dialog", {
                  detail: {
                    speaker: npcData.name,
                    title: npcData.title,
                    text,
                    avatar: defaultAvatar,
                    options: opts,
                    onSelectOption: (o) => {
                      if (o.action === "accept_ursulla") {
                        this.socket?.emit("quest_accept", { questId: "q_ursulla_300" });
                        document.getElementById("modal-npc-dialog")?.classList.add("hidden");
                      } else if (o.action === "turnin_ursulla") {
                        this.socket?.emit("quest_turn_in", { questId: "q_ursulla_300", npcId: "ursulla" });
                        document.getElementById("modal-npc-dialog")?.classList.add("hidden");
                      } else if (o.action === "back") {
                        showPage("page_intro");
                      } else {
                        document.getElementById("modal-npc-dialog")?.classList.add("hidden");
                      }
                    }
                  }
                }));
              };
              if (cq?.status === "completed") {
                showSimple("Você provou seu valor. Use o Amuleto de Ursulla quando precisar de um monstro ao seu lado.", [{ text: "Voltar", action: "back" }, { text: "Até logo.", action: "close" }]);
              } else if (cq?.status === "active") {
                const prog = Number(cq.progress || 0);
                if (prog >= 300) {
                  showSimple("300 monstros derrotados... Impressionante. Você é digno do Amuleto de Ursulla.", [
                    { text: "🎁 Receber Amuleto de Ursulla", action: "turnin_ursulla" },
                    { text: "Voltar", action: "back" }
                  ]);
                } else {
                  showSimple(`Progresso: ${prog}/300 monstros derrotados. Só retorne até mim após derrotar os 300.`, [
                    { text: "Voltar", action: "back" },
                    { text: "Até logo.", action: "close" }
                  ]);
                }
              } else {
                showSimple(
                  "Claro,se for digno de meu tempo,só retorne até mim após derrotar 300 monstros...",
                  [
                    { text: "Aceitar missão", action: "accept_ursulla" },
                    { text: "Agora não.", action: "back" }
                  ]
                );
              }
            } else {
              document.getElementById("modal-npc-dialog")?.classList.add("hidden");
            }
          }
        }
      }));
    };

    const morvimQuest = (uiMgr?.characterQuestProgress || {}).q_morvim_zurbaran;
    if (npcId === "gaunter" && morvimQuest?.status === "active" && Number(morvimQuest.progress || 0) < 1) {
      window.dispatchEvent(new CustomEvent("show_npc_dialog", {
        detail: {
          speaker: npcData.name || "Gaunter O'Dimm",
          title: npcData.title || "Mestre dos Espelhos",
          text: "Você veio saber de Zurbarán não é?",
          avatar: defaultAvatar,
          options: [
            { text: "Sim, o que vai acontecer com Zurbarán?", action: "zurbaran_ask" },
            { text: "Não, quero falar sobre outro assunto.", action: "normal" }
          ],
          onSelectOption: (gOpt) => {
            if (gOpt.action === "zurbaran_ask") {
              this.socket?.emit("morvim_gaunter_talk");
              window.dispatchEvent(new CustomEvent("show_npc_dialog", {
                detail: {
                  speaker: npcData.name || "Gaunter O'Dimm",
                  title: npcData.title || "Mestre dos Espelhos",
                  text: "Certo!vou lhe contar o que vai acontecer...uma traição envolvendo frutos e amores proibidos despertará a ira de alguém que tem conhecimentos demais,conhecimentos até que não deveria ter,e fará uma péssima escolha,tomará a pior decisão da vida dessa pessoa,e muitas vidas serão perdidas",
                  avatar: defaultAvatar,
                  options: [
                    { text: "Voltar para Morvim.", action: "close" },
                    { text: "Falar sobre outros assuntos", action: "normal" }
                  ],
                  onSelectOption: (subOpt) => {
                    if (subOpt.action === "normal") showPage("page_intro");
                    else document.getElementById("modal-npc-dialog")?.classList.add("hidden");
                  }
                }
              }));
            } else {
              showPage("page_intro");
            }
          }
        }
      }));
      return;
    }

    showPage("page_intro");
  }

  setupAmbientAtmosphere() {
    this.ambientParticles = [];
    const countDust = 35;
    const countLeaves = 15;

    // 1. Partículas de Poeira e Névoa Sutil
    for (let i = 0; i < countDust; i++) {
      const g = this.add.graphics().setDepth(24);
      const size = Phaser.Math.Between(1, 2);
      g.fillStyle(0xe2d9c2, Phaser.Math.FloatBetween(0.25, 0.6));
      g.fillCircle(size, size, size);

      const p = {
        gfx: g,
        type: 'dust',
        x: Phaser.Math.Between(0, 1600),
        y: Phaser.Math.Between(0, 1400),
        vx: Phaser.Math.FloatBetween(0.08, 0.28),
        vy: Phaser.Math.FloatBetween(0.12, 0.38),
        swaySpeed: Phaser.Math.FloatBetween(0.001, 0.003),
        swayAmp: Phaser.Math.FloatBetween(12, 28),
        seed: Math.random() * 1000
      };
      g.setPosition(p.x, p.y);
      this.ambientParticles.push(p);
    }

    // 2. Folhas Secas de Outono Flutuando com o Vento
    const leafColors = [0xc26a21, 0xb45309, 0x9a3412, 0xd97706];
    for (let i = 0; i < countLeaves; i++) {
      const g = this.add.graphics().setDepth(24);
      const color = Phaser.Utils.Array.GetRandom(leafColors);
      const w = Phaser.Math.Between(3, 5);
      const h = Phaser.Math.Between(2, 4);
      g.fillStyle(color, Phaser.Math.FloatBetween(0.65, 0.9));
      g.fillEllipse(w / 2, h / 2, w, h);

      const p = {
        gfx: g,
        type: 'leaf',
        x: Phaser.Math.Between(0, 1600),
        y: Phaser.Math.Between(0, 1400),
        vx: Phaser.Math.FloatBetween(0.35, 0.8),
        vy: Phaser.Math.FloatBetween(0.3, 0.7),
        rotSpeed: Phaser.Math.FloatBetween(-0.03, 0.03),
        swaySpeed: Phaser.Math.FloatBetween(0.002, 0.004),
        swayAmp: Phaser.Math.FloatBetween(20, 40),
        seed: Math.random() * 1000
      };
      g.setPosition(p.x, p.y);
      this.ambientParticles.push(p);
    }
  }

  updateAmbientAtmosphere(time, delta) {
    if (!this.ambientParticles) return;
    const cam = this.cameras.main;
    const viewL = cam.worldView.x - 50;
    const viewR = cam.worldView.right + 50;
    const viewT = cam.worldView.y - 50;
    const viewB = cam.worldView.bottom + 50;
    const width = Math.max(1024, (this.currentMapWidth || 32) * 32);
    const height = Math.max(1024, (this.currentMapHeight || 32) * 32);

    for (const p of this.ambientParticles) {
      p.x += p.vx;
      p.y += p.vy;
      const sway = Math.sin((time + p.seed) * p.swaySpeed) * p.swayAmp;
      const currentX = p.x + sway;

      if (p.type === 'leaf') {
        p.gfx.rotation += p.rotSpeed;
      }

      if (p.y > height + 40 || p.y > viewB + 60) {
        p.y = Math.max(0, viewT - 30);
        p.x = Phaser.Math.Between(viewL - 50, viewR + 50);
      }
      if (currentX > width + 40 || currentX > viewR + 60) {
        p.x = Math.max(0, viewL - 30);
      }

      p.gfx.setPosition(currentX, p.y);
    }
  }

  setupWindowGlows(isVizima) {
    if (this.windowGlows) {
      for (const g of this.windowGlows) {
        if (g && g.destroy) g.destroy();
      }
    }
    this.windowGlows = [];

    // Apenas aplica iluminação de janelas em mapas urbanos com construções (Vizima)
    // Evita blocos ou quadrados amarelos no chão de mapas de campo aberto / ilhas
    if (!isVizima) return;

    // Coordenadas das janelas iluminadas das casas em Vizima
    const windowPoints = [
      { x: 236, y: 0, w: 22, h: 22, haloR: 20 },
      { x: 766, y: 346, w: 18, h: 20, haloR: 22 },
      { x: 796, y: 346, w: 18, h: 20, haloR: 22 },
      { x: 486, y: 814, w: 20, h: 22, haloR: 22 }
    ];

    for (const pt of windowPoints) {
      // Halo suave e difuso de luz quente (sem cortes retangulares ou blocos artificiais)
      const halo = this.add.graphics().setDepth(15);
      halo.fillStyle(0xff9922, 0.22);
      halo.fillCircle(pt.x + pt.w / 2, pt.y + pt.h / 2, pt.haloR);
      halo.fillStyle(0xffcc44, 0.35);
      halo.fillCircle(pt.x + pt.w / 2, pt.y + pt.h / 2, pt.haloR * 0.55);
      halo.setBlendMode(Phaser.BlendModes.ADD);
      this.windowGlows.push(halo);

      // Efeito sutil de cintilação de vela/lareira (pulsating glow)
      this.tweens.add({
        targets: halo,
        alpha: { from: 0.4, to: 0.8 },
        duration: Phaser.Math.Between(1400, 2400),
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut'
      });
    }
  }

  buildFallbackMap() {
    for (let x = 0; x < 2048; x += 32) {
      for (let y = 0; y < 1600; y += 32) {
        const t = this.add.image(x, y, "witcher_base_img");
        t.setCrop(0, 0, 32, 32);
        t.setOrigin(0).setDepth(1);
      }
    }
  }

  canPhaseThroughCollisions(playerObj = this.localPlayer) {
    const key = String(playerObj?.heroId || playerObj?.sprite || "").toLowerCase();
    return key === "vlodimir";
  }

  isSolid(worldX, worldY) {
    const maxPxX = this.mapWidthPx || ((this.currentMapWidth || 32) * 32);
    const maxPxY = this.mapHeightPx || ((this.currentMapHeight || 24) * 32);
    if (worldX < 0 || worldX >= maxPxX || worldY < 0 || worldY >= maxPxY) return true;
    if (!this.collisionGrid || !Array.isArray(this.collisionGrid)) return false;
    const stride = this.collisionGridWidth || this.currentMapWidth || 32;
    const maxRows = this.collisionGridHeight || this.currentMapHeight || 24;
    const tx = Math.floor(worldX / 32);
    const ty = Math.floor(worldY / 32);
    if (tx < 0 || tx >= stride || ty < 0 || ty >= maxRows) return true;
    const idx = ty * stride + tx;
    if (idx < 0 || idx >= this.collisionGrid.length) return true;
    return this.collisionGrid[idx] === 1;
  }

  isFootprintSolid(px, py) {
    return (
      this.isSolid(px - 9, py) ||
      this.isSolid(px + 9, py) ||
      this.isSolid(px, py - 6) ||
      this.isSolid(px, py + 6)
    );
  }

  isEntityBlocked(_tx, _ty, _curX = null, _curY = null) {
    // Padrão MMORPG 2D: sem colisão sólida entre entidades (colide apenas com obstáculos do mapa via isSolid)
    return false;
  }

  performUnstuckJump() {
    if (!this.localPlayerSprite || this.isDead || this._isJumpingUnstuck) return;
    if (this.slimeRootUntil && Date.now() < this.slimeRootUntil) {
      window.uiManager?.showNotification?.("Você está preso na gosma! Aguarde a paralisia acabar.", "warning");
      return;
    }
    const now = Date.now();
    if (now - (this._lastUnstuckJumpMs || 0) < 2000) return;

    const curX = this.localPlayerSprite.x;
    const curY = this.localPlayerSprite.y;
    let freePos = null;
    const dirs = [
      [0, -1], [1, 0], [0, 1], [-1, 0],
      [1, -1], [1, 1], [-1, 1], [-1, -1]
    ];
    for (let r = 24; r <= 192; r += 16) {
      for (const [dx, dy] of dirs) {
        const px = curX + dx * r;
        const py = curY + dy * r;
        if (!this.isSolid(px, py) && !this.isEntityBlocked(px, py)) {
          freePos = { x: px, y: py };
          break;
        }
      }
      if (freePos) break;
    }
    if (!freePos) {
      window.uiManager?.showGameToast?.("Nenhum ponto livre encontrado por perto.", "warning");
      return;
    }

    this._lastUnstuckJumpMs = now;
    this._isJumpingUnstuck = true;
    const spr = this.localPlayerSprite;
    const startX = curX;
    const startY = curY;

    this.tweens.addCounter({
      from: 0,
      to: 1,
      duration: 220,
      ease: "Sine.easeInOut",
      onUpdate: (tw) => {
        const t = tw.getValue();
        const lx = Phaser.Math.Linear(startX, freePos.x, t);
        const ly = Phaser.Math.Linear(startY, freePos.y, t);
        const arcY = Math.sin(t * Math.PI) * 24;
        spr.x = lx;
        spr.y = ly - arcY;
        if (this.localPlayerShadow) this.localPlayerShadow.setPosition(lx, ly);
        if (this.localPlayerNameText) this.localPlayerNameText.setPosition(lx, spr.y - spr.displayHeight - 6);
      },
      onComplete: () => {
        spr.x = freePos.x;
        spr.y = freePos.y;
        if (this.localPlayerShadow) this.localPlayerShadow.setPosition(freePos.x, freePos.y);
        if (this.localPlayerNameText) this.localPlayerNameText.setPosition(freePos.x, freePos.y - spr.displayHeight - 6);
        this._isJumpingUnstuck = false;
        this.socket?.emit("player_unstuck_jump", { x: freePos.x, y: freePos.y });
      }
    });
  }

  update(time, delta) {
    this.updateAmbientAtmosphere(time, delta);
    this.updateTargetSelectionIndicator(time);
    this.updateActiveWeaponOverlays();
    if (this._isLoadingMapAssets || this.isMapTransitioning) return;
    if (!this.localPlayerSprite || !this.socket) return;
    if (this.isDead) return;
    // Não processa movimento se estiver digitando em chat ou formulários
    if (document.activeElement && (document.activeElement.tagName === "INPUT" || document.activeElement.tagName === "TEXTAREA" || document.activeElement.tagName === "SELECT")) return;

    // Atualiza indicador de Zona Segura mesmo quando parado (ex: logo ao entrar/nascer no mapa)
    this.updateSafeZoneHud(this.localPlayerSprite.x, this.localPlayerSprite.y);

    // Fail-safe anti-travamento: se o personagem estiver preso em um tile sólido, liberta para o espaço livre mais próximo
    const canPhase = this.canPhaseThroughCollisions(this.localPlayer);
    if (!canPhase && this.isSolid(this.localPlayerSprite.x, this.localPlayerSprite.y)) {
      const curX = this.localPlayerSprite.x;
      const curY = this.localPlayerSprite.y;
      let freePos = null;
      for (let r = 16; r <= 96; r += 16) {
        const testDirs = [
          { x: 0, y: r }, { x: 0, y: -r }, { x: r, y: 0 }, { x: -r, y: 0 },
          { x: r, y: r }, { x: -r, y: r }, { x: r, y: -r }, { x: -r, y: -r }
        ];
        for (const d of testDirs) {
          if (!this.isSolid(curX + d.x, curY + d.y)) {
            freePos = { x: curX + d.x, y: curY + d.y };
            break;
          }
        }
        if (freePos) break;
      }
      if (freePos) {
        this.localPlayerSprite.x = freePos.x;
        this.localPlayerSprite.y = freePos.y;
        this._moveSeq = (this._moveSeq || 0) + 1;
        this.socket.emit("player_move_input", { x: freePos.x, y: freePos.y, seq: this._moveSeq });
      }
    }

    // Velocidade ágil e fluida sincronizada 1:1 com o servidor (~210-230 px/s nos mapas HD)
    const dt = Math.min((delta || 16.6) / 1000, 0.05);
    // Interpolação contínua a 60 FPS para outros jogadores e monstros (zero "patinação" ou travamento)
    this.interpolateRemoteEntities(dt);

    const serverSpeed = Number(this.localPlayer?.speed) || 0;
    const serverScale = Number(this.localPlayer?.baseSpeedScale) || 1.1;
    const baseSpeed = serverSpeed > 0 ? serverSpeed : Math.round((Number(this.localPlayer?.moveSpeed) || 125) * serverScale);
    let dx = 0;
    let dy = 0;

    const isNpcDialogOpen = !document.getElementById("modal-npc-dialog")?.classList.contains("hidden");
    const activeFxList = Array.isArray(this.localPlayer?.activeEffects) ? this.localPlayer.activeEffects : [];
    const hasFx = (...names) => activeFxList.some(ef => names.includes(String(ef.key || ef.k || "").toLowerCase()));

    const vignetteEl = document.getElementById("witcher-vignette-overlay");
    if (vignetteEl) {
      vignetteEl.classList.toggle("hypnosis-vignette", hasFx("hypnosis"));
      vignetteEl.classList.toggle("time-stop-filter", hasFx("time_stop"));
    }

    const isImmobilized = hasFx("freeze", "stun", "paralyze", "sleep", "root", "fear", "time_stop")
      || Boolean(this.slimeRootUntil && Date.now() < this.slimeRootUntil);

    if (!isNpcDialogOpen && !isImmobilized) {
      if (this.unstuckKey && Phaser.Input.Keyboard.JustDown(this.unstuckKey)) {
        this.performUnstuckJump();
      }
      if (this.cursors.left.isDown || this.wasd.A.isDown) dx -= 1;
      if (this.cursors.right.isDown || this.wasd.D.isDown) dx += 1;
      if (this.cursors.up.isDown || this.wasd.W.isDown) dy -= 1;
      if (this.cursors.down.isDown || this.wasd.S.isDown) dy += 1;

      if (this.mobileMove.normX !== 0 || this.mobileMove.normY !== 0) {
        dx += this.mobileMove.normX;
        dy += this.mobileMove.normY;
      }

      if ((dx !== 0 || dy !== 0) && hasFx("confusion")) {
        dx = -dx;
        dy = -dy;
      }

      const manualKeyHeld = Boolean(
        this.cursors.left.isDown || this.wasd.A.isDown ||
        this.cursors.right.isDown || this.wasd.D.isDown ||
        this.cursors.up.isDown || this.wasd.W.isDown ||
        this.cursors.down.isDown || this.wasd.S.isDown ||
        Math.abs(this.mobileMove.normX || 0) > 0.05 ||
        Math.abs(this.mobileMove.normY || 0) > 0.05
      );

      if (manualKeyHeld || dx !== 0 || dy !== 0) {
        this.clickMoveTarget = null;
        this.autoWalkTarget = null;
        this.movePath = null;
        if (this.followTargetId) {
          this.followTargetId = null;
          this.followTargetName = null;
          window.dispatchEvent(new CustomEvent("cancel_party_follow"));
        }
        if (this.autoAttackTargetId) {
          this.autoAttackTargetId = null;
        }
      } else if (this.autoAttackTargetId) {
        // Modo Aproximação Automática para Ataque Base (Slot 1) via Clique / Toque
        const targetMon = this.monsters.get(this.autoAttackTargetId);
        if (!targetMon || !targetMon.visible || targetMon.isDying) {
          this.autoAttackTargetId = null;
        } else {
          const fdx = targetMon.x - this.localPlayerSprite.x;
          const fdy = targetMon.y - this.localPlayerSprite.y;
          const fdist = Math.hypot(fdx, fdy);
          const heroKey = this.localPlayer?.heroId || this.localPlayer?.sprite || "geralt";
          const attackRange = (heroKey === "lambert") ? 350 : 65; // Lambert dispara de longa distância
          if (fdist > attackRange) {
            dx = fdx / fdist;
            dy = fdy / fdist;
          } else {
            this.autoAttackTargetId = null;
            this.castSkill(1);
          }
        }
      } else if (this.followTargetId) {
        // Modo Seguir Aliado automático
        const allyObj = this.otherPlayers.get(this.followTargetId);
        const allySprite = allyObj?.sprite || allyObj;
        if (allySprite && allySprite.x !== undefined) {
          const fdx = allySprite.x - this.localPlayerSprite.x;
          const fdy = allySprite.y - this.localPlayerSprite.y;
          const fdist = Math.hypot(fdx, fdy);
          if (fdist > 60) {
            dx = fdx / fdist;
            dy = fdy / fdist;
          }
        } else {
          this.followTargetId = null;
        }
      }
    }

    if (hasFx("slippery") && !isImmobilized) {
      const lenS = Math.hypot(dx, dy);
      const targetVx = lenS > 0 ? (dx / lenS) : 0;
      const targetVy = lenS > 0 ? (dy / lenS) : 0;
      this._slipperyVx = (this._slipperyVx || 0) * 0.90 + targetVx * 0.14;
      this._slipperyVy = (this._slipperyVy || 0) * 0.90 + targetVy * 0.14;
      if (Math.hypot(this._slipperyVx, this._slipperyVy) > 0.04) {
        dx = this._slipperyVx;
        dy = this._slipperyVy;
      }
    } else {
      this._slipperyVx = 0;
      this._slipperyVy = 0;
    }

    if (dx !== 0 || dy !== 0) {
      // Normalização diagonal para velocidade constante
      const len = Math.hypot(dx, dy);
      const ndx = (dx / len) * baseSpeed * dt;
      const ndy = (dy / len) * baseSpeed * dt;

      let nextX = this.localPlayerSprite.x;
      let nextY = this.localPlayerSprite.y;

      // Colisão em X e Y independente 1:1 com Player.validateAndMove (4 pontos: ±9x, ±6y)
      const curX = this.localPlayerSprite.x;
      const curY = this.localPlayerSprite.y;
      const canMoveX = canPhase || (!this.isFootprintSolid(nextX + ndx, nextY)
        && !this.isEntityBlocked(nextX + ndx, nextY, curX, curY));
      if (canMoveX) {
        nextX += ndx;
      }

      const canMoveY = canPhase || (!this.isFootprintSolid(nextX, nextY + ndy)
        && !this.isEntityBlocked(nextX, nextY + ndy, curX, curY));
      if (canMoveY) {
        nextY += ndy;
      }

      // Limites do mapa usando as dimensões reais do Parallax / Tiles em pixels
      const maxW = (this.mapWidthPx || ((this.currentMapWidth || 32) * 32)) - 16;
      const maxH = (this.mapHeightPx || ((this.currentMapHeight || 24) * 32)) - 16;
      nextX = Math.max(16, Math.min(maxW, nextX));
      nextY = Math.max(32, Math.min(maxH, nextY));

      const targetX = nextX;
      const targetY = nextY;

      const now = Date.now();
      window.WitcherAudio?.playSfx("step", 360);
      const movedEnough = Math.abs(targetX - (this._lastSentMoveX ?? -9999)) > 0.5 || Math.abs(targetY - (this._lastSentMoveY ?? -9999)) > 0.5;
      if (movedEnough && (now - (this.lastInputTime || 0)) >= 55) {
        this.lastInputTime = now;
        this._lastSentMoveX = targetX;
        this._lastSentMoveY = targetY;
        this._moveSeq = (this._moveSeq || 0) + 1;
        this.socket.emit("player_move_input", { x: targetX, y: targetY, seq: this._moveSeq });
      }

      this.isLocalMoving = true;
      this._lastLocalMoveAt = Date.now();
      this.localPlayerSprite.x = targetX;
      this.localPlayerSprite.y = targetY;
      this.localPlayerNameText.x = targetX;
      this.localPlayerNameText.y = targetY - this.localPlayerSprite.displayHeight - 6;
      if (this.localPlayerShadow) {
        this.localPlayerShadow.setPosition(targetX, targetY);
      }
      if (this.localPlayerSprite._protectionFx?.aura) {
        this.localPlayerSprite._protectionFx.aura.setPosition(targetX, targetY - 16);
      }
      if (this.localPlayerSprite._protectionFx?.txt) {
        this.localPlayerSprite._protectionFx.txt.setPosition(targetX, targetY - 55);
      }

      // Atualiza badge discreta de Zona Segura na HUD
      this.updateSafeZoneHud(targetX, targetY);

      // Gatilho de Passar por Cima (Player Touch / On Step) — usa tile nativo do editor (dividido por mapScale)
      const tileWorldPx = 32 * (this.currentMapScale || 1.0);
      const curTileX = Math.floor(targetX / tileWorldPx);
      const curTileY = Math.floor(targetY / tileWorldPx);
      if (this.lastTileX !== curTileX || this.lastTileY !== curTileY) {
        this.lastTileX = curTileX;
        this.lastTileY = curTileY;
        if (this.mapEvents) {
          const stepEvent = this.mapEvents.find(e => {
            if (e.trigger !== 1 && e.trigger !== "PLAYER_STEP" && e.triggerTypeNum !== 1) return false;
            const ew = Math.max(1, e.width || e.w || 1);
            const eh = Math.max(1, e.height || e.h || 1);
            return curTileX >= e.x && curTileX < e.x + ew && curTileY >= e.y && curTileY < e.y + eh;
          });
          if (stepEvent) {
            if (stepEvent.confirmText) {
              const declKey = `${stepEvent.id}:${curTileX}:${curTileY}`;
              if (this._confirmingStepEventId === stepEvent.id || this._declinedStepEventTile === declKey) {
                // já confirmando ou recusado neste tile
              } else {
                this._confirmingStepEventId = stepEvent.id;
                const promptFn = typeof window.customConfirm === "function"
                  ? window.customConfirm
                  : (msg) => Promise.resolve(window.confirm(msg));
                promptFn(stepEvent.confirmText, stepEvent.confirmTitle || stepEvent.name || "Teleporte")
                  .then((ok) => {
                    this._confirmingStepEventId = null;
                    if (ok) {
                      this._declinedStepEventTile = null;
                      this.socket.emit("player_step_event", { eventId: stepEvent.id, tileX: curTileX, tileY: curTileY });
                    } else {
                      this._declinedStepEventTile = declKey;
                    }
                  })
                  .catch(() => { this._confirmingStepEventId = null; });
              }
            } else {
              this.socket.emit("player_step_event", { eventId: stepEvent.id, tileX: curTileX, tileY: curTileY });
            }
          } else {
            this._declinedStepEventTile = null;
          }
        }
      }

      // Câmera Dinâmica Cinematográfica: Look-Ahead suave na direção do movimento (com arredondamento de pixel para nitidez HD)
      const targetLookX = dx !== 0 ? (dx > 0 ? 50 : -50) : 0;
      const targetLookY = dy !== 0 ? (dy > 0 ? 38 : -38) : 0;
      if (!this.camLookAhead) this.camLookAhead = { x: 0, y: 0 };
      this.camLookAhead.x += (targetLookX - this.camLookAhead.x) * 0.06;
      this.camLookAhead.y += (targetLookY - this.camLookAhead.y) * 0.06;
      this.cameras.main.setFollowOffset(-this.camLookAhead.x, -this.camLookAhead.y);

      // Animação de caminhada com cadência suave
      const spriteKey = this.localPlayerSprite.texture?.key || this.localPlayer.sprite || "geralt";
      if (Math.abs(dx) > Math.abs(dy)) {
        this.localPlayer.facing = dx > 0 ? "right" : "left";
      } else {
        this.localPlayer.facing = dy > 0 ? "down" : "up";
      }

      this._lastLocalMovingTime = time;

      if (!this.isAttacking) {
        this.ensureHeroAnimations(spriteKey);
        const cleanKey = spriteKey.replace(/^hero_/, "");
        const facing = this.localPlayer.facing || "down";
        const animCandidates = [
          `${spriteKey}_walk_${facing}`,
          `hero_${cleanKey}_walk_${facing}`,
          `${cleanKey}_walk_${facing}`
        ];
        const foundAnim = animCandidates.find(k => this.anims.exists(k));
        if (foundAnim) {
          this.localPlayerSprite.anims.timeScale = Math.max(0.85, Math.min(1.5, baseSpeed / 195));
          this.localPlayerSprite.anims.play(foundAnim, true);
        }
      }
    } else {
      this.isLocalMoving = false;
      // Quando parado, a câmera volta suavemente para o centro do herói
      if (this.camLookAhead) {
        this.camLookAhead.x += (0 - this.camLookAhead.x) * 0.05;
        this.camLookAhead.y += (0 - this.camLookAhead.y) * 0.05;
        this.cameras.main.setFollowOffset(-this.camLookAhead.x, -this.camLookAhead.y);
      }

      // Parado - preserva a direção com postura neutra com tolerância de 100ms para evitar micro-cortes
      if (!this.isAttacking) {
        const timeSinceMove = time - (this._lastLocalMovingTime || 0);
        if (timeSinceMove > 100) {
          const spriteKey = this.localPlayerSprite.texture?.key || this.localPlayer.sprite || "geralt";
          const facing = this.localPlayer.facing || "down";
          if (this.localPlayerSprite.anims.isPlaying) {
            this.localPlayerSprite.anims.stop();
          }
          const neutralFrame = this.getNeutralFrame(spriteKey, facing);
          this.localPlayerSprite.setFrame(neutralFrame);
        }
      }
    }

    // Profundidade visual dinâmica baseada na coordenada Y (Y-Sorting estrito a partir de 100)
    const localDepth = 100 + Math.floor(this.localPlayerSprite.y);
    this.localPlayerSprite.setDepth(localDepth);
    if (this.localPlayerNameText) {
      this.localPlayerNameText.x = this.localPlayerSprite.x;
      this.localPlayerNameText.y = this.localPlayerSprite.y - this.localPlayerSprite.displayHeight - 6;
      this.localPlayerNameText.setDepth(localDepth + 1);
    }
    if (this.localPlayerShadow) {
      this.localPlayerShadow.setPosition(this.localPlayerSprite.x, this.localPlayerSprite.y);
      this.localPlayerShadow.setDepth(localDepth - 1);
    }
    this.updateEntityStatusBadges("local", this.localPlayerNameText || this.localNameTag, this._localEffects || []);
    this.updateEntityStatusAura("local", this.localPlayerSprite, this._localEffects || []);
  }

  /**
   * Interpolação contínua a 60+ FPS (independente de frame rate) para outros jogadores e monstros,
   * mantendo sombra nos pés, placa de nome, barra de HP e Y-Sorting sincronizados no mesmo frame.
   */
  interpolateRemoteEntities(dt) {
    const lerpAlpha = 1 - Math.exp(-12 * Math.max(0.001, dt));

    // 1. Outros Jogadores
    for (const pSprite of this.otherPlayers.values()) {
      if (pSprite._targetX !== undefined && pSprite._targetY !== undefined) {
        const oldX = pSprite.x;
        const oldY = pSprite.y;
        pSprite.x = Phaser.Math.Linear(pSprite.x, pSprite._targetX, lerpAlpha);
        pSprite.y = Phaser.Math.Linear(pSprite.y, pSprite._targetY, lerpAlpha);

        const moveDist = Math.hypot(pSprite.x - oldX, pSprite.y - oldY);
        const speedPxSec = moveDist / Math.max(0.008, dt);
        if (pSprite.anims && pSprite.anims.isPlaying) {
          pSprite.anims.timeScale = Math.max(0.75, Math.min(1.5, speedPxSec / 190));
        }

        const opDepth = 100 + Math.floor(pSprite.y);
        pSprite.setDepth(opDepth);
        if (pSprite.shadow) {
          pSprite.shadow.setPosition(pSprite.x, pSprite.y);
          pSprite.shadow.setDepth(opDepth - 1);
        }
        if (pSprite.nameTag) {
          pSprite.nameTag.x = pSprite.x;
          pSprite.nameTag.y = pSprite.y - pSprite.displayHeight - 6;
          pSprite.nameTag.setDepth(opDepth + 1);
        }
      }
    }

    // 2. Monstros
    for (const mSprite of this.monsters.values()) {
      if (!mSprite.visible || mSprite.isDying) continue;
      if (mSprite._targetX !== undefined && mSprite._targetY !== undefined) {
        const oldX = mSprite.x;
        const oldY = mSprite.y;
        mSprite.x = Phaser.Math.Linear(mSprite.x, mSprite._targetX, lerpAlpha);
        mSprite.y = Phaser.Math.Linear(mSprite.y, mSprite._targetY, lerpAlpha);

        const moveDist = Math.hypot(mSprite.x - oldX, mSprite.y - oldY);
        const speedPxSec = moveDist / Math.max(0.008, dt);
        if (mSprite.anims && mSprite.anims.isPlaying) {
          mSprite.anims.timeScale = Math.max(0.65, Math.min(1.45, speedPxSec / 105));
        }

        const mDepth = 100 + Math.floor(mSprite.y);
        mSprite.setDepth(mDepth);
        if (mSprite.shadow) {
          mSprite.shadow.setPosition(mSprite.x, mSprite.y);
          mSprite.shadow.setDepth(mDepth - 1);
        }
        const isBoss = !!mSprite._isBoss;
        if (mSprite.nameTag) {
          mSprite.nameTag.x = mSprite.x;
          mSprite.nameTag.y = mSprite.y - mSprite.displayHeight - (isBoss ? 24 : 14);
          mSprite.nameTag.setDepth(mDepth + 1);
        }
        if (mSprite.hpBar && mSprite._hp !== undefined && mSprite._maxHp) {
          this.drawMonsterHpBar(mSprite, mSprite._hp, mSprite._maxHp, isBoss, mDepth);
        }
      }
    }
  }

  drawMonsterHpBar(mSprite, hp, maxHp, isBoss, mDepth) {
    if (!mSprite.hpBar) return;
    mSprite.hpBar.clear();
    mSprite.hpBar.setDepth(mDepth + 1);
    const barW = isBoss ? 64 : 36;
    const barH = isBoss ? 7 : 5;
    const barY = mSprite.y - mSprite.displayHeight - (isBoss ? 10 : 6);

    if (isBoss) {
      mSprite.hpBar.fillStyle(0x000000, 0.85);
      mSprite.hpBar.fillRect(mSprite.x - barW / 2 - 3, barY - 2, barW + 6, barH + 4);
      mSprite.hpBar.lineStyle(2, 0xd4af37, 1);
      mSprite.hpBar.strokeRect(mSprite.x - barW / 2 - 2, barY - 1, barW + 4, barH + 2);
      mSprite.hpBar.fillStyle(0xf1c40f, 1);
      mSprite.hpBar.fillTriangle(mSprite.x - 5, barY - 1, mSprite.x + 5, barY - 1, mSprite.x, barY - 6);
    } else {
      mSprite.hpBar.fillStyle(0x000000, 0.95);
      mSprite.hpBar.fillRect(mSprite.x - barW / 2 - 1, barY - 1, barW + 2, barH + 2);
    }

    mSprite.hpBar.fillStyle(0x221111, 0.9);
    mSprite.hpBar.fillRect(mSprite.x - barW / 2, barY, barW, barH);

    const isAllyNpcBar = Boolean(mSprite.isArenaNpc || mSprite.isAlliedSummon);
    const hpPercent = Math.max(0, hp / maxHp);
    const fillW = Math.round(barW * hpPercent);
    if (fillW > 0) {
      const mainColor = isAllyNpcBar ? 0x38a169 : (isBoss ? 0xc53030 : 0xe53e3e);
      const highlightColor = isAllyNpcBar ? 0x68d391 : (isBoss ? 0xfbd38d : 0xff8888);
      mSprite.hpBar.fillStyle(mainColor, 1);
      mSprite.hpBar.fillRect(mSprite.x - barW / 2, barY, fillW, barH);
      mSprite.hpBar.fillStyle(highlightColor, 0.7);
      mSprite.hpBar.fillRect(mSprite.x - barW / 2, barY, fillW, isBoss ? 2 : 1);
    }

    // Barra/Contador compacto de Mecânica Especial (Gárgula 160s Regen / Ekkimu 30s Crítico)
    const st = mSprite._specialTimer;
    if (st && st.remainingMs > 0 && st.totalMs > 0) {
      const tBarY = barY + barH + 3;
      const pct = Math.max(0, Math.min(1, st.remainingMs / st.totalMs));
      const tColor = st.type === "crit" ? 0xf6e05e : 0x63b3ed;
      mSprite.hpBar.fillStyle(0x000000, 0.85);
      mSprite.hpBar.fillRect(mSprite.x - barW / 2 - 1, tBarY - 1, barW + 2, 5);
      mSprite.hpBar.fillStyle(tColor, 1);
      mSprite.hpBar.fillRect(mSprite.x - barW / 2, tBarY, Math.round(barW * pct), 3);
      if (!mSprite.timerTag) {
        mSprite.timerTag = this.add.text(mSprite.x, tBarY + 6, "", {
          fontSize: "9px", fontFamily: "Cinzel, serif", fontStyle: "bold",
          color: "#f6e05e", stroke: "#000000", strokeThickness: 3
        }).setOrigin(0.5, 0).setDepth(mDepth + 2);
      }
      const secs = Math.ceil(st.remainingMs / 1000);
      mSprite.timerTag.setVisible(true);
      mSprite.timerTag.setColor(st.type === "crit" ? "#f6e05e" : "#90cdf4");
      mSprite.timerTag.setText(`⏱ ${secs}s ${st.label}`);
      mSprite.timerTag.setPosition(mSprite.x, tBarY + 5);
      mSprite.timerTag.setDepth(mDepth + 2);
    } else if (mSprite.timerTag) {
      mSprite.timerTag.destroy();
      mSprite.timerTag = null;
    }
  }

  handleWorldUpdate(rawData) {
    if (rawData?.mapId && this.currentMapId && rawData.mapId !== this.currentMapId) {
      return;
    }
    if (Number.isFinite(Number(rawData?.mapEpoch)) && this.currentMapEpoch > 0 && Number(rawData.mapEpoch) < this.currentMapEpoch) {
      return;
    }
    if (this.isMapTransitioning && (!rawData?.mapId || (this._pendingTransitionMapId && rawData.mapId !== this._pendingTransitionMapId))) {
      return;
    }
    if (this._pendingTransitionResolve && (!rawData?.mapId || rawData.mapId === this._pendingTransitionMapId)) {
      const resFn = this._pendingTransitionResolve;
      this._pendingTransitionResolve = null;
      queueMicrotask(() => resFn());
    }
    let data = rawData;
    // Fase 5 (5.2): Decodificador de delta compacto (AOI) para manter compatibilidade total com o renderer
    if (rawData && rawData.d === 1) {
      if (!this._worldPlayersCache) this._worldPlayersCache = new Map();
      if (!this._worldMonstersCache) this._worldMonstersCache = new Map();
      if (rawData.fr) {
        this._worldPlayersCache.clear();
        this._worldMonstersCache.clear();
      }

      if (Array.isArray(rawData.rp)) {
        for (const id of rawData.rp) this._worldPlayersCache.delete(id);
      }
      if (Array.isArray(rawData.rm)) {
        for (const id of rawData.rm) {
          this._worldMonstersCache.delete(id);
          const ms = this.monsters.get(id);
          if (ms) {
            if (ms.shadow) ms.shadow.destroy();
            if (ms.nameTag) ms.nameTag.destroy();
            if (ms.hpBar) ms.hpBar.destroy();
            if (ms.timerTag) {
              ms.timerTag.destroy();
              ms.timerTag = null;
            }
            ms.destroy();
            this.monsters.delete(id);
          }
        }
      }
      if (Array.isArray(rawData.p)) {
        for (const cp of rawData.p) {
          const prev = this._worldPlayersCache.get(cp.i) || { id: cp.i };
          if (cp.n !== undefined) prev.name = cp.n;
          if (cp.s !== undefined) prev.sprite = cp.s;
          if (cp.x !== undefined) prev.x = cp.x;
          if (cp.y !== undefined) prev.y = cp.y;
          if (cp.f !== undefined) prev.facing = cp.f;
          if (cp.m !== undefined) prev.isMoving = Boolean(cp.m);
          if (cp.h !== undefined) prev.hp = cp.h;
          if (cp.mh !== undefined) prev.maxHp = cp.mh;
          if (cp.l !== undefined) prev.level = cp.l;
          if (cp.d !== undefined) prev.isDead = Boolean(cp.d);
          if (cp.au !== undefined) prev.activeAura = cp.au;
          this._worldPlayersCache.set(cp.i, prev);
        }
      }
      if (Array.isArray(rawData.m)) {
        let needFullSync = false;
        for (const cm of rawData.m) {
          const existing = this._worldMonstersCache.get(cm.i);
          if (!existing && cm.n === undefined && cm.s === undefined) {
            needFullSync = true;
            continue;
          }
          const prev = existing || { id: cm.i, instanceId: cm.i };
          if (cm.c !== undefined) prev.code = cm.c;
          if (cm.n !== undefined) prev.name = cm.n;
          if (cm.s !== undefined) prev.sprite = cm.s;
          if (cm.sc !== undefined) prev.scale = cm.sc;
          if (cm.x !== undefined) prev.x = cm.x;
          if (cm.y !== undefined) prev.y = cm.y;
          if (cm.f !== undefined) prev.facing = cm.f;
          if (cm.mv !== undefined) prev.isMoving = Boolean(cm.mv);
          if (cm.h !== undefined) prev.hp = cm.h;
          if (cm.mh !== undefined) prev.maxHp = cm.mh;
          if (cm.l !== undefined) prev.level = cm.l;
          if (cm.st !== undefined) prev.state = cm.st;
          if (cm.ib !== undefined) prev.isBoss = Boolean(cm.ib);
          if (cm.im !== undefined) prev.isMiniBoss = Boolean(cm.im);
          if (cm.tr !== undefined) prev.tier = cm.tr;
          if (cm.ia !== undefined) prev.isArenaNpc = Boolean(cm.ia);
          if (cm.pb !== undefined) prev.phaseBar = cm.pb;
          if (cm.it !== undefined) prev.isIntangible = Boolean(cm.it);
          if (cm.tm !== undefined) prev.specialTimer = cm.tm;
          this._worldMonstersCache.set(cm.i, prev);
        }
        if (needFullSync) {
          const nowSync = Date.now();
          if (nowSync - (this._lastForcedWorldSyncAt || 0) > 1200) {
            this._lastForcedWorldSyncAt = nowSync;
            this.socket?.emit("request_world_sync");
          }
        }
      }
      data = {
        t: rawData.t,
        players: Array.from(this._worldPlayersCache.values()),
        monsters: Array.from(this._worldMonstersCache.values())
      };
    }
    if (!data || !Array.isArray(data.players) || !Array.isArray(data.monsters)) return;

    // Pausa renderização de entidades enquanto os assets reais do mapa estão carregando
    if (this._isLoadingMapAssets) {
      this._pendingWorldData = data;
      return;
    }
    this._lastWorldData = data;

    window.dispatchEvent(new CustomEvent("world_entities_update", {
      detail: { players: data.players, monsters: data.monsters }
    }));

    // 1. Sincroniza outros jogadores
    const activePIds = new Set();
    for (const p of data.players) {
      const isLocal = this.localPlayer && (
        p.id === this.localPlayer.id ||
        (this.socket && p.socketId === this.socket.id) ||
        (p.userId && p.userId === this.localPlayer.userId)
      );
      if (isLocal) {
        window.dispatchEvent(new CustomEvent("local_player_update", { detail: p }));
        if (p.speed) this.localPlayer.speed = p.speed;
        if (p.moveSpeed) this.localPlayer.moveSpeed = p.moveSpeed;
        if (this.localPlayerSprite) {
          if (p.sprite && this.localPlayerSprite._currentAppliedHeroKey !== p.sprite) {
            this.localPlayer.sprite = p.sprite;
            this.applyHeroAppearance(this.localPlayerSprite, p.sprite, this.localPlayer.facing || "down");
          }
          this.syncPlayerAuraVisual?.(this.localPlayerSprite, p.activeAura);
          // Reconciliação autoritativa com janela de drenagem de 600ms (zero puxão durante/logo após movimento)
          const drift = Math.hypot(p.x - this.localPlayerSprite.x, p.y - this.localPlayerSprite.y);
          const isMovingLocally = Boolean(this.mobileMove && (Math.abs(this.mobileMove.normX) > 0.05 || Math.abs(this.mobileMove.normY) > 0.05)) || Boolean(this.isLocalMoving);
          const inMoveGrace = isMovingLocally
            || (Date.now() - (this._lastLocalMoveAt || 0) < 550)
            || (Date.now() - (this._lastSkillCastAt || 0) < 550);
          const serverSeq = Number(p.lastMoveSeq);
          const clientSeq = this._moveSeq || 0;
          const serverCaughtUp = clientSeq === 0 ? (!Number.isFinite(serverSeq) || serverSeq >= 0) : (Number.isFinite(serverSeq) && serverSeq >= clientSeq);
          if (serverCaughtUp && !inMoveGrace) {
            const recordWorldPull = (reason, toX, toY) => {
              const d = Math.round(Math.hypot(toX - this.localPlayerSprite.x, toY - this.localPlayerSprite.y));
              if (d <= 40) return;
              const entry = {
                ts: Date.now(),
                source: "world_update",
                fromX: Math.round(this.localPlayerSprite.x),
                fromY: Math.round(this.localPlayerSprite.y),
                toX: Math.round(toX),
                toY: Math.round(toY),
                dist: d,
                moveSeq: clientSeq,
                serverSeq: Number.isFinite(serverSeq) ? serverSeq : null,
                reason
              };
              if (!Array.isArray(window.__PULL_DIAG)) window.__PULL_DIAG = [];
              window.__PULL_DIAG.push(entry);
              if (window.__PULL_DIAG.length > 50) window.__PULL_DIAG.shift();
              console.warn("[PULL-DETECTED]", entry);
            };
            if (drift > 260) {
              recordWorldPull("desync_gt_260", p.x, p.y);
              this.localPlayerSprite.x = p.x;
              this.localPlayerSprite.y = p.y;
            } else if (drift >= 24) {
              const nextWx = Phaser.Math.Linear(this.localPlayerSprite.x, p.x, 0.22);
              const nextWy = Phaser.Math.Linear(this.localPlayerSprite.y, p.y, 0.22);
              recordWorldPull("idle_lerp", nextWx, nextWy);
              this.localPlayerSprite.x = nextWx;
              this.localPlayerSprite.y = nextWy;
            }
          }
        }
        continue;
      }
      activePIds.add(p.id);
      let pSprite = this.otherPlayers.get(p.id);

      if (!pSprite) {
        const pKey = p.sprite || "geralt";
        const initialPDepth = 100 + Math.floor(p.y);
        pSprite = this.add.sprite(p.x, p.y, pKey, 0);
        this.applyHeroAppearance(pSprite, pKey, p.facing || "down");
        pSprite.setDepth(initialPDepth);
        pSprite.shadow = this.add.ellipse(p.x, p.y, 28, 10, 0x000000, 0.35).setDepth(initialPDepth - 1);
        pSprite.nameTag = this.add.text(p.x, p.y - pSprite.displayHeight - 6, p.name, {
          fontFamily: '"Cinzel", "MedievalSharp", Georgia, serif',
          fontSize: "11px",
          fontStyle: "bold",
          color: "#ffffff",
          stroke: "#000000",
          strokeThickness: 3,
          resolution: 3
        }).setOrigin(0.5).setDepth(initialPDepth + 1);
        pSprite.setInteractive({ useHandCursor: true });
        pSprite.playerId = p.id;
        pSprite.playerName = p.name;
        pSprite._targetX = p.x;
        pSprite._targetY = p.y;
        this.otherPlayers.set(p.id, pSprite);
      }

      // Oculta sprite de jogadores remotos enquanto estiverem mortos aguardando respawn
      if (p.isDead) {
        this.resetSpriteTransform(pSprite);
        this.updateEntityStatusBadges(p.id, null, []);
        this.updateEntityStatusAura(p.id, pSprite, []);
        pSprite.setVisible(false);
        if (pSprite.shadow) pSprite.shadow.setVisible(false);
        if (pSprite.nameTag) pSprite.nameTag.setVisible(false);
        continue;
      } else if (!pSprite.visible) {
        this.resetSpriteTransform(pSprite);
        pSprite.setVisible(true);
        if (pSprite.shadow) pSprite.shadow.setVisible(true);
        if (pSprite.nameTag) pSprite.nameTag.setVisible(true);
      }

      // Define alvo de interpolação contínua (processada a 60 FPS no update())
      pSprite._targetX = p.x;
      pSprite._targetY = p.y;
      if (Math.hypot(p.x - pSprite.x, p.y - pSprite.y) > 180) {
        pSprite.x = p.x;
        pSprite.y = p.y;
      }

      const pKey = p.sprite || "geralt";
      if (p.name && pSprite.nameTag && pSprite.playerName !== p.name) {
        pSprite.playerName = p.name;
        pSprite.nameTag.setText(p.name);
      }
      this.syncPlayerAuraVisual?.(pSprite, p.activeAura);
      this.updateEntityStatusBadges(p.id, pSprite.nameTag, p.effects || []);
      this.updateEntityStatusAura(p.id, pSprite, p.effects || []);
      if (pSprite._currentAppliedHeroKey !== pKey) {
        pSprite.heroKey = pKey;
        this.applyHeroAppearance(pSprite, pKey, p.facing || "down");
      }
      const actualPKey = pSprite.texture?.key || pKey;
      if (p.isMoving) {
        pSprite._lastMoveTime = Date.now();
        this.ensureHeroAnimations(actualPKey);
        const cleanPKey = actualPKey.replace(/^hero_/, "");
        const facing = p.facing || "down";
        const animCandidates = [
          `${actualPKey}_walk_${facing}`,
          `hero_${cleanPKey}_walk_${facing}`,
          `${cleanPKey}_walk_${facing}`
        ];
        const foundAnim = animCandidates.find(k => this.anims.exists(k));
        if (foundAnim) {
          pSprite.anims.play(foundAnim, true);
        }
      } else {
        const timeSinceMove = Date.now() - (pSprite._lastMoveTime || 0);
        if (timeSinceMove > 120) {
          if (pSprite.anims.isPlaying) {
            pSprite.anims.stop();
          }
          const neutralFrame = this.getNeutralFrame(actualPKey, p.facing || 'down');
          pSprite.setFrame(neutralFrame);
        }
      }
    }

    for (const [id, sprite] of this.otherPlayers.entries()) {
      if (!activePIds.has(id)) {
        this._destroyOtherPlayerSprite(sprite);
        this.otherPlayers.delete(id);
      }
    }

    // 2. Sincroniza Monstros (reconcilia ausentes e atualiza/cria presentes)
    const activeMIds = new Set(data.monsters.map((m) => m.instanceId));
    for (const id of Array.from(this.monsters.keys())) {
      if (!activeMIds.has(id)) {
        this._removeMonsterSprite(id);
      }
    }
    for (const m of data.monsters) {
      let mSprite = this.monsters.get(m.instanceId);

      if (!mSprite) {
        const mKey = m.sprite;
        if (!mKey) continue;
        if (!this.isSlicedSpriteReady(mKey)) {
          const mMeta = window.SPRITES_MANIFEST?.[mKey];
          if (mMeta && mMeta.url && this.load) {
            this._pendingMonsterLoads = this._pendingMonsterLoads || new Set();
            if (!this._pendingMonsterLoads.has(mKey)) {
              this._pendingMonsterLoads.add(mKey);
              if (this._loadSheetOnce(mKey, mMeta)) {
                this.load.once(`filecomplete-spritesheet-${mKey}`, () => {
                  this._pendingMonsterLoads?.delete(mKey);
                  this._repairSpriteSheetIfNeeded(mKey, mMeta);
                  if (this.isSlicedSpriteReady(mKey)) {
                    if (window.enableHeroMipmap) window.enableHeroMipmap(mKey);
                    this.ensureHeroAnimations(mKey);
                    this.rescalePendingSprites?.();
                    if (this._lastWorldData && !this.isMapTransitioning) {
                      queueMicrotask(() => this.handleWorldUpdate(this._lastWorldData));
                    }
                  }
                });
                this.load.start();
              }
            }
          }
          continue;
        }
        const initialMDepth = 100 + Math.floor(m.y);
        if (window.enableHeroMipmap) window.enableHeroMipmap(mKey);
        this.ensureHeroAnimations(mKey);
        const mMeta = window.SPRITES_MANIFEST?.[mKey];
        mSprite = this.add.sprite(m.x, m.y, mKey, 0).setOrigin(0.5, 0.96).setDepth(initialMDepth).setVisible(true);
        mSprite._isBoss = Boolean(m.isBoss || m.is_boss === 1);
        mSprite.monsterCode = m.templateId || m.code || m.name?.toLowerCase();
        this.applyMonsterScale(mSprite, m);
        const shadowW = Math.round(Math.max(24, mSprite.displayWidth * 0.48));
        const shadowH = Math.round(Math.max(8, shadowW * 0.34));
        mSprite.shadow = this.add.ellipse(m.x, m.y, shadowW, shadowH, 0x000000, 0.35).setDepth(initialMDepth - 1);
        mSprite.hpBar = this.add.graphics().setDepth(initialMDepth + 1);
        mSprite._targetX = m.x;
        mSprite._targetY = m.y;

        const monsterLevel = Number(m.level) > 0 ? Number(m.level) : 1;
        const safeMonName = m.name || m.code || "Criatura";
        const rawCodeLower = String(m.templateId || m.code || safeMonName || "").toLowerCase();
        const isMysteryPomar = this.currentMapId === "pomarbranco" && (rawCodeLower === "verdum" || rawCodeLower === "lugubre");
        const isShowcaseTaverna = this.currentMapId === "taverna" && Boolean(m.stationary || m.isShowcase || Number(m.y || 0) <= 9 * 32);
        const monCodeLow = String(m.templateId || m.code || m.name || "").toLowerCase();
        const isUdalrykMon = monCodeLow === "udalryk";
        const isJuniorMon = monCodeLow === "filho_da_puta_junior";
        const displayName = isMysteryPomar
          ? "?"
          : (isUdalrykMon
              ? "UDALRYK"
              : (isJuniorMon
                  ? "Filho da Puta Júnior"
                  : (isShowcaseTaverna
                      ? safeMonName.toUpperCase()
                      : (m.isBoss ? `👑 Nv. ${monsterLevel} · ${safeMonName}` : `Nv. ${monsterLevel} · ${safeMonName}`))));
        if (isShowcaseTaverna && mSprite.hpBar) {
          mSprite.hpBar.setVisible(false);
        }
        mSprite.nameTag = this.add.text(m.x, m.y - mSprite.displayHeight - 14, displayName, {
          fontFamily: '"Cinzel", "MedievalSharp", Georgia, serif',
          fontSize: (isMysteryPomar || isJuniorMon) ? "13px" : (isShowcaseTaverna ? "11px" : (m.isBoss ? "12px" : "10px")),
          fontStyle: "bold",
          color: (isMysteryPomar || isJuniorMon) ? "#ffd700" : (isUdalrykMon ? "#68d391" : (isShowcaseTaverna ? "#f5e6c8" : (m.isBoss ? "#f6e05e" : "#fc8181"))),
          stroke: isJuniorMon ? "#111111" : "#000000",
          strokeThickness: isJuniorMon ? 4 : 3,
          resolution: 3
        }).setOrigin(0.5).setDepth(initialMDepth + 1);

        mSprite.setInteractive({ useHandCursor: true });
        mSprite.instanceId = m.instanceId;
        mSprite.monsterCode = m.templateId || m.code || m.name?.toLowerCase();
        mSprite.on("pointerdown", (pointer, localX, localY, event) => {
          event?.stopPropagation?.();
          pointer?.event?.stopPropagation?.();
          this._entityClickHandledAt = performance.now();
          const q7 = window.uiManager?.characterQuestProgress?.q_dlc_07;
          if (String(mSprite.monsterCode || "").toLowerCase() === "dlc_boss_darko" && q7?.status === "active" && Number(q7?.progress || 0) === 0) {
            this.socket?.emit("dlc_interact_darko");
            return;
          }
          this.handleWorldClick(mSprite.x, mSprite.y - (mSprite.displayHeight * 0.4), pointer?.x || 0, pointer?.y || 0);
        });
        const mcLower = String(mSprite.monsterCode || "").toLowerCase();
        if (this.currentMapId === "pomarbranco" && mcLower === "verdum") {
          const baseSx = mSprite.scaleX;
          const baseSy = mSprite.scaleY;
          this.tweens.add({
            targets: mSprite,
            scaleX: baseSx * 1.07,
            scaleY: baseSy * 1.07,
            duration: 380,
            yoyo: true,
            repeat: -1,
            ease: "Sine.easeInOut"
          });
          const vibTimer = this.time.addEvent({
            delay: 95,
            loop: true,
            callback: () => {
              if (!mSprite.active || mSprite.isDying) return;
              mSprite.setOrigin(0.5 + (Math.random() * 0.04 - 0.02), 0.96 + (Math.random() * 0.02 - 0.01));
            }
          });
          this._pomarTimers = this._pomarTimers || [];
          this._pomarTimers.push(vibTimer);
        } else if (this.currentMapId === "pomarbranco" && mcLower === "lugubre") {
          const mistOuter = this.add.ellipse(mSprite.x, mSprite.y - 12, 74, 34, 0x93c5fd, 0.28).setDepth(initialMDepth - 1);
          const mistInner = this.add.ellipse(mSprite.x, mSprite.y - 22, 54, 46, 0xe0f2fe, 0.22).setDepth(initialMDepth + 1);
          mSprite._iceMistOuter = mistOuter;
          mSprite._iceMistInner = mistInner;
          this.tweens.add({
            targets: [mistOuter, mistInner],
            alpha: { from: 0.16, to: 0.42 },
            scaleX: { from: 0.90, to: 1.18 },
            scaleY: { from: 0.90, to: 1.14 },
            duration: 1100,
            yoyo: true,
            repeat: -1,
            ease: "Sine.easeInOut"
          });
          const followMistTimer = this.time.addEvent({
            delay: 60,
            loop: true,
            callback: () => {
              if (!mSprite.active || mSprite.isDying) {
                mistOuter.setVisible(false);
                mistInner.setVisible(false);
                return;
              }
              mistOuter.setVisible(true).setPosition(mSprite.x, mSprite.y - 12).setDepth((mSprite.depth || 100) - 1);
              mistInner.setVisible(true).setPosition(mSprite.x, mSprite.y - 22).setDepth((mSprite.depth || 100) + 1);
            }
          });
          this._pomarVisuals = this._pomarVisuals || [];
          this._pomarTimers = this._pomarTimers || [];
          this._pomarVisuals.push(mistOuter, mistInner);
          this._pomarTimers.push(followMistTimer);
        }
        this.monsters.set(m.instanceId, mSprite);
      }

      if (m.state === "DEAD") {
        this.handleMonsterDeath(m.instanceId, mSprite);
      } else {
        if (mSprite.isDying) continue;
        const mTexKey = mSprite.texture?.key || m.sprite;
        mSprite.setVisible(this.isSlicedSpriteReady(mTexKey));
        if (!mSprite.input || !mSprite.input.enabled) {
          mSprite.setInteractive({ useHandCursor: true });
        }

        if (mSprite._appliedMonsterScaleKey !== mTexKey || mSprite.displayHeight > 120.5) {
          this.applyMonsterScale(mSprite, m);
          const shadowW = Math.round(Math.max(24, mSprite.displayWidth * 0.45));
          const shadowH = Math.round(Math.max(8, shadowW * 0.32));
          if (mSprite.shadow) {
            mSprite.shadow.setSize(shadowW, shadowH);
          }
          if (mSprite.nameTag) {
            mSprite.nameTag.setY(m.y - mSprite.displayHeight - (mSprite._isBoss ? 24 : 14));
          }
        }

        if (mSprite.shadow) {
          mSprite.shadow.setVisible(true);
          mSprite.shadow.setPosition(mSprite.x, mSprite.y + 1);
        }
        const isShowcaseTaverna = this.currentMapId === "taverna" && Boolean(m.stationary || m.isShowcase || Number(m.y || 0) <= 9 * 32);
        mSprite.hpBar.setVisible(!isShowcaseTaverna);
        mSprite.nameTag.setVisible(true);

        const monsterLevel = Number(m.level) > 0 ? Number(m.level) : 1;
        const safeMonName = m.name || m.code || "Criatura";
        const monCodeLowUpd = String(m.templateId || m.code || safeMonName || "").toLowerCase();
        const isUdalrykUpd = monCodeLowUpd === "udalryk";
        const isJuniorUpd = monCodeLowUpd === "filho_da_puta_junior";
        const displayName = isUdalrykUpd
          ? "UDALRYK"
          : (isJuniorUpd
              ? "Filho da Puta Júnior"
              : (isShowcaseTaverna
                  ? safeMonName.toUpperCase()
                  : (m.isBoss ? `👑 Nv. ${monsterLevel} · ${safeMonName}` : `Nv. ${monsterLevel} · ${safeMonName}`)));
        if (mSprite.nameTag && mSprite.nameTag.text !== displayName) {
          mSprite.nameTag.setText(displayName);
          if (isJuniorUpd) mSprite.nameTag.setColor?.("#ffd700");
          else if (isUdalrykUpd) mSprite.nameTag.setColor?.("#68d391");
        }

        // Passiva Especial IA: Invisibilidade (Alfa 0.22)
        const targetAlpha = m.isInvisible ? 0.22 : 1;
        mSprite.alpha = targetAlpha;
        if (mSprite.nameTag) mSprite.nameTag.alpha = targetAlpha;
        if (mSprite.hpBar) mSprite.hpBar.alpha = targetAlpha;

        // Passiva Especial IA: Teletransporte ou Salto Brusco
        const distToTarget = Math.hypot(mSprite.x - m.x, mSprite.y - m.y);
        if (m.teleported || distToTarget > 180) {
          mSprite.x = m.x;
          mSprite.y = m.y;
          mSprite._targetX = m.x;
          mSprite._targetY = m.y;
          if (m.teleported) {
            this.showFloatingText(m.x, m.y - 20, "TELEPORTE!", "#bd93f9", false);
            mSprite.setTint(0xbd93f9);
            this.time.delayedCall(220, () => mSprite.clearTint());
          }
        } else {
          // Interpolação contínua processada a 60 FPS no update()
          mSprite._targetX = m.x;
          mSprite._targetY = m.y;
        }
        mSprite._hp = m.hp;
        mSprite._specialTimer = m.specialTimer || null;
        mSprite._maxHp = m.maxHp;
        mSprite._isBoss = !!m.isBoss;

        const mDepth = 100 + Math.floor(mSprite.y);
        mSprite.setDepth(mDepth);
        if (mSprite.shadow) {
          mSprite.shadow.setPosition(mSprite.x, mSprite.y);
          mSprite.shadow.setDepth(mDepth - 1);
        }
        // Fase 5 (5.6): Nametag e barra de HP apenas do alvo, hover, boss ou proximidade (<= 220px)
        const distToLocal = this.localPlayerSprite
          ? Math.hypot(mSprite.x - this.localPlayerSprite.x, mSprite.y - this.localPlayerSprite.y)
          : 0;
        const showOverhead = Boolean(
          mSprite._isBoss ||
          mSprite.isArenaNpc ||
          mSprite.isAlliedSummon ||
          mSprite._isHovered ||
          m.id === this.selectedTargetId ||
          m.id === this.combatTargetId ||
          distToLocal <= 220
        );
        mSprite.isArenaNpc = Boolean(m.isArenaNpc || m.isAlliedSummon);
        if (mSprite.nameTag) {
          mSprite.nameTag.setVisible(showOverhead);
          mSprite.nameTag.x = mSprite.x;
          mSprite.nameTag.y = mSprite.y - mSprite.displayHeight - (mSprite._isBoss ? 24 : 14);
          mSprite.nameTag.setDepth(mDepth + 1);
        }
        if (showOverhead) {
          this.drawMonsterHpBar(mSprite, m.hp, m.maxHp, mSprite._isBoss, mDepth);
        } else if (mSprite.hpBar) {
          mSprite.hpBar.clear();
        }

        const sKey = mSprite.texture?.key || m.sprite || "endriuga";
        const cleanMKey = String(sKey).replace(/^hero_/, "").toLowerCase();
        this.ensureHeroAnimations(sKey);

        // Regra especial Necroso: HP crítico (<= 20%) usa exclusivamente os frames [3, 11, 15] (4, 12, 16)
        if (cleanMKey === "necroso" && m.maxHp > 0 && (m.hp / m.maxHp) <= 0.20 && this.anims.exists("necroso_critical")) {
          mSprite.anims.play("necroso_critical", true);
        } else if (cleanMKey === "liche" && mSprite._inLicheTeleport) {
          // Aguarda término dos frames especiais [2, 5, 8] de teletransporte/intangibilidade
        } else if (cleanMKey === "liche" && mSprite._prevLicheX !== undefined && Math.hypot(m.x - mSprite._prevLicheX, m.y - mSprite._prevLicheY) > 75 && this.anims.exists("liche_teleport")) {
          mSprite._inLicheTeleport = true;
          mSprite.setAlpha(0.75);
          mSprite.anims.play("liche_teleport", true);
          mSprite.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
            if (mSprite && mSprite.active) {
              mSprite._inLicheTeleport = false;
              mSprite.setAlpha(1);
            }
          });
        } else if (m.isMoving || GameScene.CONTINUOUS_FLYING_SPRITES.has(cleanMKey)) {
          mSprite._lastMoveTime = Date.now();
          const mFacing = m.facing || 'down';
          const animCandidates = [
            `${sKey}_walk_${mFacing}`,
            `hero_${cleanMKey}_walk_${mFacing}`,
            `${cleanMKey}_walk_${mFacing}`
          ];
          const foundAnim = animCandidates.find(k => this.anims.exists(k));
          if (foundAnim) {
            mSprite.anims.play(foundAnim, true);
          }
        } else {
          const timeSinceMove = Date.now() - (mSprite._lastMoveTime || 0);
          if (timeSinceMove > 150) {
            if (mSprite.anims.isPlaying) {
              mSprite.anims.stop();
            }
            const neutralFrame = this.getNeutralFrame(sKey, m.facing || 'down');
            mSprite.setFrame(neutralFrame);
          }
        }
        if (cleanMKey === "liche") {
          mSprite._prevLicheX = m.x;
          mSprite._prevLicheY = m.y;
        }
      }
    }
  }

  startBombAimMode(item) {
    this.cancelBombAimMode();
    this._bombAimItem = item;
    this._bombAimGfx = this.add.graphics().setDepth(99999);
    const idLow = String(item.item_id || item.code || "").toLowerCase();
    this._bombAimShape = idLow.includes("samum") ? "square" : "circle";
    this._bombAimRadius = idLow.includes("ventos") || idLow.includes("northern") ? 160 : (idLow.includes("samum") ? 96 : 288);
    if (this.localPlayerSprite) this._drawBombAimPreview(this.localPlayerSprite.x, this.localPlayerSprite.y);
    if (this.game?.canvas) this.game.canvas.style.cursor = "crosshair";
  }

  _drawBombAimPreview(wx, wy) {
    if (!this._bombAimGfx) return;
    const g = this._bombAimGfx;
    g.clear();
    g.lineStyle(2, 0xf6e05e, 0.95);
    g.fillStyle(0xf6ad55, 0.18);
    const r = this._bombAimRadius || 160;
    if (this._bombAimShape === "square") {
      g.fillRect(wx - r, wy - r, r * 2, r * 2);
      g.strokeRect(wx - r, wy - r, r * 2, r * 2);
    } else {
      g.fillCircle(wx, wy, r);
      g.strokeCircle(wx, wy, r);
    }
  }

  cancelBombAimMode() {
    this._bombAimItem = null;
    if (this._bombAimGfx) {
      this._bombAimGfx.destroy();
      this._bombAimGfx = null;
    }
    if (this.game?.canvas) this.game.canvas.style.cursor = "default";
  }

  _hasOpenHtmlModal() {
    return Boolean(document.querySelector(
      ".modal-overlay:not(.hidden), .witcher-modal:not(.hidden), #modal-npc-shop:not(.hidden), #modal-hattori-forge:not(.hidden), #modal-arminho-lab:not(.hidden), #modal-market:not(.hidden), #modal-auction:not(.hidden), #modal-npc-dialog:not(.hidden), #npc-dialog:not(.hidden)"
    ));
  }

  handleWorldClick(worldX, worldY, screenX, screenY) {
    if (this._isLoadingMapAssets || this.isMapTransitioning) return;
    if (this._hasOpenHtmlModal()) return;

    // Clique em Espelho Invisível (Casa das Lágrimas) dispara interação mesmo se tiver colisão no tile
    const mapEvs = this._activeMapEvents || this.currentMapData?.events || this.currentMap?.events || [];
    if (Array.isArray(mapEvs) && mapEvs.length > 0 && this.localPlayerSprite) {
      const mScale = Number(this.currentMapScale || 1.0);
      for (const ev of mapEvs) {
        const acts = ev?.thenActions || ev?.actions || [];
        if (acts.some((a) => a?.type === "mirror_random_teleport")) {
          const ex = ((Number(ev.x) || 0) * 32 + 16) * mScale;
          const ey = ((Number(ev.y) || 0) * 32 + 16) * mScale;
          if (Math.hypot(worldX - ex, worldY - ey) <= 40 * mScale && Math.hypot(this.localPlayerSprite.x - ex, this.localPlayerSprite.y - ey) <= 180 * mScale) {
            this.socket?.emit("tile_interact", { eventId: ev.id, tileX: ev.x, tileY: ev.y });
            return;
          }
        }
      }
    }

    if (this.slimeRootUntil && Date.now() < this.slimeRootUntil) return;
    // -1. Modo de mira de bomba: clique/toque arremessa a bomba exatamente em (worldX, worldY)
    if (this._bombAimItem) {
      const bomb = this._bombAimItem;
      this.cancelBombAimMode();
      this.socket?.emit("use_item", { inventoryId: bomb.id, targetX: Math.round(worldX), targetY: Math.round(worldY) });
      return;
    }

    // 0. Prioridade: Clique/toque próximo de NPCs visíveis (garante interação em PC e Mobile)
    if (this.npcSprites && this.npcSprites.size > 0) {
      for (const npc of this.npcSprites.values()) {
        if (!npc || npc.localHidden || !npc.sprite || !npc.sprite.visible) continue;
        const bodyCenterY = npc.sprite.y - ((npc.sprite.displayHeight || 48) * 0.45);
        if (Math.hypot(worldX - npc.sprite.x, worldY - bodyCenterY) <= 38) {
          npc.openDialog?.();
          return;
        }
      }
    }

    // 1. Prioridade: Toque / Clique em monstros (Tap-to-Target para Mobile e Desktop)
    for (const [id, sprite] of this.monsters.entries()) {
      if (sprite.visible && !sprite.isDying) {
        const bodyCenterY = sprite.y - (sprite.displayHeight * 0.4);
        const hitRadius = Math.max(36, sprite.displayWidth * 0.6);
        if (Math.hypot(worldX - sprite.x, worldY - bodyCenterY) <= hitRadius) {
          this.selectedTargetId = id;
          this.combatTargetId = id;
          this.updateTargetRing(sprite.x, sprite.y);
          window.dispatchEvent(new CustomEvent("monster_target_selected", {
            detail: { id, sprite: sprite.texture?.key, x: sprite.x, y: sprite.y }
          }));

          // Item 4: Clique normal ou toque executa o ataque base (Slot 1)
          const distToMon = Math.hypot(sprite.x - this.localPlayerSprite.x, sprite.y - this.localPlayerSprite.y);
          const heroKey = this.localPlayer?.heroId || this.localPlayer?.sprite || "geralt";
          const attackRange = (heroKey === "lambert") ? 350 : 65;
          if (distToMon <= attackRange) {
            this.autoAttackTargetId = null;
            this.castSkill(1);
          } else {
            this.autoAttackTargetId = id;
          }
          return;
        }
      }
    }

    // Clique no chão desmarca o alvo anterior e cancela auto-ataque
    this.autoAttackTargetId = null;
    if (this.selectedTargetId) {
      this.selectedTargetId = null;
      if (this.targetSelectionSprite) this.targetSelectionSprite.setVisible(false);
      window.dispatchEvent(new CustomEvent("monster_target_deselected"));
    }

    // 2. Verifica clique/toque em outros jogadores para Menu de Interação Social (Amigo, Grupo, Seguir)
    for (const [id, sprite] of this.otherPlayers.entries()) {
      const torsoY = sprite.y - 24;
      if (Math.hypot(worldX - sprite.x, worldY - torsoY) <= 46 || Math.hypot(worldX - sprite.x, worldY - sprite.y) <= 40) {
        const cached = this._worldPlayersCache?.get?.(id);
        const pName = sprite.playerName || cached?.name || "Jogador";
        const pLvl = Number(cached?.level || sprite.playerLevel || 1);
        window.dispatchEvent(new CustomEvent("player_clicked", {
          detail: {
            player: { id, name: pName, level: pLvl },
            id,
            name: pName,
            screenX,
            screenY
          }
        }));
        return;
      }
    }

    // 3. Efeito visual de clique no chão (Anel rúnico pulsante)
    this.showClickMarker(worldX, worldY);

    // 4. Verifica clique em eventos do mapa (Leiloeiro, Correio, Placas, Áreas de Teleporte)
    const tileWorldPx = 32 * (this.currentMapScale || 1.0);
    const tileX = Math.floor(worldX / tileWorldPx);
    const tileY = Math.floor(worldY / tileWorldPx);
    const clickedEvent = this.mapEvents.find((e) => {
      const ew = Math.max(1, e.width || e.w || 1);
      const eh = Math.max(1, e.height || e.h || 1);
      return (tileX >= e.x && tileX < e.x + ew && tileY >= e.y && tileY < e.y + eh) ||
             (Math.abs(e.x - tileX) <= 1 && Math.abs(e.y - tileY) <= 1);
    });
    if (clickedEvent) {
      if (clickedEvent.confirmText && typeof window.customConfirm === "function") {
        window.customConfirm(clickedEvent.confirmText, clickedEvent.confirmTitle || clickedEvent.name || "Teleporte")
          .then((ok) => {
            if (ok) this.socket.emit("tile_interact", { eventId: clickedEvent.id, tileX: clickedEvent.x, tileY: clickedEvent.y });
          });
      } else {
        this.socket.emit("tile_interact", { eventId: clickedEvent.id, tileX: clickedEvent.x, tileY: clickedEvent.y });
      }
    }
  }

  handleInteractIntent() {
    if (!this.localPlayerSprite || !this.socket) return;
    // Prioridade: se houver um Baú de Tesouro a <= 90px, abre o baú ao interagir
    if (this.chestSprites && this.chestSprites.size > 0) {
      let nearestId = null;
      let nearestDist = 92;
      for (const [cid, entry] of this.chestSprites.entries()) {
        const d = Math.hypot(this.localPlayerSprite.x - entry.x, this.localPlayerSprite.y - entry.y);
        if (d <= nearestDist) {
          nearestDist = d;
          nearestId = cid;
        }
      }
      if (nearestId) {
        if (!this.canTriggerInteraction(`chest:${nearestId}`, 650)) return;
        this.socket.emit("chest_open", { chestId: nearestId });
        return;
      }
    }
    const tileWorldPx = 32 * (this.currentMapScale || 1.0);
    const px = Math.floor(this.localPlayerSprite.x / tileWorldPx);
    const py = Math.floor(this.localPlayerSprite.y / tileWorldPx);
    const ev = this.mapEvents.find((e) => {
      const ew = Math.max(1, e.width || e.w || 1);
      const eh = Math.max(1, e.height || e.h || 1);
      return (px >= e.x - 1 && px <= e.x + ew && py >= e.y - 1 && py <= e.y + eh) ||
             (Math.abs(e.x - px) <= 1.5 && Math.abs(e.y - py) <= 1.5);
    });
    if (ev) {
      if (!this.canTriggerInteraction(`tile:${ev.id || `${ev.x}_${ev.y}`}`, 550)) return;
      this.socket.emit("tile_interact", { eventId: ev.id, tileX: ev.x, tileY: ev.y });
    } else {
      if (!this.canTriggerInteraction(`tile:${px}_${py}`, 550)) return;
      this.socket.emit("tile_interact", { tileX: px, tileY: py });
    }
  }

  syncMapChests(chests = []) {
    if (!this.chestSprites) this.chestSprites = new Map();
    const keepIds = new Set(chests.map((c) => c.id));
    for (const cid of Array.from(this.chestSprites.keys())) {
      if (!keepIds.has(cid)) this.removeTreasureChest(cid);
    }
    for (const ch of chests) {
      this.renderTreasureChest(ch);
    }
  }

  renderTreasureChest(chest) {
    if (!chest || !chest.id) return;
    if (!this.chestSprites) this.chestSprites = new Map();
    if (this.chestSprites.has(chest.id)) return;

    const container = this.add.container(chest.x, chest.y).setDepth(Math.max(8, Math.round(chest.y)));
    // Brilho dourado estático super leve (zero partículas pesadas para 60 FPS no mobile)
    const aura = this.add.circle(0, 2, 14, 0xffd700, 0.24);
    const ring = this.add.circle(0, 2, 15).setStrokeStyle(1.5, 0xf6e05e, 0.72);
    let spriteObj;
    if (this.textures.exists("treasure_chest_sprite")) {
      this.textures.get("treasure_chest_sprite")?.setFilter?.(Phaser.Textures.FilterMode.NEAREST);
      spriteObj = this.add.image(0, 0, "treasure_chest_sprite").setDisplaySize(30, 30).setOrigin(0.5);
    } else {
      // Fallback caso carregue sob demanda
      spriteObj = this.add.rectangle(0, 0, 26, 22, 0x8b5a2b).setStrokeStyle(2, 0xf6e05e);
      this.load.image("treasure_chest_sprite", "/assets/sprites/browserquest/chest.png");
      this.load.once("filecomplete-image-treasure_chest_sprite", () => {
        if (!container.scene || !container.active) return;
        this.textures.get("treasure_chest_sprite")?.setFilter?.(Phaser.Textures.FilterMode.NEAREST);
        const img = this.add.image(0, 0, "treasure_chest_sprite").setDisplaySize(30, 30).setOrigin(0.5);
        container.replace(spriteObj, img, true);
      });
      this.load.start();
    }
    container.add([aura, ring, spriteObj]);
    container.setSize(36, 36);
    container.setInteractive({ useHandCursor: true });
    container.on("pointerdown", (pointer, localX, localY, event) => {
      if (event?.stopPropagation) event.stopPropagation();
      if (!this.canTriggerInteraction(`chest:${chest.id}`, 650)) return;
      if (this.socket) this.socket.emit("chest_open", { chestId: chest.id });
    });

    this.chestSprites.set(chest.id, { container, x: chest.x, y: chest.y });
  }

  removeTreasureChest(chestId) {
    if (!this.chestSprites) return;
    const entry = this.chestSprites.get(chestId);
    if (entry?.container) {
      entry.container.destroy(true);
    }
    this.chestSprites.delete(chestId);
  }

  renderOrUpdateEscortSheep(sheep) {
    if (!sheep || !sheep.ownerId) return;
    if (sheep.mapId && sheep.mapId !== this.currentMapId) {
      this.removeEscortSheep(sheep.ownerId, false);
      return;
    }
    if (!this.escortSheepSprites) this.escortSheepSprites = new Map();
    let entry = this.escortSheepSprites.get(sheep.ownerId);
    if (!entry) {
      const container = this.add.container(sheep.x, sheep.y).setDepth(Math.max(10, Math.round(sheep.y)));
      const aura = this.add.circle(0, 4, 18, 0xc89b3c, 0.25);
      const icon = this.add.text(0, 0, "🐑", { fontSize: "26px", resolution: this.textResolution || 1.5 }).setOrigin(0.5);
      const label = this.add.text(0, -24, "Ovelha 0/60s", {
        fontSize: "11px",
        fontFamily: "Cinzel, serif",
        color: "#f6e05e",
        stroke: "#000000",
        strokeThickness: 3,
        resolution: this.textResolution || 1.5
      }).setOrigin(0.5);
      const hpBg = this.add.rectangle(0, -14, 34, 4, 0x1a1a1a).setOrigin(0.5);
      const hpFill = this.add.rectangle(-17, -14, 34, 4, 0x48bb78).setOrigin(0, 0.5);
      container.add([aura, icon, hpBg, hpFill, label]);
      entry = { container, label, hpFill };
      this.escortSheepSprites.set(sheep.ownerId, entry);
    }
    entry.container.setPosition(sheep.x, sheep.y);
    entry.container.setDepth(Math.max(10, Math.round(sheep.y)));
    const hpPct = Math.max(0, Math.min(1, Number(sheep.hp || 0) / Math.max(1, Number(sheep.maxHp || 1))));
    entry.hpFill.width = Math.round(34 * hpPct);
    entry.hpFill.setFillStyle(hpPct > 0.4 ? 0x48bb78 : 0xe53e3e);
    entry.label.setText(sheep.paused ? `⚠️ Pausa (${sheep.elapsedSec}s/60s)` : `🐑 ${sheep.elapsedSec}s/60s`);
  }

  removeEscortSheep(ownerId, success = false) {
    if (!ownerId || !this.escortSheepSprites) return;
    const entry = this.escortSheepSprites.get(ownerId);
    if (entry?.container) {
      if (success) {
        const fx = this.add.circle(entry.container.x, entry.container.y, 26, 0xf6e05e, 0.65).setDepth(999);
        this.tweens.add({ targets: fx, alpha: 0, scale: 2, duration: 450, onComplete: () => fx.destroy() });
      }
      entry.container.destroy(true);
    }
    this.escortSheepSprites.delete(ownerId);
  }

  showClickMarker(x, y) {
    // Destrói qualquer indicador anterior para evitar acúmulo visual ou disparos em loop
    if (this.currentClickMarker && this.currentClickMarker.destroy) {
      this.currentClickMarker.destroy();
      this.currentClickMarker = null;
    }

    const ring = this.add.graphics().setDepth(7);
    ring.setPosition(x, y); // Fixa a coordenada exata no mundo
    ring.lineStyle(2, 0x50fa7b, 0.9);
    ring.strokeEllipse(0, 0, 22, 11); // Centralizado no ponto de clique
    this.currentClickMarker = ring;

    this.tweens.add({
      targets: ring,
      alpha: 0,
      duration: 300,
      ease: "Cubic.easeOut",
      onComplete: () => {
        if (this.currentClickMarker === ring) {
          this.currentClickMarker = null;
        }
        ring.destroy();
      }
    });
  }

  showRangeCircle(x, y, radius) {
    const circle = this.add.graphics().setDepth(6);
    circle.lineStyle(1.5, 0xe5c378, 0.6);
    circle.strokeCircle(x, y, radius);
    this.tweens.add({
      targets: circle,
      alpha: 0,
      duration: 400,
      onComplete: () => circle.destroy()
    });
  }

  handleMonsterDeath(monsterId, mSprite = null) {
    if (!mSprite) mSprite = this.monsters.get(monsterId);

    // 1. Limpa seleção imediata se o monstro derrotado for o alvo ativo
    if (this.selectedTargetId === monsterId) {
      this.selectedTargetId = null;
      if (this.combatTargetId === monsterId) this.combatTargetId = null;
      if (this.targetSelectionSprite) this.targetSelectionSprite.setVisible(false);
      window.dispatchEvent(new CustomEvent("monster_target_deselected"));
      window.dispatchEvent(new CustomEvent("clear_target_hud"));
    }
    if (this.autoAttackTargetId === monsterId) {
      this.autoAttackTargetId = null;
    }

    if (!mSprite) return;
    if (mSprite.isDying || !mSprite.visible) return;
    mSprite.isDying = true;
    mSprite.disableInteractive();
    if (mSprite.anims && mSprite.anims.isPlaying) mSprite.anims.stop();
    if (mSprite.shadow) mSprite.shadow.setVisible(false);
    if (mSprite.hpBar) {
      mSprite.hpBar.clear();
      mSprite.hpBar.setVisible(false);
    }
    if (mSprite.nameTag) mSprite.nameTag.setVisible(false);
    if (mSprite.timerTag) {
      mSprite.timerTag.destroy();
      mSprite.timerTag = null;
    }
    mSprite._specialTimer = null;

    // 2. Desaparecimento rápido e limpo (220ms com colapso vertical suave)
    mSprite.setTint(0xff2222);
    const origScaleY = mSprite.scaleY;
    this.tweens.add({
      targets: mSprite,
      alpha: 0,
      scaleY: 0.05,
      y: mSprite.y + 4,
      duration: 220,
      ease: "Quad.easeIn",
      onComplete: () => {
        mSprite.setVisible(false);
        mSprite.isDying = false;
        mSprite.clearTint();
        mSprite.setScale(mSprite.scaleX, origScaleY);
        mSprite.alpha = 1;
      }
    });
  }

  updateTargetSelectionIndicator(time = 0) {
    if (!this.targetSelectionSprite) return;

    if (this.selectedTargetId) {
      const mon = this.monsters.get(this.selectedTargetId);
      if (mon && mon.visible && !mon.isDying) {
        this.targetSelectionSprite.setVisible(true);
        this.targetSelectionSprite.clear();

        const rW = Math.max(36, (mon.displayWidth || 36) * 0.55);
        const rH = Math.max(16, rW * 0.45);
        const cx = mon.x;
        const cy = mon.y;
        const pulse = 1 + Math.sin((time || Date.now()) * 0.007) * 0.08;
        const effW = rW * pulse;
        const effH = rH * pulse;

        // Anel rúnico dourado sob os pés
        this.targetSelectionSprite.lineStyle(2, 0xd4af37, 0.95);
        this.targetSelectionSprite.strokeEllipse(cx, cy, effW, effH);

        // 4 ponteiros indicadores de mira nos eixos
        const distY = effH * 0.5 + 4;
        const distX = effW * 0.5 + 4;
        this.targetSelectionSprite.fillStyle(0xe53e3e, 0.95);
        this.targetSelectionSprite.fillTriangle(cx - 3, cy - distY - 5, cx + 3, cy - distY - 5, cx, cy - distY);
        this.targetSelectionSprite.fillTriangle(cx - 3, cy + distY + 5, cx + 3, cy + distY + 5, cx, cy + distY);
        this.targetSelectionSprite.fillTriangle(cx - distX - 5, cy - 3, cx - distX - 5, cy + 3, cx - distX, cy);
        this.targetSelectionSprite.fillTriangle(cx + distX + 5, cy - 3, cx + distX + 5, cy + 3, cx + distX, cy);

        this.targetSelectionSprite.setDepth(mon.depth ? mon.depth - 1 : 99);
      } else {
        this.targetSelectionSprite.setVisible(false);
        if (this.combatTargetId === this.selectedTargetId) this.combatTargetId = null;
        this.selectedTargetId = null;
      }
    } else {
      this.targetSelectionSprite.setVisible(false);
    }
  }

  showAoETelegraph(x, y, radius, duration = 280, color = 0xd4af37) {
    // Fase 5 (5.6): Limite global de destaques de AoE simultâneos
    if ((this._activeAoECount || 0) >= (this._maxActiveAoE || 4)) return;
    this._activeAoECount = (this._activeAoECount || 0) + 1;
    this.time.delayedCall(duration + 40, () => {
      this._activeAoECount = Math.max(0, (this._activeAoECount || 1) - 1);
    });
    const gfx = this.add.graphics().setDepth(6);
    gfx.setPosition(x, y);

    // Destaca no solo a sombra de todos os inimigos que estão dentro do raio da habilidade
    this.monsters.forEach((mon) => {
      if (mon.visible && !mon.isDying) {
        const d = Math.hypot(mon.x - x, mon.y - y);
        if (d <= radius + 24) {
          const monRing = this.add.graphics().setDepth(mon.depth ? mon.depth - 1 : 7);
          monRing.lineStyle(2, 0xff4444, 0.85);
          monRing.fillStyle(0xff2222, 0.22);
          const rW = Math.max(28, (mon.displayWidth || 32) * 0.52);
          monRing.fillEllipse(mon.x, mon.y, rW, rW * 0.45);
          monRing.strokeEllipse(mon.x, mon.y, rW, rW * 0.45);
          this.tweens.add({
            targets: monRing,
            alpha: 0,
            duration: Math.max(220, duration),
            onComplete: () => monRing.destroy()
          });
        }
      }
    });

    // Decal de área expansivo e pulsante no solo
    gfx.lineStyle(2, color, 0.85);
    gfx.fillStyle(color, 0.12);
    gfx.fillCircle(0, 0, radius);
    gfx.strokeCircle(0, 0, radius);
    gfx.setScale(0.35);

    this.tweens.add({
      targets: gfx,
      scale: 1.0,
      duration: Math.round(duration * 0.45),
      ease: "Quad.easeOut",
      onComplete: () => {
        this.tweens.add({
          targets: gfx,
          alpha: 0,
          duration: Math.round(duration * 0.55),
          ease: "Quad.easeIn",
          onComplete: () => gfx.destroy()
        });
      }
    });
  }

  updateTargetRing(x, y) {
    this.updateTargetSelectionIndicator();
  }

  castSkill(slot, targetSkillSlot = null) {
    if (!this.socket || this.isDead || this.isMapTransitioning || this._isLoadingMapAssets) return;
    if (slot === 10 || slot === 0) {
      window.dispatchEvent(new CustomEvent("toggle_inventory_intent"));
      return;
    }
    if (slot === 9) {
      window.dispatchEvent(new CustomEvent("quick_potion_intent"));
      return;
    }

    // Validação de Alcance Visual se houver monstro travado
    if (this.selectedTargetId && this.localPlayerSprite) {
      const targetMon = this.monsters.get(this.selectedTargetId);
      if (targetMon && targetMon.visible && !targetMon.isDying) {
        const dist = Math.hypot(targetMon.x - this.localPlayerSprite.x, targetMon.y - this.localPlayerSprite.y);
        const heroKey = this.localPlayer?.heroId || this.localPlayer?.sprite || "geralt";
        const skillMeta = window.uiManager?.currentHeroSkills?.[slot - 1];
        const skillRange = Number(skillMeta?.range) || ((heroKey === "lambert" && slot === 1) ? 380 : (Number(slot) === 1 ? 85 : 240));
        const maxRange = Math.max(skillRange, 100);
        if (dist > maxRange + 40) {
          this.showFloatingText(this.localPlayerSprite.x, this.localPlayerSprite.y - 40, "Alvo Fora de Alcance!", "#ffaa44", false);
          this.showAoETelegraph(this.localPlayerSprite.x, this.localPlayerSprite.y, maxRange, 350, 0xffaa44);
        }
      } else {
        this.selectedTargetId = null;
        this.autoAttackTargetId = null;
        if (this.targetSelectionSprite) this.targetSelectionSprite.setVisible(false);
      }
    }

    const pointer = this.input.activePointer;
    const worldPoint = this.cameras.main.getWorldPoint(pointer.x, pointer.y);

    // Vira o personagem em direção ao alvo APENAS se houver monstro selecionado ou mira intencional
    // Se o jogador estiver andando de frente (movimento ativo), PRESERVA a direção para não virar de costas
    const isActivelyMoving = (this.cursors.left.isDown || this.wasd.A.isDown ||
                              this.cursors.right.isDown || this.wasd.D.isDown ||
                              this.cursors.up.isDown || this.wasd.W.isDown ||
                              this.cursors.down.isDown || this.wasd.S.isDown ||
                              this.mobileMove.normX !== 0 || this.mobileMove.normY !== 0);

    let aimX = null;
    let aimY = null;
    let aimAngle = null;
    let activeTargetId = null;

    if (this.selectedTargetId) {
      const targetMon = this.monsters.get(this.selectedTargetId);
      if (targetMon && targetMon.visible && !targetMon.isDying) {
        aimX = targetMon.x;
        aimY = targetMon.y;
        activeTargetId = this.selectedTargetId;
      }
    }

    // Auto-mira visual no cliente quando o jogador não tem alvo travado: prioriza inimigo mais próximo na direção/cursor dentro do alcance
    if (!activeTargetId && this.localPlayerSprite && this.monsters?.size > 0) {
      const heroKey = this.localPlayer?.heroId || this.localPlayer?.sprite || "geralt";
      const skillMeta = window.uiManager?.currentHeroSkills?.[slot - 1];
      const searchR = Math.max(Number(skillMeta?.range) || ((heroKey === "lambert" && slot === 1) ? 380 : 240), 140) + 40;
      const fMap = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 };
      const faceAng = fMap[this.localPlayer?.facing || "down"] ?? 0;
      let bestId = null;
      let bestMon = null;
      let bestScore = Infinity;

      for (const [mId, mon] of this.monsters.entries()) {
        if (!mon || !mon.visible || mon.isDying) continue;
        const dP = Math.hypot(mon.x - this.localPlayerSprite.x, mon.y - this.localPlayerSprite.y);
        if (dP > searchR) continue;
        const ang = Math.atan2(mon.y - this.localPlayerSprite.y, mon.x - this.localPlayerSprite.x);
        let diff = Math.abs(ang - faceAng);
        if (diff > Math.PI) diff = Math.PI * 2 - diff;
        const score = dP + (diff <= Math.PI * 0.45 ? 0 : 160);
        if (score < bestScore) {
          bestScore = score;
          bestId = mId;
          bestMon = mon;
        }
      }
      if (bestId && bestMon) {
        this.selectedTargetId = bestId;
        activeTargetId = bestId;
        aimX = bestMon.x;
        aimY = bestMon.y;
        if (this.targetSelectionSprite) {
          this.targetSelectionSprite.setPosition(bestMon.x, bestMon.y + 14);
          this.targetSelectionSprite.setVisible(true);
        }
      }
    }

    if (this.localPlayerSprite) {
      if (aimX !== null && aimY !== null) {
        // Mira exata no alvo selecionado: calcula o ângulo direto até (target.x, target.y) e vira o sprite para o alvo
        const dx = aimX - this.localPlayerSprite.x;
        const dy = aimY - this.localPlayerSprite.y;
        aimAngle = Math.atan2(dy, dx);
        if (Math.abs(dx) > Math.abs(dy)) {
          this.localPlayer.facing = dx > 0 ? "right" : "left";
        } else if (Math.abs(dy) > 0.01) {
          this.localPlayer.facing = dy > 0 ? "down" : "up";
        }
      } else {
        // Sem alvo selecionado: dispara estritamente na direção em que o personagem está olhando (facing)
        const facing = this.localPlayer?.facing || "down";
        const projDist = 280;
        aimX = this.localPlayerSprite.x + (facing === "right" ? projDist : facing === "left" ? -projDist : 0);
        aimY = this.localPlayerSprite.y + (facing === "down" ? projDist : facing === "up" ? -projDist : 0);
        aimAngle = Math.atan2(aimY - this.localPlayerSprite.y, aimX - this.localPlayerSprite.x);
      }

      const spriteKey = this.localPlayer.sprite || "geralt";
      const isMage = ["keira", "yennefer", "triss"].includes(spriteKey);

      // Executa animação de ataque/cast
      const atkKey = `${spriteKey}_atk_${this.localPlayer.facing}`;
      if (this.anims.exists(atkKey)) {
        this.isAttacking = true;
        clearTimeout(this._atkResetTimer);
        this._atkResetTimer = setTimeout(() => { this.isAttacking = false; }, 700);
        this.localPlayerSprite.anims.play(atkKey, true);
        this.localPlayerSprite.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
          clearTimeout(this._atkResetTimer);
          this.isAttacking = false;
          if (!this.localPlayer?.isMoving && this.localPlayerSprite) {
            if (this.localPlayerSprite.anims.isPlaying) {
              this.localPlayerSprite.anims.stop();
            }
            const neutralFrame = this.getNeutralFrame(spriteKey, this.localPlayer.facing || "down");
            this.localPlayerSprite.setFrame(neutralFrame);
          }
        });
      }

      if (Number(slot) === 1) {
        const slot1Meta = window.uiManager?.currentHeroSkills?.[0];
        const slot1Ov = slot1Meta?.vfx_override;
        const hasMeleeEngine = Boolean(
          slot1Ov?.meleeEngine?.enabled === true ||
          (slot1Ov?.meleeEngine?.enabled !== false && window.MeleeWeaponAnimator?.getAutoConfig?.(spriteKey, slot1Meta))
        );
        const slot1Vfx = resolvePvfxKey(slot1Meta?.animation_id || "");
        const hasSlot1Pvfx = Boolean(slot1Vfx && (this.pvfxCatalogMap?.has(slot1Vfx) || this.vfx?.hasProceduralPvfx?.(slot1Vfx) || this.anims.exists(slot1Vfx)));
        if (!hasMeleeEngine && !hasSlot1Pvfx) {
          this.playWeaponSwing(this.localPlayerSprite, spriteKey, this.localPlayer.facing, {
            targetX: aimX !== null ? aimX : worldPoint.x,
            targetY: aimY !== null ? aimY : worldPoint.y,
            targetId: activeTargetId
          });
        } else if (!hasMeleeEngine && !this.localPlayerSprite._inBasicLunge) {
          this.localPlayerSprite._inBasicLunge = true;
          const baseSx = this.localPlayerSprite.scaleX || 1;
          const baseSy = this.localPlayerSprite.scaleY || 1;
          this.tweens.add({
            targets: this.localPlayerSprite,
            scaleX: baseSx * 1.06,
            scaleY: baseSy * 0.95,
            duration: 65,
            ease: "Quad.easeOut",
            yoyo: true,
            onComplete: () => {
              if (this.localPlayerSprite && this.localPlayerSprite.active) {
                this.localPlayerSprite.setScale(baseSx, baseSy);
                this.localPlayerSprite._inBasicLunge = false;
              }
            }
          });
        }
      }
    }

    this._lastSkillCastAt = Date.now();
    const actualSlot = targetSkillSlot || window.uiManager?.hotbarSlotSkillMapping?.[slot] || slot;

    // Disparo Instantâneo (t = 0ms) para TODOS os 8 Slots (1..8) se válido no cliente
    const heroSkills = window.uiManager?.currentHeroSkills || [];
    const skillMeta = heroSkills.find(s => Number(s.slot || s.slot_index) === Number(actualSlot)) || heroSkills[Number(slot) - 1] || null;
    const activeFx = Array.isArray(this.localPlayer?.activeEffects) ? this.localPlayer.activeEffects : [];
    const isBlockedByCc = activeFx.some(ef => ["freeze", "stun", "paralyze", "sleep", "time_stop", "silence"].includes(String(ef.key || ef.k || "").toLowerCase()));
    const cdUntil = this._clientSkillCooldownUntil?.get?.(Number(actualSlot)) || 0;
    const hasEnergy = Number(this.localPlayer?.energy ?? 9999) >= Number(skillMeta?.energy_cost || 0);

    if (skillMeta && skillMeta.animation_id && !isBlockedByCc && Date.now() >= cdUntil && hasEnergy) {
      if (!this._predictedSkillVfx) this._predictedSkillVfx = new Map();
      const skillCode = String(skillMeta.id || skillMeta.code || `slot_${actualSlot}`);
      const nowPred = Date.now();
      this._predictedSkillVfx.set(skillCode, nowPred);
      this._predictedSkillVfx.set(`slot_${Number(actualSlot)}`, nowPred);
      const predTargetX = aimX !== null ? aimX : worldPoint.x;
      const predTargetY = aimY !== null ? aimY : worldPoint.y;
      try {
        this.playSkillVfxPayload({
          playerId: this.localPlayer?.id,
          slot: Number(actualSlot),
          skillId: skillCode,
          skillName: skillMeta.name,
          vfx_key: skillMeta.animation_id,
          animationId: skillMeta.animation_id,
          vfx_override: skillMeta.vfx_override || null,
          range: skillMeta.range,
          aoeRadius: skillMeta.aoe_radius,
          targetMode: skillMeta.target_mode,
          x: this.localPlayerSprite?.x ?? predTargetX,
          y: this.localPlayerSprite?.y ?? predTargetY,
          targetX: predTargetX,
          targetY: predTargetY,
          targetId: activeTargetId,
          facing: this.localPlayer?.facing || "down"
        });
      } catch (err) {
        console.warn("[MeleeVFX Pred]", err);
      }
    }

    this.socket.emit("player_cast_skill", {
      slot: Number(actualSlot),
      targetData: {
        x: aimX !== null ? aimX : worldPoint.x,
        y: aimY !== null ? aimY : worldPoint.y,
        targetId: activeTargetId,
        angle: aimAngle,
        facing: this.localPlayer?.facing || "down"
      }
    });
  }

  handleSkillExecuted(data) {
    // 0. Notifica a HUD para iniciar o Cooldown visual no slot e registra cooldown local para predição
    let skipPredictedVfx = false;
    if (data.playerId === this.localPlayer?.id) {
      const cdMs = Number(data.cooldownMs || 1000);
      if (!this._clientSkillCooldownUntil) this._clientSkillCooldownUntil = new Map();
      this._clientSkillCooldownUntil.set(Number(data.slot), Date.now() + cdMs);
      window.dispatchEvent(new CustomEvent("skill_cooldown_start", {
        detail: { slot: data.slot, cooldownMs: cdMs }
      }));
      if (this._predictedSkillVfx) {
        const sc = String(data.skillId || "");
        const sk = `slot_${Number(data.slot)}`;
        const nowTs = Date.now();
        const t1 = sc ? this._predictedSkillVfx.get(sc) : 0;
        const t2 = this._predictedSkillVfx.get(sk) || 0;
        if ((t1 && (nowTs - t1) < 800) || (t2 && (nowTs - t2) < 800)) {
          skipPredictedVfx = true;
        }
        if (sc) this._predictedSkillVfx.delete(sc);
        this._predictedSkillVfx.delete(sk);
      }
    }

    // 0.5 Sincroniza deslocamento instantâneo (Dash / Blink / Salto / Recuo) validado pelo servidor
    if (data.movedPlayer && Number.isFinite(Number(data.x)) && Number.isFinite(Number(data.y))) {
      if (data.playerId === this.localPlayer?.id && this.localPlayerSprite) {
        this.tweens.add({
          targets: this.localPlayerSprite,
          x: Number(data.x),
          y: Number(data.y),
          duration: 95,
          ease: "Quad.easeOut",
          onUpdate: () => {
            if (this.localPlayerShadow && this.localPlayerSprite) {
              this.localPlayerShadow.setPosition(this.localPlayerSprite.x, this.localPlayerSprite.y);
            }
            if (this.localPlayerNameText && this.localPlayerSprite) {
              this.localPlayerNameText.x = this.localPlayerSprite.x;
              this.localPlayerNameText.y = this.localPlayerSprite.y - this.localPlayerSprite.displayHeight - 6;
            }
          },
          onComplete: () => {
            if (this.localPlayer) {
              this.localPlayer.x = Number(data.x);
              this.localPlayer.y = Number(data.y);
            }
          }
        });
      } else {
        const otherSprite = this.otherPlayers.get(data.playerId);
        if (otherSprite) {
          this.tweens.add({
            targets: otherSprite,
            x: Number(data.x),
            y: Number(data.y),
            duration: 95,
            ease: "Quad.easeOut"
          });
        }
      }
    }

    // 1. Pose do Conjurador com avanço no sentido correto da mira
    if (data.playerId === this.localPlayer?.id && this.localPlayerSprite && !this.isDead) {
      if (data.castAnim === "lunge" && !data.movedPlayer) {
        if (Number(data.slot) !== 1 && !this.localPlayerSprite._inCastPulse) {
          this.localPlayerSprite._inCastPulse = true;
          const baseSx = this.localPlayerSprite.scaleX || 1;
          const baseSy = this.localPlayerSprite.scaleY || 1;
          this.tweens.add({
            targets: this.localPlayerSprite,
            scaleX: baseSx * 1.07,
            scaleY: baseSy * 0.94,
            duration: 75,
            yoyo: true,
            onComplete: () => {
              if (this.localPlayerSprite) {
                this.localPlayerSprite.setScale(baseSx, baseSy);
                this.localPlayerSprite._inCastPulse = false;
              }
            }
          });
        }
      } else if (data.castAnim === "spin") {
        // Nunca rotaciona nem altera x/y do sprite do jogador (sem arco amarelo sobre o personagem)
        this.localPlayerSprite.angle = 0;
        this.localPlayerSprite.rotation = 0;
      } else if (data.castAnim === "cast" || ["keira", "yennefer", "triss", "filippa", "fringilla"].includes(this.localPlayer?.sprite)) {
        // Pulso Arcano suave proporcional ao tamanho real do herói (+6% apenas)
        const baseScale = this.getHeroScale(this.localPlayer?.sprite || "geralt");
        this.tweens.add({
          targets: this.localPlayerSprite,
          scaleX: baseScale * 1.06,
          scaleY: baseScale * 1.06,
          duration: 120,
          yoyo: true,
          ease: "Quad.easeOut",
          onComplete: () => {
            if (this.localPlayerSprite) {
              this.localPlayerSprite.setScale(baseScale);
            }
          }
        });
      }
    }
    const lowerSkillId = (data.skillId || "").toLowerCase();
    const rawImpactX = data.targetX || data.x;
    const rawImpactY = data.targetY || data.y;

    if (!skipPredictedVfx) {
      try {
        this.playSkillVfxPayload(data);
      } catch (err) {
        console.warn("[MeleeVFX]", err);
      }
    }

    // 2.1 Áudio de combate (autorizado pelo servidor)
    if (data.playerId === this.localPlayer?.id) {
      const sfxTxt = `${lowerSkillId} ${data.skillName || ""} ${data.vfx_key || ""}`;
      if (/heal|cura|regen|bencao|milagre|curativo|tenda|sutura/.test(sfxTxt)) {
        window.WitcherAudio?.playSfx("heal", 120);
      } else if (/shield|quen|escudo|aparar|parry|frenzy|buff|adrenalina|concentracao/.test(sfxTxt)) {
        window.WitcherAudio?.playSfx("shield", 120);
      } else if (/igni|fire|fogo|chama|meteor/.test(sfxTxt)) {
        window.WitcherAudio?.playSfx("attack_fire", 90);
      } else if (/ice|gelo|freeze|glacial/.test(sfxTxt)) {
        window.WitcherAudio?.playSfx("attack_ice", 90);
      } else if (/thunder|raio|relampago|lightning|aard/.test(sfxTxt)) {
        window.WitcherAudio?.playSfx("attack_thunder", 90);
      } else if (/poison|venen|toxina/.test(sfxTxt)) {
        window.WitcherAudio?.playSfx("attack_poison", 90);
      } else if (/blink|dash|teleport|piscar|passo|recuo|salto/.test(sfxTxt)) {
        window.WitcherAudio?.playSfx("dash", 100);
      } else if (/yennefer|keira|triss|filippa|fringilla|magic|arcan/.test(sfxTxt)) {
        window.WitcherAudio?.playSfx("attack_magic", 90);
      } else {
        window.WitcherAudio?.playSfx("attack_sword", 80);
      }
    }

    // 3. Processamento de Eventos de Dano e Números Flutuantes (Fase 5 - 5.6: Limpeza visual)
    this._runSkillEventsVisual(data, rawImpactX, rawImpactY);
  }

  playSkillVfxPayload(data) {
    if (!data || !this.add) return;
    const isBasicAttack = (Number(data.slot) === 1);
    const rawImpactX = data.targetX || data.x;
    const rawImpactY = data.targetY || data.y;

    const uiSkillMatch = (window.uiManager?.currentHeroSkills || []).find((s) => s && (s.id === data.skillId || s.code === data.skillId));
    const effectiveOv = (data.vfx_override && typeof data.vfx_override === "object")
      ? data.vfx_override
      : (uiSkillMatch?.vfx_override && typeof uiSkillMatch.vfx_override === "object" ? uiSkillMatch.vfx_override : null);

    if (window.MeleeWeaponAnimator) {
      const casterSprite = (data.playerId && data.playerId === this.localPlayer?.id)
        ? this.localPlayerSprite
        : (data.playerId ? this.otherPlayers?.get(data.playerId) : null);
      const heroKey = casterSprite?.heroKey || casterSprite?.heroClass || uiSkillMatch?.hero_id || this.localPlayer?.heroClass || this.localPlayer?.sprite || "";
      let meCfg = null;
      if (effectiveOv?.meleeEngine?.enabled === true) {
        meCfg = effectiveOv.meleeEngine;
      } else if (effectiveOv?.meleeEngine?.enabled !== false && casterSprite && !this.monsters?.has?.(data.playerId)) {
        meCfg = window.MeleeWeaponAnimator.getAutoConfig(heroKey, uiSkillMatch || data);
      }
      if (meCfg && meCfg.enabled) {
        const targetSprite = data.targetId
          ? (this.monsters?.get(data.targetId) || this.otherPlayers?.get(data.targetId) || (data.targetId === this.localPlayer?.id ? this.localPlayerSprite : null))
          : null;
        if (casterSprite && casterSprite.active) {
          const manifest = this.weaponsManifest || window.WEAPONS_MANIFEST || {};
          const wId = meCfg.weaponId || "weapon_steel_sword";
          if (this.textures.exists(wId)) {
            try {
              window.MeleeWeaponAnimator.playPhaser(this, {
                casterSprite,
                targetSprite,
                facing: data.facing || casterSprite.facing || "down",
                config: meCfg,
                manifest
              });
            } catch (err) {
              console.warn("[MeleeVFX playPhaser]", err);
            }
          } else {
            this._ensureWeaponTextureImg(wId, manifest[wId]?.url);
            if (meCfg.offhandId) this._ensureWeaponTextureImg(meCfg.offhandId, manifest[meCfg.offhandId]?.url);
          }
          return;
        }
      }
    }

    const rawAnimKeyRaw = data.vfx_key || data.animationId || "anim_steel_slash";
    const rawAnimKey = resolvePvfxKey(rawAnimKeyRaw);
    const hasProceduralPvfx = Boolean(this.vfx?.hasProceduralPvfx?.(rawAnimKey));
    const pvfxEntry = rawAnimKey.startsWith("pvfx:") ? (this.pvfxCatalogMap?.get(rawAnimKey) || this.pvfxCatalogMap?.get(rawAnimKeyRaw)) : null;
    const hasRpgAnim = Boolean(rawAnimKey && !rawAnimKey.startsWith("pvfx:") && this.anims.exists(rawAnimKey));

    if (data.playerId !== this.localPlayer?.id && data.playerId && isBasicAttack && !hasProceduralPvfx && !pvfxEntry && !hasRpgAnim) {
      const otherSprite = this.otherPlayers.get(data.playerId);
      if (otherSprite) {
        this.playWeaponSwing(otherSprite, otherSprite.heroKey || otherSprite.texture?.key, data.facing || "down", {
          targetX: rawImpactX,
          targetY: rawImpactY,
          targetId: data.targetId
        });
      }
    }
    if (this.vfx && !isBasicAttack && !hasProceduralPvfx && !pvfxEntry && !String(rawAnimKey).startsWith("anim_")) {
      this.vfx.playSkillEffect(data);
    }
    if (hasProceduralPvfx) {
      this.vfx.playProceduralCustomPvfx(rawAnimKey, { ...data, x: rawImpactX, y: rawImpactY });
      return;
    }
    if (pvfxEntry) {
      const casterSprite = (data.playerId && data.playerId === this.localPlayer?.id)
        ? this.localPlayerSprite
        : (data.playerId ? this.otherPlayers?.get(data.playerId) : null);
      const targetSprite = data.targetId
        ? (this.monsters?.get(data.targetId) || this.otherPlayers?.get(data.targetId) || (data.targetId === this.localPlayer?.id ? this.localPlayerSprite : null))
        : null;
      const norm = normalizePvfxEffect(data, pvfxEntry, casterSprite, targetSprite);
      const playPvfxEntry = (key, entry, opts = {}) => {
        const texKey = `pvfx_tex_${key}`;
        const animKey = `pvfx_anim_${key}`;
        const run = () => {
          if (!this.add || !this.textures.exists(texKey)) return;
          const fc = Math.max(1, Number(entry.frameCount || 1));
          const fps = opts.fps || norm.effectiveFps;
          const loop = Boolean(opts.loop);
          const specificAnimKey = `${animKey}_${Math.round(fps)}_${loop ? "loop" : "once"}`;
          if (!this.anims.exists(specificAnimKey)) {
            this.anims.create({
              key: specificAnimKey,
              frames: this.anims.generateFrameNumbers(texKey, { start: 0, end: fc - 1 }),
              frameRate: fps,
              repeat: loop ? -1 : 0
            });
          }
          const spr = this.add.sprite(opts.x ?? norm.startX, opts.y ?? norm.startY, texKey, 0);
          spr.setOrigin(opts.originX ?? norm.originX, opts.originY ?? norm.originY);
          spr.setScale(opts.scaleX ?? norm.scale, opts.scaleY ?? norm.scaleY);
          spr.setRotation(opts.rotation ?? norm.rotation);
          spr.setFlipY(Boolean(opts.flipY ?? norm.flipY));
          spr.setDepth(opts.depth ?? norm.depth);
          if (opts.tint) spr.setTint(opts.tint);
          if (this.anims.exists(specificAnimKey) && fc > 1) {
            spr.play(specificAnimKey);
            if (!loop) spr.once("animationcomplete", () => { opts.onDone?.(); spr.destroy(); });
          } else {
            this.time.delayedCall(Math.max(160, opts.durationMs || 280), () => { opts.onDone?.(); spr.destroy(); });
          }
          opts.onCreated?.(spr);
          return spr;
        };
        if (this.textures.exists(texKey)) return run();
        if (entry?.url) {
          this.load.spritesheet(texKey, entry.url, { frameWidth: entry.frameWidth || 128, frameHeight: entry.frameHeight || 128 });
          this.load.once(`filecomplete-spritesheet-${texKey}`, run);
          if (!this.load.isLoading()) this.load.start();
        }
      };
      if (norm.archetype === "PROJECTILE" && norm.travelDist > 12) {
        const speedPxPerSec = Math.max(460, norm.travelDist * 4.5);
        const travelMs = Math.max(120, Math.min(340, Math.round((norm.travelDist / speedPxPerSec) * 1000)));
        playPvfxEntry(rawAnimKey, pvfxEntry, {
          x: norm.startX, y: norm.startY, originX: 0.5, originY: 0.5,
          scaleX: norm.scale, scaleY: norm.scaleY, rotation: norm.rotation, flipY: norm.flipY, loop: true,
          onCreated: (spr) => {
            this.tweens.add({
              targets: spr, x: norm.endX, y: norm.endY, duration: travelMs, ease: "Linear",
              onComplete: () => {
                spr.destroy();
                const impKey = norm.impactKey;
                const impEntry = impKey ? this.pvfxCatalogMap?.get(impKey) : null;
                if (impEntry) {
                  const impNorm = normalizePvfxEffect({ ...data, targetX: norm.endX, targetY: norm.endY }, impEntry, casterSprite, targetSprite);
                  playPvfxEntry(impKey, impEntry, {
                    x: norm.endX, y: norm.endY, originX: impNorm.originX, originY: impNorm.originY,
                    scaleX: impNorm.scale, scaleY: impNorm.scaleY, rotation: 0, flipY: false, fps: 12, depth: impNorm.depth
                  });
                }
              }
            });
          }
        });
      } else if (norm.archetype === "BUFF" && casterSprite) {
        let followFn = null;
        const offsetY = norm.startY - casterSprite.y;
        playPvfxEntry(rawAnimKey, pvfxEntry, {
          onCreated: (spr) => {
            followFn = () => {
              if (!spr.scene || !casterSprite.scene) return;
              spr.setPosition(casterSprite.x, casterSprite.y + offsetY);
              spr.setDepth(norm.depth);
            };
            this.events.on("update", followFn);
          },
          onDone: () => { if (followFn) this.events.off("update", followFn); }
        });
      } else {
        playPvfxEntry(rawAnimKey, pvfxEntry);
      }
      return;
    }

    const animKey = String(rawAnimKey || "anim_steel_slash").startsWith("anim_") ? rawAnimKey : `anim_${rawAnimKey}`;
    const animCleanKey = animKey.replace(/^anim_/, "");
    const animMeta = window.ANIMATIONS_MANIFEST?.[animCleanKey] || window.ANIMATIONS_MANIFEST?.[animKey] || {};

    const renderPaintedAnim = (resolvedKey) => {
      if (!this.add || !this.textures.exists(resolvedKey)) return;
      const meta = window.ANIMATIONS_MANIFEST?.[resolvedKey.replace(/^anim_/, "")] || animMeta || {};
      const skillFromUi = (window.uiManager?.currentHeroSkills || []).find((s) => s && (s.id === data.skillId || s.code === data.skillId));
      const ov = (data.vfx_override && typeof data.vfx_override === "object")
        ? data.vfx_override
        : (skillFromUi?.vfx_override && typeof skillFromUi.vfx_override === "object" ? skillFromUi.vfx_override : {});
      if (ov?.meleeEngine?.enabled) return;

      let caster = null;
      if (data.playerId) {
        caster = (data.playerId === this.localPlayer?.id)
          ? this.localPlayerSprite
          : (this.otherPlayers?.get(data.playerId) || this.monsters?.get(data.playerId));
      }
      let target = null;
      if (data.targetId) {
        target = this.monsters?.get(data.targetId) || this.otherPlayers?.get(data.targetId);
        if (!target && this.localPlayer?.id === data.targetId) target = this.localPlayerSprite;
      }

      const casterH = caster?.displayHeight || 60;
      const targetH = target?.displayHeight || 60;
      const casterX = Number(caster?.x ?? data.x ?? rawImpactX);
      const casterY = Number(caster?.y ?? data.y ?? rawImpactY);
      const tgtX = Number(target?.x ?? rawImpactX);
      const tgtY = Number(target?.y ?? rawImpactY);

      const cleanLower = resolvedKey.replace(/^anim_/, "");
      const tMode = String(data.targetMode || "").toLowerCase();
      const rangeVal = Number(ov.range ?? data.range ?? 0);
      const originOverride = String(ov.originMode || meta.defaultOriginMode || "").toLowerCase();
      const isMelee = (rangeVal > 0 && rangeVal <= 105)
        || /^(Slash|Claw|Hit|Stick|steel_slash|30FPS_FA01_01|30FPS_FA01_02|30FPS_FA01_03)/i.test(cleanLower);
      const isGroundFeet = originOverride === "ground" || originOverride === "caster_ground" || /^(Earth|Meteor|Explosion|Magic|Holy5)/i.test(cleanLower);
      const isUltimateBig = /^(Meteor|Explosion2|Holy5|Darkness5|Thunder5|Earth5|Wind5|Light4|Special3)$/i.test(cleanLower)
        || Number(data.aoeRadius || 0) >= 110;
      const isSelfBuff = originOverride === "caster" || originOverride === "caster_ground" || tMode === "self";
      const isFrontHero = originOverride === "front";
      const isAoeSelf = tMode === "aoe_self";
      const isAoeArea = tMode === "area_target";
      const isRangedLine = originOverride === "projectile"
        || (!isSelfBuff && !isFrontHero && !isAoeSelf && !isAoeArea && !isMelee && (rangeVal > 105 || tMode === "projectile" || tMode === "line"));

      const dxAim = tgtX - casterX;
      const dyAim = tgtY - casterY;
      const aimDist = Math.hypot(dxAim, dyAim);
      const hasDistinctTarget = Boolean(target && aimDist > 4);
      let facing = data.facing || this.localPlayer?.facing || "down";
      if (hasDistinctTarget) {
        facing = Math.abs(dxAim) >= Math.abs(dyAim) ? (dxAim < 0 ? "left" : "right") : (dyAim < 0 ? "up" : "down");
      }

      const effectiveOriginMode = originOverride || (isSelfBuff ? "caster" : (isAoeArea || isGroundFeet ? "ground" : (isFrontHero || isMelee ? "front" : "target")));
      const dirSync = (window.VfxDirectionSync && (ov.directionalMode === "auto4" || ov.directionalMode === "sheet4x4" || ov.dirOverrides))
        ? window.VfxDirectionSync.resolve({ override: ov, manifestEntry: meta, facing, originMode: effectiveOriginMode })
        : null;

      const totalFrames = Math.max(1, Number(meta.frames || meta.frame_count || 10));
      const startFrame = dirSync ? dirSync.startFrame : Math.max(0, Number(ov.startFrame ?? meta.startFrame ?? 0));
      const endFrame = dirSync ? dirSync.endFrame : Math.max(startFrame, Number(ov.endFrame ?? meta.endFrame ?? (totalFrames - 1)));
      const fps = Number(ov.fps || meta.fps) || 20;
      const animPlayKey = (dirSync || ov.fps || ov.startFrame !== undefined || ov.endFrame !== undefined)
        ? `${resolvedKey}_f${startFrame}_${endFrame}_fps${fps}`
        : resolvedKey;
      if (!this.anims.exists(animPlayKey)) {
        this.anims.create({
          key: animPlayKey,
          frames: this.anims.generateFrameNumbers(resolvedKey, { start: startFrame, end: endFrame }),
          frameRate: fps,
          repeat: 0
        });
      }

      const fw = Math.max(1, Number(meta.frameWidth || 192));
      const fh = Math.max(1, Number(meta.frameHeight || 192));
      const maxDim = Math.max(fw, fh);
      const fillRatio = Math.max(0.35, Math.min(1.0, Number(meta.visualFillRatio || 0.75)));
      const fillComp = Math.max(0.85, Math.min(1.55, 0.72 / fillRatio));
      let baseDesiredPx = 96;
      if (isUltimateBig) baseDesiredPx = 138;
      else if (isMelee || isBasicAttack) baseDesiredPx = 76;
      const scaleMultX = dirSync ? dirSync.scaleX : Number(ov.scaleX ?? ov.scale ?? meta.scale ?? 1.0);
      const scaleMultY = dirSync ? dirSync.scaleY : Number(ov.scaleY ?? ov.scale ?? meta.scale ?? 1.0);
      const targetScaleX = ((baseDesiredPx * fillComp) / maxDim) * (Number.isFinite(scaleMultX) && scaleMultX > 0 ? scaleMultX : 1.0);
      const targetScaleY = ((baseDesiredPx * fillComp) / maxDim) * (Number.isFinite(scaleMultY) && scaleMultY > 0 ? scaleMultY : 1.0);
      const targetScale = (targetScaleX + targetScaleY) / 2;

      const flipLeft = dirSync
        ? dirSync.flipX
        : (ov.flipX !== undefined
          ? Boolean(ov.flipX)
          : ((cleanLower !== "30FPS_FA01_02_Thrust") && isMelee && (facing === "left" || (hasDistinctTarget && dxAim < -4))));
      const flipTop = dirSync ? Boolean(dirSync.flipY) : Boolean(ov.flipY);
      const behindHero = dirSync ? Boolean(dirSync.behindHero) : Boolean(ov.behindHero);
      const optOffX = Number(meta.anchorOffsetX || 0) * fw * targetScaleX * (flipLeft ? -1 : 1);
      const optOffY = Number(meta.anchorOffsetY || 0) * fh * targetScaleY;
      const userOffX = dirSync ? dirSync.offsetX : Number(ov.endOffsetX ?? ov.offsetX ?? meta.defaultOffsetX ?? 0);
      const userOffY = dirSync ? dirSync.offsetY : Number(ov.endOffsetY ?? ov.offsetY ?? meta.defaultOffsetY ?? 0);

      const spawnImpact = () => {
        if (!this.add || !this.textures.exists(resolvedKey)) return;
        const curCx = Number(caster?.x ?? casterX);
        const curCy = Number(caster?.y ?? casterY);
        const curTx = Number(target?.x ?? tgtX);
        const curTy = Number(target?.y ?? tgtY);

        let anchorSprite = null;
        let anchorOffX = 0;
        let anchorOffY = -targetH * 0.34;
        let fx = curTx;
        let fy = curTy - targetH * 0.34;

        if (dirSync?.useFeetAnchor) {
          anchorSprite = caster;
          anchorOffX = 0;
          anchorOffY = 0;
          fx = curCx;
          fy = curCy;
        } else if (isSelfBuff || isAoeSelf) {
          anchorSprite = caster;
          anchorOffX = 0;
          anchorOffY = isGroundFeet ? 0 : -casterH * 0.34;
          fx = curCx;
          fy = curCy + anchorOffY;
        } else if (isFrontHero) {
          const dirX = facing === "right" ? 1 : (facing === "left" ? -1 : 0);
          const dirY = facing === "down" ? 1 : (facing === "up" ? -1 : 0);
          anchorSprite = caster;
          anchorOffX = dirX * 28;
          anchorOffY = -casterH * 0.34 + dirY * 20;
          fx = curCx + anchorOffX;
          fy = curCy + anchorOffY;
        } else if (isAoeArea) {
          fx = curTx;
          fy = isGroundFeet ? curTy : (curTy - targetH * 0.28);
        } else if (isMelee) {
          if (hasDistinctTarget && target?.active !== false) {
            anchorSprite = target;
            anchorOffX = 0;
            anchorOffY = -targetH * 0.34;
            fx = curTx;
            fy = curTy + anchorOffY;
          } else {
            const dirX = facing === "right" ? 1 : (facing === "left" ? -1 : 0);
            const dirY = facing === "down" ? 1 : (facing === "up" ? -1 : 0);
            anchorSprite = caster;
            anchorOffX = dirX * 28;
            anchorOffY = -casterH * 0.34 + dirY * 20;
            fx = curCx + anchorOffX;
            fy = curCy + anchorOffY;
          }
        } else {
          if (target && target.active !== false) {
            anchorSprite = target;
            anchorOffX = 0;
            anchorOffY = isGroundFeet ? 0 : -targetH * 0.34;
          }
          fx = curTx;
          fy = isGroundFeet ? curTy : (curTy - targetH * 0.34);
        }

        if (ov.followTarget === false) {
          anchorSprite = null;
        }

        const animSprite = this.add.sprite(fx - optOffX + userOffX, fy - optOffY + userOffY, resolvedKey, startFrame);
        animSprite.setOrigin(0.5, 0.5);
        animSprite.setBlendMode(String(ov.blendMode || "").toUpperCase() === "ADD" ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL);
        animSprite.setScale(targetScaleX, targetScaleY);
        const computeDepth = (baseY, baseSprite) => {
          if (behindHero && caster) return Math.max(1, (caster.depth || 100) - 0.5);
          return Math.max(baseSprite?.depth || 100, caster?.depth || 100, target?.depth || 100, 100 + Math.floor(baseY)) + 6;
        };
        animSprite.setDepth(computeDepth(fy, caster));
        if (ov.tint && /^#[0-9a-fA-F]{6}$/.test(String(ov.tint))) {
          animSprite.setTint(parseInt(String(ov.tint).slice(1), 16));
        }

        const extraRad = Phaser.Math.DegToRad(dirSync ? dirSync.rotation : Number(ov.rotation ?? meta.defaultRotation ?? 0));
        let baseRotRad = extraRad;
        if ((cleanLower === "30FPS_FA01_02_Thrust" && !dirSync) || ov.autoAim) {
          const fMap = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 };
          baseRotRad = (hasDistinctTarget ? Math.atan2(dyAim, dxAim) : (fMap[facing] ?? 0)) + extraRad;
          animSprite.setRotation(baseRotRad);
        } else {
          animSprite.setRotation(baseRotRad);
          if (flipLeft) animSprite.setFlipX(true);
          if (flipTop) animSprite.setFlipY(true);
        }

        const frameTweaks = (ov.frameTweaks && typeof ov.frameTweaks === "object") ? ov.frameTweaks : null;
        const getFrameTweak = (fIdx) => {
          const ft = frameTweaks?.[String(fIdx)];
          if (!ft || typeof ft !== "object") return { dx: 0, dy: 0, sm: 1.0, dr: 0 };
          const signX = flipLeft ? -1 : 1;
          const sm = (ft.scaleMult !== undefined && Number(ft.scaleMult) > 0) ? Number(ft.scaleMult) : 1.0;
          return {
            dx: (Number(ft.dx) || 0) * signX,
            dy: Number(ft.dy) || 0,
            sm,
            dr: Phaser.Math.DegToRad((Number(ft.rot) || 0) * signX)
          };
        };
        const applyFrameTweakToSprite = (fIdx) => {
          if (!frameTweaks || !animSprite.scene) return;
          const tw = getFrameTweak(fIdx);
          animSprite.setScale(targetScaleX * tw.sm, targetScaleY * tw.sm);
          animSprite.setRotation(baseRotRad + tw.dr);
          if (!anchorSprite) {
            animSprite.setPosition(fx - optOffX + userOffX + tw.dx, fy - optOffY + userOffY + tw.dy);
          }
        };
        if (frameTweaks) {
          applyFrameTweakToSprite(startFrame);
          animSprite.on(Phaser.Animations.Events.ANIMATION_UPDATE, (_anim, frame) => {
            const fIdx = Number(frame?.textureFrame ?? startFrame);
            applyFrameTweakToSprite(fIdx);
          });
        }

        let followFn = null;
        if (anchorSprite) {
          followFn = () => {
            if (!animSprite.scene || !anchorSprite.scene || anchorSprite.active === false) return;
            const curF = Number(animSprite.anims?.currentFrame?.textureFrame ?? startFrame);
            const tw = frameTweaks ? getFrameTweak(curF) : { dx: 0, dy: 0 };
            const nx = anchorSprite.x + anchorOffX - optOffX + userOffX + tw.dx;
            const ny = anchorSprite.y + anchorOffY - optOffY + userOffY + tw.dy;
            animSprite.setPosition(nx, ny);
            animSprite.setDepth(computeDepth(anchorSprite.y, anchorSprite));
          };
          this.events.on("update", followFn);
        }

        const cleanup = () => {
          if (followFn) {
            this.events.off("update", followFn);
            followFn = null;
          }
          if (animSprite.scene) animSprite.destroy();
        };
        animSprite.once("animationcomplete", cleanup);
        animSprite.once("destroy", () => {
          if (followFn) {
            this.events.off("update", followFn);
            followFn = null;
          }
        });
        animSprite.play(animPlayKey);
      };

      if (isRangedLine && aimDist > 64) {
        const sx = casterX + Number(ov.startOffsetX || 0);
        const sy = casterY + (ov.startOffsetY !== undefined ? Number(ov.startOffsetY) : (-casterH * 0.35));
        const ex = tgtX + Number(ov.endOffsetX || 0);
        const ey = tgtY + (ov.endOffsetY !== undefined ? Number(ov.endOffsetY) : (-targetH * 0.35));
        const ang = Math.atan2(ey - sy, ex - sx);
        const travelMs = Math.max(130, Math.min(200, Math.round(aimDist * 0.45)));
        const boltColor = (ov.trailColor && /^#[0-9a-fA-F]{6}$/.test(String(ov.trailColor)))
          ? parseInt(String(ov.trailColor).slice(1), 16)
          : (/fire|igni|meteor|explosion/i.test(cleanLower) ? 0xff7b39
            : (/ice|glacial/i.test(cleanLower) ? 0x63d2ff
            : (/thunder|lightning/i.test(cleanLower) ? 0xf6e05e
            : (/dark|curse|absorb/i.test(cleanLower) ? 0xa855f7
            : (/holy|heal|light|cure|recovery/i.test(cleanLower) ? 0x9ae6b4 : 0x63b3ed)))));
        const bolt = this.add.rectangle(sx, sy, 22, 4, boltColor, 0.92);
        bolt.setRotation(ang);
        bolt.setDepth(Math.max(caster?.depth || 100, target?.depth || 100) + 8);
        this.tweens.add({
          targets: bolt,
          x: ex,
          y: ey,
          duration: travelMs,
          ease: "Linear",
          onComplete: () => {
            bolt.destroy();
            spawnImpact();
          }
        });
      } else {
        spawnImpact();
      }
    };

    if (this.textures.exists(animKey)) {
      renderPaintedAnim(animKey);
    } else if (animMeta?.url || animMeta?.file) {
      const url = animMeta.url || animMeta.file;
      const fw = Number(animMeta.frameWidth || 192);
      const fh = Number(animMeta.frameHeight || 192);
      this.load.spritesheet(animKey, url, { frameWidth: fw, frameHeight: fh });
      this.load.once(`filecomplete-spritesheet-${animKey}`, () => renderPaintedAnim(animKey));
      if (!this.load.isLoading()) this.load.start();
    } else if (this.textures.exists("anim_steel_slash")) {
      renderPaintedAnim("anim_steel_slash");
    } else if (this.textures.exists("anim_30FPS_FA01_01_Slash")) {
      renderPaintedAnim("anim_30FPS_FA01_01_Slash");
    }
  }

  _runSkillEventsVisual(data, rawImpactX, rawImpactY) {
    // 3. Processamento de Eventos de Dano e Números Flutuantes (Fase 5 - 5.6: Limpeza visual)
    if (data.events && data.events.length > 0) {
      const isLocalCaster = !data.casterId || data.casterId === this.localPlayer?.id || data.playerId === this.localPlayer?.id;
      const combatHits = data.events.filter(ev => ev.type === "combat_hit");
      if (isLocalCaster && combatHits.length >= 3) {
        // Fase 5 (5.6): "X ALVOS ATINGIDOS" apenas para o conjurador quando X >= 3
        this.showFloatingText(rawImpactX, rawImpactY - 48, `🎯 ${combatHits.length} ALVOS ATINGIDOS!`, "#f6e05e", true);
      }

      // Telegraph de área no solo apenas para o conjurador (limitado por _maxActiveAoE)
      if (isLocalCaster && combatHits.length > 0) {
        const areaRadius = Math.max(70, combatHits.length > 1 ? 120 : 80);
        this.showAoETelegraph(rawImpactX, rawImpactY, areaRadius, 260, 0xd4af37);
      }

      for (const ev of data.events) {
        if (ev.type === "combat_hit") {
          const mSprite = this.monsters.get(ev.targetId);
          const monX = ev.x || mSprite?.x || rawImpactX;
          const monY = ev.y || mSprite?.y || rawImpactY;
          const isCurrentTarget = ev.targetId === this.selectedTargetId || ev.targetId === this.combatTargetId;
          const shouldShowDamage = Boolean(window.showAllDamageNumbers || isLocalCaster || isCurrentTarget || ev.targetId === this.localPlayer?.id);

          if (ev.intangible) {
            if (shouldShowDamage) this.showFloatingText(monX, monY - 25, "INTANGÍVEL!", "#b794f4", true);
            if (mSprite) {
              mSprite.setTint(0xb794f4);
              this.time.delayedCall(160, () => mSprite.clearTint());
            }
          } else if (ev.immune) {
            if (shouldShowDamage) this.showFloatingText(monX, monY - 25, "IMUNE", "#00d2ff", true);
            if (mSprite) {
              mSprite.setTint(0x00d2ff);
              this.time.delayedCall(160, () => mSprite.clearTint());
            }
          } else if (ev.missed) {
            if (shouldShowDamage) this.showFloatingText(monX, monY - 25, "Errou!", "#9ca3af", false);
          } else if (ev.dodged || ev.evaded) {
            if (shouldShowDamage) this.showFloatingText(monX, monY - 25, "Esquivou!", "#63b3ed", false);
          } else if (ev.blocked) {
            if (shouldShowDamage) this.showFloatingText(monX, monY - 25, "Bloqueado!", "#ecc94b", false);
          } else if (ev.isReflected) {
            if (shouldShowDamage && Number(ev.damage || 0) > 0) this.showFloatingText(monX, monY - 35, `REFLETIDO! -${ev.damage}`, "#ff79c6", true);
            if (this.localPlayerSprite && ev.targetId === this.localPlayer?.id) {
              this.localPlayerSprite.setTint(0xff79c6);
              this.time.delayedCall(150, () => this.localPlayerSprite.clearTint());
            }
          } else if (Number(ev.damage || 0) <= 0) {
            if (shouldShowDamage) this.showFloatingText(monX, monY - 25, "Esquivou!", "#63b3ed", false);
          } else {
            if (shouldShowDamage) {
              const hitText = ev.isCrit ? `CRÍTICO! -${ev.damage}` : `-${ev.damage}`;
              const hitColor = ev.isCrit ? "#ecc94b" : "#ff3333";
              this.showFloatingText(monX, monY - 25, hitText, hitColor, ev.isCrit);
            }

            if (mSprite && mSprite.visible && !mSprite.isDying) {
              // 1. Flash duplo de impacto (Branco relâmpago 50ms -> Vermelho vivo 80ms)
              mSprite.setTint(0xffffff);
              this.time.delayedCall(50, () => {
                if (mSprite.visible && !mSprite.isDying) {
                  mSprite.setTint(0xff2222);
                  this.time.delayedCall(80, () => {
                    if (!mSprite.isDying) mSprite.clearTint();
                  });
                } else {
                  mSprite.clearTint();
                }
              });

              // 2. Animação de impacto com limite global de VFX simultâneos (Fase 5 - 5.6)
              const impactKey = this.anims.exists("anim_hit") ? "anim_hit" : (this.anims.exists("anim_slash") ? "anim_slash" : null);
              if (impactKey && (this._activeVfxCount || 0) < (this._maxActiveVfx || 24)) {
                this._activeVfxCount = (this._activeVfxCount || 0) + 1;
                const targetH = mSprite.displayHeight || 40;
                const hitVfx = this.add.sprite(monX, monY - targetH * 0.45, impactKey)
                  .setOrigin(0.5, 0.5)
                  .setDepth((mSprite.depth || 100) + 4)
                  .setScale(0.65);
                hitVfx.play(impactKey);
                hitVfx.on("animationcomplete", () => {
                  this._activeVfxCount = Math.max(0, (this._activeVfxCount || 1) - 1);
                  hitVfx.destroy();
                });
              }
            }
          }

          // Se o golpe derrotou o monstro, libera seleção e anima morte imediatamente
          if (ev.isDead) {
            this.handleMonsterDeath(ev.targetId, mSprite);
          }
        } else if (ev.type === "keira_dome") {
          const r = Math.max(120, Number(ev.radius || 135));
          const dur = Math.max(4000, Number(ev.durationMs || 8000));
          const cx = Number(ev.x ?? this.localPlayerSprite?.x ?? 0);
          const cy = Number(ev.y ?? this.localPlayerSprite?.y ?? 0);
          const dome = this.add.circle(cx, cy - 12, r, 0x63b3ed, 0.14).setDepth(95);
          dome.setStrokeStyle(3, 0x90cdf4, 0.85);
          const domeTween = this.tweens.add({
            targets: dome,
            alpha: { from: 0.9, to: 0.45 },
            duration: 700,
            yoyo: true,
            repeat: -1
          });
          this.time.delayedCall(dur, () => {
            domeTween?.stop?.();
            dome?.destroy?.();
          });
        } else if (ev.type === "ground_zone_spawn") {
          const r = Math.max(24, Number(ev.radius || 105));
          const dur = Math.max(800, Number(ev.durationMs || 9000));
          const cx = Number(ev.x ?? this.localPlayerSprite?.x ?? 0);
          const cy = Number(ev.y ?? this.localPlayerSprite?.y ?? 0);
          const zoneVfx = String(ev.vfx || ev.zoneType || "");
          if (zoneVfx.startsWith("pvfx:ground/") && this.vfx?.createGroundZoneVisual) {
            this.vfx.createGroundZoneVisual(zoneVfx, cx, cy, r, dur);
          } else {
            const rune = this.add.graphics().setDepth(92);
            rune.lineStyle(2.5, 0xd6bcfa, 0.85);
            rune.strokePoints([
              { x: cx, y: cy - r * 0.65 },
              { x: cx + r, y: cy },
              { x: cx, y: cy + r * 0.65 },
              { x: cx - r, y: cy }
            ], true);
            rune.lineStyle(1.5, 0xb794f4, 0.65);
            rune.strokeRect(cx - r * 0.35, cy - r * 0.25, r * 0.7, r * 0.5);
            const yrdenTween = this.tweens.add({
              targets: rune,
              alpha: { from: 0.95, to: 0.45 },
              duration: 650,
              yoyo: true,
              repeat: -1
            });
            if (!Array.isArray(this._groundZones)) this._groundZones = [];
            const entry = { outer: rune, inner: null, tween: yrdenTween };
            this._groundZones.push(entry);
            this.time.delayedCall(dur, () => {
              yrdenTween?.stop?.();
              rune?.destroy?.();
              if (Array.isArray(this._groundZones)) {
                this._groundZones = this._groundZones.filter((z) => z !== entry);
              }
            });
          }
        } else if (ev.type === "debuff_applied") {
          const tgt = ev.playerId === this.localPlayer?.id ? this.localPlayerSprite : this.otherPlayers.get(ev.playerId);
          if (tgt) {
            const dbMap = {
              poison: { label: "☠️ ENVENENADO!", color: "#48bb78", tint: 0x48bb78 },
              bleed: { label: "🩸 SANGRANDO!", color: "#fc8181", tint: 0xe53e3e },
              burn: { label: "🔥 QUEIMANDO!", color: "#f6ad55", tint: 0xed8936 },
              slow: { label: "❄️ LENTO!", color: "#63b3ed", tint: 0x63b3ed }
            };
            const st = dbMap[ev.effect] || { label: `⚠️ ${String(ev.effect || "DEBUFF").toUpperCase()}`, color: "#fc8181", tint: 0xe53e3e };
            this.showFloatingText(tgt.x, tgt.y - 52, st.label, st.color, true);
            tgt.setTint?.(st.tint);
            this.time.delayedCall(600, () => {
              if (tgt?.active && !this.isDead) tgt.clearTint?.();
            });
          }
        } else if (ev.type === "player_dot") {
          const tgt = ev.playerId === this.localPlayer?.id ? this.localPlayerSprite : this.otherPlayers.get(ev.playerId);
          if (tgt) {
            const dotMap = {
              poison: { icon: "☠️", color: "#48bb78", tint: 0x48bb78 },
              bleed: { icon: "🩸", color: "#fc8181", tint: 0xe53e3e },
              burn: { icon: "🔥", color: "#f6ad55", tint: 0xed8936 }
            };
            const st = dotMap[ev.effect] || dotMap.poison;
            this.showFloatingText(tgt.x, tgt.y - 42, `-${ev.damage} ${st.icon}`, st.color, false);
            tgt.setTint?.(st.tint);
            this.time.delayedCall(350, () => {
              if (tgt?.active && !this.isDead) tgt.clearTint?.();
            });
          }
        } else if (ev.type === "heal") {
          const healTarget = ev.playerId === this.localPlayer?.id ? this.localPlayerSprite : (this.otherPlayers.get(ev.playerId) || { x: data.x, y: data.y });
          if (healTarget) {
            this.showFloatingText(healTarget.x, healTarget.y - 35, `+${ev.amount} HP`, "#48bb78", false);
          }
        } else if (ev.type === "teleport" && !data.movedPlayer) {
          const tpSprite = ev.playerId === this.localPlayer?.id ? this.localPlayerSprite : this.otherPlayers.get(ev.playerId);
          if (tpSprite && Number.isFinite(Number(ev.x)) && Number.isFinite(Number(ev.y))) {
            tpSprite.x = Number(ev.x);
            tpSprite.y = Number(ev.y);
          }
        } else if (ev.type === "player_transformed") {
          const targetSprite = ev.playerId === this.localPlayer?.id ? this.localPlayerSprite : this.otherPlayers.get(ev.playerId);
          if (targetSprite && ev.sprite) {
            const baseKey = targetSprite._preTransformHeroKey || targetSprite.heroKey || this.localPlayer?.heroId || "geralt";
            targetSprite._preTransformHeroKey = baseKey;
            targetSprite.heroKey = ev.sprite;
            this.applyHeroAppearance(targetSprite, ev.sprite, this.localPlayer?.facing || "down");
            this.showFloatingText(targetSprite.x, targetSprite.y - 45, "TRANSFORMAÇÃO!", "#ff5555", true);
            targetSprite.setTint(0xff2222);
            this.time.delayedCall(300, () => targetSprite.clearTint());
            const dur = Math.max(1000, Number(ev.durationMs || 15000));
            this.time.delayedCall(dur, () => {
              if (targetSprite?.active && targetSprite._preTransformHeroKey) {
                const restoreKey = targetSprite._preTransformHeroKey;
                targetSprite._preTransformHeroKey = null;
                targetSprite.heroKey = restoreKey;
                this.applyHeroAppearance(targetSprite, restoreKey, this.localPlayer?.facing || "down");
              }
            });
          }
        }
      }
    }
  }

  handleCombatEvent(evt) {
    if (evt.type === "boss_heal") {
      if (Number.isFinite(Number(evt.x)) && Number.isFinite(Number(evt.y))) {
        this.showFloatingText(Number(evt.x), Number(evt.y) - 42, `+${Number(evt.amount || 0)} HP`, "#68d391", true);
      }
      return;
    }
    if (evt.type === "monster_attack") {
      if (evt.targetMonsterId && !evt.targetPlayerId) {
        const tm = this.monsters?.get?.(evt.targetMonsterId);
        if (tm) {
          this.showFloatingText(tm.x, tm.y - 32, `-${Number(evt.damage || 0)}`, "#fc8181", false);
        }
        return;
      }
      const isLocal = !evt.targetPlayerId || evt.targetPlayerId === this.localPlayer?.id;
      const targetSprite = isLocal ? this.localPlayerSprite : this.otherPlayers.get(evt.targetPlayerId);

      if (isLocal) {
        if (evt.monsterId) {
          this.combatTargetId = evt.monsterId;
          this.lastCombatTime = Date.now();
        }
        if (this.localPlayerSprite) {
          if (evt.missed) {
            window.WitcherAudio?.playSfx("evade", 120);
            this.showFloatingText(this.localPlayerSprite.x, this.localPlayerSprite.y - 30, "Errou!", "#9ca3af", false);
          } else if (evt.dodged || evt.evaded) {
            window.WitcherAudio?.playSfx("evade", 120);
            this.showFloatingText(this.localPlayerSprite.x, this.localPlayerSprite.y - 30, "Esquivou!", "#63b3ed", false);
          } else if (evt.absorbed && (!evt.damage || evt.damage <= 0)) {
            window.WitcherAudio?.playSfx("shield", 120);
            this.showFloatingText(this.localPlayerSprite.x, this.localPlayerSprite.y - 30, "ABSORVIDO!", "#ecc94b", false);
          } else if (Number(evt.damage || 0) <= 0) {
            window.WitcherAudio?.playSfx("evade", 120);
            this.showFloatingText(this.localPlayerSprite.x, this.localPlayerSprite.y - 30, "Esquivou!", "#63b3ed", false);
          } else {
            window.WitcherAudio?.playSfx("damage_taken", 110);
            // Dano tomado pelo jogador: texto flutuante em vermelho vivo com pop
            this.showFloatingText(this.localPlayerSprite.x, this.localPlayerSprite.y - 30, `-${evt.damage}`, "#ff3333", false);
            // Flash vermelho tátil no próprio herói
            this.localPlayerSprite.setTint(0xff3333);
            this.time.delayedCall(120, () => this.localPlayerSprite.clearTint());
          }
        }
        // Vinheta suave nas bordas da tela (ZERO tremor de tela)
        const vignette = document.getElementById("witcher-vignette-overlay");
        if (vignette) {
          vignette.classList.add("damage-pulse");
          setTimeout(() => vignette.classList.remove("damage-pulse"), 160);
        }
      } else if (targetSprite) {
        if (window.showAllDamageNumbers) {
          const otherDmgTxt = evt.missed ? "Errou!" : ((evt.dodged || evt.evaded || Number(evt.damage || 0) <= 0) ? "Esquivou!" : `-${evt.damage}`);
          this.showFloatingText(targetSprite.x, targetSprite.y - 30, otherDmgTxt, Number(evt.damage || 0) > 0 ? "#fc8181" : "#63b3ed", false);
        }
        targetSprite.setTint(0xff3333);
        this.time.delayedCall(120, () => targetSprite.clearTint());
      }

      // Animação de ataque do monstro: bote procedural isolado em try/catch
      if (evt.monsterId && targetSprite) {
        const mSprite = this.monsters.get(evt.monsterId);
        const skillVfx = (evt.vfx && this.anims.exists(evt.vfx)) ? evt.vfx : null;
        try {
          if (mSprite && mSprite.visible && !mSprite.isDying && !mSprite._inMeleeBote) {
            const angle = Phaser.Math.Angle.Between(mSprite.x, mSprite.y, targetSprite.x, targetSprite.y);
            const cosA = Math.cos(angle);
            const sinA = Math.sin(angle);
            const baseX = mSprite.x;
            const baseY = mSprite.y;
            mSprite._inMeleeBote = true;
            this.tweens.add({
              targets: mSprite,
              x: baseX - cosA * 5,
              y: baseY - sinA * 5,
              duration: 55,
              ease: "Quad.easeOut",
              onComplete: () => {
                if (!mSprite || !mSprite.active) return;
                this.tweens.add({
                  targets: mSprite,
                  x: baseX + cosA * 14,
                  y: baseY + sinA * 14,
                  duration: 75,
                  ease: "Quad.easeOut",
                  onComplete: () => {
                    if (Number(evt.damage || 0) > 0 && targetSprite && targetSprite.active) {
                      try {
                        targetSprite.setTintFill(0xffffff);
                        this.time.delayedCall(70, () => {
                          if (targetSprite && targetSprite.active) targetSprite.clearTint();
                        });
                      } catch (_) {}
                    }
                    if (!mSprite || !mSprite.active) return;
                    this.tweens.add({
                      targets: mSprite,
                      x: baseX,
                      y: baseY,
                      duration: 90,
                      ease: "Quad.easeInOut",
                      onComplete: () => { if (mSprite) mSprite._inMeleeBote = false; }
                    });
                  }
                });
              }
            });
          }
        } catch (err) {
          console.warn("[MonsterBote]", err);
        }
        const clawAnim = skillVfx || (this.anims.exists("anim_claw") ? "anim_claw" : (this.anims.exists("anim_hit") ? "anim_hit" : "anim_slash"));
        if (clawAnim && this.anims.exists(clawAnim)) {
          const claw = this.add.sprite(targetSprite.x, targetSprite.y - 20, clawAnim)
            .setOrigin(0.5, 0.5)
            .setDepth(targetSprite.depth + 2)
            .setScale(0.7)
            .setTint(0xff4444);
          claw.play(clawAnim);
          claw.on("animationcomplete", () => claw.destroy());
        }
      }
    } else if (evt.type === "combat_hit") {
      if (evt.targetId) {
        this.combatTargetId = evt.targetId;
        this.lastCombatTime = Date.now();
      }
      // NENHUM camera shake! Imagem 100% estável e nítida
      if (this.anims.exists("anim_hit")) {
        const hitAnim = this.add.sprite(evt.x, evt.y - 24, "anim_hit").setOrigin(0.5, 0.5).setDepth((100 + Math.floor(evt.y)) + 5).setScale(0.65);
        hitAnim.play("anim_hit");
        hitAnim.on("animationcomplete", () => hitAnim.destroy());
      }
    }
  }

  startSupportHealChannelUi(durationMs = 10000) {
    this.stopSupportHealChannelUi();
    let box = document.getElementById("support-heal-channel-bar");
    if (!box) {
      box = document.createElement("div");
      box.id = "support-heal-channel-bar";
      box.style.cssText = "position:fixed;bottom:145px;left:50%;transform:translateX(-50%);z-index:9500;background:rgba(16,12,8,0.92);border:2px solid #c89b3c;border-radius:6px;padding:8px 14px;min-width:250px;text-align:center;box-shadow:0 4px 18px rgba(0,0,0,0.75);pointer-events:none;font-family:'Cinzel',Georgia,serif;";
      box.innerHTML = `
        <div id="support-heal-label" style="color:#f6e05e;font-size:12px;font-weight:bold;margin-bottom:4px;">Restaurando vitalidade... 10s</div>
        <div style="width:100%;height:8px;background:#1a1510;border:1px solid #5a422d;border-radius:4px;overflow:hidden;">
          <div id="support-heal-fill" style="width:0%;height:100%;background:linear-gradient(90deg,#38a169,#68d391);transition:width 0.1s linear;"></div>
        </div>
        <div style="color:#cbd5e0;font-size:10px;margin-top:3px;font-family:Inter,sans-serif;">Permaneça parado</div>
      `;
      document.body.appendChild(box);
    }
    box.style.display = "block";
    const startAt = Date.now();
    const fill = document.getElementById("support-heal-fill");
    const label = document.getElementById("support-heal-label");
    if (this.localPlayerSprite) {
      this.localPlayerSprite.setTint(0x68d391);
    }
    this._supportHealTimer = setInterval(() => {
      const elapsed = Date.now() - startAt;
      const pct = Math.min(100, (elapsed / durationMs) * 100);
      const remSec = Math.max(0, Math.ceil((durationMs - elapsed) / 1000));
      if (fill) fill.style.width = `${pct.toFixed(1)}%`;
      if (label) label.textContent = `Restaurando vitalidade... ${remSec}s`;
      if (elapsed >= durationMs) {
        this.stopSupportHealChannelUi();
      }
    }, 100);
  }

  stopSupportHealChannelUi() {
    if (this._supportHealTimer) {
      clearInterval(this._supportHealTimer);
      this._supportHealTimer = null;
    }
    const box = document.getElementById("support-heal-channel-bar");
    if (box) box.style.display = "none";
    if (this.localPlayerSprite && !this.isDead) {
      this.localPlayerSprite.clearTint?.();
    }
  }

  startSlimeRootUi(durationMs = 5000) {
    this.stopSlimeRootUi();
    let box = document.getElementById("slime-root-bar");
    if (!box) {
      box = document.createElement("div");
      box.id = "slime-root-bar";
      box.style.cssText = "position:fixed;bottom:145px;left:50%;transform:translateX(-50%);z-index:9510;background:rgba(12,24,14,0.94);border:2px solid #4ade80;border-radius:6px;padding:8px 14px;min-width:240px;text-align:center;box-shadow:0 4px 18px rgba(0,0,0,0.78);pointer-events:none;font-family:'Cinzel',Georgia,serif;";
      box.innerHTML = `
        <div id="slime-root-label" style="color:#86efac;font-size:12px;font-weight:bold;margin-bottom:4px;">Preso na gosma: 5s</div>
        <div style="width:100%;height:8px;background:#0f1f14;border:1px solid #22543d;border-radius:4px;overflow:hidden;">
          <div id="slime-root-fill" style="width:100%;height:100%;background:linear-gradient(90deg,#22c55e,#86efac);transition:width 0.1s linear;"></div>
        </div>
      `;
      document.body.appendChild(box);
    }
    box.style.display = "block";
    if (this.localPlayerSprite && this.add) {
      this._slimeFeetPuddle = this.add.ellipse(this.localPlayerSprite.x, this.localPlayerSprite.y + 4, 34, 16, 0x22c55e, 0.55)
        .setDepth((this.localPlayerSprite.depth || 100) - 1);
      this.localPlayerSprite.setTint(0x86efac);
    }
    const startAt = Date.now();
    const label = document.getElementById("slime-root-label");
    const fill = document.getElementById("slime-root-fill");
    this._slimeRootTimer = setInterval(() => {
      const elapsed = Date.now() - startAt;
      const remMs = Math.max(0, durationMs - elapsed);
      const remSec = Math.max(0, Math.ceil(remMs / 1000));
      const pct = Math.max(0, Math.min(100, (remMs / durationMs) * 100));
      if (label) label.textContent = `Preso na gosma: ${remSec}s`;
      if (fill) fill.style.width = `${pct.toFixed(1)}%`;
      if (this._slimeFeetPuddle && this.localPlayerSprite) {
        this._slimeFeetPuddle.setPosition(this.localPlayerSprite.x, this.localPlayerSprite.y + 4);
      }
      if (remMs <= 0) this.stopSlimeRootUi();
    }, 100);
  }

  stopSlimeRootUi() {
    if (this._slimeRootTimer) {
      clearInterval(this._slimeRootTimer);
      this._slimeRootTimer = null;
    }
    const box = document.getElementById("slime-root-bar");
    if (box) box.style.display = "none";
    if (this._slimeFeetPuddle) {
      try { this._slimeFeetPuddle.destroy(); } catch {}
      this._slimeFeetPuddle = null;
    }
    if (this.localPlayerSprite && !this.isDead) {
      this.localPlayerSprite.clearTint?.();
    }
  }

  playMirrorFlash(x, y) {
    if (!this.add) return;
    const flash = this.add.ellipse(x, y - 16, 48, 64, 0xbae6fd, 0.72).setDepth(9000);
    this.tweens.add({
      targets: flash,
      alpha: 0,
      scaleX: 1.5,
      scaleY: 1.5,
      duration: 450,
      ease: "Quad.easeOut",
      onComplete: () => { try { flash.destroy(); } catch {} }
    });
  }

  handleEventActions(data) {
    if (data.actions) {
      for (const act of data.actions) {
        if (act.type === "show_text") {
          window.dispatchEvent(new CustomEvent("show_npc_dialog", {
            detail: { speaker: act.speaker, text: act.text }
          }));
        } else if (act.type === "open_market") {
          window.dispatchEvent(new CustomEvent("open_market_dialog"));
        } else if (act.type === "reward_received") {
          const gold = act.gold || 0;
          const exp = act.exp || 0;
          if (gold > 0) this.showFloatingText(this.localPlayerSprite.x, this.localPlayerSprite.y - 45, `+${gold} Coroas`, "#ecc94b", false);
          if (exp > 0) this.showFloatingText(this.localPlayerSprite.x, this.localPlayerSprite.y - 65, `+${exp} EXP`, "#63b3ed", false);
        } else if (act.type === "open_mail") {
          window.dispatchEvent(new CustomEvent("open_mail_dialog"));
        } else if (act.type === "teleport") {
          if (act.x !== undefined && act.y !== undefined && this.localPlayerSprite) {
            this.localPlayerSprite.x = act.x;
            this.localPlayerSprite.y = act.y;
            this.socket.emit("player_move_input", { x: act.x, y: act.y });
            this.showFloatingText(act.x, act.y - 30, "Teleportado!", "#8be9fd", false);
          }
        } else if (act.type === "heal") {
          const amt = act.amount || 100;
          this.showFloatingText(this.localPlayerSprite.x, this.localPlayerSprite.y - 35, `+${amt} HP (Restaurado)`, "#50fa7b", false);
          if (this.anims.exists("anim_heal")) {
            const hAnim = this.add.sprite(this.localPlayerSprite.x, this.localPlayerSprite.y, "anim_heal").setDepth((this.localPlayerSprite.depth || 100) + 5);
            hAnim.play("anim_heal");
            hAnim.on("animationcomplete", () => hAnim.destroy());
          }
        } else if (act.type === "play_anim") {
          const aKey = act.animKey || "anim_heal";
          if (this.anims.exists(aKey) && this.localPlayerSprite) {
            const aSpr = this.add.sprite(this.localPlayerSprite.x, this.localPlayerSprite.y, aKey).setDepth((this.localPlayerSprite.depth || 100) + 5);
            aSpr.play(aKey);
            aSpr.on("animationcomplete", () => aSpr.destroy());
          }
        }
      }
    }
  }

  showLevelUpAnimation(level) {
    if (!this.localPlayerSprite) return;
    const px = this.localPlayerSprite.x;
    const py = this.localPlayerSprite.y;

    // 1. Animação de Luz Dourada Rúnica
    if (this.anims.exists("anim_meditate")) {
      const aura = this.add.sprite(px, py - 10, "anim_meditate").setDepth((this.localPlayerSprite.depth || 100) + 5).setTint(0xffd700);
      aura.play("anim_meditate");
      aura.on("animationcomplete", () => aura.destroy());
    }

    // 2. Texto Flutuante Dourado "LEVEL UP! Nv. X"
    const lvlText = this.add.text(px, py - 50, `⭐ LEVEL UP! NÍVEL ${level} ⭐`, {
      fontFamily: '"Cinzel", "MedievalSharp", Georgia, serif',
      fontSize: "14px",
      fontStyle: "bold",
      color: "#ffd700",
      stroke: "#000000",
      strokeThickness: 4,
      resolution: 3
    }).setOrigin(0.5).setDepth(60000);

    this.tweens.add({
      targets: lvlText,
      y: py - 95,
      scale: 1.25,
      alpha: 0,
      duration: 1800,
      ease: "Cubic.easeOut",
      onComplete: () => lvlText.destroy()
    });

    this.cameras.main.flash(300, 255, 215, 0, false);
  }

  cleanupBeforeHeroSwitch(nextPlayer = null) {
    // Destrói overlays de armas LPC pendentes
    if (this._activeWeaponOverlays) {
      for (const ov of this._activeWeaponOverlays) {
        if (ov && ov.active) ov.destroy();
      }
      this._activeWeaponOverlays.clear();
    }
    // Limpa tweens/estados pendentes do sprite local sem corromper texturas do mapa
    if (this.localPlayerSprite) {
      this.tweens.killTweensOf(this.localPlayerSprite);
      this.localPlayerSprite.angle = 0;
      this.localPlayerSprite._inBasicLunge = false;
      this.localPlayerSprite.anims?.stop();
    }
    this.isAttacking = false;
    this.autoAttackTargetId = null;
    this.clickMoveTarget = null;
    // Remove duplicatas residuais (tanto do ID antigo quanto do novo) em otherPlayers e _worldPlayersCache
    const idsToPurge = [this.localPlayer?.id, nextPlayer?.id].filter(Boolean);
    for (const pid of idsToPurge) {
      this._worldPlayersCache?.delete(pid);
      if (this.otherPlayers?.has(pid)) {
        this._destroyOtherPlayerSprite(this.otherPlayers.get(pid));
        this.otherPlayers.delete(pid);
      }
    }
  }

  updateActiveWeaponOverlays() {
    if (!this._activeWeaponOverlays || this._activeWeaponOverlays.size === 0) return;
    for (const ov of this._activeWeaponOverlays) {
      if (!ov || !ov.active || !ov._ownerSprite || !ov._ownerSprite.active) {
        if (ov && ov.active) ov.destroy();
        this._activeWeaponOverlays.delete(ov);
        continue;
      }
      const owner = ov._ownerSprite;
      ov.setPosition(owner.x + (ov._offX || 0), owner.y + (ov._offY || -24));
      ov.setDepth(ov._facing === "up" ? (owner.depth - 1) : (owner.depth + 2));
    }
  }

  getBasicAttackStyle(heroKey) {
    const k = String(heroKey || "").replace(/^hero_/, "").toLowerCase();
    if (k === "olgierd") return "saber";
    if (["geralt", "ciri", "eskel", "letho", "cerys", "saskia", "vesemir"].includes(k)) return "sword";
    if (["dandelion", "priscilla"].includes(k)) return "lute";
    if (["sigismund", "syanna", "vlodimir"].includes(k)) return "dagger";
    if (k === "lambert") return "bow";
    if (["regis", "morkvarg", "dettlaff"].includes(k)) return "claws";
    if (["zoltan", "hjalmar"].includes(k)) return "axe";
    return "magic";
  }

  ensureLpcWeaponAnims() {
    if (this._lpcWeaponAnimsReady) return;
    this._lpcWeaponAnimsReady = true;

    const defs = [
      { key: "lpc_sword",  cols: 6, fps: 26 },
      { key: "lpc_saber",  cols: 6, fps: 26 },
      { key: "lpc_dagger", cols: 8, fps: 36 },
      { key: "lpc_axe",    cols: 6, fps: 22 },
      { key: "lpc_bow",    cols: 8, fps: 32 }
    ];
    // Ordem oficial LPC: Linha 0 = up, Linha 1 = left, Linha 2 = down, Linha 3 = right
    const rowDirs = ["up", "left", "down", "right"];

    for (const d of defs) {
      if (!this.textures.exists(d.key)) continue;
      for (let r = 0; r < 4; r++) {
        const animKey = `${d.key}_${rowDirs[r]}`;
        if (this.anims.exists(animKey)) continue;
        const start = r * d.cols;
        const end = start + d.cols - 1;
        this.anims.create({
          key: animKey,
          frames: this.anims.generateFrameNumbers(d.key, { start, end }),
          frameRate: d.fps,
          repeat: 0
        });
      }
    }
  }

  playWeaponSwing(heroSprite, heroKey, facing = "down", opts = {}) {
    if (!heroSprite || !heroSprite.active) return;
    this.ensureLpcWeaponAnims();

    const cleanKey = String(heroKey || "geralt").replace(/^hero_/, "").toLowerCase();
    const style = this.getBasicAttackStyle(cleanKey);
    const zoltanMult = 1.0;
    const dir = ["up", "left", "down", "right"].includes(facing) ? facing : "down";

    // Impulso visual sutil sem alterar x/y (evita conflito com movimento/reconciliação do jogador)
    if (!heroSprite._inBasicLunge) {
      heroSprite._inBasicLunge = true;
      const baseSx = heroSprite.scaleX || 1;
      const baseSy = heroSprite.scaleY || 1;
      this.tweens.add({
        targets: heroSprite,
        scaleX: baseSx * 1.06,
        scaleY: baseSy * 0.95,
        duration: 65,
        ease: "Quad.easeOut",
        yoyo: true,
        onComplete: () => {
          if (heroSprite && heroSprite.active) {
            heroSprite.setScale(baseSx, baseSy);
            heroSprite._inBasicLunge = false;
          }
        }
      });
    }

    // Resolve alvo para projéteis (arco, alaúde/notas, garras, magia)
    const originX = heroSprite.x;
    const originY = heroSprite.y - Math.round(24 * zoltanMult);
    let tx = Number(opts.targetX);
    let ty = Number(opts.targetY);
    if (opts.targetId) {
      const tgt = this.monsters?.get(opts.targetId) || this.otherPlayers?.get(opts.targetId);
      if (tgt && tgt.visible) {
        tx = tgt.x;
        ty = tgt.y - Math.round((tgt.displayHeight || 48) * 0.45);
      }
    }
    if (!Number.isFinite(tx) || !Number.isFinite(ty)) {
      const reach = (style === "bow" || style === "magic" || style === "lute") ? 140 : 32;
      tx = originX + (dir === "right" ? reach : dir === "left" ? -reach : 0);
      ty = originY + (dir === "down" ? reach : dir === "up" ? -reach : 0);
    }
    const aimRad = Math.atan2(ty - originY, tx - originX);
    const aimDeg = Phaser.Math.RadToDeg(aimRad);

    // 1. ARCO DE CORTE DIRECIONAL LIMPO (sword, saber, axe, dagger) + ARCO (bow)
    if (style === "sword" || style === "saber" || style === "axe" || style === "dagger") {
      const dirAngle = dir === "right" ? 0 : (dir === "down" ? Math.PI * 0.5 : (dir === "left" ? Math.PI : -Math.PI * 0.5));
      const arcDist = 20 * zoltanMult;
      const cx = heroSprite.x + Math.cos(dirAngle) * arcDist;
      const cy = heroSprite.y - Math.round(18 * zoltanMult) + Math.sin(dirAngle) * arcDist;
      const radius = (style === "dagger" ? 16 : (style === "axe" ? 24 : 22)) * zoltanMult;
      const bladeColor = cleanKey === "ciri" ? 0x6ee7b7 : 0xe2e8f0;
      const trailColor = cleanKey === "saskia" ? 0xfb923c : 0x94a3b8;

      const slashGfx = this.add.graphics().setDepth(dir === "up" ? (heroSprite.depth - 1) : (heroSprite.depth + 3));
      this.tweens.add({
        targets: { t: 0 },
        t: 1,
        duration: 135,
        ease: "Cubic.easeOut",
        onUpdate: (tw) => {
          if (!slashGfx.active) return;
          const p = tw.getValue();
          slashGfx.clear();
          const sweepStart = dirAngle - Math.PI * 0.42 + p * Math.PI * 0.25;
          const sweepEnd = dirAngle + Math.PI * 0.42;
          slashGfx.lineStyle(3.2, trailColor, 0.45 * (1 - p));
          slashGfx.beginPath();
          slashGfx.arc(cx, cy, radius, sweepStart, sweepEnd, false);
          slashGfx.strokePath();
          slashGfx.lineStyle(1.8, bladeColor, 0.95 * (1 - p * 0.45));
          slashGfx.beginPath();
          slashGfx.arc(cx, cy, radius, sweepStart, sweepEnd, false);
          slashGfx.strokePath();
        },
        onComplete: () => slashGfx.destroy()
      });
      return;
    }

    if (style === "bow") {
      const cfg = { tex: "lpc_bow", scale: 0.88 * zoltanMult, offY: -24 * zoltanMult };
      const animKey = `${cfg.tex}_${dir}`;
      if (this.textures.exists(cfg.tex) && this.anims.exists(animKey)) {
        const wpnSpr = this.add.sprite(heroSprite.x, heroSprite.y + cfg.offY, cfg.tex, 0)
          .setOrigin(0.5, 0.5)
          .setScale(cfg.scale)
          .setDepth(dir === "up" ? (heroSprite.depth - 1) : (heroSprite.depth + 2));
        wpnSpr._ownerSprite = heroSprite;
        wpnSpr._offX = 0;
        wpnSpr._offY = cfg.offY;
        wpnSpr._facing = dir;
        if (!this._activeWeaponOverlays) this._activeWeaponOverlays = new Set();
        this._activeWeaponOverlays.add(wpnSpr);
        wpnSpr.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
          this._activeWeaponOverlays?.delete(wpnSpr);
          if (wpnSpr && wpnSpr.active) wpnSpr.destroy();
        });
        wpnSpr.play(animKey);
      }

      const hasArrowTex = this.textures.exists("weapon_arrow");
      let arrow;
      if (hasArrowTex) {
        const af = this.textures.get("weapon_arrow").get(0);
        const isVert = af ? (af.height > af.width) : false;
        const aScale = (isVert ? 18 : 6) / Math.max(8, Number(af?.height || 18));
        arrow = this.add.image(originX, originY, "weapon_arrow")
          .setOrigin(0.5, 0.5)
          .setScale(aScale)
          .setDepth(heroSprite.depth + 4)
          .setAngle(isVert ? (aimDeg + 90) : aimDeg);
      } else {
        arrow = this.add.rectangle(originX, originY, 16, 2.5, 0xe2e8f0)
          .setDepth(heroSprite.depth + 4)
          .setAngle(aimDeg);
      }
      const dist = Math.hypot(tx - originX, ty - originY);
      const travelMs = Math.max(100, Math.min(220, Math.round(dist * 0.55)));
      this.tweens.add({
        targets: arrow,
        x: tx,
        y: ty,
        duration: travelMs,
        ease: "Linear",
        onComplete: () => arrow.destroy()
      });
      return;
    }

    // 2. ALAÚDE (Dandelion, Priscilla): notas musicais douradas indo ao alvo
    if (style === "lute") {
      const notes = ["♪", "♫", "♪"];
      notes.forEach((sym, i) => {
        const note = this.add.text(originX, originY, sym, {
          fontSize: "13px",
          fontStyle: "bold",
          color: "#ffd700",
          stroke: "#000000",
          strokeThickness: 2.5
        }).setOrigin(0.5).setDepth(heroSprite.depth + 4);
        this.tweens.add({
          targets: note,
          x: tx + (i - 1) * 8,
          y: ty - 6 + (i === 1 ? -7 : 5),
          alpha: { from: 1, to: 0 },
          scale: { from: 0.85, to: 1.25 },
          duration: 220,
          delay: i * 45,
          ease: "Quad.easeOut",
          onComplete: () => note.destroy()
        });
      });
      return;
    }

    // 3. GARRAS (Regis, Morkvarg, Dettlaff): 3 riscos vermelhos
    if (style === "claws") {
      const cx = Math.hypot(tx - originX, ty - originY) < 90 ? tx : (originX + Math.cos(aimRad) * 24);
      const cy = Math.hypot(tx - originX, ty - originY) < 90 ? ty : (originY + Math.sin(aimRad) * 24);
      const clawGfx = this.add.graphics().setDepth(heroSprite.depth + 4);
      clawGfx.lineStyle(2, 0xdc2626, 0.9);
      for (const offset of [-5, 0, 5]) {
        clawGfx.beginPath();
        clawGfx.arc(cx + offset - 4, cy + 4, 14, -Math.PI * 0.65, -Math.PI * 0.1, false);
        clawGfx.strokePath();
      }
      this.tweens.add({
        targets: clawGfx,
        alpha: 0,
        duration: 160,
        ease: "Quad.easeOut",
        onComplete: () => clawGfx.destroy()
      });
      return;
    }

    // 4. MAGIA (feiticeiros em ataque básico): traço arcano direcional sem bolinhas genéricas
    const boltColor = /triss|fire/i.test(cleanKey) ? 0xff7a2b : 0xc084fc;
    const angle = Phaser.Math.Angle.Between(originX, originY, tx, ty);
    const bolt = this.add.rectangle(originX, originY, 16, 3, boltColor, 0.92).setDepth(heroSprite.depth + 4).setRotation(angle);
    const dist = Math.hypot(tx - originX, ty - originY);
    const travelMs = Math.max(100, Math.min(190, Math.round(dist * 0.6)));
    this.tweens.add({
      targets: bolt,
      x: tx,
      y: ty,
      duration: travelMs,
      ease: "Quad.easeOut",
      onComplete: () => bolt.destroy()
    });
  }

  showFloatingText(x, y, text, color, isCrit) {
    const jitterX = x + (Math.random() * 24 - 12);
    const txt = this.add.text(jitterX, y, text, {
      fontFamily: '"Cinzel", "MedievalSharp", Georgia, serif',
      fontSize: isCrit ? "16px" : "13px",
      fontStyle: "bold",
      color,
      stroke: "#000000",
      strokeThickness: isCrit ? 4 : 3,
      resolution: 3
    }).setOrigin(0.5).setDepth(60000).setScale(0.7);

    // Efeito de impacto tátil: cresce rapidamente (pop) e sobe desvanecendo suavemente
    this.tweens.add({
      targets: txt,
      scale: isCrit ? 1.35 : 1.15,
      duration: 80,
      ease: "Back.easeOut",
      onComplete: () => {
        this.tweens.add({
          targets: txt,
          y: y - 38,
          scale: 1.0,
          alpha: 0,
          duration: 750,
          ease: "Quad.easeOut",
          onComplete: () => txt.destroy()
        });
      }
    });
  }

  /**
   * Fase 4D: Overlay de Debug de Colisão HD (tecla F9, exclusivo isAdmin).
   */
  toggleDebugCollisionOverlay() {
    if (!this.localPlayer?.isAdmin) return;
    this.debugCollisionActive = !this.debugCollisionActive;
    if (!this.debugCollisionActive) {
      if (this.debugCollisionGfx) {
        this.debugCollisionGfx.clear();
        this.debugCollisionGfx.setVisible(false);
      }
      if (this.debugCollisionText) this.debugCollisionText.setVisible(false);
      return;
    }
    this.renderDebugCollisionOverlay();
  }

  renderDebugCollisionOverlay() {
    if (!this.debugCollisionActive) return;
    if (!this.debugCollisionGfx) {
      this.debugCollisionGfx = this.add.graphics().setDepth(99990);
    }
    if (!this.debugCollisionText) {
      this.debugCollisionText = this.add.text(12, 92, "", {
        fontSize: "12px",
        fontFamily: "Consolas, monospace",
        color: "#f6e05e",
        backgroundColor: "rgba(0,0,0,0.75)",
        padding: { x: 8, y: 4 }
      }).setScrollFactor(0).setDepth(99991);
    }
    const g = this.debugCollisionGfx;
    g.clear().setVisible(true);
    const cols = Array.isArray(this.collisionGrid) ? this.collisionGrid : [];
    const w = this.collisionGridWidth || this.currentMapWidth || 43;
    const h = this.collisionGridHeight || this.currentMapHeight || 24;
    const tileSize = 32;
    g.fillStyle(0xff3333, 0.28);
    g.lineStyle(1, 0xff6666, 0.45);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (cols[y * w + x] === 1) {
          g.fillRect(x * tileSize, y * tileSize, tileSize, tileSize);
          g.strokeRect(x * tileSize, y * tileSize, tileSize, tileSize);
        }
      }
    }
    const me = this.localPlayerSprite || this.localPlayer;
    if (me) {
      g.lineStyle(2, 0x48bb78, 0.9);
      g.strokeCircle(me.x, me.y, 14);
      this.debugCollisionText.setVisible(true).setText(
        `DEBUG COLISÃO HD (F9) | Mapa: ${this.currentMapId || "?"} (${w}x${h}) | Tile: (${Math.floor(me.x / 32)}, ${Math.floor(me.y / 32)}) | Px: (${Math.round(me.x)}, ${Math.round(me.y)})`
      );
    }
  }

  // =========================================================================
  // PESCA (20s) E MINERAÇÃO (10s) — NÓS NO MAPA + ANIMAÇÕES OVERLAY NO PHASER 3
  // =========================================================================
  clearGatherableNodes() {
    if (Array.isArray(this._miningNodeEntries)) {
      this._miningNodeEntries.forEach((n) => {
        n.glowTween?.stop?.();
        n.container?.destroy?.(true);
      });
    }
    this._miningNodeEntries = [];

    if (Array.isArray(this._fishingSpotEntries)) {
      this._fishingSpotEntries.forEach((f) => {
        f.bubbleTimer?.remove?.(false);
        f.ringTween?.stop?.();
        f.container?.destroy?.(true);
      });
    }
    this._fishingSpotEntries = [];

    if (this._fishingOverlays) {
      for (const k of Array.from(this._fishingOverlays.keys())) {
        this.stopFishingAnimation(k, null, false);
      }
    }
    if (this._miningOverlays) {
      for (const k of Array.from(this._miningOverlays.keys())) {
        this.stopMiningAnimation(k, null, false);
      }
    }
  }

  renderMapGatherables(map, mapScale = 1) {
    this.clearGatherableNodes();
    if (!map) return;

    const rawMining = Array.isArray(map.miningNodes)
      ? map.miningNodes
      : (Array.isArray(map.data?.miningNodes) ? map.data.miningNodes : []);
    const eventMining = (Array.isArray(map.events) ? map.events : []).filter(
      (ev) => ev && (ev.type === "mining" || ev.eventType === "mining" || ev.miningNode)
    );
    const allMining = [...rawMining, ...eventMining];

    const rawFishing = Array.isArray(map.fishingSpots)
      ? map.fishingSpots
      : (Array.isArray(map.data?.fishingSpots) ? map.data.fishingSpots : []);
    const eventFishing = (Array.isArray(map.events) ? map.events : []).filter(
      (ev) => ev && (ev.type === "fishing" || ev.eventType === "fishing" || ev.fishingSpot)
    );
    const allFishing = [...rawFishing, ...eventFishing];

    const toPx = (node) => {
      const rawX = Number(node.px ?? node.pixelX);
      const rawY = Number(node.py ?? node.pixelY);
      if (Number.isFinite(rawX) && Number.isFinite(rawY)) {
        return { x: rawX * mapScale, y: rawY * mapScale };
      }
      return {
        x: (Number(node.x || 0) * 32 + 16) * mapScale,
        y: (Number(node.y || 0) * 32 + 16) * mapScale
      };
    };

    // 1. Rochas de Mineração (Row 3 do tilesheet 13x6: frames 26..37)
    allMining.forEach((node, idx) => {
      const pos = toPx(node);
      const frameIdx = Number.isFinite(Number(node.frame))
        ? Math.max(26, Math.min(37, Number(node.frame)))
        : (26 + (idx % 12));
      const container = this.add.container(pos.x, pos.y).setDepth(Math.max(8, Math.round(pos.y)));
      const glow = this.add.circle(0, 4, 20, 0x90cdf4, 0.16);
      const glowTween = this.tweens.add({
        targets: glow,
        alpha: { from: 0.12, to: 0.34 },
        scale: { from: 0.94, to: 1.1 },
        duration: 1400,
        yoyo: true,
        repeat: -1
      });

      let rockSpr;
      if (this.textures.exists("mining_rocks_sheet")) {
        rockSpr = this.add.sprite(0, 0, "mining_rocks_sheet", frameIdx).setDisplaySize(44, 44).setOrigin(0.5);
      } else {
        rockSpr = this.add.circle(0, 0, 16, 0x718096).setStrokeStyle(2, 0xcbd5e0);
      }

      container.add([glow, rockSpr]);
      container.setSize(44, 44);
      container.setInteractive({ useHandCursor: true });
      container.on("pointerdown", (pointer, lx, ly, evt) => {
        if (evt?.stopPropagation) evt.stopPropagation();
        if (this.socket) {
          this.socket.emit("start_mining", { nodeId: node.id || `mine_${idx}`, x: pos.x, y: pos.y });
        }
      });

      this._miningNodeEntries.push({ id: node.id || `mine_${idx}`, x: pos.x, y: pos.y, container, glowTween });
    });

    // 2. Pontos de Pesca na Beira da Água (sombra/anel sutil + bolhas animadas)
    allFishing.forEach((spot, idx) => {
      const pos = toPx(spot);
      const container = this.add.container(pos.x, pos.y).setDepth(6);
      const shadow = this.add.ellipse(0, 2, 34, 18, 0x0a2540, 0.28);
      const ring = this.add.ellipse(0, 2, 26, 14).setStrokeStyle(1.5, 0x90cdf4, 0.55);
      const ringTween = this.tweens.add({
        targets: ring,
        scaleX: { from: 0.85, to: 1.35 },
        scaleY: { from: 0.85, to: 1.35 },
        alpha: { from: 0.65, to: 0.1 },
        duration: 1800,
        repeat: -1
      });
      container.add([shadow, ring]);
      container.setSize(44, 34);
      container.setInteractive({ useHandCursor: true });

      const bubbleTimer = this.time.addEvent({
        delay: 750,
        loop: true,
        callback: () => {
          if (!container.scene || !container.active) return;
          const bx = Phaser.Math.Between(-9, 9);
          const by = Phaser.Math.Between(-4, 4);
          const bubble = this.add.circle(pos.x + bx, pos.y + by, Phaser.Math.Between(2, 3), 0xe6fffa, 0.78).setDepth(7);
          this.tweens.add({
            targets: bubble,
            y: bubble.y - 12,
            alpha: 0,
            duration: 650,
            onComplete: () => bubble.destroy()
          });
        }
      });

      container.on("pointerdown", (pointer, lx, ly, evt) => {
        if (evt?.stopPropagation) evt.stopPropagation();
        if (this.socket) {
          this.socket.emit("start_fishing", { spotId: spot.id || `fish_${idx}`, x: pos.x, y: pos.y });
        }
      });

      this._fishingSpotEntries.push({ id: spot.id || `fish_${idx}`, x: pos.x, y: pos.y, container, ringTween, bubbleTimer });
    });
  }

  _faceSpriteToward(sprite, targetX, targetY) {
    if (!sprite || !sprite.texture) return "down";
    const dx = Number(targetX) - sprite.x;
    const dy = Number(targetY) - sprite.y;
    let dir = "down";
    if (Math.abs(dx) > Math.abs(dy)) {
      dir = dx < 0 ? "left" : "right";
    } else if (dy < 0) {
      dir = "up";
    }
    const totalFrames = sprite.texture.frameTotal ? sprite.texture.frameTotal - 1 : 16;
    const cols = totalFrames === 12 ? 3 : 4;
    const rowMap = { down: 0, left: 1, right: 2, up: 3 };
    const idleFrame = (rowMap[dir] || 0) * cols;
    sprite.anims?.stop?.();
    if (typeof sprite.setFrame === "function") {
      sprite.setFrame(idleFrame);
    }
    return dir;
  }

  _spawnGatherFloatText(x, y, text, color = "#f6e05e") {
    if (!text) return;
    const lbl = this.add.text(x, y - 42, String(text), {
      fontSize: "13px",
      fontFamily: "Cinzel, serif",
      fontStyle: "bold",
      color,
      stroke: "#000000",
      strokeThickness: 3,
      resolution: this.textResolution || 1.5
    }).setOrigin(0.5).setDepth(Math.round(y) + 200);
    this.tweens.add({
      targets: lbl,
      y: lbl.y - 26,
      alpha: 0,
      duration: 1500,
      ease: "Cubic.easeOut",
      onComplete: () => lbl.destroy()
    });
  }

  startFishingAnimation(entityKey, sprite, spotData = {}, durationMs = 20000) {
    if (!sprite) return;
    if (!this._fishingOverlays) this._fishingOverlays = new Map();
    if (this._fishingOverlays.has(entityKey)) {
      this.stopFishingAnimation(entityKey, null, false);
    }

    const spotX = Number.isFinite(Number(spotData.x)) ? Number(spotData.x) : sprite.x + 48;
    const spotY = Number.isFinite(Number(spotData.y)) ? Number(spotData.y) : sprite.y + 18;
    const dir = this._faceSpriteToward(sprite, spotX, spotY);

    const handOffsetX = dir === "left" ? -10 : (dir === "right" ? 10 : 8);
    const handOffsetY = -14;

    const rod = this.textures.exists("vara_pesca")
      ? this.add.image(sprite.x + handOffsetX, sprite.y + handOffsetY, "vara_pesca")
      : this.add.rectangle(sprite.x + handOffsetX, sprite.y + handOffsetY, 6, 36, 0x8b5a2b);
    rod.setOrigin(0.15, 0.92).setDepth(Math.round(sprite.y) + 6);
    if (rod.setScale) rod.setScale(0.36);
    if (dir === "left" && rod.setFlipX) rod.setFlipX(true);

    const rodTween = this.tweens.add({
      targets: rod,
      angle: { from: -4, to: 4 },
      duration: 1100,
      yoyo: true,
      repeat: -1,
      ease: "Sine.easeInOut"
    });

    // Boia vermelha e branca na água
    const bobber = this.add.container(spotX, spotY).setDepth(Math.round(spotY) + 4);
    const bWhite = this.add.circle(0, -2, 4, 0xffffff).setStrokeStyle(1, 0x1a202c);
    const bRed = this.add.circle(0, 2, 4, 0xe53e3e).setStrokeStyle(1, 0x1a202c);
    bobber.add([bRed, bWhite]);

    const bobberTween = this.tweens.add({
      targets: bobber,
      y: { from: spotY - 2, to: spotY + 3 },
      duration: 850,
      yoyo: true,
      repeat: -1,
      ease: "Sine.easeInOut"
    });

    const ringTimer = this.time.addEvent({
      delay: 1400,
      loop: true,
      callback: () => {
        const ring = this.add.ellipse(bobber.x, bobber.y + 2, 10, 5).setStrokeStyle(1.5, 0xbee3f8, 0.75).setDepth(Math.round(spotY) + 2);
        this.tweens.add({
          targets: ring,
          scaleX: 2.6,
          scaleY: 2.6,
          alpha: 0,
          duration: 900,
          onComplete: () => ring.destroy()
        });
      }
    });

    const lineGfx = this.add.graphics().setDepth(Math.round(Math.max(sprite.y, spotY)) + 5);
    const barBg = this.add.rectangle(sprite.x, sprite.y - 54, 46, 6, 0x111318, 0.9).setStrokeStyle(1, 0xc89b3c).setDepth(Math.round(sprite.y) + 20);
    const barFill = this.add.rectangle(sprite.x - 22, sprite.y - 54, 44, 4, 0x4299e1).setOrigin(0, 0.5).setDepth(Math.round(sprite.y) + 21);

    const startedAt = Date.now();
    const updateEvt = this.time.addEvent({
      delay: 33,
      loop: true,
      callback: () => {
        if (!sprite.scene || !sprite.active) {
          this.stopFishingAnimation(entityKey, null, false);
          return;
        }
        rod.setPosition(sprite.x + handOffsetX, sprite.y + handOffsetY);
        barBg.setPosition(sprite.x, sprite.y - 54);
        barFill.setPosition(sprite.x - 22, sprite.y - 54);
        const pct = Math.min(1, (Date.now() - startedAt) / Math.max(1000, durationMs));
        barFill.width = 44 * pct;

        // Ponta da vara até a boia
        const rad = Phaser.Math.DegToRad(rod.angle - 45);
        const rodLen = (rod.displayHeight || 42) * 0.9;
        const tipX = rod.x + (dir === "left" ? -Math.cos(rad) : Math.cos(rad)) * rodLen * 0.7;
        const tipY = rod.y - Math.abs(Math.sin(rad)) * rodLen;
        lineGfx.clear();
        lineGfx.lineStyle(1, 0xe2e8f0, 0.8);
        lineGfx.beginPath();
        lineGfx.moveTo(tipX, tipY);
        lineGfx.lineTo(bobber.x, bobber.y);
        lineGfx.strokePath();
      }
    });

    const autoTimer = this.time.delayedCall(durationMs, () => {
      if (this._fishingOverlays?.has(entityKey)) {
        this.stopFishingAnimation(entityKey, "🐟 Pesca concluída!", true);
      }
    });

    this._fishingOverlays.set(entityKey, {
      rod, rodTween, bobber, bobberTween, ringTimer, lineGfx, barBg, barFill, updateEvt, autoTimer, spotX, spotY
    });
  }

  stopFishingAnimation(entityKey, resultText = null, success = true) {
    const entry = this._fishingOverlays?.get(entityKey);
    if (!entry) return;
    entry.autoTimer?.remove?.(false);
    entry.updateEvt?.remove?.(false);
    entry.ringTimer?.remove?.(false);
    entry.rodTween?.stop?.();
    entry.bobberTween?.stop?.();
    entry.rod?.destroy?.();
    entry.bobber?.destroy?.(true);
    entry.lineGfx?.destroy?.();
    entry.barBg?.destroy?.();
    entry.barFill?.destroy?.();

    if (success) {
      for (let i = 0; i < 6; i++) {
        const drop = this.add.circle(entry.spotX, entry.spotY, 2.5, 0xbee3f8, 0.9).setDepth(Math.round(entry.spotY) + 10);
        const ang = (Math.PI * 2 * i) / 6;
        this.tweens.add({
          targets: drop,
          x: entry.spotX + Math.cos(ang) * 16,
          y: entry.spotY + Math.sin(ang) * 10 - 10,
          alpha: 0,
          duration: 420,
          onComplete: () => drop.destroy()
        });
      }
      if (resultText) {
        this._spawnGatherFloatText(entry.spotX, entry.spotY, resultText, "#63b3ed");
      }
    }
    this._fishingOverlays.delete(entityKey);
  }

  _playMiningClinkSfx() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!this._miningAudioCtx) this._miningAudioCtx = new AudioCtx();
      const ctx = this._miningAudioCtx;
      if (ctx.state === "suspended") ctx.resume().catch(() => {});
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(1180 + Math.random() * 180, now);
      osc.frequency.exponentialRampToValueAtTime(420, now + 0.09);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.11);
    } catch (_) {}
  }

  startMiningAnimation(entityKey, sprite, rockData = {}, durationMs = 10000) {
    if (!sprite) return;
    if (!this._miningOverlays) this._miningOverlays = new Map();
    if (this._miningOverlays.has(entityKey)) {
      this.stopMiningAnimation(entityKey, null, false);
    }

    const rockX = Number.isFinite(Number(rockData.x)) ? Number(rockData.x) : sprite.x + 36;
    const rockY = Number.isFinite(Number(rockData.y)) ? Number(rockData.y) : sprite.y;
    const dir = this._faceSpriteToward(sprite, rockX, rockY);

    const handOffsetX = dir === "left" ? -10 : (dir === "right" ? 10 : 8);
    const handOffsetY = -14;

    const pick = this.textures.exists("picareta")
      ? this.add.image(sprite.x + handOffsetX, sprite.y + handOffsetY, "picareta")
      : this.add.rectangle(sprite.x + handOffsetX, sprite.y + handOffsetY, 8, 28, 0xa0aec0);
    pick.setOrigin(0.2, 0.9).setDepth(Math.round(sprite.y) + 7);
    if (pick.setScale) pick.setScale(0.34);
    if (dir === "left" && pick.setFlipX) pick.setFlipX(true);

    const rockContainer = rockData.rockContainer || null;
    const rockBaseX = rockContainer ? rockContainer.x : rockX;

    const pickTween = this.tweens.add({
      targets: pick,
      angle: { from: -50, to: 55 },
      duration: 320,
      yoyo: true,
      repeat: -1,
      ease: "Quad.easeInOut",
      onYoyo: () => {
        // Impacto do golpe: micro-tremor, faíscas e som metálico leve
        if (rockContainer && rockContainer.scene && rockContainer.active) {
          this.tweens.add({
            targets: rockContainer,
            x: { from: rockBaseX - 2, to: rockBaseX + 2 },
            duration: 45,
            yoyo: true,
            repeat: 2,
            onComplete: () => { if (rockContainer.active) rockContainer.x = rockBaseX; }
          });
        }
        for (let i = 0; i < 5; i++) {
          const spark = this.add.circle(rockX, rockY - 4, 2, i % 2 === 0 ? 0xf6e05e : 0xffffff, 0.95).setDepth(Math.round(rockY) + 12);
          const ang = Phaser.Math.FloatBetween(-Math.PI, 0);
          const dist = Phaser.Math.Between(10, 22);
          this.tweens.add({
            targets: spark,
            x: rockX + Math.cos(ang) * dist,
            y: rockY + Math.sin(ang) * dist - 6,
            alpha: 0,
            duration: 280,
            onComplete: () => spark.destroy()
          });
        }
        this._playMiningClinkSfx();
      }
    });

    const barBg = this.add.rectangle(sprite.x, sprite.y - 54, 46, 6, 0x111318, 0.9).setStrokeStyle(1, 0xc89b3c).setDepth(Math.round(sprite.y) + 20);
    const barFill = this.add.rectangle(sprite.x - 22, sprite.y - 54, 44, 4, 0xed8936).setOrigin(0, 0.5).setDepth(Math.round(sprite.y) + 21);

    const startedAt = Date.now();
    const updateEvt = this.time.addEvent({
      delay: 33,
      loop: true,
      callback: () => {
        if (!sprite.scene || !sprite.active) {
          this.stopMiningAnimation(entityKey, null, false);
          return;
        }
        pick.setPosition(sprite.x + handOffsetX, sprite.y + handOffsetY);
        barBg.setPosition(sprite.x, sprite.y - 54);
        barFill.setPosition(sprite.x - 22, sprite.y - 54);
        const pct = Math.min(1, (Date.now() - startedAt) / Math.max(1000, durationMs));
        barFill.width = 44 * pct;
      }
    });

    const autoTimer = this.time.delayedCall(durationMs, () => {
      if (this._miningOverlays?.has(entityKey)) {
        this.stopMiningAnimation(entityKey, "⛏️ Mineração concluída!", true);
      }
    });

    this._miningOverlays.set(entityKey, {
      pick, pickTween, barBg, barFill, updateEvt, autoTimer, rockX, rockY
    });
  }

  stopMiningAnimation(entityKey, resultText = null, success = true) {
    const entry = this._miningOverlays?.get(entityKey);
    if (!entry) return;
    entry.autoTimer?.remove?.(false);
    entry.updateEvt?.remove?.(false);
    entry.pickTween?.stop?.();
    entry.pick?.destroy?.();
    entry.barBg?.destroy?.();
    entry.barFill?.destroy?.();
    if (success && resultText) {
      this._spawnGatherFloatText(entry.rockX, entry.rockY, resultText, "#fbd38d");
    }
    this._miningOverlays.delete(entityKey);
  }
}
