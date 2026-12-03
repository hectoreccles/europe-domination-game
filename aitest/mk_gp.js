// Guard probe: engine_gp.js (from engine_wp, Version 36 plus the war probe) and driver diag14g.js (from diag14w).
// Each turn 30 to 100, for every computer court, where its men stand and why: interior, war border, or a quiet border
// sorted by the neighbour that sets its guard (the player, an ally, a massing army, bad relations, the balance rival,
// a plain neighbour at peace, or nobody). Men over the guard the province needs are counted as idle.
var fs = require('fs'), e = fs.readFileSync('aitest/engine_wp.js', 'utf8'), d = fs.readFileSync('aitest/diag14w.js', 'utf8');
function qe(a, b) { var n = e.split(a).length - 1; if (n !== 1) throw new Error('engine match ' + n + ': ' + a.slice(0, 80)); e = e.replace(a, function () { return b; }); }
qe("  function menace(G, f, o, q) {",
  "  function gpCause(G, f, o, q) {\n" +
  "    if (o === G.player) return 'you';\n" +
  "    if (allied(G, f, o)) return 'ally';\n" +
  "    if (q && q.men >= 8 && provStrength(q) > 1.8 * avgStrength(G, o)) return 'mass';\n" +
  "    if (G.rel[o][f] < -15) return 'rel';\n" +
  "    if (CFG.balGuard && o === balRival(G, f)) return 'rival';\n" +
  "    return 'peace';\n" +
  "  }\n" +
  "  function gprobe(G) {\n" +
  "    G.order.forEach(function (f) {\n" +
  "      var F = G.factions[f]; if (!F.alive || F.external || f === G.player) return;\n" +
  "      var war = enemies(G, f).some(function (o) { return G.factions[o] && G.factions[o].alive; }), tag = war ? 'W' : 'P';\n" +
  "      function add(k, m, ex) { var A = GPROBE[k + tag] = GPROBE[k + tag] || { men: 0, idle: 0, n: 0 }; A.men += m; A.idle += ex; A.n++; }\n" +
  "      GPROBE['turns' + tag] = (GPROBE['turns' + tag] || 0) + 1;\n" +
  "      if (F.focus == null) GPROBE['nofocus' + tag] = (GPROBE['nofocus' + tag] || 0) + 1;\n" +
  "      owned(G, f).forEach(function (p) {\n" +
  "        var foreign = false, warb = false, top = 0, cause = 'none';\n" +
  "        p.adj.forEach(function (j) { var q = G.provinces[j], o = q.owner; if (o === f) return; foreign = true; if (o !== REBELS && atWar(G, f, o)) warb = true; var t = provStrength(q) * menace(G, f, o, q); if (t > top) { top = t; cause = gpCause(G, f, o, q); } });\n" +
  "        var need = garrisonNeed(G, f, p), h = holding(p), ex = h > 0 ? p.men * clamp(1 - need / h, 0, 1) : 0;\n" +
  "        if (!foreign) add('interior', p.men, p.men);\n" +
  "        else if (warb) add('front', p.men, ex);\n" +
  "        else add('q_' + cause, p.men, ex);\n" +
  "      });\n" +
  "    });\n" +
  "  }\n" +
  "  function menace(G, f, o, q) {");
qe("    threatLevels: threatLevels,", "    threatLevels: threatLevels, gprobe: gprobe,");
qe("if (d === G.player) wpAdd(wpS(G, f), 'capB'); }", "if (d === G.player) wpAdd(wpS(G, f), 'capB'); if (f === G.player && d !== REBELS) wpAdd(wpS(G, d), 'lostToBot'); }");
fs.writeFileSync('aitest/engine_gp.js', e);
function qd(a, b) { var n = d.split(a).length - 1; if (n !== 1) throw new Error('driver match ' + n + ': ' + a.slice(0, 80)); d = d.replace(a, function () { return b; }); }
d = 'var GPROBE = {};\n' + d;
qd("      if (G.turn >= 30 && G.turn <= 100) G.order.forEach(", "      if (G.turn >= 30 && G.turn <= 100) E.gprobe(G);\n      if (G.turn >= 30 && G.turn <= 100) G.order.forEach(");
qd("print('WPROBE '", "print('GPROBE ' + JSON.stringify(GPROBE));\nprint('WPROBE '");
fs.writeFileSync('aitest/diag14g.js', d);
console.log('guard probe built');
