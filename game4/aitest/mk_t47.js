// Trial engine t47 (2026-11-29), from engine_t46: the card plan with separate switches, all off by default.
//   cardPlanEarly: N    cash and men count for more before turn N (t46 used cardPlanTithe for this)
//   cardPlanKeep: 1     keep the usual worth of the royal bodyguard, masons and guilds
//   node aitest/mk_t47.js      (run in game4/)
var fs = require('fs'), h = fs.readFileSync('aitest/engine_t46.js', 'utf8');
function q(a, b) { var n = h.split(a).length - 1; if (n !== 1) throw new Error('match ' + n + ': ' + a.slice(0, 80)); h = h.replace(a, function () { return b; }); }
q("cardPlan: 0, cardPlanTithe: 20,", "cardPlan: 0, cardPlanEarly: 20, cardPlanKeep: 0, cardPlanTithe: 20,");
q("s = cardScale(G, f), early = T < CFG.cardPlanTithe;", "s = cardScale(G, f), early = T < CFG.cardPlanEarly;");
q("    if (c.type === 'guard') return 15 * lv;\n    if (c.type === 'guild') return 50 * lv;\n    if (c.type === 'masons') return 20 + armyWorth(G, f) * cardSize(G, f, c) * 0.6;\n",
  "    if (CFG.cardPlanKeep) return null;\n    if (c.type === 'guard') return 15 * lv;\n    if (c.type === 'guild') return 50 * lv;\n    if (c.type === 'masons') return 20 + armyWorth(G, f) * cardSize(G, f, c) * 0.6;\n");
fs.writeFileSync('aitest/engine_t47.js', h);
console.log('engine_t47 built');
