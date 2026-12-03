// @ts-nocheck: typed as each part moves to Preact
// The Rules dialog.
import EDATA from '../data/index.ts';
import { cardBadge, RARITY_NAME, SORT_NAME } from './cards.ts';
import { gateWords } from './chart.ts';
import { $, D, E, S, VERSION } from './core.ts';
import { esc } from './format.ts';
import { SFX } from './sound.ts';

export const RATE_NAME = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };
// How newly conquered provinces pay, for the rules and the province cards.
export function conquestRule() {
  var C = E.CFG,
    a = Math.round(C.unrestStart * 100);
  return C.unrestRamp
    ? 'A conquest pays only ' + a + '% of its income at first, rising steadily to full over ' + C.unrestTurns + ' turns.'
    : 'A conquest pays ' + a + '% of its income for its first ' + C.unrestTurns + ' turns.';
}
export function settlingText(p) {
  return (
    'Newly conquered: pays ' +
    Math.round(E.settled(p) * 100) +
    '% of its income' +
    (E.CFG.unrestRamp ? ', rising to full in ' : ' for ') +
    p.unrest +
    ' more turn' +
    (p.unrest > 1 ? 's' : '') +
    '.'
  );
}
// Factions easiest first: the ratings in data.js are listed in that order. Unrated ones go last.
export function byDifficulty(fs) {
  var order = Object.keys(D.ratings || {}),
    at = function (f) {
      var i = order.indexOf(f[0]);
      return i < 0 ? order.length : i;
    };
  return fs.slice().sort(function (a, b) {
    return at(a) - at(b);
  });
}
// The head starts and handicaps (startMen, startTech in data.js), as one sentence.
export function headStarts() {
  var more = {},
    less = {},
    tech = [];
  D.factions.forEach(function (f) {
    var p = f[3],
      n = esc(f[1].replace(/^The /, 'the '));
    if (p.startMen && p.startMen !== 1) {
      var k = Math.round(Math.abs(p.startMen - 1) * 100),
        g = p.startMen > 1 ? more : less;
      (g[k] = g[k] || []).push(n);
    }
    if (p.startTech) tech.push(n);
  });
  var names = function (a) {
    return a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : a[0];
  };
  var list = function (g, word) {
    var ks = Object.keys(g)
      .map(Number)
      .sort(function (a, b) {
        return b - a;
      });
    return ks
      .map(function (k, i) {
        return names(g[k]).replace(/^the /, i ? 'the ' : 'The ') + (i ? ' ' : ' begin with ') + k + '%' + (i ? '' : ' ' + word);
      })
      .join(', ');
  };
  var parts = [];
  if (Object.keys(more).length) parts.push(list(more, 'more than that in each of theirs'));
  if (Object.keys(less).length) parts.push(list(less, 'fewer'));
  if (tech.length) parts.push(names(tech).replace(/^the /, 'The ') + ' also begin with quality 1 troops');
  if (!parts.length) return '';
  return (
    '<p><b>Head starts</b>: every province begins with 4 men plus half its wealth, in the court’s usual mix of troops. ' +
    parts.join('. ') +
    '.</p>'
  );
}
// The quality ladder: strength, price and upgrade cost at each level.
export function qualityTable() {
  var C = E.CFG,
    h = '<table><tr><th>Quality</th>';
  for (var q = 0; q <= C.techMax; q++) h += '<th>' + q + '</th>';
  h += '</tr><tr><td>Strength per man</td>';
  for (q = 0; q <= C.techMax; q++) h += '<td>' + E.qualityMult(q).toFixed(2) + '</td>';
  h += '</tr><tr><td>Price of a spearman</td>';
  for (q = 0; q <= C.techMax; q++) h += '<td>' + E.unitCost({ tech: q }, 'spear') + '</td>';
  h += '</tr><tr><td>Price of a knight</td>';
  for (q = 0; q <= C.techMax; q++) h += '<td>' + E.unitCost({ tech: q }, 'cav') + '</td>';
  h += '</tr><tr><td>Cost to reach</td><td>–</td>';
  for (q = 0; q < C.techMax; q++) h += '<td>' + E.techCost({ tech: q }) + '</td>';
  return h + '</tr></table>';
}
export function leadersTable() {
  var G = S.G,
    h = '<table><tr><th>Court</th><th>Leader</th><th>Starts in</th></tr>';
  EDATA.factions.forEach(function (f) {
    h +=
      '<tr><td>' +
      esc(f[1].replace(/^The /, '')) +
      '</td><td>' +
      esc((EDATA.leaders || {})[f[0]] || '') +
      '</td><td>' +
      esc(G.byId[EDATA.start[f[0]][0]].name) +
      '</td></tr>';
  });
  return h + '</table>';
}
// The kinds of troops: what each costs and how it fights, and the table of matchups.
export function troopsTable() {
  var C = E.CFG,
    h = '<table><tr><th>Kind</th><th>Attack</th><th>Defence</th><th>Cohesion</th><th>Price</th><th>Upkeep</th><th></th></tr>';
  E.KINDS.forEach(function (k) {
    var U = E.UNITS[k];
    h +=
      '<tr><td><b>' +
      U.name +
      '</b>' +
      (U.horse ? ' <span class="hint">mounted</span>' : '') +
      '</td><td>' +
      U.att +
      '</td><td>' +
      U.def +
      '</td><td>' +
      Math.round(U.coh * 10) +
      '/10</td><td>' +
      U.cost +
      '</td><td>' +
      (U.up * C.upkeep).toFixed(2) +
      '</td><td class="hint">' +
      esc(U.blurb) +
      (k === 'harch' ? ' Raised only by the Muslim powers, the Byzantines and the Polish.' : '') +
      '</td></tr>';
  });
  h +=
    '</table><p>How well each kind fights each other kind. The row fights, the column is fought; 1 is even, 2 is twice as hard. Both sides get their own multiplier, so spearmen against knights count both the spearmen’s ' +
    E.VS.spear.cav +
    ' and the knights’ ' +
    E.VS.cav.spear +
    '.</p>';
  h +=
    '<table><tr><th>Fights →</th>' +
    E.KINDS.map(function (k) {
      return '<th>' + E.UNITS[k].name + '</th>';
    }).join('') +
    '</tr>';
  E.KINDS.forEach(function (a) {
    h +=
      '<tr><td><b>' +
      E.UNITS[a].name +
      '</b></td>' +
      E.KINDS.map(function (d) {
        var v = E.VS[a][d];
        return '<td style="color:' + (v > 1.15 ? 'var(--ally)' : v < 0.85 ? 'var(--war)' : 'inherit') + '">' + v.toFixed(1) + '</td>';
      }).join('') +
      '</tr>';
  });
  return h + '</table>';
}
export function rulesHtml() {
  var C = E.CFG,
    h = '';
  function odds(r) {
    return Math.round(E.winProb(r, 1) * 100) + '%';
  }
  function kept(w, rate) {
    return Math.round(E.keepShare(w, 0, rate) * 100) + '%';
  }
  function keptList(rate) {
    return (
      'a realm whose land is worth 70 keeps ' +
      kept(70, rate) +
      ' of its income, one worth 100 keeps ' +
      kept(100, rate) +
      ', and one worth 150 keeps ' +
      kept(150, rate)
    );
  }
  h +=
    '<h3>Goal</h3><p>Rule Europe. Conquer every province, or claim an early victory once you hold <b>' +
    Math.round(C.victoryShare * 100) +
    '% of the map’s income</b> and earn <b>' +
    C.victoryRatio +
    '× the income</b> of the next biggest earner. Provinces nobody holds are rebel land: rebels never attack, but they slowly reinforce.</p>';
  h +=
    '<h3>A turn</h3><ul><li>Spend gold (develop provinces, recruit, buy better troops) and give move orders as you like. Spending happens at once; moves are only orders.</li>' +
    '<li>Press <b>End turn</b> and every power’s orders, yours and the computer’s, are carried out at the same moment. Nobody sees anyone else’s orders.</li>' +
    '<li>The battles are fought one at a time, power by power: a battle belongs to the first of its attackers in the order of play. The turn is played back on the map as it goes. It opens with every army on the road at once, as faint arrows, because they all set out at the same moment; each arrow turns bold when its battle comes up, about a second a battle, while the Chronicle lists what happens and stays open afterwards. <b>Skip</b> or Esc jumps to the result, or to a battle of yours that needs an answer, and <b>Turn replay</b> in the Menu sets the pace or turns it off.</li>' +
    '<li>Armies move one province per turn, to a neighbour by land or across a dashed sea crossing. Men who leave a province no longer defend it.</li>' +
    '<li><b>Marches</b>: an army can be sent to any province of yours that your own land reaches. It takes the shortest road, one province a turn, and defends wherever it stands on the way. The march ends when it arrives, when you cancel it, or when the road is cut.</li>' +
    '<li>Attacking a power you are at peace with declares war when the attack lands.</li></ul>';
  h +=
    '<h3>Giving orders</h3><ul><li>Click or tap any province to see it. In one of yours, pick its army, then pick the neighbour it should go to, or a distant province of yours for a march, and choose who goes: <b>All</b>, <b>Half</b>, <b>Strike</b> (the horsemen and men-at-arms), or <b>By kind</b> with − and + for each kind. It opens on All. Max sends every free man of a kind. Provinces the army cannot reach are dimmed. Men you do not send stay to defend the province and can be given another order.</li>' +
    '<li>Several of your armies can attack the same province; the order screen shows the total and your chance. Arrows on the map show your orders; cancel them in the Command tab or the province card.</li></ul>';
  h +=
    '<h3>Troops</h3><p>Armies are made of kinds of troops, each with its own price, upkeep and way of fighting. Spearmen and archers are far stronger behind walls than storming them; knights and men-at-arms attack well; peasants are cheap, weak and the first to run. Rebel land is held by peasant levies with a few spearmen and men-at-arms.</p>' +
    '<p><b>Raising troops</b>: pick one of your provinces and press Raise troops. Choose <b>Offensive</b> (mostly knights and men-at-arms), <b>Balanced</b> (your court’s usual mix) or <b>Defensive</b> (mostly spearmen and archers) and how many men, or choose <b>By kind</b> and set each kind with − and +. The screen opens on the choice you made last time; each mix starts at as many men as your treasury pays for, and Max spends the rest of your gold on one kind. Only the Muslim powers (the Egyptians, the Almohads and the Turks), the Byzantines and the Polish can raise horse archers. The computer courts buy in much the same way, bent towards whatever beats their neighbours’ troops.</p>' +
    troopsTable();
  h +=
    '<h3>Leaders</h3><p>Every court has one leader, who starts in its first province. He is a single man who fights as <b>' +
    C.leaderKnights +
    ' knights</b>, and every other man in an army he leads into an attack fights <b>' +
    Math.round(C.leaderBoost * 100) +
    '% harder</b>' +
    (C.leaderDefBoost ? ' (' + Math.round(C.leaderDefBoost * 100) + '% harder in a garrison he holds)' : '') +
    '. He costs nothing to keep and never dies of casualties. A gold ring and a crown on the map mark where he is. He rides with the army when you move troops out of his province; set him to 0 in the move table to leave him behind.</p>' +
    '<ul><li><b>If his army loses a battle</b>, he gets away to a neighbouring province of his court with the same chance the army had of winning it: an attack at 90% that fails still leaves him a 90% chance. If the dice go against him, or there is no province of his own to ride to, he falls.</li>' +
    '<li><b>When a leader falls</b>, his court is out of the game. Every province it holds rises in revolt and keeps its troops. If he fell defending a province, the winner takes it.</li>' +
    '<li><b>Falling back</b> always saves him: he leaves with the garrison.</li>' +
    '<li>The computer courts send their leaders into attacks they are at least ' +
    Math.round(C.leaderOdds * 100) +
    '% likely to win, to earn fortune cards, and keep them away from the borders the rest of the time.</li></ul>' +
    leadersTable();
  var CD = {
    gold: C.cardGold + ' gold.',
    troops: C.cardTroopGold + ' gold’s worth of one kind.',
    garrison: C.cardGarrison + ' men in your court’s balanced mix.',
    ally: 'an alliance with a power you are not at war with, if both of you have room for one.',
    pilgrim: C.cardPilgrim + ' gold a turn for ' + C.cardPilgrimTurns + ' turns.',
    merc:
      C.cardMerc +
      ' men in your balanced mix join your leader each turn for ' +
      C.cardMercTurns +
      ' turns. With so few men, they are always the two kinds your court raises most.',
    boost: 'one kind fights <b>' + Math.round(C.cardBoost * 100) + '% harder</b> in attack and defence while held.',
    guard: 'while held, your leader gets away from ' + Math.round(C.cardGuard * 100) + '% of the defeats he would otherwise fall in.',
    guild: 'one kind other than peasants costs ' + Math.round(C.cardGuild * 100) + '% less to raise while held.',
    land: 'a rebel province on your border becomes yours, shown on the map, and your troops are spread evenly across all your provinces. Offered only at the start.',
    charter: 'another ' + C.cardCharter + ' of land free of tax while held.',
    tithe: C.cardTithe + ' gold a turn while held.',
    plague: 'the biggest garrison of a court at war with you, on your border, loses ' + Math.round(C.cardPlague * 100) + '% of its men.',
    truce: 'peace with the strongest court you are at war with.',
    harvest: Math.round(C.cardHarvest * 100) + '% more income, paid each turn for ' + C.cardHarvestTurns + ' turns.',
    fortify: 'every garrison of yours defends ' + Math.round(C.cardFortify * 100) + '% harder for ' + C.cardFortifyTurns + ' turns.',
    crusade: 'every army of yours attacks ' + Math.round(C.cardCrusade * 100) + '% harder for ' + C.cardCrusadeTurns + ' turns.',
    masons: 'every garrison of yours defends ' + Math.round(C.cardMasons * 100) + '% harder while held.',
    drill: 'every army of yours attacks ' + Math.round(C.cardDrill * 100) + '% harder while held.',
  };
  h +=
    '<h3>Fortune cards</h3><p>At the start you pick one of three cards dealt at random. After that, every battle your leader fights and wins offers three more to pick from, against another power or against rebels; or turn them all down for ' +
    C.cardSkipGold +
    ' gold. A province whose garrison falls back before your leader’s attack counts as a win too, and earns a choice of cards; one taken by an army without him earns nothing. Each card has a rarity, and the rarer it is, the more it is worth. Each card offered is ' +
    E.RARITIES.map(function (r) {
      return r + ' ' + Math.round(C.cardOdds[r] * 100) + '%';
    }).join(', ') +
    '.</p>' +
    '<p>A card picked goes into your <b>hand</b>, which holds at most <b>' +
    C.handMax +
    '</b>. With a full hand, taking a new card means first playing one of your cards there and then, or throwing one away. Cards come in three sorts:</p><ul>' +
    '<li><b>Tactics</b> are played from the Cards tab whenever you choose, while you give your orders, and are then gone.</li>' +
    '<li><b>Timed</b> cards are played the same way, then work for a number of turns. Once played they free their place in the hand.</li>' +
    '<li><b>Edicts</b> work for as long as you hold them, and keep their place in the hand. Throw one away and it stops working.</li></ul>' +
    '<p><b>Levels.</b> A card you are offered while you hold the same card (for the same kind of troops, where it names one) merges into yours instead of taking a new place in your hand. It goes up a level, to level ' +
    C.cardLevelMax +
    ' at most, and each level adds its effect again: a level 2 treasury gives twice the gold, a level 2 charter frees twice the land. Cheaper troops, the bodyguard and poisoned wells grow by the same share of what is left (' +
    [1, 2, 3]
      .map(function (l) {
        return Math.round((1 - Math.pow(1 - C.cardGuild, l)) * 100) + '%';
      })
      .join(', ') +
    ' for the guild). Land, alliances and truces never merge.</p>' +
    '<p><b>Cards of gold and men grow with your realm.</b> Treasury, troops, garrison, pilgrim road, mercenary company and church tithes are the sizes listed below while your income is ' +
    C.cardScaleIncome +
    ' or less. Beyond that they grow in proportion: at an income of ' +
    3 * C.cardScaleIncome +
    ' they are three times as big. A pilgrim road or a mercenary company keeps the size it had when you played it.</p><ul class="clist">' +
    ['tactic', 'timed', 'edict']
      .map(function (so) {
        return E.RARITIES.map(function (r) {
          return E.CARD_TYPES.filter(function (t) {
            return E.CARD_RARITY[t] === r && E.CARD_SORT[t] === so;
          })
            .map(function (t) {
              return (
                '<li>' +
                cardBadge(t, r, true) +
                '<div class="cd"><b>' +
                esc(E.CARD_NAMES[t]) +
                '</b> <span class="r-' +
                r +
                '" style="color:var(--rc);font-weight:600">' +
                RARITY_NAME[r] +
                ' ' +
                SORT_NAME[so].toLowerCase() +
                '</span>: ' +
                CD[t] +
                '</div></li>'
              );
            })
            .join('');
        }).join('');
      })
      .join('') +
    '</ul>' +
    '<p>New men from a card join your leader. The Cards tab shows your hand and the cards at work for you and every other court.</p><p>The computer courts play by the same rules: each picks a start card and a card for every battle its leader wins. They play tactics and timed cards at once and keep edicts, swapping out the weakest when their hand is full. Courts of any style but Feudal value a card that strengthens the whole army by the size of their army, and a Holy war or Hold the walls by whether they have a war to use it in. A Papal truce they keep until their strongest foe is taking their land or they are outmatched on two fronts; it can make peace with you, as yours can with them. A computer court’s alliance card never binds you.</p>';
  h +=
    '<h3>Events</h3><p>Now and then something befalls Europe. The first event comes between turns ' +
    C.eventFirst +
    ' and ' +
    (C.eventFirst + C.eventGap) +
    ', and each later one ' +
    C.eventMin +
    ' to ' +
    C.eventMax +
    ' turns after the last. Every event is announced ' +
    C.eventWarn +
    ' turns ahead, so you can prepare; the Command tab shows what is coming.</p><ul>' +
    '<li><b>Failed harvest</b>, in northern or southern Europe: for ' +
    C.harvestTurns +
    ' turns every province there pays ' +
    Math.round(C.harvestCut * 100) +
    '% less, and its garrison loses ' +
    Math.round(C.harvestLoss * 100) +
    '% of its men each turn (never the leader). A full treasury tides you over.</li>' +
    '<li><b>Plague</b> breaks out in a port and, for ' +
    C.plagueSpread +
    ' turns, spreads to each neighbouring province that holds troops (' +
    Math.round(C.plagueChance * 100) +
    '% a turn for each), across the sea crossings too, to ' +
    C.plagueCap +
    ' provinces at most. A sick garrison loses ' +
    Math.round(C.plagueToll * 100) +
    '% of its men a turn for ' +
    C.plagueTurns +
    ' turns, then is immune. Empty provinces stop it: pull your troops back to quarantine, and your border stands open. Sick provinces are ringed on the map.</li>' +
    '<li><b>Papal schism</b>: rival popes sit in Rome and Avignon, and every Catholic court takes a side; you choose yours while it is announced. Rivals like each other ' +
    C.schismRel +
    ' points less, and up to ' +
    C.schismWars +
    ' pairs of rival neighbours go to war over it. After ' +
    C.schismTurns +
    ' turns it heals and those wars end in peace. The Orthodox and Muslim courts stay out of it.</li>' +
    '<li><b>Viking raids</b> on the Atlantic and Baltic coasts, and <b>pirate raids</b> on the Mediterranean: one landing a turn for ' +
    C.raidTurns +
    ' turns, on a coastal province of a realm of 3 or more, never its capital or where its leader stands; the richer the province, the likelier. The raiders come about as strong as the garrison. If they win, they carry off gold, lower the province’s development and hold it as rebels.</li>' +
    '<li><b>General unrest</b>: every realm of ' +
    C.unrestMin +
    ' or more provinces loses its most far-flung province to rebels, never its capital. Its garrison falls back to a neighbouring province of yours. If your leader stands in that province when the revolt comes, it stays loyal.</li></ul>';
  h +=
    '<h3>Battles</h3><ul><li><b>Strength</b> of an army against a particular enemy = for each man, his kind’s attack (or defence, for the garrison) × how well his kind fights the enemy’s mix (the table above, weighted by the enemy’s numbers) × the strength of one man at his quality. An army of poor cohesion fights a little worse: at the worst, ' +
    Math.round(C.cohesionFloor * 100) +
    '% of its strength. Quality' +
    (C.qualityStep > 1
      ? ': each quality level multiplies it by ' +
        C.qualityStep +
        ', so quality 2 troops are ' +
        E.qualityMult(2).toFixed(2) +
        '× and quality ' +
        C.techMax +
        ' troops ' +
        E.qualityMult(C.techMax).toFixed(2) +
        '× as strong as quality 0.'
      : ' (1 + ' + C.qualityBonus + ' × quality), so quality 2 troops are ' + E.qualityMult(2).toFixed(1) + '× as strong as quality 0.') +
    '</li>' +
    '<li><b>Defenders</b> fight from walls: their strength is multiplied by ' +
    C.defenceBonus +
    ', plus 0.08 for each development level above 1.</li>' +
    '<li>The chance of winning is A<sup>' +
    C.battlePower +
    '</sup> ÷ (A<sup>' +
    C.battlePower +
    '</sup> + D<sup>' +
    C.battlePower +
    '</sup>), so bigger armies win far more often than not:</li></ul>' +
    '<table><tr><th>Your strength vs theirs</th><th>1 : 1</th><th>1.25 : 1</th><th>1.5 : 1</th><th>2 : 1</th><th>3 : 1</th></tr><tr><td>Chance to win</td><td>' +
    odds(1) +
    '</td><td>' +
    odds(1.25) +
    '</td><td>' +
    odds(1.5) +
    '</td><td>' +
    odds(2) +
    '</td><td>' +
    odds(3) +
    '</td></tr></table>' +
    '<ul><li><b>The loser loses every man.</b> The winner loses a share that grows the closer the fight was: winning 2 : 1 typically costs about a quarter of your army. Casualties fall first on the kinds with the poorest cohesion.</li>' +
    '<li><b>Falling back:</b> when a province of yours is attacked and one of your neighbouring provinces is free of attack, the turn pauses when it reaches that battle and you may retreat the garrison there instead of fighting. A single attacker takes the province unopposed and unharmed; several attackers then fight each other for it. The retreat costs ' +
    Math.round(C.retreatToll * 100) +
    '% of the garrison × the attackers’ chance of winning (horsemen get away more easily, losing ' +
    Math.round(C.retreatHorse * 100) +
    '% of a foot soldier’s share): facing 90% odds you lose ' +
    Math.round(C.retreatToll * 90) +
    '% of the men, facing 60% odds ' +
    Math.round(C.retreatToll * 60) +
    '%. Computer powers fall back on the same terms when the odds against them are ' +
    Math.round(C.aiRetreatOdds * 100) +
    '% or worse.</li>' +
    '<li><b>Several attackers at once:</b> the defender splits its garrison between them in proportion to their strength and fights every battle. The winners (the defender too, if it won any) then fight each other for the province; the defender keeps its walls. Allies never fight each other: the smaller army goes home.</li>' +
    '<li><b>Armies crossing paths:</b> if two enemies attack each other’s provinces across the same border, they meet in the field (no walls). The winner carries on to its target with its survivors.</li>' +
    '<li>Marches into your own provinces arrive before any battle there, so they help defend it.</li>' +
    '<li>The chance shown with an order assumes the garrison stays as it is. It can grow before your army arrives: recruits defend at once, and men can march in. The battle report says when it did, and what your chance was in the battle itself. No chance is shown above 99% or below 1%.</li></ul>';
  h +=
    '<h3>Money</h3><ul><li><b>Province income</b> = wealth × (1 + 0.5 × (level − 1)). Each development level adds half the province’s wealth. Developing costs ' +
    C.improveFlat +
    ' gold plus the province’s wealth × (' +
    C.improveBase +
    ' + ' +
    C.improvePerLevel +
    ' × its current level), so richer land repays a little faster and each step takes longer to repay than the last; the maximum is level ' +
    C.levelMax +
    '.</li>' +
    '<li><b>New conquests</b> drop one development level. ' +
    conquestRule() +
    ' They never revolt, so you don’t need to leave men behind.</li>' +
    (C.tax
      ? '<li><b>Tax on large realms</b>: big empires are harder to run, so the more land you hold, the less of your income you keep.<ul>' +
        '<li>The tax is reckoned on your <b>land</b>: the wealth of all your provinces, what they would pay undeveloped. A province still settling counts at its reduced income.</li>' +
        '<li>The first <b>' +
        C.taxFree +
        '</b> of land is tax-free (a royal charter adds ' +
        C.cardCharter +
        ' more while you hold it). Each point beyond that trims a little off <b>all</b> your income, on a sliding scale: you keep 1 ÷ (1 + rate × land over ' +
        C.taxFree +
        ').</li>' +
        '<li>The rate is ' +
        C.tax +
        ' on Easy and Medium, ' +
        C.taxHard +
        ' on Hard and ' +
        C.taxVeryHard +
        ' from Very Hard up. On Easy and Medium, ' +
        keptList(C.tax) +
        '.</li>' +
        '<li>Conquest raises the tax; development does not. An upgrade adds income but no land, so it keeps the same share as the rest of your income. The Command tab shows the share you are losing.</li></ul></li>'
      : '') +
    (C.hoardTax
      ? '<li><b>The treasury</b> holds ' +
        C.hoardFree +
        ' gold safely. Each turn, ' +
        Math.round(C.hoardTax * 100) +
        '% of the gold beyond that is lost to waste.</li>'
      : '') +
    (C.sprawl
      ? '<li><b>Large realms</b> lose ' +
        Math.round(C.sprawl * 100) +
        '% of all income for every province beyond ' +
        C.sprawlFree +
        ' (30 provinces keep about ' +
        Math.round(100 / (1 + C.sprawl * 20)) +
        '%).</li>'
      : '') +
    '<li><b>Troops</b>: each kind has its own price (the Troops table), which rises by ' +
    Math.round(C.qualityPrice * 100) +
    '% of it for every quality level you hold, and its own upkeep every turn. If you can’t pay, men desert from your biggest armies, the dearest kinds first.</li>' +
    (C.recruitDelay
      ? '<li><b>Recruits</b> defend their province from the moment they are raised, but cannot march until the next turn.</li>'
      : '') +
    '<li><b>Better troops</b>: buying a quality level raises the quality of men recruited from then on (up to ' +
    C.techMax +
    '). Existing men keep their quality; mixing armies averages it. Upkeep is the same per man of a kind whatever his quality, so a better army costs less to keep for the same strength.</li></ul>' +
    qualityTable();
  h +=
    '<h3>Diplomacy</h3><ul><li>Every court has a relation score with every other, from −100 to +100. Wars, conquests and broken promises lower it; sharing an enemy raises it.</li>' +
    '<li><b>Alliances</b> need relations above +35 (or +15 with a shared enemy). When you are attacked, allies may join in; you choose whether to answer their calls to arms.</li>' +
    '<li><b>Peace</b> can be made after 4 turns of war and brings a ' +
    C.truceTurns +
    '-turn truce. You can ask each court once a turn. A court that lost land to you in the last 10 turns only makes peace if it is badly outmatched.</li>' +
    '<li><b>Offers</b>: a court asks you for peace at most once every ' +
    C.proposalGap +
    ' turns, and for an alliance at most once every ' +
    C.proposalGap +
    ' turns. It proposes an alliance only when you share a border, are at war with the same power, or both face Europe’s leader, and the offer says which.</li>' +
    '<li><b>Broken promises</b>: breaking a truce or an alliance costs relations with everyone and makes your neighbours fear you for ' +
    C.oathTurns +
    ' turns.</li>' +
    '<li><b>Fighting back</b>: a court that has lost land in the last few turns puts its money into its army before building (it wants ' +
    C.mobilise +
    '× the usual army) and makes the provinces of whoever took it its first targets. That includes provinces you have left lightly guarded.</li>' +
    '<li><b>Coalitions</b>: fast or large empires alarm their neighbours, who grow hostile, ally against them and go to war against them together. A court is said to join a coalition only when another power is already at war with the same enemy; the first to go to war simply declares war. The Standings tab shows who is feared.</li>' +
    '<li><b>Balance of power</b> (every level above Easy): the courts unite against whichever power leads Europe, you or a computer power. It needs two things: the leader must hold at least ' +
    Math.round(C.balanceLow * 100) +
    '% of Europe’s income and ' +
    gateWords(C, 'be its biggest earner, however close the next power is', 'earn N× as much as the next biggest earner') +
    '.<ul>' +
    '<li><b>Pressure</b> grows with the leader’s share, from nothing at ' +
    Math.round(C.balanceLow * 100) +
    '% to full force at ' +
    Math.round(C.balanceHigh * 100) +
    '%. The Command tab shows it.</li>' +
    '<li><b>Under pressure</b> the other courts sour on the leader a little each turn, arm along its border and target its provinces first, are slower to ally with it (its allies may walk away), side with its victims when it starts a war, and join the war against it once the coalition has ' +
    Math.round(C.balanceJoin * 100) +
    '% of its strength.</li>' +
    '<li><b>From ' +
    Math.round(C.balanceShare * 100) +
    '%</b> the leader is Europe’s <b>hegemon</b>: the others also settle their own wars to face it and refuse it peace while the coalition is strong.</li>' +
    '<li><b>Among neighbours</b> each computer court also weighs the powers on its own borders. Its <b>rival</b> is a neighbour that earns ' +
    C.balRatio +
    '× its income, holds ' +
    Math.round(C.balShare * 100) +
    '% of the income of the court and all its neighbours together, and has grown by ' +
    C.balGrow +
    ' or more provinces in the last ' +
    C.nbWindow +
    ' turns; the hegemon on its border is its rival too. The court then seeks peace with the other courts that border that rival or fight it, grants them peace after 2 turns of war, starts no war on them, allies with them readily and never with the rival. Each turn it warms to them and sours on the rival. It guards its border with the rival, starts no other war while fighting it, may join in when the rival declares war on anyone, and strikes at the rival while it fights another neighbour if the rival’s land next door is thinly held. It refuses the rival peace while the courts at war with it have ' +
    Math.round(C.balHold * 100) +
    '% of its strength, unless it has just lost land to it. You can be a court’s rival.</li></ul></li></ul>';
  h +=
    '<h3>Difficulty</h3><ul><li>On every level up to Very Hard you are treated exactly like any other power: the same rules, the same suspicion, the same targets.</li>' +
    '<li><b>Easy</b>: every court looks after itself.</li>' +
    '<li><b>Medium</b>: adds the <b>balance of power</b> above. Whoever pulls far ahead, you or a computer power, becomes the hegemon and faces a coalition. Allies also share their plans, so an allied court may join an attack you have ordered.</li>' +
    '<li><b>Hard</b>: Medium with a steeper tax on large realms, as the Money section shows. It applies to the computer powers too.</li>' +
    '<li><b>Very Hard</b>: Hard with a steeper tax still, which applies to the computer powers too.</li>' +
    '<li><b>Extremely Hard</b>: Very Hard, and every computer court collects ' +
    Math.round(C.courtBonus * 100) +
    '% more gold each turn than its income. The extra gold buys men, better troops and development, but it is not income: shares of Europe’s income, the victory lines and the balance of power leave it out. It is the only advantage the computer ever gets. From this level the courts also count you as their most dangerous neighbour: courts of any style but Feudal guard their borders with you as if you might strike at any time. And they trust each other more than they trust you: a court at peace with another computer court fears that court’s armies ' +
    (C.peaceAI === 0.25 ? 'a quarter' : Math.round(C.peaceAI * 100) + '%') +
    ' as much as it otherwise would, so it keeps fewer men on that border and more on its fronts.</li>' +
    '<li><b>Outrageous</b>: as Extremely Hard, but every computer court collects ' +
    Math.round(C.courtBonusOutrageous * 100) +
    '% more gold than its income.</li>' +
    '<li><b>Absurd</b>: the same at ' +
    Math.round(C.courtBonusAbsurd * 100) +
    '%.</li>' +
    '<li>The computer never sees your orders (except as your ally above Easy). Any power, you or the computer, can attack a neighbour it is at peace with: the attack declares war as it lands, so every court keeps an eye on the armies next to it. A computer court of any style but Feudal that means war gathers its army on the border while still at peace and opens the war with its first attack, with no declaration beforehand; it joins a coalition the same way. Before moving, each computer power tries several plans on copies of the game, two turns ahead, assuming everyone (you included) makes the standard move. A power under attack never picks the plans that hold back or play safe.</li></ul>';
  h +=
    '<h3>Play style</h3><p>How the computer courts play, on any difficulty.</p><ul>' +
    '<li><b>Feudal</b>: the classic computer. A large standing army, wars of choice once the rebel land runs out, and alliances of convenience.</li>' +
    '<li><b>Cunning</b>: every court plays the strategy it worked out for itself over thousands of practice games against the others, cards and all. It builds up its land for the long run, keeps a lean army in peace and raises men fast for war, attacks only at good odds, keeps its ruler out of danger, and strikes back hard at anyone who attacks it.</li>' +
    '<li><b>Vigilant</b>: Cunning retrained in practice games against a player who grabs good land early and picks off the neighbours one by one. Every court watches for a rising power. It treats Europe’s top earner as a hegemon once that power has ' +
    Math.round(C.riseLow * 100) +
    '% of the map’s income' +
    gateWords(C, '', ' and N times the next power’s') +
    ', fully from ' +
    Math.round(C.riseHigh * 100) +
    '%, and does the same with a neighbour that has grown by ' +
    C.nbGrow +
    ' or more provinces in the last ' +
    C.nbWindow +
    ' turns and earns from ' +
    C.nbLow +
    ' times its own income (fully from ' +
    C.nbHigh +
    ' times), and with a neighbour that dominates its own region: one whose income is ' +
    Math.round(C.locLow * 100) +
    '% of its region’s, counting itself and every power bordering it (fully from ' +
    Math.round(C.locHigh * 100) +
    '%). It joins wars on that power, takes the side of its victims, settles its own quarrels, arms on its border and refuses it alliances (not on Easy, which has no balance of power). It hunts enemy rulers: a province with one in it is worth part of his whole realm, and it sends everything it can at him. Its own ruler rides into battle far more often, at odds a careful court would not risk, and holds his ground longer. It keeps lighter garrisons and a smaller army in war, ends bad wars sooner and joins its allies’ attacks. Vigilant is never dealt in Varied.</li>' +
    '<li><b>Varied</b>: every court is dealt a style of its own at the start, and every style below is in play. Diplomacy shows who plays which. Varied has no Feudal courts.</li></ul>' +
    '<p>The styles a court can be dealt in a Varied game:</p><ul>' +
    '<li><b>Charlemagne</b>: the Feudal way of war, with a large standing army, wars of choice once the rebel land runs out and alliances of convenience, but planned like the styles below.</li>' +
    '<li><b>Cunning</b>, as above.</li>' +
    '<li><b>Turtle</b>: develops every province and garrisons it heavily, seldom starts a war, and fights mainly to defend or take back its own land.</li>' +
    '<li><b>Napoleon</b>: very aggressive. Declares war early and often, on several fronts at once, and goes after rich prizes. Dangerous to its neighbours, but it often burns itself out.</li>' +
    '<li><b>Frederick</b>: saves for the best troops before anything else, then keeps a large, well-drilled army.</li>' +
    '<li><b>Machiavelli</b>: an opportunist. Seeks alliances everywhere, joins the wars its allies are fighting, strikes courts that are busy elsewhere, and will turn on a court it is friendly with.</li></ul>' +
    '<p>Turtle, Napoleon, Frederick and Machiavelli build their economy the Cunning way and differ in how they make war. Every style but Charlemagne spends gold it has no other use for on more men. All of them, Charlemagne included, also plan their wars in peace and strike without warning, keep bigger garrisons in their most valuable provinces and move men in from next door when one is threatened, and send only the men an attack needs, so that the main army stays together.</p>';
  var R8 = D.ratings || {};
  h +=
    '<h3>Factions</h3><p>How hard each faction is to play on Medium, easiest first.</p>' +
    headStarts() +
    '<table><tr><th>Faction</th><th>Rating</th><th>Why</th></tr>';
  byDifficulty(
    D.factions.filter(function (f) {
      return R8[f[0]];
    }),
  ).forEach(function (f) {
    var r = R8[f[0]];
    h +=
      '<tr><td><span class="fname"><span class="sw" style="background:' +
      f[2] +
      '"></span>' +
      esc(f[1]) +
      '</span></td><td><span class="rate ' +
      r[0] +
      '">' +
      RATE_NAME[r[0]] +
      '</span></td><td>' +
      esc(r[1]) +
      '</td></tr>';
  });
  h += '</table>';
  h +=
    '<h3>Game record</h3><p>While <b>Share my games</b> in the Menu is ticked, each game you play here is recorded for the game’s maker: the settings, your moves, how your realm and the computer courts stand each turn, and the result. No names are kept, and only the maker reads the records. They are used to make the computer courts better. Untick it to stop.</p>';
  return h;
}
export function openRules() {
  $('rulesBody').innerHTML = rulesHtml();
  $('rulesVer').textContent = 'Version ' + VERSION;
  var d = $('rules');
  if (d.showModal) d.showModal();
  else d.setAttribute('open', '');
  SFX.tick();
}
