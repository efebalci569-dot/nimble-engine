// ══════════════════════════════════════════════════════════════
//  Nimble API başvurusu — editördeki API sekmesi, Monaco otomatik tamamlama
//  ve web sitesindeki dokümantasyon bu tek kaynaktan üretilir.
// ══════════════════════════════════════════════════════════════

export interface ApiEntry { sig: string; desc: string; }
export interface ApiGroup { title: string; items: ApiEntry[]; }

export const API_GROUPS: ApiGroup[] = [
  {
    title: 'Yaşam döngüsü (script içinde tanımlayın)',
    items: [
      { sig: 'function start()', desc: 'Sahne başladığında bir kez çalışır.' },
      { sig: 'function update(dt)', desc: 'Her karede çalışır. dt = geçen süre (saniye).' },
      { sig: 'function lateUpdate(dt)', desc: 'Fizik ve animasyondan sonra çalışır (kamera/parallax için).' },
      { sig: 'function onCollision(other)', desc: 'Katı bir cisimle temas başladığında.' },
      { sig: 'function onTrigger(other)', desc: 'Tetikleyici (isTrigger) alana girildiğinde.' },
      { sig: 'function onTriggerExit(other)', desc: 'Tetikleyici alandan çıkıldığında.' },
      { sig: 'function onClick()', desc: 'Nesneye fare ile tıklandığında.' },
      { sig: 'function onKeyDown(key)', desc: 'Bir tuşa basıldığında.' },
      { sig: 'function onDestroy()', desc: 'Nesne yok edilmeden hemen önce.' },
      { sig: 'function onDraw(ctx)', desc: 'Dünya koordinatlarında özel Canvas çizimi.' },
      { sig: '@property speed: 120', desc: 'Inspector’da düzenlenebilen değişken tanımlar; script içinde doğrudan `speed` olarak kullanılır.' },
      { sig: 'This', desc: 'Script’in bağlı olduğu nesne.' },
    ],
  },
  {
    title: 'Nesneler',
    items: [
      { sig: 'Nimble.find(name)', desc: 'Ada göre nesne bulur.' },
      { sig: 'Nimble.findAll(tag?)', desc: 'Etikete göre tüm nesneler.' },
      { sig: 'Nimble.findByTag(tag)', desc: 'Etikete sahip ilk nesne.' },
      { sig: 'Nimble.create(name, x, y)', desc: 'Boş nesne oluşturur.' },
      { sig: 'Nimble.spawn(template, x, y)', desc: 'Bir nesneyi (pasif olsa bile) scriptleriyle kopyalar — prefab gibi.' },
      { sig: 'Nimble.destroy(obj)', desc: 'Nesneyi ve çocuklarını siler.' },
      { sig: 'Nimble.setActive(obj, bool)', desc: 'Nesneyi açar/kapatır.' },
      { sig: 'Nimble.getPosition(obj) / setPosition(obj, x, y) / move(obj, dx, dy)', desc: 'Konum.' },
      { sig: 'Nimble.getRotation(obj) / setRotation(obj, deg)', desc: 'Döndürme.' },
      { sig: 'Nimble.getScale(obj) / setScale(obj, x, y)', desc: 'Ölçek.' },
      { sig: 'Nimble.setColor(obj, "#hex") / setOpacity(obj, a)', desc: 'Renk ve saydamlık.' },
      { sig: 'Nimble.getComponent(obj, "Light2D")', desc: 'Bileşen özelliklerine doğrudan erişim.' },
      { sig: 'Nimble.distance(a, b) / angleTo(a, b)', desc: 'Mesafe ve açı (derece).' },
    ],
  },
  {
    title: 'Fizik',
    items: [
      { sig: 'Nimble.getVelocity(obj) / setVelocity(obj, x, y) / addVelocity(obj, x, y)', desc: 'Rigidbody hızı (px/sn).' },
      { sig: 'Nimble.isGrounded(obj)', desc: 'Zemine basıyor mu?' },
      { sig: 'Nimble.isTouchingWall(obj)', desc: '-1 sol, 1 sağ, 0 yok.' },
      { sig: 'Nimble.overlaps(a, b)', desc: 'İki çarpışma kutusu kesişiyor mu?' },
      { sig: 'Nimble.raycast(x, y, dx, dy, maxDist)', desc: 'Işın gönderir: { object, x, y, distance } | null.' },
      { sig: 'Nimble.getBounds(obj)', desc: 'Çarpışma kutusu { x, y, w, h }.' },
    ],
  },
  {
    title: 'Animasyon & Sprite',
    items: [
      { sig: 'Nimble.play(obj, "run")', desc: 'AnimationPlayer klibini oynatır.' },
      { sig: 'Nimble.stopAnimation(obj)', desc: 'Animasyonu durdurur.' },
      { sig: 'Nimble.setFrame(obj, n) / getFrame(obj)', desc: 'Sprite karesi.' },
      { sig: 'Nimble.setSprite(obj, "Hero")', desc: 'Sprite asset’ini değiştirir.' },
      { sig: 'Nimble.flip(obj, flipX, flipY?)', desc: 'Sprite’ı aynalar.' },
      { sig: 'Nimble.setText(obj, "metin")', desc: 'Text bileşenini günceller.' },
      { sig: 'Nimble.tween(obj, { x, y, rotation, scale, opacity }, sn, "easeOutBack")', desc: 'Yumuşak geçiş; Promise döndürür.' },
    ],
  },
  {
    title: 'Kamera & Efektler',
    items: [
      { sig: 'Nimble.follow(obj, smoothing)', desc: 'Kamerayı nesneye kilitler.' },
      { sig: 'Nimble.getCamera() / setCamera(x, y) / setZoom(z)', desc: 'Kamera kontrolü.' },
      { sig: 'Nimble.shake(güç, süre)', desc: 'Ekran sarsıntısı.' },
      { sig: 'Nimble.flash("#fff", süre)', desc: 'Ekran parlaması.' },
      { sig: 'Nimble.emit(objVeyaXY, "explosion" | {…}, ek?)', desc: 'Parçacık patlaması: explosion, dust, sparkle, smoke, fire, confetti, hit, magic.' },
      { sig: 'Nimble.setEmitting(obj, bool)', desc: 'ParticleEmitter aç/kapat.' },
    ],
  },
  {
    title: 'Ses',
    items: [
      { sig: 'Nimble.sfx("jump")', desc: 'Hazır chiptune efekti: jump, coin, hit, explosion, powerup, laser, blip, step, hurt, select.' },
      { sig: 'Nimble.playSound("ad", { volume, pitch, loop })', desc: 'Ses Lab’de kaydedilen SFX veya içe aktarılan ses dosyası.' },
      { sig: 'Nimble.playMusic("ad") / stopMusic()', desc: 'Döngüsel arka plan müziği.' },
      { sig: 'Nimble.setVolume(0..1)', desc: 'Ana ses seviyesi.' },
    ],
  },
  {
    title: 'Girdi',
    items: [
      { sig: 'Nimble.isKeyDown("a") / isKeyPressed / isKeyReleased', desc: 'Klavye (space, left, right, up, down, enter, esc …).' },
      { sig: 'Nimble.isAction("jump") / isActionPressed("jump")', desc: 'Eylem eşleme: left, right, up, down, jump, action, cancel, pause — klavye + gamepad.' },
      { sig: 'Nimble.getAxis("horizontal" | "vertical")', desc: '-1..1 arası eksen (ok tuşları, WASD, analog çubuk).' },
      { sig: 'Nimble.setAction("jump", ["space", "k"])', desc: 'Tuş atamasını değiştirir.' },
      { sig: 'Nimble.isMouseDown() / isMousePressed() / getMouseWorld()', desc: 'Fare.' },
    ],
  },
  {
    title: 'Sahneler, zaman, durum',
    items: [
      { sig: 'Nimble.loadScene("Seviye 2") / restart() / getSceneName()', desc: 'Sahne geçişleri.' },
      { sig: 'Nimble.after(sn, fn) / every(sn, fn) / cancel(id)', desc: 'Oyun zamanına bağlı zamanlayıcılar.' },
      { sig: 'Nimble.pause() / resume() / setTimeScale(0.5)', desc: 'Duraklatma ve ağır çekim.' },
      { sig: 'Nimble.state', desc: 'Tüm scriptlerin paylaştığı durum nesnesi (sahneler arası korunur).' },
      { sig: 'Nimble.on(ad, fn) / emitEvent(ad, veri) / off(ad, fn)', desc: 'Olay yolu.' },
      { sig: 'Nimble.save(anahtar, değer) / load(anahtar, varsayılan)', desc: 'Kalıcı kayıt (localStorage).' },
      { sig: 'Nimble.getTime() / getDelta()', desc: 'Toplam süre ve kare süresi.' },
    ],
  },
  {
    title: 'Tilemap',
    items: [
      { sig: 'Nimble.getTile(tm, col, row) / setTile(tm, col, row, v)', desc: 'Karo oku/yaz (0 = boş).' },
      { sig: 'Nimble.worldToTile(tm, x, y)', desc: 'Dünya noktasının hücresi.' },
    ],
  },
  {
    title: 'HUD (ekran pikselleri)',
    items: [
      { sig: 'Nimble.drawText("SKOR 10", x, y, { color, size, align, shadow })', desc: 'Dahili 5×7 piksel yazı tipi (Türkçe karakterli).' },
      { sig: 'Nimble.drawRect(x, y, w, h, renk, dolu?)', desc: 'Dikdörtgen.' },
      { sig: 'Nimble.drawSprite("Coin", x, y, kare, ölçek)', desc: 'Ekrana sprite.' },
      { sig: 'Nimble.getWidth() / getHeight()', desc: 'Sanal oyun çözünürlüğü.' },
    ],
  },
  {
    title: 'Matematik & yardımcılar',
    items: [
      { sig: 'Nimble.random(min, max) / randomInt(min, max)', desc: 'Rastgele sayı.' },
      { sig: 'Nimble.chance(0.25) / pick([a, b, c])', desc: 'Olasılık ve rastgele seçim.' },
      { sig: 'Nimble.clamp(v, min, max) / lerp(a, b, t)', desc: 'Sınırlama ve ara değer.' },
      { sig: 'Nimble.log / warn / error', desc: 'Konsola yazdırır.' },
    ],
  },
];

/** Monaco için tip tanımları — otomatik tamamlama */
export const NIMBLE_DTS = `
interface Vec2 { x: number; y: number }
interface NimbleObject { id: string; name: string; tag: string; active: boolean; transform: { position: Vec2; rotation: number; scale: Vec2 }; components: { type: string; enabled: boolean; properties: Record<string, any> }[] }
type Target = string | NimbleObject;
type ParticlePreset = 'explosion' | 'dust' | 'sparkle' | 'smoke' | 'fire' | 'confetti' | 'hit' | 'magic';
type SfxPreset = 'jump' | 'coin' | 'hit' | 'explosion' | 'powerup' | 'laser' | 'blip' | 'step' | 'hurt' | 'select';
type Easing = 'linear' | 'easeInQuad' | 'easeOutQuad' | 'easeInOutQuad' | 'easeInCubic' | 'easeOutCubic' | 'easeInOutCubic' | 'easeOutBack' | 'easeInBack' | 'easeOutElastic' | 'easeOutBounce' | 'step';
interface TextOpts { size?: number; color?: string; align?: 'left' | 'center' | 'right'; shadow?: boolean | string; baseline?: 'top' | 'middle' | 'bottom' }
declare const This: NimbleObject;
declare const Nimble: {
  find(name: string): NimbleObject | undefined; findAll(tag?: string): NimbleObject[]; findByTag(tag: string): NimbleObject | undefined;
  create(name: string, x?: number, y?: number): NimbleObject; spawn(template: Target, x?: number, y?: number): NimbleObject | undefined; destroy(obj: Target): void;
  setActive(obj: Target, active: boolean): void; setTag(obj: Target, tag: string): void;
  getPosition(obj: Target): Vec2; setPosition(obj: Target, x: number, y: number): void; move(obj: Target, dx: number, dy: number): void;
  getRotation(obj: Target): number; setRotation(obj: Target, deg: number): void; getScale(obj: Target): Vec2; setScale(obj: Target, x: number, y: number): void;
  setColor(obj: Target, color: string): void; setOpacity(obj: Target, a: number): void; getComponent(obj: Target, type: string): Record<string, any> | undefined;
  getBounds(obj: Target): { x: number; y: number; w: number; h: number }; distance(a: Target, b: Target): number; angleTo(a: Target, b: Target): number;
  getVelocity(obj: Target): Vec2; setVelocity(obj: Target, x: number, y: number): void; addVelocity(obj: Target, x: number, y: number): void;
  isGrounded(obj: Target): boolean; isTouchingWall(obj: Target): -1 | 0 | 1; overlaps(a: Target, b: Target): boolean;
  raycast(x: number, y: number, dx: number, dy: number, maxDist?: number): { object: NimbleObject | undefined; x: number; y: number; distance: number } | null;
  play(obj: Target, clip: string, restart?: boolean): void; stopAnimation(obj: Target): void; setFrame(obj: Target, frame: number): void; getFrame(obj: Target): number;
  setSprite(obj: Target, sprite: string): void; flip(obj: Target, flipX: boolean, flipY?: boolean): void; setText(obj: Target, text: string): void;
  tween(obj: Target, props: { x?: number; y?: number; rotation?: number; scale?: number; scaleX?: number; scaleY?: number; opacity?: number }, duration: number, easing?: Easing, opts?: { delay?: number; loop?: boolean; yoyo?: boolean }): Promise<void>;
  getCamera(): { x: number; y: number; zoom: number }; setCamera(x: number, y: number): void; setZoom(z: number): void; follow(obj: Target | null, smoothing?: number): void;
  shake(intensity?: number, duration?: number): void; flash(color?: string, duration?: number): void; screenToWorld(x: number, y: number): Vec2; getMouseWorld(): Vec2;
  sfx(preset: SfxPreset, opts?: { volume?: number; pitch?: number; vary?: number }): void; playSound(name: string, opts?: { volume?: number; pitch?: number; loop?: boolean }): void;
  playMusic(name: string, opts?: { volume?: number }): void; stopMusic(): void; setVolume(v: number): void;
  emit(at: Target | Vec2, preset?: ParticlePreset | Record<string, any>, overrides?: Record<string, any>): void; setEmitting(obj: Target, on: boolean): void;
  after(seconds: number, fn: () => void): number; every(seconds: number, fn: () => void): number; cancel(id: number): void; wait(seconds: number): Promise<void>;
  setTimeScale(s: number): void; pause(): void; resume(): void; isPaused(): boolean;
  loadScene(name: string): void; restart(): void; getSceneName(): string;
  getTile(tilemap: Target, col: number, row: number): number; setTile(tilemap: Target, col: number, row: number, value: number): void; worldToTile(tilemap: Target, x: number, y: number): { col: number; row: number };
  drawText(text: string | number, x: number, y: number, opts?: TextOpts): void; drawRect(x: number, y: number, w: number, h: number, color?: string, filled?: boolean): void;
  drawSprite(name: string, x: number, y: number, frame?: number, scale?: number): void; measureText(text: string, size?: number): { w: number; h: number };
  isKeyDown(key: string): boolean; isKeyPressed(key: string): boolean; isKeyReleased(key: string): boolean;
  isMouseDown(): boolean; isMousePressed(): boolean; getMousePosition(): Vec2;
  isAction(action: 'left' | 'right' | 'up' | 'down' | 'jump' | 'action' | 'cancel' | 'pause' | string): boolean; isActionPressed(action: string): boolean;
  getAxis(axis: 'horizontal' | 'vertical'): number; setAction(action: string, keys: string[]): void;
  state: Record<string, any>; on(event: string, fn: (data?: any) => void): void; off(event: string, fn: (data?: any) => void): void; emitEvent(event: string, data?: any): void;
  save(key: string, value: any): void; load<T = any>(key: string, fallback?: T): T;
  getDelta(): number; getTime(): number; getWidth(): number; getHeight(): number;
  random(min: number, max: number): number; randomInt(min: number, max: number): number; chance(p: number): boolean; pick<T>(arr: T[]): T;
  clamp(v: number, min: number, max: number): number; lerp(a: number, b: number, t: number): number;
  log(...args: any[]): void; warn(...args: any[]): void; error(...args: any[]): void;
};
`;
