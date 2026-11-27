# Nimble Engine 0.3

Tarayıcıda çalışan, 2D **piksel** oyunlar için açık kaynak oyun motoru ve editör.

## Hızlı başlangıç

```bash
npm install
npm run dev
```

- `http://localhost:3000` — indirme / tanıtım sitesi (canlı oynanabilir demo)
- `http://localhost:3000/start` — editör başlatıcısı (şablonlar: Piksel Platformer, Karanlık Zindan)
- `http://localhost:3000/editor` — editör
- `http://localhost:3000/play` — kaydedilen projeyi tam ekran oynatır (`?demo=platformer` / `?demo=dungeon`)

## Komutlar

| Komut | Ne yapar |
|---|---|
| `npm run dev` | Runtime'ı paketler, Monaco'yu `public/monaco`'ya kopyalar ve geliştirme sunucusunu başlatır |
| `npm run build` | Runtime + production build |
| `npm run build:runtime` | `lib/engine/runtime-player.ts` → `public/runtime/nimble-runtime.js` |
| `npm run pack` | Kaynak kodunu `public/downloads/nimble-engine-<sürüm>.zip` olarak paketler (sitedeki indirme) |

## Masaüstü uygulaması (Windows .exe)

Editör ve Stüdyo'nun tamamı Electron ile tek bir Windows uygulaması olarak paketlenir. Uygulama,
derlenmiş Next.js sunucusunu yalnızca `127.0.0.1:47321` üzerinde başlatır ve editörü kendi
penceresinde açar; projeler uygulamanın kendi depolamasında kalır.

```powershell
cd desktop
npm install
npm run dist
```

Çıktılar `desktop/release/` klasöründe: `NimbleEngine-<sürüm>-portable.exe` (kurulumsuz, çift tıkla
çalışır) ve `NimbleEngine-<sürüm>-kurulum.exe` (masaüstü kısayollu kurulum). `npm run dist`,
ana projede `next build` (output: standalone) çalıştırır, sunucuyu `desktop/server`'a kopyalar ve
electron-builder ile paketler. Paketlemeden denemek için: `node prepare.mjs` sonra `npm start`.

## Güvenlik

Katı CSP (istek başına nonce), izole oyun kum havuzu, içe aktarma doğrulaması, güvenlik başlıkları ve SHA-256 doğrulamalı sürümler. Ayrıntılar, bilinen sınırlar ve yayına alma kontrol listesi: [SECURITY.md](SECURITY.md).

## Nimble Stüdyo (0.3)

Editörde üstteki **✦ Stüdyo** butonu (veya Görünüm / Oluştur menüsü) tam ekran yapım alanını açar. Burada yapılan her şey projeye asset olarak kaydedilir:

- **Karakter Oluşturucu:** ten, saç (6 stil), kıyafet (5 stil), aksesuar (8), renkler → 7 karelik animasyonlu 16×16 sprite (`idle`, `run`, `jump`). Tek tıkla sahneye Platformer / Top-down oyuncusu olarak eklenir.
- **Harita Oluşturucu:** 6 tema (Çayır, Orman, Zindan, Karlı dağ, Çöl, Volkan) için tileset otomatik üretilir; katmanlı boyama (fırça, silgi, dikdörtgen, kova, damlalık), rastgele platformer / zindan üretimi, oyuncu-para-düşman-bitiş-ışık işaretleri. **Sahneye uygula** ile tilemap katmanları ve gerçek oyun nesnelerine dönüşür; tekrar uygulamak sadece o haritadan gelen nesneleri yeniler. Haritalar `.map` asset'i olarak Proje penceresinde durur.
- **Piksel Çizim:** piksel editörü, geniş alanda.
- **Serbest Çizim:** katmanlar, fırça / silgi / çizgi / dikdörtgen / elips / kova / damlalık, keskin piksel modu, görsel içe aktarma. PNG sprite (şerit animasyon için kare genişliği) ya da **piksel sanata çevir** (boyut + renk sayısı) olarak kaydedilir.

## Motor özellikleri

- **Render:** sanal çözünürlük + tam sayı ölçekleme (piksel-mükemmel), sprite sheet, Y-sıralama, 5×7 bitmap font (Türkçe), tarama çizgisi, vinyet
- **Fizik:** Rigidbody, BoxCollider, tek yönlü platformlar, tetikleyiciler, raycast, `onCollision` / `onTrigger` / `onTriggerExit`
- **Tilemap:** tileset = sprite kareleri, sahnede fırça (B), katı / dekor / tek yönlü karolar
- **Animasyon:** AnimationPlayer klipleri, `Nimble.play()`, tween + 12 easing
- **Işık & efektler:** Light2D, ortam karanlığı, ParticleEmitter + 8 hazır efekt, kamera takibi/sınırları/sarsıntı/parlama
- **Ses:** chiptune SFX sentezleyici (Ses Lab), WAV dışa aktarma, ses dosyası içe aktarma, müzik döngüsü
- **Script:** `@property` → Inspector alanı, yaşam döngüsü kancaları, olay yolu, `Nimble.state`, kayıt sistemi, gamepad, eylem eşleme, çoklu sahne
- **Editör:** sürükle-taşı, ızgaraya yapışma, Ctrl+D çoğalt, F odakla, F5 oyna, sahne yönetimi, bileşen ekle/kaldır, hiyerarşide sürükleyerek ebeveyn atama, piksel editörü, API başvurusu + Monaco otomatik tamamlama
- **Yayınlama:** Dosya → *Oyunu HTML Olarak Dışa Aktar* — internetsiz çalışan tek dosya

Tüm API: editörde **API** sekmesi veya `lib/engine/api-docs.ts`.

## Proje yapısı

```
lib/engine/core.ts            Motor: döngü, render, fizik adımı, API
lib/engine/physics.ts         AABB, tilemap çarpışması, raycast
lib/engine/assets.ts          Piksel sprite formatı, sprite sheet önbelleği
lib/engine/audio.ts           WebAudio SFX sentezi, WAV
lib/engine/particles.ts       Parçacık sistemi
lib/engine/tween.ts           Easing + tween
lib/engine/pixel-font.ts      Bitmap yazı tipi
lib/engine/script-runtime.ts  Script derleme ve @property
lib/engine/templates.ts       Oynanabilir şablonlar (prosedürel piksel sanat)
lib/engine/runtime-player.ts  Editörsüz oynatıcı (dışa aktarılan oyunlar)
components/editor/*           Editör arayüzü (Piksel Editörü, Ses Lab dahil)
components/site/*, app/page.tsx  İndirme sitesi
```
