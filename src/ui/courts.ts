// The courts no person plays, as the page runs them.
//
// The trained AI (src/ai: a network and equilibrium search) thinks in a web worker (src/ai/worker.ts). Every
// court plans on the turn as it begins and never sees your orders, so the worker starts thinking as soon as
// your turn starts (ponder), while you play; ending the turn waits for it to finish, at most THINK_MS from
// when it started. When watching, the courts play the network's first instinct (no search), to keep pace.
//
// If the networks cannot be loaded (an old browser, or the files missing), the scripted courts play instead.
//
// A game against the classic courts (G.ai 'classic', chosen on the start screen with a difficulty) is played by
// the original rule-based AI (src/ai/classic), loaded only when such a game is played. It plans on the page when
// the turn ends, with its two-turn lookahead as the original game did (about a fifth of a second a turn); when
// watching, without it.

import { applying, computerCourts, courtsOf, ScriptedAgent } from '../ai/agents.ts';
import type { Courts } from '../engine/agent.ts';
import { cloneState } from '../engine/sim.ts';
import type { Difficulty, FactionId, GameState } from '../engine/types.ts';

/** How long the search may think about a turn (it starts when the turn does). */
const THINK_MS = 3000;

const scripted = courtsOf(() => ScriptedAgent);

export const DIFF_NAME: Record<Difficulty, string> = {
  easy: 'Easy',
  medium: 'Medium',
  hard: 'Hard',
  veryhard: 'Very Hard',
  extreme: 'Extremely Hard',
  outrageous: 'Outrageous',
  absurd: 'Absurd',
};

/** The courts G is played against, as Past games and the saves name them. */
export function courtsName(G: GameState) {
  return G.ai === 'classic' ? `Classic · ${DIFF_NAME[G.difficulty ?? 'hard']}` : 'Trained courts';
}

/** The classic courts' hook, with and without the lookahead (loaded on first use). */
let classic: Promise<{ look: Courts; quick: Courts }> | null = null;
function classicCourts() {
  classic ??= import('../ai/classic/agent.ts').then(({ legacyAgent }) => {
    const look = legacyAgent(true),
      quick = legacyAgent(false);
    return { look: courtsOf(() => look), quick: courtsOf(() => quick) };
  });
  return classic;
}

let worker: Worker | null = null;
let ready: Promise<boolean> | null = null;
let nextId = 1;
const waiting = new Map<number, (plans: [FactionId, number[]][] | null) => void>();

/** Starts the worker and loads the networks (once). Resolves to whether the trained AI is ready. */
function boot(): Promise<boolean> {
  if (ready) return ready;
  ready = new Promise<boolean>((ok) => {
    try {
      worker = new Worker(new URL('../ai/worker.ts', import.meta.url), { type: 'module' });
    } catch (_e) {
      ok(false);
      return;
    }
    worker.onmessage = (e: MessageEvent) => {
      const m = e.data;
      if (m.type === 'loaded') {
        if (!m.ok) console.warn('The trained courts could not load; the scripted courts play instead.', m.error);
        ok(m.ok);
      } else if (m.type === 'plans' || m.type === 'failed') {
        if (m.type === 'failed') console.warn('A court failed to plan; the scripted courts play this turn.', m.error);
        waiting.get(m.id)?.(m.type === 'plans' ? m.plans : null);
        waiting.delete(m.id);
      }
    };
    worker.onerror = (e) => {
      console.warn('The courts’ worker failed', e);
      ok(false);
      for (const w of waiting.values()) w(null);
      waiting.clear();
    };
    worker.postMessage({ type: 'load', base: new URL('ai', document.baseURI).href });
  });
  return ready;
}

/** G as plain data for the worker (without its random-number function). */
function plain(G: GameState) {
  const C = cloneState(G, true) as Partial<GameState>;
  delete C.rand;
  return C;
}

async function ask(G: GameState, budgetMs: number) {
  if (!(await boot()) || !worker) return null;
  const id = nextId++;
  return new Promise<[FactionId, number[]][] | null>((ok) => {
    waiting.set(id, ok);
    worker!.postMessage({ type: 'plan', id, G: plain(G), courts: computerCourts(G), budgetMs });
  });
}

/** The plans being made for a turn: which game and turn they are for, and the answer to come. */
let pondering: { seed: number; turn: number; player: FactionId | null; plans: Promise<[FactionId, number[]][] | null> } | null = null;

/** Starts the courts thinking about this turn (call when your turn begins). */
export function ponder(G: GameState) {
  if (G.winner || G.pending) return;
  if (G.ai === 'classic') {
    void classicCourts(); // they plan when the turn ends; meanwhile, load them
    return;
  }
  pondering = { seed: G.seed, turn: G.turn, player: G.player, plans: ask(G, THINK_MS) };
}

/**
 * The courts' hook for this turn: their plans, waiting for the thinking begun at the start of the turn (or
 * starting it now). With `quick`, the network's first instinct without search (when watching).
 */
export async function courtsFor(G: GameState, quick = false): Promise<Courts> {
  if (G.ai === 'classic') {
    const c = await classicCourts();
    return quick ? c.quick : c.look;
  }
  let plans: [FactionId, number[]][] | null;
  if (!quick && pondering && pondering.seed === G.seed && pondering.turn === G.turn && pondering.player === G.player)
    plans = await pondering.plans;
  else plans = await ask(G, quick ? 0 : THINK_MS);
  pondering = null;
  return plans ? applying(new Map(plans)) : scripted;
}

/** Whether the trained courts are playing (false until loaded, and when they could not load). */
export async function trained() {
  return boot();
}
