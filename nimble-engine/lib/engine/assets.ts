// ══════════════════════════════════════════════════════════════
//  Nimble Assets — piksel sprite formatı, sprite sheet önbelleği
// ══════════════════════════════════════════════════════════════

/**
 * Nimble'ın yerel piksel sprite formatı (Piksel Editörü bunu üretir).
 * palette[0] her zaman şeffaftır; frames[i] = width*height uzunluğunda palet indeksleri.
 */
export interface PixelSpriteData {
  format: 'nimble-pixel';
  width: number;
  height: number;
  palette: string[];
  frames: number[][];
  fps?: number;
}

export interface SpriteSheet {
  source: CanvasImageSource;
  frameW: number;
  frameH: number;
  frameCount: number;
  cols: number;
  ready: boolean;
}

/** Varsayılan 24 renk paleti — sıcak/soğuk dengeli, piksel sanata uygun */
export const NIMBLE_PALETTE: string[] = [
  'transparent',
  '#0f0e17', '#2b2d42', '#5c5f7a', '#9a9cb8', '#e8e8f0', '#ffffff',
  '#5a1e2e', '#b4283c', '#f0544f', '#ff9e7a',
  '#7a3b12', '#c8741e', '#f2b134', '#ffe27a',
  '#1f4d2b', '#3c8a3f', '#7ccf5a', '#c8f08a',
  '#162a5c', '#2f5fc4', '#4fa3ff', '#9ad8ff',
  '#4b2a6b', '#8a4fd1',
];

export function createPixelSprite(width = 16, height = 16, frameCount = 1): PixelSpriteData {
  return {
    format: 'nimble-pixel', width, height,
    palette: [...NIMBLE_PALETTE],
    frames: Array.from({ length: frameCount }, () => new Array(width * height).fill(0)),
    fps: 8,
  };
}

export type ParsedSprite =
  | { kind: 'pixel'; data: PixelSpriteData }
  | { kind: 'image'; src: string };

export function parseSpriteContent(content: string | undefined | null): ParsedSprite | null {
  if (!content) return null;
  const c = content.trim();
  if (c.startsWith('{')) {
    try {
      const data = JSON.parse(c) as PixelSpriteData;
      if (data && data.width && data.height && Array.isArray(data.frames)) return { kind: 'pixel', data };
    } catch { /* geçersiz */ }
    return null;
  }
  // Güvenlik: yalnızca gömülü raster görseller (data:image/png|jpeg|gif|webp) ve aynı sitedeki yollar.
  // Harici URL'ler (takip pikseli, CSP ihlali) ve diğer şemalar reddedilir.
  if (/^data:image\/(png|jpe?g|gif|webp);base64,[a-z0-9+/=\s]+$/i.test(c)) return { kind: 'image', src: c };
  if (/^\/(?!\/)[\w\-./%]+\.(png|jpe?g|gif|webp)$/i.test(c)) return { kind: 'image', src: c };
  return null;
}

/** Piksel sprite'ı yatay bir sprite sheet canvas'ına çevirir */
export function rasterizePixelSprite(data: PixelSpriteData, scale = 1): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  const n = Math.max(1, data.frames.length);
  canvas.width = data.width * n * scale;
  canvas.height = data.height * scale;
  const ctx = canvas.getContext('2d')!;
  data.frames.forEach((frame, fi) => {
    for (let i = 0; i < frame.length; i++) {
      const idx = frame[i];
      if (!idx) continue;
      const color = data.palette[idx];
      if (!color || color === 'transparent') continue;
      ctx.fillStyle = color;
      const x = i % data.width;
      const y = Math.floor(i / data.width);
      ctx.fillRect((fi * data.width + x) * scale, y * scale, scale, scale);
    }
  });
  return canvas;
}

export function pixelSpriteToDataURL(data: PixelSpriteData, frame = 0, scale = 1): string {
  const one: PixelSpriteData = { ...data, frames: [data.frames[frame] || data.frames[0] || []] };
  return rasterizePixelSprite(one, scale).toDataURL('image/png');
}

/** Görselleri ve sprite sheet'leri önbellekler — her karede yeni Image oluşturmayı engeller */
export class SpriteCache {
  private images = new Map<string, HTMLImageElement>();
  private sheets = new Map<string, { content: string; meta: string; sheet: SpriteSheet }>();

  image(src: string): HTMLImageElement | null {
    if (typeof Image === 'undefined') return null;
    let img = this.images.get(src);
    if (!img) {
      img = new Image();
      img.src = src;
      this.images.set(src, img);
    }
    return img;
  }

  /** Asset içeriğinden sprite sheet üretir (içerik değişince yeniden oluşturur) */
  sheet(key: string, content: string | undefined, meta?: Record<string, unknown>): SpriteSheet | null {
    if (!content) return null;
    const metaKey = meta ? JSON.stringify(meta) : '';
    const cached = this.sheets.get(key);
    if (cached && cached.content === content && cached.meta === metaKey) {
      if (!cached.sheet.ready) this.refreshImageSheet(cached.sheet, meta);
      return cached.sheet;
    }
    const parsed = parseSpriteContent(content);
    if (!parsed) return null;
    let sheet: SpriteSheet;
    if (parsed.kind === 'pixel') {
      const canvas = rasterizePixelSprite(parsed.data);
      sheet = { source: canvas, frameW: parsed.data.width, frameH: parsed.data.height, frameCount: parsed.data.frames.length, cols: parsed.data.frames.length, ready: true };
    } else {
      const img = this.image(parsed.src)!;
      sheet = { source: img, frameW: 32, frameH: 32, frameCount: 1, cols: 1, ready: false };
      this.refreshImageSheet(sheet, meta);
    }
    this.sheets.set(key, { content, meta: metaKey, sheet });
    return sheet;
  }

  private refreshImageSheet(sheet: SpriteSheet, meta?: Record<string, unknown>) {
    const img = sheet.source as HTMLImageElement;
    if (!img.complete || img.naturalWidth === 0) return;
    const fw = Number(meta?.frameWidth) || img.naturalWidth;
    const fh = Number(meta?.frameHeight) || img.naturalHeight;
    const cols = Math.max(1, Math.floor(img.naturalWidth / fw));
    const rows = Math.max(1, Math.floor(img.naturalHeight / fh));
    sheet.frameW = fw; sheet.frameH = fh; sheet.cols = cols; sheet.frameCount = cols * rows; sheet.ready = true;
  }

  clear() { this.sheets.clear(); }
}

export function drawSheetFrame(ctx: CanvasRenderingContext2D, sheet: SpriteSheet, frame: number, dx: number, dy: number, dw: number, dh: number) {
  if (!sheet.ready) return false;
  const f = ((Math.floor(frame) % sheet.frameCount) + sheet.frameCount) % sheet.frameCount;
  const sx = (f % sheet.cols) * sheet.frameW;
  const sy = Math.floor(f / sheet.cols) * sheet.frameH;
  ctx.drawImage(sheet.source, sx, sy, sheet.frameW, sheet.frameH, dx, dy, dw, dh);
  return true;
}

/** PNG/ImageData → Nimble piksel sprite (renkleri palete ekler, en fazla 255 renk) */
export function imageDataToPixelSprite(img: ImageData, frameW: number, frameH: number): PixelSpriteData {
  const palette = ['transparent'];
  const colorIndex = new Map<string, number>();
  const cols = Math.max(1, Math.floor(img.width / frameW));
  const rows = Math.max(1, Math.floor(img.height / frameH));
  const frames: number[][] = [];
  const hex = (n: number) => n.toString(16).padStart(2, '0');
  for (let fr = 0; fr < rows; fr++) {
    for (let fc = 0; fc < cols; fc++) {
      const frame: number[] = [];
      for (let y = 0; y < frameH; y++) {
        for (let x = 0; x < frameW; x++) {
          const px = fc * frameW + x, py = fr * frameH + y;
          const o = (py * img.width + px) * 4;
          if (img.data[o + 3] < 128) { frame.push(0); continue; }
          const key = `#${hex(img.data[o])}${hex(img.data[o + 1])}${hex(img.data[o + 2])}`;
          let idx = colorIndex.get(key);
          if (idx === undefined) {
            if (palette.length < 256) { idx = palette.length; palette.push(key); colorIndex.set(key, idx); }
            else idx = 1;
          }
          frame.push(idx);
        }
      }
      frames.push(frame);
    }
  }
  return { format: 'nimble-pixel', width: frameW, height: frameH, palette, frames, fps: 8 };
}
