import type { Metadata } from 'next';
import Link from 'next/link';
import { statSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Schibsted_Grotesk } from 'next/font/google';
import PixelHeadline from '@/components/site/PixelHeadline';
import LiveDemo from '@/components/site/LiveDemo';
import SpriteIcon from '@/components/site/SpriteIcon';
import { ExampleGameButton, CopyCommand } from '@/components/site/SiteActions';
import './site.css';

const sans = Schibsted_Grotesk({ subsets: ['latin', 'latin-ext'], weight: ['400', '500', '700', '800'] });

const VERSION = '0.3.0';

export const metadata: Metadata = {
  title: 'Nimble Engine — tarayıcıda 2D piksel oyun motoru',
  description: 'Açık kaynak 2D piksel oyun motoru ve editörü. Sprite çiz, seviye boya, ses üret ve oyununu tek bir HTML dosyası olarak yayınla.',
};

function fileSize(rel: string): string {
  try {
    const kb = statSync(join(process.cwd(), 'public', rel)).size / 1024;
    return kb > 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${Math.round(kb)} KB`;
  } catch {
    return '—';
  }
}

/** scripts/pack-release.mjs'in ürettiği SHA256SUMS.txt'den dosyanın özetini okur */
function sha256Of(name: string): string | null {
  try {
    const line = readFileSync(join(process.cwd(), 'public', 'downloads', 'SHA256SUMS.txt'), 'utf8')
      .split(/\r?\n/).find(l => l.trim().endsWith(`  ${name}`));
    return line ? line.split(/\s+/)[0] : null;
  } catch {
    return null;
  }
}

const FEATURES: { icon: 'hero' | 'coin' | 'slime' | 'tiles' | 'torch' | 'gem' | 'bat' | 'flag'; frame?: number; title: string; text: string }[] = [
  { icon: 'tiles', frame: 2, title: 'Keskin pikseller', text: 'Oyun 320×180 gibi sanal bir çözünürlükte çizilir ve tam sayı katlarıyla büyütülür. Bulanıklaşma yok, titreyen piksel yok. Dahili 5×7 bitmap yazı tipi Türkçe karakterleri de çizer.' },
  { icon: 'hero', title: 'Karakter oluşturucu', text: 'Saç, kıyafet, aksesuar ve renkleri seç; koşan, zıplayan, animasyonlu bir karakter saniyeler içinde projene eklensin. İstersen sonra piksel piksel düzenle.' },
  { icon: 'tiles', frame: 3, title: 'Harita oluşturucu', text: 'Temayı seç, tileset otomatik üretilsin. Rastgele seviye üret ya da kendin boya; oyuncu, para, düşman ve bitiş işaretlerini koy, tek tıkla oynanabilir sahneye dönüştür.' },
  { icon: 'coin', title: 'Piksel editörü ve animasyon', text: 'Sprite’ları motorun içinde çiz: kalem, kova, ayna, onion skin, kareler. Katmanlı serbest çizim aracıyla düz çizim yap, istersen piksel sanata çevir.' },
  { icon: 'tiles', frame: 0, title: 'Tilemap seviye editörü', text: 'Bir sprite’ı tileset yap, sahneye fırçayla seviye boya. Karolar katı, dekor veya tek yönlü platform olabilir; çarpışma otomatik çalışır.' },
  { icon: 'slime', title: 'Platformer fiziği', text: 'Yerçekimi, AABB çarpışma, tek yönlü platformlar, tetikleyici alanlar ve raycast. Scriptlerde onCollision ve onTrigger ile tepki ver.' },
  { icon: 'torch', title: 'Işık ve parçacıklar', text: 'Ortam karanlığı, titreyen 2D ışıklar, sekiz hazır parçacık efekti, ekran sarsıntısı ve parlama. Tarama çizgisi ve vinyet tek tıkla açılır.' },
  { icon: 'gem', title: 'Chiptune ses laboratuvarı', text: 'Zıplama, para, patlama gibi efektleri kaydırıcılarla üret, projeye kaydet ya da WAV olarak indir. Kendi müzik dosyalarını döngüde çal.' },
  { icon: 'bat', title: 'Kod, blok ya da ikisi', text: 'JavaScript scriptleri, Inspector’da görünen @property alanları ve otomatik tamamlama. Kod yazmak istemeyenler için blok editörü aynı nesnelere bağlanır.' },
  { icon: 'flag', title: 'Tek dosyada yayınla', text: 'Oyunun, internetsiz çalışan tek bir HTML dosyasına dönüşür. itch.io’ya ya da herhangi bir sunucuya yükle. Gamepad ve kayıt sistemi dahil.' },
];

export default function SitePage() {
  const zipSize = fileSize(`downloads/nimble-engine-${VERSION}.zip`);
  const runtimeSize = fileSize('runtime/nimble-runtime.js');
  const zipSha = sha256Of(`nimble-engine-${VERSION}.zip`);

  return (
    <div className={`site ${sans.className}`}>
      <header className="site-inner flex items-center justify-between gap-6 py-5">
        <Link href="/" className="flex items-center gap-3 no-underline" style={{ color: 'var(--ink)' }}>
          <SpriteIcon name="coin" size={28} />
          <span className="text-[20px] font-extrabold tracking-tight">Nimble</span>
        </Link>
        <nav aria-label="Ana menü" className="flex items-center gap-6 text-[16px] font-medium">
          <a href="#ozellikler" className="hidden sm:inline">Özellikler</a>
          <a href="#kod" className="hidden sm:inline">Kod</a>
          <a href="#indir">İndir</a>
          <Link href="/start" className="btn-ghost !min-h-0 !py-1.5 !px-3 !text-[15px] !shadow-[3px_3px_0_var(--ink)]">Editörü aç</Link>
        </nav>
      </header>

      <main>
        {/* ── Hero: başlık + canlı oyun ── */}
        <section className="site-inner grid gap-12 lg:grid-cols-[minmax(0,1fr)_auto] items-center pt-10 pb-20">
          <div className="flex flex-col gap-8 min-w-0">
            <h1 className="sr-only">Piksel oyunlarını tarayıcıda yap</h1>
            <PixelHeadline text={'PİKSEL\nOYUNLARINI\nTARAYICIDA YAP'} maxDot={8} />
            <p className="lede">
              Nimble, 2D piksel oyunları için açık kaynak bir oyun motoru ve editör. Sahneni kur, sprite’ını çiz,
              sesini üret ve oyununu tek bir HTML dosyası olarak yayınla.
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <a className="btn-coin" href={`/downloads/nimble-engine-${VERSION}.zip`} download>
                Nimble {VERSION} indir <small>ZIP, {zipSize}</small>
              </a>
              <Link className="btn-ghost" href="/start">Tarayıcıda aç</Link>
            </div>
            <ul className="flex flex-wrap gap-x-6 gap-y-1 list-none p-0 m-0 text-[15px] text-[var(--ink-soft)]">
              <li>MIT lisansı</li>
              <li>Windows, macOS, Linux</li>
              <li>Kurulum istemeyen web editörü</li>
            </ul>
          </div>
          <LiveDemo />
        </section>

        <div className="ground" aria-hidden="true" />

        {/* ── Özellikler ── */}
        <section id="ozellikler" className="site-inner py-20">
          <div className="max-w-[46ch] mb-12">
            <h2>Bir oyunu bitirmek için gerekenler, motorun içinde</h2>
            <p className="lede">Ayrı bir çizim programı, harita editörü, ses aracı ya da derleme zinciri kurmana gerek yok. Hepsi Stüdyo’da.</p>
          </div>
          <div className="grid gap-x-16 gap-y-10 md:grid-cols-2">
            {FEATURES.map(f => (
              <div key={f.title} className="feature">
                <SpriteIcon name={f.icon} frame={f.frame} size={56} />
                <div>
                  <h3>{f.title}</h3>
                  <p>{f.text}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ── Kod ── */}
        <section id="kod" className="bg-[var(--paper-deep)] py-20">
          <div className="site-inner grid gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] items-start">
            <div className="flex flex-col gap-5">
              <h2>Karakterini birkaç satırda yürüt</h2>
              <p className="lede">
                <code>@property</code> ile yazdığın her değer Inspector’da bir alan olur; oyun tasarımcısı kodu açmadan
                hızı ve zıplamayı ayarlar. <code>Nimble.</code> yazdığında editör tüm API’yi önerir.
              </p>
              <p className="text-[16px] text-[var(--ink-soft)]">
                Fizik, animasyon, kamera, ses, parçacık, tween, zamanlayıcı, sahne geçişi, kayıt ve gamepad için
                yüzden fazla fonksiyon editördeki API sekmesinde açıklamalı olarak duruyor.
              </p>
            </div>
            <pre className="code-panel pixel-cut m-0" aria-label="Örnek Nimble scripti"><code>
<span className="p">@property</span> speed: <span className="s">110</span>{'\n'}
<span className="p">@property</span> jumpForce: <span className="s">360</span>{'\n\n'}
<span className="k">function</span> start() {'{'}{'\n'}
{'  '}Nimble.follow(This, <span className="s">8</span>);{'\n'}
{'}'}{'\n\n'}
<span className="k">function</span> update(dt) {'{'}{'\n'}
{'  '}<span className="k">const</span> v = Nimble.getVelocity(This);{'\n'}
{'  '}v.x = Nimble.getAxis(<span className="s">&apos;horizontal&apos;</span>) * speed;{'\n\n'}
{'  '}<span className="k">if</span> (Nimble.isActionPressed(<span className="s">&apos;jump&apos;</span>) &amp;&amp; Nimble.isGrounded(This)) {'{'}{'\n'}
{'    '}v.y = -jumpForce;{'\n'}
{'    '}Nimble.sfx(<span className="s">&apos;jump&apos;</span>);{'\n'}
{'    '}Nimble.emit(This, <span className="s">&apos;dust&apos;</span>);{'\n'}
{'  }'}{'\n\n'}
{'  '}Nimble.setVelocity(This, v.x, v.y);{'\n'}
{'  '}Nimble.play(This, v.x ? <span className="s">&apos;run&apos;</span> : <span className="s">&apos;idle&apos;</span>);{'\n'}
{'}'}{'\n\n'}
<span className="k">function</span> onTrigger(other) {'{'}{'\n'}
{'  '}<span className="k">if</span> (other.tag === <span className="s">&apos;Coin&apos;</span>) Nimble.state.coins++;{'\n'}
{'}'}
</code></pre>
          </div>
        </section>

        {/* ── İndir ── */}
        <section id="indir" className="site-inner py-20 grid gap-16 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
          <div>
            <h2>İndir</h2>
            <p className="lede mb-8">Sürüm {VERSION}. Editör, motor, şablonlar ve tüm kaynak kodu tek pakette.</p>
            <table className="downloads">
              <tbody>
                <tr>
                  <td>
                    <h3>Nimble Engine {VERSION}</h3>
                    <p className="text-[15px] text-[var(--ink-soft)]">Editör ve motorun kaynak kodu, iki oynanabilir şablon</p>
                    {zipSha && (
                      <p className="text-[13px] text-[var(--ink-soft)] mt-2">
                        SHA-256: <code className="break-all text-[12px]">{zipSha}</code>
                      </p>
                    )}
                  </td>
                  <td className="size">ZIP, {zipSize}</td>
                  <td className="action"><a className="btn-coin" href={`/downloads/nimble-engine-${VERSION}.zip`} download>İndir</a></td>
                </tr>
                <tr>
                  <td>
                    <h3>Runtime</h3>
                    <p className="text-[15px] text-[var(--ink-soft)]">nimble-runtime.js ile oyunlarını kendi sayfana göm</p>
                  </td>
                  <td className="size">JS, {runtimeSize}</td>
                  <td className="action"><a className="btn-ghost" href="/runtime/nimble-runtime.js" download>İndir</a></td>
                </tr>
                <tr>
                  <td>
                    <h3>Örnek oyun</h3>
                    <p className="text-[15px] text-[var(--ink-soft)]">Yukarıdaki platformer, internetsiz çalışan tek bir dosya</p>
                  </td>
                  <td className="size">HTML</td>
                  <td className="action"><ExampleGameButton /></td>
                </tr>
              </tbody>
            </table>
          </div>

          <div>
            <h2>Kurulum</h2>
            <p className="lede mb-8">Node.js 20 veya üstü gerekir.</p>
            <p className="text-[15px] text-[var(--ink-soft)] mb-6">
              İndirdiğin dosyanın değiştirilmediğini doğrulamak için PowerShell&apos;de <code>Get-FileHash</code> ile çıkan değeri
              tablodaki SHA-256 ile karşılaştır. Tüm özetler <a href="/downloads/SHA256SUMS.txt" download>SHA256SUMS.txt</a> dosyasında.
            </p>
            <ol className="steps">
              <li><div><p className="mb-2">Zip dosyasını bir klasöre çıkar ve klasörde terminal aç.</p></div></li>
              <li><div><p className="mb-2">Bağımlılıkları yükle.</p><CopyCommand command="npm install" /></div></li>
              <li><div><p className="mb-2">Editörü başlat.</p><CopyCommand command="npm run dev" /></div></li>
              <li><div><p><a href="http://localhost:3000/start">localhost:3000/start</a> adresini aç ve bir şablon seç.</p></div></li>
            </ol>
          </div>
        </section>

        {/* ── Sürüm notları ── */}
        <section className="bg-[var(--ink)] text-[var(--paper)] py-20">
          <div className="site-inner grid gap-10 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]">
            <div>
              <h2 style={{ color: 'var(--paper)' }}>{VERSION} sürümünde yeni</h2>
              <p className="text-[16px]" style={{ color: '#b9b3d6' }}>Önceki sürümlerdeki her özellik yerinde duruyor; her sürüm üzerine ekliyor.</p>
            </div>
            <div className="flex flex-col gap-8">
            <ul className="grid gap-3 sm:grid-cols-2 m-0 pl-5 text-[16px]" style={{ color: '#d8d3ea' }}>
              <li>Nimble Stüdyo: editörün içinde tam ekran yapım alanı</li>
              <li>Karakter oluşturucu: 6 saç, 5 kıyafet, 8 aksesuar, animasyonlu çıktı</li>
              <li>Harita oluşturucu: 6 temalı tileset, katmanlar, rastgele seviye</li>
              <li>İşaretlerle oyuncu, para, düşman, bitiş ve ışık yerleştirme</li>
              <li>Serbest çizim: katmanlar, fırça, şekiller, kova, PNG</li>
              <li>Çizimi piksel sanata çevirme ve renk azaltma</li>
            </ul>
            <p className="m-0 text-[15px]" style={{ color: '#b9b3d6' }}>0.2.0 ile gelenler:</p>
            <ul className="grid gap-3 sm:grid-cols-2 m-0 pl-5 text-[16px]" style={{ color: '#d8d3ea' }}>
              <li>Fizik motoru, tek yönlü platformlar ve raycast</li>
              <li>Tilemap bileşeni ve sahnede karo fırçası</li>
              <li>Piksel editörü, PNG içe/dışa aktarma</li>
              <li>Ses laboratuvarı ve WAV dışa aktarma</li>
              <li>2D ışıklar, parçacıklar, kamera takibi ve sarsıntı</li>
              <li>Çoklu sahne ve oyun içinde sahne geçişi</li>
              <li>Sürükle bırak ile taşıma, ızgaraya yapışma, çoğaltma</li>
              <li>Tek dosyalık HTML dışa aktarma ve /play oynatıcısı</li>
              <li>Nesne scriptlerinde @property ve yaşam döngüsü düzeltmeleri</li>
              <li>Platformer ve zindan şablonları</li>
            </ul>
            </div>
          </div>
        </section>
      </main>

      <footer className="site-inner flex flex-wrap items-center justify-between gap-4 py-8 text-[15px] text-[var(--ink-soft)]">
        <span>Nimble Engine {VERSION}, MIT lisansı ile.</span>
        <span className="flex gap-6">
          <Link href="/start">Editör</Link>
          <Link href="/play?demo=dungeon">Zindan demosunu oyna</Link>
        </span>
      </footer>
    </div>
  );
}
