// Trial engine for the "unite" switch (2026-11-27), from engine_v32.js. CFG.unite = 1:
//   - a court joins the war on the leader when every court that borders the leader or already fights it, not its
//     allies, could together match balanceJoin of its strength (today: only those already at war, plus itself)
//   - a court at war with the leader refuses peace while that same potential coalition is over half its strength
//   - at full alarm a court drops an alliance with the leader at once (today: 0.2 x alarm a turn)
// Off (unite 0), the engine plays exactly as engine_v32.js.
//   node aitest/mk_t33.js      (run in game4/)
var fs = require('fs'), h = fs.readFileSync('engine_v32.js', 'utf8');
function q(a, b) { var n = h.split(a).length - 1; if (n !== 1) throw new Error('match ' + n + ': ' + a.slice(0, 80)); h = h.replace(a, function () { return b; }); }
q("    balanceJoin: 0.7,", "    unite: 0,             // trial: courts reckon the coalition that could form, not only the one already at war\n    balanceJoin: 0.7,");
q("  function coalitionAgainst(G, o, extra) {",
  "  // Every court that borders o or is at war with it, not its allies: the coalition that could form.\n" +
  "  function potentialAgainst(G, o) {\n" +
  "    var s = 0;\n" +
  "    G.order.forEach(function (x) { if (x !== o && G.factions[x].alive && !allied(G, x, o) && (atWar(G, x, o) || borders(G, x, o))) s += factionStrength(G, x); });\n" +
  "    return s;\n" +
  "  }\n" +
  "  function coalitionAgainst(G, o, extra) {");
q("    if (fh === a && coalitionAgainst(G, a) > 0.5 * factionStrength(G, a)) return false;",
  "    if (fh === a && (CFG.unite ? potentialAgainst(G, a) : coalitionAgainst(G, a)) > 0.5 * factionStrength(G, a)) return false;");
q("      else if (TH.h && o === TH.h && G.rand() < 0.2 * TH.a) breakAlliance(G, f, o);",
  "      else if (TH.h && o === TH.h && G.rand() < (CFG.unite && TH.a >= 1 ? 1 : 0.2 * TH.a)) breakAlliance(G, f, o);");
q("      var c = coalitionAgainst(G, h, f);\n      if (c > factionStrength(G, h) * CFG.balanceJoin",
  "      var c = CFG.unite ? potentialAgainst(G, h) : coalitionAgainst(G, h, f);\n      if (c > factionStrength(G, h) * CFG.balanceJoin");
fs.writeFileSync('aitest/engine_t33.js', h);
console.log('engine_t33 built');
