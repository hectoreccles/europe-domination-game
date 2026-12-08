// Copies of a game for simulation: the AI's search plays turns out on these, thousands of times a turn.
//
// cloneState copies everything a turn reads or writes, so a copy plays on exactly as the original would
// (given the same random draws). What a simulation never needs is left out or shared:
//   - the log and the battle reports start empty, and a copy in sim mode writes no text to them;
//   - the history keeps only the recent turns that the rules look back on;
//   - the map's fixed parts (neighbours, sea crossings) are shared, never copied.

import { CFG } from './config.ts';
import type { Faction, GameState, Province } from './types.ts';
import { makeRand } from './util.ts';

/** How many turns of history a copy keeps: enough for every rule that looks back (growthWindow, nbWindow). */
export const SIM_HISTORY = 24;

// Keys of G handled by hand below rather than copied as plain data.
const SKIP = new Set(['rand', 'cfg', 'byId', 'log', 'reports', 'history', 'provinces', 'factions']);
// Faction keys that never change once a game is set up: shared between copies.
const FACTION_FIXED = new Set(['pers']);

/** A deep copy of plain JSON-like data (objects, arrays, primitives). */
export function deepCopy<T>(v: T): T {
  if (v === null || typeof v !== 'object') return v;
  if (Array.isArray(v)) {
    const n = v.length,
      a = new Array(n);
    for (let i = 0; i < n; i++) a[i] = deepCopy(v[i]);
    return a as T;
  }
  const o: Record<string, unknown> = {};
  for (const k in v) o[k] = deepCopy((v as Record<string, unknown>)[k]);
  return o as T;
}

/** A copy of a tally (an army, or fresh men by kind). */
function copyTally(u: Record<string, number>): Record<string, number> {
  const c: Record<string, number> = {};
  for (const k in u) c[k] = u[k];
  return c;
}

/**
 * A copy of a province. Every field a province can have is listed, so all copies share one shape (and are
 * fast to make); the map's fixed parts (neighbours, sea crossings) are shared. tests/engine/sim.test.ts
 * checks that the copy equals the original, so a new province field must be added here.
 */
function copyProvince(p: Province): Province {
  return {
    i: p.i,
    id: p.id,
    name: p.name,
    x: p.x,
    y: p.y,
    wealth: p.wealth,
    level: p.level,
    owner: p.owner,
    men: p.men,
    u: copyTally(p.u),
    q: p.q,
    fresh: copyTally(p.fresh),
    adj: p.adj,
    sea: p.sea,
    unrest: p.unrest,
    famine: p.famine,
    plague: p.plague,
    plagueId: p.plagueId,
    prev: p.prev,
    prevTurn: p.prevTurn,
  };
}

/**
 * A copy of a court. Its nested values are all flat: records of numbers (lastGain, boost…), small flat
 * objects (fell) or lists of flat cards, so two levels deep is a full copy (its card offers are copied in
 * full); its fixed traits never change and are shared. tests/engine/sim.test.ts checks the copy is complete.
 */
function copyFaction(F: Faction): Faction {
  const c: Record<string, unknown> = {};
  for (const k in F) {
    const v = F[k];
    if (v === null || typeof v !== 'object' || FACTION_FIXED.has(k)) c[k] = v;
    else if (k === 'offers') c[k] = deepCopy(v);
    else if (Array.isArray(v)) c[k] = v.map((x) => (x !== null && typeof x === 'object' ? { ...x } : x));
    else c[k] = { ...(v as object) };
  }
  return c as Faction;
}

/**
 * A full, independent copy of G for simulation. With `sim` (the default) the copy is in sim mode:
 * it skips the text of logs and reports, which no rule reads.
 */
export function cloneState(G: GameState, sim = true): GameState {
  const C: Record<string, unknown> = {};
  for (const k in G) if (!SKIP.has(k)) C[k] = deepCopy(G[k]);
  const S = C as GameState;
  S.provinces = G.provinces.map(copyProvince);
  S.factions = {};
  for (const f in G.factions) S.factions[f] = copyFaction(G.factions[f]);
  S.log = [];
  S.reports = [];
  S.history = G.history.slice(-SIM_HISTORY); // entries are never changed once recorded, so they are shared
  S.cfg = CFG;
  S.byId = {};
  for (const p of S.provinces) S.byId[p.id] = p;
  S.rand = makeRand(S);
  S.sim = sim;
  return S;
}
