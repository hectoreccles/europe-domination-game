// Builds aitest/diag13.js from diag12.js (2026-11-28): pShown 1 judges the odds floor as the player sees it.
//   An attack without the king needs tOdds1 / tOdds2 on the odds the game shows (against the garrison there now,
//   no foresight, no margin); the king's own attacks still need them on the strict, foreseen odds.
//   node aitest/mk_diag13.js      (run in game4/, after mk_diag12.js)
var fs = require('fs'), h = fs.readFileSync('aitest/diag12.js', 'utf8');
function q(a, b) { var n = h.split(a).length - 1; if (n !== 1) throw new Error('match ' + n + ': ' + a.slice(0, 80)); h = h.replace(a, function () { return b; }); }
q("pKArmy: 1, pDef: 0 };", "pKArmy: 1, pDef: 0, pShown: 0 };");
q("function pOdds(G, f, t, u, q) {\n  var other = PRED && OTHER[t.i] ? OTHER[t.i] * B.pOther : 0;\n  if (PRED && PRED[t.i]) {",
  "function pOdds(G, f, t, u, q, shown) {\n" +
  "  if (shown) { var a0 = E.assaultOdds(G, u, q, t, f); return { wp: a0.chance, S: a0.strength, D: a0.defence }; }\n" +
  "  var other = PRED && OTHER[t.i] ? OTHER[t.i] * B.pOther : 0;\n  if (PRED && PRED[t.i]) {");
q("    var o = m ? pOdds(G, f, t, u, qq / m) : { wp: 0 };", "    var o = m ? pOdds(G, f, t, u, qq / m, B.pShown && kAt == null) : { wp: 0 };");
fs.writeFileSync('aitest/diag13.js', h);
console.log('diag13 built');
