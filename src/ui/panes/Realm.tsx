// The Realm tab: your provinces by income with their upgrades, then your fortune cards.
import type { Card, FactionId, GameState } from '../../engine/types.ts';
import { canPlayCards, RARITY_NAME } from '../cards.ts';
import { CardLine } from '../components/Cards.tsx';
import { Painted, Qm } from '../components/common.tsx';
import { E, S } from '../core.ts';
import { goldText, payback } from '../format.ts';
import { leaderOf } from '../recruit.ts';
import { settlingText } from '../rules.ts';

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

/** Your provinces by income: army, level, income and the upgrade. */
function ProvinceRoster() {
  const G = S.G,
    me = G.player!,
    F = G.factions[me]!;
  const ps = E.owned(G, me).sort((a, b) => E.provIncome(b) - E.provIncome(a) || a.name.localeCompare(b.name));
  if (!ps.length) return <p>You hold no provinces.</p>;
  const keep = E.marginalKeep(G, me);
  const taxed = keep < 0.995;
  return (
    <>
      <div class="eyebrow">
        Your {ps.length} provinces · {Math.floor(F.gold)} gold to spend
        <Qm
          tip={`Each upgrade raises the province’s income by half its base wealth${taxed ? `, of which you keep ${Math.round(keep * 100)}% after the tax on a large realm,` : ''} and strengthens its walls. A captured province loses a level.`}
        />
      </div>
      <table class="provs">
        <thead>
          <tr>
            <th>Province</th>
            <th>Army</th>
            <th>Level</th>
            <th>Income</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {ps.map((p) => {
            const cost = E.improveCost(p),
              gain = p.wealth * 0.5 * keep;
            return (
              <tr>
                <td>
                  <button class="link" data-act="selp" data-i={p.i}>
                    {p.name}
                  </button>
                  {(p.unrest || 0) > 0 ? (
                    <>
                      {' '}
                      <span class="chip truce" tabIndex={0} data-tip={settlingText(p)}>
                        unsettled
                      </span>
                    </>
                  ) : null}
                </td>
                <td>{p.men}</td>
                <td>
                  <span class="lv" aria-label={`Level ${p.level}`}>
                    {Array.from({ length: E.CFG.levelMax }, (_, k) => (
                      <i class={k < p.level ? 'on' : undefined} />
                    ))}
                  </span>
                </td>
                <td>{goldText(E.provIncome(p))}</td>
                <td>
                  {p.level >= E.CFG.levelMax ? (
                    <span class="hint">Max</span>
                  ) : (
                    <button
                      data-act="dev"
                      data-i={p.i}
                      disabled={F.gold < cost}
                      title={`+${goldText(gain)} income per turn${taxed ? ' after tax' : ''}${payback(cost, gain)}`}
                    >
                      Upgrade · {cost}g
                    </button>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {S.msg && S.tab === 'realm' ? (
        <div class="flashmsg">
          <Painted text={S.msg} />
        </div>
      ) : null}
    </>
  );
}

/** Your hand, the cards still at work, and those played. */
function Hand({ G, me }: { G: GameState; me: FactionId }) {
  const C = E.CFG,
    F = G.factions[me]!,
    held = F.held || [],
    live = canPlayCards(G, me);
  const odds = `Each card offered is ${E.RARITIES.map((r) => `${RARITY_NAME[r]!.toLowerCase()} ${Math.round(C.cardOdds[r]! * 100)}%`).join(', ')}.`;
  const run = (F.hand || []).filter((c) => E.cardActive(G, me, c)).reverse(),
    off = (F.hand || []).filter((c) => !E.cardActive(G, me, c)).reverse();
  return (
    <>
      <div class="eyebrow">
        Your cards · {held.length} of {C.handMax}
        <Qm tip={odds} />
      </div>
      {held.length ? (
        <ul class="clist">
          {held.map((c, i) => (
            <HeldLine G={G} me={me} c={c} i={i} live={live} />
          ))}
        </ul>
      ) : (
        <p class="hint" style={{ margin: '0' }}>
          Empty
          <Qm tip={`Every battle ${leaderOf(G, me)} wins offers a choice of ${C.cardOffer} cards.`} />
        </p>
      )}
      {run.length ? (
        <>
          <div class="eyebrow">Still at work</div>
          <ul class="clist">
            {run.map((c) => (
              <CardLine G={G} f={me} c={c} />
            ))}
          </ul>
        </>
      ) : null}
      {off.length ? (
        <>
          <div class="eyebrow">Played</div>
          <ul class="clist spent">
            {off.map((c) => (
              <CardLine G={G} f={me} c={c} />
            ))}
          </ul>
        </>
      ) : null}
    </>
  );
}

export function Realm() {
  const G = S.G,
    me = G.player!;
  return (
    <>
      <ProvinceRoster />
      {G.cards && G.factions[me]!.alive ? <Hand G={G} me={me} /> : null}
    </>
  );
}
