/**
 * Motor Híbrido de Ataque Melee 60 FPS (Arma Estática + Animação por Código + Game Feel)
 * Compartilhado 1:1 entre o Editor de VFX (Canvas 2D) e o Jogo Real (Phaser 3).
 */
(function (globalScope) {
  "use strict";

  const clamp01 = (t) => Math.max(0, Math.min(1, Number(t) || 0));
  const lerp = (a, b, t) => a + (b - a) * t;

  const easeOutCubic = (t) => 1 - Math.pow(1 - clamp01(t), 3);
  const easeOutQuart = (t) => 1 - Math.pow(1 - clamp01(t), 4);
  const easeInOutCubic = (t) => {
    const x = clamp01(t);
    return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  };

  const FACING_VECTORS = {
    down:  { dx: 0,  dy: 1,  baseDeg: 180, arcBaseDeg: 90 },
    up:    { dx: 0,  dy: -1, baseDeg: 0,   arcBaseDeg: -90 },
    left:  { dx: -1, dy: 0,  baseDeg: -90, arcBaseDeg: 0 },
    right: { dx: 1,  dy: 0,  baseDeg: 90,  arcBaseDeg: 0 }
  };

  const EXCLUDED_ANIM_PREFIXES = [
    "anim_thunder", "anim_fire", "anim_breath", "anim_wind",
    "anim_magic", "anim_cure", "anim_recovery", "anim_state",
    "anim_mist", "anim_earth", "anim_30fps_fa01_"
  ];
  const EXCLUDED_BEAST_OR_MAGIC_RE = /garra|mordida|dilacera|ulvo|claw|bite|faro|salto predat|igni|aard|quen|yrden|axii|sinal|cura|heal|buff|escudo|barreira|projétil|projetil|flecha|arrow|arco|bow|tiro|disparo|veneno|poison|bomba|meteoro|fogo|fire|gelo|ice|frost|raio|relampago|lightning|thunder|arcano|arcane|magia|magic|feitiç|spell|maldiç|curse|teleporte|blink|invoc|summon|totem|armadilha|trap|grito|warcry|aura|centelha/i;
  const THRUST_RE = /estocada|punhal|perfura|lança|lanca|investida|thrust|pierce|stab|lunge|rapier/i;
  const SPIN_RE = /redemoinho|giro|ciclone|whirl|spin|tornado|furacão/i;
  const SLAM_RE = /esmagar|quebra|pesado|martelo|impacto|slam|crush|smash|cleave|heavy|devast/i;
  const CASTER_MAGES = new Set(["yennefer", "triss", "keira", "philippa", "fringilla"]);

  function getAutoConfig(heroClass, skill) {
    if (!skill) return null;
    const h = String(heroClass || skill.hero_id || "").toLowerCase();
    if (!h || h === "morkvarg") return null;

    const tm = String(skill.target_mode || skill.targetMode || "single").toLowerCase();
    if (tm === "self" || tm === "ally" || tm === "ranged" || tm === "projectile") return null;

    const rng = Number(skill.range ?? 85);
    if (rng > 105) return null;

    const animId = String(skill.animation_id || skill.animationId || skill.vfx_key || "").toLowerCase();
    if (EXCLUDED_ANIM_PREFIXES.some((p) => animId.startsWith(p))) return null;

    const txt = `${skill.name || skill.skillName || ""} ${skill.code || ""} ${animId}`;
    if (EXCLUDED_BEAST_OR_MAGIC_RE.test(txt)) return null;
    if (CASTER_MAGES.has(h)) return null;

    // A arma é decidida EXCLUSIVAMENTE pelo herói (nunca troca para adaga só pelo nome da skill)
    let weaponId = "weapon_steel_sword";
    let offhandId = "";
    let lengthPx = 38;
    let defaultMotion = "slash";

    if (h === "geralt") { weaponId = "weapon_aerondight"; lengthPx = 38; }
    else if (h === "ciri") { weaponId = "weapon_zireael"; lengthPx = 38; }
    else if (h.includes("olgierd") || h.includes("vlodimir")) { weaponId = "weapon_sabre_olgierd"; lengthPx = 38; }
    else if (h === "eskel" || h === "lambert" || h === "vesemir") { weaponId = "weapon_silver_sword"; lengthPx = 38; }
    else if (h === "cerys") { weaponId = "weapon_steel_sword"; offhandId = "weapon_shield"; lengthPx = 38; }
    else if (h === "zoltan" || h === "hjalmar") { weaponId = "weapon_axe"; lengthPx = 33; }
    else if (h === "syanna" || h === "letho") { weaponId = "weapon_dagger"; lengthPx = 27; defaultMotion = "thrust"; }
    else if (h === "iorveth" || h === "roche" || h === "vernon" || h === "dandelion") { weaponId = "weapon_curved_saber"; lengthPx = 38; }

    let motion = defaultMotion;
    if (THRUST_RE.test(txt)) motion = "thrust";
    else if (SPIN_RE.test(txt)) motion = "spin";
    else if (SLAM_RE.test(txt)) motion = "slam";

    return {
      enabled: true,
      weaponId,
      offhandId,
      motion,
      lengthPx,
      durationMs: motion === "slam" ? 240 : (motion === "spin" ? 240 : 220),
      arcEnabled: false,
      arcTint: "#ffffff",
      arcScale: 1.0,
      lungePx: motion === "thrust" ? 10 : 6,
      handOffsetX: 0,
      handOffsetY: 0,
      hitFlash: true
    };
  }

  function arcAlphaCurve(t) {
    if (t <= 0.10 || t >= 0.85) return 0;
    if (t <= 0.35) return 0.55 * ((t - 0.10) / 0.25);
    return 0.55 * (1 - (t - 0.35) / 0.50);
  }

  function normalizeConfig(raw = {}) {
    const c = raw && typeof raw === "object" ? raw : {};
    return {
      enabled: Boolean(c.enabled),
      weaponId: String(c.weaponId || "weapon_steel_sword"),
      offhandId: String(c.offhandId || ""),
      motion: ["slash", "thrust", "spin", "slam"].includes(c.motion) ? c.motion : "slash",
      lengthPx: Math.max(16, Math.min(64, Number(c.lengthPx || 38))),
      durationMs: Math.max(110, Math.min(400, Number(c.durationMs || 220))),
      arcEnabled: Boolean(c.arcEnabled),
      arcTint: String(c.arcTint || "#ffffff"),
      arcScale: Math.max(0.4, Math.min(2.0, Number(c.arcScale || 1.0))),
      lungePx: Math.max(0, Math.min(14, Number(c.lungePx ?? 6))),
      handOffsetX: Math.max(-25, Math.min(25, Math.round(Number(c.handOffsetX || 0)))),
      handOffsetY: Math.max(-25, Math.min(25, Math.round(Number(c.handOffsetY || 0)))),
      hitFlash: c.hitFlash !== false
    };
  }

  function normDeg180(deg) {
    let d = ((deg % 360) + 360) % 360;
    if (d > 180) d -= 360;
    return d;
  }

  function samplePose({ motion, facing = "down", progress = 0, config = {}, skipAfterimages = false } = {}) {
    const cfg = normalizeConfig(config);
    const m = ["slash", "thrust", "spin", "slam"].includes(motion || cfg.motion)
      ? (motion || cfg.motion)
      : "slash";
    const f = FACING_VECTORS[facing] ? facing : "down";
    const fv = FACING_VECTORS[f];
    const t = clamp01(progress);

    // Altura real da luva/cintura dos sprites chibi (cabeça ocupa metade superior de 60px)
    let handX = 0;
    let handY = -15 + cfg.handOffsetY;
    let behindHero = false;
    if (f === "right") {
      handX = 6 + cfg.handOffsetX;
      handY = -15 + cfg.handOffsetY;
    } else if (f === "left") {
      handX = -6 - cfg.handOffsetX;
      handY = -15 + cfg.handOffsetY;
    } else if (f === "down") {
      handX = -6 + cfg.handOffsetX;
      handY = -14 + cfg.handOffsetY;
    } else {
      handX = 7 + cfg.handOffsetX;
      handY = -20 + cfg.handOffsetY;
      behindHero = true;
    }

    let weaponAngleDeg = fv.baseDeg;
    const flipX = f === "left";
    let weaponAlpha = t >= 0.80 ? Math.max(0, 1 - (t - 0.80) / 0.20) : 1;

    let arcVisible = false;
    let arcAlpha = 0;
    let arcX = handX + fv.dx * (cfg.lengthPx * 0.42);
    let arcY = handY + fv.dy * (cfg.lengthPx * 0.42);
    let arcAngleDeg = fv.arcBaseDeg;
    let arcFlipX = f === "left";
    let arcScaleX = cfg.arcScale;
    let arcScaleY = cfg.arcScale;
    let arcBehind = behindHero;

    if (m === "slash") {
      // Chicotada 135° à frente do personagem: preparo curto (0..0.18), chicote (0.18..0.55), freio firme (0.55..1.0)
      const prepSpan = 16;
      let startAng = 22;
      let endAng = 157;
      if (f === "left") { startAng = -22; endAng = -157; }
      else if (f === "down") { startAng = 112; endAng = 248; }
      else if (f === "up") { startAng = -68; endAng = 68; }
      const dirSign = endAng >= startAng ? 1 : -1;
      const windupAng = startAng - dirSign * prepSpan;

      if (t < 0.18) {
        weaponAngleDeg = lerp(startAng, windupAng, easeOutCubic(t / 0.18));
      } else if (t < 0.55) {
        weaponAngleDeg = lerp(windupAng, endAng, easeOutQuart((t - 0.18) / 0.37));
      } else {
        weaponAngleDeg = lerp(endAng, endAng + dirSign * 4, easeOutCubic((t - 0.55) / 0.45));
      }

      if (cfg.arcEnabled && t >= 0.14 && t <= 0.84) {
        arcVisible = true;
        const localT = clamp01((t - 0.14) / 0.70);
        arcAlpha = arcAlphaCurve(t);
        if (f === "right") {
          arcAngleDeg = lerp(-12, 12, localT);
          arcFlipX = false;
          arcX = handX + cfg.lengthPx * 0.40;
          arcY = handY;
          arcBehind = false;
        } else if (f === "left") {
          arcAngleDeg = lerp(12, -12, localT);
          arcFlipX = true;
          arcX = handX - cfg.lengthPx * 0.40;
          arcY = handY;
          arcBehind = false;
        } else if (f === "down") {
          arcAngleDeg = 90 + lerp(-12, 12, localT);
          arcFlipX = false;
          arcX = handX;
          arcY = handY + cfg.lengthPx * 0.38;
          arcBehind = false;
        } else {
          arcAngleDeg = -90 + lerp(-12, 12, localT);
          arcFlipX = false;
          arcX = handX;
          arcY = handY - cfg.lengthPx * 0.40;
          arcBehind = true;
        }
      }
    } else if (m === "thrust") {
      // Estocada colada na luva: arma desloca só -2px..+5px da mão; corpo inteiro avança junto
      weaponAngleDeg = fv.baseDeg;
      let reach = 0;
      if (t < 0.18) {
        reach = lerp(0, -2, easeOutCubic(t / 0.18));
      } else if (t < 0.52) {
        reach = lerp(-2, 5, easeOutQuart((t - 0.18) / 0.34));
      } else {
        reach = lerp(5, 0, easeInOutCubic((t - 0.52) / 0.48));
      }
      handX += fv.dx * reach;
      handY += fv.dy * reach;
      if (cfg.arcEnabled && t >= 0.18 && t <= 0.78) {
        arcVisible = true;
        arcAlpha = arcAlphaCurve(t);
        arcScaleX = cfg.arcScale * 0.50;
        arcScaleY = cfg.arcScale * 1.05;
        arcAngleDeg = fv.arcBaseDeg;
        arcFlipX = f === "left";
        arcX = handX + fv.dx * (cfg.lengthPx * 0.52);
        arcY = handY + fv.dy * (cfg.lengthPx * 0.52);
        arcBehind = f === "up";
      }
    } else if (m === "spin") {
      const e = easeInOutCubic(t);
      const startDeg = fv.baseDeg - 90;
      weaponAngleDeg = startDeg + 360 * e;
      const rad = (weaponAngleDeg * Math.PI) / 180;
      const orbitR = 7;
      handX = Math.sin(rad) * orbitR + cfg.handOffsetX;
      handY = -15 + cfg.handOffsetY - Math.cos(rad) * (orbitR * 0.65);
      const nDeg = normDeg180(weaponAngleDeg);
      behindHero = Math.abs(nDeg) < 68;
      if (cfg.arcEnabled && t >= 0.10 && t <= 0.86) {
        arcVisible = true;
        arcAlpha = arcAlphaCurve(t);
        arcAngleDeg = weaponAngleDeg - 90;
        arcFlipX = false;
        arcX = handX + Math.sin(rad) * (cfg.lengthPx * 0.40);
        arcY = handY - Math.cos(rad) * (cfg.lengthPx * 0.34);
        arcBehind = behindHero;
      }
    } else if (m === "slam") {
      const raisedDeg = f === "left" ? -14 : (f === "right" ? 14 : 0);
      const smashDeg = f === "left" ? -118 : (f === "right" ? 118 : (f === "down" ? 185 : 0));
      if (t < 0.22) {
        const upE = easeOutCubic(t / 0.22);
        weaponAngleDeg = lerp(fv.baseDeg, raisedDeg, upE);
        handY -= lerp(0, 8, upE);
      } else if (t < 0.58) {
        const downE = easeOutQuart((t - 0.22) / 0.36);
        weaponAngleDeg = lerp(raisedDeg, smashDeg, downE);
        handX += fv.dx * lerp(0, 5, downE);
        handY -= lerp(8, -3, downE);
      } else {
        const holdE = easeOutCubic((t - 0.58) / 0.42);
        weaponAngleDeg = lerp(smashDeg, smashDeg + (f === "left" ? -3 : 3), holdE);
        handX += fv.dx * lerp(5, 2, holdE);
        handY += lerp(3, 1, holdE);
      }
      if (cfg.arcEnabled && t >= 0.35 && t <= 0.86) {
        arcVisible = true;
        const localT = clamp01((t - 0.35) / 0.51);
        arcAlpha = Math.sin(localT * Math.PI) * 0.55;
        if (f === "right") {
          arcAngleDeg = lerp(-12, 12, localT);
          arcFlipX = false;
          arcX = handX + cfg.lengthPx * 0.40;
          arcY = handY + 2;
          arcBehind = false;
        } else if (f === "left") {
          arcAngleDeg = lerp(12, -12, localT);
          arcFlipX = true;
          arcX = handX - cfg.lengthPx * 0.40;
          arcY = handY + 2;
          arcBehind = false;
        } else if (f === "down") {
          arcAngleDeg = 90 + lerp(-12, 12, localT);
          arcFlipX = false;
          arcX = handX;
          arcY = handY + cfg.lengthPx * 0.38;
          arcBehind = false;
        } else {
          arcAngleDeg = -90 + lerp(-12, 12, localT);
          arcFlipX = false;
          arcX = handX;
          arcY = handY - cfg.lengthPx * 0.40;
          arcBehind = true;
        }
      }
    }

    // Micro-lunge físico do herói (thrust usa >= 10px para levar arma + corpo juntos até o alvo)
    const effectiveLunge = m === "thrust" ? Math.max(10, cfg.lungePx) : cfg.lungePx;
    let lungeAmount = 0;
    if (effectiveLunge > 0) {
      if (t >= 0.14 && t <= 0.42) {
        lungeAmount = effectiveLunge * easeOutQuart((t - 0.14) / 0.28);
      } else if (t > 0.42 && t <= 0.90) {
        lungeAmount = effectiveLunge * (1 - easeInOutCubic((t - 0.42) / 0.48));
      }
    }
    const heroOffsetX = fv.dx * lungeAmount;
    const heroOffsetY = fv.dy * (lungeAmount * 0.85);

    // Micro-inclinação corporal durante o ápice (0.18..0.55) retornando a 0° no fim
    let bodyTiltDeg = 0;
    if (f === "right" || f === "left") {
      const tiltMax = f === "right" ? 6 : -6;
      if (t >= 0.18 && t < 0.36) {
        bodyTiltDeg = tiltMax * easeOutCubic((t - 0.18) / 0.18);
      } else if (t >= 0.36 && t <= 0.78) {
        bodyTiltDeg = tiltMax * (1 - easeInOutCubic((t - 0.36) / 0.42));
      }
    }

    // Escudo opcional na mão oposta
    const hasShield = Boolean(cfg.offhandId);
    let shieldAdvance = 0;
    if (t >= 0.18 && t <= 0.45) shieldAdvance = 3 * easeOutCubic((t - 0.18) / 0.27);
    else if (t > 0.45 && t <= 0.78) shieldAdvance = 3 * (1 - (t - 0.45) / 0.33);

    let offX = 0;
    let offY = -14 + cfg.handOffsetY;
    let offBehind = f === "up";
    if (f === "down") { offX = 7; offY = -14 + cfg.handOffsetY; }
    else if (f === "up") { offX = -7; offY = -19 + cfg.handOffsetY; offBehind = true; }
    else if (f === "left") { offX = 4; offY = -14 + cfg.handOffsetY; offBehind = true; }
    else { offX = -4; offY = -14 + cfg.handOffsetY; offBehind = true; }
    offX += fv.dx * shieldAdvance;
    offY += fv.dy * shieldAdvance;

    // 2 Afterimages da própria lâmina durante a chicotada (0.15..0.70) + rastro fino na ponta
    let afterimages = [];
    let bladeTrail = null;
    if (!skipAfterimages && t >= 0.15 && t <= 0.70) {
      const g1 = samplePose({ motion: m, facing: f, progress: Math.max(0, t - 0.06), config: cfg, skipAfterimages: true });
      const g2 = samplePose({ motion: m, facing: f, progress: Math.max(0, t - 0.12), config: cfg, skipAfterimages: true });
      const ghostTint = (cfg.arcTint && cfg.arcTint.toLowerCase() !== "#ffffff") ? cfg.arcTint : "";
      afterimages = [
        { handX: g2.handX, handY: g2.handY, heroOffsetX: g2.heroOffsetX, heroOffsetY: g2.heroOffsetY, weaponAngleDeg: g2.weaponAngleDeg, flipX: g2.flipX, behindHero: g2.behindHero, alpha: 0.18, tint: ghostTint },
        { handX: g1.handX, handY: g1.handY, heroOffsetX: g1.heroOffsetX, heroOffsetY: g1.heroOffsetY, weaponAngleDeg: g1.weaponAngleDeg, flipX: g1.flipX, behindHero: g1.behindHero, alpha: 0.35, tint: ghostTint }
      ];
      if (m === "slash" || m === "slam" || m === "spin") {
        // Ângulo da ponta da arma no sistema padrão (0 = direita, +90 = baixo, -90 = cima)
        const toCanvasRad = (wDeg) => ((wDeg - 90) * Math.PI) / 180;
        const aNow = toCanvasRad(weaponAngleDeg);
        const aPrev = toCanvasRad(g2.weaponAngleDeg);
        const trailRadius = cfg.lengthPx * 0.78;
        const fadeOut = t > 0.50 ? Math.max(0, 1 - (t - 0.50) / 0.20) : Math.min(1, (t - 0.15) / 0.10);
        bladeTrail = {
          cx: handX,
          cy: handY,
          radius: trailRadius,
          startRad: aPrev,
          endRad: aNow,
          anticlockwise: weaponAngleDeg < g2.weaponAngleDeg,
          alpha: 0.72 * fadeOut,
          color: (cfg.arcTint && cfg.arcTint.toLowerCase() !== "#ffffff") ? cfg.arcTint : "#eef6ff",
          behindHero
        };
      }
    }

    return {
      handX,
      handY,
      weaponAngleDeg,
      weaponAlpha,
      flipX,
      behindHero,
      heroOffsetX,
      heroOffsetY,
      bodyTiltDeg,
      isHitWindow: t >= 0.36 && t <= 0.52,
      afterimages,
      bladeTrail,
      arc: {
        visible: arcVisible,
        x: arcX,
        y: arcY,
        angleDeg: arcAngleDeg,
        scaleX: arcScaleX,
        scaleY: arcScaleY,
        alpha: arcAlpha,
        flipX: arcFlipX,
        behindHero: arcBehind
      },
      offhand: {
        visible: hasShield,
        x: offX,
        y: offY,
        angleDeg: 0,
        flipX,
        behindHero: offBehind
      }
    };
  }

  function hexToInt(hex) {
    const clean = String(hex || "#ffffff").replace("#", "");
    const n = parseInt(clean, 16);
    return Number.isFinite(n) ? n : 0xffffff;
  }

  function drawSpriteCanvas2D(c, img, worldX, worldY, angleDeg, targetLen, pivotY, flipX, alpha = 1, tintHex = "", scaleX = 1, scaleY = 1) {
    if (!img || !img.complete || img.naturalWidth <= 0 || alpha <= 0.01) return;
    const natW = img.naturalWidth;
    const natH = img.naturalHeight;
    const baseScale = targetLen / Math.max(1, natH);
    const drawW = natW * baseScale * scaleX;
    const drawH = natH * baseScale * scaleY;
    c.save();
    c.globalAlpha = alpha;
    c.translate(worldX, worldY);
    c.rotate((angleDeg * Math.PI) / 180);
    if (flipX) c.scale(-1, 1);
    c.drawImage(img, -drawW * 0.5, -drawH * pivotY, drawW, drawH);
    if (tintHex && tintHex.toLowerCase() !== "#ffffff") {
      c.globalCompositeOperation = "source-atop";
      c.fillStyle = tintHex;
      c.globalAlpha = alpha * 0.65;
      c.fillRect(-drawW * 0.5, -drawH * pivotY, drawW, drawH);
    }
    c.restore();
  }

  function drawCanvas2DLayer(c, layer, { heroX, heroY, facing, progress, config, weaponImg, offhandImg, arcImg, weaponMeta, offhandMeta }) {
    const cfg = normalizeConfig(config);
    const pose = samplePose({ motion: cfg.motion, facing, progress, config: cfg });
    const wantBehind = layer === "behind";
    const ox = heroX + pose.heroOffsetX;
    const oy = heroY + pose.heroOffsetY;
    const wPy = Number(weaponMeta?.pivotY ?? 0.84);

    if (pose.offhand.visible && offhandImg && pose.offhand.behindHero === wantBehind) {
      const sLen = Number(offhandMeta?.targetLength || 18);
      const sPy = Number(offhandMeta?.pivotY ?? 0.5);
      drawSpriteCanvas2D(c, offhandImg, ox + pose.offhand.x, oy + pose.offhand.y, pose.offhand.angleDeg, sLen, sPy, pose.offhand.flipX, pose.weaponAlpha);
    }

    if (weaponImg && Array.isArray(pose.afterimages)) {
      for (const gh of pose.afterimages) {
        if (gh.behindHero !== wantBehind) continue;
        drawSpriteCanvas2D(
          c, weaponImg,
          heroX + gh.heroOffsetX + gh.handX,
          heroY + gh.heroOffsetY + gh.handY,
          gh.weaponAngleDeg, cfg.lengthPx, wPy, gh.flipX, gh.alpha, gh.tint
        );
      }
    }

    if (weaponImg && pose.behindHero === wantBehind) {
      drawSpriteCanvas2D(c, weaponImg, ox + pose.handX, oy + pose.handY, pose.weaponAngleDeg, cfg.lengthPx, wPy, pose.flipX, pose.weaponAlpha);
    }

    if (pose.bladeTrail && pose.bladeTrail.behindHero === wantBehind && pose.bladeTrail.alpha > 0.02) {
      const bt = pose.bladeTrail;
      c.save();
      c.globalAlpha = bt.alpha;
      c.strokeStyle = bt.color || "#eef6ff";
      c.lineWidth = 4.5;
      c.lineCap = "round";
      c.beginPath();
      c.arc(ox + bt.cx, oy + bt.cy, bt.radius, bt.startRad, bt.endRad, bt.anticlockwise);
      c.stroke();
      c.restore();
    }

    if (pose.arc.visible && arcImg && pose.arc.behindHero === wantBehind) {
      const aLen = cfg.lengthPx * 0.78;
      drawSpriteCanvas2D(
        c, arcImg,
        ox + pose.arc.x, oy + pose.arc.y,
        pose.arc.angleDeg, aLen, 0.5,
        pose.arc.flipX, pose.arc.alpha, cfg.arcTint,
        pose.arc.scaleX, pose.arc.scaleY
      );
    }
    return pose;
  }

  function playPhaser(scene, { casterSprite, targetSprite = null, facing = "down", config = {}, manifest = {} } = {}) {
    if (!scene || !scene.add || !casterSprite || !casterSprite.active) return;
    const cfg = normalizeConfig(config);
    if (!cfg.enabled) return;

    const wKey = cfg.weaponId;
    if (!scene.textures.exists(wKey)) return;

    const wMeta = manifest[wKey] || { targetLength: 38, pivotY: 0.84 };
    const offMeta = cfg.offhandId ? (manifest[cfg.offhandId] || { targetLength: 22, pivotY: 0.5 }) : null;

    const wTex = scene.textures.get(wKey).getSourceImage();
    const wNatH = Math.max(1, wTex?.naturalHeight || wTex?.height || 128);
    const wScale = cfg.lengthPx / wNatH;
    const wPivotY = Number(wMeta.pivotY ?? 0.84);

    const trailGfx = scene.add.graphics().setDepth(casterSprite.depth + 2);

    const ghostSprites = [0, 1].map(() => {
      const gs = scene.add.sprite(casterSprite.x, casterSprite.y - 15, wKey)
        .setOrigin(0.5, wPivotY)
        .setScale(wScale)
        .setVisible(false)
        .setDepth(casterSprite.depth + 1);
      if (cfg.arcTint && cfg.arcTint.toLowerCase() !== "#ffffff") {
        gs.setTint(hexToInt(cfg.arcTint));
      }
      return gs;
    });

    const weaponSprite = scene.add.sprite(casterSprite.x, casterSprite.y - 15, wKey)
      .setOrigin(0.5, wPivotY)
      .setScale(wScale)
      .setDepth(casterSprite.depth + 2);

    let offhandSprite = null;
    if (cfg.offhandId && scene.textures.exists(cfg.offhandId)) {
      const oTex = scene.textures.get(cfg.offhandId).getSourceImage();
      const oNatH = Math.max(1, oTex?.naturalHeight || oTex?.height || 128);
      const oScale = Number(offMeta?.targetLength || 18) / oNatH;
      offhandSprite = scene.add.sprite(casterSprite.x, casterSprite.y - 15, cfg.offhandId)
        .setOrigin(0.5, Number(offMeta?.pivotY ?? 0.5))
        .setScale(oScale)
        .setDepth(casterSprite.depth + 1);
    }

    let arcSprite = null;
    if (cfg.arcEnabled && scene.textures.exists("vfx_slash_arc")) {
      const aTex = scene.textures.get("vfx_slash_arc").getSourceImage();
      const aNatH = Math.max(1, aTex?.naturalHeight || aTex?.height || 128);
      const aBaseScale = (cfg.lengthPx * 0.78) / aNatH;
      arcSprite = scene.add.sprite(casterSprite.x, casterSprite.y - 15, "vfx_slash_arc")
        .setOrigin(0.5, 0.5)
        .setScale(aBaseScale)
        .setVisible(false)
        .setDepth(casterSprite.depth + 3);
      arcSprite._baseScale = aBaseScale;
      if (cfg.arcTint && cfg.arcTint.toLowerCase() !== "#ffffff") {
        arcSprite.setTint(hexToInt(cfg.arcTint));
      }
    }

    let appliedOx = 0;
    let appliedOy = 0;
    let hitFlashed = false;
    const state = { p: 0 };

    const applyDelta = (newOx, newOy) => {
      if (!casterSprite || !casterSprite.active) return;
      casterSprite.x += (newOx - appliedOx);
      casterSprite.y += (newOy - appliedOy);
      appliedOx = newOx;
      appliedOy = newOy;
    };

    const cleanup = () => {
      applyDelta(0, 0);
      if (casterSprite && casterSprite.active) casterSprite.setAngle(0);
      if (trailGfx && trailGfx.scene) trailGfx.destroy();
      for (const gs of ghostSprites) {
        if (gs && gs.scene) gs.destroy();
      }
      if (weaponSprite && weaponSprite.scene) weaponSprite.destroy();
      if (offhandSprite && offhandSprite.scene) offhandSprite.destroy();
      if (arcSprite && arcSprite.scene) arcSprite.destroy();
    };

    scene.tweens.add({
      targets: state,
      p: 1,
      duration: cfg.durationMs,
      ease: "Linear",
      onUpdate: () => {
        if (!casterSprite || !casterSprite.active) {
          cleanup();
          return;
        }
        const pose = samplePose({ motion: cfg.motion, facing, progress: state.p, config: cfg });
        applyDelta(pose.heroOffsetX, pose.heroOffsetY);
        casterSprite.setAngle(pose.bodyTiltDeg || 0);

        const baseX = casterSprite.x;
        const baseY = casterSprite.y;
        const unlungedX = baseX - pose.heroOffsetX;
        const unlungedY = baseY - pose.heroOffsetY;
        const baseDepth = casterSprite.depth || 10;

        for (let gi = 0; gi < ghostSprites.length; gi++) {
          const gs = ghostSprites[gi];
          const gh = pose.afterimages?.[gi];
          if (gs && gs.scene) {
            if (gh) {
              gs.setVisible(true);
              gs.setPosition(unlungedX + gh.heroOffsetX + gh.handX, unlungedY + gh.heroOffsetY + gh.handY);
              gs.setAngle(gh.weaponAngleDeg);
              gs.setFlipX(gh.flipX);
              gs.setAlpha(gh.alpha);
              gs.setDepth(gh.behindHero ? baseDepth - 2 : baseDepth + 1);
            } else {
              gs.setVisible(false);
            }
          }
        }

        if (weaponSprite && weaponSprite.scene) {
          weaponSprite.setPosition(baseX + pose.handX, baseY + pose.handY);
          weaponSprite.setAngle(pose.weaponAngleDeg);
          weaponSprite.setFlipX(pose.flipX);
          weaponSprite.setAlpha(pose.weaponAlpha);
          weaponSprite.setDepth(pose.behindHero ? baseDepth - 1 : baseDepth + 2);
        }

        if (trailGfx && trailGfx.scene) {
          trailGfx.clear();
          const bt = pose.bladeTrail;
          if (bt && bt.alpha > 0.02) {
            trailGfx.lineStyle(4.5, hexToInt(bt.color || "#eef6ff"), bt.alpha);
            trailGfx.beginPath();
            trailGfx.arc(baseX + bt.cx, baseY + bt.cy, bt.radius, bt.startRad, bt.endRad, bt.anticlockwise);
            trailGfx.strokePath();
            trailGfx.setDepth(bt.behindHero ? baseDepth - 1 : baseDepth + 2);
          }
        }

        if (offhandSprite && offhandSprite.scene) {
          offhandSprite.setPosition(baseX + pose.offhand.x, baseY + pose.offhand.y);
          offhandSprite.setAngle(pose.offhand.angleDeg);
          offhandSprite.setFlipX(pose.offhand.flipX);
          offhandSprite.setAlpha(pose.weaponAlpha);
          offhandSprite.setDepth(pose.offhand.behindHero ? baseDepth - 1 : baseDepth + 1);
        }

        if (arcSprite && arcSprite.scene) {
          if (pose.arc.visible) {
            arcSprite.setVisible(true);
            arcSprite.setPosition(baseX + pose.arc.x, baseY + pose.arc.y);
            arcSprite.setAngle(pose.arc.angleDeg);
            arcSprite.setFlipX(pose.arc.flipX);
            arcSprite.setAlpha(pose.arc.alpha);
            arcSprite.setScale(arcSprite._baseScale * pose.arc.scaleX, arcSprite._baseScale * pose.arc.scaleY);
            arcSprite.setDepth(pose.arc.behindHero ? baseDepth - 1 : baseDepth + 3);
          } else {
            arcSprite.setVisible(false);
          }
        }

        if (cfg.hitFlash && !hitFlashed && state.p >= 0.36 && targetSprite && targetSprite.active) {
          hitFlashed = true;
          try {
            targetSprite.setTintFill(0xffffff);
            scene.time.delayedCall(70, () => {
              if (targetSprite && targetSprite.active) targetSprite.clearTint();
            });
            const shakeDir = (FACING_VECTORS[facing] || FACING_VECTORS.down);
            scene.tweens.add({
              targets: targetSprite,
              x: targetSprite.x + shakeDir.dx * 3,
              y: targetSprite.y + shakeDir.dy * 3,
              duration: 38,
              yoyo: true,
              ease: "Quad.easeOut"
            });
          } catch (_) {}
        }
      },
      onComplete: cleanup
    });
  }

  globalScope.MeleeWeaponAnimator = {
    getAutoConfig,
    normalizeConfig,
    samplePose,
    drawCanvas2DLayer,
    playPhaser
  };
})(typeof window !== "undefined" ? window : globalThis);
