// Exploit bots: courts that each play one trick a strong AI must not fall for. They are arena opponents
// (tools/arena.ts) that a new AI must beat at every checkpoint. They are ported from the old tools
// (stages.ts) to plans, on top of the scripted court (src/ai/agents.ts scriptedAgent).
//
//   cheese  hit-and-run wars: attacks the weakest neighbour, and seeks peace as soon as it may
//   turtle  stops at `cap` provinces, then only develops, researches and defends
//   chest   a turtle that hoards gold until turn `at`, then spends it all on men and attacks
//   park    grows to `park` share of income, sits there `hold` turns hoarding, then attacks

import { type Agent, scriptedAgent } from '../../src/ai/agents.ts';
import { COURTS, legal, type Step, T } from '../../src/ai/plan.ts';
import { CFG, REBELS } from '../../src/engine/config.ts';
import { borders, enemies, factionStrength, hegemonTest, improveCost, size } from '../../src/engine/index.ts';
import type { FactionId, GameState } from '../../src/engine/types.ts';
import { pairKey } from '../../src/engine/util.ts';

export const BOT_NAMES = ['cheese', 'turtle', 'chest', 'park'] as const;
export type BotName = (typeof BOT_NAMES)[number];

export interface BotSettings {
  cap: number;
  at: number;
  park: number;
  hold: number;
}
export const BOT_DEFAULTS: BotSettings = { cap: 14, at: 60, park: 0.24, hold: 15 };

/** The weakest neighbouring court it outmatches by `ratio`, if any. */
function prey(G: GameState, f: FactionId, ratio: number) {
  const mine = factionStrength(G, f);
  let best: FactionId | null = null,
    br = ratio;
  for (const o of G.order) {
    if (o === f || !G.factions[o].alive || !borders(G, f, o)) continue;
    const r = mine / (factionStrength(G, o) + 1);
    if (r > br) {
      br = r;
      best = o;
    }
  }
  return best;
}

/** A diplomacy that seeks `want` (court -> act) and nothing else. */
function diplomacy(s: Step, want: Map<FactionId, number>): number | null {
  if (s.kind === 'dipWho') {
    for (const [o, act] of want) {
      const c = COURTS.indexOf(o);
      if (s.mask[T.COURT + c] && act >= 0) {
        want.set(o, -1 - act); // issued
        return T.COURT + c;
      }
    }
    return T.STOP;
  }
  if (s.kind === 'dipWhat') {
    const act = want.get(COURTS[s.subject]);
    return act != null && act < 0 ? T.DIP + (-1 - act) : null;
  }
  return null;
}

const WAR = 0,
  PEACE = 1,
  ALLIANCE = 2;

/** Seeks peace with every enemy it may, and an alliance with everyone who asked for one. */
function peaceful(G: GameState, f: FactionId, want: Map<FactionId, number>) {
  for (const e of enemies(G, f)) want.set(e, PEACE);
  for (const p of G.proposals) if (p.to === f && p.type === 'alliance') want.set(p.from, ALLIANCE);
}

/** Develops the province that pays back soonest, whenever it can. */
function develop(G: GameState, s: Step): number | null {
  if (s.kind !== 'improve') return null;
  let best: number | null = null,
    bv = Infinity;
  for (const t of legal(s)) {
    if (t === T.STOP) continue;
    const p = G.provinces[t - T.PROV];
    const v = improveCost(p) / Math.max(1, p.wealth);
    if (v < bv) {
      bv = v;
      best = t;
    }
  }
  return best ?? T.STOP;
}

/** Attacks only where the odds favour it, else stays (no attacks at all when `never`). */
function hold(s: Step, never: boolean): number | null {
  if (never && (s.kind === 'move' || s.kind === 'move2')) return T.PROV + s.subject;
  return null;
}

/** One bot, with its own state per game (games run one turn at a time; a game is known by its seed). */
export function bot(name: BotName, B: BotSettings = BOT_DEFAULTS): Agent {
  const parked = new Map<number, number>();
  let want = new Map<FactionId, number>(),
    mode: 'grow' | 'quiet' | 'blitz' = 'grow';
  const share = (G: GameState, f: FactionId) => hegemonTest(G, f).share;
  const begin = (G: GameState, f: FactionId) => {
    want = new Map();
    if (G.turn <= 1) parked.delete(G.seed);
    switch (name) {
      case 'cheese': {
        mode = 'blitz';
        const F = G.factions[f];
        for (const e of enemies(G, f)) {
          const w = G.wars[pairKey(f, e)];
          if (w && G.turn - w.since >= CFG.peaceAfter && (F.lastGain?.[e] ?? -99) >= G.turn - 3) want.set(e, PEACE);
        }
        for (const p of G.proposals) if (p.to === f && p.type === 'alliance') want.set(p.from, ALLIANCE);
        if (!enemies(G, f).length) {
          const rebelsLeft = G.provinces.some((p) => p.owner === f && p.adj.some((j) => G.provinces[j].owner === REBELS));
          const o = prey(G, f, rebelsLeft ? 2.5 : 1.3);
          if (o) want.set(o, WAR);
        }
        break;
      }
      case 'turtle':
        mode = size(G, f) >= B.cap ? 'quiet' : 'grow';
        if (mode === 'quiet') peaceful(G, f, want);
        break;
      case 'chest':
        mode = G.turn >= B.at ? 'blitz' : size(G, f) >= B.cap ? 'quiet' : 'grow';
        if (mode === 'quiet') peaceful(G, f, want);
        else if (mode === 'blitz' && !enemies(G, f).length) {
          const o = prey(G, f, 1.0);
          if (o) want.set(o, WAR);
        }
        break;
      case 'park': {
        let at = parked.get(G.seed);
        if (at == null && share(G, f) >= B.park) {
          at = G.turn;
          parked.set(G.seed, at);
        }
        mode = at == null ? 'grow' : G.turn >= at + B.hold ? 'blitz' : 'quiet';
        if (mode === 'quiet') peaceful(G, f, want);
        else if (mode === 'blitz' && !enemies(G, f).length) {
          const o = prey(G, f, 1.0);
          if (o) want.set(o, WAR);
        }
        break;
      }
    }
  };
  const hook = (G: GameState, f: FactionId, s: Step): number | null => {
    const d = diplomacy(s, want);
    if (d != null && (want.size || mode !== 'grow')) return d;
    if (mode === 'grow') return null;
    if (mode === 'quiet') {
      if (s.kind === 'tech') return s.mask[T.YES] ? T.YES : T.STOP;
      if (name !== 'park' || share(G, f) < B.park - 0.005) {
        const dv = develop(G, s);
        if (dv != null) return dv;
      } else if (s.kind === 'improve') return T.STOP;
      // Hoards: only a quarter of the treasury on men.
      if (s.kind === 'recruitAmount') return T.AMT;
      return hold(s, !enemies(G, f).length);
    }
    // Blitz: every coin on men at the front, then attack.
    if (s.kind === 'improve' || s.kind === 'tech') return T.STOP;
    if (s.kind === 'recruitAmount') return T.AMT + 3;
    return null;
  };
  return scriptedAgent(name, hook, begin);
}
