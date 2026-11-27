// ══════════════════════════════════════════════════════════════
//  Nimble Physics — AABB fizik, tek yönlü platformlar, tilemap çarpışması
// ══════════════════════════════════════════════════════════════

export interface AABB { x: number; y: number; w: number; h: number; }
export interface Solid extends AABB { id: string; oneWay?: boolean; }

export function overlaps(a: AABB, b: AABB): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function touches(a: AABB, b: AABB, eps = 0.5): boolean {
  return a.x <= b.x + b.w + eps && a.x + a.w >= b.x - eps && a.y <= b.y + b.h + eps && a.y + a.h >= b.y - eps;
}

export function unionBox(a: AABB, b: AABB): AABB {
  const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y);
  return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y };
}

/**
 * Kutuyu tek eksende hareket ettirir ve katı cisimlere karşı çözer.
 * Tünellemeyi önlemek için büyük hareketler alt adımlara bölünür.
 */
export function moveAxis(box: AABB, delta: number, axis: 'x' | 'y', solids: Solid[]): { box: AABB; blocked: boolean; hits: string[] } {
  const hits: string[] = [];
  let blocked = false;
  const cur = { ...box };
  const maxStep = Math.max(2, Math.min(cur.w, cur.h) / 2);
  const steps = Math.max(1, Math.ceil(Math.abs(delta) / maxStep));
  const stepDelta = delta / steps;
  for (let s = 0; s < steps && !blocked; s++) {
    const prev = { ...cur };
    if (axis === 'x') cur.x += stepDelta; else cur.y += stepDelta;
    for (const solid of solids) {
      if (!overlaps(cur, solid)) continue;
      if (solid.oneWay) {
        // Tek yönlü platform: sadece yukarıdan aşağı düşerken çarpışır
        if (axis !== 'y' || stepDelta <= 0 || prev.y + prev.h > solid.y + 0.01) continue;
      }
      if (axis === 'x') {
        if (stepDelta > 0) cur.x = solid.x - cur.w;
        else if (stepDelta < 0) cur.x = solid.x + solid.w;
      } else {
        if (stepDelta > 0) cur.y = solid.y - cur.h;
        else if (stepDelta < 0) cur.y = solid.y + solid.h;
      }
      blocked = true;
      if (!hits.includes(solid.id)) hits.push(solid.id);
    }
  }
  return { box: cur, blocked, hits };
}

/** Bir noktadan bir yöne ışın gönderir, ilk çarpılan katıyı döndürür */
export function raycast(ox: number, oy: number, dx: number, dy: number, maxDist: number, solids: Solid[]): { id: string; x: number; y: number; distance: number } | null {
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len, uy = dy / len;
  let best: { id: string; x: number; y: number; distance: number } | null = null;
  for (const s of solids) {
    // Slab yöntemi
    let tmin = 0, tmax = maxDist;
    for (const [o, u, lo, hi] of [[ox, ux, s.x, s.x + s.w], [oy, uy, s.y, s.y + s.h]] as const) {
      if (Math.abs(u) < 1e-9) { if (o < lo || o > hi) { tmin = Infinity; break; } continue; }
      let t1 = (lo - o) / u, t2 = (hi - o) / u;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
      if (tmin > tmax) { tmin = Infinity; break; }
    }
    if (tmin !== Infinity && tmin <= maxDist && (!best || tmin < best.distance)) {
      best = { id: s.id, x: ox + ux * tmin, y: oy + uy * tmin, distance: tmin };
    }
  }
  return best;
}

// ── Tilemap yardımcıları ──

export interface TilemapProps {
  tilesetId: string | null;
  tileSize: number;
  cols: number;
  rows: number;
  data: number[];
  solid: boolean;
  color: string;
  /** Bu karo değerleri tek yönlü platform olarak davranır */
  oneWayTiles?: number[];
  /** Bu karo değerleri katı değildir (dekor) */
  decorTiles?: number[];
}

export function readTilemap(p: Record<string, unknown>): TilemapProps {
  const cols = Math.max(1, Math.floor(Number(p.cols) || 20));
  const rows = Math.max(1, Math.floor(Number(p.rows) || 12));
  const data = Array.isArray(p.data) ? (p.data as number[]) : [];
  return {
    tilesetId: (p.tilesetId as string) || null,
    tileSize: Math.max(1, Number(p.tileSize) || 16),
    cols, rows, data,
    solid: p.solid !== false,
    color: (p.color as string) || '#5b6ee1',
    oneWayTiles: Array.isArray(p.oneWayTiles) ? (p.oneWayTiles as number[]) : [],
    decorTiles: Array.isArray(p.decorTiles) ? (p.decorTiles as number[]) : [],
  };
}

export function tileAt(tm: TilemapProps, c: number, r: number): number {
  if (c < 0 || r < 0 || c >= tm.cols || r >= tm.rows) return 0;
  return tm.data[r * tm.cols + c] || 0;
}

export function worldToCell(originX: number, originY: number, tm: TilemapProps, wx: number, wy: number) {
  return { c: Math.floor((wx - originX) / tm.tileSize), r: Math.floor((wy - originY) / tm.tileSize) };
}

export function tileSolidsInArea(id: string, originX: number, originY: number, tm: TilemapProps, area: AABB): Solid[] {
  if (!tm.solid) return [];
  const out: Solid[] = [];
  const c0 = Math.floor((area.x - originX) / tm.tileSize) - 1;
  const r0 = Math.floor((area.y - originY) / tm.tileSize) - 1;
  const c1 = Math.floor((area.x + area.w - originX) / tm.tileSize) + 1;
  const r1 = Math.floor((area.y + area.h - originY) / tm.tileSize) + 1;
  for (let r = Math.max(0, r0); r <= Math.min(tm.rows - 1, r1); r++) {
    for (let c = Math.max(0, c0); c <= Math.min(tm.cols - 1, c1); c++) {
      const t = tileAt(tm, c, r);
      if (!t || tm.decorTiles?.includes(t)) continue;
      out.push({ id, x: originX + c * tm.tileSize, y: originY + r * tm.tileSize, w: tm.tileSize, h: tm.tileSize, oneWay: tm.oneWayTiles?.includes(t) });
    }
  }
  return out;
}

export function resizeTileData(data: number[], oldCols: number, oldRows: number, cols: number, rows: number): number[] {
  const out = new Array(cols * rows).fill(0);
  for (let r = 0; r < Math.min(rows, oldRows); r++)
    for (let c = 0; c < Math.min(cols, oldCols); c++)
      out[r * cols + c] = data[r * oldCols + c] || 0;
  return out;
}

/** Tileset olmadan karo çizimi için renk varyasyonları */
export const TILE_FALLBACK_COLORS = ['#5b6ee1', '#3c8a3f', '#c8741e', '#5c5f7a', '#b4283c', '#f2b134', '#8a4fd1', '#4fa3ff'];
