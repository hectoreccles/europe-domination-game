// The map is always shown whole: a fixed view of the 1600 x 1200 board, scaled to fit its card.
import { $ } from '../core.ts';

export const MW = 1600,
  MH = 1200,
  /** How much larger a province's name, garrison and pips are drawn than the board's own scale, so they read at full view. */
  MARKS = 1.2;

/** Where map point (x, y) is drawn, in pixels from the map card's top left corner. */
export function toScreen(x: number, y: number) {
  const m = $('map').getBoundingClientRect(),
    c = $('mapcard').getBoundingClientRect(),
    // The svg keeps the board's shape (xMidYMid meet), so it is scaled by the tighter side and centred on the other.
    k = Math.min(m.width / MW, m.height / MH);
  return { x: m.left - c.left + (m.width - MW * k) / 2 + x * k, y: m.top - c.top + (m.height - MH * k) / 2 + y * k };
}
