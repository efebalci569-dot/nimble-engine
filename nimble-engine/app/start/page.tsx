'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useEditorStore } from '@/lib/store/editor-store';
import { TEMPLATES } from '@/lib/engine/templates';
import Link from 'next/link';
import {
  Plus, FolderOpen, GraduationCap, Globe, LogOut, History, ArrowRight, Sparkles, Workflow, Upload, Code2, Layers, X, type LucideIcon,
} from 'lucide-react';
import SpriteIcon from '@/components/site/SpriteIcon';
import { Button } from '@/components/ui/kit';
import { EDITOR_HANDOFF_KEY } from '@/lib/editor-handoff';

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
      // Editör, oyun scriptleri için kendi güvenlik politikasıyla (CSP) yüklenmeli. Sayfa içi
      // geçişte belge değişmediği için bu sayfanın sıkı CSP'si kalır ve scriptler çalışmaz;
      // bu yüzden proje oturum belleğiyle taşınıp editöre tam sayfa geçiş yapılır.
      try {
        sessionStorage.setItem(EDITOR_HANDOFF_KEY, JSON.stringify(project));
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- bilerek tam sayfa yükleme (CSP)
        window.location.assign('/editor');
      } catch {
        router.push('/editor');
      }
    }
  }, [project, router, initialProject]);

  const openFile = () => {
    const input = document.createElement('input');
    input.type = 'file'; input.accept = '.nimble,.json';
    input.onchange = async () => { const f = input.files?.[0]; if (f) importProjectJson(await f.text()); };
    input.click();
  };
  const quit = () => { window.close(); setTimeout(() => window.history.back(), 150); };

  const navItems: { label: string; icon: LucideIcon; action: () => void; primary?: boolean }[] = [
    { label: 'Yeni proje', icon: Plus, action: () => setShowNewProjectModal(true), primary: true },
    { label: 'Dosyadan aç', icon: FolderOpen, action: openFile },
    { label: 'Öğretici proje', icon: GraduationCap, action: () => createProject('Öğretici Proje', 'code') },
  ];

  return (
    <div className="h-screen w-screen flex bg-background p-[5px] gap-[5px] overflow-hidden">
      {/* Sol menü */}
      <aside className="w-64 flex-shrink-0 bg-panel rounded-[var(--radius-panel)] flex flex-col p-3">
        <div className="flex items-center gap-2.5 px-2 pt-2 pb-6">
          <SpriteIcon name="coin" size={26} />
          <div>
            <div className="text-[15px] font-semibold text-text-primary leading-tight">Nimble Engine</div>
            <div className="text-[12px] text-text-muted">2D piksel oyun motoru</div>
          </div>
        </div>
        <nav className="flex flex-col gap-1">
          {navItems.map(n => {
            const Icon = n.icon;
            return (
              <button type="button" key={n.label} onClick={n.action}
                className={`h-9 px-3 rounded-md flex items-center gap-2.5 text-[13px] cursor-pointer transition-colors ${n.primary ? 'bg-accent text-white hover:bg-accent-hover font-medium' : 'text-text-secondary hover:bg-surface-hover hover:text-text-primary'}`}>
                <Icon size={15} /> {n.label}
              </button>
            );
          })}
        </nav>
        <div className="mt-auto flex flex-col gap-1">
          <Link href="/" className="h-9 px-3 rounded-md flex items-center gap-2.5 text-[13px] text-text-muted hover:bg-surface-hover hover:text-text-primary no-underline">
            <Globe size={15} /> Web sitesi
          </Link>
          <button type="button" onClick={quit} className="h-9 px-3 rounded-md flex items-center gap-2.5 text-[13px] text-text-muted hover:bg-surface-hover hover:text-text-primary cursor-pointer">
            <LogOut size={15} /> Çıkış
          </button>
          <div className="px-3 pt-3 text-[11px] text-text-muted">Sürüm 0.3.0</div>
        </div>
      </aside>

      {/* İçerik */}
      <main className="flex-1 min-w-0 bg-panel rounded-[var(--radius-panel)] overflow-y-auto">
        <div className="max-w-[1040px] mx-auto px-10 py-10 flex flex-col gap-10">
          <header>
            <h1 className="text-[26px] font-semibold tracking-tight text-text-primary m-0">Ne yapmak istiyorsun?</h1>
            <p className="text-[14px] text-text-secondary mt-1.5 mb-0">Kaldığın yerden devam et ya da hazır bir oyunla başla. Her şablon oynanabilir; değiştirerek öğrenirsin.</p>
          </header>

          {mounted && hasSavedProject && (
            <button type="button" onClick={() => { loadProject(); }}
              className="group text-left flex items-center gap-4 p-4 rounded-xl bg-surface hover:bg-surface-hover border border-border-light/50 cursor-pointer transition-colors">
              <span className="w-12 h-12 rounded-lg bg-gold/15 flex items-center justify-center flex-shrink-0"><History size={20} className="text-gold" /></span>
              <span className="flex-1 min-w-0">
                <span className="block text-[14px] font-semibold text-text-primary">Son projeye devam et</span>
                <span className="block text-[12px] text-text-muted">En son kaydettiğin proje bu bilgisayarda saklanıyor</span>
              </span>
              <ArrowRight size={18} className="text-text-muted group-hover:text-text-primary transition-colors" />
            </button>
          )}

          <section>
            <h2 className="text-[14px] font-semibold text-text-primary mb-3 mt-0">Şablonla başla</h2>
            <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))' }}>
              {TEMPLATES.map(t => (
                <button type="button" key={t.id} onClick={() => createProjectFromTemplate(t.id)}
                  className="group text-left rounded-xl bg-surface border border-border-light/50 hover:border-accent overflow-hidden cursor-pointer transition-colors">
                  <TemplatePreview id={t.id} />
                  <div className="p-3.5">
                    <div className="text-[14px] font-semibold text-text-primary">{t.name}</div>
                    <div className="text-[12px] text-text-muted mt-1 leading-snug">{t.desc}</div>
                  </div>
                </button>
              ))}
            </div>
          </section>

          <section className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))' }}>
            {[
              { icon: Sparkles, title: 'Stüdyo', text: 'Karakter, harita, piksel çizim, animasyon, ses ve müzik tek yerde.' },
              { icon: Workflow, title: 'Blueprint', text: 'Kod yazmadan düğümleri bağlayarak oyun mantığı kur.' },
              { icon: Upload, title: 'Yayınla', text: 'Oyununu internetsiz çalışan tek bir HTML dosyası olarak paylaş.' },
            ].map(f => {
              const Icon = f.icon;
              return (
                <div key={f.title} className="flex gap-3 p-3">
                  <Icon size={17} className="text-text-muted flex-shrink-0 mt-0.5" />
                  <div>
                    <div className="text-[13px] font-medium text-text-primary">{f.title}</div>
                    <div className="text-[12px] text-text-muted mt-0.5">{f.text}</div>
                  </div>
                </div>
              );
            })}
          </section>
        </div>
      </main>

      {showNewProjectModal && <NewProjectModal onClose={() => setShowNewProjectModal(false)} />}
    </div>
  );
}

/** Şablon kartındaki küçük sahne: şablonun kendi sprite'larıyla */
function TemplatePreview({ id }: { id: string }) {
  if (id === 'platformer') {
    return (
      <div className="relative h-36 overflow-hidden" style={{ background: 'linear-gradient(#2a2452, #3b3270)' }}>
        <div className="absolute left-0 right-0 bottom-0 h-7" style={{ background: 'linear-gradient(#3c8a3f 0 5px, #7a3b12 5px)' }} />
        <div className="absolute left-10 bottom-7"><SpriteIcon name="hero" size={40} /></div>
        <div className="absolute left-28 bottom-16 flex gap-2"><SpriteIcon name="coin" size={18} /><SpriteIcon name="coin" size={18} /><SpriteIcon name="coin" size={18} /></div>
        <div className="absolute right-16 bottom-7"><SpriteIcon name="slime" size={34} /></div>
        <div className="absolute right-4 bottom-7"><SpriteIcon name="flag" size={36} /></div>
      </div>
    );
  }
  if (id === 'dungeon') {
    return (
      <div className="relative h-36 overflow-hidden" style={{ background: 'radial-gradient(circle at 50% 60%, #3a2f2a 0%, #15121c 65%)' }}>
        <div className="absolute left-6 top-6"><SpriteIcon name="torch" size={30} /></div>
        <div className="absolute right-8 top-6"><SpriteIcon name="torch" size={30} /></div>
        <div className="absolute left-1/2 -translate-x-1/2 bottom-6"><SpriteIcon name="hero" size={40} /></div>
        <div className="absolute right-20 top-12"><SpriteIcon name="bat" size={32} /></div>
        <div className="absolute left-20 bottom-10"><SpriteIcon name="gem" size={20} /></div>
      </div>
    );
  }
  return (
    <div className="relative h-36 overflow-hidden flex items-center justify-center" style={{ background: '#15141d', backgroundImage: 'linear-gradient(rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.05) 1px, transparent 1px)', backgroundSize: '16px 16px' }}>
      <span className="w-10 h-10 rounded-lg border-2 border-dashed border-text-muted/50 flex items-center justify-center"><Plus size={18} className="text-text-muted" /></span>
    </div>
  );
}

type Mode = 'code' | 'block' | 'hybrid';

function NewProjectModal({ onClose }: { onClose: () => void }) {
  const { createProject } = useEditorStore();
  const [name, setName] = useState('Yeni Proje');
  const [mode, setMode] = useState<Mode>('code');
  const modes: { id: Mode; icon: LucideIcon; title: string; desc: string }[] = [
    { id: 'code', icon: Code2, title: 'Kod', desc: 'JavaScript ile yaz' },
    { id: 'block', icon: Workflow, title: 'Blueprint', desc: 'Düğümleri bağla' },
    { id: 'hybrid', icon: Layers, title: 'İkisi birden', desc: 'Kod ve Blueprint' },
  ];
  const create = () => createProject(name.trim() || 'Yeni Proje', mode);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={onClose} role="dialog" aria-label="Yeni proje">
      <div className="w-[460px] bg-panel-header rounded-xl border border-border-light/60 shadow-[0_24px_60px_rgba(0,0,0,0.6)]" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 h-14 border-b border-border">
          <h2 className="text-[14px] font-semibold text-text-primary m-0">Yeni proje</h2>
          <button type="button" onClick={onClose} aria-label="Kapat" className="w-7 h-7 flex items-center justify-center rounded-md text-text-muted hover:text-text-primary hover:bg-surface-hover cursor-pointer"><X size={15} /></button>
        </div>
        <div className="p-5 flex flex-col gap-5">
          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] text-text-secondary">Proje adı</span>
            <input type="text" value={name} onChange={e => setName(e.target.value)} autoFocus onKeyDown={e => { if (e.key === 'Enter') create(); }}
              className="h-9 px-3 bg-input border border-border rounded-md text-[13px] text-text-primary outline-none focus:border-accent" />
          </label>
          <div className="flex flex-col gap-1.5">
            <span className="text-[12px] text-text-secondary">Oyun mantığını nasıl kuracaksın?</span>
            <div className="grid grid-cols-3 gap-2" role="radiogroup">
              {modes.map(m => {
                const Icon = m.icon;
                const on = mode === m.id;
                return (
                  <button type="button" key={m.id} role="radio" aria-checked={on} onClick={() => setMode(m.id)}
                    className={`p-3 rounded-lg border text-left cursor-pointer transition-colors ${on ? 'border-accent bg-accent/10' : 'border-border bg-surface hover:bg-surface-hover'}`}>
                    <Icon size={18} className={on ? 'text-accent-hover' : 'text-text-muted'} />
                    <div className="text-[13px] font-medium text-text-primary mt-2">{m.title}</div>
                    <div className="text-[11px] text-text-muted mt-0.5">{m.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
        <div className="flex justify-end gap-2 px-5 py-4 border-t border-border">
          <Button variant="ghost" onClick={onClose}>Vazgeç</Button>
          <Button variant="primary" onClick={create}>Projeyi oluştur</Button>
        </div>
      </div>
    </div>
  );
}
