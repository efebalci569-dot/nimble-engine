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
import {
  SlidersHorizontal, ChevronRight, Trash2, Image as ImageIcon, Film, Weight, Square, Video, Lightbulb, Sparkles, Volume2, Type, Grid3x3,
  Move, Plus, FileCode2, Workflow, X, Clapperboard, Tag, Box, type LucideIcon,
} from 'lucide-react';

interface Vec2InputProps { label: string; value: { x: number; y: number }; onChange: (v: { x: number; y: number }) => void; }
interface NumberInputProps { label: string; value: number; onChange: (v: number) => void; step?: number; }
interface ColorInputProps { label: string; value: string; onChange: (v: string) => void; }
interface ToggleInputProps { label: string; value: boolean; onChange: (v: boolean) => void; }
interface PropertyInputProps { prop: ScriptProperty; value: unknown; onChange: (v: unknown) => void; }

const rowCls = 'grid grid-cols-[minmax(84px,42%)_minmax(0,1fr)] items-center gap-2 min-h-[26px]';
const labelCls = 'text-[12px] text-text-secondary truncate';
const fieldCls = 'h-[26px] w-full bg-input border border-border rounded-md px-2 text-[12px] text-text-primary outline-none focus:border-accent transition-colors';

function Vec2Input({ label, value, onChange }: Vec2InputProps) {
  return (
    <div className={rowCls}>
      <span className={labelCls}>{label}</span>
      <div className="flex gap-1">
        {(['x', 'y'] as const).map(axis => (
          <label key={axis} className="flex-1 min-w-0 flex items-center bg-input rounded-md h-[26px] border border-border focus-within:border-accent overflow-hidden">
            <span className={`w-5 h-full flex items-center justify-center text-[11px] font-semibold ${axis === 'x' ? 'text-[#ff7a88] bg-[#ff7a88]/10' : 'text-[#6fdc8c] bg-[#6fdc8c]/10'}`}>{axis.toUpperCase()}</span>
            <input type="number" value={value?.[axis] ?? 0} onChange={e => onChange({ ...value, [axis]: parseFloat(e.target.value) || 0 })}
              aria-label={`${label} ${axis.toUpperCase()}`}
              className="flex-1 min-w-0 bg-transparent px-1.5 text-[12px] text-text-primary outline-none tabular-nums" />
          </label>
        ))}
      </div>
    </div>
  );
}

function NumberInput({ label, value, onChange, step = 1 }: NumberInputProps) {
  return (
    <label className={rowCls}>
      <span className={labelCls}>{label}</span>
      <input type="number" value={value} step={step} onChange={e => onChange(parseFloat(e.target.value) || 0)} className={`${fieldCls} tabular-nums`} />
    </label>
  );
}

function ColorInput({ label, value, onChange }: ColorInputProps) {
  return (
    <div className={rowCls}>
      <span className={labelCls}>{label}</span>
      <div className="flex items-center gap-1 min-w-0">
        <label className="relative w-[26px] h-[26px] rounded-md border border-border-light overflow-hidden flex-shrink-0 cursor-pointer" style={{ background: value }} title="Renk seç">
          <input type="color" value={value} onChange={e => onChange(e.target.value)} className="absolute inset-0 opacity-0 cursor-pointer" aria-label={label} />
        </label>
        <input type="text" value={value} onChange={e => onChange(e.target.value)} className={`${fieldCls} font-mono`} />
      </div>
    </div>
  );
}

function Switch({ value, onChange, label, size = 'md' }: { value: boolean; onChange: (v: boolean) => void; label: string; size?: 'sm' | 'md' }) {
  const w = size === 'sm' ? 'w-7 h-4' : 'w-8 h-[18px]';
  const k = size === 'sm' ? 'w-3 h-3' : 'w-3.5 h-3.5';
  return (
    <button type="button" role="switch" aria-checked={value} aria-label={label} onClick={() => onChange(!value)}
      className={`${w} rounded-full transition-colors cursor-pointer flex-shrink-0 flex items-center px-[2px] ${value ? 'bg-accent' : 'bg-surface-hover'}`}>
      <span className={`${k} rounded-full bg-white shadow transition-transform ${value ? (size === 'sm' ? 'translate-x-3' : 'translate-x-[14px]') : ''}`} />
    </button>
  );
}

function ToggleInput({ label, value, onChange }: ToggleInputProps) {
  return (
    <div className={rowCls}>
      <span className={labelCls}>{label}</span>
      <Switch value={value} onChange={onChange} label={label} />
    </div>
  );
}

function TextInput({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <label className={rowCls}>
      <span className={labelCls}>{label}</span>
      <input type="text" value={value} placeholder={placeholder} onChange={e => onChange(e.target.value)} className={fieldCls} />
    </label>
  );
}

function SelectInput({ label, value, options, onChange }: { label: string; value: string; options: { value: string; label: string }[]; onChange: (v: string) => void }) {
  return (
    <label className={rowCls}>
      <span className={labelCls}>{label}</span>
      <select value={value} onChange={e => onChange(e.target.value)} className={`${fieldCls} cursor-pointer`}>
        {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  );
}

const COMPONENT_META: Record<string, { label: string; icon: LucideIcon; tint: string }> = {
  SpriteRenderer: { label: 'Sprite', icon: ImageIcon, tint: '#5ad1e8' },
  AnimationPlayer: { label: 'Animasyon', icon: Film, tint: '#ff8bd1' },
  Rigidbody: { label: 'Fizik gövdesi', icon: Weight, tint: '#a99bff' },
  BoxCollider: { label: 'Kutu çarpıştırıcı', icon: Square, tint: '#6fdc8c' },
  Camera2D: { label: 'Kamera', icon: Video, tint: '#7fb2ff' },
  Light2D: { label: 'Işık', icon: Lightbulb, tint: '#f2b134' },
  ParticleEmitter: { label: 'Parçacık yayıcı', icon: Sparkles, tint: '#ff8bd1' },
  AudioSource: { label: 'Ses kaynağı', icon: Volume2, tint: '#4fd18b' },
  Text: { label: 'Metin', icon: Type, tint: '#c7c3dc' },
  Tilemap: { label: 'Tilemap', icon: Grid3x3, tint: '#7ccf5a' },
};

/** Unity tarzı açılır-kapanır bileşen kartı */
function Foldout({ title, icon: Icon, tint, enabled, onToggle, onRemove, children, defaultOpen = true }: {
  title: string; icon: LucideIcon; tint: string; enabled?: boolean; onToggle?: (v: boolean) => void; onRemove?: () => void; children?: React.ReactNode; defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-border">
      <div className="h-[32px] flex items-center gap-2 px-2 group/fold">
        <button type="button" onClick={() => setOpen(o => !o)} aria-expanded={open} className="flex items-center gap-1.5 flex-1 min-w-0 text-left cursor-pointer">
          <ChevronRight size={13} className={`text-text-muted transition-transform ${open ? 'rotate-90' : ''}`} />
          <Icon size={14} style={{ color: enabled === false ? 'var(--color-text-muted)' : tint }} />
          <span className={`text-[12px] font-semibold truncate ${enabled === false ? 'text-text-muted' : 'text-text-primary'}`}>{title}</span>
        </button>
        {onRemove && (
          <button type="button" onClick={onRemove} title="Bileşeni kaldır" aria-label="Bileşeni kaldır"
            className="w-6 h-6 rounded-md flex items-center justify-center text-text-muted opacity-0 group-hover/fold:opacity-100 hover:text-error hover:bg-error/10 cursor-pointer">
            <Trash2 size={13} />
          </button>
        )}
        {onToggle && <Switch value={!!enabled} onChange={onToggle} label={`${title} etkin`} size="sm" />}
      </div>
      {open && children && <div className="px-3 pb-3 pt-0.5 flex flex-col gap-1.5">{children}</div>}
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
          <span className="text-[12px] text-text-secondary truncate">{label}</span>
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
      <span className="text-[12px] text-text-secondary">Fırça (B tuşu ile boya, sağ tık siler)</span>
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
    <div className="flex flex-col">
      <Foldout title="Sahne" icon={Clapperboard} tint="#7fb2ff">
        <TextInput label="Ad" value={activeScene.name} onChange={v => renameScene(activeScene.id, v)} />
        <ColorInput label="Arka plan" value={activeScene.backgroundColor} onChange={updateSceneBackground} />
      </Foldout>
      <Foldout title="Piksel görüntü" icon={Grid3x3} tint="#5ad1e8">
        <ToggleInput label="Piksel mükemmel" value={st.pixelPerfect} onChange={v => set('pixelPerfect', v)} />
        <SelectInput label="Çözünürlük" value={presets.includes(resKey) ? resKey : 'custom'}
          options={[...presets.map(p => ({ value: p, label: p.replace('x', ' × ') })), ...(presets.includes(resKey) ? [] : [{ value: 'custom', label: 'Özel' }])]}
          onChange={v => { if (v === 'custom') return; const [x, y] = v.split('x').map(Number); set('resolution', { x, y }); }} />
        <Vec2Input label="Özel çözünürlük" value={st.resolution} onChange={v => set('resolution', { x: Math.max(16, Math.round(v.x)), y: Math.max(16, Math.round(v.y)) })} />
      </Foldout>
      <Foldout title="Fizik" icon={Weight} tint="#a99bff">
        <NumberInput label="Yerçekimi" value={st.gravity} step={50} onChange={v => set('gravity', v)} />
        <ToggleInput label="Y sıralama" value={st.ySort} onChange={v => set('ySort', v)} />
      </Foldout>
      <Foldout title="Işık ve efektler" icon={Lightbulb} tint="#f2b134">
        <div className={rowCls}>
          <span className={labelCls}>Ortam ışığı</span>
          <div className="flex items-center gap-2">
            <input type="range" min={0} max={1} step={0.01} value={st.ambientLight} onChange={e => set('ambientLight', parseFloat(e.target.value))} className="flex-1 min-w-0" aria-label="Ortam ışığı" />
            <span className="w-9 text-right text-[12px] tabular-nums text-text-secondary">{Math.round(st.ambientLight * 100)}%</span>
          </div>
        </div>
        <ColorInput label="Karanlık rengi" value={st.ambientColor} onChange={v => set('ambientColor', v)} />
        <ToggleInput label="Tarama çizgisi" value={st.scanlines} onChange={v => set('scanlines', v)} />
        <ToggleInput label="Vinyet" value={st.vignette} onChange={v => set('vignette', v)} />
      </Foldout>
      <Foldout title="Editör ve hata ayıklama" icon={SlidersHorizontal} tint="#9b98b3" defaultOpen={false}>
        <ToggleInput label="Çarpışmaları göster" value={st.showColliders} onChange={v => set('showColliders', v)} />
        <ToggleInput label="FPS göster" value={st.showFps} onChange={v => set('showFps', v)} />
        <ToggleInput label="Izgaraya yapış" value={st.snapToGrid} onChange={v => set('snapToGrid', v)} />
        <NumberInput label="Izgara boyutu" value={st.gridSize} onChange={v => set('gridSize', Math.max(1, v))} />
      </Foldout>
    </div>
  );
}

export default function InspectorPanel() {
  const {
    activeScene, activeObjectId, updateObjectTransform, updateComponentProperty,
    project, attachScript, detachScript, openScript,
    renameObject, setObjectTag, addComponent, removeComponent, openSprite,
    tileBrush, setTileBrush, resizeTilemap, openStudio,
  } = useEditorStore();
  const [showScriptPicker, setShowScriptPicker] = useState(false);
  const [showComponentPicker, setShowComponentPicker] = useState(false);

  const obj = activeObjectId && activeScene ? activeScene.objects[activeObjectId] : null;

  if (!obj) {
    return (
      <div className="flex flex-col h-full">
        <header className="h-[34px] flex items-center gap-2 px-3 border-b border-border flex-shrink-0">
          <SlidersHorizontal size={14} className="text-text-muted" />
          <h2 className="text-[12px] font-semibold text-text-primary m-0">Denetçi</h2>
          <span className="ml-auto text-[11px] text-text-muted">Sahne ayarları</span>
        </header>
        <div className="flex-1 overflow-y-auto">
          <p className="px-3 py-2.5 text-[12px] text-text-muted border-b border-border m-0">Bir nesne seçtiğinde ayarları burada görünür. Şimdilik sahnenin ayarlarını düzenliyorsun.</p>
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
            options={[{ value: '', label: 'Şekil (sprite yok)' }, ...spriteAssets.map(a => ({ value: a.id, label: a.name }))]}
            onChange={x => setProp(comp, f.key, x || null)} />
          {typeof v === 'string' && project?.assets[v] && (
            <button onClick={() => openSprite(v)} className="text-[10px] text-accent hover:text-accent-hover cursor-pointer self-end">Piksel editörde aç</button>
          )}
        </div>
      );
      case 'sound': return (
        <SelectInput key={f.key} label={f.label} value={String(v ?? '')}
          options={[{ value: '', label: 'Yok' }, ...soundAssets.map(a => ({ value: a.name, label: a.name })), ...Object.keys(SFX_PRESETS).map(k => ({ value: k, label: `Hazır ses: ${k}` }))]}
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
      <header className="h-[34px] flex items-center gap-2 px-3 border-b border-border flex-shrink-0">
        <SlidersHorizontal size={14} className="text-text-muted" />
        <h2 className="text-[12px] font-semibold text-text-primary m-0">Denetçi</h2>
      </header>
      <div className="flex-1 overflow-y-auto">
        {/* Nesne kimliği */}
        <div className="p-3 flex flex-col gap-2 border-b border-border">
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-md bg-surface flex items-center justify-center flex-shrink-0"><Box size={15} className="text-accent" /></span>
            <input value={obj.name} onChange={e => renameObject(obj.id, e.target.value)} aria-label="Nesne adı"
              className="flex-1 min-w-0 h-7 bg-input border border-border rounded-md px-2 text-[13px] font-semibold text-text-primary outline-none focus:border-accent" />
          </div>
          <label className="flex items-center gap-2">
            <Tag size={13} className="text-text-muted ml-1.5" />
            <input value={obj.tag} placeholder="Etiket yok" onChange={e => setObjectTag(obj.id, e.target.value)} aria-label="Etiket"
              className="flex-1 min-w-0 h-[26px] bg-input border border-border rounded-md px-2 text-[12px] text-text-primary outline-none focus:border-accent" />
          </label>
        </div>

        <Foldout title="Dönüşüm" icon={Move} tint="#ff9f43">
          <Vec2Input label="Konum" value={obj.transform.position} onChange={v => updateObjectTransform(obj.id, 'position', v)} />
          <NumberInput label="Döndürme" value={obj.transform.rotation} onChange={v => updateObjectTransform(obj.id, 'rotation', v)} />
          <Vec2Input label="Ölçek" value={obj.transform.scale} onChange={v => updateObjectTransform(obj.id, 'scale', v)} />
        </Foldout>

        {obj.components.map(comp => {
          const meta = COMPONENT_META[comp.type] ?? { label: comp.type, icon: Box, tint: '#9b98b3' };
          return (
            <Foldout key={comp.type} title={meta.label} icon={meta.icon} tint={meta.tint} enabled={comp.enabled}
              onToggle={v => updateComponentProperty(obj.id, comp.type, 'enabled', v)}
              onRemove={() => removeComponent(obj.id, comp.type)}>
              {comp.type === 'SpriteRenderer' && (
                <>
                  <ColorInput label="Renk" value={(comp.properties.color as string) || '#ffffff'} onChange={v => updateComponentProperty(obj.id, comp.type, 'color', v)} />
                  <NumberInput label="Opaklık" value={(comp.properties.opacity as number) ?? 1} onChange={v => updateComponentProperty(obj.id, comp.type, 'opacity', v)} step={0.1} />
                  <ToggleInput label="Yatay aynala" value={(comp.properties.flipX as boolean) ?? false} onChange={v => updateComponentProperty(obj.id, comp.type, 'flipX', v)} />
                  <ToggleInput label="Dikey aynala" value={(comp.properties.flipY as boolean) ?? false} onChange={v => updateComponentProperty(obj.id, comp.type, 'flipY', v)} />
                </>
              )}
              {comp.type === 'AnimationPlayer' && (
                <>
                  <ToggleInput label="Oynuyor" value={!!comp.properties.playing} onChange={v => setProp(comp, 'playing', v)} />
                  <TextInput label="Aktif klip" value={String(comp.properties.currentClip ?? '')} onChange={v => setProp(comp, 'currentClip', v || null)} />
                  <NumberInput label="Hız" value={Number(comp.properties.speed ?? 1)} step={0.1} onChange={v => setProp(comp, 'speed', v)} />
                  <ClipEditor clips={(comp.properties.clips as AnimationClip[]) || []} onChange={clips => setProp(comp, 'clips', clips)} />
                  <button type="button" onClick={() => openStudio('anim')}
                    className="h-7 rounded-md bg-surface hover:bg-surface-hover text-[12px] text-text-primary cursor-pointer flex items-center justify-center gap-1.5">
                    <Film size={13} className="text-[#ff8bd1]" /> Animasyon stüdyosunda düzenle
                  </button>
                </>
              )}
              {comp.type === 'Rigidbody' && (
                <>
                  <NumberInput label="Kütle" value={(comp.properties.mass as number) ?? 1} onChange={v => updateComponentProperty(obj.id, comp.type, 'mass', v)} step={0.1} />
                  <NumberInput label="Yerçekimi çarpanı" value={(comp.properties.gravityScale as number) ?? 1} onChange={v => updateComponentProperty(obj.id, comp.type, 'gravityScale', v)} step={0.1} />
                  <ToggleInput label="Kinematik" value={(comp.properties.isKinematic as boolean) ?? false} onChange={v => updateComponentProperty(obj.id, comp.type, 'isKinematic', v)} />
                </>
              )}
              {comp.type === 'BoxCollider' && (
                <>
                  <Vec2Input label="Boyut" value={(comp.properties.size as { x: number; y: number }) ?? { x: 1, y: 1 }} onChange={v => updateComponentProperty(obj.id, comp.type, 'size', v)} />
                  <ToggleInput label="Tetikleyici" value={(comp.properties.isTrigger as boolean) ?? false} onChange={v => updateComponentProperty(obj.id, comp.type, 'isTrigger', v)} />
                </>
              )}
              {COMPONENT_FIELDS[comp.type]?.map(f => renderField(comp, f))}
              {comp.type === 'ParticleEmitter' && (
                <div className="flex flex-col gap-1.5 pt-1">
                  <span className={labelCls}>Hazır efektler</span>
                  <div className="flex flex-wrap gap-1">
                    {Object.keys(PARTICLE_PRESETS).map(name => (
                      <button type="button" key={name} onClick={() => {
                        const p = PARTICLE_PRESETS[name];
                        for (const [k, val] of Object.entries(p)) if (k !== 'count' && k !== 'drag' && k !== 'shape') setProp(comp, k, val);
                      }} className="h-6 px-2 rounded-md bg-surface hover:bg-surface-hover text-[11px] text-text-secondary hover:text-text-primary cursor-pointer">{name}</button>
                    ))}
                  </div>
                </div>
              )}
              {comp.type === 'Tilemap' && (() => {
                const tm = readTilemap(comp.properties);
                const tileset = tm.tilesetId ? project?.assets[tm.tilesetId] : undefined;
                return (
                  <>
                    <SelectInput label="Tileset" value={tm.tilesetId ?? ''}
                      options={[{ value: '', label: 'Düz renkler' }, ...spriteAssets.map(a => ({ value: a.id, label: a.name }))]}
                      onChange={v => setProp(comp, 'tilesetId', v || null)} />
                    <NumberInput label="Karo boyutu" value={tm.tileSize} onChange={v => setProp(comp, 'tileSize', Math.max(1, v))} />
                    <div className={rowCls}>
                      <span className={labelCls}>Sütun × satır</span>
                      <div className="flex items-center gap-1">
                        <input type="number" defaultValue={tm.cols} key={`c${tm.cols}`} onBlur={e => resizeTilemap(obj.id, Number(e.target.value), tm.rows)} aria-label="Sütun" className={`${fieldCls} tabular-nums`} />
                        <X size={12} className="text-text-muted flex-shrink-0" />
                        <input type="number" defaultValue={tm.rows} key={`r${tm.rows}`} onBlur={e => resizeTilemap(obj.id, tm.cols, Number(e.target.value))} aria-label="Satır" className={`${fieldCls} tabular-nums`} />
                      </div>
                    </div>
                    <ToggleInput label="Katı" value={tm.solid} onChange={v => setProp(comp, 'solid', v)} />
                    <TextInput label="Tek yönlü karolar" value={(tm.oneWayTiles || []).join(',')} placeholder="4,5"
                      onChange={v => setProp(comp, 'oneWayTiles', v.split(',').map(s => parseInt(s, 10)).filter(n => !isNaN(n)))} />
                    <TextInput label="Dekor karolar" value={(tm.decorTiles || []).join(',')} placeholder="6,7"
                      onChange={v => setProp(comp, 'decorTiles', v.split(',').map(s => parseInt(s, 10)).filter(n => !isNaN(n)))} />
                    <TilePalette tileset={tileset} brush={tileBrush} onPick={setTileBrush} />
                    <button type="button" onClick={() => { if (confirm('Tüm karolar silinsin mi?')) setProp(comp, 'data', new Array(tm.cols * tm.rows).fill(0)); }}
                      className="text-[12px] text-error/80 hover:text-error cursor-pointer self-start">Haritayı temizle</button>
                  </>
                );
              })()}
            </Foldout>
          );
        })}

        {/* Scriptler */}
        <div className="border-b border-border">
          <div className="h-[32px] flex items-center gap-2 px-3">
            <FileCode2 size={14} className="text-gold" />
            <span className="text-[12px] font-semibold text-text-primary">Scriptler</span>
            <span className="text-[11px] text-text-muted">{obj.scriptBindings.length}</span>
          </div>
          <div className="px-3 pb-3 flex flex-col gap-2">
            {obj.scriptBindings.map(binding => {
              const asset = project?.assets[binding.scriptId];
              const scriptProps = allScriptProps(asset);
              const ScriptIcon = binding.scriptType === 'js' ? FileCode2 : Workflow;
              return (
                <div key={binding.scriptId} className="rounded-md bg-surface/60 border border-border group">
                  <div className="h-8 flex items-center gap-2 px-2">
                    <ScriptIcon size={14} className={binding.scriptType === 'js' ? 'text-gold' : 'text-[#a99bff]'} />
                    <button type="button" onClick={() => openScript(binding.scriptId)} title="Kodu aç"
                      className="flex-1 text-left text-[12px] text-text-primary hover:text-accent cursor-pointer truncate">
                      {asset?.name || 'Bilinmeyen script'}
                    </button>
                    <button type="button" onClick={() => detachScript(obj.id, binding.scriptId)} aria-label="Scripti kaldır" title="Scripti kaldır"
                      className="w-6 h-6 rounded-md flex items-center justify-center text-text-muted opacity-0 group-hover:opacity-100 hover:text-error hover:bg-error/10 cursor-pointer">
                      <X size={13} />
                    </button>
                  </div>
                  {scriptProps.length > 0 && (
                    <div className="flex flex-col gap-1.5 px-2 pb-2 pt-1 border-t border-border">
                      {scriptProps.map(prop => (
                        <PropertyInput key={prop.name}
                          prop={{ ...prop, label: prop.label?.split(' — ')[0] || prop.name }}
                          value={binding.properties?.[prop.name] ?? prop.defaultValue}
                          onChange={(v) => updateComponentProperty(obj.id, `Script:${binding.scriptId}`, prop.name, v)} />
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
            <div className="relative">
              <button type="button" onClick={() => setShowScriptPicker(!showScriptPicker)}
                className="w-full h-7 rounded-md bg-surface hover:bg-surface-hover text-[12px] text-text-secondary hover:text-text-primary cursor-pointer flex items-center justify-center gap-1.5">
                <Plus size={13} /> Script bağla
              </button>
              {showScriptPicker && (
                <div className="mt-1 bg-panel-header border border-border-light/70 rounded-lg p-1 flex flex-col max-h-64 overflow-y-auto shadow-[0_12px_32px_rgba(0,0,0,0.45)]">
                  {availableScripts.length === 0 && <div className="text-[12px] text-text-muted px-2 py-1.5">Projede script yok. Proje panelinden yeni bir JS dosyası oluştur.</div>}
                  {availableScripts.map(asset => {
                    const isBound = obj.scriptBindings.some(b => b.scriptId === asset.id);
                    const AIcon = asset.type === 'js' ? FileCode2 : Workflow;
                    return (
                      <button type="button" key={asset.id} disabled={isBound}
                        onClick={() => { attachScript(obj.id, asset.id, asset.type as 'js' | 'nimble'); setShowScriptPicker(false); }}
                        className="flex items-center gap-2 px-2 h-7 rounded-md text-[12px] text-left text-text-secondary enabled:hover:bg-accent enabled:hover:text-white disabled:text-text-muted cursor-pointer disabled:cursor-default">
                        <AIcon size={13} />
                        <span className="truncate">{asset.name}</span>
                        {isBound && <span className="text-[11px] ml-auto">bağlı</span>}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Bileşen ekle */}
        <div className="p-3">
          <button type="button" onClick={() => setShowComponentPicker(!showComponentPicker)}
            className="w-full h-8 rounded-md bg-accent/15 hover:bg-accent/25 text-[12px] font-medium text-accent-hover cursor-pointer flex items-center justify-center gap-1.5">
            <Plus size={14} /> Bileşen ekle
          </button>
          {showComponentPicker && (
            <div className="mt-1 bg-panel-header border border-border-light/70 rounded-lg p-1 flex flex-col shadow-[0_12px_32px_rgba(0,0,0,0.45)]">
              {missingComponents.length === 0 && <div className="text-[12px] text-text-muted px-2 py-1.5">Bütün bileşenler zaten ekli</div>}
              {missingComponents.map(c => {
                const meta = COMPONENT_META[c.type] ?? { label: c.label, icon: Box, tint: '#9b98b3' };
                const CIcon = meta.icon;
                return (
                  <button type="button" key={c.type} onClick={() => { addComponent(obj.id, c.type); setShowComponentPicker(false); }}
                    className="flex items-center gap-2 px-2 py-1.5 rounded-md text-left hover:bg-surface-hover cursor-pointer">
                    <CIcon size={14} style={{ color: meta.tint }} className="flex-shrink-0" />
                    <span className="flex flex-col min-w-0">
                      <span className="text-[12px] text-text-primary">{meta.label}</span>
                      <span className="text-[11px] text-text-muted truncate">{c.desc}</span>
                    </span>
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
