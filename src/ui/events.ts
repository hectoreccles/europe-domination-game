// Events: their names, and the dialog when they begin. The Command tab shows the ones under way.
import { type ComponentChild, h, render } from 'preact';
import type { EventWarning, FactionId, GameState } from '../engine/types.ts';
import { $, E, S } from './core.ts';
import { EventNews } from './dialogs/EventNews.tsx';
import { renderAll } from './frame.ts';
import { gameLabel, writeSave } from './saves.ts';

export function eventLabel(ev: { type: string; region?: string }) {
  return E.EVENT_NAMES[ev.type] + (ev.region ? ` in ${E.REGION_NAMES[ev.region]}` : '');
}

const cardwin = () => $('cardwin') as HTMLDialogElement;
const closeCardwin = () => cardwin().close();

/** Opens the end-of-turn dialog (#cardwin) with a title and what goes in it. */
function openCardwin(title: string, body: ComponentChild) {
  $('cardwinTitle').textContent = title;
  render(body, $('cardwinBody'));
  const d = cardwin();
  if (d.open) d.close();
  if (d.showModal) d.showModal();
  else d.setAttribute('open', '');
}

// The events that began or were announced this turn, shown in a dialog once the turn is over.
export function showEvents(G: GameState, me: FactionId) {
  const mark = S.logMark,
    i0 = mark && mark !== 'start' ? G.log.indexOf(mark) + 1 : 0;
  const ls = G.log
    .slice(Math.max(0, i0))
    .filter((l) => l.turn === G.turn && (l.type === 'event' || (l.type === 'event2' && l.who.indexOf(me) >= 0)));
  if (!ls.length || G.winner) return false;
  const stw = E.eventStatus(G).warn as EventWarning | null,
    warn = !!stw && stw.at - G.turn >= E.CFG.eventWarn && ls.length === 1;
  const onPope = (side: string) => {
    E.chooseSide(G, side);
    writeSave('auto', gameLabel(G));
    closeCardwin();
    renderAll();
  };
  openCardwin(warn ? 'News from abroad' : 'An event', h(EventNews, { G, me, ls, warn: warn ? stw : null, onOk: closeCardwin, onPope }));
  return true;
}
