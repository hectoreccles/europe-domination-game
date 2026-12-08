// Victory, by dominance or by holding all of Europe, and eliminating courts.

import { REBELS } from './config.ts';
import { hegemonTest, victoryBar } from './power.ts';
import { fname, log } from './queries.ts';
import type { FactionId, GameState } from './types.ts';

export function dominance(G: GameState, f: FactionId) {
  const t = hegemonTest(G, f);
  return { share: t.share, ratio: t.ratio, rival: t.rival, met: t.share >= victoryBar(G).share && t.ratio >= victoryBar(G).ratio };
}
export function claimVictory(G: GameState, f: FactionId) {
  if (G.winner || !dominance(G, f).met) return false;
  G.winner = f;
  G.earlyWin = true;
  log(G, 'victory', `${fname(G, f)} are the undisputed masters of Europe. The other courts bow to them.`, [f]);
  return true;
}

export function eliminate(G: GameState, f: FactionId, by: FactionId) {
  const F = G.factions[f];
  F.alive = false;
  Object.keys(G.wars)
    .concat(Object.keys(G.alliances))
    .forEach((k) => {
      if (k.split('|').indexOf(f) >= 0) {
        delete G.wars[k];
        delete G.alliances[k];
      }
    });
  log(G, 'fall', `${fname(G, f)} have been destroyed by ${fname(G, by)}.`, [f, by]);
}

// The end of every turn: a court that holds all of Europe, or that dominates it (see dominance), has won.
export function checkVictory(G: GameState) {
  if (G.winner) return;
  for (const f of G.order) if (G.factions[f].alive && claimVictory(G, f)) return;
  const o = G.provinces[0].owner;
  if (o === REBELS) return;
  if (G.provinces.every((p) => p.owner === o)) {
    G.winner = o;
    log(G, 'victory', `${fname(G, o)} dominate all of Europe!`, [o]);
  }
}
