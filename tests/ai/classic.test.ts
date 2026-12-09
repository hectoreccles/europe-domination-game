// Games against the classic courts: the original difficulty levels change the rules as they used to, and the
// classic AI plays every level through to a working game.
import { describe, expect, it } from 'vitest';
import { courtsOf } from '../../src/ai/agents.ts';
import { legacyAgent } from '../../src/ai/classic/agent.ts';
import EDATA from '../../src/data/index.ts';
import { CFG, DIFFS } from '../../src/engine/config.ts';
import E from '../../src/engine/index.ts';
import type { Difficulty } from '../../src/engine/types.ts';

const game = (difficulty?: Difficulty) =>
  E.newGame(EDATA, { seed: 31, player: 'french', cards: true, cardsAll: true, ai: 'classic', difficulty });

describe('difficulty levels', () => {
  it('tax large realms by level, and a game with none as Hard', () => {
    expect(E.taxRate(game('easy'))).toBe(CFG.taxLow);
    expect(E.taxRate(game('medium'))).toBe(CFG.taxLow);
    expect(E.taxRate(game('hard'))).toBe(CFG.tax);
    expect(E.taxRate(game())).toBe(CFG.tax);
    for (const d of ['veryhard', 'extreme', 'absurd'] as const) expect(E.taxRate(game(d))).toBe(CFG.taxVeryHard);
  });
  it('give the computer courts, never the player, extra gold from Extremely Hard', () => {
    for (const [d, k] of [
      ['veryhard', 0],
      ['extreme', CFG.courtBonus],
      ['outrageous', CFG.courtBonusOutrageous],
      ['absurd', CFG.courtBonusAbsurd],
    ] as const) {
      const G = game(d);
      expect(E.revenue(G, 'english')).toBeCloseTo(E.income(G, 'english') * (1 + k));
      expect(E.revenue(G, 'french')).toBe(E.income(G, 'french'));
    }
  });
});

describe('classic courts', () => {
  it('play every level with their lookahead', () => {
    const courts = courtsOf(() => legacyAgent(true));
    for (const d of DIFFS) {
      const G = E.newGame(EDATA, { seed: 40 + DIFFS.indexOf(d), player: null, cards: true, cardsAll: true, ai: 'classic', difficulty: d });
      for (let t = 0; t < 8 && !G.winner; t++) E.endTurn(G, courts);
      expect(G.turn, d).toBe(9); // from turn 1
      if (d === 'easy') expect(G.hegemon).toBeNull();
      const L = E.deserialize(E.serialize(G)); // the courts and level are saved with the game
      expect([L.ai, L.difficulty]).toEqual(['classic', d]);
    }
  });
});
