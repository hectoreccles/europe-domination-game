// @ts-nocheck: typed as each part moves to Preact
// The card on the map: a province, an army being drawn up to move, battles and reports.
import EGEO from '../../data/geometry.ts';
import { battleCard, cardPicker, offerLand, reportCard, savesCard } from '../cards.ts';
import { $, E, R, S } from '../core.ts';
import {
  alliesWarn,
  esc,
  farRoad,
  fchip,
  marchNote,
  menText,
  nameList,
  oddsPct,
  paint,
  paybackTip,
  qm,
  relChip,
  sw,
  turnsText,
} from '../format.ts';
import { armyText, beats, HOLD, leaderOf } from '../recruit.ts';
import { conquestRule, settlingText } from '../rules.ts';
import { SFX } from '../sound.ts';
import { renderArrows } from './map.ts';
import { PZ } from './zoom.ts';

export function renderOrders() {
  var G = S.G,
    me = G.player,
    box = $('orders'),
    h = '';
  var F = me ? G.factions[me] : null,
    canAct = F && F.alive && !G.winner && !G.surrendered;
  if (S.replay && !S.replay.wait) {
    box.hidden = true;
    return;
  } // nothing covers the map while the turn is played back, until a battle needs your answer
  if (G.offer && me) h = cardPicker(G, me);
  else if (G.pending && me) h = battleCard(G, me);
  else if (S.dialog === 'saves') h = savesCard();
  else if (S.dialog === 'surrender')
    h =
      '<div class="victory"><div class="eyebrow">Concede the game</div><h2>Surrender?</h2><p>' +
      esc(F.name) +
      ' lay down their arms. The game ends here and goes into Past games as a surrender.</p><div class="action"><button class="primary" data-act="surrender">Surrender</button><button data-act="close">Keep fighting</button></div></div>';
  else if (S.dialog === 'victory')
    h =
      '<div class="victory"><div class="eyebrow">Europe lies at your feet</div><h2>Claim victory?</h2><p>' +
      esc(F.name) +
      ' hold ' +
      Math.round(E.dominance(G, me).share * 100) +
      '% of Europe’s wealth and earn ' +
      E.dominance(G, me).ratio.toFixed(1) +
      '× as much as any rival. No power can stop you now.</p><div class="action"><button class="primary" data-act="claim">Claim victory</button><button data-act="fighton">Fight on for every province</button></div></div>';
  else if (canAct && S.moveFrom != null && S.moveTo != null) h = moveCard(G, me, F);
  else if (canAct && S.moveFrom != null) {
    var src = G.provinces[S.moveFrom];
    h +=
      '<div class="eyebrow">Move the army in ' +
      esc(src.name) +
      '</div><p style="margin:0">Pick where it goes on the map' +
      qm(
        'A neighbouring province, or any province of yours that your own land reaches. Solid outlines are targets to attack; dotted blue are your own provinces to march into. A distant province is a march of several turns.',
      ) +
      '</p>' +
      '<p class="hint">' +
      E.orderable(G, S.moveFrom) +
      ' men can move.</p><div class="action"><button data-act="back">Cancel</button></div>';
  } else if (S.sel != null) h = provinceCard(G, me, F, canAct);
  else if (S.report) h = reportCard(G, me);
  else if (!me && S.watchHint)
    h =
      '<p class="hint" style="margin:0">You are watching the computer play. To give orders, open <b>Menu</b>, choose a faction under <b>Play as</b> and press <b>New game</b>.</p>';
  var showMsg = S.msg && S.tab !== 'diplomacy' && S.tab !== 'provinces';
  if (!h && !showMsg) {
    box.hidden = true;
    return;
  }
  if (showMsg) h += '<div class="flashmsg">' + paint(S.msg) + '</div>';
  var focus = document.activeElement && box.contains(document.activeElement) ? document.activeElement.id : null;
  box.classList.toggle('mv', h.indexOf('class="mvhead"') >= 0);
  box.innerHTML = (G.offer && me ? '' : '<button class="close" data-act="close" aria-label="Close">×</button>') + h;
  box.hidden = false;
  placeOrders(box);
  if (focus && $(focus)) $(focus).focus();
}
// The orders box sits top right, but never over the provinces in play: the one picked, where an
// army is going, and the neighbours it could go to. If they are under it, it moves to the left.
export function placeOrders(box) {
  box.classList.remove('left');
  box.classList.remove('bottom');
  var G = S.G,
    B = G && G.pending ? E.pendingBattle(G) : null,
    anchor = G && G.offer ? offerLand(G) : B ? B.where : S.moveFrom != null ? S.moveFrom : S.sel;
  if (window.innerWidth <= 760 || !G || anchor == null) return;
  var keep = [],
    add = function (i) {
      if (i != null && keep.indexOf(i) < 0) keep.push(i);
    };
  add(anchor);
  add(S.moveTo);
  (B
    ? B.retreat.outs.concat(
        B.attackers.map(function (a) {
          return a.from[0];
        }),
      )
    : G.provinces[anchor].adj
  ).forEach(add);
  var m = $('map').getBoundingClientRect(),
    c = $('mapcard').getBoundingClientRect(),
    v = PZ.v,
    k = m.width / v.w;
  var pts = keep.map(function (i) {
    var p = EGEO.pos[i];
    return { x: m.left - c.left + (p[0] - v.x) * k, y: m.top - c.top + (p[1] - v.y) * k };
  });
  var w = box.offsetWidth + 24,
    h = box.offsetHeight + 24,
    pad = 30;
  var spots = [
    { cls: [], x0: c.width - w, y0: 0 },
    { cls: ['left'], x0: 0, y0: 0 },
    { cls: ['left', 'bottom'], x0: 0, y0: c.height - h },
  ];
  var best = spots[0],
    bestN = Infinity;
  spots.forEach(function (sp) {
    var hit = 0;
    pts.forEach(function (q) {
      if (q.x > sp.x0 - pad && q.x < sp.x0 + w + pad && q.y > sp.y0 - pad && q.y < sp.y0 + h + pad) hit++;
    });
    if (hit < bestN) {
      bestN = hit;
      best = sp;
    }
  });
  best.cls.forEach(function (cl) {
    box.classList.add(cl);
  });
}

export function provinceCard(G, me, F, canAct) {
  var p = G.provinces[S.sel],
    h = '',
    head = '';
  head =
    '<div class="eyebrow">' +
    esc(p.name) +
    '</div><div class="fname" style="margin-bottom:6px">' +
    sw(p.owner) +
    esc(E.fname(G, p.owner)) +
    (p.owner !== me && p.owner !== R ? ' ' + relChip(G, me, p.owner) : '') +
    '</div>';
  // The facts about the province come after the orders, so the buttons are on screen without scrolling on a phone.
  h +=
    '<div class="kv pstats"><span>Army</span><span>' +
    p.men +
    (p.men ? ' · quality ' + p.q.toFixed(1) : '') +
    '</span><span>Defence</span><span>' +
    Math.round(E.defenceOf(p, G)) +
    '</span><span>Development</span><span>' +
    p.level +
    ' of ' +
    E.CFG.levelMax +
    '</span><span>Wealth</span><span>' +
    p.wealth +
    '</span><span>Income</span><span>' +
    E.provIncome(p).toFixed(1) +
    '</span></div>';
  if (p.plague > 0)
    h +=
      '<p class="hint evhint">Plague, ' +
      p.plague +
      ' more ' +
      (p.plague === 1 ? 'turn' : 'turns') +
      qm(
        'The garrison loses ' +
          Math.round(E.CFG.plagueToll * 100) +
          '% a turn, and the plague spreads to neighbouring provinces that hold troops.',
      ) +
      '</p>';
  else if (
    p.owner === me &&
    p.men > 0 &&
    p.adj.some(function (j) {
      return G.provinces[j].plague > 0;
    }) &&
    E.eventStatus(G).active.some(function (a) {
      return a.type === 'plague' && G.turn < a.start + E.CFG.plagueSpread && p.plagueId !== a.id;
    })
  )
    h +=
      '<p class="hint evhint">Plague next door' + qm('While troops are here it may spread in. Empty the province to keep it out.') + '</p>';
  if (p.famine > 0)
    h +=
      '<p class="hint evhint">Failed harvest, ' +
      p.famine +
      ' more ' +
      (p.famine === 1 ? 'turn' : 'turns') +
      qm(
        'Pays ' +
          Math.round(E.CFG.harvestCut * 100) +
          '% less, and the garrison loses ' +
          Math.round(E.CFG.harvestLoss * 100) +
          '% a turn.',
      ) +
      '</p>';
  if (p.men) h += '<p class="kindline">' + esc(armyText(G, p.owner, p.u)) + '</p>';
  if (p.u.lead)
    h +=
      '<p class="leadline"><span class="crown" aria-hidden="true">♛</span> ' +
      (p.owner === me
        ? 'Your leader, <b>' + esc(leaderOf(G, me)) + '</b>, is here.'
        : '<b>' +
          esc(leaderOf(G, p.owner)) +
          '</b> is here' +
          qm('He leads ' + E.fname(G, p.owner) + '. Beat this army and he may fall, and with him their realm.')) +
      '</p>';
  var stats = h;
  h = head;
  if (!me)
    return (
      h + stats + '<p class="hint">To give orders, open <b>Menu</b>, choose a faction under <b>Play as</b> and press <b>New game</b>.</p>'
    );
  if (!canAct) return h + stats;
  if (p.owner === me) {
    if (p.unrest > 0) h += '<p class="hint">Pays ' + Math.round(E.settled(p) * 100) + '% while it settles' + qm(settlingText(p)) + '</p>';
    var evw = E.eventStatus(G).warn;
    if (evw && evw.type === 'unrest' && evw.targets && evw.targets[me] === p.i)
      h +=
        '<p class="hint evhint">Unrest: ' +
        esc(p.name) +
        ' will rise in revolt ' +
        (evw.at - G.turn <= 1 ? 'next turn' : 'in ' + (evw.at - G.turn) + ' turns') +
        ' unless ' +
        esc(leaderOf(G, me)) +
        ' is here.' +
        qm('If it rises, its garrison falls back to a neighbouring province.') +
        '</p>';
    var free = E.orderable(G, p.i),
      out = E.reserved(G, p.i);
    h +=
      '<button class="armybtn" data-act="army"' +
      (free ? '' : ' disabled') +
      '><span class="big num">' +
      free +
      '</span><span><b>' +
      (free ? 'Move this army' : 'No men free to move') +
      '</b><small>' +
      [
        out ? out + ' already ordered out' : '',
        E.total(p.fresh || {}) > 0 ? E.total(p.fresh) + ' new recruit' + (E.total(p.fresh) > 1 ? 's' : '') + ' can march next turn' : '',
      ]
        .filter(Boolean)
        .join(' · ') +
      '</small></span></button>';
    var outs = E.ordersOf(G, me).filter(function (o) {
      return o.from === p.i;
    });
    if (outs.length) {
      h += '<ul class="olist">';
      outs.forEach(function (o) {
        h +=
          '<li><span>→ ' +
          esc(G.provinces[o.to].name) +
          ' <span class="num">' +
          o.men +
          ' men</span>' +
          (o.march != null ? ' <span class="hint">' + esc(marchNote(G, o)) + '</span>' : '') +
          '</span><button data-act="unorder" data-from="' +
          o.from +
          '" data-to="' +
          o.to +
          '"' +
          (o.march != null ? ' data-march="' + o.march + '"' : '') +
          '>Cancel</button></li>';
      });
      h += '</ul>';
    }
    var ins = E.ordersOf(G, me).filter(function (o) {
      return o.to === p.i;
    });
    if (ins.length)
      h +=
        '<p class="hint">Arriving: ' +
        ins
          .map(function (o) {
            return o.men + ' from ' + esc(G.provinces[o.from].name);
          })
          .join(', ') +
        '.</p>';
    if (p.level < E.CFG.levelMax)
      h +=
        '<div class="action" title="' +
        paybackTip(E.improveCost(p), p.wealth * 0.5 * E.marginalKeep(G, me)) +
        '"><button data-act="improve"' +
        (F.gold < E.improveCost(p) ? ' disabled' : '') +
        ' title="' +
        paybackTip(E.improveCost(p), p.wealth * 0.5 * E.marginalKeep(G, me)) +
        '">Develop to level ' +
        (p.level + 1) +
        ' · ' +
        E.improveCost(p) +
        'g · +' +
        (p.wealth * 0.5 * E.marginalKeep(G, me)).toFixed(1) +
        ' income</button></div>';
    var cheap = E.unitCost(F, 'peas');
    h += '<div class="action"><button data-act="recruitdlg"' + (F.gold < cheap ? ' disabled' : '') + '>Raise troops</button></div>';
    return h + stats;
  }
  // Someone else's province: what you've sent, and who could go.
  h += ordersSummary(G, me, p.i).replace('<div class="ogroup">', '<div class="ogroup" style="margin-top:4px">');
  var froms = p.adj.filter(function (j) {
    return G.provinces[j].owner === me && E.orderable(G, j) > 0;
  });
  if (froms.length) {
    h +=
      '<div class="eyebrow">' +
      (E.ordersOf(G, me).some(function (o) {
        return o.to === p.i;
      })
        ? 'Add another army'
        : 'Attack from') +
      '</div><div class="action" style="margin-top:0">';
    froms.forEach(function (j) {
      h += '<button data-act="from" data-p="' + j + '">' + esc(G.provinces[j].name) + ' (' + E.orderable(G, j) + ')</button>';
    });
    h += '</div>';
  } else if (
    !p.adj.some(function (j) {
      return G.provinces[j].owner === me;
    })
  )
    h += '<p class="hint">None of your provinces border ' + esc(p.name) + '.</p>';
  if (p.owner !== R && E.allied(G, me, p.owner))
    h += '<p class="hint">' + esc(E.fname(G, p.owner)) + ' are your allies. Attacking them breaks the alliance.</p>';
  return h + stats;
}

// The army being drawn up to move, by kind. Like Raise troops: a preset (All, Half, Strike) or
// By kind, with − and + for each kind; stepping a kind from a preset keeps its numbers.
export const MOVE_MODES = ['all', 'half', 'strike', 'custom'];
export const MOVE_NAME = { all: 'All', half: 'Half', strike: 'Strike', custom: 'By kind' };
export const MOVE_BLURB = {
  all: 'Every free man goes.',
  half: 'Half of each kind goes; the rest stay.',
  strike: 'Knights, men-at-arms and horsemen go; spearmen, archers and peasants stay to hold the walls.',
  custom: 'Set each kind yourself.',
};
export const STRIKE = ['cav', 'maa', 'lcav', 'harch'];
// A preset leaves the leader as he was set; All on opening takes him if he is free.
export function setMoveMode(G, m, lead) {
  var kl = lead != null ? lead : !!(S.moveU && S.moveU.lead),
    fh = E.orderableArmy(G, S.moveFrom),
    can = fh.lead;
  delete fh.lead;
  S.moveMode = m;
  if (m === 'all') S.moveU = fh;
  else if (m === 'half') S.moveU = E.total(fh) ? E.drawArmy(fh, Math.max(1, Math.ceil(E.total(fh) / 2))) : {};
  else if (m === 'strike') {
    S.moveU = {};
    STRIKE.forEach(function (k) {
      if (fh[k]) S.moveU[k] = fh[k];
    });
  } else {
    S.moveU = {};
    kl = false;
  }
  if (kl && can) S.moveU.lead = 1;
  S.moveMen = E.total(S.moveU);
}
// Every move opens on All, the leader with them if he is free.
export function moveAll(G) {
  S.moveHelp = false;
  setMoveMode(G, 'all', true);
}
export function clampMove(G) {
  var free = E.orderableArmy(G, S.moveFrom),
    u = {};
  E.ALL_KINDS.forEach(function (k) {
    var n = Math.min(Math.floor((S.moveU || {})[k] || 0), free[k] || 0);
    if (n > 0) u[k] = n;
  });
  S.moveU = u;
  S.moveMen = E.total(u);
}
// How many men are left behind by the order being drawn up.
export function stayText(G, a) {
  var n = Math.max(0, a.men - E.reserved(G, a.i) - S.moveMen),
    lead = a.u.lead && !S.moveU.lead && !E.reservedArmy(G, a.i).lead;
  if (lead && n <= 1) return 'Only ' + leaderOf(G, a.owner) + ' stays';
  return n ? n + ' stay' + (lead ? ', with ' + leaderOf(G, a.owner) : '') : 'Nobody stays';
}
export function kindName(G, me, k) {
  return k === 'lead' ? '<span class="crown" aria-hidden="true">♛</span> ' + esc(leaderOf(G, me)) : E.UNITS[k].name;
}
export function moveCard(G, me, F) {
  var a = G.provinces[S.moveFrom],
    t = G.provinces[S.moveTo],
    mine = t.owner === me,
    free = E.orderableArmy(G, a.i),
    h = '';
  clampMove(G);
  if (!S.moveMode) S.moveMode = 'all';
  h +=
    '<div class="mvhead"><div class="eyebrow">' +
    (mine ? 'March to ' : 'Attack ') +
    esc(t.name) +
    '</div><button class="help" data-mhelp="1" aria-pressed="' +
    !!S.moveHelp +
    '" aria-label="How moving troops works" title="How moving troops works">?</button></div>';
  if (S.moveHelp) return h + moveHelp(G, me, a, t, free);
  h += '<p class="hint" style="margin:2px 0 0">From ' + esc(a.name) + ' · ' + E.total(free) + ' free</p>';
  h += '<div class="mixes" role="radiogroup" aria-label="Who goes">';
  MOVE_MODES.forEach(function (m) {
    h +=
      '<button role="radio" id="mm-' +
      m +
      '" title="' +
      esc(MOVE_BLURB[m]) +
      '" aria-checked="' +
      (S.moveMode === m) +
      '" data-mmode="' +
      m +
      '" class="' +
      (S.moveMode === m ? 'on' : '') +
      '">' +
      MOVE_NAME[m] +
      '</button>';
  });
  h += '</div><ul class="rkinds">';
  E.ALL_KINDS.forEach(function (k) {
    if (!free[k]) return;
    var nm = k === 'lead' ? leaderOf(G, me) : E.UNITS[k].name;
    h +=
      '<li id="mr-' +
      k +
      '" class="' +
      (S.moveU[k] ? 'on' : '') +
      '" title="' +
      esc(E.UNITS[k].blurb) +
      '"><div class="rk"><b>' +
      kindName(G, me, k) +
      '</b><small>' +
      (k === 'lead' ? 'your leader' : free[k] + ' free') +
      '</small></div>' +
      '<div class="stepper"><button data-mstep="-1" data-k="' +
      k +
      '" data-hold="1" aria-label="One ' +
      esc(nm) +
      ' fewer">−</button><b id="mk-' +
      k +
      '">' +
      (S.moveU[k] || 0) +
      '</b><button data-mstep="1" data-k="' +
      k +
      '" data-hold="1" aria-label="One ' +
      esc(nm) +
      ' more">+</button></div>' +
      (k === 'lead'
        ? '<button class="kmax" tabindex="-1" aria-hidden="true" style="visibility:hidden">Max</button>'
        : '<button class="kmax" data-mmax="' + k + '" title="Send every free ' + esc(nm.toLowerCase()) + '">Max</button>') +
      '</li>';
  });
  h += '</ul><div id="mvafter">' + moveAfter(G, me, a, t, free) + '</div>';
  return h;
}
// The summary, the odds of an attack and the order button: rebuilt on every step.
export function moveAfter(G, me, a, t, free) {
  var mine = t.owner === me,
    far = mine ? farRoad(G, a.i, t.i) : null,
    h = '';
  h +=
    '<div class="rsum"><span><b>' +
    menText(S.moveMen) +
    '</b> ' +
    (S.moveMen === 1 ? 'goes' : 'go') +
    '</span><span class="hint">' +
    esc(stayText(G, a)) +
    ' in ' +
    esc(a.name) +
    '</span></div>';
  if (mine) {
    if (far)
      h +=
        '<p class="hint" style="margin:6px 0 0">Reach ' +
        esc(t.name) +
        ' in ' +
        turnsText(far.length - 1) +
        ', by ' +
        esc(nameList(G, far.slice(1, -1))) +
        '.</p>';
  } else {
    // Everything already ordered against this province, plus this army.
    var others = E.ordersOf(G, me).filter(function (o) {
      return o.to === t.i;
    });
    var men = S.moveMen,
      pool = E.copyArmy(S.moveU),
      qm = S.moveMen * a.q;
    if (others.length) {
      h += '<ul class="olist">';
      others.forEach(function (o) {
        var q = G.provinces[o.from];
        men += o.men;
        E.addArmy(pool, o.u);
        qm += o.men * q.q;
        h += '<li><span>' + esc(q.name) + ' <span class="hint">already ordered</span></span><span class="num">' + o.men + '</span></li>';
      });
      h += '<li><span>' + esc(a.name) + ' <span class="hint">this order</span></span><span class="num">' + S.moveMen + '</span></li></ul>';
      h += '<div class="total"><span>All attackers</span><span class="num">' + menText(men) + '</span></div>';
    }
    var od = E.assaultOdds(G, pool, men ? qm / men : 0, t),
      wp = men ? od.chance : 0;
    var lp = null,
      lfree = free.lead && !E.reservedArmy(G, a.i).lead;
    if (pool.lead) {
      var p0 = E.copyArmy(pool);
      delete p0.lead;
      lp = men > 1 ? E.assaultOdds(G, p0, (qm - a.q) / (men - 1), t).chance : 0;
    } else if (lfree) {
      var p1 = E.copyArmy(pool);
      p1.lead = 1;
      lp = E.assaultOdds(G, p1, (qm + a.q) / (men + 1), t).chance;
    }
    h +=
      '<div class="action"><span class="odds num">' +
      (men ? oddsPct(wp) : '–') +
      '</span><span class="hint"><b style="color:var(--ink)">against ' +
      menText(t.men) +
      '</b><br>' +
      fchip(t.owner) +
      esc(E.fname(G, t.owner)) +
      ' · defence ' +
      Math.round(od.defence) +
      ' · you ' +
      Math.round(od.strength) +
      '</span></div>';
    if (pool.lead)
      h +=
        '<p class="leadline"><span class="crown" aria-hidden="true">♛</span> <b>' +
        esc(leaderOf(G, me)) +
        ' rides with them</b> (' +
        oddsPct(lp) +
        ' without him). If he loses and is caught, your realm falls.</p>';
    else if (lp != null)
      h +=
        '<p class="hint"><span class="crown" aria-hidden="true">♛</span> ' +
        oddsPct(lp) +
        ' with ' +
        esc(leaderOf(G, me)) +
        ' leading.</p>';
    if (t.owner !== R && !E.atWar(G, me, t.owner))
      h +=
        '<p style="margin:4px 0 0;color:var(--war)"><b>' +
        paint(
          (E.allied(G, me, t.owner) ? 'This betrays your alliance and declares war on ' : 'This declares war on ') + E.fname(G, t.owner),
        ).replace(/\.?$/, '.') +
        '</b>' +
        paint(alliesWarn(G, me, t.owner)) +
        '</p>';
  }
  h +=
    '<div class="action"><button class="primary" data-act="give"' +
    (S.moveMen > 0 ? '' : ' disabled') +
    '>Give order</button><button data-mclear="1"' +
    (S.moveMen ? '' : ' disabled') +
    '>Clear</button><button data-act="back">Back</button></div>';
  return h;
}
// The ? view: the presets, the kinds that can go, and what happens to them.
export function moveHelp(G, me, a, t, free) {
  var mine = t.owner === me,
    far = mine ? farRoad(G, a.i, t.i) : null,
    h = '';
  h +=
    '<p style="margin:6px 0">Pick who goes with a preset, or set each kind with − and +. Hold a button to count fast. Max sends every free man of that kind. Men who stay defend ' +
    esc(a.name) +
    ' and can take another order.</p>';
  h += '<ul style="margin:0 0 8px;padding-left:18px">';
  MOVE_MODES.forEach(function (m) {
    h += '<li><b>' + MOVE_NAME[m] + '.</b> ' + esc(MOVE_BLURB[m]) + '</li>';
  });
  h += '</ul><table class="kinds"><thead><tr><th>Kind</th><th>Free</th><th>Attack</th><th>Defence</th></tr></thead><tbody>';
  E.ALL_KINDS.forEach(function (k) {
    if (!free[k]) return;
    var U = E.UNITS[k];
    h +=
      '<tr' +
      (k === 'lead' ? ' class="leadrow"' : '') +
      '><td>' +
      kindName(G, me, k) +
      '<small>' +
      esc(U.blurb) +
      (k === 'lead' ? '' : ' ' + esc(beats(k))) +
      '</small></td><td>' +
      free[k] +
      '</td><td>' +
      U.att +
      '</td><td>' +
      U.def +
      '</td></tr>';
  });
  h += '</tbody></table>';
  if (far)
    h +=
      '<p>The march goes one province a turn. On the way the men defend wherever they stand. It ends if the road is cut, and you can cancel it on any turn.</p>';
  else if (mine) h += '<p>They arrive at the end of the turn, before any battles there.</p>';
  else {
    if (t.men) h += '<p>' + esc(t.name) + ' is held by ' + esc(armyText(G, t.owner, t.u)) + '.</p>';
    h +=
      '<p>The odds assume the garrison stays as it is. Your strength counts how your kinds fight theirs: spearmen stop horse, and horse rides down archers and peasants. ' +
      (t.owner === R
        ? 'Other powers may attack it at the same time.'
        : esc(E.fname(G, t.owner)) + ' may recruit or march in more men before you arrive, and recruits defend at once.') +
      ' If several armies attack at once, the defenders split up and the winners then fight for the province. ' +
      conquestRule() +
      '</p>';
    if (free.lead)
      h +=
        '<p><span class="crown" aria-hidden="true">♛</span> If ' +
        esc(leaderOf(G, me)) +
        ' rides with a beaten army, he gets away with the same chance the attack had; if not, he falls and your realm with him.</p>';
  }
  h += '<div class="action"><button class="primary" data-mhelp="0">Back</button></div>';
  return h;
}
// One step of a − or + button; from a preset it turns the order into By kind, keeping its numbers.
export function moveStep(b) {
  var G = S.G,
    k = b.getAttribute('data-k'),
    d = +b.getAttribute('data-mstep'),
    free = E.orderableArmy(G, S.moveFrom);
  S.moveMode = 'custom';
  var n = Math.max(0, Math.min(free[k] || 0, (S.moveU[k] || 0) + d));
  if (n) S.moveU[k] = n;
  else delete S.moveU[k];
  S.moveMen = E.total(S.moveU);
}
// Refreshes the numbers without rebuilding the buttons, so a held button keeps counting.
export function refreshMove() {
  var G = S.G,
    me = G.player,
    a = G.provinces[S.moveFrom],
    t = G.provinces[S.moveTo];
  if (!$('mvafter')) return renderOrders();
  E.ALL_KINDS.forEach(function (k) {
    var el = $('mk-' + k);
    if (el) el.textContent = S.moveU[k] || 0;
    var li = $('mr-' + k);
    if (li) li.className = S.moveU[k] ? 'on' : '';
  });
  MOVE_MODES.forEach(function (m) {
    var b = $('mm-' + m);
    if (b) {
      b.className = S.moveMode === m ? 'on' : '';
      b.setAttribute('aria-checked', S.moveMode === m);
    }
  });
  $('mvafter').innerHTML = moveAfter(G, me, a, t, E.orderableArmy(G, a.i));
  renderArrows();
}
// The move card's own buttons; true when the click was one of them.
export function moveClick(b) {
  if (S.moveFrom == null || S.moveTo == null) return false;
  var G = S.G;
  if (HOLD.skip && b.getAttribute('data-mstep')) {
    HOLD.skip = false;
    return true;
  }
  if (b.getAttribute('data-mhelp')) {
    S.moveHelp = b.getAttribute('data-mhelp') === '1' && !S.moveHelp;
    SFX.tick();
    renderOrders();
    return true;
  }
  if (b.getAttribute('data-mmode')) {
    setMoveMode(G, b.getAttribute('data-mmode'));
    SFX.tick();
  } else if (b.getAttribute('data-mstep')) moveStep(b);
  else if (b.getAttribute('data-mmax')) {
    var k = b.getAttribute('data-mmax'),
      free = E.orderableArmy(G, S.moveFrom);
    if (S.moveMode !== 'custom') setMoveMode(G, 'custom');
    S.moveU[k] = free[k];
    S.moveMen = E.total(S.moveU);
    SFX.tick();
  } else if (b.getAttribute('data-mclear')) {
    setMoveMode(G, 'custom');
    SFX.cancel();
  } else return false;
  refreshMove();
  return true;
}

// The turn has paused: one of your provinces is attacked and its garrison has a way out.
// Where an attacking army set out from, and what it left there.
export function cameFrom(G, a) {
  var one = a.from.length === 1,
    parts = a.from.map(function (j) {
      var q = G.provinces[j],
        left = q.owner !== a.f ? '' : q.men > 0 ? q.men + ' stayed behind' : 'now empty';
      return esc(q.name) + (!left ? '' : one ? (q.men > 0 ? ', where ' + left : ', ' + left) : ' (' + left + ')');
    });
  return parts.length > 1 ? parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1] : parts[0];
}

// Orders grouped by destination, with the total of every army sent there (an HTML string until this card moves
// to Preact; the Command tab uses OrdersSummary).
export function ordersSummary(G, me, onlyTo) {
  var groups = {},
    keys = [];
  E.ordersOf(G, me).forEach(function (o) {
    if (onlyTo != null && o.to !== onlyTo) return;
    var k = o.march != null ? 'm' + o.march : o.to;
    if (!groups[k]) {
      groups[k] = [];
      keys.push(k);
    }
    groups[k].push(o);
  });
  var h = '';
  keys.forEach(function (key) {
    var first = groups[key][0],
      march = first.march != null ? E.marchById(G, first.march) : null,
      to = march ? march.to : first.to;
    var t = G.provinces[to],
      mine = t.owner === me,
      pv = E.attackPreview(G, me, to);
    h +=
      '<div class="ogroup"><h3><span>' +
      (mine ? 'March to ' : 'Attack ') +
      esc(t.name) +
      '</span>' +
      (mine
        ? ''
        : '<span class="num" tabindex="0" data-tip="Chance if the garrison stays as it is now">' + oddsPct(pv.chance) + '</span>') +
      '</h3><ul class="olist">';
    groups[key].forEach(function (o) {
      h +=
        '<li><span>' +
        esc(G.provinces[o.from].name) +
        ' <span class="num">' +
        o.men +
        ' men</span>' +
        (march
          ? ' <span class="hint">next stop ' + esc(G.provinces[o.to].name) + ', arrives in ' + turnsText(march.left) + '</span>'
          : '') +
        '</span><button data-act="unorder" data-from="' +
        o.from +
        '" data-to="' +
        o.to +
        '"' +
        (o.march != null ? ' data-march="' + o.march + '"' : '') +
        ' aria-label="Cancel order from ' +
        esc(G.provinces[o.from].name) +
        '">Cancel</button></li>';
    });
    h += '</ul>';
    if (groups[key].length > 1 || !mine)
      h +=
        '<div class="total"><span>Total</span><span class="num">' +
        pv.men +
        ' men' +
        (mine ? '' : ' · strength ' + Math.round(pv.strength) + ' vs ' + Math.round(pv.defence)) +
        '</span></div>';
    if (!mine)
      h +=
        '<div class="hint">' +
        paint('Held by ' + E.fname(G, t.owner) + ' with ' + menText(t.men)) +
        qm(
          'The chance assumes the garrison stays as it is.' +
            (t.owner === R ? ' Other powers may attack it at the same time.' : ' They may recruit or move men before the battle.'),
        ) +
        '</div>';
    h += '</div>';
  });
  return h;
}
