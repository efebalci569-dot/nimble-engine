'use client';

import { useState } from 'react';
import { createTemplateProject } from '@/lib/engine/templates';
import { downloadGameHtml } from '@/lib/export-html';

export function ExampleGameButton() {
  const [state, setState] = useState<'idle' | 'busy' | 'done' | 'error'>('idle');
  return (
    <button
      type="button"
      className="btn-ghost"
      disabled={state === 'busy'}
      onClick={async () => {
        setState('busy');
        try { await downloadGameHtml(createTemplateProject('platformer')); setState('done'); }
        catch { setState('error'); }
      }}
    >
      {state === 'busy' ? 'Hazırlanıyor…' : state === 'done' ? 'İndirildi' : state === 'error' ? 'Runtime bulunamadı' : 'HTML olarak indir'}
    </button>
  );
}

export function CopyCommand({ command }: { command: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <span className="cmd">
      <code>{command}</code>
      <button
        type="button"
        onClick={() => { navigator.clipboard?.writeText(command).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1400); }); }}
        aria-label={`${command} komutunu kopyala`}
      >
        {copied ? 'Kopyalandı' : 'Kopyala'}
      </button>
    </span>
  );
}
