// @ts-nocheck: typed as each part moves to Preact
// The Command tab: your orders, the victory meter, and events under way.
import { atWork, pilgrimGold } from '../cards.ts';
import { gateWords } from '../chart.ts';
import { E, R, S } from '../core.ts';
import { eventsBlock } from '../events.ts';
import { esc, menText, oddsPct, paint, qm, tipq, turnsText } from '../format.ts';
import { diffName } from '../saves.ts';
import { proposalsHtml } from './diplomacy.ts';

// Orders grouped by destination, with the total of every army sent there.
export function ordersSummary(G, me, onlyTo) {
  var groups = {},
    keys = [];
  E.ordersOf(G, me).forEach(function (o) {
    if (onlyTo != null && o.to !== onlyTo) return;
    var k = o.march != null ? 'm' + o.march : o.to;
    if (!groups[k]) {
      groups[k] = [];
      keys.push(k);
    }
    groups[k].push(o);
  });
  var h = '';
  keys.forEach(function (key) {
    var first = groups[key][0],
      march = first.march != null ? E.marchById(G, first.march) : null,
      to = march ? march.to : first.to;
    var t = G.provinces[to],
      mine = t.owner === me,
      pv = E.attackPreview(G, me, to);
    h +=
      '<div class="ogroup"><h3><span>' +
      (mine ? 'March to ' : 'Attack ') +
      esc(t.name) +
      '</span>' +
      (mine
        ? ''
        : '<span class="num" tabindex="0" data-tip="Chance if the garrison stays as it is now">' + oddsPct(pv.chance) + '</span>') +
      '</h3><ul class="olist">';
    groups[key].forEach(function (o) {
      h +=
        '<li><span>' +
        esc(G.provinces[o.from].name) +
        ' <span class="num">' +
        o.men +
        ' men</span>' +
        (march
          ? ' <span class="hint">next stop ' + esc(G.provinces[o.to].name) + ', arrives in ' + turnsText(march.left) + '</span>'
          : '') +
        '</span><button data-act="unorder" data-from="' +
        o.from +
        '" data-to="' +
        o.to +
        '"' +
        (o.march != null ? ' data-march="' + o.march + '"' : '') +
        ' aria-label="Cancel order from ' +
        esc(G.provinces[o.from].name) +
        '">Cancel</button></li>';
    });
    h += '</ul>';
    if (groups[key].length > 1 || !mine)
      h +=
        '<div class="total"><span>Total</span><span class="num">' +
        pv.men +
        ' men' +
        (mine ? '' : ' · strength ' + Math.round(pv.strength) + ' vs ' + Math.round(pv.defence)) +
        '</span></div>';
    if (!mine)
      h +=
        '<div class="hint">' +
        paint('Held by ' + E.fname(G, t.owner) + ' with ' + menText(t.men)) +
        qm(
          'The chance assumes the garrison stays as it is.' +
            (t.owner === R ? ' Other powers may attack it at the same time.' : ' They may recruit or move men before the battle.'),
        ) +
        '</div>';
    h += '</div>';
  });
  return h;
}

export function command() {
  var G = S.G,
    me = G.player,
    F = G.factions[me];
  if (!F.alive)
    return (
      '<p>' +
      (F.fell
        ? esc(F.leader) +
          ' fell at ' +
          esc(G.provinces[F.fell.at].name) +
          (F.fell.left === 0
            ? '. You had no other lands, and your realm is no more.'
            : F.fell.here
              ? ', your last province. It rose in revolt, and your realm is no more.'
              : F.fell.left === 1
                ? ', and your realm broke apart: your last province rose in revolt.'
                : ', and your realm broke apart: every province rose in revolt.')
        : 'Your realm has fallen.') +
      ' The other powers fight on; use New game under Menu to try again.</p>'
    );
  var inc = E.income(G, me),
    up = E.upkeep(G, me);
  var h = proposalsHtml();
  var os = ordersSummary(G, me);
  h +=
    '<div class="eyebrow">Orders this turn</div>' +
    (os ||
      '<p class="hint" style="margin:0">None yet' +
        qm('Pick one of your provinces, pick its army, then pick where it should go.') +
        '</p>');
  h += victoryMeter(G, me);
  var act = atWork(G, me),
    pil =
      pilgrimGold(G, me) +
      (F.held || [])
        .filter(function (c) {
          return c.type === 'tithe';
        })
        .reduce(function (n, c) {
          return n + E.cardSize(G, me, c);
        }, 0);
  if (G.cards)
    h +=
      '<div class="eyebrow">Fortune</div><div class="kv"><span>Cards in hand</span><span>' +
      (F.held || []).length +
      ' of ' +
      E.CFG.handMax +
      '</span><span>At work</span><span>' +
      act.length +
      '</span></div>';
  h += eventsBlock(G, me);
  var eff = E.efficiency(G, me),
    waste = E.hoardLoss(F.gold),
    net = inc - up - waste + pil;
  h +=
    '<div class="eyebrow">Treasury</div><div class="kv"><span>Gold</span><span>' +
    Math.floor(F.gold) +
    '</span><span>Income after tax</span><span>+' +
    inc.toFixed(0) +
    '</span>' +
    (eff < 0.995
      ? '<span>' +
        tipq('Tax on a large realm', 'Already taken off the income above.') +
        '</span><span>' +
        Math.round((1 - eff) * 100) +
        '%</span>'
      : '') +
    (pil ? '<span>Pilgrim roads and tithes</span><span>+' + pil + '</span>' : '') +
    '<span>Army upkeep</span><span>−' +
    up.toFixed(0) +
    '</span>' +
    (waste > 0 ? '<span>Waste on gold beyond ' + E.CFG.hoardFree + '</span><span>−' + waste.toFixed(0) + '</span>' : '') +
    '<span>Net per turn</span><span>' +
    (net >= 0 ? '+' : '−') +
    Math.abs(net).toFixed(0) +
    '</span></div>';
  if (waste > 0) h += '<p class="hint" style="margin:6px 0 0">Spend the gold beyond ' + E.CFG.hoardFree + ' before you end the turn.</p>';
  h +=
    '<div class="eyebrow">Unit quality</div><div class="kv"><span>Recruits</span><span>quality ' +
    F.tech +
    ' of ' +
    E.CFG.techMax +
    '</span><span>Strength per man</span><span>×' +
    E.qualityMult(F.tech).toFixed(2) +
    '</span></div>';
  if (F.tech < E.CFG.techMax)
    h +=
      '<div class="action"><button data-act="tech"' +
      (F.gold < E.techCost(F) ? ' disabled' : '') +
      '>Train better troops (' +
      E.techCost(F) +
      ' gold)</button></div>';
  return h;
}

export function victoryMeter(G, me) {
  var d = E.dominance(G, me),
    C = E.CFG,
    V = E.victoryBar(G),
    hard = G.difficulty !== 'easy';
  var pc = function (v) {
    return Math.round(v * 100);
  };
  // One bar for the share of Europe’s income (0 to the victory line), one for the lead over the next earner.
  function bar(value, max, met, parts) {
    return (
      '<div class="gauge' + (met ? ' met' : '') + '"><i style="width:' + Math.min(100, (value / max) * 100) + '%"></i>' + parts + '</div>'
    );
  }
  function tick(v, max, text, cls) {
    var x = Math.min(100, (v / max) * 100);
    return (
      '<b class="tk" style="left:' + x + '%"></b><span class="lb' + (cls ? ' ' + cls : '') + '" style="left:' + x + '%">' + text + '</span>'
    );
  }
  var h =
    '<div class="eyebrow">Road to victory · ' +
    diffName(G) +
    qm((hard ? 'Pressure on the leader builds across the shaded band. ' : '') + 'Fill both bars to claim an early victory.') +
    '</div>';
  if (hard) {
    // Pressure on the leader in plain words.
    var pr = E.alarm(G),
      heg = G.hegemon,
      line;
    var n = Math.round(pr * 50) + '%' + (pr >= 2 ? ', full force' : '');
    if (heg === me)
      line =
        '<b>Pressure on you: ' +
        n +
        '.</b>' +
        qm(
          pr >= 1 ? 'You are Europe’s hegemon: expect coalition wars and no easy peace.' : 'The other courts are growing wary and arming.',
        );
    else if (heg)
      line =
        '<b>Pressure on ' +
        esc(G.factions[heg].name) +
        ': ' +
        n +
        '.</b>' +
        qm(pr >= 1 ? 'They are Europe’s hegemon and the courts are turning on them.' : 'The courts are growing wary of them.');
    else
      line =
        '<b>No pressure on you.</b>' +
        qm(
          'It starts once you hold ' +
            pc(C.balanceLow) +
            '% of Europe’s income' +
            gateWords(C, ' and earn more than any other court.', ' and lead the next earner by N×.'),
        );
    h += '<p class="hint" style="margin:0 0 8px">' + line + '</p>';
  }
  var shareParts = hard
    ? '<span class="band" style="left:' +
      pc(C.balanceLow / V.share) +
      '%;width:' +
      pc((C.balanceHigh - C.balanceLow) / V.share) +
      '%"></span>' +
      tick(C.balanceLow, V.share, pc(C.balanceLow) + '%') +
      tick(C.balanceShare, V.share, 'hegemon ' + pc(C.balanceShare) + '%', 'up') +
      tick(C.balanceHigh, V.share, pc(C.balanceHigh) + '%')
    : '';
  shareParts += tick(V.share, V.share, 'victory ' + pc(V.share) + '%', 'end');
  h +=
    '<div class="kv"><span>Share of Europe’s income</span><span>' +
    pc(d.share) +
    '%</span></div>' +
    bar(d.share, V.share, d.share >= V.share, shareParts);
  var ratioParts =
    (hard ? tick(C.balanceRatio, V.ratio, gateWords(C, 'pressure', 'pressure N×'), 'up') : '') +
    tick(V.ratio, V.ratio, 'victory ' + V.ratio + '×', 'end');
  h +=
    '<div class="kv"><span>Lead over ' +
    (d.rival ? esc(G.factions[d.rival].name) : 'the next earner') +
    '</span><span>' +
    Math.min(d.ratio, 9.99).toFixed(2) +
    '×</span></div>' +
    bar(d.ratio, V.ratio, d.ratio >= V.ratio, ratioParts);
  if (d.met) h += '<div class="action"><button class="primary" data-act="claim">Claim victory</button></div>';
  return h;
}
