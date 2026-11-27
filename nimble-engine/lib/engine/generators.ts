// ══════════════════════════════════════════════════════════════
//  Nimble Generators — karakter, tileset ve harita üreticileri (Nimble Stüdyo)
//  Hepsi saf veri üretir: PixelSpriteData / MapAssetData
// ══════════════════════════════════════════════════════════════
import type { PixelSpriteData } from './assets';

// ── Ortak yardımcılar ──
export function seededRandom(seed: number) {
  let s = (seed >>> 0) || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export function shade(hex: string, amount: number): string {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h.slice(0, 6), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(amount < 0 ? v * (1 + amount) : v + (255 - v) * amount)));
  const r = f((n >> 16) & 255), g = f((n >> 8) & 255), b = f(n & 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

// ══════════════════════════════════════════════════════════════
//  KARAKTER OLUŞTURUCU (16×16, 7 kare: idle×2, yürü×4, zıpla)
// ══════════════════════════════════════════════════════════════

export type HairStyle = 'kisa' | 'uzun' | 'diken' | 'atkuyrugu' | 'kabarik' | 'kel';
export type TopStyle = 'tisort' | 'ceket' | 'elbise' | 'zirh' | 'cubbe';
export type Accessory = 'yok' | 'sapka' | 'tac' | 'gozluk' | 'pelerin' | 'kilic' | 'kask' | 'buyucu';

export interface CharacterOptions {
  name: string;
  skin: string;
  hair: string;
  hairStyle: HairStyle;
  eyes: string;
  top: string;
  topStyle: TopStyle;
  pants: string;
  shoes: string;
  accessory: Accessory;
  accent: string;
  outline: string;
  facing: 'front' | 'right';
}

export const SKIN_TONES = ['#ffd9b8', '#f2c29b', '#d9a066', '#b5764a', '#8a5432', '#5e3a22', '#9ad8ff', '#7ccf5a'];
export const HAIR_COLORS = ['#2b1d14', '#5a3a1e', '#c8741e', '#f2d16b', '#e8e8f0', '#b4283c', '#4fa3ff', '#8a4fd1', '#3c8a3f'];
export const CLOTH_COLORS = ['#2f5fc4', '#b4283c', '#3c8a3f', '#f2b134', '#8a4fd1', '#5c5f7a', '#e8e8f0', '#2b2d42', '#c8741e', '#4fa3ff', '#f0544f', '#7a3b12'];

export const HAIR_STYLES: { id: HairStyle; label: string }[] = [
  { id: 'kisa', label: 'Kısa' }, { id: 'uzun', label: 'Uzun' }, { id: 'diken', label: 'Diken' },
  { id: 'atkuyrugu', label: 'At kuyruğu' }, { id: 'kabarik', label: 'Kabarık' }, { id: 'kel', label: 'Kel' },
];
export const TOP_STYLES: { id: TopStyle; label: string }[] = [
  { id: 'tisort', label: 'Tişört' }, { id: 'ceket', label: 'Ceket' }, { id: 'elbise', label: 'Elbise' },
  { id: 'zirh', label: 'Zırh' }, { id: 'cubbe', label: 'Cübbe' },
];
export const ACCESSORIES: { id: Accessory; label: string }[] = [
  { id: 'yok', label: 'Yok' }, { id: 'sapka', label: 'Şapka' }, { id: 'tac', label: 'Taç' }, { id: 'gozluk', label: 'Gözlük' },
  { id: 'pelerin', label: 'Pelerin' }, { id: 'kilic', label: 'Kılıç' }, { id: 'kask', label: 'Kask' }, { id: 'buyucu', label: 'Büyücü şapkası' },
];

export const DEFAULT_CHARACTER: CharacterOptions = {
  name: 'Karakter', skin: SKIN_TONES[1], hair: HAIR_COLORS[1], hairStyle: 'kisa', eyes: '#0f0e17',
  top: '#2f5fc4', topStyle: 'tisort', pants: '#2b2d42', shoes: '#7a3b12', accessory: 'yok', accent: '#f2b134',
  outline: '#0f0e17', facing: 'right',
};

export const CHARACTER_CLIPS = [
  { name: 'idle', frames: [0, 1], frameRate: 2, loop: true },
  { name: 'run', frames: [2, 3, 4, 5], frameRate: 10, loop: true },
  { name: 'jump', frames: [6], frameRate: 1, loop: true },
];

type Role = 'O' | 'S' | 'E' | 'H' | 'T' | 'P' | 'F' | 'A' | 'B' | 'M';
type Frame = 'idle' | 'idle2' | 'walkA' | 'walkB' | 'walkC' | 'jump';
const W = 16;

function composeFrame(o: CharacterOptions, kind: Frame): (Role | null)[] {
  const g: (Role | null)[] = new Array(W * W).fill(null);
  const dy = kind === 'idle2' ? 1 : 0;
  const set = (x: number, y: number, r: Role) => { if (x >= 0 && y >= 0 && x < W && y < W) g[y * W + x] = r; };
  const rect = (x0: number, y0: number, x1: number, y1: number, r: Role) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, r);
  };
  const right = o.facing === 'right';

  // Arkada kalanlar
  if (o.accessory === 'pelerin') { rect(3, 8 + dy, 12, 13, 'A'); }
  if (o.hairStyle === 'uzun') { rect(3, 2 + dy, 3, 9 + dy, 'H'); rect(12, 2 + dy, 12, 9 + dy, 'H'); }
  if (o.hairStyle === 'atkuyrugu') { rect(12, 2 + dy, 13, 3 + dy, 'H'); rect(13, 4 + dy, 13, 7 + dy, 'H'); }

  // Kafa
  rect(4, 1 + dy, 11, 7 + dy, 'S');
  // Gözler (2 piksel yüksek)
  const ex = right ? [8, 10] : [6, 9];
  for (const x of ex) { set(x, 4 + dy, 'E'); set(x, 5 + dy, 'E'); }
  set(right ? 9 : 7, 6 + dy, 'M');
  if (!right) set(8, 6 + dy, 'M');

  // Saç
  switch (o.hairStyle) {
    case 'kisa': rect(4, 1 + dy, 11, 2 + dy, 'H'); set(4, 3 + dy, 'H'); if (right) set(5, 3 + dy, 'H'); else set(11, 3 + dy, 'H'); break;
    case 'uzun': rect(4, 1 + dy, 11, 2 + dy, 'H'); rect(4, 3 + dy, 4, 6 + dy, 'H'); rect(11, 3 + dy, 11, 5 + dy, 'H'); break;
    case 'diken': rect(4, 1 + dy, 11, 2 + dy, 'H'); for (const x of [4, 6, 8, 10]) set(x, 0 + dy, 'H'); set(3, 1 + dy, 'H'); set(12, 1 + dy, 'H'); break;
    case 'atkuyrugu': rect(4, 1 + dy, 11, 2 + dy, 'H'); set(4, 3 + dy, 'H'); break;
    case 'kabarik': rect(3, 0 + dy, 12, 2 + dy, 'H'); rect(2, 1 + dy, 13, 2 + dy, 'H'); rect(3, 3 + dy, 3, 6 + dy, 'H'); rect(12, 3 + dy, 12, 6 + dy, 'H'); break;
    case 'kel': break;
  }

  // Gövde
  const torsoTop = 8 + dy;
  if (o.topStyle === 'cubbe') {
    rect(4, torsoTop, 11, 13, 'T'); rect(3, 11, 12, 14, 'T');
  } else {
    rect(4, torsoTop, 11, 11, 'T');
  }
  // Kollar
  rect(3, torsoTop, 3, 9 + dy, 'T'); rect(12, torsoTop, 12, 9 + dy, 'T');
  const sleeveLong = o.topStyle === 'ceket' || o.topStyle === 'zirh' || o.topStyle === 'cubbe';
  if (sleeveLong) { set(3, 10 + dy, 'T'); set(12, 10 + dy, 'T'); set(3, 11, 'S'); set(12, 11, 'S'); }
  else { set(3, 10 + dy, 'S'); set(12, 10 + dy, 'S'); }
  if (o.topStyle === 'ceket') rect(7, torsoTop, 8, 11, 'A');
  if (o.topStyle === 'zirh') { rect(3, torsoTop, 12, torsoTop, 'A'); rect(6, 9 + dy, 9, 10, 'A'); }
  if (o.topStyle === 'elbise') { rect(4, 12, 11, 12, 'T'); rect(3, 13, 12, 13, 'T'); }
  else if (o.topStyle !== 'cubbe') rect(4, 12, 11, 12, 'P');

  // Bacaklar
  const leg = o.topStyle === 'elbise' || o.topStyle === 'cubbe' ? 'S' : 'P';
  const legTop = o.topStyle === 'elbise' ? 14 : o.topStyle === 'cubbe' ? 15 : 13;
  const L = (x: number, y: number) => { if (y >= legTop) set(x, y, leg); };
  const Fo = (x: number, y: number) => set(x, y, 'F');
  switch (kind) {
    case 'idle': case 'idle2':
      L(5, 13); L(6, 13); L(9, 13); L(10, 13); L(5, 14); L(6, 14); L(9, 14); L(10, 14);
      Fo(5, 15); Fo(6, 15); Fo(9, 15); Fo(10, 15); if (right) { Fo(7, 15); Fo(11, 15); }
      break;
    case 'walkA':
      L(5, 13); L(4, 14); L(10, 13); L(11, 14);
      Fo(3, 15); Fo(4, 15); Fo(11, 15); Fo(12, 15);
      break;
    case 'walkB':
      L(6, 13); L(7, 13); L(8, 13); L(9, 13); L(7, 14); L(8, 14);
      Fo(7, 15); Fo(8, 15); if (right) Fo(9, 15); else Fo(6, 15);
      break;
    case 'walkC':
      L(5, 13); L(5, 14); L(10, 13); L(10, 14);
      Fo(4, 15); Fo(5, 15); Fo(10, 15); Fo(11, 15);
      break;
    case 'jump':
      L(5, 13); L(6, 13); L(7, 13); L(8, 13); L(9, 13); L(10, 13);
      Fo(4, 14); Fo(5, 14); Fo(10, 14); Fo(11, 14);
      break;
  }

  // Ön aksesuarlar
  switch (o.accessory) {
    case 'sapka': rect(3, 1 + dy, 12, 1 + dy, 'A'); rect(5, 0 + dy, 10, 0 + dy, 'A'); break;
    case 'tac': rect(4, 1 + dy, 11, 1 + dy, 'A'); for (const x of [4, 7, 8, 11]) set(x, 0 + dy, 'A'); break;
    case 'gozluk': rect(5, 4 + dy, 10, 4 + dy, 'A'); break;
    case 'kask': rect(3, 0 + dy, 12, 3 + dy, 'A'); rect(3, 4 + dy, 3, 6 + dy, 'A'); rect(12, 4 + dy, 12, 6 + dy, 'A'); break;
    case 'buyucu': rect(3, 2 + dy, 12, 2 + dy, 'A'); rect(5, 1 + dy, 10, 1 + dy, 'A'); rect(6, 0 + dy, 9, 0 + dy, 'A'); set(10, 0 + dy, 'A'); break;
    case 'kilic': rect(13, 2 + dy, 13, 9 + dy, 'B'); rect(12, 10 + dy, 14, 10 + dy, 'A'); set(13, 11 + dy, 'A'); break;
  }

  // Otomatik dış hat
  const out = [...g];
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    if (g[y * W + x]) continue;
    const n = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dyy]) => {
      const nx = x + dx, ny = y + dyy;
      return nx >= 0 && ny >= 0 && nx < W && ny < W && g[ny * W + nx] && g[ny * W + nx] !== 'O';
    });
    if (n) out[y * W + x] = 'O';
  }
  return out;
}

/** Karakter seçeneklerinden animasyonlu piksel sprite üretir */
export function generateCharacter(o: CharacterOptions): PixelSpriteData {
  // Palet: 0 şeffaf, sonra her rol için ana renk + gölge
  const roles: { r: Role; c: string }[] = [
    { r: 'O', c: o.outline }, { r: 'S', c: o.skin }, { r: 'E', c: o.eyes }, { r: 'H', c: o.hair }, { r: 'T', c: o.top },
    { r: 'P', c: o.pants }, { r: 'F', c: o.shoes }, { r: 'A', c: o.accent }, { r: 'B', c: '#d0d6e8' }, { r: 'M', c: shade(o.skin, -0.35) },
  ];
  const palette = ['transparent'];
  const base: Record<string, number> = {};
  const dark: Record<string, number> = {};
  for (const { r, c } of roles) {
    base[r] = palette.length; palette.push(c);
    dark[r] = palette.length; palette.push(shade(c, -0.28));
  }
  const kinds: Frame[] = ['idle', 'idle2', 'walkA', 'walkB', 'walkC', 'walkB', 'jump'];
  const frames = kinds.map(k => {
    const g = composeFrame(o, k);
    return g.map((role, i) => {
      if (!role) return 0;
      const x = i % W, y = Math.floor(i / W);
      // Sağ ve alt kenarda otomatik gölgelendirme
      if (role !== 'O' && role !== 'E' && role !== 'M') {
        const r = x + 1 < W ? g[y * W + x + 1] : null;
        const b = y + 1 < W ? g[(y + 1) * W + x] : null;
        if ((x >= 8 && (!r || r === 'O')) || ((!b || b === 'O') && role !== 'F' && y < 12)) return dark[role];
      }
      return base[role];
    });
  });
  return { format: 'nimble-pixel', width: 16, height: 16, palette, frames, fps: 8 };
}

export function randomCharacter(seed = Math.random() * 1e9): CharacterOptions {
  const r = seededRandom(Math.floor(seed));
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
  return {
    ...DEFAULT_CHARACTER,
    skin: pick(SKIN_TONES.slice(0, 6)), hair: pick(HAIR_COLORS), hairStyle: pick(HAIR_STYLES).id,
    top: pick(CLOTH_COLORS), topStyle: pick(TOP_STYLES).id, pants: pick(CLOTH_COLORS), shoes: pick(['#2b1d14', '#7a3b12', '#2b2d42', '#5c5f7a']),
    accessory: r() < 0.45 ? 'yok' : pick(ACCESSORIES).id, accent: pick(CLOTH_COLORS),
  };
}

// ══════════════════════════════════════════════════════════════
//  TILESET OLUŞTURUCU — tüm temalar aynı kare düzenini kullanır
// ══════════════════════════════════════════════════════════════

/** Kare düzeni (karo değeri = kare + 1) */
export const TILE = {
  SURFACE: 1, FILL: 2, BRICK: 3, PLATFORM: 4, DECOR_A: 5, DECOR_B: 6, FLOOR_A: 7, FLOOR_B: 8, WALL_TOP: 9, LIQUID: 10,
} as const;
export const TILE_LABELS = ['Yüzey', 'Dolgu', 'Tuğla', 'Platform', 'Dekor A', 'Dekor B', 'Zemin A', 'Zemin B', 'Duvar üstü', 'Sıvı'];

export type TilesetTheme = 'cayir' | 'zindan' | 'kar' | 'col' | 'volkan' | 'orman';
export const TILESET_THEMES: { id: TilesetTheme; label: string }[] = [
  { id: 'cayir', label: 'Çayır' }, { id: 'orman', label: 'Orman' }, { id: 'zindan', label: 'Zindan' },
  { id: 'kar', label: 'Karlı dağ' }, { id: 'col', label: 'Çöl' }, { id: 'volkan', label: 'Volkan' },
];

interface ThemeColors { top: string; topLight: string; fill: string; speck: string; brick: string; mortar: string; plank: string; floorA: string; floorB: string; liquid: string; decor1: string; decor2: string; outline: string }
const THEMES: Record<TilesetTheme, ThemeColors> = {
  cayir: { top: '#3c8a3f', topLight: '#7ccf5a', fill: '#7a3b12', speck: '#c8741e', brick: '#5c5f7a', mortar: '#2b2d42', plank: '#c8741e', floorA: '#3c8a3f', floorB: '#4f9e48', liquid: '#2f5fc4', decor1: '#7ccf5a', decor2: '#f0544f', outline: '#0f0e17' },
  orman: { top: '#1f4d2b', topLight: '#3c8a3f', fill: '#4a2a14', speck: '#7a3b12', brick: '#3b4a3a', mortar: '#1a241b', plank: '#7a3b12', floorA: '#2b3d22', floorB: '#334a28', liquid: '#1f4d5c', decor1: '#3c8a3f', decor2: '#f2b134', outline: '#0b120c' },
  zindan: { top: '#5c5f7a', topLight: '#9a9cb8', fill: '#2b2d42', speck: '#5c5f7a', brick: '#3a3c55', mortar: '#0f0e17', plank: '#7a3b12', floorA: '#3d3f58', floorB: '#34364d', liquid: '#4b2a6b', decor1: '#e8e8f0', decor2: '#4fa3ff', outline: '#07060c' },
  kar: { top: '#e8e8f0', topLight: '#ffffff', fill: '#5c6f9a', speck: '#9ad8ff', brick: '#7f8fb8', mortar: '#3a4466', plank: '#9a6a3a', floorA: '#d8e4f4', floorB: '#c6d6ee', liquid: '#4fa3ff', decor1: '#ffffff', decor2: '#9ad8ff', outline: '#1d2440' },
  col: { top: '#f2d16b', topLight: '#ffe9a3', fill: '#c8941e', speck: '#e8b04a', brick: '#b8743a', mortar: '#6b3d17', plank: '#7a3b12', floorA: '#e8c56a', floorB: '#dcb75c', liquid: '#4fa3ff', decor1: '#3c8a3f', decor2: '#b4283c', outline: '#3d2410' },
  volkan: { top: '#5a1e2e', topLight: '#b4283c', fill: '#2b1d24', speck: '#5a1e2e', brick: '#3a2b33', mortar: '#140b10', plank: '#5c5f7a', floorA: '#3a2228', floorB: '#45272e', liquid: '#f0544f', decor1: '#f2b134', decor2: '#ff9e7a', outline: '#0a0507' },
};

export function generateTileset(theme: TilesetTheme, seed = 7): PixelSpriteData {
  const t = THEMES[theme];
  const palette: string[] = ['transparent'];
  const idx = new Map<string, number>();
  const P = (c: string) => { let i = idx.get(c); if (i === undefined) { i = palette.length; palette.push(c); idx.set(c, i); } return i; };
  const r = seededRandom(seed + theme.length * 31);
  const tile = (fn: (x: number, y: number) => string | null) => {
    const f: number[] = [];
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const c = fn(x, y); f.push(c ? P(c) : 0); }
    return f;
  };
  const fillDark = shade(t.fill, -0.3);
  const surface = tile((x, y) => {
    if (y === 0) return t.topLight;
    if (y <= 2) return r() < 0.25 ? t.topLight : t.top;
    if (y === 3) return (x + Math.floor(r() * 3)) % 3 === 0 ? t.top : t.fill;
    if (y === 15) return fillDark;
    return r() < 0.1 ? t.speck : r() < 0.06 ? fillDark : t.fill;
  });
  const fill = tile((_x, y) => (y === 15 ? fillDark : r() < 0.1 ? t.speck : r() < 0.07 ? fillDark : t.fill));
  const brick = tile((x, y) => {
    const off = Math.floor(y / 4) % 2 ? 4 : 0;
    if (y % 4 === 3 || (x + off) % 8 === 7) return t.mortar;
    if (y % 4 === 0) return shade(t.brick, 0.18);
    return r() < 0.08 ? shade(t.brick, -0.15) : t.brick;
  });
  const platform = tile((x, y) => {
    if (y === 0) return shade(t.plank, 0.35);
    if (y <= 2) return x % 8 === 0 ? shade(t.plank, -0.3) : t.plank;
    if (y === 3) return shade(t.plank, -0.3);
    if (y === 4) return t.outline;
    return null;
  });
  const decorA = tile((x, y) => {
    if (y < 9) return null;
    const blade = (x * 7 + 3) % 5 === 0 || (x * 3) % 7 === 1;
    if (y === 15) return t.decor1;
    if (blade && y > 9 + ((x * 5) % 4)) return y > 12 ? shade(t.decor1, -0.25) : t.decor1;
    return null;
  });
  const decorB = tile((x, y) => {
    if (x === 8 && y >= 10) return shade(t.decor1, -0.2);
    const dx = x - 8, dy = y - 8;
    if (dx * dx + dy * dy <= 4) return (dx === 0 && dy === 0) ? t.topLight : t.decor2;
    return null;
  });
  const floor = (base: string, alt: string) => tile((x, y) => {
    if (x % 8 === 0 || y % 8 === 0) return shade(base, -0.25);
    return r() < 0.15 ? alt : r() < 0.05 ? shade(base, 0.2) : base;
  });
  const wallTop = tile((x, y) => {
    if (y < 3) return y === 0 ? shade(t.brick, 0.35) : shade(t.brick, 0.15);
    const off = Math.floor((y - 3) / 4) % 2 ? 4 : 0;
    if ((y - 3) % 4 === 3 || (x + off) % 8 === 7) return t.mortar;
    return t.brick;
  });
  const liquid = tile((x, y) => {
    if (y < 2) return null;
    if (y === 2) return shade(t.liquid, 0.4);
    if ((x + y * 3) % 9 === 0) return shade(t.liquid, 0.25);
    return y > 10 ? shade(t.liquid, -0.2) : t.liquid;
  });
  return {
    format: 'nimble-pixel', width: 16, height: 16, palette,
    frames: [surface, fill, brick, platform, decorA, decorB, floor(t.floorA, t.floorB), floor(t.floorB, t.floorA), wallTop, liquid], fps: 1,
  };
}

// ══════════════════════════════════════════════════════════════
//  HARİTA — veri biçimi ve rastgele seviye üreticileri
// ══════════════════════════════════════════════════════════════

export type MarkerType = 'spawn' | 'coin' | 'enemy' | 'goal' | 'light';
export const MARKER_LABELS: Record<MarkerType, string> = { spawn: 'Oyuncu', coin: 'Para', enemy: 'Düşman', goal: 'Bitiş', light: 'Işık' };
export const MARKER_COLORS: Record<MarkerType, string> = { spawn: '#4fa3ff', coin: '#f2b134', enemy: '#f0544f', goal: '#7ccf5a', light: '#ffe27a' };

export interface MapLayer { name: string; solid: boolean; visible: boolean; data: number[] }
export interface MapMarker { type: MarkerType; c: number; r: number }
export interface MapAssetData {
  format: 'nimble-map';
  kind: 'platformer' | 'topdown';
  tilesetId: string | null;
  tileSize: number;
  cols: number;
  rows: number;
  layers: MapLayer[];
  oneWayTiles: number[];
  decorTiles: number[];
  markers: MapMarker[];
  playerSpriteId?: string | null;
}

export function createEmptyMap(cols = 40, rows = 15, kind: MapAssetData['kind'] = 'platformer'): MapAssetData {
  const n = cols * rows;
  return {
    format: 'nimble-map', kind, tilesetId: null, tileSize: 16, cols, rows,
    layers: [
      { name: 'Arka plan', solid: false, visible: true, data: new Array(n).fill(0) },
      { name: 'Zemin', solid: true, visible: true, data: new Array(n).fill(0) },
    ],
    oneWayTiles: [TILE.PLATFORM], decorTiles: [TILE.DECOR_A, TILE.DECOR_B, TILE.LIQUID], markers: [], playerSpriteId: null,
  };
}

export function parseMapContent(content: string | undefined): MapAssetData | null {
  try {
    const m = JSON.parse(content || '') as MapAssetData;
    return m && m.format === 'nimble-map' && Array.isArray(m.layers) ? m : null;
  } catch { return null; }
}

/** Rastgele, oynanabilir platformer seviyesi */
export function generatePlatformerMap(cols: number, rows: number, seed: number, base?: MapAssetData): MapAssetData {
  const r = seededRandom(seed);
  const m = createEmptyMap(cols, rows, 'platformer');
  if (base) { m.tilesetId = base.tilesetId; m.tileSize = base.tileSize; m.playerSpriteId = base.playerSpriteId; }
  const [back, ground] = m.layers;
  const at = (c: number, rr: number) => rr * cols + c;
  const heights: number[] = [];
  let h = rows - 3;
  for (let c = 0; c < cols; c++) {
    if (c > 4 && c < cols - 6 && r() < 0.18) h = Math.max(rows - 6, Math.min(rows - 2, h + (r() < 0.5 ? -1 : 1)));
    heights.push(h);
  }
  // Çukurlar
  for (let c = 8; c < cols - 8; c++) {
    if (r() < 0.07) { const w = 2 + Math.floor(r() * 2); for (let i = 0; i < w; i++) heights[c + i] = rows + 5; c += w + 4; }
  }
  for (let c = 0; c < cols; c++) {
    const top = heights[c];
    for (let rr = top; rr < rows; rr++) ground.data[at(c, rr)] = rr === top ? TILE.SURFACE : TILE.FILL;
    if (top < rows && r() < 0.25 && c > 1) back.data[at(c, top - 1)] = r() < 0.7 ? TILE.DECOR_A : TILE.DECOR_B;
  }
  // Platformlar, tuğlalar, paralar
  for (let c = 6; c < cols - 6;) {
    const len = 3 + Math.floor(r() * 3);
    const baseH = Math.min(...heights.slice(c, c + len).filter(v => v < rows), rows - 3);
    const y = baseH - 3 - Math.floor(r() * 2);
    if (y > 1) {
      const tileV = r() < 0.65 ? TILE.PLATFORM : TILE.BRICK;
      for (let i = 0; i < len; i++) ground.data[at(c + i, y)] = tileV;
      for (let i = 1; i < len - 1; i++) if (r() < 0.8) m.markers.push({ type: 'coin', c: c + i, r: y - 1 });
    }
    c += len + 3 + Math.floor(r() * 4);
  }
  // Düşmanlar ve çukur üstü paralar
  for (let c = 10; c < cols - 6; c++) {
    if (heights[c] < rows && heights[c - 1] === heights[c] && heights[c + 1] === heights[c] && r() < 0.08) {
      m.markers.push({ type: 'enemy', c, r: heights[c] - 1 }); c += 6;
    }
  }
  m.markers.push({ type: 'spawn', c: 2, r: heights[2] - 1 });
  const gc = cols - 3;
  m.markers.push({ type: 'goal', c: gc, r: heights[gc] - 1 });
  // Sınır duvarları
  for (let rr = 0; rr < rows; rr++) { ground.data[at(0, rr)] ||= rr > heights[0] - 6 ? TILE.BRICK : 0; }
  return m;
}

/** Rastgele zindan: odalar + koridorlar */
export function generateDungeonMap(cols: number, rows: number, seed: number, base?: MapAssetData): MapAssetData {
  const r = seededRandom(seed);
  const m = createEmptyMap(cols, rows, 'topdown');
  if (base) { m.tilesetId = base.tilesetId; m.tileSize = base.tileSize; m.playerSpriteId = base.playerSpriteId; }
  m.oneWayTiles = [];
  m.decorTiles = [TILE.DECOR_A, TILE.DECOR_B];
  const [floorL, wallL] = m.layers;
  floorL.name = 'Zemin (yürünür)';
  wallL.name = 'Duvarlar';
  const at = (c: number, rr: number) => rr * cols + c;
  const isFloor = new Array(cols * rows).fill(false);
  const rooms: { x: number; y: number; w: number; h: number }[] = [];
  for (let tries = 0; tries < 60 && rooms.length < 9; tries++) {
    const w = 4 + Math.floor(r() * 6), h = 3 + Math.floor(r() * 4);
    const x = 1 + Math.floor(r() * (cols - w - 2)), y = 1 + Math.floor(r() * (rows - h - 2));
    if (rooms.some(o => x < o.x + o.w + 1 && x + w + 1 > o.x && y < o.y + o.h + 1 && y + h + 1 > o.y)) continue;
    rooms.push({ x, y, w, h });
  }
  const carve = (c: number, rr: number) => { if (c > 0 && rr > 0 && c < cols - 1 && rr < rows - 1) isFloor[at(c, rr)] = true; };
  for (const o of rooms) for (let y = o.y; y < o.y + o.h; y++) for (let x = o.x; x < o.x + o.w; x++) carve(x, y);
  for (let i = 1; i < rooms.length; i++) {
    const a = rooms[i - 1], b = rooms[i];
    let x = Math.floor(a.x + a.w / 2), y = Math.floor(a.y + a.h / 2);
    const tx = Math.floor(b.x + b.w / 2), ty = Math.floor(b.y + b.h / 2);
    while (x !== tx) { carve(x, y); x += Math.sign(tx - x); }
    while (y !== ty) { carve(x, y); y += Math.sign(ty - y); }
    carve(x, y);
  }
  for (let rr = 0; rr < rows; rr++) for (let c = 0; c < cols; c++) {
    if (isFloor[at(c, rr)]) {
      floorL.data[at(c, rr)] = r() < 0.25 ? TILE.FLOOR_B : TILE.FLOOR_A;
      if (r() < 0.04) floorL.data[at(c, rr)] = TILE.DECOR_B;
      continue;
    }
    let near = false;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const nc = c + dx, nr = rr + dy;
      if (nc >= 0 && nr >= 0 && nc < cols && nr < rows && isFloor[at(nc, nr)]) near = true;
    }
    if (near) wallL.data[at(c, rr)] = rr + 1 < rows && isFloor[at(c, rr + 1)] ? TILE.BRICK : TILE.WALL_TOP;
  }
  rooms.forEach((o, i) => {
    const cx = Math.floor(o.x + o.w / 2), cy = Math.floor(o.y + o.h / 2);
    if (i === 0) m.markers.push({ type: 'spawn', c: cx, r: cy });
    else if (i === rooms.length - 1) m.markers.push({ type: 'goal', c: cx, r: cy });
    else {
      m.markers.push({ type: 'coin', c: o.x + 1, r: o.y + 1 });
      if (r() < 0.6) m.markers.push({ type: 'enemy', c: cx, r: cy });
      if (r() < 0.5) m.markers.push({ type: 'light', c: o.x + o.w - 1, r: o.y });
    }
  });
  return m;
}
