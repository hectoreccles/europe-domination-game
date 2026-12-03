// @ts-nocheck: typed as each part moves to Preact
// Events: the ones under way, the choice of pope, and the dialog when they begin.
import { $, E, S } from './core.ts';
import { esc, paint, qm } from './format.ts';
import { renderAll } from './frame.ts';
import { leaderOf } from './recruit.ts';
import { gameLabel, writeSave } from './saves.ts';

export function eventLabel(ev) {
  return E.EVENT_NAMES[ev.type] + (ev.region ? ' in ' + E.REGION_NAMES[ev.region] : '');
}
// The Command tab's events: the one announced and those under way.
export function eventsBlock(G, me) {
  var st = E.eventStatus(G),
    rows = '';
  if (st.warn) {
    var n = st.warn.at - G.turn,
      t = st.warn.targets && st.warn.targets[me];
    rows +=
      '<li><b>' +
      esc(eventLabel(st.warn)) +
      '</b> <span class="hint">' +
      (n <= 1 ? 'next turn' : 'in ' + n + ' turns') +
      '</span>' +
      (st.warn.type === 'unrest'
        ? '<small>' +
          (t != null && G.provinces[t].owner === me
            ? esc(G.provinces[t].name) + ' will rise in revolt unless ' + esc(leaderOf(G, me)) + ' is there when it comes.'
            : 'Your realm is too small to be troubled.') +
          '</small>'
        : '') +
      (st.warn.type === 'plague'
        ? '<small>Breaks out in ' +
          esc(G.provinces[st.warn.p].name) +
          qm('It then spreads to neighbouring provinces that hold troops. Empty provinces stop it.') +
          '</small>'
        : '') +
      (st.warn.type === 'vikings' || st.warn.type === 'pirates'
        ? '<small>' +
          (st.warn.type === 'vikings' ? 'Atlantic and Baltic' : 'Mediterranean') +
          ' coasts' +
          qm('One landing a turn for ' + E.CFG.raidTurns + ' turns, never on a capital or where a leader stands.') +
          '</small>'
        : '') +
      (st.warn.type === 'schism' ? popeChoice(G, me, st.warn) : '') +
      (st.warn.type === 'harvest'
        ? qm(
            'For ' +
              E.CFG.harvestTurns +
              ' turns its provinces will pay ' +
              Math.round(E.CFG.harvestCut * 100) +
              '% less and their garrisons will lose ' +
              Math.round(E.CFG.harvestLoss * 100) +
              '% a turn.',
          )
        : '') +
      '</li>';
  }
  st.active.forEach(function (a) {
    var left = a.end - G.turn,
      lt = left + (left === 1 ? ' turn' : ' turns') + ' left';
    if (a.type === 'plague') {
      var sick = G.provinces.filter(function (p) {
          return p.plague > 0;
        }),
        mine = sick.filter(function (p) {
          return p.owner === me;
        });
      rows +=
        '<li><b>Plague</b> <span class="hint">' +
        sick.length +
        ' ' +
        (sick.length === 1 ? 'province' : 'provinces') +
        ' sick</span><small>' +
        (mine.length
          ? 'Yours: ' +
            mine
              .map(function (p) {
                return esc(p.name);
              })
              .join(', ') +
            '. '
          : '') +
        (G.turn < a.start + E.CFG.plagueSpread
          ? 'Still spreading' +
            qm(
              'It spreads to neighbouring provinces with troops: empty a border province to stop it. Sick provinces are ringed on the map.',
            )
          : 'No longer spreading') +
        '</small></li>';
    }
    if (a.type === 'schism')
      rows +=
        '<li><b>Papal schism</b> <span class="hint">' +
        lt +
        '</span><small>' +
        (a.sides && a.sides[me] ? 'You back the pope in ' + E.POPES[a.sides[me]] + '.' : '') +
        qm('Wars fought over the schism end when it heals.') +
        '</small></li>';
    if (a.type === 'vikings' || a.type === 'pirates')
      rows +=
        '<li><b>' +
        esc(E.EVENT_NAMES[a.type]) +
        '</b> <span class="hint">' +
        lt +
        '</span><small>' +
        (a.type === 'vikings' ? 'Atlantic and Baltic' : 'Mediterranean') +
        ' coasts, one landing a turn</small></li>';
    if (a.type !== 'harvest') return;
    rows +=
      '<li><b>' +
      esc(eventLabel(a)) +
      '</b> <span class="hint">' +
      left +
      (left === 1 ? ' turn' : ' turns') +
      ' left</span>' +
      qm(
        'Its provinces pay ' +
          Math.round(E.CFG.harvestCut * 100) +
          '% less and their garrisons lose ' +
          Math.round(E.CFG.harvestLoss * 100) +
          '% a turn.',
      ) +
      '</li>';
  });
  return rows ? '<div class="eyebrow">Events</div><ul class="evlist">' + rows + '</ul>' : '';
}
// The player's choice of pope, while a schism is announced.
export function popeChoice(G, me, w) {
  if (!w.sides || w.sides[me] == null) return '<small>Only the Catholic courts take sides; you stay out of it.</small>';
  return (
    '<small>' +
    (w.chosen ? 'You back the pope in ' + E.POPES[w.sides[me]] + '.' : 'Choose a pope, or your court backs ' + E.POPES[w.sides[me]] + '.') +
    qm('Courts on the other side will like you less, and some may go to war with you over it.') +
    '</small>' +
    '<div class="action" style="margin-top:6px">' +
    Object.keys(E.POPES)
      .map(function (k) {
        return (
          '<button data-act="pope" data-side="' +
          k +
          '"' +
          (w.sides[me] === k ? ' class="primary"' : '') +
          '>Back ' +
          E.POPES[k] +
          ' (' +
          (Object.keys(w.sides)
            .filter(function (f) {
              return f !== me && w.sides[f] === k;
            })
            .map(function (f) {
              return esc(E.fname(G, f).replace(/^The /, ''));
            })
            .join(', ') || 'alone') +
          ')</button>'
        );
      })
      .join('') +
    '</div>'
  );
}
// The events that began or were announced this turn, shown in a dialog once the turn is over.
export function showEvents(G, me) {
  var i0 = S.logMark && S.logMark !== 'start' ? G.log.indexOf(S.logMark) + 1 : 0;
  var ls = G.log.slice(Math.max(0, i0)).filter(function (l) {
    return l.turn === G.turn && (l.type === 'event' || (l.type === 'event2' && l.who.indexOf(me) >= 0));
  });
  if (!ls.length || G.winner) return false;
  var mine = ls.filter(function (l) {
      return !l.who.length || l.who.length > 1 || l.who[0] === me;
    }),
    others = ls.length - mine.length;
  var stw = E.eventStatus(G).warn,
    warn = !!stw && stw.at - G.turn >= E.CFG.eventWarn && ls.length === 1;
  $('cardwinTitle').textContent = warn ? 'News from abroad' : 'An event';
  var h =
    '<div class="evcard">' +
    mine
      .map(function (l) {
        return '<p' + (l.who.length === 1 && l.who[0] === me ? ' class="me"' : '') + '>' + paint(l.text) + '</p>';
      })
      .join('') +
    (function () {
      var w = E.eventStatus(G).warn,
        t = w && w.type === 'unrest' && w.targets ? w.targets[me] : null;
      return warn && t != null && G.provinces[t].owner === me
        ? '<p class="me">Yours is ' +
            esc(G.provinces[t].name) +
            '. Move ' +
            esc(leaderOf(G, me)) +
            ' there to keep it loyal; otherwise its garrison falls back to a neighbouring province.</p>'
        : '';
    })() +
    (others
      ? '<p class="hint">' + others + (others === 1 ? ' other realm was' : ' other realms were') + ' hit too: see the Chronicle.</p>'
      : '') +
    '</div>';
  if (warn && stw.type === 'schism' && stw.sides && stw.sides[me] != null) h += '<div class="evcard">' + popeChoice(G, me, stw) + '</div>';
  $('cardwinBody').innerHTML =
    h +
    '<div class="action" style="justify-content:center;margin-top:14px"><button class="primary" id="cardwinOk">Understood</button></div>';
  $('cardwinOk').onclick = function () {
    $('cardwin').close();
  };
  $('cardwinBody')
    .querySelectorAll('[data-act=pope]')
    .forEach(function (b) {
      b.onclick = function () {
        E.chooseSide(G, b.getAttribute('data-side'));
        writeSave('auto', gameLabel(G));
        $('cardwin').close();
        renderAll();
      };
    });
  var d = $('cardwin');
  if (d.open) d.close();
  if (d.showModal) d.showModal();
  else d.setAttribute('open', '');
  return true;
}
