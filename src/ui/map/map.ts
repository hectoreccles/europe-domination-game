// @ts-nocheck: typed as each part moves to Preact
// The map: provinces, badges, labels, arrows, hover and clicks.
import EGEO from '../../data/geometry.ts';
import { offerLand } from '../cards.ts';
import { $, D, E, R, S } from '../core.ts';
import { color, esc, farRoad, lum, row } from '../format.ts';
import { renderAll } from '../frame.ts';
import { SFX } from '../sound.ts';
import { moveAll } from './orders.ts';
import { initZoom, MH, MW, PZ } from './zoom.ts';

export const provEls = [],
  badgeEls = [],
  labelEls = [],
  pipEls = [];
export function buildMap() {
  var svg = $('map'),
    h = '',
    pos = EGEO.pos;
  h +=
    '<defs><marker id="ahAtk" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#b23a2e"/></marker>' +
    '<marker id="ahMv" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#2f6db5"/></marker>' +
    '<clipPath id="frameClip"><rect width="' +
    MW +
    '" height="' +
    MH +
    '"/></clipPath>' +
    // The coastline follows the frame where the land runs off the map; keep its strokes off those straight edges.
    '<clipPath id="strokeClip"><rect x="5" y="5" width="' +
    (MW - 10) +
    '" height="' +
    (MH - 10) +
    '"/></clipPath></defs>';
  h += '<rect class="margin" x="-9000" y="-9000" width="19600" height="19200"/>';
  h += '<g clip-path="url(#frameClip)">';
  h += '<rect width="' + MW + '" height="' + MH + '" fill="var(--sea)"/>';
  h += '<g clip-path="url(#strokeClip)"><path class="shallows" d="' + EGEO.coast + '"/></g>';
  h += '<path class="landbase" d="' + EGEO.coast + '"/><path class="scenery" d="' + EGEO.scenery + '"/>';
  h +=
    '<path class="desert" d="' +
    EGEO.desert +
    '"/><text class="desertlabel" x="' +
    EGEO.desertLabel[0] +
    '" y="' +
    EGEO.desertLabel[1] +
    '">Sahara</text>';
  EGEO.prov.forEach(function (d, i) {
    h += '<path class="prov" data-i="' + i + '" d="' + d + '"/>';
  });
  h += '<g clip-path="url(#strokeClip)"><path class="coasts" d="' + EGEO.coast + '"/></g>';
  var idx = {},
    land = {};
  D.provinces.forEach(function (p, i) {
    idx[p[0]] = i;
  });
  D.land.forEach(function (e) {
    land[e] = land[e.split('-').reverse().join('-')] = true;
  });
  D.sea.forEach(function (e) {
    if (land[e]) return;
    var ab = e.split('-'),
      a = pos[idx[ab[0]]],
      b = pos[idx[ab[1]]];
    h += '<line class="sealink" x1="' + a[0] + '" y1="' + a[1] + '" x2="' + b[0] + '" y2="' + b[1] + '"/>';
  });
  h += '<g id="rings"></g>';
  D.provinces.forEach(function (p, i) {
    h += '<text class="plabel" id="lbl' + i + '" x="' + pos[i][0] + '" y="' + (pos[i][1] - 18) + '">' + esc(p[1]) + '</text>';
    h +=
      '<g class="badge" id="bdg' +
      i +
      '" transform="translate(' +
      pos[i][0] +
      ',' +
      (pos[i][1] + 3) +
      ')"><circle r="14"/><text></text><text class="crownmk" x="13" y="-12" aria-hidden="true">♛</text></g>';
    h += '<g class="pips" id="pip' + i + '" transform="translate(' + (pos[i][0] - 14) + ',' + (pos[i][1] + 21) + ')">';
    for (var k = 0; k < E.CFG.levelMax; k++) h += '<rect x="' + k * 6 + '" width="4.5" height="4.5" rx="1"/>';
    h += '</g>';
  });
  h += '<g id="arrows"></g>';
  h += '</g><rect class="frame" width="' + MW + '" height="' + MH + '"/>';
  svg.innerHTML = h;
  provEls.splice(0, provEls.length, ...Array.prototype.slice.call(svg.querySelectorAll('.prov')));
  D.provinces.forEach(function (p, i) {
    badgeEls[i] = $('bdg' + i);
    labelEls[i] = $('lbl' + i);
    pipEls[i] = $('pip' + i).querySelectorAll('rect');
  });
  svg.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'mouse' && !PZ.drag) onMapHover(e);
  });
  svg.addEventListener('mouseleave', function () {
    $('tip').hidden = true;
  });
  svg.addEventListener('click', function (e) {
    if (PZ.moved) {
      PZ.moved = false;
      return;
    }
    onMapClick(e);
  });
  initZoom(svg);
}

export function renderMap() {
  var G = S.G,
    V = S.replay ? S.replay.view : null,
    dims = dimSet(G);
  G.provinces.forEach(function (p, i) {
    var owner = V ? V.owner[i] : p.owner,
      men = V ? V.men[i] : p.men,
      dim = !!(dims && dims[i]);
    var c = color(owner);
    provEls[i].style.fill = c;
    for (var k = 0; k < pipEls[i].length; k++) pipEls[i][k].setAttribute('class', k < p.level ? 'on' : '');
    var b = badgeEls[i],
      dark = owner !== R && lum(c) < 0.55;
    b.querySelector('circle').setAttribute('fill', owner === R ? '#8d8676' : c);
    var t = b.querySelector('text:not(.crownmk)');
    t.textContent = men;
    t.setAttribute('fill', owner === R || dark ? '#fff' : '#1c2329');
    b.querySelector('circle').setAttribute('r', men >= 100 ? 17.5 : 14);
    labelEls[i].setAttribute('class', 'plabel' + (dark ? ' dark' : '') + (dim ? ' dim' : ''));
    b.setAttribute('class', 'badge' + (dim ? ' dim' : '') + (!V && p.u.lead ? ' lead' : ''));
    $('pip' + i).setAttribute('class', 'pips' + (dim ? ' dim' : ''));
  });
  // Flash provinces that changed hands since the last draw.
  for (; S.logSeen < G.log.length; S.logSeen++) {
    var l = G.log[S.logSeen];
    if (l.type === 'capture' && l.where != null) {
      var el = provEls[l.where];
      el.classList.remove('flash');
      void el.getBBox();
      el.classList.add('flash');
    }
  }
  var rings = '';
  if (!S.replay)
    G.provinces.forEach(function (p, i) {
      if (p.plague > 0) rings += ring('plaguering', i);
    }); // the sick provinces
  if (G.offer && G.player && offerLand(G) != null) rings += ring('cardring', offerLand(G));
  if (S.replay) {
    if (S.replay.ring != null) rings += ring('selring war', S.replay.ring);
  } else if (S.moveFrom != null) {
    // Everything the picked-up army cannot reach is veiled.
    if (dims)
      dims.forEach(function (d, i) {
        if (d) rings += ring('veil', i);
      });
    rings += ring('selring', S.moveFrom);
    G.provinces[S.moveFrom].adj.forEach(function (j) {
      if (j !== S.moveTo) rings += ring(G.provinces[j].owner === G.player ? 'movering' : 'tgtring', j);
    });
    if (S.moveTo != null) {
      (farRoad(G, S.moveFrom, S.moveTo) || []).slice(2, -1).forEach(function (j) {
        rings += ring('movering', j);
      });
      rings += ring(G.provinces[S.moveTo].owner === G.player ? 'selring' : 'selring war', S.moveTo);
    }
  } else if (S.sel != null) rings += ring('selring', S.sel);
  $('rings').innerHTML = rings;
  renderArrows();
}

// While an army is picked up: which provinces it cannot go to. Null when nothing is picked up.
export function dimSet(G) {
  if (S.replay || S.moveFrom == null || !G.player) return null;
  var from = S.moveFrom,
    adj = G.provinces[from].adj;
  return G.provinces.map(function (p, i) {
    return !(i === from || adj.indexOf(i) >= 0 || (p.owner === G.player && farRoad(G, from, i)));
  });
}

// Your orders this turn, drawn as arrows with the number of men. While one of your provinces is under
// attack the arrows are the attacking armies; while the turn is played back, the battle being shown.
export function renderArrows() {
  var G = S.G,
    pos = EGEO.pos,
    h = '',
    lbl = '';
  var list = G.player ? E.ordersOf(G, G.player).slice() : [];
  // The road still ahead of a marching army is dashed, like an order not yet given.
  function road(rd, men, from) {
    for (var k = from; k < rd.length - 1; k++) list.push({ from: rd[k], to: rd[k + 1], men: men, draft: true, quiet: k > 0 });
  }
  if (G.player)
    E.marchesOf(G, G.player).forEach(function (m) {
      var rd = E.roadThrough(G, G.player, m.at, m.to);
      if (rd) road(rd, m.men, 1);
    });
  if (S.moveFrom != null && S.moveTo != null && S.moveMen > 0) {
    var far = farRoad(G, S.moveFrom, S.moveTo);
    if (far) road(far, S.moveMen, 0);
    else list.push({ from: S.moveFrom, to: S.moveTo, men: S.moveMen, draft: true });
  }
  if (S.replay)
    list = S.replay.road
      .filter(function (o) {
        return !S.replay.armies[o.k].gone;
      })
      .concat(S.replay.arrows);
  else if (G.pending && G.player) {
    var B = E.pendingBattle(G);
    if (B)
      B.attackers.forEach(function (a) {
        a.sources.forEach(function (x) {
          list.push({ from: x.p, to: B.where, men: x.men, atk: true, color: G.factions[a.f].color });
        });
      });
  }
  var hf = '',
    lf = '';
  list.forEach(function (o) {
    if (o.faint) {
      var h0 = h,
        l0 = lbl;
      h = '';
      lbl = '';
    }
    var a = pos[o.from],
      b = pos[o.to],
      dx = b[0] - a[0],
      dy = b[1] - a[1],
      L = Math.sqrt(dx * dx + dy * dy) || 1;
    var ux = dx / L,
      uy = dy / L,
      s0 = Math.min(17, L * 0.2),
      s1 = Math.min(22, L * 0.24);
    var x1 = a[0] + ux * s0,
      y1 = a[1] + 3 + uy * s0,
      x2 = b[0] - ux * s1,
      y2 = b[1] + 3 - uy * s1;
    // A gentle bend keeps opposing arrows apart.
    var bend = Math.min(14, L * 0.15),
      mx = (x1 + x2) / 2 - uy * bend,
      my = (y1 + y2) / 2 + ux * bend;
    var atk = o.atk != null ? o.atk : G.provinces[o.to].owner !== G.player,
      d =
        'M' + x1.toFixed(1) + ',' + y1.toFixed(1) + ' Q' + mx.toFixed(1) + ',' + my.toFixed(1) + ' ' + x2.toFixed(1) + ',' + y2.toFixed(1);
    h +=
      '<path class="arrow halo" d="' +
      d +
      '"/><path class="arrow ' +
      (atk ? 'atk' : 'mv') +
      '" d="' +
      d +
      '" marker-end="url(#' +
      (atk ? 'ahAtk' : 'ahMv') +
      ')"' +
      (o.draft ? ' stroke-dasharray="6 5"' : '') +
      '/>';
    var lx = (x1 + 2 * mx + x2) / 4,
      ly = (y1 + 2 * my + y2) / 4,
      w = String(o.men).length * 8 + 10;
    if (!o.quiet)
      lbl +=
        '<g class="arrowlbl"><rect x="' +
        (lx - w / 2).toFixed(1) +
        '" y="' +
        (ly - 9).toFixed(1) +
        '" width="' +
        w +
        '" height="18" rx="9" stroke="' +
        (o.color || (atk ? '#b23a2e' : '#2f6db5')) +
        '"' +
        (o.color ? ' style="stroke-width:3px"' : '') +
        '/><text x="' +
        lx.toFixed(1) +
        '" y="' +
        ly.toFixed(1) +
        '">' +
        o.men +
        '</text></g>';
    if (o.faint) {
      hf += h;
      lf += lbl;
      h = h0;
      lbl = l0;
    }
  });
  $('arrows').innerHTML = (hf ? '<g class="faint">' + hf + lf + '</g>' : '') + h + lbl;
}

export function ring(cls, i) {
  return '<path class="' + cls + '" d="' + EGEO.prov[i] + '"/>';
}
export function provFromEvent(e) {
  var t = e.target.closest && e.target.closest('.prov');
  return t ? +t.getAttribute('data-i') : null;
}

export function onMapHover(e) {
  var i = provFromEvent(e),
    tip = $('tip');
  if (i == null || S.replay) {
    tip.hidden = true;
    return;
  }
  var G = S.G,
    p = G.provinces[i];
  tip.innerHTML =
    '<h3>' +
    esc(p.name) +
    '</h3><div class="hint">' +
    esc(E.fname(G, p.owner)) +
    '</div>' +
    row('Army', p.men + (p.men ? ' · quality ' + p.q.toFixed(1) : '')) +
    row('Defence', Math.round(E.defenceOf(p, S.G))) +
    row('Development', p.level + ' of ' + E.CFG.levelMax) +
    row('Wealth', p.wealth) +
    row('Income', E.provIncome(p).toFixed(1) + ' gold');
  tip.hidden = false;
  var box = $('mapcard').getBoundingClientRect();
  var x = e.clientX - box.left + 14,
    y = e.clientY - box.top + 14;
  if (x + 200 > box.width) x -= 220;
  if (y + 150 > box.height) y -= 160;
  tip.style.left = x + 'px';
  tip.style.top = y + 'px';
}
// Clicking moves from province to province. While an army is picked up, clicking a neighbour
// or any province of yours that your own land reaches chooses where it goes.
export function onMapClick(e) {
  var i = provFromEvent(e),
    G = S.G;
  if (i == null || G.winner || G.pending || S.replay || G.offer) return;
  S.msg = '';
  S.report = null;
  S.dialog = null;
  if (S.moveFrom != null && i !== S.moveFrom && (G.provinces[S.moveFrom].adj.indexOf(i) >= 0 || farRoad(G, S.moveFrom, i))) {
    if (S.moveTo !== i) {
      S.moveTo = i;
      moveAll(G);
    }
    SFX.select();
  } else {
    if (S.moveFrom != null) SFX.cancel();
    else SFX.tick();
    S.moveFrom = null;
    S.moveTo = null;
    S.sel = i;
  }
  renderAll();
}
