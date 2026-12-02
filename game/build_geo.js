// Builds geometry.js from Natural Earth land polygons and the province seats.
// jsc build_geo.js -- <d3.min.js> <polygon-clipping.js> <land_eu.json> [report]
//
// 1. Projects the coastline onto a 1600 x 1200 board.
// 2. Rasterises the land and grows every province outward from its seat,
//    travelling over land only (with a little noise so borders wander).
//    Provinces therefore never jump across a sea.
// 3. Traces each province back into an outline and derives which provinces
//    share a land border.
var A = arguments;
load(A[0]); load(A[1]); load('data.js');
var LANDGEO = JSON.parse(readFile(A[2]));
var REPORT = A[3] === 'report';
var pc = polygonClipping;

var W = 1600, H = 1200, CELL = 1.5;
var proj = d3.geoConicConformal().parallels([38, 56]).rotate([-17, 0])
  .fitExtent([[0, 0], [W, H]], { type: 'MultiPoint', coordinates: [
    [-10.2, 38.7], [-9.6, 43.6], [-3.5, 59.4], [44.3, 46], [44.3, 39.5], [31, 30.0], [20, 30.4]] });

// The Sahara south of this line is scenery, so the North African provinces stay coastal.
var DESERT = [[-20, 31.0], [-8, 31.3], [-2, 32.6], [3, 33.5], [8, 33.3], [10.5, 32.7], [13, 31.7], [16, 30.6], [17.5, 30.0], [19.5, 29.7],
  [21.5, 30.4], [25, 30.6], [28.5, 30.0], [29.6, 29.6], [29.6, 20], [-20, 20]];
// Islands too small to click are scaled up around their seat: [province, scale, shift x, shift y].
var ENLARGE = [['malta', 5.5, 0, 14], ['rhodes', 2.6, -18, 18]];

function rng(seed) {
  return function () {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function ringArea(r) { var a = 0; for (var i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j][0] + r[i][0]) * (r[j][1] - r[i][1]); return Math.abs(a / 2); }

// Douglas-Peucker on a closed ring.
function simplify(r, tol) {
  if (r.length < 8) return r;
  var keep = new Uint8Array(r.length); keep[0] = keep[r.length - 1] = 1;
  var mid = Math.floor(r.length / 2); keep[mid] = 1;
  function dp(a, b) {
    var ax = r[a][0], ay = r[a][1], bx = r[b][0], by = r[b][1], dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1e-9;
    var best = -1, bd = tol;
    for (var i = a + 1; i < b; i++) {
      var d = Math.abs(dy * r[i][0] - dx * r[i][1] + bx * ay - by * ax) / L;
      if (d > bd) { bd = d; best = i; }
    }
    if (best >= 0) { keep[best] = 1; dp(a, best); dp(best, b); }
  }
  dp(0, mid); dp(mid, r.length - 1);
  return r.filter(function (p, i) { return keep[i]; });
}
function pathOf(mp, scale, tol) {
  var d = '';
  mp.forEach(function (poly) { poly.forEach(function (r) {
    if (scale !== 1) r = r.map(function (p) { return [p[0] * scale, p[1] * scale]; });
    r = simplify(r, tol);
    if (r.length < 4) return;
    d += 'M' + r.map(function (p) { return (Math.round(p[0] * 10) / 10) + ',' + (Math.round(p[1] * 10) / 10); }).join('L') + 'Z';
  }); });
  return d;
}

function inRing(pt, r) {
  var c = false;
  for (var i = 0, j = r.length - 1; i < r.length; j = i++) {
    if ((r[i][1] > pt[1]) !== (r[j][1] > pt[1]) && pt[0] < (r[j][0] - r[i][0]) * (pt[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c;
  }
  return c;
}
var P = EDATA.provinces, n = P.length;
var pos = P.map(function (p) { return proj([p[2], p[3]]); });
var problems = [];
var seatOf = {}; P.forEach(function (p, i) { seatOf[p[0]] = i; });

// 1. Project land, cut it to the board, keep only land that holds a province seat.
var rect = [[[0, 0], [W, 0], [W, H], [0, H], [0, 0]]];
var masses = [], dropped = 0;
LANDGEO.forEach(function (poly) {
  var pr = poly.map(function (r) { return r.map(function (p) { return proj(p); }); });
  pc.intersection(pr, rect).forEach(function (m) {
    if (ringArea(m[0]) <= 4) return;
    var seats = pos.filter(function (q) { return inRing(q, m[0]); });
    if (!seats.length) { dropped++; return; }
    ENLARGE.forEach(function (e) {
      var c = pos[seatOf[e[0]]];
      if (!inRing(c, m[0])) return;
      m = m.map(function (r) { return r.map(function (q) { return [c[0] + (q[0] - c[0]) * e[1] + e[2], c[1] + (q[1] - c[1]) * e[1] + e[3]]; }); });
      pos[seatOf[e[0]]] = [c[0] + e[2], c[1] + e[3]];
    });
    masses.push(m);
  });
});

// 2. Rasterise land (scanline, even-odd over every ring).
var GW = Math.ceil(W / CELL), GH = Math.ceil(H / CELL), N = GW * GH;
var land = new Uint8Array(N);
var edges = [];
masses.forEach(function (m) { m.forEach(function (r) { for (var i = 0; i < r.length - 1; i++) edges.push([r[i][0], r[i][1], r[i + 1][0], r[i + 1][1]]); }); });
for (var row = 0; row < GH; row++) {
  var y = (row + 0.5) * CELL, xs = [];
  for (var e = 0; e < edges.length; e++) {
    var E = edges[e];
    if ((E[1] <= y && y < E[3]) || (E[3] <= y && y < E[1])) xs.push(E[0] + (y - E[1]) * (E[2] - E[0]) / (E[3] - E[1]));
  }
  xs.sort(function (a, b) { return a - b; });
  for (var q = 0; q + 1 < xs.length; q += 2) {
    var c0 = Math.max(0, Math.ceil(xs[q] / CELL - 0.5)), c1 = Math.min(GW - 1, Math.floor(xs[q + 1] / CELL - 0.5));
    for (var col = c0; col <= c1; col++) land[row * GW + col] = 1;
  }
}

ENLARGE.forEach(function (e) {
  var c = pos[seatOf[e[0]]], isle = masses.filter(function (m) { return inRing(c, m[0]); })[0];
  masses.forEach(function (m) {
    if (m !== isle && pc.intersection(isle, m).length) problems.push(e[0] + ' overlaps other land after enlarging');
  });
});

// Desert: land pixels inside the projected desert line become scenery.
var desertPoly = DESERT.map(function (p) { return proj(p); });
for (var dz = 0; dz < N; dz++) {
  if (land[dz] && inRing([((dz % GW) + 0.5) * CELL, (((dz / GW) | 0) + 0.5) * CELL], desertPoly)) land[dz] = 2;
}

// 3. Travel cost: smooth value noise so borders meander.
var NG = 34;
function lattice(x, y) { var v = Math.sin(x * 127.1 + y * 311.7 + 11.3) * 43758.5453; return v - Math.floor(v); }
function noise(c, r) {
  var fx = c / NG, fy = r / NG, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
  tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty);
  var a = lattice(x0, y0), b = lattice(x0 + 1, y0), c2 = lattice(x0, y0 + 1), d = lattice(x0 + 1, y0 + 1);
  return (a * (1 - tx) + b * tx) * (1 - ty) + (c2 * (1 - tx) + d * tx) * ty;
}
var cost = new Float32Array(N);
for (var r2 = 0; r2 < GH; r2++) for (var c2 = 0; c2 < GW; c2++) cost[r2 * GW + c2] = 0.65 + 0.7 * noise(c2, r2) + 0.25 * noise(c2 * 3.1 + 500, r2 * 3.1 + 500);

// 4. Grow provinces from their seats (multi-source Dijkstra over land).
var label = new Int16Array(N).fill(-1), dist = new Float64Array(N).fill(Infinity);
var heap = [], hd = [];
function push(i, d) {
  heap.push(i); hd.push(d);
  var k = heap.length - 1;
  while (k > 0) { var p = (k - 1) >> 1; if (hd[p] <= hd[k]) break; swap(k, p); k = p; }
}
function swap(a, b) { var t = heap[a]; heap[a] = heap[b]; heap[b] = t; t = hd[a]; hd[a] = hd[b]; hd[b] = t; }
function pop() {
  var top = heap[0], last = heap.pop(), ld = hd.pop();
  if (heap.length) {
    heap[0] = last; hd[0] = ld;
    var k = 0;
    for (;;) {
      var l = 2 * k + 1, rr = l + 1, m = k;
      if (l < heap.length && hd[l] < hd[m]) m = l;
      if (rr < heap.length && hd[rr] < hd[m]) m = rr;
      if (m === k) break; swap(k, m); k = m;
    }
  }
  return top;
}
pos.forEach(function (p, i) {
  var c = Math.floor(p[0] / CELL), r = Math.floor(p[1] / CELL), found = -1;
  for (var rad = 0; rad < 16 && found < 0; rad++) {
    for (var dr = -rad; dr <= rad && found < 0; dr++) for (var dc = -rad; dc <= rad; dc++) {
      var cc = c + dc, rr = r + dr;
      if (cc >= 0 && rr >= 0 && cc < GW && rr < GH && land[rr * GW + cc] === 1 && label[rr * GW + cc] < 0) { found = rr * GW + cc; break; }
    }
  }
  if (found < 0) { problems.push('seat in the sea: ' + P[i][0]); return; }
  label[found] = i; dist[found] = 0; push(found, 0);
});
var NB = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
while (heap.length) {
  var d0 = hd[0], cur = pop();
  if (d0 > dist[cur]) continue;
  var cr = (cur / GW) | 0, cc0 = cur - cr * GW;
  for (var t = 0; t < 8; t++) {
    var c3 = cc0 + NB[t][0], r3 = cr + NB[t][1];
    if (c3 < 0 || r3 < 0 || c3 >= GW || r3 >= GH) continue;
    var j = r3 * GW + c3;
    if (land[j] !== 1) continue;
    var nd = d0 + NB[t][2] * (cost[cur] + cost[j]) / 2;
    if (nd < dist[j]) { dist[j] = nd; label[j] = label[cur]; push(j, nd); }
  }
}

// 5. Land with no seat (small islands): give it to the nearest province, or leave it as scenery.
var visited = new Uint8Array(N);
for (var s = 0; s < N; s++) {
  if (land[s] !== 1 || label[s] >= 0 || visited[s]) continue;
  var comp = [s], k2 = 0; visited[s] = 1;
  while (k2 < comp.length) {
    var u = comp[k2++], ur = (u / GW) | 0, uc = u - ur * GW;
    for (var t2 = 0; t2 < 4; t2++) {
      var vc = uc + NB[t2][0], vr = ur + NB[t2][1], v = vr * GW + vc;
      if (vc >= 0 && vr >= 0 && vc < GW && vr < GH && land[v] === 1 && label[v] < 0 && !visited[v]) { visited[v] = 1; comp.push(v); }
    }
  }
  var px = (s % GW) * CELL, py = ((s / GW) | 0) * CELL, best = -2, bd = 400;
  pos.forEach(function (p, i) { var dd = Math.hypot(p[0] - px, p[1] - py); if (dd < bd) { bd = dd; best = i; } });
  comp.forEach(function (u2) { label[u2] = best; });
}

// 6. Land borders, counted in raster cells.
var touch = {};
for (var rr2 = 0; rr2 < GH; rr2++) for (var cc2 = 0; cc2 < GW; cc2++) {
  var a = label[rr2 * GW + cc2];
  if (a < 0) continue;
  [[1, 0], [0, 1]].forEach(function (o) {
    var c4 = cc2 + o[0], r4 = rr2 + o[1];
    if (c4 >= GW || r4 >= GH) return;
    var b = label[r4 * GW + c4];
    if (b >= 0 && b !== a) { var key = a < b ? a + '-' + b : b + '-' + a; touch[key] = (touch[key] || 0) + 1; }
  });
}
var borders = Object.keys(touch).filter(function (k3) { return touch[k3] >= 4; }).map(function (k3) {
  var ab = k3.split('-'); return P[+ab[0]][0] + '-' + P[+ab[1]][0];
});

// 7. Outlines.
var contour = d3.contours().size([GW, GH]).thresholds([0.5]);
var vals = new Float64Array(N);
function outline(id) {
  for (var z = 0; z < N; z++) vals[z] = label[z] === id ? 1 : 0;
  return contour(vals)[0].coordinates;
}
var prov = [];
for (var pi = 0; pi < n; pi++) {
  var mp = outline(pi);
  if (!mp.length) problems.push('no land for ' + P[pi][0]);
  prov.push(pathOf(mp, CELL, 0.45));
}

if (REPORT) {
  var have = {};
  EDATA.land.forEach(function (e) { var ab = e.split('-'); have[ab[0] + '-' + ab[1]] = have[ab[1] + '-' + ab[0]] = true; });
  var dset = {}; borders.forEach(function (e) { var ab = e.split('-'); dset[ab[0] + '-' + ab[1]] = dset[ab[1] + '-' + ab[0]] = true; });
  print('dropped islands ' + dropped + ', land masses ' + masses.length + ', borders ' + borders.length + ' (hand list ' + EDATA.land.length + ')');
  print('NEW: ' + borders.filter(function (e) { return !have[e]; }).join(' '));
  print('GONE: ' + EDATA.land.filter(function (e) { return !dset[e]; }).join(' '));
  print('extent check: ' + [['Lisbon', -9.1, 38.7], ['Cairo', 31.2, 30], ['Volga', 49, 55.8], ['Finland', 25.5, 62.3], ['Marrakesh', -8, 31.6]].map(function (q) { var p = proj([q[1], q[2]]); return q[0] + ' ' + p.map(Math.round); }).join(' | '));
  print(problems.join('\n') || 'no problems');
} else {
  print('// Generated by build_geo.js from Natural Earth 1:50m land (public domain). Do not edit by hand.');
  print('var EGEO = ' + JSON.stringify({
    W: W, H: H,
    pos: pos.map(function (p) { return [Math.round(p[0]), Math.round(p[1])]; }),
    prov: prov,
    coast: pathOf(masses, 1, 0.3),
    scenery: pathOf(outline(-2), CELL, 0.45),
    desert: (function () { for (var z = 0; z < N; z++) vals[z] = land[z] === 2 ? 1 : 0; return pathOf(contour(vals)[0].coordinates, CELL, 0.45); })(),
    desertLabel: proj([4, 31]).map(Math.round),
    borders: borders
  }) + ';');
}
