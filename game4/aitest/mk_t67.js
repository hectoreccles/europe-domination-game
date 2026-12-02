// Trial engine engine_t67.js from engine_t66.js: the opportunist, for the computer courts (f !== G.player). Off by default.
//   grabP P     a court at peace with a neighbour whose border land it can take at good odds (openLand at least
//               grabOpen, in wealth + level) goes to war on it with chance P a turn, whatever the realms' overall
//               strength, unless the neighbour is more than grabMax times as strong (the feared leader counts double)
// The user's V37 game (aitest/replay_stab.js): the HRE could take 2-3 English provinces at 85%+ almost every turn from
// turn 6 to 45 while at peace, and never did, because a court only declares war on a realm weaker than its own.
var fs = require('fs'), e = fs.readFileSync('aitest/engine_t66.js', 'utf8');
function qe(a, b) { var n = e.split(a).length - 1; if (n !== 1) throw new Error('engine match ' + n + ': ' + a.slice(0, 80)); e = e.replace(a, function () { return b; }); }
qe("refocusA: 0, joinChance: 0.35,", "refocusA: 0, joinChance: 0.35, grabP: 0, grabOpen: 4, grabMax: 3,");
qe("    if (CFG.stabP && f !== G.player && !fronts.length && G.turn >= gene(G, f, 'firstWarTurn')) {",
  "    if (CFG.grabP && f !== G.player && G.turn >= gene(G, f, 'firstWarTurn')) {\n" +
  "      var gb = null, gv = 0, TG = threatOf(G, f);\n" +
  "      others.forEach(function (o) {\n" +
  "        if (atWar(G, f, o) || G.truces[pairKey(f, o)] || allied(G, f, o) || !borders(G, f, o)) return;\n" +
  "        if (factionStrength(G, o) + 1 > CFG.grabMax * myS) return;\n" +
  "        var op = openLand(G, f, o); if (op < CFG.grabOpen) return;\n" +
  "        var v = op * (o === TG.h ? 2 : 1); if (v > gv) { gv = v; gb = o; }\n" +
  "      });\n" +
  "      if (gb != null && G.rand() < CFG.grabP) { if (aiv(G, f, 'strike')) F.intent = { o: gb, since: G.turn, coalition: gb === TG.h }; else declareWar(G, f, gb, { coalition: gb === TG.h }); return; }\n" +
  "    }\n" +
  "    if (CFG.stabP && f !== G.player && !fronts.length && G.turn >= gene(G, f, 'firstWarTurn')) {");
fs.writeFileSync('aitest/engine_t67.js', e);
console.log('engine_t67 built');
