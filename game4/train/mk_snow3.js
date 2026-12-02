// Builds train/snow3.js from train/snow2.js: the courts' brain plus the counter-strategy settings of engine_t66
// (kingWall, stabP, refocusA, joinChance, rise / nbr / balance thresholds, cGang), trained together against the campaign bot.
// The counter settings are CFG keys, passed in each job's cfg; the courts alone act on them. Run: node train/mk_snow3.js
var fs = require('fs'), s = fs.readFileSync('train/snow2.js', 'utf8');
function r(a, b) { if (s.split(a).length !== 2) throw new Error('match ' + a.slice(0, 60)); s = s.replace(a, function () { return b; }); }
r("// snow2 (2026-11-30)", "// snow3 (2026-12-01): snow2 plus the counter settings of engine_t66 (CFG genes, CG below).\n// snow2 (2026-11-30)");
r("C = { gens: 10, pop: 8, elite: 3, seeds: 12, sigma: 0.12, sigmaMin: 0.03, workers: 14, engine: 'aitest/engine_t65.js', seedBase: 300000 }",
  "C = { gens: 10, pop: 12, elite: 4, seeds: 8, sigma: 0.12, sigmaMin: 0.03, workers: 14, engine: 'aitest/engine_t66.js', seedBase: 300000 }");
// CFG genes: range and the value the live game plays (off for the new counters).
r("var KEYS = Object.keys(GENES);",
  "var CG = { kingWall: [0, 2, 0], stabP: [0, 1, 0], stabOpen: [1, 8, 3], refocusA: [0.3, 3, 2.5], joinChance: [0.1, 1, 0.35], cGang: [0, 1, 0],\n" +
  "  riseLow: [0.05, 0.2, 0.12], riseHigh: [0.12, 0.4, 0.22], nbGrow: [2, 7, 4], nbLow: [0.5, 2.5, 1.5], balanceJoin: [0.3, 1.2, 0.7], balStrike: [1, 10, 4] };\n" +
  "var BKEYS = Object.keys(GENES); Object.keys(CG).forEach(function (k) { GENES[k] = CG[k].slice(0, 2); });\n" +
  "var KEYS = Object.keys(GENES);");
r("mean: KEYS.map(function (k) { return toUnit(k, TR[k]); })", "mean: KEYS.map(function (k) { return toUnit(k, k in CG ? CG[k][2] : TR[k]); })");
r("function aig(x) { return KEYS.map(function (k, i) { return k + ':' + toVal(k, x[i]); }).join('+'); }",
  "function aig(x) { return BKEYS.map(function (k) { return k + ':' + toVal(k, x[KEYS.indexOf(k)]); }).join('+') + Object.keys(CG).map(function (k) { return ',' + k + '=' + toVal(k, x[KEYS.indexOf(k)]); }).join(''); }");
fs.writeFileSync('train/snow3.js', s);
console.log('snow3 built');
