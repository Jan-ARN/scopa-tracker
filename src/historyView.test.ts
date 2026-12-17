import { expect, it } from 'vitest';
import type { FinishedMatch, History } from './core/types';
import { historyView, matchSheet } from './historyView';
import { T } from './i18n';

const hostile = '<img src=x onerror=alert(1)>';
const m: FinishedMatch = {
  id: 'a"b', startedAt: 1, finishedAt: Date.UTC(2026, 11, 16, 20), teams: false, winner: 1, seriesId: 's',
  sides: [{ name: 'Luca', color: 0 }, { name: hostile, color: 1 }], rules: { target: 11, reBello: true, napola: false },
  rounds: [{ scope: [0, 7], carte: 1, denari: 1, settebello: 1, primiera: 1 }],
};
const h: History = { version: 1, matches: [m] };

it('a hostile name shows as text in the list, head-to-head, merge picker, delete prompt and match sheet', () => {
  const html = [
    historyView(T.en, 'en', h, null, false),
    historyView(T.en, 'en', h, { key: 'luca', mode: 'stats' }, false),
    historyView(T.en, 'en', h, { key: 'luca', mode: 'merge' }, false),
    historyView(T.en, 'en', h, { key: hostile, mode: 'delete' }, false),
    matchSheet(T.en, 'en', m, true),
  ].join('');
  expect(html).not.toContain('<img');
  expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
  expect(html).toContain('data-v="a&quot;b"');
});

it('each match row reads as one sentence: date, scores, winner', () => {
  const html = historyView(T.de, 'de', h, null, false);
  expect(html).toContain('aria-label="16. Dez., Luca 0, &lt;img src=x onerror=alert(1)&gt; 11, &lt;img src=x onerror=alert(1)&gt; gewinnt, Serie 1"');
});

it('head-to-head shows wins as "A x : y B"', () => {
  const html = historyView(T.en, 'en', h, { key: 'luca', mode: 'stats' }, false).replace(/\s+/g, ' ');
  expect(html).toMatch(/Luca<\/span> <b>0 : 1<\/b><span class="h2h-b ahead">&lt;img/);
});

it('with no matches it shows the empty state instead of a list', () => {
  const html = historyView(T.en, 'en', { version: 1, matches: [] }, null, false);
  expect(html).toContain(T.en.emptyTitle);
  expect(html).not.toContain('mlist');
});
