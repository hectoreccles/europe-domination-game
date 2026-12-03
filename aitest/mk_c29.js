// Candidate for Version 29 from engine.js: the trial switches of mk_t29.js, with rise, hunt and nbr joining the
// Version 24 upgrades for every court whose style is not Feudal, and the trained garrisons raised (garrisonBase
// 0.739 to 1.25 in every trained brain, so Cunning and the Varied styles built on it; Feudal keeps the defaults).
//   node aitest/mk_c29.js OUT [garrisonBase]
var fs = require('fs'), cp = require('child_process');
var OUT = process.argv[2], GB = process.argv[3] || '1.25';
cp.execFileSync(process.execPath, ['aitest/mk_t29.js', 'engine.js', OUT]);
var s = fs.readFileSync(OUT, 'utf8');
function r(a, b) { var n = s.split(a).length - 1; if (n !== 1) throw new Error('match ' + n + ': ' + a.slice(0, 80)); s = s.replace(a, function () { return b; }); }
r('var SMART = {"strike":1,"opp":1,"guard2":1,"mass":1,"cardv2":1};', 'var SMART = {"strike":1,"opp":1,"guard2":1,"mass":1,"cardv2":1,"rise":1,"hunt":1,"nbr":1};');
var n = s.split('"garrisonBase":0.739').length - 1; if (n !== 11) throw new Error('garrisonBase ' + n);
s = s.split('"garrisonBase":0.739').join('"garrisonBase":' + GB);
fs.writeFileSync(OUT, s);
console.log('wrote ' + OUT + ' with garrisonBase ' + GB);
