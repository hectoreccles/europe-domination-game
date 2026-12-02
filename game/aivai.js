// All-computer games under a CFG: jsc aivai.js -- [seeds] [turns] [cfg k=v,...]
// Reports how often one power runs away with the map and how many survive.
load('data.js'); load('engine.js');
var E = EENGINE, A = arguments, SEEDS = +(A[0] || 10), TURNS = +(A[1] || 150);
(A[2] || '').split(',').forEach(function (kv) { if (kv) { var p = kv.split('='); E.CFG[p[0]] = +p[1]; } });
var dom = 0, alive = 0, top = 0, n = 0;
for (var s = 0; s < SEEDS; s++) {
  var G = E.newGame(EDATA, { seed: 5000 + s, difficulty: 'fair' }), hit = false;
  while (G.turn < TURNS && !G.winner) {
    E.endTurn(G);
    if (!hit && G.order.some(function (f) { return G.factions[f].alive && E.dominance(G, f).met; })) hit = true;
  }
  dom += hit; n++;
  alive += G.order.filter(function (f) { return G.factions[f].alive; }).length;
  top += Math.max.apply(null, G.order.map(function (f) { return E.size(G, f); }));
}
print('dominant power ' + Math.round(dom / n * 100) + '%  survivors ' + (alive / n).toFixed(1) + '  biggest ' + (top / n).toFixed(1));
