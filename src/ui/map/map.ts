// The map: drawing it (MapView.tsx), hover and clicks.
import { h, render } from 'preact';
import type { FactionId, ProvIndex } from '../../engine/types.ts';
import { $, S } from '../core.ts';
import { farRoad } from '../format.ts';
import { renderAll } from '../frame.ts';
import { SFX } from '../sound.ts';
import { QT } from '../tips.ts';
import { Arrows, MapView } from './MapView.tsx';
import { moveAll } from './orders.ts';
import { hideTip, moveTip, staleTip } from './tip.ts';

/** A province's shape on the map. */
export const provEl = (i: ProvIndex) => $('map').querySelector(`.prov[data-i="${i}"]`) as SVGPathElement;

/** Wires up the map; it is drawn once there is a game (renderMap). */
export function buildMap() {
  const svg = $('map');
  svg.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') onMapHover(e);
  });
  svg.addEventListener('mouseleave', () => {
    hideTip();
    if (S.screen === 'start') hoverCourt(null);
  });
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
  staleTip();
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

/** On the start screen: the court that holds a province, if it is one to play (not rebels). */
function courtAt(i: ProvIndex | null) {
  if (i == null) return null;
  const f = S.G.provinces[i]!.owner;
  return S.G.factions[f] ? f : null;
}
/** The court under the mouse on the start screen, lit on the map until the mouse moves off it. */
export function hoverCourt(f: FactionId | null) {
  if (S.startHover === f) return;
  S.startHover = f;
  renderMap();
}

export function onMapHover(e: PointerEvent) {
  const i = provFromEvent(e);
  if (S.screen === 'start') hoverCourt(courtAt(i));
  if (i == null || S.replay) {
    if (!$('tip').hidden) hideTip();
  } else moveTip(e, i);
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
  if (S.screen === 'start') {
    // Clicking a court's land picks it to play.
    const f = courtAt(i);
    if (f && f !== S.startFocus) {
      S.startFocus = f;
      SFX.select();
      renderAll();
    }
    return;
  }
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
