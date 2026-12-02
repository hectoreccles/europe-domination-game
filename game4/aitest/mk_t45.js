// Trial engine t45 (2026-11-29, the user's question whether courts stack tithes), from the probe engine engine_tp.js
// (engine v36 + TPROBE, which does not change games). Off by default. For the computer courts only:
//   edictAI: N      value gold a turn (tithes) and tax relief (charters) over N turns instead of aiEdictTurns (25)
//   edictTaper: T   ... and over at least T - turn turns, so early in the game a lasting card counts for more
//   node aitest/mk_t45.js      (run in game4/)
var fs = require('fs'), h = fs.readFileSync('aitest/engine_tp.js', 'utf8');
function q(a, b) { var n = h.split(a).length - 1; if (n !== 1) throw new Error('match ' + n + ': ' + a.slice(0, 80)); h = h.replace(a, function () { return b; }); }
q("    aiEdictTurns: 25,", "    edictAI: 0, edictTaper: 0,\n    aiEdictTurns: 25,");
q("    if (wu && c.type === 'tithe') return cardSize(G, f, c) * CFG.aiEdictTurns;", "    if (wu && c.type === 'tithe') return cardSize(G, f, c) * edictTurns(G, f);");
q("keepShare(tb, n0, rt, fr)) * CFG.aiEdictTurns); }", "keepShare(tb, n0, rt, fr)) * edictTurns(G, f)); }");
q("  function cardWorth(G, f, c) {", "  function edictTurns(G, f) {\n    var F = G.factions[f]; if (!F || F.isPlayer) return CFG.aiEdictTurns;\n    var t = CFG.edictAI || CFG.aiEdictTurns;\n    if (CFG.edictTaper) t = Math.max(t, CFG.edictTaper - G.turn);\n    return t;\n  }\n  function cardWorth(G, f, c) {");
fs.writeFileSync('aitest/engine_t45.js', h);
console.log('engine_t45 built');
