// node aitest/absum.js FILE: mean paired difference in share, with its standard error, and deaths
var fs = require('fs'), L = fs.readFileSync(process.argv[2], 'utf8').split('\n').filter(function (l) { return l[0] === '{'; }).map(JSON.parse);
var bad = fs.readFileSync(process.argv[2], 'utf8').split('\n').filter(function (l) { return l && l[0] !== '{'; });
if (bad.length) console.log('non-json lines:', bad.slice(0, 3));
var d = L.map(function (o) { return o.up - o.base; }), n = d.length, m = d.reduce(function (a, b) { return a + b; }, 0) / n;
var sd = Math.sqrt(d.reduce(function (a, b) { return a + (b - m) * (b - m); }, 0) / (n - 1));
var mb = L.reduce(function (a, o) { return a + o.base; }, 0) / n;
console.log('games', n, 'base share', (mb * 100).toFixed(2) + '%', 'change', (m * 100).toFixed(2), '±', (sd / Math.sqrt(n) * 100).toFixed(2), 'points',
  '| destroyed base', L.filter(function (o) { return o.bdead; }).length, 'upgraded', L.filter(function (o) { return o.udead; }).length);
