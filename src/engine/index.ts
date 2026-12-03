// @ts-nocheck: typed in a later pass
// Fortunes of War engine: game rules, diplomacy and computer opponents.
// Pure logic with no DOM access, so it runs in the browser and headless (tests, tools).
// EENGINE keeps the shape of the original single-file engine, so callers can use `E.fn(G, ...)`.
import { improve, planMix, recruit, recruitMix, upgradeTech } from './actions.ts';
import { garrisonNeed, threatAt } from './ai/assess.ts';
import { BRAIN, STYLES, STYLE_AIV, STYLE_IDS, TRAINED, gene } from './ai/brains.ts';
import { aiDiplomacy } from './ai/diplomacy.ts';
import { aiMilitaryLookahead } from './ai/lookahead.ts';
import { aiMilitary } from './ai/military.ts';
import { aiSpend } from './ai/spend.ts';
import { ALL_KINDS, KINDS, PRESETS, UNITS, VS, addArmy, canRaise, copyArmy, describe, drawArmy, mixArmy, presetMix, subArmy, total } from './army.ts';
import { CARD_NAMES, CARD_RARITY, CARD_SORT, CARD_TYPES, RARITIES, aiPickCard, aiTakeCard, cannotPlay, cardActive, cardLv, cardPool, cardScale, cardSize, cardText, cardTurns, cardsOn, discardCard, drawCards, garrisonCard, mercCard, mergeTarget, pickCard, plagueTarget, playCard, rarityOf, recalcCards, skipOffer, sortOf, troopsCard, truceTarget } from './cards.ts';
import { assaultOdds, attackPreview, takeLosses } from './combat.ts';
import { CFG, REBELS } from './config.ts';
import { acceptsAlliance, acceptsPeace, allianceGround, breakAlliance, declareWar, formAlliance, makePeace } from './diplomacy.ts';
import { CATHOLIC, EVENT_NAMES, POPES, REGION_NAMES, chooseSide, eventStatus, regionOf, unrestTarget } from './events.ts';
import { HOOK, leaderAt } from './leaders.ts';
import { addMarch, marchById, marchesOf, roadThrough } from './marches.ts';
import { addOrder, orderable, orderableArmy, ordersOf, removeOrder, reserved, reservedArmy } from './orders.ts';
import { alarm, fullHegemon, hegemonTest, victoryBar } from './power.ts';
import { allied, allies, armyCost, atWar, attackStrength, available, availableArmy, boostOf, borders, cohesion, courtBonus, defenceOf, defendStrength, efficiency, enemies, factionStrength, fname, force, grossIncome, hoardLoss, holding, hostile, improveCost, income, keepShare, landWealth, levelBonus, manCost, marginalKeep, matchup, owned, provIncome, provStrength, qualityMult, revenue, settled, size, strengthOf, taxBase, taxFreeOf, taxRate, techCost, totalMen, unitCost, upkeep, upkeepOf, winProb } from './queries.ts';
import { resolveOrders, retreatOption } from './resolve.ts';
import { deserialize, serialize } from './save.ts';
import { newGame } from './setup.ts';
import { decide, endTurn, finishTurn, pendingBattle, startTurn, threatLevels } from './turn.ts';
import { claimVictory, dominance } from './victory.ts';

const EENGINE = {
  CFG: CFG, BRAIN: BRAIN, TRAINED: TRAINED, STYLES: STYLES, STYLE_IDS: STYLE_IDS, STYLE_AIV: STYLE_AIV, gene: gene, REBELS: REBELS, newGame: newGame, endTurn: endTurn, finishTurn: finishTurn, decide: decide, pendingBattle: pendingBattle, retreatOption: retreatOption, startTurn: startTurn,
  addOrder: addOrder, removeOrder: removeOrder, ordersOf: ordersOf, orderable: orderable, reserved: reserved, orderableArmy: orderableArmy, reservedArmy: reservedArmy,
  UNITS: UNITS, KINDS: KINDS, ALL_KINDS: ALL_KINDS, VS: VS, canRaise: canRaise, leaderAt: leaderAt, HOOK: HOOK, PRESETS: PRESETS, presetMix: presetMix, planMix: planMix, recruitMix: recruitMix, assaultOdds: assaultOdds,
  attackStrength: attackStrength, defendStrength: defendStrength, cohesion: cohesion, matchup: matchup, holding: holding, force: force, upkeepOf: upkeepOf,
  total: total, copyArmy: copyArmy, addArmy: addArmy, subArmy: subArmy, drawArmy: drawArmy, mixArmy: mixArmy, describe: describe, takeLosses: takeLosses,
  availableArmy: availableArmy, unitCost: unitCost, armyCost: armyCost,
  attackPreview: attackPreview, addMarch: addMarch, marchesOf: marchesOf, marchById: marchById, roadThrough: roadThrough, resolveOrders: resolveOrders, serialize: serialize, deserialize: deserialize,
  hostile: hostile, dominance: dominance, hegemonTest: hegemonTest, claimVictory: claimVictory, efficiency: efficiency, keepShare: keepShare, taxRate: taxRate, victoryBar: victoryBar, revenue: revenue, courtBonus: courtBonus, levelBonus: levelBonus, marginalKeep: marginalKeep, hoardLoss: hoardLoss, alarm: alarm, fullHegemon: fullHegemon, settled: settled, grossIncome: grossIncome, landWealth: landWealth,
  threatLevels: threatLevels, ai: { diplomacy: aiDiplomacy, spend: aiSpend, military: aiMilitary, lookahead: aiMilitaryLookahead, threatAt: threatAt, garrisonNeed: garrisonNeed },
  improve: improve, upgradeTech: upgradeTech, recruit: recruit,
  declareWar: declareWar, makePeace: makePeace, formAlliance: formAlliance, breakAlliance: breakAlliance,
  acceptsAlliance: acceptsAlliance, acceptsPeace: acceptsPeace, allianceGround: allianceGround,
  size: size, income: income, upkeep: upkeep, totalMen: totalMen, factionStrength: factionStrength,
  provIncome: provIncome, provStrength: provStrength, defenceOf: defenceOf, strengthOf: strengthOf, qualityMult: qualityMult,
  winProb: winProb, available: available, improveCost: improveCost, techCost: techCost, manCost: manCost,
  atWar: atWar, allied: allied, allies: allies, enemies: enemies, borders: borders, owned: owned, fname: fname,
  CARD_TYPES: CARD_TYPES, RARITIES: RARITIES, CARD_RARITY: CARD_RARITY, CARD_NAMES: CARD_NAMES, rarityOf: rarityOf, cardPool: cardPool, cardActive: cardActive, taxFreeOf: taxFreeOf, mercCard: mercCard, cardSize: cardSize, cardLv: cardLv, mergeTarget: mergeTarget, cardScale: cardScale, cardsOn: cardsOn, cardText: cardText, pickCard: pickCard, taxBase: taxBase, eventStatus: eventStatus, chooseSide: chooseSide, POPES: POPES, CATHOLIC: CATHOLIC, EVENT_NAMES: EVENT_NAMES, REGION_NAMES: REGION_NAMES, regionOf: regionOf, unrestTarget: unrestTarget, skipOffer: skipOffer, aiTakeCard: aiTakeCard, playCard: playCard, discardCard: discardCard, cannotPlay: cannotPlay, CARD_SORT: CARD_SORT, sortOf: sortOf, cardTurns: cardTurns, plagueTarget: plagueTarget, truceTarget: truceTarget, recalcCards: recalcCards, aiPickCard: aiPickCard, drawCards: drawCards, boostOf: boostOf, troopsCard: troopsCard, garrisonCard: garrisonCard
};

export default EENGINE;
export * from './actions.ts';
export * from './ai/assess.ts';
export * from './ai/brains.ts';
export * from './ai/diplomacy.ts';
export * from './ai/lookahead.ts';
export * from './ai/military.ts';
export * from './ai/spend.ts';
export * from './army.ts';
export * from './cards.ts';
export * from './combat.ts';
export * from './config.ts';
export * from './diplomacy.ts';
export * from './events.ts';
export * from './leaders.ts';
export * from './marches.ts';
export * from './orders.ts';
export * from './power.ts';
export * from './queries.ts';
export * from './resolve.ts';
export * from './save.ts';
export * from './setup.ts';
export * from './turn.ts';
export * from './util.ts';
export * from './victory.ts';
