// Trace the honest strong bot as one faction: jsc trace.js -- faction skill seedFrom seedTo
load('data.js'); load('engine.js');
var E = EENGINE, A = arguments, FAC = A[0] || 'spanish', SKILL = +(A[1] || 1), S0 = +(A[2] || 10000), S1 = +(A[3] || 10010);
var STRONG = { aggression: 1, growth: 0.55, tech: 0.9, caution: 0.15, loyalty: 0.1 };
function share(G, f) { return Math.round(E.hegemonTest(G, f).share * 100); }
function names(G, f) { return E.owned(G, f).map(function (p) { return p.name; }).join(','); }
function sz(G, o) { return o + ' ' + E.size(G, o) + 'p/' + E.totalMen(G, o) + 'm'; }
for (var seed = S0; seed < S1; seed++) {
  var G = E.newGame(EDATA, { seed: seed, player: FAC, difficulty: 'hard' });
  var P = G.factions[FAC].pers; for (var k in STRONG) P[k] = STRONG[k];
  var won = 0, lines = [], seen = 0;
  while (G.turn < 150 && !G.winner) {
    var F = G.factions[FAC]; if (!F.alive) break;
    F.gold += E.income(G, FAC) * SKILL;
    G.proposals.forEach(function (p) { if (p.type === 'alliance') E.formAlliance(G, FAC, p.from); if (p.type === 'peace' && E.enemies(G, FAC).length > 1) E.makePeace(G, FAC, p.from); });
    G.proposals = [];
    E.ai.diplomacy(G, FAC); E.ai.spend(G, FAC); E.ai.military(G, FAC);
    var orders = G.orders.filter(function (o) { return o.f === FAC && G.provinces[o.to].owner !== FAC; }).map(function (o) { return o.n + '>' + G.provinces[o.to].name + '(' + G.provinces[o.to].owner + ')'; });
    E.endTurn(G);
    for (; seen < G.log.length; seen++) { var l = G.log[seen]; if (l.who.indexOf(FAC) >= 0 && l.type !== 'diplo') lines.push('    t' + l.turn + ' ' + l.type + ': ' + l.text); }
    if (G.turn <= 12 || G.turn % 10 === 0 || orders.length && G.turn <= 30) lines.push('  t' + G.turn + ' size ' + E.size(G, FAC) + ' men ' + E.totalMen(G, FAC) + ' gold ' + Math.round(F.gold) + ' tech ' + F.tech + ' share ' + share(G, FAC) + '% enemies [' + E.enemies(G, FAC).join(',') + '] allies [' + (E.allies ? E.allies(G, FAC).join(',') : '?') + ']' + (orders.length ? ' attacks ' + orders.join(' ') : '') + ' | ' + sz(G, 'almohads') + ' ' + sz(G, 'french'));
    if (E.dominance(G, FAC).met) { won = G.turn; break; }
  }
  print('=== seed ' + seed + ' ' + (won ? 'WON turn ' + won : G.factions[FAC].alive ? 'alive at ' + G.turn + ' size ' + E.size(G, FAC) : 'DESTROYED turn ' + G.turn));
  print(lines.join('\n'));
}
