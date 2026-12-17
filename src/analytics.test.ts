import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { type AnalyticsEvent, appOpened, consent, featureUsed, matchFinished, matchStarted, setConsent, track } from './analytics';
import type { MatchState } from './core/types';

const saved = new Map<string, string>();
Object.assign(globalThis, { localStorage: {
  getItem: (k: string) => saved.get(k) ?? null, setItem: (k: string, v: string) => void saved.set(k, v), removeItem: (k: string) => void saved.delete(k),
} });

const sent: string[] = [];
beforeEach(() => {
  saved.clear(); sent.length = 0;
  vi.stubEnv('VITE_TELEMETRYDECK_APP_ID', 'TEST-APP');
  vi.stubGlobal('fetch', vi.fn(async (_url: string, init: RequestInit) => { sent.push(String(init.body)); return new Response('OK'); }));
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

const match: MatchState & { startedAt: number } = {
  lang: 'de', target: 16, teams: true, reBello: true, napola: false, dealer: 0, seriesId: null, startedAt: 0,
  sides: [{ name: 'Luca', color: 0 }, { name: 'Team <b>Giulia</b>', color: 1 }],
  rounds: [{ scope: [1, 0], carte: 0, denari: 1, settebello: 0, primiera: 'tie' }], live: [0, 0],
};

const ALLOWED: Record<AnalyticsEvent['type'], Record<string, 'number' | 'boolean' | readonly string[]>> = {
  app_opened: { lang: ['de', 'en'], theme: ['auto', 'light', 'dark', 'pink'], platform: ['ios', 'web'] },
  match_started: { sides: 'number', teams: 'boolean', target: 'number', reBello: 'boolean', napola: 'boolean' },
  match_finished: { rounds: 'number', minutes: 'number', outcome: ['won', 'abandoned'] },
  feature_used: { feature: ['primiera_calculator', 'rules', 'history', 'head_to_head'] },
};

const events: AnalyticsEvent[] = [
  appOpened('en', 'pink', true), appOpened('de', 'auto', false),
  matchStarted(match), matchFinished(match, 'won', 23 * 60_000), matchFinished(match, 'abandoned', 0),
  featureUsed('primiera_calculator'), featureUsed('rules'), featureUsed('history'), featureUsed('head_to_head'),
];

test('every event builder output has only allowlisted keys, each an enum value, a number or a boolean', () => {
  for (const { type, ...fields } of events) {
    const allowed = ALLOWED[type];
    expect(Object.keys(fields).sort()).toEqual(Object.keys(allowed).sort());
    for (const [key, value] of Object.entries(fields)) {
      const rule = allowed[key];
      if (typeof rule === 'string') expect(typeof value).toBe(rule);
      else expect(rule).toContain(value);
    }
  }
});

test('match events carry counts, rounded duration and rules', () => {
  expect(matchStarted(match)).toEqual({ type: 'match_started', sides: 2, teams: true, target: 16, reBello: true, napola: false });
  expect(matchFinished(match, 'won', 23 * 60_000)).toEqual({ type: 'match_finished', rounds: 1, minutes: 25, outcome: 'won' });
  expect(matchFinished(match, 'abandoned', 2 * 60_000)).toMatchObject({ minutes: 0 });
});

test('nothing is sent while consent is absent or no', async () => {
  for (const e of events) await track(e);
  expect(consent()).toBeNull();
  setConsent(false);
  for (const e of events) await track(e);
  expect(fetch).not.toHaveBeenCalled();
});

test('nothing is sent without an app ID, even after yes', async () => {
  setConsent(true);
  vi.stubEnv('VITE_TELEMETRYDECK_APP_ID', '');
  await track(events[0]);
  expect(fetch).not.toHaveBeenCalled();
});

test('without an override, signals carry the built-in TelemetryDeck app ID', async () => {
  setConsent(true);
  vi.stubEnv('VITE_TELEMETRYDECK_APP_ID', undefined);
  await track(events[0]);
  expect(JSON.parse(sent[0])[0].appID).toBe('45F76999-ED3C-4347-9684-F5350CA7111F');
});

test('after yes, one request per event goes to the TelemetryDeck ingest API with a random user', async () => {
  setConsent(true);
  const id = saved.get('scopa-analytics-id');
  expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  await track(matchStarted(match));
  expect(fetch).toHaveBeenCalledOnce();
  expect(vi.mocked(fetch).mock.calls[0][0]).toBe('https://nom.telemetrydeck.com/v2/namespace/com.janarn/');
  const [signal] = JSON.parse(sent[0]);
  expect(Object.keys(signal).sort()).toEqual(['appID', 'clientUser', 'isTestMode', 'payload', 'sessionID', 'type']);
  expect(signal).toMatchObject({ appID: 'TEST-APP', clientUser: id, type: 'match_started',
    payload: { sides: 2, teams: 'true', target: 16, reBello: 'true', napola: 'false' } });
});

test('saying no deletes the random ID, and a later yes makes a new one', async () => {
  setConsent(true);
  const first = saved.get('scopa-analytics-id');
  setConsent(false);
  expect(saved.has('scopa-analytics-id')).toBe(false);
  expect(consent()).toBe('no');
  setConsent(true);
  expect(saved.get('scopa-analytics-id')).not.toBe(first);
});

test('no request body ever contains a player or team name', async () => {
  setConsent(true);
  for (const e of events) await track(e);
  expect(sent).toHaveLength(events.length);
  for (const body of sent) { expect(body).not.toContain('Luca'); expect(body).not.toContain('Giulia'); }
});

test('a failing network never throws', async () => {
  setConsent(true);
  vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('offline'); }));
  await expect(track(events[0])).resolves.toBeUndefined();
});
