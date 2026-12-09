// The map's contents (drawn into the page's own svg#map): sea and land, the provinces in their owners' colours
// with their garrisons and development, the rings that pick provinces out, and the arrows of orders and battles.

import type { JSX } from 'preact';
import EGEO from '../../data/geometry.ts';
import type { FactionId, GameState, ProvIndex } from '../../engine/types.ts';
import { offerLand } from '../cards.ts';
import { D, E, R, type ReplayView, S } from '../core.ts';
import { color, darkMode, farRoad, lum, shade } from '../format.ts';
import { isIdle } from '../idle.ts';
import { MARKS, MH, MW } from './view.ts';

const pos = EGEO.pos as [number, number][];

/** The sea crossings that are not also land borders, as pairs of province indexes. */
const SEA_LINKS: [ProvIndex, ProvIndex][] = (() => {
  const idx: Record<string, ProvIndex> = {},
    land: Record<string, boolean> = {};
  D.provinces.forEach((p, i) => {
    idx[p[0]] = i;
  });
  for (const e of D.land) land[e] = land[e.split('-').reverse().join('-')] = true;
  return D.sea.filter((e) => !land[e]).map((e) => e.split('-').map((id) => idx[id]!) as [ProvIndex, ProvIndex]);
})();

/** Provinces that changed hands a moment ago. The old owner's colour stays over the province under a mask, and a
 *  ragged hole spreads out of it from the seat, so the new colour seems to run across the land like ink. */
interface Inking {
  i: ProvIndex;
  n: number;
  at: number;
  old: string;
}
const INK_MS = 1300;
let inked: Inking[] = [],
  seenOwner: FactionId[] = [],
  inkN = 0;
const startInk = (el: SVGAnimateElement | null) => {
  if (el && !el.dataset.go) {
    el.dataset.go = '1';
    el.beginElement();
  }
};
/** How far a province reaches from its seat: the ink must run that far, plus its ragged edge, to cover it. */
const reachOf: number[] = [];
function reach(i: ProvIndex) {
  if (reachOf[i] == null) {
    const [x, y] = pos[i]!,
      n = (EGEO.prov[i] as string).match(/-?\d+(\.\d+)?/g)!.map(Number);
    let r = 0;
    for (let k = 0; k + 1 < n.length; k += 2) r = Math.max(r, Math.hypot(n[k]! - x, n[k + 1]! - y));
    reachOf[i] = r + 30;
  }
  return reachOf[i]!;
}
const stillMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
function inkings(owners: FactionId[]) {
  const now = performance.now(),
    changed: ProvIndex[] = [];
  if (seenOwner.length === owners.length)
    owners.forEach((o, i) => {
      if (o !== seenOwner[i]) changed.push(i);
    });
  // A new or loaded game changes a great deal at once: that is no conquest, so no ink.
  if (changed.length <= 12 && !stillMotion()) for (const i of changed) inked.push({ i, n: ++inkN, at: now, old: color(seenOwner[i]!) });
  seenOwner = owners.slice();
  inked = inked.filter((k) => now - k.at < INK_MS);
  return inked;
}

/** On the start screen, the court lit on the map: the one under the mouse, else the one picked. */
export const startLit = () => (S.screen === 'start' ? S.startHover || S.startFocus : null);

/** While an army is picked up: which provinces it cannot go to. On the start screen: every province but the lit court's.
 *  Null when nothing is dimmed. */
export function dimSet(G: GameState) {
  const lit = startLit();
  if (lit) return G.provinces.map((p) => p.owner !== lit);
  if (S.replay || S.moveFrom == null || !G.player) return null;
  const from = S.moveFrom,
    adj = G.provinces[from]!.adj;
  return G.provinces.map((p, i) => !(i === from || adj.indexOf(i) >= 0 || (p.owner === G.player && farRoad(G, from, i))));
}

/** A province's outline in one of the ring styles (selring, movering, veil…). */
const Ring = ({ cls, i }: { cls: string; i: ProvIndex }) => <path class={cls} d={EGEO.prov[i]} />;

/** The rings: sick provinces, the land a card offers, and the province or move being drawn up. */
function Rings({ G, dims }: { G: GameState; dims: boolean[] | null }) {
  const out: { cls: string; i: ProvIndex }[] = [],
    add = (cls: string, i: ProvIndex) => out.push({ cls, i });
  const rp = S.replay,
    lit = startLit();
  if (lit) {
    // The start screen: the other courts' land veiled, and the court's capital ringed.
    if (dims)
      dims.forEach((d, i) => {
        if (d) add('veil startveil', i);
      });
    const cap = G.factions[lit]!.capital;
    if (cap != null) add('selring', cap);
    return (
      <>
        {out.map((r) => (
          <Ring cls={r.cls} i={r.i} />
        ))}
      </>
    );
  }
  if (!rp)
    G.provinces.forEach((p, i) => {
      if (p.plague! > 0) add('plaguering', i);
    });
  const offered = G.offer && G.player ? offerLand(G) : null;
  if (offered != null) add('cardring', offered);
  if (rp) {
    if (rp.ring != null) add('selring war', rp.ring);
  } else if (S.moveFrom != null) {
    const from = S.moveFrom,
      to = S.moveTo;
    // Everything the picked-up army cannot reach is veiled.
    if (dims)
      dims.forEach((d, i) => {
        if (d) add('veil', i);
      });
    add('selring', from);
    for (const j of G.provinces[from]!.adj) if (j !== to) add(G.provinces[j]!.owner === G.player ? 'movering' : 'tgtring', j);
    if (to != null) {
      for (const j of (farRoad(G, from, to) || []).slice(2, -1)) add('movering', j);
      add(G.provinces[to]!.owner === G.player ? 'selring' : 'selring war', to);
    }
  } else if (S.sel != null) add('selring', S.sel);
  return (
    <>
      {out.map((r) => (
        <Ring cls={r.cls} i={r.i} />
      ))}
    </>
  );
}

/** A heater shield around the seat, s times the usual size: the garrison's token. */
const shield = (s: number) => {
  const n = (v: number) => (v * s).toFixed(1);
  return `M${n(-13)},${n(-13)} H${n(13)} V${n(-1)} C${n(13)},${n(8)} ${n(7)},${n(13.5)} 0,${n(17)} C${n(-7)},${n(13.5)} ${n(-13)},${n(8)} ${n(-13)},${n(-1)} Z`;
};

/** One province's name, garrison badge and development pips, as the owner (or the playback) has it. */
function ProvMarks({ G, i, V, dim }: { G: GameState; i: ProvIndex; V: ReplayView | null; dim: boolean }) {
  const p = G.provinces[i]!,
    owner: FactionId = V ? V.owner[i]! : p.owner,
    men = V ? V.men[i]! : p.men,
    c = color(owner),
    // White names on dark land: a faction colour by its lightness; unowned land is light on the light theme and dark on the dark one.
    dark = owner === R ? darkMode() : lum(c) < 0.55,
    [x, y] = pos[i]!,
    idle = !V && !G.winner && !G.surrendered && !!G.player && isIdle(G, G.player, i);
  const pips = [];
  for (let k = 0; k < E.CFG.levelMax; k++) pips.push(<rect x={k * 6} width="4.5" height="4.5" rx="1" class={k < p.level ? 'on' : ''} />);
  // Each province's marks are drawn around its seat and scaled up together, so they read with the whole map in view.
  return (
    <g transform={`translate(${x},${y}) scale(${MARKS})`}>
      <text class={`plabel${dark ? ' dark' : ''}${dim ? ' dim' : ''}`} id={`lbl${i}`} y={-18}>
        {D.provinces[i]![1]}
      </text>
      <g class={`badge${dim ? ' dim' : ''}${!V && p.u.lead ? ' lead' : ''}`} id={`bdg${i}`} transform="translate(0,3)">
        {/* A dashed outline round the player's armies that could march and have no order yet. */}
        {idle ? <path class="idlemk" d={shield((men >= 100 ? 1.25 : 1) * 1.32)} /> : null}
        <path class="shield" d={shield(men >= 100 ? 1.25 : 1)} fill={owner === R ? '#8d8676' : c} />
        <text fill={owner === R || dark ? '#fff' : '#2b2118'}>{men}</text>
        <text class="crownmk" x="13" y="-12" aria-hidden="true">
          ♛
        </text>
      </g>
      <g class={`pips${dim ? ' dim' : ''}`} id={`pip${i}`} transform="translate(-14,21)">
        {pips}
      </g>
    </g>
  );
}

/** Everything inside svg#map. The arrows are drawn into g#arrows on their own (Arrows), as they change more often. */
export function MapView({ G }: { G: GameState }) {
  const V = S.replay ? S.replay.view : null,
    dims = dimSet(G),
    ink = inkings(G.provinces.map((p, i) => (V ? V.owner[i]! : p.owner)));
  return (
    <>
      <defs>
        <marker id="ahAtk" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse">
          <path d="M0,0 L10,5 L0,10 z" fill="#a8321f" />
        </marker>
        <marker id="ahMv" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse">
          <path d="M0,0 L10,5 L0,10 z" fill="#2d5f8f" />
        </marker>
        {/* Engraved sea: fine horizontal hatching, as on a printed chart. */}
        <pattern id="seaHatch" width="9" height="7" patternUnits="userSpaceOnUse">
          <path class="hatch" d="M0,3.5 H9" />
        </pattern>
        {/* Each spreading ink has a ragged edge. Its filter covers a fixed square round the province: one sized from
            the growing circle would be fixed while the circle is still a point, and hide it. */}
        {ink.map((k) => {
          const [x, y] = pos[k.i]!,
            r = reach(k.i) + 30;
          return (
            <filter key={k.n} id={`inkEdge${k.n}`} filterUnits="userSpaceOnUse" x={x - r} y={y - r} width={2 * r} height={2 * r}>
              <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="7" />
              <feDisplacementMap in="SourceGraphic" scale="40" />
            </filter>
          );
        })}
        {ink.map((k) => (
          <mask key={k.n} id={`ink${k.n}`} maskUnits="userSpaceOnUse" x="0" y="0" width={MW} height={MH}>
            <rect width={MW} height={MH} fill="white" />
            <circle cx={pos[k.i]![0]} cy={pos[k.i]![1]} r="0" fill="black" filter={`url(#inkEdge${k.n})`}>
              {/* CSS does not animate inside a mask, so the circle grows by SMIL, started as it is drawn. */}
              <animate
                attributeName="r"
                from="0"
                to={reach(k.i)}
                dur="1.1s"
                fill="freeze"
                begin="indefinite"
                calcMode="spline"
                keyTimes="0;1"
                keySplines="0.3 0.6 0.4 1"
                ref={startInk}
              />
            </circle>
          </mask>
        ))}
        <clipPath id="frameClip">
          <rect width={MW} height={MH} />
        </clipPath>
        {/* The coastline follows the frame where the land runs off the map; keep its strokes off those straight edges. */}
        <clipPath id="strokeClip">
          <rect x="5" y="5" width={MW - 10} height={MH - 10} />
        </clipPath>
      </defs>
      <rect class="margin" x="-9000" y="-9000" width="19600" height="19200" />
      <g clip-path="url(#frameClip)">
        <rect width={MW} height={MH} fill="var(--sea)" />
        <rect width={MW} height={MH} fill="url(#seaHatch)" />
        <g clip-path="url(#strokeClip)">
          {/* Two ruled lines follow the coast out to sea, inked over the hatching; the calm shallows clear the hatching inside them. */}
          <path class="ripple" d={EGEO.coast} style={{ strokeWidth: 38 }} />
          <path class="ripplecut" d={EGEO.coast} style={{ strokeWidth: 35.5 }} />
          <path class="ripple" d={EGEO.coast} style={{ strokeWidth: 22 }} />
          <path class="ripplecut" d={EGEO.coast} style={{ strokeWidth: 19.5 }} />
          <path class="shallows" d={EGEO.coast} />
        </g>
        <path class="landbase" d={EGEO.coast} />
        <path class="scenery" d={EGEO.scenery} />
        <path class="desert" d={EGEO.desert} />
        <text class="desertlabel" x={EGEO.desertLabel[0]} y={EGEO.desertLabel[1]}>
          Sahara
        </text>
        {EGEO.prov.map((d: string, i: number) => (
          <path class="prov" data-i={i} d={d} style={{ fill: color(V ? V.owner[i]! : G.provinces[i]!.owner) }} />
        ))}
        {ink.map((k) => (
          <path key={k.n} class="inkold" d={EGEO.prov[k.i]} style={{ fill: k.old }} mask={`url(#ink${k.n})`} />
        ))}
        <g clip-path="url(#strokeClip)">
          <path class="coasts" d={EGEO.coast} />
        </g>
        {SEA_LINKS.map(([a, b]) => (
          <line class="sealink" x1={pos[a]![0]} y1={pos[a]![1]} x2={pos[b]![0]} y2={pos[b]![1]} />
        ))}
        <g id="rings">
          <Rings G={G} dims={dims} />
        </g>
        {G.provinces.map((_, i) => (
          <ProvMarks G={G} i={i} V={V} dim={!!(dims && dims[i])} />
        ))}
        <g id="arrows" />
      </g>
      <Compass x={118} y={430} r={58} />
      <rect class="frame" width={MW} height={MH} />
    </>
  );
}

/** One arrow to draw: from where to where, how many men, and how it looks. */
interface ArrowSpec {
  from: ProvIndex;
  to: ProvIndex;
  men: number;
  /** An order still being drawn up, or the road ahead of a march: dashed. */
  draft?: boolean;
  /** No label (the later legs of a march). */
  quiet?: boolean;
  atk?: boolean;
  /** A computer army's colour, for the label's rim. */
  color?: string;
  /** Under way but not yet fought, in the playback: drawn faint, under the rest. */
  faint?: boolean;
}

/** The arrows: your orders and marches, the armies attacking you, or the playback's armies on the road. */
function arrowList(G: GameState): ArrowSpec[] {
  const me = G.player;
  let list: ArrowSpec[] = me ? (E.ordersOf(G, me).slice() as ArrowSpec[]) : [];
  // The road still ahead of a marching army is dashed, like an order not yet given.
  const road = (rd: ProvIndex[], men: number, from: number) => {
    for (let k = from; k < rd.length - 1; k++) list.push({ from: rd[k]!, to: rd[k + 1]!, men, draft: true, quiet: k > 0 });
  };
  if (me)
    for (const m of E.marchesOf(G, me)) {
      const rd = E.roadThrough(G, me, m.at, m.to);
      if (rd) road(rd, m.men, 1);
    }
  if (S.moveFrom != null && S.moveTo != null && S.moveMen > 0) {
    const far = farRoad(G, S.moveFrom, S.moveTo);
    if (far) road(far, S.moveMen, 0);
    else list.push({ from: S.moveFrom, to: S.moveTo, men: S.moveMen, draft: true });
  }
  const rp = S.replay;
  if (rp) list = (rp.road.filter((o) => !rp.armies[o.k!]!.gone) as ArrowSpec[]).concat(rp.arrows);
  else if (G.pending && me) {
    const B = E.pendingBattle(G);
    if (B)
      for (const a of B.attackers)
        for (const x of a.sources) list.push({ from: x.p, to: B.where, men: x.men, atk: true, color: G.factions[a.f]!.color });
  }
  return list;
}

/** The arrow's curve and its label's place. */
function arrowShape(o: ArrowSpec) {
  const a = pos[o.from]!,
    b = pos[o.to]!,
    dx = b[0] - a[0],
    dy = b[1] - a[1],
    L = Math.sqrt(dx * dx + dy * dy) || 1;
  const ux = dx / L,
    uy = dy / L,
    s0 = Math.min(17, L * 0.2),
    s1 = Math.min(22, L * 0.24);
  const x1 = a[0] + ux * s0,
    y1 = a[1] + 3 + uy * s0,
    x2 = b[0] - ux * s1,
    y2 = b[1] + 3 - uy * s1;
  // A gentle bend keeps opposing arrows apart.
  const bend = Math.min(14, L * 0.15),
    mx = (x1 + x2) / 2 - uy * bend,
    my = (y1 + y2) / 2 + ux * bend;
  return {
    d: `M${x1.toFixed(1)},${y1.toFixed(1)} Q${mx.toFixed(1)},${my.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`,
    lx: (x1 + 2 * mx + x2) / 4,
    ly: (y1 + 2 * my + y2) / 4,
  };
}

/** Everything inside g#arrows: the faint ones first, in a group of their own, then the rest; labels above lines. */
export function Arrows({ G }: { G: GameState }) {
  const lines = { faint: [] as JSX.Element[], bold: [] as JSX.Element[] },
    labels = { faint: [] as JSX.Element[], bold: [] as JSX.Element[] };
  for (const o of arrowList(G)) {
    const { d, lx, ly } = arrowShape(o),
      atk = o.atk != null ? o.atk : G.provinces[o.to]!.owner !== G.player,
      layer = o.faint ? 'faint' : 'bold';
    lines[layer].push(
      <>
        {/* Orders given (not drafts) are inked in along their path when they first appear. */}
        <path class={`arrow halo${o.draft ? '' : ' draw'}`} d={d} pathLength={o.draft ? undefined : 1} />
        <path
          class={`arrow ${atk ? 'atk' : 'mv'}${o.draft ? '' : ' draw'}`}
          d={d}
          pathLength={o.draft ? undefined : 1}
          marker-end={`url(#${atk ? 'ahAtk' : 'ahMv'})`}
          stroke-dasharray={o.draft ? '6 5' : undefined}
        />
      </>,
    );
    if (!o.quiet) {
      const w = String(o.men).length * 8 + 10;
      labels[layer].push(
        <g class="arrowlbl">
          <rect
            x={(lx - w / 2).toFixed(1)}
            y={(ly - 9).toFixed(1)}
            width={w}
            height="18"
            rx="9"
            stroke={(o.color && shade(o.color)) || (atk ? '#b23a2e' : '#2f6db5')}
            style={o.color ? 'stroke-width:3px' : undefined}
          />
          <text x={lx.toFixed(1)} y={ly.toFixed(1)}>
            {o.men}
          </text>
        </g>,
      );
    }
  }
  return (
    <>
      {lines.faint.length ? (
        <g class="faint">
          {lines.faint}
          {labels.faint}
        </g>
      ) : null}
      {lines.bold}
      {labels.bold}
    </>
  );
}

/** A compass rose in the open Atlantic, drawn as the engraver would: an eight-point star in two inks inside a ring. */
function Compass({ x, y, r }: { x: number; y: number; r: number }) {
  const point = (deg: number, len: number, w: number) => {
    const a = (deg * Math.PI) / 180,
      tx = x + Math.sin(a) * len,
      ty = y - Math.cos(a) * len,
      lx = x + Math.sin(a - Math.PI / 2) * w,
      ly = y - Math.cos(a - Math.PI / 2) * w,
      rx = x + Math.sin(a + Math.PI / 2) * w,
      ry = y - Math.cos(a + Math.PI / 2) * w;
    // Each point is two half-blades, one dark and one light, so the star reads as raised.
    return [`M${x},${y} L${lx},${ly} L${tx},${ty} Z`, `M${x},${y} L${rx},${ry} L${tx},${ty} Z`];
  };
  const blades = [45, 135, 225, 315].map((d) => point(d, r * 0.62, r * 0.1)).concat([0, 90, 180, 270].map((d) => point(d, r, r * 0.15)));
  return (
    <g class="compass" aria-hidden="true">
      <circle class="ring" cx={x} cy={y} r={r * 0.78} />
      <circle class="ring" cx={x} cy={y} r={r * 0.72} />
      {blades.map(([dark, light]) => (
        <>
          <path class="dark" d={dark} />
          <path class="light" d={light} />
        </>
      ))}
      <text x={x} y={y - r - 8}>
        N
      </text>
    </g>
  );
}
