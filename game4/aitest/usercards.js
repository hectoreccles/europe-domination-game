// The user's cards from recorded games: node aitest/usercards.js DIR... (each a game's t/ folder)
// Prints cards by turn 40 and 70, and the share of each card type taken when offered.
var fs = require('fs'), path = require('path'), seen = {}, P = {}, O = {}, tot = 0;
process.argv.slice(2).forEach(function (dir) {
  var id = path.basename(path.dirname(dir)); if (seen[id]) return; seen[id] = 1;
  var turns = [];
  fs.readdirSync(dir).filter(function (n) { return /^\d.*\.json$/.test(n); }).forEach(function (n) { turns = turns.concat(JSON.parse(fs.readFileSync(dir + '/' + n)).turns || []); });
  turns.sort(function (a, b) { return a.t - b.t; });
  var c = {}, off = 0, pk = 0, last = turns.length ? turns[turns.length - 1].t : 0;
  turns.forEach(function (x) {
    if (x.after && x.after.cards != null) { if (x.t <= 40) c[40] = x.after.cards; if (x.t <= 70) c[70] = x.after.cards; c.end = x.after.cards; }
    var o = null;
    (x.acts || []).forEach(function (a) {
      if (a[0] === '~offer') o = a[1];
      else if (a[0] === 'pickCard' && o) { var k = o[a[1]].split(':')[0]; P[k] = (P[k] || 0) + 1; o.forEach(function (y) { var t = y.split(':')[0]; O[t] = (O[t] || 0) + 1; }); tot++; pk++; o = null; }
      else if (a[0] === 'skipOffer' && o) { P._skip = (P._skip || 0) + 1; o = null; }
    });
  });
  console.log(id + ': last turn ' + last + ', cards by 40 ' + c[40] + ', by 70 ' + (last >= 70 ? c[70] : '-') + ', at end ' + c.end + ', picks logged ' + pk);
});
if (tot) console.log('picks: ' + Object.keys(O).sort(function (a, b) { return (P[b] || 0) - (P[a] || 0); }).map(function (k) { return k + ' ' + Math.round(100 * (P[k] || 0) / tot) + '% (taken ' + Math.round(100 * (P[k] || 0) / O[k]) + '% of offers)'; }).join(', ') + (P._skip ? ', skipped ' + P._skip : ''));
