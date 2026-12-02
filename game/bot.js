// A "human" bot: plays a faction with the AI's tools plus the cheese a player
// would use. jsc bot.js -- [seeds] [turns] [cheese 0/1] [factions] [skill bonus] [engine file]
// A human out-plays the AI, so the bot gets `skill` x income as extra gold to stand in for that.
load('data.js');
// Optional 8th argument: an engine file whose AI plays the bot, so the bot's brain can stay fixed while the opponents change.
var BRAIN = null; if (arguments[7]) { load(arguments[7]); BRAIN = EENGINE.ai; }
load(arguments[5] || 'engine.js');
var E = EENGINE, A = arguments, SEEDS = +(A[0] || 20), TURNS = +(A[1] || 150), CHEESE = A[2] == null ? 1 : +A[2];
var TEST = (A[3] && A[3] !== '-' ? A[3] : 'english,french,hre,byzantines,polish,spanish').split(',');
var SKILL = +(A[4] || 0);
(A[6] || '').split(',').forEach(function (kv) { if (kv) { var p = kv.split('='); E.CFG[p[0]] = +p[1]; } });
var STRONG = { aggression: 1, growth: 0.55, tech: 0.9, caution: 0.15, loyalty: 0.1 };

function botTurn(G, f) {
  var F = G.factions[f];
  if (!F.alive) return;
  F.gold += E.income(G, f) * SKILL;
  // Proposals: take alliances and peace when stretched, ignore calls to arms.
  G.proposals.forEach(function (p) {
    if (p.type === 'alliance') E.formAlliance(G, f, p.from);
    if (p.type === 'peace' && E.enemies(G, f).length > 1) E.makePeace(G, f, p.from);
  });
  G.proposals = [];
  if (CHEESE) {
    // Hit and run: once a war has paid off, make peace and pick the next victim.
    E.enemies(G, f).forEach(function (e) {
      if ((F.lastGain[e] || -99) >= G.turn - 3 && E.acceptsPeace(G, e, f)) E.makePeace(G, f, e);
    });
    if (E.enemies(G, f).length === 0) {
      var mine = E.factionStrength(G, f), best = null, br = 1.3;
      G.order.forEach(function (o) {
        if (o === f || !G.factions[o].alive || !E.borders(G, f, o)) return;
        var r = mine / (E.factionStrength(G, o) + 1);
        if (r > br) { br = r; best = o; }
      });
      var rebelsLeft = E.owned(G, f).some(function (p) { return p.adj.some(function (j) { return G.provinces[j].owner === E.REBELS; }); });
      if (best && (!rebelsLeft || br > 2.5)) E.declareWar(G, f, best);   // truces and alliances are no obstacle
    }
  } else (BRAIN || E.ai).diplomacy(G, f);
  (BRAIN || E.ai).spend(G, f);
  if (E.CFG.botStack) stackMilitary(G, f); else (BRAIN || E.ai).military(G, f);
}

// A human doom-stack: one army rolls forward taking the weakest neighbour each turn,
// everything else marches to join it, and the rear is left bare.
function stackMilitary(G, f) {
  var mine = E.owned(G, f);
  if (!mine.length) return;
  var stack = mine.slice().sort(function (a, b) { return b.men - a.men; })[0];
  var best = null, bv = -1;
  stack.adj.forEach(function (j) {
    var t = G.provinces[j];
    if (t.owner === f || !E.hostile(G, f, t.owner)) return;
    var pv = E.attackPreview(G, f, j);
    var D = t.men * (1 + 0.35 * t.q) * 1.3 + 1;
    var odds = E.CFG && (stack.men * (1 + 0.35 * stack.q)) / D;
    var v = (t.wealth + t.level + (t.owner === E.REBELS ? 0 : 1)) * Math.min(odds, 3);
    if (odds > 1.6 && v > bv) { bv = v; best = j; }
  });
  var n = E.orderable(G, stack.i);
  if (best != null && n > 0) E.addOrder(G, f, stack.i, best, n);
  else if (n > 0) {
    // No prize beside it: march towards the nearest front.
    var from = {}; from[stack.i] = -1; var bq = [stack.i], goal = null;
    while (bq.length && goal == null) {
      var c = bq.shift();
      if (c !== stack.i && G.provinces[c].adj.some(function (j) { var t = G.provinces[j]; return t.owner !== f && E.hostile(G, f, t.owner); })) { goal = c; break; }
      G.provinces[c].adj.forEach(function (j) { if (G.provinces[j].owner === f && from[j] == null) { from[j] = c; bq.push(j); } });
    }
    if (goal != null) { while (from[goal] !== stack.i) goal = from[goal]; E.addOrder(G, f, stack.i, goal, n); }
  }
  // Others: attack an adjacent bare enemy if possible, else march towards the stack.
  var dist = {}; dist[stack.i] = 0; var q = [stack.i];
  while (q.length) { var i = q.shift(); G.provinces[i].adj.forEach(function (j) { if (G.provinces[j].owner === f && dist[j] == null) { dist[j] = dist[i] + 1; q.push(j); } }); }
  mine.forEach(function (p) {
    if (p === stack) return;
    var m = E.orderable(G, p.i);
    if (m <= 0) return;
    var grab = null;
    p.adj.forEach(function (j) { var t = G.provinces[j]; if (t.owner !== f && E.hostile(G, f, t.owner) && t.men * 2 + 1 < m && j !== best) grab = j; });
    if (grab != null) { E.addOrder(G, f, p.i, grab, m); return; }
    var step = null;
    p.adj.forEach(function (j) { if (dist[j] != null && dist[j] < dist[p.i] && (step == null || dist[j] < dist[step])) step = j; });
    if (step != null) E.addOrder(G, f, p.i, step, m);
  });
}

function play(seed, f) {
  var G = E.newGame(EDATA, { seed: seed, player: f, difficulty: E.CFG.difficulty === 0 ? 'fair' : 'hard' });
  for (var k in STRONG) G.factions[f].pers[k] = STRONG[k];
  if (E.CFG.botRoll) G.factions[f].pers.caution = -1.5;   // a human rolling forward, leaving the rear bare
  var r = { win: false, dom: 0 };
  while (G.turn < TURNS && !G.winner) {
    botTurn(G, f);
    E.endTurn(G);
    if (!G.factions[f].alive) break;
    if (!r.dom && E.dominance(G, f).met) r.dom = G.turn;   // a human would claim victory here
    if (G.turn === 100) r.s100 = E.size(G, f);
  }
  r.win = G.winner === f || !!r.dom; if (r.dom) r.turn = r.dom; if (r.s100 == null) r.s100 = E.size(G, f); r.size = E.size(G, f); r.alive = G.factions[f].alive; r.turn = r.dom || G.turn;
  return r;
}
function pad(s, n) { s = String(s); while (s.length < n) s += ' '; return s; }
var tot = { w: 0, s: 0, a: 0, t: 0, n: 0, h: 0 };
TEST.forEach(function (f) {
  var w = 0, s = 0, a = 0, t = 0, h = 0;
  for (var i = 0; i < SEEDS; i++) { var r = play((E.CFG.seedBase || 7000) + i, f); w += r.win; s += r.size; a += r.alive; h += r.s100; if (r.win) t += r.turn; }
  tot.w += w; tot.s += s; tot.a += a; tot.t += t; tot.n += SEEDS; tot.h += h;
  print(pad(f, 12) + ' wins ' + pad(w + '/' + SEEDS, 6) + ' avg size ' + pad((s / SEEDS).toFixed(1), 6) + ' alive ' + Math.round(a / SEEDS * 100) + '%' + ' t100 ' + (h / SEEDS).toFixed(1) + (w ? '  win turn ' + Math.round(t / w) : ''));
});
print('ALL         wins ' + Math.round(tot.w / tot.n * 100) + '%  avg size ' + (tot.s / tot.n).toFixed(1) + '  alive ' + Math.round(tot.a / tot.n * 100) + '%' + (tot.w ? '  win turn ' + Math.round(tot.t / tot.w) : ''));
