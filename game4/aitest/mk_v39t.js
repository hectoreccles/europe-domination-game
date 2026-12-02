// Test build v39t "wider thin borders" (2026-12-01, the user's "Widen the move" after the first v38t game):
// v38t's grab now also targets any neighbour at least grabRich (1.5) times the court's own income, not only Europe's
// top earner. Among the neighbours that pass, the court picks the most open border land, the top earner counting double.
// Same rule for every power, the player or a court; still every style but Feudal, every level above Easy.
// Why: in the first v38t game (mx4wda8e0x549) the grab fired once in 48 turns, never on the player, since it waited
// for the player to be Europe's top earner (only from turn 39) and the one court able then missed its roll.
//   node aitest/mk_v38t.js && node aitest/mk_v39t.js   (run in game4/; writes engine_v39t.js, index_v39t.html)
var fs = require('fs'), h = fs.readFileSync('index_v38t.html', 'utf8'), e = fs.readFileSync('engine_v38t.js', 'utf8');
function q(a, b) { var n = h.split(a).length - 1; if (n !== 1) throw new Error('page match ' + n + ': ' + a.slice(0, 80)); h = h.replace(a, function () { return b; }); }
function qe(a, b) { var n = e.split(a).length - 1; if (n !== 1) throw new Error('engine match ' + n + ': ' + a.slice(0, 80)); e = e.replace(a, function () { return b; }); }

// ---- engine
qe("    grabMax: 3,                             // ...unless the top earner is more than this many times as strong",
   "    grabMax: 3,                             // ...unless the top earner is more than this many times as strong\n" +
   "    grabRich: 1.5,                          // ...and any neighbour with at least this many times our income is a target too");
qe("    // Grab: strike Europe's top earner where its border land next to us is thinly held, whatever its overall strength.\n" +
   "    if (CFG.grabP && aiv(G, f, 'grab') && f !== G.player && balanced(G) && G.turn >= gene(G, f, 'firstWarTurn')) {\n" +
   "      var top = null;\n" +
   "      G.order.forEach(function (o) { if (G.factions[o].alive && (top == null || income(G, o) > income(G, top))) top = o; });\n" +
   "      if (top != null && top !== f && !atWar(G, f, top) && !G.truces[pairKey(f, top)] && !allied(G, f, top) && borders(G, f, top) &&\n" +
   "          factionStrength(G, top) + 1 <= CFG.grabMax * myS && openLand(G, f, top) >= CFG.grabOpen && G.rand() < CFG.grabP) {\n" +
   "        var gc = top === threatOf(G, f).h;\n" +
   "        if (aiv(G, f, 'strike')) F.intent = { o: top, since: G.turn, coalition: gc }; else declareWar(G, f, top, { coalition: gc });\n" +
   "        return;\n" +
   "      }\n" +
   "    }\n",
   "    // Grab: strike Europe's top earner, or a much richer neighbour, where its border land next to us is thinly held,\n" +
   "    // whatever its overall strength. The most open land wins; the top earner counts double.\n" +
   "    if (CFG.grabP && aiv(G, f, 'grab') && f !== G.player && balanced(G) && G.turn >= gene(G, f, 'firstWarTurn')) {\n" +
   "      var top = null, gb = null, gv = 0, myInc = income(G, f);\n" +
   "      G.order.forEach(function (o) { if (G.factions[o].alive && (top == null || income(G, o) > income(G, top))) top = o; });\n" +
   "      others.forEach(function (o) {\n" +
   "        if (o !== top && !(CFG.grabRich && income(G, o) >= CFG.grabRich * Math.max(1, myInc))) return;\n" +
   "        if (atWar(G, f, o) || G.truces[pairKey(f, o)] || allied(G, f, o) || !borders(G, f, o)) return;\n" +
   "        if (factionStrength(G, o) + 1 > CFG.grabMax * myS) return;\n" +
   "        var op = openLand(G, f, o); if (op < CFG.grabOpen) return;\n" +
   "        var v = op * (o === top ? 2 : 1); if (v > gv) { gv = v; gb = o; }\n" +
   "      });\n" +
   "      if (gb != null && G.rand() < CFG.grabP) {\n" +
   "        var gc = gb === threatOf(G, f).h;\n" +
   "        if (aiv(G, f, 'strike')) F.intent = { o: gb, since: G.turn, coalition: gc }; else declareWar(G, f, gb, { coalition: gc });\n" +
   "        return;\n" +
   "      }\n" +
   "    }\n");

// ---- page
q("VERSION = 38;", "VERSION = 39;");
q("a computer court at peace with Europe’s top earner, you or a computer power, attacks it on their shared border when the top earner’s land there is thinly held, however big the top earner is overall, unless it is more than ' + C.grabMax + ' times as strong.",
  "a computer court at peace with Europe’s top earner, or with any neighbour earning at least ' + C.grabRich + ' times its own income, you or a computer power, attacks it on their shared border when that realm’s land there is thinly held, however big it is overall, unless it is more than ' + C.grabMax + ' times as strong. With several such neighbours it picks the most thinly held border, the top earner counting double.");
// v38t put the Thin borders item inside the neighbours item, so that item's last sentences ran on into it. Move it after.
var TB0 = "thinly held.</li>' +\n      '<li><b>Thin borders</b>", TB1 = " Big realms that strip their quiet borders to feed one front should expect to be stabbed in the back.";
var i0 = h.indexOf(TB0), i1 = h.indexOf(TB1);
if (i0 < 0 || i1 < i0 || h.split(TB0).length !== 2) throw new Error('thin borders item not found');
var tb = h.slice(i0 + "thinly held.</li>' +\n      ".length, i1 + TB1.length);
var REST = " It refuses the rival peace while the courts at war with it have ' + Math.round(C.balHold * 100) + '% of its strength, unless it has just lost land to it. You can be a court’s rival.</li>";
if (h.slice(i1 + TB1.length, i1 + TB1.length + REST.length) !== REST) throw new Error('neighbours item end not found');
h = h.slice(0, i0) + "thinly held." + REST + "' +\n      " + tb + "</li>" + h.slice(i1 + TB1.length + REST.length);
if (h.indexOf('`') >= 0) throw new Error('backtick in index.html');
fs.writeFileSync('engine_v39t.js', e);
fs.writeFileSync('index_v39t.html', h);
console.log('Test build v39t built');
