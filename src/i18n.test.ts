import { describe, expect, it } from 'vitest';
import { deviceLang } from './i18n';

describe('deviceLang', () => {
  it('picks German when the phone prefers German, in any region', () => {
    expect(deviceLang(['de-DE'])).toBe('de');
    expect(deviceLang(['de-AT', 'en-US'])).toBe('de');
    expect(deviceLang(['DE-CH'])).toBe('de');
  });

  it('picks English for every other language', () => {
    expect(deviceLang(['en-GB'])).toBe('en');
    expect(deviceLang(['it-IT', 'de-DE'])).toBe('en');
    expect(deviceLang([])).toBe('en');
  });
});
