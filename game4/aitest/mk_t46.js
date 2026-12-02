// Trial engine t46 (2026-11-29, the user's card plan for the computer courts), from engine_t45. Off by default.
// cardPlan: 1 gives every computer court (not the player) the user's way with cards:
//   early (before cardPlanTithe) cash and men count for more; tithes are valued over 10 turns of their gold
//   from turn cardPlanTithe tithes are valued over max(30, 80 - turn) turns
//   from turn cardPlanCharter a charter's tax relief is valued over max(30, 90 - turn) turns (10 before)
//   poisoned wells: the price of the men it kills, times 1.5, times 1.5 again for a big army on the border
//   drill sergeants and holy war: worth far more at war or while planning one; a holy war is held for a war
//   the royal bodyguard is worth little; guilds and masons less than before; a harvest is worth its gold
//   at most cardPlanEdicts edicts are held, so a place in the hand stays free
//   node aitest/mk_t46.js      (run in game4/)
var fs = require('fs'), h = fs.readFileSync('aitest/engine_t45.js', 'utf8');
function q(a, b) { var n = h.split(a).length - 1; if (n !== 1) throw new Error('match ' + n + ': ' + a.slice(0, 80)); h = h.replace(a, function () { return b; }); }
q("    edictAI: 0, edictTaper: 0,", "    edictAI: 0, edictTaper: 0,\n    cardPlan: 0, cardPlanTithe: 20, cardPlanCharter: 30, cardPlanEdicts: 4,");
q("  function cardWorth(G, f, c) {\n    var F = G.factions[f];\n",
  "  function planOn(G, f) { return !!CFG.cardPlan && !!G.factions[f] && !G.factions[f].isPlayer; }\n" +
  "  // The card plan's worth of c for f, in gold, or null to use the usual worth.\n" +
  "  function planWorth(G, f, c) {\n" +
  "    var F = G.factions[f], T = G.turn, lv = cardLv(c), s = cardScale(G, f), early = T < CFG.cardPlanTithe;\n" +
  "    var war = !!F.intent || enemies(G, f).some(function (e) { return borders(G, f, e); });\n" +
  "    if (c.type === 'gold') return cardSize(G, f, c) * (early ? 1.3 : 1);\n" +
  "    if (c.type === 'garrison') return armyCost(F, garrisonCard(G, f, c)) * (early ? 1 : CFG.aiMenWorth);\n" +
  "    if (c.type === 'troops') return cardSize(G, f, c) * (early ? 1 : CFG.aiMenWorth);\n" +
  "    if (c.type === 'merc') return CARD_WORTH.merc * lv * s * (early ? 1.2 : 1);\n" +
  "    if (c.type === 'pilgrim') return CFG.cardPilgrim * s * lv * CFG.cardPilgrimTurns;\n" +
  "    if (c.type === 'harvest') return income(G, f) * cardSize(G, f, c) * CFG.cardHarvestTurns;\n" +
  "    if (c.type === 'tithe') return cardSize(G, f, c) * (T < CFG.cardPlanTithe ? 10 : Math.max(30, 80 - T));\n" +
  "    if (c.type === 'charter') { var fr = taxFreeOf(G, f), tb = taxBase(G, f), rt = taxRate(G), n0 = size(G, f); return Math.max(10, grossIncome(G, f) * (keepShare(tb, n0, rt, fr + cardSize(G, f, c)) - keepShare(tb, n0, rt, fr)) * (T < CFG.cardPlanCharter ? 10 : Math.max(30, 90 - T))); }\n" +
  "    if (c.type === 'plague') {\n" +
  "      var pt = plagueTarget(G, f); if (!pt) return 0;\n" +
  "      var k = {}, sh = cardSize(G, f, c); for (var x in pt.u) if (x !== 'lead' && pt.u[x] > 0) k[x] = Math.round(pt.u[x] * sh);\n" +
  "      var v = armyCost(G.factions[pt.owner], k) * 1.5;\n" +
  "      return pt.men >= 8 && provStrength(pt) > 1.5 * avgStrength(G, pt.owner) ? v * 1.5 : v;\n" +
  "    }\n" +
  "    if (c.type === 'drill') return 20 + armyWorth(G, f) * cardSize(G, f, c) * (war ? 3 : 1);\n" +
  "    if (c.type === 'crusade') return war ? 20 + armyWorth(G, f) * cardSize(G, f, c) * 1.2 : 25;\n" +
  "    if (c.type === 'guard') return 15 * lv;\n" +
  "    if (c.type === 'guild') return 50 * lv;\n" +
  "    if (c.type === 'masons') return 20 + armyWorth(G, f) * cardSize(G, f, c) * 0.6;\n" +
  "    return null;\n" +
  "  }\n" +
  "  function cardWorth(G, f, c) {\n    var F = G.factions[f];\n" +
  "    if (planOn(G, f)) { var pw = planWorth(G, f, c); if (pw != null) return pw; }\n");
// The edict cap and the holy war held for a war.
q("        var drop = null;\n        if (mergeTarget(G, f, c) == null && F.held.length >= CFG.handMax) {\n          var w = Infinity;\n          F.held.forEach(function (h, i) { var x = cardWorth(G, f, h); if (x < w) { w = x; drop = i; } });\n          if (w >= cardWorth(G, f, c)) continue;\n",
  "        var drop = null, nE = F.held.filter(function (x) { return sortOf(x) === 'edict'; }).length, capped = planOn(G, f) && nE >= CFG.cardPlanEdicts;\n" +
  "        if (mergeTarget(G, f, c) == null && (F.held.length >= CFG.handMax || capped)) {\n          var w = Infinity;\n" +
  "          F.held.forEach(function (h, i) { if (capped && sortOf(h) !== 'edict') return; var x = cardWorth(G, f, h); if (x < w) { w = x; drop = i; } });\n" +
  "          if (w >= cardWorth(G, f, c)) continue;\n" +
  "          if (capped && F.held.length < CFG.handMax) { discardCard(G, f, drop, true); drop = null; }\n          else\n");
q("      if (aiv(G, f, 'hold') && HOLD_FOR_WAR[c.type]", "      if ((aiv(G, f, 'hold') || (planOn(G, f) && c.type === 'crusade')) && HOLD_FOR_WAR[c.type]");
fs.writeFileSync('aitest/engine_t46.js', h);
console.log('engine_t46 built');
