// Builds aitest/diag6.js from diag5.js: adds MODE 'tactic', a stand-in player that needs no extra income (2026-11-28).
//   War: one front at a time; picks a bordering court it outweighs tWr times, or tBusy times if that court is already
//        fighting another of its neighbours; the prize is its border land, weighted by choke/buffer (engine tacticMul)
//        and open land; it gathers first and opens with the attack (strike). Peace with anyone but the target, and with
//        the target once nothing was won for tStale turns or it proves too strong.
//   Battles: every attack at tOdds1 or better, from turn tMid at tOdds2; the king joins any attack he is next to
//        (leaderOdds 0) and rides with the army to the front (leaderSafe tSafe).
//   Needs an engine with pairKey, openLand and tacticMul exported (aitest/engine_t41.js). botv should add choke+buffer.
var fs = require('fs'), h = fs.readFileSync('aitest/diag5.js', 'utf8');
function q(a, b) { var n = h.split(a).length - 1; if (n !== 1) throw new Error('match ' + n + ': ' + a.slice(0, 80)); h = h.replace(a, function () { return b; }); }
q("cards: 0, aiup: 0 };", "cards: 0, aiup: 0, tWr: 1.5, tBusy: 0.9, tStale: 6, tMid: 40, tOdds1: 0.9, tOdds2: 0.95, tSafe: 1.2, tFirst: 8, tMinV: 3, tAlly: 1, tSpend: -1, tUp: 0.9, tRf: -1 };");
q("function botTurn(G, f, st) {",
  "function strength(G, o) { return E.factionStrength(G, o) + 1; }\n" +
  "function busyN(G, o, f) { return E.enemies(G, o).filter(function (x) { return x !== f && E.borders(G, x, o); }).length; }\n" +
  "function tacticProposals(G, f, st) {\n" +
  "  var F = G.factions[f];\n" +
  "  G.proposals.forEach(function (p) {\n" +
  "    if (p.type === 'alliance' && B.tAlly) E.formAlliance(G, f, p.from);\n" +
  "    if (p.type === 'peace' && E.atWar(G, f, p.from)) { var w = G.wars[E.pairKey(f, p.from)]; if (p.from !== st.target || !w || G.turn - Math.max(w.since, F.lastGain[p.from] || -99) >= B.tStale) { E.makePeace(G, f, p.from); if (p.from === st.target) st.target = null; } }\n" +
  "  });\n" +
  "  G.proposals = [];\n" +
  "}\n" +
  "function tacticDiplomacy(G, f, st) {\n" +
  "  var F = G.factions[f], myS = strength(G, f);\n" +
  "  E.enemies(G, f).forEach(function (e) {\n" +
  "    var w = G.wars[E.pairKey(f, e)]; if (!w) return;\n" +
  "    var tgt = st.target === e, stale = G.turn - Math.max(w.since, F.lastGain[e] || -99) >= B.tStale;\n" +
  "    var danger = strength(G, e) / (1 + 0.6 * busyN(G, e, f)) > myS * 0.8;\n" +
  "    if ((!tgt || stale || danger) && E.acceptsPeace(G, e, f)) { E.makePeace(G, f, e); if (tgt) st.target = null; }\n" +
  "  });\n" +
  "  var fronts = E.enemies(G, f).filter(function (e) { return E.borders(G, f, e); });\n" +
  "  if (fronts.length || (F.intent && G.turn - F.intent.since <= E.CFG.aiIntentTurns && G.factions[F.intent.o].alive)) return;\n" +
  "  if (G.turn < B.tFirst) return;\n" +
  "  var best = null, bs = 0;\n" +
  "  G.order.forEach(function (o) {\n" +
  "    var O = G.factions[o]; if (o === f || !O.alive || O.external || !E.borders(G, f, o) || E.allied(G, f, o) || G.truces[E.pairKey(f, o)]) return;\n" +
  "    var busy = busyN(G, o, f), r = myS * (1 + 0.6 * busy) / strength(G, o);\n" +
  "    if (r < (busy ? B.tBusy : B.tWr)) return;\n" +
  "    var v = 0; G.provinces.forEach(function (q) { if (q.owner !== o || !q.adj.some(function (j) { return G.provinces[j].owner === f; })) return; v += (q.wealth + q.level) * E.tacticMul(G, f, q); });\n" +
  "    var sc = v * Math.min(r, 3) * (busy ? 1.5 : 1) + 2 * E.openLand(G, f, o);\n" +
  "    if (sc > bs) { bs = sc; best = o; }\n" +
  "  });\n" +
  "  if (best && bs >= B.tMinV) { F.intent = { o: best, since: G.turn, coalition: false }; st.target = best; agg.tWars = (agg.tWars || 0) + 1; if (busyN(G, best, f)) agg.tBusyWars = (agg.tBusyWars || 0) + 1; }\n" +
  "}\n" +
  "// tSpend: with a war on or planned, gold beyond tSpend turns of income buys men where the army gathers, up to upkeep tUp x income.\n" +
  "function tacticMuster(G, f, st) {\n" +
  "  var F = G.factions[f], foes = E.enemies(G, f).filter(function (e) { return E.borders(G, f, e); }), tg = F.intent && G.factions[F.intent.o].alive ? F.intent.o : foes[0];\n" +
  "  if (!tg) return;\n" +
  "  var inc = E.income(G, f), c = E.CFG.manCost + E.CFG.manTechCost * F.tech, bud = F.gold - B.tSpend * inc;\n" +
  "  var n = Math.min(Math.floor(bud / c), Math.floor((inc * B.tUp - E.upkeep(G, f)) / E.CFG.upkeep));\n" +
  "  if (n < 2) return;\n" +
  "  var spot = F.stage != null && G.provinces[F.stage].owner === f && G.provinces[F.stage].adj.some(function (j) { return G.provinces[j].owner === tg; }) ? G.provinces[F.stage] : null;\n" +
  "  if (!spot) E.owned(G, f).forEach(function (p) { if (p.adj.some(function (j) { return G.provinces[j].owner === tg; }) && (!spot || E.provStrength(p) > E.provStrength(spot))) spot = p; });\n" +
  "  if (spot) { var got = E.recruit(G, f, spot.i, n); agg.tMen = (agg.tMen || 0) + (got || 0); }\n" +
  "}\n" +
  "function tacticTurn(G, f, st) {\n" +
  "  var F = G.factions[f];\n" +
  "  if (!st.br) { F.brain = JSON.parse(JSON.stringify(F.brain || {})); st.br = 1; }\n" +
  "  var odds = G.turn >= B.tMid ? B.tOdds2 : B.tOdds1, br = F.brain;\n" +
  "  br.attackOdds = odds; br.attackAggr = 0; br.commit = odds; br.counterOdds = 0; br.leaderOdds = 0; br.leaderSafe = B.tSafe; if (B.tRf >= 0) br.reinforceFear = B.tRf;\n" +
  "  tacticProposals(G, f, st); tacticDiplomacy(G, f, st); E.ai.spend(G, f); if (B.tSpend >= 0) tacticMuster(G, f, st); E.ai.military(G, f);\n" +
  "  var atk = G.orders.filter(function (o) { return o.f === f && G.provinces[o.to].owner !== f; });\n" +
  "  if (atk.length) { agg.atkT = (agg.atkT || 0) + 1; if (atk.some(function (o) { return o.u && o.u.lead; })) agg.kingT = (agg.kingT || 0) + 1; }\n" +
  "}\n" +
  "function botTurn(G, f, st) {");
q("  F.gold += E.income(G, f) * SKILL;\n", "  F.gold += E.income(G, f) * SKILL;\n  if (MODE === 'tactic') { tacticTurn(G, f, st); return; }\n");
q("    else setPers(G, f, MODE === 'honest' ||", "    else setPers(G, f, MODE === 'tactic' || MODE === 'honest' ||");
q("D.report(); print('SCORE '",
  "if (MODE === 'tactic') print('  TACTIC attack turns a game ' + ((agg.atkT || 0) / agg.n).toFixed(1) + ', with the king ' + pc((agg.kingT || 0) / Math.max(1, agg.atkT || 0)) + ', wars chosen a game ' + ((agg.tWars || 0) / agg.n).toFixed(1) + ', on a busy court ' + pc((agg.tBusyWars || 0) / Math.max(1, agg.tWars || 0)) + ', extra men a game ' + ((agg.tMen || 0) / agg.n).toFixed(0));\n" +
  "D.report(); print('SCORE '");
fs.writeFileSync('aitest/diag6.js', h);
console.log('diag6 built');
