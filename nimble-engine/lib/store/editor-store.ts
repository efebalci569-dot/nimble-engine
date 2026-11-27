import { create } from 'zustand';
import type { Project, Scene, GameObject, ProjectMode, AssetFolder, AssetType, ScriptBinding, SceneSettings } from '@/lib/engine/types';
import { createDefaultProject, createGameObject, createDefaultScene, DEFAULT_COMPONENTS } from '@/lib/engine/types';
import { resizeTileData, readTilemap } from '@/lib/engine/physics';
import { createTemplateProject, type TemplateId } from '@/lib/engine/templates';
import { createObjectPreset, PRESET_SCRIPTS, type ObjectPresetId } from '@/lib/engine/presets';
import { parseScriptPropertyValues } from '@/lib/engine/script-runtime';
import { parseSpriteContent } from '@/lib/engine/assets';
import { parseMapContent, CHARACTER_CLIPS } from '@/lib/engine/generators';
import { buildMapObjects, isFromMap } from '@/lib/engine/map-builder';
import { LIBRARY_SCRIPTS } from '@/lib/engine/script-library';
import { parseProjectText, confirmForeignProject, ValidationError } from '@/lib/security/project-validate';

export type StudioTab = 'pixel' | 'paint' | 'character' | 'map' | 'anim' | 'sound';
import type { Node, Edge } from '@xyflow/react';

export type EditorTab = 'code' | 'block' | 'console' | 'pixel' | 'sound' | 'api';

interface ConsoleMessage { type: 'log' | 'warn' | 'error'; text: string; time: string; }
interface PanelVisibility { hierarchy: boolean; inspector: boolean; bottom: boolean; project: boolean; }
interface HistoryEntry { scene: Scene; objects: Record<string, GameObject>; rootObjects: string[]; }

interface EditorState {
  project: Project | null;
  activeObjectId: string | null;
  activeScene: Scene | null;
  editorTab: EditorTab;
  consoleMessages: ConsoleMessage[];
  isPlaying: boolean;
  showNewProjectModal: boolean;
  scriptContent: string;
  activeScriptId: string | null;
  activeScriptName: string;
  blockScriptContent: string;
  panelVisibility: PanelVisibility;
  undoStack: HistoryEntry[];
  redoStack: HistoryEntry[];
  dragMode: 'select' | 'pan' | 'zoom';
  cameraZoomDisplay: number;

  activeBlockNodes: Node[];
  activeBlockEdges: Edge[];

  // ── Nimble 0.2 ──
  activeSpriteId: string | null;
  tileBrush: number;
  setTileBrush: (v: number) => void;
  openSprite: (assetId: string | null) => void;
  createProjectFromTemplate: (template: TemplateId) => void;
  importProjectJson: (json: string) => boolean;
  addScene: (name?: string) => void;
  duplicateScene: (sceneId: string) => void;
  renameScene: (sceneId: string, name: string) => void;
  deleteScene: (sceneId: string) => void;
  updateSceneSettings: (patch: Partial<SceneSettings>) => void;
  addComponent: (objectId: string, type: string) => void;
  removeComponent: (objectId: string, type: string) => void;
  setObjectTag: (objectId: string, tag: string) => void;
  setObjectParent: (objectId: string, parentId: string | null) => void;
  paintTiles: (objectId: string, cells: { c: number; r: number }[], value: number) => void;
  resizeTilemap: (objectId: string, cols: number, rows: number) => void;
  addObjectPreset: (preset: ObjectPresetId) => void;
  updateAssetMeta: (id: string, meta: Record<string, unknown>) => void;
  findOrCreateFolder: (name: string) => string;

  // ── Nimble Stüdyo ──
  studioOpen: boolean;
  studioTab: StudioTab;
  studioAssetId: string | null;
  openStudio: (tab?: StudioTab, assetId?: string | null) => void;
  closeStudio: () => void;
  applyMapToScene: (mapAssetId: string) => number;
  addCharacterToScene: (spriteId: string, mode: 'platformer' | 'topdown' | 'sprite') => void;

  createProject: (name: string, mode: ProjectMode) => void;
  saveProject: () => void;
  /** data verilmezse localStorage'daki kayıtlı proje yüklenir */
  loadProject: (data?: string) => boolean;
  exportProject: () => void;
  setScene: (sceneId: string) => void;
  setActiveObject: (id: string | null) => void;
  addObject: (name: string, parentId?: string | null) => void;
  deleteObject: (id: string) => void;
  duplicateObject: (id: string) => void;
  renameObject: (id: string, name: string) => void;
  toggleObjectActive: (id: string) => void;
  updateObjectTransform: (id: string, field: 'position' | 'rotation' | 'scale', value: unknown) => void;
  updateComponentProperty: (objectId: string, componentType: string, prop: string, value: unknown) => void;
  attachScript: (objectId: string, scriptId: string, scriptType: 'js' | 'nimble') => void;
  detachScript: (objectId: string, scriptId: string) => void;
  setEditorTab: (tab: EditorTab) => void;
  setScriptContent: (content: string) => void;
  setBlockScriptContent: (content: string) => void;
  openScript: (assetId: string) => void;
  addConsoleMessage: (type: 'log' | 'warn' | 'error', text: string) => void;
  clearConsole: () => void;
  setIsPlaying: (playing: boolean) => void;
  setShowNewProjectModal: (show: boolean) => void;
  updateSceneBackground: (color: string) => void;
  togglePanel: (panel: keyof PanelVisibility) => void;
  undo: () => void;
  redo: () => void;
  pushHistory: () => void;
  setDragMode: (mode: 'select' | 'pan' | 'zoom') => void;
  setCameraZoomDisplay: (z: number) => void;
  setBlockNodes: (nodes: Node[]) => void;
  setBlockEdges: (edges: Edge[]) => void;
  saveBlockGraphToAsset: () => void;

  createAsset: (name: string, type: AssetType, parentId: string | null, content?: string) => string;
  deleteAsset: (id: string) => void;
  renameAsset: (id: string, newName: string) => void;
  updateAssetContent: (id: string, content: string) => void;
}

export const useEditorStore = create<EditorState>((set, get) => ({
  project: null, activeObjectId: null, activeScene: null, editorTab: 'code',
  consoleMessages: [], isPlaying: false, showNewProjectModal: false,
  scriptContent: '', activeScriptId: null, activeScriptName: 'main.js',
  blockScriptContent: '',
  panelVisibility: { hierarchy: true, inspector: true, bottom: true, project: true },
  undoStack: [], redoStack: [], dragMode: 'select', cameraZoomDisplay: 100,
  activeBlockNodes: [], activeBlockEdges: [],
  activeSpriteId: null, tileBrush: 1,
  studioOpen: false, studioTab: 'character', studioAssetId: null,

  createProject: (name, mode) => {
    const project = createDefaultProject(name, mode);
    const mainJs = Object.values(project.assets).find(a => a.type === 'js');
    set({
      project, activeScene: project.scenes[0], showNewProjectModal: false,
      scriptContent: mainJs?.content ?? '', activeScriptId: mainJs?.id ?? null,
      activeScriptName: mainJs?.name ?? 'main.js',
      undoStack: [], redoStack: [], consoleMessages: [],
      activeBlockNodes: [], activeBlockEdges: [], blockScriptContent: '',
    });
  },

  saveProject: () => {
    const { project, scriptContent, activeScriptId, activeBlockNodes, activeBlockEdges } = get();
    if (!project) return;
    try {
      const toSave = structuredClone(project);
      if (activeScriptId && toSave.assets[activeScriptId]) {
        const asset = toSave.assets[activeScriptId];
        if (asset.type === 'js') {
          asset.content = scriptContent;
        } else if (asset.type === 'nimble') {
          asset.content = JSON.stringify({ nodes: activeBlockNodes, edges: activeBlockEdges });
        }
      }
      localStorage.setItem('nimble-project', JSON.stringify(toSave));
      get().addConsoleMessage('log', 'Proje kaydedildi');
    } catch { get().addConsoleMessage('error', 'Kaydetme hatası'); }
  },

  loadProject: (given?: string) => {
    try {
      const data = given ?? localStorage.getItem('nimble-project');
      if (!data) { get().addConsoleMessage('warn', 'Kayıtlı proje bulunamadı'); return false; }
      // Güvenlik: kayıtlı veri bile yapısal olarak doğrulanır (bozuk/kurcalanmış veri editörü çökertmesin)
      const project = parseProjectText(data);
      if (!project.assets) { project.assets = {}; project.rootAssetIds = []; }
      if (!project.rootAssetIds) project.rootAssetIds = Object.keys(project.assets).filter(id => !project.assets[id].parentId);
      for (const asset of Object.values(project.assets)) {
        if (!asset.content) asset.content = '';
      }
      const scene = project.scenes.find(s => s.id === project.activeSceneId) ?? project.scenes[0];
      for (const sc of project.scenes) {
        for (const obj of Object.values(sc?.objects || {})) {
          if (!obj.scriptBindings) obj.scriptBindings = [];
        }
      }
      const mainJs = Object.values(project.assets).find(a => a.type === 'js');
      set({
        project, activeScene: scene, activeObjectId: null,
        scriptContent: mainJs?.content ?? '', activeScriptId: mainJs?.id ?? null,
        activeScriptName: mainJs?.name ?? 'main.js',
        undoStack: [], redoStack: [], consoleMessages: [],
        activeBlockNodes: [], activeBlockEdges: [], blockScriptContent: '',
      });
      get().addConsoleMessage('log', `"${project.name}" yüklendi`);
      return true;
    } catch { get().addConsoleMessage('error', 'Yükleme hatası'); return false; }
  },

  exportProject: () => {
    const { project } = get();
    if (!project) return;
    const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `${project.name}.nimble`; a.click();
    URL.revokeObjectURL(url);
    get().addConsoleMessage('log', 'Dışa aktarıldı');
  },

  setScene: (sceneId) => {
    const { project } = get();
    if (!project) return;
    const scene = project.scenes.find(s => s.id === sceneId);
    if (scene) set({ activeScene: scene, activeObjectId: null });
  },

  setActiveObject: (id) => set({ activeObjectId: id }),

  addObject: (name, parentId) => {
    const { activeScene, project } = get();
    if (!activeScene || !project) return;
    get().pushHistory();
    const count = Object.values(activeScene.objects).filter(o => o.name === name).length;
    const obj = createGameObject(name, parentId ?? null, count * 40, count * 40);
    const us = { ...activeScene, objects: { ...activeScene.objects, [obj.id]: obj } };
    if (parentId && us.objects[parentId]) {
      us.objects[parentId] = { ...us.objects[parentId], children: [...us.objects[parentId].children, obj.id] };
    } else {
      us.rootObjects = [...us.rootObjects, obj.id];
    }
    set({ activeScene: us, project: { ...project, scenes: project.scenes.map(s => s.id === us.id ? us : s) }, activeObjectId: obj.id });
    get().addConsoleMessage('log', `"${name}" eklendi`);
  },

  deleteObject: (id) => {
    const { activeScene, project, activeObjectId } = get();
    if (!activeScene || !project) return;
    get().pushHistory();
    const obj = activeScene.objects[id]; if (!obj) return;
    const us = { ...activeScene }; delete us.objects[id];
    us.rootObjects = us.rootObjects.filter(r => r !== id);
    if (obj.parent && us.objects[obj.parent]) {
      us.objects[obj.parent] = { ...us.objects[obj.parent], children: us.objects[obj.parent].children.filter(c => c !== id) };
    }
    set({ activeScene: us, project: { ...project, scenes: project.scenes.map(s => s.id === us.id ? us : s) }, activeObjectId: activeObjectId === id ? null : activeObjectId });
  },

  duplicateObject: (id) => {
    const { activeScene, project } = get();
    if (!activeScene || !project) return;
    const obj = activeScene.objects[id]; if (!obj) return;
    get().pushHistory();
    // Nimble 0.2: bileşenler ve scriptlerle birlikte tam kopya
    const clone: GameObject = { ...structuredClone(obj), id: crypto.randomUUID(), name: obj.name + ' (Kopya)', children: [], parent: obj.parent };
    clone.transform.position = { x: obj.transform.position.x + 16, y: obj.transform.position.y + 16 };
    const us = { ...activeScene, objects: { ...activeScene.objects, [clone.id]: clone } };
    if (obj.parent && us.objects[obj.parent]) us.objects[obj.parent] = { ...us.objects[obj.parent], children: [...us.objects[obj.parent].children, clone.id] };
    else us.rootObjects = [...us.rootObjects, clone.id];
    set({ activeScene: us, project: { ...project, scenes: project.scenes.map(s => s.id === us.id ? us : s) }, activeObjectId: clone.id });
  },

  renameObject: (id, name) => {
    const { activeScene, project } = get();
    if (!activeScene || !project) return;
    const us = { ...activeScene, objects: { ...activeScene.objects, [id]: { ...activeScene.objects[id], name } } };
    set({ activeScene: us, project: { ...project, scenes: project.scenes.map(s => s.id === us.id ? us : s) } });
  },

  toggleObjectActive: (id) => {
    const { activeScene, project } = get();
    if (!activeScene || !project) return;
    const obj = activeScene.objects[id]; if (!obj) return;
    const us = { ...activeScene, objects: { ...activeScene.objects, [id]: { ...obj, active: !obj.active } } };
    set({ activeScene: us, project: { ...project, scenes: project.scenes.map(s => s.id === us.id ? us : s) } });
  },

  updateObjectTransform: (id, field, value) => {
    const { activeScene, project } = get();
    if (!activeScene || !project) return;
    const obj = activeScene.objects[id]; if (!obj) return;
    const us = { ...activeScene, objects: { ...activeScene.objects, [id]: { ...obj, transform: { ...obj.transform, [field]: value } } } };
    set({ activeScene: us, project: { ...project, scenes: project.scenes.map(s => s.id === us.id ? us : s) } });
  },

  updateComponentProperty: (objectId, componentType, prop, value) => {
    const { activeScene, project } = get();
    if (!activeScene || !project) return;
    const obj = activeScene.objects[objectId]; if (!obj) return;
    
    // Handle script properties (componentType = "Script:scriptId")
    if (componentType.startsWith('Script:')) {
      const scriptId = componentType.slice(7);
      const bindings = obj.scriptBindings.map(b => 
        b.scriptId !== scriptId ? b : { ...b, properties: { ...b.properties, [prop]: value } }
      );
      const us = { ...activeScene, objects: { ...activeScene.objects, [objectId]: { ...obj, scriptBindings: bindings } } };
      set({ activeScene: us, project: { ...project, scenes: project.scenes.map(s => s.id === us.id ? us : s) } });
      return;
    }
    
    const comps = obj.components.map(c => c.type !== componentType ? c
      : prop === 'enabled' ? { ...c, enabled: !!value } // bileşen aç/kapa düğmesi
      : { ...c, properties: { ...c.properties, [prop]: value } });
    const us = { ...activeScene, objects: { ...activeScene.objects, [objectId]: { ...obj, components: comps } } };
    set({ activeScene: us, project: { ...project, scenes: project.scenes.map(s => s.id === us.id ? us : s) } });
  },

  attachScript: (objectId, scriptId, scriptType) => {
    const { activeScene, project } = get();
    if (!activeScene || !project) return;
    const obj = activeScene.objects[objectId]; if (!obj) return;
    if (obj.scriptBindings.some(b => b.scriptId === scriptId)) return;
    
    // Initialize properties with defaults from asset
    const asset = project.assets[scriptId];
    const defaultProps: Record<string, unknown> = {};
    if (asset?.scriptProperties) {
      for (const prop of asset.scriptProperties) {
        defaultProps[prop.name] = prop.defaultValue;
      }
    } else if (asset?.type === 'js') {
      Object.assign(defaultProps, parseScriptPropertyValues(asset.content || ''));
    }
    
    const binding: ScriptBinding = { scriptId, scriptType, properties: defaultProps };
    const us = { ...activeScene, objects: { ...activeScene.objects, [objectId]: { ...obj, scriptBindings: [...obj.scriptBindings, binding] } } };
    set({ activeScene: us, project: { ...project, scenes: project.scenes.map(s => s.id === us.id ? us : s) } });
    get().addConsoleMessage('log', `"${asset?.name || scriptId}" → "${obj.name}" eklendi`);
  },

  detachScript: (objectId, scriptId) => {
    const { activeScene, project } = get();
    if (!activeScene || !project) return;
    const obj = activeScene.objects[objectId]; if (!obj) return;
    const us = { ...activeScene, objects: { ...activeScene.objects, [objectId]: { ...obj, scriptBindings: obj.scriptBindings.filter(b => b.scriptId !== scriptId) } } };
    set({ activeScene: us, project: { ...project, scenes: project.scenes.map(s => s.id === us.id ? us : s) } });
  },

  setEditorTab: (tab) => set({ editorTab: tab }),
  setScriptContent: (content) => set({ scriptContent: content }),
  setBlockScriptContent: (content) => set({ blockScriptContent: content }),

  openScript: (assetId) => {
    const { project, activeScriptId, activeBlockNodes, activeBlockEdges } = get();
    if (!project) return;
    if (activeScriptId) {
      const prevAsset = project.assets[activeScriptId];
      if (prevAsset?.type === 'nimble') {
        const serialized = JSON.stringify({ nodes: activeBlockNodes, edges: activeBlockEdges });
        const assets = { ...project.assets, [activeScriptId]: { ...prevAsset, content: serialized } };
        set({ project: { ...project, assets } });
      }
    }
    const asset = project.assets[assetId]; if (!asset) return;
    if (asset.type === 'js') {
      set({ activeScriptId: assetId, activeScriptName: asset.name, scriptContent: asset.content || '', editorTab: 'code' });
    } else if (asset.type === 'nimble') {
      let nodes: Node[] = [];
      let edges: Edge[] = [];
      try {
        const parsed = JSON.parse(asset.content || '{}');
        nodes = parsed.nodes || [];
        edges = parsed.edges || [];
      } catch { /* empty graph */ }
      set({ activeScriptId: assetId, activeScriptName: asset.name, activeBlockNodes: nodes, activeBlockEdges: edges, editorTab: 'block' });
    }
  },

  addConsoleMessage: (type, text) => {
    const time = new Date().toLocaleTimeString('tr-TR');
    set(s => ({ consoleMessages: [...s.consoleMessages.slice(-299), { type, text, time }] }));
  },

  clearConsole: () => set({ consoleMessages: [] }),
  setIsPlaying: (playing) => set({ isPlaying: playing }),
  setShowNewProjectModal: (show) => set({ showNewProjectModal: show }),

  updateSceneBackground: (color) => {
    const { activeScene, project } = get();
    if (!activeScene || !project) return;
    const us = { ...activeScene, backgroundColor: color };
    set({ activeScene: us, project: { ...project, scenes: project.scenes.map(s => s.id === us.id ? us : s) } });
  },

  togglePanel: (panel) => set(s => ({ panelVisibility: { ...s.panelVisibility, [panel]: !s.panelVisibility[panel] } })),

  pushHistory: () => {
    const { activeScene } = get(); if (!activeScene) return;
    set(s => ({ undoStack: [...s.undoStack.slice(-49), { scene: activeScene, objects: structuredClone(activeScene.objects), rootObjects: [...activeScene.rootObjects] }], redoStack: [] }));
  },

  undo: () => {
    const { undoStack, activeScene, project } = get();
    if (!undoStack.length || !activeScene || !project) return;
    const entry = undoStack[undoStack.length - 1];
    const cur = { scene: activeScene, objects: structuredClone(activeScene.objects), rootObjects: [...activeScene.rootObjects] };
    const us = { ...activeScene, objects: entry.objects, rootObjects: entry.rootObjects };
    set({ undoStack: undoStack.slice(0, -1), redoStack: [...get().redoStack, cur], activeScene: us, project: { ...project, scenes: project.scenes.map(s => s.id === us.id ? us : s) } });
  },

  redo: () => {
    const { redoStack, activeScene, project } = get();
    if (!redoStack.length || !activeScene || !project) return;
    const entry = redoStack[redoStack.length - 1];
    const cur = { scene: activeScene, objects: structuredClone(activeScene.objects), rootObjects: [...activeScene.rootObjects] };
    const us = { ...activeScene, objects: entry.objects, rootObjects: entry.rootObjects };
    set({ redoStack: redoStack.slice(0, -1), undoStack: [...get().undoStack, cur], activeScene: us, project: { ...project, scenes: project.scenes.map(s => s.id === us.id ? us : s) } });
  },

  setDragMode: (mode) => set({ dragMode: mode }),
  setCameraZoomDisplay: (z) => set({ cameraZoomDisplay: Math.round(z * 100) }),

  setBlockNodes: (nodes) => set({ activeBlockNodes: nodes }),
  setBlockEdges: (edges) => set({ activeBlockEdges: edges }),

  saveBlockGraphToAsset: () => {
    const { project, activeScriptId, activeBlockNodes, activeBlockEdges } = get();
    if (!project || !activeScriptId) return;
    const asset = project.assets[activeScriptId];
    if (!asset || asset.type !== 'nimble') return;
    const content = JSON.stringify({ nodes: activeBlockNodes, edges: activeBlockEdges });
    const assets = { ...project.assets, [activeScriptId]: { ...asset, content } };
    set({ project: { ...project, assets } });
  },

  createAsset: (name, type, parentId, content) => {
    const { project } = get(); if (!project) return '';
    const id = crypto.randomUUID();
    const asset: AssetFolder = { id, name, type, parentId, children: [], content: content || '', createdAt: new Date().toISOString() };
    const assets = { ...project.assets, [id]: asset };
    const rootIds = [...project.rootAssetIds];
    if (parentId && assets[parentId]) {
      assets[parentId] = { ...assets[parentId], children: [...assets[parentId].children, id] };
    } else {
      rootIds.push(id);
    }
    set({ project: { ...project, assets, rootAssetIds: rootIds } });
    get().addConsoleMessage('log', `"${name}" oluşturuldu`);
    return id;
  },

  deleteAsset: (id) => {
    const { project } = get(); if (!project) return;
    const asset = project.assets[id]; if (!asset) return;
    const assets = { ...project.assets };
    const deletedIds = new Set<string>();
    const deleteRecursive = (aid: string) => {
      const a = assets[aid]; if (!a) return;
      a.children.forEach(deleteRecursive);
      deletedIds.add(aid);
      delete assets[aid];
    };
    deleteRecursive(id);
    if (asset.parentId && assets[asset.parentId]) {
      assets[asset.parentId] = { ...assets[asset.parentId], children: assets[asset.parentId].children.filter(c => c !== id) };
    }
    const rootIds = project.rootAssetIds.filter(rid => !deletedIds.has(rid));
    const scenes = project.scenes.map(scene => {
      const updated = { ...scene.objects };
      for (const obj of Object.values(updated)) {
        if (obj.scriptBindings.some(b => deletedIds.has(b.scriptId))) {
          updated[obj.id] = { ...obj, scriptBindings: obj.scriptBindings.filter(b => !deletedIds.has(b.scriptId)) };
        }
      }
      return { ...scene, objects: updated };
    });
    set({ project: { ...project, assets, rootAssetIds: rootIds, scenes } });
    get().addConsoleMessage('log', `"${asset.name}" silindi`);
  },

  renameAsset: (id, newName) => {
    const { project } = get(); if (!project) return;
    const assets = { ...project.assets, [id]: { ...project.assets[id], name: newName } };
    set({ project: { ...project, assets } });
  },

  updateAssetContent: (id, content) => {
    const { project } = get(); if (!project) return;
    const assets = { ...project.assets, [id]: { ...project.assets[id], content } };
    set({ project: { ...project, assets } });
  },

  // ══════════════════════════════════════════
  //  Nimble 0.2 eylemleri
  // ══════════════════════════════════════════

  setTileBrush: (v) => set({ tileBrush: Math.max(0, Math.floor(v)) }),

  openSprite: (assetId) => {
    // Serbest çizimle yapılmış (PNG) sprite'lar Stüdyo'nun çizim bölümünde açılır
    const asset = assetId ? get().project?.assets[assetId] : undefined;
    if (asset && parseSpriteContent(asset.content)?.kind === 'image') { get().openStudio('paint', assetId); return; }
    set({ activeSpriteId: assetId, editorTab: 'pixel' });
  },

  createProjectFromTemplate: (template) => {
    const project = createTemplateProject(template);
    const mainJs = Object.values(project.assets).find(a => a.type === 'js' && a.name === 'main.js') ?? Object.values(project.assets).find(a => a.type === 'js');
    set({
      project, activeScene: project.scenes.find(s => s.id === project.activeSceneId) ?? project.scenes[0], showNewProjectModal: false,
      scriptContent: mainJs?.content ?? '', activeScriptId: mainJs?.id ?? null, activeScriptName: mainJs?.name ?? 'main.js',
      undoStack: [], redoStack: [], consoleMessages: [], activeObjectId: null,
      activeBlockNodes: [], activeBlockEdges: [], blockScriptContent: '', activeSpriteId: null,
    });
    get().addConsoleMessage('log', `"${project.name}" şablonu oluşturuldu — ▶ Çalıştır ile oynayın`);
  },

  importProjectJson: (json) => {
    try {
      // Güvenlik: boyut sınırı, prototip kirletme koruması, şema doğrulaması ve kod uyarısı
      const parsed = parseProjectText(json);
      if (!confirmForeignProject(parsed)) return false;
      localStorage.setItem('nimble-project', JSON.stringify(parsed));
      return get().loadProject();
    } catch (err) {
      get().addConsoleMessage('error', err instanceof ValidationError ? `Proje açılamadı: ${err.message}` : 'Geçersiz .nimble dosyası');
      if (err instanceof ValidationError && typeof window !== 'undefined') window.alert(`Proje açılamadı: ${err.message}`);
      return false;
    }
  },

  addScene: (name) => {
    const { project } = get(); if (!project) return;
    const scene = createDefaultScene(name || `Sahne ${project.scenes.length + 1}`);
    scene.settings = { ...(get().activeScene?.settings || {}) };
    set({ project: { ...project, scenes: [...project.scenes, scene], activeSceneId: scene.id }, activeScene: scene, activeObjectId: null, undoStack: [], redoStack: [] });
    get().addConsoleMessage('log', `"${scene.name}" sahnesi eklendi`);
  },

  duplicateScene: (sceneId) => {
    const { project } = get(); if (!project) return;
    const src = project.scenes.find(s => s.id === sceneId); if (!src) return;
    const copy: Scene = { ...structuredClone(src), id: crypto.randomUUID(), name: src.name + ' (Kopya)' };
    set({ project: { ...project, scenes: [...project.scenes, copy], activeSceneId: copy.id }, activeScene: copy, activeObjectId: null });
  },

  renameScene: (sceneId, name) => {
    const { project, activeScene } = get(); if (!project) return;
    const scenes = project.scenes.map(s => s.id === sceneId ? { ...s, name } : s);
    set({ project: { ...project, scenes }, activeScene: activeScene?.id === sceneId ? scenes.find(s => s.id === sceneId)! : activeScene });
  },

  deleteScene: (sceneId) => {
    const { project, activeScene } = get(); if (!project || project.scenes.length <= 1) return;
    const scenes = project.scenes.filter(s => s.id !== sceneId);
    const next = activeScene?.id === sceneId ? scenes[0] : activeScene!;
    set({ project: { ...project, scenes, activeSceneId: next.id }, activeScene: next, activeObjectId: null });
  },

  updateSceneSettings: (patch) => {
    const { activeScene, project } = get();
    if (!activeScene || !project) return;
    const us = { ...activeScene, settings: { ...(activeScene.settings || {}), ...patch } };
    set({ activeScene: us, project: { ...project, scenes: project.scenes.map(s => s.id === us.id ? us : s) } });
  },

  addComponent: (objectId, type) => {
    const { activeScene, project } = get();
    if (!activeScene || !project) return;
    const obj = activeScene.objects[objectId]; if (!obj || obj.components.some(c => c.type === type)) return;
    const def = DEFAULT_COMPONENTS[type]; if (!def) return;
    get().pushHistory();
    const c = structuredClone(def);
    if (type === 'Tilemap') {
      const tm = readTilemap(c.properties);
      c.properties.data = new Array(tm.cols * tm.rows).fill(0);
    }
    const us = { ...activeScene, objects: { ...activeScene.objects, [objectId]: { ...obj, components: [...obj.components, c] } } };
    set({ activeScene: us, project: { ...project, scenes: project.scenes.map(s => s.id === us.id ? us : s) } });
  },

  removeComponent: (objectId, type) => {
    const { activeScene, project } = get();
    if (!activeScene || !project) return;
    const obj = activeScene.objects[objectId]; if (!obj) return;
    get().pushHistory();
    const us = { ...activeScene, objects: { ...activeScene.objects, [objectId]: { ...obj, components: obj.components.filter(c => c.type !== type) } } };
    set({ activeScene: us, project: { ...project, scenes: project.scenes.map(s => s.id === us.id ? us : s) } });
  },

  setObjectTag: (objectId, tag) => {
    const { activeScene, project } = get();
    if (!activeScene || !project) return;
    const obj = activeScene.objects[objectId]; if (!obj) return;
    const us = { ...activeScene, objects: { ...activeScene.objects, [objectId]: { ...obj, tag } } };
    set({ activeScene: us, project: { ...project, scenes: project.scenes.map(s => s.id === us.id ? us : s) } });
  },

  setObjectParent: (objectId, parentId) => {
    const { activeScene, project } = get();
    if (!activeScene || !project || objectId === parentId) return;
    const obj = activeScene.objects[objectId]; if (!obj) return;
    let p = parentId ? activeScene.objects[parentId] : undefined;
    while (p) { if (p.id === objectId) return; p = p.parent ? activeScene.objects[p.parent] : undefined; }
    get().pushHistory();
    const objects = { ...activeScene.objects };
    if (obj.parent && objects[obj.parent]) objects[obj.parent] = { ...objects[obj.parent], children: objects[obj.parent].children.filter(c => c !== objectId) };
    let rootObjects = activeScene.rootObjects.filter(r => r !== objectId);
    if (parentId && objects[parentId]) objects[parentId] = { ...objects[parentId], children: [...objects[parentId].children, objectId] };
    else rootObjects = [...rootObjects, objectId];
    objects[objectId] = { ...obj, parent: parentId && objects[parentId] ? parentId : null };
    const us = { ...activeScene, objects, rootObjects };
    set({ activeScene: us, project: { ...project, scenes: project.scenes.map(s => s.id === us.id ? us : s) } });
  },

  paintTiles: (objectId, cells, value) => {
    const { activeScene, project } = get();
    if (!activeScene || !project || !cells.length) return;
    const obj = activeScene.objects[objectId]; if (!obj) return;
    const comps = obj.components.map(c => {
      if (c.type !== 'Tilemap') return c;
      const tm = readTilemap(c.properties);
      const data = tm.data.length === tm.cols * tm.rows ? [...tm.data] : Array.from({ length: tm.cols * tm.rows }, (_, i) => tm.data[i] || 0);
      for (const { c: cc, r } of cells) if (cc >= 0 && r >= 0 && cc < tm.cols && r < tm.rows) data[r * tm.cols + cc] = value;
      return { ...c, properties: { ...c.properties, data } };
    });
    const us = { ...activeScene, objects: { ...activeScene.objects, [objectId]: { ...obj, components: comps } } };
    set({ activeScene: us, project: { ...project, scenes: project.scenes.map(s => s.id === us.id ? us : s) } });
  },

  resizeTilemap: (objectId, cols, rows) => {
    const { activeScene, project } = get();
    if (!activeScene || !project) return;
    const obj = activeScene.objects[objectId]; if (!obj) return;
    get().pushHistory();
    const comps = obj.components.map(c => {
      if (c.type !== 'Tilemap') return c;
      const tm = readTilemap(c.properties);
      const nc = Math.max(1, Math.min(512, Math.floor(cols))), nr = Math.max(1, Math.min(512, Math.floor(rows)));
      return { ...c, properties: { ...c.properties, cols: nc, rows: nr, data: resizeTileData(tm.data, tm.cols, tm.rows, nc, nr) } };
    });
    const us = { ...activeScene, objects: { ...activeScene.objects, [objectId]: { ...obj, components: comps } } };
    set({ activeScene: us, project: { ...project, scenes: project.scenes.map(s => s.id === us.id ? us : s) } });
  },

  addObjectPreset: (preset) => {
    const { activeScene, project } = get();
    if (!activeScene || !project) return;
    get().pushHistory();
    const cam = activeScene.cameraPosition;
    const obj = createObjectPreset(preset, Math.round(cam.x), Math.round(cam.y));
    const scriptName = PRESET_SCRIPTS[preset];
    const scriptAsset = scriptName ? Object.values(project.assets).find(a => a.type === 'js' && a.name === scriptName) : undefined;
    if (scriptAsset) obj.scriptBindings.push({ scriptId: scriptAsset.id, scriptType: 'js', properties: parseScriptPropertyValues(scriptAsset.content || '') });
    const us = { ...activeScene, objects: { ...activeScene.objects, [obj.id]: obj }, rootObjects: [...activeScene.rootObjects, obj.id] };
    set({ activeScene: us, project: { ...project, scenes: project.scenes.map(s => s.id === us.id ? us : s) }, activeObjectId: obj.id });
    get().addConsoleMessage('log', `"${obj.name}" eklendi`);
  },

  updateAssetMeta: (id, meta) => {
    const { project } = get(); if (!project || !project.assets[id]) return;
    const assets = { ...project.assets, [id]: { ...project.assets[id], meta: { ...(project.assets[id].meta || {}), ...meta } } };
    set({ project: { ...project, assets } });
  },

  findOrCreateFolder: (name) => {
    const { project } = get(); if (!project) return '';
    const existing = Object.values(project.assets).find(a => a.type === 'folder' && a.name === name && !a.parentId);
    if (existing) return existing.id;
    return get().createAsset(name, 'folder', null);
  },

  // ══════════════════════════════════════════
  //  Nimble Stüdyo
  // ══════════════════════════════════════════

  openStudio: (tab, assetId) => set(s => ({
    studioOpen: true,
    studioTab: tab ?? s.studioTab,
    studioAssetId: assetId !== undefined ? assetId : s.studioAssetId,
    ...(tab === 'pixel' && assetId ? { activeSpriteId: assetId } : {}),
    isPlaying: false,
  })),

  closeStudio: () => set({ studioOpen: false }),

  applyMapToScene: (mapAssetId) => {
    const st = get();
    const asset = st.project?.assets[mapAssetId];
    const map = parseMapContent(asset?.content);
    if (!st.project || !st.activeScene || !asset || !map) return 0;
    st.pushHistory();

    const ensureSprite = (name: string, data: unknown) => {
      const found = Object.values(get().project!.assets).find(a => a.type === 'sprite' && a.name === name);
      if (found) return found.id;
      return get().createAsset(name, 'sprite', get().findOrCreateFolder('Sprites'), JSON.stringify(data));
    };
    const ensureScript = (name: string, source: string) => {
      const found = Object.values(get().project!.assets).find(a => a.type === 'js' && a.name === name);
      if (found) return { id: found.id, content: found.content || '' };
      const id = get().createAsset(name, 'js', get().findOrCreateFolder('Hazır Kodlar'), source || LIBRARY_SCRIPTS[name] || '');
      return { id, content: source };
    };
    const scenes = st.project.scenes;
    const idx = scenes.findIndex(s => s.id === st.activeScene!.id);
    const nextScene = scenes[idx + 1]?.name ?? st.activeScene.name;
    const remaining = Object.values(st.activeScene.objects).filter(o => !isFromMap(o, mapAssetId));
    const hasCamera = remaining.some(o => o.components.some(c => c.type === 'Camera2D'));

    const objs = buildMapObjects({ map, mapId: mapAssetId, mapName: asset.name.replace(/\.[^.]+$/, ''), nextScene, ensureSprite, ensureScript, hasCamera });

    // createAsset proje nesnesini değiştirdi: güncel durumu yeniden oku
    const { project, activeScene } = get();
    if (!project || !activeScene) return 0;
    const removed = new Set(Object.values(activeScene.objects).filter(o => isFromMap(o, mapAssetId)).map(o => o.id));
    const objects = Object.fromEntries(Object.entries(activeScene.objects).filter(([id]) => !removed.has(id)));
    for (const o of objs) objects[o.id] = o;
    const rootObjects = [...objs.filter(o => o.components.some(c => c.type === 'Tilemap')).map(o => o.id), ...activeScene.rootObjects.filter(id => !removed.has(id)), ...objs.filter(o => !o.components.some(c => c.type === 'Tilemap')).map(o => o.id)];
    let us: Scene = { ...activeScene, objects, rootObjects };
    if (map.kind === 'topdown') us = { ...us, settings: { ...(us.settings || {}), gravity: 0, ySort: true } };
    set({ activeScene: us, project: { ...project, scenes: project.scenes.map(s => s.id === us.id ? us : s) }, activeObjectId: null });
    get().addConsoleMessage('log', `"${asset.name}" sahneye uygulandı — ${objs.length} nesne. ▶ Çalıştır ile oynayın`);
    return objs.length;
  },

  addCharacterToScene: (spriteId, mode) => {
    const { project, activeScene } = get();
    if (!project || !activeScene) return;
    const sprite = project.assets[spriteId];
    get().addObjectPreset(mode === 'topdown' ? 'topdown-player' : mode === 'platformer' ? 'platformer-player' : 'text');
    const st = get();
    const id = st.activeObjectId;
    const obj = id ? st.activeScene?.objects[id] : undefined;
    if (!obj || !st.activeScene || !st.project) return;
    const comps = obj.components
      .filter(c => !(mode === 'sprite' && c.type === 'Text'))
      .map(c => {
        if (c.type === 'SpriteRenderer') return { ...c, enabled: true, properties: { ...c.properties, spriteId, frame: 0, sortingOrder: 5 } };
        if (c.type === 'AnimationPlayer') return { ...c, properties: { ...c.properties, clips: structuredClone(CHARACTER_CLIPS), currentClip: 'idle', playing: true } };
        if (c.type === 'BoxCollider' && mode === 'platformer') return { ...c, properties: { ...c.properties, size: { x: 0.5, y: 0.8 }, offset: { x: 0, y: 1.5 } } };
        if (c.type === 'BoxCollider' && mode === 'topdown') return { ...c, properties: { ...c.properties, size: { x: 0.5, y: 0.35 }, offset: { x: 0, y: 5 } } };
        return c;
      });
    const updated = { ...obj, name: mode === 'sprite' ? (sprite?.name || obj.name) : obj.name, components: comps, transform: { ...obj.transform, scale: { x: 1, y: 1 } } };
    const us = { ...st.activeScene, objects: { ...st.activeScene.objects, [obj.id]: updated } };
    set({ activeScene: us, project: { ...st.project, scenes: st.project.scenes.map(s => s.id === us.id ? us : s) } });
  },
}));
