// ══════════════════════════════════════════════════════════════
//  Nimble Runtime Player — editör olmadan oyun çalıştırır.
//  `npm run build:runtime` bunu public/runtime/nimble-runtime.js olarak paketler;
//  dışa aktarılan HTML oyunları ve web sitesindeki canlı demo bunu kullanır.
// ══════════════════════════════════════════════════════════════
import { NimbleEngine } from './core';
import type { Project } from './types';
import { collectGlobalScripts } from './project-utils';

export interface BootOptions {
  /** Oyunun çizileceği canvas; verilmezse `container` içine (veya body'ye) tam ekran canvas eklenir */
  canvas?: HTMLCanvasElement;
  container?: HTMLElement;
  /** Başlangıç sahnesi (ad veya id); varsayılan: projenin aktif sahnesi */
  scene?: string;
  onLog?: (type: 'log' | 'warn' | 'error', msg: string) => void;
}

export interface RuntimeHandle {
  engine: NimbleEngine;
  stop: () => void;
  restart: () => void;
}

export const VERSION = '0.2.0';

export function boot(project: Project, opts: BootOptions = {}): RuntimeHandle {
  let canvas = opts.canvas;
  if (!canvas) {
    const host = opts.container ?? document.body;
    const wrap = document.createElement('div');
    wrap.style.cssText = 'position:relative;width:100%;height:100%;overflow:hidden;background:#000';
    canvas = document.createElement('canvas');
    canvas.style.cssText = 'display:block;width:100%;height:100%;image-rendering:pixelated';
    wrap.appendChild(canvas);
    host.appendChild(wrap);
  }
  const engine = new NimbleEngine();
  engine.attach(canvas);
  engine.setAssets(project.assets);
  engine.setScenes(project.scenes);
  engine.setLogCallback(opts.onLog ?? ((type, msg) => (type === 'error' ? console.error : type === 'warn' ? console.warn : console.log)('[Nimble]', msg)));

  const pick = () => project.scenes.find(s => s.name === opts.scene || s.id === opts.scene)
    ?? project.scenes.find(s => s.id === project.activeSceneId) ?? project.scenes[0];
  const globals = collectGlobalScripts(project);

  const startGame = () => {
    engine.exitPlayMode();
    engine.loadScene(structuredClone(pick()));
    engine.resize();
    engine.enterPlayMode(globals);
  };
  startGame();
  engine.start();

  const onResize = () => engine.resize();
  window.addEventListener('resize', onResize);
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResize) : null;
  if (canvas.parentElement) ro?.observe(canvas.parentElement);

  return {
    engine,
    restart: startGame,
    stop: () => {
      engine.exitPlayMode();
      engine.detach();
      window.removeEventListener('resize', onResize);
      ro?.disconnect();
    },
  };
}
