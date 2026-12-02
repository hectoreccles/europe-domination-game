// Trial engine (2026-11-28), from engine_v35.js: target choice for a tactical stand-in player. Off unless a faction
// has these aiv switches (the sim gives them to the tested faction only, so the courts play exactly as in Version 35).
//   choke    a province is worth more when taking it shortens the realm's frontier (most of its neighbours already
//            ours), less when it opens a long new one: value x clamp(1 - chokeW x (neighbours not ours - neighbours
//            ours) / 4, chokeMin, chokeMax)
//   buffer   a province that would give the realm a new border with a stronger power (bufRatio x our strength)
//            is worth bufMul as much: leave the small states in between standing
// Also exports pairKey and openLand for the sim's own diplomacy.
//   node aitest/mk_t41.js      (run in game4/)
var fs = require('fs'), h = fs.readFileSync('engine_v35.js', 'utf8');
function q(a, b) { var n = h.split(a).length - 1; if (n !== 1) throw new Error('match ' + n + ': ' + a.slice(0, 80)); h = h.replace(a, function () { return b; }); }
q("    aiHunt: 0.5,", "    chokeW: 0.3, chokeMin: 0.4, chokeMax: 2, bufRatio: 1, bufMul: 0.25,   // trial (mk_t41.js)\n    aiHunt: 0.5,");
q("  function aiMilitary(G, f, opts) {",
  "  // choke / buffer: how much a tactical player likes taking province t.\n" +
  "  function tacticMul(G, f, t) {\n" +
  "    var m = 1;\n" +
  "    if (aiv(G, f, 'choke')) { var mine = 0; t.adj.forEach(function (j) { if (G.provinces[j].owner === f) mine++; }); m *= clamp(1 - CFG.chokeW * (t.adj.length - 2 * mine) / 4, CFG.chokeMin, CFG.chokeMax); }\n" +
  "    if (aiv(G, f, 'buffer')) {\n" +
  "      var myS = factionStrength(G, f) + 1, bad = t.adj.some(function (j) { var o = G.provinces[j].owner; return o !== f && o !== t.owner && o !== REBELS && G.factions[o] && G.factions[o].alive && !borders(G, f, o) && factionStrength(G, o) > CFG.bufRatio * myS; });\n" +
  "      if (bad) m *= CFG.bufMul;\n" +
  "    }\n" +
  "    return m;\n" +
  "  }\n" +
  "  function aiMilitary(G, f, opts) {");
q("        if (friends) value *= gene(G, f, 'jointAttack');\n",
  "        if (friends) value *= gene(G, f, 'jointAttack');\n        if (F.aiv && (F.aiv.choke || F.aiv.buffer)) value *= tacticMul(G, f, t);\n");
q("      if (aiv(G, f, 'hunt') && t.owner !== REBELS && t.u.lead) sc *= 1 + CFG.aiHunt;\n      if (sc > bestScore)",
  "      if (aiv(G, f, 'hunt') && t.owner !== REBELS && t.u.lead) sc *= 1 + CFG.aiHunt;\n      if (F.aiv && (F.aiv.choke || F.aiv.buffer)) sc *= tacticMul(G, f, t);\n      if (sc > bestScore)");
q("    threatLevels: threatLevels, ai: {", "    pairKey: pairKey, openLand: openLand, tacticMul: tacticMul,\n    threatLevels: threatLevels, ai: {");
fs.writeFileSync('aitest/engine_t41.js', h);
console.log('engine_t41 built');
