load('data.js'); load('engine.js');
var E = EENGINE; 'difficulty=0,balance=1,focus=1,arms=1'.split(',').forEach(function (kv) { var p = kv.split('='); E.CFG[p[0]] = +p[1]; });
var STRONG = { aggression: 1, growth: 0.55, tech: 0.9, caution: 0.15, loyalty: 0.1 };
['french','byzantines'].forEach(function (f) { for (var s = 0; s < 4; s++) {
  var G = E.newGame(EDATA, { seed: 7000 + s, player: f, difficulty: 'fair' });
  for (var k in STRONG) G.factions[f].pers[k] = STRONG[k];
  var hegT = 0, warT = 0, maxEn = 0, line = [];
  while (G.turn < 150) {
    var F = G.factions[f]; F.gold += E.income(G, f);
    G.proposals.forEach(function (p) { if (p.type === 'alliance') E.formAlliance(G, f, p.from); if (p.type === 'peace' && E.enemies(G, f).length > 1) E.makePeace(G, f, p.from); });
    G.proposals = [];
    E.enemies(G, f).forEach(function (e) { if ((F.lastGain[e] || -99) >= G.turn - 3 && E.acceptsPeace(G, e, f)) E.makePeace(G, f, e); });
    if (E.enemies(G, f).length === 0) { var mine = E.factionStrength(G, f), best = null, br = 1.3;
      G.order.forEach(function (o) { if (o === f || !G.factions[o].alive || !E.borders(G, f, o)) return; var r = mine / (E.factionStrength(G, o) + 1); if (r > br) { br = r; best = o; } });
      var rl = E.owned(G, f).some(function (p) { return p.adj.some(function (j) { return G.provinces[j].owner === E.REBELS; }); });
      if (best && (!rl || br > 2.5)) E.declareWar(G, f, best); }
    E.ai.spend(G, f); E.ai.military(G, f); E.endTurn(G);
    if (G.hegemon === f) hegT++;
    var en = E.enemies(G, f).length; if (en) warT++; maxEn = Math.max(maxEn, en);
    if (G.turn % 25 === 0) { var nb = G.order.filter(function (o) { return o !== f && G.factions[o].alive && E.borders(G, f, o); });
      var ns = nb.reduce(function (a, o) { return a + E.factionStrength(G, o); }, 0);
      line.push('t' + G.turn + ' sz' + E.size(G, f) + ' str' + Math.round(E.factionStrength(G, f)) + ' nbStr' + Math.round(ns) + ' en' + en + ' heg' + (G.hegemon || '-')); }
    if (E.dominance(G, f).met) { line.push('DOM t' + G.turn); break; }
  }
  print(f + ' ' + s + ' hegT ' + hegT + ' warT ' + warT + ' maxEn ' + maxEn + '\n  ' + line.join(' | '));
}});
