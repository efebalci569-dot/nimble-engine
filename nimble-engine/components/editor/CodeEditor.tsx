'use client';

import dynamic from 'next/dynamic';
import { useEditorStore } from '@/lib/store/editor-store';
import { NIMBLE_DTS } from '@/lib/engine/api-docs';
import type { OnMount } from '@monaco-editor/react';

let typingsInstalled = false;
const handleMount: OnMount = (_editor, monaco) => {
  if (typingsInstalled) return;
  typingsInstalled = true;
  // Nimble API otomatik tamamlama; @property satırları özel söz dizimi olduğu için sözdizimi uyarıları kapalı
  const js = monaco.languages.typescript.javascriptDefaults;
  js.addExtraLib(NIMBLE_DTS, 'ts:nimble.d.ts');
  js.setDiagnosticsOptions({ noSemanticValidation: true, noSyntaxValidation: true });
  js.setCompilerOptions({ allowNonTsExtensions: true, target: monaco.languages.typescript.ScriptTarget.ES2020, checkJs: false });
};

const MonacoEditor = dynamic(() => import('@monaco-editor/react'), { ssr: false });

export default function CodeEditor() {
  const { scriptContent, setScriptContent, activeScriptName } = useEditorStore();

  return (
    <div className="h-full w-full flex flex-col">
      <div className="h-7 flex items-center justify-between px-3 border-b border-border flex-shrink-0 bg-panel-header">
        <span className="text-[10px] text-text-muted">{activeScriptName || 'main.js'}</span>
        <span className="text-[10px] text-text-muted">JavaScript</span>
      </div>
      <div className="flex-1 min-h-0">
        <MonacoEditor
          language="javascript"
          value={scriptContent}
          onChange={(value) => setScriptContent(value || '')}
          onMount={handleMount}
          theme="vs-dark"
          options={{
            fontSize: 12,
            fontFamily: 'var(--font-geist-mono), "Cascadia Code", Consolas, monospace',
            minimap: { enabled: false },
            scrollBeyondLastLine: false,
            padding: { top: 8, bottom: 8 },
            lineNumbers: 'on',
            renderLineHighlight: 'line',
            automaticLayout: true,
            tabSize: 2,
            wordWrap: 'on',
            smoothScrolling: true,
            cursorBlinking: 'smooth',
            cursorSmoothCaretAnimation: 'on',
            bracketPairColorization: { enabled: true },
            suggest: { showKeywords: true, showSnippets: true },
            quickSuggestions: true,
            folding: true,
            formatOnPaste: true,
            formatOnType: true,
          }}
        />
      </div>
    </div>
  );
}
