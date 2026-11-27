'use client';

import { useEffect, useState } from 'react';
import { getShowcaseSprites } from '@/lib/engine/templates';
import { pixelSpriteToDataURL } from '@/lib/engine/assets';

type Name = keyof ReturnType<typeof getShowcaseSprites>;
let cache: ReturnType<typeof getShowcaseSprites> | null = null;

/** Şablon oyunlardaki gerçek sprite'ı, motorun rasterleştiricisiyle çizer */
export default function SpriteIcon({ name, frame = 0, size = 48 }: { name: Name; frame?: number; size?: number }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    cache ??= getShowcaseSprites();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSrc(pixelSpriteToDataURL(cache[name], frame, 4));
  }, [name, frame]);
  return (
    <span className="sprite-icon" style={{ width: size, height: size }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src && <img src={src} alt="" width={size} height={size} />}
    </span>
  );
}
