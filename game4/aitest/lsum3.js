// Sums a lad5.sh run: bot score ± se, wins, mean winning turn, destroyed, cards and leader attacks a game.
var fs = require('fs'), dir = process.argv[2], n = 0, s = 0, s2 = 0, w = 0, wt = 0, d = 0, c = 0, la = 0, cn = 0;
fs.readdirSync(dir).filter(function (f) { return /\.txt$/.test(f); }).forEach(function (f) {
  var t = fs.readFileSync(dir + '/' + f, 'utf8'), m = t.match(/SCORE ([\d.e-]+) ([\d.e-]+) (\d+)/), r = t.match(/games (\d+): WINS ([\d.]+)%(?: at turn (\d+))?.*destroyed ([\d.]+)%.*leader attacks ([\d.]+) a game/);
  if (!m || !r) { console.log('no result in ' + f + ': ' + t.slice(0, 300)); return; }
  var g = +r[1], wins = g * r[2] / 100; n += +m[3]; s += +m[1]; s2 += +m[2]; w += wins; if (r[3]) wt += wins * r[3]; d += g * r[4] / 100; la += g * r[5];
  var cc = t.match(/cards a game ([\d.]+)/); if (cc) { c += g * cc[1]; cn += g; }
});
var mu = s / n, sd = Math.sqrt(Math.max(0, s2 / n - mu * mu));
console.log('games ' + n + ': bot score ' + (100 * mu).toFixed(2) + ' ± ' + (100 * sd / Math.sqrt(n)).toFixed(2) + ', wins ' + (100 * w / n).toFixed(1) + '%' + (w ? ' at turn ' + Math.round(wt / w) : '') + ', destroyed ' + (100 * d / n).toFixed(1) + '%, cards ' + (cn ? (c / cn).toFixed(1) : '-') + ', leader attacks ' + (la / n).toFixed(1));
