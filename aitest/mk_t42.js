// Trial engine t42 (2026-11-28) = t41 plus exports cloneState and predictOthers, so a sim player can foresee
// the courts' standard moves the way the computer courts foresee each other's. Plays the same games as t41.
//   node aitest/mk_t42.js      (run in game4/)
var fs = require('fs'), h = fs.readFileSync('aitest/engine_t41.js', 'utf8');
function q(a, b) { var n = h.split(a).length - 1; if (n !== 1) throw new Error('match ' + n + ': ' + a.slice(0, 80)); h = h.replace(a, function () { return b; }); }
q("    pairKey: pairKey, openLand: openLand, tacticMul: tacticMul,", "    pairKey: pairKey, openLand: openLand, tacticMul: tacticMul, cloneState: cloneState, predictOthers: predictOthers,");
fs.writeFileSync('aitest/engine_t42.js', h);
console.log('engine_t42 built');
