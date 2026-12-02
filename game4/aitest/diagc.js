// Counters for the computer courts' habits against the bot (f), used by diag5.js.
//   open    bot provinces next to a court that the court's free men next door would take at 80% odds (no help counted)
//           war: the two are at war; peace: no war, truce or alliance
//   decl    wars a court declared on the bot, and how many came with no attack on the bot that turn
//   lost    court provinces the bot took: how many were the court's richest, and how often the court had
//           a bigger army somewhere else than the one that took it
//   stack   at war with the bot: the court's biggest army as a share of all its men
var D = (function () {
  var S = { openWar: 0, openWarHit: 0, openPeace: 0, openPeaceHit: 0, openPeaceRich: 0, decl: 0, declIdle: 0, declByAttack: 0,
    lost: 0, lostTop: 0, lostTop3: 0, lostBigElse: 0, lostEmptyish: 0, stackN: 0, stackShare: 0, turns: 0, warTurns: 0, firstHitLag: 0, firstHitN: 0, noHitWars: 0 };
  var pre = null, pendingWar = {};
  function E() { return EENGINE; }
  function strengthOf(G, p) { return E().provStrength(p); }
  function preF(G, f) {
    var e = E(), P = { open: [], wars: {}, own: {}, stack: {} };
    G.provinces.forEach(function (p) { P.own[p.i] = p.owner; });
    G.order.forEach(function (c) {
      if (c === f || !G.factions[c].alive) return;
      P.wars[c] = e.atWar(G, c, f);
      var best = 0, men = 0;
      e.owned(G, c).forEach(function (p) { men += p.men; best = Math.max(best, p.men); });
      P.stack[c] = { best: best, men: men };
      if (P.wars[c] && men > 0) { S.stackN++; S.stackShare += best / men; }
    });
    // Open bot provinces.
    e.owned(G, f).forEach(function (t) {
      var D0 = e.defendStrength(t.u, t.q, null) * (e.CFG.defenceBonus + 0.08 * (t.level - 1));
      var by = {};
      t.adj.forEach(function (j) {
        var q = G.provinces[j], c = q.owner;
        if (c === f || c === e.REBELS || !G.factions[c] || !G.factions[c].alive) return;
        var u = e.availableArmy(q); delete u.lead; var nd = e.ai.garrisonNeed(G, c, q), hd = e.holding(q); if (hd <= nd * 1.05) (P.tight = P.tight || {})[c + "|" + t.i] = 1;
        var n = e.total(u); if (!n) return;
        // keep a third at home
        var s = e.attackStrength(u, q.q, t.u) * 0.67;
        by[c] = (by[c] || 0) + s;
      });
      Object.keys(by).forEach(function (c) {
        if (e.winProb(by[c], D0) < 0.8) return;
        var war = e.atWar(G, c, f), peace = !war && !G.truces[[c, f].sort().join('|')] && !e.allied(G, c, f);
        var key = [c, f].sort().join('|');
        peace = !war && !G.truces[key] && !G.alliances[key];
        if (war || peace) P.open.push({ c: c, t: t.i, war: war, rich: t.wealth >= 6 });
      });
    });
    P.logN = G.log.length; pre = P;
  }
  function postF(G, f) {
    var e = E(), P = pre; if (!P) return;
    S.turns++;
    if (G.turn === 50 || G.turn === 100) { var cc = 0, cn = 0, ci = 0; G.order.forEach(function (c) { if (c === f || !G.factions[c].alive) return; cc += G.factions[c].cards || 0; ci += e.income(G, c); cn++; }); if (cn) { S["cc" + G.turn] = (S["cc" + G.turn] || 0) + cc / cn; S["ci" + G.turn] = (S["ci" + G.turn] || 0) + ci / cn; S["bc" + G.turn] = (S["bc" + G.turn] || 0) + (G.factions[f].cards || 0); S["bi" + G.turn] = (S["bi" + G.turn] || 0) + e.income(G, f); S["n" + G.turn] = (S["n" + G.turn] || 0) + 1; } }
    G.log.slice(P.logN).forEach(function (l) { if (l.type === "fall" && l.who) { if (l.who[1] === f) S.fallByBot = (S.fallByBot || 0) + 1; else if (l.who[0] !== f) S.fallOther = (S.fallOther || 0) + 1; } });
    (G.reports || []).forEach(function (r) { if (r.type === "capture" && r.before && r.before.owner === f && r.winner !== f) S.botLost = (S.botLost || 0) + 1; if ((r.type === "capture" || r.type === "repulse") && r.before && r.before.owner === f) S.botAttacked = (S.botAttacked || 0) + 1; });
    (G.reports || []).forEach(function (r) { if (r.type === "capture" && r.winner === f && r.before && r.before.owner === e.REBELS) S.rebelTaken = (S.rebelTaken || 0) + 1; });
    G.log.slice(P.logN).forEach(function (l) { if ((l.type === "war" || l.type === "coalition") && l.who && l.who[1] === f && l.who[0] !== f) { var k = l.type === "coalition" ? "kCoal" : /honoured/.test(l.text) ? "kAlly" : /schism/.test(l.text) ? "kSchism" : "kPlain"; S[k] = (S[k] || 0) + 1; } });
    var hit = {};   // court -> provinces of the bot it attacked
    (G.reports || []).forEach(function (r) {
      (r.armies || []).forEach(function (a) { if (a.f !== f && P.own[a.to] === f) { (hit[a.f] = hit[a.f] || {})[a.to] = 1; } });
    });
    P.open.forEach(function (o) {
      var h = hit[o.c] && hit[o.c][o.t];
      if (o.war) { S.openWar++; if (h) S.openWarHit++; else if (P.tight && P.tight[o.c + "|" + o.t]) S.missTight = (S.missTight || 0) + 1; }
      else { S.openPeace++; if (h) S.openPeaceHit++; if (o.rich) S.openPeaceRich++; }
    });
    G.order.forEach(function (c) {
      if (c === f) return;
      var w = G.wars[[c, f].sort().join('|')];
      if (w && P.wars[c] === false && w.aggressor === c) {
        S.decl++;
        if (!hit[c]) { S.declIdle++; pendingWar[c] = G.turn; } else { S.declByAttack++; }
      }
      if (pendingWar[c] != null) {
        if (!w) { S.noHitWars++; delete pendingWar[c]; }
        else if (hit[c] && pendingWar[c] < G.turn) { S.firstHitLag += G.turn - pendingWar[c]; S.firstHitN++; delete pendingWar[c]; }
      }
    });
    // Provinces the bot took from courts.
    (G.reports || []).forEach(function (r) {
      if (r.type !== 'capture' || r.winner !== f) return;
      var c = r.before && r.before.owner;
      if (!c || c === e.REBELS || c === f) return;
      S.lost++;
      var t = G.provinces[r.where];
      // rank of this province among the court's land before the turn
      var land = G.provinces.filter(function (p) { return P.own[p.i] === c; }).sort(function (a, b) { return (b.wealth + b.level) - (a.wealth + a.level); });
      var rank = land.indexOf(t);
      if (rank === 0) S.lostTop++;
      if (rank >= 0 && rank < 3) S.lostTop3++;
      var atk = 0; (r.armies || []).forEach(function (a) { if (a.f === f) atk = Math.max(atk, a.men); });
      var st = P.stack[c];
      if (st && st.best > atk && st.best > (r.before.men || 0)) S.lostBigElse++;
      if ((r.before.men || 0) * 3 < atk) S.lostEmptyish++;
    });
  }
  function pc(a, b) { return b ? (100 * a / b).toFixed(1) + '%' : '-'; }
  function report() {
    print('DIAG open-at-war ' + S.openWar + ' hit ' + pc(S.openWarHit, S.openWar) +
      ' | open-at-peace ' + S.openPeace + ' (rich ' + S.openPeaceRich + ') hit ' + pc(S.openPeaceHit, S.openPeace));
    print('DIAG wars declared on bot ' + S.decl + ', with no attack that turn ' + pc(S.declIdle, S.decl) + ', first attack after ' + (S.firstHitN ? (S.firstHitLag / S.firstHitN).toFixed(1) : '-') + ' turns, never attacked ' + S.noHitWars);
    print('DIAG provinces lost to bot ' + S.lost + ': the court’s richest ' + pc(S.lostTop, S.lost) + ', top three ' + pc(S.lostTop3, S.lost) +
      ', bigger army elsewhere ' + pc(S.lostBigElse, S.lost) + ', held by under a third of the attackers ' + pc(S.lostEmptyish, S.lost));
    print('DIAG at war with bot, biggest army share of men ' + pc(S.stackShare, S.stackN) + ' over ' + S.stackN + ' court-turns');
    print('DIAGJSON ' + JSON.stringify(S));
  }
  return { pre: preF, post: postF, report: report };
})();
