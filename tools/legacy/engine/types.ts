// The shape of a game. Everything here is plain JSON (apart from `rand`, `cfg` and `byId`, which
// serialize() leaves out and deserialize() rebuilds), so a saved game is just this object.
// Fields marked optional appear only once the feature that sets them has run.
import type { CFG } from './config.ts';

/** A court's id (`'english'`, `'hre'`…) or `'rebels'`. */
export type FactionId = string;
/** A troop kind: `peas`, `spear`, `bow`, `maa`, `lcav`, `harch`, `cav`, or `lead` for a ruler in the field. */
export type Kind = string;
/** A tally of men by kind. */
export type Army = Record<Kind, number>;
/** Shares of each kind in a recruiting mix (they need not sum to 1). */
export type Mix = Record<Kind, number>;
/** Province index into G.provinces. */
export type ProvIndex = number;

export type Difficulty = 'easy' | 'medium' | 'hard' | 'veryhard' | 'extreme' | 'outrageous' | 'absurd';
export type GameStyle = 'feudal' | 'cunning' | 'varied' | 'vigilant';

/** [id, name, longitude, latitude, wealth] */
export type ProvinceRow = [string, string, number, number, number];
/** [id, name, colour, personality] */
export type FactionRow = [FactionId, string, string, Personality];
/** [rating, description, strong bot's win %, decent bot's win %] */
export type Rating = [string, string, number, number];

/** The static map and courts a game starts from (src/data). */
export interface GameData {
  provinces: ProvinceRow[];
  /** Land borders as 'a-b' pairs of province ids. */
  land: string[];
  /** Sea crossings as 'a-b' pairs of province ids. */
  sea: string[];
  factions: FactionRow[];
  /** Each court's starting provinces; the first holds its ruler. */
  start: Record<FactionId, string[]>;
  /** [a, b, starting relation] */
  relations: [FactionId, FactionId, number][];
  ratings?: Record<FactionId, Rating>;
  leaders?: Record<FactionId, string>;
}

export interface Personality {
  aggression: number;
  growth: number;
  tech: number;
  caution: number;
  loyalty: number;
  startMen?: number;
  startTech?: number;
  mix?: Mix;
  horseArchers?: boolean;
  [k: string]: unknown;
}

export interface Province {
  i: ProvIndex;
  id: string;
  name: string;
  /** Longitude / latitude of the seat. */
  x: number;
  y: number;
  wealth: number;
  /** Economy level, 1..CFG.levelMax. */
  level: number;
  owner: FactionId;
  /** Total men in the garrison (kept in step with u by syncMen). */
  men: number;
  u: Army;
  /** Troop quality of the garrison. */
  q: number;
  /** Men who arrived this turn, by faction, and cannot move again yet. */
  fresh: Record<string, number>;
  adj: ProvIndex[];
  /** Neighbours reached by sea. */
  sea: Record<ProvIndex, boolean>;
  unrest?: number;
  famine?: number;
  /** Turns of plague left, and the outbreak it came from. */
  plague?: number;
  plagueId?: number;
  prev?: FactionId;
  prevTurn?: number;
  [k: string]: unknown;
}

/**
 * A fortune card. Which of the payload fields (k, p, f, amt, left) a card carries depends on its
 * type; the engine always checks `type` before reading them, so they are typed as present.
 */
export interface Card {
  id: number;
  type: string;
  rarity: string;
  turn: number;
  /** Merge level. */
  lv?: number;
  /** Troop kind, for kind-specific cards. */
  k: Kind;
  /** Province, for land cards. */
  p: ProvIndex;
  /** Another court, for alliance or truce cards. */
  f: FactionId;
  amt: number;
  /** Turns left, for timed cards. */
  left: number;
  played?: number;
  won?: string;
  text?: string;
  [k: string]: unknown;
}

export interface Faction {
  id: FactionId;
  name: string;
  color: string;
  pers: Personality;
  gold: number;
  /** Troop quality level. */
  tech: number;
  alive: boolean;
  isPlayer: boolean;
  external?: boolean;
  captured: number;
  lost: number;
  battlesWon: number;
  battlesLost: number;
  peakSize: number;
  peakShare?: number;
  hegTurns?: number;
  lastGain: Record<FactionId, number>;
  lastLoss: Record<FactionId, number>;
  /** The ruler's name, when leaders are on. */
  leader?: string;
  capital?: ProvIndex;
  /** Computer play style for this court. */
  style?: string | null;
  /** Trained weights read by gene(); never saved. */
  brain?: Record<string, number>;
  /** Computer upgrades switched on for this court (see aiv). */
  aiv?: Record<string, number>;
  /** Fortune cards waiting to be played. */
  held?: Card[];
  /** Cards at work. */
  hand?: Card[];
  cards?: number;
  boost?: Record<string, number>;
  /** Better troops played for good (permanent kind boosts). */
  perm?: Record<string, number>;
  cheap?: Record<Kind, number>;
  guard?: number;
  charter?: number;
  waste?: number;
  intent?: { o: FactionId; since: number; coalition?: boolean } | null;
  asked?: Record<string, number>;
  fell?: { turn: number; at: ProvIndex; by: FactionId; left: number; here?: boolean };
  escapes?: number;
  lastPlan?: number;
  focus?: number | null;
  stage?: number;
  [k: string]: unknown;
}

/** An attack ordered this turn. */
export interface Order {
  f: FactionId;
  from: ProvIndex;
  to: ProvIndex;
  u: Army;
  men: number;
  /** The march this order is a step of. */
  march?: number;
  [k: string]: unknown;
}

/** An army on the road to a province more than one step away. */
export interface March {
  id: number;
  f: FactionId;
  at: ProvIndex;
  to: ProvIndex;
  u: Army;
  men: number;
  /** Steps left. */
  left: number;
  [k: string]: unknown;
}

export interface LogEntry {
  turn: number;
  type: string;
  text: string;
  who: FactionId[];
  /** Absent on some entries: they are saved as logged. */
  where?: ProvIndex | null;
}

export interface Report {
  type: string;
  who: FactionId[];
  where: ProvIndex;
  text: string;
  lines?: string[];
  winner?: FactionId | null;
  loser?: FactionId | null;
  armies?: ReportArmy[];
  before?: { owner: FactionId; men: number };
  after?: { owner: FactionId; men: number; u?: Army };
  [k: string]: unknown;
}

/** One army in a battle report. */
export interface ReportArmy {
  f: FactionId;
  to: ProvIndex;
  /** Men as it set out, the army it set out with, and the men left after the battle. */
  men: number;
  u: Army;
  left: number;
  from: { p: ProvIndex; u: Army; men: number }[];
  arrived?: number;
  arrivedU?: Army;
  leftU?: Army;
  /** Its chance of winning. */
  chance?: number;
  /** Where it went home to, when it turned back. */
  back?: { p: ProvIndex; men: number } | null;
}

export interface HistoryEntry {
  turn: number;
  sizes: Record<FactionId, number>;
  strength: Record<FactionId, number>;
  gold: Record<FactionId, number>;
  topShare: number;
  topEarner?: FactionId;
  topRatio?: number;
  hegemon: FactionId | null;
  alarm: number;
}

/** An event under way (G.events.active). */
export interface GameEvent {
  type: string;
  start: number;
  end: number;
  /** Harvest: which half of Europe. */
  region?: string;
  /** Plague: its number, so a province is not infected twice by the same outbreak. */
  id?: number;
  /** Raids: turns left. */
  left?: number;
  /** Schism: each court's pope. */
  sides?: Record<FactionId, string>;
  /** Schism: the wars it started, as [a, b] pairs. */
  wars?: [FactionId, FactionId][];
}

/** The next event, announced ahead (G.events.warn). */
export interface EventWarning {
  type: string;
  /** The turn it begins. */
  at: number;
  region?: string;
  /** Plague: where it breaks out. */
  p?: ProvIndex;
  /** Unrest: the province each court will lose (saves from before v41). */
  targets?: Record<FactionId, ProvIndex>;
  /** Unrest: the provinces each court will lose. */
  lose?: Record<FactionId, ProvIndex[]>;
  /** Schism: each court's pope. */
  sides?: Record<FactionId, string>;
  /** Schism: the player has chosen a side. */
  chosen?: boolean;
}

export interface Events {
  /** The turn the next event is announced. */
  next: number;
  warn: EventWarning | null;
  last: string | null;
  active: GameEvent[];
}

/** A turn paused at battles where the player chooses to stand or fall back. */
export interface Pending {
  targets: ProvIndex[];
  armies: Record<ProvIndex, Attacker[]>;
  lastTaker: Record<FactionId, FactionId>;
  decisions: Record<ProvIndex, ProvIndex>;
  queue: ProvIndex[];
  todo: ProvIndex[];
  [k: string]: unknown;
}

export interface Proposal {
  type: string;
  from: FactionId;
  to?: FactionId;
  turn: number;
  why?: string;
  against?: FactionId;
}

export interface GameOptions {
  seed?: number;
  player?: FactionId | null;
  difficulty?: Difficulty | 'cunning';
  style?: GameStyle;
  manual?: boolean;
  cards?: boolean;
  cardsAll?: boolean;
  events?: boolean;
  leaders?: boolean;
}

export interface GameState {
  seed: number;
  /** The PRNG state; every random draw advances it. */
  rs: number;
  turn: number;
  /** Not saved. */
  rand: () => number;
  /** Not saved: the live CFG. */
  cfg: typeof CFG;
  /** Not saved: provinces by id. */
  byId: Record<string, Province>;
  orders: Order[];
  reports: Report[];
  provinces: Province[];
  factions: Record<FactionId, Faction>;
  /** Court ids in turn order. */
  order: FactionId[];
  /** Current relations, -100..100, by [a][b]. */
  rel: Record<FactionId, Record<FactionId, number>>;
  /** Starting relations. */
  base: Record<FactionId, Record<FactionId, number>>;
  /** Keyed by pairKey(a, b). */
  wars: Record<string, { since: number; aggressor: FactionId }>;
  alliances: Record<string, { since: number }>;
  /** Turn each truce ends, by pairKey(a, b). */
  truces: Record<string, number>;
  log: LogEntry[];
  history: HistoryEntry[];
  winner: FactionId | null;
  player: FactionId | null;
  difficulty: Difficulty;
  levels: number;
  style: GameStyle;
  proposals: Proposal[];
  marches: March[];
  marchSeq: number;
  manual: boolean;
  pending: Pending | null;
  cards: { all: boolean } | null;
  offer: Card[] | null;
  offerWhere?: ProvIndex | null;
  offerQueue?: { cards: Card[]; where: ProvIndex | null }[];
  /** Card choices earned in this turn's battles, dealt once the battles are over. */
  cardDue: { f: FactionId; foe: FactionId; where: ProvIndex | null }[];
  cardSeq?: number;
  eventSeq?: number;
  events?: Events;
  leaders?: boolean;
  alarm?: number;
  hegemon?: FactionId | null;
  threat?: Record<FactionId, number>;
  /** The map as it stood when orders were given, and mid-turn. */
  was?: { men: number[]; owner: FactionId[] };
  mid?: { men: number[]; owner: FactionId[] };
  /** The computer player the lookahead is planning for. */
  planner?: FactionId;
  /** True on the lookahead's copies of the state (see cloneState). */
  clone?: boolean;
  /** Sim mode (see sim.ts): a copy for the AI's search, which keeps no log or battle reports. */
  sim?: boolean;
  /** Per-turn caches of the balance of power (see power.ts and victory.ts). */
  _rise?: { turn: number; h: FactionId | null; a: number };
  _nbr?: { turn: number } & Record<FactionId, { h: FactionId | null; a: number }>;
  _loc?: { turn: number; rs: Record<FactionId, number> };
  _bal?: { turn: number } & Record<FactionId, FactionId | null>;
  /** Set by the page: the turn each court last refused the player's offer of peace (one answer a turn). */
  peaceAsked?: Record<FactionId, number>;
  /** Won by claiming an early victory rather than by conquering everything. */
  earlyWin?: boolean;
  /** Set by the page: the turn the player surrendered. */
  surrendered?: number;
  /** Set by the page: the player chose to play on past an early victory. */
  victoryDeclined?: boolean;
  /** Set by the page: the game is in Past games. */
  recorded?: boolean;
  [k: string]: unknown;
}

/** One court's army attacking a province this turn, gathered from its orders (see resolveOrders). */
export interface Attacker {
  f: FactionId;
  to: ProvIndex;
  u: Army;
  men: number;
  /** Average troop quality, and the men x quality sum it comes from. */
  q: number;
  qm: number;
  /** The provinces it came from, with what each sent. */
  from: { p: ProvIndex; u: Army; men: number }[];
  /** Men and army as the turn began, as they arrived, and after the battle. */
  start?: number;
  startU?: Army;
  arrived?: number;
  arrivedU?: Army;
  left?: number;
  leftU?: Army;
  /** Its attack strength against the garrison. */
  vs?: number;
  /** A march between the court's own provinces, already arrived. */
  done?: boolean;
  /** The garrison itself, when it wins and holds against the remaining attackers. */
  defender?: boolean;
  chance?: number;
  back?: { p: ProvIndex; men: number } | null;
  [k: string]: unknown;
}

/** A garrison that fell back before a battle (see retreat). */
export interface Fled {
  to: ProvIndex;
  men: number;
  u: Army;
  left: number;
  lost: number;
}

/** Whether a garrison can fall back, where to, and what it costs (see retreatOption). */
export interface RetreatOption {
  can: boolean;
  /** The attackers' chance of winning. */
  p: number;
  share: number;
  outs: ProvIndex[];
  to: ProvIndex | null;
  lost: number;
  left: number;
  keptU: Army;
}
