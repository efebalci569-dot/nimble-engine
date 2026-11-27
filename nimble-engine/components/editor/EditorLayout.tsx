'use client';

import { useRef, useEffect, useCallback, useState } from 'react';
import { useEditorStore } from '@/lib/store/editor-store';
import { NimbleEngine, type ScriptProperty } from '@/lib/engine/core';
import { getSceneSettings } from '@/lib/engine/types';
import { collectGlobalScripts } from '@/lib/engine/project-utils';
import EditorToolbar from './EditorToolbar';
import HierarchyPanel from './HierarchyPanel';
import InspectorPanel from './InspectorPanel';
import BottomPanel from './BottomPanel';
import FileExplorer from './FileExplorer';
import StudioOverlay from '@/components/studio/StudioOverlay';
import { useResizable } from '@/lib/hooks/use-resizable';

export const engine = new NimbleEngine();
// Hata ayıklama için tarayıcı konsolundan erişim: window.nimble
if (typeof window !== 'undefined') (window as unknown as { nimble: NimbleEngine }).nimble = engine;

type ToolMode = 'select' | 'pan' | 'zoom' | 'tile';

export default function EditorLayout() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const centerRef = useRef<HTMLDivElement>(null);
  const {
    activeScene, setActiveObject, isPlaying,
    panelVisibility,
    addConsoleMessage, setCameraZoomDisplay,
    project, activeObjectId,
  } = useEditorStore();

  const hierarchy = useResizable({ initial: 210, min: 140, max: 400, direction: 'horizontal' });
  const inspector = useResizable({ initial: 260, min: 200, max: 520, direction: 'horizontal' });
  const bottomPanel = useResizable({ initial: 240, min: 60, max: 600, direction: 'vertical' });
  const projectBottom = useResizable({ initial: 280, min: 180, max: 600, direction: 'horizontal' });

  const [dragMode, setDragModeLocal] = useState<ToolMode>('select');
  const [fps, setFps] = useState(0);
  const wasPlaying = useRef(false);

  const selectedHasTilemap = !!(activeObjectId && activeScene?.objects[activeObjectId]?.components.some(c => c.type === 'Tilemap'));

  const handleCanvasClick = useCallback((e: React.MouseEvent) => {
    if (dragMode === 'select' || useEditorStore.getState().isPlaying) engine.handleClick(e.clientX, e.clientY);
  }, [dragMode]);

  const handleCanvasWheel = useCallback((e: React.WheelEvent) => {
    if (useEditorStore.getState().isPlaying) return;
    if (e.ctrlKey || e.metaKey) {
      engine.zoom(-e.deltaY * 0.002 * (engine.scene?.cameraZoom ?? 1));
      setCameraZoomDisplay(engine.scene?.cameraZoom ?? 1);
    } else {
      const z = engine.scene?.cameraZoom ?? 1;
      engine.panCamera(e.deltaX * 0.8 / z, e.deltaY * 0.8 / z);
    }
  }, [setCameraZoomDisplay]);

  const handleCanvasMouseDown = useCallback((e: React.MouseEvent) => {
    const state = useEditorStore.getState();
    if (state.isPlaying) return;
    if (dragMode === 'pan' || e.button === 1) {
      e.preventDefault();
      const startX = e.clientX, startY = e.clientY;
      const camStart = { ...engine.scene!.cameraPosition };
      const z = engine.scene!.cameraZoom || 1;
      const onMove = (ev: MouseEvent) => { engine.scene!.cameraPosition = { x: camStart.x - (ev.clientX - startX) / z, y: camStart.y - (ev.clientY - startY) / z }; };
      const onUp = () => { document.removeEventListener('mousemove', onMove); document.removeEventListener('mouseup', onUp); };
      document.addEventListener('mousemove', onMove);
      document.addEventListener('mouseup', onUp);
    } else if (dragMode === 'zoom') {
      e.preventDefault();
      const startY = e.clientY;
      const onMove = (ev: MouseEvent) => { engine.zoom((startY - ev.clientY) * 0.008); setCameraZoomDisplay(engine.scene?.cameraZoom ?? 1); };
      const onUp = () => { document.removeEventListener('mousemove', onMove); document.removeEventListener('mouseup', onUp); };
      document.addEventListener('mousemove', onMove);
      document.addEventListener('mouseup', onUp);
    } else if (dragMode === 'tile' && state.activeObjectId) {
      // Nimble 0.2: tilemap boyama (sol tık boyar, sağ tık siler)
      e.preventDefault();
      const objId = state.activeObjectId;
      const value = e.button === 2 ? 0 : state.tileBrush;
      state.pushHistory();
      let last: { c: number; r: number } | null = null;
      const paint = (cx: number, cy: number) => {
        const cell = engine.tilemapCellAt(objId, cx, cy);
        if (!cell) { last = null; return; }
        // Hızlı sürüklemede boşluk kalmasın: önceki hücreden bu hücreye çizgi
        const cells: { c: number; r: number }[] = [];
        const from = last ?? cell;
        const steps = Math.max(Math.abs(cell.c - from.c), Math.abs(cell.r - from.r), 1);
        for (let i = 0; i <= steps; i++) {
          cells.push({ c: Math.round(from.c + (cell.c - from.c) * i / steps), r: Math.round(from.r + (cell.r - from.r) * i / steps) });
        }
        last = cell;
        useEditorStore.getState().paintTiles(objId, cells, value);
      };
      paint(e.clientX, e.clientY);
      const onMove = (ev: MouseEvent) => paint(ev.clientX, ev.clientY);
      const onUp = () => { document.removeEventListener('mousemove', onMove); document.removeEventListener('mouseup', onUp); };
      document.addEventListener('mousemove', onMove);
      document.addEventListener('mouseup', onUp);
    } else if (dragMode === 'select' && e.button === 0) {
      // Nimble 0.2: nesneleri sürükleyerek taşı (Shift = ızgaraya yapış)
      const id = engine.pickObject(e.clientX, e.clientY);
      if (!id) return;
      const obj = state.activeScene?.objects[id];
      if (!obj) return;
      setActiveObject(id);
      engine.setSelectedObject(id);
      const startWorld = engine.clientToWorld(e.clientX, e.clientY);
      const startPos = { ...obj.transform.position };
      let moved = false;
      const onMove = (ev: MouseEvent) => {
        const w = engine.clientToWorld(ev.clientX, ev.clientY);
        let x = startPos.x + (w.x - startWorld.x);
        let y = startPos.y + (w.y - startWorld.y);
        const st = getSceneSettings(useEditorStore.getState().activeScene);
        if (st.snapToGrid || ev.shiftKey) {
          const g = st.gridSize || 16;
          x = Math.round(x / g) * g; y = Math.round(y / g) * g;
        } else { x = Math.round(x); y = Math.round(y); }
        if (!moved) { if (Math.abs(ev.clientX - e.clientX) + Math.abs(ev.clientY - e.clientY) < 3) return; useEditorStore.getState().pushHistory(); moved = true; }
        useEditorStore.getState().updateObjectTransform(id, 'position', { x, y });
      };
      const onUp = () => { document.removeEventListener('mousemove', onMove); document.removeEventListener('mouseup', onUp); };
      document.addEventListener('mousemove', onMove);
      document.addEventListener('mouseup', onUp);
    }
  }, [dragMode, setCameraZoomDisplay, setActiveObject]);

  useEffect(() => {
    if (!canvasRef.current) return;
    engine.attach(canvasRef.current);
    engine.setSelectionCallback((id) => { setActiveObject(id); engine.setSelectedObject(id); });
    engine.setLogCallback((type, msg) => addConsoleMessage(type, msg));
    const handleResize = () => engine.resize();
    window.addEventListener('resize', handleResize);
    const ro = new ResizeObserver(() => engine.resize());
    if (centerRef.current) ro.observe(centerRef.current);
    return () => { window.removeEventListener('resize', handleResize); ro.disconnect(); engine.detach(); };
  }, [setActiveObject, addConsoleMessage]);

  useEffect(() => {
    if (activeScene) { engine.loadScene(activeScene); engine.resize(); if (!engine.isRunning) engine.start(); }
  }, [activeScene]);

  useEffect(() => { engine.setSelectedObject(activeObjectId); }, [activeObjectId]);

  // Nimble 0.2: motor sprite, ses ve sahne geçişleri için proje verisine erişir
  useEffect(() => {
    if (!project) return;
    engine.setAssets(project.assets);
    engine.setScenes(project.scenes);
  }, [project]);

  // Oyun modu yalnızca Çalıştır/Durdur geçişlerinde başlar/biter (her store güncellemesinde yeniden başlamaz)
  useEffect(() => {
    if (isPlaying === wasPlaying.current) return;
    wasPlaying.current = isPlaying;
    const state = useEditorStore.getState();
    if (isPlaying) {
      const proj = state.project;
      if (proj) { engine.setAssets(proj.assets); engine.setScenes(proj.scenes); }
      const boundScripts = collectBoundScripts(proj);
      const scriptContents = new Map<string, string>();
      const assetProperties = new Map<string, ScriptProperty[]>();
      for (const [id, data] of boundScripts) {
        scriptContents.set(id, data.content);
        if (data.properties.length > 0) {
          assetProperties.set(id, data.properties);
        }
      }
      // Açık script'in en güncel hâli
      if (state.activeScriptId && proj?.assets[state.activeScriptId]?.type === 'js') scriptContents.set(state.activeScriptId, state.scriptContent);
      engine.enterPlayMode(collectGlobalScripts(proj, state.activeScriptId, state.scriptContent), state.blockScriptContent, scriptContents, assetProperties);
      addConsoleMessage('log', '▶ Oyun başlatıldı');
    } else {
      engine.exitPlayMode();
      addConsoleMessage('log', '⏹ Oyun durduruldu');
    }
  }, [isPlaying, addConsoleMessage]);

  useEffect(() => {
    if (!isPlaying) return;
    const t = setInterval(() => setFps(engine.currentFps), 500);
    return () => clearInterval(t);
  }, [isPlaying]);

  useEffect(() => { engine.resize(); }, [bottomPanel.size, hierarchy.size, inspector.size, projectBottom.size, panelVisibility]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) return;
      if (e.target instanceof HTMLElement && e.target.isContentEditable) return;
      const state = useEditorStore.getState();
      if (state.studioOpen) return; // Stüdyo kendi kısayollarını yönetir
      if (e.key === 'F5' || ((e.ctrlKey || e.metaKey) && e.key === 'Enter')) { e.preventDefault(); state.setIsPlaying(!state.isPlaying); return; }
      if (state.isPlaying) { if (e.key === 'Escape') state.setIsPlaying(false); return; }
      if (e.key === 'Delete' && state.activeObjectId) state.deleteObject(state.activeObjectId);
      if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey) { e.preventDefault(); state.undo(); }
      if ((e.ctrlKey || e.metaKey) && (e.key === 'y' || (e.key === 'z' && e.shiftKey))) { e.preventDefault(); state.redo(); }
      if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); state.saveProject(); }
      if ((e.ctrlKey || e.metaKey) && e.key === 'd' && state.activeObjectId) { e.preventDefault(); state.duplicateObject(state.activeObjectId); }
      if (e.ctrlKey || e.metaKey) return;
      if (e.key === 'q' || e.key === 'Q') setDragModeLocal('select');
      if (e.key === 'h' || e.key === 'H') setDragModeLocal('pan');
      if (e.key === 'z') setDragModeLocal('zoom');
      if (e.key === 'b' || e.key === 'B') setDragModeLocal('tile');
      if ((e.key === 'f' || e.key === 'F') && state.activeObjectId) engine.focusObject(state.activeObjectId);
      if (state.activeObjectId && e.key.startsWith('Arrow')) {
        const obj = state.activeScene?.objects[state.activeObjectId];
        if (!obj) return;
        e.preventDefault();
        const step = e.shiftKey ? getSceneSettings(state.activeScene).gridSize : 1;
        const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key] ?? [0, 0];
        state.updateObjectTransform(obj.id, 'position', { x: obj.transform.position.x + d[0], y: obj.transform.position.y + d[1] });
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  const cursorClass = isPlaying ? 'cursor-default' : dragMode === 'pan' ? 'cursor-grab' : dragMode === 'zoom' ? 'cursor-zoom-in' : dragMode === 'tile' ? 'cursor-cell' : 'cursor-crosshair';
  const tools: { mode: ToolMode; icon: string; tip: string }[] = [
    { mode: 'select', icon: '↖', tip: 'Seç / Taşı (Q) — Shift: ızgaraya yapış' },
    { mode: 'pan', icon: '✥', tip: 'Kaydır (H)' },
    { mode: 'zoom', icon: '⊕', tip: 'Yakınlaştır (Z)' },
    { mode: 'tile', icon: '▦', tip: 'Tile Fırçası (B) — Tilemap seçili olmalı' },
  ];

  return (
    <div className="h-screen w-screen flex flex-col bg-background overflow-hidden select-none">
      <StudioOverlay />
      <EditorToolbar />
      <div className="flex-1 flex min-h-0">
        {panelVisibility.hierarchy && (
          <>
            <div className="flex-shrink-0 bg-panel flex flex-col overflow-hidden" style={{ width: hierarchy.size }}>
              <HierarchyPanel />
            </div>
            <div className="w-[3px] flex-shrink-0 bg-border hover:bg-accent cursor-col-resize active:bg-accent transition-colors" onMouseDown={hierarchy.onMouseDown} />
          </>
        )}

        <div ref={centerRef} className="flex-1 flex flex-col min-w-0">
          <div className="flex-1 flex min-h-0">
            <div className="flex-1 relative bg-[#0d0d0d] overflow-hidden">
              <canvas ref={canvasRef} className={`w-full h-full ${cursorClass}`}
                onClick={handleCanvasClick} onWheel={handleCanvasWheel} onMouseDown={handleCanvasMouseDown}
                onContextMenu={e => { if (dragMode === 'tile') e.preventDefault(); }} />
              <div className="absolute top-2 left-2 text-[10px] text-text-muted bg-black/60 backdrop-blur-sm px-2.5 py-1 rounded flex items-center gap-3">
                <span className="text-text-secondary font-medium">{activeScene?.name || 'Sahne'}</span>
                <span className="text-border">|</span>
                <span>{activeScene?.objects ? Object.keys(activeScene.objects).length : 0} nesne</span>
                {isPlaying && <><span className="text-border">|</span><span className="text-success flex items-center gap-1"><span className="inline-block w-1.5 h-1.5 rounded-full bg-success animate-pulse" />Çalışıyor</span><span className="font-mono text-text-secondary">{fps} FPS</span></>}
              </div>
              {!isPlaying && (
                <div className="absolute top-2 right-2 flex gap-1.5">
                  {tools.map(m => (
                    <button key={m.mode} onClick={() => setDragModeLocal(m.mode)} title={m.tip}
                      className={`w-7 h-7 rounded flex items-center justify-center text-[11px] transition-colors ${dragMode === m.mode ? 'bg-accent text-white' : 'bg-black/50 text-text-muted hover:text-text-primary'}`}>{m.icon}</button>
                  ))}
                </div>
              )}
              {!isPlaying && dragMode === 'tile' && !selectedHasTilemap && (
                <div className="absolute top-11 right-2 text-[10px] text-warning bg-black/70 px-2 py-1 rounded">Boyamak için bir Tilemap nesnesi seçin</div>
              )}
              {activeScene && !isPlaying && <div className="absolute bottom-2 left-2 text-[9px] text-text-muted/50 bg-black/40 px-2 py-0.5 rounded font-mono">Sol: Seç/Taşı | Orta: Kaydır | Ctrl+Scroll: Yakınlaştır | F: Odakla | F5: Oyna</div>}
              {isPlaying && <div className="absolute bottom-2 left-2 text-[9px] text-text-muted/60 bg-black/40 px-2 py-0.5 rounded font-mono">Esc / F5: Durdur</div>}
            </div>
          </div>

          {panelVisibility.bottom && (
            <>
              <div className="h-[3px] flex-shrink-0 bg-border hover:bg-accent active:bg-accent cursor-row-resize transition-colors" onMouseDown={bottomPanel.onMouseDown} />
              <div className="flex-shrink-0 bg-panel overflow-hidden flex" style={{ height: bottomPanel.size }}>
                {panelVisibility.project && (
                  <>
                    <div className="h-full overflow-hidden" style={{ width: projectBottom.size }}>
                      <FileExplorer />
                    </div>
                    <div className="w-[3px] flex-shrink-0 bg-border hover:bg-accent active:bg-accent cursor-col-resize transition-colors" onMouseDown={projectBottom.onMouseDown} />
                  </>
                )}
                <div className="flex-1 min-w-0">
                  <BottomPanel />
                </div>
              </div>
            </>
          )}
        </div>

        {panelVisibility.inspector && (
          <>
            <div className="w-[3px] flex-shrink-0 bg-border hover:bg-accent active:bg-accent cursor-col-resize transition-colors" onMouseDown={inspector.onMouseDown} />
            <div className="flex-shrink-0 bg-panel flex flex-col overflow-hidden" style={{ width: inspector.size }}>
              <InspectorPanel />
            </div>
          </>
        )}
      </div>
    </div>
  );
}

interface BoundScriptData {
  content: string;
  properties: ScriptProperty[];
}

function collectBoundScripts(project: ReturnType<typeof useEditorStore.getState>['project']): Map<string, BoundScriptData> {
  const scripts = new Map<string, BoundScriptData>();
  if (!project) return scripts;
  for (const asset of Object.values(project.assets)) {
    if (asset.type === 'js' && asset.content) {
      scripts.set(asset.id, {
        content: asset.content,
        properties: asset.scriptProperties || []
      });
    }
  }
  return scripts;
}
