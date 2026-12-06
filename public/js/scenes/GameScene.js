import { VFXManager, SKILL_PROCEDURAL_VFX } from "../vfx/VFXManager.js";

export class GameScene extends Phaser.Scene {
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
    // No celular, zoom equilibrado entre 1.0 e 1.35; no desktop 1.4 para nitidez e imersão
    const initialZoom = isMobile ? 1.25 : 1.4;
    this.cameras.main.setZoom(initialZoom);
    this.currentZoom = initialZoom;
    this.cameras.main.roundPixels = false;
    this.cameras.main.setRoundPixels(false);

    // 1.1 Inicializa Gerenciador de Efeitos Visuais (VFX)
    this.vfx = new VFXManager(this);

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
    });

    window.addEventListener("cast_skill_intent", (e) => {
      this.castSkill(e.detail.slot || e.detail.keySlot || 1, e.detail.targetSlot);
    });

    window.addEventListener("combat_stance_toggled", (e) => {
      const cfg = e.detail?.config;
      if (this.localPlayerSprite && cfg) {
        this.vfx?.playStanceAuraPulse(this.localPlayerSprite.x, this.localPlayerSprite.y, cfg.tint || 0xffd700);
        this.localPlayerSprite.setTint(cfg.tint || 0xffd700);
        this.time.delayedCall(200, () => {
          if (this.localPlayerSprite && !this.isDead) this.localPlayerSprite.clearTint();
        });
      }
    });

    window.addEventListener("space_action_intent", () => {
      this.handleInteractIntent();
    });

    window.addEventListener("player_level_up", (e) => {
      this.showLevelUpAnimation(e.detail.level);
    });

    window.addEventListener("camera_zoom_changed", (e) => {
      if (e.detail?.zoom) {
        this.cameras.main.setZoom(e.detail.zoom);
      }
    });

    this.followTargetId = null;
    this.followTargetName = null;
    window.addEventListener("start_party_follow", (e) => {
      this.followTargetId = e.detail?.targetId;
      this.followTargetName = e.detail?.targetName;
    });
    window.addEventListener("cancel_party_follow", () => {
      this.followTargetId = null;
      this.followTargetName = null;
    });

    // 5. Clique no Mundo (Seleção de Alvo, Interação com Jogadores e Tiles)
    this.input.on("pointerdown", (pointer) => {
      // Proteção mobile: se o toque ocorreu na área do joystick virtual (canto inferior esquerdo), ignora
      const isTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
      const isMobile = window.innerWidth <= 920 || window.innerHeight <= 500 || isTouch;
      const cvsH = this.scale.height || window.innerHeight;
      if (isMobile && pointer.x < 180 && pointer.y > cvsH - 180) {
        return;
      }
      const worldPoint = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
      this.handleWorldClick(worldPoint.x, worldPoint.y, pointer.x, pointer.y);
    });

    // 6. Prompt 2: Sistema Leve de Partículas Ambientais (Poeira e Folhas Secas com Vento)
    this.setupAmbientAtmosphere();
  }

  setSocket(socket, localPlayerData, mapData = null) {
    this.socket = socket;
    this.localPlayer = localPlayerData;

    // 1. Constrói o Mapa a partir do JSON da base de dados
    if (mapData) {
      this.buildMapFromData(mapData);
    } else {
      this.buildFallbackMap();
    }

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
    this.applyHeroAppearance(this.localPlayerSprite, initialSprite, localPlayerData.facing || "down");
    this.localPlayerSprite.setDepth(initLocalDepth);

    this.localPlayerNameText = this.add.text(localPlayerData.x, localPlayerData.y - this.localPlayerSprite.displayHeight - 6, localPlayerData.name, {
      fontFamily: '"Cinzel", "MedievalSharp", Georgia, serif',
      fontSize: "11px",
      fontStyle: "bold",
      color: "#f6e05e",
      stroke: "#000000",
      strokeThickness: 3,
      resolution: 3
    }).setOrigin(0.5).setDepth(initLocalDepth + 1);

    // 2.1 Câmera Dinâmica Cinematográfica com Interpolação Suave
    this.cameras.main.startFollow(this.localPlayerSprite, true, 0.075, 0.075);
    this.cameras.main.setFollowOffset(0, -35);
    this.cameras.main.setDeadzone(30, 24);
    this.camLookAhead = { x: 0, y: 0 };

    // 2.2 Sistema de Zoom Dinâmico com Controle por Botão, Roda do Mouse e Pinch Touch
    const isTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
    const isMobile = window.innerWidth <= 920 || window.innerHeight <= 500 || isTouch;
    const defaultInitialZoom = isMobile ? 1.25 : 1.35;
    this.currentZoom = defaultInitialZoom;
    this.cameras.main.setZoom(defaultInitialZoom);
    this.setGameZoom = (targetZoom, animate = true) => {
      const minZ = this.calculateMinZoom();
      const maxZ = 2.5;
      this.currentZoom = Phaser.Math.Clamp(Math.round(targetZoom * 100) / 100, minZ, maxZ);
      if (animate) {
        this.cameras.main.zoomTo(this.currentZoom, 280, 'Cubic.easeOut');
      } else {
        this.cameras.main.setZoom(this.currentZoom);
      }
      window.dispatchEvent(new CustomEvent("game_zoom_updated", { detail: { zoom: this.currentZoom, minZoom: minZ, maxZoom: maxZ } }));
    };
    this.setGameZoom(defaultInitialZoom, false);

    // Redimensionamento de tela (resize) recalcula limites da câmera e minZoom dinamicamente
    this.scale.on("resize", (gameSize) => {
      this.handleResize(gameSize);
    });
    window.addEventListener("resize", () => {
      this.handleResize();
    });

    window.addEventListener("set_game_zoom", (e) => {
      if (e.detail?.zoom !== undefined) {
        this.setGameZoom(e.detail.zoom, true);
      } else if (e.detail?.delta !== undefined) {
        this.setGameZoom(this.currentZoom + e.detail.delta, true);
      }
    });

    // Zoom via roda do mouse (desktop)
    this.input.on("wheel", (pointer, gameObjects, deltaX, deltaY, deltaZ) => {
      const delta = deltaY < 0 ? 0.15 : -0.15;
      this.setGameZoom(this.currentZoom + delta, true);
    });

    // Suporte a Pinch-to-Zoom em telas touch (mobile)
    this.input.addPointer(1);
    this.input.on("pointermove", (pointer) => {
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

    // 3. Fase 5 (5.5 + Correção Final Item 3): Remove TODOS os ouvintes anteriores para evitar duplicação
    [
      "world_update", "skill_executed", "combat_event", "event_actions", "correct_position",
      "player_died", "player_respawned", "player_respawned_world", "player_protection_ended",
      "monster_scale_updated", "npc_scale_updated", "npc_moved", "world_data_updated", "player_left",
      "fast_travel_success", "map_collision_updated", "map_live_updated", "player_hero_switched", "player_stance_changed"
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

    this.socket.on("world_update", (data) => this.handleWorldUpdate(data));
    this.socket.on("skill_executed", (data) => this.handleSkillExecuted(data));
    this.socket.on("combat_event", (evt) => this.handleCombatEvent(evt));
    this.socket.on("player_stance_changed", (stData) => {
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
    this.socket.on("event_actions", (data) => this.handleEventActions(data));
    this.socket.on("correct_position", (pos) => {
      if (this.localPlayerSprite && pos && Number.isFinite(Number(pos.x)) && Number.isFinite(Number(pos.y))) {
        this.localPlayerSprite.x = Number(pos.x);
        this.localPlayerSprite.y = Number(pos.y);
        if (this.localPlayerShadow) this.localPlayerShadow.setPosition(pos.x, pos.y);
        if (this.localPlayerNameText) {
          this.localPlayerNameText.x = pos.x;
          this.localPlayerNameText.y = pos.y - this.localPlayerSprite.displayHeight - 6;
        }
        this.updateSafeZoneHud(pos.x, pos.y);
      }
    });
    this.socket.on("player_died", (data) => {
      this.isDead = true;
      if (this.localPlayerSprite) {
        this.localPlayerSprite.anims.stop();
        this.localPlayerSprite.setTint(0x718096);
      }
      window.dispatchEvent(new CustomEvent("local_player_died", { detail: data }));
    });
    this.socket.on("player_respawned", (data) => {
      this.isDead = false;
      if (this.localPlayerSprite) {
        this.localPlayerSprite.clearTint();
        this.localPlayerSprite.x = data.x;
        this.localPlayerSprite.y = data.y;
        if (this.localPlayerShadow) this.localPlayerShadow.setPosition(data.x, data.y);
        this.showRespawnProtectionEffect(this.localPlayerSprite, data.protectionSeconds || 2);
      }
      window.dispatchEvent(new CustomEvent("local_player_respawned", { detail: data }));
    });
    this.socket.on("player_respawned_world", (data) => {
      const other = this.otherPlayers.get(data.playerId);
      if (other && other.sprite) {
        other.sprite.x = data.x;
        other.sprite.y = data.y;
        this.showRespawnProtectionEffect(other.sprite, 5);
      }
    });
    this.socket.on("player_protection_ended", (data) => {
      if (this.localPlayerSprite && data.playerId === this.localPlayerId) {
        this.removeRespawnProtectionEffect(this.localPlayerSprite);
      }
    });

    this.socket.on("monster_scale_updated", (data) => {
      console.log(`[MMO] Escala do monstro '${data.code || data.sprite}' atualizada em tempo real para ${data.scale}x.`);
      for (const [instId, mSprite] of this.monsters.entries()) {
        const sprKey = mSprite.texture?.key;
        if (sprKey === data.sprite || sprKey === data.code || mSprite.monsterCode === data.code || mSprite.monsterCode === data.monsterId) {
          mSprite.setScale(data.scale);
          const shadowW = Math.round(Math.max(28, mSprite.displayWidth * 0.45));
          const shadowH = Math.round(Math.max(10, shadowW * 0.32));
          if (mSprite.shadow) mSprite.shadow.setSize(shadowW, shadowH);
          if (mSprite.nameTag) mSprite.nameTag.setY(mSprite.y - mSprite.displayHeight - 14);
        }
      }
    });

    this.socket.on("npc_scale_updated", (data) => {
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
    this.socket.on("npc_moved", (data) => {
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

    this.socket.on("quest_sync_data", (data) => {
      this.npcQuestIndicators = data?.npcIndicators || {};
      this.updateNpcQuestIndicators(this.npcQuestIndicators);
    });
    this.socket.on("quest_accepted", () => {
      this.socket?.emit("quest_sync");
    });
    this.socket.on("quest_completed", () => {
      this.socket?.emit("quest_sync");
    });
    this.socket.on("quest_progress", (data) => {
      if (data && Number(data.progress || 0) >= Number(data.targetCount || 1)) {
        this.socket?.emit("quest_sync");
      }
    });
    this.socket.on("barao_duel_ended", (res) => {
      this.setNpcLocalHidden("baraosangrento", false);
      if (res?.text) {
        window.dispatchEvent(new CustomEvent("show_npc_dialog", {
          detail: {
            speaker: "Barão Sanguinário",
            title: "Resultado do Duelo",
            text: res.text,
            avatar: "/sprites_padronizados/baraosangrento.png",
            options: [{ text: "Fechar", action: "close" }],
            onSelectOption: () => document.getElementById("modal-npc-dialog")?.classList.add("hidden")
          }
        }));
      }
    });

    // Sincronização Hot-Reload do Mundo (Sem Refresh / F5)
    this.socket.on("world_data_updated", async (data) => {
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

    this.socket.on("map_collision_updated", (data) => {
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

    this.socket.on("map_live_updated", (data) => {
      this.handleMapLiveUpdated(data);
    });

    // 0. Troca Rápida de Herói In-Game (Local e Remoto)
    this.socket.on("player_hero_switched", (data) => {
      const isLocal = this.localPlayer && (
        data.id === this.localPlayer.id ||
        (data.oldId && data.oldId === this.localPlayer.id) ||
        data.socketId === this.socket?.id ||
        (data.userId && data.userId === this.localPlayer.userId)
      );

      if (isLocal) {
        // Limpa qualquer duplicata que tenha sido inserida em otherPlayers
        if (data.oldId && this.otherPlayers.has(data.oldId)) {
          const oldSp = this.otherPlayers.get(data.oldId);
          if (oldSp.nameTag) oldSp.nameTag.destroy();
          oldSp.destroy();
          this.otherPlayers.delete(data.oldId);
        }
        if (this.otherPlayers.has(data.id)) {
          const oldSp = this.otherPlayers.get(data.id);
          if (oldSp.nameTag) oldSp.nameTag.destroy();
          oldSp.destroy();
          this.otherPlayers.delete(data.id);
        }

        this.localPlayer.id = data.id;
        this.localPlayer.heroId = data.heroId;
        this.localPlayer.sprite = data.spriteKey;
        this.localPlayer.name = data.name;
        this.localPlayer.level = data.level;

        if (this.localPlayerSprite) {
          this.applyHeroAppearance(this.localPlayerSprite, data.spriteKey, this.localPlayer.facing || data.facing || "down");
          if (this.localPlayerNameText) {
            this.localPlayerNameText.setText(`${data.name} [Nv.${data.level}]`);
            this.localPlayerNameText.y = this.localPlayerSprite.y - this.localPlayerSprite.displayHeight - 6;
          }
        }
      } else {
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
            otherSprite.nameTag.setText(`${data.name} [Nv.${data.level}]`);
            otherSprite.nameTag.y = otherSprite.y - otherSprite.displayHeight - 6;
          }
        }
      }
    });

    if (this._boundOnLocalHeroSwitched) {
      window.removeEventListener("local_player_hero_switched", this._boundOnLocalHeroSwitched);
    }
    this._boundOnLocalHeroSwitched = async (e) => {
      const p = e.detail?.player;
      if (!p || !this.localPlayer) {
        if (window.WitcherLoading) window.WitcherLoading.hide();
        return;
      }

      if (window.WitcherLoading) {
        window.WitcherLoading.show({
          title: `Trocando para ${p.heroName || p.name || "Herói"}`,
          subtitle: "Carregando personagem e mapa..."
        });
        window.WitcherLoading.progress(65);
      }

      this.cleanupBeforeHeroSwitch(p);

      this.localPlayer.id = p.id || this.localPlayer.id;
      this.localPlayer.heroId = p.heroId;
      this.localPlayer.sprite = p.sprite;
      this.localPlayer.name = p.name;
      this.localPlayer.level = p.level;

      if (e.detail?.map && e.detail.map.id && e.detail.map.id !== this.currentMapId) {
        this.clearOtherEntities();
        await this.buildMapFromData(e.detail.map);
      }

      if (this.localPlayerSprite) {
        if (Number.isFinite(p.x) && Number.isFinite(p.y)) {
          this.localPlayerSprite.setPosition(p.x, p.y);
          if (this.localPlayerShadow) this.localPlayerShadow.setPosition(p.x, p.y);
        }
        this.applyHeroAppearance(this.localPlayerSprite, p.sprite, this.localPlayer.facing || p.facing || "down");
        if (this.localPlayerNameText) {
          this.localPlayerNameText.setText(`${p.heroName || p.name} [Nv.${p.level}]`);
          this.localPlayerNameText.setPosition(this.localPlayerSprite.x, this.localPlayerSprite.y - this.localPlayerSprite.displayHeight - 6);
        }
        this.cameras.main.startFollow(this.localPlayerSprite, true, 0.075, 0.075);
        this.cameras.main.setFollowOffset(0, -35);
      }

      this.socket?.emit("quest_sync");

      if (window.WitcherLoading) {
        window.WitcherLoading.progress(100);
        setTimeout(() => {
          window.WitcherLoading.hide();
        }, 220);
      }
    };
    window.addEventListener("local_player_hero_switched", this._boundOnLocalHeroSwitched);

    this.socket.on("fast_travel_success", async (data) => {
      // 1. Ativa a tela de carregamento profissional Witcher
      if (window.WitcherLoading) {
        window.WitcherLoading.show({
          title: `Viagem Rápida: ${data.map.name}`,
          subtitle: "Carregando o novo mapa e sincronizando entidades..."
        });
        window.WitcherLoading.progress(40);
      }

      // 2. Limpa monstros e outros jogadores da sala anterior
      this.clearOtherEntities();

      // 3. Reconstrói o mapa com Parallax ou Tilesets
      await this.buildMapFromData(data.map);

      // 4. Posiciona o jogador local no novo mapa
      if (this.localPlayerSprite) {
        this.localPlayerSprite.x = data.player.x;
        this.localPlayerSprite.y = data.player.y;
        const targetWPx = (data.map.width && data.map.width > 200) ? data.map.width : ((data.map.width || 43) * 32);
        const targetHPx = (data.map.height && data.map.height > 200) ? data.map.height : ((data.map.height || 24) * 32);
        this.updateMapBounds(this.mapWidthPx || targetWPx, this.mapHeightPx || targetHPx);
        this.cameras.main.startFollow(this.localPlayerSprite, true, 0.075, 0.075);
        this.cameras.main.setFollowOffset(0, -35);
        this.cameras.main.setDeadzone(30, 24);
        this.showRespawnProtectionEffect(this.localPlayerSprite, 5);
      }

      // 5. Atualiza o radar do mini-mapa
      const regionEl = document.getElementById("minimap-region");
      if (regionEl) regionEl.innerText = (data.map.name || "CONTINENTE").toUpperCase();

      // 6. Transição suave de saída da tela de carregamento após tudo renderizado
      if (window.WitcherLoading) {
        window.WitcherLoading.progress(100);
        setTimeout(() => {
          window.WitcherLoading.hide();
        }, 500);
      }
    });
  }

  showRespawnProtectionEffect(sprite, durationSec = 5) {
    if (!sprite) return;
    this.removeRespawnProtectionEffect(sprite);

    const txt = this.add.text(sprite.x, sprite.y - 55, "🛡️ Protegido (5s)", {
      fontFamily: "Inter, sans-serif",
      fontSize: "12px",
      fontStyle: "bold",
      fill: "#f6e05e",
      stroke: "#000000",
      strokeThickness: 3
    }).setOrigin(0.5).setDepth(200);

    const aura = this.add.circle(sprite.x, sprite.y - 16, 24, 0xffd700, 0.25).setDepth(sprite.depth - 1);
    this.tweens.add({
      targets: aura,
      scaleX: 1.3,
      scaleY: 1.3,
      alpha: 0.1,
      duration: 600,
      yoyo: true,
      repeat: Math.floor((durationSec * 1000) / 1200)
    });

    sprite._protectionFx = { txt, aura };
    this.time.delayedCall(durationSec * 1000, () => {
      this.removeRespawnProtectionEffect(sprite);
    });
  }

  removeRespawnProtectionEffect(sprite) {
    if (sprite && sprite._protectionFx) {
      if (sprite._protectionFx.txt) sprite._protectionFx.txt.destroy();
      if (sprite._protectionFx.aura) sprite._protectionFx.aura.destroy();
      sprite._protectionFx = null;
    }
  }

  clearOtherEntities() {
    this.selectedTargetId = null;
    this.autoAttackTargetId = null;
    this.combatTargetId = null;
    if (this.targetSelectionSprite) {
      this.targetSelectionSprite.setVisible(false);
    }

    this.otherPlayers.forEach((p) => {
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
      if (m.hpBarBg) m.hpBarBg.destroy();
      if (m.hpBarFill) m.hpBarFill.destroy();
      if (typeof m.destroy === "function") m.destroy();
    });
    this.monsters.clear();
  }

  getNormalizedHumanScale(spriteKey, resolvedTexKey = null) {
    const cleanKey = String(spriteKey || "geralt").replace(/^hero_/, "").toLowerCase();
    const TARGET_HUMAN_PX = 60;
    const targetPx = cleanKey === "arminho" ? Math.round(TARGET_HUMAN_PX * 1.18) : TARGET_HUMAN_PX;

    let texKey = resolvedTexKey;
    if (!texKey || !this.textures.exists(texKey)) {
      if (this.textures.exists(spriteKey)) texKey = spriteKey;
      else if (this.textures.exists(`hero_${cleanKey}`)) texKey = `hero_${cleanKey}`;
      else if (this.textures.exists(cleanKey)) texKey = cleanKey;
    }
    if (!texKey || !this.textures.exists(texKey)) return 0.28;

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
      this.cameras.main.setBounds(0, 0, this.mapWidthPx, this.mapHeightPx);
      if (this.physics && this.physics.world) {
        this.physics.world.setBounds(0, 0, this.mapWidthPx, this.mapHeightPx);
      }
      const minZ = this.calculateMinZoom();
      if (this.currentZoom < minZ) {
        if (this.setGameZoom) this.setGameZoom(minZ, false);
        else this.cameras.main.setZoom(minZ);
      }
    }
    if (this.localPlayerSprite && this.cameras.main) {
      this.cameras.main.centerOn(this.localPlayerSprite.x, this.localPlayerSprite.y);
    }
  }

  updateMapBounds(wPx, hPx) {
    if (!wPx || !hPx) return;
    this.mapWidthPx = wPx;
    this.mapHeightPx = hPx;

    this.cameras.main.setBounds(0, 0, this.mapWidthPx, this.mapHeightPx);
    if (this.physics && this.physics.world) {
      this.physics.world.setBounds(0, 0, this.mapWidthPx, this.mapHeightPx);
    }

    const minZ = this.calculateMinZoom();
    if (this.currentZoom < minZ) {
      if (this.setGameZoom) this.setGameZoom(minZ, false);
      else this.cameras.main.setZoom(minZ);
    }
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

  _cleanupOldMapTextures(newMapId) {
    if (!this._loadedMapTextureKeys) this._loadedMapTextureKeys = new Set();
    const toRemove = [];
    for (const key of this._loadedMapTextureKeys) {
      if (!this._isPermanentTexture(key)) {
        if (!newMapId || !key.includes(newMapId)) {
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

  _renderParallaxLayer(texKey, imgUrl, depth = 0, scale = 1.0) {
    return new Promise((resolve) => {
      const currentBuildingId = this.currentMapId;
      const doRender = () => {
        if (this.currentMapId !== currentBuildingId) {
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
          if (!isPixelArtMap && window.enableHeroMipmap) {
            window.enableHeroMipmap(texKey);
          }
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
                if (!isPixelArtMap && window.enableHeroMipmap) {
                  window.enableHeroMipmap(chunkKey);
                }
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

      if (this.textures.exists(texKey)) {
        doRender();
      } else {
        let loadUrl = imgUrl;
        if (typeof loadUrl === "string" && !loadUrl.startsWith("/") && !loadUrl.startsWith("http") && !loadUrl.startsWith("data:")) {
          loadUrl = "/assets/maps/" + loadUrl;
        }

        // Tenta WebP preferencialmente apenas para imagens estáticas antigas (sem ?v= e fora de /assets/uploads/)
        let primaryUrl = loadUrl;
        let fallbackUrl = null;
        const isVersionedOrUpload = loadUrl.includes("?v=") || loadUrl.includes("/assets/uploads/");
        if (!isVersionedOrUpload) {
          if (loadUrl.endsWith(".png")) {
            primaryUrl = loadUrl.replace(/\.png$/, ".webp");
            fallbackUrl = loadUrl;
          } else if (loadUrl.endsWith(".jpeg") || loadUrl.endsWith(".jpg")) {
            primaryUrl = loadUrl.replace(/\.jpe?g$/, ".webp");
            fallbackUrl = loadUrl;
          }
        }

        this.load.image(texKey, primaryUrl);
        this.load.once(`filecomplete-image-${texKey}`, () => doRender());
        this.load.once("loaderror", (fileObj) => {
          if (fileObj.key === texKey && fallbackUrl && fallbackUrl !== primaryUrl) {
            console.log(`[Parallax Fallback] ${primaryUrl} indisponível, usando fallback: ${fallbackUrl}`);
            this.load.image(texKey, fallbackUrl);
            this.load.once(`filecomplete-image-${texKey}`, () => doRender());
            this.load.start();
          } else {
            resolve(null);
          }
        });
        this.load.start();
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
      events: Array.isArray(data.events) ? data.events : [],
      spawns: Array.isArray(data.spawns) ? data.spawns : []
    };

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

  buildMapFromData(map) {
    // 0. Anti Memory Leak: Limpa texturas e camadas do mapa anterior
    this._cleanupOldMapTextures(map.id);
    this._buildingMapId = map.id;

    if (this.mapTileLayers) {
      for (const t of this.mapTileLayers) {
        if (t && t.destroy) t.destroy();
      }
    }
    this.mapTileLayers = [];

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
    this.currentMapScale = mapScale;
    this.currentMapWidth = tileW;
    this.currentMapHeight = tileH;
    this.collisionGridWidth = tileW;
    this.collisionGridHeight = tileH;

    // 0. Música Ambiente (BGM) do Mapa
    const bgmTrack = map.bgm_url || map.bgm || map.data?.bgm_url || map.data?.bgm;
    this.playBgm(bgmTrack);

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
        this.load.tilemapTiledJSON(tilemapKey, map.tilemapUrl);
        this.load.once(`filecomplete-tilemapJSON-${tilemapKey}`, buildTiled);
        this.load.start();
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

    if (bgUrl) {
      const baseBgUrl = String(bgUrl).split("?")[0];
      const imgVer = map.imageVersion || map.image_version || map.data?.image_version || (String(bgUrl).includes("?v=") ? String(bgUrl).split("?v=")[1] : "");
      const finalBgUrl = (imgVer && bgUrl !== "vizima_full_map" && !String(bgUrl).startsWith("data:")) ? `${baseBgUrl}?v=${imgVer}` : bgUrl;
      const bgKey = isVizima ? "vizima_full_map" : `map_bg_${map.id}${imgVer ? `_v${imgVer}` : ""}`;
      this.currentMapImageVersion = String(imgVer || "");
      this.currentMapBaseImageUrl = baseBgUrl;
      this.currentMapBgKey = bgKey;
      this._renderParallaxLayer(bgKey, finalBgUrl, 0, mapScale).then((dims) => {
        if (dims && dims.width > 0 && dims.height > 0) {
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
      this.cameras.main.startFollow(this.localPlayerSprite, true, 0.1, 0.1);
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

    // Prompt 2: Brilho Quente Suave (Glow Alaranjado) nas Janelas Iluminadas das Casas
    this.setupWindowGlows(isVizima);

    // Renderização e Interatividade de NPCs (Gaunter O'Dimm e outros)
    this.setupNpcs(map);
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

    const mapSpawns = map.spawns || map.data?.spawns || [];
    const npcSpawns = mapSpawns.filter(sp => sp.type === "npc" || sp.npcId);

    const mapScale = Number(map.map_scale || map.mapScale || map.data?.map_scale) || 1.0;
    for (const n of npcSpawns) {
      const rawX = n.tileX !== undefined ? (n.tileX * 32 + 16) : (n.x > 100 ? n.x : (n.x * 32 + 16));
      const rawY = n.tileY !== undefined ? (n.tileY * 32 + 16) : (n.y > 100 ? n.y : (n.y * 32 + 16));
      const nx = Math.round(rawX * mapScale);
      const ny = Math.round(rawY * mapScale);
      const spriteKey = n.sprite || n.npcId || "gaunter";
      const npcScale = this.getNormalizedHumanScale(spriteKey);
      const depth = 100 + Math.floor(ny);

      if (window.enableHeroMipmap) window.enableHeroMipmap(spriteKey);

      // Sprite do NPC com âncora exata nos pés (só exibe se a spritesheet já estiver fatiada em frames)
      const npcTexReady = this.isSlicedSpriteReady(spriteKey);
      const spr = this.add.sprite(nx, ny, spriteKey, 0).setOrigin(0.5, 0.96).setScale(npcScale).setDepth(depth).setAlpha(1).setVisible(npcTexReady);
      const neutralFrame = this.getNeutralFrame(spriteKey, n.facing || "down");
      spr.setFrame(neutralFrame);
      spr.setInteractive({ useHandCursor: true });

      // Sombra oval realista sob os pés dimensionada proporcionalmente
      const shadowW = Math.round(Math.max(22, spr.displayWidth * 0.48));
      const shadowH = Math.round(Math.max(8, shadowW * 0.34));
      const shadow = this.add.ellipse(nx, ny, shadowW, shadowH, 0x000000, 0.35).setDepth(depth - 1);

      // Placa de Nome
      const nameTag = this.add.text(nx, ny - spr.displayHeight - 16, n.name || "NPC", {
        fontFamily: '"Cinzel", "MedievalSharp", Georgia, serif',
        fontSize: "11px",
        fontStyle: "bold",
        color: "#ffffff",
        stroke: "#000000",
        strokeThickness: 3,
        resolution: 3
      }).setOrigin(0.5).setDepth(depth + 1);

      // Subtítulo dourado
      let titleTag = null;
      if (n.title) {
        titleTag = this.add.text(nx, ny - spr.displayHeight - 4, `« ${n.title} »`, {
          fontFamily: '"Cinzel", "MedievalSharp", Georgia, serif',
          fontSize: "9px",
          fontStyle: "italic",
          color: "#ecc94b",
          stroke: "#000000",
          strokeThickness: 2,
          resolution: 3
        }).setOrigin(0.5).setDepth(depth + 1);
      }

      // Ícone animado "💬" sobre a cabeça
      const icon = this.add.text(nx, ny - spr.displayHeight - (n.title ? 28 : 26), "💬", {
        fontSize: "14px"
      }).setOrigin(0.5).setDepth(depth + 2);

      const iconTween = this.tweens.add({
        targets: icon,
        y: icon.y - 4,
        duration: 800,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut"
      });

      const openDialog = () => {
        if (npcEntry.localHidden) return;
        if (this.localPlayerSprite) {
          const dist = Phaser.Math.Distance.Between(this.localPlayerSprite.x, this.localPlayerSprite.y, spr.x, spr.y);
          if (dist > 115) {
            this.clickMoveTarget = { x: spr.x, y: spr.y };
            window.uiManager?.showGameToast?.("Chegue mais perto para conversar.", "info");
            return;
          }
        }
        this.openNpcConversation(n);
      };

      spr.on("pointerdown", openDialog);

      const npcId = n.id || n.npcId;
      const npcEntry = {
        sprite: spr,
        shadow: shadow,
        nameTag: nameTag,
        titleTag: titleTag,
        icon: icon,
        iconTween: iconTween,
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
    for (const [id, npc] of this.npcSprites.entries()) {
      const icon = npc.icon;
      const spr = npc.sprite;
      if (!icon || !spr) continue;
      const npcKey = String(npc.data?.id || npc.data?.npcId || id || "").toLowerCase();
      const sprKey = String(npc.data?.sprite || npcKey).toLowerCase();
      const state = indicators[npcKey] || indicators[sprKey] || "none";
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
    if (!bgmUrl) {
      this.stopBgm();
      return;
    }

    let resolvedUrl = bgmUrl;
    if (!resolvedUrl.startsWith("http") && !resolvedUrl.startsWith("/")) {
      resolvedUrl = "/assets/audio/bgm/" + resolvedUrl;
    }

    if (this.currentBgmUrl === resolvedUrl && this.currentBgmAudio && !this.currentBgmAudio.paused) {
      return;
    }

    this.stopBgm();
    this.currentBgmUrl = resolvedUrl;

    try {
      const audio = new Audio(resolvedUrl);
      audio.loop = true;
      const savedVol = localStorage.getItem("witcher_bgm_volume");
      audio.volume = savedVol !== null ? parseFloat(savedVol) : 0.45;
      if (localStorage.getItem("witcher_bgm_muted") === "true") {
        audio.muted = true;
      }

      this.currentBgmAudio = audio;
      const playPromise = audio.play();
      if (playPromise !== undefined) {
        playPromise.catch((err) => {
          const onUserGesture = () => {
            if (this.currentBgmAudio && this.currentBgmAudio.paused) {
              this.currentBgmAudio.play().catch(() => {});
            }
            window.removeEventListener("pointerdown", onUserGesture);
            window.removeEventListener("keydown", onUserGesture);
          };
          window.addEventListener("pointerdown", onUserGesture, { once: true });
          window.addEventListener("keydown", onUserGesture, { once: true });
        });
      }

      window.witcherBgm = {
        audio: this.currentBgmAudio,
        toggleMute: () => {
          if (!this.currentBgmAudio) return false;
          this.currentBgmAudio.muted = !this.currentBgmAudio.muted;
          localStorage.setItem("witcher_bgm_muted", this.currentBgmAudio.muted ? "true" : "false");
          return this.currentBgmAudio.muted;
        },
        setVolume: (v) => {
          const vol = Math.max(0, Math.min(1, parseFloat(v)));
          if (this.currentBgmAudio) this.currentBgmAudio.volume = vol;
          localStorage.setItem("witcher_bgm_volume", String(vol));
        },
        isMuted: () => this.currentBgmAudio ? this.currentBgmAudio.muted : (localStorage.getItem("witcher_bgm_muted") === "true")
      };
    } catch (err) {
      console.warn("[BGM] Erro ao iniciar música ambiente:", err);
    }
  }

  stopBgm() {
    if (this.currentBgmAudio) {
      try {
        this.currentBgmAudio.pause();
        this.currentBgmAudio.currentTime = 0;
      } catch (e) {}
      this.currentBgmAudio = null;
    }
    this.currentBgmUrl = null;
  }

  async openNpcConversation(npcData) {
    let dialogueData = null;
    let fullNpc = null;
    const npcId = npcData.npcId || npcData.id;
    try {
      const res = await fetch(`/api/npcs/${encodeURIComponent(npcId)}`);
      if (res.ok) {
        fullNpc = await res.json();
        dialogueData = typeof fullNpc.dialogue_data === "string" ? JSON.parse(fullNpc.dialogue_data) : fullNpc.dialogue_data;
      }
    } catch { dialogueData = null; }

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

    // Sincroniza progresso de missões para opções dinâmicas de aceitar/entregar no NPC
    this.socket?.emit("quest_sync");
    const uiMgr = window.uiManager;

    const showPage = (pageId) => {
      const page = pages.find((p) => p.id === pageId) || pages[0];
      const playerLvl = Number(this.localPlayer?.level || 1);
      const progMap = uiMgr?.characterQuestProgress || {};

      const resolvedOptions = (page.options || []).map((opt) => {
        const copy = { ...opt };
        if ((copy.action === "accept_quest" || copy.action === "quest") && copy.questId) {
          const cq = progMap[copy.questId];
          if (cq?.status === "completed") {
            copy.text = `✓ [Concluída] ${copy.text || copy.label || "Missão"}`;
            copy._questState = "completed";
          } else if (cq?.status === "active") {
            const p = Number(cq.progress || 0);
            const t = Math.max(1, Number(cq.target_count || 1));
            if (p >= t) {
              copy.text = `🎁 [ENTREGAR] ${copy.text || copy.label || "Resgatar Recompensa"} (${p}/${t})`;
              copy._questState = "ready";
            } else {
              copy.text = `⚔️ [Em Progresso ${p}/${t}] ${copy.text || copy.label || "Missão"}`;
              copy._questState = "in_progress";
            }
          } else if ((copy.minLevel && playerLvl < Number(copy.minLevel)) || (copy.maxLevel && Number(copy.maxLevel) < 99 && playerLvl > Number(copy.maxLevel))) {
            const minL = Number(copy.minLevel || 1);
            const maxL = Number(copy.maxLevel || 99);
            copy.text = maxL < 99
              ? `🔒 [Nv. ${minL}–${maxL}] ${copy.text || copy.label || "Missão"}`
              : `🔒 [Nível ${minL}+] ${copy.text || copy.label || "Missão"}`;
            copy._levelBlocked = true;
            copy._minLevel = minL;
            copy._maxLevel = maxL;
          }
        }
        return copy;
      });

      window.dispatchEvent(new CustomEvent("show_npc_dialog", {
        detail: {
          speaker: page.speaker || npcData.name,
          title: page.title || npcData.title,
          text: page.text,
          avatar: page.avatar || defaultAvatar,
          options: resolvedOptions,
          onSelectOption: (opt) => {
            const act = opt.action || "close";
            const destPage = opt.target || opt.targetPage;
            if ((act === "goto_page" || act === "page") && destPage) {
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
            } else if (act === "open_market") {
              document.getElementById("modal-npc-dialog")?.classList.add("hidden");
              window.dispatchEvent(new CustomEvent("open_market_dialog"));
            } else if ((act === "accept_quest" || act === "quest") && opt.questId) {
              if (opt._questState === "ready") {
                this.socket?.once("quest_completed", () => {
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
                this.socket?.once("quest_accepted", () => {
                  if (destPage) showPage(destPage);
                  else showPage("page_intro");
                });
                this.socket?.emit("quest_accept", { questId: opt.questId });
              }
            } else if (act === "turn_in_quest" && opt.questId) {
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
              this.socket?.emit("fast_travel_to_map", { targetMapId: opt.mapId });
            } else if (act === "roche_daily") {
              this.socket?.once("roche_daily_result", (res) => {
                const opts = res.canTurnIn
                  ? [
                      { text: "🎁 Receber Recompensa", action: "turn_in_quest", questId: res.questId },
                      { text: "Voltar", action: "goto_page", target: "page_intro" }
                    ]
                  : [{ text: "Entendido, Comandante.", action: "goto_page", target: "page_intro" }];
                window.dispatchEvent(new CustomEvent("show_npc_dialog", {
                  detail: {
                    speaker: npcData.name,
                    title: npcData.title,
                    text: res.text,
                    avatar: defaultAvatar,
                    options: opts,
                    onSelectOption: (o) => o.action === "turn_in_quest"
                      ? this.socket?.emit("quest_turn_in", { questId: o.questId, npcId })
                      : showPage("page_intro")
                  }
                }));
              });
              this.socket?.emit("roche_daily_interact");
            } else if (act === "ves_daily") {
              this.socket?.once("ves_daily_result", (res) => {
                const opts = res.canTurnIn
                  ? [
                      { text: "🎁 Receber Recompensa", action: "turn_in_quest", questId: res.questId },
                      { text: "Voltar", action: "goto_page", target: "page_intro" }
                    ]
                  : [{ text: "Certo, Ves.", action: "goto_page", target: "page_intro" }];
                window.dispatchEvent(new CustomEvent("show_npc_dialog", {
                  detail: {
                    speaker: npcData.name,
                    title: npcData.title,
                    text: res.text,
                    avatar: defaultAvatar,
                    options: opts,
                    onSelectOption: (o) => o.action === "turn_in_quest"
                      ? this.socket?.emit("quest_turn_in", { questId: o.questId, npcId })
                      : showPage("page_intro")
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
            } else if (act === "gaunter_wish") {
              this.socket?.once("gaunter_wish_status_result", ({ usedToday } = {}) => {
                if (usedToday) {
                  return window.dispatchEvent(new CustomEvent("show_npc_dialog", {
                    detail: {
                      speaker: npcData.name,
                      title: npcData.title,
                      text: "Ah, meu amigo apressado... Você já assinou seu pacto hoje! Volte após 00:01 BRT se quiser tentar a sorte novamente.",
                      avatar: defaultAvatar,
                      options: [{ text: "Voltar", action: "goto_page", target: "page_intro" }],
                      onSelectOption: () => showPage("page_intro")
                    }
                  }));
                }
                const wishOpts = [
                  { text: "⚔️ Quero muito poder!", wish: "power" },
                  { text: "💰 Preciso de muito dinheiro!", wish: "money" },
                  { text: "👻 Quero ser imortal!", wish: "immortal" },
                  { text: "⭐ Quero subir de nível!", wish: "level" },
                  { text: "Pensar melhor...", wish: null }
                ];
                window.dispatchEvent(new CustomEvent("show_npc_dialog", {
                  detail: {
                    speaker: npcData.name,
                    title: "Senhor Espelho",
                    text: "Hehehe! Adoro quando um mortal pede um desejo! Escolha com sabedoria — cada palavra tem o seu preço exato:",
                    avatar: defaultAvatar,
                    options: wishOpts,
                    onSelectOption: (wOpt) => {
                      if (!wOpt.wish) return showPage("page_intro");
                      this.socket?.once("gaunter_wish_result", (res) => {
                        this.cameras.main.shake(320, 0.01);
                        this.cameras.main.flash(450, 210, 40, 40);
                        if (this.localPlayerSprite) {
                          this.showFloatingText(this.localPlayerSprite.x, this.localPlayerSprite.y - 60, "DESEJO REALIZADO...", "#ffd700", true);
                        }
                        window.dispatchEvent(new CustomEvent("show_npc_dialog", {
                          detail: {
                            speaker: npcData.name,
                            title: "Pacto Selado",
                            text: res?.text || "Desejo realizado...",
                            avatar: defaultAvatar,
                            options: [{ text: "O que você fez?!", action: "close" }],
                            onSelectOption: () => document.getElementById("modal-npc-dialog")?.classList.add("hidden")
                          }
                        }));
                      });
                      this.socket?.emit("gaunter_wish_choose", { wish: wOpt.wish });
                    }
                  }
                }));
              });
              this.socket?.emit("gaunter_wish_status");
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
            } else if (act === "barao_duel") {
              this.socket?.once("barao_duel_result", (res) => {
                if (res?.ok) {
                  this.setNpcLocalHidden("baraosangrento", true);
                }
                window.dispatchEvent(new CustomEvent("show_npc_dialog", {
                  detail: {
                    speaker: npcData.name,
                    title: npcData.title,
                    text: res.text,
                    avatar: defaultAvatar,
                    options: [{ text: res.ok ? "À luta!" : "Entendido.", action: "close" }],
                    onSelectOption: () => document.getElementById("modal-npc-dialog")?.classList.add("hidden")
                  }
                }));
              });
              this.socket?.emit("barao_duel_start");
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
              this.socket?.once("npc_support_heal_result", (res) => {
                window.dispatchEvent(new CustomEvent("show_npc_dialog", {
                  detail: {
                    speaker: npcData.name,
                    title: npcData.title,
                    text: res?.text || "Sua vitalidade foi restaurada!",
                    avatar: defaultAvatar,
                    options: [{ text: "Obrigado!", action: "goto_page", target: "page_intro" }],
                    onSelectOption: () => showPage("page_intro")
                  }
                }));
              });
              this.socket?.emit("npc_support_heal", { npcId });
            } else if (act === "teleport_pomar_branco") {
              document.getElementById("modal-npc-dialog")?.classList.add("hidden");
              this.socket?.emit("npc_teleport_pomar");
            } else if (act === "arminho_collect") {
              this.socket?.once("arminho_collect_data", ({ quests = [] } = {}) => {
                const aOpts = quests.map((q) => ({
                  text: `📜 ${q.title} (${q.map_id})`,
                  questId: q.id
                }));
                aOpts.push({ text: "Voltar", questId: null });
                window.dispatchEvent(new CustomEvent("show_npc_dialog", {
                  detail: {
                    speaker: npcData.name,
                    title: "Coleta de Recursos",
                    text: "Escolha em qual das 10 regiões você deseja buscar recursos para meus rituais:",
                    avatar: defaultAvatar,
                    options: aOpts,
                    onSelectOption: (aOpt) => {
                      if (aOpt.questId) {
                        const cq = progMap[aOpt.questId];
                        if (cq?.status === "active") this.socket?.emit("quest_turn_in", { questId: aOpt.questId, npcId });
                        else this.socket?.emit("quest_accept", { questId: aOpt.questId });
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
            } else if (act === "crach_drakkar") {
              this.socket?.once("crach_drakkar_result", (res) => {
                if (res && !res.ok) {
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
                } else {
                  document.getElementById("modal-npc-dialog")?.classList.add("hidden");
                }
              });
              this.socket?.emit("crach_drakkar_enter");
            } else {
              document.getElementById("modal-npc-dialog")?.classList.add("hidden");
            }
          }
        }
      }));
    };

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

  isEntityBlocked(tx, ty, curX = null, curY = null) {
    const checkList = (entities, radius) => {
      for (const ent of entities) {
        if (!ent || !ent.visible || ent.isDying) continue;
        const ex = ent.x;
        const ey = ent.y;
        const nextDist = Math.hypot(tx - ex, ty - ey);
        if (nextDist < radius) {
          if (curX !== null && curY !== null) {
            const curDist = Math.hypot(curX - ex, curY - ey);
            if (nextDist >= curDist) continue; // Permite afastar-se caso já esteja sobreposto
          }
          return true;
        }
      }
      return false;
    };

    if (this.otherPlayers && checkList(this.otherPlayers.values(), 20)) return true;
    if (this.monsters && checkList(this.monsters.values(), 22)) return true;
    if (this.npcSprites) {
      for (const npc of this.npcSprites.values()) {
        if (!npc || npc.localHidden || !npc.sprite || !npc.sprite.visible) continue;
        const ex = npc.sprite.x;
        const ey = npc.sprite.y;
        const nextDist = Math.hypot(tx - ex, ty - ey);
        if (nextDist < 20) {
          if (curX !== null && curY !== null) {
            const curDist = Math.hypot(curX - ex, curY - ey);
            if (nextDist >= curDist) continue;
          }
          return true;
        }
      }
    }
    return false;
  }

  performUnstuckJump() {
    if (!this.localPlayerSprite || this.isDead || this._isJumpingUnstuck) return;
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
    if (!this.localPlayerSprite || !this.socket) return;
    if (this.isDead) return;
    // Não processa movimento se estiver digitando em chat ou formulários
    if (document.activeElement && (document.activeElement.tagName === "INPUT" || document.activeElement.tagName === "TEXTAREA" || document.activeElement.tagName === "SELECT")) return;

    // Atualiza indicador de Zona Segura mesmo quando parado (ex: logo ao entrar/nascer no mapa)
    this.updateSafeZoneHud(this.localPlayerSprite.x, this.localPlayerSprite.y);

    // Fail-safe anti-travamento: se o personagem estiver preso em um tile sólido, liberta para o espaço livre mais próximo
    if (this.isSolid(this.localPlayerSprite.x, this.localPlayerSprite.y)) {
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
        this.socket.emit("player_move_input", { x: freePos.x, y: freePos.y });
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

    if (!isNpcDialogOpen) {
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

      // Se o jogador pressionar qualquer movimento manual, cancela o modo Seguir Aliado e aproximação de auto-ataque
      if (dx !== 0 || dy !== 0) {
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

    if (dx !== 0 || dy !== 0) {
      // Normalização diagonal para velocidade constante
      const len = Math.hypot(dx, dy);
      const ndx = (dx / len) * baseSpeed * dt;
      const ndy = (dy / len) * baseSpeed * dt;

      let nextX = this.localPlayerSprite.x;
      let nextY = this.localPlayerSprite.y;

      // Colisão em X e Y independente permitindo deslizamento suave nas paredes e contorno de entidades
      // Testa pontos de pé do personagem (largura 18px) + hitbox sólida nos pés de jogadores/NPCs/monstros
      const curX = this.localPlayerSprite.x;
      const curY = this.localPlayerSprite.y;
      const canMoveX = !this.isSolid(nextX + ndx - 9, nextY) && !this.isSolid(nextX + ndx + 9, nextY)
        && !this.isEntityBlocked(nextX + ndx, nextY, curX, curY);
      if (canMoveX) {
        nextX += ndx;
      }

      const canMoveY = !this.isSolid(nextX, nextY + ndy - 6) && !this.isSolid(nextX, nextY + ndy + 6)
        && !this.isEntityBlocked(nextX, nextY + ndy, curX, curY);
      if (canMoveY) {
        nextY += ndy;
      }

      // Limites do mapa usando as dimensões reais do Parallax / Tiles em pixels
      const maxW = (this.mapWidthPx || ((this.currentMapWidth || 32) * 32)) - 16;
      const maxH = (this.mapHeightPx || ((this.currentMapHeight || 24) * 32)) - 16;
      nextX = Math.max(16, Math.min(maxW, nextX));
      nextY = Math.max(16, Math.min(maxH, nextY));

      const targetX = nextX;
      const targetY = nextY;

      const now = Date.now();
      if (now - this.lastInputTime > 45) {
        this.lastInputTime = now;
        this.socket.emit("player_move_input", { x: targetX, y: targetY });
      }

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
            this.socket.emit("player_step_event", { eventId: stepEvent.id, tileX: curTileX, tileY: curTileY });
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

    const hpPercent = Math.max(0, hp / maxHp);
    const fillW = Math.round(barW * hpPercent);
    if (fillW > 0) {
      mSprite.hpBar.fillStyle(isBoss ? 0xc53030 : 0xe53e3e, 1);
      mSprite.hpBar.fillRect(mSprite.x - barW / 2, barY, fillW, barH);
      mSprite.hpBar.fillStyle(isBoss ? 0xfbd38d : 0xff8888, 0.7);
      mSprite.hpBar.fillRect(mSprite.x - barW / 2, barY, fillW, isBoss ? 2 : 1);
    }
  }

  handleWorldUpdate(rawData) {
    let data = rawData;
    // Fase 5 (5.2): Decodificador de delta compacto (AOI) para manter compatibilidade total com o renderer
    if (rawData && rawData.d === 1) {
      if (!this._worldPlayersCache) this._worldPlayersCache = new Map();
      if (!this._worldMonstersCache) this._worldMonstersCache = new Map();

      if (Array.isArray(rawData.rp)) {
        for (const id of rawData.rp) this._worldPlayersCache.delete(id);
      }
      if (Array.isArray(rawData.rm)) {
        for (const id of rawData.rm) this._worldMonstersCache.delete(id);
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
          this._worldPlayersCache.set(cp.i, prev);
        }
      }
      if (Array.isArray(rawData.m)) {
        for (const cm of rawData.m) {
          const prev = this._worldMonstersCache.get(cm.i) || { id: cm.i, instanceId: cm.i };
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
          this._worldMonstersCache.set(cm.i, prev);
        }
      }
      data = {
        t: rawData.t,
        players: Array.from(this._worldPlayersCache.values()),
        monsters: Array.from(this._worldMonstersCache.values())
      };
    }
    if (!data || !Array.isArray(data.players) || !Array.isArray(data.monsters)) return;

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
          // Reconciliação suave com o servidor apenas se houver desvio > 24px (predição local responsiva)
          const drift = Math.hypot(p.x - this.localPlayerSprite.x, p.y - this.localPlayerSprite.y);
          if (drift > 180) {
            this.localPlayerSprite.x = p.x;
            this.localPlayerSprite.y = p.y;
          } else if (drift > 24) {
            this.localPlayerSprite.x = Phaser.Math.Linear(this.localPlayerSprite.x, p.x, 0.25);
            this.localPlayerSprite.y = Phaser.Math.Linear(this.localPlayerSprite.y, p.y, 0.25);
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

      // Define alvo de interpolação contínua (processada a 60 FPS no update())
      pSprite._targetX = p.x;
      pSprite._targetY = p.y;
      if (Math.hypot(p.x - pSprite.x, p.y - pSprite.y) > 180) {
        pSprite.x = p.x;
        pSprite.y = p.y;
      }

      const pKey = p.sprite || "geralt";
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
        if (sprite.nameTag) sprite.nameTag.destroy();
        if (sprite.shadow) sprite.shadow.destroy();
        sprite.destroy();
        this.otherPlayers.delete(id);
      }
    }

    // 2. Sincroniza Monstros
    for (const m of data.monsters) {
      let mSprite = this.monsters.get(m.instanceId);

      if (!mSprite) {
        const mKey = m.sprite || "endriuga";
        const initialMDepth = 100 + Math.floor(m.y);
        if (window.enableHeroMipmap) window.enableHeroMipmap(mKey);
        const mTexReady = this.isSlicedSpriteReady(mKey);
        mSprite = this.add.sprite(m.x, m.y, mKey, 0).setOrigin(0.5, 0.96).setDepth(initialMDepth).setVisible(mTexReady);
        const mMeta = window.SPRITES_MANIFEST?.[mKey];
        const monScale = (m.scale !== undefined && m.scale !== null && Number(m.scale) > 0)
          ? Number(m.scale)
          : ((mMeta && mMeta.scale) ? mMeta.scale : (m.isBoss ? 0.48 : 0.34));
        mSprite.setScale(monScale);
        const shadowW = Math.round(Math.max(28, mSprite.displayWidth * 0.48));
        const shadowH = Math.round(Math.max(10, shadowW * 0.34));
        mSprite.shadow = this.add.ellipse(m.x, m.y, shadowW, shadowH, 0x000000, 0.35).setDepth(initialMDepth - 1);
        mSprite.hpBar = this.add.graphics().setDepth(initialMDepth + 1);
        mSprite._targetX = m.x;
        mSprite._targetY = m.y;

        const monsterLevel = m.level || 1;
        const displayName = m.isBoss ? `👑 Nv. ${monsterLevel} · ${m.name}` : `Nv. ${monsterLevel} · ${m.name}`;
        mSprite.nameTag = this.add.text(m.x, m.y - mSprite.displayHeight - 14, displayName, {
          fontFamily: '"Cinzel", "MedievalSharp", Georgia, serif',
          fontSize: m.isBoss ? "12px" : "10px",
          fontStyle: "bold",
          color: m.isBoss ? "#f6e05e" : "#fc8181",
          stroke: "#000000",
          strokeThickness: 3,
          resolution: 3
        }).setOrigin(0.5).setDepth(initialMDepth + 1);

        mSprite.setInteractive({ useHandCursor: true });
        mSprite.instanceId = m.instanceId;
        mSprite.monsterCode = m.templateId || m.code || m.name?.toLowerCase();
        mSprite.on("pointerdown", () => this.handleWorldClick(mSprite.x, mSprite.y - (mSprite.displayHeight * 0.4), 0, 0));
        this.monsters.set(m.instanceId, mSprite);
      }

      if (m.state === "DEAD") {
        this.handleMonsterDeath(m.instanceId, mSprite);
      } else {
        if (mSprite.isDying) return;
        const mTexKey = mSprite.texture?.key || m.sprite;
        mSprite.setVisible(this.isSlicedSpriteReady(mTexKey));
        if (!mSprite.input || !mSprite.input.enabled) {
          mSprite.setInteractive({ useHandCursor: true });
        }

        const currentMonScale = (m.scale !== undefined && m.scale !== null && Number(m.scale) > 0)
          ? Number(m.scale)
          : ((window.SPRITES_MANIFEST?.[m.sprite]?.scale) || (m.isBoss ? 0.48 : 0.34));
        if (Math.abs(mSprite.scaleX - currentMonScale) > 0.005) {
          mSprite.setScale(currentMonScale);
          const shadowW = Math.round(Math.max(28, mSprite.displayWidth * 0.45));
          const shadowH = Math.round(Math.max(10, shadowW * 0.32));
          if (mSprite.shadow) {
            mSprite.shadow.setSize(shadowW, shadowH);
          }
          if (mSprite.nameTag) {
            mSprite.nameTag.setY(m.y - mSprite.displayHeight - 14);
          }
        }

        if (mSprite.shadow) {
          mSprite.shadow.setVisible(true);
          mSprite.shadow.setPosition(mSprite.x, mSprite.y + 1);
        }
        mSprite.hpBar.setVisible(true);
        mSprite.nameTag.setVisible(true);

        const monsterLevel = m.level || 1;
        const displayName = m.isBoss ? `👑 Nv. ${monsterLevel} · ${m.name}` : `Nv. ${monsterLevel} · ${m.name}`;
        if (mSprite.nameTag && mSprite.nameTag.text !== displayName) {
          mSprite.nameTag.setText(displayName);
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
          mSprite._isHovered ||
          m.id === this.selectedTargetId ||
          m.id === this.combatTargetId ||
          distToLocal <= 220
        );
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
        } else if (m.isMoving) {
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

  handleWorldClick(worldX, worldY, screenX, screenY) {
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

    // 2. Verifica clique em outros jogadores para Menu de Interação Social
    for (const [id, sprite] of this.otherPlayers.entries()) {
      if (Math.hypot(worldX - sprite.x, worldY - sprite.y) <= 30) {
        window.dispatchEvent(new CustomEvent("player_clicked", {
          detail: { id, name: sprite.playerName, screenX, screenY }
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
      this.socket.emit("tile_interact", { tileX: clickedEvent.x, tileY: clickedEvent.y });
    }
  }

  handleInteractIntent() {
    if (!this.localPlayerSprite || !this.socket) return;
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
      this.socket.emit("tile_interact", { tileX: ev.x, tileY: ev.y });
    } else {
      this.socket.emit("tile_interact", { tileX: px, tileY: py });
    }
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
        this.selectedTargetId = null;
        if (this.combatTargetId === this.selectedTargetId) this.combatTargetId = null;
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
    if (!this.socket || this.isDead) return;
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
        this.localPlayerSprite.anims.play(atkKey, true);
        this.localPlayerSprite.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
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
        this.playWeaponSwing(this.localPlayerSprite, spriteKey, this.localPlayer.facing, {
          targetX: aimX !== null ? aimX : worldPoint.x,
          targetY: aimY !== null ? aimY : worldPoint.y,
          targetId: activeTargetId
        });
      }
    }

    const actualSlot = targetSkillSlot || window.uiManager?.hotbarSlotSkillMapping?.[slot] || slot;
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
    // 0. Notifica a HUD para iniciar o Cooldown visual no slot
    if (data.playerId === this.localPlayer?.id) {
      window.dispatchEvent(new CustomEvent("skill_cooldown_start", {
        detail: { slot: data.slot, cooldownMs: data.cooldownMs || 1000 }
      }));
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
    if (data.playerId === this.localPlayer?.id && this.localPlayerSprite) {
      if (data.castAnim === "lunge" && !data.movedPlayer) {
        if (Number(data.slot) !== 1) {
          const facing = this.localPlayer.facing || "down";
          const origX = this.localPlayerSprite.x;
          const origY = this.localPlayerSprite.y;
          let lungeDx = 0;
          let lungeDy = 0;
          if (facing === "up") lungeDy = -6;
          else if (facing === "down") lungeDy = 6;
          else if (facing === "left") lungeDx = -6;
          else if (facing === "right") lungeDx = 6;

          this.tweens.add({
            targets: this.localPlayerSprite,
            x: origX + lungeDx,
            y: origY + lungeDy,
            duration: 80,
            yoyo: true,
            onComplete: () => {
              if (this.localPlayerSprite) {
                this.localPlayerSprite.x = origX;
                this.localPlayerSprite.y = origY;
              }
            }
          });
        }
      } else if (data.castAnim === "spin") {
        this.tweens.add({
          targets: this.localPlayerSprite,
          angle: 360,
          duration: 250,
          onComplete: () => { this.localPlayerSprite.angle = 0; }
        });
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
    } else if (data.playerId && Number(data.slot) === 1) {
      // Efeito de arma para outros jogadores atacando
      const otherSprite = this.otherPlayers.get(data.playerId);
      if (otherSprite) {
        this.playWeaponSwing(otherSprite, otherSprite.heroKey || otherSprite.texture?.key, data.facing || "down", {
          targetX: data.targetX || data.x,
          targetY: data.targetY || data.y,
          targetId: data.targetId
        });
      }
    }

    // 2. Executa Efeitos Visuais Procedurais em Tempo Real (VFXManager + SKILL_PROCEDURAL_VFX)
    const lowerSkillId = (data.skillId || "").toLowerCase();
    if (this.vfx && (Number(data.slot) !== 1 || SKILL_PROCEDURAL_VFX[lowerSkillId])) {
      this.vfx.playSkillEffect(data);
    }

    // 2.1 Executa a Animação RPG Maker com parâmetros dinâmicos (Origem, Offset, Rotação, Escala, Estilo)
    const animKey = data.animationId || "anim_slash";
    const animCleanKey = animKey.replace(/^anim_/, "");
    const animMeta = window.ANIMATIONS_MANIFEST?.[animCleanKey] || window.ANIMATIONS_MANIFEST?.[animKey] || {};
    const rawImpactX = data.targetX || data.x;
    const rawImpactY = data.targetY || data.y;
    const isBasicAttack = (Number(data.slot) === 1);

    if ((!isBasicAttack || animKey !== "anim_slash") && this.anims.exists(animKey)) {
      // 1. Alinhamento de Altura: centro do tronco do alvo (displayHeight * 0.5) em vez dos pés
      let target = null;
      if (data.targetId) {
        target = this.monsters.get(data.targetId) || this.otherPlayers.get(data.targetId);
        if (!target && this.localPlayerSprite?.playerId === data.targetId) {
          target = this.localPlayerSprite;
        }
      }
      const targetHeight = target?.displayHeight || (target?.height ? target.height * (target.scaleY || 1) : 48);
      const centerY = rawImpactY - (targetHeight * 0.5);

      // 2. Offset direcional de ~18px para ataques corpo a corpo na direção em que o atacante está virado
      const facing = data.facing || this.localPlayer?.facing || "down";
      const isMelee = (animKey.includes("slash") || animKey.includes("hit") || animKey.includes("thrust") || animKey.includes("claw") || animKey.includes("heavy"));
      let dirOffX = 0;
      let dirOffY = 0;
      if (isMelee) {
        if (facing === "right") dirOffX = 18;
        else if (facing === "left") dirOffX = -18;
        else if (facing === "up") dirOffY = -18;
        else if (facing === "down") dirOffY = 18;
      }

      // Origem dinâmica do configurador VFX
      let basePosX = rawImpactX;
      let basePosY = centerY;
      const originMode = animMeta.origin || "target";

      if (originMode === "caster" || originMode === "caster_allies_area") {
        basePosX = data.x || rawImpactX;
        basePosY = (data.y || rawImpactY) - 24;
      } else if (originMode === "ground") {
        basePosX = rawImpactX;
        basePosY = rawImpactY;
      } else if (originMode === "allies_area") {
        basePosX = (data.x || rawImpactX) + 20;
        basePosY = (data.y || rawImpactY) - 24;
      }

      const finalOffX = Number(animMeta.offsetX || animMeta.offset_x) || 0;
      const finalOffY = Number(animMeta.offsetY || animMeta.offset_y) || 0;
      const finalX = basePosX + dirOffX + finalOffX;
      const finalY = basePosY + dirOffY + finalOffY;

      const animSprite = this.add.sprite(finalX, finalY, animKey);
      animSprite.setOrigin(0.5, 0.5);
      const vfxDepth = (target?.depth || (100 + Math.floor(finalY))) + 5;
      animSprite.setDepth(vfxDepth);

      // 3. Rotação dinâmica (auto ou manual)
      if (animMeta.autoRotateToTarget || animMeta.auto_rotate_to_target) {
        const rad = Phaser.Math.Angle.Between(data.x || rawImpactX, data.y || rawImpactY, rawImpactX, rawImpactY);
        animSprite.setRotation(rad);
      } else if (animMeta.rotation) {
        animSprite.setAngle(Number(animMeta.rotation));
      }

      // 4. Escala proporcional inteligente baseada no configurador ou tamanho de frame
      const metric = window.ANIMATION_METRICS?.[animCleanKey];
      const fw = metric?.frameWidth || 96;
      let targetScale = Number(animMeta.scale) || 0.65;
      if (!animMeta.scale) {
        if (fw >= 192) targetScale = 0.38;
        else if (fw <= 64) targetScale = 0.90;
        else targetScale = 0.65;
      }

      if (isBasicAttack) {
        targetScale *= 0.65;
      }
      animSprite.setScale(targetScale);
      animSprite.play(animKey);
      animSprite.on("animationcomplete", () => animSprite.destroy());

      // 5. Suporte a Área de Aliados (origem em grupo)
      if (originMode === "caster_allies_area" && this.otherPlayers) {
        this.otherPlayers.forEach((other) => {
          const dist = Phaser.Math.Distance.Between(data.x, data.y, other.x, other.y);
          if (dist < 180) {
            const allyDepth = (other.depth || (100 + Math.floor(other.y))) + 5;
            const allySprite = this.add.sprite(other.x, other.y - 20, animKey);
            allySprite.setOrigin(0.5, 0.5).setDepth(allyDepth).setScale(targetScale * 0.85).setAlpha(0.8);
            allySprite.play(animKey);
            allySprite.on("animationcomplete", () => allySprite.destroy());
          }
        });
      }
    }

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

          if (ev.immune) {
            if (shouldShowDamage) this.showFloatingText(monX, monY - 25, "IMUNE", "#00d2ff", true);
            if (mSprite) {
              mSprite.setTint(0x00d2ff);
              this.time.delayedCall(160, () => mSprite.clearTint());
            }
          } else if (ev.isReflected) {
            if (shouldShowDamage) this.showFloatingText(monX, monY - 35, `REFLETIDO! -${ev.damage}`, "#ff79c6", true);
            if (this.localPlayerSprite && ev.targetId === this.localPlayer?.id) {
              this.localPlayerSprite.setTint(0xff79c6);
              this.time.delayedCall(150, () => this.localPlayerSprite.clearTint());
            }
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
          if (targetSprite && ev.sprite && this.isSlicedSpriteReady(ev.sprite)) {
            targetSprite.setTexture(ev.sprite, 0);
            if (window.enableHeroMipmap) window.enableHeroMipmap(ev.sprite);
            const scale = this.getHeroScale(ev.sprite);
            targetSprite.setScale(scale);
            this.showFloatingText(targetSprite.x, targetSprite.y - 45, "TRANSFORMAÇÃO!", "#ff5555", true);
            targetSprite.setTint(0xff2222);
            this.time.delayedCall(300, () => targetSprite.clearTint());
          }
        }
      }
    }
  }

  handleCombatEvent(evt) {
    if (evt.type === "monster_attack") {
      const isLocal = !evt.targetPlayerId || evt.targetPlayerId === this.localPlayer?.id;
      const targetSprite = isLocal ? this.localPlayerSprite : this.otherPlayers.get(evt.targetPlayerId);

      if (isLocal) {
        if (evt.monsterId) {
          this.combatTargetId = evt.monsterId;
          this.lastCombatTime = Date.now();
        }
        if (this.localPlayerSprite) {
          if (evt.missed) {
            this.showFloatingText(this.localPlayerSprite.x, this.localPlayerSprite.y - 30, "ESQUIVA!", "#63b3ed", false);
          } else if (evt.absorbed && (!evt.damage || evt.damage <= 0)) {
            this.showFloatingText(this.localPlayerSprite.x, this.localPlayerSprite.y - 30, "ABSORVIDO!", "#ecc94b", false);
          } else {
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
          this.showFloatingText(targetSprite.x, targetSprite.y - 30, `-${evt.damage}`, "#fc8181", false);
        }
        targetSprite.setTint(0xff3333);
        this.time.delayedCall(120, () => targetSprite.clearTint());
      }

      // Animação de ataque do monstro: avanço físico rápido (lunge) e golpe de garra/impacto
      if (evt.monsterId && targetSprite) {
        const mSprite = this.monsters.get(evt.monsterId);
        if (mSprite && mSprite.visible && !mSprite.isDying) {
          const angle = Phaser.Math.Angle.Between(mSprite.x, mSprite.y, targetSprite.x, targetSprite.y);
          this.tweens.add({
            targets: mSprite,
            x: mSprite.x + Math.cos(angle) * 14,
            y: mSprite.y + Math.sin(angle) * 14,
            duration: 80,
            yoyo: true,
            ease: "Quad.easeOut"
          });
        }
        const clawAnim = this.anims.exists("anim_claw") ? "anim_claw" : (this.anims.exists("anim_hit") ? "anim_hit" : "anim_slash");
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
    // Remove duplicatas residuais em otherPlayers
    if (nextPlayer?.id && this.otherPlayers?.has(nextPlayer.id)) {
      const dup = this.otherPlayers.get(nextPlayer.id);
      if (dup.nameTag) dup.nameTag.destroy();
      if (dup.shadow) dup.shadow.destroy();
      dup.destroy();
      this.otherPlayers.delete(nextPlayer.id);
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
    if (["geralt", "ciri", "eskel", "letho", "cerys"].includes(k)) return "sword";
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

    // Micro-reação corporal sutil sincronizada
    if (!heroSprite._inBasicLunge) {
      heroSprite._inBasicLunge = true;
      const nudgeX = dir === "left" ? -3 : (dir === "right" ? 3 : 0);
      const nudgeY = dir === "up" ? -3 : (dir === "down" ? 3 : 0);
      this.tweens.add({
        targets: heroSprite,
        x: heroSprite.x + nudgeX,
        y: heroSprite.y + nudgeY,
        duration: 65,
        ease: "Quad.easeOut",
        yoyo: true,
        onComplete: () => {
          if (heroSprite && heroSprite.active) heroSprite._inBasicLunge = false;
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

    // 1. ARMAS LPC ANIMADAS (sword, saber, axe, dagger, bow)
    const lpcMap = {
      sword:  { tex: "lpc_sword",  scale: 0.72 * zoltanMult, offY: -24 * zoltanMult },
      saber:  { tex: "lpc_saber",  scale: 0.78 * zoltanMult, offY: -24 * zoltanMult },
      axe:    { tex: "lpc_axe",    scale: 0.72 * zoltanMult, offY: -24 * zoltanMult },
      dagger: { tex: "lpc_dagger", scale: 0.88 * zoltanMult, offY: -24 * zoltanMult },
      bow:    { tex: "lpc_bow",    scale: 0.88 * zoltanMult, offY: -24 * zoltanMult }
    };

    if (lpcMap[style]) {
      const cfg = lpcMap[style];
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

      // Lambert (arco/besta): projétil de flecha sincronizado indo até o alvo
      if (style === "bow") {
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
      }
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

    // 4. MAGIA (demais heróis): brilho rápido + projétil mágico padrão
    const glow = this.add.circle(originX, originY, 5, 0x38bdf8, 0.75).setDepth(heroSprite.depth + 3);
    this.tweens.add({ targets: glow, scale: 1.5, alpha: 0, duration: 110, onComplete: () => glow.destroy() });

    const bolt = this.add.circle(originX, originY, 4.5, 0xc084fc, 0.95).setDepth(heroSprite.depth + 4);
    bolt.setStrokeStyle(1.5, 0xe0f2fe, 0.85);
    const dist = Math.hypot(tx - originX, ty - originY);
    const travelMs = Math.max(110, Math.min(210, Math.round(dist * 0.65)));
    this.tweens.add({
      targets: bolt,
      x: tx,
      y: ty,
      duration: travelMs,
      ease: "Quad.easeOut",
      onComplete: () => {
        const burst = this.add.circle(tx, ty, 5, 0x38bdf8, 0.65).setDepth(heroSprite.depth + 4);
        this.tweens.add({ targets: burst, scale: 1.9, alpha: 0, duration: 110, onComplete: () => burst.destroy() });
        bolt.destroy();
      }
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
}
