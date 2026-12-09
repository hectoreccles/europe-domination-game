// The light / dark switch in the header: the player's choice is kept on this device and set as data-theme on the page.
import { $ } from './core.ts';
import { darkMode } from './format.ts';

const THEME_KEY = 'edf-theme';

const SUN =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.5"/><path d="M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3M4.6 4.6l2.1 2.1M17.3 17.3l2.1 2.1M4.6 19.4l2.1-2.1M17.3 6.7l2.1-2.1"/></svg>';
const MOON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z"/></svg>';

/** Sets the page's theme from the saved choice; with none saved, the page follows the system. */
export function applySavedTheme() {
  const t = localStorage.getItem(THEME_KEY);
  if (t === 'dark' || t === 'light') document.documentElement.dataset.theme = t;
}

/** Shows the icon for the theme a click would switch to: a sun on the dark page, a moon on the light one. */
export function renderThemeBtn() {
  const dark = darkMode();
  const btn = $('themeBtn');
  btn.innerHTML = dark ? SUN : MOON;
  const label = dark ? 'Switch to light mode' : 'Switch to dark mode';
  btn.setAttribute('aria-label', label);
  btn.title = label;
}

/** Wires the button; onChange redraws whatever is shaded for the theme. */
export function initTheme(onChange: () => void) {
  renderThemeBtn();
  $('themeBtn').onclick = function () {
    const next = darkMode() ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    localStorage.setItem(THEME_KEY, next);
    renderThemeBtn();
    onChange();
  };
  // With no choice saved, a change of system theme moves the icon too.
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', renderThemeBtn);
}
