'use client';

// ══════════════════════════════════════════════════════════════
//  Animasyon Stüdyosu — sprite karelerinden klip (bekleme, koşma, zıplama…) oluştur.
//  Klipler nesnenin AnimationPlayer bileşenine yazılır; scriptlerde
//  Nimble.play(This, 'koşma') ile oynatılır.
// ══════════════════════════════════════════════════════════════
import { useEffect, useMemo, useRef, useState } from 'react';
import { useEditorStore } from '@/lib/store/editor-store';
import type { AnimationClip, GameObject } from '@/lib/engine/types';
import { parseSpriteContent, pixelSpriteToDataURL } from '@/lib/engine/assets';
import {
  Film, Play, Pause, SkipBack, SkipForward, Plus, Trash2, Repeat, Copy, ChevronLeft, ChevronRight, Brush, Star, X, MousePointerClick, Box,
} from 'lucide-react';
import { Button, IconButton, Empty, cx } from '@/components/ui/kit';

const inputCls = 'h-[26px] w-full bg-input border border-border rounded-md px-2 text-[12px] text-text-primary outline-none focus:border-accent';

function spriteOf(obj: GameObject) {
  const sr = obj.components.find(c => c.type === 'SpriteRenderer');
  const id = sr?.properties.spriteId ?? sr?.properties.sprite;
  return typeof id === 'string' ? id : null;
}

export default function AnimationStudio() {
  const { project, activeScene, studioAssetId, updateComponentProperty, addComponent, openStudio, setActiveObject } = useEditorStore();

  // Sprite'ı olan nesneler
  const candidates = useMemo(() => {
    if (!activeScene || !project) return [];
    const hasAnim = (o: GameObject) => (o.components.some(c => c.type === 'AnimationPlayer') ? 0 : 1);
    return Object.values(activeScene.objects).filter(o => {
      const sid = spriteOf(o);
      return sid && parseSpriteContent(project.assets[sid]?.content)?.kind === 'pixel';
    }).sort((a, b) => hasAnim(a) - hasAnim(b));
  }, [activeScene, project]);

  const initial = useMemo(() => {
    if (studioAssetId) return candidates.find(o => spriteOf(o) === studioAssetId)?.id ?? null;
    return candidates.find(o => o.components.some(c => c.type === 'AnimationPlayer'))?.id ?? candidates[0]?.id ?? null;
  }, [candidates, studioAssetId]);
  const [objId, setObjId] = useState<string | null>(initial);
  const obj = (objId && activeScene?.objects[objId]) || null;
  const spriteId = obj ? spriteOf(obj) : null;
  const sprite = useMemo(() => {
    const p = parseSpriteContent(spriteId ? project?.assets[spriteId]?.content : null);
    return p?.kind === 'pixel' ? p.data : null;
  }, [spriteId, project]);
  const thumbs = useMemo(() => (sprite ? sprite.frames.map((_, i) => pixelSpriteToDataURL(sprite, i, 4)) : []), [sprite]);

  const ap = obj?.components.find(c => c.type === 'AnimationPlayer');
  const clips: AnimationClip[] = useMemo(() => ((ap?.properties.clips as AnimationClip[]) || []), [ap]);
  const [clipIdx, setClipIdx] = useState(0);
  const clip = clips[Math.min(clipIdx, clips.length - 1)];
  const [playing, setPlaying] = useState(true);
  const [tick, setTick] = useState(0);
  const [zoom, setZoom] = useState(10);

  const saveClips = (next: AnimationClip[]) => {
    if (!obj) return;
    if (!ap) addComponent(obj.id, 'AnimationPlayer');
    updateComponentProperty(obj.id, 'AnimationPlayer', 'clips', next);
  };
  const patchClip = (patch: Partial<AnimationClip>) => {
    if (!clip) return;
    saveClips(clips.map((c, i) => (i === clipIdx ? { ...c, ...patch } : c)));
  };

  // Önizleme oynatıcısı
  const frames = useMemo(() => (clip?.frames?.length ? clip.frames : []), [clip]);
  useEffect(() => {
    if (!playing || frames.length === 0) return;
    const ms = 1000 / Math.max(1, clip?.frameRate || 8);
    const t = setInterval(() => setTick(v => v + 1), ms);
    return () => clearInterval(t);
  }, [playing, frames.length, clip?.frameRate]);
  const cursor = frames.length ? (clip?.loop === false ? Math.min(tick, frames.length - 1) : tick % frames.length) : 0;
  const shownFrame = frames.length ? frames[cursor] : 0;

  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv || !sprite) return;
    const img = new Image();
    img.onload = () => {
      cv.width = sprite.width * zoom; cv.height = sprite.height * zoom;
      const g = cv.getContext('2d')!;
      g.imageSmoothingEnabled = false;
      g.clearRect(0, 0, cv.width, cv.height);
      // Bir önceki kare soluk (onion skin)
      if (frames.length > 1 && !playing) {
        const prev = frames[(cursor - 1 + frames.length) % frames.length];
        const pimg = new Image();
        pimg.onload = () => { g.globalAlpha = 0.25; g.drawImage(pimg, 0, 0, cv.width, cv.height); g.globalAlpha = 1; g.drawImage(img, 0, 0, cv.width, cv.height); };
        pimg.src = thumbs[prev] ?? '';
        return;
      }
      g.drawImage(img, 0, 0, cv.width, cv.height);
    };
    img.src = thumbs[shownFrame] ?? thumbs[0] ?? '';
  }, [sprite, thumbs, shownFrame, zoom, playing, frames, cursor]);

  const addClip = (name: string, framesInit: number[]) => {
    let n = name, k = 2;
    while (clips.some(c => c.name === n)) n = `${name} ${k++}`;
    saveClips([...clips, { name: n, frames: framesInit, frameRate: 8, loop: true }]);
    setClipIdx(clips.length);
    setTick(0);
  };

  if (!project) return null;
  if (candidates.length === 0) {
    return (
      <div className="h-full bg-panel">
        <Empty icon={Film} title="Animasyon verilecek nesne yok"
          text="Önce sahneye piksel sprite’ı olan bir nesne ekle. Karakter Oluşturucu’dan bir karakter kaydedip sahneye eklemek en hızlı yol."
          action={<Button size="sm" variant="primary" onClick={() => openStudio('character')}>Karakter oluştur</Button>} />
      </div>
    );
  }

  return (
    <div className="h-full flex gap-[5px] p-[5px] bg-background min-h-0">
      {/* Nesneler */}
      <aside className="w-56 flex-shrink-0 bg-panel rounded-[var(--radius-panel)] flex flex-col min-h-0">
        <header className="h-[34px] flex items-center gap-2 px-3 border-b border-border"><Box size={14} className="text-text-muted" /><h2 className="m-0 text-[12px] font-semibold">Nesneler</h2></header>
        <div className="flex-1 overflow-y-auto p-1">
          {candidates.map(o => {
            const sid = spriteOf(o)!;
            const p = parseSpriteContent(project.assets[sid]?.content);
            const src = p?.kind === 'pixel' ? pixelSpriteToDataURL(p.data, 0, 2) : '';
            const n = ((o.components.find(c => c.type === 'AnimationPlayer')?.properties.clips as unknown[]) || []).length;
            return (
              <button type="button" key={o.id} onClick={() => { setObjId(o.id); setClipIdx(0); setTick(0); setActiveObject(o.id); }}
                className={cx('w-full flex items-center gap-2 p-1.5 rounded-md text-left cursor-pointer', o.id === objId ? 'bg-selection' : 'hover:bg-surface-hover')}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <span className="w-9 h-9 rounded checker flex items-center justify-center flex-shrink-0">{src && <img src={src} alt="" className="w-7 h-7 object-contain pixelated" />}</span>
                <span className="min-w-0">
                  <span className="block text-[12px] text-text-primary truncate">{o.name}</span>
                  <span className="block text-[11px] text-text-muted">{n ? `${n} klip` : 'Klip yok'}</span>
                </span>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Önizleme + zaman çizelgesi */}
      <main className="flex-1 min-w-0 flex flex-col gap-[5px] min-h-0">
        <section className="flex-1 min-h-0 bg-panel rounded-[var(--radius-panel)] flex flex-col">
          <header className="h-[34px] flex items-center gap-2 px-3 border-b border-border">
            <Film size={14} className="text-[#ff8bd1]" />
            <h2 className="m-0 text-[12px] font-semibold">{obj?.name}{clip ? `: ${clip.name}` : ''}</h2>
            <div className="ml-auto flex items-center gap-2">
              <span className="text-[11px] text-text-muted">Yakınlaştır</span>
              <input type="range" min={4} max={24} value={zoom} onChange={e => setZoom(Number(e.target.value))} className="w-24" aria-label="Önizleme yakınlaştırma" />
            </div>
          </header>
          <div className="flex-1 min-h-0 flex items-center justify-center bg-viewport relative">
            <div className="checker rounded-md p-0 shadow-[0_0_0_1px_var(--color-border)]">
              <canvas ref={canvasRef} className="block pixelated" />
            </div>
            {frames.length > 0 && (
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1 p-1 rounded-lg bg-panel/95 border border-border">
                <IconButton icon={SkipBack} label="Önceki kare" size="md" onClick={() => { setPlaying(false); setTick(t => (t - 1 + frames.length) % frames.length); }} />
                <IconButton icon={playing ? Pause : Play} label={playing ? 'Duraklat' : 'Oynat'} size="md" active={playing} onClick={() => setPlaying(p => !p)} />
                <IconButton icon={SkipForward} label="Sonraki kare" size="md" onClick={() => { setPlaying(false); setTick(t => (t + 1) % frames.length); }} />
                <span className="px-2 text-[12px] text-text-secondary tabular-nums">{cursor + 1} / {frames.length}</span>
              </div>
            )}
          </div>
        </section>

        <section className="flex-shrink-0 bg-panel rounded-[var(--radius-panel)] flex flex-col">
          <header className="h-[34px] flex items-center gap-2 px-3 border-b border-border">
            <h2 className="m-0 text-[12px] font-semibold">Zaman çizelgesi</h2>
            <span className="text-[11px] text-text-muted">{clip ? `${frames.length} kare, ${(frames.length / Math.max(1, clip.frameRate)).toFixed(2)} sn` : 'Önce sağdan bir klip seç ya da oluştur'}</span>
            {clip && <Button size="sm" variant="ghost" icon={Trash2} className="ml-auto" onClick={() => patchClip({ frames: [] })}>Temizle</Button>}
          </header>
          <div className="h-[92px] flex items-center gap-1.5 px-3 overflow-x-auto">
            {clip && frames.length === 0 && <span className="text-[12px] text-text-muted flex items-center gap-1.5"><MousePointerClick size={13} /> Aşağıdaki sprite karelerine tıklayarak klibe ekle</span>}
            {frames.map((f, i) => (
              <div key={i} className={cx('relative group flex-shrink-0 rounded-md border-2 p-0.5', i === cursor ? 'border-gold' : 'border-transparent')}>
                <button type="button" onClick={() => { setPlaying(false); setTick(i); }} className="block w-14 h-14 rounded checker cursor-pointer" aria-label={`${i + 1}. kare`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={thumbs[f]} alt="" className="w-full h-full object-contain pixelated" />
                </button>
                <span className="absolute top-0.5 left-1 text-[10px] text-text-muted tabular-nums">{i + 1}</span>
                <div className="absolute -top-2 right-0 hidden group-hover:flex gap-0.5">
                  <button type="button" aria-label="Sola taşı" disabled={i === 0} onClick={() => { const a = [...frames]; [a[i - 1], a[i]] = [a[i], a[i - 1]]; patchClip({ frames: a }); }} className="w-5 h-5 rounded bg-surface-hover text-text-secondary flex items-center justify-center cursor-pointer disabled:opacity-30"><ChevronLeft size={12} /></button>
                  <button type="button" aria-label="Çoğalt" onClick={() => { const a = [...frames]; a.splice(i, 0, f); patchClip({ frames: a }); }} className="w-5 h-5 rounded bg-surface-hover text-text-secondary flex items-center justify-center cursor-pointer"><Copy size={11} /></button>
                  <button type="button" aria-label="Sağa taşı" disabled={i === frames.length - 1} onClick={() => { const a = [...frames]; [a[i + 1], a[i]] = [a[i], a[i + 1]]; patchClip({ frames: a }); }} className="w-5 h-5 rounded bg-surface-hover text-text-secondary flex items-center justify-center cursor-pointer disabled:opacity-30"><ChevronRight size={12} /></button>
                  <button type="button" aria-label="Kareyi çıkar" onClick={() => patchClip({ frames: frames.filter((_, j) => j !== i) })} className="w-5 h-5 rounded bg-error/80 text-white flex items-center justify-center cursor-pointer"><X size={11} /></button>
                </div>
              </div>
            ))}
          </div>
          <div className="border-t border-border px-3 py-2 flex items-center gap-2">
            <span className="text-[12px] text-text-secondary flex-shrink-0">Sprite kareleri</span>
            <div className="flex gap-1 overflow-x-auto flex-1">
              {thumbs.map((t, i) => (
                <button type="button" key={i} disabled={!clip} onClick={() => patchClip({ frames: [...frames, i] })} title={clip ? `${i + 1}. kareyi klibe ekle` : 'Önce bir klip seç'}
                  className="relative w-10 h-10 rounded checker flex-shrink-0 cursor-pointer hover:ring-2 hover:ring-accent disabled:opacity-50 disabled:cursor-default">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={t} alt="" className="w-full h-full object-contain pixelated" />
                  <span className="absolute bottom-0 right-0.5 text-[9px] text-text-muted tabular-nums">{i + 1}</span>
                </button>
              ))}
            </div>
            {spriteId && <Button size="sm" variant="ghost" icon={Brush} onClick={() => openStudio('pixel', spriteId)}>Kare çiz</Button>}
          </div>
        </section>
      </main>

      {/* Klipler */}
      <aside className="w-72 flex-shrink-0 bg-panel rounded-[var(--radius-panel)] flex flex-col min-h-0">
        <header className="h-[34px] flex items-center gap-2 px-3 border-b border-border">
          <h2 className="m-0 text-[12px] font-semibold">Klipler</h2>
          <IconButton icon={Plus} label="Yeni klip" className="ml-auto" onClick={() => addClip('yeni', [])} />
        </header>
        <div className="p-2 flex flex-col gap-1 overflow-y-auto">
          {clips.length === 0 && (
            <div className="p-2 flex flex-col gap-2">
              <p className="m-0 text-[12px] text-text-muted">Bu nesnenin klibi yok. Hazır bir isimle başla; PlatformerController bu isimleri tanır.</p>
              <div className="flex flex-wrap gap-1">
                {[['idle', 'Bekleme'], ['run', 'Koşma'], ['jump', 'Zıplama']].map(([id, label]) => (
                  <Button key={id} size="sm" onClick={() => addClip(id, id === 'idle' ? [0] : [])}>{label}</Button>
                ))}
              </div>
            </div>
          )}
          {clips.map((c, i) => {
            const isDefault = ap?.properties.currentClip === c.name;
            return (
              <div key={c.name + i} onClick={() => { setClipIdx(i); setTick(0); }}
                className={cx('rounded-md px-2 py-1.5 cursor-pointer border', i === clipIdx ? 'bg-selection border-accent/40' : 'border-transparent hover:bg-surface-hover')}>
                <div className="flex items-center gap-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <span className="w-8 h-8 rounded checker flex-shrink-0 flex items-center justify-center">{thumbs[c.frames[0] ?? 0] && <img src={thumbs[c.frames[0] ?? 0]} alt="" className="w-6 h-6 object-contain pixelated" />}</span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-[12px] text-text-primary truncate">{c.name}</span>
                    <span className="block text-[11px] text-text-muted">{c.frames.length} kare, {c.frameRate} fps{c.loop ? ', döngü' : ''}</span>
                  </span>
                  {isDefault && <Star size={13} className="text-gold" fill="currentColor" aria-label="Varsayılan klip" />}
                </div>
              </div>
            );
          })}
        </div>
        {clip && (
          <div className="mt-auto border-t border-border p-3 flex flex-col gap-2">
            <label className="flex flex-col gap-1">
              <span className="text-[12px] text-text-secondary">Ad (scriptte kullanılır)</span>
              <input className={`${inputCls} font-mono`} value={clip.name} onChange={e => patchClip({ name: e.target.value.replace(/\s+/g, '_').slice(0, 40) })} />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[12px] text-text-secondary flex justify-between">Hız <span className="tabular-nums text-text-muted">{clip.frameRate} kare/sn</span></span>
              <input type="range" min={1} max={30} value={clip.frameRate} onChange={e => patchClip({ frameRate: Number(e.target.value) })} />
            </label>
            <div className="flex gap-1">
              <Button size="sm" icon={Repeat} variant={clip.loop ? 'primary' : 'secondary'} onClick={() => patchClip({ loop: !clip.loop })}>Döngü</Button>
              <Button size="sm" icon={Star} variant="secondary" onClick={() => obj && updateComponentProperty(obj.id, 'AnimationPlayer', 'currentClip', clip.name)}>Varsayılan yap</Button>
              <IconButton icon={Trash2} label="Klibi sil" tone="danger" size="md" className="ml-auto"
                onClick={() => { saveClips(clips.filter((_, j) => j !== clipIdx)); setClipIdx(Math.max(0, clipIdx - 1)); }} />
            </div>
            <code className="text-[11px] text-text-muted bg-input rounded-md px-2 py-1.5 border border-border">Nimble.play(This, &apos;{clip.name}&apos;)</code>
          </div>
        )}
      </aside>
    </div>
  );
}
