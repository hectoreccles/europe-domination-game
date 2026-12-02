// Trial engine (2026-11-27), from engine_v34.js: the last stand. Switches, all off by default:
//   lastStand: S   once Europe's top earner holds share S of its income, every court goes to war with it (alliances
//                  and truces with it set aside, without the usual loss of trust), none makes peace with it, and
//                  no truce card can be played between them.
//   noTruceHeg: 1  no truce card can be played between a court and the full hegemon (alarm 1 or more).
//   node aitest/mk_t36.js      (run in game4/)
var fs = require('fs'), h = fs.readFileSync('engine_v34.js', 'utf8');
function q(a, b) { var n = h.split(a).length - 1; if (n !== 1) throw new Error('match ' + n + ': ' + a.slice(0, 80)); h = h.replace(a, function () { return b; }); }
q("    balanceJoin: 0.7,", "    lastStand: 0, noTruceHeg: 0,   // trials: the last stand above this share; no truce cards with the hegemon\n    balanceJoin: 0.7,");
// The power the last stand is against, if any.
q("  function dominance(G, f) {",
  "  function lastStandOf(G) {\n" +
  "    if (!CFG.lastStand || !balanced(G)) return null;\n" +
  "    var best = null;\n" +
  "    G.order.forEach(function (f) { if (G.factions[f].alive && (!best || income(G, f) > income(G, best))) best = f; });\n" +
  "    return best && hegemonTest(G, best).share >= CFG.lastStand ? best : null;\n" +
  "  }\n" +
  "  function dominance(G, f) {");
// Every court declares at the start of the turn's resolution, before the computer courts move.
q("    G.was = snapshot(G);                                       // the map as it stood when the orders were given\n",
  "    G.was = snapshot(G);                                       // the map as it stood when the orders were given\n" +
  "    var LS = lastStandOf(G);\n" +
  "    if (LS) G.order.forEach(function (f) {\n" +
  "      if (f === LS || !G.factions[f].alive || G.factions[f].isPlayer || G.factions[f].external || atWar(G, f, LS)) return;\n" +
  "      var k = pairKey(f, LS); delete G.alliances[k]; delete G.truces[k];\n" +
  "      if (declareWar(G, f, LS, { noCall: true }) && !G.lastStandSaid) { G.lastStandSaid = LS; log(G, 'war', 'All of Europe rises against ' + fname(G, LS).replace(/^The /, 'the ') + '.', [LS], null); }\n" +
  "    });\n");
q("  function acceptsPeace(G, b, a) {\n    var w = G.wars[pairKey(a, b)];\n    if (!w) return false;\n",
  "  function acceptsPeace(G, b, a) {\n    var w = G.wars[pairKey(a, b)];\n    if (!w) return false;\n" +
  "    var LS0 = lastStandOf(G); if (LS0 && (a === LS0 || b === LS0)) return false;\n");
q("        if (G.factions[e].isPlayer) {\n          if (mayAsk(G, f, 'peace'))",
  "        if (lastStandOf(G) === e || lastStandOf(G) === f) return;\n" +
  "        if (G.factions[e].isPlayer) {\n          if (mayAsk(G, f, 'peace'))");
q("  function truceTarget(G, f) {\n    var best = null, bs = 0;\n    G.order.forEach(function (o) {\n      if (o === f || !G.factions[o].alive || !atWar(G, f, o)) return;\n",
  "  function truceTarget(G, f) {\n    var best = null, bs = 0, LS1 = lastStandOf(G), H1 = CFG.noTruceHeg ? fullHegemon(G) : null;\n    if (LS1 === f || H1 === f) return null;\n    G.order.forEach(function (o) {\n      if (o === f || !G.factions[o].alive || !atWar(G, f, o) || o === LS1 || o === H1) return;\n");
fs.writeFileSync('aitest/engine_t36.js', h);
console.log('engine_t36 built');
