'use client';

// Sayfaya gömülü, Nimble runtime ile çalışan gerçek oyun.
// Klavye yalnızca oyun odaktayken yakalanır; böylece sayfa kaydırma bozulmaz.
import { useEffect, useRef, useState } from 'react';
import { boot, type RuntimeHandle } from '@/lib/engine/runtime-player';
import { createTemplateProject } from '@/lib/engine/templates';

const VW = 320, VH = 180;

export default function LiveDemo() {
  const frameRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const handle = useRef<RuntimeHandle | null>(null);
  const [scale, setScale] = useState(2);
  const [focused, setFocused] = useState(false);

  // Tam sayı ölçek: her oyun pikseli ekranda eşit kare olur
  useEffect(() => {
    const el = frameRef.current?.closest('section');
    if (!el) return;
    const fit = () => {
      // Geniş ekranda sağ sütun (~%56), dar ekranda tüm genişlik
      const avail = (el.clientWidth >= 1000 ? el.clientWidth * 0.56 : el.clientWidth) - 20;
      setScale(Math.max(1, Math.min(4, Math.floor(avail / VW))));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!canvasRef.current) return;
    const project = createTemplateProject('platformer');
    const h = boot(project, { canvas: canvasRef.current, onLog: () => {} });
    h.engine.setInputEnabled(false);
    handle.current = h;
    return () => { h.stop(); handle.current = null; };
  }, []);

  useEffect(() => { handle.current?.engine.resize(); }, [scale]);

  return (
    <figure className="m-0">
      <div
        ref={frameRef}
        tabIndex={0}
        role="application"
        aria-label="Nimble ile yapılmış oynanabilir platformer demosu. Odaklayıp ok tuşları ve boşluk ile oynayın, çıkmak için Esc."
        onFocus={() => { setFocused(true); handle.current?.engine.setInputEnabled(true); }}
        onBlur={() => { setFocused(false); handle.current?.engine.setInputEnabled(false); }}
        onKeyDown={e => { if (e.key === 'Escape') (e.currentTarget as HTMLDivElement).blur(); }}
        className="demo-frame relative cursor-pointer outline-none"
        style={{ width: VW * scale + 12, height: VH * scale + 12 }}
      >
        <div className="absolute inset-[6px]">
          <canvas ref={canvasRef} className="block w-full h-full" style={{ imageRendering: 'pixelated' }} />
        </div>
        {!focused && (
          <div className="absolute inset-[6px] flex items-end justify-start p-3 pointer-events-none">
            <span className="demo-hint">Oynamak için tıkla</span>
          </div>
        )}
      </div>
      <figcaption className="mt-3 text-[15px] leading-relaxed text-[#4a4470] max-w-[60ch]">
        {focused
          ? <>Klavye oyunda. <kbd>←</kbd> <kbd>→</kbd> yürü, <kbd>Space</kbd> zıpla. Çıkmak için <kbd>Esc</kbd>.</>
          : <>Bu oyun motorun kendisiyle, bu sayfanın içinde çalışıyor. Seviye, sprite&apos;lar, sesler ve ışıklar şablon projeden geliyor.</>}
      </figcaption>
    </figure>
  );
}
