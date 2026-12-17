import { headToHead, opponents, playerKey, recentNames } from './core/history';
import { scoreRound, totals } from './core/scoring';
import type { FinishedMatch, History, Lang } from './core/types';
import { esc } from './escape';
import type { Strings } from './i18n';
import { hand, spr } from './sprites';

/** The player picked in head-to-head, and what the panel under it shows. */
export interface PlayerPanel { key: string; mode: 'stats' | 'merge' | 'delete' }

const COLORS = 8;
const col = (m: FinishedMatch, i: number) => `var(--s${m.sides[i].color % COLORS + 1})`;
const sw = (c: string) => `<span class="swatch" style="--c:${c}"></span>`;
const sideName = (L: Strings, m: FinishedMatch, i: number) => m.sides[i].name.trim() || L.namePh(i + 1, m.teams);

export function matchDate(lang: Lang, at: number): string {
  const d = new Date(at), thisYear = d.getFullYear() === new Date().getFullYear();
  return new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'short', ...(thisYear ? {} : { year: 'numeric' }) }).format(d);
}
const matchTime = (lang: Lang, at: number) => new Intl.DateTimeFormat(lang, { hour: '2-digit', minute: '2-digit' }).format(new Date(at));

/** Everyone in history, most recently played first, each under their latest spelling. */
export const players = (h: History) => recentNames(h, Infinity).map(name => ({ key: playerKey(name), name }));

/** Position of a match within its series, counted by finish time. */
const seriesGameNo = (h: History, m: FinishedMatch) =>
  h.matches.filter(x => x.seriesId === m.seriesId && x.finishedAt <= m.finishedAt).length;

function matchRow(L: Strings, lang: Lang, h: History, m: FinishedMatch): string {
  const tot = totals(m.rounds, m.sides.length), date = matchDate(lang, m.finishedAt);
  const label = [date, ...m.sides.map((_, i) => `${sideName(L, m, i)} ${tot[i]}`), L.winsShort(sideName(L, m, m.winner)),
    ...(m.seriesId ? [`${L.seriesBadge} ${seriesGameNo(h, m)}`] : [])].join(', ');
  return `<li><button class="mrow" data-act="hist-open" data-v="${esc(m.id)}" aria-label="${esc(label)}">
    <span class="mrow-top"><span class="eyebrow">${esc(date)} · ${esc(matchTime(lang, m.finishedAt))}</span>${m.seriesId ? `<span class="badge">${L.seriesBadge} · ${seriesGameNo(h, m)}</span>` : ''}</span>
    <span class="mrow-sides">${m.sides.map((_, i) => `<span class="ms ${i === m.winner ? 'won' : ''}" style="--c:${col(m, i)}">${sw(col(m, i))}<em>${esc(sideName(L, m, i))}</em><b>${tot[i]}</b>${i === m.winner ? spr('crown', 1) : ''}</span>`).join('')}</span>
    <span class="chev" aria-hidden="true">›</span>
  </button></li>`;
}

function playerPanel(L: Strings, h: History, panel: PlayerPanel, all: { key: string; name: string }[]): string {
  const me = all.find(p => p.key === panel.key);
  if (!me) return '';
  if (panel.mode === 'merge') {
    const others = all.filter(p => p.key !== me.key);
    return `<div class="h2h-card">
      <p class="h2h-q">${esc(L.mergeHint(me.name))}</p>
      <div class="chips">${others.map(p => `<button class="chip" data-act="h2h-merge-into" data-v="${esc(p.key)}">${esc(p.name)}</button>`).join('')}</div>
      <button class="btn ghost" data-act="h2h-back">${L.cancel}</button></div>`;
  }
  if (panel.mode === 'delete') {
    return `<div class="h2h-card"><div class="confirm"><span>${esc(L.delPlayerSure(me.name))}</span>
      <button class="btn danger" data-act="h2h-del-yes">${L.yesDel}</button><button class="btn ghost" data-act="h2h-back">${L.cancel}</button></div></div>`;
  }
  const opps = opponents(h, me.key);
  const rows = opps.map(o => {
    const r = headToHead(h, me.key, o.key);
    return `<li class="h2h-row"><span class="h2h-a ${r.winsA > r.winsB ? 'ahead' : ''}">${esc(me.name)}</span>
      <b>${r.winsA} : ${r.winsB}</b><span class="h2h-b ${r.winsB > r.winsA ? 'ahead' : ''}">${esc(o.name)}</span>
      <small>${L.gamesN(r.games)}${r.other ? ` · ${L.othersWon(r.other)}` : ''}</small></li>`;
  }).join('');
  return `<div class="h2h-card">
    ${opps.length ? `<ul class="h2h-list">${rows}</ul>` : `<p class="hint">${L.noOpponents}</p>`}
    <div class="row-btns">${all.length > 1 ? `<button class="btn" data-act="h2h-merge">${L.mergeInto}</button>` : ''}<button class="btn ghost danger" data-act="h2h-del">${L.delPlayer}</button></div>
  </div>`;
}

export function historyView(L: Strings, lang: Lang, h: History, panel: PlayerPanel | null, confirmAll: boolean): string {
  if (!h.matches.length) {
    return `<div class="hero"><h2>${L.historyTab}</h2></div>
      <div class="empty">${hand()}<h3>${L.emptyTitle}</h3><p>${L.emptyText}</p></div>`;
  }
  const all = players(h);
  const list = [...h.matches].sort((a, b) => b.finishedAt - a.finishedAt);
  return `<div class="hero"><h2>${L.historyTab}</h2></div>
    <div class="field">
      <span class="eyebrow">${L.h2h}</span>
      <div class="chips">${all.map(p => `<button class="chip ${panel?.key === p.key ? 'on' : ''}" data-act="h2h-pick" data-v="${esc(p.key)}" aria-pressed="${panel?.key === p.key}"><span class="check"></span>${esc(p.name)}</button>`).join('')}</div>
      ${panel ? playerPanel(L, h, panel, all) : `<p class="hint">${L.h2hHint}</p>`}
    </div>
    <div class="field">
      <span class="eyebrow">${L.matches}</span>
      <ul class="mlist">${list.map(m => matchRow(L, lang, h, m)).join('')}</ul>
    </div>
    ${confirmAll
      ? `<div class="confirm"><span>${L.delAllSure}</span><button class="btn danger" data-act="hist-del-all-yes">${L.yesDel}</button><button class="btn ghost" data-act="hist-del-all-no">${L.cancel}</button></div>`
      : `<button class="btn ghost danger" data-act="hist-del-all">${L.delAll}</button>`}`;
}

/** The sheet for one finished match: who won, the rules, every round, and delete. */
export function matchSheet(L: Strings, lang: Lang, m: FinishedMatch, confirmDelete: boolean): string {
  const n = m.sides.length, tot = totals(m.rounds, n);
  const rules = [L.playTo(m.rules.target), ...(m.rules.reBello ? ['Re bello'] : []), ...(m.rules.napola ? ['Napola'] : [])].join(' · ');
  return `
  <div class="sheet-top" id="sheet-top"><div class="grabber" aria-hidden="true"></div>
  <div class="sheet-head"><h2>${esc(matchDate(lang, m.finishedAt))}</h2><button class="btn ghost" data-act="close-sheet">${L.close}</button></div></div>
  <div class="sheet-body solo" id="sheet-body">
    <div class="note" style="--c:${col(m, m.winner)}">${spr('crown', 1)}<p><b>${esc(L.wins(sideName(L, m, m.winner)))}</b> ${L.finalScore} ${tot.join(' : ')}<br><span class="hint">${rules}</span></p></div>
    <div class="hist static"><table>
      <thead><tr><th>#</th>${m.sides.map((_, i) => `<th><span>${sw(col(m, i))}${esc(sideName(L, m, i))}</span></th>`).join('')}</tr></thead>
      <tbody>${m.rounds.map((r, ri) => `<tr><td>${ri + 1}</td>${scoreRound(r, n).map(v => `<td class="${v ? '' : 'zero'}">${v ? '+' + v : '0'}</td>`).join('')}</tr>`).join('')}</tbody>
      <tfoot><tr><td>${L.total}</td>${tot.map(v => `<td>${v}</td>`).join('')}</tr></tfoot>
    </table></div>
    ${confirmDelete
      ? `<div class="confirm"><span>${L.delMatchSure}</span><button class="btn danger" data-act="hist-del-yes">${L.yesDel}</button><button class="btn ghost" data-act="hist-del-no">${L.cancel}</button></div>`
      : `<button class="btn ghost danger" data-act="hist-del">${L.delMatch}</button>`}
  </div>`;
}
