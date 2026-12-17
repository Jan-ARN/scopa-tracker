// App Store screenshots and header images, rendered from the real app in headless Google Chrome at /Applications/Google Chrome.app.
// node scripts/store-graphics.mjs [--contact-dir <dir>]   writes store/screenshots/<lang>/NN-*.png and store/header/<lang>-*.png
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { build } from 'vite';
import { readPng, writePng } from './png.mjs';

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
// 402×874 @3 is the 6.3" iPhone (1206×2622); 440×956 @3 would give the 6.9" size (1320×2868)
const PHONE = { width: 402, height: 874, dsf: 3 };
const HEADERS = [{ w: 3840, h: 1646 }, { w: 5244, h: 2950 }];
const LANGS = ['de', 'en'];
const HTTP_PORT = 5199, CDP_PORT = 9555;

const repo = path.resolve(new URL('..', import.meta.url).pathname);
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'store-graphics-'));
const webDir = path.join(work, 'web'), rawDir = path.join(work, 'raw');
const argContact = process.argv.indexOf('--contact-dir');
const contactDir = argContact > 0 ? path.resolve(process.argv[argContact + 1]) : work;
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ---------- copy ---------- */
// upload order; `screen` names the raw app screen shown in the frame
const SHOTS = [
  { file: '01-live-scopa', screen: 'live', de: 'Jede Scopa zählt.\nLive am Tisch.', en: 'Every scopa counts.\nLive at the table.' },
  { file: '02-series', screen: 'series', de: 'Revanche –\nbis zur Bella.', en: 'Rematch – all the way\nto la bella.' },
  { file: '03-history', screen: 'history', de: 'Jede Partie bleibt\ngespeichert.', en: 'Every match, saved\non your iPhone.' },
  { file: '04-head-to-head', screen: 'h2h', de: 'Wer schlägt wen –\nund wie oft?', en: 'Who beats whom –\nand how often?' },
  { file: '05-primiera', screen: 'primiera', de: 'Primiera?\nDer Rechner weiß es.', en: 'Primiera?\nThe calculator knows.' },
  { file: '06-rules', screen: 'rules', de: 'Alle Regeln,\nauch für Neulinge.', en: 'All the rules,\nfor newcomers too.' },
  { file: '07-themes', screen: 'dark', de: 'Hell, dunkel\noder rosa.', en: 'Light, dark\nor pink.' },
];
const TAGLINE = { de: 'Der Spielblock für Scopa', en: 'The score sheet for Scopa' };

/* ---------- sample data (fictional names) ---------- */
const DAY = 864e5, now = Date.now();
// a round in short form: who took carte, denari, settebello, primiera ('t' = tie), and the scopas per side
const R = (cats, scope) => {
  const [carte, denari, settebello, primiera] = [...cats].map(c => c === 't' ? 'tie' : +c);
  return { scope, carte, denari, settebello, primiera };
};
const totals = rounds => rounds.reduce((t, r) => t.map((v, i) => v + r.scope[i] + ['carte', 'denari', 'settebello', 'primiera'].filter(c => r[c] === i).length), [0, 0]);
const side = (name, color) => ({ name, color });
let idNo = 0;
function finished(sides, rounds, finishedAt, seriesId = null, target = 11) {
  const tot = totals(rounds), max = Math.max(...tot);
  if (max < target || tot.filter(v => v === max).length > 1) throw new Error(`sample match has no winner: ${tot}`);
  return { id: `sample-${++idNo}`, startedAt: finishedAt - 40 * 6e4, finishedAt, sides, teams: false, rules: { target, reBello: false, napola: false }, rounds, winner: tot.indexOf(max), seriesId };
}
const at = (daysAgo, h, m) => { const d = new Date(now - daysAgo * DAY); d.setHours(h, m, 0, 0); return d.getTime(); };
const GIULIA = side('Giulia', 0), MARCO = side('Marco', 1), ANNA = side('Anna', 2), LUCA = side('Luca', 3);

const HISTORY = { version: 1, matches: [
  finished([LUCA, GIULIA], [R('1101', [0, 0]), R('0010', [1, 2]), R('1011', [0, 1]), R('1100', [0, 1])], at(9, 20, 15)),
  finished([GIULIA, ANNA], [R('0110', [1, 0]), R('1001', [0, 2]), R('0010', [2, 0]), R('1101', [0, 1]), R('0001', [1, 0])], at(6, 21, 5)),
  finished([ANNA, LUCA], [R('1011', [0, 1]), R('1110', [0, 2]), R('0101', [0, 1]), R('t111', [0, 0])], at(3, 19, 40)),
  finished([GIULIA, MARCO], [R('0101', [1, 0]), R('1001', [0, 1]), R('0010', [2, 0]), R('1100', [0, 0])], at(1, 21, 30), 'series-gm'),
  finished([GIULIA, MARCO], [R('1110', [0, 1]), R('0011', [1, 0]), R('1101', [0, 2])], at(1, 22, 5), 'series-gm'),
  finished([MARCO, GIULIA], [R('0101', [0, 1]), R('1010', [1, 1]), R('1111', [0, 2]), R('0010', [0, 1])], at(1, 22, 40), 'series-gm'),
] };
// the running match for the live screens: Giulia leads, Marco deals the 4th round
const LIVE = (lang) => ({ lang, target: 21, teams: false, sides: [GIULIA, MARCO], dealer: 1,
  rounds: [R('0001', [1, 0]), R('1t01', [0, 2]), R('0010', [2, 1])], live: [1, 1], startedAt: now - 25 * 6e4 });
// Anna and Luca at 1–1 in a series, la bella under way; one more round decides it
const SERIES_HISTORY = { version: 1, matches: [
  finished([ANNA, LUCA], [R('0011', [1, 0]), R('1100', [0, 1]), R('0010', [2, 0]), R('0101', [1, 0])], at(0, 20, 10), 'series-al'),
  finished([ANNA, LUCA], [R('1101', [0, 1]), R('0110', [1, 0]), R('1111', [0, 2]), R('0001', [0, 1])], at(0, 20, 50), 'series-al'),
] };
const BELLA = (lang) => ({ lang, target: 11, teams: false, sides: [ANNA, LUCA], dealer: 0, seriesId: 'series-al',
  rounds: [R('0110', [1, 0]), R('1001', [0, 1]), R('0010', [2, 0])], live: [0, 0], startedAt: now - 30 * 6e4 });

/* ---------- build: the app as shipped on iOS, where History is on ---------- */
const forceHistory = {
  name: 'force-history', enforce: 'pre',
  transform(code, id) {
    if (!id.endsWith('/src/platform.ts')) return;
    const out = code.replace('export const historyEnabled = isApp;', 'export const historyEnabled = true;');
    if (out === code) throw new Error('platform.ts no longer has `export const historyEnabled = isApp;`');
    return out;
  },
};
await build({ root: repo, logLevel: 'warn', plugins: [forceHistory], build: { outDir: webDir, emptyOutDir: true } });
const appCss = fs.readFileSync(path.join(webDir, 'index.html'), 'utf8').match(/href="\.\/(assets\/[^"]+\.css)"/)[1];

/* ---------- static server: the bundle at /, raw screens at /raw/ ---------- */
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (url === '/__blank') { res.writeHead(200, { 'content-type': 'text/html' }); res.end('<!doctype html>'); return; }
  const base = url.startsWith('/raw/') ? rawDir : webDir;
  let file = path.join(base, url.replace(/^\/raw\//, '/'));
  if (!file.startsWith(base)) { res.writeHead(403); res.end(); return; }
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  if (!fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
}).listen(HTTP_PORT, '127.0.0.1');
const ORIGIN = `http://127.0.0.1:${HTTP_PORT}`;

/* ---------- headless Chrome over CDP ---------- */
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${CDP_PORT}`, `--user-data-dir=${path.join(work, 'profile')}`,
  '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--force-color-profile=srgb', '--lang=en-US', 'about:blank'], { stdio: 'ignore' });
let targets;
for (let k = 0; k < 100 && !targets; k++) { try { targets = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json`)).json(); } catch { await sleep(150); } }
const ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
await new Promise(r => ws.addEventListener('open', r));
let msgId = 0; const pending = new Map();
ws.addEventListener('message', m => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); } });
const send = (method, params = {}) => new Promise((res, rej) => { const i = ++msgId; pending.set(i, d => d.error ? rej(new Error(`${method}: ${JSON.stringify(d.error)}`)) : res(d.result)); ws.send(JSON.stringify({ id: i, method, params })); });
const evalJs = async expr => {
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(`eval: ${r.exceptionDetails.exception?.description ?? r.exceptionDetails.text}`);
  return r.result.value;
};
await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
await send('Network.setBlockedURLs', { urls: ['*telemetrydeck*'] });
await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }, { name: 'prefers-color-scheme', value: 'light' }] });

const viewport = (width, height, dsf, mobile) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: dsf, mobile });
const navigate = async url => { await send('Page.navigate', { url }); await sleep(300); await evalJs(`new Promise(r => document.readyState === 'complete' ? r() : addEventListener('load', r))`); };
const fontsReady = () => evalJs(`document.fonts.load('700 20px "Instrument Sans Variable"').then(() => document.fonts.ready).then(() => document.fonts.check('700 20px "Instrument Sans Variable"'))`);
const click = sel => evalJs(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) throw new Error('missing ' + ${JSON.stringify(sel)}); el.click(); })()`);
// Chrome's screenshots carry an alpha channel even when opaque; App Store Connect wants none
async function shoot(file) {
  const { data } = await send('Page.captureScreenshot', { format: 'png' });
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, Buffer.from(data, 'base64'));
  const png = readPng(file);
  writePng(file, png.w, png.h, png.px, false);
  return png;
}

/** Opens the app with exactly this stored state, as if relaunched. */
async function openApp({ theme = 'light', match = null, history = null, lang }) {
  await navigate(`${ORIGIN}/__blank`);
  await evalJs(`localStorage.clear(); ${Object.entries({ 'scopa-theme': theme, 'scopa-analytics': 'no', 'scopa-tracker-v3': match && JSON.stringify(match), 'scopa-history-v1': history && JSON.stringify(history) })
    .filter(([, v]) => v != null).map(([k, v]) => `localStorage.setItem(${JSON.stringify(k)}, ${JSON.stringify(v)});`).join('')}`);
  await navigate(`${ORIGIN}/`);
  await evalJs(`new Promise(r => { const tick = () => document.documentElement.classList.contains('boot') ? setTimeout(tick, 50) : r(); tick(); })`);
  if (!await fontsReady()) throw new Error('app font did not load');
  await click(`#lang-${lang}`);
  // the undo toast after a saved round would cover the tab bar
  await evalJs(`document.head.insertAdjacentHTML('beforeend', '<style>#toast { display: none !important; }</style>')`);
  await sleep(400);
}
const settle = () => sleep(700);

/* ---------- 1. raw app screens ---------- */
await viewport(PHONE.width, PHONE.height, PHONE.dsf, false);
const rawShot = (lang, name) => shoot(path.join(rawDir, lang, `${name}.png`));
for (const lang of LANGS) {
  await openApp({ match: LIVE(lang), history: HISTORY, lang });
  await click('[data-act="scopa"][data-i="0"]'); await settle();
  await rawShot(lang, 'live');

  await click('[data-act="open-round"]'); await settle();
  await click('[data-act="calc"]'); await sleep(200);
  for (const [i, cards] of [[0, ['7', '6', 'A', '5']], [1, ['6', '7', '5', '4']]]) {
    for (const [si, c] of cards.entries()) { await click(`[data-act="pcard"][data-i="${i}"][data-s="${si}"][data-v="${c}"]`); await sleep(120); }
  }
  await evalJs(`(() => { const b = document.getElementById('sheet-body'), p = document.querySelector('.prim'); b.scrollTop += p.getBoundingClientRect().top - b.getBoundingClientRect().top - 150; })()`);
  await settle();
  await rawShot(lang, 'primiera');
  await click('[data-act="close-sheet"]'); await settle();

  await click('[data-act="tab"][data-v="history"]'); await settle();
  if (await evalJs(`document.querySelectorAll('.mrow').length`) !== HISTORY.matches.length) throw new Error('sample history was rejected');
  await rawShot(lang, 'history');
  await click('[data-act="h2h-pick"][data-v="giulia"]'); await settle();
  await rawShot(lang, 'h2h');

  await click('[data-act="tab"][data-v="rules"]'); await settle();
  await evalJs(`(() => { const h = [...document.querySelectorAll('.rules h3')].find(x => x.textContent.trim() === 'Primiera'); window.scrollTo(0, h.getBoundingClientRect().top + scrollY - document.querySelector('.top').offsetHeight - 16); })()`);
  await settle();
  await rawShot(lang, 'rules');

  await openApp({ match: BELLA(lang), history: SERIES_HISTORY, lang });
  await click('[data-act="open-round"]'); await settle();
  for (const [cat, v] of [['carte', 0], ['denari', 1], ['settebello', 0], ['primiera', 0]]) await click(`[data-act="pick"][data-cat="${cat}"][data-v="${v}"]`);
  await click('[data-act="save-round"]'); await sleep(1200);
  if (!await evalJs(`!!document.querySelector('.winbox .series-won')`)) throw new Error('la bella did not end the series');
  await rawShot(lang, 'series');

  await openApp({ theme: 'dark', match: LIVE(lang), history: HISTORY, lang });
  await click('[data-act="scopa"][data-i="0"]');
  await click('[data-act="theme-menu"]'); await settle();
  await rawShot(lang, 'dark');
}

/* ---------- pieces of the app's own look, for the marketing pages ---------- */
await openApp({ lang: 'en' });
await click('[data-act="tab"][data-v="history"]'); await settle();
const look = await evalJs(`({
  sprites: document.getElementById('sprite').innerHTML,
  felt: [...document.head.querySelectorAll('style')].find(s => s.textContent.includes('--felt')).textContent,
  wordmark: document.querySelector('#logo svg').innerHTML,
  hand: document.querySelector('.empty .hand').outerHTML,
})`);
const endmark = ['denari', 'coppe', 'spade', 'bastoni'].map(s => `<svg class="spr" width="32" height="32" viewBox="0 0 16 16" shape-rendering="crispEdges"><use href="#s-${s}"/></svg>`).join('');
fs.writeFileSync(path.join(webDir, 'compose.html'), `<!doctype html><html data-theme="light"><head><meta charset="utf-8">
<link rel="stylesheet" href="${appCss}"><style>${look.felt}</style><style>
  html, body { margin: 0; height: 100%; overflow: hidden; }
  #stage { position: relative; width: 100vw; height: 100vh; overflow: hidden; }
  .shot { display: flex; flex-direction: column; align-items: center; }
  .shot .head { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 16px; padding: 8px 20px 0; }
  .suits { display: flex; gap: 10px; }
  h1 { margin: 0; font: 700 31px/1.12 var(--body); letter-spacing: -.02em; color: var(--ink); text-align: center; white-space: pre-line; }
  .phone { flex: none; width: 79%; padding: 7px; margin-bottom: 26px; border-radius: 46px; background: #101311;
    box-shadow: 0 0 0 1px var(--card-edge), 0 4px 0 rgb(0 0 0 / .06), 0 26px 50px rgb(20 30 24 / .16); }
  .phone img { display: block; width: 100%; aspect-ratio: ${PHONE.width} / ${PHONE.height}; border-radius: 39px; }
  .banner { display: flex; flex-direction: column; align-items: center; justify-content: center; }
  .banner .tag { margin: 0; font-weight: 650; color: var(--ink-2); letter-spacing: -.01em; }
  .sheet-row { display: flex; gap: 24px; padding: 40px; background: #CDD1CA; }
  .sheet-row img { width: 260px; display: block; border-radius: 6px; }
</style></head><body><svg id="sprite" width="0" height="0" style="position:absolute">${look.sprites}</svg><div id="stage"></div></body></html>`);

/** Lays out a marketing page, snaps pixel art to whole device pixels, and checks headlines stay within two lines. */
async function compose({ theme, html, dsf }) {
  await evalJs(`(async () => {
    document.documentElement.dataset.theme = ${JSON.stringify(theme)};
    document.getElementById('stage').innerHTML = ${JSON.stringify(html)};
    await Promise.all([...document.images].map(i => i.decode()));
    await document.fonts.load('700 31px "Instrument Sans Variable"'); await document.fonts.ready;
    for (const el of document.querySelectorAll('.snap')) {
      const r = el.getBoundingClientRect(), fix = v => Math.round(v * ${dsf}) / ${dsf} - v;
      el.style.translate = fix(r.left) + 'px ' + fix(r.top) + 'px';
    }
  })()`);
  const lines = await evalJs(`[...document.querySelectorAll('h1')].map(h => Math.round(h.getBoundingClientRect().height / parseFloat(getComputedStyle(h).lineHeight)))`);
  if (lines.some(n => n > 2)) throw new Error(`headline wraps to ${lines} lines`);
  await sleep(150);
}

/* ---------- 2. marketing screenshots ---------- */
const outShots = path.join(repo, 'store', 'screenshots');
await viewport(PHONE.width, PHONE.height, PHONE.dsf, false);
await navigate(`${ORIGIN}/compose.html`);
const made = [];
for (const lang of LANGS) {
  for (const s of SHOTS) {
    await compose({ theme: s.screen === 'dark' ? 'dark' : 'light', dsf: PHONE.dsf,
      html: `<div class="shot" style="height:100%"><div class="head"><div class="suits snap">${endmark}</div><h1>${s[lang]}</h1></div>
        <div class="phone"><img src="/raw/${lang}/${s.screen}.png"></div></div>` });
    const file = path.join(outShots, lang, `${s.file}.png`);
    await shoot(file); made.push(file);
  }
}

/* ---------- 3. header images ---------- */
// App Store Connect previews the header through a small window about 1.5:1 that spans the middle ~28% of the width,
// centred a little above the middle, so the whole lockup lives inside that box and the rest is a calm felt field.
const HEADER_SAFE = { width: .28, aspect: 1.5, centreY: .475 };
const outHeader = path.join(repo, 'store', 'header');
/** Cards above the wordmark, sized to a box `box` CSS px wide; felt only well outside it. */
function headerPage({ box, cx, cy, tagline = '', hand = .4, tag = .06 }) {
  const cell = Math.floor(box * .62 / 36), zoom = (box * hand / 97).toFixed(3), plain = box * .9;
  return `<div style="position:absolute; inset:0; background: var(--bg);
      mask-image: radial-gradient(${plain * 1.5}px ${plain}px at ${cx}px ${cy}px, #000 55%, transparent 100%)"></div>
    <div class="banner" style="position:absolute; width: max-content; left:${cx}px; top:${cy}px; transform: translate(-50%, -50%); gap: ${Math.round(box * .045)}px">
      <div style="zoom: ${zoom}">${look.hand}</div>
      <svg class="snap" width="${36 * cell}" height="${9 * cell}" viewBox="0 0 36 9" shape-rendering="crispEdges" style="color: var(--ink)">${look.wordmark}</svg>
      ${tagline && `<p class="tag" style="font-size: ${Math.round(box * tag)}px; margin-top: ${Math.round(box * .01)}px">${tagline}</p>`}</div>`;
}
const felted = async cssW => evalJs(`document.body.style.backgroundSize = '${176 * Math.max(2, Math.round(cssW / 960))}px ${176 * Math.max(2, Math.round(cssW / 960))}px, auto'`);
for (const { w, h } of HEADERS) {
  const cssW = w / 2, cssH = h / 2;
  await viewport(cssW, cssH, 2, false);
  await navigate(`${ORIGIN}/compose.html`);
  for (const lang of LANGS) {
    await compose({ theme: 'light', dsf: 2, html: headerPage({ box: cssW * HEADER_SAFE.width, cx: cssW / 2, cy: cssH * HEADER_SAFE.centreY }) });
    await felted(cssW);
    const file = path.join(outHeader, `${lang}-${w}x${h}.png`);
    await shoot(file); made.push(file);
  }
}
// the Search Results slot is its own upload (3840×2560 is one of its sizes), so it shows the whole card and has room for the tagline
await viewport(1920, 1280, 2, false);
await navigate(`${ORIGIN}/compose.html`);
for (const lang of LANGS) {
  await compose({ theme: 'light', dsf: 2, html: headerPage({ box: 1840, cx: 960, cy: 640, tagline: TAGLINE[lang], hand: .3, tag: .04 }) });
  await felted(1920);
  const file = path.join(outHeader, `${lang}-search-3840x2560.png`);
  await shoot(file); made.push(file);
}

/* ---------- contact sheets for review ---------- */
await viewport(SHOTS.length * 284 + 56, Math.round(260 * PHONE.height / PHONE.width) + 80, 1, false);
await navigate(`${ORIGIN}/compose.html`);
for (const lang of LANGS) {
  fs.cpSync(path.join(outShots, lang), path.join(rawDir, 'final', lang), { recursive: true });
  await compose({ theme: 'light', dsf: 1, html: `<div class="sheet-row">${SHOTS.map(s => `<img src="/raw/final/${lang}/${s.file}.png">`).join('')}</div>` });
  const file = path.join(contactDir, `contact-${lang}.png`);
  await shoot(file); made.push(file);
}

ws.close(); chrome.kill(); server.close();
for (const f of made) { const { w, h } = readPng(f); console.log(`${w}×${h}  ${path.relative(repo, f).startsWith('..') ? f : path.relative(repo, f)}`); }
console.log(`raw app screens: ${rawDir}`);
