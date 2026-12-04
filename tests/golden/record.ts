// Records the golden fixtures from the frozen legacy engine (legacy/engine.js).
//   npm run golden:record                 every scenario, in parallel
//   npm run golden:record -- ai-nocards   just the named scenarios
//   npm run golden:record:src             from the engine in src/ instead: after a deliberate change to the rules or the AI
// Each fixture holds one hash per turn; player scenarios also keep their full save at SAVE_AT,
// so later versions of the game can prove they still load saves made by this one.
// Only re-record when a change to the game's behaviour is deliberate.
import { fork } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { engineUnderTest } from './engine.ts';
import { loadLegacy } from './legacy.ts';
import { CONTINUE_TURNS, hash, play, playOn, SAVE_AT, SCENARIOS } from './scenarios.ts';

const HERE = dirname(fileURLToPath(import.meta.url));
const FIXTURES = join(HERE, 'fixtures');
const self = fileURLToPath(import.meta.url);
/** The engine to record from: the frozen legacy copy, or (GOLDEN_FROM=src) the one in src/. */
const source = () => (process.env.GOLDEN_FROM === 'src' ? { EENGINE: engineUnderTest().E, EDATA: engineUnderTest().EDATA } : loadLegacy());

function recordOne(name: string): void {
  const sc = SCENARIOS.find((s) => s.name === name);
  if (!sc) throw new Error(`No scenario ${name}`);
  const { EENGINE, EDATA } = source();
  let save: string | null = null;
  const hashes = play(EENGINE, EDATA, sc, sc.turns, (G, t) => {
    if (sc.player && t === SAVE_AT) save = EENGINE.serialize(G);
  });
  // A save loaded back: its state once loaded (loading migrates a few fields), then the turns after.
  let reload: { loaded: string; turns: string[] } | undefined;
  if (save) {
    writeFileSync(join(FIXTURES, `${name}.save.json`), save);
    const { EENGINE: E2 } = source();
    const G2 = E2.deserialize(save);
    reload = { loaded: hash(E2.serialize(G2)), turns: playOn(E2, G2, sc, CONTINUE_TURNS) };
  }
  writeFileSync(join(FIXTURES, `${name}.json`), `${JSON.stringify({ scenario: name, hashes, reload })}\n`);
}

if (process.env.GOLDEN_CHILD) {
  recordOne(process.env.GOLDEN_CHILD);
} else {
  const wanted = process.argv.slice(2);
  const queue = SCENARIOS.map((s) => s.name).filter((n) => !wanted.length || wanted.includes(n));
  const width = Math.max(1, availableParallelism() - 1);
  let failed = 0;
  const next = (): Promise<void> => {
    const name = queue.shift();
    if (!name) return Promise.resolve();
    const t0 = Date.now();
    return new Promise<void>((done) => {
      fork(self, [], { env: { ...process.env, GOLDEN_CHILD: name }, execArgv: ['--import', 'tsx'] }).on('exit', (code) => {
        if (code) failed++;
        console.log(`${code ? 'FAILED' : 'recorded'} ${name} (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
        done();
      });
    }).then(next);
  };
  await Promise.all(Array.from({ length: width }, next));
  if (failed) process.exit(1);
}
