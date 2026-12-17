import type { Lang, MatchState } from './core/types';
import type { Theme } from './theme';

/* The only module that sends analytics. Nothing leaves before the user says yes, and every payload field is an
   enum, a number or a boolean, so no typed name can get into one. */

// Ingest API v2 with the organisation's namespace: https://docs.telemetrydeck.com/ingest/v2/
// Not v3: its docs promise CORS answers only for the web endpoint, and this is a JSON fetch from a web view.
const ENDPOINT = 'https://nom.telemetrydeck.com/v2/namespace/com.janarn/';
// Not secret: it ships inside every build. VITE_TELEMETRYDECK_APP_ID overrides it, and an empty value turns analytics off.
const DEFAULT_APP_ID = '45F76999-ED3C-4347-9684-F5350CA7111F';
const CONSENT_KEY = 'scopa-analytics';
const ID_KEY = 'scopa-analytics-id';

type Consent = 'yes' | 'no' | null;
export type Feature = 'primiera_calculator' | 'rules' | 'history' | 'head_to_head';

export type AnalyticsEvent =
  | { type: 'app_opened'; lang: Lang; theme: Theme; platform: 'ios' | 'web' }
  | { type: 'match_started'; sides: number; teams: boolean; target: number; reBello: boolean; napola: boolean }
  | { type: 'match_finished'; rounds: number; minutes: number; outcome: 'won' | 'abandoned' }
  | { type: 'feature_used'; feature: Feature };

const appId = (): string => import.meta.env.VITE_TELEMETRYDECK_APP_ID ?? DEFAULT_APP_ID;
export const isAnalyticsAvailable = (): boolean => appId() !== '';

// per app launch, never stored; made on first send, since randomUUID throws outside secure contexts (http on a LAN IP)
let sessionID: string | undefined;

export const appOpened = (lang: Lang, theme: Theme, isApp: boolean): AnalyticsEvent =>
  ({ type: 'app_opened', lang, theme, platform: isApp ? 'ios' : 'web' });

export const matchStarted = (s: MatchState): AnalyticsEvent =>
  ({ type: 'match_started', sides: s.sides.length, teams: !!s.teams, target: s.target, reBello: !!s.reBello, napola: !!s.napola });

export const matchFinished = (s: MatchState & { startedAt: number }, outcome: 'won' | 'abandoned', now: number): AnalyticsEvent =>
  ({ type: 'match_finished', rounds: s.rounds.length, minutes: Math.round((now - s.startedAt) / 300_000) * 5, outcome });

export const featureUsed = (feature: Feature): AnalyticsEvent => ({ type: 'feature_used', feature });

export function consent(): Consent {
  try { const v = localStorage.getItem(CONSENT_KEY); return v === 'yes' || v === 'no' ? v : null; } catch { return null; }
}

export function setConsent(yes: boolean): void {
  try {
    if (!yes) { localStorage.setItem(CONSENT_KEY, 'no'); localStorage.removeItem(ID_KEY); return; }
    if (!localStorage.getItem(ID_KEY)) localStorage.setItem(ID_KEY, crypto.randomUUID());
    localStorage.setItem(CONSENT_KEY, 'yes');
  } catch {} // storage or randomUUID (insecure context) can throw; consent then stays unset
}

export async function track(event: AnalyticsEvent): Promise<void> {
  if (!isAnalyticsAvailable() || consent() !== 'yes') return;
  try {
    const clientUser = localStorage.getItem(ID_KEY);
    if (!clientUser) return;
    sessionID ??= crypto.randomUUID();
    const { type, ...fields } = event;
    // v2 stores booleans as strings anyway; sending them as strings keeps what we send and what is stored the same
    const payload = Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, typeof v === 'boolean' ? String(v) : v]));
    await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify([{ appID: appId(), clientUser, sessionID, type, isTestMode: import.meta.env.DEV, payload }]),
      keepalive: true,
    });
  } catch {} // analytics must never break the app
}
