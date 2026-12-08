// Agents: what plays a court. Each makes its court's plan for the turn, and the plans are carried out
// together through the engine's Courts hook (src/engine/agent.ts).
//
// Every court plans on its own copy of the game as the turn stands before anyone moves, so no court sees
// another's orders: the moves are simultaneous. The plans are then carried out on the game in the order of
// play (applyPlan), each token that has become illegal meanwhile replaced by a legal one.
//
// The AI draws its random numbers from its own generator, seeded from the game, the turn and the court.
// It never touches G.rand, so the rules' dice are the same whatever the AI does, and a game replays exactly.

import type { Courts } from '../engine/agent.ts';
import { PRESETS } from '../engine/army.ts';
import { wall } from '../engine/combat.ts';
import { REBELS } from '../engine/config.ts';
import { attackStrength, atWar, boostOf, defendStrength } from '../engine/queries.ts';
import { cloneState } from '../engine/sim.ts';
import type { FactionId, GameState, ProvIndex } from '../engine/types.ts';
import { applyPlan, COURTS, legal, PlanBuilder, POPE_SIDES, plays, RETREAT_AT, type Step, T } from './plan.ts';

/**
 * Plays one court: makes its plan for this turn. G is the agent's own copy of the game, which it may change
 * (a PlanBuilder carries each token out as it goes); it returns the plan's tokens.
 */
export interface Agent {
  readonly name: string;
  plan(G: GameState, f: FactionId): number[] | Promise<number[]>;
}

/** An agent that can plan several courts at once (one batch through a network). */
export interface BatchAgent extends Agent {
  /** Plans for several courts at once, each on its own copy of the game (Gs[i] for courts[i]). */
  planMany(Gs: GameState[], courts: FactionId[]): Promise<number[][]>;
}

export function isBatchAgent(a: Agent): a is BatchAgent {
  return typeof (a as BatchAgent).planMany === 'function';
}

/** The courts a person does not play and that are still in the game. */
export function computerCourts(G: GameState) {
  return G.order.filter((f) => plays(G, f) && !G.factions[f].isPlayer);
}

/** Courts that carry out the plans given, in the order of play. */
export function applying(plans: Map<FactionId, number[]>): Courts {
  return (G) => {
    for (const f of G.order) {
      const p = plans.get(f);
      if (p && plays(G, f) && !G.factions[f].isPlayer && !G.winner) applyPlan(G, f, p);
    }
  };
}

/**
 * Every computer court's plan, each made on its own copy of `from` (by default G as it stands). Courts
 * played by the same batch agent are planned together.
 */
export async function planAll(G: GameState, agentFor: (f: FactionId) => Agent | null, from: GameState = G) {
  const out = new Map<FactionId, number[]>();
  const batches = new Map<BatchAgent, FactionId[]>(),
    work: Promise<void>[] = [];
  for (const f of computerCourts(G)) {
    const a = agentFor(f);
    if (!a) continue;
    if (isBatchAgent(a)) batches.set(a, [...(batches.get(a) ?? []), f]);
    else
      work.push(
        (async () => {
          out.set(f, await a.plan(cloneState(from), f));
        })(),
      );
  }
  for (const [a, fs] of batches)
    work.push(
      (async () => {
        const ps = await a.planMany(
          fs.map(() => cloneState(from)),
          fs,
        );
        fs.forEach((f, i) => {
          out.set(f, ps[i]);
        });
      })(),
    );
  await Promise.all(work);
  return out;
}

/** The Courts hook for agents that plan at once (no network): each court plans on a copy of the turn's start, then all are carried out. */
export function courtsOf(agentFor: (f: FactionId) => Agent | null): Courts {
  return (G) => {
    const plans = new Map<FactionId, number[]>();
    for (const f of computerCourts(G)) {
      const a = agentFor(f);
      if (!a) continue;
      const p = a.plan(cloneState(G), f);
      if (p instanceof Promise) throw new Error(`${a.name} plans asynchronously: use planAll and applying`);
      plans.set(f, p);
    }
    applying(plans)(G);
  };
}

/** A seeded generator (mulberry32) for one court's decisions in one turn. */
export function aiRand(G: GameState, f: FactionId, salt = 0) {
  let s = (G.seed ^ Math.imul(G.turn + 1, 0x9e3779b1) ^ Math.imul(COURTS.indexOf(f) + 1, 0x85ebca6b) ^ salt) | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------------------------------------
// Random: any legal plan. For fuzz tests, and as the weakest opponent.

export const RandomAgent: Agent = {
  name: 'random',
  plan(G, f) {
    const rnd = aiRand(G, f, 0x52414e44),
      b = new PlanBuilder(G, f);
    for (let s = b.step(); s; s = b.step()) {
      const ts = legal(s);
      // Lists end half the time, so plans stay short.
      b.take(s.mask[T.STOP] && rnd() < 0.5 ? T.STOP : ts[Math.floor(rnd() * ts.length)]);
    }
    return b.plan.tokens;
  },
};

// ---------------------------------------------------------------------------------------------------------
// Scripted: a plain, deterministic rule-based court with no network. The golden-master tests play it (a
// network's floating point may differ between machines), and it is a weak but sensible opponent.

/** How many steps it is from each of f's provinces to the nearest province f does not hold. */
export function frontDistance(G: GameState, f: FactionId) {
  const d = new Array<number>(G.provinces.length).fill(-1),
    q: ProvIndex[] = [];
  for (const p of G.provinces)
    if (p.owner === f && p.adj.some((j) => G.provinces[j].owner !== f)) {
      d[p.i] = 0;
      q.push(p.i);
    }
  for (let h = 0; h < q.length; h++)
    for (const j of G.provinces[q[h]].adj)
      if (G.provinces[j].owner === f && d[j] < 0) {
        d[j] = d[q[h]] + 1;
        q.push(j);
      }
  return d;
}

/** The scripted court's answer to one step. */
export function scripted(G: GameState, f: FactionId, s: Step, dist: number[]): number {
  const F = G.factions[f],
    stop = T.STOP;
  switch (s.kind) {
    case 'dipWho': {
      // Seeks peace with a court it has fought for a long time; starts no wars of its own.
      const o = COURTS.findIndex((c) => {
        const w = atWar(G, f, c) && G.wars[[f, c].sort().join('|')];
        return w && G.turn - w.since >= 12 && s.mask[T.COURT + COURTS.indexOf(c)];
      });
      return o >= 0 ? T.COURT + o : stop;
    }
    case 'dipWhat':
      return s.mask[T.DIP + 1] ? T.DIP + 1 : legal(s)[0];
    case 'pope': {
      const side = G.events?.warn?.sides?.[f];
      return T.POPE + Math.max(0, POPE_SIDES.indexOf(side as (typeof POPE_SIDES)[number]));
    }
    case 'discard':
      return stop;
    case 'offer': {
      const ts = legal(s).filter((t) => t !== stop);
      return ts.length ? ts[0] : stop;
    }
    case 'play': {
      const ts = legal(s).filter((t) => t !== stop);
      return ts.length ? ts[0] : stop;
    }
    case 'tech':
      return F.gold > 400 ? T.YES : stop;
    case 'improve': {
      if (F.gold < 150) return stop;
      let best = -1,
        bw = -1;
      for (const t of legal(s)) {
        if (t === stop) continue;
        const p = G.provinces[t - T.PROV];
        if (dist[p.i] >= 1 && p.wealth > bw) {
          bw = p.wealth;
          best = t;
        }
      }
      return best >= 0 ? best : stop;
    }
    case 'recruitWhere': {
      // Raises men on the frontier province that faces the most foreign men.
      let best = -1,
        bm = -1;
      for (const t of legal(s)) {
        if (t === stop) continue;
        const p = G.provinces[t - T.PROV];
        if (dist[p.i] !== 0) continue;
        let m = 0;
        for (const j of p.adj) if (G.provinces[j].owner !== f) m += G.provinces[j].men;
        if (m > bm) {
          bm = m;
          best = t;
        }
      }
      return best >= 0 ? best : stop;
    }
    case 'recruitAmount':
      return T.AMT + 1; // half the treasury
    case 'recruitMix':
      return T.MIX + PRESETS.indexOf('balanced');
    case 'move': {
      const p = G.provinces[s.subject];
      // On the frontier: attack the weakest neighbour it can take at good odds, else stay.
      if (dist[p.i] === 0) {
        let best = -1,
          bestOdds = 0;
        const A = attackStrength(p.u, p.q, null, boostOf(G, f));
        for (const j of p.adj) {
          const q = G.provinces[j];
          if (q.owner === f || (q.owner !== REBELS && !atWar(G, f, q.owner))) continue;
          const D = defendStrength(q.u, q.q, null, q.owner === REBELS ? null : boostOf(G, q.owner)) * wall(q);
          const odds = A / (A + D + 1e-9);
          if (odds > 0.62 && odds > bestOdds) {
            bestOdds = odds;
            best = j;
          }
        }
        return best >= 0 ? T.PROV + best : T.PROV + p.i;
      }
      // Inland: march one step towards the frontier.
      const step = p.adj.find((j) => G.provinces[j].owner === f && dist[j] >= 0 && dist[j] < dist[p.i]);
      return T.PROV + (step ?? p.i);
    }
    case 'moveShare':
      return T.FRAC + 3; // half
    case 'move2':
      return T.PROV + s.subject; // no second order
    case 'move2Share':
      return T.FRAC + 1;
    case 'leader':
      return T.PROV + s.subject; // the ruler stays at home
    case 'retreat':
      return T.RETREAT + RETREAT_AT.indexOf(0.8);
  }
}

/**
 * A scripted court whose answers `hook` may change: it returns a token for a step, or null to leave the step
 * to the script. `begin` runs once at the start of each plan (to look the position over).
 */
export function scriptedAgent(
  name: string,
  hook: (G: GameState, f: FactionId, s: Step, dist: number[]) => number | null = () => null,
  begin: (G: GameState, f: FactionId) => void = () => {},
): Agent {
  return {
    name,
    plan(G, f) {
      begin(G, f);
      const b = new PlanBuilder(G, f),
        dist = frontDistance(G, f);
      for (let s = b.step(); s; s = b.step()) {
        let t = hook(G, f, s, dist) ?? scripted(G, f, s, dist);
        if (!s.mask[t]) t = s.mask[T.STOP] ? T.STOP : legal(s)[0];
        b.take(t);
      }
      return b.plan.tokens;
    },
  };
}

export const ScriptedAgent: Agent = {
  name: 'scripted',
  plan(G, f) {
    const b = new PlanBuilder(G, f),
      dist = frontDistance(G, f);
    for (let s = b.step(); s; s = b.step()) {
      let t = scripted(G, f, s, dist);
      if (!s.mask[t]) t = s.mask[T.STOP] ? T.STOP : legal(s)[0];
      b.take(t);
    }
    return b.plan.tokens;
  },
};
