// Golden-master scenarios: whole games played from fixed seeds. The engine is deterministic
// (a seeded PRNG kept in G.rs), so the same scenario must produce the same state, turn by turn,
// in any faithful port of the engine. Each turn's serialized state is reduced to a short hash.
import { createHash } from 'node:crypto';

export interface Scenario {
  name: string;
  seed: number;
  turns: number;
  /** Options passed straight to newGame. */
  opts: Record<string, unknown>;
  /** A faction the scripted bot plays through the player-facing API, or null for computer-only. */
  player: string | null;
}

const DIFFS = ['easy', 'medium', 'hard', 'veryhard', 'extreme', 'outrageous', 'absurd'];
const STYLES = ['feudal', 'cunning', 'varied', 'vigilant'];
const PLAYERS = ['english', 'french', 'hre', 'byzantines', 'polish', 'spanish'];

export const SCENARIOS: Scenario[] = (() => {
  const out: Scenario[] = [];
  // Computer-only games across every difficulty and court style, cards on.
  DIFFS.forEach((difficulty, i) => {
    const style = STYLES[i % STYLES.length];
    out.push({
      name: `ai-${difficulty}-${style}`,
      seed: 1000 + i * 7919,
      turns: 120,
      player: null,
      opts: { difficulty, style, cards: true, cardsAll: true },
    });
  });
  // Feature switches: no cards, no events, no leaders.
  out.push({ name: 'ai-nocards', seed: 4242, turns: 120, player: null, opts: { difficulty: 'hard', style: 'feudal' } });
  out.push({ name: 'ai-noevents', seed: 5151, turns: 120, player: null, opts: { difficulty: 'hard', cards: true, events: false } });
  out.push({ name: 'ai-noleaders', seed: 6262, turns: 120, player: null, opts: { difficulty: 'medium', cards: true, leaders: false } });
  // A scripted human player through the UI's calls: recruit, improve, march, cards, battles, diplomacy.
  PLAYERS.forEach((player, i) => {
    out.push({
      name: `player-${player}`,
      seed: 777 + i * 104729,
      turns: 100,
      player,
      opts: {
        difficulty: DIFFS[(i + 1) % DIFFS.length],
        style: STYLES[i % STYLES.length],
        cards: true,
        cardsAll: i % 2 === 0,
        manual: i % 3 === 0,
      },
    });
  });
  return out;
})();

export const hash = (s: string): string => createHash('sha256').update(s).digest('hex').slice(0, 16);

// biome-ignore lint/suspicious/noExplicitAny: the scripted player calls the engine loosely, as the original did
type Engine = any;
// biome-ignore lint/suspicious/noExplicitAny: game state
type Game = any;

/** Turns checked by the everyday `npm test`; the full length runs under `npm run test:golden`. */
export const FAST_TURNS = 25;
/** Turns at which a scenario's full save is kept, to prove later versions still load it. */
export const SAVE_AT = 40;
/** Turns played on from a loaded save. */
export const CONTINUE_TURNS = 10;

/** The scripted player: deterministic choices made only through the engine's public API. */
function botTurn(E: Engine, G: Game, me: string): void {
  const F = G.factions[me];
  if (!F.alive) return;
  // Card offers: alternate between taking and turning down.
  for (let guard = 0; G.offer && guard < 20; guard++) {
    if ((G.turn + guard) % 3 === 2) E.skipOffer(G);
    else if (E.pickCard(G, 0) === 'full' && E.pickCard(G, 0, 0) === false) E.skipOffer(G);
  }
  // Play a held card when allowed.
  (F.held || []).forEach((c: Game, i: number) => {
    if (G.turn % 4 === 0 && !E.cannotPlay(G, me, c)) E.playCard(G, me, i);
  });
  // Diplomacy: occasionally make peace with whoever accepts.
  if (G.turn % 7 === 3)
    E.enemies(G, me).forEach((e: string) => {
      if (E.acceptsPeace(G, e, me)) E.makePeace(G, me, e);
    });
  // Economy: develop the richest province, buy quality, then recruit with the preset mix.
  const mine = E.owned(G, me)
    .slice()
    .sort((a: Game, b: Game) => b.wealth - a.wealth || a.i - b.i);
  if (mine.length && G.turn % 2 === 0) E.improve(G, me, mine[0].i);
  if (G.turn % 9 === 5) E.upgradeTech(G, me);
  if (mine.length) {
    const at = mine[G.turn % mine.length].i;
    E.KINDS.forEach((k: string, j: number) => {
      if ((G.turn + j) % 3 === 0) E.recruit(G, me, at, k, 2 + j);
    });
  }
  // War and marches: let the computer's own planner pick targets for this court half the time,
  // otherwise march by hand to a hostile neighbour.
  if (G.turn % 2 === 0) E.ai.military(G, me);
  else {
    for (const p of mine) {
      const free = E.availableArmy(p);
      const t = p.adj.map((j: number) => G.provinces[j]).find((q: Game) => q.owner !== me && E.hostile(G, me, q.owner));
      if (t && E.total(free) > 4) {
        E.addMarch(G, me, p.i, t.i, E.drawArmy(free, Math.floor(E.total(free) / 2)));
        break;
      }
    }
  }
  if (G.turn % 11 === 10 && E.dominance(G, me).share > 0.5) E.claimVictory(G, me);
}

/**
 * Plays a scenario and returns one hash per turn (after setup, then after each full turn).
 * `turns` caps the game shorter than the scenario's own length; `onTurn` sees the state after each turn.
 */
export function play(E: Engine, EDATA: unknown, sc: Scenario, turns = sc.turns, onTurn?: (G: Game, t: number) => void): string[] {
  const G = E.newGame(EDATA, { ...sc.opts, seed: sc.seed, player: sc.player });
  return [hash(E.serialize(G)), ...playOn(E, G, sc, turns, onTurn)];
}

/** Carries on a game already under way (a new one, or a loaded save) for up to `turns` turns. */
export function playOn(E: Engine, G: Game, sc: Scenario, turns: number, onTurn?: (G: Game, t: number) => void): string[] {
  const out: string[] = [];
  for (let t = 0; t < turns && !G.winner; t++) {
    if (sc.player) botTurn(E, G, sc.player);
    let waiting = E.endTurn(G);
    // Battles waiting on the player's answer: alternate standing and falling back.
    for (let n = 0; waiting && n < 100; n++) {
      const B = E.pendingBattle(G);
      if (!B) break;
      const back: number | null = n % 2 === 1 ? (B.retreat?.to ?? null) : null;
      waiting = E.decide(G, B.where, back);
    }
    out.push(hash(E.serialize(G)));
    onTurn?.(G, t + 1);
  }
  return out;
}
