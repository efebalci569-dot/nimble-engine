import type { Scene, GameObject, Vector2, ScriptProperty, AssetFolder, GameComponent, SceneSettings } from './types';
import { getSceneSettings } from './types';
import { SpriteCache, drawSheetFrame, type SpriteSheet } from './assets';
import { sharedAudio, SFX_PRESETS, mutateSfx, type SfxParams } from './audio';
import { ParticleSystem, PARTICLE_PRESETS, type ParticleOptions } from './particles';
import { TweenManager, type EasingName } from './tween';
import { drawPixelText, measurePixelText, type PixelTextOptions } from './pixel-font';
import {
  moveAxis, overlaps, touches, unionBox, raycast as physRaycast, readTilemap, tileAt, worldToCell,
  tileSolidsInArea, TILE_FALLBACK_COLORS, type AABB, type Solid,
} from './physics';
import { compileScript, parseScriptPropertyValues, describeError, type ScriptHooks } from './script-runtime';
import { compileBlockData } from './block-compiler';

export type { ScriptProperty };

interface ScriptInstance {
  objId: string;
  scriptId: string;
  updateFn: (dt: number, thisObj: GameObject, props: Record<string, unknown>) => void;
  startFn?: (thisObj: GameObject, props: Record<string, unknown>) => void;
  properties: Record<string, unknown>;
  /** Nimble 0.2: script içinde tanımlanan tüm yaşam döngüsü kancaları */
  hooks?: ScriptHooks;
  name?: string;
}

type Target = string | GameObject;

export interface GameAPI {
  find: (name: string) => GameObject | undefined;
  findAll: (tag?: string) => GameObject[];
  create: (name: string, x?: number, y?: number) => GameObject;
  destroy: (target: Target) => void;
  setTag: (obj: Target, tag: string) => void;
  setPosition: (obj: Target, x: number, y: number) => void;
  getPosition: (obj: Target) => Vector2;
  setScale: (obj: Target, x: number, y: number) => void;
  setRotation: (obj: Target, degrees: number) => void;
  setColor: (obj: Target, color: string) => void;
  setOpacity: (obj: Target, opacity: number) => void;
  move: (obj: Target, dx: number, dy: number) => void;
  getDelta: () => number;
  getTime: () => number;
  getWidth: () => number;
  getHeight: () => number;
  isKeyDown: (key: string) => boolean;
  isKeyPressed: (key: string) => boolean;
  isMouseDown: () => boolean;
  getMousePosition: () => Vector2;
  log: (...args: unknown[]) => void;
  warn: (...args: unknown[]) => void;
  error: (...args: unknown[]) => void;
  random: (min: number, max: number) => number;
  wait: (seconds: number) => Promise<void>;

  // ── Nimble 0.2 ──
  findByTag: (tag: string) => GameObject | undefined;
  spawn: (template: Target, x?: number, y?: number) => GameObject | undefined;
  setActive: (obj: Target, active: boolean) => void;
  getRotation: (obj: Target) => number;
  getScale: (obj: Target) => Vector2;
  getComponent: (obj: Target, type: string) => Record<string, unknown> | undefined;
  getBounds: (obj: Target) => AABB;
  distance: (a: Target, b: Target) => number;
  // Fizik
  getVelocity: (obj: Target) => Vector2;
  setVelocity: (obj: Target, x: number, y: number) => void;
  addVelocity: (obj: Target, x: number, y: number) => void;
  isGrounded: (obj: Target) => boolean;
  isTouchingWall: (obj: Target) => -1 | 0 | 1;
  overlaps: (a: Target, b: Target) => boolean;
  raycast: (x: number, y: number, dx: number, dy: number, maxDist?: number) => { object: GameObject | undefined; x: number; y: number; distance: number } | null;
  // Animasyon & sprite
  play: (obj: Target, clip: string, restart?: boolean) => void;
  stopAnimation: (obj: Target) => void;
  setFrame: (obj: Target, frame: number) => void;
  getFrame: (obj: Target) => number;
  setSprite: (obj: Target, spriteName: string) => void;
  flip: (obj: Target, flipX: boolean, flipY?: boolean) => void;
  setText: (obj: Target, text: string) => void;
  // Kamera
  getCamera: () => { x: number; y: number; zoom: number };
  setCamera: (x: number, y: number) => void;
  setZoom: (zoom: number) => void;
  follow: (obj: Target | null, smoothing?: number) => void;
  shake: (intensity?: number, duration?: number) => void;
  flash: (color?: string, duration?: number) => void;
  screenToWorld: (x: number, y: number) => Vector2;
  getMouseWorld: () => Vector2;
  // Ses
  playSound: (name: string, opts?: { volume?: number; pitch?: number; loop?: boolean }) => void;
  sfx: (preset: string, opts?: { volume?: number; pitch?: number; vary?: number }) => void;
  playMusic: (name: string, opts?: { volume?: number }) => void;
  stopMusic: () => void;
  setVolume: (v: number) => void;
  // Parçacıklar
  emit: (at: Target | Vector2, preset?: string | ParticleOptions, overrides?: ParticleOptions) => void;
  setEmitting: (obj: Target, emitting: boolean) => void;
  // Tween & zamanlayıcılar
  tween: (obj: Target, props: Record<string, number>, duration: number, easing?: EasingName, opts?: { delay?: number; loop?: boolean; yoyo?: boolean }) => Promise<void>;
  after: (seconds: number, fn: () => void) => number;
  every: (seconds: number, fn: () => void) => number;
  cancel: (id: number) => void;
  setTimeScale: (scale: number) => void;
  pause: () => void;
  resume: () => void;
  isPaused: () => boolean;
  // Sahneler
  loadScene: (name: string) => void;
  restart: () => void;
  getSceneName: () => string;
  // Tilemap
  getTile: (tilemap: Target, col: number, row: number) => number;
  setTile: (tilemap: Target, col: number, row: number, value: number) => void;
  worldToTile: (tilemap: Target, x: number, y: number) => { col: number; row: number };
  // HUD (ekran koordinatları = sanal çözünürlük pikselleri)
  drawText: (text: string, x: number, y: number, opts?: PixelTextOptions) => void;
  drawRect: (x: number, y: number, w: number, h: number, color?: string, filled?: boolean) => void;
  drawSprite: (spriteName: string, x: number, y: number, frame?: number, scale?: number) => void;
  measureText: (text: string, size?: number) => { w: number; h: number };
  // Girdi
  isKeyReleased: (key: string) => boolean;
  isMousePressed: () => boolean;
  isAction: (action: string) => boolean;
  isActionPressed: (action: string) => boolean;
  getAxis: (axis: 'horizontal' | 'vertical') => number;
  setAction: (action: string, keys: string[]) => void;
  // Olaylar & durum
  state: Record<string, unknown>;
  on: (event: string, fn: (data?: unknown) => void) => void;
  off: (event: string, fn: (data?: unknown) => void) => void;
  emitEvent: (event: string, data?: unknown) => void;
  save: (key: string, value: unknown) => void;
  load: <T = unknown>(key: string, fallback?: T) => T;
  // Matematik
  clamp: (v: number, min: number, max: number) => number;
  lerp: (a: number, b: number, t: number) => number;
  chance: (p: number) => boolean;
  pick: <T>(arr: T[]) => T;
  randomInt: (min: number, max: number) => number;
  angleTo: (a: Target, b: Target) => number;
}

type ScriptStartFn = () => void;
type ScriptUpdateFn = (dt: number) => void;
type ScriptKeyDownFn = (key: string) => void;

interface RunningScript {
  start?: ScriptStartFn;
  update?: ScriptUpdateFn;
  onKeyDown?: ScriptKeyDownFn;
  /** Nimble 0.2: global script kancaları */
  hooks?: ScriptHooks;
  onClick?: () => void;
}

interface Timer { id: number; t: number; interval: number | null; fn: () => void; }
type HudCommand = (ctx: CanvasRenderingContext2D) => void;

const OBJECT_COLORS: Record<string, string> = {
  'Kare': '#4a9eff',
  'Daire': '#22c55e',
  'Metin': '#f59e0b',
  'Oyuncu': '#3b82f6',
  'Düşman': '#ef4444',
  'Engel': '#6b7280',
  'Kamera': '#a855f7',
  'Işık': '#fbbf24',
  'Boş Nesne': '#9ca3af',
};

const OBJECT_SHAPES: Record<string, 'rect' | 'circle' | 'diamond' | 'triangle' | 'cross'> = {
  'Kare': 'rect',
  'Daire': 'circle',
  'Metin': 'rect',
  'Oyuncu': 'diamond',
  'Düşman': 'triangle',
  'Engel': 'rect',
  'Kamera': 'cross',
  'Işık': 'diamond',
  'Boş Nesne': 'rect',
};

/** Varsayılan girdi eylemleri — klavye + gamepad */
const DEFAULT_ACTIONS: Record<string, string[]> = {
  left: ['arrowleft', 'a'],
  right: ['arrowright', 'd'],
  up: ['arrowup', 'w'],
  down: ['arrowdown', 's'],
  jump: ['space', 'arrowup', 'w', 'z'],
  action: ['x', 'e', 'enter', 'j'],
  cancel: ['escape', 'c', 'k'],
  pause: ['escape', 'p'],
};
const PAD_BUTTONS: Record<string, number[]> = { jump: [0], action: [2, 1], cancel: [1], pause: [9], up: [12], down: [13], left: [14], right: [15] };
const SPECIAL_COMPONENTS = ['Tilemap', 'Text', 'Light2D', 'Camera2D', 'ParticleEmitter'];
const GAME_KEYS = new Set([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'tab']);

function comp(obj: GameObject, type: string): GameComponent | undefined {
  return obj.components.find(c => c.type === type);
}
function enabledComp(obj: GameObject, type: string): GameComponent | undefined {
  const c = comp(obj, type);
  return c && c.enabled ? c : undefined;
}
function num(v: unknown, d: number): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : d;
}
function vec(v: unknown, d: Vector2): Vector2 {
  if (v && typeof v === 'object' && 'x' in v && 'y' in v) return { x: num((v as Vector2).x, d.x), y: num((v as Vector2).y, d.y) };
  return { ...d };
}
function keyAliases(key: string): string[] {
  const k = key.toLowerCase();
  const out = [k];
  if (k === ' ') out.push('space');
  if (k.startsWith('arrow')) out.push(k.slice(5));
  if (k === 'escape') out.push('esc');
  return out;
}

export class NimbleEngine {
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private animFrameId: number | null = null;
  private lastTime = 0;
  private totalTime = 0;
  private running = false;
  private _scene: Scene | null = null;
  private selectionCallback: ((id: string | null) => void) | null = null;
  private logCallback: ((type: 'log' | 'warn' | 'error', msg: string) => void) | null = null;
  private gridVisible = true;
  private scripts: RunningScript[] = [];
  private scriptInstances: ScriptInstance[] = [];
  private keysDown = new Set<string>();
  private keysJustPressed = new Set<string>();
  private mouseDown = false;
  private mousePosition: Vector2 = { x: 0, y: 0 };
  private originalScene: Scene | null = null;
  private playMode = false;
  private lastFrameDelta = 0;
  private selectedObjectId: string | null = null;

  // ── Nimble 0.2 durum alanları ──
  private assets: Record<string, AssetFolder> = {};
  private scenes: Scene[] = [];
  private playScene: Scene | null = null;
  private pendingScene: string | null = null;
  private sprites = new SpriteCache();
  private particles = new ParticleSystem();
  private tweens = new TweenManager();
  private audio = sharedAudio;
  private timers: Timer[] = [];
  private nextTimerId = 1;
  private hud: HudCommand[] = [];
  private keysJustReleased = new Set<string>();
  private mouseJustPressed = false;
  private actions: Record<string, string[]> = structuredClone(DEFAULT_ACTIONS);
  private padButtons: boolean[] = [];
  private padPrev: boolean[] = [];
  private padAxes: number[] = [];
  private grounded = new Set<string>();
  private walls = new Map<string, -1 | 1>();
  private contacts = new Set<string>();
  private animTime = new Map<string, { clip: string | null; t: number }>();
  private events = new Map<string, Set<(data?: unknown) => void>>();
  private gameState: Record<string, unknown> = {};
  private playCam = { x: 0, y: 0, zoom: 1, followId: null as string | null, smoothing: 6 };
  private shakeT = 0;
  private shakeDur = 0;
  private shakeI = 0;
  private flashT = 0;
  private flashDur = 0;
  private flashColor = '#ffffff';
  private timeScale = 1;
  private paused = false;
  /** Editördeki Duraklat düğmesi */
  setPaused(v: boolean) { this.paused = v; }
  get isPaused() { return this.paused; }
  private viewport = { x: 0, y: 0, scale: 1, w: 320, h: 180 };
  private buffer: HTMLCanvasElement | null = null;
  private lightCanvas: HTMLCanvasElement | null = null;
  private fps = 60;
  private boundScriptsCache = new Map<string, string>();
  private assetPropsCache = new Map<string, ScriptProperty[]>();
  private globalSources: string[] = [];
  private api: GameAPI | null = null;

  get scene() { return this.playMode && this.playScene ? this.playScene : this._scene; }
  get isRunning() { return this.running; }
  get isPlayMode() { return this.playMode; }
  get currentFps() { return Math.round(this.fps); }
  get particleCount() { return this.particles.count; }

  private get settings(): SceneSettings { return getSceneSettings(this.scene); }

  attach(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.resize();
    this.setupInputHandlers();
  }

  detach() {
    this.stop();
    this.removeInputHandlers();
    this.canvas = null;
    this.ctx = null;
  }

  loadScene(scene: Scene) {
    this._scene = scene;
  }

  /** Nimble 0.2: sprite/ses/script çözümlemesi için proje asset'leri */
  setAssets(assets: Record<string, AssetFolder>) {
    this.assets = assets || {};
  }

  /** Nimble 0.2: çalışma zamanında Nimble.loadScene ile geçiş yapılabilecek sahneler */
  setScenes(scenes: Scene[]) {
    this.scenes = scenes || [];
  }

  setSelectedObject(id: string | null) {
    this.selectedObjectId = id;
  }

  resize() {
    if (!this.canvas) return;
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const dpr = window.devicePixelRatio || 1;
    const w = parent.clientWidth;
    const h = parent.clientHeight;
    this.canvas.width = w * dpr;
    this.canvas.height = h * dpr;
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.ctx?.scale(dpr, dpr);
  }

  start() {
    if (this.running || !this.canvas || !this.ctx) return;
    this.running = true;
    this.lastTime = performance.now();
    this.loop();
  }

  stop() {
    this.running = false;
    if (this.animFrameId !== null) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }
  }

  toggleGrid(visible: boolean) {
    this.gridVisible = visible;
  }

  setSelectionCallback(cb: (id: string | null) => void) {
    this.selectionCallback = cb;
  }

  setLogCallback(cb: (type: 'log' | 'warn' | 'error', msg: string) => void) {
    this.logCallback = cb;
  }

  private logError(prefix: string, err: unknown) {
    this.logCallback?.('error', `${prefix}: ${describeError(err)}`);
  }

  enterPlayMode(userScript: string, blockScript?: string, boundScripts?: Map<string, string>, assetProperties?: Map<string, ScriptProperty[]>) {
    if (!this._scene) return;
    this.originalScene = structuredClone(this._scene);
    this.playMode = true;
    this.totalTime = 0;
    this.keysDown.clear();
    this.keysJustPressed.clear();
    this.keysJustReleased.clear();
    this.scripts = [];
    this.scriptInstances = [];
    this.gameState = {};
    this.events.clear();
    this.timeScale = 1;
    this.paused = false;
    this.boundScriptsCache = boundScripts ?? new Map();
    this.assetPropsCache = assetProperties ?? new Map();
    this.globalSources = [userScript, blockScript].filter((s): s is string => !!s && !!s.trim());
    if (typeof document !== 'undefined') (document.activeElement as HTMLElement | null)?.blur?.();

    this.api = this.createAPI();
    this.bootScene(structuredClone(this._scene));
  }

  /** Bir sahneyi çalışma zamanı için hazırlar: scriptleri derler, start() çağırır */
  private bootScene(scene: Scene) {
    this.playScene = scene;
    this.scripts = [];
    this.scriptInstances = [];
    this.particles.clear();
    this.tweens.clear();
    this.timers = [];
    this.grounded.clear();
    this.walls.clear();
    this.contacts.clear();
    this.animTime.clear();
    this.hud = [];
    this.shakeT = 0;
    this.flashT = 0;
    this.initPlayCamera();

    const api = this.api ?? (this.api = this.createAPI());

    // Global scriptler (main.js + blok grafikleri)
    for (const src of this.globalSources) {
      const collected: RunningScript = {};
      try {
        const fn = compileScript(src, []);
        const hooks = fn(
          { ...api, registerUpdate: (f: ScriptUpdateFn) => { collected.update = f; }, registerStart: (f: ScriptStartFn) => { collected.start = f; } },
          null, {},
          (f) => { const prev = collected.start; collected.start = () => { prev?.(); f(); }; },
          (f) => { const prev = collected.update; collected.update = (dt) => { prev?.(dt); f(dt); }; },
          (f) => { collected.onClick = f; },
          (f) => { collected.onKeyDown = f; },
        );
        collected.hooks = hooks;
        this.scripts.push(collected);
      } catch (err) {
        this.logError('Script hatası', err);
      }
    }

    // Nesneye bağlı scriptler
    for (const obj of Object.values(scene.objects)) {
      if (!obj.active) continue;
      this.instantiateObjectScripts(obj);
    }

    for (const instance of this.scriptInstances) this.startInstance(instance);
    for (const script of this.scripts) {
      try { script.start?.(); script.hooks?.start?.(); } catch (err) {
        this.logError('Start hatası', err);
      }
    }

    // AudioSource: playOnStart
    for (const obj of Object.values(scene.objects)) {
      const as = enabledComp(obj, 'AudioSource');
      if (obj.active && as && as.properties.playOnStart && as.properties.sound) {
        this.api.playSound(String(as.properties.sound), { volume: num(as.properties.volume, 1), loop: !!as.properties.loop });
      }
    }
  }

  private instantiateObjectScripts(obj: GameObject): ScriptInstance[] {
    const created: ScriptInstance[] = [];
    if (!obj.scriptBindings || obj.scriptBindings.length === 0) return created;
    const api = this.api ?? (this.api = this.createAPI());
    for (const binding of obj.scriptBindings) {
      const asset = this.assets[binding.scriptId];
      let scriptContent = this.boundScriptsCache.get(binding.scriptId) ?? asset?.content;
      if (!scriptContent) continue;
      if (binding.scriptType === 'nimble' || asset?.type === 'nimble') {
        try { scriptContent = compileBlockData(JSON.parse(scriptContent)); } catch { continue; }
      }
      try {
        const props = {
          ...this.parseScriptProperties(scriptContent, this.assetPropsCache.get(binding.scriptId) ?? asset?.scriptProperties),
          ...(binding.properties || {}),
        };
        const fn = compileScript(scriptContent, Object.keys(props));
        let updateFn: ((dt: number) => void) | null = null;
        let startFn: (() => void) | null = null;
        const registerApi = {
          ...api,
          registerUpdate: (f: (dt: number) => void) => { updateFn = f; },
          registerStart: (f: () => void) => { startFn = f; },
        };
        const hooks = fn(registerApi, obj, props,
          (f) => { startFn = f; }, (f) => { updateFn = f; }, () => {}, () => {});
        const instance: ScriptInstance = {
          objId: obj.id,
          scriptId: binding.scriptId,
          updateFn: (dt) => { (updateFn as ((dt: number) => void) | null)?.(dt); },
          startFn: startFn ? () => { (startFn as () => void)(); } : undefined,
          properties: props,
          hooks,
          name: asset?.name,
        };
        this.scriptInstances.push(instance);
        created.push(instance);
      } catch (err) {
        this.logError(`"${obj.name}" script hatası (${asset?.name ?? 'script'})`, err);
      }
    }
    return created;
  }

  private startInstance(instance: ScriptInstance) {
    const obj = this.scene?.objects[instance.objId];
    if (!obj) return;
    try {
      instance.startFn?.(obj, instance.properties);
      instance.hooks?.start?.call(obj);
    } catch (err) {
      this.logError(`"${obj.name}" start hatası`, err);
    }
  }

  private parseScriptProperties(scriptContent: string, assetProps?: ScriptProperty[]): Record<string, unknown> {
    const props: Record<string, unknown> = {};

    // First, use asset-defined properties if available
    if (assetProps) {
      for (const p of assetProps) {
        props[p.name] = p.defaultValue;
      }
    }

    // Then parse @property comments from script (overrides asset defaults)
    Object.assign(props, parseScriptPropertyValues(scriptContent));

    return props;
  }

  private createObjectAPI(obj: GameObject) {
    const api = this.createAPI();
    return {
      ...api,
      getThis: () => obj,
      getPosition: () => ({ ...obj.transform.position }),
      setPosition: (x: number, y: number) => { obj.transform.position = { x, y }; },
      move: (dx: number, dy: number) => { obj.transform.position.x += dx; obj.transform.position.y += dy; },
    };
  }

  exitPlayMode() {
    const wasPlaying = this.playMode;
    this.playMode = false;
    this.scripts = [];
    this.scriptInstances = [];
    this.keysDown.clear();
    this.keysJustPressed.clear();
    this.keysJustReleased.clear();
    // Nimble 0.2: oyun ayrı bir kopya üzerinde çalışır, editör sahnesi hiç değişmez.
    this.playScene = null;
    this.pendingScene = null;
    this.particles.clear();
    this.tweens.clear();
    this.timers = [];
    this.hud = [];
    if (wasPlaying) this.audio.stopAll();
    this.originalScene = null;
  }

  registerScript(start?: ScriptStartFn, update?: ScriptUpdateFn, onKeyDown?: ScriptKeyDownFn) {
    this.scripts.push({ start, update, onKeyDown });
  }

  // ════════════════════════════════════════════
  //  Yardımcılar
  // ════════════════════════════════════════════

  private findAsset(name: string, types: string[]): AssetFolder | undefined {
    const n = name.toLowerCase();
    const all = Object.values(this.assets);
    return all.find(a => types.includes(a.type) && a.id === name)
      ?? all.find(a => types.includes(a.type) && a.name.toLowerCase() === n)
      ?? all.find(a => types.includes(a.type) && a.name.toLowerCase().replace(/\.[^.]+$/, '') === n);
  }

  private sheetFor(spriteId: string | null | undefined): SpriteSheet | null {
    if (!spriteId) return null;
    const asset = this.assets[spriteId];
    if (asset) return this.sprites.sheet(asset.id, asset.content, asset.meta);
    // Eski davranış: spriteId doğrudan bir görsel URL'si olabilir
    return this.sprites.sheet('url:' + spriteId, spriteId);
  }

  worldPosition(obj: GameObject): Vector2 {
    let x = obj.transform.position.x, y = obj.transform.position.y;
    let p = obj.parent ? this.scene?.objects[obj.parent] : undefined;
    let guard = 0;
    while (p && guard++ < 32) {
      x += p.transform.position.x; y += p.transform.position.y;
      p = p.parent ? this.scene?.objects[p.parent] : undefined;
    }
    return { x, y };
  }

  private isActiveInHierarchy(obj: GameObject): boolean {
    let o: GameObject | undefined = obj;
    let guard = 0;
    while (o && guard++ < 32) {
      if (!o.active) return false;
      o = o.parent ? this.scene?.objects[o.parent] : undefined;
    }
    return true;
  }

  /** Nesnenin çizim boyutu (dünya birimi) */
  objectSize(obj: GameObject): { w: number; h: number } {
    const sr = comp(obj, 'SpriteRenderer');
    const sheet = this.sheetFor(sr?.properties.spriteId as string | null);
    const bw = sheet?.ready ? sheet.frameW : 32;
    const bh = sheet?.ready ? sheet.frameH : 32;
    return { w: Math.abs(bw * obj.transform.scale.x), h: Math.abs(bh * obj.transform.scale.y) };
  }

  /** Nesnenin dünya sınırları (seçim / tıklama için) */
  objectBounds(obj: GameObject): AABB {
    const p = this.worldPosition(obj);
    const tmc = comp(obj, 'Tilemap');
    if (tmc) {
      const tm = readTilemap(tmc.properties);
      return { x: p.x, y: p.y, w: tm.cols * tm.tileSize, h: tm.rows * tm.tileSize };
    }
    const tc = comp(obj, 'Text');
    if (tc && !(comp(obj, 'SpriteRenderer')?.properties.spriteId)) {
      const m = measurePixelText(String(tc.properties.text ?? ''), num(tc.properties.size, 2));
      return { x: p.x - m.w / 2, y: p.y - m.h / 2, w: Math.max(8, m.w), h: Math.max(8, m.h) };
    }
    const s = this.objectSize(obj);
    return { x: p.x - s.w / 2, y: p.y - s.h / 2, w: s.w, h: s.h };
  }

  /** Fizik çarpışma kutusu (BoxCollider varsa ona göre) */
  colliderBox(obj: GameObject): AABB {
    const p = this.worldPosition(obj);
    const s = this.objectSize(obj);
    const bc = enabledComp(obj, 'BoxCollider');
    const size = bc ? vec(bc.properties.size, { x: 1, y: 1 }) : { x: 1, y: 1 };
    const off = bc ? vec(bc.properties.offset, { x: 0, y: 0 }) : { x: 0, y: 0 };
    const w = s.w * Math.abs(size.x), h = s.h * Math.abs(size.y);
    return { x: p.x + off.x - w / 2, y: p.y + off.y - h / 2, w, h };
  }

  private drawList(scene: Scene): GameObject[] {
    const st = getSceneSettings(scene);
    const list = Object.values(scene.objects).filter(o => this.isActiveInHierarchy(o));
    const order = (o: GameObject) => {
      const sr = comp(o, 'SpriteRenderer');
      if (sr && sr.properties.sortingOrder !== undefined) return num(sr.properties.sortingOrder, 0);
      return comp(o, 'Tilemap') ? -10 : 0;
    };
    const rootIndex = new Map(scene.rootObjects.map((id, i) => [id, i]));
    return list.sort((a, b) => {
      const d = order(a) - order(b);
      if (d !== 0) return d;
      if (st.ySort) {
        const ya = this.worldPosition(a).y + this.objectSize(a).h / 2;
        const yb = this.worldPosition(b).y + this.objectSize(b).h / 2;
        if (ya !== yb) return ya - yb;
      }
      return (rootIndex.get(a.id) ?? 9999) - (rootIndex.get(b.id) ?? 9999);
    });
  }

  // ════════════════════════════════════════════
  //  API
  // ════════════════════════════════════════════

  createAPI(): GameAPI {
    const getObj = (target: Target | null | undefined): GameObject | undefined => {
      const scene = this.scene;
      if (!scene || target == null) return undefined;
      if (typeof target === 'string') {
        return scene.objects[target] ?? Object.values(scene.objects).find(o => o.name === target);
      }
      if (typeof target === 'object' && 'id' in target && 'transform' in target) {
        return scene.objects[(target as GameObject).id] ?? (target as GameObject);
      }
      return undefined;
    };
    const rb = (o: GameObject | undefined) => (o ? comp(o, 'Rigidbody') : undefined);

    const api: GameAPI = {
      find: (name) => {
        if (!this.scene) return undefined;
        return Object.values(this.scene.objects).find(o => o.name === name);
      },
      findAll: (tag) => {
        if (!this.scene) return [];
        const objs = Object.values(this.scene.objects);
        return tag ? objs.filter(o => o.tag === tag) : objs;
      },
      create: (name, x = 0, y = 0) => {
        const scene = this.scene;
        if (!scene) throw new Error('Sahne yüklenmemiş');
        const id = crypto.randomUUID();
        const obj: GameObject = {
          id, name, tag: 'Untagged', active: true,
          transform: { position: { x, y }, rotation: 0, scale: { x: 1, y: 1 } },
          components: [
            { type: 'SpriteRenderer', enabled: true, properties: { color: OBJECT_COLORS[name] || '#4a9eff', spriteId: null, flipX: false, flipY: false, opacity: 1, sortingOrder: 0 } },
            { type: 'AnimationPlayer', enabled: true, properties: { clips: [], currentClip: null, playing: false, speed: 1 } },
          ],
          children: [], parent: null, scriptBindings: [],
        };
        scene.objects[id] = obj;
        scene.rootObjects.push(id);
        if (!this.playMode) this.logCallback?.('log', `Nesne oluşturuldu: ${name} @ (${x}, ${y})`);
        return obj;
      },
      destroy: (target) => {
        const scene = this.scene;
        if (!scene) return;
        const obj = getObj(target);
        if (!obj || !scene.objects[obj.id]) return;
        for (const inst of this.scriptInstances.filter(i => i.objId === obj.id)) {
          try { inst.hooks?.onDestroy?.call(obj); } catch (err) { this.logError('onDestroy', err); }
        }
        const removeRec = (o: GameObject) => {
          for (const cid of o.children) { const c = scene.objects[cid]; if (c) removeRec(c); }
          delete scene.objects[o.id];
          this.scriptInstances = this.scriptInstances.filter(i => i.objId !== o.id);
        };
        removeRec(obj);
        scene.rootObjects = scene.rootObjects.filter(id => id !== obj.id);
        if (obj.parent) {
          const parent = scene.objects[obj.parent];
          if (parent) parent.children = parent.children.filter(id => id !== obj.id);
        }
        if (!this.playMode) this.logCallback?.('log', `Nesne silindi: ${obj.name}`);
      },
      setTag: (obj, tag) => { const o = getObj(obj); if (o) o.tag = tag; },
      setPosition: (obj, x, y) => { const o = getObj(obj); if (o) o.transform.position = { x, y }; },
      getPosition: (obj) => getObj(obj)?.transform.position ?? { x: 0, y: 0 },
      setScale: (obj, x, y) => { const o = getObj(obj); if (o) o.transform.scale = { x, y }; },
      setRotation: (obj, deg) => { const o = getObj(obj); if (o) o.transform.rotation = deg; },
      setColor: (obj, color) => {
        const o = getObj(obj);
        if (!o) return;
        const sr = o.components.find(c => c.type === 'SpriteRenderer');
        if (sr) sr.properties.color = color;
        const tx = comp(o, 'Text');
        if (tx) tx.properties.color = color;
      },
      setOpacity: (obj, opacity) => {
        const o = getObj(obj);
        if (!o) return;
        const sr = o.components.find(c => c.type === 'SpriteRenderer');
        if (sr) sr.properties.opacity = opacity;
      },
      move: (obj, dx, dy) => {
        const o = getObj(obj);
        if (!o) return;
        o.transform.position.x += dx;
        o.transform.position.y += dy;
      },
      getDelta: () => this.lastFrameDelta,
      getTime: () => this.totalTime,
      getWidth: () => (this.playMode ? this.settings.resolution.x : this.getDisplaySize().w),
      getHeight: () => (this.playMode ? this.settings.resolution.y : this.getDisplaySize().h),
      isKeyDown: (key) => this.keysDown.has(key.toLowerCase()),
      isKeyPressed: (key) => this.keysJustPressed.has(key.toLowerCase()),
      isMouseDown: () => this.mouseDown,
      getMousePosition: () => ({ ...this.mousePosition }),
      log: (...args) => this.logCallback?.('log', args.map(a => (typeof a === 'object' ? safeJson(a) : String(a))).join(' ')),
      warn: (...args) => this.logCallback?.('warn', args.map(String).join(' ')),
      error: (...args) => this.logCallback?.('error', args.map(String).join(' ')),
      random: (min, max) => Math.random() * (max - min) + min,
      wait: (seconds) => new Promise(resolve => { api.after(seconds, () => resolve()); }),

      // ── Nesneler ──
      findByTag: (tag) => this.scene ? Object.values(this.scene.objects).find(o => o.tag === tag) : undefined,
      spawn: (template, x, y) => {
        const scene = this.scene;
        const src = getObj(template);
        if (!scene || !src) { this.logCallback?.('warn', `spawn: "${String(typeof template === 'string' ? template : template?.name)}" bulunamadı`); return undefined; }
        const clone: GameObject = structuredClone(src);
        clone.id = crypto.randomUUID();
        clone.active = true;
        clone.parent = null;
        clone.children = [];
        const wp = this.worldPosition(src);
        clone.transform.position = { x: x ?? wp.x, y: y ?? wp.y };
        scene.objects[clone.id] = clone;
        scene.rootObjects.push(clone.id);
        if (this.playMode) {
          const insts = this.instantiateObjectScripts(clone);
          insts.forEach(i => this.startInstance(i));
        }
        return clone;
      },
      setActive: (obj, active) => { const o = getObj(obj); if (o) o.active = active; },
      getRotation: (obj) => getObj(obj)?.transform.rotation ?? 0,
      getScale: (obj) => ({ ...(getObj(obj)?.transform.scale ?? { x: 1, y: 1 }) }),
      getComponent: (obj, type) => { const o = getObj(obj); return o ? comp(o, type)?.properties : undefined; },
      getBounds: (obj) => { const o = getObj(obj); return o ? this.colliderBox(o) : { x: 0, y: 0, w: 0, h: 0 }; },
      distance: (a, b) => {
        const oa = getObj(a), ob = getObj(b);
        if (!oa || !ob) return Infinity;
        const pa = this.worldPosition(oa), pb = this.worldPosition(ob);
        return Math.hypot(pa.x - pb.x, pa.y - pb.y);
      },

      // ── Fizik ──
      getVelocity: (obj) => { const r = rb(getObj(obj)); return r ? vec(r.properties.velocity, { x: 0, y: 0 }) : { x: 0, y: 0 }; },
      setVelocity: (obj, x, y) => { const r = rb(getObj(obj)); if (r) r.properties.velocity = { x, y }; },
      addVelocity: (obj, x, y) => {
        const r = rb(getObj(obj));
        if (!r) return;
        const v = vec(r.properties.velocity, { x: 0, y: 0 });
        r.properties.velocity = { x: v.x + x, y: v.y + y };
      },
      isGrounded: (obj) => { const o = getObj(obj); return o ? this.grounded.has(o.id) : false; },
      isTouchingWall: (obj) => { const o = getObj(obj); return o ? (this.walls.get(o.id) ?? 0) : 0; },
      overlaps: (a, b) => {
        const oa = getObj(a), ob = getObj(b);
        if (!oa || !ob) return false;
        return overlaps(this.colliderBox(oa), this.colliderBox(ob));
      },
      raycast: (x, y, dx, dy, maxDist = 1000) => {
        const scene = this.scene;
        if (!scene) return null;
        const area = unionBox({ x, y, w: 1, h: 1 }, { x: x + dx / (Math.hypot(dx, dy) || 1) * maxDist, y: y + dy / (Math.hypot(dx, dy) || 1) * maxDist, w: 1, h: 1 });
        const hit = physRaycast(x, y, dx, dy, maxDist, this.collectSolids(scene, area, null, true));
        return hit ? { object: scene.objects[hit.id], x: hit.x, y: hit.y, distance: hit.distance } : null;
      },

      // ── Animasyon ──
      play: (obj, clip, restart = false) => {
        const o = getObj(obj);
        const ap = o ? comp(o, 'AnimationPlayer') : undefined;
        if (!o || !ap) return;
        if (ap.properties.currentClip !== clip || restart || !ap.properties.playing) {
          ap.properties.currentClip = clip;
          ap.properties.playing = true;
          this.animTime.set(o.id, { clip, t: 0 });
        }
      },
      stopAnimation: (obj) => { const o = getObj(obj); const ap = o ? comp(o, 'AnimationPlayer') : undefined; if (ap) ap.properties.playing = false; },
      setFrame: (obj, frame) => { const o = getObj(obj); const sr = o ? comp(o, 'SpriteRenderer') : undefined; if (sr) sr.properties.frame = frame; },
      getFrame: (obj) => { const o = getObj(obj); return num(o ? comp(o, 'SpriteRenderer')?.properties.frame : 0, 0); },
      setSprite: (obj, spriteName) => {
        const o = getObj(obj);
        const sr = o ? comp(o, 'SpriteRenderer') : undefined;
        const asset = this.findAsset(spriteName, ['sprite']);
        if (sr && asset) sr.properties.spriteId = asset.id;
      },
      flip: (obj, flipX, flipY) => {
        const o = getObj(obj);
        const sr = o ? comp(o, 'SpriteRenderer') : undefined;
        if (!sr) return;
        sr.properties.flipX = flipX;
        if (flipY !== undefined) sr.properties.flipY = flipY;
      },
      setText: (obj, text) => { const o = getObj(obj); const t = o ? comp(o, 'Text') : undefined; if (t) t.properties.text = String(text); },

      // ── Kamera ──
      getCamera: () => ({ x: this.playCam.x, y: this.playCam.y, zoom: this.playCam.zoom }),
      setCamera: (x, y) => { this.playCam.x = x; this.playCam.y = y; this.playCam.followId = null; },
      setZoom: (z) => { this.playCam.zoom = Math.max(0.1, Math.min(16, z)); },
      follow: (obj, smoothing) => {
        const o = obj ? getObj(obj) : undefined;
        this.playCam.followId = o?.id ?? null;
        if (smoothing !== undefined) this.playCam.smoothing = smoothing;
      },
      shake: (intensity = 4, duration = 0.3) => { this.shakeI = intensity; this.shakeDur = duration; this.shakeT = duration; },
      flash: (color = '#ffffff', duration = 0.15) => { this.flashColor = color; this.flashDur = duration; this.flashT = duration; },
      screenToWorld: (x, y) => this.virtualToWorld(x, y),
      getMouseWorld: () => {
        const v = this.mouseVirtual();
        return this.virtualToWorld(v.x, v.y);
      },

      // ── Ses ──
      playSound: (name, opts = {}) => {
        const asset = this.findAsset(name, ['sound', 'audio']);
        if (asset?.type === 'sound') {
          try { this.audio.playSfx(JSON.parse(asset.content || '{}') as SfxParams, opts); } catch { /* */ }
          return;
        }
        if (asset?.type === 'audio' && asset.content) {
          this.audio.playUrl(asset.id, asset.content, { volume: opts.volume, loop: opts.loop, pitch: opts.pitch });
          return;
        }
        const preset = SFX_PRESETS[name];
        if (preset) { this.audio.playSfx(mutateSfx(preset, 0.08), opts); return; }
        this.logCallback?.('warn', `Ses bulunamadı: "${name}"`);
      },
      sfx: (preset, opts = {}) => {
        const p = SFX_PRESETS[preset];
        if (!p) { this.logCallback?.('warn', `SFX ön ayarı yok: "${preset}" (${Object.keys(SFX_PRESETS).join(', ')})`); return; }
        this.audio.playSfx(mutateSfx(p, opts.vary ?? 0.1), opts);
      },
      playMusic: (name, opts = {}) => {
        const asset = this.findAsset(name, ['audio']);
        if (!asset?.content) { this.logCallback?.('warn', `Müzik bulunamadı: "${name}"`); return; }
        if (this.audio.currentMusic === asset.id) return;
        this.audio.playUrl(asset.id, asset.content, { volume: opts.volume ?? 0.6, loop: true, music: true });
      },
      stopMusic: () => this.audio.stopMusic(),
      setVolume: (v) => this.audio.setVolume(v),

      // ── Parçacıklar ──
      emit: (at, preset = 'sparkle', overrides = {}) => {
        let pos: Vector2;
        if (at && typeof at === 'object' && 'x' in at && !('transform' in at)) pos = at as Vector2;
        else { const o = getObj(at as Target); if (!o) return; pos = this.worldPosition(o); }
        const base = typeof preset === 'string' ? (PARTICLE_PRESETS[preset] ?? PARTICLE_PRESETS.sparkle) : preset;
        this.particles.burst(pos.x, pos.y, { ...base, ...overrides });
      },
      setEmitting: (obj, emitting) => { const o = getObj(obj); const pe = o ? comp(o, 'ParticleEmitter') : undefined; if (pe) pe.properties.emitting = emitting; },

      // ── Tween & zamanlayıcılar ──
      tween: (obj, props, duration, easing = 'easeOutQuad', opts = {}) => {
        const o = getObj(obj);
        if (!o) return Promise.resolve();
        const sr = () => comp(o, 'SpriteRenderer');
        const acc = {
          x: { get: () => o.transform.position.x, set: (v: number) => { o.transform.position.x = v; } },
          y: { get: () => o.transform.position.y, set: (v: number) => { o.transform.position.y = v; } },
          rotation: { get: () => o.transform.rotation, set: (v: number) => { o.transform.rotation = v; } },
          scaleX: { get: () => o.transform.scale.x, set: (v: number) => { o.transform.scale.x = v; } },
          scaleY: { get: () => o.transform.scale.y, set: (v: number) => { o.transform.scale.y = v; } },
          scale: { get: () => o.transform.scale.x, set: (v: number) => { o.transform.scale = { x: v, y: v }; } },
          opacity: { get: () => num(sr()?.properties.opacity, 1), set: (v: number) => { const s = sr(); if (s) s.properties.opacity = v; } },
        };
        return this.tweens.add(acc, props, duration, { easing, ownerId: o.id, ...opts }).done;
      },
      after: (seconds, fn) => { const id = this.nextTimerId++; this.timers.push({ id, t: seconds, interval: null, fn }); return id; },
      every: (seconds, fn) => { const id = this.nextTimerId++; this.timers.push({ id, t: seconds, interval: Math.max(0.01, seconds), fn }); return id; },
      cancel: (id) => { this.timers = this.timers.filter(t => t.id !== id); this.tweens.cancel(id); },
      setTimeScale: (s) => { this.timeScale = Math.max(0, s); },
      pause: () => { this.paused = true; },
      resume: () => { this.paused = false; },
      isPaused: () => this.paused,

      // ── Sahneler ──
      loadScene: (name) => { this.pendingScene = name; },
      restart: () => { this.pendingScene = '__restart__'; },
      getSceneName: () => this.scene?.name ?? '',

      // ── Tilemap ──
      getTile: (t, c, r) => { const o = getObj(t); const tm = o ? comp(o, 'Tilemap') : undefined; return tm ? tileAt(readTilemap(tm.properties), c, r) : 0; },
      setTile: (t, c, r, value) => {
        const o = getObj(t);
        const tmc = o ? comp(o, 'Tilemap') : undefined;
        if (!tmc) return;
        const tm = readTilemap(tmc.properties);
        if (c < 0 || r < 0 || c >= tm.cols || r >= tm.rows) return;
        const data = tm.data.length === tm.cols * tm.rows ? tm.data : Array.from({ length: tm.cols * tm.rows }, (_, i) => tm.data[i] || 0);
        data[r * tm.cols + c] = value;
        tmc.properties.data = data;
      },
      worldToTile: (t, x, y) => {
        const o = getObj(t);
        const tmc = o ? comp(o, 'Tilemap') : undefined;
        if (!o || !tmc) return { col: 0, row: 0 };
        const p = this.worldPosition(o);
        const cell = worldToCell(p.x, p.y, readTilemap(tmc.properties), x, y);
        return { col: cell.c, row: cell.r };
      },

      // ── HUD ──
      drawText: (text, x, y, opts = {}) => { this.hud.push(ctx => drawPixelText(ctx, String(text), x, y, { size: 1, shadow: true, ...opts })); },
      drawRect: (x, y, w, h, color = '#ffffff', filled = true) => {
        this.hud.push(ctx => {
          if (filled) { ctx.fillStyle = color; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
          else { ctx.strokeStyle = color; ctx.lineWidth = 1; ctx.strokeRect(Math.round(x) + 0.5, Math.round(y) + 0.5, Math.round(w) - 1, Math.round(h) - 1); }
        });
      },
      drawSprite: (name, x, y, frame = 0, scale = 1) => {
        const asset = this.findAsset(name, ['sprite']);
        if (!asset) return;
        const sheet = this.sprites.sheet(asset.id, asset.content, asset.meta);
        if (!sheet) return;
        this.hud.push(ctx => { drawSheetFrame(ctx, sheet, frame, Math.round(x), Math.round(y), sheet.frameW * scale, sheet.frameH * scale); });
      },
      measureText: (text, size = 1) => measurePixelText(String(text), size),

      // ── Girdi ──
      isKeyReleased: (key) => this.keysJustReleased.has(key.toLowerCase()),
      isMousePressed: () => this.mouseJustPressed,
      isAction: (a) => (this.actions[a] ?? [a]).some(k => this.keysDown.has(k)) || (PAD_BUTTONS[a] ?? []).some(b => this.padButtons[b]) || this.padAxisAction(a),
      isActionPressed: (a) => (this.actions[a] ?? [a]).some(k => this.keysJustPressed.has(k)) || (PAD_BUTTONS[a] ?? []).some(b => this.padButtons[b] && !this.padPrev[b]),
      getAxis: (axis) => {
        const neg = axis === 'horizontal' ? 'left' : 'up';
        const pos = axis === 'horizontal' ? 'right' : 'down';
        let v = (api.isAction(pos) ? 1 : 0) - (api.isAction(neg) ? 1 : 0);
        const a = this.padAxes[axis === 'horizontal' ? 0 : 1] ?? 0;
        if (Math.abs(a) > 0.25) v = a;
        return Math.max(-1, Math.min(1, v));
      },
      setAction: (a, keys) => { this.actions[a] = keys.map(k => k.toLowerCase()); },

      // ── Olaylar & kayıt ──
      state: this.gameState,
      on: (event, fn) => { if (!this.events.has(event)) this.events.set(event, new Set()); this.events.get(event)!.add(fn); },
      off: (event, fn) => { this.events.get(event)?.delete(fn); },
      emitEvent: (event, data) => {
        for (const fn of this.events.get(event) ?? []) {
          try { fn(data); } catch (err) { this.logError(`Olay "${event}"`, err); }
        }
      },
      save: (key, value) => { try { localStorage.setItem('nimble-save:' + key, JSON.stringify(value)); } catch { /* */ } },
      load: <T,>(key: string, fallback?: T): T => {
        try { const v = localStorage.getItem('nimble-save:' + key); return v === null ? (fallback as T) : (JSON.parse(v) as T); } catch { return fallback as T; }
      },

      // ── Matematik ──
      clamp: (v, min, max) => Math.max(min, Math.min(max, v)),
      lerp: (a, b, t) => a + (b - a) * t,
      chance: (p) => Math.random() < p,
      pick: <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)],
      randomInt: (min, max) => Math.floor(Math.random() * (max - min + 1)) + min,
      angleTo: (a, b) => {
        const oa = getObj(a), ob = getObj(b);
        if (!oa || !ob) return 0;
        const pa = this.worldPosition(oa), pb = this.worldPosition(ob);
        return Math.atan2(pb.y - pa.y, pb.x - pa.x) * 180 / Math.PI;
      },
    };
    return api;
  }

  private padAxisAction(a: string): boolean {
    const x = this.padAxes[0] ?? 0, y = this.padAxes[1] ?? 0;
    if (a === 'left') return x < -0.4;
    if (a === 'right') return x > 0.4;
    if (a === 'up') return y < -0.4;
    if (a === 'down') return y > 0.4;
    return false;
  }

  // ════════════════════════════════════════════
  //  Girdi
  // ════════════════════════════════════════════

  private inputEnabled = true;

  /** Klavye girdisini aç/kapat (ör. web sayfasına gömülü oyun sadece odaktayken tuş alsın) */
  setInputEnabled(enabled: boolean) {
    this.inputEnabled = enabled;
    if (!enabled) { this.keysDown.clear(); this.keysJustPressed.clear(); }
  }

  private inputHandler = (e: KeyboardEvent) => {
    if (!this.inputEnabled) return;
    const target = e.target as HTMLElement | null;
    const typing = !!target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
    const raw = e.key.toLowerCase();
    if (this.playMode && !typing && GAME_KEYS.has(raw)) e.preventDefault();
    const keys = keyAliases(raw);
    const key = keys[0];
    if (e.type === 'keydown' && !this.keysDown.has(key)) {
      keys.forEach(k => this.keysJustPressed.add(k));
      if (this.playMode && !typing) {
        for (const script of this.scripts) {
          try { script.onKeyDown?.(key); script.hooks?.onKeyDown?.(key); } catch (err) {
            this.logError('onKeyDown', err);
          }
        }
        for (const inst of this.scriptInstances) {
          const obj = this.scene?.objects[inst.objId];
          if (!obj || !inst.hooks?.onKeyDown) continue;
          try { inst.hooks.onKeyDown.call(obj, key); } catch (err) { this.logError(`"${obj.name}" onKeyDown`, err); }
        }
      }
    }
    if (e.type === 'keydown') keys.forEach(k => this.keysDown.add(k));
    if (e.type === 'keyup') keys.forEach(k => { this.keysDown.delete(k); this.keysJustReleased.add(k); });
  };

  private blurHandler = () => { this.keysDown.clear(); };
  private mouseDownHandler = () => { this.mouseDown = true; this.mouseJustPressed = true; };
  private mouseUpHandler = () => { this.mouseDown = false; };
  private mouseMoveHandler = (e: MouseEvent) => {
    if (!this.canvas) return;
    const rect = this.canvas.getBoundingClientRect();
    this.mousePosition = { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  private setupInputHandlers() {
    window.addEventListener('keydown', this.inputHandler);
    window.addEventListener('keyup', this.inputHandler);
    window.addEventListener('mousedown', this.mouseDownHandler);
    window.addEventListener('mouseup', this.mouseUpHandler);
    window.addEventListener('mousemove', this.mouseMoveHandler);
    window.addEventListener('blur', this.blurHandler);
  }

  private removeInputHandlers() {
    window.removeEventListener('keydown', this.inputHandler);
    window.removeEventListener('keyup', this.inputHandler);
    window.removeEventListener('mousedown', this.mouseDownHandler);
    window.removeEventListener('mouseup', this.mouseUpHandler);
    window.removeEventListener('mousemove', this.mouseMoveHandler);
    window.removeEventListener('blur', this.blurHandler);
  }

  private pollGamepad() {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return;
    this.padPrev = this.padButtons;
    const pad = Array.from(navigator.getGamepads()).find(Boolean);
    if (!pad) { this.padButtons = []; this.padAxes = []; return; }
    this.padButtons = pad.buttons.map(b => b.pressed);
    this.padAxes = [...pad.axes];
  }

  private mouseVirtual(): Vector2 {
    const vp = this.viewport;
    return { x: (this.mousePosition.x - vp.x) / vp.scale, y: (this.mousePosition.y - vp.y) / vp.scale };
  }

  private virtualToWorld(vx: number, vy: number): Vector2 {
    const vp = this.viewport;
    return { x: (vx - vp.w / 2) / this.playCam.zoom + this.playCam.x, y: (vy - vp.h / 2) / this.playCam.zoom + this.playCam.y };
  }

  /** İstemci (ekran) koordinatını dünya koordinatına çevirir — edit ve play modunda çalışır */
  clientToWorld(clientX: number, clientY: number): Vector2 {
    if (!this.canvas) return { x: 0, y: 0 };
    const rect = this.canvas.getBoundingClientRect();
    const sx = clientX - rect.left, sy = clientY - rect.top;
    if (this.playMode) {
      const vp = this.viewport;
      return this.virtualToWorld((sx - vp.x) / vp.scale, (sy - vp.y) / vp.scale);
    }
    return this.screenToWorld({ x: sx, y: sy });
  }

  /** Dünya noktasındaki en üstteki nesneyi bulur */
  pickObjectAt(world: Vector2): GameObject | null {
    const scene = this.scene;
    if (!scene) return null;
    const list = this.drawList(scene).reverse();
    for (const obj of list) {
      const b = this.objectBounds(obj);
      if (world.x >= b.x && world.x <= b.x + b.w && world.y >= b.y && world.y <= b.y + b.h) return obj;
    }
    return null;
  }

  pickObject(clientX: number, clientY: number): string | null {
    return this.pickObjectAt(this.clientToWorld(clientX, clientY))?.id ?? null;
  }

  /** Tilemap boyamak için: tıklanan hücre */
  tilemapCellAt(objId: string, clientX: number, clientY: number): { c: number; r: number } | null {
    const obj = this.scene?.objects[objId];
    const tmc = obj ? comp(obj, 'Tilemap') : undefined;
    if (!obj || !tmc) return null;
    const tm = readTilemap(tmc.properties);
    const p = this.worldPosition(obj);
    const w = this.clientToWorld(clientX, clientY);
    const cell = worldToCell(p.x, p.y, tm, w.x, w.y);
    if (cell.c < 0 || cell.r < 0 || cell.c >= tm.cols || cell.r >= tm.rows) return null;
    return cell;
  }

  handleClick(clientX: number, clientY: number) {
    if (!this.canvas || !this.scene) return;
    const hit = this.pickObject(clientX, clientY);
    if (this.playMode) {
      const obj = hit ? this.scene.objects[hit] : undefined;
      for (const s of this.scripts) {
        try { s.onClick?.(); s.hooks?.onClick?.(obj); } catch (err) { this.logError('onClick', err); }
      }
      if (obj) {
        for (const inst of this.scriptInstances.filter(i => i.objId === obj.id)) {
          try { inst.hooks?.onClick?.call(obj); } catch (err) { this.logError(`"${obj.name}" onClick`, err); }
        }
      }
    }
    this.selectionCallback?.(hit);
  }

  private hitTest(obj: GameObject, px: number, py: number): boolean {
    if (!this._scene || !this.canvas) return false;
    const w = this.screenToWorld({ x: px, y: py });
    const b = this.objectBounds(obj);
    return w.x >= b.x && w.x <= b.x + b.w && w.y >= b.y && w.y <= b.y + b.h;
  }

  worldToScreen(world: Vector2): Vector2 {
    if (!this.canvas || !this._scene) return { x: 0, y: 0 };
    const dpr = window.devicePixelRatio || 1;
    const cam = this._scene.cameraPosition;
    const zoom = this._scene.cameraZoom;
    return {
      x: (world.x - cam.x) * zoom + (this.canvas.width / dpr) / 2,
      y: (world.y - cam.y) * zoom + (this.canvas.height / dpr) / 2,
    };
  }

  screenToWorld(screen: Vector2): Vector2 {
    if (!this.canvas || !this._scene) return { x: 0, y: 0 };
    const dpr = window.devicePixelRatio || 1;
    const cam = this._scene.cameraPosition;
    const zoom = this._scene.cameraZoom;
    return {
      x: (screen.x - (this.canvas.width / dpr) / 2) / zoom + cam.x,
      y: (screen.y - (this.canvas.height / dpr) / 2) / zoom + cam.y,
    };
  }

  zoom(delta: number) {
    if (!this._scene) return;
    this._scene.cameraZoom = Math.max(0.1, Math.min(10, this._scene.cameraZoom + delta));
  }

  resetZoom() {
    if (this._scene) this._scene.cameraZoom = 1;
  }

  panCamera(dx: number, dy: number) {
    if (!this._scene) return;
    this._scene.cameraPosition.x += dx;
    this._scene.cameraPosition.y += dy;
  }

  /** Editör kamerasını bir nesneye odaklar (F tuşu) */
  focusObject(id: string) {
    const obj = this._scene?.objects[id];
    if (!obj || !this._scene) return;
    const b = this.objectBounds(obj);
    this._scene.cameraPosition = { x: b.x + b.w / 2, y: b.y + b.h / 2 };
  }

  getDisplaySize(): { w: number; h: number } {
    const dpr = window.devicePixelRatio || 1;
    return {
      w: (this.canvas?.width ?? 0) / dpr,
      h: (this.canvas?.height ?? 0) / dpr,
    };
  }

  // ════════════════════════════════════════════
  //  Oyun döngüsü
  // ════════════════════════════════════════════

  private loop = () => {
    if (!this.running) return;
    const now = performance.now();
    const rawDt = Math.min((now - this.lastTime) / 1000, 0.05);
    this.lastTime = now;
    if (rawDt > 0) this.fps = this.fps * 0.92 + (1 / rawDt) * 0.08;
    const dt = this.paused ? 0 : rawDt * this.timeScale;
    this.lastFrameDelta = dt;
    this.totalTime += dt;

    if (this.playMode) {
      this.pollGamepad();
      this.hud = [];
      // Update global scripts
      for (const script of this.scripts) {
        try { script.update?.(dt); script.hooks?.update?.(dt); script.hooks?.blockUpdate?.(dt); } catch (err) {
          this.logError('Update', err);
        }
      }

      // Update per-object script instances
      if (this.scene) {
        for (const instance of [...this.scriptInstances]) {
          const obj = this.scene.objects[instance.objId];
          if (obj && obj.active && (instance.updateFn || instance.hooks?.update)) {
            try {
              instance.updateFn(dt, obj, instance.properties);
              instance.hooks?.update?.call(obj, dt);
            } catch (err) {
              this.logCallback?.('error', `"${obj.name}" script update hatası: ${describeError(err)}`);
            }
          }
        }
        if (dt > 0) {
          this.stepPhysics(this.scene, dt);
          this.stepAnimations(this.scene, dt);
          this.stepEmitters(this.scene, dt);
          this.tweens.update(dt);
          this.particles.update(dt);
          this.stepTimers(dt);
        }
        for (const instance of [...this.scriptInstances]) {
          const obj = this.scene.objects[instance.objId];
          if (obj && obj.active && instance.hooks?.lateUpdate) {
            try { instance.hooks.lateUpdate.call(obj, dt); } catch (err) { this.logError(`"${obj.name}" lateUpdate`, err); }
          }
        }
        this.updatePlayCamera(rawDt);
      }
      if (this.pendingScene) this.applyPendingScene();
    }

    this.keysJustPressed.clear();
    this.keysJustReleased.clear();
    this.mouseJustPressed = false;
    this.render();
    this.animFrameId = requestAnimationFrame(this.loop);
  };

  private applyPendingScene() {
    const target = this.pendingScene;
    this.pendingScene = null;
    if (!target) return;
    const current = this.playScene;
    let next: Scene | undefined;
    if (target === '__restart__') {
      next = this.scenes.find(s => s.id === current?.id) ?? (this.originalScene ?? undefined);
    } else {
      next = this.scenes.find(s => s.name === target || s.id === target);
    }
    if (!next) { this.logCallback?.('warn', `Sahne bulunamadı: "${target}"`); return; }
    for (const inst of this.scriptInstances) {
      const obj = current?.objects[inst.objId];
      try { inst.hooks?.onDestroy?.call(obj); } catch { /* */ }
    }
    this.bootScene(structuredClone(next));
    this.logCallback?.('log', `Sahne yüklendi: ${next.name}`);
  }

  private stepTimers(dt: number) {
    if (!this.timers.length) return;
    const fire: Timer[] = [];
    for (const t of this.timers) {
      t.t -= dt;
      if (t.t <= 0) fire.push(t);
    }
    for (const t of fire) {
      if (t.interval) t.t += t.interval;
      else this.timers = this.timers.filter(x => x !== t);
      try { t.fn(); } catch (err) { this.logError('Zamanlayıcı', err); }
    }
  }

  private collectSolids(scene: Scene, area: AABB, exclude: string | null, includeTriggers = false): Solid[] {
    const out: Solid[] = [];
    for (const o of Object.values(scene.objects)) {
      if (o.id === exclude || !this.isActiveInHierarchy(o)) continue;
      const tmc = enabledComp(o, 'Tilemap');
      if (tmc) {
        const p = this.worldPosition(o);
        out.push(...tileSolidsInArea(o.id, p.x, p.y, readTilemap(tmc.properties), area));
        continue;
      }
      const bc = enabledComp(o, 'BoxCollider');
      if (!bc) continue;
      if (bc.properties.isTrigger && !includeTriggers) continue;
      const r = enabledComp(o, 'Rigidbody');
      if (r && !r.properties.isKinematic && !includeTriggers) continue; // dinamik cisimler birbirini itmez
      const box = this.colliderBox(o);
      if (!overlaps(box, { x: area.x - 2, y: area.y - 2, w: area.w + 4, h: area.h + 4 })) continue;
      out.push({ ...box, id: o.id, oneWay: !!bc.properties.oneWay });
    }
    return out;
  }

  private stepPhysics(scene: Scene, dt: number) {
    const gravity = getSceneSettings(scene).gravity;
    const newContacts = new Set<string>();
    const addContact = (a: string, b: string, kind: 'c' | 't') => newContacts.add(a < b ? `${kind}|${a}|${b}` : `${kind}|${b}|${a}`);
    this.grounded.clear();
    this.walls.clear();

    for (const obj of Object.values(scene.objects)) {
      if (!this.isActiveInHierarchy(obj) || obj.parent) continue;
      const r = enabledComp(obj, 'Rigidbody');
      if (!r) continue;
      const v = vec(r.properties.velocity, { x: 0, y: 0 });
      if (r.properties.isKinematic) {
        obj.transform.position.x += v.x * dt;
        obj.transform.position.y += v.y * dt;
        continue;
      }
      v.y += gravity * num(r.properties.gravityScale, 1) * dt;
      const drag = num(r.properties.drag, 0);
      if (drag > 0) v.x *= Math.max(0, 1 - drag * dt);
      const maxFall = num(r.properties.maxFallSpeed, 900);
      if (v.y > maxFall) v.y = maxFall;

      const box = this.colliderBox(obj);
      const dest = { x: box.x + v.x * dt, y: box.y + v.y * dt, w: box.w, h: box.h };
      const solids = this.collectSolids(scene, unionBox(box, dest), obj.id);
      const bounce = num(r.properties.bounce, 0);

      const mx = moveAxis(box, v.x * dt, 'x', solids);
      if (mx.blocked) { this.walls.set(obj.id, v.x > 0 ? 1 : -1); v.x = -v.x * bounce; }
      const my = moveAxis(mx.box, v.y * dt, 'y', solids);
      if (my.blocked) {
        if (v.y > 0) this.grounded.add(obj.id);
        v.y = Math.abs(v.y) > 60 ? -v.y * bounce : 0;
      }
      // Zemin teması (hareketsiz dururken de)
      if (!this.grounded.has(obj.id)) {
        const probe = { x: my.box.x + 1, y: my.box.y + my.box.h, w: my.box.w - 2, h: 1 };
        if (solids.some(s => overlaps(probe, s) && (!s.oneWay || Math.abs(s.y - (my.box.y + my.box.h)) < 0.5))) this.grounded.add(obj.id);
      }
      obj.transform.position.x += my.box.x - box.x;
      obj.transform.position.y += my.box.y - box.y;
      r.properties.velocity = v;
      for (const id of [...mx.hits, ...my.hits]) addContact(obj.id, id, 'c');
    }

    // Tetikleyiciler ve dinamik-dinamik temaslar
    const colliders = Object.values(scene.objects).filter(o => this.isActiveInHierarchy(o) && enabledComp(o, 'BoxCollider'));
    for (let i = 0; i < colliders.length; i++) {
      for (let j = i + 1; j < colliders.length; j++) {
        const a = colliders[i], b = colliders[j];
        const ra = enabledComp(a, 'Rigidbody'), rbb = enabledComp(b, 'Rigidbody');
        if (!ra && !rbb) continue;
        const ta = !!enabledComp(a, 'BoxCollider')!.properties.isTrigger;
        const tb = !!enabledComp(b, 'BoxCollider')!.properties.isTrigger;
        const ba = this.colliderBox(a), bb = this.colliderBox(b);
        if (ta || tb) { if (overlaps(ba, bb)) addContact(a.id, b.id, 't'); }
        else if (ra && rbb && touches(ba, bb, 0)) addContact(a.id, b.id, 'c');
      }
    }

    // Giriş olaylarını tetikle
    for (const key of newContacts) {
      if (this.contacts.has(key)) continue;
      const [kind, a, b] = key.split('|');
      this.fireContact(kind === 't' ? 'onTrigger' : 'onCollision', a, b);
    }
    for (const key of this.contacts) {
      if (newContacts.has(key)) continue;
      const [kind, a, b] = key.split('|');
      if (kind === 't') this.fireContact('onTriggerExit', a, b);
    }
    this.contacts = newContacts;
  }

  private fireContact(hook: 'onCollision' | 'onTrigger' | 'onTriggerExit', a: string, b: string) {
    const scene = this.scene;
    if (!scene) return;
    const oa = scene.objects[a], ob = scene.objects[b];
    for (const [self, other] of [[oa, ob], [ob, oa]] as const) {
      if (!self) continue;
      for (const inst of this.scriptInstances.filter(i => i.objId === self.id)) {
        const fn = inst.hooks?.[hook];
        if (!fn) continue;
        try { fn.call(self, other); } catch (err) { this.logError(`"${self.name}" ${hook}`, err); }
      }
    }
  }

  private stepAnimations(scene: Scene, dt: number) {
    for (const obj of Object.values(scene.objects)) {
      const ap = enabledComp(obj, 'AnimationPlayer');
      const sr = comp(obj, 'SpriteRenderer');
      if (!ap || !sr || !ap.properties.playing) continue;
      const clips = (ap.properties.clips as { name: string; frames: number[]; frameRate: number; loop: boolean }[]) || [];
      const clipName = ap.properties.currentClip as string | null;
      const st = this.animTime.get(obj.id) ?? { clip: clipName, t: 0 };
      if (st.clip !== clipName) { st.clip = clipName; st.t = 0; }
      st.t += dt * num(ap.properties.speed, 1);
      this.animTime.set(obj.id, st);
      const clip = clips.find(c => c.name === clipName) ?? (clipName ? undefined : clips[0]);
      if (clip && clip.frames?.length) {
        let idx = Math.floor(st.t * num(clip.frameRate, 8));
        if (clip.loop !== false) idx %= clip.frames.length;
        else if (idx >= clip.frames.length) { idx = clip.frames.length - 1; }
        sr.properties.frame = clip.frames[idx];
      } else if (!clip && !clips.length) {
        // Klip yoksa sprite'ın tüm karelerini döngüle
        const sheet = this.sheetFor(sr.properties.spriteId as string | null);
        if (sheet && sheet.frameCount > 1) {
          const asset = this.assets[sr.properties.spriteId as string];
          let fps = 8;
          try { fps = num(JSON.parse(asset?.content || '{}').fps, 8); } catch { /* png */ }
          sr.properties.frame = Math.floor(st.t * fps) % sheet.frameCount;
        }
      }
    }
  }

  private stepEmitters(scene: Scene, dt: number) {
    for (const obj of Object.values(scene.objects)) {
      const pe = enabledComp(obj, 'ParticleEmitter');
      if (!pe || !pe.properties.emitting || !this.isActiveInHierarchy(obj)) continue;
      const p = this.worldPosition(obj);
      const pr = pe.properties;
      this.particles.emitContinuous(obj.id, p.x, p.y, num(pr.rate, 20), dt, {
        lifetime: num(pr.lifetime, 1), speed: num(pr.speed, 60), spread: num(pr.spread, 360), angle: num(pr.angle, -90),
        gravity: num(pr.gravity, 0), startSize: num(pr.startSize, 3), endSize: num(pr.endSize, 0),
        startColor: String(pr.startColor || '#ffffff'), endColor: String(pr.endColor || pr.startColor || '#ffffff'),
      }, num(pr.maxParticles, 300));
    }
  }

  private findCameraObject(scene: Scene): GameObject | undefined {
    const objs = Object.values(scene.objects);
    return objs.find(o => o.active && enabledComp(o, 'Camera2D')) ?? objs.find(o => o.active && o.name === 'Kamera');
  }

  private initPlayCamera() {
    const scene = this.playScene;
    if (!scene) return;
    const camObj = this.findCameraObject(scene);
    const cc = camObj ? enabledComp(camObj, 'Camera2D') : undefined;
    const p = camObj ? this.worldPosition(camObj) : { x: scene.cameraPosition.x, y: scene.cameraPosition.y };
    this.playCam = { x: p.x, y: p.y, zoom: cc ? num(cc.properties.zoom, 1) : 1, followId: null, smoothing: cc ? num(cc.properties.smoothing, 6) : 6 };
    const followName = cc ? String(cc.properties.follow || '') : '';
    if (followName) {
      const t = Object.values(scene.objects).find(o => o.name === followName);
      if (t) {
        this.playCam.followId = t.id;
        const tp = this.worldPosition(t);
        const off = vec(cc!.properties.offset, { x: 0, y: 0 });
        this.playCam.x = tp.x + off.x; this.playCam.y = tp.y + off.y;
      }
    }
  }

  private updatePlayCamera(dt: number) {
    const scene = this.scene;
    if (!scene) return;
    const camObj = this.findCameraObject(scene);
    const cc = camObj ? enabledComp(camObj, 'Camera2D') : undefined;
    const target = this.playCam.followId ? scene.objects[this.playCam.followId] : undefined;
    if (target) {
      const tp = this.worldPosition(target);
      const off = cc ? vec(cc.properties.offset, { x: 0, y: 0 }) : { x: 0, y: 0 };
      const k = this.playCam.smoothing <= 0 ? 1 : 1 - Math.exp(-this.playCam.smoothing * dt);
      this.playCam.x += (tp.x + off.x - this.playCam.x) * k;
      this.playCam.y += (tp.y + off.y - this.playCam.y) * k;
    } else if (camObj) {
      // Kamera nesnesi scriptle hareket ettiriliyorsa onu takip et (CameraFollow.js uyumluluğu)
      const p = this.worldPosition(camObj);
      this.playCam.x = p.x; this.playCam.y = p.y;
    }
    if (cc && cc.properties.useBounds) {
      const res = this.settings.resolution;
      const hw = res.x / 2 / this.playCam.zoom, hh = res.y / 2 / this.playCam.zoom;
      const mn = vec(cc.properties.boundsMin, { x: -1000, y: -1000 }), mx = vec(cc.properties.boundsMax, { x: 1000, y: 1000 });
      this.playCam.x = mx.x - mn.x < hw * 2 ? (mn.x + mx.x) / 2 : Math.max(mn.x + hw, Math.min(mx.x - hw, this.playCam.x));
      this.playCam.y = mx.y - mn.y < hh * 2 ? (mn.y + mx.y) / 2 : Math.max(mn.y + hh, Math.min(mx.y - hh, this.playCam.y));
    }
    if (camObj && target) {
      // Kamera nesnesini de güncel tut (scriptler okuyabilsin)
      camObj.transform.position = { x: this.playCam.x, y: this.playCam.y };
    }
    if (this.shakeT > 0) this.shakeT = Math.max(0, this.shakeT - dt);
    if (this.flashT > 0) this.flashT = Math.max(0, this.flashT - dt);
  }

  // ════════════════════════════════════════════
  //  Render
  // ════════════════════════════════════════════

  private render() {
    const { ctx, canvas } = this;
    const scene = this.scene;
    if (!ctx || !canvas || !scene) return;

    if (this.playMode) {
      this.renderPlay(ctx, scene);
      return;
    }

    const dpr = window.devicePixelRatio || 1;
    const w = canvas.width / dpr;
    const h = canvas.height / dpr;
    const st = getSceneSettings(scene);

    ctx.save();
    ctx.clearRect(0, 0, w, h);

    ctx.fillStyle = scene.backgroundColor;
    ctx.fillRect(0, 0, w, h);

    if (this.gridVisible) {
      this.drawGrid(ctx, w, h, scene);
    }

    this.drawWorldAxes(ctx, w, h, scene);

    // Dünya — kamera dönüşümüyle
    ctx.save();
    ctx.imageSmoothingEnabled = !st.pixelPerfect;
    ctx.translate(w / 2, h / 2);
    ctx.scale(scene.cameraZoom, scene.cameraZoom);
    ctx.translate(-scene.cameraPosition.x, -scene.cameraPosition.y);
    const list = this.drawList(scene);
    for (const obj of list) this.drawObjectWorld(ctx, obj, false, true);
    this.drawGameFrame(ctx, scene, st);
    this.drawEditorGizmos(ctx, scene, st);
    ctx.restore();

    for (const obj of list) this.drawObjectOverlay(ctx, obj);

    this.drawCameraOverlay(ctx, w, h, scene);

    if (!this.playMode) {
      this.drawSceneInfo(ctx, w, h, scene);
    }

    ctx.restore();
  }

  private renderPlay(ctx: CanvasRenderingContext2D, scene: Scene) {
    const dpr = window.devicePixelRatio || 1;
    const w = this.canvas!.width / dpr;
    const h = this.canvas!.height / dpr;
    const st = getSceneSettings(scene);
    const vw = Math.max(16, Math.round(st.resolution.x)), vh = Math.max(16, Math.round(st.resolution.y));
    const fit = Math.min(w / vw, h / vh);
    const scale = st.pixelPerfect && fit >= 1 ? Math.floor(fit) : fit;
    const dx = Math.floor((w - vw * scale) / 2), dy = Math.floor((h - vh * scale) / 2);
    this.viewport = { x: dx, y: dy, scale, w: vw, h: vh };

    ctx.save();
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);

    if (st.pixelPerfect) {
      if (!this.buffer) this.buffer = document.createElement('canvas');
      if (this.buffer.width !== vw || this.buffer.height !== vh) { this.buffer.width = vw; this.buffer.height = vh; }
      const b = this.buffer.getContext('2d')!;
      b.setTransform(1, 0, 0, 1, 0, 0);
      b.imageSmoothingEnabled = false;
      this.renderView(b, scene, st, vw, vh, true);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(this.buffer, dx, dy, vw * scale, vh * scale);
    } else {
      ctx.beginPath(); ctx.rect(dx, dy, vw * scale, vh * scale); ctx.clip();
      ctx.translate(dx, dy);
      ctx.scale(scale, scale);
      this.renderView(ctx, scene, st, vw, vh, false);
    }
    ctx.restore();

    this.drawPostFx(ctx, st, dx, dy, vw * scale, vh * scale, scale);

    if (st.showFps) {
      ctx.save();
      drawPixelText(ctx, `${Math.round(this.fps)} FPS  ${this.particles.count}P`, w - 8, 8, { size: 2, color: '#9ad8ff', align: 'right', shadow: true });
      ctx.restore();
    }
  }

  /** Oyun görüntüsünü sanal çözünürlükte çizer: dünya, ışık, HUD */
  private renderView(ctx: CanvasRenderingContext2D, scene: Scene, st: SceneSettings, vw: number, vh: number, snap: boolean) {
    ctx.fillStyle = scene.backgroundColor;
    ctx.fillRect(0, 0, vw, vh);
    const cam = this.playCam;
    let cx = cam.x, cy = cam.y;
    if (this.shakeT > 0 && this.shakeDur > 0) {
      const k = this.shakeT / this.shakeDur;
      cx += (Math.random() * 2 - 1) * this.shakeI * k;
      cy += (Math.random() * 2 - 1) * this.shakeI * k;
    }
    if (snap) { cx = Math.round(cx * cam.zoom) / cam.zoom; cy = Math.round(cy * cam.zoom) / cam.zoom; }

    ctx.save();
    ctx.translate(Math.round(vw / 2), Math.round(vh / 2));
    ctx.scale(cam.zoom, cam.zoom);
    ctx.translate(-cx, -cy);
    for (const obj of this.drawList(scene)) this.drawObjectWorld(ctx, obj, snap, false);
    this.particles.draw(ctx, snap);
    for (const inst of this.scriptInstances) {
      const obj = scene.objects[inst.objId];
      if (obj && inst.hooks?.onDraw) { try { inst.hooks.onDraw.call(obj, ctx); } catch (err) { this.logError('onDraw', err); } }
    }
    if (st.showColliders) this.drawColliders(ctx, scene);
    ctx.restore();

    this.drawLighting(ctx, scene, st, vw, vh, cx, cy);

    // HUD
    ctx.save();
    for (const cmd of this.hud) { try { cmd(ctx); } catch { /* */ } }
    for (const s of this.scripts) { if (s.hooks?.onDraw) { try { s.hooks.onDraw(ctx); } catch (err) { this.logError('onDraw', err); } } }
    ctx.restore();

    if (this.flashT > 0 && this.flashDur > 0) {
      ctx.save();
      ctx.globalAlpha = this.flashT / this.flashDur;
      ctx.fillStyle = this.flashColor;
      ctx.fillRect(0, 0, vw, vh);
      ctx.restore();
    }
  }

  private drawLighting(ctx: CanvasRenderingContext2D, scene: Scene, st: SceneSettings, vw: number, vh: number, cx: number, cy: number) {
    const lights = Object.values(scene.objects).filter(o => this.isActiveInHierarchy(o) && enabledComp(o, 'Light2D'));
    if (st.ambientLight >= 0.999 && lights.length === 0) return;
    const zoom = this.playCam.zoom;
    const toView = (p: Vector2) => ({ x: (p.x - cx) * zoom + vw / 2, y: (p.y - cy) * zoom + vh / 2 });
    if (st.ambientLight < 0.999) {
      if (!this.lightCanvas) this.lightCanvas = document.createElement('canvas');
      const lc = this.lightCanvas;
      if (lc.width !== vw || lc.height !== vh) { lc.width = vw; lc.height = vh; }
      const l = lc.getContext('2d')!;
      l.setTransform(1, 0, 0, 1, 0, 0);
      l.globalCompositeOperation = 'source-over';
      l.clearRect(0, 0, vw, vh);
      l.globalAlpha = 1 - Math.max(0, Math.min(1, st.ambientLight));
      l.fillStyle = st.ambientColor || '#000';
      l.fillRect(0, 0, vw, vh);
      l.globalAlpha = 1;
      l.globalCompositeOperation = 'destination-out';
      for (const o of lights) {
        const lp = enabledComp(o, 'Light2D')!.properties;
        const p = toView(this.worldPosition(o));
        const flick = 1 + (Math.random() - 0.5) * num(lp.flicker, 0) * 2;
        const r = Math.max(1, num(lp.radius, 96) * zoom * flick);
        const g = l.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
        const inten = Math.max(0, Math.min(1, num(lp.intensity, 1)));
        g.addColorStop(0, `rgba(0,0,0,${inten})`);
        g.addColorStop(0.55, `rgba(0,0,0,${inten * 0.8})`);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        l.fillStyle = g;
        l.fillRect(p.x - r, p.y - r, r * 2, r * 2);
      }
      l.globalCompositeOperation = 'source-over';
      ctx.drawImage(lc, 0, 0);
    }
    // Renkli ışık parıltısı
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const o of lights) {
      const lp = enabledComp(o, 'Light2D')!.properties;
      const p = toView(this.worldPosition(o));
      const r = Math.max(1, num(lp.radius, 96) * zoom);
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
      g.addColorStop(0, hexA(String(lp.color || '#ffd9a0'), 0.22 * num(lp.intensity, 1)));
      g.addColorStop(1, hexA(String(lp.color || '#ffd9a0'), 0));
      ctx.fillStyle = g;
      ctx.fillRect(p.x - r, p.y - r, r * 2, r * 2);
    }
    ctx.restore();
  }

  private drawPostFx(ctx: CanvasRenderingContext2D, st: SceneSettings, x: number, y: number, w: number, h: number, scale: number) {
    if (st.scanlines) {
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      const step = Math.max(2, Math.round(scale));
      for (let yy = y; yy < y + h; yy += step) ctx.fillRect(x, yy, w, Math.max(1, Math.floor(step / 2)));
      ctx.restore();
    }
    if (st.vignette) {
      ctx.save();
      const g = ctx.createRadialGradient(x + w / 2, y + h / 2, Math.min(w, h) * 0.35, x + w / 2, y + h / 2, Math.max(w, h) * 0.75);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, 'rgba(0,0,0,0.55)');
      ctx.fillStyle = g;
      ctx.fillRect(x, y, w, h);
      ctx.restore();
    }
  }

  /** Nesneyi dünya koordinatlarında çizer (ctx kamera dönüşümünde olmalı) */
  private drawObjectWorld(ctx: CanvasRenderingContext2D, obj: GameObject, snap: boolean, editor: boolean) {
    const p = this.worldPosition(obj);
    const px = snap ? Math.round(p.x) : p.x;
    const py = snap ? Math.round(p.y) : p.y;

    const tmc = enabledComp(obj, 'Tilemap');
    if (tmc) { this.drawTilemap(ctx, tmc, px, py, editor); }

    const sr = comp(obj, 'SpriteRenderer');
    const spriteId = sr?.properties.spriteId as string | null;
    const special = SPECIAL_COMPONENTS.some(t => comp(obj, t));
    const drawBody = sr && sr.enabled && !tmc && (spriteId || !special || editor);

    if (drawBody && sr) {
      const sheet = this.sheetFor(spriteId);
      const { w, h } = this.objectSize(obj);
      const color = (sr.properties.color as string) || OBJECT_COLORS[obj.name] || '#4a9eff';
      const opacity = num(sr.properties.opacity, 1);
      const gizmo = editor && special && !spriteId;
      ctx.save();
      ctx.translate(px, py);
      if (obj.transform.rotation) ctx.rotate(obj.transform.rotation * Math.PI / 180);
      ctx.globalAlpha = opacity * (gizmo ? 0.35 : 1);
      const fx = (sr.properties.flipX ? -1 : 1) * Math.sign(obj.transform.scale.x || 1);
      const fy = (sr.properties.flipY ? -1 : 1) * Math.sign(obj.transform.scale.y || 1);
      if (sheet?.ready) {
        ctx.scale(fx, fy);
        const ox = snap ? Math.round(-w / 2) : -w / 2;
        const oy = snap ? Math.round(-h / 2) : -h / 2;
        drawSheetFrame(ctx, sheet, num(sr.properties.frame, 0), ox, oy, w, h);
        const tint = sr.properties.tint as string | undefined;
        if (tint) { ctx.globalCompositeOperation = 'source-atop'; ctx.fillStyle = tint; ctx.fillRect(ox, oy, w, h); }
      } else {
        this.drawShape(ctx, OBJECT_SHAPES[obj.name] || 'rect', w, h, color);
      }
      ctx.restore();
    }

    const tx = enabledComp(obj, 'Text');
    if (tx) {
      ctx.save();
      ctx.globalAlpha = num(sr?.properties.opacity, 1);
      drawPixelText(ctx, String(tx.properties.text ?? ''), px, py, {
        size: num(tx.properties.size, 2), color: String(tx.properties.color || '#fff'),
        align: (tx.properties.align as 'left' | 'center' | 'right') || 'center', baseline: 'middle', shadow: !!tx.properties.shadow,
      });
      ctx.restore();
    }
  }

  private drawTilemap(ctx: CanvasRenderingContext2D, tmc: GameComponent, ox: number, oy: number, editor: boolean) {
    const tm = readTilemap(tmc.properties);
    const sheet = this.sheetFor(tm.tilesetId);
    const ts = tm.tileSize;
    // Görünür alanı sınırlamak için mevcut dönüşümü kullan
    const inv = ctx.getTransform().inverse();
    const cw = ctx.canvas.width, ch = ctx.canvas.height;
    const a = inv.transformPoint(new DOMPoint(0, 0)), b = inv.transformPoint(new DOMPoint(cw, ch));
    const c0 = Math.max(0, Math.floor((Math.min(a.x, b.x) - ox) / ts));
    const r0 = Math.max(0, Math.floor((Math.min(a.y, b.y) - oy) / ts));
    const c1 = Math.min(tm.cols - 1, Math.ceil((Math.max(a.x, b.x) - ox) / ts));
    const r1 = Math.min(tm.rows - 1, Math.ceil((Math.max(a.y, b.y) - oy) / ts));
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const t = tm.data[r * tm.cols + c];
        if (!t) continue;
        const x = ox + c * ts, y = oy + r * ts;
        if (sheet?.ready) drawSheetFrame(ctx, sheet, t - 1, x, y, ts, ts);
        else {
          ctx.fillStyle = TILE_FALLBACK_COLORS[(t - 1) % TILE_FALLBACK_COLORS.length];
          ctx.fillRect(x, y, ts, ts);
          ctx.fillStyle = 'rgba(255,255,255,0.12)';
          ctx.fillRect(x, y, ts, 1);
          ctx.fillStyle = 'rgba(0,0,0,0.2)';
          ctx.fillRect(x, y + ts - 1, ts, 1);
        }
      }
    }
    if (editor) {
      ctx.save();
      ctx.strokeStyle = 'rgba(74,158,255,0.35)';
      ctx.lineWidth = 1 / Math.max(0.1, this._scene?.cameraZoom ?? 1);
      ctx.setLineDash([4, 3]);
      ctx.strokeRect(ox, oy, tm.cols * ts, tm.rows * ts);
      ctx.restore();
    }
  }

  private drawColliders(ctx: CanvasRenderingContext2D, scene: Scene) {
    ctx.save();
    ctx.lineWidth = 1 / Math.max(0.1, this.playMode ? this.playCam.zoom : scene.cameraZoom);
    for (const o of Object.values(scene.objects)) {
      if (!this.isActiveInHierarchy(o)) continue;
      const bc = enabledComp(o, 'BoxCollider');
      const r = enabledComp(o, 'Rigidbody');
      if (!bc && !r) continue;
      const b = this.colliderBox(o);
      ctx.strokeStyle = bc?.properties.isTrigger ? 'rgba(242,177,52,0.9)' : this.grounded.has(o.id) ? 'rgba(124,207,90,0.95)' : 'rgba(79,163,255,0.9)';
      ctx.strokeRect(b.x, b.y, b.w, b.h);
    }
    ctx.restore();
  }

  private drawGameFrame(ctx: CanvasRenderingContext2D, scene: Scene, st: SceneSettings) {
    const camObj = this.findCameraObject(scene);
    const cc = camObj ? comp(camObj, 'Camera2D') : undefined;
    let p = camObj ? this.worldPosition(camObj) : { x: scene.cameraPosition.x, y: scene.cameraPosition.y };
    const followName = cc ? String(cc.properties.follow || '') : '';
    if (followName) {
      const t = Object.values(scene.objects).find(o => o.name === followName);
      if (t) p = this.worldPosition(t);
    }
    if (!camObj) return;
    const zoom = cc ? num(cc.properties.zoom, 1) : 1;
    const fw = st.resolution.x / zoom, fh = st.resolution.y / zoom;
    ctx.save();
    ctx.strokeStyle = 'rgba(168,85,247,0.55)';
    ctx.lineWidth = 1 / scene.cameraZoom;
    ctx.setLineDash([6 / scene.cameraZoom, 4 / scene.cameraZoom]);
    ctx.strokeRect(p.x - fw / 2, p.y - fh / 2, fw, fh);
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(168,85,247,0.7)';
    ctx.font = `${10 / scene.cameraZoom}px monospace`;
    ctx.fillText(`Oyun görünümü ${st.resolution.x}×${st.resolution.y}`, p.x - fw / 2 + 3 / scene.cameraZoom, p.y - fh / 2 - 4 / scene.cameraZoom);
    ctx.restore();
  }

  private drawEditorGizmos(ctx: CanvasRenderingContext2D, scene: Scene, st: SceneSettings) {
    if (st.showColliders) this.drawColliders(ctx, scene);
    const sel = this.selectedObjectId ? scene.objects[this.selectedObjectId] : undefined;
    if (!sel) return;
    const z = scene.cameraZoom;
    ctx.save();
    ctx.lineWidth = 1 / z;
    const light = comp(sel, 'Light2D');
    if (light) {
      const p = this.worldPosition(sel);
      ctx.strokeStyle = 'rgba(251,191,36,0.6)';
      ctx.setLineDash([4 / z, 4 / z]);
      ctx.beginPath(); ctx.arc(p.x, p.y, num(light.properties.radius, 96), 0, Math.PI * 2); ctx.stroke();
    }
    if (comp(sel, 'BoxCollider') && !st.showColliders) {
      const b = this.colliderBox(sel);
      ctx.setLineDash([]);
      ctx.strokeStyle = comp(sel, 'BoxCollider')!.properties.isTrigger ? 'rgba(242,177,52,0.9)' : 'rgba(124,207,90,0.9)';
      ctx.strokeRect(b.x, b.y, b.w, b.h);
    }
    const tmc = comp(sel, 'Tilemap');
    if (tmc && z * readTilemap(tmc.properties).tileSize >= 6) {
      const tm = readTilemap(tmc.properties);
      const p = this.worldPosition(sel);
      ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(255,255,255,0.07)';
      ctx.beginPath();
      for (let c = 0; c <= tm.cols; c++) { ctx.moveTo(p.x + c * tm.tileSize, p.y); ctx.lineTo(p.x + c * tm.tileSize, p.y + tm.rows * tm.tileSize); }
      for (let r = 0; r <= tm.rows; r++) { ctx.moveTo(p.x, p.y + r * tm.tileSize); ctx.lineTo(p.x + tm.cols * tm.tileSize, p.y + r * tm.tileSize); }
      ctx.stroke();
    }
    ctx.restore();
  }

  /** Editör katmanı: isim etiketi ve seçim kutusu (ekran koordinatlarında) */
  private drawObjectOverlay(ctx: CanvasRenderingContext2D, obj: GameObject) {
    const b = this.objectBounds(obj);
    const tl = this.worldToScreen({ x: b.x, y: b.y });
    const br = this.worldToScreen({ x: b.x + b.w, y: b.y + b.h });
    const sx = (tl.x + br.x) / 2;
    const objW = br.x - tl.x, objH = br.y - tl.y;
    const sy = (tl.y + br.y) / 2;
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = '10px sans-serif';
    ctx.textAlign = 'center';
    if (!comp(obj, 'Tilemap')) ctx.fillText(obj.name, sx, sy - objH / 2 - 6);
    else { ctx.textAlign = 'left'; ctx.fillText(obj.name, tl.x, tl.y - 6); }

    if (obj.id === this.selectedObjectId) {
      ctx.strokeStyle = 'rgba(74, 158, 255, 0.8)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([3, 3]);
      const selW = objW + 10;
      const selH = objH + 10;
      ctx.strokeRect(sx - selW / 2, sy - selH / 2, selW, selH);
      ctx.setLineDash([]);

      const handleSize = 5;
      ctx.fillStyle = '#4a9eff';
      const handles = [
        [sx - selW / 2, sy - selH / 2],
        [sx + selW / 2, sy - selH / 2],
        [sx - selW / 2, sy + selH / 2],
        [sx + selW / 2, sy + selH / 2],
      ];
      for (const [hx, hy] of handles) {
        ctx.fillRect(hx - handleSize / 2, hy - handleSize / 2, handleSize, handleSize);
      }
    }
    ctx.restore();
  }

  private drawGrid(ctx: CanvasRenderingContext2D, w: number, h: number, scene: Scene) {
    const zoom = scene.cameraZoom;
    const cam = scene.cameraPosition;
    const gridSize = 32 * zoom;
    if (gridSize < 3) return;

    const offsetX = (-cam.x * zoom + w / 2) % gridSize;
    const offsetY = (-cam.y * zoom + h / 2) % gridSize;

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.035)';
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    for (let x = offsetX; x < w; x += gridSize) {
      ctx.moveTo(Math.floor(x) + 0.5, 0);
      ctx.lineTo(Math.floor(x) + 0.5, h);
    }
    for (let y = offsetY; y < h; y += gridSize) {
      ctx.moveTo(0, Math.floor(y) + 0.5);
      ctx.lineTo(w, Math.floor(y) + 0.5);
    }
    ctx.stroke();
  }

  private drawWorldAxes(ctx: CanvasRenderingContext2D, w: number, h: number, scene: Scene) {
    const zoom = scene.cameraZoom;
    const cam = scene.cameraPosition;
    const originX = w / 2 - cam.x * zoom;
    const originY = h / 2 - cam.y * zoom;

    ctx.save();

    ctx.strokeStyle = 'rgba(244, 67, 54, 0.4)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, Math.floor(originY) + 0.5);
    ctx.lineTo(w, Math.floor(originY) + 0.5);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(76, 175, 80, 0.4)';
    ctx.beginPath();
    ctx.moveTo(Math.floor(originX) + 0.5, 0);
    ctx.lineTo(Math.floor(originX) + 0.5, h);
    ctx.stroke();

    ctx.fillStyle = 'rgba(244, 67, 54, 0.7)';
    ctx.beginPath();
    ctx.moveTo(w - 4, Math.floor(originY) - 4);
    ctx.lineTo(w, Math.floor(originY));
    ctx.lineTo(w - 4, Math.floor(originY) + 4);
    ctx.fill();

    ctx.fillStyle = 'rgba(76, 175, 80, 0.7)';
    ctx.beginPath();
    ctx.moveTo(Math.floor(originX) - 4, 4);
    ctx.lineTo(Math.floor(originX), 0);
    ctx.lineTo(Math.floor(originX) + 4, 4);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
    ctx.font = '9px monospace';
    ctx.fillText('X', w - 12, Math.floor(originY) - 6);
    ctx.fillText('Y', Math.floor(originX) + 6, 12);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.beginPath();
    ctx.arc(Math.floor(originX), Math.floor(originY), 3, 0, Math.PI * 2);
    ctx.fill();

    if (zoom >= 0.5) {
      const step = gridSizeLabel(zoom);
      const gridStep = 32 * zoom * step;
      if (gridStep > 20) {
        const startWorldX = Math.floor((-w / 2 + cam.x * zoom) / gridStep) * (32 * step);
        const endWorldX = Math.ceil((w / 2 + cam.x * zoom) / gridStep) * (32 * step);
        const startWorldY = Math.floor((-h / 2 + cam.y * zoom) / gridStep) * (32 * step);
        const endWorldY = Math.ceil((h / 2 + cam.y * zoom) / gridStep) * (32 * step);

        ctx.fillStyle = 'rgba(255,255,255,0.2)';
        ctx.font = '8px monospace';
        ctx.textAlign = 'center';

        for (let wx = startWorldX; wx <= endWorldX; wx += 32 * step) {
          if (wx === 0) continue;
          const sx = wx * zoom + w / 2 - cam.x * zoom;
          if (sx > 10 && sx < w - 10) {
            ctx.fillText(String(wx), sx, Math.floor(originY) + 12);
          }
        }

        ctx.textAlign = 'right';
        for (let wy = startWorldY; wy <= endWorldY; wy += 32 * step) {
          if (wy === 0) continue;
          const sy = wy * zoom + h / 2 - cam.y * zoom;
          if (sy > 10 && sy < h - 10) {
            ctx.fillText(String(wy), Math.floor(originX) - 6, sy + 3);
          }
        }
      }
    }

    ctx.restore();
  }

  private drawCameraOverlay(ctx: CanvasRenderingContext2D, w: number, h: number, scene: Scene) {
    if (this.playMode) return;

    const margin = 20;
    ctx.save();

    ctx.strokeStyle = 'rgba(74, 158, 255, 0.15)';
    ctx.lineWidth = 1;
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(margin, margin, w - margin * 2, h - margin * 2);
    ctx.setLineDash([]);

    ctx.fillStyle = 'rgba(74, 158, 255, 0.3)';
    ctx.font = '10px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`Kamera: ${Math.round(scene.cameraPosition.x)}, ${Math.round(scene.cameraPosition.y)}`, margin + 4, margin + 14);

    ctx.textAlign = 'right';
    ctx.fillText(`Yakınlaştırma: ${Math.round(scene.cameraZoom * 100)}%`, w - margin - 4, margin + 14);

    const cornerSize = 8;
    ctx.strokeStyle = 'rgba(74, 158, 255, 0.5)';
    ctx.lineWidth = 2;

    const corners = [
      [margin, margin], [w - margin, margin],
      [margin, h - margin], [w - margin, h - margin],
    ];

    for (const [cx, cy] of corners) {
      const dx = cx < w / 2 ? 1 : -1;
      const dy = cy < h / 2 ? 1 : -1;
      ctx.beginPath();
      ctx.moveTo(cx + dx * cornerSize, cy);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx, cy + dy * cornerSize);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawSceneInfo(ctx: CanvasRenderingContext2D, w: number, h: number, scene: Scene) {
    ctx.save();

    const zoom = scene.cameraZoom;
    const cam = scene.cameraPosition;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.fillRect(8, h - 28, 180, 20);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.font = '10px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`Kamera: (${Math.round(cam.x)}, ${Math.round(cam.y)})  Zoom: ${Math.round(zoom * 100)}%`, 14, h - 14);

    ctx.restore();
  }

  /** @deprecated 0.1 ekran-uzayı çizimi; 0.2'de drawObjectWorld + drawObjectOverlay kullanılır */
  private drawGameObject(ctx: CanvasRenderingContext2D, obj: GameObject, scene: Scene, w: number, h: number) {
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.scale(scene.cameraZoom, scene.cameraZoom);
    ctx.translate(-scene.cameraPosition.x, -scene.cameraPosition.y);
    this.drawObjectWorld(ctx, obj, false, !this.playMode);
    ctx.restore();
    if (!this.playMode) this.drawObjectOverlay(ctx, obj);
  }

  private drawShape(ctx: CanvasRenderingContext2D, shape: string, w: number, h: number, color: string) {
    const halfW = w / 2;
    const halfH = h / 2;

    switch (shape) {
      case 'circle':
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.ellipse(0, 0, halfW, halfH, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.15)';
        ctx.lineWidth = 1;
        ctx.stroke();
        break;
      case 'diamond':
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(0, -halfH);
        ctx.lineTo(halfW, 0);
        ctx.lineTo(0, halfH);
        ctx.lineTo(-halfW, 0);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.15)';
        ctx.lineWidth = 1;
        ctx.stroke();
        break;
      case 'triangle':
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(0, -halfH);
        ctx.lineTo(halfW, halfH);
        ctx.lineTo(-halfW, halfH);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.15)';
        ctx.lineWidth = 1;
        ctx.stroke();
        break;
      case 'cross':
        ctx.strokeStyle = color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-halfW, 0);
        ctx.lineTo(halfW, 0);
        ctx.moveTo(0, -halfH);
        ctx.lineTo(0, halfH);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.1)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(0, 0, Math.min(halfW, halfH) * 0.6, 0, Math.PI * 2);
        ctx.stroke();
        break;
      default:
        ctx.fillStyle = color;
        ctx.fillRect(-halfW, -halfH, w, h);
        ctx.strokeStyle = 'rgba(255,255,255,0.15)';
        ctx.lineWidth = 1;
        ctx.strokeRect(-halfW, -halfH, w, h);
        break;
    }
  }
}

function gridSizeLabel(zoom: number): number {
  if (zoom >= 4) return 1;
  if (zoom >= 2) return 2;
  if (zoom >= 0.8) return 4;
  if (zoom >= 0.4) return 8;
  return 16;
}

function hexA(hex: string, a: number): string {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map(c => c + c).join('') : h.padEnd(6, '0');
  const n = parseInt(full.slice(0, 6), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${Math.max(0, Math.min(1, a))})`;
}

function safeJson(v: unknown): string {
  try { return JSON.stringify(v); } catch { return String(v); }
}
