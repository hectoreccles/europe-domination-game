// @ts-nocheck: typed in a later pass
// Computer court personalities: trained weights, styles and genes.
import { CFG } from '../config.ts';

// The computer's brain: the weights behind its decisions that are not rules of the game. A court with a
// `brain` of its own (see train/) reads its weights from there; every other court uses these, or the CFG
// setting of the same name.
export const BRAIN = {
  threatRest: 0.4,      // share of the lesser neighbours' armies counted in the threat to a province
  garrisonBase: 0.75,   // a garrison is sized to this share of the threat...
  garrisonCaution: 0.5, // ...plus this times caution
  reinforceFear: 0.35,  // share of a target's neighbouring armies expected to march in
  allyHelp: 0.25,       // share of an ally's army expected to help an attack
  peaceChance: 0.4,     // chance a bad, stale or distant war is ended each turn
  peaceChanceFront: 0.7,// the same for a second front or a war that distracts from the hegemon
  staleTurns: 12,       // a war with no land changing hands this long is stale
  allianceChance: 0.5,  // chance of seeking an acceptable alliance each turn
  firstWarTurn: 4,      // no war of choice before this turn
  friendGuard: 15,      // no war of choice on a court liked more than this
  warAggr: 0.6,         // aggression's discount on warRatio
  warGain: 0.5,         // weight of the strength edge in the case for war
  warAllies: 0.3,       // weight of allies already fighting the target
  warBusy: 0.15,        // weight of the target's other wars
  rebelPenalty: 0.4,    // the case for war is this much weaker while rebel land is still to be had
  oneFront: 1,          // 1: no new war of choice while fighting on a border
  armyBase: 0.7,        // army wanted is armyShare x income x (armyBase + armyAggr x aggression + armyWar at war)
  armyAggr: 0.5,
  armyWar: 0.25,
  garrisonCap: 1.3,     // garrisons are topped up only while the army is under this share of the army wanted
  techBias: 1.5,        // quality wanted rises this much with the tech trait
  devGrowth: 10,        // payback horizon rises this much with the growth trait
  devWarCut: 4,         // and falls this much at war
  devTurnSlope: 0,      // and rises this much every 100 turns
  devPerTurn: 6,        // most upgrades bought in a turn
  devArmyGuard: 0.6,    // no upgrade with targets near while the army is under this share of the army wanted...
  devArmyReserve: 6,    // ...unless this many men could still be bought after it
  attackAggr: 0.25,     // aggression's discount on attackOdds
  commit: 0.9,          // win chance each attack is sized for
  spendIdle: 0,         // 1: gold piling up beyond spendIdleTurns of income, with nothing left to build, buys men up to what income can keep
  spendIdleTurns: 2,
  techFirst: 0,         // 1: better troops are bought before garrisons are topped up
  warPrize: 1.25,       // a court's province is worth this much more than rebel land
  jointAttack: 1.3,     // a target an ally is also attacking is worth this much more
  stageWar: 2,          // a court's province gains this much as the next objective
  stageDefence: 4,      // added to the defence when choosing the next objective
  focusStick: 1.5,      // the last objective is worth this much more
  warFocus: 1.5,        // an enemy at war is worth this much more as the next objective
  evalLand: 10,         // the lookahead values land at this many turns of its income...
  evalArmy: 4,          // ...own armies at this much per unit of strength...
  evalEnemy: 1.5        // ...and enemy armies at war at minus this
};
// Cunning: Hard's rules, with every computer court playing the brain it taught itself in practice games
// (train/train.js). Written by train/install.js.
export const TRAINED = /*TRAINED*/{
  english: {"aiRetreatOdds":0.7295,"attackOdds":0.8876,"attackAggr":0.3389,"commit":0.9592,"warRatio":1.6527,"warAggr":0.6105,"warEagerness":0.1464,"warGain":0.0393,"warAllies":0.3857,"warBusy":0.1708,"rebelPenalty":0.5975,"firstWarTurn":16,"friendGuard":8.5063,"oneFront":1,"peaceChance":0.2314,"peaceChanceFront":0.8594,"staleTurns":5,"allianceChance":0.4909,"armyShare":0.4079,"armyBase":0.4985,"armyAggr":0.192,"armyWar":0.356,"mobilise":2.0255,"garrisonCap":1.2466,"garrisonBase":0.739,"garrisonCaution":0.1445,"threatRest":0.0456,"reinforceFear":0.3865,"allyHelp":0.4457,"techBias":1.8937,"techAppetite":32.5693,"devHorizon":42.8414,"devGrowth":4.6948,"devWarCut":1.1786,"devTurnSlope":18.9329,"devPerTurn":2,"devArmyGuard":0.6399,"devArmyReserve":6.3935,"warPrize":1.0579,"jointAttack":1.0124,"retake":1.2648,"raid":3.0354,"revenge":6.6015,"revengeTurns":3,"counterOdds":0.0097,"counterGarrison":0.1384,"stageWar":5.4679,"stageDefence":2.9454,"focusStick":1.903,"warFocus":1.9271,"evalLand":10.1669,"evalArmy":1.6869,"evalEnemy":1.7465,"leaderOdds":0.7059,"leaderSafe":0.4457,"leaderFlee":0.2982},
  french: {"aiRetreatOdds":0.7295,"attackOdds":0.8876,"attackAggr":0.3389,"commit":0.9592,"warRatio":1.6527,"warAggr":0.6105,"warEagerness":0.1464,"warGain":0.0393,"warAllies":0.3857,"warBusy":0.1708,"rebelPenalty":0.5975,"firstWarTurn":16,"friendGuard":8.5063,"oneFront":1,"peaceChance":0.2314,"peaceChanceFront":0.8594,"staleTurns":5,"allianceChance":0.4909,"armyShare":0.4079,"armyBase":0.4985,"armyAggr":0.192,"armyWar":0.356,"mobilise":2.0255,"garrisonCap":1.2466,"garrisonBase":0.739,"garrisonCaution":0.1445,"threatRest":0.0456,"reinforceFear":0.3865,"allyHelp":0.4457,"techBias":1.8937,"techAppetite":32.5693,"devHorizon":42.8414,"devGrowth":4.6948,"devWarCut":1.1786,"devTurnSlope":18.9329,"devPerTurn":2,"devArmyGuard":0.6399,"devArmyReserve":6.3935,"warPrize":1.0579,"jointAttack":1.0124,"retake":1.2648,"raid":3.0354,"revenge":6.6015,"revengeTurns":3,"counterOdds":0.0097,"counterGarrison":0.1384,"stageWar":5.4679,"stageDefence":2.9454,"focusStick":1.903,"warFocus":1.9271,"evalLand":10.1669,"evalArmy":1.6869,"evalEnemy":1.7465,"leaderOdds":0.7059,"leaderSafe":0.4457,"leaderFlee":0.2982},
  hre: {"aiRetreatOdds":0.7295,"attackOdds":0.8876,"attackAggr":0.3389,"commit":0.9592,"warRatio":1.6527,"warAggr":0.6105,"warEagerness":0.1464,"warGain":0.0393,"warAllies":0.3857,"warBusy":0.1708,"rebelPenalty":0.5975,"firstWarTurn":16,"friendGuard":8.5063,"oneFront":1,"peaceChance":0.2314,"peaceChanceFront":0.8594,"staleTurns":5,"allianceChance":0.4909,"armyShare":0.4079,"armyBase":0.4985,"armyAggr":0.192,"armyWar":0.356,"mobilise":2.0255,"garrisonCap":1.2466,"garrisonBase":0.739,"garrisonCaution":0.1445,"threatRest":0.0456,"reinforceFear":0.3865,"allyHelp":0.4457,"techBias":1.8937,"techAppetite":32.5693,"devHorizon":42.8414,"devGrowth":4.6948,"devWarCut":1.1786,"devTurnSlope":18.9329,"devPerTurn":2,"devArmyGuard":0.6399,"devArmyReserve":6.3935,"warPrize":1.0579,"jointAttack":1.0124,"retake":1.2648,"raid":3.0354,"revenge":6.6015,"revengeTurns":3,"counterOdds":0.0097,"counterGarrison":0.1384,"stageWar":5.4679,"stageDefence":2.9454,"focusStick":1.903,"warFocus":1.9271,"evalLand":10.1669,"evalArmy":1.6869,"evalEnemy":1.7465,"leaderOdds":0.7059,"leaderSafe":0.4457,"leaderFlee":0.2982},
  italians: {"aiRetreatOdds":0.7295,"attackOdds":0.8876,"attackAggr":0.3389,"commit":0.9592,"warRatio":1.6527,"warAggr":0.6105,"warEagerness":0.1464,"warGain":0.0393,"warAllies":0.3857,"warBusy":0.1708,"rebelPenalty":0.5975,"firstWarTurn":16,"friendGuard":8.5063,"oneFront":1,"peaceChance":0.2314,"peaceChanceFront":0.8594,"staleTurns":5,"allianceChance":0.4909,"armyShare":0.4079,"armyBase":0.4985,"armyAggr":0.192,"armyWar":0.356,"mobilise":2.0255,"garrisonCap":1.2466,"garrisonBase":0.739,"garrisonCaution":0.1445,"threatRest":0.0456,"reinforceFear":0.3865,"allyHelp":0.4457,"techBias":1.8937,"techAppetite":32.5693,"devHorizon":42.8414,"devGrowth":4.6948,"devWarCut":1.1786,"devTurnSlope":18.9329,"devPerTurn":2,"devArmyGuard":0.6399,"devArmyReserve":6.3935,"warPrize":1.0579,"jointAttack":1.0124,"retake":1.2648,"raid":3.0354,"revenge":6.6015,"revengeTurns":3,"counterOdds":0.0097,"counterGarrison":0.1384,"stageWar":5.4679,"stageDefence":2.9454,"focusStick":1.903,"warFocus":1.9271,"evalLand":10.1669,"evalArmy":1.6869,"evalEnemy":1.7465,"leaderOdds":0.7059,"leaderSafe":0.4457,"leaderFlee":0.2982},
  spanish: {"aiRetreatOdds":0.7295,"attackOdds":0.8876,"attackAggr":0.3389,"commit":0.9592,"warRatio":1.6527,"warAggr":0.6105,"warEagerness":0.1464,"warGain":0.0393,"warAllies":0.3857,"warBusy":0.1708,"rebelPenalty":0.5975,"firstWarTurn":16,"friendGuard":8.5063,"oneFront":1,"peaceChance":0.2314,"peaceChanceFront":0.8594,"staleTurns":5,"allianceChance":0.4909,"armyShare":0.4079,"armyBase":0.4985,"armyAggr":0.192,"armyWar":0.356,"mobilise":2.0255,"garrisonCap":1.2466,"garrisonBase":0.739,"garrisonCaution":0.1445,"threatRest":0.0456,"reinforceFear":0.3865,"allyHelp":0.4457,"techBias":1.8937,"techAppetite":32.5693,"devHorizon":42.8414,"devGrowth":4.6948,"devWarCut":1.1786,"devTurnSlope":18.9329,"devPerTurn":2,"devArmyGuard":0.6399,"devArmyReserve":6.3935,"warPrize":1.0579,"jointAttack":1.0124,"retake":1.2648,"raid":3.0354,"revenge":6.6015,"revengeTurns":3,"counterOdds":0.0097,"counterGarrison":0.1384,"stageWar":5.4679,"stageDefence":2.9454,"focusStick":1.903,"warFocus":1.9271,"evalLand":10.1669,"evalArmy":1.6869,"evalEnemy":1.7465,"leaderOdds":0.7059,"leaderSafe":0.4457,"leaderFlee":0.2982},
  danes: {"aiRetreatOdds":0.7295,"attackOdds":0.8876,"attackAggr":0.3389,"commit":0.9592,"warRatio":1.6527,"warAggr":0.6105,"warEagerness":0.1464,"warGain":0.0393,"warAllies":0.3857,"warBusy":0.1708,"rebelPenalty":0.5975,"firstWarTurn":16,"friendGuard":8.5063,"oneFront":1,"peaceChance":0.2314,"peaceChanceFront":0.8594,"staleTurns":5,"allianceChance":0.4909,"armyShare":0.4079,"armyBase":0.4985,"armyAggr":0.192,"armyWar":0.356,"mobilise":2.0255,"garrisonCap":1.2466,"garrisonBase":0.739,"garrisonCaution":0.1445,"threatRest":0.0456,"reinforceFear":0.3865,"allyHelp":0.4457,"techBias":1.8937,"techAppetite":32.5693,"devHorizon":42.8414,"devGrowth":4.6948,"devWarCut":1.1786,"devTurnSlope":18.9329,"devPerTurn":2,"devArmyGuard":0.6399,"devArmyReserve":6.3935,"warPrize":1.0579,"jointAttack":1.0124,"retake":1.2648,"raid":3.0354,"revenge":6.6015,"revengeTurns":3,"counterOdds":0.0097,"counterGarrison":0.1384,"stageWar":5.4679,"stageDefence":2.9454,"focusStick":1.903,"warFocus":1.9271,"evalLand":10.1669,"evalArmy":1.6869,"evalEnemy":1.7465,"leaderOdds":0.7059,"leaderSafe":0.4457,"leaderFlee":0.2982},
  polish: {"aiRetreatOdds":0.7295,"attackOdds":0.8876,"attackAggr":0.3389,"commit":0.9592,"warRatio":1.6527,"warAggr":0.6105,"warEagerness":0.1464,"warGain":0.0393,"warAllies":0.3857,"warBusy":0.1708,"rebelPenalty":0.5975,"firstWarTurn":16,"friendGuard":8.5063,"oneFront":1,"peaceChance":0.2314,"peaceChanceFront":0.8594,"staleTurns":5,"allianceChance":0.4909,"armyShare":0.4079,"armyBase":0.4985,"armyAggr":0.192,"armyWar":0.356,"mobilise":2.0255,"garrisonCap":1.2466,"garrisonBase":0.739,"garrisonCaution":0.1445,"threatRest":0.0456,"reinforceFear":0.3865,"allyHelp":0.4457,"techBias":1.8937,"techAppetite":32.5693,"devHorizon":42.8414,"devGrowth":4.6948,"devWarCut":1.1786,"devTurnSlope":18.9329,"devPerTurn":2,"devArmyGuard":0.6399,"devArmyReserve":6.3935,"warPrize":1.0579,"jointAttack":1.0124,"retake":1.2648,"raid":3.0354,"revenge":6.6015,"revengeTurns":3,"counterOdds":0.0097,"counterGarrison":0.1384,"stageWar":5.4679,"stageDefence":2.9454,"focusStick":1.903,"warFocus":1.9271,"evalLand":10.1669,"evalArmy":1.6869,"evalEnemy":1.7465,"leaderOdds":0.7059,"leaderSafe":0.4457,"leaderFlee":0.2982},
  byzantines: {"aiRetreatOdds":0.7295,"attackOdds":0.8876,"attackAggr":0.3389,"commit":0.9592,"warRatio":1.6527,"warAggr":0.6105,"warEagerness":0.1464,"warGain":0.0393,"warAllies":0.3857,"warBusy":0.1708,"rebelPenalty":0.5975,"firstWarTurn":16,"friendGuard":8.5063,"oneFront":1,"peaceChance":0.2314,"peaceChanceFront":0.8594,"staleTurns":5,"allianceChance":0.4909,"armyShare":0.4079,"armyBase":0.4985,"armyAggr":0.192,"armyWar":0.356,"mobilise":2.0255,"garrisonCap":1.2466,"garrisonBase":0.739,"garrisonCaution":0.1445,"threatRest":0.0456,"reinforceFear":0.3865,"allyHelp":0.4457,"techBias":1.8937,"techAppetite":32.5693,"devHorizon":42.8414,"devGrowth":4.6948,"devWarCut":1.1786,"devTurnSlope":18.9329,"devPerTurn":2,"devArmyGuard":0.6399,"devArmyReserve":6.3935,"warPrize":1.0579,"jointAttack":1.0124,"retake":1.2648,"raid":3.0354,"revenge":6.6015,"revengeTurns":3,"counterOdds":0.0097,"counterGarrison":0.1384,"stageWar":5.4679,"stageDefence":2.9454,"focusStick":1.903,"warFocus":1.9271,"evalLand":10.1669,"evalArmy":1.6869,"evalEnemy":1.7465,"leaderOdds":0.7059,"leaderSafe":0.4457,"leaderFlee":0.2982},
  turks: {"aiRetreatOdds":0.7295,"attackOdds":0.8876,"attackAggr":0.3389,"commit":0.9592,"warRatio":1.6527,"warAggr":0.6105,"warEagerness":0.1464,"warGain":0.0393,"warAllies":0.3857,"warBusy":0.1708,"rebelPenalty":0.5975,"firstWarTurn":16,"friendGuard":8.5063,"oneFront":1,"peaceChance":0.2314,"peaceChanceFront":0.8594,"staleTurns":5,"allianceChance":0.4909,"armyShare":0.4079,"armyBase":0.4985,"armyAggr":0.192,"armyWar":0.356,"mobilise":2.0255,"garrisonCap":1.2466,"garrisonBase":0.739,"garrisonCaution":0.1445,"threatRest":0.0456,"reinforceFear":0.3865,"allyHelp":0.4457,"techBias":1.8937,"techAppetite":32.5693,"devHorizon":42.8414,"devGrowth":4.6948,"devWarCut":1.1786,"devTurnSlope":18.9329,"devPerTurn":2,"devArmyGuard":0.6399,"devArmyReserve":6.3935,"warPrize":1.0579,"jointAttack":1.0124,"retake":1.2648,"raid":3.0354,"revenge":6.6015,"revengeTurns":3,"counterOdds":0.0097,"counterGarrison":0.1384,"stageWar":5.4679,"stageDefence":2.9454,"focusStick":1.903,"warFocus":1.9271,"evalLand":10.1669,"evalArmy":1.6869,"evalEnemy":1.7465,"leaderOdds":0.7059,"leaderSafe":0.4457,"leaderFlee":0.2982},
  egyptians: {"aiRetreatOdds":0.7295,"attackOdds":0.8876,"attackAggr":0.3389,"commit":0.9592,"warRatio":1.6527,"warAggr":0.6105,"warEagerness":0.1464,"warGain":0.0393,"warAllies":0.3857,"warBusy":0.1708,"rebelPenalty":0.5975,"firstWarTurn":16,"friendGuard":8.5063,"oneFront":1,"peaceChance":0.2314,"peaceChanceFront":0.8594,"staleTurns":5,"allianceChance":0.4909,"armyShare":0.4079,"armyBase":0.4985,"armyAggr":0.192,"armyWar":0.356,"mobilise":2.0255,"garrisonCap":1.2466,"garrisonBase":0.739,"garrisonCaution":0.1445,"threatRest":0.0456,"reinforceFear":0.3865,"allyHelp":0.4457,"techBias":1.8937,"techAppetite":32.5693,"devHorizon":42.8414,"devGrowth":4.6948,"devWarCut":1.1786,"devTurnSlope":18.9329,"devPerTurn":2,"devArmyGuard":0.6399,"devArmyReserve":6.3935,"warPrize":1.0579,"jointAttack":1.0124,"retake":1.2648,"raid":3.0354,"revenge":6.6015,"revengeTurns":3,"counterOdds":0.0097,"counterGarrison":0.1384,"stageWar":5.4679,"stageDefence":2.9454,"focusStick":1.903,"warFocus":1.9271,"evalLand":10.1669,"evalArmy":1.6869,"evalEnemy":1.7465,"leaderOdds":0.7059,"leaderSafe":0.4457,"leaderFlee":0.2982},
  almohads: {"aiRetreatOdds":0.7295,"attackOdds":0.8876,"attackAggr":0.3389,"commit":0.9592,"warRatio":1.6527,"warAggr":0.6105,"warEagerness":0.1464,"warGain":0.0393,"warAllies":0.3857,"warBusy":0.1708,"rebelPenalty":0.5975,"firstWarTurn":16,"friendGuard":8.5063,"oneFront":1,"peaceChance":0.2314,"peaceChanceFront":0.8594,"staleTurns":5,"allianceChance":0.4909,"armyShare":0.4079,"armyBase":0.4985,"armyAggr":0.192,"armyWar":0.356,"mobilise":2.0255,"garrisonCap":1.2466,"garrisonBase":0.739,"garrisonCaution":0.1445,"threatRest":0.0456,"reinforceFear":0.3865,"allyHelp":0.4457,"techBias":1.8937,"techAppetite":32.5693,"devHorizon":42.8414,"devGrowth":4.6948,"devWarCut":1.1786,"devTurnSlope":18.9329,"devPerTurn":2,"devArmyGuard":0.6399,"devArmyReserve":6.3935,"warPrize":1.0579,"jointAttack":1.0124,"retake":1.2648,"raid":3.0354,"revenge":6.6015,"revengeTurns":3,"counterOdds":0.0097,"counterGarrison":0.1384,"stageWar":5.4679,"stageDefence":2.9454,"focusStick":1.903,"warFocus":1.9271,"evalLand":10.1669,"evalArmy":1.6869,"evalEnemy":1.7465,"leaderOdds":0.7059,"leaderSafe":0.4457,"leaderFlee":0.2982}
}/*END*/;
// Play styles for the computer courts. Feudal is the classic play (no brain: the BRAIN defaults). Cunning is each court's
// trained brain. The others are hand-made changes to the defaults. Varied deals a style to every court at the start.
// Charlemagne, dealt only in Varied, is the classic play with the Version 24 upgrades (see aiv).
// Vigilant (Version 30, not dealt in Varied) is Cunning retrained against a fast-growing player (train/snow.js run snow1),
// with the switches of STYLE_AIV on.
export const STYLES = {
  feudal: null,
  charlemagne: null,
  cunning: {},
  vigilant: {"garrisonBase":0.589,"garrisonCaution":0.0501,"garrisonCap":1.0267,"armyShare":0.3281,"armyBase":0.601,"armyWar":0.1977,"mobilise":1.4483,"attackOdds":0.9139,"commit":0.8429,"warRatio":1.7345,"warEagerness":0.1653,"peaceChance":0.667,"allianceChance":0.4932,"allyHelp":0.5665,"jointAttack":1.6875,"raid":2.4506,"retake":1.7487,"counterOdds":0.1239,"warFocus":1.9489,"leaderOdds":0.5,"leaderSafe":0.9,"leaderFlee":0.6,"devHorizon":47.6481},
  // The rest build on the trained economy and change how the court makes war.
  turtle: { warEagerness: 0.01, warRatio: 2.5, friendGuard: -30, firstWarTurn: 25, peaceChance: 0.8, peaceChanceFront: 0.95,
    garrisonBase: 1.05, garrisonCaution: 0.8, armyBase: 0.5, attackOdds: 0.82, retake: 4, revenge: 3, devHorizon: 32 },
  napoleon: { warEagerness: 0.6, warRatio: 1.6, warAggr: 0.5, warGain: 0.8, oneFront: 0, firstWarTurn: 3, friendGuard: 40, staleTurns: 6,
    peaceChance: 0.5, rebelPenalty: 0.2, armyBase: 0.55, armyAggr: 0.2, armyWar: 0.3, mobilise: 1.6,
    warPrize: 1.6, raid: 3, warFocus: 2, devHorizon: 24 },
  frederick: { techFirst: 1, techBias: 3, techAppetite: 8, armyShare: 0.85, armyBase: 0.65, armyAggr: 0.3, armyWar: 0.3, garrisonBase: 0.9,
    garrisonCap: 1.5, warRatio: 1.35, warEagerness: 0.15, aiRetreatOdds: 0.8, devHorizon: 24 },
  machiavelli: { allianceChance: 0.9, friendGuard: 60, warBusy: 0.8, warAllies: 0.8, jointAttack: 1.8, allyHelp: 0.45, warEagerness: 0.25,
    warRatio: 1.3, staleTurns: 6, peaceChanceFront: 0.95, raid: 3, armyBase: 0.5 }
};
export const STYLE_IDS = ['charlemagne', 'cunning', 'turtle', 'napoleon', 'frederick', 'machiavelli'], GAME_STYLES = ['feudal', 'cunning', 'varied', 'vigilant'];
export const BRAINS = {};
export function brainFor(style, f) {
  var key = style + ':' + f;
  if (!(key in BRAINS)) {
    var src = STYLES[style];
    if (!src) BRAINS[key] = null;
    else { var b = { spendIdle: 1 }, k; for (k in TRAINED[f]) b[k] = TRAINED[f][k]; for (k in src) b[k] = src[k]; BRAINS[key] = b; }
  }
  return BRAINS[key];
}
// Varied: every style goes to one court before any style goes to a second, so all are in play and none more than twice.
export function dealStyles(G) {
  var r = (G.seed | 0) ^ 0x5bd1e995;
  function rnd() { r = r + 0x6D2B79F5 | 0; var t = Math.imul(r ^ r >>> 15, 1 | r); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), x = a[i]; a[i] = a[j]; a[j] = x; } return a; }
  var deck = shuffle(STYLE_IDS).concat(shuffle(STYLE_IDS)), courts = shuffle(G.order.filter(function (f) { return f !== G.player; }));
  courts.forEach(function (f, k) { G.factions[f].style = deck[k]; });
}
export function attachBrains(G) {
  G.order.forEach(function (f) {
    var F = G.factions[f];
    if (f === G.player) { F.style = null; delete F.brain; return; }
    if (G.style !== 'varied' || !F.style) F.style = G.style === 'varied' ? 'charlemagne' : G.style || 'feudal';
    if (G.style === 'varied' && F.style === 'feudal') F.style = 'charlemagne';   // Varied saves from before Version 25
    var b = brainFor(F.style, f);
    if (b) F.brain = b; else delete F.brain;
  });
}
// The computer's upgrades of Version 24, for every court with a style other than Feudal (so Charlemagne too, from Version 25):
//   strike  a war is planned in peace: the army masses on the border and the first attack declares it
//   opp     a neighbour's thinly held border land counts towards choosing that war
//   guard2  garrisons sized by the province's worth; men next door move in when a province is threatened
//   mass    attacks sized by the men needed, so the main army stays together
//   cardv2  cards for the whole army valued by its size; a holy war or manned walls by whether there is a war
export const SMART = {"strike":1,"opp":1,"guard2":1,"mass":1,"cardv2":1};
// Upgrades for one style only. Vigilant: rise (fears Europe's top earner from CFG.riseLow), nbr (fears a fast-growing
// neighbour), hunt (goes after enemy leaders), loc (fears a neighbour that dominates its own region; Version 37).
export const STYLE_AIV = { vigilant: {"rise":1,"hunt":1,"nbr":1,"loc":1} };
// AI upgrades under test: on for every court with CFG['ai_' + k], or for one court with F.aiv[k] (aitest/).
export function aiv(G, f, k) { var F = G.factions[f]; if (SMART[k] && F && F.style && F.style !== 'feudal' && !CFG.ai_classic) return true; if (F && F.style && STYLE_AIV[F.style] && STYLE_AIV[F.style][k] && !CFG.ai_classic) return true; return !!(CFG['ai_' + k] || (F && F.aiv && F.aiv[k])); }
export function gene(G, f, k) { var b = G.factions[f] && G.factions[f].brain; return b && b[k] != null ? b[k] : (k in BRAIN ? BRAIN[k] : CFG[k]); }
