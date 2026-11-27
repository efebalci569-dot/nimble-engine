'use client';

import { useState } from 'react';
import { useEditorStore } from '@/lib/store/editor-store';
import { OBJECT_PRESETS } from '@/lib/engine/presets';

interface TreeNode {
  id: string;
  name: string;
  active: boolean;
  children: TreeNode[];
  depth: number;
}

export default function HierarchyPanel() {
  const {
    activeScene, activeObjectId, setActiveObject, addObject,
    deleteObject, renameObject, toggleObjectActive,
    project, setScene, addScene, addObjectPreset, setObjectParent, duplicateObject,
  } = useEditorStore();
  const [showAdd, setShowAdd] = useState(false);
  const [dragId, setDragId] = useState<string | null>(null);
  const [filter, setFilter] = useState('');
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');

  if (!activeScene) return (
    <div className="flex-1 flex items-center justify-center text-text-muted text-xs">
      Proje yok
    </div>
  );

  const buildTree = (): TreeNode[] => {
    return activeScene.rootObjects.map(id => buildNode(id, 0)).filter(Boolean) as TreeNode[];
  };

  const buildNode = (id: string, depth: number): TreeNode | null => {
    const obj = activeScene.objects[id];
    if (!obj) return null;
    return {
      id: obj.id,
      name: obj.name,
      active: obj.active,
      children: obj.children.map(cid => buildNode(cid, depth + 1)).filter(Boolean) as TreeNode[],
      depth,
    };
  };

  const toggleExpand = (id: string) => {
    setExpandedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const startRename = (id: string, currentName: string) => {
    setEditingId(id);
    setEditValue(currentName);
  };

  const commitRename = () => {
    if (editingId && editValue.trim()) {
      renameObject(editingId, editValue.trim());
    }
    setEditingId(null);
  };

  const renderNode = (node: TreeNode) => {
    const hasChildren = node.children.length > 0;
    const isExpanded = expandedIds.has(node.id);
    const isSelected = activeObjectId === node.id;

    return (
      <div key={node.id}>
        <div
          className={`flex items-center h-7 px-1 cursor-pointer group transition-colors ${
            isSelected ? 'bg-selection' : 'hover:bg-surface-hover'
          }`}
          style={{ paddingLeft: `${node.depth * 16 + 4}px` }}
          onClick={() => setActiveObject(node.id)}
          onDoubleClick={() => startRename(node.id, node.name)}
          draggable
          onDragStart={(e) => { setDragId(node.id); e.dataTransfer.effectAllowed = 'move'; }}
          onDragOver={(e) => { if (dragId && dragId !== node.id) e.preventDefault(); }}
          onDrop={(e) => { e.preventDefault(); e.stopPropagation(); if (dragId) { setObjectParent(dragId, node.id); setExpandedIds(prev => new Set([...prev, node.id])); } setDragId(null); }}
          onDragEnd={() => setDragId(null)}
          title="Sürükleyip başka bir nesnenin üzerine bırakarak çocuk yapın"
        >
          <button
            className={`w-4 h-4 flex items-center justify-center text-[10px] text-text-muted flex-shrink-0 cursor-pointer ${
              hasChildren ? 'hover:text-text-primary' : 'invisible'
            }`}
            onClick={(e) => { e.stopPropagation(); toggleExpand(node.id); }}
          >
            {hasChildren ? (isExpanded ? '▾' : '▸') : ''}
          </button>

          <span
            className={`ml-0.5 w-4 text-center text-[10px] flex-shrink-0 ${
              node.active ? 'text-success' : 'text-text-muted'
            }`}
            onClick={(e) => { e.stopPropagation(); toggleObjectActive(node.id); }}
            title={node.active ? 'Pasif yap' : 'Aktif yap'}
          >
            {node.active ? '◉' : '○'}
          </span>

          {editingId === node.id ? (
            <input
              autoFocus
              value={editValue}
              onChange={e => setEditValue(e.target.value)}
              onBlur={commitRename}
              onKeyDown={e => { if (e.key === 'Enter') commitRename(); if (e.key === 'Escape') setEditingId(null); }}
              className="flex-1 h-5 px-1 bg-input border border-accent rounded text-[11px] text-text-primary outline-none ml-1"
              onClick={e => e.stopPropagation()}
            />
          ) : (
            <span className="flex-1 text-[11px] text-text-primary truncate ml-1">
              {node.name}
            </span>
          )}

          <button
            className="w-5 h-5 flex items-center justify-center text-[10px] text-text-muted opacity-0 group-hover:opacity-100 hover:text-text-primary cursor-pointer"
            onClick={(e) => { e.stopPropagation(); duplicateObject(node.id); }}
            title="Çoğalt (Ctrl+D)"
          >
            ⧉
          </button>
          <button
            className="w-5 h-5 flex items-center justify-center text-[10px] text-text-muted opacity-0 group-hover:opacity-100 hover:text-error cursor-pointer"
            onClick={(e) => { e.stopPropagation(); deleteObject(node.id); }}
            title="Sil"
          >
            ✕
          </button>
        </div>
        {isExpanded && hasChildren && (
          <div>
            {node.children.map(child => renderNode(child))}
          </div>
        )}
      </div>
    );
  };

  const fullTree = buildTree();
  const matches = (n: TreeNode): boolean => n.name.toLowerCase().includes(filter.toLowerCase()) || n.children.some(matches);
  const tree = filter ? fullTree.filter(matches) : fullTree;

  return (
    <div className="flex flex-col h-full">
      {project && (
        <div className="h-8 flex items-center gap-1 px-2 border-b border-border flex-shrink-0">
          <select value={activeScene.id} onChange={e => setScene(e.target.value)} title="Sahne"
            className="flex-1 min-w-0 h-6 bg-input border border-border rounded px-1 text-[11px] text-text-primary outline-none cursor-pointer">
            {project.scenes.map(sc => <option key={sc.id} value={sc.id}>{sc.name}</option>)}
          </select>
          <button onClick={() => addScene()} title="Yeni sahne" className="w-6 h-6 rounded text-[11px] text-text-muted hover:text-text-primary hover:bg-surface-hover cursor-pointer">＋</button>
        </div>
      )}
      <div className="h-7 flex items-center gap-1 px-2 border-b border-border flex-shrink-0">
        <input value={filter} onChange={e => setFilter(e.target.value)} placeholder="Ara…"
          className="flex-1 min-w-0 h-5 bg-transparent text-[10px] text-text-primary outline-none placeholder:text-text-muted" />
        {dragId && (
          <span className="text-[9px] text-accent" onDragOver={e => e.preventDefault()}
            onDrop={e => { e.preventDefault(); if (dragId) setObjectParent(dragId, null); setDragId(null); }}>↥ köke bırak</span>
        )}
      </div>
      <div className="h-8 flex items-center justify-between px-3 border-b border-border flex-shrink-0 relative">
        <span className="text-[11px] font-medium text-text-secondary">Hiyerarşi</span>
        <button onClick={() => setShowAdd(!showAdd)} title="Hazır nesne ekle"
          className="ml-auto mr-1 h-5 px-1.5 rounded text-[10px] text-text-muted hover:text-text-primary hover:bg-surface-hover cursor-pointer">Hazır ▾</button>
        {showAdd && (
          <div className="absolute right-2 top-8 z-30 w-48 bg-panel border border-border rounded shadow-2xl py-1" onMouseLeave={() => setShowAdd(false)}>
            {OBJECT_PRESETS.map(p => (
              <button key={p.id} onClick={() => { addObjectPreset(p.id); setShowAdd(false); }}
                className="w-full text-left px-3 py-1 text-[11px] text-text-secondary hover:bg-surface-hover hover:text-text-primary cursor-pointer flex justify-between">
                <span>{p.label}</span><span className="text-[9px] text-text-muted">{p.group}</span>
              </button>
            ))}
          </div>
        )}
        <button
          onClick={() => addObject('Yeni Nesne')}
          className="w-5 h-5 flex items-center justify-center rounded text-text-muted hover:text-text-primary hover:bg-surface-hover cursor-pointer text-sm"
          title="Nesne ekle"
        >
          +
        </button>
      </div>
      <div className="flex-1 overflow-y-auto py-1"
        onDragOver={(e) => { if (dragId) e.preventDefault(); }}
        onDrop={(e) => { e.preventDefault(); if (dragId) setObjectParent(dragId, null); setDragId(null); }}>
        {tree.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full gap-2 text-text-muted text-[11px]">
            <div className="text-lg">◇</div>
            <div>Sahne boş</div>
            <button
              onClick={() => addObject('Kare')}
              className="text-accent text-[11px] hover:underline cursor-pointer"
            >
              + Nesne ekle
            </button>
          </div>
        ) : (
          tree.map(node => renderNode(node))
        )}
      </div>
    </div>
  );
}
