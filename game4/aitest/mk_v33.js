// Version 33: the courts watch Europe's top earner however close the next power is.
//   Engine: CFG.balanceRatio 1.2 -> 1. The balance of power (and Vigilant's rise) applied only to a leader earning
//   1.2 times the next court, so two big powers neck and neck were never checked (the user's English game: 32% of
//   Europe, alarm 0). Tests: aitest/results/r33 (broad sims neutral; from the user's French game at turn 37 the
//   90% bot's wins fell from 19.3% to 7.9%, paired -2.93 +- 0.50).
//   Page: rules and gauges read "the top earner" when the gate is 1; the game record logs every battle answer
//   (E.decide returns false on the turn's last one, which went unlogged) and keeps gold to the hundredth.
//   node aitest/mk_v33.js      (run in game4/, from index_v32.html and engine_v32.js)
var fs = require('fs'), h = fs.readFileSync('index_v32.html', 'utf8'), e = fs.readFileSync('engine_v32.js', 'utf8');
function q(a, b, all) { var n = h.split(a).length - 1; if (all ? n < 1 : n !== 1) throw new Error('page match ' + n + ': ' + a.slice(0, 80)); h = all ? h.split(a).join(b) : h.replace(a, function () { return b; }); }
function qe(a, b) { var n = e.split(a).length - 1; if (n !== 1) throw new Error('engine match ' + n + ': ' + a.slice(0, 80)); e = e.replace(a, function () { return b; }); }

// ---- engine
qe("    balanceRatio: 1.2,    // none of it applies unless the leader earns this many times the next power",
   "    balanceRatio: 1,      // none of it applies unless the leader earns this many times the next power (1: the top earner, however close; 1.2 until Version 33)");

// ---- page
q("VERSION = 32;", "VERSION = 33;");
// Wording that follows the gate: "the top earner" at 1, "N× the next" above it.
q("  function hegTip(G, h) {",
  "  // How the rules name the balance-of-power gate: the top earner (gate 1) or a lead of N times the next earner.\n" +
  "  function gateWords(C, top, lead) { return C.balanceRatio > 1 ? lead.replace('N', C.balanceRatio) : top; }\n" +
  "  function hegTip(G, h) {");
q("qm('It starts once you hold ' + pc(C.balanceLow) + '% of Europe’s income and lead the next earner by ' + C.balanceRatio + '×.')",
  "qm('It starts once you hold ' + pc(C.balanceLow) + '% of Europe’s income' + gateWords(C, ' and earn more than any other court.', ' and lead the next earner by N×.'))");
q("tick(C.balanceRatio, V.ratio, 'pressure ' + C.balanceRatio + '×', 'up')",
  "tick(C.balanceRatio, V.ratio, gateWords(C, 'pressure', 'pressure N×'), 'up')");
q("the leader must hold at least ' + Math.round(C.balanceLow * 100) + '% of Europe’s income and earn ' + C.balanceRatio + '× as much as the next biggest earner.<ul>",
  "the leader must hold at least ' + Math.round(C.balanceLow * 100) + '% of Europe’s income and ' + gateWords(C, 'be its biggest earner, however close the next power is', 'earn N× as much as the next biggest earner') + '.<ul>");
q("It treats Europe’s top earner as a hegemon once that power has ' + Math.round(C.riseLow * 100) + '% of the map’s income and ' + C.balanceRatio + ' times the next power’s, fully from",
  "It treats Europe’s top earner as a hegemon once that power has ' + Math.round(C.riseLow * 100) + '% of the map’s income' + gateWords(C, '', ' and N times the next power’s') + ', fully from");
q("'. Pressure builds from ' + Math.round(C.balanceLow * 100) + '% to ' + Math.round(C.balanceHigh * 100) + '%, at ' + C.balanceRatio + '× or more.'",
  "'. Pressure builds from ' + Math.round(C.balanceLow * 100) + '% to ' + Math.round(C.balanceHigh * 100) + '%' + gateWords(C, ' on the top earner.', ', at N× or more.')");
// The record: every battle answer, and gold to the hundredth.
q("        if (mine(G) && (r !== false || k === 'acceptsPeace')) {",
  "        if (mine(G) && (r !== false || k === 'acceptsPeace' || k === 'decide')) {");
q("        provs: E.size(G, me), men: men, gold: Math.round(F.gold), tech: F.tech, alive: F.alive,",
  "        provs: E.size(G, me), men: men, gold: Math.round(F.gold), gx: Math.round(F.gold * 100) / 100, tech: F.tech, alive: F.alive,");
if (h.indexOf('`') >= 0) throw new Error('backtick in index.html');
if (/balanceRatio \+ '×'|C\.balanceRatio \+ ' times/.test(h)) throw new Error('gate wording left over');
fs.writeFileSync('engine.js', e); fs.writeFileSync('engine_v33.js', e);
fs.writeFileSync('index.html', h); fs.writeFileSync('index_v33.html', h);
console.log('Version 33 built');
