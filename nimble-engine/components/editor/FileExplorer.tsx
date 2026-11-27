'use client';

import { useState, useRef, useEffect } from 'react';
import { useEditorStore } from '@/lib/store/editor-store';
import type { AssetFolder, AssetType } from '@/lib/engine/types';
import { createPixelSprite, imageDataToPixelSprite, parseSpriteContent, pixelSpriteToDataURL } from '@/lib/engine/assets';
import { checkFileSize, LIMITS } from '@/lib/security/project-validate';
import {
  Folder, FolderOpen, FileCode2, Workflow, Image as ImageIcon, Clapperboard, AudioLines, Music, Map as MapIcon, Plus, Upload, LayoutGrid,
  ListTree, ChevronRight, Home, Search, Trash2, Pencil, Sparkles, Film, ExternalLink, type LucideIcon,
} from 'lucide-react';
import { IconButton, Empty } from '@/components/ui/kit';

/** Nimble 0.2: PNG → piksel sprite, ses dosyası → audio asset */
function importFiles(files: FileList | null, folderFor: (name: string) => string, create: (name: string, type: AssetType, parent: string | null, content: string) => string) {
  if (!files) return;
  for (const file of Array.from(files)) {
    const base = file.name.replace(/\.[^.]+$/, '').slice(0, LIMITS.nameLength);
    const kind = file.type.startsWith('image/') ? 'image' : file.type.startsWith('audio/') ? 'audio' : 'script';
    const tooBig = checkFileSize(file, kind);
    if (tooBig) { window.alert(tooBig); continue; }
    if (file.type.startsWith('image/') && !/^image\/(png|jpeg|gif|webp)$/.test(file.type)) { window.alert(`"${file.name}": yalnızca PNG, JPEG, GIF veya WebP`); continue; }
    if (file.type.startsWith('image/')) {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        if (img.width > LIMITS.imageSide || img.height > LIMITS.imageSide) { window.alert(`"${file.name}" en fazla ${LIMITS.imageSide}×${LIMITS.imageSide} olabilir`); URL.revokeObjectURL(url); return; }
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

function SpriteThumb({ asset, size }: { asset: AssetFolder; size: number }) {
  const parsed = parseSpriteContent(asset.content);
  if (!parsed) return null;
  const src = parsed.kind === 'pixel' ? pixelSpriteToDataURL(parsed.data, 0, 4) : parsed.src;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" className="object-contain pixelated" style={{ width: size * 0.78, height: size * 0.78 }} />;
}

const TYPE_META: Record<string, { icon: LucideIcon; color: string; label: string }> = {
  folder: { icon: Folder, color: '#e8b04a', label: 'Klasör' },
  js: { icon: FileCode2, color: '#f2b134', label: 'JavaScript' },
  nimble: { icon: Workflow, color: '#a99bff', label: 'Blueprint' },
  sprite: { icon: ImageIcon, color: '#5ad1e8', label: 'Sprite' },
  scene: { icon: Clapperboard, color: '#7fb2ff', label: 'Sahne' },
  sound: { icon: AudioLines, color: '#4fd18b', label: 'Ses efekti' },
  audio: { icon: Music, color: '#c58bff', label: 'Ses dosyası' },
  map: { icon: MapIcon, color: '#7ccf5a', label: 'Harita' },
};
const metaOf = (t: string) => TYPE_META[t] ?? TYPE_META.folder;

interface ContextMenu { x: number; y: number; type: 'file' | 'folder' | 'empty'; targetId?: string; }

export default function FileExplorer() {
  const { project, openScript, createAsset, deleteAsset, renameAsset, openSprite, findOrCreateFolder, openStudio, applyMapToScene } = useEditorStore();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(new Set());
  const [contextMenu, setContextMenu] = useState<ContextMenu | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [tile, setTile] = useState(64);
  const [showCreate, setShowCreate] = useState(false);
  const renameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (renamingId && renameRef.current) {
      requestAnimationFrame(() => { renameRef.current?.focus(); renameRef.current?.select(); });
    }
  }, [renamingId]);

  useEffect(() => {
    // Next.js'te React olayları da document üzerinde dinlenir; menünün kendi tıklamaları kapatmasın
    const handler = (e: MouseEvent) => {
      if ((e.target as HTMLElement | null)?.closest('[data-keep-open]')) return;
      setContextMenu(null); setShowCreate(false);
    };
    document.addEventListener('click', handler);
    return () => document.removeEventListener('click', handler);
  }, []);

  if (!project) return <Empty icon={FolderOpen} title="Proje açık değil" />;

  const toggleFolder = (id: string) => setExpandedFolders(prev => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });

  const handleContextMenu = (e: React.MouseEvent, type: 'file' | 'folder' | 'empty', targetId?: string) => {
    e.preventDefault(); e.stopPropagation();
    if (targetId) setSelectedId(targetId);
    setContextMenu({ x: e.clientX, y: e.clientY, type, targetId });
  };

  const handleDoubleClick = (asset: AssetFolder) => {
    if (asset.type === 'folder') { setCurrentFolderId(asset.id); setQuery(''); }
    else if (asset.type === 'js' || asset.type === 'nimble') openScript(asset.id);
    else if (asset.type === 'sprite') openSprite(asset.id);
    else if (asset.type === 'sound' || asset.type === 'audio') openStudio('sound');
    else if (asset.type === 'map') openStudio('map', asset.id);
  };

  const startRename = (id: string, currentName: string) => { setRenamingId(id); setRenameValue(currentName); setContextMenu(null); };
  const commitRename = () => { if (renamingId && renameValue.trim()) renameAsset(renamingId, renameValue.trim()); setRenamingId(null); };

  const handleNewFile = (type: AssetType, parentId: string | null) => {
    const defaultName = type === 'folder' ? 'Yeni Klasör' : type === 'js' ? 'YeniScript.js' : type === 'nimble' ? 'YeniBlueprint.nimble' : type === 'sprite' ? 'YeniSprite' : 'YeniSahne.scene';
    const id = type === 'sprite'
      ? createAsset(defaultName, type, parentId, JSON.stringify(createPixelSprite(16, 16)))
      : createAsset(defaultName, type, parentId);
    if (id) {
      startRename(id, defaultName);
      if (type === 'folder' && parentId) setExpandedFolders(prev => new Set([...prev, parentId]));
    }
    setContextMenu(null); setShowCreate(false);
  };

  const crumbs: { id: string | null; name: string }[] = [{ id: null, name: 'Proje' }];
  for (let cur = currentFolderId; cur; ) {
    const a = project.assets[cur];
    if (!a) break;
    crumbs.splice(1, 0, { id: a.id, name: a.name });
    cur = a.parentId;
  }

  const sortAssets = (list: AssetFolder[]) => [...list].sort((a, b) => (a.type === 'folder' ? 0 : 1) - (b.type === 'folder' ? 0 : 1) || a.name.localeCompare(b.name, 'tr'));
  const q = query.trim().toLocaleLowerCase('tr');
  const children: AssetFolder[] = q
    ? sortAssets(Object.values(project.assets).filter(a => a.name.toLocaleLowerCase('tr').includes(q)) as AssetFolder[])
    : sortAssets(((currentFolderId ? project.assets[currentFolderId]?.children ?? [] : project.rootAssetIds).map(id => project.assets[id]).filter(Boolean)) as AssetFolder[]);
  const selected = selectedId ? project.assets[selectedId] : null;

  const renameInput = (cls: string) => (
    <input ref={renameRef} value={renameValue} onChange={e => setRenameValue(e.target.value)} onBlur={commitRename}
      onKeyDown={e => { if (e.key === 'Enter') commitRename(); if (e.key === 'Escape') setRenamingId(null); }}
      className={`h-5 px-1 bg-input border border-accent rounded text-[12px] text-text-primary outline-none ${cls}`}
      onClick={e => e.stopPropagation()} />
  );

  const renderTreeItem = (asset: AssetFolder, depth: number) => {
    const isFolder = asset.type === 'folder';
    const isExpanded = expandedFolders.has(asset.id);
    const m = metaOf(asset.type);
    const Icon = isFolder && isExpanded ? FolderOpen : m.icon;
    return (
      <div key={asset.id}>
        <div className={`flex items-center h-[26px] mx-1 pr-1 rounded-md cursor-pointer ${selectedId === asset.id ? 'bg-selection' : 'hover:bg-surface-hover'}`}
          style={{ paddingLeft: depth * 14 + 4 }}
          onClick={() => setSelectedId(asset.id)} onDoubleClick={() => (isFolder ? toggleFolder(asset.id) : handleDoubleClick(asset))}
          onContextMenu={e => handleContextMenu(e, isFolder ? 'folder' : 'file', asset.id)}>
          <button type="button" tabIndex={-1} className={`w-4 h-4 flex items-center justify-center text-text-muted ${isFolder ? 'cursor-pointer hover:text-text-primary' : 'invisible'}`}
            onClick={e => { e.stopPropagation(); toggleFolder(asset.id); }} aria-label={isExpanded ? 'Daralt' : 'Genişlet'}>
            <ChevronRight size={12} className={`transition-transform ${isExpanded ? 'rotate-90' : ''}`} />
          </button>
          <Icon size={14} className="flex-shrink-0 ml-0.5" style={{ color: m.color }} />
          {renamingId === asset.id ? renameInput('flex-1 ml-1.5') : <span className="flex-1 text-[12px] text-text-primary truncate ml-1.5">{asset.name}</span>}
        </div>
        {isFolder && isExpanded && sortAssets(asset.children.map(id => project.assets[id]).filter(Boolean) as AssetFolder[]).map(c => renderTreeItem(c, depth + 1))}
      </div>
    );
  };

  const createItems: { type: AssetType; label: string }[] = [
    { type: 'folder', label: 'Klasör' },
    { type: 'js', label: 'JavaScript dosyası' },
    { type: 'nimble', label: 'Blueprint' },
    { type: 'sprite', label: 'Sprite (16×16)' },
    { type: 'scene', label: 'Sahne' },
  ];

  return (
    <div className="flex flex-col h-full bg-panel relative"
      onDragOver={e => { if (e.dataTransfer.types.includes('Files')) e.preventDefault(); }}
      onDrop={e => { if (e.dataTransfer.files.length) { e.preventDefault(); importFiles(e.dataTransfer.files, findOrCreateFolder, createAsset); } }}>
      <header className="h-[34px] flex items-center gap-2 pl-3 pr-1.5 border-b border-border flex-shrink-0 relative">
        <FolderOpen size={14} className="text-text-muted" />
        <h2 className="text-[12px] font-semibold text-text-primary m-0">Proje</h2>
        <div className="ml-auto flex items-center gap-0.5">
          <IconButton icon={Plus} label="Oluştur" active={showCreate} data-keep-open onClick={() => setShowCreate(v => !v)} />
          <label className="w-6 h-6 inline-flex items-center justify-center rounded-md text-text-muted hover:text-text-primary hover:bg-surface-hover cursor-pointer" title="Dosya içe aktar (PNG, ses, JS). Pencereye sürükleyip bırakabilirsin de.">
            <Upload size={14} />
            <input type="file" multiple accept="image/*,audio/*,.js" className="hidden" aria-label="Dosya içe aktar"
              onChange={e => { importFiles(e.target.files, findOrCreateFolder, createAsset); e.target.value = ''; }} />
          </label>
          <div className="w-px h-4 bg-border mx-1" />
          <IconButton icon={LayoutGrid} label="Izgara görünümü" active={viewMode === 'grid'} onClick={() => setViewMode('grid')} />
          <IconButton icon={ListTree} label="Ağaç görünümü" active={viewMode === 'list'} onClick={() => setViewMode('list')} />
        </div>
        {showCreate && (
          <div data-keep-open className="absolute right-1.5 top-[38px] z-40 w-52 bg-panel-header border border-border-light/70 rounded-lg shadow-[0_12px_32px_rgba(0,0,0,0.45)] py-1" onClick={e => e.stopPropagation()}>
            {createItems.map(c => {
              const m = metaOf(c.type);
              const CIcon = m.icon;
              return (
                <button type="button" key={c.type} onClick={() => handleNewFile(c.type, currentFolderId)}
                  className="mx-1 w-[calc(100%-8px)] flex items-center gap-2 px-2 h-7 rounded-md text-[12px] text-text-secondary hover:bg-accent hover:text-white cursor-pointer group">
                  <CIcon size={13} style={{ color: m.color }} className="group-hover:!text-white" /> {c.label}
                </button>
              );
            })}
          </div>
        )}
      </header>

      <div className="flex items-center gap-2 px-2 py-2 border-b border-border flex-shrink-0">
        <nav aria-label="Klasör yolu" className="flex items-center min-w-0 flex-1 overflow-x-auto">
          {crumbs.map((c, i) => (
            <div key={i} className="flex items-center flex-shrink-0">
              {i > 0 && <ChevronRight size={12} className="text-text-muted mx-0.5" />}
              <button type="button" onClick={() => { setCurrentFolderId(c.id); setQuery(''); }}
                className={`h-6 px-1.5 rounded-md text-[12px] cursor-pointer flex items-center gap-1 ${c.id === currentFolderId && !q ? 'text-text-primary' : 'text-text-muted hover:text-text-primary hover:bg-surface-hover'}`}>
                {i === 0 && <Home size={12} />}{c.name}
              </button>
            </div>
          ))}
        </nav>
        <div className="relative w-36 flex-shrink-0">
          <Search size={12} className="absolute left-2 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none" />
          <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Ara" aria-label="Dosya ara"
            className="w-full h-6 bg-input border border-border rounded-md pl-6 pr-2 text-[12px] text-text-primary outline-none focus:border-accent" />
        </div>
      </div>

      {viewMode === 'list' && !q ? (
        <div className="flex-1 overflow-y-auto py-1" onContextMenu={e => handleContextMenu(e, 'empty')}>
          {sortAssets(project.rootAssetIds.map(id => project.assets[id]).filter(Boolean) as AssetFolder[]).map(a => renderTreeItem(a, 0))}
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto p-2 content-start grid gap-1"
          style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${tile + 18}px, 1fr))` }}
          onClick={() => setSelectedId(null)}
          onContextMenu={e => handleContextMenu(e, 'empty')}>
          {children.map(asset => {
            const m = metaOf(asset.type);
            const Icon = m.icon;
            const isSelected = selectedId === asset.id;
            return (
              <div key={asset.id} title={`${asset.name} (${m.label})`}
                className={`flex flex-col items-center gap-1 p-1.5 rounded-lg cursor-pointer ${isSelected ? 'bg-selection' : 'hover:bg-surface-hover'}`}
                onClick={e => { e.stopPropagation(); setSelectedId(asset.id); }}
                onDoubleClick={() => handleDoubleClick(asset)}
                onContextMenu={e => handleContextMenu(e, asset.type === 'folder' ? 'folder' : 'file', asset.id)}>
                <div className={`rounded-md flex items-center justify-center relative ${asset.type === 'sprite' ? 'checker' : ''}`}
                  style={{ width: tile, height: tile, background: asset.type === 'sprite' ? undefined : `${m.color}14` }}>
                  {asset.type === 'sprite' && asset.content
                    ? <SpriteThumb asset={asset} size={tile} />
                    : <Icon size={Math.round(tile * 0.42)} strokeWidth={1.6} style={{ color: m.color }} />}
                  {asset.type === 'folder' && asset.children.length > 0 && (
                    <span className="absolute bottom-1 right-1 text-[10px] text-text-muted tabular-nums">{asset.children.length}</span>
                  )}
                </div>
                {renamingId === asset.id
                  ? renameInput('w-full text-center')
                  : <span className="text-[11px] text-text-secondary text-center w-full leading-tight line-clamp-2 break-words">{asset.name}</span>}
              </div>
            );
          })}
          {children.length === 0 && (
            <div className="col-span-full">
              {q
                ? <Empty icon={Search} title="Eşleşen dosya yok" text={`"${query}" adında bir dosya bulunamadı.`} />
                : <Empty icon={FolderOpen} title="Bu klasör boş" text="Sağ tıklayarak yeni dosya oluştur ya da dosyaları buraya sürükle." />}
            </div>
          )}
        </div>
      )}

      <footer className="h-8 flex items-center gap-2 px-3 border-t border-border flex-shrink-0 text-[12px]">
        {selected ? (
          <>
            {(() => { const m = metaOf(selected.type); const SIcon = m.icon; return <SIcon size={13} style={{ color: m.color }} />; })()}
            <span className="text-text-primary truncate">{selected.name}</span>
            <span className="text-text-muted flex-shrink-0">{metaOf(selected.type).label}</span>
            <IconButton icon={Trash2} label="Sil" tone="danger" onClick={() => { deleteAsset(selected.id); setSelectedId(null); }} className="ml-auto" />
          </>
        ) : (
          <span className="text-text-muted">{children.length} öğe</span>
        )}
        {viewMode === 'grid' && (
          <input type="range" min={40} max={112} value={tile} onChange={e => setTile(Number(e.target.value))} aria-label="Simge boyutu"
            className={`w-20 flex-shrink-0 ${selected ? '' : 'ml-auto'}`} />
        )}
      </footer>

      {contextMenu && (
        <div data-keep-open className="fixed z-50 bg-panel-header border border-border-light/70 rounded-lg shadow-[0_12px_32px_rgba(0,0,0,0.45)] py-1 min-w-[200px]"
          style={{ left: contextMenu.x, top: contextMenu.y }} onClick={e => e.stopPropagation()} role="menu">
          {contextMenu.type === 'empty' ? (
            createItems.map(c => <MenuItem key={c.type} icon={metaOf(c.type).icon} label={`Yeni: ${c.label}`} onClick={() => handleNewFile(c.type, currentFolderId)} />)
          ) : (
            <>
              {contextMenu.targetId && project.assets[contextMenu.targetId]?.type !== 'folder' && (
                <MenuItem icon={ExternalLink} label="Aç" onClick={() => { const a = project.assets[contextMenu.targetId!]; if (a) handleDoubleClick(a); setContextMenu(null); }} />
              )}
              <MenuItem icon={Pencil} label="Yeniden adlandır" onClick={() => { if (contextMenu.targetId) startRename(contextMenu.targetId, project.assets[contextMenu.targetId]?.name || ''); }} />
              {contextMenu.targetId && project.assets[contextMenu.targetId]?.type === 'map' && (
                <>
                  <MenuItem icon={Sparkles} label="Stüdyo'da düzenle" onClick={() => { openStudio('map', contextMenu.targetId!); setContextMenu(null); }} />
                  <MenuItem icon={MapIcon} label="Aktif sahneye uygula" onClick={() => { applyMapToScene(contextMenu.targetId!); setContextMenu(null); }} />
                </>
              )}
              {contextMenu.targetId && project.assets[contextMenu.targetId]?.type === 'sprite' && (
                <>
                  <MenuItem icon={Sparkles} label="Stüdyo'da düzenle" onClick={() => { openSprite(contextMenu.targetId!); if (!useEditorStore.getState().studioOpen) openStudio('pixel', contextMenu.targetId!); setContextMenu(null); }} />
                  <MenuItem icon={Film} label="Animasyonlarını düzenle" onClick={() => { openStudio('anim', contextMenu.targetId!); setContextMenu(null); }} />
                </>
              )}
              {contextMenu.targetId && project.assets[contextMenu.targetId]?.type === 'folder' && (
                <>
                  <div className="h-px bg-border my-1 mx-2" />
                  {createItems.map(c => <MenuItem key={c.type} icon={metaOf(c.type).icon} label={`Yeni: ${c.label}`} onClick={() => handleNewFile(c.type, contextMenu.targetId || null)} />)}
                </>
              )}
              <div className="h-px bg-border my-1 mx-2" />
              <MenuItem icon={Trash2} label="Sil" danger onClick={() => { if (contextMenu.targetId) { deleteAsset(contextMenu.targetId); setSelectedId(null); } setContextMenu(null); }} />
            </>
          )}
        </div>
      )}
    </div>
  );
}

function MenuItem({ label, onClick, danger, icon: Icon }: { label: string; onClick: () => void; danger?: boolean; icon?: LucideIcon }) {
  return (
    <button type="button" role="menuitem"
      className={`mx-1 w-[calc(100%-8px)] flex items-center gap-2 text-left px-2 h-7 rounded-md text-[12px] cursor-pointer ${danger ? 'text-error hover:bg-error/15' : 'text-text-secondary hover:bg-accent hover:text-white'}`}
      onClick={e => { e.stopPropagation(); onClick(); }}>
      {Icon && <Icon size={13} />}
      {label}
    </button>
  );
}
