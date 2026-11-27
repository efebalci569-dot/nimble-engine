'use client';

import { useCallback, useMemo, useState, useEffect, useRef } from 'react';
import {
  ReactFlow,
  Controls,
  Background,
  BackgroundVariant,
  MiniMap,
  useNodesState,
  useEdgesState,
  addEdge,
  Handle,
  Position,
  Panel,
  type Node,
  type Connection,
  type NodeProps,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { useEditorStore } from '@/lib/store/editor-store';

type BlockCategory = 'flow' | 'event' | 'action' | 'logic' | 'math' | 'variable' | 'function';

interface BlockData extends Record<string, unknown> {
  label: string;
  category: BlockCategory;
  description?: string;
  inputs: { name: string; type: 'flow' | 'data'; configKey?: string }[];
  outputs: { name: string; type: 'flow' | 'data' }[];
  config?: Record<string, string>;
  color?: string;
}

const CATEGORY_META: Record<BlockCategory, { label: string; color: string; headerBg: string }> = {
  flow:     { label: 'Akış',       color: '#a855f7', headerBg: '#7c3aed' },
  event:    { label: 'Olay',       color: '#a855f7', headerBg: '#6d28d9' },
  action:   { label: 'Aksiyon',    color: '#3b82f6', headerBg: '#2563eb' },
  logic:    { label: 'Mantık',     color: '#22c55e', headerBg: '#16a34a' },
  math:     { label: 'Matematik',  color: '#f59e0b', headerBg: '#d97706' },
  variable: { label: 'Değişken',   color: '#ef4444', headerBg: '#dc2626' },
  function: { label: 'Fonksiyon',  color: '#06b6d4', headerBg: '#0891b2' },
};

const BLOCK_LIBRARY: {
  id: string; label: string; category: BlockCategory; description: string;
  inputs: { name: string; type: 'flow' | 'data'; configKey?: string }[];
  outputs: { name: string; type: 'flow' | 'data' }[];
  config?: Record<string, string>;
}[] = [
  { id: 'on-start',       label: 'Oyun Başladığında',  category: 'event',    description: 'Tek seferlik çalışır', inputs: [], outputs: [{ name: '', type: 'flow' }] },
  { id: 'on-tick',        label: 'Her Kare',           category: 'event',    description: 'Her kare çalışır',     inputs: [], outputs: [{ name: '', type: 'flow' }] },
  { id: 'on-key-down',    label: 'Tuş Basıldı',        category: 'event',    description: 'Klavye tuşu',          inputs: [], outputs: [{ name: '', type: 'flow' }, { name: 'tuş', type: 'data' }], config: { tuş: 'arrowright' } },
  { id: 'on-click',       label: 'Tıklama',            category: 'event',    description: 'Fare tıklaması',       inputs: [], outputs: [{ name: '', type: 'flow' }, { name: 'pozisyon', type: 'data' }] },
  { id: 'on-collision',   label: 'Çarpışma',           category: 'event',    description: 'Fiziksel çarpışma',    inputs: [], outputs: [{ name: '', type: 'flow' }, { name: 'nesne', type: 'data' }] },
  { id: 'on-timer',       label: 'Zamanlayıcı',        category: 'event',    description: 'Periyodik tetikleme',  inputs: [], outputs: [{ name: '', type: 'flow' }], config: { süre: '1' } },

  { id: 'if',             label: 'Eğer',               category: 'flow',     description: 'Koşuldalama',          inputs: [{ name: 'koşul', type: 'data' }], outputs: [{ name: '', type: 'flow' }, { name: 'doğru', type: 'flow' }, { name: 'yanlış', type: 'flow' }] },
  { id: 'branch',         label: 'Dal',                 category: 'flow',     description: 'Koşula göre böl',      inputs: [{ name: 'koşul', type: 'data' }], outputs: [{ name: 'T', type: 'flow' }, { name: 'F', type: 'flow' }] },
  { id: 'for-loop',       label: 'Döngü',              category: 'flow',     description: 'Sonsuz döngü',         inputs: [], outputs: [{ name: '', type: 'flow' }, { name: 'index', type: 'data' }] },
  { id: 'sequence',       label: 'Sıra',               category: 'flow',     description: 'Aynı anda çalıştır',    inputs: [], outputs: [{ name: '1', type: 'flow' }, { name: '2', type: 'flow' }, { name: '3', type: 'flow' }] },
  { id: 'delay',          label: 'Bekle',              category: 'flow',     description: 'Gecikme',              inputs: [{ name: '', type: 'flow' }], outputs: [{ name: '', type: 'flow' }], config: { süre: '1' } },
  { id: 'while-loop',     label: 'Döngü (While)',      category: 'flow',     description: 'Koşula kadar tekrar',  inputs: [{ name: 'koşul', type: 'data' }], outputs: [{ name: '', type: 'flow' }] },

  { id: 'move',           label: 'Hareket Ettir',      category: 'action',   description: 'Pozisyon değiştir',    inputs: [{ name: '', type: 'flow' }, { name: 'x', type: 'data' }, { name: 'y', type: 'data' }], outputs: [{ name: '', type: 'flow' }], config: { x: '200', y: '0' } },
  { id: 'rotate',         label: 'Döndür',             category: 'action',   description: 'Açı değiştir',         inputs: [{ name: '', type: 'flow' }, { name: 'derece', type: 'data' }], outputs: [{ name: '', type: 'flow' }], config: { derece: '90' } },
  { id: 'scale',          label: 'Ölçekle',            category: 'action',   description: 'Boyut değiştir',       inputs: [{ name: '', type: 'flow' }, { name: 'x', type: 'data' }, { name: 'y', type: 'data' }], outputs: [{ name: '', type: 'flow' }], config: { x: '1', y: '1' } },
  { id: 'set-color',      label: 'Renk Değiştir',      category: 'action',   description: 'Sprite rengi',         inputs: [{ name: '', type: 'flow' }, { name: 'renk', type: 'data' }], outputs: [{ name: '', type: 'flow' }], config: { renk: '#ff0000' } },
  { id: 'destroy',        label: 'Sil',                category: 'action',   description: 'Nesneyi siler',        inputs: [{ name: '', type: 'flow' }], outputs: [] },
  { id: 'print',          label: 'Yazdır',             category: 'action',   description: 'Konsola yazdır',       inputs: [{ name: '', type: 'flow' }, { name: 'metin', type: 'data' }], outputs: [{ name: '', type: 'flow' }], config: { metin: 'Merhaba' } },
  { id: 'play-sound',     label: 'Ses Çal',            category: 'action',   description: 'SFX / ses asset çal',  inputs: [{ name: '', type: 'flow' }, { name: 'ses', type: 'data' }], outputs: [{ name: '', type: 'flow' }], config: { ses: 'coin' } },
  { id: 'emit-particles', label: 'Parçacık',           category: 'action',   description: 'Parçacık patlaması',   inputs: [{ name: '', type: 'flow' }, { name: 'efekt', type: 'data' }], outputs: [{ name: '', type: 'flow' }], config: { efekt: 'sparkle' } },
  { id: 'camera-shake',   label: 'Kamera Sars',        category: 'action',   description: 'Ekran sarsıntısı',     inputs: [{ name: '', type: 'flow' }], outputs: [{ name: '', type: 'flow' }], config: { güç: '4', süre: '0.3' } },
  { id: 'jump',           label: 'Zıpla',              category: 'action',   description: 'Yerdeyse zıplat',      inputs: [{ name: '', type: 'flow' }], outputs: [{ name: '', type: 'flow' }], config: { güç: '320' } },
  { id: 'load-scene',     label: 'Sahne Değiştir',     category: 'action',   description: 'Başka sahneye geç',    inputs: [{ name: '', type: 'flow' }], outputs: [{ name: '', type: 'flow' }], config: { sahne: 'Sahne 1' } },
  { id: 'set-active',     label: 'Aktif/Pasif',        category: 'action',   description: 'Nesneyi aktifleştir',  inputs: [{ name: '', type: 'flow' }, { name: 'durum', type: 'data' }], outputs: [{ name: '', type: 'flow' }], config: { durum: 'true' } },

  { id: 'equal',          label: 'Eşit mi?',           category: 'logic',    description: 'a == b',               inputs: [{ name: 'a', type: 'data' }, { name: 'b', type: 'data' }], outputs: [{ name: 'sonuç', type: 'data' }] },
  { id: 'not-equal',      label: 'Eşit Değil mi?',     category: 'logic',    description: 'a != b',               inputs: [{ name: 'a', type: 'data' }, { name: 'b', type: 'data' }], outputs: [{ name: 'sonuç', type: 'data' }] },
  { id: 'greater',        label: 'Büyük mü?',          category: 'logic',    description: 'a > b',                inputs: [{ name: 'a', type: 'data' }, { name: 'b', type: 'data' }], outputs: [{ name: 'sonuç', type: 'data' }] },
  { id: 'less',           label: 'Küçük mü?',          category: 'logic',    description: 'a < b',                inputs: [{ name: 'a', type: 'data' }, { name: 'b', type: 'data' }], outputs: [{ name: 'sonuç', type: 'data' }] },
  { id: 'and',            label: 'Ve (&&)',             category: 'logic',    description: 'a && b',               inputs: [{ name: 'a', type: 'data' }, { name: 'b', type: 'data' }], outputs: [{ name: 'sonuç', type: 'data' }] },
  { id: 'or',             label: 'Veya (||)',           category: 'logic',    description: 'a || b',               inputs: [{ name: 'a', type: 'data' }, { name: 'b', type: 'data' }], outputs: [{ name: 'sonuç', type: 'data' }] },
  { id: 'not',            label: 'Değil (!)',           category: 'logic',    description: '!a',                   inputs: [{ name: 'a', type: 'data' }], outputs: [{ name: 'sonuç', type: 'data' }] },

  { id: 'add',            label: 'Topla',              category: 'math',     description: 'a + b',                inputs: [{ name: 'a', type: 'data' }, { name: 'b', type: 'data' }], outputs: [{ name: 'sonuç', type: 'data' }] },
  { id: 'subtract',       label: 'Çıkar',              category: 'math',     description: 'a - b',                inputs: [{ name: 'a', type: 'data' }, { name: 'b', type: 'data' }], outputs: [{ name: 'sonuç', type: 'data' }] },
  { id: 'multiply',       label: 'Çarp',               category: 'math',     description: 'a * b',                inputs: [{ name: 'a', type: 'data' }, { name: 'b', type: 'data' }], outputs: [{ name: 'sonuç', type: 'data' }] },
  { id: 'divide',         label: 'Böl',                category: 'math',     description: 'a / b',                inputs: [{ name: 'a', type: 'data' }, { name: 'b', type: 'data' }], outputs: [{ name: 'sonuç', type: 'data' }] },
  { id: 'random',         label: 'Rastgele',           category: 'math',     description: 'Rastgele sayı',        inputs: [{ name: 'min', type: 'data' }, { name: 'max', type: 'data' }], outputs: [{ name: 'sonuç', type: 'data' }], config: { min: '0', max: '100' } },
  { id: 'dt',             label: 'Delta Zaman',        category: 'math',     description: 'Geçen süre (s)',       inputs: [], outputs: [{ name: 'dt', type: 'data' }] },
  { id: 'abs',            label: 'Mutlak',             category: 'math',     description: '|a|',                  inputs: [{ name: 'a', type: 'data' }], outputs: [{ name: 'sonuç', type: 'data' }] },
  { id: 'lerp',           label: 'Doğrusal Ara',       category: 'math',     description: 'a → b',                inputs: [{ name: 'a', type: 'data' }, { name: 'b', type: 'data' }, { name: 't', type: 'data' }], outputs: [{ name: 'sonuç', type: 'data' }] },

  { id: 'set-var',        label: 'Değişken Yaz',       category: 'variable',  description: 'Değişkene değer yaz',  inputs: [{ name: '', type: 'flow' }, { name: 'değer', type: 'data' }], outputs: [{ name: '', type: 'flow' }], config: { isim: 'değişken' } },
  { id: 'get-var',        label: 'Değişken Oku',       category: 'variable',  description: 'Değişken değeri',      inputs: [], outputs: [{ name: 'değer', type: 'data' }], config: { isim: 'değişken' } },
  { id: 'incr-var',       label: 'Değişken Artır',     category: 'variable',  description: '++',                   inputs: [{ name: '', type: 'flow' }], outputs: [{ name: '', type: 'flow' }], config: { isim: 'değişken', miktar: '1' } },

  { id: 'call-func',      label: 'Fonksiyon Çağır',    category: 'function',  description: 'Fonksiyonu çalıştır',  inputs: [{ name: '', type: 'flow' }], outputs: [{ name: '', type: 'flow' }], config: { isim: 'fonksiyon' } },
  { id: 'return',         label: 'Dön',                category: 'function',  description: 'Fonksiyonu sonlandır', inputs: [{ name: '', type: 'flow' }, { name: 'değer', type: 'data' }], outputs: [] },
];

function BlueprintNode({ data, selected }: NodeProps<Node<BlockData>>) {
  const bd = data as unknown as BlockData;
  const cat = CATEGORY_META[bd.category];
  const inputs = bd.inputs || [];
  const outputs = bd.outputs || [];
  const config = bd.config || {};

  return (
    <div
      className="rounded shadow-lg transition-shadow"
      style={{
        background: '#1a1a2e',
        border: `1px solid ${selected ? '#ffffff' : cat.color + '80'}`,
        boxShadow: selected ? `0 0 0 1px ${cat.color}, 0 0 16px ${cat.color}30` : '0 2px 8px rgba(0,0,0,0.4)',
        minWidth: '180px',
        maxWidth: '260px',
      }}
    >
      <div
        className="px-3 py-1.5 rounded-t text-[11px] font-bold text-white flex items-center gap-2"
        style={{ background: cat.headerBg }}
      >
        <span className="text-[8px] opacity-60 font-mono">{cat.label.toUpperCase()}</span>
        {bd.label}
      </div>

      <div className="px-0 py-1 flex flex-col">
        {inputs.map((inp, i) => (
          <div key={`in-${i}`} className="flex items-center min-h-[22px] relative">
            <Handle
              type="target"
              position={Position.Left}
              id={`input-${i}`}
              className="!w-3 !h-3 !rounded-full !border-2 !border-white/40 hover:!border-white !-left-[7px]"
              style={{ background: inp.type === 'flow' ? cat.color : '#555' }}
            />
            <div className="flex-1 flex items-center justify-between px-3">
              <span className="text-[10px] text-text-secondary">{inp.name}</span>
              {inp.configKey && config[inp.configKey] !== undefined && (
                <span className="text-[9px] text-text-muted font-mono bg-surface px-1.5 py-0.5 rounded">{config[inp.configKey]}</span>
              )}
            </div>
          </div>
        ))}

        {inputs.length > 0 && outputs.length > 0 && (
          <div className="mx-3 border-t border-white/5" />
        )}

        {outputs.map((out, i) => (
          <div key={`out-${i}`} className="flex items-center justify-end min-h-[22px] relative">
            <div className="flex-1 flex items-center justify-end px-3">
              <span className="text-[10px] text-text-secondary">{out.name}</span>
            </div>
            <Handle
              type="source"
              position={Position.Right}
              id={`output-${i}`}
              className="!w-3 !h-3 !rounded-full !border-2 !border-white/40 hover:!border-white !-right-[7px]"
              style={{ background: out.type === 'flow' ? cat.color : '#555' }}
            />
          </div>
        ))}

        {inputs.length === 0 && outputs.length === 0 && <div className="h-1" />}
      </div>
    </div>
  );
}

const nodeTypes = { blueprint: BlueprintNode };

export default function BlockEditor() {
  const {
    activeBlockNodes, activeBlockEdges, setBlockNodes, setBlockEdges,
    activeScriptId, activeScriptName, addConsoleMessage,
    project, saveBlockGraphToAsset,
  } = useEditorStore();

  const [nodes, setNodes, onNodesChange] = useNodesState(activeBlockNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(activeBlockEdges);
  const [showPalette, setShowPalette] = useState(false);
  const [paletteSearch, setPaletteSearch] = useState('');
  const [paletteCategory, setPaletteCategory] = useState<BlockCategory | 'all'>('all');
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const lastScriptIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (activeScriptId !== lastScriptIdRef.current) {
      lastScriptIdRef.current = activeScriptId;
      setNodes(activeBlockNodes);
      setEdges(activeBlockEdges);
    }
  }, [activeScriptId, activeBlockNodes, activeBlockEdges, setNodes, setEdges]);

  useEffect(() => {
    if (activeScriptId) {
      setBlockNodes(nodes);
    }
  }, [nodes, activeScriptId, setBlockNodes]);

  useEffect(() => {
    if (activeScriptId) {
      setBlockEdges(edges);
    }
  }, [edges, activeScriptId, setBlockEdges]);

  const onConnect = useCallback(
    (connection: Connection) => {
      setEdges((eds) => addEdge({
        ...connection,
        type: 'smoothstep',
        animated: true,
        style: { stroke: '#7c3aed', strokeWidth: 2 },
      }, eds));
    },
    [setEdges],
  );

  const addBlock = useCallback((template: typeof BLOCK_LIBRARY[0]) => {
    const newNode: Node = {
      id: crypto.randomUUID(),
      type: 'blueprint',
      position: { x: 250 + Math.random() * 400, y: 100 + Math.random() * 300 },
      data: {
        label: template.label,
        category: template.category,
        description: template.description,
        inputs: template.inputs.map(i => ({ ...i })),
        outputs: template.outputs.map(o => ({ ...o })),
        config: template.config ? { ...template.config } : {},
      } as unknown as BlockData,
    };
    setNodes(nds => [...nds, newNode]);
    setShowPalette(false);
  }, [setNodes]);

  const deleteSelected = useCallback(() => {
    if (selectedNodeId) {
      setNodes(nds => nds.filter(n => n.id !== selectedNodeId));
      setEdges(eds => eds.filter(e => e.source !== selectedNodeId && e.target !== selectedNodeId));
      setSelectedNodeId(null);
    }
  }, [selectedNodeId, setNodes, setEdges]);

  const compileAndRun = useCallback(() => {
    const lines: string[] = [];
    const nodeMap = new Map(nodes.map(n => [n.id, n]));

    const eventNodes = nodes.filter(n => {
      const d = n.data as unknown as BlockData;
      return d.category === 'event';
    });

    for (const eventNode of eventNodes) {
      const ed = eventNode.data as unknown as BlockData;
      const outgoing = edges.filter(e => e.source === eventNode.id);
      const actions: string[] = [];

      for (const edge of outgoing) {
        const targetNode = nodeMap.get(edge.target);
        if (!targetNode) continue;
        const td = targetNode.data as unknown as BlockData;
        const cfg = td.config || {};

        if (td.label === 'Hareket Ettir') {
          actions.push(`Nimble.move(this, ${cfg.x || '100'} * dt, ${cfg.y || '0'} * dt);`);
        } else if (td.label === 'Döndür') {
          actions.push(`Nimble.setRotation(this, Nimble.getRotation(this) + ${cfg.derece || '90'} * dt);`);
        } else if (td.label === 'Ölçekle') {
          actions.push(`Nimble.setScale(this, ${cfg.x || '1'}, ${cfg.y || '1'});`);
        } else if (td.label === 'Renk Değiştir') {
          actions.push(`Nimble.setColor(this, "${cfg.renk || '#ff0000'}");`);
        } else if (td.label === 'Sil') {
          actions.push(`Nimble.destroy(this);`);
        } else if (td.label === 'Yazdır') {
          actions.push(`Nimble.log("${cfg.metin || 'Merhaba'}");`);
        } else if (td.label === 'Değişken Yaz') {
          actions.push(`var ${cfg.isim || 'degisken'} = ${cfg.değer || '0'};`);
        } else if (td.label === 'Değişken Artır') {
          actions.push(`${cfg.isim || 'degisken'} += ${cfg.miktar || '1'};`);
        }
      }

      if (actions.length === 0) continue;

      if (ed.label === 'Oyun Başladığında') {
        lines.push(`// Blok: Oyun Başladığında`);
        lines.push(`(function() {`);
        actions.forEach(a => lines.push(`  ${a}`));
        lines.push(`})();`);
      } else if (ed.label === 'Her Kare') {
        lines.push(`// Blok: Her Kare`);
        lines.push(`function blockUpdate(dt) {`);
        actions.forEach(a => lines.push(`  ${a}`));
        lines.push(`}`);
      }
    }

    const code = lines.join('\n');
    useEditorStore.getState().setBlockScriptContent(code);
    saveBlockGraphToAsset();
    addConsoleMessage('log', `Blok grafik derlendi — ${nodes.length} blok, ${edges.length} bağlantı`);
  }, [nodes, edges, addConsoleMessage, saveBlockGraphToAsset]);

  const filteredBlocks = useMemo(() => {
    return BLOCK_LIBRARY.filter(b => {
      if (paletteCategory !== 'all' && b.category !== paletteCategory) return false;
      if (paletteSearch) {
        const s = paletteSearch.toLowerCase();
        return b.label.toLowerCase().includes(s) || b.description.toLowerCase().includes(s);
      }
      return true;
    });
  }, [paletteCategory, paletteSearch]);

  const selectedNode = selectedNodeId ? nodes.find(n => n.id === selectedNodeId) : null;
  const selectedData = selectedNode ? (selectedNode.data as unknown as BlockData) : null;

  const asset = project?.assets[activeScriptId || ''];
  const isNimbleFile = asset?.type === 'nimble';

  return (
    <div className="h-full w-full relative">
      {!isNimbleFile && !activeScriptId ? (
        <div className="h-full flex flex-col items-center justify-center gap-3 text-text-muted">
          <div className="text-[32px] opacity-30">⊡</div>
          <div className="text-[12px]">Bir .nimble dosyası açın veya yeni oluşturun</div>
        </div>
      ) : (
        <>
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onNodeClick={(_, node) => setSelectedNodeId(node.id)}
            onPaneClick={() => setSelectedNodeId(null)}
            nodeTypes={nodeTypes}
            fitView
            className="bg-[#0a0a14]"
            defaultEdgeOptions={{ type: 'smoothstep', animated: true }}
            deleteKeyCode={['Delete', 'Backspace']}
          >
            <Controls className="!bg-panel !border-border !rounded !shadow-lg" position="bottom-left" />
            <MiniMap
              className="!bg-panel !border-border !rounded"
              nodeColor={(n) => {
                const d = n.data as unknown as BlockData;
                return CATEGORY_META[d.category]?.color || '#666';
              }}
              maskColor="rgba(0,0,0,0.7)"
              position="bottom-right"
            />
            <Background variant={BackgroundVariant.Dots} gap={20} size={1} color="rgba(255,255,255,0.03)" />

            <Panel position="top-left">
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-accent font-mono font-bold px-2">{activeScriptName}</span>
              </div>
            </Panel>
          </ReactFlow>

          <div className="absolute top-3 left-3 flex gap-1.5 z-10">
            <button
              onClick={() => setShowPalette(!showPalette)}
              className="h-8 px-3 rounded bg-panel border border-border text-[11px] text-text-secondary
                         hover:bg-surface-hover hover:text-text-primary cursor-pointer transition-colors flex items-center gap-1.5 shadow-lg"
            >
              <span className="text-accent font-bold">+</span> Blok Ekle
            </button>
            <button
              onClick={compileAndRun}
              className="h-8 px-3 rounded border text-[11px] cursor-pointer transition-colors flex items-center gap-1.5 shadow-lg"
              style={{ background: CATEGORY_META.event.headerBg + '30', borderColor: CATEGORY_META.event.color, color: CATEGORY_META.event.color }}
            >
              ⚡ Derle
            </button>
            {selectedNodeId && (
              <button
                onClick={deleteSelected}
                className="h-8 px-3 rounded bg-error/20 border border-error/50 text-[11px] text-error
                           hover:bg-error/30 cursor-pointer transition-colors flex items-center gap-1.5 shadow-lg"
              >
                ✕ Sil
              </button>
            )}
          </div>

          {showPalette && (
            <div className="absolute top-12 left-3 w-80 bg-panel border border-border rounded-lg shadow-2xl z-20 flex flex-col max-h-[500px]">
              <div className="p-2 border-b border-border">
                <input
                  type="text"
                  value={paletteSearch}
                  onChange={e => setPaletteSearch(e.target.value)}
                  placeholder="Blok ara..."
                  className="w-full h-7 bg-input border border-border rounded px-2.5 text-[11px] text-text-primary outline-none focus:border-accent"
                  autoFocus
                />
              </div>
              <div className="flex items-center gap-1 p-2 border-b border-border overflow-x-auto flex-shrink-0">
                {(['all', 'event', 'flow', 'action', 'logic', 'math', 'variable', 'function'] as const).map(cat => (
                  <button
                    key={cat}
                    onClick={() => setPaletteCategory(cat)}
                    className={`px-2 py-0.5 rounded text-[10px] cursor-pointer transition-colors whitespace-nowrap ${
                      paletteCategory === cat
                        ? 'text-white'
                        : 'bg-surface text-text-muted hover:text-text-secondary'
                    }`}
                    style={paletteCategory === cat ? { background: cat === 'all' ? '#555' : CATEGORY_META[cat].headerBg } : undefined}
                  >
                    {cat === 'all' ? 'Tümü' : CATEGORY_META[cat].label}
                  </button>
                ))}
              </div>
              <div className="overflow-y-auto p-1.5 flex flex-col gap-0.5">
                {filteredBlocks.length === 0 && (
                  <div className="text-[11px] text-text-muted text-center py-4">Sonuç bulunamadı</div>
                )}
                {filteredBlocks.map((template) => {
                  const cat = CATEGORY_META[template.category];
                  return (
                    <button
                      key={template.id}
                      onClick={() => addBlock(template)}
                      className="flex items-center gap-2.5 p-2 rounded text-left hover:bg-surface-hover cursor-pointer transition-colors group"
                    >
                      <div className="w-2 h-6 rounded-sm flex-shrink-0" style={{ background: cat.color }} />
                      <div className="flex flex-col min-w-0">
                        <span className="text-[11px] text-text-primary truncate group-hover:text-white">{template.label}</span>
                        <span className="text-[9px] text-text-muted truncate">{template.description}</span>
                      </div>
                      <span className="ml-auto text-[8px] px-1.5 py-0.5 rounded opacity-0 group-hover:opacity-100 transition-opacity"
                        style={{ background: cat.color + '30', color: cat.color }}>
                        {cat.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {selectedData && (
            <div className="absolute top-3 right-3 w-60 bg-panel border border-border rounded-lg shadow-2xl z-20">
              <div className="px-3 py-2 border-b border-border flex items-center gap-2">
                <div className="w-2 h-2 rounded-full" style={{ background: CATEGORY_META[selectedData.category].color }} />
                <span className="text-[11px] font-bold text-text-primary">{selectedData.label}</span>
              </div>
              <div className="p-3 flex flex-col gap-2">
                <div className="text-[10px] text-text-muted">{selectedData.description}</div>
                {selectedData.config && Object.entries(selectedData.config).map(([key, value]) => (
                  <div key={key} className="flex flex-col gap-0.5">
                    <span className="text-[10px] text-text-secondary">{key}</span>
                    <input
                      type="text"
                      value={value}
                      onChange={(e) => {
                        const newNodes = nodes.map(n => {
                          if (n.id !== selectedNodeId) return n;
                          const d = n.data as unknown as BlockData;
                          return {
                            ...n,
                            data: { ...d, config: { ...d.config, [key]: e.target.value } } as unknown as BlockData,
                          };
                        });
                        setNodes(newNodes);
                      }}
                      className="w-full h-6 bg-input border border-border rounded px-2 text-[10px] text-text-primary outline-none focus:border-accent"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
