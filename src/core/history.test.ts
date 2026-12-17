import { describe, expect, it } from 'vitest';
import { addMatch, deleteMatch, deletePlayer, emptyHistory, headToHead, mergePlayers, opponents, parseHistory, playerKey, recentNames } from './history';
import type { FinishedMatch, History, Round } from './types';

let seq = 0;
const match = (names: string[], winner: number, over: Partial<FinishedMatch> = {}): FinishedMatch => {
  seq++;
  return {
    id: `m${seq}`, startedAt: seq * 1000, finishedAt: seq * 1000 + 500,
    sides: names.map((name, color) => ({ name, color })), teams: false,
    rules: { target: 11, reBello: false, napola: false },
    rounds: [], winner, seriesId: null, ...over,
  };
};
const hist = (...matches: FinishedMatch[]): History => ({ version: 1, matches });
const fullRound: Round = {
  scope: [1, 0], carte: 0, denari: 'tie', settebello: 1, primiera: null, reBello: 'none', napola: { side: 0, cards: 4 },
};

describe('playerKey', () => {
  it('ignores surrounding space, repeated inner space and case', () => {
    expect(playerKey('  Luca ')).toBe('luca');
    expect(playerKey('Anna  Maria')).toBe(playerKey('anna maria'));
  });

  it('is blank for a blank name', () => {
    expect(playerKey('   ')).toBe('');
  });
});

describe('add and delete', () => {
  it('adds, deletes one and deletes all, leaving the input unchanged', () => {
    const a = match(['A', 'B'], 0), b = match(['A', 'B'], 1);
    const h0 = emptyHistory();
    const h1 = addMatch(h0, a);
    const h2 = addMatch(h1, b);
    expect(h0.matches).toEqual([]);
    expect(h2.matches.map(m => m.id)).toEqual([a.id, b.id]);
    const h3 = deleteMatch(h2, a.id);
    expect(h3.matches.map(m => m.id)).toEqual([b.id]);
    expect(h2.matches).toHaveLength(2);
    expect(emptyHistory().matches).toEqual([]);
  });

  it('keeps one copy when the same match is saved twice', () => {
    const a = match(['A', 'B'], 0);
    expect(addMatch(addMatch(emptyHistory(), a), a).matches).toHaveLength(1);
  });
});

describe('headToHead', () => {
  it('counts wins either way and wins by a third side', () => {
    const h = hist(match(['Luca', 'Sara'], 0), match(['Sara', 'Luca'], 0), match(['Luca', 'Sara'], 0), match(['Luca', 'Sara', 'Gio'], 2), match(['Luca', 'Gio'], 0));
    expect(headToHead(h, 'luca', 'sara')).toEqual({ games: 4, winsA: 2, winsB: 1, winsByOthers: 1 });
  });

  it('matches names regardless of case and spacing', () => {
    const h = hist(match(['  Luca ', 'SARA'], 0), match(['luca', 'sara'], 1));
    expect(headToHead(h, playerKey('LUCA'), playerKey(' Sara'))).toEqual({ games: 2, winsA: 1, winsB: 1, winsByOthers: 0 });
  });
});

describe('opponents', () => {
  it('lists everyone played against, most games first, under the latest spelling', () => {
    const h = hist(match(['Luca', 'sara'], 0), match(['Luca', 'Gio'], 0), match(['Sara', 'Luca'], 1));
    expect(opponents(h, 'luca')).toEqual([{ key: 'sara', name: 'Sara', games: 2 }, { key: 'gio', name: 'Gio', games: 1 }]);
  });
});

describe('mergePlayers', () => {
  it('combines the stats of a misspelt name with the real one', () => {
    const h = hist(match(['Luca', 'Sara'], 0), match(['Lucca', 'Sara'], 0), match(['Sara', 'Lucca'], 0));
    expect(headToHead(h, 'luca', 'sara')).toEqual({ games: 1, winsA: 1, winsB: 0, winsByOthers: 0 });
    const merged = mergePlayers(h, 'lucca', 'Luca');
    expect(headToHead(merged, 'luca', 'sara')).toEqual({ games: 3, winsA: 2, winsB: 1, winsByOthers: 0 });
    expect(headToHead(merged, 'lucca', 'sara').games).toBe(0);
    expect(h.matches[1].sides[0].name).toBe('Lucca');
  });

  it('merges "Luca" into "luca "', () => {
    const h = hist(match(['Luca', 'Sara'], 0), match(['luca ', 'Sara'], 0));
    expect(mergePlayers(h, playerKey('Luca'), 'luca ').matches.map(m => m.sides[0].name)).toEqual(['luca ', 'luca ']);
  });

  it('does not count a game as against yourself when both sides become the same player', () => {
    const merged = mergePlayers(hist(match(['Luca', 'Lucca', 'Sara'], 2)), 'lucca', 'Luca');
    expect(opponents(merged, 'luca')).toEqual([{ key: 'sara', name: 'Sara', games: 1 }]);
    expect(headToHead(merged, 'luca', 'luca').games).toBe(0);
  });
});

describe('deletePlayer', () => {
  it('blanks the name in every match and drops it from stats', () => {
    const h = hist(match(['Luca', 'Sara'], 0), match(['Gio', 'LUCA'], 1), match(['Sara', 'Gio'], 0));
    const d = deletePlayer(h, 'luca');
    expect(d.matches.map(m => m.sides.map(s => s.name))).toEqual([['', 'Sara'], ['Gio', ''], ['Sara', 'Gio']]);
    expect(headToHead(d, 'luca', 'sara').games).toBe(0);
    expect(headToHead(d, '', 'sara').games).toBe(0);
    expect(opponents(d, 'sara')).toEqual([{ key: 'gio', name: 'Gio', games: 1 }]);
    expect(recentNames(d, 10)).not.toContain('Luca');
    expect(h.matches[0].sides[0].name).toBe('Luca');
  });

  it('is a no-op for a blank key', () => {
    const h = hist(match(['', 'Sara'], 0));
    expect(deletePlayer(h, '')).toEqual(h);
    expect(mergePlayers(h, '', 'X')).toEqual(h);
  });
});

describe('recentNames', () => {
  it('gives distinct names, most recently played first, as last written', () => {
    const h = hist(match(['luca', 'Sara'], 0), match(['Gio', 'Luca '], 0), match(['', 'Sara'], 0));
    expect(recentNames(h, 10)).toEqual(['Sara', 'Gio', 'Luca']);
    expect(recentNames(h, 2)).toEqual(['Sara', 'Gio']);
  });
});

describe('parseHistory', () => {
  const valid = hist(
    match(['Luca', 'Sara'], 1, { rounds: [fullRound], rules: { target: 21, reBello: true, napola: true }, seriesId: 's1' }),
    match(['A', 'B', 'C'], 2, { rounds: [{ scope: [0, 0, 0], carte: null, denari: null, settebello: null, primiera: 'tie' }], teams: true }),
  );

  it('reads back what was written', () => {
    expect(parseHistory(JSON.stringify(valid))).toEqual({ ok: true, history: valid });
  });

  it('treats no file as an empty history', () => {
    expect(parseHistory(null)).toEqual({ ok: true, history: { version: 1, matches: [] } });
    expect(parseHistory('')).toEqual({ ok: true, history: { version: 1, matches: [] } });
  });

  it('rejects garbage, other shapes and an unknown version', () => {
    for (const text of ['{not json', 'null', '[]', '42', '{"version":1}', JSON.stringify({ ...valid, version: 2 }), JSON.stringify({ matches: [] })]) {
      expect(parseHistory(text)).toEqual({ ok: false });
    }
  });

  it('rejects a match with a missing field', () => {
    const { winner: _, ...noWinner } = valid.matches[0];
    expect(parseHistory(JSON.stringify(hist(noWinner as FinishedMatch)))).toEqual({ ok: false });
  });

  it('rejects out-of-range values', () => {
    const bad: Partial<FinishedMatch>[] = [
      { winner: 2 },
      { rules: { target: 4, reBello: false, napola: false } },
      { sides: [{ name: 'A', color: 0 }] },
      { sides: [{ name: 'A', color: 0 }, { name: 'B', color: 8 }] },
      { rounds: [{ ...fullRound, scope: [1] }] },
      { rounds: [{ ...fullRound, napola: { side: 0, cards: 2 } }] },
      { rounds: [{ ...fullRound, reBello: 5 }] },
      { seriesId: 7 as unknown as string },
    ];
    for (const over of bad) expect(parseHistory(JSON.stringify(hist({ ...valid.matches[0], ...over })))).toEqual({ ok: false });
  });

  it('accepts rounds without Re bello or Napola', () => {
    const { reBello: _r, napola: _n, ...plain } = fullRound;
    expect(parseHistory(JSON.stringify(hist({ ...valid.matches[0], rounds: [plain] }))).ok).toBe(true);
  });
});

describe('hostile names', () => {
  it('keeps markup in a name as plain data through parse and merge', () => {
    const evil = '<img src=x onerror=1>';
    const h = hist(match([evil, 'Sara'], 0));
    const parsed = parseHistory(JSON.stringify(h));
    expect(parsed.ok && parsed.history.matches[0].sides[0].name).toBe(evil);
    const merged = mergePlayers(hist(match(['Luca', 'Sara'], 0)), 'luca', evil);
    expect(merged.matches[0].sides[0].name).toBe(evil);
    expect(headToHead(merged, playerKey(evil), 'sara').winsA).toBe(1);
  });
});
