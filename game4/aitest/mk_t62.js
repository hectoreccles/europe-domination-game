// Trial engine engine_t62.js from engine_t61.js: fair card rules, the same for every power, the player too.
//   cardRisk X  a leader's victory earns a card only when his side's chance in that battle was at most X
//               (a garrison that fell back before him, chance 1, earns none)
//   cardGap N   a power earns at most one victory card every N turns
var fs = require('fs'), e = fs.readFileSync('aitest/engine_t61.js', 'utf8');
function qe(a, b) { var n = e.split(a).length - 1; if (n !== 1) throw new Error('engine match ' + n + ': ' + a.slice(0, 80)); e = e.replace(a, function () { return b; }); }
qe("cPrey: 0, cPreyR: 1, cPreyP: 0.5, cGang: 0,", "cPrey: 0, cPreyR: 1, cPreyP: 0.5, cGang: 0, cardRisk: 0, cardGap: 0,");
qe("        if (w.u.lead) cardEarned(G, w.f, l.f, a.to);", "        if (w.u.lead) cardEarned(G, w.f, l.f, a.to, r.win ? r.p : 1 - r.p);");
qe("        if (a.u.lead && (share > 0 || fled)) cardEarned(G, a.f, d, t.i);", "        if (a.u.lead && (share > 0 || fled)) cardEarned(G, a.f, d, t.i, r.p);");
qe("if (su.lead) cardEarned(G, d, a.f, t.i); }", "if (su.lead) cardEarned(G, d, a.f, t.i, 1 - r.p); }");
qe("        if (a.u.lead) cardEarned(G, a.f, oc.f, t.i);", "        if (a.u.lead) cardEarned(G, a.f, oc.f, t.i, r.p);");
qe("        if (champ.u.lead && champ.f !== REBELS) cardEarned(G, champ.f, a.f, t.i);", "        if (champ.u.lead && champ.f !== REBELS) cardEarned(G, champ.f, a.f, t.i, 1 - r.p);");
qe("  function cardEarned(G, f, foe, where) {\n    if ((foe === REBELS && !CFG.cardRebels) || !cardsOn(G, f)) return;",
  "  function cardEarned(G, f, foe, where, p) {\n    if ((foe === REBELS && !CFG.cardRebels) || !cardsOn(G, f)) return;\n" +
  "    if (CFG.cardRisk && p != null && p > CFG.cardRisk) return;\n" +
  "    if (CFG.cardGap) { var Fc = G.factions[f]; if (Fc.cardTurn != null && G.turn - Fc.cardTurn < CFG.cardGap) return; Fc.cardTurn = G.turn; }");
fs.writeFileSync('aitest/engine_t62.js', e);
console.log('engine_t62 built');
