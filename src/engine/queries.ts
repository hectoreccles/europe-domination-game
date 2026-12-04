// Read-only questions about the state: strength, income, costs, relations.

import { copyArmy, subArmy, total, UNITS, VS } from './army.ts';
import { wall } from './combat.ts';
import { CFG, COURT_BONUS, REBELS } from './config.ts';
import { steep } from './power.ts';
import type { Army, Faction, FactionId, GameState, Kind, ProvIndex, Province } from './types.ts';
import { clamp, pairKey } from './util.ts';

export function owned(G: GameState, f: FactionId) {
  return G.provinces.filter((p) => p.owner === f);
}
export function size(G: GameState, f: FactionId) {
  let n = 0;
  G.provinces.forEach((p) => {
    if (p.owner === f) n++;
  });
  return n;
}
// Strength of one man at quality q: a flat step per level, or a multiplier per level.
export function qualityMult(q: number) {
  return CFG.qualityStep > 1 ? CFG.qualityStep ** q : 1 + CFG.qualityBonus * q;
}
// How well one kind fights the enemy's mix: the matchup table weighted by the enemy's numbers.
export function matchup(k: Kind, vs: Army | null) {
  const m = vs ? total(vs) : 0;
  if (!m) return 1;
  let s = 0;
  for (const j in vs) if (vs[j]) s += VS[k][j] * vs[j];
  return s / m;
}
export function cohesion(u: Army) {
  const m = total(u);
  if (!m) return 1;
  let s = 0;
  for (const k in u) if (u[k]) s += UNITS[k].coh * u[k];
  return s / m;
}
// Strength of an army against a particular enemy: each man's attack or defence value, times how well
// his kind fights the enemy's mix, times quality, less a little when the army's cohesion is poor.
// bo: the owner's boosted kinds (fortune cards), each the extra share it fights with.
export function armyStrength(u: Army, q: number, vs: Army | null, defending: boolean, bo?: Record<string, number> | null) {
  let s = 0,
    b = u.lead ? 1 + (defending ? CFG.leaderDefBoost : CFG.leaderBoost) : 1;
  for (const k in u)
    if (u[k])
      s += u[k] * (defending ? UNITS[k].def : UNITS[k].att) * matchup(k, vs) * (k === 'lead' ? 1 : b) * (bo && bo[k] ? 1 + bo[k] : 1);
  if (bo) s *= 1 + ((defending ? bo._def : bo._att) || 0); // army-wide fortune cards
  return s * qualityMult(q) * (CFG.cohesionFloor + (1 - CFG.cohesionFloor) * cohesion(u));
}
export function attackStrength(u: Army, q: number, vs: Army | null, bo?: Record<string, number> | null) {
  return armyStrength(u, q, vs, false, bo);
}
export function defendStrength(u: Army, q: number, vs: Army | null, bo?: Record<string, number> | null) {
  return armyStrength(u, q, vs, true, bo);
}
export function boostOf(G: GameState, f: FactionId) {
  const F = G && f && G.factions[f];
  return (F && F.boost) || null;
}
// A neutral measure of an army with nobody in particular to fight: the mean of attack and defence.
export function strengthOf(u: Army, q: number) {
  if (typeof u === 'number') return u * qualityMult(q);
  let s = 0,
    b = u.lead ? 1 + (CFG.leaderBoost + CFG.leaderDefBoost) / 2 : 1;
  for (const k in u) if (u[k]) s += ((u[k] * (UNITS[k].att + UNITS[k].def)) / 2) * (k === 'lead' ? 1 : b);
  return s * qualityMult(q);
}
export function provStrength(p: Province) {
  return strengthOf(p.u, p.q);
}
export function factionStrength(G: GameState, f: FactionId) {
  let s = 0;
  G.provinces.forEach((p) => {
    if (p.owner === f) s += provStrength(p);
  });
  return s;
}
export function income(G: GameState, f: FactionId) {
  return grossIncome(G, f) * efficiency(G, f);
}
// The gold a power collects each turn: its income, plus the computer courts' bonus on Extremely Hard and above.
export function levelBonus(G: GameState) {
  const k = COURT_BONUS[G.difficulty];
  return k ? (CFG[k] as number) : 0;
}
export function courtBonus(G: GameState, f: FactionId) {
  return G.factions[f].isPlayer ? 0 : levelBonus(G);
}
export function revenue(G: GameState, f: FactionId) {
  return income(G, f) * (1 + courtBonus(G, f));
}
export function taxRate(G: GameState) {
  return steep(G) ? CFG.taxVeryHard : G.difficulty === 'hard' ? CFG.taxHard : CFG.tax;
}
export function grossIncome(G: GameState, f: FactionId) {
  let g = 0;
  G.provinces.forEach((p) => {
    if (p.owner === f) g += provIncome(p);
  });
  return g;
}
// Large realms are harder to govern: every point of income past taxFree costs a little of all income.
export function keepShare(land: number, n: number, rate?: number, free?: number) {
  const x = Math.max(0, n - CFG.sprawlFree);
  return (
    1 /
    (1 + (rate == null ? CFG.tax : rate) * Math.max(0, land - (free == null ? CFG.taxFree : free)) + CFG.sprawl * x + CFG.sprawl2 * x * x)
  );
}
// The land's wealth: what the realm's provinces would pay undeveloped, less unrest. The tax is reckoned on this.
export function landWealth(G: GameState, f: FactionId) {
  let w = 0;
  G.provinces.forEach((p) => {
    if (p.owner === f) w += p.wealth * settled(p);
  });
  return w;
}
// The tax is reckoned on the land's wealth: conquest raises it, development does not.
export function taxBase(G: GameState, f: FactionId) {
  return landWealth(G, f);
}
export function efficiency(G: GameState, f: FactionId) {
  return keepShare(taxBase(G, f), size(G, f), taxRate(G), taxFreeOf(G, f));
}
// The land a realm holds free of tax: CFG.taxFree, plus any royal charters.
export function taxFreeOf(G: GameState, f: FactionId) {
  const F = G.factions[f];
  return CFG.taxFree + ((F && F.charter) || 0);
}
// What the realm keeps of one more gold of production, for judging what development is worth:
// development adds no land, so it keeps the realm's tax share.
export function marginalKeep(G: GameState, f: FactionId) {
  return efficiency(G, f);
}
// Gold the treasury will lose to waste at the start of next turn if it holds this much.
export function hoardLoss(gold: number) {
  return Math.max(0, gold - CFG.hoardFree) * CFG.hoardTax;
}
export function provIncome(p: Province) {
  return (
    p.wealth *
    (1 + 0.5 * (p.level - 1)) *
    settled(p) *
    ((p.famine ?? 0) > 0 ? 1 - CFG.harvestCut : 1) *
    ((p.plague ?? 0) > 0 ? 1 - ((CFG.plagueCut as number) || 0) : 1)
  );
}
// Share of its income a newly conquered province pays while it settles.
export function settled(p: Province) {
  const unrest = p.unrest ?? 0;
  if (!(unrest > 0)) return 1;
  return CFG.unrestRamp ? CFG.unrestStart + (1 - CFG.unrestStart) * (1 - unrest / CFG.unrestTurns) : CFG.unrestStart;
}
export function totalMen(G: GameState, f: FactionId) {
  let n = 0;
  G.provinces.forEach((p) => {
    if (p.owner === f) n += p.men;
  });
  return n;
}
// Upkeep per turn of an army: each kind at its own rate.
export function upkeepOf(u: Army) {
  let s = 0;
  for (const k in u) if (u[k]) s += u[k] * (CFG.upkeepByKind ? UNITS[k].up : 1);
  return s * CFG.upkeep;
}
export function upkeep(G: GameState, f: FactionId) {
  let s = 0;
  G.provinces.forEach((p) => {
    if (p.owner === f) s += upkeepOf(p.u);
  });
  return s;
}
// The army's size for budgeting: its upkeep in plain soldiers.
export function force(G: GameState, f: FactionId) {
  return upkeep(G, f) / CFG.upkeep;
}
export function atWar(G: GameState, a: FactionId, b: FactionId) {
  return !!G.wars[pairKey(a, b)];
}
export function allied(G: GameState, a: FactionId, b: FactionId) {
  return !!G.alliances[pairKey(a, b)];
}
export function hostile(G: GameState, a: FactionId, b: FactionId) {
  return b === REBELS || a === REBELS || atWar(G, a, b);
}
// The men of a province who may march this turn: everyone but this turn's recruits.
export function availableArmy(p: Province) {
  return subArmy(copyArmy(p.u), p.fresh || {});
}
export function available(p: Province) {
  return total(availableArmy(p));
}
export function improveCost(p: Province) {
  return Math.round(CFG.improveFlat + p.wealth * (CFG.improveBase + CFG.improvePerLevel * p.level));
}
export function techCost(F: Faction) {
  return Math.round(CFG.techBase * (F.tech + 1) ** CFG.techPow);
}
// Price of one man of a kind at the faction's quality.
export function unitCost(F: Faction, k: Kind) {
  return Math.max(1, Math.round(UNITS[k].cost * (1 + CFG.qualityPrice * F.tech) * (F.cheap && F.cheap[k] ? 1 - F.cheap[k] : 1)));
}
export function manCost(F: Faction) {
  return unitCost(F, 'spear');
} // the price of a plain soldier, for budgeting
export function armyCost(F: Faction, u: Army) {
  let s = 0;
  for (const k in u) if (u[k]) s += u[k] * unitCost(F, k);
  return s;
}
export function allies(G: GameState, f: FactionId) {
  return G.order.filter((o) => o !== f && allied(G, f, o));
}
export function enemies(G: GameState, f: FactionId) {
  return G.order.filter((o) => o !== f && atWar(G, f, o));
}
export function borders(G: GameState, a: FactionId, b: FactionId) {
  return G.provinces.some((p) => p.owner === a && p.adj.some((j) => G.provinces[j].owner === b));
}
export function winProb(att: number, def: number) {
  if (def <= 0) return 1;
  if (att <= 0) return 0;
  const a = att ** CFG.battlePower,
    d = def ** CFG.battlePower;
  return a / (a + d);
}
// A garrison's defence against no enemy in particular, from its walls. Developed provinces have better walls.
export function defenceOf(p: Province, G: GameState) {
  return defendStrength(p.u, p.q, null, boostOf(G, p.owner)) * wall(p);
}
export function holding(p: Province) {
  return defendStrength(p.u, p.q, null);
}

/** How many of province i's neighbours f holds: its roads out through f's own land. */
export function roadsOut(G: GameState, f: FactionId, i: ProvIndex) {
  return G.provinces[i].adj.filter((j) => G.provinces[j].owner === f).length;
}
export function log(G: GameState, type: string, text: string, who: FactionId[], where?: ProvIndex | null) {
  if (G.sim) return; // a simulation copy keeps no log
  G.log.push({ turn: G.turn, type: type, text: text, who: who || [], where: where });
  if (G.log.length > 4000) G.log.splice(0, 1000);
}
export function fname(G: GameState, f: FactionId) {
  return f === REBELS ? 'Rebels' : G.factions[f].name;
}
export function changeRel(G: GameState, a: FactionId, b: FactionId, d: number) {
  if (a !== b && G.rel[a] && G.rel[a][b] != null) G.rel[a][b] = clamp(G.rel[a][b] + d, -100, 100);
}
