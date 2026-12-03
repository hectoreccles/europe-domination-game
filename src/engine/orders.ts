// @ts-nocheck: typed in a later pass
// Attack orders and the armies held back by them.
import { addArmy, drawArmy, subArmy, total } from './army.ts';
import { dropMarch, marchById } from './marches.ts';
import { availableArmy } from './queries.ts';

// Everyone queues moves during the turn; they all resolve together at its end.
export function reserved(G, from) { var n = 0; G.orders.forEach(function (o) { if (o.from === from) n += o.men; }); return n; }
export function reservedArmy(G, from) { var u = {}; G.orders.forEach(function (o) { if (o.from === from) addArmy(u, o.u); }); return u; }
export function orderableArmy(G, from) { return subArmy(availableArmy(G.provinces[from]), reservedArmy(G, from)); }
export function orderable(G, from) { return total(orderableArmy(G, from)); }
// The part of u that can leave `from` now; a plain number takes that many men in the garrison's own proportions.
export function takeable(G, from, u) {
  var free = orderableArmy(G, from);
  if (typeof u === 'number') { delete free.lead; return drawArmy(free, Math.floor(u)); }
  var m = {};
  for (var k in u) { var n = Math.min(Math.floor(u[k] || 0), free[k] || 0); if (n > 0) m[k] = n; }
  return m;
}

// u: men by kind, or a plain number for that many men drawn in the garrison's own proportions.
export function addOrder(G, f, from, to, u) {
  var p = G.provinces[from];
  if (!p || p.owner !== f || p.adj.indexOf(to) < 0) return null;
  var m = takeable(G, from, u);
  if (!total(m)) return null;
  var o = G.orders.filter(function (x) { return x.f === f && x.from === from && x.to === to && x.march == null; })[0];
  if (o) { addArmy(o.u, m); o.men = total(o.u); }
  else { o = { f: f, from: from, to: to, u: m, men: total(m) }; G.orders.push(o); }
  return o;
}
export function removeOrder(G, o) { var i = G.orders.indexOf(o); if (i >= 0) G.orders.splice(i, 1); if (o.march != null) dropMarch(G, marchById(G, o.march)); }
export function ordersOf(G, f) { return G.orders.filter(function (o) { return o.f === f; }); }
