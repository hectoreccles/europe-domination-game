// Version 34: a battle against a court that has just fallen no longer stalls the turn.
//   Engine: when a court's leader falls in the middle of the turn's battles (ruin), its armies disband, but a
//   battle of the player's it was attacking stayed on the list of battles to answer, with no attackers. The turn
//   stopped there; the page could not draw the battle card and every click failed (the user's Byzantine game,
//   turn 24). runSieges now drops such a battle from the list and carries on.
//   Page: a game saved while stuck that way finishes the turn when it is loaded.
//   node aitest/mk_v34.js      (run in game4/, from index_v33.html and engine_v33.js)
var fs = require('fs'), h = fs.readFileSync('index_v33.html', 'utf8'), e = fs.readFileSync('engine_v33.js', 'utf8');
function q(a, b) { var n = h.split(a).length - 1; if (n !== 1) throw new Error('page match ' + n + ': ' + a.slice(0, 80)); h = h.replace(a, function () { return b; }); }
function qe(a, b) { var n = e.split(a).length - 1; if (n !== 1) throw new Error('engine match ' + n + ': ' + a.slice(0, 80)); e = e.replace(a, function () { return b; }); }

// ---- engine
qe("    while (P.todo.length) {\n      var i = P.todo[0];\n      if (P.queue.indexOf(i) >= 0) return true;\n",
   "    while (P.todo.length) {\n      var i = P.todo[0];\n" +
   "      // A battle of the player's whose attackers are all gone (their court fell earlier this turn) is not asked.\n" +
   "      if (P.queue.indexOf(i) >= 0 && !P.armies[i].some(function (a) { return a.men > 0 && G.factions[a.f].alive; })) P.queue.splice(P.queue.indexOf(i), 1);\n" +
   "      if (P.queue.indexOf(i) >= 0) return true;\n");

// ---- page
q("VERSION = 33;", "VERSION = 34;");
q("    if (S.G.pending) { S.before = E.size(S.G, who); S.t0 = S.G.turn; S.retreatTo = null; }   // a game saved mid-battle picks up at the battle card\n",
  "    if (S.G.pending) { S.before = E.size(S.G, who); S.t0 = S.G.turn; S.retreatTo = null; }   // a game saved mid-battle picks up at the battle card\n" +
  "    // Saved by Version 33 or earlier at a battle whose attackers had all fallen: the turn carries on past it.\n" +
  "    for (var B0, n0 = 0; S.G.pending && n0 < 50 && (B0 = E.pendingBattle(S.G)) && !B0.attackers.some(function (a) { return a.men > 0 && S.G.factions[a.f].alive; }); n0++) E.decide(S.G, B0.where, null);\n" +
  "    if (S.G.pending && !E.pendingBattle(S.G)) E.endTurn(S.G);   // nothing left to answer: finish the turn\n");
if (h.indexOf('`') >= 0) throw new Error('backtick in index.html');
fs.writeFileSync('engine.js', e); fs.writeFileSync('engine_v34.js', e);
fs.writeFileSync('index.html', h); fs.writeFileSync('index_v34.html', h);
console.log('Version 34 built');
