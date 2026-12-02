// diag14b = diag14 + NEED lines: for the computer courts, turns 30-100, province strength split into what garrisonNeed
// asks for and the excess, by kind of province (interior, war border, rebel-only border, border with the bot at
// peace, border with other courts at peace).
var fs = require('fs'), h = fs.readFileSync('aitest/diag14.js', 'utf8');
function q(a, b) { var n = h.split(a).length - 1; if (n !== 1) throw new Error('match ' + n + ': ' + a.slice(0, 80)); h = h.replace(a, function () { return b; }); }
q("      var sh = share(G, f); lastSh = sh;\n",
  "      if (G.turn >= 30 && G.turn <= 100) G.order.forEach(function (o) { var O = G.factions[o]; if (o === f || !O.alive) return; var N = agg.need = agg.need || {};\n" +
  "        E.owned(G, o).forEach(function (p) { var k = 'inner', fo = 0, wa = 0, re = 0, bo = 0, ai = 0; p.adj.forEach(function (j) { var w = G.provinces[j].owner; if (w === o) return; fo = 1; if (w === E.REBELS) re = 1; else if (E.atWar(G, o, w)) wa = 1; else if (w === f) bo = 1; else ai = 1; });\n" +
  "          if (fo) k = wa ? 'war' : ai ? 'aiPeace' : bo ? 'botPeace' : 'rebel'; var hd = E.holding(p), nd = E.ai.garrisonNeed(G, o, p), c = N[k] = N[k] || { h: 0, n: 0, x: 0, men: 0 }; c.h += hd; c.n += Math.min(hd, nd); c.x += Math.max(0, hd - nd); c.men += p.men; }); });\n" +
  "      var sh = share(G, f); lastSh = sh;\n");
q("D.report(); print('SCORE '",
  "if (agg.need) { var NT = 0; Object.keys(agg.need).forEach(function (k) { NT += agg.need[k].men; }); Object.keys(agg.need).forEach(function (k) { var c = agg.need[k]; print('  NEED ' + k + ': men ' + Math.round(100 * c.men / NT) + '% of court men, strength held for need ' + Math.round(100 * c.n / c.h) + '%, excess ' + Math.round(100 * c.x / c.h) + '%'); }); }\n" +
  "D.report(); print('SCORE '");
fs.writeFileSync('aitest/diag14b.js', h); console.log('diag14b built');
// FRONT: courts at war with the bot: their men on provinces next to the bot, next to other enemies, and elsewhere.
h = fs.readFileSync('aitest/diag14b.js', 'utf8');
q("      var sh = share(G, f); lastSh = sh;\n",
  "      if (G.turn >= 30 && G.turn <= 100) G.order.forEach(function (o) { var O = G.factions[o]; if (o === f || !O.alive || !E.atWar(G, o, f) || !E.borders(G, o, f)) return; var R = agg.front = agg.front || { n: 0, bot: 0, oth: 0, rest: 0, otherWar: 0 }; R.n++; if (E.enemies(G, o).length > 1) R.otherWar++;\n" +
  "        E.owned(G, o).forEach(function (p) { var b = p.adj.some(function (j) { return G.provinces[j].owner === f; }), e = p.adj.some(function (j) { var w = G.provinces[j].owner; return w !== f && w !== o && w !== E.REBELS && E.atWar(G, o, w); }); if (b) R.bot += p.men; else if (e) R.oth += p.men; else R.rest += p.men; }); });\n" +
  "      var sh = share(G, f); lastSh = sh;\n");
q("D.report(); print('SCORE '",
  "if (agg.front) { var R = agg.front, M = R.bot + R.oth + R.rest; print('  FRONT court-turns at war with the bot and bordering it ' + R.n + ' (also at war elsewhere ' + Math.round(100 * R.otherWar / R.n) + '%): men ' + (M / R.n).toFixed(0) + ', facing the bot ' + Math.round(100 * R.bot / M) + '%, facing other enemies ' + Math.round(100 * R.oth / M) + '%, elsewhere ' + Math.round(100 * R.rest / M) + '%'); }\n" +
  "D.report(); print('SCORE '");
fs.writeFileSync('aitest/diag14b.js', h); console.log('diag14b front added');
