// Honest strong bot as the player on Hard: gross income, marginal keep and the payback of its best upgrade over time.
load('data.js'); load(arguments[0]); var E = EENGINE;
(arguments[1] || '').split(',').forEach(function (kv) { if (kv) { var p = kv.split('='); E.CFG[p[0]] = +p[1]; } });
var who = ['english', 'french', 'hre', 'byzantines', 'polish', 'spanish'], snaps = {}, T = [20, 40, 60, 80, 100];
var STRONG = { aggression: 1, growth: 0.55, tech: 0.9, caution: 0.15, loyalty: 0.1 };
who.forEach(function (f) {
  for (var seed = 1; seed <= 8; seed++) {
    var G = E.newGame(EDATA, { seed: 10000 + seed, difficulty: 'hard' });
    for (var k in STRONG) G.factions[f].pers[k] = STRONG[k];
    for (var t = 1; t <= 100 && !G.winner && G.factions[f].alive; t++) {
      G.factions[f].gold += E.income(G, f);
      E.endTurn(G);
      if (T.indexOf(G.turn) >= 0 && G.factions[f].alive) {
        var mk = E.marginalKeep(G, f), best = 1e9, raw = 1e9;
        E.owned(G, f).forEach(function (p) { if (p.level < E.CFG.levelMax) { var c = E.improveCost(p); raw = Math.min(raw, c / (p.wealth * 0.5)); best = Math.min(best, c / (p.wealth * 0.5 * mk)); } });
        var s = snaps[G.turn] = snaps[G.turn] || { n: 0, g: 0, net: 0, mk: 0, pay: 0, raw: 0, lvl: 0 };
        var lv = 0, ps = E.owned(G, f); ps.forEach(function (p) { lv += p.level; });
        s.n++; s.g += E.grossIncome(G, f); s.net += E.income(G, f); s.mk += mk; s.pay += best; s.raw += raw; s.lvl += lv / ps.length;
      }
    }
  }
});
T.forEach(function (t) { var s = snaps[t]; if (s) print('turn ' + t + ' (' + s.n + '): gross ' + (s.g / s.n).toFixed(0) + ' net ' + (s.net / s.n).toFixed(0) + ' keep of extra gold ' + (s.mk / s.n * 100).toFixed(0) + '% best payback ' + (s.pay / s.n).toFixed(0) + ' turns (untaxed ' + (s.raw / s.n).toFixed(0) + ') avg level ' + (s.lvl / s.n).toFixed(2)); });
