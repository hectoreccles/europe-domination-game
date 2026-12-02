// Test build "the opportunist" (2026-12-01, the user's go-ahead): Version 37 plus the grab of engine_t68 (grabP 0.5, grabTop),
// for every computer court of any style but Feudal, on every level above Easy. Not the live game: its own artifact link.
//   A court at peace with Europe's top earner, on its border, attacks it when the top earner's border land next to it is
//   thinly held (openLand at least grabOpen 4), with chance grabP 0.5 a turn, whatever the two realms' overall strength,
//   unless the top earner is more than grabMax 3 times as strong. Same rule for every power, the player or a court.
// Why: the user's V37 game (aitest/replay_stab.js): the HRE could take 2-3 English provinces at 85%+ almost every turn
// from turn 6 to 45 while at peace and never did, since a court only chose war on a realm weaker than its own overall.
// Sims cannot show the gain (r92, r93: +0.4 / +0.0 on the sim bot, which courts already fight about 9 wars a game).
//   node aitest/mk_v38t.js      (run in game4/, from index_v37.html and engine_v37.js; writes engine_v38t.js, index_v38t.html)
var fs = require('fs'), h = fs.readFileSync('index_v37.html', 'utf8'), e = fs.readFileSync('engine_v37.js', 'utf8');
function q(a, b) { var n = h.split(a).length - 1; if (n !== 1) throw new Error('page match ' + n + ': ' + a.slice(0, 80)); h = h.replace(a, function () { return b; }); }
function qe(a, b) { var n = e.split(a).length - 1; if (n !== 1) throw new Error('engine match ' + n + ': ' + a.slice(0, 80)); e = e.replace(a, function () { return b; }); }

// ---- engine
qe("    nbWindow: 12,",
   "    nbWindow: 12,\n" +
   "    grabP: 0.5,                             // grab: chance a turn a court attacks the top earner's thinly held border land...\n" +
   "    grabOpen: 4,                            // ...when that land is at least this open (openLand)...\n" +
   "    grabMax: 3,                             // ...unless the top earner is more than this many times as strong");
qe("  var SMART = {\"strike\":1,\"opp\":1,\"guard2\":1,\"mass\":1,\"cardv2\":1};",
   "  var SMART = {\"strike\":1,\"opp\":1,\"guard2\":1,\"mass\":1,\"cardv2\":1,\"grab\":1};");
qe("    // No new war while one is being fought on our borders, except a coalition.",
   "    // Grab: strike Europe's top earner where its border land next to us is thinly held, whatever its overall strength.\n" +
   "    if (CFG.grabP && aiv(G, f, 'grab') && f !== G.player && balanced(G) && G.turn >= gene(G, f, 'firstWarTurn')) {\n" +
   "      var top = null;\n" +
   "      G.order.forEach(function (o) { if (G.factions[o].alive && (top == null || income(G, o) > income(G, top))) top = o; });\n" +
   "      if (top != null && top !== f && !atWar(G, f, top) && !G.truces[pairKey(f, top)] && !allied(G, f, top) && borders(G, f, top) &&\n" +
   "          factionStrength(G, top) + 1 <= CFG.grabMax * myS && openLand(G, f, top) >= CFG.grabOpen && G.rand() < CFG.grabP) {\n" +
   "        var gc = top === threatOf(G, f).h;\n" +
   "        if (aiv(G, f, 'strike')) F.intent = { o: top, since: G.turn, coalition: gc }; else declareWar(G, f, top, { coalition: gc });\n" +
   "        return;\n" +
   "      }\n" +
   "    }\n" +
   "    // No new war while one is being fought on our borders, except a coalition.");

// ---- page
q("<title>Europe - Domination: Fortunes of War</title>", "<title>Fortunes of War test</title>");
q("VERSION = 37;", "VERSION = 38;");
q("may join in when the rival declares war on anyone, and strikes at the rival while it fights another neighbour if the rival’s land next door is thinly held.",
  "may join in when the rival declares war on anyone, and strikes at the rival while it fights another neighbour if the rival’s land next door is thinly held.</li>' +\n" +
  "      '<li><b>Thin borders</b> (test build; every level above Easy, every style but Feudal): a computer court at peace with Europe’s top earner, you or a computer power, attacks it on their shared border when the top earner’s land there is thinly held, however big the top earner is overall, unless it is more than ' + C.grabMax + ' times as strong. Each turn the chance is ' + Math.round(C.grabP * 100) + '%. Big realms that strip their quiet borders to feed one front should expect to be stabbed in the back.");
if (h.indexOf('`') >= 0) throw new Error('backtick in index.html');
fs.writeFileSync('engine_v38t.js', e);
fs.writeFileSync('index_v38t.html', h);
console.log('Test build v38t built');
