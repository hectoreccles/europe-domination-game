// Version 35: a balance of power among neighbours (the user's request, 2026-11-28), and a fix to the computer's planning.
//   Engine, every level above Easy, every play style: each computer court weighs the powers on its own borders.
//   Its rival is a neighbour that earns balRatio times its income, holds balShare of the income of the court and all
//   its neighbours together, and has grown by balGrow provinces in the last nbWindow turns; or the hegemon on its
//   border once the alarm is full. Its partners are the other courts that border that rival or fight it. Then:
//     balPeace   it settles its wars with partners (they accept after 2 turns), starts none on them, starts no other
//                war while it fights the rival, allies with partners readily and never with the rival
//     balDrift   each turn it warms to partners (up to 40) and sours on the rival (down to -60)
//     balGuard   it reads the rival's border armies as at least this likely to strike
//     balRally   when the rival declares war on anyone, it joins in with this chance
//     balStrike  while the rival fights another court on its borders, it plans a strike once the rival's land next
//                door that its men would take at good odds is worth this much
//     balHold    no peace with the rival while the courts fighting it have this share of its strength, unless it
//                has just lost land to it
//   Tested as trial engine t39 (aitest/mk_t39.js, variant B4) and t40 (hitFix): neutral on difficulty.
//   Planning fix: aiMilitaryLookahead meant a court under attack never to choose to hold back or play safe, but an
//   inner var hit hid the outer one, so the rule never worked. The inner one is renamed.
//   node aitest/mk_v35.js      (run in game4/, from index_v34.html and engine_v34.js)
var fs = require('fs'), h = fs.readFileSync('index_v34.html', 'utf8'), e = fs.readFileSync('engine_v34.js', 'utf8');
function q(a, b) { var n = h.split(a).length - 1; if (n !== 1) throw new Error('page match ' + n + ': ' + a.slice(0, 80)); h = h.replace(a, function () { return b; }); }
function qe(a, b) { var n = e.split(a).length - 1; if (n !== 1) throw new Error('engine match ' + n + ': ' + a.slice(0, 80)); e = e.replace(a, function () { return b; }); }

// ---- engine
qe("    nbWindow: 12,", "    nbWindow: 12,\n" +
   "    // Balance among neighbours (Version 35): set bal 0 to turn it all off.\n" +
   "    bal: 1, balRatio: 1.5, balShare: 0.4, balGrow: 2, balPeace: 1, balDrift: 1, balGuard: 0.5, balRally: 0.5, balStrike: 4, balHold: 0.5,");
qe("  function dominance(G, f) {",
   "  // A court's rival among its neighbours (or null), worked out once a turn.\n" +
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
   "  // x shares f's rival: it borders the rival or fights it.\n" +
   "  function balPartner(G, f, x) { var R = balRival(G, f); return !!R && x !== R && x !== f && G.factions[x].alive && !G.factions[x].isPlayer && (borders(G, x, R) || atWar(G, x, R)); }\n" +
   "  function dominance(G, f) {");
// Peace: partners settle, the rival is held to its war.
qe("    var w = G.wars[pairKey(a, b)];\n    if (!w) return false;\n    if (G.turn - w.since < 4) return false;\n",
   "    var w = G.wars[pairKey(a, b)];\n    if (!w) return false;\n" +
   "    if (CFG.balPeace && G.turn - w.since >= 2 && balPartner(G, b, a)) return true;\n" +
   "    if (CFG.balHold && balRival(G, b) === a && coalitionAgainst(G, a) > CFG.balHold * factionStrength(G, a) && !((G.factions[b].lastLoss[a] || -99) > G.turn - 3)) return false;\n" +
   "    if (G.turn - w.since < 4) return false;\n");
qe("      var refocus = h && h !== f && e !== h && (atWar(G, f, h) || borders(G, f, h));\n",
   "      var refocus = h && h !== f && e !== h && (atWar(G, f, h) || borders(G, f, h));\n" +
   "      if (CFG.balPeace && balPartner(G, f, e)) refocus = true;\n" +
   "      if (CFG.balHold && balRival(G, f) === e && coalitionAgainst(G, e) > CFG.balHold * factionStrength(G, e) && !((F.lastLoss[e] || -99) > G.turn - 3)) return;\n");
// No war of choice on partners, nor any other while fighting the rival.
qe("    var best = null, bestScore = 0, bestCoalition = false;\n    others.forEach(function (o) {\n      if (atWar(G, f, o) || G.truces[pairKey(f, o)] || !borders(G, f, o)) return;\n",
   "    var best = null, bestScore = 0, bestCoalition = false;\n    others.forEach(function (o) {\n      if (atWar(G, f, o) || G.truces[pairKey(f, o)] || !borders(G, f, o)) return;\n" +
   "      if (CFG.balPeace && balPartner(G, f, o)) return;\n" +
   "      if (CFG.balPeace && balRival(G, f) && o !== balRival(G, f) && atWar(G, f, balRival(G, f))) return;\n");
// Alliances.
qe("    var r = G.rel[b][a], TA = threatOf(G, b), h = TA.h;\n",
   "    var r = G.rel[b][a], TA = threatOf(G, b), h = TA.h;\n" +
   "    if (CFG.balPeace && balRival(G, b)) { if (a === balRival(G, b)) return false; if (balPartner(G, b, a) && r >= -20) return true; }\n");
// The strike on a busy rival.
qe("    // Balance of power: join the war on the hegemon when the coalition can match it.\n",
   "    // Balance among neighbours: strike the rival while it is busy with another court on its borders.\n" +
   "    var BR = CFG.balStrike ? balRival(G, f) : null;\n" +
   "    if (BR && !atWar(G, f, BR) && !G.truces[pairKey(f, BR)] && !allied(G, f, BR) && !F.intent && enemies(G, BR).some(function (x) { return x !== f && borders(G, x, BR); }) && openLand(G, f, BR) >= CFG.balStrike) {\n" +
   "      if (aiv(G, f, 'strike')) F.intent = { o: BR, since: G.turn, coalition: true }; else declareWar(G, f, BR, { coalition: true });\n" +
   "      return;\n" +
   "    }\n" +
   "    // Balance of power: join the war on the hegemon when the coalition can match it.\n");
// The rally on a rival's new war.
qe("    if (!opts.defensive && !opts.coalition && !opts.schism) rally(G, a, b);\n",
   "    if (!opts.defensive && !opts.coalition && !opts.schism) rally(G, a, b);\n" +
   "    if (CFG.balRally && !opts.defensive && !opts.coalition && !opts.schism) G.order.forEach(function (x) {\n" +
   "      if (x === a || x === b || balRival(G, x) !== a || atWar(G, x, a) || allied(G, x, a) || G.truces[pairKey(x, a)]) return;\n" +
   "      if (G.rand() < CFG.balRally) declareWar(G, x, a, { coalition: true, noCall: true });\n" +
   "    });\n");
// The guard.
qe("    var r = G.rel[o][f];\n    if (r < -40) w = Math.max(w, 0.5);",
   "    if (CFG.balGuard && o === balRival(G, f)) w = Math.max(w, CFG.balGuard);\n" +
   "    var r = G.rel[o][f];\n    if (r < -40) w = Math.max(w, 0.5);");
// Drift, at the start of the computer's turns.
qe("    var ais = shuffle(G, G.order.filter(function (f) { return G.factions[f].alive && !G.factions[f].isPlayer && !G.factions[f].external; }));\n    ais.forEach(function (f) {\n      if (!G.factions[f].alive || G.winner) return;\n      aiDiplomacy(G, f);",
   "    if (CFG.balDrift) G.order.forEach(function (x) {\n" +
   "      var R = balRival(G, x); if (!R) return;\n" +
   "      G.order.forEach(function (y) { if (balPartner(G, x, y) && G.rel[x][y] < 40) changeRel(G, x, y, CFG.balDrift); });\n" +
   "      if (G.rel[x][R] > -60) changeRel(G, x, R, -CFG.balDrift);\n" +
   "    });\n" +
   "    var ais = shuffle(G, G.order.filter(function (f) { return G.factions[f].alive && !G.factions[f].isPlayer && !G.factions[f].external; }));\n    ais.forEach(function (f) {\n      if (!G.factions[f].alive || G.winner) return;\n      aiDiplomacy(G, f);");
// The planning fix.
qe("        var hit = aiMilitary(C, f, opts);\n        if (vi === 0 && s === 0) firstTarget = hit[0] != null ? hit[0] : null;\n",
   "        var took = aiMilitary(C, f, opts);\n        if (vi === 0 && s === 0) firstTarget = took[0] != null ? took[0] : null;\n");

// ---- page
q("VERSION = 34;", "VERSION = 35;");
q("the others also settle their own wars to face it and refuse it peace while the coalition is strong.</li></ul></li></ul>';",
  "the others also settle their own wars to face it and refuse it peace while the coalition is strong.</li>' +\n" +
  "      '<li><b>Among neighbours</b> each computer court also weighs the powers on its own borders. Its <b>rival</b> is a neighbour that earns ' + C.balRatio + '× its income, holds ' + Math.round(C.balShare * 100) + '% of the income of the court and all its neighbours together, and has grown by ' + C.balGrow + ' or more provinces in the last ' + C.nbWindow + ' turns; the hegemon on its border is its rival too. The court then seeks peace with the other courts that border that rival or fight it, grants them peace after 2 turns of war, starts no war on them, allies with them readily and never with the rival. Each turn it warms to them and sours on the rival. It guards its border with the rival, starts no other war while fighting it, may join in when the rival declares war on anyone, and strikes at the rival while it fights another neighbour if the rival’s land next door is thinly held. It refuses the rival peace while the courts at war with it have ' + Math.round(C.balHold * 100) + '% of its strength, unless it has just lost land to it. You can be a court’s rival.</li></ul></li></ul>';");
q("Before moving, each computer power tries several plans on copies of the game, two turns ahead, assuming everyone (you included) makes the standard move.</li></ul>';",
  "Before moving, each computer power tries several plans on copies of the game, two turns ahead, assuming everyone (you included) makes the standard move. A power under attack never picks the plans that hold back or play safe.</li></ul>';");
if (h.indexOf('`') >= 0) throw new Error('backtick in index.html');
fs.writeFileSync('engine.js', e); fs.writeFileSync('engine_v35.js', e);
fs.writeFileSync('index.html', h); fs.writeFileSync('index_v35.html', h);
console.log('Version 35 built');
