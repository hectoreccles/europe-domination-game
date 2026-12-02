// Teaches the computer to play by self-play: an evolution search over the weights in the engine's BRAIN
// (and the CFG settings that are the computer's choices, not rules of the game).
//   node train.js [runName] [key=value ...]      e.g. node train.js hard1 gens=60 pop=32
// Each generation samples `pop` brains around the current mean, plays each as every faction on the same
// fresh seeds against computer courts, keeps the best `elite` and moves the mean and spread towards them.
// The default brain and the current mean play the same seeds every generation, so progress is measured
// against the game as it ships. State is saved after each generation; run it again with the same name to resume.
var fs = require('fs'), path = require('path'), cp = require('child_process'), os = require('os');
var DIR = __dirname, GAME = path.resolve(DIR, '..');
var JSC = '/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc';
var NAME = process.argv[2] || 'run1';
var C = { gens: 60, pop: 32, elite: 8, seedsPer: 2, turns: 100, difficulty: 'hard', sigma: 0.15, sigmaMin: 0.02,
  workers: Math.max(1, os.cpus().length), league: 0, validate: 20, engine: path.join(GAME, 'engine.js') };
var OVR = {};
process.argv.slice(3).forEach(function (kv) { var p = kv.split('='); OVR[p[0]] = isNaN(+p[1]) ? p[1] : +p[1]; });
C = Object.assign(C, OVR);
var ALL = ['english', 'french', 'hre', 'italians', 'spanish', 'danes', 'polish', 'byzantines', 'turks', 'egyptians', 'almohads'];

// The genome: [default, low, high, integer?]. Defaults match the engine.
var GENES = {
  aiRetreatOdds: [0.9, 0.6, 1.0], attackOdds: [0.70, 0.4, 0.95], attackAggr: [0.25, 0, 0.5], commit: [0.9, 0.6, 0.99],
  warRatio: [1.5, 0.8, 3], warAggr: [0.6, 0, 1.2], warEagerness: [0.18, 0.02, 0.6], warGain: [0.5, 0, 1.5],
  warAllies: [0.3, 0, 1], warBusy: [0.15, 0, 0.6], rebelPenalty: [0.4, 0, 1.5], firstWarTurn: [4, 0, 40, 1],
  friendGuard: [15, -20, 50], oneFront: [1, 0, 1], peaceChance: [0.4, 0, 1], peaceChanceFront: [0.7, 0, 1],
  staleTurns: [12, 4, 30, 1], allianceChance: [0.5, 0, 1],
  armyShare: [0.7, 0.3, 1.1], armyBase: [0.7, 0.3, 1.2], armyAggr: [0.5, 0, 1], armyWar: [0.25, 0, 0.8],
  mobilise: [1.4, 1, 2.5], garrisonCap: [1.3, 0.8, 2], garrisonBase: [0.75, 0.3, 1.5], garrisonCaution: [0.5, 0, 1.2],
  threatRest: [0.4, 0, 1], reinforceFear: [0.35, 0, 1], allyHelp: [0.25, 0, 0.6],
  techBias: [1.5, 0, 3], techAppetite: [20, 8, 60],
  devHorizon: [16, 4, 50], devGrowth: [10, 0, 30], devWarCut: [4, 0, 15], devTurnSlope: [0, -20, 30],
  devPerTurn: [6, 1, 12, 1], devArmyGuard: [0.6, 0, 1.2], devArmyReserve: [6, 0, 20],
  warPrize: [1.25, 0.5, 2.5], jointAttack: [1.3, 0.8, 2.5], retake: [2.5, 1, 5], raid: [2, 0, 5],
  revenge: [4, 1, 8], revengeTurns: [8, 2, 20, 1], counterOdds: [0.25, 0, 0.5], counterGarrison: [0.3, 0, 1],
  stageWar: [2, 0, 6], stageDefence: [4, 0, 12], focusStick: [1.5, 1, 3], warFocus: [1.5, 1, 3],
  evalLand: [10, 3, 25], evalArmy: [4, 1, 10], evalEnemy: [1.5, 0, 5],
  leaderOdds: [0.7, 0.45, 0.99], leaderSafe: [0.1, 0.01, 0.5], leaderFlee: [0.15, 0.03, 0.6]
};
var KEYS = Object.keys(GENES);
var FACTIONS = C.factions ? String(C.factions).split(',') : ALL;
// Brains read from files: `base` replaces the shipped brain as the yardstick, `opp` is what the other courts play
// in a share `oppShare` of the games (by seed), and `league=N` makes them play the current mean from generation N.
function readBrain(p) { return p ? JSON.parse(fs.readFileSync(path.resolve(DIR, p), 'utf8')) : null; }
var BASE = readBrain(C.base), OPP = readBrain(C.opp);
function toUnit(k, v) { var g = GENES[k]; return (v - g[1]) / (g[2] - g[1]); }
function toBrain(x) {
  var b = {};
  KEYS.forEach(function (k, i) { var g = GENES[k], v = g[1] + Math.min(1, Math.max(0, x[i])) * (g[2] - g[1]); b[k] = g[3] ? Math.round(v) : +v.toFixed(4); });
  if (b.oneFront != null) b.oneFront = b.oneFront >= 0.5 ? 1 : 0;
  return b;
}
var DEFAULT = KEYS.map(function (k) { return toUnit(k, GENES[k][0]); });

// Seeded random numbers for the search itself, so a run can be repeated.
var rs = 12345;
function rnd() { rs = (rs * 1664525 + 1013904223) >>> 0; return rs / 4294967296; }
function gauss() { var u = rnd() || 1e-9, v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }

var RUN = path.join(DIR, 'runs', NAME); fs.mkdirSync(RUN, { recursive: true });
var STATE = path.join(RUN, 'state.json'), LOG = path.join(RUN, 'log.txt');
function log(s) { var line = new Date().toISOString().slice(11, 19) + ' ' + s; console.log(line); fs.appendFileSync(LOG, line + '\n'); }

// Plays every game in `games` across the workers and returns the results by id.
function playAll(games) {
  return new Promise(function (resolve, reject) {
    var chunks = [], per = Math.ceil(games.length / (C.workers * 3));
    for (var i = 0; i < games.length; i += per) chunks.push(games.slice(i, i + per));
    var results = {}, running = 0, next = 0, failed = null;
    function launch() {
      if (failed) return;
      if (next >= chunks.length && !running) return resolve(results);
      while (running < C.workers && next < chunks.length) {
        var file = path.join(RUN, 'job_' + process.pid + '_' + next + '.json');
        fs.writeFileSync(file, JSON.stringify({ difficulty: C.difficulty, turns: C.turns, games: chunks[next] }));
        next++; running++;
        (function (file) {
          cp.execFile(JSC, [path.join(DIR, 'play.js'), '--', GAME, C.engine, file], { maxBuffer: 1 << 26 }, function (err, out) {
            running--; try { fs.unlinkSync(file); } catch (e) {}
            if (err) { failed = err; return reject(err); }
            out.split('\n').forEach(function (l) { if (l.trim()) { var r = JSON.parse(l); results[r.id] = r; } });
            launch();
          });
        })(file);
      }
    }
    launch();
  });
}
function mean(a) { return a.reduce(function (s, v) { return s + v; }, 0) / a.length; }

async function main() {
  var S = fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, 'utf8')) : null;
  if (S) { C = Object.assign(S.config, OVR); S.config = C; rs = S.rs; log('resuming ' + NAME + ' at generation ' + S.gen); }
  else {
    // fromBrain=file starts the search from a brain written in the game's units; genes it lacks start at their defaults.
    var start = C.fromBrain ? (function (b) { return KEYS.map(function (k) { return toUnit(k, b[k] != null ? b[k] : GENES[k][0]); }); })(readBrain(C.fromBrain)) : C.from ? JSON.parse(fs.readFileSync(path.join(DIR, 'runs', C.from, 'state.json'), 'utf8')).mean : DEFAULT.slice();
    S = { config: C, gen: 0, mean: start, sigma: KEYS.map(function () { return C.sigma; }), rs: rs, history: [] };
    log('new run ' + NAME + ': ' + JSON.stringify(C));
  }
  while (S.gen < C.gens) {
    var t0 = Date.now(), gen = S.gen;
    var cands = [];
    for (var c = 0; c < C.pop; c++) cands.push(S.mean.map(function (m, i) { return Math.min(1, Math.max(0, m + S.sigma[i] * gauss())); }));
    var seeds = []; for (var s = 0; s < C.seedsPer; s++) seeds.push(100000 + gen * 100 + s);
    // Opponents: the shipped brain, and from `league` generations on, half the games against the current mean.
    var oppMean = OPP || (C.league !== '' && C.league != null && C.league !== 0 && gen >= C.league ? toBrain(S.mean) : null);
    var cut = Math.round(C.seedsPer * (1 - (C.oppShare != null ? C.oppShare : 0.5)));
    var games = [];
    function add(tag, brain) {
      FACTIONS.forEach(function (f) { seeds.forEach(function (sd, si) {
        games.push({ id: tag + '|' + f + '|' + sd, faction: f, seed: sd, brain: brain, others: oppMean && si >= cut ? oppMean : null });
      }); });
    }
    add('base', BASE); add('mean', toBrain(S.mean));
    cands.forEach(function (x, ci) { add('c' + ci, toBrain(x)); });
    var R = await playAll(games);
    function score(tag) { var v = []; FACTIONS.forEach(function (f) { seeds.forEach(function (sd) { v.push(R[tag + '|' + f + '|' + sd].score); }); }); return mean(v); }
    function wins(tag) { var n = 0; FACTIONS.forEach(function (f) { seeds.forEach(function (sd) { if (R[tag + '|' + f + '|' + sd].win) n++; }); }); return n; }
    var base = score('base'), mscore = score('mean');
    var ranked = cands.map(function (x, ci) { return { x: x, s: score('c' + ci), w: wins('c' + ci) }; }).sort(function (a, b) { return b.s - a.s; });
    var top = ranked.slice(0, C.elite);
    // Move the mean to the elite's average and the spread to theirs, never collapsing below sigmaMin.
    S.mean = S.mean.map(function (_, i) { return mean(top.map(function (t) { return t.x[i]; })); });
    S.sigma = S.sigma.map(function (sg, i) {
      var m = S.mean[i], v = mean(top.map(function (t) { return (t.x[i] - m) * (t.x[i] - m); }));
      return Math.max(C.sigmaMin, 0.6 * Math.sqrt(v) + 0.4 * sg);
    });
    S.gen++; S.rs = rs;
    var h = { gen: gen, base: base, mean: mscore, best: ranked[0].s, eliteAvg: mean(top.map(function (t) { return t.s; })), baseWins: wins('base'), meanWins: wins('mean'), games: games.length, secs: Math.round((Date.now() - t0) / 1000) };
    S.history.push(h);
    fs.writeFileSync(STATE, JSON.stringify(S));
    fs.writeFileSync(path.join(RUN, 'brain.json'), JSON.stringify(toBrain(S.mean), null, 1));
    log('gen ' + gen + ': shipped ' + (base * 100).toFixed(2) + '% (' + h.baseWins + ' wins)  trained ' + (mscore * 100).toFixed(2) + '% (' + h.meanWins + ' wins)  best ' + (ranked[0].s * 100).toFixed(2) + '%  ' + games.length + ' games in ' + h.secs + 's');
  }
  // Validation: the trained brain against the shipped one on fresh seeds it never trained on.
  if (!S.validated && C.validate) {
    var vs = []; for (var s2 = 0; s2 < C.validate; s2++) vs.push(900000 + s2);
    var trained = toBrain(S.mean), vg = [], vopp = OPP || (C.league ? trained : null), vcut = Math.round(C.validate * (1 - (C.oppShare != null ? C.oppShare : 0.5)));
    FACTIONS.forEach(function (f) { vs.forEach(function (sd, si) {
      var o = vopp && si >= vcut ? vopp : null;
      vg.push({ id: 'base|' + f + '|' + sd, faction: f, seed: sd, brain: BASE, others: o });
      vg.push({ id: 'mean|' + f + '|' + sd, faction: f, seed: sd, brain: trained, others: o });
    }); });
    log('validating on ' + vg.length + ' games');
    var V = await playAll(vg), lines = [], tb = 0, tm = 0, wb = 0, wm = 0, db = 0, dm = 0;
    FACTIONS.forEach(function (f) {
      var b = [], m = [];
      vs.forEach(function (sd) { var rb = V['base|' + f + '|' + sd], rm = V['mean|' + f + '|' + sd]; b.push(rb.score); m.push(rm.score); if (rb.win) wb++; if (rm.win) wm++; if (rb.dead) db++; if (rm.dead) dm++; });
      tb += mean(b); tm += mean(m);
      lines.push('  ' + (f + '            ').slice(0, 12) + (mean(b) * 100).toFixed(1) + '% -> ' + (mean(m) * 100).toFixed(1) + '%');
    });
    if (vopp) { var sub = function (tag, lo, hi) { var v = []; FACTIONS.forEach(function (f) { vs.slice(lo, hi).forEach(function (sd) { v.push(V[tag + '|' + f + '|' + sd].score); }); }); return (mean(v) * 100).toFixed(2) + '%'; };
      lines.push('  against shipped courts ' + sub('base', 0, vcut) + ' -> ' + sub('mean', 0, vcut) + ', against trained courts ' + sub('base', vcut, vs.length) + ' -> ' + sub('mean', vcut, vs.length)); }
    S.vresults = V;
    log('validation, share of Europe held in the second half, ' + (BASE ? C.base : 'shipped') + ' -> trained:\n' + lines.join('\n') +
      '\n  average     ' + (tb / FACTIONS.length * 100).toFixed(2) + '% -> ' + (tm / FACTIONS.length * 100).toFixed(2) + '%; wins ' + wb + ' -> ' + wm + ', destroyed ' + db + ' -> ' + dm + ' of ' + vg.length / 2);
    S.validated = { base: tb / FACTIONS.length, trained: tm / FACTIONS.length, winsBase: wb, winsTrained: wm };
    fs.writeFileSync(STATE, JSON.stringify(S));
  }
  // What changed, biggest moves first.
  var b = toBrain(S.mean), moves = KEYS.map(function (k) { return { k: k, d: Math.abs(toUnit(k, b[k]) - toUnit(k, GENES[k][0])) }; }).sort(function (a, c) { return c.d - a.d; });
  log('biggest changes: ' + moves.slice(0, 12).map(function (m) { return m.k + ' ' + GENES[m.k][0] + ' -> ' + b[m.k]; }).join(', '));
}
main().catch(function (e) { log('failed: ' + (e.stack || e)); process.exit(1); });
