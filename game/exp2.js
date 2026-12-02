// Mechanics experiments: coalition brake, snowballing, betrayal, tech.
load('data.js'); load('engine.js');
var E = EENGINE, SEEDS = +(arguments[0] || 60), TURNS = 250;
function run(coal) {
  E.CFG.coalitions = coal;
  var wins = 0, winTurn = 0, topShare100 = 0, lead30kept = 0, lead30won = 0, rows = [];
  for (var i = 0; i < SEEDS; i++) {
    var G = E.newGame(EDATA, { seed: 9000 + i }), lead30 = null, tech60 = {}, broke = {};
    while (G.turn < TURNS && !G.winner) {
      E.endTurn(G);
      if (G.turn === 30) lead30 = G.order.slice().sort(function (a, b) { return E.size(G, b) - E.size(G, a); })[0];
      if (G.turn === 60) G.order.forEach(function (f) { tech60[f] = G.factions[f].tech; });
      if (G.turn === 100) topShare100 += Math.max.apply(null, G.order.map(function (f) { return E.size(G, f); })) / G.provinces.length;
    }
    G.log.forEach(function (l) { if (l.type === 'betrayal' && l.text.indexOf('broke') >= 0) broke[l.who[0]] = 1; });
    if (G.winner) { wins++; winTurn += G.turn; }
    var top = G.order.slice().sort(function (a, b) { return E.size(G, b) - E.size(G, a); })[0];
    if (top === lead30) lead30kept++;
    if (G.winner && G.winner === lead30) lead30won++;
    G.order.forEach(function (f) { rows.push({ tech: tech60[f] || 0, size: E.size(G, f), broke: !!broke[f], alive: G.factions[f].alive }); });
  }
  print((coal ? 'Coalitions ON ' : 'Coalitions OFF') + ': winner in ' + wins + '/' + SEEDS + (wins ? ' (avg turn ' + Math.round(winTurn / wins) + ')' : '') +
    ', biggest empire at T100 holds ' + Math.round(topShare100 / SEEDS * 100) + '% of map, T30 leader still on top at end ' + lead30kept + '/' + SEEDS + ', T30 leader won ' + lead30won);
  return rows;
}
var rows = run(true); run(false); E.CFG.coalitions = true;
var byTech = {};
rows.forEach(function (r) { var k = Math.min(r.tech, 3); (byTech[k] = byTech[k] || []).push(r.size); });
print('Final size by unit quality reached at T60: ' + Object.keys(byTech).map(function (k) { var a = byTech[k]; return 'Q' + k + (k == 3 ? '+' : '') + ' ' + (a.reduce(function (s, x) { return s + x; }, 0) / a.length).toFixed(1) + ' (n=' + a.length + ')'; }).join(', '));
var b = rows.filter(function (r) { return r.broke; }), nb = rows.filter(function (r) { return !r.broke; });
function avg(a, k) { return (a.reduce(function (s, x) { return s + (k === 'alive' ? (x.alive ? 1 : 0) : x[k]); }, 0) / a.length); }
print('Broke an alliance: n=' + b.length + ' avg final size ' + avg(b, 'size').toFixed(1) + ', survival ' + Math.round(avg(b, 'alive') * 100) + '% | never broke: avg ' + avg(nb, 'size').toFixed(1) + ', survival ' + Math.round(avg(nb, 'alive') * 100) + '%');
print('Battle odds (attacker strength : defender strength after walls): ' + [1, 1.25, 1.5, 2, 3].map(function (r) { return r + 'x → ' + Math.round(E.winProb(r, 1) * 100) + '%'; }).join(', '));
