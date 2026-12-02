// Trial engine (2026-11-27), from aitest/engine_t34.js. Adds idleChest to the idleSpend switch: a court spends its
// idle gold only while Europe's leader (G.hegemon at alarm 1 or more) is at war with it, or borders it at alarm
// idleAlarm or more; then the extra men go to its province most threatened by the leader. Off, the same as t34.
//   node aitest/mk_t35.js      (run in game4/, after mk_t34.js)
var fs = require('fs'), h = fs.readFileSync('aitest/engine_t34.js', 'utf8');
function q(a, b) { var n = h.split(a).length - 1; if (n !== 1) throw new Error('match ' + n + ': ' + a.slice(0, 80)); h = h.replace(a, function () { return b; }); }
q("    idleKeep: 1, idleHorizon: 2, idleTurns: 20,\n",
  "    idleKeep: 1, idleHorizon: 2, idleTurns: 20,\n    idleChest: 0, idleAlarm: 2,  // trial: spend only when the leader is at war with the court, or borders it at this alarm\n");
q("    if (CFG.idleSpend) {\n      var rv = revenue(G, f),",
  "    var chH = CFG.idleChest ? fullHegemon(G) : null, chOn = chH && chH !== f && (atWar(G, f, chH) || (alarm(G) >= CFG.idleAlarm && borders(G, f, chH)));\n" +
  "    if (CFG.idleSpend && (!CFG.idleChest || chOn)) {\n      var rv = revenue(G, f),");
q("      if (targets && s2 > manCost(F) * 2) {",
  "      if ((targets || chOn) && s2 > manCost(F) * 2) {");
q("          var spot2 = F.stage != null",
  "          var front2 = chOn ? mine.filter(function (p) { return p.adj.some(function (j) { return G.provinces[j].owner === chH; }); }) : [];\n" +
  "          var spot2 = front2.length ? front2.sort(function (a, b) { return threatAt(G, f, b) - threatAt(G, f, a); })[0] : F.stage != null");
fs.writeFileSync('aitest/engine_t35.js', h);
console.log('engine_t35 built');
