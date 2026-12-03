// Builds aitest/diag11.js from diag10.js (2026-11-28): fixes found in the r46 traces.
//   pAlly     0: accept alliances only from courts that do not border us (an ally next door is a war we cannot choose)
//   pIdle     after this many turns with no war and no planned strike, the war test loosens: tWr and tBusy x pIdleCut a
//             time (never under 1 and 0.7), and from twice that many turns a bordering ally may be chosen too
//             (the alliance is dissolved first)
//   pKArmy    when the king must leave a risky province, his army comes with him (its marches out are cancelled),
//             and the risk of each place he may go counts those men
//   node aitest/mk_diag11.js      (run in game4/, after mk_diag10.js)
var fs = require('fs'), h = fs.readFileSync('aitest/diag10.js', 'utf8');
function q(a, b) { var n = h.split(a).length - 1; if (n !== 1) throw new Error('match ' + n + ': ' + a.slice(0, 80)); h = h.replace(a, function () { return b; }); }
q("pKSafe: 0.1, pKPeace: 0.5 };", "pKSafe: 0.1, pKPeace: 0.5, pAlly: 0, pIdle: 6, pIdleCut: 0.8, pKArmy: 1 };");
// Alliances.
q("    if (p.type === 'alliance' && B.tAlly) E.formAlliance(G, f, p.from);",
  "    if (p.type === 'alliance' && B.tAlly && (B.pAlly || !E.borders(G, f, p.from))) E.formAlliance(G, f, p.from);");
// Idle turns loosen the war test.
q("  if (G.turn < B.tFirst) return;\n  var best = null, bs = 0;\n",
  "  if (G.turn < B.tFirst) return;\n" +
  "  st.idle = (st.idle || 0) + 1;\n" +
  "  var cut = Math.pow(B.pIdleCut, Math.floor(st.idle / B.pIdle)), wr = Math.max(1, B.tWr * cut), wb = Math.max(0.7, B.tBusy * cut), allyOk = st.idle >= 2 * B.pIdle;\n" +
  "  var best = null, bs = 0;\n");
q("!E.borders(G, f, o) || E.allied(G, f, o) || G.truces[E.pairKey(f, o)]) return;\n    var busy = busyN(G, o, f), r = myS * (1 + 0.6 * busy) / strength(G, o);\n    if (r < (busy ? B.tBusy : B.tWr)) return;",
  "!E.borders(G, f, o) || (E.allied(G, f, o) && !allyOk) || G.truces[E.pairKey(f, o)]) return;\n    var busy = busyN(G, o, f), r = myS * (1 + 0.6 * busy) / strength(G, o);\n    if (r < (busy ? wb : wr)) return;");
q("  if (best && bs >= B.tMinV) { F.intent = { o: best, since: G.turn, coalition: false };",
  "  if (best && bs >= B.tMinV) { if (E.allied(G, f, best)) { E.breakAlliance(G, f, best); agg.pBreak = (agg.pBreak || 0) + 1; } st.idle = 0; F.intent = { o: best, since: G.turn, coalition: false };");
// A war on, or a strike planned: not idle.
q("  if (fronts.length || (F.intent && G.turn - F.intent.since <= E.CFG.aiIntentTurns && G.factions[F.intent.o].alive)) return;\n",
  "  if (fronts.length || (F.intent && G.turn - F.intent.since <= E.CFG.aiIntentTurns && G.factions[F.intent.o].alive)) { st.idle = 0; return; }\n");
// The king's army goes with him.
q("function pRisk(G, f, i) {", "function pRisk(G, f, i, ex) {");
q("  G.orders.forEach(function (o) { if (o.f === f && o.to === i) E.addArmy(u, o.u); });\n  u.lead = 1;\n",
  "  G.orders.forEach(function (o) { if (o.f === f && o.to === i) E.addArmy(u, o.u); });\n  if (ex) E.addArmy(u, ex);\n  u.lead = 1;\n");
q("  if (ko) { delete ko.u.lead; ko.men = E.total(ko.u); if (!ko.men) E.removeOrder(G, ko); }\n  var best = la, br = pRisk(G, f, la);\n  G.provinces[la].adj.forEach(function (j) { if (G.provinces[j].owner !== f) return; var r = pRisk(G, f, j); if (r < br - 0.01) { br = r; best = j; } });\n  agg.kMoves = (agg.kMoves || 0) + 1;\n  if (best !== la) E.addOrder(G, f, la, best, { lead: 1 });\n",
  "  if (ko) { delete ko.u.lead; ko.men = E.total(ko.u); if (!ko.men) E.removeOrder(G, ko); }\n" +
  "  var esc = {};\n" +
  "  if (B.pKArmy) {\n" +
  "    G.orders.slice().forEach(function (o) { if (o.f === f && o.from === la && G.provinces[o.to].owner === f) E.removeOrder(G, o); });\n" +
  "    esc = E.orderableArmy(G, la); delete esc.lead;\n" +
  "  }\n" +
  "  var best = la, br = pRisk(G, f, la);\n" +
  "  G.provinces[la].adj.forEach(function (j) { if (G.provinces[j].owner !== f) return; var r = pRisk(G, f, j, esc); if (r < br - 0.01) { br = r; best = j; } });\n" +
  "  agg.kMoves = (agg.kMoves || 0) + 1;\n" +
  "  if (best !== la) { var go = E.copyArmy(esc); go.lead = 1; E.addOrder(G, f, la, best, go); }\n");
q("print('  KING lost '", "print('  IDLE alliances dissolved for a war ' + ((agg.pBreak || 0) / agg.n).toFixed(2) + ' a game, king moved for safety ' + ((agg.kMoves || 0) / agg.n).toFixed(1) + ' times a game');\nprint('  KING lost '");
fs.writeFileSync('aitest/diag11.js', h);
console.log('diag11 built');
