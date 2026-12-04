// The card on the map: a province, an army being drawn up to move, the fortune cards on offer,
// a battle that needs your answer, the turn's battle reports, saves, and the surrender and victory prompts.
import type { ComponentChildren } from 'preact';
import type { Army, Faction, FactionId, GameState, Kind, Province } from '../../engine/types.ts';
import { RARITY_NAME } from '../cards.ts';
import { CardBadge, CardLine, SortTag } from '../components/Cards.tsx';
import { FChip, Painted, Qm, Sw, Tipq } from '../components/common.tsx';
import { E, R, S } from '../core.ts';
import { alliesWarn, farRoad, marchNote, menText, nameList, oddsPct, paybackTip, pct, turnsText } from '../format.ts';
import { OrdersSummary } from '../panes/Command.tsx';
import { RelChip } from '../panes/Standings.tsx';
import { armyText, beats, leaderOf } from '../recruit.ts';
import { conquestRule, settlingText } from '../rules.ts';
import { saveIndex } from '../saves.ts';
import { cameFrom, clampMove, MOVE_BLURB, MOVE_MODES, MOVE_NAME, stayText } from './orders.ts';

const Crown = () => (
  <span class="crown" aria-hidden="true">
    ♛
  </span>
);
const turnWord = (n: number) => (n === 1 ? 'turn' : 'turns');

/** The facts about a province: army, defence, development, events, and the leader if he is there. */
function ProvinceStats({ G, me, p }: { G: GameState; me: FactionId | null; p: Province }) {
  const C = E.CFG;
  const plagueNear =
    p.owner === me &&
    p.men > 0 &&
    p.adj.some((j) => G.provinces[j]!.plague! > 0) &&
    E.eventStatus(G).active.some((a) => a.type === 'plague' && G.turn < a.start + C.plagueSpread && p.plagueId !== a.id);
  return (
    <>
      <div class="kv pstats">
        <span>Army</span>
        <span>
          {p.men}
          {p.men ? ` · quality ${p.q.toFixed(1)}` : ''}
        </span>
        <span>Defence</span>
        <span>{Math.round(E.defenceOf(p, G))}</span>
        <span>Development</span>
        <span>
          {p.level} of {C.levelMax}
        </span>
        <span>Wealth</span>
        <span>{p.wealth}</span>
        <span>Income</span>
        <span>{E.provIncome(p).toFixed(1)}</span>
      </div>
      {p.plague! > 0 ? (
        <p class="hint evhint">
          Plague, {p.plague} more {turnWord(p.plague!)}
          <Qm
            tip={`The garrison loses ${Math.round(C.plagueToll * 100)}% a turn, and the plague spreads to neighbouring provinces that hold troops.`}
          />
        </p>
      ) : plagueNear ? (
        <p class="hint evhint">
          Plague next door
          <Qm tip="While troops are here it may spread in. Empty the province to keep it out." />
        </p>
      ) : null}
      {p.famine! > 0 ? (
        <p class="hint evhint">
          Failed harvest, {p.famine} more {turnWord(p.famine!)}
          <Qm tip={`Pays ${Math.round(C.harvestCut * 100)}% less, and the garrison loses ${Math.round(C.harvestLoss * 100)}% a turn.`} />
        </p>
      ) : null}
      {p.men ? <p class="kindline">{armyText(G, p.owner, p.u)}</p> : null}
      {p.u.lead ? (
        <p class="leadline">
          <Crown />{' '}
          {p.owner === me ? (
            <>
              Your leader, <b>{leaderOf(G, me)}</b>, is here.
            </>
          ) : (
            <>
              <b>{leaderOf(G, p.owner)}</b> is here
              <Qm tip={`He leads ${E.fname(G, p.owner)}. Beat this army and he may fall, and with him their realm.`} />
            </>
          )}
        </p>
      ) : null}
    </>
  );
}

/** One of your provinces: its army, orders out and in, and what you can build or raise there. */
function OwnProvince({ G, me, F, p }: { G: GameState; me: FactionId; F: Faction; p: Province }) {
  const C = E.CFG;
  const evw = E.eventStatus(G).warn;
  const free = E.orderable(G, p.i),
    out = E.reserved(G, p.i),
    fresh = E.total(p.fresh || {});
  const outs = E.ordersOf(G, me).filter((o) => o.from === p.i),
    ins = E.ordersOf(G, me).filter((o) => o.to === p.i);
  const cost = E.improveCost(p),
    gain = p.wealth * 0.5 * E.marginalKeep(G, me);
  return (
    <>
      {(p.unrest || 0) > 0 ? (
        <p class="hint">
          Pays {Math.round(E.settled(p) * 100)}% while it settles
          <Qm tip={settlingText(p)} />
        </p>
      ) : null}
      {evw &&
      evw.type === 'unrest' &&
      ((evw.lose && (evw.lose[me] || []).indexOf(p.i) >= 0) || (evw.targets && evw.targets[me] === p.i)) ? (
        <p class="hint evhint">
          Unrest: {p.name} will rise in revolt {evw.at - G.turn <= 1 ? 'next turn' : `in ${evw.at - G.turn} turns`}.
          <Qm tip="When it rises, its garrison falls back to a neighbouring province." />
        </p>
      ) : null}
      <button class="armybtn" data-act="army" disabled={!free}>
        <span class="big num">{free}</span>
        <span>
          <b>{free ? 'Move this army' : 'No men free to move'}</b>
          <small>
            {[out ? `${out} already ordered out` : '', fresh > 0 ? `${fresh} new recruit${fresh > 1 ? 's' : ''} can march next turn` : '']
              .filter(Boolean)
              .join(' · ')}
          </small>
        </span>
      </button>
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
      {p.level < C.levelMax ? (
        <div class="action" title={paybackTip(cost, gain)}>
          <button data-act="improve" disabled={F.gold < cost} title={paybackTip(cost, gain)}>
            Develop to level {p.level + 1} · {cost}g · +{gain.toFixed(1)} income
          </button>
        </div>
      ) : null}
      <div class="action">
        <button data-act="recruitdlg" disabled={F.gold < E.unitCost(F, 'peas')}>
          Raise troops
        </button>
      </div>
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

function ProvinceCard({ G, me, F, canAct }: { G: GameState; me: FactionId | null; F: Faction | null; canAct: boolean }) {
  const p = G.provinces[S.sel!]!;
  // The facts about the province come after the orders, so the buttons are on screen without scrolling on a phone.
  const stats = <ProvinceStats G={G} me={me} p={p} />;
  let body: ComponentChildren = null;
  if (!me)
    body = (
      <p class="hint">
        To give orders, open <b>Menu</b>, choose a faction under <b>Play as</b> and press <b>New game</b>.
      </p>
    );
  else if (canAct) body = p.owner === me ? <OwnProvince G={G} me={me} F={F!} p={p} /> : <ForeignProvince G={G} me={me} p={p} />;
  return (
    <>
      <div class="eyebrow">{p.name}</div>
      <div class="fname" style={{ marginBottom: '6px' }}>
        <Sw f={p.owner} />
        {E.fname(G, p.owner)}
        {p.owner !== me && p.owner !== R ? (
          <>
            {' '}
            <RelChip G={G} me={me} f={p.owner} />
          </>
        ) : null}
      </div>
      {me && canAct ? body : null}
      {stats}
      {me ? null : body}
    </>
  );
}

const kindLabel = (G: GameState, me: FactionId, k: Kind) =>
  k === 'lead' ? (
    <>
      <Crown /> {leaderOf(G, me)}
    </>
  ) : (
    E.UNITS[k]!.name
  );

/** The summary, the odds of an attack and the order button. */
function MoveAfter({ G, me, a, t, free }: { G: GameState; me: FactionId; a: Province; t: Province; free: Army }) {
  const mine = t.owner === me,
    far = mine ? farRoad(G, a.i, t.i) : null;
  const moveU = S.moveU!;
  let attack: ComponentChildren = null;
  if (!mine) {
    // Everything already ordered against this province, plus this army.
    const others = E.ordersOf(G, me).filter((o) => o.to === t.i);
    let men = S.moveMen,
      qm = S.moveMen * a.q;
    const pool = E.copyArmy(moveU);
    for (const o of others) {
      men += o.men;
      E.addArmy(pool, o.u);
      qm += o.men * G.provinces[o.from]!.q;
    }
    // The page has always asked for these odds without naming the attacker, so card boosts are not in them.
    const noF = undefined as unknown as FactionId;
    const od = E.assaultOdds(G, pool, men ? qm / men : 0, t, noF),
      wp = men ? od.chance : 0;
    let lp: number | null = null;
    const lfree = free.lead && !E.reservedArmy(G, a.i).lead;
    if (pool.lead) {
      const p0 = E.copyArmy(pool);
      delete p0.lead;
      lp = men > 1 ? E.assaultOdds(G, p0, (qm - a.q) / (men - 1), t, noF).chance : 0;
    } else if (lfree) {
      const p1 = E.copyArmy(pool);
      p1.lead = 1;
      lp = E.assaultOdds(G, p1, (qm + a.q) / (men + 1), t, noF).chance;
    }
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
            {E.fname(G, t.owner)} · defence {Math.round(od.defence)} · you {Math.round(od.strength)}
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
        <button data-mclear="1" disabled={!S.moveMen}>
          Clear
        </button>
        <button data-act="back">Back</button>
      </div>
    </>
  );
}

/** The ? view: the presets, the kinds that can go, and what happens to them. */
function MoveHelp({ G, me, a, t, free }: { G: GameState; me: FactionId; a: Province; t: Province; free: Army }) {
  const mine = t.owner === me,
    far = mine ? farRoad(G, a.i, t.i) : null;
  return (
    <>
      <p style={{ margin: '6px 0' }}>
        Pick who goes with a preset, or set each kind with − and +. Hold a button to count fast. Max sends every free man of that kind. Men
        who stay defend {a.name} and can take another order.
      </p>
      <ul style={{ margin: '0 0 8px', paddingLeft: '18px' }}>
        {MOVE_MODES.map((m) => (
          <li>
            <b>{MOVE_NAME[m]}.</b> {MOVE_BLURB[m]}
          </li>
        ))}
      </ul>
      <table class="kinds">
        <thead>
          <tr>
            <th>Kind</th>
            <th>Free</th>
            <th>Attack</th>
            <th>Defence</th>
          </tr>
        </thead>
        <tbody>
          {E.ALL_KINDS.filter((k) => free[k]).map((k) => {
            const U = E.UNITS[k]!;
            return (
              <tr class={k === 'lead' ? 'leadrow' : undefined}>
                <td>
                  {kindLabel(G, me, k)}
                  <small>
                    {U.blurb}
                    {k === 'lead' ? '' : ` ${beats(k)}`}
                  </small>
                </td>
                <td>{free[k]}</td>
                <td>{U.att}</td>
                <td>{U.def}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {far ? (
        <p>
          The march goes one province a turn. On the way the men defend wherever they stand. It ends if the road is cut, and you can cancel
          it on any turn.
        </p>
      ) : mine ? (
        <p>They arrive at the end of the turn, before any battles there.</p>
      ) : (
        <>
          {t.men ? (
            <p>
              {t.name} is held by {armyText(G, t.owner, t.u)}.
            </p>
          ) : null}
          <p>
            The odds assume the garrison stays as it is. Your strength counts how your kinds fight theirs: spearmen stop horse, and horse
            rides down archers and peasants.{' '}
            {t.owner === R
              ? 'Other powers may attack it at the same time.'
              : `${E.fname(G, t.owner)} may recruit or march in more men before you arrive, and recruits defend at once.`}{' '}
            If several armies attack at once, the defenders split up and the winners then fight for the province. {conquestRule()}
          </p>
          {free.lead ? (
            <p>
              <Crown /> If {leaderOf(G, me)} rides with a beaten army, he gets away with the same chance the attack had; if not, he falls
              and your realm with him.
            </p>
          ) : null}
        </>
      )}
      <div class="action">
        <button class="primary" data-mhelp="0">
          Back
        </button>
      </div>
    </>
  );
}

/** The army being drawn up to move, by kind: a preset (All, Half, Strike) or By kind with − and +. */
function MoveCard({ G, me }: { G: GameState; me: FactionId }) {
  const a = G.provinces[S.moveFrom!]!,
    t = G.provinces[S.moveTo!]!,
    mine = t.owner === me,
    free = E.orderableArmy(G, a.i);
  clampMove(G);
  if (!S.moveMode) S.moveMode = 'all';
  const moveU = S.moveU!;
  const head = (
    <div class="mvhead">
      <div class="eyebrow">
        {mine ? 'March to ' : 'Attack '}
        {t.name}
      </div>
      <button class="help" data-mhelp="1" aria-pressed={!!S.moveHelp} aria-label="How moving troops works" title="How moving troops works">
        ?
      </button>
    </div>
  );
  if (S.moveHelp)
    return (
      <>
        {head}
        <MoveHelp G={G} me={me} a={a} t={t} free={free} />
      </>
    );
  return (
    <>
      {head}
      <p class="hint" style={{ margin: '2px 0 0' }}>
        From {a.name} · {E.total(free)} free
      </p>
      <div class="mixes" role="radiogroup" aria-label="Who goes">
        {MOVE_MODES.map((m) => (
          <button
            role="radio"
            id={`mm-${m}`}
            title={MOVE_BLURB[m]}
            aria-checked={S.moveMode === m}
            data-mmode={m}
            class={S.moveMode === m ? 'on' : ''}
          >
            {MOVE_NAME[m]}
          </button>
        ))}
      </div>
      <ul class="rkinds">
        {E.ALL_KINDS.filter((k) => free[k]).map((k) => {
          const nm = k === 'lead' ? leaderOf(G, me) : E.UNITS[k]!.name;
          return (
            <li id={`mr-${k}`} class={moveU[k] ? 'on' : ''} title={E.UNITS[k]!.blurb}>
              <div class="rk">
                <b>{kindLabel(G, me, k)}</b>
                <small>{k === 'lead' ? 'your leader' : `${free[k]} free`}</small>
              </div>
              <div class="stepper">
                <button data-mstep="-1" data-k={k} data-hold="1" aria-label={`One ${nm} fewer`}>
                  −
                </button>
                <b id={`mk-${k}`}>{moveU[k] || 0}</b>
                <button data-mstep="1" data-k={k} data-hold="1" aria-label={`One ${nm} more`}>
                  +
                </button>
              </div>
              {k === 'lead' ? (
                <button class="kmax" tabIndex={-1} aria-hidden="true" style={{ visibility: 'hidden' }}>
                  Max
                </button>
              ) : (
                <button class="kmax" data-mmax={k} title={`Send every free ${nm.toLowerCase()}`}>
                  Max
                </button>
              )}
            </li>
          );
        })}
      </ul>
      <div id="mvafter">
        <MoveAfter G={G} me={me} a={a} t={t} free={free} />
      </div>
    </>
  );
}

/** While an army is picked up and has nowhere to go yet. */
function PickTarget({ G }: { G: GameState }) {
  const src = G.provinces[S.moveFrom!]!;
  return (
    <>
      <div class="eyebrow">Move the army in {src.name}</div>
      <p style={{ margin: '0' }}>
        Pick where it goes on the map
        <Qm tip="A neighbouring province, or any province of yours that your own land reaches. Solid outlines are targets to attack; dotted blue are your own provinces to march into. A distant province is a march of several turns." />
      </p>
      <p class="hint">{E.orderable(G, S.moveFrom!)} men can move.</p>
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
        <Qm
          tip={`Every battle ${leaderOf(G, me)} wins offers ${C.cardOffer} cards. The other courts draw cards too. Turn them all down for ${C.cardSkipGold} gold.`}
        />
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
          {t.men} men · quality {t.q.toFixed(1)}
        </span>
      </div>
      <div class="foefrom">{armyText(G, me, t.u)}</div>
      {B.attackers.map((a) => (
        <>
          <div class="foe">
            <span class="fname">
              <Sw f={a.f} />
              {E.fname(G, a.f)}
            </span>
            <span class="num">
              {a.men} men · quality {a.q.toFixed(1)}
            </span>
          </div>
          <div class="foefrom">
            {armyText(G, a.f, a.u)} from {cameFrom(G, a)}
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
          <Qm
            tip={`If you stand and lose, he gets away only with your ${oddsPct(1 - r.p)} chance of holding.${r.can ? ' If you retreat he goes with the garrison, safely.' : ''}`}
          />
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
          <Qm
            tip={`Retreating abandons ${t.name}. The road costs ${Math.round(E.CFG.retreatToll * 100)}% of what losing would (${pct(r.share)} of the garrison at these odds), less for horsemen.`}
          />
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

function SurrenderCard({ F }: { F: Faction }) {
  return (
    <div class="victory">
      <div class="eyebrow">Concede the game</div>
      <h2>Surrender?</h2>
      <p>{F.name} lay down their arms. The game ends here and goes into Past games as a surrender.</p>
      <div class="action">
        <button class="primary" data-act="surrender">
          Surrender
        </button>
        <button data-act="close">Keep fighting</button>
      </div>
    </div>
  );
}

function VictoryCard({ G, me, F }: { G: GameState; me: FactionId; F: Faction }) {
  const d = E.dominance(G, me);
  return (
    <div class="victory">
      <div class="eyebrow">Europe lies at your feet</div>
      <h2>Claim victory?</h2>
      <p>
        {F.name} hold {Math.round(d.share * 100)}% of Europe’s wealth and earn {d.ratio.toFixed(1)}× as much as any rival. No power can stop
        you now.
      </p>
      <div class="action">
        <button class="primary" data-act="claim">
          Claim victory
        </button>
        <button data-act="fighton">Fight on for every province</button>
      </div>
    </div>
  );
}

export type CardKind = 'picker' | 'battle' | 'saves' | 'surrender' | 'victory' | 'move' | 'pick' | 'province' | 'report' | 'watch' | null;

/** Which card the map shows now, if any. */
export function cardKind(G: GameState): CardKind {
  const me = G.player,
    F = me ? G.factions[me]! : null,
    canAct = !!(F && F.alive && !G.winner && !G.surrendered);
  if (G.offer && me) return 'picker';
  if (G.pending && me) return E.pendingBattle(G) ? 'battle' : null;
  if (S.dialog === 'saves') return 'saves';
  if (S.dialog === 'surrender') return 'surrender';
  if (S.dialog === 'victory') return 'victory';
  if (canAct && S.moveFrom != null && S.moveTo != null) return 'move';
  if (canAct && S.moveFrom != null) return 'pick';
  if (S.sel != null) return 'province';
  if (S.report) return 'report';
  if (!me && S.watchHint) return 'watch';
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
  else if (kind === 'surrender') card = <SurrenderCard F={F!} />;
  else if (kind === 'victory') card = <VictoryCard G={G} me={me!} F={F!} />;
  else if (kind === 'move') card = <MoveCard G={G} me={me!} />;
  else if (kind === 'pick') card = <PickTarget G={G} />;
  else if (kind === 'province') card = <ProvinceCard G={G} me={me} F={F} canAct={canAct} />;
  else if (kind === 'report') card = <ReportCard G={G} me={me} />;
  else if (kind === 'watch')
    card = (
      <p class="hint" style={{ margin: '0' }}>
        You are watching the computer play. To give orders, open <b>Menu</b>, choose a faction under <b>Play as</b> and press{' '}
        <b>New game</b>.
      </p>
    );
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
