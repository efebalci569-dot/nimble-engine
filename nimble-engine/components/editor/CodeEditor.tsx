'use client';

import dynamic from 'next/dynamic';
import { useEditorStore } from '@/lib/store/editor-store';
import { NIMBLE_DTS } from '@/lib/engine/api-docs';
import { loader, type OnMount, type BeforeMount } from '@monaco-editor/react';
import { FileCode2 } from 'lucide-react';

// Güvenlik: Monaco'yu CDN yerine sitenin kendisinden yükle (scripts/copy-monaco.mjs)
loader.config({ paths: { vs: '/monaco/vs' } });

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

// Editörün paletine uyan kod teması
const defineTheme: BeforeMount = (monaco) => {
  monaco.editor.defineTheme('nimble-night', {
    base: 'vs-dark',
    inherit: true,
    rules: [
      { token: 'comment', foreground: '6f6b8a', fontStyle: 'italic' },
      { token: 'keyword', foreground: 'a99bff' },
      { token: 'string', foreground: 'b8e986' },
      { token: 'number', foreground: 'f2b134' },
      { token: 'identifier', foreground: 'e4e2f0' },
      { token: 'type', foreground: '7fd4ff' },
      { token: 'delimiter', foreground: '9b98b3' },
    ],
    colors: {
      'editor.background': '#15141d',
      'editor.foreground': '#e4e2f0',
      'editorLineNumber.foreground': '#4a475f',
      'editorLineNumber.activeForeground': '#aeabc4',
      'editor.lineHighlightBackground': '#1d1c28',
      'editor.lineHighlightBorder': '#00000000',
      'editor.selectionBackground': '#2b3566',
      'editorCursor.foreground': '#f2b134',
      'editorIndentGuide.background1': '#24232f',
      'editorIndentGuide.activeBackground1': '#3c3953',
      'editorGutter.background': '#15141d',
      'editorWidget.background': '#1f1e2b',
      'editorWidget.border': '#3c3953',
      'editorSuggestWidget.background': '#1f1e2b',
      'editorSuggestWidget.border': '#3c3953',
      'editorSuggestWidget.selectedBackground': '#2b3566',
      'scrollbarSlider.background': '#36344a80',
      'scrollbarSlider.hoverBackground': '#4a4766a0',
    },
  });
};

const MonacoEditor = dynamic(() => import('@monaco-editor/react'), { ssr: false });

export default function CodeEditor() {
  const { scriptContent, setScriptContent, activeScriptName } = useEditorStore();

  return (
    <div className="h-full w-full flex flex-col">
      <div className="h-8 flex items-center gap-2 px-3 border-b border-border flex-shrink-0 bg-panel">
        <FileCode2 size={14} className="text-gold" />
        <span className="text-[12px] text-text-primary">{activeScriptName || 'main.js'}</span>
        <span className="ml-auto text-[11px] text-text-muted">Otomatik kaydedilir</span>
      </div>
      <div className="flex-1 min-h-0">
        <MonacoEditor
          language="javascript"
          value={scriptContent}
          onChange={(value) => setScriptContent(value || '')}
          onMount={handleMount}
          beforeMount={defineTheme}
          theme="nimble-night"
          options={{
            fontSize: 13,
            lineHeight: 20,
            fontFamily: 'var(--font-code), "Cascadia Code", Consolas, monospace',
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
