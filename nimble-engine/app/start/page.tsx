'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useEditorStore } from '@/lib/store/editor-store';
import { TEMPLATES } from '@/lib/engine/templates';
import Link from 'next/link';

export default function Home() {
  const router = useRouter();
  const { project, setShowNewProjectModal, showNewProjectModal, createProject, loadProject, createProjectFromTemplate, importProjectJson } = useEditorStore();
  const [hasSavedProject, setHasSavedProject] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHasSavedProject(!!localStorage.getItem('nimble-project'));
    setMounted(true);
  }, []);

  // Sadece bu sayfada yeni bir proje açıldığında editöre geç (Dosya → Yeni Proje ile geri dönülebilsin)
  const [initialProject] = useState(project);
  useEffect(() => {
    if (project && project !== initialProject) {
      router.push('/editor');
    }
  }, [project, router, initialProject]);

  return (
    <div className="h-screen w-screen flex flex-col items-center justify-center bg-background relative overflow-hidden">
      <div className="absolute inset-0 opacity-[0.03]" style={{
        backgroundImage: 'radial-gradient(circle at 1px 1px, rgba(255,255,255,0.15) 1px, transparent 0)',
        backgroundSize: '32px 32px',
      }} />

      <div className="relative z-10 flex flex-col items-center gap-12">
        <div className="flex flex-col items-center gap-3">
          <div className="flex items-center gap-3">
            <span className="text-5xl text-accent">◆</span>
            <div className="text-5xl font-bold tracking-tight text-foreground">
              Nimble Engine
            </div>
          </div>
          <div className="text-sm text-text-secondary tracking-widest uppercase">
            2D Oyun Motoru
          </div>
        </div>

        <div className="flex flex-col gap-3 w-64">
          <button
            onClick={() => setShowNewProjectModal(true)}
            className="h-11 rounded-md bg-accent text-white text-sm font-medium
                       hover:bg-accent-hover transition-colors cursor-pointer"
          >
            Yeni Proje
          </button>
          {mounted && hasSavedProject && (
            <button
              onClick={() => { loadProject(); }}
              className="h-11 rounded-md bg-surface border border-border text-text-primary text-sm font-medium
                         hover:bg-surface-hover hover:border-border-light transition-colors cursor-pointer"
            >
              Son Projeyi Aç
            </button>
          )}
          <button
            onClick={() => {
              const input = document.createElement('input');
              input.type = 'file'; input.accept = '.nimble,.json';
              input.onchange = async () => { const f = input.files?.[0]; if (f) importProjectJson(await f.text()); };
              input.click();
            }}
            className="h-11 rounded-md bg-surface border border-border text-text-secondary text-sm font-medium
                       hover:bg-surface-hover hover:border-border-light hover:text-text-primary transition-colors cursor-pointer"
          >
            .nimble Dosyası Aç
          </button>
          <button
            onClick={() => { createProject('Öğretici Proje', 'code'); }}
            className="h-11 rounded-md bg-surface border border-border text-text-secondary text-sm font-medium
                       hover:bg-surface-hover hover:border-border-light hover:text-text-primary transition-colors cursor-pointer"
          >
            Öğretici
          </button>
          <button
            onClick={() => { window.history.back(); }}
            className="h-11 rounded-md bg-surface border border-border text-text-muted text-sm font-medium
                       hover:bg-surface-hover hover:border-border-light hover:text-text-secondary transition-colors cursor-pointer"
          >
            Çıkış
          </button>
        </div>

        {/* Nimble 0.2: oynanabilir şablonlar */}
        <div className="flex flex-col items-center gap-3">
          <div className="text-[11px] text-text-muted uppercase tracking-widest">Şablonla başla</div>
          <div className="flex gap-3">
            {TEMPLATES.map(t => (
              <button key={t.id} onClick={() => createProjectFromTemplate(t.id)}
                className="w-52 text-left p-4 rounded-md bg-surface border border-border hover:border-accent hover:bg-surface-hover transition-colors cursor-pointer">
                <div className="text-sm text-text-primary font-medium">{t.name}</div>
                <div className="text-[11px] text-text-muted mt-1 leading-snug">{t.desc}</div>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="absolute bottom-6 text-xs text-text-muted">
        v0.3.0 — Nimble Engine · <Link href="/" className="hover:text-text-secondary">Web sitesi</Link>
      </div>

      {showNewProjectModal && (
        <NewProjectModal onClose={() => setShowNewProjectModal(false)} />
      )}
    </div>
  );
}

function NewProjectModal({ onClose }: { onClose: () => void }) {
  const { createProject } = useEditorStore();

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <div
        className="w-[420px] bg-panel rounded-lg border border-border shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <h2 className="text-sm font-semibold text-text-primary">Yeni Proje Oluştur</h2>
          <button
            onClick={onClose}
            className="w-6 h-6 flex items-center justify-center rounded text-text-muted hover:text-text-primary hover:bg-surface-hover cursor-pointer"
          >
            ✕
          </button>
        </div>

        <div className="p-5 flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label className="text-xs text-text-secondary">Proje Adı</label>
            <input
              id="project-name"
              type="text"
              defaultValue="Yeni Proje"
              autoFocus
              className="h-9 px-3 bg-input border border-border rounded text-sm text-text-primary outline-none
                         focus:border-accent transition-colors"
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  const input = document.getElementById('project-name') as HTMLInputElement;
                  const name = input?.value || 'Yeni Proje';
                  const modeBtn = document.querySelector('[data-mode="code"].border-accent') || document.querySelector('[data-mode="block"].border-accent');
                  const mode = (modeBtn?.getAttribute('data-mode') as 'code' | 'block') || 'code';
                  createProject(name, mode);
                }
              }}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs text-text-secondary">Oluşturma Yöntemi</label>
            <div className="flex gap-3">
              <ModeButton
                mode="code"
                icon="{ }"
                title="Kod Tabanlı"
                desc="JavaScript ile yazın"
                defaultSelected
              />
              <ModeButton
                mode="block"
                icon="⊡"
                title="Blok Tabanlı"
                desc="Blueprint ile bağlayın"
              />
              <ModeButton
                mode="hybrid"
                icon="⚡"
                title="Hibrit (Kod + Blok)"
                desc="Hem kod hem blueprint kullanın"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2 px-5 py-4 border-t border-border">
          <button
            onClick={onClose}
            className="h-8 px-4 rounded text-xs text-text-secondary hover:bg-surface-hover cursor-pointer"
          >
            İptal
          </button>
          <button
            onClick={() => {
              const input = document.getElementById('project-name') as HTMLInputElement;
              const name = input?.value || 'Yeni Proje';
              const modeBtn = document.querySelector('[data-mode="code"].border-accent') || document.querySelector('[data-mode="block"].border-accent') || document.querySelector('[data-mode="hybrid"].border-accent');
              const mode = (modeBtn?.getAttribute('data-mode') as 'code' | 'block' | 'hybrid') || 'code';
              createProject(name, mode);
            }}
            className="h-8 px-4 rounded bg-accent text-white text-xs font-medium hover:bg-accent-hover cursor-pointer"
          >
            Oluştur
          </button>
        </div>
      </div>
    </div>
  );
}

function ModeButton({ mode, icon, title, desc, defaultSelected }: {
  mode: string; icon: string; title: string; desc: string; defaultSelected?: boolean;
}) {
  const [selected, setSelected] = useState(defaultSelected || false);

  return (
    <button
      data-mode={mode}
      className={`flex-1 p-4 rounded-lg border-2 cursor-pointer transition-all ${
        selected
          ? 'border-accent bg-surface'
          : 'border-border bg-surface-alt hover:bg-surface'
      }`}
      onClick={(e) => {
        document.querySelectorAll('[data-mode]').forEach(el => {
          el.className = el.className.replace('border-accent', 'border-border').replace('bg-surface ', 'bg-surface-alt ');
        });
        const target = e.currentTarget as HTMLElement;
        target.className = target.className.replace('border-border', 'border-accent').replace('bg-surface-alt', 'bg-surface');
        setSelected(true);
      }}
    >
      <div className="text-2xl mb-2">{icon}</div>
      <div className="text-xs font-medium text-text-primary">{title}</div>
      <div className="text-[10px] text-text-muted mt-1">{desc}</div>
    </button>
  );
}
