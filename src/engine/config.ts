// Rules constants: every tunable number of the game.
import type { Difficulty, FactionId } from './types.ts';

// biome-ignore format: aligned table
const DEFAULTS = {
  upkeep: 0.25,         // gold per man per turn
  manCost: 4,           // gold per man at quality 0
  manTechCost: 1.5,     // extra gold per man per quality level
  // Troops come in kinds (see UNITS). Each kind has its own price and upkeep and fights some kinds better than others.
  qualityPrice: 0.375,  // a kind's price grows by this share of its base price per quality level (spearmen: 4 + 1.5 x quality)
  upkeepByKind: 1,      // 1: each kind pays its own upkeep rate; 0: every man pays CFG.upkeep
  cohesionFloor: 0.75,  // an army of the flimsiest troops fights at this share of its strength; steady troops at full
  retreatHorse: 0.35,   // on the retreat, a horseman takes this share of a foot soldier's losses
  rebelLevy: 2.5,       // rebel garrisons are this many times the old count of men, since peasants are weak
  rebelMaa: 0.12,       // plus this share again in men-at-arms, about 30% more strength
  // Every court has one leader, who fights as a band of knights and drives the men around him on.
  leaderKnights: 3,     // a leader fights as this many knights
  leaderBoost: 0.3,     // every other man in an army he leads into the attack fights this share harder
  leaderDefBoost: 0.15, // the same for a garrison he holds
  leaderFlee: 0.15,     // a garrison holding its court's leader falls back when the attackers' chance is at least this
  levelMax: 5,          // province economy levels
  techMax: 5,           // unit quality levels
  qualityBonus: 0.35,   // strength per quality level when qualityStep is 0 (additive ladder)
  qualityStep: 1.35,    // each quality level multiplies a man’s strength by this (0 = flat steps of qualityBonus)
  techPow: 1.5,         // how steeply the price of each quality level climbs
  defenceBonus: 1.2,    // defenders fight from walls
  battlePower: 2.2,     // how sharply bigger armies win
  winnerLoss: 0.55,     // scales the winner's casualties
  retreatToll: 0.5,     // a garrison that falls back loses this share of what losing the battle would cost it (with loserKeep 0: x the attackers' chance)
  loserKeep: 0.8,       // the loser of a battle loses 1 - loserKeep x its own chance of winning (0: every man); the survivors fall back
  leaderFall: 0.5,      // a leader whose army loses falls this share as often as (1 - its chance of winning)
  // Developing a province costs improveFlat + wealth x (improveBase + improvePerLevel x level):
  // richer land repays a little faster, and each step takes longer to repay than the last.
  improveFlat: 8,
  improveBase: 3,
  improvePerLevel: 2,
  techBase: 45,
  growthWindow: 8,      // turns over which expansion is measured
  truceTurns: 15,
  peaceAfter: 4,        // turns of war before peace may be sought
  autoRetreat: 0.9,     // a player's garrison left to fall back by itself does so when the attackers' chance is at least this
  maxAllies: 3,
  // Brakes on runaway empires (the experiments behind them are in old-ai/stages.js, in git history).
  // Large realms are taxed on the wealth of the land they hold, never on what development adds to it,
  // so conquest is braked and building up a province pays in full (less the realm's tax share).
  tax: 0.006,           // share of all income lost per point of land wealth beyond taxFree (and on Hard)
  taxLow: 0.0045,       // the same rate on Easy and Medium
  taxVeryHard: 0.008,   // and on Very Hard and above
  taxFree: 50,
  sprawl: 0,            // the old brake, by province count: income lost per province beyond sprawlFree...
  sprawl2: 0,           // ...plus this times the square of the provinces beyond it
  sprawlFree: 10,
  // A hoard is an army that costs no upkeep and nobody can see, so it leaks.
  hoardFree: 500,       // gold the treasury keeps safely: enough for the dearest purchase in the game
  hoardTax: 0.2,        // share of the gold beyond that lost each turn
  recruitDelay: 1,      // new recruits cannot march until the next turn
  unrestTurns: 6,       // newly taken provinces pay reduced income for this long...
  unrestStart: 0.5,     // ...starting at this share of their income...
  unrestRamp: 0,        // ...and, if 1, climbing steadily back to full as the turns pass
  // Early victory, judged on income.
  victoryShare: 0.4,    // share of the whole map's income
  victoryRatio: 1.5,    // times the income of the next biggest earner
  // Extremely Hard and above: every computer court collects this much gold on top of its income. It is gold only:
  // income shares, the victory lines and the balance of power all read the income without it.
  courtBonus: 0.15,
  courtBonusOutrageous: 0.3,   // the same on Outrageous
  courtBonusAbsurd: 0.5,       // and on Absurd
  // The leading power, shown on the chart: the alarm is gradual, nothing below balanceLow, rising steadily to
  // full at balanceHigh.
  balanceLow: 0.20,     // share of the map's income at which the courts start to worry...
  balanceHigh: 0.30,    // ...and at which they are fully united
  balanceShare: 0.25,   // the midpoint, where the leader is called the hegemon
  balanceRatio: 1,      // none of it applies unless the leader earns this many times the next power (1: the top earner, however close; 1.2 until Version 33)
  // Fortune cards (see the cards section below).
  cardOffer: 3,         // cards offered at the start, one picked
  cardGold: 40,         // the gold card
  cardGarrison: 10,     // men in the garrison card, in the court's balanced mix
  cardTroopGold: 50,    // gold's worth of one kind in the troops card
  cardBoost: 0.25,      // a boosted kind fights this share harder, in attack and defence
  cardRebels: 1,        // 1: beating rebels earns cards too
  cardCharter: 20,      // royal charter: this much more land free of tax
  cardGuild: 0.25,      // armourers' guild: one kind costs this share less
  cardGuard: 0.25, guardFull: 1,      // royal bodyguard: this share of the leader's falls become escapes
  cardPilgrim: 8, cardPilgrimTurns: 20,   // pilgrim road: gold a turn, for this many turns
  cardMerc: 2, cardMercTurns: 10,         // mercenary company: men a turn at the leader, for this many turns
  cardTithe: 3,                           // church tithes: gold a turn while held
  cardPlague: 0.25,                        // plague: share of an enemy garrison that dies
  cardHarvest: 0.5, cardHarvestTurns: 5,  // bountiful harvest: this share of income again, for this many turns
  cardFortify: 0.3, cardFortifyTurns: 6,  // hold the walls: garrisons defend this share harder, for this many turns
  cardCrusade: 0.2, cardCrusadeTurns: 6,  // holy war: armies attack this share harder, for this many turns
  cardMasons: 0.15,                       // master masons: garrisons defend this share harder while held
  cardDrill: 0.1,                         // drill sergeants: armies attack this share harder while held
  handMax: 5,                             // cards a court can hold at once
  cardSkipGold: 10,                       // gold for turning a choice of cards down
  cardLevelMax: 3,                        // a card taken again merges into the one held, up to this level
  cardScaleIncome: 30,                    // cards of gold and men grow with income beyond this
  // Events (see the events section).
  eventFirst: 25, eventGap: 30,           // the first event comes between turns 25 and 55
  eventMin: 25, eventMax: 55,             // each later one this many turns after the last
  eventWarn: 2,                           // announced this many turns ahead
  southLat: 45,                           // provinces south of this latitude are southern Europe
  harvestCut: 0.5, harvestTurns: 5,      // failed harvest: income lost, for this many turns
  harvestLoss: 0.1,                       // and this share of each garrison lost each of those turns
  unrestMin: 4,                           // general unrest spares realms smaller than this
  unrestPer: 6,                           // and takes one province for every this many a realm holds
  plagueTurns: 3, plagueToll: 0.2, plagueCut: 0.5,       // plague: an infected garrison loses this share a turn, for this many turns
  plagueSpread: 10, plagueChance: 1,      // it spreads for this many turns, to each neighbour with troops at this chance
  plagueCap: 20,                          // and reaches this many provinces at most
  schismTurns: 10,                        // papal schism: how long it lasts
  schismWars: 3, schismWarChance: 0.5,    // at most this many wars over it, each pair of rival neighbours at this chance
  raidTurns: 5,                           // vikings and pirates: one landing a turn for this many turns
  raidBase: 8, raidCap: 60,               // raiders: at least this many men, at most this many
  raidMin: 1, raidMax: 1.6,           // their strength against the garrison's
  raidLoot: 20,                           // gold carried off from a province taken: this plus 4 x its wealth
  cardOdds: <Record<string, number>>{ common: 0.55, uncommon: 0.3, rare: 0.1, legendary: 0.05 }   // how often each rarity is drawn
};

/**
 * The live rules. Tools and tests override entries by name (`CFG.upkeep = 0.3`).
 */
export const CFG: typeof DEFAULTS & Record<string, number | boolean | Record<string, number>> = DEFAULTS;

/** The levels of the original game, easiest first. They change the rules (tax, the computer courts' gold, and on
 *  Easy no balance of power) and how the classic courts play. A game with none has the rules of Hard. */
export const DIFFS: Difficulty[] = ['easy', 'medium', 'hard', 'veryhard', 'extreme', 'outrageous', 'absurd'];
export const COURT_BONUS: Partial<Record<Difficulty, 'courtBonus' | 'courtBonusOutrageous' | 'courtBonusAbsurd'>> = {
  extreme: 'courtBonus',
  outrageous: 'courtBonusOutrageous',
  absurd: 'courtBonusAbsurd',
};
export const REBELS: FactionId = 'rebels';
