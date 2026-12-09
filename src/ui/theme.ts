// The light / dark switch in the header: the player's choice is kept on this device and set as data-theme on the page.
import { h, render } from 'preact';
import { ThemeToggle } from './components/ThemeToggle.tsx';
import { $ } from './core.ts';
import { darkMode } from './format.ts';

const THEME_KEY = 'edf-theme';

/** Sets the page's theme from the saved choice; with none saved, the page follows the system. */
export function applySavedTheme() {
  const t = localStorage.getItem(THEME_KEY);
  if (t === 'dark' || t === 'light') document.documentElement.dataset.theme = t;
}

/** Wires the switch; onChange redraws whatever is shaded for the theme. */
export function initTheme(onChange: () => void) {
  const draw = function () {
    render(h(ThemeToggle, { dark: darkMode(), onToggle: toggle }), $('themeSlot'));
  };
  const toggle = function () {
    const next = darkMode() ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    localStorage.setItem(THEME_KEY, next);
    draw();
    onChange();
  };
  draw();
  // With no choice saved, a change of system theme turns the icon too.
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', draw);
}
