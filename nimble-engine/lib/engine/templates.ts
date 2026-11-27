// ══════════════════════════════════════════════════════════════
//  Nimble Templates — oynanabilir başlangıç projeleri
//  Tüm piksel sanat burada koddan üretilir (harici dosya yok).
// ══════════════════════════════════════════════════════════════
import type { Project, GameObject, Scene, AssetFolder, GameComponent } from './types';
import { createDefaultProject, createDefaultScene, createGameObject, DEFAULT_COMPONENTS } from './types';
import { NIMBLE_PALETTE, type PixelSpriteData } from './assets';
import { parseScriptPropertyValues } from './script-runtime';

export type TemplateId = 'platformer' | 'dungeon' | 'empty';

export const TEMPLATES: { id: TemplateId; name: string; desc: string }[] = [
  { id: 'platformer', name: 'Piksel Platformer', desc: 'Fizik, animasyon, para, düşman, parallax, ışık ve bitiş sahnesi' },
  { id: 'dungeon', name: 'Karanlık Zindan', desc: 'Top-down hareket, dinamik ışık, Y-sıralama, kovalayan düşmanlar' },
  { id: 'empty', name: 'Boş Proje', desc: 'Sadece hazır scriptler ve tek sahne' },
];

// ── Piksel sanat yardımcıları ──
// Karakter → NIMBLE_PALETTE indeksi
const CH: Record<string, number> = {
  '.': 0, k: 1, d: 2, g: 3, l: 4, w: 5, W: 6, m: 7, r: 8, R: 9, p: 10,
  b: 11, o: 12, y: 13, Y: 14, f: 15, G: 16, L: 17, c: 18, n: 19, B: 20, a: 21, A: 22, v: 23, V: 24,
};

function frame(rows: string[], w: number, h: number): number[] {
  const out: number[] = [];
  for (let y = 0; y < h; y++) {
    const row = (rows[y] ?? '').padEnd(w, '.');
    for (let x = 0; x < w; x++) out.push(CH[row[x]] ?? 0);
  }
  return out;
}

function sprite(w: number, h: number, frames: string[][], fps = 8): PixelSpriteData {
  return { format: 'nimble-pixel', width: w, height: h, palette: [...NIMBLE_PALETTE], frames: frames.map(f => frame(f, w, h)), fps };
}

/** Deterministik rastgele (tile'lar her seferinde aynı görünsün) */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

function proceduralTile(fn: (x: number, y: number, r: () => number) => number, seed: number, w = 16, h = 16): number[] {
  const r = rng(seed);
  const out: number[] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out.push(fn(x, y, r));
  return out;
}

// ── Kahraman (16x16) ──
const HERO_TOP = [
  '................',
  '.....kkkkkk.....',
  '....kBBBBBBk....',
  '...kBBaaaaBBk...',
  '...kBppppppBk...',
  '...kppkppkppk...',
  '...kppppppppk...',
  '....kRRRRRRk....',
  '...kRRRBBBBRk...',
  '..kpkBBBBBBkpk..',
  '...kBBBBBBBBk...',
  '...kBBaaaaBBk...',
];
const LEGS_STAND = ['....kddkkddk....', '....kddk.kddk...', '...kkkk..kkkk...', '................'];
const LEGS_A = ['....kddkkddk....', '...kddk..kddk...', '..kkkk....kkkk..', '................'];
const LEGS_B = ['....kddddddk....', '.....kdddk......', '.....kkkkk......', '................'];
const LEGS_C = ['....kddkkddk....', '....kddk.kddk...', '....kkk...kkk...', '................'];
const LEGS_JUMP = ['....kddddddk....', '....kdk..kdk....', '................', '................'];

function heroSprite(): PixelSpriteData {
  const idle1 = [...HERO_TOP, ...LEGS_STAND];
  const idle2 = ['................', ...HERO_TOP.slice(0, 11), ...LEGS_STAND];
  return sprite(16, 16, [
    idle1, idle2,
    [...HERO_TOP, ...LEGS_A], [...HERO_TOP, ...LEGS_B], [...HERO_TOP, ...LEGS_C], [...HERO_TOP, ...LEGS_B],
    [...HERO_TOP, ...LEGS_JUMP],
  ], 8);
}

const HERO_CLIPS = [
  { name: 'idle', frames: [0, 1], frameRate: 2, loop: true },
  { name: 'run', frames: [2, 3, 4, 5], frameRate: 10, loop: true },
  { name: 'jump', frames: [6], frameRate: 1, loop: true },
];

const COIN = sprite(8, 8, [
  ['..kkkk..', '.kyYYyk.', 'kyYyyyyk', 'kyYyyyyk', 'kyYyyyyk', 'kyyyyyok', '.kyyyok.', '..kkkk..'],
  ['...kk...', '..kYyk..', '..kYyk..', '..kYyk..', '..kYyk..', '..kyok..', '..kyok..', '...kk...'],
  ['...kk...', '...ky...', '...ky...', '...ky...', '...ky...', '...ky...', '...ko...', '...kk...'],
  ['...kk...', '..kYyk..', '..kYyk..', '..kYyk..', '..kYyk..', '..kyok..', '..kyok..', '...kk...'],
], 8);

const SLIME = sprite(16, 16, [
  [
    '................', '................', '................', '................', '................',
    '......kkkk......', '....kkLLLLkk....', '...kLLcLLLLLk...', '..kLLcLLLLLLLk..',
    '..kLLLkLLLkLLk..', '..kLLLkLLLkLLk..', '.kLLLLLLLLLLLLk.', '.kGLLLLLLLLLLGk.',
    '.kGGGGGGGGGGGGk.', '..kkkkkkkkkkkk..', '................',
  ],
  [
    '................', '................', '................', '................', '................',
    '................', '................', '....kkkkkkkk....', '...kLLcLLLLLLk..',
    '..kLLcLLLLLLLLk.', '.kLLLLkLLLLkLLLk', 'kLLLLLkLLLLkLLLk', 'kGLLLLLLLLLLLLGk',
    'kGGGGGGGGGGGGGGk', '.kkkkkkkkkkkkkk.', '................',
  ],
], 4);

const FLAG = sprite(16, 16, [[
  '..k.............', '..kRRRRk........', '..kRRRRRRk......', '..kRRWRRRRk.....', '..kRRRRRRk......', '..kRRRRk........',
  '..k.............', '..k.............', '..k.............', '..k.............', '..k.............', '..k.............', '..k.............',
  '.kkk............', 'kgggk...........', '................',
], [
  '..k.............', '..kRRRRRk.......', '..kRRRRRRRk.....', '..kRRWRRRRk.....', '..kRRRRRk.......', '..kRRRk.........',
  '..k.............', '..k.............', '..k.............', '..k.............', '..k.............', '..k.............', '..k.............',
  '.kkk............', 'kgggk...........', '................',
]], 3);

const CLOUD = sprite(32, 12, [[
  '................................',
  '...........wwwww................',
  '.........wwWWWWWww......www.....',
  '.......wwWWWWWWWWWw...wwWWWw....',
  '....wwwWWWWWWWWWWWWwwwWWWWWWw...',
  '...wWWWWWWWWWWWWWWWWWWWWWWWWWw..',
  '..wWWWWWWWWWWWWWWWWWWWWWWWWWWWw.',
  '..wllWWWWWWWWWWWWWWWWWWWWWWWlllw',
  '...wlllllWWWWWWWWWWWWWWWllllllw.',
  '....wwwlllllllllllllllllllwwww..',
  '.......wwwwwwwwwwwwwwwwwww......',
  '................................',
]], 1);

const TORCH = sprite(8, 16, [
  ['...y....', '..yYy...', '..yYo...', '..oyo...', '...o....', '..kbk...', '..kok...', '..kbk...', '...b....', '...b....', '...b....', '...b....', '..kbk...', '..kbk...', '..kkk...', '........'],
  ['....y...', '...yY...', '..oYy...', '..oyo...', '...o....', '..kbk...', '..kok...', '..kbk...', '...b....', '...b....', '...b....', '...b....', '..kbk...', '..kbk...', '..kkk...', '........'],
], 6);

const BAT = sprite(16, 16, [
  [
    '................', '................', '................', '.k............k.', 'kVk....kk....kVk', 'kVVk..kVVk..kVVk',
    'kVVVkkVVVVkkVVVk', '.kVVVVVRVRVVVVk.', '..kVVVVVVVVVVk..', '...kkVVVVVVkk...', '.....kVkkVk.....', '......k..k......',
    '................', '................', '................', '................',
  ],
  [
    '................', '................', '................', '................', '.......kk.......', '......kVVk......',
    '...kkkVVVVkkk...', '..kVVVVRVRVVVk..', '.kVVVVVVVVVVVVk.', 'kVVkkVVVVVVkkVVk', 'kVk..kVkkVk..kVk', '.k....k..k....k.',
    '................', '................', '................', '................',
  ],
], 8);

const GEM = sprite(8, 8, [
  ['...k....', '..kAk...', '.kAaak..', 'kAaaaBk.', '.kaaBk..', '..kBk...', '...k....', '........'],
  ['...k....', '..kWk...', '.kAAak..', 'kAaaaBk.', '.kaaBk..', '..kBk...', '...k....', '........'],
], 3);

// ── Platformer tileset (16x16, 7 kare) ──
function platformerTiles(): PixelSpriteData {
  const grass = proceduralTile((x, y, r) => {
    if (y === 0) return 17;
    if (y === 1) return r() < 0.2 ? 18 : 17;
    if (y === 2) return r() < 0.5 ? 16 : 17;
    if (y === 3) return (x * 7) % 5 === 0 ? 16 : r() < 0.3 ? 16 : 11;
    if (y === 15) return 1;
    return r() < 0.1 ? 12 : r() < 0.08 ? 1 : 11;
  }, 11);
  const dirt = proceduralTile((x, y, r) => (y === 15 ? 1 : r() < 0.1 ? 12 : r() < 0.07 ? 1 : 11), 22);
  const brick = proceduralTile((x, y) => {
    const row = Math.floor(y / 4);
    const off = row % 2 ? 4 : 0;
    if (y % 4 === 3 || (x + off) % 8 === 7) return 2;
    if (y % 4 === 0) return 4;
    return 3;
  }, 33);
  const plank = proceduralTile((x, y) => {
    if (y === 0) return 14;
    if (y === 1 || y === 2) return x % 8 === 0 ? 11 : 12;
    if (y === 3) return 11;
    if (y === 4) return 1;
    return 0;
  }, 44);
  const tuft = frame(['................', '................', '................', '................', '................', '................',
    '................', '................', '................', '................', '.....L.....L....', '..L..LL..L.LL...', '..LL.LLL.LLGL.L.',
    '.LGL.LGL.LGGL.L.', '.LGLLGGLLGGGLLGL', '.GGGGGGGGGGGGGGG'], 16, 16);
  const flower = frame(['................', '................', '................', '................', '................', '................',
    '................', '................', '.......RRR......', '......RRyRR.....', '.......RRR......', '........G.......', '......L.G.......',
    '.......LG..L....', '........G.L.....', '........G.......'], 16, 16);
  const stone = proceduralTile((x, y, r) => {
    if (x === 0 || y === 0) return 4;
    if (x === 15 || y === 15) return 2;
    return r() < 0.12 ? 4 : r() < 0.1 ? 2 : 3;
  }, 55);
  return { format: 'nimble-pixel', width: 16, height: 16, palette: [...NIMBLE_PALETTE], frames: [grass, dirt, brick, plank, tuft, flower, stone], fps: 1 };
}

// ── Zindan tileset ──
function dungeonTiles(): PixelSpriteData {
  const floor = proceduralTile((x, y, r) => {
    if (x % 8 === 0 || y % 8 === 0) return 1;
    return r() < 0.15 ? 2 : r() < 0.05 ? 4 : 3;
  }, 7);
  const floor2 = proceduralTile((x, y, r) => {
    if (x % 8 === 0 || y % 8 === 0) return 1;
    return r() < 0.3 ? 2 : r() < 0.08 ? 16 : 3;
  }, 8);
  const wallTop = proceduralTile((x, y, r) => {
    if (y < 3) return y === 0 ? 4 : 3;
    const row = Math.floor((y - 3) / 4);
    const off = row % 2 ? 4 : 0;
    if ((y - 3) % 4 === 3 || (x + off) % 8 === 7) return 1;
    return r() < 0.1 ? 3 : 2;
  }, 9);
  const wall = proceduralTile((x, y, r) => {
    const row = Math.floor(y / 4);
    const off = row % 2 ? 4 : 0;
    if (y % 4 === 3 || (x + off) % 8 === 7) return 1;
    return r() < 0.1 ? 3 : 2;
  }, 10);
  const rug = proceduralTile((x, y) => {
    if (x === 0 || y === 0 || x === 15 || y === 15) return 7;
    if (x === 2 || y === 2 || x === 13 || y === 13) return 13;
    return (x + y) % 4 === 0 ? 9 : 8;
  }, 11);
  const bones = frame(['................', '................', '................', '.....w..........', '....wWw.........', '.....w..w.......',
    '......w.Ww......', '.......wW.......', '......Ww.w......', '.....w..........', '..........ww....', '.........wWWw...', '.........wkkw...',
    '..........ww....', '................', '................'], 16, 16);
  return { format: 'nimble-pixel', width: 16, height: 16, palette: [...NIMBLE_PALETTE], frames: [floor, floor2, wallTop, wall, rug, bones], fps: 1 };
}

// ── Proje oluşturma yardımcıları ──
interface Ctx { project: Project; folders: Record<string, string>; }

function addFolder(ctx: Ctx, name: string): string {
  const id = crypto.randomUUID();
  ctx.project.assets[id] = { id, name, type: 'folder', parentId: null, children: [], createdAt: new Date().toISOString() };
  ctx.project.rootAssetIds.push(id);
  ctx.folders[name] = id;
  return id;
}

function addAsset(ctx: Ctx, folder: string, name: string, type: AssetFolder['type'], content: string): string {
  const id = crypto.randomUUID();
  const parentId = ctx.folders[folder] ?? addFolder(ctx, folder);
  ctx.project.assets[id] = { id, name, type, parentId, children: [], content, createdAt: new Date().toISOString() };
  ctx.project.assets[parentId].children.push(id);
  return id;
}

function scriptId(ctx: Ctx, name: string): string {
  return Object.values(ctx.project.assets).find(a => a.type === 'js' && a.name === name)!.id;
}

function bind(ctx: Ctx, obj: GameObject, script: string, overrides: Record<string, unknown> = {}) {
  const id = scriptId(ctx, script);
  const content = ctx.project.assets[id].content || '';
  obj.scriptBindings.push({ scriptId: id, scriptType: 'js', properties: { ...parseScriptPropertyValues(content), ...overrides } });
}

function comp(type: string, patch: Record<string, unknown> = {}): GameComponent {
  const base = structuredClone(DEFAULT_COMPONENTS[type]);
  return { ...base, properties: { ...base.properties, ...patch } };
}

function spriteObj(name: string, x: number, y: number, spriteId: string, order = 0): GameObject {
  const o = createGameObject(name, null, x, y);
  const sr = o.components.find(c => c.type === 'SpriteRenderer')!;
  sr.properties.spriteId = spriteId;
  sr.properties.sortingOrder = order;
  sr.properties.frame = 0;
  return o;
}

function addObj(scene: Scene, o: GameObject) {
  scene.objects[o.id] = o;
  scene.rootObjects.push(o.id);
  return o;
}

function setAnim(o: GameObject, clips: { name: string; frames: number[]; frameRate: number; loop: boolean }[], current: string | null, playing = true) {
  const ap = o.components.find(c => c.type === 'AnimationPlayer')!;
  ap.properties.clips = clips;
  ap.properties.currentClip = current;
  ap.properties.playing = playing;
}

// ══════════════════════════════════════════════════════════════
//  PİKSEL PLATFORMER
// ══════════════════════════════════════════════════════════════

const PLATFORMER_LEVEL = [
  '',
  '',
  '                                         C C C',
  '                                        =======',
  '                   C                                        C',
  '                  ===        C C                           BBB',
  '                            =====          C   C',
  '           C C                          BBBBBBBBB               C C',
  '          =====                                                =====',
  '                       C            ===',
  '   P                   BB       S              S                  F',
  '  "  *     "     T     BB    " *       "  T *  "    "        T " * ',
  '################   ############### ######################  ##########',
  '################   ############### ######################  ##########',
  '################   ############### ######################  ##########',
];

const PLATFORMER_MAIN = `// ══════════════════════════════════════════════════
//  main.js — Global script: her sahnede çalışır, HUD burada çizilir.
//  Bir dosyayı global yapmak için ilk satırına // @global yazabilirsiniz.
// ══════════════════════════════════════════════════

function start() {
  if (Nimble.getSceneName() === 'Seviye 1') {
    Nimble.state.coins = 0;
    Nimble.state.total = Nimble.findAll('Coin').length;
  }
}

function update(dt) {
  if (Nimble.getSceneName() === 'Seviye 1') {
    Nimble.drawRect(4, 4, 46, 12, 'rgba(15,14,23,0.6)');
    Nimble.drawSprite('Coin', 6, 6, 0);
    Nimble.drawText((Nimble.state.coins || 0) + '/' + (Nimble.state.total || 0), 17, 7, { color: '#ffe27a' });
    Nimble.drawText('EN İYİ ' + Nimble.load('best', 0), Nimble.getWidth() - 6, 7, { align: 'right', color: '#9a9cb8' });
  } else {
    const w = Nimble.getWidth();
    Nimble.drawText('TOPLANAN PARA: ' + (Nimble.state.coins || 0), w / 2, 104, { align: 'center', color: '#ffe27a' });
    if (Math.floor(Nimble.getTime() * 2) % 2 === 0) {
      Nimble.drawText('TEKRAR OYNAMAK İÇİN SPACE', w / 2, 140, { align: 'center', color: '#e8e8f0' });
    }
    if (Nimble.isActionPressed('jump') || Nimble.isActionPressed('action')) {
      Nimble.sfx('select');
      Nimble.loadScene('Seviye 1');
    }
  }
}
`;

function buildPlatformer(): Project {
  const project = createDefaultProject('Piksel Platformer', 'hybrid');
  const ctx: Ctx = { project, folders: {} };
  for (const a of Object.values(project.assets)) if (a.type === 'folder') ctx.folders[a.name] = a.id;
  const mainJs = Object.values(project.assets).find(a => a.name === 'main.js')!;
  mainJs.content = PLATFORMER_MAIN;

  addFolder(ctx, 'Sprites');
  const heroId = addAsset(ctx, 'Sprites', 'Hero', 'sprite', JSON.stringify(heroSprite()));
  const coinId = addAsset(ctx, 'Sprites', 'Coin', 'sprite', JSON.stringify(COIN));
  const slimeId = addAsset(ctx, 'Sprites', 'Slime', 'sprite', JSON.stringify(SLIME));
  const flagId = addAsset(ctx, 'Sprites', 'Flag', 'sprite', JSON.stringify(FLAG));
  const cloudId = addAsset(ctx, 'Sprites', 'Cloud', 'sprite', JSON.stringify(CLOUD));
  const torchId = addAsset(ctx, 'Sprites', 'Torch', 'sprite', JSON.stringify(TORCH));
  const tilesId = addAsset(ctx, 'Sprites', 'Tileset', 'sprite', JSON.stringify(platformerTiles()));

  const scene = project.scenes[0];
  scene.name = 'Seviye 1';
  scene.backgroundColor = '#241f45';
  scene.settings = { pixelPerfect: true, resolution: { x: 320, y: 180 }, gravity: 980, ambientLight: 0.82, ambientColor: '#0b0b1a', vignette: true };

  // Bulutlar (parallax arka plan)
  const clouds: [number, number, number][] = [[40, 30, 0.7], [210, 18, 0.75], [380, 40, 0.65], [560, 24, 0.7], [760, 34, 0.72], [940, 20, 0.68]];
  clouds.forEach(([x, y, f], i) => {
    const o = addObj(scene, spriteObj(`Bulut ${i + 1}`, x, y, cloudId, -20));
    o.components.find(c => c.type === 'SpriteRenderer')!.properties.opacity = 0.35;
    bind(ctx, o, 'Parallax.js', { factor: f, factorY: 0.6 });
  });

  // Seviye tilemap'i
  const cols = Math.max(...PLATFORMER_LEVEL.map(r => r.length));
  const rows = PLATFORMER_LEVEL.length;
  const data = new Array(cols * rows).fill(0);
  const solidAt = (c: number, r: number) => {
    const ch = PLATFORMER_LEVEL[r]?.[c];
    return ch === '#' || ch === 'B';
  };
  const tileMapObj = createGameObject('Seviye', null, 0, 0);
  tileMapObj.components.find(c => c.type === 'SpriteRenderer')!.enabled = false;
  tileMapObj.components.find(c => c.type === 'SpriteRenderer')!.properties.sortingOrder = -5;

  let coinIndex = 0;
  PLATFORMER_LEVEL.forEach((row, r) => {
    [...row].forEach((ch, c) => {
      const cx = c * 16 + 8, cy = r * 16 + 8;
      if (ch === '#') data[r * cols + c] = solidAt(c, r - 1) ? 2 : 1;
      else if (ch === 'B') data[r * cols + c] = 3;
      else if (ch === '=') data[r * cols + c] = 4;
      else if (ch === '"') data[r * cols + c] = 5;
      else if (ch === '*') data[r * cols + c] = 6;
      else if (ch === 'C') {
        const o = spriteObj(`Coin ${++coinIndex}`, cx, cy, coinId, 2);
        o.tag = 'Coin';
        setAnim(o, [], null, true);
        o.components.push(comp('BoxCollider', { isTrigger: true }));
        bind(ctx, o, 'Collectible.js');
        addObj(scene, o);
      } else if (ch === 'S') {
        const o = spriteObj('Slime', cx, cy, slimeId, 3);
        o.tag = 'Enemy';
        setAnim(o, [], null, true);
        o.components.push(comp('Rigidbody'), comp('BoxCollider', { size: { x: 0.8, y: 0.5 }, offset: { x: 0, y: 4 } }));
        bind(ctx, o, 'PatrolEnemy.js');
        addObj(scene, o);
      } else if (ch === 'F') {
        const o = spriteObj('Bayrak', cx, cy, flagId, 1);
        setAnim(o, [], null, true);
        o.components.push(comp('BoxCollider', { isTrigger: true, size: { x: 0.6, y: 1 } }));
        bind(ctx, o, 'Goal.js');
        addObj(scene, o);
      } else if (ch === 'T') {
        const o = spriteObj('Meşale', cx, cy, torchId, 1);
        setAnim(o, [], null, true);
        o.components.push(comp('Light2D', { radius: 70, color: '#ffb35c', intensity: 0.9, flicker: 0.04 }));
        o.components.push(comp('ParticleEmitter', { rate: 6, lifetime: 0.6, speed: 14, spread: 30, angle: -90, gravity: -30, startSize: 2, endSize: 0, startColor: '#ffe27a', endColor: '#f0544f' }));
        bind(ctx, o, 'Torch.js');
        addObj(scene, o);
      }
    });
  });
  tileMapObj.components.push(comp('Tilemap', { tilesetId: tilesId, tileSize: 16, cols, rows, data, solid: true, oneWayTiles: [4], decorTiles: [5, 6] }));
  addObj(scene, tileMapObj);
  // Tilemap'i en arkaya (bulutlardan sonra) taşı
  scene.rootObjects = [...scene.rootObjects.filter(id => id !== tileMapObj.id)];
  scene.rootObjects.splice(clouds.length, 0, tileMapObj.id);

  // Oyuncu
  const spawnRow = PLATFORMER_LEVEL.findIndex(r => r.includes('P'));
  const spawnCol = PLATFORMER_LEVEL[spawnRow].indexOf('P');
  const player = spriteObj('Oyuncu', spawnCol * 16 + 8, spawnRow * 16 + 8, heroId, 5);
  player.tag = 'Player';
  setAnim(player, HERO_CLIPS, 'idle', true);
  player.components.push(comp('Rigidbody'), comp('BoxCollider', { size: { x: 0.5, y: 0.8 }, offset: { x: 0, y: 1.5 } }));
  player.components.push(comp('Light2D', { radius: 90, color: '#9ad8ff', intensity: 0.75, flicker: 0 }));
  bind(ctx, player, 'PlatformerController.js');
  addObj(scene, player);

  // Kamera
  const cam = createGameObject('Kamera', null, player.transform.position.x, 100);
  const camC = cam.components.find(c => c.type === 'Camera2D')!;
  Object.assign(camC.properties, { follow: 'Oyuncu', smoothing: 7, zoom: 1, offset: { x: 24, y: -10 }, useBounds: true, boundsMin: { x: 0, y: -400 }, boundsMax: { x: cols * 16, y: rows * 16 } });
  addObj(scene, cam);

  // Bitiş sahnesi
  const end = createDefaultScene('Bitiş');
  end.backgroundColor = '#0f0e17';
  end.settings = { pixelPerfect: true, resolution: { x: 320, y: 180 }, gravity: 980, ambientLight: 1, scanlines: true, vignette: true };
  const title = createGameObject('Metin', null, 0, -40);
  Object.assign(title.components.find(c => c.type === 'Text')!.properties, { text: 'TEBRİKLER!', size: 3, color: '#ffe27a' });
  title.components.find(c => c.type === 'SpriteRenderer')!.enabled = false;
  addObj(end, title);
  const sub = createGameObject('Metin', null, 0, -14);
  Object.assign(sub.components.find(c => c.type === 'Text')!.properties, { text: 'BAYRAĞA ULAŞTIN', size: 1, color: '#9ad8ff' });
  sub.components.find(c => c.type === 'SpriteRenderer')!.enabled = false;
  addObj(end, sub);
  const fx = createGameObject('Konfeti', null, 0, -90);
  fx.components.find(c => c.type === 'SpriteRenderer')!.enabled = false;
  fx.components.push(comp('ParticleEmitter', { rate: 30, lifetime: 2.4, speed: 30, spread: 180, angle: 90, gravity: 40, startSize: 2, endSize: 2, startColor: '#4fa3ff', endColor: '#f0544f' }));
  addObj(end, fx);
  const endCam = createGameObject('Kamera', null, 0, 0);
  addObj(end, endCam);
  project.scenes.push(end);

  return project;
}

// ══════════════════════════════════════════════════════════════
//  KARANLIK ZİNDAN (top-down)
// ══════════════════════════════════════════════════════════════

const DUNGEON_MAP = [
  'WWWWWWWWWWWWWWWWWWWWWWWWWWWW',
  'W....W...........W........W',
  'W.P..W..G....b...W...G....W',
  'W....W...........W........W',
  'W....WWWW..WWWWWWW..WWW...W',
  'W.........T.....T.........W',
  'W..rrrr...................W',
  'W..rrrr....B.....WWWW..G..W',
  'W..rrrr..........W..W.....W',
  'WWWWW..WWWWWWW...W..W.....W',
  'W..........G.W...WW.W..B..W',
  'W..G.........W............W',
  'W......b.....W....T....G..W',
  'W.....T......W.......b....W',
  'WWWWWWWWWWWWWWWWWWWWWWWWWWWW',
];

const DUNGEON_MAIN = `// ══════════════════════════════════════════════════
//  main.js — Zindan HUD'u ve kazanma kontrolü
// ══════════════════════════════════════════════════

function start() {
  Nimble.state.gems = 0;
  Nimble.state.total = Nimble.findAll('Gem').length;
  Nimble.on('collect', () => {
    if (Nimble.state.gems >= Nimble.state.total) {
      Nimble.sfx('powerup');
      Nimble.flash('#9ad8ff', 0.4);
      Nimble.state.won = true;
    }
  });
}

function update(dt) {
  Nimble.drawRect(4, 4, 58, 12, 'rgba(15,14,23,0.7)');
  Nimble.drawSprite('Gem', 6, 6, 0);
  Nimble.drawText('KRİSTAL ' + (Nimble.state.gems || 0) + '/' + (Nimble.state.total || 0), 16, 7, { color: '#9ad8ff' });
  if (Nimble.state.won) {
    Nimble.drawText('ZİNDANDAN KURTULDUN!', Nimble.getWidth() / 2, 80, { align: 'center', size: 2, color: '#ffe27a' });
    Nimble.drawText('R: YENİDEN', Nimble.getWidth() / 2, 104, { align: 'center', color: '#e8e8f0' });
  }
  if (Nimble.isKeyPressed('r')) Nimble.restart();
}
`;

function buildDungeon(): Project {
  const project = createDefaultProject('Karanlık Zindan', 'hybrid');
  const ctx: Ctx = { project, folders: {} };
  for (const a of Object.values(project.assets)) if (a.type === 'folder') ctx.folders[a.name] = a.id;
  Object.values(project.assets).find(a => a.name === 'main.js')!.content = DUNGEON_MAIN;

  addFolder(ctx, 'Sprites');
  const heroId = addAsset(ctx, 'Sprites', 'Hero', 'sprite', JSON.stringify(heroSprite()));
  const batId = addAsset(ctx, 'Sprites', 'Bat', 'sprite', JSON.stringify(BAT));
  const gemId = addAsset(ctx, 'Sprites', 'Gem', 'sprite', JSON.stringify(GEM));
  const torchId = addAsset(ctx, 'Sprites', 'Torch', 'sprite', JSON.stringify(TORCH));
  const tilesId = addAsset(ctx, 'Sprites', 'DungeonTiles', 'sprite', JSON.stringify(dungeonTiles()));

  const scene = project.scenes[0];
  scene.name = 'Zindan';
  scene.backgroundColor = '#0f0e17';
  scene.settings = { pixelPerfect: true, resolution: { x: 320, y: 180 }, gravity: 0, ambientLight: 0.04, ambientColor: '#05040c', ySort: true, vignette: true };

  const cols = Math.max(...DUNGEON_MAP.map(r => r.length));
  const rows = DUNGEON_MAP.length;
  const floor = new Array(cols * rows).fill(0);
  const walls = new Array(cols * rows).fill(0);
  const isWall = (c: number, r: number) => DUNGEON_MAP[r]?.[c] === 'W';
  const r0 = rng(99);
  DUNGEON_MAP.forEach((row, r) => {
    [...row.padEnd(cols, 'W')].forEach((ch, c) => {
      const cx = c * 16 + 8, cy = r * 16 + 8;
      if (ch === 'W') { walls[r * cols + c] = isWall(c, r + 1) ? 3 : 4; return; }
      floor[r * cols + c] = ch === 'r' ? 5 : ch === 'b' ? 6 : r0() < 0.25 ? 2 : 1;
      if (ch === 'G') {
        const o = spriteObj('Kristal', cx, cy, gemId, 0);
        o.tag = 'Gem';
        setAnim(o, [], null, true);
        o.components.push(comp('BoxCollider', { isTrigger: true }));
        o.components.push(comp('Light2D', { radius: 22, color: '#4fa3ff', intensity: 0.45, flicker: 0.02 }));
        bind(ctx, o, 'Collectible.js', { stateKey: 'gems', sound: 'powerup' });
        addObj(scene, o);
      } else if (ch === 'B') {
        const o = spriteObj('Yarasa', cx, cy, batId, 0);
        o.tag = 'Enemy';
        setAnim(o, [], null, true);
        o.components.push(comp('Rigidbody', { gravityScale: 0 }), comp('BoxCollider', { size: { x: 0.6, y: 0.4 } }));
        bind(ctx, o, 'WanderChaser.js');
        addObj(scene, o);
      } else if (ch === 'T') {
        const o = spriteObj('Meşale', cx, cy, torchId, 0);
        setAnim(o, [], null, true);
        o.components.push(comp('Light2D', { radius: 80, color: '#ffb35c', intensity: 1, flicker: 0.05 }));
        o.components.push(comp('ParticleEmitter', { rate: 8, lifetime: 0.5, speed: 12, spread: 30, angle: -90, gravity: -30, startSize: 2, endSize: 0, startColor: '#ffe27a', endColor: '#f0544f' }));
        bind(ctx, o, 'Torch.js');
        addObj(scene, o);
      } else if (ch === 'P') {
        const o = spriteObj('Oyuncu', cx, cy, heroId, 0);
        o.tag = 'Player';
        setAnim(o, HERO_CLIPS, 'idle', true);
        o.components.push(comp('Rigidbody', { gravityScale: 0 }), comp('BoxCollider', { size: { x: 0.5, y: 0.35 }, offset: { x: 0, y: 5 } }));
        o.components.push(comp('Light2D', { radius: 70, color: '#ffd9a0', intensity: 0.95, flicker: 0.03 }));
        bind(ctx, o, 'TopDownController.js');
        addObj(scene, o);
      }
    });
  });

  const floorObj = createGameObject('Zemin', null, 0, 0);
  floorObj.components.find(c => c.type === 'SpriteRenderer')!.enabled = false;
  floorObj.components.find(c => c.type === 'SpriteRenderer')!.properties.sortingOrder = -20;
  floorObj.components.push(comp('Tilemap', { tilesetId: tilesId, tileSize: 16, cols, rows, data: floor, solid: false }));
  const wallObj = createGameObject('Duvarlar', null, 0, 0);
  wallObj.components.find(c => c.type === 'SpriteRenderer')!.enabled = false;
  wallObj.components.find(c => c.type === 'SpriteRenderer')!.properties.sortingOrder = -10;
  wallObj.components.push(comp('Tilemap', { tilesetId: tilesId, tileSize: 16, cols, rows, data: walls, solid: true }));
  scene.objects[floorObj.id] = floorObj;
  scene.objects[wallObj.id] = wallObj;
  scene.rootObjects.unshift(floorObj.id, wallObj.id);

  const cam = createGameObject('Kamera', null, 40, 40);
  Object.assign(cam.components.find(c => c.type === 'Camera2D')!.properties, { follow: 'Oyuncu', smoothing: 6, zoom: 1, useBounds: true, boundsMin: { x: 0, y: 0 }, boundsMax: { x: cols * 16, y: rows * 16 } });
  addObj(scene, cam);
  return project;
}

export function createTemplateProject(id: TemplateId): Project {
  if (id === 'platformer') return buildPlatformer();
  if (id === 'dungeon') return buildDungeon();
  const p = createDefaultProject('Yeni Proje', 'hybrid');
  const cam = createGameObject('Kamera', null, 0, 0);
  const scene = p.scenes[0];
  scene.objects[cam.id] = cam;
  scene.rootObjects.push(cam.id);
  return p;
}

/** Web sitesi ve dokümantasyon için şablonlardaki gerçek sprite'lar */
export function getShowcaseSprites(): Record<'hero' | 'coin' | 'slime' | 'torch' | 'flag' | 'gem' | 'bat' | 'tiles', PixelSpriteData> {
  return { hero: heroSprite(), coin: COIN, slime: SLIME, torch: TORCH, flag: FLAG, gem: GEM, bat: BAT, tiles: platformerTiles() };
}
