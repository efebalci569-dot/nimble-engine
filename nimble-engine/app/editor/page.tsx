'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useEditorStore } from '@/lib/store/editor-store';
import EditorLayout from '@/components/editor/EditorLayout';
import { EDITOR_HANDOFF_KEY } from '@/lib/editor-handoff';

export default function EditorPage() {
  const { project, loadProject } = useEditorStore();
  const router = useRouter();

  useEffect(() => {
    // Store'dan güncel değer: StrictMode'da efekt iki kez çalışır, ilk çalışma projeyi yüklemiş olabilir
    if (project || useEditorStore.getState().project) return;
    // Başlangıç ekranından tam sayfa geçişle gelen proje (bkz. app/start/page.tsx)
    const handoff = sessionStorage.getItem(EDITOR_HANDOFF_KEY);
    sessionStorage.removeItem(EDITOR_HANDOFF_KEY);
    if (handoff && loadProject(handoff)) return;
    router.push('/start');
  }, [project, router, loadProject]);

  if (!project) return null;

  return <EditorLayout />;
}
