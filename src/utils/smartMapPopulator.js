import fs from "node:fs";
import path from "node:path";

const DIRS_4 = [
  [1, 0, "right"],
  [-1, 0, "left"],
  [0, 1, "down"],
  [0, -1, "up"]
];

const DIRS_8 = [
  [1, 0], [-1, 0], [0, 1], [0, -1],
  [1, 1], [1, -1], [-1, 1], [-1, -1]
];

function toTile(val, tileSize = 32, maxTile = 43) {
  const n = Number(val);
  if (!Number.isFinite(n)) return null;
  const t = n > Math.max(maxTile, 60) ? Math.floor(n / tileSize) : Math.floor(n);
  return Math.max(0, Math.min(maxTile - 1, t));
}

export function buildCollisionAndEntityMasks(mapData, w, h, tileSize = 32) {
  const blocked = new Uint8Array(w * h);
  const occupied = new Uint8Array(w * h);

  const collisions = Array.isArray(mapData?.collisions) ? mapData.collisions : [];
  for (const c of collisions) {
    if (!c) continue;
    const x = Number(c.x || 0);
    const y = Number(c.y || 0);
    const cw = Number(c.w !== undefined ? c.w : (c.width || tileSize));
    const ch = Number(c.h !== undefined ? c.h : (c.height || tileSize));
    const tx0 = Math.max(0, Math.floor(x / tileSize));
    const ty0 = Math.max(0, Math.floor(y / tileSize));
    const tx1 = Math.min(w - 1, Math.floor((x + Math.max(1, cw) - 1) / tileSize));
    const ty1 = Math.min(h - 1, Math.floor((y + Math.max(1, ch) - 1) / tileSize));
    for (let ty = ty0; ty <= ty1; ty++) {
      for (let tx = tx0; tx <= tx1; tx++) {
        blocked[ty * w + tx] = 1;
      }
    }
  }

  const legacyCol = mapData?.layers?.collision;
  if (Array.isArray(legacyCol)) {
    for (let ty = 0; ty < Math.min(h, legacyCol.length); ty++) {
      const row = legacyCol[ty];
      if (!Array.isArray(row)) continue;
      for (let tx = 0; tx < Math.min(w, row.length); tx++) {
        if (row[tx]) blocked[ty * w + tx] = 1;
      }
    }
  }

  const markEntity = (tx, ty) => {
    if (tx !== null && ty !== null && tx >= 0 && tx < w && ty >= 0 && ty < h) {
      occupied[ty * w + tx] = 1;
    }
  };
  for (const sp of mapData?.spawns || []) {
    markEntity(toTile(sp?.x, tileSize, w), toTile(sp?.y, tileSize, h));
  }
  for (const n of mapData?.npcs || []) {
    markEntity(toTile(n?.x, tileSize, w), toTile(n?.y, tileSize, h));
  }
  for (const ev of mapData?.events || []) {
    const ex = toTile(ev?.x, tileSize, w);
    const ey = toTile(ev?.y, tileSize, h);
    const ew = Math.max(1, Math.min(10, Number(ev?.width || 1)));
    const eh = Math.max(1, Math.min(10, Number(ev?.height || 1)));
    if (ex !== null && ey !== null) {
      for (let dy = 0; dy < eh; dy++) {
        for (let dx = 0; dx < ew; dx++) markEntity(ex + dx, ey + dy);
      }
    }
  }

  const rawSx = toTile(mapData?.playerSpawn?.x ?? mapData?.spawn?.x ?? Math.floor(w / 2), tileSize, w) ?? Math.floor(w / 2);
  const rawSy = toTile(mapData?.playerSpawn?.y ?? mapData?.spawn?.y ?? Math.floor(h / 2), tileSize, h) ?? Math.floor(h / 2);

  return { blocked, occupied, spawnTile: { x: rawSx, y: rawSy } };
}

export function computeReachableBfs(blocked, w, h, spawnTile) {
  let startX = Math.max(0, Math.min(w - 1, spawnTile.x));
  let startY = Math.max(0, Math.min(h - 1, spawnTile.y));

  // Se spawn estiver bloqueado, acha o tile livre mais próximo via BFS radial
  if (blocked[startY * w + startX]) {
    const visitedInit = new Uint8Array(w * h);
    const q = [[startX, startY]];
    visitedInit[startY * w + startX] = 1;
    let found = false;
    for (let head = 0; head < q.length && !found; head++) {
      const [cx, cy] = q[head];
      for (const [dx, dy] of DIRS_4) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
        const nIdx = ny * w + nx;
        if (visitedInit[nIdx]) continue;
        visitedInit[nIdx] = 1;
        if (!blocked[nIdx]) {
          startX = nx;
          startY = ny;
          found = true;
          break;
        }
        q.push([nx, ny]);
      }
    }
  }

  const reachable = new Set();
  if (blocked[startY * w + startX]) {
    return { seedTile: { x: startX, y: startY }, reachable };
  }

  const queue = [[startX, startY]];
  reachable.add(startY * w + startX);
  for (let head = 0; head < queue.length; head++) {
    const [cx, cy] = queue[head];
    for (const [dx, dy] of DIRS_4) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
      const nIdx = ny * w + nx;
      if (blocked[nIdx] || reachable.has(nIdx)) continue;
      reachable.add(nIdx);
      queue.push([nx, ny]);
    }
  }

  return { seedTile: { x: startX, y: startY }, reachable };
}

function countFreeNeighbors8(blocked, w, h, tx, ty) {
  let free = 0;
  for (const [dx, dy] of DIRS_8) {
    const nx = tx + dx;
    const ny = ty + dy;
    if (nx >= 0 && nx < w && ny >= 0 && ny < h && !blocked[ny * w + nx]) {
      free++;
    }
  }
  return free;
}

export function generateCompactSafeZone(blocked, occupied, reachable, w, h, seedTile, targetCount = 18) {
  if (reachable.size === 0) return [];

  // Escolhe o núcleo próximo ao spawn (até 3 tiles) com mais espaço aberto ao redor
  let coreX = seedTile.x;
  let coreY = seedTile.y;
  let bestScore = -1;
  for (let dy = -3; dy <= 3; dy++) {
    for (let dx = -3; dx <= 3; dx++) {
      const tx = seedTile.x + dx;
      const ty = seedTile.y + dy;
      if (tx < 1 || tx >= w - 1 || ty < 1 || ty >= h - 1) continue;
      const idx = ty * w + tx;
      if (!reachable.has(idx) || blocked[idx] || occupied[idx]) continue;
      const freeN = countFreeNeighbors8(blocked, w, h, tx, ty);
      const score = freeN * 10 - Math.hypot(dx, dy);
      if (score > bestScore) {
        bestScore = score;
        coreX = tx;
        coreY = ty;
      }
    }
  }

  const chosen = [];
  const chosenSet = new Set();
  const frontier = new Set([coreY * w + coreX]);

  while (chosen.length < targetCount && frontier.size > 0) {
    let bestIdx = -1;
    let bestFit = -Infinity;
    for (const idx of frontier) {
      const tx = idx % w;
      const ty = Math.floor(idx / w);
      const freeN = countFreeNeighbors8(blocked, w, h, tx, ty);
      const adjChosen = DIRS_4.reduce((acc, [dx, dy]) => {
        const nx = tx + dx;
        const ny = ty + dy;
        return acc + ((nx >= 0 && nx < w && ny >= 0 && ny < h && chosenSet.has(ny * w + nx)) ? 1 : 0);
      }, 0);
      const dist = Math.hypot(tx - coreX, ty - coreY);
      const fit = adjChosen * 4 + freeN * 0.5 - dist * 2.5;
      if (fit > bestFit) {
        bestFit = fit;
        bestIdx = idx;
      }
    }
    if (bestIdx < 0) break;
    frontier.delete(bestIdx);
    chosenSet.add(bestIdx);
    const cx = bestIdx % w;
    const cy = Math.floor(bestIdx / w);
    chosen.push({
      id: `sz_${cx}_${cy}`,
      name: `Safe (${cx},${cy})`,
      shape: "tile",
      tileX: cx,
      tileY: cy,
      x: cx * 32,
      y: cy * 32,
      width: 32,
      height: 32
    });

    for (const [dx, dy] of DIRS_4) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 1 || nx >= w - 1 || ny < 1 || ny >= h - 1) continue;
      const nIdx = ny * w + nx;
      if (chosenSet.has(nIdx) || blocked[nIdx] || occupied[nIdx] || !reachable.has(nIdx)) continue;
      frontier.add(nIdx);
    }
  }

  return chosen;
}

export function generateChestZones(blocked, occupied, reachable, safeZoneTiles, w, h, desiredCount = 4) {
  const safeSet = new Set(safeZoneTiles.map((s) => Number(s.tileY) * w + Number(s.tileX)));
  let safeCx = Math.floor(w / 2);
  let safeCy = Math.floor(h / 2);
  if (safeZoneTiles.length > 0) {
    safeCx = safeZoneTiles.reduce((a, s) => a + Number(s.tileX), 0) / safeZoneTiles.length;
    safeCy = safeZoneTiles.reduce((a, s) => a + Number(s.tileY), 0) / safeZoneTiles.length;
  }

  const collectCandidates = (minFree8) => {
    const out = [];
    for (const idx of reachable) {
      if (safeSet.has(idx) || blocked[idx] || occupied[idx]) continue;
      const tx = idx % w;
      const ty = Math.floor(idx / w);
      if (tx < 1 || tx >= w - 1 || ty < 1 || ty >= h - 1) continue;
      if (Math.hypot(tx - safeCx, ty - safeCy) < 6) continue;
      if (countFreeNeighbors8(blocked, w, h, tx, ty) >= minFree8) {
        out.push({ tx, ty, distSafe: Math.hypot(tx - safeCx, ty - safeCy) });
      }
    }
    return out;
  };

  let candidates = collectCandidates(8);
  if (candidates.length < 3) {
    candidates = collectCandidates(4);
  }
  if (candidates.length === 0) return [];

  // Farthest-Point Sampling (FPS)
  candidates.sort((a, b) => b.distSafe - a.distSafe);
  const picked = [candidates[0]];

  while (picked.length < desiredCount) {
    let bestCand = null;
    let bestMinDist = -1;
    for (const c of candidates) {
      const minD = picked.reduce((m, p) => Math.min(m, Math.hypot(c.tx - p.tx, c.ty - p.ty)), Infinity);
      if (minD >= 8 && minD > bestMinDist) {
        bestMinDist = minD;
        bestCand = c;
      }
    }
    if (!bestCand) break;
    picked.push(bestCand);
  }

  return picked.map((p) => ({
    id: `cz_${p.tx}_${p.ty}`,
    name: `Baús (${p.tx},${p.ty})`,
    shape: "tile",
    tileX: p.tx,
    tileY: p.ty,
    x: p.tx * 32,
    y: p.ty * 32,
    width: 32,
    height: 32
  }));
}

async function detectWaterAndRocksWithGemini(imgFilePath, wPx, hPx, apiKey) {
  if (!apiKey || !imgFilePath || !fs.existsSync(imgFilePath)) {
    return { water_bodies: [], rocks: [], usedGemini: false };
  }

  const mimeType = imgFilePath.toLowerCase().endsWith(".webp") ? "image/webp" : "image/png";
  const base64Data = fs.readFileSync(imgFilePath).toString("base64");

  const prompt = [
    `Você é um level designer especialista em mapas RPG 2D Top-Down 3/4 (${wPx}x${hPx} px).`,
    `Analise esta imagem LIMPA e detecte EXCLUSIVAMENTE dois tipos de elementos usando box_2d: [ymin, xmin, ymax, xmax] normalizado de 0 a 1000:`,
    `1. "water_bodies": APENAS corpos d'água reais (rio, lago, mar, costa, lagoa). NUNCA marque céu, neve, gelo sólido, piso azulado ou poças minúsculas.`,
    `2. "rocks": APENAS rochas, pedregulhos grandes e paredões rochosos mineráveis ("rock_boulder" ou "rock_outcrop"). PROIBIDO marcar pisos de pedra, lajes, calçamentos, escadas, muros de castelo, paredes de tijolo, casas ou árvores.`,
    `Se o mapa não tiver água ou não tiver rochas mineráveis, retorne array vazio [].`,
    `Retorne JSON estrito: {"water_bodies":[{"box_2d":[ymin,xmin,ymax,xmax],"label":"..."}],"rocks":[{"box_2d":[ymin,xmin,ymax,xmax],"category":"rock_boulder|rock_outcrop","label":"..."}]}`
  ].join("\n");

  const gemModels = ["gemini-3.5-flash-lite", "gemini-2.5-flash", "gemini-2.0-flash"];
  for (const modelName of gemModels) {
    try {
      const gemUrl = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(gemUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{
            parts: [
              { text: prompt },
              { inline_data: { mime_type: mimeType, data: base64Data } }
            ]
          }],
          generationConfig: { responseMimeType: "application/json", temperature: 0.1 }
        })
      });
      if (!res.ok) continue;
      const json = await res.json();
      const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
      const parsed = JSON.parse(rawText);
      return {
        water_bodies: Array.isArray(parsed?.water_bodies) ? parsed.water_bodies : [],
        rocks: Array.isArray(parsed?.rocks) ? parsed.rocks : [],
        usedGemini: true
      };
    } catch {
      // tenta próximo modelo ou fallback
    }
  }
  return { water_bodies: [], rocks: [], usedGemini: false };
}

function extractFishingSpotsFromBoxes(waterBoxes, blocked, reachable, w, h, wPx, hPx, maxSpots = 5) {
  if (!Array.isArray(waterBoxes) || waterBoxes.length === 0) return [];
  const waterMask = new Uint8Array(w * h);

  for (const wb of waterBoxes) {
    const b = wb?.box_2d;
    if (!Array.isArray(b) || b.length !== 4) continue;
    const [ymin, xmin, ymax, xmax] = b.map(Number);
    if (![ymin, xmin, ymax, xmax].every(Number.isFinite)) continue;
    const tx0 = Math.max(0, Math.floor(((xmin / 1000) * wPx) / 32));
    const ty0 = Math.max(0, Math.floor(((ymin / 1000) * hPx) / 32));
    const tx1 = Math.min(w - 1, Math.floor(((xmax / 1000) * wPx) / 32));
    const ty1 = Math.min(h - 1, Math.floor(((ymax / 1000) * hPx) / 32));
    if (tx1 - tx0 < 1 && ty1 - ty0 < 1) continue; // ignora poças minúsculas
    for (let ty = ty0; ty <= ty1; ty++) {
      for (let tx = tx0; tx <= tx1; tx++) {
        waterMask[ty * w + tx] = 1;
      }
    }
  }

  // Filtra EXATAMENTE o 1º tile de água na borda com pelo menos 1 vizinho ortogonal caminhável & alcançável (BFS)
  const edgeCandidates = [];
  for (let ty = 0; ty < h; ty++) {
    for (let tx = 0; tx < w; tx++) {
      if (!waterMask[ty * w + tx]) continue;
      let landDir = null;
      for (const [dx, dy, dirName] of DIRS_4) {
        const nx = tx + dx;
        const ny = ty + dy;
        if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
        const nIdx = ny * w + nx;
        if (!waterMask[nIdx] && !blocked[nIdx] && reachable.has(nIdx)) {
          landDir = dirName;
          break;
        }
      }
      if (landDir) {
        edgeCandidates.push({ tx, ty, direction: landDir });
      }
    }
  }

  const picked = [];
  for (const cand of edgeCandidates) {
    if (picked.length >= maxSpots) break;
    if (picked.every((p) => Math.hypot(cand.tx - p.tx, cand.ty - p.ty) >= 4)) {
      picked.push(cand);
    }
  }

  return picked.map((p, i) => ({
    id: `fish_ai_${p.tx}_${p.ty}_${i + 1}`,
    x: p.tx * 32 + 16,
    y: p.ty * 32 + 16,
    px: p.tx * 32 + 16,
    py: p.ty * 32 + 16,
    direction: p.direction
  }));
}

function extractMiningNodesFromBoxes(rockBoxes, blocked, reachable, w, h, wPx, hPx, maxNodes = 6) {
  if (!Array.isArray(rockBoxes) || rockBoxes.length === 0) return [];
  const picked = [];

  for (const rk of rockBoxes) {
    if (picked.length >= maxNodes) break;
    const b = rk?.box_2d;
    if (!Array.isArray(b) || b.length !== 4) continue;
    const [ymin, xmin, ymax, xmax] = b.map(Number);
    if (![ymin, xmin, ymax, xmax].every(Number.isFinite)) continue;

    const tx0 = Math.max(0, Math.floor(((xmin / 1000) * wPx) / 32));
    const ty0 = Math.max(0, Math.floor(((ymin / 1000) * hPx) / 32));
    const tx1 = Math.min(w - 1, Math.floor(((xmax / 1000) * wPx) / 32));
    const ty1 = Math.min(h - 1, Math.floor(((ymax / 1000) * hPx) / 32));

    // Escolhe EXATAMENTE 1 tile da rocha mais próximo de um tile caminhável ortogonal alcançável (BFS)
    let bestTile = null;
    let bestScore = -Infinity;
    const centerTx = (tx0 + tx1) / 2;
    const centerTy = (ty0 + ty1) / 2;

    for (let ty = ty0; ty <= ty1; ty++) {
      for (let tx = tx0; tx <= tx1; tx++) {
        let hasWalkableAdj = false;
        for (const [dx, dy] of DIRS_4) {
          const nx = tx + dx;
          const ny = ty + dy;
          if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
          const nIdx = ny * w + nx;
          if (!blocked[nIdx] && reachable.has(nIdx)) {
            hasWalkableAdj = true;
            break;
          }
        }
        if (!hasWalkableAdj) continue;
        const score = -Math.hypot(tx - centerTx, ty - centerTy);
        if (score > bestScore) {
          bestScore = score;
          bestTile = { tx, ty };
        }
      }
    }

    if (!bestTile) continue;
    if (picked.every((p) => Math.hypot(bestTile.tx - p.tx, bestTile.ty - p.ty) >= 4)) {
      picked.push(bestTile);
    }
  }

  return picked.map((p, i) => ({
    id: `mine_ai_${p.tx}_${p.ty}_${i + 1}`,
    x: p.tx * 32 + 16,
    y: p.ty * 32 + 16,
    px: p.tx * 32 + 16,
    py: p.ty * 32 + 16
  }));
}

export function resolveMapImageFile(rootDir, mapId, mapData) {
  const bgClean = String(mapData?.bgImage || mapData?.backgroundImage || "").split("?")[0].replace(/^\/+/, "");
  const bgBase = bgClean ? path.basename(bgClean).replace(/\.[^./\\]+$/, "") : mapId;
  const candidates = [
    path.join(rootDir, "public", "assets", "maps", `${mapId}.webp`),
    path.join(rootDir, "public", "assets", "maps", `${mapId}.png`),
    path.join(rootDir, "public", "assets", "maps", `${bgBase}.webp`),
    path.join(rootDir, "public", "assets", "maps", `${bgBase}.png`)
  ];
  return candidates.find((p) => fs.existsSync(p)) || null;
}

export async function populateSmartZonesForMap({
  mapId,
  mapData,
  widthPx = 1376,
  heightPx = 768,
  imgFilePath = null,
  apiKey = "",
  flags = { safeZone: true, chestZones: true, fishingSpots: true, miningNodes: true }
}) {
  const wPx = Number(widthPx) > 200 ? Number(widthPx) : 1376;
  const hPx = Number(heightPx) > 200 ? Number(heightPx) : 768;
  const w = Math.floor(wPx / 32);
  const h = Math.floor(hPx / 32);

  const { blocked, occupied, spawnTile } = buildCollisionAndEntityMasks(mapData, w, h, 32);
  const { seedTile, reachable } = computeReachableBfs(blocked, w, h, spawnTile);

  const safeZones = flags.safeZone !== false
    ? generateCompactSafeZone(blocked, occupied, reachable, w, h, seedTile, 18)
    : [];

  const chestZones = flags.chestZones !== false
    ? generateChestZones(blocked, occupied, reachable, safeZones.length > 0 ? safeZones : (mapData?.safeZones || []), w, h, 4)
    : [];

  let fishingSpots = [];
  let miningNodes = [];
  let usedGemini = false;

  if (flags.fishingSpots !== false || flags.miningNodes !== false) {
    const gem = await detectWaterAndRocksWithGemini(imgFilePath, wPx, hPx, apiKey);
    usedGemini = gem.usedGemini;
    if (flags.fishingSpots !== false) {
      fishingSpots = extractFishingSpotsFromBoxes(gem.water_bodies, blocked, reachable, w, h, wPx, hPx, 5);
    }
    if (flags.miningNodes !== false) {
      miningNodes = extractMiningNodesFromBoxes(gem.rocks, blocked, reachable, w, h, wPx, hPx, 6);
    }
  }

  return {
    safeZones,
    chestZones,
    fishingSpots,
    miningNodes,
    stats: {
      mapId,
      widthTiles: w,
      heightTiles: h,
      reachableTiles: reachable.size,
      usedGemini,
      bfsOk: reachable.size > 0
    }
  };
}
