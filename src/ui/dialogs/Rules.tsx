// The Rules dialog. Every number in it is read from the live rules (E.CFG), so it stays true when they change.
import type { ComponentChildren } from 'preact';
import type { Faction, FactionId, Kind } from '../../engine/types.ts';
import { RARITY_NAME, SORT_NAME } from '../cards.ts';
import { CardBadge } from '../components/Cards.tsx';
import { D, E, S } from '../core.ts';
import { byDifficulty, conquestRule, RATE_NAME } from '../rules.ts';

const C = E.CFG;
const pct = (x: number) => Math.round(x * 100);
/** The engine's price helpers read only a faction's quality. */
const atQuality = (q: number) => ({ tech: q }) as Faction;

// The head starts and handicaps (startMen, startTech in the data), as one sentence.
function HeadStarts() {
  const more: Record<number, string[]> = {},
    less: Record<number, string[]> = {},
    tech: string[] = [];
  for (const f of D.factions) {
    const p = f[3],
      n = f[1].replace(/^The /, 'the ');
    if (p.startMen && p.startMen !== 1) {
      const k = Math.round(Math.abs(p.startMen - 1) * 100),
        g = p.startMen > 1 ? more : less;
      (g[k] = g[k] || []).push(n);
    }
    if (p.startTech) tech.push(n);
  }
  const names = (a: string[]) => (a.length > 1 ? `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}` : a[0]!);
  const list = (g: Record<number, string[]>, word: string) =>
    Object.keys(g)
      .map(Number)
      .sort((a, b) => b - a)
      .map((k, i) => names(g[k]!).replace(/^the /, i ? 'the ' : 'The ') + (i ? ' ' : ' begin with ') + k + '%' + (i ? '' : ` ${word}`))
      .join(', ');
  const parts: string[] = [];
  if (Object.keys(more).length) parts.push(list(more, 'more than that in each of theirs'));
  if (Object.keys(less).length) parts.push(list(less, 'fewer'));
  if (tech.length) parts.push(`${names(tech).replace(/^the /, 'The ')} also begin with quality 1 troops`);
  if (!parts.length) return null;
  return (
    <p>
      <b>Head starts</b>: every province begins with 4 men plus half its wealth, in the court’s usual mix of troops. {parts.join('. ')}.
    </p>
  );
}

/** The quality ladder: strength, price and upgrade cost at each level. */
function QualityTable() {
  const qs = Array.from({ length: C.techMax + 1 }, (_, q) => q);
  return (
    <table>
      <tbody>
        <tr>
          <th>Quality</th>
          {qs.map((q) => (
            <th>{q}</th>
          ))}
        </tr>
        <tr>
          <td>Strength per man</td>
          {qs.map((q) => (
            <td>{E.qualityMult(q).toFixed(2)}</td>
          ))}
        </tr>
        <tr>
          <td>Price of a spearman</td>
          {qs.map((q) => (
            <td>{E.unitCost(atQuality(q), 'spear')}</td>
          ))}
        </tr>
        <tr>
          <td>Price of a knight</td>
          {qs.map((q) => (
            <td>{E.unitCost(atQuality(q), 'cav')}</td>
          ))}
        </tr>
        <tr>
          <td>Cost to reach</td>
          <td>–</td>
          {qs.slice(0, -1).map((q) => (
            <td>{E.techCost(atQuality(q))}</td>
          ))}
        </tr>
      </tbody>
    </table>
  );
}

/** Each court's leader and where he starts. */
function LeadersTable() {
  const G = S.G;
  return (
    <table>
      <tbody>
        <tr>
          <th>Court</th>
          <th>Leader</th>
          <th>Starts in</th>
        </tr>
        {D.factions.map((f) => (
          <tr>
            <td>{f[1].replace(/^The /, '')}</td>
            <td>{(D.leaders || ({} as Record<FactionId, string>))[f[0]] || ''}</td>
            <td>{G.byId[D.start[f[0]]![0]!]!.name}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** The kinds of troops: what each costs and how it fights, and the table of matchups. */
function TroopsTable() {
  const K: Kind[] = E.KINDS;
  return (
    <>
      <table>
        <tbody>
          <tr>
            <th>Kind</th>
            <th>Attack</th>
            <th>Defence</th>
            <th>Cohesion</th>
            <th>Price</th>
            <th>Upkeep</th>
            <th />
          </tr>
          {K.map((k) => {
            const U = E.UNITS[k];
            return (
              <tr>
                <td>
                  <b>{U.name}</b>
                  {U.horse ? (
                    <>
                      {' '}
                      <span class="hint">mounted</span>
                    </>
                  ) : null}
                </td>
                <td>{U.att}</td>
                <td>{U.def}</td>
                <td>{Math.round(U.coh * 10)}/10</td>
                <td>{U.cost}</td>
                <td>{(U.up * C.upkeep).toFixed(2)}</td>
                <td class="hint">
                  {U.blurb}
                  {k === 'harch' ? ' Raised only by the Muslim powers, the Byzantines and the Polish.' : ''}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p>
        How well each kind fights each other kind. The row fights, the column is fought; 1 is even, 2 is twice as hard. Both sides get their
        own multiplier, so spearmen against knights count both the spearmen’s {E.VS.spear.cav} and the knights’ {E.VS.cav.spear}.
      </p>
      <table>
        <tbody>
          <tr>
            <th>Fights →</th>
            {K.map((k) => (
              <th>{E.UNITS[k].name}</th>
            ))}
          </tr>
          {K.map((a) => (
            <tr>
              <td>
                <b>{E.UNITS[a].name}</b>
              </td>
              {K.map((d) => {
                const v = E.VS[a][d];
                return <td style={`color:${v > 1.15 ? 'var(--ally)' : v < 0.85 ? 'var(--war)' : 'inherit'}`}>{v.toFixed(1)}</td>;
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

function Goal() {
  return (
    <>
      <h3>Goal</h3>
      <p>
        Rule Europe. Conquer every province, or dominate it: a court that holds <b>{pct(C.victoryShare)}% of the map’s income</b> and earns{' '}
        <b>{C.victoryRatio}× the income</b> of the next biggest earner at the end of a turn has won, you or any other. Provinces nobody
        holds are rebel land: rebels never attack, but they slowly reinforce.
      </p>
    </>
  );
}

function ATurn() {
  return (
    <>
      <h3>A turn</h3>
      <ul>
        <li>
          Spend gold (develop provinces, recruit, buy better troops) and give move orders as you like. Spending happens at once; moves are
          only orders.
        </li>
        <li>
          Press <b>End turn</b> and every power’s orders, yours and the computer’s, are carried out at the same moment. Nobody sees anyone
          else’s orders.
        </li>
        <li>
          The battles are fought one at a time, power by power: a battle belongs to the first of its attackers in the order of play. The
          turn is played back on the map as it goes. It opens with every army on the road at once, as faint arrows, because they all set out
          at the same moment; each arrow turns bold when its battle comes up, about a second a battle, while the Chronicle lists what
          happens and stays open afterwards. <b>Skip</b> or Esc jumps to the result, or to a battle of yours that needs an answer, and{' '}
          <b>Turn replay</b> in the Menu sets the pace or turns it off.
        </li>
        <li>
          Armies move one province per turn, to a neighbour by land or across a dashed sea crossing. Men who leave a province no longer
          defend it.
        </li>
        <li>
          <b>Marches</b>: an army can be sent to any province of yours that your own land reaches. It takes the shortest road, one province
          a turn, and defends wherever it stands on the way. The march ends when it arrives, when you cancel it, or when the road is cut.
        </li>
        <li>Attacking a power you are at peace with declares war when the attack lands.</li>
      </ul>
    </>
  );
}

function GivingOrders() {
  return (
    <>
      <h3>Giving orders</h3>
      <ul>
        <li>
          Hover over a province to see it; click one to give orders there. In one of yours, pick its army, then pick the neighbour it should
          go to, or a distant province of yours for a march, and choose who goes: <b>All</b>, <b>Half</b>, <b>Strike</b> (the horsemen and
          men-at-arms), or <b>By kind</b> with − and + for each kind. It opens on All. Max sends every free man of a kind. Provinces the
          army cannot reach are dimmed. Men you do not send stay to defend the province and can be given another order.
        </li>
        <li>
          Several of your armies can attack the same province; the order screen shows the total and your chance. Arrows on the map show your
          orders; cancel them in the Command tab or the province card.
        </li>
      </ul>
    </>
  );
}

function Troops() {
  return (
    <>
      <h3>Troops</h3>
      <p>
        Armies are made of kinds of troops, each with its own price, upkeep and way of fighting. Spearmen and archers are far stronger
        behind walls than storming them; knights and men-at-arms attack well; peasants are cheap, weak and the first to run. Rebel land is
        held by peasant levies with a few spearmen and men-at-arms.
      </p>
      <p>
        <b>Raising troops</b>: pick one of your provinces and press Raise troops. Choose <b>Offensive</b> (mostly knights and men-at-arms),{' '}
        <b>Balanced</b> (your court’s usual mix) or <b>Defensive</b> (mostly spearmen and archers) and how many men, or choose{' '}
        <b>By kind</b> and set each kind with − and +. The screen opens on the choice you made last time; each mix starts at as many men as
        your treasury pays for, and Max spends the rest of your gold on one kind. Only the Muslim powers (the Egyptians, the Almohads and
        the Turks), the Byzantines and the Polish can raise horse archers. The computer courts choose among the same three mixes.
      </p>
      <TroopsTable />
    </>
  );
}

function Leaders() {
  return (
    <>
      <h3>Leaders</h3>
      <p>
        Every court has one leader, who starts in its first province. He is a single man who fights as <b>{C.leaderKnights} knights</b>, and
        every other man in an army he leads into an attack fights <b>{pct(C.leaderBoost)}% harder</b>
        {C.leaderDefBoost ? ` (${pct(C.leaderDefBoost)}% harder in a garrison he holds)` : ''}. He costs nothing to keep and never dies of
        casualties. A gold ring and a crown on the map mark where he is. He rides with the army when you move troops out of his province;
        set him to 0 in the move table to leave him behind.
      </p>
      <ul>
        <li>
          <b>If his army loses a battle</b>, he usually gets away to a neighbouring province of his court. He falls with {pct(C.leaderFall)}
          % of the chance his army had of losing: losing an attack at 50% odds, he falls 1 time in{' '}
          {Math.round(1 / (0.5 * (C.leaderFall as number)))}; at 90% odds, 1 time in {Math.round(1 / (0.1 * (C.leaderFall as number)))}.
          With a Royal bodyguard he always gets away. With no province of his own to ride to, he falls.
        </li>
        <li>
          <b>When a leader falls</b>, his court is out of the game. Every province it holds rises in revolt and keeps its troops. If he fell
          defending a province, the winner takes it.
        </li>
        <li>
          <b>Falling back</b> always saves him: he leaves with the garrison.
        </li>
      </ul>
      <LeadersTable />
    </>
  );
}

/** What each fortune card does, at level 1 and the base size. */
function cardEffects(): Record<string, ComponentChildren> {
  return {
    gold: `${C.cardGold} gold.`,
    troops: `${C.cardTroopGold} gold’s worth of one kind.`,
    garrison: `${C.cardGarrison} men in your court’s balanced mix.`,
    ally: 'an alliance with a power you are not at war with, if both of you have room for one.',
    pilgrim: `${C.cardPilgrim} gold a turn for ${C.cardPilgrimTurns} turns.`,
    merc: `${C.cardMerc} men in your balanced mix join your leader each turn for ${C.cardMercTurns} turns. With so few men, they are always the two kinds your court raises most.`,
    boost: (
      <>
        one kind fights <b>{pct(C.cardBoost)}% harder</b> in attack and defence for the rest of the game. It is spent when played; play it
        again for the same kind and the boosts add up, to {pct(C.cardBoost * C.cardLevelMax)}% at most.
      </>
    ),
    guard: C.guardFull
      ? 'while held, your leader always gets away from a lost battle if he has a province of his own to ride to. You hold one at most.'
      : `while held, your leader gets away from ${pct(C.cardGuard)}% of the defeats he would otherwise fall in.`,
    guild: `one kind other than peasants costs ${pct(C.cardGuild)}% less to raise while held.`,
    land: 'a rebel province on your border becomes yours, shown on the map, and your troops are spread evenly across all your provinces. Offered only at the start.',
    charter: `another ${C.cardCharter} of land free of tax while held.`,
    tithe: `${C.cardTithe} gold a turn while held.`,
    plague: `the biggest garrison of a court at war with you, on your border, loses ${pct(C.cardPlague)}% of its men.`,
    truce: 'peace with the strongest court you are at war with.',
    harvest: `${pct(C.cardHarvest)}% more income, paid each turn for ${C.cardHarvestTurns} turns.`,
    fortify: `every garrison of yours defends ${pct(C.cardFortify)}% harder for ${C.cardFortifyTurns} turns.`,
    crusade: `every army of yours attacks ${pct(C.cardCrusade)}% harder for ${C.cardCrusadeTurns} turns.`,
    masons: `every garrison of yours defends ${pct(C.cardMasons)}% harder while held.`,
    drill: `every army of yours attacks ${pct(C.cardDrill)}% harder while held.`,
  };
}

function FortuneCards() {
  const CD = cardEffects(),
    odds = C.cardOdds as Record<string, number>;
  return (
    <>
      <h3>Fortune cards</h3>
      <p>
        At the start you pick one of three cards dealt at random. After that, every battle your leader fights and wins offers three more to
        pick from, against another power or against rebels; or turn them all down for {C.cardSkipGold} gold. A province whose garrison falls
        back before your leader’s attack counts as a win too, and earns a choice of cards; one taken by an army without him earns nothing.
        Each card has a rarity, and the rarer it is, the more it is worth. Each card offered is{' '}
        {E.RARITIES.map((r) => `${r} ${pct(odds[r]!)}%`).join(', ')}.
      </p>
      <p>
        A card picked goes into your <b>hand</b>, which holds at most <b>{C.handMax}</b>. With a full hand, taking a new card means first
        playing one of your cards there and then, or throwing one away. Cards come in three sorts:
      </p>
      <ul>
        <li>
          <b>Tactics</b> are played from the Realm tab whenever you choose, while you give your orders, and are then gone.
        </li>
        <li>
          <b>Timed</b> cards are played the same way, then work for a number of turns. Once played they free their place in the hand.
        </li>
        <li>
          <b>Edicts</b> work for as long as you hold them, and keep their place in the hand. Throw one away and it stops working.
        </li>
      </ul>
      <p>
        <b>Levels.</b> A card you are offered while you hold the same card (for the same kind of troops, where it names one) merges into
        yours instead of taking a new place in your hand. It goes up a level, to level {C.cardLevelMax} at most, and each level adds its
        effect again: a level 2 treasury gives twice the gold, a level 2 charter frees twice the land. Cheaper troops and poisoned wells
        grow by the same share of what is left ({[1, 2, 3].map((l) => `${pct(1 - (1 - C.cardGuild) ** l)}%`).join(', ')} for the guild).
        Land, alliances, truces and the bodyguard never merge.
      </p>
      <p>
        <b>Cards of gold and men grow with your realm.</b> Treasury, troops, garrison, pilgrim road, mercenary company and church tithes are
        the sizes listed below while your income is {C.cardScaleIncome} or less. Beyond that they grow in proportion: at an income of{' '}
        {3 * C.cardScaleIncome} they are three times as big. A pilgrim road or a mercenary company keeps the size it had when you played it.
      </p>
      <ul class="clist">
        {['tactic', 'timed', 'edict'].map((so) =>
          E.RARITIES.map((r) =>
            E.CARD_TYPES.filter((t) => E.CARD_RARITY[t] === r && E.CARD_SORT[t] === so).map((t) => (
              <li>
                <CardBadge type={t} rarity={r} sm />
                <div class="cd">
                  <b>{E.CARD_NAMES[t]}</b>{' '}
                  <span class={`r-${r}`} style="color:var(--rc);font-weight:600">
                    {RARITY_NAME[r]} {SORT_NAME[so]!.toLowerCase()}
                  </span>
                  : {CD[t]}
                </div>
              </li>
            )),
          ),
        )}
      </ul>
      <p>
        New men from a card join your leader. The Realm tab shows your hand and the cards at work for you; the Courts tab shows those of
        every other court.
      </p>
      <p>
        The computer courts play by the same rules: each picks a start card and a card for every battle its leader wins, and decides like
        you which to keep, which to play and when. A Papal truce or an alliance card binds the other court, you included, whoever plays it.
      </p>
    </>
  );
}

function Events() {
  return (
    <>
      <h3>Events</h3>
      <p>
        Now and then something befalls Europe. The first event comes between turns {C.eventFirst} and {C.eventFirst + C.eventGap}, and each
        later one {C.eventMin} to {C.eventMax} turns after the last. Every event is announced {C.eventWarn} turns ahead, so you can prepare;
        the Command tab shows what is coming.
      </p>
      <ul>
        <li>
          <b>Failed harvest</b>, in northern or southern Europe: for {C.harvestTurns} turns every province there pays {pct(C.harvestCut)}%
          less, and its garrison loses {pct(C.harvestLoss)}% of its men each turn (never the leader). A full treasury tides you over.
        </li>
        <li>
          <b>Plague</b> breaks out in a port and, for {C.plagueSpread} turns, spreads to{' '}
          {(C.plagueChance as number) >= 1
            ? 'every neighbouring province that holds troops'
            : `each neighbouring province that holds troops (${pct(C.plagueChance)}% a turn for each)`}
          , across the sea crossings too, to {C.plagueCap} provinces at most. A sick garrison loses {pct(C.plagueToll)}% of its men a turn
          for {C.plagueTurns} turns
          {C.plagueCut ? `, and pays ${pct(C.plagueCut as number)}% less while sick` : ''}, then is immune. Empty provinces stop it: pull
          your troops back to quarantine, and your border stands open. Sick provinces are ringed on the map.
        </li>
        <li>
          <b>Papal schism</b>: rival popes sit in Rome and Avignon, and every Catholic court takes a side; you choose yours while it is
          announced. Rivals like each other {C.schismRel} points less, and up to {C.schismWars} pairs of rival neighbours go to war over it.
          After {C.schismTurns} turns it heals and those wars end in peace. The Orthodox and Muslim courts stay out of it.
        </li>
        <li>
          <b>Viking raids</b> on the Atlantic and Baltic coasts, and <b>pirate raids</b> on the Mediterranean: one landing a turn for{' '}
          {C.raidTurns} turns, on a coastal province of a realm of 3 or more, never its capital or where its leader stands; the richer the
          province, the likelier. The raiders come at least as strong as the garrison, often stronger. If they win, they carry off gold,
          lower the province’s development and hold it as rebels.
        </li>
        <li>
          <b>General unrest</b>: every realm of {C.unrestMin} or more provinces loses its most far-flung provinces to rebels, one for every{' '}
          {C.unrestPer} it holds, never its capital. Their garrisons fall back to a neighbouring province of yours.
        </li>
      </ul>
    </>
  );
}

function Battles() {
  const odds = (r: number) => `${Math.round(E.winProb(r, 1) * 100)}%`;
  return (
    <>
      <h3>Battles</h3>
      <ul>
        <li>
          <b>Strength</b> of an army against a particular enemy = for each man, his kind’s attack (or defence, for the garrison) × how well
          his kind fights the enemy’s mix (the table above, weighted by the enemy’s numbers) × the strength of one man at his quality. An
          army of poor cohesion fights a little worse: at the worst, {pct(C.cohesionFloor)}% of its strength. Quality
          {C.qualityStep > 1
            ? `: each quality level multiplies it by ${C.qualityStep}, so quality 2 troops are ${E.qualityMult(2).toFixed(2)}× and quality ${C.techMax} troops ${E.qualityMult(C.techMax).toFixed(2)}× as strong as quality 0.`
            : ` (1 + ${C.qualityBonus} × quality), so quality 2 troops are ${E.qualityMult(2).toFixed(1)}× as strong as quality 0.`}
        </li>
        <li>
          <b>Defenders</b> fight from walls: their strength is multiplied by {C.defenceBonus}, plus 0.08 for each development level above 1.
        </li>
        <li>
          The chance of winning is A<sup>{C.battlePower}</sup> ÷ (A<sup>{C.battlePower}</sup> + D<sup>{C.battlePower}</sup>), so bigger
          armies win far more often than not:
        </li>
      </ul>
      <table>
        <tbody>
          <tr>
            <th>Your strength vs theirs</th>
            <th>1 : 1</th>
            <th>1.25 : 1</th>
            <th>1.5 : 1</th>
            <th>2 : 1</th>
            <th>3 : 1</th>
          </tr>
          <tr>
            <td>Chance to win</td>
            {[1, 1.25, 1.5, 2, 3].map((r) => (
              <td>{odds(r)}</td>
            ))}
          </tr>
        </tbody>
      </table>
      <ul>
        <li>
          <b>The loser loses most of its men, not all</b>: 1 − {C.loserKeep} × its own chance of winning. Losing an even fight costs{' '}
          {pct(E.loserLoss(0.5))}% of the army; losing a long shot at 10% costs {pct(E.loserLoss(0.1))}%; losing a battle you were 90% to
          win costs {pct(E.loserLoss(0.9))}%. Beaten attackers’ survivors go home. A beaten garrison’s survivors fall back to a neighbouring
          province of theirs, or are lost if there is none. Rebels and raiders lose every man.
        </li>
        <li>
          The winner loses a share that grows the closer the fight was: winning 2 : 1 typically costs about a quarter of your army.
          Casualties fall first on the kinds with the poorest cohesion.
        </li>
        <li>
          <b>Falling back:</b> when a province of yours is attacked and one of your neighbouring provinces is free of attack, the turn
          pauses when it reaches that battle and you may retreat the garrison there instead of fighting. A single attacker takes the
          province unopposed and unharmed; several attackers then fight each other for it. The retreat costs {pct(C.retreatToll)}% of what
          losing the battle would (horsemen get away more easily, losing {pct(C.retreatHorse)}% of a foot soldier’s share): facing 90% odds
          you lose {Math.round(C.retreatToll * E.loserLoss(0.1) * 100)}% of the men, facing 60% odds{' '}
          {Math.round(C.retreatToll * E.loserLoss(0.4) * 100)}%, against {pct(E.loserLoss(0.1))}% and {pct(E.loserLoss(0.4))}% for losing
          the battle. Computer powers fall back on the same terms, at odds each sets for itself every turn. Leave the choice to the game and
          your garrisons fall back when the odds against them are {pct(C.autoRetreat)}% or worse, or {pct(C.leaderFlee)}% where your leader
          stands.
        </li>
        <li>
          <b>Several attackers at once:</b> the defender splits its garrison between them in proportion to their strength and fights every
          battle. The winners (the defender too, if it won any) then fight each other for the province; the defender keeps its walls. Allies
          never fight each other: the smaller army goes home.
        </li>
        <li>
          <b>Armies crossing paths:</b> if two enemies attack each other’s provinces across the same border, they meet in the field (no
          walls). The winner carries on to its target with its survivors.
        </li>
        <li>Marches into your own provinces arrive before any battle there, so they help defend it.</li>
        <li>
          The chance shown with an order assumes the garrison stays as it is. It can grow before your army arrives: recruits defend at once,
          and men can march in. The battle report says when it did, and what your chance was in the battle itself. No chance is shown above
          99% or below 1%.
        </li>
      </ul>
    </>
  );
}

function Money() {
  const kept = (w: number, rate: number) => `${Math.round(E.keepShare(w, 0, rate) * 100)}%`;
  const keptList = (rate: number) =>
    `a realm whose land is worth 70 keeps ${kept(70, rate)} of its income, one worth 100 keeps ${kept(100, rate)}, and one worth 150 keeps ${kept(150, rate)}`;
  return (
    <>
      <h3>Money</h3>
      <ul>
        <li>
          <b>Province income</b> = wealth × (1 + 0.5 × (level − 1)). Each development level adds half the province’s wealth. Developing
          costs {C.improveFlat} gold plus the province’s wealth × ({C.improveBase} + {C.improvePerLevel} × its current level), so richer
          land repays a little faster and each step takes longer to repay than the last; the maximum is level {C.levelMax}.
        </li>
        <li>
          <b>New conquests</b> drop one development level. {conquestRule()} They never revolt, so you don’t need to leave men behind.
        </li>
        {C.tax ? (
          <li>
            <b>Tax on large realms</b>: big empires are harder to run, so the more land you hold, the less of your income you keep.
            <ul>
              <li>
                The tax is reckoned on your <b>land</b>: the wealth of all your provinces, what they would pay undeveloped. A province still
                settling counts at its reduced income.
              </li>
              <li>
                The first <b>{C.taxFree}</b> of land is tax-free (a royal charter adds {C.cardCharter} more while you hold it). Each point
                beyond that trims a little off <b>all</b> your income, on a sliding scale: you keep 1 ÷ (1 + rate × land over {C.taxFree}).
              </li>
              <li>
                The rate is {C.tax}: {keptList(C.tax)}.
              </li>
              <li>
                Conquest raises the tax; development does not. An upgrade adds income but no land, so it keeps the same share as the rest of
                your income. The Command tab shows the share you are losing.
              </li>
            </ul>
          </li>
        ) : null}
        {C.hoardTax ? (
          <li>
            <b>The treasury</b> holds {C.hoardFree} gold safely. Each turn, {pct(C.hoardTax)}% of the gold beyond that is lost to waste.
          </li>
        ) : null}
        {C.sprawl ? (
          <li>
            <b>Large realms</b> lose {pct(C.sprawl)}% of all income for every province beyond {C.sprawlFree} (30 provinces keep about{' '}
            {Math.round(100 / (1 + C.sprawl * 20))}%).
          </li>
        ) : null}
        <li>
          <b>Troops</b>: each kind has its own price (the Troops table), which rises by {pct(C.qualityPrice)}% of it for every quality level
          you hold, and its own upkeep every turn. If you can’t pay, men desert from your biggest armies, the dearest kinds first.
        </li>
        {C.recruitDelay ? (
          <li>
            <b>Recruits</b> defend their province from the moment they are raised, but cannot march until the next turn.
          </li>
        ) : null}
        <li>
          <b>Better troops</b>: buying a quality level raises the quality of men recruited from then on (up to {C.techMax}). Existing men
          keep their quality; mixing armies averages it. Upkeep is the same per man of a kind whatever his quality, so a better army costs
          less to keep for the same strength.
        </li>
      </ul>
      <QualityTable />
    </>
  );
}

function Diplomacy() {
  return (
    <>
      <h3>Diplomacy</h3>
      <ul>
        <li>
          <b>War</b> is yours to declare, on anyone you are not at war with; attacking a court’s province declares it. Breaking an alliance
          is yours alone too.
        </li>
        <li>
          <b>Peace and alliances take two.</b> During your turn you may seek peace or an alliance with a court. When the turn ends, every
          pair of courts that sought the same of each other gets it. Peace can be sought after {C.peaceAfter} turns of war and brings a{' '}
          {C.truceTurns}-turn truce; a court holds at most {C.maxAllies} alliances.
        </li>
        <li>
          <b>What was sought of you</b> and not returned shows in the Courts tab the next turn. Seek it back that turn and it is made if
          they still seek it.
        </li>
        <li>
          <b>Allies</b> never fight each other, and orders against a court you make peace or ally with are cancelled. An ally does not join
          your wars unless it declares war itself.
        </li>
        <li>
          <b>Breaking a truce</b> or an alliance is recorded in the Chronicle for everyone to see.
        </li>
      </ul>
    </>
  );
}

function Courts() {
  return (
    <>
      <h3>The computer courts</h3>
      <p>
        Every court you do not play is played by the computer, and each plays only to win. A court sees the map, every garrison and every
        court’s income, as you do, but not anyone else’s treasury or hand of cards, and never your orders. You choose who plays them on the
        start screen.
      </p>
      <p>
        <b>Trained AI</b>: the courts learned the game by playing it against each other many thousands of times. Each turn they weigh what
        every court might do, you included, and choose their plans to do best against all of it; they start thinking as your turn begins.
        They make up their minds at random among good plans, so they cannot be read like a script. They treat you exactly as they treat
        every other court: nobody gangs up on the player, and nobody gets extra gold.
      </p>
      <p>
        <b>Classic AI</b>: the original rule-based courts, each with a personality of its own. Before moving, each tries several plans on
        copies of the game, two turns ahead. They come with the original difficulty levels:
      </p>
      <ul>
        <li>
          <b>Easy</b>: every court looks after itself, and large realms are taxed at {+(C.taxLow * 100).toFixed(2)}% of income per point of
          land wealth beyond {C.taxFree}.
        </li>
        <li>
          <b>Medium</b>: adds the <b>balance of power</b>: whoever pulls far ahead, you or a computer court, becomes the hegemon and the
          courts gang up on it.
        </li>
        <li>
          <b>Hard</b>: Medium with a steeper tax on large realms ({+(C.tax * 100).toFixed(2)}%), the computer courts’ as well as yours.
          These are the rules of a game against the trained AI.
        </li>
        <li>
          <b>Very Hard</b>: a steeper tax still ({+(C.taxVeryHard * 100).toFixed(2)}%).
        </li>
        <li>
          <b>Extremely Hard</b>: Very Hard, and every computer court collects {pct(C.courtBonus)}% more gold each turn than its income. The
          extra gold is not income: shares of Europe’s income, the victory lines and the balance of power leave it out. From this level the
          courts count you as their most dangerous neighbour, and fear each other’s armies less than yours.
        </li>
        <li>
          <b>Outrageous</b> and <b>Absurd</b>: the same, with {pct(C.courtBonusOutrageous)}% and {pct(C.courtBonusAbsurd)}% more gold.
        </li>
      </ul>
    </>
  );
}

function Factions() {
  const R8 = D.ratings || ({} as NonNullable<typeof D.ratings>);
  return (
    <>
      <h3>Factions</h3>
      <p>How hard each faction is to play, easiest first.</p>
      <HeadStarts />
      <table>
        <tbody>
          <tr>
            <th>Faction</th>
            <th>Rating</th>
            <th>Why</th>
          </tr>
          {byDifficulty(D.factions.filter((f) => R8[f[0]])).map((f) => {
            const r = R8[f[0]]!;
            return (
              <tr>
                <td>
                  <span class="fname">
                    <span class="sw" style={`background:${f[2]}`} />
                    {f[1]}
                  </span>
                </td>
                <td>
                  <span class={`rate ${r[0]}`}>{RATE_NAME[r[0]]}</span>
                </td>
                <td>{r[1]}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </>
  );
}

export function Rules() {
  return (
    <>
      <Goal />
      <ATurn />
      <GivingOrders />
      <Troops />
      <Leaders />
      <FortuneCards />
      <Events />
      <Battles />
      <Money />
      <Diplomacy />
      <Courts />
      <Factions />
    </>
  );
}
