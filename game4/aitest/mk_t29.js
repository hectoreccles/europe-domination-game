// Trial switches of the 2026-11-25 study (Cunning on Very Hard felt too easy against an early snowball):
//   rise  a court sees Europe's top earner as the danger from CFG.riseLow of the map's income, before the balance of
//         power does at balanceLow, and acts on it as on a hegemon: joins wars on it, sides with its victims, stops
//         squabbling, arms on its border, holds out for peace, refuses it alliances
//   hunt  a province holding an enemy leader is worth part of his realm, times the chance he falls; all-in attacks on him
//   node  node aitest/mk_t29.js IN OUT
var fs = require('fs'), IN = process.argv[2], OUT = process.argv[3], s = fs.readFileSync(IN, 'utf8');
function r(a, b) { var n = s.split(a).length - 1; if (n !== 1) throw new Error('match ' + n + ': ' + a.slice(0, 90)); s = s.replace(a, function () { return b; }); }
r("    aiPlayerMenace: 0.3,", "    riseLow: 0.12,                          // rise: a court starts to fear the top earner at this share of the map's income...\n    riseHigh: 0.22,                         // ...and fears it fully here\n    aiHunt: 0.5,                            // hunt: an enemy leader's province is worth this share of his realm, times the chance he falls\n    aiPlayerMenace: 0.3,");
r("  // How close a faction is to becoming hegemon: its share of the map's income, and\n",
  "  // The power court f fears as Europe's leader, and how much: the hegemon and alarm(G), or with rise the top earner\n" +
  "  // from riseLow, whichever alarms it more.\n" +
  "  function threatOf(G, f) {\n" +
  "    var h = balanced(G) ? G.hegemon : null, a = h ? alarm(G) : 0;\n" +
  "    if (f && balanced(G) && aiv(G, f, 'rise')) {\n" +
  "      if (!G._rise || G._rise.turn !== G.turn) {\n" +
  "        var best = null; G.order.forEach(function (o) { if (G.factions[o].alive && (!best || income(G, o) > income(G, best))) best = o; });\n" +
  "        var t = best ? hegemonTest(G, best) : null, ra = t && t.ratio >= CFG.balanceRatio ? 2 * clamp((t.share - CFG.riseLow) / (CFG.riseHigh - CFG.riseLow), 0, 1) : 0;\n" +
  "        G._rise = { turn: G.turn, h: ra > 0 ? best : null, a: ra };\n" +
  "      }\n" +
  "      if (G._rise.h && G._rise.a > a) { h = G._rise.h; a = G._rise.a; }\n" +
  "    }\n" +
  "    return { h: h, a: a };\n" +
  "  }\n" +
  "  // How close a faction is to becoming hegemon: its share of the map's income, and\n");
// rally: each neighbour judges for itself
r("    if (!balanced(G) || a !== G.hegemon) return;\n    var odds = CFG.rallyOdds * alarm(G);\n    G.order.forEach(function (x) {\n      var X = G.factions[x];\n",
  "    if (!balanced(G)) return;\n    G.order.forEach(function (x) {\n      var X = G.factions[x], T = threatOf(G, x);\n      if (T.h !== a) return;\n      var odds = CFG.rallyOdds * T.a;\n");
// alliances
r("    var r = G.rel[b][a], h = G.hegemon;\n    if (balanced(G) && h) {\n      if (a === h || b === h) return r >= 35 + 35 * alarm(G);",
  "    var r = G.rel[b][a], TA = threatOf(G, b), h = TA.h;\n    if (h) {\n      if (a === h || b === h) return r >= 35 + 35 * TA.a;");
r("    var h = balanced(G) ? G.hegemon : null;\n    if (h && h !== a && h !== b && G.factions[h].alive) return { why: 'leader', against: h };",
  "    var h = threatOf(G, a).h;\n    if (h && h !== a && h !== b && G.factions[h].alive) return { why: 'leader', against: h };");
// peace
r("    if (fullHegemon(G) === a && coalitionAgainst(G, a) > 0.5 * factionStrength(G, a)) return false;\n    // Rivals both facing the hegemon settle their own quarrel.\n    var h = fullHegemon(G);",
  "    var TP = threatOf(G, b), fh = TP.a >= 1 ? TP.h : null;\n    if (fh === a && coalitionAgainst(G, a) > 0.5 * factionStrength(G, a)) return false;\n    // Rivals both facing the hegemon settle their own quarrel.\n    var h = fh;");
// diplomacy
r("    allies(G, f).forEach(function (o) {\n      if (G.rel[f][o] < -20 && G.rand() < 0.3) breakAlliance(G, f, o);\n      else if (balanced(G) && o === G.hegemon && G.rand() < 0.2 * alarm(G)) breakAlliance(G, f, o);",
  "    var TH = threatOf(G, f);\n    allies(G, f).forEach(function (o) {\n      if (G.rel[f][o] < -20 && G.rand() < 0.3) breakAlliance(G, f, o);\n      else if (TH.h && o === TH.h && G.rand() < 0.2 * TH.a) breakAlliance(G, f, o);");
r("    var h = balanced(G) && G.hegemon;\n", "    var h = TH.h;\n");
r("if (c > factionStrength(G, h) * CFG.balanceJoin && G.rand() < 0.35 * alarm(G))", "if (c > factionStrength(G, h) * CFG.balanceJoin && G.rand() < 0.35 * TH.a)");
r("    h = fullHegemon(G);\n    if (F.intent) return;", "    h = TH.a >= 1 ? TH.h : null;\n    if (F.intent) return;");
// arms
r("    if (balanced(G) && G.hegemon && G.hegemon !== f && borders(G, f, G.hegemon)) wantMen *= 1 + (CFG.armsBoost - 1) * alarm(G);",
  "    var TW = threatOf(G, f);\n    if (TW.h && TW.h !== f && borders(G, f, TW.h)) wantMen *= 1 + (CFG.armsBoost - 1) * TW.a;");
// targets
r("    var chosen = {}, attacked = [];\n", "    var chosen = {}, attacked = [], TM = threatOf(G, f);\n");
r("          if (t.owner === G.hegemon) value *= 1 + (CFG.focusLeader - 1) * alarm(G);", "          if (t.owner === TM.h) value *= 1 + (CFG.focusLeader - 1) * TM.a;");
r("      if (balanced(G) && t.owner === G.hegemon) sc *= 1 + (CFG.focusLeader - 1) * alarm(G);", "      if (TM.h && t.owner === TM.h) sc *= 1 + (CFG.focusLeader - 1) * TM.a;");
// hunt
r("        plans.push({ t: j, srcs: srcs, tot: tot, men: men, D: D, value: value, lead: withLead });",
  "        var hunt = aiv(G, f, 'hunt') && t.owner !== REBELS && t.u.lead;\n        if (hunt) { var realm = 0; owned(G, t.owner).forEach(function (q) { realm += q.wealth + q.level; }); value += CFG.aiHunt * wp * wp * realm; }\n        plans.push({ t: j, srcs: srcs, tot: tot, men: men, D: D, value: value, lead: withLead, hunt: hunt });");
r("x < 1 && pl.lead == null; x +=", "x < 1 && pl.lead == null && !pl.hunt; x +=");
r("      if (TM.h && t.owner === TM.h) sc *= 1 + (CFG.focusLeader - 1) * TM.a;\n",
  "      if (TM.h && t.owner === TM.h) sc *= 1 + (CFG.focusLeader - 1) * TM.a;\n      if (aiv(G, f, 'hunt') && t.owner !== REBELS && t.u.lead) sc *= 1 + CFG.aiHunt;\n");
// nbr: a court fears a neighbour that has grown fast lately (CFG.nbGrow provinces in nbWindow turns) and earns nbLow to
// nbHigh times its own income, and acts on it as on a hegemon, whatever that neighbour's share of Europe.
r("    aiHunt: 0.5,", "    nbLow: 1.5,                             // nbr: a fast-growing neighbour with this many times our income starts to alarm us...\n    nbHigh: 3,                              // ...fully at this many\n    nbGrow: 4,                              // nbr: provinces gained in nbWindow turns that make a neighbour fast-growing\n    nbWindow: 12,\n    aiHunt: 0.5,");
r("      if (G._rise.h && G._rise.a > a) { h = G._rise.h; a = G._rise.a; }\n    }\n",
  "      if (G._rise.h && G._rise.a > a) { h = G._rise.h; a = G._rise.a; }\n    }\n" +
  "    if (f && balanced(G) && aiv(G, f, 'nbr') && G.factions[f].alive) {\n" +
  "      var NB = G._nbr = G._nbr && G._nbr.turn === G.turn ? G._nbr : { turn: G.turn };\n" +
  "      if (!NB[f]) {\n" +
  "        var past = G.history[Math.max(0, G.history.length - 1 - CFG.nbWindow)], mi = income(G, f) + 1, nb = { h: null, a: 0 };\n" +
  "        G.order.forEach(function (o) {\n" +
  "          if (o === f || !G.factions[o].alive || !past || size(G, o) - (past.sizes[o] || 0) < CFG.nbGrow || !borders(G, f, o)) return;\n" +
  "          var na = 2 * clamp((income(G, o) / mi - CFG.nbLow) / (CFG.nbHigh - CFG.nbLow), 0, 1);\n" +
  "          if (na > nb.a) nb = { h: o, a: na };\n" +
  "        });\n" +
  "        NB[f] = nb;\n" +
  "      }\n" +
  "      if (NB[f].h && NB[f].a > a) { h = NB[f].h; a = NB[f].a; }\n" +
  "    }\n");
// escort: while the realm is calm the leader travels to the province where the army gathers (F.stage), when it looks
// safe enough there (havenScore at most CFG.aiEscortSafe), so that he can ride into the next attack and win cards.
r("    aiHunt: 0.5,", "    aiEscortSafe: 0.3,                      // escort: the leader joins the army where it gathers when it is at most this likely to be caught there\n    aiHunt: 0.5,");
r("        if (go != null) addOrder(G, f, la, go, { lead: 1 });\n      }\n    }\n",
  "        if (go != null) addOrder(G, f, la, go, { lead: 1 });\n      }\n" +
  "      else if (aiv(G, f, 'escort') && F.stage != null && F.stage !== la && G.provinces[F.stage].owner === f && havenScore(G, f, F.stage, depth) <= CFG.aiEscortSafe) {\n" +
  "        var rd = roadThrough(G, f, la, F.stage);\n" +
  "        if (rd && rd.length > 1 && havenScore(G, f, rd[1], depth) <= Math.max(CFG.aiEscortSafe, here)) addOrder(G, f, la, rd[1], { lead: 1 });\n" +
  "      }\n" +
  "    }\n");
fs.writeFileSync(OUT, s);
console.log('wrote ' + OUT);
