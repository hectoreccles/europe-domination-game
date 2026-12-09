// The troop kinds as small ink marks, like the legend of an engraved map. Placeholders: simple strokes on a
// 16 x 16 grid, drawn in the text colour, meant to be redrawn by hand later without touching the callers.
import type { Army, Kind } from '../../engine/types.ts';
import { E } from '../core.ts';

/** A horse's head facing right, the base of the mounted kinds. */
const HORSE = 'M4 15 L5.2 9.5 Q4.6 5.6 7.2 3 L7.6 1.2 L9 2.6 Q12.4 3.8 14.2 8.6 L12.8 10.2 L10.4 8.8 L9.6 15 Z';

/** Each kind: stroked paths, and an optional filled one. */
// biome-ignore format: aligned table
const GLYPHS: Record<Kind, { s: string; f?: string }> = {
  peas:  { s: 'M8 15 V6 M4 6 H12 M4 6 V1.5 M8 6 V1.5 M12 6 V1.5' },
  spear: { s: 'M8 15 V5.5 M6 12 H10', f: 'M8 0.8 L10 5.5 H6 Z' },
  bow:   { s: 'M5 1.5 Q14.5 8 5 14.5 M5 1.5 V14.5 M2 8 H12', f: 'M13.6 8 L11 6.4 V9.6 Z' },
  maa:   { s: 'M3.5 14.5 V6.5 Q3.5 2 8 2 Q12.5 2 12.5 6.5 V14.5 Z M4.2 7.6 H11.8 M8 9.6 V13.4' },
  lcav:  { s: HORSE },
  harch: { s: `${HORSE} M2.4 2.5 Q0.2 6.5 2.4 10.5` },
  cav:   { s: `${HORSE} M1 1 L13 13.5`, f: 'M1 1 L4.6 1.8 L2.6 3.4 Z' },
  lead:  { s: 'M2.5 12.5 L1.5 4.5 L5.2 8 L8 3 L10.8 8 L14.5 4.5 L13.5 12.5 Z M2.5 14.5 H13.5' },
};

/** One kind's mark, about the size of the text around it; its name is the hover title. */
export function TroopGlyph({ k }: { k: Kind }) {
  const g = GLYPHS[k];
  if (!g) return null;
  return (
    <svg class={`glyph g-${k}`} viewBox="0 0 16 16" aria-hidden="true">
      <title>{E.UNITS[k]!.name}</title>
      <path d={g.s} />
      {g.f ? <path class="fill" d={g.f} /> : null}
    </svg>
  );
}

/** An army as marks and counts, in the order of the troop lists. A leader with it is named only when lead is given
 *  (the province summary has a crown line of its own). */
export function TroopRow({ u, lead }: { u: Army; lead?: string }) {
  const kinds = E.KINDS.filter((k) => u[k]! > 0),
    withLead = !!(u.lead && lead);
  if (!kinds.length && !withLead) return null;
  return (
    <div class="troops" aria-label={E.describe(u)}>
      {kinds.map((k) => (
        <span class="troop" title={`${u[k]} ${u[k] === 1 ? E.UNITS[k]!.one : E.UNITS[k]!.name.toLowerCase()}`}>
          <TroopGlyph k={k} />
          <span class="num">{u[k]}</span>
        </span>
      ))}
      {withLead ? (
        <span class="troop">
          <TroopGlyph k="lead" />
          {lead}
        </span>
      ) : null}
    </div>
  );
}
