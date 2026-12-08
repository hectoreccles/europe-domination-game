// What the page records of a person's turn (src/ui/recorder.ts): the turn read back as a plan must be legal,
// replay close to what they did, and pack into a shard.
import { describe, expect, it } from 'vitest';
import { courtsOf, ScriptedAgent } from '../../src/ai/agents.ts';
import { encode } from '../../src/ai/encode.ts';
import { applyPlan } from '../../src/ai/plan.ts';
import { GameRecorder, hiddenOf, outcomeOf } from '../../src/ai/shards.ts';
import { agreement, movesOf, planFromMoves } from '../../src/ai/translate.ts';
import EDATA from '../../src/data/index.ts';
import E from '../../src/engine/index.ts';
import { cloneState } from '../../src/engine/sim.ts';

describe('a person’s turns as plans', () => {
  it('replay their marches and pack into a shard', () => {
    const me = 'french',
      courts = courtsOf(() => ScriptedAgent),
      rec = new GameRecorder();
    const G = E.newGame(EDATA, { seed: 31, player: me, cards: true, cardsAll: true });
    let same = 0,
      men = 0;
    for (let t = 0; t < 40 && !G.winner && G.factions[me].alive; t++) {
      while (G.offer) E.skipOffer(G);
      const B = cloneState(G, false);
      // The "person": the scripted court's choices, made straight on the game as the page's buttons do.
      applyPlan(G, me, ScriptedAgent.plan(cloneState(G), me) as number[]);
      if (t % 5 === 2) for (const e of E.enemies(G, me)) E.seek(G, me, e, 'peace');
      const moves = movesOf(B, G, me, E.CFG.autoRetreat);
      const R = cloneState(B, true);
      const plan = planFromMoves(R, me, moves, true);
      rec.add(B.turn, encode(B, me), hiddenOf(B), plan);
      const a = agreement(G, R, me);
      same += a.marched * a.men;
      men += a.men;
      expect(Object.keys(R.seek?.[me] || {}).sort()).toEqual(Object.keys(G.seek?.[me] || {}).sort());
      let waiting = E.endTurn(G, courts);
      for (let n = 0; waiting && n < 100; n++) {
        const P = E.pendingBattle(G);
        if (!P) break;
        waiting = E.decide(G, P.where, null);
      }
    }
    expect(men).toBeGreaterThan(0);
    expect(same / men).toBeGreaterThan(0.9);
    const bytes = rec.pack(outcomeOf(G), { teacher: 'human' });
    const head = JSON.parse(new TextDecoder().decode(bytes.slice(4, 4 + new DataView(bytes.buffer).getUint32(0, true))));
    expect(head.meta.samples).toBe(rec.size);
    expect(head.arrays.map((a: { name: string }) => a.name)).toContain('mask');
  });
});
