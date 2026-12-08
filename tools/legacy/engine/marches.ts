// Marches: armies moving along roads over several turns.

import { copyArmy, total } from './army.ts';
import { addOrder, takeable } from './orders.ts';
import type { Army, FactionId, GameState, March, ProvIndex } from './types.ts';

// A march is a standing order to a distant province of your own. Each turn the army moves one province
// along the shortest road through your own land, fighting as a garrison wherever it stands, until it
// arrives or the road is cut. It is a convenience, not a rule: a march moves no faster than orders given by hand.
export function roadThrough(G: GameState, f: FactionId, from: ProvIndex, to: ProvIndex): ProvIndex[] | null {
  if (from === to || G.provinces[to].owner !== f || G.provinces[from].owner !== f) return null;
  const prev: Record<ProvIndex, ProvIndex> = {},
    queue = [from];
  prev[from] = -1;
  while (queue.length) {
    const i = queue.shift()!,
      adj = G.provinces[i].adj;
    for (let k = 0; k < adj.length; k++) {
      const j = adj[k];
      if (prev[j] !== undefined || G.provinces[j].owner !== f) continue;
      prev[j] = i;
      if (j === to) {
        const road = [to];
        while (prev[road[0]] !== -1) road.unshift(prev[road[0]]);
        return road;
      }
      queue.push(j);
    }
  }
  return null;
}
export function marchesOf(G: GameState, f: FactionId) {
  return (G.marches || []).filter((m) => m.f === f);
}
export function marchById(G: GameState, id: number) {
  for (let i = 0; i < (G.marches || []).length; i++) if (G.marches[i].id === id) return G.marches[i];
  return null;
}
export function dropMarch(G: GameState, m: March | null) {
  const i = m ? G.marches.indexOf(m) : -1;
  if (i >= 0) G.marches.splice(i, 1);
}
// Queues the march's next step as an ordinary order. Returns the order, or null when the road is cut.
export function marchStep(G: GameState, m: March) {
  const road = roadThrough(G, m.f, m.at, m.to),
    u = takeable(G, m.at, m.u || m.men),
    men = total(u);
  if (!road || men <= 0) return null;
  const o = { f: m.f, from: m.at, to: road[1], u: u, men: men, march: m.id }; // kept apart from orders given by hand
  G.orders.push(o);
  m.u = copyArmy(u);
  m.men = men;
  m.left = road.length - 1;
  return o;
}
// Sends men from one province to any province of f's reachable through f's own land. A neighbour is a plain order.
export function addMarch(G: GameState, f: FactionId, from: ProvIndex, to: ProvIndex, men: Army | number) {
  const p = G.provinces[from];
  if (!p || p.owner !== f) return null;
  if (p.adj.indexOf(to) >= 0) return addOrder(G, f, from, to, men);
  const road = roadThrough(G, f, from, to),
    u = takeable(G, from, men);
  men = total(u);
  if (!road || men <= 0) return null;
  G.marches = G.marches || [];
  const m = { id: ++G.marchSeq, f: f, at: from, to: to, u: u, men: men, left: road.length - 1 };
  G.marches.push(m);
  const o = marchStep(G, m);
  if (!o) dropMarch(G, m);
  return o;
}
export function dropOrdersBetween(G: GameState, a: FactionId, b: FactionId) {
  G.orders = G.orders.filter((o) => {
    const t = G.provinces[o.to].owner;
    return !((o.f === a && t === b) || (o.f === b && t === a));
  });
}
