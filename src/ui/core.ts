// The engine, the data, and the page state every part of the UI shares.
import EDATA from '../data/index.ts';
import EENGINE from '../engine/index.ts';
import type { Army, FactionId, GameState, LogEntry, ProvIndex, Report } from '../engine/types.ts';

export const E = EENGINE,
  D = EDATA,
  R = E.REBELS;
/** The element with this id; name its type when it is not a plain HTMLElement: $<HTMLDialogElement>('rules'). */
export const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

/** How the provinces look while the turn is played back: each as it stood before its battle, then after. */
export interface ReplayView {
  owner: FactionId[];
  men: number[];
}
/** One arrow on the map during the playback. */
export interface ReplayRoad {
  /** The army it belongs to (faction>target), for an army on the road from the start. */
  k?: string;
  f: FactionId;
  from: ProvIndex;
  to: ProvIndex;
  men: number;
  atk: boolean;
  /** On the road but not yet fought: drawn faint. */
  faint?: boolean;
  color: string;
}
/** One entry of the turn being played back: a battle report, or a line of the log. */
export interface ReplayItem {
  r?: Report;
  l?: LogEntry;
  f?: FactionId | null;
  [k: string]: unknown;
}
/** The turn being played back on the map after End turn (src/ui/replay.ts). */
export interface Replay {
  items: ReplayItem[];
  i: number;
  view: ReplayView;
  armies: Record<string, { from: { p: ProvIndex; men: number }[]; gone: boolean }>;
  road: ReplayRoad[];
  arrows: ReplayRoad[];
  ring: ProvIndex | null;
  timer: ReturnType<typeof setTimeout> | null;
  t0: number;
  speed: number;
  wait: boolean;
  settled: boolean;
}

/** The Raise troops dialog: where, which mix, how many men, or men by kind. */
export interface RecruitState {
  at: ProvIndex;
  mode: string;
  n: number;
  u: Army;
  help: boolean;
}

/** Everything the page remembers between redraws. */
export interface UiState {
  G: GameState;
  /** Watching the computer: whether turns run by themselves. */
  running: boolean;
  timer: ReturnType<typeof setInterval> | null;
  tab: string;
  /** The province whose card is open. */
  sel: ProvIndex | null;
  /** An army being drawn up: from where, to where, and what goes. */
  moveFrom: ProvIndex | null;
  moveTo: ProvIndex | null;
  moveMen: number;
  moveU?: Army;
  moveMode?: string;
  moveHelp?: boolean;
  /** A one-line message in the card or pane, such as why an order failed. */
  msg: string;
  /** The battle reports of the turn just played, shown one by one. */
  report: Report[] | null;
  /** An open card on the map: 'saves', 'surrender'… */
  dialog: string | null;
  /** How much of G.log the player has seen. */
  logSeen: number;
  /** The faction under the mouse in the standings, traced on the chart. */
  hoverF: FactionId | null;
  /** A turn has been played since the Chronicle was last open: its tab shows a dot. */
  unseenNews?: boolean;
  /** The Diplomacy tab's view: your standing with each court, or how every court feels about every other. */
  dipView?: 'courts' | 'matrix';
  /** The Chronicle's filter. */
  chron: string;
  replay: Replay | null;
  /** The turn just played, as it was played back, for the Chronicle's Last turn. */
  lastTurn: { turn: number; items: ReplayItem[] } | null;
  /** The last log entry before the turn was played ('start' when the log was empty), so the turn's own entries can be found. */
  logMark: LogEntry | 'start' | null;
  rec?: RecruitState;
  /** The fortune card picked from an offer, waiting for a place in the hand. */
  pickK?: number | null;
  /** The held card the player is about to discard. */
  discardI?: number | null;
  retreatTo?: ProvIndex | null;
  /** Provinces held before the turn, to say what was won or lost. */
  before?: number;
  /** The turn the playback starts from. */
  t0?: number;
  cards?: LogEntry[];
  /** The start screen (choosing a court over the board) or a game under way. */
  screen: 'start' | 'game';
  /** On the start screen: the court picked to play, and the one under the mouse, lit on the map. */
  startFocus: FactionId | null;
  startHover: FactionId | null;
}

export const S: UiState = {
  G: null as unknown as GameState, // set by newGame() or a save before anything is drawn
  running: false,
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
  screen: 'start',
  startFocus: null,
  startHover: null,
};
export const NS = 'http://www.w3.org/2000/svg',
  VERSION = 42;
