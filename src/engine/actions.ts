// Spending: developing provinces, unit quality, and raising troops.

import { canRaise, presetMix, syncMen, total, UNITS } from './army.ts';
import { CFG } from './config.ts';
import { fname, improveCost, log, techCost, unitCost } from './queries.ts';
import type { Army, Faction, FactionId, GameState, Kind, Mix, ProvIndex } from './types.ts';

export function improve(G: GameState, f: FactionId, idx: ProvIndex) {
  const p = G.provinces[idx],
    F = G.factions[f];
  if (p.owner !== f || p.level >= CFG.levelMax) return false;
  const c = improveCost(p);
  if (F.gold < c) return false;
  F.gold -= c;
  p.level++;
  return true;
}
export function upgradeTech(G: GameState, f: FactionId) {
  const F = G.factions[f];
  if (F.tech >= CFG.techMax) return false;
  const c = techCost(F);
  if (F.gold < c) return false;
  F.gold -= c;
  F.tech++;
  log(G, 'tech', `${fname(G, f)} can now raise quality ${F.tech} troops.`, [f]);
  return true;
}
// Raise n men of one kind in a province. Returns how many were raised. recruit(G, f, idx, n) with no kind
// raises them in the faction's Balanced mix.
export function recruit(G: GameState, f: FactionId, idx: ProvIndex, kind: Kind, n: number) {
  if (typeof kind === 'number') return recruitMix(G, f, idx, presetMix(G, f, 'balanced'), kind);
  const p = G.provinces[idx],
    F = G.factions[f];
  if (p.owner !== f || !canRaise(F, kind)) return 0;
  const c = unitCost(F, kind);
  n = Math.min(Math.floor(n), Math.floor(F.gold / c));
  if (n <= 0) return 0;
  F.gold -= n * c;
  p.q = (p.q * p.men + F.tech * n) / (p.men + n);
  p.u[kind] = (p.u[kind] || 0) + n;
  syncMen(p);
  if (CFG.recruitDelay) {
    p.fresh = p.fresh || {};
    p.fresh[kind] = (p.fresh[kind] || 0) + n;
  } // they defend at once but march only from next turn
  return n;
}
// The kind of the mix furthest below its share of what has been bought, among those the budget can still pay for.
export function nextKind(F: Faction, mix: Mix, bought: Army, budget: number) {
  let tot = 0,
    nb = 0,
    k: Kind,
    best = null,
    bestGap = -Infinity;
  for (k in mix) tot += mix[k];
  for (k in bought) nb += bought[k];
  for (k in mix) {
    if (!mix[k] || !canRaise(F, k) || unitCost(F, k) > budget) continue;
    const gap = mix[k] / tot - (bought[k] || 0) / Math.max(1, nb);
    if (gap > bestGap) {
      bestGap = gap;
      best = k;
    }
  }
  return best;
}
// The men by kind that n recruits in a mix would be, as far as `budget` gold goes, and what they cost.
export function planMix(F: Faction, mix: Mix, n: number, budget: number) {
  const bought: Army = {};
  let cost = 0;
  for (let i = 0; i < n; i++) {
    const k = nextKind(F, mix, bought, budget - cost);
    if (!k) break;
    bought[k] = (bought[k] || 0) + 1;
    cost += unitCost(F, k);
  }
  return { u: bought, cost: cost, men: total(bought) };
}
// Raise up to n men in a mix (Offensive, Balanced, Defensive or any other). Returns how many were raised.
export function recruitMix(G: GameState, f: FactionId, idx: ProvIndex, mix: Mix, n: number) {
  const F = G.factions[f],
    plan = planMix(F, mix, Math.floor(n), F.gold);
  let got = 0;
  for (const k in plan.u) got += recruit(G, f, idx, k, plan.u[k]);
  return got;
}

export function dearest(u: Army) {
  let best = null;
  for (const k in u) if (u[k] > 0 && k !== 'lead' && (best == null || UNITS[k].up > UNITS[best].up)) best = k;
  return best;
}
