/**
 * Motor Inteligente de Auto-Colisão Visual V2.1 (Conservador + Multi-Cluster + Gemini box_2d)
 * Compartilhado entre Node (backend/testes) e Browser (/admin).
 */

const DIRS_4 = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1]
];

const GROUND_REJECT_TERMS = [
  "floor", "stair", "step", "ground", "grass", "path", "road",
  "plaza", "courtyard", "pavement", "bridge", "moss", "snow",
  "escada", "degrau", "piso", "chao", "chão", "grama", "estrada",
  "caminho", "patio", "pátio", "calcamento", "calçamento", "laje", "ponte"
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

function percentile(sortedArr, p) {
  if (!sortedArr.length) return 0;
  const idx = Math.max(0, Math.min(sortedArr.length - 1, Math.floor(sortedArr.length * p)));
  return sortedArr[idx];
}

/**
 * Extrai métricas Sobel, darkMass (massa escura vertical/densa), RGB médio e variância por tile 32x32.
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
  const darkMass = new Float32Array(count);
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

          if (l < 52) darkPixels++;

          const lTL = lumAt(ix - 1, iy - 1), lT = lumAt(ix, iy - 1), lTR = lumAt(ix + 1, iy - 1);
          const lL  = lumAt(ix - 1, iy),                              lR  = lumAt(ix + 1, iy);
          const lBL = lumAt(ix - 1, iy + 1), lB = lumAt(ix, iy + 1), lBR = lumAt(ix + 1, iy + 1);
          const gx = (lTR + 2 * lR + lBR) - (lTL + 2 * lL + lBL);
          const gy = (lBL + 2 * lB + lBR) - (lTL + 2 * lT + lTR);
          if (Math.abs(gx) + Math.abs(gy) > 155) strongEdges++;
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
      darkMass[idx] = darkPixels / samples;
      textureVar[idx] = Math.sqrt(Math.max(0, (lSqSum / samples) - meanL * meanL));
    }
  }

  return { w, h, avgR, avgG, avgB, avgLum, edgeDensity, darkMass, textureVar };
}

/**
 * Classificação conservadora por múltiplos clusters de chão caminhável (evita travar escadas/lajes).
 */
export function classifyObstacleTilesFromRgba(data, widthPx, heightPx, tileSize = 32, mapData = {}, fallbackSpawn = { x: 5, y: 7 }, sensitivity = "standard") {
  const feat = computeTileFeaturesFromRgba(data, widthPx, heightPx, tileSize);
  const { w, h, avgR, avgG, avgB, avgLum, edgeDensity, darkMass, textureVar } = feat;
  const count = w * h;
  const grid = new Uint8Array(count);

  // 1. Múltiplos clusters de chão caminhável (playerSpawn, monstros, NPCs, baús, eventos)
  const { entities } = extractMapEntitiesForBfs(mapData, w, h, tileSize, fallbackSpawn);
  const sampleIdxs = new Set();
  for (const ent of entities) {
    sampleIdxs.add(ent.y * w + ent.x);
    if (ent.kind === "playerSpawn") {
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = ent.x + dx, ny = ent.y + dy;
          if (nx >= 0 && ny >= 0 && nx < w && ny < h) sampleIdxs.add(ny * w + nx);
        }
      }
    }
  }
  if (sampleIdxs.size < 4) {
    const cx = Math.floor(w / 2), cy = Math.floor(h / 2);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        sampleIdxs.add(Math.max(0, Math.min(h - 1, cy + dy)) * w + Math.max(0, Math.min(w - 1, cx + dx)));
      }
    }
  }

  // Mantém os 80% mais representativos de chão (evitando apenas pontos escuros extremos)
  const sortedSamples = Array.from(sampleIdxs).sort((a, b) => darkMass[a] - darkMass[b]);
  const groundClusters = sortedSamples
    .slice(0, Math.max(2, Math.ceil(sortedSamples.length * 0.8)))
    .map((i) => ({ r: avgR[i], g: avgG[i], b: avgB[i], lum: avgLum[i] }));

  // 2. Pontuação conservadora focada em darkMass + distância mínima aos clusters de chão
  // edgeDensity sozinho NÃO bloqueia escadas nem lajes de pedra!
  const scores = new Float32Array(count);
  const minGroundDist = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    let bestDist = Infinity;
    for (const c of groundClusters) {
      const dr = avgR[i] - c.r;
      const dg = avgG[i] - c.g;
      const db = avgB[i] - c.b;
      const d = Math.sqrt(dr * dr + dg * dg + db * db) / 255;
      if (d < bestDist) bestDist = d;
    }
    minGroundDist[i] = bestDist;

    // Escadas/lajes têm luminância uniforme próxima ao cluster -> darkMass baixo e bestDist baixo.
    // Árvores densas, telhados, muros sombrios e água profunda têm darkMass alto e/ou bestDist alto.
    const edgeSupport = Math.min(0.35, edgeDensity[i]) * (darkMass[i] > 0.14 ? 1.1 : 0.25);
    scores[i] = (darkMass[i] * 2.4) + (bestDist * 1.15) + edgeSupport + (Math.min(1, textureVar[i] / 60) * 0.2);
  }

  const sortedScores = Array.from(scores).sort((a, b) => a - b);
  const sensMap = {
    light:    { pct: 0.90, minScore: 0.72, minDark: 0.34, minWaterDiff: 28 },
    standard: { pct: 0.82, minScore: 0.56, minDark: 0.25, minWaterDiff: 24 },
    strict:   { pct: 0.72, minScore: 0.44, minDark: 0.17, minWaterDiff: 20 }
  };
  const cfg = sensMap[sensitivity] || sensMap.standard;
  const adaptiveThreshold = Math.max(cfg.minScore, Math.min(cfg.minScore * 1.65, percentile(sortedScores, cfg.pct)));

  for (let ty = 0; ty < h; ty++) {
    for (let tx = 0; tx < w; tx++) {
      const idx = ty * w + tx;
      const r = avgR[idx], g = avgG[idx], b = avgB[idx], lum = avgLum[idx];
      const isDeepWater = b > r + cfg.minWaterDiff && b > g + 10 && b > 68;
      const isRoofBlue = b > 80 && r < 66 && g < 76;
      const isRoofRed = r > 135 && g < 72 && b < 64;
      const isDenseDarkMass = darkMass[idx] >= cfg.minDark && (minGroundDist[idx] >= 0.10 || lum < 75);
      const isStructuralObstacle = scores[idx] >= adaptiveThreshold && (darkMass[idx] >= cfg.minDark * 0.65 || minGroundDist[idx] >= 0.24);
      const isBorderAbyss = (tx === 0 || ty === 0 || tx === w - 1 || ty === h - 1) && lum < 45 && darkMass[idx] > 0.50;

      if (isDeepWater || isRoofBlue || isRoofRed || isDenseDarkMass || isStructuralObstacle || isBorderAbyss) {
        grid[idx] = 1;
      }
    }
  }

  return { grid, width: w, height: h };
}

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

export function enforceWalkabilityAndBfs(inputGrid, w, h, mapData, tileSize = 32, fallbackSpawn = { x: 5, y: 7 }) {
  const grid = new Uint8Array(inputGrid);

  applyMorphologicalClosing(grid, w, h);
  removeIsolatedPebbles(grid, w, h, 2);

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

/**
 * Converte obstáculos box_2d [ymin, xmin, ymax, xmax] (0..1000) do Gemini com filtro anti-erro,
 * inset de 6px por lado e validação de spawns + BFS.
 */
export function convertGeminiBoxesToTilesAndValidate(obstacles, wPx, hPx, mapData = {}, tileSize = 32, fallbackSpawn = { x: 5, y: 7 }) {
  const cols = Math.floor(wPx / tileSize);
  const rows = Math.floor(hPx / tileSize);
  const grid = new Uint8Array(cols * rows);
  let rejectedCount = 0;

  for (const obs of Array.isArray(obstacles) ? obstacles : []) {
    const box = obs?.box_2d;
    if (!Array.isArray(box) || box.length !== 4) { rejectedCount++; continue; }

    const cat = String(obs?.category || "").toLowerCase();
    const lbl = String(obs?.label || "").toLowerCase();
    if (GROUND_REJECT_TERMS.some((term) => cat.includes(term) || lbl.includes(term))) {
      rejectedCount++;
      continue;
    }

    const [ymin, xmin, ymax, xmax] = box.map(Number);
    if (![ymin, xmin, ymax, xmax].every(Number.isFinite)) { rejectedCount++; continue; }

    const normArea = (Math.max(0, ymax - ymin) * Math.max(0, xmax - xmin)) / 1000000;
    if (normArea > 0.16 && cat !== "deep_water" && cat !== "cliff") {
      rejectedCount++;
      continue;
    }

    // Converte 0..1000 para pixels reais e aplica inset de 6px em cada lado
    const x1 = Math.max(0, Math.min(wPx - 1, (xmin / 1000) * wPx + 6));
    const y1 = Math.max(0, Math.min(hPx - 1, (ymin / 1000) * hPx + 6));
    const x2 = Math.max(x1 + 1, Math.min(wPx, (xmax / 1000) * wPx - 6));
    const y2 = Math.max(y1 + 1, Math.min(hPx, (ymax / 1000) * hPx - 6));

    const tx1 = Math.max(0, Math.min(cols - 1, Math.floor(x1 / tileSize)));
    const ty1 = Math.max(0, Math.min(rows - 1, Math.floor(y1 / tileSize)));
    const tx2 = Math.max(tx1, Math.min(cols - 1, Math.floor((x2 - 1) / tileSize)));
    const ty2 = Math.max(ty1, Math.min(rows - 1, Math.floor((y2 - 1) / tileSize)));

    for (let ty = ty1; ty <= ty2; ty++) {
      for (let tx = tx1; tx <= tx2; tx++) {
        grid[ty * cols + tx] = 1;
      }
    }
  }

  const res = enforceWalkabilityAndBfs(grid, cols, rows, mapData, tileSize, fallbackSpawn);
  return { ...res, rejectedCount };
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
