// Seeded random numbers and small helpers.
import type { FactionId, GameState } from './types.ts';

// Seeded RNG whose state lives on G, so a saved game carries on exactly.
export function makeRand(G: GameState) {
  return () => {
    const s = (G.rs = ((G.rs | 0) + 0x6d2b79f5) | 0);
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function clamp(v: number, a: number, b: number) {
  // biome-ignore lint/complexity/useMathMinMax: Math.min/max would treat NaN and a > b differently
  return v < a ? a : v > b ? b : v;
}
export function pairKey(a: FactionId, b: FactionId) {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}
export function shuffle<T>(G: GameState, arr: T[]) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(G.rand() * (i + 1));
    const t = arr[i];
    arr[i] = arr[j];
    arr[j] = t;
  }
  return arr;
}
