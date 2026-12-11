import { escapeHtml, showToast, customAlert, customConfirm, customPrompt, getHeaders, apiFetch, asArray } from "./ui.js";

export function createAnimationsModule(ctx) {
  // =========================================================================
  // 13. GERENCIADOR DE ANIMAÇÕES RPG MAKER (VFX) & COMPOSER
  // =========================================================================
  let animationsCache = [];
  let currentAnim = null;
  let animTimer = null;

  async function loadAnimations() {
    try {
      const baseAnims = asArray(await apiFetch("/api/admin/animations"));
      let pvfxList = [];
      try {
        const pvRes = await fetch("/assets/vfx/pvfx_catalog.json");
        if (pvRes.ok) {
          const pvJson = await pvRes.json();
          ctx.state.pvfxCatalog = pvJson;
          pvfxList = (pvJson.effects || []).map((e) => ({
            id: e.id,
            name: `[PVFX ${e.category}] ${e.name}`,
            category: e.category,
            isPvfx: true,
            url: e.url,
            frameWidth: e.frameWidth,
            frameHeight: e.frameHeight,
            frameCount: e.frameCount,
            fps: e.fps,
            loop: e.loop
          }));
        }
      } catch (_) {}

      const mergedMap = new Map();
      for (const pv of pvfxList) {
        mergedMap.set(pv.id, pv);
      }
      for (const dbAnim of baseAnims) {
        const prev = mergedMap.get(dbAnim.id) || {};
        mergedMap.set(dbAnim.id, { ...prev, ...dbAnim, isPvfx: prev.isPvfx || String(dbAnim.id || "").startsWith("pvfx:") });
      }
      animationsCache = Array.from(mergedMap.values());
      ctx.state.animationsCache = animationsCache;
      const list = document.getElementById("animations-list");
      if (!list) return;
      list.innerHTML = "";

      animationsCache.forEach((a) => {
        const div = document.createElement("div");
        div.className = "entity-item";
        div.innerHTML = `<span>${a.isPvfx ? "✨" : "🎬"}</span> <span>${escapeHtml(a.name)}</span>`;
        div.addEventListener("click", () => selectAnimation(a));
        list.appendChild(div);
      });

      const listTitle = document.getElementById("vfx-list-title");
      if (listTitle) listTitle.textContent = `Biblioteca VFX (${animationsCache.length} Animações)`;

      populateVfxActorsDropdowns();
      if (animationsCache.length > 0) selectAnimation(animationsCache[0]);
    } catch (e) {
      console.warn("Erro ao carregar animações:", e);
    }
  }

  function selectAnimation(a) {
    currentAnim = a;
    const idEl = document.getElementById("vfx-id");
    const nameEl = document.getElementById("vfx-name");
    const fpsEl = document.getElementById("vfx-fps");
    const scaleEl = document.getElementById("vfx-scale");
    const sizePxEl = document.getElementById("vfx-size-px");
    const rangeEl = document.getElementById("vfx-range");
    const originEl = document.getElementById("vfx-origin");
    const offXEl = document.getElementById("vfx-offset-x");
    const offYEl = document.getElementById("vfx-offset-y");
    const weaponStyleEl = document.getElementById("vfx-weapon-style");
    const rotEl = document.getElementById("vfx-rotation");
    const rotSlider = document.getElementById("vfx-rotation-slider");
    const autoRotEl = document.getElementById("vfx-auto-rotate");

    if (idEl) idEl.value = a.id || "";
    if (nameEl) nameEl.value = a.name || "";
    if (fpsEl) fpsEl.value = a.fps || 16;
    if (scaleEl) scaleEl.value = a.scale !== undefined ? String(a.scale) : "1.0";
    if (sizePxEl) sizePxEl.value = Math.round(96 * (a.scale || 1.0));
    if (rangeEl) rangeEl.value = a.range_px || 160;
    if (originEl) originEl.value = a.origin || "target";
    if (offXEl) offXEl.value = a.offset_x || 0;
    if (offYEl) offYEl.value = a.offset_y || 0;
    if (weaponStyleEl) weaponStyleEl.value = a.weapon_style || "none";
    if (rotEl) rotEl.value = a.rotation || 0;
    if (rotSlider) rotSlider.value = a.rotation || 0;
    if (autoRotEl) autoRotEl.checked = !!a.auto_rotate_to_target;

    syncOffsetPresetDropdown(a.offset_x || 0, a.offset_y || 0);
    updateVfxActorLabels();
    renderDummyTestCanvas();
  }

  function syncOffsetPresetDropdown(x, y) {
    const presetEl = document.getElementById("vfx-offset-preset");
    if (!presetEl) return;
    if (x === 0 && y === -24) presetEl.value = "trunk";
    else if (x === 0 && y === 0) presetEl.value = "feet";
    else if (x === 0 && y === -48) presetEl.value = "head";
    else if (x === 28 && y === -24) presetEl.value = "front";
    else if (x === 0 && y === -24) presetEl.value = "impact";
    else presetEl.value = "custom";
  }

  // Coordenadas interativas do Simulador de Animações / Batalha (Origem e Alvo)
  let vfxOrigin = { x: 60, y: 140 };
  let vfxTarget = { x: 220, y: 140 };
  let activeVfxPick = "origin";

  // Catálogo de Heróis e Monstros Reais para o Simulador de VFX
  const vfxHeroesList = [
    { key: "geralt", name: "Geralt de Rívia", url: "/sprites_padronizados/geralt.png", frameW: 48, frameH: 48 },
    { key: "ciri", name: "Ciri de Cintra", url: "/sprites_padronizados/ciri.png", frameW: 48, frameH: 48 },
    { key: "yennefer", name: "Yennefer de Vengerberg", url: "/sprites_padronizados/yennefer.png", frameW: 48, frameH: 48 },
    { key: "triss", name: "Triss Merigold", url: "/sprites_padronizados/triss.png", frameW: 48, frameH: 48 },
    { key: "eskel", name: "Bruxo Eskel", url: "/sprites_padronizados/eskel.png", frameW: 48, frameH: 48 },
    { key: "lambert", name: "Bruxo Lambert", url: "/sprites_padronizados/lambert.png", frameW: 48, frameH: 48 },
    { key: "zoltan", name: "Zoltan Chivay", url: "/sprites_padronizados/zoltan.png", frameW: 48, frameH: 48 },
    { key: "dandelion", name: "Bardo Dandelion", url: "/sprites_padronizados/dandelion.png", frameW: 48, frameH: 48 },
    { key: "keira", name: "Keira Metz", url: "/sprites_padronizados/keira.png", frameW: 48, frameH: 48 }
  ];

  let vfxEnemiesList = [
    { key: "afogador", name: "Afogador do Pântano", url: "/sprites_padronizados/afogador.png", frameW: 32, frameH: 48 },
    { key: "endriuga", name: "Endriúga Insetóide", url: "/sprites_padronizados/endriuga.png", frameW: 32, frameH: 48 },
    { key: "liche", name: "Liche Ancestral", url: "/sprites_padronizados/liche.png", frameW: 32, frameH: 48 },
    { key: "canoleta", name: "Bandido de Teméria", url: "/sprites_padronizados/canoleta.png", frameW: 32, frameH: 48 },
    { key: "enemyspritesheet2_p3", name: "Gárgula Alada", url: "/sprites_padronizados/enemyspritesheet2_p3.png", frameW: 32, frameH: 48 }
  ];

  let activeVfxHeroIndex = 0;
  let activeVfxEnemyIndex = 0;
  const vfxActorImageCache = {};

  function populateVfxActorsDropdowns() {
    const heroSel = document.getElementById("vfx-sim-hero-select");
    const enemySel = document.getElementById("vfx-sim-enemy-select");

    if (heroSel && heroSel.children.length === 0) {
      vfxHeroesList.forEach((h, i) => {
        const opt = document.createElement("option");
        opt.value = i;
        opt.textContent = h.name;
        heroSel.appendChild(opt);
      });
      heroSel.value = activeVfxHeroIndex;
      heroSel.addEventListener("change", (e) => {
        activeVfxHeroIndex = parseInt(e.target.value, 10) || 0;
        updateVfxActorLabels();
        renderDummyTestCanvas();
      });
    }

    if (enemySel) {
      enemySel.innerHTML = "";
      if (Array.isArray(ctx.state.monstersCache) && ctx.state.monstersCache.length > 0) {
        ctx.state.monstersCache.forEach((m, i) => {
          const opt = document.createElement("option");
          opt.value = i;
          opt.textContent = m.name || m.id;
          enemySel.appendChild(opt);
        });
      } else {
        vfxEnemiesList.forEach((m, i) => {
          const opt = document.createElement("option");
          opt.value = i;
          opt.textContent = m.name;
          enemySel.appendChild(opt);
        });
      }
      enemySel.value = activeVfxEnemyIndex;
      enemySel.addEventListener("change", (e) => {
        activeVfxEnemyIndex = parseInt(e.target.value, 10) || 0;
        updateVfxActorLabels();
        renderDummyTestCanvas();
      });
    }
  }

  function getActiveEnemyActor() {
    if (Array.isArray(ctx.state.monstersCache) && ctx.state.monstersCache.length > 0) {
      const m = ctx.state.monstersCache[activeVfxEnemyIndex] || ctx.state.monstersCache[0];
      const spriteKey = m.sprite_key || "afogador";
      return {
        key: m.id || spriteKey,
        name: m.name || m.id,
        url: `/sprites_padronizados/${spriteKey}.png`,
        frameW: 32,
        frameH: 48
      };
    }
    return vfxEnemiesList[activeVfxEnemyIndex] || vfxEnemiesList[0];
  }

  function getVfxActorImage(url, fallbackUrl = null) {
    if (!vfxActorImageCache[url]) {
      const img = new Image();
      img.onload = () => renderDummyTestCanvas();
      img.onerror = () => {
        if (fallbackUrl && !img._triedFallback) {
          img._triedFallback = true;
          img.src = fallbackUrl;
        }
      };
      img.src = url;
      vfxActorImageCache[url] = img;
    }
    return vfxActorImageCache[url];
  }

  function computeActorFrameRect(img, rowIdx = 0, colIdx = 1) {
    const nw = img.naturalWidth || 0;
    const nh = img.naturalHeight || 0;
    if (nw <= 0 || nh <= 0) return null;
    // Detecta grade real da folha (HD 4x4 1024x1024/512x512, clássica 4x4 128x192, ou RPG Maker 3x4 96x192/144x192)
    let cols = 4;
    let rows = 4;
    if ((nw === 96 || nw === 144 || nw === 288) && (nh === 192 || nh === 384)) {
      cols = 3;
      rows = 4;
    } else if (nw < 128 && nh < 128) {
      cols = 1;
      rows = 1;
    }
    const fw = Math.floor(nw / cols);
    const fh = Math.floor(nh / rows);
    const col = Math.min(cols - 1, Math.max(0, colIdx));
    const row = Math.min(rows - 1, Math.max(0, rowIdx));
    const targetH = 56;
    const targetW = Math.max(28, Math.round(targetH * (fw / fh)));
    return { sx: col * fw, sy: row * fh, sw: fw, sh: fh, dw: targetW, dh: targetH };
  }

  function updateVfxActorLabels() {
    const hero = vfxHeroesList[activeVfxHeroIndex] || vfxHeroesList[0];
    const enemy = getActiveEnemyActor();
    const heroLbl = document.getElementById("vfx-hero-label");
    const enemyLbl = document.getElementById("vfx-enemy-label");
    if (heroLbl) heroLbl.innerText = `🧙 ${hero.name}`;
    if (enemyLbl) enemyLbl.innerText = `👹 ${enemy.name}`;

    const heroSel = document.getElementById("vfx-sim-hero-select");
    const enemySel = document.getElementById("vfx-sim-enemy-select");
    if (heroSel && heroSel.value != activeVfxHeroIndex) heroSel.value = activeVfxHeroIndex;
    if (enemySel && enemySel.value != activeVfxEnemyIndex) enemySel.value = activeVfxEnemyIndex;
  }

  function randomizeVfxActors() {
    activeVfxHeroIndex = Math.floor(Math.random() * vfxHeroesList.length);
    const maxEnemies = (Array.isArray(ctx.state.monstersCache) && ctx.state.monstersCache.length > 0) ? ctx.state.monstersCache.length : vfxEnemiesList.length;
    activeVfxEnemyIndex = Math.floor(Math.random() * maxEnemies);
    updateVfxActorLabels();
    renderDummyTestCanvas();
    const enemy = getActiveEnemyActor();
    showToast(`🎲 Sorteados: ${vfxHeroesList[activeVfxHeroIndex].name} vs ${enemy.name}`, "info");
  }

  function updateVfxCoordsDisplay() {
    const oEl = document.getElementById("vfx-origin-coords");
    if (oEl) oEl.textContent = `${vfxOrigin.x}, ${vfxOrigin.y}`;
    const tEl = document.getElementById("vfx-target-coords");
    if (tEl) tEl.textContent = `${vfxTarget.x}, ${vfxTarget.y}`;

    // Auto-calcula alcance em linha reta (distância euclidiana)
    const dist = Math.round(Math.hypot(vfxTarget.x - vfxOrigin.x, vfxTarget.y - vfxOrigin.y));
    const rangeInp = document.getElementById("vfx-range");
    if (rangeInp) rangeInp.value = dist;
  }

  function renderDummyTestCanvas() {
    const canvas = document.getElementById("anim-test-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Chão de arena com grade tática medieval
    ctx.fillStyle = "#14100c";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = "rgba(180, 140, 60, 0.15)";
    ctx.lineWidth = 1;
    for (let x = 20; x < canvas.width; x += 20) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, canvas.height); ctx.stroke();
    }
    for (let y = 20; y < canvas.height; y += 20) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(canvas.width, y); ctx.stroke();
    }

    // Borda decorada da arena
    ctx.strokeStyle = "rgba(180, 140, 60, 0.4)";
    ctx.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);

    // Círculo de Alcance (Range) do Herói
    const rangeVal = parseInt(document.getElementById("vfx-range")?.value || "160", 10);
    ctx.save();
    ctx.strokeStyle = "rgba(72, 187, 120, 0.25)";
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(vfxOrigin.x, vfxOrigin.y, rangeVal, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Linha de Trajetória da Habilidade (Herói -> Alvo)
    ctx.save();
    ctx.strokeStyle = activeVfxPick === "origin" ? "rgba(72, 187, 120, 0.7)" : "rgba(229, 62, 62, 0.7)";
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 3]);
    ctx.beginPath();
    ctx.moveTo(vfxOrigin.x, vfxOrigin.y);
    ctx.lineTo(vfxTarget.x, vfxTarget.y);
    ctx.stroke();
    ctx.restore();

    const activeHero = vfxHeroesList[activeVfxHeroIndex] || vfxHeroesList[0];
    const activeEnemy = getActiveEnemyActor();

    // 1. HERÓI REAL (Ponto de Partida / Origem)
    ctx.save();
    ctx.translate(vfxOrigin.x, vfxOrigin.y);
    ctx.fillStyle = activeVfxPick === "origin" ? "rgba(72, 187, 120, 0.45)" : "rgba(72, 187, 120, 0.2)";
    ctx.strokeStyle = "#48bb78";
    ctx.lineWidth = activeVfxPick === "origin" ? 2 : 1;
    ctx.beginPath();
    ctx.ellipse(0, 4, 18, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const heroImg = getVfxActorImage(activeHero.url, `/assets/sprites/${activeHero.key}.png`);
    const heroFrame = (heroImg && heroImg.complete && heroImg.naturalWidth > 0)
      ? computeActorFrameRect(heroImg, 2, 1) // Virado para a direita em direção ao monstro, pose neutra
      : null;
    if (heroFrame) {
      ctx.drawImage(heroImg, heroFrame.sx, heroFrame.sy, heroFrame.sw, heroFrame.sh, -heroFrame.dw / 2, -heroFrame.dh + 6, heroFrame.dw, heroFrame.dh);
    } else {
      ctx.fillStyle = "#2b6cb0";
      ctx.fillRect(-8, -24, 16, 24);
      ctx.fillStyle = "#e2e8f0";
      ctx.beginPath(); ctx.arc(0, -28, 6, 0, Math.PI * 2); ctx.fill();
    }

    ctx.fillStyle = "#a7f3d0";
    ctx.font = "bold 9px sans-serif";
    ctx.textAlign = "center";
    ctx.shadowColor = "#000";
    ctx.shadowBlur = 4;
    ctx.fillText(`${activeHero.name.split(" ")[0]} (Origem)`, 0, 16);
    ctx.restore();

    // 2. INIMIGO REAL (Ponto de Chegada / Destino)
    ctx.save();
    ctx.translate(vfxTarget.x, vfxTarget.y);
    ctx.fillStyle = activeVfxPick === "target" ? "rgba(229, 62, 62, 0.45)" : "rgba(229, 62, 62, 0.2)";
    ctx.strokeStyle = "#e53e3e";
    ctx.lineWidth = activeVfxPick === "target" ? 2 : 1;
    ctx.beginPath();
    ctx.ellipse(0, 4, 18, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const enemyImg = getVfxActorImage(activeEnemy.url, `/assets/sprites/${activeEnemy.key}.png`);
    const enemyFrame = (enemyImg && enemyImg.complete && enemyImg.naturalWidth > 0)
      ? computeActorFrameRect(enemyImg, 1, 1) // Virado para a esquerda encarando o herói, pose neutra
      : null;
    if (enemyFrame) {
      ctx.drawImage(enemyImg, enemyFrame.sx, enemyFrame.sy, enemyFrame.sw, enemyFrame.sh, -enemyFrame.dw / 2, -enemyFrame.dh + 6, enemyFrame.dw, enemyFrame.dh);
    } else {
      ctx.fillStyle = "#9b2c2c";
      ctx.fillRect(-8, -24, 16, 24);
      ctx.fillStyle = "#feb2b2";
      ctx.beginPath(); ctx.arc(0, -28, 6, 0, Math.PI * 2); ctx.fill();
    }

    ctx.fillStyle = "#fed7d7";
    ctx.font = "bold 9px sans-serif";
    ctx.textAlign = "center";
    ctx.shadowColor = "#000";
    ctx.shadowBlur = 4;
    ctx.fillText(`${activeEnemy.name.split(" ")[0]} (Alvo)`, 0, 16);
    ctx.restore();
  }

  // Interação de Clique para Definir Ponto de Partida e Saída
  const animTestCanvas = document.getElementById("anim-test-canvas");
  animTestCanvas?.addEventListener("click", (e) => {
    const rect = animTestCanvas.getBoundingClientRect();
    const scaleX = animTestCanvas.width / rect.width;
    const scaleY = animTestCanvas.height / rect.height;
    const x = Math.round((e.clientX - rect.left) * scaleX);
    const y = Math.round((e.clientY - rect.top) * scaleY);

    if (activeVfxPick === "origin") {
      vfxOrigin = { x, y };
      showToast(`🟢 Ponto de Origem (Herói) posicionado em (${x}, ${y})`, "info");
    } else {
      vfxTarget = { x, y };
      showToast(`🔴 Ponto de Destino (Alvo) posicionado em (${x}, ${y})`, "info");
    }
    updateVfxCoordsDisplay();
    renderDummyTestCanvas();
  });

  document.getElementById("btn-pick-vfx-origin")?.addEventListener("click", () => {
    activeVfxPick = "origin";
    document.getElementById("btn-pick-vfx-origin")?.classList.add("active");
    document.getElementById("btn-pick-vfx-target")?.classList.remove("active");
    renderDummyTestCanvas();
  });

  document.getElementById("btn-pick-vfx-target")?.addEventListener("click", () => {
    activeVfxPick = "target";
    document.getElementById("btn-pick-vfx-target")?.classList.add("active");
    document.getElementById("btn-pick-vfx-origin")?.classList.remove("active");
    renderDummyTestCanvas();
  });

  document.getElementById("btn-randomize-vfx-actors")?.addEventListener("click", () => {
    randomizeVfxActors();
  });

  // Presets Rápidos de Offset
  document.getElementById("vfx-offset-preset")?.addEventListener("change", (e) => {
    const val = e.target.value;
    const xInp = document.getElementById("vfx-offset-x");
    const yInp = document.getElementById("vfx-offset-y");
    if (!xInp || !yInp) return;

    if (val === "trunk") { xInp.value = 0; yInp.value = -24; }
    else if (val === "feet") { xInp.value = 0; yInp.value = 0; }
    else if (val === "head") { xInp.value = 0; yInp.value = -48; }
    else if (val === "front") { xInp.value = 28; yInp.value = -24; }
    else if (val === "impact") { xInp.value = 0; yInp.value = -24; }
    showToast(`Posição ajustada para preset: ${val}`, "info");
  });

  // Botões de Nudge / Ajuste Fino
  document.getElementById("vfx-nudge-up")?.addEventListener("click", () => {
    const yInp = document.getElementById("vfx-offset-y");
    if (yInp) { yInp.value = (parseInt(yInp.value, 10) || 0) - 4; syncOffsetPresetDropdown(); }
  });
  document.getElementById("vfx-nudge-down")?.addEventListener("click", () => {
    const yInp = document.getElementById("vfx-offset-y");
    if (yInp) { yInp.value = (parseInt(yInp.value, 10) || 0) + 4; syncOffsetPresetDropdown(); }
  });
  document.getElementById("vfx-nudge-left")?.addEventListener("click", () => {
    const xInp = document.getElementById("vfx-offset-x");
    if (xInp) { xInp.value = (parseInt(xInp.value, 10) || 0) - 4; syncOffsetPresetDropdown(); }
  });
  document.getElementById("vfx-nudge-right")?.addEventListener("click", () => {
    const xInp = document.getElementById("vfx-offset-x");
    if (xInp) { xInp.value = (parseInt(xInp.value, 10) || 0) + 4; syncOffsetPresetDropdown(); }
  });
  document.getElementById("vfx-nudge-reset")?.addEventListener("click", () => {
    const xInp = document.getElementById("vfx-offset-x");
    const yInp = document.getElementById("vfx-offset-y");
    if (xInp) xInp.value = 0;
    if (yInp) yInp.value = 0;
    syncOffsetPresetDropdown(0, 0);
    showToast("Offset resetado para (0, 0)", "info");
  });

  // Rotação Slider <-> Input
  document.getElementById("vfx-rotation-slider")?.addEventListener("input", (e) => {
    const rotInp = document.getElementById("vfx-rotation");
    if (rotInp) rotInp.value = e.target.value;
  });
  document.getElementById("vfx-rotation")?.addEventListener("input", (e) => {
    const slider = document.getElementById("vfx-rotation-slider");
    if (slider) slider.value = e.target.value;
  });

  // Sincronização entre vfx-size-px e vfx-scale
  document.getElementById("vfx-size-px")?.addEventListener("input", (e) => {
    const px = parseInt(e.target.value, 10) || 96;
    const scaleSelect = document.getElementById("vfx-scale");
    if (scaleSelect) {
      const scaleVal = (px / 96).toFixed(2);
      for (const opt of scaleSelect.options) {
        if (Math.abs(parseFloat(opt.value) - parseFloat(scaleVal)) < 0.15) {
          scaleSelect.value = opt.value;
          break;
        }
      }
    }
  });

  document.getElementById("vfx-scale")?.addEventListener("change", (e) => {
    const scale = parseFloat(e.target.value) || 1.0;
    const sizeInp = document.getElementById("vfx-size-px");
    if (sizeInp) sizeInp.value = Math.round(96 * scale);
  });

  document.getElementById("vfx-range")?.addEventListener("input", () => {
    renderDummyTestCanvas();
  });

  // Operações CRUD de Animações VFX (Salvar, Clonar, Excluir)
  document.getElementById("btn-save-vfx")?.addEventListener("click", async () => {
    if (!currentAnim) {
      showToast("Nenhuma animação selecionada para salvar.", "warning");
      return;
    }
    const id = document.getElementById("vfx-id")?.value.trim();
    const name = document.getElementById("vfx-name")?.value.trim();
    const fps = parseInt(document.getElementById("vfx-fps")?.value, 10) || 16;
    const scale = parseFloat(document.getElementById("vfx-scale")?.value) || 1.0;
    const range_px = parseInt(document.getElementById("vfx-range")?.value, 10) || 160;
    const origin = document.getElementById("vfx-origin")?.value || "target";
    const offset_x = parseInt(document.getElementById("vfx-offset-x")?.value, 10) || 0;
    const offset_y = parseInt(document.getElementById("vfx-offset-y")?.value, 10) || 0;
    const weapon_style = document.getElementById("vfx-weapon-style")?.value || "none";
    const rotation = parseInt(document.getElementById("vfx-rotation")?.value, 10) || 0;
    const auto_rotate_to_target = document.getElementById("vfx-auto-rotate")?.checked ? 1 : 0;

    try {
      const res = await fetch("/api/admin/animations", {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({
          id, name, fps, scale, range_px, origin, offset_x, offset_y,
          weapon_style, rotation, auto_rotate_to_target,
          sheet_url: currentAnim.url || currentAnim.sheet_url,
          cell_w: currentAnim.cell_w || currentAnim.frame_w || currentAnim.frameWidth || 192,
          cell_h: currentAnim.cell_h || currentAnim.frame_h || currentAnim.frameHeight || 192,
          columns: currentAnim.columns || currentAnim.frameCount || 5,
          frame_count: currentAnim.frame_count || currentAnim.frameCount || 15
        })
      });
      const data = await res.json();
      if (data.ok) {
        showToast("💾 Configurações da Animação VFX salvas com sucesso!", "success");
        if (data.animation) {
          const mergedSaved = { ...currentAnim, ...data.animation, isPvfx: currentAnim.isPvfx || String(id || "").startsWith("pvfx:") };
          const idx = animationsCache.findIndex((x) => x.id === id);
          if (idx >= 0) animationsCache[idx] = mergedSaved;
          else animationsCache.unshift(mergedSaved);
          ctx.state.animationsCache = animationsCache;
          currentAnim = mergedSaved;
        }
        await loadAnimations();
        const updated = animationsCache.find(x => x.id === id);
        if (updated) selectAnimation(updated);
      } else {
        showToast("Erro ao salvar: " + (data.error || "Desconhecido"), "error");
      }
    } catch (err) {
      showToast("Falha de conexão ao salvar: " + err.message, "error");
    }
  });

  document.getElementById("btn-clone-vfx")?.addEventListener("click", async () => {
    if (!currentAnim) return;
    const newId = await customPrompt("Digite o ID para a cópia clonada:", `${currentAnim.id}_copy`);
    if (!newId) return;
    const newName = await customPrompt("Digite o Nome amigável:", `${currentAnim.name} (Clone)`);
    if (!newName) return;

    try {
      const res = await fetch("/api/admin/animations/clone", {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({ sourceId: currentAnim.id, newId, newName })
      });
      const data = await res.json();
      if (data.ok) {
        showToast("📋 Animação clonada com sucesso!", "success");
        await loadAnimations();
        const cloned = animationsCache.find(x => x.id === newId);
        if (cloned) selectAnimation(cloned);
      } else {
        showToast("Erro ao clonar: " + (data.error || "Desconhecido"), "error");
      }
    } catch (err) {
      showToast("Falha ao clonar: " + err.message, "error");
    }
  });

  document.getElementById("btn-delete-vfx")?.addEventListener("click", async () => {
    if (!currentAnim) return;
    if (!await customConfirm(`Deseja realmente excluir permanentemente a animação VFX [${currentAnim.name}]?`)) return;

    try {
      const res = await fetch(`/api/admin/animations/${currentAnim.id}`, {
        method: "DELETE",
        headers: getHeaders()
      });
      const data = await res.json();
      if (data.ok) {
        showToast("🗑️ Animação VFX excluída com sucesso!", "success");
        currentAnim = null;
        await loadAnimations();
      } else {
        showToast("Erro ao excluir: " + (data.error || "Desconhecido"), "error");
      }
    } catch (err) {
      showToast("Falha ao excluir: " + err.message, "error");
    }
  });

  let animRafId = null;
  document.getElementById("btn-trigger-vfx-test")?.addEventListener("click", () => {
    if (!currentAnim && Array.isArray(ctx.state.animationsCache) && ctx.state.animationsCache.length > 0) {
      selectAnimation(ctx.state.animationsCache[0]);
    }
    if (!currentAnim) {
      showToast("Selecione uma animação na Biblioteca VFX primeiro.", "warning");
      return;
    }
    const canvas = document.getElementById("anim-test-canvas");
    if (!canvas) return;
    const ctx2d = canvas.getContext("2d");
    const rawUrl = String(currentAnim.url || `/assets/animations/${currentAnim.name || currentAnim.id}.png`);
    const fullUrl = (rawUrl.startsWith("/") || rawUrl.startsWith("http") || rawUrl.startsWith("data:")) ? rawUrl : `/assets/animations/${rawUrl}`;

    const startPlayback = (animImg, imgFailed = false) => {
      const fps = parseInt(document.getElementById("vfx-fps")?.value, 10) || 15;
      const scale = parseFloat(document.getElementById("vfx-scale")?.value) || 1.0;
      const customPx = parseInt(document.getElementById("vfx-size-px")?.value, 10);
      const offsetX = parseInt(document.getElementById("vfx-offset-x")?.value || "0", 10);
      const offsetY = parseInt(document.getElementById("vfx-offset-y")?.value || "0", 10);
      const weaponStyle = document.getElementById("vfx-weapon-style")?.value || "none";
      const originMode = document.getElementById("vfx-origin")?.value || "target";
      const rotDeg = parseInt(document.getElementById("vfx-rotation")?.value, 10) || 0;
      const autoRotate = document.getElementById("vfx-auto-rotate")?.checked;

      const isPvfx = Boolean(currentAnim?.isPvfx);
      const fw = isPvfx
        ? Math.max(8, Number(currentAnim.frameWidth || 64))
        : (!imgFailed && animImg.width > 0 ? Math.max(32, Math.floor(animImg.width / 5)) : 96);
      const fh = isPvfx ? Math.max(8, Number(currentAnim.frameHeight || 64)) : fw;
      const totalCols = !imgFailed && animImg.width > 0 ? Math.max(1, Math.floor(animImg.width / fw)) : 5;
      const totalRows = !imgFailed && animImg.height > 0 ? Math.max(1, Math.floor(animImg.height / fh)) : 2;
      const totalFrames = isPvfx ? Math.max(1, Number(currentAnim.frameCount || (totalCols * totalRows))) : Math.min(totalCols * totalRows, 30);
      const effFps = isPvfx ? Number(currentAnim.fps || fps || 15) : fps;
      const displayScale = (customPx ? (customPx / Math.max(1, fw)) : (fw >= 192 ? 0.5 : (fw <= 48 ? 1.5 : 1.0))) * scale;
      const dw = fw * displayScale;
      const dh = fh * displayScale;

      if (animTimer) { clearInterval(animTimer); animTimer = null; }
      if (animRafId) { cancelAnimationFrame(animRafId); animRafId = null; }

      const frameMs = 1000 / Math.max(1, effFps);
      const startTime = performance.now();
      let lastDrawnFrame = -1;

      const tick = (now) => {
        const frame = Math.floor((now - startTime) / frameMs);
        if (frame >= totalFrames) {
          animRafId = null;
          setTimeout(renderDummyTestCanvas, 350);
          return;
        }
        if (frame !== lastDrawnFrame) {
          lastDrawnFrame = frame;
          renderDummyTestCanvas();
          const col = frame % totalCols;
          const row = Math.floor(frame / totalCols);

          let posX = vfxTarget.x;
          let posY = vfxTarget.y;
          if (originMode === "caster" || originMode === "caster_allies_area") {
            posX = vfxOrigin.x; posY = vfxOrigin.y;
          } else if (originMode === "allies_area") {
            posX = vfxOrigin.x + 20; posY = vfxOrigin.y - 10;
          } else if (originMode === "projectile") {
            const t = Math.min(1.0, frame / Math.max(1, totalFrames - 1));
            posX = vfxOrigin.x + (vfxTarget.x - vfxOrigin.x) * t;
            posY = vfxOrigin.y + (vfxTarget.y - vfxOrigin.y) * t;
          } else if (originMode === "ground") {
            posX = vfxTarget.x; posY = vfxTarget.y + 12;
          } else if (originMode === "screen") {
            posX = canvas.width / 2; posY = canvas.height / 2;
          }

          const finalDrawX = posX + offsetX;
          const finalDrawY = posY + offsetY;
          let angleRad = (rotDeg * Math.PI) / 180;
          if (autoRotate) angleRad = Math.atan2(vfxTarget.y - vfxOrigin.y, vfxTarget.x - vfxOrigin.x);

          ctx2d.save();
          ctx2d.translate(finalDrawX, finalDrawY);
          if (angleRad !== 0) ctx2d.rotate(angleRad);
          if (!imgFailed) {
            ctx2d.drawImage(animImg, col * fw, row * fh, fw, fh, -dw / 2, -dh / 2, dw, dh);
          } else {
            const p = frame / Math.max(1, totalFrames - 1);
            ctx2d.strokeStyle = `rgba(236, 201, 75, ${1 - p})`;
            ctx2d.lineWidth = 3;
            ctx2d.beginPath();
            ctx2d.arc(0, 0, Math.max(12, dw * 0.4 * (0.4 + p)), 0, Math.PI * 2);
            ctx2d.stroke();
          }
          ctx2d.restore();

          if (originMode === "caster_allies_area" && !imgFailed) {
            ctx2d.save();
            ctx2d.translate(vfxOrigin.x + 35, vfxOrigin.y - 15);
            ctx2d.globalAlpha = 0.65;
            ctx2d.drawImage(animImg, col * fw, row * fh, fw, fh, -dw * 0.4, -dh * 0.4, dw * 0.8, dh * 0.8);
            ctx2d.restore();
          }

          if (weaponStyle !== "none" && frame > 2 && frame < 18) {
            ctx2d.save();
            ctx2d.lineWidth = 3;
            if (weaponStyle === "silver") ctx2d.strokeStyle = "rgba(220, 240, 255, 0.85)";
            else if (weaponStyle === "steel") ctx2d.strokeStyle = "rgba(200, 40, 40, 0.85)";
            else if (weaponStyle === "igni_blade") ctx2d.strokeStyle = "rgba(255, 120, 20, 0.9)";
            else if (weaponStyle === "poison_blade") ctx2d.strokeStyle = "rgba(40, 220, 60, 0.9)";
            else if (weaponStyle === "arcane_pulse") ctx2d.strokeStyle = "rgba(180, 50, 255, 0.9)";
            else ctx2d.strokeStyle = "rgba(255, 215, 0, 0.9)";
            ctx2d.beginPath();
            ctx2d.arc(finalDrawX, finalDrawY, 28 * scale, -0.6 * Math.PI, 0.4 * Math.PI);
            ctx2d.stroke();
            ctx2d.restore();
          }

          const counter = document.getElementById("anim-frame-counter");
          if (counter) counter.innerText = `Frame: ${frame + 1} / ${totalFrames}`;
        }
        animRafId = requestAnimationFrame(tick);
      };
      animRafId = requestAnimationFrame(tick);
    };

    const animImg = new Image();
    animImg.onload = () => startPlayback(animImg, false);
    animImg.onerror = () => startPlayback(animImg, true);
    animImg.src = fullUrl;
  });


  return {
    loadAnimations,
    selectAnimation,
    populateVfxActorsDropdowns,
    renderDummyTestCanvas
  };
}
