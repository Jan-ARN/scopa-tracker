import { isValidTarget } from './scoring';
import type { FinishedMatch, History, MatchState, Round, Side } from './types';

export const emptyHistory = (): History => ({ version: 1, matches: [] });

/** Identity of a player or team across matches. '' for a blank name, which never matches anyone. */
export const playerKey = (name: string): string => name.trim().replace(/\s+/g, ' ').toLocaleLowerCase('und');

const keysOf = (m: FinishedMatch): string[] => m.sides.map(s => playerKey(s.name));

export const addMatch = (h: History, m: FinishedMatch): History =>
  ({ version: 1, matches: [...h.matches.filter(x => x.id !== m.id), m] });

export const deleteMatch = (h: History, id: string): History =>
  ({ version: 1, matches: h.matches.filter(m => m.id !== id) });

export const mergePlayers = (h: History, fromKey: string, intoName: string): History => {
  if (!fromKey) return h;
  return {
    version: 1,
    matches: h.matches.map(m => keysOf(m).includes(fromKey)
      ? { ...m, sides: m.sides.map(s => playerKey(s.name) === fromKey ? { ...s, name: intoName } : s) }
      : m),
  };
};

/** Blanks the name everywhere; the UI shows its "Player N" placeholder for a blank name. */
export const deletePlayer = (h: History, key: string): History => mergePlayers(h, key, '');

export const newestFirst = (h: History): FinishedMatch[] => [...h.matches].sort((a, b) => b.finishedAt - a.finishedAt);

export function recentNames(h: History, limit: number): string[] {
  const seen = new Map<string, string>();
  for (const m of newestFirst(h)) {
    for (const s of m.sides) {
      const key = playerKey(s.name);
      if (key && !seen.has(key)) seen.set(key, s.name.trim());
    }
  }
  return [...seen.values()].slice(0, limit);
}

export interface HeadToHead { games: number; winsA: number; winsB: number; winsByOthers: number }

export function headToHead(h: History, keyA: string, keyB: string): HeadToHead {
  const out: HeadToHead = { games: 0, winsA: 0, winsB: 0, winsByOthers: 0 };
  if (!keyA || !keyB || keyA === keyB) return out;
  for (const m of h.matches) {
    const keys = keysOf(m);
    if (!keys.includes(keyA) || !keys.includes(keyB)) continue;
    out.games++;
    const winnerKey = keys[m.winner];
    if (winnerKey === keyA) out.winsA++;
    else if (winnerKey === keyB) out.winsB++;
    else out.winsByOthers++;
  }
  return out;
}

export interface Opponent { key: string; name: string; games: number }

export function opponents(h: History, key: string): Opponent[] {
  const byKey = new Map<string, Opponent>();
  if (!key) return [];
  for (const m of newestFirst(h)) {
    const keys = keysOf(m);
    if (!keys.includes(key)) continue;
    const counted = new Set<string>();
    m.sides.forEach((s, i) => {
      const k = keys[i];
      if (!k || k === key || counted.has(k)) return;
      counted.add(k);
      const o = byKey.get(k);
      if (o) o.games++;
      else byKey.set(k, { key: k, name: s.name.trim(), games: 1 });
    });
  }
  return [...byKey.values()].sort((a, b) => b.games - a.games || a.name.localeCompare(b.name));
}

// Hand-written validation of the stored files: anything that does not match exactly is rejected whole,
// so the caller can keep the file aside instead of overwriting it.

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v);
const isInt = (v: unknown): v is number => Number.isInteger(v);
const isSide = (v: unknown, n: number): v is number => isInt(v) && v >= 0 && v < n;
const isCategory = (v: unknown, n: number) => v === null || v === 'tie' || isSide(v, n);
const isNapola = (v: unknown, n: number) =>
  v === undefined || v === null || v === 'none' ||
  (isRec(v) && isSide(v.side, n) && isInt(v.cards) && v.cards >= 3 && v.cards <= 10);

const isRound = (v: unknown, n: number): v is Round =>
  isRec(v) &&
  Array.isArray(v.scope) && v.scope.length === n && v.scope.every(x => isInt(x) && x >= 0) &&
  isCategory(v.carte, n) && isCategory(v.denari, n) && isCategory(v.primiera, n) &&
  (v.settebello === null || isSide(v.settebello, n)) &&
  (v.reBello === undefined || v.reBello === null || v.reBello === 'none' || isSide(v.reBello, n)) &&
  isNapola(v.napola, n);

const isSideRecord = (v: unknown): v is Side => isRec(v) && typeof v.name === 'string' && isInt(v.color) && v.color >= 0 && v.color < 8;

function isMatch(v: unknown): v is FinishedMatch {
  if (!isRec(v) || !Array.isArray(v.sides) || v.sides.length < 2 || !v.sides.every(isSideRecord)) return false;
  const n = v.sides.length, rules = v.rules;
  return typeof v.id === 'string' && v.id !== '' &&
    Number.isFinite(v.startedAt) && Number.isFinite(v.finishedAt) &&
    typeof v.teams === 'boolean' &&
    isRec(rules) && typeof rules.target === 'number' && isValidTarget(rules.target) &&
    typeof rules.reBello === 'boolean' && typeof rules.napola === 'boolean' &&
    Array.isArray(v.rounds) && v.rounds.every(r => isRound(r, n)) &&
    isSide(v.winner, n) &&
    (v.seriesId === null || typeof v.seriesId === 'string');
}

export type ParsedHistory = { ok: true; history: History } | { ok: false };

/** No file yet (null or empty) is an empty history. A future version is rejected, not guessed at. */
export function parseHistory(text: string | null): ParsedHistory {
  if (text === null || text.trim() === '') return { ok: true, history: emptyHistory() };
  let data: unknown;
  try { data = JSON.parse(text); } catch { return { ok: false }; }
  if (!isRec(data) || data.version !== 1 || !Array.isArray(data.matches) || !data.matches.every(isMatch)) return { ok: false };
  return { ok: true, history: { version: 1, matches: data.matches } };
}

export type ParsedMatchState = { ok: true; match: MatchState | null } | { ok: false };

/** No file yet (null or empty) is no match. `sides: []` is the state saved before a match starts. */
export function parseMatchState(text: string | null): ParsedMatchState {
  if (text === null || text.trim() === '') return { ok: true, match: null };
  let v: unknown;
  try { v = JSON.parse(text); } catch { return { ok: false }; }
  if (!isRec(v) || !Array.isArray(v.sides) || v.sides.length === 1 || !v.sides.every(isSideRecord)) return { ok: false };
  const n = v.sides.length;
  const isOptionalBool = (x: unknown) => x === undefined || typeof x === 'boolean';
  const isValid = (v.lang === 'de' || v.lang === 'en') &&
    typeof v.target === 'number' && isValidTarget(v.target) &&
    Array.isArray(v.rounds) && v.rounds.every(r => isRound(r, n)) &&
    Array.isArray(v.live) && v.live.length === n && v.live.every(x => isInt(x) && x >= 0) &&
    isOptionalBool(v.teams) && isOptionalBool(v.reBello) && isOptionalBool(v.napola) &&
    (v.dealer === undefined || isSide(v.dealer, n)) &&
    (v.seriesId === undefined || v.seriesId === null || typeof v.seriesId === 'string') &&
    (v.startedAt === undefined || Number.isFinite(v.startedAt));
  return isValid ? { ok: true, match: v as unknown as MatchState } : { ok: false };
}
