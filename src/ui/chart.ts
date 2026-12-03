// @ts-nocheck: typed as each part moves to Preact
// The Provinces held chart.
import { $, E, R, S } from './core.ts';
import { esc, year } from './format.ts';

export function renderChart() {
  var G = S.G,
    svg = $('chart'),
    W = svg.clientWidth || 800,
    H = 180;
  svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
  var m = { l: 30, r: 10, t: 8, b: 22 };
  var hist = G.history,
    maxT = Math.max(20, hist[hist.length - 1].turn);
  var maxY = 10;
  hist.forEach(function (h) {
    G.order.forEach(function (f) {
      maxY = Math.max(maxY, h.sizes[f]);
    });
  });
  maxY = Math.ceil(maxY / 10) * 10;
  var x = function (t) {
    return m.l + ((W - m.l - m.r) * t) / maxT;
  };
  var y = function (v) {
    return m.t + (H - m.t - m.b) * (1 - v / maxY);
  };
  var s = '';
  for (var v = 0; v <= maxY; v += maxY / 5)
    s +=
      '<line class="grid" x1="' +
      m.l +
      '" x2="' +
      (W - m.r) +
      '" y1="' +
      y(v) +
      '" y2="' +
      y(v) +
      '"/><text x="' +
      (m.l - 6) +
      '" y="' +
      (y(v) + 4) +
      '" text-anchor="end">' +
      v +
      '</text>';
  var step = maxT > 200 ? 50 : maxT > 80 ? 20 : 10;
  for (var t = 0; t <= maxT; t += step)
    s += '<text x="' + x(t) + '" y="' + (H - 6) + '" text-anchor="middle">' + (t ? 'T' + t : 'Start') + '</text>';
  var stride = Math.max(1, Math.floor(hist.length / 400));
  G.order.forEach(function (f) {
    var pts = [];
    for (var i = 0; i < hist.length; i += stride) pts.push(x(hist[i].turn).toFixed(1) + ',' + y(hist[i].sizes[f]).toFixed(1));
    var last = hist[hist.length - 1];
    pts.push(x(last.turn).toFixed(1) + ',' + y(last.sizes[f]).toFixed(1));
    var cls = 'series' + (S.hoverF && S.hoverF !== f ? ' dim' : '');
    s +=
      '<polyline class="' +
      cls +
      '" stroke="' +
      G.factions[f].color +
      '" points="' +
      pts.join(' ') +
      '"' +
      (S.hoverF === f ? ' style="stroke-width:3.5"' : '') +
      '/>';
  });
  s += '<line class="cross" id="cross" y1="' + m.t + '" y2="' + (H - m.b) + '" visibility="hidden"/>';
  s += '<rect id="chartHit" x="' + m.l + '" y="0" width="' + (W - m.l - m.r) + '" height="' + H + '" fill="transparent"/>';
  svg.innerHTML = s;
  svg.__scale = { x: x, maxT: maxT, m: m, W: W };
}
export function onChartMove(e) {
  var G = S.G,
    svg = $('chart'),
    sc = svg.__scale;
  if (!sc) return;
  var box = svg.getBoundingClientRect(),
    px = e.clientX - box.left;
  var t = Math.round(((px - sc.m.l) / (sc.W - sc.m.l - sc.m.r)) * sc.maxT);
  var h = G.history
    .filter(function (q) {
      return q.turn <= t;
    })
    .pop();
  if (!h) return;
  var cr = $('cross');
  cr.setAttribute('x1', sc.x(h.turn));
  cr.setAttribute('x2', sc.x(h.turn));
  cr.setAttribute('visibility', 'visible');
  var rows = G.order
    .filter(function (f) {
      return h.sizes[f] > 0;
    })
    .sort(function (a, b) {
      return h.sizes[b] - h.sizes[a];
    });
  var tip = $('ctip');
  tip.innerHTML =
    '<div><b>Turn ' +
    h.turn +
    '</b><span class="hint">' +
    year(h.turn) +
    '</span></div>' +
    rows
      .map(function (f) {
        return (
          '<div><span class="n"><span class="sw" style="background:' +
          G.factions[f].color +
          '"></span>' +
          esc(G.factions[f].name) +
          '</span><span class="num">' +
          h.sizes[f] +
          '</span></div>'
        );
      })
      .join('') +
    '<div><span class="n hint">Rebels</span><span class="num">' +
    h.sizes[R] +
    '</span></div>' +
    hegTip(G, h);
  tip.hidden = false;
  var pbox = svg.parentNode.getBoundingClientRect();
  var left = e.clientX - pbox.left + 14;
  if (left + 190 > pbox.width) left -= 210;
  tip.style.left = left + 'px';
  tip.style.top = '10px';
}

// How close the top earner was to becoming hegemon at a point in the history.
// How the rules name the balance-of-power gate: the top earner (gate 1) or a lead of N times the next earner.
export function gateWords(C, top, lead) {
  return C.balanceRatio > 1 ? lead.replace('N', C.balanceRatio) : top;
}
export function hegTip(G, h) {
  if (G.difficulty === 'easy' || !h.topEarner || !G.factions[h.topEarner]) return '';
  var C = E.CFG;
  var t =
    '<div class="hgt hint" style="display:block;max-width:190px">Top earner ' +
    esc(G.factions[h.topEarner].name) +
    ': ' +
    Math.round(h.topShare * 100) +
    '% of income' +
    (h.topRatio != null ? ', ' + Math.min(h.topRatio, 9.99).toFixed(2) + '× the next' : '') +
    '. Pressure builds from ' +
    Math.round(C.balanceLow * 100) +
    '% to ' +
    Math.round(C.balanceHigh * 100) +
    '%' +
    gateWords(C, ' on the top earner.', ', at N× or more.') +
    (h.alarm ? ' It stood at ' + Math.round(h.alarm * 50) + '% of full force.' : '') +
    '</div>';
  if (h.hegemon) t += '<div><b>Hegemon: ' + esc(G.factions[h.hegemon].name) + '</b></div>';
  return t;
}
