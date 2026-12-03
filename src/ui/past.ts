// @ts-nocheck: typed as each part moves to Preact
// Past games: one record per finished game, kept in this browser (edf-past).
import { $, E } from './core.ts';
import { esc } from './format.ts';
import { modeName, renamed } from './saves.ts';
import { SFX } from './sound.ts';

// One record per finished game the player was in, newest first, kept in this browser.
export const PAST_KEY = 'edf-past';
export function pastGames() {
  try {
    return JSON.parse(localStorage.getItem(PAST_KEY) || '[]').map(function (r) {
      r = renamed(r, 'mode');
      if (r.mode === 'Cunning') r.mode = 'Hard · Cunning';
      return r;
    });
  } catch (e) {
    return [];
  }
}
export function recordResult(G) {
  var me = G.player,
    F = G.factions[me];
  G.recorded = true;
  var result = G.winner === me ? 'win' : G.surrendered ? 'surrender' : 'loss';
  var how =
    G.winner === me
      ? G.earlyWin
        ? 'Early victory'
        : 'Total conquest'
      : G.surrendered
        ? ''
        : !F.alive
          ? 'Destroyed'
          : G.factions[G.winner].name + ' won';
  var peak = 0;
  G.history.forEach(function (h) {
    peak = Math.max(peak, h.sizes[me] || 0);
  });
  var r = {
    at: Date.now(),
    mode: modeName(G),
    lv: 2,
    faction: me,
    name: F.name,
    color: F.color,
    result: result,
    how: how,
    turns: G.surrendered || G.turn,
    peak: Math.max(peak, F.peakSize || 0),
    peakShare: F.peakShare || 0,
    final: E.size(G, me),
    captured: F.captured,
    lost: F.lost,
    won: F.battlesWon,
    lostB: F.battlesLost,
    wars: G.log.filter(function (l) {
      return l.type === 'war' && l.who[0] === me;
    }).length,
    betrayals: G.log.filter(function (l) {
      return l.type === 'betrayal' && l.who[0] === me;
    }).length,
    hegTurns: F.hegTurns || 0,
  };
  try {
    var list = pastGames();
    list.unshift(r);
    localStorage.setItem(PAST_KEY, JSON.stringify(list.slice(0, 200)));
  } catch (e) {}
}
export function pastHtml() {
  var list = pastGames();
  if (!list.length)
    return '<p>No finished games yet. Every game you play to the end (a win, a loss or a surrender) is listed here. Games are kept in this browser only.</p>';
  // Hardest first, and within a level Feudal, then the other play styles.
  var LEVELS = ['Absurd', 'Outrageous', 'Extremely Hard', 'Very Hard', 'Hard', 'Medium', 'Easy'],
    STY = ['', 'Cunning', 'Vigilant', 'Varied'];
  function rank(m) {
    var a = m.split(' · ');
    return LEVELS.indexOf(a[0]) * 10 + STY.indexOf(a[1] || '');
  }
  var h = '',
    modes = list
      .map(function (r) {
        return r.mode;
      })
      .filter(function (m, i, a) {
        return a.indexOf(m) === i;
      })
      .sort(function (a, b) {
        return rank(a) - rank(b);
      });
  h += '<div class="stats">';
  h += '<div class="stat"><b>' + list.length + '</b><span class="hint">games</span></div>';
  modes.forEach(function (m) {
    var g = list.filter(function (r) {
      return r.mode === m;
    });
    if (!g.length) return;
    var w = g.filter(function (r) {
      return r.result === 'win';
    }).length;
    h +=
      '<div class="stat"><b>' +
      w +
      ' / ' +
      g.length +
      '</b><span class="hint">won on ' +
      m +
      ' (' +
      Math.round((w / g.length) * 100) +
      '%)</span></div>';
  });
  var wins = list.filter(function (r) {
    return r.result === 'win';
  });
  if (wins.length)
    h +=
      '<div class="stat"><b>' +
      Math.min.apply(
        null,
        wins.map(function (r) {
          return r.turns;
        }),
      ) +
      '</b><span class="hint">fastest win, in turns</span></div>';
  h +=
    '<div class="stat"><b>' +
    Math.max.apply(
      null,
      list.map(function (r) {
        return r.peak;
      }),
    ) +
    '</b><span class="hint">most provinces held</span></div>';
  h += '</div>';
  h +=
    '<div class="scroll"><table><tr><th>Date</th><th>Mode</th><th>Faction</th><th>Result</th><th>Turns</th><th title="Most provinces held at once">Peak provinces</th><th title="Highest share of Europe’s income">Peak income</th><th title="Provinces held at the end">Final</th><th title="Provinces taken / lost">Taken / lost</th><th title="Battles won / lost">Battles</th><th title="Wars you declared (betrayals of a truce or alliance in brackets)">Wars started</th><th title="Turns you spent as hegemon (not on Easy)">Hegemon</th></tr>';
  list.forEach(function (r) {
    var d = new Date(r.at);
    h +=
      '<tr><td>' +
      d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) +
      '</td><td>' +
      r.mode +
      '</td>' +
      '<td><span class="sw" style="background:' +
      r.color +
      '"></span>' +
      esc(r.name) +
      '</td>' +
      '<td><span class="r-' +
      r.result +
      '">' +
      (r.result === 'win' ? 'Win' : r.result === 'loss' ? 'Loss' : 'Surrender') +
      '</span> <span class="hint">' +
      esc(r.how) +
      '</span></td>' +
      '<td class="num">' +
      r.turns +
      '</td><td class="num">' +
      r.peak +
      '</td><td class="num">' +
      Math.round(r.peakShare * 100) +
      '%</td><td class="num">' +
      r.final +
      '</td>' +
      '<td class="num">' +
      r.captured +
      ' / ' +
      r.lost +
      '</td><td class="num">' +
      r.won +
      ' / ' +
      r.lostB +
      '</td>' +
      '<td class="num">' +
      r.wars +
      (r.betrayals ? ' (' + r.betrayals + ')' : '') +
      '</td><td class="num">' +
      (r.mode.indexOf('Easy') !== 0 ? r.hegTurns : '–') +
      '</td></tr>';
  });
  h +=
    '</table></div><p class="hint">Kept in this browser only, newest first (up to 200 games). Games you abandon by starting a new one are not recorded. <button data-act="clearpast">Clear history</button></p>';
  return h;
}
export function openPast() {
  $('pastBody').innerHTML = pastHtml();
  var d = $('past');
  if (d.showModal) d.showModal();
  else d.setAttribute('open', '');
  SFX.tick();
}
