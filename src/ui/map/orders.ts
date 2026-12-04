// The card on the map: a province, an army being drawn up to move, battles and reports.
import { h, render } from 'preact';
import EGEO from '../../data/geometry.ts';
import type { Army, FactionId, GameState, Kind, ProvIndex, Province } from '../../engine/types.ts';
import { offerLand } from '../cards.ts';
import { $, E, S } from '../core.ts';
import { HOLD, leaderOf } from '../recruit.ts';
import { SFX } from '../sound.ts';
import { renderArrows } from './map.ts';
import { cardKind, OrdersCard } from './OrdersCard.tsx';
import { PZ } from './zoom.ts';

// The card is drawn by OrdersCard (OrdersCard.tsx); this decides whether it shows, and where.
export function renderOrders() {
  var G = S.G,
    box = $('orders');
  if (S.replay && !S.replay.wait) {
    box.hidden = true;
    return;
  } // nothing covers the map while the turn is played back, until a battle needs your answer
  var kind = cardKind(G),
    showMsg = !!(S.msg && S.tab !== 'diplomacy' && S.tab !== 'provinces');
  if (!kind && !showMsg) {
    box.hidden = true;
    return;
  }
  var focus = document.activeElement && box.contains(document.activeElement) ? document.activeElement.id : null;
  box.classList.toggle('mv', kind === 'move');
  render(h(OrdersCard, { kind: kind, showMsg: showMsg }), box);
  box.hidden = false;
  placeOrders(box);
  if (focus && $(focus)) ($(focus) as HTMLElement).focus();
}
// The orders box sits top right, but never over the provinces in play: the one picked, where an
// army is going, and the neighbours it could go to. If they are under it, it moves to the left.
export function placeOrders(box: HTMLElement) {
  box.classList.remove('left');
  box.classList.remove('bottom');
  var G = S.G,
    B = G && G.pending ? E.pendingBattle(G) : null,
    anchor = G && G.offer ? offerLand(G) : B ? B.where : S.moveFrom != null ? S.moveFrom : S.sel;
  if (window.innerWidth <= 760 || !G || anchor == null) return;
  var keep: ProvIndex[] = [],
    add = function (i: ProvIndex | null | undefined) {
      if (i != null && keep.indexOf(i) < 0) keep.push(i);
    };
  add(anchor);
  add(S.moveTo);
  (B
    ? B.retreat.outs.concat(
        B.attackers.map(function (a) {
          return a.from[0];
        }),
      )
    : G.provinces[anchor]!.adj
  ).forEach(add);
  var m = $('map').getBoundingClientRect(),
    c = $('mapcard').getBoundingClientRect(),
    v = PZ.v,
    k = m.width / v.w;
  var pts = keep.map(function (i) {
    var p = EGEO.pos[i] as [number, number];
    return { x: m.left - c.left + (p[0] - v.x) * k, y: m.top - c.top + (p[1] - v.y) * k };
  });
  var w = box.offsetWidth + 24,
    h = box.offsetHeight + 24,
    pad = 30;
  var spots: { cls: string[]; x0: number; y0: number }[] = [
    { cls: [], x0: c.width - w, y0: 0 },
    { cls: ['left'], x0: 0, y0: 0 },
    { cls: ['left', 'bottom'], x0: 0, y0: c.height - h },
  ];
  var best = spots[0]!,
    bestN = Infinity;
  spots.forEach(function (sp) {
    var hit = 0;
    pts.forEach(function (q) {
      if (q.x > sp.x0 - pad && q.x < sp.x0 + w + pad && q.y > sp.y0 - pad && q.y < sp.y0 + h + pad) hit++;
    });
    if (hit < bestN) {
      bestN = hit;
      best = sp;
    }
  });
  best.cls.forEach(function (cl) {
    box.classList.add(cl);
  });
}

// The army being drawn up to move, by kind. Like Raise troops: a preset (All, Half, Strike) or
// By kind, with − and + for each kind; stepping a kind from a preset keeps its numbers.
export const MOVE_MODES = ['all', 'half', 'strike', 'custom'];
export const MOVE_NAME: Record<string, string> = { all: 'All', half: 'Half', strike: 'Strike', custom: 'By kind' };
export const MOVE_BLURB: Record<string, string> = {
  all: 'Every free man goes.',
  half: 'Half of each kind goes; the rest stay.',
  strike: 'Knights, men-at-arms and horsemen go; spearmen, archers and peasants stay to hold the walls.',
  custom: 'Set each kind yourself.',
};
export const STRIKE: Kind[] = ['cav', 'maa', 'lcav', 'harch'];
// A preset leaves the leader as he was set; All on opening takes him if he is free.
export function setMoveMode(G: GameState, m: string, lead?: boolean) {
  var kl = lead != null ? lead : !!(S.moveU && S.moveU.lead),
    fh = E.orderableArmy(G, S.moveFrom!),
    can = fh.lead;
  delete fh.lead;
  S.moveMode = m;
  if (m === 'all') S.moveU = fh;
  else if (m === 'half') S.moveU = E.total(fh) ? E.drawArmy(fh, Math.max(1, Math.ceil(E.total(fh) / 2))) : {};
  else if (m === 'strike') {
    S.moveU = {};
    STRIKE.forEach(function (k) {
      if (fh[k]) S.moveU![k] = fh[k];
    });
  } else {
    S.moveU = {};
    kl = false;
  }
  if (kl && can) S.moveU.lead = 1;
  S.moveMen = E.total(S.moveU);
}
// Every move opens on All, the leader with them if he is free.
export function moveAll(G: GameState) {
  S.moveHelp = false;
  setMoveMode(G, 'all', true);
}
export function clampMove(G: GameState) {
  var free = E.orderableArmy(G, S.moveFrom!),
    u: Army = {};
  E.ALL_KINDS.forEach(function (k) {
    var n = Math.min(Math.floor((S.moveU || {})[k] || 0), free[k] || 0);
    if (n > 0) u[k] = n;
  });
  S.moveU = u;
  S.moveMen = E.total(u);
}
// How many men are left behind by the order being drawn up.
export function stayText(G: GameState, a: Province & { i: ProvIndex }) {
  var n = Math.max(0, a.men - E.reserved(G, a.i) - S.moveMen),
    lead = a.u.lead && !S.moveU!.lead && !E.reservedArmy(G, a.i).lead;
  if (lead && n <= 1) return 'Only ' + leaderOf(G, a.owner) + ' stays';
  return n ? n + ' stay' + (lead ? ', with ' + leaderOf(G, a.owner) : '') : 'Nobody stays';
}
// One step of a − or + button; from a preset it turns the order into By kind, keeping its numbers.
export function moveStep(b: Element) {
  var G = S.G,
    k = b.getAttribute('data-k') as Kind,
    d = +b.getAttribute('data-mstep')!,
    free = E.orderableArmy(G, S.moveFrom!);
  S.moveMode = 'custom';
  var n = Math.max(0, Math.min(free[k] || 0, (S.moveU![k] || 0) + d));
  if (n) S.moveU![k] = n;
  else delete S.moveU![k];
  S.moveMen = E.total(S.moveU!);
}
// A redraw keeps the same button elements, so a held − or + keeps counting.
export function refreshMove() {
  renderOrders();
  renderArrows();
}
// The move card's own buttons; true when the click was one of them.
export function moveClick(b: Element) {
  if (S.moveFrom == null || S.moveTo == null) return false;
  var G = S.G;
  if (HOLD.skip && b.getAttribute('data-mstep')) {
    HOLD.skip = false;
    return true;
  }
  if (b.getAttribute('data-mhelp')) {
    S.moveHelp = b.getAttribute('data-mhelp') === '1' && !S.moveHelp;
    SFX.tick();
    renderOrders();
    return true;
  }
  if (b.getAttribute('data-mmode')) {
    setMoveMode(G, b.getAttribute('data-mmode')!);
    SFX.tick();
  } else if (b.getAttribute('data-mstep')) moveStep(b);
  else if (b.getAttribute('data-mmax')) {
    var k = b.getAttribute('data-mmax') as Kind,
      free = E.orderableArmy(G, S.moveFrom!);
    if (S.moveMode !== 'custom') setMoveMode(G, 'custom');
    S.moveU![k] = free[k];
    S.moveMen = E.total(S.moveU!);
    SFX.tick();
  } else if (b.getAttribute('data-mclear')) {
    setMoveMode(G, 'custom');
    SFX.cancel();
  } else return false;
  refreshMove();
  return true;
}

// The turn has paused: one of your provinces is attacked and its garrison has a way out.
// Where an attacking army set out from, and what it left there.
export function cameFrom(G: GameState, a: { f: FactionId; from: ProvIndex[] }) {
  var one = a.from.length === 1,
    parts = a.from.map(function (j) {
      var q = G.provinces[j]!,
        left = q.owner !== a.f ? '' : q.men > 0 ? q.men + ' stayed behind' : 'now empty';
      return q.name + (!left ? '' : one ? (q.men > 0 ? ', where ' + left : ', ' + left) : ' (' + left + ')');
    });
  return parts.length > 1 ? parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1] : parts[0];
}
