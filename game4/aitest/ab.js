// Paired test of an AI upgrade: for each seed, a computer-only game with no upgrade and the same seed with one
// court (rotating) upgraded. Score: that court's mean share of Europe's income over turns FROM..TURNS (0 once destroyed).
//   jsc aitest/ab.js -- seeds seedBase upgrades [cfg] [turns] [from]   (run from game4/; upgrades: name1+name2)
load('data.js'); load('geometry.js'); load(arguments[6] && arguments[6] !== '-' ? arguments[6] : 'engine.js');
var E = EENGINE, A = arguments, SEEDS = +(A[0] || 4), BASE = +(A[1] || 1000), UP = {}, TURNS = +(A[4] || 150), FROM = +(A[5] || 51);
var BR = null;
(A[2] || '').split('+').forEach(function (x) { if (!x) return; var m = /^g\.(\w+)=([-\d.]+)$/.exec(x); if (m) { BR = BR || {}; BR[m[1]] = +m[2]; } else UP[x] = 1; });   // g.name=value: a gene for the upgraded court
(A[3] || '').split(',').forEach(function (kv) { if (!kv) return; var p = kv.split('='); E.CFG[p[0]] = +p[1]; });
function play(seed, who) {
  var G = E.newGame(EDATA, { seed: seed, player: null, difficulty: 'hard', cards: true, cardsAll: true });
  if (who) { G.factions[who].aiv = UP; if (BR) G.factions[who].brain = BR; }
  var sum = {}, n = 0;
  G.order.forEach(function (f) { sum[f] = 0; });
  for (var t = 1; t <= TURNS; t++) {
    if (!G.winner) E.endTurn(G);
    if (t >= FROM) { n++; G.order.forEach(function (f) { if (G.factions[f].alive) sum[f] += E.hegemonTest(G, f).share; }); }
  }
  var out = {}; G.order.forEach(function (f) { out[f] = { s: sum[f] / n, dead: !G.factions[f].alive }; });
  return { r: out, order: G.order };
}
for (var g = 0; g < SEEDS; g++) {
  var seed = BASE + g, b = play(seed, null), f = b.order[seed % b.order.length], v = play(seed, f);
  print(JSON.stringify({ seed: seed, f: f, base: +b.r[f].s.toFixed(4), up: +v.r[f].s.toFixed(4), bdead: b.r[f].dead, udead: v.r[f].dead }));
}
