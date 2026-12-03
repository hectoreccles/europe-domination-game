// Version 37: Vigilant courts fear a regional leader and ride out with bolder kings (2026-11-30, the user's ideas).
//   loc: a Vigilant court fears a neighbour whose income is locLow of its own region's (that power and every power
//   bordering it), fully from locHigh, as it fears a hegemon. The same judgement of every power, the player or a court.
//   Bolder kings: Vigilant leaderOdds 0.5 (was 0.66), leaderSafe 0.9 (0.69), leaderFlee 0.6 (0.43).
//   Tested as engine_t56 locHeg 0.25/0.4 + aig leaderOdds:0.5+leaderSafe:0.9+leaderFlee:0.6 (r75, r76), Very Hard
//   Vigilant: -1.28 ± 1.76, -2.51 ± 1.27, -3.16 ± 1.58 on three seed sets (pooled about -2.3 ± 0.9).
//   node aitest/mk_v37.js      (run in game4/, from index_v36.html and engine_v36.js)
var fs = require('fs'), h = fs.readFileSync('index_v36.html', 'utf8'), e = fs.readFileSync('engine_v36.js', 'utf8');
function q(a, b) { var n = h.split(a).length - 1; if (n !== 1) throw new Error('page match ' + n + ': ' + a.slice(0, 80)); h = h.replace(a, function () { return b; }); }
function qe(a, b) { var n = e.split(a).length - 1; if (n !== 1) throw new Error('engine match ' + n + ': ' + a.slice(0, 80)); e = e.replace(a, function () { return b; }); }

// ---- engine
qe("    nbWindow: 12,",
   "    nbWindow: 12,\n" +
   "    locLow: 0.25,                           // loc: a neighbour with this share of its own region's income starts to alarm us...\n" +
   "    locHigh: 0.4,                           // ...fully at this share (the region: that power and every power bordering it)");
qe("\"leaderOdds\":0.6642,\"leaderSafe\":0.6868,\"leaderFlee\":0.4262,\"devHorizon\":47.6481}",
   "\"leaderOdds\":0.5,\"leaderSafe\":0.9,\"leaderFlee\":0.6,\"devHorizon\":47.6481}");
qe("  // neighbour), hunt (goes after enemy leaders).\n  var STYLE_AIV = { vigilant: {\"rise\":1,\"hunt\":1,\"nbr\":1} };",
   "  // neighbour), hunt (goes after enemy leaders), loc (fears a neighbour that dominates its own region; Version 37).\n  var STYLE_AIV = { vigilant: {\"rise\":1,\"hunt\":1,\"nbr\":1,\"loc\":1} };");
qe("    return { h: h, a: a };\n  }\n  // How close a faction is to becoming hegemon",
   "    // loc: a neighbour that dominates its own region, judged the same way whoever plays it.\n" +
   "    if (f && balanced(G) && aiv(G, f, 'loc') && G.factions[f].alive && !G.factions[f].isPlayer) {\n" +
   "      var LC = G._loc = G._loc && G._loc.turn === G.turn ? G._loc : { turn: G.turn, rs: {} };\n" +
   "      G.order.forEach(function (o) {\n" +
   "        if (o === f || !G.factions[o].alive || G.factions[o].external || !borders(G, f, o)) return;\n" +
   "        if (!(o in LC.rs)) { var mine = income(G, o), sum = mine; G.order.forEach(function (x) { if (x !== o && G.factions[x].alive && !G.factions[x].external && borders(G, x, o)) sum += income(G, x); }); LC.rs[o] = sum ? mine / sum : 0; }\n" +
   "        var la = 2 * clamp((LC.rs[o] - CFG.locLow) / (CFG.locHigh - CFG.locLow), 0, 1);\n" +
   "        if (la > a) { h = o; a = la; }\n" +
   "      });\n" +
   "    }\n" +
   "    return { h: h, a: a };\n  }\n  // How close a faction is to becoming hegemon");

// ---- page
q("VERSION = 36;", "VERSION = 37;");
q(" earns from ' + C.nbLow + ' times its own income (fully from ' + C.nbHigh + ' times). It joins wars on that power,",
  " earns from ' + C.nbLow + ' times its own income (fully from ' + C.nbHigh + ' times), and with a neighbour that dominates its own region: one whose income is ' + Math.round(C.locLow * 100) + '% of its region’s, counting itself and every power bordering it (fully from ' + Math.round(C.locHigh * 100) + '%). It joins wars on that power,");
q("Its own ruler rides into battle more often, it keeps",
  "Its own ruler rides into battle far more often, at odds a careful court would not risk, and holds his ground longer. It keeps");
if (h.indexOf('`') >= 0) throw new Error('backtick in index.html');
fs.writeFileSync('engine.js', e); fs.writeFileSync('engine_v37.js', e);
fs.writeFileSync('index.html', h); fs.writeFileSync('index_v37.html', h);
console.log('Version 37 built');
