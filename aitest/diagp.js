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
var B = { cap: 10, at: 60, park: 0.24, hold: 20, tech: 1, seedBase: 10000, brain: 0, style: -1, leaders: 1, lodds: -1, lflee: -1, cards: 0, aiup: 0 };   // aiup=1: the computer courts (not the tested faction) value edicts over their lifetime   // cards=1: the tested faction plays fortune cards (takeOffers: the computer's own choices); 2: every court does   // leaders=0: no leaders; lodds / lflee: the tested faction's own leaderOdds / leaderFlee   // style: 0 feudal, 1 cunning, 2 varied for the computer courts   // brain=1: the tested faction plays its trained Cunning brain
(A[4] || '').split(',').forEach(function (kv) { if (!kv) return; var p = kv.split('='); if (p[0] === 'aiv') { B.aiv = p[1]; return; } if (p[0] === 'aig') { B.aig = p[1]; return; } if (p[0] === 'botv') { B.botv = p[1]; return; } if (p[0] === 'botbrain') { B.botbrain = JSON.parse(readFile(p[1])); return; } if (p[0] === 'botg') { B.botg = p[1]; return; } if (p[0] === 'start') { B.start = p[1]; return; } if (p[0] === 'milstat') { B.milstat = 1; return; } if (p[0] in B) B[p[0]] = +p[1]; else E.CFG[p[0]] = +p[1]; });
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

function botTurn(G, f, st) {
  var F = G.factions[f]; if (!F.alive) return;
  F.gold += E.income(G, f) * SKILL;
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
    E.aiTakeCard(G, f, o, w);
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
    takeOffers(G, f);
    E.HOOK.cardN = 0;
    if (B.brain && E.TRAINED[f]) G.factions[f].brain = E.TRAINED[f];
    else setPers(G, f, MODE === 'honest' || MODE === 'cheese' || MODE === 'park');
    if (B.lodds >= 0 || B.lflee >= 0) { var br = G.factions[f].brain = G.factions[f].brain ? JSON.parse(JSON.stringify(G.factions[f].brain)) : {}; if (B.lodds >= 0) br.leaderOdds = B.lodds; if (B.lflee >= 0) br.leaderFlee = B.lflee; }
    // botv / botg: switches and genes for the tested faction itself, a bot that plays more like a strong human.
    if (B.botbrain) G.factions[f].brain = JSON.parse(JSON.stringify(B.botbrain));   // a fixed brain for the bot, whatever the engine ships
    if (B.botv) { var bv = G.factions[f].aiv = {}; B.botv.split('+').forEach(function (x) { bv[x] = 1; }); }
    if (B.botg) { var bg = G.factions[f].brain = G.factions[f].brain ? JSON.parse(JSON.stringify(G.factions[f].brain)) : {}; B.botg.split('+').forEach(function (x) { var q = x.split(':'); bg[q[0]] = +q[1]; }); }
    E.HOOK.leader = function (G2, who, p, outs, role, got) { if (who === f) { agg.lfights++; if (!got) agg.lruin++; } };
    E.HOOK.plan = function (G2, who) { if (who === f) agg.lplans++; };
    // milstat: for every court at war with the bot, each turn, its best chance against a bot province it borders.
    if (B.milstat) E.HOOK.mil = function (G2, who, o) { if (!E.atWar(G2, who, f)) return; var M = agg.mil = agg.mil || { ct: {} }, k = G2.turn + ':' + who, c = M.ct[k] = M.ct[k] || { best: -1, gap: 9, men: 0, def: 0, n: 0, courtMen: E.totalMen(G2, who), botMen: E.totalMen(G2, f) }; c.n++; if (o.wp > c.best) { c.best = o.wp; c.gap = o.thresh - o.wp; c.men = o.men; c.def = o.def; } };
    var hit = TH.map(function () { return 0; }), won = 0, hegT = 0, st = {}, at = {}, scs = 0, lastSh = 0;
    while (G.turn < TURNS && !G.winner) {
      takeOffers(G, f); botTurn(G, f, st); D.pre(G, f); if (E.endTurn(G)) E.endTurn(G); D.post(G, f);
      var F = G.factions[f]; if (!F.alive) break;
      G.order.forEach(function (o) { var O = G.factions[o]; if (o === f || !O.alive) return; var rv = E.revenue(G, o); agg.cg = (agg.cg || 0) + O.gold; agg.cr = (agg.cr || 0) + rv; agg.cn = (agg.cn || 0) + 1; if (O.gold > 3 * rv) agg.c3 = (agg.c3 || 0) + 1; agg.cl = (agg.cl || 0) + E.hoardLoss(O.gold); agg.cm = (agg.cm || 0) + E.totalMen(G, o); agg.ct = (agg.ct || 0) + O.tech; });
      if (G.turn >= 30 && G.turn <= 100) G.order.forEach(function (o) { var O = G.factions[o]; if (!O.alive) return; var k = o === f ? 'bot' : 'ai', P = agg['pos' + k] = agg['pos' + k] || { n: 0, inn: 0, war: 0, oth: 0, ti: 0, rv: 0, won: 0, held: 0, cnt: 0, kingWar: 0 };
        P.n++; E.owned(G, o).forEach(function (p) { var fo = false, wa = false; p.adj.forEach(function (j) { var w = G.provinces[j].owner; if (w === o) return; fo = true; if (w !== E.REBELS && E.atWar(G, o, w)) wa = true; }); if (!fo) P.inn += p.men; else if (wa) P.war += p.men; else P.oth += p.men; });
        (O.held || []).forEach(function (c) { P.cnt++; if (c.type === 'tithe') P.ti += E.cardSize(G, o, c); }); P.rv += E.revenue(G, o); P.won += (O.hand || []).length; });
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
['bot', 'ai'].forEach(function (k) { var P = agg['pos' + k]; if (!P) return; var m = P.inn + P.war + P.oth; print('  POS ' + k + ' court-turns ' + P.n + ': men ' + (m / P.n).toFixed(0) + ', interior ' + pc(P.inn / m) + ', war border ' + pc(P.war / m) + ', other border ' + pc(P.oth / m) + ' | tithe gold ' + (P.ti / P.n).toFixed(1) + ' a turn = ' + pc(P.ti / P.rv) + ' of revenue, cards held ' + (P.cnt / P.n).toFixed(1) + ', played or won ' + (P.won / P.n).toFixed(1)); });
D.report(); print('SCORE ' + agg.sc + ' ' + agg.sc2 + ' ' + agg.n);
