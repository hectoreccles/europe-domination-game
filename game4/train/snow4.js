// snow4 (2026-12-01): snow3 with the brain fixed, only the counter settings (CG) trained.
// snow3 (2026-12-01): snow2 plus the counter settings of engine_t66 (CFG genes, CG below).
// snow2 (2026-11-30): snow.js against the campaign bot, Vigilant courts on engine_t65, 29 genes.
// Tunes the computer courts' brain against a bot that snowballs like the user (2026-11-25 study).
// Each generation every candidate brain (and the current mean) is played by all the computer courts against the same
// bot games (same seeds, so differences are paired); fitness is the bot's share score, lower is better. The best
// candidates move the mean. State and log in train/runs/NAME.
//   node train/snow.js NAME [gens=24] [pop=8] [elite=3] [seeds=16] [sigma=0.12] [workers=14] [engine=aitest/engine_c29.js]
var fs = require('fs'), path = require('path'), cp = require('child_process');
var GAME = path.resolve(__dirname, '..'), JSC = '/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc';
var NAME = process.argv[2] || 'snow1', C = { gens: 8, pop: 8, elite: 3, seeds: 16, sigma: 0.12, sigmaMin: 0.03, workers: 14, engine: 'aitest/engine_t66.js', seedBase: 400000 };
process.argv.slice(3).forEach(function (kv) { var p = kv.split('='); C[p[0]] = isNaN(+p[1]) ? p[1] : +p[1]; });
var FACTIONS = ['english', 'french', 'hre', 'byzantines', 'polish', 'spanish', 'italians'];
var BOT = 'difficulty=3,cards=2,botbrain=train/hard2_brain.json,style=3,botv=strike+opp+guard2+mass+cardv2+hunt+camp,botg=leaderOdds:0.9+leaderSafe:0.7+devHorizon:60+oneFront:1+peaceChanceFront:0.95';
var GENES = { garrisonBase: [0.3, 1.8], garrisonCaution: [0, 1.2], garrisonCap: [0.8, 2], armyShare: [0.3, 1.1], armyBase: [0.3, 1.2],
  armyWar: [0, 0.8], mobilise: [1, 2.5], attackOdds: [0.6, 0.97], commit: [0.6, 0.99], warRatio: [0.8, 3], warEagerness: [0.02, 0.6],
  peaceChance: [0, 1], allianceChance: [0, 1], allyHelp: [0, 0.6], jointAttack: [0.8, 2.5], raid: [0, 5], retake: [1, 5],
  counterOdds: [0, 0.5], warFocus: [1, 3], leaderOdds: [0.45, 0.99], leaderSafe: [0.01, 1.2], leaderFlee: [0.03, 0.9], devHorizon: [4, 60],
  threatRest: [0, 0.5], reinforceFear: [0, 1], warGain: [0, 0.4], rebelPenalty: [0, 1.5], friendGuard: [0, 30], peaceChanceFront: [0, 1] };
var CG = { kingWall: [0, 2, 0], stabP: [0, 1, 0], stabOpen: [1, 8, 3], refocusA: [0.3, 3, 2.5], joinChance: [0.1, 1, 0.35], cGang: [0, 1, 0],
  riseLow: [0.05, 0.2, 0.12], riseHigh: [0.12, 0.4, 0.22], nbGrow: [2, 7, 4], nbLow: [0.5, 2.5, 1.5], balanceJoin: [0.3, 1.2, 0.7], balStrike: [1, 10, 4] };
var BKEYS = Object.keys(GENES); Object.keys(CG).forEach(function (k) { GENES[k] = CG[k].slice(0, 2); });
BKEYS = []; var KEYS = Object.keys(CG);
// The trained brain the courts ship with is the starting mean.
var eng = fs.readFileSync(path.join(GAME, C.engine), 'utf8'), TR = JSON.parse(eng.match(/\n    english: (\{[^\n]*\}),\n/)[1]), VG = JSON.parse(eng.match(/\n    vigilant: (\{[^\n]*\}),?\n/)[1]);
for (var vk in VG) TR[vk] = VG[vk];   // the Vigilant brain the courts play today
function toUnit(k, v) { var g = GENES[k]; return Math.min(1, Math.max(0, (v - g[0]) / (g[1] - g[0]))); }
function toVal(k, x) { var g = GENES[k]; return +(g[0] + Math.min(1, Math.max(0, x)) * (g[1] - g[0])).toFixed(4); }
var RUN = path.join(__dirname, 'runs', NAME); fs.mkdirSync(RUN, { recursive: true });
var STATE = path.join(RUN, 'state.json'), LOG = path.join(RUN, 'log.txt');
function log(s) { var l = new Date().toISOString().slice(11, 19) + ' ' + s; console.log(l); fs.appendFileSync(LOG, l + '\n'); }
var st = fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, 'utf8')) : { gen: 0, mean: KEYS.map(function (k) { return toUnit(k, k in CG ? CG[k][2] : TR[k]); }), sigma: C.sigma, hist: [] };
var rs = 4242 + st.gen * 7919;
function rnd() { rs = (rs * 1664525 + 1013904223) >>> 0; return rs / 4294967296; }
function gauss() { var u = rnd() || 1e-9, v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
function aig(x) { return BKEYS.map(function (k) { return k + ':' + toVal(k, x[KEYS.indexOf(k)]); }).join('+') + Object.keys(CG).map(function (k) { return ',' + k + '=' + toVal(k, x[KEYS.indexOf(k)]); }).join(''); }
// Plays one brain as every court against the bot, on this generation's seeds; calls back with the mean bot score.
function evalAll(cands, seedBase, done) {
  var jobs = [], res = cands.map(function () { return { s: 0, n: 0 }; });
  cands.forEach(function (x, ci) { FACTIONS.forEach(function (f) { jobs.push({ ci: ci, f: f, cfg: BOT + ',aig=' + aig(x) + ',seedBase=' + seedBase }); }); });
  var next = 0, running = 0;
  function pump() {
    while (running < C.workers && next < jobs.length) {
      var j = jobs[next++]; running++;
      (function (j) {
        cp.execFile(JSC, ['aitest/diag14k2.js', '--', String(C.seeds), '150', 'honest', '1', j.cfg, C.engine, j.f], { cwd: GAME, maxBuffer: 1 << 24 }, function (err, out) {
          var m = String(out).match(/SCORE ([\d.e-]+) ([\d.e-]+) (\d+)/);
          if (m) { res[j.ci].s += +m[1]; res[j.ci].n += +m[3]; } else log('no score for ' + j.f + ': ' + String(out).slice(0, 200));
          running--; if (next >= jobs.length && running === 0) done(res.map(function (r) { return r.n ? 100 * r.s / r.n : 99; })); else pump();
        });
      })(j);
    }
  }
  pump();
}
function generation() {
  if (st.gen >= C.gens) { log('finished; mean brain: ' + aig(st.mean)); fs.writeFileSync(path.join(RUN, 'aig.txt'), aig(st.mean)); return; }
  var cands = [st.mean.slice()];
  for (var p = 0; p < C.pop; p++) cands.push(st.mean.map(function (m) { return Math.min(1, Math.max(0, m + st.sigma * gauss())); }));
  var seedBase = C.seedBase + st.gen * 1000;
  evalAll(cands, seedBase, function (sc) {
    var order = sc.map(function (s, i) { return i; }).sort(function (a, b) { return sc[a] - sc[b]; });
    var el = order.slice(0, C.elite);
    st.mean = KEYS.map(function (k, i) { var t = 0; el.forEach(function (e) { t += cands[e][i]; }); return t / el.length; });
    var spread = 0; el.forEach(function (e) { KEYS.forEach(function (k, i) { spread += Math.pow(cands[e][i] - st.mean[i], 2); }); });
    st.sigma = Math.max(C.sigmaMin, Math.min(C.sigma, 0.7 * st.sigma + 0.3 * Math.sqrt(spread / (el.length * KEYS.length)) * 1.5));
    st.hist.push({ gen: st.gen, meanScore: sc[0], best: sc[order[0]], bestIdx: order[0], scores: sc });
    log('gen ' + st.gen + ': mean brain ' + sc[0].toFixed(2) + ', best ' + sc[order[0]].toFixed(2) + ' (#' + order[0] + '), all ' + sc.map(function (s) { return s.toFixed(1); }).join(' ') + ', sigma ' + st.sigma.toFixed(3));
    st.gen++;
    fs.writeFileSync(STATE, JSON.stringify(st));
    fs.writeFileSync(path.join(RUN, 'aig.txt'), aig(st.mean));
    generation();
  });
}
log('start ' + JSON.stringify(C));
generation();
