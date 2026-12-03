// Trial engine for court fighting (2026-11-27), from engine_v33.js. Adds HOOK.mil: for every real (not lookahead)
// aiMilitary call, each province of the player a court could strike: the court, the spare men it could send, the
// win chance, its threshold. Switches for trials are added below as CFG flags, all off by default.
//   node aitest/mk_t34.js      (run in game4/)
var fs = require('fs'), h = fs.readFileSync('engine_v33.js', 'utf8');
function q(a, b) { var n = h.split(a).length - 1; if (n !== 1) throw new Error('match ' + n + ': ' + a.slice(0, 80)); h = h.replace(a, function () { return b; }); }
q("        if (!men && leadAt == null) return;\n",
  "        if (round === 0 && HOOK.mil && !G.clone && t.owner === G.player) HOOK.mil(G, f, { t: j, men: men, wp: -1, thresh: thresh, lead: leadAt != null, empty: !men });\n" +
  "        if (!men && leadAt == null) return;\n");
q("        var tot = o0.tot, D = o0.D, wp = o0.wp;\n",
  "        var tot = o0.tot, D = o0.D, wp = o0.wp;\n" +
  "        if (round === 0 && HOOK.mil && !G.clone && t.owner === G.player) HOOK.mil(G, f, { t: j, men: men, wp: wp, thresh: thresh - (counter ? gene(G, f, 'counterOdds') : 0), lead: withLead != null, D: D, tot: tot, def: t.men });\n");
// idleSpend: gold beyond idleKeep turns of income goes on land (improvements paying back within idleHorizon times
// the usual horizon, in safe provinces), then troop quality, then men the hoard can pay for over idleTurns turns.
q("    spendIdle: 0,", "    idleSpend: 0,         // trial: idle gold on land, then quality, then men the hoard can keep for idleTurns\n    idleKeep: 1, idleHorizon: 2, idleTurns: 20,\n    spendIdle: 0,");
q("      raise(spot, aiMix(G, f, spot, 'attack'), Math.min(F.gold - reserve, room * manCost(F)), null);\n    }\n  }\n",
  "      raise(spot, aiMix(G, f, spot, 'attack'), Math.min(F.gold - reserve, room * manCost(F)), null);\n    }\n" +
  "    if (CFG.idleSpend) {\n" +
  "      var rv = revenue(G, f), sp = function () { return F.gold - reserve - CFG.idleKeep * rv; };\n" +
  "      for (var g2 = 0; g2 < 20 && sp() > 0; g2++) {\n" +
  "        var bb = null, bp = Infinity;\n" +
  "        mine.forEach(function (p) { if (p.level >= CFG.levelMax || threatAt(G, f, p) > holding(p) * wall(p)) return; var gn = p.wealth * 0.5 * keepRate * settled(p), pay = gn > 0 ? improveCost(p) / gn : Infinity; if (pay < bp) { bp = pay; bb = p; } });\n" +
  "        if (!bb || bp > horizon * CFG.idleHorizon || sp() < improveCost(bb)) break;\n" +
  "        if (!improve(G, f, bb.i)) break;\n" +
  "      }\n" +
  "      if (F.tech < CFG.techMax && sp() >= techCost(F)) upgradeTech(G, f);\n" +
  "      var s2 = sp();\n" +
  "      if (targets && s2 > manCost(F) * 2) {\n" +
  "        var room2 = Math.floor((rv * 0.9 + s2 / CFG.idleTurns) / CFG.upkeep - force(G, f));\n" +
  "        if (room2 > 1) {\n" +
  "          var spot2 = F.stage != null && G.provinces[F.stage].owner === f ? G.provinces[F.stage] : mine.slice().sort(function (a, b) { return threatAt(G, f, b) - threatAt(G, f, a); })[0];\n" +
  "          raise(spot2, aiMix(G, f, spot2, 'attack'), Math.min(s2, room2 * manCost(F)), null);\n" +
  "        }\n" +
  "      }\n" +
  "    }\n  }\n");
fs.writeFileSync('aitest/engine_t34.js', h);
console.log('engine_t34 built');
