'use client';

// Serbest Çizim — katmanlı fırça, şekiller, kova; PNG ya da piksel sprite olarak projeye kaydet
import { useCallback, useEffect, useRef, useState } from 'react';
import { useEditorStore } from '@/lib/store/editor-store';
import { NIMBLE_PALETTE, imageDataToPixelSprite, parseSpriteContent } from '@/lib/engine/assets';
import { Section, ToolButton, inputCls, btnPrimary, btnSecondary } from './ui';
import { checkFileSize } from '@/lib/security/project-validate';

type Tool = 'brush' | 'eraser' | 'line' | 'rect' | 'ellipse' | 'fill' | 'picker';
interface Layer { id: number; name: string; visible: boolean; opacity: number; canvas: HTMLCanvasElement }

const SIZES = [32, 64, 128, 256, 512];
const TOOLS: { id: Tool; icon: string; label: string; key: string }[] = [
  { id: 'brush', icon: '✎', label: 'Fırça', key: 'b' },
  { id: 'eraser', icon: '⌫', label: 'Silgi', key: 'e' },
  { id: 'line', icon: '╱', label: 'Çizgi', key: 'l' },
  { id: 'rect', icon: '▭', label: 'Dikdörtgen', key: 'r' },
  { id: 'ellipse', icon: '◯', label: 'Elips', key: 'o' },
  { id: 'fill', icon: '◧', label: 'Kova', key: 'g' },
  { id: 'picker', icon: '◉', label: 'Damlalık', key: 'i' },
];

let layerSeq = 1;
function makeLayer(w: number, h: number, name: string): Layer {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return { id: layerSeq++, name, visible: true, opacity: 1, canvas: c };
}

/** Az renge indirger (popülerlik + en yakın renk) — piksel sprite dönüşümü için */
function quantize(img: ImageData, maxColors: number) {
  const counts = new Map<number, number>();
  const key = (r: number, g: number, b: number) => ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
  for (let i = 0; i < img.data.length; i += 4) {
    if (img.data[i + 3] < 128) continue;
    const k = key(img.data[i], img.data[i + 1], img.data[i + 2]);
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, maxColors)
    .map(([k]) => [((k >> 10) & 31) << 3 | 4, ((k >> 5) & 31) << 3 | 4, (k & 31) << 3 | 4]);
  for (let i = 0; i < img.data.length; i += 4) {
    if (img.data[i + 3] < 128) { img.data[i + 3] = 0; continue; }
    let best = top[0], bd = Infinity;
    for (const c of top) {
      const d = (c[0] - img.data[i]) ** 2 + (c[1] - img.data[i + 1]) ** 2 + (c[2] - img.data[i + 2]) ** 2;
      if (d < bd) { bd = d; best = c; }
    }
    if (best) { img.data[i] = best[0]; img.data[i + 1] = best[1]; img.data[i + 2] = best[2]; img.data[i + 3] = 255; }
  }
  return img;
}

export default function PaintStudio() {
  const { project, studioAssetId, createAsset, updateAssetContent, updateAssetMeta, findOrCreateFolder, openStudio } = useEditorStore();
  const editingAsset = studioAssetId ? project?.assets[studioAssetId] : undefined;
  const editingImage = editingAsset?.type === 'sprite' && parseSpriteContent(editingAsset.content)?.kind === 'image' ? editingAsset : undefined;

  const [size, setSize] = useState({ w: 128, h: 128 });
  const [layers, setLayers] = useState<Layer[]>([]);
  const [active, setActive] = useState(0);
  const [version, setVersion] = useState(0);
  const bump = () => setVersion(v => v + 1);
  const [tool, setTool] = useState<Tool>('brush');
  const [color, setColor] = useState('#2f5fc4');
  const [recent, setRecent] = useState<string[]>(['#0f0e17', '#ffffff']);
  const [brush, setBrush] = useState(6);
  const [alpha, setAlpha] = useState(1);
  const [pixelMode, setPixelMode] = useState(false);
  const [filled, setFilled] = useState(true);
  const [zoom, setZoom] = useState(4);
  const viewRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const undo = useRef<{ layer: number; data: ImageData }[]>([]);
  const redo = useRef<{ layer: number; data: ImageData }[]>([]);
  const [name, setName] = useState(editingImage?.name ?? 'Çizim');
  const [savedId, setSavedId] = useState<string | null>(editingImage?.id ?? null);
  const [saveMode, setSaveMode] = useState<'png' | 'pixel'>('png');
  const [pixelW, setPixelW] = useState(32);
  const [colors, setColors] = useState(24);
  const [frameW, setFrameW] = useState(0);
  const [status, setStatus] = useState('');

  const fit = useCallback((w: number, h: number) => {
    const el = wrapRef.current;
    if (!el) return;
    setZoom(Math.max(1, Math.min(16, Math.floor(Math.min((el.clientWidth - 40) / w, (el.clientHeight - 40) / h)))));
  }, []);

  const newDoc = useCallback((w: number, h: number, background?: string) => {
    setSize({ w, h });
    const base = makeLayer(w, h, 'Arka plan');
    if (background) { const c = base.canvas.getContext('2d')!; c.fillStyle = background; c.fillRect(0, 0, w, h); }
    setLayers([base, makeLayer(w, h, 'Katman 1')]);
    setActive(1);
    undo.current = []; redo.current = [];
    fit(w, h);
    bump();
    return base;
  }, [fit]);

  // İlk açılış: düzenlenen PNG'yi yükle ya da boş tuval
  /* eslint-disable react-hooks/set-state-in-effect -- tuval belgesi asset'ten bir kez kurulur */
  useEffect(() => {
    if (editingImage) {
      const parsed = parseSpriteContent(editingImage.content);
      if (parsed?.kind !== 'image') return;
      const img = new Image();
      img.onload = () => {
        const base = newDoc(img.width, img.height);
        base.canvas.getContext('2d')!.drawImage(img, 0, 0);
        bump();
      };
      img.src = parsed.src;
    } else {
      newDoc(128, 128);
    }
  }, [editingImage?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  /* eslint-enable react-hooks/set-state-in-effect */

  // Birleştirilmiş görüntü
  const composite = useCallback(() => {
    const c = document.createElement('canvas');
    c.width = size.w; c.height = size.h;
    const x = c.getContext('2d')!;
    for (const l of layers) { if (!l.visible) continue; x.globalAlpha = l.opacity; x.drawImage(l.canvas, 0, 0); }
    return c;
  }, [size, layers]);

  // Ekrana çiz
  useEffect(() => {
    const v = viewRef.current, o = overlayRef.current;
    if (!v || !o) return;
    v.width = o.width = size.w * zoom;
    v.height = o.height = size.h * zoom;
    const ctx = v.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    const cell = Math.max(4, zoom * 4);
    for (let y = 0; y < v.height; y += cell) for (let x = 0; x < v.width; x += cell) {
      ctx.fillStyle = ((x + y) / cell) % 2 ? '#2a2a36' : '#22222c';
      ctx.fillRect(x, y, cell, cell);
    }
    for (const l of layers) {
      if (!l.visible) continue;
      ctx.globalAlpha = l.opacity;
      ctx.drawImage(l.canvas, 0, 0, v.width, v.height);
    }
    ctx.globalAlpha = 1;
  }, [version, zoom, size, layers]);

  const pos = (e: { clientX: number; clientY: number }) => {
    const r = viewRef.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left) / zoom, y: (e.clientY - r.top) / zoom };
  };

  const pushUndo = () => {
    const l = layers[active];
    if (!l) return;
    undo.current.push({ layer: l.id, data: l.canvas.getContext('2d')!.getImageData(0, 0, size.w, size.h) });
    if (undo.current.length > 40) undo.current.shift();
    redo.current = [];
  };
  const restore = (from: typeof undo, to: typeof undo) => {
    const s = from.current.pop();
    if (!s) return;
    const l = layers.find(x => x.id === s.layer);
    if (!l) return;
    const c = l.canvas.getContext('2d')!;
    to.current.push({ layer: l.id, data: c.getImageData(0, 0, size.w, size.h) });
    c.putImageData(s.data, 0, 0);
    bump();
  };

  const pickColor = (c: string) => { setColor(c); setRecent(r => [c, ...r.filter(x => x !== c)].slice(0, 10)); };

  const strokeSeg = (ctx: CanvasRenderingContext2D, a: { x: number; y: number }, b: { x: number; y: number }) => {
    if (pixelMode) {
      const s = Math.max(1, Math.round(brush));
      let x0 = Math.floor(a.x), y0 = Math.floor(a.y);
      const x1 = Math.floor(b.x), y1 = Math.floor(b.y);
      const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
      let err = dx + dy;
      for (let g = 0; g < 10000; g++) {
        ctx.fillRect(x0 - Math.floor(s / 2), y0 - Math.floor(s / 2), s, s);
        if (x0 === x1 && y0 === y1) break;
        const e2 = 2 * err;
        if (e2 >= dy) { err += dy; x0 += sx; }
        if (e2 <= dx) { err += dx; y0 += sy; }
      }
    } else {
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
  };

  const shapePath = (ctx: CanvasRenderingContext2D, t: Tool, a: { x: number; y: number }, b: { x: number; y: number }) => {
    ctx.beginPath();
    if (t === 'line') { ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); return; }
    if (t === 'rect') { const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y), w = Math.abs(b.x - a.x), h = Math.abs(b.y - a.y); if (filled) ctx.fillRect(x, y, w, h); else ctx.strokeRect(x, y, w, h); return; }
    ctx.ellipse((a.x + b.x) / 2, (a.y + b.y) / 2, Math.abs(b.x - a.x) / 2, Math.abs(b.y - a.y) / 2, 0, 0, Math.PI * 2);
    if (filled) ctx.fill(); else ctx.stroke();
  };

  const styleCtx = (ctx: CanvasRenderingContext2D, erase: boolean) => {
    ctx.globalCompositeOperation = erase ? 'destination-out' : 'source-over';
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = ctx.fillStyle = erase ? '#000' : color;
    ctx.lineWidth = brush;
    ctx.lineCap = pixelMode ? 'square' : 'round';
    ctx.lineJoin = 'round';
    ctx.imageSmoothingEnabled = !pixelMode;
  };

  const floodFill = (p: { x: number; y: number }) => {
    const l = layers[active];
    const ctx = l.canvas.getContext('2d')!;
    const img = ctx.getImageData(0, 0, size.w, size.h);
    const d = img.data;
    const sx = Math.floor(p.x), sy = Math.floor(p.y);
    if (sx < 0 || sy < 0 || sx >= size.w || sy >= size.h) return;
    const i0 = (sy * size.w + sx) * 4;
    const t = [d[i0], d[i0 + 1], d[i0 + 2], d[i0 + 3]];
    const n = parseInt(color.slice(1), 16);
    const fill = [(n >> 16) & 255, (n >> 8) & 255, n & 255, Math.round(alpha * 255)];
    if (t.every((v, i) => v === fill[i])) return;
    const match = (i: number) => Math.abs(d[i] - t[0]) + Math.abs(d[i + 1] - t[1]) + Math.abs(d[i + 2] - t[2]) + Math.abs(d[i + 3] - t[3]) < 48;
    const seen = new Uint8Array(size.w * size.h);
    const stack = [sx, sy];
    while (stack.length) {
      const y = stack.pop()!, x = stack.pop()!;
      if (x < 0 || y < 0 || x >= size.w || y >= size.h) continue;
      const k = y * size.w + x;
      if (seen[k]) continue;
      seen[k] = 1;
      if (!match(k * 4)) continue;
      d.set(fill, k * 4);
      stack.push(x + 1, y, x - 1, y, x, y + 1, x, y - 1);
    }
    ctx.putImageData(img, 0, 0);
  };

  const onDown = (e: React.PointerEvent) => {
    const l = layers[active];
    if (!l) return;
    e.preventDefault();
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    const p = pos(e);
    if (tool === 'picker') {
      const c = composite().getContext('2d')!.getImageData(Math.floor(p.x), Math.floor(p.y), 1, 1).data;
      if (c[3]) pickColor(`#${((1 << 24) | (c[0] << 16) | (c[1] << 8) | c[2]).toString(16).slice(1)}`);
      setTool('brush');
      return;
    }
    pushUndo();
    if (tool === 'fill') { floodFill(p); bump(); return; }
    const ctx = l.canvas.getContext('2d')!;
    const erase = tool === 'eraser' || e.button === 2;
    let last = p;
    const shape = tool === 'line' || tool === 'rect' || tool === 'ellipse';
    if (!shape) { ctx.save(); styleCtx(ctx, erase); strokeSeg(ctx, p, { x: p.x + 0.01, y: p.y }); ctx.restore(); bump(); }
    const ov = overlayRef.current!.getContext('2d')!;
    const move = (ev: PointerEvent) => {
      const q = pos(ev);
      if (shape) {
        ov.clearRect(0, 0, ov.canvas.width, ov.canvas.height);
        ov.save(); ov.scale(zoom, zoom); styleCtx(ov, false); ov.globalAlpha = 0.8; shapePath(ov, tool, p, q); ov.restore();
      } else {
        ctx.save(); styleCtx(ctx, erase); strokeSeg(ctx, last, q); ctx.restore();
        last = q;
        bump();
      }
    };
    const up = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      if (shape) {
        ov.clearRect(0, 0, ov.canvas.width, ov.canvas.height);
        ctx.save(); styleCtx(ctx, false); shapePath(ctx, tool, p, pos(ev)); ctx.restore();
        bump();
      }
      if (!erase) pickColor(color);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  // Kısayollar
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA')) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) restore(redo, undo); else restore(undo, redo); return; }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); restore(redo, undo); return; }
      if (e.ctrlKey || e.metaKey) return;
      const tl = TOOLS.find(x => x.key === e.key.toLowerCase());
      if (tl) setTool(tl.id);
      if (e.key === '[') setBrush(b => Math.max(1, b - 1));
      if (e.key === ']') setBrush(b => Math.min(128, b + 1));
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  });

  const importImage = () => {
    const input = document.createElement('input');
    input.type = 'file'; input.accept = 'image/*';
    input.onchange = () => {
      const f = input.files?.[0];
      if (!f) return;
      const tooBig = checkFileSize(f, 'image');
      if (tooBig) { alert(tooBig); return; }
      const url = URL.createObjectURL(f);
      const img = new Image();
      img.onload = () => {
        const l = makeLayer(size.w, size.h, f.name.replace(/\.[^.]+$/, ''));
        const k = Math.min(size.w / img.width, size.h / img.height, 1);
        l.canvas.getContext('2d')!.drawImage(img, (size.w - img.width * k) / 2, (size.h - img.height * k) / 2, img.width * k, img.height * k);
        setLayers(ls => [...ls, l]);
        setActive(layers.length);
        bump();
        URL.revokeObjectURL(url);
      };
      img.src = url;
    };
    input.click();
  };

  const save = () => {
    const comp = composite();
    let content: string;
    if (saveMode === 'png') {
      content = comp.toDataURL('image/png');
    } else {
      const tw = Math.max(4, Math.min(256, pixelW));
      const th = Math.max(1, Math.round(size.h * tw / size.w));
      const c = document.createElement('canvas');
      c.width = tw; c.height = th;
      const x = c.getContext('2d')!;
      x.imageSmoothingQuality = 'high';
      x.drawImage(comp, 0, 0, tw, th);
      const img = quantize(x.getImageData(0, 0, tw, th), colors);
      content = JSON.stringify(imageDataToPixelSprite(img, tw, th));
    }
    const meta = saveMode === 'png' && frameW > 0 ? { frameWidth: frameW, frameHeight: size.h } : {};
    if (savedId && project?.assets[savedId] && saveMode === 'png') {
      updateAssetContent(savedId, content);
      updateAssetMeta(savedId, meta);
      setStatus('Güncellendi');
      return;
    }
    const id = createAsset(saveMode === 'pixel' ? `${name} (piksel)` : name, 'sprite', findOrCreateFolder('Çizimler'), content);
    if (Object.keys(meta).length) updateAssetMeta(id, meta);
    if (saveMode === 'png') setSavedId(id);
    setStatus(saveMode === 'pixel' ? 'Piksel sprite olarak kaydedildi — piksel editörde açabilirsin' : 'Projeye kaydedildi (Proje → Çizimler)');
    if (saveMode === 'pixel') setTimeout(() => openStudio('pixel', id), 400);
  };

  const L = layers;
  const patchLayer = (id: number, p: Partial<Layer>) => setLayers(ls => ls.map(x => (x.id === id ? { ...x, ...p } : x)));

  return (
    <div className="h-full flex min-h-0">
      <div className="w-12 flex-shrink-0 border-r border-border bg-panel flex flex-col items-center gap-1 py-2">
        {TOOLS.map(t => <ToolButton key={t.id} active={tool === t.id} onClick={() => setTool(t.id)} title={`${t.label} (${t.key.toUpperCase()})`}>{t.icon}</ToolButton>)}
        <div className="h-px w-7 bg-border my-1" />
        <ToolButton onClick={() => restore(undo, redo)} title="Geri al (Ctrl+Z)">↶</ToolButton>
        <ToolButton onClick={() => restore(redo, undo)} title="İleri al (Ctrl+Y)">↷</ToolButton>
      </div>

      <div className="flex-1 min-w-0 flex flex-col">
        <div className="h-11 flex-shrink-0 border-b border-border bg-panel flex items-center gap-3 px-3 text-[11px] text-text-muted">
          <label className="flex items-center gap-2">Boyut
            <input type="range" min={1} max={64} value={brush} onChange={e => setBrush(Number(e.target.value))} className="w-24 accent-[#4a9eff]" />
            <span className="w-6 font-mono text-text-secondary">{brush}</span>
          </label>
          <label className="flex items-center gap-2">Opaklık
            <input type="range" min={0.05} max={1} step={0.05} value={alpha} onChange={e => setAlpha(Number(e.target.value))} className="w-20 accent-[#4a9eff]" />
          </label>
          <label className="flex items-center gap-1 cursor-pointer"><input type="checkbox" checked={pixelMode} onChange={e => setPixelMode(e.target.checked)} /> Keskin piksel</label>
          {(tool === 'rect' || tool === 'ellipse') && <label className="flex items-center gap-1 cursor-pointer"><input type="checkbox" checked={filled} onChange={e => setFilled(e.target.checked)} /> Dolu</label>}
          <div className="ml-auto flex items-center gap-2">
            <select className={inputCls} value="" onChange={e => { const v = e.target.value; if (!v) return; const [w, h] = v.split('x').map(Number); if (confirm('Yeni tuval açılsın mı? Kaydedilmemiş çizim kaybolur.')) newDoc(w, h); }}>
              <option value="">Yeni tuval…</option>
              {SIZES.map(s => <option key={s} value={`${s}x${s}`}>{s} × {s}</option>)}
              <option value="320x180">320 × 180 (arka plan)</option>
              <option value="128x32">128 × 32 (4 kare şerit)</option>
            </select>
            <button className={btnSecondary} onClick={importImage}>Görsel ekle</button>
            <button className={btnSecondary} onClick={() => setZoom(z => Math.max(1, z - 1))} aria-label="Uzaklaş">−</button>
            <span className="w-8 text-center font-mono">{zoom}×</span>
            <button className={btnSecondary} onClick={() => setZoom(z => Math.min(24, z + 1))} aria-label="Yakınlaş">+</button>
          </div>
        </div>
        <div ref={wrapRef} className="flex-1 overflow-auto bg-[#16161d] flex items-center justify-center p-5">
          <div className="relative shadow-[0_0_0_1px_rgba(255,255,255,0.1)]" style={{ width: size.w * zoom, height: size.h * zoom }}>
            <canvas ref={viewRef} className="absolute inset-0" style={{ imageRendering: zoom >= 3 ? 'pixelated' : 'auto' }} />
            <canvas ref={overlayRef} className="absolute inset-0 cursor-crosshair touch-none" onPointerDown={onDown} onContextMenu={e => e.preventDefault()} />
          </div>
        </div>
      </div>

      <div className="w-[280px] flex-shrink-0 border-l border-border bg-panel flex flex-col min-h-0">
        <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-5">
          <Section title="Renk">
            <div className="flex items-center gap-2">
              <input type="color" value={color} onChange={e => setColor(e.target.value)} className="w-10 h-8 rounded border border-border bg-transparent cursor-pointer" aria-label="Renk seç" />
              <input value={color} onChange={e => setColor(e.target.value)} className={`${inputCls} w-24 font-mono`} />
            </div>
            <div className="grid grid-cols-8 gap-1">
              {NIMBLE_PALETTE.slice(1).map(c => <button key={c} onClick={() => setColor(c)} title={c} className={`aspect-square rounded-sm cursor-pointer ${color === c ? 'ring-2 ring-white' : ''}`} style={{ background: c }} />)}
            </div>
            <div className="flex gap-1">
              {recent.map(c => <button key={c} onClick={() => setColor(c)} title={c} className="w-5 h-5 rounded-sm cursor-pointer border border-black/40" style={{ background: c }} />)}
            </div>
          </Section>

          <Section title="Katmanlar" aside={<button className="text-[11px] text-accent cursor-pointer" onClick={() => { setLayers([...L, makeLayer(size.w, size.h, `Katman ${L.length}`)]); setActive(L.length); bump(); }}>+ Ekle</button>}>
            <div className="flex flex-col-reverse gap-1">
              {L.map((l, i) => (
                <div key={l.id} onClick={() => setActive(i)}
                  className={`flex items-center gap-2 h-9 px-2 rounded cursor-pointer ${i === active ? 'bg-surface-hover ring-1 ring-accent' : 'hover:bg-surface-hover'}`}>
                  <button onClick={e => { e.stopPropagation(); patchLayer(l.id, { visible: !l.visible }); }} className={`text-[12px] cursor-pointer ${l.visible ? 'text-text-primary' : 'text-text-muted'}`} title="Görünürlük">{l.visible ? '◉' : '○'}</button>
                  <span className="flex-1 text-[12px] text-text-secondary truncate" onDoubleClick={() => { const n = prompt('Katman adı', l.name); if (n) patchLayer(l.id, { name: n }); }}>{l.name}</span>
                  <input type="range" min={0} max={1} step={0.05} value={l.opacity} onClick={e => e.stopPropagation()}
                    onChange={e => patchLayer(l.id, { opacity: Number(e.target.value) })} className="w-14 accent-[#4a9eff]" title="Opaklık" />
                </div>
              ))}
            </div>
            <div className="flex gap-1">
              <button className={btnSecondary} disabled={active >= L.length - 1} onClick={() => { const a = [...L]; [a[active], a[active + 1]] = [a[active + 1], a[active]]; setLayers(a); setActive(active + 1); bump(); }}>Yukarı</button>
              <button className={btnSecondary} disabled={active <= 0} onClick={() => { const a = [...L]; [a[active], a[active - 1]] = [a[active - 1], a[active]]; setLayers(a); setActive(active - 1); bump(); }}>Aşağı</button>
              <button className={btnSecondary} disabled={L.length <= 1} onClick={() => { setLayers(L.filter((_, i) => i !== active)); setActive(Math.max(0, active - 1)); bump(); }}>Sil</button>
            </div>
          </Section>

          <Section title="Projeye kaydet">
            <input value={name} onChange={e => setName(e.target.value)} className={inputCls} aria-label="Asset adı" />
            <div className="flex gap-1">
              <button onClick={() => setSaveMode('png')} className={`flex-1 h-8 rounded text-[11px] cursor-pointer border ${saveMode === 'png' ? 'bg-accent/20 border-accent text-text-primary' : 'bg-surface border-border text-text-secondary'}`}>Çizim (PNG)</button>
              <button onClick={() => setSaveMode('pixel')} className={`flex-1 h-8 rounded text-[11px] cursor-pointer border ${saveMode === 'pixel' ? 'bg-accent/20 border-accent text-text-primary' : 'bg-surface border-border text-text-secondary'}`}>Piksel sanata çevir</button>
            </div>
            {saveMode === 'png' ? (
              <label className="flex items-center justify-between text-[11px] text-text-muted">Kare genişliği (şerit animasyon, 0 = tek görsel)
                <input type="number" min={0} value={frameW} onChange={e => setFrameW(Number(e.target.value))} className={`${inputCls} w-16`} />
              </label>
            ) : (
              <>
                <label className="flex items-center justify-between text-[11px] text-text-muted">Genişlik (piksel)
                  <input type="number" value={pixelW} onChange={e => setPixelW(Number(e.target.value))} className={`${inputCls} w-16`} />
                </label>
                <label className="flex items-center justify-between text-[11px] text-text-muted">Renk sayısı
                  <input type="number" value={colors} min={2} max={64} onChange={e => setColors(Number(e.target.value))} className={`${inputCls} w-16`} />
                </label>
              </>
            )}
            <button className={btnPrimary} onClick={save}>{savedId && saveMode === 'png' ? 'Projede güncelle' : 'Projeye kaydet'}</button>
            <button className={btnSecondary} onClick={() => { const a = document.createElement('a'); a.href = composite().toDataURL('image/png'); a.download = `${name}.png`; a.click(); }}>PNG indir</button>
            {status && <span className="text-[11px] text-success">{status}</span>}
          </Section>
        </div>
      </div>
    </div>
  );
}
