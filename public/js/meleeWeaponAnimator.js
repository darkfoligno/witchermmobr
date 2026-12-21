/**
 * Motor Híbrido de Ataque Melee 60 FPS (Arma Estática + Animação por Código + Game Feel)
 * Compartilhado 1:1 entre o Editor de VFX (Canvas 2D) e o Jogo Real (Phaser 3).
 */
(function (globalScope) {
  "use strict";

  const clamp01 = (t) => Math.max(0, Math.min(1, Number(t) || 0));
  const lerp = (a, b, t) => a + (b - a) * t;

  const easeOutCubic = (t) => 1 - Math.pow(1 - clamp01(t), 3);
  const easeInOutCubic = (t) => {
    const x = clamp01(t);
    return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  };
  const easeInOutBack = (t) => {
    const x = clamp01(t);
    const c1 = 1.70158;
    const c2 = c1 * 1.525;
    return x < 0.5
      ? (Math.pow(2 * x, 2) * ((c2 + 1) * 2 * x - c2)) / 2
      : (Math.pow(2 * x - 2, 2) * ((c2 + 1) * (x * 2 - 2) + c2) + 2) / 2;
  };

  const FACING_VECTORS = {
    down:  { dx: 0,  dy: 1,  baseDeg: 180, arcBaseDeg: 90 },
    up:    { dx: 0,  dy: -1, baseDeg: 0,   arcBaseDeg: -90 },
    left:  { dx: -1, dy: 0,  baseDeg: -90, arcBaseDeg: 0 },
    right: { dx: 1,  dy: 0,  baseDeg: 90,  arcBaseDeg: 0 }
  };

  function arcAlphaCurve(t) {
    if (t <= 0.08 || t >= 0.88) return 0;
    if (t <= 0.35) return 0.92 * ((t - 0.08) / 0.27);
    return 0.92 * (1 - (t - 0.35) / 0.53);
  }

  function normalizeConfig(raw = {}) {
    const c = raw && typeof raw === "object" ? raw : {};
    return {
      enabled: Boolean(c.enabled),
      weaponId: String(c.weaponId || "weapon_steel_sword"),
      offhandId: String(c.offhandId || ""),
      motion: ["slash", "thrust", "spin", "slam"].includes(c.motion) ? c.motion : "slash",
      lengthPx: Math.max(18, Math.min(96, Number(c.lengthPx || 46))),
      durationMs: Math.max(120, Math.min(500, Number(c.durationMs || 200))),
      arcEnabled: c.arcEnabled !== false,
      arcTint: String(c.arcTint || "#ffffff"),
      arcScale: Math.max(0.4, Math.min(2.2, Number(c.arcScale || 1.0))),
      lungePx: Math.max(0, Math.min(18, Number(c.lungePx ?? 6))),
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

  function samplePose({ motion, facing = "down", progress = 0, config = {} } = {}) {
    const cfg = normalizeConfig(config);
    const m = ["slash", "thrust", "spin", "slam"].includes(motion || cfg.motion)
      ? (motion || cfg.motion)
      : "slash";
    const f = FACING_VECTORS[facing] ? facing : "down";
    const fv = FACING_VECTORS[f];
    const t = clamp01(progress);

    const torsoY = -24 + cfg.handOffsetY;
    let handX = 0;
    let handY = torsoY;
    if (f === "down") {
      handX = 6 + cfg.handOffsetX;
      handY = torsoY + 3;
    } else if (f === "up") {
      handX = -6 - cfg.handOffsetX;
      handY = torsoY - 3;
    } else if (f === "left") {
      handX = -6 - cfg.handOffsetX;
      handY = torsoY + 1;
    } else {
      handX = 6 + cfg.handOffsetX;
      handY = torsoY + 1;
    }

    let weaponAngleDeg = fv.baseDeg;
    const flipX = f === "left";
    let behindHero = f === "up";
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
      const e = easeInOutBack(t);
      if (f === "right") {
        weaponAngleDeg = lerp(15, 165, e);
      } else if (f === "left") {
        weaponAngleDeg = lerp(-15, -165, e);
      } else if (f === "down") {
        weaponAngleDeg = lerp(105, 255, e);
      } else {
        weaponAngleDeg = lerp(-75, 75, e);
        behindHero = true;
      }
      if (cfg.arcEnabled && t >= 0.10 && t <= 0.88) {
        arcVisible = true;
        const localT = clamp01((t - 0.10) / 0.78);
        arcAlpha = arcAlphaCurve(t);
        if (f === "right") {
          arcAngleDeg = lerp(-12, 12, localT);
          arcFlipX = false;
          arcX = handX + cfg.lengthPx * 0.42;
          arcY = handY;
          arcBehind = false;
        } else if (f === "left") {
          arcAngleDeg = lerp(12, -12, localT);
          arcFlipX = true;
          arcX = handX - cfg.lengthPx * 0.42;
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
          arcY = handY - cfg.lengthPx * 0.42;
          arcBehind = true;
        }
      }
    } else if (m === "thrust") {
      weaponAngleDeg = fv.baseDeg;
      let reach = 0;
      if (t < 0.20) {
        reach = lerp(0, -5, easeOutCubic(t / 0.20));
      } else if (t < 0.55) {
        reach = lerp(-5, 18, easeOutCubic((t - 0.20) / 0.35));
      } else {
        reach = lerp(18, 0, easeInOutCubic((t - 0.55) / 0.45));
      }
      handX += fv.dx * reach;
      handY += fv.dy * reach;
      if (cfg.arcEnabled && t >= 0.18 && t <= 0.80) {
        arcVisible = true;
        arcAlpha = arcAlphaCurve(t);
        arcScaleX = cfg.arcScale * 0.55;
        arcScaleY = cfg.arcScale * 1.10;
        arcAngleDeg = fv.arcBaseDeg;
        arcFlipX = f === "left";
        arcX = handX + fv.dx * (cfg.lengthPx * 0.55);
        arcY = handY + fv.dy * (cfg.lengthPx * 0.55);
        arcBehind = f === "up";
      }
    } else if (m === "spin") {
      const e = easeInOutCubic(t);
      const startDeg = fv.baseDeg - 90;
      weaponAngleDeg = startDeg + 360 * e;
      const rad = (weaponAngleDeg * Math.PI) / 180;
      const orbitR = 9;
      handX = Math.sin(rad) * orbitR;
      handY = torsoY - Math.cos(rad) * (orbitR * 0.65);
      const nDeg = normDeg180(weaponAngleDeg);
      behindHero = Math.abs(nDeg) < 68;
      if (cfg.arcEnabled && t >= 0.08 && t <= 0.90) {
        arcVisible = true;
        arcAlpha = arcAlphaCurve(t);
        // Compensa os 90° de diferença entre a textura vertical da arma e o arco apontando para a direita
        arcAngleDeg = weaponAngleDeg - 90;
        arcFlipX = false;
        arcX = handX + Math.sin(rad) * (cfg.lengthPx * 0.42);
        arcY = handY - Math.cos(rad) * (cfg.lengthPx * 0.36);
        arcBehind = behindHero;
      }
    } else if (m === "slam") {
      if (t < 0.35) {
        const upE = easeOutCubic(t / 0.35);
        const raisedDeg = f === "left" ? -15 : (f === "right" ? 15 : 0);
        weaponAngleDeg = lerp(fv.baseDeg, raisedDeg, upE);
        handY = torsoY - lerp(0, 12, upE);
        behindHero = f === "up";
      } else if (t < 0.72) {
        const downE = easeOutCubic((t - 0.35) / 0.37);
        const raisedDeg = f === "left" ? -15 : (f === "right" ? 15 : 0);
        const smashDeg = f === "left" ? -115 : (f === "right" ? 115 : (f === "down" ? 185 : 0));
        weaponAngleDeg = lerp(raisedDeg, smashDeg, downE);
        handX += fv.dx * lerp(0, 10, downE);
        handY = torsoY - lerp(12, -5, downE);
        behindHero = f === "up";
      } else {
        const holdE = easeInOutCubic((t - 0.72) / 0.28);
        const smashDeg = f === "left" ? -115 : (f === "right" ? 115 : (f === "down" ? 185 : 0));
        weaponAngleDeg = lerp(smashDeg, fv.baseDeg, holdE * 0.45);
        handX += fv.dx * lerp(10, 0, holdE);
        handY = torsoY + lerp(5, 0, holdE);
        behindHero = f === "up";
      }
      if (cfg.arcEnabled && t >= 0.40 && t <= 0.90) {
        arcVisible = true;
        const localT = clamp01((t - 0.40) / 0.50);
        arcAlpha = Math.sin(localT * Math.PI) * 0.95;
        arcScaleX = cfg.arcScale * 1.12;
        arcScaleY = cfg.arcScale * 1.05;
        if (f === "right") {
          arcAngleDeg = lerp(-12, 12, localT);
          arcFlipX = false;
          arcX = handX + cfg.lengthPx * 0.42;
          arcY = handY + 4;
          arcBehind = false;
        } else if (f === "left") {
          arcAngleDeg = lerp(12, -12, localT);
          arcFlipX = true;
          arcX = handX - cfg.lengthPx * 0.42;
          arcY = handY + 4;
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
          arcY = handY - cfg.lengthPx * 0.42;
          arcBehind = true;
        }
      }
    }

    // Micro-lunge físico do herói no ápice (0.25..0.55)
    let lungeAmount = 0;
    if (cfg.lungePx > 0) {
      if (t >= 0.15 && t <= 0.40) {
        lungeAmount = cfg.lungePx * easeOutCubic((t - 0.15) / 0.25);
      } else if (t > 0.40 && t <= 0.85) {
        lungeAmount = cfg.lungePx * (1 - easeInOutCubic((t - 0.40) / 0.45));
      }
    }
    const heroOffsetX = fv.dx * lungeAmount;
    const heroOffsetY = fv.dy * (lungeAmount * 0.85);

    // Escudo opcional na mão oposta
    const hasShield = Boolean(cfg.offhandId);
    let shieldAdvance = 0;
    if (t >= 0.20 && t <= 0.45) shieldAdvance = 4 * easeOutCubic((t - 0.20) / 0.25);
    else if (t > 0.45 && t <= 0.75) shieldAdvance = 4 * (1 - (t - 0.45) / 0.30);

    let offX = 0;
    let offY = torsoY + 3;
    let offBehind = f === "up";
    if (f === "down") { offX = -10; offY = torsoY + 4; }
    else if (f === "up") { offX = 10; offY = torsoY - 2; offBehind = true; }
    else if (f === "left") { offX = 5; offY = torsoY + 3; offBehind = true; }
    else { offX = -5; offY = torsoY + 3; offBehind = true; }
    offX += fv.dx * shieldAdvance;
    offY += fv.dy * shieldAdvance;

    return {
      handX,
      handY,
      weaponAngleDeg,
      flipX,
      behindHero,
      heroOffsetX,
      heroOffsetY,
      isHitWindow: t >= 0.40 && t <= 0.52,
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
    if (!img || !img.complete || img.naturalWidth <= 0) return;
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

  function drawCanvas2DLayer(c, layer, { heroX, heroY, facing, progress, config, weaponImg, offhandImg, arcImg, weaponMeta, offhandMeta, arcMeta }) {
    const cfg = normalizeConfig(config);
    const pose = samplePose({ motion: cfg.motion, facing, progress, config: cfg });
    const wantBehind = layer === "behind";
    const ox = heroX + pose.heroOffsetX;
    const oy = heroY + pose.heroOffsetY;

    if (pose.offhand.visible && offhandImg && pose.offhand.behindHero === wantBehind) {
      const sLen = Number(offhandMeta?.targetLength || 26);
      const sPy = Number(offhandMeta?.pivotY ?? 0.5);
      drawSpriteCanvas2D(c, offhandImg, ox + pose.offhand.x, oy + pose.offhand.y, pose.offhand.angleDeg, sLen, sPy, pose.offhand.flipX, 1);
    }

    if (weaponImg && pose.behindHero === wantBehind) {
      const wPy = Number(weaponMeta?.pivotY ?? 0.84);
      drawSpriteCanvas2D(c, weaponImg, ox + pose.handX, oy + pose.handY, pose.weaponAngleDeg, cfg.lengthPx, wPy, pose.flipX, 1);
    }

    if (pose.arc.visible && arcImg && pose.arc.behindHero === wantBehind) {
      const aLen = cfg.lengthPx * 1.12;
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

    const wMeta = manifest[wKey] || { targetLength: 46, pivotY: 0.84 };
    const offMeta = cfg.offhandId ? (manifest[cfg.offhandId] || { targetLength: 26, pivotY: 0.5 }) : null;
    const arcMeta = manifest.vfx_slash_arc || { targetLength: 64, pivotY: 0.5 };

    const wTex = scene.textures.get(wKey).getSourceImage();
    const wNatH = Math.max(1, wTex?.naturalHeight || wTex?.height || 128);
    const wScale = cfg.lengthPx / wNatH;

    const weaponSprite = scene.add.sprite(casterSprite.x, casterSprite.y - 24, wKey)
      .setOrigin(0.5, Number(wMeta.pivotY ?? 0.84))
      .setScale(wScale)
      .setDepth(casterSprite.depth + 2);

    let offhandSprite = null;
    if (cfg.offhandId && scene.textures.exists(cfg.offhandId)) {
      const oTex = scene.textures.get(cfg.offhandId).getSourceImage();
      const oNatH = Math.max(1, oTex?.naturalHeight || oTex?.height || 128);
      const oScale = Number(offMeta?.targetLength || 26) / oNatH;
      offhandSprite = scene.add.sprite(casterSprite.x, casterSprite.y - 24, cfg.offhandId)
        .setOrigin(0.5, Number(offMeta?.pivotY ?? 0.5))
        .setScale(oScale)
        .setDepth(casterSprite.depth + 1);
    }

    let arcSprite = null;
    if (cfg.arcEnabled && scene.textures.exists("vfx_slash_arc")) {
      const aTex = scene.textures.get("vfx_slash_arc").getSourceImage();
      const aNatH = Math.max(1, aTex?.naturalHeight || aTex?.height || 128);
      const aBaseScale = (cfg.lengthPx * 1.12) / aNatH;
      arcSprite = scene.add.sprite(casterSprite.x, casterSprite.y - 24, "vfx_slash_arc")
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

        const baseX = casterSprite.x;
        const baseY = casterSprite.y;
        const baseDepth = casterSprite.depth || 10;

        if (weaponSprite && weaponSprite.scene) {
          weaponSprite.setPosition(baseX + pose.handX, baseY + pose.handY);
          weaponSprite.setAngle(pose.weaponAngleDeg);
          weaponSprite.setFlipX(pose.flipX);
          weaponSprite.setDepth(pose.behindHero ? baseDepth - 1 : baseDepth + 2);
        }

        if (offhandSprite && offhandSprite.scene) {
          offhandSprite.setPosition(baseX + pose.offhand.x, baseY + pose.offhand.y);
          offhandSprite.setAngle(pose.offhand.angleDeg);
          offhandSprite.setFlipX(pose.offhand.flipX);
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

        if (cfg.hitFlash && !hitFlashed && state.p >= 0.42 && targetSprite && targetSprite.active) {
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
    normalizeConfig,
    samplePose,
    drawCanvas2DLayer,
    playPhaser
  };
})(typeof window !== "undefined" ? window : globalThis);
