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
  leaderOdds: 0.7,      // the computer sends its leader only into attacks at least this likely to win (bold, to win fortune cards)
  leaderFlee: 0.15,      // and falls back from a province he holds when the attackers' chance is at least this
  leaderSafe: 0.1,      // and moves him out of a province where he looks this likely to be caught
  levelMax: 5,          // province economy levels
  techMax: 5,           // unit quality levels
  qualityBonus: 0.35,   // strength per quality level when qualityStep is 0 (additive ladder)
  qualityStep: 1.35,    // each quality level multiplies a man’s strength by this (0 = flat steps of qualityBonus)
  techPow: 1.5,         // how steeply the price of each quality level climbs
  techAppetite: 20,     // the computer wants one more quality level per this much income
  defenceBonus: 1.2,    // defenders fight from walls
  battlePower: 2.2,     // how sharply bigger armies win
  winnerLoss: 0.55,     // scales the winner's casualties
  retreatToll: 0.5,     // a garrison that falls back loses this share of what losing the battle would cost it (with loserKeep 0: x the attackers' chance)
  loserKeep: 0.8,       // the loser of a battle loses 1 - loserKeep x its own chance of winning (0: every man); the survivors fall back
  leaderFall: 0.5,      // a leader whose army loses falls this share as often as (1 - its chance of winning)
  aiRetreatOdds: 0.9,   // the computer falls back when the attackers' chance is at least this
  // Developing a province costs improveFlat + wealth x (improveBase + improvePerLevel x level):
  // richer land repays a little faster, and each step takes longer to repay than the last.
  improveFlat: 8,
  improveBase: 3,
  improvePerLevel: 2,
  devHorizon: 16,       // the computer develops where the payback is within this many turns plus 10 x growth
  techBase: 45,
  growthWindow: 8,      // turns over which expansion is measured
  truceTurns: 15,
  maxAllies: 3,
  proposalGap: 5,       // a court asks the player for peace or an alliance at most once in this many turns
  // Brakes on runaway empires (see old-ai/stages.js for the experiments behind them).
  // Large realms are taxed on the wealth of the land they hold, never on what development adds to it,
  // so conquest is braked and building up a province pays in full (less the realm's tax share).
  tax: 0.0045,          // share of all income lost per point of land wealth beyond taxFree (Easy and Medium)
  taxHard: 0.006,       // the same rate on Hard
  taxVeryHard: 0.008,   // and on Very Hard and Extremely Hard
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
  oathTurns: 20,
  lookahead: true,      // computer players test their plans two turns ahead
  lookaheadSamples: 3,        // how long breaking a truce or alliance stays in memory
  // Computer aggression.
  attackOdds: 0.70,     // win chance needed to attack, minus 0.25 x aggression
  warRatio: 1.5,        // strength edge needed to start a war, minus 0.6 x aggression
  warEagerness: 0.18,
  armyShare: 0.7,       // share of income the AI will spend on upkeep
  // Early victory, judged on income.
  victoryShare: 0.4,    // share of the whole map's income
  victoryRatio: 1.5,    // times the income of the next biggest earner
  // Extremely Hard and above: every computer court collects this much gold on top of its income. It is gold only:
  // income shares, the victory lines and the balance of power all read the income without it.
  courtBonus: 0.15,
  courtBonusOutrageous: 0.3,   // the same on Outrageous
  courtBonusAbsurd: 0.5,       // and on Absurd
  // Balance of power, on Hard only (see bot.js): the courts band together against
  // whoever leads, judged by the map alone, never by who plays them.
  // The alarm is gradual: nothing below balanceLow, rising steadily to full at balanceHigh.
  // The strengths below are what the courts do at the midpoint; at full alarm they double.
  balanceLow: 0.20,     // share of the map's income at which the courts start to worry...
  balanceHigh: 0.30,    // ...and at which they are fully united
  balanceShare: 0.25,   // the midpoint, where the leader is called the hegemon
  balanceRatio: 1,      // none of it applies unless the leader earns this many times the next power (1: the top earner, however close; 1.2 until Version 33)
  balanceSour: 1,       // relations with the hegemon fall this much each turn
  balanceJoin: 0.7,     // neighbours join the war once the coalition has this share of its strength
  focusLeader: 1.4,     // hegemon provinces are worth this much more as targets
  armsBoost: 1.25,      // armies on the hegemon's border grow this much larger
  rallyOdds: 0.5,       // chance each neighbour sides with a victim of the hegemon
  // Fighting back: a power that has just lost land to an enemy (see bot.js).
  revenge: 4,           // that enemy's provinces are worth this much more as targets
  revengeTurns: 8,      // for this many turns after the loss or the declaration of war
  counterOdds: 0.25,    // and it attacks them at this much lower win chance
  counterGarrison: 0.3, // keeping only this share of the usual garrison behind
  retake: 2.5,          // its own lost provinces are worth this much more
  mobilise: 1.4,        // the army it wants grows this much, ahead of building
  // Raiding: at war, thinly held enemy provinces are worth up to 1 + raid times more.
  raid: 2,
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
  aiMenWorth: 0.7,                        // the worth upgrade values men from cards at this share of their price (they cost upkeep)
  aiEdictTurns: 25,                       // and gold a turn from an edict over this many turns
  aiIntentTurns: 8,                       // strike: a war planned in peace is given up after this many turns without an attack
  aiOpp: 0.12,                            // opp: weight of a neighbour's open border land in choosing a war
  riseLow: 0.12,                          // rise: a court starts to fear the top earner at this share of the map's income...
  riseHigh: 0.22,                         // ...and fears it fully here
  nbLow: 1.5,                             // nbr: a fast-growing neighbour with this many times our income starts to alarm us...
  nbHigh: 3,                              // ...fully at this many
  nbGrow: 4,                              // nbr: provinces gained in nbWindow turns that make a neighbour fast-growing
  nbWindow: 12,
  locLow: 0.25,                           // loc: a neighbour with this share of its own region's income starts to alarm us...
  locHigh: 0.4,                           // ...fully at this share (the region: that power and every power bordering it)
  // Balance among neighbours (Version 35): set bal 0 to turn it all off.
  bal: 1, balRatio: 1.5, balShare: 0.4, balGrow: 2, balPeace: 1, balDrift: 1, balGuard: 0.5, balRally: 0.5, balStrike: 4, balHold: 0.5,
  // Courts at peace with each other (Version 36): from Extremely Hard up, a computer court reads another computer
  // court's armies as peaceAI times as threatening as usual. Set 1 to turn it off.
  peaceAI: 0.25,
  aiEscortSafe: 0.3,                      // escort: the leader joins the army where it gathers when it is at most this likely to be caught there
  aiHunt: 0.5,                            // hunt: an enemy leader's province is worth this share of his realm, times the chance he falls
  aiPlayerMenace: 0.3,                    // guard2, from Extremely Hard: the least chance the player strikes a border province in peace
  aiGuardWorth: 0.35,                     // guard2: the garrison grows by this share for each average province of worth above the realm's mean
  aiRaidOdds: 0.85,                       // raid2: a small party goes when it would take the garrison alone at these odds
  aiCrusadeAttacks: 2,                    // the computer plays a held holy war in a turn it attacks at least this often
  aiFortifyRatio: 0.5,                    // and holds the walls when at war with a neighbour at least this strong against it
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
  schismTurns: 10, schismRel: 30,         // papal schism: how long it lasts, and how far rivals fall out
  schismWars: 3, schismWarChance: 0.5,    // at most this many wars over it, each pair of rival neighbours at this chance
  raidTurns: 5,                           // vikings and pirates: one landing a turn for this many turns
  raidBase: 8, raidCap: 60,               // raiders: at least this many men, at most this many
  raidMin: 1, raidMax: 1.6,           // their strength against the garrison's
  raidLoot: 20,                           // gold carried off from a province taken: this plus 4 x its wealth
  cardOdds: <Record<string, number>>{ common: 0.55, uncommon: 0.3, rare: 0.1, legendary: 0.05 }   // how often each rarity is drawn
};

/**
 * The live rules. Tools and tests override entries by name (`CFG.upkeep = 0.3`), and switches that
 * are off by default (`ai_<upgrade>`, `balDrift`…) are read by name too, so any key may be looked up.
 */
export const CFG: typeof DEFAULTS & Record<string, number | boolean | Record<string, number>> = DEFAULTS;

export const DIFFS: Difficulty[] = ['easy', 'medium', 'hard', 'veryhard', 'extreme', 'outrageous', 'absurd'];
export const COURT_BONUS: Partial<Record<Difficulty, string>> = {
  extreme: 'courtBonus',
  outrageous: 'courtBonusOutrageous',
  absurd: 'courtBonusAbsurd',
}; // the CFG entry each of the top levels reads
export const OLD_DIFF: Record<string, Difficulty> = { fair: 'easy', hard: 'medium', veryhard: 'hard' }; // saves without levels: 2 are from before version 40 and use the old names (their veryhard is today's hard)
export const REBELS: FactionId = 'rebels';
