// Instrumented copy of engine_t39 for diagnosis only: aiMilitary on the real game records, for each target,
// why it was or was not attacked, in G._why[court + '|' + province]: hold (the plan chosen attacks nothing),
// keep (men next door, but none spare above their garrison need), nomen, odds (below the attack odds),
// plan (a plan, not chosen), hit.
var fs = require('fs'), h = fs.readFileSync('aitest/engine_t39.js', 'utf8');
function q(a, b) { var n = h.split(a).length - 1; if (n !== 1) throw new Error('match ' + n + ': ' + a.slice(0, 80)); h = h.replace(a, function () { return b; }); }
q("    var chosen = {}, attacked = [], TM = threatOf(G, f);\n",
  "    var chosen = {}, attacked = [], TM = threatOf(G, f), WHY = !G.clone ? (G._why = G._why || {}) : null;\n" +
  "    if (WHY && opts.noAttack) hostileTargets().forEach(function (j) { WHY[f + '|' + j] = 'hold'; });\n");
q("        if (!men && leadAt == null) return;\n",
  "        if (!men && leadAt == null) { if (WHY && round === 0) { var fr = 0; t.adj.forEach(function (k) { if (G.provinces[k].owner === f) { var u0 = orderableArmy(G, k); delete u0.lead; fr += total(u0); } }); WHY[f + '|' + j] = fr ? 'keep' : 'nomen'; } return; }\n");
q("        if (wp < thresh - (counter ? gene(G, f, 'counterOdds') : 0) - (FT0 && t.owner === FT0 ? CFG.fOdds : 0)) return;\n",
  "        if (wp < thresh - (counter ? gene(G, f, 'counterOdds') : 0) - (FT0 && t.owner === FT0 ? CFG.fOdds : 0)) { if (WHY && round === 0) WHY[f + '|' + j] = 'odds:' + wp.toFixed(2) + ':' + thresh.toFixed(2); return; }\n" +
  "        if (WHY && round === 0) WHY[f + '|' + j] = 'plan';\n");
q("      chosen[pl.t] = true; attacked.push(pl.t);\n",
  "      chosen[pl.t] = true; attacked.push(pl.t); if (WHY) { WHY[f + '|' + pl.t] = 'hit'; (G._pred = G._pred || {})[f + '|' + pl.t] = { wp: winProb(pl.tot * frac, pl.D), raw: winProb(pl.tot * frac, defendStrength(G.provinces[pl.t].u, G.provinces[pl.t].q, null, boostOf(G, G.provinces[pl.t].owner)) * wall(G.provinces[pl.t])) }; }\n");
fs.writeFileSync('aitest/engine_t39i.js', h);
console.log('engine_t39i built');
