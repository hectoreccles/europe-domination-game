// @ts-nocheck: typed as each part moves to Preact
// The Standings tab.
import { E, S } from '../core.ts';
import { esc, qm } from '../format.ts';

export function relChip(G, me, f) {
  if (!me || f === me) return '';
  if (E.atWar(G, me, f)) return '<span class="chip war">War</span>';
  if (E.allied(G, me, f)) return '<span class="chip ally">Ally</span>';
  var k = me < f ? me + '|' + f : f + '|' + me;
  if (G.truces[k]) return '<span class="chip truce">Truce</span>';
  return '';
}
export function standings() {
  var G = S.G,
    me = G.player;
  // Ranked by income, the measure behind hegemon and victory.
  var inc = {};
  G.order.forEach(function (f) {
    inc[f] = E.income(G, f);
  });
  var fs = G.order.slice().sort(function (a, b) {
    return inc[b] - inc[a] || E.size(G, b) - E.size(G, a);
  });
  var scale = Math.max(1, inc[fs[0]]);
  var h =
    '<div class="eyebrow">Ranked by income</div><table class="stand"><thead><tr><th>Faction</th><th>Income</th><th>Prov.</th><th>Army</th><th>Quality</th></tr></thead><tbody>';
  fs.forEach(function (f) {
    var F = G.factions[f],
      n = E.size(G, f);
    var cls = (F.alive ? '' : 'dead') + (f === me ? ' me' : '');
    var wars = E.enemies(G, f).length,
      al = E.allies(G, f).length;
    var sub = F.alive
      ? (me && f !== me ? relChip(G, me, f) : '') +
        ' <span class="relline">' +
        (wars ? wars + ' war' + (wars > 1 ? 's' : '') : 'at peace') +
        (al ? ' · ' + al + ' all' + (al > 1 ? 'ies' : 'y') : '') +
        '</span>'
      : '<span class="relline">Destroyed</span>';
    h +=
      '<tr class="' +
      cls +
      '" data-f="' +
      f +
      '"><td><div class="fname"><span class="sw" style="background:' +
      F.color +
      '"></span>' +
      esc(F.name) +
      (f === me ? ' (you)' : '') +
      '</div><div>' +
      sub +
      '</div>' +
      '<div class="sbtrack"><div class="sizebar" style="width:' +
      (inc[f] / scale) * 100 +
      '%;background:' +
      F.color +
      '"></div></div></td>' +
      '<td>' +
      Math.round(inc[f]) +
      '</td><td>' +
      n +
      '</td><td>' +
      E.totalMen(G, f) +
      '</td><td>' +
      F.tech +
      '</td></tr>';
  });
  h += '</tbody></table>';
  var th = G.threat || {};
  var feared = G.order
    .filter(function (f) {
      return G.factions[f].alive && th[f] > 3;
    })
    .sort(function (a, b) {
      return th[b] - th[a];
    });
  h +=
    '<div class="eyebrow">Feared by their neighbours' +
    qm('Fast or large empires sour relations with their neighbours, who then ally and declare coalition wars.') +
    '</div>';
  h += feared.length
    ? '<p class="hint" style="margin:0">' +
      feared
        .map(function (f) {
          return '<b style="color:var(--ink)">' + esc(G.factions[f].name) + '</b> (alarm ' + th[f].toFixed(0) + ')';
        })
        .join(', ') +
      '.</p>'
    : '<p class="hint" style="margin:0">Nobody yet.</p>';
  return h;
}
