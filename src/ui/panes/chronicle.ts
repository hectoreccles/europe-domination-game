// @ts-nocheck: typed as each part moves to Preact
// The Chronicle tab, and the list of a turn as it is played back.
import { S } from '../core.ts';
import { esc, fchip, paint, year } from '../format.ts';
import { itemText, OPENING } from '../replay.ts';

// A card another court drew: shown only as badges in the Cards tab, never in the Chronicle or the news.
export function otherCard(G, l) {
  return l.type === 'card' && l.who[0] !== G.player;
}
export const MAJOR = { event: 1, event2: 1, war: 1, coalition: 1, alliance: 1, betrayal: 1, peace: 1, fall: 1, victory: 1 };
export function chronicle() {
  var G = S.G,
    me = G.player,
    rp = S.replay,
    LT = S.lastTurn;
  if (rp)
    return (
      '<div class="rphead"><span><b>Turn ' +
      rp.t0 +
      '</b> · AD ' +
      year(rp.t0) +
      '</span><span class="hint num">' +
      Math.min(rp.i + 1, rp.items.length) +
      ' of ' +
      rp.items.length +
      '</span>' +
      (rp.wait ? '<span class="hint">Waiting for your answer</span>' : '<button data-act="skip">Skip</button>') +
      '</div>' +
      (rp.i < 0
        ? '<p class="hint" style="margin:0 0 8px">' + OPENING + '</p>'
        : replayList(rp.items, Math.min(rp.i, rp.items.length - 1), true))
    );
  if (S.chron === 'turn' && !LT) S.chron = 'major';
  var h =
    '<div class="filters"><label><input type="radio" name="cf" value="major"' +
    (S.chron === 'major' ? ' checked' : '') +
    '> Diplomacy</label>' +
    '<label><input type="radio" name="cf" value="all"' +
    (S.chron === 'all' ? ' checked' : '') +
    '> Everything</label>' +
    (me ? '<label><input type="radio" name="cf" value="me"' + (S.chron === 'me' ? ' checked' : '') + '> Involving you</label>' : '') +
    (LT ? '<label><input type="radio" name="cf" value="turn"' + (S.chron === 'turn' ? ' checked' : '') + '> Last turn</label>' : '') +
    '</div>';
  if (S.chron === 'turn')
    return (
      h +
      '<p class="hint" style="margin:0 0 8px">Turn ' +
      LT.turn +
      ', in the order it was played.</p>' +
      replayList(LT.items, LT.items.length - 1, false)
    );
  h += '<ul class="chron">';
  var items = [];
  for (var i = G.log.length - 1; i >= 0 && items.length < 250; i--) {
    var l = G.log[i];
    if (otherCard(G, l)) continue;
    if (S.chron === 'major' && !MAJOR[l.type]) continue;
    if (S.chron === 'me' && l.who.indexOf(me) < 0) continue;
    if (S.chron === 'all' && l.type === 'tech') continue;
    items.push(l);
  }
  if (!items.length) h += '<li><span class="t"></span><span class="hint">Nothing yet.</span></li>';
  items.forEach(function (l) {
    h += '<li class="k-' + l.type + '"><span class="t">T' + l.turn + '</span><span>' + paint(l.text) + '</span></li>';
  });
  return h + '</ul>';
}
// One turn as it was played back: power by power, each with what it did and the battles it started.
export function replayList(items, upto, live) {
  var G = S.G,
    me = G.player,
    h = '<ul class="chron rp">',
    grp;
  for (var k = 0; k <= upto; k++) {
    var it = items[k],
      who = it.r ? it.r.who : it.l.who,
      type = it.r ? it.r.type : it.l.type;
    if (!k || it.f !== grp) {
      grp = it.f;
      h += '<li class="grp">' + (grp ? fchip(grp) + esc(G.factions[grp].name) : 'After the battles') + '</li>';
    }
    h +=
      '<li class="k-' +
      type +
      (me && who.indexOf(me) >= 0 ? ' me' : '') +
      (live && k === upto ? ' now' : '') +
      '">' +
      paint(itemText(it)) +
      '</li>';
  }
  return h + '</ul>';
}
