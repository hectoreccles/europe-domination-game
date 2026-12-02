// When is a lead insurmountable? jsc victory.js -- [seeds] [turns] [skill]
// Plays a skilled bot (strong AI personality plus `skill` x income) and the
// plain AI, records the first turn each faction meets an income-share and
// size-ratio threshold, then checks whether it was still leading at the end.
load('data.js'); load('engine.js');
var E = EENGINE, A = arguments, SEEDS = +(A[0] || 20), TURNS = +(A[1] || 300), SKILL = +(A[2] || 1);
var SHARES = [0.3, 0.35, 0.4, 0.45, 0.5], RATIOS = [1.5, 2, 2.5];
var FACS = ['english', 'french', 'hre', 'byzantines', 'italians', 'egyptians'];
var stat = {};
function mapIncome(G) { var g = 0; G.provinces.forEach(function (p) { g += E.provIncome(p); }); return g; }
function provIncomeOf(G, f) { var g = 0; G.provinces.forEach(function (p) { if (p.owner === f) g += E.provIncome(p); }); return g; }
FACS.forEach(function (f) {
  for (var s = 0; s < SEEDS; s++) {
    var G = E.newGame(EDATA, { seed: 9000 + s, player: SKILL >= 0 ? f : null });
    if (SKILL >= 0) { var P = G.factions[f].pers; P.aggression = 1; P.growth = 0.55; P.tech = 0.9; P.caution = 0.15; P.loyalty = 0.1; }
    var hit = {};
    while (G.turn < TURNS && !G.winner) {
      if (SKILL >= 0 && G.factions[f].alive) {
        var F = G.factions[f]; F.gold += E.income(G, f) * SKILL; G.proposals = [];
        E.ai.diplomacy(G, f); E.ai.spend(G, f); E.ai.military(G, f);
      }
      E.endTurn(G);
      var total = mapIncome(G);
      G.order.forEach(function (o) {
        if (!G.factions[o].alive) return;
        var share = provIncomeOf(G, o) / total, n = E.size(G, o), next = 0;
        G.order.forEach(function (x) { if (x !== o) next = Math.max(next, E.size(G, x)); });
        SHARES.forEach(function (sh) { RATIOS.forEach(function (r) {
          var k = sh + '|' + r;
          if (!hit[k] && share >= sh && n >= r * Math.max(1, next)) hit[k] = { f: o, turn: G.turn };
        }); });
      });
    }
    var lead = G.order.slice().sort(function (a, b) { return E.size(G, b) - E.size(G, a); })[0];
    Object.keys(hit).forEach(function (k) {
      var h = hit[k], st = stat[k] || (stat[k] = { n: 0, held: 0, won: 0, turns: [] });
      st.n++; st.turns.push(h.turn);
      if (lead === h.f) st.held++;
      if (G.winner === h.f) st.won++;
    });
  }
});
print('threshold (income share | size ratio): games reached / leader kept the lead to turn ' + TURNS + ' / went on to conquer everything / median turn reached');
SHARES.forEach(function (sh) { RATIOS.forEach(function (r) {
  var st = stat[sh + '|' + r]; if (!st) { print(sh + ' | ' + r + ': never'); return; }
  st.turns.sort(function (a, b) { return a - b; });
  print(sh + ' | ' + r + ': ' + st.n + ' games, kept lead ' + Math.round(st.held / st.n * 100) + '%, conquered all ' + Math.round(st.won / st.n * 100) + '%, median turn ' + st.turns[st.turns.length >> 1]);
}); });
