'use client';

// Sayfaya gömülü, Nimble runtime ile çalışan gerçek oyun.
// Güvenlik: oyun sandbox'lı bir iframe'de çalışır; bu sayede ana sayfanın CSP'si
// eval'e hiç izin vermez. Klavye yalnızca oyun odaktayken oyuna gider.
import { useEffect, useMemo, useRef, useState } from 'react';
import SandboxedGame, { type SandboxedGameHandle } from '@/components/sandbox/SandboxedGame';
import { createTemplateProject } from '@/lib/engine/templates';

const VW = 320, VH = 180;

export default function LiveDemo() {
  const frameRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<SandboxedGameHandle>(null);
  const [scale, setScale] = useState(2);
  const [focused, setFocused] = useState(false);
  const project = useMemo(() => createTemplateProject('platformer'), []);

  // Tam sayı ölçek: her oyun pikseli ekranda eşit kare olur
  useEffect(() => {
    const el = frameRef.current?.closest('section');
    if (!el) return;
    const fit = () => {
      const avail = (el.clientWidth >= 1000 ? el.clientWidth * 0.56 : el.clientWidth) - 20;
      setScale(Math.max(1, Math.min(4, Math.floor(avail / VW))));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // iframe odağını izle (odak iframe'e geçince üst pencere blur alır)
  useEffect(() => {
    const check = () => setTimeout(() => setFocused(document.activeElement?.tagName === 'IFRAME' && !!frameRef.current?.contains(document.activeElement)), 0);
    window.addEventListener('blur', check);
    window.addEventListener('focus', check);
    return () => { window.removeEventListener('blur', check); window.removeEventListener('focus', check); };
  }, []);

  return (
    <figure className="m-0">
      <div
        ref={frameRef}
        className="demo-frame relative"
        style={{ width: VW * scale + 12, height: VH * scale + 12 }}
      >
        <div className="absolute inset-[6px]">
          <SandboxedGame
            ref={gameRef}
            project={project}
            title="Nimble ile yapılmış oynanabilir platformer demosu. Tıklayıp ok tuşları ve boşluk ile oynayın, çıkmak için Esc."
            className="w-full h-full"
            onEscape={() => { (document.activeElement as HTMLElement | null)?.blur(); window.focus(); setFocused(false); }}
          />
        </div>
        {!focused && (
          <button type="button" onClick={() => gameRef.current?.focus()}
            className="absolute inset-[6px] flex items-end justify-start p-3 cursor-pointer bg-transparent border-0"
            aria-label="Demoyu oynamak için odakla">
            <span className="demo-hint">Oynamak için tıkla</span>
          </button>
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
