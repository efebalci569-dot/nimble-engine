import type { Project } from './types';

/**
 * Global scriptler: main.js + ilk satırında `// @global` olan JS dosyaları.
 * Editör, /play sayfası ve dışa aktarılan HTML aynı kuralı kullanır.
 */
export function collectGlobalScripts(project: Project | null | undefined, activeId?: string | null, activeContent?: string): string {
  if (!project) return '';
  const parts: string[] = [];
  for (const asset of Object.values(project.assets)) {
    if (asset.type !== 'js') continue;
    const content = asset.id === activeId && activeContent !== undefined ? activeContent : asset.content || '';
    if (asset.name === 'main.js' || /^\s*\/\/\s*@global/.test(content)) parts.push(`// ── ${asset.name} ──\n${content}`);
  }
  if (parts.length <= 1) return parts[0] ?? '';
  return parts
    .map(p => `;(function(){\n${p}\n;if (typeof start==='function') OnStart(start); if (typeof update==='function') OnUpdate(update); if (typeof onKeyDown==='function') OnKeyDown(onKeyDown);})();`)
    .join('\n');
}

/** Dosya adı için güvenli slug */
export function slugify(name: string): string {
  return name.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ı/g, 'i').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'oyun';
}
