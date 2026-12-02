// Card probe: engine_cp.js (from engine.js, Version 36) and driver diag14c.js (from diag14.js).
// Counts cards earned (by whom, when, against courts or rebels) and the card each side takes. Read-only.
var fs = require('fs'), e = fs.readFileSync('engine.js', 'utf8'), d = fs.readFileSync('aitest/diag14.js', 'utf8');
function qe(a, b) { var n = e.split(a).length - 1; if (n !== 1) throw new Error('engine match ' + n + ': ' + a.slice(0, 80)); e = e.replace(a, function () { return b; }); }
var ON = "typeof CPROBE !== 'undefined' && !G.clone";
qe("    G.cardDue.push({ f: f, foe: foe, where: where });",
  "    G.cardDue.push({ f: f, foe: foe, where: where });\n    if (" + ON + ") CPROBE.ev.push({ f: f, t: G.turn, r: foe === REBELS ? 1 : 0, pl: foe === G.player ? 1 : 0 });");
qe("        takeCard(G, f, c, where, drop);\n        return;",
  "        if (" + ON + ") CPROBE.pick.push({ f: f, t: G.turn, k: c.type, lv: cardLv(c), offer: offer.map(function (x) { return x.type; }) });\n        takeCard(G, f, c, where, drop);\n        return;");
qe("      (F.hand = F.hand || []).push(h); F.cards = (F.cards || 0) + 1;",
  "      if (" + ON + ") CPROBE.pick.push({ f: f, t: G.turn, k: c.type, lv: cardLv(c), offer: offer.map(function (x) { return x.type; }) });\n      (F.hand = F.hand || []).push(h); F.cards = (F.cards || 0) + 1;");
fs.writeFileSync('aitest/engine_cp.js', e);
function qd(a, b) { var n = d.split(a).length - 1; if (n !== 1) throw new Error('driver match ' + n + ': ' + a.slice(0, 80)); d = d.replace(a, function () { return b; }); }
d = 'var CPROBE = { ev: [], pick: [], S: { games: 0, g70: 0, bot40: 0, bot70: 0, ai40: 0, ai70: 0, max40: 0, max70: 0, top70: 0, botReb40: 0, aiReb40: 0, aiOnBot70: 0, courts: 0, picks: { bot: {}, ai: {} }, offered: { bot: {}, ai: {} }, ti40: { bot: 0, ai: 0, top: 0 } } };\n' + d;
qd("    var hit = TH.map(function () { return 0; }),",
  "    CPROBE.ev = []; CPROBE.pick = []; CPROBE.t40 = null;\n    var hit = TH.map(function () { return 0; }),");
// Tithe levels held at turn 40.
qd("      var sh = share(G, f); lastSh = sh;",
  "      if (G.turn === 40) { var T4 = CPROBE.S.ti40, tl = function (o) { var n = 0; (G.factions[o].held || []).forEach(function (c) { if (c.type === 'tithe') n += E.cardLv(c); }); return n; }, tb = 0; T4.n = (T4.n || 0) + 1; T4.bot += tl(f); G.order.forEach(function (o) { if (o === f || !G.factions[o].alive) return; var v = tl(o); T4.ai += v; T4.na = (T4.na || 0) + 1; if (v > tb) tb = v; }); T4.top += tb; }\n" +
  "      var sh = share(G, f); lastSh = sh;");
qd("    // Score: mean share over turns 51 to TURNS",
  "    (function () { var S = CPROBE.S, cnt = {}, cnt40 = {}; S.games++; var reach70 = G.turn >= 70 && G.factions[f].alive; if (reach70) S.g70++;\n" +
  "      CPROBE.ev.forEach(function (x) { if (x.t <= 40) { cnt40[x.f] = (cnt40[x.f] || 0) + 1; if (x.r) { if (x.f === f) S.botReb40++; else S.aiReb40++; } } if (x.t <= 70) { cnt[x.f] = (cnt[x.f] || 0) + 1; if (x.pl && x.f !== f) S.aiOnBot70 += reach70 ? 1 : 0; } });\n" +
  "      var courts = G.order.filter(function (o) { return o !== f; }); S.courts += courts.length;\n" +
  "      S.bot40 += cnt40[f] || 0; var m40 = 0; courts.forEach(function (o) { S.ai40 += cnt40[o] || 0; m40 = Math.max(m40, cnt40[o] || 0); }); S.max40 += m40;\n" +
  "      if (reach70) { S.bot70 += cnt[f] || 0; var m70 = 0; courts.forEach(function (o) { S.ai70 += cnt[o] || 0; m70 = Math.max(m70, cnt[o] || 0); }); S.max70 += m70; }\n" +
  "      CPROBE.pick.forEach(function (x) { var k = x.f === f ? 'bot' : 'ai'; S.picks[k][x.k] = (S.picks[k][x.k] || 0) + 1; x.offer.forEach(function (y) { S.offered[k][y] = (S.offered[k][y] || 0) + 1; }); });\n" +
  "    })();\n" +
  "    // Score: mean share over turns 51 to TURNS");
qd("      if (G.turn === 40) {", "      if (G.turn === 40 || G.turn === 70) { var TS = CPROBE.S['sz' + G.turn] = CPROBE.S['sz' + G.turn] || { n: 0, top: 0, second: 0, bot: 0 }, zs = G.order.filter(function (o) { return o !== f; }).map(function (o) { return G.factions[o].alive ? E.size(G, o) : 0; }).sort(function (a, b) { return b - a; }); TS.n++; TS.top += zs[0]; TS.second += zs[1]; TS.bot += E.size(G, f); }\n      if (G.turn === 40) {");
// cfg mix=napoleon:3+frederick:3 lays those styles' genes over the brains of that many computer courts, picked by the seed.
qd("    takeOffers(G, f);\n    E.HOOK.cardN = 0;", "    if (B.mix) { var mr = (B.seedBase + i) * 7919 + 17, mrnd = function () { mr = (mr * 1103515245 + 12345) % 2147483648; return mr / 2147483648; }, mc = G.order.filter(function (o) { return o !== f; }); for (var mi = mc.length - 1; mi > 0; mi--) { var mj = Math.floor(mrnd() * (mi + 1)), mx = mc[mi]; mc[mi] = mc[mj]; mc[mj] = mx; } var mk = 0; B.mix.split('+').forEach(function (x) { var q = x.split(':'), st = E.STYLES[q[0]]; for (var n = 0; n < +q[1] && mk < mc.length; n++, mk++) { var o = mc[mk], br = G.factions[o].brain ? JSON.parse(JSON.stringify(G.factions[o].brain)) : {}; for (var g in st) br[g] = st[g]; G.factions[o].brain = br; G.factions[o].mixStyle = q[0]; } }); }\n    takeOffers(G, f);\n    E.HOOK.cardN = 0;");
qd("if (p[0] === 'aig') { B.aig = p[1]; return; }", "if (p[0] === 'aig') { B.aig = p[1]; return; } if (p[0] === 'mix') { B.mix = p[1]; return; }");
qd("D.report(); print('SCORE '", "print('CPROBE ' + JSON.stringify(CPROBE.S));\nD.report(); print('SCORE '");
fs.writeFileSync('aitest/diag14c.js', d);
console.log('card probe built');
