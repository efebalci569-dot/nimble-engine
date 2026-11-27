'use client';

// ══════════════════════════════════════════════════════════════
//  Müzik — chiptune adım sıralayıcı. Dört kanal: melodi (kare dalga), bas (üçgen),
//  arpej (testere) ve davul (gürültü). Döngü WAV olarak projeye kaydedilir;
//  oyunda Nimble.playMusic("ad") ile çalınır.
// ══════════════════════════════════════════════════════════════
import { useEffect, useMemo, useRef, useState } from 'react';
import { useEditorStore } from '@/lib/store/editor-store';
import { encodeWav } from '@/lib/engine/audio';
import { Play, Square, Save, Download, Eraser, Dices, Music, Drum, Waves, Piano, type LucideIcon } from 'lucide-react';
import { Button, cx } from '@/components/ui/kit';

type TrackId = 'lead' | 'bass' | 'arp' | 'drums';
interface Song { bpm: number; steps: number; tracks: Record<TrackId, number[][]>; volume: Record<TrackId, number>; octave: Record<TrackId, number> }

const NOTE_NAMES = ['Do', 'Do#', 'Re', 'Re#', 'Mi', 'Fa', 'Fa#', 'Sol', 'Sol#', 'La', 'La#', 'Si'];
const DRUMS = ['Kick', 'Trampet', 'Hi-hat'];
const TRACKS: { id: TrackId; label: string; icon: LucideIcon; color: string; wave: OscillatorType | 'noise' }[] = [
  { id: 'lead', label: 'Melodi', icon: Music, color: '#f2b134', wave: 'square' },
  { id: 'bass', label: 'Bas', icon: Waves, color: '#5e7cf7', wave: 'triangle' },
  { id: 'arp', label: 'Arpej', icon: Piano, color: '#ff8bd1', wave: 'sawtooth' },
  { id: 'drums', label: 'Davul', icon: Drum, color: '#4fd18b', wave: 'noise' },
];
const rowsOf = (t: TrackId) => (t === 'drums' ? 3 : 12);

function emptySong(steps = 16): Song {
  const g = (rows: number) => Array.from({ length: rows }, () => new Array(steps).fill(0));
  return { bpm: 120, steps, tracks: { lead: g(12), bass: g(12), arp: g(12), drums: g(3) }, volume: { lead: 0.5, bass: 0.6, arp: 0.3, drums: 0.6 }, octave: { lead: 5, bass: 3, arp: 4, drums: 0 } };
}

/** Başlangıç için hoş bir döngü: pentatonik melodi, kök bas, dört vuruş davul */
function demoSong(): Song {
  const s = emptySong(16);
  [0, 3, 7, 10, 12, 10, 7, 3].forEach((_, i) => { s.tracks.lead[[0, 4, 7, 9, 7, 4, 2, 4][i]][i * 2] = 1; });
  [0, 8].forEach(st => { s.tracks.bass[0][st] = 1; s.tracks.bass[0][st + 3] = 1; s.tracks.bass[7][st + 6] = 1; });
  for (let i = 0; i < 16; i++) { if (i % 4 === 0) s.tracks.drums[0][i] = 1; if (i % 8 === 4) s.tracks.drums[1][i] = 1; if (i % 2 === 1) s.tracks.drums[2][i] = 1; }
  return s;
}

const freq = (row: number, octave: number) => 440 * Math.pow(2, (octave * 12 + row - 57) / 12);

let noiseBuf: AudioBuffer | null = null;
function noise(ctx: BaseAudioContext) {
  if (noiseBuf && noiseBuf.sampleRate === ctx.sampleRate) return noiseBuf;
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return noiseBuf;
}

/** Bir adımdaki bütün notaları zamanlar (canlı çalma ve WAV için ortak) */
function scheduleStep(ctx: BaseAudioContext, dest: AudioNode, song: Song, step: number, t: number) {
  const len = 60 / song.bpm / 4;
  for (const tr of TRACKS) {
    const grid = song.tracks[tr.id];
    const vol = song.volume[tr.id];
    grid.forEach((row, r) => {
      if (!row[step]) return;
      const g = ctx.createGain();
      g.connect(dest);
      if (tr.wave === 'noise') {
        const src = ctx.createBufferSource();
        src.buffer = noise(ctx);
        const f = ctx.createBiquadFilter();
        if (r === 0) { // kick: düşen sinüs
          const o = ctx.createOscillator();
          o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.15);
          g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
          o.connect(g); o.start(t); o.stop(t + 0.22);
          return;
        }
        f.type = r === 1 ? 'bandpass' : 'highpass';
        f.frequency.value = r === 1 ? 1800 : 7000;
        const dur = r === 1 ? 0.14 : 0.05;
        g.gain.setValueAtTime(vol * (r === 1 ? 0.8 : 0.35), t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        src.connect(f); f.connect(g); src.start(t); src.stop(t + dur + 0.02);
        return;
      }
      const o = ctx.createOscillator();
      o.type = tr.wave;
      o.frequency.value = freq(r, song.octave[tr.id]);
      const dur = tr.id === 'arp' ? len * 0.6 : len * 0.95;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol * 0.3, t + 0.005);
      g.gain.setValueAtTime(vol * 0.3, t + dur * 0.7);
      g.gain.linearRampToValueAtTime(0, t + dur);
      o.connect(g); o.start(t); o.stop(t + dur + 0.01);
    });
  }
}

async function renderSong(song: Song, loops = 2): Promise<Blob> {
  const rate = 44100;
  const stepLen = 60 / song.bpm / 4;
  const total = stepLen * song.steps * loops;
  const ctx = new OfflineAudioContext(1, Math.ceil(rate * (total + 0.3)), rate);
  const master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination);
  for (let l = 0; l < loops; l++) for (let s = 0; s < song.steps; s++) scheduleStep(ctx, master, song, s, (l * song.steps + s) * stepLen);
  return encodeWav(await ctx.startRendering());
}

export default function MusicMaker() {
  const { createAsset, findOrCreateFolder, updateAssetMeta, project } = useEditorStore();
  const [song, setSong] = useState<Song>(demoSong);
  const [track, setTrack] = useState<TrackId>('lead');
  const [name, setName] = useState('muzik');
  const [playing, setPlaying] = useState(false);
  const [playStep, setPlayStep] = useState(-1);
  const [savedId, setSavedId] = useState<string | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const songRef = useRef(song);
  useEffect(() => { songRef.current = song; }, [song]);
  const paintRef = useRef<number | null>(null);

  // Canlı çalma: 25 ms'de bir ileriye bakan zamanlayıcı
  useEffect(() => {
    if (!playing) return;
    const ctx = ctxRef.current ?? new AudioContext();
    ctxRef.current = ctx;
    void ctx.resume();
    let step = 0;
    let next = ctx.currentTime + 0.05;
    const timer = setInterval(() => {
      const sng = songRef.current;
      const stepLen = 60 / sng.bpm / 4;
      while (next < ctx.currentTime + 0.12) {
        scheduleStep(ctx, ctx.destination, sng, step % sng.steps, next);
        const s = step % sng.steps;
        const delay = Math.max(0, (next - ctx.currentTime) * 1000);
        setTimeout(() => setPlayStep(s), delay);
        next += stepLen;
        step++;
      }
    }, 25);
    return () => { clearInterval(timer); setPlayStep(-1); };
  }, [playing]);

  useEffect(() => () => { void ctxRef.current?.close(); }, []);

  const meta = TRACKS.find(t => t.id === track)!;
  const grid = song.tracks[track];
  const rows = rowsOf(track);

  const setCell = (r: number, c: number, v: number) => setSong(s => {
    const tracks = { ...s.tracks, [track]: s.tracks[track].map((row, ri) => (ri === r ? row.map((x, ci) => (ci === c ? v : x)) : row)) };
    return { ...s, tracks };
  });

  const resize = (steps: number) => setSong(s => ({
    ...s, steps,
    tracks: Object.fromEntries(Object.entries(s.tracks).map(([k, g]) => [k, g.map(row => Array.from({ length: steps }, (_, i) => row[i % row.length] ?? 0))])) as Song['tracks'],
  }));

  const randomize = () => setSong(s => {
    const scale = [0, 2, 4, 7, 9];
    const g = Array.from({ length: 12 }, () => new Array(s.steps).fill(0));
    for (let i = 0; i < s.steps; i += Math.random() < 0.6 ? 2 : 1) if (Math.random() < 0.7) g[scale[Math.floor(Math.random() * scale.length)]][i] = 1;
    return { ...s, tracks: { ...s.tracks, [track]: track === 'drums' ? s.tracks.drums : g } };
  });

  const save = async () => {
    const blob = await renderSong(song);
    const url = await new Promise<string>(res => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.readAsDataURL(blob); });
    const folder = findOrCreateFolder('Müzik');
    const id = createAsset(name || 'muzik', 'audio', folder, url);
    updateAssetMeta(id, { song, loop: true });
    setSavedId(id);
  };

  const download = async () => {
    const blob = await renderSong(song);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${name || 'muzik'}.wav`;
    a.click();
  };

  const songs = useMemo(() => (project ? Object.values(project.assets).filter(a => a.type === 'audio' && a.meta && 'song' in a.meta) : []), [project]);

  return (
    <div className="h-full flex flex-col min-h-0">
      {/* Taşıma ve ayarlar */}
      <div className="flex items-center gap-2 px-3 h-12 border-b border-border flex-shrink-0">
        <Button variant={playing ? 'danger' : 'play'} icon={playing ? Square : Play} onClick={() => setPlaying(p => !p)}>{playing ? 'Durdur' : 'Çal'}</Button>
        <label className="flex items-center gap-2 ml-2">
          <span className="text-[12px] text-text-secondary">Tempo</span>
          <input type="range" min={60} max={200} value={song.bpm} onChange={e => setSong(s => ({ ...s, bpm: Number(e.target.value) }))} className="w-28" />
          <span className="text-[12px] tabular-nums text-text-primary w-16 whitespace-nowrap">{song.bpm} BPM</span>
        </label>
        <div className="flex rounded-md border border-border overflow-hidden ml-2">
          {[16, 32].map(n => (
            <button type="button" key={n} onClick={() => resize(n)} className={cx('h-7 px-2.5 text-[12px] cursor-pointer', song.steps === n ? 'bg-accent text-white' : 'bg-surface text-text-secondary hover:text-text-primary')}>{n} adım</button>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-2">
          <input value={name} onChange={e => setName(e.target.value.slice(0, 40))} aria-label="Müzik adı"
            className="h-8 w-36 bg-input border border-border rounded-md px-2 text-[12px] text-text-primary font-mono outline-none focus:border-accent" />
          <Button variant="primary" icon={Save} onClick={save}>Projeye kaydet</Button>
          <Button icon={Download} variant="secondary" onClick={download}>WAV</Button>
        </div>
      </div>

      <div className="flex-1 min-h-0 flex">
        {/* Kanallar */}
        <div className="w-56 flex-shrink-0 border-r border-border p-2 flex flex-col gap-1">
          {TRACKS.map(t => {
            const Icon = t.icon;
            const count = song.tracks[t.id].flat().filter(Boolean).length;
            return (
              <div key={t.id} onClick={() => setTrack(t.id)}
                className={cx('rounded-lg p-2 cursor-pointer border', track === t.id ? 'bg-selection border-accent/40' : 'border-transparent hover:bg-surface-hover')}>
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-md flex items-center justify-center" style={{ background: `${t.color}22`, color: t.color }}><Icon size={14} /></span>
                  <span className="text-[12px] font-semibold text-text-primary">{t.label}</span>
                  <span className="ml-auto text-[11px] text-text-muted tabular-nums">{count} nota</span>
                </div>
                <div className="flex items-center gap-2 mt-2" onClick={e => e.stopPropagation()}>
                  <input type="range" min={0} max={1} step={0.05} value={song.volume[t.id]} aria-label={`${t.label} ses düzeyi`}
                    onChange={e => setSong(s => ({ ...s, volume: { ...s.volume, [t.id]: Number(e.target.value) } }))} className="flex-1 min-w-0" />
                  {t.id !== 'drums' && (
                    <select value={song.octave[t.id]} aria-label={`${t.label} oktav`} onChange={e => setSong(s => ({ ...s, octave: { ...s.octave, [t.id]: Number(e.target.value) } }))}
                      className="h-6 bg-input border border-border rounded px-1 text-[11px] text-text-primary outline-none">
                      {[2, 3, 4, 5, 6].map(o => <option key={o} value={o}>Oktav {o}</option>)}
                    </select>
                  )}
                </div>
              </div>
            );
          })}
          <div className="mt-2 flex gap-1">
            <Button size="sm" variant="ghost" icon={Dices} onClick={randomize} disabled={track === 'drums'}>Rastgele</Button>
            <Button size="sm" variant="ghost" icon={Eraser} onClick={() => setSong(s => ({ ...s, tracks: { ...s.tracks, [track]: s.tracks[track].map(r => r.map(() => 0)) } }))}>Temizle</Button>
          </div>
          {songs.length > 0 && (
            <div className="mt-auto pt-2 border-t border-border">
              <div className="text-[11px] text-text-muted px-1 pb-1">Projedeki müzikler</div>
              {songs.map(a => (
                <button type="button" key={a.id} onClick={() => { setSong((a.meta as { song: Song }).song); setName(a.name); }}
                  className={cx('w-full text-left h-7 px-2 rounded-md text-[12px] truncate cursor-pointer', savedId === a.id ? 'text-accent-hover' : 'text-text-secondary hover:bg-surface-hover hover:text-text-primary')}>
                  {a.name}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Piyano rulosu */}
        <div className="flex-1 min-w-0 overflow-auto p-3">
          <div className="inline-grid gap-[3px]" style={{ gridTemplateColumns: `64px repeat(${song.steps}, 26px)` }}
            onMouseUp={() => { paintRef.current = null; }} onMouseLeave={() => { paintRef.current = null; }}>
            <span />
            {Array.from({ length: song.steps }, (_, c) => (
              <span key={c} className={cx('h-4 text-[10px] text-center tabular-nums', c % 4 === 0 ? 'text-text-secondary' : 'text-text-muted/50')}>{c % 4 === 0 ? c / 4 + 1 : ''}</span>
            ))}
            {Array.from({ length: rows }, (_, i) => rows - 1 - i).map(r => (
              <div key={r} className="contents">
                <span className={cx('h-[22px] pr-2 flex items-center justify-end text-[11px]', track !== 'drums' && NOTE_NAMES[r].includes('#') ? 'text-text-muted' : 'text-text-secondary')}>
                  {track === 'drums' ? DRUMS[r] : `${NOTE_NAMES[r]}${song.octave[track]}`}
                </span>
                {Array.from({ length: song.steps }, (_, c) => {
                  const on = !!grid[r]?.[c];
                  const sharp = track !== 'drums' && NOTE_NAMES[r].includes('#');
                  return (
                    <button type="button" key={c} aria-label={`${track === 'drums' ? DRUMS[r] : NOTE_NAMES[r]}, ${c + 1}. adım`} aria-pressed={on}
                      onMouseDown={() => { const v = on ? 0 : 1; paintRef.current = v; setCell(r, c, v); }}
                      onMouseEnter={() => { if (paintRef.current !== null) setCell(r, c, paintRef.current); }}
                      className={cx('h-[22px] rounded-[4px] cursor-pointer transition-[filter]',
                        c === playStep && 'ring-2 ring-white/70',
                        !on && (c % 4 === 0 ? 'bg-surface-hover' : sharp ? 'bg-input' : 'bg-surface'))}
                      style={on ? { background: meta.color, boxShadow: `0 0 10px ${meta.color}55` } : undefined} />
                  );
                })}
              </div>
            ))}
          </div>
          <p className="text-[12px] text-text-muted mt-3 mb-0">Hücrelere tıkla ya da basılı tutup sürükle. Kaydettiğin müzik oyunda <code className="text-gold">Nimble.playMusic(&quot;{name || 'muzik'}&quot;)</code> ile döngüde çalar.</p>
        </div>
      </div>
    </div>
  );
}
