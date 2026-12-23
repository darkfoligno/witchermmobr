import { escapeHtml, showToast, customAlert, apiFetch, getHeaders } from "./ui.js";

const TARGET_GERALT_PX = 60;
const CUSTOM_GEMINI_IDS = new Set([
  "pvfx:custom/arcane-owl",
  "pvfx:custom/obsidian-raven",
  "pvfx:custom/bat-swarm",
  "pvfx:custom/throwing-axe",
  "pvfx:custom/shattering-mirror"
]);
const PRESERVED_PROJECTILES = new Set([
  "pvfx:projectiles/arrow-flight",
  "pvfx:projectiles/poison-dart"
]);

const MMORPG_PRESETS = {
  melee_slash:  { originMode: "front",      widthPx: 76,  heightPx: 76,  fps: 28, range: 75,  rotation: 0, autoAim: false, flipX: false },
  heavy_impact: { originMode: "target",     widthPx: 96,  heightPx: 96,  fps: 22, range: 85,  rotation: 0, autoAim: false, flipX: false },
  projectile:   { originMode: "projectile", widthPx: 72,  heightPx: 72,  fps: 24, range: 220, rotation: 0, autoAim: true,  flipX: false },
  magic_target: { originMode: "target",     widthPx: 96,  heightPx: 96,  fps: 20, range: 220, rotation: 0, autoAim: false, flipX: false },
  aoe_ground:   { originMode: "ground",     widthPx: 144, heightPx: 144, fps: 20, range: 200, rotation: 0, autoAim: false, flipX: false },
  buff_self:    { originMode: "caster",     widthPx: 96,  heightPx: 96,  fps: 20, range: 0,   rotation: 0, autoAim: false, flipX: false }
};

const TARGET_TYPE_PRESETS = {
  self:         { target_mode: "self",        range: 0,   aoe_radius: 0 },
  ally:         { target_mode: "ally",        range: 180, aoe_radius: 0 },
  single_short: { target_mode: "single",      range: 75,  aoe_radius: 0 },
  single_long:  { target_mode: "single",      range: 220, aoe_radius: 0 },
  single_free:  { target_mode: "nearest",     range: 140, aoe_radius: 0 },
  aoe_small:    { target_mode: "aoe_self",    range: 0,   aoe_radius: 64 },
  aoe_medium:   { target_mode: "area_target", range: 180, aoe_radius: 112 },
  aoe_large:    { target_mode: "area_target", range: 220, aoe_radius: 168 }
};

function inferTargetTypeKey(sk) {
  if (!sk) return "single_short";
  const tm = String(sk.target_mode || "single").toLowerCase();
  const rng = Number(sk.range ?? 85);
  const aoe = Number(sk.aoe_radius ?? 0);
  if (tm === "self") return "self";
  if (tm === "ally") return "ally";
  if (tm === "aoe_self" || tm === "area_target") {
    if (aoe >= 140) return "aoe_large";
    if (aoe >= 90) return "aoe_medium";
    return "aoe_small";
  }
  if (tm === "nearest") return "single_free";
  return rng >= 120 ? "single_long" : "single_short";
}

export function createAnimationsModule(ctx) {
  let manifestData = {};
  let pvfxCatalog = { effects: [] };
  let usageMap = {};
  let heroesList = [];
  let monstersList = [];
  let allHeroSkills = [];
  let testTargets = [];
  let simMaps = [];
  let animationsCache = [];

  let leftSource = "heroes";
  let searchQuery = "";
  let selectedHeroId = "geralt";
  let selectedMonsterId = null;
  let editMode = "skill";
  let activeSkill = null;
  let activeMonsterRef = null;
  let currentAnim = null;
  let pendingGeminiSuggestion = null;
  let pendingHeroProposals = [];
  let pendingRedraw = null;
  let galFilter = "all_anim";
  let galCategory = "all";
  let galTag = "all";
  let galSearch = "";

  // Stage simulator & Gizmo state
  let simMapImg = new Image();
  let simMapLoaded = false;
  let simMapKey = "arena_do_torneio_de_beauclair";
  let simHeroImg = new Image();
  let simMonsterImg = new Image();
  let simVfxImg = new Image();
  let heroFacing = "down"; // "down" | "left" | "right" | "up"
  let vfxOrigin = { x: 260, y: 240 };
  let vfxTarget = { x: 315, y: 240 };
  let pathPickStep = 0; // 0 = off, 1 = waiting PARTIDA, 2 = waiting CHEGADA
  let startPin = null;  // { offX, offY } relative to vfxOrigin
  let endPin = null;    // { offX, offY } relative to vfxTarget
  let gizmoState = { cx: 350, cy: 215, dw: 96, dh: 96, rotRad: 0, basePx: 96 };
  let dragInfo = null;  // { mode: "hero"|"target"|"vfx_move"|"vfx_rot"|"vfx_resize", handle, startPt, origVals }
  let isPlaying = false;
  let isLooping = false;
  let curFrameIdx = 0;
  let lastFrameTs = 0;
  let rafId = null;
  let trajProgress = 0;
  let inFlightTraj = false;
  let walkTestMode = true;
  let arenaTestMode = false;
  let freeTestMoveTarget = null;
  let freeTestAttackTarget = false;
  let freeTestCastSlot = null;
  let freeTestCastUntil = 0;
  let preFreeTestEditState = null;
  const pressedKeys = new Set();
  let heroWalkFrame = 0;
  let heroWalkTimer = 0;
  let lastSimTickTs = 0;
  let hitFlashUntil = 0;
  let floatingDmg = null;

  // Sincronia Direcional (Espaço Local Canônico + Folha 4x4)
  let directionalMode = "none"; // "none" | "auto4" | "sheet4x4"
  let nativeFacing = "right";
  let leftMirrorMode = "flipX";
  let dirForward = 24;
  let dirSide = 0;
  let dirTorsoY = -26;
  let dirPerspectiveY = 0.85;
  let dirAngle = 0;
  let behindHero = false;
  let flipY = false;
  let dirOverrides = {};
  let editSingleDir = false;
  let frameTweaks = {};
  let editSingleFrame = false;
  let preFrameLockFormVals = null;
  let baseFormCache = null;
  let stageTool = "move"; // "move" | "resize"
  let arenaZoom = 1.0;
  let arenaCamTransform = { scale: 1, ox: 0, oy: 0 };
  let weaponsManifest = {};
  const weaponImgs = {};
  let meleeCfg = {
    enabled: false,
    weaponId: "weapon_steel_sword",
    offhandId: "",
    motion: "slash",
    lengthPx: 38,
    durationMs: 220,
    arcEnabled: false,
    arcTint: "#ffffff",
    arcScale: 1.0,
    lungePx: 6,
    handOffsetX: 0,
    handOffsetY: 0,
    hitFlash: true
  };
  let meleeAnimStartTs = 0;
  let meleeAnimPlaying = false;
  const undoStack = [];

  const QUICK_GALLERY_TAGS = [
    "fire", "slash", "sword", "axe", "dagger", "shield", "ice", "lightning",
    "arcane", "holy", "shadow", "poison", "blood", "wind", "water",
    "impact", "explosion", "heal", "projectile", "status"
  ];

  function inferAnimationTags(rawName, extraTags = []) {
    const set = new Set((Array.isArray(extraTags) ? extraTags : []).map((t) => String(t || "").trim().toLowerCase()).filter(Boolean));
    const s = String(rawName || "").toLowerCase();
    const rules = [
      [/fire|flame|burn|ember|lava|igni|inferno|pyro/, "fire"],
      [/slash|cut|cleave|claw|swipe|slice|steel_slash|sword|espada|machado|axe|adaga|dagger/, "slash"],
      [/sword|espada/, "sword"],
      [/axe|machado/, "axe"],
      [/dagger|adaga|knife/, "dagger"],
      [/shield|escudo|barrier|guard|quen|aegis|bubble/, "shield"],
      [/ice|frost|freeze|snow|blizzard|glacial|cold/, "ice"],
      [/lightning|thunder|spark|shock|bolt|electric|storm/, "lightning"],
      [/arcane|magic|rune|mana|mystic|yrden|axii|teleport/, "arcane"],
      [/holy|light|divine|heal|sacred|sun|golden|blessing/, "holy"],
      [/shadow|dark|void|curse|doom|necrom|obsidian|raven|bat|skull/, "shadow"],
      [/poison|venom|toxic|acid|plague/, "poison"],
      [/blood|bleed|crimson|gore|vampir/, "blood"],
      [/wind|gale|tornado|whirl|aard|gust|air/, "wind"],
      [/water|wave|splash|tidal|aqua|rain/, "water"],
      [/impact|hit|strike|smash|crush|punch|slam/, "impact"],
      [/explo|boom|burst|nova|blast|detonat/, "explosion"],
      [/heal|cure|recover|regen|meditat|level_up/, "heal"],
      [/arrow|projectile|orb|fireball|dart|throw|missile|beam/, "projectile"],
      [/status|stun|buff|debuff|aura/, "status"]
    ];
    for (const [re, tag] of rules) {
      if (re.test(s)) set.add(tag);
    }
    return [...set];
  }

  function buildAnimationsList() {
    const items = [];
    const seen = new Set();

    for (const [cleanKey, meta] of Object.entries(manifestData || {})) {
      const id = `anim_${cleanKey}`;
      seen.add(id);
      const totalCells = Math.max(1, Number(meta.cols || 5) * Number(meta.rows || 3));
      const is30 = cleanKey.startsWith("30FPS_");
      const is60 = cleanKey.startsWith("60FPS_");
      const isLarch = cleanKey.startsWith("larchrow_") || meta.pack === "larchrow-16x16";
      const packType = is30 ? "30fps" : (is60 ? "60fps" : (isLarch ? "larchrow" : "custom"));
      const tags = inferAnimationTags(`${cleanKey} ${meta.category || ""} ${meta.description || ""}`, meta.tags || []);
      items.push({
        id,
        cleanKey,
        name: cleanKey,
        pack: meta.pack || (is30 ? "30FPS_" : (is60 ? "60FPS_" : "animations")),
        packType,
        category: meta.category || "",
        tags,
        isPvfx: false,
        fromAnimationsDir: true,
        isFpsPack: is30 || is60,
        isLarchrow: isLarch,
        isCustom: packType === "custom",
        url: meta.url || meta.file || `/assets/animations/${cleanKey}.webp`,
        frameWidth: Number(meta.frameWidth || 192),
        frameHeight: Number(meta.frameHeight || 192),
        cols: Number(meta.cols || 5),
        rows: Number(meta.rows || 3),
        totalCells,
        frames: Number(meta.frames || meta.frame_count || totalCells),
        startFrame: Number(meta.startFrame ?? 0),
        endFrame: Number(meta.endFrame ?? Math.max(0, Number(meta.frames || totalCells) - 1)),
        anchorOffsetX: Number(meta.anchorOffsetX || 0),
        anchorOffsetY: Number(meta.anchorOffsetY || 0),
        visualFillRatio: Number(meta.visualFillRatio || 0.75),
        fps: Number(meta.fps || 20),
        scale: Number(meta.scale || 1.0)
      });
    }

    for (const e of (pvfxCatalog?.effects || [])) {
      if (!e?.id || seen.has(e.id)) continue;
      const isCust = CUSTOM_GEMINI_IDS.has(e.id) || String(e.id).startsWith("pvfx:custom/");
      const isProj = PRESERVED_PROJECTILES.has(e.id) || String(e.id).startsWith("pvfx:projectiles/");
      seen.add(e.id);
      const fc = Math.max(1, Number(e.frameCount || 1));
      const fw = Math.max(1, Number(e.frameWidth || 128));
      const fh = Math.max(1, Number(e.frameHeight || 128));
      const tags = inferAnimationTags(`${e.id} ${e.name || ""} ${e.category || ""}`, e.tags || []);
      items.push({
        id: e.id,
        cleanKey: e.id,
        name: e.name || e.id,
        pack: "pvfx",
        packType: isCust ? "custom" : "pvfx",
        category: e.category || "",
        tags,
        isPvfx: true,
        fromAnimationsDir: true,
        isFpsPack: false,
        isLarchrow: false,
        isCustom: isCust,
        isExtra: isProj || !isCust,
        url: e.url,
        frameWidth: fw,
        frameHeight: fh,
        cols: Number(e.cols || 0),
        rows: Number(e.rows || 0),
        totalCells: fc,
        frames: fc,
        startFrame: 0,
        endFrame: Math.max(0, fc - 1),
        anchorOffsetX: 0,
        anchorOffsetY: 0,
        visualFillRatio: 0.75,
        fps: Number(e.fps || 16),
        scale: 1.0
      });
    }

    items.sort((a, b) => a.name.localeCompare(b.name));
    const setTabLabel = (id, txt) => {
      const el = document.getElementById(id);
      if (el) el.textContent = txt;
    };
    setTabLabel("vfx-gal-tab-all", `Todas (${items.length})`);
    setTabLabel("vfx-gal-tab-30fps", `30FPS_ (${items.filter((i) => i.packType === "30fps").length})`);
    setTabLabel("vfx-gal-tab-60fps", `60FPS_ (${items.filter((i) => i.packType === "60fps").length})`);
    setTabLabel("vfx-gal-tab-pvfx", `PVFX (${items.filter((i) => i.isPvfx).length})`);
    setTabLabel("vfx-gal-tab-larchrow", `larchrow-16x16 (${items.filter((i) => i.isLarchrow).length})`);
    setTabLabel("vfx-gal-tab-custom", `Custom / Novas (${items.filter((i) => i.packType === "custom").length})`);
    return items;
  }

  function getReachBadge(sk) {
    const tm = String(sk.target_mode || "").toLowerCase();
    const r = Number(sk.range || 85);
    if (tm === "self") return { label: "Self", color: "#48bb78" };
    if (tm === "aoe_self" || tm === "area_target" || Number(sk.aoe_radius || 0) >= 80) return { label: "AoE", color: "#ecc94b" };
    if (r > 105) return { label: "Ranged", color: "#63b3ed" };
    return { label: "Melee", color: "#fc8181" };
  }

  function renderLeftEntitiesList() {
    const box = document.getElementById("vfx-entities-list");
    if (!box) return;
    const q = searchQuery.trim().toLowerCase();
    box.innerHTML = "";

    if (leftSource === "heroes") {
      const matchingHeroes = heroesList.filter((h) => {
        if (!q) return true;
        if (`${h.id} ${h.name}`.toLowerCase().includes(q)) return true;
        return allHeroSkills.some((s) => s.hero_id === h.id && `${s.name} ${s.animation_id}`.toLowerCase().includes(q));
      });
      if (matchingHeroes.length === 0) {
        box.innerHTML = `<div style="font-size:0.75rem; color:#a0aec0; padding:8px;">Nenhum herói encontrado.</div>`;
        return;
      }

      for (const h of matchingHeroes) {
        const isExpanded = h.id === selectedHeroId || (q.length > 0 && matchingHeroes.length <= 3);
        const hWrap = document.createElement("div");
        hWrap.style.cssText = `border:1px solid ${isExpanded ? "#c59b46" : "#3c2e21"}; border-radius:6px; background:${isExpanded ? "#1f1812" : "#140f0b"}; overflow:hidden; flex-shrink:0;`;

        const hBtn = document.createElement("button");
        hBtn.type = "button";
        hBtn.style.cssText = `width:100%; display:flex; justify-content:space-between; align-items:center; padding:7px 9px; background:none; border:none; color:${isExpanded ? "#ecc94b" : "#e2e8f0"}; font-weight:bold; font-size:0.78rem; cursor:pointer; text-align:left;`;
        hBtn.innerHTML = `<span>${escapeHtml(h.name)}</span><span style="font-size:0.69rem; color:#a0aec0;">${isExpanded ? "Aberto" : "8 skills"}</span>`;
        hBtn.addEventListener("click", () => {
          selectedHeroId = h.id;
          const firstSk = allHeroSkills.find((s) => s.hero_id === h.id);
          if (firstSk) selectHeroSkill(firstSk);
          else renderLeftEntitiesList();
        });
        hWrap.appendChild(hBtn);

        if (isExpanded) {
          const skills = allHeroSkills.filter((s) => s.hero_id === h.id);
          const skList = document.createElement("div");
          skList.style.cssText = "display:flex; flex-direction:column; gap:4px; padding:0 6px 6px 6px;";
          for (const sk of skills) {
            const rb = getReachBadge(sk);
            const hasOv = sk.vfx_override && Object.keys(sk.vfx_override).length > 0;
            const isAct = editMode === "skill" && activeSkill?.id === sk.id;
            const card = document.createElement("button");
            card.type = "button";
            card.className = `vfx-skill-card ${isAct ? "active" : ""}`;
            card.innerHTML = `
              <div style="display:flex; justify-content:space-between; align-items:center; gap:4px;">
                <span style="font-size:0.74rem; color:#f7fafc; font-weight:bold;">[${sk.slot}] ${escapeHtml(sk.name)}</span>
                <span style="font-size:0.64rem; padding:1px 5px; border-radius:3px; border:1px solid ${rb.color}; color:${rb.color};">${rb.label}</span>
              </div>
              <div style="display:flex; justify-content:space-between; align-items:center; font-size:0.67rem; color:#a0aec0;">
                <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escapeHtml(sk.animation_id)}</span>
                ${hasOv ? `<span style="background:#d69e2e; color:#111; padding:0 4px; border-radius:3px; font-weight:bold; font-size:0.62rem;">Custom</span>` : ""}
              </div>
            `;
            card.addEventListener("click", () => selectHeroSkill(sk));
            skList.appendChild(card);
          }
          hWrap.appendChild(skList);
        }
        box.appendChild(hWrap);
      }
    } else {
      const matchingMons = monstersList.filter((m) => {
        if (!q) return true;
        if (`${m.name} ${m.id}`.toLowerCase().includes(q)) return true;
        return (m.skills || []).some((sk) => `${sk.skillName || sk.ruleName} ${sk.vfx}`.toLowerCase().includes(q));
      });
      if (matchingMons.length === 0) {
        box.innerHTML = `<div style="font-size:0.75rem; color:#a0aec0; padding:8px;">Nenhum boss/monstro encontrado.</div>`;
        return;
      }

      for (const mon of matchingMons) {
        const isExpanded = mon.id === selectedMonsterId || (q.length > 0 && matchingMons.length <= 3);
        const mWrap = document.createElement("div");
        mWrap.style.cssText = `border:1px solid ${isExpanded ? "#e53e3e" : "#3c2e21"}; border-radius:6px; background:${isExpanded ? "#241414" : "#140f0b"}; overflow:hidden; flex-shrink:0;`;

        const mBtn = document.createElement("button");
        mBtn.type = "button";
        mBtn.style.cssText = `width:100%; display:flex; justify-content:space-between; align-items:center; padding:7px 9px; background:none; border:none; color:${mon.isBoss ? "#fbd38d" : "#fc8181"}; font-weight:bold; font-size:0.77rem; cursor:pointer; text-align:left;`;
        mBtn.innerHTML = `<span>${mon.isBoss ? "[BOSS] " : ""}${escapeHtml(mon.name)}</span><span style="font-size:0.68rem; color:#a0aec0;">${mon.skills.length}</span>`;
        mBtn.addEventListener("click", () => {
          selectedMonsterId = mon.id;
          if (mon.skills[0]) selectMonsterSkill(mon, mon.skills[0]);
          else renderLeftEntitiesList();
        });
        mWrap.appendChild(mBtn);

        if (isExpanded) {
          const skList = document.createElement("div");
          skList.style.cssText = "display:flex; flex-direction:column; gap:4px; padding:0 6px 6px 6px;";
          for (const sk of mon.skills) {
            const isAct = editMode === "monster" && activeMonsterRef?.monsterId === mon.id && activeMonsterRef?.skillKey === sk.skillKey && activeMonsterRef?.ruleIndex === sk.ruleIndex;
            const card = document.createElement("button");
            card.type = "button";
            card.className = `vfx-skill-card ${isAct ? "active" : ""}`;
            card.innerHTML = `
              <div style="font-size:0.73rem; color:#f7fafc; font-weight:bold;">${escapeHtml(sk.skillName || sk.ruleName)}</div>
              <div style="font-size:0.67rem; color:#a0aec0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escapeHtml(sk.vfx)}</div>
            `;
            card.addEventListener("click", () => selectMonsterSkill(mon, sk));
            skList.appendChild(card);
          }
          mWrap.appendChild(skList);
        }
        box.appendChild(mWrap);
      }
    }
  }

  function renderAlsoUsedChips(animId) {
    const wrap = document.getElementById("vfx-also-used-wrap");
    const box = document.getElementById("vfx-usage-chips");
    if (!wrap || !box) return;
    const u = usageMap[animId] || { heroes: [], monsters: [] };
    const othersHero = (u.heroes || []).filter((s) => !(editMode === "skill" && activeSkill?.id === s.id));
    const othersMon = (u.monsters || []).filter((m) => !(editMode === "monster" && activeMonsterRef?.monsterId === m.id));

    if (othersHero.length === 0 && othersMon.length === 0) {
      wrap.classList.add("hidden");
      box.innerHTML = "";
      return;
    }
    wrap.classList.remove("hidden");
    const chips = [];
    for (const sk of othersHero.slice(0, 12)) {
      chips.push(`<button type="button" class="btn-micro vfx-also-hero" data-sid="${escapeHtml(sk.id)}" style="font-size:0.69rem; padding:2px 7px; background:#1b2638; border-color:#4299e1; color:#ebf8ff;">${escapeHtml(sk.heroName)} [${sk.slot}] ${escapeHtml(sk.name)}</button>`);
    }
    for (const m of othersMon.slice(0, 8)) {
      chips.push(`<button type="button" class="btn-micro vfx-also-mon" data-mid="${escapeHtml(m.id)}" style="font-size:0.69rem; padding:2px 7px; background:#2d1a1a; border-color:#e53e3e; color:#fed7d7;">${escapeHtml(m.name)} (${escapeHtml(m.ruleName)})</button>`);
    }
    box.innerHTML = chips.join("");
    box.querySelectorAll(".vfx-also-hero").forEach((b) => {
      b.addEventListener("click", () => {
        const sk = allHeroSkills.find((x) => x.id === b.dataset.sid);
        if (sk) {
          leftSource = "heroes";
          selectHeroSkill(sk);
        }
      });
    });
    box.querySelectorAll(".vfx-also-mon").forEach((b) => {
      b.addEventListener("click", () => {
        const m = monstersList.find((x) => x.id === b.dataset.mid);
        if (m && m.skills[0]) {
          leftSource = "monsters";
          selectMonsterSkill(m, m.skills[0]);
        }
      });
    });
  }

  function updateFrameControlsBounds(animObj, startF, endF) {
    const maxCell = Math.max(0, Number(animObj?.totalCells || animObj?.frames || 1) - 1);
    const sfEl = document.getElementById("vfx-start-frame");
    const efEl = document.getElementById("vfx-end-frame");
    const scr = document.getElementById("vfx-frame-scrubber");
    const s = Math.max(0, Math.min(maxCell, Number(startF ?? animObj?.startFrame ?? 0)));
    const e = Math.max(s, Math.min(maxCell, Number(endF ?? animObj?.endFrame ?? maxCell)));

    if (sfEl) { sfEl.min = 0; sfEl.max = maxCell; sfEl.value = s; }
    if (efEl) { efEl.min = 0; efEl.max = maxCell; efEl.value = e; }
    if (scr) { scr.min = s; scr.max = e; scr.value = s; }
    const sfLbl = document.getElementById("vfx-sf-label");
    const efLbl = document.getElementById("vfx-ef-label");
    const cntLbl = document.getElementById("vfx-active-frames-label");
    if (sfLbl) sfLbl.textContent = String(s);
    if (efLbl) efLbl.textContent = String(e);
    if (cntLbl) cntLbl.textContent = `${e - s + 1} quadros selecionados`;
  }

  function getBasePxForSkill() {
    const r = Number(document.getElementById("vfx-range-slider")?.value || activeSkill?.range || 85);
    return (r > 0 && r <= 105 || Number(activeSkill?.slot) === 1) ? 76 : 96;
  }

  function applyFormValues({ scale, scaleX, scaleY, fps, startFrame, endFrame, tint, originMode, range, offsetX, offsetY, rotation, autoAim, flipX }) {
    const basePx = (Number(range ?? 85) > 0 && Number(range ?? 85) <= 105) || Number(activeSkill?.slot) === 1 ? 76 : 96;
    const sx = Number(scaleX ?? scale ?? 1.0);
    const sy = Number(scaleY ?? scale ?? 1.0);
    const avgScale = (sx + sy) / 2;

    const sl = document.getElementById("vfx-scale-slider");
    const scLbl = document.getElementById("vfx-scale-label");
    if (sl) sl.value = avgScale;
    if (scLbl) scLbl.textContent = `${Math.round(avgScale * 100)}%`;

    const wPx = Math.max(24, Math.min(300, Math.round(basePx * sx)));
    const hPx = Math.max(24, Math.min(300, Math.round(basePx * sy)));
    const wEl = document.getElementById("vfx-width-px");
    const hEl = document.getElementById("vfx-height-px");
    const wLbl = document.getElementById("vfx-w-label");
    const hLbl = document.getElementById("vfx-h-label");
    if (wEl) wEl.value = wPx;
    if (hEl) hEl.value = hPx;
    if (wLbl) wLbl.textContent = `${wPx}px`;
    if (hLbl) hLbl.textContent = `${hPx}px`;

    const fVal = Math.round(Number(fps || 24));
    const fSl = document.getElementById("vfx-fps-slider");
    const fLbl = document.getElementById("vfx-fps-label");
    if (fSl) fSl.value = fVal;
    if (fLbl) fLbl.textContent = String(fVal);

    updateFrameControlsBounds(currentAnim, startFrame, endFrame);

    const tintHex = tint && /^#[0-9a-fA-F]{6}$/.test(tint) ? tint : "#ffffff";
    const tCol = document.getElementById("vfx-tint-color");
    const tLbl = document.getElementById("vfx-tint-hex");
    if (tCol) tCol.value = tintHex;
    if (tLbl) tLbl.textContent = (tint && tint.toLowerCase() !== "#ffffff") ? tint : "Original";

    const origEl = document.getElementById("vfx-origin");
    if (origEl) origEl.value = originMode || "target";

    const rngVal = Math.max(0, Math.min(450, Math.round(Number(range ?? 85))));
    const rngEl = document.getElementById("vfx-range-slider");
    const rngLbl = document.getElementById("vfx-range-label");
    if (rngEl) rngEl.value = rngVal;
    if (rngLbl) rngLbl.textContent = `${rngVal}px (${(rngVal / 32).toFixed(1)}t)`;

    const oxEl = document.getElementById("vfx-offset-x");
    const oyEl = document.getElementById("vfx-offset-y");
    const oxLbl = document.getElementById("vfx-ox-label");
    const oyLbl = document.getElementById("vfx-oy-label");
    const oxVal = Math.round(Number(offsetX || 0));
    const oyVal = Math.round(Number(offsetY || 0));
    if (oxEl) oxEl.value = oxVal;
    if (oyEl) oyEl.value = oyVal;
    if (oxLbl) oxLbl.textContent = `${oxVal}px`;
    if (oyLbl) oyLbl.textContent = `${oyVal}px`;

    const rotEl = document.getElementById("vfx-rotation");
    const rotLbl = document.getElementById("vfx-rot-label");
    const rotVal = Math.round(Number(rotation || 0));
    if (rotEl) rotEl.value = rotVal;
    if (rotLbl) rotLbl.textContent = `${rotVal}°`;

    const aaEl = document.getElementById("vfx-auto-aim");
    if (aaEl) aaEl.checked = Boolean(autoAim);
    const flipEl = document.getElementById("vfx-flip-x");
    if (flipEl) flipEl.checked = Boolean(flipX);
  }

  function readFormValues() {
    const tintRaw = document.getElementById("vfx-tint-color")?.value || "#ffffff";
    const tintText = document.getElementById("vfx-tint-hex")?.textContent || "";
    const hasTint = tintText.startsWith("#") && tintRaw.toLowerCase() !== "#ffffff";
    const sf = parseInt(document.getElementById("vfx-start-frame")?.value || "0", 10) || 0;
    const ef = Math.max(sf, parseInt(document.getElementById("vfx-end-frame")?.value || "0", 10) || 0);
    const rng = parseInt(document.getElementById("vfx-range-slider")?.value ?? "85", 10);
    const basePx = (rng > 0 && rng <= 105) || Number(activeSkill?.slot) === 1 ? 76 : 96;
    const wPx = parseInt(document.getElementById("vfx-width-px")?.value || String(basePx), 10) || basePx;
    const hPx = parseInt(document.getElementById("vfx-height-px")?.value || String(basePx), 10) || basePx;
    const scaleX = Math.round((wPx / basePx) * 100) / 100;
    const scaleY = Math.round((hPx / basePx) * 100) / 100;
    const scale = Math.round(((scaleX + scaleY) / 2) * 100) / 100;
    const raw = {
      scale,
      scaleX,
      scaleY,
      widthPx: wPx,
      heightPx: hPx,
      basePx,
      fps: parseInt(document.getElementById("vfx-fps-slider")?.value || "24", 10) || 24,
      startFrame: sf,
      endFrame: ef,
      tint: hasTint ? tintRaw : "",
      originMode: document.getElementById("vfx-origin")?.value || "target",
      range: Number.isFinite(rng) ? rng : 85,
      offsetX: parseInt(document.getElementById("vfx-offset-x")?.value || "0", 10) || 0,
      offsetY: parseInt(document.getElementById("vfx-offset-y")?.value || "0", 10) || 0,
      rotation: parseInt(document.getElementById("vfx-rotation")?.value || "0", 10) || 0,
      autoAim: Boolean(document.getElementById("vfx-auto-aim")?.checked),
      flipX: Boolean(document.getElementById("vfx-flip-x")?.checked)
    };
    if (editSingleFrame && preFrameLockFormVals) {
      return {
        ...raw,
        scale: preFrameLockFormVals.scale,
        scaleX: preFrameLockFormVals.scaleX,
        scaleY: preFrameLockFormVals.scaleY,
        widthPx: preFrameLockFormVals.widthPx,
        heightPx: preFrameLockFormVals.heightPx,
        offsetX: preFrameLockFormVals.offsetX,
        offsetY: preFrameLockFormVals.offsetY,
        rotation: preFrameLockFormVals.rotation
      };
    }
    return raw;
  }

  function getActiveFrameRange(valsOverride = null) {
    const vals = valsOverride || readFormValues();
    const vfxMeta = pendingRedraw || currentAnim;
    const resolvedDir = window.VfxDirectionSync
      ? window.VfxDirectionSync.resolve({
          override: buildFullOverrideObject(vals),
          manifestEntry: vfxMeta || {},
          facing: heroFacing,
          originMode: vals.originMode
        })
      : { startFrame: vals.startFrame, endFrame: vals.endFrame };
    const sF = Math.max(0, Number(resolvedDir.startFrame ?? vals.startFrame ?? 0));
    const eF = Math.max(sF, Number(resolvedDir.endFrame ?? vals.endFrame ?? sF));
    return { sF, eF, count: Math.max(1, eF - sF + 1) };
  }

  function setStageTool(nextTool) {
    stageTool = nextTool === "resize" ? "resize" : "move";
    document.querySelectorAll(".vfx-tool-btn").forEach((b) => {
      const isAct = b.dataset.tool === stageTool;
      b.classList.toggle("active", isAct);
      b.style.background = isAct ? "#2b6cb0" : "#2d3748";
      b.style.borderColor = isAct ? "#63b3ed" : "#718096";
      b.style.color = isAct ? "#fff" : "#e2e8f0";
      b.style.fontWeight = isAct ? "bold" : "normal";
    });
  }

  function setArenaZoom(nextZ) {
    arenaZoom = Math.max(1.0, Math.min(4.0, Math.round(Number(nextZ || 1.0) * 10) / 10));
    const lbl = document.getElementById("vfx-zoom-label");
    if (lbl) lbl.textContent = `${arenaZoom.toFixed(1)}x`;
    const badge = document.getElementById("vfx-arena-zoom-badge");
    if (badge) badge.textContent = `Zoom: ${arenaZoom.toFixed(1)}x (Scroll p/ Zoom)`;
  }

  function drawCurrentAnimThumb() {
    const cvs = document.getElementById("vfx-current-thumb");
    if (!cvs) return;
    const c = cvs.getContext("2d");
    c.clearRect(0, 0, cvs.width, cvs.height);
    const srcImg = pendingRedraw?.processedCanvas || simVfxImg;
    const animMeta = pendingRedraw || currentAnim;
    if (!animMeta) return;
    if (!pendingRedraw && (!simVfxImg.complete || simVfxImg.naturalWidth <= 0)) return;
    const fw = Math.max(1, animMeta.frameWidth || 192);
    const fh = Math.max(1, animMeta.frameHeight || 192);
    const cols = Math.max(1, animMeta.cols || Math.floor((srcImg.width || srcImg.naturalWidth) / fw));
    const sF = Number(animMeta.startFrame ?? 0);
    const eF = Number(animMeta.endFrame ?? sF);
    const mid = Math.floor((sF + eF) / 2);
    const col = mid % cols;
    const row = Math.floor(mid / cols);
    c.drawImage(srcImg, col * fw, row * fh, fw, fh, 2, 2, 44, 44);
  }

  function syncDirectionalUI() {
    document.querySelectorAll(".vfx-dirmode-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.dirmode === directionalMode);
      b.style.borderColor = (b.dataset.dirmode === directionalMode) ? "#ecc94b" : "";
    });
    document.querySelectorAll(".vfx-facing-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.facing === heroFacing);
    });
    document.querySelectorAll(".vfx-minicard").forEach((b) => {
      b.classList.toggle("active", b.dataset.dir === heroFacing);
    });

    const isUnlinkedCur = Boolean(dirOverrides && dirOverrides[heroFacing]);
    editSingleDir = isUnlinkedCur;

    const modeLbl = document.getElementById("vfx-dir-mode-badge");
    if (modeLbl) {
      modeLbl.textContent = directionalMode === "auto4"
        ? `Auto 4 Dir (${nativeFacing.toUpperCase()})`
        : (directionalMode === "sheet4x4" ? "Folha 4x4" : "Fixa");
      modeLbl.style.color = directionalMode === "none" ? "#a0aec0" : "#9ae6b4";
    }

    const stageStatus = document.getElementById("vfx-stage-dir-status");
    if (stageStatus) {
      const isAuto = (directionalMode === "auto4" || directionalMode === "sheet4x4") && !isUnlinkedCur;
      stageStatus.textContent = isAuto ? "Auto" : "Manual";
      stageStatus.style.color = isAuto ? "#9ae6b4" : "#fbd38d";
      stageStatus.style.borderColor = isAuto ? "#48bb78" : "#ed8936";
    }

    const autoBox = document.getElementById("vfx-basic-auto4-fields");
    const fixedBox = document.getElementById("vfx-basic-fixed-fields");
    const originWrap = document.getElementById("vfx-basic-origin-wrap");
    if (autoBox) autoBox.style.display = (directionalMode === "auto4" && !isUnlinkedCur) ? "flex" : "none";
    if (fixedBox) fixedBox.style.display = (directionalMode === "none" || isUnlinkedCur) ? "flex" : "none";
    if (originWrap) originWrap.style.display = isUnlinkedCur ? "none" : "block";

    const panelBox = document.getElementById("vfx-dir-panel-box");
    if (panelBox) {
      panelBox.style.borderColor = isUnlinkedCur ? "#ed8936" : "#4a3828";
      panelBox.style.background = isUnlinkedCur ? "rgba(60, 36, 14, 0.45)" : "#110d0a";
    }

    const pickPathBtn = document.getElementById("btn-vfx-pick-path");
    const curOrigin = document.getElementById("vfx-origin")?.value || "target";
    if (pickPathBtn) {
      pickPathBtn.classList.toggle("hidden", curOrigin !== "projectile");
    }

    const setElVal = (id, v, lblId, txt) => {
      const el = document.getElementById(id);
      if (el) el.value = v;
      if (lblId) {
        const l = document.getElementById(lblId);
        if (l) l.textContent = txt;
      }
    };
    setElVal("vfx-dir-native", nativeFacing);
    setElVal("vfx-dir-mirror", leftMirrorMode);
    setElVal("vfx-dir-forward", dirForward, "vfx-dir-fwd-lbl", `${dirForward}px`);
    setElVal("vfx-dir-side", dirSide, "vfx-dir-side-lbl", `${dirSide}px`);
    setElVal("vfx-dir-torsoy", dirTorsoY, "vfx-dir-torsoy-lbl", `${dirTorsoY}px`);
    setElVal("vfx-dir-persp", dirPerspectiveY, "vfx-dir-persp-lbl", Number(dirPerspectiveY).toFixed(2));
    setElVal("vfx-dir-angle", dirAngle, "vfx-dir-angle-lbl", `${dirAngle}°`);

    const chkSingle = document.getElementById("chk-vfx-edit-single-dir");
    if (chkSingle) chkSingle.checked = isUnlinkedCur;
    const singleLbl = document.getElementById("vfx-edit-single-dir-label");
    const dirPt = { down: "BAIXO", left: "ESQUERDA", right: "DIREITA", up: "CIMA" }[heroFacing] || heroFacing.toUpperCase();
    if (singleLbl) singleLbl.textContent = `Ajustar só a direção atual (${dirPt})`;
    const resetBtn = document.getElementById("btn-vfx-reset-cur-dir");
    if (resetBtn) resetBtn.classList.toggle("hidden", !isUnlinkedCur);

    const chkBehind = document.getElementById("chk-vfx-behind-hero");
    const curDirOv = dirOverrides?.[heroFacing];
    if (chkBehind) {
      chkBehind.checked = curDirOv?.behindHero !== undefined
        ? Boolean(curDirOv.behindHero)
        : (directionalMode === "sheet4x4" || directionalMode === "auto4" ? heroFacing === "up" : Boolean(behindHero));
    }
  }

  function buildFullOverrideObject(vals) {
    const src = (editSingleDir && baseFormCache) ? baseFormCache : vals;
    const out = {
      scale: src.scale,
      scaleX: src.scaleX,
      scaleY: src.scaleY,
      fps: vals.fps,
      startFrame: vals.startFrame,
      endFrame: vals.endFrame,
      tint: vals.tint || undefined,
      originMode: vals.originMode,
      offsetX: src.offsetX,
      offsetY: src.offsetY,
      ...(startPin ? { startOffsetX: startPin.offX, startOffsetY: startPin.offY } : {}),
      ...(endPin ? { endOffsetX: endPin.offX, endOffsetY: endPin.offY } : {}),
      rotation: src.rotation,
      autoAim: vals.autoAim,
      flipX: src.flipX,
      flipY: Boolean(flipY),
      behindHero: Boolean(behindHero),
      directionalMode,
      nativeFacing,
      leftMirrorMode,
      forward: dirForward,
      side: dirSide,
      torsoY: dirTorsoY,
      perspectiveY: dirPerspectiveY,
      angle: dirAngle,
      range: vals.range
    };
    if (dirOverrides && Object.keys(dirOverrides).length > 0) {
      out.dirOverrides = dirOverrides;
    }
    if (frameTweaks && Object.keys(frameTweaks).length > 0) {
      out.frameTweaks = frameTweaks;
    }
    if (meleeCfg && meleeCfg.enabled) {
      out.meleeEngine = { ...meleeCfg };
    } else if (editMode === "skill" && activeSkill && window.MeleeWeaponAnimator?.getAutoConfig?.(activeSkill.hero_id, activeSkill)) {
      out.meleeEngine = { enabled: false };
    }
    return out;
  }

  function getWeaponImage(wid) {
    if (!wid) return null;
    if (weaponImgs[wid]) return weaponImgs[wid];
    const meta = weaponsManifest[wid];
    if (!meta?.url) return null;
    const im = new Image();
    im.crossOrigin = "anonymous";
    im.src = meta.url;
    weaponImgs[wid] = im;
    return im;
  }

  function renderMeleeWeaponsGrid() {
    const grid = document.getElementById("vfx-melee-weapons-grid");
    if (!grid) return;
    grid.innerHTML = "";
    const entries = Object.values(weaponsManifest).filter((w) => w && !w.isArc && !w.isShield);
    entries.forEach((w) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn-micro";
      const isAct = meleeCfg.weaponId === w.id;
      btn.style.cssText = `display:flex; flex-direction:column; align-items:center; justify-content:center; gap:2px; padding:2px 3px; height:44px; background:${isAct ? "#2b6cb0" : "#140f0b"}; border-color:${isAct ? "#ecc94b" : "#4a3828"}; cursor:pointer;`;
      btn.title = w.name;
      btn.innerHTML = `<img src="${escapeHtml(w.url)}" alt="${escapeHtml(w.name)}" style="height:24px; width:auto; object-fit:contain;"><span style="font-size:0.54rem; color:#f7fafc; max-width:100%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escapeHtml(w.name)}</span>`;
      btn.addEventListener("click", () => {
        meleeCfg.weaponId = w.id;
        if (w.targetLength) {
          meleeCfg.lengthPx = w.targetLength;
          const lenEl = document.getElementById("vfx-melee-len");
          const lenLbl = document.getElementById("vfx-melee-len-lbl");
          if (lenEl) lenEl.value = w.targetLength;
          if (lenLbl) lenLbl.textContent = `${w.targetLength}px`;
        }
        renderMeleeWeaponsGrid();
        playOnce();
      });
      grid.appendChild(btn);
    });
  }

  function syncMeleeUI() {
    const isMelee = Boolean(meleeCfg.enabled);
    const btnM = document.getElementById("btn-vfx-mode-melee");
    const btnV = document.getElementById("btn-vfx-mode-vfx");
    if (btnM) {
      btnM.style.background = isMelee ? "#b7791f" : "#2d3748";
      btnM.style.borderColor = isMelee ? "#ecc94b" : "#718096";
      btnM.style.color = isMelee ? "#fff" : "#a0aec0";
    }
    if (btnV) {
      btnV.style.background = !isMelee ? "#2b6cb0" : "#2d3748";
      btnV.style.borderColor = !isMelee ? "#63b3ed" : "#718096";
      btnV.style.color = !isMelee ? "#fff" : "#a0aec0";
    }
    const panelEl = document.getElementById("vfx-melee-panel");
    if (panelEl) {
      panelEl.classList.toggle("hidden", !isMelee);
      panelEl.style.display = isMelee ? "flex" : "none";
    }
    const offEl = document.getElementById("vfx-melee-offhand");
    if (offEl) offEl.value = meleeCfg.offhandId || "";
    const hfEl = document.getElementById("vfx-melee-hitflash");
    if (hfEl) hfEl.checked = meleeCfg.hitFlash !== false;
    const arcEl = document.getElementById("vfx-melee-arc-enabled");
    if (arcEl) arcEl.checked = Boolean(meleeCfg.arcEnabled);
    const tintRow = document.getElementById("vfx-melee-tint-row");
    if (tintRow) {
      tintRow.classList.toggle("hidden", !meleeCfg.arcEnabled);
      tintRow.style.display = meleeCfg.arcEnabled ? "flex" : "none";
    }
    document.querySelectorAll(".vfx-melee-motion-btn").forEach((b) => {
      const act = b.dataset.motion === meleeCfg.motion;
      b.classList.toggle("active", act);
      b.style.background = act ? "#2b6cb0" : "#2d3748";
      b.style.borderColor = act ? "#63b3ed" : "#718096";
      b.style.color = act ? "#fff" : "#e2e8f0";
      b.style.fontWeight = act ? "bold" : "normal";
    });
    const lenEl = document.getElementById("vfx-melee-len");
    const lenLbl = document.getElementById("vfx-melee-len-lbl");
    if (lenEl) lenEl.value = meleeCfg.lengthPx;
    if (lenLbl) lenLbl.textContent = `${meleeCfg.lengthPx}px`;
    const durEl = document.getElementById("vfx-melee-dur");
    const durLbl = document.getElementById("vfx-melee-dur-lbl");
    if (durEl) durEl.value = meleeCfg.durationMs;
    if (durLbl) durLbl.textContent = `${meleeCfg.durationMs}ms`;
    const lunEl = document.getElementById("vfx-melee-lunge");
    const lunLbl = document.getElementById("vfx-melee-lunge-lbl");
    if (lunEl) lunEl.value = meleeCfg.lungePx;
    if (lunLbl) lunLbl.textContent = `${meleeCfg.lungePx}px`;
    const hxEl = document.getElementById("vfx-melee-hx");
    const hxLbl = document.getElementById("vfx-melee-hx-lbl");
    if (hxEl) hxEl.value = meleeCfg.handOffsetX || 0;
    if (hxLbl) hxLbl.textContent = `${meleeCfg.handOffsetX || 0}px`;
    const hyEl = document.getElementById("vfx-melee-hy");
    const hyLbl = document.getElementById("vfx-melee-hy-lbl");
    if (hyEl) hyEl.value = meleeCfg.handOffsetY || 0;
    if (hyLbl) hyLbl.textContent = `${meleeCfg.handOffsetY || 0}px`;
    const tintEl = document.getElementById("vfx-melee-tint");
    if (tintEl) tintEl.value = meleeCfg.arcTint || "#ffffff";
    document.querySelectorAll(".vfx-legacy-only").forEach((el) => {
      el.classList.toggle("hidden", isMelee);
    });
    renderMeleeWeaponsGrid();
  }

  function commitSingleDirField(fields) {
    if (!editSingleDir) {
      baseFormCache = readFormValues();
      return;
    }
    dirOverrides = { ...(dirOverrides || {}) };
    dirOverrides[heroFacing] = { ...(dirOverrides[heroFacing] || {}), ...fields };
  }

  function loadSingleDirSlidersForFacing() {
    if (!editSingleDir || !window.VfxDirectionSync) {
      syncDirectionalUI();
      return;
    }
    const baseVals = baseFormCache || readFormValues();
    const res = window.VfxDirectionSync.resolve({
      override: buildFullOverrideObject(baseVals),
      manifestEntry: pendingRedraw || currentAnim || {},
      facing: heroFacing,
      originMode: baseVals.originMode
    });
    const basePx = getBasePxForSkill();
    applyFormValues({
      ...baseVals,
      offsetX: res.offsetX,
      offsetY: res.offsetY,
      rotation: res.rotation,
      flipX: res.flipX,
      scaleX: res.scaleX,
      scaleY: res.scaleY,
      scale: (res.scaleX + res.scaleY) / 2,
      startFrame: res.startFrame,
      endFrame: res.endFrame
    });
    const wEl = document.getElementById("vfx-width-px");
    const hEl = document.getElementById("vfx-height-px");
    if (wEl) wEl.value = Math.round(basePx * res.scaleX);
    if (hEl) hEl.value = Math.round(basePx * res.scaleY);
    syncDirectionalUI();
  }

  function setCurrentAnimationAsset(animObj, { autoDetect = false } = {}) {
    if (!animObj) return;
    currentAnim = animObj;
    pendingRedraw = null;
    document.getElementById("vfx-gemini-redraw-banner")?.classList.add("hidden");
    const lbl = document.getElementById("vfx-current-anim-label");
    if (lbl) lbl.textContent = animObj.id;

    simVfxImg = new Image();
    simVfxImg.crossOrigin = "anonymous";
    simVfxImg.onload = () => drawCurrentAnimThumb();
    simVfxImg.onerror = () => console.error("[VFX Studio] Falha ao carregar spritesheet:", animObj.url);
    simVfxImg.src = animObj.url;

    if (autoDetect && Number(animObj.cols) === 4 && Number(animObj.rows) === 4 && /gemini/i.test(animObj.name || animObj.id || "")) {
      directionalMode = "sheet4x4";
      dirOverrides = {};
      editSingleDir = false;
      syncDirectionalUI();
    }

    curFrameIdx = Number(animObj.startFrame ?? 0);
    updateFrameControlsBounds(animObj, animObj.startFrame, animObj.endFrame);
    updateFrameCounter();
  }

  function positionTargetForRange(rangePx, targetMode) {
    if (arenaTestMode) return;
    vfxOrigin = { x: 260, y: 240 };
    const r = Number(rangePx || 0);
    if (r <= 0 || String(targetMode || "").toLowerCase() === "self") {
      vfxTarget = { x: 315, y: 240 };
    } else {
      const dist = Math.max(48, Math.min(240, Math.round(r * 0.78)));
      vfxTarget = { x: vfxOrigin.x + dist, y: vfxOrigin.y };
    }
  }

  function selectHeroSkill(sk) {
    editMode = "skill";
    selectedHeroId = sk.hero_id;
    activeSkill = sk;
    activeMonsterRef = null;
    pendingGeminiSuggestion = null;
    pendingRedraw = null;
    document.getElementById("vfx-gemini-preview-banner")?.classList.add("hidden");
    document.getElementById("vfx-gemini-redraw-banner")?.classList.add("hidden");

    const titleEl = document.getElementById("vfx-stage-title");
    if (titleEl) titleEl.textContent = `${sk.heroName} — [${sk.slot}] ${sk.name}`;
    renderFreeTestHotbar();
    const cardTitle = document.getElementById("vfx-right-card-title");
    if (cardTitle) cardTitle.textContent = `Ajustes: ${sk.heroName} [${sk.slot}]`;

    loadSimHeroSprite(sk.heroSpriteUrl || `/sprites_padronizados/${sk.heroSprite || sk.hero_id}.webp`);
    const animObj = animationsCache.find((a) => a.id === sk.animation_id) || animationsCache[0];
    setCurrentAnimationAsset(animObj);

    const ov = sk.vfx_override || {};
    if (window.MeleeWeaponAnimator) {
      if (ov.meleeEngine?.enabled === true) {
        meleeCfg = window.MeleeWeaponAnimator.normalizeConfig(ov.meleeEngine);
      } else if (ov.meleeEngine?.enabled === false) {
        meleeCfg = window.MeleeWeaponAnimator.normalizeConfig({ enabled: false });
      } else {
        const autoMe = window.MeleeWeaponAnimator.getAutoConfig(sk.hero_id, sk);
        meleeCfg = window.MeleeWeaponAnimator.normalizeConfig(autoMe || { enabled: false });
      }
    }
    syncMeleeUI();
    directionalMode = ["none", "auto4", "sheet4x4"].includes(ov.directionalMode) ? ov.directionalMode : "none";
    nativeFacing = ["down", "left", "right", "up"].includes(ov.nativeFacing || ov.baseDirection) ? (ov.nativeFacing || ov.baseDirection) : "right";
    leftMirrorMode = ov.leftMirrorMode === "rotate180" ? "rotate180" : "flipX";
    dirForward = Number.isFinite(Number(ov.forward)) ? Number(ov.forward) : 24;
    dirSide = Number.isFinite(Number(ov.side)) ? Number(ov.side) : 0;
    dirTorsoY = Number.isFinite(Number(ov.torsoY ?? ov.torsoPivotY)) ? Number(ov.torsoY ?? ov.torsoPivotY) : -26;
    dirPerspectiveY = Number.isFinite(Number(ov.perspectiveY)) ? Number(ov.perspectiveY) : 0.85;
    dirAngle = Number.isFinite(Number(ov.angle)) ? Number(ov.angle) : 0;
    behindHero = Boolean(ov.behindHero);
    flipY = Boolean(ov.flipY);
    dirOverrides = (ov.dirOverrides && typeof ov.dirOverrides === "object") ? JSON.parse(JSON.stringify(ov.dirOverrides)) : {};
    frameTweaks = (ov.frameTweaks && typeof ov.frameTweaks === "object") ? JSON.parse(JSON.stringify(ov.frameTweaks)) : {};
    editSingleFrame = false;
    preFrameLockFormVals = null;
    setStageTool("move");
    editSingleDir = Boolean(dirOverrides[heroFacing]);
    if (window.MeleeWeaponAnimator) {
      if (ov.meleeEngine?.enabled === true) {
        meleeCfg = window.MeleeWeaponAnimator.normalizeConfig(ov.meleeEngine);
      } else if (ov.meleeEngine?.enabled === false) {
        meleeCfg = window.MeleeWeaponAnimator.normalizeConfig({ enabled: false });
      } else {
        const autoMe = window.MeleeWeaponAnimator.getAutoConfig(sk.hero_id, sk);
        meleeCfg = window.MeleeWeaponAnimator.normalizeConfig(autoMe || { enabled: false });
      }
    }
    syncMeleeUI();
    const ttEl = document.getElementById("vfx-target-type");
    if (ttEl) ttEl.value = inferTargetTypeKey(sk);

    startPin = (ov.startOffsetX !== undefined || ov.startOffsetY !== undefined)
      ? { offX: Number(ov.startOffsetX || 0), offY: Number(ov.startOffsetY || -21) }
      : null;
    endPin = (ov.endOffsetX !== undefined || ov.endOffsetY !== undefined)
      ? { offX: Number(ov.endOffsetX || 0), offY: Number(ov.endOffsetY || -21) }
      : null;

    const defaultOrigin = String(sk.target_mode || "").toLowerCase() === "self"
      ? "caster"
      : (Number(sk.range || 85) > 105 ? "projectile" : (Number(sk.slot) === 1 ? "front" : "target"));

    applyFormValues({
      scale: ov.scale ?? animObj?.scale ?? 1.0,
      scaleX: ov.scaleX,
      scaleY: ov.scaleY,
      fps: ov.fps ?? animObj?.fps ?? 24,
      startFrame: ov.startFrame ?? animObj?.startFrame ?? 0,
      endFrame: ov.endFrame ?? animObj?.endFrame ?? Math.max(0, Number(animObj?.frames || 1) - 1),
      tint: ov.tint || "",
      originMode: ov.originMode || defaultOrigin,
      range: ov.range ?? sk.range ?? 85,
      offsetX: ov.offsetX ?? 0,
      offsetY: ov.offsetY ?? 0,
      rotation: ov.rotation ?? 0,
      autoAim: Boolean(ov.autoAim),
      flipX: Boolean(ov.flipX)
    });
    heroFacing = "right";
    baseFormCache = readFormValues();
    syncDirectionalUI();

    positionTargetForRange(ov.range ?? sk.range ?? 85, sk.target_mode);
    if (String(sk.target_mode || "").toLowerCase() !== "self" && Number(ov.range ?? sk.range ?? 85) <= 105) {
      vfxOrigin = { x: 260, y: 240 };
      vfxTarget = { x: 320, y: 240 };
    }
    renderLeftEntitiesList();
    renderAlsoUsedChips(sk.animation_id);
    playOnce();
  }

  function selectMonsterSkill(mon, sk) {
    editMode = "monster";
    selectedMonsterId = mon.id;
    activeMonsterRef = { ...sk, monsterId: mon.id, name: mon.name, spriteUrl: mon.spriteUrl, scale: mon.scale };
    activeSkill = null;
    pendingGeminiSuggestion = null;
    pendingRedraw = null;
    editSingleFrame = false;
    preFrameLockFormVals = null;
    setStageTool("move");
    startPin = null;
    endPin = null;
    document.getElementById("vfx-gemini-preview-banner")?.classList.add("hidden");
    document.getElementById("vfx-gemini-redraw-banner")?.classList.add("hidden");

    const titleEl = document.getElementById("vfx-stage-title");
    if (titleEl) titleEl.textContent = `${mon.name} — ${sk.skillName || sk.ruleName}`;
    const cardTitle = document.getElementById("vfx-right-card-title");
    if (cardTitle) cardTitle.textContent = `Ajustes: ${mon.name}`;

    loadSimHeroSprite(mon.spriteUrl || `/sprites_padronizados/${mon.sprite}.webp`);
    const animObj = animationsCache.find((a) => a.id === sk.vfx) || animationsCache[0];
    setCurrentAnimationAsset(animObj);
    const ov = sk.vfx_override || {};
    if (window.MeleeWeaponAnimator) {
      if (ov.meleeEngine?.enabled === true) {
        meleeCfg = window.MeleeWeaponAnimator.normalizeConfig(ov.meleeEngine);
      } else if (ov.meleeEngine?.enabled === false) {
        meleeCfg = window.MeleeWeaponAnimator.normalizeConfig({ enabled: false });
      } else {
        const autoMe = window.MeleeWeaponAnimator.getAutoConfig(sk.hero_id, sk);
        meleeCfg = window.MeleeWeaponAnimator.normalizeConfig(autoMe || { enabled: false });
      }
    }
    syncMeleeUI();
    applyFormValues({
      scale: ov.scale ?? animObj?.scale ?? 1.0,
      scaleX: ov.scaleX,
      scaleY: ov.scaleY,
      fps: ov.fps ?? animObj?.fps ?? 20,
      startFrame: ov.startFrame ?? animObj?.startFrame ?? 0,
      endFrame: ov.endFrame ?? animObj?.endFrame ?? Math.max(0, Number(animObj?.frames || 1) - 1),
      tint: ov.tint || "",
      originMode: ov.originMode || "target",
      range: sk.range || 160,
      offsetX: ov.offsetX ?? 0,
      offsetY: ov.offsetY ?? 0,
      rotation: ov.rotation ?? 0,
      autoAim: Boolean(ov.autoAim),
      flipX: Boolean(ov.flipX)
    });
    positionTargetForRange(sk.range || 140, "nearest");
    renderLeftEntitiesList();
    renderAlsoUsedChips(sk.vfx);
    playOnce();
  }

  function loadSimMap(mapId) {
    simMapKey = mapId || "arena_do_torneio_de_beauclair";
    simMapLoaded = false;
    const mInfo = simMaps.find((m) => m.id === simMapKey);
    const primaryUrl = mInfo?.imageUrl || `/assets/maps/${simMapKey}.webp`;
    const fallbackUrl = mInfo?.fallbackUrl || `/assets/maps/${simMapKey}.png`;

    simMapImg = new Image();
    simMapImg.onload = () => { simMapLoaded = true; };
    simMapImg.onerror = () => {
      if (simMapImg.src && !simMapImg.src.endsWith(fallbackUrl)) {
        simMapImg.src = fallbackUrl;
      } else {
        console.error(`[VFX Studio] Falha ao carregar mapa '${simMapKey}'.`);
      }
    };
    simMapImg.src = primaryUrl;
  }

  function loadSimHeroSprite(urlOrKey) {
    const src = String(urlOrKey || "/sprites_padronizados/geralt.webp");
    simHeroImg = new Image();
    simHeroImg.crossOrigin = "anonymous";
    simHeroImg.onerror = () => {
      if (simHeroImg.src.endsWith(".webp")) simHeroImg.src = simHeroImg.src.replace(/\.webp$/, ".png");
    };
    simHeroImg.src = src.startsWith("/") ? src : `/sprites_padronizados/${src}.webp`;
  }

  function loadSimMonsterSprite(urlOrKey) {
    const src = String(urlOrKey || "/sprites_padronizados/vaca.webp");
    simMonsterImg = new Image();
    simMonsterImg.crossOrigin = "anonymous";
    simMonsterImg.onerror = () => {
      if (simMonsterImg.src.endsWith(".webp")) simMonsterImg.src = simMonsterImg.src.replace(/\.webp$/, ".png");
    };
    simMonsterImg.src = src.startsWith("/") ? src : `/sprites_padronizados/${src}.webp`;
  }

  function loadSlidersForLockedFrame() {
    if (!editSingleFrame) return;
    const base = preFrameLockFormVals || readFormValues();
    const ft = frameTweaks?.[String(curFrameIdx)] || {};
    const dx = Math.round(Number(ft.dx || 0));
    const dy = Math.round(Number(ft.dy || 0));
    const rot = Math.round(Number(ft.rot || 0));
    const sm = Number(ft.scaleMult || 1.0);
    const oxEl = document.getElementById("vfx-offset-x");
    const oyEl = document.getElementById("vfx-offset-y");
    const oxLbl = document.getElementById("vfx-ox-label");
    const oyLbl = document.getElementById("vfx-oy-label");
    if (oxEl) oxEl.value = dx;
    if (oyEl) oyEl.value = dy;
    if (oxLbl) oxLbl.textContent = `${dx}px`;
    if (oyLbl) oyLbl.textContent = `${dy}px`;
    const rEl = document.getElementById("vfx-rotation");
    const rLbl = document.getElementById("vfx-rot-label");
    if (rEl) rEl.value = rot;
    if (rLbl) rLbl.textContent = `${rot}°`;
    const sEl = document.getElementById("vfx-scale-slider");
    const sLbl = document.getElementById("vfx-scale-label");
    if (sEl) sEl.value = Math.max(0.2, Math.min(2.5, sm));
    if (sLbl) sLbl.textContent = `${Math.round(sm * 100)}%`;
    const wEl = document.getElementById("vfx-width-px");
    const hEl = document.getElementById("vfx-height-px");
    if (wEl) wEl.value = Math.max(24, Math.min(300, Math.round(base.widthPx * sm)));
    if (hEl) hEl.value = Math.max(24, Math.min(300, Math.round(base.heightPx * sm)));
  }

  function renderFrameTweaksBar() {
    const editBtn = document.getElementById("btn-vfx-edit-frame");
    const resetBtn = document.getElementById("btn-vfx-reset-frame");
    const dotsEl = document.getElementById("vfx-frame-tweaks-dots");
    const curKey = String(curFrameIdx);
    const hasTweak = Boolean(frameTweaks && frameTweaks[curKey]);
    if (editBtn) {
      editBtn.textContent = editSingleFrame ? `Travado no Frame F${curFrameIdx}` : `Travar Só Este Frame (F${curFrameIdx})`;
      editBtn.style.background = editSingleFrame ? "#234e52" : "#1c2530";
      editBtn.style.borderColor = editSingleFrame ? "#81e6d9" : "#4fd1c5";
    }
    if (resetBtn) resetBtn.classList.toggle("hidden", !hasTweak);
    if (dotsEl) {
      dotsEl.innerHTML = "";
      Object.keys(frameTweaks || {}).sort((a, b) => Number(a) - Number(b)).forEach((fk) => {
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = "btn-micro";
        chip.style.cssText = `padding:1px 5px; font-size:0.62rem; border-color:#4fd1c5; color:${fk === curKey ? "#fff" : "#81e6d9"}; background:${fk === curKey ? "#285e61" : "#121a1d"};`;
        chip.textContent = `F${fk}`;
        chip.title = `Ir para frame ${fk} com ajuste individual`;
        chip.addEventListener("click", () => {
          isPlaying = false;
          isLooping = false;
          curFrameIdx = Number(fk);
          if (!editSingleFrame) {
            preFrameLockFormVals = readFormValues();
            editSingleFrame = true;
          }
          loadSlidersForLockedFrame();
          updateFrameCounter();
        });
        dotsEl.appendChild(chip);
      });
    }
  }

  function updateFrameCounter() {
    const { sF, eF, count } = getActiveFrameRange();
    if (curFrameIdx < sF || curFrameIdx > eF) curFrameIdx = sF;
    const relIdx = (curFrameIdx - sF) + 1;
    const el = document.getElementById("anim-frame-counter");
    if (el) el.textContent = `Quadro ${relIdx}/${count} [F${curFrameIdx}]`;
    const scr = document.getElementById("vfx-frame-scrubber");
    if (scr) {
      scr.min = sF;
      scr.max = eF;
      scr.value = curFrameIdx;
    }
    if (editSingleFrame) loadSlidersForLockedFrame();
    renderFrameTweaksBar();
  }

  function playOnce() {
    const vals = readFormValues();
    const { sF } = getActiveFrameRange(vals);
    const dist = Math.hypot(vfxTarget.x - vfxOrigin.x, vfxTarget.y - vfxOrigin.y);
    const isRanged = vals.originMode === "projectile" && dist > 64;
    const isSelf = vals.originMode === "caster" || vals.originMode === "caster_ground";
    const inRange = isSelf || vals.range <= 0 || dist <= vals.range;
    curFrameIdx = sF;
    isLooping = false;
    isPlaying = true;
    meleeAnimStartTs = performance.now();
    meleeAnimPlaying = Boolean(meleeCfg.enabled);
    inFlightTraj = isRanged;
    trajProgress = 0;
    lastFrameTs = performance.now();
    if (inRange && !isSelf) {
      const delayMs = isRanged ? 170 : 60;
      setTimeout(() => {
        hitFlashUntil = performance.now() + 220;
        floatingDmg = {
          text: `HIT! (${Math.round(dist)}px)`,
          x: vfxTarget.x,
          y: vfxTarget.y - 68,
          until: performance.now() + 750
        };
      }, delayMs);
    }
    updateFrameCounter();
  }

  function drawSimulatorFrame(nowTs) {
    const canvas = document.getElementById("anim-test-canvas");
    if (!canvas) return;
    const c = canvas.getContext("2d");
    const W = canvas.width;
    const H = canvas.height;
    const tickDt = Math.min(0.05, Math.max(0, (nowTs - (lastSimTickTs || nowTs)) / 1000));
    lastSimTickTs = nowTs;

    if (walkTestMode && pressedKeys.size > 0) {
      freeTestMoveTarget = null;
      freeTestAttackTarget = false;
      let dx = 0;
      let dy = 0;
      if (pressedKeys.has("w") || pressedKeys.has("arrowup")) dy -= 1;
      if (pressedKeys.has("s") || pressedKeys.has("arrowdown")) dy += 1;
      if (pressedKeys.has("a") || pressedKeys.has("arrowleft")) dx -= 1;
      if (pressedKeys.has("d") || pressedKeys.has("arrowright")) dx += 1;
      if (dx !== 0 || dy !== 0) {
        const len = Math.hypot(dx, dy);
        const speed = 175;
        vfxOrigin.x = Math.max(24, Math.min(W - 24, vfxOrigin.x + (dx / len) * speed * tickDt));
        vfxOrigin.y = Math.max(56, Math.min(H - 14, vfxOrigin.y + (dy / len) * speed * tickDt));
        if (Math.abs(dx) >= Math.abs(dy)) {
          heroFacing = dx < 0 ? "left" : "right";
        } else {
          heroFacing = dy < 0 ? "up" : "down";
        }
        document.querySelectorAll(".vfx-facing-btn").forEach((b) => {
          b.classList.toggle("active", b.dataset.facing === heroFacing);
        });
        document.querySelectorAll(".vfx-minicard").forEach((b) => {
          b.classList.toggle("active", b.dataset.dir === heroFacing);
        });
        heroWalkTimer += tickDt * 1000;
        if (heroWalkTimer >= 135) {
          heroWalkTimer = 0;
          heroWalkFrame = (heroWalkFrame + 1) % 4;
        }
      }
    } else if (arenaTestMode && freeTestMoveTarget) {
      const dx = freeTestMoveTarget.x - vfxOrigin.x;
      const dy = freeTestMoveTarget.y - vfxOrigin.y;
      const distToPt = Math.hypot(dx, dy);
      const hero = heroesList.find((h) => h.id === selectedHeroId);
      const sk1 = allHeroSkills.find((s) => s.hero_id === selectedHeroId && Number(s.slot) === 1);
      const attackReach = Math.max(64, Math.min(260, Number(sk1?.range || 68)));
      if (freeTestAttackTarget && Math.hypot(vfxTarget.x - vfxOrigin.x, vfxTarget.y - vfxOrigin.y) <= attackReach) {
        const adx = vfxTarget.x - vfxOrigin.x;
        const ady = vfxTarget.y - vfxOrigin.y;
        heroFacing = Math.abs(adx) >= Math.abs(ady) ? (adx < 0 ? "left" : "right") : (ady < 0 ? "up" : "down");
        freeTestMoveTarget = null;
        freeTestAttackTarget = false;
        heroWalkFrame = 0;
        if (sk1) {
          selectHeroSkill({ ...sk1, heroName: hero?.name || selectedHeroId, heroSprite: hero?.sprite_key || selectedHeroId });
        }
        freeTestCastSlot = 1;
        freeTestCastUntil = Date.now() + 220;
        playOnce();
        renderFreeTestHotbar();
      } else if (distToPt <= 4) {
        vfxOrigin.x = freeTestMoveTarget.x;
        vfxOrigin.y = freeTestMoveTarget.y;
        freeTestMoveTarget = null;
        freeTestAttackTarget = false;
        heroWalkFrame = 0;
      } else {
        const speed = 175;
        const step = Math.min(distToPt, speed * tickDt);
        vfxOrigin.x = Math.max(24, Math.min(W - 24, vfxOrigin.x + (dx / distToPt) * step));
        vfxOrigin.y = Math.max(56, Math.min(H - 14, vfxOrigin.y + (dy / distToPt) * step));
        heroFacing = Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? "left" : "right") : (dy < 0 ? "up" : "down");
        heroWalkTimer += tickDt * 1000;
        if (heroWalkTimer >= 135) {
          heroWalkTimer = 0;
          heroWalkFrame = (heroWalkFrame + 1) % 4;
        }
      }
    } else {
      heroWalkFrame = 0;
    }

    c.clearRect(0, 0, W, H);
    c.save();
    c.imageSmoothingEnabled = arenaZoom < 2.0;
    if (arenaZoom > 1.0) {
      const focusX = vfxOrigin.x;
      const focusY = vfxOrigin.y - 24;
      const ox = W / 2 - focusX * arenaZoom;
      const oy = H / 2 - focusY * arenaZoom;
      arenaCamTransform = { scale: arenaZoom, ox, oy };
      c.translate(ox, oy);
      c.scale(arenaZoom, arenaZoom);
    } else {
      arenaCamTransform = { scale: 1, ox: 0, oy: 0 };
    }

    if (simMapLoaded && simMapImg.complete && simMapImg.naturalWidth > 0) {
      const iw = simMapImg.naturalWidth;
      const ih = simMapImg.naturalHeight;
      const scale = Math.max(W / iw, H / ih);
      const sw = W / scale;
      const sh = H / scale;
      const sx = Math.max(0, (iw - sw) / 2);
      const sy = Math.max(0, (ih - sh) / 2);
      c.drawImage(simMapImg, sx, sy, sw, sh, 0, 0, W, H);
    } else {
      c.fillStyle = "#1b1611";
      c.fillRect(0, 0, W, H);
    }

    const vals = readFormValues();
    const dist = Math.hypot(vfxTarget.x - vfxOrigin.x, vfxTarget.y - vfxOrigin.y);
    const inRange = vals.range <= 0 || dist <= vals.range;
    const ttKey = document.getElementById("vfx-target-type")?.value || "";
    const ttPreset = TARGET_TYPE_PRESETS[ttKey] || null;
    const previewAoeR = ttPreset ? ttPreset.aoe_radius : Number(activeSkill?.aoe_radius || 0);

    if (!arenaTestMode) {
      c.save();
      if (vals.range > 0) {
        c.beginPath();
        c.arc(vfxOrigin.x, vfxOrigin.y, vals.range, 0, Math.PI * 2);
        c.strokeStyle = inRange ? "rgba(72, 187, 120, 0.7)" : "rgba(245, 101, 101, 0.7)";
        c.lineWidth = 1.6;
        c.setLineDash([6, 4]);
        c.stroke();
        c.setLineDash([]);
      }
      if (previewAoeR > 0) {
        const aoeCenter = (ttPreset?.target_mode === "aoe_self" || String(activeSkill?.target_mode || "") === "aoe_self") ? vfxOrigin : vfxTarget;
        c.beginPath();
        c.arc(aoeCenter.x, aoeCenter.y, previewAoeR, 0, Math.PI * 2);
        c.fillStyle = "rgba(99, 179, 237, 0.10)";
        c.fill();
        c.strokeStyle = "rgba(99, 179, 237, 0.75)";
        c.lineWidth = 1.4;
        c.setLineDash([4, 3]);
        c.stroke();
        c.setLineDash([]);
      }
      if (dist > 8) {
        c.beginPath();
        c.moveTo(vfxOrigin.x, vfxOrigin.y - 20);
        c.lineTo(vfxTarget.x, vfxTarget.y - 20);
        c.strokeStyle = inRange ? "rgba(236, 201, 75, 0.65)" : "rgba(245, 101, 101, 0.75)";
        c.lineWidth = 1.5;
        c.stroke();
      }
      c.restore();
    }

    const distBadge = document.getElementById("vfx-sim-distance-badge");
    if (distBadge) {
      distBadge.textContent = `Distância: ${Math.round(dist)}px (${(dist / 32).toFixed(1)} tiles) • ${inRange ? "Dentro do Alcance" : "Fora do Alcance"}`;
      distBadge.style.color = inRange ? "#68d391" : "#fc8181";
    }

    const drawActor = (img, x, y, targetPx, label, rowIdx = 0, colIdx = 0, flash = false, tiltDeg = 0) => {
      c.fillStyle = "rgba(0,0,0,0.42)";
      c.beginPath();
      c.ellipse(x, y, 16, 6, 0, 0, Math.PI * 2);
      c.fill();
      if (img.complete && img.naturalWidth > 0) {
        const fw = Math.floor(img.naturalWidth / 4);
        const fh = Math.floor(img.naturalHeight / 4);
        const drawH = targetPx;
        const drawW = Math.round(fw * (drawH / Math.max(1, fh)));
        c.save();
        if (flash) c.filter = "brightness(1.85) saturate(1.4)";
        if (tiltDeg) {
          c.translate(x, y);
          c.rotate((tiltDeg * Math.PI) / 180);
          c.drawImage(img, colIdx * fw, rowIdx * fh, fw, fh, Math.round(-drawW / 2), Math.round(-drawH), drawW, drawH);
        } else {
          c.drawImage(img, colIdx * fw, rowIdx * fh, fw, fh, Math.round(x - drawW / 2), Math.round(y - drawH), drawW, drawH);
        }
        c.restore();
      }
      c.font = "bold 11px sans-serif";
      c.fillStyle = flash ? "#fc8181" : "#fff";
      c.strokeStyle = "#000";
      c.lineWidth = 3;
      c.textAlign = "center";
      c.strokeText(label, x, y - targetPx - 6);
      c.fillText(label, x, y - targetPx - 6);
    };

    const facingRowMap = { down: 0, left: 1, right: 2, up: 3 };
    const loboObj = testTargets.find((t) => t.id === "lobo" || t.sprite === "lobo");
    const monScale = Number(loboObj?.scale || 1.0);
    const monLabel = loboObj?.name || "Lobo";
    const monPx = Math.max(38, Math.min(180, Math.round(TARGET_GERALT_PX * monScale)));
    const heroLabel = editMode === "monster" ? (activeMonsterRef?.name || "Monstro") : (activeSkill?.heroName || "Herói");
    const isTargetHit = nowTs < hitFlashUntil;

    const vfxSource = pendingRedraw?.processedCanvas || (simVfxImg.complete && simVfxImg.naturalWidth > 0 ? simVfxImg : null);
    const vfxMeta = pendingRedraw || currentAnim;
    const resolvedDir = window.VfxDirectionSync
      ? window.VfxDirectionSync.resolve({
          override: buildFullOverrideObject(vals),
          manifestEntry: vfxMeta || {},
          facing: heroFacing,
          originMode: vals.originMode
        })
      : {
          offsetX: vals.offsetX,
          offsetY: vals.offsetY,
          rotation: vals.rotation,
          flipX: vals.flipX,
          flipY: Boolean(flipY),
          scaleX: vals.scaleX,
          scaleY: vals.scaleY,
          startFrame: vals.startFrame,
          endFrame: vals.endFrame,
          behindHero: Boolean(behindHero)
        };

    const sF = resolvedDir.startFrame;
    const eF = Math.max(sF, resolvedDir.endFrame);
    if (curFrameIdx < sF || curFrameIdx > eF) curFrameIdx = sF;
    const dt = Math.max(0, nowTs - (lastFrameTs || nowTs));
    if (isPlaying) {
      if (inFlightTraj) {
        trajProgress = Math.min(1, trajProgress + dt / 165);
        const sx = vfxOrigin.x + (startPin ? startPin.offX : 0);
        const sy = vfxOrigin.y + (startPin ? startPin.offY : -22);
        const ex = vfxTarget.x + (endPin ? endPin.offX : 0);
        const ey = vfxTarget.y + (endPin ? endPin.offY : -22);
        const bx = sx + (ex - sx) * trajProgress;
        const by = sy + (ey - sy) * trajProgress;
        c.save();
        c.translate(bx, by);
        c.rotate(Math.atan2(ey - sy, ex - sx));
        c.fillStyle = vals.tint || "#63b3ed";
        c.fillRect(-12, -2, 24, 4);
        c.restore();
        if (trajProgress >= 1) {
          inFlightTraj = false;
          lastFrameTs = nowTs;
        }
      } else {
        const frameDur = 1000 / Math.max(6, vals.fps);
        if (dt >= frameDur) {
          lastFrameTs = nowTs;
          curFrameIdx += 1;
          if (curFrameIdx > eF) {
            if (isLooping) curFrameIdx = sF;
            else { curFrameIdx = eF; isPlaying = false; }
          }
          updateFrameCounter();
        }
      }
    }

    const drawVfxAndGizmo = () => {
      if (!inFlightTraj && vfxSource && vfxMeta) {
        const fw = Math.max(1, vfxMeta.frameWidth || 192);
        const fh = Math.max(1, vfxMeta.frameHeight || 192);
        const cols = Math.max(1, vfxMeta.cols || Math.floor((vfxSource.width || vfxSource.naturalWidth) / fw));
        const fIdx = Math.max(sF, Math.min(eF, curFrameIdx));
        const col = fIdx % cols;
        const row = Math.floor(fIdx / cols);
        const maxDim = Math.max(fw, fh);
        const fillRatio = Math.max(0.35, Math.min(1.0, Number(vfxMeta.visualFillRatio || 0.75)));
        const fillComp = Math.max(0.85, Math.min(1.55, 0.72 / fillRatio));
        const tScaleX = (vals.basePx * fillComp * resolvedDir.scaleX) / maxDim;
        const tScaleY = (vals.basePx * fillComp * resolvedDir.scaleY) / maxDim;

        const optOffX = Number(vfxMeta.anchorOffsetX || 0) * fw * tScaleX * (resolvedDir.flipX ? -1 : 1);
        const optOffY = Number(vfxMeta.anchorOffsetY || 0) * fh * tScaleY;

        let fx = vfxTarget.x;
        let fy = vfxTarget.y - monPx * 0.34;
        if (resolvedDir.useFeetAnchor) {
          fx = vfxOrigin.x;
          fy = vfxOrigin.y;
        } else if (vals.originMode === "caster") {
          fx = vfxOrigin.x;
          fy = vfxOrigin.y - TARGET_GERALT_PX * 0.34;
        } else if (vals.originMode === "caster_ground") {
          fx = vfxOrigin.x;
          fy = vfxOrigin.y;
        } else if (vals.originMode === "ground") {
          fx = vfxTarget.x;
          fy = vfxTarget.y;
        } else if (vals.originMode === "front") {
          const fDir = { down: [0, 1], left: [-1, 0], right: [1, 0], up: [0, -1] }[heroFacing] || [1, 0];
          fx = vfxOrigin.x + fDir[0] * 28;
          fy = (vfxOrigin.y - TARGET_GERALT_PX * 0.34) + fDir[1] * 20;
        }

        const fTweak = frameTweaks?.[String(fIdx)] || null;
        const ftScale = (fTweak?.scaleMult && Number(fTweak.scaleMult) > 0) ? Number(fTweak.scaleMult) : 1.0;
        const ftDx = Number(fTweak?.dx || 0) * (resolvedDir.flipX ? -1 : 1);
        const ftDy = Number(fTweak?.dy || 0);
        const ftRot = Number(fTweak?.rot || 0) * (resolvedDir.flipX ? -1 : 1);

        const cx = fx - optOffX + resolvedDir.offsetX + ftDx;
        const cy = fy - optOffY + resolvedDir.offsetY + ftDy;
        const dw = fw * tScaleX * ftScale;
        const dh = fh * tScaleY * ftScale;
        const aimRad = vals.autoAim ? Math.atan2(vfxTarget.y - vfxOrigin.y, vfxTarget.x - vfxOrigin.x) : 0;
        const rotRad = aimRad + ((resolvedDir.rotation + ftRot) * Math.PI) / 180;

        gizmoState = {
          cx, cy, dw, dh, rotRad,
          anchorFx: fx, anchorFy: fy,
          optOffX, optOffY,
          resolvedOffsetX: resolvedDir.offsetX,
          resolvedOffsetY: resolvedDir.offsetY,
          resolvedRot: resolvedDir.rotation,
          baseDw: fw * tScaleX,
          baseDh: fh * tScaleY,
          fIdx,
          flipX: Boolean(resolvedDir.flipX),
          useFeetAnchor: Boolean(resolvedDir.useFeetAnchor),
          basePx: vals.basePx, fillComp, maxDim, fw, fh
        };

        c.save();
        c.translate(cx, cy);
        c.rotate(rotRad);
        if (resolvedDir.flipX || resolvedDir.flipY) c.scale(resolvedDir.flipX ? -1 : 1, resolvedDir.flipY ? -1 : 1);
        c.drawImage(vfxSource, col * fw, row * fh, fw, fh, -dw / 2, -dh / 2, dw, dh);
        if (vals.tint) {
          c.globalCompositeOperation = "source-atop";
          c.fillStyle = vals.tint;
          c.globalAlpha = 0.45;
          c.fillRect(-dw / 2, -dh / 2, dw, dh);
        }
        c.restore();

        // Gizmo Visual Interativo (oculto no Modo Teste Livre)
        if (!arenaTestMode && document.getElementById("chk-vfx-gizmo")?.checked) {
          c.save();
          c.translate(cx, cy);
          c.rotate(rotRad);
          c.strokeStyle = editSingleFrame ? "#4fd1c5" : (editSingleDir ? "#63b3ed" : "#ecc94b");
          c.lineWidth = editSingleFrame ? 2.0 : 1.4;
          c.setLineDash([4, 3]);
          c.strokeRect(-dw / 2, -dh / 2, dw, dh);
          c.setLineDash([]);
          if (stageTool === "resize") {
            c.beginPath();
            c.moveTo(0, -dh / 2);
            c.lineTo(0, -dh / 2 - 20);
            c.stroke();
            c.fillStyle = "#63b3ed";
            c.beginPath();
            c.arc(0, -dh / 2 - 20, 5.5, 0, Math.PI * 2);
            c.fill();
            c.stroke();
            const pts = [
              [-dw / 2, -dh / 2], [0, -dh / 2], [dw / 2, -dh / 2],
              [dw / 2, 0], [dw / 2, dh / 2], [0, dh / 2],
              [-dw / 2, dh / 2], [-dw / 2, 0]
            ];
            c.fillStyle = editSingleFrame ? "#4fd1c5" : (editSingleDir ? "#63b3ed" : "#ecc94b");
            for (const [hx, hy] of pts) {
              c.fillRect(hx - 4, hy - 4, 8, 8);
              c.strokeRect(hx - 4, hy - 4, 8, 8);
            }
          }
          c.restore();
        }
      }
    };

    const useMeleeEngine = Boolean(meleeCfg.enabled && window.MeleeWeaponAnimator);
    let meleeProg = 0.45;
    let meleePose = null;
    const meleeWImg = useMeleeEngine ? getWeaponImage(meleeCfg.weaponId) : null;
    const meleeOffImg = (useMeleeEngine && meleeCfg.offhandId) ? getWeaponImage(meleeCfg.offhandId) : null;
    const meleeArcImg = useMeleeEngine ? getWeaponImage("vfx_slash_arc") : null;
    if (useMeleeEngine) {
      if (meleeAnimPlaying || isLooping) {
        if (!meleeAnimStartTs) meleeAnimStartTs = nowTs;
        const elapsed = Math.max(0, nowTs - meleeAnimStartTs);
        meleeProg = elapsed / Math.max(120, meleeCfg.durationMs);
        if (meleeProg >= 1) {
          if (isLooping) {
            meleeAnimStartTs = nowTs;
            meleeProg = 0;
          } else {
            meleeProg = 1;
            meleeAnimPlaying = false;
          }
        }
      }
      meleePose = window.MeleeWeaponAnimator.samplePose({
        motion: meleeCfg.motion,
        facing: heroFacing,
        progress: meleeProg,
        config: meleeCfg
      });
    }

    if (useMeleeEngine) {
      window.MeleeWeaponAnimator.drawCanvas2DLayer(c, "behind", {
        heroX: vfxOrigin.x,
        heroY: vfxOrigin.y,
        facing: heroFacing,
        progress: meleeProg,
        config: meleeCfg,
        weaponImg: meleeWImg,
        offhandImg: meleeOffImg,
        arcImg: meleeArcImg,
        weaponMeta: weaponsManifest[meleeCfg.weaponId],
        offhandMeta: weaponsManifest[meleeCfg.offhandId],
        arcMeta: weaponsManifest.vfx_slash_arc
      });
    } else if (resolvedDir.behindHero) {
      drawVfxAndGizmo();
    }
    const heroDrawX = vfxOrigin.x + (meleePose ? meleePose.heroOffsetX : 0);
    const heroDrawY = vfxOrigin.y + (meleePose ? meleePose.heroOffsetY : 0);
    drawActor(simHeroImg, heroDrawX, heroDrawY, TARGET_GERALT_PX, heroLabel, facingRowMap[heroFacing] ?? 0, heroWalkFrame, false, meleePose?.bodyTiltDeg || 0);
    if (!(editMode === "skill" && String(activeSkill?.target_mode || "").toLowerCase() === "self")) {
      const meleeHitFlash = Boolean(useMeleeEngine && meleeCfg.hitFlash && meleeAnimPlaying && meleePose?.isHitWindow);
      drawActor(simMonsterImg, vfxTarget.x, vfxTarget.y, monPx, monLabel, 0, 0, isTargetHit || meleeHitFlash);
    }
    if (useMeleeEngine) {
      window.MeleeWeaponAnimator.drawCanvas2DLayer(c, "front", {
        heroX: vfxOrigin.x,
        heroY: vfxOrigin.y,
        facing: heroFacing,
        progress: meleeProg,
        config: meleeCfg,
        weaponImg: meleeWImg,
        offhandImg: meleeOffImg,
        arcImg: meleeArcImg,
        weaponMeta: weaponsManifest[meleeCfg.weaponId],
        offhandMeta: weaponsManifest[meleeCfg.offhandId],
        arcMeta: weaponsManifest.vfx_slash_arc
      });
    } else if (!resolvedDir.behindHero) {
      drawVfxAndGizmo();
    }
    if (floatingDmg && nowTs < floatingDmg.until) {
      const prog = 1 - (floatingDmg.until - nowTs) / 750;
      c.save();
      c.font = "bold 12px sans-serif";
      c.fillStyle = "#ecc94b";
      c.strokeStyle = "#000";
      c.lineWidth = 3;
      c.textAlign = "center";
      c.globalAlpha = Math.max(0, 1 - prog * 0.7);
      const fyTxt = floatingDmg.y - prog * 24;
      c.strokeText(floatingDmg.text, floatingDmg.x, fyTxt);
      c.fillText(floatingDmg.text, floatingDmg.x, fyTxt);
      c.restore();
    }
    // Faixa de dica WASD removida do canvas para liberar 100% da visao do mapa (dica exibida no rodape)
    c.restore();

    // Desenha pinos PARTIDA / CHEGADA quando marcados (ocultos no Modo Teste Livre)
    if (!arenaTestMode && startPin) {
      const px = vfxOrigin.x + startPin.offX;
      const py = vfxOrigin.y + startPin.offY;
      c.fillStyle = "#48bb78";
      c.beginPath(); c.arc(px, py, 5, 0, Math.PI * 2); c.fill();
      c.font = "bold 9px sans-serif"; c.fillText("PARTIDA", px, py - 8);
    }
    if (!arenaTestMode && endPin) {
      const px = vfxTarget.x + endPin.offX;
      const py = vfxTarget.y + endPin.offY;
      c.fillStyle = "#fc8181";
      c.beginPath(); c.arc(px, py, 5, 0, Math.PI * 2); c.fill();
      c.font = "bold 9px sans-serif"; c.fillText("CHEGADA", px, py - 8);
    }

    // Mini-strip ao vivo das 4 direcoes (BAIXO | ESQ | DIR | CIMA)
    const fullOvForMini = buildFullOverrideObject(vals);
    const facingMiniRow = { down: 0, left: 1, right: 2, up: 3 };
    for (const mDir of ["down", "left", "right", "up"]) {
      const mCvs = document.getElementById(`vfx-mini-${mDir}`);
      if (!mCvs) continue;
      const mc = mCvs.getContext("2d");
      const mW = mCvs.width;
      const mH = mCvs.height;
      mc.clearRect(0, 0, mW, mH);
      mc.fillStyle = "#16110d";
      mc.fillRect(0, 0, mW, mH);

      const mRes = window.VfxDirectionSync
        ? window.VfxDirectionSync.resolve({
            override: fullOvForMini,
            manifestEntry: vfxMeta || {},
            facing: mDir,
            originMode: vals.originMode
          })
        : resolvedDir;
      const badgeEl = document.getElementById(`vfx-mini-badge-${mDir}`);
      if (badgeEl) {
        if (useMeleeEngine) {
          badgeEl.textContent = "60 FPS";
          badgeEl.style.color = "#ecc94b";
        } else {
          const isManual = Boolean(dirOverrides?.[mDir]) || directionalMode === "none";
          badgeEl.textContent = isManual ? "MANUAL" : "AUTO";
          badgeEl.style.color = isManual ? "#fbd38d" : "#9ae6b4";
        }
      }
      const mx = mW * 0.5;
      const my = mH * 0.80;
      const mScale = 0.85;
      const drawMiniHero = () => {
        if (!simHeroImg.complete || simHeroImg.naturalWidth <= 0) return;
        const hfw = Math.floor(simHeroImg.naturalWidth / 4);
        const hfh = Math.floor(simHeroImg.naturalHeight / 4);
        const dh = Math.round(TARGET_GERALT_PX * mScale);
        const dw = Math.round(hfw * (dh / Math.max(1, hfh)));
        mc.drawImage(simHeroImg, 0, (facingMiniRow[mDir] ?? 0) * hfh, hfw, hfh, Math.round(mx - dw / 2), Math.round(my - dh), dw, dh);
      };
      const drawMiniVfx = () => {
        if (!vfxSource || !vfxMeta) return;
        const fw = Math.max(1, vfxMeta.frameWidth || 192);
        const fh = Math.max(1, vfxMeta.frameHeight || 192);
        const cols = Math.max(1, vfxMeta.cols || Math.floor((vfxSource.width || vfxSource.naturalWidth) / fw));
        const msF = mRes.startFrame;
        const meF = Math.max(msF, mRes.endFrame);
        const span = Math.max(1, meF - msF + 1);
        const relStep = isPlaying ? Math.max(0, curFrameIdx - sF) : Math.floor(span / 2);
        const mfIdx = msF + (relStep % span);
        const col = mfIdx % cols;
        const row = Math.floor(mfIdx / cols);
        const maxDim = Math.max(fw, fh);
        const fillRatio = Math.max(0.35, Math.min(1.0, Number(vfxMeta.visualFillRatio || 0.75)));
        const fillComp = Math.max(0.85, Math.min(1.55, 0.72 / fillRatio));
        const tScaleX = (vals.basePx * fillComp * mRes.scaleX) / maxDim;
        const tScaleY = (vals.basePx * fillComp * mRes.scaleY) / maxDim;
        const mTweak = frameTweaks?.[String(mfIdx)] || null;
        const mFtScale = (mTweak?.scaleMult && Number(mTweak.scaleMult) > 0) ? Number(mTweak.scaleMult) : 1.0;
        const mFtDx = Number(mTweak?.dx || 0) * (mRes.flipX ? -1 : 1);
        const mFtDy = Number(mTweak?.dy || 0);
        const mFtRot = Number(mTweak?.rot || 0) * (mRes.flipX ? -1 : 1);
        const mdw = fw * tScaleX * mScale * mFtScale;
        const mdh = fh * tScaleY * mScale * mFtScale;

        let mfx = mx;
        let mfy = my - (TARGET_GERALT_PX * mScale) * 0.34;
        if (mRes.useFeetAnchor) {
          mfx = mx;
          mfy = my;
        } else if (vals.originMode === "front") {
          const fd = { down: [0, 1], left: [-1, 0], right: [1, 0], up: [0, -1] }[mDir] || [1, 0];
          mfx = mx + fd[0] * 28 * mScale;
          mfy = my - (TARGET_GERALT_PX * mScale) * 0.34 + fd[1] * 20 * mScale;
        }
        const mcx = mfx + (mRes.offsetX + mFtDx) * mScale;
        const mcy = mfy + (mRes.offsetY + mFtDy) * mScale;
        mc.save();
        mc.translate(mcx, mcy);
        mc.rotate(((mRes.rotation + mFtRot) * Math.PI) / 180);
        if (mRes.flipX || mRes.flipY) mc.scale(mRes.flipX ? -1 : 1, mRes.flipY ? -1 : 1);
        mc.drawImage(vfxSource, col * fw, row * fh, fw, fh, -mdw / 2, -mdh / 2, mdw, mdh);
        mc.restore();
      };
      if (useMeleeEngine) {
        const mPose = window.MeleeWeaponAnimator.samplePose({ motion: meleeCfg.motion, facing: mDir, progress: meleeProg, config: meleeCfg });
        mc.save();
        mc.translate(mx, my);
        mc.scale(mScale, mScale);
        mc.translate(-mx, -my);
        window.MeleeWeaponAnimator.drawCanvas2DLayer(mc, "behind", {
          heroX: mx, heroY: my, facing: mDir, progress: meleeProg, config: meleeCfg,
          weaponImg: meleeWImg, offhandImg: meleeOffImg, arcImg: meleeArcImg,
          weaponMeta: weaponsManifest[meleeCfg.weaponId], offhandMeta: weaponsManifest[meleeCfg.offhandId], arcMeta: weaponsManifest.vfx_slash_arc
        });
        mc.restore();
        if (simHeroImg.complete && simHeroImg.naturalWidth > 0) {
          const hfw = Math.floor(simHeroImg.naturalWidth / 4);
          const hfh = Math.floor(simHeroImg.naturalHeight / 4);
          const dh = Math.round(TARGET_GERALT_PX * mScale);
          const dw = Math.round(hfw * (dh / Math.max(1, hfh)));
          mc.drawImage(simHeroImg, 0, (facingMiniRow[mDir] ?? 0) * hfh, hfw, hfh, Math.round(mx + mPose.heroOffsetX * mScale - dw / 2), Math.round(my + mPose.heroOffsetY * mScale - dh), dw, dh);
        }
        mc.save();
        mc.translate(mx, my);
        mc.scale(mScale, mScale);
        mc.translate(-mx, -my);
        window.MeleeWeaponAnimator.drawCanvas2DLayer(mc, "front", {
          heroX: mx, heroY: my, facing: mDir, progress: meleeProg, config: meleeCfg,
          weaponImg: meleeWImg, offhandImg: meleeOffImg, arcImg: meleeArcImg,
          weaponMeta: weaponsManifest[meleeCfg.weaponId], offhandMeta: weaponsManifest[meleeCfg.offhandId], arcMeta: weaponsManifest.vfx_slash_arc
        });
        mc.restore();
      } else if (mRes.behindHero) {
        drawMiniVfx();
        drawMiniHero();
      } else {
        drawMiniHero();
        drawMiniVfx();
      }
    }

    rafId = requestAnimationFrame(drawSimulatorFrame);
  }

  function applyChromaKeyOnCanvas(rawImg, cols, rows, fw, fh, tolerance = 95) {
    const outW = cols * fw;
    const outH = rows * fh;
    const cvs = document.createElement("canvas");
    cvs.width = outW;
    cvs.height = outH;
    const ctx2d = cvs.getContext("2d");
    ctx2d.drawImage(rawImg, 0, 0, outW, outH);
    const imgData = ctx2d.getImageData(0, 0, outW, outH);
    const d = imgData.data;
    const tol = Number(tolerance || 95);

    for (let i = 0; i < d.length; i += 4) {
      const r = d[i];
      const g = d[i + 1];
      const b = d[i + 2];
      const greenDom = g - Math.max(r, b);
      if (greenDom > 24 && g > 70) {
        const dist = Math.hypot(r, 255 - g, b);
        if (dist < tol * 1.45) {
          d[i + 3] = 0;
        } else if (dist < tol * 1.95) {
          const alphaFactor = Math.max(0, Math.min(1, (dist - tol * 1.45) / (tol * 0.5)));
          d[i + 3] = Math.round(d[i + 3] * alphaFactor);
          d[i + 1] = Math.min(g, Math.max(r, b));
        }
      }
    }
    ctx2d.putImageData(imgData, 0, 0);
    return cvs;
  }

  async function refreshGeminiStatus() {
    const badge = document.getElementById("vfx-gemini-status-badge");
    const hint = document.getElementById("vfx-gemini-missing-hint");
    try {
      const st = await apiFetch("/api/admin/vfx/gemini-status");
      if (st?.configured) {
        if (badge) {
          badge.textContent = `Gemini Online (${st.model})`;
          badge.style.background = "#22543d";
          badge.style.color = "#9ae6b4";
        }
        hint?.classList.add("hidden");
      } else {
        const varName = st?.envVarName || "GEMINI_API_KEY";
        if (badge) {
          badge.textContent = `${varName} ausente no servidor`;
          badge.style.background = "#744210";
          badge.style.color = "#fbd38d";
        }
        if (hint) {
          hint.textContent = `Configure ${varName} no .env ou Square Cloud para ativar o Assistente Gemini.`;
          hint.classList.remove("hidden");
        }
      }
    } catch {
      if (badge) {
        badge.textContent = "Status Gemini indisponível";
        badge.style.background = "#742a2a";
        badge.style.color = "#fed7d7";
      }
    }
  }

  const GALLERY_CATEGORIES = [
    { key: "all", label: "Todas" },
    { key: "Explosões", label: "Explosões" },
    { key: "Impactos", label: "Impactos" },
    { key: "Cortes", label: "Cortes" },
    { key: "Magias", label: "Magias" },
    { key: "Cargas", label: "Cargas" },
    { key: "Cura e Buffs", label: "Cura e Buffs" },
    { key: "Fumaça", label: "Fumaça" },
    { key: "Status", label: "Status" },
    { key: "Pickups", label: "Pickups" },
    { key: "Símbolos UI", label: "Símbolos UI" },
    { key: "Clássicas", label: "Clássicas (RPG Maker)" },
    { key: "Personalizadas", label: "Personalizadas / IA" }
  ];

  const ELEMENT_FILTER_TAGS = [
    { key: "all", label: "Todos" },
    { key: "fire", label: "Fogo" },
    { key: "ice", label: "Gelo" },
    { key: "lightning", label: "Raio" },
    { key: "poison", label: "Veneno" },
    { key: "arcane", label: "Arcano" },
    { key: "blood", label: "Sangue" },
    { key: "holy", label: "Sagrado" }
  ];

  function countForGalleryCat(key) {
    if (key === "all") return animationsCache.length;
    if (key === "Clássicas") return animationsCache.filter((a) => a.pack !== "aw_vfx" && a.packType !== "custom").length;
    if (key === "Personalizadas") return animationsCache.filter((a) => a.packType === "custom").length;
    return animationsCache.filter((a) => a.category === key).length;
  }

  function renderGalleryCategories() {
    const bar = document.getElementById("vfx-gallery-categories");
    if (!bar) return;
    bar.innerHTML = "";
    GALLERY_CATEGORIES.forEach((cat) => {
      const count = countForGalleryCat(cat.key);
      if (cat.key !== "all" && count === 0) return;
      const b = document.createElement("button");
      b.type = "button";
      b.className = `vfx-gal-cat-btn ${galCategory === cat.key ? "active" : ""}`;
      b.innerHTML = `<span>${escapeHtml(cat.label)}</span><span class="vfx-num" style="font-size:0.68rem; opacity:0.75;">${count}</span>`;
      b.addEventListener("click", () => {
        galCategory = cat.key;
        renderGalleryCategories();
        renderGalleryModal();
      });
      bar.appendChild(b);
    });
  }

  function renderGalleryTags() {
    const bar = document.getElementById("vfx-gallery-tags");
    if (!bar) return;
    bar.innerHTML = "";
    ELEMENT_FILTER_TAGS.forEach((el) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = `btn-micro ${galTag === el.key ? "active" : ""}`;
      b.style.cssText = `padding:4px 9px; font-size:0.70rem; ${galTag === el.key ? "border-color:#c5a059; color:#f6e05e; background:#262018; font-weight:700;" : "background:#181512; border-color:#3a3024; color:#b8ad99;"}`;
      b.textContent = el.label;
      b.addEventListener("click", () => {
        galTag = el.key;
        renderGalleryTags();
        renderGalleryModal();
      });
      bar.appendChild(b);
    });
  }

  function renderGalleryModal() {
    const grid = document.getElementById("vfx-gallery-grid");
    if (!grid) return;
    const q = galSearch.trim().toLowerCase();
    const list = animationsCache.filter((a) => {
      if (galCategory === "Clássicas" && (a.pack === "aw_vfx" || a.packType === "custom")) return false;
      if (galCategory === "Personalizadas" && a.packType !== "custom") return false;
      if (galCategory !== "all" && galCategory !== "Clássicas" && galCategory !== "Personalizadas" && a.category !== galCategory) return false;
      if (galTag !== "all" && !(a.tags || []).includes(galTag)) return false;
      if (q) {
        const hay = `${a.id} ${a.name} ${a.pack || ""} ${a.category || ""} ${a.url || ""} ${(a.tags || []).join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (!list.length) {
      grid.innerHTML = `<div style="grid-column:1/-1; padding:32px; text-align:center; color:#9e9482;">Nenhuma animação encontrada para o filtro selecionado.</div>`;
      return;
    }

    grid.innerHTML = "";
    list.forEach((a) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = `vfx-gallery-card ${currentAnim?.id === a.id ? "active" : ""}`;
      const cvs = document.createElement("canvas");
      cvs.width = 96;
      cvs.height = 96;
      cvs.style.cssText = "width:96px; height:96px; background:#0b0907; border:1px solid #262421; border-radius:4px; flex-shrink:0;";

      const cleanTitle = String(a.name || a.id)
        .replace(/^anim_aw_[a-z]+_/, "")
        .replace(/^30FPS_FA01_\d+_/i, "")
        .replace(/^60FPS_FA01_\d+_/i, "")
        .replace(/_/g, " ");

      const metaRow = document.createElement("div");
      metaRow.style.cssText = "width:100%; display:flex; flex-direction:column; gap:2px; text-align:left;";
      metaRow.innerHTML = `
        <span style="font-size:0.71rem; font-weight:700; color:#f3e9d2; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escapeHtml(cleanTitle)}</span>
        <div style="display:flex; justify-content:space-between; align-items:center; gap:4px; font-size:0.62rem; color:#9e9482;">
          <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escapeHtml(a.category || a.pack || "VFX")}</span>
          <span class="vfx-num" style="color:#c5a059; flex-shrink:0;">${Number(a.fps || 15)}fps/${Number(a.frames || 1)}q</span>
        </div>
      `;

      card.appendChild(cvs);
      card.appendChild(metaRow);

      const img = new Image();
      const drawFrame = (fIdx) => {
        const c = cvs.getContext("2d");
        c.clearRect(0, 0, 96, 96);
        if (!img.complete || img.naturalWidth <= 0) return;
        const fw = Math.max(1, a.frameWidth || 192);
        const fh = Math.max(1, a.frameHeight || 192);
        const cols = Math.max(1, a.cols || Math.floor(img.naturalWidth / fw));
        const col = fIdx % cols;
        const row = Math.floor(fIdx / cols);
        c.drawImage(img, col * fw, row * fh, fw, fh, 6, 6, 84, 84);
      };
      img.onload = () => drawFrame(Math.floor((a.startFrame + a.endFrame) / 2));
      img.src = a.url;

      let hoverTimer = null;
      card.addEventListener("mouseenter", () => {
        let f = a.startFrame;
        clearInterval(hoverTimer);
        hoverTimer = setInterval(() => {
          drawFrame(f);
          f = f >= a.endFrame ? a.startFrame : f + 1;
        }, Math.round(1000 / Math.max(8, a.fps || 15)));
      });
      card.addEventListener("mouseleave", () => {
        clearInterval(hoverTimer);
        drawFrame(Math.floor((a.startFrame + a.endFrame) / 2));
      });
      card.addEventListener("click", () => {
        clearInterval(hoverTimer);
        setCurrentAnimationAsset(a, { autoDetect: true });
        document.getElementById("modal-vfx-gallery")?.classList.add("hidden");
        playOnce();
      });
      grid.appendChild(card);
    });
  }

  async function saveCurrentVfx() {
    if (!currentAnim) return;
    const vals = readFormValues();
    try {
      const ovPayload = buildFullOverrideObject(vals);

      let res;
      if (editMode === "skill" && activeSkill) {
        const ttKey = document.getElementById("vfx-target-type")?.value || "";
        const ttPreset = TARGET_TYPE_PRESETS[ttKey] || null;
        res = await apiFetch("/api/admin/vfx/save-skill-override", {
          method: "POST",
          headers: getHeaders(true),
          body: JSON.stringify({
            skillId: activeSkill.id,
            animation_id: currentAnim.id,
            range: vals.range,
            ...(ttPreset ? { target_mode: ttPreset.target_mode, aoe_radius: ttPreset.aoe_radius } : {}),
            vfx_override: ovPayload
          })
        });
      } else if (editMode === "monster" && activeMonsterRef) {
        res = await apiFetch("/api/admin/vfx/save-monster-skill", {
          method: "POST",
          headers: getHeaders(true),
          body: JSON.stringify({
            monsterId: activeMonsterRef.monsterId,
            sourceType: activeMonsterRef.sourceType,
            skillKey: activeMonsterRef.skillKey,
            ruleIndex: activeMonsterRef.ruleIndex,
            actionIndex: activeMonsterRef.actionIndex,
            vfx: currentAnim.id,
            vfx_override: ovPayload
          })
        });
      } else {
        return;
      }
      if (!res?.ok) throw new Error(res?.error || "Falha ao salvar VFX.");
      pendingGeminiSuggestion = null;
      document.getElementById("vfx-gemini-preview-banner")?.classList.add("hidden");
      showToast(res.message || "DB OK • Cache OK • Jogo Sincronizado", "success");
      await loadAnimations({ preserveSelection: true });
    } catch (err) {
      await customAlert("Erro ao salvar VFX", err.message || String(err));
    }
  }

  async function loadAnimations({ preserveSelection = false } = {}) {
    try {
      const prevSkillId = activeSkill?.id;
      const prevMonKey = activeMonsterRef ? `${activeMonsterRef.monsterId}:${activeMonsterRef.skillKey || ""}:${activeMonsterRef.ruleIndex ?? ""}` : null;
      const [snap] = await Promise.all([
        apiFetch("/api/admin/vfx/usage"),
        refreshGeminiStatus()
      ]);

      manifestData = snap.manifest || {};
      pvfxCatalog = snap.pvfx || { effects: [] };
      weaponsManifest = snap.weapons || {};
      Object.keys(weaponsManifest).forEach((wid) => getWeaponImage(wid));
      renderMeleeWeaponsGrid();
      usageMap = snap.usageMap || {};
      heroesList = snap.heroes || [];
      monstersList = snap.monsters || [];
      allHeroSkills = snap.allHeroSkills || [];
      testTargets = snap.testTargets || [];
      simMaps = snap.simMaps || [];
      ctx.state.pvfxCatalog = pvfxCatalog;

      animationsCache = buildAnimationsList();
      ctx.state.animationsCache = animationsCache;

      loadSimMonsterSprite("lobo");
      loadSimMap("arena_do_torneio_de_beauclair");

      if (preserveSelection && editMode === "skill" && prevSkillId) {
        const sk = allHeroSkills.find((s) => s.id === prevSkillId);
        if (sk) return selectHeroSkill(sk);
      }
      if (preserveSelection && editMode === "monster" && prevMonKey) {
        const m = monstersList.find((x) => prevMonKey.startsWith(`${x.id}:`));
        const sk = m?.skills?.find((s) => `${m.id}:${s.skillKey || ""}:${s.ruleIndex ?? ""}` === prevMonKey);
        if (m && sk) return selectMonsterSkill(m, sk);
      }

      const defaultHero = heroesList.find((h) => h.id === "geralt") || heroesList[0];
      if (defaultHero) {
        selectedHeroId = defaultHero.id;
        const firstSk = allHeroSkills.find((s) => s.hero_id === defaultHero.id);
        if (firstSk) selectHeroSkill(firstSk);
      } else {
        renderLeftEntitiesList();
      }
    } catch (e) {
      console.error("[VFX Studio] Erro ao carregar /api/admin/vfx/usage:", e);
    }
  }

  // Event bindings: Tabs, Search, 4-Direction Hero Facing, Presets
  document.querySelectorAll(".vfx-source-tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".vfx-source-tab").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      leftSource = btn.dataset.source || "heroes";
      renderLeftEntitiesList();
    });
  });

  document.getElementById("vfx-search-input")?.addEventListener("input", (e) => {
    searchQuery = e.target.value || "";
    renderLeftEntitiesList();
  });

  document.querySelectorAll(".vfx-facing-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".vfx-facing-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      heroFacing = btn.dataset.facing || "down";
      playOnce();
    });
  });

  document.querySelectorAll(".vfx-preset-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const p = MMORPG_PRESETS[btn.dataset.preset];
      if (!p) return;
      const basePx = (p.range > 0 && p.range <= 105) || Number(activeSkill?.slot) === 1 ? 76 : 96;
      const vals = readFormValues();
      applyFormValues({
        ...vals,
        originMode: p.originMode,
        scaleX: p.widthPx / basePx,
        scaleY: p.heightPx / basePx,
        fps: p.fps,
        range: p.range,
        rotation: p.rotation,
        autoAim: p.autoAim,
        flipX: p.flipX,
        offsetX: 0,
        offsetY: 0
      });
      positionTargetForRange(p.range, p.range === 0 ? "self" : "nearest");
      if ((btn.dataset.preset === "melee_slash" || btn.dataset.preset === "heavy_impact") && directionalMode !== "sheet4x4") {
        directionalMode = "auto4";
        nativeFacing = "right";
        leftMirrorMode = "flipX";
        dirForward = 24;
        dirSide = 0;
        dirTorsoY = -26;
        dirPerspectiveY = 0.85;
        dirAngle = 0;
        dirOverrides = {};
        editSingleDir = false;
      }
      baseFormCache = readFormValues();
      syncDirectionalUI();
      playOnce();
    });
  });

  // Controles de Sincronia Direcional (Espaco Local Canonico + Folha 4x4 + Desvincular + Copiar)
  document.querySelectorAll(".vfx-dirmode-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      directionalMode = btn.dataset.dirmode || "none";
      if (directionalMode !== "none" && !baseFormCache) baseFormCache = readFormValues();
      syncDirectionalUI();
      playOnce();
    });
  });

  document.getElementById("vfx-dir-native")?.addEventListener("change", (e) => {
    nativeFacing = e.target.value || "right";
    syncDirectionalUI();
    playOnce();
  });
  document.getElementById("vfx-dir-mirror")?.addEventListener("change", (e) => {
    leftMirrorMode = e.target.value === "rotate180" ? "rotate180" : "flipX";
    syncDirectionalUI();
    playOnce();
  });
  document.getElementById("vfx-dir-forward")?.addEventListener("input", (e) => {
    dirForward = parseInt(e.target.value || "24", 10) || 0;
    const l = document.getElementById("vfx-dir-fwd-lbl");
    if (l) l.textContent = `${dirForward}px`;
  });
  document.getElementById("vfx-dir-side")?.addEventListener("input", (e) => {
    dirSide = parseInt(e.target.value || "0", 10) || 0;
    const l = document.getElementById("vfx-dir-side-lbl");
    if (l) l.textContent = `${dirSide}px`;
  });
  document.getElementById("vfx-dir-torsoy")?.addEventListener("input", (e) => {
    dirTorsoY = parseInt(e.target.value || "-26", 10) || 0;
    const l = document.getElementById("vfx-dir-torsoy-lbl");
    if (l) l.textContent = `${dirTorsoY}px`;
  });
  document.getElementById("vfx-dir-persp")?.addEventListener("input", (e) => {
    dirPerspectiveY = Math.max(0.5, Math.min(1.2, parseFloat(e.target.value || "0.85") || 0.85));
    const l = document.getElementById("vfx-dir-persp-lbl");
    if (l) l.textContent = Number(dirPerspectiveY).toFixed(2);
  });
  document.getElementById("vfx-dir-angle")?.addEventListener("input", (e) => {
    dirAngle = parseInt(e.target.value || "0", 10) || 0;
    const l = document.getElementById("vfx-dir-angle-lbl");
    if (l) l.textContent = `${dirAngle}°`;
  });

  document.getElementById("btn-vfx-autogen-dirs")?.addEventListener("click", () => {
    const vals = readFormValues();
    if (window.VfxDirectionSync && gizmoState) {
      const local = window.VfxDirectionSync.worldToLocal(
        heroFacing,
        {
          offsetX: gizmoState.resolvedOffsetX ?? vals.offsetX,
          offsetY: gizmoState.resolvedOffsetY ?? (vals.offsetY - 24),
          rotation: gizmoState.resolvedRot ?? vals.rotation
        },
        { nativeFacing, leftMirrorMode, torsoY: dirTorsoY, perspectiveY: dirPerspectiveY }
      );
      dirForward = Math.max(-80, Math.min(120, local.forward));
      dirSide = Math.max(-80, Math.min(80, local.side));
      dirAngle = Math.max(-180, Math.min(180, local.angle));
    }
    editSingleDir = false;
    baseFormCache = vals;
    directionalMode = "auto4";
    dirOverrides = {};
    syncDirectionalUI();
    playOnce();
    showToast(`3 direções geradas automaticamente a partir de ${heroFacing.toUpperCase()}!`, "success");
  });

  const switchTestFacing = (dir) => {
    heroFacing = dir || "down";
    document.querySelectorAll(".vfx-facing-btn").forEach((b) => b.classList.toggle("active", b.dataset.facing === heroFacing));
    document.querySelectorAll(".vfx-minicard").forEach((b) => b.classList.toggle("active", b.dataset.dir === heroFacing));
    loadSingleDirSlidersForFacing();
    playOnce();
  };
  document.querySelectorAll(".vfx-quicktest-dir").forEach((btn) => {
    btn.addEventListener("click", () => switchTestFacing(btn.dataset.dir));
  });

  document.getElementById("chk-vfx-edit-single-dir")?.addEventListener("change", (e) => {
    const wantUnlink = Boolean(e.target.checked);
    if (wantUnlink) {
      if (!baseFormCache) baseFormCache = readFormValues();
      if (!dirOverrides[heroFacing] && window.VfxDirectionSync) {
        const res = window.VfxDirectionSync.resolve({
          override: buildFullOverrideObject(baseFormCache),
          manifestEntry: pendingRedraw || currentAnim || {},
          facing: heroFacing,
          originMode: baseFormCache.originMode
        });
        dirOverrides = {
          ...(dirOverrides || {}),
          [heroFacing]: {
            locked: false,
            offsetX: res.offsetX,
            offsetY: res.offsetY,
            rotation: res.rotation,
            flipX: res.flipX,
            flipY: res.flipY,
            scaleX: res.scaleX,
            scaleY: res.scaleY,
            behindHero: res.behindHero
          }
        };
      }
      editSingleDir = true;
      loadSingleDirSlidersForFacing();
    } else {
      if (dirOverrides && dirOverrides[heroFacing]) {
        const next = { ...dirOverrides };
        delete next[heroFacing];
        dirOverrides = next;
      }
      editSingleDir = false;
      if (baseFormCache) applyFormValues(baseFormCache);
      syncDirectionalUI();
      playOnce();
    }
  });

  document.getElementById("chk-vfx-behind-hero")?.addEventListener("change", (e) => {
    const chk = Boolean(e.target.checked);
    if (editSingleDir) commitSingleDirField({ behindHero: chk });
    else behindHero = chk;
    syncDirectionalUI();
  });

  document.getElementById("btn-vfx-reset-cur-dir")?.addEventListener("click", () => {
    if (dirOverrides && dirOverrides[heroFacing]) {
      const next = { ...dirOverrides };
      delete next[heroFacing];
      dirOverrides = next;
    }
    loadSingleDirSlidersForFacing();
    playOnce();
  });

  // Modal: Copiar Ajuste desta Skill para Outros Heróis
  const renderCloneModal = () => {
    if (editMode !== "skill" || !activeSkill) return;
    const listEl = document.getElementById("vfx-clone-targets-list");
    const srcLbl = document.getElementById("vfx-clone-source-label");
    if (srcLbl) srcLbl.textContent = `Origem: ${activeSkill.heroName} [${activeSkill.slot}] ${activeSkill.name}`;
    if (!listEl) return;
    listEl.innerHTML = "";
    const curSlot = Number(activeSkill.slot || 1);
    const candidates = allHeroSkills
      .filter((s) => s.id !== activeSkill.id && Number(s.slot) === curSlot)
      .sort((a, b) => String(a.hero_id).localeCompare(String(b.hero_id)));

    candidates.forEach((s) => {
      const hObj = heroesList.find((h) => h.id === s.hero_id);
      const row = document.createElement("label");
      row.style.cssText = "display:flex; align-items:center; gap:6px; background:#140f0b; border:1px solid #3c2e21; border-radius:4px; padding:5px 8px; font-size:0.74rem; color:#f7fafc; cursor:pointer;";
      row.innerHTML = `<input type="checkbox" class="vfx-clone-chk" value="${s.id}" style="width:auto;"> <span><strong>${hObj?.name || s.hero_id}</strong> <span style="color:#a0aec0;">[${s.slot}] ${s.name}</span></span>`;
      listEl.appendChild(row);
    });
  };
  document.getElementById("btn-vfx-open-clone")?.addEventListener("click", () => {
    if (editMode !== "skill" || !activeSkill) {
      showToast("Selecione uma habilidade de herói primeiro.", "warning");
      return;
    }
    renderCloneModal();
    document.getElementById("modal-vfx-clone-heroes")?.classList.remove("hidden");
  });
  document.getElementById("btn-close-vfx-clone")?.addEventListener("click", () => {
    document.getElementById("modal-vfx-clone-heroes")?.classList.add("hidden");
  });
  document.getElementById("btn-vfx-clone-cancel")?.addEventListener("click", () => {
    document.getElementById("modal-vfx-clone-heroes")?.classList.add("hidden");
  });
  document.getElementById("btn-vfx-clone-select-all")?.addEventListener("click", () => {
    document.querySelectorAll(".vfx-clone-chk").forEach((c) => { c.checked = true; });
  });
  document.getElementById("btn-vfx-clone-clear-all")?.addEventListener("click", () => {
    document.querySelectorAll(".vfx-clone-chk").forEach((c) => { c.checked = false; });
  });
  document.getElementById("btn-vfx-clone-confirm")?.addEventListener("click", async () => {
    if (!activeSkill) return;
    const ids = [...document.querySelectorAll(".vfx-clone-chk:checked")].map((c) => c.value);
    if (!ids.length) {
      showToast("Marque pelo menos 1 herói de destino.", "warning");
      return;
    }
    try {
      await saveCurrentVfx();
      const res = await apiFetch("/api/admin/vfx/clone-skill-override", {
        method: "POST",
        headers: getHeaders(true),
        body: JSON.stringify({ sourceSkillId: activeSkill.id, targetSkillIds: ids })
      });
      if (!res?.ok) throw new Error(res?.error || "Falha ao clonar ajuste.");
      document.getElementById("modal-vfx-clone-heroes")?.classList.add("hidden");
      showToast(res.message || `Copiado para ${res.updatedCount} habilidade(s)!`, "success");
      await loadAnimations({ preserveSelection: true });
    } catch (err) {
      await customAlert("Erro ao copiar ajuste", err.message || String(err));
    }
  });

  // Listeners do Motor Híbrido Melee 60 FPS (Seletor Arma na Mão | VFX / Magia)
  document.getElementById("btn-vfx-mode-melee")?.addEventListener("click", () => {
    if (!meleeCfg.enabled) {
      const autoMe = (editMode === "skill" && activeSkill)
        ? window.MeleeWeaponAnimator?.getAutoConfig?.(activeSkill.hero_id, activeSkill)
        : null;
      if (autoMe) meleeCfg = window.MeleeWeaponAnimator.normalizeConfig(autoMe);
      else meleeCfg.enabled = true;
    }
    syncMeleeUI();
    playOnce();
  });
  document.getElementById("btn-vfx-mode-vfx")?.addEventListener("click", () => {
    meleeCfg.enabled = false;
    syncMeleeUI();
    playOnce();
  });
  document.getElementById("vfx-melee-arc-enabled")?.addEventListener("change", (e) => {
    meleeCfg.arcEnabled = Boolean(e.target.checked);
    syncMeleeUI();
    playOnce();
  });
  document.getElementById("vfx-melee-offhand")?.addEventListener("change", (e) => {
    meleeCfg.offhandId = e.target.value || "";
    playOnce();
  });
  document.getElementById("vfx-melee-hitflash")?.addEventListener("change", (e) => {
    meleeCfg.hitFlash = Boolean(e.target.checked);
  });
  document.querySelectorAll(".vfx-melee-motion-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      meleeCfg.motion = btn.dataset.motion || "slash";
      syncMeleeUI();
      playOnce();
    });
  });
  document.getElementById("vfx-melee-len")?.addEventListener("input", (e) => {
    meleeCfg.lengthPx = parseInt(e.target.value || "46", 10) || 46;
    const lbl = document.getElementById("vfx-melee-len-lbl");
    if (lbl) lbl.textContent = `${meleeCfg.lengthPx}px`;
  });
  document.getElementById("vfx-melee-dur")?.addEventListener("input", (e) => {
    meleeCfg.durationMs = parseInt(e.target.value || "200", 10) || 200;
    const lbl = document.getElementById("vfx-melee-dur-lbl");
    if (lbl) lbl.textContent = `${meleeCfg.durationMs}ms`;
  });
  document.getElementById("vfx-melee-lunge")?.addEventListener("input", (e) => {
    meleeCfg.lungePx = parseInt(e.target.value || "6", 10) || 0;
    const lbl = document.getElementById("vfx-melee-lunge-lbl");
    if (lbl) lbl.textContent = `${meleeCfg.lungePx}px`;
  });
  document.getElementById("vfx-melee-hx")?.addEventListener("input", (e) => {
    meleeCfg.handOffsetX = parseInt(e.target.value || "0", 10) || 0;
    const lbl = document.getElementById("vfx-melee-hx-lbl");
    if (lbl) lbl.textContent = `${meleeCfg.handOffsetX}px`;
  });
  document.getElementById("vfx-melee-hy")?.addEventListener("input", (e) => {
    meleeCfg.handOffsetY = parseInt(e.target.value || "0", 10) || 0;
    const lbl = document.getElementById("vfx-melee-hy-lbl");
    if (lbl) lbl.textContent = `${meleeCfg.handOffsetY}px`;
  });
  document.querySelectorAll(".vfx-melee-tint-swatch").forEach((b) => {
    b.addEventListener("click", () => {
      meleeCfg.arcTint = b.dataset.tint || "#ffffff";
      const cp = document.getElementById("vfx-melee-tint");
      if (cp) cp.value = meleeCfg.arcTint;
      playOnce();
    });
  });
  document.getElementById("vfx-melee-tint")?.addEventListener("input", (e) => {
    meleeCfg.arcTint = e.target.value || "#ffffff";
  });

  // Dimensão Geral / Largura / Altura / Manter Proporção (com suporte a Trava de Frame Único)
  const commitFrameScaleMult = (mult) => {
    const fk = String(curFrameIdx);
    frameTweaks = { ...(frameTweaks || {}), [fk]: { ...(frameTweaks?.[fk] || {}), scaleMult: Math.max(0.2, Math.min(3.0, Math.round(mult * 100) / 100)) } };
    renderFrameTweaksBar();
  };

  document.getElementById("vfx-scale-slider")?.addEventListener("input", (e) => {
    const mult = parseFloat(e.target.value || "1.0");
    const lbl = document.getElementById("vfx-scale-label");
    if (lbl) lbl.textContent = `${Math.round(mult * 100)}%`;
    const basePx = editSingleFrame && preFrameLockFormVals ? preFrameLockFormVals.widthPx : getBasePxForSkill();
    const px = Math.max(24, Math.min(300, Math.round(basePx * mult)));
    const wEl = document.getElementById("vfx-width-px");
    const hEl = document.getElementById("vfx-height-px");
    if (wEl) wEl.value = px;
    if (hEl) hEl.value = px;
    if (editSingleFrame) commitFrameScaleMult(mult);
  });

  document.getElementById("vfx-width-px")?.addEventListener("input", (e) => {
    const w = parseInt(e.target.value || "96", 10) || 96;
    if (document.getElementById("vfx-keep-ratio")?.checked) {
      const hEl = document.getElementById("vfx-height-px");
      if (hEl) hEl.value = w;
    }
    if (editSingleFrame && preFrameLockFormVals) {
      commitFrameScaleMult(w / Math.max(24, preFrameLockFormVals.widthPx));
    }
  });

  document.getElementById("vfx-height-px")?.addEventListener("input", (e) => {
    const h = parseInt(e.target.value || "96", 10) || 96;
    if (document.getElementById("vfx-keep-ratio")?.checked) {
      const wEl = document.getElementById("vfx-width-px");
      if (wEl) wEl.value = h;
    }
    if (editSingleFrame && preFrameLockFormVals) {
      commitFrameScaleMult(h / Math.max(24, preFrameLockFormVals.heightPx));
    }
  });

  document.getElementById("vfx-target-type")?.addEventListener("change", (e) => {
    const preset = TARGET_TYPE_PRESETS[e.target.value];
    if (!preset) return;
    const rngEl = document.getElementById("vfx-range-slider");
    const rngLbl = document.getElementById("vfx-range-label");
    if (rngEl) rngEl.value = preset.range;
    if (rngLbl) rngLbl.textContent = `${preset.range}px (${(preset.range / 32).toFixed(1)}t)`;
    if (preset.target_mode === "self" || preset.target_mode === "aoe_self") {
      const origEl = document.getElementById("vfx-origin");
      if (origEl) origEl.value = "caster";
    }
    positionTargetForRange(preset.range, preset.target_mode);
    playOnce();
  });

  document.getElementById("vfx-range-slider")?.addEventListener("input", (e) => {
    const r = parseInt(e.target.value || "85", 10) || 0;
    const lbl = document.getElementById("vfx-range-label");
    if (lbl) lbl.textContent = `${r}px (${(r / 32).toFixed(1)}t)`;
  });

  document.getElementById("vfx-fps-slider")?.addEventListener("input", (e) => {
    const lbl = document.getElementById("vfx-fps-label");
    if (lbl) lbl.textContent = String(e.target.value || "24");
  });
  document.getElementById("vfx-offset-x")?.addEventListener("input", (e) => {
    const v = parseInt(e.target.value || "0", 10) || 0;
    const lbl = document.getElementById("vfx-ox-label");
    if (lbl) lbl.textContent = `${v}px`;
    if (editSingleFrame) {
      const fk = String(curFrameIdx);
      frameTweaks = { ...(frameTweaks || {}), [fk]: { ...(frameTweaks?.[fk] || {}), dx: v } };
      renderFrameTweaksBar();
      return;
    }
    commitSingleDirField({ offsetX: v });
  });
  document.getElementById("vfx-offset-y")?.addEventListener("input", (e) => {
    const v = parseInt(e.target.value || "0", 10) || 0;
    const lbl = document.getElementById("vfx-oy-label");
    if (lbl) lbl.textContent = `${v}px`;
    if (editSingleFrame) {
      const fk = String(curFrameIdx);
      frameTweaks = { ...(frameTweaks || {}), [fk]: { ...(frameTweaks?.[fk] || {}), dy: v } };
      renderFrameTweaksBar();
      return;
    }
    commitSingleDirField({ offsetY: v });
  });
  document.getElementById("vfx-rotation")?.addEventListener("input", (e) => {
    const v = parseInt(e.target.value || "0", 10) || 0;
    const lbl = document.getElementById("vfx-rot-label");
    if (lbl) lbl.textContent = `${v}°`;
    if (editSingleFrame) {
      const fk = String(curFrameIdx);
      frameTweaks = { ...(frameTweaks || {}), [fk]: { ...(frameTweaks?.[fk] || {}), rot: v } };
      renderFrameTweaksBar();
      return;
    }
    commitSingleDirField({ rotation: v });
  });
  document.getElementById("vfx-flip-x")?.addEventListener("change", (e) => {
    commitSingleDirField({ flipX: Boolean(e.target.checked) });
  });

  const syncFrameSliders = () => {
    const sfEl = document.getElementById("vfx-start-frame");
    const efEl = document.getElementById("vfx-end-frame");
    let sf = parseInt(sfEl?.value || "0", 10) || 0;
    let ef = parseInt(efEl?.value || "0", 10) || 0;
    if (ef < sf) { ef = sf; if (efEl) efEl.value = ef; }
    updateFrameControlsBounds(currentAnim, sf, ef);
    curFrameIdx = sf;
    updateFrameCounter();
  };
  document.getElementById("vfx-start-frame")?.addEventListener("input", syncFrameSliders);
  document.getElementById("vfx-end-frame")?.addEventListener("input", syncFrameSliders);

  document.querySelectorAll(".vfx-tint-swatch").forEach((btn) => {
    btn.addEventListener("click", () => {
      const hex = btn.dataset.tint || "#ffffff";
      const col = document.getElementById("vfx-tint-color");
      const lbl = document.getElementById("vfx-tint-hex");
      if (col) col.value = hex;
      if (lbl) lbl.textContent = hex;
      playOnce();
    });
  });
  document.getElementById("vfx-tint-color")?.addEventListener("input", (e) => {
    const lbl = document.getElementById("vfx-tint-hex");
    if (lbl) lbl.textContent = e.target.value;
  });
  document.getElementById("vfx-tint-clear")?.addEventListener("click", () => {
    const col = document.getElementById("vfx-tint-color");
    const lbl = document.getElementById("vfx-tint-hex");
    if (col) col.value = "#ffffff";
    if (lbl) lbl.textContent = "Original";
    playOnce();
  });

  document.getElementById("btn-save-vfx")?.addEventListener("click", saveCurrentVfx);
  document.getElementById("btn-vfx-reset-override")?.addEventListener("click", async () => {
    if (editMode === "skill" && activeSkill) {
      const res = await apiFetch("/api/admin/vfx/save-skill-override", {
        method: "POST",
        headers: getHeaders(true),
        body: JSON.stringify({ skillId: activeSkill.id, vfx_override: null })
      });
      if (res?.ok) {
        showToast("Resetado para o padrão global.", "success");
        await loadAnimations({ preserveSelection: true });
      }
    }
  });

  document.getElementById("btn-trigger-vfx-test")?.addEventListener("click", playOnce);
  document.getElementById("vfx-origin")?.addEventListener("change", () => {
    syncDirectionalUI();
    playOnce();
  });

  // Abas da Coluna Direita (Basico | Avancado | Gemini IA)
  document.querySelectorAll(".vfx-right-tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.vfxRtab || "basic";
      document.querySelectorAll(".vfx-right-tab-btn").forEach((b) => b.classList.toggle("active", b === btn));
      document.querySelectorAll(".vfx-right-pane").forEach((p) => p.classList.toggle("active", p.id === `vfx-rtab-${target}`));
    });
  });

  // Clique nos 4 mini-cards e nos botoes de direcao do topo
  document.querySelectorAll(".vfx-facing-btn").forEach((btn) => {
    btn.addEventListener("click", () => switchTestFacing(btn.dataset.facing));
  });
  document.querySelectorAll(".vfx-minicard").forEach((btn) => {
    btn.addEventListener("click", () => switchTestFacing(btn.dataset.dir));
  });

  // Toggle Loop ON/OFF
  const loopBtn = document.getElementById("btn-vfx-loop");
  const syncLoopBtn = () => {
    if (!loopBtn) return;
    loopBtn.textContent = isLooping ? "Loop ON" : "Loop OFF";
    loopBtn.style.background = isLooping ? "#2b6cb0" : "#2d3748";
    loopBtn.style.borderColor = isLooping ? "#63b3ed" : "#718096";
  };
  loopBtn?.addEventListener("click", () => {
    isLooping = !isLooping;
    if (isLooping) {
      const { sF } = getActiveFrameRange();
      curFrameIdx = sF;
      isPlaying = true;
      inFlightTraj = false;
      lastFrameTs = performance.now();
    } else {
      isPlaying = false;
    }
    syncLoopBtn();
  });

  // Toggle Caixa Visual ON/OFF
  const gizmoBtn = document.getElementById("btn-vfx-gizmo-toggle");
  const gizmoChk = document.getElementById("chk-vfx-gizmo");
  const syncGizmoBtn = () => {
    if (!gizmoBtn || !gizmoChk) return;
    const on = Boolean(gizmoChk.checked);
    gizmoBtn.textContent = on ? "Caixa Visual ON" : "Caixa Visual OFF";
    gizmoBtn.style.background = on ? "#2f855a" : "#2d3748";
    gizmoBtn.style.borderColor = on ? "#68d391" : "#718096";
  };
  gizmoBtn?.addEventListener("click", () => {
    if (!gizmoChk) return;
    gizmoChk.checked = !gizmoChk.checked;
    syncGizmoBtn();
  });

  document.getElementById("btn-vfx-reset-pos")?.addEventListener("click", () => {
    vfxOrigin = { x: 200, y: 235 };
    vfxTarget = { x: 350, y: 235 };
    switchTestFacing("right");
  });

  function pushUndoSnapshot() {
    const vals = readFormValues();
    undoStack.push({
      formVals: JSON.parse(JSON.stringify(vals)),
      directionalMode,
      nativeFacing,
      leftMirrorMode,
      dirForward,
      dirSide,
      dirTorsoY,
      dirPerspectiveY,
      dirAngle,
      behindHero,
      flipY,
      dirOverrides: JSON.parse(JSON.stringify(dirOverrides || {})),
      frameTweaks: JSON.parse(JSON.stringify(frameTweaks || {}))
    });
    if (undoStack.length > 25) undoStack.shift();
  }

  function undoLastChange() {
    const snap = undoStack.pop();
    if (!snap) {
      showToast("Nada para desfazer.", "info");
      return;
    }
    directionalMode = snap.directionalMode;
    nativeFacing = snap.nativeFacing;
    leftMirrorMode = snap.leftMirrorMode;
    dirForward = snap.dirForward;
    dirSide = snap.dirSide;
    dirTorsoY = snap.dirTorsoY;
    dirPerspectiveY = snap.dirPerspectiveY;
    dirAngle = snap.dirAngle;
    behindHero = snap.behindHero;
    flipY = snap.flipY;
    dirOverrides = snap.dirOverrides || {};
    frameTweaks = snap.frameTweaks || {};
    editSingleFrame = false;
    editSingleDir = Boolean(dirOverrides[heroFacing]);
    applyFormValues(snap.formVals);
    baseFormCache = snap.formVals;
    syncDirectionalUI();
    updateFrameCounter();
    playOnce();
    showToast("Alteração desfeita.", "info");
  }

  document.getElementById("btn-vfx-undo")?.addEventListener("click", undoLastChange);

  const stepFrame = (delta) => {
    const { sF, eF } = getActiveFrameRange();
    isPlaying = false;
    isLooping = false;
    if (delta < 0) curFrameIdx = curFrameIdx <= sF ? eF : curFrameIdx - 1;
    else curFrameIdx = curFrameIdx >= eF ? sF : curFrameIdx + 1;
    updateFrameCounter();
  };

  const toggleEditSingleFrame = () => {
    if (!editSingleFrame) {
      preFrameLockFormVals = readFormValues();
      editSingleFrame = true;
      isPlaying = false;
      isLooping = false;
      loadSlidersForLockedFrame();
    } else {
      editSingleFrame = false;
      if (preFrameLockFormVals) {
        applyFormValues(preFrameLockFormVals);
        preFrameLockFormVals = null;
      }
    }
    renderFrameTweaksBar();
  };

  const resetCurrentFrameTweak = () => {
    const fk = String(curFrameIdx);
    if (frameTweaks && frameTweaks[fk]) {
      pushUndoSnapshot();
      const next = { ...frameTweaks };
      delete next[fk];
      frameTweaks = next;
      if (editSingleFrame) loadSlidersForLockedFrame();
      renderFrameTweaksBar();
      showToast(`Ajuste do frame F${fk} removido.`, "info");
    }
  };

  document.getElementById("btn-vfx-frame-prev")?.addEventListener("click", () => stepFrame(-1));
  document.getElementById("btn-vfx-frame-next")?.addEventListener("click", () => stepFrame(1));
  document.getElementById("btn-vfx-edit-frame")?.addEventListener("click", toggleEditSingleFrame);
  document.getElementById("btn-vfx-reset-frame")?.addEventListener("click", resetCurrentFrameTweak);

  document.querySelectorAll(".vfx-tool-btn").forEach((btn) => {
    btn.addEventListener("click", () => setStageTool(btn.dataset.tool || "move"));
  });

  document.getElementById("btn-vfx-zoom-in")?.addEventListener("click", () => setArenaZoom(arenaZoom + 0.5));
  document.getElementById("btn-vfx-zoom-out")?.addEventListener("click", () => setArenaZoom(arenaZoom - 0.5));
  document.getElementById("btn-vfx-zoom-reset")?.addEventListener("click", () => setArenaZoom(1.0));

  function renderFreeTestHotbar() {
    const bar = document.getElementById("vfx-freetest-hotbar");
    if (!bar) return;
    if (!arenaTestMode || editMode !== "skill") {
      bar.classList.add("hidden");
      return;
    }
    const hero = heroesList.find((h) => h.id === selectedHeroId);
    const skills = allHeroSkills.filter((s) => s.hero_id === selectedHeroId).sort((a, b) => Number(a.slot) - Number(b.slot));
    bar.innerHTML = "";
    for (let slot = 1; slot <= 8; slot++) {
      const sk = skills.find((s) => Number(s.slot) === slot);
      const b = document.createElement("button");
      b.type = "button";
      const isCastFlash = freeTestCastSlot === slot && Date.now() < freeTestCastUntil;
      b.className = `vfx-freetest-slot ${activeSkill && Number(activeSkill.slot) === slot ? "active" : ""}${isCastFlash ? " is-casting" : ""}`;
      b.title = sk ? `[${slot}] ${sk.name}` : `Slot ${slot}`;
      b.innerHTML = `<strong style="color:#c5a059;">[${slot}]</strong><span>${escapeHtml(sk?.name || "—")}</span>`;
      b.addEventListener("click", () => {
        if (sk) {
          selectHeroSkill({ ...sk, heroName: hero?.name || selectedHeroId, heroSprite: hero?.sprite_key || selectedHeroId });
        }
        freeTestCastSlot = slot;
        freeTestCastUntil = Date.now() + 220;
        playOnce();
        renderFreeTestHotbar();
      });
      bar.appendChild(b);
    }
    bar.classList.remove("hidden");
  }

  function updateFreeTestZoomLabel() {
    const lbl = document.getElementById("vfx-ft-zoom-label");
    if (lbl) lbl.textContent = `${arenaZoom.toFixed(1)}x`;
  }

  function setArenaTestMode(free) {
    const next = Boolean(free);
    const grid = document.querySelector(".vfx-studio-grid");
    if (next && !arenaTestMode) {
      preFreeTestEditState = {
        arenaZoom,
        vfxOrigin: { ...vfxOrigin },
        vfxTarget: { ...vfxTarget },
        heroFacing
      };
      dragInfo = null;
      pathPickStep = 0;
      freeTestMoveTarget = null;
      freeTestAttackTarget = false;
      setArenaZoom(1.4);
      updateFreeTestZoomLabel();
    } else if (!next && arenaTestMode) {
      pressedKeys.clear();
      freeTestMoveTarget = null;
      freeTestAttackTarget = false;
      dragInfo = null;
      if (preFreeTestEditState) {
        vfxOrigin = { ...preFreeTestEditState.vfxOrigin };
        vfxTarget = { ...preFreeTestEditState.vfxTarget };
        heroFacing = preFreeTestEditState.heroFacing || "down";
        setArenaZoom(preFreeTestEditState.arenaZoom ?? 1.0);
        preFreeTestEditState = null;
      }
    }
    arenaTestMode = next;
    grid?.classList.toggle("vfx-freetest-active", arenaTestMode);
    if (simCanvas) simCanvas.style.cursor = arenaTestMode ? "pointer" : "grab";

    const editBtn = document.getElementById("btn-vfx-arena-edit");
    const freeBtn = document.getElementById("btn-vfx-arena-freetest");
    if (editBtn) {
      editBtn.classList.toggle("active", !arenaTestMode);
      editBtn.style.background = !arenaTestMode ? "#2b2116" : "transparent";
      editBtn.style.borderColor = !arenaTestMode ? "#c5a059" : "transparent";
      editBtn.style.color = !arenaTestMode ? "#f6e05e" : "#b8ad99";
    }
    if (freeBtn) {
      freeBtn.classList.toggle("active", arenaTestMode);
      freeBtn.style.background = arenaTestMode ? "#2b2116" : "transparent";
      freeBtn.style.borderColor = arenaTestMode ? "#c5a059" : "transparent";
      freeBtn.style.color = arenaTestMode ? "#f6e05e" : "#b8ad99";
    }
    renderFreeTestHotbar();
    drawSimulatorFrame(performance.now());
  }

  document.getElementById("btn-vfx-arena-edit")?.addEventListener("click", () => setArenaTestMode(false));
  document.getElementById("btn-vfx-arena-freetest")?.addEventListener("click", () => setArenaTestMode(true));
  document.getElementById("btn-vfx-ft-zoom-out")?.addEventListener("click", () => { setArenaZoom(arenaZoom - 0.2); updateFreeTestZoomLabel(); });
  document.getElementById("btn-vfx-ft-zoom-in")?.addEventListener("click", () => { setArenaZoom(arenaZoom + 0.2); updateFreeTestZoomLabel(); });
  document.getElementById("btn-vfx-ft-reset-pos")?.addEventListener("click", () => {
    freeTestMoveTarget = null;
    freeTestAttackTarget = false;
    vfxOrigin = { x: 260, y: 240 };
    vfxTarget = { x: 315, y: 240 };
    heroFacing = "right";
    drawSimulatorFrame(performance.now());
  });

  window.addEventListener("keydown", (ev) => {
    const galModal = document.getElementById("modal-vfx-gallery");
    if (ev.key === "Escape" && galModal && !galModal.classList.contains("hidden")) {
      galModal.classList.add("hidden");
      return;
    }
    if (!walkTestMode) return;
    const tabEl = document.getElementById("tab-animations");
    if (!tabEl || !tabEl.classList.contains("active")) return;
    const tag = String(document.activeElement?.tagName || "").toUpperCase();
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

    const k = String(ev.key || "").toLowerCase();
    if ((ev.ctrlKey || ev.metaKey) && k === "z") {
      ev.preventDefault();
      undoLastChange();
      return;
    }
    if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) {
      ev.preventDefault();
      pressedKeys.add(k);
      return;
    }
    if (ev.code === "Space" || k === " ") {
      ev.preventDefault();
      if (arenaTestMode) {
        const hero = heroesList.find((h) => h.id === selectedHeroId);
        const sk1 = allHeroSkills.find((s) => s.hero_id === selectedHeroId && Number(s.slot) === 1);
        if (sk1) {
          selectHeroSkill({ ...sk1, heroName: hero?.name || selectedHeroId, heroSprite: hero?.sprite_key || selectedHeroId });
        }
        renderFreeTestHotbar();
      }
      playOnce();
      return;
    }
    if (/^[1-8]$/.test(k)) {
      ev.preventDefault();
      const slotNum = Number(k);
      const hero = heroesList.find((h) => h.id === selectedHeroId);
      const sk = allHeroSkills.find((s) => s.hero_id === selectedHeroId && Number(s.slot) === slotNum);
      if (sk) {
        selectHeroSkill({ ...sk, heroName: hero?.name || selectedHeroId, heroSprite: hero?.sprite_key || selectedHeroId });
        playOnce();
      } else {
        playOnce();
      }
      renderFreeTestHotbar();
    }
  });
  window.addEventListener("keyup", (ev) => {
    pressedKeys.delete(String(ev.key || "").toLowerCase());
  });
  window.addEventListener("blur", () => pressedKeys.clear());
  document.getElementById("vfx-frame-scrubber")?.addEventListener("input", (e) => {
    isPlaying = false;
    curFrameIdx = parseInt(e.target.value || "0", 10) || 0;
    updateFrameCounter();
  });

  document.getElementById("vfx-sim-map-select")?.addEventListener("change", (e) => loadSimMap(e.target.value));
  document.getElementById("vfx-sim-enemy-select")?.addEventListener("change", (e) => loadSimMonsterSprite(e.target.value));

  // Marcar Partida e Chegada (Clicar no Mapa)
  document.getElementById("btn-vfx-pick-path")?.addEventListener("click", () => {
    const btn = document.getElementById("btn-vfx-pick-path");
    if (pathPickStep > 0) {
      pathPickStep = 0;
      if (btn) btn.textContent = "Marcar Partida e Chegada (Clicar no Mapa)";
    } else {
      pathPickStep = 1;
      if (btn) btn.textContent = "Clique 1: Marcar PARTIDA no mapa...";
    }
  });

  // Galeria Completa
  document.getElementById("btn-open-vfx-gallery")?.addEventListener("click", () => {
    renderGalleryCategories();
    renderGalleryTags();
    renderGalleryModal();
    document.getElementById("modal-vfx-gallery")?.classList.remove("hidden");
  });
  document.getElementById("btn-close-vfx-gallery")?.addEventListener("click", () => {
    document.getElementById("modal-vfx-gallery")?.classList.add("hidden");
  });
  document.querySelectorAll(".vfx-gal-tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".vfx-gal-tab").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      galFilter = btn.dataset.gal || "all_anim";
      renderGalleryModal();
    });
  });
  document.getElementById("vfx-gal-search")?.addEventListener("input", (e) => {
    galSearch = e.target.value || "";
    renderGalleryModal();
  });

  // Gizmo Interativo + Partida/Chegada + Drag Herói/Alvo no Canvas
  const simCanvas = document.getElementById("anim-test-canvas");
  if (simCanvas) {
    const getCanvasCoords = (ev) => {
      const r = simCanvas.getBoundingClientRect();
      let x = ((ev.clientX - r.left) / r.width) * simCanvas.width;
      let y = ((ev.clientY - r.top) / r.height) * simCanvas.height;
      if (arenaCamTransform.scale > 1.0) {
        x = (x - arenaCamTransform.ox) / arenaCamTransform.scale;
        y = (y - arenaCamTransform.oy) / arenaCamTransform.scale;
      }
      return {
        x: Math.max(0, Math.min(simCanvas.width, x)),
        y: Math.max(0, Math.min(simCanvas.height, y))
      };
    };

    simCanvas.addEventListener("wheel", (ev) => {
      ev.preventDefault();
      const delta = ev.deltaY < 0 ? 0.25 : -0.25;
      setArenaZoom(arenaZoom + delta);
    }, { passive: false });

    const toLocalGizmo = (pt) => {
      const dx = pt.x - gizmoState.cx;
      const dy = pt.y - gizmoState.cy;
      const cos = Math.cos(-gizmoState.rotRad);
      const sin = Math.sin(-gizmoState.rotRad);
      return { lx: dx * cos - dy * sin, ly: dx * sin + dy * cos };
    };

    simCanvas.addEventListener("mousedown", (ev) => {
      const pt = getCanvasCoords(ev);

      if (arenaTestMode) {
        dragInfo = null;
        const distToTarget = Math.hypot(pt.x - vfxTarget.x, pt.y - (vfxTarget.y - 24));
        const hero = heroesList.find((h) => h.id === selectedHeroId);
        const sk1 = allHeroSkills.find((s) => s.hero_id === selectedHeroId && Number(s.slot) === 1);
        if (distToTarget <= 42) {
          const adx = vfxTarget.x - vfxOrigin.x;
          const ady = vfxTarget.y - vfxOrigin.y;
          heroFacing = Math.abs(adx) >= Math.abs(ady) ? (adx < 0 ? "left" : "right") : (ady < 0 ? "up" : "down");
          const attackReach = Math.max(64, Math.min(260, Number(sk1?.range || 68)));
          if (Math.hypot(adx, ady) <= attackReach) {
            freeTestMoveTarget = null;
            freeTestAttackTarget = false;
            if (sk1) {
              selectHeroSkill({ ...sk1, heroName: hero?.name || selectedHeroId, heroSprite: hero?.sprite_key || selectedHeroId });
            }
            freeTestCastSlot = 1;
            freeTestCastUntil = Date.now() + 220;
            playOnce();
            renderFreeTestHotbar();
          } else {
            freeTestAttackTarget = true;
            freeTestMoveTarget = { x: vfxTarget.x, y: vfxTarget.y };
          }
        } else {
          freeTestAttackTarget = false;
          freeTestMoveTarget = {
            x: Math.max(24, Math.min((simCanvas.width || 800) - 24, pt.x)),
            y: Math.max(56, Math.min((simCanvas.height || 480) - 14, pt.y))
          };
        }
        return;
      }

      if (pathPickStep === 1) {
        startPin = { offX: Math.round(pt.x - vfxOrigin.x), offY: Math.round(pt.y - vfxOrigin.y) };
        pathPickStep = 2;
        const btn = document.getElementById("btn-vfx-pick-path");
        if (btn) btn.textContent = "Clique 2: Marcar CHEGADA no mapa...";
        return;
      }
      if (pathPickStep === 2) {
        endPin = { offX: Math.round(pt.x - vfxTarget.x), offY: Math.round(pt.y - vfxTarget.y) };
        pathPickStep = 0;
        const btn = document.getElementById("btn-vfx-pick-path");
        if (btn) btn.textContent = "Marcar Partida e Chegada (Clicar no Mapa)";
        const dist = Math.round(Math.hypot(pt.x - (vfxOrigin.x + (startPin?.offX || 0)), pt.y - (vfxOrigin.y + (startPin?.offY || 0))));
        const rngEl = document.getElementById("vfx-range-slider");
        const rngLbl = document.getElementById("vfx-range-label");
        if (rngEl) rngEl.value = Math.max(40, Math.min(450, dist));
        if (rngLbl) rngLbl.textContent = `${dist}px (${(dist / 32).toFixed(1)}t)`;
        playOnce();
        return;
      }

      if (document.getElementById("chk-vfx-gizmo")?.checked) {
        const { lx, ly } = toLocalGizmo(pt);
        const hw = gizmoState.dw / 2;
        const hh = gizmoState.dh / 2;
        const vals = readFormValues();
        if (stageTool === "resize") {
          if (Math.hypot(lx, ly - (-hh - 20)) <= 10) {
            dragInfo = { mode: "vfx_rot", startPt: pt, origVals: vals };
            return;
          }
          const handles = [
            { name: "nw", x: -hw, y: -hh, corner: true },
            { name: "n",  x: 0,   y: -hh, axis: "y" },
            { name: "ne", x: hw,  y: -hh, corner: true },
            { name: "e",  x: hw,  y: 0,   axis: "x" },
            { name: "se", x: hw,  y: hh,  corner: true },
            { name: "s",  x: 0,   y: hh,  axis: "y" },
            { name: "sw", x: -hw, y: hh,  corner: true },
            { name: "w",  x: -hw, y: 0,   axis: "x" }
          ];
          for (const h of handles) {
            if (Math.abs(lx - h.x) <= 9 && Math.abs(ly - h.y) <= 9) {
              dragInfo = { mode: "vfx_resize", handle: h, startPt: pt, origVals: vals, origDw: gizmoState.dw, origDh: gizmoState.dh };
              return;
            }
          }
        }
        if (Math.abs(lx) <= hw && Math.abs(ly) <= hh) {
          const curFt = frameTweaks?.[String(gizmoState.fIdx ?? curFrameIdx)] || {};
          dragInfo = {
            mode: "vfx_move",
            startPt: pt,
            origVals: vals,
            origResolvedOx: gizmoState.resolvedOffsetX ?? vals.offsetX,
            origResolvedOy: gizmoState.resolvedOffsetY ?? vals.offsetY,
            origFtDx: Number(curFt.dx || 0),
            origFtDy: Number(curFt.dy || 0)
          };
          return;
        }
      }

      if (Math.hypot(pt.x - vfxOrigin.x, pt.y - (vfxOrigin.y - 24)) < 32) dragInfo = { mode: "hero" };
      else if (Math.hypot(pt.x - vfxTarget.x, pt.y - (vfxTarget.y - 24)) < 36) dragInfo = { mode: "target" };
      else vfxTarget = pt;
    });

    simCanvas.addEventListener("mousemove", (ev) => {
      if (arenaTestMode || !dragInfo) return;
      const pt = getCanvasCoords(ev);
      if (dragInfo.mode === "hero") {
        vfxOrigin = pt;
      } else if (dragInfo.mode === "target") {
        vfxTarget = pt;
      } else if (dragInfo.mode === "vfx_move") {
        const dx = pt.x - dragInfo.startPt.x;
        const dy = pt.y - dragInfo.startPt.y;
        if (editSingleFrame) {
          const fk = String(gizmoState.fIdx ?? curFrameIdx);
          const signX = gizmoState.flipX ? -1 : 1;
          const nextDx = Math.max(-150, Math.min(150, Math.round((dragInfo.origFtDx || 0) + dx * signX)));
          const nextDy = Math.max(-150, Math.min(150, Math.round((dragInfo.origFtDy || 0) + dy)));
          frameTweaks = { ...(frameTweaks || {}), [fk]: { ...(frameTweaks?.[fk] || {}), dx: nextDx, dy: nextDy } };
          renderFrameTweaksBar();
          return;
        }
        const targetOx = Math.max(-160, Math.min(160, Math.round((dragInfo.origResolvedOx ?? dragInfo.origVals.offsetX) + dx)));
        const targetOy = Math.max(-160, Math.min(160, Math.round((dragInfo.origResolvedOy ?? dragInfo.origVals.offsetY) + dy)));
        if (!editSingleDir && directionalMode === "auto4" && gizmoState.useFeetAnchor && window.VfxDirectionSync) {
          const local = window.VfxDirectionSync.worldToLocal(
            heroFacing,
            { offsetX: targetOx, offsetY: targetOy, rotation: gizmoState.resolvedRot ?? dirAngle },
            { nativeFacing, leftMirrorMode, torsoY: dirTorsoY, perspectiveY: dirPerspectiveY }
          );
          dirForward = Math.max(-80, Math.min(120, local.forward));
          dirSide = Math.max(-80, Math.min(80, local.side));
          const fEl = document.getElementById("vfx-dir-forward");
          const sEl = document.getElementById("vfx-dir-side");
          const fLbl = document.getElementById("vfx-dir-fwd-lbl");
          const sLbl = document.getElementById("vfx-dir-side-lbl");
          if (fEl) fEl.value = dirForward;
          if (sEl) sEl.value = dirSide;
          if (fLbl) fLbl.textContent = `${dirForward}px`;
          if (sLbl) sLbl.textContent = `${dirSide}px`;
        } else {
          const nx = Math.max(-120, Math.min(120, targetOx));
          const ny = Math.max(-120, Math.min(120, targetOy));
          const oxEl = document.getElementById("vfx-offset-x");
          const oyEl = document.getElementById("vfx-offset-y");
          const oxLbl = document.getElementById("vfx-ox-label");
          const oyLbl = document.getElementById("vfx-oy-label");
          if (oxEl) oxEl.value = nx;
          if (oyEl) oyEl.value = ny;
          if (oxLbl) oxLbl.textContent = `${nx}px`;
          if (oyLbl) oyLbl.textContent = `${ny}px`;
          commitSingleDirField({ offsetX: nx, offsetY: ny });
        }
      } else if (dragInfo.mode === "vfx_rot") {
        const deg = Math.round((Math.atan2(pt.y - gizmoState.cy, pt.x - gizmoState.cx) * 180) / Math.PI) + 90;
        const normDeg = Math.max(-180, Math.min(180, ((deg + 180) % 360) - 180));
        if (editSingleFrame) {
          const fk = String(gizmoState.fIdx ?? curFrameIdx);
          const signX = gizmoState.flipX ? -1 : 1;
          const relRot = Math.max(-180, Math.min(180, Math.round((normDeg - (gizmoState.resolvedRot || 0)) * signX)));
          frameTweaks = { ...(frameTweaks || {}), [fk]: { ...(frameTweaks?.[fk] || {}), rot: relRot } };
          renderFrameTweaksBar();
          return;
        }
        if (!editSingleDir && directionalMode === "auto4" && window.VfxDirectionSync) {
          const local = window.VfxDirectionSync.worldToLocal(
            heroFacing,
            { offsetX: gizmoState.resolvedOffsetX ?? 0, offsetY: gizmoState.resolvedOffsetY ?? dirTorsoY, rotation: normDeg },
            { nativeFacing, leftMirrorMode, torsoY: dirTorsoY, perspectiveY: dirPerspectiveY }
          );
          dirAngle = Math.max(-180, Math.min(180, local.angle));
          const aEl = document.getElementById("vfx-dir-angle");
          const aLbl = document.getElementById("vfx-dir-angle-lbl");
          if (aEl) aEl.value = dirAngle;
          if (aLbl) aLbl.textContent = `${dirAngle}°`;
        } else {
          const rotEl = document.getElementById("vfx-rotation");
          const rotLbl = document.getElementById("vfx-rot-label");
          if (rotEl) rotEl.value = normDeg;
          if (rotLbl) rotLbl.textContent = `${normDeg}°`;
          commitSingleDirField({ rotation: normDeg });
        }
      } else if (dragInfo.mode === "vfx_resize") {
        const { lx, ly } = toLocalGizmo(pt);
        if (editSingleFrame) {
          const fk = String(gizmoState.fIdx ?? curFrameIdx);
          const baseW = Math.max(16, gizmoState.baseDw || dragInfo.origDw);
          const baseH = Math.max(16, gizmoState.baseDh || dragInfo.origDh);
          const sm = Math.max(0.2, Math.min(3.0, Math.round((((Math.abs(lx * 2) / baseW) + (Math.abs(ly * 2) / baseH)) / 2) * 100) / 100));
          frameTweaks = { ...(frameTweaks || {}), [fk]: { ...(frameTweaks?.[fk] || {}), scaleMult: sm } };
          renderFrameTweaksBar();
          return;
        }
        const keepRatio = Boolean(document.getElementById("vfx-keep-ratio")?.checked);
        let newW = dragInfo.origVals.widthPx;
        let newH = dragInfo.origVals.heightPx;
        const factorX = Math.max(0.25, Math.min(3.0, Math.abs(lx * 2) / Math.max(16, dragInfo.origDw)));
        const factorY = Math.max(0.25, Math.min(3.0, Math.abs(ly * 2) / Math.max(16, dragInfo.origDh)));

        if (dragInfo.handle.corner) {
          const f = (factorX + factorY) / 2;
          newW = Math.max(24, Math.min(300, Math.round(dragInfo.origVals.widthPx * f)));
          newH = keepRatio ? newW : Math.max(24, Math.min(300, Math.round(dragInfo.origVals.heightPx * f)));
        } else if (dragInfo.handle.axis === "x") {
          newW = Math.max(24, Math.min(300, Math.round(dragInfo.origVals.widthPx * factorX)));
          if (keepRatio) newH = newW;
        } else if (dragInfo.handle.axis === "y") {
          newH = Math.max(24, Math.min(300, Math.round(dragInfo.origVals.heightPx * factorY)));
          if (keepRatio) newW = newH;
        }
        const wEl = document.getElementById("vfx-width-px");
        const hEl = document.getElementById("vfx-height-px");
        const wLbl = document.getElementById("vfx-w-label");
        const hLbl = document.getElementById("vfx-h-label");
        if (wEl) wEl.value = newW;
        if (hEl) hEl.value = newH;
        if (wLbl) wLbl.textContent = `${newW}px`;
        if (hLbl) hLbl.textContent = `${newH}px`;
        const bPx = getBasePxForSkill();
        commitSingleDirField({
          scaleX: Math.round((newW / bPx) * 100) / 100,
          scaleY: Math.round((newH / bPx) * 100) / 100
        });
      }
    });

    window.addEventListener("mouseup", () => { dragInfo = null; });
  }

  // =========================================================================
  // EDITOR REAL DE SPRITESHEET (#modal-vfx-sheet-editor)
  // =========================================================================
  const seState = {
    open: false,
    canvas: null,
    ctx: null,
    fw: 192,
    fh: 192,
    cols: 1,
    rows: 1,
    totalFrames: 1,
    viewMode: "frame", // "frame" | "full"
    curFrame: 0,
    tool: "eraser", // "eraser" | "rect_erase" | "brush" | "eyedropper" | "pan"
    size: 8,
    opacity: 100,
    color: "#cbd5e0",
    ghostHero: false,
    zoom: 3.0,
    panX: 0,
    panY: 0,
    undoStack: [],
    redoStack: [],
    drawing: false,
    panning: false,
    spaceDown: false,
    panStart: null,
    lastSheetPt: null,
    rectStart: null,
    rectCur: null
  };

  function countAnimUsage(animId) {
    if (!animId) return 1;
    let count = 0;
    for (const sk of allHeroSkills) {
      if (sk.animation_id === animId) count += 1;
    }
    for (const m of monstersList) {
      for (const msk of (m.skills || [])) {
        if (msk.vfx === animId || msk.animation_id === animId) count += 1;
      }
    }
    return Math.max(1, count);
  }

  function sePushUndo() {
    if (!seState.ctx || !seState.canvas) return;
    seState.undoStack.push(seState.ctx.getImageData(0, 0, seState.canvas.width, seState.canvas.height));
    if (seState.undoStack.length > 25) seState.undoStack.shift();
    seState.redoStack = [];
  }

  function sePerformUndo() {
    if (!seState.ctx || seState.undoStack.length === 0) return;
    seState.redoStack.push(seState.ctx.getImageData(0, 0, seState.canvas.width, seState.canvas.height));
    const snap = seState.undoStack.pop();
    if (snap.width !== seState.canvas.width || snap.height !== seState.canvas.height) {
      seState.canvas.width = snap.width;
      seState.canvas.height = snap.height;
    }
    seState.ctx.putImageData(snap, 0, 0);
    seRenderFrameStrip();
    seDraw();
    showToast("Desfeito no Editor de Spritesheet.", "info");
  }

  function sePerformRedo() {
    if (!seState.ctx || seState.redoStack.length === 0) return;
    seState.undoStack.push(seState.ctx.getImageData(0, 0, seState.canvas.width, seState.canvas.height));
    const snap = seState.redoStack.pop();
    if (snap.width !== seState.canvas.width || snap.height !== seState.canvas.height) {
      seState.canvas.width = snap.width;
      seState.canvas.height = snap.height;
    }
    seState.ctx.putImageData(snap, 0, 0);
    seRenderFrameStrip();
    seDraw();
    showToast("Refeito no Editor de Spritesheet.", "info");
  }

  function seGetViewMetrics(cvs) {
    const W = cvs.width;
    const H = cvs.height;
    const srcW = seState.viewMode === "frame" ? seState.fw : seState.canvas.width;
    const srcH = seState.viewMode === "frame" ? seState.fh : seState.canvas.height;
    const col = seState.curFrame % seState.cols;
    const row = Math.floor(seState.curFrame / seState.cols);
    const sx = seState.viewMode === "frame" ? col * seState.fw : 0;
    const sy = seState.viewMode === "frame" ? row * seState.fh : 0;
    const drawW = srcW * seState.zoom;
    const drawH = srcH * seState.zoom;
    const dx = Math.round((W - drawW) / 2 + seState.panX);
    const dy = Math.round((H - drawH) / 2 + seState.panY);
    return { W, H, srcW, srcH, sx, sy, drawW, drawH, dx, dy, col, row };
  }

  function seScreenToSheet(clientX, clientY) {
    const cvs = document.getElementById("se-main-canvas");
    if (!cvs || !seState.canvas) return null;
    const r = cvs.getBoundingClientRect();
    const cx = ((clientX - r.left) / r.width) * cvs.width;
    const cy = ((clientY - r.top) / r.height) * cvs.height;
    const m = seGetViewMetrics(cvs);
    const localX = (cx - m.dx) / seState.zoom;
    const localY = (cy - m.dy) / seState.zoom;
    return {
      cx, cy,
      localX, localY,
      sheetX: m.sx + localX,
      sheetY: m.sy + localY
    };
  }

  function seDraw() {
    if (!seState.open || !seState.canvas) return;
    const cvs = document.getElementById("se-main-canvas");
    if (!cvs) return;
    const c = cvs.getContext("2d");
    const m = seGetViewMetrics(cvs);
    c.clearRect(0, 0, m.W, m.H);
    c.save();
    c.imageSmoothingEnabled = seState.zoom < 2.0;

    // Borda externa da área editável
    c.fillStyle = "rgba(0,0,0,0.22)";
    c.fillRect(m.dx, m.dy, m.drawW, m.drawH);

    // Herói Fantasma (35% opacidade) no modo Quadro Atual
    if (seState.ghostHero && seState.viewMode === "frame" && simHeroImg.complete && simHeroImg.naturalWidth > 0) {
      const hfw = Math.floor(simHeroImg.naturalWidth / 4);
      const hfh = Math.floor(simHeroImg.naturalHeight / 4);
      const facingRow = { down: 0, left: 1, right: 2, up: 3 }[heroFacing] ?? 0;
      const ghostH = m.drawH * 0.62;
      const ghostW = hfw * (ghostH / Math.max(1, hfh));
      c.save();
      c.globalAlpha = 0.35;
      c.drawImage(simHeroImg, 0, facingRow * hfh, hfw, hfh, m.dx + (m.drawW - ghostW) / 2, m.dy + (m.drawH - ghostH) * 0.72, ghostW, ghostH);
      c.restore();
    }

    // Conteúdo real da spritesheet
    c.drawImage(seState.canvas, m.sx, m.sy, m.srcW, m.srcH, m.dx, m.dy, m.drawW, m.drawH);

    // Grade pontilhada das células
    c.strokeStyle = "rgba(236, 201, 75, 0.5)";
    c.lineWidth = 1;
    c.setLineDash([4, 4]);
    if (seState.viewMode === "full") {
      for (let ci = 0; ci <= seState.cols; ci++) {
        const gx = Math.round(m.dx + ci * seState.fw * seState.zoom);
        c.beginPath(); c.moveTo(gx, m.dy); c.lineTo(gx, m.dy + m.drawH); c.stroke();
      }
      for (let ri = 0; ri <= seState.rows; ri++) {
        const gy = Math.round(m.dy + ri * seState.fh * seState.zoom);
        c.beginPath(); c.moveTo(m.dx, gy); c.lineTo(m.dx + m.drawW, gy); c.stroke();
      }
      c.setLineDash([]);
      c.font = "bold 11px sans-serif";
      for (let f = 0; f < seState.totalFrames; f++) {
        const fc = f % seState.cols;
        const fr = Math.floor(f / seState.cols);
        const fx = m.dx + fc * seState.fw * seState.zoom + 4;
        const fy = m.dy + fr * seState.fh * seState.zoom + 13;
        c.fillStyle = f === seState.curFrame ? "#4fd1c5" : "rgba(236, 201, 75, 0.85)";
        c.fillText(`F${f}`, fx, fy);
      }
    } else {
      c.strokeRect(m.dx, m.dy, m.drawW, m.drawH);
      c.setLineDash([]);
    }

    // Preview de Borracha Retangular
    if (seState.tool === "rect_erase" && seState.rectStart && seState.rectCur) {
      const rx = m.dx + (Math.min(seState.rectStart.sheetX, seState.rectCur.sheetX) - m.sx) * seState.zoom;
      const ry = m.dy + (Math.min(seState.rectStart.sheetY, seState.rectCur.sheetY) - m.sy) * seState.zoom;
      const rw = Math.abs(seState.rectCur.sheetX - seState.rectStart.sheetX) * seState.zoom;
      const rh = Math.abs(seState.rectCur.sheetY - seState.rectStart.sheetY) * seState.zoom;
      c.fillStyle = "rgba(245, 101, 101, 0.25)";
      c.fillRect(rx, ry, rw, rh);
      c.strokeStyle = "#fc8181";
      c.lineWidth = 1.5;
      c.strokeRect(rx, ry, rw, rh);
    }

    // Cursor circular de Borracha / Pincel
    if (seState.lastSheetPt && (seState.tool === "eraser" || seState.tool === "brush")) {
      const curX = m.dx + (seState.lastSheetPt.sheetX - m.sx) * seState.zoom;
      const curY = m.dy + (seState.lastSheetPt.sheetY - m.sy) * seState.zoom;
      const rad = Math.max(1.5, (seState.size / 2) * seState.zoom);
      c.beginPath();
      c.arc(curX, curY, rad, 0, Math.PI * 2);
      c.strokeStyle = seState.tool === "eraser" ? "#fc8181" : seState.color;
      c.lineWidth = 1.4;
      c.stroke();
    }
    c.restore();
  }

  function seRenderFrameStrip() {
    const strip = document.getElementById("se-frame-strip");
    if (!strip || !seState.canvas) return;
    strip.innerHTML = "";
    for (let f = 0; f < seState.totalFrames; f++) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn-micro";
      const isAct = f === seState.curFrame;
      btn.style.cssText = `display:flex; flex-direction:column; align-items:center; gap:2px; padding:3px; flex-shrink:0; background:${isAct ? "#234e52" : "#16110d"}; border-color:${isAct ? "#4fd1c5" : "#4a3828"};`;
      const thumb = document.createElement("canvas");
      thumb.width = 40;
      thumb.height = 40;
      const tc = thumb.getContext("2d");
      const col = f % seState.cols;
      const row = Math.floor(f / seState.cols);
      tc.drawImage(seState.canvas, col * seState.fw, row * seState.fh, seState.fw, seState.fh, 2, 2, 36, 36);
      const lbl = document.createElement("span");
      lbl.style.cssText = `font-size:0.62rem; color:${isAct ? "#81e6d9" : "#cbd5e0"}; font-weight:bold;`;
      lbl.textContent = `F${f}`;
      btn.appendChild(thumb);
      btn.appendChild(lbl);
      btn.addEventListener("click", () => {
        seState.curFrame = f;
        const vfBtn = document.getElementById("btn-se-view-frame");
        if (vfBtn) vfBtn.textContent = `Quadro Atual (F${f})`;
        seRenderFrameStrip();
        seDraw();
      });
      strip.appendChild(btn);
    }
  }

  function seSetTool(t) {
    seState.tool = t;
    document.querySelectorAll(".se-tool-btn").forEach((b) => {
      const act = b.dataset.setool === t;
      b.classList.toggle("active", act);
      b.style.background = act ? "#2b6cb0" : "#2d3748";
      b.style.borderColor = act ? "#63b3ed" : "#718096";
      b.style.color = act ? "#fff" : "#e2e8f0";
      b.style.fontWeight = act ? "bold" : "normal";
    });
    const cvs = document.getElementById("se-main-canvas");
    if (cvs) cvs.style.cursor = t === "pan" ? "grab" : (t === "eyedropper" ? "copy" : "crosshair");
  }

  function seSetViewMode(mode) {
    seState.viewMode = mode === "full" ? "full" : "frame";
    seState.panX = 0;
    seState.panY = 0;
    if (seState.viewMode === "frame") {
      seState.zoom = Math.max(1.0, Math.min(8.0, Math.round((320 / Math.max(1, seState.fw, seState.fh)) * 2) / 2 || 3.0));
    } else {
      seState.zoom = Math.max(0.5, Math.min(4.0, Math.round((460 / Math.max(1, seState.canvas.width, seState.canvas.height)) * 4) / 4 || 1.0));
    }
    const zLbl = document.getElementById("se-zoom-label");
    if (zLbl) zLbl.textContent = `${seState.zoom.toFixed(1)}x`;
    const bf = document.getElementById("btn-se-view-frame");
    const bu = document.getElementById("btn-se-view-full");
    if (bf) {
      const act = seState.viewMode === "frame";
      bf.style.background = act ? "#2b6cb0" : "#2d3748";
      bf.style.borderColor = act ? "#63b3ed" : "#718096";
      bf.style.color = act ? "#fff" : "#e2e8f0";
    }
    if (bu) {
      const act = seState.viewMode === "full";
      bu.style.background = act ? "#2b6cb0" : "#2d3748";
      bu.style.borderColor = act ? "#63b3ed" : "#718096";
      bu.style.color = act ? "#fff" : "#e2e8f0";
    }
    seDraw();
  }

  function seApplyStrokeSegment(p1, p2) {
    if (!seState.ctx || !seState.canvas) return;
    const ctx = seState.ctx;
    ctx.save();
    if (seState.viewMode === "frame") {
      const col = seState.curFrame % seState.cols;
      const row = Math.floor(seState.curFrame / seState.cols);
      ctx.beginPath();
      ctx.rect(col * seState.fw, row * seState.fh, seState.fw, seState.fh);
      ctx.clip();
    }
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = seState.size;
    if (seState.tool === "eraser") {
      ctx.globalCompositeOperation = "destination-out";
      ctx.strokeStyle = "rgba(0,0,0,1)";
      ctx.fillStyle = "rgba(0,0,0,1)";
    } else {
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = seState.opacity / 100;
      ctx.strokeStyle = seState.color;
      ctx.fillStyle = seState.color;
    }
    ctx.beginPath();
    ctx.moveTo(p1.sheetX, p1.sheetY);
    ctx.lineTo(p2.sheetX, p2.sheetY);
    ctx.stroke();
    if (Math.hypot(p2.sheetX - p1.sheetX, p2.sheetY - p1.sheetY) < 0.5) {
      ctx.beginPath();
      ctx.arc(p2.sheetX, p2.sheetY, seState.size / 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function openSheetEditorModal() {
    const src = pendingRedraw?.processedCanvas || (simVfxImg.complete && simVfxImg.naturalWidth > 0 ? simVfxImg : null);
    const meta = pendingRedraw || currentAnim;
    if (!src || !meta) {
      showToast("Selecione e aguarde carregar uma animação primeiro.", "warning");
      return;
    }
    const w = src.width || src.naturalWidth;
    const h = src.height || src.naturalHeight;
    seState.fw = Math.max(16, meta.frameWidth || w);
    seState.fh = Math.max(16, meta.frameHeight || h);
    seState.cols = Math.max(1, meta.cols || Math.floor(w / seState.fw));
    seState.rows = Math.max(1, meta.rows || Math.floor(h / seState.fh));
    seState.totalFrames = Math.max(1, seState.cols * seState.rows);
    seState.curFrame = Math.max(0, Math.min(seState.totalFrames - 1, curFrameIdx));

    seState.canvas = document.createElement("canvas");
    seState.canvas.width = w;
    seState.canvas.height = h;
    seState.ctx = seState.canvas.getContext("2d");
    seState.ctx.drawImage(src, 0, 0);
    seState.undoStack = [];
    seState.redoStack = [];
    seState.open = true;

    const wrap = document.getElementById("se-canvas-wrap");
    const cvs = document.getElementById("se-main-canvas");
    if (wrap && cvs) {
      cvs.width = Math.max(400, wrap.clientWidth || 900);
      cvs.height = Math.max(300, wrap.clientHeight || 520);
    }

    const titleEl = document.getElementById("se-modal-title");
    if (titleEl) titleEl.textContent = `Editor Real de Spritesheet — ${meta.id || "Nova"} (${w}x${h} • ${seState.cols}x${seState.rows})`;
    const vfBtn = document.getElementById("btn-se-view-frame");
    if (vfBtn) vfBtn.textContent = `Quadro Atual (F${seState.curFrame})`;

    const usageCount = countAnimUsage(currentAnim?.id);
    const actorLabel = editMode === "skill" && activeSkill ? `${activeSkill.heroName} [${activeSkill.slot}]` : (activeMonsterRef?.name || "Atual");
    const usageInfo = document.getElementById("se-usage-info");
    if (usageInfo) usageInfo.textContent = `Usada por ${usageCount} skill(s)/monstro(s) no jogo`;
    const btnSingle = document.getElementById("btn-se-save-single");
    if (btnSingle) btnSingle.textContent = `Salvar Cópia SÓ para ${actorLabel}`;
    const btnAll = document.getElementById("btn-se-save-all");
    if (btnAll) btnAll.textContent = `Salvar e Aplicar a TODOS Que Usam (${usageCount})`;

    seSetTool("eraser");
    seSetViewMode("frame");
    seRenderFrameStrip();
    document.getElementById("modal-vfx-sheet-editor")?.classList.remove("hidden");
    requestAnimationFrame(() => {
      if (wrap && cvs) {
        cvs.width = Math.max(400, wrap.clientWidth || 900);
        cvs.height = Math.max(300, wrap.clientHeight || 520);
      }
      seDraw();
    });
  }

  document.getElementById("btn-open-sheet-editor")?.addEventListener("click", openSheetEditorModal);
  const closeSheetEditor = () => {
    seState.open = false;
    document.getElementById("modal-vfx-sheet-editor")?.classList.add("hidden");
  };
  document.getElementById("btn-close-sheet-editor")?.addEventListener("click", closeSheetEditor);
  document.getElementById("btn-se-cancel")?.addEventListener("click", closeSheetEditor);

  document.getElementById("btn-se-view-frame")?.addEventListener("click", () => seSetViewMode("frame"));
  document.getElementById("btn-se-view-full")?.addEventListener("click", () => seSetViewMode("full"));
  document.getElementById("chk-se-ghost-hero")?.addEventListener("change", (e) => {
    seState.ghostHero = Boolean(e.target.checked);
    seDraw();
  });
  document.getElementById("btn-se-zoom-in")?.addEventListener("click", () => {
    seState.zoom = Math.min(8.0, Math.round((seState.zoom + 0.5) * 10) / 10);
    const zLbl = document.getElementById("se-zoom-label");
    if (zLbl) zLbl.textContent = `${seState.zoom.toFixed(1)}x`;
    seDraw();
  });
  document.getElementById("btn-se-zoom-out")?.addEventListener("click", () => {
    seState.zoom = Math.max(0.5, Math.round((seState.zoom - 0.5) * 10) / 10);
    const zLbl = document.getElementById("se-zoom-label");
    if (zLbl) zLbl.textContent = `${seState.zoom.toFixed(1)}x`;
    seDraw();
  });
  document.getElementById("btn-se-zoom-reset")?.addEventListener("click", () => seSetViewMode(seState.viewMode));

  document.querySelectorAll(".se-tool-btn").forEach((btn) => {
    btn.addEventListener("click", () => seSetTool(btn.dataset.setool || "eraser"));
  });
  document.getElementById("se-size-slider")?.addEventListener("input", (e) => {
    seState.size = Math.max(1, Math.min(48, parseInt(e.target.value || "8", 10) || 8));
    const lbl = document.getElementById("se-size-label");
    if (lbl) lbl.textContent = `${seState.size}px`;
    seDraw();
  });
  document.getElementById("se-opacity-slider")?.addEventListener("input", (e) => {
    seState.opacity = Math.max(10, Math.min(100, parseInt(e.target.value || "100", 10) || 100));
    const lbl = document.getElementById("se-opacity-label");
    if (lbl) lbl.textContent = `${seState.opacity}%`;
  });
  document.getElementById("se-color-picker")?.addEventListener("input", (e) => {
    seState.color = e.target.value || "#cbd5e0";
  });
  document.querySelectorAll(".se-color-swatch").forEach((b) => {
    b.addEventListener("click", () => {
      seState.color = b.dataset.color || "#cbd5e0";
      const cp = document.getElementById("se-color-picker");
      if (cp) cp.value = seState.color;
    });
  });
  document.getElementById("btn-se-clear-frame")?.addEventListener("click", () => {
    if (!seState.ctx) return;
    sePushUndo();
    const col = seState.curFrame % seState.cols;
    const row = Math.floor(seState.curFrame / seState.cols);
    seState.ctx.clearRect(col * seState.fw, row * seState.fh, seState.fw, seState.fh);
    seRenderFrameStrip();
    seDraw();
    showToast(`Quadro F${seState.curFrame} limpo.`, "info");
  });
  document.getElementById("btn-se-undo")?.addEventListener("click", sePerformUndo);
  document.getElementById("btn-se-redo")?.addEventListener("click", sePerformRedo);

  const seCanvas = document.getElementById("se-main-canvas");
  if (seCanvas) {
    seCanvas.addEventListener("contextmenu", (e) => e.preventDefault());
    seCanvas.addEventListener("wheel", (e) => {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.35 : -0.35;
      seState.zoom = Math.max(0.5, Math.min(8.0, Math.round((seState.zoom + delta) * 100) / 100));
      const zLbl = document.getElementById("se-zoom-label");
      if (zLbl) zLbl.textContent = `${seState.zoom.toFixed(1)}x`;
      seDraw();
    }, { passive: false });

    seCanvas.addEventListener("mousedown", (e) => {
      if (!seState.open || !seState.canvas) return;
      if (e.button === 2 || seState.spaceDown || seState.tool === "pan") {
        seState.panning = true;
        seState.panStart = { clientX: e.clientX, clientY: e.clientY, origPanX: seState.panX, origPanY: seState.panY };
        return;
      }
      const pt = seScreenToSheet(e.clientX, e.clientY);
      if (!pt) return;
      if (seState.tool === "eyedropper") {
        const px = Math.floor(pt.sheetX);
        const py = Math.floor(pt.sheetY);
        if (px >= 0 && py >= 0 && px < seState.canvas.width && py < seState.canvas.height) {
          const d = seState.ctx.getImageData(px, py, 1, 1).data;
          if (d[3] > 0) {
            const hex = `#${[d[0], d[1], d[2]].map((n) => n.toString(16).padStart(2, "0")).join("")}`;
            seState.color = hex;
            const cp = document.getElementById("se-color-picker");
            if (cp) cp.value = hex;
            showToast(`Cor copiada: ${hex}`, "info");
          }
        }
        return;
      }
      if (seState.tool === "rect_erase") {
        seState.rectStart = pt;
        seState.rectCur = pt;
        seDraw();
        return;
      }
      sePushUndo();
      seState.drawing = true;
      seState.lastSheetPt = pt;
      seApplyStrokeSegment(pt, pt);
      seDraw();
    });

    seCanvas.addEventListener("mousemove", (e) => {
      if (!seState.open || !seState.canvas) return;
      if (seState.panning && seState.panStart) {
        const r = seCanvas.getBoundingClientRect();
        const scaleX = seCanvas.width / Math.max(1, r.width);
        const scaleY = seCanvas.height / Math.max(1, r.height);
        seState.panX = seState.panStart.origPanX + (e.clientX - seState.panStart.clientX) * scaleX;
        seState.panY = seState.panStart.origPanY + (e.clientY - seState.panStart.clientY) * scaleY;
        seDraw();
        return;
      }
      const pt = seScreenToSheet(e.clientX, e.clientY);
      if (!pt) return;
      if (seState.tool === "rect_erase" && seState.rectStart) {
        seState.rectCur = pt;
        seDraw();
        return;
      }
      if (seState.drawing && (seState.tool === "eraser" || seState.tool === "brush")) {
        seApplyStrokeSegment(seState.lastSheetPt || pt, pt);
        seState.lastSheetPt = pt;
        seDraw();
      } else {
        seState.lastSheetPt = pt;
        seDraw();
      }
    });

    window.addEventListener("mouseup", () => {
      if (seState.panning) {
        seState.panning = false;
        seState.panStart = null;
      }
      if (seState.tool === "rect_erase" && seState.rectStart && seState.rectCur) {
        const rx = Math.min(seState.rectStart.sheetX, seState.rectCur.sheetX);
        const ry = Math.min(seState.rectStart.sheetY, seState.rectCur.sheetY);
        const rw = Math.abs(seState.rectCur.sheetX - seState.rectStart.sheetX);
        const rh = Math.abs(seState.rectCur.sheetY - seState.rectStart.sheetY);
        if (rw >= 2 && rh >= 2) {
          sePushUndo();
          seState.ctx.save();
          if (seState.viewMode === "frame") {
            const col = seState.curFrame % seState.cols;
            const row = Math.floor(seState.curFrame / seState.cols);
            seState.ctx.beginPath();
            seState.ctx.rect(col * seState.fw, row * seState.fh, seState.fw, seState.fh);
            seState.ctx.clip();
          }
          seState.ctx.clearRect(rx, ry, rw, rh);
          seState.ctx.restore();
          seRenderFrameStrip();
        }
        seState.rectStart = null;
        seState.rectCur = null;
        seDraw();
      }
      if (seState.drawing) {
        seState.drawing = false;
        seRenderFrameStrip();
      }
    });
  }

  window.addEventListener("keydown", (ev) => {
    if (!seState.open) return;
    const tag = String(document.activeElement?.tagName || "").toUpperCase();
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    const k = String(ev.key || "").toLowerCase();
    if (ev.code === "Space" || k === " ") {
      ev.preventDefault();
      seState.spaceDown = true;
    } else if ((ev.ctrlKey || ev.metaKey) && k === "z") {
      ev.preventDefault();
      sePerformUndo();
    } else if ((ev.ctrlKey || ev.metaKey) && k === "y") {
      ev.preventDefault();
      sePerformRedo();
    }
  });
  window.addEventListener("keyup", (ev) => {
    if (ev.code === "Space" || String(ev.key || "").toLowerCase() === " ") {
      seState.spaceDown = false;
    }
  });

  document.getElementById("btn-se-gemini-redraw")?.addEventListener("click", async () => {
    if (!currentAnim) return;
    const btn = document.getElementById("btn-se-gemini-redraw");
    const userPrompt = document.getElementById("se-gemini-prompt")?.value?.trim() || "";
    const referenceMode = document.getElementById("se-gemini-ref")?.value || "vfx";
    try {
      if (btn) { btn.disabled = true; btn.textContent = "Gerando com Gemini..."; }
      const res = await apiFetch("/api/admin/vfx/gemini-redraw", {
        method: "POST",
        headers: getHeaders(true),
        body: JSON.stringify({
          animation_id: currentAnim.id,
          skillName: activeSkill?.name || activeMonsterRef?.skillName || currentAnim.name,
          heroName: activeSkill?.heroName || activeMonsterRef?.name || "",
          heroClass: activeSkill?.hero_id || selectedHeroId || "geralt",
          mode: "edit_copy",
          referenceMode,
          userPrompt
        })
      });
      if (!res?.ok || !res.imageBase64) throw new Error(res?.error || "Gemini não retornou imagem.");
      const rawImg = new Image();
      await new Promise((resolve, reject) => {
        rawImg.onload = resolve;
        rawImg.onerror = () => reject(new Error("Falha ao decodificar imagem do Gemini."));
        rawImg.src = `data:${res.mimeType || "image/png"};base64,${res.imageBase64}`;
      });
      const processed = applyChromaKeyOnCanvas(rawImg, res.cols, res.rows, res.frameWidth, res.frameHeight, 95);
      sePushUndo();
      seState.cols = res.cols;
      seState.rows = res.rows;
      seState.fw = res.frameWidth;
      seState.fh = res.frameHeight;
      seState.totalFrames = Math.max(1, res.cols * res.rows);
      seState.canvas.width = processed.width;
      seState.canvas.height = processed.height;
      seState.ctx = seState.canvas.getContext("2d");
      seState.ctx.drawImage(processed, 0, 0);
      seRenderFrameStrip();
      seDraw();
      showToast(`Resultado do Gemini (${res.model}) carregado no Editor! Passe a borracha ou use Ctrl+Z se precisar.`, "success");
    } catch (err) {
      await customAlert("Gemini no Editor de Spritesheet", err.message || String(err));
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = "Redesenhar com Gemini"; }
    }
  });

  async function saveSheetEditor(applyScope) {
    if (!seState.canvas || !seState.ctx) return;
    const fullData = seState.ctx.getImageData(0, 0, seState.canvas.width, seState.canvas.height).data;
    let hasVisiblePixel = false;
    for (let i = 3; i < fullData.length; i += 4) {
      if (fullData[i] >= 12) { hasVisiblePixel = true; break; }
    }
    if (!hasVisiblePixel) {
      await customAlert("Folha Vazia", "A spritesheet inteira está transparente. Desfaça ou desenhe antes de salvar.");
      return;
    }
    const usageCount = countAnimUsage(currentAnim?.id);
    if (applyScope === "all") {
      if (!window.confirm(`Isso vai atualizar a animação para todas as ${usageCount} skill(s)/monstro(s) que usam ${currentAnim?.id}. Continuar?`)) {
        return;
      }
    }
    try {
      const vals = readFormValues();
      const webpUrl = seState.canvas.toDataURL("image/webp", 0.92);
      const res = await apiFetch("/api/admin/vfx/save-generated-sheet", {
        method: "POST",
        headers: getHeaders(true),
        body: JSON.stringify({
          applyScope,
          sourceAnimId: currentAnim?.id || null,
          skillId: activeSkill?.id || null,
          skillCode: activeSkill?.code || null,
          monsterId: activeMonsterRef?.monsterId || null,
          sourceType: activeMonsterRef?.sourceType || null,
          skillKey: activeMonsterRef?.skillKey || null,
          ruleIndex: activeMonsterRef?.ruleIndex ?? null,
          actionIndex: activeMonsterRef?.actionIndex ?? null,
          prefix: "erased",
          imageBase64: webpUrl,
          frameWidth: seState.fw,
          frameHeight: seState.fh,
          cols: seState.cols,
          rows: seState.rows,
          startFrame: Math.min(vals.startFrame, seState.totalFrames - 1),
          endFrame: Math.min(vals.endFrame, seState.totalFrames - 1),
          fps: vals.fps
        })
      });
      if (!res?.ok) throw new Error(res?.error || "Falha ao salvar spritesheet.");
      closeSheetEditor();
      showToast(res.message || "Spritesheet salva e sincronizada!", "success");
      await loadAnimations({ preserveSelection: true });
    } catch (err) {
      await customAlert("Salvar Spritesheet", err.message || String(err));
    }
  }

  document.getElementById("btn-se-save-single")?.addEventListener("click", () => saveSheetEditor("single"));
  document.getElementById("btn-se-save-all")?.addEventListener("click", () => saveSheetEditor("all"));

  // Gemini: Editar Folha (Cópia) ou Criar Nova Folha 4x4 (Do Zero)
  async function triggerGeminiRedraw(mode, btnId, defaultLabel) {
    if (!currentAnim) return;
    const btn = document.getElementById(btnId);
    if (btn) { btn.disabled = true; btn.textContent = "Gerando com Gemini..."; }
    try {
      const userPrompt = document.getElementById("vfx-gemini-prompt")?.value || "";
      const referenceMode = mode === "create_new" ? "hero" : "vfx";
      const res = await apiFetch("/api/admin/vfx/gemini-redraw", {
        method: "POST",
        headers: getHeaders(true),
        body: JSON.stringify({
          animation_id: currentAnim.id,
          skillName: activeSkill?.name || activeMonsterRef?.skillName || currentAnim.name,
          heroName: activeSkill?.heroName || activeMonsterRef?.name || "",
          heroClass: activeSkill?.hero_id || selectedHeroId || "geralt",
          mode,
          referenceMode,
          userPrompt
        })
      });
      if (!res?.ok || !res.imageBase64) throw new Error(res?.error || "Gemini não retornou imagem.");

      const rawImg = new Image();
      await new Promise((resolve, reject) => {
        rawImg.onload = resolve;
        rawImg.onerror = () => reject(new Error("Falha ao decodificar imagem gerada pelo Gemini."));
        rawImg.src = `data:${res.mimeType || "image/png"};base64,${res.imageBase64}`;
      });

      const tol = parseInt(document.getElementById("vfx-chroma-tolerance")?.value || "95", 10) || 95;
      const processedCanvas = applyChromaKeyOnCanvas(rawImg, res.cols, res.rows, res.frameWidth, res.frameHeight, tol);
      pendingRedraw = {
        rawImg,
        processedCanvas,
        prefix: mode === "create_new" ? "new" : "copy",
        cols: res.cols,
        rows: res.rows,
        frameWidth: res.frameWidth,
        frameHeight: res.frameHeight,
        startFrame: res.startFrame,
        endFrame: res.endFrame,
        fps: res.fps,
        visualFillRatio: 0.75
      };
      updateFrameControlsBounds({ totalCells: res.cols * res.rows, startFrame: res.startFrame, endFrame: res.endFrame }, res.startFrame, res.endFrame);
      document.getElementById("vfx-gemini-redraw-banner")?.classList.remove("hidden");
      drawCurrentAnimThumb();
      playOnce();
      showToast(`Nova VFX gerada via ${res.model} (${mode === "create_new" ? "Nova 4x4" : "Cópia"})! Confira ao vivo e aprove.`, "info");
    } catch (err) {
      await customAlert("Gemini VFX", err.message || String(err));
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = defaultLabel; }
    }
  }

  document.getElementById("btn-vfx-gemini-edit-copy")?.addEventListener("click", () => {
    triggerGeminiRedraw("edit_copy", "btn-vfx-gemini-edit-copy", "Editar Folha (Cópia)");
  });
  document.getElementById("btn-vfx-gemini-create-new")?.addEventListener("click", () => {
    triggerGeminiRedraw("create_new", "btn-vfx-gemini-create-new", "Criar Nova (Do Zero)");
  });

  document.getElementById("vfx-chroma-tolerance")?.addEventListener("input", (e) => {
    const tol = parseInt(e.target.value || "95", 10) || 95;
    const lbl = document.getElementById("vfx-chroma-tol-label");
    if (lbl) lbl.textContent = String(tol);
    if (pendingRedraw?.rawImg) {
      pendingRedraw.processedCanvas = applyChromaKeyOnCanvas(
        pendingRedraw.rawImg,
        pendingRedraw.cols,
        pendingRedraw.rows,
        pendingRedraw.frameWidth,
        pendingRedraw.frameHeight,
        tol
      );
      drawCurrentAnimThumb();
    }
  });

  document.getElementById("btn-vfx-redraw-approve")?.addEventListener("click", async () => {
    if (!pendingRedraw?.processedCanvas) return;
    try {
      const vals = readFormValues();
      const webpUrl = pendingRedraw.processedCanvas.toDataURL("image/webp", 0.92);
      const res = await apiFetch("/api/admin/vfx/save-generated-sheet", {
        method: "POST",
        headers: getHeaders(true),
        body: JSON.stringify({
          skillId: activeSkill?.id || null,
          monsterId: activeMonsterRef?.monsterId || null,
          sourceType: activeMonsterRef?.sourceType || null,
          skillKey: activeMonsterRef?.skillKey || null,
          ruleIndex: activeMonsterRef?.ruleIndex ?? null,
          actionIndex: activeMonsterRef?.actionIndex ?? null,
          prefix: pendingRedraw.prefix || "copy",
          imageBase64: webpUrl,
          frameWidth: pendingRedraw.frameWidth,
          frameHeight: pendingRedraw.frameHeight,
          cols: pendingRedraw.cols,
          rows: pendingRedraw.rows,
          startFrame: vals.startFrame,
          endFrame: vals.endFrame,
          fps: vals.fps
        })
      });
      if (!res?.ok) throw new Error(res?.error || "Falha ao salvar nova VFX.");
      pendingRedraw = null;
      document.getElementById("vfx-gemini-redraw-banner")?.classList.add("hidden");
      showToast(res.message || "Nova VFX salva e sincronizada!", "success");
      await loadAnimations({ preserveSelection: true });
    } catch (err) {
      await customAlert("Salvar Nova VFX", err.message || String(err));
    }
  });

  document.getElementById("btn-vfx-redraw-discard")?.addEventListener("click", () => {
    pendingRedraw = null;
    document.getElementById("vfx-gemini-redraw-banner")?.classList.add("hidden");
    drawCurrentAnimThumb();
    playOnce();
  });

  document.getElementById("btn-vfx-gemini-suggest")?.addEventListener("click", async () => {
    if (!activeSkill) {
      return customAlert("Assistente Gemini", "Selecione uma skill de herói na coluna da esquerda primeiro.");
    }
    const btn = document.getElementById("btn-vfx-gemini-suggest");
    if (btn) { btn.disabled = true; btn.textContent = "Consultando..."; }
    try {
      const userPrompt = document.getElementById("vfx-gemini-prompt")?.value || "";
      const res = await apiFetch("/api/admin/vfx/gemini-suggest", {
        method: "POST",
        headers: getHeaders(true),
        body: JSON.stringify({
          skillId: activeSkill.id,
          hero_class: activeSkill.hero_id,
          name: activeSkill.name,
          description: activeSkill.description,
          target_mode: activeSkill.target_mode,
          range: activeSkill.range,
          aoe_radius: activeSkill.aoe_radius,
          current_animation_id: activeSkill.animation_id,
          userPrompt
        })
      });
      if (!res?.ok) throw new Error(res?.error || "Falha ao consultar Gemini.");
      const sug = res.suggestion;
      pendingGeminiSuggestion = sug;
      const animObj = animationsCache.find((a) => a.id === sug.animation_id);
      if (animObj) setCurrentAnimationAsset(animObj);
      applyFormValues({
        scale: sug.scale ?? 1.0,
        fps: sug.fps ?? animObj?.fps ?? 24,
        startFrame: sug.startFrame ?? animObj?.startFrame ?? 0,
        endFrame: sug.endFrame ?? animObj?.endFrame ?? Math.max(0, Number(animObj?.frames || 1) - 1),
        tint: sug.tint || "",
        originMode: sug.originMode || "target",
        range: activeSkill.range,
        offsetX: sug.offsetX ?? 0,
        offsetY: sug.offsetY ?? 0,
        rotation: sug.rotation ?? 0,
        autoAim: false,
        flipX: false
      });
      const rEl = document.getElementById("vfx-gemini-reason");
      if (rEl) rEl.textContent = sug.reason || "Proposta aplicada na prévia.";
      document.getElementById("vfx-gemini-preview-banner")?.classList.remove("hidden");
      playOnce();
    } catch (err) {
      await customAlert("Gemini VFX", err.message || String(err));
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = "Ajustar Parâmetros"; }
    }
  });

  document.getElementById("btn-vfx-gemini-apply")?.addEventListener("click", saveCurrentVfx);
  document.getElementById("btn-vfx-gemini-discard")?.addEventListener("click", () => {
    pendingGeminiSuggestion = null;
    document.getElementById("vfx-gemini-preview-banner")?.classList.add("hidden");
    if (activeSkill) selectHeroSkill(activeSkill);
  });

  document.getElementById("btn-vfx-gemini-hero")?.addEventListener("click", async () => {
    const heroId = activeSkill?.hero_id || selectedHeroId || "geralt";
    const btn = document.getElementById("btn-vfx-gemini-hero");
    if (btn) { btn.disabled = true; btn.textContent = "Otimizando..."; }
    try {
      const userPrompt = document.getElementById("vfx-gemini-prompt")?.value || "";
      const res = await apiFetch("/api/admin/vfx/gemini-optimize-hero", {
        method: "POST",
        headers: getHeaders(true),
        body: JSON.stringify({ heroId, userPrompt })
      });
      if (!res?.ok) throw new Error(res?.error || "Falha ao otimizar herói.");
      pendingHeroProposals = res.proposals || [];
      const modal = document.getElementById("modal-vfx-hero-optimize");
      const title = document.getElementById("vfx-hero-opt-title");
      const body = document.getElementById("vfx-hero-opt-body");
      if (title) title.textContent = `Proposta Gemini para ${heroId.toUpperCase()} (${res.model})`;
      if (body) {
        body.innerHTML = `
          <table style="width:100%; border-collapse:collapse;">
            <thead>
              <tr style="border-bottom:1px solid #5a452e; text-align:left; color:#ecc94b;">
                <th style="padding:6px;">Aplicar</th>
                <th style="padding:6px;">Slot / Skill</th>
                <th style="padding:6px;">Antes</th>
                <th style="padding:6px;">Sugestão Gemini</th>
                <th style="padding:6px;">Motivo</th>
              </tr>
            </thead>
            <tbody>
              ${pendingHeroProposals.map((p, idx) => `
                <tr style="border-bottom:1px solid #2d2218;">
                  <td style="padding:6px;"><input type="checkbox" class="chk-vfx-hero-prop" data-idx="${idx}" checked style="width:auto;"></td>
                  <td style="padding:6px;"><strong>[${p.slot}]</strong> ${escapeHtml(p.name)}</td>
                  <td style="padding:6px; color:#a0aec0;">${escapeHtml(p.currentAnimationId)}</td>
                  <td style="padding:6px; color:#68d391;">${escapeHtml(p.proposed.animation_id)} ${p.proposed.tint ? `(${escapeHtml(p.proposed.tint)})` : ""}</td>
                  <td style="padding:6px; color:#cbd5e0;">${escapeHtml(p.reason)}</td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        `;
      }
      modal?.classList.remove("hidden");
    } catch (err) {
      await customAlert("Otimizar Herói", err.message || String(err));
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = "Otimizar 8 Skills"; }
    }
  });

  document.getElementById("btn-close-vfx-hero-opt")?.addEventListener("click", () => document.getElementById("modal-vfx-hero-optimize")?.classList.add("hidden"));
  document.getElementById("btn-cancel-vfx-hero-opt")?.addEventListener("click", () => document.getElementById("modal-vfx-hero-optimize")?.classList.add("hidden"));
  document.getElementById("btn-apply-vfx-hero-opt")?.addEventListener("click", async () => {
    const chks = Array.from(document.querySelectorAll(".chk-vfx-hero-prop:checked"));
    let savedCount = 0;
    for (const c of chks) {
      const p = pendingHeroProposals[Number(c.dataset.idx)];
      if (!p) continue;
      const { animation_id, ...ov } = p.proposed || {};
      const r = await apiFetch("/api/admin/vfx/save-skill-override", {
        method: "POST",
        headers: getHeaders(true),
        body: JSON.stringify({ skillId: p.skillId, animation_id, vfx_override: ov })
      });
      if (r?.ok) savedCount++;
    }
    document.getElementById("modal-vfx-hero-optimize")?.classList.add("hidden");
    showToast(`${savedCount} skills atualizadas — DB OK • Cache OK • Jogo Sincronizado`, "success");
    await loadAnimations({ preserveSelection: true });
  });

  function findBestVisibleFrame(vfxSource, vfxMeta, startF, endF) {
    if (!vfxSource || !vfxMeta) return Math.round((startF + endF) / 2);
    try {
      const fw = Math.max(1, vfxMeta.frameWidth || 192);
      const fh = Math.max(1, vfxMeta.frameHeight || 192);
      const cols = Math.max(1, vfxMeta.cols || Math.floor((vfxSource.width || vfxSource.naturalWidth) / fw));
      const probe = document.createElement("canvas");
      probe.width = 48;
      probe.height = 48;
      const pc = probe.getContext("2d", { willReadFrequently: true });
      let bestFrame = Math.round((startF + endF) / 2);
      let bestCount = -1;
      for (let f = startF; f <= endF; f++) {
        pc.clearRect(0, 0, 48, 48);
        pc.drawImage(vfxSource, (f % cols) * fw, Math.floor(f / cols) * fh, fw, fh, 0, 0, 48, 48);
        const d = pc.getImageData(0, 0, 48, 48).data;
        let cnt = 0;
        for (let i = 3; i < d.length; i += 4) if (d[i] > 24) cnt++;
        if (cnt > bestCount) { bestCount = cnt; bestFrame = f; }
      }
      return bestFrame;
    } catch {
      return Math.round((startF + endF) / 2);
    }
  }

  function captureVfxVisionDiagnosticBase64() {
    const cvs = document.createElement("canvas");
    cvs.width = 512;
    cvs.height = 640;
    const c = cvs.getContext("2d");
    c.fillStyle = "#1a1d24";
    c.fillRect(0, 0, 512, 640);

    const vals = readFormValues();
    const fullOv = buildFullOverrideObject(vals);
    const vfxSource = pendingRedraw?.processedCanvas || (simVfxImg.complete && simVfxImg.naturalWidth > 0 ? simVfxImg : null);
    const vfxMeta = pendingRedraw || currentAnim;
    const zoom = 2.0;
    const step10 = 10 * zoom;
    const quads = [
      { dir: "down",  label: "DOWN",  qx: 0,   qy: 0,   row: 0 },
      { dir: "left",  label: "LEFT",  qx: 256, qy: 0,   row: 1 },
      { dir: "right", label: "RIGHT", qx: 0,   qy: 192, row: 2 },
      { dir: "up",    label: "UP",    qx: 256, qy: 192, row: 3 }
    ];
    const dirVec = { down: [0, 1], left: [-1, 0], right: [1, 0], up: [0, -1] };
    const isTargetOrigin = vals.originMode === "target" || vals.originMode === "ground" || vals.originMode === "projectile";

    const drawGridAndMarkers = (rx, ry, rw, rh, feetX, feetY) => {
      for (let gx = feetX % step10; gx < rx + rw; gx += step10) {
        if (gx < rx) continue;
        const idx = Math.round((gx - feetX) / step10);
        c.strokeStyle = (idx % 2 === 0) ? "rgba(255,255,255,0.20)" : "rgba(255,255,255,0.08)";
        c.lineWidth = 1;
        c.beginPath(); c.moveTo(gx, ry); c.lineTo(gx, ry + rh); c.stroke();
      }
      for (let gy = feetY % step10; gy < ry + rh; gy += step10) {
        if (gy < ry) continue;
        const idx = Math.round((gy - feetY) / step10);
        c.strokeStyle = (idx % 2 === 0) ? "rgba(255,255,255,0.20)" : "rgba(255,255,255,0.08)";
        c.lineWidth = 1;
        c.beginPath(); c.moveTo(rx, gy); c.lineTo(rx + rw, gy); c.stroke();
      }
    };

    const drawFrameOnHero = (qDir, rowHero, feetX, feetY, fIdxOverride, rDir) => {
      const dv = dirVec[qDir] || [0, 1];
      const tgtDistPx = Math.min(44, Math.max(22, Math.round((vals.range || 85) * 0.42)));
      const tgtX = feetX + dv[0] * tgtDistPx * zoom;
      const tgtY = feetY + dv[1] * tgtDistPx * zoom;

      const drawHeroQ = () => {
        if (!simHeroImg.complete || simHeroImg.naturalWidth <= 0) return;
        const hfw = Math.floor(simHeroImg.naturalWidth / 4);
        const hfh = Math.floor(simHeroImg.naturalHeight / 4);
        const dh = TARGET_GERALT_PX * zoom;
        const dw = hfw * (dh / Math.max(1, hfh));
        c.drawImage(simHeroImg, 0, rowHero * hfh, hfw, hfh, Math.round(feetX - dw / 2), Math.round(feetY - dh), Math.round(dw), Math.round(dh));
      };
      const drawTargetQ = () => {
        if (!isTargetOrigin || !simMonsterImg.complete || simMonsterImg.naturalWidth <= 0) return;
        const mfw = Math.floor(simMonsterImg.naturalWidth / 4);
        const mfh = Math.floor(simMonsterImg.naturalHeight / 4);
        const dh = 46 * zoom;
        const dw = mfw * (dh / Math.max(1, mfh));
        c.drawImage(simMonsterImg, 0, 0, mfw, mfh, Math.round(tgtX - dw / 2), Math.round(tgtY - dh), Math.round(dw), Math.round(dh));
      };
      const drawVfxQ = () => {
        if (!vfxSource || !vfxMeta) return;
        const fw = Math.max(1, vfxMeta.frameWidth || 192);
        const fh = Math.max(1, vfxMeta.frameHeight || 192);
        const cols = Math.max(1, vfxMeta.cols || Math.floor((vfxSource.width || vfxSource.naturalWidth) / fw));
        const msF = rDir.startFrame;
        const meF = Math.max(msF, rDir.endFrame);
        const fIdx = Math.max(msF, Math.min(meF, fIdxOverride));
        const ft = frameTweaks?.[String(fIdx)] || null;
        const sm = (ft?.scaleMult && Number(ft.scaleMult) > 0) ? Number(ft.scaleMult) : 1.0;
        const ftDx = Number(ft?.dx || 0) * (rDir.flipX ? -1 : 1);
        const ftDy = Number(ft?.dy || 0);
        const ftRot = Number(ft?.rot || 0) * (rDir.flipX ? -1 : 1);

        const col = fIdx % cols;
        const row = Math.floor(fIdx / cols);
        const maxDim = Math.max(fw, fh);
        const fillRatio = Math.max(0.35, Math.min(1.0, Number(vfxMeta.visualFillRatio || 0.75)));
        const fillComp = Math.max(0.85, Math.min(1.55, 0.72 / fillRatio));
        const tScaleX = (vals.basePx * fillComp * rDir.scaleX) / maxDim;
        const tScaleY = (vals.basePx * fillComp * rDir.scaleY) / maxDim;
        const dw = fw * tScaleX * zoom * sm;
        const dh = fh * tScaleY * zoom * sm;

        let fx = feetX;
        let fy = feetY - TARGET_GERALT_PX * 0.34 * zoom;
        if (rDir.useFeetAnchor || vals.originMode === "caster_ground") {
          fx = feetX;
          fy = feetY;
        } else if (vals.originMode === "front") {
          fx = feetX + dv[0] * 28 * zoom;
          fy = feetY - TARGET_GERALT_PX * 0.34 * zoom + dv[1] * 20 * zoom;
        } else if (isTargetOrigin) {
          fx = tgtX;
          fy = vals.originMode === "ground" ? tgtY : (tgtY - 46 * 0.34 * zoom);
        }
        const cx = fx + (rDir.offsetX + ftDx) * zoom;
        const cy = fy + (rDir.offsetY + ftDy) * zoom;
        c.save();
        c.translate(cx, cy);
        c.rotate(((rDir.rotation + ftRot) * Math.PI) / 180);
        if (rDir.flipX || rDir.flipY) c.scale(rDir.flipX ? -1 : 1, rDir.flipY ? -1 : 1);
        c.drawImage(vfxSource, col * fw, row * fh, fw, fh, -dw / 2, -dh / 2, dw, dh);
        c.restore();
      };

      drawTargetQ();
      if (rDir.behindHero) { drawVfxQ(); drawHeroQ(); }
      else { drawHeroQ(); drawVfxQ(); }

      c.strokeStyle = "#f56565";
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(feetX - 5, feetY); c.lineTo(feetX + 5, feetY);
      c.moveTo(feetX, feetY - 5); c.lineTo(feetX, feetY + 5);
      c.stroke();

      const torsoCanvasY = feetY + Number(dirTorsoY || -26) * zoom;
      c.fillStyle = "#4fd1c5";
      c.beginPath(); c.arc(feetX, torsoCanvasY, 3, 0, Math.PI * 2); c.fill();
    };

    for (const q of quads) {
      c.save();
      c.beginPath();
      c.rect(q.qx, q.qy, 256, 192);
      c.clip();
      const feetX = q.qx + 128;
      const feetY = q.qy + 130;
      drawGridAndMarkers(q.qx, q.qy, 256, 192, feetX, feetY);

      const rDir = window.VfxDirectionSync
        ? window.VfxDirectionSync.resolve({ override: fullOv, manifestEntry: vfxMeta || {}, facing: q.dir, originMode: vals.originMode })
        : { offsetX: vals.offsetX, offsetY: vals.offsetY, rotation: vals.rotation, flipX: vals.flipX, flipY: false, scaleX: vals.scaleX, scaleY: vals.scaleY, startFrame: vals.startFrame, endFrame: vals.endFrame, behindHero: false, useFeetAnchor: false };
      const bestF = findBestVisibleFrame(vfxSource, vfxMeta, rDir.startFrame, Math.max(rDir.startFrame, rDir.endFrame));
      drawFrameOnHero(q.dir, q.row, feetX, feetY, bestF, rDir);

      c.fillStyle = "rgba(0,0,0,0.68)";
      c.fillRect(q.qx + 4, q.qy + 4, 152, 16);
      c.font = "bold 10px monospace";
      c.fillStyle = "#ecc94b";
      c.textAlign = "left";
      c.fillText(`${q.label} F${bestF} (1 grid = 10px)`, q.qx + 8, q.qy + 15);
      c.restore();
    }

    // Faixa inferior (512x256): tira com todos os frames ativos da direcao atual (ate 8)
    const curDirRow = { down: 0, left: 1, right: 2, up: 3 }[heroFacing] ?? 0;
    const curRDir = window.VfxDirectionSync
      ? window.VfxDirectionSync.resolve({ override: fullOv, manifestEntry: vfxMeta || {}, facing: heroFacing, originMode: vals.originMode })
      : { offsetX: vals.offsetX, offsetY: vals.offsetY, rotation: vals.rotation, flipX: vals.flipX, flipY: false, scaleX: vals.scaleX, scaleY: vals.scaleY, startFrame: vals.startFrame, endFrame: vals.endFrame, behindHero: false, useFeetAnchor: false };
    const stripFrames = [];
    for (let f = curRDir.startFrame; f <= Math.max(curRDir.startFrame, curRDir.endFrame); f++) {
      stripFrames.push(f);
      if (stripFrames.length >= 8) break;
    }
    const nCols = Math.min(4, Math.max(1, stripFrames.length));
    const nRows = stripFrames.length > 4 ? 2 : 1;
    const cellW = Math.floor(512 / nCols);
    const cellH = Math.floor(256 / nRows);
    stripFrames.forEach((fNum, idx) => {
      const cx = (idx % nCols) * cellW;
      const cy = 384 + Math.floor(idx / nCols) * cellH;
      c.save();
      c.beginPath();
      c.rect(cx, cy, cellW, cellH);
      c.clip();
      const fx = cx + Math.floor(cellW / 2);
      const fy = cy + Math.floor(cellH * 0.78);
      drawGridAndMarkers(cx, cy, cellW, cellH, fx, fy);
      drawFrameOnHero(heroFacing, curDirRow, fx, fy, fNum, curRDir);
      c.fillStyle = "rgba(0,0,0,0.68)";
      c.fillRect(cx + 3, cy + 3, 36, 15);
      c.font = "bold 10px monospace";
      c.fillStyle = "#81e6d9";
      c.textAlign = "left";
      c.fillText(`F${fNum}`, cx + 7, cy + 14);
      c.strokeStyle = "#2d3748";
      c.lineWidth = 1;
      c.strokeRect(cx, cy, cellW, cellH);
      c.restore();
    });

    c.strokeStyle = "#4a5568";
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(256, 0); c.lineTo(256, 384);
    c.moveTo(0, 192); c.lineTo(512, 192);
    c.moveTo(0, 384); c.lineTo(512, 384);
    c.stroke();
    return cvs.toDataURL("image/png");
  }

  function applyVisionPatch(patch = {}) {
    if (!patch || typeof patch !== "object") return [];
    pushUndoSnapshot();
    const cur = readFormValues();
    const before = {
      mode: directionalMode,
      scalePct: Math.round(((cur.scaleX + cur.scaleY) / 2) * 100),
      forward: dirForward,
      torsoY: dirTorsoY,
      angle: dirAngle,
      origin: cur.originMode
    };

    if (["none", "auto4", "sheet4x4"].includes(patch.directionalMode)) directionalMode = patch.directionalMode;
    if (["down", "left", "right", "up"].includes(patch.nativeFacing)) nativeFacing = patch.nativeFacing;
    if (["flipX", "rotate180"].includes(patch.leftMirrorMode)) leftMirrorMode = patch.leftMirrorMode;
    if (patch.forward !== undefined) dirForward = Math.round(Number(patch.forward));
    if (patch.side !== undefined) dirSide = Math.round(Number(patch.side));
    if (patch.torsoY !== undefined) dirTorsoY = Math.round(Number(patch.torsoY));
    if (patch.perspectiveY !== undefined) dirPerspectiveY = Number(patch.perspectiveY);
    if (patch.angle !== undefined) dirAngle = Math.round(Number(patch.angle));
    if (patch.behindHero !== undefined) behindHero = Boolean(patch.behindHero);
    dirOverrides = (patch.dirOverrides && typeof patch.dirOverrides === "object")
      ? JSON.parse(JSON.stringify(patch.dirOverrides))
      : {};
    if (patch.frameTweaks && typeof patch.frameTweaks === "object") {
      frameTweaks = JSON.parse(JSON.stringify(patch.frameTweaks));
    }
    editSingleDir = Boolean(dirOverrides[heroFacing]);

    const nextSx = patch.scaleX ?? cur.scaleX;
    const nextSy = patch.scaleY ?? cur.scaleY;
    const nextScale = patch.scaleX && patch.scaleY ? (Number(nextSx) + Number(nextSy)) / 2 : (patch.scale ?? cur.scale);
    applyFormValues({
      ...cur,
      scaleX: nextSx,
      scaleY: nextSy,
      scale: nextScale,
      originMode: patch.originMode ?? cur.originMode
    });
    baseFormCache = readFormValues();
    syncDirectionalUI();
    updateFrameCounter();
    playOnce();

    const diffs = [];
    const modeName = { none: "Fixa", auto4: "Auto 4D", sheet4x4: "Folha 4x4" };
    if (before.mode !== directionalMode) diffs.push(`Modo: ${modeName[before.mode] || before.mode} -> ${modeName[directionalMode] || directionalMode}`);
    const afterPct = Math.round(nextScale * 100);
    if (before.scalePct !== afterPct) diffs.push(`Tamanho: ${before.scalePct}% -> ${afterPct}%`);
    if (before.forward !== dirForward) diffs.push(`À Frente: ${before.forward}px -> ${dirForward}px`);
    if (before.torsoY !== dirTorsoY) diffs.push(`Altura: ${before.torsoY}px -> ${dirTorsoY}px`);
    if (before.angle !== dirAngle) diffs.push(`Ângulo: ${before.angle}° -> ${dirAngle}°`);
    if (before.origin !== (patch.originMode ?? cur.originMode)) diffs.push(`Origem: ${before.origin} -> ${patch.originMode}`);
    const ftKeys = Object.keys(patch.frameTweaks || {});
    if (ftKeys.length) diffs.push(`Frames ajustados: ${ftKeys.map((k) => `F${k}`).join(", ")}`);
    return diffs;
  }

  let lastMeleeBeforeVision = null;

  function captureMeleeVisionDiagnosticBase64() {
    const cvs = document.createElement("canvas");
    cvs.width = 512;
    cvs.height = 512;
    const c = cvs.getContext("2d");
    c.fillStyle = "#161920";
    c.fillRect(0, 0, 512, 512);

    const zoom = 3.0;
    const step10 = 10 * zoom;
    const quads = [
      { dir: "down",  label: "DOWN",  qx: 0,   qy: 0,   row: 0 },
      { dir: "left",  label: "LEFT",  qx: 256, qy: 0,   row: 1 },
      { dir: "right", label: "RIGHT", qx: 0,   qy: 256, row: 2 },
      { dir: "up",    label: "UP",    qx: 256, qy: 256, row: 3 }
    ];
    const weaponImg = getMeleeWeaponImg(meleeCfg.weaponId);
    const weaponMeta = weaponsManifest?.[meleeCfg.weaponId] || { pivotY: 0.84 };
    const offhandImg = meleeCfg.offhandId ? getMeleeWeaponImg(meleeCfg.offhandId) : null;
    const offhandMeta = meleeCfg.offhandId ? (weaponsManifest?.[meleeCfg.offhandId] || { targetLength: 18, pivotY: 0.5 }) : null;
    const arcImg = meleeCfg.arcEnabled ? getMeleeWeaponImg("vfx_slash_arc") : null;

    for (const q of quads) {
      c.save();
      c.beginPath();
      c.rect(q.qx, q.qy, 256, 256);
      c.clip();

      const feetX = q.qx + 128;
      const feetY = q.qy + 196;

      // Grade milimetrada de 10px reais (linha forte a cada 20px)
      for (let gx = feetX % step10; gx < q.qx + 256; gx += step10) {
        if (gx < q.qx) continue;
        const idx = Math.round((gx - feetX) / step10);
        c.strokeStyle = (idx % 2 === 0) ? "rgba(255,255,255,0.22)" : "rgba(255,255,255,0.08)";
        c.lineWidth = 1;
        c.beginPath(); c.moveTo(gx, q.qy); c.lineTo(gx, q.qy + 256); c.stroke();
      }
      for (let gy = feetY % step10; gy < q.qy + 256; gy += step10) {
        if (gy < q.qy) continue;
        const idx = Math.round((gy - feetY) / step10);
        c.strokeStyle = (idx % 2 === 0) ? "rgba(255,255,255,0.22)" : "rgba(255,255,255,0.08)";
        c.lineWidth = 1;
        c.beginPath(); c.moveTo(q.qx, gy); c.lineTo(q.qx + 256, gy); c.stroke();
      }

      const pose = window.MeleeWeaponAnimator?.samplePose?.({
        motion: meleeCfg.motion,
        facing: q.dir,
        progress: 0.45,
        config: meleeCfg
      });

      c.save();
      c.translate(feetX, feetY);
      c.scale(zoom, zoom);

      // Camada atrás do herói
      window.MeleeWeaponAnimator?.drawCanvas2DLayer?.(c, {
        heroX: 0, heroY: 0, facing: q.dir, progress: 0.45,
        config: meleeCfg, weaponImg, weaponMeta, offhandImg, offhandMeta, arcImg, wantBehind: true
      });

      // Herói no ápice (col=1 frame ataque/passo)
      if (simHeroImg.complete && simHeroImg.naturalWidth > 0) {
        const hfw = Math.floor(simHeroImg.naturalWidth / 4);
        const hfh = Math.floor(simHeroImg.naturalHeight / 4);
        const dh = TARGET_GERALT_PX;
        const dw = hfw * (dh / Math.max(1, hfh));
        const ox = pose?.heroOffsetX || 0;
        const oy = pose?.heroOffsetY || 0;
        c.save();
        c.translate(ox, oy);
        if (pose?.bodyTiltDeg) c.rotate((pose.bodyTiltDeg * Math.PI) / 180);
        c.drawImage(simHeroImg, hfw, q.row * hfh, hfw, hfh, -dw / 2, -dh, dw, dh);
        c.restore();
      }

      // Camada à frente do herói
      window.MeleeWeaponAnimator?.drawCanvas2DLayer?.(c, {
        heroX: 0, heroY: 0, facing: q.dir, progress: 0.45,
        config: meleeCfg, weaponImg, weaponMeta, offhandImg, offhandMeta, arcImg, wantBehind: false
      });

      c.restore();

      c.fillStyle = "rgba(0,0,0,0.65)";
      c.fillRect(q.qx + 6, q.qy + 6, 56, 18);
      c.fillStyle = "#ecc94b";
      c.font = "bold 11px monospace";
      c.fillText(q.label, q.qx + 10, q.qy + 19);
      c.strokeStyle = "rgba(255,255,255,0.22)";
      c.strokeRect(q.qx, q.qy, 256, 256);
      c.restore();
    }
    return cvs.toDataURL("image/png");
  }

  async function runGeminiVisionAlign() {
    const isMelee = Boolean(meleeCfg?.enabled);
    if (!isMelee && !currentAnim) return;
    const errBanner = document.getElementById("vfx-vision-error-banner");
    if (errBanner) { errBanner.classList.add("hidden"); errBanner.textContent = ""; }
    const b1 = document.getElementById("btn-vfx-vision-align");
    const b2 = document.getElementById("btn-vfx-vision-align-tab");
    const bRef = document.getElementById("btn-vfx-vision-refine");
    const setBusy = (busy) => {
      if (b1) {
        b1.disabled = busy;
        b1.textContent = busy ? "Analisando 4 direções..." : "Ajustar com Gemini Vision";
      }
      if (b2) {
        b2.disabled = busy;
        b2.textContent = busy ? "Analisando 4 direções..." : "Auto-Alinhar (Gemini Vision)";
      }
      if (bRef) bRef.disabled = busy;
    };
    setBusy(true);
    try {
      let imageBase64;
      try {
        imageBase64 = isMelee ? captureMeleeVisionDiagnosticBase64() : captureVfxVisionDiagnosticBase64();
      } catch (canvasErr) {
        throw new Error(`Falha ao gerar imagem diagnóstica (canvas): ${canvasErr.message || canvasErr}`);
      }
      const vals = readFormValues();
      const res = await apiFetch("/api/admin/vfx/gemini-vision-align", {
        method: "POST",
        headers: getHeaders(true),
        body: JSON.stringify({
          imageBase64,
          mode: isMelee ? "meleeEngine" : "vfx",
          meleeConfig: isMelee ? meleeCfg : undefined,
          heroClass: activeSkill?.hero_id || selectedHeroId || "geralt",
          skillCode: activeSkill?.code || activeMonsterRef?.skillKey || "",
          skillName: activeSkill?.name || activeMonsterRef?.skillName || currentAnim?.name || "Ataque Melee",
          skillDescription: activeSkill?.description || "",
          targetMode: activeSkill?.target_mode || "nearest",
          range: vals.range,
          animId: currentAnim?.id || "melee_engine",
          animMeta: currentAnim ? {
            frameWidth: currentAnim.frameWidth,
            frameHeight: currentAnim.frameHeight,
            cols: currentAnim.cols,
            rows: currentAnim.rows
          } : { frameWidth: 192, frameHeight: 192, cols: 1, rows: 1 },
          currentOverride: buildFullOverrideObject(vals),
          userNote: document.getElementById("vfx-vision-note")?.value || ""
        })
      });
      if (!res?.ok || !res.patch) throw new Error(res?.error || "Gemini Vision não retornou patch válido.");

      let diffs = [];
      if (isMelee && res.patch.meleeEngine) {
        lastMeleeBeforeVision = { ...meleeCfg };
        const pm = res.patch.meleeEngine;
        const before = { ...meleeCfg };
        meleeCfg = window.MeleeWeaponAnimator?.normalizeConfig
          ? window.MeleeWeaponAnimator.normalizeConfig({ ...meleeCfg, ...pm })
          : { ...meleeCfg, ...pm };
        syncMeleeUi();
        playOnce();
        if (before.handOffsetX !== meleeCfg.handOffsetX) diffs.push(`Mão X: ${before.handOffsetX}px -> ${meleeCfg.handOffsetX}px`);
        if (before.handOffsetY !== meleeCfg.handOffsetY) diffs.push(`Mão Y: ${before.handOffsetY}px -> ${meleeCfg.handOffsetY}px`);
        if (before.lengthPx !== meleeCfg.lengthPx) diffs.push(`Tamanho: ${before.lengthPx}px -> ${meleeCfg.lengthPx}px`);
        if (before.lungePx !== meleeCfg.lungePx) diffs.push(`Lunge: ${before.lungePx}px -> ${meleeCfg.lungePx}px`);
        if (before.durationMs !== meleeCfg.durationMs) diffs.push(`Duração: ${before.durationMs}ms -> ${meleeCfg.durationMs}ms`);
      } else {
        lastMeleeBeforeVision = null;
        diffs = applyVisionPatch(res.patch);
      }

      const thumbEl = document.getElementById("vfx-vision-thumb");
      if (thumbEl) thumbEl.src = imageBase64;
      const diagEl = document.getElementById("vfx-vision-diagnosis");
      if (diagEl) diagEl.textContent = `${res.diagnosis || "Alinhamento aplicado."} (${res.model || "gemini-2.5-flash"})`;
      const diffEl = document.getElementById("vfx-vision-diff");
      if (diffEl) {
        diffEl.textContent = diffs.length > 0 ? diffs.join(" | ") : "Nenhum parâmetro numérico foi alterado pelo modelo (valores mantidos).";
        diffEl.style.color = diffs.length > 0 ? "#9ae6b4" : "#fbd38d";
      }
      const bar = document.getElementById("vfx-vision-confirm-bar");
      if (bar) { bar.classList.remove("hidden"); bar.style.display = "flex"; }
      showToast(isMelee ? "Gemini Vision ajustou a arma nas 4 direções!" : "Gemini Vision analisou 4 direções + tira de frames!", "info");
    } catch (err) {
      const msg = err?.message || String(err);
      if (errBanner) {
        errBanner.textContent = `Erro no Gemini Vision: ${msg}`;
        errBanner.classList.remove("hidden");
      }
      showToast(`Erro no Gemini Vision: ${msg}`, "error");
    } finally {
      setBusy(false);
    }
  }

  document.getElementById("vfx-vision-thumb")?.addEventListener("click", () => {
    const src = document.getElementById("vfx-vision-thumb")?.src;
    if (src) window.open(src, "_blank");
  });
  document.getElementById("btn-vfx-vision-align")?.addEventListener("click", runGeminiVisionAlign);
  document.getElementById("btn-vfx-vision-align-tab")?.addEventListener("click", runGeminiVisionAlign);
  document.getElementById("btn-vfx-vision-refine")?.addEventListener("click", runGeminiVisionAlign);
  document.getElementById("btn-vfx-vision-approve")?.addEventListener("click", async () => {
    await saveCurrentVfx();
    const bar = document.getElementById("vfx-vision-confirm-bar");
    if (bar) { bar.classList.add("hidden"); bar.style.display = "none"; }
  });
  document.getElementById("btn-vfx-vision-undo")?.addEventListener("click", () => {
    if (lastMeleeBeforeVision && meleeCfg?.enabled) {
      meleeCfg = { ...lastMeleeBeforeVision };
      lastMeleeBeforeVision = null;
      syncMeleeUi();
      playOnce();
    } else {
      undoLastChange();
    }
    const bar = document.getElementById("vfx-vision-confirm-bar");
    if (bar) { bar.classList.add("hidden"); bar.style.display = "none"; }
  });

  // ResizeObserver no palco central para preencher 100% da área sem distorção nem buraco preto
  const stageWrap = document.getElementById("vfx-stage-wrap");
  const stageCanvas = document.getElementById("anim-test-canvas");
  if (stageWrap && stageCanvas && typeof ResizeObserver !== "undefined") {
    const syncCanvasSize = () => {
      const w = Math.max(480, Math.floor(stageWrap.clientWidth));
      const h = Math.max(320, Math.floor(stageWrap.clientHeight));
      if (stageCanvas.width !== w || stageCanvas.height !== h) {
        const prevW = stageCanvas.width || 800;
        const prevH = stageCanvas.height || 440;
        stageCanvas.width = w;
        stageCanvas.height = h;
        vfxOrigin.x = Math.max(30, Math.min(w - 30, Math.round((vfxOrigin.x / prevW) * w)));
        vfxOrigin.y = Math.max(60, Math.min(h - 20, Math.round((vfxOrigin.y / prevH) * h)));
        vfxTarget.x = Math.max(30, Math.min(w - 30, Math.round((vfxTarget.x / prevW) * w)));
        vfxTarget.y = Math.max(60, Math.min(h - 20, Math.round((vfxTarget.y / prevH) * h)));
      }
    };
    new ResizeObserver(syncCanvasSize).observe(stageWrap);
    syncCanvasSize();
  }

  function measureVfxPixels(vfxSource, vfxMeta, startF, endF) {
    const fw = Math.max(1, vfxMeta?.frameWidth || 192);
    const fh = Math.max(1, vfxMeta?.frameHeight || 192);
    if (!vfxSource) return { contentWidth: fw * 0.65, contentHeight: fh * 0.65, nativeGuess: "right" };
    try {
      const cols = Math.max(1, vfxMeta?.cols || Math.floor((vfxSource.width || vfxSource.naturalWidth) / fw));
      const cvs = document.createElement("canvas");
      cvs.width = fw;
      cvs.height = fh;
      const c2 = cvs.getContext("2d", { willReadFrequently: true });
      let minX = fw, minY = fh, maxX = -1, maxY = -1;
      let leftMass = 0, rightMass = 0, topMass = 0, botMass = 0;
      const midF = Math.round((startF + endF) / 2);
      for (const f of [startF, midF, endF]) {
        c2.clearRect(0, 0, fw, fh);
        c2.drawImage(vfxSource, (f % cols) * fw, Math.floor(f / cols) * fh, fw, fh, 0, 0, fw, fh);
        const d = c2.getImageData(0, 0, fw, fh).data;
        for (let y = 0; y < fh; y += 2) {
          for (let x = 0; x < fw; x += 2) {
            const a = d[(y * fw + x) * 4 + 3];
            if (a > 20) {
              if (x < minX) minX = x;
              if (x > maxX) maxX = x;
              if (y < minY) minY = y;
              if (y > maxY) maxY = y;
              if (x < fw * 0.45) leftMass++;
              else if (x > fw * 0.55) rightMass++;
              if (y < fh * 0.45) topMass++;
              else if (y > fh * 0.55) botMass++;
            }
          }
        }
      }
      if (maxX <= minX || maxY <= minY) return { contentWidth: fw * 0.65, contentHeight: fh * 0.65, nativeGuess: "right" };
      let nativeGuess = "right";
      const hDiff = Math.abs(rightMass - leftMass);
      const vDiff = Math.abs(botMass - topMass);
      if (hDiff >= vDiff) nativeGuess = rightMass >= leftMass ? "right" : "left";
      else nativeGuess = botMass >= topMass ? "down" : "up";
      return {
        contentWidth: Math.max(8, maxX - minX + 1),
        contentHeight: Math.max(8, maxY - minY + 1),
        nativeGuess
      };
    } catch {
      return { contentWidth: fw * 0.65, contentHeight: fh * 0.65, nativeGuess: "right" };
    }
  }

  function autoFitCurrentSkillVfx() {
    if (!currentAnim) return;
    pushUndoSnapshot();
    const cur = readFormValues();
    const vfxSource = pendingRedraw?.processedCanvas || (simVfxImg.complete && simVfxImg.naturalWidth > 0 ? simVfxImg : null);
    const vfxMeta = pendingRedraw || currentAnim;
    const fw = Math.max(1, vfxMeta.frameWidth || 192);
    const fh = Math.max(1, vfxMeta.frameHeight || 192);
    const maxDim = Math.max(fw, fh);
    const fillRatio = Math.max(0.35, Math.min(1.0, Number(vfxMeta.visualFillRatio || 0.75)));
    const fillComp = Math.max(0.85, Math.min(1.55, 0.72 / fillRatio));

    const { contentHeight, nativeGuess } = measureVfxPixels(vfxSource, vfxMeta, cur.startFrame, cur.endFrame);
    const fracH = Math.max(0.25, Math.min(1.0, contentHeight / fh));
    const tMode = String(activeSkill?.target_mode || "").toLowerCase();
    const nameId = `${activeSkill?.name || ""} ${activeSkill?.code || ""} ${currentAnim.id || ""}`.toLowerCase();

    const isSheet4x4 = Number(vfxMeta.cols) === 4 && Number(vfxMeta.rows) === 4 && /gemini/i.test(currentAnim.name || currentAnim.id || "");
    const isSelfBuff = tMode === "self";
    const isAoe = tMode === "aoe_self" || tMode === "area_target" || Number(activeSkill?.aoe_radius || 0) >= 80;
    const isMelee = !isSelfBuff && !isAoe && (Number(activeSkill?.slot) === 1 || Number(cur.range || 85) <= 105 || /slash|sword|espada|axe|machado|dagger|adaga|claw|thrust|cut/.test(nameId));

    const basePx = (isMelee || Number(activeSkill?.slot) === 1) ? 76 : 96;
    const calcScaleForTargetPx = (targetVisualPx) => {
      // visualPx ~= (basePx * fillComp * scale / maxDim) * contentHeight
      const raw = (targetVisualPx * maxDim) / Math.max(12, basePx * fillComp * contentHeight);
      return Math.max(0.25, Math.min(2.5, Math.round(raw * 100) / 100));
    };

    let desiredVisualPx = 54;
    let nextOrigin = cur.originMode;
    let nextRange = cur.range;
    let nextFps = cur.fps;
    let labelMode = "Auto 4 Direções";

    dirOverrides = {};
    frameTweaks = {};
    editSingleDir = false;
    editSingleFrame = false;

    if (isSheet4x4) {
      directionalMode = "sheet4x4";
      dirForward = 0;
      dirSide = 0;
      dirTorsoY = -28;
      behindHero = true;
      nextOrigin = "front";
      nextRange = Math.max(cur.range || 0, 75);
      nextFps = 12;
      labelMode = "Folha 4x4";
      // Escalar a célula inteira para ~82px (entre 78 e 86px)
      const sheetScale = Math.max(0.25, Math.min(2.5, Math.round(((82 * maxDim) / Math.max(12, basePx * fillComp * fh)) * 100) / 100));
      applyFormValues({
        ...cur,
        scale: sheetScale,
        scaleX: sheetScale,
        scaleY: sheetScale,
        originMode: nextOrigin,
        range: nextRange,
        fps: nextFps,
        offsetX: 0,
        offsetY: 0,
        rotation: 0
      });
      baseFormCache = readFormValues();
      syncDirectionalUI();
      updateFrameCounter();
      playOnce();
      showToast("Auto-encaixe aplicado (Folha 4x4 • ~82px). Teste com WASD + Espaço e salve.", "success");
      return;
    } else if (isMelee) {
      directionalMode = "auto4";
      nativeFacing = nativeGuess || "right";
      leftMirrorMode = "flipX";
      dirForward = 22;
      dirSide = 0;
      dirTorsoY = -26;
      dirPerspectiveY = 0.85;
      dirAngle = 0;
      desiredVisualPx = Math.round(52 * Math.min(1.12, Math.max(0.92, 0.7 / fracH)));
      desiredVisualPx = Math.max(48, Math.min(58, desiredVisualPx));
      nextOrigin = "front";
      nextRange = Math.max(cur.range || 0, 72);
      nextFps = (cur.endFrame - cur.startFrame + 1) > 8 ? 26 : 22;
      labelMode = "Auto 4 Direções";
    } else if (isSelfBuff) {
      directionalMode = "none";
      desiredVisualPx = 72;
      nextOrigin = "caster";
      cur.offsetX = 0;
      cur.offsetY = -24;
      labelMode = "Buff / Self";
    } else {
      directionalMode = "none";
      desiredVisualPx = isAoe ? 124 : 96;
      nextOrigin = tMode === "aoe_self" ? "caster" : "target";
      cur.offsetX = 0;
      cur.offsetY = -22;
      nextRange = Math.max(cur.range || 0, 180);
      labelMode = isAoe ? "AoE" : "Magia / Ranged";
    }

    const nextScale = calcScaleForTargetPx(desiredVisualPx);
    applyFormValues({
      ...cur,
      scale: nextScale,
      scaleX: nextScale,
      scaleY: nextScale,
      originMode: nextOrigin,
      range: nextRange,
      fps: nextFps,
      offsetX: directionalMode === "none" ? cur.offsetX : 0,
      offsetY: directionalMode === "none" ? cur.offsetY : 0,
      rotation: 0
    });
    baseFormCache = readFormValues();
    syncDirectionalUI();
    updateFrameCounter();

    if (!isSelfBuff) {
      const dist = Math.max(48, Math.min(240, Math.round(nextRange * 0.75)));
      const dirVec = { down: [0, 1], left: [-1, 0], right: [1, 0], up: [0, -1] }[heroFacing] || [1, 0];
      const cvs = document.getElementById("anim-test-canvas");
      const maxW = cvs?.width || 800;
      const maxH = cvs?.height || 440;
      vfxTarget = {
        x: Math.max(30, Math.min(maxW - 30, vfxOrigin.x + dirVec[0] * dist)),
        y: Math.max(60, Math.min(maxH - 20, vfxOrigin.y + dirVec[1] * dist))
      };
    }

    playOnce();
    showToast(`Auto-encaixe aplicado (${labelMode} • ~${desiredVisualPx}px visuais). Teste com WASD + Espaço e clique em Salvar.`, "success");
  }

  document.getElementById("btn-vfx-autofit")?.addEventListener("click", autoFitCurrentSkillVfx);

  loadSimMap("arena_do_torneio_de_beauclair");
  loadSimHeroSprite("/sprites_padronizados/geralt.webp");
  loadSimMonsterSprite("lobo");
  if (!rafId) rafId = requestAnimationFrame(drawSimulatorFrame);

  return {
    loadAnimations,
    populateVfxActorsDropdowns: () => {}
  };
}
