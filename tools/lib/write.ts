// Writing training shards (src/ai/shards.ts) to disk, gzipped.
import { writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { type GameRecorder, outcomeOf } from '../../src/ai/shards.ts';
import type { GameState } from '../../src/engine/types.ts';

export function writeGame(path: string, rec: GameRecorder, G: GameState, meta: Record<string, unknown> = {}) {
  writeFileSync(path, gzipSync(rec.pack(outcomeOf(G), meta), { level: 6 }));
}
