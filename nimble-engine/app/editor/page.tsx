'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useEditorStore } from '@/lib/store/editor-store';
import EditorLayout from '@/components/editor/EditorLayout';

export default function EditorPage() {
  const { project } = useEditorStore();
  const router = useRouter();

  useEffect(() => {
    if (!project) {
      router.push('/start');
    }
  }, [project, router]);

  if (!project) return null;

  return <EditorLayout />;
}
