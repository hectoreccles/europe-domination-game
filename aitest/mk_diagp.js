// Builds aitest/diagp.js from diag5.js (2026-11-28): where the courts keep their men and what cards they hold.
// Each turn 30-100, for every court (and the bot, apart): men in provinces with no foreign neighbour (interior), men in
// provinces next to a power it is at war with (war border), men elsewhere (peace or rebel border); held tithes' gold a
// turn against revenue; cards won. Prints POS lines.
var fs = require('fs'), h = fs.readFileSync('aitest/diag5.js', 'utf8');
function q(a, b) { var n = h.split(a).length - 1; if (n !== 1) throw new Error('match ' + n + ': ' + a.slice(0, 80)); h = h.replace(a, function () { return b; }); }
q("      var sh = share(G, f); lastSh = sh;\n",
  "      if (G.turn >= 30 && G.turn <= 100) G.order.forEach(function (o) { var O = G.factions[o]; if (!O.alive) return; var k = o === f ? 'bot' : 'ai', P = agg['pos' + k] = agg['pos' + k] || { n: 0, inn: 0, war: 0, oth: 0, ti: 0, rv: 0, won: 0, held: 0, cnt: 0, kingWar: 0 };\n" +
  "        P.n++; E.owned(G, o).forEach(function (p) { var fo = false, wa = false; p.adj.forEach(function (j) { var w = G.provinces[j].owner; if (w === o) return; fo = true; if (w !== E.REBELS && E.atWar(G, o, w)) wa = true; }); if (!fo) P.inn += p.men; else if (wa) P.war += p.men; else P.oth += p.men; });\n" +
  "        (O.held || []).forEach(function (c) { P.cnt++; if (c.type === 'tithe') P.ti += E.cardSize(G, o, c); }); P.rv += E.revenue(G, o); P.won += (O.hand || []).length; });\n" +
  "      var sh = share(G, f); lastSh = sh;\n");
q("D.report(); print('SCORE '",
  "['bot', 'ai'].forEach(function (k) { var P = agg['pos' + k]; if (!P) return; var m = P.inn + P.war + P.oth; print('  POS ' + k + ' court-turns ' + P.n + ': men ' + (m / P.n).toFixed(0) + ', interior ' + pc(P.inn / m) + ', war border ' + pc(P.war / m) + ', other border ' + pc(P.oth / m) + ' | tithe gold ' + (P.ti / P.n).toFixed(1) + ' a turn = ' + pc(P.ti / P.rv) + ' of revenue, cards held ' + (P.cnt / P.n).toFixed(1) + ', played or won ' + (P.won / P.n).toFixed(1)); });\n" +
  "D.report(); print('SCORE '");
fs.writeFileSync('aitest/diagp.js', h);
console.log('diagp built');
