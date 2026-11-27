'use client';

// ══════════════════════════════════════════════════════════════
//  Nimble Stüdyo — editörün içinde tam ekran yapım alanı.
//  Burada üretilen her şey projeye asset olarak kaydedilir.
// ══════════════════════════════════════════════════════════════
import dynamic from 'next/dynamic';
import { useEffect } from 'react';
import { useEditorStore, type StudioTab } from '@/lib/store/editor-store';

const PixelEditor = dynamic(() => import('@/components/editor/PixelEditor'), { ssr: false });
const PaintStudio = dynamic(() => import('./PaintStudio'), { ssr: false });
const CharacterCreator = dynamic(() => import('./CharacterCreator'), { ssr: false });
const MapMaker = dynamic(() => import('./MapMaker'), { ssr: false });

const TABS: { id: StudioTab; label: string; hint: string }[] = [
  { id: 'character', label: 'Karakter Oluşturucu', hint: 'Parça seç, animasyonlu karakter üret' },
  { id: 'map', label: 'Harita Oluşturucu', hint: 'Tileset üret, seviye boya, sahneye ekle' },
  { id: 'pixel', label: 'Piksel Çizim', hint: 'Kare kare piksel sanat ve animasyon' },
  { id: 'paint', label: 'Serbest Çizim', hint: 'Katmanlı fırça ile düz çizim' },
];

export default function StudioOverlay() {
  const { studioOpen, studioTab, openStudio, closeStudio, project } = useEditorStore();

  useEffect(() => {
    if (!studioOpen) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.key === 'Escape' && !(t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA'))) closeStudio();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [studioOpen, closeStudio]);

  if (!studioOpen || !project) return null;

  return (
    <div className="fixed inset-0 z-[60] bg-background flex flex-col" role="dialog" aria-label="Nimble Stüdyo">
      <div className="h-11 flex-shrink-0 bg-panel-header border-b border-border flex items-center px-3 gap-1">
        <span className="text-[12px] font-semibold text-text-primary mr-4"><span className="text-accent">◆</span> Stüdyo</span>
        {TABS.map(t => (
          <button key={t.id} onClick={() => openStudio(t.id)} title={t.hint}
            className={`h-8 px-3 rounded text-[12px] cursor-pointer transition-colors ${studioTab === t.id ? 'bg-accent text-white' : 'text-text-secondary hover:bg-surface-hover hover:text-text-primary'}`}>
            {t.label}
          </button>
        ))}
        <span className="ml-auto text-[11px] text-text-muted mr-3">Kaydettiklerin Proje penceresinde görünür</span>
        <button onClick={closeStudio} className="h-8 px-3 rounded bg-surface border border-border text-[12px] text-text-secondary hover:bg-surface-hover hover:text-text-primary cursor-pointer">
          Editöre dön <span className="text-text-muted ml-1">Esc</span>
        </button>
      </div>
      <div className="flex-1 min-h-0">
        {studioTab === 'pixel' && <div className="h-full bg-panel"><PixelEditor /></div>}
        {studioTab === 'paint' && <PaintStudio />}
        {studioTab === 'character' && <CharacterCreator />}
        {studioTab === 'map' && <MapMaker />}
      </div>
    </div>
  );
}
