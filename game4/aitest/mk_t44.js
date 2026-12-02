// Trial engine t44 (2026-11-29 night), from engine_t43. Off by default.
//   frontFlow: 1  a court's spare men that cannot reach its staging province through its own land march instead
//                 towards its nearest front (a province of its own next to a target it may attack);
//                 2  also men whose nearest front is more than 2 steps nearer than the staging province.
//   In the user's game at turn 40 Egypt kept 34 men in Tuscany and 14 in Cyrenaica, cut off from its staging province.
//   Computer courts only (the tested faction plays as before).
//   node aitest/mk_t44.js      (run in game4/)
var fs = require('fs'), h = fs.readFileSync('aitest/engine_t43.js', 'utf8');
function q(a, b) { var n = h.split(a).length - 1; if (n !== 1) throw new Error('match ' + n + ': ' + a.slice(0, 80)); h = h.replace(a, function () { return b; }); }
q("shareRf: 0, peaceAI: 1,", "shareRf: 0, peaceAI: 1, frontFlow: 0,");
q("    owned(G, f).filter(function (p) { return dist[p.i] > 0; })\n      .sort(function (a, b) { return dist[b.i] - dist[a.i]; })\n",
  "    if (CFG.frontFlow && !F.isPlayer) {\n" +
  "      var tg = {}; hostileTargets().forEach(function (j) { tg[j] = 1; });\n" +
  "      var d2 = {}, q2 = []; owned(G, f).forEach(function (p) { if (p.adj.some(function (j) { return tg[j]; })) { d2[p.i] = 0; q2.push(p.i); } });\n" +
  "      while (q2.length) { var i2 = q2.shift(); G.provinces[i2].adj.forEach(function (j) { if (G.provinces[j].owner === f && d2[j] == null) { d2[j] = d2[i2] + 1; q2.push(j); } }); }\n" +
  "      owned(G, f).forEach(function (p) { if (d2[p.i] > 0 && (dist[p.i] == null || (CFG.frontFlow >= 2 && d2[p.i] + 2 < dist[p.i]))) { dist[p.i] = d2[p.i] + 1000; } });\n" +
  "      owned(G, f).forEach(function (p) { if (dist[p.i] >= 1000) p.adj.forEach(function (j) { if (d2[j] === d2[p.i] - 1 && dist[j] == null) dist[j] = 1000 + d2[j]; }); });\n" +
  "      for (var key in d2) if (d2[key] === 0 && dist[key] == null) dist[key] = 1000;\n" +
  "    }\n" +
  "    owned(G, f).filter(function (p) { return dist[p.i] > 0 && dist[p.i] !== 1000; })\n      .sort(function (a, b) { return (dist[b.i] % 1000) - (dist[a.i] % 1000); })\n");
fs.writeFileSync('aitest/engine_t44.js', h);
console.log('engine_t44 built');
