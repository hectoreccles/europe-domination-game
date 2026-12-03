// @ts-nocheck: typed in a later pass
// Computer courts' spending.
import { improve, nextKind, recruit, upgradeTech } from '../actions.ts';
import { garrisonNeed, menace, threatAt } from './assess.ts';
import { gene } from './brains.ts';
import { DEFAULT_MIX, MIX_ATTACK, MIX_DEFEND, UNITS, addArmy, blendMix, ownMix, total } from '../army.ts';
import { wall } from '../combat.ts';
import { CFG } from '../config.ts';
import { leaderAt } from '../leaders.ts';
import { roadThrough } from '../marches.ts';
import { addOrder, orderableArmy } from '../orders.ts';
import { threatOf } from '../power.ts';
import { attackStrength, availableArmy, boostOf, borders, defendStrength, enemies, force, holding, hostile, improveCost, manCost, marginalKeep, owned, qualityMult, revenue, settled, techCost, unitCost, upkeep, winProb } from '../queries.ts';

// opp: worth of o's border land next to f that f's men next door would take at good odds.
export function openLand(G, f, o) {
  var v = 0;
  G.provinces.forEach(function (q) {
    if (q.owner !== o) return;
    var s = 0;
    q.adj.forEach(function (j) { var p = G.provinces[j]; if (p.owner === f) s += attackStrength(availableArmy(p), p.q, q.u) * 0.6; });
    if (s > 0 && winProb(s, defendStrength(q.u, q.q, null, boostOf(G, o)) * wall(q)) >= 0.85) v += q.wealth + q.level;
  });
  return v;
}

// What to raise in p: the faction's own taste blended with the job, then bent to counter the enemies next door.
export function aiMix(G, f, p, role) {
  var F = G.factions[f], mix = blendMix(role === 'defend' ? MIX_DEFEND : MIX_ATTACK, F.pers.mix || DEFAULT_MIX);
  var foe = {};
  p.adj.forEach(function (j) {
    var q = G.provinces[j];
    if (q.owner === f) return;
    if (role === 'defend' ? menace(G, f, q.owner, q) > 0 : hostile(G, f, q.owner)) addArmy(foe, q.u);
  });
  var m = total(foe);
  if (m >= 4) {
    var horse = 0, soft = 0, spear = 0;
    for (var k in foe) { if (UNITS[k].horse) horse += foe[k]; if (k === 'bow' || k === 'peas') soft += foe[k]; if (k === 'spear') spear += foe[k]; }
    horse /= m; soft /= m; spear /= m;
    if (horse > 0.35) { mix.spear = (mix.spear || 0.1) * 2.2; if (mix.cav) mix.cav *= 0.8; }
    if (soft > 0.35) { mix.cav = (mix.cav || 0.1) * 1.8; mix.lcav = (mix.lcav || 0.05) * 1.6; }
    if (spear > 0.35) { if (mix.cav) mix.cav *= 0.45; if (mix.lcav) mix.lcav *= 0.5; mix.bow = (mix.bow || 0.1) * 1.6; mix.maa = (mix.maa || 0.1) * 1.3; }
  }
  return ownMix(F, mix);
}

// Spending by payback rather than dice: defend first, then whatever returns most.
export function aiSpend(G, f) {
  var F = G.factions[f], P = F.pers;
  var mine = owned(G, f);
  if (!mine.length) return;
  var net = revenue(G, f) - upkeep(G, f);
  var reserve = Math.max(0, -net) + 2;          // never spend into desertion
  var atWarNow = enemies(G, f).some(function (e) { return borders(G, f, e); });
  var targets = mine.some(function (p) { return p.adj.some(function (j) { var q = G.provinces[j]; return q.owner !== f && hostile(G, f, q.owner); }); });
  var wantMen = revenue(G, f) * gene(G, f, 'armyShare') * (gene(G, f, 'armyBase') + gene(G, f, 'armyAggr') * P.aggression + (atWarNow ? gene(G, f, 'armyWar') : 0)) / CFG.upkeep;
  var TW = threatOf(G, f);
  if (TW.h && TW.h !== f && borders(G, f, TW.h)) wantMen *= 1 + (CFG.armsBoost - 1) * TW.a;   // an arms race on the hegemon's border
  var invaded = enemies(G, f).some(function (e) { return (F.lastLoss[e] || -99) >= G.turn - 4; });
  if (invaded) wantMen *= gene(G, f, 'mobilise');          // losing land: put the money into the army

  // Raises men of the mix in p, one at a time, until the gold, the budget or the defence wanted runs out.
  function raise(p, mix, budget, want) {
    var bought = {}, n = 0, got = 0;
    for (var guard = 0; guard < 400; guard++) {
      if (want != null && got >= want) break;
      var k = nextKind(F, mix, bought, Math.min(budget, F.gold - reserve));
      if (!k || !recruit(G, f, p.i, k, 1)) break;
      budget -= unitCost(F, k); bought[k] = (bought[k] || 0) + 1; n++;
      got += UNITS[k].def * qualityMult(F.tech);
    }
    return n;
  }

  // Troop quality first, for a court that puts it ahead of numbers.
  var save = 0;
  if (gene(G, f, 'techFirst') > 0) {
    var tg = Math.min(CFG.techMax, Math.floor(0.5 + P.tech * gene(G, f, 'techBias') + revenue(G, f) / gene(G, f, 'techAppetite')));
    if (F.tech < tg && F.gold - reserve >= techCost(F)) upgradeTech(G, f);
    // Still short of the quality wanted: the field army waits while it saves, unless the court is losing land.
    var hurt = enemies(G, f).some(function (e) { return (F.lastLoss[e] || -99) >= G.turn - 4; });
    if (F.tech < tg && !hurt) save = techCost(F);
  }
  // 1. Shore up provinces that would fall to the armies next to them.
  mine.map(function (p) { return { p: p, gap: garrisonNeed(G, f, p) - holding(p) }; })
    .filter(function (x) { return x.gap > 0 && threatAt(G, f, x.p) > 0; })
    .sort(function (a, b) { return b.gap * (b.p.wealth + b.p.level) - a.gap * (a.p.wealth + a.p.level); })
    .forEach(function (x) { if (force(G, f) < wantMen * gene(G, f, 'garrisonCap')) raise(x.p, aiMix(G, f, x.p, 'defend'), F.gold - reserve, x.gap); });

  // 2. Better troops once the army is big enough for it to matter.
  var techGoal = Math.min(CFG.techMax, Math.floor(0.5 + P.tech * gene(G, f, 'techBias') + revenue(G, f) / gene(G, f, 'techAppetite')));
  if (F.tech < techGoal && F.gold - reserve >= techCost(F)) upgradeTech(G, f);

  // 3. Development where it pays back soonest, in provinces that are safe.
  var keepRate = marginalKeep(G, f);
  var horizon = gene(G, f, 'devHorizon') + gene(G, f, 'devGrowth') * P.growth - (atWarNow ? gene(G, f, 'devWarCut') : 0) + gene(G, f, 'devTurnSlope') * G.turn / 100;
  for (var k = 0, kn = gene(G, f, 'devPerTurn'); k < kn; k++) {
    var best = null, bestPay = Infinity;
    mine.forEach(function (p) {
      if (p.level >= CFG.levelMax || threatAt(G, f, p) > holding(p) * wall(p)) return;
      var gain = p.wealth * 0.5 * keepRate * settled(p);
      var pay = improveCost(p) / gain;
      if (pay < bestPay) { bestPay = pay; best = p; }
    });
    if (!best || bestPay > horizon || F.gold - reserve < improveCost(best)) break;
    if (invaded && force(G, f) < wantMen) break;
    // Leave money for the army when it is short.
    if (force(G, f) < wantMen * gene(G, f, 'devArmyGuard') && targets && F.gold - improveCost(best) < manCost(F) * gene(G, f, 'devArmyReserve')) break;
    improve(G, f, best.i);
  }

  // Gold with nothing left to buy: more men, as many as income can keep.
  var idle = false;
  if (gene(G, f, 'spendIdle') > 0) {
    var rev = revenue(G, f), spare = F.gold - reserve - gene(G, f, 'spendIdleTurns') * rev;
    if (spare > manCost(F) * 2) {
      var keepable = Math.floor(rev * 0.9 / CFG.upkeep);
      var more = Math.min(keepable, force(G, f) + Math.floor(spare / manCost(F)));
      if (more > wantMen) { wantMen = more; idle = true; }
    }
  }
  // 4. The rest goes on troops at the staging point, up to what the treasury can keep.
  var room = Math.floor(wantMen - force(G, f));
  reserve += save;
  if (room > 1 && (targets || idle)) {
    var spot = F.stage != null && G.provinces[F.stage].owner === f ? G.provinces[F.stage] : null;
    if (!spot) spot = mine.slice().sort(function (a, b) { return threatAt(G, f, b) - threatAt(G, f, a); })[0];
    raise(spot, aiMix(G, f, spot, 'attack'), Math.min(F.gold - reserve, room * manCost(F)), null);
  }
}

// opts (used by the lookahead to try variations): threshDelta raises or lowers
// the odds needed to attack, commit is the win chance each attack is sized for,
// skip lists targets to leave alone, noAttack only repositions.
// Returns the targets attacked, best first.
// With a general unrest announced, the leader rides for the province that will rise, if he can reach it in time,
// and stays there. Returns true when the leader is spoken for.
export function unrestRide(G, f) {
  var w = G.events && G.events.warn, t = w && w.type === 'unrest' && w.targets ? w.targets[f] : null;
  if (t == null || G.provinces[t].owner !== f) return false;
  var la = leaderAt(G, f);
  if (la == null) return false;
  if (la === t) return true;
  if (!orderableArmy(G, la).lead) return false;
  var road = roadThrough(G, f, la, t);
  if (!road || road.length - 1 > w.at - G.turn) return false;
  return !!addOrder(G, f, la, road[1], { lead: 1 });
}
