// The arena: one agent (the hero) against a field of another, over seeded games, with the hero's court
// rotating through every seat. It is how each new AI is judged (the gates in docs/architecture.md).
//
//   npm run arena -- --hero blueprint:public/ai --field legacy --games 220 [--turns 200] [--workers 13]
//
// An agent is written as one of:
//   scripted | random | legacy | legacy+look | cheese | turtle | chest | park
//   blueprint:<dir>[:temperature]       the network in <dir> (encoder.onnx, step.onnx), no search
//   search:<dir>[:k=8,iters=48,...]     the network with equilibrium search (src/ai/search.ts); a smaller
//                                       value network in <dir>/value is used to score positions if present
//
// A game's score for each court is 1 for the winner (0 for the others) or, if no one has won at the turn
// limit, its share of the squared income shares (a court that holds a third of the income of a three-way
// split scores 1/3). The hero's fair score is 1/11. Its share of all income when the game ends (0 if it
// fell) is printed too: noisier games are settled by who wins, but the share shows how well it held up. Prints the hero's mean score and win rate, with 95%
// confidence intervals, and the scores by seat.
//
// With --out <file>, every game's result is written as JSON, for comparing two agents on the same games
// (tools/compare.ts): the same --base and --games give the same seeds and seats.
//
// With --record <dir>, every turn the hero played is written down as a training shard per game (what it saw,
// and its plan): the exploiter (ai-train exploit.py) learns from its own games this way.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { type Agent, applying, planAll } from '../src/ai/agents.ts';
import { encode } from '../src/ai/encode.ts';
import { COURTS, replayPlan } from '../src/ai/plan.ts';
import { GameRecorder, hiddenOf, outcomeOf } from '../src/ai/shards.ts';
import type { FactionId } from '../src/engine/types.ts';
import { agentOf } from './lib/agents.ts';
import { E, EDATA } from './lib/engine.ts';
import { defaultWorkers, isMainThread, runJobs, serveJobs, workerSettings, writeProgress } from './lib/pool.ts';
import { writeGame } from './lib/write.ts';

interface Settings {
  hero: string;
  field: string;
  turns: number;
  base: number;
  record: string;
}

interface Result {
  seat: FactionId;
  score: number;
  share: number;
  won: boolean;
  winner: FactionId | null;
  turns: number;
}

let cache: { hero: Agent; field: Agent } | null = null;
async function play(i: number): Promise<Result> {
  const s = workerSettings<Settings>() ?? settings;
  cache = cache ?? { hero: await agentOf(s.hero), field: await agentOf(s.field) };
  const { hero, field } = cache;
  const seat = COURTS[i % COURTS.length];
  const G = E.newGame(EDATA, { seed: s.base + i, player: null, cards: true, cardsAll: true });
  const rec = s.record ? new GameRecorder() : null;
  for (let t = 0; t < s.turns && !G.winner; t++) {
    const plans = await planAll(G, (f) => (f === seat ? hero : field));
    if (rec && plans.has(seat)) {
      const plan = replayPlan(G, seat, plans.get(seat)!);
      rec.add(G.turn, encode(G, seat), hiddenOf(G), plan);
      plans.set(seat, plan.tokens);
    }
    E.endTurn(G, applying(plans));
  }
  if (rec) writeGame(join(s.record, `game-${s.base + i}.bin.gz`), rec, G, { seed: s.base + i, teacher: s.hero, seat });
  const o = outcomeOf(G);
  const k = COURTS.indexOf(seat);
  let score: number;
  if (o.winner >= 0) score = o.winner === k ? 1 : 0;
  else {
    const sq = o.shares.reduce((a, x) => a + x * x, 0);
    score = sq ? (o.shares[k] * o.shares[k]) / sq : 0;
  }
  return { seat, score, share: o.shares[k], won: o.winner === k, winner: G.winner ?? null, turns: G.turn };
}

/** Mean and 95% interval half-width. */
function stat(xs: number[]) {
  const n = xs.length,
    m = xs.reduce((a, b) => a + b, 0) / n,
    v = xs.reduce((a, b) => a + (b - m) ** 2, 0) / Math.max(1, n - 1);
  return { m, h: 1.96 * Math.sqrt(v / n) };
}

let settings: Settings;
if (isMainThread) {
  const { values } = parseArgs({
    options: {
      hero: { type: 'string', default: 'scripted' },
      field: { type: 'string', default: 'scripted' },
      games: { type: 'string', default: '110' },
      turns: { type: 'string', default: '200' },
      base: { type: 'string', default: '100000' },
      workers: { type: 'string', default: String(defaultWorkers()) },
      progress: { type: 'string', default: '' },
      json: { type: 'boolean', default: false },
      record: { type: 'string', default: '' },
      out: { type: 'string', default: '' },
    },
  });
  settings = { hero: values.hero!, field: values.field!, turns: +values.turns!, base: +values.base!, record: values.record! };
  if (settings.record) mkdirSync(settings.record, { recursive: true });
  const t0 = Date.now();
  const games = Array.from({ length: +values.games! }, (_, i) => i);
  const progress = values.progress ? (done: number) => writeProgress(values.progress!, done, games.length, t0) : undefined;
  progress?.(0);
  const res = await runJobs(import.meta.url, games, play, +values.workers!, settings, (_i, _r, done) => progress?.(done));
  if (values.out)
    writeFileSync(values.out, JSON.stringify({ hero: settings.hero, field: settings.field, base: settings.base, games: res }));
  const sc = stat(res.map((r) => r.score)),
    wr = stat(res.map((r) => (r.won ? 1 : 0))),
    sh = stat(res.map((r) => r.share)),
    decided = res.filter((r) => r.winner).length;
  const summary = {
    hero: settings.hero,
    field: settings.field,
    games: res.length,
    score: sc.m,
    scoreCI: sc.h,
    winRate: wr.m,
    winCI: wr.h,
    share: sh.m,
    shareCI: sh.h,
    decided: decided / res.length,
    turns: res.reduce((a, r) => a + r.turns, 0) / res.length,
    seconds: (Date.now() - t0) / 1000,
  };
  if (values.json) console.log(JSON.stringify(summary));
  else {
    const pc = (x: number) => `${(x * 100).toFixed(1)}%`;
    console.log(`${summary.hero} against ${summary.field}, ${res.length} games (fair share ${pc(1 / COURTS.length)})`);
    console.log(`  score ${pc(sc.m)} ± ${pc(sc.h)}, won ${pc(wr.m)} ± ${pc(wr.h)}, income share at the end ${pc(sh.m)} ± ${pc(sh.h)}`);
    console.log(
      `  ${pc(summary.decided)} of games won outright, ${summary.turns.toFixed(0)} turns on average, ${summary.seconds.toFixed(0)} s`,
    );
    const by = COURTS.map((c) => {
      const rs = res.filter((r) => r.seat === c);
      return `${c} ${rs.length ? pc(rs.reduce((a, r) => a + r.score, 0) / rs.length) : '-'}`;
    });
    console.log(`  by seat: ${by.join(', ')}`);
  }
} else serveJobs(play);
