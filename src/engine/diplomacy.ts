// Wars, peace, alliances, and whether a court accepts them.

import { CFG } from './config.ts';
import { dropOrdersBetween } from './marches.ts';
import { balanced, coalitionAgainst, threatOf } from './power.ts';
import { allied, allies, atWar, borders, changeRel, enemies, factionStrength, fname, log, size } from './queries.ts';
import type { FactionId, GameState } from './types.ts';
import { pairKey } from './util.ts';
import { balPartner, balRival } from './victory.ts';

/** How a war starts: in defence of an ally, by a coalition against the leading power, over the schism, or without calling allies in. */
export interface WarOptions {
  defensive?: boolean;
  coalition?: boolean;
  schism?: boolean;
  noCall?: boolean;
}
export function declareWar(G: GameState, a: FactionId, b: FactionId, opts: WarOptions = {}) {
  opts = opts || {};
  if (a === b || atWar(G, a, b) || !G.factions[b].alive) return false;
  const betrayal = allied(G, a, b),
    truce = G.truces[pairKey(a, b)] && !opts.defensive;
  if (betrayal) {
    delete G.alliances[pairKey(a, b)];
    G.order.forEach((x) => {
      if (x !== a) changeRel(G, x, a, -35);
    });
    changeRel(G, b, a, -40);
    G.factions[a].oath = G.turn;
    log(G, 'betrayal', `${fname(G, a)} broke their alliance with ${fname(G, b)}. All of Europe trusts them less.`, [a, b]);
  } else if (truce) {
    G.order.forEach((x) => {
      if (x !== a) changeRel(G, x, a, -20);
    });
    changeRel(G, b, a, -25);
    G.factions[a].oath = G.turn;
    log(G, 'betrayal', `${fname(G, a)} broke their truce with ${fname(G, b)}. All of Europe trusts them less.`, [a, b]);
  }
  G.wars[pairKey(a, b)] = { since: G.turn, aggressor: a };
  delete G.truces[pairKey(a, b)];
  changeRel(G, b, a, -55);
  changeRel(G, a, b, -20);
  if (!opts.defensive && !opts.schism) {
    // Bullying a much smaller nation alarms everyone, most of all its neighbours.
    const bully = size(G, a) > 2 * size(G, b);
    G.order.forEach((x) => {
      if (x === a || x === b) return;
      changeRel(G, x, a, -5 - (bully ? 5 : 0) - (bully && borders(G, x, b) ? 10 : 0));
    });
  }
  // It is a coalition only if someone else is already at war with b; otherwise it reads as a plain declaration.
  const joined = opts.coalition && G.order.some((x) => x !== a && x !== b && G.factions[x].alive && atWar(G, x, b));
  const how = opts.schism
    ? ' declared war over the schism on '
    : opts.defensive
      ? ' honoured their alliance and joined the war against '
      : joined
        ? ' joined the coalition against '
        : ' declared war on ';
  log(G, joined ? 'coalition' : 'war', `${fname(G, a) + how + fname(G, b)}.`, [a, b]);
  if (!opts.noCall) callAllies(G, b, a);
  if (!opts.defensive && !opts.coalition && !opts.schism) rally(G, a, b);
  if (CFG.balRally && !opts.defensive && !opts.coalition && !opts.schism)
    G.order.forEach((x) => {
      if (x === a || x === b || balRival(G, x) !== a || atWar(G, x, a) || allied(G, x, a) || G.truces[pairKey(x, a)]) return;
      if (G.rand() < CFG.balRally) declareWar(G, x, a, { coalition: true, noCall: true });
    });
  return true;
}

// Punishing aggression: when the hegemon starts a new war, its other
// neighbours may side with the victim.
export function rally(G: GameState, a: FactionId, b: FactionId) {
  if (!balanced(G)) return;
  G.order.forEach((x) => {
    const X = G.factions[x],
      T = threatOf(G, x);
    if (T.h !== a) return;
    const odds = CFG.rallyOdds * T.a;
    if (x === a || x === b || !X.alive || X.isPlayer || X.external || atWar(G, x, a) || allied(G, x, a) || G.truces[pairKey(x, a)]) return;
    if (!borders(G, x, a) || G.rel[x][a] > 20) return;
    if (coalitionAgainst(G, a, x) < 0.5 * factionStrength(G, a)) return;
    if (G.rand() < odds) declareWar(G, x, a, { coalition: true, noCall: true });
  });
}

// When a faction is attacked, its allies may join in.
export function callAllies(G: GameState, victim: FactionId, aggressor: FactionId) {
  allies(G, victim).forEach((c) => {
    if (c === aggressor || atWar(G, c, aggressor) || allied(G, c, aggressor)) return;
    const F = G.factions[c];
    if (!F.alive) return;
    const willing = F.isPlayer ? false : G.rand() < F.pers.loyalty + (G.rel[c][aggressor] < -30 ? 0.2 : 0);
    if (willing) declareWar(G, c, aggressor, { defensive: true, noCall: true });
    else if (!F.isPlayer) {
      changeRel(G, victim, c, -15);
      log(G, 'diplo', `${fname(G, c)} ignored a call to arms from ${fname(G, victim)}.`, [c, victim]);
    } else {
      G.proposals.push({ type: 'callToArms', from: victim, against: aggressor, turn: G.turn });
    }
  });
}

export function makePeace(G: GameState, a: FactionId, b: FactionId) {
  const k = pairKey(a, b);
  if (!G.wars[k]) return false;
  delete G.wars[k];
  dropOrdersBetween(G, a, b);
  G.truces[k] = G.turn + CFG.truceTurns;
  G.rel[a][b] = Math.max(G.rel[a][b], -35);
  G.rel[b][a] = Math.max(G.rel[b][a], -35);
  log(G, 'peace', `${fname(G, a)} and ${fname(G, b)} signed a peace treaty.`, [a, b]);
  return true;
}

export function formAlliance(G: GameState, a: FactionId, b: FactionId) {
  if (allied(G, a, b) || atWar(G, a, b)) return false;
  G.alliances[pairKey(a, b)] = { since: G.turn };
  dropOrdersBetween(G, a, b);
  changeRel(G, a, b, 10);
  changeRel(G, b, a, 10);
  log(G, 'alliance', `${fname(G, a)} and ${fname(G, b)} formed an alliance.`, [a, b]);
  return true;
}

export function breakAlliance(G: GameState, a: FactionId, b: FactionId) {
  if (!allied(G, a, b)) return false;
  delete G.alliances[pairKey(a, b)];
  G.order.forEach((x) => {
    if (x !== a) changeRel(G, x, a, -12);
  });
  changeRel(G, b, a, -25);
  log(G, 'betrayal', `${fname(G, a)} dissolved their alliance with ${fname(G, b)}.`, [a, b]);
  return true;
}

// Would `b` accept an alliance from `a`?
export function acceptsAlliance(G: GameState, b: FactionId, a: FactionId) {
  if (allied(G, a, b) || atWar(G, a, b)) return false;
  if (allies(G, b).length >= CFG.maxAllies) return false;
  const r = G.rel[b][a],
    TA = threatOf(G, b),
    h = TA.h;
  if (CFG.balPeace && balRival(G, b)) {
    if (a === balRival(G, b)) return false;
    if (balPartner(G, b, a) && r >= -20) return true;
  }
  if (h) {
    if (a === h || b === h) return r >= 35 + 35 * TA.a; // nobody wants to strengthen the hegemon
    if (G.rel[b][h] < 0 && G.rel[a][h] < 0 && r >= 0) return true;
  }
  const sharedFoe = G.order.some((x) => x !== a && x !== b && G.factions[x].alive && G.rel[b][x] < -40 && G.rel[a][x] < -40);
  return r >= 35 || (sharedFoe && r >= 15);
}

// What two courts have in common that makes an alliance worth having: a war against the same
// power, the same leader to fear, or a shared border. Null when they have nothing to offer each other.
export function allianceGround(G: GameState, a: FactionId, b: FactionId) {
  const foe = enemies(G, a).filter((x) => G.factions[x].alive && atWar(G, b, x))[0];
  if (foe) return { why: 'enemy', against: foe };
  const h = threatOf(G, a).h;
  if (h && h !== a && h !== b && G.factions[h].alive) return { why: 'leader', against: h };
  if (borders(G, a, b)) return { why: 'border' };
  return null;
}

export function acceptsPeace(G: GameState, b: FactionId, a: FactionId) {
  const w = G.wars[pairKey(a, b)];
  if (!w) return false;
  if (CFG.balPeace && G.turn - w.since >= 2 && balPartner(G, b, a)) return true;
  if (
    CFG.balHold &&
    balRival(G, b) === a &&
    coalitionAgainst(G, a) > CFG.balHold * factionStrength(G, a) &&
    !((G.factions[b].lastLoss[a] || -99) > G.turn - 3)
  )
    return false;
  if (G.turn - w.since < 4) return false;
  const F = G.factions[b];
  const gainedRecently = (F.lastGain[a] || -99) > G.turn - 5;
  const lostRecently = (F.lastLoss[a] || -99) > G.turn - 5;
  const ratio = (factionStrength(G, b) + 1) / (factionStrength(G, a) + 1);
  // Against the hegemon, hold out while the coalition can still win.
  const TP = threatOf(G, b),
    fh = TP.a >= 1 ? TP.h : null;
  if (fh === a && coalitionAgainst(G, a) > 0.5 * factionStrength(G, a)) return false;
  // Rivals both facing the hegemon settle their own quarrel.
  const h = fh;
  if (h && a !== h && b !== h && (atWar(G, a, h) || borders(G, a, h)) && (atWar(G, b, h) || borders(G, b, h))) return true;
  if (lostRecently || (F.lastLoss[a] || -99) > G.turn - 10) return ratio < 0.55;
  if (gainedRecently && ratio > 0.8) return false;
  if (!borders(G, a, b)) return true;
  return G.rand() < 0.35 * (1 - F.pers.aggression) + (ratio < 0.7 ? 0.3 : 0);
}
