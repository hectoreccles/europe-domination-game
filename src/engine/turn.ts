// The turn cycle: start of turn, end of turn, and the player's battle decisions.

import { dearest } from './actions.ts';
import { type Courts, idleCourts } from './agent.ts';
import { drawArmy, syncMen, total, UNITS } from './army.ts';
import { expireOffers, lastingCards } from './cards.ts';
import { assaultOdds } from './combat.ts';
import { CFG, REBELS } from './config.ts';
import { resolveDiplomacy } from './diplomacy.ts';
import { eventsTurn, famineTurn, plagueTurn } from './events.ts';
import { marchStep } from './marches.ts';
import { alarm, findHegemon, fullHegemon, hegemonTest } from './power.ts';
import { availableArmy, factionStrength, hoardLoss, income, owned, provIncome, revenue, size, upkeep } from './queries.ts';
import { beginResolve, finishResolve, retreatOption, runSieges } from './resolve.ts';
import type { Army, FactionId, GameState, HistoryEntry, ProvIndex } from './types.ts';

export function startTurn(G: GameState) {
  G.turn++;
  G.provinces.forEach((p) => {
    p.fresh = {};
    // Rebel land slowly musters more levies, now and then a spearman among them.
    if (p.owner === REBELS && p.men < (3 + p.wealth) * CFG.rebelLevy * (1 + CFG.rebelMaa) && G.rand() < 0.25 * Math.min(2, CFG.rebelLevy)) {
      const rr = G.rand() * (1 + CFG.rebelMaa),
        k = rr < CFG.rebelMaa ? 'maa' : rr < CFG.rebelMaa + 0.15 ? 'spear' : 'peas';
      p.u[k] = (p.u[k] || 0) + 1;
      syncMen(p);
    }
    if (p.unrest! > 0) p.unrest!--; // undefined > 0 is false
  });
  eventsTurn(G);
  G.order.forEach((f) => {
    const F = G.factions[f];
    if (!F.alive) return;
    F.waste = hoardLoss(F.gold); // judged on what was left in the treasury at the end of the turn
    lastingCards(G, f);
    F.gold += revenue(G, f) - upkeep(G, f) - F.waste;
    // Unpaid troops desert, the dearest to keep first, from the biggest garrisons.
    while (F.gold < 0) {
      const ps = owned(G, f).sort((a, b) => b.men - a.men);
      if (!ps.length || ps[0].men <= 0) {
        F.gold = 0;
        break;
      }
      const dp = ps[0],
        dk = dearest(dp.u);
      if (!dk) {
        F.gold = 0;
        break;
      }
      dp.u[dk]--;
      if (!dp.u[dk]) delete dp.u[dk];
      syncMen(dp);
      F.gold += UNITS[dk].cost;
    }
  });
  famineTurn(G);
  plagueTurn(G);
  Object.keys(G.truces).forEach((k) => {
    if (G.truces[k] <= G.turn) delete G.truces[k];
  });
  // Marching armies take their next step; a march ends on arrival or when the road is cut.
  G.marches = (G.marches || []).filter((m) => {
    const p = G.provinces[m.at];
    if (m.at === m.to || p.owner !== m.f || !G.factions[m.f].alive) return false;
    const have = availableArmy(p),
      want = m.u || drawArmy(have, m.men),
      u: Army = {};
    for (const k in want) {
      const n = Math.min(want[k], have[k] || 0);
      if (n > 0) u[k] = n;
    }
    m.u = u;
    m.men = total(u);
    return m.men > 0 && !!marchStep(G, m);
  });
  G.hegemon = findHegemon(G);
}

export function snapshot(G: GameState) {
  return { men: G.provinces.map((p) => p.men), owner: G.provinces.map((p) => p.owner) };
}
/**
 * Ends the turn: the courts no person plays make their moves (see agent.ts), the turn's diplomacy is settled,
 * then every order is carried out. Returns true when the turn is waiting on the player to choose, for each
 * attacked province with a way out, whether its garrison stands or falls back (see pendingBattle and
 * decide); otherwise the turn is complete.
 */
export function endTurn(G: GameState, courts: Courts = idleCourts) {
  if (G.winner) return false;
  if (G.pending) {
    finishTurn(G);
    return false;
  }
  G.was = snapshot(G); // the map as it stood when the orders were given
  courts(G);
  expireOffers(G);
  resolveDiplomacy(G);
  if (beginResolve(G)) return true;
  finishTurn(G);
  return false;
}
export function finishTurn(G: GameState) {
  finishResolve(G);
  G.order.forEach((f) => {
    const F = G.factions[f];
    F.peakSize = Math.max(F.peakSize, size(G, f));
  });
  recordHistory(G);
  if (!G.winner) startTurn(G);
}
// The player's answer for province i: `to` is the province to fall back to, or null to stand and fight.
// The turn then carries on to the next province of the player's that needs an answer, returning true,
// or to its end, returning false.
export function decide(G: GameState, i: ProvIndex, to: ProvIndex | null) {
  const P = G.pending;
  if (!P) return false;
  const k = P.queue.indexOf(i);
  if (k < 0) return P.queue.length > 0;
  P.queue.splice(k, 1);
  if (to != null) P.decisions[i] = to;
  if (runSieges(G)) return true;
  finishTurn(G);
  return false;
}
// The battle the turn is waiting at: the attackers, the odds and the way out.
export function pendingBattle(G: GameState) {
  const P = G.pending;
  if (!P || !P.queue.length) return null;
  const i = P.queue[0],
    t = G.provinces[i],
    atk = P.armies[i];
  return {
    where: i,
    left: P.queue.length,
    retreat: retreatOption(G, t, atk, P.targets),
    attackers: atk.map((a) => ({
      f: a.f,
      u: a.u,
      men: a.men,
      q: a.q,
      from: a.from.map((s) => s.p),
      sources: a.from.map((s) => ({ p: s.p, men: s.men, u: s.u })),
      chance: assaultOdds(G, a.u, a.q, t, a.f).chance,
    })),
  };
}

export function recordHistory(G: GameState) {
  const h = { turn: G.turn, sizes: {}, strength: {}, gold: {} } as HistoryEntry; // the rest is filled in below
  G.order.forEach((f) => {
    h.sizes[f] = size(G, f);
    h.strength[f] = Math.round(factionStrength(G, f));
    h.gold[f] = Math.round(G.factions[f].gold);
  });
  h.sizes[REBELS] = size(G, REBELS);
  // For the chart's tooltip: the top earner's share of the map's income, and its lead over the next.
  let total = 0;
  const inc: Record<FactionId, number> = {};
  G.provinces.forEach((p) => {
    if (p.owner === REBELS) total += provIncome(p);
  });
  G.order.forEach((f) => {
    inc[f] = income(G, f);
    total += inc[f];
  });
  h.topShare = 0;
  G.order.forEach((f) => {
    const sh = total ? (inc[f] || 0) / total : 0,
      F = G.factions[f];
    if (sh > h.topShare) {
      h.topShare = sh;
      h.topEarner = f;
    }
    F.peakShare = Math.max(F.peakShare || 0, sh); // for the record of past games
  });
  if (h.topEarner) h.topRatio = Math.round(hegemonTest(G, h.topEarner).ratio * 100) / 100;
  h.hegemon = fullHegemon(G) as FactionId | null;
  h.alarm = G.hegemon ? Math.round(alarm(G) * 100) / 100 : 0;
  if (h.hegemon) G.factions[h.hegemon].hegTurns = (G.factions[h.hegemon].hegTurns || 0) + 1;
  G.history.push(h);
}
