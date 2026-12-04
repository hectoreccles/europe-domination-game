// The map: drawing it (MapView.tsx), hover and clicks.
import { h, render } from 'preact';
import type { ProvIndex } from '../../engine/types.ts';
import { $, S } from '../core.ts';
import { farRoad } from '../format.ts';
import { renderAll } from '../frame.ts';
import { SFX } from '../sound.ts';
import { Arrows, MapView, ProvTip } from './MapView.tsx';
import { moveAll } from './orders.ts';
import { initZoom, PZ } from './zoom.ts';

/** A province's shape on the map. */
export const provEl = (i: ProvIndex) => $('map').querySelector(`.prov[data-i="${i}"]`) as SVGPathElement;

/** Wires up the map; it is drawn once there is a game (renderMap). */
export function buildMap() {
  const svg = $('map');
  svg.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse' && !PZ.drag) onMapHover(e);
  });
  svg.addEventListener('mouseleave', () => {
    $('tip').hidden = true;
  });
  svg.addEventListener('click', (e) => {
    if (PZ.moved) {
      PZ.moved = false;
      return;
    }
    onMapClick(e);
  });
  initZoom(svg);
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

export function onMapHover(e: PointerEvent) {
  const i = provFromEvent(e),
    tip = $('tip');
  if (i == null || S.replay) {
    tip.hidden = true;
    return;
  }
  render(h(ProvTip, { G: S.G, i }), tip);
  tip.hidden = false;
  const box = $('mapcard').getBoundingClientRect();
  let x = e.clientX - box.left + 14,
    y = e.clientY - box.top + 14;
  if (x + 200 > box.width) x -= 220;
  if (y + 150 > box.height) y -= 160;
  tip.style.left = `${x}px`;
  tip.style.top = `${y}px`;
}
// Clicking moves from province to province. While an army is picked up, clicking a neighbour
// or any province of yours that your own land reaches chooses where it goes.
export function onMapClick(e: MouseEvent) {
  const i = provFromEvent(e),
    G = S.G;
  if (i == null || G.winner || G.pending || S.replay || G.offer) return;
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
