// Starting a new game from the map data.

import { DEFAULT_MIX, mixArmy, REBEL_MIX, syncMen } from './army.ts';
import { startCards } from './cards.ts';
import { CFG, REBELS } from './config.ts';
import { initEvents } from './events.ts';
import { SAVE_VERSION } from './save.ts';
import { recordHistory, startTurn } from './turn.ts';
import type { GameData, GameOptions, GameState, Province } from './types.ts';
import { makeRand } from './util.ts';

export function newGame(data: GameData, opts?: GameOptions): GameState {
  opts = opts || {};
  const seed = opts.seed != null ? opts.seed : Math.floor(Math.random() * 1e9);
  const G = {
    version: SAVE_VERSION,
    seed: seed,
    rs: seed | 0,
    turn: 0,
    cfg: CFG,
    orders: [],
    reports: [],
    provinces: [],
    byId: {},
    factions: {},
    order: [],
    wars: {},
    alliances: {},
    truces: {},
    log: [],
    history: [],
    winner: null,
    player: opts.player || null,
    proposals: [],
    seek: {},
    marches: [],
    marchSeq: 0,
    manual: !!opts.manual,
    pending: null,
    cards: opts.cards ? { all: !!opts.cardsAll } : null,
    offer: null,
    cardDue: [],
  } as unknown as GameState; // rand comes next: it needs G itself
  if (opts.ai) G.ai = opts.ai;
  if (opts.difficulty) G.difficulty = opts.difficulty;
  G.rand = makeRand(G);
  if (opts.events !== false) G.events = initEvents(G);
  data.provinces.forEach((p, i) => {
    const prov = {
      i: i,
      id: p[0],
      name: p[1],
      x: p[2],
      y: p[3],
      wealth: p[4],
      level: 1,
      owner: REBELS,
      men: 0,
      u: {},
      q: 0,
      fresh: {},
      adj: [],
      sea: {},
    } as Province;
    G.provinces.push(prov);
    G.byId[prov.id] = prov;
  });
  function link(list: string[], sea: boolean) {
    list.forEach((e) => {
      const ab = e.split('-'),
        a = G.byId[ab[0]],
        b = G.byId[ab[1]];
      if (!a || !b) throw new Error(`Unknown province in border ${e}`);
      if (a.adj.indexOf(b.i) < 0) {
        a.adj.push(b.i);
        b.adj.push(a.i);
      }
      if (sea) {
        a.sea[b.i] = true;
        b.sea[a.i] = true;
      }
    });
  }
  link(data.land, false);
  link(data.sea, true);

  data.factions.forEach((f) => {
    G.factions[f[0]] = {
      id: f[0],
      name: f[1],
      color: f[2],
      pers: f[3],
      gold: 60,
      tech: f[3].startTech || 0,
      alive: true,
      isPlayer: f[0] === G.player,
      captured: 0,
      lost: 0,
      battlesWon: 0,
      battlesLost: 0,
      peakSize: 0,
      lastGain: {},
      lastLoss: {},
    };
    G.order.push(f[0]);
  });
  Object.keys(data.start).forEach((f) => {
    data.start[f].forEach((pid) => {
      const F = G.factions[f];
      const p = G.byId[pid];
      p.owner = f;
      p.q = F.tech;
      p.u = mixArmy(F.pers.mix || DEFAULT_MIX, Math.round((4 + p.wealth / 2) * (F.pers.startMen || 1)));
      syncMen(p);
    });
  });
  // Each court's leader starts in its first province.
  G.leaders = opts.leaders !== false && !!data.leaders;
  if (G.leaders)
    Object.keys(data.start).forEach((f) => {
      const p = G.byId[data.start[f][0]],
        F = G.factions[f];
      F.leader = data.leaders![f] || 'The king';
      p.u.lead = 1;
      syncMen(p);
      F.capital = p.i;
    });
  G.provinces.forEach((p) => {
    // Rebel land is held by peasant levies with a few spearmen among them.
    if (p.owner === REBELS) {
      const rn = Math.round((2 + p.wealth * 0.9 + G.rand() * 3) * CFG.rebelLevy);
      p.u = mixArmy(REBEL_MIX, rn);
      if (CFG.rebelMaa && Math.round(rn * CFG.rebelMaa)) p.u.maa = Math.round(rn * CFG.rebelMaa);
      syncMen(p);
    }
  });
  if (G.cards) startCards(G);
  recordHistory(G);
  startTurn(G);
  return G;
}
