// New AI against old: jsc tourney.js -- [seeds] [turns] [old engine file | 'nolook']
// 'nolook' pits the current AI with lookahead against the same AI without it.
// Each seed is played twice with the factions split in half, swapping which
// half runs the new AI, so every faction is measured both ways on the same map.
load('data.js');
var MODE = arguments[2] || 'engine_old.js';
var OLD = null;
if (MODE !== 'nolook') { load(MODE); OLD = EENGINE; }
load('engine.js'); var E = EENGINE;
if (MODE === 'nolook') OLD = E;
var A = arguments, SEEDS = +(A[0] || 10), TURNS = +(A[1] || 120);
var res = {}, all = { n: [0, 0], s: [0, 0], alive: [0, 0], top: [0, 0] };
function pad(s, n) { s = String(s); while (s.length < n) s += ' '; return s; }
for (var s = 0; s < SEEDS; s++) {
  for (var flip = 0; flip < 2; flip++) {
    var G = E.newGame(EDATA, { seed: 4000 + s });
    var isNew = {};
    G.order.forEach(function (f, i) { isNew[f] = ((i + s) % 2 === flip); if (!isNew[f]) G.factions[f].external = true; });
    while (G.turn < TURNS && !G.winner) {
      G.order.filter(function (f) { return !isNew[f] && G.factions[f].alive; }).forEach(function (f) {
        OLD.ai.diplomacy(G, f); OLD.ai.spend(G, f); OLD.ai.military(G, f);
      });
      G.proposals = [];
      E.endTurn(G);
    }
    var top = G.order.slice().sort(function (a, b) { return E.size(G, b) - E.size(G, a); })[0];
    G.order.forEach(function (f) {
      var k = isNew[f] ? 1 : 0, r = res[f] || (res[f] = { n: [0, 0], s: [0, 0] });
      r.n[k]++; r.s[k] += E.size(G, f);
      all.n[k]++; all.s[k] += E.size(G, f); all.alive[k] += G.factions[f].alive ? 1 : 0;
      if (f === top) all.top[k]++;
    });
  }
}
print('Turn ' + TURNS + ', ' + SEEDS * 2 + ' games. Average provinces held: old AI / new AI');
Object.keys(res).forEach(function (f) { var r = res[f]; print(pad(f, 12) + pad((r.s[0] / r.n[0]).toFixed(1), 7) + (r.s[1] / r.n[1]).toFixed(1)); });
print('ALL         old ' + (all.s[0] / all.n[0]).toFixed(1) + ' (alive ' + Math.round(all.alive[0] / all.n[0] * 100) + '%, top ' + all.top[0] + ')   new ' + (all.s[1] / all.n[1]).toFixed(1) + ' (alive ' + Math.round(all.alive[1] / all.n[1] * 100) + '%, top ' + all.top[1] + ')');
