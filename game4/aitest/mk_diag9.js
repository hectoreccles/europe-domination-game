// Builds aitest/diag9.js from diag8.js: pSim 1 gives the planner foresight. Before it attacks, it plays the
// courts' standard moves on a copy of the game (engine predictOthers, as the computer courts do in their own
// lookahead) and judges each attack against the garrison expected after their marches: men marching in are
// added, men marching out taken away. pRf then counts only as a margin on the owner's men next door.
// Needs engine_t42 (exports cloneState, predictOthers).
//   node aitest/mk_diag9.js      (run in game4/, after mk_diag8.js)
var fs = require('fs'), h = fs.readFileSync('aitest/diag8.js', 'utf8');
function q(a, b) { var n = h.split(a).length - 1; if (n !== 1) throw new Error('match ' + n + ': ' + a.slice(0, 80)); h = h.replace(a, function () { return b; }); }
q("pDbg: 0 };", "pDbg: 0, pSim: 0, pSub: 0, pOther: 1 };");
q("function pOdds(G, f, t, u, q) {\n  var a = E.assaultOdds(G, u, q, t, f), reinf = 0;",
  "var PRED = null, OTHER = {};\n" +
  "// The garrisons expected once the courts' predicted marches are in, by province (only where they change);\n" +
  "// men marching out are taken away only with pSub. OTHER: the strength of other courts' predicted attacks on a province.\n" +
  "function pPredict(G, f) {\n" +
  "  var C = E.cloneState(G); C.planner = f; E.predictOthers(C, f); OTHER = {};\n" +
  "  var P = {};\n" +
  "  C.orders.forEach(function (o) {\n" +
  "    var from = G.provinces[o.from], to = G.provinces[o.to], u = E.copyArmy(o.u); delete u.lead;\n" +
  "    if (from.owner === f || o.f === f) return;\n" +
  "    if (B.pSub) { P[o.from] = P[o.from] || E.copyArmy(from.u); E.subArmy(P[o.from], u); if (o.u.lead) delete P[o.from].lead; }\n" +
  "    if (to.owner === o.f) { P[o.to] = P[o.to] || E.copyArmy(to.u); E.addArmy(P[o.to], u); if (o.u.lead) P[o.to].lead = 1; }\n" +
  "    else if (to.owner !== f) OTHER[o.to] = (OTHER[o.to] || 0) + E.attackStrength(o.u, from.q, to.u, null);\n" +
  "  });\n" +
  "  return P;\n" +
  "}\n" +
  "function pOdds(G, f, t, u, q) {\n" +
  "  var other = PRED && OTHER[t.i] ? OTHER[t.i] * B.pOther : 0;\n" +
  "  if (PRED && PRED[t.i]) { var t2 = Object.create(t); t2.u = PRED[t.i]; t = t2; }\n" +
  "  var a = E.assaultOdds(G, u, q, t, f), reinf = 0;");
q("  var D = a.defence + B.pRf * reinf * pWall(t);\n", "  var D = a.defence + B.pRf * reinf * pWall(t) + other;\n");
q("  E.owned(G, f).forEach(function (p) { need[p.i] = pNeed(G, f, p); });\n  var intent",
  "  E.owned(G, f).forEach(function (p) { need[p.i] = pNeed(G, f, p); });\n  PRED = B.pSim ? pPredict(G, f) : null;\n  var intent");
fs.writeFileSync('aitest/diag9.js', h);
console.log('diag9 built');
// pDbg 2: a line for every king's attack and every battle the king loses.
h = fs.readFileSync('aitest/diag9.js', 'utf8');
q("    if (best.king != null) { E.addOrder(G, f, best.king, best.t, { lead: 1 }); kingT = best.t; }\n",
  "    if (best.king != null) { E.addOrder(G, f, best.king, best.t, { lead: 1 }); kingT = best.t; if (B.pDbg === 2) { var tt = G.provinces[best.t]; print('K T' + G.turn + ' ' + f + ' -> ' + tt.name + ' (' + tt.owner + ') men there ' + tt.men + ' predicted ' + (PRED && PRED[tt.i] ? E.total(PRED[tt.i]) : '-') + ' sending ' + best.o.men + ' wp ' + best.o.wp.toFixed(2) + ' S ' + best.o.S.toFixed(1) + ' D ' + best.o.D.toFixed(1)); } }\n");
q("if (who === f) { agg.lfights++;", "if (who === f && B.pDbg === 2) print('  LOST T' + G2.turn + ' ' + role + ' p ' + p.toFixed(2) + ' got away ' + got + ' ' + JSON.stringify((G2.reports || []).slice(-1).map(function (r) { return r.text; })));\n    if (who === f) { agg.lfights++;");
fs.writeFileSync('aitest/diag9.js', h);
console.log('diag9 debug added');
