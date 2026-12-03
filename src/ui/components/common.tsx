// Small pieces used across the page: faction swatches, explanation tips, and text with faction chips.
import type { ComponentChildren } from 'preact';
import type { FactionId, GameState } from '../../engine/types.ts';
import { E, R, S } from '../core.ts';
import { dots } from '../format.ts';

const REBEL_SWATCH = '#8d8676';
const swatch = (f: FactionId) => (f === R ? REBEL_SWATCH : S.G.factions[f]!.color);

/** A faction's colour as an inline square. */
export function Sw({ f }: { f: FactionId }) {
  return <span class="sw" style={{ display: 'inline-block', verticalAlign: '-1px', background: swatch(f) }} />;
}

/** The colour chip in front of a faction's name in running text. */
export function FChip({ f }: { f: FactionId }) {
  return <span class="sw fchip" style={{ background: swatch(f) }} />;
}

/** A dotted word that explains itself on hover, focus or tap. */
export function Tipq({ tip, children }: { tip: string; children: ComponentChildren }) {
  return (
    // biome-ignore lint/a11y/noNoninteractiveTabindex: focusable so keyboard users can read the tip (src/ui/tips.ts)
    <span class="tipq" tabIndex={0} data-tip={tip}>
      {children}
    </span>
  );
}

/** A small ? that explains something on hover, focus or tap. */
export function Qm({ tip }: { tip: string }) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: kept a span so it sits inline in labels and headings like the original
    <span class="qm" tabIndex={0} role="button" aria-label={tip} data-tip={tip}>
      ?
    </span>
  );
}

// Faction names, longest first, so "The Byzantines" wins over a shorter name inside it.
let painter: { G: GameState | null; by: Record<string, FactionId>; re: RegExp } = { G: null, by: {}, re: /$^/g };
function painterFor(G: GameState) {
  if (painter.G !== G) {
    const by: Record<string, FactionId> = {};
    for (const f of G.order) by[G.factions[f]!.name] = f;
    by[E.fname(G, R)] = R;
    const names = Object.keys(by).sort((a, b) => b.length - a.length);
    const re = new RegExp(`(^|[^A-Za-z])(${names.map((x) => x.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&')).join('|')})(?![A-Za-z])`, 'g');
    painter = { G, by, re };
  }
  return painter;
}

/** Text with a colour chip in front of every faction named in it (the JSX form of paint()). */
export function Painted({ text }: { text: string }) {
  const { by, re } = painterFor(S.G);
  const s = dots(text);
  const out: ComponentChildren[] = [];
  let last = 0;
  re.lastIndex = 0;
  for (let m = re.exec(s); m; m = re.exec(s)) {
    const [whole, pre, name] = m as unknown as [string, string, string];
    out.push(s.slice(last, m.index) + pre, <FChip f={by[name]!} />, name);
    last = m.index + whole.length;
  }
  out.push(s.slice(last));
  return <>{out}</>;
}
