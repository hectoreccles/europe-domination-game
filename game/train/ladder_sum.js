// Sums the ladder.sh results: win rate and destroyed rate per level and skill, and per faction.
var fs = require('fs'), path = require('path'), dir = path.resolve(process.argv[2]);
var T = {}, F = {};
fs.readdirSync(dir).filter(function (n) { return /\.txt$/.test(n); }).forEach(function (n) {
  var p = n.replace('.txt', '').split('_'), lv = p[0], sk = p[1], f = p[2], s = fs.readFileSync(path.join(dir, n), 'utf8');
  var m = s.match(/games (\d+): WINS (\d+)%(?: at turn (\d+))?, destroyed (\d+)%/); if (!m) return;
  var k = lv + ' ' + sk, n2 = +m[1], w = +m[2] / 100 * n2, t = m[3] ? +m[3] * w : 0, d = +m[4] / 100 * n2;
  T[k] = T[k] || { n: 0, w: 0, t: 0, d: 0 }; T[k].n += n2; T[k].w += w; T[k].t += t; T[k].d += d;
  F[f] = F[f] || {}; F[f][k] = Math.round(+m[2]);
});
Object.keys(T).sort().forEach(function (k) { var x = T[k]; console.log((k + '            ').slice(0, 14) + ' wins ' + (x.w / x.n * 100).toFixed(0) + '%' + (x.w ? ' at turn ' + Math.round(x.t / x.w) : '') + ', destroyed ' + (x.d / x.n * 100).toFixed(0) + '% of ' + x.n); });
var ks = Object.keys(T).sort(); console.log('faction       ' + ks.join(' | '));
Object.keys(F).forEach(function (f) { console.log((f + '            ').slice(0, 12) + '  ' + ks.map(function (k) { return (F[f][k] != null ? F[f][k] + '%' : '-'); }).join(' | ')); });
