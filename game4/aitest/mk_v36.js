// Version 36: a lighter guard between computer courts at peace (2026-11-29, after the user's English win of V35).
//   From Extremely Hard up, a computer court at peace with another computer court reads that court's border armies
//   as peaceAI times as likely to strike as before, so it keeps fewer men on quiet borders and more on its fronts.
//   It does not change how any court reads you, or how you read anyone. The lower levels keep the promise that you
//   are treated exactly like any other power.
//   Tested as trial engine t43/t44 peaceAI 0.25 (r50 to r53): Outrageous Varied -1.69 ± 1.05 for the double-income
//   stand-in, Very Hard Vigilant -2.94 ± 1.06, Very Hard Cunning -0.72 ± 0.86.
//   node aitest/mk_v36.js      (run in game4/, from index_v35.html and engine_v35.js)
var fs = require('fs'), h = fs.readFileSync('index_v35.html', 'utf8'), e = fs.readFileSync('engine_v35.js', 'utf8');
function q(a, b) { var n = h.split(a).length - 1; if (n !== 1) throw new Error('page match ' + n + ': ' + a.slice(0, 80)); h = h.replace(a, function () { return b; }); }
function qe(a, b) { var n = e.split(a).length - 1; if (n !== 1) throw new Error('engine match ' + n + ': ' + a.slice(0, 80)); e = e.replace(a, function () { return b; }); }

// ---- engine
qe("balStrike: 4, balHold: 0.5,", "balStrike: 4, balHold: 0.5,\n" +
   "    // Courts at peace with each other (Version 36): from Extremely Hard up, a computer court reads another computer\n" +
   "    // court's armies as peaceAI times as threatening as usual. Set 1 to turn it off.\n" +
   "    peaceAI: 0.25,");
qe("    if (q && q.men >= 8 && provStrength(q) > 1.8 * avgStrength(G, o)) w += 0.25;   // an army massing on the border\n    return Math.min(1, w);",
   "    if (q && q.men >= 8 && provStrength(q) > 1.8 * avgStrength(G, o)) w += 0.25;   // an army massing on the border\n" +
   "    if (CFG.peaceAI !== 1 && DIFFS.indexOf(G.difficulty) >= 4 && !G.factions[f].isPlayer && !G.factions[o].isPlayer) w *= CFG.peaceAI;\n" +
   "    return Math.min(1, w);");

// ---- page
q("VERSION = 35;", "VERSION = 36;");
q("courts of any style but Feudal guard their borders with you as if you might strike at any time.</li>",
  "courts of any style but Feudal guard their borders with you as if you might strike at any time. And they trust each other more than they trust you: a court at peace with another computer court fears that court’s armies ' + (C.peaceAI === 0.25 ? 'a quarter' : Math.round(C.peaceAI * 100) + '%') + ' as much as it otherwise would, so it keeps fewer men on that border and more on its fronts.</li>");
if (h.indexOf('`') >= 0) throw new Error('backtick in index.html');
fs.writeFileSync('engine.js', e); fs.writeFileSync('engine_v36.js', e);
fs.writeFileSync('index.html', h); fs.writeFileSync('index_v36.html', h);
console.log('Version 36 built');
