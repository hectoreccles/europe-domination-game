// engine_t52 (from engine_t51): bloc, the courts close ranks against Europe's leader (any leader, court or player).
//   blocJoin: when deciding to join a war on the leader, or whether to hold out against its peace, a court also counts
//             every other power bordering the leader that is not yet at war with it, not allied to it and not in truce
//             with it, at blocJoin times its strength (it would likely come in).
//   blocPeace: with a full hegemon, any two other powers at war settle their quarrel, bordering it or not, and no
//             court starts a war on anyone but the hegemon.
//   blocAlly: with a leader to fear, two courts that both dislike it ally if their relation is at least blocAlly
//             (the usual bar is 0); 0 leaves it as it is.
// Off (all 0) the games are those of Version 36.
var fs = require('fs'), e = fs.readFileSync('aitest/engine_t51.js', 'utf8');
function qe(a, b) { var n = e.split(a).length - 1; if (n !== 1) throw new Error('engine match ' + n + ': ' + a.slice(0, 80)); e = e.replace(a, function () { return b; }); }
qe("peaceAIMin: 4,", "peaceAIMin: 4, blocJoin: 0, blocPeace: 0, blocAlly: 0,");
qe("  function coalitionAgainst(G, o, extra) {",
   "  function blocStrength(G, h, f) {\n" +
   "    if (!CFG.blocJoin) return 0;\n" +
   "    var s = 0;\n" +
   "    G.order.forEach(function (x) { var X = G.factions[x]; if (x === h || x === f || !X.alive || X.external || atWar(G, x, h) || allied(G, x, h) || G.truces[pairKey(x, h)] || !borders(G, x, h)) return; s += factionStrength(G, x) * CFG.blocJoin; });\n" +
   "    return s;\n" +
   "  }\n" +
   "  function coalitionAgainst(G, o, extra) {");
qe("var c = coalitionAgainst(G, h, f);", "var c = coalitionAgainst(G, h, f) + blocStrength(G, h, f);");
qe("if (fh === a && coalitionAgainst(G, a) > 0.5 * factionStrength(G, a)) return false;", "if (fh === a && coalitionAgainst(G, a) + blocStrength(G, a, b) > 0.5 * factionStrength(G, a)) return false;");
qe("if (h === e && coalitionAgainst(G, e) > 0.5 * factionStrength(G, e)) return;", "if (h === e && coalitionAgainst(G, e) + blocStrength(G, e, f) > 0.5 * factionStrength(G, e)) return;");
qe("if (h && a !== h && b !== h && (atWar(G, a, h) || borders(G, a, h)) && (atWar(G, b, h) || borders(G, b, h))) return true;",
   "if (h && a !== h && b !== h && ((CFG.blocPeace && TP.a >= 1) || ((atWar(G, a, h) || borders(G, a, h)) && (atWar(G, b, h) || borders(G, b, h))))) return true;");
qe("var refocus = h && h !== f && e !== h && (atWar(G, f, h) || borders(G, f, h));", "var refocus = h && h !== f && e !== h && (CFG.blocPeace || atWar(G, f, h) || borders(G, f, h));");
qe("if (G.rel[b][h] < 0 && G.rel[a][h] < 0 && r >= 0) return true;", "if (G.rel[b][h] < 0 && G.rel[a][h] < 0 && r >= (CFG.blocAlly ? CFG.blocAlly : 0)) return true;");
qe("if (h && o !== h && h !== f && borders(G, f, h)) return;", "if (h && o !== h && h !== f && (CFG.blocPeace || borders(G, f, h))) return;");
fs.writeFileSync('aitest/engine_t52.js', e);
console.log('t52 built');
