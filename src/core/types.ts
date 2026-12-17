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
  /** Optional point for the Re (king) of Denari. Absent in rounds saved before it existed; absent, null and 'none' score 0. */
  reBello?: SideIndex | 'none' | null;
  /** Optional Napola: the run A-2-3-… of Denari held by one side, worth one point per card (3..10). */
  napola?: { side: SideIndex; cards: number } | 'none' | null;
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
  /** Side that deals the first round; later dealers follow with dealerForRound. Absent in saves from before dealer rotation. */
  dealer?: SideIndex;
  reBello?: boolean;
  napola?: boolean;
  /** Set when the match was started with Rematch; links it to the earlier games of the series. */
  seriesId?: string | null;
  /** Epoch ms. */
  startedAt?: number;
}

export interface MatchRules {
  /** Integer 5..61. */
  target: number;
  reBello: boolean;
  napola: boolean;
}

export interface FinishedMatch {
  id: string;
  /** Epoch ms. */
  startedAt: number;
  /** Epoch ms. */
  finishedAt: number;
  sides: Side[];
  teams: boolean;
  rules: MatchRules;
  rounds: Round[];
  winner: SideIndex;
  seriesId: string | null;
}

export interface History {
  version: 1;
  matches: FinishedMatch[];
}

/** One row per side, one cell per suit (SUITS order): a rank, '-' for "has no card of this suit", '' for not entered yet. */
export type PrimieraCell = Rank | '-' | '';
export type PrimieraTable = PrimieraCell[][];
