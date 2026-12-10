/**
 * Coleta todos os centros de tiles caminháveis dentro das Safe Zones do mapa.
 */
export function collectWalkableSafeZoneTiles(mapManager, map) {
  if (!mapManager || !map || !Array.isArray(map.safeZones) || map.safeZones.length === 0) return [];
  const mapId = map.id;
  const mapScale = Number(map.mapScale || map.data?.map_scale || 1.0);
  const step = Math.max(16, Math.round(32 * mapScale));
  const wTiles = (map.data && map.data.width) || Math.ceil((map.width || 1600) / step);
  const hTiles = (map.data && map.data.height) || Math.ceil((map.height || 1280) / step);
  const maxW = (map.width && map.width > 200) ? map.width : Math.round(wTiles * step);
  const maxH = (map.height && map.height > 200) ? map.height : Math.round(hTiles * step);

  const seen = new Set();
  const tiles = [];

  for (const sz of map.safeZones) {
    if (!sz) continue;
    const zx = Number(sz.x || 0);
    const zy = Number(sz.y || 0);
    const zw = Number(sz.w || sz.width || 0);
    const zh = Number(sz.h || sz.height || 0);
    if (zw <= 0 || zh <= 0) continue;

    const startTx = Math.max(0, Math.floor(zx / step));
    const endTx = Math.max(startTx, Math.floor((zx + zw - 1) / step));
    const startTy = Math.max(0, Math.floor(zy / step));
    const endTy = Math.max(startTy, Math.floor((zy + zh - 1) / step));

    for (let tx = startTx; tx <= endTx; tx++) {
      for (let ty = startTy; ty <= endTy; ty++) {
        const key = `${tx},${ty}`;
        if (seen.has(key)) continue;
        seen.add(key);

        const cx = Math.max(24, Math.min(maxW - 24, Math.round(tx * step + step * 0.5)));
        const cy = Math.max(24, Math.min(maxH - 24, Math.round(ty * step + step * 0.5)));
        if (!mapManager.isBlocked?.(mapId, cx, cy)) {
          tiles.push({ tx, ty, x: cx, y: cy });
        }
      }
    }
  }
  return tiles;
}

/**
 * Escolhe um tile caminhável da Safe Zone sem nenhum outro jogador no mesmo tile.
 * Retorna { pos, congested } — se todos os tiles estiverem ocupados, congested = true
 * e pos = tile com menor densidade de jogadores.
 */
export function findUnoccupiedSafeZoneTile(mapManager, map, activePlayers = [], excludePlayerId = null) {
  const tiles = collectWalkableSafeZoneTiles(mapManager, map);
  if (tiles.length === 0) return { pos: null, congested: false };

  const mapId = map.id;
  const mapScale = Number(map.mapScale || map.data?.map_scale || 1.0);
  const step = Math.max(16, Math.round(32 * mapScale));

  const occupancy = new Map();
  const playersArr = Array.isArray(activePlayers)
    ? activePlayers
    : (activePlayers && typeof activePlayers.values === "function" ? Array.from(activePlayers.values()) : []);

  for (const p of playersArr) {
    if (!p || p.mapId !== mapId) continue;
    if (excludePlayerId && String(p.id) === String(excludePlayerId)) continue;
    const ptx = Math.floor(Number(p.x || 0) / step);
    const pty = Math.floor(Number(p.y || 0) / step);
    const k = `${ptx},${pty}`;
    occupancy.set(k, (occupancy.get(k) || 0) + 1);
  }

  const freeTiles = tiles.filter((t) => !occupancy.has(`${t.tx},${t.ty}`));
  if (freeTiles.length > 0) {
    const chosen = freeTiles[Math.floor(Math.random() * freeTiles.length)];
    return { pos: { x: chosen.x, y: chosen.y }, congested: false };
  }

  // Todos os tiles da Safe Zone estão ocupados -> retorna o tile com menor densidade
  let best = tiles[0];
  let bestCount = Infinity;
  for (const t of tiles) {
    const c = occupancy.get(`${t.tx},${t.ty}`) || 0;
    if (c < bestCount) {
      bestCount = c;
      best = t;
    }
  }
  return { pos: { x: best.x, y: best.y }, congested: true };
}

/**
 * Se todos os tiles da Safe Zone estiverem ocupados, mantém o jogador aguardando
 * na tela de loading (rechecando a cada 1s, fallback após 8s para menor densidade).
 */
export async function waitAndResolveSafeZoneSpawn({
  mapManager,
  map,
  playersMap,
  excludePlayerId = null,
  socket = null,
  preferred = null,
  maxWaitMs = 8000
} = {}) {
  if (!map) return { x: 600, y: 600 };
  const startedAt = Date.now();
  let notified = false;

  while (true) {
    const playersList = playersMap ? Array.from(playersMap.values()) : [];
    const check = findUnoccupiedSafeZoneTile(mapManager, map, playersList, excludePlayerId);
    if (check.pos && !check.congested) {
      return check.pos;
    }
    if (!check.pos) {
      return resolveSafeSpawn(mapManager, map, preferred, { activePlayers: playersList, excludePlayerId });
    }
    if (Date.now() - startedAt >= maxWaitMs || socket?.disconnected) {
      return check.pos;
    }
    if (!notified && socket) {
      notified = true;
      socket.emit("loading_status", { message: "Aguardando espaço livre na Zona Segura..." });
      socket.emit("system_event", { category: "system", text: "⏳ Aguardando espaço livre na Zona Segura..." });
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
}

/**
 * Resolve uma coordenada de spawn segura e caminhável dentro do mapa,
 * priorizando tiles livres da Safe Zone do mapa.
 */
export function resolveSafeSpawn(mapManager, map, preferred = null, options = {}) {
  if (!map) return { x: 600, y: 600 };
  const mapId = map.id;
  const mapScale = Number(map.mapScale || map.data?.map_scale || 1.0);
  const wTiles = (map.data && map.data.width) || Math.ceil((map.width || 1600) / (32 * mapScale));
  const hTiles = (map.data && map.data.height) || Math.ceil((map.height || 1280) / (32 * mapScale));
  const maxW = (map.width && map.width > 200) ? map.width : Math.round(wTiles * 32 * mapScale);
  const maxH = (map.height && map.height > 200) ? map.height : Math.round(hTiles * 32 * mapScale);

  // 1. Prioriza tile livre dentro da Safe Zone do mapa
  if (mapManager && Array.isArray(map.safeZones) && map.safeZones.length > 0) {
    const safePick = findUnoccupiedSafeZoneTile(
      mapManager,
      map,
      options.activePlayers || [],
      options.excludePlayerId || null
    );
    if (safePick.pos) {
      return safePick.pos;
    }
  }

  // 2. Se há posição preferida válida (e não há safeZones livres), aceita se não bloqueada
  if (preferred && Number.isFinite(Number(preferred.x)) && Number.isFinite(Number(preferred.y))) {
    const px = Math.max(24, Math.min(maxW - 24, Math.round(Number(preferred.x))));
    const py = Math.max(24, Math.min(maxH - 24, Math.round(Number(preferred.y))));
    if (!mapManager?.isBlocked?.(mapId, px, py)) {
      return { x: px, y: py };
    }
  }

  const rawX = Number(map.spawnX || Math.floor(maxW / 2));
  const rawY = Number(map.spawnY || Math.floor(maxH / 2));
  const clampedX = Math.max(24, Math.min(maxW - 24, Math.round(rawX)));
  const clampedY = Math.max(24, Math.min(maxH - 24, Math.round(rawY)));

  if (!mapManager) return { x: clampedX, y: clampedY };

  if (!mapManager.isBlocked?.(mapId, clampedX, clampedY)) {
    return { x: clampedX, y: clampedY };
  }

  for (const radius of [160, 320, 640, 1280]) {
    const pos = mapManager.findNearestWalkableTile?.(mapId, clampedX, clampedY, radius);
    if (pos && Number.isFinite(pos.x) && Number.isFinite(pos.y) && !mapManager.isBlocked?.(mapId, pos.x, pos.y)) {
      return { x: Math.round(pos.x), y: Math.round(pos.y) };
    }
  }

  // Busca em espiral respeitando mapScale e limites do mapa
  const step = Math.max(16, Math.round(32 * mapScale));
  const maxSteps = Math.max(12, Math.ceil(Math.max(maxW, maxH) / step));
  for (let r = 1; r <= maxSteps; r++) {
    for (let dx = -r; dx <= r; dx++) {
      for (let dy = -r; dy <= r; dy++) {
        if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
        const cx = clampedX + dx * step;
        const cy = clampedY + dy * step;
        if (cx < 24 || cx > maxW - 24 || cy < 24 || cy > maxH - 24) continue;
        if (!mapManager.isBlocked?.(mapId, cx, cy)) {
          return { x: Math.round(cx), y: Math.round(cy) };
        }
      }
    }
  }

  return { x: clampedX, y: clampedY };
}
