// Join probe: engine_jp.js (from engine_t52) and diag14j.js (from diag14w). Each court-turn the player is the full
// hegemon (threatOf alarm >= 1), why a court bordering him is not at war with him: truce, allied, a war already
// planned (intent), coalition short of balanceJoin, or nothing (the dice). Read-only.
var fs = require('fs'), e = fs.readFileSync('aitest/engine_t53.js', 'utf8'), d = fs.readFileSync('aitest/diag14w.js', 'utf8');
function qe(a, b) { var n = e.split(a).length - 1; if (n !== 1) throw new Error('engine match ' + n + ': ' + a.slice(0, 80)); e = e.replace(a, function () { return b; }); }
qe("  function aiDiplomacy(G, f) {\n    var F = G.factions[f], P = F.pers, th = G.threat || {};\n",
   "  function aiDiplomacy(G, f) {\n    var F = G.factions[f], P = F.pers, th = G.threat || {};\n" +
   "    if (typeof JPROBE !== 'undefined' && !G.clone && f !== G.player) { var SV = { _bal: G._bal, _rise: G._rise, _nbr: G._nbr }, HV = { _bal: '_bal' in G, _rise: '_rise' in G, _nbr: '_nbr' in G }, JT = threatOf(G, f), jh = G.player; if (JT.h === jh && JT.a >= 1) {\n" +
   "      var k = !borders(G, f, jh) ? 'noborder' : atWar(G, f, jh) ? 'war' : G.truces[pairKey(f, jh)] ? 'truce' : allied(G, f, jh) ? 'allied' : F.intent ? 'intent' : enemies(G, f).length ? 'otherwar' : (coalitionAgainst(G, jh, f) + blocStrength(G, jh, f) <= factionStrength(G, jh) * CFG.balanceJoin) ? 'short' : 'dice';\n" +
   "      JPROBE[k] = (JPROBE[k] || 0) + 1; }\n" +
   "      for (var sk in SV) { if (HV[sk]) G[sk] = SV[sk]; else delete G[sk]; } }\n");
fs.writeFileSync('aitest/engine_jp.js', e);
function qd(a, b) { var n = d.split(a).length - 1; if (n !== 1) throw new Error('driver match ' + n); d = d.replace(a, function () { return b; }); }
d = 'var JPROBE = {};\n' + d;
qd("print('WPROBE '", "print('JPROBE ' + JSON.stringify(JPROBE));\nprint('WPROBE '");
fs.writeFileSync('aitest/diag14j.js', d);
console.log('join probe built');
