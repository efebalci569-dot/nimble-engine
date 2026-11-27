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
| `npm run dev` | Runtime'ı paketler ve geliştirme sunucusunu başlatır |
| `npm run build` | Runtime + production build |
| `npm run build:runtime` | `lib/engine/runtime-player.ts` → `public/runtime/nimble-runtime.js` |
| `npm run pack` | Kaynak kodunu `public/downloads/nimble-engine-<sürüm>.zip` olarak paketler (sitedeki indirme) |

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

---

<details>
<summary>Orijinal create-next-app README</summary>

This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

</details>
