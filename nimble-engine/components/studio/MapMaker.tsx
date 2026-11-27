'use client';

// Harita Oluşturucu — temalı tileset üret, katmanlı boya, rastgele seviye, işaretler, sahneye uygula
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useEditorStore } from '@/lib/store/editor-store';
import {
  createEmptyMap, parseMapContent, generateTileset, generatePlatformerMap, generateDungeonMap,
  TILESET_THEMES, TILE_LABELS, MARKER_LABELS, MARKER_COLORS,
  type MapAssetData, type MarkerType, type TilesetTheme,
} from '@/lib/engine/generators';
import { parseSpriteContent, rasterizePixelSprite, pixelSpriteToDataURL } from '@/lib/engine/assets';
import { resizeTileData, TILE_FALLBACK_COLORS } from '@/lib/engine/physics';
import { drawPixelText } from '@/lib/engine/pixel-font';
import { Section, Choice, ToolButton, inputCls, btnPrimary, btnSecondary } from './ui';

type Tool = 'brush' | 'erase' | 'rect' | 'fill' | 'pick' | 'marker';
const MARKERS: MarkerType[] = ['spawn', 'coin', 'enemy', 'goal', 'light'];
const newSeed = () => Math.floor(Math.random() * 1e6);

export default function MapMaker() {
  const { project, studioAssetId, createAsset, updateAssetContent, findOrCreateFolder, applyMapToScene, openStudio, closeStudio, activeScene } = useEditorStore();
  const maps = useMemo(() => (project ? Object.values(project.assets).filter(a => a.type === 'map') : []), [project]);
  const sprites = useMemo(() => (project ? Object.values(project.assets).filter(a => a.type === 'sprite') : []), [project]);
  const mapId = studioAssetId === '__new__' ? null
    : studioAssetId && project?.assets[studioAssetId]?.type === 'map' ? studioAssetId : maps[0]?.id ?? null;
  const asset = mapId ? project?.assets[mapId] : undefined;

  const [map, setMap] = useState<MapAssetData | null>(null);
  const loadedFor = useRef<string | null>(null);
  const [tool, setTool] = useState<Tool>('brush');
  const [tileV, setTileV] = useState(1);
  const [layerIdx, setLayerIdx] = useState(1);
  const [marker, setMarker] = useState<MarkerType>('coin');
  const [zoom, setZoom] = useState(24);
  const [grid, setGrid] = useState(true);
  const [hover, setHover] = useState<{ c: number; r: number } | null>(null);
  const [rectStart, setRectStart] = useState<{ c: number; r: number } | null>(null);
  const [applied, setApplied] = useState('');
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const undo = useRef<MapAssetData[]>([]);

  // Yeni harita formu
  const [newName, setNewName] = useState('Seviye');
  const [newKind, setNewKind] = useState<MapAssetData['kind']>('platformer');
  const [newTheme, setNewTheme] = useState<TilesetTheme>('cayir');
  const [newCols, setNewCols] = useState(60);
  const [newRows, setNewRows] = useState(15);

  useEffect(() => {
    if (!asset) { loadedFor.current = null; return; }
    if (loadedFor.current === asset.id) return;
    loadedFor.current = asset.id;
    setMap(parseMapContent(asset.content) ?? createEmptyMap());
    undo.current = [];
  }, [asset]);

  // Otomatik kaydet
  useEffect(() => {
    if (!map || !asset) return;
    const t = setTimeout(() => {
      const json = JSON.stringify(map);
      if (json !== asset.content) updateAssetContent(asset.id, json);
    }, 300);
    return () => clearTimeout(t);
  }, [map, asset, updateAssetContent]);

  const tilesetAsset = map?.tilesetId ? project?.assets[map.tilesetId] : undefined;
  const tilesetData = useMemo(() => {
    const p = parseSpriteContent(tilesetAsset?.content);
    return p?.kind === 'pixel' ? p.data : null;
  }, [tilesetAsset]);
  const sheet = useMemo(() => (tilesetData ? rasterizePixelSprite(tilesetData, 1) : null), [tilesetData]);
  const thumbs = useMemo(() => (tilesetData ? tilesetData.frames.map((_, i) => pixelSpriteToDataURL(tilesetData, i, 2)) : []), [tilesetData]);
  const tileCount = tilesetData ? tilesetData.frames.length : 8;

  const ensureThemeTileset = useCallback((theme: TilesetTheme) => {
    const label = TILESET_THEMES.find(t => t.id === theme)?.label ?? theme;
    const name = `Tileset ${label}`;
    const found = Object.values(useEditorStore.getState().project?.assets ?? {}).find(a => a.type === 'sprite' && a.name === name);
    if (found) return found.id;
    return createAsset(name, 'sprite', findOrCreateFolder('Tilesetler'), JSON.stringify(generateTileset(theme)));
  }, [createAsset, findOrCreateFolder]);

  const createMap = () => {
    const tilesetId = ensureThemeTileset(newTheme);
    const m = newKind === 'topdown'
      ? generateDungeonMap(newCols, newRows, newSeed(), { ...createEmptyMap(), tilesetId })
      : generatePlatformerMap(newCols, newRows, newSeed(), { ...createEmptyMap(), tilesetId });
    m.tilesetId = tilesetId;
    const id = createAsset(`${newName || 'Seviye'}.map`, 'map', findOrCreateFolder('Haritalar'), JSON.stringify(m));
    openStudio('map', id);
  };

  const commit = (next: MapAssetData) => {
    setMap(prev => { if (prev) { undo.current.push(prev); if (undo.current.length > 60) undo.current.shift(); } return next; });
  };

  // Çizim
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv || !map) return;
    cv.width = map.cols * zoom;
    cv.height = map.rows * zoom;
    const ctx = cv.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#1c1830';
    ctx.fillRect(0, 0, cv.width, cv.height);
    map.layers.forEach((layer, li) => {
      if (!layer.visible) return;
      ctx.globalAlpha = li === layerIdx || tool === 'marker' ? 1 : 0.55;
      for (let r = 0; r < map.rows; r++) for (let c = 0; c < map.cols; c++) {
        const v = layer.data[r * map.cols + c];
        if (!v) continue;
        if (sheet) ctx.drawImage(sheet, (v - 1) * 16, 0, 16, 16, c * zoom, r * zoom, zoom, zoom);
        else { ctx.fillStyle = TILE_FALLBACK_COLORS[(v - 1) % 8]; ctx.fillRect(c * zoom, r * zoom, zoom, zoom); }
      }
    });
    ctx.globalAlpha = 1;
    if (grid && zoom >= 10) {
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.beginPath();
      for (let c = 0; c <= map.cols; c++) { ctx.moveTo(c * zoom + 0.5, 0); ctx.lineTo(c * zoom + 0.5, cv.height); }
      for (let r = 0; r <= map.rows; r++) { ctx.moveTo(0, r * zoom + 0.5); ctx.lineTo(cv.width, r * zoom + 0.5); }
      ctx.stroke();
    }
    for (const m of map.markers) {
      const x = m.c * zoom, y = m.r * zoom;
      ctx.fillStyle = MARKER_COLORS[m.type];
      ctx.globalAlpha = 0.9;
      ctx.fillRect(x + zoom * 0.15, y + zoom * 0.15, zoom * 0.7, zoom * 0.7);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = '#0f0e17';
      ctx.strokeRect(x + zoom * 0.15 + 0.5, y + zoom * 0.15 + 0.5, zoom * 0.7 - 1, zoom * 0.7 - 1);
      drawPixelText(ctx, MARKER_LABELS[m.type][0], x + zoom / 2, y + zoom / 2, { size: Math.max(1, Math.floor(zoom / 12)), color: '#0f0e17', align: 'center', baseline: 'middle' });
    }
    const box = rectStart && hover ? { c0: Math.min(rectStart.c, hover.c), r0: Math.min(rectStart.r, hover.r), c1: Math.max(rectStart.c, hover.c), r1: Math.max(rectStart.r, hover.r) } : hover ? { c0: hover.c, r0: hover.r, c1: hover.c, r1: hover.r } : null;
    if (box) {
      ctx.strokeStyle = tool === 'erase' ? '#f0544f' : '#ffffff';
      ctx.lineWidth = 2;
      ctx.strokeRect(box.c0 * zoom + 1, box.r0 * zoom + 1, (box.c1 - box.c0 + 1) * zoom - 2, (box.r1 - box.r0 + 1) * zoom - 2);
      ctx.lineWidth = 1;
    }
  }, [map, zoom, grid, sheet, layerIdx, hover, rectStart, tool]);

  const cellAt = (e: { clientX: number; clientY: number }) => {
    const r = canvasRef.current!.getBoundingClientRect();
    return { c: Math.floor((e.clientX - r.left) / zoom), r: Math.floor((e.clientY - r.top) / zoom) };
  };
  const inside = (p: { c: number; r: number }) => !!map && p.c >= 0 && p.r >= 0 && p.c < map.cols && p.r < map.rows;

  const setCells = (m: MapAssetData, cells: { c: number; r: number }[], v: number): MapAssetData => {
    const layers = m.layers.map((l, i) => {
      if (i !== layerIdx) return l;
      const data = [...l.data];
      for (const p of cells) if (p.c >= 0 && p.r >= 0 && p.c < m.cols && p.r < m.rows) data[p.r * m.cols + p.c] = v;
      return { ...l, data };
    });
    return { ...m, layers };
  };

  const onDown = (e: React.MouseEvent) => {
    if (!map) return;
    e.preventDefault();
    const p = cellAt(e);
    if (!inside(p)) return;
    const erase = tool === 'erase' || e.button === 2;
    const layer = map.layers[layerIdx];
    if (tool === 'pick') { const v = layer.data[p.r * map.cols + p.c]; if (v) { setTileV(v); setTool('brush'); } return; }
    if (tool === 'marker') {
      const existing = map.markers.findIndex(m => m.c === p.c && m.r === p.r);
      let markers = [...map.markers];
      if (existing >= 0) markers.splice(existing, 1);
      if (!erase && !(existing >= 0 && map.markers[existing].type === marker)) {
        if (marker === 'spawn') markers = markers.filter(m => m.type !== 'spawn');
        markers.push({ type: marker, c: p.c, r: p.r });
      }
      commit({ ...map, markers });
      return;
    }
    if (tool === 'fill') {
      const target = layer.data[p.r * map.cols + p.c];
      const v = erase ? 0 : tileV;
      if (target === v) return;
      const data = [...layer.data];
      const stack = [p];
      while (stack.length) {
        const q = stack.pop()!;
        if (!inside(q) || data[q.r * map.cols + q.c] !== target) continue;
        data[q.r * map.cols + q.c] = v;
        stack.push({ c: q.c + 1, r: q.r }, { c: q.c - 1, r: q.r }, { c: q.c, r: q.r + 1 }, { c: q.c, r: q.r - 1 });
      }
      commit({ ...map, layers: map.layers.map((l, i) => (i === layerIdx ? { ...l, data } : l)) });
      return;
    }
    if (tool === 'rect') { setRectStart(p); return; }
    const v = erase ? 0 : tileV;
    commit(setCells(map, [p], v));
    let last = p;
    const onMove = (ev: MouseEvent) => {
      const q = cellAt(ev);
      const steps = Math.max(Math.abs(q.c - last.c), Math.abs(q.r - last.r), 1);
      const cells = Array.from({ length: steps + 1 }, (_, i) => ({ c: Math.round(last.c + (q.c - last.c) * i / steps), r: Math.round(last.r + (q.r - last.r) * i / steps) }));
      last = q;
      setMap(m => (m ? setCells(m, cells, v) : m));
    };
    const onUp = () => { document.removeEventListener('mousemove', onMove); document.removeEventListener('mouseup', onUp); };
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
  };

  const onUpRect = (e: React.MouseEvent) => {
    if (!map || tool !== 'rect' || !rectStart) return;
    const p = cellAt(e);
    const cells: { c: number; r: number }[] = [];
    for (let r = Math.min(rectStart.r, p.r); r <= Math.max(rectStart.r, p.r); r++)
      for (let c = Math.min(rectStart.c, p.c); c <= Math.max(rectStart.c, p.c); c++) cells.push({ c, r });
    commit(setCells(map, cells, e.button === 2 ? 0 : tileV));
    setRectStart(null);
  };

  const resize = (cols: number, rows: number) => {
    if (!map) return;
    const nc = Math.max(4, Math.min(400, cols)), nr = Math.max(4, Math.min(200, rows));
    commit({ ...map, cols: nc, rows: nr, layers: map.layers.map(l => ({ ...l, data: resizeTileData(l.data, map.cols, map.rows, nc, nr) })), markers: map.markers.filter(m => m.c < nc && m.r < nr) });
  };

  const regenerate = () => {
    if (!map) return;
    const seed = newSeed();
    const next = map.kind === 'topdown' ? generateDungeonMap(map.cols, map.rows, seed, map) : generatePlatformerMap(map.cols, map.rows, seed, map);
    commit({ ...next, tilesetId: map.tilesetId, playerSpriteId: map.playerSpriteId });
  };

  // Kısayollar
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA')) return;
      if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); const prev = undo.current.pop(); if (prev) setMap(prev); return; }
      const map2: Record<string, Tool> = { b: 'brush', e: 'erase', r: 'rect', g: 'fill', i: 'pick', m: 'marker' };
      if (map2[e.key]) setTool(map2[e.key]);
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  // ── Harita yokken: oluşturma ekranı ──
  if (!map || !asset) {
    return (
      <div className="h-full flex items-center justify-center bg-[#16161d]">
        <div className="w-[460px] bg-panel border border-border rounded-lg p-6 flex flex-col gap-5">
          <div>
            <div className="text-[15px] text-text-primary font-semibold">Yeni harita</div>
            <div className="text-[12px] text-text-muted mt-1">Temayı seç; tileset otomatik üretilir ve rastgele bir başlangıç seviyesi hazırlanır. Sonra istediğin gibi boyarsın.</div>
          </div>
          <Section title="Ad"><input value={newName} onChange={e => setNewName(e.target.value)} className={inputCls} /></Section>
          <Section title="Tür"><Choice options={[{ id: 'platformer', label: 'Platformer (yandan)' }, { id: 'topdown', label: 'Top-down (üstten)' }]} value={newKind} onChange={setNewKind} /></Section>
          <Section title="Tema"><Choice options={TILESET_THEMES} value={newTheme} onChange={setNewTheme} /></Section>
          <Section title="Boyut (karo)">
            <div className="flex items-center gap-2">
              <input type="number" value={newCols} onChange={e => setNewCols(Number(e.target.value))} className={`${inputCls} w-20`} aria-label="Sütun" />
              <span className="text-text-muted">×</span>
              <input type="number" value={newRows} onChange={e => setNewRows(Number(e.target.value))} className={`${inputCls} w-20`} aria-label="Satır" />
            </div>
          </Section>
          <button className={btnPrimary} onClick={createMap}>Haritayı oluştur</button>
          {maps.length > 0 && (
            <div className="flex flex-col gap-1">
              <span className="text-[11px] text-text-muted">veya mevcut bir haritayı aç</span>
              {maps.map(m => <button key={m.id} onClick={() => openStudio('map', m.id)} className="text-left text-[12px] text-accent hover:underline cursor-pointer">{m.name}</button>)}
            </div>
          )}
        </div>
      </div>
    );
  }

  const layer = map.layers[layerIdx];
  const tools: { id: Tool; icon: string; label: string }[] = [
    { id: 'brush', icon: '✎', label: 'Fırça (B)' }, { id: 'erase', icon: '⌫', label: 'Silgi (E)' }, { id: 'rect', icon: '▭', label: 'Dikdörtgen doldur (R)' },
    { id: 'fill', icon: '◧', label: 'Kova (G)' }, { id: 'pick', icon: '◉', label: 'Damlalık (I)' }, { id: 'marker', icon: '⚑', label: 'İşaret yerleştir (M)' },
  ];

  return (
    <div className="h-full flex min-h-0">
      {/* Araçlar + karo paleti */}
      <div className="w-[220px] flex-shrink-0 border-r border-border bg-panel flex flex-col min-h-0">
        <div className="p-3 border-b border-border grid grid-cols-6 gap-1">
          {tools.map(t => <ToolButton key={t.id} active={tool === t.id} onClick={() => setTool(t.id)} title={t.label}>{t.icon}</ToolButton>)}
        </div>
        <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-4">
          {tool === 'marker' ? (
            <Section title="İşaret">
              <div className="flex flex-col gap-1">
                {MARKERS.map(m => (
                  <button key={m} onClick={() => setMarker(m)}
                    className={`h-8 px-2 rounded flex items-center gap-2 text-[12px] cursor-pointer ${marker === m ? 'bg-surface-hover text-text-primary ring-1 ring-accent' : 'text-text-secondary hover:bg-surface-hover'}`}>
                    <span className="w-4 h-4 rounded-sm" style={{ background: MARKER_COLORS[m] }} />{MARKER_LABELS[m]}
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-text-muted">Sahneye uygulanınca işaretler gerçek nesnelere dönüşür: oyuncu kontrolcüsü, toplanabilir para, devriye düşman, bitiş bayrağı, meşale.</p>
            </Section>
          ) : (
            <Section title={`Karolar — ${layer.name}`}>
              <div className="grid grid-cols-4 gap-1.5">
                {Array.from({ length: tileCount }, (_, i) => (
                  <button key={i} onClick={() => { setTileV(i + 1); if (tool === 'erase' || tool === 'pick') setTool('brush'); }} title={TILE_LABELS[i] ?? `Karo ${i + 1}`}
                    className={`aspect-square rounded border cursor-pointer ${tileV === i + 1 ? 'border-accent ring-2 ring-accent' : 'border-border'}`}
                    style={{ background: thumbs[i] ? `#1c1830 url(${thumbs[i]}) center/contain no-repeat` : TILE_FALLBACK_COLORS[i % 8], imageRendering: 'pixelated' }} />
                ))}
              </div>
              <span className="text-[11px] text-text-muted">{TILE_LABELS[tileV - 1] ?? `Karo ${tileV}`} seçili. Sağ tık siler.</span>
            </Section>
          )}
          <Section title="Katmanlar">
            {map.layers.map((l, i) => (
              <div key={i} className={`flex items-center gap-2 h-8 px-2 rounded cursor-pointer ${i === layerIdx ? 'bg-surface-hover ring-1 ring-accent' : 'hover:bg-surface-hover'}`} onClick={() => setLayerIdx(i)}>
                <button onClick={e => { e.stopPropagation(); commit({ ...map, layers: map.layers.map((x, j) => (j === i ? { ...x, visible: !x.visible } : x)) }); }}
                  className={`text-[12px] cursor-pointer ${l.visible ? 'text-text-primary' : 'text-text-muted'}`} title="Görünürlük">{l.visible ? '◉' : '○'}</button>
                <span className="flex-1 text-[12px] text-text-secondary truncate">{l.name}</span>
                <button onClick={e => { e.stopPropagation(); commit({ ...map, layers: map.layers.map((x, j) => (j === i ? { ...x, solid: !x.solid } : x)) }); }}
                  className={`text-[10px] px-1.5 rounded cursor-pointer ${l.solid ? 'bg-accent/25 text-accent' : 'bg-surface text-text-muted'}`} title="Katı katmanlarla çarpışılır">{l.solid ? 'katı' : 'geçilir'}</button>
              </div>
            ))}
            <button className="text-[11px] text-accent self-start cursor-pointer" onClick={() => commit({ ...map, layers: [...map.layers, { name: `Katman ${map.layers.length + 1}`, solid: false, visible: true, data: new Array(map.cols * map.rows).fill(0) }] })}>+ Katman ekle</button>
          </Section>
        </div>
      </div>

      {/* Tuval */}
      <div className="flex-1 min-w-0 flex flex-col">
        <div className="h-10 flex-shrink-0 border-b border-border bg-panel flex items-center gap-2 px-3">
          <select value={asset.id} onChange={e => openStudio('map', e.target.value)} className={`${inputCls} w-44`}>
            {maps.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
          <button className={btnSecondary} onClick={() => { loadedFor.current = null; openStudio('map', '__new__'); }}>Yeni</button>
          <div className="w-px h-5 bg-border mx-1" />
          <button className={btnSecondary} onClick={regenerate} title="Aynı boyut ve tilesetle yeni rastgele seviye">Rastgele üret</button>
          <button className={btnSecondary} onClick={() => { const prev = undo.current.pop(); if (prev) setMap(prev); }}>Geri al</button>
          <button className={btnSecondary} onClick={() => commit({ ...map, layers: map.layers.map(l => ({ ...l, data: l.data.map(() => 0) })), markers: [] })}>Temizle</button>
          <div className="ml-auto flex items-center gap-2 text-[11px] text-text-muted">
            <label className="flex items-center gap-1 cursor-pointer"><input type="checkbox" checked={grid} onChange={e => setGrid(e.target.checked)} /> Izgara</label>
            <button className={btnSecondary} onClick={() => setZoom(z => Math.max(6, z - 4))} aria-label="Uzaklaş">−</button>
            <span className="w-10 text-center font-mono">{zoom}px</span>
            <button className={btnSecondary} onClick={() => setZoom(z => Math.min(48, z + 4))} aria-label="Yakınlaş">+</button>
          </div>
        </div>
        <div className="flex-1 overflow-auto bg-[#16161d] p-6">
          <canvas ref={canvasRef}
            onMouseDown={onDown} onMouseUp={onUpRect}
            onMouseMove={e => { const p = cellAt(e); setHover(inside(p) ? p : null); }}
            onMouseLeave={() => setHover(null)}
            onContextMenu={e => e.preventDefault()}
            className="cursor-crosshair block" style={{ imageRendering: 'pixelated' }} />
        </div>
        <div className="h-7 flex-shrink-0 border-t border-border bg-panel flex items-center px-3 text-[11px] text-text-muted gap-4">
          <span>{map.cols}×{map.rows} karo</span>
          {hover && <span className="font-mono">({hover.c}, {hover.r})</span>}
          <span>{map.markers.length} işaret</span>
          {applied && <span className="text-success">{applied}</span>}
        </div>
      </div>

      {/* Ayarlar */}
      <div className="w-[280px] flex-shrink-0 border-l border-border bg-panel flex flex-col min-h-0">
        <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-5">
          <Section title="Tür">
            <Choice options={[{ id: 'platformer', label: 'Platformer' }, { id: 'topdown', label: 'Top-down' }]} value={map.kind} onChange={v => commit({ ...map, kind: v })} />
          </Section>
          <Section title="Tileset">
            <select value={map.tilesetId ?? ''} onChange={e => commit({ ...map, tilesetId: e.target.value || null })} className={inputCls}>
              <option value="">— renkler —</option>
              {sprites.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            <div className="flex flex-wrap gap-1">
              {TILESET_THEMES.map(t => (
                <button key={t.id} onClick={() => commit({ ...map, tilesetId: ensureThemeTileset(t.id) })}
                  className="h-6 px-2 rounded bg-surface hover:bg-surface-hover text-[11px] text-text-secondary cursor-pointer">{t.label}</button>
              ))}
            </div>
            {map.tilesetId && <button className="text-[11px] text-accent self-start cursor-pointer" onClick={() => openStudio('pixel', map.tilesetId)}>Tileset&apos;i piksel editörde düzenle</button>}
          </Section>
          <Section title="Boyut">
            <div className="flex items-center gap-2">
              <input type="number" defaultValue={map.cols} key={`c${map.cols}`} onBlur={e => resize(Number(e.target.value), map.rows)} className={`${inputCls} w-20`} aria-label="Sütun" />
              <span className="text-text-muted">×</span>
              <input type="number" defaultValue={map.rows} key={`r${map.rows}`} onBlur={e => resize(map.cols, Number(e.target.value))} className={`${inputCls} w-20`} aria-label="Satır" />
            </div>
          </Section>
          <Section title="Oyuncu görünümü">
            <select value={map.playerSpriteId ?? ''} onChange={e => commit({ ...map, playerSpriteId: e.target.value || null })} className={inputCls}>
              <option value="">Varsayılan kahraman</option>
              {sprites.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            <button className="text-[11px] text-accent self-start cursor-pointer" onClick={() => openStudio('character', null)}>Karakter oluştur</button>
          </Section>
          <Section title="Özel karolar">
            <label className="flex items-center justify-between gap-2 text-[11px] text-text-muted">Tek yönlü
              <input defaultValue={map.oneWayTiles.join(',')} onBlur={e => commit({ ...map, oneWayTiles: e.target.value.split(',').map(Number).filter(Boolean) })} className={`${inputCls} w-24`} />
            </label>
            <label className="flex items-center justify-between gap-2 text-[11px] text-text-muted">Dekor (geçilir)
              <input defaultValue={map.decorTiles.join(',')} onBlur={e => commit({ ...map, decorTiles: e.target.value.split(',').map(Number).filter(Boolean) })} className={`${inputCls} w-24`} />
            </label>
          </Section>
        </div>
        <div className="border-t border-border p-4 flex flex-col gap-2">
          <button className={btnPrimary} onClick={() => {
            const n = applyMapToScene(asset.id);
            setApplied(n ? `"${activeScene?.name}" sahnesine ${n} nesne eklendi` : 'Uygulanamadı');
          }}>&quot;{activeScene?.name}&quot; sahnesine uygula</button>
          <button className={btnSecondary} onClick={() => { applyMapToScene(asset.id); closeStudio(); useEditorStore.getState().setIsPlaying(true); }}>Uygula ve oyna</button>
          <span className="text-[11px] text-text-muted">Tekrar uygularsan bu haritadan gelen eski nesneler değiştirilir; sahnedeki diğer nesnelere dokunulmaz.</span>
        </div>
      </div>
    </div>
  );
}
