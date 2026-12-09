// The header's Menu: its icons (and the surrender dialog's), its rows of choices such as Turn replay (kept on this
// device as edf-replay), and its footer.
// The buttons themselves are wired in main.ts; opening and closing is setMenu in turn.ts.
import { BookOpen, CircleDot, Clapperboard, Flag, Menu, Save, SunMoon, Swords, Trophy, Volume2 } from 'lucide-react';
import { h, render } from 'preact';
import { $, VERSION } from './core.ts';

const ICONS: Record<string, typeof Menu> = {
  menu: Menu,
  new: Swords,
  save: Save,
  flag: Flag,
  rules: BookOpen,
  past: Trophy,
  sound: Volume2,
  replay: Clapperboard,
  record: CircleDot,
  theme: SunMoon,
};

const REPLAY_KEY = 'edf-replay';
let replay = 1000;

/** How long each battle of the turn is shown after End turn, in ms; 0 shows the result at once. */
export function replayDelay() {
  return replay;
}

/** Wires a row of choices (role=radiogroup, one button per data-v): click or arrow keys pick one, and onPick hears it. */
export function segment(id: string, value: string, onPick: (v: string) => void) {
  const seg = $(id),
    opts = () => [...seg.querySelectorAll<HTMLButtonElement>('[data-v]')];
  const show = (v: string) => {
    for (const b of opts()) {
      const on = b.dataset.v === v;
      b.setAttribute('aria-checked', String(on));
      b.tabIndex = on ? 0 : -1;
    }
  };
  const pick = (b: HTMLButtonElement) => {
    show(b.dataset.v!);
    onPick(b.dataset.v!);
  };
  show(value);
  seg.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('[data-v]');
    if (b) pick(b);
  });
  seg.addEventListener('keydown', (e) => {
    const all = opts(),
      i = all.findIndex((b) => b.getAttribute('aria-checked') === 'true');
    const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const b = all[(i + d + all.length) % all.length]!;
    pick(b);
    b.focus();
  });
}

export function initMenu() {
  for (const el of document.querySelectorAll<HTMLElement>('[data-icon]')) {
    const Icon = ICONS[el.dataset.icon!];
    if (Icon) render(h(Icon, { 'aria-hidden': 'true' }), el);
  }
  try {
    let r = localStorage.getItem(REPLAY_KEY);
    if (r === '500') r = '1000'; // the old Normal speed
    if (r === '1000' || r === '200' || r === '0') replay = +r;
  } catch (_e) {}
  segment('replaySel', String(replay), (v) => {
    replay = +v;
    try {
      localStorage.setItem(REPLAY_KEY, v);
    } catch (_e) {}
  });
  $('menuFoot').textContent = `Fortunes of War · Version ${VERSION}`;
}
