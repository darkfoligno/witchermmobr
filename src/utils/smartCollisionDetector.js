/**
 * Motor Inteligente de Auto-Colisão Visual V2 para Mapas 2D Ilustrados (perspectiva 3/4)
 * Compartilhado entre Node (backend/testes) e Browser (/admin).
 *
 * Pipeline V2:
 * 1. Amostragem adaptativa do chão caminhável (Ground Profiling) ao redor dos spawns/NPCs/eventos.
 * 2. Análise Sobel (edgeDensity), darkInkRatio (contornos/sombras), groundDist e textureVar por tile 32x32.
 * 3. Limiares adaptativos por percentis + sensibilidade ("light" | "standard" | "strict").
 * 4. Morfologia de RPG Maker: Closing 1-passo (sem erosão destrutiva!), remoção de pedrinhas isoladas (<= 2 tiles).
 * 5. Limpeza de segurança nos spawns/entidades + conectividade obrigatória via BFS + fusão em retângulos maximais.
 */

const DIRS_4 = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1]
];

function toTileCoord(val, tileSize = 32, maxTile = 0) {
  const n = Number(val);
  if (!Number.isFinite(n)) return null;
  const t = n > Math.max(maxTile, 60) ? Math.floor(n / tileSize) : Math.floor(n);
  return Math.max(0, Math.min(maxTile - 1, t));
}

export function extractMapEntitiesForBfs(mapData, widthTiles, heightTiles, tileSize = 32, fallbackSpawn = { x: 5, y: 7 }) {
  const entities = [];
  const pSpawnX = toTileCoord(mapData?.playerSpawn?.x ?? mapData?.spawn?.x ?? fallbackSpawn.x, tileSize, widthTiles) ?? Math.floor(widthTiles / 2);
  const pSpawnY = toTileCoord(mapData?.playerSpawn?.y ?? mapData?.spawn?.y ?? fallbackSpawn.y, tileSize, heightTiles) ?? Math.floor(heightTiles / 2);
  const playerSpawn = { x: pSpawnX, y: pSpawnY, radius: 1, kind: "playerSpawn" };
  entities.push(playerSpawn);

  if (Array.isArray(mapData?.npcs)) {
    for (const n of mapData.npcs) {
      const tx = toTileCoord(n?.x, tileSize, widthTiles);
      const ty = toTileCoord(n?.y, tileSize, heightTiles);
      if (tx !== null && ty !== null) entities.push({ x: tx, y: ty, radius: 0, kind: "npc" });
    }
  }

  if (Array.isArray(mapData?.spawns)) {
    for (const sp of mapData.spawns) {
      const tx = toTileCoord(sp?.x, tileSize, widthTiles);
      const ty = toTileCoord(sp?.y, tileSize, heightTiles);
      if (tx === null || ty === null) continue;
      if (sp.monsterId) {
        const isBoss = Boolean(
          sp.isBoss ||
          sp.tier === "boss" ||
          sp.tier === "world_boss" ||
          /boss|verdum|darko|lysandro|nargor|rainha|morkvarg|hym|gaunter|eredin|imlerith|caranthir|geels/i.test(String(sp.monsterId))
        );
        entities.push({ x: tx, y: ty, radius: isBoss ? 1 : 0, kind: isBoss ? "boss" : "monster" });
      } else {
        entities.push({ x: tx, y: ty, radius: 0, kind: "npc" });
      }
    }
  }

  if (Array.isArray(mapData?.events)) {
    for (const ev of mapData.events) {
      const tx = toTileCoord(ev?.x, tileSize, widthTiles);
      const ty = toTileCoord(ev?.y, tileSize, heightTiles);
      if (tx !== null && ty !== null) entities.push({ x: tx, y: ty, radius: 0, kind: "event" });
    }
  }

  if (Array.isArray(mapData?.chests)) {
    for (const ch of mapData.chests) {
      const tx = toTileCoord(ch?.x, tileSize, widthTiles);
      const ty = toTileCoord(ch?.y, tileSize, heightTiles);
      if (tx !== null && ty !== null) entities.push({ x: tx, y: ty, radius: 0, kind: "chest" });
    }
  }

  return { playerSpawn, entities };
}

function median(arr) {
  if (!arr.length) return 0;
  const sorted = [...arr].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function percentile(sortedArr, p) {
  if (!sortedArr.length) return 0;
  const idx = Math.max(0, Math.min(sortedArr.length - 1, Math.floor(sortedArr.length * p)));
  return sortedArr[idx];
}

/**
 * Extrai métricas Sobel, darkInkRatio, RGB médio e variância por tile 32x32.
 */
export function computeTileFeaturesFromRgba(data, widthPx, heightPx, tileSize = 32) {
  const w = Math.floor(widthPx / tileSize);
  const h = Math.floor(heightPx / tileSize);
  const count = w * h;

  const avgR = new Float32Array(count);
  const avgG = new Float32Array(count);
  const avgB = new Float32Array(count);
  const avgLum = new Float32Array(count);
  const edgeDensity = new Float32Array(count);
  const darkInkRatio = new Float32Array(count);
  const textureVar = new Float32Array(count);

  const lumAt = (px, py) => {
    const cx = Math.max(0, Math.min(widthPx - 1, px));
    const cy = Math.max(0, Math.min(heightPx - 1, py));
    const i = (cy * widthPx + cx) * 4;
    return 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
  };

  for (let ty = 0; ty < h; ty++) {
    for (let tx = 0; tx < w; tx++) {
      let rSum = 0, gSum = 0, bSum = 0, lSum = 0, lSqSum = 0;
      let strongEdges = 0;
      let darkPixels = 0;
      let samples = 0;

      const x0 = tx * tileSize;
      const y0 = ty * tileSize;

      for (let py = 2; py < tileSize - 2; py += 2) {
        for (let px = 2; px < tileSize - 2; px += 2) {
          const ix = x0 + px;
          const iy = y0 + py;
          const pIdx = (iy * widthPx + ix) * 4;
          const a = data[pIdx + 3];
          if (a < 20) continue;

          const r = data[pIdx], g = data[pIdx + 1], b = data[pIdx + 2];
          const l = 0.299 * r + 0.587 * g + 0.114 * b;
          rSum += r; gSum += g; bSum += b;
          lSum += l;
          lSqSum += l * l;
          samples++;

          if (l < 62) darkPixels++;

          // Gradiente Sobel 3x3 aproximado (passo 1px)
          const lTL = lumAt(ix - 1, iy - 1), lT = lumAt(ix, iy - 1), lTR = lumAt(ix + 1, iy - 1);
          const lL  = lumAt(ix - 1, iy),                              lR  = lumAt(ix + 1, iy);
          const lBL = lumAt(ix - 1, iy + 1), lB = lumAt(ix, iy + 1), lBR = lumAt(ix + 1, iy + 1);
          const gx = (lTR + 2 * lR + lBR) - (lTL + 2 * lL + lBL);
          const gy = (lBL + 2 * lB + lBR) - (lTL + 2 * lT + lTR);
          const mag = Math.abs(gx) + Math.abs(gy);
          if (mag > 145) strongEdges++;
        }
      }

      const idx = ty * w + tx;
      if (samples === 0) continue;
      avgR[idx] = rSum / samples;
      avgG[idx] = gSum / samples;
      avgB[idx] = bSum / samples;
      const meanL = lSum / samples;
      avgLum[idx] = meanL;
      edgeDensity[idx] = strongEdges / samples;
      darkInkRatio[idx] = darkPixels / samples;
      textureVar[idx] = Math.sqrt(Math.max(0, (lSqSum / samples) - meanL * meanL));
    }
  }

  return { w, h, avgR, avgG, avgB, avgLum, edgeDensity, darkInkRatio, textureVar };
}

/**
 * Classifica cada tile 32x32 usando Ground Profiling adaptativo + Sobel + Dark Ink + Sensibilidade.
 */
export function classifyObstacleTilesFromRgba(data, widthPx, heightPx, tileSize = 32, mapData = {}, fallbackSpawn = { x: 5, y: 7 }, sensitivity = "standard") {
  const feat = computeTileFeaturesFromRgba(data, widthPx, heightPx, tileSize);
  const { w, h, avgR, avgG, avgB, avgLum, edgeDensity, darkInkRatio, textureVar } = feat;
  const count = w * h;
  const grid = new Uint8Array(count);

  // 1. Amostragem adaptativa do chão caminhável ao redor dos spawns/entidades
  const { entities } = extractMapEntitiesForBfs(mapData, w, h, tileSize, fallbackSpawn);
  const sampleIdxs = new Set();
  for (const ent of entities) {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nx = ent.x + dx, ny = ent.y + dy;
        if (nx >= 0 && ny >= 0 && nx < w && ny < h) sampleIdxs.add(ny * w + nx);
      }
    }
  }
  // Fallback: inclui o miolo central se houver poucas entidades
  if (sampleIdxs.size < 6) {
    const cx = Math.floor(w / 2), cy = Math.floor(h / 2);
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        sampleIdxs.add(Math.max(0, Math.min(h - 1, cy + dy)) * w + Math.max(0, Math.min(w - 1, cx + dx)));
      }
    }
  }

  // Pega apenas os 65% tiles mais suaves dentre os amostrados para não contaminar com muros próximos
  const sampleList = Array.from(sampleIdxs).sort((a, b) => (edgeDensity[a] + darkInkRatio[a]) - (edgeDensity[b] + darkInkRatio[b]));
  const smoothSamples = sampleList.slice(0, Math.max(3, Math.ceil(sampleList.length * 0.65)));

  const groundR = median(smoothSamples.map((i) => avgR[i]));
  const groundG = median(smoothSamples.map((i) => avgG[i]));
  const groundB = median(smoothSamples.map((i) => avgB[i]));
  const groundEdge = median(smoothSamples.map((i) => edgeDensity[i]));
  const groundInk = median(smoothSamples.map((i) => darkInkRatio[i]));

  // 2. Pontuação composta de obstáculo por tile
  const scores = new Float32Array(count);
  const groundDistArr = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    const dr = avgR[i] - groundR;
    const dg = avgG[i] - groundG;
    const db = avgB[i] - groundB;
    const gDist = Math.sqrt(dr * dr + dg * dg + db * db) / 255;
    groundDistArr[i] = gDist;

    const edgeExcess = Math.max(0, edgeDensity[i] - groundEdge * 0.85);
    const inkExcess = Math.max(0, darkInkRatio[i] - groundInk * 0.85);
    const varNorm = Math.min(1, textureVar[i] / 55);

    // Peso forte para densidade de contorno/traço + tinta escura (muros, casas, ruínas, árvores) + distância do chão
    scores[i] = (edgeExcess * 2.2) + (inkExcess * 1.9) + (gDist * 0.85) + (varNorm * 0.35);
  }

  const sortedScores = Array.from(scores).sort((a, b) => a - b);
  const sensMap = {
    light:    { pct: 0.86, minScore: 0.78, minEdge: 0.30, minInk: 0.30 },
    standard: { pct: 0.75, minScore: 0.60, minEdge: 0.23, minInk: 0.22 },
    strict:   { pct: 0.62, minScore: 0.44, minEdge: 0.16, minInk: 0.15 }
  };
  const cfg = sensMap[sensitivity] || sensMap.standard;
  const adaptiveThreshold = Math.max(cfg.minScore * 0.85, Math.min(cfg.minScore * 1.65, percentile(sortedScores, cfg.pct)));

  for (let ty = 0; ty < h; ty++) {
    for (let tx = 0; tx < w; tx++) {
      const idx = ty * w + tx;
      const r = avgR[idx], g = avgG[idx], b = avgB[idx], lum = avgLum[idx];
      const isDeepWater = b > r + 24 && b > g + 10 && b > 68;
      const isRoofBlue = b > 78 && r < 68 && g < 78;
      const isRoofRed = r > 128 && g < 78 && b < 68;
      const isDarkWall = darkInkRatio[idx] >= Math.max(0.32, cfg.minInk * 1.45) && edgeDensity[idx] >= Math.max(0.24, cfg.minEdge * 1.15);
      const isDenseStructure = scores[idx] >= adaptiveThreshold && (edgeDensity[idx] >= cfg.minEdge || darkInkRatio[idx] >= cfg.minInk || groundDistArr[idx] >= 0.30);
      const isBorderAbyss = (tx === 0 || ty === 0 || tx === w - 1 || ty === h - 1) && lum < 45 && darkInkRatio[idx] > 0.55;

      if (isDeepWater || isRoofBlue || isRoofRed || isDarkWall || isDenseStructure || isBorderAbyss) {
        grid[idx] = 1;
      }
    }
  }

  return { grid, width: w, height: h };
}

/**
 * Fechamento morfológico leve (Closing 1 passo): preenche buracos internos de 1 tile
 * cercados por >= 3 vizinhos bloqueados (sem apagar muros finos).
 */
function applyMorphologicalClosing(grid, w, h) {
  const copy = new Uint8Array(grid);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      if (copy[idx] === 1) continue;
      let blocked = 0;
      for (const [dx, dy] of DIRS_4) {
        if (copy[(y + dy) * w + (x + dx)] === 1) blocked++;
      }
      if (blocked >= 3) grid[idx] = 1;
    }
  }
}

/**
 * Remove apenas "pedrinhas isoladas": componentes conexos <= 2 tiles que NÃO tocam a borda do mapa.
 * Preserva muros lineares contínuos (>= 3 tiles mesmo com 1 tile de espessura).
 */
function removeIsolatedPebbles(grid, w, h, maxPebbleSize = 2) {
  const visited = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    if (grid[i] !== 1 || visited[i]) continue;
    const comp = [i];
    visited[i] = 1;
    let touchesBorder = false;
    let head = 0;
    while (head < comp.length) {
      const cur = comp[head++];
      const cx = cur % w;
      const cy = (cur - cx) / w;
      if (cx === 0 || cy === 0 || cx === w - 1 || cy === h - 1) touchesBorder = true;
      for (const [dx, dy] of DIRS_4) {
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const nIdx = ny * w + nx;
        if (grid[nIdx] === 1 && !visited[nIdx]) {
          visited[nIdx] = 1;
          comp.push(nIdx);
        }
      }
    }
    if (!touchesBorder && comp.length <= maxPebbleSize) {
      for (const idx of comp) grid[idx] = 0;
    }
  }
}

/**
 * Morfologia RPG Maker + Limpeza de Spawns + BFS de conectividade obrigatória.
 */
export function enforceWalkabilityAndBfs(inputGrid, w, h, mapData, tileSize = 32, fallbackSpawn = { x: 5, y: 7 }) {
  const grid = new Uint8Array(inputGrid);

  // 1. Fechamento morfológico (torna casas/telhados/matas sólidos sem apagar muros de 1 tile)
  applyMorphologicalClosing(grid, w, h);

  // 2. Remove apenas pedrinhas isoladas (<= 2 tiles longe da borda)
  removeIsolatedPebbles(grid, w, h, 2);

  // 3. Limpa tiles de playerSpawn, NPCs, monstros, baús e eventos
  const { playerSpawn, entities } = extractMapEntitiesForBfs(mapData, w, h, tileSize, fallbackSpawn);
  for (const ent of entities) {
    const r = ent.radius || 0;
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const nx = ent.x + dx;
        const ny = ent.y + dy;
        if (nx >= 0 && ny >= 0 && nx < w && ny < h) {
          grid[ny * w + nx] = 0;
        }
      }
    }
  }

  // 4. BFS a partir do playerSpawn e abertura do menor corredor apenas se algum ponto ficar isolado
  const computeReachable = () => {
    const reach = new Uint8Array(w * h);
    const startIdx = playerSpawn.y * w + playerSpawn.x;
    grid[startIdx] = 0;
    reach[startIdx] = 1;
    const queue = [startIdx];
    let head = 0;
    while (head < queue.length) {
      const cur = queue[head++];
      const cx = cur % w;
      const cy = (cur - cx) / w;
      for (const [dx, dy] of DIRS_4) {
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const nIdx = ny * w + nx;
        if (grid[nIdx] === 0 && !reach[nIdx]) {
          reach[nIdx] = 1;
          queue.push(nIdx);
        }
      }
    }
    return { reach, queue };
  };

  let { reach, queue } = computeReachable();
  let carvedPaths = 0;

  for (const ent of entities) {
    const eIdx = ent.y * w + ent.x;
    if (reach[eIdx]) continue;

    let bestTarget = null;
    let bestDist = Infinity;
    for (const rIdx of queue) {
      const rx = rIdx % w;
      const ry = (rIdx - rx) / w;
      const dist = Math.abs(rx - ent.x) + Math.abs(ry - ent.y);
      if (dist < bestDist) {
        bestDist = dist;
        bestTarget = { x: rx, y: ry };
      }
    }

    if (bestTarget) {
      let cx = ent.x, cy = ent.y;
      while (cx !== bestTarget.x) {
        grid[cy * w + cx] = 0;
        cx += cx < bestTarget.x ? 1 : -1;
      }
      while (cy !== bestTarget.y) {
        grid[cy * w + cx] = 0;
        cy += cy < bestTarget.y ? 1 : -1;
      }
      grid[bestTarget.y * w + bestTarget.x] = 0;
      carvedPaths++;
      ({ reach, queue } = computeReachable());
    }
  }

  let blockedTiles = 0;
  for (let i = 0; i < w * h; i++) if (grid[i] === 1) blockedTiles++;
  const totalTiles = w * h;
  const freeTiles = totalTiles - blockedTiles;
  const freePct = +((freeTiles / Math.max(1, totalTiles)) * 100).toFixed(1);
  const blockedPct = +(100 - freePct).toFixed(1);

  return {
    grid,
    rects: mergeGridToRects(grid, w, h, tileSize),
    stats: {
      totalTiles,
      blockedTiles,
      freeTiles,
      freePct,
      blockedPct,
      entitiesChecked: entities.length,
      carvedPaths,
      allConnected: true
    }
  };
}

export function mergeGridToRects(grid, w, h, tileSize = 32) {
  const visited = new Uint8Array(w * h);
  const rects = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (grid[y * w + x] !== 1 || visited[y * w + x]) continue;
      let rw = 1;
      while (x + rw < w && grid[y * w + (x + rw)] === 1 && !visited[y * w + (x + rw)]) rw++;
      let rh = 1;
      outer: while (y + rh < h) {
        for (let dx = 0; dx < rw; dx++) {
          if (grid[(y + rh) * w + (x + dx)] !== 1 || visited[(y + rh) * w + (x + dx)]) break outer;
        }
        rh++;
      }
      for (let dy = 0; dy < rh; dy++) {
        for (let dx = 0; dx < rw; dx++) visited[(y + dy) * w + (x + dx)] = 1;
      }
      rects.push({ x: x * tileSize, y: y * tileSize, w: rw * tileSize, h: rh * tileSize, type: "auto_detected_rect" });
    }
  }
  return rects;
}

export function validateAndMergeAiRects(aiRects, w, h, mapData = {}, tileSize = 32, fallbackSpawn = { x: 5, y: 7 }) {
  const grid = new Uint8Array(w * h);
  for (const r of Array.isArray(aiRects) ? aiRects : []) {
    const rx = Math.max(0, Math.min(w - 1, Math.floor(Number(r?.x || 0))));
    const ry = Math.max(0, Math.min(h - 1, Math.floor(Number(r?.y || 0))));
    const rw = Math.max(1, Math.min(w - rx, Math.ceil(Number(r?.w || 1))));
    const rh = Math.max(1, Math.min(h - ry, Math.ceil(Number(r?.h || 1))));
    for (let dy = 0; dy < rh; dy++) {
      for (let dx = 0; dx < rw; dx++) {
        grid[(ry + dy) * w + (rx + dx)] = 1;
      }
    }
  }
  return enforceWalkabilityAndBfs(grid, w, h, mapData, tileSize, fallbackSpawn);
}

export function detectSmartCollisionsFromRgba({ data, widthPx, heightPx, tileSize = 32, mapData = {}, fallbackSpawn = { x: 5, y: 7 }, sensitivity = "standard" }) {
  const { grid, width, height } = classifyObstacleTilesFromRgba(data, widthPx, heightPx, tileSize, mapData, fallbackSpawn, sensitivity);
  return enforceWalkabilityAndBfs(grid, width, height, mapData, tileSize, fallbackSpawn);
}
