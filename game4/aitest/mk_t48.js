// Trial engine t48 (2026-11-29), from engine_t47. Off by default.
//   cardRev: 1   a computer court (not the player) counts its tithes and open pilgrim roads as revenue when it
//                spends (aiSpend): the army it wants, what income can keep, troop quality and idle gold.
//                Before, aiSpend used revenue() alone, which leaves card gold out, so tithe gold piled up.
//   node aitest/mk_t48.js      (run in game4/)
var fs = require('fs'), h = fs.readFileSync('aitest/engine_t47.js', 'utf8');
function q(a, b) { var n = h.split(a).length - 1; if (n !== 1) throw new Error('match ' + n + ': ' + a.slice(0, 80)); h = h.replace(a, function () { return b; }); }
q("cardPlan: 0, cardPlanEarly: 20,", "cardRev: 0, cardPlan: 0, cardPlanEarly: 20,");
q("  function aiSpend(G, f) {\n    var F = G.factions[f], P = F.pers;\n",
  "  // Gold a turn from held tithes and open pilgrim roads.\n" +
  "  function cardIncome(G, f) {\n" +
  "    var F = G.factions[f], g = 0;\n" +
  "    (F.held || []).forEach(function (x) { if (x.type === 'tithe') g += cardSize(G, f, x); });\n" +
  "    (F.hand || []).forEach(function (x) { if (x.type === 'pilgrim' && x.left > 0) g += cardSize(G, f, x); });\n" +
  "    return g;\n" +
  "  }\n" +
  "  function spendRevenue(G, f) { return revenue(G, f) + (CFG.cardRev && !G.factions[f].isPlayer ? cardIncome(G, f) : 0); }\n" +
  "  function aiSpend(G, f) {\n    var revenue = spendRevenue;\n    var F = G.factions[f], P = F.pers;\n");
fs.writeFileSync('aitest/engine_t48.js', h);
console.log('engine_t48 built');
