// The Cards tab: your hand, your cards still running, those already played, and every other court's cards at work.
import type { Card, FactionId, GameState } from '../../engine/types.ts';
import { atWork, canPlayCards, heldText, RARITY_NAME } from '../cards.ts';
import { CardBadge, CardLine } from '../components/Cards.tsx';
import { Qm, Sw } from '../components/common.tsx';
import { E, S } from '../core.ts';
import { leaderOf } from '../recruit.ts';

/** A held card, with its Play and Discard buttons. */
function HeldLine({ G, me, c, i, live }: { G: GameState; me: FactionId; c: Card; i: number; live: boolean }) {
  const why = E.cannotPlay(G, me, c),
    ed = E.sortOf(c) === 'edict';
  return (
    <CardLine G={G} f={me} c={c}>
      <div class="cact">
        {ed ? (
          <span class="atwork">At work</span>
        ) : (
          <button class="primary" data-act="playcard" data-i={i} disabled={!!why || !live}>
            Play
          </button>
        )}
        {S.discardI === i ? (
          <>
            <button data-act="discard" data-i={i}>
              Discard for good?
            </button>
            <button data-act="nodiscard">Keep</button>
          </>
        ) : (
          <button data-act="discard" data-i={i} disabled={!live}>
            Discard
          </button>
        )}
      </div>
      {why && !ed ? <small class="why">{why}.</small> : null}
    </CardLine>
  );
}

export function Cards() {
  const G = S.G,
    me = G.player,
    C = E.CFG;
  const odds = `Each card offered is ${E.RARITIES.map((r) => `${RARITY_NAME[r]!.toLowerCase()} ${Math.round(C.cardOdds[r]! * 100)}%`).join(', ')}. Hover or tap a badge for what it does.`;
  const mine = me && G.factions[me]!.alive ? me : null;
  let hand = null;
  if (mine) {
    const F = G.factions[mine]!,
      held = F.held || [],
      live = canPlayCards(G, mine);
    const run = (F.hand || []).filter((c) => E.cardActive(G, mine, c)).reverse(),
      off = (F.hand || []).filter((c) => !E.cardActive(G, mine, c)).reverse();
    hand = (
      <>
        <div class="eyebrow" style={{ marginTop: '4px' }}>
          Your hand · {held.length} of {C.handMax}
          <Qm tip={odds} />
        </div>
        {held.length ? (
          <ul class="clist">
            {held.map((c, i) => (
              <HeldLine G={G} me={mine} c={c} i={i} live={live} />
            ))}
          </ul>
        ) : (
          <p class="hint" style={{ margin: '0' }}>
            Empty
            <Qm tip={`Every battle ${leaderOf(G, mine)} wins offers a choice of ${C.cardOffer} cards.`} />
          </p>
        )}
        {run.length ? (
          <>
            <div class="eyebrow">Still at work</div>
            <ul class="clist">
              {run.map((c) => (
                <CardLine G={G} f={mine} c={c} />
              ))}
            </ul>
          </>
        ) : null}
        {off.length ? (
          <>
            <div class="eyebrow">Played</div>
            <ul class="clist spent">
              {off.map((c) => (
                <CardLine G={G} f={mine} c={c} />
              ))}
            </ul>
          </>
        ) : null}
      </>
    );
  }
  return (
    <>
      {hand}
      <div class="eyebrow" style={me ? undefined : { marginTop: '4px' }}>
        {me ? (
          'Other courts’ cards at work'
        ) : (
          <>
            Cards at work
            <Qm tip={odds} />
          </>
        )}
      </div>
      <div class="courtcards">
        {G.order
          .filter((f) => f !== me && G.factions[f]!.alive)
          .map((f) => {
            const on = atWork(G, f);
            return (
              <div class="courtrow">
                <span class="fname">
                  <Sw f={f} />
                  {E.fname(G, f)}
                </span>
                <span class="mini">
                  {on.length ? (
                    on.map((c) => (
                      <CardBadge
                        type={c.type}
                        rarity={c.rarity}
                        sm
                        title={`${RARITY_NAME[c.rarity]} ${E.CARD_NAMES[c.type]}: ${heldText(G, f, c)}`}
                      />
                    ))
                  ) : (
                    <span class="hint">none</span>
                  )}
                </span>
              </div>
            );
          })}
      </div>
    </>
  );
}
