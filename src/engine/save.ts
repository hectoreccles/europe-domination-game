// Saving and loading games, with migrations for older saves.

import { migrateCards } from './cards.ts';
import { CFG } from './config.ts';
import { initEvents } from './events.ts';
import type { GameState } from './types.ts';
import { makeRand } from './util.ts';

/** The save format. 2: no relations, difficulty or computer personalities; peace and alliances are sought. */
export const SAVE_VERSION = 2;

export function serialize(G: GameState): string {
  const o: Record<string, unknown> = {};
  Object.keys(G).forEach((k) => {
    if (k !== 'rand' && k !== 'cfg' && k !== 'byId') o[k] = G[k];
  });
  return JSON.stringify(o);
}

/** What a save from before version 2 holds that the game no longer has. */
const OLD_GAME = [
  'rel',
  'base',
  'threat',
  'difficulty',
  'levels',
  'style',
  'planner',
  'clone',
  '_rise',
  '_nbr',
  '_loc',
  '_bal',
  'peaceAsked',
  'victoryDeclined',
];
const OLD_COURT = ['style', 'brain', 'aiv', 'intent', 'asked', 'lastPlan', 'focus', 'stage'];
const OLD_TRAITS = ['aggression', 'growth', 'tech', 'caution', 'loyalty'];

/** Brings a save from before version 2 up to date: strips relations and the old computer courts' state. */
function migrateV2(G: GameState) {
  for (const k of OLD_GAME) delete G[k];
  for (const f in G.factions) {
    const F = G.factions[f];
    for (const k of OLD_COURT) delete F[k];
    for (const k of OLD_TRAITS) delete (F.pers as Record<string, unknown>)[k];
  }
  // Proposals were questions to the player; now they are what was sought of a court and not returned.
  G.proposals = (G.proposals || [])
    .filter((p) => (p.type === 'peace' || p.type === 'alliance') && G.player)
    .map((p) => ({ type: p.type, from: p.from, to: G.player!, turn: p.turn }));
  G.seek = {};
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
  if ((G.version || 1) < 2) migrateV2(G);
  G.version = SAVE_VERSION;
  if (G.factions.hre?.color === '#2b2b2b') G.factions.hre.color = '#6c7a89'; // the H.R.E.'s old near-black hid the borders
  G.rand = makeRand(G);
  if (!G.events) {
    G.events = initEvents(G);
    G.events.next = Math.max(G.events.next, G.turn + 10);
  } // saves from before the events
  return G;
}
