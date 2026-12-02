// engine_t50 (from engine_t49): warFoot. While a computer court is at war with another power, it fears the courts it is
// at peace with warFoot times as much, so fewer men sit on quiet borders and more reach the front. Its guard against the
// player is unchanged.
var fs = require('fs'), e = fs.readFileSync('aitest/engine_t49.js', 'utf8');
function qe(a, b) { var n = e.split(a).length - 1; if (n !== 1) throw new Error('engine match ' + n + ': ' + a.slice(0, 80)); e = e.replace(a, function () { return b; }); }
qe("balStrike: 4, balHold: 0.5, warBar: 0,", "balStrike: 4, balHold: 0.5, warBar: 0, warFoot: 0,");
qe("    if (CFG.peaceAI !== 1 && DIFFS.indexOf(G.difficulty) >= 4 && !G.factions[f].isPlayer && !G.factions[o].isPlayer) w *= CFG.peaceAI;\n",
   "    if (CFG.peaceAI !== 1 && DIFFS.indexOf(G.difficulty) >= 4 && !G.factions[f].isPlayer && !G.factions[o].isPlayer) w *= CFG.peaceAI;\n" +
   "    if (CFG.warFoot && f !== G.player && o !== G.player && enemies(G, f).some(function (e) { return G.factions[e] && G.factions[e].alive; })) w *= CFG.warFoot;\n");
fs.writeFileSync('aitest/engine_t50.js', e);
console.log('t50 built');
