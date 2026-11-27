'use client';

import { useMemo, useState } from 'react';
import { useEditorStore } from '@/lib/store/editor-store';
import type { ScriptProperty, GameComponent, AssetFolder, SceneSettings, AnimationClip } from '@/lib/engine/types';
import { ADDABLE_COMPONENTS, getSceneSettings } from '@/lib/engine/types';
import { parseScriptPropertyDefs } from '@/lib/engine/script-runtime';
import { parseSpriteContent, pixelSpriteToDataURL } from '@/lib/engine/assets';
import { readTilemap } from '@/lib/engine/physics';
import { SFX_PRESETS } from '@/lib/engine/audio';
import { PARTICLE_PRESETS } from '@/lib/engine/particles';

interface Vec2InputProps { label: string; value: { x: number; y: number }; onChange: (v: { x: number; y: number }) => void; }
interface NumberInputProps { label: string; value: number; onChange: (v: number) => void; step?: number; }
interface ColorInputProps { label: string; value: string; onChange: (v: string) => void; }
interface ToggleInputProps { label: string; value: boolean; onChange: (v: boolean) => void; }
interface PropertyInputProps { prop: ScriptProperty; value: unknown; onChange: (v: unknown) => void; }

function Vec2Input({ label, value, onChange }: Vec2InputProps) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[10px] text-text-muted uppercase tracking-wide">{label}</span>
      <div className="flex gap-1.5">
        {(['x', 'y'] as const).map(axis => (
          <div key={axis} className="flex-1 flex items-center gap-1 bg-input rounded px-2 h-6 border border-border">
            <span className="text-[10px] text-text-muted">{axis.toUpperCase()}</span>
            <input type="number" value={value?.[axis] ?? 0} onChange={e => onChange({ ...value, [axis]: parseFloat(e.target.value) || 0 })}
              className="flex-1 bg-transparent text-[11px] text-text-primary outline-none w-full" />
          </div>
        ))}
      </div>
    </div>
  );
}

function NumberInput({ label, value, onChange, step = 1 }: NumberInputProps) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-[10px] text-text-muted uppercase tracking-wide truncate">{label}</span>
      <input type="number" value={value} step={step} onChange={e => onChange(parseFloat(e.target.value) || 0)}
        className="w-20 h-6 bg-input border border-border rounded px-2 text-[11px] text-text-primary outline-none text-right flex-shrink-0" />
    </div>
  );
}

function ColorInput({ label, value, onChange }: ColorInputProps) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-[10px] text-text-muted uppercase tracking-wide">{label}</span>
      <div className="flex items-center gap-1.5">
        <input type="color" value={value} onChange={e => onChange(e.target.value)} className="w-6 h-6 rounded border border-border cursor-pointer bg-transparent" />
        <input type="text" value={value} onChange={e => onChange(e.target.value)}
          className="w-20 h-6 bg-input border border-border rounded px-2 text-[11px] text-text-primary outline-none" />
      </div>
    </div>
  );
}

function ToggleInput({ label, value, onChange }: ToggleInputProps) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-[10px] text-text-muted uppercase tracking-wide">{label}</span>
      <button onClick={() => onChange(!value)}
        className={`w-8 h-4 rounded-full transition-colors cursor-pointer flex-shrink-0 ${value ? 'bg-accent' : 'bg-input border border-border'}`}>
        <div className={`w-3 h-3 rounded-full bg-white transition-transform mx-0.5 ${value ? 'translate-x-4' : ''}`} />
      </button>
    </div>
  );
}

function TextInput({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-[10px] text-text-muted uppercase tracking-wide">{label}</span>
      <input type="text" value={value} placeholder={placeholder} onChange={e => onChange(e.target.value)}
        className="w-28 h-6 bg-input border border-border rounded px-2 text-[11px] text-text-primary outline-none" />
    </div>
  );
}

function SelectInput({ label, value, options, onChange }: { label: string; value: string; options: { value: string; label: string }[]; onChange: (v: string) => void }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-[10px] text-text-muted uppercase tracking-wide">{label}</span>
      <select value={value} onChange={e => onChange(e.target.value)}
        className="w-28 h-6 bg-input border border-border rounded px-1 text-[11px] text-text-primary outline-none cursor-pointer">
        {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  );
}

function PropertyInput({ prop, value, onChange }: PropertyInputProps) {
  const label = prop.label || prop.name;
  const step = prop.step ?? (prop.type === 'number' ? 1 : undefined);

  switch (prop.type) {
    case 'number':
      return (
        <NumberInput
          label={label}
          value={value as number}
          onChange={onChange as (v: number) => void}
          step={step}
        />
      );
    case 'boolean':
      return (
        <ToggleInput
          label={label}
          value={value as boolean}
          onChange={onChange as (v: boolean) => void}
        />
      );
    case 'string':
      return (
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] text-text-muted uppercase tracking-wide truncate">{label}</span>
          <input
            type="text"
            value={value as string}
            onChange={e => onChange(e.target.value)}
            className="w-20 h-6 bg-input border border-border rounded px-2 text-[11px] text-text-primary outline-none"
          />
        </div>
      );
    case 'vector2':
      return (
        <Vec2Input
          label={label}
          value={value as { x: number; y: number }}
          onChange={onChange as (v: { x: number; y: number }) => void}
        />
      );
    default:
      return null;
  }
}

// ── Nimble 0.2: şemaya dayalı bileşen alanları ──
type FieldType = 'number' | 'boolean' | 'color' | 'string' | 'vector2' | 'select' | 'sprite' | 'sound';
interface FieldDef { key: string; label: string; type: FieldType; step?: number; options?: { value: string; label: string }[] }

const COMPONENT_FIELDS: Record<string, FieldDef[]> = {
  SpriteRenderer: [
    { key: 'spriteId', label: 'Sprite', type: 'sprite' },
    { key: 'frame', label: 'Kare', type: 'number' },
    { key: 'sortingOrder', label: 'Sıralama', type: 'number' },
  ],
  Rigidbody: [
    { key: 'bounce', label: 'Sekme', type: 'number', step: 0.1 },
    { key: 'drag', label: 'Sürtünme', type: 'number', step: 0.1 },
    { key: 'maxFallSpeed', label: 'Maks. Düşüş', type: 'number', step: 10 },
    { key: 'velocity', label: 'Hız', type: 'vector2' },
  ],
  BoxCollider: [
    { key: 'offset', label: 'Ofset', type: 'vector2' },
    { key: 'oneWay', label: 'Tek Yönlü', type: 'boolean' },
  ],
  ParticleEmitter: [
    { key: 'emitting', label: 'Yayıyor', type: 'boolean' },
    { key: 'rate', label: 'Oran /sn', type: 'number' },
    { key: 'lifetime', label: 'Ömür', type: 'number', step: 0.1 },
    { key: 'speed', label: 'Hız', type: 'number' },
    { key: 'angle', label: 'Açı', type: 'number', step: 5 },
    { key: 'spread', label: 'Yayılım', type: 'number', step: 5 },
    { key: 'gravity', label: 'Yerçekimi', type: 'number', step: 10 },
    { key: 'startSize', label: 'Baş. Boyut', type: 'number' },
    { key: 'endSize', label: 'Son Boyut', type: 'number' },
    { key: 'startColor', label: 'Baş. Renk', type: 'color' },
    { key: 'endColor', label: 'Son Renk', type: 'color' },
    { key: 'maxParticles', label: 'Maks.', type: 'number', step: 10 },
  ],
  Camera2D: [
    { key: 'zoom', label: 'Zoom', type: 'number', step: 0.25 },
    { key: 'follow', label: 'Takip (ad)', type: 'string' },
    { key: 'smoothing', label: 'Yumuşatma', type: 'number', step: 0.5 },
    { key: 'offset', label: 'Ofset', type: 'vector2' },
    { key: 'useBounds', label: 'Sınırlar', type: 'boolean' },
    { key: 'boundsMin', label: 'Sınır Min', type: 'vector2' },
    { key: 'boundsMax', label: 'Sınır Maks', type: 'vector2' },
  ],
  Light2D: [
    { key: 'radius', label: 'Yarıçap', type: 'number', step: 4 },
    { key: 'color', label: 'Renk', type: 'color' },
    { key: 'intensity', label: 'Şiddet', type: 'number', step: 0.1 },
    { key: 'flicker', label: 'Titreme', type: 'number', step: 0.01 },
  ],
  Text: [
    { key: 'text', label: 'Metin', type: 'string' },
    { key: 'color', label: 'Renk', type: 'color' },
    { key: 'size', label: 'Boyut', type: 'number' },
    { key: 'align', label: 'Hizalama', type: 'select', options: [{ value: 'left', label: 'Sol' }, { value: 'center', label: 'Orta' }, { value: 'right', label: 'Sağ' }] },
    { key: 'shadow', label: 'Gölge', type: 'boolean' },
  ],
  AudioSource: [
    { key: 'sound', label: 'Ses', type: 'sound' },
    { key: 'playOnStart', label: 'Başta Çal', type: 'boolean' },
    { key: 'loop', label: 'Döngü', type: 'boolean' },
    { key: 'volume', label: 'Ses Düzeyi', type: 'number', step: 0.1 },
  ],
};

function useSpriteThumbs(asset: AssetFolder | undefined): string[] {
  return useMemo(() => {
    if (!asset || typeof document === 'undefined') return [];
    const parsed = parseSpriteContent(asset.content);
    if (!parsed) return [];
    if (parsed.kind === 'image') return [parsed.src];
    return parsed.data.frames.map((_, i) => pixelSpriteToDataURL(parsed.data, i, 2));
  }, [asset]);
}

function TilePalette({ tileset, brush, onPick }: { tileset: AssetFolder | undefined; brush: number; onPick: (v: number) => void }) {
  const thumbs = useSpriteThumbs(tileset);
  const count = Math.max(thumbs.length, tileset ? 0 : 8);
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[10px] text-text-muted uppercase tracking-wide">Fırça (B tuşu ile boya, sağ tık siler)</span>
      <div className="grid grid-cols-6 gap-1">
        <button onClick={() => onPick(0)} title="Silgi"
          className={`aspect-square rounded border text-[10px] text-text-muted cursor-pointer ${brush === 0 ? 'border-accent bg-accent/15' : 'border-border bg-input'}`}>⌫</button>
        {Array.from({ length: count }, (_, i) => (
          <button key={i} onClick={() => onPick(i + 1)} title={`Karo ${i + 1}`}
            className={`aspect-square rounded border cursor-pointer overflow-hidden ${brush === i + 1 ? 'border-accent ring-1 ring-accent' : 'border-border'}`}
            style={{ background: thumbs[i] ? `#1a1a2e url(${thumbs[i]}) center/contain no-repeat` : ['#5b6ee1', '#3c8a3f', '#c8741e', '#5c5f7a', '#b4283c', '#f2b134', '#8a4fd1', '#4fa3ff'][i % 8], imageRendering: 'pixelated' }}>
            {!thumbs[i] && <span className="text-[9px] text-white/70">{i + 1}</span>}
          </button>
        ))}
      </div>
    </div>
  );
}

function ClipEditor({ clips, onChange }: { clips: AnimationClip[]; onChange: (clips: AnimationClip[]) => void }) {
  return (
    <div className="flex flex-col gap-1.5">
      {clips.map((clip, i) => (
        <div key={i} className="flex flex-col gap-1 p-1.5 rounded bg-surface border border-border/60">
          <div className="flex items-center gap-1">
            <input value={clip.name} onChange={e => onChange(clips.map((c, j) => j === i ? { ...c, name: e.target.value } : c))}
              className="flex-1 h-5 bg-input border border-border rounded px-1.5 text-[10px] text-text-primary outline-none min-w-0" />
            <button onClick={() => onChange(clips.filter((_, j) => j !== i))} className="w-5 h-5 text-[9px] text-text-muted hover:text-error cursor-pointer">✕</button>
          </div>
          <div className="flex items-center gap-1">
            <input value={clip.frames.join(',')} placeholder="0,1,2"
              onChange={e => onChange(clips.map((c, j) => j === i ? { ...c, frames: e.target.value.split(',').map(s => parseInt(s.trim(), 10)).filter(n => !isNaN(n)) } : c))}
              className="flex-1 h-5 bg-input border border-border rounded px-1.5 text-[10px] text-text-primary outline-none font-mono min-w-0" />
            <input type="number" value={clip.frameRate} title="FPS"
              onChange={e => onChange(clips.map((c, j) => j === i ? { ...c, frameRate: parseFloat(e.target.value) || 1 } : c))}
              className="w-10 h-5 bg-input border border-border rounded px-1 text-[10px] text-text-primary outline-none text-right" />
            <button onClick={() => onChange(clips.map((c, j) => j === i ? { ...c, loop: !c.loop } : c))} title="Döngü"
              className={`h-5 px-1.5 rounded text-[9px] cursor-pointer ${clip.loop ? 'bg-accent/25 text-accent' : 'bg-input text-text-muted'}`}>↻</button>
          </div>
        </div>
      ))}
      <button onClick={() => onChange([...clips, { name: clips.length ? `klip${clips.length + 1}` : 'idle', frames: [0], frameRate: 8, loop: true }])}
        className="text-[10px] text-accent hover:text-accent-hover cursor-pointer self-start">+ Klip ekle</button>
    </div>
  );
}

function SceneSettingsPanel() {
  const { activeScene, updateSceneSettings, updateSceneBackground, renameScene } = useEditorStore();
  if (!activeScene) return null;
  const st = getSceneSettings(activeScene);
  const set = <K extends keyof SceneSettings>(k: K, v: SceneSettings[K]) => updateSceneSettings({ [k]: v } as Partial<SceneSettings>);
  const resKey = `${st.resolution.x}x${st.resolution.y}`;
  const presets = ['160x144', '256x224', '320x180', '320x240', '384x216', '480x270', '640x360'];
  return (
    <div className="flex flex-col gap-2">
      <TextInput label="Sahne Adı" value={activeScene.name} onChange={v => renameScene(activeScene.id, v)} />
      <ColorInput label="Arka Plan" value={activeScene.backgroundColor} onChange={updateSceneBackground} />
      <div className="h-px bg-border/60" />
      <span className="text-[10px] text-text-secondary font-medium">Piksel Render</span>
      <ToggleInput label="Piksel Mükemmel" value={st.pixelPerfect} onChange={v => set('pixelPerfect', v)} />
      <SelectInput label="Çözünürlük" value={presets.includes(resKey) ? resKey : 'custom'}
        options={[...presets.map(p => ({ value: p, label: p.replace('x', ' × ') })), ...(presets.includes(resKey) ? [] : [{ value: 'custom', label: 'Özel' }])]}
        onChange={v => { if (v === 'custom') return; const [x, y] = v.split('x').map(Number); set('resolution', { x, y }); }} />
      <Vec2Input label="Özel Çözünürlük" value={st.resolution} onChange={v => set('resolution', { x: Math.max(16, Math.round(v.x)), y: Math.max(16, Math.round(v.y)) })} />
      <div className="h-px bg-border/60" />
      <span className="text-[10px] text-text-secondary font-medium">Fizik</span>
      <NumberInput label="Yerçekimi" value={st.gravity} step={50} onChange={v => set('gravity', v)} />
      <ToggleInput label="Y-Sıralama" value={st.ySort} onChange={v => set('ySort', v)} />
      <div className="h-px bg-border/60" />
      <span className="text-[10px] text-text-secondary font-medium">Işık & Efektler</span>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] text-text-muted uppercase tracking-wide">Ortam Işığı</span>
        <input type="range" min={0} max={1} step={0.01} value={st.ambientLight} onChange={e => set('ambientLight', parseFloat(e.target.value))} className="w-24 accent-[#4a9eff]" />
      </div>
      <ColorInput label="Karanlık Rengi" value={st.ambientColor} onChange={v => set('ambientColor', v)} />
      <ToggleInput label="Tarama Çizgisi" value={st.scanlines} onChange={v => set('scanlines', v)} />
      <ToggleInput label="Vinyet" value={st.vignette} onChange={v => set('vignette', v)} />
      <div className="h-px bg-border/60" />
      <span className="text-[10px] text-text-secondary font-medium">Hata Ayıklama & Editör</span>
      <ToggleInput label="Çarpışmaları Göster" value={st.showColliders} onChange={v => set('showColliders', v)} />
      <ToggleInput label="FPS Göster" value={st.showFps} onChange={v => set('showFps', v)} />
      <ToggleInput label="Izgaraya Yapış" value={st.snapToGrid} onChange={v => set('snapToGrid', v)} />
      <NumberInput label="Izgara Boyutu" value={st.gridSize} onChange={v => set('gridSize', Math.max(1, v))} />
    </div>
  );
}

export default function InspectorPanel() {
  const {
    activeScene, activeObjectId, updateObjectTransform, updateComponentProperty,
    project, attachScript, detachScript, openScript,
    renameObject, setObjectTag, addComponent, removeComponent, openSprite,
    tileBrush, setTileBrush, resizeTilemap,
  } = useEditorStore();
  const [showScriptPicker, setShowScriptPicker] = useState(false);
  const [showComponentPicker, setShowComponentPicker] = useState(false);

  const obj = activeObjectId && activeScene ? activeScene.objects[activeObjectId] : null;

  if (!obj) {
    return (
      <div className="flex flex-col h-full">
        <div className="h-8 flex items-center px-3 border-b border-border flex-shrink-0">
          <span className="text-[11px] font-medium text-text-secondary">Denetçi</span>
          <span className="ml-auto text-[9px] text-text-muted">Sahne ayarları</span>
        </div>
        <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-3">
          <div className="text-text-muted text-[10px]">Nesne seçin — veya sahne ayarlarını düzenleyin</div>
          <SceneSettingsPanel />
        </div>
      </div>
    );
  }

  const availableScripts = project ? Object.values(project.assets).filter(a => a.type === 'js' || a.type === 'nimble') : [];
  const spriteAssets = project ? Object.values(project.assets).filter(a => a.type === 'sprite') : [];
  const soundAssets = project ? Object.values(project.assets).filter(a => a.type === 'sound' || a.type === 'audio') : [];
  const missingComponents = ADDABLE_COMPONENTS.filter(c => !obj.components.some(oc => oc.type === c.type));

  const setProp = (comp: GameComponent, key: string, v: unknown) => updateComponentProperty(obj.id, comp.type, key, v);

  const renderField = (comp: GameComponent, f: FieldDef) => {
    const v = comp.properties[f.key];
    switch (f.type) {
      case 'number': return <NumberInput key={f.key} label={f.label} value={Number(v ?? 0)} step={f.step} onChange={x => setProp(comp, f.key, x)} />;
      case 'boolean': return <ToggleInput key={f.key} label={f.label} value={!!v} onChange={x => setProp(comp, f.key, x)} />;
      case 'color': return <ColorInput key={f.key} label={f.label} value={String(v || '#ffffff')} onChange={x => setProp(comp, f.key, x)} />;
      case 'string': return <TextInput key={f.key} label={f.label} value={String(v ?? '')} onChange={x => setProp(comp, f.key, x)} />;
      case 'vector2': return <Vec2Input key={f.key} label={f.label} value={(v as { x: number; y: number }) ?? { x: 0, y: 0 }} onChange={x => setProp(comp, f.key, x)} />;
      case 'select': return <SelectInput key={f.key} label={f.label} value={String(v ?? '')} options={f.options || []} onChange={x => setProp(comp, f.key, x)} />;
      case 'sprite': return (
        <div key={f.key} className="flex flex-col gap-1">
          <SelectInput label={f.label} value={String(v ?? '')}
            options={[{ value: '', label: '— şekil —' }, ...spriteAssets.map(a => ({ value: a.id, label: a.name }))]}
            onChange={x => setProp(comp, f.key, x || null)} />
          {typeof v === 'string' && project?.assets[v] && (
            <button onClick={() => openSprite(v)} className="text-[10px] text-accent hover:text-accent-hover cursor-pointer self-end">Piksel editörde aç →</button>
          )}
        </div>
      );
      case 'sound': return (
        <SelectInput key={f.key} label={f.label} value={String(v ?? '')}
          options={[{ value: '', label: '— yok —' }, ...soundAssets.map(a => ({ value: a.name, label: a.name })), ...Object.keys(SFX_PRESETS).map(k => ({ value: k, label: `⚡ ${k}` }))]}
          onChange={x => setProp(comp, f.key, x)} />
      );
    }
  };

  const allScriptProps = (asset: AssetFolder | undefined): ScriptProperty[] => {
    if (!asset) return [];
    if (asset.scriptProperties && asset.scriptProperties.length) return asset.scriptProperties;
    return asset.type === 'js' ? parseScriptPropertyDefs(asset.content || '') : [];
  };

  return (
    <div className="flex flex-col h-full">
      <div className="h-8 flex items-center px-3 border-b border-border flex-shrink-0">
        <span className="text-[11px] font-medium text-text-secondary">Denetçi</span>
      </div>
      <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <span className="text-[10px] text-text-muted uppercase tracking-wide">Ad</span>
          <input value={obj.name} onChange={e => renameObject(obj.id, e.target.value)}
            className="h-6 bg-input border border-border rounded px-2 text-[11px] text-text-primary outline-none focus:border-accent" />
        </div>
        <TextInput label="Etiket" value={obj.tag} placeholder="Untagged" onChange={v => setObjectTag(obj.id, v)} />

        <div className="flex flex-col gap-1.5">
          <span className="text-[10px] text-text-secondary font-medium">Dönüşüm</span>
          <Vec2Input label="Pozisyon" value={obj.transform.position} onChange={v => updateObjectTransform(obj.id, 'position', v)} />
          <NumberInput label="Döndürme" value={obj.transform.rotation} onChange={v => updateObjectTransform(obj.id, 'rotation', v)} />
          <Vec2Input label="Ölçek" value={obj.transform.scale} onChange={v => updateObjectTransform(obj.id, 'scale', v)} />
        </div>

        <div className="h-px bg-border" />

        {obj.components.map(comp => (
          <div key={comp.type} className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between group/comp">
              <span className="text-[10px] text-text-secondary font-medium">{comp.type}</span>
              <div className="flex items-center gap-1.5">
                <button onClick={() => removeComponent(obj.id, comp.type)} title="Bileşeni kaldır"
                  className="text-[9px] text-text-muted opacity-0 group-hover/comp:opacity-100 hover:text-error cursor-pointer">✕</button>
                <button onClick={() => updateComponentProperty(obj.id, comp.type, 'enabled', !comp.enabled)}
                  className={`w-5 h-3 rounded-full transition-colors cursor-pointer ${comp.enabled ? 'bg-success' : 'bg-input border border-border'}`}>
                  <div className={`w-2 h-2 rounded-full bg-white transition-transform mx-0.5 ${comp.enabled ? 'translate-x-2.5' : ''}`} />
                </button>
              </div>
            </div>
            {comp.enabled && comp.type === 'SpriteRenderer' && (
              <div className="flex flex-col gap-1.5 pl-2">
                <ColorInput label="Renk" value={(comp.properties.color as string) || '#ffffff'} onChange={v => updateComponentProperty(obj.id, comp.type, 'color', v)} />
                <NumberInput label="Opaklık" value={(comp.properties.opacity as number) ?? 1} onChange={v => updateComponentProperty(obj.id, comp.type, 'opacity', v)} step={0.1} />
                <ToggleInput label="X Aynala" value={(comp.properties.flipX as boolean) ?? false} onChange={v => updateComponentProperty(obj.id, comp.type, 'flipX', v)} />
                <ToggleInput label="Y Aynala" value={(comp.properties.flipY as boolean) ?? false} onChange={v => updateComponentProperty(obj.id, comp.type, 'flipY', v)} />
              </div>
            )}
            {comp.enabled && comp.type === 'AnimationPlayer' && (
              <div className="text-[10px] text-text-muted pl-2">Klip sayısı: {((comp.properties.clips as unknown[]) || []).length}</div>
            )}
            {comp.enabled && comp.type === 'AnimationPlayer' && (
              <div className="flex flex-col gap-1.5 pl-2">
                <ToggleInput label="Oynuyor" value={!!comp.properties.playing} onChange={v => setProp(comp, 'playing', v)} />
                <TextInput label="Aktif Klip" value={String(comp.properties.currentClip ?? '')} onChange={v => setProp(comp, 'currentClip', v || null)} />
                <NumberInput label="Hız" value={Number(comp.properties.speed ?? 1)} step={0.1} onChange={v => setProp(comp, 'speed', v)} />
                <ClipEditor clips={(comp.properties.clips as AnimationClip[]) || []} onChange={clips => setProp(comp, 'clips', clips)} />
                <div className="text-[9px] text-text-muted">Klip yoksa sprite&apos;ın tüm kareleri sırayla oynatılır.</div>
              </div>
            )}
            {comp.enabled && comp.type === 'Rigidbody' && (
              <div className="flex flex-col gap-1.5 pl-2">
                <NumberInput label="Kütle" value={(comp.properties.mass as number) ?? 1} onChange={v => updateComponentProperty(obj.id, comp.type, 'mass', v)} step={0.1} />
                <NumberInput label="Yerçekimi" value={(comp.properties.gravityScale as number) ?? 1} onChange={v => updateComponentProperty(obj.id, comp.type, 'gravityScale', v)} step={0.1} />
                <ToggleInput label="Kinematik" value={(comp.properties.isKinematic as boolean) ?? false} onChange={v => updateComponentProperty(obj.id, comp.type, 'isKinematic', v)} />
              </div>
            )}
            {comp.enabled && comp.type === 'BoxCollider' && (
              <div className="flex flex-col gap-1.5 pl-2">
                <Vec2Input label="Boyut" value={(comp.properties.size as { x: number; y: number }) ?? { x: 1, y: 1 }} onChange={v => updateComponentProperty(obj.id, comp.type, 'size', v)} />
                <ToggleInput label="Tetikleyici" value={(comp.properties.isTrigger as boolean) ?? false} onChange={v => updateComponentProperty(obj.id, comp.type, 'isTrigger', v)} />
              </div>
            )}
            {comp.enabled && COMPONENT_FIELDS[comp.type] && (
              <div className="flex flex-col gap-1.5 pl-2">
                {COMPONENT_FIELDS[comp.type].map(f => renderField(comp, f))}
              </div>
            )}
            {comp.enabled && comp.type === 'ParticleEmitter' && (
              <div className="flex flex-wrap gap-1 pl-2">
                {Object.keys(PARTICLE_PRESETS).map(name => (
                  <button key={name} onClick={() => {
                    const p = PARTICLE_PRESETS[name];
                    for (const [k, val] of Object.entries(p)) if (k !== 'count' && k !== 'drag' && k !== 'shape') setProp(comp, k, val);
                  }} className="h-5 px-1.5 rounded bg-surface hover:bg-surface-hover text-[9px] text-text-secondary cursor-pointer">{name}</button>
                ))}
              </div>
            )}
            {comp.enabled && comp.type === 'Tilemap' && (() => {
              const tm = readTilemap(comp.properties);
              const tileset = tm.tilesetId ? project?.assets[tm.tilesetId] : undefined;
              return (
                <div className="flex flex-col gap-1.5 pl-2">
                  <SelectInput label="Tileset" value={tm.tilesetId ?? ''}
                    options={[{ value: '', label: '— renkler —' }, ...spriteAssets.map(a => ({ value: a.id, label: a.name }))]}
                    onChange={v => setProp(comp, 'tilesetId', v || null)} />
                  <NumberInput label="Karo Boyutu" value={tm.tileSize} onChange={v => setProp(comp, 'tileSize', Math.max(1, v))} />
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] text-text-muted uppercase tracking-wide">Boyut</span>
                    <div className="flex items-center gap-1">
                      <input type="number" defaultValue={tm.cols} key={`c${tm.cols}`} onBlur={e => resizeTilemap(obj.id, Number(e.target.value), tm.rows)}
                        className="w-12 h-6 bg-input border border-border rounded px-1 text-[11px] text-text-primary outline-none text-right" />
                      <span className="text-[10px] text-text-muted">×</span>
                      <input type="number" defaultValue={tm.rows} key={`r${tm.rows}`} onBlur={e => resizeTilemap(obj.id, tm.cols, Number(e.target.value))}
                        className="w-12 h-6 bg-input border border-border rounded px-1 text-[11px] text-text-primary outline-none text-right" />
                    </div>
                  </div>
                  <ToggleInput label="Katı" value={tm.solid} onChange={v => setProp(comp, 'solid', v)} />
                  <TextInput label="Tek Yönlü" value={(tm.oneWayTiles || []).join(',')} placeholder="4,5"
                    onChange={v => setProp(comp, 'oneWayTiles', v.split(',').map(s => parseInt(s, 10)).filter(n => !isNaN(n)))} />
                  <TextInput label="Dekor (katı değil)" value={(tm.decorTiles || []).join(',')} placeholder="6,7"
                    onChange={v => setProp(comp, 'decorTiles', v.split(',').map(s => parseInt(s, 10)).filter(n => !isNaN(n)))} />
                  <TilePalette tileset={tileset} brush={tileBrush} onPick={setTileBrush} />
                  <button onClick={() => { if (confirm('Tüm karolar silinsin mi?')) setProp(comp, 'data', new Array(tm.cols * tm.rows).fill(0)); }}
                    className="text-[10px] text-error/70 hover:text-error cursor-pointer self-start">Haritayı temizle</button>
                </div>
              );
            })()}
            <div className="h-px bg-border/50" />
          </div>
        ))}

        <div className="flex flex-col gap-1.5">
          <button onClick={() => setShowComponentPicker(!showComponentPicker)}
            className="h-7 rounded border border-dashed border-border text-[10px] text-text-secondary hover:border-accent hover:text-accent cursor-pointer transition-colors">
            + Bileşen Ekle
          </button>
          {showComponentPicker && (
            <div className="bg-input border border-border rounded p-1 flex flex-col gap-0.5">
              {missingComponents.length === 0 && <div className="text-[10px] text-text-muted px-2 py-1">Tüm bileşenler ekli</div>}
              {missingComponents.map(c => (
                <button key={c.type} onClick={() => { addComponent(obj.id, c.type); setShowComponentPicker(false); }}
                  className="flex items-center justify-between px-2 py-1 rounded text-left hover:bg-surface-hover cursor-pointer">
                  <span className="text-[11px] text-text-secondary">{c.label}</span>
                  <span className="text-[9px] text-text-muted">{c.desc}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-text-secondary font-medium">Scriptler</span>
            <button onClick={() => setShowScriptPicker(!showScriptPicker)}
              className="text-[10px] text-accent hover:text-accent-hover cursor-pointer">+ Ekle</button>
          </div>

          {obj.scriptBindings.length === 0 && (
            <div className="text-[10px] text-text-muted pl-2">Script yok</div>
          )}

          {obj.scriptBindings.map(binding => {
            const asset = project?.assets[binding.scriptId];
            const scriptProps = allScriptProps(asset);
            return (
              <div key={binding.scriptId} className="flex flex-col gap-1 pl-2 py-1 rounded hover:bg-surface-hover group">
                <div className="flex items-center gap-2">
                  <span className="text-[9px] font-mono font-bold" style={{ color: binding.scriptType === 'js' ? '#f59e0b' : '#7c3aed' }}>
                    {binding.scriptType === 'js' ? 'JS' : 'NB'}
                  </span>
                  <button onClick={() => openScript(binding.scriptId)}
                    className="flex-1 text-left text-[11px] text-text-secondary hover:text-text-primary cursor-pointer truncate">
                    {asset?.name || 'Bilinmeyen'}
                  </button>
                  <button onClick={() => detachScript(obj.id, binding.scriptId)}
                    className="w-4 h-4 flex items-center justify-center text-[9px] text-text-muted opacity-0 group-hover:opacity-100 hover:text-error cursor-pointer">
                    ✕
                  </button>
                </div>

                {scriptProps.length > 0 && (
                  <div className="flex flex-col gap-1 pl-4 border-l border-border/30">
                    <span className="text-[9px] text-text-muted uppercase tracking-wide">Properties</span>
                    {scriptProps.map(prop => (
                      <PropertyInput
                        key={prop.name}
                        prop={{ ...prop, label: prop.label?.split(' — ')[0] || prop.name }}
                        value={binding.properties?.[prop.name] ?? prop.defaultValue}
                        onChange={(v) => updateComponentProperty(obj.id, `Script:${binding.scriptId}`, prop.name, v)}
                      />
                    ))}
                  </div>
                )}
              </div>
            );
          })}

          {showScriptPicker && availableScripts.length > 0 && (
            <div className="bg-input border border-border rounded p-1.5 flex flex-col gap-0.5 max-h-64 overflow-y-auto">
              {availableScripts.map(asset => {
                const isBound = obj.scriptBindings.some(b => b.scriptId === asset.id);
                return (
                  <button key={asset.id}
                    onClick={() => { if (!isBound) attachScript(obj.id, asset.id, asset.type as 'js' | 'nimble'); setShowScriptPicker(false); }}
                    className={`flex items-center gap-2 px-2 py-1 rounded text-[11px] text-left cursor-pointer ${
                      isBound ? 'text-text-muted' : 'text-text-secondary hover:bg-surface-hover hover:text-text-primary'
                    }`}
                    disabled={isBound}
                  >
                    <span className="text-[9px] font-mono font-bold" style={{ color: asset.type === 'js' ? '#f59e0b' : '#7c3aed' }}>
                      {asset.type === 'js' ? 'JS' : 'NB'}
                    </span>
                    <span className="truncate">{asset.name}</span>
                    {isBound && <span className="text-[9px] text-text-muted ml-auto">bağlı</span>}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
