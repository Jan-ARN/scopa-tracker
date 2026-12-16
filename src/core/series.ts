import { playerKey } from './history';
import type { History, Side, SideIndex } from './types';

export const SERIES_WINS = 2;

export interface SeriesStatus {
  /** Wins per side, indexed like the `sides` passed in (or the latest game's sides). */
  wins: number[];
  /** Number of the game being played next, or of the deciding game once the series is over. */
  game: number;
  /** The next game decides the series: at least two sides are one win from taking it. */
  isBella: boolean;
  winner: SideIndex | null;
}

// Sides are matched by name, not position, so a rematch with the same names in another order continues
// the series. A blank name has no identity of its own, so it falls back to its position.
const sideKey = (s: Side, i: number) => playerKey(s.name) || `#${i}`;

/** Best of three over the finished matches sharing `seriesId`. */
export function seriesStatus(h: History, seriesId: string, sides?: Side[]): SeriesStatus {
  const games = h.matches.filter(m => m.seriesId === seriesId).sort((a, b) => a.finishedAt - b.finishedAt);
  const current = sides ?? games.at(-1)?.sides ?? [];
  const keys = current.map(sideKey);
  const wins = keys.map(() => 0);
  for (const m of games) {
    const i = keys.indexOf(sideKey(m.sides[m.winner], m.winner));
    if (i >= 0) wins[i]++;
  }
  const winner = wins.findIndex(w => w >= SERIES_WINS);
  return {
    wins,
    game: winner >= 0 ? games.length : games.length + 1,
    isBella: winner < 0 && wins.filter(w => w === SERIES_WINS - 1).length >= 2,
    winner: winner >= 0 ? winner : null,
  };
}
