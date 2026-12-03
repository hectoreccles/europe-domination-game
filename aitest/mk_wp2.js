// Adds the bot split to the war probe: courts' wars and captures against the bot.
var fs = require('fs'), e = fs.readFileSync('aitest/engine_wp.js', 'utf8'), d = fs.readFileSync('aitest/wsum.js', 'utf8');
function qe(a, b) { var n = e.split(a).length - 1; if (n !== 1) throw new Error('engine match ' + n + ': ' + a.slice(0, 80)); e = e.replace(a, function () { return b; }); }
qe("      var wa = 0, wm = 0, wl = 0, ra = 0, na = 0;\n",
   "      var wa = 0, wm = 0, wl = 0, ra = 0, na = 0, ba = 0;\n" +
   "      if (x !== G.player && foes.indexOf(G.player) >= 0) wpAdd(S, 'warBot');\n");
qe("else if (atWar(G, x, o)) { wa++;", "else if (atWar(G, x, o)) { wa++; if (o === G.player) ba++;");
qe("      wpAdd(S, 'rebAtk', ra);", "      wpAdd(S, 'botAtk', ba); wpAdd(S, 'rebAtk', ra);");
qe("if (d !== REBELS) wpAdd(wpS(G, d), 'lostProv'); }", "if (d !== REBELS) wpAdd(wpS(G, d), 'lostProv'); if (d === G.player) wpAdd(wpS(G, f), 'capB'); }");
fs.writeFileSync('aitest/engine_wp.js', e);
function qd(a, b) { var n = d.split(a).length - 1; if (n !== 1) throw new Error('sum match ' + n); d = d.replace(a, function () { return b; }); }
qd("  ['Rebel provinces", "  ['Court-turns at war with the bot', function (S) { return p(g(S, 'warBot'), g(S, 'turns')); }],\n" +
   "  ['Attacks on the bot per turn at war with it', function (S) { return r(g(S, 'botAtk'), g(S, 'warBot')); }],\n" +
   "  ['Bot provinces taken per turn at war with it', function (S) { return r(g(S, 'capB'), g(S, 'warBot'), 3); }],\n" +
   "  ['Rebel provinces");
fs.writeFileSync('aitest/wsum.js', d);
console.log('bot split added');
