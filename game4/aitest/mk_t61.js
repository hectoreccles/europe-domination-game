// Trial engine engine_t61.js from engine_t60.js: courts that go hunting, for the computer courts only (f !== G.player).
//   cPrey X    with no war on its borders, a court looks for a neighbour whose border land it can take at good odds
//              (openLand at least X, in wealth + level) and that it matches in strength (cPreyR, default 1), and
//              declares war on it with chance cPreyP a turn (default 0.5)
//   cGang V    the war on the hegemon: courts count the other neighbours of the hegemon not yet at war with it
//              (and not its allies) at V times their strength, so the first court need not wait for the rest
var fs = require('fs'), e = fs.readFileSync('aitest/engine_t60.js', 'utf8');
function qe(a, b) { var n = e.split(a).length - 1; if (n !== 1) throw new Error('engine match ' + n + ': ' + a.slice(0, 80)); e = e.replace(a, function () { return b; }); }
var C = "f !== G.player";
qe("cFinish: 0, cHold: 0,", "cFinish: 0, cHold: 0, cPrey: 0, cPreyR: 1, cPreyP: 0.5, cGang: 0,");
qe("      var c = coalitionAgainst(G, h, f);\n",
  "      var c = coalitionAgainst(G, h, f);\n" +
  "      if (CFG.cGang && " + C + ") G.order.forEach(function (x) { if (x !== f && x !== h && G.factions[x].alive && !atWar(G, x, h) && !allied(G, x, h) && borders(G, x, h)) c += CFG.cGang * factionStrength(G, x); });\n");
qe("    if (F.intent) return;   // strike: a war is already planned\n",
  "    if (F.intent) return;   // strike: a war is already planned\n" +
  "    if (CFG.cPrey && " + C + " && !fronts.length && G.turn >= gene(G, f, 'firstWarTurn')) {\n" +
  "      var prey = null, pv = 0;\n" +
  "      others.forEach(function (o) {\n" +
  "        if (atWar(G, f, o) || G.truces[pairKey(f, o)] || allied(G, f, o) || !borders(G, f, o)) return;\n" +
  "        var busy = enemies(G, o).filter(function (x) { return x !== f && borders(G, x, o); }).length;\n" +
  "        var r = myS / ((factionStrength(G, o) + 1) / (1 + 0.6 * busy)), op = openLand(G, f, o);\n" +
  "        if (op >= CFG.cPrey && r >= CFG.cPreyR && op * r > pv) { pv = op * r; prey = o; }\n" +
  "      });\n" +
  "      if (prey != null && G.rand() < CFG.cPreyP) { if (aiv(G, f, 'strike')) F.intent = { o: prey, since: G.turn, coalition: false }; else declareWar(G, f, prey, {}); return; }\n" +
  "    }\n");
fs.writeFileSync('aitest/engine_t61.js', e);
console.log('engine_t61 built');
