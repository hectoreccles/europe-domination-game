// What the page says about a province: who holds it, its force and its land, and what it means for you.
// The hover tip (tip.ts) and the province card on a touch screen (OrdersCard.tsx) both draw ProvSummary.
import type { Army, FactionId, GameState, Province } from '../../engine/types.ts';
import { Qm } from '../components/common.tsx';
import { TroopRow } from '../components/TroopGlyph.tsx';
import { E, R } from '../core.ts';
import { color, goldText, menText, oddsPct, qualText } from '../format.ts';
import { RelChip, relOf } from '../panes/Standings.tsx';
import { leaderOf } from '../recruit.ts';

export const Crown = () => (
  <span class="crown" aria-hidden="true">
    ♛
  </span>
);
export const turnWord = (n: number) => (n === 1 ? 'turn' : 'turns');

/** The plague here or next door, in words, or null. */
export function plagueText(G: GameState, me: FactionId | null, p: Province) {
  if (p.plague! > 0) return `Plague, ${p.plague} more ${turnWord(p.plague!)}`;
  const near =
    p.owner === me &&
    p.men > 0 &&
    p.adj.some((j) => G.provinces[j]!.plague! > 0) &&
    E.eventStatus(G).active.some((a) => a.type === 'plague' && G.turn < a.start + E.CFG.plagueSpread && p.plagueId !== a.id);
  return near ? 'Plague next door' : null;
}
/** A failed harvest here, in words, or null. */
export function famineText(p: Province) {
  return p.famine! > 0 ? `Failed harvest, ${p.famine} more ${turnWord(p.famine!)}` : null;
}

/** Plague, a failed harvest and the leader if he is there. With explain, each carries its ? (the hover tip cannot take a pointer). */
export function ProvNotes({ G, me, p, explain }: { G: GameState; me: FactionId | null; p: Province; explain: boolean }) {
  const C = E.CFG,
    plague = plagueText(G, me, p),
    famine = famineText(p);
  const why = (tip: string) => (explain ? <Qm tip={tip} /> : null);
  return (
    <>
      {plague ? (
        <p class="hint evhint">
          {plague}
          {why(
            p.plague! > 0
              ? `The garrison loses ${Math.round(C.plagueToll * 100)}% a turn, and the plague spreads to neighbouring provinces that hold troops.`
              : 'While troops are here it may spread in. Empty the province to keep it out.',
          )}
        </p>
      ) : null}
      {famine ? (
        <p class="hint evhint">
          {famine}
          {why(`Pays ${Math.round(C.harvestCut * 100)}% less, and the garrison loses ${Math.round(C.harvestLoss * 100)}% a turn.`)}
        </p>
      ) : null}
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
              {why(`He leads ${E.fname(G, p.owner)}. Beat this army and he may fall, and with him their realm.`)}
            </>
          )}
        </p>
      ) : null}
    </>
  );
}

/** What the player could do about a province not theirs: the men already ordered against it, or failing that the
 *  men free to march from their provinces next door, and the odds of either taking it. Null when there is nothing to say. */
export function attackOutlook(G: GameState, me: FactionId | null, p: Province) {
  if (!me || p.owner === me || !G.factions[me]?.alive) return null;
  const rel = p.owner === R ? null : relOf(G, me, p.owner);
  if (rel === 'ally' || rel === 'truce') return null;
  const orders = E.ordersOf(G, me).filter((o) => o.to === p.i),
    u: Army = {};
  let men = 0,
    qm = 0;
  const add = (a: Army, n: number, q: number) => {
    E.addArmy(u, a);
    men += n;
    qm += n * q;
  };
  if (orders.length) for (const o of orders) add(o.u, o.men, G.provinces[o.from]!.q);
  else
    for (const j of p.adj) {
      const q = G.provinces[j]!;
      if (q.owner !== me) continue;
      const a = E.orderableArmy(G, j),
        n = E.total(a);
      if (n) add(a, n, q.q);
    }
  if (!men) return null;
  // As the move card asks for them (MoveAfter): without naming the attacker, so card boosts are not in them.
  const chance = E.assaultOdds(G, u, qm / men, p, undefined as unknown as FactionId).chance;
  return { men, chance, ordered: orders.length > 0 };
}

/** The province's line for its own player: orders out and in, and a new conquest settling. */
function ownLines(G: GameState, me: FactionId, p: Province) {
  const out: string[] = [],
    mine = E.ordersOf(G, me),
    outs = mine.filter((o) => o.from === p.i),
    ins = mine.filter((o) => o.to === p.i);
  if (outs.length)
    out.push(`Sending ${menText(outs.reduce((n, o) => n + o.men, 0))} to ${outs.map((o) => G.provinces[o.to]!.name).join(', ')}`);
  if (ins.length) out.push(`${menText(ins.reduce((n, o) => n + o.men, 0))} arriving`);
  if ((p.unrest || 0) > 0) out.push(`Pays ${Math.round(E.settled(p) * 100)}% while it settles`);
  return out;
}

/** Development as the pips the map draws. */
export const LevelPips = ({ level }: { level: number }) => (
  <span class="lv" aria-label={`Development ${level} of ${E.CFG.levelMax}`}>
    {Array.from({ length: E.CFG.levelMax }, (_, k) => (
      <i class={k < level ? 'on' : undefined} />
    ))}
  </span>
);

/** A province at a glance: who holds it (head), its force and its land side by side, the troops as marks, then the
 *  notes and what it means for the player. With explain, notes carry their ? (the hover tip cannot take a pointer). */
export function ProvSummary({
  G,
  me,
  p,
  head,
  explain,
}: {
  G: GameState;
  me: FactionId | null;
  p: Province;
  head: boolean;
  explain: boolean;
}) {
  const look = attackOutlook(G, me, p),
    own = me && p.owner === me ? ownLines(G, me, p) : [];
  return (
    <>
      {head ? (
        <header class="ps-head">
          <h3>{p.name}</h3>
          <div class="ps-owner">
            <i class="ps-shield" style={{ background: color(p.owner) }} />
            <span class="ps-oname">{p.owner === me ? 'Your land' : E.fname(G, p.owner)}</span>
            {p.owner !== me && p.owner !== R ? <RelChip G={G} me={me} f={p.owner} /> : null}
          </div>
        </header>
      ) : null}
      <div class="ps-bands">
        <section>
          <h4>Force</h4>
          <div class="ps-big">
            {p.men ? (
              <>
                <b class="num">{p.men}</b> men
              </>
            ) : (
              'Unguarded'
            )}
          </div>
          <div class="ps-sub">
            {p.men ? `Quality ${qualText(p.q)} · ` : ''}Defence {Math.round(E.defenceOf(p, G))}
          </div>
        </section>
        <section>
          <h4>Land</h4>
          <div class="ps-big">
            <b class="num">{goldText(E.provIncome(p))}</b> gold
          </div>
          <div class="ps-sub">
            <LevelPips level={p.level} /> · Wealth {p.wealth}
          </div>
        </section>
      </div>
      <TroopRow u={p.u} />
      <ProvNotes G={G} me={me} p={p} explain={explain} />
      {look ? (
        <p class={`ps-look${look.chance >= 0.5 ? ' good' : ' bad'}`}>
          {look.ordered ? `Ordered: ${menText(look.men)}, ` : `Your ${menText(look.men)} next door: `}
          <b>{oddsPct(look.chance)}</b> to take it{look.ordered ? '' : ' if all attack'}
        </p>
      ) : null}
      {own.map((t) => (
        <p class="ps-look">{t}</p>
      ))}
    </>
  );
}
