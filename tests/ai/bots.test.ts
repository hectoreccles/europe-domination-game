// The exploit bots the arena plays (tools/lib/bots.ts) write legal plans and play whole games.
import { describe, expect, it } from 'vitest';
import { applying, planAll, ScriptedAgent } from '../../src/ai/agents.ts';
import { applyPlan } from '../../src/ai/plan.ts';
import EDATA from '../../src/data/index.ts';
import E from '../../src/engine/index.ts';
import { cloneState } from '../../src/engine/sim.ts';
import { BOT_NAMES, bot } from '../../tools/lib/bots.ts';

describe('exploit bots', () => {
  for (const name of BOT_NAMES)
    it(`${name} plays legal plans`, async () => {
      const b = bot(name, { cap: 6, at: 15, park: 0.1, hold: 5 });
      const G = E.newGame(EDATA, { seed: 77, player: null, cards: true, cardsAll: true });
      const hero = G.order[2];
      for (let t = 0; t < 40 && !G.winner; t++) {
        if (G.factions[hero].alive) {
          const p = (await b.plan(cloneState(G), hero)) as number[];
          expect(applyPlan(cloneState(G), hero, p)).toBe(0);
        }
        E.endTurn(G, applying(await planAll(G, (f) => (f === hero ? b : ScriptedAgent))));
      }
      expect(G.turn).toBeGreaterThan(10);
    });
});
