// King probe 2: engine_kp2.js (from engine_v37.js, or ENG env) and driver diag14k2.js (from diag14c.js).
// Where court kings fall and why: escape roads, pockets of land cut off from the realm, last provinces,
// who beat them, battles with more than one attacker, and courts dragged into a war on the bot by an alliance.
// The probe only reads the game, so games are the same as with the plain engine.
var fs = require('fs'), src = process.env.ENG || 'engine_v37.js', e = fs.readFileSync(src, 'utf8'), d = fs.readFileSync('aitest/diag14c.js', 'utf8');
function qe(a, b) { var n = e.split(a).length - 1; if (n !== 1) throw new Error('engine match ' + n + ': ' + a.slice(0, 80)); e = e.replace(a, function () { return b; }); }
// Pass the province fought over to the leader hook.
qe("HOOK.leader(G, f, p, outs.length, exclude == null ? 'field' : G.provinces[around].owner === f ? 'defence' : 'attack', got, by);",
  "HOOK.leader(G, f, p, outs.length, exclude == null ? 'field' : G.provinces[around].owner === f ? 'defence' : 'attack', got, by, around);");
fs.writeFileSync(process.env.OUTE || 'aitest/engine_kp2.js', e);

function qd(a, b) { var n = d.split(a).length - 1; if (n !== 1) throw new Error('driver match ' + n + ': ' + a.slice(0, 80)); d = d.replace(a, function () { return b; }); }
d = 'var K2 = { games: 0, courtTurns: 0, pocketTurns: 0, pocket1: 0, falls: 0, f: {}, dead: 0, allyJoin: 0, allyJoinNoBorder: 0, allyJoinDead10: 0, coalJoin: 0, coalJoinDead10: 0 };\n' +
  'function k2add(k, v) { K2.f[k] = (K2.f[k] || 0) + (v == null ? 1 : v); }\n' +
  // Land of court o reachable from province i through its own provinces.
  'function k2comp(G, o, i) { var seen = {}, q = [i], n = 0; seen[i] = 1; while (q.length) { var x = q.pop(); n++; G.provinces[x].adj.forEach(function (j) { if (!seen[j] && G.provinces[j].owner === o) { seen[j] = 1; q.push(j); } }); } return n; }\n' + d;
// Each king fall: role, odds, escape roads, pocket, last provinces, who won, how many attackers.
qd("    E.HOOK.plan = function (G2, who) {",
  "    var HL1 = E.HOOK.leader; E.HOOK.leader = function (G2, who, p, outs, role, got, by, around) { HL1.apply(null, arguments); if (who === f || got) return;\n" +
  "      K2.falls++; var sz = E.size(G2, who), home = G2._k2home && G2._k2home[who];\n" +
  "      k2add('role_' + role); k2add('by_' + (by === f ? 'bot' : by === E.REBELS ? 'rebels' : 'court'));\n" +
  "      if (!outs) k2add('noEscape'); if (sz <= 2) k2add('last2');\n" +
  "      if (home && home.pocket) k2add('fromPocket'); if (home && home.pocket && !outs) k2add('pocketNoEscape');\n" +
  "      k2add('odds', p); if (p >= 0.9) k2add('odds90'); if (p < 0.5) k2add('oddsUnder50');\n" +
  "      if (role === 'defence' && around != null) { k2add('defMen', home ? home.men : 0); if (home && home.men <= 15) k2add('defThin'); }\n" +
  "      var multi = (G2.reports || []).slice(-3).some(function (r) { return /3-way|4-way|way battle/.test(r.text || ''); }); if (multi) k2add('multiway');\n" +
  "    };\n" +
  "    E.HOOK.plan = function (G2, who) {");
// Each turn: where every court's king stands (pocket = his piece of the realm is under half of it).
qd("      var F = G.factions[f]; if (!F.alive) break;\n",
  "      var F = G.factions[f]; if (!F.alive) break;\n" +
  "      G._k2home = {}; G.order.forEach(function (o) { var O = G.factions[o]; if (o === f || !O.alive) return; var la = E.leaderAt(G, o); if (la == null) return; var sz = E.size(G, o), c = k2comp(G, o, la), pk = sz >= 3 && c * 2 < sz; K2.courtTurns++; if (pk) { K2.pocketTurns++; if (c === 1) K2.pocket1++; } G._k2home[o] = { pocket: pk, men: G.provinces[la].men }; });\n" +
  "      (G.log || []).forEach(function (L) { if (L._k2) return; L._k2 = 1; if (L.type !== 'war' && L.type !== 'coalition') return; if (L.text.indexOf(G.factions[f].name + '.') < 0) return; var who = L.who && L.who[0]; if (!who || who === f) return;\n" +
  "        var ally = /honoured their alliance/.test(L.text); if (ally) { K2.allyJoin++; if (!E.borders(G, who, f)) K2.allyJoinNoBorder++; } else K2.coalJoin++; (G._k2watch = G._k2watch || []).push({ o: who, t: G.turn, ally: ally }); });\n" +
  "      (G._k2watch || []).forEach(function (w) { if (w.done) return; if (!G.factions[w.o].alive) { w.done = 1; if (G.turn - w.t <= 10) { if (w.ally) K2.allyJoinDead10++; else K2.coalJoinDead10++; } } else if (G.turn - w.t > 10) w.done = 1; });\n");
qd("    // Score: mean share over turns 51 to TURNS",
  "    K2.games++; G.order.forEach(function (o) { if (o !== f && !G.factions[o].alive) K2.dead++; });\n    // Score: mean share over turns 51 to TURNS");
qd("print('CPROBE '", "print('K2PROBE ' + JSON.stringify(K2));\nprint('CPROBE '");
fs.writeFileSync('aitest/diag14k2.js', d);
console.log('king probe 2 built from ' + src);
