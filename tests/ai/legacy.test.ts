// The old computer courts, read back as plans (src/ai/classic), must stay close to what they really did: the
// first network learns from these plans, and they are the yardstick the new AI is measured against.
// They are also the Classic AI players can choose on the start screen.
import { describe, expect, it } from 'vitest';
import { courtsOf } from '../../src/ai/agents.ts';
import { legacyTurn } from '../../src/ai/classic/agent.ts';
import EDATA from '../../src/data/index.ts';
import E from '../../src/engine/index.ts';

describe('legacy courts as plans', () => {
  it('march at least 95% of their men the way the old AI did', () => {
    let same = 0,
      men = 0;
    for (const seed of [101, 102]) {
      const G = E.newGame(EDATA, { seed, player: null, cards: true, cardsAll: true });
      const courts = courtsOf(() => ({
        name: 'legacy',
        plan(G, f) {
          const r = legacyTurn(G, f, false);
          same += r.agreement.marched * r.agreement.men;
          men += r.agreement.men;
          return r.plan.tokens;
        },
      }));
      for (let t = 0; t < 60 && !G.winner; t++) E.endTurn(G, courts);
    }
    expect(same / men).toBeGreaterThan(0.95);
  });
});
