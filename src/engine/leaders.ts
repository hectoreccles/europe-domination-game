// @ts-nocheck: typed in a later pass
// Rulers in the field: capture, escape, and disbanding.
import { roadsOut } from './ai/assess.ts';
import { syncMen, total } from './army.ts';
import { merge } from './combat.ts';
import { CFG, REBELS } from './config.ts';
import { fname, log, owned } from './queries.ts';

// The province holding f's leader, or null.
export const HOOK = {};   // test harnesses may watch leader battles here
export function leaderAt(G, f) { for (var i = 0; i < G.provinces.length; i++) { var p = G.provinces[i]; if (p.owner === f && p.u.lead) return i; } return null; }
// Where a beaten leader can ride: the provinces in `first`, then any of his court's next to `around`,
// those not still to be fought for this turn first. Never `exclude`, the province being lost.
export function leaderEscape(G, f, around, first, exclude) {
  var later = G.pending && G.pending.todo ? G.pending.todo : [], seen = {}, list = [];
  (first || []).concat(G.provinces[around].adj).forEach(function (j) {
    if (!seen[j] && j !== exclude && G.provinces[j].owner === f) { seen[j] = true; list.push(j); }
  });
  list.sort(function (a, b) { return roadsOut(G, f, b) - roadsOut(G, f, a); });   // the way back into the realm, not into a pocket
  var safe = list.filter(function (j) { return later.indexOf(j) < 0; });
  return safe.concat(list.filter(function (j) { return later.indexOf(j) >= 0; }));
}
// f's leader was with an army that lost a battle it had chance p of winning. With that same chance he gets
// away to a province of his own nearby; otherwise he falls, and so does his realm.
export function leaderFalls(G, f, p, around, first, by, exclude) {
  var F = G.factions[f];
  if (!F || !F.alive) return true;
  var outs = leaderEscape(G, f, around, first, exclude), name = F.leader || 'The king';
  var got = outs.length && G.rand() < 1 - (1 - p) * Math.pow(1 - CFG.cardGuard, F.guard || 0);   // a bodyguard turns some falls into escapes
  if (HOOK.leader && !G.clone) HOOK.leader(G, f, p, outs.length, exclude == null ? 'field' : G.provinces[around].owner === f ? 'defence' : 'attack', got, by);
  if (got) {
    var d = G.provinces[outs[0]];
    d.u.lead = 1; syncMen(d);
    F.escapes = (F.escapes || 0) + 1;
    log(G, 'escape', name + ' escaped the defeat at ' + G.provinces[around].name + ' and rode to ' + d.name + '.', [f], d.i);
    return true;
  }
  ruin(G, f, by, around);
  return false;
}
// An army of a fallen court goes home and disbands into the garrison there, which is now rebel land.
export function disband(G, a) {
  var home = a.from && a.from.length ? G.provinces[a.from[0].p] : null;
  if (home && total(a.u)) merge(home, a.u, a.q);
  a.u = {}; a.men = 0; a.done = true;
}
// A court whose leader has fallen breaks apart: every province it holds rises in revolt and keeps its troops.
export function ruin(G, f, by, at) {
  var F = G.factions[f], P = G.pending, name = F.leader || 'The king', left = owned(G, f).length, lastHere = left === 1 && G.provinces[at].owner === f;
  owned(G, f).forEach(function (p) { delete p.u.lead; p.owner = REBELS; p.fresh = {}; p.prev = f; p.prevTurn = G.turn; syncMen(p); });
  G.marches = (G.marches || []).filter(function (m) { return m.f !== f; });
  G.orders = G.orders.filter(function (o) { return o.f !== f; });
  G.proposals = (G.proposals || []).filter(function (x) { return x.from !== f && x.to !== f; });
  if (P) {
    Object.keys(P.armies).forEach(function (i) {
      var list = P.armies[i];
      if (!list.some(function (a) { return a.f === f; })) return;
      list.forEach(function (a) { if (a.f === f) disband(G, a); });
      P.armies[i] = list.filter(function (a) { return a.f !== f; });
    });
    P.queue = P.queue.filter(function (i) { return G.provinces[i].owner === G.player; });
  }
  F.alive = false; F.fell = { turn: G.turn, at: at, by: by, left: left, here: lastHere };
  Object.keys(G.wars).concat(Object.keys(G.alliances)).forEach(function (k) {
    if (k.split('|').indexOf(f) >= 0) { delete G.wars[k]; delete G.alliances[k]; }
  });
  var fn = fname(G, f).replace(/^The /, 'the ');
  log(G, 'fall', name + ' fell at ' + G.provinces[at].name + '. ' + (left === 0 ? fname(G, f) + ' had no other lands, and their realm is no more.' : lastHere ? 'It was the last province ' + fn + ' held; it rose in revolt, and their realm is no more.' : 'Without him ' + fn + ' broke apart, and ' + (left === 1 ? 'their last province' : 'all their lands') + ' rose in revolt.'), [f, by], at);
}
