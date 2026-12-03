// Trial engine engine_t68.js from engine_t67.js: grabTop 1 keeps the opportunist's grab for Europe's top earner alone.
var fs = require('fs'), e = fs.readFileSync('aitest/engine_t67.js', 'utf8');
function qe(a, b) { var n = e.split(a).length - 1; if (n !== 1) throw new Error('engine match ' + n + ': ' + a.slice(0, 80)); e = e.replace(a, function () { return b; }); }
qe("grabP: 0, grabOpen: 4, grabMax: 3,", "grabP: 0, grabOpen: 4, grabMax: 3, grabTop: 0,");
qe("      var gb = null, gv = 0, TG = threatOf(G, f);\n",
  "      var gb = null, gv = 0, TG = threatOf(G, f), top = null;\n" +
  "      if (CFG.grabTop) G.order.forEach(function (o) { if (G.factions[o].alive && (top == null || income(G, o) > income(G, top))) top = o; });\n");
qe("        if (factionStrength(G, o) + 1 > CFG.grabMax * myS) return;", "        if (CFG.grabTop && o !== top) return;\n        if (factionStrength(G, o) + 1 > CFG.grabMax * myS) return;");
fs.writeFileSync('aitest/engine_t68.js', e);
console.log('engine_t68 built');
