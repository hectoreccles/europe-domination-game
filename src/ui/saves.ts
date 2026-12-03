// @ts-nocheck: typed as each part moves to Preact
// Saved games in localStorage (edf-saves, edf-save-*), and picking a live game up again.
import { $, E, S } from './core.ts';
import { year } from './format.ts';
import { renderAll } from './frame.ts';
import { resetUi, stop } from './turn.ts';

export const SAVE_INDEX = 'edf-saves',
  SAVE_KEY = 'edf-save-';
export function saveIndex() {
  try {
    return JSON.parse(localStorage.getItem(SAVE_INDEX) || '[]').map(function (x) {
      return renamed(x, 'label');
    });
  } catch (e) {
    return null;
  }
}
export function writeSave(id, label) {
  var G = S.G;
  try {
    var list = saveIndex() || [];
    localStorage.setItem(SAVE_KEY + id, E.serialize(G));
    list = list.filter(function (x) {
      return x.id !== id;
    });
    list.unshift({ id: id, label: label, lv: 2, turn: G.turn, player: G.player, at: Date.now() });
    // Keep the autosave plus the 8 newest manual saves.
    var manual = list.filter(function (x) {
      return x.id !== 'auto';
    });
    manual.slice(8).forEach(function (x) {
      localStorage.removeItem(SAVE_KEY + x.id);
    });
    list = list.filter(function (x) {
      return x.id === 'auto' || manual.slice(0, 8).indexOf(x) >= 0;
    });
    localStorage.setItem(SAVE_INDEX, JSON.stringify(list));
    return true;
  } catch (e) {
    return false;
  }
}
export const DIFF_NAME = {
  easy: 'Easy',
  medium: 'Medium',
  hard: 'Hard',
  veryhard: 'Very Hard',
  extreme: 'Extremely Hard',
  outrageous: 'Outrageous',
  absurd: 'Absurd',
};
export function diffName(G) {
  return DIFF_NAME[G.difficulty] || 'Medium';
}
// How the computer courts play: one style for all, or Varied, a style dealt to each court.
export const STYLE_NAME: Record<string, string> = {
  feudal: 'Feudal',
  charlemagne: 'Charlemagne',
  cunning: 'Cunning',
  vigilant: 'Vigilant',
  varied: 'Varied',
  turtle: 'Turtle',
  napoleon: 'Napoleon',
  frederick: 'Frederick',
  machiavelli: 'Machiavelli',
};
export const STYLE_TAG: Record<string, string> = {
  feudal: 'the classic court',
  charlemagne: 'a great standing army',
  cunning: 'a patient builder',
  vigilant: 'a watchful hunter',
  turtle: 'a stay-at-home',
  napoleon: 'a warmonger',
  frederick: 'a drilled army',
  machiavelli: 'an opportunist',
};
export function styleName(G) {
  return STYLE_NAME[G.style] || 'Feudal';
}
// The level as Past games and the saves name it: the difficulty, and the play style unless it is Feudal.
export function modeName(G) {
  return diffName(G) + (G.style && G.style !== 'feudal' ? ' · ' + styleName(G) : '');
}
// Saves and records from before version 40 (no lv: 2) carry the level names of the time: Fair, Hard and Very hard.
export const OLD_ID = { fair: 'easy', hard: 'medium', veryhard: 'hard' },
  OLD_MODE = { Fair: 'Easy', Hard: 'Medium', 'Very hard': 'Hard' };
export function renamed(x, key) {
  if (x && x.lv !== 2) {
    x[key] = String(x[key]).replace(/Very hard|Hard|Fair/, function (m) {
      return OLD_MODE[m];
    });
    x.lv = 2;
  }
  return x;
}
export function gameLabel(G) {
  return (
    (G.player ? G.factions[G.player].name + ' (' + modeName(G) + ')' : 'Computer game') + ' · turn ' + G.turn + ' · AD ' + year(G.turn)
  );
}
export function loadSave(id) {
  try {
    var str = localStorage.getItem(SAVE_KEY + id);
    if (!str) return false;
    stop();
    S.G = E.deserialize(str);
  } catch (e) {
    return false;
  }
  var who = S.G.player || '';
  $('who').value = who;
  $('diff').value = S.G.difficulty || 'medium';
  $('style').value = S.G.style || 'feudal';
  resetUi(who);
  return true;
}
// A game of yours still in play: the one the page picks up again after a reload.
export function live(G) {
  return !!(G && G.player && !G.winner && !G.surrendered && G.factions[G.player].alive);
}
// The browser may reload the page after sleep, or when a new version is published: your game carries on where you left it.
export function resumeAuto() {
  try {
    var str = localStorage.getItem(SAVE_KEY + 'auto');
    if (!str || !live(E.deserialize(str))) return false;
  } catch (e) {
    return false;
  }
  if (!loadSave('auto')) return false;
  S.msg = 'Your game picked up where you left it, turn ' + S.G.turn + '.';
  renderAll();
  return true;
}
export function saveOnLeave() {
  if (live(S.G)) writeSave('auto', gameLabel(S.G));
}
export function deleteSave(id) {
  try {
    localStorage.removeItem(SAVE_KEY + id);
    localStorage.setItem(
      SAVE_INDEX,
      JSON.stringify(
        (saveIndex() || []).filter(function (x) {
          return x.id !== id;
        }),
      ),
    );
  } catch (e) {}
}
