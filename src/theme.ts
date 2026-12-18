import { calm } from './ui';

/* theme: follow the system, or pick one; remembered on this device (home-screen app included).
   public/theme-boot.js applies the saved one before first paint and must keep using the same key and names. */
const THEME_KEY = 'scopa-theme';
export const THEMES = ['auto', 'light', 'dark', 'pink'] as const;
export type Theme = (typeof THEMES)[number];
const THEME_BG: Partial<Record<Theme, string>> = { light: '#E7E9E4', dark: '#121513', pink: '#F9E8EE' };

let theme: Theme = (() => { try { const m = localStorage.getItem(THEME_KEY); return THEMES.find(x => x === m) ?? 'auto'; } catch { return 'auto'; } })();

export function applyTheme() {
  const root = document.documentElement;
  if (theme === 'auto') delete root.dataset.theme; else root.dataset.theme = theme;
  // browser chrome colour: per system scheme on auto, the picked theme's background otherwise
  document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach(m => {
    m.content = THEME_BG[theme] || (m.getAttribute('media')!.includes('dark') ? THEME_BG.dark! : THEME_BG.light!);
  });
}

export const currentTheme = (): Theme => theme;

/** `rerender` redraws whatever shows the picked theme; it runs inside the crossfade. */
export function setTheme(m: string, rerender: () => void) {
  const next = THEMES.find(x => x === m);
  if (!next || next === theme) return;
  theme = next;
  try { localStorage.setItem(THEME_KEY, next); } catch {}
  const swap = () => { applyTheme(); rerender(); };
  // a soft crossfade where the browser supports it (Safari 18+), an instant swap elsewhere
  if (document.startViewTransition && !calm()) document.startViewTransition(swap); else swap();
}
