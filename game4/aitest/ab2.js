// ab.js at a chosen level and play style: computer-only games, each seed played without the upgrade and again with
// one court (rotating) upgraded; score = that court's mean share over turns 51-150 (0 once destroyed).
//   jsc aitest/ab2.js -- seeds seedBase upgrades [cfg] [engine]   (run from game4/)
// upgrades: aiv switches joined with +. cfg: CFG overrides, plus difficulty=N (0-6) and style=N (0 feudal, 1 cunning, 2 varied).
load('data.js'); load('geometry.js'); load(arguments[4] && arguments[4] !== '-' ? arguments[4] : 'engine.js');
var E = EENGINE, A = arguments, SEEDS = +(A[0] || 4), BASE = +(A[1] || 1000), UP = {}, TURNS = 150, FROM = 51, DIFF = 5, STYLE = 2;
(A[2] || '').split('+').forEach(function (x) { if (x) UP[x] = 1; });
(A[3] || '').split(',').forEach(function (kv) { if (!kv) return; var p = kv.split('='); if (p[0] === 'difficulty') DIFF = +p[1]; else if (p[0] === 'style') STYLE = +p[1]; else E.CFG[p[0]] = +p[1]; });
function play(seed, who) {
  var G = E.newGame(EDATA, { seed: seed, player: null, difficulty: ['easy', 'medium', 'hard', 'veryhard', 'extreme', 'outrageous', 'absurd'][DIFF], style: ['feudal', 'cunning', 'varied'][STYLE], cards: true, cardsAll: true });
  if (who) G.factions[who].aiv = UP;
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
