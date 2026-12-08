// Where the courts plug into the turn. endTurn calls a Courts function to make the moves of every court not
// played by a person, then resolves the turn. The engine has no AI of its own: the UI, the tests and the
// tools pass theirs (src/ai).

import type { GameState } from './types.ts';

/** Makes the moves of every court not played by a person for this turn: orders, spending, diplomacy and cards. */
export type Courts = (G: GameState) => void;

/** Courts that do nothing: every court stands still unless a person plays it. */
export const idleCourts: Courts = () => {};
