// The card on the map: a province, an army being drawn up to move, the fortune cards on offer,
// a battle that needs your answer, the turn's battle reports, saves, and the victory prompts.
import type { ComponentChildren } from 'preact';
import type { Army, Faction, FactionId, GameState, Kind, Province } from '../../engine/types.ts';
import { RARITY_NAME } from '../cards.ts';
import { CardBadge, CardLine, SortTag } from '../components/Cards.tsx';
import { FChip, Painted, Qm, Sw, Tipq } from '../components/common.tsx';
import { TroopGlyph, TroopRow } from '../components/TroopGlyph.tsx';
import { E, R, S } from '../core.ts';
import { alliesWarn, farRoad, goldText, marchNote, menText, nameList, oddsPct, paybackTip, qualText, turnsText } from '../format.ts';
import { OrdersSummary } from '../panes/Command.tsx';
import { RelChip } from '../panes/Standings.tsx';
import { beats, leaderOf } from '../recruit.ts';
import { conquestRule, settlingText } from '../rules.ts';
import { saveIndex } from '../saves.ts';
import { QT } from '../tips.ts';
import { cameFrom, clampMove, stayText } from './orders.ts';
import { Crown, ProvSummary } from './ProvInfo.tsx';

/** One of your provinces: its army, then Move, Develop and Raise side by side, then the orders out and in. */
function OwnProvince({ G, me, F, p }: { G: GameState; me: FactionId; F: Faction; p: Province }) {
  const C = E.CFG;
  const evw = E.eventStatus(G).warn;
  const free = E.orderable(G, p.i),
    out = E.reserved(G, p.i),
    fresh = E.total(p.fresh || {});
  const outs = E.ordersOf(G, me).filter((o) => o.from === p.i),
    ins = E.ordersOf(G, me).filter((o) => o.to === p.i);
  const cost = E.improveCost(p),
    gain = p.wealth * 0.5 * E.marginalKeep(G, me),
    maxed = p.level >= C.levelMax,
    raise = E.unitCost(F, 'peas');
  const note = [
    p.men ? `${free} of ${p.men} free to move` : 'No garrison',
    out ? `${out} ordered out` : '',
    fresh > 0 ? `${fresh} new recruit${fresh > 1 ? 's' : ''} march next turn` : '',
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <>
      {/* On a touch screen the summary below already draws the troops. */}
      {QT.touch ? null : <TroopRow u={p.u} lead={leaderOf(G, me)} />}
      <p class="hint pnote">{note}</p>
      {(p.unrest || 0) > 0 ? <p class="hint">{settlingText(p)}</p> : null}
      {evw &&
      evw.type === 'unrest' &&
      ((evw.lose && (evw.lose[me] || []).indexOf(p.i) >= 0) || (evw.targets && evw.targets[me] === p.i)) ? (
        <p class="hint evhint">
          Unrest: {p.name} will rise in revolt {evw.at - G.turn <= 1 ? 'next turn' : `in ${evw.at - G.turn} turns`}.
          <Qm tip="When it rises, its garrison falls back to a neighbouring province." />
        </p>
      ) : null}
      <div class="pact">
        <button data-act="army" disabled={!free}>
          <b>Move</b>
          <small>{free ? menText(free) : 'none free'}</small>
        </button>
        <button
          data-act="improve"
          disabled={maxed || F.gold < cost}
          title={maxed ? 'At the highest level' : `To level ${p.level + 1}: +${goldText(gain)} income a turn. ${paybackTip(cost, gain)}`}
        >
          <b>Develop</b>
          <small>{maxed ? 'max level' : `${cost} gold`}</small>
        </button>
        <button data-act="recruitdlg" disabled={F.gold < raise}>
          <b>Raise</b>
          <small>from {raise} gold</small>
        </button>
      </div>
      {outs.length ? (
        <ul class="olist">
          {outs.map((o) => (
            <li>
              <span>
                → {G.provinces[o.to]!.name} <span class="num">{o.men} men</span>
                {o.march != null ? (
                  <>
                    {' '}
                    <span class="hint">{marchNote(G, o)}</span>
                  </>
                ) : null}
              </span>
              <button data-act="unorder" data-from={o.from} data-to={o.to} data-march={o.march != null ? o.march : undefined}>
                Cancel
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {ins.length ? <p class="hint">Arriving: {ins.map((o) => `${o.men} from ${G.provinces[o.from]!.name}`).join(', ')}.</p> : null}
    </>
  );
}

/** Someone else's province: what you've sent, and who could go. */
function ForeignProvince({ G, me, p }: { G: GameState; me: FactionId; p: Province }) {
  const froms = p.adj.filter((j) => G.provinces[j]!.owner === me && E.orderable(G, j) > 0);
  const targeted = E.ordersOf(G, me).some((o) => o.to === p.i);
  return (
    <>
      <OrdersSummary G={G} me={me} onlyTo={p.i} firstStyle={{ marginTop: '4px' }} />
      {froms.length ? (
        <>
          <div class="eyebrow">{targeted ? 'Add another army' : 'Attack from'}</div>
          <div class="action" style={{ marginTop: '0' }}>
            {froms.map((j) => (
              <button data-act="from" data-p={j}>
                {G.provinces[j]!.name} ({E.orderable(G, j)})
              </button>
            ))}
          </div>
        </>
      ) : !p.adj.some((j) => G.provinces[j]!.owner === me) ? (
        <p class="hint">None of your provinces border {p.name}.</p>
      ) : null}
      {p.owner !== R && E.allied(G, me, p.owner) ? (
        <p class="hint">{E.fname(G, p.owner)} are your allies. Attacking them breaks the alliance.</p>
      ) : null}
    </>
  );
}

function ProvinceCard({ G, me, canAct }: { G: GameState; me: FactionId | null; canAct: boolean }) {
  const p = G.provinces[S.sel!]!;
  const F = me ? G.factions[me]! : null;
  return (
    <>
      <div class="eyebrow">{p.name}</div>
      <div class="fname card-owner">
        <Sw f={p.owner} />
        {E.fname(G, p.owner)}
        {p.owner !== me && p.owner !== R ? <RelChip G={G} me={me} f={p.owner} /> : null}
      </div>
      {me && canAct ? p.owner === me ? <OwnProvince G={G} me={me} F={F!} p={p} /> : <ForeignProvince G={G} me={me} p={p} /> : null}
      {QT.touch ? <ProvSummary G={G} me={me} p={p} head={false} explain /> : null}
    </>
  );
}

const kindLabel = (G: GameState, me: FactionId, k: Kind) =>
  k === 'lead' ? (
    <>
      <Crown /> {leaderOf(G, me)}
    </>
  ) : (
    <>
      <TroopGlyph k={k} /> {E.UNITS[k]!.name}
    </>
  );

/** The odds of an attack on t by army u from a, together with every army already ordered against it. */
function attackOdds(G: GameState, me: FactionId, a: Province, t: Province, u: Army) {
  const pool = E.copyArmy(u);
  let men = E.total(u),
    qm = men * a.q;
  for (const o of E.ordersOf(G, me)) {
    if (o.to !== t.i) continue;
    men += o.men;
    E.addArmy(pool, o.u);
    qm += o.men * G.provinces[o.from]!.q;
  }
  // The page has always asked for these odds without naming the attacker, so card boosts are not in them.
  const noF = undefined as unknown as FactionId;
  const od = E.assaultOdds(G, pool, men ? qm / men : 0, t, noF);
  return { men, pool, strength: od.strength, defence: od.defence, chance: men ? od.chance : 0 };
}

/** The summary, the odds of an attack and the order button. */
function MoveAfter({ G, me, a, t, free }: { G: GameState; me: FactionId; a: Province; t: Province; free: Army }) {
  const mine = t.owner === me,
    far = mine ? farRoad(G, a.i, t.i) : null;
  const moveU = S.moveU!;
  let attack: ComponentChildren = null;
  if (!mine) {
    const others = E.ordersOf(G, me).filter((o) => o.to === t.i);
    const { men, chance: wp, strength, defence, pool } = attackOdds(G, me, a, t, moveU);
    let lp: number | null = null;
    const lfree = free.lead && !E.reservedArmy(G, a.i).lead;
    if (pool.lead) {
      const u0 = E.copyArmy(moveU);
      delete u0.lead;
      lp = attackOdds(G, me, a, t, u0).chance;
    } else if (lfree) lp = attackOdds(G, me, a, t, { ...moveU, lead: 1 }).chance;
    attack = (
      <>
        {others.length ? (
          <>
            <ul class="olist">
              {others.map((o) => (
                <li>
                  <span>
                    {G.provinces[o.from]!.name} <span class="hint">already ordered</span>
                  </span>
                  <span class="num">{o.men}</span>
                </li>
              ))}
              <li>
                <span>
                  {a.name} <span class="hint">this order</span>
                </span>
                <span class="num">{S.moveMen}</span>
              </li>
            </ul>
            <div class="total">
              <span>All attackers</span>
              <span class="num">{menText(men)}</span>
            </div>
          </>
        ) : null}
        <div class="action">
          <span class="odds num">{men ? oddsPct(wp) : '–'}</span>
          <span class="hint">
            <b style={{ color: 'var(--ink)' }}>against {menText(t.men)}</b>
            <br />
            <FChip f={t.owner} />
            {E.fname(G, t.owner)} · defence {Math.round(defence)} · you {Math.round(strength)}
          </span>
        </div>
        {pool.lead ? (
          <p class="leadline">
            <Crown /> <b>{leaderOf(G, me)} rides with them</b> ({oddsPct(lp!)} without him). If he loses and is caught, your realm falls.
          </p>
        ) : lp != null ? (
          <p class="hint">
            <Crown /> {oddsPct(lp)} with {leaderOf(G, me)} leading.
          </p>
        ) : null}
        {t.owner !== R && !E.atWar(G, me, t.owner) ? (
          <p style={{ margin: '4px 0 0', color: 'var(--war)' }}>
            <b>
              <Painted
                text={`${E.allied(G, me, t.owner) ? 'This betrays your alliance and declares war on ' : 'This declares war on '}${E.fname(G, t.owner)}`.replace(
                  /\.?$/,
                  '.',
                )}
              />
            </b>
            <Painted text={alliesWarn(G, me, t.owner)} />
          </p>
        ) : null}
      </>
    );
  }
  return (
    <>
      <div class="rsum">
        <span>
          <b>{menText(S.moveMen)}</b> {S.moveMen === 1 ? 'goes' : 'go'}
        </span>
        <span class="hint">
          {stayText(G, a)} in {a.name}
        </span>
      </div>
      {mine && far ? (
        <p class="hint" style={{ margin: '6px 0 0' }}>
          Reach {t.name} in {turnsText(far.length - 1)}, by {nameList(G, far.slice(1, -1))}.
        </p>
      ) : null}
      {attack}
      <div class="action">
        <button class="primary" data-act="give" disabled={!(S.moveMen > 0)}>
          Give order
        </button>
        <button data-act="back">Back</button>
      </div>
    </>
  );
}

/** What the move card's ? says: how the order works, and for an attack how the odds are reckoned. */
function moveTip(G: GameState, me: FactionId, a: Province, t: Province, free: Army) {
  const mine = t.owner === me,
    far = mine ? farRoad(G, a.i, t.i) : null;
  const parts = [`Set how many of each kind go; hold − or + to count fast. Men who stay defend ${a.name} and can take another order.`];
  if (far) parts.push('The march goes one province a turn, ends if the road is cut, and can be cancelled on any turn.');
  else if (mine) parts.push('They arrive at the end of the turn, before any battles there.');
  else {
    parts.push(
      'The odds assume the garrison stays as it is. Spearmen stop horse, and horse rides down archers and peasants.',
      t.owner === R
        ? 'Other powers may attack it at the same time.'
        : `${E.fname(G, t.owner)} may recruit or march in more men before you arrive.`,
      'If several armies attack at once, the defenders split up and the winners then fight for the province.',
      conquestRule(),
    );
    if (free.lead)
      parts.push(`If ${leaderOf(G, me)} rides with a beaten army, he gets away with the chance the attack had; if not, your realm falls.`);
  }
  return parts.join(' ');
}

/** The army being drawn up to move: every free man to begin with, then − and + for each kind. */
function MoveCard({ G, me }: { G: GameState; me: FactionId }) {
  const a = G.provinces[S.moveFrom!]!,
    t = G.provinces[S.moveTo!]!,
    mine = t.owner === me,
    free = E.orderableArmy(G, a.i);
  clampMove(G);
  const moveU = S.moveU!;
  const lead = leaderOf(G, me);
  return (
    <>
      <div class="eyebrow">
        {mine ? 'March to ' : 'Attack '}
        {t.name}
        <Qm tip={moveTip(G, me, a, t, free)} />
      </div>
      <p class="hint" style={{ margin: '2px 0 0' }}>
        From {a.name} · {E.total(free)} free
      </p>
      <ul class="rkinds mvkinds">
        {E.KINDS.filter((k) => free[k]).map((k) => {
          const U = E.UNITS[k]!;
          return (
            <li id={`mr-${k}`} class={moveU[k] ? 'on' : ''} title={`${U.blurb} ${beats(k)} Attack ${U.att}, defence ${U.def}.`}>
              <div class="rk">
                <b>{kindLabel(G, me, k)}</b>
                <small>of {free[k]}</small>
              </div>
              <div class="stepper">
                <button data-mstep="-1" data-k={k} data-hold="1" aria-label={`One ${U.name} fewer`}>
                  −
                </button>
                <b id={`mk-${k}`}>{moveU[k] || 0}</b>
                <button data-mstep="1" data-k={k} data-hold="1" aria-label={`One ${U.name} more`}>
                  +
                </button>
              </div>
            </li>
          );
        })}
        {free.lead ? (
          <li id="mr-lead" class={`leadrow${moveU.lead ? ' on' : ''}`}>
            <div class="rk">
              <b>{kindLabel(G, me, 'lead')}</b>
              <small>your leader</small>
            </div>
            <button class="mvlead" data-mlead="1" aria-pressed={!!moveU.lead}>
              {moveU.lead ? 'Rides with them' : 'Stays behind'}
            </button>
          </li>
        ) : null}
      </ul>
      <div id="mvafter">
        <MoveAfter G={G} me={me} a={a} t={t} free={free} />
      </div>
    </>
  );
}

/** While an army is picked up: where it can go, as buttons, or on the map. */
function PickTarget({ G, me }: { G: GameState; me: FactionId }) {
  const src = G.provinces[S.moveFrom!]!,
    u = E.orderableArmy(G, src.i);
  const foes = src.adj
      .map((j) => G.provinces[j]!)
      .filter((q) => q.owner !== me)
      .map((q) => ({ q, chance: attackOdds(G, me, src, q, u).chance }))
      .sort((x, y) => y.chance - x.chance),
    own = src.adj.map((j) => G.provinces[j]!).filter((q) => q.owner === me);
  return (
    <>
      <div class="eyebrow">
        Move the army in {src.name}
        <Qm tip="Pick a target here or on the map. On the map you can also pick any province of yours that your own land reaches: a distant one is a march of several turns. The odds are for every free man going." />
      </div>
      <p class="hint" style={{ margin: '0' }}>
        {menText(E.total(u))} can move.
      </p>
      {foes.length ? (
        <>
          <div class="pick-head">Attack</div>
          <div class="tgts">
            {foes.map(({ q, chance }) => (
              <button data-act="to" data-p={q.i} class={q.owner !== R && !E.atWar(G, me, q.owner) ? 'peace' : undefined}>
                <Sw f={q.owner} />
                <span class="tgt-name">{q.name}</span>
                <span class="hint num">{q.men}</span>
                <span class={`num tgt-odds${chance >= 0.5 ? ' good' : ''}`}>{oddsPct(chance)}</span>
              </button>
            ))}
          </div>
        </>
      ) : null}
      {own.length ? (
        <>
          <div class="pick-head">March to</div>
          <div class="tgts">
            {own.map((q) => (
              <button data-act="to" data-p={q.i}>
                <Sw f={q.owner} />
                <span class="tgt-name">{q.name}</span>
                <span class="hint num">{q.men}</span>
              </button>
            ))}
          </div>
        </>
      ) : null}
      <div class="action">
        <button data-act="back">Cancel</button>
      </div>
    </>
  );
}

/** The fortune cards a won battle offers; or, with a full hand, the card to make room with. */
function CardPicker({ G, me }: { G: GameState; me: FactionId }) {
  const F = G.factions[me]!,
    held = F.held || [],
    C = E.CFG,
    start = G.offerWhere == null,
    more = (G.offerQueue || []).length,
    offer = G.offer!;
  const head = (
    <div class="eyebrow">
      {start ? 'Your start' : `Victory at ${G.provinces[G.offerWhere!]!.name}`} · hand {held.length} of {C.handMax}
      {more ? ` · ${more} more to come` : ''}
    </div>
  );
  if (S.pickK != null && offer[S.pickK]) {
    const nc = offer[S.pickK]!;
    return (
      <div class="victory">
        {head}
        <h2>Make room</h2>
        <p class="hint" style={{ margin: '0' }}>
          Play or throw away a card to take {E.CARD_NAMES[nc.type]!.toLowerCase()}.
          <Qm tip={`You hold ${C.handMax} cards, the most you can. An edict thrown away stops working.`} />
        </p>
        <ul class="clist roomlist">
          {held.map((c, i) => {
            const why = E.cannotPlay(G, me, c),
              ed = E.sortOf(c) === 'edict';
            return (
              <CardLine G={G} f={me} c={c}>
                <div class="cact">
                  {ed ? null : (
                    <button class="primary" data-act="roomplay" data-i={i} disabled={!!why}>
                      Play it
                    </button>
                  )}
                  <button data-act="drop" data-i={i}>
                    Throw away
                  </button>
                </div>
                {why && !ed ? <small class="why">{why}.</small> : null}
              </CardLine>
            );
          })}
        </ul>
        <div class="action">
          <button data-act="cardback">Back to the cards</button>
        </div>
      </div>
    );
  }
  return (
    <div class="victory">
      {head}
      <h2>
        Pick one
        <Qm tip={`Every battle ${leaderOf(G, me)} wins offers ${C.cardOffer} cards. The other courts draw cards too.`} />
      </h2>
      <div class="choices">
        {offer.map((c, k) => {
          const r = E.rarityOf(c),
            mi = E.mergeTarget(G, me, c),
            mh = mi != null ? held[mi] : null,
            mc = mh ? { type: c.type, k: c.k, lv: E.cardLv(mh) + 1 } : c;
          return (
            <button class={`choice fcard r-${r}`} data-act="card" data-k={k} data-land={c.type === 'land' ? c.p : undefined}>
              <CardBadge type={c.type} rarity={r} />
              <span class="ctext">
                <span class="ctype">
                  {RARITY_NAME[r]} · {E.CARD_NAMES[c.type]}
                  {mh ? ` · level ${mc.lv}` : ''}
                </span>
                <b>{E.cardText(G, me, mc as typeof c)}</b>
                <small>
                  {mh ? (
                    <Tipq tip={`Merges into the one you hold, raising it to level ${mc.lv} without taking a new place in your hand.`}>
                      Merges
                    </Tipq>
                  ) : (
                    <SortTag c={c} />
                  )}
                </small>
              </span>
            </button>
          );
        })}
      </div>
      <div class="action">
        <button data-act="skipcard">Turn them down (+{C.cardSkipGold} gold)</button>
      </div>
    </div>
  );
}

/** One of your provinces is attacked and its garrison has a way out: stand or retreat. */
function BattleCard({ G, me }: { G: GameState; me: FactionId }) {
  const B = E.pendingBattle(G);
  if (!B) return null;
  const t = G.provinces[B.where]!,
    r = B.retreat;
  const sel = S.retreatTo != null && r.outs.indexOf(S.retreatTo) >= 0 ? S.retreatTo : r.to;
  return (
    <div class="victory">
      <div class="eyebrow">Battle{B.left > 1 ? ` · ${B.left - 1} more to decide` : ''}</div>
      <h2>{t.name} is attacked</h2>
      <div class="foe">
        <span class="fname">
          <Sw f={me} />
          Your garrison
        </span>
        <span class="num">
          {t.men} men · quality {qualText(t.q)}
        </span>
      </div>
      <div class="foefrom">
        <TroopRow u={t.u} lead={leaderOf(G, me)} />
      </div>
      {B.attackers.map((a) => (
        <>
          <div class="foe">
            <span class="fname">
              <Sw f={a.f} />
              {E.fname(G, a.f)}
            </span>
            <span class="num">
              {a.men} men · quality {qualText(a.q)}
            </span>
          </div>
          <div class="foefrom">
            <TroopRow u={a.u} lead={leaderOf(G, a.f)} />
            From {cameFrom(G, a)}
          </div>
        </>
      ))}
      <div class="action">
        <span class="odds num">{oddsPct(1 - r.p)}</span>
        <span class="hint">
          chance to hold{B.attackers.length > 1 ? ' against all of them' : ''}
          <Qm
            tip={`Defence ${Math.round(E.defenceOf(t, G))}, behind walls of ×${(E.CFG.defenceBonus + 0.08 * (t.level - 1)).toFixed(2)}.`}
          />
        </span>
      </div>
      {t.u.lead ? (
        <p class="leadline">
          <Crown /> <b>{leaderOf(G, me)} is here.</b> Your realm falls with him: about {oddsPct(r.p * r.p)} if you stand
          {r.can ? ', none if you retreat' : ''}.
        </p>
      ) : null}
      {r.can ? (
        <div class="action">
          <label for="rto" class="hint">
            Retreat to
          </label>
          <select id="rto" data-rto="1">
            {r.outs.map((j) => {
              const q = G.provinces[j]!;
              return (
                <option value={j} selected={j === sel}>
                  {q.name} ({q.men} there)
                </option>
              );
            })}
          </select>
        </div>
      ) : null}
      <div class="choices">
        <button class="choice primary" data-act="stand">
          <b>Stand and fight</b>
          <small>Win and the attackers are destroyed; lose and every man is lost.</small>
        </button>
        {r.can ? (
          <button class="choice" data-act="retreat">
            <b>Retreat</b>
            <small>
              To {G.provinces[sel!]!.name}, losing {r.lost === 1 ? '1 man' : `${r.lost} men`}.
              <Qm
                tip={
                  (B.attackers.length > 1
                    ? `The attackers then fight each other for ${t.name}.`
                    : `${E.fname(G, B.attackers[0]!.f)} take ${t.name} unopposed and unharmed.`) +
                  (G.cards && B.attackers.some((a) => a.u && a.u.lead && E.cardsOn(G, a.f))
                    ? ' Their leader still earns a fortune card.'
                    : '')
                }
              />
            </small>
          </button>
        ) : (
          <button class="choice" disabled>
            <b>Retreat</b>
            <small>No neighbouring province is free of attack.</small>
          </button>
        )}
      </div>
    </div>
  );
}

/** The battles of the turn just played that involved you, and the cards your leader won. */
function ReportCard({ G, me }: { G: GameState; me: FactionId | null }) {
  return (
    <>
      <div class="eyebrow">Turn {G.turn - 1} battles</div>
      <ul class="olist report">
        {(S.cards || []).map((l) => (
          <li style={{ display: 'block' }}>
            <span class="res win">Fortune card</span>
            <div>
              <Painted text={l.text} />
            </div>
          </li>
        ))}
        {S.report!.map((r) => {
          const won = r.winner === me,
            res =
              r.type === 'clash'
                ? won
                  ? 'Won in the field'
                  : 'Beaten in the field'
                : won
                  ? r.loser != null
                    ? 'Captured'
                    : 'Held'
                  : 'Lost';
          // An attack of yours: how the garrison had changed by the time the army arrived, and the chance it then had.
          const mine = r.type !== 'clash' && r.before && r.before.owner !== me ? r.armies!.filter((a) => a.f === me)[0] : null;
          let extra = '';
          const seen = r.seen as number | undefined;
          if (mine && seen != null && r.before!.men !== seen)
            extra += `The garrison ${r.before!.men > seen ? 'grew' : 'shrank'} from ${seen} to ${menText(r.before!.men)} before your army arrived. `;
          if (mine && !r.fled && mine.chance != null) extra += `Your chance in the battle was ${oddsPct(mine.chance)}.`;
          return (
            <li style={{ display: 'block' }}>
              <span class={`res ${won ? 'win' : 'loss'}`}>
                {res} · {G.provinces[r.where]!.name}
              </span>
              <div>
                <Painted text={r.text} />
              </div>
              {r.lines && r.lines.length ? (
                <div class="hint">
                  <Painted text={r.lines.join(' ')} />
                </div>
              ) : null}
              {extra ? <div class="hint">{extra}</div> : null}
            </li>
          );
        })}
      </ul>
    </>
  );
}

/** Saved games in this browser: save, load and delete. */
function SavesCard() {
  const list = saveIndex() as { id: string; label: string; at: number }[] | null;
  return (
    <>
      <div class="eyebrow">
        Saved games
        <Qm tip="Saves stay in this browser on this device. Your game is also saved automatically each time you end a turn." />
      </div>
      {list === null ? (
        <p class="hint">This browser window doesn’t allow saving, for example in private browsing.</p>
      ) : (
        <>
          <div class="action" style={{ marginTop: '0' }}>
            <button class="primary" data-act="save">
              Save this game
            </button>
          </div>
          {list.length ? (
            <ul class="saves">
              {list.map((x) => (
                <li>
                  <span>
                    {x.label}
                    {x.id === 'auto' ? (
                      <>
                        {' '}
                        <span class="hint">(autosave)</span>
                      </>
                    ) : null}
                    <br />
                    <span class="hint">{new Date(x.at).toLocaleString()}</span>
                  </span>
                  <button data-act="load" data-id={x.id}>
                    Load
                  </button>
                  <button data-act="delsave" data-id={x.id} aria-label="Delete">
                    ✕
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p class="hint">No saves yet.</p>
          )}
        </>
      )}
    </>
  );
}

export type CardKind = 'picker' | 'battle' | 'saves' | 'move' | 'pick' | 'province' | 'report' | null;

/** Which card the map shows now, if any. */
export function cardKind(G: GameState): CardKind {
  const me = G.player,
    F = me ? G.factions[me]! : null,
    canAct = !!(F && F.alive && !G.winner && !G.surrendered);
  if (G.offer && me) return 'picker';
  if (G.pending && me) return E.pendingBattle(G) ? 'battle' : null;
  if (S.dialog === 'saves') return 'saves';
  if (canAct && S.moveFrom != null && S.moveTo != null) return 'move';
  if (canAct && S.moveFrom != null) return 'pick';
  if (S.sel != null) return 'province';
  if (S.report) return 'report';
  return null;
}

/** The whole card: a close button (except over a card offer), the card, and any message. */
export function OrdersCard({ kind, showMsg }: { kind: CardKind; showMsg: boolean }) {
  const G = S.G,
    me = G.player,
    F = me ? G.factions[me]! : null,
    canAct = !!(F && F.alive && !G.winner && !G.surrendered);
  let card: ComponentChildren = null;
  if (kind === 'picker') card = <CardPicker G={G} me={me!} />;
  else if (kind === 'battle') card = <BattleCard G={G} me={me!} />;
  else if (kind === 'saves') card = <SavesCard />;
  else if (kind === 'move') card = <MoveCard G={G} me={me!} />;
  else if (kind === 'pick') card = <PickTarget G={G} me={me!} />;
  else if (kind === 'province') card = <ProvinceCard G={G} me={me} canAct={canAct} />;
  else if (kind === 'report') card = <ReportCard G={G} me={me} />;
  return (
    <>
      {G.offer && me ? null : (
        <button class="close" data-act="close" aria-label="Close">
          ×
        </button>
      )}
      {card}
      {showMsg ? (
        <div class="flashmsg">
          <Painted text={S.msg} />
        </div>
      ) : null}
    </>
  );
}
