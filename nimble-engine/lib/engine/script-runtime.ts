// ══════════════════════════════════════════════════════════════
//  Nimble Script Runtime — script derleme, @property ayrıştırma, yaşam döngüsü kancaları
// ══════════════════════════════════════════════════════════════
import type { ScriptProperty } from './types';

/** Script içinde tanımlanabilecek yaşam döngüsü fonksiyonları */
export const SCRIPT_HOOKS = [
  'start', 'update', 'lateUpdate', 'fixedUpdate', 'onCollision', 'onTrigger', 'onTriggerExit',
  'onClick', 'onKeyDown', 'onDestroy', 'onDraw', 'blockUpdate',
] as const;

export type ScriptHookName = typeof SCRIPT_HOOKS[number];
export type ScriptHooks = Partial<Record<ScriptHookName, (...args: unknown[]) => void>>;

const PROPERTY_LINE = /^[ \t]*@property[ \t]+(\w+)[ \t]*:[ \t]*([^\n]*)$/gm;
const IDENT = /^[A-Za-z_$][\w$]*$/;

function parseValue(raw: string): { value: unknown; type: ScriptProperty['type'] } {
  const v = raw.replace(/\/\/.*$/, '').trim();
  if (v === 'true' || v === 'false') return { value: v === 'true', type: 'boolean' };
  const vec = v.match(/^\{?\s*x\s*:\s*(-?[\d.]+)\s*,\s*y\s*:\s*(-?[\d.]+)\s*\}?$/) || v.match(/^\(\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*\)$/);
  if (vec) return { value: { x: Number(vec[1]), y: Number(vec[2]) }, type: 'vector2' };
  if (v !== '' && !isNaN(Number(v))) return { value: Number(v), type: 'number' };
  return { value: v.replace(/^['"]|['"]$/g, ''), type: 'string' };
}

/** `@property isim: değer // açıklama` satırlarından Inspector alanları üretir */
export function parseScriptPropertyDefs(content: string): ScriptProperty[] {
  const out: ScriptProperty[] = [];
  PROPERTY_LINE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = PROPERTY_LINE.exec(content)) !== null) {
    const { value, type } = parseValue(m[2]);
    const comment = m[2].match(/\/\/\s*(.*)$/)?.[1]?.trim();
    out.push({ name: m[1], type, defaultValue: value as ScriptProperty['defaultValue'], label: comment ? `${m[1]} — ${comment}` : m[1] });
  }
  return out;
}

export function parseScriptPropertyValues(content: string): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const def of parseScriptPropertyDefs(content)) out[def.name] = def.defaultValue;
  return out;
}

function declaredNames(src: string): Set<string> {
  const names = new Set<string>();
  const re = /\b(?:let|const|var|function)\s+([A-Za-z_$][\w$]*)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src)) !== null) names.add(m[1]);
  return names;
}

export type CompiledScript = (
  Nimble: unknown, This: unknown, props: Record<string, unknown>,
  OnStart: (fn: () => void) => void, OnUpdate: (fn: (dt: number) => void) => void,
  OnClick: (fn: () => void) => void, OnKeyDown: (fn: (key: string) => void) => void,
) => ScriptHooks;

/**
 * Bir script'i çalıştırılabilir fonksiyona derler:
 *  - `@property` satırları kaldırılır (JS söz dizimi hatasını önler)
 *  - property'ler script içinde doğrudan değişken olarak kullanılabilir (`moveSpeed`)
 *  - `function update(dt)` gibi kancalar otomatik yakalanır
 */
export function compileScript(content: string, propNames: string[]): CompiledScript {
  const body = content.replace(PROPERTY_LINE, (line) => '// ' + line.trim());
  const declared = declaredNames(body);
  const propDecl = propNames
    .filter(n => IDENT.test(n) && !declared.has(n) && !['Nimble', 'This', 'props'].includes(n))
    .map(n => `var ${n} = props[${JSON.stringify(n)}];`)
    .join('\n');
  const hookReturn = SCRIPT_HOOKS.map(h => `${h}: typeof ${h} === 'function' ? ${h} : undefined`).join(',\n  ');
  const code = `${propDecl}\n${body}\n;return {\n  ${hookReturn}\n};`;
  return new Function('Nimble', 'This', 'props', 'OnStart', 'OnUpdate', 'OnClick', 'OnKeyDown', code) as CompiledScript;
}

/** Hata mesajına satır bilgisini eklemeye çalışır */
export function describeError(err: unknown): string {
  if (err instanceof Error) {
    const line = err.stack?.match(/<anonymous>:(\d+):(\d+)/);
    return line ? `${err.message} (satır ~${Math.max(1, Number(line[1]) - 2)})` : err.message;
  }
  return String(err);
}
