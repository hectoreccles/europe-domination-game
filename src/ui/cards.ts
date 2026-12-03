// @ts-nocheck: typed as each part moves to Preact
// Fortune cards: the Cards tab, the card picker and the cards won this turn.
import type { Card, FactionId, GameState } from '../engine/types.ts';
import { E, S } from './core.ts';
import { esc } from './format.ts';

// A little picture for each type of card, drawn in its rarity's colour.
export const CARD_ICONS: Record<string, string> = {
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
export const SORT_NAME: Record<string, string> = { tactic: 'Tactic', timed: 'Timed', edict: 'Edict' };
// What each sort of card does with its place in the hand, in a few words.
export function sortHint(c) {
  var s = E.sortOf(c);
  if (s === 'edict') return 'Works while you hold it, and keeps its place in your hand.';
  if (s === 'timed')
    return 'Play it when you choose. It then works for ' + E.cardTurns(c.type) + ' turns and frees its place in your hand.';
  return 'Play it when you choose. It is then used up.';
}
export const RARITY_NAME: Record<string, string> = { common: 'Common', uncommon: 'Uncommon', rare: 'Rare', legendary: 'Legendary' };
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
// Whether the player may play cards now: in their own orders, with nothing else waiting.
export function canPlayCards(G, me) {
  var F = me && G.factions[me];
  return !!(F && F.alive && !G.winner && !G.surrendered && !G.pending && !G.offer && !(S.replay && !S.replay.wait));
}
// Every card at work for f: edicts held, timed cards still running, alliances that hold.
export function atWork(G: GameState, f: FactionId): Card[] {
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
export function offerLand(G) {
  var c = (G.offer || []).filter(function (x) {
    return x.type === 'land';
  })[0];
  return c ? c.p : null;
}
