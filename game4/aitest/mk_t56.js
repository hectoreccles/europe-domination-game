// t56 = t55 + aiPlague: computer courts value Poisoned wells by the enemy men it kills (their price), not a flat 35,
// times aiPlagueLead when the target is the power the court fears most (threatOf). Off (aiPlague 0) = t55 games.
var fs = require('fs'), e = fs.readFileSync('aitest/engine_t55.js', 'utf8');
function qe(a, b) { var n = e.split(a).length - 1; if (n !== 1) throw new Error('engine match ' + n + ': ' + a.slice(0, 80)); e = e.replace(a, function () { return b; }); }
qe("    aiRandPick: 0, locHeg: 0,", "    aiPlague: 0, aiPlagueLead: 1.5, aiRandPick: 0, locHeg: 0,");
qe("    if (c.type === 'ally') return borders(G, f, c.f) ? 45 : 30;",
  "    if (c.type === 'ally') return borders(G, f, c.f) ? 45 : 30;\n" +
  "    if (c.type === 'plague' && CFG.aiPlague && f !== G.player) { var pt = plagueTarget(G, f); if (!pt) return 0; var pu = copyArmy(pt.u); delete pu.lead; var pv = armyCost(G.factions[pt.owner], pu) * cardSize(G, f, c) * CFG.aiPlague; var TT = threatOf(G, f); return 20 + pv * (TT.h === pt.owner && TT.a > 0 ? CFG.aiPlagueLead : 1); }");
fs.writeFileSync('aitest/engine_t56.js', e);
console.log('t56 built');
