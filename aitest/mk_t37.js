// Trial engine (2026-11-28), from aitest/engine_t36.js (the last stand). Adds switches, all off by default:
//  The fight package, against the "fight target": the last-stand power (lastStand), or with fightHeg 1 also the full
//  hegemon (alarm 1 or more) before that.
//   fPeace: 1    courts at war with the target settle their wars with each other, and start no new ones but on it
//   fAlly: 1     courts at war with the target that share a border ally with each other (room allowing)
//   fNoPeace: 1  no peace with the target, asked or offered (the last stand already bars it)
//   fChest: T    a court at war with the target spends its gold beyond T turns of income: garrisons on the
//                provinces facing the target first (past the usual cap), then men at the front, up to what income keeps
//   fFocus: M    the target's provinces are worth M times more to attack and to stage for
//   fOdds: D     and are attacked at D lower win chance
//  The mid game:
//   hegGuard: W  a court reads the full hegemon's border armies as at least W likely to strike, so it garrisons against it
//   concert: K   when the courts that border the full hegemon and loathe it (rel under -50), with any already at war,
//                have K times its strength, all of them declare together
//   node aitest/mk_t37.js      (run in game4/)
var fs = require('fs'), h = fs.readFileSync('aitest/engine_t36.js', 'utf8');
function q(a, b) { var n = h.split(a).length - 1; if (n !== 1) throw new Error('match ' + n + ': ' + a.slice(0, 80)); h = h.replace(a, function () { return b; }); }
q("    lastStand: 0, noTruceHeg: 0,",
  "    lastStand: 0, noTruceHeg: 0,\n    fightHeg: 0, fPeace: 0, fAlly: 0, fNoPeace: 0, fChest: -1, fFocus: 1, fOdds: 0, hegGuard: 0, concert: 0,   // trials (mk_t37.js)");
q("  function dominance(G, f) {",
  "  function fightTarget(G) { var LS = lastStandOf(G); if (LS) return LS; return CFG.fightHeg ? fullHegemon(G) : null; }\n" +
  "  function peaceBarred(G) { var LS = lastStandOf(G); if (LS) return LS; return CFG.fNoPeace ? fightTarget(G) : null; }\n" +
  "  function dominance(G, f) {");
// endTurn: the concert, then peace and alliances among the courts fighting the target.
q("    var ais = shuffle(G, G.order.filter(function (f) { return G.factions[f].alive && !G.factions[f].isPlayer && !G.factions[f].external; }));\n    ais.forEach(function (f) {\n      if (!G.factions[f].alive || G.winner) return;\n      aiDiplomacy(G, f);",
  "    var CH = !LS && CFG.concert ? fullHegemon(G) : null;\n" +
  "    if (CH) {\n" +
  "      var pot = G.order.filter(function (x) { var X = G.factions[x]; return x !== CH && X.alive && !X.isPlayer && !X.external && !allied(G, x, CH) && !G.truces[pairKey(x, CH)] && (atWar(G, x, CH) || (borders(G, x, CH) && G.rel[x][CH] < -50)); });\n" +
  "      var ps = 0; pot.forEach(function (x) { ps += factionStrength(G, x); });\n" +
  "      if (pot.length >= 2 && ps > CFG.concert * factionStrength(G, CH)) pot.forEach(function (x) { if (!atWar(G, x, CH)) declareWar(G, x, CH, { coalition: true, noCall: true }); });\n" +
  "    }\n" +
  "    var FT = (CFG.fPeace || CFG.fAlly) ? fightTarget(G) : null;\n" +
  "    if (FT) {\n" +
  "      var foes = G.order.filter(function (x) { var X = G.factions[x]; return x !== FT && X.alive && !X.isPlayer && !X.external && atWar(G, x, FT); });\n" +
  "      foes.forEach(function (a) { foes.forEach(function (b) {\n" +
  "        if (a >= b) return;\n" +
  "        if (CFG.fPeace && atWar(G, a, b)) makePeace(G, a, b);\n" +
  "        if (CFG.fAlly && !atWar(G, a, b) && !allied(G, a, b) && borders(G, a, b) && allies(G, a).length < CFG.maxAllies && allies(G, b).length < CFG.maxAllies) formAlliance(G, a, b);\n" +
  "      }); });\n" +
  "    }\n" +
  "    var ais = shuffle(G, G.order.filter(function (f) { return G.factions[f].alive && !G.factions[f].isPlayer && !G.factions[f].external; }));\n    ais.forEach(function (f) {\n      if (!G.factions[f].alive || G.winner) return;\n      aiDiplomacy(G, f);");
// No peace with the target.
q("    var LS0 = lastStandOf(G); if (LS0 && (a === LS0 || b === LS0)) return false;\n",
  "    var LS0 = peaceBarred(G); if (LS0 && (a === LS0 || b === LS0)) return false;\n");
q("        if (lastStandOf(G) === e || lastStandOf(G) === f) return;\n",
  "        var PB = peaceBarred(G); if (PB && (PB === e || PB === f)) return;\n");
// No new war of choice but on the target, for a court already fighting it.
q("    var best = null, bestScore = 0, bestCoalition = false;\n    others.forEach(function (o) {\n      if (atWar(G, f, o) || G.truces[pairKey(f, o)] || !borders(G, f, o)) return;\n",
  "    var best = null, bestScore = 0, bestCoalition = false, FTd = CFG.fPeace ? fightTarget(G) : null;\n    others.forEach(function (o) {\n      if (atWar(G, f, o) || G.truces[pairKey(f, o)] || !borders(G, f, o)) return;\n      if (FTd && o !== FTd && FTd !== f && atWar(G, f, FTd)) return;\n");
// The war chest.
q("      raise(spot, aiMix(G, f, spot, 'attack'), Math.min(F.gold - reserve, room * manCost(F)), null);\n    }\n  }\n",
  "      raise(spot, aiMix(G, f, spot, 'attack'), Math.min(F.gold - reserve, room * manCost(F)), null);\n    }\n" +
  "    var FT1 = CFG.fChest >= 0 ? fightTarget(G) : null;\n" +
  "    if (FT1 && FT1 !== f && atWar(G, f, FT1)) {\n" +
  "      var rv1 = revenue(G, f), bud = F.gold - reserve - CFG.fChest * rv1;\n" +
  "      var front1 = mine.filter(function (p) { return p.owner === f && p.adj.some(function (j) { return G.provinces[j].owner === FT1; }); });\n" +
  "      front1.map(function (p) { return { p: p, gap: garrisonNeed(G, f, p) - holding(p) }; })\n" +
  "        .filter(function (x) { return x.gap > 0; })\n" +
  "        .sort(function (a, b) { return b.gap * (b.p.wealth + b.p.level) - a.gap * (a.p.wealth + a.p.level); })\n" +
  "        .forEach(function (x) { if (bud <= manCost(F) || upkeep(G, f) > rv1 * 0.95) return; var g0 = F.gold; raise(x.p, aiMix(G, f, x.p, 'defend'), bud, x.gap); bud -= g0 - F.gold; });\n" +
  "      var roomU = rv1 * 0.95 - upkeep(G, f);\n" +
  "      if (bud > manCost(F) * 2 && roomU > CFG.upkeep * 3 && front1.length) {\n" +
  "        var st1 = F.stage != null ? G.provinces[F.stage] : null;\n" +
  "        var spot1 = st1 && st1.owner === f && st1.adj.some(function (j) { return G.provinces[j].owner === FT1; }) ? st1 : front1.slice().sort(function (a, b) { return threatAt(G, f, b) - threatAt(G, f, a); })[0];\n" +
  "        raise(spot1, aiMix(G, f, spot1, 'attack'), Math.min(bud, Math.floor(roomU / (CFG.upkeep * 1.6)) * manCost(F) * 1.5), null);\n" +
  "      }\n" +
  "    }\n" +
  "  }\n");
// Focus and odds.
q("    var intent = intentOf(G, f);\n    function foe(o) {",
  "    var intent = intentOf(G, f), FT0 = (CFG.fFocus !== 1 || CFG.fOdds) ? fightTarget(G) : null;\n    if (FT0 === f) FT0 = null;\n    function foe(o) {");
q("        if (wp < thresh - (counter ? gene(G, f, 'counterOdds') : 0)) return;\n",
  "        if (wp < thresh - (counter ? gene(G, f, 'counterOdds') : 0) - (FT0 && t.owner === FT0 ? CFG.fOdds : 0)) return;\n");
q("        var hunt = aiv(G, f, 'hunt') && t.owner !== REBELS && t.u.lead;\n",
  "        if (FT0 && t.owner === FT0) value *= CFG.fFocus;\n        var hunt = aiv(G, f, 'hunt') && t.owner !== REBELS && t.u.lead;\n");
q("      if (TM.h && t.owner === TM.h) sc *= 1 + (CFG.focusLeader - 1) * TM.a;\n",
  "      if (TM.h && t.owner === TM.h) sc *= 1 + (CFG.focusLeader - 1) * TM.a;\n      if (FT0 && t.owner === FT0) sc *= CFG.fFocus;\n");
// The frontier guard.
q("    var r = G.rel[o][f];\n    if (r < -40) w = Math.max(w, 0.5);",
  "    if (CFG.hegGuard && o === fullHegemon(G)) w = Math.max(w, CFG.hegGuard);\n    var r = G.rel[o][f];\n    if (r < -40) w = Math.max(w, 0.5);");
fs.writeFileSync('aitest/engine_t37.js', h);
console.log('engine_t37 built');
