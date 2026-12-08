// Saves made before the AI rebuild (format version 1: relations, difficulty, computer personalities) must
// still load, lose what the game no longer has, and play on.
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { engineUnderTest } from './engine.ts';
import { courts } from './scenarios.ts';

const V1 = join(dirname(fileURLToPath(import.meta.url)), 'fixtures', 'v1');

describe('version 1 saves', () => {
  for (const file of readdirSync(V1).filter((f) => f.endsWith('.save.json'))) {
    it(`${file} loads and plays 10 turns`, () => {
      const { E } = engineUnderTest();
      const G = E.deserialize(readFileSync(join(V1, file), 'utf8'));
      expect(G.version).toBe(E.SAVE_VERSION);
      for (const k of ['rel', 'base', 'threat', 'difficulty', 'style']) expect(G[k], k).toBeUndefined();
      for (const f of G.order) {
        expect(G.factions[f].brain).toBeUndefined();
        expect((G.factions[f].pers as Record<string, unknown>).aggression).toBeUndefined();
      }
      const t0 = G.turn;
      for (let t = 0; t < 10 && !G.winner; t++) {
        let waiting = E.endTurn(G, courts);
        for (let n = 0; waiting && n < 100; n++) {
          const B = E.pendingBattle(G);
          if (!B) break;
          waiting = E.decide(G, B.where, null);
        }
      }
      expect(G.turn > t0 || !!G.winner).toBe(true);
      // And it saves and loads again unchanged.
      expect(E.serialize(E.deserialize(E.serialize(G)))).toBe(E.serialize(G));
    });
  }
});
