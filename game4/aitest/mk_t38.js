// Trial engine (2026-11-28), from aitest/engine_t37.js. Adds switches, all off by default:
//   league: B     a computer court that fears the leader (threatOf) collects B more gold at full alarm (alarm 2),
//                 scaled down with the alarm; with leagueBorder 1 only if it borders the leader
//   hoard: T      a court that borders the leader and is at peace with it spends its gold beyond T turns of income
//                 on the provinces facing the leader: garrison gaps first, then more men, up to what income keeps
//   node aitest/mk_t38.js      (run in game4/)
var fs = require('fs'), h = fs.readFileSync('aitest/engine_t37.js', 'utf8');
function q(a, b) { var n = h.split(a).length - 1; if (n !== 1) throw new Error('match ' + n + ': ' + a.slice(0, 80)); h = h.replace(a, function () { return b; }); }
q("hegGuard: 0, concert: 0,", "hegGuard: 0, concert: 0, league: 0, leagueBorder: 0, hoard: -1,");
q("  function revenue(G, f) { return income(G, f) * (1 + courtBonus(G, f)); }",
  "  function leagueBonus(G, f) {\n" +
  "    if (!CFG.league || G.factions[f].isPlayer) return 0;\n" +
  "    var T = threatOf(G, f); if (!T.h || T.h === f || !T.a) return 0;\n" +
  "    if (CFG.leagueBorder && !borders(G, f, T.h)) return 0;\n" +
  "    return CFG.league * Math.min(1, T.a / 2);\n" +
  "  }\n" +
  "  function revenue(G, f) { return income(G, f) * (1 + courtBonus(G, f) + leagueBonus(G, f)); }");
q("    var FT1 = CFG.fChest >= 0 ? fightTarget(G) : null;\n",
  "    var HT = CFG.hoard >= 0 ? TW.h : null;\n" +
  "    if (HT && HT !== f && !atWar(G, f, HT) && borders(G, f, HT)) {\n" +
  "      var rvH = revenue(G, f), budH = F.gold - reserve - CFG.hoard * rvH;\n" +
  "      var frontH = mine.filter(function (p) { return p.owner === f && p.adj.some(function (j) { return G.provinces[j].owner === HT; }); });\n" +
  "      frontH.map(function (p) { return { p: p, gap: garrisonNeed(G, f, p) - holding(p) }; })\n" +
  "        .filter(function (x) { return x.gap > 0; })\n" +
  "        .sort(function (a, b) { return b.gap * (b.p.wealth + b.p.level) - a.gap * (a.p.wealth + a.p.level); })\n" +
  "        .forEach(function (x) { if (budH <= manCost(F) || upkeep(G, f) > rvH * 0.9) return; var g0 = F.gold; raise(x.p, aiMix(G, f, x.p, 'defend'), budH, x.gap); budH -= g0 - F.gold; });\n" +
  "      frontH.sort(function (a, b) { return (b.wealth + b.level) - (a.wealth + a.level); }).forEach(function (p) {\n" +
  "        var roomH = rvH * 0.9 - upkeep(G, f);\n" +
  "        if (budH <= manCost(F) * 2 || roomH < CFG.upkeep * 2) return;\n" +
  "        var g0 = F.gold; raise(p, aiMix(G, f, p, 'defend'), Math.min(budH / 2, Math.floor(roomH / (CFG.upkeep * 1.6)) * manCost(F)), null); budH -= g0 - F.gold;\n" +
  "      });\n" +
  "    }\n" +
  "    var FT1 = CFG.fChest >= 0 ? fightTarget(G) : null;\n");
fs.writeFileSync('aitest/engine_t38.js', h);
console.log('engine_t38 built');
