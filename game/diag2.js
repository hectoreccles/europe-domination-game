// Why don't enemies hit the bot's bare provinces? jsc diag2.js -- faction seed
load('data.js'); load('engine_v13.js'); var BRAIN = EENGINE.ai; load('engine.js');
var E = EENGINE, f = arguments[0] || 'french', seed = +(arguments[1] || 8000);
E.CFG.difficulty = 1;
var G = E.newGame(EDATA, { seed: seed, player: f, difficulty: 'hard' });
var P = G.factions[f].pers; P.aggression = 1; P.growth = 0.55; P.tech = 0.9; P.caution = -1.5; P.loyalty = 0.1;
var stats = { bare: 0, hit: 0, why: {} };
function why(k) { stats.why[k] = (stats.why[k] || 0) + 1; }
for (var t = 0; t < 80 && !G.winner; t++) {
  G.factions[f].gold += E.income(G, f);
  BRAIN.diplomacy(G, f); BRAIN.spend(G, f); BRAIN.military(G, f);
  // Bare bot provinces next to an enemy at war, before the AI moves.
  var bare = [];
  G.provinces.forEach(function (p) {
    if (p.owner !== f || p.men > 1) return;
    var foes = p.adj.map(function (j) { return G.provinces[j]; }).filter(function (q) { return q.owner !== f && q.owner !== E.REBELS && E.atWar(G, f, q.owner); });
    if (foes.length) bare.push({ p: p, foes: foes });
  });
  var snap = bare.map(function (b) {
    var s = {}; b.foes.forEach(function (q) { s[q.owner] = (s[q.owner] || 0) + q.men; });
    var reinf = 0; b.p.adj.forEach(function (j) { var q = G.provinces[j]; if (q.owner === f) reinf += q.men; });
    var men = 0, spare = 0;
    b.foes.forEach(function (q) { men += q.men; spare += Math.max(0, E.orderable(G, q.i) - E.ai.garrisonNeed(G, q.owner, q)); });
    return { i: b.p.i, foes: s, reinf: reinf, men: men, spare: spare };
  });
  var botOrders = G.orders.slice();
  E.endTurn(G);
  snap.forEach(function (b) {
    stats.bare++;
    var taken = G.provinces[b.i].owner !== f;
    if (taken) stats.hit++;
    else why(b.men <= 2 ? 'enemy has no men there' : b.spare <= 1 ? 'all men held as garrison' : b.reinf > 10 ? 'free men, big bot stack beside' : 'free men, small bot stack beside');
  });
  if (!G.factions[f].alive) break;
}
print(JSON.stringify(stats), 'size', E.size(G, f));
