// Light, dark or the system's theme, chosen in the Menu's settings: kept on this device and set as data-theme on the page.
import { segment } from './menu.ts';

const THEME_KEY = 'edf-theme';
type Theme = 'light' | 'dark' | 'system';

function saved(): Theme {
  try {
    const t = localStorage.getItem(THEME_KEY);
    if (t === 'dark' || t === 'light') return t;
  } catch (_e) {}
  return 'system';
}

/** Sets the page's theme from the saved choice; with none saved, the page follows the system. */
export function applySavedTheme() {
  const t = saved();
  if (t !== 'system') document.documentElement.dataset.theme = t;
}

/** Wires the Theme choice in the Menu; onChange redraws whatever is shaded for the theme. */
export function initTheme(onChange: () => void) {
  segment('themeSel', saved(), (t) => {
    const root = document.documentElement;
    try {
      if (t === 'system') {
        delete root.dataset.theme;
        localStorage.removeItem(THEME_KEY);
      } else {
        root.dataset.theme = t;
        localStorage.setItem(THEME_KEY, t);
      }
    } catch (_e) {}
    onChange();
  });
}
