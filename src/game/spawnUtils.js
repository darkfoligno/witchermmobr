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

  // 1. Se há posição preferida válida (e, caso existam safeZones/respawnZones, dentro delas ou quando explicitamente passada), aceita se não bloqueada
  if (preferred && Number.isFinite(Number(preferred.x)) && Number.isFinite(Number(preferred.y))) {
    const px = Math.max(24, Math.min(maxW - 24, Math.round(Number(preferred.x))));
    const py = Math.max(24, Math.min(maxH - 24, Math.round(Number(preferred.y))));
    if (!mapManager?.isBlocked?.(mapId, px, py)) {
      return { x: px, y: py };
    }
  }

  // 2. Prioriza respawnZones desenhadas no mapa
  if (mapManager && Array.isArray(map.respawnZones) && map.respawnZones.length > 0 && typeof mapManager.pickRandomPointInZones === "function") {
    const zPos = mapManager.pickRandomPointInZones(
      mapId,
      "respawnZones",
      (rx, ry) => !mapManager.isBlocked?.(mapId, rx, ry)
    );
    if (zPos && Number.isFinite(zPos.x) && Number.isFinite(zPos.y)) {
      return { x: Math.round(zPos.x), y: Math.round(zPos.y) };
    }
  }

  // 3. Prioriza Safe Zone do mapa
  if (mapManager && Array.isArray(map.safeZones) && map.safeZones.length > 0) {
    for (const sz of map.safeZones) {
      const cx = Math.max(24, Math.min(maxW - 24, Math.round(Number(sz.x || 0) + Number(sz.width || 0) * 0.5)));
      const cy = Math.max(24, Math.min(maxH - 24, Math.round(Number(sz.y || 0) + Number(sz.height || 0) * 0.5)));
      if (!mapManager.isBlocked?.(mapId, cx, cy)) {
        return { x: cx, y: cy };
      }
      const near = mapManager.findNearestWalkableTile?.(mapId, cx, cy, Math.max(96, Math.round(Math.min(sz.width || 96, sz.height || 96) / 2)));
      if (near && !mapManager.isBlocked?.(mapId, near.x, near.y) && mapManager.isInSafeZone?.(mapId, near.x, near.y)) {
        return { x: Math.round(near.x), y: Math.round(near.y) };
      }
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
