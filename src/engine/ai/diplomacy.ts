// @ts-nocheck: typed in a later pass
// Computer courts' diplomacy.
import { intentOf, mayAsk } from './assess.ts';
import { aiv, gene } from './brains.ts';
import { openLand } from './spend.ts';
import { CFG, REBELS } from '../config.ts';
import { acceptsAlliance, acceptsPeace, allianceGround, breakAlliance, declareWar, formAlliance, makePeace } from '../diplomacy.ts';
import { coalitionAgainst, fullHegemon, threatOf } from '../power.ts';
import { allied, allies, atWar, borders, enemies, factionStrength, owned } from '../queries.ts';
import { pairKey } from '../util.ts';
import { balPartner, balRival } from '../victory.ts';

export function aiDiplomacy(G, f) {
  var F = G.factions[f], P = F.pers, th = G.threat || {};
  if (F.intent && intentOf(G, f) == null) F.intent = null;
  var myS = factionStrength(G, f) + 1;
  var others = G.order.filter(function (o) { return o !== f && G.factions[o].alive; });
  var fronts = enemies(G, f).filter(function (e) { return borders(G, f, e); });

  // Peace with wars that are going badly, have gone stale, or make a second front.
  enemies(G, f).forEach(function (e) {
    var w = G.wars[pairKey(f, e)];
    if (!w || G.turn - w.since < 4) return;
    var losing = (F.lastLoss[e] || -99) > G.turn - 4 && factionStrength(G, e) > myS * 0.9;
    var st = gene(G, f, 'staleTurns'), stale = (F.lastGain[e] || -99) < G.turn - st && (F.lastLoss[e] || -99) < G.turn - st;
    // On two fronts, settle the war that is paying least.
    var worstFront = fronts.length > 1 && fronts.slice().sort(function (a, b) {
      return ((F.lastGain[a] || -99) - (F.lastLoss[a] || -99) * 0.5) - ((F.lastGain[b] || -99) - (F.lastLoss[b] || -99) * 0.5);
    })[0] === e;
    var h = fullHegemon(G);
    var refocus = h && h !== f && e !== h && (atWar(G, f, h) || borders(G, f, h));
    if (CFG.balPeace && balPartner(G, f, e)) refocus = true;
    if (CFG.balHold && balRival(G, f) === e && coalitionAgainst(G, e) > CFG.balHold * factionStrength(G, e) && !((F.lastLoss[e] || -99) > G.turn - 3)) return;
    if (h === e && coalitionAgainst(G, e) > 0.5 * factionStrength(G, e)) return;   // stay in the coalition
    if ((losing || stale || worstFront || refocus || !borders(G, f, e)) && G.rand() < (worstFront || refocus ? gene(G, f, 'peaceChanceFront') : gene(G, f, 'peaceChance'))) {
      if (G.factions[e].isPlayer) {
        if (mayAsk(G, f, 'peace')) G.proposals.push({ type: 'peace', from: f, turn: G.turn });
      } else if (acceptsPeace(G, e, f)) makePeace(G, f, e);
    }
  });

  // Alliances with friends and fellow victims of a common threat.
  others.forEach(function (o) {
    if (allied(G, f, o) || atWar(G, f, o) || allies(G, f).length >= CFG.maxAllies) return;
    if (!acceptsAlliance(G, f, o)) return;
    if (G.rand() > gene(G, f, 'allianceChance')) return;
    if (G.factions[o].isPlayer) {
      var ground = allianceGround(G, f, o);       // a court with nothing in common with the player does not ask
      if (ground && mayAsk(G, f, 'alliance')) G.proposals.push({ type: 'alliance', from: f, turn: G.turn, why: ground.why, against: ground.against });
    } else if (acceptsAlliance(G, o, f)) formAlliance(G, f, o);
  });

  // Drop allies we have come to hate, and the hegemon once it threatens to swallow everyone.
  var TH = threatOf(G, f);
  allies(G, f).forEach(function (o) {
    if (G.rel[f][o] < -20 && G.rand() < 0.3) breakAlliance(G, f, o);
    else if (TH.h && o === TH.h && G.rand() < 0.2 * TH.a) breakAlliance(G, f, o);
  });

  // Balance among neighbours: strike the rival while it is busy with another court on its borders.
  var BR = CFG.balStrike ? balRival(G, f) : null;
  if (BR && !atWar(G, f, BR) && !G.truces[pairKey(f, BR)] && !allied(G, f, BR) && !F.intent && enemies(G, BR).some(function (x) { return x !== f && borders(G, x, BR); }) && openLand(G, f, BR) >= CFG.balStrike) {
    if (aiv(G, f, 'strike')) F.intent = { o: BR, since: G.turn, coalition: true }; else declareWar(G, f, BR, { coalition: true });
    return;
  }
  // Balance of power: join the war on the hegemon when the coalition can match it.
  var h = TH.h;
  if (h && h !== f && !atWar(G, f, h) && !G.truces[pairKey(f, h)] && !allied(G, f, h) && borders(G, f, h) && !F.intent) {
    var c = coalitionAgainst(G, h, f);
    if (c > factionStrength(G, h) * CFG.balanceJoin && G.rand() < 0.35 * TH.a) { if (aiv(G, f, 'strike')) F.intent = { o: h, since: G.turn, coalition: true }; else declareWar(G, f, h, { coalition: true }); return; }
  }
  h = TH.a >= 1 ? TH.h : null;
  if (F.intent) return;   // strike: a war is already planned

  // No new war while one is being fought on our borders, except a coalition.
  var best = null, bestScore = 0, bestCoalition = false;
  others.forEach(function (o) {
    if (atWar(G, f, o) || G.truces[pairKey(f, o)] || !borders(G, f, o)) return;
    if (CFG.balPeace && balPartner(G, f, o)) return;
    if (CFG.balPeace && balRival(G, f) && o !== balRival(G, f) && atWar(G, f, balRival(G, f))) return;
    if (h && o !== h && h !== f && borders(G, f, h)) return;   // no squabbles while the hegemon is at the gates
    // A power already fighting elsewhere can only turn part of its army on us.
    var busy = enemies(G, o).filter(function (x) { return x !== f && borders(G, x, o); }).length;
    var theirS = (factionStrength(G, o) + 1) / (1 + 0.6 * busy);
    var alliesIn = allies(G, f).filter(function (x) { return atWar(G, x, o); }).length;
    var coalition = myS;
    G.order.forEach(function (x) {
      if (x !== f && x !== o && G.factions[x].alive && (atWar(G, x, o) || (allied(G, x, f) && G.rel[x][o] < -20)))
        coalition += factionStrength(G, x) * 0.6;
    });
    var isAlly = allied(G, f, o);
    var score, isCoalition = false;
    if (G.rel[f][o] < -50 && (th[o] || 0) > 3 && coalition > theirS * 0.8) {
      score = 1 + (th[o] || 0) * 0.1;                     // coalition war
      isCoalition = true;
    } else {
      if (fronts.length && gene(G, f, 'oneFront') >= 0.5) return;
      var ratio = myS / theirS, opp = aiv(G, f, 'opp') ? openLand(G, f, o) : 0;
      if (G.turn < gene(G, f, 'firstWarTurn') || G.rel[f][o] > gene(G, f, 'friendGuard') || (ratio < gene(G, f, 'warRatio') - gene(G, f, 'warAggr') * P.aggression && !(opp >= 8 && ratio > 0.8))) return;
      score = P.aggression * Math.min(ratio - 1, 2) * gene(G, f, 'warGain') - G.rel[f][o] / 100 + gene(G, f, 'warAllies') * alliesIn + gene(G, f, 'warBusy') * busy + CFG.aiOpp * opp;
      if (isAlly) score -= P.loyalty * 2;
      // Land-hungry factions look for wars once rebel land runs out.
      var rebelTargets = owned(G, f).some(function (p) { return p.adj.some(function (j) { return G.provinces[j].owner === REBELS; }); });
      if (rebelTargets) score -= gene(G, f, 'rebelPenalty');
    }
    if (score > bestScore) { bestScore = score; best = o; bestCoalition = isCoalition; }
  });
  var chance = bestCoalition ? Math.min(0.6, bestScore * 0.35) : Math.min(0.5, bestScore * gene(G, f, 'warEagerness') * 1.5 * (0.5 + P.aggression));
  if (best && aiv(G, f, 'opp') && !bestCoalition) chance = Math.max(chance, Math.min(0.6, CFG.aiOpp * openLand(G, f, best) * 0.5));
  if (best && G.rand() < chance) {
    if (aiv(G, f, 'strike')) F.intent = { o: best, since: G.turn, coalition: bestCoalition };
    else declareWar(G, f, best, { coalition: bestCoalition });
  }
}
