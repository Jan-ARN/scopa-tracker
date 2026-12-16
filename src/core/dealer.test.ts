import { describe, expect, it } from 'vitest';
import { dealerForRound, nextDealer } from './dealer';

describe('dealer rotation', () => {
  it('passes the deal to the next side in the list', () => {
    expect(nextDealer(0, 3)).toBe(1);
    expect(nextDealer(1, 3)).toBe(2);
  });

  it('wraps from the last side back to the first', () => {
    expect(nextDealer(2, 3)).toBe(0);
    expect(nextDealer(1, 2)).toBe(0);
  });

  it('finds the dealer of any round from the first dealer', () => {
    // first dealer 2 of 4 sides: rounds 0..5 are dealt by 2, 3, 0, 1, 2, 3
    expect([0, 1, 2, 3, 4, 5].map(i => dealerForRound(2, i, 4))).toEqual([2, 3, 0, 1, 2, 3]);
  });
});
