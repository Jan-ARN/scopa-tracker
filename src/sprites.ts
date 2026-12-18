import { SUITS } from './core/scoring';
import type { Rank, Suit } from './core/types';
import WORDMARK_FONT from './wordmark-font.json';

/* ---------- pixel sprites (16px grid, drawn in code, rendered as crisp SVG) ---------- */
type Grid = string[][];
type Palette = Record<string, string>;
export const SPRITES = (() => {
  const make = (w: number, h: number, fn: (x: number, y: number) => string | undefined): Grid => Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => fn(x + .5, y + .5) || '.'));
  const outline = (g: Grid, ch = 'o'): Grid => g.map((row, y) => row.map((c, x) => {
    if (c !== '.') return c;
    const n = [[0, -1], [0, 1], [-1, 0], [1, 0]].some(([dx, dy]) => { const v = g[y + dy]?.[x + dx]; return v && v !== '.' && v !== ch; });
    return n ? ch : '.';
  }));
  const halves = (rows: string[], swap: Record<string, string> = {}): Grid => rows.map(l => [...l, ...[...l].reverse().map(c => swap[c] || c)]);
  const rows = (r: string[]): Grid => r.map(l => [...l]);

  const coin = outline(make(16, 16, (x, y) => {
    const dx = x - 8, dy = y - 8, d = Math.hypot(dx, dy), lit = (-dx - dy) / (d || 1);
    if (d > 7) return;
    if (d > 5.5) return lit > .45 ? 'h' : lit < -.45 ? 'd' : 'b';
    if (d > 4.5) return 'd';
    if (d < 1.5) return 'w';
    if (d < 2.5) return 'h';
    if (d > 3.5 && lit > .55) return 'h';
    return 'b';
  }));

  const cup = halves([
    '........',
    '..oooooo',
    '.oghgggg',
    '.ohwbbbb',
    '.ohwbbbb',
    '.ohbbbbb',
    '..ohbbbb',
    '..ohbbbb',
    '...oohbb',
    '.....ooh',
    '......oh',
    '......oh',
    '.....ogh',
    '....oggg',
    '...ogggg',
    '...ooooo',
  ], { h: 'd', w: 'b', g: 'G' });

  const sword = halves([
    '.......o',
    '......ow',
    '.....owb',
    '.....owb',
    '.....owb',
    '.....owb',
    '.....owb',
    '.....owb',
    '.....owb',
    '.....owb',
    '.....owb',
    '.ooooooo',
    'oggggggg',
    '.ooooooo',
    '......op',
    '.....ogg',
  ], { w: 'd', b: 'b', g: 'G' });

  const club = (() => {
    const A = [4.4, 12.6], B = [11.2, 4.8];
    const vx = B[0] - A[0], vy = B[1] - A[1], L = Math.hypot(vx, vy), nx = -vy / L, ny = vx / L;
    const rad = (t: number) => 1.25 + 1.45 * t;
    const knots = [[.3, 1], [.55, -1], [.8, 1]].map(([t, side]) => [A[0] + vx * t + nx * side * (rad(t) + .7), A[1] + vy * t + ny * side * (rad(t) + .7), side]);
    return outline(make(16, 16, (x, y) => {
      let t = ((x - A[0]) * vx + (y - A[1]) * vy) / (L * L); t = Math.max(0, Math.min(1, t));
      const dx = x - (A[0] + vx * t), dy = y - (A[1] + vy * t), r = rad(t);
      const s = dx * nx + dy * ny;
      if (Math.hypot(dx, dy) <= r) { const ring = Math.round(t * 9) % 3 === 0 && Math.abs(s) < r * .5; return ring ? 'g' : s < -r * .25 ? 'h' : s > r * .4 ? 'd' : 'b'; }
      const k = knots.find(([kx, ky]) => Math.hypot(x - kx, y - ky) <= 1.05);
      if (k) return k[2] < 0 ? 'h' : 'd';
    }));
  })();

  const broom = outline(make(16, 16, (x, y) => {
    const Bx = 6.9, By = 9.1, rx = x - Bx, ry = y - By;
    const a = (rx - ry) * Math.SQRT1_2, s = (rx + ry) * Math.SQRT1_2;
    if (a > 0 && a < 8.8 && Math.abs(s) <= .8) return s < 0 ? 'P' : 'p';
    if (a <= 0 && a > -1.5 && Math.abs(s) <= 1.9) return 'c';
    const b = -a - 1.5;
    if (b >= 0 && b < 3.7 && Math.abs(s) <= 1.6 + b * .45) return Math.abs(Math.round(s * 1.2)) % 2 ? 'S' : 's';
  }));

  const crown = halves([
    '.o.....o',
    'oho...oh',
    'ohho.ohh',
    'ohhhohhh',
    'oggggggg',
    'ogrgggbg',
    'oggggggg',
    'oddddddd',
    '.ooooooo',
  ], { h: 'g', r: 'b', b: 'r' });

  const seven = rows([
    '.oooooooooo.',
    'owwwwwwwwwwo',
    'owwrrrrrrwwo',
    'owwrrrrrrwwo',
    'owwwwwwrrwwo',
    'owwwwwrrwwwo',
    'owwwwwrrwwwo',
    'owwwwrrwwwwo',
    'owwwwrrwwwwo',
    'owwwrrwwwwwo',
    'owwwrrwwwwwo',
    'owwwwwwwwwwo',
    'owwwwwwwggwo',
    'owwwwwwwggwo',
    '.oooooooooo.',
  ]);

  const cards = (() => {
    type Rect = [number, number, number, number];
    const inR = (x: number, y: number, ...[x0, y0, x1, y1]: Rect) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
    const edge = (x: number, y: number, ...[x0, y0, x1, y1]: Rect) => x === x0 || x === x1 || y === y0 || y === y1;
    const corner = (x: number, y: number, ...[x0, y0, x1, y1]: Rect) => (x === x0 || x === x1) && (y === y0 || y === y1);
    return Array.from({ length: 16 }, (_, y) => Array.from({ length: 16 }, (_, x) => {
      const F: Rect = [1, 3, 10, 15], K: Rect = [5, 0, 14, 12];
      if (inR(x, y, ...F)) return corner(x, y, ...F) ? '.' : edge(x, y, ...F) ? 'o' : (x >= 4 && x <= 7 && y >= 7 && y <= 10) ? ((x + y) % 2 ? 'r' : 'R') : 'w';
      if (inR(x, y, ...K)) return corner(x, y, ...K) ? '.' : edge(x, y, ...K) ? 'o' : (x + y) % 2 ? 'k' : 'K';
      return '.';
    }));
  })();

  const mask = (r: string[]): Grid => r.map(l => [...l].map(c => c === '.' ? '.' : 'c'));
  const tabGame = (() => {
    const g = Array.from({ length: 16 }, (_, y) => Array.from({ length: 16 }, (_, x) => {
      const inF = x >= 1 && x <= 9 && y >= 4 && y <= 15, inK = x >= 6 && x <= 14 && y >= 0 && y <= 11;
      const eF = inF && (x === 1 || x === 9 || y === 4 || y === 15), eK = inK && (x === 6 || x === 14 || y === 0 || y === 11);
      if (inF) return eF || (Math.abs(x - 5) + Math.abs(y - 9.5) <= 2) ? 'c' : '.';
      return eK ? 'c' : '.';
    }));
    return g;
  })();
  const tabRules = mask([
    '................',
    '................',
    '.ooooo....ooooo.',
    'o.....o..o.....o',
    'o.ooo..oo..ooo.o',
    'o......oo......o',
    'o.ooo..oo..ooo.o',
    'o......oo......o',
    'o.ooo..oo..ooo.o',
    'o......oo......o',
    'o......oo......o',
    'oooooo.oo.oooooo',
    '......oooo......',
    '................',
  ]);

  const tabHistory = mask([
    '................',
    '.....ooooo......',
    '...oo.....oo....',
    '..o.........o...',
    '..o....o....o...',
    '.o.....o.....o..',
    '.o.....o.....o..',
    '.o.....oooo..o..',
    '.o...........o..',
    '.o...........o..',
    '..o.........o...',
    '..o.........o...',
    '...oo.....oo....',
    '.....ooooo......',
  ]);

  // eight teeth around a ring with an octagonal hole, symmetric on both axes and diagonals so it reads round at 16px
  const cog = mask([
    '......oooo......',
    '......oooo......',
    '..oo.oooooo.oo..',
    '..oooooooooooo..',
    '...oooooooooo...',
    '..oooo....oooo..',
    'ooooo......ooooo',
    'ooooo......ooooo',
    'ooooo......ooooo',
    'ooooo......ooooo',
    '..oooo....oooo..',
    '...oooooooooo...',
    '..oooooooooooo..',
    '..oo.oooooo.oo..',
    '......oooo......',
    '......oooo......',
  ]);

  const P: Record<string, Palette> = {
    coin: { o: '#7A4D0C', d: '#BB8118', b: '#E2AA30', h: '#F8D877', w: '#FFF7D6' },
    cup: { o: '#5E120E', d: '#8F1E17', b: '#C9372B', h: '#EE6F58', w: '#FFD9CC', g: '#E8B44A', G: '#A87414' },
    sword: { o: '#1F3561', d: '#8299C9', b: '#BFD0EE', w: '#F4F8FF', g: '#E2AA30', G: '#A87414', p: '#6B4423' },
    club: { o: '#1D3F17', d: '#2E6A27', b: '#4C963C', h: '#86C964', g: '#2E6A27' },
    broom: { o: '#4A2E12', p: '#93602F', P: '#C8904F', s: '#EBC060', S: '#B98A2C', c: 'currentColor' },
    crown: { o: '#6B4A0A', d: '#B07A14', g: '#E5AD2C', h: '#FFE38C', r: '#E5484D', b: '#4D8FE5' },
    seven: { o: '#3A3B36', w: '#FBFBF6', r: '#C8322A', g: '#E2AA30' },
    cards: { o: '#3A3B36', w: '#FBFBF6', r: '#C8322A', R: '#E8604F', k: '#3D63A8', K: '#5B82C6' },
    tab: { c: 'currentColor' },
  };
  return {
    denari: [coin, P.coin], coppe: [cup, P.cup], spade: [sword, P.sword], bastoni: [club, P.club],
    broom: [broom, P.broom], crown: [crown, P.crown], seven: [seven, P.seven], cards: [cards, P.cards],
    tabGame: [tabGame, P.tab], tabRules: [tabRules, P.tab], tabHistory: [tabHistory, P.tab], cog: [cog, P.tab],
  } satisfies Record<string, [Grid, Palette]>;
})();

export type SpriteId = keyof typeof SPRITES;
const SPR_SIZE = Object.fromEntries(Object.entries(SPRITES).map(([id, [g]]) => [id, [g[0].length, g.length]])) as Record<SpriteId, [number, number]>;

export const spr = (id: SpriteId, scale = 1, cls = '') => { const [w, h] = SPR_SIZE[id]; return `<svg class="spr ${cls}" width="${w * scale}" height="${h * scale}" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges" aria-hidden="true"><use href="#s-${id}"/></svg>`; };

/**
 * SVG path data for a pixel grid: each horizontal run of one cell value becomes a 1-high rectangle, collected
 * under the group `groupOf` puts that value in (undefined: not drawn). Groups keep first-seen order.
 */
function runPaths(rows: ArrayLike<string>[], groupOf: (cell: string) => string | undefined, ox = 0): Record<string, string> {
  const paths: Record<string, string> = {};
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length;) {
      const c = row[x], group = groupOf(c);
      if (group === undefined) { x++; continue; }
      const s = x; while (row[x] === c) x++;
      paths[group] = (paths[group] ?? '') + `M${ox + s} ${y}h${x - s}v1h-${x - s}z`;
    }
  });
  return paths;
}

export function installSprites() {
  document.getElementById('sprite')!.innerHTML = Object.entries(SPRITES).map(([id, [g, pal]]) => {
    const byColor = runPaths(g, c => pal[c]);
    return `<symbol id="s-${id}" viewBox="0 0 ${g[0].length} ${g.length}">${Object.entries(byColor).map(([fill, d]) => `<path fill="${fill}" d="${d}"/>`).join('')}</symbol>`;
  }).join('');
  installFelt();
  installWordmark();
}

// felt-table backdrop: the four suits as faint pixel silhouettes, tiled behind everything
function installFelt() {
  const tile = 176, place: [Suit, number, number][] = [['denari', 14, 18], ['coppe', 104, 6], ['spade', 58, 96], ['bastoni', 136, 120]];
  // one silhouette: every drawn cell is the same, so runs span colours
  const shape = (id: Suit) => runPaths(SPRITES[id][0].map(row => row.map(c => c === '.' ? '.' : 'x')), c => c === 'x' ? 'x' : undefined).x;
  const url = (fill: string) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${tile}" height="${tile}" shape-rendering="crispEdges">${place.map(([id, x, y]) => `<path transform="translate(${x} ${y}) scale(2)" fill="${fill}" d="${shape(id)}"/>`).join('')}</svg>`)}")`;
  const light = url('rgba(30,75,57,.055)'), dark = url('rgba(108,193,151,.045)'), pink = url('rgba(214,51,108,.07)');
  const st = document.createElement('style');
  st.textContent = `:root{--felt:${light}}@media (prefers-color-scheme: dark){:root:not([data-theme]){--felt:${dark}}}:root[data-theme="dark"]{--felt:${dark}}:root[data-theme="pink"]{--felt:${pink}}`;
  document.head.appendChild(st);
}

function installWordmark() {
  const F: Record<string, string[]> = WORDMARK_FONT;
  const shadow = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)', 'var(--s1)'];
  let d = '', sh = '';
  [...'SCOPA'].forEach((ch, i) => {
    const part = runPaths(F[ch], c => c === 'X' ? 'X' : undefined, i * 7).X;
    d += part; sh += `<path fill="${shadow[i]}" transform="translate(1 1)" d="${part}"/>`;
  });
  document.getElementById('logo')!.innerHTML = `<svg class="logo" width="${35 * 4}" height="${8 * 4}" viewBox="0 0 35 8" shape-rendering="crispEdges" aria-hidden="true">${sh}<path fill="currentColor" d="${d}"/></svg>`;
}

// a small fanned hand of cards for headers
export const hand = (cards: [Rank, Suit][] = [['7', 'denari'], ['A', 'coppe'], ['R', 'spade'], ['3', 'bastoni']], cls = '') =>
  `<div class="hand ${cls}" aria-hidden="true">${cards.map(([r, su]) => `<span class="hc"><b>${r}</b>${spr(su, 1)}</span>`).join('')}</div>`;
export const endmark = () => `<div class="endmark" aria-hidden="true">${SUITS.map(su => spr(su, 1)).join('<i></i>')}</div>`;
