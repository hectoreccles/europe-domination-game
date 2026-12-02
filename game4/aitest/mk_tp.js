// Probe engine engine_tp.js (from engine.js) and driver diag14t.js (from diag14.js): what the computer courts pick
// when a tithe is on offer, and the tithe levels they hold by turn. Same games as the plain engine.
var fs = require('fs'), e = fs.readFileSync('engine.js', 'utf8'), d = fs.readFileSync('aitest/diag14.js', 'utf8');
function qe(a, b) { var n = e.split(a).length - 1; if (n !== 1) throw new Error('engine match ' + n + ': ' + a.slice(0, 80)); e = e.replace(a, function () { return b; }); }
qe("    var F = G.factions[f], left = offer.slice();\n    if (aiv(G, f, 'nocards'))",
   "    var F = G.factions[f], left = offer.slice();\n" +
   "    if (typeof TPROBE !== 'undefined' && !G.planner && !F.isPlayer) {\n" +
   "      var T = TPROBE, pk = aiPickCard(G, f, offer), hasT = offer.some(function (o) { return o.type === 'tithe'; });\n" +
   "      T.offers = (T.offers || 0) + 1;\n" +
   "      if (hasT) { T.n = (T.n || 0) + 1; var nm = pk ? pk.type : 'gold'; T.pick[nm] = (T.pick[nm] || 0) + 1;\n" +
   "        var tc = offer.filter(function (o) { return o.type === 'tithe'; })[0]; T.tw = (T.tw || 0) + cardWorth(G, f, tc); if (pk) T.pw = (T.pw || 0) + cardWorth(G, f, pk);\n" +
   "        if (mergeTarget(G, f, tc) == null && (F.held || []).length >= CFG.handMax) T.full = (T.full || 0) + 1; }\n" +
   "    }\n" +
   "    if (aiv(G, f, 'nocards'))");
fs.writeFileSync('aitest/engine_tp.js', e);
function qd(a, b) { var n = d.split(a).length - 1; if (n !== 1) throw new Error('driver match ' + n + ': ' + a.slice(0, 80)); d = d.replace(a, function () { return b; }); }
d = 'var TPROBE = { pick: {}, lv: {} };\n' + d;
qd("D.report(); print('SCORE '", "print('TPROBE ' + JSON.stringify(TPROBE));\nD.report(); print('SCORE '");
fs.writeFileSync('aitest/diag14t.js', d);
console.log('probe built');
d = fs.readFileSync('aitest/diag14t.js', 'utf8');
qd("      if (snaps[G.turn]) { var s = snaps[G.turn];",
   "      if (G.turn === 40 || G.turn === 80) G.order.forEach(function (x) { var X = G.factions[x]; if (!X.alive || X.external) return; var k = (x === f ? 'bot' : 'ai') + G.turn, L = TPROBE.lv[k] = TPROBE.lv[k] || { n: 0, lv: 0, g: 0, inc: 0, has: 0, four: 0 }; var lv = 0; (X.held || []).forEach(function (h) { if (h.type === 'tithe') lv += h.lv || 1; }); var inc = E.income(G, x); L.n++; L.lv += lv; L.g += E.CFG.cardTithe * Math.max(1, inc / E.CFG.cardScaleIncome) * lv; L.inc += inc; if (lv) L.has++; if (lv >= 4) L.four++; });\n" +
   "      if (snaps[G.turn]) { var s = snaps[G.turn];");
fs.writeFileSync('aitest/diag14t.js', d);
console.log('probe levels added');
