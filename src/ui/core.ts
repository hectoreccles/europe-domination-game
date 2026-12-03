// @ts-nocheck: typed as each part moves to Preact
// The engine, the data, and the page state every part of the UI shares.
import EDATA from '../data/index.ts';
import EENGINE from '../engine/index.ts';

export const E = EENGINE,
  D = EDATA,
  R = E.REBELS;
export const $ = function (id) {
  return document.getElementById(id);
};
export const S = {
  G: null,
  running: true,
  timer: null,
  tab: 'standings',
  sel: null,
  moveFrom: null,
  moveTo: null,
  moveMen: 0,
  msg: '',
  report: null,
  dialog: null,
  logSeen: 0,
  hoverF: null,
  chron: 'major',
  replay: null,
  lastTurn: null,
  logMark: null,
};
export const NS = 'http://www.w3.org/2000/svg',
  VERSION = 37;
