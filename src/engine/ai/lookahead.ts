// @ts-nocheck: typed in a later pass
// Two-turn lookahead: testing plan variants against predicted replies.
import { underAttack } from './assess.ts';
import { gene } from './brains.ts';
import { VARIANTS, aiMilitary } from './military.ts';
import { copyArmy } from '../army.ts';
import { CFG, REBELS } from '../config.ts';
import { atWar, provStrength } from '../queries.ts';
import { resolveOrders } from '../resolve.ts';
import { makeRand } from '../util.ts';

export function cloneState(G) {
  const C = {
    turn: G.turn,
    cfg: CFG,
    rs: G.rs,
    player: G.player,
    winner: G.winner,
    hegemon: G.hegemon,
    alarm: G.alarm,
    difficulty: G.difficulty,
    provinces: G.provinces.map((p) => ({
      i: p.i,
      id: p.id,
      name: p.name,
      wealth: p.wealth,
      level: p.level,
      owner: p.owner,
      men: p.men,
      u: copyArmy(p.u),
      q: p.q,
      fresh: copyArmy(p.fresh || {}),
      adj: p.adj,
      unrest: p.unrest,
      prev: p.prev,
      prevTurn: p.prevTurn,
    })),
    factions: {},
    order: G.order,
    rel: {},
    base: G.base,
    wars: copy(G.wars),
    alliances: copy(G.alliances),
    truces: copy(G.truces),
    orders: [],
    reports: [],
    log: [],
    history: [],
    proposals: [],
    marches: [],
    marchSeq: 0,
    threat: G.threat,
    pending: null,
  };
  G.order.forEach((f) => {
    const F = G.factions[f],
      D = {};
    for (const k in F) D[k] = F[k];
    D.lastGain = copy(F.lastGain);
    D.lastLoss = copy(F.lastLoss);
    C.factions[f] = D;
    C.rel[f] = copy(G.rel[f]);
  });
  C.rand = makeRand(C);
  C.clone = true;
  return C;
}
export function copy(o) {
  const r = {};
  for (const k in o) r[k] = o[k];
  return r;
}

// A power's position in gold terms: land is worth ten turns of its income,
// armies what they cost; enemy armies count against it.
export function evaluate(G, f) {
  if (!G.factions[f].alive) return -1e5;
  let v = 0,
    eLand = gene(G, f, 'evalLand'),
    eArmy = gene(G, f, 'evalArmy'),
    eEnemy = gene(G, f, 'evalEnemy');
  G.provinces.forEach((p) => {
    if (p.owner === f) v += p.wealth * (1 + 0.5 * (p.level - 1)) * eLand + provStrength(p) * eArmy;
    else if (p.owner !== REBELS && atWar(G, f, p.owner)) v -= provStrength(p) * eEnemy;
  });
  return v;
}

export function predictOthers(C, f) {
  C.order.forEach((o) => {
    if (o !== f && C.factions[o].alive) aiMilitary(C, o);
  });
}

export function aiMilitaryLookahead(G, f) {
  const base = cloneState(G);
  base.planner = f;
  predictOthers(base, f); // what everyone else will probably do
  const predicted = base.orders.slice();
  let best = null,
    bestScore = -Infinity,
    firstTarget = null,
    hit = underAttack(G, f).length > 0;
  VARIANTS.forEach((v, vi) => {
    let opts = v;
    if (hit && (v.noAttack || v.threshDelta > 0)) return; // under attack: no sitting it out
    if (v.skipFirst) {
      if (firstTarget == null) return;
      opts = { skip: [firstTarget] };
    }
    let score = 0;
    for (let s = 0; s < CFG.lookaheadSamples; s++) {
      const C = cloneState(base);
      C.planner = f;
      C.orders = predicted.map((o) => {
        const c = copy(o);
        c.u = copyArmy(o.u);
        return c;
      });
      C.rs = (G.rs ^ (0x9e3779b9 * (s + 1))) | 0;
      const took = aiMilitary(C, f, opts);
      if (vi === 0 && s === 0) firstTarget = took[0] != null ? took[0] : null;
      resolveOrders(C);
      // Everyone's replies next turn.
      C.turn++;
      C.provinces.forEach((p) => {
        if (p.unrest > 0) p.unrest--;
        p.fresh = {};
      });
      C.order.forEach((o) => {
        if (C.factions[o].alive) aiMilitary(C, o);
      });
      resolveOrders(C);
      score += evaluate(C, f);
    }
    score /= CFG.lookaheadSamples;
    if (vi === 0) score += 5; // prefer the standard plan when it is a near tie
    if (score > bestScore) {
      bestScore = score;
      best = opts;
    }
  });
  G.factions[f].lastPlan = VARIANTS.indexOf(best) >= 0 ? VARIANTS.indexOf(best) : 5;
  aiMilitary(G, f, best);
}
