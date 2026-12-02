// Builds aitest/diag12.js from diag11.js (2026-11-28): the planner holds what it takes.
//   pDef      where the foresight sees a court attacking one of our provinces, the garrison kept there is raised so that
//             attack would win at no more than these odds, and men are brought in from quiet provinces next door
//             before any attack is planned; a province that cannot be made safe that way is left as it is
//   node aitest/mk_diag12.js      (run in game4/, after mk_diag11.js)
var fs = require('fs'), h = fs.readFileSync('aitest/diag11.js', 'utf8');
function q(a, b) { var n = h.split(a).length - 1; if (n !== 1) throw new Error('match ' + n + ': ' + a.slice(0, 80)); h = h.replace(a, function () { return b; }); }
q("pIdleCut: 0.8, pKArmy: 1 };", "pIdleCut: 0.8, pKArmy: 1, pDef: 0 };");
q("  PRED = B.pSim ? pPredict(G, f) : null;\n",
  "  PRED = B.pSim ? pPredict(G, f) : null;\n  if (B.pDef > 0 && PRED) pDefend(G, f, need);\n");
q("function planMilitary(G, f, st) {",
  "// The defence the garrison of p needs so an attack of strength S wins at no more than pDef.\n" +
  "function pNeedVs(p, S) { var lo = 0, hi = S * 4 + 1; for (var k = 0; k < 30; k++) { var mid = (lo + hi) / 2; if (E.winProb(S, mid) > B.pDef) lo = mid; else hi = mid; } return hi / pWall(p); }\n" +
  "function pDefend(G, f, need) {\n" +
  "  var list = [];\n" +
  "  Object.keys(ATKU).forEach(function (k) {\n" +
  "    var i = +k, p = G.provinces[i], A = ATKU[i]; if (p.owner !== f || !A.m) return;\n" +
  "    var nd = pNeedVs(p, E.attackStrength(A.u, A.qm / A.m, p.u, null)); if (nd <= need[i]) return;\n" +
  "    list.push({ p: p, nd: nd, w: p.wealth + p.level });\n" +
  "  });\n" +
  "  list.sort(function (a, b) { return b.w - a.w; });\n" +
  "  list.forEach(function (x) {\n" +
  "    var p = x.p, have = E.holding(p), gap = x.nd - have, givers = [], can = 0;\n" +
  "    if (gap <= 0) { need[p.i] = Math.max(need[p.i], x.nd); return; }\n" +
  "    p.adj.forEach(function (j) { var r = G.provinces[j]; if (r.owner !== f || ATKU[j]) return; var u = pSpare(G, f, r, need[j] || 0); var s = E.defendStrength(u, p.q, null); if (s > 0) { givers.push({ j: j, u: u }); can += s; } });\n" +
  "    if (can < gap) return;   // cannot be held: leave it\n" +
  "    need[p.i] = Math.max(need[p.i], x.nd);\n" +
  "    givers.forEach(function (g) {\n" +
  "      if (gap <= 0) return;\n" +
  "      var send = {}, qm = E.qualityMult(p.q);\n" +
  "      PKINDS.slice().reverse().forEach(function (k) { var n = g.u[k] || 0; while (n > 0 && gap > 0) { send[k] = (send[k] || 0) + 1; n--; gap -= E.UNITS[k].def * qm; } });\n" +
  "      if (E.total(send)) { E.addOrder(G, f, g.j, p.i, send); agg.pDefMen = (agg.pDefMen || 0) + E.total(send); }\n" +
  "    });\n" +
  "    agg.pDefN = (agg.pDefN || 0) + 1;\n" +
  "  });\n" +
  "}\n" +
  "function planMilitary(G, f, st) {");
q("print('  IDLE alliances dissolved", "print('  DEF provinces reinforced ' + ((agg.pDefN || 0) / agg.n).toFixed(1) + ' times a game with ' + ((agg.pDefMen || 0) / agg.n).toFixed(0) + ' men');\nprint('  IDLE alliances dissolved");
fs.writeFileSync('aitest/diag12.js', h);
console.log('diag12 built');
