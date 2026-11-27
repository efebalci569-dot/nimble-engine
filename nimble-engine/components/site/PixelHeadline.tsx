'use client';

// Başlık, motorun kendi 5×7 bitmap fontuyla çizilir — sayfadaki yazı ile oyundaki yazı aynıdır.
import { useEffect, useRef } from 'react';
import { drawPixelText, measurePixelText } from '@/lib/engine/pixel-font';

export default function PixelHeadline({ text, color = '#241f45', shadow = '#f2b134', maxDot = 9 }: { text: string; color?: string; shadow?: string; maxDot?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const draw = () => {
      const width = cv.parentElement?.clientWidth ?? 600;
      const base = measurePixelText(text, 1);
      // Nokta boyutu tam sayı kalır: her harf pikseli keskin
      const dot = Math.max(3, Math.min(maxDot, Math.floor(width / (base.w + 1))));
      const m = measurePixelText(text, dot);
      const dpr = window.devicePixelRatio || 1;
      cv.width = (m.w + dot) * dpr;
      cv.height = (m.h + dot) * dpr;
      cv.style.width = `${m.w + dot}px`;
      cv.style.height = `${m.h + dot}px`;
      const ctx = cv.getContext('2d')!;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, m.w + dot, m.h + dot);
      drawPixelText(ctx, text, 0, 0, { size: dot, color, shadow });
    };
    draw();
    const ro = new ResizeObserver(draw);
    if (cv.parentElement) ro.observe(cv.parentElement);
    return () => ro.disconnect();
  }, [text, color, shadow, maxDot]);

  return <canvas ref={ref} aria-hidden="true" className="block max-w-full" style={{ imageRendering: 'pixelated' }} />;
}
