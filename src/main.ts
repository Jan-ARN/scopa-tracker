import './style.css';
import { dealerForRound, nextDealer } from './core/dealer';
import { deleteAll, deleteMatch, deletePlayer, emptyHistory, mergePlayers, parseHistory, playerKey, recentNames } from './core/history';
import { CATS, PRIM, PRIM_PTS, SUITS, gameResult, isValidTarget, leadOf, maxScopa, primiera, sanity, scoreRound, totals, type Warning } from './core/scoring';
import { appOpened, consent, featureUsed, isAnalyticsAvailable, matchFinished, matchStarted, setConsent, track } from './analytics';
import { seriesStatus } from './core/series';
import type { Category, CategoryWinner, History, MatchState, PrimieraCell, PrimieraTable, Round, Side, SideIndex } from './core/types';
import { esc } from './escape';
import { historyView, matchSheet, players, type PlayerPanel } from './historyView';
import { T, warningText } from './i18n';
import { type LinkedMatch, startRematch, syncFinishedMatch } from './matchRecord';
import { haptic, historyEnabled, isApp, keepAwake, store } from './platform';
import { RULES } from './rules';
import { endmark, hand, installSprites, spr, type SpriteId } from './sprites';
import { applyTheme, currentTheme, isThemeMenuOpen, renderTheme, setTheme, setThemeMenu } from './theme';

const SHORT = matchMedia('(max-height: 900px)'); // same breakpoint as the tight-spacing CSS
const COLORS = 8;
const CAT_ICON: Record<Category, SpriteId> = { carte: 'cards', denari: 'denari', settebello: 'seven', primiera: 'crown' };

const PRESET_TARGETS = [11, 16, 21, 31];
const TABS = ['game', 'history', 'rules'] as const;

interface Setup {
  sides: Side[];
  target: number | 'custom';
  /** What is typed in the custom target field, kept as text so a half-typed number survives a re-render. */
  customTarget: string;
  teams: boolean;
  reBello: boolean;
  napola: boolean;
  dealer: SideIndex;
}

/** What Undo in the toast puts back: the running match as it was, or history as it was. */
type Undo = { kind: 'match'; state: string } | { kind: 'history'; history: History };

interface Ui {
  tab: (typeof TABS)[number];
  setup: Setup | null;
  draft: Round | null;
  /** Id of the finished match shown in the sheet; the sheet shows this, the round draft, or the consent question. */
  detail: string | null;
  askingConsent: boolean;
  editIndex: number | null;
  confirmDel: boolean;
  panel: PlayerPanel | null;
  confirmAll: boolean;
  calc: PrimieraTable | null;
  calcCell: [number, number] | null;
  popIdx: number;
  picked: [string, number | 'tie' | 'none'] | null;
  viewKey: string;
  shownTot: number[] | null;
  undo: Undo | null;
  dismissed: string[];
  lastLead?: number;
  sheetWarns: Warning[];
  sheetEnter: boolean;
  lastPts: number[] | null;
  lastDone: boolean[] | null;
  bumpPrev: number[] | null;
  stepIdx: number;
  grow: string | null;
  enterT?: number;
  parked: Round | null;
}

/* ---------- state ---------- */
function parseMatch(text: string | null): MatchState | null { try { const s = JSON.parse(text!); return s && Array.isArray(s.sides) ? s : null; } catch { return null; } }
// stringify now, so the write queued last carries the latest state
function persist() { store.write('match', JSON.stringify(S)).catch(() => {}); }
const freshState = (): LinkedMatch => ({ lang: 'de', target: 11, sides: [], rounds: [], live: [], startedAt: Date.now() });
const blankRound = (n: number, scope?: number[]): Round => ({ scope: scope ? scope.slice() : Array(n).fill(0), carte: null, denari: null, settebello: null, primiera: null });
const blankSetup = (): Setup => ({ sides: [{ name: '', color: 0 }, { name: '', color: 1 }], target: 11, customTarget: '', teams: false, reBello: false, napola: false, dealer: 0 });

// loaded before anything renders, so a running match never flashes the empty setup first
const savedMatch = await store.read('match');
const loadedMatch = parseMatch(savedMatch);
// an unreadable file is kept aside before the next save would overwrite it
if (savedMatch != null && !loadedMatch) await store.keepAside('match').catch(() => {});
// saves from before history have no start time; the link to history only has to hold from here on
let S: LinkedMatch = loadedMatch ? { ...loadedMatch, startedAt: loadedMatch.startedAt ?? Date.now() } : freshState();

// History has one owner, H; every change goes through setHistory, which also saves it.
let H: History = emptyHistory();
let historyWritable = historyEnabled;
if (historyEnabled) {
  const parsed = parseHistory(await store.read('history'));
  if (parsed.ok) H = parsed.history;
  // an unreadable file is kept aside first; if that fails, nothing may overwrite it this session
  else await store.keepAside('history').catch(() => { historyWritable = false; });
}
function setHistory(h: History) {
  if (h === H) return;
  H = h;
  if (historyWritable) store.write('history', JSON.stringify(h)).catch(() => {});
}
const newId = () => crypto.randomUUID();
// after every change to the rounds: a won match is in history, an un-won one is not
function syncHistory() { if (historyEnabled) setHistory(syncFinishedMatch(H, S, Date.now(), newId)); }

const ui: Ui = { tab: 'game', setup: S.sides.length ? null : blankSetup(), draft: null, detail: null, askingConsent: false, editIndex: null, confirmDel: false, panel: null, confirmAll: false, calc: null, calcCell: null,
  popIdx: -1, picked: null, viewKey: '', shownTot: null, undo: null, dismissed: [],
  sheetWarns: [], sheetEnter: false, lastPts: null, lastDone: null, bumpPrev: null, stepIdx: -1, grow: null, parked: null };
const t = () => T[S.lang] || T.de;

installSprites();
applyTheme();

/* ---------- motion: things that appear or leave grow and shrink in place instead of jumping ---------- */
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const EASE = 'cubic-bezier(.2, .8, .2, 1)';
function expand(el: HTMLElement | null) {
  if (!el || calm()) return;
  const cs = getComputedStyle(el), h = el.offsetHeight, mb = cs.marginBottom;
  el.style.overflow = 'hidden';
  el.animate([{ height: '0px', marginBottom: '0px', opacity: 0, transform: 'translateY(-6px)' }, { height: h + 'px', marginBottom: mb, opacity: 1, transform: 'none' }],
    { duration: 300, easing: EASE });
  setTimeout(() => { el.style.overflow = ''; }, 320);
}
function collapse(el: HTMLElement | null, done?: () => void) {
  if (!el || calm()) { done?.(); return; }
  if (el.dataset.leaving) return;
  el.dataset.leaving = '1';
  let over = false; const fin = () => { if (!over) { over = true; done?.(); } };
  const cs = getComputedStyle(el);
  el.style.overflow = 'hidden'; el.style.pointerEvents = 'none';
  el.animate([{ height: el.offsetHeight + 'px', marginBottom: cs.marginBottom, opacity: 1 }, { height: '0px', marginBottom: '0px', opacity: 0, transform: 'translateY(-4px)' }],
    { duration: 240, easing: 'cubic-bezier(.4, 0, .7, .2)', fill: 'forwards' }).onfinish = fin;
  setTimeout(fin, 320); // finish even if the animation never reports back (backgrounded tab)
}
const warnHtml = (w: Warning) => `<p class="warn" data-k="${w.key}"><i aria-hidden="true">!</i><span>${esc(warningText(t(), w, nameOf))}</span><button data-act="warn-x" data-v="${w.key}" aria-label="${t().warnX}">✕</button></p>`;
// diff the notes in a box: keep the ones that stay, grow in new ones, shrink away the rest
function syncWarns(box: HTMLElement | null, warns: Warning[], animate = true) {
  if (!box) return;
  const want = new Map(warns.map(w => [w.key, w]));
  ([...box.children] as HTMLElement[]).forEach(el => {
    if (el.dataset.leaving) return;
    const w = want.get(el.dataset.k!);
    if (!w) { animate ? collapse(el, () => el.remove()) : el.remove(); return; }
    const tmp = document.createElement('div'); tmp.innerHTML = warnHtml(w);
    el.querySelector('span')!.textContent = tmp.querySelector('span')!.textContent;
    want.delete(el.dataset.k!);
  });
  want.forEach(w => {
    const tmp = document.createElement('div'); tmp.innerHTML = warnHtml(w);
    const el = tmp.firstElementChild as HTMLElement; box.appendChild(el);
    if (animate) expand(el);
  });
}
// a re-render builds a fresh empty box; move the old one in so its notes can animate out
function adoptBox(id: string, old: HTMLElement | null) {
  const fresh = document.getElementById(id);
  if (old && fresh) { fresh.replaceWith(old); return old; }
  return fresh;
}
const liveWarns = () => sanity({ scope: S.live }, null, S.sides.length, S.teams).filter(w => !ui.dismissed.includes(w.key));
const matchTotals = () => totals(S.rounds, S.sides.length);
const result = (tot: number[]) => gameResult(tot, S.target);
const winnerOf = (tot: number[]) => { const r = result(tot); return r && 'winner' in r ? r.winner : null; };

/* ---------- helpers ---------- */
const colIdx = (i: number) => (S.sides[i]?.color ?? i) % COLORS;
const col = (i: number) => `var(--s${colIdx(i) + 1})`;
const suitOf = (i: number) => SUITS[colIdx(i) % 4];
const nameOf = (i: number) => S.sides[i].name || t().namePh(i + 1, S.teams);
const sw = (c: string) => `<span class="swatch" style="--c:${c}"></span>`;

/* ---------- views ---------- */
function gameView() {
  const L = t();
  const tot = matchTotals();
  const res = result(tot);
  const n = S.sides.length;
  const winner = res && 'winner' in res ? res.winner : null;
  const over = winner != null;
  const cur = liveTotals();
  const lead = leadOf(cur);
  const prev = ui.shownTot && ui.shownTot.length === n ? ui.shownTot : cur;
  const dealer = over ? -1 : dealerForRound(S.dealer ?? 0, S.rounds.length, n);
  const series = historyEnabled && S.seriesId ? seriesStatus(H, S.seriesId, S.sides) : null;
  let html = '';

  if (over) {
    const score = series?.wins.join('–');
    const seriesLine = !series ? '' : series.winner != null
      ? `<span class="series-won">${esc(L.seriesWon(nameOf(series.winner), score!))}</span>` : `<span>${L.seriesScore(score!)}</span>`;
    html += `<div class="winbox" style="--c:${col(winner)}">${spr('crown', 4)}<strong>${esc(L.wins(nameOf(winner)))}</strong>
      <span>${L.finalScore} ${tot.join(' : ')}</span>${seriesLine}
      <div class="row-btns"><button class="btn primary" data-act="rematch">${L.rematch}</button><button class="btn" data-act="new-game">${L.newGame}</button></div></div>`;
  } else if (res && 'tie' in res) {
    html += `<div class="note">${spr('crown', 1)}<p>${esc(L.tieTop(res.tie.map(nameOf).join(', ')))}</p></div>`;
  }

  // while playing, the next game is the one on the table; once won, the game just finished is the last in history
  const seriesLabel = !series ? '' : over ? L.seriesGame(H.matches.filter(m => m.seriesId === S.seriesId).length)
    : series.isBella ? L.bella : L.seriesGame(series.game);
  html += `<div class="meta"><span class="roundpill">${spr('cards', 1)}<b>${L.roundN(S.rounds.length + (over ? 0 : 1))}</b>${dealer >= 0 ? `<span class="dealt">· ${esc(L.deals(nameOf(dealer)))}</span>` : ''}</span>
    <span class="eyebrow">${seriesLabel ? `<b class="serieslbl ${series!.isBella && !over ? 'bella' : ''}">${seriesLabel}</b> · ` : ''}${L.playTo(S.target)}</span></div>`;

  html += `<div class="table ${n >= 5 || (n >= 3 && SHORT.matches) ? 'dense' : ''}">` + S.sides.map((_, i) => {
    return `
    <div class="pcard ${lead === i ? 'lead' : ''}" id="pcard-${i}" style="--c:${col(i)}">
      <button class="tile ${dealer === i ? 'dealer' : ''}" data-act="dealer" data-i="${i}" aria-label="${esc(L.deals(nameOf(i)))}" aria-pressed="${dealer === i}" ${over ? 'disabled' : ''}>${spr(suitOf(i), 2)}${dealer === i ? `<span class="deck">${spr('cards', 1)}</span>` : ''}</button>
      <div class="pinfo">
        <div class="pname">${pname(i, lead === i, ui.lastLead !== i)}</div>
        <div class="psub">${psub(i, cur)}</div>
      </div>
      <div class="pscore" id="score-${i}">${prev[i]}</div>
      <button class="addscopa" data-act="scopa" data-i="${i}" ${over ? 'disabled' : ''}>${spr('broom', 2)}${L.addScopa}</button>
      <div class="pbar"><i id="bar-${i}" style="width:${Math.min(100, prev[i] / S.target * 100)}%"></i></div>
    </div>`;
  }).join('') + '</div>';

  if (!over) html += `<div class="warns" id="live-warns" role="status"></div>`;
  if (!over) html += `<button class="btn primary block" data-act="open-round">${spr('seven', 1)}${L.endRound}</button>`;

  if (S.rounds.length) {
    html += `<div class="meta" style="margin-top:8px"><span class="eyebrow">${L.history}</span></div>`;
    const rows = S.rounds.map((r, ri) => {
      const p = scoreRound(r, n);
      return `<tr data-act="edit-round" data-i="${ri}" tabindex="0"><td>${ri + 1}</td>${p.map(v => `<td class="${v ? '' : 'zero'}">${v ? '+' + v : '0'}</td>`).join('')}<td class="edit">›</td></tr>`;
    }).join('');
    html += `<div class="hist"><table>
      <thead><tr><th>#</th>${S.sides.map((_, i) => `<th><span>${sw(col(i))}${esc(nameOf(i))}</span></th>`).join('')}<th></th></tr></thead>
      <tbody>${rows}</tbody>
      <tfoot><tr><td>${L.total}</td>${tot.map(v => `<td>${v}</td>`).join('')}<td></td></tr></tfoot>
    </table></div>`;
  }
  if (!over) html += `<button class="btn ghost" data-act="new-game">${L.newGame}</button>`;
  html += endmark();
  ui.lastLead = lead;
  return html;
}

const liveTotals = () => matchTotals().map((v, i) => v + (S.live[i] || 0));
const pname = (i: number, lead: boolean, isNew: boolean) => `<span>${esc(nameOf(i))}</span>${lead ? spr('crown', 1, isNew ? 'new' : '') : ''}`;
function psub(i: number, tot: number[]) {
  const L = t(), sc = S.live[i] || 0;
  if (!sc) return `<span>${L.toGo(S.target - tot[i])}</span>`;
  const pips = sc <= 5
    ? Array.from({ length: sc }, (_, k) => spr('broom', 1, k === sc - 1 && ui.popIdx === i ? 'new' : '')).join('')
    : spr('broom', 1, ui.popIdx === i ? 'new' : '') + `<span class="num">× ${sc}</span>`;
  const over = sc > Math.min(18, maxScopa(S.sides.length, S.teams));
  return `<span class="pips ${over ? 'over' : ''}" aria-label="${L.scopeLbl}: ${sc}">${pips}</span><button class="undo" data-act="unscopa" data-i="${i}" aria-label="${L.undo}">−</button>`;
}
// scopa taps only touch their own row, so the card never gets rebuilt mid-animation
function patchLive(i: number) {
  const el = document.querySelector(`#pcard-${i} .psub`);
  if (!el) { render(); return; }
  const cur = liveTotals();
  el.innerHTML = psub(i, cur);
  ui.popIdx = -1;
  const lead = leadOf(cur);
  if (lead !== ui.lastLead) {
    S.sides.forEach((_, k) => {
      const card = document.getElementById('pcard-' + k);
      card?.classList.toggle('lead', lead === k);
      if (card && (k === lead || k === ui.lastLead)) card.querySelector('.pname')!.innerHTML = pname(k, lead === k, true);
    });
    ui.lastLead = lead;
  }
  animateScores(false);
  syncWarns(document.getElementById('live-warns'), liveWarns());
}
function setupView() {
  const L = t(), d = ui.setup!;
  const running = S.sides.length && (S.rounds.length || S.live.some(Boolean));
  const used = d.sides.map(s => playerKey(s.name));
  const recent = historyEnabled ? recentNames(H, 8).filter(name => !used.includes(playerKey(name))) : [];
  const setupName = (s: Side, i: number) => s.name.trim() || L.namePh(i + 1, d.teams);
  const custom = d.target === 'custom';
  const option = (act: string, on: boolean, title: string, sub: string) =>
    `<button class="chip opt ${on ? 'on' : ''}" data-act="${act}" aria-pressed="${on}"><span class="check"></span><span><b>${title}</b><small>${sub}</small></span></button>`;
  return `
    <div class="hero"><h2>${L.setupTitle}</h2>${hand()}</div>
    <div class="field">
      <span class="eyebrow">${L.sides}</span>
      <div class="setup-rows">${d.sides.map((s, i) => `
        <div class="setup-row" id="setup-row-${i}">
          <button class="colorbtn" style="--c:var(--s${s.color % COLORS + 1})" data-act="setup-color" data-i="${i}" aria-label="${L.color}">${spr(SUITS[s.color % 4], 2)}</button>
          <input class="text" id="setup-name-${i}" data-in="setup-name" data-i="${i}" value="${esc(s.name)}" placeholder="${esc(L.namePh(i + 1, d.teams))}" autocomplete="off" autocapitalize="words" enterkeyhint="next">
          <button class="iconbtn" data-act="setup-remove" data-i="${i}" aria-label="${L.remove}" ${d.sides.length <= 2 ? 'disabled' : ''}>×</button>
        </div>`).join('')}</div>
      ${recent.length ? `<div class="chips namechips">${recent.map(name => `<button class="chip" data-act="setup-fill" data-v="${esc(name)}">${esc(name)}</button>`).join('')}</div>` : ''}
      ${d.sides.length < 8 ? `<button class="addrow" data-act="setup-add">+ ${L.addSide(d.teams)}</button>` : ''}
      <div class="setup-foot"><p class="hint">${L.sidesHint}</p><button class="teamtoggle ${d.teams ? 'on' : ''}" data-act="setup-teams" aria-pressed="${!!d.teams}"><span class="check"></span>${L.teams}</button></div>
    </div>
    <div class="field">
      <span class="eyebrow">${L.target}</span>
      <div class="chips targets">${PRESET_TARGETS.map(v => `<button class="chip target-chip ${d.target === v ? 'on' : ''}" style="--c:var(--accent)" data-act="setup-target" data-v="${v}" aria-pressed="${d.target === v}">${v}</button>`).join('')}
        <button class="chip target-chip ${custom ? 'on' : ''}" style="--c:var(--accent)" data-act="setup-target" data-v="custom" aria-pressed="${custom}">${L.customTarget}</button></div>
      ${custom ? `<div class="custom-target" id="custom-target"><input class="text" id="setup-target-custom" data-in="setup-target" type="number" inputmode="numeric" min="5" max="61" value="${esc(d.customTarget)}" aria-label="${L.customTargetLbl}" aria-describedby="target-hint" enterkeyhint="done">
        <p class="hint" id="target-hint">${L.targetRange}</p></div>` : ''}
    </div>
    <div class="field">
      <span class="eyebrow">${L.firstDealer}</span>
      <div class="chips">${d.sides.map((s, i) => `<button class="chip ${d.dealer === i ? 'on' : ''}" style="--c:var(--s${s.color % COLORS + 1})" id="setup-dealer-${i}" data-act="setup-dealer" data-i="${i}" aria-pressed="${d.dealer === i}"><span class="check"></span><span class="dname">${esc(setupName(s, i))}</span></button>`).join('')}</div>
      <p class="hint">${L.dealerHint}</p>
    </div>
    <div class="field">
      <span class="eyebrow">${L.extras}</span>
      <div class="opts">${option('setup-rebello', d.reBello, 'Re bello', L.reBelloSub)}${option('setup-napola', d.napola, 'Napola', L.napolaSub)}</div>
    </div>
    <button class="btn primary block" data-act="setup-start">${L.start}</button>
    ${running ? `<p class="hint" style="text-align:center">${L.replaceWarn}</p>` : ''}
    ${S.sides.length ? `<button class="btn ghost" data-act="setup-cancel">${L.cancel}</button>` : ''}`;
}

function chips(cat: Category, cur: CategoryWinner, allowTie: boolean) {
  const L = t();
  const pop = (v: number | 'tie') => ui.picked && ui.picked[0] === cat && ui.picked[1] === v ? 'pop' : '';
  return `<div class="chips">${S.sides.map((_, i) => `<button class="chip ${cur === i ? 'on' : ''} ${pop(i)}" style="--c:${col(i)}" data-act="pick" data-cat="${cat}" data-v="${i}"><span class="check"></span>${esc(nameOf(i))}</button>`).join('')}
    ${allowTie ? `<button class="chip muted ${cur === 'tie' ? 'on' : ''} ${pop('tie')}" data-act="pick" data-cat="${cat}" data-v="tie"><span class="check"></span>${L.tie}</button>` : ''}</div>`;
}

function calcBlock() {
  const L = t(), calc = ui.calc!;
  const { prim, winner } = primiera(calc);
  const open = ui.calcCell;
  const cell = (i: number, si: number) => {
    const c = calc[i][si], on = open && open[0] === i && open[1] === si;
    return `<button class="pcell ${c ? c === '-' ? 'none' : '' : 'empty'} ${on ? 'on' : ''}" data-act="pcell" data-i="${i}" data-s="${si}" aria-label="${esc(nameOf(i))} – ${L.suit[SUITS[si]]}">
      ${spr(SUITS[si], 1)}<span>${c === '-' ? `<b>${L.noneShort}</b>` : c ? `<b>${L.card[c]}</b><small>${PRIM_PTS[c]}</small>` : `<b>${L.none}</b>`}</span></button>`;
  };
  const picker = (i: number, si: number) => {
    const owner = (c: PrimieraCell) => calc.findIndex((row, k) => k !== i && row[si] === c);
    return `<div class="picker" style="--c:${col(i)}">
      <p class="picker-title">${spr(SUITS[si], 1)}${esc(L.pickTitle(L.suit[SUITS[si]], nameOf(i)))}</p>
      <div class="picker-grid">${PRIM.map(([c, pts]) => {
        const o = owner(c), mine = calc[i][si] === c;
        return `<button class="pcard-opt ${mine ? 'on' : ''}" data-act="pcard" data-i="${i}" data-s="${si}" data-v="${c}" ${o >= 0 ? `disabled title="${esc(nameOf(o))}"` : ''}>
          <b>${L.card[c]}</b><small>${L.cardIt[c] || ''}</small><em>${pts}</em>${o >= 0 ? `<i style="--c:${col(o)}"></i>` : ''}</button>`;
      }).join('')}
        <button class="pcard-opt none ${calc[i][si] === '-' ? 'on' : ''}" data-act="pcard" data-i="${i}" data-s="${si}" data-v="-">${L.noCard}</button>
      </div></div>`;
  };
  return `<div class="prim">${S.sides.map((_, i) => `
    <div class="prim-side ${winner === i ? 'best' : ''}" style="--c:${col(i)}">
      <div class="prim-top">${sw(col(i))}<span class="rname">${esc(nameOf(i))}</span><span class="prim-flag">${prim[i].missing ? L.missingSuit : ''}</span><span class="prim-total">${prim[i].sum}</span></div>
      <div class="prim-grid">${SUITS.map((_su, si) => cell(i, si)).join('')}</div>
      ${open && open[0] === i ? picker(i, open[1]) : ''}
    </div>`).join('')}
    <p class="prim-key">${L.primKey}</p></div>`;
}

// Re bello and Napola: one side or nobody. Optional points, so they don't count towards "all scored".
function extraCat(key: 'reBello' | 'napola', title: string, sub: string, cards: Parameters<typeof hand>[0], cur: SideIndex | 'none' | null, body = '') {
  const L = t();
  const pop = (v: number | 'none') => ui.picked && ui.picked[0] === key && ui.picked[1] === v ? 'pop' : '';
  const chip = (v: number | 'none', label: string, style: string) =>
    `<button class="chip ${v === 'none' ? 'muted' : ''} ${cur === v ? 'on' : ''} ${pop(v)}" ${style} data-act="pick-extra" data-cat="${key}" data-v="${v}" aria-pressed="${cur === v}"><span class="check"></span>${esc(label)}</button>`;
  return `
    <section class="cat ${cur != null ? 'done' : ''}">
      <div class="cat-head"><div>${hand(cards, 'flat')}<div><h3>${title}</h3><span class="sub">${sub}</span></div></div></div>
      <div class="chips">${S.sides.map((_, i) => chip(i, nameOf(i), `style="--c:${col(i)}"`)).join('')}${chip('none', L.nobody, '')}</div>${body}
    </section>`;
}
const NAPOLA_RUN = ['A', '2', '3', '4', '5', '6', '7', 'F', 'C', 'R'];
function napolaRun(d: Round) {
  if (!d.napola || d.napola === 'none') return '';
  const L = t(), cards = d.napola.cards;
  return `<div class="row napola-run"><span class="rname">${L.napolaRun}<small>${NAPOLA_RUN.slice(0, cards).join('·')} = ${L.points(cards)}</small></span>
    <div class="stepper"><button data-act="napola-len" data-v="-1" aria-label="−" ${cards <= 3 ? 'disabled' : ''}>−</button><output>${cards}</output><button data-act="napola-len" data-v="1" aria-label="+" ${cards >= 10 ? 'disabled' : ''}>+</button></div></div>`;
}

function sheetView() {
  const L = t(), d = ui.draft!, n = S.sides.length;
  const roundNo = ui.editIndex != null ? ui.editIndex + 1 : S.rounds.length + 1;
  const pts = scoreRound(d, n);
  const all = matchTotals();
  const base = ui.editIndex != null ? all.map((v, i) => v - scoreRound(S.rounds[ui.editIndex!], n)[i]) : all;
  // a new round starts from what the cards show (saved points plus live scopas)
  const from = ui.editIndex != null ? base : liveTotals();
  const names: Record<Category, string> = { carte: 'Carte', denari: 'Denari', settebello: 'Settebello', primiera: 'Primiera' };
  const openN = CATS.filter(k => d[k] == null).length;
  ui.sheetWarns = sanity(d, ui.calc, n, S.teams).filter(w => !ui.dismissed.includes(w.key));
  const cat = (key: Category, sub: string, extra = '', tie = true, body = '') => `
    <section class="cat ${d[key] != null ? 'done' : ''}">
      <div class="cat-head"><div>${spr(CAT_ICON[key], 2)}<div><h3>${names[key]}</h3><span class="sub">${sub}</span></div></div>${extra}</div>
      ${chips(key, d[key], tie)}${body}
    </section>`;
  return `
  <div class="sheet-top" id="sheet-top"><div class="grabber" aria-hidden="true"></div>
  <div class="sheet-head"><h2>${ui.editIndex != null ? L.editRound(roundNo) : L.sheetTitle(roundNo)}</h2><button class="btn ghost" data-act="close-sheet">${L.close}</button></div></div>
  <div class="sheet-body ${ui.sheetEnter ? 'enter' : ''}" id="sheet-body">
    <section class="cat done scope-cat">
      <div class="cat-head"><div>${spr('broom', 2)}<div><h3>Scope</h3><span class="sub">${L.scopeSub}</span></div></div></div>
      <div class="rows">${S.sides.map((_, i) => `
        <div class="row">${sw(col(i))}<span class="rname">${esc(nameOf(i))}</span>
          <div class="stepper"><button data-act="scope" data-i="${i}" data-v="-1" aria-label="−">−</button><output class="${ui.stepIdx === i ? 'bump' : ''}">${d.scope[i]}</output><button data-act="scope" data-i="${i}" data-v="1" aria-label="+">+</button></div>
        </div>`).join('')}</div>
    </section>
    ${cat('carte', L.carteSub)}
    ${cat('denari', L.denariSub)}
    ${cat('settebello', L.settebelloSub, '', false)}
    ${cat('primiera', L.primieraSub, `<button class="link" data-act="calc">${ui.calc ? L.calcClose : L.calcOpen}</button>`, true, ui.calc ? calcBlock() : '')}
    ${S.reBello ? extraCat('reBello', 'Re bello', L.reBelloSub, [['R', 'denari']], d.reBello ?? null) : ''}
    ${S.napola ? extraCat('napola', 'Napola', L.napolaSub, [['A', 'denari'], ['2', 'denari'], ['3', 'denari']],
      d.napola && d.napola !== 'none' ? d.napola.side : d.napola ?? null, napolaRun(d)) : ''}
    ${ui.editIndex != null ? (ui.confirmDel
      ? `<div class="confirm"><span>${L.delSure}</span><button class="btn danger" data-act="del-yes">${L.yesDel}</button><button class="btn ghost" data-act="del-no">${L.cancel}</button></div>`
      : `<button class="btn ghost danger" data-act="del-round">${L.del}</button>`) : ''}
  </div>
  <div class="sheet-foot">
    <div class="warns" id="sheet-warns" role="status"></div>
    <div class="progress-row"><div class="progress" aria-hidden="true">${CATS.map((k, j) => `<i class="${d[k] != null ? 'done' : ''} ${d[k] != null && ui.lastDone && !ui.lastDone[j] ? 'new' : ''}"></i>`).join('')}</div><span class="${openN ? 'open' : 'ok'}">${openN ? L.stillOpen(openN) : L.allSet}</span></div>
    <div class="preview">${S.sides.map((_, i) => `<span class="${pts[i] ? 'up' : ''}" style="--c:${col(i)}">${sw(col(i))}<em>${esc(nameOf(i))}</em><span class="tot">${from[i]}</span><span class="arrow">→</span><b class="${ui.bumpPrev && pts[i] !== ui.bumpPrev[i] ? 'bump' : ''}">${base[i] + pts[i]}</b></span>`).join('')}</div>
    <button class="btn primary block" data-act="save-round">${ui.editIndex != null ? L.saveChanges : L.save}</button>
  </div>`;
}

// In the app a target=_blank link opens Safari; the page lives on the website, not in the bundle's origin.
const PRIVACY_URL = isApp ? 'https://jan-arn.github.io/scopa-tracker/privacy.html' : 'privacy.html';
function privacyBlock() {
  const L = t(), on = consent() === 'yes';
  const toggle = isAnalyticsAvailable() ? `<button class="chip opt ${on ? 'on' : ''}" role="switch" aria-checked="${on}" data-act="analytics-toggle"><span class="check"></span><span><b>${L.usageData}</b><small>${L.usageDataSub}</small></span></button>` : '';
  return `<section><h3>${L.privacy}</h3>${toggle}<p><a class="link" href="${PRIVACY_URL}#${S.lang}" target="_blank" rel="noopener">${L.privacyLink}</a></p></section>`;
}
function consentSheet() {
  const L = t();
  return `
  <div class="sheet-top" id="sheet-top"><div class="grabber" aria-hidden="true"></div>
  <div class="sheet-head"><h2>${L.consentTitle}</h2></div></div>
  <div class="sheet-body solo" id="sheet-body">
    ${L.consentLines.map(line => `<p class="hint">${line}</p>`).join('')}
    <div class="sheet-btns"><button class="btn" data-act="consent" data-v="no">${L.consentNo}</button><button class="btn primary" data-act="consent" data-v="yes">${L.consentYes}</button></div>
  </div>`;
}

/* ---------- render ---------- */
function render() {
  const L = t();
  document.documentElement.lang = S.lang;
  document.getElementById('lang')!.dataset.v = S.lang;
  document.getElementById('lang-de')!.classList.toggle('on', S.lang === 'de');
  document.getElementById('lang-en')!.classList.toggle('on', S.lang === 'en');
  document.getElementById('tabs')!.dataset.v = ui.tab;
  for (const tab of TABS) document.getElementById('tab-' + tab)!.classList.toggle('on', ui.tab === tab);
  document.getElementById('tab-game-l')!.textContent = L.game;
  document.getElementById('tab-history-l')!.textContent = L.historyTab;
  document.getElementById('tab-rules-l')!.textContent = L.rules;
  renderTheme(L);

  const key = ui.tab === 'rules' ? 'rules-' + S.lang : ui.tab === 'history' ? 'history' : ui.setup ? 'setup' : 'game';
  const view = document.getElementById('view')!;
  // views slide in from the side of the tab they belong to
  const tabOf = (k: string) => k.startsWith('rules') ? 2 : k === 'history' ? 1 : 0;
  const dir = tabOf(key) > tabOf(ui.viewKey) ? ' from-r' : tabOf(key) < tabOf(ui.viewKey) ? ' from-l' : '';
  const same = key === ui.viewKey, oldBox = same ? document.getElementById('live-warns') : null;
  view.className = 'stack' + (same ? '' : ' enter' + dir);
  view.innerHTML = ui.tab === 'rules' ? RULES[S.lang](privacyBlock()) : ui.tab === 'history' ? historyView(L, S.lang, H, ui.panel, ui.confirmAll) : ui.setup ? setupView() : gameView();
  syncWarns(adoptBox('live-warns', oldBox), liveWarns(), same);
  if (!same) { clearTimeout(ui.enterT); ui.enterT = window.setTimeout(() => { if (ui.viewKey === key) view.className = 'stack'; }, 900); }
  if (ui.grow) { expand(document.querySelector<HTMLElement>(ui.grow)); ui.grow = null; }
  ui.viewKey = key;
  ui.popIdx = -1;

  if (key === 'game') animateScores();
  syncWakeLock();
}

function animateScores(gain = true) {
  const cur = liveTotals();
  const prev = ui.shownTot && ui.shownTot.length === cur.length ? ui.shownTot : cur;
  ui.shownTot = cur;
  requestAnimationFrame(() => requestAnimationFrame(() => {
    cur.forEach((v, i) => {
      const bar = document.getElementById('bar-' + i);
      if (bar) bar.style.width = Math.min(100, v / S.target * 100) + '%';
      const el = document.getElementById('score-' + i);
      if (!el) return;
      if (v === prev[i]) { el.textContent = String(v); return; }
      if (gain && v > prev[i]) document.getElementById('pcard-' + i)?.classList.add('gain');
      const from = prev[i], t0 = performance.now(), dur = 450;
      el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump');
      const step = (now: number) => {
        const p = Math.min(1, (now - t0) / dur);
        el.textContent = String(Math.round(from + (v - from) * (1 - Math.pow(1 - p, 3))));
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }));
}

function renderSheet() {
  const panel = document.getElementById('sheet-panel')!;
  if (ui.askingConsent) { panel.innerHTML = consentSheet(); return; }
  if (ui.detail) {
    const m = H.matches.find(x => x.id === ui.detail);
    if (m) panel.innerHTML = matchSheet(t(), S.lang, m, ui.confirmDel);
    return;
  }
  const before = ui.lastPts;
  const prev = document.getElementById('sheet-body')?.scrollTop || 0;
  ui.bumpPrev = before;
  const oldBox = ui.sheetEnter ? null : document.getElementById('sheet-warns');
  panel.innerHTML = sheetView();
  syncWarns(adoptBox('sheet-warns', oldBox), ui.sheetWarns, !ui.sheetEnter);
  const body = document.getElementById('sheet-body')!;
  if (ui.grow) {
    const g = panel.querySelector<HTMLElement>(ui.grow), top = ui.grow === '.prim';
    expand(g);
    // the calculator scrolls its section to the top; a picker only as far as needed
    setTimeout(() => {
      if (!g?.isConnected) return;
      if (!top) { g.scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' }); return; }
      const y = body.scrollTop + g.closest('.cat')!.getBoundingClientRect().top - body.getBoundingClientRect().top - 8;
      body.scrollTo({ top: y, behavior: calm() ? 'auto' : 'smooth' });
    }, 330);
    ui.grow = null;
  }
  body.scrollTop = prev;
  ui.lastPts = scoreRound(ui.draft!, S.sides.length);
  ui.lastDone = CATS.map(k => ui.draft![k] != null);
  ui.picked = null; ui.stepIdx = -1; ui.sheetEnter = false; ui.bumpPrev = null;
}
function openSheet(draft: Round, editIndex: number | null) {
  ui.draft = draft; ui.detail = null; ui.editIndex = editIndex; ui.confirmDel = false; ui.calc = null; ui.calcCell = null; ui.sheetEnter = true; ui.lastPts = null; ui.lastDone = null;
  showSheet();
}
function openMatchSheet(id: string) {
  ui.detail = id; ui.draft = null; ui.confirmDel = false;
  showSheet();
}
// Asked once after the first win, once the round's undo toast is gone, so the sheet neither covers the win nor the undo.
function askConsentLater() {
  if (!isAnalyticsAvailable() || consent() !== null) return;
  setTimeout(() => {
    if (ui.draft || ui.detail || ui.askingConsent || consent() !== null) return;
    ui.askingConsent = true;
    showSheet();
  }, 5200);
}
function showSheet() {
  const sheet = document.getElementById('sheet')!;
  renderSheet();
  document.getElementById('sheet-body')!.scrollTop = 0;
  sheet.hidden = false;
  document.body.style.overflow = 'hidden';
  requestAnimationFrame(() => requestAnimationFrame(() => sheet.classList.add('open')));
}
function closeSheet(saved?: boolean) {
  const sheet = document.getElementById('sheet')!;
  // a new round closed without saving stays parked, so a stray tap on the backdrop loses nothing
  if (!saved && ui.editIndex == null && ui.draft && CATS.some(k => ui.draft![k] != null)) ui.parked = ui.draft;
  // closing the question without answering counts as no, so it is never asked twice
  if (ui.askingConsent) { ui.askingConsent = false; void setConsent(false); }
  ui.draft = null; ui.detail = null;
  const panel = document.getElementById('sheet-panel')!; panel.style.transform = ''; panel.classList.remove('dragging');
  sheet.classList.remove('open');
  document.body.style.overflow = '';
  setTimeout(() => { if (!ui.draft && !ui.detail && !ui.askingConsent) sheet.hidden = true; }, 380);
}

let toastTimer: number | undefined;
// Starting another match makes the last undo meaningless; restoring it would throw the new match away.
function dropUndo() { ui.undo = null; clearTimeout(toastTimer); document.getElementById('toast')!.classList.remove('show'); }
function toastHistoryUndo(msg: string, before: History) { ui.undo = { kind: 'history', history: before }; toast(msg, true); }
function toast(msg: string, withUndo: boolean) {
  const el = document.getElementById('toast')!, btn = document.getElementById('toast-btn')!;
  document.getElementById('toast-msg')!.textContent = msg;
  btn.hidden = !withUndo; btn.textContent = t().undoBtn;
  if (!withUndo) ui.undo = null;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => { el.classList.remove('show'); ui.undo = null; }, withUndo ? 5000 : 2200);
}

function confetti() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const box = document.createElement('div');
  box.className = 'confetti';
  box.innerHTML = Array.from({ length: 48 }, (_, k) => `<i style="left:${Math.random() * 100}%;--c:var(--s${k % 4 + 1});--d:${1.6 + Math.random() * 1.4}s;--delay:${Math.random() * .5}s;--dx:${(Math.random() - .5) * 120}px;--r:${(Math.random() - .5) * 720}deg"></i>`).join('');
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 3800);
}

function scopaFx(i: number) {
  const card = document.getElementById('pcard-' + i);
  if (!card) return;
  const btn = card.querySelector('.addscopa');
  card.classList.remove('flash'); btn?.classList.remove('sweep');
  void card.offsetWidth;
  card.classList.add('flash'); btn?.classList.add('sweep');
  const f = document.createElement('span');
  f.className = 'floater'; f.textContent = '+1';
  card.appendChild(f);
  setTimeout(() => f.remove(), 900);
}

/* keep the screen on while a game is on the table */
function syncWakeLock() { keepAwake(ui.tab === 'game' && !ui.setup && S.sides.length > 0 && document.visibilityState === 'visible'); }
document.addEventListener('visibilitychange', syncWakeLock);

/* ---------- events ---------- */
// tapping anywhere else closes the theme menu (pointerdown: iOS sends no click for taps on plain areas)
document.addEventListener('pointerdown', e => { if (isThemeMenuOpen() && !(e.target as Element).closest('#themer')) setThemeMenu(false); });
document.addEventListener('click', e => {
  const el = (e.target as Element).closest<HTMLElement>('[data-act]');
  if (!el) return;
  const act = el.dataset.act, v = el.dataset.v!, i = +el.dataset.i!;
  const d = ui.draft!, L = t();
  switch (act) {
    case 'lang': S.lang = v as MatchState['lang']; persist(); render(); if (ui.draft || ui.detail || ui.askingConsent) renderSheet(); return;
    case 'theme-menu': setThemeMenu(!isThemeMenuOpen()); return;
    case 'theme': setTheme(v, L); return;
    case 'tab': if (ui.tab === v) return; ui.tab = v as Ui['tab']; if (v !== 'game') track(featureUsed(v as 'rules' | 'history')); render(); window.scrollTo(0, 0); return;
    case 'scopa': S.live[i] = (S.live[i] || 0) + 1; ui.popIdx = i; persist(); haptic('tap'); patchLive(i); scopaFx(i); return;
    case 'unscopa': S.live[i] = Math.max(0, (S.live[i] || 0) - 1); persist(); haptic('tap'); patchLive(i); return;
    case 'new-game': {
      const preset = PRESET_TARGETS.includes(S.target);
      ui.setup = { ...blankSetup(), sides: S.sides.map(s => ({ ...s })), target: preset ? S.target : 'custom', customTarget: preset ? '' : String(S.target), reBello: !!S.reBello, napola: !!S.napola };
      ui.tab = 'game'; render(); window.scrollTo(0, 0); return;
    }
    case 'rematch': {
      // without history (the web for now) Rematch is the plain restart it always was, plus the next dealer
      if (historyEnabled) { const next = startRematch(H, S, Date.now(), newId); setHistory(next.history); S = next.state; }
      else S = { ...S, rounds: [], live: S.sides.map(() => 0), dealer: nextDealer(S.dealer ?? 0, S.sides.length), startedAt: Date.now() };
      track(matchStarted(S));
      dropUndo(); ui.dismissed = []; ui.parked = null; ui.shownTot = null; persist(); render(); window.scrollTo(0, 0); return;
    }
    case 'dealer': {
      const n = S.sides.length;
      // the dealer of round k is (first + k) mod n, so pick the first dealer that makes the tapped side deal now
      S.dealer = ((i - S.rounds.length) % n + n) % n; persist(); haptic('tap'); render(); return;
    }
    case 'setup-add': {
      const setup = ui.setup!, used = setup.sides.map(s => s.color);
      let c = 0; while (used.includes(c) && c < COLORS - 1) c++;
      setup.sides.push({ name: '', color: c }); ui.grow = `#setup-row-${setup.sides.length - 1}`; render();
      document.getElementById(`setup-name-${setup.sides.length - 1}`)?.focus();
      return;
    }
    case 'setup-remove': {
      const side = ui.setup!.sides[i], row = document.getElementById('setup-row-' + i);
      if (!side || row?.dataset.leaving || ui.setup!.sides.length - document.querySelectorAll('.setup-row[data-leaving]').length <= 2) return;
      collapse(row, () => {
        const setup = ui.setup;
        if (!setup) return;
        const at = setup.sides.indexOf(side);
        setup.sides = setup.sides.filter(x => x !== side);
        if (at >= 0 && setup.dealer >= at) setup.dealer = setup.dealer === at ? 0 : setup.dealer - 1;
        render();
      });
      return;
    }
    case 'setup-color': ui.setup!.sides[i].color = (ui.setup!.sides[i].color + 1) % COLORS; render(); return;
    case 'setup-teams': ui.setup!.teams = !ui.setup!.teams; render(); return;
    case 'setup-target': {
      const setup = ui.setup!;
      if (v !== 'custom') { setup.target = +v; render(); return; }
      if (setup.target !== 'custom') { setup.customTarget = ''; setup.target = 'custom'; ui.grow = '#custom-target'; }
      render(); document.getElementById('setup-target-custom')?.focus(); return;
    }
    case 'setup-dealer': ui.setup!.dealer = i; render(); return;
    case 'setup-rebello': ui.setup!.reBello = !ui.setup!.reBello; render(); return;
    case 'setup-napola': ui.setup!.napola = !ui.setup!.napola; render(); return;
    case 'setup-fill': {
      const setup = ui.setup!, empty = setup.sides.findIndex(s => !s.name.trim());
      if (empty >= 0) setup.sides[empty].name = v;
      else if (setup.sides.length < 8) {
        const used = setup.sides.map(s => s.color);
        let c = 0; while (used.includes(c) && c < COLORS - 1) c++;
        setup.sides.push({ name: v, color: c }); ui.grow = `#setup-row-${setup.sides.length - 1}`;
      }
      haptic('tap'); render(); return;
    }
    case 'setup-cancel': ui.setup = null; render(); return;
    case 'setup-start': {
      const setup = ui.setup!;
      const target = setup.target === 'custom' ? Number(setup.customTarget) : setup.target;
      if (!isValidTarget(target)) {
        document.getElementById('target-hint')?.classList.add('bad');
        document.getElementById('setup-target-custom')?.focus();
        return;
      }
      const old = S, abandoned = old.sides.length > 0 && (old.rounds.length > 0 || old.live.some(Boolean)) && winnerOf(matchTotals()) == null;
      S = { lang: S.lang, target, teams: !!setup.teams, reBello: setup.reBello, napola: setup.napola, dealer: Math.min(setup.dealer, setup.sides.length - 1),
        sides: setup.sides.map((s, k) => ({ name: s.name.trim() || L.namePh(k + 1, setup.teams), color: s.color })), rounds: [], live: setup.sides.map(() => 0),
        seriesId: null, startedAt: Date.now() };
      if (abandoned) track(matchFinished(old, 'abandoned', Date.now()));
      track(matchStarted(S));
      dropUndo(); ui.setup = null; ui.dismissed = []; ui.parked = null; ui.shownTot = null; persist(); render(); window.scrollTo(0, 0); return;
    }
    case 'open-round': openSheet(ui.parked ? { ...ui.parked, scope: S.live.slice() } : blankRound(S.sides.length, S.live), null); return;
    case 'edit-round': openSheet(JSON.parse(JSON.stringify(S.rounds[i])), i); return;
    case 'close-sheet': closeSheet(); return;
    case 'scope': d.scope[i] = Math.max(0, d.scope[i] + +v); ui.stepIdx = i; renderSheet(); return;
    case 'pick': {
      const val = v === 'tie' ? 'tie' : +v, cat = el.dataset.cat as Category, picks = d as Record<Category, CategoryWinner>;
      picks[cat] = picks[cat] === val ? null : val; ui.picked = [cat, val]; renderSheet(); return;
    }
    case 'pick-extra': {
      const val = v === 'none' ? 'none' : +v, cat = el.dataset.cat;
      ui.picked = [cat!, val];
      if (cat === 'reBello') d.reBello = d.reBello === val ? null : val;
      else {
        const cur = d.napola, curSide = cur && cur !== 'none' ? cur.side : cur;
        if (curSide === val) d.napola = null;
        else if (val === 'none') d.napola = 'none';
        else { if (!cur || cur === 'none') ui.grow = '.napola-run'; d.napola = { side: val, cards: cur && cur !== 'none' ? cur.cards : 3 }; }
      }
      renderSheet(); return;
    }
    case 'napola-len': {
      if (d.napola && d.napola !== 'none') d.napola = { ...d.napola, cards: Math.min(10, Math.max(3, d.napola.cards + +v)) };
      renderSheet(); return;
    }
    case 'calc':
      if (ui.calc) { collapse(document.querySelector<HTMLElement>('.prim'), () => { if (!ui.draft) return; ui.calc = null; ui.calcCell = null; renderSheet(); }); return; }
      track(featureUsed('primiera_calculator'));
      ui.calc = S.sides.map(() => ['', '', '', '']); ui.calcCell = [0, 0]; ui.grow = '.prim'; renderSheet(); return;
    case 'pcell': {
      const si = +el.dataset.s!, cur = ui.calcCell;
      if (cur && cur[0] === i && cur[1] === si) { collapse(document.querySelector<HTMLElement>('.picker'), () => { if (!ui.draft) return; ui.calcCell = null; renderSheet(); }); return; }
      ui.calcCell = [i, si]; if (!cur || cur[0] !== i) ui.grow = '.picker'; renderSheet(); return;
    }
    case 'pcard': {
      const si = +el.dataset.s!, calc = ui.calc!;
      calc[i][si] = v as PrimieraCell;
      // the best coin being the 7 means this side holds the settebello
      if (si === 0 && v === '7' && d.settebello == null) { d.settebello = i; ui.picked = ['settebello', i]; }
      const next = calc[i].findIndex((c, k) => k > si && !c);
      ui.calcCell = next >= 0 ? [i, next] : (i + 1 < S.sides.length && calc[i + 1].some(c => !c) ? [i + 1, calc[i + 1].findIndex(c => !c)] : null);
      if (ui.calcCell && ui.calcCell[0] !== i) ui.grow = '.picker';
      const { winner } = primiera(calc);
      if (winner != null) { d.primiera = winner; ui.picked = ['primiera', winner]; }
      renderSheet(); return;
    }
    case 'save-round': {
      const before = JSON.stringify(S);
      const wasOver = winnerOf(matchTotals()) != null;
      const no = ui.editIndex != null ? ui.editIndex + 1 : S.rounds.length + 1;
      if (ui.editIndex != null) S.rounds[ui.editIndex] = d;
      else { S.rounds.push(d); S.live = S.sides.map(() => 0); ui.dismissed = []; ui.parked = null; }
      persist(); syncHistory(); closeSheet(true); render();
      ui.undo = { kind: 'match', state: before }; toast(L.saved(no), true);
      const isWon = !wasOver && winnerOf(matchTotals()) != null;
      haptic(isWon ? 'win' : 'save');
      if (isWon) { window.scrollTo({ top: 0, behavior: 'smooth' }); confetti(); track(matchFinished(S, 'won', Date.now())); askConsentLater(); }
      return;
    }
    case 'toast-undo': {
      const undo = ui.undo;
      if (!undo) return;
      ui.undo = null;
      if (undo.kind === 'match') { S = JSON.parse(undo.state); persist(); syncHistory(); }
      else { setHistory(undo.history); ui.panel = null; ui.confirmAll = false; }
      render(); toast(L.undone, false); return;
    }
    case 'warn-x': {
      ui.dismissed.push(v);
      const box = el.closest<HTMLElement>('.warns')!;
      syncWarns(box, box.id === 'sheet-warns' ? ui.sheetWarns.filter(w => w.key !== v) : liveWarns());
      if (box.id === 'sheet-warns') ui.sheetWarns = ui.sheetWarns.filter(w => w.key !== v);
      return;
    }
    case 'del-round': ui.confirmDel = true; renderSheet(); return;
    case 'del-no': ui.confirmDel = false; renderSheet(); return;
    case 'del-yes': { const before = JSON.stringify(S); S.rounds.splice(ui.editIndex!, 1); persist(); syncHistory(); closeSheet(true); render(); ui.undo = { kind: 'match', state: before }; toast(L.deleted, true); return; }
    case 'hist-open': openMatchSheet(v); return;
    case 'hist-del': ui.confirmDel = true; renderSheet(); return;
    case 'hist-del-no': ui.confirmDel = false; renderSheet(); return;
    case 'hist-del-yes': { const before = H; setHistory(deleteMatch(H, ui.detail!)); closeSheet(true); render(); toastHistoryUndo(L.matchDeleted, before); return; }
    case 'hist-del-all': ui.confirmAll = true; render(); return;
    case 'hist-del-all-no': ui.confirmAll = false; render(); return;
    case 'hist-del-all-yes': { const before = H; setHistory(deleteAll()); ui.confirmAll = false; ui.panel = null; render(); toastHistoryUndo(L.allDeleted, before); return; }
    case 'h2h-pick': ui.panel = ui.panel?.key === v ? null : { key: v, mode: 'stats' }; if (ui.panel) track(featureUsed('head_to_head')); render(); return;
    case 'consent': ui.askingConsent = false; closeSheet(true); void setConsent(v === 'yes'); return;
    case 'analytics-toggle': setConsent(consent() !== 'yes').then(render); return;
    case 'h2h-merge': ui.panel = { key: ui.panel!.key, mode: 'merge' }; render(); return;
    case 'h2h-del': ui.panel = { key: ui.panel!.key, mode: 'delete' }; render(); return;
    case 'h2h-back': ui.panel = { key: ui.panel!.key, mode: 'stats' }; render(); return;
    case 'h2h-merge-into': {
      const into = players(H).find(p => p.key === v);
      if (!into) return;
      const before = H; setHistory(mergePlayers(H, ui.panel!.key, into.name)); ui.panel = { key: into.key, mode: 'stats' }; render(); toastHistoryUndo(L.merged, before); return;
    }
    case 'h2h-del-yes': { const before = H; setHistory(deletePlayer(H, ui.panel!.key)); ui.panel = null; render(); toastHistoryUndo(L.playerDeleted, before); return; }
  }
});

// drag the sheet down by its top bar to close it
{
  const panel = document.getElementById('sheet-panel')!;
  let y0: number | null = null, dy = 0, t0 = 0;
  panel.addEventListener('touchstart', e => {
    const target = e.target as Element;
    if (!target.closest('#sheet-top') || target.closest('button')) return;
    y0 = e.touches[0].clientY; dy = 0; t0 = performance.now(); panel.classList.add('dragging');
  }, { passive: true });
  panel.addEventListener('touchmove', e => {
    if (y0 == null) return;
    dy = Math.max(0, e.touches[0].clientY - y0);
    panel.style.transform = `translateY(${dy}px)`;
  }, { passive: true });
  const end = () => {
    if (y0 == null) return;
    const fast = dy / (performance.now() - t0) > .5;
    y0 = null; panel.classList.remove('dragging');
    if (dy > 110 || (fast && dy > 30)) closeSheet(); else panel.style.transform = '';
  };
  panel.addEventListener('touchend', end); panel.addEventListener('touchcancel', end);
}

document.addEventListener('keydown', e => {
  const target = e.target as HTMLElement;
  if ((e.key === 'Enter' || e.key === ' ') && target.matches('tr[data-act]')) { e.preventDefault(); target.click(); }
  if (e.key === 'Escape' && isThemeMenuOpen()) setThemeMenu(false);
  if (e.key === 'Escape' && (ui.draft || ui.detail || ui.askingConsent)) closeSheet();
  if (e.key === 'Enter' && target.dataset.in === 'setup-name') {
    e.preventDefault();
    const next = document.getElementById(`setup-name-${+target.dataset.i! + 1}`);
    next ? next.focus() : target.blur();
  }
});

document.addEventListener('input', e => {
  const el = e.target as HTMLInputElement;
  if (el.dataset.in === 'setup-name') {
    const k = +el.dataset.i!;
    ui.setup!.sides[k].name = el.value;
    // the first-dealer chips show the names, and typing doesn't re-render the view
    const label = document.querySelector(`#setup-dealer-${k} .dname`);
    if (label) label.textContent = el.value.trim() || t().namePh(k + 1, ui.setup!.teams);
  }
  if (el.dataset.in === 'setup-target') { ui.setup!.customTarget = el.value; document.getElementById('target-hint')?.classList.remove('bad'); }
});

document.getElementById('tab-game-i')!.innerHTML = spr('tabGame', 1);
document.getElementById('tab-rules-i')!.innerHTML = spr('tabRules', 1);
document.getElementById('tab-history-i')!.innerHTML = spr('tabHistory', 1);
if (historyEnabled) { document.getElementById('tab-history')!.hidden = false; document.getElementById('tabs')!.classList.add('three'); }
// show the page once the font is in, or after 400 ms at the latest
const bootWaits: Promise<unknown>[] = [new Promise(r => setTimeout(r, 400))];
if (document.fonts) bootWaits.unshift(document.fonts.load('700 16px "Instrument Sans Variable"'));
Promise.race(bootWaits).finally(() => { render(); document.documentElement.classList.remove('boot'); });
track(appOpened(S.lang, currentTheme(), isApp));

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  // Reload once when a new version takes over, and look for one whenever the app comes back to the foreground.
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController) location.reload(); });
  navigator.serviceWorker.register('sw.js').then(reg => {
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
  }).catch(() => {});
}
