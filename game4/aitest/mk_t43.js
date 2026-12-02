// Trial engine t43 (2026-11-28 night, after the user's English win of V35), from engine_t42. Off by default.
//   shareRf: 1   a court (not the player) counts an enemy army as help for only one of the provinces it could march
//                to: its reinforcement of a target is split over the enemy provinces next to it that the court can
//                reach. In the user's game one 40-man army made four empty provinces read as held (odds 0 to 70%).
//   peaceAI: M   between two computer courts at peace, each one's guard against the other is M times as large
//                (M < 1 frees men from quiet borders for the fronts; the courts kept 53% of their men there)
//   node aitest/mk_t43.js      (run in game4/)
var fs = require('fs'), h = fs.readFileSync('aitest/engine_t42.js', 'utf8');
function q(a, b) { var n = h.split(a).length - 1; if (n !== 1) throw new Error('match ' + n + ': ' + a.slice(0, 80)); h = h.replace(a, function () { return b; }); }
q("balStrike: 4, balHold: 0.5,", "balStrike: 4, balHold: 0.5, shareRf: 0, peaceAI: 1,");
q("      if (t.owner !== REBELS && q.owner === t.owner) reinf += provStrength(q) * gene(G, f, 'reinforceFear');",
  "      if (t.owner !== REBELS && q.owner === t.owner) reinf += provStrength(q) * gene(G, f, 'reinforceFear') * (CFG.shareRf && G.factions[f] && !G.factions[f].isPlayer ? 1 / Math.max(1, q.adj.filter(function (r) { var R = G.provinces[r]; return R.owner === t.owner && R.adj.some(function (s) { return G.provinces[s].owner === f; }); }).length) : 1);");
q("    if (q && q.men >= 8 && provStrength(q) > 1.8 * avgStrength(G, o)) w += 0.25;   // an army massing on the border\n    return Math.min(1, w);",
  "    if (q && q.men >= 8 && provStrength(q) > 1.8 * avgStrength(G, o)) w += 0.25;   // an army massing on the border\n    if (CFG.peaceAI !== 1 && !G.factions[f].isPlayer && !G.factions[o].isPlayer) w *= CFG.peaceAI;\n    return Math.min(1, w);");
fs.writeFileSync('aitest/engine_t43.js', h);
console.log('engine_t43 built');
