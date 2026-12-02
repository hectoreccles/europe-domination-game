// Version 30: a new play style, Vigilant, beside Cunning. It is the brain trained overnight on 2026-11-26
// (train/runs/snow1/aig.txt: 23 genes over the Cunning brain) with the trial switches rise, hunt and nbr of
// aitest/mk_t29.js on for its courts only. Feudal, Cunning and Varied play exactly as in Version 29; no tax change.
//   node aitest/mk_v30.js      (run in game4/, from engine_v29.js and index_v29.html)
var fs = require('fs'), cp = require('child_process');
cp.execFileSync(process.execPath, ['aitest/mk_t29.js', 'engine_v29.js', 'engine.js']);
var s = fs.readFileSync('engine.js', 'utf8');
function r(a, b) { var n = s.split(a).length - 1; if (n !== 1) throw new Error('match ' + n + ': ' + a.slice(0, 80)); s = s.replace(a, function () { return b; }); }
var AIG = fs.readFileSync('train/runs/snow1/aig.txt', 'utf8').trim(), V = {};
AIG.split('+').forEach(function (x) { var q = x.split(':'); V[q[0]] = +q[1]; });
if (Object.keys(V).length !== 23) throw new Error('genes ' + Object.keys(V).length);
r("  // Charlemagne, dealt only in Varied, is the classic play with the Version 24 upgrades (see aiv).\n",
  "  // Charlemagne, dealt only in Varied, is the classic play with the Version 24 upgrades (see aiv).\n" +
  "  // Vigilant (Version 30, not dealt in Varied) is Cunning retrained against a fast-growing player (train/snow.js run snow1),\n" +
  "  // with the switches of STYLE_AIV on.\n");
r("    cunning: {},\n", "    cunning: {},\n    vigilant: " + JSON.stringify(V) + ",\n");
r("GAME_STYLES = ['feudal', 'cunning', 'varied'];", "GAME_STYLES = ['feudal', 'cunning', 'varied', 'vigilant'];");
r("  var SMART = {\"strike\":1,\"opp\":1,\"guard2\":1,\"mass\":1,\"cardv2\":1};\n",
  "  var SMART = {\"strike\":1,\"opp\":1,\"guard2\":1,\"mass\":1,\"cardv2\":1};\n" +
  "  // Upgrades for one style only. Vigilant: rise (fears Europe's top earner from CFG.riseLow), nbr (fears a fast-growing\n" +
  "  // neighbour), hunt (goes after enemy leaders).\n" +
  "  var STYLE_AIV = { vigilant: {\"rise\":1,\"hunt\":1,\"nbr\":1} };\n");
r("if (SMART[k] && F && F.style && F.style !== 'feudal' && !CFG.ai_classic) return true;",
  "if (SMART[k] && F && F.style && F.style !== 'feudal' && !CFG.ai_classic) return true; if (F && F.style && STYLE_AIV[F.style] && STYLE_AIV[F.style][k] && !CFG.ai_classic) return true;");
r("STYLES: STYLES, STYLE_IDS: STYLE_IDS,", "STYLES: STYLES, STYLE_IDS: STYLE_IDS, STYLE_AIV: STYLE_AIV,");
fs.writeFileSync('engine.js', s);

var P = 'index.html', h = fs.readFileSync('index_v29.html', 'utf8');
function q(a, b, all) { var n = h.split(a).length - 1; if (all ? n < 1 : n !== 1) throw new Error('page match ' + n + ': ' + a.slice(0, 80)); h = all ? h.split(a).join(b) : h.replace(a, function () { return b; }); }
q("VERSION = 29;", "VERSION = 30;");
var TIP0 = "How the computer courts play. Feudal is the classic computer. Cunning: every court plays the strategy it taught itself. Varied: every court is dealt a style of its own: Charlemagne, Cunning, Turtle, Napoleon, Frederick or Machiavelli.";
q(TIP0, "How the computer courts play. Feudal is the classic computer. Cunning: every court plays the strategy it taught itself. Vigilant: Cunning retrained to watch for a rising power and hunt enemy rulers. Varied: every court is dealt a style of its own: Charlemagne, Cunning, Turtle, Napoleon, Frederick or Machiavelli.", true);
q('<option value="cunning">Cunning</option><option value="varied">Varied</option>', '<option value="cunning">Cunning</option><option value="vigilant">Vigilant</option><option value="varied">Varied</option>');
q("cunning: 'Cunning', varied: 'Varied',", "cunning: 'Cunning', vigilant: 'Vigilant', varied: 'Varied',");
q("cunning: 'a patient builder',", "cunning: 'a patient builder', vigilant: 'a watchful hunter',");
q("STY = ['', 'Cunning', 'Varied'];", "STY = ['', 'Cunning', 'Vigilant', 'Varied'];");
q("if (s0 === 'feudal' || s0 === 'cunning' || s0 === 'varied') $('style').value = s0;", "if (s0 === 'feudal' || s0 === 'cunning' || s0 === 'vigilant' || s0 === 'varied') $('style').value = s0;");
q("keeps its ruler out of danger, and strikes back hard at anyone who attacks it.</li>' +\n",
  "keeps its ruler out of danger, and strikes back hard at anyone who attacks it.</li>' +\n" +
  "      '<li><b>Vigilant</b>: Cunning retrained in practice games against a player who grabs good land early and picks off the neighbours one by one. Every court watches for a rising power. It treats Europe’s top earner as a hegemon once that power has ' + Math.round(C.riseLow * 100) + '% of the map’s income and ' + C.balanceRatio + ' times the next power’s, fully from ' + Math.round(C.riseHigh * 100) + '%, and does the same with a neighbour that has grown by ' + C.nbGrow + ' or more provinces in the last ' + C.nbWindow + ' turns and earns from ' + C.nbLow + ' times its own income (fully from ' + C.nbHigh + ' times). It joins wars on that power, takes the side of its victims, settles its own quarrels, arms on its border and refuses it alliances (not on Easy, which has no balance of power). It hunts enemy rulers: a province with one in it is worth part of his whole realm, and it sends everything it can at him. Its own ruler rides into battle more often, it keeps lighter garrisons and a smaller army in war, ends bad wars sooner and joins its allies’ attacks. Vigilant is never dealt in Varied.</li>' +\n");
if (h.indexOf('`') >= 0) throw new Error('backtick in index.html');
fs.writeFileSync(P, h);
fs.copyFileSync('engine.js', 'engine_v30.js'); fs.copyFileSync(P, 'index_v30.html');
console.log('Version 30 built: ' + Object.keys(V).length + ' genes');
