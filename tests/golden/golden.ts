// Shared body of the golden.N.test.ts shards. Every scenario must reproduce the recorded state
// hash on every turn, so any change to how the game plays shows up here. `npm test` checks the first FAST_TURNS turns; `npm run test:golden`
// (GOLDEN=full) checks whole games.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { engineUnderTest } from './engine.ts';
import { CONTINUE_TURNS, FAST_TURNS, hash, play, playOn, SAVE_AT, SCENARIOS } from './scenarios.ts';

const FIXTURES = join(dirname(fileURLToPath(import.meta.url)), 'fixtures');
const FULL = process.env.GOLDEN === 'full';

/** The first index where two hash lists differ, for a readable failure. */
function firstDiff(a: string[], b: string[]): number {
  const n = Math.max(a.length, b.length);
  for (let i = 0; i < n; i++) if (a[i] !== b[i]) return i;
  return -1;
}

export function goldenShard(shard: number, of: number): void {
  const mine = SCENARIOS.filter((_, i) => i % of === shard);
  describe(`golden master (shard ${shard + 1}/${of}, ${FULL ? 'full games' : `${FAST_TURNS} turns`})`, () => {
    for (const sc of mine) {
      const fixture = JSON.parse(readFileSync(join(FIXTURES, `${sc.name}.json`), 'utf8')) as {
        hashes: string[];
        reload?: { loaded: string; turns: string[] };
      };

      it(`${sc.name} plays turn for turn as recorded`, () => {
        const { E, EDATA } = engineUnderTest();
        const turns = FULL ? sc.turns : FAST_TURNS;
        const got = play(E, EDATA, sc, turns);
        const want = fixture.hashes.slice(0, got.length);
        expect(got.length, 'game length').toBe(Math.min(fixture.hashes.length, turns + 1));
        const at = firstDiff(got, want);
        expect(at, `state first differs after turn ${at}`).toBe(-1);
      });

      const savePath = join(FIXTURES, `${sc.name}.save.json`);
      const reload = fixture.reload;
      if (reload && existsSync(savePath)) {
        it(`${sc.name}: a save from turn ${SAVE_AT} loads and plays on as recorded`, () => {
          const { E } = engineUnderTest();
          const G = E.deserialize(readFileSync(savePath, 'utf8'));
          expect(hash(E.serialize(G)), 'state once loaded').toBe(reload.loaded);
          const got = playOn(E, G, sc, CONTINUE_TURNS);
          expect(firstDiff(got, reload.turns), 'turns after loading diverge').toBe(-1);
        });
      }
    }
  });
}
