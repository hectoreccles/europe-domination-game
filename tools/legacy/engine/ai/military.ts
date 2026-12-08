// Computer courts' attack and defence orders.

import { ATTACKERS, addArmy, copyArmy, drawArmy, subArmy, total, UNITS } from '../army.ts';
import { wall } from '../combat.ts';
import { CFG, REBELS } from '../config.ts';
import { HOOK, leaderAt } from '../leaders.ts';
import { roadThrough } from '../marches.ts';
import { addOrder, orderableArmy, reservedArmy } from '../orders.ts';
import { balanced, threatOf } from '../power.ts';
import {
  allied,
  attackStrength,
  atWar,
  boostOf,
  defendStrength,
  holding,
  hostile,
  owned,
  provStrength,
  qualityMult,
  winProb,
} from '../queries.ts';
import type { Army, FactionId, GameState, ProvIndex, Province } from '../types.ts';
import { clamp } from '../util.ts';
import { depthOf, expectedDefence, garrisonNeed, havenScore, intentOf, threatAt, underAttack } from './assess.ts';
import { aiv, gene } from './brains.ts';
import { unrestRide } from './spend.ts';

/** One attack the computer weighs: its target, the armies it could gather, and what it is worth. */
interface AttackPlan {
  t: ProvIndex;
  srcs: { p: ProvIndex; u: Army; men: number; q: number }[];
  tot: number;
  men: number;
  D: number;
  value: number;
  lead: ProvIndex | null;
  hunt: boolean | number;
}

/** Variations the lookahead tries on the standard plan (see ai/lookahead.ts). */
export interface MilitaryOpts {
  /** Added to the odds an attack needs. */
  threshDelta?: number;
  /** The odds at which an attack goes ahead with everything. */
  commit?: number;
  /** No attacks at all this turn. */
  noAttack?: boolean;
  /** Targets to leave alone. */
  skip?: ProvIndex[];
  /** Leave alone whatever the standard plan attacks first. */
  skipFirst?: boolean;
}

export function aiMilitary(G: GameState, f: FactionId, opts?: MilitaryOpts | null): ProvIndex[] {
  opts = opts || {};
  const F = G.factions[f],
    P = F.pers;
  const thresh = gene(G, f, 'attackOdds') - gene(G, f, 'attackAggr') * P.aggression + (opts.threshDelta || 0),
    commit = opts.commit || gene(G, f, 'commit');
  const rt = gene(G, f, 'revengeTurns'),
    revenge = gene(G, f, 'revenge');
  const need: Record<ProvIndex, number> = {},
    avenge: Record<FactionId, boolean> = {},
    pinned = aiv(G, f, 'unrest') ? unrestRide(G, f) : false;
  owned(G, f).forEach((p) => {
    need[p.i] = garrisonNeed(G, f, p);
  });
  underAttack(G, f).forEach((e) => {
    avenge[e] = true;
  });
  // Men free to leave: this turn's recruits cannot march, but they do count towards the garrison left behind.
  // The best attackers go first and the best defenders stay.
  function spare(p: Province, bold?: boolean): Army {
    const keep = need[p.i] * (bold ? gene(G, f, 'counterGarrison') : 1);
    const stay = subArmy(copyArmy(p.u), reservedArmy(G, p.i));
    delete stay.lead; // the leader may ride off, so the garrison must hold without him
    const free = orderableArmy(G, p.i),
      qm = qualityMult(p.q),
      send: Army = {};
    let D = defendStrength(stay, p.q, null);
    ATTACKERS.forEach((k) => {
      const have = free[k] || 0;
      if (!have) return;
      const v = UNITS[k].def * qm,
        n = Math.min(have, Math.floor((D - keep) / v + 1e-9));
      if (n > 0) {
        send[k] = n;
        D -= n * v;
      }
    });
    return send;
  }
  const intent = intentOf(G, f);
  function foe(o: FactionId) {
    return hostile(G, f, o) || (intent != null && o === intent);
  }
  function hostileTargets() {
    const targets: Record<ProvIndex, boolean> = {};
    owned(G, f).forEach((p) => {
      p.adj.forEach((j) => {
        const q = G.provinces[j];
        if (q.owner !== f && foe(q.owner)) targets[j] = true;
      });
    });
    return Object.keys(targets).map(Number);
  }

  if (aiv(G, f, 'guard2')) {
    owned(G, f)
      .map((p) => ({ p: p, gap: need[p.i] - holding(p) }))
      .filter((x) => x.gap > 0.5 && threatAt(G, f, x.p) > 0)
      .sort((a, b) => b.gap * (b.p.wealth + b.p.level) - a.gap * (a.p.wealth + a.p.level))
      .forEach((x) => {
        let gap = x.gap;
        x.p.adj.forEach((k) => {
          const q = G.provinces[k];
          if (gap <= 0 || q.owner !== f || (q.wealth + q.level > x.p.wealth + x.p.level && need[k] > 0)) return;
          const u = spare(q),
            send: Army = {};
          ATTACKERS.slice()
            .reverse()
            .forEach((kk) => {
              let have = u[kk] || 0,
                v = UNITS[kk].def * qualityMult(q.q);
              while (have > 0 && gap > 0) {
                send[kk] = (send[kk] || 0) + 1;
                have--;
                gap -= v;
              }
            });
          if (total(send)) addOrder(G, f, k, x.p.i, send);
        });
      });
  }
  // 1. Attack orders, best prizes first, pooling troops from every adjacent province.
  //    Each is sized against the defence expected when it lands.
  const chosen: Record<ProvIndex, boolean> = {},
    attacked: ProvIndex[] = [],
    TM = threatOf(G, f);
  for (let round = 0; round < (opts.noAttack ? 0 : 8); round++) {
    const plans: AttackPlan[] = [];
    hostileTargets().forEach((j) => {
      if (chosen[j] || (opts.skip && opts.skip.indexOf(j) >= 0)) return;
      const t = G.provinces[j],
        counter = !!avenge[t.owner] || (t.prev === f && G.turn - t.prevTurn! < rt);
      const srcs: AttackPlan['srcs'] = [],
        pool: Army = {};
      let qm = 0,
        men = 0,
        leadAt: ProvIndex | null = null;
      t.adj.forEach((k) => {
        const p = G.provinces[k];
        if (p.owner !== f) return;
        if (orderableArmy(G, k).lead && !pinned) leadAt = k;
        const u = spare(p, counter),
          n = total(u);
        if (n > 0) {
          srcs.push({ p: k, u: u, men: n, q: p.q });
          addArmy(pool, u);
          qm += n * p.q;
          men += n;
        }
      });
      if (!men && leadAt == null) return;
      // Allies share their plans: a garrison facing several armies splits between them.
      const friends = balanced(G) ? alliedAttack(G, f, j) : 0;
      function odds(u: Army, q: number) {
        let s = attackStrength(u, q, t.u, boostOf(G, f)),
          d = expectedDefence(G, f, t, u);
        if (friends) d *= s / (s + friends);
        return { tot: s, D: d, wp: winProb(s, d) };
      }
      let o0 = men ? odds(pool, qm / men) : { tot: 0, D: 1, wp: 0 },
        withLead = null;
      // The leader rides out only when he makes the attack nearly certain.
      if (leadAt != null) {
        const pool2 = copyArmy(pool);
        pool2.lead = 1;
        const o1 = odds(pool2, (qm + G.provinces[leadAt].q) / (men + 1));
        if (o1.wp >= gene(G, f, 'leaderOdds') && o1.wp > o0.wp) {
          o0 = o1;
          withLead = leadAt;
          men++;
        }
      }
      if (!o0.tot) return;
      const tot = o0.tot,
        D = o0.D,
        wp = o0.wp;
      if (wp < thresh - (counter ? gene(G, f, 'counterOdds') : 0)) return;
      let value = (t.wealth + t.level) * (t.owner === REBELS ? 1 : gene(G, f, 'warPrize')) * wp;
      if (t.prev === f && G.turn - t.prevTurn! < 30) value *= gene(G, f, 'retake'); // take back what was ours
      // At war, go for the provinces the enemy has left thinly held.
      if (t.owner !== REBELS && (atWar(G, f, t.owner) || t.owner === intent))
        value *= 1 + gene(G, f, 'raid') * clamp(1 - (2 * D) / tot, 0, 1);
      if (friends) value *= gene(G, f, 'jointAttack');
      if (avenge[t.owner]) value *= revenge; // hit back at whoever just took our land
      if (balanced(G) && t.owner !== REBELS) {
        if (t.owner === TM.h) value *= 1 + (CFG.focusLeader - 1) * TM.a;
        // Strike where a friend is also pressing, so the defender cannot hold both.
        if (
          t.adj.some((k) => {
            const o = G.provinces[k].owner;
            return o !== f && o !== REBELS && o !== t.owner && atWar(G, o, t.owner) && !hostile(G, o, f);
          })
        )
          value *= 1.2;
      }
      const hunt = aiv(G, f, 'hunt') && t.owner !== REBELS && t.u.lead;
      if (hunt) {
        let realm = 0;
        owned(G, t.owner).forEach((q) => {
          realm += q.wealth + q.level;
        });
        value += CFG.aiHunt * wp * wp * realm;
      }
      plans.push({ t: j, srcs: srcs, tot: tot, men: men, D: D, value: value, lead: withLead, hunt: hunt });
    });
    if (!plans.length) break;
    plans.sort((a, b) => b.value - a.value);
    const pl = plans[0];
    let frac = 1;
    for (let x = aiv(G, f, 'mass') ? 0.1 : 0.4; x < 1 && pl.lead == null && !pl.hunt; x += aiv(G, f, 'mass') ? 0.05 : 0.1) {
      const s = pl.tot * x,
        surv = pl.men * x * (1 - Math.min(0.9, (CFG.winnerLoss * pl.D) / s));
      if (winProb(s, pl.D) >= commit && surv >= 2) {
        frac = x;
        break;
      }
    }
    pl.srcs.forEach((s) => {
      addOrder(G, f, s.p, pl.t, frac >= 1 ? s.u : drawArmy(s.u, Math.max(1, Math.round(s.men * frac))));
    });
    if (pl.lead != null) {
      addOrder(G, f, pl.lead, pl.t, { lead: 1 });
      if (HOOK.plan && !G.clone) HOOK.plan(G, f, pl);
    }
    chosen[pl.t] = true;
    attacked.push(pl.t);
  }

  if (aiv(G, f, 'raid2') && !opts.noAttack) {
    hostileTargets().forEach((j) => {
      const t = G.provinces[j];
      if (chosen[j] || t.owner === REBELS || !(atWar(G, f, t.owner) || t.owner === intent) || (opts.skip && opts.skip.indexOf(j) >= 0))
        return;
      const D0 = defendStrength(t.u, t.q, null, boostOf(G, t.owner)) * wall(t);
      let best: { k: ProvIndex; u: Army } | null = null;
      t.adj.forEach((k) => {
        const p = G.provinces[k];
        if (p.owner !== f) return;
        const free = orderableArmy(G, k);
        delete free.lead;
        const keep = need[k] * 0.6,
          stay = subArmy(copyArmy(p.u), reservedArmy(G, k));
        delete stay.lead;
        let D = defendStrength(stay, p.q, null);
        const send: Army = {},
          qm = qualityMult(p.q);
        for (let a = 0; a < ATTACKERS.length; a++) {
          let kk = ATTACKERS[a],
            have = free[kk] || 0,
            v = UNITS[kk].def * qm;
          while (have > 0 && D - v >= keep && winProb(attackStrength(send, p.q, t.u, boostOf(G, f)), D0) < CFG.aiRaidOdds) {
            send[kk] = (send[kk] || 0) + 1;
            have--;
            D -= v;
          }
        }
        if (
          total(send) &&
          winProb(attackStrength(send, p.q, t.u, boostOf(G, f)), D0) >= CFG.aiRaidOdds &&
          (!best || total(send) < total((best as { u: Army }).u))
        )
          best = { k: k, u: send };
      });
      const raid = best as { k: ProvIndex; u: Army } | null; // set inside forEach, which TS cannot see
      if (raid) {
        addOrder(G, f, raid.k, j, raid.u);
        chosen[j] = true;
        attacked.push(j);
      }
    });
  }
  // The leader keeps out of harm's way: from a province that may well fall, or one with no road out,
  // he rides to the safest neighbour.
  // He heads for the safest province of the realm, a step a turn, through the court's own land.
  const la = leaderAt(G, f),
    depth = depthOf(G, f);
  if (la != null && orderableArmy(G, la).lead && !pinned) {
    const here = havenScore(G, f, la, depth);
    if (here > gene(G, f, 'leaderSafe')) {
      let go = null,
        low = here - 0.05;
      owned(G, f).forEach((p) => {
        if (p.i === la) return;
        const sc = havenScore(G, f, p.i, depth);
        if (sc < low) {
          const road = roadThrough(G, f, la, p.i);
          if (road) {
            low = sc;
            go = road[1];
          }
        }
      });
      if (go != null) addOrder(G, f, la, go, { lead: 1 });
    } else if (
      aiv(G, f, 'escort') &&
      F.stage != null &&
      F.stage !== la &&
      G.provinces[F.stage].owner === f &&
      havenScore(G, f, F.stage, depth) <= CFG.aiEscortSafe
    ) {
      const rd = roadThrough(G, f, la, F.stage);
      if (rd && rd.length > 1 && havenScore(G, f, rd[1], depth) <= Math.max(CFG.aiEscortSafe, here)) addOrder(G, f, la, rd[1], { lead: 1 });
    }
  }

  // 2. Pick the next objective and mass troops beside it, favouring targets
  //    an ally is also fighting for.
  let best: ProvIndex | null = null,
    bestScore = -1;
  hostileTargets().forEach((j) => {
    const t = G.provinces[j];
    let sc =
      (t.wealth + t.level + (t.owner === REBELS ? 0 : gene(G, f, 'stageWar'))) / (expectedDefence(G, f, t) + gene(G, f, 'stageDefence'));
    if (j === F.focus) sc *= gene(G, f, 'focusStick'); // stick with a plan
    if (avenge[t.owner]) sc *= revenge;
    else if (t.owner !== REBELS && (atWar(G, f, t.owner) || t.owner === intent)) sc *= gene(G, f, 'warFocus');
    if (TM.h && t.owner === TM.h) sc *= 1 + (CFG.focusLeader - 1) * TM.a;
    if (aiv(G, f, 'hunt') && t.owner !== REBELS && t.u.lead) sc *= 1 + CFG.aiHunt;
    if (sc > bestScore) {
      bestScore = sc;
      best = j;
    }
  });
  F.focus = best;
  if (best == null) return attacked;
  let found: Province | null = null;
  G.provinces[best].adj.forEach((k) => {
    const p = G.provinces[k];
    if (p.owner === f && (!found || provStrength(p) > provStrength(found))) found = p;
  });
  const stage = found as Province | null; // set inside forEach, which TS cannot see
  if (!stage) return attacked;
  F.stage = stage.i;
  const dist: Record<ProvIndex, number> = {};
  dist[stage.i] = 0;
  const queue = [stage.i];
  while (queue.length) {
    const i = queue.shift()!;
    G.provinces[i].adj.forEach((j) => {
      if (G.provinces[j].owner === f && dist[j] == null) {
        dist[j] = dist[i] + 1;
        queue.push(j);
      }
    });
  }
  owned(G, f)
    .filter((p) => dist[p.i] > 0)
    .sort((a, b) => dist[b.i] - dist[a.i])
    .forEach((p) => {
      const u = spare(p);
      if (!total(u)) return;
      // Step towards the front, topping up any neighbour that is short on the way.
      let step: ProvIndex | null = null;
      p.adj.forEach((j) => {
        if (dist[j] !== dist[p.i] - 1) return;
        const q = G.provinces[j],
          gap = need[j] - holding(q);
        if (step == null || gap > need[step] - holding(G.provinces[step])) step = j;
      });
      if (step == null) return;
      if (orderableArmy(G, p.i).lead && havenScore(G, f, step, depth) <= gene(G, f, 'leaderSafe')) u.lead = 1; // the leader joins the army at the front, if it is safe there
      addOrder(G, f, p.i, step, u);
    });
  return attacked;
}

// Strength f's allies have already ordered against province j.
export function alliedAttack(G: GameState, f: FactionId, j: ProvIndex) {
  let s = 0;
  G.orders.forEach((o) => {
    if (o.to === j && o.f !== f && allied(G, f, o.f)) s += attackStrength(o.u, G.provinces[o.from].q, null);
  });
  return s;
}

// Before committing, the AI tries a few variations of its plan on copies of
// the game. Each copy holds only what is visible on the map: other powers'
// real orders are hidden, so it predicts them by assuming everyone, the human
// included, plays the standard plan. It plays out this turn and the next
// (everyone's replies), several times with different dice, and keeps the plan
// that leaves it best off.
export const VARIANTS: MilitaryOpts[] = [
  {}, // the standard plan
  { threshDelta: 0.12 }, // cautious: only the surest attacks
  { threshDelta: -0.15, commit: 0.97 }, // bold: more attacks, sent in force
  { commit: 0.8 }, // spread: more attacks with fewer men each
  { noAttack: true }, // hold and gather
  { skipFirst: true }, // go for the second-best prize instead
];
