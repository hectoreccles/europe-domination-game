// Sums GPROBE lines: node aitest/gsum2.js DIR. Share of court men by where they stand, at war and at peace, and the idle share.
var fs = require('fs'), dir = process.argv[2], T = {}, W = {};
fs.readdirSync(dir).filter(function (n) { return /\.txt$/.test(n); }).forEach(function (n) {
  fs.readFileSync(dir + '/' + n, 'utf8').split('\n').forEach(function (l) {
    if (l.indexOf('GPROBE ') === 0) { var o = JSON.parse(l.slice(7)); for (var k in o) { if (typeof o[k] === 'number') T[k] = (T[k] || 0) + o[k]; else { var A = T[k] = T[k] || { men: 0, idle: 0, n: 0 }; A.men += o[k].men; A.idle += o[k].idle; A.n += o[k].n; } } }
    if (l.indexOf('WPROBE ') === 0) { var w = JSON.parse(l.slice(7)).ai; for (var k2 in w) W[k2] = (W[k2] || 0) + w[k2]; }
  });
});
var names = { interior: 'Interior', front: 'War border', q_you: 'Quiet border, guard set by the bot', q_ally: 'Quiet border, by an ally', q_mass: 'Quiet border, by a massing army', q_rel: 'Quiet border, by bad relations', q_rival: 'Quiet border, by the balance rival', q_peace: 'Quiet border, by a plain neighbour', q_none: 'Quiet border, no threat (rebels only)' };
['W', 'P'].forEach(function (tag) {
  var tot = 0; Object.keys(names).forEach(function (k) { if (T[k + tag]) tot += T[k + tag].men; });
  console.log('\n' + (tag === 'W' ? 'Courts at war' : 'Courts at peace') + ': ' + (T['turns' + tag] || 0) + ' court-turns, men ' + (tot / (T['turns' + tag] || 1)).toFixed(0) + ' a court, no target ' + Math.round(100 * (T['nofocus' + tag] || 0) / (T['turns' + tag] || 1)) + '%');
  console.log('| Where | Share of men | Of them over the guard needed |\n|---|---|---|');
  Object.keys(names).forEach(function (k) { var A = T[k + tag]; if (!A) return; console.log('| ' + names[k] + ' | ' + Math.round(100 * A.men / tot) + '% | ' + Math.round(100 * A.idle / Math.max(1, A.men)) + '% |'); });
});
if (W.lostProv) console.log('\nCourt provinces lost to the bot: ' + Math.round(100 * (W.lostToBot || 0) / W.lostProv) + '% of ' + W.lostProv);
