// Builds train/snow2.js from train/snow.js: training against the campaign bot (botv +camp), Vigilant courts on engine_t65,
// starting from today's Vigilant brain, with 6 more genes. Run: node train/mk_snow2.js
var fs = require('fs'), s = fs.readFileSync('train/snow.js', 'utf8');
function r(a, b) { if (s.split(a).length !== 2) throw new Error('match ' + a.slice(0, 60)); s = s.replace(a, function () { return b; }); }
r("// Tunes the computer courts", "// snow2 (2026-11-30): snow.js against the campaign bot, Vigilant courts on engine_t65, 29 genes.\n// Tunes the computer courts");
r("C = { gens: 24, pop: 8, elite: 3, seeds: 16, sigma: 0.12, sigmaMin: 0.03, workers: 14, engine: 'aitest/engine_c29.js', seedBase: 70000 }",
  "C = { gens: 10, pop: 8, elite: 3, seeds: 12, sigma: 0.12, sigmaMin: 0.03, workers: 14, engine: 'aitest/engine_t65.js', seedBase: 300000 }");
r("var BOT = 'difficulty=3,cards=2,botbrain=train/hard2_brain.json,style=1,botv=strike+opp+guard2+mass+cardv2+hunt,",
  "var BOT = 'difficulty=3,cards=2,botbrain=train/hard2_brain.json,style=3,botv=strike+opp+guard2+mass+cardv2+hunt+camp,");
r("leaderOdds: [0.45, 0.99], leaderSafe: [0.01, 0.8], leaderFlee: [0.03, 0.6], devHorizon: [4, 60] };",
  "leaderOdds: [0.45, 0.99], leaderSafe: [0.01, 1.2], leaderFlee: [0.03, 0.9], devHorizon: [4, 60],\n" +
  "  threatRest: [0, 0.5], reinforceFear: [0, 1], warGain: [0, 0.4], rebelPenalty: [0, 1.5], friendGuard: [0, 30], peaceChanceFront: [0, 1] };");
r("var eng = fs.readFileSync(path.join(GAME, 'engine.js'), 'utf8'), TR = JSON.parse(eng.match(/\\n    english: (\\{[^\\n]*\\}),\\n/)[1]);",
  "var eng = fs.readFileSync(path.join(GAME, C.engine), 'utf8'), TR = JSON.parse(eng.match(/\\n    english: (\\{[^\\n]*\\}),\\n/)[1]), VG = JSON.parse(eng.match(/\\n    vigilant: (\\{[^\\n]*\\}),?\\n/)[1]);\n" +
  "for (var vk in VG) TR[vk] = VG[vk];   // the Vigilant brain the courts play today");
r("['aitest/diag5.js',", "['aitest/diag14k2.js',");
fs.writeFileSync('train/snow2.js', s);
console.log('snow2 built');
