'use client';

import { useState } from 'react';
import { useEditorStore } from '@/lib/store/editor-store';
import { OBJECT_PRESETS } from '@/lib/engine/presets';
import type { GameObject } from '@/lib/engine/types';
import {
  ListTree, Plus, Search, ChevronRight, Eye, EyeOff, Copy, Trash2, Box, Video, Lightbulb, Type, Grid3x3,
  Image as ImageIcon, User, Sparkles, Circle, Layers, CornerLeftUp, type LucideIcon,
} from 'lucide-react';
import { IconButton, Empty, Button, cx } from '@/components/ui/kit';

interface TreeNode { id: string; name: string; active: boolean; icon: LucideIcon; tint: string; children: TreeNode[]; depth: number; }

/** Nesnenin bileşenlerine göre hiyerarşide gösterilecek ikon */
function iconFor(obj: GameObject): { icon: LucideIcon; tint: string } {
  const has = (t: string) => obj.components.some(c => c.type === t);
  if (has('Camera2D') || has('Camera')) return { icon: Video, tint: '#7fb2ff' };
  if (has('Light2D')) return { icon: Lightbulb, tint: '#f2b134' };
  if (has('Tilemap')) return { icon: Grid3x3, tint: '#7ccf5a' };
  if (has('Text')) return { icon: Type, tint: '#c7c3dc' };
  if (has('ParticleEmitter')) return { icon: Sparkles, tint: '#ff8bd1' };
  if (obj.scriptBindings?.length && has('Rigidbody')) return { icon: User, tint: '#a99bff' };
  if (has('SpriteRenderer')) return { icon: ImageIcon, tint: '#5ad1e8' };
  if (obj.name.toLowerCase().includes('daire')) return { icon: Circle, tint: '#9b98b3' };
  return { icon: Box, tint: '#9b98b3' };
}

export default function HierarchyPanel() {
  const {
    activeScene, activeObjectId, setActiveObject, addObject,
    deleteObject, renameObject, toggleObjectActive,
    project, setScene, addScene, addObjectPreset, setObjectParent, duplicateObject,
  } = useEditorStore();
  const [showAdd, setShowAdd] = useState(false);
  const [dragId, setDragId] = useState<string | null>(null);
  const [dropId, setDropId] = useState<string | null>(null);
  const [filter, setFilter] = useState('');
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');

  if (!activeScene) return <Empty icon={ListTree} title="Proje açık değil" />;

  const buildNode = (id: string, depth: number): TreeNode | null => {
    const obj = activeScene.objects[id];
    if (!obj) return null;
    const { icon, tint } = iconFor(obj);
    return {
      id: obj.id, name: obj.name, active: obj.active, icon, tint, depth,
      children: obj.children.map(cid => buildNode(cid, depth + 1)).filter(Boolean) as TreeNode[],
    };
  };

  const toggleExpand = (id: string) => setCollapsed(prev => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });

  const commitRename = () => {
    if (editingId && editValue.trim()) renameObject(editingId, editValue.trim());
    setEditingId(null);
  };

  const renderNode = (node: TreeNode) => {
    const hasChildren = node.children.length > 0;
    const isExpanded = !collapsed.has(node.id) || !!filter;
    const isSelected = activeObjectId === node.id;
    const Icon = node.icon;

    return (
      <div key={node.id} role="treeitem" aria-selected={isSelected} aria-expanded={hasChildren ? isExpanded : undefined}>
        <div
          className={cx('relative flex items-center h-[26px] pr-1 mx-1 rounded-md cursor-pointer group transition-colors',
            isSelected ? 'bg-selection' : 'hover:bg-surface-hover',
            dropId === node.id && 'ring-1 ring-accent ring-inset')}
          style={{ paddingLeft: node.depth * 14 + 4 }}
          onClick={() => setActiveObject(node.id)}
          onDoubleClick={() => { setEditingId(node.id); setEditValue(node.name); }}
          draggable
          onDragStart={e => { setDragId(node.id); e.dataTransfer.effectAllowed = 'move'; }}
          onDragOver={e => { if (dragId && dragId !== node.id) { e.preventDefault(); setDropId(node.id); } }}
          onDragLeave={() => setDropId(d => (d === node.id ? null : d))}
          onDrop={e => {
            e.preventDefault(); e.stopPropagation();
            if (dragId) { setObjectParent(dragId, node.id); setCollapsed(prev => { const n = new Set(prev); n.delete(node.id); return n; }); }
            setDragId(null); setDropId(null);
          }}
          onDragEnd={() => { setDragId(null); setDropId(null); }}
        >
          {isSelected && <span className="absolute left-0 top-1 bottom-1 w-[2px] rounded-full bg-accent" />}
          <button type="button" tabIndex={-1} aria-label={isExpanded ? 'Daralt' : 'Genişlet'}
            className={cx('w-4 h-4 flex items-center justify-center text-text-muted flex-shrink-0', hasChildren ? 'hover:text-text-primary cursor-pointer' : 'invisible')}
            onClick={e => { e.stopPropagation(); toggleExpand(node.id); }}>
            <ChevronRight size={12} className={cx('transition-transform', isExpanded && 'rotate-90')} />
          </button>
          <Icon size={14} strokeWidth={2} className="flex-shrink-0 ml-0.5" style={{ color: node.active ? node.tint : 'var(--color-text-muted)' }} />

          {editingId === node.id ? (
            <input autoFocus value={editValue} onChange={e => setEditValue(e.target.value)} onBlur={commitRename}
              onKeyDown={e => { if (e.key === 'Enter') commitRename(); if (e.key === 'Escape') setEditingId(null); }}
              className="flex-1 h-5 px-1 ml-1.5 bg-input border border-accent rounded text-[12px] text-text-primary outline-none"
              onClick={e => e.stopPropagation()} />
          ) : (
            <span className={cx('flex-1 text-[12px] truncate ml-1.5', node.active ? 'text-text-primary' : 'text-text-muted line-through decoration-text-muted/40')}>{node.name}</span>
          )}

          <div className="flex items-center opacity-0 group-hover:opacity-100 focus-within:opacity-100">
            <IconButton icon={Copy} label="Çoğalt (Ctrl+D)" onClick={e => { e.stopPropagation(); duplicateObject(node.id); }} className="!w-5 !h-5" />
            <IconButton icon={Trash2} label="Sil (Delete)" tone="danger" onClick={e => { e.stopPropagation(); deleteObject(node.id); }} className="!w-5 !h-5" />
          </div>
          <IconButton icon={node.active ? Eye : EyeOff} label={node.active ? 'Gizle (pasif yap)' : 'Göster (aktif yap)'}
            onClick={e => { e.stopPropagation(); toggleObjectActive(node.id); }}
            className={cx('!w-5 !h-5', node.active && 'opacity-0 group-hover:opacity-100')} />
        </div>
        {isExpanded && hasChildren && node.children.map(renderNode)}
      </div>
    );
  };

  const fullTree = activeScene.rootObjects.map(id => buildNode(id, 0)).filter(Boolean) as TreeNode[];
  const matches = (n: TreeNode): boolean => n.name.toLowerCase().includes(filter.toLowerCase()) || n.children.some(matches);
  const tree = filter ? fullTree.filter(matches) : fullTree;
  const groups = [...new Set(OBJECT_PRESETS.map(p => p.group))];

  return (
    <div className="flex flex-col h-full">
      <header className="h-[34px] flex items-center gap-2 pl-3 pr-1.5 border-b border-border flex-shrink-0 relative">
        <ListTree size={14} className="text-text-muted" />
        <h2 className="text-[12px] font-semibold text-text-primary m-0">Hiyerarşi</h2>
        <div className="ml-auto flex items-center gap-0.5">
          <IconButton icon={Plus} label="Nesne ekle" active={showAdd} onClick={() => setShowAdd(v => !v)} />
        </div>
        {showAdd && (
          <div className="absolute right-1.5 top-[38px] z-30 w-60 max-h-[420px] overflow-y-auto bg-panel-header border border-border-light/70 rounded-lg shadow-[0_12px_32px_rgba(0,0,0,0.45)] py-1"
            onMouseLeave={() => setShowAdd(false)}>
            <button type="button" onClick={() => { addObject('Yeni Nesne'); setShowAdd(false); }}
              className="mx-1 w-[calc(100%-8px)] flex items-center gap-2 px-2 h-7 rounded-md text-[12px] text-text-secondary hover:bg-accent hover:text-white cursor-pointer">
              <Box size={13} /> Boş nesne
            </button>
            {groups.map(g => (
              <div key={g}>
                <div className="px-3 pt-2 pb-1 text-[11px] text-text-muted">{g}</div>
                {OBJECT_PRESETS.filter(p => p.group === g).map(p => (
                  <button type="button" key={p.id} onClick={() => { addObjectPreset(p.id); setShowAdd(false); }}
                    className="mx-1 w-[calc(100%-8px)] flex items-center px-2 h-7 rounded-md text-left text-[12px] text-text-secondary hover:bg-accent hover:text-white cursor-pointer">
                    {p.label}
                  </button>
                ))}
              </div>
            ))}
          </div>
        )}
      </header>

      {project && (
        <div className="flex items-center gap-1 px-2 pt-2 flex-shrink-0">
          <div className="relative flex-1 min-w-0">
            <Layers size={13} className="absolute left-2 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none" />
            <select value={activeScene.id} onChange={e => setScene(e.target.value)} aria-label="Aktif sahne"
              className="w-full h-[26px] bg-input border border-border rounded-md pl-7 pr-2 text-[12px] text-text-primary outline-none cursor-pointer focus:border-accent appearance-none">
              {project.scenes.map(sc => <option key={sc.id} value={sc.id}>{sc.name}</option>)}
            </select>
          </div>
          <IconButton icon={Plus} label="Yeni sahne" onClick={() => addScene()} className="!w-[26px] !h-[26px]" />
        </div>
      )}
      <div className="px-2 py-2 flex-shrink-0">
        <div className="relative">
          <Search size={13} className="absolute left-2 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none" />
          <input value={filter} onChange={e => setFilter(e.target.value)} placeholder="Nesne ara" aria-label="Nesne ara"
            className="w-full h-[26px] bg-input border border-border rounded-md pl-7 pr-2 text-[12px] text-text-primary outline-none focus:border-accent" />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto pb-2" role="tree" aria-label="Sahne nesneleri"
        onDragOver={e => { if (dragId) e.preventDefault(); }}
        onDrop={e => { e.preventDefault(); if (dragId) setObjectParent(dragId, null); setDragId(null); setDropId(null); }}>
        {tree.length === 0 ? (
          filter
            ? <Empty icon={Search} title="Eşleşen nesne yok" text={`"${filter}" adında bir nesne bulunamadı.`} />
            : <Empty icon={Box} title="Sahne boş" text="İlk nesneni ekleyerek başla." action={<Button size="sm" icon={Plus} onClick={() => addObject('Kare')}>Nesne ekle</Button>} />
        ) : tree.map(renderNode)}
        {dragId && (
          <div className="mx-2 mt-2 h-8 rounded-md border border-dashed border-accent/60 text-[11px] text-accent flex items-center justify-center gap-1.5">
            <CornerLeftUp size={12} /> Köke taşımak için buraya bırak
          </div>
        )}
      </div>
    </div>
  );
}
