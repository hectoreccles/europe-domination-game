// Equilibrium search: how a computer court decides its turn (after Gray et al. 2020, "Human-Level
// Performance in No-Press Diplomacy via Equilibrium Search").
//
// Every court moves at once, so a court's best plan depends on what the others will do, and theirs on its.
// The search looks for an equilibrium of the one-turn game the courts are in:
//
//  1. Public position. Other courts' gold and cards are hidden, so the search starts from the position as
//     everyone can see it: each court's gold is the network's estimate of it (its belief head), and no one
//     holds cards. No court's secrets are used, so one search serves every computer court.
//  2. Candidates. For each court that matters to the courts searching (they themselves, and every court
//     that borders one of them or is at war with one), the policy writes K plans (the most likely one among
//     them); duplicates go. The other courts are held to their most likely plan.
//  3. Regret matching. Each iteration draws a plan for every court from its current strategy, then for each
//     court scores every one of its candidates against the others' draws: the turn is played out on a copy
//     (fresh dice), and the value network says how likely the court is to win from there. Regrets are
//     discounted linearly and the latest counts twice (optimism); a strategy plays each candidate in
//     proportion to its positive regret.
//  4. Private refinement. Each computer court then scores its own candidates (and new ones written with its
//     true gold and cards) against the others' equilibrium strategies, on the position with its secrets put
//     back, and updates only its own regrets.
//  5. Play. The court's plan is drawn from its average strategy.
//
// The search is anytime: it stops at its iteration count or its time budget, whichever comes first, and
// plays the strategy it has. Its random numbers come from its own generator (aiRand), never G.rand.

import { atWar, borders } from '../engine/queries.ts';
import { cloneState } from '../engine/sim.ts';
import { endTurn } from '../engine/turn.ts';
import type { FactionId, GameState } from '../engine/types.ts';
import { aiRand, applying, type BatchAgent } from './agents.ts';
import { encode } from './encode.ts';
import type { Model } from './model.ts';
import { BELIEF_F } from './model.ts';
import { COURTS, N_COURT, plays } from './plan.ts';
import { samplePlans } from './policy.ts';

// ---------------------------------------------------------------------------------------------------------
// Regret matching for one player.

/** Linear, optimistic regret matching over n actions. */
export class Regrets {
  readonly n: number;
  /** Cumulative (discounted) regret, the latest instant regret, and the weighted sum of strategies played. */
  private R: Float64Array;
  private last: Float64Array;
  private avg: Float64Array;
  private t = 0;
  constructor(n: number) {
    this.n = n;
    this.R = new Float64Array(n);
    this.last = new Float64Array(n);
    this.avg = new Float64Array(n);
  }

  /** The current strategy: proportional to positive (optimistic) regret, uniform when there is none. */
  strategy(): Float64Array {
    const s = new Float64Array(this.n);
    let z = 0;
    for (let i = 0; i < this.n; i++) z += s[i] = Math.max(0, this.R[i] + this.last[i]);
    if (z <= 0) s.fill(1 / this.n);
    else for (let i = 0; i < this.n; i++) s[i] /= z;
    return s;
  }

  /**
   * One update: `u` is the payoff of each action against the others' play this iteration, `base` the payoff
   * of what this player played (by default the strategy's expected payoff).
   */
  update(u: ArrayLike<number>, base?: number) {
    const s = this.strategy();
    let b = base ?? 0;
    if (base == null) for (let i = 0; i < this.n; i++) b += s[i] * u[i];
    this.t++;
    const d = this.t / (this.t + 1); // linear discounting of what came before
    for (let i = 0; i < this.n; i++) {
      this.last[i] = u[i] - b;
      this.R[i] = this.R[i] * d + this.last[i];
      this.avg[i] = this.avg[i] * d + s[i];
    }
  }

  /** The average strategy (weighted towards later iterations). */
  average(): Float64Array {
    const s = new Float64Array(this.n);
    let z = 0;
    for (let i = 0; i < this.n; i++) z += s[i] = this.avg[i];
    if (z <= 0) return this.strategy();
    for (let i = 0; i < this.n; i++) s[i] /= z;
    return s;
  }
}

/** Draws an index from a distribution. */
export function draw(p: ArrayLike<number>, rnd: () => number) {
  let u = rnd();
  for (let i = 0; i < p.length; i++) {
    u -= p[i];
    if (u <= 0) return i;
  }
  return p.length - 1;
}

// ---------------------------------------------------------------------------------------------------------
// The search.

export interface SearchOptions {
  /** Candidate plans written per court (before duplicates are dropped). */
  k: number;
  /** Regret-matching iterations of the joint search, and of each court's private refinement. */
  iters: number;
  refine: number;
  /** Stop when this many milliseconds have passed (the joint search gets two thirds). */
  budgetMs: number;
  /** Temperature the candidates are written at. */
  temperature: number;
  /** A smaller network to score positions with (its value head only); by default the policy's own. */
  value?: Model;
}
export const SEARCH_DEFAULTS: SearchOptions = { k: 8, iters: 48, refine: 16, budgetMs: 3000, temperature: 1 };

/** What a search found for one court: its candidates, and the strategy over them it plays from. */
export interface CourtResult {
  f: FactionId;
  plans: number[][];
  strategy: number[];
  /** The plan drawn to play. */
  play: number;
}

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

/** The position as every court can see it: gold from the belief head's estimate, no cards held or offered. */
function publicPosition(G: GameState, belief: Float32Array, beliefRow: (c: FactionId) => number) {
  const P = cloneState(G);
  P.player = null;
  for (const c of COURTS) {
    const F = P.factions[c];
    if (!F) continue;
    F.isPlayer = false;
    if (!F.alive) continue;
    const r = beliefRow(c);
    const lg = belief[(r * N_COURT + COURTS.indexOf(c)) * BELIEF_F];
    F.gold = Math.max(0, Math.round(Math.expm1(Math.max(0, lg) * 7)));
    F.held = [];
    F.offers = [];
  }
  return P;
}

/** Court f's own view: the public position with its true gold, cards and offers put back. */
function privatePosition(P: GameState, G: GameState, f: FactionId) {
  const S = cloneState(P);
  const T = G.factions[f];
  S.factions[f].gold = T.gold;
  S.factions[f].held = (T.held || []).map((h) => ({ ...h }));
  S.factions[f].offers = (T.offers || []).map((o) => ({ ...o, cards: o.cards.map((c) => ({ ...c })) }));
  return S;
}

/** Drops repeated plans. */
function unique(plans: number[][]) {
  const seen = new Set<string>(),
    out: number[][] = [];
  for (const p of plans) {
    const k = p.join(',');
    if (!seen.has(k)) {
      seen.add(k);
      out.push(p);
    }
  }
  return out;
}

/**
 * Plays out joint plans on copies of `from` and returns, for each, court `who`'s chance of winning from the
 * position reached (as the value network sees it from that court's view). `seed` draws the dice.
 */
async function score(model: Model, from: GameState, jobs: { plans: Map<FactionId, number[]>; who: FactionId; seed: number }[]) {
  const obs = [],
    done: (number | null)[] = [];
  for (const j of jobs) {
    const S = cloneState(from);
    S.rs = j.seed | 0;
    endTurnSim(S, j.plans);
    if (S.winner) done.push(S.winner === j.who ? 1 : 0);
    else if (!S.factions[j.who].alive) done.push(0);
    else {
      done.push(null);
      obs.push(encode(S, j.who));
    }
  }
  const e = obs.length ? await model.encode(obs) : null;
  let r = 0;
  return jobs.map((j, i) => {
    const d = done[i];
    if (d != null) return d;
    return e!.value[r++ * N_COURT + COURTS.indexOf(j.who)];
  });
}

/** Ends the turn on a simulation copy with these plans (every court a computer court). */
function endTurnSim(S: GameState, plans: Map<FactionId, number[]>) {
  endTurn(S, applying(plans));
}

/**
 * The search for one turn: a joint equilibrium of every court that plays, then each of `courts` (the
 * computer courts asking) refines its own strategy with its secrets. G is the turn as it begins.
 */
export async function search(model: Model, G: GameState, courts: FactionId[], opts: Partial<SearchOptions> = {}): Promise<CourtResult[]> {
  const o = { ...SEARCH_DEFAULTS, ...opts };
  const t0 = now();
  const rnd = aiRand(G, courts[0] ?? COURTS[0], 0x53524348);
  const seed = () => Math.floor(rnd() * 4294967296);
  const players = G.order.filter((f) => plays(G, f));

  // 1. Public position: each court's gold as some other court would estimate it.
  const views = await model.encode(players.map((f) => encode(G, f)));
  const rowOf = new Map(players.map((f, i) => [f, i]));
  const P = publicPosition(G, views.belief, (c) => {
    const r = rowOf.get(c) ?? 0;
    return players.length > 1 ? (r + 1) % players.length : r;
  });

  // 2. Candidates for every court, written on the public position (plus the most likely plan).
  const pub = await model.encode(players.map((f) => encode(P, f)));
  const asking = courts.filter((f) => plays(G, f));
  const near = new Set(players.filter((f) => asking.some((c) => c === f || atWar(G, c, f) || borders(G, c, f))));
  const jobs = players.flatMap((f, row) => (near.has(f) ? [{ G: P, f, row, n: o.k }] : []));
  const [sampled, greedy] = await Promise.all([
    samplePlans(model, pub, jobs, { temperature: o.temperature, rnd }),
    samplePlans(
      model,
      pub,
      players.map((f, row) => ({ G: P, f, row, n: 1 })),
      { temperature: 0, rnd },
    ),
  ]);
  const cands = new Map<FactionId, number[][]>();
  for (const f of players)
    cands.set(f, unique([...greedy.filter((s) => s.f === f), ...sampled.filter((s) => s.f === f)].map((s) => s.tokens)));
  const rm = new Map(players.map((f) => [f, new Regrets(cands.get(f)!.length)]));

  // 3. Joint regret matching.
  const searched = players.filter((f) => cands.get(f)!.length > 1);
  for (let t = 0; t < o.iters && searched.length && now() - t0 < (o.budgetMs * 2) / 3; t++) {
    const pick = new Map(players.map((f) => [f, draw(rm.get(f)!.strategy(), rnd)]));
    const dice = seed();
    const work: { plans: Map<FactionId, number[]>; who: FactionId; seed: number }[] = [],
      owner: { f: FactionId; a: number }[] = [];
    for (const f of searched)
      cands.get(f)!.forEach((plan, a) => {
        const plans = new Map(players.map((g) => [g, cands.get(g)![pick.get(g)!]]));
        plans.set(f, plan);
        work.push({ plans, who: f, seed: dice });
        owner.push({ f, a });
      });
    const v = await score(o.value ?? model, P, work);
    const u = new Map(searched.map((f) => [f, new Float64Array(cands.get(f)!.length)]));
    owner.forEach((w, i) => {
      u.get(w.f)![w.a] = v[i];
    });
    for (const f of searched) rm.get(f)!.update(u.get(f)!, u.get(f)![pick.get(f)!]);
  }
  const eq = new Map(players.map((f) => [f, rm.get(f)!.average()]));

  // 4. Private refinement, and 5. the plan each court plays.
  const out: CourtResult[] = [];
  for (const f of courts) {
    if (!plays(G, f)) continue;
    const S = privatePosition(P, G, f);
    const mine = await model.encode([encode(S, f)]);
    const own = await samplePlans(model, mine, [{ G: S, f, row: 0, n: o.k }], { temperature: o.temperature, rnd });
    const plans = unique([...cands.get(f)!, ...own.map((s) => s.tokens)]);
    const r = new Regrets(plans.length);
    const budgetEnd = t0 + o.budgetMs;
    for (let t = 0; t < o.refine && plans.length > 1 && (t === 0 || now() < budgetEnd); t++) {
      // Every candidate is scored against the same draw of the others, with the same dice.
      const others = new Map(players.map((g) => [g, cands.get(g)![draw(eq.get(g)!, rnd)]]));
      const dice = seed();
      const work = plans.map((plan) => ({ plans: new Map(others).set(f, plan), who: f, seed: dice }));
      r.update(await score(o.value ?? model, S, work));
    }
    const strat = plans.length > 1 ? r.average() : Float64Array.of(1);
    const play = draw(strat, rnd);
    out.push({ f, plans, strategy: Array.from(strat), play });
  }
  return out;
}

/** The search as an agent: the computer courts it plays share one joint search each turn. */
export function searchAgent(model: Model, opts: Partial<SearchOptions> = {}, name = 'search'): BatchAgent {
  const planMany = async (Gs: GameState[], courts: FactionId[]) => {
    if (!courts.length) return [];
    const res = await search(model, Gs[0], courts, opts);
    return courts.map((f) => {
      const r = res.find((x) => x.f === f);
      return r ? r.plans[r.play] : [];
    });
  };
  return {
    name,
    planMany,
    async plan(G, f) {
      return (await planMany([G], [f]))[0];
    },
  };
}
