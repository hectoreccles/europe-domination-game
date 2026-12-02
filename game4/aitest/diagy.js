// Why courts at war with the bot pass up open bot land (used by whydiag.js, with the instrumented engine_t39i.js).
// An opening: a bot province that a court's free men next door (two thirds of them, no garrison kept, no help)
// would take at 80% odds. Each opening the court did not attack is filed under the reason aiMilitary recorded.
load('aitest/diagw.js');
var D = (function (D0) {
  var W = { open: 0, hit: 0 }, open = [];
  function E() { return EENGINE; }
  return {
    pre: function (G, f) {
      D0.pre(G, f); var e = E(); open = []; G._why = {}; G._pred = {};
      e.owned(G, f).forEach(function (t) {
        var D1 = e.defendStrength(t.u, t.q, null) * (e.CFG.defenceBonus + 0.08 * (t.level - 1)), by = {};
        t.adj.forEach(function (j) {
          var q = G.provinces[j], c = q.owner;
          if (c === f || c === e.REBELS || !G.factions[c] || !G.factions[c].alive || !e.atWar(G, c, f)) return;
          var u = e.availableArmy(q); delete u.lead; if (!e.total(u)) return;
          by[c] = (by[c] || 0) + e.attackStrength(u, q.q, t.u) * 0.67;
        });
        Object.keys(by).forEach(function (c) { if (e.winProb(by[c], D1) >= 0.8) open.push({ c: c, t: t.i, w: t.wealth + t.level }); });
      });
    },
    post: function (G, f) {
      D0.post(G, f);
      var hit = {};
      (G.reports || []).forEach(function (r) { (r.armies || []).forEach(function (a) { hit[a.f + '|' + a.to] = 1; }); });
      (G.reports || []).forEach(function (r) { if (!r.before || r.before.owner !== f || r.type === "clash") return; (r.armies || []).forEach(function (a) { var p = G._pred && G._pred[a.f + "|" + r.where]; if (!p) return; var b = Math.min(9, Math.floor(p.wp * 10)), br = Math.min(9, Math.floor(p.raw * 10)); W.cal = W.cal || {}; var c = W.cal[b] = W.cal[b] || [0, 0]; c[0]++; if (r.winner === a.f) c[1]++; W.calr = W.calr || {}; var cr = W.calr[br] = W.calr[br] || [0, 0]; cr[0]++; if (r.winner === a.f) cr[1]++; }); });
      open.forEach(function (o) {
        W.open++; var k = o.c + '|' + o.t;
        if (hit[k]) { W.hit++; return; }
        var y = (G._why && G._why[k]) || 'none';
        if (/^odds/.test(y)) { var p = y.split(':'), wp = +p[1], th = +p[2]; W.oddsN = (W.oddsN || 0) + 1; W.oddsWp = (W.oddsWp || 0) + wp; W.oddsTh = (W.oddsTh || 0) + th; y = wp >= th - 0.1 ? 'odds-close' : wp >= 0.5 ? 'odds-mid' : 'odds-low'; }
        W[y] = (W[y] || 0) + 1;
      });
    },
    report: function () {
      D0.report();
      print('WHYJSON ' + JSON.stringify(W));
    },
    finish: function () { D0.finish(); }
  };
})(D);
