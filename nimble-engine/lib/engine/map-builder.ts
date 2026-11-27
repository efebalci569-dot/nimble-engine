// ══════════════════════════════════════════════════════════════
//  Harita → Sahne: Stüdyo'da yapılan haritayı oynanabilir nesnelere çevirir
//  (tilemap katmanları + oyuncu, para, düşman, bitiş, ışık, kamera)
// ══════════════════════════════════════════════════════════════
import type { GameObject, GameComponent } from './types';
import { createGameObject, DEFAULT_COMPONENTS } from './types';
import type { PixelSpriteData } from './assets';
import type { MapAssetData } from './generators';
import { CHARACTER_CLIPS } from './generators';
import { getShowcaseSprites } from './templates';
import { LIBRARY_SCRIPTS } from './script-library';
import { parseScriptPropertyValues } from './script-runtime';

export interface MapBuildContext {
  map: MapAssetData;
  mapId: string;
  mapName: string;
  nextScene: string;
  /** İsme göre sprite asset id'si döndürür; yoksa verilen veriyle oluşturur */
  ensureSprite: (name: string, data: PixelSpriteData) => string;
  /** İsme göre script asset'i döndürür; yoksa kütüphaneden oluşturur */
  ensureScript: (name: string, source: string) => { id: string; content: string };
  hasCamera: boolean;
}

function comp(type: string, patch: Record<string, unknown> = {}, enabled = true): GameComponent {
  const base = structuredClone(DEFAULT_COMPONENTS[type]);
  return { ...base, enabled, properties: { ...base.properties, ...patch } };
}

/** Haritadan oluşan nesneler bu işaretle tanınır; harita tekrar uygulanınca eskileri silinir */
export function isFromMap(obj: GameObject, mapId: string): boolean {
  return obj.components.some(c => c.properties?.sourceMapId === mapId);
}

export function buildMapObjects(ctx: MapBuildContext): GameObject[] {
  const { map, mapId } = ctx;
  const ts = map.tileSize;
  const topdown = map.kind === 'topdown';
  const show = getShowcaseSprites();
  const out: GameObject[] = [];
  const mark = (o: GameObject) => {
    const sr = o.components.find(c => c.type === 'SpriteRenderer');
    if (sr) sr.properties.sourceMapId = mapId;
    out.push(o);
    return o;
  };
  const withSprite = (name: string, x: number, y: number, spriteId: string, order: number) => {
    const o = createGameObject(name, null, x, y);
    const sr = o.components.find(c => c.type === 'SpriteRenderer')!;
    Object.assign(sr.properties, { spriteId, sortingOrder: order, frame: 0 });
    const ap = o.components.find(c => c.type === 'AnimationPlayer')!;
    ap.properties.playing = true;
    return o;
  };
  const bind = (o: GameObject, scriptName: string, overrides: Record<string, unknown> = {}) => {
    const s = ctx.ensureScript(scriptName, LIBRARY_SCRIPTS[scriptName] ?? '');
    o.scriptBindings.push({ scriptId: s.id, scriptType: 'js', properties: { ...parseScriptPropertyValues(s.content), ...overrides } });
  };

  // Katmanlar
  map.layers.forEach((layer, i) => {
    if (!layer.visible || !layer.data.some(v => v)) return;
    const o = createGameObject(`${ctx.mapName} · ${layer.name}`, null, 0, 0);
    const sr = o.components.find(c => c.type === 'SpriteRenderer')!;
    sr.enabled = false;
    sr.properties.sortingOrder = -30 + i * 10;
    o.components.push(comp('Tilemap', {
      tilesetId: map.tilesetId, tileSize: ts, cols: map.cols, rows: map.rows, data: [...layer.data],
      solid: layer.solid, oneWayTiles: map.oneWayTiles, decorTiles: map.decorTiles,
      sourceMapId: mapId, sourceLayer: i,
    }));
    out.push(o);
  });

  // İşaretler
  let coinN = 0;
  for (const mk of map.markers) {
    const x = mk.c * ts + ts / 2, y = mk.r * ts + ts / 2;
    switch (mk.type) {
      case 'spawn': {
        const sid = map.playerSpriteId || ctx.ensureSprite('Hero', show.hero);
        const o = withSprite('Oyuncu', x, y, sid, 5);
        o.tag = 'Player';
        const ap = o.components.find(c => c.type === 'AnimationPlayer')!;
        Object.assign(ap.properties, { clips: structuredClone(CHARACTER_CLIPS), currentClip: 'idle' });
        o.components.push(
          comp('Rigidbody', topdown ? { gravityScale: 0 } : {}),
          comp('BoxCollider', topdown ? { size: { x: 0.5, y: 0.35 }, offset: { x: 0, y: 5 } } : { size: { x: 0.5, y: 0.8 }, offset: { x: 0, y: 1.5 } }),
          comp('Light2D', { radius: topdown ? 70 : 90, color: '#ffd9a0', intensity: 0.8, flicker: 0 }),
        );
        bind(o, topdown ? 'TopDownController.js' : 'PlatformerController.js', topdown ? {} : { fallLimit: map.rows * ts + 120 });
        mark(o);
        break;
      }
      case 'coin': {
        const o = topdown
          ? withSprite(`Kristal ${++coinN}`, x, y, ctx.ensureSprite('Gem', show.gem), 2)
          : withSprite(`Coin ${++coinN}`, x, y, ctx.ensureSprite('Coin', show.coin), 2);
        o.tag = 'Coin';
        o.components.push(comp('BoxCollider', { isTrigger: true }));
        bind(o, 'Collectible.js', topdown ? { sound: 'powerup' } : {});
        mark(o);
        break;
      }
      case 'enemy': {
        const o = topdown
          ? withSprite('Yarasa', x, y, ctx.ensureSprite('Bat', show.bat), 3)
          : withSprite('Slime', x, y, ctx.ensureSprite('Slime', show.slime), 3);
        o.tag = 'Enemy';
        o.components.push(
          comp('Rigidbody', topdown ? { gravityScale: 0 } : {}),
          comp('BoxCollider', topdown ? { size: { x: 0.6, y: 0.4 } } : { size: { x: 0.8, y: 0.5 }, offset: { x: 0, y: 4 } }),
        );
        bind(o, topdown ? 'WanderChaser.js' : 'PatrolEnemy.js');
        mark(o);
        break;
      }
      case 'goal': {
        const o = withSprite('Bitiş', x, y, ctx.ensureSprite('Flag', show.flag), 1);
        o.components.push(comp('BoxCollider', { isTrigger: true, size: { x: 0.6, y: 1 } }));
        bind(o, 'Goal.js', { nextScene: ctx.nextScene });
        mark(o);
        break;
      }
      case 'light': {
        const o = withSprite('Meşale', x, y, ctx.ensureSprite('Torch', show.torch), 1);
        o.components.push(
          comp('Light2D', { radius: 80, color: '#ffb35c', intensity: 1, flicker: 0.05 }),
          comp('ParticleEmitter', { rate: 6, lifetime: 0.6, speed: 14, spread: 30, angle: -90, gravity: -30, startSize: 2, endSize: 0, startColor: '#ffe27a', endColor: '#f0544f' }),
        );
        bind(o, 'Torch.js');
        mark(o);
        break;
      }
    }
  }

  // Kamera (sahnede yoksa)
  if (!ctx.hasCamera && map.markers.some(m => m.type === 'spawn')) {
    const sp = map.markers.find(m => m.type === 'spawn')!;
    const cam = createGameObject('Kamera', null, sp.c * ts, sp.r * ts);
    Object.assign(cam.components.find(c => c.type === 'Camera2D')!.properties, {
      follow: 'Oyuncu', smoothing: 7, useBounds: true,
      boundsMin: { x: 0, y: topdown ? 0 : -400 }, boundsMax: { x: map.cols * ts, y: map.rows * ts },
    });
    mark(cam);
  }
  return out;
}
