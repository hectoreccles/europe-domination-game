// Picks each faction's brain for Cunning: its own trained brain where it beat the shared one on the validation
// seeds by more than one standard error, otherwise the shared brain. Writes brains_cunning.json.
//   node pick.js FROM
var fs = require('fs'), path = require('path');
var FROM = process.argv[2], shared = JSON.parse(fs.readFileSync(path.join(__dirname, 'brains_' + FROM + '.json'), 'utf8'));
var ALL = ['english', 'french', 'hre', 'italians', 'spanish', 'danes', 'polish', 'byzantines', 'turks', 'egyptians', 'almohads'];
var out = {}, rows = [];
ALL.forEach(function (f) {
  var dir = path.join(__dirname, 'runs', 'f_' + f), S = JSON.parse(fs.readFileSync(path.join(dir, 'state.json'), 'utf8'));
  var V = S.vresults, d = [];
  Object.keys(V).forEach(function (id) { if (id.indexOf('mean|') === 0) { var b = V['base|' + id.slice(5)]; if (b) d.push(V[id].score - b.score); } });
  var m = d.reduce(function (s, v) { return s + v; }, 0) / d.length;
  var sd = Math.sqrt(d.reduce(function (s, v) { return s + (v - m) * (v - m); }, 0) / (d.length - 1)), se = sd / Math.sqrt(d.length);
  var own = m > se;
  out[f] = own ? JSON.parse(fs.readFileSync(path.join(dir, 'brain.json'), 'utf8')) : shared;
  rows.push({ faction: f, gain: m, se: se, pick: own ? 'own' : 'shared', games: d.length });
});
fs.writeFileSync(path.join(__dirname, 'brains_cunning.json'), JSON.stringify(out, null, 1));
rows.forEach(function (r) { console.log((r.faction + '            ').slice(0, 12) + ' own brain ' + (r.gain >= 0 ? '+' : '') + (r.gain * 100).toFixed(1) + ' points (± ' + (r.se * 100).toFixed(1) + ') over ' + r.games + ' games: ' + r.pick); });
