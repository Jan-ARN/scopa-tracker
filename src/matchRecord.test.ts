import { describe, expect, it } from 'vitest';
import { emptyHistory, parseHistory } from './core/history';
import { seriesStatus } from './core/series';
import type { Round } from './core/types';
import { type LinkedMatch, startRematch, syncFinishedMatch } from './matchRecord';

// side 0 takes every category and `scopas` scopas: 4 + scopas points
const sweep = (scopas: number, n = 2): Round => ({ scope: [scopas, ...Array(n - 1).fill(0)], carte: 0, denari: 0, settebello: 0, primiera: 0 });
const lost = (n = 2): Round => ({ scope: Array(n).fill(0), carte: 1, denari: 1, settebello: 1, primiera: 1 });

const match = (rounds: Round[], extra: Partial<LinkedMatch> = {}): LinkedMatch => ({
  lang: 'de', target: 11, sides: [{ name: 'Luca', color: 0 }, { name: '<img src=x onerror=alert(1)>', color: 1 }],
  rounds, live: [0, 0], startedAt: 1000, ...extra,
});

let ids = 0;
const newId = () => `id-${++ids}`;

describe('syncFinishedMatch', () => {
  it('stores a won match with its winner, rules and rounds, and the stored file parses back', () => {
    const h = syncFinishedMatch(emptyHistory(), match([sweep(3), sweep(3)], { reBello: true }), 5000, newId);
    expect(h.matches).toHaveLength(1);
    expect(h.matches[0]).toMatchObject({ startedAt: 1000, finishedAt: 5000, winner: 0, teams: false, seriesId: null,
      rules: { target: 11, reBello: true, napola: false } });
    expect(parseHistory(JSON.stringify(h))).toEqual({ ok: true, history: h });
  });

  it('a running match leaves history alone', () => {
    const h = emptyHistory();
    expect(syncFinishedMatch(h, match([sweep(3)]), 5000, newId)).toBe(h);
  });

  it('undoing the winning round removes the match again', () => {
    const won = syncFinishedMatch(emptyHistory(), match([sweep(3), sweep(3)]), 5000, newId);
    expect(syncFinishedMatch(won, match([sweep(3)]), 6000, newId).matches).toEqual([]);
  });

  it('editing a round of a won match updates the one stored copy, keeping its id and finish time', () => {
    const first = syncFinishedMatch(emptyHistory(), match([sweep(3), sweep(3)]), 5000, newId);
    const edited = syncFinishedMatch(first, match([sweep(3), sweep(3), lost(), lost(), lost()]), 9000, newId);
    expect(edited.matches).toHaveLength(1);
    expect(edited.matches[0]).toMatchObject({ id: first.matches[0].id, finishedAt: 5000 });
    expect(edited.matches[0].rounds).toHaveLength(5);
  });

  it('only touches the match it belongs to', () => {
    const other = syncFinishedMatch(emptyHistory(), match([sweep(7)], { startedAt: 1 }), 2, newId);
    const both = syncFinishedMatch(other, match([sweep(7)]), 5000, newId);
    expect(both.matches.map(m => m.startedAt)).toEqual([1, 1000]);
    expect(syncFinishedMatch(both, match([]), 6000, newId).matches.map(m => m.startedAt)).toEqual([1]);
  });

  it('older saves without teams, rules or dealer still store a valid record', () => {
    const legacy = { lang: 'en', target: 16, sides: [{ name: 'A', color: 0 }, { name: 'B', color: 1 }], rounds: [sweep(12)], live: [0, 0], startedAt: 7 } as LinkedMatch;
    const h = syncFinishedMatch(emptyHistory(), legacy, 8, newId);
    expect(parseHistory(JSON.stringify(h)).ok).toBe(true);
  });
});

describe('startRematch', () => {
  it('after a single game: same sides and rules, next dealer, and the finished game becomes game 1 of a new series', () => {
    const s = match([sweep(7)], { dealer: 1, napola: true });
    const h = syncFinishedMatch(emptyHistory(), s, 5000, newId);
    const { state, history } = startRematch(h, s, 6000, newId);
    expect(state).toMatchObject({ sides: s.sides, target: 11, napola: true, rounds: [], live: [0, 0], dealer: 0, startedAt: 6000 });
    expect(state.seriesId).toBeTruthy();
    expect(history.matches[0].seriesId).toBe(state.seriesId);
    expect(seriesStatus(history, state.seriesId!, state.sides)).toMatchObject({ wins: [1, 0], game: 2, isBella: false });
  });

  it('plays la bella at 1–1 and starts a fresh series once someone has two wins', () => {
    let s = match([sweep(7)]);
    let h = syncFinishedMatch(emptyHistory(), s, 1, newId);
    ({ state: s, history: h } = startRematch(h, s, 2, newId));
    const series = s.seriesId!;
    s = { ...s, rounds: [{ ...lost(), scope: [0, 7] }] };
    h = syncFinishedMatch(h, s, 3, newId);
    ({ state: s, history: h } = startRematch(h, s, 4, newId));
    expect(s.seriesId).toBe(series);
    expect(seriesStatus(h, series, s.sides)).toMatchObject({ wins: [1, 1], game: 3, isBella: true });
    s = { ...s, rounds: [sweep(7)] };
    h = syncFinishedMatch(h, s, 5, newId);
    expect(seriesStatus(h, series, s.sides)).toMatchObject({ wins: [2, 1], winner: 0 });
    const next = startRematch(h, s, 6, newId);
    expect(next.state.seriesId).not.toBe(series);
    expect(next.history.matches.filter(m => m.seriesId === series)).toHaveLength(3);
  });
});
