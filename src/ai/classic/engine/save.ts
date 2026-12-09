// Saving and loading games, with migrations for older saves.

import { attachBrains } from './ai/brains.ts';
import { migrateCards } from './cards.ts';
import { CFG, OLD_DIFF } from './config.ts';
import { initEvents } from './events.ts';
import type { GameState } from './types.ts';
import { makeRand } from './util.ts';

export function serialize(G: GameState): string {
  const o: Record<string, unknown> = {};
  Object.keys(G).forEach((k) => {
    if (k !== 'rand' && k !== 'cfg' && k !== 'byId') o[k] = G[k];
  });
  return JSON.stringify(o, (k, v) => (k === 'brain' ? undefined : v));
}
export function deserialize(str: string): GameState {
  const G = JSON.parse(str) as GameState;
  G.cfg = CFG;
  G.byId = {};
  G.provinces.forEach((p) => {
    G.byId[p.id] = p;
  });
  G.orders = G.orders || [];
  G.reports = G.reports || [];
  G.cardDue = G.cardDue || [];
  if (G.cards) migrateCards(G);
  G.marches = G.marches || [];
  G.marchSeq = G.marchSeq || 0;
  if (G.levels !== 2) {
    G.difficulty = OLD_DIFF[G.difficulty] || 'medium';
    G.levels = 2;
  }
  if ((G.difficulty as string) === 'cunning') {
    G.difficulty = 'hard';
    G.style = 'cunning';
  } // Cunning was a level of its own in versions 46 to 48
  G.style = G.style || 'feudal';
  attachBrains(G);
  G.rand = makeRand(G);
  if (!G.events) {
    G.events = initEvents(G);
    G.events.next = Math.max(G.events.next, G.turn + 10);
  } // saves from before the events
  return G;
}
