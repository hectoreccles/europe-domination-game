// Trial engine (2026-11-28), from aitest/engine_t38.js: a balance of power among neighbours. Off by default.
// Each computer court weighs the powers on its borders. Its rival is the neighbour that earns balRatio times
// its own income, holds balShare of the income of the court and all its neighbours together, and has grown by
// balGrow provinces in the last nbWindow turns (or the hegemon on its border once the alarm is full).
// Its partners are the other courts that border that rival. Then, by switch:
//   bal: 1        find rivals (needed by all the rest)
//   balPeace: 1   settle wars with partners, start none on them, ally with them more readily, never with the rival
//   balDrift: D   each turn relations with partners rise by D (to 40) and with a growing rival fall by D (to -60)
//   balGuard: W   the rival's border armies are read as at least W likely to strike
//   balRally: P   when the rival declares war on anyone, the courts that call it their rival join in with chance P
//   balStrike: V  while the rival fights someone else on its borders, plan a strike on it when its open land
//                 next door is worth V or more
//   balHold: K    no peace with the rival while it is at war with courts K times its strength, unless losing land
//   node aitest/mk_t39.js      (run in game4/)
var fs = require('fs'), h = fs.readFileSync('aitest/engine_t38.js', 'utf8');
function q(a, b) { var n = h.split(a).length - 1; if (n !== 1) throw new Error('match ' + n + ': ' + a.slice(0, 80)); h = h.replace(a, function () { return b; }); }
q("league: 0, leagueBorder: 0, hoard: -1,", "league: 0, leagueBorder: 0, hoard: -1,\n    bal: 0, balRatio: 1.5, balShare: 0.4, balGrow: 2, balPeace: 0, balDrift: 0, balGuard: 0, balRally: 0, balStrike: 0, balHold: 0,");
q("  function fightTarget(G) {",
  "  function balRival(G, f) {\n" +
  "    if (!CFG.bal || !balanced(G) || !f || !G.factions[f] || !G.factions[f].alive || G.factions[f].isPlayer || G.factions[f].external) return null;\n" +
  "    var C = G._bal = G._bal && G._bal.turn === G.turn ? G._bal : { turn: G.turn };\n" +
  "    if (f in C) return C[f];\n" +
  "    var fh = fullHegemon(G), R = null;\n" +
  "    if (fh && fh !== f && borders(G, f, fh)) R = fh;\n" +
  "    else {\n" +
  "      var past = G.history[Math.max(0, G.history.length - 1 - CFG.nbWindow)], mi = income(G, f) + 1, S = mi, best = null, bi = 0;\n" +
  "      G.order.forEach(function (o) { if (o === f || !G.factions[o].alive || G.factions[o].external || !borders(G, f, o)) return; var v = income(G, o); S += v; if (v > bi) { bi = v; best = o; } });\n" +
  "      if (best && past && bi >= CFG.balRatio * mi && bi >= CFG.balShare * S && size(G, best) - (past.sizes[best] || 0) >= CFG.balGrow) R = best;\n" +
  "    }\n" +
  "    return (C[f] = R);\n" +
  "  }\n" +
  "  function balPartner(G, f, x) { var R = balRival(G, f); return !!R && x !== R && x !== f && G.factions[x].alive && !G.factions[x].isPlayer && (borders(G, x, R) || atWar(G, x, R)); }\n" +
  "  function fightTarget(G) {");
// Peace with partners, asked and accepted.
q("    var LS0 = peaceBarred(G); if (LS0 && (a === LS0 || b === LS0)) return false;\n",
  "    var LS0 = peaceBarred(G); if (LS0 && (a === LS0 || b === LS0)) return false;\n" +
  "    if (CFG.balPeace && G.turn - w.since >= 2 && balPartner(G, b, a)) return true;\n" +
  "    if (CFG.balHold && balRival(G, b) === a && coalitionAgainst(G, a) > CFG.balHold * factionStrength(G, a) && !((G.factions[b].lastLoss[a] || -99) > G.turn - 3)) return false;\n");
q("      var refocus = h && h !== f && e !== h && (atWar(G, f, h) || borders(G, f, h));\n",
  "      var refocus = h && h !== f && e !== h && (atWar(G, f, h) || borders(G, f, h));\n" +
  "      if (CFG.balPeace && balPartner(G, f, e)) refocus = true;\n" +
  "      if (CFG.balHold && balRival(G, f) === e && coalitionAgainst(G, e) > CFG.balHold * factionStrength(G, e) && !((F.lastLoss[e] || -99) > G.turn - 3)) return;\n");
// No war of choice on partners.
q("      if (FTd && o !== FTd && FTd !== f && atWar(G, f, FTd)) return;\n",
  "      if (FTd && o !== FTd && FTd !== f && atWar(G, f, FTd)) return;\n" +
  "      if (CFG.balPeace && balPartner(G, f, o)) return;\n" +
  "      if (CFG.balPeace && balRival(G, f) && o !== balRival(G, f) && atWar(G, f, balRival(G, f))) return;\n");
// Alliances.
q("    var r = G.rel[b][a], TA = threatOf(G, b), h = TA.h;\n",
  "    var r = G.rel[b][a], TA = threatOf(G, b), h = TA.h;\n" +
  "    if (CFG.balPeace && balRival(G, b)) { if (a === balRival(G, b)) return false; if (balPartner(G, b, a) && r >= -20) return true; }\n");
// The strike on a busy rival.
q("    // Balance of power: join the war on the hegemon when the coalition can match it.\n",
  "    var BR = CFG.balStrike ? balRival(G, f) : null;\n" +
  "    if (BR && !atWar(G, f, BR) && !G.truces[pairKey(f, BR)] && !allied(G, f, BR) && !F.intent && enemies(G, BR).some(function (x) { return x !== f && borders(G, x, BR); }) && openLand(G, f, BR) >= CFG.balStrike) {\n" +
  "      if (aiv(G, f, 'strike')) F.intent = { o: BR, since: G.turn, coalition: true }; else declareWar(G, f, BR, { coalition: true });\n" +
  "      return;\n" +
  "    }\n" +
  "    // Balance of power: join the war on the hegemon when the coalition can match it.\n");
// The rally on a rival's new war.
q("    if (!opts.defensive && !opts.coalition && !opts.schism) rally(G, a, b);\n",
  "    if (!opts.defensive && !opts.coalition && !opts.schism) rally(G, a, b);\n" +
  "    if (CFG.balRally && !opts.defensive && !opts.coalition && !opts.schism) G.order.forEach(function (x) {\n" +
  "      if (x === a || x === b || balRival(G, x) !== a || atWar(G, x, a) || allied(G, x, a) || G.truces[pairKey(x, a)]) return;\n" +
  "      if (G.rand() < CFG.balRally) declareWar(G, x, a, { coalition: true, noCall: true });\n" +
  "    });\n");
// The guard.
q("    if (CFG.hegGuard && o === fullHegemon(G)) w = Math.max(w, CFG.hegGuard);\n",
  "    if (CFG.hegGuard && o === fullHegemon(G)) w = Math.max(w, CFG.hegGuard);\n" +
  "    if (CFG.balGuard && o === balRival(G, f)) w = Math.max(w, CFG.balGuard);\n");
// Drift, at the start of the AI turns.
q("    var FT = (CFG.fPeace || CFG.fAlly) ? fightTarget(G) : null;\n",
  "    if (CFG.balDrift) G.order.forEach(function (x) {\n" +
  "      var R = balRival(G, x); if (!R) return;\n" +
  "      G.order.forEach(function (y) { if (balPartner(G, x, y) && G.rel[x][y] < 40) changeRel(G, x, y, CFG.balDrift); });\n" +
  "      if (G.rel[x][R] > -60) changeRel(G, x, R, -CFG.balDrift);\n" +
  "    });\n" +
  "    var FT = (CFG.fPeace || CFG.fAlly) ? fightTarget(G) : null;\n");
fs.writeFileSync('aitest/engine_t39.js', h);
console.log('engine_t39 built');
