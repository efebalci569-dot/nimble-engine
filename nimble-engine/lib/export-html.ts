// ══════════════════════════════════════════════════════════════
//  Oyunu tek dosyalık, bağımsız bir HTML olarak dışa aktarır.
//  Çıktı: internetsiz çalışan, itch.io / GitHub Pages'e yüklenebilen index.html
// ══════════════════════════════════════════════════════════════
import type { Project } from '@/lib/engine/types';
import { slugify } from '@/lib/engine/project-utils';

export async function buildGameHtml(project: Project): Promise<string> {
  const res = await fetch('/runtime/nimble-runtime.js', { cache: 'no-store' });
  if (!res.ok) throw new Error('Runtime bulunamadı — önce "npm run build:runtime" çalıştırın');
  const runtime = (await res.text()).replace(/<\/script/gi, '<\\/script');
  const json = JSON.stringify(project).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
  const title = project.name.replace(/[<>&"]/g, '');
  return `<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="generator" content="Nimble Engine 0.3">
<title>${title}</title>
<style>
  html,body{margin:0;height:100%;background:#0f0e17;overflow:hidden}
  #game{position:fixed;inset:0}
  #start{position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;
    background:#0f0e17;color:#e8e8f0;font:600 14px/1.4 ui-monospace,Menlo,Consolas,monospace;cursor:pointer;z-index:2;letter-spacing:.08em}
  #start b{font-size:28px;letter-spacing:.04em;color:#fff}
  #start span{padding:10px 22px;border:2px solid #e8e8f0;box-shadow:4px 4px 0 #4fa3ff}
  #start small{color:#5c5f7a;font-weight:400}
</style>
</head>
<body>
<div id="game"></div>
<div id="start"><b>${title}</b><span>▶ OYNA</span><small>Nimble Engine ile yapıldı</small></div>
<script>${runtime}</script>
<script>
  var PROJECT = ${json};
  document.getElementById('start').addEventListener('click', function (e) {
    e.currentTarget.remove();
    NimbleRuntime.boot(PROJECT, { container: document.getElementById('game') });
  }, { once: true });
</script>
</body>
</html>`;
}

export async function downloadGameHtml(project: Project) {
  const html = await buildGameHtml(project);
  const blob = new Blob([html], { type: 'text/html' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slugify(project.name)}.html`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
