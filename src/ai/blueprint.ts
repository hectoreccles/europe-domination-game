// The blueprint: the network's policy played as it stands, with no search. Each court's plan is sampled
// from the policy decoder at a temperature (0 takes the most likely plan). It is the search's prior and its
// fallback when there is no time to search, and an arena opponent in its own right.
//
// Courts played by the same blueprint are planned together, in one batch through the network (planMany).

import type { FactionId, GameState } from '../engine/types.ts';
import { aiRand, type BatchAgent } from './agents.ts';
import { encode } from './encode.ts';
import type { Model } from './model.ts';
import { samplePlans } from './policy.ts';

export function blueprintAgent(model: Model, temperature = 0.6, name = 'blueprint'): BatchAgent {
  const planMany = async (Gs: GameState[], courts: FactionId[]) => {
    if (!courts.length) return [];
    const enc = await model.encode(courts.map((f, i) => encode(Gs[i], f)));
    // One generator for the batch, seeded from the game, the turn and the first court.
    const rnd = aiRand(Gs[0], courts[0], 0x424c5550);
    const out = await samplePlans(
      model,
      enc,
      courts.map((f, row) => ({ G: Gs[row], f, row, n: 1 })),
      { temperature, rnd },
    );
    return out.map((p) => p.tokens);
  };
  return {
    name,
    planMany,
    async plan(G, f) {
      return (await planMany([G], [f]))[0];
    },
  };
}
