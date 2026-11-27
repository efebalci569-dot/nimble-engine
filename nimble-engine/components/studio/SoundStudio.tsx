'use client';

// Ses ve Müzik stüdyosu: efekt tasarımı (Ses Laboratuvarı) ve chiptune müzik sıralayıcı
import dynamic from 'next/dynamic';
import { useState } from 'react';
import { AudioLines, Music } from 'lucide-react';
import { Tabs } from '@/components/ui/kit';

const SoundLab = dynamic(() => import('@/components/editor/SoundLab'), { ssr: false });
const MusicMaker = dynamic(() => import('./MusicMaker'), { ssr: false });

export default function SoundStudio() {
  const [tab, setTab] = useState<'sfx' | 'music'>('sfx');
  return (
    <div className="h-full p-[5px] bg-background">
      <div className="h-full bg-panel rounded-[var(--radius-panel)] flex flex-col min-h-0">
        <div className="h-[38px] flex items-stretch border-b border-border px-1 flex-shrink-0">
          <Tabs value={tab} onChange={setTab} tabs={[
            { id: 'sfx', label: 'Ses efekti', icon: AudioLines },
            { id: 'music', label: 'Müzik', icon: Music },
          ]} />
        </div>
        <div className="flex-1 min-h-0">
          {tab === 'sfx' ? <SoundLab /> : <MusicMaker />}
        </div>
      </div>
    </div>
  );
}
