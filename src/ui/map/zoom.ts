// Map zoom and pan: pinch, drag, wheel, buttons, keys, and gliding between views.
import EGEO from '../../data/geometry.ts';
import type { FactionId, ProvIndex } from '../../engine/types.ts';
import { $, S } from '../core.ts';

const pos = EGEO.pos as [number, number][];

/** The view (x, y and width in map units), the pointers down, and the state of a drag, pinch or glide. */
interface PanZoom {
  v: { x: number; y: number; w: number };
  pts: Record<string, { x: number; y: number }>;
  drag: boolean;
  /** The pointer moved enough since it went down to be a drag, not a click. */
  moved: boolean;
  /** The whole map is in view. */
  full?: boolean;
  start?: { x: number; y: number };
  anim?: number;
  animEnd?: ReturnType<typeof setTimeout>;
}

// The view is a window onto the 1600 x 1200 map. Pinch or drag on touch, ctrl-wheel or
// trackpad pinch on a computer, and the buttons in the corner everywhere.
export const MW = 1600,
  MH = 1200,
  PZ: PanZoom = { v: { x: 0, y: 0, w: MW }, pts: {}, drag: false, moved: false };
// The map element can be taller than 4:3 on phones (more sea top and bottom) or wider on
// laptop screens, where the window height caps it (more sea left and right).
export function aspect() {
  var m = $('map');
  return m.clientWidth && m.clientHeight ? m.clientHeight / m.clientWidth : MH / MW;
}
// The widest view: the whole map, whatever shape the element is.
export function fullW() {
  return Math.max(MW, MH / aspect());
}
export function setView(x: number, y: number, w: number) {
  var wMax = fullW();
  w = Math.max(MW / 6, Math.min(wMax, w));
  var h = w * aspect();
  // On phones the view may run past the south coast, so the orders sheet never hides it.
  var slack = window.innerWidth <= 760 ? h * 0.35 : 0;
  PZ.v = {
    x: w >= MW ? (MW - w) / 2 : Math.max(0, Math.min(MW - w, x)),
    y: h >= MH ? (MH - h) / 2 : Math.max(0, Math.min(MH - h + slack, y)),
    w: w,
  };
  PZ.full = w >= wMax - 0.5;
  $('map').setAttribute('viewBox', PZ.v.x.toFixed(1) + ' ' + PZ.v.y.toFixed(1) + ' ' + w.toFixed(1) + ' ' + h.toFixed(1));
}
// Zoom by factor k keeping the map point under (cx, cy) client pixels still.
export function zoomAt(k: number, cx: number, cy: number) {
  var r = $('map').getBoundingClientRect(),
    v = PZ.v,
    s = v.w / r.width;
  var mx = v.x + (cx - r.left) * s,
    my = v.y + (cy - r.top) * s,
    w = Math.max(MW / 6, Math.min(fullW(), v.w / k));
  var t = w / r.width;
  setView(mx - (cx - r.left) * t, my - (cy - r.top) * t, w);
}
// On phones the orders sheet covers the lower map, so lift a picked-up army into the top half.
export function keepInView(i: ProvIndex) {
  if (window.innerWidth > 760) return;
  let p = pos[i]!,
    v = PZ.v,
    h = v.w * aspect();
  if (v.w > MW * 0.4) {
    v = { x: 0, y: 0, w: MW * 0.4 };
    h = v.w * aspect();
  }
  setView(p[0] - v.w / 2, p[1] - h * 0.3, v.w);
  $('mapcard').scrollIntoView({ block: 'start', behavior: 'smooth' });
}
export function zoomCentre(k: number) {
  var r = $('map').getBoundingClientRect();
  zoomAt(k, r.left + r.width / 2, r.top + r.height / 2);
}
// Glide the view to (x, y, w) over a quarter of a second; a pinch, drag or wheel stops it.
export function stopGlide() {
  cancelAnimationFrame(PZ.anim!);
  clearTimeout(PZ.animEnd);
}
export function glideTo(x: number, y: number, w: number) {
  stopGlide();
  var a = { x: PZ.v.x, y: PZ.v.y, w: PZ.v.w };
  setView(x, y, w);
  var b = PZ.v;
  if (typeof window.matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  setView(a.x, a.y, a.w);
  var t0 = performance.now();
  PZ.animEnd = setTimeout(function () {
    cancelAnimationFrame(PZ.anim!);
    setView(b.x, b.y, b.w);
  }, 320); // lands even where frames are paused
  (function step(now: number) {
    var k = Math.min(1, (now - t0) / 260),
      e = 1 - Math.pow(1 - k, 3);
    setView(a.x + (b.x - a.x) * e, a.y + (b.y - a.y) * e, a.w + (b.w - a.w) * e);
    if (k < 1) PZ.anim = requestAnimationFrame(step);
    else clearTimeout(PZ.animEnd);
  })(t0);
}
// Bring province i into view when it is off screen or near the edge, keeping the zoom.
export function showProv(i: ProvIndex | null | undefined) {
  if (i == null || !pos[i]) return;
  var p = pos[i]!,
    v = PZ.v,
    h = v.w * aspect(),
    mx = v.w * 0.12,
    my = h * 0.12;
  if (p[0] > v.x + mx && p[0] < v.x + v.w - mx && p[1] > v.y + my && p[1] < v.y + h - my) return;
  glideTo(p[0] - v.w / 2, p[1] - h / 2, v.w);
}
export function homeView() {
  if (S.G && S.G.player && S.G.factions[S.G.player]!.alive) focusOn(S.G.player, true);
  else glideTo(0, 0, fullW());
}
// Frame a faction's provinces, for small screens where the whole map is too small to read.
export function focusOn(f: FactionId, glide?: boolean) {
  var xs: number[] = [],
    ys: number[] = [];
  S.G.provinces.forEach(function (p, i) {
    if (p.owner === f) {
      xs.push(pos[i]![0]);
      ys.push(pos[i]![1]);
    }
  });
  if (!xs.length) return glide ? glideTo(0, 0, fullW()) : setView(0, 0, fullW());
  var x0 = Math.min.apply(null, xs),
    x1 = Math.max.apply(null, xs),
    y0 = Math.min.apply(null, ys),
    y1 = Math.max.apply(null, ys);
  var narrow = $('mapcard').clientWidth < 700; // a phone: closer in, with less margin round the realm
  var w = narrow
    ? Math.max(MW / 5, x1 - x0 + 240, (y1 - y0 + 200) / aspect())
    : Math.max(MW / 3.2, x1 - x0 + 420, (y1 - y0 + 320) / aspect());
  (glide ? glideTo : setView)((x0 + x1) / 2 - w / 2, (y0 + y1) / 2 - (w * aspect()) / 2, w);
}
export function initZoom(svg: Element) {
  svg.addEventListener('pointerdown', function (ev: Event) {
    const e = ev as PointerEvent;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    stopGlide();
    PZ.pts[e.pointerId] = { x: e.clientX, y: e.clientY };
    PZ.start = { x: e.clientX, y: e.clientY };
    PZ.moved = false;
  });
  window.addEventListener('pointermove', function (e) {
    var p = PZ.pts[e.pointerId];
    if (!p) return;
    var ids = Object.keys(PZ.pts),
      r = svg.getBoundingClientRect(),
      s = PZ.v.w / r.width;
    if (ids.length === 2) {
      var o = PZ.pts[ids[0] === String(e.pointerId) ? ids[1]! : ids[0]!]!;
      var d0 = Math.hypot(p.x - o.x, p.y - o.y),
        d1 = Math.hypot(e.clientX - o.x, e.clientY - o.y);
      if (d0 > 0) zoomAt(d1 / d0, (e.clientX + o.x) / 2, (e.clientY + o.y) / 2);
      PZ.moved = true;
    } else if (ids.length === 1) {
      if (!PZ.moved && Math.hypot(e.clientX - PZ.start!.x, e.clientY - PZ.start!.y) < 8) return;
      if (PZ.full) return; // nothing to pan at full size
      PZ.moved = PZ.drag = true;
      svg.classList.add('panning');
      $('tip').hidden = true;
      setView(PZ.v.x - (e.clientX - p.x) * s, PZ.v.y - (e.clientY - p.y) * s, PZ.v.w);
    }
    p.x = e.clientX;
    p.y = e.clientY;
  });
  var end = function (e: PointerEvent) {
    delete PZ.pts[e.pointerId];
    if (!Object.keys(PZ.pts).length) {
      PZ.drag = false;
      svg.classList.remove('panning');
    }
  };
  window.addEventListener('pointerup', end);
  window.addEventListener('pointercancel', end);
  svg.addEventListener(
    'wheel',
    function (ev: Event) {
      const e = ev as WheelEvent;
      if (!e.ctrlKey && window.innerWidth <= 1080) return; // in one column, plain scrolling still scrolls the page
      e.preventDefault();
      stopGlide();
      var dy = e.deltaMode === 1 ? e.deltaY * 30 : e.deltaY;
      zoomAt(Math.exp(-dy / (e.ctrlKey ? 200 : 500)), e.clientX, e.clientY);
    },
    { passive: false },
  );
  document.querySelector('.zoomctl')!.addEventListener('click', function (e) {
    var b = (e.target as Element).closest('[data-zoom]'),
      z = b && b.getAttribute('data-zoom');
    stopGlide();
    if (z === 'in') zoomCentre(1.5);
    else if (z === 'out') zoomCentre(1 / 1.5);
    else if (z === 'fit') glideTo(0, 0, fullW());
    else if (z === 'home') homeView();
  });
}
