// Records the old computer courts' play as training data for the first network (behaviour cloning).
// Every court is the old AI (src/ai/classic), read back as plans; a share of court-turns is written down.
//
//   npm run record-bc -- --games 2000 --out ai-train/data/bc [--sample 0.25] [--turns 200] [--base 1] [--workers 13]
//
// One gzipped shard per game (see src/ai/shards.ts).
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { aiRand, applying, computerCourts } from '../src/ai/agents.ts';
import { legacyTurn } from '../src/ai/classic/agent.ts';
import { encode } from '../src/ai/encode.ts';
import { GameRecorder, hiddenOf } from '../src/ai/shards.ts';
import type { Courts } from '../src/engine/agent.ts';
import { cloneState } from '../src/engine/sim.ts';
import { E, EDATA } from './lib/engine.ts';
import { defaultWorkers, isMainThread, runJobs, serveJobs, workerSettings } from './lib/pool.ts';
import { writeGame } from './lib/write.ts';

interface Settings {
  out: string;
  sample: number;
  turns: number;
}

function play(seed: number) {
  const s = workerSettings<Settings>() ?? settings;
  const G = E.newGame(EDATA, { seed, player: null, cards: true, cardsAll: true });
  const rec = new GameRecorder();
  let agree = 0,
    men = 0;
  // Every court plans on its own copy of the turn's start (as agents do, see src/ai/agents.ts); a share of
  // court-turns is written down: what the court saw, what was hidden from it, and its plan.
  const courts: Courts = (G) => {
    const plans = new Map<string, number[]>();
    for (const f of computerCourts(G)) {
      const keep = aiRand(G, f, 0x5eed)() < s.sample;
      const r = legacyTurn(cloneState(G), f, false, keep);
      if (keep) rec.add(G.turn, encode(G, f), hiddenOf(G), r.plan);
      plans.set(f, r.plan.tokens);
      agree += r.agreement.marched * r.agreement.men;
      men += r.agreement.men;
    }
    applying(plans)(G);
  };
  for (let t = 0; t < s.turns && !G.winner; t++) E.endTurn(G, courts);
  writeGame(join(s.out, `game-${seed}.bin.gz`), rec, G, { seed, teacher: 'legacy' });
  return { seed, samples: rec.size, turns: G.turn, winner: G.winner, agreement: men ? agree / men : 1 };
}

let settings: Settings;
if (isMainThread) {
  const { values } = parseArgs({
    options: {
      games: { type: 'string', default: '100' },
      out: { type: 'string', default: 'ai-train/data/bc' },
      sample: { type: 'string', default: '0.25' },
      turns: { type: 'string', default: '200' },
      base: { type: 'string', default: '1' },
      workers: { type: 'string', default: String(defaultWorkers()) },
    },
  });
  settings = { out: values.out!, sample: +values.sample!, turns: +values.turns! };
  mkdirSync(settings.out, { recursive: true });
  const seeds = Array.from({ length: +values.games! }, (_, i) => +values.base! + i);
  const t0 = Date.now();
  const res = await runJobs(import.meta.url, seeds, play, +values.workers!, settings);
  const samples = res.reduce((n, r) => n + r.samples, 0),
    won = res.filter((r) => r.winner).length,
    agree = res.reduce((a, r) => a + r.agreement, 0) / res.length;
  console.log(
    `${res.length} games, ${samples} samples, ${won} won outright, plan agreement ${agree.toFixed(3)}, ${((Date.now() - t0) / 1000).toFixed(0)} s`,
  );
} else serveJobs(play);
