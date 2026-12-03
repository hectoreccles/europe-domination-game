// Sums a lad.sh run: wins and destroyed per bot skill, with a standard error.
var fs = require('fs'), dir = process.argv[2], out = {};
fs.readdirSync(dir).filter(function (f) { return /\.txt$/.test(f); }).forEach(function (f) {
  var k = f.split('.').slice(0, -2).join('.'), s = fs.readFileSync(dir + '/' + f, 'utf8'), m = s.match(/games (\d+): WINS ([\d.]+)%.*destroyed ([\d.]+)%/);
  if (!m) { console.log('no result in ' + f); return; }
  var o = out[k] = out[k] || { n: 0, w: 0, d: 0, cards: 0 }, g = +m[1];
  o.n += g; o.w += g * m[2] / 100; o.d += g * m[3] / 100;
  var c = s.match(/cards a game ([\d.]+)/); if (c) o.cards += g * c[1];
});
Object.keys(out).sort().reverse().forEach(function (k) { var o = out[k], p = o.w / o.n; console.log('skill ' + k + ': games ' + o.n + ' wins ' + (100 * p).toFixed(1) + '% ± ' + (100 * Math.sqrt(p * (1 - p) / o.n)).toFixed(1) + ', destroyed ' + (100 * o.d / o.n).toFixed(1) + '%, bot cards a game ' + (o.cards / o.n).toFixed(1)); });
