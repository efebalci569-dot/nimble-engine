// Editörün tek motor örneği (EditorLayout, araç çubuğu ve paneller paylaşır)
import { NimbleEngine } from './core';

export const engine = new NimbleEngine();
// Hata ayıklama için tarayıcı konsolundan erişim: window.nimble
if (typeof window !== 'undefined') (window as unknown as { nimble: NimbleEngine }).nimble = engine;
