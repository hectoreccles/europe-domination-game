// Reading moves made straight on the game as a plan.
//
// A person, or the old computer courts (src/ai/classic), act on the game directly: they declare war, recruit,
// give orders and so on. To learn from them we compare the game before and after, and write what changed
// down as the tokens of a plan (plan.ts). Plans are coarser than such moves (a march takes an eighth, a
// quarter… or all of a garrison, for instance), so the plan is the nearest one, not an exact copy:
// agreement() measures how near.

import { planMix } from '../engine/actions.ts';
import { PRESETS, presetMix, total } from '../engine/army.ts';
import { orderableArmy } from '../engine/orders.ts';
import { unitCost } from '../engine/queries.ts';
import type { Army, FactionId, GameState, ProvIndex } from '../engine/types.ts';
import { AMOUNTS, COURTS, DIP_ACTS, type DipAct, FRACTIONS, type Plan, PlanBuilder, POPE_SIDES, RETREAT_AT, type Step, T } from './plan.ts';

/** What court f did between `before` and `after`. */
export interface Moves {
  dip: { o: FactionId; a: DipAct }[];
  played: number[];
  tech: boolean;
  improved: Record<ProvIndex, number>;
  raised: Record<ProvIndex, Army>;
  /** Marches by starting province: where, how many men (not counting the ruler), and whether he rides with them. */
  marches: Record<ProvIndex, { to: ProvIndex; men: number }[]>;
  leaderTo: ProvIndex | null;
  retreatAt: number;
  /** The pope backed in the schism announced, if the court chose. */
  pope?: string | null;
  /** For each choice of cards waiting, the card taken (its index), or null to turn it down. */
  offers?: (number | null)[];
}

const other = (k: string, f: FactionId) => k.split('|').find((x) => x !== f)!;

/**
 * The moves court f made, read from the game before and after it acted. Peace and alliances are read both
 * from what it sought (G.seek) and, for moves made under rules where they were agreed at once, from the
 * treaties made.
 */
export function movesOf(before: GameState, after: GameState, f: FactionId, retreatAt: number): Moves {
  const dip: Moves['dip'] = [];
  const sought = before.seek?.[f] || {};
  for (const [o, a] of Object.entries(after.seek?.[f] || {})) if (sought[o] !== a) dip.push({ o, a });
  for (const k in after.wars) if (!before.wars[k] && after.wars[k].aggressor === f) dip.push({ o: other(k, f), a: 'war' });
  for (const k in before.wars)
    if (!after.wars[k] && k.split('|').includes(f) && after.factions[other(k, f)]?.alive) dip.push({ o: other(k, f), a: 'peace' });
  for (const k in after.alliances) if (!before.alliances[k] && k.split('|').includes(f)) dip.push({ o: other(k, f), a: 'alliance' });
  for (const k in before.alliances)
    if (!after.alliances[k] && k.split('|').includes(f) && !after.wars[k]) dip.push({ o: other(k, f), a: 'break' });
  const asked = new Set(before.proposals.map((p) => `${p.type}|${p.from}`));
  for (const p of after.proposals)
    if (p.from === f && !asked.has(`${p.type}|${p.from}`) && (p.type === 'peace' || p.type === 'alliance') && after.player)
      dip.push({ o: after.player, a: p.type });

  const B = before.factions[f],
    A = after.factions[f];
  const had = new Set((B.hand || []).map((c) => c.id));
  const played = (A.hand || []).filter((c) => !had.has(c.id)).map((c) => c.id);

  const improved: Moves['improved'] = {},
    raised: Moves['raised'] = {};
  for (const p of after.provinces) {
    const q = before.provinces[p.i];
    if (p.owner !== f || q.owner !== f) continue;
    if (p.level > q.level) improved[p.i] = p.level - q.level;
    const r: Army = {};
    for (const k in p.fresh || {}) {
      const n = (p.fresh[k] || 0) - (q.fresh?.[k] || 0);
      if (n > 0) r[k] = n;
    }
    if (total(r)) raised[p.i] = r;
  }

  const marches: Moves['marches'] = {};
  let leaderTo: ProvIndex | null = null;
  const old = before.orders.filter((o) => o.f === f).length;
  for (const o of after.orders.filter((x) => x.f === f).slice(old)) {
    const men = total(o.u) - (o.u.lead || 0);
    if (o.u.lead) leaderTo = o.to;
    if (men > 0) {
      marches[o.from] = marches[o.from] || [];
      marches[o.from].push({ to: o.to, men });
    }
  }
  for (const k in marches) marches[k].sort((a, b) => b.men - a.men);
  return { dip, played, tech: A.tech > B.tech, improved, raised, marches, leaderTo, retreatAt };
}

/** Index of the value in `xs` nearest to x. */
function nearest(xs: readonly number[], x: number) {
  let best = 0;
  for (let i = 1; i < xs.length; i++) if (Math.abs(xs[i] - x) < Math.abs(xs[best] - x)) best = i;
  return best;
}
/** Share of each kind in an army. */
function shares(u: Army) {
  const n = total(u) || 1,
    s: Record<string, number> = {};
  for (const k in u) s[k] = u[k] / n;
  return s;
}

/**
 * Writes `moves` as a plan for f, carrying it out on G as it goes (G should be the game as it was before
 * the moves). Returns the plan.
 */
export function planFromMoves(G: GameState, f: FactionId, moves: Moves, keepMasks = false): Plan {
  const b = new PlanBuilder(G, f, keepMasks),
    dip = moves.dip.slice(),
    played = moves.played.slice(),
    improved = { ...moves.improved },
    raised = Object.entries(moves.raised)
      .map(([p, u]) => ({ p: +p, u }))
      .sort((x, y) => total(y.u) - total(x.u)),
    marches: Moves['marches'] = {},
    offers = (moves.offers || []).slice();
  for (const k in moves.marches) marches[k] = moves.marches[k].slice();
  let dipNow: { o: FactionId; a: DipAct } | null = null,
    raising: { p: number; u: Army } | null = null;

  const choose = (s: Step): number => {
    const F = G.factions[f];
    switch (s.kind) {
      case 'dipWho': {
        const i = dip.findIndex((d) => s.mask[T.COURT + COURTS.indexOf(d.o)]);
        if (i < 0) return T.STOP;
        dipNow = dip.splice(i, 1)[0];
        return T.COURT + COURTS.indexOf(dipNow.o);
      }
      case 'dipWhat':
        return T.DIP + DIP_ACTS.indexOf(dipNow!.a);
      case 'pope': {
        const side = moves.pope ?? G.events?.warn?.sides?.[f];
        return T.POPE + Math.max(0, POPE_SIDES.indexOf(side as (typeof POPE_SIDES)[number]));
      }
      case 'discard':
        return T.STOP;
      case 'offer': {
        const k = offers.shift();
        return k == null ? T.STOP : T.OFFER + k;
      }
      case 'play': {
        const held = F.held || [];
        for (let i = 0; i < held.length; i++) {
          const k = played.indexOf(held[i].id);
          if (k >= 0 && s.mask[T.HELD + i]) {
            played.splice(k, 1);
            return T.HELD + i;
          }
        }
        return T.STOP;
      }
      case 'tech':
        return moves.tech ? T.YES : T.STOP;
      case 'improve': {
        for (const k in improved)
          if (improved[k] > 0 && s.mask[T.PROV + +k]) {
            improved[k]--;
            return T.PROV + +k;
          }
        return T.STOP;
      }
      case 'recruitWhere': {
        const i = raised.findIndex((r) => s.mask[T.PROV + r.p]);
        if (i < 0) return T.STOP;
        raising = raised.splice(i, 1)[0];
        return T.PROV + raising.p;
      }
      case 'recruitAmount': {
        let cost = 0;
        for (const k in raising!.u) cost += raising!.u[k] * unitCost(F, k);
        // The smallest share of the treasury that pays for them all.
        const need = F.gold > 0 ? cost / F.gold : 1,
          i = AMOUNTS.findIndex((a) => a >= need - 1e-9);
        return T.AMT + (i < 0 ? AMOUNTS.length - 1 : i);
      }
      case 'recruitMix': {
        const want = shares(raising!.u);
        let best = 0,
          bestD = Infinity;
        PRESETS.forEach((name, i) => {
          const got = shares(planMix(F, presetMix(G, f, name), total(raising!.u), 1e9).u);
          let d = 0;
          for (const k of new Set([...Object.keys(want), ...Object.keys(got)])) d += Math.abs((want[k] || 0) - (got[k] || 0));
          if (d < bestD) {
            bestD = d;
            best = i;
          }
        });
        return T.MIX + best;
      }
      case 'move':
      case 'move2': {
        const m = (marches[s.subject] || []).find((x) => s.mask[T.PROV + x.to]);
        return T.PROV + (m ? m.to : s.subject);
      }
      case 'moveShare':
      case 'move2Share': {
        const list = marches[s.subject] || [],
          m = list.shift();
        const free = orderableArmy(G, s.subject);
        delete free.lead;
        return T.FRAC + nearest(FRACTIONS, m ? m.men / Math.max(1, total(free)) : 1);
      }
      case 'leader':
        return T.PROV + (moves.leaderTo != null && s.mask[T.PROV + moves.leaderTo] ? moves.leaderTo : s.subject);
      case 'retreat':
        return T.RETREAT + nearest(RETREAT_AT, moves.retreatAt);
    }
  };

  for (let s = b.step(); s; s = b.step()) {
    let t = choose(s);
    if (!s.mask[t]) t = s.mask[T.STOP] ? T.STOP : s.mask.indexOf(1);
    b.take(t);
  }
  return b.plan;
}

/**
 * How closely the plan's result matches the old AI's: the share of the men it marched that went the same way,
 * and the gold the two spent. 1 and equal gold is a perfect copy.
 */
export function agreement(want: GameState, got: GameState, f: FactionId) {
  const key = (from: number, to: number) => `${from}>${to}`,
    a = new Map<string, number>(),
    b = new Map<string, number>();
  for (const o of want.orders) if (o.f === f) a.set(key(o.from, o.to), (a.get(key(o.from, o.to)) || 0) + o.men);
  for (const o of got.orders) if (o.f === f) b.set(key(o.from, o.to), (b.get(key(o.from, o.to)) || 0) + o.men);
  let same = 0,
    all = 0;
  for (const [k, n] of a) {
    all += n;
    same += Math.min(n, b.get(k) || 0);
  }
  return { marched: all ? same / all : 1, men: all, goldWant: want.factions[f].gold, goldGot: got.factions[f].gold };
}
