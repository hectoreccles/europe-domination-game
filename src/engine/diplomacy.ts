// Wars, peace and alliances.
//
// War, and breaking an alliance, are one court's doing and happen at once. Peace and alliances take two:
// during the turn each court says whom it seeks peace or an alliance with (seek), and at the end of the
// turn, before the battles, every pair that sought the same of each other gets it (resolveDiplomacy). What
// was sought and not returned is shown to the other court the next turn (G.proposals), so it can answer.

import { CFG } from './config.ts';
import { dropOrdersBetween } from './marches.ts';
import { allied, allies, atWar, fname, log } from './queries.ts';
import type { FactionId, GameState } from './types.ts';
import { pairKey } from './util.ts';

export type Seek = 'peace' | 'alliance';

/** How a war starts: in defence of an ally, or over the schism. */
export interface WarOptions {
  defensive?: boolean;
  schism?: boolean;
}
export function declareWar(G: GameState, a: FactionId, b: FactionId, opts: WarOptions = {}) {
  if (a === b || atWar(G, a, b) || !G.factions[b].alive) return false;
  const k = pairKey(a, b);
  if (allied(G, a, b)) {
    delete G.alliances[k];
    G.factions[a].oath = G.turn;
    log(G, 'betrayal', `${fname(G, a)} broke their alliance with ${fname(G, b)}.`, [a, b]);
  } else if (G.truces[k] && !opts.defensive) {
    G.factions[a].oath = G.turn;
    log(G, 'betrayal', `${fname(G, a)} broke their truce with ${fname(G, b)}.`, [a, b]);
  }
  G.wars[k] = { since: G.turn, aggressor: a };
  delete G.truces[k];
  unseek(G, a, b);
  const how = opts.schism
    ? ' declared war over the schism on '
    : opts.defensive
      ? ' honoured their alliance and joined the war against '
      : ' declared war on ';
  log(G, 'war', `${fname(G, a) + how + fname(G, b)}.`, [a, b]);
  return true;
}

export function makePeace(G: GameState, a: FactionId, b: FactionId) {
  const k = pairKey(a, b);
  if (!G.wars[k]) return false;
  delete G.wars[k];
  dropOrdersBetween(G, a, b);
  G.truces[k] = G.turn + CFG.truceTurns;
  log(G, 'peace', `${fname(G, a)} and ${fname(G, b)} signed a peace treaty.`, [a, b]);
  return true;
}

export function formAlliance(G: GameState, a: FactionId, b: FactionId) {
  if (allied(G, a, b) || atWar(G, a, b)) return false;
  G.alliances[pairKey(a, b)] = { since: G.turn };
  dropOrdersBetween(G, a, b);
  log(G, 'alliance', `${fname(G, a)} and ${fname(G, b)} formed an alliance.`, [a, b]);
  return true;
}

export function breakAlliance(G: GameState, a: FactionId, b: FactionId) {
  if (!allied(G, a, b)) return false;
  delete G.alliances[pairKey(a, b)];
  unseek(G, a, b);
  log(G, 'betrayal', `${fname(G, a)} dissolved their alliance with ${fname(G, b)}.`, [a, b]);
  return true;
}

/** Whether a may seek `what` with b now: peace after four turns of war; an alliance with room for it on both sides. */
export function canSeek(G: GameState, a: FactionId, b: FactionId, what: Seek) {
  if (a === b || !G.factions[a]?.alive || !G.factions[b]?.alive) return false;
  if (what === 'peace') {
    const w = G.wars[pairKey(a, b)];
    return !!w && G.turn - w.since >= CFG.peaceAfter;
  }
  return !allied(G, a, b) && !atWar(G, a, b) && allies(G, a).length < CFG.maxAllies && allies(G, b).length < CFG.maxAllies;
}

/** a seeks peace or an alliance with b this turn. Returns false when it may not. */
export function seek(G: GameState, a: FactionId, b: FactionId, what: Seek) {
  if (!canSeek(G, a, b, what)) return false;
  ((G.seek = G.seek || {})[a] = G.seek[a] || {})[b] = what;
  return true;
}
/** a takes back whatever it sought of b this turn. */
export function unseek(G: GameState, a: FactionId, b: FactionId) {
  if (G.seek?.[a]) delete G.seek[a][b];
}
/** What a seeks of b this turn, if anything. */
export function seeking(G: GameState, a: FactionId, b: FactionId): Seek | null {
  return G.seek?.[a]?.[b] ?? null;
}

/**
 * The end of the turn's diplomacy, in court order: every pair that sought the same of each other gets it,
 * while it still may. What was sought and not returned becomes next turn's proposals.
 */
export function resolveDiplomacy(G: GameState) {
  const S = G.seek || {};
  const left: GameState['proposals'] = [];
  for (const a of G.order)
    for (const b of G.order) {
      const what = S[a]?.[b];
      if (!what) continue;
      if (S[b]?.[a] === what) {
        if (a < b && canSeek(G, a, b, what)) {
          if (what === 'peace') makePeace(G, a, b);
          else formAlliance(G, a, b);
        }
      } else if (G.factions[a].alive && G.factions[b].alive) left.push({ type: what, from: a, to: b, turn: G.turn });
    }
  G.proposals = left;
  G.seek = {};
}
