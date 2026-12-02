// Builds aitest/diag10.js from diag9.js: the king's own rules for the planner stand-in (2026-11-28).
//   pKMin     the king attacks only with at least this many men beside him
//   pKMargin  and only at odds this far above the threshold
//   pKFull    his attack takes every free man beside the target, not the least force
//   pKSafe    when he is not attacking, he ends the turn where the courts' predicted attacks (foresight) would
//             beat the men with him at no more than these odds; otherwise he rides to the safest province next door
//   node aitest/mk_diag10.js      (run in game4/, after mk_diag9.js)
var fs = require('fs'), h = fs.readFileSync('aitest/diag9.js', 'utf8');
function q(a, b) { var n = h.split(a).length - 1; if (n !== 1) throw new Error('match ' + n + ': ' + a.slice(0, 80)); h = h.replace(a, function () { return b; }); }
q("pSub: 0, pOther: 1 };", "pSub: 0, pOther: 1, pKMin: 6, pKMargin: 0.02, pKFull: 1, pKSafe: 0.1, pKPeace: 0.5 };");
// Predicted attacks on our own provinces.
q("function pPredict(G, f) {\n  var C = E.cloneState(G); C.planner = f; E.predictOthers(C, f); OTHER = {};",
  "var ATKU = {};\nfunction pPredict(G, f) {\n  var C = E.cloneState(G); C.planner = f; E.predictOthers(C, f); OTHER = {}; ATKU = {};");
q("    if (from.owner === f || o.f === f) return;\n",
  "    if (from.owner === f || o.f === f) return;\n    if (to.owner === f) { var A = ATKU[o.to] = ATKU[o.to] || { u: {}, m: 0, qm: 0 }; E.addArmy(A.u, o.u); A.m += E.total(u); A.qm += E.total(u) * from.q; return; }\n");
// The king's attack rules.
q("  var full = at(1);\n  if (full.wp < thr) return null;\n",
  "  var full = at(1);\n" +
  "  if (kAt != null && (men < B.pKMin || full.wp < thr + B.pKMargin)) { kAt = null; if (!men) return null; full = at(1); }\n" +
  "  if (full.wp < thr) return null;\n" +
  "  if (kAt != null && B.pKFull) return { t: j, o: full, king: kAt };\n");
// The king's safety at the end of the turn.
q("function planTurn(G, f, st) {",
  "function pRisk(G, f, i) {\n" +
  "  var A0 = ATKU[i], A = { u: A0 ? E.copyArmy(A0.u) : {}, m: A0 ? A0.m : 0, qm: A0 ? A0.qm : 0 }, p = G.provinces[i];\n" +
  "  // Any court next door may strike without warning (a planned strike is hidden from the foresight): its men count x pKPeace, at war x 1.\n" +
  "  if (B.pKPeace > 0) p.adj.forEach(function (j) { var r = G.provinces[j], o = r.owner; if (o === f || o === E.REBELS || E.allied(G, f, o) || !r.men) return; var w = E.atWar(G, f, o) ? 1 : B.pKPeace, n = Math.round(r.men * w); if (n < 1) return; var d = E.drawArmy(E.copyArmy(r.u), n); delete d.lead; E.addArmy(A.u, d); A.m += n; A.qm += n * r.q; });\n" +
  "  if (!A.m) return 0;\n" +
  "  var u = E.subArmy(E.copyArmy(p.u), E.reservedArmy(G, i));\n" +
  "  G.orders.forEach(function (o) { if (o.f === f && o.to === i) E.addArmy(u, o.u); });\n" +
  "  u.lead = 1;\n" +
  "  return E.winProb(E.attackStrength(A.u, A.qm / A.m, u, null), E.defendStrength(u, p.q, A.u, null) * pWall(p));\n" +
  "}\n" +
  "function pKingSafe(G, f) {\n" +
  "  if (!PRED) return;\n" +
  "  var la = E.leaderAt(G, f); if (la == null) return;\n" +
  "  var ko = null; G.orders.forEach(function (o) { if (o.f === f && o.from === la && o.u.lead) ko = o; });\n" +
  "  if (ko && G.provinces[ko.to].owner !== f) return;   // he is attacking\n" +
  "  var at = ko ? ko.to : la;\n" +
  "  if (pRisk(G, f, at) <= B.pKSafe) return;\n" +
  "  if (ko) { delete ko.u.lead; ko.men = E.total(ko.u); if (!ko.men) E.removeOrder(G, ko); }\n" +
  "  var best = la, br = pRisk(G, f, la);\n" +
  "  G.provinces[la].adj.forEach(function (j) { if (G.provinces[j].owner !== f) return; var r = pRisk(G, f, j); if (r < br - 0.01) { br = r; best = j; } });\n" +
  "  agg.kMoves = (agg.kMoves || 0) + 1;\n" +
  "  if (best !== la) E.addOrder(G, f, la, best, { lead: 1 });\n" +
  "}\n" +
  "function planTurn(G, f, st) {");
q("planMilitary(G, f, st);\n}\n", "planMilitary(G, f, st); if (B.pKSafe < 1) pKingSafe(G, f);\n}\n");
fs.writeFileSync('aitest/diag10.js', h);
console.log('diag10 built');
