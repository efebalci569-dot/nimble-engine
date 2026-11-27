'use client';

// Karakter Oluşturucu — parçaları seç, animasyonlu 16×16 karakter projeye eklensin
import { useEffect, useMemo, useRef, useState } from 'react';
import { useEditorStore } from '@/lib/store/editor-store';
import {
  generateCharacter, randomCharacter, DEFAULT_CHARACTER, CHARACTER_CLIPS,
  SKIN_TONES, HAIR_COLORS, CLOTH_COLORS, HAIR_STYLES, TOP_STYLES, ACCESSORIES,
  type CharacterOptions,
} from '@/lib/engine/generators';
import { rasterizePixelSprite } from '@/lib/engine/assets';
import { Section, Swatches, Choice, inputCls, btnPrimary, btnSecondary } from './ui';

type Clip = 'idle' | 'run' | 'jump';

export default function CharacterCreator() {
  const { project, studioAssetId, createAsset, updateAssetContent, updateAssetMeta, findOrCreateFolder, addCharacterToScene, openStudio, closeStudio } = useEditorStore();
  const editing = studioAssetId ? project?.assets[studioAssetId] : undefined;
  const editingCharacter = editing?.type === 'sprite' && editing.meta?.character ? editing : undefined;

  const [opts, setOpts] = useState<CharacterOptions>(() => (editingCharacter?.meta?.character as CharacterOptions) ?? { ...DEFAULT_CHARACTER });
  const [savedId, setSavedId] = useState<string | null>(editingCharacter?.id ?? null);
  const [clip, setClip] = useState<Clip>('run');
  const [frameIdx, setFrameIdx] = useState(0);
  const previewRef = useRef<HTMLCanvasElement>(null);

  const sprite = useMemo(() => generateCharacter(opts), [opts]);
  const sheet = useMemo(() => rasterizePixelSprite(sprite, 1), [sprite]);
  const clipDef = CHARACTER_CLIPS.find(c => c.name === clip)!;

  useEffect(() => {
    const t = setInterval(() => setFrameIdx(i => i + 1), 1000 / clipDef.frameRate);
    return () => clearInterval(t);
  }, [clipDef.frameRate]);

  useEffect(() => {
    const cv = previewRef.current;
    if (!cv) return;
    const ctx = cv.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, cv.width, cv.height);
    // zemin
    ctx.fillStyle = '#2b2d42';
    ctx.fillRect(0, cv.height - 24, cv.width, 24);
    ctx.fillStyle = '#3c8a3f';
    ctx.fillRect(0, cv.height - 24, cv.width, 6);
    const f = clipDef.frames[frameIdx % clipDef.frames.length];
    const s = 14;
    ctx.drawImage(sheet, f * 16, 0, 16, 16, cv.width / 2 - 8 * s, cv.height - 24 - 16 * s + (clip === 'jump' ? -18 : 0), 16 * s, 16 * s);
  }, [sheet, frameIdx, clipDef, clip]);

  const set = <K extends keyof CharacterOptions>(k: K, v: CharacterOptions[K]) => { setOpts(o => ({ ...o, [k]: v })); };

  const save = () => {
    const content = JSON.stringify(sprite);
    if (savedId && project?.assets[savedId]) {
      updateAssetContent(savedId, content);
      updateAssetMeta(savedId, { character: opts });
      return savedId;
    }
    const id = createAsset(opts.name || 'Karakter', 'sprite', findOrCreateFolder('Karakterler'), content);
    updateAssetMeta(id, { character: opts });
    setSavedId(id);
    return id;
  };

  const frameThumbs = useMemo(() => sprite.frames.map((_, i) => {
    const c = document.createElement('canvas');
    c.width = 32; c.height = 32;
    const x = c.getContext('2d')!;
    x.imageSmoothingEnabled = false;
    x.drawImage(sheet, i * 16, 0, 16, 16, 0, 0, 32, 32);
    return c.toDataURL();
  }), [sprite, sheet]);

  return (
    <div className="h-full flex min-h-0">
      {/* Önizleme */}
      <div className="flex-1 min-w-0 flex flex-col items-center justify-center gap-5 bg-[#16161d] p-6">
        <canvas ref={previewRef} width={360} height={300} className="rounded" style={{ imageRendering: 'pixelated', background: '#241f45' }} aria-label="Karakter önizlemesi" />
        <div className="flex gap-1">
          {(['idle', 'run', 'jump'] as Clip[]).map(c => (
            <button key={c} onClick={() => setClip(c)}
              className={`h-7 px-3 rounded text-[11px] cursor-pointer ${clip === c ? 'bg-accent text-white' : 'bg-surface text-text-secondary hover:bg-surface-hover'}`}>
              {c === 'idle' ? 'Bekleme' : c === 'run' ? 'Koşma' : 'Zıplama'}
            </button>
          ))}
        </div>
        <div className="flex gap-1.5" aria-label="Animasyon kareleri">
          {frameThumbs.map((src, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={i} src={src} alt={`Kare ${i}`} width={32} height={32} className="bg-[#22222c] rounded" style={{ imageRendering: 'pixelated' }} />
          ))}
        </div>
        <p className="text-[11px] text-text-muted max-w-md text-center">
          7 kare üretilir: bekleme (0-1), koşma (2-5), zıplama (6). Sahneye eklenince idle, run ve jump klipleri hazır gelir;
          PlatformerController ve TopDownController bu adları kullanır.
        </p>
      </div>

      {/* Seçenekler */}
      <div className="w-[380px] flex-shrink-0 border-l border-border bg-panel flex flex-col min-h-0">
        <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-5">
          <Section title="Ad">
            <input value={opts.name} onChange={e => set('name', e.target.value)} className={inputCls} />
          </Section>
          <Section title="Ten rengi"><Swatches colors={SKIN_TONES} value={opts.skin} onChange={v => set('skin', v)} /></Section>
          <Section title="Saç"><Choice options={HAIR_STYLES} value={opts.hairStyle} onChange={v => set('hairStyle', v)} /></Section>
          <Section title="Saç rengi"><Swatches colors={HAIR_COLORS} value={opts.hair} onChange={v => set('hair', v)} /></Section>
          <Section title="Göz rengi"><Swatches colors={['#0f0e17', '#2f5fc4', '#3c8a3f', '#7a3b12', '#b4283c', '#8a4fd1']} value={opts.eyes} onChange={v => set('eyes', v)} /></Section>
          <Section title="Üst kıyafet"><Choice options={TOP_STYLES} value={opts.topStyle} onChange={v => set('topStyle', v)} /></Section>
          <Section title="Kıyafet rengi"><Swatches colors={CLOTH_COLORS} value={opts.top} onChange={v => set('top', v)} /></Section>
          <Section title="Pantolon"><Swatches colors={CLOTH_COLORS} value={opts.pants} onChange={v => set('pants', v)} /></Section>
          <Section title="Ayakkabı"><Swatches colors={['#2b1d14', '#7a3b12', '#2b2d42', '#5c5f7a', '#e8e8f0', '#b4283c']} value={opts.shoes} onChange={v => set('shoes', v)} /></Section>
          <Section title="Aksesuar"><Choice options={ACCESSORIES} value={opts.accessory} onChange={v => set('accessory', v)} /></Section>
          <Section title="Aksesuar / detay rengi"><Swatches colors={CLOTH_COLORS} value={opts.accent} onChange={v => set('accent', v)} /></Section>
          <Section title="Yön ve dış hat">
            <div className="flex items-center gap-3">
              <Choice options={[{ id: 'right', label: 'Yana bakan' }, { id: 'front', label: 'Öne bakan' }]} value={opts.facing} onChange={v => set('facing', v)} />
              <Swatches colors={['#0f0e17', '#2b2d42', '#5a1e2e']} value={opts.outline} onChange={v => set('outline', v)} />
            </div>
          </Section>
        </div>
        <div className="border-t border-border p-4 flex flex-col gap-2">
          <div className="flex gap-2">
            <button className={btnSecondary} onClick={() => setOpts(o => ({ ...randomCharacter(), name: o.name }))}>Rastgele</button>
            <button className={`${btnPrimary} flex-1`} onClick={save}>{savedId ? 'Projede güncelle' : 'Projeye kaydet'}</button>
          </div>
          {savedId && (
            <>
              <span className="text-[11px] text-success">Kaydedildi: Proje → Karakterler → {project?.assets[savedId]?.name}</span>
              <div className="flex flex-wrap gap-2">
                <button className={btnSecondary} onClick={() => { const id = save(); addCharacterToScene(id, 'platformer'); closeStudio(); }}>Sahneye ekle: Platformer</button>
                <button className={btnSecondary} onClick={() => { const id = save(); addCharacterToScene(id, 'topdown'); closeStudio(); }}>Top-down</button>
                <button className={btnSecondary} onClick={() => { const id = save(); addCharacterToScene(id, 'sprite'); closeStudio(); }}>Sadece görsel</button>
                <button className={btnSecondary} onClick={() => { const id = save(); openStudio('pixel', id); }}>Piksel piksel düzenle</button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
