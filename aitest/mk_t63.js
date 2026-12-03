// Trial engine engine_t63.js from engine_t61.js: the campaign, the way a strong human plays. Switch aiv 'camp'
// (per power: F.aiv.camp, or CFG.ai_camp for all), so it can be given to the bot (botv) or the courts (aiv=).
//   1. The king rides into any attack he makes at least CFG.campOdds likely, and his attack is chosen first.
//   2. The next objective is picked near the king (score / (1 + campNear x his distance to it)), the army gathers
//      at the province next to it closest to him, and he goes there too when its danger is at most campSafe.
//   3. He leaves a province for safety only when its danger passes campFlee.
//   4. Never idle: with no war on its borders, the power declares war on its weakest neighbour (at least campRatio
//      times weaker) with chance campWarP a turn, and makes no peace with a foe campRatio times weaker that is not
//      taking its land.
// Probe: CPROBE.S.lt also counts turns with no target at all (noT) and the king's distance to the front (k1: within a step).
var fs = require('fs'), e = fs.readFileSync('aitest/engine_t61.js', 'utf8');
function qe(a, b) { var n = e.split(a).length - 1; if (n !== 1) throw new Error('engine match ' + n + ': ' + a.slice(0, 80)); e = e.replace(a, function () { return b; }); }
var K = "aiv(G, f, 'camp')";
qe("cPrey: 0, cPreyR: 1, cPreyP: 0.5, cGang: 0,", "cPrey: 0, cPreyR: 1, cPreyP: 0.5, cGang: 0, campOdds: 0.9, campNear: 1, campSafe: 0.6, campFlee: 0.9, campRatio: 1.3, campWarP: 0.35,");
// 1. Ride threshold and the king's attack first.
qe("o1.wp >= (CFG.cLead && f !== G.player ? CFG.cLead : gene(G, f, 'leaderOdds'))",
  "o1.wp >= (" + K + " ? CFG.campOdds : CFG.cLead && f !== G.player ? CFG.cLead : gene(G, f, 'leaderOdds'))");
qe("      var pl = plans[0];\n",
  "      var pl = plans[0];\n      if (" + K + ") { var kpl = plans.filter(function (x) { return x.lead != null; })[0]; if (kpl) pl = kpl; }\n");
// 3. Leaving for safety.
qe("      if (here > (CFG.kStay && f !== G.player ? CFG.kStay : gene(G, f, 'leaderSafe'))) {",
  "      if (here > (" + K + " ? CFG.campFlee : CFG.kStay && f !== G.player ? CFG.kStay : gene(G, f, 'leaderSafe'))) {");
// 2. Objective near the king, staging beside it, the king goes there.
qe("    var best = null, bestScore = -1;\n    hostileTargets().forEach(function (j) {\n      var t = G.provinces[j];\n",
  "    var best = null, bestScore = -1, camp = " + K + " && la != null && !pinned, kd = {};\n" +
  "    if (camp) { kd[la] = 0; var kq = [la]; while (kq.length) { var ki = kq.shift(); G.provinces[ki].adj.forEach(function (j) { if (G.provinces[j].owner === f && kd[j] == null) { kd[j] = kd[ki] + 1; kq.push(j); } }); } }\n" +
  "    function kdTo(j) { var m = 99; G.provinces[j].adj.forEach(function (k) { if (kd[k] != null && kd[k] < m) m = kd[k]; }); return m; }\n" +
  "    hostileTargets().forEach(function (j) {\n      var t = G.provinces[j];\n");
qe("      if (aiv(G, f, 'hunt') && t.owner !== REBELS && t.u.lead) sc *= 1 + CFG.aiHunt;\n      if (sc > bestScore) { bestScore = sc; best = j; }",
  "      if (aiv(G, f, 'hunt') && t.owner !== REBELS && t.u.lead) sc *= 1 + CFG.aiHunt;\n      if (camp) sc /= 1 + CFG.campNear * kdTo(j);\n      if (sc > bestScore) { bestScore = sc; best = j; }");
qe("      if (p.owner === f && (!stage || provStrength(p) > provStrength(stage))) stage = p;",
  "      if (p.owner !== f) return;\n      if (camp && kd[k] != null) { if (!stage || kd[stage.i] == null || kd[k] < kd[stage.i] || kd[k] === kd[stage.i] && provStrength(p) > provStrength(stage)) stage = p; return; }\n" +
  "      if (!stage || (!camp || kd[stage.i] == null) && provStrength(p) > provStrength(stage)) stage = p;");
qe("        if (orderableArmy(G, p.i).lead && havenScore(G, f, step, depth) <= gene(G, f, 'leaderSafe')) u.lead = 1;",
  "        if (orderableArmy(G, p.i).lead && havenScore(G, f, step, depth) <= (camp ? CFG.campSafe : gene(G, f, 'leaderSafe'))) u.lead = 1;");
qe("        addOrder(G, f, p.i, step, u);\n      });\n    return attacked;",
  "        addOrder(G, f, p.i, step, u);\n      });\n" +
  "    if (camp && dist[la] > 0 && orderableArmy(G, la).lead) {   // the king goes on alone to where the army gathers\n" +
  "      var kst = null; G.provinces[la].adj.forEach(function (j) { if (dist[j] === dist[la] - 1 && (kst == null || havenScore(G, f, j, depth) < havenScore(G, f, kst, depth))) kst = j; });\n" +
  "      if (kst != null && havenScore(G, f, kst, depth) <= CFG.campSafe) addOrder(G, f, la, kst, { lead: 1 });\n" +
  "    }\n" +
  "    return attacked;");
// 4. Never idle, and no peace with the weak.
qe("      if (CFG.cHold && f !== G.player && !losing && factionStrength(G, e) * 2 < myS && borders(G, f, e)) return;   // finish a weak foe",
  "      if (CFG.cHold && f !== G.player && !losing && factionStrength(G, e) * 2 < myS && borders(G, f, e)) return;   // finish a weak foe\n" +
  "      if (" + K + " && !losing && factionStrength(G, e) * CFG.campRatio < myS && borders(G, f, e)) return;");
qe("    // No new war while one is being fought on our borders, except a coalition.",
  "    if (" + K + " && !fronts.length && G.turn >= gene(G, f, 'firstWarTurn')) {\n" +
  "      var weak = null, wr = CFG.campRatio;\n" +
  "      others.forEach(function (o) {\n" +
  "        if (atWar(G, f, o) || G.truces[pairKey(f, o)] || allied(G, f, o) || !borders(G, f, o)) return;\n" +
  "        var busy = enemies(G, o).filter(function (x) { return x !== f && borders(G, x, o); }).length, r = myS / ((factionStrength(G, o) + 1) / (1 + 0.6 * busy));\n" +
  "        if (r >= wr) { wr = r; weak = o; }\n" +
  "      });\n" +
  "      if (weak != null && G.rand() < CFG.campWarP) { if (aiv(G, f, 'strike')) F.intent = { o: weak, since: G.turn, coalition: false }; else declareWar(G, f, weak, {}); return; }\n" +
  "    }\n" +
  "    // No new war while one is being fought on our borders, except a coalition.");
// Probe: no target at all, king within a step of the front.
qe("      L1.n++; if (enemies(G, f).some(function (x) { return borders(G, f, x); })) L1.war++;",
  "      L1.n++; if (enemies(G, f).some(function (x) { return borders(G, f, x); })) L1.war++;\n" +
  "      var htg = hostileTargets(); if (!htg.length) L1.noT = (L1.noT || 0) + 1; else { var lz = leaderAt(G, f), near = G.provinces[lz].adj.concat([lz]).some(function (k) { return G.provinces[k].owner === f && G.provinces[k].adj.some(function (j) { return htg.indexOf(j) >= 0; }); }); if (near) L1.k1 = (L1.k1 || 0) + 1; }");
fs.writeFileSync('aitest/engine_t63.js', e);
console.log('engine_t63 built');
