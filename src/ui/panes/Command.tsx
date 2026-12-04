// The Command tab: your orders, the victory meter, fortune, events, treasury and unit quality.
import type { ComponentChildren } from 'preact';
import type { EventWarning, FactionId, GameState, Order, ProvIndex } from '../../engine/types.ts';
import { atWork, pilgrimGold } from '../cards.ts';
import { gateWords } from '../chart.ts';
import { Painted, Qm, Tipq } from '../components/common.tsx';
import { E, R, S } from '../core.ts';
import { eventLabel } from '../events.ts';
import { menText, oddsPct, turnsText } from '../format.ts';
import { diffName } from '../saves.ts';
import { Proposals } from './Diplomacy.tsx';

/** Orders grouped by destination, with the total of every army sent there. */
export function OrdersSummary({
  G,
  me,
  onlyTo,
  firstStyle,
}: {
  G: GameState;
  me: FactionId;
  onlyTo?: ProvIndex;
  /** A style for the first group only (the province card sets it a little apart). */
  firstStyle?: { marginTop: string };
}) {
  const groups: Record<string, Order[]> = {},
    keys: string[] = [];
  for (const o of E.ordersOf(G, me)) {
    if (onlyTo != null && o.to !== onlyTo) continue;
    const k = o.march != null ? `m${o.march}` : String(o.to);
    if (!groups[k]) {
      groups[k] = [];
      keys.push(k);
    }
    groups[k].push(o);
  }
  return (
    <>
      {keys.map((key, gi) => {
        const list = groups[key]!,
          first = list[0]!,
          march = first.march != null ? E.marchById(G, first.march) : null,
          to = march ? march.to : first.to;
        const t = G.provinces[to]!,
          mine = t.owner === me,
          pv = E.attackPreview(G, me, to);
        return (
          <div class="ogroup" style={gi === 0 ? firstStyle : undefined}>
            <h3>
              <span>
                {mine ? 'March to ' : 'Attack '}
                {t.name}
              </span>
              {mine ? null : (
                <span class="num" tabIndex={0} data-tip="Chance if the garrison stays as it is now">
                  {oddsPct(pv.chance)}
                </span>
              )}
            </h3>
            <ul class="olist">
              {list.map((o) => (
                <li>
                  <span>
                    {G.provinces[o.from]!.name} <span class="num">{o.men} men</span>
                    {march ? (
                      <>
                        {' '}
                        <span class="hint">
                          next stop {G.provinces[o.to]!.name}, arrives in {turnsText(march.left)}
                        </span>
                      </>
                    ) : null}
                  </span>
                  <button
                    data-act="unorder"
                    data-from={o.from}
                    data-to={o.to}
                    data-march={o.march != null ? o.march : undefined}
                    aria-label={`Cancel order from ${G.provinces[o.from]!.name}`}
                  >
                    Cancel
                  </button>
                </li>
              ))}
            </ul>
            {list.length > 1 || !mine ? (
              <div class="total">
                <span>Total</span>
                <span class="num">
                  {pv.men} men{mine ? '' : ` · strength ${Math.round(pv.strength)} vs ${Math.round(pv.defence)}`}
                </span>
              </div>
            ) : null}
            {mine ? null : (
              <div class="hint">
                <Painted text={`Held by ${E.fname(G, t.owner)} with ${menText(t.men)}`} />
                <Qm
                  tip={`The chance assumes the garrison stays as it is.${t.owner === R ? ' Other powers may attack it at the same time.' : ' They may recruit or move men before the battle.'}`}
                />
              </div>
            )}
          </div>
        );
      })}
    </>
  );
}

/** The Command tab's orders: two short lines per destination, the target with its odds, then each army sent with its cancel. */
function OrderLines({ G, me }: { G: GameState; me: FactionId }) {
  const groups: Record<string, Order[]> = {},
    keys: string[] = [];
  for (const o of E.ordersOf(G, me)) {
    const k = o.march != null ? `m${o.march}` : String(o.to);
    if (!groups[k]) {
      groups[k] = [];
      keys.push(k);
    }
    groups[k].push(o);
  }
  return (
    <ul class="cmd-orders">
      {keys.map((key) => {
        const list = groups[key]!,
          first = list[0]!,
          march = first.march != null ? E.marchById(G, first.march) : null,
          to = march ? march.to : first.to,
          t = G.provinces[to]!,
          mine = t.owner === me,
          pv = E.attackPreview(G, me, to);
        return (
          <li>
            <div class="cmd-order-head">
              <span class="cmd-order-to">
                {mine ? 'March to ' : 'Attack '}
                {t.name}
              </span>
              <span class="hint num">
                {pv.men} men{march ? ` · arrives in ${turnsText(march.left)}` : ''}
              </span>
              {mine ? null : (
                <span
                  class="num cmd-odds"
                  tabIndex={0}
                  data-tip={`Strength ${Math.round(pv.strength)} against ${Math.round(pv.defence)}. Held by ${E.fname(G, t.owner)} with ${menText(t.men)}. The chance assumes the garrison stays as it is.`}
                >
                  {oddsPct(pv.chance)}
                </span>
              )}
            </div>
            <div class="cmd-sources">
              {list.map((o) => (
                <span class="cmd-source">
                  {G.provinces[o.from]!.name} <span class="num">{o.men}</span>
                  <button
                    class="cmd-cancel"
                    data-act="unorder"
                    data-from={o.from}
                    data-to={o.to}
                    data-march={o.march != null ? o.march : undefined}
                    aria-label={`Cancel order from ${G.provinces[o.from]!.name}`}
                    title="Cancel this order"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

const pc = (v: number) => Math.round(v * 100);

/** The two bars to an early victory: share of Europe's income, and the lead over the next earner. */
export function VictoryMeter({ G, me }: { G: GameState; me: FactionId }) {
  const d = E.dominance(G, me),
    C = E.CFG,
    V = E.victoryBar(G),
    hard = G.difficulty !== 'easy';
  const at = (v: number, max: number) => `${Math.min(100, (v / max) * 100)}%`;
  const tick = (v: number, max: number, text: string) => (
    <>
      <b class="cmd-tick" style={{ left: at(v, max) }} />
      <span class="cmd-tick-label" style={{ left: at(v, max) }}>
        {text}
      </span>
    </>
  );
  const bar = (value: number, max: number, met: boolean, marks: ComponentChildren) => (
    <div class={`cmd-gauge${met ? ' met' : ''}${marks ? ' marked' : ''}`}>
      <i class="cmd-fill" style={{ width: at(value, max) }} />
      {marks}
    </div>
  );
  let line: ComponentChildren = null;
  if (hard) {
    // Pressure on the leader in plain words.
    const pr = E.alarm(G),
      heg = G.hegemon;
    const n = `${Math.round(pr * 50)}%${pr >= 2 ? ', full force' : ''}`;
    if (heg === me)
      line = (
        <>
          <b>Pressure on you: {n}.</b>
          <Qm
            tip={
              pr >= 1
                ? 'You are Europe’s hegemon: expect coalition wars and no easy peace.'
                : 'The other courts are growing wary and arming.'
            }
          />
        </>
      );
    else if (heg)
      line = (
        <>
          <b>
            Pressure on {G.factions[heg]!.name}: {n}.
          </b>
          <Qm tip={pr >= 1 ? 'They are Europe’s hegemon and the courts are turning on them.' : 'The courts are growing wary of them.'} />
        </>
      );
    else
      line = (
        <>
          No pressure on you.
          <Qm
            tip={`It starts once you hold ${pc(C.balanceLow)}% of Europe’s income${gateWords(C, ' and earn more than any other court.', ' and lead the next earner by N×.')}`}
          />
        </>
      );
  }
  const shareMarks = hard ? (
    <>
      <span class="cmd-band" style={{ left: at(C.balanceLow, V.share), width: at(C.balanceHigh - C.balanceLow, V.share) }} />
      {tick(C.balanceShare, V.share, `hegemon ${pc(C.balanceShare)}%`)}
    </>
  ) : null;
  const ratioMarks = hard ? tick(C.balanceRatio, V.ratio, gateWords(C, 'pressure', `pressure ${C.balanceRatio}×`)) : null;
  return (
    <section class="cmd-section">
      <div class="eyebrow cmd-eyebrow">
        Road to victory · {diffName(G)}
        <Qm tip={`${hard ? 'Pressure on the leader builds across the shaded band. ' : ''}Fill both bars to claim an early victory.`} />
      </div>
      {line ? <p class="hint cmd-pressure">{line}</p> : null}
      <div class="cmd-meter">
        <div class="cmd-meter-head">
          <span>Share of Europe’s income</span>
          <span class="num">
            <b>{pc(d.share)}%</b> <span class="hint">of {pc(V.share)}%</span>
          </span>
        </div>
        {bar(d.share, V.share, d.share >= V.share, shareMarks)}
      </div>
      <div class="cmd-meter">
        <div class="cmd-meter-head">
          <span>Lead over {d.rival ? G.factions[d.rival]!.name : 'the next earner'}</span>
          <span class="num">
            <b>{Math.min(d.ratio, 9.99).toFixed(2)}×</b> <span class="hint">of {V.ratio}×</span>
          </span>
        </div>
        {bar(d.ratio, V.ratio, d.ratio >= V.ratio, ratioMarks)}
      </div>
      {d.met ? (
        <div class="action">
          <button class="primary" data-act="claim">
            Claim victory
          </button>
        </div>
      ) : null}
    </section>
  );
}

/** The player's choice of pope, while a schism is announced. Without onPick the buttons go by their data-act. */
export function PopeChoice({ G, me, w, onPick }: { G: GameState; me: FactionId; w: EventWarning; onPick?: (side: string) => void }) {
  const sides = w.sides;
  if (!sides || sides[me] == null) return <small>Only the Catholic courts take sides; you stay out of it.</small>;
  return (
    <>
      <small>
        {w.chosen ? `You back the pope in ${E.POPES[sides[me]!]}.` : `Choose a pope, or your court backs ${E.POPES[sides[me]!]}.`}
        <Qm tip="Courts on the other side will like you less, and some may go to war with you over it." />
      </small>
      <div class="action" style={{ marginTop: '6px' }}>
        {Object.keys(E.POPES).map((k) => (
          <button data-act="pope" data-side={k} class={sides[me] === k ? 'primary' : undefined} onClick={onPick && (() => onPick(k))}>
            Back {E.POPES[k]} (
            {Object.keys(sides)
              .filter((f) => f !== me && sides[f] === k)
              .map((f) => E.fname(G, f).replace(/^The /, ''))
              .join(', ') || 'alone'}
            )
          </button>
        ))}
      </div>
    </>
  );
}

const turnsLeft = (left: number) => `${left}${left === 1 ? ' turn' : ' turns'} left`;

/** The Command tab's events: the one announced and those under way. */
export function EventsBlock({ G, me }: { G: GameState; me: FactionId }) {
  const st = E.eventStatus(G),
    rows: ComponentChildren[] = [];
  const C = E.CFG;
  const w = st.warn;
  if (w) {
    const n = w.at - G.turn,
      ts = w.lose
        ? (w.lose[me] || []).filter((t) => G.provinces[t]!.owner === me)
        : w.targets && w.targets[me] != null && G.provinces[w.targets[me]!]!.owner === me
          ? [w.targets[me]!]
          : [];
    rows.push(
      <li>
        <b>{eventLabel(w)}</b> <span class="hint">{n <= 1 ? 'next turn' : `in ${n} turns`}</span>
        {w.type === 'unrest' ? (
          <small>
            {ts.length
              ? `${ts.map((t) => G.provinces[t]!.name).join(', ')} will rise in revolt.`
              : 'Your realm is too small to be troubled.'}
          </small>
        ) : null}
        {w.type === 'plague' ? (
          <small>
            Breaks out in {G.provinces[w.p!]!.name}
            <Qm tip="It then spreads to neighbouring provinces that hold troops. Empty provinces stop it." />
          </small>
        ) : null}
        {w.type === 'vikings' || w.type === 'pirates' ? (
          <small>
            {w.type === 'vikings' ? 'Atlantic and Baltic' : 'Mediterranean'} coasts
            <Qm tip={`One landing a turn for ${C.raidTurns} turns, never on a capital or where a leader stands.`} />
          </small>
        ) : null}
        {w.type === 'schism' ? <PopeChoice G={G} me={me} w={w} /> : null}
        {w.type === 'harvest' ? (
          <Qm
            tip={`For ${C.harvestTurns} turns its provinces will pay ${Math.round(C.harvestCut * 100)}% less and their garrisons will lose ${Math.round(C.harvestLoss * 100)}% a turn.`}
          />
        ) : null}
      </li>,
    );
  }
  for (const a of st.active) {
    const left = a.end - G.turn;
    if (a.type === 'plague') {
      const sick = G.provinces.filter((p) => p.plague! > 0),
        mine = sick.filter((p) => p.owner === me);
      rows.push(
        <li>
          <b>Plague</b>{' '}
          <span class="hint">
            {sick.length} {sick.length === 1 ? 'province' : 'provinces'} sick
          </span>
          <small>
            {mine.length ? `Yours: ${mine.map((p) => p.name).join(', ')}. ` : ''}
            {G.turn < a.start + C.plagueSpread ? (
              <>
                Still spreading
                <Qm tip="It spreads to neighbouring provinces with troops: empty a border province to stop it. Sick provinces are ringed on the map." />
              </>
            ) : (
              'No longer spreading'
            )}
          </small>
        </li>,
      );
    }
    if (a.type === 'schism')
      rows.push(
        <li>
          <b>Papal schism</b> <span class="hint">{turnsLeft(left)}</span>
          <small>
            {a.sides && a.sides[me] ? `You back the pope in ${E.POPES[a.sides[me]!]}.` : ''}
            <Qm tip="Wars fought over the schism end when it heals." />
          </small>
        </li>,
      );
    if (a.type === 'vikings' || a.type === 'pirates')
      rows.push(
        <li>
          <b>{E.EVENT_NAMES[a.type]}</b> <span class="hint">{turnsLeft(left)}</span>
          <small>{a.type === 'vikings' ? 'Atlantic and Baltic' : 'Mediterranean'} coasts, one landing a turn</small>
        </li>,
      );
    if (a.type !== 'harvest') continue;
    rows.push(
      <li>
        <b>{eventLabel(a)}</b> <span class="hint">{turnsLeft(left)}</span>
        <Qm
          tip={`Its provinces pay ${Math.round(C.harvestCut * 100)}% less and their garrisons lose ${Math.round(C.harvestLoss * 100)}% a turn.`}
        />
      </li>,
    );
  }
  return rows.length ? (
    <section class="cmd-tile ${'wide'}">
      <div class="cmd-tile-title">Events</div>
      <ul class="evlist cmd-events">{rows}</ul>
    </section>
  ) : null;
}

/** How the player's realm ended, when it has. */
function Fallen({ G, me }: { G: GameState; me: FactionId }) {
  const F = G.factions[me]!;
  return (
    <p>
      {F.fell
        ? `${F.leader} fell at ${G.provinces[F.fell.at]!.name}${
            F.fell.left === 0
              ? '. You had no other lands, and your realm is no more.'
              : F.fell.here
                ? ', your last province. It rose in revolt, and your realm is no more.'
                : F.fell.left === 1
                  ? ', and your realm broke apart: your last province rose in revolt.'
                  : ', and your realm broke apart: every province rose in revolt.'
          }`
        : 'Your realm has fallen.'}{' '}
      The other powers fight on; use New game under Menu to try again.
    </p>
  );
}

/** One figure in a tile: the number large, what it is small beneath. */
const Stat = ({ v, label, cls }: { v: ComponentChildren; label: ComponentChildren; cls?: string }) => (
  <div class="cmd-stat">
    <b class={`num${cls ? ` ${cls}` : ''}`}>{v}</b>
    <span>{label}</span>
  </div>
);
const signed = (n: number) => `${n >= 0 ? '+' : '−'}${Math.abs(n).toFixed(0)}`;

export function Command() {
  const G = S.G,
    me = G.player!,
    F = G.factions[me]!;
  if (!F.alive) return <Fallen G={G} me={me} />;
  const C = E.CFG;
  const inc = E.income(G, me),
    up = E.upkeep(G, me);
  const orders = E.ordersOf(G, me).length;
  const act = atWork(G, me),
    pil = pilgrimGold(G, me) + (F.held || []).filter((c) => c.type === 'tithe').reduce((n, c) => n + E.cardSize(G, me, c), 0);
  const eff = E.efficiency(G, me),
    waste = E.hoardLoss(F.gold),
    net = inc - up - waste + pil;
  const extras: ComponentChildren[] = [];
  if (eff < 0.995) extras.push(<Tipq tip="Already taken off the income.">{Math.round((1 - eff) * 100)}% tax on a large realm</Tipq>);
  if (pil) extras.push(<span>+{pil} from pilgrim roads and tithes</span>);
  if (waste > 0)
    extras.push(
      <span class="cmd-warn">
        −{waste.toFixed(0)} wasted: spend the gold beyond {C.hoardFree}
      </span>,
    );
  return (
    <>
      <Proposals />
      <section class="cmd-section">
        <div class="eyebrow cmd-eyebrow">Orders this turn{orders ? <span class="cmd-count">{orders}</span> : null}</div>
        {orders ? (
          <OrderLines G={G} me={me} />
        ) : (
          <p class="hint cmd-none">None yet. Pick one of your provinces, pick its army, then pick where it should go.</p>
        )}
      </section>
      <VictoryMeter G={G} me={me} />
      <div class="cmd-tiles">
        <section class={`cmd-tile wide${waste > 0 ? ' alert' : ''}`}>
          <div class="cmd-tile-title">Treasury</div>
          <div class="cmd-stats">
            <Stat v={Math.floor(F.gold)} label="gold" />
            <Stat v={`+${inc.toFixed(0)}`} label="income" />
            <Stat v={`−${up.toFixed(0)}`} label="upkeep" />
            <Stat v={signed(net)} label="net a turn" cls={net >= 0 ? 'cmd-pos' : 'cmd-neg'} />
          </div>
          {extras.length ? (
            <div class="cmd-extras">
              {extras.map((x, i) => (
                <>
                  {i ? ' · ' : ''}
                  {x}
                </>
              ))}
            </div>
          ) : null}
        </section>
        <section class="cmd-tile">
          <div class="cmd-tile-title">
            Troops
            <Qm tip="New recruits are raised at this quality. Each level makes every man stronger in battle." />
          </div>
          <div class="cmd-stats">
            <Stat
              v={
                <>
                  {F.tech}
                  <small>/{C.techMax}</small>
                </>
              }
              label="quality"
            />
            <Stat v={`×${E.qualityMult(F.tech).toFixed(2)}`} label="strength" />
          </div>
          {F.tech < C.techMax ? (
            <button class="cmd-tile-btn" data-act="tech" disabled={F.gold < E.techCost(F)}>
              Train better · {E.techCost(F)} gold
            </button>
          ) : (
            <p class="hint cmd-tile-note">Your troops are the best there are.</p>
          )}
        </section>
        {G.cards ? (
          <section class="cmd-tile">
            <div class="cmd-tile-title">Fortune</div>
            <div class="cmd-stats">
              <Stat
                v={
                  <>
                    {(F.held || []).length}
                    <small>/{C.handMax}</small>
                  </>
                }
                label="in hand"
              />
              <Stat v={act.length} label="at work" />
            </div>
            <button class="cmd-tile-btn" data-tab="cards">
              Open cards
            </button>
          </section>
        ) : null}
        <EventsBlock G={G} me={me} />
      </div>
    </>
  );
}
