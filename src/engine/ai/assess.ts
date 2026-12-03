// How a computer court sizes up threats, garrisons and targets.

import { wall } from '../combat.ts';
import { CFG, DIFFS, REBELS } from '../config.ts';
import { allied, atWar, boostOf, defendStrength, enemies, factionStrength, hostile, provStrength, size, winProb } from '../queries.ts';
import type { Army, FactionId, GameState, ProvIndex, Province } from '../types.ts';
import { clamp, pairKey } from '../util.ts';
import { balRival } from '../victory.ts';
import { aiv, gene } from './brains.ts';

// The AI sees only what a human sees: the map, every army, wars, alliances
// and relations. It never sees queued orders and gets no bonuses.

// Average strength per province of a faction, to spot an army being massed.
export function avgStrength(G: GameState, o: FactionId) {
  return factionStrength(G, o) / Math.max(1, size(G, o));
}

// How likely the owner of a neighbouring army is to use it against us.
// Attacks declare war as they land, so peace is no guarantee.
export function menace(G: GameState, f: FactionId, o: FactionId, q?: Province) {
  if (o === f || o === REBELS) return 0;
  if (allied(G, f, o)) return G.rel[o][f] < -20 ? 0.1 : 0;
  if (atWar(G, f, o)) return 1;
  let w = G.truces[pairKey(f, o)] ? 0.05 : 0.1;
  if (
    ((G.factions[o].isPlayer && DIFFS.indexOf(G.difficulty) >= 4) || aiv(G, f, 'wary2')) &&
    !G.truces[pairKey(f, o)] &&
    aiv(G, f, 'guard2')
  )
    w = CFG.aiPlayerMenace;
  if (CFG.balGuard && o === balRival(G, f)) w = Math.max(w, CFG.balGuard);
  const r = G.rel[o][f];
  if (r < -40) w = Math.max(w, 0.5);
  else if (r < -15) w = Math.max(w, 0.25);
  if (q && q.men >= 8 && provStrength(q) > 1.8 * avgStrength(G, o)) w += 0.25; // an army massing on the border
  if (CFG.peaceAI !== 1 && DIFFS.indexOf(G.difficulty) >= 4 && !G.factions[f].isPlayer && !G.factions[o].isPlayer) w *= CFG.peaceAI;
  return Math.min(1, w);
}

// Enemy strength that could strike a province next turn: the most dangerous
// neighbour in full, the others in part, since they have other targets too.
export function threatAt(G: GameState, f: FactionId, p: Province) {
  let top = 0,
    rest = 0;
  p.adj.forEach((j) => {
    const q = G.provinces[j],
      t = provStrength(q) * menace(G, f, q.owner, q);
    if (t > top) {
      rest += top;
      top = t;
    } else rest += t;
  });
  return top + gene(G, f, 'threatRest') * rest;
}

// How likely the leader is to be caught in province i: the chance the worst strike it could face would take it,
// counted in full when he has fewer than two roads out.
export function leaderDanger(G: GameState, f: FactionId, i: ProvIndex, depth: Record<ProvIndex, number>) {
  const p = G.provinces[i],
    t = threatAt(G, f, p);
  if (t <= 0) return 0;
  const D = defendStrength(p.u, p.q, null, boostOf(G, f)) * wall(p);
  return winProb(t, D) * (safeRoads(G, f, i, depth) ? 0.5 : 1);
}
// How many provinces lie between each of f's provinces and the nearest foreign one: 1 on the border.
export function depthOf(G: GameState, f: FactionId) {
  const d: Record<ProvIndex, number> = {},
    q: ProvIndex[] = [];
  G.provinces.forEach((p) => {
    if (p.owner === f && p.adj.some((j) => G.provinces[j].owner !== f)) {
      d[p.i] = 1;
      q.push(p.i);
    }
  });
  while (q.length) {
    const i = q.shift()!;
    G.provinces[i].adj.forEach((j) => {
      if (G.provinces[j].owner === f && d[j] == null) {
        d[j] = d[i] + 1;
        q.push(j);
      }
    });
  }
  return d;
}
// Neighbours of i deep enough in f's land that no army can reach them this turn: a sure way out.
export function safeRoads(G: GameState, f: FactionId, i: ProvIndex, depth: Record<ProvIndex, number>) {
  return G.provinces[i].adj.filter((j) => G.provinces[j].owner === f && depth[j] >= 2).length;
}
// A place for the leader to wait: low danger, and more than one road out.
export function roadsOut(G: GameState, f: FactionId, i: ProvIndex) {
  return G.provinces[i].adj.filter((j) => G.provinces[j].owner === f).length;
}
export function havenScore(G: GameState, f: FactionId, i: ProvIndex, depth: Record<ProvIndex, number>) {
  return leaderDanger(G, f, i, depth) + (safeRoads(G, f, i, depth) ? 0 : roadsOut(G, f, i) ? 0.3 : 0.8);
}
// Men a province needs so a strike at it is likely to fail.
export function garrisonNeed(G: GameState, f: FactionId, p: Province) {
  let P = G.factions[f].pers,
    t = threatAt(G, f, p);
  if (t > 0 && aiv(G, f, 'guard2')) t *= worthFactor(G, f, p);
  return t > 0 ? (t * (gene(G, f, 'garrisonBase') + gene(G, f, 'garrisonCaution') * P.caution)) / wall(p) : 0;
}

// guard2: a province worth more than the realm's average keeps a bigger garrison.
export function worthFactor(G: GameState, f: FactionId, p: Province) {
  let n = 0,
    s = 0;
  G.provinces.forEach((q) => {
    if (q.owner === f) {
      n++;
      s += q.wealth + q.level;
    }
  });
  if (!n) return 1;
  return clamp(1 + CFG.aiGuardWorth * ((p.wealth + p.level) / (s / n) - 1), 0.8, 1.8);
}
// The defence an attack should expect when it lands: the garrison, plus
// reinforcements the owner could march in, less the help of allies attacking too.
export function expectedDefence(G: GameState, f: FactionId, t: Province, vs?: Army) {
  let D = defendStrength(t.u, t.q, vs || null, boostOf(G, t.owner)) * wall(t),
    help = 0,
    reinf = 0;
  t.adj.forEach((j) => {
    const q = G.provinces[j];
    if (t.owner !== REBELS && q.owner === t.owner) reinf += provStrength(q) * gene(G, f, 'reinforceFear');
    else if (q.owner !== f && q.owner !== REBELS && q.owner !== t.owner && allied(G, f, q.owner) && hostile(G, q.owner, t.owner))
      help += provStrength(q) * gene(G, f, 'allyHelp');
  });
  D += reinf * wall(t);
  return Math.max(D * 0.5, D - help);
}

// Enemies f should be hitting back at: those that took its land lately, or declared war on it.
export function underAttack(G: GameState, f: FactionId) {
  const F = G.factions[f];
  return enemies(G, f).filter((e) => {
    const w = G.wars[pairKey(f, e)];
    const rt = gene(G, f, 'revengeTurns');
    return (F.lastLoss[e] || -99) >= G.turn - rt || (w && w.aggressor === e && G.turn - w.since < rt);
  });
}

// A court asks the player for peace or an alliance at most once every proposalGap turns, and never while an earlier request waits.
export function mayAsk(G: GameState, f: FactionId, type: string) {
  const F = G.factions[f];
  if (G.proposals.some((x) => x.type === type && x.from === f)) return false;
  F.asked = F.asked || {};
  if (F.asked[type] != null && G.turn - F.asked[type] < CFG.proposalGap) return false;
  F.asked[type] = G.turn;
  return true;
}
export function intentOf(G: GameState, f: FactionId) {
  const F = G.factions[f],
    I = F.intent;
  if (!I || !aiv(G, f, 'strike')) return null;
  if (G.clone && G.planner !== f) return null; // another court's plan is not seen
  const o = I.o;
  if (
    !G.factions[o] ||
    !G.factions[o].alive ||
    atWar(G, f, o) ||
    allied(G, f, o) ||
    G.truces[pairKey(f, o)] ||
    G.turn - I.since > CFG.aiIntentTurns
  )
    return null;
  return o;
}
