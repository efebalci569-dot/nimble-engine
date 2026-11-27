'use client';

import { useState, useRef, useEffect } from 'react';
import { useEditorStore } from '@/lib/store/editor-store';
import type { AssetFolder, AssetType } from '@/lib/engine/types';
import { createPixelSprite, imageDataToPixelSprite, parseSpriteContent, pixelSpriteToDataURL } from '@/lib/engine/assets';

/** Nimble 0.2: PNG → piksel sprite, ses dosyası → audio asset */
function importFiles(files: FileList | null, folderFor: (name: string) => string, create: (name: string, type: AssetType, parent: string | null, content: string) => string) {
  if (!files) return;
  for (const file of Array.from(files)) {
    const base = file.name.replace(/\.[^.]+$/, '');
    if (file.type.startsWith('image/')) {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = img.width; c.height = img.height;
        const cx = c.getContext('2d')!;
        cx.drawImage(img, 0, 0);
        const frame = img.width > img.height && img.width % img.height === 0 ? img.height : img.width;
        const fh = img.height > img.width && img.height % img.width === 0 ? img.width : img.height;
        const sprite = imageDataToPixelSprite(cx.getImageData(0, 0, img.width, img.height), Math.min(frame, 256), Math.min(fh, 256));
        create(base, 'sprite', folderFor('Sprites'), JSON.stringify(sprite));
        URL.revokeObjectURL(url);
      };
      img.src = url;
    } else if (file.type.startsWith('audio/')) {
      const reader = new FileReader();
      reader.onload = () => create(base, 'audio', folderFor('Sesler'), String(reader.result));
      reader.readAsDataURL(file);
    } else if (file.name.endsWith('.js')) {
      file.text().then(t => create(file.name, 'js', folderFor('Scripts'), t));
    }
  }
}

function SpriteThumb({ asset }: { asset: AssetFolder }) {
  const parsed = parseSpriteContent(asset.content);
  if (!parsed) return null;
  const src = parsed.kind === 'pixel' ? pixelSpriteToDataURL(parsed.data, 0, 2) : parsed.src;
  return <img src={src} alt="" className="w-10 h-10 object-contain" style={{ imageRendering: 'pixelated' }} />;
}

const FILE_ICONS: Record<string, { icon: string; color: string; ext?: string }> = {
  folder: { icon: '📁', color: '#f59e0b' },
  js: { icon: 'JS', color: '#f59e0b', ext: '.js' },
  nimble: { icon: 'NB', color: '#7c3aed', ext: '.nimble' },
  sprite: { icon: '🖼', color: '#22c55e' },
  scene: { icon: '🎬', color: '#3b82f6' },
  sound: { icon: 'SFX', color: '#22c55e' },
  audio: { icon: '♪', color: '#8a4fd1' },
  map: { icon: 'MAP', color: '#7ccf5a' },
};

interface ContextMenu { x: number; y: number; type: 'file' | 'folder' | 'empty'; targetId?: string; }

export default function FileExplorer() {
  const { project, openScript, createAsset, deleteAsset, renameAsset, openSprite, setEditorTab, findOrCreateFolder, openStudio, applyMapToScene } = useEditorStore();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(new Set());
  const [contextMenu, setContextMenu] = useState<ContextMenu | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const renameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (renamingId && renameRef.current) {
      requestAnimationFrame(() => {
        renameRef.current?.focus();
        renameRef.current?.select();
      });
    }
  }, [renamingId]);

  useEffect(() => {
    const handler = () => setContextMenu(null);
    document.addEventListener('click', handler);
    return () => document.removeEventListener('click', handler);
  }, []);

  if (!project) return <div className="flex items-center justify-center h-full text-text-muted text-[11px]">Proje yok</div>;

  const toggleFolder = (id: string) => {
    setExpandedFolders(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const handleContextMenu = (e: React.MouseEvent, type: 'file' | 'folder' | 'empty', targetId?: string) => {
    e.preventDefault();
    e.stopPropagation();
    setContextMenu({ x: e.clientX, y: e.clientY, type, targetId });
  };

  const handleDoubleClick = (asset: AssetFolder) => {
    if (asset.type === 'folder') {
      setCurrentFolderId(asset.id);
    } else if (asset.type === 'js' || asset.type === 'nimble') {
      openScript(asset.id);
    } else if (asset.type === 'sprite') {
      openSprite(asset.id);
    } else if (asset.type === 'sound' || asset.type === 'audio') {
      setEditorTab('sound');
    } else if (asset.type === 'map') {
      openStudio('map', asset.id);
    }
  };

  const startRename = (id: string, currentName: string) => {
    setRenamingId(id);
    setRenameValue(currentName);
    setContextMenu(null);
  };

  const commitRename = () => {
    if (renamingId && renameValue.trim()) {
      renameAsset(renamingId, renameValue.trim());
    }
    setRenamingId(null);
  };

  const handleNewFile = (type: AssetType, parentId: string | null) => {
    const defaultName = type === 'folder' ? 'Yeni Klasör' : type === 'js' ? 'YeniScript.js' : type === 'nimble' ? 'YeniBlok.nimble' : type === 'sprite' ? 'YeniSprite' : 'YeniSahne.scene';
    const id = type === 'sprite'
      ? createAsset(defaultName, type, parentId, JSON.stringify(createPixelSprite(16, 16)))
      : createAsset(defaultName, type, parentId);
    if (id) {
      startRename(id, defaultName);
      if (type === 'folder' && parentId) setExpandedFolders(prev => new Set([...prev, parentId]));
    }
    setContextMenu(null);
  };

  const getBreadcrumbs = (): { id: string | null; name: string }[] => {
    const crumbs: { id: string | null; name: string }[] = [{ id: null, name: 'Proje' }];
    let current = currentFolderId;
    while (current) {
      const asset = project.assets[current];
      if (!asset) break;
      crumbs.splice(1, 0, { id: asset.id, name: asset.name });
      current = asset.parentId;
    }
    return crumbs;
  };

  const getCurrentChildren = (): AssetFolder[] => {
    if (!currentFolderId) {
      return project.rootAssetIds.map(id => project.assets[id]).filter(Boolean) as AssetFolder[];
    }
    const folder = project.assets[currentFolderId];
    if (!folder) return [];
    return folder.children.map(id => project.assets[id]).filter(Boolean) as AssetFolder[];
  };

  const renderTreeItem = (asset: AssetFolder, depth: number) => {
    const isFolder = asset.type === 'folder';
    const isExpanded = expandedFolders.has(asset.id);
    const isSelected = selectedId === asset.id;
    const iconInfo = FILE_ICONS[asset.type] || FILE_ICONS.folder;

    return (
      <div key={asset.id}>
        <div
          className={`flex items-center h-7 px-1 cursor-pointer group transition-colors ${
            isSelected ? 'bg-selection' : 'hover:bg-surface-hover'
          }`}
          style={{ paddingLeft: `${depth * 16 + 4}px` }}
          onClick={() => setSelectedId(asset.id)}
          onDoubleClick={() => handleDoubleClick(asset)}
          onContextMenu={(e) => handleContextMenu(e, isFolder ? 'folder' : 'file', asset.id)}
        >
          {isFolder ? (
            <button
              className="w-4 h-4 flex items-center justify-center text-[9px] text-text-muted flex-shrink-0 cursor-pointer"
              onClick={(e) => { e.stopPropagation(); toggleFolder(asset.id); }}
            >
              {isExpanded ? '▾' : '▸'}
            </button>
          ) : <span className="w-4" />}

          <span className="text-[10px] mr-1.5 flex-shrink-0" style={{ color: iconInfo.color, fontFamily: 'monospace', fontWeight: 600, fontSize: '9px' }}>
            {iconInfo.icon}
          </span>

          {renamingId === asset.id ? (
            <input
              ref={renameRef}
              value={renameValue}
              onChange={e => setRenameValue(e.target.value)}
              onBlur={commitRename}
              onKeyDown={e => { if (e.key === 'Enter') commitRename(); if (e.key === 'Escape') setRenamingId(null); }}
              className="flex-1 h-5 px-1 bg-input border border-accent rounded text-[11px] text-text-primary outline-none"
              onClick={e => e.stopPropagation()}
            />
          ) : (
            <span className="flex-1 text-[11px] text-text-primary truncate">{asset.name}</span>
          )}
        </div>
        {isFolder && isExpanded && asset.children.map(childId => {
          const child = project.assets[childId];
          return child ? renderTreeItem(child, depth + 1) : null;
        })}
      </div>
    );
  };

  const currentParent = currentFolderId;

  return (
    <div className="flex flex-col h-full bg-panel relative"
      onDragOver={e => { if (e.dataTransfer.types.includes('Files')) e.preventDefault(); }}
      onDrop={e => { if (e.dataTransfer.files.length) { e.preventDefault(); importFiles(e.dataTransfer.files, findOrCreateFolder, createAsset); } }}>
      <div className="h-8 flex items-center justify-between px-3 border-b border-border flex-shrink-0">
        <span className="text-[11px] font-medium text-text-secondary">Proje</span>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setViewMode('grid')}
            className={`w-5 h-5 flex items-center justify-center rounded text-[10px] cursor-pointer ${viewMode === 'grid' ? 'bg-surface-hover text-text-primary' : 'text-text-muted'}`}
          >
            ▦
          </button>
          <button
            onClick={() => setViewMode('list')}
            className={`w-5 h-5 flex items-center justify-center rounded text-[10px] cursor-pointer ${viewMode === 'list' ? 'bg-surface-hover text-text-primary' : 'text-text-muted'}`}
          >
            ☰
          </button>
        </div>
      </div>

      {viewMode === 'grid' && (
        <div className="h-7 flex items-center gap-0.5 px-2 border-b border-border flex-shrink-0 overflow-x-auto">
          {getBreadcrumbs().map((crumb, i) => (
            <div key={i} className="flex items-center gap-0.5 flex-shrink-0">
              {i > 0 && <span className="text-[9px] text-text-muted">/</span>}
              <button
                onClick={() => setCurrentFolderId(crumb.id)}
                className={`text-[10px] px-1.5 py-0.5 rounded cursor-pointer ${
                  crumb.id === currentFolderId ? 'text-text-primary bg-surface-hover' : 'text-text-muted hover:text-text-secondary hover:bg-surface-hover'
                }`}
              >
                {crumb.name}
              </button>
            </div>
          ))}
        </div>
      )}

      {viewMode === 'list' ? (
        <div className="flex-1 overflow-y-auto py-1" onContextMenu={(e) => handleContextMenu(e, 'empty')}>
          {project.rootAssetIds.map(id => project.assets[id]).filter(Boolean).map(asset => renderTreeItem(asset as AssetFolder, 0))}
        </div>
      ) : (
        <div
          className="flex-1 overflow-y-auto p-2 grid grid-cols-4 gap-2 content-start"
          onContextMenu={(e) => handleContextMenu(e, 'empty')}
        >
          {getCurrentChildren().map(asset => {
            const iconInfo = FILE_ICONS[asset.type] || FILE_ICONS.folder;
            const isSelected = selectedId === asset.id;
            return (
              <div
                key={asset.id}
                className={`flex flex-col items-center gap-1 p-2 rounded cursor-pointer transition-colors ${
                  isSelected ? 'bg-selection' : 'hover:bg-surface-hover'
                }`}
                onClick={() => setSelectedId(asset.id)}
                onDoubleClick={() => handleDoubleClick(asset)}
                onContextMenu={(e) => handleContextMenu(e, asset.type === 'folder' ? 'folder' : 'file', asset.id)}
              >
                <div
                  className="w-12 h-12 rounded flex items-center justify-center text-lg font-bold border border-border/50"
                  style={{ background: iconInfo.color + '15', color: iconInfo.color }}
                >
                  {asset.type === 'sprite' && asset.content ? <SpriteThumb asset={asset} /> : asset.type === 'folder' ? '📁' : asset.type === 'js' ? '{ }' : asset.type === 'nimble' ? '⊡' : asset.type === 'scene' ? '🎬' : asset.type === 'sound' ? 'SFX' : asset.type === 'audio' ? '♪' : asset.type === 'map' ? '▦' : '🖼'}
                </div>
                {renamingId === asset.id ? (
                  <input
                    ref={renameRef}
                    value={renameValue}
                    onChange={e => setRenameValue(e.target.value)}
                    onBlur={commitRename}
                    onKeyDown={e => { if (e.key === 'Enter') commitRename(); if (e.key === 'Escape') setRenamingId(null); }}
                    className="w-full h-5 px-1 bg-input border border-accent rounded text-[10px] text-text-primary outline-none text-center"
                    onClick={e => e.stopPropagation()}
                  />
                ) : (
                  <span className="text-[9px] text-text-secondary text-center w-full truncate">{asset.name}</span>
                )}
              </div>
            );
          })}
          {getCurrentChildren().length === 0 && (
            <div className="col-span-4 flex items-center justify-center h-20 text-text-muted text-[11px]">
              Bu klasör boş
            </div>
          )}
        </div>
      )}

      <div className="h-7 flex items-center justify-between px-2 border-t border-border flex-shrink-0">
        <div className="flex gap-1">
          <button
            onClick={() => handleNewFile('js', currentParent)}
            className="h-5 px-1.5 rounded text-[9px] bg-surface hover:bg-surface-hover text-text-muted cursor-pointer"
            title="JavaScript dosyası"
          >
            + JS
          </button>
          <button
            onClick={() => handleNewFile('nimble', currentParent)}
            className="h-5 px-1.5 rounded text-[9px] bg-surface hover:bg-surface-hover text-text-muted cursor-pointer"
            title="Blok dosyası"
          >
            + NB
          </button>
          <button
            onClick={() => handleNewFile('folder', currentParent)}
            className="h-5 px-1.5 rounded text-[9px] bg-surface hover:bg-surface-hover text-text-muted cursor-pointer"
            title="Klasör"
          >
            + 📁
          </button>
          <button
            onClick={() => handleNewFile('sprite', currentParent)}
            className="h-5 px-1.5 rounded text-[9px] bg-surface hover:bg-surface-hover text-text-muted cursor-pointer"
            title="Sprite"
          >
            + 🖼
          </button>
          <label className="h-5 px-1.5 rounded text-[9px] bg-surface hover:bg-surface-hover text-text-muted cursor-pointer flex items-center" title="PNG, ses veya JS dosyası içe aktar">
            ⇪ İçe Aktar
            <input type="file" multiple accept="image/*,audio/*,.js" className="hidden"
              onChange={e => { importFiles(e.target.files, findOrCreateFolder, createAsset); e.target.value = ''; }} />
          </label>
        </div>
        {selectedId && (
          <button
            onClick={() => { deleteAsset(selectedId); setSelectedId(null); }}
            className="h-5 px-1.5 rounded text-[9px] text-error/70 hover:bg-error/10 cursor-pointer"
          >
            Sil
          </button>
        )}
      </div>

      {contextMenu && (
        <div
          className="fixed z-50 bg-panel border border-border rounded shadow-xl py-1 min-w-[160px]"
          style={{ left: contextMenu.x, top: contextMenu.y }}
          onClick={(e) => e.stopPropagation()}
        >
          {contextMenu.type === 'empty' ? (
            <>
              <MenuItem label="JavaScript Dosyası" onClick={() => handleNewFile('js', currentParent)} />
              <MenuItem label="Blok Dosyası (.nimble)" onClick={() => handleNewFile('nimble', currentParent)} />
              <MenuItem label="Klasör" onClick={() => handleNewFile('folder', currentParent)} />
              <MenuItem label="Sprite" onClick={() => handleNewFile('sprite', currentParent)} />
              <MenuItem label="Sahne" onClick={() => handleNewFile('scene', currentParent)} />
            </>
          ) : (
            <>
              <MenuItem label="Yeniden Adlandır" onClick={() => { if (contextMenu.targetId) startRename(contextMenu.targetId, project.assets[contextMenu.targetId]?.name || ''); }} />
              {contextMenu.targetId && project.assets[contextMenu.targetId]?.type === 'map' && (
                <>
                  <MenuItem label="Stüdyo'da düzenle" onClick={() => { openStudio('map', contextMenu.targetId!); setContextMenu(null); }} />
                  <MenuItem label="Aktif sahneye uygula" onClick={() => { applyMapToScene(contextMenu.targetId!); setContextMenu(null); }} />
                </>
              )}
              {contextMenu.targetId && project.assets[contextMenu.targetId]?.type === 'sprite' && (
                <MenuItem label="Stüdyo'da düzenle" onClick={() => { openSprite(contextMenu.targetId!); if (!useEditorStore.getState().studioOpen) openStudio('pixel', contextMenu.targetId!); setContextMenu(null); }} />
              )}
              <MenuItem label="Sil" danger onClick={() => { if (contextMenu.targetId) { deleteAsset(contextMenu.targetId); setSelectedId(null); } }} />
              {contextMenu.targetId && project.assets[contextMenu.targetId]?.type === 'folder' && (
                <>
                  <div className="h-px bg-border my-1 mx-2" />
                  <MenuItem label="Yeni JS Dosyası" onClick={() => handleNewFile('js', contextMenu.targetId || null)} />
                  <MenuItem label="Yeni Blok Dosyası" onClick={() => handleNewFile('nimble', contextMenu.targetId || null)} />
                  <MenuItem label="Yeni Klasör" onClick={() => handleNewFile('folder', contextMenu.targetId || null)} />
                </>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

function MenuItem({ label, onClick, danger }: { label: string; onClick: () => void; danger?: boolean }) {
  return (
    <button
      className={`w-full text-left px-3 py-1.5 text-[11px] cursor-pointer ${
        danger ? 'text-error hover:bg-error/10' : 'text-text-secondary hover:bg-surface-hover hover:text-text-primary'
      }`}
      onClick={(e) => { e.stopPropagation(); onClick(); }}
    >
      {label}
    </button>
  );
}
