// Computer-only diagnostics: leader fights, falls and cards per court, and how courts die.
//   jsc aitest/diag.js -- games turns seedBase [cfg]   (cfg as obs.js: CFG keys, aiv=a+b)
load('data.js'); load('geometry.js'); load(arguments[4] && arguments[4] !== '-' ? arguments[4] : 'engine.js');
var E = EENGINE, A = arguments, N = +(A[0] || 4), T = +(A[1] || 150), B0 = +(A[2] || 1000), AIV = {};
(A[3] || '').split(',').forEach(function (kv) { if (!kv) return; var p = kv.split('='); if (p[0] === 'aiv') p[1].split('+').forEach(function (x) { var q = x.split(':'); AIV[q[0]] = q.length > 1 ? +q[1] : 1; }); else E.CFG[p[0]] = +p[1]; });
var S = { games: 0, courts: 0, lfights: 0, lwins: 0, lescape: 0, lfall: 0, cards: 0, dead: 0, deadByLeader: 0, roles: {} };
E.HOOK.leader = function (G, f, p, outs, role, got) { S.lfights++; S.roles[role] = (S.roles[role] || 0) + 1; if (got) S.lescape++; else S.lfall++; };
for (var g = 0; g < N; g++) {
  var G = E.newGame(EDATA, { seed: B0 + g, player: null, difficulty: 'outrageous', cards: true, cardsAll: true });
  G.order.forEach(function (f) { G.factions[f].aiv = AIV; });
  S.games++;
  while (G.turn < T && !G.winner) E.endTurn(G);
  G.order.forEach(function (f) { var F = G.factions[f]; S.courts++; S.cards += F.cards || 0; if (!F.alive) { S.dead++; if (F.fell) S.deadByLeader++; } });
}
print(JSON.stringify(S));
