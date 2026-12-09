// The hover tip over the map: a province at a glance (ProvSummary). It is drawn afresh only on moving to another
// province; moving within one only moves it, so it keeps up with the mouse.
import { h, render } from 'preact';
import type { ProvIndex } from '../../engine/types.ts';
import { $, S } from '../core.ts';
import { ProvSummary } from './ProvInfo.tsx';

/** How far past the pointer the tip sits, and the room it needs: nearer an edge than this, it flips to the other side. */
const GAP = 14,
  ROOM_X = 300,
  ROOM_Y = 260;

/** The province the tip shows. */
let at: ProvIndex | null = null;

export function hideTip() {
  $('tip').hidden = true;
  at = null;
}
/** The game changed under the tip: it is filled afresh at the next movement. */
export function staleTip() {
  at = null;
}

export function moveTip(e: PointerEvent, i: ProvIndex) {
  const tip = $('tip');
  // Read the map's place before anything is written, so the browser need not lay the page out again to answer.
  const box = $('mapcard').getBoundingClientRect(),
    x = e.clientX - box.left,
    y = e.clientY - box.top;
  if (i !== at || tip.hidden) {
    const G = S.G;
    render(h(ProvSummary, { G, me: G.player, p: G.provinces[i]!, head: true, explain: false }), tip);
    tip.hidden = false;
    at = i;
  }
  // Near the right or bottom edge the tip flips to the pointer's other side; the percentages are of the tip's
  // own size, so it is never measured.
  const left = x + ROOM_X > box.width,
    up = y + ROOM_Y > box.height;
  tip.style.transform =
    `translate(${Math.round(left ? x - GAP : x + GAP)}px,${Math.round(up ? y - GAP : y + GAP)}px)` +
    (left || up ? ` translate(${left ? '-100%' : '0'},${up ? '-100%' : '0'})` : '');
}
