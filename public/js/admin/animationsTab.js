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

export function createAnimationsModule(ctx) {
  let manifestData = {};
  let pvfxCatalog = { effects: [] };
  let usageMap = {};
  let heroesList = [];
  let allHeroSkills = [];
  let monsterBehaviors = [];
  let testTargets = [];
  let simMaps = [];
  let animationsCache = [];

  let leftSource = "heroes"; // "heroes" | "monsters"
  let searchQuery = "";
  let selectedHeroId = "geralt";
  let selectedMonsterId = null;
  let editMode = "skill"; // "skill" | "monster"
  let activeSkill = null;
  let activeMonsterRef = null;
  let currentAnim = null;
  let pendingGeminiSuggestion = null;
  let pendingHeroProposals = [];
  let galFilter = "painted";
  let galSearch = "";
  let galHoverAnim = null;

  // Stage simulator state
  let simMapImg = new Image();
  let simMapLoaded = false;
  let simMapKey = "pomarbranco";
  let simHeroImg = new Image();
  let simMonsterImg = new Image();
  let simVfxImg = new Image();
  let vfxOrigin = { x: 260, y: 240 };
  let vfxTarget = { x: 345, y: 240 };
  let draggingActor = null;
  let isPlaying = false;
  let isLooping = false;
  let curFrameIdx = 0;
  let lastFrameTs = 0;
  let rafId = null;
  let trajProgress = 0;
  let inFlightTraj = false;

  function buildAnimationsList() {
    const items = [];
    const seen = new Set();

    for (const [cleanKey, meta] of Object.entries(manifestData || {})) {
      if (String(cleanKey).startsWith("60FPS_")) continue;
      const id = `anim_${cleanKey}`;
      seen.add(id);
      items.push({
        id,
        cleanKey,
        name: cleanKey,
        isPvfx: false,
        isCustom: false,
        url: meta.url || meta.file || `/assets/animations/${cleanKey}.webp`,
        frameWidth: Number(meta.frameWidth || 192),
        frameHeight: Number(meta.frameHeight || 192),
        cols: Number(meta.cols || 5),
        frames: Number(meta.frames || meta.frame_count || 10),
        startFrame: Number(meta.startFrame ?? 0),
        endFrame: Number(meta.endFrame ?? Math.max(0, Number(meta.frames || 10) - 1)),
        anchorOffsetX: Number(meta.anchorOffsetX || 0),
        anchorOffsetY: Number(meta.anchorOffsetY || 0),
        visualFillRatio: Number(meta.visualFillRatio || 0.75),
        fps: Number(meta.fps || 20),
        scale: Number(meta.scale || 1.0),
        defaultOffsetX: Number(meta.defaultOffsetX || 0),
        defaultOffsetY: Number(meta.defaultOffsetY || 0),
        defaultRotation: Number(meta.defaultRotation || 0),
        defaultOriginMode: meta.defaultOriginMode || "auto"
      });
    }

    for (const e of (pvfxCatalog?.effects || [])) {
      if (!e?.id || seen.has(e.id)) continue;
      const isCust = CUSTOM_GEMINI_IDS.has(e.id) || PRESERVED_PROJECTILES.has(e.id) || String(e.id).startsWith("pvfx:custom/");
      if (!isCust) continue; // Oculta [PVFX scifi] da galeria
      seen.add(e.id);
      items.push({
        id: e.id,
        cleanKey: e.id,
        name: e.name || e.id,
        isPvfx: true,
        isCustom: true,
        url: e.url,
        frameWidth: Number(e.frameWidth || 128),
        frameHeight: Number(e.frameHeight || 128),
        cols: Number(e.cols || e.frameCount || 1),
        frames: Number(e.frameCount || 1),
        startFrame: 0,
        endFrame: Math.max(0, Number(e.frameCount || 1) - 1),
        anchorOffsetX: 0,
        anchorOffsetY: 0,
        visualFillRatio: 0.75,
        fps: Number(e.fps || 16),
        scale: 1.0
      });
    }

    items.sort((a, b) => a.name.localeCompare(b.name));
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

      for (const h of matchingHeroes) {
        const isExpanded = h.id === selectedHeroId;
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
      const filteredMons = monsterBehaviors.filter((m) => {
        if (!q) return true;
        return `${m.name} ${m.id} ${m.ruleName} ${m.vfx}`.toLowerCase().includes(q);
      });
      if (filteredMons.length === 0) {
        box.innerHTML = `<div style="font-size:0.75rem; color:#a0aec0; padding:8px;">Nenhum boss/monstro com skill VFX encontrado.</div>`;
        return;
      }
      for (const mon of filteredMons) {
        const isAct = editMode === "monster" && activeMonsterRef?.id === mon.id && activeMonsterRef?.ruleIndex === mon.ruleIndex;
        const card = document.createElement("button");
        card.type = "button";
        card.className = `vfx-skill-card ${isAct ? "active" : ""}`;
        card.innerHTML = `
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <span style="font-size:0.75rem; color:#fc8181; font-weight:bold;">${escapeHtml(mon.name)}</span>
            <span style="font-size:0.65rem; color:#a0aec0;">Regra #${mon.ruleIndex + 1}</span>
          </div>
          <div style="font-size:0.69rem; color:#cbd5e0;">${escapeHtml(mon.ruleName)}</div>
          <div style="font-size:0.66rem; color:#a0aec0;">${escapeHtml(mon.vfx)}</div>
        `;
        card.addEventListener("click", () => selectMonsterBehavior(mon));
        box.appendChild(card);
      }
    }
  }

  function renderAlsoUsedChips(animId) {
    const wrap = document.getElementById("vfx-also-used-wrap");
    const box = document.getElementById("vfx-usage-chips");
    if (!wrap || !box) return;
    const u = usageMap[animId] || { heroes: [], monsters: [] };
    const othersHero = (u.heroes || []).filter((s) => !(editMode === "skill" && activeSkill?.id === s.id));
    const othersMon = (u.monsters || []).filter((m) => !(editMode === "monster" && activeMonsterRef?.id === m.id && activeMonsterRef?.ruleIndex === m.ruleIndex));

    if (othersHero.length === 0 && othersMon.length === 0) {
      wrap.classList.add("hidden");
      box.innerHTML = "";
      return;
    }
    wrap.classList.remove("hidden");
    const chips = [];
    for (const sk of othersHero) {
      chips.push(`<button type="button" class="btn-micro vfx-also-hero" data-sid="${escapeHtml(sk.id)}" style="font-size:0.69rem; padding:2px 7px; background:#1b2638; border-color:#4299e1; color:#ebf8ff;">${escapeHtml(sk.heroName)} [${sk.slot}] ${escapeHtml(sk.name)}</button>`);
    }
    for (const m of othersMon) {
      chips.push(`<button type="button" class="btn-micro vfx-also-mon" data-mid="${escapeHtml(m.id)}" data-r="${m.ruleIndex}" data-a="${m.actionIndex}" style="font-size:0.69rem; padding:2px 7px; background:#2d1a1a; border-color:#e53e3e; color:#fed7d7;">${escapeHtml(m.name)} (${escapeHtml(m.ruleName)})</button>`);
    }
    box.innerHTML = chips.join("");
    box.querySelectorAll(".vfx-also-hero").forEach((b) => {
      b.addEventListener("click", () => {
        const sk = allHeroSkills.find((x) => x.id === b.dataset.sid);
        if (sk) {
          leftSource = "heroes";
          selectedHeroId = sk.hero_id;
          selectHeroSkill(sk);
        }
      });
    });
    box.querySelectorAll(".vfx-also-mon").forEach((b) => {
      b.addEventListener("click", () => {
        const m = monsterBehaviors.find((x) => x.id === b.dataset.mid && String(x.ruleIndex) === b.dataset.r && String(x.actionIndex) === b.dataset.a);
        if (m) {
          leftSource = "monsters";
          selectMonsterBehavior(m);
        }
      });
    });
  }

  function applyFormValues({ scale, fps, tint, originMode, range, offsetX, offsetY, rotation, flipX }) {
    const sc = Number(scale || 1.0);
    const sl = document.getElementById("vfx-scale-slider");
    const scLbl = document.getElementById("vfx-scale-label");
    if (sl) sl.value = sc;
    if (scLbl) scLbl.textContent = `${sc.toFixed(2)}x`;

    const fVal = Math.round(Number(fps || 24));
    const fSl = document.getElementById("vfx-fps-slider");
    const fLbl = document.getElementById("vfx-fps-label");
    if (fSl) fSl.value = fVal;
    if (fLbl) fLbl.textContent = String(fVal);

    const tintHex = tint && /^#[0-9a-fA-F]{6}$/.test(tint) ? tint : "#ffffff";
    const tCol = document.getElementById("vfx-tint-color");
    const tLbl = document.getElementById("vfx-tint-hex");
    if (tCol) tCol.value = tintHex;
    if (tLbl) tLbl.textContent = (tint && tint.toLowerCase() !== "#ffffff") ? tint : "Original";

    const origEl = document.getElementById("vfx-origin");
    if (origEl) origEl.value = originMode || "target";

    const rngEl = document.getElementById("vfx-range");
    if (rngEl) rngEl.value = Math.round(Number(range || 85));
    const oxEl = document.getElementById("vfx-offset-x");
    if (oxEl) oxEl.value = Math.round(Number(offsetX || 0));
    const oyEl = document.getElementById("vfx-offset-y");
    if (oyEl) oyEl.value = Math.round(Number(offsetY || 0));
    const rotEl = document.getElementById("vfx-rotation");
    if (rotEl) rotEl.value = Math.round(Number(rotation || 0));
    const flipEl = document.getElementById("vfx-flip-x");
    if (flipEl) flipEl.checked = Boolean(flipX);
  }

  function readFormValues() {
    const tintRaw = document.getElementById("vfx-tint-color")?.value || "#ffffff";
    const tintText = document.getElementById("vfx-tint-hex")?.textContent || "";
    const hasTint = tintText.startsWith("#") && tintRaw.toLowerCase() !== "#ffffff";
    return {
      scale: parseFloat(document.getElementById("vfx-scale-slider")?.value || "1.0") || 1.0,
      fps: parseInt(document.getElementById("vfx-fps-slider")?.value || "24", 10) || 24,
      tint: hasTint ? tintRaw : "",
      originMode: document.getElementById("vfx-origin")?.value || "target",
      range: parseInt(document.getElementById("vfx-range")?.value || "85", 10) || 85,
      offsetX: parseInt(document.getElementById("vfx-offset-x")?.value || "0", 10) || 0,
      offsetY: parseInt(document.getElementById("vfx-offset-y")?.value || "0", 10) || 0,
      rotation: parseInt(document.getElementById("vfx-rotation")?.value || "0", 10) || 0,
      flipX: Boolean(document.getElementById("vfx-flip-x")?.checked)
    };
  }

  function drawCurrentAnimThumb() {
    const cvs = document.getElementById("vfx-current-thumb");
    if (!cvs) return;
    const c = cvs.getContext("2d");
    c.clearRect(0, 0, cvs.width, cvs.height);
    if (!currentAnim || !simVfxImg.complete || simVfxImg.naturalWidth <= 0) return;
    const fw = Math.max(1, currentAnim.frameWidth || 192);
    const fh = Math.max(1, currentAnim.frameHeight || 192);
    const cols = Math.max(1, currentAnim.cols || Math.floor(simVfxImg.naturalWidth / fw));
    const sF = Number(currentAnim.startFrame ?? 0);
    const eF = Number(currentAnim.endFrame ?? sF);
    const mid = Math.floor((sF + eF) / 2);
    const col = mid % cols;
    const row = Math.floor(mid / cols);
    c.drawImage(simVfxImg, col * fw, row * fh, fw, fh, 2, 2, 44, 44);
  }

  function setCurrentAnimationAsset(animObj) {
    if (!animObj) return;
    currentAnim = animObj;
    const lbl = document.getElementById("vfx-current-anim-label");
    if (lbl) lbl.textContent = animObj.id;
    simVfxImg = new Image();
    simVfxImg.onload = () => drawCurrentAnimThumb();
    simVfxImg.onerror = () => console.error("[VFX Studio] Falha ao carregar spritesheet:", animObj.url);
    simVfxImg.src = animObj.url;
    curFrameIdx = Number(animObj.startFrame ?? 0);
    const scrubber = document.getElementById("vfx-frame-scrubber");
    if (scrubber) {
      scrubber.min = Number(animObj.startFrame ?? 0);
      scrubber.max = Math.max(Number(animObj.startFrame ?? 0), Number(animObj.endFrame ?? 10));
      scrubber.value = curFrameIdx;
    }
    updateFrameCounter();
  }

  function positionTargetForRange(rangePx, targetMode) {
    vfxOrigin = { x: 260, y: 240 };
    const tm = String(targetMode || "").toLowerCase();
    if (tm === "self") {
      vfxTarget = { x: 260, y: 240 };
    } else {
      const dist = Math.max(58, Math.min(260, Math.round(Number(rangePx || 85) * 0.78)));
      vfxTarget = { x: vfxOrigin.x + dist, y: vfxOrigin.y };
    }
  }

  function selectHeroSkill(sk) {
    editMode = "skill";
    selectedHeroId = sk.hero_id;
    activeSkill = sk;
    activeMonsterRef = null;
    pendingGeminiSuggestion = null;
    document.getElementById("vfx-gemini-preview-banner")?.classList.add("hidden");

    const titleEl = document.getElementById("vfx-stage-title");
    if (titleEl) titleEl.textContent = `${sk.heroName} — [${sk.slot}] ${sk.name}`;
    const cardTitle = document.getElementById("vfx-right-card-title");
    if (cardTitle) cardTitle.textContent = `Ajustes: ${sk.heroName} [${sk.slot}]`;

    loadSimHeroSprite(sk.heroSprite || sk.hero_id);
    const animObj = animationsCache.find((a) => a.id === sk.animation_id) || animationsCache[0];
    setCurrentAnimationAsset(animObj);

    const ov = sk.vfx_override || {};
    const defaultOrigin = String(sk.target_mode || "").toLowerCase() === "self"
      ? "caster"
      : (Number(sk.range || 85) > 105 ? "projectile" : "target");

    applyFormValues({
      scale: ov.scale ?? animObj?.scale ?? 1.0,
      fps: ov.fps ?? animObj?.fps ?? 24,
      tint: ov.tint || "",
      originMode: ov.originMode || defaultOrigin,
      range: ov.range ?? sk.range ?? 85,
      offsetX: ov.offsetX ?? 0,
      offsetY: ov.offsetY ?? 0,
      rotation: ov.rotation ?? 0,
      flipX: Boolean(ov.flipX)
    });

    positionTargetForRange(ov.range ?? sk.range ?? 85, sk.target_mode);
    renderLeftEntitiesList();
    renderAlsoUsedChips(sk.animation_id);
    playOnce();
  }

  function selectMonsterBehavior(mon) {
    editMode = "monster";
    selectedMonsterId = mon.id;
    activeMonsterRef = mon;
    activeSkill = null;
    pendingGeminiSuggestion = null;
    document.getElementById("vfx-gemini-preview-banner")?.classList.add("hidden");

    const titleEl = document.getElementById("vfx-stage-title");
    if (titleEl) titleEl.textContent = `${mon.name} — ${mon.ruleName}`;
    const cardTitle = document.getElementById("vfx-right-card-title");
    if (cardTitle) cardTitle.textContent = `Ajustes: ${mon.name}`;

    loadSimMonsterSprite(mon.sprite);
    const animObj = animationsCache.find((a) => a.id === mon.vfx) || animationsCache[0];
    setCurrentAnimationAsset(animObj);
    applyFormValues({
      scale: animObj?.scale ?? 1.0,
      fps: animObj?.fps ?? 20,
      tint: "",
      originMode: "target",
      range: 180,
      offsetX: 0,
      offsetY: 0,
      rotation: 0,
      flipX: false
    });
    positionTargetForRange(140, "nearest");
    renderLeftEntitiesList();
    renderAlsoUsedChips(mon.vfx);
    playOnce();
  }

  function loadSimMap(mapId) {
    simMapKey = mapId || "pomarbranco";
    simMapLoaded = false;
    const mInfo = simMaps.find((m) => m.id === simMapKey);
    const primaryUrl = mInfo?.imageUrl || `/assets/maps/${simMapKey}.webp`;
    const fallbackUrl = mInfo?.fallbackUrl || `/assets/maps/${simMapKey}.png`;

    simMapImg = new Image();
    simMapImg.onload = () => { simMapLoaded = true; };
    simMapImg.onerror = () => {
      console.warn(`[VFX Studio] Falha ao carregar mapa '${primaryUrl}', tentando fallback '${fallbackUrl}'...`);
      if (simMapImg.src && !simMapImg.src.endsWith(fallbackUrl)) {
        simMapImg.src = fallbackUrl;
      } else {
        console.error(`[VFX Studio] Mapa '${simMapKey}' indisponível.`);
      }
    };
    simMapImg.src = primaryUrl;
  }

  function loadSimHeroSprite(heroKey) {
    const clean = String(heroKey || "geralt").toLowerCase();
    simHeroImg = new Image();
    simHeroImg.onerror = () => {
      if (!simHeroImg.src.endsWith(".png")) simHeroImg.src = `/sprites_padronizados/${clean}.png`;
    };
    simHeroImg.src = `/sprites_padronizados/${clean}.webp`;
  }

  function loadSimMonsterSprite(spriteKey) {
    const clean = String(spriteKey || "vaca").toLowerCase();
    simMonsterImg = new Image();
    simMonsterImg.onerror = () => {
      if (!simMonsterImg.src.endsWith(".png")) simMonsterImg.src = `/sprites_padronizados/${clean}.png`;
    };
    simMonsterImg.src = `/sprites_padronizados/${clean}.webp`;
  }

  function updateFrameCounter() {
    const el = document.getElementById("anim-frame-counter");
    const sF = Number(currentAnim?.startFrame ?? 0);
    const eF = Number(currentAnim?.endFrame ?? Math.max(0, Number(currentAnim?.frames || 1) - 1));
    if (el) el.textContent = `Frame ${curFrameIdx} / ${eF}`;
    const scr = document.getElementById("vfx-frame-scrubber");
    if (scr) scr.value = curFrameIdx;
  }

  function playOnce() {
    const vals = readFormValues();
    const dist = Math.hypot(vfxTarget.x - vfxOrigin.x, vfxTarget.y - vfxOrigin.y);
    const isRanged = vals.originMode === "projectile" && dist > 64;
    curFrameIdx = Number(currentAnim?.startFrame ?? 0);
    isLooping = false;
    isPlaying = true;
    inFlightTraj = isRanged;
    trajProgress = 0;
    lastFrameTs = performance.now();
    updateFrameCounter();
  }

  function drawSimulatorFrame(nowTs) {
    const canvas = document.getElementById("anim-test-canvas");
    if (!canvas) return;
    const c = canvas.getContext("2d");
    const W = canvas.width;
    const H = canvas.height;
    c.clearRect(0, 0, W, H);

    // 1. Fundo real do mapa (cobre 100% do canvas mantendo proporção sem deixar borda preta)
    if (simMapLoaded && simMapImg.complete && simMapImg.naturalWidth > 0) {
      const iw = simMapImg.naturalWidth;
      const ih = simMapImg.naturalHeight;
      const sx = Math.max(0, Math.floor((iw - W) / 2));
      const sy = Math.max(0, Math.floor((ih - H) / 2));
      const sw = Math.min(W, iw);
      const sh = Math.min(H, ih);
      c.drawImage(simMapImg, sx, sy, sw, sh, 0, 0, W, H);
    } else {
      c.fillStyle = "#1b1611";
      c.fillRect(0, 0, W, H);
      c.fillStyle = "#a0aec0";
      c.font = "12px sans-serif";
      c.textAlign = "center";
      c.fillText(`Carregando mapa ${simMapKey}...`, W / 2, H / 2);
    }

    const vals = readFormValues();
    const dist = Math.hypot(vfxTarget.x - vfxOrigin.x, vfxTarget.y - vfxOrigin.y);
    const inRange = dist <= vals.range;

    // 2. Círculo de alcance real + linha de distância
    c.save();
    c.beginPath();
    c.arc(vfxOrigin.x, vfxOrigin.y, vals.range, 0, Math.PI * 2);
    c.strokeStyle = inRange ? "rgba(72, 187, 120, 0.7)" : "rgba(245, 101, 101, 0.7)";
    c.lineWidth = 1.6;
    c.setLineDash([6, 4]);
    c.stroke();
    c.setLineDash([]);

    if (dist > 8) {
      c.beginPath();
      c.moveTo(vfxOrigin.x, vfxOrigin.y - 20);
      c.lineTo(vfxTarget.x, vfxTarget.y - 20);
      c.strokeStyle = inRange ? "rgba(236, 201, 75, 0.65)" : "rgba(245, 101, 101, 0.75)";
      c.lineWidth = 1.5;
      c.stroke();
    }
    c.restore();

    const distBadge = document.getElementById("vfx-sim-distance-badge");
    if (distBadge) {
      distBadge.textContent = `Distância: ${Math.round(dist)}px (${(dist / 32).toFixed(1)} tiles) • ${inRange ? "Dentro do Alcance" : "Fora do Alcance"}`;
      distBadge.style.color = inRange ? "#68d391" : "#fc8181";
    }

    // 3. Desenha Herói (~60px) e Alvo (escala DB)
    const drawActor = (img, x, y, targetPx, label) => {
      c.fillStyle = "rgba(0,0,0,0.42)";
      c.beginPath();
      c.ellipse(x, y, 16, 6, 0, 0, Math.PI * 2);
      c.fill();
      if (img.complete && img.naturalWidth > 0) {
        const fw = Math.floor(img.naturalWidth / 4);
        const fh = Math.floor(img.naturalHeight / 4);
        const drawH = targetPx;
        const drawW = Math.round(fw * (drawH / Math.max(1, fh)));
        c.drawImage(img, 0, 0, fw, fh, Math.round(x - drawW / 2), Math.round(y - drawH), drawW, drawH);
      }
      c.font = "bold 11px sans-serif";
      c.fillStyle = "#fff";
      c.strokeStyle = "#000";
      c.lineWidth = 3;
      c.textAlign = "center";
      c.strokeText(label, x, y - targetPx - 6);
      c.fillText(label, x, y - targetPx - 6);
    };

    const monOpt = document.getElementById("vfx-sim-enemy-select")?.selectedOptions?.[0];
    const monScale = Number(monOpt?.dataset?.scale || 1.0);
    const monPx = Math.max(38, Math.min(180, Math.round(TARGET_GERALT_PX * monScale)));
    drawActor(simHeroImg, vfxOrigin.x, vfxOrigin.y, TARGET_GERALT_PX, activeSkill?.heroName || "Herói");
    if (!(editMode === "skill" && String(activeSkill?.target_mode || "").toLowerCase() === "self")) {
      drawActor(simMonsterImg, vfxTarget.x, vfxTarget.y, monPx, monOpt?.textContent || "Alvo");
    }

    // 4. Avanço de frames / trajetória
    const sF = Number(currentAnim?.startFrame ?? 0);
    const eF = Math.max(sF, Number(currentAnim?.endFrame ?? Math.max(0, Number(currentAnim?.frames || 1) - 1)));
    const dt = Math.max(0, nowTs - (lastFrameTs || nowTs));
    if (isPlaying) {
      if (inFlightTraj) {
        trajProgress = Math.min(1, trajProgress + dt / 165);
        const bx = vfxOrigin.x + (vfxTarget.x - vfxOrigin.x) * trajProgress;
        const by = (vfxOrigin.y - 22) + (vfxTarget.y - vfxOrigin.y) * trajProgress;
        c.save();
        c.translate(bx, by);
        c.rotate(Math.atan2(vfxTarget.y - vfxOrigin.y, vfxTarget.x - vfxOrigin.x));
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

    // 5. Renderização VFX 1:1 com GameScene.js
    if (!inFlightTraj && currentAnim && simVfxImg.complete && simVfxImg.naturalWidth > 0) {
      const fw = Math.max(1, currentAnim.frameWidth || 192);
      const fh = Math.max(1, currentAnim.frameHeight || 192);
      const cols = Math.max(1, currentAnim.cols || Math.floor(simVfxImg.naturalWidth / fw));
      const col = curFrameIdx % cols;
      const row = Math.floor(curFrameIdx / cols);
      const maxDim = Math.max(fw, fh);
      const fillRatio = Math.max(0.35, Math.min(1.0, Number(currentAnim.visualFillRatio || 0.75)));
      const fillComp = Math.max(0.85, Math.min(1.55, 0.72 / fillRatio));
      const basePx = (vals.range <= 105 || Number(activeSkill?.slot) === 1) ? 76 : 96;
      const tScale = (basePx * fillComp * vals.scale) / maxDim;

      const optOffX = Number(currentAnim.anchorOffsetX || 0) * fw * tScale * (vals.flipX ? -1 : 1);
      const optOffY = Number(currentAnim.anchorOffsetY || 0) * fh * tScale;

      let fx = vfxTarget.x;
      let fy = vfxTarget.y - monPx * 0.34;
      if (vals.originMode === "caster") {
        fx = vfxOrigin.x;
        fy = vfxOrigin.y - TARGET_GERALT_PX * 0.34;
      } else if (vals.originMode === "front") {
        const dx = vfxTarget.x - vfxOrigin.x;
        const dy = vfxTarget.y - vfxOrigin.y;
        const d = Math.max(1, Math.hypot(dx, dy));
        fx = vfxOrigin.x + (dx / d) * 28;
        fy = (vfxOrigin.y - TARGET_GERALT_PX * 0.34) + (dy / d) * 20;
      }

      c.save();
      c.translate(fx - optOffX + vals.offsetX, fy - optOffY + vals.offsetY);
      c.rotate((vals.rotation * Math.PI) / 180);
      if (vals.flipX) c.scale(-1, 1);
      const dw = fw * tScale;
      const dh = fh * tScale;
      c.drawImage(simVfxImg, col * fw, row * fh, fw, fh, -dw / 2, -dh / 2, dw, dh);
      if (vals.tint) {
        c.globalCompositeOperation = "source-atop";
        c.fillStyle = vals.tint;
        c.globalAlpha = 0.45;
        c.fillRect(-dw / 2, -dh / 2, dw, dh);
      }
      c.restore();
    }

    rafId = requestAnimationFrame(drawSimulatorFrame);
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
          hint.textContent = `Configure a variável de ambiente ${varName} na Square Cloud (ou .env local) e reinicie o app para ativar o Assistente Gemini.`;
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

  function renderGalleryModal() {
    const grid = document.getElementById("vfx-gallery-grid");
    if (!grid) return;
    const q = galSearch.trim().toLowerCase();
    const list = animationsCache.filter((a) => {
      if (galFilter === "painted" && a.isPvfx) return false;
      if (galFilter === "custom" && !a.isCustom) return false;
      if (q && !`${a.id} ${a.name}`.toLowerCase().includes(q)) return false;
      return true;
    });

    grid.innerHTML = "";
    list.forEach((a) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = `vfx-gallery-card ${currentAnim?.id === a.id ? "active" : ""}`;
      const cvs = document.createElement("canvas");
      cvs.width = 76;
      cvs.height = 76;
      cvs.style.cssText = "width:76px; height:76px; background:#090705; border-radius:4px;";
      const lbl = document.createElement("span");
      lbl.textContent = a.name;
      lbl.style.cssText = "max-width:100%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;";
      card.appendChild(cvs);
      card.appendChild(lbl);

      const img = new Image();
      const drawFrame = (fIdx) => {
        const c = cvs.getContext("2d");
        c.clearRect(0, 0, 76, 76);
        if (!img.complete || img.naturalWidth <= 0) return;
        const fw = Math.max(1, a.frameWidth || 192);
        const fh = Math.max(1, a.frameHeight || 192);
        const cols = Math.max(1, a.cols || Math.floor(img.naturalWidth / fw));
        const col = fIdx % cols;
        const row = Math.floor(fIdx / cols);
        c.drawImage(img, col * fw, row * fh, fw, fh, 4, 4, 68, 68);
      };
      img.onload = () => {
        const mid = Math.floor((a.startFrame + a.endFrame) / 2);
        drawFrame(mid);
      };
      img.src = a.url;

      let hoverTimer = null;
      card.addEventListener("mouseenter", () => {
        let f = a.startFrame;
        clearInterval(hoverTimer);
        hoverTimer = setInterval(() => {
          drawFrame(f);
          f = f >= a.endFrame ? a.startFrame : f + 1;
        }, Math.round(1000 / Math.max(8, a.fps || 20)));
      });
      card.addEventListener("mouseleave", () => {
        clearInterval(hoverTimer);
        drawFrame(Math.floor((a.startFrame + a.endFrame) / 2));
      });
      card.addEventListener("click", () => {
        clearInterval(hoverTimer);
        setCurrentAnimationAsset(a);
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
      let res;
      if (editMode === "skill" && activeSkill) {
        res = await apiFetch("/api/admin/vfx/save-skill-override", {
          method: "POST",
          headers: getHeaders(true),
          body: JSON.stringify({
            skillId: activeSkill.id,
            animation_id: currentAnim.id,
            range: vals.range,
            vfx_override: {
              scale: vals.scale,
              fps: vals.fps,
              tint: vals.tint || undefined,
              originMode: vals.originMode,
              offsetX: vals.offsetX,
              offsetY: vals.offsetY,
              rotation: vals.rotation,
              flipX: vals.flipX,
              range: vals.range
            }
          })
        });
      } else if (editMode === "monster" && activeMonsterRef) {
        res = await apiFetch("/api/admin/vfx/save-monster-skill", {
          method: "POST",
          headers: getHeaders(true),
          body: JSON.stringify({
            monsterId: activeMonsterRef.id,
            ruleIndex: activeMonsterRef.ruleIndex,
            actionIndex: activeMonsterRef.actionIndex,
            vfx: currentAnim.id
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
      const prevMonKey = activeMonsterRef ? `${activeMonsterRef.id}:${activeMonsterRef.ruleIndex}:${activeMonsterRef.actionIndex}` : null;
      const [snap] = await Promise.all([
        apiFetch("/api/admin/vfx/usage"),
        refreshGeminiStatus()
      ]);

      manifestData = snap.manifest || {};
      pvfxCatalog = snap.pvfx || { effects: [] };
      usageMap = snap.usageMap || {};
      heroesList = snap.heroes || [];
      allHeroSkills = snap.allHeroSkills || [];
      monsterBehaviors = snap.monsterBehaviors || [];
      testTargets = snap.testTargets || [];
      simMaps = snap.simMaps || [];
      ctx.state.pvfxCatalog = pvfxCatalog;

      animationsCache = buildAnimationsList();
      ctx.state.animationsCache = animationsCache;

      const enSel = document.getElementById("vfx-sim-enemy-select");
      if (enSel && testTargets.length > 0) {
        const curVal = enSel.value;
        enSel.innerHTML = testTargets.map((m) => (
          `<option value="${escapeHtml(m.sprite)}" data-scale="${Number(m.scale || 1)}">${escapeHtml(m.name)}</option>`
        )).join("");
        if (curVal && testTargets.some((t) => t.sprite === curVal)) enSel.value = curVal;
        loadSimMonsterSprite(enSel.value || testTargets[0].sprite);
      }

      loadSimMap(document.getElementById("vfx-sim-map-select")?.value || "pomarbranco");

      if (preserveSelection && editMode === "skill" && prevSkillId) {
        const sk = allHeroSkills.find((s) => s.id === prevSkillId);
        if (sk) return selectHeroSkill(sk);
      }
      if (preserveSelection && editMode === "monster" && prevMonKey) {
        const m = monsterBehaviors.find((x) => `${x.id}:${x.ruleIndex}:${x.actionIndex}` === prevMonKey);
        if (m) return selectMonsterBehavior(m);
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
      console.warn("[VFX Studio] Erro ao carregar dados:", e);
    }
  }

  // Event bindings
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

  document.getElementById("vfx-scale-slider")?.addEventListener("input", (e) => {
    const v = parseFloat(e.target.value || "1.0");
    const lbl = document.getElementById("vfx-scale-label");
    if (lbl) lbl.textContent = `${v.toFixed(2)}x`;
  });
  document.getElementById("vfx-fps-slider")?.addEventListener("input", (e) => {
    const lbl = document.getElementById("vfx-fps-label");
    if (lbl) lbl.textContent = String(e.target.value || "24");
  });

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
  document.getElementById("btn-vfx-loop")?.addEventListener("click", () => {
    curFrameIdx = Number(currentAnim?.startFrame ?? 0);
    isLooping = true;
    isPlaying = true;
    inFlightTraj = false;
    lastFrameTs = performance.now();
  });
  document.getElementById("btn-vfx-pause")?.addEventListener("click", () => { isPlaying = false; });
  document.getElementById("vfx-frame-scrubber")?.addEventListener("input", (e) => {
    isPlaying = false;
    curFrameIdx = parseInt(e.target.value || "0", 10) || 0;
    updateFrameCounter();
  });

  document.getElementById("vfx-sim-map-select")?.addEventListener("change", (e) => loadSimMap(e.target.value));
  document.getElementById("vfx-sim-enemy-select")?.addEventListener("change", (e) => loadSimMonsterSprite(e.target.value));

  // Gallery modal
  document.getElementById("btn-open-vfx-gallery")?.addEventListener("click", () => {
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
      galFilter = btn.dataset.gal || "painted";
      renderGalleryModal();
    });
  });
  document.getElementById("vfx-gal-search")?.addEventListener("input", (e) => {
    galSearch = e.target.value || "";
    renderGalleryModal();
  });

  // Canvas drag for Hero and Target
  const simCanvas = document.getElementById("anim-test-canvas");
  if (simCanvas) {
    const getCanvasCoords = (ev) => {
      const r = simCanvas.getBoundingClientRect();
      return {
        x: Math.max(24, Math.min(simCanvas.width - 24, ((ev.clientX - r.left) / r.width) * simCanvas.width)),
        y: Math.max(50, Math.min(simCanvas.height - 16, ((ev.clientY - r.top) / r.height) * simCanvas.height))
      };
    };
    simCanvas.addEventListener("mousedown", (ev) => {
      const pt = getCanvasCoords(ev);
      if (Math.hypot(pt.x - vfxOrigin.x, pt.y - (vfxOrigin.y - 24)) < 32) draggingActor = "origin";
      else if (Math.hypot(pt.x - vfxTarget.x, pt.y - (vfxTarget.y - 24)) < 36) draggingActor = "target";
      else vfxTarget = pt;
    });
    simCanvas.addEventListener("mousemove", (ev) => {
      if (!draggingActor) return;
      const pt = getCanvasCoords(ev);
      if (draggingActor === "origin") vfxOrigin = pt;
      else vfxTarget = pt;
    });
    window.addEventListener("mouseup", () => { draggingActor = null; });
  }

  // Atalho 1..8 no teclado para testar skills do herói selecionado
  window.addEventListener("keydown", (ev) => {
    const tab = document.getElementById("tab-animations");
    if (!tab || !tab.classList.contains("active")) return;
    if (document.activeElement && ["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName)) return;
    const n = Number(ev.key);
    if (n >= 1 && n <= 8 && selectedHeroId) {
      const sk = allHeroSkills.find((s) => s.hero_id === selectedHeroId && Number(s.slot) === n);
      if (sk) selectHeroSkill(sk);
    }
  });

  // Gemini: Sugerir para esta Skill
  document.getElementById("btn-vfx-gemini-suggest")?.addEventListener("click", async () => {
    if (!activeSkill) {
      return customAlert("Assistente Gemini", "Selecione uma skill de herói na coluna da esquerda primeiro.");
    }
    const btn = document.getElementById("btn-vfx-gemini-suggest");
    if (btn) { btn.disabled = true; btn.textContent = "Consultando Gemini..."; }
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
        tint: sug.tint || "",
        originMode: sug.originMode || "target",
        range: activeSkill.range,
        offsetX: sug.offsetX ?? 0,
        offsetY: sug.offsetY ?? 0,
        rotation: 0,
        flipX: false
      });
      const rEl = document.getElementById("vfx-gemini-reason");
      if (rEl) rEl.textContent = sug.reason || "Proposta aplicada na prévia.";
      document.getElementById("vfx-gemini-preview-banner")?.classList.remove("hidden");
      playOnce();
    } catch (err) {
      await customAlert("Gemini VFX", err.message || String(err));
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = "Sugerir para esta Skill (Gemini)"; }
    }
  });

  document.getElementById("btn-vfx-gemini-apply")?.addEventListener("click", saveCurrentVfx);
  document.getElementById("btn-vfx-gemini-discard")?.addEventListener("click", () => {
    pendingGeminiSuggestion = null;
    document.getElementById("vfx-gemini-preview-banner")?.classList.add("hidden");
    if (activeSkill) selectHeroSkill(activeSkill);
  });

  // Gemini: Otimizar 8 Skills do Herói
  document.getElementById("btn-vfx-gemini-hero")?.addEventListener("click", async () => {
    const heroId = activeSkill?.hero_id || selectedHeroId || "geralt";
    const btn = document.getElementById("btn-vfx-gemini-hero");
    if (btn) { btn.disabled = true; btn.textContent = "Otimizando 8 Skills..."; }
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
      if (btn) { btn.disabled = false; btn.textContent = "Otimizar as 8 Skills do Herói (Gemini)"; }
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

  loadSimMap("pomarbranco");
  loadSimMonsterSprite("vaca");
  if (!rafId) rafId = requestAnimationFrame(drawSimulatorFrame);

  return {
    loadAnimations,
    populateVfxActorsDropdowns: () => {}
  };
}
