// Dominance, claiming victory and eliminating courts.

import { CFG, REBELS } from './config.ts';
import { balanced, fullHegemon, hegemonTest, victoryBar } from './power.ts';
import { atWar, borders, fname, income, log, size } from './queries.ts';
import type { FactionId, GameState } from './types.ts';

// How close a faction is to an unassailable lead.
// A court's rival among its neighbours (or null), worked out once a turn.
export function balRival(G: GameState, f: FactionId) {
  if (!CFG.bal || !balanced(G) || !f || !G.factions[f] || !G.factions[f].alive || G.factions[f].isPlayer || G.factions[f].external)
    return null;
  const C = (G._bal = G._bal && G._bal.turn === G.turn ? G._bal : ({ turn: G.turn } as NonNullable<GameState['_bal']>));
  if (f in C) return C[f];
  let fh = fullHegemon(G),
    R = null;
  if (fh && fh !== f && borders(G, f, fh)) R = fh;
  else {
    let past = G.history[Math.max(0, G.history.length - 1 - CFG.nbWindow)],
      mi = income(G, f) + 1,
      S = mi,
      best = null,
      bi = 0;
    G.order.forEach((o) => {
      if (o === f || !G.factions[o].alive || G.factions[o].external || !borders(G, f, o)) return;
      const v = income(G, o);
      S += v;
      if (v > bi) {
        bi = v;
        best = o;
      }
    });
    if (best && past && bi >= CFG.balRatio * mi && bi >= CFG.balShare * S && size(G, best) - (past.sizes[best] || 0) >= CFG.balGrow)
      R = best;
  }
  return (C[f] = R);
}
// x shares f's rival: it borders the rival or fights it.
export function balPartner(G: GameState, f: FactionId, x: FactionId) {
  const R = balRival(G, f);
  return !!R && x !== R && x !== f && G.factions[x].alive && !G.factions[x].isPlayer && (borders(G, x, R) || atWar(G, x, R));
}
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

export function checkVictory(G: GameState) {
  if (G.winner) return;
  const o = G.provinces[0].owner;
  if (o === REBELS) return;
  if (G.provinces.every((p) => p.owner === o)) {
    G.winner = o;
    log(G, 'victory', `${fname(G, o)} dominate all of Europe!`, [o]);
  }
}
