import { showToast, customAlert, customConfirm, getHeaders } from "./ui.js";

export function createSpriteManagerModule(ctx) {
  let loadedSpriteImage = new Image();
  let spriteAnimFrame = 0;
  let spriteAnimDirection = 0;
  let spriteAnimFps = 6;
  let spriteAnimTimer = null;
  let spriteBase64 = null;

  // =========================================================================
  // 10. ABA IMPORTADOR & GERENCIADOR DE SPRITES (4x4, 32x48)
  // =========================================================================
  function setupSpriteImporter() {
    const dropZone = document.getElementById("sprite-drop-zone");
    const fileInput = document.getElementById("sprite-file-input");
    const sheetCanvas = document.getElementById("sprite-editor-sheet-canvas");

    // Histórico de Desfazer (Undo) para a Engine de Pixel Art
    let undoHistory = [];
    function saveUndoState() {
      if (!sheetCanvas) return;
      const ctx = sheetCanvas.getContext("2d");
      undoHistory.push(ctx.getImageData(0, 0, sheetCanvas.width, sheetCanvas.height));
      if (undoHistory.length > 20) undoHistory.shift();
    }

    dropZone?.addEventListener("dragover", (e) => {
      e.preventDefault();
      dropZone.classList.add("dragover");
    });
    dropZone?.addEventListener("dragleave", () => dropZone.classList.remove("dragover"));
    dropZone?.addEventListener("drop", (e) => {
      e.preventDefault();
      dropZone.classList.remove("dragover");
      if (e.dataTransfer.files.length > 0) handleSpriteFile(e.dataTransfer.files[0]);
    });

    fileInput?.addEventListener("change", (e) => {
      if (e.target.files.length > 0) handleSpriteFile(e.target.files[0]);
    });

    // Direções do player de animação
    document.querySelectorAll(".dir-tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        document.querySelectorAll(".dir-tab").forEach((t) => t.classList.remove("active"));
        tab.classList.add("active");
        spriteAnimDirection = parseInt(tab.dataset.dir, 10);
      });
    });

    // Slider de FPS
    document.getElementById("anim-fps-slider")?.addEventListener("input", (e) => {
      spriteAnimFps = parseInt(e.target.value, 10);
      const label = document.getElementById("fps-label");
      if (label) label.innerText = `${spriteAnimFps} FPS`;
      restartSpriteAnimLoop();
    });

    // Slider de Tolerância do Chroma Key
    document.getElementById("chroma-tolerance")?.addEventListener("input", (e) => {
      const val = document.getElementById("chroma-tol-val");
      if (val) val.innerText = `${e.target.value}%`;
    });

    // Zoom da Bancada de Recorte
    document.querySelectorAll(".btn-sheet-zoom").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".btn-sheet-zoom").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        const zoom = parseInt(btn.dataset.zoom, 10);
        if (sheetCanvas) {
          sheetCanvas.style.width = `${sheetCanvas.width * zoom}px`;
          sheetCanvas.style.height = `${sheetCanvas.height * zoom}px`;
        }
      });
    });

    document.getElementById("btn-undo-pixel")?.addEventListener("click", () => {
      if (undoHistory.length === 0 || !sheetCanvas) return;
      const ctx = sheetCanvas.getContext("2d");
      const lastState = undoHistory.pop();
      ctx.putImageData(lastState, 0, 0);
      syncEditedSheetToPreview();
    });

    function syncEditedSheetToPreview() {
      if (!sheetCanvas) return;
      spriteBase64 = sheetCanvas.toDataURL("image/png");
      loadedSpriteImage.src = spriteBase64;
      renderSpriteAnimFrame();
    }

    // Recortar Seleção / Auto Enquadramento
    document.getElementById("btn-crop-selection")?.addEventListener("click", () => {
      if (!sheetCanvas) return;
      saveUndoState();
      const ctx = sheetCanvas.getContext("2d");
      const imgData = ctx.getImageData(0, 0, sheetCanvas.width, sheetCanvas.height);
      const data = imgData.data;

      // Encontra a bounding box real dos pixels não-transparentes
      let minX = sheetCanvas.width, minY = sheetCanvas.height, maxX = 0, maxY = 0;
      for (let y = 0; y < sheetCanvas.height; y++) {
        for (let x = 0; x < sheetCanvas.width; x++) {
          const a = data[(y * sheetCanvas.width + x) * 4 + 3];
          if (a > 0) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }

      if (minX > maxX || minY > maxY) {
        customAlert("Nenhum pixel visível encontrado para recortar.");
        return;
      }

      const cropW = maxX - minX + 1;
      const cropH = maxY - minY + 1;

      // Recorta e centraliza em 128x192 (4x4 de 32x48)
      const croppedCanvas = document.createElement("canvas");
      croppedCanvas.width = cropW;
      croppedCanvas.height = cropH;
      const cCtx = croppedCanvas.getContext("2d");
      cCtx.drawImage(sheetCanvas, minX, minY, cropW, cropH, 0, 0, cropW, cropH);

      sheetCanvas.width = 128;
      sheetCanvas.height = 192;
      ctx.clearRect(0, 0, 128, 192);

      // Centraliza nas 4 colunas e 4 linhas
      const cellW = 32;
      const cellH = 48;
      const scale = Math.min((cellW - 4) / cropW, (cellH - 4) / cropH);
      const dw = Math.round(cropW * scale);
      const dh = Math.round(cropH * scale);

      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
          const posX = c * cellW + Math.round((cellW - dw) / 2);
          const posY = r * cellH + Math.round((cellH - dh) / 2);
          ctx.drawImage(croppedCanvas, 0, 0, cropW, cropH, posX, posY, dw, dh);
        }
      }

      syncEditedSheetToPreview();
      customAlert(`✂️ Recorte e centralização aplicados com sucesso! Dimensão: 128x192 px.`);
    });

    // =======================================================================
    // 5. REMOÇÃO DE FUNDO & CHROMA KEY
    // =======================================================================
    document.getElementById("btn-apply-chroma")?.addEventListener("click", () => {
      if (!sheetCanvas) return;
      saveUndoState();
      const ctx = sheetCanvas.getContext("2d");
      const imgData = ctx.getImageData(0, 0, sheetCanvas.width, sheetCanvas.height);
      const data = imgData.data;

      const targetHex = document.getElementById("chroma-target-color")?.value || "#ffffff";
      const targetR = parseInt(targetHex.slice(1, 3), 16);
      const targetG = parseInt(targetHex.slice(3, 5), 16);
      const targetB = parseInt(targetHex.slice(5, 7), 16);
      const tolPercent = parseInt(document.getElementById("chroma-tolerance")?.value || "25", 10);
      const tol = (tolPercent / 100) * 441.67;

      let cleared = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] === 0) continue;
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const dist = Math.sqrt((r - targetR) ** 2 + (g - targetG) ** 2 + (b - targetB) ** 2);
        if (dist <= tol) {
          data[i + 3] = 0;
          cleared++;
        }
      }
      ctx.putImageData(imgData, 0, 0);
      syncEditedSheetToPreview();
      customAlert(`✨ Limpeza concluída: ${cleared} pixels convertidos em transparência!`);
    });

    document.getElementById("btn-remove-checkerboard")?.addEventListener("click", () => {
      if (!sheetCanvas) return;
      saveUndoState();
      const ctx = sheetCanvas.getContext("2d");
      const imgData = ctx.getImageData(0, 0, sheetCanvas.width, sheetCanvas.height);
      const data = imgData.data;

      let cleared = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] === 0) continue;
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const isNeutral = Math.abs(r - g) < 14 && Math.abs(g - b) < 14 && Math.abs(r - b) < 14;
        if (isNeutral && (r >= 150 && r <= 255)) {
          data[i + 3] = 0;
          cleared++;
        }
      }
      ctx.putImageData(imgData, 0, 0);
      syncEditedSheetToPreview();
      customAlert(`🏁 ${cleared} pixels do falso quadriculado foram removidos!`);
    });

    // Botão Espelhar Horizontal (Flip H)
    document.getElementById("btn-flip-sprite-h")?.addEventListener("click", () => {
      if (!sheetCanvas) return;
      saveUndoState();
      const ctx = sheetCanvas.getContext("2d");
      const temp = document.createElement("canvas");
      temp.width = sheetCanvas.width;
      temp.height = sheetCanvas.height;
      const tCtx = temp.getContext("2d");
      tCtx.drawImage(sheetCanvas, 0, 0);

      ctx.clearRect(0, 0, sheetCanvas.width, sheetCanvas.height);
      ctx.save();
      ctx.scale(-1, 1);
      ctx.drawImage(temp, -sheetCanvas.width, 0);
      ctx.restore();

      syncEditedSheetToPreview();
    });

    // Botão Resetar Edições
    document.getElementById("btn-reset-sprite-edits")?.addEventListener("click", () => {
      renderSheetOnEditorCanvas();
      syncEditedSheetToPreview();
    });

    // Função de Redimensionamento do Sprite Carregado
    function resizeLoadedSpriteImage(w, h) {
      if (!sheetCanvas || !loadedSpriteImage.complete || !loadedSpriteImage.width) return;
      saveUndoState();
      const temp = document.createElement("canvas");
      temp.width = Math.max(16, Math.round(w));
      temp.height = Math.max(16, Math.round(h));
      const tCtx = temp.getContext("2d");
      tCtx.imageSmoothingEnabled = false;
      tCtx.drawImage(loadedSpriteImage, 0, 0, temp.width, temp.height);

      const newImg = new Image();
      newImg.crossOrigin = "anonymous";
      newImg.onload = () => {
        loadedSpriteImage = newImg;
        renderSheetOnEditorCanvas();
        syncEditedSheetToPreview();
      };
      newImg.src = temp.toDataURL("image/png");
    }

    // Presets Rápidos de Redimensionamento 1-Clique
    document.getElementById("btn-resize-preset-hero")?.addEventListener("click", () => {
      if (!loadedSpriteImage.width) {
        showToast("Carregue uma imagem ou selecione um sprite antes de aplicar o preset.", "warning");
        return;
      }
      resizeLoadedSpriteImage(128, 192);
      const sel = document.getElementById("sel-sprite-pattern");
      if (sel) sel.value = "4x4";
      const inpW = document.getElementById("inp-custom-sheet-w");
      if (inpW) inpW.value = 128;
      const inpH = document.getElementById("inp-custom-sheet-h");
      if (inpH) inpH.value = 192;
      showToast("📐 Preset Herói aplicado: 128x192 px (4x4 de 32x48 px)", "success");
    });

    document.getElementById("btn-resize-preset-vx")?.addEventListener("click", () => {
      if (!loadedSpriteImage.width) {
        showToast("Carregue uma imagem ou selecione um sprite antes de aplicar o preset.", "warning");
        return;
      }
      resizeLoadedSpriteImage(96, 128);
      const sel = document.getElementById("sel-sprite-pattern");
      if (sel) sel.value = "3x4";
      const inpW = document.getElementById("inp-custom-sheet-w");
      if (inpW) inpW.value = 96;
      const inpH = document.getElementById("inp-custom-sheet-h");
      if (inpH) inpH.value = 128;
      showToast("🎭 Preset RPG Maker VX Ace aplicado: 96x128 px (3x4 de 32x32 px)", "success");
    });

    document.getElementById("btn-resize-preset-monster")?.addEventListener("click", () => {
      if (!loadedSpriteImage.width) {
        showToast("Carregue uma imagem ou selecione um sprite antes de aplicar o preset.", "warning");
        return;
      }
      resizeLoadedSpriteImage(192, 256);
      const sel = document.getElementById("sel-sprite-pattern");
      if (sel) sel.value = "4x4";
      const inpW = document.getElementById("inp-custom-sheet-w");
      if (inpW) inpW.value = 192;
      const inpH = document.getElementById("inp-custom-sheet-h");
      if (inpH) inpH.value = 256;
      showToast("👹 Preset Monstro Médio aplicado: 192x256 px (4x4 de 48x64 px)", "success");
    });

    document.getElementById("btn-resize-preset-boss")?.addEventListener("click", () => {
      if (!loadedSpriteImage.width) {
        showToast("Carregue uma imagem ou selecione um sprite antes de aplicar o preset.", "warning");
        return;
      }
      resizeLoadedSpriteImage(256, 256);
      const sel = document.getElementById("sel-sprite-pattern");
      if (sel) sel.value = "4x4";
      const inpW = document.getElementById("inp-custom-sheet-w");
      if (inpW) inpW.value = 256;
      const inpH = document.getElementById("inp-custom-sheet-h");
      if (inpH) inpH.value = 256;
      showToast("👑 Preset World Boss aplicado: 256x256 px (4x4 de 64x64 px)", "success");
    });

    // Botões de Escala Relativa & Esticar
    document.getElementById("btn-scale-up-10")?.addEventListener("click", () => {
      if (!loadedSpriteImage.width) return;
      resizeLoadedSpriteImage(loadedSpriteImage.width * 1.1, loadedSpriteImage.height * 1.1);
    });
    document.getElementById("btn-scale-down-10")?.addEventListener("click", () => {
      if (!loadedSpriteImage.width) return;
      resizeLoadedSpriteImage(loadedSpriteImage.width * 0.9, loadedSpriteImage.height * 0.9);
    });
    document.getElementById("btn-stretch-w-up")?.addEventListener("click", () => {
      if (!loadedSpriteImage.width) return;
      resizeLoadedSpriteImage(loadedSpriteImage.width * 1.1, loadedSpriteImage.height);
    });
    document.getElementById("btn-stretch-w-down")?.addEventListener("click", () => {
      if (!loadedSpriteImage.width) return;
      resizeLoadedSpriteImage(loadedSpriteImage.width * 0.9, loadedSpriteImage.height);
    });
    document.getElementById("btn-stretch-h-up")?.addEventListener("click", () => {
      if (!loadedSpriteImage.height) return;
      resizeLoadedSpriteImage(loadedSpriteImage.width, loadedSpriteImage.height * 1.1);
    });
    document.getElementById("btn-stretch-h-down")?.addEventListener("click", () => {
      if (!loadedSpriteImage.height) return;
      resizeLoadedSpriteImage(loadedSpriteImage.width, loadedSpriteImage.height * 0.9);
    });

    // 2-B: Redimensionamento Manual & Auto-Enquadrar na Grade
    document.getElementById("btn-apply-manual-resize")?.addEventListener("click", () => {
      const w = parseInt(document.getElementById("inp-custom-sheet-w")?.value, 10);
      const h = parseInt(document.getElementById("inp-custom-sheet-h")?.value, 10);
      if (!w || !h || w <= 0 || h <= 0) {
        customAlert("Informe valores válidos em pixels para largura e altura.");
        return;
      }
      resizeLoadedSpriteImage(w, h);
    });

    document.getElementById("btn-auto-fit-cells")?.addEventListener("click", () => {
      // Auto-enquadra nos padrões 4x4 (128x192) ou 3x4 (96x128)
      const is3x4 = (loadedSpriteImage.width / 3 === loadedSpriteImage.height / 4) || loadedSpriteImage.width === 96;
      const targetW = is3x4 ? 96 : 128;
      const targetH = is3x4 ? 128 : 192;
      resizeLoadedSpriteImage(targetW, targetH);
      showToast(`Sprite auto-enquadrado perfeitamente para ${targetW}x${targetH} px (${is3x4 ? "3x4" : "4x4"})!`, "success");
    });

    // 2-A: Baixar Folha Transparente (.PNG)
    document.getElementById("btn-download-transparent-sheet")?.addEventListener("click", () => {
      if (!sheetCanvas) return;
      const key = document.getElementById("new-sprite-key")?.value.trim() || "sprite";
      const a = document.createElement("a");
      a.download = `${key}_transparente.png`;
      a.href = sheetCanvas.toDataURL("image/png");
      a.click();
      showToast("Download da folha transparente iniciado!", "info");
    });

    // 2-A: Baixar Template com Áreas Marcadas (.PNG)
    document.getElementById("btn-download-sprite-template")?.addEventListener("click", () => {
      const is3x4 = (loadedSpriteImage.width / 3 === loadedSpriteImage.height / 4) || loadedSpriteImage.width === 96;
      const cols = is3x4 ? 3 : 4;
      const rows = 4;
      const fw = is3x4 ? 32 : 32;
      const fh = is3x4 ? 32 : 48;
      const totalW = cols * fw;
      const totalH = rows * fh;

      const tCanvas = document.createElement("canvas");
      tCanvas.width = totalW;
      tCanvas.height = totalH;
      const tCtx = tCanvas.getContext("2d");

      tCtx.fillStyle = "rgba(18, 22, 28, 0.92)";
      tCtx.fillRect(0, 0, totalW, totalH);

      const dirNames = ["FRENTE (BAIXO)", "ESQ (ESQUERDA)", "DIR (DIREITA)", "COSTAS (CIMA)"];

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = c * fw;
          const y = r * fh;

          tCtx.strokeStyle = "rgba(236, 201, 75, 0.85)";
          tCtx.lineWidth = 1;
          tCtx.setLineDash([2, 2]);
          tCtx.strokeRect(x + 0.5, y + 0.5, fw - 1, fh - 1);
          tCtx.setLineDash([]);

          tCtx.fillStyle = "#cbd5e0";
          tCtx.font = "8px sans-serif";
          tCtx.textAlign = "center";
          tCtx.textBaseline = "middle";

          let stepLabel = `Passo ${c + 1}`;
          if (cols === 3 && c === 1) stepLabel = "Parado (Idle)";
          tCtx.fillText(stepLabel, x + fw / 2, y + fh / 2 - 5);

          tCtx.fillStyle = "#ecc94b";
          tCtx.font = "7px sans-serif";
          tCtx.fillText(dirNames[r] || `Linha ${r + 1}`, x + fw / 2, y + fh / 2 + 5);
        }
      }

      const a = document.createElement("a");
      a.download = `template_gabarito_${cols}x${rows}_${fw}x${fh}.png`;
      a.href = tCanvas.toDataURL("image/png");
      a.click();
      showToast(`Template gabarito (${cols}x${rows}) baixado!`, "info");
    });

    // Exportar / Salvar Sprite Tratado
    document.getElementById("btn-export-edited-sprite")?.addEventListener("click", async () => {
      const key = document.getElementById("new-sprite-key")?.value.trim();
      if (!key || !sheetCanvas) {
        customAlert("Defina uma chave de identificação do sprite.");
        return;
      }
      const dataUrl = sheetCanvas.toDataURL("image/png");
      const is3x4 = (sheetCanvas.width / 3 === sheetCanvas.height / 4) || sheetCanvas.width === 96;
      const cols = is3x4 ? 3 : 4;
      const rows = 4;
      const frame_w = Math.floor(sheetCanvas.width / cols);
      const frame_h = Math.floor(sheetCanvas.height / rows);
      const pattern = is3x4 ? "3x4" : "4x4";
      const scale = 1.0;
      const category = document.getElementById("new-sprite-category")?.value || "monster";

      try {
        const res = await fetch("/api/admin/sprites/upload", {
          method: "POST",
          headers: getHeaders(),
          body: JSON.stringify({ key, base64Data: dataUrl, cols, rows, frame_w, frame_h, pattern, scale, category })
        });
        const data = await res.json();
        if (data.ok) {
          showToast("✅ Sprite salvo e padronizado com sucesso no servidor!", "success");
          await loadSpritesLibrary();
        } else {
          showToast("Erro: " + data.error, "error");
        }
      } catch (err) {
        showToast("Falha ao salvar sprite: " + err.message, "error");
      }
    });

    // Salvar Sprite no Jogo (Upload Direto)
    document.getElementById("btn-save-uploaded-sprite")?.addEventListener("click", async () => {
      const key = document.getElementById("new-sprite-key")?.value.trim();
      if (!key || !spriteBase64) {
        customAlert("Informe a chave do sprite e selecione um arquivo.");
        return;
      }

      try {
        const res = await fetch("/api/admin/sprites/upload", {
          method: "POST",
          headers: getHeaders(),
          body: JSON.stringify({ key, base64Data: spriteBase64, frame_w: 32, frame_h: 48 })
        });
        const data = await res.json();
        if (data.ok) {
          customAlert("✅ " + data.message);
          await loadSpritesLibrary();
        } else {
          customAlert("Erro: " + data.error);
        }
      } catch (err) {
        customAlert("Falha no upload do sprite: " + err.message);
      }
    });
  }

  function handleSpriteFile(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
      spriteBase64 = e.target.result;
      loadedSpriteImage.src = spriteBase64;
      loadedSpriteImage.onload = () => {
        validateLoadedSprite();
        renderSheetOnEditorCanvas();
        startSpriteAnimLoop();
      };
    };
    reader.readAsDataURL(file);

    const nameWithoutExt = file.name.replace(/\.[^/.]+$/, "").toLowerCase();
    const keyInput = document.getElementById("new-sprite-key");
    if (keyInput) keyInput.value = nameWithoutExt.replace(/[^a-z0-9_]/g, "_");
  }

  let currentSpriteGridMode = "32";
  let spriteLibPage = 1;
  const spritesPerPage = 6;

  document.getElementById("btn-grid-32")?.addEventListener("click", () => {
    currentSpriteGridMode = "32";
    renderSheetOnEditorCanvas();
  });
  document.getElementById("btn-grid-48")?.addEventListener("click", () => {
    currentSpriteGridMode = "48";
    renderSheetOnEditorCanvas();
  });
  document.getElementById("btn-grid-off")?.addEventListener("click", () => {
    currentSpriteGridMode = "off";
    renderSheetOnEditorCanvas();
  });

  function renderSheetOnEditorCanvas() {
    const canvas = document.getElementById("sprite-editor-sheet-canvas");
    if (!canvas || !loadedSpriteImage.complete) return;
    canvas.width = loadedSpriteImage.width;
    canvas.height = loadedSpriteImage.height;
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(loadedSpriteImage, 0, 0);

    if (currentSpriteGridMode === "off") return;

    // Desenha linhas tracejadas das células
    const cellW = currentSpriteGridMode === "48" ? 48 : (canvas.width / 4);
    const cellH = currentSpriteGridMode === "48" ? 48 : (canvas.height / 4);
    ctx.strokeStyle = "rgba(236, 201, 75, 0.55)";
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 2]);
    for (let x = cellW; x < canvas.width; x += cellW) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, canvas.height); ctx.stroke();
    }
    for (let y = cellH; y < canvas.height; y += cellH) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(canvas.width, y); ctx.stroke();
    }
    ctx.setLineDash([]);
  }

  function validateLoadedSprite() {
    const w = loadedSpriteImage.width;
    const h = loadedSpriteImage.height;
    const valBox = document.getElementById("sprite-validation-box");
    const valText = document.getElementById("sprite-validation-text");
    const saveBtn = document.getElementById("btn-save-uploaded-sprite");

    const isStandard = w === 128 && h === 192;
    const is32x32 = w === 128 && h === 128;

    if (isStandard || is32x32) {
      if (valBox) {
        valBox.className = "validation-status-box valid";
        valText.innerText = `✅ Padrão Aceito: ${w}x${h} px (Grade 4x4, ${w / 4}x${h / 4} por frame)`;
      }
      if (saveBtn) saveBtn.disabled = false;
    } else {
      if (valBox) {
        valBox.className = "validation-status-box invalid";
        valText.innerText = `⚠️ Dimensão ${w}x${h} px. O recomendado é 128x192 px (Grade 4x4, 32x48).`;
      }
      if (saveBtn) saveBtn.disabled = false; // permite salvar mesmo assim
    }
  }

  function startSpriteAnimLoop() {
    if (spriteAnimTimer) clearInterval(spriteAnimTimer);
    spriteAnimFrame = 0;
    spriteAnimTimer = setInterval(() => {
      spriteAnimFrame = (spriteAnimFrame + 1) % 4;
      renderSpriteAnimFrame();
    }, 1000 / spriteAnimFps);
  }

  function restartSpriteAnimLoop() {
    if (loadedSpriteImage.src) startSpriteAnimLoop();
  }

  function renderSpriteAnimFrame() {
    const canvas = document.getElementById("sprite-anim-canvas");
    if (!canvas || !loadedSpriteImage.complete) return;
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const frameW = loadedSpriteImage.width / 4;
    const frameH = loadedSpriteImage.height / 4;

    const sx = spriteAnimFrame * frameW;
    const sy = spriteAnimDirection * frameH;

    const dx = (canvas.width - frameW) / 2;
    const dy = (canvas.height - frameH) / 2;

    ctx.drawImage(loadedSpriteImage, sx, sy, frameW, frameH, dx, dy, frameW, frameH);
  }

  function renderPaginatedSpriteLibrary() {
    const listContainer = document.getElementById("sprite-library-list");
    const indicator = document.getElementById("sprite-page-indicator");
    if (!listContainer) return;
    listContainer.innerHTML = "";

    const totalPages = Math.max(1, Math.ceil(ctx.state.spritesCache.length / spritesPerPage));
    if (spriteLibPage > totalPages) spriteLibPage = totalPages;
    if (spriteLibPage < 1) spriteLibPage = 1;
    if (indicator) indicator.innerText = `Pág ${spriteLibPage} / ${totalPages}`;

    const start = (spriteLibPage - 1) * spritesPerPage;
    const pageItems = ctx.state.spritesCache.slice(start, start + spritesPerPage);

    pageItems.forEach((s) => {
      const item = document.createElement("div");
      item.className = "sprite-list-card";
      item.style.cursor = "pointer";
      item.style.display = "flex";
      item.style.alignItems = "center";
      item.style.gap = "8px";
      item.style.padding = "6px 8px";
      item.innerHTML = `
        <div class="sprite-thumbnail-box" style="flex-shrink: 0;">
          <img src="${s.url}" alt="${s.key}" style="max-width: 32px; max-height: 48px; object-fit: contain;">
        </div>
        <div style="flex: 1; min-width: 0;">
          <div style="font-weight: 600; color: #fff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${s.key}</div>
          <div style="font-size: 10px; color: #cbd5e0;">
            <span style="background: #2b4c2f; color: #9ae6b4; padding: 1px 4px; border-radius: 2px; font-weight: bold;">${(s.pattern || (s.cols === 3 ? "3x4" : "4x4")).toUpperCase()}</span>
            <span style="color: #ecc94b; margin-left: 4px;">${s.frame_w || s.frameWidth || 32}x${s.frame_h || s.frameHeight || 48} px</span>
          </div>
        </div>
        <button type="button" class="btn-delete-sprite-card btn-micro" data-key="${s.key}" title="Excluir sprite do servidor" style="background: #4a2020; border: 1px solid #e53e3e; color: #fed7d7; padding: 3px 6px; border-radius: 3px; cursor: pointer; flex-shrink: 0;">
          🗑️
        </button>
      `;

      // Botão Excluir Sprite (1-A)
      const delBtn = item.querySelector(".btn-delete-sprite-card");
      delBtn?.addEventListener("click", async (e) => {
        e.stopPropagation();
        if (!await customConfirm(`Deseja realmente excluir o sprite '${s.key}'?\nEsta ação removerá o arquivo PNG/WEBP e os metadados do servidor.`)) return;
        try {
          const res = await fetch(`/api/admin/sprites/${encodeURIComponent(s.key)}`, {
            method: "DELETE",
            headers: getHeaders()
          });
          const data = await res.json();
          if (data.ok) {
            showToast(`Sprite '${s.key}' excluído com sucesso!`, "success");
            ctx.state.spritesCache = ctx.state.spritesCache.filter(item => item.key !== s.key);
            renderPaginatedSpriteLibrary();
          } else {
            showToast("Erro ao excluir: " + (data.error || "Erro desconhecido"), "error");
          }
        } catch (err) {
          showToast("Erro de rede ao excluir sprite: " + err.message, "error");
        }
      });
      item.addEventListener("click", () => {
        const keyInput = document.getElementById("new-sprite-key");
        if (keyInput) keyInput.value = s.key;
        loadedSpriteImage.crossOrigin = "anonymous";
        loadedSpriteImage.src = s.url;
        loadedSpriteImage.onload = () => {
          validateLoadedSprite();
          renderSheetOnEditorCanvas();
          startSpriteAnimLoop();
        };
      });
      listContainer.appendChild(item);
    });
  }

  document.getElementById("btn-sprite-prev")?.addEventListener("click", () => {
    if (spriteLibPage > 1) {
      spriteLibPage--;
      renderPaginatedSpriteLibrary();
    }
  });

  document.getElementById("btn-sprite-next")?.addEventListener("click", () => {
    const totalPages = Math.ceil(ctx.state.spritesCache.length / spritesPerPage);
    if (spriteLibPage < totalPages) {
      spriteLibPage++;
      renderPaginatedSpriteLibrary();
    }
  });

  async function loadSpritesLibrary() {
    try {
      const res = await fetch("/api/admin/sprites", { headers: getHeaders() });
      ctx.state.spritesCache = await res.json();
      const countBadge = document.getElementById("sprite-count-badge");
      if (countBadge) countBadge.innerText = String(ctx.state.spritesCache.length);

      // Atualiza dropdowns de sprites na tela
      document.querySelectorAll(".sprite-selector-dropdown").forEach((sel) => {
        const currentVal = sel.value;
        sel.innerHTML = `<option value="none">-- Sem Gráfico (Invisível) --</option>`;
        ctx.state.spritesCache.forEach((s) => {
          const opt = document.createElement("option");
          opt.value = s.key;
          const fw = s.frame_w || s.frameWidth || 48;
          const fh = s.frame_h || s.frameHeight || 48;
          opt.innerText = `${s.key} (${fw}x${fh})`;
          sel.appendChild(opt);
        });
        if (currentVal) sel.value = currentVal;
      });

      ctx.actions.populateNpcSpriteDropdown();
      renderPaginatedSpriteLibrary();
    } catch (err) {
      console.error("[Sprites] Erro ao carregar biblioteca:", err);
    }
  }


  return {
    setupSpriteImporter,
    loadSpritesLibrary,
    renderPaginatedSpriteLibrary
  };
}
