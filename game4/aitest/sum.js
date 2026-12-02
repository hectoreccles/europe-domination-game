// Sums obs.js worker outputs: node aitest/sum.js DIR
var fs = require('fs'), d = process.argv[2], T = null;
fs.readdirSync(d).filter(function (f) { return /^w\d+\.json$/.test(f); }).forEach(function (f) {
  var o; try { o = JSON.parse(fs.readFileSync(d + '/' + f, 'utf8')); } catch (e) { console.log('bad', f, fs.readFileSync(d + '/' + f, 'utf8').slice(0, 300)); return; }
  if (!T) { T = o; T._n = 1; return; }
  T._n++; T.games += o.games;
  for (var k in o.played) T.played[k] = (T.played[k] || 0) + o.played[k];
  ['crusadeIdle', 'fortifyIdle', 'heldAvg', 'goldAvg'].forEach(function (k) { T[k] = (T[k] || 0) + (o[k] || 0); });
  ['unrest', 'raids'].forEach(function (k) { for (var x in o[k]) T[k][x] += o[k][x]; });
  T.plagueCard.n += o.plagueCard.n; ["plagueEventMen","famineMen","avgMen"].forEach(function (k) { T[k] = (T[k] || 0) + o[k]; });
});
['crusadeIdle', 'fortifyIdle', 'heldAvg', 'goldAvg'].forEach(function (k) { T[k] = +(T[k] / T._n).toFixed(2); });
var per = {}; for (var k in T.played) per[k] = +(T.played[k] / T.games).toFixed(1);
console.log(JSON.stringify({ games: T.games, perGame: per, crusadeIdle: T.crusadeIdle, fortifyIdle: T.fortifyIdle, heldAvg: T.heldAvg, goldAvg: T.goldAvg, unrest: T.unrest, raids: T.raids, plagueCard: T.plagueCard.n, plagueEventMenPerGame: Math.round(T.plagueEventMen / T._n), famineMenPerGame: Math.round(T.famineMen / T._n), avgMenOnMap: Math.round(T.avgMen / T._n) }, null, 1));
