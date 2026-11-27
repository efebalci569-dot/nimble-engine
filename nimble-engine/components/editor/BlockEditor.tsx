'use client';

// ══════════════════════════════════════════════════════════════
//  Blueprint editörü — düğüm tabanlı görsel scriptleme.
//  Beyaz üçgen pinler akışı (ne zaman), turkuaz yuvarlak pinler veriyi (ne ile) taşır.
//  Sağ tık: imlecin olduğu yere blok ekle.
// ══════════════════════════════════════════════════════════════
import { useCallback, useMemo, useState, useEffect, useRef } from 'react';
import {
  ReactFlow, ReactFlowProvider, Controls, Background, BackgroundVariant, MiniMap,
  useNodesState, useEdgesState, addEdge, Handle, Position, useReactFlow,
  type Node, type Edge, type Connection, type NodeProps,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { useEditorStore } from '@/lib/store/editor-store';
import {
  Zap, GitBranch, Play, ToggleLeft, Calculator, Variable, SquareFunction, Plus, Hammer, Trash2, Search, Workflow, MousePointerClick, Check,
  type LucideIcon,
} from 'lucide-react';
import { Button, Empty } from '@/components/ui/kit';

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

const CATEGORY_META: Record<BlockCategory, { label: string; color: string; icon: LucideIcon }> = {
  event:    { label: 'Olaylar',     color: '#c7404f', icon: Zap },
  flow:     { label: 'Akış',        color: '#5b6078', icon: GitBranch },
  action:   { label: 'Eylemler',    color: '#3567d6', icon: Play },
  logic:    { label: 'Mantık',      color: '#2f8f5b', icon: ToggleLeft },
  math:     { label: 'Matematik',   color: '#23868a', icon: Calculator },
  variable: { label: 'Değişkenler', color: '#8a4fd1', icon: Variable },
  function: { label: 'Fonksiyonlar', color: '#b07a1f', icon: SquareFunction },
};
const CATEGORY_ORDER: BlockCategory[] = ['event', 'flow', 'action', 'logic', 'math', 'variable', 'function'];

const EXEC_COLOR = '#ecebf4';
const DATA_COLOR = '#5ad1e8';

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


function BlueprintNode({ id, data }: NodeProps<Node<BlockData>>) {
  const bd = data as unknown as BlockData;
  const cat = CATEGORY_META[bd.category] ?? CATEGORY_META.action;
  const Icon = cat.icon;
  const { updateNodeData } = useReactFlow();
  const inputs = bd.inputs || [];
  const outputs = bd.outputs || [];
  const config = bd.config || {};
  const rows = Math.max(inputs.length, outputs.length);
  // Girişlere bağlı olmayan ayarlar (ör. süre, isim) düğümün altında düzenlenir
  const inputKeys = new Set(inputs.map(i => i.name));
  const extraConfig = Object.keys(config).filter(k => !inputKeys.has(k));

  const setConfig = (key: string, value: string) => updateNodeData(id, { config: { ...config, [key]: value } });

  return (
    <div className="rounded-[10px] min-w-[190px] max-w-[280px] shadow-[0_10px_28px_rgba(0,0,0,0.5)]"
      style={{ background: 'rgba(28,27,38,0.96)', border: '1px solid #3a3850' }}>
      <div className="h-8 px-2.5 rounded-t-[9px] flex items-center gap-2"
        style={{ background: `linear-gradient(90deg, ${cat.color} 0%, ${cat.color}cc 100%)` }}>
        <Icon size={13} strokeWidth={2.4} className="text-white/90" />
        <span className="text-[12px] font-semibold text-white truncate">{bd.label}</span>
      </div>
      <div className="py-1.5">
        {Array.from({ length: rows }).map((_, r) => {
          const inp = inputs[r];
          const out = outputs[r];
          return (
            <div key={r} className="relative flex items-center justify-between gap-3 min-h-[26px]">
              <div className="flex items-center gap-1.5 pl-3 min-w-0">
                {inp && (
                  <>
                    <Handle type="target" position={Position.Left} id={`input-${inputs.indexOf(inp)}`}
                      className={inp.type === 'flow' ? 'pin-exec' : 'pin-data'}
                      style={inp.type === 'flow' ? { background: EXEC_COLOR, left: -6 } : { background: '#1c1b26', borderColor: DATA_COLOR, left: -6 }} />
                    {inp.name && <span className="text-[11px] text-text-secondary whitespace-nowrap">{inp.name}</span>}
                    {inp.type === 'data' && config[inp.name] !== undefined && (
                      <input className="nodrag nopan w-16 h-5 bg-input border border-border rounded px-1.5 text-[11px] text-text-primary font-mono outline-none focus:border-accent"
                        value={config[inp.name]} onChange={e => setConfig(inp.name, e.target.value)} aria-label={inp.name} />
                    )}
                  </>
                )}
              </div>
              <div className="flex items-center gap-1.5 pr-3">
                {out && (
                  <>
                    {out.name && <span className="text-[11px] text-text-secondary whitespace-nowrap">{out.name}</span>}
                    <Handle type="source" position={Position.Right} id={`output-${outputs.indexOf(out)}`}
                      className={out.type === 'flow' ? 'pin-exec' : 'pin-data'}
                      style={out.type === 'flow' ? { background: EXEC_COLOR, right: -6 } : { background: '#1c1b26', borderColor: DATA_COLOR, right: -6 }} />
                  </>
                )}
              </div>
            </div>
          );
        })}
        {extraConfig.length > 0 && (
          <div className="mt-1 mx-2 pt-1.5 border-t border-border flex flex-col gap-1">
            {extraConfig.map(k => (
              <label key={k} className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-text-muted">{k}</span>
                <input className="nodrag nopan w-24 h-5 bg-input border border-border rounded px-1.5 text-[11px] text-text-primary font-mono outline-none focus:border-accent"
                  value={config[k]} onChange={e => setConfig(k, e.target.value)} aria-label={k} />
              </label>
            ))}
          </div>
        )}
        {rows === 0 && extraConfig.length === 0 && <div className="h-1" />}
      </div>
    </div>
  );
}

const nodeTypes = { blueprint: BlueprintNode };

function edgeStyle(isFlow: boolean) {
  return { stroke: isFlow ? EXEC_COLOR : DATA_COLOR, strokeWidth: isFlow ? 2.5 : 2, opacity: isFlow ? 0.9 : 0.85 };
}

type Template = typeof BLOCK_LIBRARY[number];

function Palette({ at, onPick, onClose }: { at: { x: number; y: number }; onPick: (t: Template) => void; onClose: () => void }) {
  const [q, setQ] = useState('');
  const list = useMemo(() => {
    const s = q.trim().toLocaleLowerCase('tr');
    return BLOCK_LIBRARY.filter(b => !s || b.label.toLocaleLowerCase('tr').includes(s) || b.description.toLocaleLowerCase('tr').includes(s));
  }, [q]);
  return (
    <div className="absolute z-30 w-72 bg-panel-header border border-border-light/70 rounded-xl shadow-[0_16px_40px_rgba(0,0,0,0.55)] flex flex-col max-h-[420px]"
      style={{ left: at.x, top: at.y }} onMouseDown={e => e.stopPropagation()} onContextMenu={e => e.preventDefault()}>
      <div className="p-2 border-b border-border">
        <div className="relative">
          <Search size={13} className="absolute left-2 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none" />
          <input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="Blok ara" aria-label="Blok ara"
            onKeyDown={e => { if (e.key === 'Escape') onClose(); if (e.key === 'Enter' && list[0]) onPick(list[0]); }}
            className="w-full h-7 bg-input border border-border rounded-md pl-7 pr-2 text-[12px] text-text-primary outline-none focus:border-accent" />
        </div>
      </div>
      <div className="overflow-y-auto p-1">
        {list.length === 0 && <div className="text-[12px] text-text-muted text-center py-6">“{q}” ile eşleşen blok yok</div>}
        {CATEGORY_ORDER.map(c => {
          const items = list.filter(b => b.category === c);
          if (!items.length) return null;
          const meta = CATEGORY_META[c];
          const CIcon = meta.icon;
          return (
            <div key={c} className="mb-1">
              <div className="flex items-center gap-1.5 px-2 pt-2 pb-1 text-[11px] text-text-muted">
                <CIcon size={12} style={{ color: meta.color }} /> {meta.label}
              </div>
              {items.map(t => (
                <button type="button" key={t.id} onClick={() => onPick(t)}
                  className="w-full flex items-center gap-2 px-2 h-8 rounded-md text-left hover:bg-accent group cursor-pointer">
                  <span className="w-1 h-4 rounded-full flex-shrink-0" style={{ background: meta.color }} />
                  <span className="text-[12px] text-text-primary group-hover:text-white truncate">{t.label}</span>
                  <span className="ml-auto text-[11px] text-text-muted group-hover:text-white/70 truncate max-w-[45%]">{t.description}</span>
                </button>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function BlueprintCanvas() {
  const {
    activeBlockNodes, activeBlockEdges, setBlockNodes, setBlockEdges,
    activeScriptId, activeScriptName, addConsoleMessage,
    project, saveBlockGraphToAsset,
  } = useEditorStore();
  const { screenToFlowPosition } = useReactFlow();
  const wrapRef = useRef<HTMLDivElement>(null);

  const [nodes, setNodes, onNodesChange] = useNodesState(activeBlockNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(activeBlockEdges);
  const [palette, setPalette] = useState<{ x: number; y: number; flow: { x: number; y: number } } | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [compiledAt, setCompiledAt] = useState<number | null>(null);
  const lastScriptIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (activeScriptId !== lastScriptIdRef.current) {
      lastScriptIdRef.current = activeScriptId;
      setNodes(activeBlockNodes);
      setEdges(activeBlockEdges);
    }
  }, [activeScriptId, activeBlockNodes, activeBlockEdges, setNodes, setEdges]);

  useEffect(() => { if (activeScriptId) setBlockNodes(nodes); }, [nodes, activeScriptId, setBlockNodes]);
  useEffect(() => { if (activeScriptId) setBlockEdges(edges); }, [edges, activeScriptId, setBlockEdges]);

  const isFlowHandle = useCallback((nodeId: string | null, handle: string | null | undefined) => {
    const n = nodes.find(x => x.id === nodeId);
    if (!n || !handle) return false;
    const d = n.data as unknown as BlockData;
    const idx = Number(handle.split('-')[1]);
    return (handle.startsWith('output') ? d.outputs[idx] : d.inputs[idx])?.type === 'flow';
  }, [nodes]);

  const onConnect = useCallback((connection: Connection) => {
    const flow = isFlowHandle(connection.source, connection.sourceHandle);
    setEdges(eds => addEdge({ ...connection, type: 'default', animated: false, style: edgeStyle(flow) }, eds));
  }, [setEdges, isFlowHandle]);

  // Akış pini yalnızca akış pinine, veri pini yalnızca veri pinine bağlanır
  const isValidConnection = useCallback((c: Connection | Edge) =>
    c.source !== c.target && isFlowHandle(c.source, c.sourceHandle) === isFlowHandle(c.target, c.targetHandle), [isFlowHandle]);

  // Eski projelerdeki kesikli/animasyonlu bağlantıları yeni görünüme çevir
  const styledEdges = useMemo(() => edges.map(e => ({ ...e, type: 'default', animated: false, style: edgeStyle(isFlowHandle(e.source, e.sourceHandle)) })), [edges, isFlowHandle]);

  const addBlock = useCallback((template: Template, pos?: { x: number; y: number }) => {
    const position = pos ?? (() => {
      const r = wrapRef.current?.getBoundingClientRect();
      return screenToFlowPosition({ x: (r?.left ?? 0) + (r?.width ?? 600) / 2 - 90, y: (r?.top ?? 0) + (r?.height ?? 400) / 2 - 40 });
    })();
    const newNode: Node = {
      id: crypto.randomUUID(),
      type: 'blueprint',
      position,
      data: {
        label: template.label, category: template.category, description: template.description,
        inputs: template.inputs.map(i => ({ ...i })), outputs: template.outputs.map(o => ({ ...o })),
        config: template.config ? { ...template.config } : {},
      } as unknown as BlockData,
    };
    setNodes(nds => [...nds, newNode]);
    setPalette(null);
    setCompiledAt(null);
  }, [setNodes, screenToFlowPosition]);

  const openPaletteAt = (clientX: number, clientY: number) => {
    const r = wrapRef.current?.getBoundingClientRect();
    if (!r) return;
    setPalette({ x: Math.min(clientX - r.left, r.width - 296), y: Math.min(clientY - r.top, r.height - 300), flow: screenToFlowPosition({ x: clientX, y: clientY }) });
  };

  const deleteSelected = useCallback(() => {
    if (!selectedNodeId) return;
    setNodes(nds => nds.filter(n => n.id !== selectedNodeId));
    setEdges(eds => eds.filter(e => e.source !== selectedNodeId && e.target !== selectedNodeId));
    setSelectedNodeId(null);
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


  const compile = () => { compileAndRun(); setCompiledAt(Date.now()); };

  const selectedNode = selectedNodeId ? nodes.find(n => n.id === selectedNodeId) : null;
  const selectedData = selectedNode ? (selectedNode.data as unknown as BlockData) : null;
  const asset = project?.assets[activeScriptId || ''];
  const isNimbleFile = asset?.type === 'nimble';

  if (!isNimbleFile && !activeScriptId) {
    return <Empty icon={Workflow} title="Açık bir Blueprint yok" text="Proje panelinde bir .nimble dosyasına çift tıkla ya da sağ tıklayıp yeni bir Blueprint oluştur." />;
  }

  return (
    <div ref={wrapRef} className="h-full w-full relative bp-canvas" style={{ background: '#15141d' }}
      onContextMenu={e => { e.preventDefault(); openPaletteAt(e.clientX, e.clientY); }}>
      <ReactFlow
        nodes={nodes}
        edges={styledEdges}
        onNodesChange={c => { onNodesChange(c); if (c.some(x => x.type !== 'select' && x.type !== 'dimensions')) setCompiledAt(null); }}
        onEdgesChange={c => { onEdgesChange(c); setCompiledAt(null); }}
        onConnect={c => { onConnect(c); setCompiledAt(null); }}
        isValidConnection={isValidConnection}
        onNodeClick={(_, node) => setSelectedNodeId(node.id)}
        onPaneClick={() => { setSelectedNodeId(null); setPalette(null); }}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{ padding: 0.3, maxZoom: 1 }}
        minZoom={0.2}
        defaultEdgeOptions={{ type: 'default' }}
        connectionLineStyle={{ stroke: EXEC_COLOR, strokeWidth: 2, opacity: 0.6 }}
        deleteKeyCode={['Delete', 'Backspace']}
        proOptions={{ hideAttribution: true }}
      >
        <Background id="bp-minor" variant={BackgroundVariant.Lines} gap={16} lineWidth={1} color="rgba(255,255,255,0.028)" />
        <Background id="bp-major" variant={BackgroundVariant.Lines} gap={128} lineWidth={1} color="rgba(255,255,255,0.07)" />
        <Controls position="bottom-left" showInteractive={false} />
        <MiniMap position="bottom-right" pannable zoomable
          nodeColor={n => CATEGORY_META[(n.data as unknown as BlockData).category]?.color || '#666'}
          nodeBorderRadius={4} maskColor="rgba(10,9,15,0.65)" />
      </ReactFlow>

      {/* Üst araç çubuğu */}
      <div className="absolute top-3 left-3 right-3 flex items-center gap-2 z-10 pointer-events-none">
        <div className="pointer-events-auto flex items-center gap-1 p-1 rounded-lg bg-panel/95 border border-border shadow-[0_6px_18px_rgba(0,0,0,0.35)]">
          <Button size="sm" icon={Plus} variant="ghost" onClick={() => { const r = wrapRef.current?.getBoundingClientRect(); if (r) openPaletteAt(r.left + 16, r.top + 52); }}>Blok ekle</Button>
          <Button size="sm" icon={compiledAt ? Check : Hammer} variant={compiledAt ? 'ghost' : 'primary'} onClick={compile}
            title="Blueprint'i oyunun çalıştıracağı koda dönüştür">
            {compiledAt ? 'Derlendi' : 'Derle'}
          </Button>
          {selectedNodeId && <Button size="sm" icon={Trash2} variant="danger" onClick={deleteSelected}>Sil</Button>}
        </div>
        <div className="ml-auto flex items-center gap-1.5 text-[12px] text-text-muted bg-panel/80 rounded-md px-2 h-7">
          <MousePointerClick size={13} /> Sağ tık: blok ekle
        </div>
      </div>

      {palette && <Palette at={palette} onPick={t => addBlock(t, palette.flow)} onClose={() => setPalette(null)} />}

      {selectedData && (
        <aside className="absolute top-14 right-3 w-64 bg-panel-header border border-border-light/70 rounded-xl shadow-[0_16px_40px_rgba(0,0,0,0.5)] z-20 overflow-hidden"
          onContextMenu={e => e.stopPropagation()}>
          <div className="h-9 px-3 flex items-center gap-2" style={{ background: CATEGORY_META[selectedData.category]?.color }}>
            <span className="text-[12px] font-semibold text-white truncate">{selectedData.label}</span>
            <span className="ml-auto text-[11px] text-white/75">{CATEGORY_META[selectedData.category]?.label}</span>
          </div>
          <div className="p-3 flex flex-col gap-2">
            <p className="text-[12px] text-text-secondary m-0">{selectedData.description}</p>
            {selectedData.config && Object.entries(selectedData.config).map(([key, value]) => (
              <label key={key} className="flex flex-col gap-1">
                <span className="text-[11px] text-text-muted">{key}</span>
                <input type="text" value={value}
                  onChange={e => {
                    setNodes(nodes.map(n => {
                      if (n.id !== selectedNodeId) return n;
                      const d = n.data as unknown as BlockData;
                      return { ...n, data: { ...d, config: { ...d.config, [key]: e.target.value } } as unknown as BlockData };
                    }));
                    setCompiledAt(null);
                  }}
                  className="w-full h-[26px] bg-input border border-border rounded-md px-2 text-[12px] text-text-primary font-mono outline-none focus:border-accent" />
              </label>
            ))}
          </div>
        </aside>
      )}

      {nodes.length === 0 && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="text-center">
            <Workflow size={26} className="text-text-muted mx-auto mb-2" strokeWidth={1.5} />
            <div className="text-[13px] text-text-secondary font-medium">{activeScriptName} boş</div>
            <div className="text-[12px] text-text-muted mt-1">Sağ tıklayıp bir olay bloğuyla başla, ör. “Oyun Başladığında”.</div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function BlockEditor() {
  return (
    <ReactFlowProvider>
      <BlueprintCanvas />
    </ReactFlowProvider>
  );
}
