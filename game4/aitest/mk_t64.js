// Trial engine engine_t64.js from engine_t63.js: campaign plus lighter guard on peaceful borders.
//   campMen M   with aiv camp, the menace of a neighbour f is not at war with counts M times (so fewer men sit on quiet borders)
var fs = require('fs'), e = fs.readFileSync('aitest/engine_t63.js', 'utf8');
function qe(a, b) { var n = e.split(a).length - 1; if (n !== 1) throw new Error('engine match ' + n + ': ' + a.slice(0, 80)); e = e.replace(a, function () { return b; }); }
qe("campRatio: 1.3, campWarP: 0.35,", "campRatio: 1.3, campWarP: 0.35, campMen: 0,");
qe("    if (CFG.peaceAI !== 1 && DIFFS.indexOf(G.difficulty) >= 4 && !G.factions[f].isPlayer && !G.factions[o].isPlayer) w *= CFG.peaceAI;\n    return Math.min(1, w);",
  "    if (CFG.peaceAI !== 1 && DIFFS.indexOf(G.difficulty) >= 4 && !G.factions[f].isPlayer && !G.factions[o].isPlayer) w *= CFG.peaceAI;\n    if (CFG.campMen && aiv(G, f, 'camp')) w *= CFG.campMen;\n    return Math.min(1, w);");
fs.writeFileSync('aitest/engine_t64.js', e);
console.log('engine_t64 built');
