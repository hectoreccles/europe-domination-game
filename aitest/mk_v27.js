// Version 27: a war is announced as joining a coalition only when another power is already at war with the
// court attacked; otherwise it reads as a plain declaration. Only the wording and the log type change.
var fs = require('fs');
function patch(P, pairs) {
  var s = fs.readFileSync(P, 'utf8');
  pairs.forEach(function (ab) { var n = s.split(ab[0]).length - 1; if (n !== 1) throw new Error(P + ' match ' + n + ': ' + ab[0].slice(0, 80)); s = s.replace(ab[0], function () { return ab[1]; }); });
  return s;
}
var e = patch('engine.js', [
  ["    var how = opts.schism ? ' declared war over the schism on ' : opts.defensive ? ' honoured their alliance and joined the war against ' :\n      opts.coalition ? ' joined the coalition against ' : ' declared war on ';\n    log(G, opts.coalition ? 'coalition' : 'war',",
   "    // It is a coalition only if someone else is already at war with b; otherwise it reads as a plain declaration.\n    var joined = opts.coalition && G.order.some(function (x) { return x !== a && x !== b && G.factions[x].alive && atWar(G, x, b); });\n    var how = opts.schism ? ' declared war over the schism on ' : opts.defensive ? ' honoured their alliance and joined the war against ' :\n      joined ? ' joined the coalition against ' : ' declared war on ';\n    log(G, joined ? 'coalition' : 'war',"]
]);
var h = patch('index.html', [
  ["VERSION = 26;", "VERSION = 27;"],
  ["who grow hostile, ally against them and go to war against them together.",
   "who grow hostile, ally against them and go to war against them together. A court is said to join a coalition only when another power is already at war with the same enemy; the first to go to war simply declares war."]
]);
if (h.indexOf('`') >= 0) throw new Error('backtick in index.html');
fs.writeFileSync('engine.js', e); fs.writeFileSync('index.html', h);
console.log('engine.js and index.html are Version 27');
