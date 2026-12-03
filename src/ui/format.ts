// @ts-nocheck: typed as each part moves to Preact
// Text helpers: escaping, numbers, faction chips and explanation tips.
import { E, R, S } from './core.ts';

export function esc(s) {
  return String(s).replace(/[&<>"]/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
  });
}
export function lum(hex) {
  var n = parseInt(hex.slice(1), 16);
  return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
}
export function color(f) {
  return f === R ? 'var(--rebel)' : S.G.factions[f].color;
}
export function year(t) {
  return 1087 + t * 2;
}
export function sw(f) {
  return (
    '<span class="sw" style="display:inline-block;vertical-align:-1px;background:' +
    (f === R ? '#8d8676' : S.G.factions[f].color) +
    '"></span>'
  );
}
export function pct(p) {
  return Math.round(p * 100) + '%';
}
// A chance as the player sees it: never certain either way.
export function oddsPct(p) {
  return Math.max(1, Math.min(99, Math.round(p * 100))) + '%';
}
export function menText(n) {
  return n + (n === 1 ? ' man' : ' men');
}
// Explanations live behind a dotted word or a small ?, shown on hover, on keyboard focus or on a tap.
export function tipq(label, text) {
  return '<span class="tipq" tabindex="0" data-tip="' + esc(text) + '">' + label + '</span>';
}
export function qm(text) {
  return '<span class="qm" tabindex="0" role="button" aria-label="' + esc(text) + '" data-tip="' + esc(text) + '">?</span>';
}
export function fchip(f) {
  return '<span class="sw fchip" style="background:' + (f === R ? '#8d8676' : S.G.factions[f].color) + '"></span>';
}
// Text made safe for the page, with a colour chip in front of every faction named in it.
export const PAINT = { G: null };
// A name that ends in a full stop, such as H.R.E., closes its sentence without a second one.
export function dots(s) {
  return s.replace(/([^.])\.\.(?=\s|$)/g, '$1.');
}
export function paint(text) {
  var G = S.G;
  if (PAINT.G !== G) {
    var by = {},
      names = [];
    G.order.forEach(function (f) {
      by[esc(G.factions[f].name)] = f;
    });
    by[esc(E.fname(G, R))] = R;
    for (var n in by) names.push(n);
    names.sort(function (a, b) {
      return b.length - a.length;
    });
    Object.assign(PAINT, {
      G: G,
      by: by,
      re: new RegExp(
        '(^|[^A-Za-z])(' +
          names
            .map(function (x) {
              return x.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&');
            })
            .join('|') +
          ')(?![A-Za-z])',
        'g',
      ),
    });
  }
  return dots(esc(text)).replace(PAINT.re, function (m, pre, name) {
    return pre + fchip(PAINT.by[name]) + name;
  });
}
// The allies of f who may come to its side if the player declares war on it.
export function alliesWarn(G, me, f) {
  var al = E.allies(G, f)
    .filter(function (x) {
      return x !== me && G.factions[x].alive && !E.atWar(G, me, x) && !E.allied(G, me, x);
    })
    .map(function (x) {
      return G.factions[x].name;
    });
  if (!al.length) return '';
  return (
    ' Their ' +
    (al.length > 1 ? 'allies ' + al.slice(0, -1).join(', ') + ' and ' + al[al.length - 1] : 'ally ' + al[0]) +
    ' may join the war against you.'
  );
}
export function payback(cost, gain) {
  return gain > 0 ? ', pays back in ' + turnsText(Math.ceil(cost / gain)) : '';
}
export function paybackTip(cost, gain) {
  return gain > 0 ? 'Pays back in ' + turnsText(Math.ceil(cost / gain)) : '';
}
export function row(k, v) {
  return '<div class="row"><span>' + k + '</span><span class="num">' + v + '</span></div>';
}

// The road for a march to a province of yours that is not next door, or null: a neighbour is an ordinary order.
export function farRoad(G, from, to) {
  return G.player && G.provinces[from].adj.indexOf(to) < 0 ? E.roadThrough(G, G.player, from, to) : null;
}
export function turnsText(n) {
  return n + (n === 1 ? ' turn' : ' turns');
}
export function nameList(G, ids) {
  var n = ids.map(function (i) {
    return G.provinces[i].name;
  });
  return n.length > 1 ? n.slice(0, -1).join(', ') + ' and ' + n[n.length - 1] : n[0] || '';
}
// Words for an order that is one step of a longer march.
export function marchNote(G, o) {
  var m = o.march != null ? E.marchById(G, o.march) : null;
  return m ? 'marching on to ' + G.provinces[m.to].name + ', ' + turnsText(m.left) + ' away' : '';
}

// War, Ally or Truce: how the player stands with f (an HTML string until its users move to Preact).
export function relChip(G, me, f) {
  if (!me || f === me) return '';
  if (E.atWar(G, me, f)) return '<span class="chip war">War</span>';
  if (E.allied(G, me, f)) return '<span class="chip ally">Ally</span>';
  var k = me < f ? me + '|' + f : f + '|' + me;
  if (G.truces[k]) return '<span class="chip truce">Truce</span>';
  return '';
}
