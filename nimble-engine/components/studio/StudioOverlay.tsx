'use client';

// ══════════════════════════════════════════════════════════════
//  Nimble Stüdyo — editörün içinde tam ekran yapım alanı.
//  Burada üretilen her şey projeye asset olarak kaydedilir.
// ══════════════════════════════════════════════════════════════
import dynamic from 'next/dynamic';
import { useEffect } from 'react';
import { useEditorStore, type StudioTab } from '@/lib/store/editor-store';
import { UserRound, Map as MapIcon, Grid2x2, Brush, Film, AudioLines, ArrowLeft, type LucideIcon } from 'lucide-react';

const PixelEditor = dynamic(() => import('@/components/editor/PixelEditor'), { ssr: false });
const PaintStudio = dynamic(() => import('./PaintStudio'), { ssr: false });
const CharacterCreator = dynamic(() => import('./CharacterCreator'), { ssr: false });
const MapMaker = dynamic(() => import('./MapMaker'), { ssr: false });
const AnimationStudio = dynamic(() => import('./AnimationStudio'), { ssr: false });
const SoundStudio = dynamic(() => import('./SoundStudio'), { ssr: false });

const TABS: { id: StudioTab; label: string; hint: string; icon: LucideIcon; color: string }[] = [
  { id: 'character', label: 'Karakter', hint: 'Parça seç, animasyonlu karakter üret', icon: UserRound, color: '#a99bff' },
  { id: 'map', label: 'Harita', hint: 'Tileset üret, seviye boya, sahneye ekle', icon: MapIcon, color: '#7ccf5a' },
  { id: 'pixel', label: 'Piksel çizim', hint: 'Kare kare piksel sanat', icon: Grid2x2, color: '#5ad1e8' },
  { id: 'paint', label: 'Serbest çizim', hint: 'Katmanlı fırça ile düz çizim', icon: Brush, color: '#ff9f43' },
  { id: 'anim', label: 'Animasyon', hint: 'Sprite karelerinden bekleme, koşma, zıplama klipleri', icon: Film, color: '#ff8bd1' },
  { id: 'sound', label: 'Ses ve müzik', hint: 'Chiptune efekt ve döngü müzik üret', icon: AudioLines, color: '#4fd18b' },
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
      <div className="h-12 flex-shrink-0 flex items-center px-2 gap-1">
        <button type="button" onClick={closeStudio} title="Editöre dön (Esc)"
          className="h-8 pl-2 pr-3 rounded-md text-[12px] text-text-secondary hover:bg-surface-hover hover:text-text-primary cursor-pointer flex items-center gap-1.5">
          <ArrowLeft size={14} /> Editör
        </button>
        <div className="w-px h-5 bg-border mx-2" />
        <span className="text-[13px] font-semibold text-text-primary mr-3">Stüdyo</span>
        <nav role="tablist" aria-label="Stüdyo bölümleri" className="flex items-center gap-0.5 p-1 rounded-lg bg-panel border border-border">
          {TABS.map(t => {
            const on = studioTab === t.id;
            const Icon = t.icon;
            return (
              <button type="button" key={t.id} role="tab" aria-selected={on} onClick={() => openStudio(t.id)} title={t.hint}
                className={`h-8 px-3 rounded-md text-[12px] cursor-pointer flex items-center gap-1.5 transition-colors ${on ? 'bg-surface-hover text-text-primary' : 'text-text-muted hover:text-text-primary'}`}>
                <Icon size={14} style={{ color: on ? t.color : undefined }} />
                {t.label}
              </button>
            );
          })}
        </nav>
        <span className="ml-auto mr-2 text-[12px] text-text-muted hidden lg:block">Kaydettiklerin Proje panelinde görünür</span>
      </div>
      <div className="flex-1 min-h-0">
        {studioTab === 'pixel' && <div className="h-full p-[5px]"><div className="h-full bg-panel rounded-[var(--radius-panel)] overflow-hidden"><PixelEditor /></div></div>}
        {studioTab === 'paint' && <PaintStudio />}
        {studioTab === 'character' && <CharacterCreator />}
        {studioTab === 'map' && <MapMaker />}
        {studioTab === 'anim' && <AnimationStudio />}
        {studioTab === 'sound' && <SoundStudio />}
      </div>
    </div>
  );
}
