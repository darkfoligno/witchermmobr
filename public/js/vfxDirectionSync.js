(function (global) {
  "use strict";

  const VALID_DIRS = ["down", "left", "right", "up"];
  const SHEET_4X4_ROW = { down: 0, left: 1, right: 2, up: 3 };
  const DIR_BASE_ANGLE = { right: 0, down: 90, left: 180, up: -90 };

  function normDir(d, fallback = "down") {
    const s = String(d || fallback).toLowerCase();
    return VALID_DIRS.includes(s) ? s : fallback;
  }

  function normAngle(deg) {
    let a = Math.round(Number(deg) || 0);
    while (a > 180) a -= 360;
    while (a < -180) a += 360;
    return a;
  }

  function deltaRot(nativeFacing, targetFacing) {
    const n = normDir(nativeFacing, "right");
    const t = normDir(targetFacing, "right");
    return normAngle(DIR_BASE_ANGLE[t] - DIR_BASE_ANGLE[n]);
  }

  /**
   * Transformacao Direta: Espaco Local do Heroi -> Espaco de Tela/Mundo (relativo aos pes do heroi).
   */
  function localToWorld(facing, params = {}) {
    const dir = normDir(facing, "down");
    const nativeFacing = normDir(params.nativeFacing || "right", "right");
    const leftMirrorMode = params.leftMirrorMode === "rotate180" ? "rotate180" : "flipX";
    const forward = Number.isFinite(Number(params.forward)) ? Number(params.forward) : 24;
    const side = Number.isFinite(Number(params.side)) ? Number(params.side) : 0;
    const torsoY = Number.isFinite(Number(params.torsoY)) ? Number(params.torsoY) : -26;
    const perspectiveY = Math.max(0.5, Math.min(1.2, Number(params.perspectiveY ?? 0.85) || 0.85));
    const angle = Number.isFinite(Number(params.angle)) ? Number(params.angle) : 0;

    if (dir === "right") {
      return {
        offsetX: Math.round(forward),
        offsetY: Math.round(torsoY + side),
        rotation: normAngle(deltaRot(nativeFacing, "right") + angle),
        flipX: false,
        flipY: false,
        behindHero: false
      };
    }

    if (dir === "left") {
      if (leftMirrorMode === "rotate180") {
        return {
          offsetX: Math.round(-forward),
          offsetY: Math.round(torsoY + side),
          rotation: normAngle(deltaRot(nativeFacing, "left") + angle),
          flipX: false,
          flipY: false,
          behindHero: false
        };
      }
      const rightRot = normAngle(deltaRot(nativeFacing, "right") + angle);
      return {
        offsetX: Math.round(-forward),
        offsetY: Math.round(torsoY + side),
        rotation: normAngle(-rightRot),
        flipX: true,
        flipY: false,
        behindHero: false
      };
    }

    if (dir === "down") {
      return {
        offsetX: Math.round(-side),
        offsetY: Math.round(torsoY + forward * perspectiveY),
        rotation: normAngle(deltaRot(nativeFacing, "down") + angle),
        flipX: false,
        flipY: false,
        behindHero: false
      };
    }

    // up
    return {
      offsetX: Math.round(side),
      offsetY: Math.round(torsoY - forward * perspectiveY),
      rotation: normAngle(deltaRot(nativeFacing, "up") + angle),
      flipX: false,
      flipY: false,
      behindHero: true
    };
  }

  /**
   * Transformacao Inversa: Espaco de Tela/Mundo -> Espaco Local Canonico do Heroi.
   * Permite arrastar/girar o gizmo em qualquer uma das 4 direcoes sem vazar estado.
   */
  function worldToLocal(facing, world = {}, params = {}) {
    const dir = normDir(facing, "down");
    const nativeFacing = normDir(params.nativeFacing || "right", "right");
    const leftMirrorMode = params.leftMirrorMode === "rotate180" ? "rotate180" : "flipX";
    const torsoY = Number.isFinite(Number(params.torsoY)) ? Number(params.torsoY) : -26;
    const perspectiveY = Math.max(0.5, Math.min(1.2, Number(params.perspectiveY ?? 0.85) || 0.85));

    const ox = Number(world.offsetX || 0);
    const oy = Number(world.offsetY || 0);
    const rot = Number(world.rotation || 0);

    let forward = 24;
    let side = 0;
    let angle = 0;

    if (dir === "right") {
      forward = ox;
      side = oy - torsoY;
      angle = normAngle(rot - deltaRot(nativeFacing, "right"));
    } else if (dir === "left") {
      forward = -ox;
      side = oy - torsoY;
      if (leftMirrorMode === "rotate180") {
        angle = normAngle(rot - deltaRot(nativeFacing, "left"));
      } else {
        angle = normAngle(-rot - deltaRot(nativeFacing, "right"));
      }
    } else if (dir === "down") {
      forward = (oy - torsoY) / perspectiveY;
      side = -ox;
      angle = normAngle(rot - deltaRot(nativeFacing, "down"));
    } else {
      forward = -(oy - torsoY) / perspectiveY;
      side = ox;
      angle = normAngle(rot - deltaRot(nativeFacing, "up"));
    }

    return {
      forward: Math.round(forward),
      side: Math.round(side),
      angle
    };
  }

  function resolve({ override, manifestEntry, facing, originMode } = {}) {
    const ov = (override && typeof override === "object") ? override : {};
    const meta = (manifestEntry && typeof manifestEntry === "object") ? manifestEntry : {};
    const dir = normDir(facing, "down");
    const mode = ["none", "auto4", "sheet4x4"].includes(ov.directionalMode) ? ov.directionalMode : "none";
    const oMode = String(originMode || ov.originMode || meta.defaultOriginMode || "target").toLowerCase();

    const totalFrames = Math.max(1, Number(meta.frames || meta.frame_count || ((meta.cols || 4) * (meta.rows || 4)) || 1));
    let startFrame = Math.max(0, Number(ov.startFrame ?? meta.startFrame ?? 0));
    let endFrame = Math.max(startFrame, Number(ov.endFrame ?? meta.endFrame ?? (totalFrames - 1)));
    let scaleX = Number(ov.scaleX ?? ov.scale ?? meta.scale ?? 1.0);
    let scaleY = Number(ov.scaleY ?? ov.scale ?? meta.scale ?? 1.0);
    if (!Number.isFinite(scaleX) || scaleX <= 0) scaleX = 1.0;
    if (!Number.isFinite(scaleY) || scaleY <= 0) scaleY = 1.0;

    let offsetX = Number(ov.offsetX || 0);
    let offsetY = Number(ov.offsetY || 0);
    let rotation = Number(ov.rotation || 0);
    let flipX = Boolean(ov.flipX);
    let flipY = Boolean(ov.flipY);
    let behindHero = Boolean(ov.behindHero);
    let useFeetAnchor = false;

    if (mode === "sheet4x4") {
      const row = SHEET_4X4_ROW[dir] ?? 0;
      startFrame = row * 4;
      endFrame = row * 4 + 3;
      const isHeroAnchored = (oMode === "front" || oMode === "caster" || oMode === "caster_ground");
      useFeetAnchor = isHeroAnchored;
      if (isHeroAnchored) {
        const torsoY = Number.isFinite(Number(ov.torsoY)) ? Number(ov.torsoY) : -26;
        offsetX = Number(ov.side ?? ov.offsetX ?? 0);
        offsetY = (oMode === "caster_ground" ? 0 : torsoY) + Number(ov.offsetY || 0);
      }
      rotation = 0;
      flipX = false;
      flipY = false;
      behindHero = (ov.behindHero !== undefined) ? Boolean(ov.behindHero) : (dir === "up");
    } else if (mode === "auto4") {
      const isHeroAnchored = (oMode === "front" || oMode === "caster" || oMode === "caster_ground");
      useFeetAnchor = isHeroAnchored;
      const t = localToWorld(dir, {
        nativeFacing: ov.nativeFacing || ov.baseDirection || "right",
        leftMirrorMode: ov.leftMirrorMode || "flipX",
        forward: ov.forward !== undefined ? ov.forward : 24,
        side: ov.side !== undefined ? ov.side : 0,
        torsoY: isHeroAnchored ? (ov.torsoY ?? ov.torsoPivotY ?? -26) : 0,
        perspectiveY: ov.perspectiveY ?? 0.85,
        angle: ov.angle !== undefined ? ov.angle : (ov.rotation || 0)
      });
      offsetX = t.offsetX;
      offsetY = t.offsetY;
      rotation = t.rotation;
      flipX = t.flipX;
      flipY = t.flipY;
      behindHero = t.behindHero;
    }

    const dirOv = (ov.dirOverrides && typeof ov.dirOverrides === "object") ? ov.dirOverrides[dir] : null;
    const isUnlinked = Boolean(dirOv && typeof dirOv === "object");
    if (isUnlinked) {
      if (dirOv.offsetX !== undefined && dirOv.offsetX !== null) offsetX = Number(dirOv.offsetX) || 0;
      if (dirOv.offsetY !== undefined && dirOv.offsetY !== null) offsetY = Number(dirOv.offsetY) || 0;
      if (dirOv.rotation !== undefined && dirOv.rotation !== null) rotation = Number(dirOv.rotation) || 0;
      if (dirOv.flipX !== undefined && dirOv.flipX !== null) flipX = Boolean(dirOv.flipX);
      if (dirOv.flipY !== undefined && dirOv.flipY !== null) flipY = Boolean(dirOv.flipY);
      if (dirOv.scaleX !== undefined && dirOv.scaleX !== null) scaleX = Number(dirOv.scaleX) || scaleX;
      if (dirOv.scaleY !== undefined && dirOv.scaleY !== null) scaleY = Number(dirOv.scaleY) || scaleY;
      if (dirOv.behindHero !== undefined && dirOv.behindHero !== null) behindHero = Boolean(dirOv.behindHero);
    }

    return {
      facing: dir,
      directionalMode: mode,
      useFeetAnchor,
      isUnlinked,
      offsetX,
      offsetY,
      rotation,
      flipX,
      flipY,
      scaleX,
      scaleY,
      startFrame,
      endFrame,
      behindHero
    };
  }

  global.VfxDirectionSync = {
    VALID_DIRS,
    resolve,
    localToWorld,
    worldToLocal
  };
})(typeof window !== "undefined" ? window : globalThis);
