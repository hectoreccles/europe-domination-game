// Averages the GOLD lines (computer courts' treasuries) of a run directory.
var fs = require('fs'), dir = process.argv[2], n = 0, s = [0, 0, 0, 0, 0, 0];
fs.readdirSync(dir).filter(function (f) { return /\.txt$/.test(f); }).forEach(function (f) {
  var m = fs.readFileSync(dir + '/' + f, 'utf8').match(/GOLD courts: mean gold ([\d.]+), ([\d.]+) turns of income, over 3 turns (\d+)%, lost to hoarding ([\d.]+) a turn, men (\d+), tech ([\d.]+)/);
  if (!m) return; n++; for (var i = 0; i < 6; i++) s[i] += +m[i + 1];
});
if (n) console.log('  courts: gold ' + (s[0] / n).toFixed(0) + ' (' + (s[1] / n).toFixed(2) + ' turns of income), over 3 turns ' + (s[2] / n).toFixed(0) + '%, lost to hoarding ' + (s[3] / n).toFixed(1) + ' a turn, men ' + (s[4] / n).toFixed(0) + ', tech ' + (s[5] / n).toFixed(2));
