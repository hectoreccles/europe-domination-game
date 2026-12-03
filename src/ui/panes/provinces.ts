// @ts-nocheck: typed as each part moves to Preact
// The Provinces tab.
import { E, S } from '../core.ts';
import { esc, paint, payback, qm } from '../format.ts';
import { settlingText } from '../rules.ts';

export function provinces() {
  var G = S.G,
    me = G.player,
    F = G.factions[me];
  var ps = E.owned(G, me).sort(function (a, b) {
    return E.provIncome(b) - E.provIncome(a) || a.name.localeCompare(b.name);
  });
  if (!ps.length) return '<p>You hold no provinces.</p>';
  var keep = E.marginalKeep(G, me);
  var h =
    '<div class="eyebrow">Your ' +
    ps.length +
    ' provinces · ' +
    Math.floor(F.gold) +
    ' gold to spend' +
    qm(
      'Each upgrade raises the province’s income by half its base wealth' +
        (keep < 0.995 ? ', of which you keep ' + Math.round(keep * 100) + '% after the tax on a large realm,' : '') +
        ' and strengthens its walls. A captured province loses a level.',
    ) +
    '</div><table class="provs"><thead><tr><th>Province</th><th>Army</th><th>Level</th><th>Income</th><th></th></tr></thead><tbody>';
  ps.forEach(function (p) {
    var lv = '<span class="lv" aria-label="Level ' + p.level + '">';
    for (var k = 0; k < E.CFG.levelMax; k++) lv += '<i' + (k < p.level ? ' class="on"' : '') + '></i>';
    lv += '</span>';
    var btn =
      p.level >= E.CFG.levelMax
        ? '<span class="hint">Max</span>'
        : '<button data-act="dev" data-i="' +
          p.i +
          '"' +
          (F.gold < E.improveCost(p) ? ' disabled' : '') +
          ' title="+' +
          (p.wealth * 0.5 * keep).toFixed(1) +
          ' income per turn' +
          (keep < 0.995 ? ' after tax' : '') +
          payback(E.improveCost(p), p.wealth * 0.5 * keep) +
          '">Upgrade · ' +
          E.improveCost(p) +
          'g</button>';
    h +=
      '<tr><td><button class="link" data-act="selp" data-i="' +
      p.i +
      '">' +
      esc(p.name) +
      '</button>' +
      (p.unrest > 0 ? ' <span class="chip truce" tabindex="0" data-tip="' + esc(settlingText(p)) + '">unsettled</span>' : '') +
      '</td><td>' +
      p.men +
      '</td><td>' +
      lv +
      '</td><td>' +
      E.provIncome(p).toFixed(1) +
      '</td><td>' +
      btn +
      '</td></tr>';
  });
  h += '</tbody></table>';
  if (S.msg && S.tab === 'provinces') h += '<div class="flashmsg">' + paint(S.msg) + '</div>';
  return h;
}
