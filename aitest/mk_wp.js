// War probe: engine_wp.js (from engine.js, Version 36) and driver diag14w.js (from diag14.js).
// How the computer courts and the bot fight their wars: turns at war, attacks, odds, battles, land taken.
// The probe only reads the game, so the games are the same as with the plain engine.
var fs = require('fs'), e = fs.readFileSync('engine.js', 'utf8'), d = fs.readFileSync('aitest/diag14.js', 'utf8');
function qe(a, b) { var n = e.split(a).length - 1; if (n !== 1) throw new Error('engine match ' + n + ': ' + a.slice(0, 80)); e = e.replace(a, function () { return b; }); }
var ON = "typeof WPROBE !== 'undefined' && !G.clone";
// Helpers, before menace().
qe("  function menace(G, f, o, q) {",
  "  function wpS(G, f) { return f === G.player ? WPROBE.bot : WPROBE.ai; }\n" +
  "  function wpAdd(S, k, v) { S[k] = (S[k] || 0) + (v == null ? 1 : v); }\n" +
  "  function wprobeTurn(G, attacks) {\n" +
  "    G.order.forEach(function (x) {\n" +
  "      var X = G.factions[x]; if (!X.alive || X.external) return;\n" +
  "      var S = wpS(G, x), foes = enemies(G, x).filter(function (o) { return G.factions[o] && G.factions[o].alive; });\n" +
  "      wpAdd(S, 'turns'); wpAdd(S, 'men', totalMen(G, x)); wpAdd(S, 'provs', size(G, x));\n" +
  "      var wa = 0, wm = 0, wl = 0, ra = 0, na = 0;\n" +
  "      attacks.forEach(function (a) { if (a.f !== x) return; var o = G.provinces[a.to].owner; if (o === REBELS) ra++; else if (atWar(G, x, o)) { wa++; wm += a.men; if (a.u.lead) wl++; } else na++; });\n" +
  "      wpAdd(S, 'rebAtk', ra); wpAdd(S, 'newWarAtk', na);\n" +
  "      if (!foes.length) { WPROBE.cur[x] = null; return; }\n" +
  "      wpAdd(S, 'war'); wpAdd(S, 'warMen', totalMen(G, x)); wpAdd(S, 'foes', foes.length);\n" +
  "      if (wa) wpAdd(S, 'warAtkTurns'); wpAdd(S, 'warAtk', wa); wpAdd(S, 'warAtkMen', wm); wpAdd(S, 'warLead', wl);\n" +
  "      var W = WPROBE.cur[x], c = !W ? 0 : W.best < 0.3 ? 1 : W.best < 0.6 ? 2 : W.best < W.th ? 3 : 4;\n" +
  "      wpAdd(S, 'c' + c); if (c === 4 && !wa) wpAdd(S, 'c4idle');\n" +
  "      if (W) { wpAdd(S, 'cn'); wpAdd(S, 'cMen', W.men); wpAdd(S, 'cD', W.D); wpAdd(S, 'cTh', W.th); wpAdd(S, 'cBest', W.best); wpAdd(S, 'cTot', W.tot); }\n" +
  "      var la = leaderAt(G, x); if (la != null) { var front = G.provinces[la].adj.some(function (j) { var o = G.provinces[j].owner; return o !== x && o !== REBELS && atWar(G, x, o); }); if (front) wpAdd(S, 'leadFront'); }\n" +
  "      WPROBE.cur[x] = null;\n" +
  "    });\n" +
  "  }\n" +
  "  function menace(G, f, o, q) {");
// Best odds this turn against a province of a power the court is at war with (first round of planning).
qe("        var tot = o0.tot, D = o0.D, wp = o0.wp;\n",
  "        var tot = o0.tot, D = o0.D, wp = o0.wp;\n" +
  "        if (" + ON + " && round === 0 && t.owner !== REBELS && atWar(G, f, t.owner)) { var WC = WPROBE.cur[f] = WPROBE.cur[f] || { best: -1 }; if (wp > WC.best) { WC.best = wp; WC.men = men; WC.D = D; WC.tot = tot; WC.th = thresh - (counter ? gene(G, f, 'counterOdds') : 0); } }\n");
// Each turn, once every army has left.
qe("    G.mid = snapshot(G);                                       // the map with every attacking army on the road\n",
  "    G.mid = snapshot(G);                                       // the map with every attacking army on the road\n" +
  "    if (" + ON + ") wprobeTurn(G, attacks);\n");
// Battles at a province.
qe("        victors.push(a);\n",
  "        victors.push(a);\n" +
  "        if (" + ON + " && a.f !== REBELS) { var WS = wpS(G, a.f), wk = d === REBELS ? 'R' : 'W'; wpAdd(WS, 'bat' + wk); wpAdd(WS, 'win' + wk); wpAdd(WS, 'odds' + wk, r.p); wpAdd(WS, 'sent' + wk, m0); wpAdd(WS, 'lost' + wk, m0 - a.men); wpAdd(WS, 'kill' + wk, share); }\n");
qe("        var al = a.u.lead;\n",
  "        if (" + ON + " && a.f !== REBELS) { var WS2 = wpS(G, a.f), wk2 = d === REBELS ? 'R' : 'W'; wpAdd(WS2, 'bat' + wk2); wpAdd(WS2, 'odds' + wk2, r.p); wpAdd(WS2, 'sent' + wk2, a.men); wpAdd(WS2, 'lost' + wk2, a.men); wpAdd(WS2, 'kill' + wk2, share - total(takeLosses(su, r.loss))); }\n" +
  "        var al = a.u.lead;\n");
// A province changes hands.
qe("      Fa.captured++; Fa.lastGain[d] = G.turn;\n",
  "      Fa.captured++; Fa.lastGain[d] = G.turn;\n" +
  "      if (" + ON + ") { wpAdd(wpS(G, f), d === REBELS ? 'capR' : 'capW'); if (d !== REBELS) wpAdd(wpS(G, d), 'lostProv'); }\n");
fs.writeFileSync('aitest/engine_wp.js', e);
function qd(a, b) { var n = d.split(a).length - 1; if (n !== 1) throw new Error('driver match ' + n + ': ' + a.slice(0, 80)); d = d.replace(a, function () { return b; }); }
d = 'var WPROBE = { cur: {}, bot: {}, ai: {} };\n' + d;
qd("D.report(); print('SCORE '", "print('WPROBE ' + JSON.stringify({ bot: WPROBE.bot, ai: WPROBE.ai }));\nD.report(); print('SCORE '");
fs.writeFileSync('aitest/diag14w.js', d);
console.log('war probe built');
