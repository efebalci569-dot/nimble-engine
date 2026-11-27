'use client';

// Tam ekran oyun oynatıcı — editörde kaydedilen projeyi veya bırakılan .nimble dosyasını çalıştırır
import { useEffect, useRef, useState } from 'react';
import { boot, type RuntimeHandle } from '@/lib/engine/runtime-player';
import { createTemplateProject, type TemplateId } from '@/lib/engine/templates';
import type { Project } from '@/lib/engine/types';

export default function PlayPage() {
  const hostRef = useRef<HTMLDivElement>(null);
  const handle = useRef<RuntimeHandle | null>(null);
  const [project, setProject] = useState<Project | null>(null);
  const [started, setStarted] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const load = (): { project: Project | null; error: string } => {
      const demo = new URLSearchParams(window.location.search).get('demo') as TemplateId | null;
      try {
        if (demo === 'platformer' || demo === 'dungeon') return { project: createTemplateProject(demo), error: '' };
        const raw = localStorage.getItem('nimble-project');
        if (raw) return { project: JSON.parse(raw) as Project, error: '' };
        return { project: null, error: 'Kayıtlı proje yok. Editörde Ctrl+S ile kaydedin veya buraya bir .nimble dosyası bırakın.' };
      } catch { return { project: null, error: 'Proje okunamadı.' }; }
    };
    const r = load();
    /* eslint-disable react-hooks/set-state-in-effect -- tarayıcıya özel veri (localStorage) yalnızca istemcide okunur */
    setProject(r.project);
    setError(r.error);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  useEffect(() => () => handle.current?.stop(), []);

  const start = () => {
    if (!project || !hostRef.current) return;
    setStarted(true);
    requestAnimationFrame(() => { handle.current = boot(project, { container: hostRef.current! }); });
  };

  return (
    <div className="fixed inset-0 bg-[#0f0e17]"
      onDragOver={e => e.preventDefault()}
      onDrop={async e => {
        e.preventDefault();
        const f = e.dataTransfer.files[0];
        if (!f) return;
        try { setProject(JSON.parse(await f.text())); setError(''); } catch { setError('Geçersiz dosya'); }
      }}>
      <div ref={hostRef} className="absolute inset-0" />
      {!started && (
        <button onClick={start} disabled={!project}
          className="absolute inset-0 flex flex-col items-center justify-center gap-5 text-[#e8e8f0] font-mono cursor-pointer disabled:cursor-default">
          <span className="text-2xl tracking-wide text-white">{project?.name ?? 'Nimble Player'}</span>
          {project && <span className="px-6 py-2.5 border-2 border-[#e8e8f0] shadow-[4px_4px_0_#4fa3ff] text-sm tracking-[0.2em]">▶ OYNA</span>}
          {error && <span className="text-xs text-[#9a9cb8] max-w-sm text-center">{error}</span>}
          <span className="text-[11px] text-[#5c5f7a]">Ok tuşları / WASD · Space zıpla · Gamepad destekli</span>
        </button>
      )}
    </div>
  );
}
