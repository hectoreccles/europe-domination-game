// The balance of power: the leading court, alarm, and coalitions against it.

import { aiv } from './ai/brains.ts';
import { CFG, COURT_BONUS, REBELS } from './config.ts';
import { atWar, borders, factionStrength, income, provIncome, size } from './queries.ts';
import type { FactionId, GameState } from './types.ts';
import { clamp } from './util.ts';

// Every level up to Very Hard treats the player like any other power. Every level above Easy has the balance of power.
export function balanced(G: GameState) {
  return G.difficulty !== 'easy';
}
export function steep(G: GameState) {
  return G.difficulty === 'veryhard' || !!COURT_BONUS[G.difficulty];
}
// The two lines a power must cross to claim an early victory on this game's level.
export function victoryBar(_G: GameState) {
  return { share: CFG.victoryShare, ratio: CFG.victoryRatio };
}

// The power far enough ahead that the rest start to band together against it, whoever plays it.
// G.alarm says how hard they push: 0 at balanceLow, 1 at the hegemon line, 2 at balanceHigh.
export function findHegemon(G: GameState) {
  G.alarm = 0;
  if (!balanced(G)) return null;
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
  return balanced(G) && alarm(G) >= 1 ? G.hegemon : null;
}
// The power court f fears as Europe's leader, and how much: the hegemon and alarm(G), or with rise the top earner
// from riseLow, whichever alarms it more.
export function threatOf(G: GameState, f: FactionId) {
  let h = balanced(G) ? G.hegemon : null,
    a = h ? alarm(G) : 0;
  if (f && balanced(G) && aiv(G, f, 'rise')) {
    if (!G._rise || G._rise.turn !== G.turn) {
      let best: FactionId | null = null;
      G.order.forEach((o) => {
        if (G.factions[o].alive && (!best || income(G, o) > income(G, best))) best = o;
      });
      const t = best ? hegemonTest(G, best) : null,
        ra = t && t.ratio >= CFG.balanceRatio ? 2 * clamp((t.share - CFG.riseLow) / (CFG.riseHigh - CFG.riseLow), 0, 1) : 0;
      G._rise = { turn: G.turn, h: ra > 0 ? best : null, a: ra };
    }
    const rise = G._rise!;
    if (rise.h && rise.a > a) {
      h = rise.h;
      a = rise.a;
    }
  }
  if (f && balanced(G) && aiv(G, f, 'nbr') && G.factions[f].alive) {
    const NB = (G._nbr = G._nbr && G._nbr.turn === G.turn ? G._nbr : ({ turn: G.turn } as NonNullable<GameState['_nbr']>));
    if (!NB[f]) {
      let past = G.history[Math.max(0, G.history.length - 1 - CFG.nbWindow)],
        mi = income(G, f) + 1,
        nb: { h: FactionId | null; a: number } = { h: null, a: 0 };
      G.order.forEach((o) => {
        if (o === f || !G.factions[o].alive || !past || size(G, o) - (past.sizes[o] || 0) < CFG.nbGrow || !borders(G, f, o)) return;
        const na = 2 * clamp((income(G, o) / mi - CFG.nbLow) / (CFG.nbHigh - CFG.nbLow), 0, 1);
        if (na > nb.a) nb = { h: o, a: na };
      });
      NB[f] = nb;
    }
    if (NB[f].h && NB[f].a > a) {
      h = NB[f].h;
      a = NB[f].a;
    }
  }
  // loc: a neighbour that dominates its own region, judged the same way whoever plays it.
  if (f && balanced(G) && aiv(G, f, 'loc') && G.factions[f].alive && !G.factions[f].isPlayer) {
    const LC = (G._loc = G._loc && G._loc.turn === G.turn ? G._loc : { turn: G.turn, rs: {} });
    G.order.forEach((o) => {
      if (o === f || !G.factions[o].alive || G.factions[o].external || !borders(G, f, o)) return;
      if (!(o in LC.rs)) {
        let mine = income(G, o),
          sum = mine;
        G.order.forEach((x) => {
          if (x !== o && G.factions[x].alive && !G.factions[x].external && borders(G, x, o)) sum += income(G, x);
        });
        LC.rs[o] = sum ? mine / sum : 0;
      }
      const la = 2 * clamp((LC.rs[o] - CFG.locLow) / (CFG.locHigh - CFG.locLow), 0, 1);
      if (la > a) {
        h = o;
        a = la;
      }
    });
  }
  return { h: h, a: a };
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
// Powers at war with o, and their combined strength.
export function coalitionAgainst(G: GameState, o: FactionId, extra?: FactionId | null) {
  let s = 0;
  G.order.forEach((x) => {
    if (x !== o && G.factions[x].alive && (atWar(G, x, o) || x === extra)) s += factionStrength(G, x);
  });
  return s;
}
