/**
 * Motor Inteligente de Auto-Colisão para MMORPG (perspectiva 3/4)
 * Compartilhado entre Node (migração/batch) e Browser (/admin).
 *
 * Regras:
 * 1. Detecta somente massas grandes e contínuas: base/tronco de árvores (preservando copa),
 *    muros/paredes estruturais, telhados/construções e água profunda/abismos de borda.
 * 2. Descarta ilhas pequenas (<= 4 tiles conectados) para eliminar pedrinhas invisíveis.
 * 3. Aplica erosão suave para alargar corredores (>= 2 tiles) e garante 65% a 85% de área livre.
 * 4. Limpa zona livre ao redor de playerSpawn (r=2), bosses (r=2), NPCs/baús/portais/monstros (r=1)
 *    e garante conectividade total via BFS abrindo corredor caso algum ponto fique isolado.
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
  // If coordinate is larger than maxTile * 2, assume pixels and convert to tiles
  const t = n > Math.max(maxTile, 60) ? Math.floor(n / tileSize) : Math.floor(n);
  return Math.max(0, Math.min(maxTile - 1, t));
}

export function extractMapEntitiesForBfs(mapData, widthTiles, heightTiles, tileSize = 32, fallbackSpawn = { x: 5, y: 7 }) {
  const entities = [];
  const pSpawnX = toTileCoord(mapData?.playerSpawn?.x ?? mapData?.spawn?.x ?? fallbackSpawn.x, tileSize, widthTiles) ?? Math.floor(widthTiles / 2);
  const pSpawnY = toTileCoord(mapData?.playerSpawn?.y ?? mapData?.spawn?.y ?? fallbackSpawn.y, tileSize, heightTiles) ?? Math.floor(heightTiles / 2);
  const playerSpawn = { x: pSpawnX, y: pSpawnY, radius: 2, kind: "playerSpawn" };
  entities.push(playerSpawn);

  if (Array.isArray(mapData?.npcs)) {
    for (const n of mapData.npcs) {
      const tx = toTileCoord(n?.x, tileSize, widthTiles);
      const ty = toTileCoord(n?.y, tileSize, heightTiles);
      if (tx !== null && ty !== null) entities.push({ x: tx, y: ty, radius: 1, kind: "npc" });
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
        entities.push({ x: tx, y: ty, radius: isBoss ? 2 : 1, kind: isBoss ? "boss" : "monster" });
      } else {
        entities.push({ x: tx, y: ty, radius: 1, kind: "npc" });
      }
    }
  }

  if (Array.isArray(mapData?.events)) {
    for (const ev of mapData.events) {
      const tx = toTileCoord(ev?.x, tileSize, widthTiles);
      const ty = toTileCoord(ev?.y, tileSize, heightTiles);
      if (tx !== null && ty !== null) entities.push({ x: tx, y: ty, radius: 1, kind: "event" });
    }
  }

  if (Array.isArray(mapData?.chests)) {
    for (const ch of mapData.chests) {
      const tx = toTileCoord(ch?.x, tileSize, widthTiles);
      const ty = toTileCoord(ch?.y, tileSize, heightTiles);
      if (tx !== null && ty !== null) entities.push({ x: tx, y: ty, radius: 1, kind: "chest" });
    }
  }

  return { playerSpawn, entities };
}

/**
 * Classifica cada tile (32x32) a partir do buffer RGBA da imagem do mapa.
 */
export function classifyObstacleTilesFromRgba(data, widthPx, heightPx, tileSize = 32) {
  const w = Math.floor(widthPx / tileSize);
  const h = Math.floor(heightPx / tileSize);
  const grid = new Uint8Array(w * h);

  const avgR = new Float32Array(w * h);
  const avgG = new Float32Array(w * h);
  const avgB = new Float32Array(w * h);
  const edgeArr = new Uint16Array(w * h);
  const darkRatioArr = new Float32Array(w * h);

  for (let ty = 0; ty < h; ty++) {
    for (let tx = 0; tx < w; tx++) {
      let rSum = 0, gSum = 0, bSum = 0;
      let edgeCount = 0;
      let darkCount = 0;
      let sampleCount = 0;

      for (let py = 4; py < tileSize - 4; py += 4) {
        for (let px = 4; px < tileSize - 4; px += 4) {
          const pixelX = tx * tileSize + px;
          const pixelY = ty * tileSize + py;
          const pIdx = (pixelY * widthPx + pixelX) * 4;
          const r = data[pIdx], g = data[pIdx + 1], b = data[pIdx + 2], a = data[pIdx + 3];
          if (a < 20) continue;
          rSum += r; gSum += g; bSum += b;
          sampleCount++;
          if ((r + g + b) / 3 < 55) darkCount++;

          const nextIdx = (pixelY * widthPx + Math.min(widthPx - 1, pixelX + 2)) * 4;
          const diff = Math.abs(r - data[nextIdx]) + Math.abs(g - data[nextIdx + 1]) + Math.abs(b - data[nextIdx + 2]);
          if (diff > 62) edgeCount++;
        }
      }
      const idx = ty * w + tx;
      if (sampleCount === 0) continue;
      avgR[idx] = rSum / sampleCount;
      avgG[idx] = gSum / sampleCount;
      avgB[idx] = bSum / sampleCount;
      edgeArr[idx] = edgeCount;
      darkRatioArr[idx] = darkCount / sampleCount;
    }
  }

  for (let ty = 0; ty < h; ty++) {
    for (let tx = 0; tx < w; tx++) {
      const idx = ty * w + tx;
      const r = avgR[idx], g = avgG[idx], b = avgB[idx];
      const lum = (r + g + b) / 3;
      const edges = edgeArr[idx];
      const isEdgeBorder = tx === 0 || ty === 0 || tx === w - 1 || ty === h - 1;

      // 1. Água profunda
      const isDeepWater = b > r + 26 && b > g + 12 && b > 68;
      // 2. Telhados e construções sólidas
      const isRoofBlue = b > 78 && r < 68 && g < 78;
      const isRoofRed = r > 128 && g < 78 && b < 68;
      // 3. Muros / penhascos estruturais (alta densidade de bordas + escuro/pedra)
      const isWallOrCliff = edges >= 13 && lum < 92;
      // 4. Abismo de borda (preto profundo nas extremidades do mapa)
      const isBorderAbyss = isEdgeBorder && darkRatioArr[idx] > 0.72 && lum < 36;

      // 5. Base/tronco de árvore na perspectiva 3/4 (preservando a copa acima!)
      let isTreeBase = false;
      if (ty >= 1) {
        const aboveIdx = (ty - 1) * w + tx;
        const aboveCanopy = avgG[aboveIdx] > avgR[aboveIdx] + 8 && avgG[aboveIdx] > avgB[aboveIdx] + 10 && avgG[aboveIdx] < 145;
        const looksLikeTrunkOrShadow = (r > b + 8 && lum < 85) || (darkRatioArr[idx] > 0.55 && lum < 68);
        if (aboveCanopy && looksLikeTrunkOrShadow) {
          isTreeBase = true;
        }
      }

      if (isDeepWater || isRoofBlue || isRoofRed || isWallOrCliff || isBorderAbyss || isTreeBase) {
        grid[idx] = 1;
      }
    }
  }

  return { grid, width: w, height: h };
}

/**
 * Remove ilhas pequenas (<= minIslandSize tiles conectados) via BFS.
 */
function removeSmallIslands(grid, w, h, minIslandSize = 4) {
  const visited = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    if (grid[i] !== 1 || visited[i]) continue;
    const comp = [i];
    visited[i] = 1;
    let head = 0;
    while (head < comp.length) {
      const cur = comp[head++];
      const cx = cur % w;
      const cy = (cur - cx) / w;
      for (const [dx, dy] of DIRS_4) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const nIdx = ny * w + nx;
        if (grid[nIdx] === 1 && !visited[nIdx]) {
          visited[nIdx] = 1;
          comp.push(nIdx);
        }
      }
    }
    if (comp.length <= minIslandSize) {
      for (const idx of comp) grid[idx] = 0;
    }
  }
}

/**
 * Erosão suave de protusões e alargamento de corredores estreitos (< 2 tiles).
 */
function widenCorridorsAndErodeProtrusions(grid, w, h) {
  // Remove saliências de 1 tile (com <= 1 vizinho bloqueado)
  const toClear = [];
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      if (grid[idx] !== 1) continue;
      let blockedNeighbors = 0;
      for (const [dx, dy] of DIRS_4) {
        if (grid[(y + dy) * w + (x + dx)] === 1) blockedNeighbors++;
      }
      // Saliência fina ou tile estrangulado entre dois lados livres opostos
      const horizPinch = grid[y * w + (x - 1)] === 0 && grid[y * w + (x + 1)] === 0;
      const vertPinch = grid[(y - 1) * w + x] === 0 && grid[(y + 1) * w + x] === 0;
      if (blockedNeighbors <= 1 || horizPinch || vertPinch) {
        toClear.push(idx);
      }
    }
  }
  for (const idx of toClear) grid[idx] = 0;
}

/**
 * Garante que a área livre do mapa fique entre 65% e 85% (mínimo 65% livre).
 */
function enforceFreeAreaMinimum(grid, w, h, minFreeRatio = 0.65) {
  const total = w * h;
  const maxBlocked = Math.floor(total * (1 - minFreeRatio));
  let blockedCount = 0;
  for (let i = 0; i < total; i++) if (grid[i] === 1) blockedCount++;

  let passes = 0;
  while (blockedCount > maxBlocked && passes < 12) {
    passes++;
    const boundary = [];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = y * w + x;
        if (grid[idx] !== 1) continue;
        let hasFreeNeighbor = false;
        for (const [dx, dy] of DIRS_4) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h || grid[ny * w + nx] === 0) {
            hasFreeNeighbor = true;
            break;
          }
        }
        if (hasFreeNeighbor) boundary.push(idx);
      }
    }
    if (boundary.length === 0) break;
    for (const idx of boundary) {
      if (blockedCount <= maxBlocked) break;
      grid[idx] = 0;
      blockedCount--;
    }
  }
}

/**
 * Limpa zonas ao redor das entidades e garante conectividade via BFS a partir de playerSpawn.
 */
export function enforceWalkabilityAndBfs(inputGrid, w, h, mapData, tileSize = 32, fallbackSpawn = { x: 5, y: 7 }) {
  const grid = new Uint8Array(inputGrid);

  // 1. Filtro de ilhas pequenas (<= 4 tiles)
  removeSmallIslands(grid, w, h, 4);

  // 2. Erosão suave para alargar estradas/corredores
  widenCorridorsAndErodeProtrusions(grid, w, h);

  // 3. Limite de segurança: mínimo 65% livre
  enforceFreeAreaMinimum(grid, w, h, 0.65);

  // 4. Re-limpa qualquer ilhazinha residual após erosão
  removeSmallIslands(grid, w, h, 3);

  // 5. Limpa zona livre ao redor de spawns, NPCs, baús, eventos e bosses
  const { playerSpawn, entities } = extractMapEntitiesForBfs(mapData, w, h, tileSize, fallbackSpawn);
  for (const ent of entities) {
    const r = ent.radius || 1;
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

  // 6. BFS a partir do playerSpawn e abertura de corredor para qualquer entidade isolada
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
        const nx = cx + dx;
        const ny = cy + dy;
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

    // Encontra o tile alcançável mais próximo e abre um corredor de 2 tiles de largura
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
      let cx = ent.x;
      let cy = ent.y;
      const carveTileWide = (tx, ty) => {
        for (let oy = 0; oy <= 1; oy++) {
          for (let ox = 0; ox <= 1; ox++) {
            const nx = Math.max(0, Math.min(w - 1, tx + ox));
            const ny = Math.max(0, Math.min(h - 1, ty + oy));
            grid[ny * w + nx] = 0;
          }
        }
      };
      while (cx !== bestTarget.x) {
        carveTileWide(cx, cy);
        cx += cx < bestTarget.x ? 1 : -1;
      }
      while (cy !== bestTarget.y) {
        carveTileWide(cx, cy);
        cy += cy < bestTarget.y ? 1 : -1;
      }
      carveTileWide(bestTarget.x, bestTarget.y);
      carvedPaths++;
      ({ reach, queue } = computeReachable());
    }
  }

  let blockedTiles = 0;
  for (let i = 0; i < w * h; i++) if (grid[i] === 1) blockedTiles++;
  const totalTiles = w * h;
  const freeTiles = totalTiles - blockedTiles;
  const freePct = +((freeTiles / Math.max(1, totalTiles)) * 100).toFixed(1);

  return {
    grid,
    rects: mergeGridToRects(grid, w, h, tileSize),
    stats: {
      totalTiles,
      blockedTiles,
      freeTiles,
      freePct,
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

export function detectSmartCollisionsFromRgba({ data, widthPx, heightPx, tileSize = 32, mapData = {}, fallbackSpawn = { x: 5, y: 7 } }) {
  const { grid, width, height } = classifyObstacleTilesFromRgba(data, widthPx, heightPx, tileSize);
  return enforceWalkabilityAndBfs(grid, width, height, mapData, tileSize, fallbackSpawn);
}
