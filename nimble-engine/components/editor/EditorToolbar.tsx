'use client';

import { useRouter } from 'next/navigation';
import { useEditorStore } from '@/lib/store/editor-store';
import MenuBar, { type MenuItem } from './MenuBar';
import { OBJECT_PRESETS } from '@/lib/engine/presets';
import { TEMPLATES } from '@/lib/engine/templates';
import { downloadGameHtml } from '@/lib/export-html';
import { useState } from 'react';
import { Play, Square, Pause, ExternalLink, Sparkles, Upload } from 'lucide-react';
import { engine } from '@/lib/engine/instance';
import { Button, IconButton } from '@/components/ui/kit';
import SpriteIcon from '@/components/site/SpriteIcon';

export default function EditorToolbar() {
  const router = useRouter();
  const {
    project, isPlaying, setIsPlaying, clearConsole,
    saveProject, loadProject, exportProject, togglePanel, panelVisibility,
    undo, redo, undoStack, redoStack, addObject, setDragMode, dragMode,
    setEditorTab, deleteObject, activeObjectId, duplicateObject,
    updateSceneBackground,
    addObjectPreset, createProjectFromTemplate, importProjectJson,
    activeScene, addScene, duplicateScene, deleteScene, setScene, addConsoleMessage,
    openStudio,
  } = useEditorStore();
  const [paused, setPaused] = useState(false);

  const importNimble = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.nimble,.json,application/json';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (file) importProjectJson(await file.text());
    };
    input.click();
  };

  const exportHtml = async () => {
    const state = useEditorStore.getState();
    if (!state.project) return;
    state.saveProject();
    try {
      addConsoleMessage('log', 'HTML oyun paketi hazırlanıyor…');
      await downloadGameHtml(JSON.parse(localStorage.getItem('nimble-project') || 'null') ?? state.project);
      addConsoleMessage('log', 'Oyun tek bir HTML dosyası olarak indirildi — itch.io veya herhangi bir sunucuya yükleyebilirsiniz');
    } catch (err) {
      addConsoleMessage('error', `Dışa aktarma hatası: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const openPlayer = () => {
    useEditorStore.getState().saveProject();
    window.open('/play', '_blank', 'noopener,noreferrer');
  };

  const presetGroups = [...new Set(OBJECT_PRESETS.map(p => p.group))];

  const menus: Record<string, MenuItem[]> = {
    Dosya: [
      { label: 'Yeni Proje', shortcut: 'Ctrl+N', action: () => { router.push('/start'); } },
      { label: 'Proje Aç', shortcut: 'Ctrl+O', action: () => loadProject() },
      { divider: true },
      { label: 'Kaydet', shortcut: 'Ctrl+S', action: saveProject },
      { label: 'Dışa Aktar (.nimble)', action: exportProject },
      { label: 'İçe Aktar (.nimble)…', action: importNimble },
      { label: 'Oyunu HTML Olarak Dışa Aktar', action: exportHtml },
      { label: 'Yeni Sekmede Oyna', shortcut: '', action: openPlayer },
      { divider: true },
      { label: 'Şablondan Yeni Proje', children: TEMPLATES.map(t => ({ label: t.name, action: () => { if (confirm(`"${t.name}" şablonu açılsın mı? Kaydedilmemiş değişiklikler kaybolur.`)) createProjectFromTemplate(t.id); } })) },
      { divider: true },
      { label: 'Arka Plan Rengi...', action: () => {
        const input = document.createElement('input');
        input.type = 'color';
        input.value = useEditorStore.getState().activeScene?.backgroundColor || '#1a1a2e';
        input.addEventListener('input', (e) => {
          updateSceneBackground((e.target as HTMLInputElement).value);
        });
        input.click();
      }},
    ],
    Düzenle: [
      { label: 'Geri Al', shortcut: 'Ctrl+Z', action: undo, disabled: undoStack.length === 0 },
      { label: 'İleri Al', shortcut: 'Ctrl+Y', action: redo, disabled: redoStack.length === 0 },
      { divider: true },
      { label: 'Kopyala', shortcut: 'Ctrl+C', action: () => { if (activeObjectId) duplicateObject(activeObjectId); }, disabled: !activeObjectId },
      { divider: true },
      { label: 'Nesneyi Sil', shortcut: 'Delete', action: () => { if (activeObjectId) deleteObject(activeObjectId); }, disabled: !activeObjectId },
    ],
    Görünüm: [
      { label: 'Hiyerarşi', checked: panelVisibility.hierarchy, action: () => togglePanel('hierarchy') },
      { label: 'Denetçi', checked: panelVisibility.inspector, action: () => togglePanel('inspector') },
      { label: 'Alt Panel', checked: panelVisibility.bottom, action: () => togglePanel('bottom') },
      { label: 'Proje Penceresi', checked: panelVisibility.project, action: () => togglePanel('project') },
      { divider: true },
      { label: 'Seçim Aracı', shortcut: 'Q', action: () => setDragMode('select'), checked: dragMode === 'select' },
      { label: 'Kaydırma', shortcut: 'H', action: () => setDragMode('pan'), checked: dragMode === 'pan' },
      { label: 'Yakınlaştırma', shortcut: 'Z', action: () => setDragMode('zoom'), checked: dragMode === 'zoom' },
      { divider: true },
      ...((!project || project.mode === 'code') ? [{ label: 'Kod Editörü', action: () => setEditorTab('code') }] : []),
      ...((!project || project.mode === 'block' || project.mode === 'hybrid') ? [{ label: 'Blueprint', action: () => setEditorTab('block') }] : []),
      { label: 'Konsol', action: () => setEditorTab('console') },
      { label: 'Piksel Editörü', action: () => setEditorTab('pixel') },
      { label: 'Ses', action: () => setEditorTab('sound') },
      { label: 'API Başvurusu', action: () => setEditorTab('api') },
      { divider: true },
      { label: 'Stüdyo: Karakter Oluşturucu', action: () => openStudio('character', null) },
      { label: 'Stüdyo: Harita Oluşturucu', action: () => openStudio('map') },
      { label: 'Stüdyo: Piksel Çizim', action: () => openStudio('pixel') },
      { label: 'Stüdyo: Serbest Çizim', action: () => openStudio('paint', null) },
      { label: 'Stüdyo: Animasyon', action: () => openStudio('anim') },
      { label: 'Stüdyo: Ses ve Müzik', action: () => openStudio('sound') },
      { divider: true },
      { label: 'Konsolu Temizle', action: clearConsole },
    ],
    Oluştur: [
      { label: 'Kare', action: () => addObject('Kare') },
      { label: 'Daire', action: () => addObject('Daire') },
      { label: 'Metin', action: () => addObject('Metin') },
      { divider: true },
      { label: 'Oyuncu', action: () => addObject('Oyuncu') },
      { label: 'Düşman', action: () => addObject('Düşman') },
      { label: 'Engel', action: () => addObject('Engel') },
      { divider: true },
      { label: 'Kamera', action: () => addObject('Kamera') },
      { label: 'Işık', action: () => addObject('Işık') },
      { label: 'Boş Nesne', action: () => addObject('Boş Nesne') },
      { divider: true },
      { label: 'Karakter Tasarla…', action: () => openStudio('character', null) },
      { label: 'Harita Tasarla…', action: () => openStudio('map') },
      { divider: true },
      ...presetGroups.map(g => ({ label: g, children: OBJECT_PRESETS.filter(p => p.group === g).map(p => ({ label: p.label, action: () => addObjectPreset(p.id) })) })),
    ],
    Sahne: [
      { label: 'Yeni Sahne', action: () => addScene() },
      { label: 'Sahneyi Çoğalt', action: () => { if (activeScene) duplicateScene(activeScene.id); }, disabled: !activeScene },
      { label: 'Sahneyi Sil', action: () => { if (activeScene && confirm(`"${activeScene.name}" silinsin mi?`)) deleteScene(activeScene.id); }, disabled: !project || project.scenes.length <= 1 },
      { divider: true },
      ...(project?.scenes || []).map(sc => ({ label: sc.name, checked: sc.id === activeScene?.id, action: () => setScene(sc.id) })),
    ],
  };

  return (
    <header className={`h-11 flex-shrink-0 flex items-center gap-1 pl-3 pr-2 text-xs relative ${isPlaying ? 'bg-[#221d16]' : 'bg-background'}`}>
      <div className="flex items-center gap-2 pr-3 mr-1">
        <SpriteIcon name="coin" size={18} />
        <span className="text-[13px] font-semibold tracking-tight text-text-primary">Nimble</span>
      </div>

      <MenuBar menus={menus} />

      {/* Oynatma denetimleri ortada: oyun motorlarındaki alışkanlık */}
      <div className="absolute left-1/2 -translate-x-1/2 flex items-center gap-1 p-1 rounded-lg bg-panel border border-border">
        <button type="button" onClick={() => { if (isPlaying) { engine.setPaused(false); setPaused(false); } setIsPlaying(!isPlaying); }}
          title={isPlaying ? 'Durdur (F5 / Esc)' : 'Oyna (F5)'} aria-label={isPlaying ? 'Durdur' : 'Oyna'}
          className={`h-7 pl-2.5 pr-3 rounded-md flex items-center gap-1.5 text-[12px] font-semibold cursor-pointer transition-[filter,background] ${isPlaying ? 'bg-error/20 text-error hover:bg-error/30' : 'bg-gold text-[#241f45] hover:brightness-110'}`}>
          {isPlaying ? <Square size={13} fill="currentColor" strokeWidth={0} /> : <Play size={13} fill="currentColor" strokeWidth={0} />}
          {isPlaying ? 'Durdur' : 'Oyna'}
        </button>
        <IconButton icon={Pause} label={paused ? 'Devam et' : 'Duraklat'} size="md" active={paused} disabled={!isPlaying}
          onClick={() => { const v = !paused; engine.setPaused(v); setPaused(v); }} className="!w-7 !h-7" />
        <IconButton icon={ExternalLink} label="Yeni pencerede oyna" size="md" onClick={openPlayer} className="!w-7 !h-7" />
      </div>

      <div className="flex-1" />

      <Button icon={Sparkles} variant="ghost" onClick={() => openStudio()} title="Karakter, harita, çizim, animasyon ve ses stüdyosu">Stüdyo</Button>
      <Button icon={Upload} variant="ghost" onClick={exportHtml} title="Oyunu tek dosyalık HTML olarak indir">Yayınla</Button>
      <div className="w-px h-5 bg-border mx-2" />
      <div className="flex items-center gap-2 pr-1 max-w-[220px]">
        <span className="text-[12px] text-text-secondary truncate">{project?.name || 'Proje yok'}</span>
        {project && <span className="px-1.5 h-5 inline-flex items-center rounded text-[11px] bg-surface text-text-muted">{project.mode === 'code' ? 'Kod' : project.mode === 'block' ? 'Blueprint' : 'Hibrit'}</span>}
      </div>
      {isPlaying && <span className="absolute left-0 right-0 bottom-0 h-[2px] bg-gold" aria-hidden />}
    </header>
  );
}
