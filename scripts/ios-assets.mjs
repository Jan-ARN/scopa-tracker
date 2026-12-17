// Generates the iOS launch wordmark (light + dark, @1x/2x/3x) and the 1024 app icon. Rerunnable; overwrites outputs.
import fs from 'node:fs'; import { readPng, writePng } from './png.mjs';
const repo = new URL('..', import.meta.url).pathname.replace(/\/$/, ''), xc = `${repo}/ios/App/App/Assets.xcassets`;
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
// copied from installWordmark in src/sprites.ts
const F = { S: ['.XXX.', 'X...X', 'X....', '.XXX.', '....X', 'X...X', '.XXX.'], C: ['.XXX.', 'X...X', 'X....', 'X....', 'X....', 'X...X', '.XXX.'], O: ['.XXX.', 'X...X', 'X...X', 'X...X', 'X...X', 'X...X', '.XXX.'], P: ['XXXX.', 'X...X', 'X...X', 'XXXX.', 'X....', 'X....', 'X....'], A: ['.XXX.', 'X...X', 'X...X', 'XXXXX', 'X...X', 'X...X', 'X...X'] };
const themes = { light: { ink: '#1A1E1B', s: ['#A8781A', '#B0281F', '#2B4F8C', '#2F6E33', '#A8781A'] }, dark: { ink: '#EEF0EC', s: ['#E2B656', '#EC6F63', '#86A8E6', '#7FC37B', '#E2B656'] } };
const GW = 35, GH = 8, PT = 6;
const dir = `${xc}/LaunchWordmark.imageset`; fs.mkdirSync(dir, { recursive: true });
const images = [];
for (const [name, t] of Object.entries(themes)) for (const k of [1, 2, 3]) {
  const grid = Array.from({ length: GH }, () => Array(GW).fill(null));
  [...'SCOPA'].forEach((ch, i) => F[ch].forEach((row, y) => [...row].forEach((c, x) => { if (c === 'X') grid[y + 1][i * 7 + x + 1] = t.s[i]; })));
  [...'SCOPA'].forEach((ch, i) => F[ch].forEach((row, y) => [...row].forEach((c, x) => { if (c === 'X') grid[y][i * 7 + x] = t.ink; })));
  const s = PT * k, w = GW * s, h = GH * s, px = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = grid[Math.floor(y / s)][Math.floor(x / s)]; if (c) { px.set([...hex(c), 255], (y * w + x) * 4); } }
  const file = `wordmark-${name}@${k}x.png`; writePng(`${dir}/${file}`, w, h, px);
  images.push({ filename: file, idiom: 'universal', scale: `${k}x`, ...(name === 'dark' ? { appearances: [{ appearance: 'luminosity', value: 'dark' }] } : {}) });
}
fs.writeFileSync(`${dir}/Contents.json`, JSON.stringify({ images, info: { author: 'xcode', version: 1 } }, null, 2) + '\n');
// icon-512 is a 24x24 pixel grid of 21 px cells with a 4 px margin, so an exact 2x nearest-neighbour upscale keeps every cell whole
const src = readPng(`${repo}/public/icons/icon-512.png`), W = 1024, ip = Buffer.alloc(W * W * 4);
for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) src.px.copy(ip, (y * W + x) * 4, ((y >> 1) * src.w + (x >> 1)) * 4, ((y >> 1) * src.w + (x >> 1)) * 4 + 4);
writePng(`${xc}/AppIcon.appiconset/AppIcon-1024.png`, W, W, ip, false);
