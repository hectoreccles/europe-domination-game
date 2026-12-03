// Builds train/snow4.js from train/snow3.js: only the 12 counter settings are trained (the courts keep today's Vigilant
// brain), with more games per candidate for a steadier score. Run: node train/mk_snow4.js
var fs = require('fs'), s = fs.readFileSync('train/snow3.js', 'utf8');
function r(a, b) { if (s.split(a).length !== 2) throw new Error('match ' + a.slice(0, 60)); s = s.replace(a, function () { return b; }); }
r("// snow3 (2026-12-01)", "// snow4 (2026-12-01): snow3 with the brain fixed, only the counter settings (CG) trained.\n// snow3 (2026-12-01)");
r("C = { gens: 10, pop: 12, elite: 4, seeds: 8,", "C = { gens: 8, pop: 8, elite: 3, seeds: 16,");
r("seedBase: 300000 }", "seedBase: 400000 }");
r("var KEYS = Object.keys(GENES);", "BKEYS = []; var KEYS = Object.keys(CG);");
fs.writeFileSync('train/snow4.js', s);
console.log('snow4 built');
