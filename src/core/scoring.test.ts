import { describe, expect, it } from 'vitest';
import { gameResult, isValidTarget, leadOf, maxScopa, primiera, sanity, scoreRound, totals } from './scoring';
import type { PrimieraTable, Round } from './types';

const round = (over: Partial<Round> & Pick<Round, 'scope'>): Round =>
  ({ carte: null, denari: null, settebello: null, primiera: null, ...over });

describe('scoreRound', () => {
  it('gives one point per category taken plus one per scopa', () => {
    const r = round({ scope: [2, 1], carte: 0, denari: 1, settebello: 0, primiera: 0 });
    expect(scoreRound(r, 2)).toEqual([2 + 3, 1 + 1]);
  });

  it('gives nobody the point for a tied category', () => {
    const r = round({ scope: [0, 0], carte: 'tie', denari: 'tie', settebello: 1, primiera: 'tie' });
    expect(scoreRound(r, 2)).toEqual([0, 1]);
  });

  it('awards the settebello as a point of its own', () => {
    expect(scoreRound(round({ scope: [0, 0, 0], settebello: 2 }), 3)).toEqual([0, 0, 1]);
  });

  it('scores nothing for categories not yet picked', () => {
    expect(scoreRound(round({ scope: [0, 0] }), 2)).toEqual([0, 0]);
  });
});

describe('optional points', () => {
  it('gives Re bello one point to the side that took the king of denari', () => {
    expect(scoreRound(round({ scope: [0, 0], reBello: 1 }), 2)).toEqual([0, 1]);
  });

  it('gives Napola one point per card of the Denari run: A-2-3 is 3, A to 5 is 5', () => {
    expect(scoreRound(round({ scope: [0, 0], napola: { side: 0, cards: 3 } }), 2)).toEqual([3, 0]);
    expect(scoreRound(round({ scope: [0, 0], napola: { side: 1, cards: 5 } }), 2)).toEqual([0, 5]);
  });

  it('adds both on top of the usual points', () => {
    const r = round({ scope: [1, 0], carte: 0, denari: 0, settebello: 0, primiera: 1, reBello: 0, napola: { side: 0, cards: 4 } });
    expect(scoreRound(r, 2)).toEqual([1 + 3 + 1 + 4, 1]);
  });

  it('scores nothing for them when nobody had them, when unpicked, or in rounds saved before they existed', () => {
    expect(scoreRound(round({ scope: [0, 0], reBello: 'none', napola: 'none' }), 2)).toEqual([0, 0]);
    expect(scoreRound(round({ scope: [0, 0], reBello: null, napola: null }), 2)).toEqual([0, 0]);
    const oldSave = JSON.parse('{"scope":[1,0],"carte":0,"denari":null,"settebello":null,"primiera":null}') as Round;
    expect(scoreRound(oldSave, 2)).toEqual([2, 0]);
  });

  it('counts them toward the target', () => {
    const rounds = [round({ scope: [0, 0], napola: { side: 0, cards: 10 } }), round({ scope: [0, 0], reBello: 0 })];
    expect(gameResult(totals(rounds, 2), 11)).toEqual({ winner: 0 });
  });
});

describe('isValidTarget', () => {
  it('accepts the offered targets and any whole number from 5 to 61', () => {
    for (const t of [5, 11, 16, 21, 31, 61]) expect(isValidTarget(t)).toBe(true);
  });

  it('ends the game at any chosen target', () => {
    expect(gameResult([30, 20], 31)).toBeNull();
    expect(gameResult([31, 20], 31)).toEqual({ winner: 0 });
    expect(gameResult([36, 37], 37)).toEqual({ winner: 1 });
  });

  it('rejects anything outside that', () => {
    for (const t of [4, 62, 0, -11, 11.5, Number.NaN]) expect(isValidTarget(t)).toBe(false);
  });
});

describe('primiera', () => {
  it('values each card by the primiera table', () => {
    // 7=21, 6=18, Asso=16, 5=15, 4=14, 3=13, 2=12, Re/Cavallo/Fante=10
    const { prim } = primiera([['7', '6', 'A', '5'], ['4', '3', '2', 'R'], ['C', 'F', 'R', 'C']]);
    expect(prim.map(p => p.sum)).toEqual([21 + 18 + 16 + 15, 14 + 13 + 12 + 10, 40]);
  });

  it('picks the side with the highest total', () => {
    // the corrected rules example: A = 21+21+18+16 = 76, B = 18+10+15+21 = 64
    expect(primiera([['7', '7', '6', 'A'], ['6', 'R', '5', '7']]).winner).toBe(0);
  });

  it('calls equal totals a tie, which scores for nobody', () => {
    const { winner } = primiera([['7', '6', '5', '4'], ['6', '7', '4', '5']]);
    expect(winner).toBe('tie');
    expect(scoreRound(round({ scope: [0, 0], primiera: winner }), 2)).toEqual([0, 0]);
  });

  it('never lets a side missing a suit win, even with the higher sum', () => {
    // side 0: three 7s but no bastoni (63); side 1: four face cards (40)
    const { prim, winner } = primiera([['7', '7', '7', '-'], ['R', 'C', 'F', 'R']]);
    expect(prim[0].missing).toBe(true);
    expect(prim[0].sum).toBeGreaterThan(prim[1].sum);
    expect(winner).toBe(1);
  });

  it('has no winner while any card is still to be entered', () => {
    expect(primiera([['7', '7', '7', '7'], ['R', 'C', 'F', '']]).winner).toBeNull();
  });

  it('has no winner when every side is missing a suit', () => {
    expect(primiera([['7', '-', '7', '7'], ['-', 'R', 'C', 'F']]).winner).toBeNull();
  });
});

describe('maxScopa', () => {
  // 36 cards are played per round, dealt 3 at a time; a scopa needs its own card, so per player
  // that is 3 × the number of hands they get: ceil(36 / 3n) hands.
  it('limits a solo player by the cards they play', () => {
    expect(maxScopa(2)).toBe(18);
    expect(maxScopa(3)).toBe(12);
    expect(maxScopa(4)).toBe(9);
  });

  it('counts the extra hand some players get when the deals do not split evenly', () => {
    // 12 hands of 3 among 5 players: some get 3 hands (9 cards); among 8 players some get 2 (6 cards)
    expect(maxScopa(5)).toBe(9);
    expect(maxScopa(8)).toBe(6);
  });

  it('only applies the 18-per-round table limit to teams', () => {
    expect(maxScopa(2, true)).toBe(18);
    expect(maxScopa(3, true)).toBe(18);
  });
});

describe('sanity', () => {
  it('accepts a possible round', () => {
    expect(sanity({ scope: [3, 2, 1] }, null, 3)).toEqual([]);
  });

  it('flags a player with more scopas than cards played', () => {
    expect(sanity({ scope: [13, 0, 0] }, null, 3)).toMatchObject([{ kind: 'scopeMax', side: 0, count: 13, max: 12 }]);
  });

  it('flags more than 18 scopas in a round', () => {
    expect(sanity({ scope: [10, 9] }, null, 2)).toMatchObject([{ kind: 'scopeAllMax', count: 19 }]);
  });

  it('flags a settebello given to a side other than the one holding the 7 of denari', () => {
    const calc: PrimieraTable = [['7', '', '', ''], ['6', '', '', '']];
    expect(sanity({ scope: [0, 0], settebello: 1 }, calc, 2)).toMatchObject([{ kind: 'sette', holder: 0, settebello: 1 }]);
  });

  it('flags a primiera pick that contradicts the calculator', () => {
    const calc: PrimieraTable = [['7', '7', '6', 'A'], ['6', 'R', '5', '7']];
    expect(sanity({ scope: [0, 0], primiera: 1 }, calc, 2)).toMatchObject([{ kind: 'prim', winner: 0 }]);
    expect(sanity({ scope: [0, 0], primiera: 0 }, calc, 2)).toEqual([]);
  });
});

describe('totals and gameResult', () => {
  it('adds up the rounds', () => {
    const rounds = [round({ scope: [1, 0], carte: 0, denari: 0 }), round({ scope: [0, 2], settebello: 1, primiera: 1 })];
    expect(totals(rounds, 2)).toEqual([3, 4]);
  });

  it('keeps playing below the target', () => {
    expect(gameResult([10, 9], 11)).toBeNull();
  });

  it('ends the game once a side reaches the target exactly', () => {
    expect(gameResult([11, 7], 11)).toEqual({ winner: 0 });
  });

  it('gives the win to the higher score when several pass the target', () => {
    expect(gameResult([12, 13, 4], 11)).toEqual({ winner: 1 });
  });

  it('reports a tie at the top instead of a winner', () => {
    expect(gameResult([12, 12, 3], 11)).toEqual({ tie: [0, 1] });
  });
});

describe('leadOf', () => {
  it('names the single leader', () => expect(leadOf([3, 5, 1])).toBe(1));
  it('has no leader when the top is shared or nobody scored', () => {
    expect(leadOf([4, 4])).toBe(-1);
    expect(leadOf([0, 0])).toBe(-1);
  });
});
