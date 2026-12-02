// Sums the DIAGJSON lines of a lad5.sh run.
var fs = require('fs'), dir = process.argv[2], S = {};
fs.readdirSync(dir).filter(function (f) { return /\.txt$/.test(f); }).forEach(function (f) {
  var m = fs.readFileSync(dir + '/' + f, 'utf8').match(/DIAGJSON (.*)/);
  if (!m) return;
  var o = JSON.parse(m[1]); for (var k in o) S[k] = (S[k] || 0) + o[k];
});
function pc(a, b) { return b ? (100 * (a || 0) / b).toFixed(1) + '%' : '-'; }
console.log('open at war hit ' + pc(S.openWarHit, S.openWar) + ' of ' + S.openWar + ' | open at peace hit ' + pc(S.openPeaceHit, S.openPeace) + ' of ' + S.openPeace);
console.log('wars on bot: plain ' + (S.kPlain || 0) + ', coalition ' + (S.kCoal || 0) + ', ally ' + (S.kAlly || 0) + ', schism ' + (S.kSchism || 0) + '; with no attack that turn ' + pc(S.declIdle, S.decl) + ', first attack after ' + (S.firstHitN ? (S.firstHitLag / S.firstHitN).toFixed(1) : '-') + ' turns');
console.log('lost to bot ' + S.lost + ': richest ' + pc(S.lostTop, S.lost) + ', top 3 ' + pc(S.lostTop3, S.lost) + ', bigger army elsewhere ' + pc(S.lostBigElse, S.lost) + ', nearly empty ' + pc(S.lostEmptyish, S.lost) + ' | per game ' + (S.lost / (S.turns / 150)).toFixed(1));
console.log('biggest army share at war ' + pc(S.stackShare, S.stackN));
