/**
 * Fase 5 (5.3): Spatial Hash 2D para buscas O(1) de aggro, separação de monstros e raio de interesse (AOI).
 */
export class SpatialHash {
  constructor(cellSize = 160) {
    this.cellSize = cellSize;
    this.cells = new Map();
  }

  clear() {
    this.cells.clear();
  }

  _key(cx, cy) {
    return `${cx},${cy}`;
  }

  insert(entity) {
    if (!entity || !Number.isFinite(entity.x) || !Number.isFinite(entity.y)) return;
    const cx = Math.floor(entity.x / this.cellSize);
    const cy = Math.floor(entity.y / this.cellSize);
    const k = this._key(cx, cy);
    let bucket = this.cells.get(k);
    if (!bucket) {
      bucket = [];
      this.cells.set(k, bucket);
    }
    bucket.push(entity);
  }

  queryRadius(x, y, radius) {
    const out = [];
    const r = Math.max(0, Number(radius) || 0);
    const rSq = r * r;
    const minCx = Math.floor((x - r) / this.cellSize);
    const maxCx = Math.floor((x + r) / this.cellSize);
    const minCy = Math.floor((y - r) / this.cellSize);
    const maxCy = Math.floor((y + r) / this.cellSize);

    for (let cy = minCy; cy <= maxCy; cy++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        const bucket = this.cells.get(this._key(cx, cy));
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i++) {
          const ent = bucket[i];
          const dx = ent.x - x;
          const dy = ent.y - y;
          if (dx * dx + dy * dy <= rSq) {
            out.push(ent);
          }
        }
      }
    }
    return out;
  }
}
