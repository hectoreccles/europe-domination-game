// engine_t54 (from engine_t53):
//   blocTruce now also keeps a planned coalition war (intent) alive through a truce, so the court can still strike.
//   blocDeclare: a court joining the coalition war on a full hegemon (alarm >= 1) declares war at once instead of
//   planning a surprise strike, so it counts for the coalition and opens a front straight away.
// Off, the games are those of Version 36.
var fs = require('fs'), e = fs.readFileSync('aitest/engine_t53.js', 'utf8');
function qe(a, b) { var n = e.split(a).length - 1; if (n !== 1) throw new Error('engine match ' + n + ': ' + a.slice(0, 80)); e = e.replace(a, function () { return b; }); }
qe("blocTruce: 0,", "blocTruce: 0, blocDeclare: 0,");
qe("|| G.truces[pairKey(f, o)] || G.turn - I.since > CFG.aiIntentTurns) return null;", "|| (G.truces[pairKey(f, o)] && !(CFG.blocTruce && I.coalition)) || G.turn - I.since > CFG.aiIntentTurns) return null;");
qe("if (c > factionStrength(G, h) * CFG.balanceJoin && G.rand() < 0.35 * TH.a) { if (aiv(G, f, 'strike')) F.intent",
   "if (c > factionStrength(G, h) * CFG.balanceJoin && G.rand() < 0.35 * TH.a) { if (aiv(G, f, 'strike') && !(CFG.blocDeclare && TH.a >= 1)) F.intent");
fs.writeFileSync('aitest/engine_t54.js', e);
console.log('t54 built');
