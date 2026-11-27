'use client';

// ══════════════════════════════════════════════════════════════
//  Ses Laboratuvarı — chiptune SFX üretici, WAV dışa aktarma, ses içe aktarma
// ══════════════════════════════════════════════════════════════
import { useEffect, useMemo, useRef, useState } from 'react';
import { useEditorStore } from '@/lib/store/editor-store';
import { SFX_PRESETS, SFX_PRESET_LABELS, mutateSfx, renderSfxToWav, sharedAudio, type SfxParams, type Waveform } from '@/lib/engine/audio';

const WAVES: Waveform[] = ['square', 'triangle', 'sawtooth', 'sine', 'noise'];
const SLIDERS: { key: keyof SfxParams; label: string; min: number; max: number; step: number }[] = [
  { key: 'freq', label: 'Başlangıç Hz', min: 40, max: 2400, step: 1 },
  { key: 'freqEnd', label: 'Bitiş Hz', min: 20, max: 2400, step: 1 },
  { key: 'duration', label: 'Süre', min: 0.02, max: 1.5, step: 0.01 },
  { key: 'attack', label: 'Atak', min: 0.001, max: 0.3, step: 0.001 },
  { key: 'sustain', label: 'Sustain', min: 0, max: 1, step: 0.01 },
  { key: 'volume', label: 'Ses', min: 0, max: 1, step: 0.01 },
  { key: 'vibratoDepth', label: 'Vibrato derinlik', min: 0, max: 120, step: 1 },
  { key: 'vibratoRate', label: 'Vibrato hız', min: 0, max: 40, step: 0.5 },
  { key: 'arpeggio', label: 'Arpej', min: 0.5, max: 2.5, step: 0.005 },
];

export default function SoundLab() {
  const { project, createAsset, findOrCreateFolder, updateAssetContent } = useEditorStore();
  const [params, setParams] = useState<SfxParams>({ ...SFX_PRESETS.coin });
  const [name, setName] = useState('para');
  const [editingId, setEditingId] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sounds = useMemo(() => (project ? Object.values(project.assets).filter(a => a.type === 'sound' || a.type === 'audio') : []), [project]);

  // Dalga formu önizlemesi
  useEffect(() => {
    let cancelled = false;
    const cv = canvasRef.current;
    if (!cv) return;
    const rate = 22050;
    const ctx = new OfflineAudioContext(1, Math.max(1, Math.ceil(rate * (params.duration + 0.02))), rate);
    import('@/lib/engine/audio').then(({ scheduleSfx }) => {
      scheduleSfx(ctx, ctx.destination, params, 0);
      return ctx.startRendering();
    }).then(buf => {
      if (cancelled) return;
      const d = buf.getChannelData(0);
      const g = cv.getContext('2d')!;
      const w = cv.width = cv.clientWidth * 2, h = cv.height = cv.clientHeight * 2;
      g.fillStyle = '#16161d'; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(255,255,255,0.06)'; g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke();
      g.fillStyle = '#4fa3ff';
      const step = d.length / w;
      for (let x = 0; x < w; x++) {
        let mn = 1, mx = -1;
        for (let i = Math.floor(x * step); i < Math.floor((x + 1) * step); i++) { mn = Math.min(mn, d[i]); mx = Math.max(mx, d[i]); }
        g.fillRect(x, h / 2 - mx * h * 0.45, 1, Math.max(1, (mx - mn) * h * 0.45));
      }
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [params]);

  const play = (p = params) => sharedAudio.playSfx(p);

  const fromPreset = (key: string) => {
    const p = mutateSfx(SFX_PRESETS[key], 0.25);
    setParams(p);
    setName(SFX_PRESET_LABELS[key]?.toLowerCase().replace(/\s+/g, '_') || key);
    setEditingId(null);
    play(p);
  };

  const save = () => {
    if (editingId && project?.assets[editingId]) {
      updateAssetContent(editingId, JSON.stringify(params));
      return;
    }
    const folder = findOrCreateFolder('Sesler');
    const id = createAsset(name || 'ses', 'sound', folder, JSON.stringify(params));
    setEditingId(id);
  };

  const downloadWav = async () => {
    const blob = await renderSfxToWav(params);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${name || 'ses'}.wav`;
    a.click();
  };

  const importAudio = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'audio/*';
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return;
      if (file.size > 6 * 1024 * 1024) { alert('Ses dosyası 6 MB’tan küçük olmalı (proje tarayıcıda saklanır).'); return; }
      const reader = new FileReader();
      reader.onload = () => {
        const folder = findOrCreateFolder('Sesler');
        createAsset(file.name.replace(/\.[^.]+$/, ''), 'audio', folder, String(reader.result));
      };
      reader.readAsDataURL(file);
    };
    input.click();
  };

  return (
    <div className="h-full flex min-h-0">
      <div className="w-44 flex-shrink-0 border-r border-border p-2 flex flex-col gap-1 overflow-y-auto">
        <span className="text-[10px] text-text-muted uppercase tracking-wide mb-1">Ön ayarlar — tıkla, çal</span>
        {Object.keys(SFX_PRESETS).map(k => (
          <button key={k} onClick={() => fromPreset(k)}
            className="h-6 px-2 rounded text-left text-[11px] text-text-secondary hover:bg-surface-hover hover:text-text-primary cursor-pointer flex items-center justify-between">
            {SFX_PRESET_LABELS[k] ?? k}<span className="text-[9px] text-text-muted font-mono">{k}</span>
          </button>
        ))}
      </div>

      <div className="flex-1 min-w-0 p-3 flex flex-col gap-2 overflow-y-auto">
        <div className="flex items-center gap-2">
          <button onClick={() => play()} className="h-7 px-3 rounded bg-success/20 text-success text-[11px] font-medium cursor-pointer hover:bg-success/30">▶ Çal</button>
          <button onClick={() => { const p = mutateSfx(params, 0.15); setParams(p); play(p); }} className="h-7 px-3 rounded bg-surface border border-border text-[11px] text-text-secondary cursor-pointer hover:bg-surface-hover">⟳ Varyasyon</button>
          <div className="flex rounded border border-border overflow-hidden">
            {WAVES.map(w => (
              <button key={w} onClick={() => setParams({ ...params, wave: w })}
                className={`h-7 px-2 text-[10px] cursor-pointer ${params.wave === w ? 'bg-accent text-white' : 'bg-surface text-text-muted hover:text-text-primary'}`}>{w}</button>
            ))}
          </div>
        </div>
        <canvas ref={canvasRef} className="w-full h-16 rounded border border-border" />
        <div className="grid grid-cols-3 gap-x-4 gap-y-1.5">
          {SLIDERS.map(s => (
            <label key={s.key} className="flex flex-col gap-0.5">
              <span className="flex justify-between text-[10px] text-text-muted"><span>{s.label}</span><span className="font-mono text-text-secondary">{Number(params[s.key]).toFixed(s.step < 0.01 ? 3 : s.step < 1 ? 2 : 0)}</span></span>
              <input type="range" min={s.min} max={s.max} step={s.step} value={Number(params[s.key])}
                onChange={e => setParams({ ...params, [s.key]: parseFloat(e.target.value) })}
                onMouseUp={() => play()} className="accent-[#4a9eff]" />
            </label>
          ))}
        </div>
        <div className="flex items-center gap-2 mt-1">
          <input value={name} onChange={e => setName(e.target.value)} placeholder="ses_adi"
            className="h-7 w-40 bg-input border border-border rounded px-2 text-[11px] text-text-primary outline-none font-mono" />
          <button onClick={save} className="h-7 px-3 rounded bg-accent text-white text-[11px] cursor-pointer hover:bg-accent-hover">{editingId ? 'Güncelle' : 'Projeye Kaydet'}</button>
          <button onClick={downloadWav} className="h-7 px-3 rounded bg-surface border border-border text-[11px] text-text-secondary cursor-pointer hover:bg-surface-hover">WAV İndir</button>
          <span className="text-[10px] text-text-muted font-mono">Nimble.playSound(&quot;{name || 'ses'}&quot;)</span>
        </div>
      </div>

      <div className="w-48 flex-shrink-0 border-l border-border p-2 flex flex-col gap-1 overflow-y-auto">
        <div className="flex items-center justify-between mb-1">
          <span className="text-[10px] text-text-muted uppercase tracking-wide">Projedeki sesler</span>
          <button onClick={importAudio} className="text-[10px] text-accent cursor-pointer hover:text-accent-hover">+ Dosya</button>
        </div>
        {sounds.length === 0 && <div className="text-[10px] text-text-muted">Henüz ses yok. SFX kaydedin veya .wav/.mp3/.ogg ekleyin.</div>}
        {sounds.map(a => (
          <div key={a.id} className="flex items-center gap-1 group">
            <button onClick={() => {
              if (a.type === 'sound') { try { const p = JSON.parse(a.content || '{}') as SfxParams; setParams(p); setName(a.name); setEditingId(a.id); play(p); } catch { /* */ } }
              else if (a.content) sharedAudio.playUrl(a.id, a.content);
            }} className="flex-1 min-w-0 h-6 px-2 rounded text-left text-[11px] text-text-secondary hover:bg-surface-hover cursor-pointer truncate">
              <span className="text-[9px] font-mono mr-1.5" style={{ color: a.type === 'sound' ? '#22c55e' : '#8a4fd1' }}>{a.type === 'sound' ? 'SFX' : 'AUD'}</span>{a.name}
            </button>
          </div>
        ))}
        {sounds.some(s => s.type === 'audio') && (
          <button onClick={() => sharedAudio.stopAll()} className="text-[10px] text-text-muted hover:text-error cursor-pointer self-start mt-1">■ Tümünü durdur</button>
        )}
      </div>
    </div>
  );
}
