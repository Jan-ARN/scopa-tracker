import { describe, expect, it } from 'vitest';
import { seriesStatus } from './series';
import type { FinishedMatch, History } from './types';

let seq = 0;
const game = (names: string[], winner: number, seriesId: string | null = 's'): FinishedMatch => {
  seq++;
  return {
    id: `g${seq}`, startedAt: seq * 1000, finishedAt: seq * 1000 + 500,
    sides: names.map((name, color) => ({ name, color })), teams: false,
    rules: { target: 11, reBello: false, napola: false }, rounds: [], winner, seriesId,
  };
};
const hist = (...matches: FinishedMatch[]): History => ({ version: 1, matches });
const sides = (...names: string[]) => names.map((name, color) => ({ name, color }));

describe('seriesStatus', () => {
  it('after one game: 1–0, game 2, no bella yet', () => {
    expect(seriesStatus(hist(game(['Luca', 'Sara'], 0)), 's')).toEqual({ wins: [1, 0], game: 2, isBella: false, winner: null });
  });

  it('at 1–1 the third game is la bella', () => {
    const h = hist(game(['Luca', 'Sara'], 0), game(['Luca', 'Sara'], 1));
    expect(seriesStatus(h, 's')).toEqual({ wins: [1, 1], game: 3, isBella: true, winner: null });
  });

  it('ends at two wins: 2–1', () => {
    const h = hist(game(['Luca', 'Sara'], 0), game(['Luca', 'Sara'], 1), game(['Luca', 'Sara'], 1));
    expect(seriesStatus(h, 's')).toEqual({ wins: [1, 2], game: 3, isBella: false, winner: 1 });
  });

  it('ends at 2–0 without a bella', () => {
    const h = hist(game(['Luca', 'Sara'], 1), game(['Luca', 'Sara'], 1));
    expect(seriesStatus(h, 's')).toMatchObject({ wins: [0, 2], game: 2, winner: 1 });
  });

  it('continues the series when the rematch lists the same names in another order', () => {
    // Luca wins game 1 as side 0; the rematch lists " sara" first and "LUCA" second
    const h = hist(game(['Luca', 'Sara'], 0), game([' sara', 'LUCA'], 0));
    expect(seriesStatus(h, 's', sides('Sara', 'Luca'))).toEqual({ wins: [1, 1], game: 3, isBella: true, winner: null });
    expect(seriesStatus(h, 's', sides('Luca', 'Sara')).wins).toEqual([1, 1]);
  });

  it('ignores games of other series and games outside any series', () => {
    const h = hist(game(['Luca', 'Sara'], 0), game(['Luca', 'Sara'], 0, 'other'), game(['Luca', 'Sara'], 0, null));
    expect(seriesStatus(h, 's').wins).toEqual([1, 0]);
  });

  it('starts at game 1 for a series with no finished game', () => {
    expect(seriesStatus(hist(), 's', sides('Luca', 'Sara'))).toEqual({ wins: [0, 0], game: 1, isBella: false, winner: null });
  });
});
