// Training data: one gzipped file per game, read by Python (ai-train/src/aitrain/shards.py). Written by
// the Node tools (tools/lib/write.ts) and by the page, for games people play (src/ui/recorder.ts).
//
// File layout (before gzip): a little-endian uint32 giving the header's length in bytes, the header as
// JSON, then each array's raw bytes in the order the header lists them. The header is
//   { "version": 1, "meta": {...}, "arrays": [{ "name", "dtype", "shape", "offset", "bytes" }] }
// with offsets counted from the end of the header. dtypes are numpy names: f4, i4, i2, u1, i1.
//
// A game's samples are court-turns: what one court saw, and the plan it made. Steps of all samples are
// stored end to end, with `start` giving each sample's first step.

import { CARD_TYPES } from '../engine/cards.ts';
import { income } from '../engine/queries.ts';
import type { GameState } from '../engine/types.ts';
import { COURT_F, type encode, GLOB_F, PAIR_F, PROV_F } from './encode.ts';
import { COURTS, MASK_BYTES, N_COURT, N_PROV, type Plan, STEPS } from './plan.ts';

export type Typed = Float32Array | Int32Array | Int16Array | Uint8Array | Int8Array;
const DTYPE = (a: Typed) =>
  a instanceof Float32Array ? 'f4' : a instanceof Int32Array ? 'i4' : a instanceof Int16Array ? 'i2' : a instanceof Int8Array ? 'i1' : 'u1';

/** Named arrays with their shapes. */
export type Arrays = Record<string, { data: Typed; shape: number[] }>;

/** A shard's bytes before gzip: named arrays (with their shapes) and metadata. Typed arrays are little-endian on every platform the game runs on. */
export function packShard(meta: Record<string, unknown>, arrays: Arrays): Uint8Array {
  let offset = 0;
  const list = Object.entries(arrays).map(([name, { data, shape }]) => {
    const e = { name, dtype: DTYPE(data), shape, offset, bytes: data.byteLength };
    offset += data.byteLength;
    return e;
  });
  const head = new TextEncoder().encode(JSON.stringify({ version: 1, meta, arrays: list }));
  const out = new Uint8Array(4 + head.length + offset);
  new DataView(out.buffer).setUint32(0, head.length, true);
  out.set(head, 4);
  let at = 4 + head.length;
  for (const { data } of Object.values(arrays)) {
    out.set(new Uint8Array(data.buffer, data.byteOffset, data.byteLength), at);
    at += data.byteLength;
  }
  return out;
}

/** What no court sees of the others: every court's gold, and how many cards of each type it holds. */
export interface Hidden {
  gold: number[];
  cards: number[];
}
export function hiddenOf(G: GameState): Hidden {
  const gold: number[] = [],
    cards: number[] = [];
  for (const c of COURTS) {
    const F = G.factions[c];
    gold.push(F?.alive ? F.gold : 0);
    const row = new Array<number>(CARD_TYPES.length).fill(0);
    for (const h of F?.held || []) row[CARD_TYPES.indexOf(h.type)]++;
    cards.push(...row);
  }
  return { gold, cards };
}

/** How a game ended, or stands: the winner's index in COURTS (or -1), the turn, and each court's share of income. */
export interface Outcome {
  winner: number;
  turns: number;
  shares: number[];
}
export function outcomeOf(G: GameState): Outcome {
  const shares = COURTS.map((c) => (G.factions[c]?.alive ? income(G, c) : 0));
  const all = shares.reduce((a, b) => a + b, 0);
  return { winner: G.winner ? COURTS.indexOf(G.winner) : -1, turns: G.turn, shares: shares.map((v) => (all ? v / all : 0)) };
}

/** Collects a game's samples, then packs them with the game's outcome. */
export class GameRecorder {
  private obs: { prov: Float32Array; court: Float32Array; pair: Float32Array; glob: Float32Array }[] = [];
  private me: number[] = [];
  private turn: number[] = [];
  private start: number[] = [0];
  private kind: number[] = [];
  private subject: number[] = [];
  private token: number[] = [];
  private masks: Uint8Array[] = [];
  private gold: number[] = [];
  private cards: number[] = [];
  /** Extra per-sample targets (e.g. the search's strategy over candidate plans), stored as given. */
  readonly extra: Record<string, number[]> = {};

  get size() {
    return this.me.length;
  }

  /**
   * Records one court-turn: what the court saw (`obs`, taken before it acted), what was hidden from it
   * (`hidden`, also taken before), and the plan it made.
   */
  add(turn: number, obs: ReturnType<typeof encode>, hidden: Hidden, plan: Plan) {
    if (!plan.masks) throw new Error('record plans made with keepMasks');
    this.obs.push({ prov: obs.prov, court: obs.court, pair: obs.pair, glob: obs.glob });
    this.me.push(obs.me);
    this.turn.push(turn);
    plan.steps.forEach((s, i) => {
      this.kind.push(STEPS.indexOf(s.kind));
      this.subject.push(s.subject);
      this.token.push(plan.tokens[i]);
      this.masks.push(plan.masks![i]);
    });
    this.start.push(this.kind.length);
    this.gold.push(...hidden.gold);
    this.cards.push(...hidden.cards);
  }

  /** The shard's bytes (before gzip): the samples with the game's outcome (see outcomeOf). */
  pack(outcome: Outcome, meta: Record<string, unknown> = {}): Uint8Array {
    const n = this.size,
      steps = this.kind.length;
    const cat = (key: 'prov' | 'court' | 'pair' | 'glob', width: number) => {
      const a = new Float32Array(n * width);
      this.obs.forEach((o, i) => {
        a.set(o[key], i * width);
      });
      return a;
    };
    const shares = Float32Array.from(outcome.shares);
    const masks = new Uint8Array(steps * MASK_BYTES);
    this.masks.forEach((m, i) => {
      masks.set(m, i * MASK_BYTES);
    });
    const arrays: Arrays = {
      prov: { data: cat('prov', N_PROV * PROV_F), shape: [n, N_PROV, PROV_F] },
      court: { data: cat('court', N_COURT * COURT_F), shape: [n, N_COURT, COURT_F] },
      pair: { data: cat('pair', N_COURT * N_COURT * PAIR_F), shape: [n, N_COURT, N_COURT, PAIR_F] },
      glob: { data: cat('glob', GLOB_F), shape: [n, GLOB_F] },
      me: { data: Int8Array.from(this.me), shape: [n] },
      turn: { data: Int16Array.from(this.turn), shape: [n] },
      start: { data: Int32Array.from(this.start), shape: [n + 1] },
      kind: { data: Uint8Array.from(this.kind), shape: [steps] },
      subject: { data: Int16Array.from(this.subject), shape: [steps] },
      token: { data: Int16Array.from(this.token), shape: [steps] },
      mask: { data: masks, shape: [steps, MASK_BYTES] },
      gold: { data: Float32Array.from(this.gold), shape: [n, N_COURT] },
      cards: { data: Uint8Array.from(this.cards), shape: [n, N_COURT, CARD_TYPES.length] },
      shares: { data: shares, shape: [N_COURT] },
    };
    for (const k in this.extra) arrays[k] = { data: Float32Array.from(this.extra[k]), shape: [this.extra[k].length] };
    return packShard({ ...meta, winner: outcome.winner, turns: outcome.turns, samples: n, steps }, arrays);
  }
}
