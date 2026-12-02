// Strategy experiments: jsc exp.js -- [seeds] [turns]
load('data.js'); load('engine.js');
var E = EENGINE, A = arguments, SEEDS = +(A[0] || 20), TURNS = +(A[1] || 150);
var STRATS = {
  own:      null,
  turtle:   { aggression: 0.1, growth: 0.9, tech: 0.6, caution: 0.8, loyalty: 0.9 },
  blitz:    { aggression: 1.0, growth: 0.15, tech: 0.2, caution: 0.1, loyalty: 0.5 },
  techrush: { aggression: 0.5, growth: 0.4, tech: 1.0, caution: 0.4, loyalty: 0.8 },
  balanced: { aggression: 0.6, growth: 0.6, tech: 0.6, caution: 0.4, loyalty: 0.95 },
  traitor:  { aggression: 0.8, growth: 0.4, tech: 0.4, caution: 0.3, loyalty: 0.05 }
};
var TEST = ['french', 'english', 'hre', 'byzantines', 'polish', 'italians'];
function pad(s, n) { s = String(s); while (s.length < n) s += ' '; return s; }
function play(seed, f, strat) {
  var G = E.newGame(EDATA, { seed: seed });
  if (strat) for (var k in strat) G.factions[f].pers[k] = strat[k];
  var s30 = 0;
  while (G.turn < TURNS && !G.winner) { E.endTurn(G); if (G.turn === 30) s30 = E.size(G, f); }
  return { size: E.size(G, f), peak: G.factions[f].peakSize, alive: G.factions[f].alive, win: G.winner === f, s30: s30, tech: G.factions[f].tech };
}
print('Faction strategy results, ' + SEEDS + ' seeds x ' + TURNS + ' turns. Cells: avg provinces at end / survival % / wins');
print(pad('', 12) + Object.keys(STRATS).map(function (s) { return pad(s, 17); }).join(''));
var totals = {};
TEST.forEach(function (f) {
  var line = pad(f, 12);
  Object.keys(STRATS).forEach(function (sn) {
    var sz = 0, al = 0, w = 0;
    for (var i = 0; i < SEEDS; i++) { var r = play(5000 + i, f, STRATS[sn]); sz += r.size; al += r.alive ? 1 : 0; w += r.win ? 1 : 0; }
    totals[sn] = (totals[sn] || 0) + sz / SEEDS;
    line += pad((sz / SEEDS).toFixed(1) + ' / ' + Math.round(al / SEEDS * 100) + '% / ' + w, 17);
  });
  print(line);
});
print(pad('avg size', 12) + Object.keys(STRATS).map(function (s) { return pad((totals[s] / TEST.length).toFixed(1), 17); }).join(''));
