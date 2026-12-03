// Builds src/data/geometry.json from Natural Earth land and the province seats in src/data.
//
//   npm run build-geo              rewrite src/data/geometry.json
//   npm run build-geo -- --report  compare the borders found with the hand list in src/data, and check the extent
//   npm run build-geo -- --out f   write somewhere else
//
// The land is Natural Earth 1:50m (public domain) as packaged by world-atlas@2 (land-50m.json),
// with coordinates rounded to 3 decimals: that is the input the shipped map was drawn from.
//
// 1. Projects the coastline onto a 1600 x 1200 board.
// 2. Rasterises the land and grows every province outward from its seat,
//    travelling over land only (with a little noise so borders wander).
//    Provinces therefore never jump across a sea.
// 3. Traces each province back into an outline and derives which provinces
//    share a land border.
//
// Ported from the original build_geo.js (git show 2d82158:game/build_geo.js); the arithmetic is unchanged,
// and tests/data/geometry.test.ts checks the output still matches geometry.json byte for byte.
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { parseArgs } from 'node:util';
import { contours } from 'd3-contour';
import { geoConicConformal } from 'd3-geo';
import pc, { type Polygon } from 'polygon-clipping';
import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import type { Geometry } from '../src/data/geometry.ts';
import DATA from '../src/data/index.ts';

type Pt = [number, number];
type Ring = Pt[];

// Every land polygon, as a list of rings of [lon, lat] rounded to 3 decimals.
function landPolygons(): Ring[][] {
  const file = createRequire(import.meta.url).resolve('world-atlas/land-50m.json');
  const topo = JSON.parse(readFileSync(file, 'utf8')) as Topology<{ land: GeometryCollection }>;
  const round = (v: number) => Math.round(v * 1000) / 1000;
  const out: Ring[][] = [];
  for (const { geometry: g } of feature(topo, topo.objects.land).features) {
    const polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
    for (const poly of polys) out.push(poly.map((r) => r.map((p): Pt => [round(p[0]!), round(p[1]!)])));
  }
  return out;
}

/** Draws the map. Pure: returns the geometry and a report rather than writing anything. */
export function buildGeometry() {
  const LANDGEO = landPolygons();

  const W = 1600,
    H = 1200,
    CELL = 1.5;
  const proj = geoConicConformal()
    .parallels([38, 56])
    .rotate([-17, 0])
    .fitExtent(
      [
        [0, 0],
        [W, H],
      ],
      {
        type: 'MultiPoint',
        coordinates: [
          [-10.2, 38.7],
          [-9.6, 43.6],
          [-3.5, 59.4],
          [44.3, 46],
          [44.3, 39.5],
          [31, 30.0],
          [20, 30.4],
        ],
      },
    );
  const project = (p: Pt) => proj(p) as Pt;

  // The Sahara south of this line is scenery, so the North African provinces stay coastal.
  const DESERT: Pt[] = [
    [-20, 31.0],
    [-8, 31.3],
    [-2, 32.6],
    [3, 33.5],
    [8, 33.3],
    [10.5, 32.7],
    [13, 31.7],
    [16, 30.6],
    [17.5, 30.0],
    [19.5, 29.7],
    [21.5, 30.4],
    [25, 30.6],
    [28.5, 30.0],
    [29.6, 29.6],
    [29.6, 20],
    [-20, 20],
  ];
  // Islands too small to click are scaled up around their seat: [province, scale, shift x, shift y].
  const ENLARGE: [string, number, number, number][] = [
    ['malta', 5.5, 0, 14],
    ['rhodes', 2.6, -18, 18],
  ];

  function ringArea(r: Ring) {
    let a = 0;
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j]![0] + r[i]![0]) * (r[j]![1] - r[i]![1]);
    return Math.abs(a / 2);
  }

  // Douglas-Peucker on a closed ring.
  function simplify(r: Ring, tol: number) {
    if (r.length < 8) return r;
    const keep = new Uint8Array(r.length);
    keep[0] = keep[r.length - 1] = 1;
    const mid = Math.floor(r.length / 2);
    keep[mid] = 1;
    function dp(a: number, b: number) {
      const [ax, ay] = r[a]!,
        [bx, by] = r[b]!,
        dx = bx - ax,
        dy = by - ay,
        L = Math.hypot(dx, dy) || 1e-9;
      let best = -1,
        bd = tol;
      for (let i = a + 1; i < b; i++) {
        const d = Math.abs(dy * r[i]![0] - dx * r[i]![1] + bx * ay - by * ax) / L;
        if (d > bd) {
          bd = d;
          best = i;
        }
      }
      if (best >= 0) {
        keep[best] = 1;
        dp(a, best);
        dp(best, b);
      }
    }
    dp(0, mid);
    dp(mid, r.length - 1);
    return r.filter((_p, i) => keep[i]);
  }
  const round1 = (v: number) => Math.round(v * 10) / 10;
  function pathOf(mp: Ring[][], scale: number, tol: number) {
    let d = '';
    for (const poly of mp) {
      for (let r of poly) {
        if (scale !== 1) r = r.map((p) => [p[0] * scale, p[1] * scale]);
        r = simplify(r, tol);
        if (r.length < 4) continue;
        d += `M${r.map((p) => `${round1(p[0])},${round1(p[1])}`).join('L')}Z`;
      }
    }
    return d;
  }

  function inRing(pt: Pt, r: Ring) {
    let c = false;
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      if (r[i]![1] > pt[1] !== r[j]![1] > pt[1] && pt[0] < ((r[j]![0] - r[i]![0]) * (pt[1] - r[i]![1])) / (r[j]![1] - r[i]![1]) + r[i]![0])
        c = !c;
    }
    return c;
  }
  const P = DATA.provinces,
    n = P.length;
  const pos: Pt[] = P.map((p) => project([p[2], p[3]]));
  const problems: string[] = [];
  const seatOf: Record<string, number> = {};
  P.forEach((p, i) => {
    seatOf[p[0]] = i;
  });

  // 1. Project land, cut it to the board, keep only land that holds a province seat.
  const rect: Polygon = [
    [
      [0, 0],
      [W, 0],
      [W, H],
      [0, H],
      [0, 0],
    ],
  ];
  const masses: Ring[][] = [];
  let dropped = 0;
  for (const poly of LANDGEO) {
    const pr = poly.map((r) => r.map(project));
    for (let m of pc.intersection(pr as Polygon, rect) as Ring[][]) {
      if (ringArea(m[0]!) <= 4) continue;
      const seats = pos.filter((q) => inRing(q, m[0]!));
      if (!seats.length) {
        dropped++;
        continue;
      }
      for (const e of ENLARGE) {
        const c = pos[seatOf[e[0]]!]!;
        if (!inRing(c, m[0]!)) continue;
        m = m.map((r) => r.map((q): Pt => [c[0] + (q[0] - c[0]) * e[1] + e[2], c[1] + (q[1] - c[1]) * e[1] + e[3]]));
        pos[seatOf[e[0]]!] = [c[0] + e[2], c[1] + e[3]];
      }
      masses.push(m);
    }
  }

  // 2. Rasterise land (scanline, even-odd over every ring).
  const GW = Math.ceil(W / CELL),
    GH = Math.ceil(H / CELL),
    N = GW * GH;
  const land = new Uint8Array(N);
  const edges: [number, number, number, number][] = [];
  for (const m of masses)
    for (const r of m) for (let i = 0; i < r.length - 1; i++) edges.push([r[i]![0], r[i]![1], r[i + 1]![0], r[i + 1]![1]]);
  for (let row = 0; row < GH; row++) {
    const y = (row + 0.5) * CELL,
      xs: number[] = [];
    for (const E of edges) {
      if ((E[1] <= y && y < E[3]) || (E[3] <= y && y < E[1])) xs.push(E[0] + ((y - E[1]) * (E[2] - E[0])) / (E[3] - E[1]));
    }
    xs.sort((a, b) => a - b);
    for (let q = 0; q + 1 < xs.length; q += 2) {
      const c0 = Math.max(0, Math.ceil(xs[q]! / CELL - 0.5)),
        c1 = Math.min(GW - 1, Math.floor(xs[q + 1]! / CELL - 0.5));
      for (let col = c0; col <= c1; col++) land[row * GW + col] = 1;
    }
  }

  for (const e of ENLARGE) {
    const c = pos[seatOf[e[0]]!]!,
      isle = masses.filter((m) => inRing(c, m[0]!))[0]!;
    for (const m of masses) {
      if (m !== isle && pc.intersection(isle as Polygon, m as Polygon).length) problems.push(`${e[0]} overlaps other land after enlarging`);
    }
  }

  // Desert: land pixels inside the projected desert line become scenery.
  const desertPoly = DESERT.map(project);
  for (let dz = 0; dz < N; dz++) {
    if (land[dz] && inRing([((dz % GW) + 0.5) * CELL, (((dz / GW) | 0) + 0.5) * CELL], desertPoly)) land[dz] = 2;
  }

  // 3. Travel cost: smooth value noise so borders meander.
  const NG = 34;
  function lattice(x: number, y: number) {
    const v = Math.sin(x * 127.1 + y * 311.7 + 11.3) * 43758.5453;
    return v - Math.floor(v);
  }
  function noise(c: number, r: number) {
    const fx = c / NG,
      fy = r / NG,
      x0 = Math.floor(fx),
      y0 = Math.floor(fy);
    let tx = fx - x0,
      ty = fy - y0;
    tx = tx * tx * (3 - 2 * tx);
    ty = ty * ty * (3 - 2 * ty);
    const a = lattice(x0, y0),
      b = lattice(x0 + 1, y0),
      c2 = lattice(x0, y0 + 1),
      d = lattice(x0 + 1, y0 + 1);
    return (a * (1 - tx) + b * tx) * (1 - ty) + (c2 * (1 - tx) + d * tx) * ty;
  }
  const cost = new Float32Array(N);
  for (let r = 0; r < GH; r++)
    for (let c = 0; c < GW; c++) cost[r * GW + c] = 0.65 + 0.7 * noise(c, r) + 0.25 * noise(c * 3.1 + 500, r * 3.1 + 500);

  // 4. Grow provinces from their seats (multi-source Dijkstra over land).
  const label = new Int16Array(N).fill(-1),
    dist = new Float64Array(N).fill(Infinity);
  const heap: number[] = [],
    hd: number[] = [];
  function swap(a: number, b: number) {
    [heap[a], heap[b]] = [heap[b]!, heap[a]!];
    [hd[a], hd[b]] = [hd[b]!, hd[a]!];
  }
  function push(i: number, d: number) {
    heap.push(i);
    hd.push(d);
    let k = heap.length - 1;
    while (k > 0) {
      const p = (k - 1) >> 1;
      if (hd[p]! <= hd[k]!) break;
      swap(k, p);
      k = p;
    }
  }
  function pop() {
    const top = heap[0]!,
      last = heap.pop()!,
      ld = hd.pop()!;
    if (heap.length) {
      heap[0] = last;
      hd[0] = ld;
      let k = 0;
      for (;;) {
        const l = 2 * k + 1,
          rr = l + 1;
        let m = k;
        if (l < heap.length && hd[l]! < hd[m]!) m = l;
        if (rr < heap.length && hd[rr]! < hd[m]!) m = rr;
        if (m === k) break;
        swap(k, m);
        k = m;
      }
    }
    return top;
  }
  pos.forEach((p, i) => {
    const c = Math.floor(p[0] / CELL),
      r = Math.floor(p[1] / CELL);
    let found = -1;
    for (let rad = 0; rad < 16 && found < 0; rad++) {
      for (let dr = -rad; dr <= rad && found < 0; dr++)
        for (let dc = -rad; dc <= rad; dc++) {
          const cc = c + dc,
            rr = r + dr;
          if (cc >= 0 && rr >= 0 && cc < GW && rr < GH && land[rr * GW + cc] === 1 && label[rr * GW + cc]! < 0) {
            found = rr * GW + cc;
            break;
          }
        }
    }
    if (found < 0) {
      problems.push(`seat in the sea: ${P[i]![0]}`);
      return;
    }
    label[found] = i;
    dist[found] = 0;
    push(found, 0);
  });
  // biome-ignore lint/suspicious/noApproximativeNumericConstant: 1.414, not Math.SQRT2, is what drew the shipped map
  const DIAG = 1.414;
  const NB: [number, number, number][] = [
    [1, 0, 1],
    [-1, 0, 1],
    [0, 1, 1],
    [0, -1, 1],
    [1, 1, DIAG],
    [1, -1, DIAG],
    [-1, 1, DIAG],
    [-1, -1, DIAG],
  ];
  while (heap.length) {
    const d0 = hd[0]!,
      cur = pop();
    if (d0 > dist[cur]!) continue;
    const cr = (cur / GW) | 0,
      cc0 = cur - cr * GW;
    for (const [dc, dr, step] of NB) {
      const c3 = cc0 + dc,
        r3 = cr + dr;
      if (c3 < 0 || r3 < 0 || c3 >= GW || r3 >= GH) continue;
      const j = r3 * GW + c3;
      if (land[j] !== 1) continue;
      const nd = d0 + (step * (cost[cur]! + cost[j]!)) / 2;
      if (nd < dist[j]!) {
        dist[j] = nd;
        label[j] = label[cur]!;
        push(j, nd);
      }
    }
  }

  // 5. Land with no seat (small islands): give it to the nearest province, or leave it as scenery.
  const visited = new Uint8Array(N);
  for (let s = 0; s < N; s++) {
    if (land[s] !== 1 || label[s]! >= 0 || visited[s]) continue;
    const comp = [s];
    let k2 = 0;
    visited[s] = 1;
    while (k2 < comp.length) {
      const u = comp[k2++]!,
        ur = (u / GW) | 0,
        uc = u - ur * GW;
      for (let t = 0; t < 4; t++) {
        const vc = uc + NB[t]![0],
          vr = ur + NB[t]![1],
          v = vr * GW + vc;
        if (vc >= 0 && vr >= 0 && vc < GW && vr < GH && land[v] === 1 && label[v]! < 0 && !visited[v]) {
          visited[v] = 1;
          comp.push(v);
        }
      }
    }
    const px = (s % GW) * CELL,
      py = ((s / GW) | 0) * CELL;
    let best = -2,
      bd = 400;
    pos.forEach((p, i) => {
      const dd = Math.hypot(p[0] - px, p[1] - py);
      if (dd < bd) {
        bd = dd;
        best = i;
      }
    });
    for (const u of comp) label[u] = best;
  }

  // 6. Land borders, counted in raster cells.
  const touch: Record<string, number> = {};
  for (let r = 0; r < GH; r++)
    for (let c = 0; c < GW; c++) {
      const a = label[r * GW + c]!;
      if (a < 0) continue;
      for (const [oc, or] of [
        [1, 0],
        [0, 1],
      ] as const) {
        const c4 = c + oc,
          r4 = r + or;
        if (c4 >= GW || r4 >= GH) continue;
        const b = label[r4 * GW + c4]!;
        if (b >= 0 && b !== a) {
          const key = a < b ? `${a}-${b}` : `${b}-${a}`;
          touch[key] = (touch[key] || 0) + 1;
        }
      }
    }
  const borders = Object.keys(touch)
    .filter((k) => touch[k]! >= 4)
    .map((k) => {
      const [a, b] = k.split('-');
      return `${P[+a!]![0]}-${P[+b!]![0]}`;
    });

  // 7. Outlines.
  const contour = contours().size([GW, GH]).thresholds([0.5]);
  const vals = new Float64Array(N);
  function traced(): Ring[][] {
    return contour(vals as unknown as number[])[0]!.coordinates as unknown as Ring[][];
  }
  function outline(id: number) {
    for (let z = 0; z < N; z++) vals[z] = label[z] === id ? 1 : 0;
    return traced();
  }
  const prov: string[] = [];
  for (let i = 0; i < n; i++) {
    const mp = outline(i);
    if (!mp.length) problems.push(`no land for ${P[i]![0]}`);
    prov.push(pathOf(mp, CELL, 0.45));
  }

  const desert = (() => {
    for (let z = 0; z < N; z++) vals[z] = land[z] === 2 ? 1 : 0;
    return pathOf(traced(), CELL, 0.45);
  })();
  const geo: Geometry = {
    W,
    H,
    pos: pos.map((p): Pt => [Math.round(p[0]), Math.round(p[1])]),
    prov,
    coast: pathOf(masses, 1, 0.3),
    scenery: pathOf(outline(-2), CELL, 0.45),
    desert,
    desertLabel: project([4, 31]).map(Math.round) as Pt,
    borders,
  };
  return { geo, dropped, masses: masses.length, problems, project };
}

/** The file contents for a geometry, exactly as geometry.json is stored. */
export const geometryJson = (geo: Geometry) => `${JSON.stringify(geo)}\n`;

function main() {
  const { values } = parseArgs({ options: { report: { type: 'boolean' }, out: { type: 'string' } } });
  const { geo, dropped, masses, problems, project } = buildGeometry();
  if (values.report) {
    const pairs = (list: string[]) => {
      const set: Record<string, boolean> = {};
      for (const e of list) {
        const [a, b] = e.split('-');
        set[`${a}-${b}`] = set[`${b}-${a}`] = true;
      }
      return set;
    };
    const have = pairs(DATA.land),
      found = pairs(geo.borders);
    console.log(`dropped islands ${dropped}, land masses ${masses}, borders ${geo.borders.length} (hand list ${DATA.land.length})`);
    console.log(`NEW: ${geo.borders.filter((e) => !have[e]).join(' ')}`);
    console.log(`GONE: ${DATA.land.filter((e) => !found[e]).join(' ')}`);
    const checks: [string, number, number][] = [
      ['Lisbon', -9.1, 38.7],
      ['Cairo', 31.2, 30],
      ['Volga', 49, 55.8],
      ['Finland', 25.5, 62.3],
      ['Marrakesh', -8, 31.6],
    ];
    console.log(`extent check: ${checks.map((q) => `${q[0]} ${project([q[1], q[2]]).map(Math.round)}`).join(' | ')}`);
    console.log(problems.join('\n') || 'no problems');
    return;
  }
  const out = values.out ?? new URL('../src/data/geometry.json', import.meta.url).pathname;
  writeFileSync(out, geometryJson(geo));
  console.log(`wrote ${out}`);
  if (problems.length) console.log(problems.join('\n'));
}

if (import.meta.main) main();
