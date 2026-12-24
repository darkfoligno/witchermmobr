import { apiFetch } from "./ui.js?v=20261224_vfxShowcaseV2";

const PAGE_SIZE = 24;
const FAV_STORAGE_KEY = "witchermmo_vfx_favorites_v1";

const NOISE_RE = /^(anim_aw_ui_|anim_aw_pickups_|anim_aw_smoke_dust_)|^pvfx:(ui|emotes|crafting|ambient)\//i;

const CATEGORY_DEFS = [
  { key: "all", label: "Todas" },
  { key: "fire", label: "Fogo" },
  { key: "ice", label: "Gelo / Água" },
  { key: "lightning", label: "Raio" },
  { key: "poison", label: "Veneno" },
  { key: "blood", label: "Sangue" },
  { key: "arcane_shadow", label: "Arcano / Sombra" },
  { key: "slash_physical", label: "Corte / Físico" },
  { key: "heal_light", label: "Cura / Luz" },
  { key: "shield_buff", label: "Escudo / Buff" },
  { key: "wind_earth", label: "Vento / Terra" },
  { key: "projectile", label: "Projéteis" },
  { key: "favorites", label: "Favoritas" }
];

const FAVORITE_TAG_DEFAULT_BY_CAT = {
  fire: "Fogo",
  ice: "Gelo",
  lightning: "Raio",
  poison: "Veneno",
  blood: "Sangue",
  arcane_shadow: "Arcano",
  slash_physical: "Corte",
  heal_light: "Cura",
  shield_buff: "Escudo",
  wind_earth: "Vento/Terra",
  projectile: "Projétil"
};

/**
 * Classifica com prioridade de sufixo/elemento real para evitar falsos positivos
 * (ex.: fire_impact_frost -> Gelo / Água, nunca Fogo).
 */
function classifyVfx(id, name, category, rawTags = []) {
  const hay = `${id} ${name} ${category}`.toLowerCase();
  const isProjectile = /(flight|arrow|projectile|orb|fireball|dart|throw|missile|bolt|lance|shuriken|thorn-shot)/i.test(hay)
    || rawTags.includes("projectile");

  let primary = "slash_physical";
  if (/(_frost|_ice|_water|frost|ice|snow|blizzard|glacial|cold|water|aqua|tidal|bubble)/i.test(hay)) {
    primary = "ice";
  } else if (/(_blood|blood|bleed|crimson|gore|vampir|bat-swarm)/i.test(hay)) {
    primary = "blood";
  } else if (/(_toxic|_poison|poison|venom|toxic|acid|plague|spore|slime)/i.test(hay)) {
    primary = "poison";
  } else if (/(_lightning|_thunder|_electric|lightning|thunder|spark|shock|volt|storm)/i.test(hay)) {
    primary = "lightning";
  } else if (/(_arcane|_shadow|_dark|_void|arcane|magic|rune|mana|mystic|yrden|axii|teleport|shadow|dark|void|curse|doom|necrom|obsidian|raven|skull|mirror)/i.test(hay)) {
    primary = "arcane_shadow";
  } else if (/(_fire|fire|flame|burn|ember|lava|igni|inferno|pyro|meteor|phoenix|campfire)/i.test(hay)) {
    primary = "fire";
  } else if (/(heal|cure|recover|regen|meditat|holy|light|divine|sacred|blessing|revival|angel|purify|sanctuary)/i.test(hay)) {
    primary = "heal_light";
  } else if (/(shield|barrier|guard|quen|aegis|buff|debuff|aura|parry|block|haste|berserk)/i.test(hay)) {
    primary = "shield_buff";
  } else if (/(wind|gale|tornado|whirl|aard|gust|air|earth|rock|stone|boulder|fissure|thorn|vine|leaf|mud|sand|dust|sonic|howl)/i.test(hay)) {
    primary = "wind_earth";
  } else if (/(slash|cut|cleave|claw|swipe|slice|sword|axe|dagger|melee|thrust|punch|impact|hit|strike|smash|crush|slam|spear|rapier|whip)/i.test(hay)) {
    primary = "slash_physical";
  }

  return { primary, isProjectile, isNoise: NOISE_RE.test(id) };
}

function buildUnifiedAnimations(manifestData, pvfxCatalog) {
  const items = [];
  const seen = new Set();

  for (const [cleanKey, meta] of Object.entries(manifestData || {})) {
    const id = cleanKey.startsWith("anim_") ? cleanKey : `anim_${cleanKey}`;
    if (seen.has(id)) continue;
    seen.add(id);
    const cols = Math.max(1, Number(meta.cols || meta.columns || 5));
    const rows = Math.max(1, Number(meta.rows || 3));
    const frames = Math.max(1, Number(meta.frames || meta.frame_count || cols * rows));
    const startFrame = Math.max(0, Number(meta.startFrame ?? 0));
    const endFrame = Math.max(startFrame, Number(meta.endFrame ?? (frames - 1)));
    const cls = classifyVfx(id, cleanKey, meta.category || "RPG Maker", meta.tags || []);
    items.push({
      id,
      name: cleanKey,
      url: meta.url || meta.file || `/assets/animations/${cleanKey}.webp`,
      frameWidth: Math.max(1, Number(meta.frameWidth || meta.cell_w || 192)),
      frameHeight: Math.max(1, Number(meta.frameHeight || meta.cell_h || 192)),
      cols,
      rows,
      frames,
      startFrame,
      endFrame,
      fps: Math.max(4, Number(meta.fps || 20)),
      primary: cls.primary,
      isProjectile: cls.isProjectile,
      isNoise: cls.isNoise
    });
  }

  for (const e of pvfxCatalog?.effects || []) {
    if (!e?.id || seen.has(e.id)) continue;
    seen.add(e.id);
    const frames = Math.max(1, Number(e.frameCount || 1));
    const cls = classifyVfx(e.id, e.name || e.id, e.category || "pvfx", e.tags || []);
    items.push({
      id: e.id,
      name: e.name || e.id,
      url: e.url,
      frameWidth: Math.max(1, Number(e.frameWidth || 128)),
      frameHeight: Math.max(1, Number(e.frameHeight || 128)),
      cols: Number(e.cols || 0),
      rows: Number(e.rows || 0),
      frames,
      startFrame: 0,
      endFrame: Math.max(0, frames - 1),
      fps: Math.max(4, Number(e.fps || 16)),
      primary: cls.primary,
      isProjectile: cls.isProjectile,
      isNoise: cls.isNoise
    });
  }

  items.sort((a, b) => a.id.localeCompare(b.id));
  return items;
}

export function createVfxShowcaseModule() {
  let loaded = false;
  let eventsBound = false;
  let allAnims = [];
  let validHeroes = [];
  let activeCategory = "all";
  let searchQuery = "";
  let showNoise = false;
  let currentPage = 1;
  let renderGen = 0;

  let selectedAnim = null;
  let selectedHero = null;
  let playMode = "target"; // "target" | "projectile" | "self"
  let speedMult = 1;
  let isLooping = true;
  let isPlaying = false;
  let curFrame = 0;
  let lastFrameTs = 0;
  let castStartedAt = 0;
  let rafId = null;

  // Caches em memória
  const imageCache = new Map();
  const thumbCache = new Map();
  const scratchCanvas = document.createElement("canvas");
  scratchCanvas.width = 48;
  scratchCanvas.height = 48;
  const scratchCtx = scratchCanvas.getContext("2d", { willReadFrequently: true });

  // Sprites de cena
  let mapImg = null;
  let targetImg = null;
  let heroImg = null;
  let vfxImg = null;
  let toastTimer = null;
  let searchDebounce = null;

  // Favoritos persistidos
  let favorites = new Map(); // id -> tag
  function loadFavorites() {
    favorites.clear();
    try {
      const raw = JSON.parse(localStorage.getItem(FAV_STORAGE_KEY) || "{}");
      if (raw && typeof raw === "object") {
        for (const [k, v] of Object.entries(raw)) {
          if (k) favorites.set(k, String(v || "Geral"));
        }
      }
    } catch {}
  }
  function saveFavorites() {
    try {
      const obj = {};
      for (const [k, v] of favorites.entries()) obj[k] = v;
      localStorage.setItem(FAV_STORAGE_KEY, JSON.stringify(obj));
    } catch {}
    updateFavoritesFooter();
  }

  function isTabVisible() {
    const sec = document.getElementById("tab-vfx-showcase");
    return Boolean(sec && sec.classList.contains("active"));
  }

  function showToast(msg) {
    const el = document.getElementById("vfx-sc-toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.remove("hidden");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add("hidden"), 1800);
  }

  function loadImageCached(url) {
    if (!url) return Promise.reject(new Error("Empty URL"));
    if (imageCache.has(url)) {
      const cached = imageCache.get(url);
      if (cached instanceof HTMLImageElement && cached.complete && cached.naturalWidth > 0) {
        return Promise.resolve(cached);
      }
      if (cached instanceof Promise) return cached;
    }
    const prom = new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        imageCache.set(url, img);
        resolve(img);
      };
      img.onerror = () => {
        if (img.src.endsWith(".png")) {
          const webpUrl = img.src.replace(/\.png$/, ".webp");
          img.onerror = () => {
            imageCache.delete(url);
            reject(new Error("Failed " + url));
          };
          img.src = webpUrl;
          return;
        }
        imageCache.delete(url);
        reject(new Error("Failed " + url));
      };
      img.src = url;
    });
    imageCache.set(url, prom);
    return prom;
  }

  function getPeakThumbnailDataUrl(anim, img) {
    if (thumbCache.has(anim.id)) return thumbCache.get(anim.id);
    const fw = Math.max(1, anim.frameWidth || 128);
    const fh = Math.max(1, anim.frameHeight || 128);
    const cols = Math.max(1, anim.cols || Math.floor(img.naturalWidth / fw));
    const sf = Math.max(0, anim.startFrame || 0);
    const ef = Math.max(sf, Math.min((anim.frames || 1) - 1, anim.endFrame ?? (anim.frames - 1)));
    const span = Math.max(1, ef - sf + 1);

    const candidates = [0.35, 0.50, 0.65, 0.20, 0.80, 0.10, 0.90].map((r) =>
      Math.max(sf, Math.min(ef, sf + Math.floor((span - 1) * r)))
    );
    const uniq = [...new Set(candidates)];

    let bestFrame = sf;
    let bestCount = -1;
    for (const fi of uniq) {
      const col = fi % cols;
      const row = Math.floor(fi / cols);
      const sx = col * fw;
      const sy = row * fh;
      if (sx + fw > img.naturalWidth || sy + fh > img.naturalHeight) continue;
      scratchCtx.clearRect(0, 0, 48, 48);
      scratchCtx.drawImage(img, sx, sy, fw, fh, 0, 0, 48, 48);
      const data = scratchCtx.getImageData(0, 0, 48, 48).data;
      let vis = 0;
      for (let i = 3; i < data.length; i += 4) {
        if (data[i] > 20) vis++;
      }
      if (vis > bestCount) {
        bestCount = vis;
        bestFrame = fi;
      }
    }

    // Fallback: scan every frame if candidates were all empty
    if (bestCount <= 0) {
      for (let fi = sf; fi <= ef; fi++) {
        const col = fi % cols;
        const row = Math.floor(fi / cols);
        const sx = col * fw;
        const sy = row * fh;
        if (sx + fw > img.naturalWidth || sy + fh > img.naturalHeight) continue;
        scratchCtx.clearRect(0, 0, 48, 48);
        scratchCtx.drawImage(img, sx, sy, fw, fh, 0, 0, 48, 48);
        const data = scratchCtx.getImageData(0, 0, 48, 48).data;
        let vis = 0;
        for (let i = 3; i < data.length; i += 4) {
          if (data[i] > 20) vis++;
        }
        if (vis > bestCount) {
          bestCount = vis;
          bestFrame = fi;
        }
      }
    }

    const outCvs = document.createElement("canvas");
    outCvs.width = 72;
    outCvs.height = 72;
    const oc = outCvs.getContext("2d");
    const col = bestFrame % cols;
    const row = Math.floor(bestFrame / cols);
    oc.drawImage(img, col * fw, row * fh, fw, fh, 2, 2, 68, 68);
    const dataUrl = outCvs.toDataURL("image/png");
    thumbCache.set(anim.id, dataUrl);
    return dataUrl;
  }

  function getFilteredList() {
    const q = searchQuery.trim().toLowerCase();
    return allAnims.filter((a) => {
      if (!showNoise && a.isNoise && activeCategory !== "favorites") return false;
      if (activeCategory === "favorites") {
        if (!favorites.has(a.id)) return false;
      } else if (activeCategory === "projectile") {
        if (!a.isProjectile) return false;
      } else if (activeCategory !== "all") {
        if (a.primary !== activeCategory) return false;
      }
      if (q) {
        return a.id.toLowerCase().includes(q) || a.name.toLowerCase().includes(q);
      }
      return true;
    });
  }

  function renderCategories() {
    const bar = document.getElementById("vfx-sc-categories");
    if (!bar) return;
    bar.innerHTML = "";
    const pool = showNoise ? allAnims : allAnims.filter((a) => !a.isNoise);

    CATEGORY_DEFS.forEach((cat) => {
      let cnt = 0;
      if (cat.key === "all") cnt = pool.length;
      else if (cat.key === "favorites") cnt = favorites.size;
      else if (cat.key === "projectile") cnt = pool.filter((a) => a.isProjectile).length;
      else cnt = pool.filter((a) => a.primary === cat.key).length;

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `vfx-sc-cat-btn${activeCategory === cat.key ? " active" : ""}`;
      btn.textContent = `${cat.label} (${cnt})`;
      btn.addEventListener("click", () => {
        activeCategory = cat.key;
        currentPage = 1;
        renderCategories();
        renderGrid();
      });
      bar.appendChild(btn);
    });
  }

  function renderGrid() {
    const grid = document.getElementById("vfx-sc-grid");
    if (!grid) return;
    const gen = ++renderGen;
    const list = getFilteredList();
    const totalPages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
    if (currentPage > totalPages) currentPage = totalPages;
    if (currentPage < 1) currentPage = 1;

    const countEl = document.getElementById("vfx-sc-count");
    if (countEl) countEl.textContent = `${list.length} animações`;
    const pageInfo = document.getElementById("vfx-sc-page-info");
    if (pageInfo) pageInfo.textContent = `Página ${currentPage} de ${totalPages}`;
    const prevBtn = document.getElementById("btn-vfx-sc-prev");
    const nextBtn = document.getElementById("btn-vfx-sc-next");
    if (prevBtn) prevBtn.disabled = currentPage <= 1;
    if (nextBtn) nextBtn.disabled = currentPage >= totalPages;

    grid.innerHTML = "";
    if (!list.length) {
      grid.innerHTML = `<div style="grid-column:1/-1;padding:24px;text-align:center;color:#9e9482;">Nenhuma animação encontrada.</div>`;
      return;
    }

    const startIdx = (currentPage - 1) * PAGE_SIZE;
    const pageItems = list.slice(startIdx, startIdx + PAGE_SIZE);

    for (const a of pageItems) {
      const card = document.createElement("div");
      card.className = `vfx-sc-card${selectedAnim?.id === a.id ? " selected" : ""}`;
      card.dataset.animId = a.id;

      const starBtn = document.createElement("button");
      starBtn.type = "button";
      const isFav = favorites.has(a.id);
      starBtn.className = `vfx-sc-card-star${isFav ? " fav" : ""}`;
      starBtn.textContent = isFav ? "★" : "☆";
      starBtn.title = isFav ? "Remover dos Favoritos" : "Adicionar aos Favoritos";
      starBtn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        toggleFavorite(a);
      });

      const thumbImg = document.createElement("img");
      thumbImg.className = "vfx-sc-card-thumb";
      thumbImg.alt = a.id;
      if (thumbCache.has(a.id)) {
        thumbImg.src = thumbCache.get(a.id);
      } else {
        loadImageCached(a.url)
          .then((loadedImg) => {
            if (gen !== renderGen) return;
            thumbImg.src = getPeakThumbnailDataUrl(a, loadedImg);
          })
          .catch(() => {});
      }

      const idEl = document.createElement("div");
      idEl.className = "vfx-sc-card-id";
      idEl.textContent = a.id;
      idEl.title = a.id;

      const metaEl = document.createElement("div");
      metaEl.className = "vfx-sc-card-meta";
      metaEl.textContent = `${a.frames}f • ${a.frameWidth}×${a.frameHeight}`;

      card.appendChild(starBtn);
      card.appendChild(thumbImg);
      card.appendChild(idEl);
      card.appendChild(metaEl);
      card.addEventListener("click", () => selectAndPlay(a));
      grid.appendChild(card);
    }
  }

  function updateStageHeader() {
    const titleEl = document.getElementById("vfx-sc-stage-title");
    const metaEl = document.getElementById("vfx-sc-stage-meta");
    const favBtn = document.getElementById("btn-vfx-sc-favorite");
    const tagSel = document.getElementById("vfx-sc-fav-tag");

    if (titleEl) {
      const heroName = selectedHero ? (selectedHero.name || selectedHero.id) : "Geralt";
      titleEl.textContent = selectedAnim ? `${heroName} -> ${selectedAnim.id}` : "Selecione uma animação";
    }
    if (metaEl) {
      metaEl.textContent = selectedAnim
        ? `${selectedAnim.frames} quadros (${selectedAnim.frameWidth}×${selectedAnim.frameHeight}) • ${selectedAnim.fps} FPS • Modo: ${playMode}`
        : "Clique em qualquer animação à esquerda para visualizar na Arena.";
    }
    if (favBtn && selectedAnim) {
      const isFav = favorites.has(selectedAnim.id);
      favBtn.classList.toggle("fav", isFav);
      favBtn.textContent = isFav ? "Favoritada" : "Favoritar";
      if (isFav && tagSel) {
        const tag = favorites.get(selectedAnim.id);
        if (tag && [...tagSel.options].some((o) => o.value === tag)) tagSel.value = tag;
      } else if (tagSel && FAVORITE_TAG_DEFAULT_BY_CAT[selectedAnim.primary]) {
        tagSel.value = FAVORITE_TAG_DEFAULT_BY_CAT[selectedAnim.primary];
      }
    }
  }

  function updateFavoritesFooter() {
    const el = document.getElementById("vfx-sc-fav-count");
    if (el) el.textContent = `Minhas Escolhidas (${favorites.size})`;
  }

  function toggleFavorite(anim) {
    if (!anim) return;
    if (favorites.has(anim.id)) {
      favorites.delete(anim.id);
      showToast(`Removido: ${anim.id}`);
    } else {
      const tagSel = document.getElementById("vfx-sc-fav-tag");
      const tag = tagSel?.value || FAVORITE_TAG_DEFAULT_BY_CAT[anim.primary] || "Geral";
      favorites.set(anim.id, tag);
      showToast(`Favoritado (${tag}): ${anim.id}`);
    }
    saveFavorites();
    renderCategories();
    renderGrid();
    updateStageHeader();
  }

  function pickRandomHero(avoidCurrent = true) {
    if (!validHeroes.length) return;
    const pool = avoidCurrent && validHeroes.length > 1 && selectedHero
      ? validHeroes.filter((h) => h.id !== selectedHero.id)
      : validHeroes;
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    selectedHero = chosen;
    heroImg = chosen._img;
    updateStageHeader();
    drawStage(performance.now());
  }

  function selectAndPlay(anim) {
    if (!anim) return;
    selectedAnim = anim;
    playMode = anim.isProjectile ? "projectile" : (anim.primary === "heal_light" || anim.primary === "shield_buff" ? "self" : "target");
    syncSegmentedButtons();
    loadImageCached(anim.url)
      .then((img) => {
        if (selectedAnim?.id !== anim.id) return;
        vfxImg = img;
        curFrame = anim.startFrame || 0;
        lastFrameTs = performance.now();
        castStartedAt = lastFrameTs;
        isPlaying = true;
        ensureRafRunning();
      })
      .catch(() => {
        vfxImg = null;
        isPlaying = false;
        drawStage(performance.now());
      });
    updateStageHeader();
    renderGrid();
  }

  function syncSegmentedButtons() {
    document.querySelectorAll("#vfx-sc-mode-group .vfx-sc-seg-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.mode === playMode);
    });
    document.querySelectorAll("#vfx-sc-speed-group .vfx-sc-seg-btn").forEach((b) => {
      b.classList.toggle("active", Number(b.dataset.speed) === speedMult);
    });
    document.getElementById("btn-vfx-sc-loop")?.classList.toggle("active", isLooping);
  }

  function stopRaf() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function ensureRafRunning() {
    if (!isTabVisible()) {
      stopRaf();
      return;
    }
    if (rafId !== null) return;
    const tick = (now) => {
      if (!isTabVisible()) {
        rafId = null;
        return;
      }
      if (isPlaying && selectedAnim) {
        const fps = Math.max(4, Number(selectedAnim.fps || 18) * speedMult);
        const interval = 1000 / fps;
        if (now - lastFrameTs >= interval) {
          lastFrameTs = now;
          curFrame += 1;
          if (curFrame > selectedAnim.endFrame) {
            if (isLooping) {
              curFrame = selectedAnim.startFrame;
              castStartedAt = now;
            } else {
              curFrame = selectedAnim.startFrame;
              isPlaying = false;
            }
          }
        }
      }
      drawStage(now);
      if (isPlaying && isTabVisible()) {
        rafId = requestAnimationFrame(tick);
      } else {
        rafId = null;
      }
    };
    rafId = requestAnimationFrame(tick);
  }

  function drawStage(now) {
    const cvs = document.getElementById("vfx-showcase-canvas");
    if (!cvs) return;
    const c = cvs.getContext("2d");
    const W = cvs.width;
    const H = cvs.height;
    c.clearRect(0, 0, W, H);

    // Fundo da Arena
    if (mapImg && mapImg.complete && mapImg.naturalWidth > 0) {
      c.save();
      c.globalAlpha = 0.42;
      c.drawImage(mapImg, 0, 0, W, H);
      c.restore();
    } else {
      c.fillStyle = "#120f0c";
      c.fillRect(0, 0, W, H);
    }

    const heroX = Math.round(W * 0.28);
    const heroY = Math.round(H * 0.65);
    const targetX = Math.round(W * 0.72);
    const targetY = Math.round(H * 0.65);

    // Alvo (Lobo ou Boneco)
    c.save();
    c.fillStyle = "rgba(0,0,0,0.48)";
    c.beginPath();
    c.ellipse(targetX, targetY + 4, 24, 9, 0, 0, Math.PI * 2);
    c.fill();
    if (targetImg && targetImg.complete && targetImg.naturalWidth > 0) {
      const tfw = Math.floor(targetImg.naturalWidth / 4);
      const tfh = Math.floor(targetImg.naturalHeight / 4);
      const tDrawH = 74;
      const tDrawW = Math.round((tfw / Math.max(1, tfh)) * tDrawH);
      c.drawImage(targetImg, 0, 1 * tfh, tfw, tfh, Math.round(targetX - tDrawW / 2), Math.round(targetY - tDrawH), tDrawW, tDrawH);
    } else {
      c.strokeStyle = "rgba(252,129,129,0.75)";
      c.lineWidth = 2;
      c.beginPath();
      c.arc(targetX, targetY - 26, 20, 0, Math.PI * 2);
      c.stroke();
    }
    c.fillStyle = "#feb2b2";
    c.font = "bold 11px sans-serif";
    c.textAlign = "center";
    c.fillText("ALVO (LOBO)", targetX, targetY + 22);
    c.restore();

    // Herói (sempre visível)
    c.save();
    c.fillStyle = "rgba(0,0,0,0.52)";
    c.beginPath();
    c.ellipse(heroX, heroY + 4, 22, 9, 0, 0, Math.PI * 2);
    c.fill();
    if (heroImg && heroImg.complete && heroImg.naturalWidth > 0) {
      const hfw = Math.floor(heroImg.naturalWidth / 4);
      const hfh = Math.floor(heroImg.naturalHeight / 4);
      const drawH = 88;
      const drawW = Math.round((hfw / Math.max(1, hfh)) * drawH);
      const walkCol = isPlaying ? (Math.floor((now - castStartedAt) / 150) % 4) : 0;
      c.drawImage(heroImg, walkCol * hfw, 2 * hfh, hfw, hfh, Math.round(heroX - drawW / 2), Math.round(heroY - drawH), drawW, drawH);
    }
    c.fillStyle = "#f6e05e";
    c.font = "bold 12px sans-serif";
    c.textAlign = "center";
    c.fillText(selectedHero ? (selectedHero.name || selectedHero.id) : "Geralt", heroX, heroY + 22);
    c.restore();

    // Animação VFX
    if (selectedAnim && vfxImg && vfxImg.complete && vfxImg.naturalWidth > 0) {
      const fw = Math.max(1, selectedAnim.frameWidth || 128);
      const fh = Math.max(1, selectedAnim.frameHeight || 128);
      const cols = Math.max(1, selectedAnim.cols || Math.floor(vfxImg.naturalWidth / fw));
      const fIdx = Math.max(selectedAnim.startFrame, Math.min(selectedAnim.endFrame, curFrame));
      const col = fIdx % cols;
      const row = Math.floor(fIdx / cols);

      const scaleTarget = 165;
      const aspect = fw / Math.max(1, fh);
      const vW = aspect >= 1 ? scaleTarget : Math.round(scaleTarget * aspect);
      const vH = aspect >= 1 ? Math.round(scaleTarget / aspect) : scaleTarget;

      let drawX = targetX;
      let drawY = targetY - 30;
      let rot = 0;

      if (playMode === "self") {
        drawX = heroX;
        drawY = heroY - 36;
      } else if (playMode === "projectile") {
        const span = Math.max(1, selectedAnim.endFrame - selectedAnim.startFrame + 1);
        const progress = isPlaying ? Math.min(1, (fIdx - selectedAnim.startFrame) / span) : 0.5;
        const sx = heroX + 26;
        const sy = heroY - 36;
        const ex = targetX;
        const ey = targetY - 30;
        drawX = sx + (ex - sx) * progress;
        drawY = sy + (ey - sy) * progress;
        rot = Math.atan2(ey - sy, ex - sx);
      }

      c.save();
      c.translate(drawX, drawY);
      if (rot) c.rotate(rot);
      c.drawImage(vfxImg, col * fw, row * fh, fw, fh, Math.round(-vW / 2), Math.round(-vH / 2), vW, vH);
      c.restore();
    }
  }

  function stepSelection(delta) {
    const list = getFilteredList();
    if (!list.length) return;
    const curIdx = selectedAnim ? list.findIndex((a) => a.id === selectedAnim.id) : -1;
    const nextIdx = curIdx < 0 ? 0 : (curIdx + delta + list.length) % list.length;
    currentPage = Math.floor(nextIdx / PAGE_SIZE) + 1;
    selectAndPlay(list[nextIdx]);
  }

  function bindEvents() {
    document.getElementById("vfx-sc-search")?.addEventListener("input", (e) => {
      const val = e.target.value || "";
      if (searchDebounce) clearTimeout(searchDebounce);
      searchDebounce = setTimeout(() => {
        searchQuery = val;
        currentPage = 1;
        renderGrid();
      }, 150);
    });

    document.getElementById("vfx-sc-show-noise")?.addEventListener("change", (e) => {
      showNoise = Boolean(e.target.checked);
      currentPage = 1;
      renderCategories();
      renderGrid();
    });

    document.getElementById("btn-vfx-sc-prev")?.addEventListener("click", () => {
      if (currentPage > 1) {
        currentPage -= 1;
        renderGrid();
      }
    });
    document.getElementById("btn-vfx-sc-next")?.addEventListener("click", () => {
      currentPage += 1;
      renderGrid();
    });

    document.getElementById("btn-vfx-sc-replay")?.addEventListener("click", () => {
      if (!selectedAnim) return;
      curFrame = selectedAnim.startFrame || 0;
      lastFrameTs = performance.now();
      castStartedAt = lastFrameTs;
      isPlaying = true;
      ensureRafRunning();
    });

    document.getElementById("btn-vfx-sc-loop")?.addEventListener("click", () => {
      isLooping = !isLooping;
      syncSegmentedButtons();
      if (isLooping && selectedAnim && !isPlaying) {
        curFrame = selectedAnim.startFrame || 0;
        isPlaying = true;
        ensureRafRunning();
      }
    });

    document.querySelectorAll("#vfx-sc-mode-group .vfx-sc-seg-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        playMode = btn.dataset.mode || "target";
        syncSegmentedButtons();
        updateStageHeader();
        drawStage(performance.now());
      });
    });

    document.querySelectorAll("#vfx-sc-speed-group .vfx-sc-seg-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        speedMult = Number(btn.dataset.speed) || 1;
        syncSegmentedButtons();
      });
    });

    document.getElementById("btn-vfx-sc-random-hero")?.addEventListener("click", () => {
      pickRandomHero(true);
    });

    document.getElementById("btn-vfx-sc-favorite")?.addEventListener("click", () => {
      if (selectedAnim) toggleFavorite(selectedAnim);
    });

    document.getElementById("btn-vfx-sc-copy-id")?.addEventListener("click", async () => {
      if (!selectedAnim) return;
      try {
        await navigator.clipboard.writeText(selectedAnim.id);
      } catch {}
      showToast(`Copiado: ${selectedAnim.id}`);
    });

    document.getElementById("btn-vfx-sc-copy-favs")?.addEventListener("click", async () => {
      if (!favorites.size) {
        showToast("Nenhuma animação favoritada.");
        return;
      }
      const grouped = new Map();
      for (const [id, tag] of favorites.entries()) {
        if (!grouped.has(tag)) grouped.set(tag, []);
        grouped.get(tag).push(id);
      }
      const lines = [];
      for (const [tag, ids] of grouped.entries()) {
        lines.push(`- **${tag}:** ${ids.join(", ")}`);
      }
      const md = lines.join("\n");
      try {
        await navigator.clipboard.writeText(md);
      } catch {}
      showToast(`Lista Markdown copiada (${favorites.size} itens)!`);
    });

    document.getElementById("btn-vfx-sc-clear-favs")?.addEventListener("click", () => {
      if (!favorites.size) return;
      favorites.clear();
      saveFavorites();
      renderCategories();
      renderGrid();
      updateStageHeader();
      showToast("Lista de favoritos limpa.");
    });

    window.addEventListener("keydown", (e) => {
      if (!isTabVisible()) return;
      if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) return;
      if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
        e.preventDefault();
        stepSelection(1);
      } else if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
        e.preventDefault();
        stepSelection(-1);
      } else if (e.key === " ") {
        e.preventDefault();
        document.getElementById("btn-vfx-sc-replay")?.click();
      } else if (e.key === "f" || e.key === "F") {
        e.preventDefault();
        if (selectedAnim) toggleFavorite(selectedAnim);
      }
    });

    // Para o loop RAF imediatamente quando sair da aba
    const tabEl = document.getElementById("tab-vfx-showcase");
    if (tabEl) {
      const obs = new MutationObserver(() => {
        if (!tabEl.classList.contains("active")) {
          stopRaf();
        } else if (isPlaying) {
          ensureRafRunning();
        }
      });
      obs.observe(tabEl, { attributes: true, attributeFilter: ["class"] });
    }
  }

  async function preloadValidHeroes(rawHeroes) {
    const candidates = (rawHeroes || []).map((h) => ({
      ...h,
      resolvedUrl: h.spriteUrl || h.sprite_url || `/sprites_padronizados/${h.sprite_key || h.id}.webp`
    }));
    const settled = await Promise.all(
      candidates.map(async (h) => {
        try {
          const img = await loadImageCached(h.resolvedUrl);
          if (img && img.naturalWidth > 0) return { ...h, _img: img };
        } catch {}
        return null;
      })
    );
    validHeroes = settled.filter(Boolean);
    if (!validHeroes.length) {
      try {
        const gImg = await loadImageCached("/sprites_padronizados/geralt.webp");
        validHeroes = [{ id: "geralt", name: "Geralt de Rívia", _img: gImg }];
      } catch {}
    }
  }

  async function load() {
    if (!eventsBound) {
      eventsBound = true;
      loadFavorites();
      bindEvents();
      loadImageCached("/assets/maps/arena_do_torneio_de_beauclair.webp").then((img) => {
        mapImg = img;
        drawStage(performance.now());
      }).catch(() => {});
      loadImageCached("/sprites_padronizados/lobo.webp").then((img) => {
        targetImg = img;
        drawStage(performance.now());
      }).catch(() => {});
    }
    if (loaded) {
      drawStage(performance.now());
      if (isPlaying) ensureRafRunning();
      return;
    }

    try {
      const snap = await apiFetch("/api/admin/vfx/usage");
      allAnims = buildUnifiedAnimations(snap.manifest || {}, snap.pvfx || { effects: [] });
      await preloadValidHeroes(snap.heroes || []);
      loaded = true;
      if (!selectedHero && validHeroes.length) pickRandomHero(false);
      updateFavoritesFooter();
      renderCategories();
      renderGrid();
      syncSegmentedButtons();
      updateStageHeader();
      drawStage(performance.now());
      if (isPlaying) ensureRafRunning();
    } catch (e) {
      console.error("[VFX Showcase V2] Erro ao carregar:", e);
    }
  }

  return { load };
}
