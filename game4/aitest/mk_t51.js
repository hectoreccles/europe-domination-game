// engine_t51 (from engine_t50): peaceAIMin, the lowest level where peaceAI applies (4 = Extremely Hard, as in V36).
var fs = require('fs'), e = fs.readFileSync('aitest/engine_t50.js', 'utf8');
function qe(a, b) { var n = e.split(a).length - 1; if (n !== 1) throw new Error('engine match ' + n + ': ' + a.slice(0, 80)); e = e.replace(a, function () { return b; }); }
qe("warBar: 0, warFoot: 0,", "warBar: 0, warFoot: 0, peaceAIMin: 4,");
qe("    if (CFG.peaceAI !== 1 && DIFFS.indexOf(G.difficulty) >= 4 && !G.factions[f].isPlayer", "    if (CFG.peaceAI !== 1 && DIFFS.indexOf(G.difficulty) >= CFG.peaceAIMin && !G.factions[f].isPlayer");
fs.writeFileSync('aitest/engine_t51.js', e);
console.log('t51 built');
