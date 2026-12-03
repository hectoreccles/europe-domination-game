// Sums a lad2.sh run: the bot's mean share score with its standard error, wins and destroyed.
var fs = require('fs'), dir = process.argv[2], n = 0, s = 0, s2 = 0, w = 0, d = 0;
fs.readdirSync(dir).filter(function (f) { return /\.txt$/.test(f); }).forEach(function (f) {
  var t = fs.readFileSync(dir + '/' + f, 'utf8'), m = t.match(/SCORE ([\d.e-]+) ([\d.e-]+) (\d+)/), r = t.match(/games (\d+): WINS ([\d.]+)%.*destroyed ([\d.]+)%/);
  if (!m || !r) { console.log('no result in ' + f + ': ' + t.slice(0, 200)); return; }
  n += +m[3]; s += +m[1]; s2 += +m[2]; w += r[1] * r[2] / 100; d += r[1] * r[3] / 100;
});
var mu = s / n, sd = Math.sqrt(Math.max(0, s2 / n - mu * mu));
console.log('games ' + n + ': bot score ' + (100 * mu).toFixed(2) + ' ± ' + (100 * sd / Math.sqrt(n)).toFixed(2) + ', wins ' + (100 * w / n).toFixed(1) + '%, destroyed ' + (100 * d / n).toFixed(1) + '%');
