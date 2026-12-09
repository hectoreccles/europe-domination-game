// Self-play actors: every court plays by equilibrium search with the current network, and what each court
// saw and played is written down as training data (expert iteration: the network learns to play as the
// search did, and to foresee how its games end). ai-train/src/aitrain/loop.py runs this, trains on its
// shards, and promotes the new network if it beats the old in the arena.
//
//   npm run selfplay -- --model public/ai --games 200 --out ai-train/data/sp/0001 [--search k=6,iters=16,refine=6]
//                       [--sample 0.5] [--turns 200] [--base 1000000] [--workers 13]
//
// With --league <agent> (an arena spec, e.g. an exploiter's blueprint), a share of games (--league-share) has
// one court played by that agent instead; its turns are not recorded, so the others learn to beat it.
//
// One gzipped shard per game (see src/ai/shards.ts), in the same form record-bc writes.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { aiRand, applying, computerCourts } from '../src/ai/agents.ts';
import { encode } from '../src/ai/encode.ts';
import { COURTS, plays, replayPlan } from '../src/ai/plan.ts';
import { search } from '../src/ai/search.ts';
import { GameRecorder, hiddenOf } from '../src/ai/shards.ts';
import { cloneState } from '../src/engine/sim.ts';
import type { FactionId } from '../src/engine/types.ts';
import { agentOf, model, searchOptions } from './lib/agents.ts';
import { E, EDATA } from './lib/engine.ts';
import { defaultWorkers, isMainThread, runJobs, serveJobs, workerSettings, writeProgress } from './lib/pool.ts';
import { writeGame } from './lib/write.ts';

interface Settings {
  model: string;
  search: string;
  out: string;
  sample: number;
  turns: number;
  league: string;
  leagueShare: number;
}

async function play(seed: number) {
  const s = workerSettings<Settings>() ?? settings;
  const m = await model(s.model),
    opts = await searchOptions(s.model, s.search);
  const G = E.newGame(EDATA, { seed, player: null, cards: true, cardsAll: true });
  const rec = new GameRecorder();
  const t0 = Date.now();
  const pick = aiRand(G, COURTS[0], 0x4c454147);
  const other = s.league && pick() < s.leagueShare ? { f: COURTS[seed % COURTS.length], agent: await agentOf(s.league) } : null;
  for (let t = 0; t < s.turns && !G.winner; t++) {
    const courts = computerCourts(G).filter((f) => f !== other?.f);
    const res = await search(m, cloneState(G), courts, opts);
    const plans = new Map<FactionId, number[]>();
    if (other && plays(G, other.f)) plans.set(other.f, await other.agent.plan(cloneState(G), other.f));
    for (const r of res) {
      const plan = replayPlan(G, r.f, r.plans[r.play]);
      plans.set(r.f, plan.tokens);
      if (aiRand(G, r.f, 0x5eed)() < s.sample) rec.add(G.turn, encode(G, r.f), hiddenOf(G), plan);
    }
    E.endTurn(G, applying(plans));
  }
  writeGame(join(s.out, `game-${seed}.bin.gz`), rec, G, {
    seed,
    teacher: 'search',
    model: s.model,
    search: s.search,
    league: other ? { f: other.f, agent: s.league } : null,
  });
  return { seed, samples: rec.size, turns: G.turn, winner: G.winner ?? null, seconds: (Date.now() - t0) / 1000 };
}

let settings: Settings;
if (isMainThread) {
  const { values } = parseArgs({
    options: {
      model: { type: 'string', default: 'public/ai' },
      search: { type: 'string', default: 'k=6,iters=16,refine=6' },
      games: { type: 'string', default: '100' },
      out: { type: 'string', default: 'ai-train/data/sp/0000' },
      sample: { type: 'string', default: '0.5' },
      turns: { type: 'string', default: '200' },
      base: { type: 'string', default: '1000000' },
      workers: { type: 'string', default: String(defaultWorkers()) },
      progress: { type: 'string', default: '' },
      league: { type: 'string', default: '' },
      'league-share': { type: 'string', default: '0.25' },
    },
  });
  settings = {
    model: values.model!,
    search: values.search!,
    out: values.out!,
    sample: +values.sample!,
    turns: +values.turns!,
    league: values.league!,
    leagueShare: +values['league-share']!,
  };
  mkdirSync(settings.out, { recursive: true });
  const seeds = Array.from({ length: +values.games! }, (_, i) => +values.base! + i);
  const t0 = Date.now();
  const progress = values.progress ? (done: number) => writeProgress(values.progress!, done, seeds.length, t0) : undefined;
  progress?.(0);
  const res = await runJobs(import.meta.url, seeds, play, +values.workers!, settings, (_i, _r, done) => progress?.(done));
  const samples = res.reduce((n, r) => n + r.samples, 0),
    won = res.filter((r) => r.winner).length,
    turns = res.reduce((n, r) => n + r.turns, 0);
  console.log(
    `${res.length} games, ${samples} samples, ${won} won outright, ${(turns / res.length).toFixed(0)} turns a game, ${((Date.now() - t0) / 1000).toFixed(0)} s`,
  );
} else serveJobs(play);
