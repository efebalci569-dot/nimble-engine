'use client';

import { useRef, useEffect, useCallback, useState } from 'react';
import { useEditorStore } from '@/lib/store/editor-store';
import { type ScriptProperty } from '@/lib/engine/core';
import { engine } from '@/lib/engine/instance';
import { getSceneSettings } from '@/lib/engine/types';
import { collectGlobalScripts } from '@/lib/engine/project-utils';
import EditorToolbar from './EditorToolbar';
import HierarchyPanel from './HierarchyPanel';
import InspectorPanel from './InspectorPanel';
import BottomPanel from './BottomPanel';
import FileExplorer from './FileExplorer';
import StudioOverlay from '@/components/studio/StudioOverlay';
import { useResizable } from '@/lib/hooks/use-resizable';
import { MousePointer2, Hand, ZoomIn, Paintbrush, Clapperboard, type LucideIcon } from 'lucide-react';
import { Panel, IconButton } from '@/components/ui/kit';

export { engine };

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

  const hierarchy = useResizable({ initial: 240, min: 160, max: 420, direction: 'horizontal' });
  const inspector = useResizable({ initial: 290, min: 220, max: 560, direction: 'horizontal', invert: true });
  const bottomPanel = useResizable({ initial: 270, min: 120, max: 640, direction: 'vertical', invert: true });
  const projectBottom = useResizable({ initial: 380, min: 240, max: 760, direction: 'horizontal' });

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

  const cursorClass = isPlaying ? 'cursor-default' : dragMode === 'pan' ? 'cursor-grab' : dragMode === 'zoom' ? 'cursor-zoom-in' : dragMode === 'tile' ? 'cursor-cell' : 'cursor-default';
  const tools: { mode: ToolMode; icon: LucideIcon; tip: string }[] = [
    { mode: 'select', icon: MousePointer2, tip: 'Seç ve taşı (Q). Shift ile ızgaraya yapışır' },
    { mode: 'pan', icon: Hand, tip: 'Kaydır (H)' },
    { mode: 'zoom', icon: ZoomIn, tip: 'Yakınlaştır (Z)' },
    { mode: 'tile', icon: Paintbrush, tip: 'Karo fırçası (B). Önce bir Tilemap seç' },
  ];
  const objectCount = activeScene?.objects ? Object.keys(activeScene.objects).length : 0;

  return (
    <div className={`h-screen w-screen flex flex-col overflow-hidden select-none ${isPlaying ? 'bg-[#221d16]' : 'bg-background'}`}>
      <StudioOverlay />
      <EditorToolbar />
      <div className="flex-1 flex min-h-0 px-[5px] pb-[5px]">
        {panelVisibility.hierarchy && (
          <>
            <Panel style={{ width: hierarchy.size }} className="flex-shrink-0">
              <HierarchyPanel />
            </Panel>
            <div className="gutter-x" onMouseDown={hierarchy.onMouseDown} role="separator" aria-orientation="vertical" aria-label="Hiyerarşi genişliği" />
          </>
        )}

        <div ref={centerRef} className="flex-1 flex flex-col min-w-0">
          <Panel className={`flex-1 relative ${isPlaying ? 'ring-2 ring-gold/80' : ''}`}>
            <div className="h-[34px] flex items-center gap-3 px-3 border-b border-border flex-shrink-0 bg-panel">
              <Clapperboard size={14} className="text-text-muted" />
              <span className="text-[12px] font-semibold text-text-primary">{activeScene?.name || 'Sahne'}</span>
              <span className="text-[11px] text-text-muted">{objectCount} nesne</span>
              {isPlaying && (
                <span className="flex items-center gap-1.5 text-[11px] text-gold">
                  <span className="inline-block w-1.5 h-1.5 rounded-full bg-gold animate-pulse" />Oyun çalışıyor
                  <span className="text-text-muted tabular-nums">{fps} FPS</span>
                </span>
              )}
              <span className="ml-auto text-[11px] text-text-muted hidden xl:block">
                {isPlaying ? 'Durdurmak için Esc veya F5' : 'Orta tuş kaydırır, Ctrl + tekerlek yakınlaştırır, F seçili nesneye odaklar'}
              </span>
            </div>
            <div className="flex-1 relative bg-viewport overflow-hidden">
              <canvas ref={canvasRef} className={`w-full h-full ${cursorClass}`}
                onClick={handleCanvasClick} onWheel={handleCanvasWheel} onMouseDown={handleCanvasMouseDown}
                onContextMenu={e => { if (dragMode === 'tile') e.preventDefault(); }} />
              {!isPlaying && (
                <div className="absolute top-2.5 left-2.5 flex flex-col gap-0.5 p-1 rounded-lg bg-panel/90 backdrop-blur border border-border shadow-[0_6px_18px_rgba(0,0,0,0.35)]" role="toolbar" aria-label="Sahne araçları">
                  {tools.map(m => (
                    <IconButton key={m.mode} icon={m.icon} label={m.tip} size="md" active={dragMode === m.mode} onClick={() => setDragModeLocal(m.mode)} />
                  ))}
                </div>
              )}
              {!isPlaying && dragMode === 'tile' && !selectedHasTilemap && (
                <div className="absolute top-2.5 left-16 text-[12px] text-warning bg-panel/95 border border-warning/30 px-2.5 py-1.5 rounded-md">Boyamak için Hiyerarşi’den bir Tilemap nesnesi seç</div>
              )}
            </div>
          </Panel>

          {panelVisibility.bottom && (
            <>
              <div className="gutter-y" onMouseDown={bottomPanel.onMouseDown} role="separator" aria-orientation="horizontal" aria-label="Alt panel yüksekliği" />
              <div className="flex-shrink-0 flex min-h-0" style={{ height: bottomPanel.size }}>
                {panelVisibility.project && (
                  <>
                    <Panel style={{ width: projectBottom.size }} className="flex-shrink-0">
                      <FileExplorer />
                    </Panel>
                    <div className="gutter-x" onMouseDown={projectBottom.onMouseDown} role="separator" aria-orientation="vertical" aria-label="Proje paneli genişliği" />
                  </>
                )}
                <Panel className="flex-1">
                  <BottomPanel />
                </Panel>
              </div>
            </>
          )}
        </div>

        {panelVisibility.inspector && (
          <>
            <div className="gutter-x" onMouseDown={inspector.onMouseDown} role="separator" aria-orientation="vertical" aria-label="Denetçi genişliği" />
            <Panel style={{ width: inspector.size }} className="flex-shrink-0">
              <InspectorPanel />
            </Panel>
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
