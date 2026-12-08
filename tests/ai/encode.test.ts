// The encoder (src/ai/encode.ts) gives every feature a fixed place, and shows a court nothing it could not
// see as a player: other courts' gold and cards must not change its view.
import { describe, expect, it } from 'vitest';
import { courtsOf, ScriptedAgent } from '../../src/ai/agents.ts';
import { COURT_F, encode, GLOB_F, PAIR_F, PROV_F } from '../../src/ai/encode.ts';
import { N_COURT, N_PROV } from '../../src/ai/plan.ts';
import EDATA from '../../src/data/index.ts';
import E from '../../src/engine/index.ts';
import { cloneState } from '../../src/engine/sim.ts';

function midGame() {
  const G = E.newGame(EDATA, { seed: 5, player: null, cards: true, cardsAll: true });
  for (let t = 0; t < 30; t++)
    E.endTurn(
      G,
      courtsOf(() => ScriptedAgent),
    );
  return G;
}

describe('encode', () => {
  it('fills arrays of the declared sizes with finite values', () => {
    const G = midGame();
    for (const f of G.order) {
      const o = encode(G, f);
      expect(o.prov.length).toBe(N_PROV * PROV_F);
      expect(o.court.length).toBe(N_COURT * COURT_F);
      expect(o.pair.length).toBe(N_COURT * N_COURT * PAIR_F);
      expect(o.glob.length).toBe(GLOB_F);
      for (const a of [o.prov, o.court, o.pair, o.glob]) for (const v of a) expect(Number.isFinite(v)).toBe(true);
    }
  });

  it("hides other courts' gold and cards", () => {
    const G = midGame(),
      f = G.order[0]!,
      H = cloneState(G, false);
    for (const o of H.order) {
      if (o === f) continue;
      H.factions[o]!.gold += 500;
      H.factions[o]!.held = [];
      H.factions[o]!.hand = [];
    }
    const a = encode(G, f),
      b = encode(H, f);
    expect(Array.from(b.prov)).toEqual(Array.from(a.prov));
    expect(Array.from(b.court)).toEqual(Array.from(a.court));
    expect(Array.from(b.glob)).toEqual(Array.from(a.glob));
  });

  it('shows a court its own gold', () => {
    const G = midGame(),
      f = G.order[0]!,
      H = cloneState(G, false);
    H.factions[f]!.gold += 500;
    expect(Array.from(encode(H, f).court)).not.toEqual(Array.from(encode(G, f).court));
  });
});
