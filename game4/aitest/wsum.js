// Sums the WPROBE lines of a lad7 run folder: node aitest/wsum.js DIR
var fs = require('fs'), dir = process.argv[2], T = { bot: {}, ai: {} };
fs.readdirSync(dir).filter(function (n) { return /\.txt$/.test(n); }).forEach(function (n) {
  fs.readFileSync(dir + '/' + n, 'utf8').split('\n').forEach(function (l) {
    if (l.indexOf('WPROBE ') !== 0) return;
    var o = JSON.parse(l.slice(7));
    ['bot', 'ai'].forEach(function (s) { for (var k in o[s]) T[s][k] = (T[s][k] || 0) + o[s][k]; });
  });
});
function g(S, k) { return S[k] || 0; }
function r(a, b, dp) { return b ? (a / b).toFixed(dp == null ? 2 : dp) : '-'; }
function p(a, b) { return b ? Math.round(100 * a / b) + '%' : '-'; }
var rows = [
  ['Court-turns', function (S) { return g(S, 'turns'); }],
  ['Men per court', function (S) { return r(g(S, 'men'), g(S, 'turns'), 0); }],
  ['Provinces per court', function (S) { return r(g(S, 'provs'), g(S, 'turns'), 1); }],
  ['Turns at war', function (S) { return p(g(S, 'war'), g(S, 'turns')); }],
  ['War turns with an attack on a foe', function (S) { return p(g(S, 'warAtkTurns'), g(S, 'war')); }],
  ['Attacks per war turn', function (S) { return r(g(S, 'warAtk'), g(S, 'war')); }],
  ['Men per attack', function (S) { return r(g(S, 'warAtkMen'), g(S, 'warAtk'), 1); }],
  ['Men sent per war turn, share of army', function (S) { return p(g(S, 'warAtkMen'), g(S, 'warMen')); }],
  ['Attacks with the leader', function (S) { return p(g(S, 'warLead'), g(S, 'warAtk')); }],
  ['War turns leader on the front', function (S) { return p(g(S, 'leadFront'), g(S, 'war')); }],
  ['War turns: no spare men by a foe', function (S) { return p(g(S, 'c0'), g(S, 'war')); }],
  ['War turns: best odds under 30%', function (S) { return p(g(S, 'c1'), g(S, 'war')); }],
  ['War turns: best odds 30 to 60%', function (S) { return p(g(S, 'c2'), g(S, 'war')); }],
  ['War turns: 60% to the bar', function (S) { return p(g(S, 'c3'), g(S, 'war')); }],
  ['War turns: over the bar', function (S) { return p(g(S, 'c4'), g(S, 'war')); }],
  ['Over the bar but no attack', function (S) { return p(g(S, 'c4idle'), g(S, 'c4')); }],
  ['Mean bar', function (S) { return p(g(S, 'cTh'), g(S, 'cn')); }],
  ['Mean best odds', function (S) { return p(g(S, 'cBest'), g(S, 'cn')); }],
  ['Spare men at the best target', function (S) { return r(g(S, 'cMen'), g(S, 'cn'), 1); }],
  ['Strength vs expected defence', function (S) { return r(g(S, 'cTot'), g(S, 'cD')); }],
  ['Battles vs powers per war turn', function (S) { return r(g(S, 'batW'), g(S, 'war')); }],
  ['Battles vs powers won', function (S) { return p(g(S, 'winW'), g(S, 'batW')); }],
  ['Mean odds in those battles', function (S) { return p(g(S, 'oddsW'), g(S, 'batW')); }],
  ['Men lost per man killed', function (S) { return r(g(S, 'lostW'), g(S, 'killW')); }],
  ['Provinces taken per war turn', function (S) { return r(g(S, 'capW'), g(S, 'war'), 3); }],
  ['Provinces lost per war turn', function (S) { return r(g(S, 'lostProv'), g(S, 'war'), 3); }],
  ['Men lost per province taken', function (S) { return r(g(S, 'lostW'), g(S, 'capW'), 1); }],
  ['Court-turns at war with the bot', function (S) { return p(g(S, 'warBot'), g(S, 'turns')); }],
  ['Attacks on the bot per turn at war with it', function (S) { return r(g(S, 'botAtk'), g(S, 'warBot')); }],
  ['Bot provinces taken per turn at war with it', function (S) { return r(g(S, 'capB'), g(S, 'warBot'), 3); }],
  ['Rebel provinces taken per 100 turns', function (S) { return r(100 * g(S, 'capR'), g(S, 'turns'), 2); }],
  ['Attacks starting a war per 100 turns', function (S) { return r(100 * g(S, 'newWarAtk'), g(S, 'turns'), 2); }]
];
console.log('| Measure | Bot | Courts |\n|---|---|---|');
rows.forEach(function (x) { console.log('| ' + x[0] + ' | ' + x[1](T.bot) + ' | ' + x[1](T.ai) + ' |'); });
