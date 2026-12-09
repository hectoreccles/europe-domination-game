// Armies with nothing to do: the player's provinces with men free to move and no order out this turn.
import type { FactionId, GameState, ProvIndex } from '../engine/types.ts';
import { E } from './core.ts';

/** Whether the men in province i could march and none has been ordered out. */
export function isIdle(G: GameState, me: FactionId, i: ProvIndex) {
  return G.provinces[i]!.owner === me && E.orderable(G, i) > 0 && !G.orders.some((o) => o.from === i);
}

/** Whether province i borders land that is not the player's. */
export const onFrontier = (G: GameState, me: FactionId, i: ProvIndex) => G.provinces[i]!.adj.some((j) => G.provinces[j]!.owner !== me);

/** The idle provinces: those on the frontier first, then the larger armies. */
export function idleProvinces(G: GameState, me: FactionId) {
  return E.owned(G, me)
    .filter((p) => isIdle(G, me, p.i))
    .map((p) => ({ p, front: onFrontier(G, me, p.i), free: E.orderable(G, p.i) }))
    .sort((a, b) => Number(b.front) - Number(a.front) || b.free - a.free || a.p.name.localeCompare(b.p.name));
}
