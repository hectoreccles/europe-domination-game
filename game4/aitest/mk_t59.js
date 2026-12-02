// Trial engine engine_t59.js from engine_t57.js: succession with a cost. When a ruler falls and his realm has land
// besides the province being lost, an heir is crowned in the strongest province of the largest piece of the realm.
//   succ 1   computer courts only (a what-if); succ 2   every power, the player too
// Costs (any mix):
//   succP 1  land cut off from the heir's piece of the realm rises in revolt
//   succN 1  the ruler's provinces next to the lost battle rise in revolt
//   succT 1  the treasury is lost: gold to 0 and every held card (edicts and the like) is lost
//   succH S  the share S of the realm farthest from the heir rises in revolt (cut-off land counts as farthest)
var fs = require('fs'), e = fs.readFileSync('aitest/engine_t57.js', 'utf8');
function qe(a, b) { var n = e.split(a).length - 1; if (n !== 1) throw new Error('engine match ' + n + ': ' + a.slice(0, 80)); e = e.replace(a, function () { return b; }); }
qe("    kStay: 0, kGuard: 0, kNear: 0, kCall: 0,", "    kStay: 0, kGuard: 0, kNear: 0, kCall: 0, succ: 0, succP: 0, succN: 0, succT: 0, succH: 0,");
qe("    ruin(G, f, by, around);\n    return false;",
  "    if (CFG.succ === 2 || CFG.succ === 1 && f !== G.player) { if (succeed(G, f, around, exclude, name)) return true; }\n" +
  "    ruin(G, f, by, around);\n    return false;");
qe("  function ruin(G, f, by, at) {",
  "  // A new ruler for f after a fall at `around`: false when no land is left to crown him in.\n" +
  "  function succeed(G, f, around, exclude, name) {\n" +
  "    var F = G.factions[f], land = owned(G, f).filter(function (p) { return p.i !== around && p.i !== exclude; });\n" +
  "    if (!land.length) return false;\n" +
  "    // Pieces of the realm joined by its own land; the heir goes to the strongest province of the biggest piece.\n" +
  "    var piece = {}, pieces = [];\n" +
  "    land.forEach(function (p) { if (piece[p.i] != null) return; var k = pieces.length, q = [p.i], list = []; piece[p.i] = k;\n" +
  "      while (q.length) { var x = q.pop(); list.push(x); G.provinces[x].adj.forEach(function (j) { if (piece[j] == null && j !== around && j !== exclude && G.provinces[j].owner === f) { piece[j] = k; q.push(j); } }); }\n" +
  "      pieces.push(list); });\n" +
  "    pieces.sort(function (a, b) { return b.length - a.length; });\n" +
  "    var heir = null; pieces[0].forEach(function (i) { var q = G.provinces[i]; if (!heir || q.men > heir.men) heir = q; });\n" +
  "    var lost = {};\n" +
  "    if (CFG.succP) pieces.slice(1).forEach(function (l) { l.forEach(function (i) { lost[i] = 1; }); });\n" +
  "    if (CFG.succN) G.provinces[around].adj.forEach(function (j) { if (G.provinces[j].owner === f && j !== heir.i) lost[j] = 1; });\n" +
  "    if (CFG.succH) {\n" +
  "      var dist = {}; dist[heir.i] = 0; var q2 = [heir.i];\n" +
  "      while (q2.length) { var x2 = q2.shift(); G.provinces[x2].adj.forEach(function (j) { if (dist[j] == null && piece[j] != null && G.provinces[j].owner === f) { dist[j] = dist[x2] + 1; q2.push(j); } }); }\n" +
  "      var order = land.slice().sort(function (a, b) { return (dist[b.i] == null ? 999 : dist[b.i]) - (dist[a.i] == null ? 999 : dist[a.i]); });\n" +
  "      order.slice(0, Math.floor(CFG.succH * land.length)).forEach(function (p) { if (p.i !== heir.i) lost[p.i] = 1; });\n" +
  "    }\n" +
  "    var gone = Object.keys(lost).map(Number);\n" +
  "    gone.forEach(function (i) { var p = G.provinces[i]; delete p.u.lead; p.owner = REBELS; p.fresh = {}; p.prev = f; p.prevTurn = G.turn; syncMen(p); });\n" +
  "    if (gone.length) { G.marches = (G.marches || []).filter(function (m) { return !(m.f === f && lost[m.at]); }); G.orders = G.orders.filter(function (o) { return !(o.f === f && lost[o.from]); }); }\n" +
  "    if (CFG.succT) { F.gold = 0; F.held = []; }\n" +
  "    heir.u.lead = 1; syncMen(heir); F.successions = (F.successions || 0) + 1;\n" +
  "    log(G, 'escape', name + ' fell at ' + G.provinces[around].name + '. A new ruler was crowned at ' + heir.name + (gone.length ? ', and ' + gone.length + ' province' + (gone.length === 1 ? '' : 's') + ' rose in revolt' : '') + '.', [f], heir.i);\n" +
  "    return true;\n" +
  "  }\n" +
  "  function ruin(G, f, by, at) {");
fs.writeFileSync('aitest/engine_t59.js', e);
console.log('engine_t59 built');
