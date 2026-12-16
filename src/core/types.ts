// The persisted match, exactly as stored under localStorage 'scopa-tracker-v3'. Older saves lack `teams`.

export type Lang = 'de' | 'en';
export type Suit = 'denari' | 'coppe' | 'spade' | 'bastoni';
/** A card rank as used in the primiera table: 7, 6, Asso, 5, 4, 3, 2, Re, Cavallo, Fante. */
export type Rank = '7' | '6' | 'A' | '5' | '4' | '3' | '2' | 'R' | 'C' | 'F';
/** Index into `MatchState.sides`. */
export type SideIndex = number;
/** Who took a category that can be tied; null while not yet picked. */
export type CategoryWinner = SideIndex | 'tie' | null;

export interface Side {
  name: string;
  /** Colour slot 0..7, also picks the suit tile (color % 4). */
  color: number;
}

export interface Round {
  /** Scopas per side, same order as `sides`. */
  scope: number[];
  carte: CategoryWinner;
  denari: CategoryWinner;
  settebello: SideIndex | null;
  primiera: CategoryWinner;
}

export type Category = 'carte' | 'denari' | 'settebello' | 'primiera';

export interface MatchState {
  lang: Lang;
  target: number;
  teams?: boolean;
  sides: Side[];
  rounds: Round[];
  /** Scopas tapped during the round in progress, per side. */
  live: number[];
}

/** One row per side, one cell per suit (SUITS order): a rank, '-' for "has no card of this suit", '' for not entered yet. */
export type PrimieraCell = Rank | '-' | '';
export type PrimieraTable = PrimieraCell[][];
