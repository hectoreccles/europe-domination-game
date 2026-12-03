// The news under the map, and new wars flashed over it.
import { h, render } from 'preact';
import type { GameState } from '../engine/types.ts';
import { News, POPS, WarPop } from './components/News.tsx';
import { $, R, S } from './core.ts';

export function renderNews() {
  render(h(News, { G: S.G }), $('news'));
}

// New wars flash up over the map for a few seconds, so they are not missed in the Chronicle.
export function popWars(G: GameState, fromTurn: number) {
  const me = G.player,
    box = $('pops');
  for (const l of G.log) {
    if (l.turn < fromTurn || !POPS[l.type] || l.who.indexOf(R) >= 0 || (l.type === 'card' && l.who[0] !== me)) continue;
    const mine = me && l.who.indexOf(me) >= 0,
      el = document.createElement('div');
    el.className = `pop${mine ? ' me' : ''}`;
    render(h(WarPop, { l }), el);
    box.appendChild(el);
    while (box.children.length > 4) box.removeChild(box.firstChild!);
    setTimeout(
      () => {
        el.classList.add('out');
        setTimeout(() => el.remove(), 650);
      },
      mine ? 9000 : 6000,
    );
  }
}
