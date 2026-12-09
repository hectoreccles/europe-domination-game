// The map: drawing it (MapView.tsx), hover and clicks.
import { h, render } from 'preact';
import type { ProvIndex } from '../../engine/types.ts';
import { $, S } from '../core.ts';
import { farRoad } from '../format.ts';
import { renderAll } from '../frame.ts';
import { SFX } from '../sound.ts';
import { QT } from '../tips.ts';
import { Arrows, MapView } from './MapView.tsx';
import { moveAll } from './orders.ts';
import { ProvTip } from './ProvInfo.tsx';

/** A province's shape on the map. */
export const provEl = (i: ProvIndex) => $('map').querySelector(`.prov[data-i="${i}"]`) as SVGPathElement;

/** Wires up the map; it is drawn once there is a game (renderMap). */
export function buildMap() {
  const svg = $('map');
  svg.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') onMapHover(e);
  });
  svg.addEventListener('mouseleave', hideTip);
  svg.addEventListener('click', onMapClick);
}

/** Restarts a province's flash, after it changed hands. */
export function flash(i: ProvIndex) {
  const el = provEl(i);
  el.classList.remove('flash');
  void el.getBBox(); // a reflow, so the animation starts again
  el.classList.add('flash');
}

export function renderMap() {
  const G = S.G;
  render(h(MapView, { G }), $('map'));
  TIP.at = null; // the tip is drawn afresh at the next movement, with the game as it now stands
  // Flash provinces that changed hands since the last draw.
  for (; S.logSeen < G.log.length; S.logSeen++) {
    const l = G.log[S.logSeen]!;
    if (l.type === 'capture' && l.where != null) flash(l.where);
  }
  renderArrows();
}

// Your orders this turn, drawn as arrows with the number of men. While one of your provinces is under
// attack the arrows are the attacking armies; while the turn is played back, the battle being shown.
export function renderArrows() {
  render(h(Arrows, { G: S.G }), $('arrows'));
}

export function provFromEvent(e: Event) {
  const t = (e.target as Element).closest && (e.target as Element).closest('.prov');
  return t ? +t.getAttribute('data-i')! : null;
}

/** The province the hover tip shows, and the tip's size, measured when its contents change. */
const TIP: { at: ProvIndex | null; w: number; h: number } = { at: null, w: 0, h: 0 };
export function hideTip() {
  $('tip').hidden = true;
  TIP.at = null;
}
// The tip's contents are drawn only when the pointer reaches another province; between, it only moves,
// by a transform, so the map under it is not repainted on every movement of the mouse.
export function onMapHover(e: PointerEvent) {
  const i = provFromEvent(e),
    tip = $('tip');
  if (i == null || S.replay) {
    if (!tip.hidden) hideTip();
    return;
  }
  if (i !== TIP.at || tip.hidden) {
    render(h(ProvTip, { G: S.G, i }), tip);
    tip.hidden = false;
    TIP.at = i;
    TIP.w = tip.offsetWidth;
    TIP.h = tip.offsetHeight;
  }
  const box = $('mapcard').getBoundingClientRect();
  let x = e.clientX - box.left + 14,
    y = e.clientY - box.top + 14;
  if (x + TIP.w > box.width - 4) x -= TIP.w + 28;
  if (y + TIP.h > box.height - 4) y -= TIP.h + 28;
  tip.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`;
}
/** Whether the player can give orders now: a court of their own, alive, in a game not yet over. */
function canOrder(G: typeof S.G) {
  const F = G.player ? G.factions[G.player] : null;
  return !!(F && F.alive && !G.winner && !G.surrendered);
}
// Clicking moves from province to province. While an army is picked up, clicking a neighbour
// or any province of yours that your own land reaches chooses where it goes.
export function onMapClick(e: MouseEvent) {
  const i = provFromEvent(e),
    G = S.G;
  if (i == null || G.winner || G.pending || S.replay || G.offer) return;
  // With a mouse the tip already shows a province's facts: a click opens a card only where there are orders to give.
  if (!QT.touch && !canOrder(G)) {
    if (S.sel != null) {
      S.sel = null;
      renderAll();
    }
    return;
  }
  S.msg = '';
  S.report = null;
  S.dialog = null;
  const from = S.moveFrom;
  if (from != null && i !== from && (G.provinces[from]!.adj.indexOf(i) >= 0 || farRoad(G, from, i))) {
    if (S.moveTo !== i) {
      S.moveTo = i;
      moveAll(G);
    }
    SFX.select();
  } else {
    if (from != null) SFX.cancel();
    else SFX.tick();
    S.moveFrom = null;
    S.moveTo = null;
    S.sel = i;
  }
  renderAll();
}
