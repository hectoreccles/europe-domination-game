// engine_t53 (from engine_t52): blocTruce. A court may break its truce with a full hegemon (alarm >= 1) to join a
// coalition war on it, when the coalition is strong enough to join (the usual test). Breaking a truce keeps its usual
// cost in trust. Off, the games are those of Version 36.
var fs = require('fs'), e = fs.readFileSync('aitest/engine_t52.js', 'utf8');
function qe(a, b) { var n = e.split(a).length - 1; if (n !== 1) throw new Error('engine match ' + n + ': ' + a.slice(0, 80)); e = e.replace(a, function () { return b; }); }
qe("blocJoin: 0, blocPeace: 0, blocAlly: 0,", "blocJoin: 0, blocPeace: 0, blocAlly: 0, blocTruce: 0,");
qe("if (h && h !== f && !atWar(G, f, h) && !G.truces[pairKey(f, h)] && !allied(G, f, h) && borders(G, f, h) && !F.intent) {",
   "if (h && h !== f && !atWar(G, f, h) && (!G.truces[pairKey(f, h)] || (CFG.blocTruce && TH.a >= 1)) && !allied(G, f, h) && borders(G, f, h) && !F.intent) {");
fs.writeFileSync('aitest/engine_t53.js', e);
console.log('t53 built');
