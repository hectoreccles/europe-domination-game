// Fortunes of War: every court plays fortune cards.
// Plays a batch of training games headlessly and prints one JSON line per game.
//   jsc play.js -- gameDir engineFile jobFile
// The job file is JSON: { difficulty, turns, games: [{ id, faction, seed, brain, others }] }.
// `brain` is the candidate's weights for `faction`; `others` (optional) the weights every other court uses.
load(arguments[0] + '/data.js'); load(arguments[0] + '/geometry.js'); load(arguments[1]);
var E = EENGINE, J = JSON.parse(readFile(arguments[2]));
function copy(o) { var r = {}; for (var k in o) r[k] = o[k]; return r; }
J.games.forEach(function (g) {
  var G = E.newGame(EDATA, { seed: g.seed, difficulty: J.difficulty, cards: true, cardsAll: true });
  G.order.forEach(function (f) {
    var F = G.factions[f];
    F.pers = copy(F.pers);                       // the data's personalities are shared between games
    if (f === g.faction) { if (g.brain) F.brain = g.brain; }
    else if (g.others) F.brain = g.others;
  });
  var winTurn = 0, peak = 0, sum = 0, n = 0;
  while (G.turn < J.turns && !G.winner) {
    E.endTurn(G);
    var sh = E.hegemonTest(G, g.faction).share;
    if (G.turn >= J.turns / 2) { sum += sh; n++; }
    if (sh > peak) peak = sh;
    if (!G.factions[g.faction].alive) break;
  }
  var F = G.factions[g.faction], share = F.alive ? E.hegemonTest(G, g.faction).share : 0;
  if (G.winner === g.faction) winTurn = G.turn;
  // Score: the share of Europe's income held over the second half of the game; a win counts as holding
  // at least half of it from then on, more the earlier it comes; destruction scores nothing from then on.
  var half = J.turns / 2, score;
  if (winTurn) { var after = Math.max(0, J.turns - Math.max(winTurn, half)); score = (sum + Math.max(0.5, share) * after) / half; }
  else score = sum / half;
  print(JSON.stringify({ id: g.id, faction: g.faction, seed: g.seed, score: score, share: share, win: winTurn, dead: !F.alive, turn: G.turn, winner: G.winner || null }));
});
