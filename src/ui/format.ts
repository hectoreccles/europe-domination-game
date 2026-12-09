// Words and numbers as the page shows them, and a few lookups the map and the cards share.
import type { FactionId, GameState, Order, ProvIndex } from '../engine/types.ts';
import { E, R, S } from './core.ts';

/** How light a colour is, 0 to 1: a dark province takes white text. */
export function lum(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
}
/** Whether the page is drawn dark: the page's own choice (data-theme), else the system's. */
export function darkMode() {
  const t = document.documentElement.dataset.theme;
  return t ? t === 'dark' : typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: dark)').matches;
}
/** A faction colour as the page shows it: one too dark to stand out on the dark theme (the H.R.E.'s near-black) turns pale. */
export function shade(hex: string) {
  return darkMode() && lum(hex) < 0.2 ? '#c9ccd2' : hex;
}
/** A faction's colour on the map; rebels take the page's rebel colour. */
export function color(f: FactionId) {
  return f === R ? 'var(--rebel)' : shade(S.G.factions[f]!.color);
}
/** The year of a turn: two years a turn from AD 1087. */
export function year(t: number) {
  return 1087 + t * 2;
}
/** How long ago a time (ms since the epoch) was, in words: just now, 5 minutes ago, yesterday, 3 days ago, or a date. */
export function ago(at: number, now = Date.now()) {
  const s = Math.max(0, (now - at) / 1000),
    rtf = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });
  if (s < 60) return 'just now';
  if (s < 3600) return rtf.format(-Math.floor(s / 60), 'minute');
  if (s < 86400) return rtf.format(-Math.floor(s / 3600), 'hour');
  if (s < 7 * 86400) return rtf.format(-Math.floor(s / 86400), 'day');
  return new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}
export function pct(p: number) {
  return `${Math.round(p * 100)}%`;
}
/** A chance as the player sees it: never certain either way. */
export function oddsPct(p: number) {
  return `${Math.max(1, Math.min(99, Math.round(p * 100)))}%`;
}
/** A unit quality as the player reads it: a whole level. The exact average (merged troops) stays in the odds. */
export function qualText(q: number) {
  return String(Math.round(q));
}
/** Gold to one decimal, without a needless ".0": 3, 4.5, 1.7. */
export function goldText(x: number) {
  const r = Math.round(x * 10) / 10;
  return Number.isInteger(r) ? String(r) : r.toFixed(1);
}
export function menText(n: number) {
  return n + (n === 1 ? ' man' : ' men');
}
export function turnsText(n: number) {
  return n + (n === 1 ? ' turn' : ' turns');
}
/** A name that ends in a full stop, such as H.R.E., closes its sentence without a second one. */
export function dots(s: string) {
  return s.replace(/([^.])\.\.(?=\s|$)/g, '$1.');
}
/** The allies of f who may come to its side if the player declares war on it. */
export function alliesWarn(G: GameState, me: FactionId, f: FactionId) {
  const al = E.allies(G, f)
    .filter((x) => x !== me && G.factions[x]!.alive && !E.atWar(G, me, x) && !E.allied(G, me, x))
    .map((x) => G.factions[x]!.name);
  if (!al.length) return '';
  return ` Their ${al.length > 1 ? `allies ${al.slice(0, -1).join(', ')} and ${al[al.length - 1]}` : `ally ${al[0]}`} may join the war against you.`;
}
export function payback(cost: number, gain: number) {
  return gain > 0 ? `, pays back in ${turnsText(Math.ceil(cost / gain))}` : '';
}
export function paybackTip(cost: number, gain: number) {
  return gain > 0 ? `Pays back in ${turnsText(Math.ceil(cost / gain))}` : '';
}
/** The road for a march to a province of yours that is not next door, or null: a neighbour is an ordinary order. */
export function farRoad(G: GameState, from: ProvIndex, to: ProvIndex) {
  return G.player && G.provinces[from]!.adj.indexOf(to) < 0 ? E.roadThrough(G, G.player, from, to) : null;
}
/** Province names as a list: "A, B and C". */
export function nameList(G: GameState, ids: ProvIndex[]) {
  const n = ids.map((i) => G.provinces[i]!.name);
  return n.length > 1 ? `${n.slice(0, -1).join(', ')} and ${n[n.length - 1]}` : n[0] || '';
}
/** Words for an order that is one step of a longer march. */
export function marchNote(G: GameState, o: Order) {
  const m = o.march != null ? E.marchById(G, o.march) : null;
  return m ? `marching on to ${G.provinces[m.to]!.name}, ${turnsText(m.left)} away` : '';
}
