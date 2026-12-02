var K2 = { games: 0, courtTurns: 0, pocketTurns: 0, pocket1: 0, falls: 0, f: {}, dead: 0, allyJoin: 0, allyJoinNoBorder: 0, allyJoinDead10: 0, coalJoin: 0, coalJoinDead10: 0 };
function k2add(k, v) { K2.f[k] = (K2.f[k] || 0) + (v == null ? 1 : v); }
function k2comp(G, o, i) { var seen = {}, q = [i], n = 0; seen[i] = 1; while (q.length) { var x = q.pop(); n++; G.provinces[x].adj.forEach(function (j) { if (!seen[j] && G.provinces[j].owner === o) { seen[j] = 1; q.push(j); } }); } return n; }
var CPROBE = { ev: [], pick: [], S: { games: 0, g70: 0, bot40: 0, bot70: 0, ai40: 0, ai70: 0, max40: 0, max70: 0, top70: 0, botReb40: 0, aiReb40: 0, aiOnBot70: 0, courts: 0, picks: { bot: {}, ai: {} }, offered: { bot: {}, ai: {} }, ti40: { bot: 0, ai: 0, top: 0 } } };
// Stage and exploit tester: plays one faction through many games and reports when it
// reaches each share of Europe's income, and how often it wins.
//   jsc stages.js -- seeds turns mode skill cfg [engine] [factions]
// mode: honest  the AI's own brain with a bold personality
//       cheese  hit and run wars, ignoring truces
//       turtle  stop at `cap` provinces, then only develop, research and defend
//       chest   turtle and hoard gold until turn `at`, then spend it all and attack
//       (cfg brain=1 with honest: the faction plays the trained Cunning brain, as the computer courts do there)
//       park    grow to `park` share of income, sit there `hold` turns hoarding, then attack
// skill: extra income as a multiple of real income, standing in for a human out-playing the AI.
// cfg: comma list of engine CFG overrides plus the bot's own settings (cap, at, park, hold, tech, seedBase, difficulty).
load('data.js'); load('aitest/diagc.js'); load(arguments[5] && arguments[5] !== '-' ? arguments[5] : 'engine.js');
var E = EENGINE, A = arguments, SEEDS = +(A[0] || 10), TURNS = +(A[1] || 150), MODE = A[2] || 'honest', SKILL = +(A[3] || 0);
var B = { cap: 10, at: 60, park: 0.24, hold: 20, tech: 1, seedBase: 10000, brain: 0, style: -1, leaders: 1, lodds: -1, lflee: -1, cards: 0, aiup: 0, tWr: 1.5, tBusy: 0.9, tStale: 6, tMid: 40, tOdds1: 0.9, tOdds2: 0.95, tSafe: 1.2, tFirst: 8, tMinV: 3, tAlly: 1, tSpend: -1, tUp: 0.9, tRf: -1, pG: 0.6, pGp: 0.4, pRf: 0.3, pCommit: 0.97, pKingPref: 2, pMenScale: 20, pFollow: 1, pHunt: 0.5, pDbg: 0, pSim: 0, pSub: 0, pOther: 1, pKMin: 6, pKMargin: 0.02, pKFull: 1, pKSafe: 0.1, pKPeace: 0.5, pAlly: 0, pIdle: 6, pIdleCut: 0.8, pKArmy: 1, pDef: 0, pShown: 0, pCards: 0 };   // aiup=1: the computer courts (not the tested faction) value edicts over their lifetime   // cards=1: the tested faction plays fortune cards (takeOffers: the computer's own choices); 2: every court does   // leaders=0: no leaders; lodds / lflee: the tested faction's own leaderOdds / leaderFlee   // style: 0 feudal, 1 cunning, 2 varied for the computer courts   // brain=1: the tested faction plays its trained Cunning brain
(A[4] || '').split(',').forEach(function (kv) { if (!kv) return; var p = kv.split('='); if (p[0] === 'aiv') { B.aiv = p[1]; return; } if (p[0] === 'aig') { B.aig = p[1]; return; } if (p[0] === 'mix') { B.mix = p[1]; return; } if (p[0] === 'botv') { B.botv = p[1]; return; } if (p[0] === 'botbrain') { B.botbrain = JSON.parse(readFile(p[1])); return; } if (p[0] === 'botg') { B.botg = p[1]; return; } if (p[0] === 'start') { B.start = p[1]; return; } if (p[0] === 'milstat') { B.milstat = 1; return; } if (p[0] in B) B[p[0]] = +p[1]; else E.CFG[p[0]] = +p[1]; });
var TEST = (A[6] || 'english,french,hre,byzantines,polish,spanish').split(',');
var STRONG = { aggression: 1, growth: 0.55, tech: 0.9, caution: 0.15, loyalty: 0.1 };
var TH = [0.15, 0.20, 0.25, 0.30, 0.45];
function share(G, f) { return E.hegemonTest(G, f).share; }
function mapIncome(G) { var t = 0; G.provinces.forEach(function (p) { if (p.owner === E.REBELS) t += E.provIncome(p); }); G.order.forEach(function (f) { t += E.income(G, f); }); return t; }
function avgLevel(G, f) { var ps = E.owned(G, f), s = 0; ps.forEach(function (p) { s += p.level; }); return ps.length ? s / ps.length : 0; }

function cheeseDiplomacy(G, f) {
  var F = G.factions[f];
  E.enemies(G, f).forEach(function (e) { if ((F.lastGain[e] || -99) >= G.turn - 3 && E.acceptsPeace(G, e, f)) E.makePeace(G, f, e); });
  if (E.enemies(G, f).length) return;
  var mine = E.factionStrength(G, f), best = null, br = 1.3;
  G.order.forEach(function (o) { if (o === f || !G.factions[o].alive || !E.borders(G, f, o)) return; var r = mine / (E.factionStrength(G, o) + 1); if (r > br) { br = r; best = o; } });
  var rebelsLeft = E.owned(G, f).some(function (p) { return p.adj.some(function (j) { return G.provinces[j].owner === E.REBELS; }); });
  if (best && (!rebelsLeft || br > 2.5)) E.declareWar(G, f, best);
}
// A human turtle: develop everything whatever the payback, buy troop quality, and keep
// the garrisons the AI would. Everything else stays in the treasury.
function turtleSpend(G, f, develop) {
  var F = G.factions[f], again = develop !== false;
  while (again) {
    again = false;
    E.owned(G, f).sort(function (a, b) { return E.improveCost(a) / a.wealth - E.improveCost(b) / b.wealth; })
      .forEach(function (p) { if (p.level < E.CFG.levelMax && F.gold - 20 >= E.improveCost(p) && E.improve(G, f, p.i)) again = true; });
  }
  if (B.tech && F.tech < E.CFG.techMax && avgLevel(G, f) >= 2.5) E.upgradeTech(G, f);
  var allow = Math.min(F.gold, E.income(G, f) * 0.5), hidden = F.gold - allow;
  F.gold = allow; E.ai.spend(G, f); F.gold += hidden;
}
// All in: every coin on men at the front, keeping enough to pay them for six turns.
function blitzSpend(G, f) {
  var F = G.factions[f], c = E.CFG.manCost + E.CFG.manTechCost * F.tech;
  if (B.tech && F.tech < 3 && F.gold > 3 * E.CFG.techBase * Math.pow(F.tech + 1, 1.5)) E.upgradeTech(G, f);
  E.ai.spend(G, f);
  var mine = E.owned(G, f); if (!mine.length) return;
  var spot = F.stage != null && G.provinces[F.stage].owner === f ? G.provinces[F.stage] : null;
  if (!spot) spot = mine.slice().sort(function (a, b) { return E.ai.threatAt(G, f, b) - E.ai.threatAt(G, f, a); })[0];
  var men = E.totalMen(G, f), inc = E.income(G, f), up = E.CFG.upkeep;
  var n = Math.floor(F.gold / c);
  if ((men + n) * up > inc) n = Math.floor((F.gold + 6 * inc - 6 * up * men) / (c + 6 * up));
  if (n > 0) E.recruit(G, f, spot.i, n);
}
function proposals(G, f, peaceful) {
  G.proposals.forEach(function (p) {
    if (p.type === 'alliance') E.formAlliance(G, f, p.from);
    if (p.type === 'peace' && (peaceful || E.enemies(G, f).length > 1)) E.makePeace(G, f, p.from);
  });
  G.proposals = [];
}
function setPers(G, f, strong) {
  var P = G.factions[f].pers;
  if (strong) for (var k in STRONG) P[k] = STRONG[k]; else { P.growth = 1; P.tech = 0.9; P.aggression = 0.2; P.caution = 0.5; }
}

function strength(G, o) { return E.factionStrength(G, o) + 1; }
function busyN(G, o, f) { return E.enemies(G, o).filter(function (x) { return x !== f && E.borders(G, x, o); }).length; }
function tacticProposals(G, f, st) {
  var F = G.factions[f];
  G.proposals.forEach(function (p) {
    if (p.type === 'alliance' && B.tAlly && (B.pAlly || !E.borders(G, f, p.from))) E.formAlliance(G, f, p.from);
    if (p.type === 'peace' && E.atWar(G, f, p.from)) { var w = G.wars[E.pairKey(f, p.from)]; if (p.from !== st.target || !w || G.turn - Math.max(w.since, F.lastGain[p.from] || -99) >= B.tStale) { E.makePeace(G, f, p.from); if (p.from === st.target) st.target = null; } }
  });
  G.proposals = [];
}
function tacticDiplomacy(G, f, st) {
  var F = G.factions[f], myS = strength(G, f);
  E.enemies(G, f).forEach(function (e) {
    var w = G.wars[E.pairKey(f, e)]; if (!w) return;
    var tgt = st.target === e, stale = G.turn - Math.max(w.since, F.lastGain[e] || -99) >= B.tStale;
    var danger = strength(G, e) / (1 + 0.6 * busyN(G, e, f)) > myS * 0.8;
    if ((!tgt || stale || danger) && E.acceptsPeace(G, e, f)) { E.makePeace(G, f, e); if (tgt) st.target = null; }
  });
  var fronts = E.enemies(G, f).filter(function (e) { return E.borders(G, f, e); });
  if (fronts.length || (F.intent && G.turn - F.intent.since <= E.CFG.aiIntentTurns && G.factions[F.intent.o].alive)) { st.idle = 0; return; }
  if (G.turn < B.tFirst) return;
  st.idle = (st.idle || 0) + 1;
  var cut = Math.pow(B.pIdleCut, Math.floor(st.idle / B.pIdle)), wr = Math.max(1, B.tWr * cut), wb = Math.max(0.7, B.tBusy * cut), allyOk = st.idle >= 2 * B.pIdle;
  var best = null, bs = 0;
  G.order.forEach(function (o) {
    var O = G.factions[o]; if (o === f || !O.alive || O.external || !E.borders(G, f, o) || (E.allied(G, f, o) && !allyOk) || G.truces[E.pairKey(f, o)]) return;
    var busy = busyN(G, o, f), r = myS * (1 + 0.6 * busy) / strength(G, o);
    if (r < (busy ? wb : wr)) return;
    var v = 0; G.provinces.forEach(function (q) { if (q.owner !== o || !q.adj.some(function (j) { return G.provinces[j].owner === f; })) return; v += (q.wealth + q.level) * E.tacticMul(G, f, q); });
    var sc = v * Math.min(r, 3) * (busy ? 1.5 : 1) + 2 * E.openLand(G, f, o);
    if (sc > bs) { bs = sc; best = o; }
  });
  if (best && bs >= B.tMinV) { if (E.allied(G, f, best)) { E.breakAlliance(G, f, best); agg.pBreak = (agg.pBreak || 0) + 1; } st.idle = 0; F.intent = { o: best, since: G.turn, coalition: false }; st.target = best; agg.tWars = (agg.tWars || 0) + 1; if (busyN(G, best, f)) agg.tBusyWars = (agg.tBusyWars || 0) + 1; }
}
// tSpend: with a war on or planned, gold beyond tSpend turns of income buys men where the army gathers, up to upkeep tUp x income.
function tacticMuster(G, f, st) {
  var F = G.factions[f], foes = E.enemies(G, f).filter(function (e) { return E.borders(G, f, e); }), tg = F.intent && G.factions[F.intent.o].alive ? F.intent.o : foes[0];
  if (!tg) return;
  var inc = E.income(G, f), c = E.CFG.manCost + E.CFG.manTechCost * F.tech, bud = F.gold - B.tSpend * inc;
  var n = Math.min(Math.floor(bud / c), Math.floor((inc * B.tUp - E.upkeep(G, f)) / E.CFG.upkeep));
  if (n < 2) return;
  var spot = F.stage != null && G.provinces[F.stage].owner === f && G.provinces[F.stage].adj.some(function (j) { return G.provinces[j].owner === tg; }) ? G.provinces[F.stage] : null;
  if (!spot) E.owned(G, f).forEach(function (p) { if (p.adj.some(function (j) { return G.provinces[j].owner === tg; }) && (!spot || E.provStrength(p) > E.provStrength(spot))) spot = p; });
  if (spot) { var got = E.recruit(G, f, spot.i, n); agg.tMen = (agg.tMen || 0) + (got || 0); }
}
function tacticTurn(G, f, st) {
  var F = G.factions[f];
  if (!st.br) { F.brain = JSON.parse(JSON.stringify(F.brain || {})); st.br = 1; }
  var odds = G.turn >= B.tMid ? B.tOdds2 : B.tOdds1, br = F.brain;
  br.attackOdds = odds; br.attackAggr = 0; br.commit = odds; br.counterOdds = 0; br.leaderOdds = 0; br.leaderSafe = B.tSafe; if (B.tRf >= 0) br.reinforceFear = B.tRf;
  tacticProposals(G, f, st); tacticDiplomacy(G, f, st); E.ai.spend(G, f); if (B.tSpend >= 0) tacticMuster(G, f, st); E.ai.military(G, f);
  var atk = G.orders.filter(function (o) { return o.f === f && G.provinces[o.to].owner !== f; });
  if (atk.length) { agg.atkT = (agg.atkT || 0) + 1; if (atk.some(function (o) { return o.u && o.u.lead; })) agg.kingT = (agg.kingT || 0) + 1; }
}
var PKINDS = ['cav', 'maa', 'harch', 'lcav', 'spear', 'bow', 'peas'];
function pWall(t) { return E.CFG.defenceBonus + 0.08 * (t.level - 1); }
function pNeed(G, f, p) {
  var base = E.ai.garrisonNeed(G, f, p); if (base <= 0) return 0;
  var war = false, any = false;
  p.adj.forEach(function (j) { var o = G.provinces[j].owner; if (o === f) return; any = true; if (o !== E.REBELS && E.atWar(G, f, o)) war = true; });
  return any ? base * (war ? B.pG : B.pGp) : 0;
}
// Free men of p beyond a garrison of keep, the best attackers first; never the king.
function pSpare(G, f, p, keep) {
  var stay = E.subArmy(E.copyArmy(p.u), E.reservedArmy(G, p.i)); delete stay.lead;
  var free = E.orderableArmy(G, p.i), D = E.defendStrength(stay, p.q, null), qm = E.qualityMult(p.q), send = {};
  PKINDS.forEach(function (k) { var have = free[k] || 0; if (!have || !E.UNITS[k]) return; var v = E.UNITS[k].def * qm, n = Math.min(have, Math.floor((D - keep) / v + 1e-9)); if (n > 0) { send[k] = n; D -= n * v; } });
  return send;
}
var PRED = null, OTHER = {};
// The garrisons expected once the courts' predicted marches are in, by province (only where they change);
// men marching out are taken away only with pSub. OTHER: the strength of other courts' predicted attacks on a province.
var ATKU = {};
function pPredict(G, f) {
  var C = E.cloneState(G); C.planner = f; E.predictOthers(C, f); OTHER = {}; ATKU = {};
  var P = {};
  C.orders.forEach(function (o) {
    var from = G.provinces[o.from], to = G.provinces[o.to], u = E.copyArmy(o.u); delete u.lead;
    if (from.owner === f || o.f === f) return;
    if (to.owner === f) { var A = ATKU[o.to] = ATKU[o.to] || { u: {}, m: 0, qm: 0 }; E.addArmy(A.u, o.u); A.m += E.total(u); A.qm += E.total(u) * from.q; return; }
    if (B.pSub) { P[o.from] = P[o.from] || E.copyArmy(from.u); E.subArmy(P[o.from], u); if (o.u.lead) delete P[o.from].lead; }
    if (to.owner === o.f) { P[o.to] = P[o.to] || E.copyArmy(to.u); E.addArmy(P[o.to], u); if (o.u.lead) P[o.to].lead = 1; }
    else if (to.owner !== f) OTHER[o.to] = (OTHER[o.to] || 0) + E.attackStrength(o.u, from.q, to.u, null);
  });
  return P;
}
function pOdds(G, f, t, u, q, shown) {
  if (shown) { var a0 = E.assaultOdds(G, u, q, t, f); return { wp: a0.chance, S: a0.strength, D: a0.defence }; }
  var other = PRED && OTHER[t.i] ? OTHER[t.i] * B.pOther : 0;
  if (PRED && PRED[t.i]) { var t2 = Object.create(t); t2.u = PRED[t.i]; t = t2; }
  var a = E.assaultOdds(G, u, q, t, f), reinf = 0;
  if (t.owner !== E.REBELS) t.adj.forEach(function (j) { var r = G.provinces[j]; if (r.owner === t.owner) reinf += E.provStrength(r); });
  var D = a.defence + B.pRf * reinf * pWall(t) + other;
  return { wp: E.winProb(a.strength, D), S: a.strength, D: D };
}
function pValue(G, f, t, wp) {
  var v = (t.wealth + t.level) * E.tacticMul(G, f, t);
  if (t.prev === f && G.turn - t.prevTurn < 30) v *= 1.3;
  if (t.owner !== E.REBELS && t.u.lead) { var realm = 0; E.owned(G, t.owner).forEach(function (r) { realm += r.wealth + r.level; }); v += B.pHunt * wp * wp * realm; }
  return v;
}
// The least force from the provinces beside j that takes it at the odds wanted, or null.
function pPlan(G, f, j, need, thr, kingOk) {
  var t = G.provinces[j], srcs = [], men = 0, kAt = null, la = E.leaderAt(G, f);
  t.adj.forEach(function (k) {
    var p = G.provinces[k]; if (p.owner !== f) return;
    if (kingOk && la === k && E.orderableArmy(G, k).lead) kAt = k;
    var u = pSpare(G, f, p, need[k] || 0), n = E.total(u);
    if (n > 0) { srcs.push({ p: k, u: u, men: n, q: p.q }); men += n; }
  });
  if (!men && kAt == null) return null;
  function at(frac) {
    var u = {}, m = 0, qq = 0, parts = [];
    srcs.forEach(function (s) { var d = frac >= 1 ? E.copyArmy(s.u) : E.drawArmy(s.u, Math.max(1, Math.round(s.men * frac))), dn = E.total(d); E.addArmy(u, d); m += dn; qq += dn * s.q; parts.push({ p: s.p, u: d }); });
    if (kAt != null) { u.lead = 1; qq += G.provinces[kAt].q; m++; }
    var o = m ? pOdds(G, f, t, u, qq / m, B.pShown && kAt == null) : { wp: 0 }; o.parts = parts; o.men = m; return o;
  }
  var full = at(1);
  if (kAt != null && (men < B.pKMin || full.wp < thr + B.pKMargin)) { kAt = null; if (!men) return null; full = at(1); }
  if (full.wp < thr) return null;
  if (kAt != null && B.pKFull) return { t: j, o: full, king: kAt };
  var pick = full, want = Math.max(thr, B.pCommit);
  for (var x = 0.1; x < 0.999; x += 0.05) { var o = at(x); if (o.wp >= want) { pick = o; break; } }
  return { t: j, o: pick, king: kAt };
}
// The defence the garrison of p needs so an attack of strength S wins at no more than pDef.
function pNeedVs(p, S) { var lo = 0, hi = S * 4 + 1; for (var k = 0; k < 30; k++) { var mid = (lo + hi) / 2; if (E.winProb(S, mid) > B.pDef) lo = mid; else hi = mid; } return hi / pWall(p); }
function pDefend(G, f, need) {
  var list = [];
  Object.keys(ATKU).forEach(function (k) {
    var i = +k, p = G.provinces[i], A = ATKU[i]; if (p.owner !== f || !A.m) return;
    var nd = pNeedVs(p, E.attackStrength(A.u, A.qm / A.m, p.u, null)); if (nd <= need[i]) return;
    list.push({ p: p, nd: nd, w: p.wealth + p.level });
  });
  list.sort(function (a, b) { return b.w - a.w; });
  list.forEach(function (x) {
    var p = x.p, have = E.holding(p), gap = x.nd - have, givers = [], can = 0;
    if (gap <= 0) { need[p.i] = Math.max(need[p.i], x.nd); return; }
    p.adj.forEach(function (j) { var r = G.provinces[j]; if (r.owner !== f || ATKU[j]) return; var u = pSpare(G, f, r, need[j] || 0); var s = E.defendStrength(u, p.q, null); if (s > 0) { givers.push({ j: j, u: u }); can += s; } });
    if (can < gap) return;   // cannot be held: leave it
    need[p.i] = Math.max(need[p.i], x.nd);
    givers.forEach(function (g) {
      if (gap <= 0) return;
      var send = {}, qm = E.qualityMult(p.q);
      PKINDS.slice().reverse().forEach(function (k) { var n = g.u[k] || 0; while (n > 0 && gap > 0) { send[k] = (send[k] || 0) + 1; n--; gap -= E.UNITS[k].def * qm; } });
      if (E.total(send)) { E.addOrder(G, f, g.j, p.i, send); agg.pDefMen = (agg.pDefMen || 0) + E.total(send); }
    });
    agg.pDefN = (agg.pDefN || 0) + 1;
  });
}
function planMilitary(G, f, st) {
  var F = G.factions[f], thr = G.turn >= B.tMid ? B.tOdds2 : B.tOdds1, need = {}, done = {}, kingT = null, wps = [];
  E.owned(G, f).forEach(function (p) { need[p.i] = pNeed(G, f, p); });
  PRED = B.pSim ? pPredict(G, f) : null;
  if (B.pDef > 0 && PRED) pDefend(G, f, need);
  var intent = F.intent && G.factions[F.intent.o] && G.factions[F.intent.o].alive && !E.atWar(G, f, F.intent.o) && !G.truces[E.pairKey(f, F.intent.o)] && G.turn - F.intent.since <= E.CFG.aiIntentTurns ? F.intent.o : null;
  function foe(o) { return o === E.REBELS || E.atWar(G, f, o) || o === intent; }
  function targets() { var T = {}; E.owned(G, f).forEach(function (p) { p.adj.forEach(function (j) { var r = G.provinces[j]; if (r.owner !== f && foe(r.owner) && !done[j]) T[j] = 1; }); }); return Object.keys(T).map(Number); }
  // 1. Attacks.
  for (var round = 0; round < 12; round++) {
    var best = null, bs = -1;
    targets().forEach(function (j) {
      var pl = pPlan(G, f, j, need, thr, kingT == null); if (!pl) return;
      var v = pValue(G, f, G.provinces[j], pl.o.wp) * (pl.king != null ? 1 + B.pKingPref : 1) / (1 + pl.o.men / B.pMenScale);
      if (v > bs) { bs = v; best = pl; }
    });
    if (!best) break;
    best.o.parts.forEach(function (s) { if (E.total(s.u)) E.addOrder(G, f, s.p, best.t, s.u); });
    if (best.king != null) { E.addOrder(G, f, best.king, best.t, { lead: 1 }); kingT = best.t; if (B.pDbg === 2) { var tt = G.provinces[best.t]; print('K T' + G.turn + ' ' + f + ' -> ' + tt.name + ' (' + tt.owner + ') men there ' + tt.men + ' predicted ' + (PRED && PRED[tt.i] ? E.total(PRED[tt.i]) : '-') + ' sending ' + best.o.men + ' wp ' + best.o.wp.toFixed(2) + ' S ' + best.o.S.toFixed(1) + ' D ' + best.o.D.toFixed(1)); } }
    done[best.t] = 1; wps.push(best.o.wp);
  }
  if (B.pDbg) { var mx = 0, nt = 0, kadj = false, la0 = E.leaderAt(G, f); targets().forEach(function (j) { nt++; var pl = pPlan(G, f, j, need, 0, true); if (pl && pl.o.wp > mx) mx = pl.o.wp; if (la0 != null && G.provinces[j].adj.indexOf(la0) >= 0) kadj = true; }); print('T' + G.turn + ' provs ' + E.size(G, f) + ' men ' + E.totalMen(G, f) + ' gold ' + F.gold + ' war ' + E.enemies(G, f).join('/') + ' intent ' + intent + ' attacks ' + wps.length + ' left targets ' + nt + ' best left ' + mx.toFixed(2) + ' king next to one ' + kadj + ' king at ' + la0 + ' stage ' + F.stage); }
  // The army follows the king in.
  if (kingT != null && B.pFollow) G.provinces[kingT].adj.forEach(function (k) { var p = G.provinces[k]; if (p.owner !== f) return; var u = pSpare(G, f, p, need[k] || 0); if (E.total(u)) E.addOrder(G, f, k, kingT, u); });
  if (wps.length) { agg.atkT = (agg.atkT || 0) + 1; if (kingT != null) agg.kingT = (agg.kingT || 0) + 1; agg.pBat = (agg.pBat || 0) + wps.length; wps.forEach(function (w) { agg.pWp = (agg.pWp || 0) + w; if (w < 0.9) agg.pLow = (agg.pLow || 0) + 1; }); }
  // 2. The next objective and the stage beside it.
  var obj = null, os = -1;
  targets().forEach(function (j) {
    var t = G.provinces[j], u = {}; G.provinces[j].adj.forEach(function (k) { if (G.provinces[k].owner === f) E.addArmy(u, E.orderableArmy(G, k)); }); delete u.lead;
    var sc = (pValue(G, f, t, 1) + (t.owner === E.REBELS ? 0 : 3)) / (pOdds(G, f, t, {}, 1).D + 3);
    if (j === st.obj) sc *= 1.5;
    if (t.owner !== E.REBELS) sc *= 1.5;
    if (sc > os) { os = sc; obj = j; }
  });
  st.obj = obj;
  if (obj == null) return;
  var stage = null;
  G.provinces[obj].adj.forEach(function (k) { var p = G.provinces[k]; if (p.owner === f && (!stage || E.provStrength(p) > E.provStrength(stage))) stage = p; });
  if (!stage) return;
  F.stage = stage.i;
  var dist = {}; dist[stage.i] = 0; var queue = [stage.i];
  while (queue.length) { var i = queue.shift(); G.provinces[i].adj.forEach(function (j) { if (G.provinces[j].owner === f && dist[j] == null) { dist[j] = dist[i] + 1; queue.push(j); } }); }
  var la = E.leaderAt(G, f), kingFree = la != null && kingT == null && E.orderableArmy(G, la).lead;
  E.owned(G, f).filter(function (p) { return dist[p.i] > 0; }).forEach(function (p) {
    var u = pSpare(G, f, p, need[p.i] || 0), step = null;
    p.adj.forEach(function (j) { if (dist[j] === dist[p.i] - 1 && (step == null || E.provStrength(G.provinces[j]) > E.provStrength(G.provinces[step]))) step = j; });
    if (step == null) return;
    if (kingFree && p.i === la) u.lead = 1;
    if (E.total(u) || u.lead) E.addOrder(G, f, p.i, step, u);
  });
}
function pRisk(G, f, i, ex) {
  var A0 = ATKU[i], A = { u: A0 ? E.copyArmy(A0.u) : {}, m: A0 ? A0.m : 0, qm: A0 ? A0.qm : 0 }, p = G.provinces[i];
  // Any court next door may strike without warning (a planned strike is hidden from the foresight): its men count x pKPeace, at war x 1.
  if (B.pKPeace > 0) p.adj.forEach(function (j) { var r = G.provinces[j], o = r.owner; if (o === f || o === E.REBELS || E.allied(G, f, o) || !r.men) return; var w = E.atWar(G, f, o) ? 1 : B.pKPeace, n = Math.round(r.men * w); if (n < 1) return; var d = E.drawArmy(E.copyArmy(r.u), n); delete d.lead; E.addArmy(A.u, d); A.m += n; A.qm += n * r.q; });
  if (!A.m) return 0;
  var u = E.subArmy(E.copyArmy(p.u), E.reservedArmy(G, i));
  G.orders.forEach(function (o) { if (o.f === f && o.to === i) E.addArmy(u, o.u); });
  if (ex) E.addArmy(u, ex);
  u.lead = 1;
  return E.winProb(E.attackStrength(A.u, A.qm / A.m, u, null), E.defendStrength(u, p.q, A.u, null) * pWall(p));
}
function pKingSafe(G, f) {
  if (!PRED) return;
  var la = E.leaderAt(G, f); if (la == null) return;
  var ko = null; G.orders.forEach(function (o) { if (o.f === f && o.from === la && o.u.lead) ko = o; });
  if (ko && G.provinces[ko.to].owner !== f) return;   // he is attacking
  var at = ko ? ko.to : la;
  if (pRisk(G, f, at) <= B.pKSafe) return;
  if (ko) { delete ko.u.lead; ko.men = E.total(ko.u); if (!ko.men) E.removeOrder(G, ko); }
  var esc = {};
  if (B.pKArmy) {
    G.orders.slice().forEach(function (o) { if (o.f === f && o.from === la && G.provinces[o.to].owner === f) E.removeOrder(G, o); });
    esc = E.orderableArmy(G, la); delete esc.lead;
  }
  var best = la, br = pRisk(G, f, la);
  G.provinces[la].adj.forEach(function (j) { if (G.provinces[j].owner !== f) return; var r = pRisk(G, f, j, esc); if (r < br - 0.01) { br = r; best = j; } });
  agg.kMoves = (agg.kMoves || 0) + 1;
  if (best !== la) { var go = E.copyArmy(esc); go.lead = 1; E.addOrder(G, f, la, best, go); }
}
function planTurn(G, f, st) {
  var F = G.factions[f];
  tacticProposals(G, f, st); tacticDiplomacy(G, f, st); E.ai.spend(G, f); if (B.tSpend >= 0) tacticMuster(G, f, st); planMilitary(G, f, st); if (B.pKSafe < 1) pKingSafe(G, f);
}
function botTurn(G, f, st) {
  var F = G.factions[f]; if (!F.alive) return;
  F.gold += E.income(G, f) * SKILL;
  if (MODE === 'tactic') { tacticTurn(G, f, st); return; }
  if (MODE === 'plan') { planTurn(G, f, st); return; }
  if (MODE === 'honest') { proposals(G, f); E.ai.diplomacy(G, f); E.ai.spend(G, f); E.ai.military(G, f); return; }
  if (MODE === 'cheese') { proposals(G, f); cheeseDiplomacy(G, f); E.ai.spend(G, f); E.ai.military(G, f); return; }
  var blitz = false, quiet = false;
  if (MODE === 'turtle') quiet = E.size(G, f) >= B.cap;
  else if (MODE === 'chest') { blitz = G.turn >= B.at; quiet = !blitz && E.size(G, f) >= B.cap; }
  else if (MODE === 'park') {
    if (!st.parked && share(G, f) >= B.park) st.parked = G.turn;
    blitz = st.parked && G.turn >= st.parked + B.hold;
    quiet = st.parked && !blitz;
  }
  if (blitz) {
    if (!st.blitz) { st.blitz = G.turn; st.chest = F.gold; st.share0 = share(G, f); st.size0 = E.size(G, f); setPers(G, f, true); }
    proposals(G, f); cheeseDiplomacy(G, f); blitzSpend(G, f); E.ai.military(G, f); return;
  }
  if (MODE === 'park' && !st.parked) { proposals(G, f); E.ai.diplomacy(G, f); E.ai.spend(G, f); E.ai.military(G, f); return; }
  proposals(G, f, true);
  E.enemies(G, f).forEach(function (e) { if (E.acceptsPeace(G, e, f)) E.makePeace(G, f, e); });
  // Parked just under the line: stop developing if that would carry us over it.
  turtleSpend(G, f, MODE !== 'park' || share(G, f) < B.park + 0.005);
  if (!quiet || E.enemies(G, f).length) E.ai.military(G, f); else E.ai.military(G, f, { noAttack: true });
}

// The tested faction's card choices (start, and one after every battle its leader wins), taken by the
// computer's own rule: the most valuable card it can use, played at once unless it is an edict, which it
// keeps in hand (in place of a weaker one when the hand is full); with nothing usable, the gold.
function takeOffers(G, f) {
  while (G.offer) {
    var o = G.offer, w = G.offerWhere, n = (G.offerQueue || []).shift();
    G.offer = n ? n.cards : null; G.offerWhere = n ? n.where : null;
    var before = G.factions[f].cards || 0;
    var pick = null; if (B.pCards) ['tithe', 'charter'].forEach(function (ty) { if (pick) return; o.forEach(function (c) { if (!pick && c.type === ty && (E.mergeTarget(G, f, c) != null || (G.factions[f].held || []).length < E.CFG.handMax || (G.factions[f].held || []).some(function (x) { return x.type !== 'tithe' && x.type !== 'charter'; }))) pick = c; }); });
    if (pick) { var F0 = G.factions[f]; F0.held = F0.held || []; if (E.mergeTarget(G, f, pick) == null && F0.held.length >= E.CFG.handMax) { var di = null, dw = Infinity; F0.held.forEach(function (x, i) { if (x.type === 'tithe' || x.type === 'charter') return; var v = E.cardLv(x); if (v < dw) { dw = v; di = i; } }); F0.held.splice(di, 1); } E.aiTakeCard(G, f, [pick], w); agg.uPick = (agg.uPick || 0) + 1; }
    else E.aiTakeCard(G, f, o, w);
    agg.offers = (agg.offers || 0) + 1; if ((G.factions[f].cards || 0) === before) agg.skips = (agg.skips || 0) + 1;
  }
}

var agg = { lfights: 0, lruin: 0, lplans: 0, fell: 0, n: 0, dead: 0, win: 0, winT: 0, heg: 0, hegT: 0, blitz: 0, chest: 0, b10: 0, b20: 0, b30: 0, bn: 0 };
var first = TH.map(function () { return { n: 0, t: 0, size: 0, gold: 0, tech: 0, lvl: 0 }; });
var snaps = {}; [20, 40, 60, 80, 100, 150].forEach(function (t) { snaps[t] = { n: 0, share: 0, size: 0, gold: 0, map: 0, tech: 0, lvl: 0, inc: 0, men: 0 }; });
TEST.forEach(function (f) {
  for (var i = 0; i < SEEDS; i++) {
    // cfg start=<saved game>: every game starts from that position (a recorded game), with its own dice from seedBase + i.
    var G = B.start ? E.deserialize(readFile(B.start)) : E.newGame(EDATA, { seed: B.seedBase + i, player: f, difficulty: ['easy', 'medium', 'hard', 'veryhard', 'extreme', 'outrageous', 'absurd', 'cunning'][E.CFG.difficulty] || 'medium', style: ['feudal', 'cunning', 'varied', 'vigilant'][B.style], leaders: !!B.leaders, cards: B.cards > 0, cardsAll: B.cards > 1 });
    if (B.start) { G.manual = false; G.rs = ((B.seedBase + i) * 2654435761) | 0; G.pending = null; }
    if (B.aiup) G.order.forEach(function (o) { if (o !== f) G.factions[o].aiv = { worthEdict: 1 }; });
    // cfg aig=gene:value+gene:value sets those brain genes for every computer court, over its own brain.
    if (B.aig) G.order.forEach(function (o) { if (o === f) return; var br = G.factions[o].brain ? JSON.parse(JSON.stringify(G.factions[o].brain)) : {}; B.aig.split('+').forEach(function (x) { var q = x.split(':'); br[q[0]] = +q[1]; }); G.factions[o].brain = br; });
    // cfg aiv=a+b+k:v gives every computer court those upgrade switches (aiv), never the tested faction.
    if (B.aiv) G.order.forEach(function (o) { if (o === f) return; var v = G.factions[o].aiv = G.factions[o].aiv || {}; B.aiv.split('+').forEach(function (x) { var q = x.split(':'); v[q[0]] = q.length > 1 ? +q[1] : 1; }); });
    if (B.mix) { var mr = (B.seedBase + i) * 7919 + 17, mrnd = function () { mr = (mr * 1103515245 + 12345) % 2147483648; return mr / 2147483648; }, mc = G.order.filter(function (o) { return o !== f; }); for (var mi = mc.length - 1; mi > 0; mi--) { var mj = Math.floor(mrnd() * (mi + 1)), mx = mc[mi]; mc[mi] = mc[mj]; mc[mj] = mx; } var mk = 0; B.mix.split('+').forEach(function (x) { var q = x.split(':'), st = E.STYLES[q[0]]; for (var n = 0; n < +q[1] && mk < mc.length; n++, mk++) { var o = mc[mk], br = G.factions[o].brain ? JSON.parse(JSON.stringify(G.factions[o].brain)) : {}; for (var g in st) br[g] = st[g]; G.factions[o].brain = br; G.factions[o].mixStyle = q[0]; } }); }
    takeOffers(G, f);
    E.HOOK.cardN = 0;
    if (B.brain && E.TRAINED[f]) G.factions[f].brain = E.TRAINED[f];
    else setPers(G, f, MODE === 'plan' || MODE === 'tactic' || MODE === 'honest' || MODE === 'cheese' || MODE === 'park');
    if (B.lodds >= 0 || B.lflee >= 0) { var br = G.factions[f].brain = G.factions[f].brain ? JSON.parse(JSON.stringify(G.factions[f].brain)) : {}; if (B.lodds >= 0) br.leaderOdds = B.lodds; if (B.lflee >= 0) br.leaderFlee = B.lflee; }
    // botv / botg: switches and genes for the tested faction itself, a bot that plays more like a strong human.
    if (B.botbrain) G.factions[f].brain = JSON.parse(JSON.stringify(B.botbrain));   // a fixed brain for the bot, whatever the engine ships
    if (B.botv) { var bv = G.factions[f].aiv = {}; B.botv.split('+').forEach(function (x) { bv[x] = 1; }); }
    if (B.botg) { var bg = G.factions[f].brain = G.factions[f].brain ? JSON.parse(JSON.stringify(G.factions[f].brain)) : {}; B.botg.split('+').forEach(function (x) { var q = x.split(':'); bg[q[0]] = +q[1]; }); }
    E.HOOK.leader = function (G2, who, p, outs, role, got) { if (who === f && B.pDbg === 2) print('  LOST T' + G2.turn + ' ' + role + ' p ' + p.toFixed(2) + ' got away ' + got + ' ' + JSON.stringify((G2.reports || []).slice(-1).map(function (r) { return r.text; })));
    if (who === f) { agg.lfights++; if (!got) agg.lruin++; agg['kl_' + role] = (agg['kl_' + role] || 0) + 1; agg['kp_' + role] = (agg['kp_' + role] || 0) + p; if (!got) agg['kf_' + role] = (agg['kf_' + role] || 0) + 1; } };
    var HL1 = E.HOOK.leader; E.HOOK.leader = function (G2, who, p, outs, role, got, by, around) { HL1.apply(null, arguments); if (who === f || got) return;
      K2.falls++; var sz = E.size(G2, who), home = G2._k2home && G2._k2home[who];
      k2add('role_' + role); k2add('by_' + (by === f ? 'bot' : by === E.REBELS ? 'rebels' : 'court'));
      if (!outs) k2add('noEscape'); if (sz <= 2) k2add('last2');
      if (home && home.pocket) k2add('fromPocket'); if (home && home.pocket && !outs) k2add('pocketNoEscape');
      k2add('odds', p); if (p >= 0.9) k2add('odds90'); if (p < 0.5) k2add('oddsUnder50');
      if (role === 'defence' && around != null) { k2add('defMen', home ? home.men : 0); if (home && home.men <= 15) k2add('defThin'); }
      var multi = (G2.reports || []).slice(-3).some(function (r) { return /3-way|4-way|way battle/.test(r.text || ''); }); if (multi) k2add('multiway');
    };
    E.HOOK.plan = function (G2, who) { if (who === f) agg.lplans++; };
    // milstat: for every court at war with the bot, each turn, its best chance against a bot province it borders.
    if (B.milstat) E.HOOK.mil = function (G2, who, o) { if (!E.atWar(G2, who, f)) return; var M = agg.mil = agg.mil || { ct: {} }, k = G2.turn + ':' + who, c = M.ct[k] = M.ct[k] || { best: -1, gap: 9, men: 0, def: 0, n: 0, courtMen: E.totalMen(G2, who), botMen: E.totalMen(G2, f) }; c.n++; if (o.wp > c.best) { c.best = o.wp; c.gap = o.thresh - o.wp; c.men = o.men; c.def = o.def; } };
    CPROBE.ev = []; CPROBE.pick = []; CPROBE.t40 = null;
    var hit = TH.map(function () { return 0; }), won = 0, hegT = 0, st = {}, at = {}, scs = 0, lastSh = 0;
    while (G.turn < TURNS && !G.winner) {
      takeOffers(G, f); botTurn(G, f, st); D.pre(G, f); if (E.endTurn(G)) E.endTurn(G); D.post(G, f);
      var F = G.factions[f]; if (!F.alive) break;
      G._k2home = {}; G.order.forEach(function (o) { var O = G.factions[o]; if (o === f || !O.alive) return; var la = E.leaderAt(G, o); if (la == null) return; var sz = E.size(G, o), c = k2comp(G, o, la), pk = sz >= 3 && c * 2 < sz; K2.courtTurns++; if (pk) { K2.pocketTurns++; if (c === 1) K2.pocket1++; } G._k2home[o] = { pocket: pk, men: G.provinces[la].men }; });
      (G.log || []).forEach(function (L) { if (L._k2) return; L._k2 = 1; if (L.type !== 'war' && L.type !== 'coalition') return; if (L.text.indexOf(G.factions[f].name + '.') < 0) return; var who = L.who && L.who[0]; if (!who || who === f) return;
        var ally = /honoured their alliance/.test(L.text); if (ally) { K2.allyJoin++; if (!E.borders(G, who, f)) K2.allyJoinNoBorder++; } else K2.coalJoin++; (G._k2watch = G._k2watch || []).push({ o: who, t: G.turn, ally: ally }); });
      (G._k2watch || []).forEach(function (w) { if (w.done) return; if (!G.factions[w.o].alive) { w.done = 1; if (G.turn - w.t <= 10) { if (w.ally) K2.allyJoinDead10++; else K2.coalJoinDead10++; } } else if (G.turn - w.t > 10) w.done = 1; });
      G.order.forEach(function (o) { var O = G.factions[o]; if (o === f || !O.alive) return; var rv = E.revenue(G, o); agg.cg = (agg.cg || 0) + O.gold; agg.cr = (agg.cr || 0) + rv; agg.cn = (agg.cn || 0) + 1; if (O.gold > 3 * rv) agg.c3 = (agg.c3 || 0) + 1; agg.cl = (agg.cl || 0) + E.hoardLoss(O.gold); agg.cm = (agg.cm || 0) + E.totalMen(G, o); agg.ct = (agg.ct || 0) + O.tech; });
      if (G.turn >= 30 && G.turn <= 100) G.order.forEach(function (o) { var O = G.factions[o]; if (!O.alive) return; var k = o === f ? 'bot' : 'ai', P = agg['pos' + k] = agg['pos' + k] || { n: 0, inn: 0, war: 0, oth: 0, ti: 0, rv: 0, won: 0, held: 0, cnt: 0 };
        P.n++; E.owned(G, o).forEach(function (p) { var fo = false, wa = false; p.adj.forEach(function (j) { var w = G.provinces[j].owner; if (w === o) return; fo = true; if (w !== E.REBELS && E.atWar(G, o, w)) wa = true; }); if (!fo) P.inn += p.men; else if (wa) P.war += p.men; else P.oth += p.men; });
        (O.held || []).forEach(function (c) { P.cnt++; if (c.type === 'tithe') P.ti += E.cardSize(G, o, c); }); P.rv += E.revenue(G, o); P.won += (O.hand || []).length; });
      if (G.turn === 40 || G.turn === 70) { var TS = CPROBE.S['sz' + G.turn] = CPROBE.S['sz' + G.turn] || { n: 0, top: 0, second: 0, bot: 0 }, zs = G.order.filter(function (o) { return o !== f; }).map(function (o) { return G.factions[o].alive ? E.size(G, o) : 0; }).sort(function (a, b) { return b - a; }); TS.n++; TS.top += zs[0]; TS.second += zs[1]; TS.bot += E.size(G, f); }
      if (G.turn === 40) { var T4 = CPROBE.S.ti40, tl = function (o) { var n = 0; (G.factions[o].held || []).forEach(function (c) { if (c.type === 'tithe') n += E.cardLv(c); }); return n; }, tb = 0; T4.n = (T4.n || 0) + 1; T4.bot += tl(f); G.order.forEach(function (o) { if (o === f || !G.factions[o].alive) return; var v = tl(o); T4.ai += v; T4.na = (T4.na || 0) + 1; if (v > tb) tb = v; }); T4.top += tb; }
      if (G.turn >= 6 && G.turn <= 45) { var OC = (agg.open = agg.open || { t: 0, peace: 0, any: 0 }); OC.t++; var C = E.CFG; var wp = function (x, y) { if (y <= 0) return 1; if (x <= 0) return 0; var A1 = Math.pow(x, C.battlePower), D1 = Math.pow(y, C.battlePower); return A1 / (A1 + D1); }; var seen = {}; G.order.forEach(function (c) { if (c === f || !G.factions[c].alive || !E.borders(G, c, f) || E.atWar(G, c, f)) return; E.owned(G, f).forEach(function (q) { var s = 0, adj = false; q.adj.forEach(function (j) { var p = G.provinces[j]; if (p.owner === c) { adj = true; s += E.attackStrength(E.availableArmy(p), p.q, q.u); } }); if (!adj) return; var dd = E.defendStrength(q.u, q.q, null) * (C.defenceBonus + 0.08 * (q.level - 1)); if (wp(s, dd) >= 0.85 && !seen[q.i]) { seen[q.i] = 1; OC.peace++; } }); }); }
      var sh = share(G, f); lastSh = sh;
      if (G.turn > 50 && G.turn <= TURNS) scs += sh;
      TH.forEach(function (th, j) { if (!hit[j] && sh >= th) { hit[j] = G.turn; var o = first[j]; o.n++; o.t += G.turn; o.size += E.size(G, f); o.gold += F.gold; o.tech += F.tech; o.lvl += avgLevel(G, f); } });
      if (G.hegemon === f) hegT++;
      if (sh >= 0.25) { agg.hi = (agg.hi || 0) + 1; if (E.hegemonTest(G, f).ratio < E.CFG.balanceRatio) agg.blk = (agg.blk || 0) + 1; if (G.hegemon === f) agg.hiHeg = (agg.hiHeg || 0) + 1; }
      if (st.blitz) { [10, 20, 30].forEach(function (d) { if (G.turn === st.blitz + d) at[d] = sh; }); if (at[0] == null) at[0] = st.share0; }
      if (!won && E.dominance(G, f).met) won = G.turn;
      if (snaps[G.turn]) { var s = snaps[G.turn]; s.n++; s.share += sh; s.size += E.size(G, f); s.gold += F.gold; s.map += mapIncome(G); s.tech += F.tech; s.lvl += avgLevel(G, f); s.inc += E.income(G, f); s.men += E.totalMen(G, f); }
      if (won) break;
    }
    (function () { var S = CPROBE.S, cnt = {}, cnt40 = {}; S.games++; var reach70 = G.turn >= 70 && G.factions[f].alive; if (reach70) S.g70++;
      CPROBE.ev.forEach(function (x) { if (x.t <= 40) { cnt40[x.f] = (cnt40[x.f] || 0) + 1; if (x.r) { if (x.f === f) S.botReb40++; else S.aiReb40++; } } if (x.t <= 70) { cnt[x.f] = (cnt[x.f] || 0) + 1; if (x.pl && x.f !== f) S.aiOnBot70 += reach70 ? 1 : 0; } });
      var courts = G.order.filter(function (o) { return o !== f; }); S.courts += courts.length;
      S.bot40 += cnt40[f] || 0; var m40 = 0; courts.forEach(function (o) { S.ai40 += cnt40[o] || 0; m40 = Math.max(m40, cnt40[o] || 0); }); S.max40 += m40;
      if (reach70) { S.bot70 += cnt[f] || 0; var m70 = 0; courts.forEach(function (o) { S.ai70 += cnt[o] || 0; m70 = Math.max(m70, cnt[o] || 0); }); S.max70 += m70; }
      CPROBE.pick.forEach(function (x) { var k = x.f === f ? 'bot' : 'ai'; S.picks[k][x.k] = (S.picks[k][x.k] || 0) + 1; x.offer.forEach(function (y) { S.offered[k][y] = (S.offered[k][y] || 0) + 1; }); });
    })();
    K2.games++; G.order.forEach(function (o) { if (o !== f && !G.factions[o].alive) K2.dead++; });
    // Score: mean share over turns 51 to TURNS, nothing once destroyed, at least half of Europe once won.
    for (var tt = Math.max(51, G.turn + 1); tt <= TURNS; tt++) scs += !G.factions[f].alive ? 0 : won || G.winner === f ? Math.max(0.5, lastSh) : lastSh;
    var sc1 = scs / (TURNS - 50); agg.sc = (agg.sc || 0) + sc1; agg.sc2 = (agg.sc2 || 0) + sc1 * sc1;
    agg.cards = (agg.cards || 0) + (G.factions[f].cards || 0); agg.held = (agg.held || 0) + (G.factions[f].held || []).length;
    agg.n++; if (!G.factions[f].alive) agg.dead++; if (G.factions[f].fell) agg.fell++; if (won || G.winner === f) { agg.win++; agg.winT += won || G.turn; } if (hegT) agg.heg++; agg.hegT += hegT;
    if (st.blitz) { agg.blitz++; agg.chest += st.chest; if (at[0] != null) { agg.bn++; agg.b10 += (at[10] != null ? at[10] : (won ? 0.45 : 0)) - at[0]; agg.b20 += (at[20] != null ? at[20] : (won ? 0.45 : 0)) - at[0]; agg.b30 += (at[30] != null ? at[30] : (won ? 0.45 : 0)) - at[0]; agg.b0 = (agg.b0 || 0) + at[0]; } }
  }
});
function pc(x) { return Math.round(x * 100) + '%'; }
if (B.cards) print('  cards a game ' + ((agg.cards || 0) / agg.n).toFixed(1) + ' (choices ' + ((agg.offers || 0) / agg.n).toFixed(1) + ', turned down for gold ' + ((agg.skips || 0) / agg.n).toFixed(1) + ', edicts held at the end ' + ((agg.held || 0) / agg.n).toFixed(1) + ')');
print(MODE + ' skill ' + SKILL + ' [' + (A[4] || '') + '] games ' + agg.n + ': WINS ' + pc(agg.win / agg.n) + (agg.win ? ' at turn ' + Math.round(agg.winT / agg.win) : '') + ', destroyed ' + pc(agg.dead / agg.n) + ', ever hegemon ' + pc(agg.heg / agg.n) + ', hegemon turns ' + (agg.hegT / agg.n).toFixed(1) + ', fell with leader ' + pc(agg.fell / agg.n) + ', leader attacks ' + (agg.lplans / agg.n).toFixed(1) + ' a game, battles lost ' + agg.lfights);
if (agg.blitz) print('  attack launched in ' + pc(agg.blitz / agg.n) + ' with chest ' + Math.round(agg.chest / agg.blitz) + ' gold at share ' + pc((agg.b0 || 0) / Math.max(1, agg.bn)) + '; share change after 10/20/30 turns: ' + [agg.b10, agg.b20, agg.b30].map(function (v) { return (v / Math.max(1, agg.bn) * 100).toFixed(1); }).join(' / ') + ' points');
TH.forEach(function (th, j) { var o = first[j]; print('  reach ' + th * 100 + '%: ' + pc(o.n / agg.n) + ' of games, turn ' + (o.n ? (o.t / o.n).toFixed(0) : '-') + ', provs ' + (o.n ? (o.size / o.n).toFixed(1) : '-') + ', level ' + (o.n ? (o.lvl / o.n).toFixed(2) : '-') + ', gold ' + (o.n ? (o.gold / o.n).toFixed(0) : '-') + ', tech ' + (o.n ? (o.tech / o.n).toFixed(1) : '-')); });
Object.keys(snaps).forEach(function (t) { var s = snaps[t]; if (s.n) print('  turn ' + t + ' (' + s.n + ' still playing): share ' + (s.share / s.n * 100).toFixed(1) + '% provs ' + (s.size / s.n).toFixed(1) + ' level ' + (s.lvl / s.n).toFixed(2) + ' income ' + (s.inc / s.n).toFixed(0) + ' men ' + (s.men / s.n).toFixed(0) + ' gold ' + (s.gold / s.n).toFixed(0) + ' tech ' + (s.tech / s.n).toFixed(1) + ' map income ' + (s.map / s.n).toFixed(0)); });

print('  BLOCK turns at 25%+ share a game ' + ((agg.hi || 0) / agg.n).toFixed(1) + ', of them ratio under balanceRatio ' + pc((agg.blk || 0) / Math.max(1, agg.hi || 0)) + ', bot hegemon ' + pc((agg.hiHeg || 0) / Math.max(1, agg.hi || 0)));
if (agg.mil) { var MC = agg.mil.ct, ks = Object.keys(MC), b = [0, 0, 0, 0, 0], sm = 0, sd = 0, cm = 0, bm = 0, ns = 0; ks.forEach(function (k) { var c = MC[k]; cm += c.courtMen; bm += c.botMen; if (c.best < 0) b[0]++; else if (c.best < 0.3) b[1]++; else if (c.best < 0.6) b[2]++; else if (c.gap > 0) b[3]++; else b[4]++; if (c.best >= 0) { sm += c.men; sd += c.def || 0; ns++; } });
  print('  MIL court-turns at war with the bot ' + ks.length + ': no spare men next to it ' + pc(b[0] / ks.length) + ', best chance under 30% ' + pc(b[1] / ks.length) + ', 30-60% ' + pc(b[2] / ks.length) + ', 60% to threshold ' + pc(b[3] / ks.length) + ', attack possible ' + pc(b[4] / ks.length) + ' | spare men at best target ' + (sm / Math.max(1, ns)).toFixed(1) + ' vs its garrison ' + (sd / Math.max(1, ns)).toFixed(1) + ' | court men ' + (cm / ks.length).toFixed(0) + ' vs bot men ' + (bm / ks.length).toFixed(0)); }
if (agg.cn) print('  GOLD courts: mean gold ' + (agg.cg / agg.cn).toFixed(0) + ', ' + (agg.cg / agg.cr).toFixed(2) + ' turns of income, over 3 turns ' + pc((agg.c3 || 0) / agg.cn) + ', lost to hoarding ' + ((agg.cl || 0) / agg.cn).toFixed(1) + ' a turn, men ' + (agg.cm / agg.cn).toFixed(0) + ', tech ' + (agg.ct / agg.cn).toFixed(2));
if (MODE === 'plan') print('  PLAN battles a game ' + ((agg.pBat || 0) / agg.n).toFixed(1) + ', mean odds ' + pc((agg.pWp || 0) / Math.max(1, agg.pBat || 0)) + ', under 90% ' + pc((agg.pLow || 0) / Math.max(1, agg.pBat || 0)) + ', king lost ' + (agg.lfights / agg.n).toFixed(2) + ' battles a game and fell in ' + pc(agg.lruin / agg.n));
if (MODE === 'tactic' || MODE === 'plan') print('  TACTIC attack turns a game ' + ((agg.atkT || 0) / agg.n).toFixed(1) + ', with the king ' + pc((agg.kingT || 0) / Math.max(1, agg.atkT || 0)) + ', wars chosen a game ' + ((agg.tWars || 0) / agg.n).toFixed(1) + ', on a busy court ' + pc((agg.tBusyWars || 0) / Math.max(1, agg.tWars || 0)) + ', extra men a game ' + ((agg.tMen || 0) / agg.n).toFixed(0));
print('  DEF provinces reinforced ' + ((agg.pDefN || 0) / agg.n).toFixed(1) + ' times a game with ' + ((agg.pDefMen || 0) / agg.n).toFixed(0) + ' men');
print('  IDLE alliances dissolved for a war ' + ((agg.pBreak || 0) / agg.n).toFixed(2) + ' a game, king moved for safety ' + ((agg.kMoves || 0) / agg.n).toFixed(1) + ' times a game');
print('  KING lost ' + ['attack', 'defence', 'field'].map(function (r) { var n = agg['kl_' + r] || 0; return r + ' ' + (n / agg.n).toFixed(2) + ' (odds ' + (n ? Math.round(100 * agg['kp_' + r] / n) : 0) + '%, fell ' + ((agg['kf_' + r] || 0) / agg.n).toFixed(2) + ')'; }).join(', ') + ' a game');
function pc2(x) { return Math.round(x * 100) + '%'; }
['bot', 'ai'].forEach(function (k) { var P = agg['pos' + k]; if (!P) return; var m = P.inn + P.war + P.oth; print('  POS ' + k + ' court-turns ' + P.n + ': men ' + (m / P.n).toFixed(0) + ', interior ' + pc2(P.inn / m) + ', war border ' + pc2(P.war / m) + ', other border ' + pc2(P.oth / m) + ' | tithe gold ' + (P.ti / P.n).toFixed(1) + ' a turn = ' + pc2(P.ti / P.rv) + ' of revenue, cards held ' + (P.cnt / P.n).toFixed(1) + ', played or won ' + (P.won / P.n).toFixed(1)); });
if (agg.open) print('OPEN bot provinces a peaceful court could take at 85%+, turns 6-45: ' + (agg.open.peace / agg.open.t).toFixed(2) + ' a turn');
print('K2PROBE ' + JSON.stringify(K2));
print('CPROBE ' + JSON.stringify(CPROBE.S));
D.report(); print('SCORE ' + agg.sc + ' ' + agg.sc2 + ' ' + agg.n);
