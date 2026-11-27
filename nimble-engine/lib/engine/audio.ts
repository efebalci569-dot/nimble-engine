// ══════════════════════════════════════════════════════════════
//  Nimble Audio — WebAudio tabanlı chiptune SFX sentezleyici + müzik
// ══════════════════════════════════════════════════════════════

export type Waveform = 'square' | 'sawtooth' | 'triangle' | 'sine' | 'noise';

export interface SfxParams {
  wave: Waveform;
  /** Başlangıç frekansı (Hz) */
  freq: number;
  /** Bitiş frekansı (Hz) — pitch kayması */
  freqEnd: number;
  /** Toplam süre (sn) */
  duration: number;
  /** Atak süresi (sn) */
  attack: number;
  /** Sustain oranı 0-1 (süre içinde tam seviyede kalınan kısım) */
  sustain: number;
  volume: number;
  vibratoDepth: number;
  vibratoRate: number;
  /** Arpej: sürenin yarısında frekans bu oranla çarpılır (1 = kapalı) */
  arpeggio: number;
}

export const SFX_PRESETS: Record<string, SfxParams> = {
  jump:      { wave: 'square',   freq: 260, freqEnd: 620,  duration: 0.18, attack: 0.005, sustain: 0.3, volume: 0.35, vibratoDepth: 0, vibratoRate: 0, arpeggio: 1 },
  coin:      { wave: 'square',   freq: 880, freqEnd: 880,  duration: 0.22, attack: 0.002, sustain: 0.4, volume: 0.3,  vibratoDepth: 0, vibratoRate: 0, arpeggio: 1.5 },
  hit:       { wave: 'noise',    freq: 900, freqEnd: 200,  duration: 0.16, attack: 0.001, sustain: 0.1, volume: 0.45, vibratoDepth: 0, vibratoRate: 0, arpeggio: 1 },
  explosion: { wave: 'noise',    freq: 400, freqEnd: 40,   duration: 0.6,  attack: 0.002, sustain: 0.2, volume: 0.55, vibratoDepth: 0, vibratoRate: 0, arpeggio: 1 },
  powerup:   { wave: 'square',   freq: 300, freqEnd: 1200, duration: 0.45, attack: 0.01,  sustain: 0.6, volume: 0.3,  vibratoDepth: 30, vibratoRate: 18, arpeggio: 1 },
  laser:     { wave: 'sawtooth', freq: 1400, freqEnd: 180, duration: 0.2,  attack: 0.001, sustain: 0.2, volume: 0.25, vibratoDepth: 0, vibratoRate: 0, arpeggio: 1 },
  blip:      { wave: 'square',   freq: 660, freqEnd: 660,  duration: 0.06, attack: 0.001, sustain: 0.5, volume: 0.25, vibratoDepth: 0, vibratoRate: 0, arpeggio: 1 },
  step:      { wave: 'noise',    freq: 1800, freqEnd: 900, duration: 0.05, attack: 0.001, sustain: 0.1, volume: 0.2,  vibratoDepth: 0, vibratoRate: 0, arpeggio: 1 },
  hurt:      { wave: 'sawtooth', freq: 420, freqEnd: 120,  duration: 0.28, attack: 0.002, sustain: 0.2, volume: 0.35, vibratoDepth: 20, vibratoRate: 30, arpeggio: 1 },
  select:    { wave: 'triangle', freq: 520, freqEnd: 780,  duration: 0.12, attack: 0.002, sustain: 0.4, volume: 0.4,  vibratoDepth: 0, vibratoRate: 0, arpeggio: 1.335 },
};

export const SFX_PRESET_LABELS: Record<string, string> = {
  jump: 'Zıplama', coin: 'Para', hit: 'Vuruş', explosion: 'Patlama', powerup: 'Güçlenme',
  laser: 'Lazer', blip: 'Tık', step: 'Adım', hurt: 'Hasar', select: 'Seçim',
};

/** Bir ön ayarın rastgele varyasyonunu üretir (her basışta farklı ama tanıdık ses) */
export function mutateSfx(base: SfxParams, amount = 0.2): SfxParams {
  const j = (v: number) => v * (1 + (Math.random() * 2 - 1) * amount);
  return { ...base, freq: j(base.freq), freqEnd: j(base.freqEnd), duration: Math.max(0.02, j(base.duration)) };
}

let noiseBuffer: AudioBuffer | null = null;
function getNoise(ctx: BaseAudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) return noiseBuffer;
  const len = ctx.sampleRate * 2;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  // 1-bit benzeri "chiptune" gürültüsü
  let v = 1;
  for (let i = 0; i < len; i++) { if (i % 4 === 0) v = Math.random() > 0.5 ? 1 : -1; d[i] = v; }
  noiseBuffer = buf;
  return buf;
}

/** SFX'i verilen context üzerine planlar (gerçek zamanlı veya offline) */
export function scheduleSfx(ctx: BaseAudioContext, dest: AudioNode, p: SfxParams, when: number, volumeMul = 1, pitchMul = 1) {
  const gain = ctx.createGain();
  const peak = Math.max(0.0001, p.volume * volumeMul);
  const end = when + p.duration;
  gain.gain.setValueAtTime(0.0001, when);
  gain.gain.linearRampToValueAtTime(peak, when + Math.max(0.001, p.attack));
  const sustainEnd = when + p.attack + (p.duration - p.attack) * p.sustain;
  gain.gain.setValueAtTime(peak, sustainEnd);
  gain.gain.exponentialRampToValueAtTime(0.0001, end);
  gain.connect(dest);

  const f0 = Math.max(20, p.freq * pitchMul);
  const f1 = Math.max(20, p.freqEnd * pitchMul);

  if (p.wave === 'noise') {
    const src = ctx.createBufferSource();
    src.buffer = getNoise(ctx);
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 0.8;
    filter.frequency.setValueAtTime(f0 * 2, when);
    filter.frequency.exponentialRampToValueAtTime(f1 * 2, end);
    src.connect(filter); filter.connect(gain);
    src.start(when); src.stop(end + 0.02);
    return;
  }

  const osc = ctx.createOscillator();
  osc.type = p.wave;
  osc.frequency.setValueAtTime(f0, when);
  if (p.arpeggio && p.arpeggio !== 1) {
    const mid = when + p.duration * 0.4;
    osc.frequency.setValueAtTime(f0, mid);
    osc.frequency.setValueAtTime(f0 * p.arpeggio, mid + 0.0001);
    if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(f1 * p.arpeggio, end);
  } else if (f1 !== f0) {
    osc.frequency.exponentialRampToValueAtTime(f1, end);
  }
  if (p.vibratoDepth > 0 && p.vibratoRate > 0) {
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = p.vibratoRate;
    lfoGain.gain.value = p.vibratoDepth;
    lfo.connect(lfoGain); lfoGain.connect(osc.frequency);
    lfo.start(when); lfo.stop(end + 0.02);
  }
  osc.connect(gain);
  osc.start(when); osc.stop(end + 0.02);
}

/** SFX'i WAV dosyasına render eder (indirme için) */
export async function renderSfxToWav(p: SfxParams): Promise<Blob> {
  const rate = 44100;
  const ctx = new OfflineAudioContext(1, Math.ceil(rate * (p.duration + 0.05)), rate);
  scheduleSfx(ctx, ctx.destination, p, 0);
  const buf = await ctx.startRendering();
  return encodeWav(buf);
}

export function encodeWav(buf: AudioBuffer): Blob {
  const data = buf.getChannelData(0);
  const out = new DataView(new ArrayBuffer(44 + data.length * 2));
  const w = (o: number, s: string) => { for (let i = 0; i < s.length; i++) out.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); out.setUint32(4, 36 + data.length * 2, true); w(8, 'WAVE'); w(12, 'fmt ');
  out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 1, true);
  out.setUint32(24, buf.sampleRate, true); out.setUint32(28, buf.sampleRate * 2, true);
  out.setUint16(32, 2, true); out.setUint16(34, 16, true); w(36, 'data'); out.setUint32(40, data.length * 2, true);
  for (let i = 0; i < data.length; i++) out.setInt16(44 + i * 2, Math.max(-1, Math.min(1, data[i])) * 0x7fff, true);
  return new Blob([out], { type: 'audio/wav' });
}

export class AudioSystem {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private buffers = new Map<string, AudioBuffer | 'loading'>();
  private music: { src: AudioBufferSourceNode; gain: GainNode; key: string } | null = null;
  private loops = new Set<AudioBufferSourceNode>();
  volume = 0.8;
  muted = false;

  private ensure(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.volume;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  setVolume(v: number) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.master) this.master.gain.value = this.muted ? 0 : this.volume;
  }

  setMuted(m: boolean) { this.muted = m; this.setVolume(this.volume); }

  playSfx(p: SfxParams, opts: { volume?: number; pitch?: number } = {}) {
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    scheduleSfx(ctx, this.master, p, ctx.currentTime + 0.001, opts.volume ?? 1, opts.pitch ?? 1);
  }

  /** Data URL veya URL'den ses çalar (ilk çağrıda yükler) */
  playUrl(key: string, url: string, opts: { volume?: number; loop?: boolean; music?: boolean; pitch?: number } = {}) {
    // Güvenlik: yalnızca projeye gömülü ses verisi veya aynı site yolu çalınır
    if (!/^data:audio\/[\w.+-]+;base64,/i.test(url) && !/^\/(?!\/)/.test(url)) return;
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const cached = this.buffers.get(key);
    const start = (buffer: AudioBuffer) => {
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = !!opts.loop;
      src.playbackRate.value = opts.pitch ?? 1;
      const gain = ctx.createGain();
      gain.gain.value = opts.volume ?? 1;
      src.connect(gain); gain.connect(this.master!);
      src.start();
      if (opts.music) { this.stopMusic(); this.music = { src, gain, key }; }
      else if (opts.loop) { this.loops.add(src); src.onended = () => this.loops.delete(src); }
    };
    if (cached && cached !== 'loading') { start(cached); return; }
    if (cached === 'loading') return;
    this.buffers.set(key, 'loading');
    fetch(url).then(r => r.arrayBuffer()).then(ab => ctx.decodeAudioData(ab)).then(buf => {
      this.buffers.set(key, buf);
      start(buf);
    }).catch(() => this.buffers.delete(key));
  }

  stopMusic() {
    if (this.music) { try { this.music.src.stop(); } catch { /* zaten durdu */ } this.music = null; }
  }

  get currentMusic() { return this.music?.key ?? null; }

  stopAll() {
    this.stopMusic();
    for (const s of this.loops) { try { s.stop(); } catch { /* */ } }
    this.loops.clear();
  }
}

/** Editör ve oyun motoru aynı ses sistemini paylaşır */
export const sharedAudio = new AudioSystem();
