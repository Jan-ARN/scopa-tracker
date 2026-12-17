import { nextDealer } from './core/dealer';
import { addMatch, deleteMatch } from './core/history';
import { gameResult, totals } from './core/scoring';
import { seriesStatus } from './core/series';
import type { FinishedMatch, History, MatchState } from './core/types';

/** A running match that history can link to. `startedAt` is the link: the stored copy of a match carries the same value. */
export type LinkedMatch = MatchState & { startedAt: number };

const storedCopy = (h: History, s: LinkedMatch) => h.matches.find(m => m.startedAt === s.startedAt);

/**
 * History as it must be after `s` changed: a won match is stored (once, under its first id and finish time),
 * a match that is no longer won is removed. Running it after every change to the rounds keeps history in step
 * with saving, editing, deleting and undoing a round.
 */
export function syncFinishedMatch(h: History, s: LinkedMatch, now: number, newId: () => string): History {
  const stored = storedCopy(h, s);
  const result = gameResult(totals(s.rounds, s.sides.length), s.target);
  if (!result || !('winner' in result)) return stored ? deleteMatch(h, stored.id) : h;
  const match: FinishedMatch = {
    id: stored?.id ?? newId(),
    startedAt: s.startedAt,
    finishedAt: stored?.finishedAt ?? now,
    sides: s.sides.map(side => ({ name: side.name, color: side.color })),
    teams: !!s.teams,
    rules: { target: s.target, reBello: !!s.reBello, napola: !!s.napola },
    rounds: JSON.parse(JSON.stringify(s.rounds)),
    winner: result.winner,
    seriesId: stored?.seriesId ?? s.seriesId ?? null,
  };
  return addMatch(h, match);
}

/**
 * The next game after a win, with the same sides and rules. It continues the running series, or starts one:
 * after a single game that game becomes game 1, after a decided series a fresh series starts with the next game.
 */
export function startRematch(h: History, s: LinkedMatch, now: number, newId: () => string): { state: LinkedMatch; history: History } {
  const running = s.seriesId ? seriesStatus(h, s.seriesId, s.sides) : null;
  const seriesId = running && running.winner == null ? s.seriesId! : newId();
  const stored = storedCopy(h, s);
  const history = !s.seriesId && stored ? addMatch(h, { ...stored, seriesId }) : h;
  const state: LinkedMatch = {
    lang: s.lang, target: s.target, teams: s.teams, reBello: s.reBello, napola: s.napola,
    sides: s.sides.map(side => ({ ...side })),
    rounds: [], live: s.sides.map(() => 0),
    dealer: nextDealer(s.dealer ?? 0, s.sides.length),
    seriesId, startedAt: now,
  };
  return { state, history };
}
