// Version 32: a fuller game record, so that a recorded game can be replayed and the computer courts' side seen.
//   - every turn: each court's provinces, income, men, gold, wars, feeling towards the player, planned war and
//     where its leader stands (after.courts), and every 5 turns who holds each province (after.map)
//   - the game's dice: G.rs when the turn is handed over and after it (open.rs, after.rs)
//   - the card offers: the cards on offer at each pick or turn-down ('~offer' entries among the acts)
//   - asks for peace, refused ones too (E.acceptsPeace uses the dice)
// Page only; engine unchanged. Rules text and the Menu tip say the courts are recorded too.
//   node aitest/mk_v32.js      (run in game4/, from index_v31.html)
var fs = require('fs'), h = fs.readFileSync('index_v31.html', 'utf8');
function q(a, b, all) { var n = h.split(a).length - 1; if (all ? n < 1 : n !== 1) throw new Error('page match ' + n + ': ' + a.slice(0, 80)); h = all ? h.split(a).join(b) : h.replace(a, function () { return b; }); }
q("VERSION = 31;", "VERSION = 32;");
q("'declareWar', 'chooseSide', 'decide', 'claimVictory', 'addMarch', 'addOrder', 'removeOrder'];",
  "'declareWar', 'chooseSide', 'decide', 'claimVictory', 'addMarch', 'addOrder', 'removeOrder', 'acceptsPeace'];");
// the courts, and the map every 5 turns
q("        provinces: E.owned(G, me).map(function (p) { return p.id + ':' + p.level + ':' + p.men; }) };\n    }\n",
  "        provinces: E.owned(G, me).map(function (p) { return p.id + ':' + p.level + ':' + p.men; }),\n" +
  "        courts: courts(G), map: G.turn % 5 === 0 ? G.provinces.map(function (p) { return p.owner; }) : undefined, rs: G.rs };\n" +
  "    }\n" +
  "    // Each living court: [provinces, income, men, gold, its wars, its feeling towards the player, the court it plans war on, its leader's province].\n" +
  "    function courts(G) {\n" +
  "      var o = {}, lead = {};\n" +
  "      G.provinces.forEach(function (p) { if (p.u && p.u.lead) lead[p.owner] = p.i; });\n" +
  "      G.order.forEach(function (f) {\n" +
  "        var F = G.factions[f]; if (f === G.player || !F.alive) return;\n" +
  "        var men = 0; E.owned(G, f).forEach(function (p) { men += p.men; });\n" +
  "        o[f] = [E.size(G, f), Math.round(E.income(G, f)), men, Math.round(F.gold), E.enemies(G, f).join(' '), Math.round((G.rel[f] || {})[G.player] || 0), F.intent ? F.intent.o : '', lead[f] != null ? lead[f] : -1];\n" +
  "      });\n" +
  "      return o;\n" +
  "    }\n");
// log acceptsPeace even when it says no; note the offer at every pick or turn-down
q("        var G = arguments[0], r = f.apply(E, arguments);\n        if (mine(G) && r !== false) {",
  "        var G = arguments[0];\n" +
  "        if ((k === 'pickCard' || k === 'skipOffer') && mine(G) && G.offer) acts.push(['~offer', G.offer.map(function (c) { return c.type + ':' + E.cardLv(c); })]);\n" +
  "        var r = f.apply(E, arguments);\n" +
  "        if (mine(G) && (r !== false || k === 'acceptsPeace')) {");
// the dice when the turn is handed over
q("        open = { t: G.turn, acts: acts, orders: copy(E.ordersOf(G, G.player)), marches: copy(E.marchesOf(G, G.player)) };",
  "        open = { t: G.turn, rs: G.rs, acts: acts, orders: copy(E.ordersOf(G, G.player)), marches: copy(E.marchesOf(G, G.player)) };");
var OLD = "the settings, your moves and how your realm stands each turn, and the result.", NEW = "the settings, your moves, how your realm and the computer courts stand each turn, and the result.";
q("Records each game you play here: " + OLD, "Records each game you play here: " + NEW, true);
q("recorded for the game’s maker: " + OLD, "recorded for the game’s maker: " + NEW);
if (h.indexOf('`') >= 0) throw new Error('backtick in index.html');
fs.writeFileSync('index.html', h); fs.writeFileSync('index_v32.html', h);
fs.copyFileSync('engine_v31.js', 'engine_v32.js');
console.log('Version 32 built');
