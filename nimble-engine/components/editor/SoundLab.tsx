'use client';

// ══════════════════════════════════════════════════════════════
//  Ses Laboratuvarı — chiptune SFX üretici, WAV dışa aktarma, ses içe aktarma
// ══════════════════════════════════════════════════════════════
import { useEffect, useMemo, useRef, useState } from 'react';
import { useEditorStore } from '@/lib/store/editor-store';
import { SFX_PRESETS, SFX_PRESET_LABELS, mutateSfx, renderSfxToWav, sharedAudio, type SfxParams, type Waveform } from '@/lib/engine/audio';
import { Play, Shuffle, Save, Download, Upload, AudioLines, Music, Square, Zap } from 'lucide-react';
import { Button } from '@/components/ui/kit';

const WAVES: Waveform[] = ['square', 'triangle', 'sawtooth', 'sine', 'noise'];
const WAVE_LABELS: Record<Waveform, string> = { square: 'Kare', triangle: 'Üçgen', sawtooth: 'Testere', sine: 'Sinüs', noise: 'Gürültü' };
const SLIDERS: { key: keyof SfxParams; label: string; min: number; max: number; step: number }[] = [
  { key: 'freq', label: 'Başlangıç perdesi (Hz)', min: 40, max: 2400, step: 1 },
  { key: 'freqEnd', label: 'Bitiş perdesi (Hz)', min: 20, max: 2400, step: 1 },
  { key: 'duration', label: 'Süre (sn)', min: 0.02, max: 1.5, step: 0.01 },
  { key: 'attack', label: 'Atak', min: 0.001, max: 0.3, step: 0.001 },
  { key: 'sustain', label: 'Sürdürme', min: 0, max: 1, step: 0.01 },
  { key: 'volume', label: 'Ses düzeyi', min: 0, max: 1, step: 0.01 },
  { key: 'vibratoDepth', label: 'Titreşim derinliği', min: 0, max: 120, step: 1 },
  { key: 'vibratoRate', label: 'Titreşim hızı', min: 0, max: 40, step: 0.5 },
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
      g.fillStyle = '#13121a'; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(255,255,255,0.06)'; g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke();
      g.fillStyle = '#f2b134';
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
      if (!/^audio\/[\w.+-]+$/.test(file.type)) { alert('Bu bir ses dosyası değil'); return; }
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
      <div className="w-48 flex-shrink-0 border-r border-border p-2 flex flex-col gap-0.5 overflow-y-auto">
        <span className="text-[11px] text-text-muted px-2 pb-1">Hazır efektler</span>
        {Object.keys(SFX_PRESETS).map(k => (
          <button type="button" key={k} onClick={() => fromPreset(k)}
            className="h-7 px-2 rounded-md text-left text-[12px] text-text-secondary hover:bg-surface-hover hover:text-text-primary cursor-pointer flex items-center gap-2">
            <Zap size={12} className="text-gold flex-shrink-0" />
            <span className="truncate">{SFX_PRESET_LABELS[k] ?? k}</span>
          </button>
        ))}
      </div>

      <div className="flex-1 min-w-0 p-3 flex flex-col gap-3 overflow-y-auto">
        <div className="flex items-center gap-2 flex-wrap">
          <Button variant="play" icon={Play} onClick={() => play()}>Çal</Button>
          <Button variant="secondary" icon={Shuffle} onClick={() => { const p = mutateSfx(params, 0.15); setParams(p); play(p); }}>Varyasyon</Button>
          <div className="flex rounded-md border border-border overflow-hidden ml-1" role="radiogroup" aria-label="Dalga biçimi">
            {WAVES.map(w => (
              <button type="button" key={w} role="radio" aria-checked={params.wave === w} onClick={() => setParams({ ...params, wave: w })}
                className={`h-8 px-2.5 text-[12px] cursor-pointer ${params.wave === w ? 'bg-accent text-white' : 'bg-surface text-text-secondary hover:text-text-primary'}`}>{WAVE_LABELS[w]}</button>
            ))}
          </div>
        </div>
        <canvas ref={canvasRef} className="w-full h-20 rounded-lg border border-border" aria-label="Dalga önizlemesi" />
        <div className="grid gap-x-5 gap-y-2.5" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))' }}>
          {SLIDERS.map(s => (
            <label key={s.key} className="flex flex-col gap-1">
              <span className="flex justify-between text-[12px] text-text-secondary"><span>{s.label}</span><span className="tabular-nums text-text-muted">{Number(params[s.key]).toFixed(s.step < 0.01 ? 3 : s.step < 1 ? 2 : 0)}</span></span>
              <input type="range" min={s.min} max={s.max} step={s.step} value={Number(params[s.key])}
                onChange={e => setParams({ ...params, [s.key]: parseFloat(e.target.value) })}
                onMouseUp={() => play()} />
            </label>
          ))}
        </div>
        <div className="flex items-center gap-2 pt-2 border-t border-border flex-wrap">
          <input value={name} onChange={e => setName(e.target.value)} placeholder="ses_adi" aria-label="Ses adı"
            className="h-8 w-40 bg-input border border-border rounded-md px-2 text-[12px] text-text-primary outline-none font-mono focus:border-accent" />
          <Button variant="primary" icon={Save} onClick={save}>{editingId ? 'Güncelle' : 'Projeye kaydet'}</Button>
          <Button variant="secondary" icon={Download} onClick={downloadWav}>WAV</Button>
          <code className="text-[12px] text-text-muted">Nimble.playSound(&quot;{name || 'ses'}&quot;)</code>
        </div>
      </div>

      <div className="w-52 flex-shrink-0 border-l border-border p-2 flex flex-col gap-0.5 overflow-y-auto">
        <div className="flex items-center justify-between px-2 pb-1">
          <span className="text-[11px] text-text-muted">Projedeki sesler</span>
          <button type="button" onClick={importAudio} className="text-[12px] text-accent-hover cursor-pointer hover:underline flex items-center gap-1"><Upload size={12} />Dosya</button>
        </div>
        {sounds.length === 0 && <div className="text-[12px] text-text-muted px-2">Henüz ses yok. Bir efekt kaydet ya da .wav, .mp3, .ogg ekle.</div>}
        {sounds.map(a => (
          <button type="button" key={a.id} onClick={() => {
            if (a.type === 'sound') { try { const p = JSON.parse(a.content || '{}') as SfxParams; setParams(p); setName(a.name); setEditingId(a.id); play(p); } catch { /* */ } }
            else if (a.content) sharedAudio.playUrl(a.id, a.content);
          }} className={`h-7 px-2 rounded-md text-left text-[12px] cursor-pointer truncate flex items-center gap-2 ${editingId === a.id ? 'bg-selection text-text-primary' : 'text-text-secondary hover:bg-surface-hover hover:text-text-primary'}`}>
            {a.type === 'sound' ? <AudioLines size={12} className="text-success flex-shrink-0" /> : <Music size={12} className="text-[#c58bff] flex-shrink-0" />}
            <span className="truncate">{a.name}</span>
          </button>
        ))}
        {sounds.some(s => s.type === 'audio') && (
          <button type="button" onClick={() => sharedAudio.stopAll()} className="mt-1 h-7 px-2 rounded-md text-[12px] text-text-muted hover:text-error cursor-pointer flex items-center gap-2"><Square size={11} fill="currentColor" />Hepsini durdur</button>
        )}
      </div>
    </div>
  );
}
