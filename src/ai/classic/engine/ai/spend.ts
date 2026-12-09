// Computer courts' spending.

import { improve, nextKind, recruit, upgradeTech } from '../actions.ts';
import { addArmy, blendMix, DEFAULT_MIX, MIX_ATTACK, MIX_DEFEND, ownMix, total, UNITS } from '../army.ts';
import { wall } from '../combat.ts';
import { CFG } from '../config.ts';
import { leaderAt } from '../leaders.ts';
import { roadThrough } from '../marches.ts';
import { addOrder, orderableArmy } from '../orders.ts';
import { threatOf } from '../power.ts';
import {
  attackStrength,
  availableArmy,
  boostOf,
  borders,
  defendStrength,
  enemies,
  force,
  holding,
  hostile,
  improveCost,
  manCost,
  marginalKeep,
  owned,
  qualityMult,
  revenue,
  settled,
  techCost,
  unitCost,
  upkeep,
  winProb,
} from '../queries.ts';
import type { Army, FactionId, GameState, Mix, Province } from '../types.ts';
import { garrisonNeed, menace, threatAt } from './assess.ts';
import { gene } from './brains.ts';

// opp: worth of o's border land next to f that f's men next door would take at good odds.
export function openLand(G: GameState, f: FactionId, o: FactionId) {
  let v = 0;
  G.provinces.forEach((q) => {
    if (q.owner !== o) return;
    let s = 0;
    q.adj.forEach((j) => {
      const p = G.provinces[j];
      if (p.owner === f) s += attackStrength(availableArmy(p), p.q, q.u) * 0.6;
    });
    if (s > 0 && winProb(s, defendStrength(q.u, q.q, null, boostOf(G, o)) * wall(q)) >= 0.85) v += q.wealth + q.level;
  });
  return v;
}

// What to raise in p: the faction's own taste blended with the job, then bent to counter the enemies next door.
export function aiMix(G: GameState, f: FactionId, p: Province, role: string) {
  const F = G.factions[f],
    mix = blendMix(role === 'defend' ? MIX_DEFEND : MIX_ATTACK, F.pers.mix || DEFAULT_MIX);
  const foe: Army = {};
  p.adj.forEach((j) => {
    const q = G.provinces[j];
    if (q.owner === f) return;
    if (role === 'defend' ? menace(G, f, q.owner, q) > 0 : hostile(G, f, q.owner)) addArmy(foe, q.u);
  });
  const m = total(foe);
  if (m >= 4) {
    let horse = 0,
      soft = 0,
      spear = 0;
    for (const k in foe) {
      if (UNITS[k].horse) horse += foe[k];
      if (k === 'bow' || k === 'peas') soft += foe[k];
      if (k === 'spear') spear += foe[k];
    }
    horse /= m;
    soft /= m;
    spear /= m;
    if (horse > 0.35) {
      mix.spear = (mix.spear || 0.1) * 2.2;
      if (mix.cav) mix.cav *= 0.8;
    }
    if (soft > 0.35) {
      mix.cav = (mix.cav || 0.1) * 1.8;
      mix.lcav = (mix.lcav || 0.05) * 1.6;
    }
    if (spear > 0.35) {
      if (mix.cav) mix.cav *= 0.45;
      if (mix.lcav) mix.lcav *= 0.5;
      mix.bow = (mix.bow || 0.1) * 1.6;
      mix.maa = (mix.maa || 0.1) * 1.3;
    }
  }
  return ownMix(F, mix);
}

// Spending by payback rather than dice: defend first, then whatever returns most.
export function aiSpend(G: GameState, f: FactionId) {
  const F = G.factions[f],
    P = F.pers;
  const mine = owned(G, f);
  if (!mine.length) return;
  const net = revenue(G, f) - upkeep(G, f);
  let reserve = Math.max(0, -net) + 2; // never spend into desertion
  const atWarNow = enemies(G, f).some((e) => borders(G, f, e));
  const targets = mine.some((p) =>
    p.adj.some((j) => {
      const q = G.provinces[j];
      return q.owner !== f && hostile(G, f, q.owner);
    }),
  );
  let wantMen =
    (revenue(G, f) *
      gene(G, f, 'armyShare') *
      (gene(G, f, 'armyBase') + gene(G, f, 'armyAggr') * P.aggression + (atWarNow ? gene(G, f, 'armyWar') : 0))) /
    CFG.upkeep;
  const TW = threatOf(G, f);
  if (TW.h && TW.h !== f && borders(G, f, TW.h)) wantMen *= 1 + (CFG.armsBoost - 1) * TW.a; // an arms race on the hegemon's border
  const invaded = enemies(G, f).some((e) => (F.lastLoss[e] || -99) >= G.turn - 4);
  if (invaded) wantMen *= gene(G, f, 'mobilise'); // losing land: put the money into the army

  // Raises men of the mix in p, one at a time, until the gold, the budget or the defence wanted runs out.
  function raise(p: Province, mix: Mix, budget: number, want?: number | null) {
    const bought: Army = {};
    let n = 0,
      got = 0;
    for (let guard = 0; guard < 400; guard++) {
      if (want != null && got >= want) break;
      const k = nextKind(F, mix, bought, Math.min(budget, F.gold - reserve));
      if (!k || !recruit(G, f, p.i, k, 1)) break;
      budget -= unitCost(F, k);
      bought[k] = (bought[k] || 0) + 1;
      n++;
      got += UNITS[k].def * qualityMult(F.tech);
    }
    return n;
  }

  // Troop quality first, for a court that puts it ahead of numbers.
  let save = 0;
  if (gene(G, f, 'techFirst') > 0) {
    const tg = Math.min(CFG.techMax, Math.floor(0.5 + P.tech * gene(G, f, 'techBias') + revenue(G, f) / gene(G, f, 'techAppetite')));
    if (F.tech < tg && F.gold - reserve >= techCost(F)) upgradeTech(G, f);
    // Still short of the quality wanted: the field army waits while it saves, unless the court is losing land.
    const hurt = enemies(G, f).some((e) => (F.lastLoss[e] || -99) >= G.turn - 4);
    if (F.tech < tg && !hurt) save = techCost(F);
  }
  // 1. Shore up provinces that would fall to the armies next to them.
  mine
    .map((p) => ({ p: p, gap: garrisonNeed(G, f, p) - holding(p) }))
    .filter((x) => x.gap > 0 && threatAt(G, f, x.p) > 0)
    .sort((a, b) => b.gap * (b.p.wealth + b.p.level) - a.gap * (a.p.wealth + a.p.level))
    .forEach((x) => {
      if (force(G, f) < wantMen * gene(G, f, 'garrisonCap')) raise(x.p, aiMix(G, f, x.p, 'defend'), F.gold - reserve, x.gap);
    });

  // 2. Better troops once the army is big enough for it to matter.
  const techGoal = Math.min(CFG.techMax, Math.floor(0.5 + P.tech * gene(G, f, 'techBias') + revenue(G, f) / gene(G, f, 'techAppetite')));
  if (F.tech < techGoal && F.gold - reserve >= techCost(F)) upgradeTech(G, f);

  // 3. Development where it pays back soonest, in provinces that are safe.
  const keepRate = marginalKeep(G, f);
  const horizon =
    gene(G, f, 'devHorizon') +
    gene(G, f, 'devGrowth') * P.growth -
    (atWarNow ? gene(G, f, 'devWarCut') : 0) +
    (gene(G, f, 'devTurnSlope') * G.turn) / 100;
  for (let k = 0, kn = gene(G, f, 'devPerTurn'); k < kn; k++) {
    let found: Province | null = null,
      bestPay = Infinity;
    mine.forEach((p) => {
      if (p.level >= CFG.levelMax || threatAt(G, f, p) > holding(p) * wall(p)) return;
      const gain = p.wealth * 0.5 * keepRate * settled(p);
      const pay = improveCost(p) / gain;
      if (pay < bestPay) {
        bestPay = pay;
        found = p;
      }
    });
    const best = found as Province | null; // set inside forEach, which TS cannot see
    if (!best || bestPay > horizon || F.gold - reserve < improveCost(best)) break;
    if (invaded && force(G, f) < wantMen) break;
    // Leave money for the army when it is short.
    if (
      force(G, f) < wantMen * gene(G, f, 'devArmyGuard') &&
      targets &&
      F.gold - improveCost(best) < manCost(F) * gene(G, f, 'devArmyReserve')
    )
      break;
    improve(G, f, best.i);
  }

  // Gold with nothing left to buy: more men, as many as income can keep.
  let idle = false;
  if (gene(G, f, 'spendIdle') > 0) {
    const rev = revenue(G, f),
      spare = F.gold - reserve - gene(G, f, 'spendIdleTurns') * rev;
    if (spare > manCost(F) * 2) {
      const keepable = Math.floor((rev * 0.9) / CFG.upkeep);
      const more = Math.min(keepable, force(G, f) + Math.floor(spare / manCost(F)));
      if (more > wantMen) {
        wantMen = more;
        idle = true;
      }
    }
  }
  // 4. The rest goes on troops at the staging point, up to what the treasury can keep.
  const room = Math.floor(wantMen - force(G, f));
  reserve += save;
  if (room > 1 && (targets || idle)) {
    let spot = F.stage != null && G.provinces[F.stage].owner === f ? G.provinces[F.stage] : null;
    if (!spot) spot = mine.slice().sort((a, b) => threatAt(G, f, b) - threatAt(G, f, a))[0];
    raise(spot, aiMix(G, f, spot, 'attack'), Math.min(F.gold - reserve, room * manCost(F)), null);
  }
}

// opts (used by the lookahead to try variations): threshDelta raises or lowers
// the odds needed to attack, commit is the win chance each attack is sized for,
// skip lists targets to leave alone, noAttack only repositions.
// Returns the targets attacked, best first.
// With a general unrest announced, the leader rides for the province that will rise, if he can reach it in time,
// and stays there. Returns true when the leader is spoken for.
export function unrestRide(G: GameState, f: FactionId) {
  const w = G.events && G.events.warn,
    t = w && w.type === 'unrest' && w.targets ? w.targets[f] : null;
  if (t == null || G.provinces[t].owner !== f) return false;
  const la = leaderAt(G, f);
  if (la == null) return false;
  if (la === t) return true;
  if (!orderableArmy(G, la).lead) return false;
  const road = roadThrough(G, f, la, t);
  if (!road || road.length - 1 > w!.at - G.turn) return false;
  return !!addOrder(G, f, la, road[1], { lead: 1 });
}
