// Replays a recorded game (the game record of Version 29 on) in the engine, turn by turn, and checks it against the
// record. Then prints what the computer courts were doing: sizes, wars, styles' threat reading, leaders.
//   node aitest/replay.js <summary.json> <dir of t/*.json chunks> [engine.js] [every=5]
var fs = require('fs'), vm = require('vm'), path = require('path');
var SUM = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), DIR = process.argv[3], ENG = process.argv[4] || path.join(__dirname, '..', 'engine.js'), EVERY = +(process.argv[5] || 5);
var ctx = { console: console, Math: Math, JSON: JSON }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'data.js'), 'utf8') + '\n' + fs.readFileSync(ENG, 'utf8') + '\nthis.E = EENGINE; this.D = EDATA;', ctx);
var E = ctx.E, D = ctx.D;
var T = [];
fs.readdirSync(DIR).filter(function (f) { return /\.json$/.test(f); }).forEach(function (f) { T = T.concat(JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')).turns); });
T.sort(function (a, b) { return a.t - b.t; });
var me = SUM.faction;
var G = E.newGame(D, { seed: SUM.seed, player: me, difficulty: SUM.difficulty, style: SUM.style, manual: true, cards: true, cardsAll: true });
var V32 = SUM.v >= 32, resync = 0;
function call(a) {
  // Version 32 on: the cards on offer at a pick; check the replay offers the same.
  if (a[0] === '~offer') { var mine = (G.offer || []).map(function (c) { return c.type + ':' + E.cardLv(c); }).join(' '); if (mine !== a[1].join(' ') && bad++ < 40) console.log('t' + G.turn + ' offer differs: replay ' + mine + ' record ' + a[1].join(' ')); return; }
  // removeOrder is given the order itself; the record holds a copy, so find the live one by its fields.
  if (a[0] === 'removeOrder' && a[1]) { var c = a[1], live = G.orders.filter(function (o) { return o.f === c.f && o.from === c.from && o.to === c.to && o.march == c.march && o.men === c.men; })[0]; if (!live) console.log('t' + G.turn + ' removeOrder: no live order ' + JSON.stringify(c)); else a = ['removeOrder', live]; }
  // A peace the player asked for (not one a court offered) was first rolled with E.acceptsPeace, which uses the
  // game's dice; records before Version 32 log only the makePeace that followed. A refused ask is not in them.
  if (!V32 && a[0] === 'makePeace' && a[1] === me && !(G.proposals || []).some(function (p) { return p.type === 'peace' && p.from === a[2]; })) {
    if (!E.acceptsPeace(G, a[2], me)) console.log('t' + G.turn + ' replay: ' + a[2] + ' refused the peace the player was given');
  }
  var fn = E[a[0]]; if (!fn) { console.log('no engine call ' + a[0]); return; } return fn.apply(null, [G].concat(a.slice(1))); }
var bad = 0, out = [], guessed = 0, unsure = 0;
// Versions 29 to 32 log a battle answer (E.decide) only when more battles wait, so the turn's last answer is missing.
// Try standing and each way out on a copy of the game and keep the one that ends the turn as the record does.
function fits(H, x) { var a = x.after; if (!a) return true; if (a.rs != null && (H.rs | 0) !== a.rs) return false; return E.owned(H, me).map(function (p) { return p.id + ':' + p.level + ':' + p.men; }).join(' ') === a.provinces.join(' '); }
function settle(H, x, depth) {
  if (!H.pending || !H.pending.queue || !H.pending.queue.length) return fits(H, x) ? H : null;
  if (depth > 6) return null;
  var B = E.pendingBattle(H), opts = [null].concat(B.retreat && B.retreat.outs ? B.retreat.outs : []), s = E.serialize(H);
  for (var k = 0; k < opts.length; k++) { var C = E.deserialize(s); E.decide(C, B.where, opts[k]); var r = settle(C, x, depth + 1); if (r) return r; }
  return null;
}

function courts() {
  var rows = G.order.filter(function (f) { return G.factions[f].alive; }).map(function (f) {
    var F = G.factions[f], men = 0; E.owned(G, f).forEach(function (p) { men += p.men; });
    return { f: f, provs: E.size(G, f), inc: Math.round(E.income(G, f)), men: men, gold: Math.round(F.gold), wars: E.enemies(G, f).length, warMe: f !== me && E.atWar(G, f, me), rel: f !== me ? Math.round(G.rel[f][me]) : '' };
  }).sort(function (a, b) { return b.inc - a.inc; });
  return rows;
}
var STAB=[]; process.on("exit", function () { console.log("STAB"); STAB.forEach(function (l) { console.log(l); }); });
T.forEach(function (x) {
  stabScan(x.t);
  if (G.turn !== x.t) { console.log('turn mismatch: engine ' + G.turn + ' record ' + x.t); bad++; }
  x.acts.forEach(call);
  // Version 32 on: the dice as the turn was handed over. Out of step means something unrecorded used them; put them back.
  if (x.rs != null && (G.rs | 0) !== x.rs) { if (resync++ < 20) console.log('t' + x.t + ' dice out of step, put back'); G.rs = x.rs; }
  E.endTurn(G);
  (x.late || []).forEach(call);
  if (G.pending && G.pending.queue && G.pending.queue.length) {
    var got = settle(G, x, 0); guessed++;
    if (got) G = got; else { unsure++; if (unsure < 20) console.log('t' + x.t + ' no battle answer fits the record; standing'); while (G.pending && G.pending.queue.length) E.decide(G, G.pending.queue[0], null); }
  }
  var a = x.after;
  if (a && a.courts) {
    var cd = []; Object.keys(a.courts).forEach(function (f) { var c = a.courts[f], F = G.factions[f]; if (!F || !F.alive) { cd.push(f + ' dead in replay'); return; } if (E.size(G, f) !== c[0]) cd.push(f + ' provs ' + E.size(G, f) + ' vs ' + c[0]); });
    if (cd.length && bad++ < 40) console.log('t' + x.t + ' courts differ: ' + cd.join(', '));
  }
  if (a) {
    var provs = E.size(G, me), gold = Math.round(G.factions[me].gold);
    if (process.env.GOLD && x.t >= +process.env.GOLD && x.t < +process.env.GOLD + 6) console.log('t' + x.t + ' gold ' + G.factions[me].gold + ' record ' + a.gold + ' upkeep? men ' + a.men);
    if (process.env.CMP && !G._cmpDone && E.owned(G, me).map(function (p) { return p.id + ':' + p.level + ':' + p.men; }).join(' ') !== a.provinces.join(' ')) { G._cmpDone = 1; process.env.DUMP = x.t; }
    if (process.env.DUMP && x.t == process.env.DUMP) console.log('t' + x.t + ' engine ' + E.owned(G, me).map(function (p) { return p.id + ':' + p.level + ':' + p.men; }).join(' ') + '\nrecord ' + a.provinces.join(' ') + '\nheld ' + JSON.stringify((G.factions[me].held || []).map(function (c) { return c.type + ':' + E.cardLv(c) + (c.turns != null ? ' turns ' + c.turns : ''); })) + ' vs ' + a.held.join(' '));
    // Version 33 on: gold to the hundredth (gx).
    if (a.gx != null ? Math.abs(G.factions[me].gold - a.gx) > 0.011 : false) { if (bad++ < 40) console.log('t' + x.t + ' gold ' + G.factions[me].gold.toFixed(2) + ' vs ' + a.gx); }
    else if (provs !== a.provs || gold !== a.gold || Math.round(E.income(G, me) * 10) / 10 !== a.inc) { if (bad++ < 40) console.log('drift after turn ' + x.t + ': provs ' + provs + ' vs ' + a.provs + ', gold ' + gold + ' vs ' + a.gold + ', inc ' + Math.round(E.income(G, me) * 10) / 10 + ' vs ' + a.inc + ', men ' + E.owned(G, me).reduce(function (s, p) { return s + p.men; }, 0) + ' vs ' + a.men); }
  }
  if (process.env.SAVE && x.t === +process.env.SAVE) { fs.writeFileSync(process.env.SAVEFILE, E.serialize(G)); console.log('saved the game after turn ' + x.t + ' to ' + process.env.SAVEFILE); }
  if (x.t % EVERY === 0 || x === T[T.length - 1]) {
    console.log('\n== after turn ' + x.t + (G.hegemon ? '  hegemon ' + G.hegemon + ' alarm ' + (G.alarm || 0).toFixed(2) : '') + (G.winner ? '  WINNER ' + G.winner : ''));
    courts().forEach(function (r) { console.log('  ' + (r.f === me ? '*' : ' ') + r.f.padEnd(11) + ' provs ' + String(r.provs).padStart(3) + ' inc ' + String(r.inc).padStart(4) + ' men ' + String(r.men).padStart(4) + ' gold ' + String(r.gold).padStart(5) + ' wars ' + r.wars + (r.warMe ? ' AT WAR WITH YOU' : '') + (r.rel !== '' ? ' rel ' + r.rel : '')); });
  }
});
console.log('\ndice put back ' + resync + ' times; last battle answers worked out ' + guessed + ', not found ' + unsure);
console.log('\nreplay ' + (bad ? 'drifted (' + bad + ' mismatches)' : 'matched the record every turn'));
fs.writeFileSync(path.join(path.dirname(process.argv[2]), 'replayG.json'), JSON.stringify({ log: G.log.slice(-4000) }));

function stabScan(t) { var C=E.CFG; function wp(a,d){ if(d<=0) return 1; if(a<=0) return 0; var A=Math.pow(a,C.battlePower), D=Math.pow(d,C.battlePower); return A/(A+D); }
  var myWars=E.enemies(G,me).filter(function(o){return o!=="rebels" && E.borders(G,me,o);}).length, line=[];
  G.order.forEach(function(c){ if(c===me||!G.factions[c].alive||!E.borders(G,c,me)) return; var open=0, n=0, best=0;
    E.owned(G,me).forEach(function(q){ var s=0, adj=false; q.adj.forEach(function(j){ var p=G.provinces[j]; if(p.owner===c){ adj=true; s+=E.attackStrength(E.availableArmy(p),p.q,q.u); } }); if(!adj) return; n++;
      var d=E.defendStrength(q.u,q.q,null)*(C.defenceBonus+0.08*(q.level-1)), w=wp(s,d); if(w>best) best=w; if(w>=0.85) open++; });
    line.push(c.slice(0,3)+(E.atWar(G,c,me)?"*":"")+" "+open+"/"+n+" "+Math.round(best*100)); });
  STAB.push("t"+t+" eng wars "+myWars+" | "+line.join(", ")); }
