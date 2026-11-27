// ══════════════════════════════════════════════════════════════
//  Dışarıdan gelen proje / dosya doğrulaması
//  .nimble içe aktarma, /play'e bırakılan dosyalar ve localStorage okuması buradan geçer.
// ══════════════════════════════════════════════════════════════
import type { Project, AssetFolder, Scene, GameObject } from '@/lib/engine/types';

export const LIMITS = {
  projectBytes: 50 * 1024 * 1024,
  imageBytes: 8 * 1024 * 1024,
  imageSide: 2048,
  audioBytes: 6 * 1024 * 1024,
  scriptBytes: 512 * 1024,
  scenes: 200,
  objectsPerScene: 20000,
  assets: 5000,
  assetContentBytes: 16 * 1024 * 1024,
  nameLength: 200,
};

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const ASSET_TYPES = new Set(['folder', 'js', 'nimble', 'sprite', 'scene', 'sound', 'audio', 'map']);
const MODES = new Set(['block', 'code', 'hybrid']);

export class ValidationError extends Error {}

/** Boyut sınırlı ve prototip kirletmeye kapalı JSON okuma */
export function safeJsonParse<T = unknown>(text: string, maxBytes = LIMITS.projectBytes): T {
  if (typeof text !== 'string') throw new ValidationError('Dosya metin değil');
  if (text.length > maxBytes) throw new ValidationError(`Dosya çok büyük (en fazla ${Math.round(maxBytes / 1048576)} MB)`);
  return JSON.parse(text, (key, value) => (FORBIDDEN_KEYS.has(key) ? undefined : value)) as T;
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const str = (v: unknown, max = LIMITS.nameLength) => (typeof v === 'string' ? v.slice(0, max) : '');
const num = (v: unknown, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const id = (v: unknown) => (typeof v === 'string' && /^[\w-]{1,64}$/.test(v) ? v : null);

function cleanObject(raw: unknown): GameObject | null {
  if (!isObj(raw)) return null;
  const oid = id(raw.id);
  if (!oid) return null;
  const t = isObj(raw.transform) ? raw.transform : {};
  const pos = isObj(t.position) ? t.position : {};
  const sc = isObj(t.scale) ? t.scale : {};
  const components = Array.isArray(raw.components)
    ? raw.components.filter(isObj).filter(c => typeof c.type === 'string').slice(0, 32).map(c => ({
        type: str(c.type, 64), enabled: c.enabled !== false, properties: isObj(c.properties) ? c.properties : {},
      }))
    : [];
  const scriptBindings = Array.isArray(raw.scriptBindings)
    ? raw.scriptBindings.filter(isObj).filter(b => id(b.scriptId)).slice(0, 32).map(b => ({
        scriptId: id(b.scriptId)!, scriptType: b.scriptType === 'nimble' ? 'nimble' as const : 'js' as const,
        properties: isObj(b.properties) ? b.properties : {},
      }))
    : [];
  return {
    id: oid, name: str(raw.name) || 'Nesne', tag: str(raw.tag, 64) || 'Untagged', active: raw.active !== false,
    transform: { position: { x: num(pos.x), y: num(pos.y) }, rotation: num(t.rotation), scale: { x: num(sc.x, 1), y: num(sc.y, 1) } },
    components, scriptBindings,
    children: Array.isArray(raw.children) ? raw.children.map(id).filter((x): x is string => !!x) : [],
    parent: id(raw.parent),
  };
}

function cleanScene(raw: unknown): Scene | null {
  if (!isObj(raw) || !id(raw.id)) return null;
  const objects: Record<string, GameObject> = {};
  const src = isObj(raw.objects) ? raw.objects : {};
  for (const [k, v] of Object.entries(src).slice(0, LIMITS.objectsPerScene)) {
    const o = cleanObject(v);
    if (o && o.id === k) objects[k] = o;
  }
  for (const o of Object.values(objects)) {
    o.children = o.children.filter(c => objects[c]);
    if (o.parent && !objects[o.parent]) o.parent = null;
  }
  const cam = isObj(raw.cameraPosition) ? raw.cameraPosition : {};
  return {
    id: id(raw.id)!, name: str(raw.name) || 'Sahne', objects,
    rootObjects: Array.isArray(raw.rootObjects) ? raw.rootObjects.map(id).filter((x): x is string => !!x && !!objects[x]) : Object.keys(objects),
    backgroundColor: typeof raw.backgroundColor === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(raw.backgroundColor) ? raw.backgroundColor : '#1a1a2e',
    cameraPosition: { x: num(cam.x), y: num(cam.y) }, cameraZoom: Math.min(10, Math.max(0.1, num(raw.cameraZoom, 1))),
    settings: isObj(raw.settings) ? (raw.settings as Scene['settings']) : undefined,
  };
}

function cleanAsset(raw: unknown): AssetFolder | null {
  if (!isObj(raw) || !id(raw.id) || typeof raw.type !== 'string' || !ASSET_TYPES.has(raw.type)) return null;
  const content = typeof raw.content === 'string' ? raw.content : '';
  if (content.length > LIMITS.assetContentBytes) return null;
  return {
    id: id(raw.id)!, name: str(raw.name) || 'dosya', type: raw.type as AssetFolder['type'], parentId: id(raw.parentId),
    children: Array.isArray(raw.children) ? raw.children.map(id).filter((x): x is string => !!x) : [],
    content,
    scriptProperties: Array.isArray(raw.scriptProperties) ? (raw.scriptProperties.filter(isObj) as unknown as AssetFolder['scriptProperties']) : undefined,
    meta: isObj(raw.meta) ? raw.meta : undefined,
    createdAt: str(raw.createdAt, 40),
  };
}

/** Projeyi yapısal olarak doğrular ve temiz bir kopya döndürür */
export function validateProject(raw: unknown): Project {
  if (!isObj(raw)) throw new ValidationError('Bu bir Nimble projesi değil');
  if (!Array.isArray(raw.scenes) || raw.scenes.length === 0) throw new ValidationError('Projede sahne yok');
  if (raw.scenes.length > LIMITS.scenes) throw new ValidationError('Çok fazla sahne');
  const scenes = raw.scenes.map(cleanScene).filter((s): s is Scene => !!s);
  if (!scenes.length) throw new ValidationError('Sahneler okunamadı');

  const assets: Record<string, AssetFolder> = {};
  const srcAssets = isObj(raw.assets) ? raw.assets : {};
  const entries = Object.entries(srcAssets);
  if (entries.length > LIMITS.assets) throw new ValidationError('Çok fazla dosya');
  for (const [k, v] of entries) {
    const a = cleanAsset(v);
    if (a && a.id === k) assets[k] = a;
  }
  for (const a of Object.values(assets)) {
    a.children = a.children.filter(c => assets[c]);
    if (a.parentId && !assets[a.parentId]) a.parentId = null;
  }
  const activeSceneId = id(raw.activeSceneId);
  return {
    id: id(raw.id) ?? crypto.randomUUID(), name: str(raw.name) || 'Proje',
    mode: typeof raw.mode === 'string' && MODES.has(raw.mode) ? (raw.mode as Project['mode']) : 'hybrid',
    scenes, activeSceneId: activeSceneId && scenes.some(s => s.id === activeSceneId) ? activeSceneId : scenes[0].id,
    assets,
    rootAssetIds: Array.isArray(raw.rootAssetIds) ? raw.rootAssetIds.map(id).filter((x): x is string => !!x && !!assets[x]) : Object.keys(assets).filter(k => !assets[k].parentId),
    createdAt: str(raw.createdAt, 40),
  };
}

export function parseProjectText(text: string): Project {
  return validateProject(safeJsonParse(text));
}

/** Projede çalışacak kod içeren dosya sayısı */
export function countScripts(project: Project): number {
  return Object.values(project.assets).filter(a => (a.type === 'js' || a.type === 'nimble') && (a.content || '').trim()).length;
}

/** Dışarıdan gelen, kod içeren projeyi açmadan önce kullanıcıya sorar */
export function confirmForeignProject(project: Project): boolean {
  const n = countScripts(project);
  if (n === 0 || typeof window === 'undefined') return true;
  return window.confirm(
    `"${project.name}" ${n} script içeriyor.\n\n` +
    'Editörde "Çalıştır"a bastığında bu kodlar tarayıcında, bu sitenin yetkileriyle çalışır. ' +
    'Yalnızca güvendiğin kişilerden gelen projeleri aç.\n\n' +
    'Kodu çalıştırmadan denemek istersen dosyayı /play sayfasına bırak: orada oyun izole bir kum havuzunda çalışır.\n\nDevam edilsin mi?',
  );
}

/** Yüklenen dosya için boyut kontrolü; hata mesajı döndürür */
export function checkFileSize(file: File, kind: 'image' | 'audio' | 'script' | 'project'): string | null {
  const max = kind === 'image' ? LIMITS.imageBytes : kind === 'audio' ? LIMITS.audioBytes : kind === 'script' ? LIMITS.scriptBytes : LIMITS.projectBytes;
  return file.size > max ? `"${file.name}" çok büyük (en fazla ${Math.round(max / 1048576 * 10) / 10} MB)` : null;
}
