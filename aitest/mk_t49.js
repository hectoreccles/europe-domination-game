// engine_t49 (from the war probe engine_wp, Version 36): warBar. When set, a computer court attacking a power it is
// at war with needs at most this win chance (its usual bar is about 65%). Rebels and the player's own bar are unchanged.
var fs = require('fs'), e = fs.readFileSync('aitest/engine_wp.js', 'utf8');
function qe(a, b) { var n = e.split(a).length - 1; if (n !== 1) throw new Error('engine match ' + n + ': ' + a.slice(0, 80)); e = e.replace(a, function () { return b; }); }
qe("balStrike: 4, balHold: 0.5,", "balStrike: 4, balHold: 0.5, warBar: 0,");
qe("        if (wp < thresh - (counter ? gene(G, f, 'counterOdds') : 0)) return;\n",
   "        var bar = thresh - (counter ? gene(G, f, 'counterOdds') : 0);\n" +
   "        if (CFG.warBar && f !== G.player && t.owner !== REBELS && atWar(G, f, t.owner)) bar = Math.min(bar, CFG.warBar);\n" +
   "        if (wp < bar) return;\n");
qe("WC.th = thresh - (counter ? gene(G, f, 'counterOdds') : 0);", "WC.th = Math.min(thresh - (counter ? gene(G, f, 'counterOdds') : 0), CFG.warBar && f !== G.player ? CFG.warBar : 1);");
fs.writeFileSync('aitest/engine_t49.js', e);
console.log('t49 built');
