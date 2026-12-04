// Paired test of an AI upgrade. For each seed, a computer-only game is played twice: as it is, and with one
// court (rotating with the seed) upgraded. Score: that court's mean share of Europe's income over turns
// --from to --turns (0 once destroyed). Prints one JSON line a seed, then the mean change with its error.
//
//   npm run ab -- --seeds 40 --up worthEdict+g.leaderOdds=0.7 [--cfg upkeep=0.3] [--difficulty hard]
//                  [--style varied] [--turns 150] [--from 51] [--base 1000] [--workers 8] [--out runs.jsonl]
//
// --up: aiv switches for the upgraded court, joined with +; g.name=value sets one of its brain's genes.
// Seeds run from --base; each worker of the old shell fan-out took its own block of 1000, which --blocks keeps.
import { appendFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import type { FactionId } from '../src/engine/types.ts';
import { applyCfg, DIFFICULTIES, E, EDATA, STYLES } from './lib/engine.ts';
import { defaultWorkers, isMainThread, runJobs, serveJobs, workerSettings } from './lib/pool.ts';

interface Settings {
  up: string;
  cfg: string;
  difficulty: string;
  style?: string;
  turns: number;
  from: number;
}
interface Result {
  seed: number;
  f: FactionId;
  base: number;
  up: number;
  bdead: boolean;
  udead: boolean;
}

/** A level or style by name, or by its number in the old tools' lists. */
const pick = (list: readonly string[], v: string) => (/^\d+$/.test(v) ? list[+v]! : v);

function setup(s: Settings) {
  applyCfg(s.cfg);
  const aiv: Record<string, number> = {};
  let brain: Record<string, number> | null = null;
  for (const x of s.up.split('+')) {
    if (!x) continue;
    const m = /^g\.(\w+)=([-\d.]+)$/.exec(x);
    if (m) {
      brain = brain || {};
      brain[m[1]!] = +m[2]!;
    } else aiv[x] = 1;
  }
  function play(seed: number, who: FactionId | null) {
    const G = E.newGame(EDATA, {
      seed,
      player: null,
      difficulty: s.difficulty as never,
      ...(s.style ? { style: s.style as never } : {}),
      cards: true,
      cardsAll: true,
    });
    if (who) {
      G.factions[who]!.aiv = aiv;
      if (brain) G.factions[who]!.brain = brain;
    }
    const sum: Record<FactionId, number> = {};
    let n = 0;
    for (const f of G.order) sum[f] = 0;
    for (let t = 1; t <= s.turns; t++) {
      if (!G.winner) E.endTurn(G);
      if (t >= s.from) {
        n++;
        for (const f of G.order) if (G.factions[f]!.alive) sum[f]! += E.hegemonTest(G, f).share;
      }
    }
    const out: Record<FactionId, { s: number; dead: boolean }> = {};
    for (const f of G.order) out[f] = { s: sum[f]! / n, dead: !G.factions[f]!.alive };
    return { r: out, order: G.order };
  }
  return (seed: number): Result => {
    const b = play(seed, null),
      f = b.order[seed % b.order.length]!,
      v = play(seed, f);
    return { seed, f, base: +b.r[f]!.s.toFixed(4), up: +v.r[f]!.s.toFixed(4), bdead: b.r[f]!.dead, udead: v.r[f]!.dead };
  };
}

/** The mean paired change in share, its standard error, and the deaths (absum.js). */
export function summary(L: Result[]) {
  const d = L.map((o) => o.up - o.base),
    n = d.length,
    m = d.reduce((a, b) => a + b, 0) / n;
  const sd = Math.sqrt(d.reduce((a, b) => a + (b - m) * (b - m), 0) / (n - 1));
  const mb = L.reduce((a, o) => a + o.base, 0) / n;
  return `games ${n} base share ${(mb * 100).toFixed(2)}% change ${(m * 100).toFixed(2)} ± ${((sd / Math.sqrt(n)) * 100).toFixed(2)} points | destroyed base ${L.filter((o) => o.bdead).length} upgraded ${L.filter((o) => o.udead).length}`;
}

if (isMainThread) {
  const { values: a } = parseArgs({
    options: {
      seeds: { type: 'string', default: '4' },
      base: { type: 'string', default: '1000' },
      blocks: { type: 'string', default: '1' },
      up: { type: 'string', default: '' },
      cfg: { type: 'string', default: '' },
      difficulty: { type: 'string', default: 'hard' },
      style: { type: 'string' },
      turns: { type: 'string', default: '150' },
      from: { type: 'string', default: '51' },
      workers: { type: 'string', default: String(defaultWorkers()) },
      out: { type: 'string' },
    },
  });
  const settings: Settings = {
    up: a.up,
    cfg: a.cfg,
    difficulty: pick(DIFFICULTIES, a.difficulty),
    style: a.style && pick(STYLES, a.style),
    turns: +a.turns,
    from: +a.from,
  };
  // --blocks N plays --seeds seeds from each of base, base+1000, … (the old 14-worker fan-out used 14 blocks).
  const seeds: number[] = [];
  for (let b = 0; b < +a.blocks; b++) for (let g = 0; g < +a.seeds; g++) seeds.push(+a.base + b * 1000 + g);
  const results = await runJobs(import.meta.url, seeds, setup(settings), +a.workers, settings);
  for (const r of results) {
    const line = JSON.stringify(r);
    console.log(line);
    if (a.out) appendFileSync(a.out, `${line}\n`);
  }
  console.log(summary(results));
} else serveJobs(setup(workerSettings<Settings>()));
