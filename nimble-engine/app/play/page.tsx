'use client';

// Tam ekran oyun oynatıcı — kaydedilen projeyi veya bırakılan .nimble dosyasını çalıştırır.
// Güvenlik: oyun, site verilerine erişemeyen izole bir kum havuzunda (sandbox iframe) çalışır.
import { useEffect, useRef, useState } from 'react';
import SandboxedGame, { type SandboxedGameHandle } from '@/components/sandbox/SandboxedGame';
import { createTemplateProject, type TemplateId } from '@/lib/engine/templates';
import type { Project } from '@/lib/engine/types';
import { parseProjectText, checkFileSize, ValidationError } from '@/lib/security/project-validate';

export default function PlayPage() {
  const gameRef = useRef<SandboxedGameHandle>(null);
  const [project, setProject] = useState<Project | null>(null);
  const [started, setStarted] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const load = (): { project: Project | null; error: string } => {
      const demo = new URLSearchParams(window.location.search).get('demo') as TemplateId | null;
      try {
        if (demo === 'platformer' || demo === 'dungeon') return { project: createTemplateProject(demo), error: '' };
        const raw = localStorage.getItem('nimble-project');
        if (raw) return { project: parseProjectText(raw), error: '' };
        return { project: null, error: 'Kayıtlı proje yok. Editörde Ctrl+S ile kaydedin veya buraya bir .nimble dosyası bırakın.' };
      } catch (err) { return { project: null, error: err instanceof ValidationError ? err.message : 'Proje okunamadı.' }; }
    };
    const r = load();
    /* eslint-disable react-hooks/set-state-in-effect -- tarayıcıya özel veri (localStorage) yalnızca istemcide okunur */
    setProject(r.project);
    setError(r.error);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  const start = () => {
    if (!project) return;
    setStarted(true);
    requestAnimationFrame(() => gameRef.current?.focus());
  };

  return (
    <div className="fixed inset-0 bg-[#0f0e17]"
      onDragOver={e => e.preventDefault()}
      onDrop={async e => {
        e.preventDefault();
        const f = e.dataTransfer.files[0];
        if (!f) return;
        const tooBig = checkFileSize(f, 'project');
        if (tooBig) { setError(tooBig); return; }
        try { setProject(parseProjectText(await f.text())); setError(''); setStarted(false); }
        catch (err) { setError(err instanceof ValidationError ? err.message : 'Geçersiz dosya'); }
      }}>
      {started && project && (
        <SandboxedGame ref={gameRef} project={project} title={project.name} className="absolute inset-0 w-full h-full" />
      )}
      {!started && (
        <button onClick={start} disabled={!project}
          className="absolute inset-0 flex flex-col items-center justify-center gap-5 text-[#e8e8f0] font-mono cursor-pointer disabled:cursor-default">
          <span className="text-2xl tracking-wide text-white">{project?.name ?? 'Nimble Player'}</span>
          {project && <span className="px-6 py-2.5 border-2 border-[#e8e8f0] shadow-[4px_4px_0_#4fa3ff] text-sm tracking-[0.2em]">▶ OYNA</span>}
          {error && <span className="text-xs text-[#9a9cb8] max-w-sm text-center">{error}</span>}
          <span className="text-[11px] text-[#5c5f7a]">Ok tuşları / WASD · Space zıpla · Gamepad destekli</span>
          <span className="text-[11px] text-[#5c5f7a] max-w-sm text-center">Oyun, site verilerine erişemeyen izole bir alanda çalışır.</span>
        </button>
      )}
    </div>
  );
}
