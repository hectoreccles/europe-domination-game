// Builds aitest/diag8.js from diag7.js: counts the king's lost battles by kind (attack, defence, field) and their odds.
//   node aitest/mk_diag8.js      (run in game4/, after mk_diag7.js)
var fs = require('fs'), h = fs.readFileSync('aitest/diag7.js', 'utf8');
function q(a, b) { var n = h.split(a).length - 1; if (n !== 1) throw new Error('match ' + n + ': ' + a.slice(0, 80)); h = h.replace(a, function () { return b; }); }
q("E.HOOK.leader = function (G2, who, p, outs, role, got) { if (who === f) { agg.lfights++; if (!got) agg.lruin++; } };",
  "E.HOOK.leader = function (G2, who, p, outs, role, got) { if (who === f) { agg.lfights++; if (!got) agg.lruin++; agg['kl_' + role] = (agg['kl_' + role] || 0) + 1; agg['kp_' + role] = (agg['kp_' + role] || 0) + p; if (!got) agg['kf_' + role] = (agg['kf_' + role] || 0) + 1; } };");
q("D.report(); print('SCORE '",
  "print('  KING lost ' + ['attack', 'defence', 'field'].map(function (r) { var n = agg['kl_' + r] || 0; return r + ' ' + (n / agg.n).toFixed(2) + ' (odds ' + (n ? Math.round(100 * agg['kp_' + r] / n) : 0) + '%, fell ' + ((agg['kf_' + r] || 0) / agg.n).toFixed(2) + ')'; }).join(', ') + ' a game');\nD.report(); print('SCORE '");
fs.writeFileSync('aitest/diag8.js', h);
console.log('diag8 built');
