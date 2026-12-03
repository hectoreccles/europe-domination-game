// @ts-nocheck: typed as each part moves to Preact
// Fortune cards: the Cards tab, the card picker and the cards won this turn.
import { E, S } from './core.ts';
import { esc, menText, oddsPct, paint, pct, qm, sw, tipq } from './format.ts';
import { cameFrom } from './map/orders.ts';
import { armyText, leaderOf } from './recruit.ts';
import { saveIndex } from './saves.ts';

// A little picture for each type of card, drawn in its rarity's colour.
export const CARD_ICONS = {
  land: '<path d="M4 21h16M6 21V10h12v11M6 10V6h2.5v2H11V6h2v2h2.5V6H18v4"/><path d="M10.5 21v-3.5a1.5 1.5 0 0 1 3 0V21"/>',
  garrison: '<path d="M12 3l7 3v5c0 5-3.2 8.3-7 10-3.8-1.7-7-5-7-10V6z"/><path d="M12 7v10M8.5 11h7"/>',
  gold: '<ellipse cx="12" cy="6.5" rx="6" ry="2.5"/><path d="M6 6.5v5c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5v-5M6 11.5v5c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5v-5"/>',
  boost: '<path d="M19 5L9 15M19 5h-3.5M19 5v3.5M6.5 12.5l5 5M8 16l-3.5 3.5"/><path d="M3.5 8.5L7 5l3.5 3.5"/>',
  ally: '<circle cx="9" cy="12" r="5"/><circle cx="15" cy="12" r="5"/>',
  troops: '<path d="M6 21V8M12 21V6M18 21V8"/><path d="M6 3.5L4.5 8h3zM12 1.5L10.5 6h3zM18 3.5L16.5 8h3z"/>',
  charter: '<path d="M6 4h12M6 20h12M7.5 4v16M16.5 4v16"/><path d="M10 8.5h4M10 11.5h4M10 14.5h2.5"/>',
  guild: '<path d="M13 3.5l7.5 7.5-2.5 2.5L10.5 6z"/><path d="M14.2 9.8L4.5 19.5"/><path d="M4 20.5h7"/>',
  guard: '<path d="M12 9.5l6.5 2.2v3.6c0 3.2-2.8 5.2-6.5 6.2-3.7-1-6.5-3-6.5-6.2v-3.6z"/><path d="M7.5 7V2.8L10 5l2-2.8L14 5l2.5-2.2V7z"/>',
  pilgrim: '<path d="M12 20.5L3.8 10.5a8.2 6.2 0 0 1 16.4 0z"/><path d="M12 20.5L8 6M12 20.5V4.5M12 20.5L16 6"/>',
  merc: '<circle cx="12" cy="5.5" r="3.5"/><path d="M12 4v3"/><path d="M5 20l9-9M19 20l-9-9M3.5 16.5l4 4M20.5 16.5l-4 4"/>',
  tithe: '<path d="M12 2.5v5M9.5 5h5"/><path d="M5 21V12l7-4.5 7 4.5v9z"/><path d="M10 21v-4a2 2 0 0 1 4 0v4"/>',
  plague:
    '<circle cx="12" cy="12" r="4"/><path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M18.4 5.6l-2.8 2.8M8.4 15.6l-2.8 2.8"/>',
  truce: '<path d="M6 21V3"/><path d="M6 4h11l-2.5 3.5L17 11H6"/>',
  harvest:
    '<path d="M12 21V8"/><path d="M12 8c-3-1-4-3.5-4-5.5 2.5.5 4 2.5 4 5.5zM12 8c3-1 4-3.5 4-5.5-2.5.5-4 2.5-4 5.5zM12 13c-3-1-4-3.5-4-5.5 2.5.5 4 2.5 4 5.5zM12 13c3-1 4-3.5 4-5.5-2.5.5-4 2.5-4 5.5z"/>',
  fortify: '<path d="M4 21V9h3v2h2.5V9h5v2H17V9h3v12z"/><path d="M10 21v-4a2 2 0 0 1 4 0v4"/>',
  crusade: '<path d="M12 2.5v19M7 8h10"/><path d="M5 14l7 7 7-7"/>',
  masons: '<path d="M3 20h18M4.5 20v-4h7v4M12.5 20v-4h7v4M8 16v-4h8v4"/><path d="M14.5 3.5l5 5-2 2-5-5z"/>',
  drill: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/>',
};
export const SORT_NAME = { tactic: 'Tactic', timed: 'Timed', edict: 'Edict' };
// What each sort of card does with its place in the hand, in a few words.
export function sortHint(c) {
  var s = E.sortOf(c);
  if (s === 'edict') return 'Works while you hold it, and keeps its place in your hand.';
  if (s === 'timed')
    return 'Play it when you choose. It then works for ' + E.cardTurns(c.type) + ' turns and frees its place in your hand.';
  return 'Play it when you choose. It is then used up.';
}
export function sortTag(c) {
  return tipq(SORT_NAME[E.sortOf(c)], sortHint(c));
}
export const RARITY_NAME = { common: 'Common', uncommon: 'Uncommon', rare: 'Rare', legendary: 'Legendary' };
export function cardBadge(type, rarity, sm, title, lg) {
  return (
    '<span class="cbadge r-' +
    rarity +
    (sm ? ' sm' : '') +
    (lg ? ' lg' : '') +
    '"' +
    (title ? ' data-tip="' + esc(title) + '" tabindex="0" role="img" aria-label="' + esc(title) + '"' : ' aria-hidden="true"') +
    '><svg viewBox="0 0 24 24">' +
    (CARD_ICONS[type] || '') +
    '</svg></span>'
  );
}
// Gold a turn from pilgrim roads still open.
export function pilgrimGold(G, f) {
  var n = 0;
  (G.factions[f].hand || []).forEach(function (c) {
    if (c.type === 'pilgrim' && c.left > 0) n += E.cardSize(G, f, c);
  });
  return n;
}
// What a card f holds does, or did.
export function heldText(G, f, c) {
  var C = E.CFG,
    U = c.k ? E.UNITS[c.k] : null,
    on = E.cardActive(G, f, c),
    z = E.cardSize(G, f, c),
    pc = Math.round(z * 100) + '%';
  if (c.type === 'boost') return U.name + ' fight ' + pc + ' harder';
  if (c.type === 'charter') return 'Another ' + z + ' of land free of tax: the first ' + E.taxFreeOf(G, f) + ' is free now';
  if (c.type === 'guild') return U.name + ' cost ' + pc + ' less to raise';
  if (c.type === 'guard') return 'Gets the leader away from ' + pc + ' of the defeats he would fall in';
  if (!c.played && !(E.sortOf(c) === 'edict') && c.type !== 'land') return E.cardText(G, f, c);
  if (c.type === 'pilgrim')
    return on
      ? z + ' gold a turn, ' + c.left + (c.left === 1 ? ' turn' : ' turns') + ' left'
      : 'Paid ' + z * C.cardPilgrimTurns + ' gold over ' + C.cardPilgrimTurns + ' turns';
  if (c.type === 'merc')
    return on
      ? z + ' men a turn join the leader, ' + c.left + (c.left === 1 ? ' turn' : ' turns') + ' left'
      : 'Brought ' + z * C.cardMercTurns + ' men over ' + C.cardMercTurns + ' turns';
  if (c.type === 'ally') return 'Alliance with ' + E.fname(G, c.f).replace(/^The /, 'the ') + (on ? '' : ', since ended');
  if (c.type === 'gold') return (c.text || 'gained ' + z + ' gold').replace(/^gained /, 'Gained ');
  if (c.type === 'troops' || c.type === 'garrison') return c.text ? c.text.charAt(0).toUpperCase() + c.text.slice(1) : E.cardText(G, f, c);
  if (c.type === 'land')
    return c.played ? 'Took ' + G.provinces[c.p].name + ' from the rebels' : 'Take ' + G.provinces[c.p].name + ' from the rebels';
  if (c.type === 'tithe') return z + ' gold a turn';
  if (c.type === 'masons') return 'Every garrison defends ' + pc + ' harder';
  if (c.type === 'drill') return 'Every army attacks ' + pc + ' harder';
  if (c.type === 'harvest')
    return on
      ? pc + ' more income, ' + c.left + (c.left === 1 ? ' turn' : ' turns') + ' left'
      : pc + ' more income for ' + C.cardHarvestTurns + ' turns';
  if (c.type === 'fortify')
    return on
      ? 'Garrisons defend ' + pc + ' harder, ' + c.left + (c.left === 1 ? ' turn' : ' turns') + ' left'
      : 'Garrisons defend ' + pc + ' harder for ' + C.cardFortifyTurns + ' turns';
  if (c.type === 'crusade')
    return on
      ? 'Armies attack ' + pc + ' harder, ' + c.left + (c.left === 1 ? ' turn' : ' turns') + ' left'
      : 'Armies attack ' + pc + ' harder for ' + C.cardCrusadeTurns + ' turns';
  if (c.type === 'plague' || c.type === 'truce') return c.text ? c.text.charAt(0).toUpperCase() + c.text.slice(1) : E.cardText(G, f, c);
  return '';
}
export function cardLine(G, f, c, extra) {
  var from = c.played ? ' · played turn ' + c.played : '';
  return (
    '<li>' +
    cardBadge(c.type, c.rarity) +
    '<div class="cd"><span class="rname r-' +
    c.rarity +
    '">' +
    RARITY_NAME[c.rarity] +
    ' · ' +
    sortTag(c) +
    (E.cardLv(c) > 1 ? ' · level ' + E.cardLv(c) : '') +
    '</span><b>' +
    esc(E.CARD_NAMES[c.type]) +
    '</b><small>' +
    esc(heldText(G, f, c)) +
    from +
    '</small>' +
    (extra || '') +
    '</div></li>'
  );
}
// Whether the player may play cards now: in their own orders, with nothing else waiting.
export function canPlayCards(G, me) {
  var F = me && G.factions[me];
  return !!(F && F.alive && !G.winner && !G.surrendered && !G.pending && !G.offer && !(S.replay && !S.replay.wait));
}
// A held card in the Cards tab, with its Play and Discard buttons.
export function heldLine(G, me, c, i, live) {
  var why = E.cannotPlay(G, me, c),
    ed = E.sortOf(c) === 'edict',
    h = '<div class="cact">';
  if (ed) h += '<span class="atwork">At work</span>';
  else h += '<button class="primary" data-act="playcard" data-i="' + i + '"' + (why || !live ? ' disabled' : '') + '>Play</button>';
  h +=
    S.discardI === i
      ? '<button data-act="discard" data-i="' + i + '">Discard for good?</button><button data-act="nodiscard">Keep</button>'
      : '<button data-act="discard" data-i="' + i + '"' + (live ? '' : ' disabled') + '>Discard</button>';
  h += '</div>';
  if (why && !ed) h += '<small class="why">' + esc(why) + '.</small>';
  return cardLine(G, me, c, h);
}
// Every card at work for f: edicts held, timed cards still running, alliances that hold.
export function atWork(G, f) {
  var F = G.factions[f];
  return (F.held || [])
    .filter(function (c) {
      return E.sortOf(c) === 'edict';
    })
    .concat(
      (F.hand || []).filter(function (c) {
        return E.cardActive(G, f, c);
      }),
    );
}
// The Cards tab: your hand, your cards still running, those already played, and every other court's cards at work.
export function cardsPane() {
  var G = S.G,
    me = G.player,
    h = '',
    C = E.CFG;
  var odds =
    'Each card offered is ' +
    E.RARITIES.map(function (r) {
      return RARITY_NAME[r].toLowerCase() + ' ' + Math.round(C.cardOdds[r] * 100) + '%';
    }).join(', ') +
    '. Hover or tap a badge for what it does.';
  if (me && G.factions[me].alive) {
    var F = G.factions[me],
      held = F.held || [],
      live = canPlayCards(G, me);
    h += '<div class="eyebrow" style="margin-top:4px">Your hand · ' + held.length + ' of ' + C.handMax + qm(odds) + '</div>';
    h += held.length
      ? '<ul class="clist">' +
        held
          .map(function (c, i) {
            return heldLine(G, me, c, i, live);
          })
          .join('') +
        '</ul>'
      : '<p class="hint" style="margin:0">Empty' +
        qm('Every battle ' + leaderOf(G, me) + ' wins offers a choice of ' + C.cardOffer + ' cards.') +
        '</p>';
    var run = (F.hand || [])
        .filter(function (c) {
          return E.cardActive(G, me, c);
        })
        .reverse(),
      off = (F.hand || [])
        .filter(function (c) {
          return !E.cardActive(G, me, c);
        })
        .reverse();
    if (run.length)
      h +=
        '<div class="eyebrow">Still at work</div><ul class="clist">' +
        run
          .map(function (c) {
            return cardLine(G, me, c);
          })
          .join('') +
        '</ul>';
    if (off.length)
      h +=
        '<div class="eyebrow">Played</div><ul class="clist spent">' +
        off
          .map(function (c) {
            return cardLine(G, me, c);
          })
          .join('') +
        '</ul>';
  }
  var rows = G.order
    .filter(function (f) {
      return f !== me && G.factions[f].alive;
    })
    .map(function (f) {
      var on = atWork(G, f);
      return (
        '<span class="fname">' +
        sw(f) +
        esc(E.fname(G, f)) +
        '</span><span class="mini">' +
        (on.length
          ? on
              .map(function (c) {
                return cardBadge(c.type, c.rarity, true, RARITY_NAME[c.rarity] + ' ' + E.CARD_NAMES[c.type] + ': ' + heldText(G, f, c));
              })
              .join('')
          : '<span class="hint">none</span>') +
        '</span>'
      );
    });
  h +=
    '<div class="eyebrow"' +
    (me ? '' : ' style="margin-top:4px"') +
    '>' +
    (me ? 'Other courts’ cards at work' : 'Cards at work' + qm(odds)) +
    '</div><div class="courtcards">' +
    rows.join('') +
    '</div>';
  return h;
}
export function offerLand(G) {
  var c = (G.offer || []).filter(function (x) {
    return x.type === 'land';
  })[0];
  return c ? c.p : null;
}
export function cardPicker(G, me) {
  var F = G.factions[me],
    held = F.held || [],
    C = E.CFG,
    start = G.offerWhere == null,
    more = (G.offerQueue || []).length;
  var h =
    '<div class="victory"><div class="eyebrow">' +
    (start ? 'Your start' : 'Victory at ' + esc(G.provinces[G.offerWhere].name)) +
    ' · hand ' +
    held.length +
    ' of ' +
    C.handMax +
    (more ? ' · ' + more + ' more to come' : '') +
    '</div>';
  if (S.pickK != null && G.offer[S.pickK]) {
    var nc = G.offer[S.pickK];
    h +=
      '<h2>Make room</h2><p class="hint" style="margin:0">Play or throw away a card to take ' +
      esc(E.CARD_NAMES[nc.type].toLowerCase()) +
      '.' +
      qm('You hold ' + C.handMax + ' cards, the most you can. An edict thrown away stops working.') +
      '</p><ul class="clist roomlist">';
    held.forEach(function (c, i) {
      var why = E.cannotPlay(G, me, c),
        ed = E.sortOf(c) === 'edict';
      var a =
        '<div class="cact">' +
        (ed ? '' : '<button class="primary" data-act="roomplay" data-i="' + i + '"' + (why ? ' disabled' : '') + '>Play it</button>') +
        '<button data-act="drop" data-i="' +
        i +
        '">Throw away</button></div>' +
        (why && !ed ? '<small class="why">' + esc(why) + '.</small>' : '');
      h += cardLine(G, me, c, a);
    });
    return h + '</ul><div class="action"><button data-act="cardback">Back to the cards</button></div></div>';
  }
  h +=
    '<h2>Pick one' +
    qm(
      'Every battle ' +
        leaderOf(G, me) +
        ' wins offers ' +
        C.cardOffer +
        ' cards. The other courts draw cards too. Turn them all down for ' +
        C.cardSkipGold +
        ' gold.',
    ) +
    '</h2><div class="choices">';
  G.offer.forEach(function (c, k) {
    var r = E.rarityOf(c),
      mi = E.mergeTarget(G, me, c),
      mh = mi != null ? held[mi] : null,
      mc = mh ? { type: c.type, k: c.k, lv: E.cardLv(mh) + 1 } : c;
    h +=
      '<button class="choice fcard r-' +
      r +
      '" data-act="card" data-k="' +
      k +
      '"' +
      (c.type === 'land' ? ' data-land="' + c.p + '"' : '') +
      '>' +
      cardBadge(c.type, r) +
      '<span class="ctext"><span class="ctype">' +
      RARITY_NAME[r] +
      ' · ' +
      esc(E.CARD_NAMES[c.type]) +
      (mh ? ' · level ' + mc.lv : '') +
      '</span><b>' +
      esc(E.cardText(G, me, mc)) +
      '</b><small>' +
      (mh
        ? tipq('Merges', 'Merges into the one you hold, raising it to level ' + mc.lv + ' without taking a new place in your hand.')
        : sortTag(c)) +
      '</small></span></button>';
  });
  return h + '</div><div class="action"><button data-act="skipcard">Turn them down (+' + C.cardSkipGold + ' gold)</button></div></div>';
}
export function battleCard(G, me) {
  var B = E.pendingBattle(G);
  if (!B) return '';
  var t = G.provinces[B.where],
    r = B.retreat,
    h = '<div class="victory">';
  h +=
    '<div class="eyebrow">Battle' +
    (B.left > 1 ? ' · ' + (B.left - 1) + ' more to decide' : '') +
    '</div><h2>' +
    esc(t.name) +
    ' is attacked</h2>';
  h +=
    '<div class="foe"><span class="fname">' +
    sw(me) +
    'Your garrison</span><span class="num">' +
    t.men +
    ' men · quality ' +
    t.q.toFixed(1) +
    '</span></div><div class="foefrom">' +
    esc(armyText(G, me, t.u)) +
    '</div>';
  B.attackers.forEach(function (a) {
    h +=
      '<div class="foe"><span class="fname">' +
      sw(a.f) +
      esc(E.fname(G, a.f)) +
      '</span><span class="num">' +
      a.men +
      ' men · quality ' +
      a.q.toFixed(1) +
      '</span></div><div class="foefrom">' +
      esc(armyText(G, a.f, a.u)) +
      ' from ' +
      cameFrom(G, a) +
      '</div>';
  });
  h +=
    '<div class="action"><span class="odds num">' +
    oddsPct(1 - r.p) +
    '</span><span class="hint">chance to hold' +
    (B.attackers.length > 1 ? ' against all of them' : '') +
    qm('Defence ' + Math.round(E.defenceOf(t, G)) + ', behind walls of ×' + (E.CFG.defenceBonus + 0.08 * (t.level - 1)).toFixed(2) + '.') +
    '</span></div>';
  if (t.u.lead)
    h +=
      '<p class="leadline"><span class="crown" aria-hidden="true">♛</span> <b>' +
      esc(leaderOf(G, me)) +
      ' is here.</b> Your realm falls with him: about ' +
      oddsPct(r.p * r.p) +
      ' if you stand' +
      (r.can ? ', none if you retreat' : '') +
      '.' +
      qm(
        'If you stand and lose, he gets away only with your ' +
          oddsPct(1 - r.p) +
          ' chance of holding.' +
          (r.can ? ' If you retreat he goes with the garrison, safely.' : ''),
      ) +
      '</p>';
  var sel = S.retreatTo != null && r.outs.indexOf(S.retreatTo) >= 0 ? S.retreatTo : r.to;
  if (r.can) {
    h +=
      '<div class="action"><label for="rto" class="hint">Retreat to</label><select id="rto" data-rto="1">' +
      r.outs
        .map(function (j) {
          var q = G.provinces[j];
          return '<option value="' + j + '"' + (j === sel ? ' selected' : '') + '>' + esc(q.name) + ' (' + q.men + ' there)</option>';
        })
        .join('') +
      '</select>' +
      qm(
        'Retreating abandons ' +
          t.name +
          '. The road costs ' +
          Math.round(E.CFG.retreatToll * 100) +
          '% of the garrison times the attackers’ ' +
          pct(r.p) +
          ' chance, less for horsemen.',
      ) +
      '</div>';
  }
  h += '<div class="choices">';
  h +=
    '<button class="choice primary" data-act="stand"><b>Stand and fight</b><small>Win and the attackers are destroyed; lose and every man is lost.</small></button>';
  if (r.can)
    h +=
      '<button class="choice" data-act="retreat"><b>Retreat</b><small>To ' +
      esc(G.provinces[sel].name) +
      ', losing ' +
      (r.lost === 1 ? '1 man' : r.lost + ' men') +
      '.' +
      qm(
        (B.attackers.length > 1
          ? 'The attackers then fight each other for ' + t.name + '.'
          : E.fname(G, B.attackers[0].f) + ' take ' + t.name + ' unopposed and unharmed.') +
          (G.cards &&
          B.attackers.some(function (a) {
            return a.u && a.u.lead && E.cardsOn(G, a.f);
          })
            ? ' Their leader still earns a fortune card.'
            : ''),
      ) +
      '</small></button>';
  else h += '<button class="choice" disabled><b>Retreat</b><small>No neighbouring province is free of attack.</small></button>';
  h += '</div></div>';
  return h;
}

export function reportCard(G, me) {
  var h = '<div class="eyebrow">Turn ' + (G.turn - 1) + ' battles</div><ul class="olist report">';
  (S.cards || []).forEach(function (l) {
    h += '<li style="display:block"><span class="res win">Fortune card</span><div>' + paint(l.text) + '</div></li>';
  });
  S.report.forEach(function (r) {
    var won = r.winner === me,
      res =
        r.type === 'clash' ? (won ? 'Won in the field' : 'Beaten in the field') : won ? (r.loser != null ? 'Captured' : 'Held') : 'Lost';
    // An attack of yours: how the garrison had changed by the time the army arrived, and the chance it then had.
    var mine =
        r.type !== 'clash' && r.before && r.before.owner !== me
          ? r.armies.filter(function (a) {
              return a.f === me;
            })[0]
          : null,
      extra = '';
    if (mine && r.seen != null && r.before.men !== r.seen)
      extra +=
        'The garrison ' +
        (r.before.men > r.seen ? 'grew' : 'shrank') +
        ' from ' +
        r.seen +
        ' to ' +
        menText(r.before.men) +
        ' before your army arrived. ';
    if (mine && !r.fled && mine.chance != null) extra += 'Your chance in the battle was ' + oddsPct(mine.chance) + '.';
    h +=
      '<li style="display:block"><span class="res ' +
      (won ? 'win' : 'loss') +
      '">' +
      res +
      ' · ' +
      esc(G.provinces[r.where].name) +
      '</span><div>' +
      paint(r.text) +
      '</div>' +
      (r.lines && r.lines.length ? '<div class="hint">' + paint(r.lines.join(' ')) + '</div>' : '') +
      (extra ? '<div class="hint">' + extra + '</div>' : '') +
      '</li>';
  });
  return h + '</ul>';
}

export function savesCard() {
  var list = saveIndex(),
    h =
      '<div class="eyebrow">Saved games' +
      qm('Saves stay in this browser on this device. Your game is also saved automatically each time you end a turn.') +
      '</div>';
  if (list === null) return h + '<p class="hint">This browser window doesn’t allow saving, for example in private browsing.</p>';
  h += '<div class="action" style="margin-top:0"><button class="primary" data-act="save">Save this game</button></div>';
  h += list.length
    ? '<ul class="saves">' +
      list
        .map(function (x) {
          return (
            '<li><span>' +
            esc(x.label) +
            (x.id === 'auto' ? ' <span class="hint">(autosave)</span>' : '') +
            '<br><span class="hint">' +
            new Date(x.at).toLocaleString() +
            '</span></span><button data-act="load" data-id="' +
            esc(x.id) +
            '">Load</button><button data-act="delsave" data-id="' +
            esc(x.id) +
            '" aria-label="Delete">✕</button></li>'
          );
        })
        .join('') +
      '</ul>'
    : '<p class="hint">No saves yet.</p>';
  return h;
}
