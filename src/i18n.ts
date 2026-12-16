import type { Warning } from './core/scoring';
import type { Lang, Rank, Suit } from './core/types';

type W<K extends Warning['kind']> = Extract<Warning, { kind: K }>;
type NameOf = (side: number) => string;

const de = {
  game: 'Spiel', rules: 'Regeln',
  theme: 'Farbschema', themes: { auto: 'System', light: 'Hell', dark: 'Dunkel', pink: 'Rosa' },
  newGame: 'Neue Partie', rematch: 'Revanche',
  endRound: 'Runde werten', playTo: (n: number) => `Ziel ${n}`, roundN: (n: number) => `Runde ${n}`,
  toGo: (n: number) => n > 0 ? `noch ${n}` : 'Ziel erreicht',
  addScopa: 'Scopa', undo: 'Letzte Scopa zurücknehmen', scopeLbl: 'Scope',
  history: 'Bisherige Runden', total: 'Gesamt', edit: 'ändern',
  wins: (n: string) => `${n} gewinnt!`, finalScore: 'Endstand',
  tieTop: (names: string) => `Gleichstand an der Spitze (${names}). Spielt noch eine Runde.`,
  setupTitle: 'Neue Partie', sides: 'Wer spielt?',
  sidesHint: 'Tippe auf das Symbol, um die Farbe zu wechseln.', teams: 'In Teams spielen',
  replaceWarn: 'Die laufende Partie wird dabei beendet.',
  addSide: (tm?: boolean): string => tm ? 'Team hinzufügen' : 'Spieler hinzufügen', namePh: (n: number, tm?: boolean) => tm ? `Team ${n}` : `Spieler ${n}`, remove: 'Entfernen', color: 'Farbe wechseln',
  target: 'Gespielt wird bis', start: 'Los geht’s', cancel: 'Abbrechen',
  close: 'Schließen', sheetTitle: (n: number) => `Runde ${n} werten`, editRound: (n: number) => `Runde ${n} ändern`,
  scopeSub: 'in dieser Runde, live mitgezählt',
  carteSub: 'die meisten Karten', denariSub: 'die meisten Münzen', settebelloSub: 'die Sieben der Münzen', primieraSub: 'beste Karte je Farbe',
  tie: 'Gleichstand', calcOpen: 'Nachrechnen', calcClose: 'Rechner zu',
  missingSuit: 'Farbe fehlt', primKey: 'Tippe pro Farbe auf die beste Karte. Jede Karte gibt es nur einmal, vergebene sind ausgegraut. Wem eine Farbe fehlt, der kann die Primiera nicht gewinnen.',
  pickTitle: (suit: string, name: string) => `Beste ${suit}-Karte von ${name}`, noCard: 'Keine Karte dieser Farbe', noneShort: 'keine',
  card: { 7: '7', 6: '6', A: 'Ass', 5: '5', 4: '4', 3: '3', 2: '2', R: 'König', C: 'Reiter', F: 'Bube' }, cardIt: { A: 'Asso', R: 'Re', C: 'Cavallo', F: 'Fante' },
  stillOpen: (n: number) => `${n} offen`, allSet: 'Alles gewertet',
  save: 'Runde speichern', saveChanges: 'Änderungen speichern',
  saved: (n: number) => `Runde ${n} gespeichert`, undoBtn: 'Rückgängig', undone: 'Rückgängig gemacht',
  del: 'Runde löschen', delSure: 'Diese Runde wirklich löschen?', yesDel: 'Löschen', deleted: 'Runde gelöscht',
  suit: { denari: 'Denari', coppe: 'Coppe', spade: 'Spade', bastoni: 'Bastoni' },
  none: '–',
  warn: {
    scopeMax: (w: W<'scopeMax'>, name: NameOf) => `${w.count} Scope für ${name(w.side)} gehen nicht: Bei ${w.players} Spielern legt jeder höchstens ${w.max} Karten pro Runde.`,
    scopeAllMax: (w: W<'scopeAllMax'>) => `${w.count} Scope in einer Runde gehen nicht: Nach jeder Scopa ist der Tisch leer, also höchstens 18.`,
    sette: (w: W<'sette'>, name: NameOf) => `Laut Rechner hat ${name(w.holder)} die 7 Denari, der Settebello ist aber bei ${name(w.settebello)}.`,
    setteNo7: (w: W<'setteNo7'>, name: NameOf) => `${name(w.settebello)} hat den Settebello, im Rechner steht bei Denari aber nicht die 7.`,
    prim: (w: W<'prim'>, name: NameOf) => w.winner === 'tie' ? 'Laut Rechner ist die Primiera ein Gleichstand.' : `Laut Rechner gewinnt ${name(w.winner)} die Primiera.`,
  }, warnX: 'Hinweis ausblenden',
};

export type Strings = typeof de & { card: Record<Rank, string>; cardIt: Partial<Record<Rank, string>>; suit: Record<Suit, string> };

const en: Strings = {
  game: 'Game', rules: 'Rules',
  theme: 'Theme', themes: { auto: 'System', light: 'Light', dark: 'Dark', pink: 'Pink' },
  newGame: 'New game', rematch: 'Rematch',
  endRound: 'Score round', playTo: n => `Target ${n}`, roundN: n => `Round ${n}`,
  toGo: n => n > 0 ? `${n} to go` : 'target reached',
  addScopa: 'Scopa', undo: 'Undo last scopa', scopeLbl: 'Scope',
  history: 'Past rounds', total: 'Total', edit: 'edit',
  wins: n => `${n} wins!`, finalScore: 'Final score',
  tieTop: names => `Tied at the top (${names}). Play one more round.`,
  setupTitle: 'New game', sides: 'Who’s playing?',
  sidesHint: 'Tap the symbol to change the colour.', teams: 'Play in teams',
  replaceWarn: 'This ends the current game.',
  addSide: tm => tm ? 'Add team' : 'Add player', namePh: (n, tm) => tm ? `Team ${n}` : `Player ${n}`, remove: 'Remove', color: 'Change colour',
  target: 'Play to', start: 'Let’s play', cancel: 'Cancel',
  close: 'Close', sheetTitle: n => `Score round ${n}`, editRound: n => `Edit round ${n}`,
  scopeSub: 'this round, counted live',
  carteSub: 'most cards', denariSub: 'most coins', settebelloSub: 'the seven of coins', primieraSub: 'best card per suit',
  tie: 'Tie', calcOpen: 'Work it out', calcClose: 'Close',
  missingSuit: 'missing a suit', primKey: 'Tap the best card in each suit. Every card exists once, so taken ones are greyed out. A side missing a suit can’t win the primiera.',
  pickTitle: (suit, name) => `${name}’s best card in ${suit}`, noCard: 'No card of this suit', noneShort: 'none',
  card: { 7: '7', 6: '6', A: 'Ace', 5: '5', 4: '4', 3: '3', 2: '2', R: 'King', C: 'Knight', F: 'Jack' }, cardIt: { A: 'Asso', R: 'Re', C: 'Cavallo', F: 'Fante' },
  stillOpen: n => `${n} open`, allSet: 'All scored',
  save: 'Save round', saveChanges: 'Save changes',
  saved: n => `Round ${n} saved`, undoBtn: 'Undo', undone: 'Undone',
  del: 'Delete round', delSure: 'Delete this round?', yesDel: 'Delete', deleted: 'Round deleted',
  suit: { denari: 'Coins', coppe: 'Cups', spade: 'Swords', bastoni: 'Clubs' },
  none: '–',
  warn: {
    scopeMax: (w, name) => `${w.count} scopas for ${name(w.side)} isn’t possible: with ${w.players} players, each plays at most ${w.max} cards per round.`,
    scopeAllMax: w => `${w.count} scopas in one round isn’t possible: the table is empty after every scopa, so 18 at most.`,
    sette: (w, name) => `The calculator has the 7 of coins with ${name(w.holder)}, but the settebello is set for ${name(w.settebello)}.`,
    setteNo7: (w, name) => `${name(w.settebello)} has the settebello, but their best coin in the calculator isn’t the 7.`,
    prim: (w, name) => w.winner === 'tie' ? 'The calculator says the primiera is a tie.' : `The calculator says ${name(w.winner)} wins the primiera.`,
  }, warnX: 'Dismiss hint',
};

export const T: Record<Lang, Strings> = { de, en };

/** The note text for a sanity warning, with side indices resolved to names. */
export const warningText = (L: Strings, w: Warning, name: NameOf): string =>
  (L.warn[w.kind] as (w: Warning, name: NameOf) => string)(w, name);
