// ══════════════════════════════════════════════════════════════
//  Nimble Script Kütüphanesi — hazır, Inspector'dan ayarlanabilir scriptler
// ══════════════════════════════════════════════════════════════

export const PLATFORMER_CONTROLLER = `// ══════════════════════════════════════════════════
//  PLATFORMER CONTROLLER — Rigidbody + BoxCollider ile çalışır
//  Coyote time, zıplama tamponu, değişken zıplama yüksekliği,
//  animasyon (idle / run / jump) ve toz efektleri içerir.
// ══════════════════════════════════════════════════

@property speed: 110          // Yürüme hızı (px/sn)
@property accel: 1100         // Hızlanma
@property jumpForce: 360      // Zıplama gücü
@property coyoteTime: 0.1     // Kenardan düştükten sonra zıplama toleransı
@property jumpBuffer: 0.12    // Erken basılan zıplamayı hatırlama süresi
@property fallLimit: 420      // Bu Y'nin altına düşünce sahne yeniden başlar

let coyote = 0;
let buffer = 0;
let wasGrounded = true;

function feet() {
  const b = Nimble.getBounds(This);
  return { x: b.x + b.w / 2, y: b.y + b.h };
}

function start() {
  Nimble.follow(This, 8);
}

function update(dt) {
  const v = Nimble.getVelocity(This);
  const dir = Nimble.getAxis('horizontal');
  const target = dir * speed;
  const a = accel * dt;
  if (v.x < target) v.x = Math.min(target, v.x + a);
  else if (v.x > target) v.x = Math.max(target, v.x - a);

  const grounded = Nimble.isGrounded(This);
  coyote = grounded ? coyoteTime : coyote - dt;
  buffer = Nimble.isActionPressed('jump') ? jumpBuffer : buffer - dt;

  if (buffer > 0 && coyote > 0) {
    v.y = -jumpForce;
    buffer = 0;
    coyote = 0;
    Nimble.sfx('jump');
    Nimble.emit(feet(), 'dust');
  }
  // Tuş bırakılırsa zıplamayı kısalt
  if (!Nimble.isAction('jump') && v.y < -140) v.y = -140;
  Nimble.setVelocity(This, v.x, v.y);

  if (grounded && !wasGrounded) Nimble.emit(feet(), 'dust', { count: 4 });
  wasGrounded = grounded;

  if (dir !== 0) Nimble.flip(This, dir < 0);
  if (!grounded) Nimble.play(This, 'jump');
  else if (Math.abs(v.x) > 12) Nimble.play(This, 'run');
  else Nimble.play(This, 'idle');

  if (This.transform.position.y > fallLimit) {
    Nimble.sfx('hurt');
    Nimble.restart();
  }
}
`;

export const TOPDOWN_CONTROLLER = `// ══════════════════════════════════════════════════
//  TOP-DOWN CONTROLLER — 8 yönlü hareket (yerçekimi yok)
//  Rigidbody (gravityScale: 0) + BoxCollider ile çalışır.
// ══════════════════════════════════════════════════

@property speed: 80        // Hareket hızı
@property smoothing: 14    // İvmelenme yumuşaklığı

function start() {
  Nimble.follow(This, 10);
}

function update(dt) {
  let x = Nimble.getAxis('horizontal');
  let y = Nimble.getAxis('vertical');
  const len = Math.hypot(x, y);
  if (len > 1) { x /= len; y /= len; }
  const v = Nimble.getVelocity(This);
  const k = Math.min(1, smoothing * dt);
  v.x += (x * speed - v.x) * k;
  v.y += (y * speed - v.y) * k;
  Nimble.setVelocity(This, v.x, v.y);

  if (x !== 0) Nimble.flip(This, x < 0);
  Nimble.play(This, len > 0.1 ? 'run' : 'idle');
}
`;

export const COLLECTIBLE = `// ══════════════════════════════════════════════════
//  COLLECTIBLE — "Player" etiketli nesne dokununca toplanır
//  BoxCollider (Tetikleyici açık) gerektirir.
// ══════════════════════════════════════════════════

@property value: 1           // Kaç puan
@property stateKey: coins    // Nimble.state içindeki sayaç adı
@property sound: coin        // Çalınacak ses (ön ayar veya ses asset'i)
@property bob: 1.5           // Yukarı-aşağı süzülme miktarı

let t = 0;
let baseY = 0;

function start() {
  baseY = This.transform.position.y;
  t = Math.random() * 6;
}

function update(dt) {
  t += dt;
  This.transform.position.y = baseY + Math.sin(t * 3) * bob;
}

function onTrigger(other) {
  if (!other || other.tag !== 'Player') return;
  Nimble.state[stateKey] = (Nimble.state[stateKey] || 0) + value;
  Nimble.playSound(sound);
  Nimble.emit(This, 'sparkle');
  Nimble.emitEvent('collect', { key: stateKey, value: value });
  Nimble.destroy(This);
}
`;

export const PARALLAX = `// ══════════════════════════════════════════════════
//  PARALLAX — nesneyi kameraya göre kaydırır (arka plan katmanları)
//  factor: 0 = dünyaya sabit, 1 = kamerayla birlikte hareket eder
// ══════════════════════════════════════════════════

@property factor: 0.6
@property factorY: 0.2

let base = null;

function start() {
  base = { x: This.transform.position.x, y: This.transform.position.y };
}

function lateUpdate() {
  const cam = Nimble.getCamera();
  This.transform.position.x = base.x + cam.x * factor;
  This.transform.position.y = base.y + cam.y * factorY;
}
`;

export const PATROL_ENEMY = `// ══════════════════════════════════════════════════
//  PATROL ENEMY — sağa sola devriye gezer, kenarda ve duvarda döner.
//  Oyuncu üstüne zıplarsa yok olur, yandan değerse sahne yeniden başlar.
// ══════════════════════════════════════════════════

@property speed: 30
@property stompBounce: 260

let dir = -1;

function update(dt) {
  const v = Nimble.getVelocity(This);
  const wall = Nimble.isTouchingWall(This);
  if (wall !== 0) dir = -wall;
  const b = Nimble.getBounds(This);
  const ahead = Nimble.raycast(b.x + (dir > 0 ? b.w + 2 : -2), b.y + b.h - 2, 0, 1, 10);
  if (Nimble.isGrounded(This) && !ahead) dir = -dir;
  Nimble.setVelocity(This, dir * speed, v.y);
  Nimble.flip(This, dir > 0);
}

function onCollision(other) {
  if (!other || other.tag !== 'Player') return;
  const pv = Nimble.getVelocity(other);
  const pb = Nimble.getBounds(other);
  const sb = Nimble.getBounds(This);
  if (pv.y > 0 && pb.y + pb.h <= sb.y + 7) {
    Nimble.setVelocity(other, pv.x, -stompBounce);
    Nimble.sfx('hit');
    Nimble.emit(This, 'hit');
    Nimble.shake(3, 0.2);
    Nimble.destroy(This);
  } else {
    Nimble.sfx('hurt');
    Nimble.flash('#f0544f', 0.25);
    Nimble.shake(5, 0.3);
    Nimble.setActive(other, false);
    Nimble.emit(other, 'explosion', { count: 24 });
    Nimble.after(0.6, () => Nimble.restart());
  }
}
`;

export const GOAL = `// ══════════════════════════════════════════════════
//  GOAL — oyuncu dokununca bir sonraki sahneye geçer
// ══════════════════════════════════════════════════

@property nextScene: Bitiş
@property delay: 1.2

let reached = false;

function onTrigger(other) {
  if (reached || !other || other.tag !== 'Player') return;
  reached = true;
  Nimble.sfx('powerup');
  Nimble.emit(This, 'confetti');
  Nimble.shake(2, 0.4);
  const best = Nimble.load('best', 0);
  Nimble.save('best', Math.max(best, Nimble.state.coins || 0));
  Nimble.after(delay, () => Nimble.loadScene(nextScene));
}
`;

export const WANDER_CHASER = `// ══════════════════════════════════════════════════
//  WANDER CHASER — rastgele dolaşır, oyuncu yaklaşınca kovalar
//  (top-down oyunlar için; Rigidbody gravityScale: 0)
// ══════════════════════════════════════════════════

@property speed: 34
@property chaseSpeed: 52
@property sight: 90

let dir = { x: 0, y: 0 };
let timer = 0;

function update(dt) {
  const player = Nimble.findByTag('Player');
  timer -= dt;
  if (player && player.active && Nimble.distance(This, player) < sight) {
    const a = Nimble.angleTo(This, player) * Math.PI / 180;
    Nimble.setVelocity(This, Math.cos(a) * chaseSpeed, Math.sin(a) * chaseSpeed);
  } else {
    if (timer <= 0) {
      timer = Nimble.random(0.8, 2);
      const a = Nimble.random(0, Math.PI * 2);
      dir = Nimble.chance(0.3) ? { x: 0, y: 0 } : { x: Math.cos(a), y: Math.sin(a) };
    }
    Nimble.setVelocity(This, dir.x * speed, dir.y * speed);
  }
  const v = Nimble.getVelocity(This);
  if (Math.abs(v.x) > 1) Nimble.flip(This, v.x < 0);
}

function onCollision(other) {
  if (!other || other.tag !== 'Player') return;
  Nimble.sfx('hurt');
  Nimble.flash('#b4283c', 0.3);
  Nimble.shake(6, 0.35);
  Nimble.setActive(other, false);
  Nimble.emit(other, 'explosion');
  Nimble.after(0.7, () => Nimble.restart());
}
`;

export const FLICKER_TORCH = `// ══════════════════════════════════════════════════
//  TORCH — Light2D yarıçapını nefes alır gibi oynatır
// ══════════════════════════════════════════════════

@property pulse: 6
@property speed: 3

let base = 0;
let t = 0;

function start() {
  const light = Nimble.getComponent(This, 'Light2D');
  base = light ? light.radius : 64;
  t = Math.random() * 10;
}

function update(dt) {
  t += dt;
  const light = Nimble.getComponent(This, 'Light2D');
  if (light) light.radius = base + Math.sin(t * speed) * pulse;
}
`;

/** Hazır Kodlar klasörüne eklenen ek scriptler (isim → kaynak) */
export const LIBRARY_SCRIPTS: Record<string, string> = {
  'PlatformerController.js': PLATFORMER_CONTROLLER,
  'TopDownController.js': TOPDOWN_CONTROLLER,
  'Collectible.js': COLLECTIBLE,
  'PatrolEnemy.js': PATROL_ENEMY,
  'WanderChaser.js': WANDER_CHASER,
  'Goal.js': GOAL,
  'Parallax.js': PARALLAX,
  'Torch.js': FLICKER_TORCH,
};
