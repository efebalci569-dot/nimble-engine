# Nimble Engine — Güvenlik

Bu belge sitenin ve editörün hangi saldırılara karşı nasıl korunduğunu, bilinen sınırları ve yayına alırken yapılması gerekenleri anlatır.

## Mimari ve saldırı yüzeyi

- Uygulamada **sunucu tarafında veri yok**: veritabanı, oturum, çerez, form, API rotası ve Server Action bulunmuyor. Projeler kullanıcının kendi tarayıcısında (localStorage) durur.
- Sunucu yalnızca sayfaları ve statik dosyaları servis eder. Bu yüzden asıl risk tarayıcı tarafındadır: XSS, tıklama hırsızlığı (clickjacking), başkasının hazırladığı kötü niyetli proje dosyaları ve tedarik zinciri.

## Uygulanan önlemler

| Tehdit | Önlem | Dosya |
|---|---|---|
| Bilinen kütüphane açıkları | Next.js 16.4.6'ya yükseltildi (Windows'ta kimlik doğrulamasız RCE dahil 19 açık kapandı); `npm audit` → 0 açık. Sürümler sabitlendi. | `package.json` |
| XSS / script enjeksiyonu | Her istekte yeni **nonce** + `'strict-dynamic'` ile katı CSP. Inline script yalnızca nonce'la çalışır; harici hiçbir kaynağa izin yok. `object-src 'none'`, `base-uri 'none'`. | `proxy.ts`, `lib/security/headers.mjs` |
| `eval` | Ana sayfa, başlatıcı ve oynatıcıda **kapalı**. Yalnızca editörde (kullanıcının kendi oyununu çalıştırmak için) ve izole kum havuzunda açık. | `proxy.ts` |
| Kötü niyetli oyun / proje dosyası | `/play` ve sitedeki demo oyunları `sandbox="allow-scripts"` iframe'de (opak köken) çalıştırır: oyun kodu site çerezlerine, localStorage'a, diğer projelere ve üst sayfaya erişemez; açılır pencere açamaz, sayfayı yönlendiremez. | `components/sandbox/SandboxedGame.tsx`, `public/sandbox/*` |
| Projeyi editöre içe aktarma | Boyut sınırı (50 MB), prototip kirletmeye kapalı JSON okuma, şema doğrulaması ve temizleme; proje kod içeriyorsa açmadan önce uyarı. | `lib/security/project-validate.ts` |
| Dosya yüklemeleri | Görsel ≤ 8 MB ve ≤ 2048×2048, yalnızca PNG/JPEG/GIF/WebP; ses ≤ 6 MB; script ≤ 512 KB. | `FileExplorer`, `PixelEditor`, `PaintStudio`, `SoundLab` |
| Harici kaynaklarla takip / veri sızdırma | Sprite'lar yalnızca gömülü raster görsel veya aynı site yolu olabilir; sesler yalnızca gömülü veri. CSP de dış bağlantıları engeller. | `lib/engine/assets.ts`, `lib/engine/audio.ts` |
| Tedarik zinciri (CDN) | Monaco kod editörü CDN yerine siteden servis edilir; sayfada üçüncü taraf script yok. | `scripts/copy-monaco.mjs` |
| Clickjacking | `frame-ancestors 'none'` + `X-Frame-Options: DENY` (kum havuzu yalnızca aynı siteden gömülebilir). | `proxy.ts`, `next.config.ts` |
| MIME karıştırma | `X-Content-Type-Options: nosniff`; indirme dosyaları `Content-Disposition: attachment` ve `sandbox` CSP ile tarayıcıda belge olarak çalıştırılamaz. | `next.config.ts` |
| Pencereler arası saldırılar | `Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Resource-Policy: same-origin` (kum havuzu dosyaları hariç). | `lib/security/headers.mjs` |
| Gereksiz tarayıcı yetkileri | `Permissions-Policy` ile kamera, mikrofon, konum, ödeme, USB vb. kapalı; yalnızca gamepad, ses ve tam ekran açık. | `lib/security/headers.mjs` |
| HTTPS düşürme | Üretimde HSTS (2 yıl, preload) ve `upgrade-insecure-requests`. | `lib/security/headers.mjs` |
| Beklenmeyen istekler | Yalnızca GET/HEAD kabul edilir (405); kullanılmayan `/_next/image` uç noktası kapalı (404); `X-Powered-By` gizli; kaynak haritaları yayınlanmaz. | `proxy.ts`, `next.config.ts` |
| Değiştirilmiş indirme dosyası | Sürüm zip'i ve runtime için SHA-256 özetleri (`/downloads/SHA256SUMS.txt`), sitede gösterilir. | `scripts/pack-release.mjs` |
| Pakete sızan gizli bilgi | Paketleyici `.env`, anahtar/sertifika, `.npmrc`, "secret"/"credential" içeren dosyaları her durumda dışarıda bırakır. | `scripts/pack-release.mjs` |

## Bilinen sınırlar (bilerek kabul edilen riskler)

- **Editörde "Çalıştır":** Oyun kodu editör sayfasının içinde, sitenin yetkileriyle çalışır (editör ile oyun aynı canvas'ı paylaşır). Bu yüzden içe aktarılan projelerde kod varsa kullanıcı uyarılır. Güvenmediğin bir projeyi **/play** sayfasına bırakarak izole çalıştır.
- **Kum havuzunda kayıt yok:** `/play`'de oyunlar opak kökende çalıştığı için `Nimble.save/load` kalıcı değildir (bilerek).
- **`style-src 'unsafe-inline'`:** React'in sunucuda ürettiği `style` öznitelikleri ve Monaco için gerekli. Stil enjeksiyonu script çalıştıramaz.
- **Dışa aktarılan HTML oyunları** kullanıcının kendi dosyasıdır; nereye yüklendiklerine göre o sitenin güvenlik ayarları geçerlidir.
- **Hizmet engelleme (DDoS) ve hız sınırlama** uygulama kodunda çözülemez; barındırma katmanında yapılmalıdır (aşağıya bakın).

## Yayına alırken

1. Her zaman HTTPS ile yayınla (HSTS yalnızca HTTPS'te çalışır).
2. Siteyi bir CDN / WAF arkasına koy (ör. Vercel, Cloudflare): DDoS koruması, hız sınırlama ve bot filtresi orada yapılır.
3. Next.js sunucusunu (`npm run build && npm start`) kullan; `output: 'export'` ile statik dışa aktarırsan proxy ve başlıklar çalışmaz, aynı başlıkları barındırıcının ayarlarına eklemen gerekir.
4. Bağımlılıkları düzenli güncelle: `npm audit` ve `npm outdated`.
5. Sürüm çıkarırken `npm run pack` çalıştır; sitedeki SHA-256 değerleri otomatik güncellenir.

## Açık bildirme

Bir güvenlik açığı bulursan lütfen herkese açık bir issue açmadan önce proje sahibine özel olarak bildir. Proje sahibi bu bölüme bir iletişim adresi eklemelidir.
