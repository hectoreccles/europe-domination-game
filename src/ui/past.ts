// @ts-nocheck: typed as each part moves to Preact
// Past games: one record per finished game, kept in this browser (edf-past).
import { h, render } from 'preact';
import { $, E } from './core.ts';
import { PastGames } from './dialogs/Past.tsx';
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
export function openPast() {
  showPast();
  var d = $('past');
  if (d.showModal) d.showModal();
  else d.setAttribute('open', '');
  SFX.tick();
}
/** Draws the list of past games into the open dialog. */
export function showPast() {
  render(h(PastGames, {}), $('pastBody'));
}
