// @ts-nocheck: typed in a later pass
// Resolving a turn's orders: battles, sieges and retreats.
import { roadsOut } from './ai/assess.ts';
import { gene } from './ai/brains.ts';
import { addArmy, copyArmy, drawArmy, subArmy, syncMen, total } from './army.ts';
import { cardEarned, dealEarned } from './cards.ts';
import { assaultOdds, fight, men, merge, retreatWeights, takeLosses, wall } from './combat.ts';
import { CFG, REBELS } from './config.ts';
import { declareWar } from './diplomacy.ts';
import { disband, leaderFalls } from './leaders.ts';
import { dropMarch, marchById } from './marches.ts';
import { allied, atWar, attackStrength, availableArmy, boostOf, changeRel, defendStrength, fname, hostile, log, size, strengthOf } from './queries.ts';
import { snapshot } from './turn.ts';
import { checkVictory, eliminate } from './victory.ts';

// Carries out every order: the first half up to the retreat decision, then the battles.
export function resolveOrders(G) { beginResolve(G); finishResolve(G); }
export function beginResolve(G) {
  var orders = G.orders;
  G.orders = [];
  G.reports = [];
  var lastTaker = {};

  // 1. Every army leaves home at once.
  var used = {}, armies = {}, list = [];
  orders.forEach(function (o) {
    var p = G.provinces[o.from], march = o.march != null ? marchById(G, o.march) : null;
    var ok = G.factions[o.f] && G.factions[o.f].alive && p.owner === o.f && p.adj.indexOf(o.to) >= 0;
    var free = ok ? subArmy(availableArmy(p), used[o.from] || {}) : {}, m = {};
    for (var k in o.u) { var n = Math.min(o.u[k], free[k] || 0); if (n > 0) m[k] = n; }
    var mm = total(m);
    if (mm <= 0) { dropMarch(G, march); return; }
    if (march) { march.at = o.to; march.u = copyArmy(m); march.men = mm; }
    used[o.from] = addArmy(used[o.from] || {}, m);
    var key = o.f + '>' + o.to;
    var a = armies[key];
    if (!a) { a = armies[key] = { f: o.f, to: o.to, u: {}, men: 0, qm: 0, from: [] }; list.push(a); }
    addArmy(a.u, m); a.men += mm; a.qm += mm * p.q; a.from.push({ p: o.from, u: m, men: mm });
  });
  Object.keys(used).forEach(function (i) { var p = G.provinces[i]; subArmy(p.u, used[i]); syncMen(p); });
  list.forEach(function (a) { a.q = a.qm / a.men; a.start = a.men; a.startU = copyArmy(a.u); });

  // 2. Marches between your own provinces arrive before any fighting.
  list.forEach(function (a) {
    var t = G.provinces[a.to];
    if (t.owner !== a.f) return;
    merge(t, a.u, a.q); a.done = true;
  });
  var attacks = list.filter(function (a) { return !a.done; });
  G.mid = snapshot(G);                                       // the map with every attacking army on the road

  // 3. Attacking a neighbour you were at peace with is a declaration of war.
  attacks.forEach(function (a) {
    var d = G.provinces[a.to].owner;
    if (d !== REBELS && !atWar(G, a.f, d) && G.factions[d].alive) { var I = G.factions[a.f].intent; declareWar(G, a.f, d, I && I.o === d && I.coalition ? { coalition: true } : undefined); }
  });

  // 4. Armies marching on each other's homes meet in the field.
  attacks.forEach(function (a) {
    if (a.done) return;
    var home = a.from[0].p;
    attacks.forEach(function (b) {
      if (a.done || b.done || a === b || b.to !== home) return;
      if (!b.from.some(function (s) { return s.p === a.to; }) || !hostile(G, a.f, b.f)) return;
      var r = fight(G, attackStrength(a.u, a.q, b.u, boostOf(G, a.f)), attackStrength(b.u, b.q, a.u, boostOf(G, b.f)));
      var w = r.win ? a : b, l = r.win ? b : a, am = a.men, bm = b.men;
      var text = fname(G, w.f) + ' (' + w.men + ') met ' + fname(G, l.f) + ' (' + l.men + ') in the field between ' +
        G.provinces[a.to].name + ' and ' + G.provinces[b.to].name + ' and destroyed them.';
      w.u = takeLosses(w.u, r.loss); w.men = total(w.u);
      var lostLead = l.u.lead;
      if (w.u.lead) cardEarned(G, w.f, l.f, a.to);
      l.u = {}; l.men = 0; l.done = true;
      G.factions[w.f].battlesWon++; G.factions[l.f].battlesLost++;
      log(G, 'clash', text, [w.f, l.f], a.to);
      G.reports.push({ type: 'clash', who: [a.f, b.f], where: a.to, text: text, winner: w.f, loser: l.f,
        armies: [{ f: a.f, to: a.to, men: am, u: a.startU, left: a.men, from: a.from }, { f: b.f, to: b.to, men: bm, u: b.startU, left: b.men, from: b.from }] });
      if (lostLead) leaderFalls(G, l.f, l === a ? r.p : 1 - r.p, l.from[0].p, l.from.map(function (s) { return s.p; }), w.f, null);
    });
  });
  attacks.forEach(function (a) { if (!a.done && !G.factions[a.f].alive) disband(G, a); });   // a court that fell in the field

  // 5. The battles for each province are fought in the order of play (see siegeOrder). Every attacked
  //    garrison with a way out may fall back: the computer decides now, the player is asked when the
  //    turn reaches that province.
  var byTarget = {};
  attacks.forEach(function (a) { if (!a.done && a.men > 0) (byTarget[a.to] = byTarget[a.to] || []).push(a); });
  var P = G.pending = { targets: Object.keys(byTarget).map(Number), armies: byTarget, lastTaker: lastTaker, decisions: {}, queue: [] };
  P.todo = siegeOrder(G, P);
  P.todo.forEach(function (i) {
    var t = G.provinces[i], r = retreatOption(G, t, byTarget[i], P.targets);
    if (!r.can) return;
    if (G.manual && t.owner === G.player) P.queue.push(i);
    else if (aiRetreats(G, t, r)) P.decisions[i] = r.to;
  });
  return runSieges(G);
}

// The order the provinces under attack are fought for: each belongs to the first of its attackers in
// the order of play, and one power's battles go by province.
export function siegeOrder(G, P) {
  var rank = {};
  G.order.forEach(function (f, k) { rank[f] = k; });
  function lead(i) { var m = 1e9; P.armies[i].forEach(function (a) { if (rank[a.f] != null && rank[a.f] < m) m = rank[a.f]; }); return m; }
  return P.targets.slice().sort(function (a, b) { return lead(a) - lead(b) || a - b; });
}
// Fights the battles still to come, in order. A garrison that falls back leaves just before its
// attackers arrive. Stops, returning true, at a province the player has yet to answer for.
export function runSieges(G) {
  var P = G.pending;
  if (!P) return false;
  if (!P.todo) {                                             // a game saved at a battle by an older version
    P.todo = siegeOrder(G, P);
    P.queue.sort(function (a, b) { return P.todo.indexOf(a) - P.todo.indexOf(b); });
  }
  while (P.todo.length) {
    var i = P.todo[0];
    // A battle of the player's whose attackers are all gone (their court fell earlier this turn) is not asked.
    if (P.queue.indexOf(i) >= 0 && !P.armies[i].some(function (a) { return a.men > 0 && G.factions[a.f].alive; })) P.queue.splice(P.queue.indexOf(i), 1);
    if (P.queue.indexOf(i) >= 0) return true;
    P.todo.shift();
    var atk = P.armies[i] = P.armies[i].filter(function (a) { return a.men > 0 && G.factions[a.f].alive; });   // a court that has fallen sends nobody
    if (!atk.length) continue;
    var fled = P.decisions[i] != null ? retreat(G, G.provinces[i], atk, P.decisions[i], P.targets) : null;
    siege(G, G.provinces[i], atk, P.lastTaker, fled);
  }
  return false;
}

// The second half: whatever battles are left, then the reckoning. A garrison nobody answered for
// stands. A defender facing several armies splits its garrison between them, then the victors fight
// it out for the province.
export function finishResolve(G) {
  var P = G.pending, lastTaker = P ? P.lastTaker : {};
  if (P) { P.queue = []; runSieges(G); }
  G.pending = null;
  dealEarned(G);
  G.order.forEach(function (f) {
    if (G.factions[f].alive && size(G, f) === 0) eliminate(G, f, lastTaker[f] || REBELS);
  });
  checkVictory(G);
}

// Whether the garrison of t can fall back from the armies atk, where to, and what it costs:
// retreatToll of its men times the attackers' chance of winning. attacked lists every province
// under attack this turn; nobody falls back into one of those.
export function retreatOption(G, t, atk, attacked) {
  var d = t.owner, all = {}, qm = 0, n = 0;
  atk.forEach(function (a) { addArmy(all, a.u); qm += a.men * a.q; n += a.men; });
  var p = t.men ? assaultOdds(G, all, n ? qm / n : 0, t, atk.length ? atk[0].f : null).chance : 1;
  var outs = d === REBELS || !t.men ? [] : t.adj.filter(function (j) { var q = G.provinces[j]; return q.owner === d && attacked.indexOf(j) < 0; });
  outs.sort(function (a, b) { return (t.u.lead ? roadsOut(G, d, b) - roadsOut(G, d, a) : 0) || G.provinces[b].men - G.provinces[a].men || G.provinces[b].wealth - G.provinces[a].wealth; });
  var share = CFG.retreatToll * p, kept = outs.length ? takeLosses(t.u, share, retreatWeights()) : copyArmy(t.u), left = total(kept);
  return { can: outs.length > 0, p: p, share: share, outs: outs, to: outs.length ? outs[0] : null, lost: t.men - left, left: left, keptU: kept };
}
export function aiRetreats(G, t, r) {
  if (r.can && t.u.lead) return r.p >= gene(G, t.owner, 'leaderFlee');   // the leader is not risked on poor odds
  return r.can && t.men >= 3 && r.p >= gene(G, t.owner, 'aiRetreatOdds');
}
// The garrison of t marches out to province `to` before the attackers arrive, paying the toll on the road.
export function retreat(G, t, atk, to, attacked) {
  var r = retreatOption(G, t, atk, attacked);
  if (!r.can) return null;
  if (r.outs.indexOf(to) < 0) to = r.to;
  var dest = G.provinces[to], before = t.men, u0 = copyArmy(t.u);
  merge(dest, r.keptU, t.q);
  t.u = {}; t.fresh = {}; syncMen(t);
  return { to: to, men: before, u: u0, left: r.left, lost: r.lost };
}

export function siege(G, t, atk, lastTaker, fled) {
  var d = t.owner, Fd = G.factions[d], g = t.men, lines = [];
  var who = [d].concat(atk.map(function (a) { return a.f; }));
  var defMen0 = g, defU0 = copyArmy(t.u);
  atk.forEach(function (a) { a.arrived = a.men; a.arrivedU = copyArmy(a.u); a.vs = attackStrength(a.u, a.q, t.u, boostOf(G, a.f)); });
  atk.sort(function (a, b) { return b.vs - a.vs; });
  var total0 = atk.reduce(function (s, a) { return s + a.vs; }, 0);
  // Split the garrison in proportion to each attacker's strength.
  var shares = atk.map(function (a) { return total0 ? Math.floor(g * a.vs / total0) : 0; });
  var left = g - shares.reduce(function (s, x) { return s + x; }, 0);
  for (var i = 0; left > 0; i = (i + 1) % shares.length, left--) shares[i]++;
  var pool = copyArmy(t.u);
  var shareU = shares.map(function (n) { var s = drawArmy(pool, n); subArmy(pool, s); return s; });

  var defSurv = {}, defWon = false, victors = [];
  atk.forEach(function (a, i) {
    var su = shareU[i], share = total(su), Fa = G.factions[a.f];
    var r = fight(G, attackStrength(a.u, a.q, su, boostOf(G, a.f)), defendStrength(su, t.q, a.u, boostOf(G, d)) * wall(t));
    a.chance = r.p;
    if (r.win) {
      var m0 = a.men;
      if (share > 0) { a.u = takeLosses(a.u, r.loss); a.men = total(a.u); }
      victors.push(a);
      Fa.battlesWon++; if (Fd) Fd.battlesLost++;
      if (a.u.lead && (share > 0 || fled)) cardEarned(G, a.f, d, t.i);   // a garrison that fell back before the leader counts as beaten
      if (su.lead && d !== REBELS) leaderFalls(G, d, 1 - r.p, t.i, [], a.f, t.i);
      if (atk.length > 1) lines.push(share ? fname(G, a.f) + ' (' + m0 + ') beat ' + men(share, 'defender') + ' and lost ' + (m0 - a.men) + '.' : fname(G, a.f) + ' (' + m0 + ') met no defenders.');
    } else {
      defWon = true;
      addArmy(defSurv, takeLosses(su, r.loss));
      Fa.battlesLost++; if (Fd) { Fd.battlesWon++; changeRel(G, d, a.f, -4); if (su.lead) cardEarned(G, d, a.f, t.i); }
      if (atk.length > 1) lines.push(fname(G, a.f) + ' (' + a.men + ') were destroyed by ' + men(share, 'defender') + '.');
      var al = a.u.lead;
      a.u = {}; a.men = 0;
      if (al) leaderFalls(G, a.f, r.p, t.i, a.from.map(function (s) { return s.p; }), d, t.i);
    }
  });

  // Victors (the defender too, if it won any battle) fight for the province.
  var champ = defWon ? { f: d, u: defSurv, men: total(defSurv), q: t.q, defender: true } : victors.shift();
  victors.forEach(function (a) {
    if (a.f !== champ.f && !hostile(G, a.f, champ.f) && allied(G, a.f, champ.f)) {
      // Allies don't fight each other: the smaller army goes home.
      var stay = strengthOf(a.u, a.q) > strengthOf(champ.u, champ.q) && !champ.defender ? a : champ;
      var go = stay === a ? champ : a;
      sendHome(G, go);
      lines.push(fname(G, go.f) + ' left ' + t.name + ' to their allies.');
      champ = stay;
      return;
    }
    var foe = champ.f;
    var cs = champ.defender ? defendStrength(champ.u, champ.q, a.u, boostOf(G, champ.f)) * wall(t) : attackStrength(champ.u, champ.q, a.u, boostOf(G, champ.f));
    var r = fight(G, attackStrength(a.u, a.q, champ.u, boostOf(G, a.f)), cs);
    if (r.win) {
      lines.push(fname(G, a.f) + ' (' + a.men + ') then beat ' + fname(G, champ.f) + ' (' + champ.men + ').');
      a.u = takeLosses(a.u, r.loss); a.men = total(a.u);
      var oc = champ; champ = a;
      if (a.u.lead) cardEarned(G, a.f, oc.f, t.i);
      if (oc.u.lead && oc.f !== REBELS) leaderFalls(G, oc.f, 1 - r.p, t.i, oc.defender ? [] : oc.from.map(function (s) { return s.p; }), a.f, t.i);
    } else {
      lines.push(fname(G, champ.f) + ' (' + champ.men + ') then beat ' + fname(G, a.f) + ' (' + a.men + ').');
      champ.u = takeLosses(champ.u, r.loss); champ.men = total(champ.u);
      if (champ.u.lead && champ.f !== REBELS) cardEarned(G, champ.f, a.f, t.i);
      var bl = a.u.lead; a.u = {}; a.men = 0;
      if (bl) leaderFalls(G, a.f, r.p, t.i, a.from.map(function (s) { return s.p; }), champ.f, t.i);
    }
    // Rivals at peace who clash over the same prize resent it.
    if (foe !== REBELS && !atWar(G, a.f, foe)) { changeRel(G, a.f, foe, -10); changeRel(G, foe, a.f, -10); }
  });

  var atkMen = atk.map(function (a) { return a.start; });
  var names = atk.map(function (a) { return fname(G, a.f) + ' (' + a.start + ')'; }).join(' and ');
  var text, kind;
  if (champ.defender) {
    t.u = champ.u; syncMen(t);
    kind = 'repulse';
    text = fname(G, d) + ' held ' + t.name + ' against ' + names + ' (' + defMen0 + ' defenders).';
  } else {
    var f = champ.f, Fa = G.factions[f];
    if (d !== REBELS) { t.prev = d; t.prevTurn = G.turn; }
    t.owner = f; t.u = champ.u; t.q = champ.q; t.fresh = {}; syncMen(t); t.level = Math.max(1, t.level - 1);
    t.unrest = CFG.unrestTurns;
    Fa.captured++; Fa.lastGain[d] = G.turn;
    if (Fd) { Fd.lost++; Fd.lastLoss[f] = G.turn; changeRel(G, d, f, -10); }
    lastTaker[d] = f;
    kind = 'capture';
    // When the garrison fell back from several attackers, the province was not won unopposed: they fought each other for it.
    var rivals = atk.filter(function (a) { return a !== champ; }).map(function (a) { return fname(G, a.f) + ' (' + a.start + ')'; }).join(' and ');
    var gone = fled ? ', and ' + (fled.left === fled.men ? (fled.men === 1 ? 'their 1 man' : 'all ' + fled.men + ' of their men') : fled.left + ' of their ' + fled.men + (fled.men === 1 ? ' man' : ' men')) + ' arrived.' : '';
    text = fled && atk.length > 1 ? fname(G, f) + ' (' + champ.start + ') took ' + t.name + ' after a battle with ' + rivals + '. ' + fname(G, d) + ' had fallen back to ' + G.provinces[fled.to].name + ' without a fight' + gone
      : fled ? fname(G, f) + ' took ' + t.name + ' unopposed: ' + fname(G, d) + ' fell back to ' + G.provinces[fled.to].name + gone
      : fname(G, f) + ' took ' + t.name + ' from ' + fname(G, d) + (atk.length > 1 ? ' after a ' + (atk.length + 1) + '-way battle: ' + names + ' against ' + men(defMen0, 'defender') : ' (' + atkMen[0] + ' vs ' + defMen0 + ')') + '.';
  }
  var quiet = kind === 'repulse' && d === REBELS && atk.length === 1 && atkMen[0] < 6;
  if (!quiet) log(G, kind, text, who, t.i);
  G.reports.push({ type: kind, who: who, where: t.i, text: text, lines: lines, winner: t.owner, loser: kind === 'capture' ? d : null,
    armies: atk.map(function (a) { return { f: a.f, to: t.i, men: a.start, u: a.startU, arrived: a.arrived, arrivedU: a.arrivedU, left: a.men, leftU: copyArmy(a.u), chance: a.chance, from: a.from, back: a.back || null }; }), defMen: fled ? fled.men : defMen0, defU: fled ? fled.u : defU0, fled: fled || null,
    before: { owner: d, men: fled ? fled.men : defMen0 }, after: { owner: t.owner, men: t.men, u: copyArmy(t.u) }, seen: G.was ? G.was.men[t.i] : null });
}

export function sendHome(G, a) {
  var home = a.from.map(function (s) { return G.provinces[s.p]; }).filter(function (p) { return p.owner === a.f; })[0];
  var n = a.men;
  if (home) merge(home, a.u, a.q);
  a.back = home ? { p: home.i, men: n } : null;   // for the turn's record: where the army went
  a.u = {}; a.men = 0;
}
