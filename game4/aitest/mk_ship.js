// Builds the shipping engine from engine.js: the trial switches of mk_t.js, with the chosen ones on for every
// computer court whose style is not Feudal (cfg ai_classic=1 turns them all off, for tests).
//   node aitest/mk_ship.js OUT switch1+switch2 [CFGkey=value,...]
var fs = require('fs'), cp = require('child_process');
var OUT = process.argv[2], ON = (process.argv[3] || '').split('+').filter(Boolean), SET = (process.argv[4] || '').split(',').filter(Boolean);
cp.execFileSync(process.execPath, ['aitest/mk_t.js', 'engine.js', OUT]);
var s = fs.readFileSync(OUT, 'utf8');
function r(a, b) { var n = s.split(a).length - 1; if (n !== 1) throw new Error('match ' + n + ': ' + a.slice(0, 80)); s = s.replace(a, function () { return b; }); }
var on = {}; ON.forEach(function (k) { on[k] = 1; });
r("  // AI upgrades under test: on for every court with CFG['ai_' + k], or for one court with F.aiv[k] (aitest/).\n  function aiv(G, f, k) { var F = G.factions[f]; return !!(CFG['ai_' + k] || (F && F.aiv && F.aiv[k])); }",
  "  // The computer's upgrades of Version 24, for every court with a style other than Feudal:\n" +
  "  //   strike  a war is planned in peace: the army masses on the border and the first attack declares it\n" +
  "  //   opp     a neighbour's thinly held border land counts towards choosing that war\n" +
  "  //   guard2  garrisons sized by the province's worth; men next door move in when a province is threatened\n" +
  "  //   mass    attacks sized by the men needed, so the main army stays together\n" +
  "  //   cardv2  cards for the whole army valued by its size; a holy war or manned walls by whether there is a war\n" +
  "  var SMART = " + JSON.stringify(on) + ";\n" +
  "  // AI upgrades under test: on for every court with CFG['ai_' + k], or for one court with F.aiv[k] (aitest/).\n" +
  "  function aiv(G, f, k) { var F = G.factions[f]; if (SMART[k] && F && F.style && F.style !== 'feudal' && !CFG.ai_classic) return true; return !!(CFG['ai_' + k] || (F && F.aiv && F.aiv[k])); }");
SET.forEach(function (kv) {
  var p = kv.split('='), re = new RegExp('(\\n    ' + p[0] + ': )([-\\d.]+)(,)');
  if (!re.test(s)) throw new Error('no CFG ' + p[0]);
  s = s.replace(re, '$1' + p[1] + '$3');
});
fs.writeFileSync(OUT, s);
console.log('wrote ' + OUT + ' with ' + ON.join(', ') + (SET.length ? ' and ' + SET.join(', ') : ''));
