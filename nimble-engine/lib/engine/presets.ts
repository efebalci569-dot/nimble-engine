// ══════════════════════════════════════════════════════════════
//  Nimble Presets — tek tıkla hazır nesneler (Oluştur menüsü)
// ══════════════════════════════════════════════════════════════
import type { GameObject, GameComponent } from './types';
import { createGameObject, DEFAULT_COMPONENTS } from './types';

export type ObjectPresetId =
  | 'tilemap' | 'particles' | 'light' | 'text' | 'camera'
  | 'platformer-player' | 'topdown-player' | 'solid-block' | 'one-way-platform' | 'trigger-zone' | 'collectible' | 'audio-source';

export const OBJECT_PRESETS: { id: ObjectPresetId; label: string; group: string }[] = [
  { id: 'platformer-player', label: 'Platformer Oyuncusu', group: 'Karakter' },
  { id: 'topdown-player', label: 'Top-Down Oyuncusu', group: 'Karakter' },
  { id: 'collectible', label: 'Toplanabilir (Para)', group: 'Karakter' },
  { id: 'tilemap', label: 'Tilemap (Seviye)', group: 'Dünya' },
  { id: 'solid-block', label: 'Katı Blok', group: 'Dünya' },
  { id: 'one-way-platform', label: 'Tek Yönlü Platform', group: 'Dünya' },
  { id: 'trigger-zone', label: 'Tetikleyici Alan', group: 'Dünya' },
  { id: 'camera', label: 'Takip Kamerası', group: 'Görsel' },
  { id: 'light', label: 'Işık (Light 2D)', group: 'Görsel' },
  { id: 'particles', label: 'Parçacık Yayıcı', group: 'Görsel' },
  { id: 'text', label: 'Piksel Yazı', group: 'Görsel' },
  { id: 'audio-source', label: 'Ses Kaynağı', group: 'Ses' },
];

function c(type: string, patch: Record<string, unknown> = {}, enabled = true): GameComponent {
  const base = structuredClone(DEFAULT_COMPONENTS[type]);
  return { ...base, enabled, properties: { ...base.properties, ...patch } };
}

function sr(obj: GameObject): GameComponent {
  return obj.components.find(x => x.type === 'SpriteRenderer')!;
}

export function createObjectPreset(preset: ObjectPresetId, x = 0, y = 0): GameObject {
  switch (preset) {
    case 'tilemap': {
      const o = createGameObject('Tilemap', null, x - 160, y - 96);
      sr(o).enabled = false;
      o.components.push(c('Tilemap', { data: new Array(20 * 12).fill(0) }));
      return o;
    }
    case 'particles': {
      const o = createGameObject('Parçacık', null, x, y);
      sr(o).properties.color = '#f2b134';
      sr(o).properties.opacity = 1;
      o.transform.scale = { x: 0.4, y: 0.4 };
      o.components.push(c('ParticleEmitter'));
      return o;
    }
    case 'light': {
      const o = createGameObject('Işık', null, x, y);
      o.transform.scale = { x: 0.4, y: 0.4 };
      return o;
    }
    case 'text': {
      const o = createGameObject('Metin', null, x, y);
      return o;
    }
    case 'camera': {
      const o = createGameObject('Kamera', null, x, y);
      const cam = o.components.find(k => k.type === 'Camera2D');
      if (cam) cam.properties.follow = 'Oyuncu';
      return o;
    }
    case 'platformer-player': {
      const o = createGameObject('Oyuncu', null, x, y);
      o.tag = 'Player';
      o.transform.scale = { x: 0.5, y: 0.5 };
      o.components.push(c('Rigidbody'), c('BoxCollider', { size: { x: 0.7, y: 1 } }));
      return o;
    }
    case 'topdown-player': {
      const o = createGameObject('Oyuncu', null, x, y);
      o.tag = 'Player';
      o.transform.scale = { x: 0.5, y: 0.5 };
      o.components.push(c('Rigidbody', { gravityScale: 0 }), c('BoxCollider', { size: { x: 0.7, y: 0.5 }, offset: { x: 0, y: 4 } }));
      return o;
    }
    case 'solid-block': {
      const o = createGameObject('Engel', null, x, y);
      o.transform.scale = { x: 3, y: 0.5 };
      o.components.push(c('BoxCollider'));
      return o;
    }
    case 'one-way-platform': {
      const o = createGameObject('Platform', null, x, y);
      sr(o).properties.color = '#c8741e';
      o.transform.scale = { x: 2, y: 0.25 };
      o.components.push(c('BoxCollider', { oneWay: true }));
      return o;
    }
    case 'trigger-zone': {
      const o = createGameObject('Tetikleyici', null, x, y);
      sr(o).properties.color = '#f2b134';
      sr(o).properties.opacity = 0.25;
      o.transform.scale = { x: 2, y: 2 };
      o.components.push(c('BoxCollider', { isTrigger: true }));
      return o;
    }
    case 'collectible': {
      const o = createGameObject('Para', null, x, y);
      o.tag = 'Coin';
      sr(o).properties.color = '#f2b134';
      o.transform.scale = { x: 0.3, y: 0.3 };
      o.components.push(c('BoxCollider', { isTrigger: true }));
      return o;
    }
    case 'audio-source': {
      const o = createGameObject('Ses', null, x, y);
      o.transform.scale = { x: 0.4, y: 0.4 };
      sr(o).properties.color = '#8a4fd1';
      o.components.push(c('AudioSource'));
      return o;
    }
  }
}

/** Ön ayara otomatik bağlanacak hazır script adı */
export const PRESET_SCRIPTS: Partial<Record<ObjectPresetId, string>> = {
  'platformer-player': 'PlatformerController.js',
  'topdown-player': 'TopDownController.js',
  'collectible': 'Collectible.js',
};
