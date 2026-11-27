// electron-builder extraResources içindeki node_modules klasörlerini atlar; Next.js sunucusu
// onlara ihtiyaç duyduğu için desktop/server klasörü paketlemeden sonra olduğu gibi kopyalanır.
const { cpSync, rmSync, existsSync } = require('node:fs');
const path = require('node:path');

exports.default = async function afterPack(context) {
  const src = path.join(__dirname, 'server');
  if (!existsSync(path.join(src, 'server.js'))) throw new Error('desktop/server yok — önce: node prepare.mjs');
  const dest = path.join(context.appOutDir, 'resources', 'server');
  rmSync(dest, { recursive: true, force: true });
  cpSync(src, dest, { recursive: true });
  if (!existsSync(path.join(dest, 'node_modules', 'next'))) throw new Error('sunucu node_modules kopyalanamadı');
};
