/**
 * Resolve uma coordenada de spawn segura e caminhável dentro do mapa,
 * testando a posição preferida, raios crescentes via findNearestWalkableTile
 * e busca em espiral respeitando mapScale e isBlocked.
 */
export function resolveSafeSpawn(mapManager, map, preferred = null) {
  if (!map) return { x: 600, y: 600 };
  const mapId = map.id;
  const mapScale = Number(map.mapScale || map.data?.map_scale || 1.0);
  const wTiles = (map.data && map.data.width) || Math.ceil((map.width || 1600) / (32 * mapScale));
  const hTiles = (map.data && map.data.height) || Math.ceil((map.height || 1280) / (32 * mapScale));
  const maxW = (map.width && map.width > 200) ? map.width : Math.round(wTiles * 32 * mapScale);
  const maxH = (map.height && map.height > 200) ? map.height : Math.round(hTiles * 32 * mapScale);

  const rawX = Number.isFinite(Number(preferred?.x)) ? Number(preferred.x) : Number(map.spawnX || Math.floor(maxW / 2));
  const rawY = Number.isFinite(Number(preferred?.y)) ? Number(preferred.y) : Number(map.spawnY || Math.floor(maxH / 2));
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
