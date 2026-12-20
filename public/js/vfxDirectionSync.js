(function (global) {
  "use strict";

  const VALID_DIRS = ["down", "left", "right", "up"];
  const SHEET_4X4_ROW = { down: 0, left: 1, right: 2, up: 3 };

  function normDir(d) {
    const s = String(d || "down").toLowerCase();
    return VALID_DIRS.includes(s) ? s : "down";
  }

  function normalizeToRight(dx, dy, rot, baseDir) {
    const b = normDir(baseDir);
    if (b === "right") return { dx, dy, rot };
    if (b === "left") return { dx: -dx, dy, rot: -rot };
    if (b === "down") return { dx: Math.abs(dy / 0.85), dy: -dx, rot: rot - 90 };
    return { dx: Math.abs(dy / 0.85), dy: dx, rot: rot + 90 };
  }

  function transformFromRight(dx, dy, rot, pivotY, targetDir) {
    const d = normDir(targetDir);
    if (d === "right") {
      return { offsetX: Math.round(dx), offsetY: Math.round(pivotY + dy), rotation: Math.round(rot), flipX: false, flipY: false, behindHero: false };
    }
    if (d === "left") {
      return { offsetX: Math.round(-dx), offsetY: Math.round(pivotY + dy), rotation: Math.round(-rot), flipX: true, flipY: false, behindHero: false };
    }
    if (d === "down") {
      return { offsetX: Math.round(-dy), offsetY: Math.round(pivotY + Math.abs(dx) * 0.85), rotation: Math.round(rot + 90), flipX: false, flipY: false, behindHero: false };
    }
    return { offsetX: Math.round(dy), offsetY: Math.round(pivotY - Math.abs(dx) * 0.85), rotation: Math.round(rot - 90), flipX: false, flipY: false, behindHero: true };
  }

  function resolve({ override, manifestEntry, facing, originMode } = {}) {
    const ov = (override && typeof override === "object") ? override : {};
    const meta = (manifestEntry && typeof manifestEntry === "object") ? manifestEntry : {};
    const dir = normDir(facing);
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

    if (mode === "sheet4x4") {
      const row = SHEET_4X4_ROW[dir] ?? 0;
      startFrame = row * 4;
      endFrame = row * 4 + 3;
      rotation = 0;
      flipX = false;
      flipY = false;
      behindHero = (ov.behindHero !== undefined) ? Boolean(ov.behindHero) : (dir === "up");
    } else if (mode === "auto4") {
      const isGroundOrigin = (oMode === "caster_ground" || oMode === "ground");
      const pivotY = isGroundOrigin ? Number(ov.torsoPivotY ?? -24) : 0;
      const baseDir = normDir(ov.baseDirection || "right");
      const canon = normalizeToRight(offsetX, offsetY - pivotY, rotation, baseDir);
      const t = transformFromRight(canon.dx, canon.dy, canon.rot, pivotY, dir);
      offsetX = t.offsetX;
      offsetY = t.offsetY;
      rotation = t.rotation;
      flipX = t.flipX;
      flipY = t.flipY;
      behindHero = t.behindHero;
    }

    const dirOv = (ov.dirOverrides && typeof ov.dirOverrides === "object") ? ov.dirOverrides[dir] : null;
    if (dirOv && typeof dirOv === "object") {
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
    normalizeToRight,
    transformFromRight
  };
})(typeof window !== "undefined" ? window : globalThis);
