// Recording the player's games for training the computer courts (opt in from the menu).
//
// Each turn of yours is kept on this device (IndexedDB): what your court saw as the turn began, in the AI's
// own encoding (src/ai/encode.ts), what was hidden from you, and what you did, read back as the nearest
// plan (src/ai/translate.ts). Export writes every recorded game as a training shard (src/ai/shards.ts), all
// in one tar file, for ai-train to read (an imitation model of your play joins the arena as an opponent).
// Your choices among cards on offer are not part of a plan and are not recorded.

import { encode, type Obs } from '../ai/encode.ts';
import type { Plan, StepKind } from '../ai/plan.ts';
import { GameRecorder, type Hidden, hiddenOf, type Outcome, outcomeOf } from '../ai/shards.ts';
import { movesOf, planFromMoves } from '../ai/translate.ts';
import { cloneState } from '../engine/sim.ts';
import type { GameState } from '../engine/types.ts';
import { E } from './core.ts';

const KEY = 'edf-record';
const DB = 'fow-record';

interface TurnRow {
  game: string;
  turn: number;
  obs: Obs;
  hidden: Hidden;
  tokens: number[];
  steps: { kind: StepKind; subject: number }[];
  masks: Uint8Array[];
}
interface GameRow {
  game: string;
  player: string;
  seed: number;
  outcome: Outcome;
}

export function recording() {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch (_e) {
    return false;
  }
}
export function setRecording(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? '1' : '0');
  } catch (_e) {}
}

let db: Promise<IDBDatabase> | null = null;
function open(): Promise<IDBDatabase> {
  db =
    db ||
    new Promise((ok, fail) => {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => {
        r.result.createObjectStore('turns', { keyPath: ['game', 'turn'] });
        r.result.createObjectStore('games', { keyPath: 'game' });
      };
      r.onsuccess = () => ok(r.result);
      r.onerror = () => fail(r.error);
    });
  return db;
}
function put(store: string, value: unknown) {
  return open().then(
    (d) =>
      new Promise<void>((ok, fail) => {
        const t = d.transaction(store, 'readwrite');
        t.objectStore(store).put(value);
        t.oncomplete = () => ok();
        t.onerror = () => fail(t.error);
      }),
  );
}
function all<T>(store: string): Promise<T[]> {
  return open().then(
    (d) =>
      new Promise<T[]>((ok, fail) => {
        const r = d.transaction(store).objectStore(store).getAll();
        r.onsuccess = () => ok(r.result as T[]);
        r.onerror = () => fail(r.error);
      }),
  );
}

const gameId = (G: GameState) => `${G.seed}-${G.player}`;

/** The game as your turn began, kept until you end it. */
let before: GameState | null = null;

/** Call when the player's turn begins (a new game, a loaded save, or a turn played out). */
export function startOfTurn(G: GameState) {
  before = recording() && G.player && G.factions[G.player]?.alive && !G.winner && !G.pending ? cloneState(G, false) : null;
}

/** Call as the player ends the turn, before the turn is resolved: records the turn they played. */
export function endOfTurn(G: GameState) {
  const me = G.player;
  if (!before || !me || before.turn !== G.turn || !recording()) return;
  const B = before;
  before = null;
  try {
    const obs = encode(B, me),
      hidden = hiddenOf(B),
      moves = movesOf(B, G, me, G.factions[me].retreatAt ?? E.CFG.autoRetreat),
      plan: Plan = planFromMoves(cloneState(B, true), me, moves, true);
    const row: TurnRow = { game: gameId(G), turn: B.turn, obs, hidden, tokens: plan.tokens, steps: plan.steps, masks: plan.masks! };
    void put('turns', row);
    void put('games', { game: gameId(G), player: me, seed: G.seed, outcome: outcomeOf(G) } satisfies GameRow);
  } catch (e) {
    console.warn('recording the turn failed', e);
  }
}

/** Call once the turn is played out: keeps the game's outcome up to date. */
export function afterTurn(G: GameState) {
  if (!recording() || !G.player) return;
  void all<GameRow>('games').then((gs) => {
    if (gs.some((g) => g.game === gameId(G)))
      void put('games', { game: gameId(G), player: G.player!, seed: G.seed, outcome: outcomeOf(G) });
  });
}

/** How many games and turns are recorded. */
export async function recorded() {
  const [games, turns] = await Promise.all([all<GameRow>('games'), all<TurnRow>('turns')]);
  return { games: games.length, turns: turns.length };
}

async function gzip(b: Uint8Array): Promise<Uint8Array> {
  const s = new Blob([b as BlobPart]).stream().pipeThrough(new CompressionStream('gzip'));
  return new Uint8Array(await new Response(s).arrayBuffer());
}

/** A tar archive (ustar) of the given files. */
function tar(files: { name: string; data: Uint8Array }[]): Uint8Array {
  const blocks: Uint8Array[] = [];
  const enc = new TextEncoder();
  for (const f of files) {
    const h = new Uint8Array(512);
    const field = (at: number, len: number, v: string) => h.set(enc.encode(v).slice(0, len), at);
    field(0, 100, f.name);
    field(100, 8, '0000644\0');
    field(108, 8, '0000000\0');
    field(116, 8, '0000000\0');
    field(124, 12, `${f.data.length.toString(8).padStart(11, '0')}\0`);
    field(
      136,
      12,
      `${Math.floor(Date.now() / 1000)
        .toString(8)
        .padStart(11, '0')}\0`,
    );
    field(148, 8, '        ');
    h[156] = 0x30; // a regular file
    field(257, 6, 'ustar\0');
    field(263, 2, '00');
    let sum = 0;
    for (const x of h) sum += x;
    field(148, 8, `${sum.toString(8).padStart(6, '0')}\0 `);
    blocks.push(h, f.data, new Uint8Array((512 - (f.data.length % 512)) % 512));
  }
  blocks.push(new Uint8Array(1024));
  const out = new Uint8Array(blocks.reduce((n, b) => n + b.length, 0));
  let at = 0;
  for (const b of blocks) {
    out.set(b, at);
    at += b.length;
  }
  return out;
}

/** Downloads every recorded game as training shards in one tar file. Returns how many games. */
export async function exportRecorded(): Promise<number> {
  const [games, turns] = await Promise.all([all<GameRow>('games'), all<TurnRow>('turns')]);
  const files: { name: string; data: Uint8Array }[] = [];
  for (const g of games) {
    const rows = turns.filter((t) => t.game === g.game).sort((a, b) => a.turn - b.turn);
    if (!rows.length) continue;
    const rec = new GameRecorder();
    for (const r of rows) rec.add(r.turn, r.obs, r.hidden, { tokens: r.tokens, steps: r.steps, masks: r.masks });
    const data = await gzip(rec.pack(g.outcome, { seed: g.seed, player: g.player, teacher: 'human' }));
    files.push({ name: `human-${g.game}.bin.gz`, data });
  }
  if (!files.length) return 0;
  const url = URL.createObjectURL(new Blob([tar(files) as BlobPart], { type: 'application/x-tar' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'fortunes-of-war-games.tar';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return files.length;
}
