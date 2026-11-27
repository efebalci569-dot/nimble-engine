// Nimble uygulama simgesi: 32×32 piksel sanat, lacivert zemin üzerinde "N" kabartmalı altın sikke.
// Çıktılar: build/icon.png (1024 px) ve build/icon.ico (16–256 px, keskin büyütme).
// Dış bağımlılık yok: PNG zlib ile, ICO elle yazılır.
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const N = 32;
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16), 255];
const C = {
  clear: [0, 0, 0, 0],
  outline: hex('#0f0c20'),
  bgTop: hex('#3d3478'), bgMid: hex('#2c2560'), bgLow: hex('#211b4a'), bgBot: hex('#19143a'),
  shadow: hex('#120e2a'),
  rim: hex('#a85a14'), gold: hex('#f2b134'), goldDark: hex('#d68a22'), light: hex('#ffe08a'), shine: hex('#fff6d6'),
  engrave: hex('#b9661a'), engraveLo: hex('#8a4710'),
  star: hex('#ffffff'), starCore: hex('#9ad8ff'),
};

const px = Array.from({ length: N * N }, () => C.clear);
const set = (x, y, c) => { if (x >= 0 && y >= 0 && x < N && y < N) px[y * N + x] = c; };
const get = (x, y) => px[y * N + x];

// 1) Yuvarlatılmış kare zemin, dört bantlı dikey geçiş
const R = 6;
const inTile = (x, y) => {
  const cx = Math.min(Math.max(x, R), N - 1 - R), cy = Math.min(Math.max(y, R), N - 1 - R);
  return (x - cx) ** 2 + (y - cy) ** 2 <= R * R + 1;
};
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
  if (!inTile(x, y)) continue;
  const edge = !inTile(x - 1, y) || !inTile(x + 1, y) || !inTile(x, y - 1) || !inTile(x, y + 1);
  set(x, y, edge ? C.outline : y < 9 ? C.bgTop : y < 17 ? C.bgMid : y < 25 ? C.bgLow : C.bgBot);
}

// 2) Sikkenin gölgesi ve gövdesi
const cx = 15.5, cy = 15.5, r = 10.6;
const d = (x, y, ox = 0, oy = 0) => Math.hypot(x + 0.5 - cx - ox, y + 0.5 - cy - oy);
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (d(x, y, 1, 2) <= r && d(x, y) > r) set(x, y, C.shadow);
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
  const dist = d(x, y);
  if (dist > r) continue;
  let c = C.gold;
  if (dist > r - 1.2) c = C.rim;
  else if (dist > r - 2.4) {
    // İç halka: sol üst ışıklı, sağ alt gölgeli
    const lit = (x + 0.5 - cx) + (y + 0.5 - cy) < -2;
    c = lit ? C.light : C.goldDark;
  }
  set(x, y, c);
}

// 3) Kabartma "N" (oyuk: koyu, alt-sağ kenarı ışıklı)
const letter = new Set();
const L = (x, y) => letter.add(`${x},${y}`);
const top = 10, bot = 21, left = 11, right = 19;
for (let y = top; y <= bot; y++) { L(left, y); L(left + 1, y); L(right, y); L(right + 1, y); }
for (let i = 0; i <= bot - top; i++) {
  const x = Math.round(left + 2 + (i * (right - left - 3)) / (bot - top));
  L(x, top + i); L(x + 1, top + i);
}
for (const k of letter) {
  const [x, y] = k.split(',').map(Number);
  set(x, y, C.engrave);
}
for (const k of letter) {
  const [x, y] = k.split(',').map(Number);
  if (!letter.has(`${x - 1},${y}`) || !letter.has(`${x},${y - 1}`)) set(x, y, C.engraveLo); // üst-sol iç gölge
  if (!letter.has(`${x + 1},${y}`) && get(x + 1, y) === C.gold) set(x + 1, y, C.light);    // sağ kenar ışığı
  if (!letter.has(`${x},${y + 1}`) && get(x, y + 1) === C.gold) set(x, y + 1, C.light);    // alt kenar ışığı
}

// 4) Parıltı: sikkenin sol üstünde iki piksel, köşede dört kollu yıldız
set(9, 9, C.shine); set(10, 8, C.shine); set(8, 10, C.shine);
const sx = 25, sy = 6;
for (const [dx, dy] of [[0, -2], [0, -1], [0, 1], [0, 2], [-2, 0], [-1, 0], [1, 0], [2, 0]]) set(sx + dx, sy + dy, C.star);
set(sx, sy, C.starCore);

// ── Kodlayıcılar ──
function crcTable() {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
}
const TABLE = crcTable();
const crc32 = buf => { let c = 0xffffffff; for (const b of buf) c = TABLE[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(size) {
  const k = size / N;
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      const c = px[Math.floor(y / k) * N + Math.floor(x / k)];
      raw.set(c, y * (size * 4 + 1) + 1 + x * 4);
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
function ico(sizes) {
  const imgs = sizes.map(png);
  const head = Buffer.alloc(6 + 16 * sizes.length);
  head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(sizes.length, 4);
  let off = head.length;
  sizes.forEach((s, i) => {
    const e = 6 + i * 16;
    head[e] = s >= 256 ? 0 : s; head[e + 1] = s >= 256 ? 0 : s;
    head.writeUInt16LE(1, e + 4); head.writeUInt16LE(32, e + 6);
    head.writeUInt32LE(imgs[i].length, e + 8); head.writeUInt32LE(off, e + 12);
    off += imgs[i].length;
  });
  return Buffer.concat([head, ...imgs]);
}

const out = join(here, 'build');
mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'icon.png'), png(1024));
writeFileSync(join(out, 'icon.ico'), ico([16, 32, 48, 64, 128, 256]));
writeFileSync(join(out, 'icon-256.png'), png(256));
console.log('✓ build/icon.png, build/icon.ico');
