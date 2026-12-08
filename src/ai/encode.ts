// What a court sees, as numbers for the AI's networks. This is the ONE place the game becomes features:
// the Node training actors write these arrays to disk for Python, and the browser feeds the same arrays to
// the trained networks, so training and play can never disagree about what a feature means.
//
// A court sees what a player sees: the whole map with every garrison, every court's income, size, army and
// troop quality, and who is at war, allied or at truce with whom. It does not see other courts' gold or
// cards. Its own gold and cards it knows. tests/ai/encode.test.ts checks that nothing hidden leaks in.
//
// Layout (every value roughly in 0..1):
//   prov   N_PROV x PROV_F   one row per province, in map order
//   court  N_COURT x COURT_F one row per court, in the data's order
//   pair   N_COURT x N_COURT x PAIR_F   war, alliance, truce between every two courts
//   glob   GLOB_F            the turn and the events under way or announced
//   me     the acting court's index in COURTS

import { ALL_KINDS, KINDS, total } from '../engine/army.ts';
import { CARD_TYPES } from '../engine/cards.ts';
import { CFG, REBELS } from '../engine/config.ts';
import { EVENT_TYPES } from '../engine/events.ts';
import { allied, atWar, factionStrength, income, size } from '../engine/queries.ts';
import type { FactionId, GameState } from '../engine/types.ts';
import { pairKey } from '../engine/util.ts';
import { COURTS, N_COURT, N_PROV } from './plan.ts';

/** Owner, as seen from the acting court. */
const REL = ['me', 'rebels', 'ally', 'war', 'truce', 'other'] as const;
export const PROV_F = REL.length + (N_COURT + 1) + ALL_KINDS.length + 15;
/** Where a province row's owner (one-hot over the courts, then the rebels) starts. */
export const PROV_OWNER = REL.length;
/** Where a court row's flags start: is-me, then alive. */
export const COURT_ME = N_COURT;
export const COURT_ALIVE = N_COURT + 1;
export const COURT_F = N_COURT + 15 + 2 * CARD_TYPES.length + KINDS.length;
export const PAIR_F = 3;
export const GLOB_F = 2 + 2 * EVENT_TYPES.length + 3;

export interface Obs {
  prov: Float32Array;
  court: Float32Array;
  pair: Float32Array;
  glob: Float32Array;
  me: number;
}

const lg = (x: number, s: number) => Math.log1p(Math.max(0, x)) / s;
const cap = (x: number) => (x > 1 ? 1 : Math.max(x, 0));

/** How a's relation with b looks: at war, allied, at truce, or none. */
function standing(G: GameState, a: FactionId, b: FactionId): (typeof REL)[number] {
  if (b === REBELS) return 'rebels';
  if (a === b) return 'me';
  if (atWar(G, a, b)) return 'war';
  if (allied(G, a, b)) return 'ally';
  if (G.truces[pairKey(a, b)]) return 'truce';
  return 'other';
}

/** Court f's view of G. */
export function encode(G: GameState, f: FactionId): Obs {
  const me = COURTS.indexOf(f);
  const prov = new Float32Array(N_PROV * PROV_F),
    court = new Float32Array(N_COURT * COURT_F),
    pair = new Float32Array(N_COURT * N_COURT * PAIR_F),
    glob = new Float32Array(GLOB_F);

  // Provinces. An announced unrest or plague names the provinces it will strike.
  const warn = G.events?.warn;
  const unrest = new Set<number>();
  if (warn?.type === 'unrest') {
    for (const l of Object.values(warn.lose || {})) for (const i of l) unrest.add(i);
    for (const i of Object.values(warn.targets || {})) unrest.add(i);
  }
  for (const p of G.provinces) {
    let o = p.i * PROV_F;
    prov[o + REL.indexOf(standing(G, f, p.owner))] = 1;
    o += REL.length;
    const oi = p.owner === REBELS ? N_COURT : COURTS.indexOf(p.owner);
    prov[o + oi] = 1;
    o += N_COURT + 1;
    for (const k of ALL_KINDS) prov[o++] = lg(p.u[k] || 0, 4);
    prov[o++] = lg(p.men, 5);
    prov[o++] = p.q / CFG.techMax;
    prov[o++] = p.wealth / 8;
    prov[o++] = p.level / CFG.levelMax;
    prov[o++] = p.unrest ? 1 : 0;
    prov[o++] = (p.unrest || 0) / 6;
    prov[o++] = p.famine ? 1 : 0;
    prov[o++] = p.plague ? 1 : 0;
    prov[o++] = lg(total(p.fresh || {}), 4);
    prov[o++] = p.owner !== f && p.prev === f && G.turn - (p.prevTurn || 0) < 30 ? 1 : 0; // lately ours
    prov[o++] = p.owner === f && p.prev != null && p.prev !== f && G.turn - (p.prevTurn || 0) < 30 ? 1 : 0; // lately taken
    prov[o++] = p.adj.some((j) => G.provinces[j].owner !== p.owner) ? 1 : 0; // on a border
    prov[o++] = Object.keys(p.sea).length ? 1 : 0; // has a sea crossing
    prov[o++] = unrest.has(p.i) ? 1 : 0; // will rise in the coming unrest
    prov[o++] = warn?.type === 'plague' && warn.p === p.i ? 1 : 0; // where the coming plague breaks out
  }

  // Courts.
  let all = 0;
  const inc: number[] = COURTS.map((c) => {
    const v = G.factions[c]?.alive ? income(G, c) : 0;
    all += v;
    return v;
  });
  COURTS.forEach((c, ci) => {
    const F = G.factions[c];
    let o = ci * COURT_F;
    court[o + ci] = 1;
    o += N_COURT;
    if (!F?.alive) return;
    const w = G.wars[pairKey(f, c)];
    court[o++] = c === f ? 1 : 0;
    court[o++] = 1; // alive
    court[o++] = F.tech / CFG.techMax;
    court[o++] = lg(inc[ci], 5);
    court[o++] = all ? inc[ci] / all : 0;
    court[o++] = size(G, c) / N_PROV;
    court[o++] = lg(factionStrength(G, c), 7);
    court[o++] = w ? 1 : 0;
    court[o++] = w ? cap((G.turn - w.since) / 20) : 0;
    court[o++] = allied(G, f, c) ? 1 : 0;
    court[o++] = G.truces[pairKey(f, c)] ? cap((G.truces[pairKey(f, c)] - G.turn) / CFG.truceTurns) : 0;
    court[o++] = cap(G.order.filter((x) => x !== c && atWar(G, c, x)).length / 4);
    court[o++] = G.hegemon === c ? 1 : 0;
    court[o++] = G.turn - (G.factions[f].lastLoss[c] ?? -99) <= 10 ? 1 : 0; // took our land lately
    // Better troops played for good: public, like any played card.
    for (const k of KINDS) court[o++] = (F.perm?.[k] || 0) / (CFG.cardBoost * CFG.cardLevelMax);
    // Known only to the court itself.
    if (c === f) {
      court[o++] = lg(F.gold, 7);
      for (const h of F.held || []) court[o + CARD_TYPES.indexOf(h.type)] += 1 / 3;
      o += CARD_TYPES.length;
      for (const h of F.hand || []) if (h.left > 0) court[o + CARD_TYPES.indexOf(h.type)] = cap(h.left / 10);
    }
  });

  // Every pair of courts.
  for (let a = 0; a < N_COURT; a++)
    for (let b = 0; b < N_COURT; b++) {
      if (a === b) continue;
      const ca = COURTS[a],
        cb = COURTS[b],
        k = pairKey(ca, cb),
        o = (a * N_COURT + b) * PAIR_F;
      if (G.wars[k]) pair[o] = 1;
      if (G.alliances[k]) pair[o + 1] = 1;
      if (G.truces[k]) pair[o + 2] = 1;
    }

  // The turn and events.
  let o = 0;
  glob[o++] = cap(G.turn / 200);
  const ev = G.events;
  if (ev?.warn) {
    glob[o + EVENT_TYPES.indexOf(ev.warn.type)] = 1;
    glob[o + EVENT_TYPES.length] = cap((ev.warn.at - G.turn) / 5);
  }
  o += EVENT_TYPES.length + 1;
  for (const a of ev?.active || []) glob[o + EVENT_TYPES.indexOf(a.type)] = 1;
  o += EVENT_TYPES.length;
  glob[o++] = G.cards ? 1 : 0;
  glob[o++] = G.leaders === false ? 0 : 1;
  glob[o++] = G.alarm ? cap(G.alarm / 2) : 0;

  return { prov, court, pair, glob, me };
}

/** The map's fixed shape for the networks: each province's neighbours (by land or sea). */
export function adjacency(G: GameState): number[][] {
  return G.provinces.map((p) => p.adj.slice());
}
