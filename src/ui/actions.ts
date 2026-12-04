// Clicks and changes in the side pane and the card on the map.

import type { FactionId, ProvIndex } from '../engine/types.ts';
import { canPlayCards } from './cards.ts';
import { E, S } from './core.ts';
import { menText, oddsPct, turnsText } from './format.ts';
import { renderAll, renderPane } from './frame.ts';
import { moveAll, moveClick, renderOrders } from './map/orders.ts';
import { keepInView, showProv } from './map/zoom.ts';
import { recordResult } from './past.ts';
import { openRecruit } from './recruit.ts';
import { finishReplay } from './replay.ts';
import { deleteSave, gameLabel, loadSave, writeSave } from './saves.ts';
import { SFX } from './sound.ts';
import { playTurn } from './turn.ts';

/** A click in the side pane or the card on the map, by its button's data-act. */
export function onPane(e: Event) {
  var b = (e.target as Element).closest('button'),
    G = S.G,
    me = G.player!; // the buttons that act for the player exist only in a player's game
  if (!b) return;
  if (!G.offer && !(S.replay && !S.replay.wait) && moveClick(b)) return;
  var act = b.getAttribute('data-act'),
    f = b.getAttribute('data-f') as FactionId;
  if (!act) return;
  if (S.replay && !S.replay.wait) {
    if (act === 'skip') finishReplay();
    return;
  }
  if (G.offer && ['card', 'drop', 'roomplay', 'cardback', 'skipcard', 'claim'].indexOf(act) < 0) {
    renderOrders();
    return;
  } // the choice of cards comes first, but victory can always be claimed
  if (act === 'card' || act === 'drop') {
    var k = (act === 'card' ? +b.getAttribute('data-k')! : S.pickK) as number,
      c = G.offer && G.offer[k],
      mi = c ? E.mergeTarget(G, me, c) : null,
      mh = mi != null ? G.factions[me]!.held![mi] : null;
    var r = c ? E.pickCard(G, k, act === 'drop' ? +b.getAttribute('data-i')! : null) : false;
    if (r === 'full') {
      S.pickK = k;
      SFX.tick();
      renderOrders();
      return;
    }
    S.pickK = null;
    if (r && mh) {
      S.msg = E.CARD_NAMES[c!.type] + ' merged into yours: now level ' + E.cardLv(mh) + '.';
      SFX.coin();
    } else if (r) {
      S.msg =
        'Card taken: ' +
        E.CARD_NAMES[c!.type] +
        (E.sortOf(c!) === 'edict' ? ', at work while you hold it.' : '. Play it from the Cards tab when you choose.');
      SFX.coin();
    }
    writeSave('auto', gameLabel(G));
    renderAll();
    return;
  }
  if (act === 'roomplay') {
    // a full hand: play a card now to make room, then take the new one
    var rk = S.pickK as number,
      rc = G.offer && G.offer[rk],
      ri = +b.getAttribute('data-i')!,
      pc = (G.factions[me]!.held || [])[ri];
    if (rc && pc && E.playCard(G, me, ri)) {
      var did = G.log[G.log.length - 1]!.text;
      S.pickK = null;
      E.pickCard(G, rk, null);
      S.msg = did + ' Card taken: ' + E.CARD_NAMES[rc.type] + '.';
      SFX.coin();
      if (pc.type === 'land') S.sel = pc.p;
    }
    writeSave('auto', gameLabel(G));
    renderAll();
    return;
  }
  if (act === 'cardback') {
    S.pickK = null;
    renderOrders();
    return;
  }
  if (act === 'pope') {
    if (E.chooseSide(G, b.getAttribute('data-side')!)) {
      S.msg = 'You back the pope in ' + E.POPES[b.getAttribute('data-side')!] + '.';
      SFX.tick();
      writeSave('auto', gameLabel(G));
    }
    renderAll();
    return;
  }
  if (act === 'skipcard') {
    S.pickK = null;
    if (E.skipOffer(G)) {
      S.msg = 'Cards turned down for ' + E.CFG.cardSkipGold + ' gold.';
      SFX.coin();
    }
    writeSave('auto', gameLabel(G));
    renderAll();
    return;
  }
  if (act === 'playcard' || act === 'discard' || act === 'nodiscard') {
    var hi = +b.getAttribute('data-i')!,
      hc = (G.factions[me]!.held || [])[hi];
    if (act === 'nodiscard' || !hc || !canPlayCards(G, me)) {
      S.discardI = null;
      renderAll();
      return;
    }
    if (act === 'discard') {
      if (S.discardI !== hi) {
        S.discardI = hi;
        renderAll();
        return;
      }
      S.discardI = null;
      E.discardCard(G, me, hi);
      S.msg = E.CARD_NAMES[hc.type] + ' discarded.';
      SFX.tick();
    } else {
      S.discardI = null;
      if (E.playCard(G, me, hi)) {
        S.msg = G.log[G.log.length - 1]!.text;
        SFX.coin();
        if (hc.type === 'land') S.sel = hc.p;
      }
    }
    writeSave('auto', gameLabel(G));
    renderAll();
    return;
  }
  if (G.pending && act !== 'stand' && act !== 'retreat') {
    renderOrders();
    return;
  } // the battles come first
  S.msg = '';
  if (act === 'stand' || act === 'retreat') {
    var B = E.pendingBattle(G);
    if (B) {
      var to = act === 'retreat' ? (S.retreatTo != null && B.retreat.outs.indexOf(S.retreatTo) >= 0 ? S.retreatTo : B.retreat.to) : null;
      if (act === 'retreat') SFX.cancel();
      else SFX.order();
      S.retreatTo = null;
      S.dialog = null;
      E.decide(G, B.where, to);
      playTurn(); // the battle is fought and the turn carries on
      return;
    }
  } else if (act === 'tech') {
    if (E.upgradeTech(G, me)) {
      S.msg = 'New recruits will now be quality ' + G.factions[me]!.tech + '.';
      SFX.tech();
    }
  } else if (act === 'improve' || act === 'dev') {
    var pi = (act === 'dev' ? +b.getAttribute('data-i')! : S.sel) as ProvIndex;
    if (E.improve(G, me, pi)) {
      S.msg = G.provinces[pi]!.name + ' developed to level ' + G.provinces[pi]!.level + '.';
      SFX.build();
    }
  } else if (act === 'selp') {
    S.sel = +b.getAttribute('data-i')!;
    S.moveFrom = S.moveTo = null;
    SFX.tick();
    showProv(S.sel);
  } else if (act === 'army') {
    S.moveFrom = S.sel;
    S.moveTo = null;
    SFX.select();
    keepInView(S.moveFrom!);
  } else if (act === 'from') {
    S.moveFrom = +b.getAttribute('data-p')!;
    S.moveTo = S.sel;
    moveAll(G);
    SFX.select();
  } else if (act === 'recruitdlg') {
    openRecruit(S.sel!);
    return;
  } else if (act === 'back') {
    if (S.moveTo != null) S.moveTo = null;
    else {
      S.sel = S.moveFrom;
      S.moveFrom = null;
    }
    SFX.cancel();
  } else if (act === 'give') {
    var dest = S.moveTo!,
      from = S.moveFrom!,
      o = E.addMarch(G, me, from, dest, S.moveU!);
    if (o) {
      var t = G.provinces[dest]!,
        pv = E.attackPreview(G, me, dest);
      S.msg =
        o.march != null
          ? o.men +
            ' men set out from ' +
            G.provinces[from]!.name +
            ' for ' +
            t.name +
            ', ' +
            turnsText(E.marchById(G, o.march)!.left) +
            ' away.'
          : t.owner === me
            ? S.moveMen + ' men will march from ' + G.provinces[from]!.name + ' to ' + t.name + '.'
            : 'Order given. ' +
              pv.men +
              ' men in total will attack ' +
              t.name +
              ' (' +
              oddsPct(pv.chance) +
              ' if its garrison stays at ' +
              menText(t.men) +
              ').';
      var rest = E.orderable(G, from);
      if (rest > 0)
        S.msg += ' ' + (rest === 1 ? '1 man' : rest + ' men') + ' still in ' + G.provinces[from]!.name + ' can be given another order.';
      SFX.order();
    }
    S.sel = dest;
    S.moveFrom = S.moveTo = null;
  } else if (act === 'unorder') {
    var fr = +b.getAttribute('data-from')!,
      tt = +b.getAttribute('data-to')!,
      mid = b.getAttribute('data-march');
    E.ordersOf(G, me)
      .filter(function (x) {
        return x.from === fr && x.to === tt && (mid == null ? x.march == null : x.march === +mid);
      })
      .forEach(function (x) {
        E.removeOrder(G, x);
      });
    SFX.cancel();
  } else if (act === 'claim') {
    if (E.claimVictory(G, me)) {
      G.offer = null;
      G.offerWhere = null;
      G.offerQueue = [];
      S.pickK = null;
      S.dialog = null;
      SFX.victory();
    }
  } else if (act === 'surrender') {
    G.surrendered = G.turn;
    S.dialog = null;
    SFX.defeat();
    recordResult(G);
    writeSave('auto', gameLabel(G));
  } else if (act === 'fighton') {
    G.victoryDeclined = true;
    S.dialog = null;
    SFX.order();
  } else if (act === 'close') {
    S.sel = null;
    S.moveFrom = S.moveTo = null;
    S.watchHint = false;
    S.report = null;
    S.dialog = null;
  } else if (act === 'save') {
    S.msg = writeSave('s' + Date.now(), gameLabel(G)) ? 'Game saved.' : 'Couldn’t save: this browser’s storage is full or blocked.';
    SFX.coin();
  } else if (act === 'load') {
    if (loadSave(b.getAttribute('data-id')!)) {
      SFX.turn();
      S.msg = 'Loaded ' + gameLabel(S.G) + '.';
    } else S.msg = 'That save couldn’t be loaded.';
    return renderAll();
  } else if (act === 'delsave') {
    deleteSave(b.getAttribute('data-id')!);
    SFX.cancel();
  } else if (act === 'ally') {
    if (E.acceptsAlliance(G, f, me)) {
      E.formAlliance(G, me, f);
      S.msg = G.factions[f].name + ' accepted your alliance.';
      SFX.diplo();
    } else {
      S.msg = G.factions[f].name + ' declined. Improve relations first (above +35), or find a common enemy.';
      SFX.cancel();
    }
  } else if (act === 'peace') {
    if (G.peaceAsked && G.peaceAsked[f] === G.turn) return renderAll();
    (G.peaceAsked = G.peaceAsked || {})[f] = G.turn;
    if (E.acceptsPeace(G, f, me)) {
      E.makePeace(G, me, f);
      S.msg = 'Peace with ' + G.factions[f].name + '. Orders against them were cancelled.';
      SFX.diplo();
    } else {
      S.msg = G.factions[f].name + ' refused peace. Ask again next turn.';
      SFX.cancel();
    }
  } else if (act === 'war') {
    E.declareWar(G, me, f);
    S.msg = 'You declared war on ' + G.factions[f].name + '.';
    SFX.defeat();
  } else if (act === 'break') {
    E.breakAlliance(G, me, f);
    S.msg = 'Alliance with ' + G.factions[f].name + ' dissolved.';
    SFX.cancel();
  } else if (act === 'accept' || act === 'decline') {
    var p = G.proposals.splice(+b.getAttribute('data-i')!, 1)[0]!;
    if (act === 'accept') {
      if (p.type === 'alliance') E.formAlliance(G, me, p.from);
      if (p.type === 'peace') E.makePeace(G, me, p.from);
      if (p.type === 'callToArms') E.declareWar(G, me, p.against!, { defensive: true, noCall: true });
      SFX.diplo();
    } else {
      if (p.type === 'callToArms') G.rel[p.from]![me] = Math.max(-100, G.rel[p.from]![me]! - 15);
      SFX.cancel();
    }
  }
  renderAll();
}

/** A change in the side pane or the map card: where to fall back to, or the Chronicle's filter. */
export function onPaneInput(e: Event) {
  const t = e.target as HTMLInputElement;
  if (t.getAttribute('data-rto')) {
    S.retreatTo = +t.value;
    renderOrders();
    return;
  }
  if (t.name === 'cf') {
    S.chron = t.value;
    renderPane();
  }
}
