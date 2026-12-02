// Builds engine_t.js from engine.js: the trial switches for the 2026-11-22 review.
//   strike  a court picks its war and masses for it in peace, then attacks without warning (the attack declares war)
//   opp     a neighbour's thinly held rich border land counts towards choosing that war
//   guard2  garrisons sized by the province's worth, the player counted as able to strike in peace,
//           and men moved in from next door to a threatened province before any attack
//   mass    attacks sized by the men needed, not a share of the army, so the main army stays together
//   raid2   at war, provinces left almost empty are taken with a small party
// node aitest/mk_t.js [in] [out]
var fs = require('fs');
var IN = process.argv[2] || 'engine.js', OUT = process.argv[3] || 'engine_t.js';
var s = fs.readFileSync(IN, 'utf8');
function r(a, b) { var n = s.split(a).length - 1; if (n !== 1) throw new Error('match ' + n + ': ' + a.slice(0, 80)); s = s.replace(a, function () { return b; }); }

// CFG for the switches.
r("    aiCrusadeAttacks: 2,",
  "    aiIntentTurns: 8,                       // strike: a war planned in peace is given up after this many turns without an attack\n" +
  "    aiOpp: 0.12,                            // opp: weight of a neighbour's open border land in choosing a war\n" +
  "    aiPlayerMenace: 0.3,                    // guard2, from Extremely Hard: the least chance the player strikes a border province in peace\n" +
  "    aiGuardWorth: 0.35,                     // guard2: the garrison grows by this share for each average province of worth above the realm's mean\n" +
  "    aiRaidOdds: 0.85,                       // raid2: a small party goes when it would take the garrison alone at these odds\n" +
  "    aiCrusadeAttacks: 2,");

// strike: the war is planned in diplomacy, not declared.
r("  function aiDiplomacy(G, f) {\n    var F = G.factions[f], P = F.pers, th = G.threat || {};",
  "  function intentOf(G, f) {\n" +
  "    var F = G.factions[f], I = F.intent;\n" +
  "    if (!I || !aiv(G, f, 'strike')) return null;\n" +
  "    if (G.clone && G.planner !== f) return null;   // another court's plan is not seen\n" +
  "    var o = I.o;\n" +
  "    if (!G.factions[o] || !G.factions[o].alive || atWar(G, f, o) || allied(G, f, o) || G.truces[pairKey(f, o)] || G.turn - I.since > CFG.aiIntentTurns) return null;\n" +
  "    return o;\n" +
  "  }\n" +
  "  function aiDiplomacy(G, f) {\n    var F = G.factions[f], P = F.pers, th = G.threat || {};\n" +
  "    if (F.intent && intentOf(G, f) == null) F.intent = null;");
r("    h = fullHegemon(G);\n\n    // No new war while one is being fought on our borders, except a coalition.\n    var best = null, bestScore = 0, bestCoalition = false;",
  "    h = fullHegemon(G);\n    if (F.intent) return;   // strike: a war is already planned\n\n    // No new war while one is being fought on our borders, except a coalition.\n    var best = null, bestScore = 0, bestCoalition = false;");
r("        var ratio = myS / theirS;\n        if (G.turn < gene(G, f, 'firstWarTurn') || G.rel[f][o] > gene(G, f, 'friendGuard') || ratio < gene(G, f, 'warRatio') - gene(G, f, 'warAggr') * P.aggression) return;\n        score = P.aggression * Math.min(ratio - 1, 2) * gene(G, f, 'warGain') - G.rel[f][o] / 100 + gene(G, f, 'warAllies') * alliesIn + gene(G, f, 'warBusy') * busy;",
  "        var ratio = myS / theirS, opp = aiv(G, f, 'opp') ? openLand(G, f, o) : 0;\n        if (G.turn < gene(G, f, 'firstWarTurn') || G.rel[f][o] > gene(G, f, 'friendGuard') || (ratio < gene(G, f, 'warRatio') - gene(G, f, 'warAggr') * P.aggression && !(opp >= 8 && ratio > 0.8))) return;\n        score = P.aggression * Math.min(ratio - 1, 2) * gene(G, f, 'warGain') - G.rel[f][o] / 100 + gene(G, f, 'warAllies') * alliesIn + gene(G, f, 'warBusy') * busy + CFG.aiOpp * opp;");
r("    if (best && G.rand() < chance) declareWar(G, f, best, { coalition: bestCoalition });\n  }",
  "    if (best && aiv(G, f, 'opp') && !bestCoalition) chance = Math.max(chance, Math.min(0.6, CFG.aiOpp * openLand(G, f, best) * 0.5));\n" +
  "    if (best && G.rand() < chance) {\n" +
  "      if (aiv(G, f, 'strike')) F.intent = { o: best, since: G.turn, coalition: bestCoalition };\n" +
  "      else declareWar(G, f, best, { coalition: bestCoalition });\n" +
  "    }\n  }\n" +
  "  // opp: worth of o's border land next to f that f's men next door would take at good odds.\n" +
  "  function openLand(G, f, o) {\n" +
  "    var v = 0;\n" +
  "    G.provinces.forEach(function (q) {\n" +
  "      if (q.owner !== o) return;\n" +
  "      var s = 0;\n" +
  "      q.adj.forEach(function (j) { var p = G.provinces[j]; if (p.owner === f) s += attackStrength(availableArmy(p), p.q, q.u) * 0.6; });\n" +
  "      if (s > 0 && winProb(s, defendStrength(q.u, q.q, null, boostOf(G, o)) * wall(q)) >= 0.85) v += q.wealth + q.level;\n" +
  "    });\n" +
  "    return v;\n" +
  "  }");

// guard2: the player can strike without warning; worth-weighted garrisons.
r("    var w = G.truces[pairKey(f, o)] ? 0.05 : 0.1;\n    var r = G.rel[o][f];",
  "    var w = G.truces[pairKey(f, o)] ? 0.05 : 0.1;\n    if (((G.factions[o].isPlayer && DIFFS.indexOf(G.difficulty) >= 4) || aiv(G, f, 'wary2')) && !G.truces[pairKey(f, o)] && aiv(G, f, 'guard2')) w = CFG.aiPlayerMenace;\n    var r = G.rel[o][f];");
r("    var P = G.factions[f].pers, t = threatAt(G, f, p);\n    return t > 0 ? t * (gene(G, f, 'garrisonBase') + gene(G, f, 'garrisonCaution') * P.caution) / wall(p) : 0;",
  "    var P = G.factions[f].pers, t = threatAt(G, f, p);\n    if (t > 0 && aiv(G, f, 'guard2')) t *= worthFactor(G, f, p);\n    return t > 0 ? t * (gene(G, f, 'garrisonBase') + gene(G, f, 'garrisonCaution') * P.caution) / wall(p) : 0;");
r("  // The defence an attack should expect when it lands:",
  "  // guard2: a province worth more than the realm's average keeps a bigger garrison.\n" +
  "  function worthFactor(G, f, p) {\n" +
  "    var n = 0, s = 0;\n" +
  "    G.provinces.forEach(function (q) { if (q.owner === f) { n++; s += q.wealth + q.level; } });\n" +
  "    if (!n) return 1;\n" +
  "    return clamp(1 + CFG.aiGuardWorth * ((p.wealth + p.level) / (s / n) - 1), 0.8, 1.8);\n" +
  "  }\n" +
  "  // The defence an attack should expect when it lands:");

// strike in the military plan: the planned victim's land is a target.
r("    function hostileTargets() {\n      var targets = {};\n      owned(G, f).forEach(function (p) {\n        p.adj.forEach(function (j) {\n          var q = G.provinces[j];\n          if (q.owner !== f && hostile(G, f, q.owner)) targets[j] = true;",
  "    var intent = intentOf(G, f);\n" +
  "    function foe(o) { return hostile(G, f, o) || (intent != null && o === intent); }\n" +
  "    function hostileTargets() {\n      var targets = {};\n      owned(G, f).forEach(function (p) {\n        p.adj.forEach(function (j) {\n          var q = G.provinces[j];\n          if (q.owner !== f && foe(q.owner)) targets[j] = true;");
r("        if (t.owner !== REBELS && atWar(G, f, t.owner)) value *= 1 + gene(G, f, 'raid') * clamp(1 - 2 * D / tot, 0, 1);",
  "        if (t.owner !== REBELS && (atWar(G, f, t.owner) || t.owner === intent)) value *= 1 + gene(G, f, 'raid') * clamp(1 - 2 * D / tot, 0, 1);");
r("      else if (t.owner !== REBELS && atWar(G, f, t.owner)) sc *= gene(G, f, 'warFocus');",
  "      else if (t.owner !== REBELS && (atWar(G, f, t.owner) || t.owner === intent)) sc *= gene(G, f, 'warFocus');");
// The lookahead knows whose plan it is testing.
r("    var base = cloneState(G);\n    predictOthers(base, f);",
  "    var base = cloneState(G); base.planner = f;\n    predictOthers(base, f);");
r("        var C = cloneState(base);\n        C.orders = predicted.map",
  "        var C = cloneState(base); C.planner = f;\n        C.orders = predicted.map");

// guard2: before attacking, men from next door move into a threatened province, the most valuable first.
r("    // 1. Attack orders, best prizes first, pooling troops from every adjacent province.",
  "    if (aiv(G, f, 'guard2')) {\n" +
  "      owned(G, f).map(function (p) { return { p: p, gap: need[p.i] - holding(p) }; })\n" +
  "        .filter(function (x) { return x.gap > 0.5 && threatAt(G, f, x.p) > 0; })\n" +
  "        .sort(function (a, b) { return b.gap * (b.p.wealth + b.p.level) - a.gap * (a.p.wealth + a.p.level); })\n" +
  "        .forEach(function (x) {\n" +
  "          var gap = x.gap;\n" +
  "          x.p.adj.forEach(function (k) {\n" +
  "            var q = G.provinces[k];\n" +
  "            if (gap <= 0 || q.owner !== f || (q.wealth + q.level) > (x.p.wealth + x.p.level) && need[k] > 0) return;\n" +
  "            var u = spare(q), send = {};\n" +
  "            ATTACKERS.slice().reverse().forEach(function (kk) { var have = u[kk] || 0, v = UNITS[kk].def * qualityMult(q.q); while (have > 0 && gap > 0) { send[kk] = (send[kk] || 0) + 1; have--; gap -= v; } });\n" +
  "            if (total(send)) addOrder(G, f, k, x.p.i, send);\n" +
  "          });\n" +
  "        });\n" +
  "    }\n" +
  "    // 1. Attack orders, best prizes first, pooling troops from every adjacent province.");

// mass: the smallest share of the pool that does the job.
r("      for (var x = 0.4; x < 1 && pl.lead == null; x += 0.1) {",
  "      for (var x = aiv(G, f, 'mass') ? 0.1 : 0.4; x < 1 && pl.lead == null; x += aiv(G, f, 'mass') ? 0.05 : 0.1) {");

// raid2: after the main attacks, small parties for nearly empty enemy land.
r("    // The leader keeps out of harm's way: from a province that may well fall,",
  "    if (aiv(G, f, 'raid2') && !opts.noAttack) {\n" +
  "      hostileTargets().forEach(function (j) {\n" +
  "        var t = G.provinces[j];\n" +
  "        if (chosen[j] || t.owner === REBELS || !(atWar(G, f, t.owner) || t.owner === intent) || (opts.skip && opts.skip.indexOf(j) >= 0)) return;\n" +
  "        var D0 = defendStrength(t.u, t.q, null, boostOf(G, t.owner)) * wall(t);\n" +
  "        var best = null;\n" +
  "        t.adj.forEach(function (k) {\n" +
  "          var p = G.provinces[k];\n" +
  "          if (p.owner !== f) return;\n" +
  "          var free = orderableArmy(G, k); delete free.lead;\n" +
  "          var keep = need[k] * 0.6, stay = subArmy(copyArmy(p.u), reservedArmy(G, k)); delete stay.lead;\n" +
  "          var D = defendStrength(stay, p.q, null), send = {}, qm = qualityMult(p.q);\n" +
  "          for (var a = 0; a < ATTACKERS.length; a++) {\n" +
  "            var kk = ATTACKERS[a], have = free[kk] || 0, v = UNITS[kk].def * qm;\n" +
  "            while (have > 0 && D - v >= keep && winProb(attackStrength(send, p.q, t.u, boostOf(G, f)), D0) < CFG.aiRaidOdds) { send[kk] = (send[kk] || 0) + 1; have--; D -= v; }\n" +
  "          }\n" +
  "          if (total(send) && winProb(attackStrength(send, p.q, t.u, boostOf(G, f)), D0) >= CFG.aiRaidOdds && (!best || total(send) < total(best.u))) best = { k: k, u: send };\n" +
  "        });\n" +
  "        if (best) { addOrder(G, f, best.k, j, best.u); chosen[j] = true; attacked.push(j); }\n" +
  "      });\n" +
  "    }\n" +
  "    // The leader keeps out of harm's way: from a province that may well fall,");

// strike: joining a coalition is planned too, and the attack that opens the war counts as joining it.
r("    if (h && h !== f && !atWar(G, f, h) && !G.truces[pairKey(f, h)] && !allied(G, f, h) && borders(G, f, h)) {",
  "    if (h && h !== f && !atWar(G, f, h) && !G.truces[pairKey(f, h)] && !allied(G, f, h) && borders(G, f, h) && !F.intent) {");
r("declareWar(G, f, h, { coalition: true }); return; }",
  "if (aiv(G, f, 'strike')) F.intent = { o: h, since: G.turn, coalition: true }; else declareWar(G, f, h, { coalition: true }); return; }");
r("      if (d !== REBELS && !atWar(G, a.f, d) && G.factions[d].alive) declareWar(G, a.f, d);",
  "      if (d !== REBELS && !atWar(G, a.f, d) && G.factions[d].alive) { var I = G.factions[a.f].intent; declareWar(G, a.f, d, I && I.o === d && I.coalition ? { coalition: true } : undefined); }");

// cardv2: cards for the whole army are worth what they add to it; a holy war or manned walls only at war;
// a bodyguard more in a bigger realm, which a leader's fall would break up.
r("    if (c.type === 'truce') return truceWorth(G, f);\n    if (CARD_WORTH[c.type])",
  "    if (c.type === 'truce') return truceWorth(G, f);\n" +
  "    if (aiv(G, f, 'cardv2')) {\n" +
  "      if (c.type === 'drill' || c.type === 'masons') return 20 + armyWorth(G, f) * cardSize(G, f, c) * 1.5;\n" +
  "      if (c.type === 'crusade') return enemies(G, f).some(function (e) { return borders(G, f, e); }) ? 20 + armyWorth(G, f) * cardSize(G, f, c) * 0.6 : 25;\n" +
  "      if (c.type === 'fortify') return aiWants(G, f, c) ? 20 + armyWorth(G, f) * cardSize(G, f, c) * 0.5 : 20;\n" +
  "      if (c.type === 'guard') return 60 + 15 * Math.min(size(G, f), 14) * cardLv(c);\n" +
  "    }\n" +
  "    if (CARD_WORTH[c.type])");
r("  // A papal truce for the computer:",
  "  function armyWorth(G, f) { var F = G.factions[f], v = 0; G.provinces.forEach(function (p) { if (p.owner === f) { var u = copyArmy(p.u); delete u.lead; v += armyCost(F, u); } }); return v; }\n" +
  "  // A papal truce for the computer:");

fs.writeFileSync(OUT, s);
console.log('wrote ' + OUT);
