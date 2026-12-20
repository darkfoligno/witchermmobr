/**
 * WeatherParallaxManager.js
 * Efeitos ambientais com camadas em parallax real (scrollFactor diferenciado)
 * para os Capítulos 2, 3, 4 e 5, com limpeza completa ao trocar de mapa.
 */
const CHAPTER_MAPS = {
  2: new Set([
    "apiario_de_honeyfill", "florestas_de_flotsam", "margens_do_rio_pontar",
    "catacumbas_da_ilha_do_templo", "cripta_real_de_vizima", "esgotos_de_vizima",
    "planicie_da_nevoa_kaedwen", "ruas_e_esgotos_de_oxenfurt", "mansao_von_everec",
    "ruinas_de_kaer_morhen"
  ]),
  3: new Set([
    "arena_do_torneio_de_beauclair", "moinho_de_dulcinea", "vinhedos_de_coronata_e_vermentino",
    "monte_gorgon", "picos_de_sansretour", "ruinas_de_trastamara",
    "ruinas_do_castelo_de_zurbarran", "caverna_do_sonegado_anciao",
    "terra_das_mil_fabulas", "tesham_mutna"
  ]),
  4: new Set([
    "altar_submerso_de_skellige", "costa_de_ard_skellig", "floresta_de_fayrlund",
    "ilha_de_eldberg", "jardim_de_freya", "montanha_careca_ilha_sagrada",
    "montanhas_de_an_skellig", "penhascos_de_spikeroog", "slorvag", "undvik_skellige"
  ]),
  5: new Set([
    "dunas_da_costa_de_ofieri", "oasis_de_zangvebar", "deserto_de_korath",
    "ruinas_do_templo_solar", "canion_das_sombras_escaldantes", "catacumbas_dos_sultoes_antigos",
    "fortaleza_de_obsidiana", "palacio_astral_de_ofieri", "sea_of_sands",
    "torre_dos_ventos_de_ofieri"
  ])
};

export function resolveWeatherChapter(map) {
  const id = String(map?.id || "").toLowerCase();
  if (!id) return 0;
  for (const [ch, set] of Object.entries(CHAPTER_MAPS)) {
    if (set.has(id)) return Number(ch);
  }
  const chNum = Number(map?.chapter ?? map?.data?.chapter ?? 0);
  return (chNum >= 2 && chNum <= 5) ? chNum : 0;
}

export class WeatherParallaxManager {
  constructor(scene) {
    this.scene = scene;
    this.activeChapter = 0;
    this.activeMode = "none";
    this._objects = [];
    this._layers = [];
    this._updateHandler = null;
    this._cycleElapsed = 0;
    this._rainAlpha = 1;
    this._fogAlpha = 0;
    this._stormAlpha = 0;
  }

  destroy() {
    if (this._updateHandler && this.scene?.events) {
      this.scene.events.off("update", this._updateHandler);
    }
    this._updateHandler = null;
    for (const obj of this._objects) {
      try { obj.destroy?.(); } catch {}
    }
    this._objects = [];
    this._layers = [];
    this.activeChapter = 0;
    this.activeMode = "none";
  }

  getState() {
    return {
      chapter: this.activeChapter,
      mode: this.activeMode,
      objectCount: this._objects.length
    };
  }

  initForMap(map) {
    this.destroy();
    if (!this.scene?.add || !map) return;

    const chap = resolveWeatherChapter(map);
    if (chap < 2 || chap > 5) return;
    this.activeChapter = chap;

    const vw = Math.max(1280, this.scene.scale?.width || 1280);
    const vh = Math.max(768, this.scene.scale?.height || 768);
    const spanW = vw + 320;
    const spanH = vh + 240;

    if (chap === 2) {
      this._setupCap2RainAndFog(spanW, spanH);
    } else if (chap === 3) {
      this._setupCap3ToussaintBreeze(spanW, spanH);
    } else if (chap === 4) {
      this._setupCap4SkelligeSnow(spanW, spanH);
    } else if (chap === 5) {
      this._setupCap5OfieriSandstorm(spanW, spanH);
    }

    this._updateHandler = (_time, delta) => this._onUpdate(Math.min(50, delta || 16) / 1000, spanW, spanH);
    this.scene.events.on("update", this._updateHandler);
  }

  _makeLayer(scrollFactor, depth = 9200) {
    const gfx = this.scene.add.graphics()
      .setScrollFactor(scrollFactor)
      .setDepth(depth);
    this._objects.push(gfx);
    return gfx;
  }

  _setupCap2RainAndFog(spanW, spanH) {
    this.activeMode = "cap2_rain_fog";
    this._cycleElapsed = 0;
    this._rainAlpha = 1;
    this._fogAlpha = 0;

    const coolTint = this.scene.add.rectangle(spanW / 2 - 160, spanH / 2 - 120, spanW * 2, spanH * 2, 0x1e3a5f, 0.10)
      .setScrollFactor(0)
      .setDepth(9190);
    this._objects.push(coolTint);

    // 2 camadas parallax de chuva
    const rainFar = [];
    for (let i = 0; i < 65; i++) {
      rainFar.push({ x: Math.random() * spanW, y: Math.random() * spanH, len: 10 + Math.random() * 8, spd: 390 + Math.random() * 90 });
    }
    const rainNear = [];
    for (let i = 0; i < 55; i++) {
      rainNear.push({ x: Math.random() * spanW, y: Math.random() * spanH, len: 15 + Math.random() * 10, spd: 540 + Math.random() * 130 });
    }
    const gfxFar = this._makeLayer(0.45, 9205);
    const gfxNear = this._makeLayer(0.85, 9215);

    // 2 camadas parallax de neblina
    const fogBands = [];
    for (let i = 0; i < 12; i++) {
      fogBands.push({
        x: Math.random() * spanW,
        y: (i / 12) * spanH,
        rx: 150 + Math.random() * 140,
        ry: 42 + Math.random() * 34,
        spd: 14 + Math.random() * 14,
        layer: i % 2
      });
    }
    const gfxFogBack = this._makeLayer(0.35, 9198);
    const gfxFogFront = this._makeLayer(0.70, 9210);

    this._layers.push({
      type: "cap2",
      coolTint,
      gfxFar,
      gfxNear,
      rainFar,
      rainNear,
      gfxFogBack,
      gfxFogFront,
      fogBands
    });
  }

  _setupCap3ToussaintBreeze(spanW, spanH) {
    this.activeMode = "cap3_toussaint_breeze";

    // Raios solares dourados sutis em parallax lento
    const raysGfx = this._makeLayer(0.25, 9195);
    raysGfx.fillStyle(0xfef08a, 0.055);
    for (let i = 0; i < 4; i++) {
      const bx = 120 + i * 310;
      raysGfx.fillTriangle(bx, -80, bx + 110, -80, bx + 380, spanH * 0.85);
      raysGfx.fillTriangle(bx, -80, bx + 380, spanH * 0.85, bx + 240, spanH * 0.85);
    }

    const petalsFar = [];
    for (let i = 0; i < 30; i++) {
      petalsFar.push({
        x: Math.random() * spanW,
        y: Math.random() * spanH,
        vx: 38 + Math.random() * 24,
        vy: 14 + Math.random() * 14,
        phase: Math.random() * Math.PI * 2,
        size: 2.2 + Math.random() * 1.8,
        kind: i % 3
      });
    }
    const petalsNear = [];
    for (let i = 0; i < 24; i++) {
      petalsNear.push({
        x: Math.random() * spanW,
        y: Math.random() * spanH,
        vx: 58 + Math.random() * 32,
        vy: 18 + Math.random() * 18,
        phase: Math.random() * Math.PI * 2,
        size: 3.2 + Math.random() * 2.2,
        kind: i % 3
      });
    }
    const gfxFar = this._makeLayer(0.45, 9202);
    const gfxNear = this._makeLayer(0.85, 9212);

    this._layers.push({ type: "cap3", raysGfx, gfxFar, gfxNear, petalsFar, petalsNear });
  }

  _setupCap4SkelligeSnow(spanW, spanH) {
    this.activeMode = "cap4_skellige_snow";

    const makeFlakes = (count, minR, maxR, minVy, maxVy) => {
      const arr = [];
      for (let i = 0; i < count; i++) {
        arr.push({
          x: Math.random() * spanW,
          y: Math.random() * spanH,
          r: minR + Math.random() * (maxR - minR),
          vy: minVy + Math.random() * (maxVy - minVy),
          vx: -18 - Math.random() * 18,
          phase: Math.random() * Math.PI * 2
        });
      }
      return arr;
    };

    const flakesBack = makeFlakes(55, 1.3, 2.1, 34, 52);
    const flakesMid = makeFlakes(42, 2.0, 3.1, 56, 82);
    const flakesFront = makeFlakes(24, 3.0, 4.4, 84, 118);

    const gfxBack = this._makeLayer(0.32, 9198);
    const gfxMid = this._makeLayer(0.62, 9208);
    const gfxFront = this._makeLayer(0.92, 9218);

    this._layers.push({ type: "cap4", gfxBack, gfxMid, gfxFront, flakesBack, flakesMid, flakesFront });
  }

  _setupCap5OfieriSandstorm(spanW, spanH) {
    this.activeMode = "cap5_ofieri_sandstorm";
    this._cycleElapsed = 0;
    this._stormAlpha = 0;

    const sandHaze = this.scene.add.rectangle(spanW / 2 - 160, spanH / 2 - 120, spanW * 2, spanH * 2, 0xd97706, 0)
      .setScrollFactor(0)
      .setDepth(9192);
    this._objects.push(sandHaze);

    const streaksFar = [];
    for (let i = 0; i < 45; i++) {
      streaksFar.push({ x: Math.random() * spanW, y: Math.random() * spanH, len: 18 + Math.random() * 18, spd: 320 + Math.random() * 140 });
    }
    const streaksNear = [];
    for (let i = 0; i < 38; i++) {
      streaksNear.push({ x: Math.random() * spanW, y: Math.random() * spanH, len: 28 + Math.random() * 24, spd: 480 + Math.random() * 180 });
    }
    const gfxFar = this._makeLayer(0.45, 9204);
    const gfxNear = this._makeLayer(0.88, 9214);

    this._layers.push({ type: "cap5", sandHaze, gfxFar, gfxNear, streaksFar, streaksNear });
  }

  _onUpdate(dt, spanW, spanH) {
    this._cycleElapsed += dt;
    const t = this._cycleElapsed;

    for (const L of this._layers) {
      if (L.type === "cap2") {
        // Alterna suavemente a cada ~45s entre Chuva e Neblina
        const cyclePos = t % 90;
        const targetFog = cyclePos >= 45 ? 1 : 0;
        const targetRain = 1 - targetFog;
        this._rainAlpha += (targetRain - this._rainAlpha) * Math.min(1, dt * 0.45);
        this._fogAlpha += (targetFog - this._fogAlpha) * Math.min(1, dt * 0.45);
        L.coolTint.setAlpha(0.06 + this._rainAlpha * 0.06);

        L.gfxFar.clear();
        L.gfxNear.clear();
        if (this._rainAlpha > 0.03) {
          L.gfxFar.lineStyle(1, 0x93c5fd, 0.28 * this._rainAlpha);
          for (const d of L.rainFar) {
            d.x -= d.spd * 0.22 * dt;
            d.y += d.spd * dt;
            if (d.y > spanH) { d.y -= spanH; d.x = Math.random() * spanW; }
            if (d.x < 0) d.x += spanW;
            L.gfxFar.lineBetween(d.x, d.y, d.x - d.len * 0.22, d.y + d.len);
          }
          L.gfxNear.lineStyle(1.4, 0xbfdbfe, 0.40 * this._rainAlpha);
          for (const d of L.rainNear) {
            d.x -= d.spd * 0.24 * dt;
            d.y += d.spd * dt;
            if (d.y > spanH) { d.y -= spanH; d.x = Math.random() * spanW; }
            if (d.x < 0) d.x += spanW;
            L.gfxNear.lineBetween(d.x, d.y, d.x - d.len * 0.24, d.y + d.len);
          }
        }

        L.gfxFogBack.clear();
        L.gfxFogFront.clear();
        if (this._fogAlpha > 0.03) {
          for (const b of L.fogBands) {
            b.x += b.spd * dt;
            if (b.x - b.rx > spanW) b.x = -b.rx;
            const g = b.layer === 0 ? L.gfxFogBack : L.gfxFogFront;
            g.fillStyle(0xcbd5e1, (b.layer === 0 ? 0.08 : 0.11) * this._fogAlpha);
            g.fillEllipse(b.x, b.y, b.rx * 2, b.ry * 2);
          }
        }
      } else if (L.type === "cap3") {
        L.raysGfx.setAlpha(0.75 + 0.25 * Math.sin(t * 0.45));
        const drawPetals = (gfx, arr) => {
          gfx.clear();
          for (const p of arr) {
            p.x += p.vx * dt;
            p.y += (p.vy + Math.sin(t * 1.8 + p.phase) * 12) * dt;
            if (p.x > spanW + 20) p.x = -20;
            if (p.y > spanH + 20) { p.y = -20; p.x = Math.random() * spanW; }
            const col = p.kind === 0 ? 0xfef08a : (p.kind === 1 ? 0xfde68a : 0xfce7f3);
            gfx.fillStyle(col, p.kind === 2 ? 0.55 : 0.48);
            gfx.fillEllipse(p.x, p.y, p.size * 1.6, p.size);
          }
        };
        drawPetals(L.gfxFar, L.petalsFar);
        drawPetals(L.gfxNear, L.petalsNear);
      } else if (L.type === "cap4") {
        const drawSnow = (gfx, arr, alpha) => {
          gfx.clear();
          gfx.fillStyle(0xf0f9ff, alpha);
          for (const f of arr) {
            f.x += (f.vx + Math.sin(t * 1.4 + f.phase) * 16) * dt;
            f.y += f.vy * dt;
            if (f.y > spanH + 10) { f.y = -10; f.x = Math.random() * spanW; }
            if (f.x < -10) f.x += spanW + 20;
            gfx.fillCircle(f.x, f.y, f.r);
          }
        };
        drawSnow(L.gfxBack, L.flakesBack, 0.38);
        drawSnow(L.gfxMid, L.flakesMid, 0.54);
        drawSnow(L.gfxFront, L.flakesFront, 0.72);
      } else if (L.type === "cap5") {
        // Tempestade de areia curta (~15s a cada ~40s: ciclo de 55s, ativa entre 25s e 40s ou primeiros 15s? Vamos ativar entre 0..15s ou 25..40s -> melhor 5..20s para ser visível logo após entrar e intercalar!)
        const cyclePos = t % 55;
        const inStorm = cyclePos >= 3 && cyclePos < 18;
        const targetStorm = inStorm ? 1 : 0;
        this._stormAlpha += (targetStorm - this._stormAlpha) * Math.min(1, dt * 1.2);
        L.sandHaze.setAlpha(0.11 * this._stormAlpha);

        L.gfxFar.clear();
        L.gfxNear.clear();
        if (this._stormAlpha > 0.03) {
          L.gfxFar.lineStyle(1.4, 0xf59e0b, 0.25 * this._stormAlpha);
          for (const s of L.streaksFar) {
            s.x += s.spd * dt;
            s.y += s.spd * 0.14 * dt;
            if (s.x > spanW + 40) { s.x = -40; s.y = Math.random() * spanH; }
            if (s.y > spanH) s.y -= spanH;
            L.gfxFar.lineBetween(s.x, s.y, s.x - s.len, s.y - s.len * 0.14);
          }
          L.gfxNear.lineStyle(2.0, 0xfbbf24, 0.35 * this._stormAlpha);
          for (const s of L.streaksNear) {
            s.x += s.spd * dt;
            s.y += s.spd * 0.16 * dt;
            if (s.x > spanW + 40) { s.x = -40; s.y = Math.random() * spanH; }
            if (s.y > spanH) s.y -= spanH;
            L.gfxNear.lineBetween(s.x, s.y, s.x - s.len, s.y - s.len * 0.16);
          }
        }
      }
    }
  }
}
