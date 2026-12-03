// @ts-nocheck: typed as each part moves to Preact
// The news under the map, and new wars flashed over it.
import { $, R, S } from './core.ts';
import { dots, esc, paint, sw } from './format.ts';
import { otherCard } from './panes/Chronicle.tsx';

// Every war, treaty and battle between powers in the turn just played.
export const NEWS = {
  event: 1,
  event2: 1,
  card: 1,
  war: 1,
  coalition: 1,
  betrayal: 1,
  peace: 1,
  alliance: 1,
  fall: 1,
  victory: 1,
  capture: 1,
  repulse: 1,
  clash: 1,
};
export function renderNews() {
  var G = S.G,
    me = G.player,
    el = $('news');
  var last = G.history.length > 1 ? G.history[G.history.length - 1].turn : null;
  if (last == null) {
    el.innerHTML = '<div class="head"><h2>Last turn in Europe</h2></div><p class="hint" style="margin:0">Nothing yet.</p>';
    return;
  }
  var diplo = [],
    battles = [];
  G.log.forEach(function (l) {
    if ((l.turn !== last && !((l.type === 'event' || l.type === 'event2') && l.turn === G.turn)) || !NEWS[l.type] || otherCard(G, l))
      return;
    if (l.who.indexOf(R) >= 0) return; // fights with rebels are routine
    (l.type === 'capture' || l.type === 'repulse' || l.type === 'clash' ? battles : diplo).push(l);
  });
  var items = diplo.concat(battles),
    shown = items.slice(0, 14);
  var h =
    '<div class="head"><h2>Last turn in Europe</h2><span class="hint">Turn ' +
    last +
    ' · ' +
    diplo.length +
    ' diplomatic ' +
    (diplo.length === 1 ? 'event' : 'events') +
    ', ' +
    battles.length +
    ' ' +
    (battles.length === 1 ? 'battle' : 'battles') +
    ' between powers</span></div><ul class="chron">';
  if (!items.length) h += '<li class="hint">A quiet turn: no new wars, treaties or battles between powers.</li>';
  shown.forEach(function (l) {
    h += '<li class="k-' + l.type + (me && l.who.indexOf(me) >= 0 ? ' me' : '') + '"><span>' + paint(l.text) + '</span></li>';
  });
  if (items.length > shown.length) h += '<li class="hint">…and ' + (items.length - shown.length) + ' more in the Chronicle.</li>';
  el.innerHTML = h + '</ul>';
}

// New wars flash up over the map for a few seconds, so they are not missed in the Chronicle.
export const POPS = { war: 'War declared', coalition: 'Joins the war', betrayal: 'Betrayal' };
export function popWars(G, fromTurn) {
  var me = G.player,
    box = $('pops');
  G.log.forEach(function (l) {
    if (l.turn < fromTurn || !POPS[l.type] || l.who.indexOf(R) >= 0 || (l.type === 'card' && l.who[0] !== me)) return;
    var mine = me && l.who.indexOf(me) >= 0,
      el = document.createElement('div');
    el.className = 'pop' + (mine ? ' me' : '');
    el.innerHTML = '<span class="eb">' + POPS[l.type] + l.who.map(sw).join('') + '</span>' + dots(esc(l.text));
    box.appendChild(el);
    while (box.children.length > 4) box.removeChild(box.firstChild);
    setTimeout(
      function () {
        el.classList.add('out');
        setTimeout(function () {
          el.remove();
        }, 650);
      },
      mine ? 9000 : 6000,
    );
  });
}
