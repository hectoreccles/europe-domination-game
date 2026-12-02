// Observes the computer courts' use of fortune cards and events in computer-only games.
//   jsc aitest/obs.js -- seeds turns seedBase [cfg]   (run from game4/)
// cfg: comma list of CFG overrides, plus aiv=name1+name2 to give every court those AI upgrades.
load('data.js'); load('geometry.js'); load('engine.js');
var E = EENGINE, A = arguments, SEEDS = +(A[0] || 4), TURNS = +(A[1] || 150), BASE = +(A[2] || 1000), AIV = {};
(A[3] || '').split(',').forEach(function (kv) { if (!kv) return; var p = kv.split('='); if (p[0] === 'aiv') p[1].split('+').forEach(function (x) { AIV[x] = 1; }); else E.CFG[p[0]] = +p[1]; });
var S = { games: 0, played: {}, timedTurns: {}, timedIdle: {}, held: 0, heldTurns: 0, unrestEvents: 0, unrestLost: 0, unrestKept: 0, unrestCourts: 0,
  raids: 0, menTurns: 0, raidWins: 0, raidLoot: 0, plagueMen: 0, famineMen: 0, truceWinning: 0, truces: 0, plagueKills: 0, plagues: 0, skip: 0, cards: 0, hoard: 0, hoardTurns: 0, edictWorth: {} };
function men(G, f) { var n = 0; G.provinces.forEach(function (p) { if (p.owner === f) n += p.men; }); return n; }
for (var g = 0; g < SEEDS; g++) {
  var G = E.newGame(EDATA, { seed: BASE + g, player: null, difficulty: 'hard', cards: true, cardsAll: true });
  G.order.forEach(function (f) { G.factions[f].aiv = AIV; });
  S.games++;
  var seenHand = {};
  for (var t = 0; t < TURNS && !G.winner; t++) {
    var before = {}; G.order.forEach(function (f) { before[f] = { men: men(G, f), gold: G.factions[f].gold, cards: G.factions[f].cards || 0 }; });
    var warnUnrest = G.events && G.events.warn && G.events.warn.type === 'unrest' && G.events.warn.at === G.turn + 1 ? G.events.warn : null;
    E.endTurn(G);
    // battles this turn by court: attacks made, defences fought
    var att = {}, def = {};
    (G.reports || []).forEach(function (r) {
      (r.armies || []).forEach(function (a) { att[a.f] = (att[a.f] || 0) + 1; });
      if (r.before && r.before.owner) def[r.before.owner] = (def[r.before.owner] || 0) + 1;
      if (r.who && r.type === 'clash') r.who.forEach(function (f) { att[f] = (att[f] || 0) + 1; });
    });
    G.provinces.forEach(function (p) { if (p.owner === E.REBELS) return; if (p.plague > 0) S.plagueMen += p.men * E.CFG.plagueToll; if (p.famine > 0) S.famineMen += p.men * E.CFG.harvestLoss; S.menTurns += p.men; });
    G.order.forEach(function (f) {
      var F = G.factions[f]; if (!F.alive) return;
      (F.hand || []).forEach(function (h) {
        var key = h.id + ':' + f;
        if (!seenHand[key]) { seenHand[key] = 1; S.played[h.type] = (S.played[h.type] || 0) + 1;
          if (h.type === 'truce') { S.truces++; }
        }
        if ((h.type === 'crusade' || h.type === 'fortify') && h.left >= 0 && h.played && G.turn - h.played <= E.cardTurns(h.type) && G.turn > h.played) {
          S.timedTurns[h.type] = (S.timedTurns[h.type] || 0) + 1;
          var busy = h.type === 'crusade' ? att[f] : def[f];
          if (!busy) S.timedIdle[h.type] = (S.timedIdle[h.type] || 0) + 1;
        }
      });
      S.held += (F.held || []).length; S.heldTurns++;
      S.hoard += F.gold; S.hoardTurns++;
    });
  }
  // events from the log
  G.log.forEach(function (l) {
    var m;
    if (/rose in revolt against/.test(l.text)) S.unrestLost++;
    if (/and kept it loyal to/.test(l.text)) S.unrestKept++;
    if (/^Unrest stirs across Europe/.test(l.text)) { S.unrestEvents++; S.unrestCourts += l.who.length; }
    if ((m = /^(Vikings|Pirates) \((\d+)\) landed/.exec(l.text))) { S.raids++; if (/now hold it/.test(l.text)) { S.raidWins++; var lm = /carried off (\d+) gold/.exec(l.text); if (lm) S.raidLoot += +lm[1]; } }
    if ((m = /poisoned the wells of .*: (\d+) m/.exec(l.text))) { S.plagues++; S.plagueKills += +m[1]; }
  });
}
var out = { games: S.games, played: S.played };
out.crusadeIdle = S.timedTurns.crusade ? +(S.timedIdle.crusade / S.timedTurns.crusade).toFixed(2) : null;
out.fortifyIdle = S.timedTurns.fortify ? +(S.timedIdle.fortify / S.timedTurns.fortify).toFixed(2) : null;
out.heldAvg = +(S.held / S.heldTurns).toFixed(2);
out.goldAvg = +(S.hoard / S.hoardTurns).toFixed(0);
out.unrest = { events: S.unrestEvents, courtsHit: S.unrestCourts, lost: S.unrestLost, kept: S.unrestKept };
out.raids = { n: S.raids, won: S.raidWins, loot: S.raidLoot };
out.plagueEventMen = Math.round(S.plagueMen / S.games); out.famineMen = Math.round(S.famineMen / S.games); out.avgMen = Math.round(S.menTurns / S.games / TURNS);
out.plagueCard = { n: S.plagues, killsAvg: S.plagues ? +(S.plagueKills / S.plagues).toFixed(1) : 0 };
print(JSON.stringify(out));
