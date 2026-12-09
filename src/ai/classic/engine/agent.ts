// Where the computer courts plug into the turn. endTurn calls a Courts function to make every computer
// court's moves for the turn, then resolves them. The UI, the tests and the tools pass their own; with none,
// the game's built-in computer courts play.

import { aiDiplomacy } from './ai/diplomacy.ts';
import { aiMilitaryLookahead } from './ai/lookahead.ts';
import { aiMilitary } from './ai/military.ts';
import { aiSpend } from './ai/spend.ts';
import { aiPlayHeld } from './cards.ts';
import { CFG } from './config.ts';
import type { GameState } from './types.ts';
import { shuffle } from './util.ts';

/** Makes the moves of every computer court for this turn: orders, recruits, diplomacy and cards. */
export type Courts = (G: GameState) => void;

/** The computer courts the game ships with: each court in a shuffled order plans, spends and gives orders. */
export const builtInCourts: Courts = (G) => {
  const ais = shuffle(
    G,
    G.order.filter((f) => G.factions[f].alive && !G.factions[f].isPlayer && !G.factions[f].external),
  );
  ais.forEach((f) => {
    if (!G.factions[f].alive || G.winner) return;
    aiDiplomacy(G, f);
    aiSpend(G, f);
    if (CFG.lookahead) aiMilitaryLookahead(G, f);
    else aiMilitary(G, f);
    if (G.cards) aiPlayHeld(G, f);
  });
};
