'use client';

// ══════════════════════════════════════════════════════════════
//  Oyunları izole bir kum havuzunda çalıştırır.
//  iframe sandbox="allow-scripts" (allow-same-origin YOK) → opak köken:
//  oyun kodu sitenin localStorage'ına, çerezlerine ve bu sayfaya dokunamaz,
//  açılır pencere açamaz, üst sayfayı yönlendiremez, form gönderemez.
// ══════════════════════════════════════════════════════════════
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useSyncExternalStore } from 'react';
import type { Project } from '@/lib/engine/types';

const noopSubscribe = () => () => {};

export interface SandboxedGameHandle {
  focus: () => void;
  restart: () => void;
}

interface Props {
  project: Project;
  scene?: string;
  className?: string;
  style?: React.CSSProperties;
  title?: string;
  onLog?: (level: string, message: string) => void;
  onEscape?: () => void;
  onReady?: () => void;
}

const SandboxedGame = forwardRef<SandboxedGameHandle, Props>(function SandboxedGame(
  { project, scene, className, style, title = 'Nimble oyunu', onLog, onEscape, onReady }, ref,
) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  // iframe yalnızca istemcide oluşturulur: böylece mesaj dinleyicisi kurulmadan kum havuzu yüklenip
  // "hazırım" mesajı kaybolmaz (sunucu HTML'inde iframe olsaydı hidrasyondan önce yüklenebilirdi).
  const isClient = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const loaded = useRef(false);
  const callbacks = useRef({ onLog, onEscape, onReady });
  useEffect(() => { callbacks.current = { onLog, onEscape, onReady }; }, [onLog, onEscape, onReady]);

  const post = useCallback((msg: unknown) => {
    // Kum havuzu opak kökenlidir; hedef köken '*' olmak zorunda. Mesajı yalnızca kendi iframe'imize gönderiyoruz.
    frameRef.current?.contentWindow?.postMessage(msg, '*');
  }, []);

  const boot = useCallback(() => {
    post({ type: 'nimble:boot', project, scene });
  }, [post, project, scene]);

  useImperativeHandle(ref, () => ({
    focus: () => frameRef.current?.focus(),
    restart: () => post({ type: 'nimble:restart' }),
  }), [post]);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      // Yalnızca kendi iframe'imizden gelen mesajlar; köken opak olduğu için 'null' beklenir
      if (!frameRef.current || e.source !== frameRef.current.contentWindow) return;
      const msg = e.data as { type?: unknown; level?: unknown; message?: unknown };
      if (!msg || typeof msg !== 'object' || typeof msg.type !== 'string') return;
      switch (msg.type) {
        case 'nimble:loaded': if (!loaded.current) { loaded.current = true; boot(); } break;
        case 'nimble:ready': callbacks.current.onReady?.(); break;
        case 'nimble:log': callbacks.current.onLog?.(String(msg.level).slice(0, 10), String(msg.message).slice(0, 300)); break;
        case 'nimble:error': callbacks.current.onLog?.('error', String(msg.message).slice(0, 300)); break;
        case 'nimble:escape': callbacks.current.onEscape?.(); break;
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [boot]);

  // Proje değişirse (ve kum havuzu hazırsa) yeniden başlat
  useEffect(() => { if (loaded.current) boot(); }, [boot]);

  if (!isClient) return <div className={className} style={{ background: '#0f0e17', ...style }} />;

  return (
    <iframe
      onLoad={() => post({ type: 'nimble:hello' })}
      ref={frameRef}
      src="/sandbox/runner.html"
      title={title}
      sandbox="allow-scripts"
      allow="gamepad *; autoplay *; fullscreen *"
      referrerPolicy="no-referrer"
      loading="eager"
      className={className}
      style={{ border: 0, display: 'block', ...style }}
    />
  );
});

export default SandboxedGame;
