// ══════════════════════════════════════════════════════════════
//  Nimble Tween — easing fonksiyonları ve tween yöneticisi
// ══════════════════════════════════════════════════════════════

export type EasingName =
  | 'linear' | 'easeInQuad' | 'easeOutQuad' | 'easeInOutQuad'
  | 'easeInCubic' | 'easeOutCubic' | 'easeInOutCubic'
  | 'easeOutBack' | 'easeInBack' | 'easeOutElastic' | 'easeOutBounce' | 'step';

export const Easing: Record<EasingName, (t: number) => number> = {
  linear: t => t,
  easeInQuad: t => t * t,
  easeOutQuad: t => t * (2 - t),
  easeInOutQuad: t => (t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t),
  easeInCubic: t => t * t * t,
  easeOutCubic: t => 1 - Math.pow(1 - t, 3),
  easeInOutCubic: t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  easeInBack: t => 2.70158 * t * t * t - 1.70158 * t * t,
  easeOutBack: t => 1 + 2.70158 * Math.pow(t - 1, 3) + 1.70158 * Math.pow(t - 1, 2),
  easeOutElastic: t => (t === 0 || t === 1 ? t : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1),
  easeOutBounce: t => {
    const n1 = 7.5625, d1 = 2.75;
    if (t < 1 / d1) return n1 * t * t;
    if (t < 2 / d1) return n1 * (t -= 1.5 / d1) * t + 0.75;
    if (t < 2.5 / d1) return n1 * (t -= 2.25 / d1) * t + 0.9375;
    return n1 * (t -= 2.625 / d1) * t + 0.984375;
  },
  step: t => (t < 1 ? 0 : 1),
};

export interface TweenAccessor {
  get: () => number;
  set: (v: number) => void;
}

interface ActiveTween {
  id: number;
  tracks: { acc: TweenAccessor; from: number; to: number }[];
  duration: number;
  elapsed: number;
  delay: number;
  ease: (t: number) => number;
  loop: boolean;
  yoyo: boolean;
  forward: boolean;
  resolve: () => void;
  ownerId?: string;
}

export class TweenManager {
  private tweens: ActiveTween[] = [];
  private nextId = 1;

  add(
    accessors: Record<string, TweenAccessor>,
    targets: Record<string, number>,
    duration: number,
    opts: { easing?: EasingName | ((t: number) => number); delay?: number; loop?: boolean; yoyo?: boolean; ownerId?: string } = {},
  ): { id: number; done: Promise<void> } {
    const id = this.nextId++;
    let resolve: () => void = () => {};
    const done = new Promise<void>(r => { resolve = r; });
    const tracks = Object.entries(targets)
      .filter(([k]) => accessors[k])
      .map(([k, to]) => ({ acc: accessors[k], from: accessors[k].get(), to }));
    const ease = typeof opts.easing === 'function' ? opts.easing : Easing[opts.easing ?? 'easeOutQuad'] ?? Easing.linear;
    this.tweens.push({
      id, tracks, duration: Math.max(0.0001, duration), elapsed: 0, delay: opts.delay ?? 0, ease,
      loop: !!opts.loop, yoyo: !!opts.yoyo, forward: true, resolve, ownerId: opts.ownerId,
    });
    return { id, done };
  }

  cancel(id: number) { this.tweens = this.tweens.filter(t => t.id !== id); }
  cancelOwner(ownerId: string) { this.tweens = this.tweens.filter(t => t.ownerId !== ownerId); }
  clear() { this.tweens = []; }
  get count() { return this.tweens.length; }

  update(dt: number) {
    const finished: ActiveTween[] = [];
    for (const tw of this.tweens) {
      if (tw.delay > 0) { tw.delay -= dt; continue; }
      tw.elapsed += dt;
      const raw = Math.min(1, tw.elapsed / tw.duration);
      const k = tw.ease(tw.forward ? raw : 1 - raw);
      for (const tr of tw.tracks) tr.acc.set(tr.from + (tr.to - tr.from) * k);
      if (raw >= 1) {
        if (tw.yoyo && tw.forward) { tw.forward = false; tw.elapsed = 0; }
        else if (tw.loop) { tw.forward = true; tw.elapsed = 0; }
        else finished.push(tw);
      }
    }
    if (finished.length) {
      this.tweens = this.tweens.filter(t => !finished.includes(t));
      finished.forEach(t => t.resolve());
    }
  }
}
