// The simulation copy (src/engine/sim.ts) must be complete and independent: a copy played forward must
// match the original played forward with the same random draws, and playing the copy must not touch the
// original. The AI's search relies on both.
import { describe, expect, it } from 'vitest';
import { courtsOf, ScriptedAgent } from '../../src/ai/agents.ts';
import EDATA from '../../src/data/index.ts';
import E from '../../src/engine/index.ts';
import { cloneState } from '../../src/engine/sim.ts';
import type { GameState } from '../../src/engine/types.ts';

/** The game's state without what a copy leaves out (log, reports, older history) or rebuilds. */
function comparable(G: GameState) {
  const o = JSON.parse(E.serialize(G)) as Record<string, unknown>;
  delete o.log;
  delete o.reports;
  delete o.sim;
  o.history = (o.history as unknown[]).slice(-12);
  return o;
}

const courts = courtsOf(() => ScriptedAgent);

function gameAt(seed: number, turns: number, opts: Record<string, unknown> = {}) {
  const G = E.newGame(EDATA, { seed, player: null, cards: true, cardsAll: true, ...opts });
  for (let t = 0; t < turns && !G.winner; t++) E.endTurn(G, courts);
  return G;
}

describe('cloneState', () => {
  it('copies every part of the state that play reads', () => {
    for (const [seed, turns] of [
      [11, 5],
      [12, 40],
      [13, 90],
    ]) {
      const G = gameAt(seed!, turns!);
      expect(comparable(cloneState(G))).toEqual(comparable(G));
    }
  });

  it('plays on exactly like the original', () => {
    for (const seed of [21, 22, 23]) {
      const G = gameAt(seed, 30),
        C = cloneState(G);
      for (let t = 0; t < 10 && !G.winner; t++) {
        E.endTurn(G, courts);
        E.endTurn(C, courts);
      }
      expect(comparable(C)).toEqual(comparable(G));
    }
  });

  it('leaves the original untouched when the copy is played', () => {
    const G = gameAt(31, 30),
      before = E.serialize(G),
      C = cloneState(G);
    for (let t = 0; t < 10 && !C.winner; t++) E.endTurn(C, courts);
    expect(E.serialize(G)).toBe(before);
  });

  it('writes no log or battle reports in sim mode', () => {
    const C = cloneState(gameAt(41, 20));
    E.endTurn(C, courts);
    expect(C.log).toEqual([]);
    expect(C.reports).toEqual([]);
  });
});
