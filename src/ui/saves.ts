// Saved games in localStorage (edf-saves, edf-save-*), and picking a live game up again.
import type { GameState } from '../engine/types.ts';
import { $, E, S } from './core.ts';
import { year } from './format.ts';
import { renderAll } from './frame.ts';
import { resetUi, stop } from './turn.ts';

export const SAVE_INDEX = 'edf-saves',
  SAVE_KEY = 'edf-save-';
/** One entry of the list of saves (edf-saves); the game itself is under edf-save-<id>. */
export interface SaveEntry {
  id: string;
  label: string;
  lv?: number;
  turn: number;
  player: string | null;
  at: number;
}
export function saveIndex(): SaveEntry[] | null {
  try {
    return JSON.parse(localStorage.getItem(SAVE_INDEX) || '[]').map(function (x: SaveEntry) {
      return renamed(x, 'label');
    });
  } catch (_e) {
    return null;
  }
}
export function writeSave(id: string, label: string) {
  const G = S.G;
  try {
    let list = saveIndex() || [];
    localStorage.setItem(SAVE_KEY + id, E.serialize(G));
    list = list.filter(function (x) {
      return x.id !== id;
    });
    list.unshift({ id: id, label: label, lv: 2, turn: G.turn, player: G.player, at: Date.now() });
    // Keep the autosave plus the 8 newest manual saves.
    const manual = list.filter(function (x) {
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
  } catch (_e) {
    return false;
  }
}
export const DIFF_NAME: Record<string, string> = {
  easy: 'Easy',
  medium: 'Medium',
  hard: 'Hard',
  veryhard: 'Very Hard',
  extreme: 'Extremely Hard',
  outrageous: 'Outrageous',
  absurd: 'Absurd',
};
export function diffName(G: GameState) {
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
export function styleName(G: GameState) {
  return STYLE_NAME[G.style] || 'Feudal';
}
// The level as Past games and the saves name it: the difficulty, and the play style unless it is Feudal.
export function modeName(G: GameState) {
  return diffName(G) + (G.style && G.style !== 'feudal' ? ' · ' + styleName(G) : '');
}
// Saves and records from before version 40 (no lv: 2) carry the level names of the time: Fair, Hard and Very hard.
export const OLD_ID: Record<string, string> = { fair: 'easy', hard: 'medium', veryhard: 'hard' },
  OLD_MODE: Record<string, string> = { Fair: 'Easy', Hard: 'Medium', 'Very hard': 'Hard' };
export function renamed<T extends { lv?: number }>(x: T, key: keyof T & string): T {
  if (x && x.lv !== 2) {
    (x as Record<string, unknown>)[key] = String(x[key]).replace(/Very hard|Hard|Fair/, function (m) {
      return OLD_MODE[m]!;
    });
    x.lv = 2;
  }
  return x;
}
export function gameLabel(G: GameState) {
  return (
    (G.player ? G.factions[G.player]!.name + ' (' + modeName(G) + ')' : 'Computer game') + ' · turn ' + G.turn + ' · AD ' + year(G.turn)
  );
}
export function loadSave(id: string) {
  try {
    const str = localStorage.getItem(SAVE_KEY + id);
    if (!str) return false;
    stop();
    S.G = E.deserialize(str);
  } catch (_e) {
    return false;
  }
  const who = S.G.player || '';
  ($('who') as HTMLSelectElement).value = who;
  ($('diff') as HTMLSelectElement).value = S.G.difficulty || 'medium';
  ($('style') as HTMLSelectElement).value = S.G.style || 'feudal';
  resetUi(who);
  return true;
}
// A game of yours still in play: the one the page picks up again after a reload.
export function live(G: GameState | null) {
  return !!(G && G.player && !G.winner && !G.surrendered && G.factions[G.player]!.alive);
}
// The browser may reload the page after sleep, or when a new version is published: your game carries on where you left it.
export function resumeAuto() {
  try {
    const str = localStorage.getItem(SAVE_KEY + 'auto');
    if (!str || !live(E.deserialize(str))) return false;
  } catch (_e) {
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
export function deleteSave(id: string) {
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
  } catch (_e) {}
}
