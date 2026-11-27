// ══════════════════════════════════════════════════════════════
//  Nimble Particles — piksel parçacık sistemi
// ══════════════════════════════════════════════════════════════

export interface ParticleOptions {
  count?: number;
  lifetime?: number;
  speed?: number;
  /** Yön açısı (derece, 0 = sağ, -90 = yukarı) */
  angle?: number;
  /** Yayılma açısı (derece) */
  spread?: number;
  gravity?: number;
  drag?: number;
  startSize?: number;
  endSize?: number;
  startColor?: string;
  endColor?: string;
  shape?: 'square' | 'circle';
}

export const PARTICLE_PRESETS: Record<string, ParticleOptions> = {
  explosion: { count: 40, lifetime: 0.6, speed: 140, spread: 360, gravity: 120, drag: 2, startSize: 4, endSize: 0, startColor: '#ffe27a', endColor: '#b4283c' },
  dust:      { count: 8, lifetime: 0.4, speed: 40, angle: -90, spread: 140, gravity: -20, drag: 4, startSize: 3, endSize: 0, startColor: '#c8c8d8', endColor: '#5c5f7a' },
  sparkle:   { count: 14, lifetime: 0.5, speed: 70, spread: 360, gravity: 0, drag: 3, startSize: 2, endSize: 0, startColor: '#ffffff', endColor: '#f2b134' },
  smoke:     { count: 12, lifetime: 1.2, speed: 25, angle: -90, spread: 60, gravity: -30, drag: 1, startSize: 5, endSize: 9, startColor: '#5c5f7a', endColor: '#2b2d42', shape: 'circle' },
  fire:      { count: 18, lifetime: 0.7, speed: 50, angle: -90, spread: 40, gravity: -80, drag: 1, startSize: 4, endSize: 0, startColor: '#ffe27a', endColor: '#f0544f' },
  confetti:  { count: 50, lifetime: 1.4, speed: 160, angle: -90, spread: 120, gravity: 260, drag: 1.5, startSize: 3, endSize: 2, startColor: '#4fa3ff', endColor: '#f0544f' },
  hit:       { count: 10, lifetime: 0.25, speed: 120, spread: 360, gravity: 0, drag: 6, startSize: 3, endSize: 0, startColor: '#ffffff', endColor: '#f0544f' },
  magic:     { count: 24, lifetime: 0.9, speed: 45, spread: 360, gravity: -40, drag: 1, startSize: 3, endSize: 0, startColor: '#9ad8ff', endColor: '#8a4fd1' },
};

interface Particle {
  x: number; y: number; vx: number; vy: number;
  life: number; maxLife: number;
  s0: number; s1: number; c0: [number, number, number]; c1: [number, number, number];
  gravity: number; drag: number; circle: boolean;
}

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map(c => c + c).join('') : h.padEnd(6, '0');
  const n = parseInt(full.slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export class ParticleSystem {
  private particles: Particle[] = [];
  private accum = new Map<string, number>();
  maxParticles = 4000;

  get count() { return this.particles.length; }
  clear() { this.particles = []; this.accum.clear(); }

  burst(x: number, y: number, opts: ParticleOptions) {
    const count = Math.max(1, Math.floor(opts.count ?? 10));
    for (let i = 0; i < count; i++) this.spawn(x, y, opts);
  }

  spawn(x: number, y: number, o: ParticleOptions) {
    if (this.particles.length >= this.maxParticles) this.particles.shift();
    const angle = ((o.angle ?? -90) + (Math.random() - 0.5) * (o.spread ?? 360)) * Math.PI / 180;
    const speed = (o.speed ?? 60) * (0.5 + Math.random() * 0.7);
    const life = (o.lifetime ?? 1) * (0.7 + Math.random() * 0.6);
    this.particles.push({
      x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      life, maxLife: life, s0: o.startSize ?? 3, s1: o.endSize ?? 0,
      c0: hexToRgb(o.startColor ?? '#ffffff'), c1: hexToRgb(o.endColor ?? o.startColor ?? '#ffffff'),
      gravity: o.gravity ?? 0, drag: o.drag ?? 0, circle: o.shape === 'circle',
    });
  }

  /** Sürekli yayıcılar için: saniyede `rate` parçacık */
  emitContinuous(key: string, x: number, y: number, rate: number, dt: number, opts: ParticleOptions, max = 300) {
    let acc = (this.accum.get(key) ?? 0) + rate * dt;
    while (acc >= 1) { if (this.particles.length < this.maxParticles && max > 0) this.spawn(x, y, opts); acc -= 1; }
    this.accum.set(key, acc);
  }

  update(dt: number) {
    let w = 0;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) continue;
      p.vy += p.gravity * dt;
      if (p.drag) { const k = Math.max(0, 1 - p.drag * dt); p.vx *= k; p.vy *= k; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      this.particles[w++] = p;
    }
    this.particles.length = w;
  }

  /** Dünya koordinatlarında çizer (ctx kamera dönüşümü uygulanmış olmalı) */
  draw(ctx: CanvasRenderingContext2D, pixelSnap: boolean) {
    for (const p of this.particles) {
      const t = 1 - p.life / p.maxLife;
      const size = p.s0 + (p.s1 - p.s0) * t;
      if (size <= 0.2) continue;
      const r = Math.round(p.c0[0] + (p.c1[0] - p.c0[0]) * t);
      const g = Math.round(p.c0[1] + (p.c1[1] - p.c0[1]) * t);
      const b = Math.round(p.c0[2] + (p.c1[2] - p.c0[2]) * t);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.globalAlpha = Math.min(1, p.life / p.maxLife * 2);
      if (p.circle) {
        ctx.beginPath(); ctx.arc(p.x, p.y, size / 2, 0, Math.PI * 2); ctx.fill();
      } else {
        const s = pixelSnap ? Math.max(1, Math.round(size)) : size;
        const x = pixelSnap ? Math.round(p.x - s / 2) : p.x - s / 2;
        const y = pixelSnap ? Math.round(p.y - s / 2) : p.y - s / 2;
        ctx.fillRect(x, y, s, s);
      }
    }
    ctx.globalAlpha = 1;
  }
}
