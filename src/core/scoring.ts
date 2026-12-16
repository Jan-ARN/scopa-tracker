import type { Category, PrimieraTable, Rank, Round, SideIndex, Suit } from './types';

export const SUITS: Suit[] = ['denari', 'coppe', 'spade', 'bastoni'];
// Primiera values per card, strongest first. Re, Cavallo and Fante are the three face cards (no queen in an Italian deck).
export const PRIM: [Rank, number][] = [['7', 21], ['6', 18], ['A', 16], ['5', 15], ['4', 14], ['3', 13], ['2', 12], ['R', 10], ['C', 10], ['F', 10]];
export const PRIM_PTS = Object.fromEntries(PRIM) as Record<Rank, number>;
export const CATS: Category[] = ['carte', 'denari', 'settebello', 'primiera'];

/** Points each of `n` sides gets for one round: its scopas, one per category it took outright, and the optional Re bello and Napola. */
export function scoreRound(r: Round, n: number): number[] {
  const pts = Array.from({ length: n }, (_, i) => r.scope[i] || 0);
  for (const k of CATS) {
    const w = r[k];
    if (typeof w === 'number' && w < n) pts[w] += 1;
  }
  if (typeof r.reBello === 'number' && r.reBello < n) pts[r.reBello] += 1;
  if (r.napola && r.napola !== 'none' && r.napola.side < n) pts[r.napola.side] += r.napola.cards;
  return pts;
}

export const TARGET_MIN = 5;
export const TARGET_MAX = 61;
export const isValidTarget = (t: number): boolean => Number.isInteger(t) && t >= TARGET_MIN && t <= TARGET_MAX;

export interface PrimieraSide { sum: number; complete: boolean; missing: boolean }

export function primiera(cards: PrimieraTable): { prim: PrimieraSide[]; winner: SideIndex | 'tie' | null } {
  const prim = cards.map(row => ({
    sum: row.reduce((a, c) => a + (c && c !== '-' ? PRIM_PTS[c] : 0), 0),
    complete: row.every(c => c && c !== '-'),
    missing: row.includes('-'),
  }));
  const elig = prim.map((p, i) => p.complete ? i : -1).filter(i => i >= 0);
  let winner: SideIndex | 'tie' | null = null;
  // decided only once every side is filled in, otherwise a half-entered table would pick a winner
  if (elig.length && cards.every(row => row.every(Boolean))) {
    const max = Math.max(...elig.map(i => prim[i].sum));
    const top = elig.filter(i => prim[i].sum === max);
    winner = top.length === 1 ? top[0] : 'tie';
  }
  return { prim, winner };
}

/** Most scopas one side can make in a round. With teams the split between partners is unknown, so only the table limit applies. */
export const maxScopa = (n: number, teams?: boolean): number => teams ? 18 : 3 * Math.ceil(36 / (3 * n));

/** A contradiction in the entered round. `key` identifies it so a dismissed note stays dismissed. */
export type Warning =
  | { key: string; kind: 'scopeMax'; side: SideIndex; count: number; max: number; players: number }
  | { key: 'scopeAllMax'; kind: 'scopeAllMax'; count: number }
  | { key: 'sette'; kind: 'sette'; holder: SideIndex; settebello: SideIndex }
  | { key: 'sette'; kind: 'setteNo7'; settebello: SideIndex }
  | { key: 'prim'; kind: 'prim'; winner: SideIndex | 'tie' };

// Hints for input that can't happen in a real round. Only certain contradictions, no "unusual" guesses.
export function sanity(r: Pick<Round, 'scope'> & Partial<Pick<Round, 'settebello' | 'primiera'>>, calc: PrimieraTable | null, n: number, teams?: boolean): Warning[] {
  const out: Warning[] = [], sc = r.scope.slice(0, n), sum = sc.reduce((a, b) => a + b, 0);
  // 36 cards are played per round (40 minus the 4 on the table). A scopa empties the table, so the
  // next play can't be one: at most every other play, 18 per round. Dealt 3 at a time, a solo player
  // gets at most ceil(36 / 3n) hands; with teams we don't know the split, so only the total counts.
  const maxSide = maxScopa(n, teams);
  let flagged = false;
  if (maxSide < 18) sc.forEach((v, i) => { if (v > maxSide) { out.push({ key: 'scopeMax' + i, kind: 'scopeMax', side: i, count: v, max: maxSide, players: n }); flagged = true; } });
  if (!flagged && sum > 18) out.push({ key: 'scopeAllMax', kind: 'scopeAllMax', count: sum });
  if (calc && r.settebello != null) {
    const has7 = calc.findIndex(row => row[0] === '7'), sb = r.settebello;
    if (has7 >= 0 && has7 !== sb) out.push({ key: 'sette', kind: 'sette', holder: has7, settebello: sb });
    else if (has7 < 0 && calc[sb]?.[0]) out.push({ key: 'sette', kind: 'setteNo7', settebello: sb });
  }
  // only once every side has all four suits filled in, otherwise the calculator can't know yet
  if (calc && r.primiera != null) {
    const { winner } = primiera(calc);
    if (winner != null && r.primiera !== winner) out.push({ key: 'prim', kind: 'prim', winner });
  }
  return out;
}

export function totals(rounds: Round[], n: number): number[] {
  return rounds.reduce((acc, r) => { scoreRound(r, n).forEach((p, i) => acc[i] += p); return acc; }, Array<number>(n).fill(0));
}

export type GameResult = { winner: SideIndex } | { tie: SideIndex[] } | null;

/** Over once someone reaches the target; the highest total wins, a tie at the top plays on. */
export function gameResult(tot: number[], target: number): GameResult {
  if (!tot.length) return null;
  const max = Math.max(...tot);
  if (max < target) return null;
  const top = tot.map((v, i) => v === max ? i : -1).filter(i => i >= 0);
  return top.length === 1 ? { winner: top[0] } : { tie: top };
}

/** The single side in front, or -1 while nobody has points or the lead is shared. */
export function leadOf(cur: number[]): SideIndex {
  const max = Math.max(...cur);
  return max > 0 && cur.filter(v => v === max).length === 1 ? cur.indexOf(max) : -1;
}
