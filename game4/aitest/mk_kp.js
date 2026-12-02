// King probe driver diag14k.js (from diag14c.js): court kings' risky fights and falls, and courts destroyed.
var fs = require('fs'), d = fs.readFileSync('aitest/diag14c.js', 'utf8');
function qd(a, b) { var n = d.split(a).length - 1; if (n !== 1) throw new Error('driver match ' + n + ': ' + a.slice(0, 80)); d = d.replace(a, function () { return b; }); }
d = 'var KP = { games: 0, fights: 0, falls: 0, fall70: 0, by: {}, dead: 0, deadBot: 0, ruinByBot: 0, pSum: 0 };\n' + d;
qd("    E.HOOK.plan = function (G2, who) {",
  "    var HL0 = E.HOOK.leader; E.HOOK.leader = function (G2, who, p, outs, role, got, by) { HL0.apply(null, arguments); if (who === f) return; KP.fights++; KP.pSum += p; if (!got) { KP.falls++; if (G2.turn <= 70) KP.fall70++; KP.by[role] = (KP.by[role] || 0) + 1; if (by === f) KP.ruinByBot++; } };\n" +
  "    E.HOOK.plan = function (G2, who) {");
qd("    // Score: mean share over turns 51 to TURNS",
  "    KP.games++; G.order.forEach(function (o) { if (o !== f && !G.factions[o].alive) KP.dead++; });\n    // Score: mean share over turns 51 to TURNS");
qd("print('CPROBE '", "print('KPROBE ' + JSON.stringify(KP));\nprint('CPROBE '");
fs.writeFileSync('aitest/diag14k.js', d);
console.log('king probe built');
