// War ledger on top of diagc.js (used by wardiag.js): for each war between a court and the bot, who declared it,
// how long it ran, and the provinces each side took, split by who started it.
load('aitest/diagc.js');
var D = (function (D0) {
  var L = { court: { wars: 0, turns: 0, botGain: 0, courtGain: 0, botGainW: 0, courtGainW: 0, noGain: 0, netBot: 0 }, bot: { wars: 0, turns: 0, botGain: 0, courtGain: 0, botGainW: 0, courtGainW: 0, noGain: 0, netBot: 0 } };
  var live = {}, own = null;
  function E() { return EENGINE; }
  function key(a, b) { return [a, b].sort().join('|'); }
  function close(k) { var w = live[k], S = L[w.side]; S.turns += w.end - w.since; if (!w.bg && !w.cg) S.noGain++; if (w.bg > w.cg) S.netBot++; delete live[k]; }
  return {
    pre: function (G, f) { D0.pre(G, f); own = G.provinces.map(function (p) { return { o: p.owner, w: p.wealth + p.level }; }); },
    post: function (G, f) {
      D0.post(G, f); var e = E();
      if (G._bal) Object.keys(G._bal).forEach(function (k) { if (k === "turn") return; L.rv = L.rv || { bot: 0, other: 0, none: 0 }; L.rv[G._bal[k] === f ? "bot" : G._bal[k] ? "other" : "none"]++; });
      G.order.forEach(function (c) {
        if (c === f) return;
        var k = key(c, f), w = G.wars[k];
        if (w && !live[k]) { live[k] = { since: w.since, side: w.aggressor === f ? 'bot' : 'court', bg: 0, cg: 0 }; L[live[k].side].wars++; }
        if (live[k]) live[k].end = G.turn;
      });
      G.provinces.forEach(function (p, i) {
        var a = own[i].o, b = p.owner; if (a === b) return;
        var c = a === f ? b : b === f ? a : null; if (!c || c === e.REBELS) return;
        var w = live[key(c, f)]; if (!w) return;
        if (b === f) { w.bg++; L[w.side].botGain++; L[w.side].botGainW += own[i].w; } else { w.cg++; L[w.side].courtGain++; L[w.side].courtGainW += own[i].w; }
      });
      Object.keys(live).forEach(function (k) { if (!G.wars[k] || !G.factions[k.split('|')[0]].alive || !G.factions[k.split('|')[1]].alive) close(k); });
    },
    report: function () {
      D0.report(); if (L.rv) print("rivals " + JSON.stringify(L.rv));
      ['court', 'bot'].forEach(function (s) { var S = L[s]; print('ledger ' + s + '-declared: wars ' + S.wars + ', war turns ' + S.turns + ', bot took ' + S.botGain + ' (worth ' + S.botGainW + '), court took ' + S.courtGain + ' (worth ' + S.courtGainW + '), no land changed ' + S.noGain + ', bot ahead ' + S.netBot); });
    },
    finish: function () { Object.keys(live).forEach(close); }
  };
})(D);
