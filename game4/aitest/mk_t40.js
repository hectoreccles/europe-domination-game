// Trial engine (2026-11-28), from aitest/engine_t39.js: how courts fight. Off by default.
//   fearMul: M    reinforcements a court expects to meet are M times what it expects today (its estimate runs
//                 high: attacks it rates 30-60% win 66-78%, r39 why.sh)
//   holdOff: 1    at war with the power it fears (threatOf, or its balance rival), a court's two-turn plan may not
//                 choose to sit still or to make only the surest attacks
//   hitFix: 1    the old rule that a court under attack may not sit it out works (an inner var hit hid it)
//   oddsLeader: D attacks on that power's provinces go in at D lower odds
//   node aitest/mk_t40.js      (run in game4/)
var fs = require('fs'), h = fs.readFileSync('aitest/engine_t39.js', 'utf8');
function q(a, b) { var n = h.split(a).length - 1; if (n !== 1) throw new Error('match ' + n + ': ' + a.slice(0, 80)); h = h.replace(a, function () { return b; }); }
q("balRally: 0, balStrike: 0, balHold: 0,", "balRally: 0, balStrike: 0, balHold: 0, fearMul: 1, holdOff: 0, oddsLeader: 0, hitFix: 0,");
q("      if (t.owner !== REBELS && q.owner === t.owner) reinf += provStrength(q) * gene(G, f, 'reinforceFear');",
  "      if (t.owner !== REBELS && q.owner === t.owner) reinf += provStrength(q) * gene(G, f, 'reinforceFear') * (G.factions[f] && G.factions[f].isPlayer ? 1 : CFG.fearMul);");
q("  function fightTarget(G) {",
  "  function feared(G, f) { var T = threatOf(G, f), R = balRival(G, f); return R || (T.h && T.h !== f ? T.h : null); }\n  function fightTarget(G) {");
q("    var best = null, bestScore = -Infinity, firstTarget = null, hit = underAttack(G, f).length > 0;\n",
  "    var best = null, bestScore = -Infinity, firstTarget = null, hit = underAttack(G, f).length > 0;\n" +
  "    var noSit = !!(CFG.hitFix && hit);   // hitFix: the rule below meant this, but the inner var hit hides it\n" +
  "    if (CFG.holdOff && !noSit) { var FR = feared(G, f); if (FR && atWar(G, f, FR) && borders(G, f, FR)) noSit = true; }\n");
q("      if (hit && (v.noAttack || v.threshDelta > 0)) return;      // under attack: no sitting it out\n",
  "      if ((hit || noSit) && (v.noAttack || v.threshDelta > 0)) return;      // under attack: no sitting it out\n");
q("    var intent = intentOf(G, f), FT0 = (CFG.fFocus !== 1 || CFG.fOdds) ? fightTarget(G) : null;\n",
  "    var intent = intentOf(G, f), FT0 = (CFG.fFocus !== 1 || CFG.fOdds) ? fightTarget(G) : null, FL = CFG.oddsLeader && !F.isPlayer ? feared(G, f) : null;\n");
q("- (FT0 && t.owner === FT0 ? CFG.fOdds : 0)) return;\n",
  "- (FT0 && t.owner === FT0 ? CFG.fOdds : 0) - (FL && t.owner === FL ? CFG.oddsLeader : 0)) return;\n");
fs.writeFileSync('aitest/engine_t40.js', h);
console.log('engine_t40 built');
