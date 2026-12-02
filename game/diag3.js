load('data.js'); load('engine_v13.js'); var BRAIN = EENGINE.ai; load('engine.js');
var E = EENGINE; E.CFG.botStack = 1; E.CFG.difficulty = 1;
var src = readFile('bot.js'); eval(src.slice(src.indexOf('function stackMilitary'), src.indexOf('function play')));
var f = 'french', G = E.newGame(EDATA, { seed: 8000, player: f, difficulty: 'hard' });
for (var t = 0; t < 40; t++) {
  G.factions[f].gold += E.income(G, f);
  G.proposals = [];
  BRAIN.spend(G, f); stackMilitary(G, f);
  var o = E.ordersOf(G, f).map(function (x) { return G.provinces[x.from].name + '>' + G.provinces[x.to].name + ':' + x.men; });
  E.endTurn(G);
  var mine = E.owned(G, f);
  print(G.turn, 'size', mine.length, 'men', E.totalMen(G, f), 'wars', E.enemies(G, f).join(','), '| ' + o.slice(0, 4).join(' '));
  if (!G.factions[f].alive) break;
}
