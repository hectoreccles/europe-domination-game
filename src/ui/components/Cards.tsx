// Fortune cards as the page shows them: the badge, and a card as a line of a list.
import type { ComponentChildren } from 'preact';
import type { Card, FactionId, GameState } from '../../engine/types.ts';
import { atWork, CARD_ICONS, heldText, RARITY_NAME, SORT_NAME, sortHint } from '../cards.ts';
import { E } from '../core.ts';
import { Tipq } from './common.tsx';

/** A card's picture in its rarity's colour; with a title it explains itself on hover. */
export function CardBadge({ type, rarity, sm, title }: { type: string; rarity: string; sm?: boolean; title?: string }) {
  const cls = `cbadge r-${rarity}${sm ? ' sm' : ''}`;
  const icon = (
    // The icons are fixed path data from CARD_ICONS, never user text.
    <svg viewBox="0 0 24 24" dangerouslySetInnerHTML={{ __html: CARD_ICONS[type] || '' }} />
  );
  return title ? (
    <span class={cls} data-tip={title} tabIndex={0} role="img" aria-label={title}>
      {icon}
    </span>
  ) : (
    <span class={cls} aria-hidden="true">
      {icon}
    </span>
  );
}

/** Tactic, Timed or Edict, with what that means. */
export function SortTag({ c }: { c: Card }) {
  return <Tipq tip={sortHint(c)}>{SORT_NAME[E.sortOf(c)]}</Tipq>;
}

/** A card f holds or held, as a line of a list, with anything extra (its buttons) below. */
export function CardLine({ G, f, c, children }: { G: GameState; f: FactionId; c: Card; children?: ComponentChildren }) {
  const lv = E.cardLv(c);
  return (
    <li>
      <CardBadge type={c.type} rarity={c.rarity} />
      <div class="cd">
        <span class={`rname r-${c.rarity}`}>
          {RARITY_NAME[c.rarity]} · <SortTag c={c} />
          {lv > 1 ? ` · level ${lv}` : ''}
        </span>
        <b>{E.CARD_NAMES[c.type]}</b>
        <small>
          {heldText(G, f, c)}
          {c.played ? ` · played turn ${c.played}` : ''}
        </small>
        {children}
      </div>
    </li>
  );
}

/** The cards at work for court f, as small badges that explain themselves; nothing when it has none. */
export function CourtCards({ G, f }: { G: GameState; f: FactionId }) {
  if (!G.cards) return null;
  const on = atWork(G, f);
  if (!on.length) return null;
  return (
    <span class="mini court-cards">
      {on.map((c) => (
        <CardBadge type={c.type} rarity={c.rarity} sm title={`${RARITY_NAME[c.rarity]} ${E.CARD_NAMES[c.type]}: ${heldText(G, f, c)}`} />
      ))}
    </span>
  );
}
