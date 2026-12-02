// Headless runner: jsc sim.js -- [games] [turns] [verboseSeed]
load('data.js'); load('engine.js');
var args = typeof arguments !== 'undefined' ? arguments : [];
var GAMES = +(args[0] || 20), TURNS = +(args[1] || 200), VERBOSE = args[2] != null ? +args[2] : -1;
var E = EENGINE;

function pad(s, n) { s = String(s); while (s.length < n) s += ' '; return s; }
var abbr = { english: 'ENG', french: 'FRA', hre: 'HRE', italians: 'ITA', spanish: 'SPA', danes: 'DAN', polish: 'POL', byzantines: 'BYZ', turks: 'TUR', egyptians: 'EGY', almohads: 'ALM', rebels: 'REB' };

var winners = {}, leaders = {}, leadTurns = {}, peakSum = {}, deaths = {}, wars = 0, coalitionLike = 0, alliances = 0, betrayals = 0, endTurns = [];
for (var g = 0; g < GAMES; g++) {
  var seed = 1000 + g;
  var G = E.newGame(EDATA, { seed: seed });
  while (G.turn < TURNS && !G.winner) {
    E.endTurn(G);
    if (G.turn % 10 === 0) {
      var top = G.order.slice().sort(function (a, b) { return E.size(G, b) - E.size(G, a); })[0];
      leadTurns[top] = (leadTurns[top] || 0) + 1;
    }
  }
  endTurns.push(G.turn);
  var w = G.winner || 'none';
  winners[w] = (winners[w] || 0) + 1;
  var lead = G.order.slice().sort(function (a, b) { return E.size(G, b) - E.size(G, a); })[0];
  leaders[lead] = (leaders[lead] || 0) + 1;
  G.order.forEach(function (f) { peakSum[f] = (peakSum[f] || 0) + G.factions[f].peakSize; if (!G.factions[f].alive) deaths[f] = (deaths[f] || 0) + 1; });
  G.log.forEach(function (l) {
    if (l.type === 'war') wars++;
    if (l.type === 'coalition') coalitionLike++;
    if (l.type === 'alliance') alliances++;
    if (l.type === 'betrayal') betrayals++;
  });
  if (seed === VERBOSE || (VERBOSE === -2 && g === 0)) {
    print('--- seed ' + seed + ' ---');
    print('turn ' + G.order.map(function (f) { return pad(abbr[f], 4); }).join('') + 'REB');
    G.history.forEach(function (h) {
      if (h.turn % 10 !== 0 && h.turn !== 1) return;
      print(pad(h.turn, 5) + G.order.map(function (f) { return pad(h.sizes[f], 4); }).join('') + h.sizes.rebels);
    });
    G.log.filter(function (l) { return ['war', 'coalition', 'alliance', 'betrayal', 'peace', 'fall', 'victory'].indexOf(l.type) >= 0; })
      .slice(0, 400).forEach(function (l) { print('  t' + l.turn + ' ' + l.text); });
    G.order.forEach(function (f) { var F = G.factions[f]; print(pad(F.name, 20) + ' size ' + E.size(G, f) + ' peak ' + F.peakSize + ' tech ' + F.tech + ' men ' + E.totalMen(G, f) + ' gold ' + Math.round(F.gold) + ' inc ' + Math.round(E.income(G, f))); });
  }
}
print('\n' + GAMES + ' games, up to ' + TURNS + ' turns');
print('winners: ' + JSON.stringify(winners));
print('final leader: ' + JSON.stringify(leaders));
print('leader at 10-turn checkpoints: ' + JSON.stringify(leadTurns));
print('avg peak size: ' + Object.keys(peakSum).map(function (f) { return abbr[f] + ' ' + (peakSum[f] / GAMES).toFixed(1); }).join(', '));
print('eliminations: ' + JSON.stringify(deaths));
print('per game: wars ' + (wars / GAMES).toFixed(1) + ', coalition wars ' + (coalitionLike / GAMES).toFixed(1) + ', alliances ' + (alliances / GAMES).toFixed(1) + ', betrayals ' + (betrayals / GAMES).toFixed(1) + ', avg end turn ' + (endTurns.reduce(function (a, b) { return a + b; }, 0) / GAMES).toFixed(0));
