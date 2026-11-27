'use client';

// ══════════════════════════════════════════════════════════════
//  Piksel Editörü — sprite & tileset çizimi, kareler, onion skin, önizleme
// ══════════════════════════════════════════════════════════════
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useEditorStore } from '@/lib/store/editor-store';
import {
  createPixelSprite, parseSpriteContent, rasterizePixelSprite, imageDataToPixelSprite,
  type PixelSpriteData,
} from '@/lib/engine/assets';
import { checkFileSize, LIMITS } from '@/lib/security/project-validate';

type Tool = 'pen' | 'eraser' | 'fill' | 'picker' | 'line' | 'rect';
const TOOLS: { id: Tool; icon: string; label: string; key: string }[] = [
  { id: 'pen', icon: '✎', label: 'Kalem', key: 'p' },
  { id: 'eraser', icon: '⌫', label: 'Silgi', key: 'e' },
  { id: 'fill', icon: '◧', label: 'Kova', key: 'g' },
  { id: 'picker', icon: '◉', label: 'Damlalık', key: 'i' },
  { id: 'line', icon: '╱', label: 'Çizgi', key: 'l' },
  { id: 'rect', icon: '▭', label: 'Dikdörtgen', key: 'r' },
];
const SIZES = [8, 16, 24, 32, 48, 64];

export default function PixelEditor() {
  const { project, activeSpriteId, openSprite, updateAssetContent, createAsset, findOrCreateFolder, openStudio } = useEditorStore();
  const spriteAssets = useMemo(() => (project ? Object.values(project.assets).filter(a => a.type === 'sprite') : []), [project]);
  const asset = activeSpriteId ? project?.assets[activeSpriteId] : undefined;
  // Serbest çizimle yapılmış PNG sprite'lar burada düzenlenmez (üzerine boş piksel verisi yazılmasın)
  const isImageAsset = !!asset && parseSpriteContent(asset.content)?.kind === 'image';

  const [data, setData] = useState<PixelSpriteData | null>(null);
  const [frame, setFrame] = useState(0);
  const [color, setColor] = useState(1);
  const [tool, setTool] = useState<Tool>('pen');
  const [mirror, setMirror] = useState(false);
  const [onion, setOnion] = useState(true);
  const [grid, setGrid] = useState(true);
  const [preview, setPreview] = useState(true);
  const [previewFrame, setPreviewFrame] = useState(0);
  const [newSize, setNewSize] = useState(16);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const history = useRef<PixelSpriteData[]>([]);
  const future = useRef<PixelSpriteData[]>([]);
  const dragStart = useRef<{ x: number; y: number } | null>(null);
  const snapshot = useRef<number[] | null>(null);
  const [zoom, setZoom] = useState(16);
  const loadedFor = useRef<string | null>(null);

  // Asset değişince yükle
  /* eslint-disable react-hooks/set-state-in-effect -- harici asset'ten yerel düzenleme durumuna senkronizasyon */
  useEffect(() => {
    if (!asset || isImageAsset) { setData(null); loadedFor.current = null; return; }
    if (loadedFor.current === asset.id) return;
    loadedFor.current = asset.id;
    const parsed = parseSpriteContent(asset.content);
    setData(parsed?.kind === 'pixel' ? parsed.data : createPixelSprite(16, 16));
    setFrame(0);
    history.current = []; future.current = [];
  }, [asset, isImageAsset]);
  /* eslint-enable react-hooks/set-state-in-effect */

  // Kaydet (debounce)
  useEffect(() => {
    if (!data || !asset) return;
    const t = setTimeout(() => {
      const json = JSON.stringify(data);
      if (json !== asset.content) updateAssetContent(asset.id, json);
    }, 250);
    return () => clearTimeout(t);
  }, [data, asset, updateAssetContent]);

  // Yakınlaştırmayı alana sığdır
  useEffect(() => {
    if (!data || !wrapRef.current) return;
    const el = wrapRef.current;
    const fit = () => {
      const z = Math.floor(Math.min((el.clientWidth - 24) / data.width, (el.clientHeight - 24) / data.height));
      setZoom(Math.max(2, Math.min(40, z)));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [data?.width, data?.height]); // eslint-disable-line react-hooks/exhaustive-deps

  // Önizleme animasyonu
  useEffect(() => {
    if (!data || data.frames.length < 2) return;
    const t = setInterval(() => setPreviewFrame(f => (f + 1) % data.frames.length), 1000 / Math.max(1, data.fps ?? 8));
    return () => clearInterval(t);
  }, [data?.frames.length, data?.fps]); // eslint-disable-line react-hooks/exhaustive-deps

  const commit = useCallback((next: PixelSpriteData) => {
    setData(prev => { if (prev) { history.current.push(prev); if (history.current.length > 80) history.current.shift(); } future.current = []; return next; });
  }, []);

  const undo = useCallback(() => {
    const prev = history.current.pop();
    if (!prev) return;
    setData(cur => { if (cur) future.current.push(cur); return prev; });
  }, []);
  const redo = useCallback(() => {
    const next = future.current.pop();
    if (!next) return;
    setData(cur => { if (cur) history.current.push(cur); return next; });
  }, []);

  // Çizim
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv || !data) return;
    cv.width = data.width * zoom;
    cv.height = data.height * zoom;
    const ctx = cv.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    // dama zemin
    for (let y = 0; y < data.height; y++) for (let x = 0; x < data.width; x++) {
      ctx.fillStyle = (x + y) % 2 ? '#2a2a36' : '#22222c';
      ctx.fillRect(x * zoom, y * zoom, zoom, zoom);
    }
    const paint = (f: number[], alpha: number) => {
      ctx.globalAlpha = alpha;
      for (let i = 0; i < f.length; i++) {
        const c = data.palette[f[i]];
        if (!f[i] || !c || c === 'transparent') continue;
        ctx.fillStyle = c;
        ctx.fillRect((i % data.width) * zoom, Math.floor(i / data.width) * zoom, zoom, zoom);
      }
      ctx.globalAlpha = 1;
    };
    if (onion && frame > 0) paint(data.frames[frame - 1], 0.25);
    paint(data.frames[frame] || [], 1);
    if (grid && zoom >= 6) {
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x <= data.width; x++) { ctx.moveTo(x * zoom + 0.5, 0); ctx.lineTo(x * zoom + 0.5, cv.height); }
      for (let y = 0; y <= data.height; y++) { ctx.moveTo(0, y * zoom + 0.5); ctx.lineTo(cv.width, y * zoom + 0.5); }
      ctx.stroke();
      if (data.width % 8 === 0) {
        ctx.strokeStyle = 'rgba(255,255,255,0.14)';
        ctx.beginPath();
        for (let x = 0; x <= data.width; x += 8) { ctx.moveTo(x * zoom + 0.5, 0); ctx.lineTo(x * zoom + 0.5, cv.height); }
        for (let y = 0; y <= data.height; y += 8) { ctx.moveTo(0, y * zoom + 0.5); ctx.lineTo(cv.width, y * zoom + 0.5); }
        ctx.stroke();
      }
    }
  }, [data, frame, zoom, onion, grid]);

  const frameThumbs = useMemo(() => {
    if (!data) return [];
    const sheet = rasterizePixelSprite(data, 2);
    return data.frames.map((_, i) => {
      const c = document.createElement('canvas');
      c.width = data.width * 2; c.height = data.height * 2;
      c.getContext('2d')!.drawImage(sheet, i * data.width * 2, 0, data.width * 2, data.height * 2, 0, 0, data.width * 2, data.height * 2);
      return c.toDataURL();
    });
  }, [data]);

  const cellAt = (e: React.MouseEvent | MouseEvent) => {
    const r = canvasRef.current!.getBoundingClientRect();
    return { x: Math.floor((e.clientX - r.left) / (r.width / data!.width)), y: Math.floor((e.clientY - r.top) / (r.height / data!.height)) };
  };

  const setPixels = (base: number[], pts: { x: number; y: number }[], value: number): number[] => {
    const f = [...base];
    for (const p of pts) {
      const list = mirror ? [p, { x: data!.width - 1 - p.x, y: p.y }] : [p];
      for (const q of list) if (q.x >= 0 && q.y >= 0 && q.x < data!.width && q.y < data!.height) f[q.y * data!.width + q.x] = value;
    }
    return f;
  };

  const linePts = (a: { x: number; y: number }, b: { x: number; y: number }) => {
    const pts: { x: number; y: number }[] = [];
    let x0 = a.x, y0 = a.y;
    const dx = Math.abs(b.x - x0), dy = -Math.abs(b.y - y0), sx = x0 < b.x ? 1 : -1, sy = y0 < b.y ? 1 : -1;
    let err = dx + dy;
    for (let guard = 0; guard < 4096; guard++) {
      pts.push({ x: x0, y: y0 });
      if (x0 === b.x && y0 === b.y) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
    return pts;
  };

  const rectPts = (a: { x: number; y: number }, b: { x: number; y: number }) => {
    const pts: { x: number; y: number }[] = [];
    const x0 = Math.min(a.x, b.x), x1 = Math.max(a.x, b.x), y0 = Math.min(a.y, b.y), y1 = Math.max(a.y, b.y);
    for (let x = x0; x <= x1; x++) { pts.push({ x, y: y0 }, { x, y: y1 }); }
    for (let y = y0; y <= y1; y++) { pts.push({ x: x0, y }, { x: x1, y }); }
    return pts;
  };

  const floodFill = (base: number[], start: { x: number; y: number }, value: number) => {
    const f = [...base];
    const w = data!.width, h = data!.height;
    const target = f[start.y * w + start.x];
    if (target === value) return f;
    const stack = [start];
    while (stack.length) {
      const p = stack.pop()!;
      if (p.x < 0 || p.y < 0 || p.x >= w || p.y >= h) continue;
      const i = p.y * w + p.x;
      if (f[i] !== target) continue;
      f[i] = value;
      stack.push({ x: p.x + 1, y: p.y }, { x: p.x - 1, y: p.y }, { x: p.x, y: p.y + 1 }, { x: p.x, y: p.y - 1 });
    }
    return f;
  };

  const withFrame = (d: PixelSpriteData, f: number[]): PixelSpriteData => ({ ...d, frames: d.frames.map((fr, i) => (i === frame ? f : fr)) });

  const onDown = (e: React.MouseEvent) => {
    if (!data) return;
    e.preventDefault();
    const p = cellAt(e);
    const erase = tool === 'eraser' || e.button === 2;
    const value = erase ? 0 : color;
    const base = data.frames[frame];
    if (tool === 'picker') { const v = base[p.y * data.width + p.x]; if (v) setColor(v); setTool('pen'); return; }
    if (tool === 'fill') { commit(withFrame(data, floodFill(base, p, value))); return; }
    commit(withFrame(data, (tool === 'line' || tool === 'rect') ? base : setPixels(base, [p], value)));
    dragStart.current = p;
    snapshot.current = base;
    let last = p;
    const onMove = (ev: MouseEvent) => {
      const q = cellAt(ev);
      setData(cur => {
        if (!cur) return cur;
        if (tool === 'line' || tool === 'rect') {
          const pts = tool === 'line' ? linePts(dragStart.current!, q) : rectPts(dragStart.current!, q);
          return withFrame(cur, setPixels(snapshot.current!, pts, value));
        }
        const f = setPixels(cur.frames[frame], linePts(last, q), value);
        last = q;
        return withFrame(cur, f);
      });
    };
    const onUp = () => { document.removeEventListener('mousemove', onMove); document.removeEventListener('mouseup', onUp); dragStart.current = null; };
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
  };

  // Kısayollar
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (!wrapRef.current?.closest('[data-pixel-editor]')?.matches(':hover')) return;
      if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); e.stopPropagation(); if (e.shiftKey) redo(); else undo(); return; }
      if ((e.ctrlKey || e.metaKey) && e.key === 'y') { e.preventDefault(); e.stopPropagation(); redo(); return; }
      const t = TOOLS.find(t => t.key === e.key.toLowerCase());
      if (t && !e.ctrlKey && !e.metaKey) { e.stopPropagation(); setTool(t.id); }
      if (e.key === 'm') setMirror(m => !m);
    };
    window.addEventListener('keydown', h, true);
    return () => window.removeEventListener('keydown', h, true);
  }, [undo, redo]);

  const newSprite = () => {
    const folder = findOrCreateFolder('Sprites');
    const name = `Sprite${spriteAssets.length + 1}`;
    const id = createAsset(name, 'sprite', folder, JSON.stringify(createPixelSprite(newSize, newSize)));
    openSprite(id);
  };

  const importPng = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/png,image/gif,image/webp';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      const tooBig = checkFileSize(file, 'image');
      if (tooBig) { alert(tooBig); return; }
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        if (img.width > LIMITS.imageSide || img.height > LIMITS.imageSide) { alert(`Görsel en fazla ${LIMITS.imageSide}×${LIMITS.imageSide} olabilir`); URL.revokeObjectURL(url); return; }
        const c = document.createElement('canvas');
        c.width = img.width; c.height = img.height;
        const cx = c.getContext('2d')!;
        cx.drawImage(img, 0, 0);
        const fwRaw = prompt(`Kare genişliği (görsel ${img.width}×${img.height}). Sprite sheet ise tek kare boyutunu girin:`, String(Math.min(img.width, img.height)));
        const fw = Math.max(1, Math.min(img.width, parseInt(fwRaw || '', 10) || img.width));
        const fh = img.height <= fw * 1.01 || img.height % fw ? img.height : fw;
        const sprite = imageDataToPixelSprite(cx.getImageData(0, 0, img.width, img.height), fw, Math.min(fh, img.height));
        const folder = findOrCreateFolder('Sprites');
        const id = createAsset(file.name.replace(/\.[^.]+$/, ''), 'sprite', folder, JSON.stringify(sprite));
        openSprite(id);
        URL.revokeObjectURL(url);
      };
      img.src = url;
    };
    input.click();
  };

  const exportPng = () => {
    if (!data || !asset) return;
    const c = rasterizePixelSprite(data, 1);
    const a = document.createElement('a');
    a.href = c.toDataURL('image/png');
    a.download = `${asset.name}.png`;
    a.click();
  };

  if (asset && isImageAsset) {
    return (
      <div className="h-full flex flex-col items-center justify-center gap-3 text-text-muted" data-pixel-editor>
        <div className="text-[12px] text-text-secondary">&quot;{asset.name}&quot; serbest çizimle yapılmış bir görsel.</div>
        <div className="flex gap-2">
          <button onClick={() => openStudio('paint', asset.id)} className="h-7 px-3 rounded bg-accent text-white text-[11px] cursor-pointer hover:bg-accent-hover">Serbest Çizim&apos;de aç</button>
          <button onClick={() => openSprite(null)} className="h-7 px-3 rounded bg-surface border border-border text-[11px] text-text-secondary cursor-pointer hover:bg-surface-hover">Başka sprite seç</button>
        </div>
      </div>
    );
  }

  if (!asset || !data) {
    return (
      <div className="h-full flex items-center justify-center gap-6 text-text-muted" data-pixel-editor>
        <div className="flex flex-col items-center gap-3">
          <div className="text-[12px] text-text-secondary">Piksel Editörü</div>
          <div className="text-[11px]">Bir sprite seçin veya yeni bir tane oluşturun</div>
          <div className="flex items-center gap-2">
            <select value={newSize} onChange={e => setNewSize(Number(e.target.value))} className="h-7 bg-input border border-border rounded px-2 text-[11px] text-text-primary">
              {SIZES.map(s => <option key={s} value={s}>{s}×{s}</option>)}
            </select>
            <button onClick={newSprite} className="h-7 px-3 rounded bg-accent text-white text-[11px] cursor-pointer hover:bg-accent-hover">Yeni Sprite</button>
            <button onClick={importPng} className="h-7 px-3 rounded bg-surface border border-border text-[11px] text-text-secondary cursor-pointer hover:bg-surface-hover">PNG İçe Aktar</button>
          </div>
        </div>
        {spriteAssets.length > 0 && (
          <div className="flex flex-col gap-1 max-h-full overflow-y-auto py-4">
            {spriteAssets.map(a => (
              <button key={a.id} onClick={() => openSprite(a.id)} className="text-left text-[11px] px-3 py-1 rounded hover:bg-surface-hover text-text-secondary cursor-pointer">{a.name}</button>
            ))}
          </div>
        )}
      </div>
    );
  }

  const frames = data.frames;
  const pv = rasterizePixelSprite({ ...data, frames: [frames[Math.min(previewFrame, frames.length - 1)] || frames[0]] }, 3).toDataURL();

  return (
    <div className="h-full flex min-h-0" data-pixel-editor>
      {/* Araçlar */}
      <div className="w-10 flex-shrink-0 border-r border-border flex flex-col items-center gap-1 py-2">
        {TOOLS.map(t => (
          <button key={t.id} onClick={() => setTool(t.id)} title={`${t.label} (${t.key.toUpperCase()})`}
            className={`w-7 h-7 rounded text-[13px] cursor-pointer ${tool === t.id ? 'bg-accent text-white' : 'text-text-muted hover:bg-surface-hover hover:text-text-primary'}`}>{t.icon}</button>
        ))}
        <div className="h-px w-6 bg-border my-1" />
        <button onClick={() => setMirror(!mirror)} title="Yatay ayna (M)" className={`w-7 h-7 rounded text-[11px] cursor-pointer ${mirror ? 'bg-accent/25 text-accent' : 'text-text-muted hover:bg-surface-hover'}`}>⇋</button>
        <button onClick={() => setOnion(!onion)} title="Onion skin" className={`w-7 h-7 rounded text-[11px] cursor-pointer ${onion ? 'bg-accent/25 text-accent' : 'text-text-muted hover:bg-surface-hover'}`}>◐</button>
        <button onClick={() => setGrid(!grid)} title="Izgara" className={`w-7 h-7 rounded text-[11px] cursor-pointer ${grid ? 'bg-accent/25 text-accent' : 'text-text-muted hover:bg-surface-hover'}`}>#</button>
        <button onClick={undo} title="Geri al (Ctrl+Z)" className="w-7 h-7 rounded text-[11px] text-text-muted hover:bg-surface-hover cursor-pointer">↶</button>
        <button onClick={redo} title="İleri al (Ctrl+Y)" className="w-7 h-7 rounded text-[11px] text-text-muted hover:bg-surface-hover cursor-pointer">↷</button>
      </div>

      {/* Tuval */}
      <div ref={wrapRef} className="flex-1 min-w-0 flex items-center justify-center bg-[#16161d] overflow-auto">
        <canvas ref={canvasRef} onMouseDown={onDown} onContextMenu={e => e.preventDefault()}
          className="cursor-crosshair shadow-[0_0_0_1px_rgba(255,255,255,0.08)]" style={{ imageRendering: 'pixelated' }} />
      </div>

      {/* Sağ panel */}
      <div className="w-56 flex-shrink-0 border-l border-border flex flex-col min-h-0">
        <div className="p-2 border-b border-border flex items-center gap-1.5">
          <select value={asset.id} onChange={e => openSprite(e.target.value)} className="flex-1 min-w-0 h-6 bg-input border border-border rounded px-1 text-[11px] text-text-primary">
            {spriteAssets.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
          <button onClick={() => openSprite(null)} title="Kapat" className="w-6 h-6 rounded text-[10px] text-text-muted hover:bg-surface-hover cursor-pointer">✕</button>
        </div>
        <div className="flex-1 overflow-y-auto p-2 flex flex-col gap-3">
          <div className="flex items-center gap-2">
            {preview && <img src={pv} alt="önizleme" className="w-16 h-16 object-contain bg-[#22222c] rounded" style={{ imageRendering: 'pixelated' }} />}
            <div className="flex flex-col gap-1 text-[10px] text-text-muted">
              <span>{data.width}×{data.height} · {frames.length} kare</span>
              <label className="flex items-center gap-1">FPS
                <input type="number" value={data.fps ?? 8} min={1} max={60} onChange={e => commit({ ...data, fps: Math.max(1, Number(e.target.value) || 8) })}
                  className="w-10 h-5 bg-input border border-border rounded px-1 text-text-primary" />
              </label>
              <button onClick={() => setPreview(!preview)} className="text-left text-accent cursor-pointer">{preview ? 'Önizlemeyi gizle' : 'Önizleme'}</button>
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <span className="text-[10px] text-text-muted uppercase tracking-wide">Palet</span>
            <div className="grid grid-cols-8 gap-0.5">
              {data.palette.map((c, i) => i === 0 ? null : (
                <button key={i} onClick={() => { setColor(i); if (tool === 'eraser' || tool === 'picker') setTool('pen'); }} title={c}
                  className={`aspect-square rounded-sm cursor-pointer ${color === i ? 'ring-2 ring-white ring-offset-1 ring-offset-[#1e1e1e]' : ''}`} style={{ background: c }} />
              ))}
              <label className="aspect-square rounded-sm border border-dashed border-border flex items-center justify-center text-[10px] text-text-muted cursor-pointer" title="Renk ekle">
                +
                <input type="color" className="hidden" onChange={e => { const pal = [...data.palette, e.target.value]; commit({ ...data, palette: pal }); setColor(pal.length - 1); }} />
              </label>
            </div>
            <label className="flex items-center gap-2 text-[10px] text-text-muted">Seçili rengi düzenle
              <input type="color" value={data.palette[color]?.startsWith('#') ? data.palette[color] : '#ffffff'}
                onChange={e => commit({ ...data, palette: data.palette.map((c, i) => (i === color ? e.target.value : c)) })}
                className="w-6 h-5 border border-border rounded cursor-pointer bg-transparent" />
            </label>
          </div>

          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-text-muted uppercase tracking-wide">Kareler</span>
              <div className="flex gap-1">
                <button title="Yeni kare" onClick={() => { commit({ ...data, frames: [...frames.slice(0, frame + 1), new Array(data.width * data.height).fill(0), ...frames.slice(frame + 1)] }); setFrame(frame + 1); }}
                  className="h-5 px-1.5 rounded bg-surface hover:bg-surface-hover text-[10px] text-text-secondary cursor-pointer">+</button>
                <button title="Kareyi çoğalt" onClick={() => { commit({ ...data, frames: [...frames.slice(0, frame + 1), [...frames[frame]], ...frames.slice(frame + 1)] }); setFrame(frame + 1); }}
                  className="h-5 px-1.5 rounded bg-surface hover:bg-surface-hover text-[10px] text-text-secondary cursor-pointer">⧉</button>
                <button title="Kareyi sil" disabled={frames.length <= 1} onClick={() => { commit({ ...data, frames: frames.filter((_, i) => i !== frame) }); setFrame(Math.max(0, frame - 1)); }}
                  className="h-5 px-1.5 rounded bg-surface hover:bg-surface-hover text-[10px] text-text-secondary cursor-pointer disabled:opacity-30">✕</button>
              </div>
            </div>
            <div className="grid grid-cols-4 gap-1">
              {frameThumbs.map((src, i) => (
                <button key={i} onClick={() => setFrame(i)}
                  className={`relative aspect-square rounded bg-[#22222c] cursor-pointer border ${frame === i ? 'border-accent' : 'border-transparent hover:border-border'}`}>
                  <img src={src} alt="" className="w-full h-full object-contain" style={{ imageRendering: 'pixelated' }} />
                  <span className="absolute bottom-0 right-0.5 text-[8px] text-text-muted">{i}</span>
                </button>
              ))}
            </div>
            <div className="text-[9px] text-text-muted">Tileset olarak kullanılınca her kare bir karo olur (kare 0 = karo 1).</div>
          </div>

          <div className="flex flex-col gap-1">
            <span className="text-[10px] text-text-muted uppercase tracking-wide">Dönüştür</span>
            <div className="flex flex-wrap gap-1">
              {[
                { l: 'Yatay çevir', f: (fr: number[]) => fr.map((_, i) => fr[Math.floor(i / data.width) * data.width + (data.width - 1 - (i % data.width))]) },
                { l: 'Dikey çevir', f: (fr: number[]) => fr.map((_, i) => fr[(data.height - 1 - Math.floor(i / data.width)) * data.width + (i % data.width)]) },
                { l: '← Kaydır', f: (fr: number[]) => fr.map((_, i) => fr[Math.floor(i / data.width) * data.width + ((i % data.width) + 1) % data.width]) },
                { l: '↓ Kaydır', f: (fr: number[]) => fr.map((_, i) => fr[((Math.floor(i / data.width) - 1 + data.height) % data.height) * data.width + (i % data.width)]) },
                { l: 'Temizle', f: (fr: number[]) => fr.map(() => 0) },
              ].map(op => (
                <button key={op.l} onClick={() => commit(withFrame(data, op.f(frames[frame])))}
                  className="h-5 px-1.5 rounded bg-surface hover:bg-surface-hover text-[9px] text-text-secondary cursor-pointer">{op.l}</button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-1 mt-auto">
            <div className="flex gap-1">
              <button onClick={exportPng} className="flex-1 h-6 rounded bg-surface border border-border text-[10px] text-text-secondary hover:bg-surface-hover cursor-pointer">PNG İndir</button>
              <button onClick={importPng} className="flex-1 h-6 rounded bg-surface border border-border text-[10px] text-text-secondary hover:bg-surface-hover cursor-pointer">PNG Aktar</button>
            </div>
            <div className="flex gap-1 items-center">
              <select value={newSize} onChange={e => setNewSize(Number(e.target.value))} className="h-6 bg-input border border-border rounded px-1 text-[10px] text-text-primary">
                {SIZES.map(s => <option key={s} value={s}>{s}×{s}</option>)}
              </select>
              <button onClick={newSprite} className="flex-1 h-6 rounded bg-accent text-white text-[10px] hover:bg-accent-hover cursor-pointer">Yeni Sprite</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
