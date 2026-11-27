// Monaco kod editörünü node_modules'tan public/monaco altına kopyalar.
// Böylece editör jsdelivr gibi bir CDN'den değil, sitenin kendisinden yüklenir:
// üçüncü taraf script yok, CSP harici kaynağa izin vermek zorunda kalmaz.
import { cpSync, existsSync, readFileSync, writeFileSync, rmSync } from 'node:fs';

const pkg = JSON.parse(readFileSync('node_modules/monaco-editor/package.json', 'utf8'));
const marker = 'public/monaco/VERSION';
if (existsSync(marker) && readFileSync(marker, 'utf8').trim() === pkg.version) {
  console.log(`✓ Monaco ${pkg.version} zaten kopyalanmış`);
} else {
  rmSync('public/monaco', { recursive: true, force: true });
  cpSync('node_modules/monaco-editor/min/vs', 'public/monaco/vs', { recursive: true });
  writeFileSync(marker, pkg.version);
  console.log(`✓ Monaco ${pkg.version} → public/monaco/vs`);
}
