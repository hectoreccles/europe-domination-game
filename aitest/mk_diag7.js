// Builds aitest/diag7.js from diag6.js: adds MODE 'plan', the tactical stand-in with its own battle planner (2026-11-28).
//   Diplomacy, card choices and spending as MODE 'tactic' (tacticDiplomacy, tSpend muster). Battles by its own rules:
//   Garrisons  engine garrisonNeed x pG on a border with a court at war with us, x pGp on any other border; inner land 0.
//   Odds       against what is in the province now, plus pRf x the owner's men next door (they may march in).
//   Attacks    greedy: each round the best target by worth / (1 + men needed / pMenScale), the king's attack worth
//              1 + pKingPref times as much. Each is sized to the least force that reaches pCommit (never below
//              tOdds1, from turn tMid tOdds2); the king rides with it whenever he is next to it and the odds hold.
//   Follow     the rest of the free men beside the king's target go in with him (pFollow), so the army moves forward.
//   March      every other free man steps toward the stage, the strongest province of ours beside the next objective;
//              the king goes with them when he is not attacking.
//   node aitest/mk_diag7.js      (run in game4/)
var fs = require('fs'), h = fs.readFileSync('aitest/diag6.js', 'utf8');
function q(a, b) { var n = h.split(a).length - 1; if (n !== 1) throw new Error('match ' + n + ': ' + a.slice(0, 80)); h = h.replace(a, function () { return b; }); }
q("tRf: -1 };", "tRf: -1, pG: 0.6, pGp: 0.4, pRf: 0.3, pCommit: 0.97, pKingPref: 2, pMenScale: 20, pFollow: 1, pHunt: 0.5, pDbg: 0 };");
q("function botTurn(G, f, st) {",
  "var PKINDS = ['cav', 'maa', 'harch', 'lcav', 'spear', 'bow', 'peas'];\n" +
  "function pWall(t) { return E.CFG.defenceBonus + 0.08 * (t.level - 1); }\n" +
  "function pNeed(G, f, p) {\n" +
  "  var base = E.ai.garrisonNeed(G, f, p); if (base <= 0) return 0;\n" +
  "  var war = false, any = false;\n" +
  "  p.adj.forEach(function (j) { var o = G.provinces[j].owner; if (o === f) return; any = true; if (o !== E.REBELS && E.atWar(G, f, o)) war = true; });\n" +
  "  return any ? base * (war ? B.pG : B.pGp) : 0;\n" +
  "}\n" +
  "// Free men of p beyond a garrison of keep, the best attackers first; never the king.\n" +
  "function pSpare(G, f, p, keep) {\n" +
  "  var stay = E.subArmy(E.copyArmy(p.u), E.reservedArmy(G, p.i)); delete stay.lead;\n" +
  "  var free = E.orderableArmy(G, p.i), D = E.defendStrength(stay, p.q, null), qm = E.qualityMult(p.q), send = {};\n" +
  "  PKINDS.forEach(function (k) { var have = free[k] || 0; if (!have || !E.UNITS[k]) return; var v = E.UNITS[k].def * qm, n = Math.min(have, Math.floor((D - keep) / v + 1e-9)); if (n > 0) { send[k] = n; D -= n * v; } });\n" +
  "  return send;\n" +
  "}\n" +
  "function pOdds(G, f, t, u, q) {\n" +
  "  var a = E.assaultOdds(G, u, q, t, f), reinf = 0;\n" +
  "  if (t.owner !== E.REBELS) t.adj.forEach(function (j) { var r = G.provinces[j]; if (r.owner === t.owner) reinf += E.provStrength(r); });\n" +
  "  var D = a.defence + B.pRf * reinf * pWall(t);\n" +
  "  return { wp: E.winProb(a.strength, D), S: a.strength, D: D };\n" +
  "}\n" +
  "function pValue(G, f, t, wp) {\n" +
  "  var v = (t.wealth + t.level) * E.tacticMul(G, f, t);\n" +
  "  if (t.prev === f && G.turn - t.prevTurn < 30) v *= 1.3;\n" +
  "  if (t.owner !== E.REBELS && t.u.lead) { var realm = 0; E.owned(G, t.owner).forEach(function (r) { realm += r.wealth + r.level; }); v += B.pHunt * wp * wp * realm; }\n" +
  "  return v;\n" +
  "}\n" +
  "// The least force from the provinces beside j that takes it at the odds wanted, or null.\n" +
  "function pPlan(G, f, j, need, thr, kingOk) {\n" +
  "  var t = G.provinces[j], srcs = [], men = 0, kAt = null, la = E.leaderAt(G, f);\n" +
  "  t.adj.forEach(function (k) {\n" +
  "    var p = G.provinces[k]; if (p.owner !== f) return;\n" +
  "    if (kingOk && la === k && E.orderableArmy(G, k).lead) kAt = k;\n" +
  "    var u = pSpare(G, f, p, need[k] || 0), n = E.total(u);\n" +
  "    if (n > 0) { srcs.push({ p: k, u: u, men: n, q: p.q }); men += n; }\n" +
  "  });\n" +
  "  if (!men && kAt == null) return null;\n" +
  "  function at(frac) {\n" +
  "    var u = {}, m = 0, qq = 0, parts = [];\n" +
  "    srcs.forEach(function (s) { var d = frac >= 1 ? E.copyArmy(s.u) : E.drawArmy(s.u, Math.max(1, Math.round(s.men * frac))), dn = E.total(d); E.addArmy(u, d); m += dn; qq += dn * s.q; parts.push({ p: s.p, u: d }); });\n" +
  "    if (kAt != null) { u.lead = 1; qq += G.provinces[kAt].q; m++; }\n" +
  "    var o = m ? pOdds(G, f, t, u, qq / m) : { wp: 0 }; o.parts = parts; o.men = m; return o;\n" +
  "  }\n" +
  "  var full = at(1);\n" +
  "  if (full.wp < thr) return null;\n" +
  "  var pick = full, want = Math.max(thr, B.pCommit);\n" +
  "  for (var x = 0.1; x < 0.999; x += 0.05) { var o = at(x); if (o.wp >= want) { pick = o; break; } }\n" +
  "  return { t: j, o: pick, king: kAt };\n" +
  "}\n" +
  "function planMilitary(G, f, st) {\n" +
  "  var F = G.factions[f], thr = G.turn >= B.tMid ? B.tOdds2 : B.tOdds1, need = {}, done = {}, kingT = null, wps = [];\n" +
  "  E.owned(G, f).forEach(function (p) { need[p.i] = pNeed(G, f, p); });\n" +
  "  var intent = F.intent && G.factions[F.intent.o] && G.factions[F.intent.o].alive && !E.atWar(G, f, F.intent.o) && !G.truces[E.pairKey(f, F.intent.o)] && G.turn - F.intent.since <= E.CFG.aiIntentTurns ? F.intent.o : null;\n" +
  "  function foe(o) { return o === E.REBELS || E.atWar(G, f, o) || o === intent; }\n" +
  "  function targets() { var T = {}; E.owned(G, f).forEach(function (p) { p.adj.forEach(function (j) { var r = G.provinces[j]; if (r.owner !== f && foe(r.owner) && !done[j]) T[j] = 1; }); }); return Object.keys(T).map(Number); }\n" +
  "  // 1. Attacks.\n" +
  "  for (var round = 0; round < 12; round++) {\n" +
  "    var best = null, bs = -1;\n" +
  "    targets().forEach(function (j) {\n" +
  "      var pl = pPlan(G, f, j, need, thr, kingT == null); if (!pl) return;\n" +
  "      var v = pValue(G, f, G.provinces[j], pl.o.wp) * (pl.king != null ? 1 + B.pKingPref : 1) / (1 + pl.o.men / B.pMenScale);\n" +
  "      if (v > bs) { bs = v; best = pl; }\n" +
  "    });\n" +
  "    if (!best) break;\n" +
  "    best.o.parts.forEach(function (s) { if (E.total(s.u)) E.addOrder(G, f, s.p, best.t, s.u); });\n" +
  "    if (best.king != null) { E.addOrder(G, f, best.king, best.t, { lead: 1 }); kingT = best.t; }\n" +
  "    done[best.t] = 1; wps.push(best.o.wp);\n" +
  "  }\n" +
  "  if (B.pDbg) { var mx = 0, nt = 0, kadj = false, la0 = E.leaderAt(G, f); targets().forEach(function (j) { nt++; var pl = pPlan(G, f, j, need, 0, true); if (pl && pl.o.wp > mx) mx = pl.o.wp; if (la0 != null && G.provinces[j].adj.indexOf(la0) >= 0) kadj = true; }); print('T' + G.turn + ' provs ' + E.size(G, f) + ' men ' + E.totalMen(G, f) + ' gold ' + F.gold + ' war ' + E.enemies(G, f).join('/') + ' intent ' + intent + ' attacks ' + wps.length + ' left targets ' + nt + ' best left ' + mx.toFixed(2) + ' king next to one ' + kadj + ' king at ' + la0 + ' stage ' + F.stage); }\n  // The army follows the king in.\n" +
  "  if (kingT != null && B.pFollow) G.provinces[kingT].adj.forEach(function (k) { var p = G.provinces[k]; if (p.owner !== f) return; var u = pSpare(G, f, p, need[k] || 0); if (E.total(u)) E.addOrder(G, f, k, kingT, u); });\n" +
  "  if (wps.length) { agg.atkT = (agg.atkT || 0) + 1; if (kingT != null) agg.kingT = (agg.kingT || 0) + 1; agg.pBat = (agg.pBat || 0) + wps.length; wps.forEach(function (w) { agg.pWp = (agg.pWp || 0) + w; if (w < 0.9) agg.pLow = (agg.pLow || 0) + 1; }); }\n" +
  "  // 2. The next objective and the stage beside it.\n" +
  "  var obj = null, os = -1;\n" +
  "  targets().forEach(function (j) {\n" +
  "    var t = G.provinces[j], u = {}; G.provinces[j].adj.forEach(function (k) { if (G.provinces[k].owner === f) E.addArmy(u, E.orderableArmy(G, k)); }); delete u.lead;\n" +
  "    var sc = (pValue(G, f, t, 1) + (t.owner === E.REBELS ? 0 : 3)) / (pOdds(G, f, t, {}, 1).D + 3);\n" +
  "    if (j === st.obj) sc *= 1.5;\n" +
  "    if (t.owner !== E.REBELS) sc *= 1.5;\n" +
  "    if (sc > os) { os = sc; obj = j; }\n" +
  "  });\n" +
  "  st.obj = obj;\n" +
  "  if (obj == null) return;\n" +
  "  var stage = null;\n" +
  "  G.provinces[obj].adj.forEach(function (k) { var p = G.provinces[k]; if (p.owner === f && (!stage || E.provStrength(p) > E.provStrength(stage))) stage = p; });\n" +
  "  if (!stage) return;\n" +
  "  F.stage = stage.i;\n" +
  "  var dist = {}; dist[stage.i] = 0; var queue = [stage.i];\n" +
  "  while (queue.length) { var i = queue.shift(); G.provinces[i].adj.forEach(function (j) { if (G.provinces[j].owner === f && dist[j] == null) { dist[j] = dist[i] + 1; queue.push(j); } }); }\n" +
  "  var la = E.leaderAt(G, f), kingFree = la != null && kingT == null && E.orderableArmy(G, la).lead;\n" +
  "  E.owned(G, f).filter(function (p) { return dist[p.i] > 0; }).forEach(function (p) {\n" +
  "    var u = pSpare(G, f, p, need[p.i] || 0), step = null;\n" +
  "    p.adj.forEach(function (j) { if (dist[j] === dist[p.i] - 1 && (step == null || E.provStrength(G.provinces[j]) > E.provStrength(G.provinces[step]))) step = j; });\n" +
  "    if (step == null) return;\n" +
  "    if (kingFree && p.i === la) u.lead = 1;\n" +
  "    if (E.total(u) || u.lead) E.addOrder(G, f, p.i, step, u);\n" +
  "  });\n" +
  "}\n" +
  "function planTurn(G, f, st) {\n" +
  "  var F = G.factions[f];\n" +
  "  tacticProposals(G, f, st); tacticDiplomacy(G, f, st); E.ai.spend(G, f); if (B.tSpend >= 0) tacticMuster(G, f, st); planMilitary(G, f, st);\n" +
  "}\n" +
  "function botTurn(G, f, st) {");
q("  if (MODE === 'tactic') { tacticTurn(G, f, st); return; }\n", "  if (MODE === 'tactic') { tacticTurn(G, f, st); return; }\n  if (MODE === 'plan') { planTurn(G, f, st); return; }\n");
q("    else setPers(G, f, MODE === 'tactic' ||", "    else setPers(G, f, MODE === 'plan' || MODE === 'tactic' ||");
q("if (MODE === 'tactic') print('  TACTIC", "if (MODE === 'plan') print('  PLAN battles a game ' + ((agg.pBat || 0) / agg.n).toFixed(1) + ', mean odds ' + pc((agg.pWp || 0) / Math.max(1, agg.pBat || 0)) + ', under 90% ' + pc((agg.pLow || 0) / Math.max(1, agg.pBat || 0)) + ', king lost ' + (agg.lfights / agg.n).toFixed(2) + ' battles a game and fell in ' + pc(agg.lruin / agg.n));\nif (MODE === 'tactic' || MODE === 'plan') print('  TACTIC");
fs.writeFileSync('aitest/diag7.js', h);
console.log('diag7 built');
