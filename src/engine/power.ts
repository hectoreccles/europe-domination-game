// The balance of power: the leading court, and how far ahead it is.

import { CFG, REBELS } from './config.ts';
import { income, provIncome } from './queries.ts';
import type { FactionId, GameState } from './types.ts';
import { clamp } from './util.ts';

// The two lines a power must cross to win outright before Europe is all its own.
export function victoryBar(_G: GameState) {
  return { share: CFG.victoryShare, ratio: CFG.victoryRatio };
}

// The power far enough ahead that the rest start to band together against it, whoever plays it.
// G.alarm says how hard they push: 0 at balanceLow, 1 at the hegemon line, 2 at balanceHigh.
// On Easy there is none: every court looks after itself.
export function findHegemon(G: GameState) {
  G.alarm = 0;
  if (G.difficulty === 'easy') return null;
  let best: FactionId | null = null;
  G.order.forEach((f) => {
    if (G.factions[f].alive && (!best || income(G, f) > income(G, best))) best = f;
  });
  if (!best) return null;
  G.alarm = hegemonTest(G, best).alarm;
  return G.alarm > 0 ? best : null;
}
// How strongly the courts act against the leader. Saves from before the alarm was gradual have none stored.
export function alarm(G: GameState) {
  return G.hegemon ? (G.alarm != null ? G.alarm : 1) : 0;
}
// The leader once the alarm has passed its midpoint: the hegemon proper.
export function fullHegemon(G: GameState) {
  return alarm(G) >= 1 ? G.hegemon : null;
}
// How close a faction is to becoming hegemon: its share of the map's income, and
// its income against the next biggest earner's, all after the cost of a large realm.
export function hegemonTest(G: GameState, f: FactionId) {
  let total = 0,
    next = 0,
    rival = null,
    mine = income(G, f);
  G.provinces.forEach((p) => {
    if (p.owner === REBELS) total += provIncome(p);
  });
  G.order.forEach((o) => {
    const v = income(G, o);
    total += v;
    if (o !== f && v > next) {
      next = v;
      rival = o;
    }
  });
  const share = total ? mine / total : 0,
    ratio = next ? mine / next : mine ? 99 : 0;
  const a = ratio >= CFG.balanceRatio ? 2 * clamp((share - CFG.balanceLow) / (CFG.balanceHigh - CFG.balanceLow), 0, 1) : 0;
  return { share: share, ratio: ratio, rival: rival, alarm: a, met: a >= 1 };
}
