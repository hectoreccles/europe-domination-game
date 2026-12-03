// @ts-nocheck: typed as each part moves to Preact
// The Diplomacy tab and the proposals waiting for an answer.
import { E, S } from '../core.ts';
import { alliesWarn, esc, paint, sw } from '../format.ts';
import { STYLE_NAME, STYLE_TAG } from '../saves.ts';
import { relChip } from './standings.ts';

export function relColor(v) {
  var a = Math.min(1, Math.abs(v) / 100) * 0.85;
  return v < 0 ? 'rgba(200,62,50,' + a + ')' : 'rgba(52,112,196,' + a + ')';
}
export function names(G, list) {
  return list
    .map(function (f) {
      return esc(G.factions[f].name);
    })
    .join(', ');
}
export function warLine(G, f) {
  var w = E.enemies(G, f),
    a = E.allies(G, f);
  return (
    '<div class="warwith">At war with: ' +
    (w.length ? '<b>' + names(G, w) + '</b>' : 'nobody') +
    (a.length ? ' · Allied with: <em>' + names(G, a) + '</em>' : '') +
    '</div>'
  );
}
export function styleLine(G, f) {
  var st = G.factions[f].style;
  return G.style === 'varied' && st ? '<div class="warwith">Plays as ' + STYLE_NAME[st] + ', ' + STYLE_TAG[st] + '.</div>' : '';
}
export function diplomacy() {
  var G = S.G,
    me = G.player,
    h = '';
  if (me && G.factions[me].alive) {
    h += proposalsHtml();
    h +=
      '<div class="eyebrow">You</div><div class="dip"><div class="diprow"><div class="fname">' +
      sw(me) +
      esc(G.factions[me].name) +
      '</div><div></div>' +
      warLine(G, me) +
      '</div></div>';
    h += '<div class="eyebrow">Your standing with each court</div><div class="dip">';
    G.order.forEach(function (f) {
      if (f === me || !G.factions[f].alive) return;
      var r = Math.round(G.rel[f][me]),
        war = E.atWar(G, me, f),
        al = E.allied(G, me, f);
      var k = me < f ? me + '|' + f : f + '|' + me;
      var acts = '';
      // A court answers one offer of peace a turn.
      if (war)
        acts +=
          G.peaceAsked && G.peaceAsked[f] === G.turn
            ? '<button disabled title="They refused this turn. Ask again next turn.">Refused</button>'
            : '<button data-act="peace" data-f="' + f + '">Offer peace</button>';
      else {
        if (!al) acts += '<button data-act="ally" data-f="' + f + '">Propose alliance</button>';
        else acts += '<button data-act="break" data-f="' + f + '">Break alliance</button>';
        var wt = ((G.truces[k] ? 'Truce until turn ' + G.truces[k] + '; breaking it angers everyone.' : '') + alliesWarn(G, me, f)).trim();
        acts +=
          '<button class="danger" data-act="war" data-f="' + f + '"' + (wt ? ' title="' + esc(wt) + '"' : '') + '>Declare war</button>';
      }
      var left = r < 0 ? 50 + r / 2 : 50,
        width = Math.abs(r) / 2;
      h +=
        '<div class="diprow"><div class="fname"><span class="sw" style="background:' +
        G.factions[f].color +
        '"></span>' +
        esc(G.factions[f].name) +
        ' ' +
        relChip(G, me, f) +
        ' <span class="relline num">' +
        (r > 0 ? '+' : '') +
        r +
        '</span></div><div class="acts">' +
        acts +
        '</div>' +
        warLine(G, f) +
        styleLine(G, f) +
        '<div class="relbar"><i style="left:' +
        left +
        '%;width:' +
        width +
        '%;background:' +
        (r < 0 ? 'var(--war)' : 'var(--ally)') +
        '"></i></div></div>';
    });
    h += '</div>';
    if (S.msg && S.tab === 'diplomacy') h += '<div class="flashmsg">' + paint(S.msg) + '</div>';
  } else {
    h += '<div class="eyebrow">Wars and alliances</div><div class="dip">';
    G.order.forEach(function (f) {
      if (!G.factions[f].alive) return;
      h +=
        '<div class="diprow"><div class="fname">' +
        sw(f) +
        esc(G.factions[f].name) +
        '</div><div></div>' +
        warLine(G, f) +
        styleLine(G, f) +
        '</div>';
    });
    h += '</div>';
  }
  var alive = G.order.filter(function (f) {
    return G.factions[f].alive;
  });
  var ab = {
    english: 'ENG',
    french: 'FRA',
    hre: 'HRE',
    italians: 'ITA',
    spanish: 'SPA',
    danes: 'DAN',
    polish: 'POL',
    byzantines: 'BYZ',
    turks: 'TUR',
    egyptians: 'EGY',
    almohads: 'ALM',
  };
  h += '<div class="eyebrow">How each row feels about each column</div><div style="overflow-x:auto"><table class="matrix"><tr><th></th>';
  alive.forEach(function (f) {
    h += '<th class="rot"><span>' + ab[f] + '</span></th>';
  });
  h += '</tr>';
  alive.forEach(function (a) {
    h += '<tr><th style="text-align:right">' + ab[a] + '</th>';
    alive.forEach(function (b) {
      if (a === b) {
        h += '<td style="background:var(--line)"></td>';
        return;
      }
      var v = Math.round(G.rel[a][b]),
        mark = E.atWar(G, a, b) ? '⚔' : E.allied(G, a, b) ? '◆' : '';
      h +=
        '<td data-tip="' +
        esc(G.factions[a].name + ' → ' + G.factions[b].name + ': ' + v) +
        '" style="background:' +
        relColor(v) +
        ';color:' +
        (Math.abs(v) > 55 ? '#fff' : 'inherit') +
        '">' +
        (mark || '') +
        '</td>';
    });
    h += '</tr>';
  });
  h +=
    '</table></div><div class="legend"><span><span class="sw" style="display:inline-block;vertical-align:-1px;background:' +
    relColor(-90) +
    '"></span> hostile</span><span><span class="sw" style="display:inline-block;vertical-align:-1px;background:' +
    relColor(80) +
    '"></span> friendly</span><span>⚔ at war</span><span>◆ allied</span></div>';
  return h;
}

export function proposalsHtml() {
  var G = S.G,
    h = '';
  G.proposals.forEach(function (p, i) {
    var from = G.factions[p.from];
    if (!from || !from.alive) return;
    var g = p.type === 'alliance' ? (p.why ? p : E.allianceGround(G, p.from, G.player)) : null;
    var why = !g
      ? ''
      : g.why === 'enemy'
        ? ' You are both at war with ' + G.factions[g.against].name + '.'
        : g.why === 'leader'
          ? ' You both face Europe’s leader, ' + G.factions[g.against].name + '.'
          : ' You share a border.';
    var text =
      p.type === 'alliance'
        ? from.name + ' propose an alliance.' + why
        : p.type === 'peace'
          ? from.name + ' offer peace.'
          : from.name + ' call on you to join their war against ' + G.factions[p.against].name + '.';
    h +=
      '<div class="notice"><span>' +
      paint(text) +
      '</span><div class="acts"><button class="primary" data-act="accept" data-i="' +
      i +
      '">Accept</button><button data-act="decline" data-i="' +
      i +
      '">Decline</button></div></div>';
  });
  return h;
}
