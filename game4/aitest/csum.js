// Sums the CPROBE lines of a run folder: node aitest/csum.js DIR
var fs = require('fs'), dir = process.argv[2], T = null;
function add(a, b) { for (var k in b) { if (typeof b[k] === 'object') { a[k] = a[k] || {}; add(a[k], b[k]); } else a[k] = (a[k] || 0) + b[k]; } }
fs.readdirSync(dir).filter(function (n) { return /\.txt$/.test(n); }).forEach(function (n) {
  fs.readFileSync(dir + '/' + n, 'utf8').split('\n').forEach(function (l) { if (l.indexOf('CPROBE ') === 0) { var o = JSON.parse(l.slice(7)); if (!T) T = {}; add(T, o); } });
});
var S = T, g = S.games, cpc = S.courts / g;
console.log('games ' + g + ', reaching turn 70 with the bot alive ' + S.g70);
console.log('| Cards won | Bot | Mean court | Top court |\n|---|---|---|---|');
console.log('| By turn 40 | ' + (S.bot40 / g).toFixed(1) + ' | ' + (S.ai40 / S.courts).toFixed(1) + ' | ' + (S.max40 / g).toFixed(1) + ' |');
console.log('| By turn 70 | ' + (S.bot70 / S.g70).toFixed(1) + ' | ' + (S.ai70 / (S.g70 * cpc)).toFixed(1) + ' | ' + (S.max70 / S.g70).toFixed(1) + ' |');
console.log('| From rebels by turn 40 | ' + (S.botReb40 / g).toFixed(1) + ' | ' + (S.aiReb40 / S.courts).toFixed(1) + ' | |');
console.log('| Tithe levels held at turn 40 | ' + (S.ti40.bot / S.ti40.n).toFixed(2) + ' | ' + (S.ti40.ai / S.ti40.na).toFixed(2) + ' | ' + (S.ti40.top / S.ti40.n).toFixed(2) + ' |');
console.log('Court cards won against the bot by turn 70, per game: ' + (S.aiOnBot70 / S.g70).toFixed(1));
['bot', 'ai'].forEach(function (k) {
  var P = S.picks[k], O = S.offered[k], tot = 0; for (var x in P) tot += P[x];
  var rows = Object.keys(O).sort(function (a, b) { return (P[b] || 0) - (P[a] || 0); }).map(function (x) { return x + ' ' + Math.round(100 * (P[x] || 0) / tot) + '% (taken ' + Math.round(100 * (P[x] || 0) / O[x]) + '% of offers)'; });
  console.log(k + ' picks: ' + rows.join(', '));
});
