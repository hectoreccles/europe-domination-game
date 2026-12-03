// @ts-nocheck: typed in a later pass
// Read-only questions about the state: strength, income, costs, relations.
import { UNITS, VS, copyArmy, subArmy, total } from './army.ts';
import { wall } from './combat.ts';
import { CFG, COURT_BONUS, REBELS } from './config.ts';
import { steep } from './power.ts';
import { clamp, pairKey } from './util.ts';

export function owned(G, f) {
  return G.provinces.filter((p) => p.owner === f);
}
export function size(G, f) {
  let n = 0;
  G.provinces.forEach((p) => {
    if (p.owner === f) n++;
  });
  return n;
}
// Strength of one man at quality q: a flat step per level, or a multiplier per level.
export function qualityMult(q) {
  return CFG.qualityStep > 1 ? Math.pow(CFG.qualityStep, q) : 1 + CFG.qualityBonus * q;
}
// How well one kind fights the enemy's mix: the matchup table weighted by the enemy's numbers.
export function matchup(k, vs) {
  const m = vs ? total(vs) : 0;
  if (!m) return 1;
  let s = 0;
  for (const j in vs) if (vs[j]) s += VS[k][j] * vs[j];
  return s / m;
}
export function cohesion(u) {
  const m = total(u);
  if (!m) return 1;
  let s = 0;
  for (const k in u) if (u[k]) s += UNITS[k].coh * u[k];
  return s / m;
}
// Strength of an army against a particular enemy: each man's attack or defence value, times how well
// his kind fights the enemy's mix, times quality, less a little when the army's cohesion is poor.
// bo: the owner's boosted kinds (fortune cards), each the extra share it fights with.
export function armyStrength(u, q, vs, defending, bo) {
  let s = 0,
    b = u.lead ? 1 + (defending ? CFG.leaderDefBoost : CFG.leaderBoost) : 1;
  for (const k in u)
    if (u[k])
      s += u[k] * (defending ? UNITS[k].def : UNITS[k].att) * matchup(k, vs) * (k === 'lead' ? 1 : b) * (bo && bo[k] ? 1 + bo[k] : 1);
  if (bo) s *= 1 + ((defending ? bo._def : bo._att) || 0); // army-wide fortune cards
  return s * qualityMult(q) * (CFG.cohesionFloor + (1 - CFG.cohesionFloor) * cohesion(u));
}
export function attackStrength(u, q, vs, bo) {
  return armyStrength(u, q, vs, false, bo);
}
export function defendStrength(u, q, vs, bo) {
  return armyStrength(u, q, vs, true, bo);
}
export function boostOf(G, f) {
  const F = G && f && G.factions[f];
  return (F && F.boost) || null;
}
// A neutral measure of an army with nobody in particular to fight: the mean of attack and defence.
export function strengthOf(u, q) {
  if (typeof u === 'number') return u * qualityMult(q);
  let s = 0,
    b = u.lead ? 1 + (CFG.leaderBoost + CFG.leaderDefBoost) / 2 : 1;
  for (const k in u) if (u[k]) s += ((u[k] * (UNITS[k].att + UNITS[k].def)) / 2) * (k === 'lead' ? 1 : b);
  return s * qualityMult(q);
}
export function provStrength(p) {
  return strengthOf(p.u, p.q);
}
export function factionStrength(G, f) {
  let s = 0;
  G.provinces.forEach((p) => {
    if (p.owner === f) s += provStrength(p);
  });
  return s;
}
export function income(G, f) {
  return grossIncome(G, f) * efficiency(G, f);
}
// The gold a power collects each turn: its income, plus the computer courts' bonus on Extremely Hard and above.
export function levelBonus(G) {
  const k = COURT_BONUS[G.difficulty];
  return k ? CFG[k] : 0;
}
export function courtBonus(G, f) {
  return G.factions[f].isPlayer ? 0 : levelBonus(G);
}
export function revenue(G, f) {
  return income(G, f) * (1 + courtBonus(G, f));
}
export function taxRate(G) {
  return steep(G) ? CFG.taxVeryHard : G.difficulty === 'hard' ? CFG.taxHard : CFG.tax;
}
export function grossIncome(G, f) {
  let g = 0;
  G.provinces.forEach((p) => {
    if (p.owner === f) g += provIncome(p);
  });
  return g;
}
// Large realms are harder to govern: every point of income past taxFree costs a little of all income.
export function keepShare(land, n, rate, free) {
  const x = Math.max(0, n - CFG.sprawlFree);
  return (
    1 /
    (1 + (rate == null ? CFG.tax : rate) * Math.max(0, land - (free == null ? CFG.taxFree : free)) + CFG.sprawl * x + CFG.sprawl2 * x * x)
  );
}
// The land's wealth: what the realm's provinces would pay undeveloped, less unrest. The tax is reckoned on this.
export function landWealth(G, f) {
  let w = 0;
  G.provinces.forEach((p) => {
    if (p.owner === f) w += p.wealth * settled(p);
  });
  return w;
}
// The tax is reckoned on the land's wealth: conquest raises it, development does not.
export function taxBase(G, f) {
  return landWealth(G, f);
}
export function efficiency(G, f) {
  return keepShare(taxBase(G, f), size(G, f), taxRate(G), taxFreeOf(G, f));
}
// The land a realm holds free of tax: CFG.taxFree, plus any royal charters.
export function taxFreeOf(G, f) {
  const F = G.factions[f];
  return CFG.taxFree + ((F && F.charter) || 0);
}
// What the realm keeps of one more gold of production, for judging what development is worth:
// development adds no land, so it keeps the realm's tax share.
export function marginalKeep(G, f) {
  return efficiency(G, f);
}
// Gold the treasury will lose to waste at the start of next turn if it holds this much.
export function hoardLoss(gold) {
  return Math.max(0, gold - CFG.hoardFree) * CFG.hoardTax;
}
export function provIncome(p) {
  return p.wealth * (1 + 0.5 * (p.level - 1)) * settled(p) * (p.famine > 0 ? 1 - CFG.harvestCut : 1);
}
// Share of its income a newly conquered province pays while it settles.
export function settled(p) {
  if (!(p.unrest > 0)) return 1;
  return CFG.unrestRamp ? CFG.unrestStart + (1 - CFG.unrestStart) * (1 - p.unrest / CFG.unrestTurns) : CFG.unrestStart;
}
export function totalMen(G, f) {
  let n = 0;
  G.provinces.forEach((p) => {
    if (p.owner === f) n += p.men;
  });
  return n;
}
// Upkeep per turn of an army: each kind at its own rate.
export function upkeepOf(u) {
  let s = 0;
  for (const k in u) if (u[k]) s += u[k] * (CFG.upkeepByKind ? UNITS[k].up : 1);
  return s * CFG.upkeep;
}
export function upkeep(G, f) {
  let s = 0;
  G.provinces.forEach((p) => {
    if (p.owner === f) s += upkeepOf(p.u);
  });
  return s;
}
// The army's size for budgeting: its upkeep in plain soldiers.
export function force(G, f) {
  return upkeep(G, f) / CFG.upkeep;
}
export function atWar(G, a, b) {
  return !!G.wars[pairKey(a, b)];
}
export function allied(G, a, b) {
  return !!G.alliances[pairKey(a, b)];
}
export function hostile(G, a, b) {
  return b === REBELS || a === REBELS || atWar(G, a, b);
}
// The men of a province who may march this turn: everyone but this turn's recruits.
export function availableArmy(p) {
  return subArmy(copyArmy(p.u), p.fresh || {});
}
export function available(p) {
  return total(availableArmy(p));
}
export function improveCost(p) {
  return Math.round(CFG.improveFlat + p.wealth * (CFG.improveBase + CFG.improvePerLevel * p.level));
}
export function techCost(f) {
  return Math.round(CFG.techBase * Math.pow(f.tech + 1, CFG.techPow));
}
// Price of one man of a kind at the faction's quality.
export function unitCost(f, k) {
  return Math.max(1, Math.round(UNITS[k].cost * (1 + CFG.qualityPrice * f.tech) * (f.cheap && f.cheap[k] ? 1 - f.cheap[k] : 1)));
}
export function manCost(f) {
  return unitCost(f, 'spear');
} // the price of a plain soldier, for budgeting
export function armyCost(f, u) {
  let s = 0;
  for (const k in u) if (u[k]) s += u[k] * unitCost(f, k);
  return s;
}
export function allies(G, f) {
  return G.order.filter((o) => o !== f && allied(G, f, o));
}
export function enemies(G, f) {
  return G.order.filter((o) => o !== f && atWar(G, f, o));
}
export function borders(G, a, b) {
  return G.provinces.some((p) => p.owner === a && p.adj.some((j) => G.provinces[j].owner === b));
}
export function winProb(att, def) {
  if (def <= 0) return 1;
  if (att <= 0) return 0;
  const a = Math.pow(att, CFG.battlePower),
    d = Math.pow(def, CFG.battlePower);
  return a / (a + d);
}
// A garrison's defence against no enemy in particular, from its walls. Developed provinces have better walls.
export function defenceOf(p, G) {
  return defendStrength(p.u, p.q, null, boostOf(G, p.owner)) * wall(p);
}
export function holding(p) {
  return defendStrength(p.u, p.q, null);
}

export function log(G, type, text, who, where) {
  G.log.push({ turn: G.turn, type: type, text: text, who: who || [], where: where });
  if (G.log.length > 4000) G.log.splice(0, 1000);
}
export function fname(G, f) {
  return f === REBELS ? 'Rebels' : G.factions[f].name;
}
export function changeRel(G, a, b, d) {
  if (a !== b && G.rel[a] && G.rel[a][b] != null) G.rel[a][b] = clamp(G.rel[a][b] + d, -100, 100);
}
