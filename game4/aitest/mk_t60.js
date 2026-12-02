// Trial engine engine_t60.js from engine_t57.js: cards and picking off enemies, for the computer courts only (f !== G.player).
// Probes (read-only): CPROBE.ev / CPROBE.pick as in mk_cp.js, and CPROBE.S.lt, the king's place in each real turn's plan.
// Switches, all 0 by default:
//   cCard V   an attack the king rides in is worth V more (in wealth + level), times its chance: the king goes where he wins cards
//   cLead X   the king rides only into attacks at least X likely to win, in place of the leaderOdds gene
//   cFinish V a court of 6 provinces or fewer is a better prize: wars on it score V more, its land is worth up to (1 + V) times more
//   cHold 1   no peace with a court less than half as strong that is not taking our land
var fs = require('fs'), e = fs.readFileSync('aitest/engine_t57.js', 'utf8');
function qe(a, b) { var n = e.split(a).length - 1; if (n !== 1) throw new Error('engine match ' + n + ': ' + a.slice(0, 80)); e = e.replace(a, function () { return b; }); }
var ON = "typeof CPROBE !== 'undefined' && !G.clone";
var C = "f !== G.player";
qe("    kStay: 0, kGuard: 0, kNear: 0, kCall: 0,", "    kStay: 0, kGuard: 0, kNear: 0, kCall: 0, cCard: 0, cLead: 0, cFinish: 0, cHold: 0,");
// Card probes.
qe("    G.cardDue.push({ f: f, foe: foe, where: where });",
  "    G.cardDue.push({ f: f, foe: foe, where: where });\n    if (" + ON + ") CPROBE.ev.push({ f: f, t: G.turn, r: foe === REBELS ? 1 : 0, pl: foe === G.player ? 1 : 0 });");
qe("        takeCard(G, f, c, where, drop);\n        return;",
  "        if (" + ON + ") CPROBE.pick.push({ f: f, t: G.turn, k: c.type, lv: cardLv(c), offer: offer.map(function (x) { return x.type; }) });\n        takeCard(G, f, c, where, drop);\n        return;");
qe("      (F.hand = F.hand || []).push(h); F.cards = (F.cards || 0) + 1;",
  "      if (" + ON + ") CPROBE.pick.push({ f: f, t: G.turn, k: c.type, lv: cardLv(c), offer: offer.map(function (x) { return x.type; }) });\n      (F.hand = F.hand || []).push(h); F.cards = (F.cards || 0) + 1;");
// King probe in aiMilitary.
qe("    var chosen = {}, attacked = [], TM = threatOf(G, f);",
  "    var chosen = {}, attacked = [], TM = threatOf(G, f), LP = { adj: 0, best: 0, rode: 0, front: 0 };");
qe("          var pool2 = copyArmy(pool); pool2.lead = 1;\n          var o1 = odds(pool2, (qm + G.provinces[leadAt].q) / (men + 1));",
  "          var pool2 = copyArmy(pool); pool2.lead = 1;\n          var o1 = odds(pool2, (qm + G.provinces[leadAt].q) / (men + 1));\n          if (round === 0) { LP.adj = 1; if (t.owner !== REBELS) LP.front = 1; if (o1.wp > LP.best) LP.best = o1.wp; }");
qe("o1.wp >= gene(G, f, 'leaderOdds') && o1.wp > o0.wp) { o0 = o1; withLead = leadAt; men++; }",
  "o1.wp >= (CFG.cLead && " + C + " ? CFG.cLead : gene(G, f, 'leaderOdds')) && o1.wp > o0.wp) { o0 = o1; withLead = leadAt; men++; }");
qe("        if (hunt) { var realm = 0;",
  "        if (CFG.cCard && withLead != null && " + C + ") value += CFG.cCard * wp;\n" +
  "        if (CFG.cFinish && t.owner !== REBELS && " + C + ") value *= 1 + CFG.cFinish * clamp(1 - size(G, t.owner) / 6, 0, 1);\n" +
  "        if (hunt) { var realm = 0;");
qe("      if (pl.lead != null) { addOrder(G, f, pl.lead, pl.t, { lead: 1 });",
  "      if (pl.lead != null) { LP.rode = 1; addOrder(G, f, pl.lead, pl.t, { lead: 1 });");
qe("    if (aiv(G, f, 'raid2') && !opts.noAttack) {",
  "    if (" + ON + " && leaderAt(G, f) != null) { var LS = CPROBE.S.lt = CPROBE.S.lt || {}, lk = f === G.player ? 'bot' : 'ai', L1 = LS[lk] = LS[lk] || { n: 0, war: 0, adj: 0, front: 0, b50: 0, b70: 0, b90: 0, rode: 0, hold: 0 };\n" +
  "      L1.n++; if (enemies(G, f).some(function (x) { return borders(G, f, x); })) L1.war++; if (opts.noAttack) L1.hold++; L1.adj += LP.adj; L1.front += LP.front; if (LP.best >= 0.5) L1.b50++; if (LP.best >= 0.7) L1.b70++; if (LP.best >= 0.9) L1.b90++; L1.rode += LP.rode; }\n" +
  "    if (aiv(G, f, 'raid2') && !opts.noAttack) {");
// Picking off: war choice and peace.
qe("        if (isAlly) score -= P.loyalty * 2;",
  "        if (isAlly) score -= P.loyalty * 2;\n        if (CFG.cFinish && " + C + " && ratio > 1.5) score += CFG.cFinish * clamp(1 - size(G, o) / 6, 0, 1);");
qe("      if (h === e && coalitionAgainst(G, e) > 0.5 * factionStrength(G, e)) return;   // stay in the coalition",
  "      if (h === e && coalitionAgainst(G, e) > 0.5 * factionStrength(G, e)) return;   // stay in the coalition\n" +
  "      if (CFG.cHold && " + C + " && !losing && factionStrength(G, e) * 2 < myS && borders(G, f, e)) return;   // finish a weak foe");
fs.writeFileSync('aitest/engine_t60.js', e);
console.log('engine_t60 built');
