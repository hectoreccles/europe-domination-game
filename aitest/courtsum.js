// node aitest/courtsum.js TDIR [every]: the computer courts each N turns from a game record (after.courts):
// provinces, men, gold, who they are at war with (P = the player), relation to the player.
var fs = require('fs'), dir = process.argv[2], every = +(process.argv[3] || 5), T = [];
fs.readdirSync(dir).filter(function (n) { return /\.json$/.test(n); }).forEach(function (n) { JSON.parse(fs.readFileSync(dir + '/' + n, 'utf8')).turns.forEach(function (x) { if (x && x.after) T.push(x.after); }); });
T.sort(function (a, b) { return a.t - b.t; });
var me = null;
var sw = { english: 'Eng', french: 'Fra', hre: 'HRE', italians: 'Ita', spanish: 'Spa', danes: 'Dan', polish: 'Pol', byzantines: 'Byz', turks: 'Tur', egyptians: 'Egy', almohads: 'Alm' };
T.forEach(function (a) {
  if (a.t % every) return;
  var line = 't' + a.t + ' you ' + a.provs + 'p ' + a.men + 'm share ' + Math.round(a.share * 100) + '% wars ' + a.wars.map(function (w) { return sw[w] || w; }).join(',') + ' | ';
  line += Object.keys(a.courts).map(function (c) { var v = a.courts[c]; var wars = (v[4] || '').split(' ').filter(Boolean).map(function (w) { return w === 'french' ? 'P' : sw[w] || w; }).join(','); return sw[c] + ' ' + v[0] + 'p ' + v[2] + 'm ' + v[3] + 'g [' + wars + '] r' + v[5] + (v[6] ? ' i:' + (sw[v[6]] || v[6]) : ''); }).join('; ');
  console.log(line);
});
