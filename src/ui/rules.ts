// The Rules dialog (drawn by Rules.tsx), and the rules text the province cards share.
import { h, render } from 'preact';
import type { FactionRow, Province } from '../engine/types.ts';
import { $, D, E, VERSION } from './core.ts';
import { Rules } from './dialogs/Rules.tsx';
import { SFX } from './sound.ts';

export const RATE_NAME: Record<string, string> = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };
// How newly conquered provinces pay, for the rules and the province cards.
export function conquestRule() {
  const C = E.CFG,
    a = Math.round(C.unrestStart * 100);
  return C.unrestRamp
    ? `A conquest pays only ${a}% of its income at first, rising steadily to full over ${C.unrestTurns} turns.`
    : `A conquest pays ${a}% of its income for its first ${C.unrestTurns} turns.`;
}
export function settlingText(p: Province) {
  return `Newly conquered: pays ${Math.round(E.settled(p) * 100)}% of its income${E.CFG.unrestRamp ? ', rising to full in ' : ' for '}${p.unrest} more turn${p.unrest! > 1 ? 's' : ''}.`;
}
// Factions easiest first: the ratings in the data are listed in that order. Unrated ones go last.
export function byDifficulty(fs: FactionRow[]) {
  const order = Object.keys(D.ratings || {}),
    at = (f: FactionRow) => {
      const i = order.indexOf(f[0]);
      return i < 0 ? order.length : i;
    };
  return fs.slice().sort((a, b) => at(a) - at(b));
}
export function openRules() {
  render(h(Rules, {}), $('rulesBody'));
  $('rulesVer').textContent = `Version ${VERSION}`;
  const d = $('rules') as HTMLDialogElement;
  if (d.showModal) d.showModal();
  else d.setAttribute('open', '');
  SFX.tick();
}
