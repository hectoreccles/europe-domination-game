// Builds aitest/diag14.js from diag13.js (2026-11-28, after the user's English win of V35):
//   POS lines as in diagp (where every court keeps its men, tithe gold, cards held and won), for the bot and the courts
//   pCards 1: the tested faction takes cards as the user does: Church tithes first, then the Royal charter, then the
//             computer's own choice (a full hand drops its least worth card for them)
//   node aitest/mk_diag14.js      (run in game4/, after mk_diag13.js)
var fs = require('fs'), h = fs.readFileSync('aitest/diag13.js', 'utf8');
function q(a, b) { var n = h.split(a).length - 1; if (n !== 1) throw new Error('match ' + n + ': ' + a.slice(0, 80)); h = h.replace(a, function () { return b; }); }
q("pDef: 0, pShown: 0 };", "pDef: 0, pShown: 0, pCards: 0 };");
q("    E.aiTakeCard(G, f, o, w);\n",
  "    var pick = null; if (B.pCards) ['tithe', 'charter'].forEach(function (ty) { if (pick) return; o.forEach(function (c) { if (!pick && c.type === ty && (E.mergeTarget(G, f, c) != null || (G.factions[f].held || []).length < E.CFG.handMax || (G.factions[f].held || []).some(function (x) { return x.type !== 'tithe' && x.type !== 'charter'; }))) pick = c; }); });\n" +
  "    if (pick) { var F0 = G.factions[f]; F0.held = F0.held || []; if (E.mergeTarget(G, f, pick) == null && F0.held.length >= E.CFG.handMax) { var di = null, dw = Infinity; F0.held.forEach(function (x, i) { if (x.type === 'tithe' || x.type === 'charter') return; var v = E.cardLv(x); if (v < dw) { dw = v; di = i; } }); F0.held.splice(di, 1); } E.aiTakeCard(G, f, [pick], w); agg.uPick = (agg.uPick || 0) + 1; }\n" +
  "    else E.aiTakeCard(G, f, o, w);\n");
q("      var sh = share(G, f); lastSh = sh;\n",
  "      if (G.turn >= 30 && G.turn <= 100) G.order.forEach(function (o) { var O = G.factions[o]; if (!O.alive) return; var k = o === f ? 'bot' : 'ai', P = agg['pos' + k] = agg['pos' + k] || { n: 0, inn: 0, war: 0, oth: 0, ti: 0, rv: 0, won: 0, held: 0, cnt: 0 };\n" +
  "        P.n++; E.owned(G, o).forEach(function (p) { var fo = false, wa = false; p.adj.forEach(function (j) { var w = G.provinces[j].owner; if (w === o) return; fo = true; if (w !== E.REBELS && E.atWar(G, o, w)) wa = true; }); if (!fo) P.inn += p.men; else if (wa) P.war += p.men; else P.oth += p.men; });\n" +
  "        (O.held || []).forEach(function (c) { P.cnt++; if (c.type === 'tithe') P.ti += E.cardSize(G, o, c); }); P.rv += E.revenue(G, o); P.won += (O.hand || []).length; });\n" +
  "      var sh = share(G, f); lastSh = sh;\n");
q("D.report(); print('SCORE '",
  "function pc2(x) { return Math.round(x * 100) + '%'; }\n['bot', 'ai'].forEach(function (k) { var P = agg['pos' + k]; if (!P) return; var m = P.inn + P.war + P.oth; print('  POS ' + k + ' court-turns ' + P.n + ': men ' + (m / P.n).toFixed(0) + ', interior ' + pc2(P.inn / m) + ', war border ' + pc2(P.war / m) + ', other border ' + pc2(P.oth / m) + ' | tithe gold ' + (P.ti / P.n).toFixed(1) + ' a turn = ' + pc2(P.ti / P.rv) + ' of revenue, cards held ' + (P.cnt / P.n).toFixed(1) + ', played or won ' + (P.won / P.n).toFixed(1)); });\n" +
  "D.report(); print('SCORE '");
fs.writeFileSync('aitest/diag14.js', h);
console.log('diag14 built');
