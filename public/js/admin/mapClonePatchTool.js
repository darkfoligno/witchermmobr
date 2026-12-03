// =============================================================================
// FERRAMENTA LEVE DE CARIMBO / RETOQUE DE MAPA HD (CLONE PATCH)
// Opera em resolução nativa da imagem do mapa sem tocar em colisões/spawns/NPCs.
// =============================================================================

export function initMapClonePatchTool(ctx) {
  const MAX_HISTORY = 10;

  let active = false;
  let captureNextClick = false;
  let freeDragStart = null;
  let workMapId = null;
  let workCanvas = null;
  let workCtx = null;
  let dirty = false;

  // Amostra copiada (em pixels nativos da imagem)
  let stampCanvas = null;
  let stampW = 0;
  let stampH = 0;
  let stampNativeW = 0;
  let stampNativeH = 0;

  // Pilha Undo/Redo em memória (últimos 10 retoques)
  let undoStack = [];
  let redoStack = [];

  const barEl = document.getElementById("clone-patch-toolbar");
  const btnTool = document.getElementById("btn-clone-patch-tool");
  const btnCapture = document.getElementById("btn-cp-capture");
  const selSize = document.getElementById("sel-cp-size");
  const chkFeather = document.getElementById("chk-cp-feather");
  const chkSnap = document.getElementById("chk-cp-snap");
  const btnUndo = document.getElementById("btn-cp-undo");
  const btnRedo = document.getElementById("btn-cp-redo");
  const btnSave = document.getElementById("btn-cp-save");
  const btnDiscard = document.getElementById("btn-cp-discard");
  const statusEl = document.getElementById("cp-status-badge");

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
      toNatY: natH / editorH,
      toEdX: editorW / natW,
      toEdY: editorH / natH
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
    stampCanvas = null;
    updateUiState();
    return true;
  }

  function updateUiState() {
    if (btnCapture) {
      btnCapture.classList.toggle("active", captureNextClick);
      btnCapture.textContent = captureNextClick ? "📌 Clique no Mapa..." : "📌 Copiar Bloco";
    }
    if (btnUndo) btnUndo.disabled = undoStack.length === 0;
    if (btnRedo) btnRedo.disabled = redoStack.length === 0;
    if (btnSave) btnSave.disabled = !dirty;
    if (btnDiscard) btnDiscard.disabled = !dirty;
    if (statusEl) {
      if (!stampCanvas) {
        statusEl.textContent = "Alt+Clique ou 'Copiar Bloco' para capturar amostra";
      } else {
        statusEl.textContent = `Amostra ${stampW}×${stampH}px${dirty ? ` • ${undoStack.length} retoque(s)` : ""}`;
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

  function snapVal(v) {
    return chkSnap?.checked ? Math.floor(v / 32) * 32 : Math.round(v);
  }

  function captureRegion(edX, edY, edW, edH) {
    const map = ctx.getCurrentMap();
    if (!map || !ensureWorkCanvas()) return;
    const sc = getScaleFactors(map);
    const sx = Math.max(0, Math.min(sc.natW - 4, Math.round(edX * sc.toNatX)));
    const sy = Math.max(0, Math.min(sc.natH - 4, Math.round(edY * sc.toNatY)));
    const sw = Math.max(4, Math.min(sc.natW - sx, Math.round(edW * sc.toNatX)));
    const sh = Math.max(4, Math.min(sc.natH - sy, Math.round(edH * sc.toNatY)));

    stampCanvas = document.createElement("canvas");
    stampCanvas.width = sw;
    stampCanvas.height = sh;
    const sCtx = stampCanvas.getContext("2d");
    sCtx.drawImage(workCanvas, sx, sy, sw, sh, 0, 0, sw, sh);

    stampW = Math.round(edW);
    stampH = Math.round(edH);
    stampNativeW = sw;
    stampNativeH = sh;
    captureNextClick = false;
    updateUiState();
    ctx.showToast(`📌 Bloco ${stampW}×${stampH}px copiado! Clique no mapa para carimbar.`, "info");
  }

  function buildFeatheredStamp() {
    if (!stampCanvas) return null;
    if (!chkFeather?.checked) return stampCanvas;

    const w = stampNativeW;
    const h = stampNativeH;
    const featherPx = Math.max(3, Math.min(18, Math.round(Math.min(w, h) * 0.2)));
    const tmp = document.createElement("canvas");
    tmp.width = w;
    tmp.height = h;
    const tCtx = tmp.getContext("2d");
    tCtx.drawImage(stampCanvas, 0, 0);

    // Aplica borda suave nas 4 extremidades (destination-in) para fusão natural sem costura quadrada
    const imgData = tCtx.getImageData(0, 0, w, h);
    const d = imgData.data;
    for (let y = 0; y < h; y++) {
      const fy = Math.min(1, Math.min(y + 1, h - y) / featherPx);
      for (let x = 0; x < w; x++) {
        const fx = Math.min(1, Math.min(x + 1, w - x) / featherPx);
        const factor = fx * fy;
        if (factor < 1) {
          const idx = (y * w + x) * 4 + 3;
          d[idx] = Math.round(d[idx] * factor);
        }
      }
    }
    tCtx.putImageData(imgData, 0, 0);
    return tmp;
  }

  function stampAt(edX, edY) {
    const map = ctx.getCurrentMap();
    if (!map || !ensureWorkCanvas() || !stampCanvas) {
      ctx.showToast("Copie um bloco primeiro (Alt + Clique ou botão 'Copiar Bloco').", "warning");
      return;
    }
    const sc = getScaleFactors(map);
    const dx = Math.max(0, Math.min(sc.natW - stampNativeW, Math.round(edX * sc.toNatX)));
    const dy = Math.max(0, Math.min(sc.natH - stampNativeH, Math.round(edY * sc.toNatY)));

    pushImageUndo();
    const readyStamp = buildFeatheredStamp();
    workCtx.drawImage(readyStamp, dx, dy);
    ctx.renderFullMapCanvas();
    ctx.renderMapEventsOverlay();
  }

  function drawPreview(edPx, edPy) {
    const ovCanvas = document.getElementById("map-events-overlay-canvas");
    if (!ovCanvas) return;
    ctx.renderMapEventsOverlay();
    const ovCtx = ovCanvas.getContext("2d");
    const sizeMode = selSize?.value || "32";

    ovCtx.save();
    if (freeDragStart) {
      const rx = Math.min(freeDragStart.px, edPx);
      const ry = Math.min(freeDragStart.py, edPy);
      const rw = Math.max(4, Math.abs(edPx - freeDragStart.px));
      const rh = Math.max(4, Math.abs(edPy - freeDragStart.py));
      ovCtx.fillStyle = "rgba(56, 178, 172, 0.25)";
      ovCtx.strokeStyle = "#38b2ac";
      ovCtx.lineWidth = 2;
      ovCtx.setLineDash([5, 3]);
      ovCtx.fillRect(rx, ry, rw, rh);
      ovCtx.strokeRect(rx, ry, rw, rh);
      ovCtx.setLineDash([]);
      ovCtx.fillStyle = "#e6fffa";
      ovCtx.font = "bold 11px Inter, sans-serif";
      ovCtx.fillText(`Copiar ${rw}×${rh}px`, rx + 4, Math.max(14, ry - 4));
      ovCtx.restore();
      return;
    }

    const px = snapVal(edPx);
    const py = snapVal(edPy);

    if (captureNextClick || !stampCanvas) {
      const sz = sizeMode === "free" ? 32 : parseInt(sizeMode, 10) || 32;
      ovCtx.strokeStyle = "#38b2ac";
      ovCtx.lineWidth = 2;
      ovCtx.setLineDash([4, 3]);
      ovCtx.strokeRect(px, py, sz, sz);
      ovCtx.restore();
      return;
    }

    // Prévia translúcida em tempo real do bloco copiado
    const previewImg = buildFeatheredStamp();
    ovCtx.globalAlpha = 0.72;
    ovCtx.drawImage(previewImg, 0, 0, stampNativeW, stampNativeH, px, py, stampW, stampH);
    ovCtx.globalAlpha = 1;
    ovCtx.strokeStyle = "#4fd1c5";
    ovCtx.lineWidth = 1.5;
    ovCtx.setLineDash([4, 3]);
    ovCtx.strokeRect(px + 0.5, py + 0.5, stampW - 1, stampH - 1);
    ovCtx.restore();
  }

  function handleMouseDown(e, canvas) {
    if (!active || e.button !== 0) return false;
    const map = ctx.getCurrentMap();
    if (!map || !ensureWorkCanvas()) return true;
    const { px, py } = ctx.getCanvasPointerCoords(canvas, e);
    const sizeMode = selSize?.value || "32";

    const wantsCapture = e.altKey || captureNextClick || !stampCanvas;
    if (wantsCapture) {
      if (sizeMode === "free") {
        freeDragStart = { px: snapVal(px), py: snapVal(py) };
        return true;
      }
      const sz = parseInt(sizeMode, 10) || 32;
      captureRegion(snapVal(px), snapVal(py), sz, sz);
      drawPreview(px, py);
      return true;
    }

    stampAt(snapVal(px), snapVal(py));
    drawPreview(px, py);
    return true;
  }

  function handleMouseMove(e, canvas) {
    if (!active) return false;
    const { px, py } = ctx.getCanvasPointerCoords(canvas, e);
    drawPreview(px, py);
    return true;
  }

  function handleMouseUp(e, canvas) {
    if (!active || !freeDragStart) return false;
    const { px, py } = ctx.getCanvasPointerCoords(canvas, e);
    const endX = snapVal(px);
    const endY = snapVal(py);
    const rx = Math.min(freeDragStart.px, endX);
    const ry = Math.min(freeDragStart.py, endY);
    const rw = Math.abs(endX - freeDragStart.px);
    const rh = Math.abs(endY - freeDragStart.py);
    freeDragStart = null;
    if (rw >= 8 && rh >= 8) {
      captureRegion(rx, ry, rw, rh);
    }
    drawPreview(px, py);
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
      const base64Data = workCanvas.toDataURL("image/png");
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

      // Recarrega o Image object com a URL versionada (?v=ts)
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
    stampCanvas = null;
    updateUiState();
    ctx.renderFullMapCanvas();
    ctx.renderMapEventsOverlay();
    ctx.showToast("Retoques descartados.", "info");
  }

  function setActive(on) {
    active = Boolean(on);
    if (barEl) barEl.classList.toggle("hidden", !active);
    if (btnTool) btnTool.classList.toggle("active", active);
    if (active) {
      ensureWorkCanvas();
      updateUiState();
    } else {
      freeDragStart = null;
      captureNextClick = false;
      ctx.renderMapEventsOverlay();
    }
  }

  // Event listeners da mini-barra
  btnTool?.addEventListener("click", () => {
    if (active) {
      ctx.setEditorMode("events");
    } else {
      ctx.setEditorMode("clone-patch");
      ctx.showToast("🩹 Modo Retocar Mapa ativo: Alt+Clique para copiar grama/terra e clique para carimbar!", "info");
    }
  });
  btnCapture?.addEventListener("click", () => {
    captureNextClick = !captureNextClick;
    updateUiState();
  });
  selSize?.addEventListener("change", () => {
    if (selSize.value === "free") {
      captureNextClick = true;
      ctx.showToast("✂️ Seleção Livre: arraste no mapa para copiar qualquer bloco exato.", "info");
    }
    updateUiState();
  });
  btnUndo?.addEventListener("click", undo);
  btnRedo?.addEventListener("click", redo);
  btnSave?.addEventListener("click", savePatchToServer);
  btnDiscard?.addEventListener("click", discardPatches);

  return {
    isActive: () => active,
    hasUnsavedChanges: () => dirty,
    setActive,
    onMapChanged: () => {
      workCanvas = null;
      workCtx = null;
      workMapId = null;
      dirty = false;
      undoStack = [];
      redoStack = [];
      stampCanvas = null;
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
