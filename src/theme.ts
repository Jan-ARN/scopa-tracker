import type { Strings } from './i18n';

/* theme: follow the system, or pick one; remembered on this device (home-screen app included).
   public/theme-boot.js applies the saved one before first paint and must keep using the same key and names. */
const THEME_KEY = 'scopa-theme';
const THEMES = ['auto', 'light', 'dark', 'pink'] as const;
export type Theme = (typeof THEMES)[number];
const THEME_BG: Partial<Record<Theme, string>> = { light: '#E7E9E4', dark: '#121513', pink: '#F9E8EE' };

let theme: Theme = (() => { try { const m = localStorage.getItem(THEME_KEY); return THEMES.find(x => x === m) ?? 'auto'; } catch { return 'auto'; } })();
let menuOpen = false;

export function applyTheme() {
  const root = document.documentElement;
  if (theme === 'auto') delete root.dataset.theme; else root.dataset.theme = theme;
  // browser chrome colour: per system scheme on auto, the picked theme's background otherwise
  document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach(m => {
    m.content = THEME_BG[theme] || (m.getAttribute('media')!.includes('dark') ? THEME_BG.dark! : THEME_BG.light!);
  });
}

export function renderTheme(L: Strings) {
  document.getElementById('theme-sw')!.dataset.t = theme;
  document.getElementById('theme-btn')!.setAttribute('aria-label', L.theme);
  document.getElementById('theme-menu')!.innerHTML = THEMES.map(m => `<button class="theme-opt ${theme === m ? 'on' : ''}" role="menuitemradio" aria-checked="${theme === m}" data-act="theme" data-v="${m}"><span class="tsw" data-t="${m}"></span>${L.themes[m]}<span class="tick"></span></button>`).join('');
}

export const currentTheme = (): Theme => theme;
export const isThemeMenuOpen = () => menuOpen;

export function setThemeMenu(open: boolean) {
  menuOpen = open;
  document.getElementById('themer')!.classList.toggle('open', open);
  document.getElementById('theme-btn')!.setAttribute('aria-expanded', String(open));
}

export function setTheme(m: string, L: Strings) {
  setThemeMenu(false);
  const next = THEMES.find(x => x === m);
  if (!next || next === theme) return;
  theme = next;
  try { localStorage.setItem(THEME_KEY, next); } catch {}
  const swap = () => { applyTheme(); renderTheme(L); };
  // a soft crossfade where the browser supports it (Safari 18+), an instant swap elsewhere
  if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(swap); else swap();
}
