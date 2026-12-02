// From DIAGJSON lines: courts destroyed by the bot and by others, and rebel provinces the bot took, per game.
var fs = require('fs');
process.argv.slice(2).forEach(function (dir) {
  var S = {}, g = 0;
  fs.readdirSync(dir).filter(function (f) { return /\.txt$/.test(f); }).forEach(function (f) {
    var t = fs.readFileSync(dir + '/' + f, 'utf8'), m = t.match(/DIAGJSON (.*)/), n = t.match(/games (\d+):/);
    if (!m || !n) return; g += +n[1]; var j = JSON.parse(m[1]); for (var k in j) S[k] = (S[k] || 0) + j[k];
  });
  function pg(k) { return ((S[k] || 0) / g).toFixed(2); }
  [50, 100].forEach(function (t) { var n = S["n" + t]; if (n) console.log("  turn " + t + ": bot cards " + (S["bc" + t] / n).toFixed(1) + ", court cards " + (S["cc" + t] / n).toFixed(1) + ", bot income " + (S["bi" + t] / n).toFixed(0) + ", court income " + (S["ci" + t] / n).toFixed(0)); });
  console.log(dir.split('/').pop() + ': games ' + g + ', courts destroyed by bot ' + pg('fallByBot') + ', by others ' + pg('fallOther') + ', rebel provinces taken ' + pg('rebelTaken') + ', court provinces taken ' + pg('lost') + ', bot provinces attacked ' + pg('botAttacked') + ', lost ' + pg('botLost'));
});
