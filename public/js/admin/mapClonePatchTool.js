// =============================================================================
// PINCEL DE CLONAGEM PROFISSIONAL PARA MAPAS HD (CLONE STAMP)
// - Pincel circular (16px..96px) com dureza ajustável (padrão 80% sólido + 20% suave)
// - Offset relativo estilo Photoshop: origem (+) acompanha o cursor ao arrastar
// - Oculta colisões/grade automaticamente durante o retoque e restaura ao sair
// =============================================================================

export function initMapClonePatchTool(ctx) {
  const MAX_HISTORY = 10;

  let active = false;
  let captureNextClick = false;
  let workMapId = null;
  let workCanvas = null;
  let workCtx = null;
  let dirty = false;

  // Origem da clonagem (coordenadas do editor) e estado da pincelada contínua
  let sourceOrigin = null; // { x, y }
  let isPaintingStroke = false;
  let strokeOffset = null; // { dx, dy } = source - dest
  let lastPaintPt = null;  // { x, y }
  let strokeSourceCanvas = null; // Snapshot da imagem no início do traço (evita clonar o próprio borrão)

  // Pilha Undo/Redo em memória (últimos 10 retoques)
  let undoStack = [];
  let redoStack = [];

  const barEl = document.getElementById("clone-patch-toolbar");
  const btnTool = document.getElementById("btn-clone-patch-tool");
  const btnCapture = document.getElementById("btn-cp-capture");
  const rngSize = document.getElementById("rng-cp-size");
  const valSize = document.getElementById("val-cp-size");
  const rngHardness = document.getElementById("rng-cp-hardness");
  const valHardness = document.getElementById("val-cp-hardness");
  const chkHideOverlays = document.getElementById("chk-cp-hide-overlays");
  const chkSnap = document.getElementById("chk-cp-snap");
  const btnUndo = document.getElementById("btn-cp-undo");
  const btnRedo = document.getElementById("btn-cp-redo");
  const btnSave = document.getElementById("btn-cp-save");
  const btnDiscard = document.getElementById("btn-cp-discard");
  const statusEl = document.getElementById("cp-status-badge");

  // Canvas reutilizável para carimbo circular com máscara radial
  const brushCanvas = document.createElement("canvas");
  const brushCtx = brushCanvas.getContext("2d");

  function getBrushDiameter() {
    return Math.max(16, Math.min(96, parseInt(rngSize?.value || "44", 10) || 44));
  }

  function getBrushHardness() {
    const pct = Math.max(40, Math.min(100, parseInt(rngHardness?.value || "80", 10) || 80));
    return pct / 100;
  }

  function getScaleFactors(map) {
    const editorW = (map.width || 43) * 32;
    const editorH = (map.height || 24) * 32;
    const natW = workCanvas ? workCanvas.width : editorW;
    const natH = workCanvas ? workCanvas.height : editorH;
    return {
      editorW,
      editorH,
      natW,
      natH,
      toNatX: natW / editorW,
      toNatY: natH / editorH
    };
  }

  function ensureWorkCanvas() {
    const map = ctx.getCurrentMap();
    if (!map) return false;
    const bgImg = map._bgImgObj;
    if (!bgImg || !bgImg.complete || bgImg.naturalWidth <= 0) {
      ctx.showToast("Aguarde a imagem HD do mapa terminar de carregar.", "warning");
      return false;
    }
    if (workCanvas && workMapId === map.id) return true;

    workCanvas = document.createElement("canvas");
    workCanvas.width = bgImg.naturalWidth;
    workCanvas.height = bgImg.naturalHeight;
    workCtx = workCanvas.getContext("2d", { willReadFrequently: true });
    workCtx.drawImage(bgImg, 0, 0, bgImg.naturalWidth, bgImg.naturalHeight);
    workMapId = map.id;
    dirty = false;
    undoStack = [];
    redoStack = [];
    sourceOrigin = null;
    updateUiState();
    return true;
  }

  function updateUiState() {
    const diam = getBrushDiameter();
    const hardPct = Math.round(getBrushHardness() * 100);
    if (valSize) valSize.textContent = `${diam}px`;
    if (valHardness) valHardness.textContent = `${hardPct}%`;
    if (btnCapture) {
      btnCapture.classList.toggle("active", captureNextClick);
      btnCapture.textContent = captureNextClick ? "📌 Clique na Grama..." : "📌 Origem (+)";
    }
    if (btnUndo) btnUndo.disabled = undoStack.length === 0;
    if (btnRedo) btnRedo.disabled = redoStack.length === 0;
    if (btnSave) btnSave.disabled = !dirty;
    if (btnDiscard) btnDiscard.disabled = !dirty;
    if (statusEl) {
      if (!sourceOrigin) {
        statusEl.textContent = "Alt+Clique na grama limpa para marcar origem (+)";
      } else {
        statusEl.textContent = `Origem (${Math.round(sourceOrigin.x)}, ${Math.round(sourceOrigin.y)}) • Pincel ${diam}px${dirty ? ` • ${undoStack.length} traço(s)` : ""}`;
      }
    }
  }

  function pushImageUndo() {
    if (!workCtx || !workCanvas) return;
    undoStack.push(workCtx.getImageData(0, 0, workCanvas.width, workCanvas.height));
    if (undoStack.length > MAX_HISTORY) undoStack.shift();
    redoStack = [];
    dirty = true;
    updateUiState();
  }

  function undo() {
    if (!workCtx || undoStack.length === 0) return false;
    redoStack.push(workCtx.getImageData(0, 0, workCanvas.width, workCanvas.height));
    const prev = undoStack.pop();
    workCtx.putImageData(prev, 0, 0);
    if (undoStack.length === 0) dirty = false;
    updateUiState();
    ctx.renderFullMapCanvas();
    return true;
  }

  function redo() {
    if (!workCtx || redoStack.length === 0) return false;
    undoStack.push(workCtx.getImageData(0, 0, workCanvas.width, workCanvas.height));
    const next = redoStack.pop();
    workCtx.putImageData(next, 0, 0);
    dirty = true;
    updateUiState();
    ctx.renderFullMapCanvas();
    return true;
  }

  function applySnap(px, py) {
    if (!chkSnap?.checked) return { x: Math.round(px), y: Math.round(py) };
    return { x: Math.floor(px / 32) * 32 + 16, y: Math.floor(py / 32) * 32 + 16 };
  }

  /**
   * Constrói um carimbo circular com miolo 100% sólido até `hardness` (ex.: 80%)
   * e transição suave apenas na borda externa (20%), evitando qualquer vazamento da cerca.
   */
  function buildCircularStamp(srcCanvas, srcNatX, srcNatY, natDiam) {
    const d = Math.max(8, Math.round(natDiam));
    const r = d / 2;
    if (brushCanvas.width !== d || brushCanvas.height !== d) {
      brushCanvas.width = d;
      brushCanvas.height = d;
    }
    brushCtx.clearRect(0, 0, d, d);
    brushCtx.globalCompositeOperation = "source-over";
    brushCtx.drawImage(
      srcCanvas,
      srcNatX - r, srcNatY - r, d, d,
      0, 0, d, d
    );

    const hardness = getBrushHardness();
    brushCtx.globalCompositeOperation = "destination-in";
    if (hardness >= 0.99) {
      brushCtx.fillStyle = "#000";
      brushCtx.beginPath();
      brushCtx.arc(r, r, r, 0, Math.PI * 2);
      brushCtx.fill();
    } else {
      const grad = brushCtx.createRadialGradient(r, r, r * hardness, r, r, r);
      grad.addColorStop(0, "rgba(0,0,0,1)");
      grad.addColorStop(1, "rgba(0,0,0,0)");
      brushCtx.fillStyle = grad;
      brushCtx.fillRect(0, 0, d, d);
    }
    brushCtx.globalCompositeOperation = "source-over";
    return brushCanvas;
  }

  function dabAt(destEdX, destEdY) {
    const map = ctx.getCurrentMap();
    if (!map || !workCanvas || !strokeOffset) return;
    const sc = getScaleFactors(map);
    const diamEd = getBrushDiameter();
    const natDiam = diamEd * ((sc.toNatX + sc.toNatY) / 2);
    const natR = natDiam / 2;

    const srcEdX = destEdX + strokeOffset.dx;
    const srcEdY = destEdY + strokeOffset.dy;
    const srcNatX = Math.max(natR, Math.min(sc.natW - natR, srcEdX * sc.toNatX));
    const srcNatY = Math.max(natR, Math.min(sc.natH - natR, srcEdY * sc.toNatY));
    const dstNatX = destEdX * sc.toNatX;
    const dstNatY = destEdY * sc.toNatY;

    const srcCanvas = strokeSourceCanvas || workCanvas;
    const dab = buildCircularStamp(srcCanvas, srcNatX, srcNatY, natDiam);
    workCtx.drawImage(dab, Math.round(dstNatX - natR), Math.round(dstNatY - natR));
  }

  function paintLineSegment(x0, y0, x1, y1) {
    const dist = Math.hypot(x1 - x0, y1 - y0);
    const step = Math.max(3, getBrushDiameter() * 0.22);
    const steps = Math.max(1, Math.ceil(dist / step));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      dabAt(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t);
    }
  }

  function drawCrosshair(ovCtx, x, y, color = "#f6e05e", size = 9) {
    ovCtx.save();
    ovCtx.strokeStyle = "#000";
    ovCtx.lineWidth = 3;
    ovCtx.beginPath();
    ovCtx.moveTo(x - size, y); ovCtx.lineTo(x + size, y);
    ovCtx.moveTo(x, y - size); ovCtx.lineTo(x, y + size);
    ovCtx.stroke();

    ovCtx.strokeStyle = color;
    ovCtx.lineWidth = 1.5;
    ovCtx.beginPath();
    ovCtx.moveTo(x - size, y); ovCtx.lineTo(x + size, y);
    ovCtx.moveTo(x, y - size); ovCtx.lineTo(x, y + size);
    ovCtx.stroke();
    ovCtx.restore();
  }

  function drawPreview(edPx, edPy) {
    const ovCanvas = document.getElementById("map-events-overlay-canvas");
    const map = ctx.getCurrentMap();
    if (!ovCanvas || !map) return;

    const ovCtx = ovCanvas.getContext("2d");
    if (shouldHideOverlays()) {
      ovCtx.clearRect(0, 0, ovCanvas.width, ovCanvas.height);
    } else {
      ctx.renderMapEventsOverlay();
    }

    const pt = applySnap(edPx, edPy);
    const diam = getBrushDiameter();
    const r = diam / 2;

    ovCtx.save();

    // Mostra o marcador (+) da origem — fixo antes de pintar, ou movendo em tempo real durante a pincelada!
    if (sourceOrigin) {
      const activeSrcX = (isPaintingStroke && strokeOffset) ? (pt.x + strokeOffset.dx) : sourceOrigin.x;
      const activeSrcY = (isPaintingStroke && strokeOffset) ? (pt.y + strokeOffset.dy) : sourceOrigin.y;

      // Linha guia sutil origem -> pincel
      ovCtx.strokeStyle = "rgba(246, 224, 94, 0.35)";
      ovCtx.lineWidth = 1;
      ovCtx.setLineDash([4, 4]);
      ovCtx.beginPath();
      ovCtx.moveTo(activeSrcX, activeSrcY);
      ovCtx.lineTo(pt.x, pt.y);
      ovCtx.stroke();
      ovCtx.setLineDash([]);

      // Marcador (+) na origem
      drawCrosshair(ovCtx, activeSrcX, activeSrcY, "#f6e05e", 10);

      // Prévia circular translúcida da grama que será clonada no ponto do cursor
      if (!captureNextClick && workCanvas) {
        const sc = getScaleFactors(map);
        const natDiam = diam * ((sc.toNatX + sc.toNatY) / 2);
        const natR = natDiam / 2;
        const srcNatX = Math.max(natR, Math.min(sc.natW - natR, activeSrcX * sc.toNatX));
        const srcNatY = Math.max(natR, Math.min(sc.natH - natR, activeSrcY * sc.toNatY));
        const previewDab = buildCircularStamp(strokeSourceCanvas || workCanvas, srcNatX, srcNatY, natDiam);
        ovCtx.globalAlpha = 0.78;
        ovCtx.drawImage(previewDab, 0, 0, previewDab.width, previewDab.height, pt.x - r, pt.y - r, diam, diam);
        ovCtx.globalAlpha = 1;
      }
    }

    // Anel circular do pincel no cursor
    ovCtx.strokeStyle = captureNextClick ? "#f6e05e" : "#4fd1c5";
    ovCtx.lineWidth = 1.8;
    ovCtx.beginPath();
    ovCtx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
    ovCtx.stroke();

    // Anel interno sutil indicando a área 100% sólida (dureza)
    const hard = getBrushHardness();
    if (hard < 0.99 && !captureNextClick) {
      ovCtx.strokeStyle = "rgba(255, 255, 255, 0.3)";
      ovCtx.lineWidth = 1;
      ovCtx.setLineDash([3, 3]);
      ovCtx.beginPath();
      ovCtx.arc(pt.x, pt.y, r * hard, 0, Math.PI * 2);
      ovCtx.stroke();
    }
    ovCtx.restore();
  }

  function handleMouseDown(e, canvas) {
    if (!active || e.button !== 0) return false;
    const map = ctx.getCurrentMap();
    if (!map || !ensureWorkCanvas()) return true;
    const { px, py } = ctx.getCanvasPointerCoords(canvas, e);
    const pt = applySnap(px, py);

    // Alt + Clique ou botão Origem (+) define o ponto de origem
    if (e.altKey || captureNextClick || !sourceOrigin) {
      sourceOrigin = { x: pt.x, y: pt.y };
      captureNextClick = false;
      updateUiState();
      drawPreview(pt.x, pt.y);
      ctx.showToast(`📌 Origem (+) marcada em (${pt.x}, ${pt.y})! Clique e arraste sobre a cerca para clonar.`, "info");
      return true;
    }

    // Inicia pincelada contínua com offset relativo (estilo Photoshop)
    pushImageUndo();
    strokeSourceCanvas = document.createElement("canvas");
    strokeSourceCanvas.width = workCanvas.width;
    strokeSourceCanvas.height = workCanvas.height;
    strokeSourceCanvas.getContext("2d").drawImage(workCanvas, 0, 0);

    isPaintingStroke = true;
    strokeOffset = { dx: sourceOrigin.x - pt.x, dy: sourceOrigin.y - pt.y };
    lastPaintPt = { x: pt.x, y: pt.y };

    dabAt(pt.x, pt.y);
    ctx.renderFullMapCanvas();
    drawPreview(pt.x, pt.y);
    return true;
  }

  function handleMouseMove(e, canvas) {
    if (!active) return false;
    const { px, py } = ctx.getCanvasPointerCoords(canvas, e);
    const pt = applySnap(px, py);

    if (isPaintingStroke && lastPaintPt) {
      paintLineSegment(lastPaintPt.x, lastPaintPt.y, pt.x, pt.y);
      lastPaintPt = { x: pt.x, y: pt.y };
      ctx.renderFullMapCanvas();
    }
    drawPreview(pt.x, pt.y);
    return true;
  }

  function handleMouseUp(_e, _canvas) {
    if (!active || !isPaintingStroke) return false;
    isPaintingStroke = false;
    lastPaintPt = null;
    strokeSourceCanvas = null;
    updateUiState();
    return true;
  }

  async function savePatchToServer() {
    const map = ctx.getCurrentMap();
    if (!map || !workCanvas || !dirty) return;
    if (btnSave) {
      btnSave.disabled = true;
      btnSave.textContent = "⏳ Salvando...";
    }
    try {
      let base64Data = workCanvas.toDataURL("image/webp", 0.92);
      if (!base64Data || !base64Data.startsWith("data:image/webp")) {
        base64Data = workCanvas.toDataURL("image/png");
      }
      const res = await fetch(`/api/admin/maps/${encodeURIComponent(map.id)}/patch-image`, {
        method: "POST",
        headers: ctx.getHeaders(),
        body: JSON.stringify({ base64Data })
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        ctx.customAlert("Erro ao salvar retoque: " + (data.error || `HTTP ${res.status}`));
        return;
      }
      map.bgImage = data.bgImage;
      if (map.data) {
        map.data.bgImage = data.bgImage;
        map.data.image_version = data.imageVersion;
      }
      dirty = false;
      undoStack = [];
      redoStack = [];
      workCanvas = null;
      workCtx = null;
      workMapId = null;

      map._bgImgObj = new Image();
      map._bgImgObj._sourceUrl = data.bgImage;
      map._bgImgObj.onload = () => {
        ctx.renderFullMapCanvas();
        if (active) ensureWorkCanvas();
      };
      map._bgImgObj.src = data.bgImage;

      ctx.showToast(`✅ ${data.message}`, "success");
    } catch (err) {
      ctx.customAlert("Falha de rede ao salvar retoque: " + err.message);
    } finally {
      if (btnSave) btnSave.textContent = "💾 Salvar Retoque";
      updateUiState();
    }
  }

  async function discardPatches() {
    if (!dirty) return;
    if (!(await ctx.customConfirm("Descartar todos os retoques de imagem não salvos deste mapa?"))) return;
    workCanvas = null;
    workCtx = null;
    workMapId = null;
    dirty = false;
    undoStack = [];
    redoStack = [];
    sourceOrigin = null;
    updateUiState();
    ctx.renderFullMapCanvas();
    ctx.renderMapEventsOverlay();
    ctx.showToast("Retoques descartados.", "info");
  }

  function shouldHideOverlays() {
    return active && Boolean(chkHideOverlays?.checked);
  }

  function refreshAllCanvasLayers() {
    ctx.renderFullMapCanvas();
    if (typeof ctx.renderMapGrid === "function") ctx.renderMapGrid();
    ctx.renderMapEventsOverlay();
  }

  function setActive(on) {
    active = Boolean(on);
    if (barEl) barEl.classList.toggle("hidden", !active);
    if (btnTool) btnTool.classList.toggle("active", active);
    if (active) {
      // Grade livre por padrão ao entrar no modo Retocar
      if (chkSnap) chkSnap.checked = false;
      ensureWorkCanvas();
      updateUiState();
    } else {
      isPaintingStroke = false;
      lastPaintPt = null;
      strokeSourceCanvas = null;
      captureNextClick = false;
    }
    refreshAllCanvasLayers();
  }

  // Event listeners da mini-barra
  btnTool?.addEventListener("click", () => {
    if (active) {
      ctx.setEditorMode("events");
    } else {
      ctx.setEditorMode("clone-patch");
      ctx.showToast("🩹 Pincel de Clonagem ativo: Alt+Clique na grama limpa (+) e arraste sobre a cerca!", "info");
    }
  });
  btnCapture?.addEventListener("click", () => {
    captureNextClick = !captureNextClick;
    updateUiState();
  });
  rngSize?.addEventListener("input", updateUiState);
  rngHardness?.addEventListener("input", updateUiState);
  chkHideOverlays?.addEventListener("change", refreshAllCanvasLayers);
  btnUndo?.addEventListener("click", undo);
  btnRedo?.addEventListener("click", redo);
  btnSave?.addEventListener("click", savePatchToServer);
  btnDiscard?.addEventListener("click", discardPatches);

  return {
    isActive: () => active,
    shouldHideOverlays,
    hasUnsavedChanges: () => dirty,
    setActive,
    onMapChanged: () => {
      workCanvas = null;
      workCtx = null;
      workMapId = null;
      dirty = false;
      undoStack = [];
      redoStack = [];
      sourceOrigin = null;
      if (active) ensureWorkCanvas();
      updateUiState();
    },
    getWorkingCanvas: (mapId) => (dirty && workCanvas && workMapId === mapId) ? workCanvas : null,
    handleMouseDown,
    handleMouseMove,
    handleMouseUp,
    undo,
    redo
  };
}
