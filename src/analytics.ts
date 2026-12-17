import type { Lang, MatchState } from './core/types';
import type { Theme } from './theme';

/* The only module that sends analytics. Nothing leaves before the user says yes, and every payload field is an
   enum, a number or a boolean, so no typed name can get into one. */

// Ingest API v2, the endpoint for organisations without a namespace: https://docs.telemetrydeck.com/ingest/v2/
const ENDPOINT = 'https://nom.telemetrydeck.com/v2/';
const CONSENT_KEY = 'scopa-analytics';
const ID_KEY = 'scopa-analytics-id';

export type Consent = 'yes' | 'no' | null;
export type Feature = 'primiera_calculator' | 'rules' | 'history' | 'head_to_head';

export type AnalyticsEvent =
  | { type: 'app_opened'; lang: Lang; theme: Theme; platform: 'ios' | 'web' }
  | { type: 'match_started'; sides: number; teams: boolean; target: number; reBello: boolean; napola: boolean }
  | { type: 'match_finished'; rounds: number; minutes: number; outcome: 'won' | 'abandoned' }
  | { type: 'feature_used'; feature: Feature };

const appId = (): string => import.meta.env.VITE_TELEMETRYDECK_APP_ID ?? '';
/** Without an app ID at build time there is no analytics at all, and nobody is asked. */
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

/** Yes creates the random user ID; no deletes it. */
export async function setConsent(yes: boolean): Promise<void> {
  try {
    if (!yes) { localStorage.setItem(CONSENT_KEY, 'no'); localStorage.removeItem(ID_KEY); return; }
    if (!localStorage.getItem(ID_KEY)) {
      const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(crypto.randomUUID()));
      localStorage.setItem(ID_KEY, [...new Uint8Array(hash)].map(b => b.toString(16).padStart(2, '0')).join(''));
    }
    localStorage.setItem(CONSENT_KEY, 'yes');
  } catch {}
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
