/**
 * VFXNormalizer.js — Classificador e normalizador automático de VFX para MMORPG 2D.
 * Padroniza arquétipo, pivô, pontos de origem/impacto, rotação, FPS/duração e escala
 * para todas as 208 skills do banco sem edição manual no /admin.
 */

export const PVFX_ALIASES = {
  "pvfx:custom/crow-swarm": "pvfx:custom/obsidian-raven",
  "pvfx:custom/shattered-mirror": "pvfx:custom/shattering-mirror",
  "pvfx:holy/judgment-beam": "pvfx:holy/divine-beam",
  "pvfx:melee/heavy-charge": "pvfx:melee/shield-bash",
  "pvfx:status/poison-cloud": "pvfx:nature/poison-cloud",
  "pvfx:earth/stone-spikes": "pvfx:impacts/ground-slam",
  "pvfx:fire/flame-cone": "pvfx:fire/fire-breath",
  "pvfx:explosions/fire-explosion": "pvfx:explosions/fire-nova",
  "pvfx:status/charm-pulse": "pvfx:status/charm-hearts",
  "pvfx:holy/golden-spark": "pvfx:holy/holy-cast",
  "pvfx:wind/tornado-vortex": "pvfx:wind/tornado"
};

const BUFF_KEY_RE = /(shield-bubble|mana-shield|regen-aura|power-up-aura|berserk|parry|petrified|purify|block-guard|smoke-bomb|ghost-wisp|flame-ring|halo-crown|holy-cast|barrier-block|arcane-aura|haste|blessed|burning-aura)/i;
const PROJECTILE_KEY_RE = /(-flight|arrow|bolt|dart|missile|throwing-axe|arcane-owl|obsidian-raven|acid-spit|music-notes|wind-slash-wave)/i;
const BEAM_CONE_KEY_RE = /(beam|breath|flamethrower|cone|dash|wave|whip|gust|roll|tunnel|shock-cone|air-dash-burst)/i;
const DIRECTIONAL_MELEE_RE = /(slash|thrust|flurry|smear|sweep|reap|claw|whip)/i;
const SYMMETRIC_LOCK_RE = /(shield|aura|heal|nova|burst|explosion|ring|trap|circle|pillar|strike|meteor|rain|tornado|roar|slam|crater|mark|stars|confused|silenced|charm|poison|bleed|shatter|implosion|portal|summon|sanctuary|time-stop|swarms|mirror|bat-swarm|raven|owl|smoke|haste|berserk|petrified|purify|blessed|electrified|frozen|soaked|sleep|slowed|dispel|gravity-well|resurrect|holy-cast|holy-sword-fall|arcane-cast|fire-cast|ice-cast)/i;
const GROUND_KEY_RE = /(ring|trap|circle|ground|crater|slam|nova|aura|sanctuary|flames|puddle|trail|bloom|pool|pillar|tornado|vortex)/i;

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export function resolvePvfxKey(rawKey) {
  const k = String(rawKey || "");
  return PVFX_ALIASES[k] || k;
}

export function classifyVfxArchetype(skillData = {}) {
  const targetMode = String(skillData.targetMode || skillData.target_mode || "single").toLowerCase();
  const rawKey = resolvePvfxKey(skillData.vfx_key || skillData.animationId || skillData.animation_id || "");
  const range = Number(skillData.range || 0);

  // Ignora aoe_radius sujo quando targetMode é self/single/projectile/dash/ally/nearest
  const ignoreAoe = ["self", "single", "projectile", "dash", "ally", "nearest"].includes(targetMode);
  const aoeRadius = ignoreAoe ? 0 : Number(skillData.aoeRadius || skillData.aoe_radius || skillData.radius || 0);

  if (targetMode === "self" || (BUFF_KEY_RE.test(rawKey) && targetMode !== "aoe_self" && targetMode !== "area_target" && range <= 95)) {
    return { archetype: "BUFF", aoeRadius: 0 };
  }

  if (targetMode === "projectile" || (PROJECTILE_KEY_RE.test(rawKey) && range >= 120 && targetMode !== "aoe_self" && targetMode !== "area_target")) {
    return { archetype: "PROJECTILE", aoeRadius };
  }

  if ((targetMode === "line" || targetMode === "cone" || targetMode === "dash") && (BEAM_CONE_KEY_RE.test(rawKey) || targetMode === "line" || targetMode === "cone")) {
    return { archetype: "BEAM_CONE", aoeRadius };
  }

  if (targetMode === "aoe_self" || targetMode === "area_target") {
    return { archetype: "AOE_GROUND", aoeRadius: aoeRadius || range || 96 };
  }

  if ((targetMode === "nearest" || targetMode === "single" || targetMode === "ally") && range > 95) {
    return { archetype: "TARGET_IMPACT", aoeRadius: 0 };
  }

  return { archetype: "MELEE", aoeRadius: 0 };
}

export function normalizePvfxEffect(skillData, pvfxEntry, casterSprite = null, targetSprite = null) {
  const rawKey = resolvePvfxKey(skillData.vfx_key || skillData.animationId || "anim_slash");
  const { archetype, aoeRadius } = classifyVfxArchetype(skillData);

  const frameW = Math.max(16, Number(pvfxEntry?.frameWidth || 64));
  const frameH = Math.max(16, Number(pvfxEntry?.frameHeight || 64));
  const frameCount = Math.max(1, Number(pvfxEntry?.frameCount || 1));

  // Corrige pivô quebrado (0, 0) para centro (0.5, 0.5)
  const rawPx = Number(pvfxEntry?.pivotX);
  const rawPy = Number(pvfxEntry?.pivotY);
  let originX = Number.isFinite(rawPx) ? (rawPx > 1 ? clamp(rawPx / frameW, 0, 1) : rawPx) : 0.5;
  let originY = Number.isFinite(rawPy) ? (rawPy > 1 ? clamp(rawPy / frameH, 0, 1) : rawPy) : 0.5;
  if (rawPx === 0 && rawPy === 0) {
    originX = 0.5;
    originY = 0.5;
  }

  const casterFeetX = Number(casterSprite?.x ?? skillData.fromX ?? skillData.x ?? 0);
  const casterFeetY = Number(casterSprite?.y ?? skillData.fromY ?? skillData.y ?? 0);
  const casterH = Math.max(36, Number(casterSprite?.displayHeight || 60));
  const casterChestY = casterFeetY - casterH * 0.32;

  const targetFeetX = Number(targetSprite?.x ?? skillData.targetX ?? skillData.x ?? casterFeetX);
  const targetFeetY = Number(targetSprite?.y ?? skillData.targetY ?? skillData.y ?? casterFeetY);
  const targetH = Math.max(36, Number(targetSprite?.displayHeight || 60));
  const targetChestY = targetFeetY - targetH * 0.32;

  const facingAngleMap = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 };
  const rawDist = Math.hypot(targetFeetX - casterFeetX, targetChestY - casterChestY);
  const aimAngle = Number.isFinite(Number(skillData.angle)) && rawDist <= 4
    ? Number(skillData.angle)
    : (rawDist > 4
      ? Math.atan2(targetChestY - casterChestY, targetFeetX - casterFeetX)
      : (facingAngleMap[skillData.facing] ?? 0));

  // Trava inteligente de rotação
  let shouldRotate = false;
  if (!SYMMETRIC_LOCK_RE.test(rawKey)) {
    if (archetype === "PROJECTILE" || archetype === "BEAM_CONE") {
      shouldRotate = true;
    } else if (archetype === "MELEE" && DIRECTIONAL_MELEE_RE.test(rawKey)) {
      shouldRotate = true;
    }
  }
  const rotation = shouldRotate ? aimAngle : 0;
  const flipY = (archetype === "MELEE" && shouldRotate && Math.abs(aimAngle) > Math.PI / 2);

  // Posicionamento natural por arquétipo
  let startX = targetFeetX;
  let startY = targetChestY;
  let endX = targetFeetX;
  let endY = targetChestY;
  let depth = Math.floor(targetFeetY) + 25;

  if (archetype === "MELEE") {
    const reach = Math.min(32, Math.max(18, rawDist > 4 ? rawDist * 0.65 : 22));
    startX = casterFeetX + Math.cos(aimAngle) * Math.min(20, reach);
    startY = casterChestY + Math.sin(aimAngle) * Math.min(20, reach);
    endX = startX;
    endY = startY;
    depth = Math.floor(Math.max(casterFeetY, targetFeetY)) + 25;
  } else if (archetype === "PROJECTILE") {
    startX = casterFeetX + Math.cos(aimAngle) * 14;
    startY = casterChestY + Math.sin(aimAngle) * 14;
    endX = targetFeetX;
    endY = targetChestY;
    depth = Math.floor(Math.max(casterFeetY, targetFeetY)) + 28;
  } else if (archetype === "BEAM_CONE") {
    startX = casterFeetX + Math.cos(aimAngle) * 12;
    startY = casterChestY + Math.sin(aimAngle) * 12;
    endX = startX;
    endY = startY;
    depth = Math.floor(casterFeetY) + 25;
  } else if (archetype === "TARGET_IMPACT") {
    const isGroundAnchor = originY > 0.72 || GROUND_KEY_RE.test(rawKey);
    startX = targetFeetX;
    startY = isGroundAnchor ? targetFeetY : targetChestY;
    endX = startX;
    endY = startY;
    depth = isGroundAnchor ? Math.floor(targetFeetY) - 5 : Math.floor(targetFeetY) + 25;
  } else if (archetype === "AOE_GROUND") {
    const isSelfAoe = String(skillData.targetMode || "").toLowerCase() === "aoe_self";
    const ax = isSelfAoe ? casterFeetX : targetFeetX;
    const ayFeet = isSelfAoe ? casterFeetY : targetFeetY;
    const ayChest = isSelfAoe ? casterChestY : targetChestY;
    const isGround = originY > 0.68 || GROUND_KEY_RE.test(rawKey);
    startX = ax;
    startY = isGround ? ayFeet : ayChest;
    endX = startX;
    endY = startY;
    depth = isGround ? Math.floor(ayFeet) - 5 : Math.floor(ayFeet) + 25;
  } else if (archetype === "BUFF") {
    const isGround = GROUND_KEY_RE.test(rawKey) && !/shield|aura|halo/i.test(rawKey);
    startX = casterFeetX;
    startY = isGround ? casterFeetY : casterChestY;
    endX = startX;
    endY = startY;
    depth = isGround ? Math.floor(casterFeetY) - 5 : Math.floor(casterFeetY) + 25;
  }

  // FPS fluido e duração mínima garantida >= 280ms
  let targetFps = 12;
  let minDurationMs = 300;
  if (archetype === "MELEE") {
    targetFps = 14;
    minDurationMs = 210;
  } else if (archetype === "PROJECTILE") {
    targetFps = 12;
    minDurationMs = 260;
  } else if (archetype === "BEAM_CONE" || archetype === "TARGET_IMPACT") {
    targetFps = 12;
    minDurationMs = 380;
  } else if (archetype === "AOE_GROUND" || archetype === "BUFF") {
    targetFps = 11;
    minDurationMs = 500;
  }

  // Se poucos frames fariam duração < minDurationMs, reduz FPS proporcionalmente para manter >= minDurationMs
  let effectiveFps = targetFps;
  if ((frameCount / effectiveFps) * 1000 < minDurationMs) {
    effectiveFps = Math.max(4, (frameCount * 1000) / minDurationMs);
  }
  const durationMs = Math.round((frameCount / effectiveFps) * 1000);

  // Escala proporcional em pixels reais
  const maxDim = Math.max(frameW, frameH);
  let targetPx = 56;
  let scale = 1;
  let scaleY = 1;
  if (archetype === "MELEE") {
    targetPx = 42;
    scale = clamp(targetPx / maxDim, 0.35, 0.95);
    scaleY = scale;
  } else if (archetype === "PROJECTILE") {
    targetPx = 34;
    scale = clamp(targetPx / maxDim, 0.32, 0.9);
    scaleY = scale;
  } else if (archetype === "BEAM_CONE") {
    const beamLen = clamp(Number(skillData.range || 120), 80, 144);
    scale = Math.min(clamp(beamLen / frameW, 0.55, 1.45), 148 / maxDim);
    scaleY = clamp(scale * 0.85, 0.5, 1.15);
    targetPx = Math.round(maxDim * scale);
  } else if (archetype === "TARGET_IMPACT") {
    targetPx = 64;
    scale = clamp(targetPx / maxDim, 0.45, 1.2);
    scaleY = scale;
  } else if (archetype === "BUFF") {
    targetPx = 60;
    scale = clamp(targetPx / maxDim, 0.45, 1.15);
    scaleY = scale;
  } else if (archetype === "AOE_GROUND") {
    targetPx = clamp((aoeRadius || 96) * 1.15, 72, 148);
    scale = clamp(targetPx / maxDim, 0.5, 1.35);
    scaleY = scale;
  }

  const flightDist = Math.hypot(endX - startX, endY - startY);
  const flightMs = archetype === "PROJECTILE" ? clamp(Math.round((flightDist / 380) * 1000), 140, 580) : 0;
  const impactKey = (archetype === "PROJECTILE" && rawKey.endsWith("-flight"))
    ? rawKey.replace(/-flight$/, "-impact")
    : null;

  return {
    rawKey,
    archetype,
    originX,
    originY,
    startX: Math.round(startX),
    startY: Math.round(startY),
    endX: Math.round(endX),
    endY: Math.round(endY),
    travelDist: Math.round(flightDist),
    aimAngle,
    shouldRotate,
    rotation,
    flipY,
    depth,
    effectiveFps,
    durationMs,
    flightMs,
    impactKey,
    scale,
    scaleY,
    finalPx: Math.round(maxDim * scale)
  };
}
