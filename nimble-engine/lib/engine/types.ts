import { LIBRARY_SCRIPTS } from './script-library';

export interface Vector2 { x: number; y: number; }
export interface Transform { position: Vector2; rotation: number; scale: Vector2; }
export interface AnimationClip { name: string; frames: number[]; frameRate: number; loop: boolean; }

export interface GameComponent {
  type: string;
  enabled: boolean;
  properties: Record<string, unknown>;
}

export interface ScriptBinding {
  scriptId: string;
  scriptType: 'js' | 'nimble';
  properties?: Record<string, unknown>;
}

export interface GameObject {
  id: string;
  name: string;
  tag: string;
  active: boolean;
  transform: Transform;
  components: GameComponent[];
  children: string[];
  parent: string | null;
  scriptBindings: ScriptBinding[];
}

export interface Scene {
  id: string;
  name: string;
  objects: Record<string, GameObject>;
  rootObjects: string[];
  backgroundColor: string;
  cameraPosition: Vector2;
  cameraZoom: number;
  /** Nimble 0.2+: piksel sanat, fizik, ışık ve post-efekt ayarları (opsiyonel, varsayılanlar getSceneSettings ile doldurulur) */
  settings?: Partial<SceneSettings>;
}

export interface SceneSettings {
  /** Oyun modunda sanal çözünürlükte çiz, tam sayı ölçekle büyüt (keskin pikseller) */
  pixelPerfect: boolean;
  /** Sanal oyun çözünürlüğü (ör. 320x180) */
  resolution: Vector2;
  /** Fizik yerçekimi (piksel/sn²) */
  gravity: number;
  /** Ortam ışığı: 1 = tam aydınlık, 0 = zifiri karanlık */
  ambientLight: number;
  ambientColor: string;
  scanlines: boolean;
  vignette: boolean;
  showColliders: boolean;
  showFps: boolean;
  snapToGrid: boolean;
  gridSize: number;
  /** Top-down oyunlar için: nesneleri Y konumuna göre sırala */
  ySort: boolean;
}

export type ProjectMode = 'block' | 'code' | 'hybrid';
export type AssetType = 'folder' | 'js' | 'nimble' | 'sprite' | 'scene' | 'sound' | 'audio' | 'map';

export interface ScriptProperty {
  name: string;
  type: 'number' | 'string' | 'boolean' | 'vector2';
  defaultValue: number | string | boolean | { x: number; y: number };
  label?: string;
  min?: number;
  max?: number;
  step?: number;
}

export interface AssetFolder {
  id: string;
  name: string;
  type: AssetType;
  parentId: string | null;
  children: string[];
  content?: string;
  scriptProperties?: ScriptProperty[];
  /** Ek meta veri (ör. içe aktarılan PNG için frameWidth / frameHeight) */
  meta?: Record<string, unknown>;
  createdAt: string;
}

export interface Project {
  id: string;
  name: string;
  mode: ProjectMode;
  scenes: Scene[];
  activeSceneId: string;
  assets: Record<string, AssetFolder>;
  rootAssetIds: string[];
  createdAt: string;
}

export const OBJECT_COLORS: Record<string, string> = {
  'Kare': '#4a9eff', 'Daire': '#22c55e', 'Metin': '#f59e0b',
  'Oyuncu': '#3b82f6', 'Düşman': '#ef4444', 'Engel': '#6b7280',
  'Kamera': '#a855f7', 'Işık': '#fbbf24', 'Boş Nesne': '#9ca3af',
};

export const DEFAULT_COMPONENTS: Record<string, GameComponent> = {
  SpriteRenderer: { type: 'SpriteRenderer', enabled: true, properties: { color: '#ffffff', spriteId: null, flipX: false, flipY: false, opacity: 1, sortingOrder: 0 } },
  AnimationPlayer: { type: 'AnimationPlayer', enabled: true, properties: { clips: [] as AnimationClip[], currentClip: null, playing: false, speed: 1 } },
  Rigidbody: { type: 'Rigidbody', enabled: true, properties: { mass: 1, gravityScale: 1, isKinematic: false, velocity: { x: 0, y: 0 } as Vector2 } },
  BoxCollider: { type: 'BoxCollider', enabled: true, properties: { offset: { x: 0, y: 0 } as Vector2, size: { x: 1, y: 1 } as Vector2, isTrigger: false } },
  // ── Nimble 0.2 bileşenleri ──
  Tilemap: { type: 'Tilemap', enabled: true, properties: { tilesetId: null, tileSize: 16, cols: 20, rows: 12, data: [] as number[], solid: true, color: '#5b6ee1' } },
  ParticleEmitter: { type: 'ParticleEmitter', enabled: true, properties: { emitting: true, rate: 20, lifetime: 1, speed: 60, spread: 360, angle: -90, gravity: 0, startSize: 3, endSize: 0, startColor: '#ffd23f', endColor: '#ff4f4f', maxParticles: 300 } },
  Camera2D: { type: 'Camera2D', enabled: true, properties: { zoom: 1, follow: '', smoothing: 6, offset: { x: 0, y: 0 } as Vector2, useBounds: false, boundsMin: { x: -1000, y: -1000 } as Vector2, boundsMax: { x: 1000, y: 1000 } as Vector2 } },
  Light2D: { type: 'Light2D', enabled: true, properties: { radius: 96, color: '#ffd9a0', intensity: 1, flicker: 0.05 } },
  Text: { type: 'Text', enabled: true, properties: { text: 'Merhaba', color: '#ffffff', size: 2, align: 'center', shadow: true } },
  AudioSource: { type: 'AudioSource', enabled: true, properties: { sound: '', playOnStart: false, loop: false, volume: 1 } },
};

/** Inspector'da "Bileşen Ekle" menüsünde gösterilen bileşenler */
export const ADDABLE_COMPONENTS: { type: string; label: string; desc: string }[] = [
  { type: 'SpriteRenderer', label: 'Sprite Renderer', desc: 'Sprite / şekil çizer' },
  { type: 'AnimationPlayer', label: 'Animation Player', desc: 'Kare animasyonları' },
  { type: 'Rigidbody', label: 'Rigidbody', desc: 'Yerçekimi ve hız' },
  { type: 'BoxCollider', label: 'Box Collider', desc: 'Çarpışma kutusu' },
  { type: 'Tilemap', label: 'Tilemap', desc: 'Karo haritası (seviye)' },
  { type: 'ParticleEmitter', label: 'Particle Emitter', desc: 'Parçacık efekti' },
  { type: 'Camera2D', label: 'Camera 2D', desc: 'Oyun kamerası' },
  { type: 'Light2D', label: 'Light 2D', desc: 'Noktasal ışık' },
  { type: 'Text', label: 'Text', desc: 'Piksel yazı' },
  { type: 'AudioSource', label: 'Audio Source', desc: 'Ses kaynağı' },
];

export const DEFAULT_SCENE_SETTINGS: SceneSettings = {
  pixelPerfect: true,
  resolution: { x: 320, y: 180 },
  gravity: 900,
  ambientLight: 1,
  ambientColor: '#0b0b1a',
  scanlines: false,
  vignette: false,
  showColliders: false,
  showFps: false,
  snapToGrid: false,
  gridSize: 16,
  ySort: false,
};

export function getSceneSettings(scene: Scene | null | undefined): SceneSettings {
  return { ...DEFAULT_SCENE_SETTINGS, ...(scene?.settings || {}) };
}

/** Nesne ismine göre otomatik eklenen ekstra bileşenler (Metin, Kamera, Işık) */
export function extraComponentsForName(name: string): GameComponent[] {
  if (name === 'Metin') return [structuredClone(DEFAULT_COMPONENTS.Text)];
  if (name === 'Kamera') return [structuredClone(DEFAULT_COMPONENTS.Camera2D)];
  if (name === 'Işık') return [structuredClone(DEFAULT_COMPONENTS.Light2D)];
  return [];
}

export function createGameObject(name: string, parent?: string | null, offsetX = 0, offsetY = 0): GameObject {
  return {
    id: crypto.randomUUID(), name, tag: 'Untagged', active: true,
    transform: { position: { x: offsetX, y: offsetY }, rotation: 0, scale: { x: 1, y: 1 } },
    components: [
      { type: 'SpriteRenderer', enabled: true, properties: { color: OBJECT_COLORS[name] || '#4a9eff', spriteId: null, flipX: false, flipY: false, opacity: 1, sortingOrder: 0 } },
      structuredClone(DEFAULT_COMPONENTS.AnimationPlayer),
      ...extraComponentsForName(name),
    ],
    children: [], parent: parent ?? null, scriptBindings: [],
  };
}

export function createDefaultScene(name: string): Scene {
  return { id: crypto.randomUUID(), name, objects: {}, rootObjects: [], backgroundColor: '#1a1a2e', cameraPosition: { x: 0, y: 0 }, cameraZoom: 1 };
}

// Property definitions for scripts (Unity-style inspector fields)
const PLAYER_MOVEMENT_PROPS = [
  { name: 'moveSpeed', type: 'number', defaultValue: 200, label: 'Hareket Hızı', min: 0, max: 1000, step: 10 },
  { name: 'jumpForce', type: 'number', defaultValue: -350, label: 'Zıplama Kuvveti', min: -1000, max: 0, step: 10 },
  { name: 'gravity', type: 'number', defaultValue: 800, label: 'Yerçekimi', min: 0, max: 2000, step: 50 },
  { name: 'groundY', type: 'number', defaultValue: 300, label: 'Zemin Y', min: -1000, max: 1000, step: 10 },
] as const;

const ENEMY_AI_PROPS = [
  { name: 'moveSpeed', type: 'number', defaultValue: 100, label: 'Hareket Hızı', min: 0, max: 500, step: 10 },
  { name: 'detectRange', type: 'number', defaultValue: 300, label: 'Algılama Menzili', min: 0, max: 1000, step: 10 },
  { name: 'attackRange', type: 'number', defaultValue: 30, label: 'Saldırı Menzili', min: 0, max: 200, step: 5 },
] as const;

const CAMERA_FOLLOW_PROPS = [
  { name: 'lerpSpeed', type: 'number', defaultValue: 5, label: 'Takip Hızı (Lerp)', min: 0.1, max: 20, step: 0.5 },
] as const;

function createScriptAsset(id: string, name: string, content: string, props: readonly ScriptProperty[], parentId: string): AssetFolder {
  return {
    id, name, type: 'js', parentId, children: [], content,
    scriptProperties: [...props],
    createdAt: new Date().toISOString(),
  };
}

export function createDefaultProject(name: string, mode: ProjectMode): Project {
  const scene = createDefaultScene('Sahne 1');
  const scriptsFolderId = crypto.randomUUID();
  const scenesFolderId = crypto.randomUUID();
  const hazirFolderId = crypto.randomUUID();

  // Player Movement Script (with Inspector properties)
  const playerMovementId = crypto.randomUUID();
  const playerMovementContent = [
    '// ══════════════════════════════════════════════════',
    '//  PLAYER MOVEMENT — Karakter Hareket Sistemi',
    '//  Inspector\'dan: moveSpeed, jumpForce, gravity, groundY değiştirilebilir',
    '// ══════════════════════════════════════════════════',
    '',
    '@property moveSpeed: 200     // Hareket hızı (piksel/saniye)',
    '@property jumpForce: -350    // Zıplama kuvveti (negatif = yukarı)',
    '@property gravity: 800       // Yerçekimi ivmesi',
    '@property groundY: 300       // Zemin seviyesi (piksel)',
    '',
    'let velocityY = 0;',
    'let isGrounded = true;',
    '',
    'function update(dt) {',
    '  const player = This;  // Bu script atanmış nesne',
    '  if (!player) return;',
    '',
    '  const pos = Nimble.getPosition(player);',
    '',
    '  // Yatay hareket (A/D veya Ok tuşları)',
    '  let moveX = 0;',
    '  if (Nimble.isKeyDown("right") || Nimble.isKeyDown("d")) moveX = moveSpeed;',
    '  if (Nimble.isKeyDown("left") || Nimble.isKeyDown("a")) moveX = -moveSpeed;',
    '',
    '  // Zıplama (Space veya Up/W)',
    '  if ((Nimble.isKeyDown("up") || Nimble.isKeyDown("w") || Nimble.isKeyDown("space")) && isGrounded) {',
    '    velocityY = jumpForce;',
    '    isGrounded = false;',
    '    Nimble.log("Zıpladı!");',
    '  }',
    '',
    '  // Yerçekimi uygula',
    '  if (!isGrounded) {',
    '    velocityY += gravity * dt;',
    '  }',
    '',
    '  // Pozisyon güncelle',
    '  let newY = pos.y + velocityY * dt;',
    '',
    '  // Zemin kontrolü',
    '  if (newY >= groundY) {',
    '    newY = groundY;',
    '    velocityY = 0;',
    '    isGrounded = true;',
    '  }',
    '',
    '  Nimble.setPosition(player, pos.x + moveX * dt, newY);',
    '}',
  ].join('\n');

  // Enemy AI Script
  const enemyAiId = crypto.randomUUID();
  const enemyAiContent = [
    '// ══════════════════════════════════════════════════',
    '//  ENEMY AI — Düşman Yapay Zekası',
    '//  Inspector\'dan: moveSpeed, detectRange, attackRange değiştirilebilir',
    '// ══════════════════════════════════════════════════',
    '',
    '@property moveSpeed: 100     // Düşman hızı',
    '@property detectRange: 300   // Algılama menzili',
    '@property attackRange: 30    // Saldırı menzili',
    '',
    'function update(dt) {',
    '  const enemy = This;',
    '  if (!enemy) return;',
    '',
    '  const player = Nimble.find("Oyuncu");',
    '  if (!player) return;',
    '',
    '  const enemyPos = Nimble.getPosition(enemy);',
    '  const playerPos = Nimble.getPosition(player);',
    '  const dx = playerPos.x - enemyPos.x;',
    '  const dy = playerPos.y - enemyPos.y;',
    '  const dist = Math.sqrt(dx * dx + dy * dy) || 1;',
    '',
    '  if (dist < detectRange) {',
    '    if (dist > attackRange) {',
    '      // Oyuncuya doğru hareket et',
    '      Nimble.move(enemy, (dx / dist) * moveSpeed * dt, (dy / dist) * moveSpeed * dt);',
    '    } else {',
    '      // Saldırı menzilinde',
    '      Nimble.log("Düşman saldırıda!");',
    '      // Nimble.setColor(enemy, "#ff0000");',
    '    }',
    '  }',
    '}',
  ].join('\n');

  // Camera Follow Script
  const cameraFollowId = crypto.randomUUID();
  const cameraFollowContent = [
    '// ══════════════════════════════════════════════════',
    '//  CAMERA FOLLOW — Kamera Takip Sistemi',
    '//  Inspector\'dan: lerpSpeed değiştirilebilir',
    '// ══════════════════════════════════════════════════',
    '',
    '@property lerpSpeed: 5  // Takip hızı (büyük = hızlı, küçük = yumuşak)',
    '',
    'function update(dt) {',
    '  const camera = This;',
    '  if (!camera) return;',
    '',
    '  const target = Nimble.find("Oyuncu");',
    '  if (!target) return;',
    '',
    '  const camPos = Nimble.getPosition(camera);',
    '  const targetPos = Nimble.getPosition(target);',
    '',
    '  // Yumuşak interpolasyon (Lerp)',
    '  const speed = lerpSpeed * dt;',
    '  const newX = camPos.x + (targetPos.x - camPos.x) * speed;',
    '  const newY = camPos.y + (targetPos.y - camPos.y) * speed;',
    '',
    '  Nimble.setPosition(camera, newX, newY);',
    '}',
  ].join('\n');

  // Main script (global)
  const mainJsId = crypto.randomUUID();
  const mainJsContent = [
    '// Nimble Engine — Global Script',
    '',
    'Nimble.log("Oyun başladı! Hybrid mod aktif.");',
    '',
    'function update(dt) {',
    '  // Global update logic here',
    '}',
  ].join('\n');

  const hazirAssets: Record<string, AssetFolder> = {};
  hazirAssets[hazirFolderId] = {
    id: hazirFolderId, name: 'Hazır Kodlar', type: 'folder',
    parentId: null, children: [playerMovementId, enemyAiId, cameraFollowId],
    createdAt: new Date().toISOString(),
  };
  hazirAssets[playerMovementId] = createScriptAsset(playerMovementId, 'PlayerMovement.js', playerMovementContent, PLAYER_MOVEMENT_PROPS, hazirFolderId);
  hazirAssets[enemyAiId] = createScriptAsset(enemyAiId, 'EnemyAI.js', enemyAiContent, ENEMY_AI_PROPS, hazirFolderId);
  hazirAssets[cameraFollowId] = createScriptAsset(cameraFollowId, 'CameraFollow.js', cameraFollowContent, CAMERA_FOLLOW_PROPS, hazirFolderId);
  // Nimble 0.2: ek hazır scriptler (@property satırları Inspector'da otomatik görünür)
  for (const [scriptName, source] of Object.entries(LIBRARY_SCRIPTS)) {
    const id = crypto.randomUUID();
    hazirAssets[id] = { id, name: scriptName, type: 'js', parentId: hazirFolderId, children: [], content: source, createdAt: new Date().toISOString() };
    hazirAssets[hazirFolderId].children.push(id);
  }

  return {
    id: crypto.randomUUID(), name, mode,
    scenes: [scene], activeSceneId: scene.id,
    assets: {
      [scriptsFolderId]: { id: scriptsFolderId, name: 'Scripts', type: 'folder', parentId: null, children: [mainJsId], createdAt: new Date().toISOString() },
      [mainJsId]: { id: mainJsId, name: 'main.js', type: 'js', parentId: scriptsFolderId, children: [], content: mainJsContent, createdAt: new Date().toISOString() },
      [scenesFolderId]: { id: scenesFolderId, name: 'Scenes', type: 'folder', parentId: null, children: [], createdAt: new Date().toISOString() },
      ...hazirAssets,
    },
    rootAssetIds: [scriptsFolderId, scenesFolderId, hazirFolderId],
    createdAt: new Date().toISOString(),
  };
}
