// Summarises one recorded game (the turn chunks saved by ArtifactData list with out_dir).
//   node aitest/recsum.js <dir holding the t/*.json chunks>
var fs = require('fs'), path = require('path'), dir = process.argv[2];
var src = fs.readFileSync(path.join(__dirname, '..', 'data.js'), 'utf8');
var ids = []; src.replace(/\['([a-z]+)', '([^']+)', -?[\d.]+, -?[\d.]+, (\d+)\]/g, function (m, id, nm, w) { ids.push({ id: id, w: +w }); });
var T = [];
fs.readdirSync(dir).filter(function (f) { return /\.json$/.test(f); }).forEach(function (f) { T = T.concat(JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).turns); });
T.sort(function (a, b) { return a.t - b.t; });
function pid(i) { return ids[i] ? ids[i].id : i; }
console.log('turns recorded ' + T.length + ' (' + T[0].t + ' to ' + T[T.length - 1].t + ')');
console.log('\nturn provs income share ratio men gold tech cards held | wars | allies | hegemon alarm');
T.forEach(function (x) {
  var a = x.after; if (!a || (a.t % 5 && x !== T[T.length - 1])) return;
  console.log([a.t, a.provs, a.inc, (a.share * 100).toFixed(1) + '%', a.ratio, a.men, a.gold, a.tech, a.cards, a.held.join(' '), '|', a.wars.join(' '), '|', a.allies.join(' '), '|', a.heg || '-', a.alarm].join(' '));
});
// battles
var B = [];
T.forEach(function (x) { (x.reports || []).forEach(function (r) { r.t = x.t; B.push(r); }); });
console.log('\nbattles recorded ' + B.length);
var by = {};
B.forEach(function (r) {
  var k = r.type + (r.lead ? ' with king' : ' no king') + ' vs ' + (r.from === 'rebels' || r.from == null ? 'rebels' : 'courts');
  var o = by[k] = by[k] || { n: 0, won: 0, ch: 0, minCh: 1 }; o.n++; if (r.winner === (process.env.ME || 'italians')) o.won++; if (r.chance != null) { o.ch += r.chance; o.minCh = Math.min(o.minCh, r.chance); }
});
Object.keys(by).forEach(function (k) { var o = by[k]; console.log('  ' + k + ': ' + o.n + ', won ' + o.won + ', mean chance ' + (o.ch / o.n).toFixed(2) + ', lowest ' + o.minCh.toFixed(2)); });
console.log('\nbattles by 10 turns (king rode / all, won):');
for (var d = 0; d < 10; d++) {
  var s = B.filter(function (r) { return Math.floor(r.t / 10) === d; }); if (!s.length) continue;
  var foes = {}; s.forEach(function (r) { foes[r.from] = (foes[r.from] || 0) + 1; });
  console.log('  ' + d * 10 + '-' + (d * 10 + 9) + ': ' + s.filter(function (r) { return r.lead; }).length + ' / ' + s.length + ', won ' + s.filter(function (r) { return r.winner === (process.env.ME || 'italians'); }).length + '  vs ' + JSON.stringify(foes));
}
console.log('\nlosses:'); B.filter(function (r) { return r.winner !== (process.env.ME || 'italians'); }).forEach(function (r) { console.log('  t' + r.t + ' ' + r.type + ' ' + pid(r.where) + ' vs ' + r.from + ' chance ' + r.chance + (r.lead ? ' king' : '') + ' men ' + r.men); });
// acts
console.log('\ndiplomacy, cards, tech, development:');
T.forEach(function (x) {
  x.acts.concat(x.late || []).forEach(function (a) {
    var k = a[0];
    if (k === 'addMarch' || k === 'recruit' || k === 'addOrder' || k === 'removeOrder') return;
    console.log('  t' + x.t + ' ' + k + ' ' + a.slice(2).map(function (v) { return typeof v === 'object' ? JSON.stringify(v) : (k === 'improve' && typeof v === 'number' ? pid(v) : v); }).join(' '));
  });
});
// wars over time
console.log('\nwars changes:');
var prev = '';
T.forEach(function (x) { var w = x.after ? x.after.wars.slice().sort().join(' ') : ''; if (w !== prev) { console.log('  t' + x.t + ': ' + (w || 'peace')); prev = w; } });
var rec = 0; T.forEach(function (x) { x.acts.forEach(function (a) { if (a[0] === 'recruit') rec += a[4] || 0; }); });
console.log('\nmen recruited ' + rec);
