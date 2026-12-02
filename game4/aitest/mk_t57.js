// Trial engine engine_t57.js from engine_v37.js: court kings that look after themselves. Computer courts only,
// every switch off by default (then the games are the same as Version 37).
//   kStay S   the king leaves a province once his haven score passes S (Version 37 Vigilant uses leaderSafe 0.9 for this)
//   kGuard K  the province holding the king needs K times the usual garrison
//   kNear R   the king does not ride into an attack on a province that borders a hostile army stronger than R x his attack
//             (hostile = at war with the court, or the full hegemon), so he is not caught when that army arrives too
//   kCall 1   a court does not answer a call to arms against the full hegemon when it has no border with it
var fs = require('fs'), e = fs.readFileSync('engine_v37.js', 'utf8');
function qe(a, b) { var n = e.split(a).length - 1; if (n !== 1) throw new Error('engine match ' + n + ': ' + a.slice(0, 80)); e = e.replace(a, function () { return b; }); }
qe("    locLow: 0.25,", "    kStay: 0, kGuard: 0, kNear: 0, kCall: 0,\n    locLow: 0.25,");
// kStay: when to move the king out of harm's way.
qe("      if (here > gene(G, f, 'leaderSafe')) {",
  "      if (here > (CFG.kStay && f !== G.player ? CFG.kStay : gene(G, f, 'leaderSafe'))) {");
// kGuard: the king's province keeps a bigger garrison.
qe("    return t > 0 ? t * (gene(G, f, 'garrisonBase') + gene(G, f, 'garrisonCaution') * P.caution) / wall(p) : 0;",
  "    var kg = CFG.kGuard && f !== G.player && p.u.lead ? CFG.kGuard : 1;\n" +
  "    return t > 0 ? kg * t * (gene(G, f, 'garrisonBase') + gene(G, f, 'garrisonCaution') * P.caution) / wall(p) : 0;");
// kNear: no king in an attack where a bigger hostile army waits next door.
qe("          if (o1.wp >= gene(G, f, 'leaderOdds') && o1.wp > o0.wp) { o0 = o1; withLead = leadAt; men++; }",
  "          var kNearOk = true;\n" +
  "          if (CFG.kNear && f !== G.player) { var kh = fullHegemon(G); t.adj.forEach(function (j) { var q = G.provinces[j], w = q.owner; if (w === f || w === REBELS || w === t.owner) return; if (!(atWar(G, f, w) || w === kh)) return; if (provStrength(q) > CFG.kNear * o1.tot) kNearOk = false; }); }\n" +
  "          if (kNearOk && o1.wp >= gene(G, f, 'leaderOdds') && o1.wp > o0.wp) { o0 = o1; withLead = leadAt; men++; }");
// kCall: no call to arms against the full hegemon from a court that does not border it.
qe("      var willing = F.isPlayer ? false : G.rand() < F.pers.loyalty + (G.rel[c][aggressor] < -30 ? 0.2 : 0);",
  "      var willing = F.isPlayer ? false : G.rand() < F.pers.loyalty + (G.rel[c][aggressor] < -30 ? 0.2 : 0);\n" +
  "      if (willing && CFG.kCall && fullHegemon(G) === aggressor && !borders(G, c, aggressor)) willing = false;");
fs.writeFileSync('aitest/engine_t57.js', e);
console.log('engine_t57 built');
