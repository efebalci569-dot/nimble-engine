// ══════════════════════════════════════════════════════════════
//  Nimble güvenlik başlıkları — tek kaynak.
//  next.config.ts (statik dosyalar) ve proxy.ts (sayfalar) buradan okur.
// ══════════════════════════════════════════════════════════════

const isDev = process.env.NODE_ENV === 'development';
/** Masaüstü uygulaması: sunucu yalnızca 127.0.0.1 üzerinde, HTTPS yok (desktop/main.cjs ayarlar) */
const isDesktop = process.env.NIMBLE_DESKTOP === '1';

/** Her yanıta eklenen başlıklar */
export const BASE_SECURITY_HEADERS = [
  // HTTPS'i zorunlu kıl (yalnızca üretimde; localhost'u etkilemesin)
  ...(isDev || isDesktop ? [] : [{ key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' }]),
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-DNS-Prefetch-Control', value: 'off' },
  { key: 'X-Permitted-Cross-Domain-Policies', value: 'none' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  {
    key: 'Permissions-Policy',
    // Oyunlar yalnızca gamepad, ses ve tam ekran kullanır; geri kalan her şey kapalı
    value: [
      'camera=()', 'microphone=()', 'geolocation=()', 'payment=()', 'usb=()', 'serial=()', 'hid=()', 'bluetooth=()',
      'midi=()', 'magnetometer=()', 'gyroscope=()', 'accelerometer=()', 'display-capture=()',
      'publickey-credentials-get=()', 'screen-wake-lock=()', 'idle-detection=()',
      'gamepad=*', 'autoplay=*', 'fullscreen=*',
    ].join(', '),
  },
];

/** Sayfalar ve özel dosyalar: başka sitelerden gömülemez */
export const CORP_SAME_ORIGIN = { key: 'Cross-Origin-Resource-Policy', value: 'same-origin' };
/**
 * Oyun kum havuzu opak bir kökende çalışır; runtime ve runner dosyalarını
 * yükleyebilmesi için bunlar 'cross-origin' olmalı (içerikleri herkese açık).
 */
export const CORP_CROSS_ORIGIN = { key: 'Cross-Origin-Resource-Policy', value: 'cross-origin' };

/** Sayfa CSP'si: istek başına nonce + 'strict-dynamic'. Harici hiçbir kaynağa izin yok. */
export function pageCsp(nonce, { allowEval = false } = {}) {
  const evalSrc = allowEval || isDev ? " 'unsafe-eval'" : '';
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${evalSrc}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "media-src 'self' data: blob:",
    "connect-src 'self' data: blob:" + (isDev ? ' ws: wss:' : ''),
    "worker-src 'self' blob:",
    "frame-src 'self'",
    "child-src 'self' blob:",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(isDev || isDesktop ? [] : ['upgrade-insecure-requests']),
  ].join('; ');
}

/**
 * Oyun kum havuzu CSP'si (public/sandbox/runner.html).
 * Bu belge sandbox="allow-scripts" ile, opak bir kökende çalışır: site çerezlerine,
 * localStorage'a ve sayfaya erişemez. Kullanıcı scriptleri için eval yalnızca burada açıktır.
 */
export const SANDBOX_CSP = [
  "default-src 'none'",
  "script-src 'self' 'unsafe-eval'",
  "style-src 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "media-src data: blob:",
  "connect-src 'self' data: blob:",
  "font-src 'none'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'self'",
].join('; ');

/** İndirilebilir statik dosyalar için CSP (doğrudan açılsalar bile script çalışmaz) */
export const STATIC_CSP = "default-src 'none'; frame-ancestors 'none'; sandbox";
