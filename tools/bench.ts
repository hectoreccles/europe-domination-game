// Simulator speed: how fast the engine plays turns, copies a game, and resolves a turn's orders.
// The AI's search resolves thousands of turns on copies of the game every turn, so these numbers bound how
// much it can think.
//
//   npm run bench -- [--seed 1234] [--turns 60] [--reps 400]
//
// Prints one line per measurement. Times are per turn (or per copy), averaged over --reps.
import { parseArgs } from 'node:util';
import { courtsOf, ScriptedAgent } from '../src/ai/agents.ts';
import { beginResolve } from '../src/engine/resolve.ts';
import { cloneState } from '../src/engine/sim.ts';
import type { GameState, Order } from '../src/engine/types.ts';
import { E, EDATA } from './lib/engine.ts';

const { values } = parseArgs({
  options: {
    seed: { type: 'string', default: '1234' },
    turns: { type: 'string', default: '60' },
    reps: { type: 'string', default: '400' },
    /** Measure only copy and resolve (for profiling them). */
    only: { type: 'string', default: '' },
  },
});
const seed = +values.seed!,
  turns = +values.turns!,
  reps = +values.reps!;

function newGame() {
  return E.newGame(EDATA, { seed, player: null, cards: true, cardsAll: true });
}
function ms(t0: bigint) {
  return Number(process.hrtime.bigint() - t0) / 1e6;
}

const scripted = courtsOf(() => ScriptedAgent);

// 1. Whole turns, every court scripted.
function playTurns(n: number) {
  const G = newGame(),
    t0 = process.hrtime.bigint();
  let k = 0;
  while (k < n && !G.winner) {
    E.endTurn(G, scripted);
    k++;
  }
  return ms(t0) / k;
}
if (values.only !== 'sim') {
  console.log(`full turn, scripted courts         ${playTurns(turns).toFixed(3)} ms`);
}

// Positions to measure on: the start of turns 10, 30 and `turns` of one game, each with the orders the
// scripted courts give in it.
const G = newGame(),
  snaps: { G: GameState; orders: Order[] }[] = [];
for (let t = 1; t <= turns && !G.winner; t++) {
  if (t === 10 || t === 30 || t === turns) {
    const C = cloneState(G, false);
    scripted(C);
    snaps.push({ G: cloneState(G, false), orders: C.orders });
  }
  E.endTurn(G, scripted);
}

for (const s of snaps) {
  const label = `turn ${String(s.G.turn).padStart(3)}, ${s.orders.length} orders`;
  // 2. Copying the game.
  let t0 = process.hrtime.bigint();
  for (let r = 0; r < reps; r++) cloneState(s.G);
  console.log(`${label}  copy                          ${((ms(t0) / reps) * 1000).toFixed(1)} µs`);
  // 3. Copy, then resolve the orders (battles, sieges, end of battles).
  t0 = process.hrtime.bigint();
  for (let r = 0; r < reps; r++) {
    const C = cloneState(s.G);
    C.rs = (s.G.rs ^ Math.imul(r + 1, 0x9e3779b9)) | 0;
    C.orders = s.orders.map((o) => ({ ...o, u: { ...o.u } }));
    E.resolveOrders(C);
  }
  console.log(`${label}  copy + resolve                ${((ms(t0) / reps) * 1000).toFixed(1)} µs`);
  // 4. Copy, resolve, then start the next turn (income, events): one simulated turn.
  t0 = process.hrtime.bigint();
  for (let r = 0; r < reps; r++) {
    const C = cloneState(s.G);
    C.rs = (s.G.rs ^ Math.imul(r + 1, 0x9e3779b9)) | 0;
    C.orders = s.orders.map((o) => ({ ...o, u: { ...o.u } }));
    beginResolve(C); // as endTurn does: begin, then finishTurn finishes the battles and starts the next turn
    E.finishTurn(C);
  }
  console.log(`${label}  copy + resolve + next turn    ${((ms(t0) / reps) * 1000).toFixed(1)} µs`);
}
