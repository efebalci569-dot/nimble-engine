'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useEditorStore, type EditorTab } from '@/lib/store/editor-store';
import { Code2, Workflow, Terminal, Grid2x2, AudioLines, BookOpen, Search, CircleX, TriangleAlert, Eraser, ChevronRight, type LucideIcon } from 'lucide-react';
import { Tabs, Empty } from '@/components/ui/kit';

export default function BottomPanel() {
  const { editorTab, setEditorTab, consoleMessages, activeScriptName, activeScriptId, scriptContent, updateAssetContent, project } = useEditorStore();

  const tabs = useMemo(() => {
    const result: { id: EditorTab; label: string; icon: LucideIcon }[] = [];
    if (!project || project.mode === 'code' || project.mode === 'hybrid') result.push({ id: 'code', label: 'Kod', icon: Code2 });
    if (!project || project.mode === 'block' || project.mode === 'hybrid') result.push({ id: 'block', label: 'Blueprint', icon: Workflow });
    result.push({ id: 'console', label: 'Konsol', icon: Terminal });
    result.push({ id: 'pixel', label: 'Piksel', icon: Grid2x2 });
    result.push({ id: 'sound', label: 'Ses', icon: AudioLines });
    result.push({ id: 'api', label: 'API', icon: BookOpen });
    return result;
  }, [project]);
  const errorCount = consoleMessages.filter(m => m.type === 'error').length;

  useEffect(() => {
    if (activeScriptId && scriptContent !== undefined) {
      const timeout = setTimeout(() => {
        updateAssetContent(activeScriptId, scriptContent);
      }, 500);
      return () => clearTimeout(timeout);
    }
  }, [scriptContent, activeScriptId, updateAssetContent]);

  useEffect(() => {
    if (project && tabs.length > 0 && !tabs.find(t => t.id === editorTab)) {
      setEditorTab(tabs[0].id);
    }
  }, [project?.mode, editorTab, project, setEditorTab, tabs]);

  return (
    <div className="flex flex-col h-full bg-panel">
      <div className="h-[34px] flex items-stretch border-b border-border flex-shrink-0 pl-1 pr-2">
        <Tabs value={editorTab} onChange={setEditorTab}
          tabs={tabs.map(t => ({
            ...t,
            badge: t.id === 'console' && consoleMessages.length > 0
              ? <span className={`ml-0.5 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-semibold inline-flex items-center justify-center ${errorCount ? 'bg-error/20 text-error' : 'bg-surface-hover text-text-muted'}`}>{errorCount || consoleMessages.length}</span>
              : undefined,
          }))} />
        {(editorTab === 'code' || editorTab === 'block') && activeScriptName && (
          <div className="ml-auto flex items-center gap-1.5 text-[12px] text-text-muted">
            {editorTab === 'code' ? <Code2 size={13} /> : <Workflow size={13} />}
            <span className="text-text-secondary">{activeScriptName}</span>
          </div>
        )}
      </div>
      <div className="flex-1 min-h-0">
        {editorTab === 'code' && <CodeEditorPanel />}
        {editorTab === 'block' && <BlockEditorLazy />}
        {editorTab === 'console' && <ConsolePanel />}
        {editorTab === 'pixel' && <PixelEditorLazy />}
        {editorTab === 'sound' && <SoundLabLazy />}
        {editorTab === 'api' && <ApiReference />}
      </div>
    </div>
  );
}

function CodeEditorPanel() {
  return (
    <div className="h-full w-full flex flex-col">
      <div className="flex-1 min-h-0">
        <LazyMonaco />
      </div>
    </div>
  );
}

import dynamic from 'next/dynamic';
const LazyMonaco = dynamic(() => import('./CodeEditor'), { ssr: false });
const BlockEditorLazy = dynamic(() => import('./BlockEditor'), { ssr: false });
const PixelEditorLazy = dynamic(() => import('./PixelEditor'), { ssr: false });
const SoundLabLazy = dynamic(() => import('./SoundLab'), { ssr: false });

import { API_GROUPS } from '@/lib/engine/api-docs';
import { useState } from 'react';

function ApiReference() {
  const [q, setQ] = useState('');
  const groups = API_GROUPS.map(g => ({ ...g, items: g.items.filter(i => !q || (i.sig + i.desc).toLowerCase().includes(q.toLowerCase())) })).filter(g => g.items.length);
  return (
    <div className="flex flex-col h-full">
      <div className="h-10 flex items-center gap-3 px-3 border-b border-border flex-shrink-0">
        <div className="relative w-80">
          <Search size={13} className="absolute left-2 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none" />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Ara: raycast, tween, sfx" aria-label="API'de ara"
            className="h-[26px] w-full bg-input border border-border rounded-md pl-7 pr-2 text-[12px] text-text-primary outline-none focus:border-accent" />
        </div>
        <span className="text-[12px] text-text-muted">Kod editöründe <code className="text-gold">Nimble.</code> yazınca bu fonksiyonlar önerilir</span>
      </div>
      <div className="flex-1 overflow-y-auto p-3 columns-2 gap-6">
        {groups.map(g => (
          <div key={g.title} className="break-inside-avoid mb-4">
            <h3 className="text-[12px] font-semibold text-text-primary mb-1.5 mt-0">{g.title}</h3>
            {g.items.map(i => (
              <div key={i.sig} className="py-1.5 border-b border-border/60">
                <code className="block text-[12px] text-[#a99bff] font-mono break-words">{i.sig}</code>
                <span className="text-[12px] text-text-muted">{i.desc}</span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function ConsolePanel() {
  const { consoleMessages, clearConsole } = useEditorStore();
  const errors = consoleMessages.filter(m => m.type === 'error').length;
  const warns = consoleMessages.filter(m => m.type === 'warn').length;
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [consoleMessages]);

  return (
    <div className="flex flex-col h-full">
      <div className="h-9 flex items-center gap-3 px-3 border-b border-border flex-shrink-0 text-[12px]">
        <span className="text-text-secondary">{consoleMessages.length} mesaj</span>
        {errors > 0 && <span className="flex items-center gap-1 text-error"><CircleX size={13} />{errors} hata</span>}
        {warns > 0 && <span className="flex items-center gap-1 text-warning"><TriangleAlert size={13} />{warns} uyarı</span>}
        <button type="button" onClick={clearConsole} className="ml-auto h-6 px-2 rounded-md text-text-muted hover:text-text-primary hover:bg-surface-hover cursor-pointer flex items-center gap-1.5">
          <Eraser size={13} /> Temizle
        </button>
      </div>
      <div ref={scrollRef} className="flex-1 overflow-y-auto font-mono text-[12px]">
        {consoleMessages.length === 0 ? (
          <Empty icon={Terminal} title="Konsol boş" text="Nimble.log ile yazdırdıkların ve oyun hataları burada görünür." />
        ) : consoleMessages.map((msg, i) => (
          <div key={i} className={`flex items-start gap-2.5 px-3 py-1.5 border-b border-border/50 ${
            msg.type === 'log' ? 'text-text-secondary' : msg.type === 'warn' ? 'text-warning bg-warning/5' : 'text-error bg-error/5'
          }`}>
            <span className="text-text-muted text-[11px] w-16 flex-shrink-0 tabular-nums pt-px">{msg.time}</span>
            <span className="w-3.5 flex-shrink-0 pt-0.5">{msg.type === 'log' ? <ChevronRight size={13} className="text-text-muted" /> : msg.type === 'warn' ? <TriangleAlert size={13} /> : <CircleX size={13} />}</span>
            <span className="flex-1 break-words whitespace-pre-wrap">{msg.text}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
