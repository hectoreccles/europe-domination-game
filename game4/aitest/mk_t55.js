// t55 = engine_cp (V36 + card probe) + locHeg: a court fears a neighbour that dominates its own region.
// Region of o: o and every living power that borders it. Regional share = o's income / the region's income.
// Alarm 0 at locLow, 1 midway, 2 at locHigh (as the hegemon's); with locGrow > 0 o must also have taken that many
// provinces in nbWindow turns. The same judgement for every power, player or court. Off (locHeg 0) = V36 games.
var fs = require('fs'), e = fs.readFileSync('aitest/engine_cp.js', 'utf8');
function qe(a, b) { var n = e.split(a).length - 1; if (n !== 1) throw new Error('engine match ' + n + ': ' + a.slice(0, 80)); e = e.replace(a, function () { return b; }); }
qe("    nbWindow: 12,", "    nbWindow: 12,\n    locHeg: 0, locLow: 0.35, locHigh: 0.5, locGrow: 0,   // t55 trial");
qe("    return { h: h, a: a };\n  }\n  // How close a faction is to becoming hegemon",
  "    if (f && CFG.locHeg && balanced(G) && G.factions[f].alive && !G.factions[f].isPlayer) {\n" +
  "      var LC = G._loc = G._loc && G._loc.turn === G.turn ? G._loc : { turn: G.turn, rs: {} };\n" +
  "      var pastL = CFG.locGrow ? G.history[Math.max(0, G.history.length - 1 - CFG.nbWindow)] : null;\n" +
  "      G.order.forEach(function (o) {\n" +
  "        if (o === f || !G.factions[o].alive || G.factions[o].external || !borders(G, f, o)) return;\n" +
  "        if (!(o in LC.rs)) { var mine = income(G, o), sum = mine; G.order.forEach(function (x) { if (x !== o && G.factions[x].alive && !G.factions[x].external && borders(G, x, o)) sum += income(G, x); }); LC.rs[o] = sum ? mine / sum : 0; }\n" +
  "        if (CFG.locGrow && (!pastL || size(G, o) - (pastL.sizes[o] || 0) < CFG.locGrow)) return;\n" +
  "        var la = 2 * clamp((LC.rs[o] - CFG.locLow) / (CFG.locHigh - CFG.locLow), 0, 1);\n" +
  "        if (la > a) { h = o; a = la; }\n" +
  "      });\n" +
  "    }\n" +
  "    return { h: h, a: a };\n  }\n  // How close a faction is to becoming hegemon");
// aiRandPick 1: computer courts pick among the cards they could use at random (how much the choice matters).
qe("    offer.forEach(function (c) { if (sortOf(c) !== 'edict' && cannotPlay(G, f, c) && !(c.type === 'truce' && room)) return; if (!best || cardWorth(G, f, c) > cardWorth(G, f, best)) best = c; });",
  "    if (CFG.aiRandPick && f !== G.player) { var ok = offer.filter(function (c) { return !(sortOf(c) !== 'edict' && cannotPlay(G, f, c) && !(c.type === 'truce' && room)); }); return ok.length ? ok[Math.floor(G.rand() * ok.length)] : null; }\n" +
  "    offer.forEach(function (c) { if (sortOf(c) !== 'edict' && cannotPlay(G, f, c) && !(c.type === 'truce' && room)) return; if (!best || cardWorth(G, f, c) > cardWorth(G, f, best)) best = c; });");
qe("    locHeg: 0,", "    aiRandPick: 0, locHeg: 0,");
fs.writeFileSync('aitest/engine_t55.js', e);
console.log('t55 built');
