// ══════════════════════════════════════════════════════════════
//  Güvenlik proxy'si — her sayfa isteğinde:
//   • yeni bir CSP nonce'u üretir (inline script enjeksiyonu çalışmaz)
//   • yalnızca GET/HEAD kabul eder (sitede form/sunucu eylemi yok)
//   • kullanılmayan görsel optimizasyon uç noktasını kapatır
//   • güvenlik başlıklarını ekler
// ══════════════════════════════════════════════════════════════
import { NextResponse, type NextRequest } from 'next/server';
import { BASE_SECURITY_HEADERS, CORP_SAME_ORIGIN, pageCsp } from './lib/security/headers.mjs';

/** Oyun scriptlerini sayfanın içinde çalıştıran tek rota editördür */
const EVAL_ROUTES = ['/editor'];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new NextResponse('Method Not Allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
  }
  // Uygulama next/image kullanmıyor: geçmişte açık çıkmış bu uç noktayı tamamen kapat
  if (pathname.startsWith('/_next/image')) {
    return new NextResponse('Not Found', { status: 404 });
  }

  const nonce = btoa(crypto.randomUUID());
  const csp = pageCsp(nonce, { allowEval: EVAL_ROUTES.some(r => pathname === r || pathname.startsWith(r + '/')) });

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-nonce', nonce);
  requestHeaders.set('Content-Security-Policy', csp);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set('Content-Security-Policy', csp);
  response.headers.set('X-Frame-Options', 'DENY');
  for (const h of [...BASE_SECURITY_HEADERS, CORP_SAME_ORIGIN]) response.headers.set(h.key, h.value);
  return response;
}

export const config = {
  matcher: [
    {
      // Statik dosyalar (başlıkları next.config.ts verir) hariç tüm yollar
      source: '/((?!_next/static|favicon.ico|icon.png|runtime/|downloads/|monaco/|sandbox/).*)',
      missing: [
        { type: 'header', key: 'next-router-prefetch' },
        { type: 'header', key: 'purpose', value: 'prefetch' },
      ],
    },
  ],
};
