/**
 * weatherAtmosphere.js
 * Motor leve de Clima & Atmosfera Viva (Zero Lag) usando TileSprites e sprites ADD.
 * Carregamento 100% assíncrono via fetch + Image() + textures.addImage/addSpriteSheet (nunca usa scene.load.start).
 */
(function (global) {
  "use strict";

  const INDOOR_KEYWORDS = [
    "taverna", "estalagem", "caverna", "catacumba", "cripta", "esgoto",
    "mansao", "palacio", "fortaleza", "casa_", "interior", "subterraneo",
    "masmorra", "dungeon"
  ];
  const SNOW_KEYWORDS = [
    "skellige", "undvik", "spikeroog", "eldberg", "an_skellig", "slorvag",
    "jardim_de_freya", "montanha_careca", "kaer_morhen", "sansretour", "gorgon"
  ];
  const FOG_KEYWORDS = [
    "pantano", "nevoa", "cemiterio", "flotsam", "tesham", "velen"
  ];

  let _manifestCache = null;
  let _manifestPromise = null;

  async function loadManifest() {
    if (_manifestCache) return _manifestCache;
    if (_manifestPromise) return _manifestPromise;
    _manifestPromise = fetch("/assets/weather/weather_manifest.json", { cache: "no-cache" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        _manifestCache = data;
        return data;
      })
      .catch(() => null);
    return _manifestPromise;
  }

  function loadHtmlImage(url) {
    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = url;
    });
  }

  class WeatherAtmosphereController {
    constructor(scene) {
      this.scene = scene;
      this._objects = [];
      this._timers = [];
      this._splashPool = [];
      this._updateHandler = null;
      this._initToken = 0;
      this._currentMapId = "";
      this._isIndoor = false;
      this._mode = "clear";
      this._isNight = false;
      this._cloudTile = null;
      this._fogTile = null;
      this._rainFar = null;
      this._rainNear = null;
      this._snowFar = null;
      this._snowNear = null;
      this._godRay = null;
      this._fairyLights = null;
      this._flashRect = null;
      this._windSprite = null;
      this._boltSprite = null;
      this._hitSprite = null;
      this._driftX = 0;
      this._driftY = 0;
      this._elapsed = 0;
      this._nextWindAt = 0;
      this._nextSplashAt = 0;
      this._nextBoltAt = 0;
      this._lastWeatherCheckAt = 0;
    }

    destroy() {
      this._initToken++;
      if (this._updateHandler && this.scene?.events) {
        this.scene.events.off("update", this._updateHandler);
      }
      this._updateHandler = null;
      for (const t of this._timers) {
        try { clearTimeout(t); } catch {}
      }
      this._timers = [];
      for (const obj of this._objects) {
        try { this.scene?.tweens?.killTweensOf?.(obj); } catch {}
        try { obj?.destroy?.(); } catch {}
      }
      this._objects = [];
      this._splashPool = [];
      this._cloudTile = null;
      this._fogTile = null;
      this._rainFar = null;
      this._rainNear = null;
      this._snowFar = null;
      this._snowNear = null;
      this._godRay = null;
      this._fairyLights = null;
      this._flashRect = null;
      this._windSprite = null;
      this._boltSprite = null;
      this._hitSprite = null;
    }

    async _ensureAssetsLoaded() {
      const scene = this.scene;
      if (!scene?.textures) return null;
      const manifest = await loadManifest();
      if (!manifest) return null;

      const jobs = [];
      for (const [key, info] of Object.entries(manifest.overlays || {})) {
        const texKey = `wx_ov_${key}`;
        if (!scene.textures.exists(texKey)) {
          jobs.push(loadHtmlImage(info.url).then((img) => {
            if (img && scene.textures && !scene.textures.exists(texKey)) {
              scene.textures.addImage(texKey, img);
            }
          }));
        }
      }
      for (const [key, info] of Object.entries(manifest.lights || {})) {
        const texKey = `wx_lt_${key}`;
        if (!scene.textures.exists(texKey)) {
          jobs.push(loadHtmlImage(info.url).then((img) => {
            if (img && scene.textures && !scene.textures.exists(texKey)) {
              scene.textures.addImage(texKey, img);
            }
          }));
        }
      }
      for (const [key, info] of Object.entries(manifest.strips || {})) {
        const texKey = `wx_st_${key}`;
        if (!scene.textures.exists(texKey)) {
          jobs.push(loadHtmlImage(info.url).then((img) => {
            if (img && scene.textures && !scene.textures.exists(texKey)) {
              scene.textures.addSpriteSheet(texKey, img, {
                frameWidth: Math.max(16, Number(info.frameWidth || 64)),
                frameHeight: Math.max(16, Number(info.frameHeight || 64))
              });
            }
          }));
        }
      }

      if (jobs.length > 0) {
        await Promise.all(jobs);
      }

      if (scene.anims) {
        for (const [key, info] of Object.entries(manifest.strips || {})) {
          const texKey = `wx_st_${key}`;
          const animKey = `wx_anim_${key}`;
          if (scene.textures.exists(texKey) && !scene.anims.exists(animKey)) {
            const total = Math.max(1, Number(info.frames || 6));
            scene.anims.create({
              key: animKey,
              frames: scene.anims.generateFrameNumbers(texKey, { start: 0, end: total - 1 }),
              frameRate: Math.max(6, Number(info.fps || 12)),
              repeat: 0
            });
          }
        }
      }
      return manifest;
    }

    _detectEnvironment(map) {
      const id = String(map?.id || this._currentMapId || "").toLowerCase();
      const isIndoor = Boolean(map?.isIndoor) || INDOOR_KEYWORDS.some((kw) => id.includes(kw));

      const wxText = String(document.getElementById("minimap-weather")?.textContent || "").toUpperCase();
      const timeText = String(document.getElementById("minimap-time")?.textContent || "").toUpperCase();
      const isNight = timeText.includes("NOITE") || timeText.includes("MADRUGADA") || timeText.includes("NIGHT");

      let mode = "clear";
      if (wxText.includes("TEMPESTADE") || wxText.includes("STORM")) {
        mode = "storm";
      } else if (wxText.includes("CHUVA") || wxText.includes("RAIN")) {
        mode = "rain";
      } else if (wxText.includes("NEVE") || wxText.includes("SNOW") || SNOW_KEYWORDS.some((kw) => id.includes(kw))) {
        mode = "snow";
      } else if (wxText.includes("NÉVOA") || wxText.includes("NEVOA") || wxText.includes("FOG") || FOG_KEYWORDS.some((kw) => id.includes(kw))) {
        mode = "fog";
      }
      return { isIndoor, mode, isNight };
    }

    async initForMap(map) {
      this.destroy();
      const scene = this.scene;
      if (!scene?.add || !map) return;

      const token = ++this._initToken;
      this._currentMapId = String(map.id || "");
      const env = this._detectEnvironment(map);
      this._isIndoor = env.isIndoor;
      this._mode = env.mode;
      this._isNight = env.isNight;

      const manifest = await this._ensureAssetsLoaded();
      if (!manifest || token !== this._initToken || !scene.scene?.isActive?.()) return;
      if (this._isIndoor) return;

      this._buildLayers();
      this._applyModeVisibility();

      this._nextWindAt = 4000 + Math.random() * 6000;
      this._nextSplashAt = 250;
      this._nextBoltAt = 8000 + Math.random() * 10000;
      this._lastWeatherCheckAt = Date.now();

      this._updateHandler = (time, delta) => this._onUpdate(time, delta);
      scene.events.on("update", this._updateHandler);
    }

    _track(obj) {
      if (obj) this._objects.push(obj);
      return obj;
    }

    _buildLayers() {
      const scene = this.scene;
      const vw = Math.max(1280, scene.scale?.width || 1280);
      const vh = Math.max(768, scene.scale?.height || 768);
      const w = vw + 120;
      const h = vh + 120;
      const cx = vw * 0.5;
      const cy = vh * 0.5;

      // 1. Sombras de nuvens em parallax (todos os mapas abertos)
      if (scene.textures.exists("wx_ov_cloud_shadow")) {
        this._cloudTile = this._track(
          scene.add.tileSprite(cx, cy, w, h, "wx_ov_cloud_shadow")
            .setScrollFactor(0)
            .setDepth(6)
            .setAlpha(0.16)
        );
      }

      // 2. Névoa
      if (scene.textures.exists("wx_ov_fog")) {
        this._fogTile = this._track(
          scene.add.tileSprite(cx, cy, w, h, "wx_ov_fog")
            .setScrollFactor(0)
            .setDepth(7)
            .setAlpha(0.22)
            .setVisible(false)
        );
      }

      // 3. Raios de sol & vaga-lumes/pólen (BLEND_MODES.ADD)
      if (scene.textures.exists("wx_lt_godray_45")) {
        this._godRay = this._track(
          scene.add.image(vw * 0.28, vh * 0.26, "wx_lt_godray_45")
            .setScrollFactor(0)
            .setDepth(7)
            .setScale(1.35)
            .setBlendMode(Phaser.BlendModes.ADD)
            .setAlpha(0.16)
        );
      }
      if (scene.textures.exists("wx_lt_fairy_lights")) {
        this._fairyLights = this._track(
          scene.add.image(vw * 0.62, vh * 0.45, "wx_lt_fairy_lights")
            .setScrollFactor(0)
            .setDepth(7)
            .setScale(1.15)
            .setBlendMode(Phaser.BlendModes.ADD)
            .setAlpha(0.15)
        );
      }

      // 4. Chuva (2 camadas parallax) + pool de splashes
      if (scene.textures.exists("wx_ov_rain_far")) {
        this._rainFar = this._track(
          scene.add.tileSprite(cx, cy, w, h, "wx_ov_rain_far")
            .setScrollFactor(0)
            .setDepth(8)
            .setAlpha(0.32)
            .setVisible(false)
        );
      }
      if (scene.textures.exists("wx_ov_rain_near")) {
        this._rainNear = this._track(
          scene.add.tileSprite(cx, cy, w, h, "wx_ov_rain_near")
            .setScrollFactor(0)
            .setDepth(9)
            .setAlpha(0.42)
            .setVisible(false)
        );
      }
      if (scene.textures.exists("wx_st_rain_splash")) {
        for (let i = 0; i < 6; i++) {
          const sp = this._track(
            scene.add.sprite(0, 0, "wx_st_rain_splash", 0)
              .setDepth(6)
              .setAlpha(0.65)
              .setVisible(false)
          );
          sp.on("animationcomplete", () => sp.setVisible(false));
          this._splashPool.push(sp);
        }
      }

      // 5. Neve (2 camadas parallax)
      if (scene.textures.exists("wx_ov_snow_far")) {
        this._snowFar = this._track(
          scene.add.tileSprite(cx, cy, w, h, "wx_ov_snow_far")
            .setScrollFactor(0)
            .setDepth(8)
            .setAlpha(0.38)
            .setVisible(false)
        );
      }
      if (scene.textures.exists("wx_ov_snow_near")) {
        this._snowNear = this._track(
          scene.add.tileSprite(cx, cy, w, h, "wx_ov_snow_near")
            .setScrollFactor(0)
            .setDepth(9)
            .setAlpha(0.48)
            .setVisible(false)
        );
      }

      // 6. Rajada de vento
      if (scene.textures.exists("wx_st_wind_gust")) {
        this._windSprite = this._track(
          scene.add.sprite(0, 0, "wx_st_wind_gust", 0)
            .setScrollFactor(0)
            .setDepth(8)
            .setScale(0.7)
            .setAlpha(0.32)
            .setVisible(false)
        );
        this._windSprite.on("animationcomplete", () => this._windSprite?.setVisible(false));
      }

      // 7. Relâmpagos + micro-flash (somente Tempestade)
      if (scene.textures.exists("wx_st_lightning_strike")) {
        this._boltSprite = this._track(
          scene.add.sprite(0, 0, "wx_st_lightning_strike", 0)
            .setDepth(12)
            .setOrigin(0.5, 1)
            .setBlendMode(Phaser.BlendModes.ADD)
            .setVisible(false)
        );
        this._boltSprite.on("animationcomplete", () => this._boltSprite?.setVisible(false));
      }
      if (scene.textures.exists("wx_st_lightning_ground_hit")) {
        this._hitSprite = this._track(
          scene.add.sprite(0, 0, "wx_st_lightning_ground_hit", 0)
            .setDepth(11)
            .setOrigin(0.5, 0.5)
            .setBlendMode(Phaser.BlendModes.ADD)
            .setVisible(false)
        );
        this._hitSprite.on("animationcomplete", () => this._hitSprite?.setVisible(false));
      }
      this._flashRect = this._track(
        scene.add.rectangle(cx, cy, w, h, 0xdbeafe, 0)
          .setScrollFactor(0)
          .setDepth(13)
          .setBlendMode(Phaser.BlendModes.ADD)
      );
    }

    _applyModeVisibility() {
      const m = this._mode;
      const isRain = m === "rain" || m === "storm";
      const isSnow = m === "snow";
      const isFog = m === "fog";

      if (this._cloudTile) this._cloudTile.setVisible(!isSnow);
      if (this._fogTile) this._fogTile.setVisible(isFog || m === "storm");
      if (this._rainFar) this._rainFar.setVisible(isRain);
      if (this._rainNear) this._rainNear.setVisible(isRain);
      if (this._snowFar) this._snowFar.setVisible(isSnow);
      if (this._snowNear) this._snowNear.setVisible(isSnow);
      if (this._godRay) {
        const showRays = (m === "clear" || m === "fog") && !this._isNight;
        this._godRay.setVisible(showRays);
      }
      if (this._fairyLights) {
        this._fairyLights.setVisible(!isRain && !isSnow);
      }
    }

    _onUpdate(_time, delta) {
      const scene = this.scene;
      if (!scene || this._isIndoor) return;
      const dt = Math.min(0.05, (delta || 16) / 1000);
      this._elapsed += delta || 16;

      // Re-sincroniza clima/hora exibidos no minimapa a cada 2.5s
      const nowMs = Date.now();
      if (nowMs - this._lastWeatherCheckAt > 2500) {
        this._lastWeatherCheckAt = nowMs;
        const env = this._detectEnvironment({ id: this._currentMapId });
        if (env.mode !== this._mode || env.isNight !== this._isNight) {
          this._mode = env.mode;
          this._isNight = env.isNight;
          this._applyModeVisibility();
        }
      }

      const cam = scene.cameras?.main;
      const camX = cam ? cam.scrollX : 0;
      const camY = cam ? cam.scrollY : 0;

      // Nuvens em parallax + deriva constante (dx: +0.28, dy: +0.10)
      if (this._cloudTile && this._cloudTile.visible) {
        this._driftX += 0.28 * (dt * 60);
        this._driftY += 0.10 * (dt * 60);
        this._cloudTile.tilePositionX = camX * 1.12 + this._driftX;
        this._cloudTile.tilePositionY = camY * 1.12 + this._driftY;
      }

      // Respiração suave de God Rays & Fairy Lights
      const pulse = 0.5 + 0.5 * Math.sin(this._elapsed * 0.0011);
      if (this._godRay && this._godRay.visible) {
        this._godRay.setAlpha(0.13 + pulse * 0.08);
      }
      if (this._fairyLights && this._fairyLights.visible) {
        const baseFairy = this._isNight ? 0.20 : 0.12;
        this._fairyLights.setAlpha(baseFairy + (1 - pulse) * 0.08);
      }

      // Névoa
      if (this._fogTile && this._fogTile.visible) {
        this._fogTile.tilePositionX += 14 * dt;
        this._fogTile.tilePositionY += 4 * dt;
      }

      // Chuva parallax + splashes
      if ((this._mode === "rain" || this._mode === "storm") && this._rainFar && this._rainNear) {
        this._rainFar.tilePositionX -= 90 * dt;
        this._rainFar.tilePositionY -= 380 * dt;
        this._rainNear.tilePositionX -= 160 * dt;
        this._rainNear.tilePositionY -= 620 * dt;

        if (this._elapsed >= this._nextSplashAt && this._splashPool.length > 0 && cam) {
          this._nextSplashAt = this._elapsed + (this._mode === "storm" ? 130 : 210);
          const free = this._splashPool.find((s) => !s.visible);
          if (free && scene.anims.exists("wx_anim_rain_splash")) {
            const sx = camX + 60 + Math.random() * Math.max(200, cam.width - 120);
            const sy = camY + 60 + Math.random() * Math.max(200, cam.height - 120);
            free.setPosition(sx, sy).setVisible(true).play("wx_anim_rain_splash");
          }
        }
      }

      // Neve parallax
      if (this._mode === "snow" && this._snowFar && this._snowNear) {
        this._snowFar.tilePositionX -= 18 * dt;
        this._snowFar.tilePositionY -= 42 * dt;
        this._snowNear.tilePositionX -= 32 * dt;
        this._snowNear.tilePositionY -= 74 * dt;
      }

      // Rajadas de vento ocasionais (7–14s)
      if (this._windSprite && !this._windSprite.visible && this._elapsed >= this._nextWindAt) {
        this._nextWindAt = this._elapsed + 7000 + Math.random() * 7000;
        if (scene.anims.exists("wx_anim_wind_gust")) {
          const vw = scene.scale?.width || 1280;
          const vh = scene.scale?.height || 768;
          const startY = vh * (0.2 + Math.random() * 0.55);
          this._windSprite.setPosition(vw * 0.22, startY).setVisible(true).play("wx_anim_wind_gust");
          scene.tweens?.add({
            targets: this._windSprite,
            x: vw * 0.78,
            duration: 950,
            ease: "Sine.Out"
          });
        }
      }

      // Tempestade: relâmpago ocasional (10–22s)
      if (this._mode === "storm" && this._elapsed >= this._nextBoltAt && cam) {
        this._nextBoltAt = this._elapsed + 10000 + Math.random() * 12000;
        const bx = camX + 120 + Math.random() * Math.max(240, cam.width - 240);
        const by = camY + 140 + Math.random() * Math.max(200, cam.height - 220);
        const useForked = Math.random() < 0.5 && scene.textures.exists("wx_st_lightning_strike_forked");
        const strikeTex = useForked ? "wx_st_lightning_strike_forked" : "wx_st_lightning_strike";
        const strikeAnim = useForked ? "wx_anim_lightning_strike_forked" : "wx_anim_lightning_strike";

        if (this._boltSprite && scene.anims.exists(strikeAnim)) {
          this._boltSprite.setTexture(strikeTex).setPosition(bx, by).setVisible(true).play(strikeAnim);
        }
        if (this._hitSprite && scene.anims.exists("wx_anim_lightning_ground_hit")) {
          this._hitSprite.setPosition(bx, by).setVisible(true).play("wx_anim_lightning_ground_hit");
        }
        if (this._flashRect) {
          this._flashRect.setAlpha(0.16);
          scene.tweens?.add({
            targets: this._flashRect,
            alpha: 0,
            duration: 190,
            ease: "Quad.Out"
          });
        }
      }
    }
  }

  global.WeatherAtmosphere = {
    create(scene) {
      return new WeatherAtmosphereController(scene);
    }
  };
})(typeof window !== "undefined" ? window : globalThis);
