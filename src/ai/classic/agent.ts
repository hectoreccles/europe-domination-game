// The classic computer courts: the original rule-based AI, as the game had it before the AI rebuild, playing
// the current rules. Players choose it on the start screen, with the original difficulty levels; it is also
// the teacher the first network copied (tools/record-bc.ts) and a yardstick for the trained AI (tools/arena.ts).
//
// The old AI and the rules it was written for are frozen in ./engine (a copy of src/engine as it stood
// before the rebuild). Each turn the live game is copied into the old shape: the relations the rules no
// longer keep come from a shadow this agent keeps for each game (updated each turn by the old rules, from
// what it sees happen), and the old personalities, the game's difficulty (Hard when it has none) and the
// trained weights are put back. The old court acts on that copy exactly as it always has; its moves are read
// back as the nearest plan (src/ai/translate.ts), and that plan is what is played on the real game. So it
// plays by the same rules, through the same plans, as every other agent.
//
// Peace and alliances must now be sought by both courts. The old AI only ever answered offers (acceptsPeace,
// acceptsAlliance), so the agent seeks back whatever the old rules would have accepted.

import { cloneState } from '../../engine/sim.ts';
import type { FactionId, GameState } from '../../engine/types.ts';
import { pairKey } from '../../engine/util.ts';
import type { Agent } from '../agents.ts';
import type { Plan } from '../plan.ts';
import { agreement, movesOf, planFromMoves } from '../translate.ts';
import * as OLD from './engine/index.ts';
import type { GameState as OldState } from './engine/types.ts';
import { PERSONALITIES, RELATIONS } from './old-data.ts';

type Rel = Record<FactionId, Record<FactionId, number>>;
interface Shadow {
  turn: number;
  rel: Rel;
  base: Rel;
  wars: Record<string, FactionId>;
  alliances: Set<string>;
}
/** Shadows by game (its seed): the agent plans on a fresh copy of the game each turn. A game that starts again from turn 1 starts a new shadow. */
const shadows = new Map<number, Shadow>();

const clamp = (x: number) => Math.max(-100, Math.min(100, x));
function bump(rel: Rel, a: FactionId, b: FactionId, d: number) {
  if (rel[a]?.[b] != null) rel[a][b] = clamp(rel[a][b] + d);
}

function newShadow(G: GameState): Shadow {
  const rel: Rel = {},
    base: Rel = {};
  for (const a of G.order) {
    rel[a] = {};
    base[a] = {};
    for (const b of G.order) if (a !== b) rel[a][b] = base[a][b] = 0;
  }
  for (const [a, b, v] of RELATIONS) rel[a][b] = rel[b][a] = base[a][b] = base[b][a] = v;
  return { turn: -1, rel, base, wars: {}, alliances: new Set() };
}

/** G as the old rules and AI expect it, with the shadow's relations. */
function toOld(G: GameState, sh: Shadow): OldState {
  const S = cloneState(G) as unknown as OldState & Record<string, unknown>;
  S.rel = JSON.parse(JSON.stringify(sh.rel));
  S.base = sh.base;
  S.difficulty = G.difficulty ?? 'hard';
  S.levels = 2;
  S.style = 'feudal';
  for (const f in S.factions) S.factions[f].pers = { ...(PERSONALITIES[f] as object), ...S.factions[f].pers } as never;
  OLD.attachBrains(S);
  S.hegemon = OLD.findHegemon(S);
  S.threat = OLD.threatLevels(S);
  return S;
}

/** Brings the shadow relations up to this turn: what happened since, then the old rules' turn of relations. */
function shadowOf(G: GameState): Shadow {
  let sh = shadows.get(G.seed);
  if (!sh || G.turn < sh.turn) {
    sh = newShadow(G);
    shadows.set(G.seed, sh);
  }
  if (sh.turn === G.turn) return sh;
  const { rel } = sh;
  for (const k in G.wars)
    if (!sh.wars[k]) {
      const a = G.wars[k].aggressor,
        b = k.split('|').find((x) => x !== a)!;
      bump(rel, b, a, -55);
      bump(rel, a, b, -20);
    }
  for (const k in sh.wars)
    if (!G.wars[k]) {
      const [a, b] = k.split('|');
      rel[a][b] = Math.max(rel[a][b], -35);
      rel[b][a] = Math.max(rel[b][a], -35);
    }
  for (const k in G.alliances)
    if (!sh.alliances.has(k)) {
      const [a, b] = k.split('|');
      bump(rel, a, b, 10);
      bump(rel, b, a, 10);
    }
  for (const k of sh.alliances)
    if (!G.alliances[k]) {
      const [a, b] = k.split('|');
      bump(rel, a, b, -15);
      bump(rel, b, a, -15);
    }
  const S = toOld(G, sh);
  OLD.updateRelations(S);
  sh.rel = S.rel;
  sh.wars = Object.fromEntries(Object.entries(G.wars).map(([k, w]) => [k, w.aggressor]));
  sh.alliances = new Set(Object.keys(G.alliances));
  sh.turn = G.turn;
  return sh;
}

/** What the old court f would do on G this turn, done on an old-shaped copy. */
export function oldCourtMoves(G: GameState, f: FactionId, lookahead: boolean) {
  const S = toOld(G, shadowOf(G));
  // Answers first: whom it would accept peace or an alliance from, of those seeking them now or last turn.
  const answers: { o: FactionId; a: 'peace' | 'alliance' }[] = [];
  const asking = new Map<FactionId, 'peace' | 'alliance'>();
  for (const p of G.proposals) if (p.to === f && (p.type === 'peace' || p.type === 'alliance')) asking.set(p.from, p.type);
  for (const o in G.seek || {}) {
    const w = G.seek![o][f];
    if (w) asking.set(o, w);
  }
  for (const [o, a] of asking) {
    if (!G.factions[o]?.alive) continue;
    const yes = a === 'peace' ? !!G.wars[pairKey(f, o)] && OLD.acceptsPeace(S, f, o) : OLD.acceptsAlliance(S, f, o);
    if (yes) answers.push({ o, a });
  }
  const pope = G.events?.warn?.type === 'schism' ? OLD.schismSides(S)[f] : null;
  const offers = (G.factions[f].offers || []).map((o) => {
    const c = OLD.aiPickCard(S, f, o.cards as never);
    return c ? o.cards.indexOf(c as never) : null;
  });
  const retreatAt = OLD.gene(S, f, 'aiRetreatOdds');
  OLD.aiDiplomacy(S, f);
  OLD.aiSpend(S, f);
  if (lookahead) OLD.aiMilitaryLookahead(S, f);
  else OLD.aiMilitary(S, f);
  if (S.cards) OLD.aiPlayHeld(S, f);
  const after = S as unknown as GameState;
  const moves = movesOf(G, after, f, retreatAt);
  for (const x of answers) if (!moves.dip.some((d) => d.o === x.o)) moves.dip.unshift(x);
  moves.pope = pope;
  moves.offers = offers;
  return { after, moves };
}

/** The old court's turn as a plan, carried out on G. Also says how closely the plan copied it. */
export function legacyTurn(
  G: GameState,
  f: FactionId,
  lookahead: boolean,
  keepMasks = false,
): { plan: Plan; agreement: ReturnType<typeof agreement> } {
  const { after, moves } = oldCourtMoves(G, f, lookahead);
  const plan = planFromMoves(G, f, moves, keepMasks);
  return { plan, agreement: agreement(after, G, f) };
}

/** The classic computer court. With `lookahead` it plans with its two-turn lookahead, as the original game did (slower, and stronger). */
export function legacyAgent(lookahead = false): Agent {
  return {
    name: lookahead ? 'legacy+lookahead' : 'legacy',
    plan(G, f) {
      return legacyTurn(G, f, lookahead).plan.tokens;
    },
  };
}
