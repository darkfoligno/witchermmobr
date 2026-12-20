import { escapeHtml, showToast, customAlert, apiFetch, getHeaders } from "./ui.js";

const TARGET_GERALT_PX = 60;
const CUSTOM_GEMINI_IDS = new Set([
  "pvfx:custom/arcane-owl",
  "pvfx:custom/obsidian-raven",
  "pvfx:custom/bat-swarm",
  "pvfx:custom/throwing-axe",
  "pvfx:custom/shattering-mirror"
]);

export function createAnimationsModule(ctx) {
  let manifestData = {};
  let pvfxCatalog = { effects: [] };
  let usageMap = {};
  let allHeroSkills = [];
  let simMaps = [];
  let animationsCache = [];

  let activeFilter = "used";
  let searchQuery = "";
  let editMode = "global"; // "global" | "skill" | "monster"
  let currentAnim = null;
  let activeSkill = null;
  let activeMonsterRef = null;
  let pendingGeminiSuggestion = null;
  let pendingHeroProposals = [];

  // Simulator state
  let simMapImg = new Image();
  let simMapKey = "pomarbranco";
  let simHeroImg = new Image();
  let simMonsterImg = new Image();
  let simVfxImg = new Image();
  let vfxOrigin = { x: 200, y: 185 };
  let vfxTarget = { x: 330, y: 185 };
  let activePick = "origin";
  let draggingActor = null;
  let isPlaying = false;
  let isLooping = false;
  let curFrameIdx = 0;
  let lastFrameTs = 0;
  let rafId = null;
  let trajProgress = 0;
  let inFlightTraj = false;

  const heroesFallback = [
    { id: "geralt", name: "Geralt de Rívia", sprite: "geralt" },
    { id: "ciri", name: "Ciri", sprite: "ciri" },
    { id: "yennefer", name: "Yennefer", sprite: "yennefer" },
    { id: "triss", name: "Triss", sprite: "triss" },
    { id: "vesemir", name: "Vesemir", sprite: "vesemir" },
    { id: "eskel", name: "Eskel", sprite: "eskel" },
    { id: "lambert", name: "Lambert", sprite: "lambert" },
    { id: "olgierd", name: "Olgierd", sprite: "olgierd" },
    { id: "dettlaff", name: "Dettlaff", sprite: "dettlaff" },
    { id: "saskia", name: "Saskia", sprite: "saskia" },
    { id: "iorveth", name: "Iorveth", sprite: "iorveth" },
    { id: "vivienne", name: "Vivienne", sprite: "vivienne" }
  ];

  function getUsageCount(animId) {
    const u = usageMap[animId];
    if (!u) return 0;
    return (u.heroes?.length || 0) + (u.monsters?.length || 0);
  }

  function buildAnimationsListFromUsage() {
    const items = [];
    const seen = new Set();

    for (const [cleanKey, meta] of Object.entries(manifestData || {})) {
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
      const isCust = CUSTOM_GEMINI_IDS.has(e.id) || String(e.id).startsWith("pvfx:custom/") || String(e.id).startsWith("pvfx:projectiles/");
      const used = getUsageCount(e.id) > 0;
      if (!isCust && !used) continue; // Oculta pvfx scifi não utilizados por padrão
      seen.add(e.id);
      items.push({
        id: e.id,
        cleanKey: e.id,
        name: e.name || e.id,
        isPvfx: true,
        isCustom: isCust,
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

    items.sort((a, b) => {
      const ua = getUsageCount(a.id);
      const ub = getUsageCount(b.id);
      if (ub !== ua) return ub - ua;
      return a.name.localeCompare(b.name);
    });
    return items;
  }

  function renderSidebarList() {
    const list = document.getElementById("animations-list");
    if (!list) return;
    const q = searchQuery.trim().toLowerCase();

    const filtered = animationsCache.filter((a) => {
      const uCount = getUsageCount(a.id);
      if (activeFilter === "used" && uCount === 0) return false;
      if (activeFilter === "painted" && a.isPvfx) return false;
      if (activeFilter === "custom" && !a.isCustom) return false;

      if (q) {
        const u = usageMap[a.id];
        const heroMatch = (u?.heroes || []).some((h) => `${h.heroName} ${h.name} ${h.hero_id}`.toLowerCase().includes(q));
        const monMatch = (u?.monsters || []).some((m) => `${m.name} ${m.id}`.toLowerCase().includes(q));
        const selfMatch = `${a.id} ${a.name}`.toLowerCase().includes(q);
        if (!selfMatch && !heroMatch && !monMatch) return false;
      }
      return true;
    });

    list.innerHTML = "";
    filtered.forEach((a) => {
      const uCount = getUsageCount(a.id);
      const div = document.createElement("div");
      div.className = "entity-item" + (currentAnim?.id === a.id ? " active" : "");
      const icon = a.isCustom ? "🌟" : (a.isPvfx ? "🏹" : "🎨");
      div.innerHTML = `
        <span style="flex:1; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${icon} ${escapeHtml(a.name)}</span>
        ${uCount > 0 ? `<span style="font-size:0.68rem; background:#2b6cb0; color:#fff; padding:1px 6px; border-radius:10px;">${uCount}</span>` : ""}
      `;
      div.addEventListener("click", () => {
        editMode = "global";
        activeSkill = null;
        activeMonsterRef = null;
        pendingGeminiSuggestion = null;
        selectAnimation(a);
      });
      list.appendChild(div);
    });

    const titleEl = document.getElementById("vfx-list-title");
    if (titleEl) titleEl.textContent = `Biblioteca VFX (${filtered.length}/${animationsCache.length})`;
  }

  function populateSkillAnimDropdown(selectedId) {
    const sel = document.getElementById("vfx-skill-anim-select");
    if (!sel) return;
    sel.innerHTML = animationsCache.map((a) => (
      `<option value="${escapeHtml(a.id)}" ${a.id === selectedId ? "selected" : ""}>${a.isCustom ? "🌟" : "🎨"} ${escapeHtml(a.name)} (${a.id})</option>`
    )).join("");
  }

  function renderUsageChips(animId) {
    const box = document.getElementById("vfx-usage-chips");
    if (!box) return;
    const u = usageMap[animId] || { heroes: [], monsters: [] };
    if (u.heroes.length === 0 && u.monsters.length === 0) {
      box.innerHTML = `<span style="font-size:0.74rem; color:#a0aec0;">Nenhum herói ou monstro usa esta animação atualmente.</span>`;
      return;
    }

    const chips = [];
    for (const sk of u.heroes) {
      const hasOv = sk.vfx_override && Object.keys(sk.vfx_override).length > 0;
      const isAct = editMode === "skill" && activeSkill?.id === sk.id;
      chips.push(`
        <button type="button" class="btn-micro vfx-usage-hero-chip" data-skill-id="${escapeHtml(sk.id)}"
          style="padding:3px 8px; font-size:0.72rem; background:${isAct ? "#2b6cb0" : "#1b2638"}; border-color:${isAct ? "#ecc94b" : "#4299e1"}; color:#ebf8ff;">
          🧙 ${escapeHtml(sk.heroName)} [${sk.slot}] ${escapeHtml(sk.name)}
          ${hasOv ? `<span style="background:#d69e2e; color:#111; padding:0 4px; border-radius:3px; font-size:0.65rem; font-weight:bold; margin-left:3px;">Custom</span>` : ""}
        </button>
      `);
    }
    for (const mon of u.monsters) {
      const isAct = editMode === "monster" && activeMonsterRef?.id === mon.id && activeMonsterRef?.ruleIndex === mon.ruleIndex;
      chips.push(`
        <button type="button" class="btn-micro vfx-usage-mon-chip" data-mon-id="${escapeHtml(mon.id)}" data-ridx="${mon.ruleIndex}" data-aidx="${mon.actionIndex}"
          style="padding:3px 8px; font-size:0.72rem; background:${isAct ? "#9b2c2c" : "#2d1a1a"}; border-color:${isAct ? "#ecc94b" : "#e53e3e"}; color:#fed7d7;">
          👹 ${escapeHtml(mon.name)} — ${escapeHtml(mon.ruleName)}
        </button>
      `);
    }
    box.innerHTML = chips.join("");

    box.querySelectorAll(".vfx-usage-hero-chip").forEach((btn) => {
      btn.addEventListener("click", () => {
        const sk = allHeroSkills.find((s) => s.id === btn.dataset.skillId);
        if (sk) enterSkillEditMode(sk);
      });
    });
    box.querySelectorAll(".vfx-usage-mon-chip").forEach((btn) => {
      btn.addEventListener("click", () => {
        const m = (usageMap[animId]?.monsters || []).find((x) => x.id === btn.dataset.monId && String(x.ruleIndex) === btn.dataset.ridx && String(x.actionIndex) === btn.dataset.aidx);
        if (m) enterMonsterEditMode(m);
      });
    });
  }

  function syncModeUI() {
    const banner = document.getElementById("vfx-mode-banner");
    const backBtn = document.getElementById("btn-vfx-back-global");
    const gemBtn = document.getElementById("btn-vfx-gemini-suggest");
    const nameWrap = document.getElementById("vfx-name-wrap");
    const swapWrap = document.getElementById("vfx-skill-anim-wrap");
    const gemBanner = document.getElementById("vfx-gemini-preview-banner");

    if (gemBanner) {
      if (pendingGeminiSuggestion) {
        gemBanner.classList.remove("hidden");
        const rEl = document.getElementById("vfx-gemini-reason");
        if (rEl) rEl.textContent = pendingGeminiSuggestion.reason || "";
      } else {
        gemBanner.classList.add("hidden");
      }
    }

    if (editMode === "skill" && activeSkill) {
      if (banner) banner.textContent = `Modo: Edição Individual — ${activeSkill.heroName} [${activeSkill.slot}] ${activeSkill.name}`;
      backBtn?.classList.remove("hidden");
      gemBtn?.classList.remove("hidden");
      nameWrap?.classList.add("hidden");
      swapWrap?.classList.remove("hidden");
      populateSkillAnimDropdown(activeSkill.animation_id);
    } else if (editMode === "monster" && activeMonsterRef) {
      if (banner) banner.textContent = `Modo: Edição de Monstro — ${activeMonsterRef.name} (${activeMonsterRef.ruleName})`;
      backBtn?.classList.remove("hidden");
      gemBtn?.classList.add("hidden");
      nameWrap?.classList.add("hidden");
      swapWrap?.classList.remove("hidden");
      populateSkillAnimDropdown(activeMonsterRef.vfx);
    } else {
      if (banner) banner.textContent = `Modo: Edição Global da Animação (${currentAnim?.id || ""})`;
      backBtn?.classList.add("hidden");
      gemBtn?.classList.add("hidden");
      nameWrap?.classList.remove("hidden");
      swapWrap?.classList.add("hidden");
    }
  }

  function applyFormValues({ id, name, scale, fps, tint, originMode, range, offsetX, offsetY, rotation, flipX, blendMode, followTarget }) {
    const setVal = (elId, val) => { const el = document.getElementById(elId); if (el) el.value = val; };
    setVal("vfx-id", id || "");
    setVal("vfx-name", name || "");
    const sc = Number(scale || 1.0);
    setVal("vfx-scale-slider", sc);
    setVal("vfx-scale", sc);
    const lbl = document.getElementById("vfx-scale-label");
    if (lbl) lbl.textContent = `${sc.toFixed(2)}x`;
    setVal("vfx-fps", Math.round(Number(fps || 20)));
    const tintHex = tint && /^#[0-9a-fA-F]{6}$/.test(tint) ? tint : "#ffffff";
    setVal("vfx-tint-color", tintHex);
    const tLabel = document.getElementById("vfx-tint-hex");
    if (tLabel) tLabel.textContent = tint && tint.toLowerCase() !== "#ffffff" ? tint : "Sem tint (original)";
    setVal("vfx-origin", originMode || "auto");
    setVal("vfx-range", Math.round(Number(range || 160)));
    setVal("vfx-offset-x", Math.round(Number(offsetX || 0)));
    setVal("vfx-offset-y", Math.round(Number(offsetY || 0)));
    setVal("vfx-rotation", Math.round(Number(rotation || 0)));
    setVal("vfx-blend-mode", blendMode || "NORMAL");
    const flipEl = document.getElementById("vfx-flip-x");
    if (flipEl) flipEl.checked = Boolean(flipX);
    const folEl = document.getElementById("vfx-follow-target");
    if (folEl) folEl.checked = followTarget !== false;
  }

  function readFormValues() {
    const tintRaw = document.getElementById("vfx-tint-color")?.value || "#ffffff";
    const tintText = document.getElementById("vfx-tint-hex")?.textContent || "";
    const hasTint = tintText.startsWith("#") && tintRaw.toLowerCase() !== "#ffffff";
    return {
      scale: parseFloat(document.getElementById("vfx-scale")?.value || "1.0") || 1.0,
      fps: parseInt(document.getElementById("vfx-fps")?.value || "20", 10) || 20,
      tint: hasTint ? tintRaw : "",
      originMode: document.getElementById("vfx-origin")?.value || "auto",
      range: parseInt(document.getElementById("vfx-range")?.value || "160", 10) || 160,
      offsetX: parseInt(document.getElementById("vfx-offset-x")?.value || "0", 10) || 0,
      offsetY: parseInt(document.getElementById("vfx-offset-y")?.value || "0", 10) || 0,
      rotation: parseInt(document.getElementById("vfx-rotation")?.value || "0", 10) || 0,
      blendMode: document.getElementById("vfx-blend-mode")?.value || "NORMAL",
      flipX: Boolean(document.getElementById("vfx-flip-x")?.checked),
      followTarget: Boolean(document.getElementById("vfx-follow-target")?.checked)
    };
  }

  function loadSimVfxImage(anim) {
    if (!anim?.url) return;
    simVfxImg = new Image();
    simVfxImg.src = anim.url;
    curFrameIdx = Number(anim.startFrame ?? 0);
    const scrubber = document.getElementById("vfx-frame-scrubber");
    if (scrubber) {
      scrubber.min = Number(anim.startFrame ?? 0);
      scrubber.max = Math.max(Number(anim.startFrame ?? 0), Number(anim.endFrame ?? 10));
      scrubber.value = curFrameIdx;
    }
    updateFrameCounter();
  }

  function selectAnimation(a) {
    if (!a) return;
    currentAnim = a;
    loadSimVfxImage(a);
    applyFormValues({
      id: a.id,
      name: a.name,
      scale: a.scale ?? 1.0,
      fps: a.fps ?? 20,
      tint: "",
      originMode: a.defaultOriginMode || "auto",
      range: 160,
      offsetX: a.defaultOffsetX || 0,
      offsetY: a.defaultOffsetY || 0,
      rotation: a.defaultRotation || 0,
      flipX: false,
      blendMode: "NORMAL",
      followTarget: true
    });
    syncModeUI();
    renderSidebarList();
    renderUsageChips(a.id);
    playOnce();
  }

  function enterSkillEditMode(sk) {
    editMode = "skill";
    activeSkill = sk;
    activeMonsterRef = null;
    pendingGeminiSuggestion = null;
    const animObj = animationsCache.find((a) => a.id === sk.animation_id) || currentAnim;
    if (animObj) {
      currentAnim = animObj;
      loadSimVfxImage(animObj);
    }
    const heroSel = document.getElementById("vfx-sim-hero-select");
    if (heroSel && sk.hero_id) {
      heroSel.value = sk.hero_id;
      loadSimHeroSprite(sk.hero_id);
    }
    const ov = sk.vfx_override || {};
    applyFormValues({
      id: `${sk.id} (${sk.heroName} [${sk.slot}])`,
      name: sk.name,
      scale: ov.scale ?? animObj?.scale ?? 1.0,
      fps: ov.fps ?? animObj?.fps ?? 24,
      tint: ov.tint || "",
      originMode: ov.originMode || animObj?.defaultOriginMode || "auto",
      range: ov.range ?? sk.range ?? 85,
      offsetX: ov.offsetX ?? animObj?.defaultOffsetX ?? 0,
      offsetY: ov.offsetY ?? animObj?.defaultOffsetY ?? 0,
      rotation: ov.rotation ?? animObj?.defaultRotation ?? 0,
      flipX: Boolean(ov.flipX),
      blendMode: ov.blendMode || "NORMAL",
      followTarget: ov.followTarget !== false
    });
    syncModeUI();
    renderUsageChips(currentAnim?.id || sk.animation_id);
    playOnce();
  }

  function enterMonsterEditMode(mon) {
    editMode = "monster";
    activeMonsterRef = mon;
    activeSkill = null;
    pendingGeminiSuggestion = null;
    const animObj = animationsCache.find((a) => a.id === mon.vfx) || currentAnim;
    if (animObj) {
      currentAnim = animObj;
      loadSimVfxImage(animObj);
    }
    const enSel = document.getElementById("vfx-sim-enemy-select");
    if (enSel && mon.sprite) {
      loadSimMonsterSprite(mon.sprite);
    }
    applyFormValues({
      id: `${mon.id} (Regra #${mon.ruleIndex + 1})`,
      name: mon.name,
      scale: animObj?.scale ?? 1.0,
      fps: animObj?.fps ?? 20,
      tint: "",
      originMode: "target",
      range: 180,
      offsetX: 0,
      offsetY: 0,
      rotation: 0,
      flipX: false,
      blendMode: "NORMAL",
      followTarget: true
    });
    syncModeUI();
    renderUsageChips(currentAnim?.id || mon.vfx);
    playOnce();
  }

  function loadSimMap(mapId) {
    simMapKey = mapId || "pomarbranco";
    const mInfo = simMaps.find((m) => m.id === simMapKey);
    simMapImg = new Image();
    simMapImg.src = mInfo?.imageUrl || `/assets/maps/${simMapKey}.webp`;
  }

  function loadSimHeroSprite(heroKey) {
    const clean = String(heroKey || "geralt").toLowerCase();
    simHeroImg = new Image();
    simHeroImg.src = `/sprites_padronizados/${clean}.webp`;
    simHeroImg.onerror = () => {
      if (!simHeroImg.src.endsWith(".png")) simHeroImg.src = `/sprites_padronizados/${clean}.png`;
    };
  }

  function loadSimMonsterSprite(spriteKey) {
    const clean = String(spriteKey || "afogador").toLowerCase();
    simMonsterImg = new Image();
    simMonsterImg.src = `/sprites_padronizados/${clean}.webp`;
    simMonsterImg.onerror = () => {
      if (!simMonsterImg.src.endsWith(".png")) simMonsterImg.src = `/sprites_padronizados/${clean}.png`;
    };
  }

  function populateSimDropdowns() {
    const hSel = document.getElementById("vfx-sim-hero-select");
    if (hSel) {
      const seen = new Set();
      const heroOpts = [];
      for (const s of allHeroSkills) {
        if (!seen.has(s.hero_id)) {
          seen.add(s.hero_id);
          heroOpts.push({ id: s.hero_id, name: s.heroName, sprite: s.heroSprite || s.hero_id });
        }
      }
      const list = heroOpts.length > 0 ? heroOpts : heroesFallback;
      hSel.innerHTML = list.map((h) => `<option value="${escapeHtml(h.id)}">${escapeHtml(h.name)}</option>`).join("");
      loadSimHeroSprite(hSel.value || "geralt");
    }

    const eSel = document.getElementById("vfx-sim-enemy-select");
    if (eSel) {
      const mons = Array.isArray(ctx.state?.monsters) && ctx.state.monsters.length > 0
        ? ctx.state.monsters
        : [{ id: "afogador", name: "Afogador", sprite: "afogador", scale: 1.0 }, { id: "grifo", name: "Grifo", sprite: "grifo", scale: 1.6 }];
      eSel.innerHTML = mons.slice(0, 80).map((m) => (
        `<option value="${escapeHtml(m.sprite || m.id)}" data-scale="${Number(m.scale || 1)}">${escapeHtml(m.name)}</option>`
      )).join("");
      loadSimMonsterSprite(eSel.value || "afogador");
    }
  }

  function updateFrameCounter() {
    const el = document.getElementById("anim-frame-counter");
    const sF = Number(currentAnim?.startFrame ?? 0);
    const eF = Number(currentAnim?.endFrame ?? Math.max(0, Number(currentAnim?.frames || 1) - 1));
    if (el) el.textContent = `Frame ${curFrameIdx} / ${eF} (Início ${sF})`;
    const scr = document.getElementById("vfx-frame-scrubber");
    if (scr) scr.value = curFrameIdx;
  }

  function playOnce() {
    const vals = readFormValues();
    const dist = Math.hypot(vfxTarget.x - vfxOrigin.x, vfxTarget.y - vfxOrigin.y);
    const isRanged = vals.originMode === "projectile" || (vals.originMode === "auto" && vals.range > 105 && dist > 64);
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

    // 1. Fundo real do mapa (viewport 1:1 centralizado)
    if (simMapImg.complete && simMapImg.naturalWidth > 0) {
      const sx = Math.max(0, Math.floor((simMapImg.naturalWidth - W) / 2));
      const sy = Math.max(0, Math.floor((simMapImg.naturalHeight - H) / 2));
      c.drawImage(simMapImg, sx, sy, W, H, 0, 0, W, H);
    } else {
      c.fillStyle = "#16120e";
      c.fillRect(0, 0, W, H);
    }

    const vals = readFormValues();
    const dist = Math.hypot(vfxTarget.x - vfxOrigin.x, vfxTarget.y - vfxOrigin.y);
    const inRange = dist <= vals.range;

    // 2. Círculo real de alcance + linha de distância em px e tiles
    c.save();
    c.beginPath();
    c.arc(vfxOrigin.x, vfxOrigin.y, vals.range, 0, Math.PI * 2);
    c.strokeStyle = inRange ? "rgba(72, 187, 120, 0.55)" : "rgba(245, 101, 101, 0.55)";
    c.lineWidth = 1.5;
    c.setLineDash([6, 4]);
    c.stroke();
    c.setLineDash([]);

    c.beginPath();
    c.moveTo(vfxOrigin.x, vfxOrigin.y - 20);
    c.lineTo(vfxTarget.x, vfxTarget.y - 20);
    c.strokeStyle = inRange ? "rgba(236, 201, 75, 0.6)" : "rgba(245, 101, 101, 0.7)";
    c.lineWidth = 1.5;
    c.stroke();
    c.restore();

    const distBadge = document.getElementById("vfx-sim-distance-badge");
    if (distBadge) {
      distBadge.textContent = `Distância: ${Math.round(dist)}px (${(dist / 32).toFixed(1)} tiles) • ${inRange ? "Dentro do Alcance" : "Fora do Alcance"}`;
      distBadge.style.color = inRange ? "#68d391" : "#fc8181";
    }
    const oc = document.getElementById("vfx-origin-coords");
    const tc = document.getElementById("vfx-target-coords");
    if (oc) oc.textContent = `${Math.round(vfxOrigin.x)}, ${Math.round(vfxOrigin.y)}`;
    if (tc) tc.textContent = `${Math.round(vfxTarget.x)}, ${Math.round(vfxTarget.y)}`;

    // 3. Desenha Herói (TARGET_GERALT_PX ~ 60px)
    const drawActor = (img, x, y, targetPx, label, ringColor) => {
      c.fillStyle = "rgba(0,0,0,0.4)";
      c.beginPath();
      c.ellipse(x, y, 16, 6, 0, 0, Math.PI * 2);
      c.fill();
      if (img.complete && img.naturalWidth > 0) {
        const fw = Math.floor(img.naturalWidth / 4);
        const fh = Math.floor(img.naturalHeight / 4);
        const drawH = targetPx;
        const drawW = Math.round(fw * (drawH / Math.max(1, fh)));
        c.drawImage(img, 0, 0, fw, fh, Math.round(x - drawW / 2), Math.round(y - drawH), drawW, drawH);
      } else {
        c.fillStyle = ringColor;
        c.fillRect(x - 12, y - 48, 24, 48);
      }
      c.font = "bold 10px sans-serif";
      c.fillStyle = "#fff";
      c.textAlign = "center";
      c.fillText(label, x, y - targetPx - 6);
    };

    const monOpt = document.getElementById("vfx-sim-enemy-select")?.selectedOptions?.[0];
    const monScale = Number(monOpt?.dataset?.scale || 1.0);
    const monPx = Math.max(36, Math.min(180, Math.round(TARGET_GERALT_PX * monScale)));
    drawActor(simHeroImg, vfxOrigin.x, vfxOrigin.y, TARGET_GERALT_PX, "Herói", "#48bb78");
    drawActor(simMonsterImg, vfxTarget.x, vfxTarget.y, monPx, monOpt?.textContent || "Alvo", "#fc8181");

    // 4. Avanço de frame / trajetória real
    const sF = Number(currentAnim?.startFrame ?? 0);
    const eF = Math.max(sF, Number(currentAnim?.endFrame ?? Math.max(0, Number(currentAnim?.frames || 1) - 1)));
    const dt = Math.max(0, nowTs - (lastFrameTs || nowTs));
    if (isPlaying) {
      if (inFlightTraj) {
        trajProgress = Math.min(1, trajProgress + dt / 170);
        const bx = vfxOrigin.x + (vfxTarget.x - vfxOrigin.x) * trajProgress;
        const by = (vfxOrigin.y - 22) + (vfxTarget.y - vfxOrigin.y) * trajProgress;
        c.save();
        c.translate(bx, by);
        c.rotate(Math.atan2(vfxTarget.y - vfxOrigin.y, vfxTarget.x - vfxOrigin.x));
        c.fillStyle = vals.tint || "#63b3ed";
        c.fillRect(-11, -2, 22, 4);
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
            if (isLooping) {
              curFrameIdx = sF;
            } else {
              curFrameIdx = eF;
              isPlaying = false;
            }
          }
          updateFrameCounter();
        }
      }
    }

    // 5. Renderiza VFX na escala e centro óptico 1:1 do GameScene.js
    if (!inFlightTraj && currentAnim && simVfxImg.complete && simVfxImg.naturalWidth > 0) {
      const fw = Math.max(1, currentAnim.frameWidth || 192);
      const fh = Math.max(1, currentAnim.frameHeight || 192);
      const cols = Math.max(1, currentAnim.cols || Math.floor(simVfxImg.naturalWidth / fw));
      const col = curFrameIdx % cols;
      const row = Math.floor(curFrameIdx / cols);
      const maxDim = Math.max(fw, fh);
      const fillRatio = Math.max(0.35, Math.min(1.0, Number(currentAnim.visualFillRatio || 0.75)));
      const fillComp = Math.max(0.85, Math.min(1.55, 0.72 / fillRatio));
      const drawPx = 96 * fillComp * vals.scale;
      const tScale = drawPx / maxDim;

      const optOffX = Number(currentAnim.anchorOffsetX || 0) * fw * tScale * (vals.flipX ? -1 : 1);
      const optOffY = Number(currentAnim.anchorOffsetY || 0) * fh * tScale;

      let fx = vfxTarget.x;
      let fy = vfxTarget.y - monPx * 0.34;
      if (vals.originMode === "caster") {
        fx = vfxOrigin.x;
        fy = vfxOrigin.y - TARGET_GERALT_PX * 0.34;
      } else if (vals.originMode === "ground") {
        fx = vfxTarget.x;
        fy = vfxTarget.y;
      }

      c.save();
      c.translate(fx - optOffX + vals.offsetX, fy - optOffY + vals.offsetY);
      c.rotate((vals.rotation * Math.PI) / 180);
      if (vals.flipX) c.scale(-1, 1);
      if (vals.blendMode === "ADD") c.globalCompositeOperation = "lighter";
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

  async function saveCurrentVfx() {
    if (!currentAnim) return;
    const vals = readFormValues();
    try {
      let res;
      if (editMode === "skill" && activeSkill) {
        const chosenAnim = document.getElementById("vfx-skill-anim-select")?.value || activeSkill.animation_id;
        res = await apiFetch("/api/admin/vfx/save-skill-override", {
          method: "POST",
          headers: getHeaders(true),
          body: JSON.stringify({
            skillId: activeSkill.id,
            animation_id: chosenAnim,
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
              blendMode: vals.blendMode,
              followTarget: vals.followTarget,
              range: vals.range
            }
          })
        });
      } else if (editMode === "monster" && activeMonsterRef) {
        const chosenAnim = document.getElementById("vfx-skill-anim-select")?.value || activeMonsterRef.vfx;
        res = await apiFetch("/api/admin/vfx/save-monster-skill", {
          method: "POST",
          headers: getHeaders(true),
          body: JSON.stringify({
            monsterId: activeMonsterRef.id,
            ruleIndex: activeMonsterRef.ruleIndex,
            actionIndex: activeMonsterRef.actionIndex,
            vfx: chosenAnim
          })
        });
      } else {
        res = await apiFetch("/api/admin/vfx/save-global", {
          method: "POST",
          headers: getHeaders(true),
          body: JSON.stringify({
            id: currentAnim.id,
            name: document.getElementById("vfx-name")?.value || currentAnim.name,
            fps: vals.fps,
            scale: vals.scale,
            offsetX: vals.offsetX,
            offsetY: vals.offsetY,
            rotation: vals.rotation,
            originMode: vals.originMode,
            range: vals.range
          })
        });
      }
      if (!res?.ok) throw new Error(res?.error || "Falha ao salvar VFX.");
      pendingGeminiSuggestion = null;
      showToast(res.message || "Salvo e sincronizado em tempo real!", "success");
      await loadAnimations({ preserveSelection: true });
    } catch (err) {
      await customAlert("Erro ao salvar VFX", err.message || String(err));
    }
  }

  async function loadAnimations({ preserveSelection = false } = {}) {
    try {
      const prevAnimId = currentAnim?.id;
      const prevSkillId = activeSkill?.id;
      const snap = await apiFetch("/api/admin/vfx/usage");
      manifestData = snap.manifest || {};
      pvfxCatalog = snap.pvfx || { effects: [] };
      usageMap = snap.usageMap || {};
      allHeroSkills = snap.allHeroSkills || [];
      simMaps = snap.simMaps || [];
      ctx.state.pvfxCatalog = pvfxCatalog;

      animationsCache = buildAnimationsListFromUsage();
      ctx.state.animationsCache = animationsCache;
      populateSimDropdowns();

      if (preserveSelection && prevSkillId && editMode === "skill") {
        const sk = allHeroSkills.find((s) => s.id === prevSkillId);
        if (sk) {
          enterSkillEditMode(sk);
          renderSidebarList();
          return;
        }
      }
      const targetAnim = (preserveSelection && prevAnimId)
        ? animationsCache.find((a) => a.id === prevAnimId)
        : (animationsCache.find((a) => getUsageCount(a.id) > 0) || animationsCache[0]);
      renderSidebarList();
      if (targetAnim) selectAnimation(targetAnim);
    } catch (e) {
      console.warn("[VFX Editor] Erro ao carregar uso/manifesto:", e);
    }
  }

  // Event bindings
  document.querySelectorAll(".vfx-filter-tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".vfx-filter-tab").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      activeFilter = btn.dataset.filter || "used";
      renderSidebarList();
    });
  });

  document.getElementById("vfx-search-input")?.addEventListener("input", (e) => {
    searchQuery = e.target.value || "";
    renderSidebarList();
  });

  document.getElementById("btn-vfx-back-global")?.addEventListener("click", () => {
    editMode = "global";
    activeSkill = null;
    activeMonsterRef = null;
    pendingGeminiSuggestion = null;
    if (currentAnim) selectAnimation(currentAnim);
  });

  document.getElementById("vfx-skill-anim-select")?.addEventListener("change", (e) => {
    const chosen = animationsCache.find((a) => a.id === e.target.value);
    if (chosen) {
      currentAnim = chosen;
      loadSimVfxImage(chosen);
      playOnce();
    }
  });

  document.getElementById("vfx-scale-slider")?.addEventListener("input", (e) => {
    const v = parseFloat(e.target.value || "1.0");
    const num = document.getElementById("vfx-scale");
    const lbl = document.getElementById("vfx-scale-label");
    if (num) num.value = v;
    if (lbl) lbl.textContent = `${v.toFixed(2)}x`;
  });
  document.getElementById("vfx-scale")?.addEventListener("input", (e) => {
    const v = Math.max(0.15, Math.min(3.0, parseFloat(e.target.value || "1.0") || 1.0));
    const sl = document.getElementById("vfx-scale-slider");
    const lbl = document.getElementById("vfx-scale-label");
    if (sl) sl.value = v;
    if (lbl) lbl.textContent = `${v.toFixed(2)}x`;
  });

  document.getElementById("vfx-tint-color")?.addEventListener("input", (e) => {
    const lbl = document.getElementById("vfx-tint-hex");
    if (lbl) lbl.textContent = e.target.value;
  });
  document.getElementById("vfx-tint-clear")?.addEventListener("click", () => {
    const col = document.getElementById("vfx-tint-color");
    const lbl = document.getElementById("vfx-tint-hex");
    if (col) col.value = "#ffffff";
    if (lbl) lbl.textContent = "Sem tint (original)";
  });

  document.getElementById("btn-vfx-reset-override")?.addEventListener("click", async () => {
    if (editMode === "skill" && activeSkill) {
      const res = await apiFetch("/api/admin/vfx/save-skill-override", {
        method: "POST",
        headers: getHeaders(true),
        body: JSON.stringify({ skillId: activeSkill.id, vfx_override: null })
      });
      if (res?.ok) {
        showToast("Override individual removido — usando padrão global.", "success");
        await loadAnimations({ preserveSelection: true });
      }
    } else if (currentAnim) {
      selectAnimation(currentAnim);
    }
  });

  document.getElementById("btn-save-vfx")?.addEventListener("click", saveCurrentVfx);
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
  document.getElementById("vfx-sim-hero-select")?.addEventListener("change", (e) => loadSimHeroSprite(e.target.value));
  document.getElementById("vfx-sim-enemy-select")?.addEventListener("change", (e) => loadSimMonsterSprite(e.target.value));

  document.getElementById("btn-pick-vfx-origin")?.addEventListener("click", () => {
    activePick = "origin";
    document.getElementById("btn-pick-vfx-origin")?.classList.add("active");
    document.getElementById("btn-pick-vfx-target")?.classList.remove("active");
  });
  document.getElementById("btn-pick-vfx-target")?.addEventListener("click", () => {
    activePick = "target";
    document.getElementById("btn-pick-vfx-target")?.classList.add("active");
    document.getElementById("btn-pick-vfx-origin")?.classList.remove("active");
  });

  const simCanvas = document.getElementById("anim-test-canvas");
  if (simCanvas) {
    const getCanvasCoords = (ev) => {
      const r = simCanvas.getBoundingClientRect();
      return {
        x: Math.max(24, Math.min(simCanvas.width - 24, ((ev.clientX - r.left) / r.width) * simCanvas.width)),
        y: Math.max(40, Math.min(simCanvas.height - 16, ((ev.clientY - r.top) / r.height) * simCanvas.height))
      };
    };
    simCanvas.addEventListener("mousedown", (ev) => {
      const pt = getCanvasCoords(ev);
      if (Math.hypot(pt.x - vfxOrigin.x, pt.y - (vfxOrigin.y - 24)) < 28) draggingActor = "origin";
      else if (Math.hypot(pt.x - vfxTarget.x, pt.y - (vfxTarget.y - 24)) < 32) draggingActor = "target";
      else {
        if (activePick === "origin") vfxOrigin = pt;
        else vfxTarget = pt;
      }
    });
    simCanvas.addEventListener("mousemove", (ev) => {
      if (!draggingActor) return;
      const pt = getCanvasCoords(ev);
      if (draggingActor === "origin") vfxOrigin = pt;
      else vfxTarget = pt;
    });
    window.addEventListener("mouseup", () => { draggingActor = null; });
  }

  // Gemini: Sugerir Ajuste Individual
  document.getElementById("btn-vfx-gemini-suggest")?.addEventListener("click", async () => {
    if (!activeSkill) return;
    const btn = document.getElementById("btn-vfx-gemini-suggest");
    if (btn) { btn.disabled = true; btn.textContent = "⏳ Consultando Gemini..."; }
    try {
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
          current_animation_id: activeSkill.animation_id
        })
      });
      if (!res?.ok) throw new Error(res?.error || "Falha no Gemini.");
      const sug = res.suggestion;
      pendingGeminiSuggestion = sug;
      const animObj = animationsCache.find((a) => a.id === sug.animation_id);
      if (animObj) {
        currentAnim = animObj;
        loadSimVfxImage(animObj);
        const sel = document.getElementById("vfx-skill-anim-select");
        if (sel) sel.value = animObj.id;
      }
      applyFormValues({
        id: `${activeSkill.id} (${activeSkill.heroName} [${activeSkill.slot}])`,
        name: activeSkill.name,
        scale: sug.scale ?? 1.0,
        fps: sug.fps ?? animObj?.fps ?? 24,
        tint: sug.tint || "",
        originMode: sug.originMode || "auto",
        range: activeSkill.range,
        offsetX: sug.offsetX ?? 0,
        offsetY: sug.offsetY ?? 0,
        rotation: 0,
        flipX: false,
        blendMode: "NORMAL",
        followTarget: true
      });
      syncModeUI();
      playOnce();
    } catch (err) {
      await customAlert("Gemini VFX", err.message || String(err));
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = "✨ Sugerir Ajuste com Gemini"; }
    }
  });

  document.getElementById("btn-vfx-gemini-apply")?.addEventListener("click", saveCurrentVfx);
  document.getElementById("btn-vfx-gemini-discard")?.addEventListener("click", () => {
    pendingGeminiSuggestion = null;
    if (activeSkill) enterSkillEditMode(activeSkill);
  });

  // Gemini: Ajustar Todas as 8 Skills do Herói
  document.getElementById("btn-vfx-gemini-hero")?.addEventListener("click", async () => {
    const heroId = activeSkill?.hero_id || document.getElementById("vfx-sim-hero-select")?.value || "geralt";
    const btn = document.getElementById("btn-vfx-gemini-hero");
    if (btn) { btn.disabled = true; btn.textContent = "⏳ Otimizando 8 Skills..."; }
    try {
      const res = await apiFetch("/api/admin/vfx/gemini-optimize-hero", {
        method: "POST",
        headers: getHeaders(true),
        body: JSON.stringify({ heroId })
      });
      if (!res?.ok) throw new Error(res?.error || "Falha ao otimizar herói.");
      pendingHeroProposals = res.proposals || [];
      const modal = document.getElementById("modal-vfx-hero-optimize");
      const title = document.getElementById("vfx-hero-opt-title");
      const body = document.getElementById("vfx-hero-opt-body");
      if (title) title.textContent = `🪄 Proposta Gemini para ${heroId.toUpperCase()} (${res.model})`;
      if (body) {
        body.innerHTML = `
          <table style="width:100%; border-collapse:collapse;">
            <thead>
              <tr style="border-bottom:1px solid #5a452e; text-align:left; color:#ecc94b;">
                <th style="padding:6px;">Aplicar</th>
                <th style="padding:6px;">Slot / Skill</th>
                <th style="padding:6px;">Atual</th>
                <th style="padding:6px;">Proposta</th>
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
      if (btn) { btn.disabled = false; btn.textContent = "🪄 Ajustar Todas as 8 Skills do Herói"; }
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
    showToast(`${savedCount} skills otimizadas, salvas e sincronizadas em tempo real!`, "success");
    await loadAnimations({ preserveSelection: true });
  });

  loadSimMap("pomarbranco");
  if (!rafId) rafId = requestAnimationFrame(drawSimulatorFrame);

  return {
    loadAnimations,
    selectAnimation
  };
}
