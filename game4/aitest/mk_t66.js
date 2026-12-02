// Trial engine engine_t66.js from engine_t65.js: counters to the land grab, for the computer courts (f !== G.player).
// All off by default (the engine then plays as Version 37). CFG switches, so training can set them by cfg key=value:
//   kingWall W   a province next to a foreign king's army keeps a garrison against W times that army, at war or not
//                (a king who rides only into sure attacks finds none)
//   stabP P      Machiavelli: with no war on its borders, a court attacks a neighbour that is fighting someone else on
//                another border and has left at least stabOpen of border land open, with chance P a turn (the feared
//                leader is the favourite target)
//   refocusA A   courts make peace with each other once the power they fear (threatOf: hegemon, rise, nbr) alarms them
//                to A, not only once the hegemon is full (alarm 1)
//   joinChance J the chance a turn of joining the war on the feared power once the coalition can match it (was 0.35)
var fs = require('fs'), e = fs.readFileSync('aitest/engine_t65.js', 'utf8');
function qe(a, b) { var n = e.split(a).length - 1; if (n !== 1) throw new Error('engine match ' + n + ': ' + a.slice(0, 80)); e = e.replace(a, function () { return b; }); }
qe("campMen: 0, campHold: 1,", "campMen: 0, campHold: 1, kingWall: 0, stabP: 0, stabOpen: 3, refocusA: 0, joinChance: 0.35,");
qe("  function garrisonNeed(G, f, p) {\n    var P = G.factions[f].pers, t = threatAt(G, f, p);",
  "  function garrisonNeed(G, f, p) {\n    var P = G.factions[f].pers, t = threatAt(G, f, p);\n" +
  "    if (CFG.kingWall && f !== G.player) p.adj.forEach(function (j) { var q = G.provinces[j]; if (q.owner !== f && q.owner !== REBELS && q.u.lead && !allied(G, f, q.owner)) t = Math.max(t, provStrength(q) * CFG.kingWall); });");
qe("      var h = fullHegemon(G);\n      var refocus",
  "      var h = fullHegemon(G);\n      if (CFG.refocusA && f !== G.player) { var TR2 = threatOf(G, f); if (TR2.h && TR2.a >= CFG.refocusA) h = TR2.h; }\n      var refocus");
qe("G.rand() < 0.35 * TH.a)", "G.rand() < CFG.joinChance * TH.a)");
qe("    if (aiv(G, f, 'camp') && !fronts.length && G.turn >= gene(G, f, 'firstWarTurn')) {",
  "    if (CFG.stabP && f !== G.player && !fronts.length && G.turn >= gene(G, f, 'firstWarTurn')) {\n" +
  "      var stb = null, sv = 0, TS = threatOf(G, f);\n" +
  "      others.forEach(function (o) {\n" +
  "        if (atWar(G, f, o) || G.truces[pairKey(f, o)] || allied(G, f, o) || !borders(G, f, o)) return;\n" +
  "        if (!enemies(G, o).some(function (x) { return x !== f && borders(G, x, o); })) return;   // busy elsewhere\n" +
  "        var op = openLand(G, f, o); if (op < CFG.stabOpen) return;\n" +
  "        var v = op * (o === TS.h ? 1 + TS.a : 1); if (v > sv) { sv = v; stb = o; }\n" +
  "      });\n" +
  "      if (stb != null && G.rand() < CFG.stabP) { if (aiv(G, f, 'strike')) F.intent = { o: stb, since: G.turn, coalition: stb === TS.h }; else declareWar(G, f, stb, { coalition: stb === TS.h }); return; }\n" +
  "    }\n" +
  "    if (aiv(G, f, 'camp') && !fronts.length && G.turn >= gene(G, f, 'firstWarTurn')) {");
fs.writeFileSync('aitest/engine_t66.js', e);
console.log('engine_t66 built');
