// Trial engine engine_t65.js from engine_t64.js: the campaign in parts. campHold 0 turns off its no-peace-with-the-weak rule
// (campWarP 0 already turns off its wars on the weakest neighbour).
var fs = require('fs'), e = fs.readFileSync('aitest/engine_t64.js', 'utf8');
function qe(a, b) { var n = e.split(a).length - 1; if (n !== 1) throw new Error('engine match ' + n + ': ' + a.slice(0, 80)); e = e.replace(a, function () { return b; }); }
qe("campMen: 0,", "campMen: 0, campHold: 1,");
qe("      if (aiv(G, f, 'camp') && !losing && factionStrength(G, e) * CFG.campRatio < myS && borders(G, f, e)) return;",
  "      if (aiv(G, f, 'camp') && CFG.campHold && !losing && factionStrength(G, e) * CFG.campRatio < myS && borders(G, f, e)) return;");
fs.writeFileSync('aitest/engine_t65.js', e);
console.log('engine_t65 built');
