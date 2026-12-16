import type { SideIndex } from './types';

// Sides are listed in play order, and Scopa is played counter-clockwise, so the deal passes to the next side in the list.
export const nextDealer = (dealer: SideIndex, sideCount: number): SideIndex => (dealer + 1) % sideCount;

export const dealerForRound = (firstDealer: SideIndex, roundIndex: number, sideCount: number): SideIndex =>
  (firstDealer + roundIndex) % sideCount;
