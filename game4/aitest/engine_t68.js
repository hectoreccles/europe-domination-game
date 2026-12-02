// Europe - Domination: game rules, diplomacy and computer opponents.
// Pure logic with no DOM access, so it runs in the browser and headless.

var EENGINE = (function () {
  var CFG = {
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
    retreatToll: 0.5,     // a garrison that falls back loses this share of its men times the attackers' chance of winning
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
    // Brakes on runaway empires (see stages.js for the experiments behind them).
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
    victoryShare: 0.45,   // share of the whole map's income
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
    cardGuard: 0.25,      // royal bodyguard: this share of the leader's falls become escapes
    cardPilgrim: 8, cardPilgrimTurns: 20,   // pilgrim road: gold a turn, for this many turns
    cardMerc: 2, cardMercTurns: 10,         // mercenary company: men a turn at the leader, for this many turns
    cardTithe: 3,                           // church tithes: gold a turn while held
    cardPlague: 0.3,                        // plague: share of an enemy garrison that dies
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
    kStay: 0, kGuard: 0, kNear: 0, kCall: 0, cCard: 0, cLead: 0, cFinish: 0, cHold: 0, cPrey: 0, cPreyR: 1, cPreyP: 0.5, cGang: 0, campOdds: 0.9, campNear: 1, campSafe: 0.6, campFlee: 0.9, campRatio: 1.3, campWarP: 0.35, campMen: 0, campHold: 1, kingWall: 0, stabP: 0, stabOpen: 3, refocusA: 0, joinChance: 0.35, grabP: 0, grabOpen: 4, grabMax: 3, grabTop: 0,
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
    harvestCut: 0.35, harvestTurns: 5,      // failed harvest: income lost, for this many turns
    harvestLoss: 0.04,                      // and this share of each garrison lost each of those turns
    unrestMin: 4,                           // general unrest spares realms smaller than this
    plagueTurns: 3, plagueToll: 0.18,       // plague: an infected garrison loses this share a turn, for this many turns
    plagueSpread: 6, plagueChance: 0.4,     // it spreads for this many turns, to each neighbour with troops at this chance
    plagueCap: 12,                          // and reaches this many provinces at most
    schismTurns: 10, schismRel: 30,         // papal schism: how long it lasts, and how far rivals fall out
    schismWars: 3, schismWarChance: 0.5,    // at most this many wars over it, each pair of rival neighbours at this chance
    raidTurns: 3,                           // vikings and pirates: one landing a turn for this many turns
    raidBase: 8, raidCap: 60,               // raiders: at least this many men, at most this many
    raidMin: 0.85, raidMax: 1.35,           // their strength against the garrison's
    raidLoot: 10,                           // gold carried off from a province taken: this plus 4 x its wealth
    cardOdds: { common: 0.6, uncommon: 0.25, rare: 0.1, legendary: 0.05 }   // how often each rarity is drawn
  };

  // The computer's brain: the weights behind its decisions that are not rules of the game. A court with a
  // `brain` of its own (see train/) reads its weights from there; every other court uses these, or the CFG
  // setting of the same name.
  var BRAIN = {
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
  var TRAINED = /*TRAINED*/{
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
  var STYLES = {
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
  var STYLE_IDS = ['charlemagne', 'cunning', 'turtle', 'napoleon', 'frederick', 'machiavelli'], GAME_STYLES = ['feudal', 'cunning', 'varied', 'vigilant'];
  var BRAINS = {};
  function brainFor(style, f) {
    var key = style + ':' + f;
    if (!(key in BRAINS)) {
      var src = STYLES[style];
      if (!src) BRAINS[key] = null;
      else { var b = { spendIdle: 1 }, k; for (k in TRAINED[f]) b[k] = TRAINED[f][k]; for (k in src) b[k] = src[k]; BRAINS[key] = b; }
    }
    return BRAINS[key];
  }
  // Varied: every style goes to one court before any style goes to a second, so all are in play and none more than twice.
  function dealStyles(G) {
    var r = (G.seed | 0) ^ 0x5bd1e995;
    function rnd() { r = r + 0x6D2B79F5 | 0; var t = Math.imul(r ^ r >>> 15, 1 | r); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
    function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), x = a[i]; a[i] = a[j]; a[j] = x; } return a; }
    var deck = shuffle(STYLE_IDS).concat(shuffle(STYLE_IDS)), courts = shuffle(G.order.filter(function (f) { return f !== G.player; }));
    courts.forEach(function (f, k) { G.factions[f].style = deck[k]; });
  }
  function attachBrains(G) {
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
  var SMART = {"strike":1,"opp":1,"guard2":1,"mass":1,"cardv2":1};
  // Upgrades for one style only. Vigilant: rise (fears Europe's top earner from CFG.riseLow), nbr (fears a fast-growing
  // neighbour), hunt (goes after enemy leaders), loc (fears a neighbour that dominates its own region; Version 37).
  var STYLE_AIV = { vigilant: {"rise":1,"hunt":1,"nbr":1,"loc":1} };
  // AI upgrades under test: on for every court with CFG['ai_' + k], or for one court with F.aiv[k] (aitest/).
  function aiv(G, f, k) { var F = G.factions[f]; if (SMART[k] && F && F.style && F.style !== 'feudal' && !CFG.ai_classic) return true; if (F && F.style && STYLE_AIV[F.style] && STYLE_AIV[F.style][k] && !CFG.ai_classic) return true; return !!(CFG['ai_' + k] || (F && F.aiv && F.aiv[k])); }
  function gene(G, f, k) { var b = G.factions[f] && G.factions[f].brain; return b && b[k] != null ? b[k] : (k in BRAIN ? BRAIN[k] : CFG[k]); }

  var DIFFS = ['easy', 'medium', 'hard', 'veryhard', 'extreme', 'outrageous', 'absurd'];
  var COURT_BONUS = { extreme: 'courtBonus', outrageous: 'courtBonusOutrageous', absurd: 'courtBonusAbsurd' };   // the CFG entry each of the top levels reads
  var OLD_DIFF = { fair: 'easy', hard: 'medium', veryhard: 'hard' };   // saves without levels: 2 are from before version 40 and use the old names (their veryhard is today's hard)
  var REBELS = 'rebels';

  // ---------- troops ----------
  // Every army is a tally of men by kind. att / def: the strength of one man of quality 0 when attacking or defending.
  // coh: cohesion, how well the kind holds together; poor cohesion fights a little worse and dies first.
  // cost: gold at quality 0. up: upkeep as a multiple of CFG.upkeep. horse: mounted, so it gets away more easily.
  var UNITS = {
    peas:  { name: 'Peasants',      one: 'peasant',        att: 0.5, def: 0.6, coh: 0.2, cost: 2,  up: 0.5, horse: false, blurb: 'Levies with farm tools. Cheap and weak, the first to run, and helpless against horsemen.' },
    spear: { name: 'Spearmen',      one: 'spearman',       att: 0.8, def: 1.2, coh: 0.7, cost: 4,  up: 1,   horse: false, blurb: 'Steady foot, far better holding a wall than storming one. The answer to cavalry.' },
    bow:   { name: 'Archers',       one: 'archer',         att: 0.7, def: 1.3, coh: 0.6, cost: 5,  up: 1,   horse: false, blurb: 'Deadly from walls against foot, but ridden down by cavalry and weak in the attack.' },
    maa:   { name: 'Men-at-arms',   one: 'man-at-arms',    att: 1.3, def: 1.3, coh: 0.9, cost: 7,  up: 1.5, horse: false, blurb: 'Armoured foot, as good in attack as in defence, and little troubled by arrows.' },
    lcav:  { name: 'Light cavalry', one: 'light horseman', att: 1.1, def: 0.8, coh: 0.7, cost: 6,  up: 1.5, horse: true,  blurb: 'Fast riders who run down archers and peasants, but break on a spear wall.' },
    harch: { name: 'Horse archers', one: 'horse archer',   att: 1.2, def: 0.9, coh: 0.7, cost: 7,  up: 2,   horse: true,  blurb: 'Skirmishers who wear foot down from the saddle. Wary of knights.' },
    cav:   { name: 'Knights',       one: 'knight',         att: 2.2, def: 1.4, coh: 0.9, cost: 11, up: 2.5, horse: true,  blurb: 'The hammer. They crush archers, peasants and most foot, but spearmen stop them cold.' }
  };
  var KINDS = Object.keys(UNITS);   // the kinds that can be raised
  // A court's leader: one man, never raised or paid, who fights as CFG.leaderKnights knights.
  UNITS.lead = { name: 'Leader', one: 'leader', coh: 1, cost: 0, up: 0, horse: true, leader: true, blurb: 'The ruler in person.',
    get att() { return UNITS.cav.att * CFG.leaderKnights; }, get def() { return UNITS.cav.def * CFG.leaderKnights; } };
  var ALL_KINDS = KINDS.concat(['lead']);
  // How hard each kind fights each other kind: the row fights, the column is fought. 1 is even.
  var VS = {
    peas:  { peas: 1.0, spear: 0.9, bow: 0.9, maa: 0.8, lcav: 0.6, harch: 0.6, cav: 0.5 },
    spear: { peas: 1.1, spear: 1.0, bow: 0.8, maa: 0.9, lcav: 1.5, harch: 1.3, cav: 1.5 },
    bow:   { peas: 1.4, spear: 1.2, bow: 1.0, maa: 0.7, lcav: 1.0, harch: 1.0, cav: 0.6 },
    maa:   { peas: 1.4, spear: 1.1, bow: 1.3, maa: 1.0, lcav: 0.9, harch: 0.8, cav: 0.9 },
    lcav:  { peas: 1.5, spear: 0.6, bow: 1.6, maa: 0.7, lcav: 1.0, harch: 1.2, cav: 0.7 },
    harch: { peas: 1.5, spear: 1.3, bow: 1.1, maa: 1.1, lcav: 0.9, harch: 1.0, cav: 0.8 },
    cav:   { peas: 2.0, spear: 0.6, bow: 2.0, maa: 1.0, lcav: 1.3, harch: 1.3, cav: 1.0 }
  };
  VS.lead = {}; for (var vk in VS.cav) VS.lead[vk] = VS.cav[vk];
  ALL_KINDS.forEach(function (k) { VS[k].lead = VS[k].cav; });
  VS.lead.lead = 1;
  var REBEL_MIX = { peas: 0.85, spear: 0.15 };
  var DEFAULT_MIX = { spear: 0.35, bow: 0.25, maa: 0.2, cav: 0.15, lcav: 0.05 };
  // What the computer raises to hold a province, and to take one.
  var MIX_DEFEND = { spear: 0.4, bow: 0.35, maa: 0.15, cav: 0.1 };
  var MIX_ATTACK = { maa: 0.3, cav: 0.3, spear: 0.2, lcav: 0.1, harch: 0.1 };
  // The order in which the computer sends kinds out to attack: the best attackers first, the best defenders stay.
  var ATTACKERS = ['cav', 'maa', 'harch', 'lcav', 'spear', 'bow', 'peas'];

  function total(u) { var n = 0; for (var k in u) n += u[k] || 0; return n; }
  function copyArmy(u) { var r = {}; for (var k in u) if (u[k] > 0) r[k] = u[k]; return r; }
  function addArmy(a, b) { for (var k in b) if (b[k]) a[k] = (a[k] || 0) + b[k]; return a; }
  function subArmy(a, b) { for (var k in b) if (b[k]) { a[k] = (a[k] || 0) - b[k]; if (a[k] <= 0) delete a[k]; } return a; }
  // n men spread over shares by kind, largest remainder first.
  function mixArmy(mix, n) {
    var tot = 0, r = {}, rem = [], got = 0;
    for (var k in mix) tot += mix[k];
    if (!tot || n <= 0) return r;
    KINDS.forEach(function (k) { if (!mix[k]) return; var x = n * mix[k] / tot, f = Math.floor(x); if (f) r[k] = f; got += f; rem.push([k, x - f]); });
    rem.sort(function (a, b) { return b[1] - a[1]; });
    for (var i = 0; got < n && rem.length; i = (i + 1) % rem.length) { r[rem[i][0]] = (r[rem[i][0]] || 0) + 1; got++; }
    return r;
  }
  // n men drawn from u in its own proportions.
  function drawArmy(u, n) {
    var m = total(u);
    if (n >= m) return copyArmy(u);
    if (n <= 0) return {};
    var r = {}, rem = [], got = 0;
    ALL_KINDS.forEach(function (k) { if (!u[k]) return; var x = u[k] * n / m, f = Math.floor(x); if (f) r[k] = f; got += f; rem.push([k, x - f]); });
    rem.sort(function (a, b) { return b[1] - a[1]; });
    for (var i = 0; got < n && i < rem.length; i++) { r[rem[i][0]] = (r[rem[i][0]] || 0) + 1; got++; }
    return r;
  }
  function syncMen(p) { p.men = total(p.u); }
  // "12 spearmen, 4 knights"
  function describe(u) {
    var parts = [];
    ALL_KINDS.forEach(function (k) { if (u[k] > 0) parts.push(u[k] + ' ' + (u[k] === 1 ? UNITS[k].one : UNITS[k].name.toLowerCase())); });
    return parts.join(', ');
  }
  // The three ready-made mixes a player can recruit by. Offensive is mostly knights and men-at-arms, Defensive
  // mostly spearmen and archers, each with a fifth of the faction's own taste; Balanced is that taste alone.
  var PRESETS = ['offensive', 'balanced', 'defensive'];
  var PRESET_ATTACK = { cav: 0.35, maa: 0.35, spear: 0.15, lcav: 0.1, harch: 0.05 }, PRESET_DEFEND = { spear: 0.4, bow: 0.4, maa: 0.1, cav: 0.1 };
  function blendMix(base, own, w) { w = w == null ? 0.6 : w; var mix = {}; KINDS.forEach(function (k) { var v = w * (base[k] || 0) + (1 - w) * (own[k] || 0); if (v > 0) mix[k] = v; }); return mix; }
  function presetMix(G, f, name) {
    var F = G.factions[f], own = F.pers.mix || DEFAULT_MIX;
    return ownMix(F, name === 'offensive' ? blendMix(PRESET_ATTACK, own, 0.8) : name === 'defensive' ? blendMix(PRESET_DEFEND, own, 0.8) : copyArmy(own));
  }
  // Only the Muslim powers, the Byzantines and the Polish raise horse archers. Nobody raises a leader.
  function canRaise(F, k) { return !!UNITS[k] && k !== 'lead' && (k !== 'harch' || !!(F.pers && F.pers.horseArchers)); }
  function ownMix(F, mix) { var r = {}; for (var k in mix) if (mix[k] > 0 && canRaise(F, k)) r[k] = mix[k]; return r; }

  // ---------- helpers ----------
  // Seeded RNG whose state lives on G, so a saved game carries on exactly.
  function makeRand(G) {
    return function () {
      var s = G.rs = (G.rs | 0) + 0x6D2B79F5 | 0;
      var t = Math.imul(s ^ s >>> 15, 1 | s);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function pairKey(a, b) { return a < b ? a + '|' + b : b + '|' + a; }
  function shuffle(G, arr) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(G.rand() * (i + 1)); var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  // ---------- setup ----------
  function newGame(data, opts) {
    opts = opts || {};
    var style = GAME_STYLES.indexOf(opts.style) >= 0 ? opts.style : 'feudal';
    if (opts.difficulty === 'cunning') { opts = Object.assign({}, opts, { difficulty: 'hard' }); if (!opts.style) style = 'cunning'; }
    var seed = opts.seed != null ? opts.seed : Math.floor(Math.random() * 1e9);
    var G = {
      seed: seed, rs: seed | 0, turn: 0, cfg: CFG, orders: [], reports: [],
      provinces: [], byId: {}, factions: {}, order: [],
      rel: {}, base: {}, wars: {}, alliances: {}, truces: {},
      log: [], history: [], winner: null, player: opts.player || null,
      difficulty: DIFFS.indexOf(opts.difficulty) >= 0 ? opts.difficulty : 'medium', levels: 2, style: style,
      proposals: [], marches: [], marchSeq: 0, manual: !!opts.manual, pending: null,
      cards: opts.cards ? { all: !!opts.cardsAll } : null, offer: null, cardDue: []
    };
    G.rand = makeRand(G);
    if (opts.events !== false) G.events = initEvents(G);
    data.provinces.forEach(function (p, i) {
      var prov = { i: i, id: p[0], name: p[1], x: p[2], y: p[3], wealth: p[4], level: 1,
        owner: REBELS, men: 0, u: {}, q: 0, fresh: {}, adj: [], sea: {} };
      G.provinces.push(prov); G.byId[prov.id] = prov;
    });
    function link(list, sea) {
      list.forEach(function (e) {
        var ab = e.split('-'), a = G.byId[ab[0]], b = G.byId[ab[1]];
        if (!a || !b) throw new Error('Unknown province in border ' + e);
        if (a.adj.indexOf(b.i) < 0) { a.adj.push(b.i); b.adj.push(a.i); }
        if (sea) { a.sea[b.i] = true; b.sea[a.i] = true; }
      });
    }
    link(data.land, false); link(data.sea, true);

    data.factions.forEach(function (f) {
      G.factions[f[0]] = { id: f[0], name: f[1], color: f[2], pers: f[3], gold: 60, tech: f[3].startTech || 0,
        alive: true, isPlayer: f[0] === G.player, captured: 0, lost: 0, battlesWon: 0, battlesLost: 0,
        peakSize: 0, lastGain: {}, lastLoss: {} };
      G.order.push(f[0]);
    });
    G.order.forEach(function (a) {
      G.rel[a] = {}; G.base[a] = {};
      G.order.forEach(function (b) { if (a !== b) { G.rel[a][b] = 0; G.base[a][b] = 0; } });
    });
    data.relations.forEach(function (r) {
      G.rel[r[0]][r[1]] = G.rel[r[1]][r[0]] = r[2];
      G.base[r[0]][r[1]] = G.base[r[1]][r[0]] = r[2];
    });
    Object.keys(data.start).forEach(function (f) {
      data.start[f].forEach(function (pid) {
        var F = G.factions[f];
        var p = G.byId[pid]; p.owner = f; p.q = F.tech;
        p.u = mixArmy(F.pers.mix || DEFAULT_MIX, Math.round((4 + p.wealth / 2) * (F.pers.startMen || 1))); syncMen(p);
      });
    });
    // Each court's leader starts in its first province.
    G.leaders = opts.leaders !== false && !!data.leaders;
    if (G.leaders) Object.keys(data.start).forEach(function (f) {
      var p = G.byId[data.start[f][0]], F = G.factions[f];
      F.leader = data.leaders[f] || 'The king'; p.u.lead = 1; syncMen(p); F.capital = p.i;
    });
    G.provinces.forEach(function (p) {
      // Rebel land is held by peasant levies with a few spearmen among them.
      if (p.owner === REBELS) { var rn = Math.round((2 + p.wealth * 0.9 + G.rand() * 3) * CFG.rebelLevy); p.u = mixArmy(REBEL_MIX, rn); if (CFG.rebelMaa && Math.round(rn * CFG.rebelMaa)) p.u.maa = Math.round(rn * CFG.rebelMaa); syncMen(p); }
    });
    if (G.style === 'varied') dealStyles(G);
    attachBrains(G);
    if (G.cards) startCards(G);
    recordHistory(G);
    startTurn(G);
    return G;
  }

  // ---------- queries ----------
  // Every level up to Very Hard treats the player like any other power. Every level above Easy has the balance of power.
  function balanced(G) { return G.difficulty !== 'easy'; }
  function steep(G) { return G.difficulty === 'veryhard' || !!COURT_BONUS[G.difficulty]; }
  // The two lines a power must cross to claim an early victory on this game's level.
  function victoryBar(G) { return { share: CFG.victoryShare, ratio: CFG.victoryRatio }; }

  // The power far enough ahead that the rest start to band together against it, whoever plays it.
  // G.alarm says how hard they push: 0 at balanceLow, 1 at the hegemon line, 2 at balanceHigh.
  function findHegemon(G) {
    G.alarm = 0;
    if (!balanced(G)) return null;
    var best = null;
    G.order.forEach(function (f) { if (G.factions[f].alive && (!best || income(G, f) > income(G, best))) best = f; });
    if (!best) return null;
    G.alarm = hegemonTest(G, best).alarm;
    return G.alarm > 0 ? best : null;
  }
  // How strongly the courts act against the leader. Saves from before the alarm was gradual have none stored.
  function alarm(G) { return G.hegemon ? (G.alarm != null ? G.alarm : 1) : 0; }
  // The leader once the alarm has passed its midpoint: the hegemon proper.
  function fullHegemon(G) { return balanced(G) && alarm(G) >= 1 ? G.hegemon : null; }
  // The power court f fears as Europe's leader, and how much: the hegemon and alarm(G), or with rise the top earner
  // from riseLow, whichever alarms it more.
  function threatOf(G, f) {
    var h = balanced(G) ? G.hegemon : null, a = h ? alarm(G) : 0;
    if (f && balanced(G) && aiv(G, f, 'rise')) {
      if (!G._rise || G._rise.turn !== G.turn) {
        var best = null; G.order.forEach(function (o) { if (G.factions[o].alive && (!best || income(G, o) > income(G, best))) best = o; });
        var t = best ? hegemonTest(G, best) : null, ra = t && t.ratio >= CFG.balanceRatio ? 2 * clamp((t.share - CFG.riseLow) / (CFG.riseHigh - CFG.riseLow), 0, 1) : 0;
        G._rise = { turn: G.turn, h: ra > 0 ? best : null, a: ra };
      }
      if (G._rise.h && G._rise.a > a) { h = G._rise.h; a = G._rise.a; }
    }
    if (f && balanced(G) && aiv(G, f, 'nbr') && G.factions[f].alive) {
      var NB = G._nbr = G._nbr && G._nbr.turn === G.turn ? G._nbr : { turn: G.turn };
      if (!NB[f]) {
        var past = G.history[Math.max(0, G.history.length - 1 - CFG.nbWindow)], mi = income(G, f) + 1, nb = { h: null, a: 0 };
        G.order.forEach(function (o) {
          if (o === f || !G.factions[o].alive || !past || size(G, o) - (past.sizes[o] || 0) < CFG.nbGrow || !borders(G, f, o)) return;
          var na = 2 * clamp((income(G, o) / mi - CFG.nbLow) / (CFG.nbHigh - CFG.nbLow), 0, 1);
          if (na > nb.a) nb = { h: o, a: na };
        });
        NB[f] = nb;
      }
      if (NB[f].h && NB[f].a > a) { h = NB[f].h; a = NB[f].a; }
    }
    // loc: a neighbour that dominates its own region, judged the same way whoever plays it.
    if (f && balanced(G) && aiv(G, f, 'loc') && G.factions[f].alive && !G.factions[f].isPlayer) {
      var LC = G._loc = G._loc && G._loc.turn === G.turn ? G._loc : { turn: G.turn, rs: {} };
      G.order.forEach(function (o) {
        if (o === f || !G.factions[o].alive || G.factions[o].external || !borders(G, f, o)) return;
        if (!(o in LC.rs)) { var mine = income(G, o), sum = mine; G.order.forEach(function (x) { if (x !== o && G.factions[x].alive && !G.factions[x].external && borders(G, x, o)) sum += income(G, x); }); LC.rs[o] = sum ? mine / sum : 0; }
        var la = 2 * clamp((LC.rs[o] - CFG.locLow) / (CFG.locHigh - CFG.locLow), 0, 1);
        if (la > a) { h = o; a = la; }
      });
    }
    return { h: h, a: a };
  }
  // How close a faction is to becoming hegemon: its share of the map's income, and
  // its income against the next biggest earner's, all after the cost of a large realm.
  function hegemonTest(G, f) {
    var total = 0, next = 0, rival = null, mine = income(G, f);
    G.provinces.forEach(function (p) { if (p.owner === REBELS) total += provIncome(p); });
    G.order.forEach(function (o) { var v = income(G, o); total += v; if (o !== f && v > next) { next = v; rival = o; } });
    var share = total ? mine / total : 0, ratio = next ? mine / next : (mine ? 99 : 0);
    var a = ratio >= CFG.balanceRatio ? 2 * clamp((share - CFG.balanceLow) / (CFG.balanceHigh - CFG.balanceLow), 0, 1) : 0;
    return { share: share, ratio: ratio, rival: rival, alarm: a, met: a >= 1 };
  }
  // Powers at war with o, and their combined strength.
  function coalitionAgainst(G, o, extra) {
    var s = 0;
    G.order.forEach(function (x) { if (x !== o && G.factions[x].alive && (atWar(G, x, o) || x === extra)) s += factionStrength(G, x); });
    return s;
  }

  function owned(G, f) { return G.provinces.filter(function (p) { return p.owner === f; }); }
  function size(G, f) { var n = 0; G.provinces.forEach(function (p) { if (p.owner === f) n++; }); return n; }
  // Strength of one man at quality q: a flat step per level, or a multiplier per level.
  function qualityMult(q) { return CFG.qualityStep > 1 ? Math.pow(CFG.qualityStep, q) : 1 + CFG.qualityBonus * q; }
  // How well one kind fights the enemy's mix: the matchup table weighted by the enemy's numbers.
  function matchup(k, vs) {
    var m = vs ? total(vs) : 0;
    if (!m) return 1;
    var s = 0; for (var j in vs) if (vs[j]) s += VS[k][j] * vs[j];
    return s / m;
  }
  function cohesion(u) { var m = total(u); if (!m) return 1; var s = 0; for (var k in u) if (u[k]) s += UNITS[k].coh * u[k]; return s / m; }
  // Strength of an army against a particular enemy: each man's attack or defence value, times how well
  // his kind fights the enemy's mix, times quality, less a little when the army's cohesion is poor.
  // bo: the owner's boosted kinds (fortune cards), each the extra share it fights with.
  function armyStrength(u, q, vs, defending, bo) {
    var s = 0, b = u.lead ? 1 + (defending ? CFG.leaderDefBoost : CFG.leaderBoost) : 1;
    for (var k in u) if (u[k]) s += u[k] * (defending ? UNITS[k].def : UNITS[k].att) * matchup(k, vs) * (k === 'lead' ? 1 : b) * (bo && bo[k] ? 1 + bo[k] : 1);
    if (bo) s *= 1 + ((defending ? bo._def : bo._att) || 0);   // army-wide fortune cards
    return s * qualityMult(q) * (CFG.cohesionFloor + (1 - CFG.cohesionFloor) * cohesion(u));
  }
  function attackStrength(u, q, vs, bo) { return armyStrength(u, q, vs, false, bo); }
  function defendStrength(u, q, vs, bo) { return armyStrength(u, q, vs, true, bo); }
  function boostOf(G, f) { var F = G && f && G.factions[f]; return F && F.boost || null; }
  // A neutral measure of an army with nobody in particular to fight: the mean of attack and defence.
  function strengthOf(u, q) {
    if (typeof u === 'number') return u * qualityMult(q);
    var s = 0, b = u.lead ? 1 + (CFG.leaderBoost + CFG.leaderDefBoost) / 2 : 1;
    for (var k in u) if (u[k]) s += u[k] * (UNITS[k].att + UNITS[k].def) / 2 * (k === 'lead' ? 1 : b);
    return s * qualityMult(q);
  }
  function provStrength(p) { return strengthOf(p.u, p.q); }
  function factionStrength(G, f) {
    var s = 0; G.provinces.forEach(function (p) { if (p.owner === f) s += provStrength(p); }); return s;
  }
  function income(G, f) { return grossIncome(G, f) * efficiency(G, f); }
  // The gold a power collects each turn: its income, plus the computer courts' bonus on Extremely Hard and above.
  function levelBonus(G) { var k = COURT_BONUS[G.difficulty]; return k ? CFG[k] : 0; }
  function courtBonus(G, f) { return G.factions[f].isPlayer ? 0 : levelBonus(G); }
  function revenue(G, f) { return income(G, f) * (1 + courtBonus(G, f)); }
  function taxRate(G) { return steep(G) ? CFG.taxVeryHard : G.difficulty === 'hard' ? CFG.taxHard : CFG.tax; }
  function grossIncome(G, f) { var g = 0; G.provinces.forEach(function (p) { if (p.owner === f) g += provIncome(p); }); return g; }
  // Large realms are harder to govern: every point of income past taxFree costs a little of all income.
  function keepShare(land, n, rate, free) {
    var x = Math.max(0, n - CFG.sprawlFree);
    return 1 / (1 + (rate == null ? CFG.tax : rate) * Math.max(0, land - (free == null ? CFG.taxFree : free)) + CFG.sprawl * x + CFG.sprawl2 * x * x);
  }
  // The land's wealth: what the realm's provinces would pay undeveloped, less unrest. The tax is reckoned on this.
  function landWealth(G, f) { var w = 0; G.provinces.forEach(function (p) { if (p.owner === f) w += p.wealth * settled(p); }); return w; }
  // The tax is reckoned on the land's wealth: conquest raises it, development does not.
  function taxBase(G, f) { return landWealth(G, f); }
  function efficiency(G, f) { return keepShare(taxBase(G, f), size(G, f), taxRate(G), taxFreeOf(G, f)); }
  // The land a realm holds free of tax: CFG.taxFree, plus any royal charters.
  function taxFreeOf(G, f) { var F = G.factions[f]; return CFG.taxFree + (F && F.charter || 0); }
  // What the realm keeps of one more gold of production, for judging what development is worth:
  // development adds no land, so it keeps the realm's tax share.
  function marginalKeep(G, f) { return efficiency(G, f); }
  // Gold the treasury will lose to waste at the start of next turn if it holds this much.
  function hoardLoss(gold) { return Math.max(0, gold - CFG.hoardFree) * CFG.hoardTax; }
  function provIncome(p) { return p.wealth * (1 + 0.5 * (p.level - 1)) * settled(p) * (p.famine > 0 ? 1 - CFG.harvestCut : 1); }
  // Share of its income a newly conquered province pays while it settles.
  function settled(p) {
    if (!(p.unrest > 0)) return 1;
    return CFG.unrestRamp ? CFG.unrestStart + (1 - CFG.unrestStart) * (1 - p.unrest / CFG.unrestTurns) : CFG.unrestStart;
  }
  function totalMen(G, f) { var n = 0; G.provinces.forEach(function (p) { if (p.owner === f) n += p.men; }); return n; }
  // Upkeep per turn of an army: each kind at its own rate.
  function upkeepOf(u) { var s = 0; for (var k in u) if (u[k]) s += u[k] * (CFG.upkeepByKind ? UNITS[k].up : 1); return s * CFG.upkeep; }
  function upkeep(G, f) { var s = 0; G.provinces.forEach(function (p) { if (p.owner === f) s += upkeepOf(p.u); }); return s; }
  // The army's size for budgeting: its upkeep in plain soldiers.
  function force(G, f) { return upkeep(G, f) / CFG.upkeep; }
  function atWar(G, a, b) { return !!G.wars[pairKey(a, b)]; }
  function allied(G, a, b) { return !!G.alliances[pairKey(a, b)]; }
  function hostile(G, a, b) { return b === REBELS || a === REBELS || atWar(G, a, b); }
  // The men of a province who may march this turn: everyone but this turn's recruits.
  function availableArmy(p) { return subArmy(copyArmy(p.u), p.fresh || {}); }
  function available(p) { return total(availableArmy(p)); }
  function improveCost(p) { return Math.round(CFG.improveFlat + p.wealth * (CFG.improveBase + CFG.improvePerLevel * p.level)); }
  function techCost(f) { return Math.round(CFG.techBase * Math.pow(f.tech + 1, CFG.techPow)); }
  // Price of one man of a kind at the faction's quality.
  function unitCost(f, k) { return Math.max(1, Math.round(UNITS[k].cost * (1 + CFG.qualityPrice * f.tech) * (f.cheap && f.cheap[k] ? 1 - f.cheap[k] : 1))); }
  function manCost(f) { return unitCost(f, 'spear'); }   // the price of a plain soldier, for budgeting
  function armyCost(f, u) { var s = 0; for (var k in u) if (u[k]) s += u[k] * unitCost(f, k); return s; }
  function allies(G, f) { return G.order.filter(function (o) { return o !== f && allied(G, f, o); }); }
  function enemies(G, f) { return G.order.filter(function (o) { return o !== f && atWar(G, f, o); }); }
  function borders(G, a, b) {
    return G.provinces.some(function (p) {
      return p.owner === a && p.adj.some(function (j) { return G.provinces[j].owner === b; });
    });
  }
  function winProb(att, def) {
    if (def <= 0) return 1;
    if (att <= 0) return 0;
    var a = Math.pow(att, CFG.battlePower), d = Math.pow(def, CFG.battlePower);
    return a / (a + d);
  }
  // A garrison's defence against no enemy in particular, from its walls. Developed provinces have better walls.
  function defenceOf(p, G) { return defendStrength(p.u, p.q, null, boostOf(G, p.owner)) * wall(p); }
  function holding(p) { return defendStrength(p.u, p.q, null); }

  function log(G, type, text, who, where) {
    G.log.push({ turn: G.turn, type: type, text: text, who: who || [], where: where });
    if (G.log.length > 4000) G.log.splice(0, 1000);
  }
  function fname(G, f) { return f === REBELS ? 'Rebels' : G.factions[f].name; }
  function changeRel(G, a, b, d) { if (a !== b && G.rel[a] && G.rel[a][b] != null) G.rel[a][b] = clamp(G.rel[a][b] + d, -100, 100); }

  // ---------- diplomacy actions ----------
  function declareWar(G, a, b, opts) {
    opts = opts || {};
    if (a === b || atWar(G, a, b) || !G.factions[b].alive) return false;
    var betrayal = allied(G, a, b), truce = G.truces[pairKey(a, b)] && !opts.defensive;
    if (betrayal) {
      delete G.alliances[pairKey(a, b)];
      G.order.forEach(function (x) { if (x !== a) changeRel(G, x, a, -35); });
      changeRel(G, b, a, -40);
      G.factions[a].oath = G.turn;
      log(G, 'betrayal', fname(G, a) + ' broke their alliance with ' + fname(G, b) + '. All of Europe trusts them less.', [a, b]);
    } else if (truce) {
      G.order.forEach(function (x) { if (x !== a) changeRel(G, x, a, -20); });
      changeRel(G, b, a, -25);
      G.factions[a].oath = G.turn;
      log(G, 'betrayal', fname(G, a) + ' broke their truce with ' + fname(G, b) + '. All of Europe trusts them less.', [a, b]);
    }
    G.wars[pairKey(a, b)] = { since: G.turn, aggressor: a };
    delete G.truces[pairKey(a, b)];
    changeRel(G, b, a, -55);
    changeRel(G, a, b, -20);
    if (!opts.defensive && !opts.schism) {
      // Bullying a much smaller nation alarms everyone, most of all its neighbours.
      var bully = size(G, a) > 2 * size(G, b);
      G.order.forEach(function (x) {
        if (x === a || x === b) return;
        changeRel(G, x, a, -5 - (bully ? 5 : 0) - (bully && borders(G, x, b) ? 10 : 0));
      });
    }
    // It is a coalition only if someone else is already at war with b; otherwise it reads as a plain declaration.
    var joined = opts.coalition && G.order.some(function (x) { return x !== a && x !== b && G.factions[x].alive && atWar(G, x, b); });
    var how = opts.schism ? ' declared war over the schism on ' : opts.defensive ? ' honoured their alliance and joined the war against ' :
      joined ? ' joined the coalition against ' : ' declared war on ';
    log(G, joined ? 'coalition' : 'war', fname(G, a) + how + fname(G, b) + '.', [a, b]);
    if (!opts.noCall) callAllies(G, b, a);
    if (!opts.defensive && !opts.coalition && !opts.schism) rally(G, a, b);
    if (CFG.balRally && !opts.defensive && !opts.coalition && !opts.schism) G.order.forEach(function (x) {
      if (x === a || x === b || balRival(G, x) !== a || atWar(G, x, a) || allied(G, x, a) || G.truces[pairKey(x, a)]) return;
      if (G.rand() < CFG.balRally) declareWar(G, x, a, { coalition: true, noCall: true });
    });
    return true;
  }

  // Punishing aggression: when the hegemon starts a new war, its other
  // neighbours may side with the victim.
  function rally(G, a, b) {
    if (!balanced(G)) return;
    G.order.forEach(function (x) {
      var X = G.factions[x], T = threatOf(G, x);
      if (T.h !== a) return;
      var odds = CFG.rallyOdds * T.a;
      if (x === a || x === b || !X.alive || X.isPlayer || X.external || atWar(G, x, a) || allied(G, x, a) || G.truces[pairKey(x, a)]) return;
      if (!borders(G, x, a) || G.rel[x][a] > 20) return;
      if (coalitionAgainst(G, a, x) < 0.5 * factionStrength(G, a)) return;
      if (G.rand() < odds) declareWar(G, x, a, { coalition: true, noCall: true });
    });
  }

  // When a faction is attacked, its allies may join in.
  function callAllies(G, victim, aggressor) {
    allies(G, victim).forEach(function (c) {
      if (c === aggressor || atWar(G, c, aggressor) || allied(G, c, aggressor)) return;
      var F = G.factions[c];
      if (!F.alive) return;
      var willing = F.isPlayer ? false : G.rand() < F.pers.loyalty + (G.rel[c][aggressor] < -30 ? 0.2 : 0);
      if (willing && CFG.kCall && fullHegemon(G) === aggressor && !borders(G, c, aggressor)) willing = false;
      if (willing) declareWar(G, c, aggressor, { defensive: true, noCall: true });
      else if (!F.isPlayer) {
        changeRel(G, victim, c, -15);
        log(G, 'diplo', fname(G, c) + ' ignored a call to arms from ' + fname(G, victim) + '.', [c, victim]);
      } else {
        G.proposals.push({ type: 'callToArms', from: victim, against: aggressor, turn: G.turn });
      }
    });
  }

  function makePeace(G, a, b) {
    var k = pairKey(a, b);
    if (!G.wars[k]) return false;
    delete G.wars[k];
    dropOrdersBetween(G, a, b);
    G.truces[k] = G.turn + CFG.truceTurns;
    G.rel[a][b] = Math.max(G.rel[a][b], -35); G.rel[b][a] = Math.max(G.rel[b][a], -35);
    log(G, 'peace', fname(G, a) + ' and ' + fname(G, b) + ' signed a peace treaty.', [a, b]);
    return true;
  }

  function formAlliance(G, a, b) {
    if (allied(G, a, b) || atWar(G, a, b)) return false;
    G.alliances[pairKey(a, b)] = { since: G.turn };
    dropOrdersBetween(G, a, b);
    changeRel(G, a, b, 10); changeRel(G, b, a, 10);
    log(G, 'alliance', fname(G, a) + ' and ' + fname(G, b) + ' formed an alliance.', [a, b]);
    return true;
  }

  function breakAlliance(G, a, b) {
    if (!allied(G, a, b)) return false;
    delete G.alliances[pairKey(a, b)];
    G.order.forEach(function (x) { if (x !== a) changeRel(G, x, a, -12); });
    changeRel(G, b, a, -25);
    log(G, 'betrayal', fname(G, a) + ' dissolved their alliance with ' + fname(G, b) + '.', [a, b]);
    return true;
  }

  // Would `b` accept an alliance from `a`?
  function acceptsAlliance(G, b, a) {
    if (allied(G, a, b) || atWar(G, a, b)) return false;
    if (allies(G, b).length >= CFG.maxAllies) return false;
    var r = G.rel[b][a], TA = threatOf(G, b), h = TA.h;
    if (CFG.balPeace && balRival(G, b)) { if (a === balRival(G, b)) return false; if (balPartner(G, b, a) && r >= -20) return true; }
    if (h) {
      if (a === h || b === h) return r >= 35 + 35 * TA.a;   // nobody wants to strengthen the hegemon
      if (G.rel[b][h] < 0 && G.rel[a][h] < 0 && r >= 0) return true;
    }
    var sharedFoe = G.order.some(function (x) {
      return x !== a && x !== b && G.factions[x].alive && G.rel[b][x] < -40 && G.rel[a][x] < -40;
    });
    return r >= 35 || (sharedFoe && r >= 15);
  }

  // What two courts have in common that makes an alliance worth having: a war against the same
  // power, the same leader to fear, or a shared border. Null when they have nothing to offer each other.
  function allianceGround(G, a, b) {
    var foe = enemies(G, a).filter(function (x) { return G.factions[x].alive && atWar(G, b, x); })[0];
    if (foe) return { why: 'enemy', against: foe };
    var h = threatOf(G, a).h;
    if (h && h !== a && h !== b && G.factions[h].alive) return { why: 'leader', against: h };
    if (borders(G, a, b)) return { why: 'border' };
    return null;
  }

  function acceptsPeace(G, b, a) {
    var w = G.wars[pairKey(a, b)];
    if (!w) return false;
    if (CFG.balPeace && G.turn - w.since >= 2 && balPartner(G, b, a)) return true;
    if (CFG.balHold && balRival(G, b) === a && coalitionAgainst(G, a) > CFG.balHold * factionStrength(G, a) && !((G.factions[b].lastLoss[a] || -99) > G.turn - 3)) return false;
    if (G.turn - w.since < 4) return false;
    var F = G.factions[b];
    var gainedRecently = (F.lastGain[a] || -99) > G.turn - 5;
    var lostRecently = (F.lastLoss[a] || -99) > G.turn - 5;
    var ratio = (factionStrength(G, b) + 1) / (factionStrength(G, a) + 1);
    // Against the hegemon, hold out while the coalition can still win.
    var TP = threatOf(G, b), fh = TP.a >= 1 ? TP.h : null;
    if (fh === a && coalitionAgainst(G, a) > 0.5 * factionStrength(G, a)) return false;
    // Rivals both facing the hegemon settle their own quarrel.
    var h = fh;
    if (h && a !== h && b !== h && (atWar(G, a, h) || borders(G, a, h)) && (atWar(G, b, h) || borders(G, b, h))) return true;
    if (lostRecently || (F.lastLoss[a] || -99) > G.turn - 10) return ratio < 0.55;
    if (gainedRecently && ratio > 0.8) return false;
    if (!borders(G, a, b)) return true;
    return G.rand() < 0.35 * (1 - F.pers.aggression) + (ratio < 0.7 ? 0.3 : 0);
  }

  // ---------- orders ----------
  // Everyone queues moves during the turn; they all resolve together at its end.
  function reserved(G, from) { var n = 0; G.orders.forEach(function (o) { if (o.from === from) n += o.men; }); return n; }
  function reservedArmy(G, from) { var u = {}; G.orders.forEach(function (o) { if (o.from === from) addArmy(u, o.u); }); return u; }
  function orderableArmy(G, from) { return subArmy(availableArmy(G.provinces[from]), reservedArmy(G, from)); }
  function orderable(G, from) { return total(orderableArmy(G, from)); }
  // The part of u that can leave `from` now; a plain number takes that many men in the garrison's own proportions.
  function takeable(G, from, u) {
    var free = orderableArmy(G, from);
    if (typeof u === 'number') { delete free.lead; return drawArmy(free, Math.floor(u)); }
    var m = {};
    for (var k in u) { var n = Math.min(Math.floor(u[k] || 0), free[k] || 0); if (n > 0) m[k] = n; }
    return m;
  }

  // u: men by kind, or a plain number for that many men drawn in the garrison's own proportions.
  function addOrder(G, f, from, to, u) {
    var p = G.provinces[from];
    if (!p || p.owner !== f || p.adj.indexOf(to) < 0) return null;
    var m = takeable(G, from, u);
    if (!total(m)) return null;
    var o = G.orders.filter(function (x) { return x.f === f && x.from === from && x.to === to && x.march == null; })[0];
    if (o) { addArmy(o.u, m); o.men = total(o.u); }
    else { o = { f: f, from: from, to: to, u: m, men: total(m) }; G.orders.push(o); }
    return o;
  }
  function removeOrder(G, o) { var i = G.orders.indexOf(o); if (i >= 0) G.orders.splice(i, 1); if (o.march != null) dropMarch(G, marchById(G, o.march)); }
  function ordersOf(G, f) { return G.orders.filter(function (o) { return o.f === f; }); }

  // ---------- marches ----------
  // A march is a standing order to a distant province of your own. Each turn the army moves one province
  // along the shortest road through your own land, fighting as a garrison wherever it stands, until it
  // arrives or the road is cut. It is a convenience, not a rule: a march moves no faster than orders given by hand.
  function roadThrough(G, f, from, to) {
    if (from === to || G.provinces[to].owner !== f || G.provinces[from].owner !== f) return null;
    var prev = {}, queue = [from]; prev[from] = -1;
    while (queue.length) {
      var i = queue.shift(), adj = G.provinces[i].adj;
      for (var k = 0; k < adj.length; k++) {
        var j = adj[k];
        if (prev[j] !== undefined || G.provinces[j].owner !== f) continue;
        prev[j] = i;
        if (j === to) { var road = [to]; while (prev[road[0]] !== -1) road.unshift(prev[road[0]]); return road; }
        queue.push(j);
      }
    }
    return null;
  }
  function marchesOf(G, f) { return (G.marches || []).filter(function (m) { return m.f === f; }); }
  function marchById(G, id) { for (var i = 0; i < (G.marches || []).length; i++) if (G.marches[i].id === id) return G.marches[i]; return null; }
  function dropMarch(G, m) { var i = m ? G.marches.indexOf(m) : -1; if (i >= 0) G.marches.splice(i, 1); }
  // Queues the march's next step as an ordinary order. Returns the order, or null when the road is cut.
  function marchStep(G, m) {
    var road = roadThrough(G, m.f, m.at, m.to), u = takeable(G, m.at, m.u || m.men), men = total(u);
    if (!road || men <= 0) return null;
    var o = { f: m.f, from: m.at, to: road[1], u: u, men: men, march: m.id };   // kept apart from orders given by hand
    G.orders.push(o);
    m.u = copyArmy(u); m.men = men; m.left = road.length - 1;
    return o;
  }
  // Sends men from one province to any province of f's reachable through f's own land. A neighbour is a plain order.
  function addMarch(G, f, from, to, men) {
    var p = G.provinces[from];
    if (!p || p.owner !== f) return null;
    if (p.adj.indexOf(to) >= 0) return addOrder(G, f, from, to, men);
    var road = roadThrough(G, f, from, to), u = takeable(G, from, men);
    men = total(u);
    if (!road || men <= 0) return null;
    G.marches = G.marches || [];
    var m = { id: ++G.marchSeq, f: f, at: from, to: to, u: u, men: men, left: road.length - 1 };
    G.marches.push(m);
    var o = marchStep(G, m);
    if (!o) dropMarch(G, m);
    return o;
  }
  function dropOrdersBetween(G, a, b) {
    G.orders = G.orders.filter(function (o) {
      var t = G.provinces[o.to].owner;
      return !((o.f === a && t === b) || (o.f === b && t === a));
    });
  }

  // What f has ordered against a province, and the odds against its current garrison.
  function attackPreview(G, f, to) {
    var t = G.provinces[to], u = {}, qm = 0, from = [];
    G.orders.forEach(function (o) {
      if (o.f !== f || o.to !== to) return;
      addArmy(u, o.u); qm += o.men * G.provinces[o.from].q; from.push(o);
    });
    var men = total(u), q = men ? qm / men : 0, odds = assaultOdds(G, u, q, t, f);
    return { men: men, u: u, q: q, strength: odds.strength, from: from, defence: odds.defence, chance: t.owner === f ? 1 : odds.chance };
  }
  // The odds of one army, by kind and quality, taking a province from its present garrison.
  function assaultOdds(G, u, q, t, f) {
    var str = attackStrength(u, q, t.u, boostOf(G, f)), def = defendStrength(t.u, t.q, u, boostOf(G, t.owner)) * wall(t);
    return { strength: str, defence: def, chance: winProb(str, def) };
  }

  // One fight. Returns whether side A won and the winner's share of men lost.
  function fight(G, A, D) {
    if (D <= 0) return { win: true, p: 1, loss: 0 };
    var p = winProb(A, D), win = G.rand() < p;
    var loss = clamp(CFG.winnerLoss * (win ? D / A : A / D) * (0.7 + 0.6 * G.rand()), 0.05, 0.9);
    return { win: win, p: p, loss: loss };
  }
  // The army after losing a share of its men: at least one survives, and casualties fall unevenly,
  // the flimsiest kinds first. weights (by kind) tilt them further, as on a retreat.
  function takeLosses(u, loss, weights) {
    if (u.lead) { var rest = copyArmy(u); delete rest.lead; var kept = total(rest) ? takeLosses(rest, loss, weights) : {}; kept.lead = u.lead; return kept; }   // a leader dies only with a lost battle
    var m = total(u), dead = Math.min(m - 1, Math.round(m * loss));
    var r = copyArmy(u);
    if (dead <= 0) return r;
    var w = {}, tw = 0, k;
    for (k in r) { w[k] = r[k] * (1.5 - UNITS[k].coh) * (weights && weights[k] != null ? weights[k] : 1); tw += w[k]; }
    var rem = [], got = 0;
    for (k in r) { var x = dead * w[k] / tw, f = Math.min(r[k], Math.floor(x)); r[k] -= f; got += f; rem.push([k, x - f]); }
    rem.sort(function (a, b) { return b[1] - a[1]; });
    for (var i = 0, idle = 0; got < dead && idle < rem.length; i = (i + 1) % rem.length) {
      var kk = rem[i][0];
      if (r[kk] > 0) { r[kk]--; got++; idle = 0; } else idle++;
    }
    for (k in r) if (r[k] <= 0) delete r[k];
    return r;
  }
  function retreatWeights() { var w = {}; KINDS.forEach(function (k) { if (UNITS[k].horse) w[k] = CFG.retreatHorse; }); return w; }
  function wall(t) { return CFG.defenceBonus + 0.08 * (t.level - 1); }
  function men(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }
  // Men join a garrison, averaging its quality.
  function merge(t, u, q) {
    var n = total(u); if (!n) return;
    t.q = (t.q * t.men + q * n) / (t.men + n);
    addArmy(t.u, u); syncMen(t);
  }

  // ---------- leaders ----------
  // The province holding f's leader, or null.
  var HOOK = {};   // test harnesses may watch leader battles here
  function leaderAt(G, f) { for (var i = 0; i < G.provinces.length; i++) { var p = G.provinces[i]; if (p.owner === f && p.u.lead) return i; } return null; }
  // Where a beaten leader can ride: the provinces in `first`, then any of his court's next to `around`,
  // those not still to be fought for this turn first. Never `exclude`, the province being lost.
  function leaderEscape(G, f, around, first, exclude) {
    var later = G.pending && G.pending.todo ? G.pending.todo : [], seen = {}, list = [];
    (first || []).concat(G.provinces[around].adj).forEach(function (j) {
      if (!seen[j] && j !== exclude && G.provinces[j].owner === f) { seen[j] = true; list.push(j); }
    });
    list.sort(function (a, b) { return roadsOut(G, f, b) - roadsOut(G, f, a); });   // the way back into the realm, not into a pocket
    var safe = list.filter(function (j) { return later.indexOf(j) < 0; });
    return safe.concat(list.filter(function (j) { return later.indexOf(j) >= 0; }));
  }
  // f's leader was with an army that lost a battle it had chance p of winning. With that same chance he gets
  // away to a province of his own nearby; otherwise he falls, and so does his realm.
  function leaderFalls(G, f, p, around, first, by, exclude) {
    var F = G.factions[f];
    if (!F || !F.alive) return true;
    var outs = leaderEscape(G, f, around, first, exclude), name = F.leader || 'The king';
    var got = outs.length && G.rand() < 1 - (1 - p) * Math.pow(1 - CFG.cardGuard, F.guard || 0);   // a bodyguard turns some falls into escapes
    if (HOOK.leader && !G.clone) HOOK.leader(G, f, p, outs.length, exclude == null ? 'field' : G.provinces[around].owner === f ? 'defence' : 'attack', got, by);
    if (got) {
      var d = G.provinces[outs[0]];
      d.u.lead = 1; syncMen(d);
      F.escapes = (F.escapes || 0) + 1;
      log(G, 'escape', name + ' escaped the defeat at ' + G.provinces[around].name + ' and rode to ' + d.name + '.', [f], d.i);
      return true;
    }
    ruin(G, f, by, around);
    return false;
  }
  // An army of a fallen court goes home and disbands into the garrison there, which is now rebel land.
  function disband(G, a) {
    var home = a.from && a.from.length ? G.provinces[a.from[0].p] : null;
    if (home && total(a.u)) merge(home, a.u, a.q);
    a.u = {}; a.men = 0; a.done = true;
  }
  // A court whose leader has fallen breaks apart: every province it holds rises in revolt and keeps its troops.
  function ruin(G, f, by, at) {
    var F = G.factions[f], P = G.pending, name = F.leader || 'The king', left = owned(G, f).length, lastHere = left === 1 && G.provinces[at].owner === f;
    owned(G, f).forEach(function (p) { delete p.u.lead; p.owner = REBELS; p.fresh = {}; p.prev = f; p.prevTurn = G.turn; syncMen(p); });
    G.marches = (G.marches || []).filter(function (m) { return m.f !== f; });
    G.orders = G.orders.filter(function (o) { return o.f !== f; });
    G.proposals = (G.proposals || []).filter(function (x) { return x.from !== f && x.to !== f; });
    if (P) {
      Object.keys(P.armies).forEach(function (i) {
        var list = P.armies[i];
        if (!list.some(function (a) { return a.f === f; })) return;
        list.forEach(function (a) { if (a.f === f) disband(G, a); });
        P.armies[i] = list.filter(function (a) { return a.f !== f; });
      });
      P.queue = P.queue.filter(function (i) { return G.provinces[i].owner === G.player; });
    }
    F.alive = false; F.fell = { turn: G.turn, at: at, by: by, left: left, here: lastHere };
    Object.keys(G.wars).concat(Object.keys(G.alliances)).forEach(function (k) {
      if (k.split('|').indexOf(f) >= 0) { delete G.wars[k]; delete G.alliances[k]; }
    });
    var fn = fname(G, f).replace(/^The /, 'the ');
    log(G, 'fall', name + ' fell at ' + G.provinces[at].name + '. ' + (left === 0 ? fname(G, f) + ' had no other lands, and their realm is no more.' : lastHere ? 'It was the last province ' + fn + ' held; it rose in revolt, and their realm is no more.' : 'Without him ' + fn + ' broke apart, and ' + (left === 1 ? 'their last province' : 'all their lands') + ' rose in revolt.'), [f, by], at);
  }

  // Carries out every order: the first half up to the retreat decision, then the battles.
  function resolveOrders(G) { beginResolve(G); finishResolve(G); }
  function beginResolve(G) {
    var orders = G.orders;
    G.orders = [];
    G.reports = [];
    var lastTaker = {};

    // 1. Every army leaves home at once.
    var used = {}, armies = {}, list = [];
    orders.forEach(function (o) {
      var p = G.provinces[o.from], march = o.march != null ? marchById(G, o.march) : null;
      var ok = G.factions[o.f] && G.factions[o.f].alive && p.owner === o.f && p.adj.indexOf(o.to) >= 0;
      var free = ok ? subArmy(availableArmy(p), used[o.from] || {}) : {}, m = {};
      for (var k in o.u) { var n = Math.min(o.u[k], free[k] || 0); if (n > 0) m[k] = n; }
      var mm = total(m);
      if (mm <= 0) { dropMarch(G, march); return; }
      if (march) { march.at = o.to; march.u = copyArmy(m); march.men = mm; }
      used[o.from] = addArmy(used[o.from] || {}, m);
      var key = o.f + '>' + o.to;
      var a = armies[key];
      if (!a) { a = armies[key] = { f: o.f, to: o.to, u: {}, men: 0, qm: 0, from: [] }; list.push(a); }
      addArmy(a.u, m); a.men += mm; a.qm += mm * p.q; a.from.push({ p: o.from, u: m, men: mm });
    });
    Object.keys(used).forEach(function (i) { var p = G.provinces[i]; subArmy(p.u, used[i]); syncMen(p); });
    list.forEach(function (a) { a.q = a.qm / a.men; a.start = a.men; a.startU = copyArmy(a.u); });

    // 2. Marches between your own provinces arrive before any fighting.
    list.forEach(function (a) {
      var t = G.provinces[a.to];
      if (t.owner !== a.f) return;
      merge(t, a.u, a.q); a.done = true;
    });
    var attacks = list.filter(function (a) { return !a.done; });
    G.mid = snapshot(G);                                       // the map with every attacking army on the road

    // 3. Attacking a neighbour you were at peace with is a declaration of war.
    attacks.forEach(function (a) {
      var d = G.provinces[a.to].owner;
      if (d !== REBELS && !atWar(G, a.f, d) && G.factions[d].alive) { var I = G.factions[a.f].intent; declareWar(G, a.f, d, I && I.o === d && I.coalition ? { coalition: true } : undefined); }
    });

    // 4. Armies marching on each other's homes meet in the field.
    attacks.forEach(function (a) {
      if (a.done) return;
      var home = a.from[0].p;
      attacks.forEach(function (b) {
        if (a.done || b.done || a === b || b.to !== home) return;
        if (!b.from.some(function (s) { return s.p === a.to; }) || !hostile(G, a.f, b.f)) return;
        var r = fight(G, attackStrength(a.u, a.q, b.u, boostOf(G, a.f)), attackStrength(b.u, b.q, a.u, boostOf(G, b.f)));
        var w = r.win ? a : b, l = r.win ? b : a, am = a.men, bm = b.men;
        var text = fname(G, w.f) + ' (' + w.men + ') met ' + fname(G, l.f) + ' (' + l.men + ') in the field between ' +
          G.provinces[a.to].name + ' and ' + G.provinces[b.to].name + ' and destroyed them.';
        w.u = takeLosses(w.u, r.loss); w.men = total(w.u);
        var lostLead = l.u.lead;
        if (w.u.lead) cardEarned(G, w.f, l.f, a.to);
        l.u = {}; l.men = 0; l.done = true;
        G.factions[w.f].battlesWon++; G.factions[l.f].battlesLost++;
        log(G, 'clash', text, [w.f, l.f], a.to);
        G.reports.push({ type: 'clash', who: [a.f, b.f], where: a.to, text: text, winner: w.f, loser: l.f,
          armies: [{ f: a.f, to: a.to, men: am, u: a.startU, left: a.men, from: a.from }, { f: b.f, to: b.to, men: bm, u: b.startU, left: b.men, from: b.from }] });
        if (lostLead) leaderFalls(G, l.f, l === a ? r.p : 1 - r.p, l.from[0].p, l.from.map(function (s) { return s.p; }), w.f, null);
      });
    });
    attacks.forEach(function (a) { if (!a.done && !G.factions[a.f].alive) disband(G, a); });   // a court that fell in the field

    // 5. The battles for each province are fought in the order of play (see siegeOrder). Every attacked
    //    garrison with a way out may fall back: the computer decides now, the player is asked when the
    //    turn reaches that province.
    var byTarget = {};
    attacks.forEach(function (a) { if (!a.done && a.men > 0) (byTarget[a.to] = byTarget[a.to] || []).push(a); });
    var P = G.pending = { targets: Object.keys(byTarget).map(Number), armies: byTarget, lastTaker: lastTaker, decisions: {}, queue: [] };
    P.todo = siegeOrder(G, P);
    P.todo.forEach(function (i) {
      var t = G.provinces[i], r = retreatOption(G, t, byTarget[i], P.targets);
      if (!r.can) return;
      if (G.manual && t.owner === G.player) P.queue.push(i);
      else if (aiRetreats(G, t, r)) P.decisions[i] = r.to;
    });
    return runSieges(G);
  }

  // The order the provinces under attack are fought for: each belongs to the first of its attackers in
  // the order of play, and one power's battles go by province.
  function siegeOrder(G, P) {
    var rank = {};
    G.order.forEach(function (f, k) { rank[f] = k; });
    function lead(i) { var m = 1e9; P.armies[i].forEach(function (a) { if (rank[a.f] != null && rank[a.f] < m) m = rank[a.f]; }); return m; }
    return P.targets.slice().sort(function (a, b) { return lead(a) - lead(b) || a - b; });
  }
  // Fights the battles still to come, in order. A garrison that falls back leaves just before its
  // attackers arrive. Stops, returning true, at a province the player has yet to answer for.
  function runSieges(G) {
    var P = G.pending;
    if (!P) return false;
    if (!P.todo) {                                             // a game saved at a battle by an older version
      P.todo = siegeOrder(G, P);
      P.queue.sort(function (a, b) { return P.todo.indexOf(a) - P.todo.indexOf(b); });
    }
    while (P.todo.length) {
      var i = P.todo[0];
      // A battle of the player's whose attackers are all gone (their court fell earlier this turn) is not asked.
      if (P.queue.indexOf(i) >= 0 && !P.armies[i].some(function (a) { return a.men > 0 && G.factions[a.f].alive; })) P.queue.splice(P.queue.indexOf(i), 1);
      if (P.queue.indexOf(i) >= 0) return true;
      P.todo.shift();
      var atk = P.armies[i] = P.armies[i].filter(function (a) { return a.men > 0 && G.factions[a.f].alive; });   // a court that has fallen sends nobody
      if (!atk.length) continue;
      var fled = P.decisions[i] != null ? retreat(G, G.provinces[i], atk, P.decisions[i], P.targets) : null;
      siege(G, G.provinces[i], atk, P.lastTaker, fled);
    }
    return false;
  }

  // The second half: whatever battles are left, then the reckoning. A garrison nobody answered for
  // stands. A defender facing several armies splits its garrison between them, then the victors fight
  // it out for the province.
  function finishResolve(G) {
    var P = G.pending, lastTaker = P ? P.lastTaker : {};
    if (P) { P.queue = []; runSieges(G); }
    G.pending = null;
    dealEarned(G);
    G.order.forEach(function (f) {
      if (G.factions[f].alive && size(G, f) === 0) eliminate(G, f, lastTaker[f] || REBELS);
    });
    checkVictory(G);
  }

  // Whether the garrison of t can fall back from the armies atk, where to, and what it costs:
  // retreatToll of its men times the attackers' chance of winning. attacked lists every province
  // under attack this turn; nobody falls back into one of those.
  function retreatOption(G, t, atk, attacked) {
    var d = t.owner, all = {}, qm = 0, n = 0;
    atk.forEach(function (a) { addArmy(all, a.u); qm += a.men * a.q; n += a.men; });
    var p = t.men ? assaultOdds(G, all, n ? qm / n : 0, t, atk.length ? atk[0].f : null).chance : 1;
    var outs = d === REBELS || !t.men ? [] : t.adj.filter(function (j) { var q = G.provinces[j]; return q.owner === d && attacked.indexOf(j) < 0; });
    outs.sort(function (a, b) { return (t.u.lead ? roadsOut(G, d, b) - roadsOut(G, d, a) : 0) || G.provinces[b].men - G.provinces[a].men || G.provinces[b].wealth - G.provinces[a].wealth; });
    var share = CFG.retreatToll * p, kept = outs.length ? takeLosses(t.u, share, retreatWeights()) : copyArmy(t.u), left = total(kept);
    return { can: outs.length > 0, p: p, share: share, outs: outs, to: outs.length ? outs[0] : null, lost: t.men - left, left: left, keptU: kept };
  }
  function aiRetreats(G, t, r) {
    if (r.can && t.u.lead) return r.p >= gene(G, t.owner, 'leaderFlee');   // the leader is not risked on poor odds
    return r.can && t.men >= 3 && r.p >= gene(G, t.owner, 'aiRetreatOdds');
  }
  // The garrison of t marches out to province `to` before the attackers arrive, paying the toll on the road.
  function retreat(G, t, atk, to, attacked) {
    var r = retreatOption(G, t, atk, attacked);
    if (!r.can) return null;
    if (r.outs.indexOf(to) < 0) to = r.to;
    var dest = G.provinces[to], before = t.men, u0 = copyArmy(t.u);
    merge(dest, r.keptU, t.q);
    t.u = {}; t.fresh = {}; syncMen(t);
    return { to: to, men: before, u: u0, left: r.left, lost: r.lost };
  }

  function siege(G, t, atk, lastTaker, fled) {
    var d = t.owner, Fd = G.factions[d], g = t.men, lines = [];
    var who = [d].concat(atk.map(function (a) { return a.f; }));
    var defMen0 = g, defU0 = copyArmy(t.u);
    atk.forEach(function (a) { a.arrived = a.men; a.arrivedU = copyArmy(a.u); a.vs = attackStrength(a.u, a.q, t.u, boostOf(G, a.f)); });
    atk.sort(function (a, b) { return b.vs - a.vs; });
    var total0 = atk.reduce(function (s, a) { return s + a.vs; }, 0);
    // Split the garrison in proportion to each attacker's strength.
    var shares = atk.map(function (a) { return total0 ? Math.floor(g * a.vs / total0) : 0; });
    var left = g - shares.reduce(function (s, x) { return s + x; }, 0);
    for (var i = 0; left > 0; i = (i + 1) % shares.length, left--) shares[i]++;
    var pool = copyArmy(t.u);
    var shareU = shares.map(function (n) { var s = drawArmy(pool, n); subArmy(pool, s); return s; });

    var defSurv = {}, defWon = false, victors = [];
    atk.forEach(function (a, i) {
      var su = shareU[i], share = total(su), Fa = G.factions[a.f];
      var r = fight(G, attackStrength(a.u, a.q, su, boostOf(G, a.f)), defendStrength(su, t.q, a.u, boostOf(G, d)) * wall(t));
      a.chance = r.p;
      if (r.win) {
        var m0 = a.men;
        if (share > 0) { a.u = takeLosses(a.u, r.loss); a.men = total(a.u); }
        victors.push(a);
        Fa.battlesWon++; if (Fd) Fd.battlesLost++;
        if (a.u.lead && (share > 0 || fled)) cardEarned(G, a.f, d, t.i);   // a garrison that fell back before the leader counts as beaten
        if (su.lead && d !== REBELS) leaderFalls(G, d, 1 - r.p, t.i, [], a.f, t.i);
        if (atk.length > 1) lines.push(share ? fname(G, a.f) + ' (' + m0 + ') beat ' + men(share, 'defender') + ' and lost ' + (m0 - a.men) + '.' : fname(G, a.f) + ' (' + m0 + ') met no defenders.');
      } else {
        defWon = true;
        addArmy(defSurv, takeLosses(su, r.loss));
        Fa.battlesLost++; if (Fd) { Fd.battlesWon++; changeRel(G, d, a.f, -4); if (su.lead) cardEarned(G, d, a.f, t.i); }
        if (atk.length > 1) lines.push(fname(G, a.f) + ' (' + a.men + ') were destroyed by ' + men(share, 'defender') + '.');
        var al = a.u.lead;
        a.u = {}; a.men = 0;
        if (al) leaderFalls(G, a.f, r.p, t.i, a.from.map(function (s) { return s.p; }), d, t.i);
      }
    });

    // Victors (the defender too, if it won any battle) fight for the province.
    var champ = defWon ? { f: d, u: defSurv, men: total(defSurv), q: t.q, defender: true } : victors.shift();
    victors.forEach(function (a) {
      if (a.f !== champ.f && !hostile(G, a.f, champ.f) && allied(G, a.f, champ.f)) {
        // Allies don't fight each other: the smaller army goes home.
        var stay = strengthOf(a.u, a.q) > strengthOf(champ.u, champ.q) && !champ.defender ? a : champ;
        var go = stay === a ? champ : a;
        sendHome(G, go);
        lines.push(fname(G, go.f) + ' left ' + t.name + ' to their allies.');
        champ = stay;
        return;
      }
      var foe = champ.f;
      var cs = champ.defender ? defendStrength(champ.u, champ.q, a.u, boostOf(G, champ.f)) * wall(t) : attackStrength(champ.u, champ.q, a.u, boostOf(G, champ.f));
      var r = fight(G, attackStrength(a.u, a.q, champ.u, boostOf(G, a.f)), cs);
      if (r.win) {
        lines.push(fname(G, a.f) + ' (' + a.men + ') then beat ' + fname(G, champ.f) + ' (' + champ.men + ').');
        a.u = takeLosses(a.u, r.loss); a.men = total(a.u);
        var oc = champ; champ = a;
        if (a.u.lead) cardEarned(G, a.f, oc.f, t.i);
        if (oc.u.lead && oc.f !== REBELS) leaderFalls(G, oc.f, 1 - r.p, t.i, oc.defender ? [] : oc.from.map(function (s) { return s.p; }), a.f, t.i);
      } else {
        lines.push(fname(G, champ.f) + ' (' + champ.men + ') then beat ' + fname(G, a.f) + ' (' + a.men + ').');
        champ.u = takeLosses(champ.u, r.loss); champ.men = total(champ.u);
        if (champ.u.lead && champ.f !== REBELS) cardEarned(G, champ.f, a.f, t.i);
        var bl = a.u.lead; a.u = {}; a.men = 0;
        if (bl) leaderFalls(G, a.f, r.p, t.i, a.from.map(function (s) { return s.p; }), champ.f, t.i);
      }
      // Rivals at peace who clash over the same prize resent it.
      if (foe !== REBELS && !atWar(G, a.f, foe)) { changeRel(G, a.f, foe, -10); changeRel(G, foe, a.f, -10); }
    });

    var atkMen = atk.map(function (a) { return a.start; });
    var names = atk.map(function (a) { return fname(G, a.f) + ' (' + a.start + ')'; }).join(' and ');
    var text, kind;
    if (champ.defender) {
      t.u = champ.u; syncMen(t);
      kind = 'repulse';
      text = fname(G, d) + ' held ' + t.name + ' against ' + names + ' (' + defMen0 + ' defenders).';
    } else {
      var f = champ.f, Fa = G.factions[f];
      if (d !== REBELS) { t.prev = d; t.prevTurn = G.turn; }
      t.owner = f; t.u = champ.u; t.q = champ.q; t.fresh = {}; syncMen(t); t.level = Math.max(1, t.level - 1);
      t.unrest = CFG.unrestTurns;
      Fa.captured++; Fa.lastGain[d] = G.turn;
      if (Fd) { Fd.lost++; Fd.lastLoss[f] = G.turn; changeRel(G, d, f, -10); }
      lastTaker[d] = f;
      kind = 'capture';
      // When the garrison fell back from several attackers, the province was not won unopposed: they fought each other for it.
      var rivals = atk.filter(function (a) { return a !== champ; }).map(function (a) { return fname(G, a.f) + ' (' + a.start + ')'; }).join(' and ');
      var gone = fled ? ', and ' + (fled.left === fled.men ? (fled.men === 1 ? 'their 1 man' : 'all ' + fled.men + ' of their men') : fled.left + ' of their ' + fled.men + (fled.men === 1 ? ' man' : ' men')) + ' arrived.' : '';
      text = fled && atk.length > 1 ? fname(G, f) + ' (' + champ.start + ') took ' + t.name + ' after a battle with ' + rivals + '. ' + fname(G, d) + ' had fallen back to ' + G.provinces[fled.to].name + ' without a fight' + gone
        : fled ? fname(G, f) + ' took ' + t.name + ' unopposed: ' + fname(G, d) + ' fell back to ' + G.provinces[fled.to].name + gone
        : fname(G, f) + ' took ' + t.name + ' from ' + fname(G, d) + (atk.length > 1 ? ' after a ' + (atk.length + 1) + '-way battle: ' + names + ' against ' + men(defMen0, 'defender') : ' (' + atkMen[0] + ' vs ' + defMen0 + ')') + '.';
    }
    var quiet = kind === 'repulse' && d === REBELS && atk.length === 1 && atkMen[0] < 6;
    if (!quiet) log(G, kind, text, who, t.i);
    G.reports.push({ type: kind, who: who, where: t.i, text: text, lines: lines, winner: t.owner, loser: kind === 'capture' ? d : null,
      armies: atk.map(function (a) { return { f: a.f, to: t.i, men: a.start, u: a.startU, arrived: a.arrived, arrivedU: a.arrivedU, left: a.men, leftU: copyArmy(a.u), chance: a.chance, from: a.from, back: a.back || null }; }), defMen: fled ? fled.men : defMen0, defU: fled ? fled.u : defU0, fled: fled || null,
      before: { owner: d, men: fled ? fled.men : defMen0 }, after: { owner: t.owner, men: t.men, u: copyArmy(t.u) }, seen: G.was ? G.was.men[t.i] : null });
  }

  function sendHome(G, a) {
    var home = a.from.map(function (s) { return G.provinces[s.p]; }).filter(function (p) { return p.owner === a.f; })[0];
    var n = a.men;
    if (home) merge(home, a.u, a.q);
    a.back = home ? { p: home.i, men: n } : null;   // for the turn's record: where the army went
    a.u = {}; a.men = 0;
  }

  // ---------- fortune cards ----------
  // Each court that plays cards picks one of CFG.cardOffer at the start. Afterwards every battle its leader
  // fights and wins, against a court or the rebels, offers another choice of CFG.cardOffer, and so does a province
  // whose garrison fell back before his attack. A card picked goes into the court's hand, which holds at most CFG.handMax.
  // Cards come in three sorts (CARD_SORT):
  //   tactic  played when you choose, then gone;
  //   timed   played when you choose, then works for a number of turns, freeing its place in the hand;
  //   edict   works for as long as it is held, and takes up a place in the hand while it does.
  // F.held: the cards in hand. F.hand: the cards played, the timed ones counting down (left).
  var CARD_TYPES = ['land', 'garrison', 'gold', 'boost', 'ally', 'troops', 'charter', 'guild', 'guard', 'pilgrim', 'merc',
    'tithe', 'plague', 'truce', 'harvest', 'fortify', 'crusade', 'masons', 'drill'];
  var RARITIES = ['common', 'uncommon', 'rare', 'legendary'];
  var CARD_RARITY = { gold: 'common', troops: 'common', garrison: 'common', ally: 'common', tithe: 'common', plague: 'common',
    pilgrim: 'uncommon', merc: 'uncommon', boost: 'uncommon', harvest: 'uncommon', fortify: 'uncommon', masons: 'uncommon',
    guard: 'rare', guild: 'rare', land: 'rare', crusade: 'rare', drill: 'rare', truce: 'rare', charter: 'legendary' };
  var CARD_SORT = { land: 'tactic', garrison: 'tactic', gold: 'tactic', ally: 'tactic', troops: 'tactic', plague: 'tactic', truce: 'tactic',
    pilgrim: 'timed', merc: 'timed', harvest: 'timed', fortify: 'timed', crusade: 'timed',
    boost: 'edict', charter: 'edict', guild: 'edict', guard: 'edict', tithe: 'edict', masons: 'edict', drill: 'edict' };
  var CARD_NAMES = { land: 'Land', garrison: 'Garrison', gold: 'Treasury', boost: 'Better troops', ally: 'Alliance', troops: 'Troops', charter: 'Royal charter', guild: 'Armourers’ guild', guard: 'Royal bodyguard', pilgrim: 'Pilgrim road', merc: 'Mercenary company',
    tithe: 'Church tithes', plague: 'Poisoned wells', truce: 'Papal truce', harvest: 'Bountiful harvest', fortify: 'Hold the walls', crusade: 'Holy war', masons: 'Master masons', drill: 'Drill sergeants' };
  // How many turns each timed card works for, once played.
  function cardTurns(t) { return { pilgrim: CFG.cardPilgrimTurns, merc: CFG.cardMercTurns, harvest: CFG.cardHarvestTurns, fortify: CFG.cardFortifyTurns, crusade: CFG.cardCrusadeTurns }[t] || 0; }
  function sortOf(c) { return CARD_SORT[c.type] || 'tactic'; }
  // Card levels: a card taken while the same card is held merges into it, one level up, without a new place in the hand.
  // Land, alliances and truces never merge.
  var NO_MERGE = { land: 1, ally: 1, truce: 1 };
  function cardLv(c) { return c.lv || 1; }
  // The held card that c would merge into, as an index into F.held, or null.
  function mergeTarget(G, f, c) {
    if (NO_MERGE[c.type]) return null;
    var hs = G.factions[f].held || [];
    for (var i = 0; i < hs.length; i++) if (hs[i].type === c.type && (hs[i].k || null) === (c.k || null) && cardLv(hs[i]) < CFG.cardLevelMax) return i;
    return null;
  }
  // Cards of gold and men grow with the realm: by income over CFG.cardScaleIncome, never below their base.
  function cardScale(G, f) { return Math.max(1, income(G, f) / CFG.cardScaleIncome); }
  // The size of card c for f now: gold, men or gold a turn for cards of gold and men (by level and the realm's
  // income; pilgrim roads and mercenaries keep the size they had when played), a share for the rest (by level).
  function cardSize(G, f, c) {
    var lv = cardLv(c), s = cardScale(G, f);
    if (c.type === 'gold') return Math.round(CFG.cardGold * s * lv);
    if (c.type === 'garrison') return Math.round(CFG.cardGarrison * s * lv);
    if (c.type === 'troops') return Math.round(CFG.cardTroopGold * s * lv);
    if (c.type === 'pilgrim') return c.amt != null ? c.amt : Math.round(CFG.cardPilgrim * s * lv);
    if (c.type === 'merc') return c.amt != null ? c.amt : Math.round(CFG.cardMerc * s * lv);
    if (c.type === 'tithe') return Math.round(CFG.cardTithe * s * lv);
    if (c.type === 'charter') return CFG.cardCharter * lv;
    if (c.type === 'boost') return CFG.cardBoost * lv;
    if (c.type === 'masons') return CFG.cardMasons * lv;
    if (c.type === 'drill') return CFG.cardDrill * lv;
    if (c.type === 'fortify') return CFG.cardFortify * lv;
    if (c.type === 'crusade') return CFG.cardCrusade * lv;
    if (c.type === 'harvest') return CFG.cardHarvest * lv;
    if (c.type === 'guild') return 1 - Math.pow(1 - CFG.cardGuild, lv);
    if (c.type === 'guard') return 1 - Math.pow(1 - CFG.cardGuard, lv);
    if (c.type === 'plague') return 1 - Math.pow(1 - CFG.cardPlague, lv);
    return 0;
  }
  function cardPct(x) { return Math.round(x * 100) + '%'; }
  function rarityOf(c) { return CARD_RARITY[c.type] || 'common'; }
  function cardsOn(G, f) { var F = G.factions[f]; return !!(G.cards && F && F.alive && (F.isPlayer || G.cards.all)); }
  // Whether f chooses its own cards: the player does; the computer courts choose at once.
  function choosesCards(G, f) { return f === G.player && G.factions[f].isPlayer; }
  // Every card f could be given now, by type. The land card names one rebel province on f's border.
  function cardPool(G, f, start) {
    var F = G.factions[f], pool = {};
    if (start) {
      var land = [];
      G.provinces.forEach(function (p) { if (p.owner === REBELS && p.adj.some(function (j) { return G.provinces[j].owner === f; })) land.push(p.i); });
      if (land.length) pool.land = [{ type: 'land', p: land[Math.floor(G.rand() * land.length)] }];
    }
    pool.garrison = [{ type: 'garrison' }];
    pool.gold = [{ type: 'gold' }];
    pool.boost = KINDS.filter(function (k) { return canRaise(F, k); }).map(function (k) { return { type: 'boost', k: k }; });
    var full = allies(G, f).length >= CFG.maxAllies;
    pool.ally = full ? [] : G.order.filter(function (o) {
      return o !== f && G.factions[o].alive && !(G.factions[o].isPlayer && !G.factions[f].isPlayer) && !allied(G, f, o) && !atWar(G, f, o) && allies(G, o).length < CFG.maxAllies;
    }).map(function (o) { return { type: 'ally', f: o }; });
    pool.troops = KINDS.filter(function (k) { return canRaise(F, k); }).map(function (k) { return { type: 'troops', k: k }; });
    pool.charter = [{ type: 'charter' }];
    var cheapHeld = {}; (F.held || []).forEach(function (h) { if (h.type === 'guild' && cardLv(h) >= CFG.cardLevelMax) cheapHeld[h.k] = 1; });
    pool.guild = KINDS.filter(function (k) { return k !== 'peas' && canRaise(F, k) && !cheapHeld[k]; }).map(function (k) { return { type: 'guild', k: k }; });
    ['guard', 'pilgrim', 'merc', 'tithe', 'plague', 'truce', 'harvest', 'fortify', 'crusade', 'masons', 'drill'].forEach(function (t) { pool[t] = [{ type: t }]; });
    return pool;
  }
  // n cards of different types: each draws a rarity by CFG.cardOdds (among the rarities with a card left),
  // then a type of that rarity, then the card within the type.
  function drawCards(G, f, n, start) {
    var pool = cardPool(G, f, start), out = [], used = {};
    for (var i = 0; i < n; i++) {
      var tiers = {}, sum = 0;
      CARD_TYPES.forEach(function (t) { if (pool[t] && pool[t].length && !used[t]) (tiers[CARD_RARITY[t]] = tiers[CARD_RARITY[t]] || []).push(t); });
      var have = RARITIES.filter(function (r) { return tiers[r]; });
      if (!have.length) break;
      have.forEach(function (r) { sum += CFG.cardOdds[r]; });
      var x = G.rand() * sum, r = have[have.length - 1];
      for (var j = 0; j < have.length; j++) { x -= CFG.cardOdds[have[j]]; if (x < 0) { r = have[j]; break; } }
      var t = tiers[r][Math.floor(G.rand() * tiers[r].length)], list = pool[t];
      used[t] = true; out.push(list[Math.floor(G.rand() * list.length)]);
    }
    return out;
  }
  // The edicts held and the timed cards still running, written into the fields the rest of the rules read:
  // F.boost (per kind, plus _att and _def for the whole army), F.cheap, F.guard and F.charter.
  function recalcCards(G, f) {
    var F = G.factions[f], bo = {}, cheap = {}, guard = 0, charter = 0;
    function add(k, x) { bo[k] = (bo[k] || 0) + x; }
    (F.held || []).forEach(function (h) {
      if (h.type === 'boost') add(h.k, cardSize(G, f, h));
      else if (h.type === 'guild') cheap[h.k] = 1 - (1 - (cheap[h.k] || 0)) * (1 - cardSize(G, f, h));
      else if (h.type === 'guard') guard += cardLv(h);
      else if (h.type === 'charter') charter += cardSize(G, f, h);
      else if (h.type === 'masons') add('_def', cardSize(G, f, h));
      else if (h.type === 'drill') add('_att', cardSize(G, f, h));
    });
    (F.hand || []).forEach(function (h) {
      if (!(h.left > 0)) return;
      if (h.type === 'crusade') add('_att', cardSize(G, f, h));
      else if (h.type === 'fortify') add('_def', cardSize(G, f, h));
    });
    F.boost = bo; F.cheap = cheap; F.guard = guard; F.charter = charter;
  }
  // The timed cards' and the edicts' effects at the start of each turn: gold, men, and the countdown.
  function lastingCards(G, f) {
    var F = G.factions[f];
    (F.held || []).forEach(function (h) { if (h.type === 'tithe') F.gold += cardSize(G, f, h); });
    (F.hand || []).forEach(function (h) {
      if (!(h.left > 0)) return;
      if (h.type === 'pilgrim') F.gold += cardSize(G, f, h);
      else if (h.type === 'merc') { var m = musterAt(G, f); if (m) merge(m, mercCard(G, f, cardSize(G, f, h)), F.tech); }
      else if (h.type === 'harvest') F.gold += Math.round(income(G, f) * cardSize(G, f, h));
      h.left--;
    });
    recalcCards(G, f);
  }
  function mercCard(G, f, n) { return mixArmy(presetMix(G, f, 'balanced'), n == null ? CFG.cardMerc : n); }
  // Whether a played card still works: timed cards do, while their turns last; an alliance while it holds.
  // An edict in hand always works.
  function cardActive(G, f, h) {
    if (CARD_SORT[h.type] === 'timed') return h.left > 0;
    if (h.type === 'ally') return G.factions[h.f].alive && allied(G, f, h.f);
    return CARD_SORT[h.type] === 'edict';
  }
  // Where new men join: the leader's province, else the strongest one.
  function musterAt(G, f) {
    var i = leaderAt(G, f);
    if (i != null) return G.provinces[i];
    var best = null; owned(G, f).forEach(function (p) { if (!best || p.men > best.men) best = p; });
    return best;
  }
  function troopsCard(G, f, k, c) { var F = G.factions[f]; var u = {}; u[k] = Math.max(1, Math.floor(cardSize(G, f, c || { type: 'troops' }) / unitCost(F, k))); return u; }
  function garrisonCard(G, f, c) { return mixArmy(presetMix(G, f, 'balanced'), cardSize(G, f, c || { type: 'garrison' })); }
  // The plague's target: the biggest garrison of a court at war with f on f's border.
  function plagueTarget(G, f) {
    var best = null;
    G.provinces.forEach(function (p) {
      if (p.owner === REBELS || p.owner === f || !atWar(G, f, p.owner) || !(p.men > 0)) return;
      if (!p.adj.some(function (j) { return G.provinces[j].owner === f; })) return;
      if (!best || p.men > best.men) best = p;
    });
    return best;
  }
  // The papal truce's target: the strongest court at war with f (never the player, for a computer court).
  function truceTarget(G, f) {
    var best = null, bs = 0;
    G.order.forEach(function (o) {
      if (o === f || !G.factions[o].alive || !atWar(G, f, o)) return;
      var s = factionStrength(G, o); if (best == null || s > bs) { best = o; bs = s; }
    });
    return best;
  }
  // Why card c cannot be played by f now, or '' when it can.
  function cannotPlay(G, f, c) {
    if (sortOf(c) === 'edict') return 'Works while held';
    if (c.type === 'land' && G.provinces[c.p].owner !== REBELS) return G.provinces[c.p].name + ' is no longer held by rebels';
    if ((c.type === 'garrison' || c.type === 'troops' || c.type === 'merc') && !musterAt(G, f)) return 'Nowhere for the men to gather';
    if (c.type === 'ally') {
      if (!G.factions[c.f].alive) return fname(G, c.f) + ' are gone';
      if (atWar(G, f, c.f)) return 'You are at war with ' + fname(G, c.f).replace(/^The /, 'the ');
      if (allied(G, f, c.f)) return 'Already allied';
      if (allies(G, f).length >= CFG.maxAllies || allies(G, c.f).length >= CFG.maxAllies) return 'No room for another alliance';
    }
    if (c.type === 'plague' && !plagueTarget(G, f)) return 'No enemy at war with you on your border';
    if (c.type === 'truce' && truceTarget(G, f) == null) return 'You are at war with nobody';
    return '';
  }
  // A card in words.
  function cardText(G, f, c) {
    var F = G.factions[f];
    if (c.type === 'land') return 'Take ' + G.provinces[c.p].name + ' from the rebels, with your troops spread across all your provinces';
    if (c.type === 'garrison') return 'A garrison of ' + describe(garrisonCard(G, f, c));
    if (c.type === 'gold') return cardSize(G, f, c) + ' gold';
    if (c.type === 'boost') return UNITS[c.k].name + ' fight ' + cardPct(cardSize(G, f, c)) + ' harder while held';
    if (c.type === 'ally') return 'An alliance with ' + fname(G, c.f).replace(/^The /, 'the ');
    if (c.type === 'troops') return describe(troopsCard(G, f, c.k, c)) + ', ' + cardSize(G, f, c) + ' gold’s worth';
    if (c.type === 'charter') return 'Another ' + cardSize(G, f, c) + ' of land free of tax while held';
    if (c.type === 'guild') return UNITS[c.k].name + ' cost ' + cardPct(cardSize(G, f, c)) + ' less to raise while held';
    if (c.type === 'guard') return 'While held, your leader gets away from ' + cardPct(cardSize(G, f, c)) + ' of the defeats he would fall in';
    if (c.type === 'pilgrim') return cardSize(G, f, c) + ' gold a turn for ' + CFG.cardPilgrimTurns + ' turns';
    if (c.type === 'merc') return describe(mercCard(G, f, cardSize(G, f, c))) + ' join your leader each turn for ' + CFG.cardMercTurns + ' turns';
    if (c.type === 'tithe') return cardSize(G, f, c) + ' gold a turn while held';
    if (c.type === 'plague') { var t = plagueTarget(G, f); return 'The biggest enemy garrison on your border loses ' + cardPct(cardSize(G, f, c)) + ' of its men' + (t ? ' (now ' + t.name + ')' : ''); }
    if (c.type === 'truce') { var o = truceTarget(G, f); return 'Peace with the strongest court you are at war with' + (o != null ? ' (now ' + fname(G, o).replace(/^The /, 'the ') + ')' : ''); }
    if (c.type === 'harvest') return cardPct(cardSize(G, f, c)) + ' more income for ' + CFG.cardHarvestTurns + ' turns';
    if (c.type === 'fortify') return 'Every garrison defends ' + cardPct(cardSize(G, f, c)) + ' harder for ' + CFG.cardFortifyTurns + ' turns';
    if (c.type === 'crusade') return 'Every army attacks ' + cardPct(cardSize(G, f, c)) + ' harder for ' + CFG.cardCrusadeTurns + ' turns';
    if (c.type === 'masons') return 'Every garrison defends ' + cardPct(cardSize(G, f, c)) + ' harder while held';
    if (c.type === 'drill') return 'Every army attacks ' + cardPct(cardSize(G, f, c)) + ' harder while held';
    return '';
  }
  // The effect of a tactic or timed card played by f. Returns what it did in words, or '' if it could not be played.
  function cardEffect(G, f, c) {
    var F = G.factions[f], text = '', at = null, other = null;
    if (cannotPlay(G, f, c)) return null;
    if (c.type === 'land') {
      var t = G.provinces[c.p];
      t.owner = f; t.u = {}; t.q = F.tech; t.fresh = {}; syncMen(t);
      // Every man but the leader is shared out evenly across the realm, the new province included.
      var mine = owned(G, f), pool = {}, qm = 0, n = 0;
      mine.forEach(function (p) { var lead = p.u.lead; delete p.u.lead; qm += p.q * total(p.u); n += total(p.u); addArmy(pool, p.u); p.u = lead ? { lead: 1 } : {}; });
      var q = n ? qm / n : F.tech, each = Math.floor(n / mine.length), extra = n - each * mine.length;
      mine.sort(function (a, b) { return b.wealth - a.wealth; }).forEach(function (p, k) {
        var part = drawArmy(pool, each + (k < extra ? 1 : 0)); subArmy(pool, part); addArmy(p.u, part); p.q = q; syncMen(p);
      });
      text = 'took ' + t.name + ' from the rebels'; at = t.i;
    } else if (c.type === 'garrison' || c.type === 'troops') {
      var u = c.type === 'garrison' ? garrisonCard(G, f, c) : troopsCard(G, f, c.k, c), m = musterAt(G, f);
      merge(m, u, F.tech);
      text = 'gained ' + describe(u) + ' at ' + m.name; at = m.i;
    } else if (c.type === 'gold') { var gg = cardSize(G, f, c); F.gold += gg; text = 'gained ' + gg + ' gold'; }
    else if (c.type === 'ally') {
      if (!formAlliance(G, f, c.f)) return null;
      text = 'won an alliance with ' + fname(G, c.f).replace(/^The /, 'the ');
    } else if (c.type === 'plague') {
      var pt = plagueTarget(G, f), lost = 0;
      var share = cardSize(G, f, c);
      for (var k in pt.u) if (k !== 'lead' && pt.u[k] > 0) { var d = Math.round(pt.u[k] * share); pt.u[k] -= d; lost += d; if (!pt.u[k]) delete pt.u[k]; }
      syncMen(pt);
      text = 'poisoned the wells of ' + pt.name + ': ' + lost + (lost === 1 ? ' man' : ' men') + ' of ' + fname(G, pt.owner).replace(/^The /, 'the ') + ' died'; at = pt.i;
    } else if (c.type === 'truce') {
      var o = truceTarget(G, f);
      if (!makePeace(G, f, o)) return null;
      other = o;
      text = 'won a papal truce: peace with ' + fname(G, o).replace(/^The /, 'the ');
    }
    else if (c.type === 'pilgrim') { c.amt = cardSize(G, f, c); text = 'opened a pilgrim road: ' + c.amt + ' gold a turn for ' + CFG.cardPilgrimTurns + ' turns'; }
    else if (c.type === 'merc') { c.amt = cardSize(G, f, c); text = 'hired a mercenary company: ' + describe(mercCard(G, f, c.amt)) + ' a turn for ' + CFG.cardMercTurns + ' turns'; }
    else if (c.type === 'harvest') text = 'brought in a bountiful harvest: ' + cardPct(cardSize(G, f, c)) + ' more income for ' + CFG.cardHarvestTurns + ' turns';
    else if (c.type === 'fortify') text = 'manned the walls: every garrison defends ' + cardPct(cardSize(G, f, c)) + ' harder for ' + CFG.cardFortifyTurns + ' turns';
    else if (c.type === 'crusade') text = 'proclaimed a holy war: every army attacks ' + cardPct(cardSize(G, f, c)) + ' harder for ' + CFG.cardCrusadeTurns + ' turns';
    return { text: text, at: at, other: other };
  }
  function edictText(G, f, c) {
    if (c.type === 'boost') return 'made their ' + UNITS[c.k].name.toLowerCase() + ' fight ' + cardPct(cardSize(G, f, c)) + ' harder';
    if (c.type === 'charter') return 'won a royal charter: the first ' + taxFreeOf(G, f) + ' of their land is free of tax';
    if (c.type === 'guild') return 'founded an armourers’ guild: their ' + UNITS[c.k].name.toLowerCase() + ' cost ' + cardPct(cardSize(G, f, c)) + ' less';
    if (c.type === 'guard') return 'raised a royal bodyguard';
    if (c.type === 'tithe') return 'levied church tithes: ' + cardSize(G, f, c) + ' gold a turn';
    if (c.type === 'masons') return 'hired master masons: every garrison defends ' + cardPct(cardSize(G, f, c)) + ' harder';
    if (c.type === 'drill') return 'hired drill sergeants: every army attacks ' + cardPct(cardSize(G, f, c)) + ' harder';
    return '';
  }
  function heldCard(G, c, where) {
    var h = { type: c.type, turn: G.turn, rarity: rarityOf(c), id: (G.cardSeq = (G.cardSeq || 0) + 1) };
    if (c.k) h.k = c.k; if (c.f) h.f = c.f; if (c.p != null) h.p = c.p; if (where != null) h.won = G.provinces[where].name;
    return h;
  }
  function wonPrefix(G, f, where) { var F = G.factions[f]; return where != null ? (F.leader || 'The king') + '’s victory at ' + G.provinces[where].name + ' brought ' + fname(G, f).replace(/^The /, 'the ') + ' a card: ' : ''; }
  // Card c joins f's hand. drop: the index of a held card to throw away first, when the hand is full.
  // Returns false when the hand is full and nothing was dropped.
  function takeCard(G, f, c, where, drop) {
    var F = G.factions[f]; F.held = F.held || [];
    var mi = mergeTarget(G, f, c);
    if (mi != null) {
      var mh = F.held[mi]; mh.lv = cardLv(mh) + 1; F.cards = (F.cards || 0) + 1;
      if (where != null) mh.won = G.provinces[where].name;
      recalcCards(G, f);
      if (sortOf(mh) === 'edict') mh.text = edictText(G, f, mh);
      log(G, 'card', (wonPrefix(G, f, where) || fname(G, f) + ' drew a card: ') + CARD_NAMES[c.type].toLowerCase() + ', merged into the one they hold, now level ' + mh.lv + '.', [f], where);
      return true;
    }
    if (F.held.length >= CFG.handMax) {
      if (drop == null || !F.held[drop]) return false;
      discardCard(G, f, drop, true);
    }
    var h = heldCard(G, c, where);
    F.held.push(h); F.cards = (F.cards || 0) + 1;
    if (sortOf(c) === 'edict') {
      recalcCards(G, f);
      h.text = edictText(G, f, c);
      log(G, 'card', (wonPrefix(G, f, where) ? wonPrefix(G, f, where) + 'they ' : fname(G, f) + ' ') + h.text + '.', [f], where);
    } else log(G, 'card', (wonPrefix(G, f, where) || fname(G, f) + ' drew a card: ') + CARD_NAMES[c.type].toLowerCase() + ', held to play.', [f], where);
    return true;
  }
  // f plays the card at index i of its hand. Returns false when it cannot be played now.
  function playCard(G, f, i) {
    var F = G.factions[f], c = (F.held || [])[i];
    if (!c || sortOf(c) === 'edict') return false;
    var r = cardEffect(G, f, c);
    if (!r) return false;
    F.held.splice(i, 1);
    c.text = r.text; c.played = G.turn;
    if (sortOf(c) === 'timed') c.left = cardTurns(c.type);
    (F.hand = F.hand || []).push(c);
    recalcCards(G, f);
    log(G, 'card', fname(G, f) + ' played a card: they ' + r.text + '.', c.type === 'ally' ? [f, c.f] : r.other != null ? [f, r.other] : [f], r.at);
    return true;
  }
  // f throws away the card at index i of its hand (an edict stops working).
  function discardCard(G, f, i, quiet) {
    var F = G.factions[f], c = (F.held || [])[i];
    if (!c) return false;
    F.held.splice(i, 1);
    recalcCards(G, f);
    if (!quiet || sortOf(c) === 'edict') log(G, 'card', fname(G, f) + ' gave up a card: ' + CARD_NAMES[c.type].toLowerCase() + '.', [f]);
    return true;
  }
  // The player's choices, one at a time: G.offer is the choice now (the cards), G.offerWhere the battle that
  // earned it (null at the start), G.offerQueue the choices still to come.
  function queueOffer(G, cards, where) {
    if (!cards.length) return;
    if (G.offer) (G.offerQueue = G.offerQueue || []).push({ cards: cards, where: where });
    else { G.offer = cards; G.offerWhere = where; }
  }
  function nextOffer(G) {
    var q = G.offerQueue || [], n = q.shift();
    G.offer = n ? n.cards : null; G.offerWhere = n ? n.where : null;
  }
  // The start: the player is offered cards to pick from; a computer court picks at once.
  function startCards(G) {
    G.order.forEach(function (f) {
      if (!cardsOn(G, f)) return;
      var offer = drawCards(G, f, CFG.cardOffer, true);
      if (choosesCards(G, f)) queueOffer(G, offer, null);
      else aiTakeCard(G, f, offer, null);
    });
  }
  // The player picks card k of the choice now. drop: a held card to throw away when the hand is full.
  // Returns 'full' when the hand is full and nothing was dropped.
  function pickCard(G, k, drop) {
    if (!G.offer || !G.offer[k]) return false;
    var F = G.factions[G.player];
    if ((F.held || []).length >= CFG.handMax && mergeTarget(G, G.player, G.offer[k]) == null && (drop == null || !F.held[drop])) return 'full';
    var c = G.offer[k], where = G.offerWhere;
    nextOffer(G);
    return takeCard(G, G.player, c, where, drop);
  }
  // The player turns the choice down for a little gold.
  function skipOffer(G) {
    if (!G.offer) return false;
    var F = G.factions[G.player];
    F.gold += CFG.cardSkipGold;
    log(G, 'card', fname(G, G.player) + ' turned down a card for ' + CFG.cardSkipGold + ' gold.', [G.player]);
    nextOffer(G);
    return true;
  }
  // A leader's victory over another court: a choice of cards at the end of the battles.
  function cardEarned(G, f, foe, where) {
    if ((foe === REBELS && !CFG.cardRebels) || !cardsOn(G, f)) return;
    G.cardDue.push({ f: f, foe: foe, where: where });
    if (typeof CPROBE !== 'undefined' && !G.clone) CPROBE.ev.push({ f: f, t: G.turn, r: foe === REBELS ? 1 : 0, pl: foe === G.player ? 1 : 0 });
  }
  function dealEarned(G) {
    var due = G.cardDue || [];
    G.cardDue = [];
    due.forEach(function (d) {
      if (!cardsOn(G, d.f)) return;
      var offer = drawCards(G, d.f, CFG.cardOffer, false);
      if (choosesCards(G, d.f)) queueOffer(G, offer, d.where);
      else aiTakeCard(G, d.f, offer, d.where);
    });
  }
  // A card's rough worth in gold, for the computer's choice (see stages.js cardvalue).
  var CARD_WORTH = { charter: 150, guild: 110, guard: 90, pilgrim: 160, merc: 90, tithe: 70, masons: 90, drill: 110, crusade: 75, fortify: 55, harvest: 60, plague: 35, truce: 45 };
  function cardWorth(G, f, c) {
    var F = G.factions[f];
    if (c.type === 'land') return 25 + G.provinces[c.p].wealth * 8;
    var wu = !aiv(G, f, 'edictTurn'), wm = aiv(G, f, 'worth') || aiv(G, f, 'worthMen');
    if (c.type === 'garrison') return armyCost(F, garrisonCard(G, f, c)) * (wm ? CFG.aiMenWorth : 1);
    if (c.type === 'troops') return cardSize(G, f, c) * (wm ? CFG.aiMenWorth : 1);
    if (c.type === 'gold') return cardSize(G, f, c);
    // With the worth upgrade, gold a turn and tax relief are valued over aiEdictTurns turns.
    if (wu && c.type === 'tithe') return cardSize(G, f, c) * CFG.aiEdictTurns;
    if (wu && c.type === 'charter') { var fr = taxFreeOf(G, f), tb = taxBase(G, f), rt = taxRate(G), n0 = size(G, f); return Math.max(20, grossIncome(G, f) * (keepShare(tb, n0, rt, fr + cardSize(G, f, c)) - keepShare(tb, n0, rt, fr)) * CFG.aiEdictTurns); }
    if (c.type === 'boost') { var n = 0; G.provinces.forEach(function (p) { if (p.owner === f) n += p.u[c.k] || 0; }); return 20 + n * unitCost(F, c.k) * cardSize(G, f, c) * 1.5; }
    if (c.type === 'ally') return borders(G, f, c.f) ? 45 : 30;
    if (c.type === 'truce') return truceWorth(G, f);
    if (aiv(G, f, 'cardv2')) {
      if (c.type === 'drill' || c.type === 'masons') return 20 + armyWorth(G, f) * cardSize(G, f, c) * 1.5;
      if (c.type === 'crusade') return enemies(G, f).some(function (e) { return borders(G, f, e); }) ? 20 + armyWorth(G, f) * cardSize(G, f, c) * 0.6 : 25;
      if (c.type === 'fortify') return aiWants(G, f, c) ? 20 + armyWorth(G, f) * cardSize(G, f, c) * 0.5 : 20;
      if (c.type === 'guard') return 60 + 15 * Math.min(size(G, f), 14) * cardLv(c);
    }
    if (CARD_WORTH[c.type]) return CARD_WORTH[c.type] * cardLv(c) * (c.type === 'pilgrim' || c.type === 'merc' || c.type === 'tithe' ? cardScale(G, f) : 1);
    return 0;
  }
  function armyWorth(G, f) { var F = G.factions[f], v = 0; G.provinces.forEach(function (p) { if (p.owner === f) { var u = copyArmy(p.u); delete u.lead; v += armyCost(F, u); } }); return v; }
  // A papal truce for the computer: worth little in an easy war, a great deal when the strongest foe is taking its land.
  function truceWorth(G, f) {
    var o = truceTarget(G, f), F = G.factions[f];
    if (o == null) return CARD_WORTH.truce;   // at peace: kept for a war to come
    var r = factionStrength(G, o) / (factionStrength(G, f) + 1), lost = (F.lastLoss[o] || -99) > G.turn - 6;
    return Math.round(30 + 150 * clamp(r - 0.6, 0, 1.4) + (lost ? 80 : 0));
  }
  // Whether the computer wants its truce now: its strongest foe is taking its land, or it is outmatched on two fronts.
  function truceWanted(G, f) {
    var o = truceTarget(G, f), F = G.factions[f];
    if (o == null) return false;
    var r = factionStrength(G, o) / (factionStrength(G, f) + 1), lost = (F.lastLoss[o] || -99) > G.turn - 4;
    var fronts = enemies(G, f).filter(function (e) { return borders(G, f, e); }).length;
    return (lost && (r > 0.7 || fronts >= 2)) || (r > 1.3 && fronts >= 2);
  }
  // The computer's choice from a set of cards: the most valuable it can use, played at once unless it is an edict,
  // which it keeps while it has room, or in place of a weaker edict. With nothing worth taking, the gold.
  function aiPickCard(G, f, offer) {
    var best = null;
    var room = (G.factions[f].held || []).length < CFG.handMax;
    offer.forEach(function (c) { if (sortOf(c) !== 'edict' && cannotPlay(G, f, c) && !(c.type === 'truce' && room)) return; if (!best || cardWorth(G, f, c) > cardWorth(G, f, best)) best = c; });
    return best;
  }
  function aiTakeCard(G, f, offer, where) {
    var F = G.factions[f], left = offer.slice();
    if (aiv(G, f, 'nocards')) { F.gold += CFG.cardSkipGold; return; }   // a test court that turns every card down
    F.held = F.held || [];
    while (left.length) {
      var c = aiPickCard(G, f, left);
      if (!c) break;
      left.splice(left.indexOf(c), 1);
      if (sortOf(c) === 'edict') {
        var drop = null;
        if (mergeTarget(G, f, c) == null && F.held.length >= CFG.handMax) {
          var w = Infinity;
          F.held.forEach(function (h, i) { var x = cardWorth(G, f, h); if (x < w) { w = x; drop = i; } });
          if (w >= cardWorth(G, f, c)) continue;
          if (sortOf(F.held[drop]) !== 'edict' && !cannotPlay(G, f, F.held[drop]) && playCard(G, f, drop)) drop = null;   // a held card is played, not thrown away
        }
        if (typeof CPROBE !== 'undefined' && !G.clone) CPROBE.pick.push({ f: f, t: G.turn, k: c.type, lv: cardLv(c), offer: offer.map(function (x) { return x.type; }) });
        takeCard(G, f, c, where, drop);
        return;
      }
      // Tactics and timed cards: the computer plays them at once, without holding them; with the hold upgrade,
      // a card for battle waits in the hand until there is fighting.
      if (aiv(G, f, 'hold') && HOLD_FOR_WAR[c.type] && !aiWants(G, f, c) && F.held.length < CFG.handMax) { takeCard(G, f, c, where, null); return; }
      if (c.type === 'truce' && !truceWanted(G, f) && F.held.length < CFG.handMax) { takeCard(G, f, c, where, null); return; }
      var h = heldCard(G, c, where), r = cardEffect(G, f, h);
      if (!r) continue;
      h.text = r.text; h.played = G.turn;
      if (sortOf(c) === 'timed') h.left = cardTurns(c.type);
      if (typeof CPROBE !== 'undefined' && !G.clone) CPROBE.pick.push({ f: f, t: G.turn, k: c.type, lv: cardLv(c), offer: offer.map(function (x) { return x.type; }) });
      (F.hand = F.hand || []).push(h); F.cards = (F.cards || 0) + 1;
      recalcCards(G, f);
      log(G, 'card', (wonPrefix(G, f, where) ? wonPrefix(G, f, where) + 'they ' : fname(G, f) + ' ') + r.text + '.', c.type === 'ally' ? [f, c.f] : r.other != null ? [f, r.other] : [f], r.at != null ? r.at : where);
      return;
    }
    F.gold += CFG.cardSkipGold;
  }
  // Cards the computer may hold for a war: whether it wants to play c now.
  var HOLD_FOR_WAR = { crusade: 1, fortify: 1 };
  function aiWants(G, f, c) {
    if (c.type === 'crusade') return G.orders.filter(function (o) { return o.f === f && G.provinces[o.to].owner !== f && hostile(G, f, G.provinces[o.to].owner); }).length >= CFG.aiCrusadeAttacks;
    if (c.type === 'truce') return truceWanted(G, f);
    if (c.type === 'fortify') return enemies(G, f).some(function (e) { return borders(G, f, e) && factionStrength(G, e) >= CFG.aiFortifyRatio * factionStrength(G, f); });
    return true;
  }
  // After its orders, the computer plays the held cards it now wants.
  function aiPlayHeld(G, f) {
    var F = G.factions[f];
    for (var i = (F.held || []).length - 1; i >= 0; i--) { var c = F.held[i]; if (sortOf(c) !== 'edict' && !cannotPlay(G, f, c) && aiWants(G, f, c)) playCard(G, f, i); }
  }
  // Saves from before the hand: lasting cards played then become edicts held now.
  function migrateCards(G) {
    G.order.forEach(function (f) {
      var F = G.factions[f];
      if (F.held) return;
      F.held = (F.hand || []).filter(function (h) { return CARD_SORT[h.type] === 'edict'; });
      F.hand = (F.hand || []).filter(function (h) { return CARD_SORT[h.type] !== 'edict'; });
      F.held.forEach(function (h) { h.id = (G.cardSeq = (G.cardSeq || 0) + 1); });
      recalcCards(G, f);
    });
    if (G.offer && G.offerWhere === undefined) G.offerWhere = null;
    G.offerQueue = G.offerQueue || [];
  }

  // ---------- events ----------
  // Now and then something befalls Europe: the first event comes between turns eventFirst and eventFirst + eventGap,
  // each later one eventMin to eventMax turns after the last. Every event is announced eventWarn turns ahead.
  //   harvest  the harvest fails across northern or southern Europe: income there falls and garrisons dwindle.
  //   unrest   every realm of unrestMin provinces or more loses its most far-flung province to rebels,
  //            unless its leader stands there when the revolt comes.
  // G.events: { next, warn: the event announced, last: the last type, active: the events still running }.
  //   plague   breaks out in a port and spreads to every neighbouring province that holds troops; empty land stops it.
  //   schism   the Catholic courts back rival popes, in Rome and Avignon, and some go to war over it, until the schism heals.
  //   vikings  raiders land on the Atlantic and Baltic coasts, one province a turn; if they win, they hold it as rebels.
  //   pirates  the same on the Mediterranean coasts.
  var EVENT_TYPES = ['harvest', 'unrest', 'plague', 'schism', 'vikings', 'pirates'];
  var EVENT_NAMES = { harvest: 'Failed harvest', unrest: 'General unrest', plague: 'Plague', schism: 'Papal schism', vikings: 'Viking raids', pirates: 'Pirate raids' };
  var CATHOLIC = ['english', 'french', 'hre', 'italians', 'spanish', 'danes', 'polish'];
  var COASTS = {
    vikings: ['scotland', 'northumbria', 'mercia', 'wessex', 'wales', 'ireland', 'norway', 'sweden', 'denmark', 'normandy', 'brittany', 'anjou', 'aquitaine', 'flanders', 'friesland', 'saxony', 'pomerania', 'prussia', 'lithuania', 'livonia', 'novgorod', 'leon', 'navarre', 'portugal', 'seville'],
    pirates: ['toulouse', 'provence', 'genoa', 'tuscany', 'papal', 'rome', 'naples', 'sicily', 'sardinia', 'corsica', 'malta', 'aragon', 'valencia', 'granada', 'algeria', 'tunisia', 'cyrenaica', 'egypt', 'palestine', 'tripoli', 'antioch', 'lesserarmenia', 'anatolia', 'rhodes', 'crete', 'cyprus', 'greece', 'constantinople', 'nicaea', 'venice', 'croatia']
  };
  var RAIDER_MIX = { vikings: { maa: 0.5, spear: 0.3, bow: 0.2 }, pirates: { maa: 0.3, bow: 0.4, spear: 0.3 } };
  var POPES = { rome: 'Rome', avignon: 'Avignon' };
  var REGION_NAMES = { north: 'northern Europe', south: 'southern Europe' };
  function randInt(G, a, b) { return a + Math.floor(G.rand() * (b - a + 1)); }
  function initEvents(G) { return { next: randInt(G, CFG.eventFirst, CFG.eventFirst + CFG.eventGap), warn: null, last: null, active: [] }; }
  // A province's half of Europe, by latitude.
  function regionOf(p) { return p.y < CFG.southLat ? 'south' : 'north'; }
  // The province of f's that would break away in a general unrest: the one furthest by land and sea from its
  // home (or its leader), never home itself nor where the leader stands. Null for a small realm.
  function unrestTarget(G, f) {
    var F = G.factions[f], mine = owned(G, f);
    if (!F.alive || mine.length < CFG.unrestMin) return null;
    var home = F.capital != null && G.provinces[F.capital].owner === f ? F.capital : leaderAt(G, f);
    if (home == null) home = mine[0].i;
    var dist = {}, q = [home]; dist[home] = 0;
    while (q.length) { var i = q.shift(); G.provinces[i].adj.forEach(function (j) { if (dist[j] == null) { dist[j] = dist[i] + 1; q.push(j); } }); }
    var best = null;
    mine.forEach(function (p) {
      if (p.i === home || p.u.lead) return;
      var d = dist[p.i] == null ? 99 : dist[p.i];
      if (!best || d > best.d || (d === best.d && p.wealth < best.p.wealth)) best = { p: p, d: d };
    });
    return best ? best.p.i : null;
  }
  // Each turn: announce the next event when it is near, start it when it is due, and run the ones under way.
  function eventsTurn(G) {
    var E = G.events || (G.events = initEvents(G));
    if (E.warn && G.turn >= E.warn.at) {
      startEvent(G, E.warn);
      E.last = E.warn.type; E.warn = null;
      E.next = G.turn + randInt(G, CFG.eventMin, CFG.eventMax);
    } else if (!E.warn && G.turn >= E.next - CFG.eventWarn) {
      var types = EVENT_TYPES.filter(function (t) { return t !== E.last; });
      var ev = { type: types[Math.floor(G.rand() * types.length)], at: E.next };
      if (ev.type === 'harvest') ev.region = G.rand() < 0.5 ? 'north' : 'south';
      if (ev.type === 'unrest') { ev.targets = {}; G.order.forEach(function (f) { var t = unrestTarget(G, f); if (t != null) ev.targets[f] = t; }); }
      if (ev.type === 'plague') ev.p = plagueStart(G);
      if (ev.type === 'schism') ev.sides = schismSides(G);
      E.warn = ev;
      var n = ev.at - G.turn, when = n <= 1 ? 'next turn' : 'in ' + n + ' turns';
      if (ev.type === 'harvest') log(G, 'event', 'Rain and blight across ' + REGION_NAMES[ev.region] + ': the harvest there will fail ' + when + '.', [], null);
      else if (ev.type === 'unrest') log(G, 'event', 'Unrest stirs across Europe: ' + when + ', a far-flung province of every large realm will rise in revolt, unless its leader is there to hold it.', Object.keys(ev.targets), null);
      else if (ev.type === 'plague') log(G, 'event', 'Ships bring word of sickness: plague will break out in ' + G.provinces[ev.p].name + ' ' + when + ', and spread to every neighbouring province that holds troops.', [], ev.p);
      else if (ev.type === 'schism') log(G, 'event', 'The cardinals are split: ' + when + ', rival popes will sit in Rome and Avignon, and the Catholic courts will take sides.', CATHOLIC.filter(function (f) { return G.factions[f] && G.factions[f].alive; }), null);
      else log(G, 'event', (ev.type === 'vikings' ? 'Longships are sighted off the Atlantic and Baltic coasts' : 'Corsair galleys gather in the Mediterranean') + ': raids begin ' + when + ', one coastal province a turn for ' + CFG.raidTurns + ' turns.', [], null);
    }
    runEvents(G);
    E.active = (E.active || []).filter(function (a) { return a.end > G.turn; });
  }
  function startEvent(G, ev) {
    var E = G.events;
    if (ev.type === 'harvest') {
      var who = {};
      G.provinces.forEach(function (p) { if (regionOf(p) === ev.region) { p.famine = CFG.harvestTurns; if (p.owner !== REBELS) who[p.owner] = 1; } });
      E.active.push({ type: 'harvest', region: ev.region, start: G.turn, end: G.turn + CFG.harvestTurns });
      log(G, 'event', 'The harvest has failed across ' + REGION_NAMES[ev.region] + '. For ' + CFG.harvestTurns + ' turns its provinces pay ' + Math.round(CFG.harvestCut * 100) + '% less and their garrisons dwindle.', Object.keys(who), null);
    } else if (ev.type === 'unrest') {
      var lost = [];
      Object.keys(ev.targets || {}).forEach(function (f) {
        var p = G.provinces[ev.targets[f]], F = G.factions[f];
        if (!F.alive || p.owner !== f || size(G, f) < 2) return;
        if (p.u.lead) { log(G, 'event', (F.leader || 'The king') + ' stood in ' + p.name + ' and kept it loyal to ' + fname(G, f).replace(/^The /, 'the ') + '.', [f], p.i); return; }
        breakAway(G, p);
        lost.push(f);
        log(G, 'event', p.name + ' rose in revolt against ' + fname(G, f).replace(/^The /, 'the ') + ' and is held by rebels.', [f], p.i);
      });
      E.active.push({ type: 'unrest', start: G.turn, end: G.turn + 1 });
      if (!lost.length) log(G, 'event', 'The unrest passed: no realm lost a province.', [], null);
    } else if (ev.type === 'plague') {
      var id = (G.eventSeq = (G.eventSeq || 0) + 1), p0 = G.provinces[ev.p];
      E.active.push({ type: 'plague', id: id, start: G.turn, end: G.turn + CFG.plagueSpread + CFG.plagueTurns });
      infect(G, p0, id);
      log(G, 'event', 'Plague has broken out in ' + p0.name + '. Each turn it kills ' + Math.round(CFG.plagueToll * 100) + '% of an infected garrison, for ' + CFG.plagueTurns + ' turns, and spreads to neighbouring provinces that hold troops. Empty provinces stop it.', p0.owner !== REBELS ? [p0.owner] : [], p0.i);
    } else if (ev.type === 'schism') startSchism(G, ev);
    else if (ev.type === 'vikings' || ev.type === 'pirates') {
      E.active.push({ type: ev.type, start: G.turn, end: G.turn + CFG.raidTurns, left: CFG.raidTurns });
      raid(G, ev.type);
    }
  }
  // ---- plague ----
  // Where a plague begins: a port with troops, held by one of the courts if possible.
  function plagueStart(G) {
    var ports = COASTS.vikings.concat(COASTS.pirates).map(function (id) { return G.byId[id]; }).filter(function (p) { return p && p.men > 0; });
    var held = ports.filter(function (p) { return p.owner !== REBELS; });
    var list = held.length ? held : ports.length ? ports : G.provinces;
    return list[Math.floor(G.rand() * list.length)].i;
  }
  function infect(G, p, id) { p.plague = CFG.plagueTurns; p.plagueId = id; }
  // Each turn of an outbreak: the sick spread it to neighbours with troops, then the toll is taken.
  function plagueTurn(G) {
    var act = (G.events && G.events.active || []).filter(function (a) { return a.type === 'plague'; })[0];
    if (act && G.turn < act.start + CFG.plagueSpread) {
      var sick = G.provinces.filter(function (p) { return p.plague > 0; }), hit = [];
      var room = CFG.plagueCap - G.provinces.filter(function (p) { return p.plagueId === act.id; }).length;   // an outbreak reaches plagueCap provinces at most
      sick.forEach(function (p) {
        p.adj.forEach(function (j) {
          var q = G.provinces[j];
          if (q.plague > 0 || q.plagueId === act.id || !(q.men > 0) || (q.men === 1 && q.u.lead)) return;
          if (hit.length < room && G.rand() < CFG.plagueChance) { infect(G, q, act.id); hit.push(q); }
        });
      });
      if (hit.length) {
        var who = {}; hit.forEach(function (q) { if (q.owner !== REBELS) who[q.owner] = 1; });
        log(G, 'event2', 'The plague spread to ' + hit.map(function (q) { return q.name; }).join(', ') + '.', Object.keys(who), hit[0].i);
      }
    }
    G.provinces.forEach(function (p) {
      if (!(p.plague > 0)) return;
      for (var k in p.u) {
        if (k === 'lead' || !(p.u[k] > 0)) continue;
        var x = p.u[k] * CFG.plagueToll, d = Math.floor(x) + (G.rand() < x - Math.floor(x) ? 1 : 0);
        p.u[k] -= d; if (!p.u[k]) delete p.u[k];
      }
      syncMen(p);
      p.plague--;
    });
  }
  // ---- schism ----
  // Which pope each Catholic court backs: the French Avignon and the Italians Rome; the others whichever of the
  // two they like better, or by where they lie. The player chooses for themselves (chooseSide).
  function schismSides(G) {
    var sides = {};
    CATHOLIC.forEach(function (f) {
      var F = G.factions[f];
      if (!F || !F.alive) return;
      if (f === 'french') sides[f] = 'avignon';
      else if (f === 'italians') sides[f] = 'rome';
      else {
        var a = G.factions.french && G.factions.french.alive ? G.rel[f].french : null, r = G.factions.italians && G.factions.italians.alive ? G.rel[f].italians : null;
        if (a != null && r != null && a !== r) sides[f] = a > r ? 'avignon' : 'rome';
        else { var x = 0, n = 0; owned(G, f).forEach(function (p) { x += p.x; n++; }); sides[f] = n && x / n < 5 ? 'avignon' : 'rome'; }
      }
    });
    return sides;
  }
  function chooseSide(G, side) {
    var w = G.events && G.events.warn;
    if (!w || w.type !== 'schism' || !POPES[side] || !w.sides || w.sides[G.player] == null) return false;
    w.sides[G.player] = side; w.chosen = true;
    return true;
  }
  function startSchism(G, ev) {
    var E = G.events, sides = ev.sides || schismSides(G), wars = [];
    var fs = Object.keys(sides).filter(function (f) { return G.factions[f].alive; });
    fs.forEach(function (a) { fs.forEach(function (b) { if (a < b && sides[a] !== sides[b]) { changeRel(G, a, b, -CFG.schismRel); changeRel(G, b, a, -CFG.schismRel); } }); });
    log(G, 'event', 'Rival popes now sit in Rome and Avignon. For Rome: ' + listNames(G, fs.filter(function (f) { return sides[f] === 'rome'; })) + '. For Avignon: ' + listNames(G, fs.filter(function (f) { return sides[f] === 'avignon'; })) + '.', fs, null);
    // Some neighbours on rival sides go to war over it: never allies, nor courts under a truce. A computer court
    // may declare war on the player, never the other way round.
    var pairs = [];
    fs.forEach(function (a) { fs.forEach(function (b) {
      if (a === b || sides[a] === sides[b] || G.factions[a].isPlayer) return;
      if (G.factions[b].isPlayer ? false : a > b) return;
      if (!borders(G, a, b) || allied(G, a, b) || atWar(G, a, b) || G.truces[pairKey(a, b)]) return;
      pairs.push([a, b]);
    }); });
    shuffle(G, pairs).forEach(function (pr) {
      if (wars.length >= CFG.schismWars || G.rand() >= CFG.schismWarChance) return;
      var a = pr[0], b = pr[1];
      if (!G.factions[b].isPlayer && factionStrength(G, b) > factionStrength(G, a)) { a = pr[1]; b = pr[0]; }
      if (wars.some(function (w) { return G.factions[w[1]].isPlayer && G.factions[b].isPlayer; })) return;   // at most one schism war on the player
      if (declareWar(G, a, b, { schism: true, noCall: true })) wars.push([a, b]);
    });
    E.active.push({ type: 'schism', start: G.turn, end: G.turn + CFG.schismTurns, sides: sides, wars: wars });
  }
  function endSchism(G, a) {
    (a.wars || []).forEach(function (w) { if (atWar(G, w[0], w[1])) makePeace(G, w[0], w[1]); });
    log(G, 'event', 'The schism is healed: one pope again sits in Rome, and the wars fought over it are ended.', Object.keys(a.sides || {}), null);
  }
  function listNames(G, fs) { return fs.length ? fs.map(function (f) { return fname(G, f).replace(/^The /, 'the '); }).join(', ') : 'nobody'; }
  // ---- raiders ----
  // One landing: on a coastal province held by a court of three provinces or more, never its capital nor where its
  // leader stands, the richer the likelier. The raiders come a little stronger or weaker than the garrison.
  function raid(G, type) {
    var cands = COASTS[type].map(function (id) { return G.byId[id]; }).filter(function (p) {
      var F = G.factions[p.owner];
      return p && F && F.alive && size(G, p.owner) >= 3 && p.i !== F.capital && !p.u.lead;
    });
    if (!cands.length) return;
    var sum = 0; cands.forEach(function (p) { sum += p.wealth + 1; });
    var x = G.rand() * sum, t = cands[cands.length - 1];
    for (var i = 0; i < cands.length; i++) { x -= cands[i].wealth + 1; if (x < 0) { t = cands[i]; break; } }
    var f = t.owner, F = G.factions[f], who = type === 'vikings' ? 'Vikings' : 'Pirates';
    var D = defendStrength(t.u, t.q, null, boostOf(G, f)) * wall(t), want = D * (CFG.raidMin + G.rand() * (CFG.raidMax - CFG.raidMin));
    var n = CFG.raidBase, u = mixArmy(RAIDER_MIX[type], n);
    while (attackStrength(u, 1, t.u, null) < want && n < CFG.raidCap) { n++; u = mixArmy(RAIDER_MIX[type], n); }
    var r = fight(G, attackStrength(u, 1, t.u, null), defendStrength(t.u, t.q, u, boostOf(G, f)) * wall(t));
    var loot = Math.min(Math.floor(F.gold), CFG.raidLoot + t.wealth * 4);
    if (r.win) {
      F.gold -= loot; F.lost++; t.prev = f; t.prevTurn = G.turn;
      t.owner = REBELS; t.u = takeLosses(u, r.loss); t.q = 1; t.fresh = {}; t.unrest = 0; t.level = Math.max(1, t.level - 1); syncMen(t);
      G.orders = (G.orders || []).filter(function (o) { return o.from !== t.i; });
      log(G, 'event2', who + ' (' + n + ') landed in ' + t.name + ', beat ' + fname(G, f).replace(/^The /, 'the ') + ', carried off ' + loot + ' gold and now hold it.', [f], t.i);
    } else {
      t.u = takeLosses(t.u, r.loss); syncMen(t);
      log(G, 'event2', who + ' (' + n + ') landed in ' + t.name + ' and were beaten off by ' + fname(G, f).replace(/^The /, 'the ') + '.', [f], t.i);
    }
  }
  // The events under way, each turn: raids land, the schism ends.
  function runEvents(G) {
    (G.events && G.events.active || []).forEach(function (a) {
      if ((a.type === 'vikings' || a.type === 'pirates') && a.start < G.turn && G.turn < a.end) raid(G, a.type);
      if (a.type === 'schism' && G.turn === a.end) endSchism(G, a);
    });
  }
  // A province rises: its garrison falls back to the strongest neighbouring province of its court, if any, and rebels hold it.
  function breakAway(G, p) {
    var f = p.owner, to = null;
    p.adj.forEach(function (j) { var q = G.provinces[j]; if (q.owner === f && (!to || q.men > to.men)) to = q; });
    if (to && p.men) merge(to, p.u, p.q);
    p.prev = f; p.prevTurn = G.turn;
    p.owner = REBELS; p.q = 0; p.fresh = {}; p.unrest = 0;
    var rn = Math.round((2 + p.wealth * 0.9 + G.rand() * 3) * CFG.rebelLevy);
    p.u = mixArmy(REBEL_MIX, rn); if (CFG.rebelMaa && Math.round(rn * CFG.rebelMaa)) p.u.maa = Math.round(rn * CFG.rebelMaa);
    syncMen(p);
    G.orders = (G.orders || []).filter(function (o) { return o.from !== p.i; });
  }
  // A failed harvest's toll each turn: a share of every garrison in the hungry land, the leader excepted.
  function famineTurn(G) {
    G.provinces.forEach(function (p) {
      if (!(p.famine > 0)) return;
      for (var k in p.u) {
        if (k === 'lead' || !(p.u[k] > 0)) continue;
        var x = p.u[k] * CFG.harvestLoss, d = Math.floor(x) + (G.rand() < x - Math.floor(x) ? 1 : 0);
        p.u[k] -= d; if (!p.u[k]) delete p.u[k];
      }
      syncMen(p);
      p.famine--;
    });
  }
  // The events a player should know of: the one announced and those under way.
  function eventStatus(G) { var E = G.events || {}; return { warn: E.warn || null, active: (E.active || []).filter(function (a) { return a.end > G.turn; }), next: E.next }; }

  // ---------- saving ----------
  function serialize(G) {
    var o = {};
    Object.keys(G).forEach(function (k) { if (k !== 'rand' && k !== 'cfg' && k !== 'byId') o[k] = G[k]; });
    return JSON.stringify(o, function (k, v) { return k === 'brain' ? undefined : v; });
  }
  function deserialize(str) {
    var G = JSON.parse(str);
    G.cfg = CFG; G.byId = {};
    G.provinces.forEach(function (p) { G.byId[p.id] = p; });
    G.orders = G.orders || []; G.reports = G.reports || []; G.cardDue = G.cardDue || []; if (G.cards) migrateCards(G); G.marches = G.marches || []; G.marchSeq = G.marchSeq || 0;
    if (G.levels !== 2) { G.difficulty = OLD_DIFF[G.difficulty] || 'medium'; G.levels = 2; }
    if (G.difficulty === 'cunning') { G.difficulty = 'hard'; G.style = 'cunning'; }   // Cunning was a level of its own in versions 46 to 48
    G.style = G.style || 'feudal';
    attachBrains(G);
    G.rand = makeRand(G);
    if (!G.events) { G.events = initEvents(G); G.events.next = Math.max(G.events.next, G.turn + 10); }   // saves from before the events
    return G;
  }

  // How close a faction is to an unassailable lead.
  // A court's rival among its neighbours (or null), worked out once a turn.
  function balRival(G, f) {
    if (!CFG.bal || !balanced(G) || !f || !G.factions[f] || !G.factions[f].alive || G.factions[f].isPlayer || G.factions[f].external) return null;
    var C = G._bal = G._bal && G._bal.turn === G.turn ? G._bal : { turn: G.turn };
    if (f in C) return C[f];
    var fh = fullHegemon(G), R = null;
    if (fh && fh !== f && borders(G, f, fh)) R = fh;
    else {
      var past = G.history[Math.max(0, G.history.length - 1 - CFG.nbWindow)], mi = income(G, f) + 1, S = mi, best = null, bi = 0;
      G.order.forEach(function (o) { if (o === f || !G.factions[o].alive || G.factions[o].external || !borders(G, f, o)) return; var v = income(G, o); S += v; if (v > bi) { bi = v; best = o; } });
      if (best && past && bi >= CFG.balRatio * mi && bi >= CFG.balShare * S && size(G, best) - (past.sizes[best] || 0) >= CFG.balGrow) R = best;
    }
    return (C[f] = R);
  }
  // x shares f's rival: it borders the rival or fights it.
  function balPartner(G, f, x) { var R = balRival(G, f); return !!R && x !== R && x !== f && G.factions[x].alive && !G.factions[x].isPlayer && (borders(G, x, R) || atWar(G, x, R)); }
  function dominance(G, f) {
    var t = hegemonTest(G, f);
    return { share: t.share, ratio: t.ratio, rival: t.rival, met: t.share >= victoryBar(G).share && t.ratio >= victoryBar(G).ratio };
  }
  function claimVictory(G, f) {
    if (G.winner || !dominance(G, f).met) return false;
    G.winner = f; G.earlyWin = true;
    log(G, 'victory', fname(G, f) + ' are the undisputed masters of Europe. The other courts bow to them.', [f]);
    return true;
  }

  function eliminate(G, f, by) {
    var F = G.factions[f];
    F.alive = false;
    Object.keys(G.wars).concat(Object.keys(G.alliances)).forEach(function (k) {
      if (k.split('|').indexOf(f) >= 0) { delete G.wars[k]; delete G.alliances[k]; }
    });
    log(G, 'fall', fname(G, f) + ' have been destroyed by ' + fname(G, by) + '.', [f, by]);
  }

  function checkVictory(G) {
    if (G.winner) return;
    var o = G.provinces[0].owner;
    if (o === REBELS) return;
    if (G.provinces.every(function (p) { return p.owner === o; })) {
      G.winner = o;
      log(G, 'victory', fname(G, o) + ' dominate all of Europe!', [o]);
    }
  }

  function improve(G, f, idx) {
    var p = G.provinces[idx], F = G.factions[f];
    if (p.owner !== f || p.level >= CFG.levelMax) return false;
    var c = improveCost(p);
    if (F.gold < c) return false;
    F.gold -= c; p.level++;
    return true;
  }
  function upgradeTech(G, f) {
    var F = G.factions[f];
    if (F.tech >= CFG.techMax) return false;
    var c = techCost(F);
    if (F.gold < c) return false;
    F.gold -= c; F.tech++;
    log(G, 'tech', fname(G, f) + ' can now raise quality ' + F.tech + ' troops.', [f]);
    return true;
  }
  // Raise n men of one kind in a province. Returns how many were raised. recruit(G, f, idx, n) with no kind
  // raises them in the faction's Balanced mix.
  function recruit(G, f, idx, kind, n) {
    if (typeof kind === 'number') return recruitMix(G, f, idx, presetMix(G, f, 'balanced'), kind);
    var p = G.provinces[idx], F = G.factions[f];
    if (p.owner !== f || !canRaise(F, kind)) return 0;
    var c = unitCost(F, kind);
    n = Math.min(Math.floor(n), Math.floor(F.gold / c));
    if (n <= 0) return 0;
    F.gold -= n * c;
    p.q = (p.q * p.men + F.tech * n) / (p.men + n);
    p.u[kind] = (p.u[kind] || 0) + n; syncMen(p);
    if (CFG.recruitDelay) { p.fresh = p.fresh || {}; p.fresh[kind] = (p.fresh[kind] || 0) + n; }   // they defend at once but march only from next turn
    return n;
  }
  // The kind of the mix furthest below its share of what has been bought, among those the budget can still pay for.
  function nextKind(F, mix, bought, budget) {
    var tot = 0, nb = 0, k, best = null, bestGap = -Infinity;
    for (k in mix) tot += mix[k];
    for (k in bought) nb += bought[k];
    for (k in mix) {
      if (!mix[k] || !canRaise(F, k) || unitCost(F, k) > budget) continue;
      var gap = mix[k] / tot - (bought[k] || 0) / Math.max(1, nb);
      if (gap > bestGap) { bestGap = gap; best = k; }
    }
    return best;
  }
  // The men by kind that n recruits in a mix would be, as far as `budget` gold goes, and what they cost.
  function planMix(F, mix, n, budget) {
    var bought = {}, cost = 0;
    for (var i = 0; i < n; i++) {
      var k = nextKind(F, mix, bought, budget - cost);
      if (!k) break;
      bought[k] = (bought[k] || 0) + 1; cost += unitCost(F, k);
    }
    return { u: bought, cost: cost, men: total(bought) };
  }
  // Raise up to n men in a mix (Offensive, Balanced, Defensive or any other). Returns how many were raised.
  function recruitMix(G, f, idx, mix, n) {
    var F = G.factions[f], plan = planMix(F, mix, Math.floor(n), F.gold), got = 0;
    for (var k in plan.u) got += recruit(G, f, idx, k, plan.u[k]);
    return got;
  }

  function dearest(u) { var best = null; for (var k in u) if (u[k] > 0 && k !== 'lead' && (best == null || UNITS[k].up > UNITS[best].up)) best = k; return best; }

  // ---------- turn flow ----------
  function startTurn(G) {
    G.turn++;
    G.provinces.forEach(function (p) {
      p.fresh = {};
      // Rebel land slowly musters more levies, now and then a spearman among them.
      if (p.owner === REBELS && p.men < (3 + p.wealth) * CFG.rebelLevy * (1 + CFG.rebelMaa) && G.rand() < 0.25 * Math.min(2, CFG.rebelLevy)) { var rr = G.rand() * (1 + CFG.rebelMaa), k = rr < CFG.rebelMaa ? 'maa' : rr < CFG.rebelMaa + 0.15 ? 'spear' : 'peas'; p.u[k] = (p.u[k] || 0) + 1; syncMen(p); }
      if (p.unrest > 0) p.unrest--;
    });
    eventsTurn(G);
    G.order.forEach(function (f) {
      var F = G.factions[f];
      if (!F.alive) return;
      F.waste = hoardLoss(F.gold);                      // judged on what was left in the treasury at the end of the turn
      lastingCards(G, f);
      F.gold += revenue(G, f) - upkeep(G, f) - F.waste;
      // Unpaid troops desert, the dearest to keep first, from the biggest garrisons.
      while (F.gold < 0) {
        var ps = owned(G, f).sort(function (a, b) { return b.men - a.men; });
        if (!ps.length || ps[0].men <= 0) { F.gold = 0; break; }
        var dp = ps[0], dk = dearest(dp.u);
        if (!dk) { F.gold = 0; break; }
        dp.u[dk]--; if (!dp.u[dk]) delete dp.u[dk]; syncMen(dp); F.gold += UNITS[dk].cost;
      }
    });
    famineTurn(G);
    plagueTurn(G);
    Object.keys(G.truces).forEach(function (k) { if (G.truces[k] <= G.turn) delete G.truces[k]; });
    // Marching armies take their next step; a march ends on arrival or when the road is cut.
    G.marches = (G.marches || []).filter(function (m) {
      var p = G.provinces[m.at];
      if (m.at === m.to || p.owner !== m.f || !G.factions[m.f].alive) return false;
      var have = availableArmy(p), want = m.u || drawArmy(have, m.men), u = {};
      for (var k in want) { var n = Math.min(want[k], have[k] || 0); if (n > 0) u[k] = n; }
      m.u = u; m.men = total(u);
      return m.men > 0 && !!marchStep(G, m);
    });
    updateRelations(G);
  }

  // Expansion pressure: how alarming each faction looks to its neighbours.
  function threatLevels(G) {
    var past = G.history[Math.max(0, G.history.length - 1 - CFG.growthWindow)];
    var th = {};
    G.order.forEach(function (f) {
      var s = size(G, f);
      var growth = s - (past.sizes[f] || 0);
      th[f] = Math.max(0, s - 9) * 0.6 + Math.max(0, growth - 2) * 1.5;
      if (G.factions[f].oath != null && G.turn - G.factions[f].oath < CFG.oathTurns) th[f] += 3;
      if (balanced(G) && f === G.hegemon) th[f] += 2 * alarm(G);
      if (CFG.coalitions === false) th[f] = 0;
    });
    return th;
  }

  function updateRelations(G) {
    G.hegemon = findHegemon(G);
    var th = threatLevels(G);
    G.threat = th;
    var alive = G.order.filter(function (f) { return G.factions[f].alive; });
    var nb = {};
    alive.forEach(function (a) { nb[a] = {}; alive.forEach(function (b) { if (a !== b) nb[a][b] = borders(G, a, b); }); });
    alive.forEach(function (b) {
      alive.forEach(function (a) {
        if (a === b) return;
        var target = G.base[b][a] + (nb[b][a] ? -10 : 5) + (allied(G, a, b) ? 15 : 0);
        G.rel[b][a] += (target - G.rel[b][a]) * 0.04;
        // Fear of a fast-growing neighbour, stronger for smaller nations.
        if (th[a] > 0) {
          var near = nb[b][a] ? 1 : (alive.some(function (c) { return nb[b][c] && nb[c][a]; }) ? 0.35 : 0);
          var scale = Math.sqrt((size(G, a) + 1) / (size(G, b) + 1));
          changeRel(G, b, a, -th[a] * 0.3 * near * clamp(scale, 0.5, 2));
        }
        if (atWar(G, a, b)) changeRel(G, b, a, -1);
        if (balanced(G) && a === G.hegemon) changeRel(G, b, a, -CFG.balanceSour * alarm(G));
      });
    });
    // A common enemy brings nations together.
    alive.forEach(function (b) {
      alive.forEach(function (c) {
        if (b >= c) return;
        alive.forEach(function (a) {
          if (a === b || a === c) return;
          var both = (G.rel[b][a] < -40 && G.rel[c][a] < -40) || (atWar(G, b, a) && atWar(G, c, a));
          if (both) { changeRel(G, b, c, 2 + th[a] * 0.2); changeRel(G, c, b, 2 + th[a] * 0.2); }
        });
      });
    });
  }

  // Ends the turn: the computer powers act, then everyone's orders are carried out. Returns true when the
  // turn is waiting on the player to choose, for each attacked province with a way out, whether its
  // garrison stands or falls back (see pendingBattle and decide); otherwise the turn is complete.
  function snapshot(G) { return { men: G.provinces.map(function (p) { return p.men; }), owner: G.provinces.map(function (p) { return p.owner; }) }; }
  function endTurn(G) {
    if (G.winner) return false;
    if (G.pending) { finishTurn(G); return false; }
    G.was = snapshot(G);                                       // the map as it stood when the orders were given
    if (CFG.balDrift) G.order.forEach(function (x) {
      var R = balRival(G, x); if (!R) return;
      G.order.forEach(function (y) { if (balPartner(G, x, y) && G.rel[x][y] < 40) changeRel(G, x, y, CFG.balDrift); });
      if (G.rel[x][R] > -60) changeRel(G, x, R, -CFG.balDrift);
    });
    var ais = shuffle(G, G.order.filter(function (f) { return G.factions[f].alive && !G.factions[f].isPlayer && !G.factions[f].external; }));
    ais.forEach(function (f) {
      if (!G.factions[f].alive || G.winner) return;
      aiDiplomacy(G, f);
      aiSpend(G, f);
      if (CFG.lookahead) aiMilitaryLookahead(G, f); else aiMilitary(G, f);
      if (G.cards) aiPlayHeld(G, f);
    });
    if (beginResolve(G)) return true;
    finishTurn(G);
    return false;
  }
  function finishTurn(G) {
    finishResolve(G);
    G.order.forEach(function (f) { var F = G.factions[f]; F.peakSize = Math.max(F.peakSize, size(G, f)); });
    recordHistory(G);
    if (!G.winner) startTurn(G);
  }
  // The player's answer for province i: `to` is the province to fall back to, or null to stand and fight.
  // The turn then carries on to the next province of the player's that needs an answer, returning true,
  // or to its end, returning false.
  function decide(G, i, to) {
    var P = G.pending;
    if (!P) return false;
    var k = P.queue.indexOf(i);
    if (k < 0) return P.queue.length > 0;
    P.queue.splice(k, 1);
    if (to != null) P.decisions[i] = to;
    if (runSieges(G)) return true;
    finishTurn(G);
    return false;
  }
  // The battle the turn is waiting at: the attackers, the odds and the way out.
  function pendingBattle(G) {
    var P = G.pending;
    if (!P || !P.queue.length) return null;
    var i = P.queue[0], t = G.provinces[i], atk = P.armies[i];
    return {
      where: i, left: P.queue.length, retreat: retreatOption(G, t, atk, P.targets),
      attackers: atk.map(function (a) { return { f: a.f, u: a.u, men: a.men, q: a.q, from: a.from.map(function (s) { return s.p; }), sources: a.from.map(function (s) { return { p: s.p, men: s.men, u: s.u }; }), chance: assaultOdds(G, a.u, a.q, t, a.f).chance }; })
    };
  }

  function recordHistory(G) {
    var h = { turn: G.turn, sizes: {}, strength: {}, gold: {} };
    G.order.forEach(function (f) { h.sizes[f] = size(G, f); h.strength[f] = Math.round(factionStrength(G, f)); h.gold[f] = Math.round(G.factions[f].gold); });
    h.sizes[REBELS] = size(G, REBELS);
    // For the chart's tooltip: the top earner's share of the map's income, and its lead over the next.
    var total = 0, inc = {};
    G.provinces.forEach(function (p) { if (p.owner === REBELS) total += provIncome(p); });
    G.order.forEach(function (f) { inc[f] = income(G, f); total += inc[f]; });
    h.topShare = 0;
    G.order.forEach(function (f) {
      var sh = total ? (inc[f] || 0) / total : 0, F = G.factions[f];
      if (sh > h.topShare) { h.topShare = sh; h.topEarner = f; }
      F.peakShare = Math.max(F.peakShare || 0, sh);             // for the record of past games
    });
    if (h.topEarner) h.topRatio = Math.round(hegemonTest(G, h.topEarner).ratio * 100) / 100;
    h.hegemon = fullHegemon(G);
    h.alarm = G.hegemon ? Math.round(alarm(G) * 100) / 100 : 0;
    if (h.hegemon) G.factions[h.hegemon].hegTurns = (G.factions[h.hegemon].hegTurns || 0) + 1;
    G.history.push(h);
  }

  // ---------- computer players ----------
  // The AI sees only what a human sees: the map, every army, wars, alliances
  // and relations. It never sees queued orders and gets no bonuses.

  // Average strength per province of a faction, to spot an army being massed.
  function avgStrength(G, o) { return factionStrength(G, o) / Math.max(1, size(G, o)); }

  // How likely the owner of a neighbouring army is to use it against us.
  // Attacks declare war as they land, so peace is no guarantee.
  function menace(G, f, o, q) {
    if (o === f || o === REBELS) return 0;
    if (allied(G, f, o)) return G.rel[o][f] < -20 ? 0.1 : 0;
    if (atWar(G, f, o)) return 1;
    var w = G.truces[pairKey(f, o)] ? 0.05 : 0.1;
    if (((G.factions[o].isPlayer && DIFFS.indexOf(G.difficulty) >= 4) || aiv(G, f, 'wary2')) && !G.truces[pairKey(f, o)] && aiv(G, f, 'guard2')) w = CFG.aiPlayerMenace;
    if (CFG.balGuard && o === balRival(G, f)) w = Math.max(w, CFG.balGuard);
    var r = G.rel[o][f];
    if (r < -40) w = Math.max(w, 0.5); else if (r < -15) w = Math.max(w, 0.25);
    if (q && q.men >= 8 && provStrength(q) > 1.8 * avgStrength(G, o)) w += 0.25;   // an army massing on the border
    if (CFG.peaceAI !== 1 && DIFFS.indexOf(G.difficulty) >= 4 && !G.factions[f].isPlayer && !G.factions[o].isPlayer) w *= CFG.peaceAI;
    if (CFG.campMen && aiv(G, f, 'camp')) w *= CFG.campMen;
    return Math.min(1, w);
  }

  // Enemy strength that could strike a province next turn: the most dangerous
  // neighbour in full, the others in part, since they have other targets too.
  function threatAt(G, f, p) {
    var top = 0, rest = 0;
    p.adj.forEach(function (j) {
      var q = G.provinces[j], t = provStrength(q) * menace(G, f, q.owner, q);
      if (t > top) { rest += top; top = t; } else rest += t;
    });
    return top + gene(G, f, 'threatRest') * rest;
  }

  // How likely the leader is to be caught in province i: the chance the worst strike it could face would take it,
  // counted in full when he has fewer than two roads out.
  function leaderDanger(G, f, i, depth) {
    var p = G.provinces[i], t = threatAt(G, f, p);
    if (t <= 0) return 0;
    var D = defendStrength(p.u, p.q, null, boostOf(G, f)) * wall(p);
    return winProb(t, D) * (safeRoads(G, f, i, depth) ? 0.5 : 1);
  }
  // How many provinces lie between each of f's provinces and the nearest foreign one: 1 on the border.
  function depthOf(G, f) {
    var d = {}, q = [];
    G.provinces.forEach(function (p) { if (p.owner === f && p.adj.some(function (j) { return G.provinces[j].owner !== f; })) { d[p.i] = 1; q.push(p.i); } });
    while (q.length) { var i = q.shift(); G.provinces[i].adj.forEach(function (j) { if (G.provinces[j].owner === f && d[j] == null) { d[j] = d[i] + 1; q.push(j); } }); }
    return d;
  }
  // Neighbours of i deep enough in f's land that no army can reach them this turn: a sure way out.
  function safeRoads(G, f, i, depth) { return G.provinces[i].adj.filter(function (j) { return G.provinces[j].owner === f && depth[j] >= 2; }).length; }
  // A place for the leader to wait: low danger, and more than one road out.
  function roadsOut(G, f, i) { return G.provinces[i].adj.filter(function (j) { return G.provinces[j].owner === f; }).length; }
  function havenScore(G, f, i, depth) { return leaderDanger(G, f, i, depth) + (safeRoads(G, f, i, depth) ? 0 : roadsOut(G, f, i) ? 0.3 : 0.8); }
  // Men a province needs so a strike at it is likely to fail.
  function garrisonNeed(G, f, p) {
    var P = G.factions[f].pers, t = threatAt(G, f, p);
    if (CFG.kingWall && f !== G.player) p.adj.forEach(function (j) { var q = G.provinces[j]; if (q.owner !== f && q.owner !== REBELS && q.u.lead && !allied(G, f, q.owner)) t = Math.max(t, provStrength(q) * CFG.kingWall); });
    if (t > 0 && aiv(G, f, 'guard2')) t *= worthFactor(G, f, p);
    var kg = CFG.kGuard && f !== G.player && p.u.lead ? CFG.kGuard : 1;
    return t > 0 ? kg * t * (gene(G, f, 'garrisonBase') + gene(G, f, 'garrisonCaution') * P.caution) / wall(p) : 0;
  }

  // guard2: a province worth more than the realm's average keeps a bigger garrison.
  function worthFactor(G, f, p) {
    var n = 0, s = 0;
    G.provinces.forEach(function (q) { if (q.owner === f) { n++; s += q.wealth + q.level; } });
    if (!n) return 1;
    return clamp(1 + CFG.aiGuardWorth * ((p.wealth + p.level) / (s / n) - 1), 0.8, 1.8);
  }
  // The defence an attack should expect when it lands: the garrison, plus
  // reinforcements the owner could march in, less the help of allies attacking too.
  function expectedDefence(G, f, t, vs) {
    var D = defendStrength(t.u, t.q, vs || null, boostOf(G, t.owner)) * wall(t), help = 0, reinf = 0;
    t.adj.forEach(function (j) {
      var q = G.provinces[j];
      if (t.owner !== REBELS && q.owner === t.owner) reinf += provStrength(q) * gene(G, f, 'reinforceFear');
      else if (q.owner !== f && q.owner !== REBELS && q.owner !== t.owner && allied(G, f, q.owner) && hostile(G, q.owner, t.owner)) help += provStrength(q) * gene(G, f, 'allyHelp');
    });
    D += reinf * wall(t);
    return Math.max(D * 0.5, D - help);
  }

  // Enemies f should be hitting back at: those that took its land lately, or declared war on it.
  function underAttack(G, f) {
    var F = G.factions[f];
    return enemies(G, f).filter(function (e) {
      var w = G.wars[pairKey(f, e)];
      var rt = gene(G, f, 'revengeTurns');
      return (F.lastLoss[e] || -99) >= G.turn - rt || (w && w.aggressor === e && G.turn - w.since < rt);
    });
  }

  // A court asks the player for peace or an alliance at most once every proposalGap turns, and never while an earlier request waits.
  function mayAsk(G, f, type) {
    var F = G.factions[f];
    if (G.proposals.some(function (x) { return x.type === type && x.from === f; })) return false;
    F.asked = F.asked || {};
    if (F.asked[type] != null && G.turn - F.asked[type] < CFG.proposalGap) return false;
    F.asked[type] = G.turn;
    return true;
  }
  function intentOf(G, f) {
    var F = G.factions[f], I = F.intent;
    if (!I || !aiv(G, f, 'strike')) return null;
    if (G.clone && G.planner !== f) return null;   // another court's plan is not seen
    var o = I.o;
    if (!G.factions[o] || !G.factions[o].alive || atWar(G, f, o) || allied(G, f, o) || G.truces[pairKey(f, o)] || G.turn - I.since > CFG.aiIntentTurns) return null;
    return o;
  }
  function aiDiplomacy(G, f) {
    var F = G.factions[f], P = F.pers, th = G.threat || {};
    if (F.intent && intentOf(G, f) == null) F.intent = null;
    var myS = factionStrength(G, f) + 1;
    var others = G.order.filter(function (o) { return o !== f && G.factions[o].alive; });
    var fronts = enemies(G, f).filter(function (e) { return borders(G, f, e); });

    // Peace with wars that are going badly, have gone stale, or make a second front.
    enemies(G, f).forEach(function (e) {
      var w = G.wars[pairKey(f, e)];
      if (!w || G.turn - w.since < 4) return;
      var losing = (F.lastLoss[e] || -99) > G.turn - 4 && factionStrength(G, e) > myS * 0.9;
      var st = gene(G, f, 'staleTurns'), stale = (F.lastGain[e] || -99) < G.turn - st && (F.lastLoss[e] || -99) < G.turn - st;
      // On two fronts, settle the war that is paying least.
      var worstFront = fronts.length > 1 && fronts.slice().sort(function (a, b) {
        return ((F.lastGain[a] || -99) - (F.lastLoss[a] || -99) * 0.5) - ((F.lastGain[b] || -99) - (F.lastLoss[b] || -99) * 0.5);
      })[0] === e;
      var h = fullHegemon(G);
      if (CFG.refocusA && f !== G.player) { var TR2 = threatOf(G, f); if (TR2.h && TR2.a >= CFG.refocusA) h = TR2.h; }
      var refocus = h && h !== f && e !== h && (atWar(G, f, h) || borders(G, f, h));
      if (CFG.balPeace && balPartner(G, f, e)) refocus = true;
      if (CFG.balHold && balRival(G, f) === e && coalitionAgainst(G, e) > CFG.balHold * factionStrength(G, e) && !((F.lastLoss[e] || -99) > G.turn - 3)) return;
      if (h === e && coalitionAgainst(G, e) > 0.5 * factionStrength(G, e)) return;   // stay in the coalition
      if (CFG.cHold && f !== G.player && !losing && factionStrength(G, e) * 2 < myS && borders(G, f, e)) return;   // finish a weak foe
      if (aiv(G, f, 'camp') && CFG.campHold && !losing && factionStrength(G, e) * CFG.campRatio < myS && borders(G, f, e)) return;
      if ((losing || stale || worstFront || refocus || !borders(G, f, e)) && G.rand() < (worstFront || refocus ? gene(G, f, 'peaceChanceFront') : gene(G, f, 'peaceChance'))) {
        if (G.factions[e].isPlayer) {
          if (mayAsk(G, f, 'peace')) G.proposals.push({ type: 'peace', from: f, turn: G.turn });
        } else if (acceptsPeace(G, e, f)) makePeace(G, f, e);
      }
    });

    // Alliances with friends and fellow victims of a common threat.
    others.forEach(function (o) {
      if (allied(G, f, o) || atWar(G, f, o) || allies(G, f).length >= CFG.maxAllies) return;
      if (!acceptsAlliance(G, f, o)) return;
      if (G.rand() > gene(G, f, 'allianceChance')) return;
      if (G.factions[o].isPlayer) {
        var ground = allianceGround(G, f, o);       // a court with nothing in common with the player does not ask
        if (ground && mayAsk(G, f, 'alliance')) G.proposals.push({ type: 'alliance', from: f, turn: G.turn, why: ground.why, against: ground.against });
      } else if (acceptsAlliance(G, o, f)) formAlliance(G, f, o);
    });

    // Drop allies we have come to hate, and the hegemon once it threatens to swallow everyone.
    var TH = threatOf(G, f);
    allies(G, f).forEach(function (o) {
      if (G.rel[f][o] < -20 && G.rand() < 0.3) breakAlliance(G, f, o);
      else if (TH.h && o === TH.h && G.rand() < 0.2 * TH.a) breakAlliance(G, f, o);
    });

    // Balance among neighbours: strike the rival while it is busy with another court on its borders.
    var BR = CFG.balStrike ? balRival(G, f) : null;
    if (BR && !atWar(G, f, BR) && !G.truces[pairKey(f, BR)] && !allied(G, f, BR) && !F.intent && enemies(G, BR).some(function (x) { return x !== f && borders(G, x, BR); }) && openLand(G, f, BR) >= CFG.balStrike) {
      if (aiv(G, f, 'strike')) F.intent = { o: BR, since: G.turn, coalition: true }; else declareWar(G, f, BR, { coalition: true });
      return;
    }
    // Balance of power: join the war on the hegemon when the coalition can match it.
    var h = TH.h;
    if (h && h !== f && !atWar(G, f, h) && !G.truces[pairKey(f, h)] && !allied(G, f, h) && borders(G, f, h) && !F.intent) {
      var c = coalitionAgainst(G, h, f);
      if (CFG.cGang && f !== G.player) G.order.forEach(function (x) { if (x !== f && x !== h && G.factions[x].alive && !atWar(G, x, h) && !allied(G, x, h) && borders(G, x, h)) c += CFG.cGang * factionStrength(G, x); });
      if (c > factionStrength(G, h) * CFG.balanceJoin && G.rand() < CFG.joinChance * TH.a) { if (aiv(G, f, 'strike')) F.intent = { o: h, since: G.turn, coalition: true }; else declareWar(G, f, h, { coalition: true }); return; }
    }
    h = TH.a >= 1 ? TH.h : null;
    if (F.intent) return;   // strike: a war is already planned
    if (CFG.cPrey && f !== G.player && !fronts.length && G.turn >= gene(G, f, 'firstWarTurn')) {
      var prey = null, pv = 0;
      others.forEach(function (o) {
        if (atWar(G, f, o) || G.truces[pairKey(f, o)] || allied(G, f, o) || !borders(G, f, o)) return;
        var busy = enemies(G, o).filter(function (x) { return x !== f && borders(G, x, o); }).length;
        var r = myS / ((factionStrength(G, o) + 1) / (1 + 0.6 * busy)), op = openLand(G, f, o);
        if (op >= CFG.cPrey && r >= CFG.cPreyR && op * r > pv) { pv = op * r; prey = o; }
      });
      if (prey != null && G.rand() < CFG.cPreyP) { if (aiv(G, f, 'strike')) F.intent = { o: prey, since: G.turn, coalition: false }; else declareWar(G, f, prey, {}); return; }
    }

    if (CFG.grabP && f !== G.player && G.turn >= gene(G, f, 'firstWarTurn')) {
      var gb = null, gv = 0, TG = threatOf(G, f), top = null;
      if (CFG.grabTop) G.order.forEach(function (o) { if (G.factions[o].alive && (top == null || income(G, o) > income(G, top))) top = o; });
      others.forEach(function (o) {
        if (atWar(G, f, o) || G.truces[pairKey(f, o)] || allied(G, f, o) || !borders(G, f, o)) return;
        if (CFG.grabTop && o !== top) return;
        if (factionStrength(G, o) + 1 > CFG.grabMax * myS) return;
        var op = openLand(G, f, o); if (op < CFG.grabOpen) return;
        var v = op * (o === TG.h ? 2 : 1); if (v > gv) { gv = v; gb = o; }
      });
      if (gb != null && G.rand() < CFG.grabP) { if (aiv(G, f, 'strike')) F.intent = { o: gb, since: G.turn, coalition: gb === TG.h }; else declareWar(G, f, gb, { coalition: gb === TG.h }); return; }
    }
    if (CFG.stabP && f !== G.player && !fronts.length && G.turn >= gene(G, f, 'firstWarTurn')) {
      var stb = null, sv = 0, TS = threatOf(G, f);
      others.forEach(function (o) {
        if (atWar(G, f, o) || G.truces[pairKey(f, o)] || allied(G, f, o) || !borders(G, f, o)) return;
        if (!enemies(G, o).some(function (x) { return x !== f && borders(G, x, o); })) return;   // busy elsewhere
        var op = openLand(G, f, o); if (op < CFG.stabOpen) return;
        var v = op * (o === TS.h ? 1 + TS.a : 1); if (v > sv) { sv = v; stb = o; }
      });
      if (stb != null && G.rand() < CFG.stabP) { if (aiv(G, f, 'strike')) F.intent = { o: stb, since: G.turn, coalition: stb === TS.h }; else declareWar(G, f, stb, { coalition: stb === TS.h }); return; }
    }
    if (aiv(G, f, 'camp') && !fronts.length && G.turn >= gene(G, f, 'firstWarTurn')) {
      var weak = null, wr = CFG.campRatio;
      others.forEach(function (o) {
        if (atWar(G, f, o) || G.truces[pairKey(f, o)] || allied(G, f, o) || !borders(G, f, o)) return;
        var busy = enemies(G, o).filter(function (x) { return x !== f && borders(G, x, o); }).length, r = myS / ((factionStrength(G, o) + 1) / (1 + 0.6 * busy));
        if (r >= wr) { wr = r; weak = o; }
      });
      if (weak != null && G.rand() < CFG.campWarP) { if (aiv(G, f, 'strike')) F.intent = { o: weak, since: G.turn, coalition: false }; else declareWar(G, f, weak, {}); return; }
    }
    // No new war while one is being fought on our borders, except a coalition.
    var best = null, bestScore = 0, bestCoalition = false;
    others.forEach(function (o) {
      if (atWar(G, f, o) || G.truces[pairKey(f, o)] || !borders(G, f, o)) return;
      if (CFG.balPeace && balPartner(G, f, o)) return;
      if (CFG.balPeace && balRival(G, f) && o !== balRival(G, f) && atWar(G, f, balRival(G, f))) return;
      if (h && o !== h && h !== f && borders(G, f, h)) return;   // no squabbles while the hegemon is at the gates
      // A power already fighting elsewhere can only turn part of its army on us.
      var busy = enemies(G, o).filter(function (x) { return x !== f && borders(G, x, o); }).length;
      var theirS = (factionStrength(G, o) + 1) / (1 + 0.6 * busy);
      var alliesIn = allies(G, f).filter(function (x) { return atWar(G, x, o); }).length;
      var coalition = myS;
      G.order.forEach(function (x) {
        if (x !== f && x !== o && G.factions[x].alive && (atWar(G, x, o) || (allied(G, x, f) && G.rel[x][o] < -20)))
          coalition += factionStrength(G, x) * 0.6;
      });
      var isAlly = allied(G, f, o);
      var score, isCoalition = false;
      if (G.rel[f][o] < -50 && (th[o] || 0) > 3 && coalition > theirS * 0.8) {
        score = 1 + (th[o] || 0) * 0.1;                     // coalition war
        isCoalition = true;
      } else {
        if (fronts.length && gene(G, f, 'oneFront') >= 0.5) return;
        var ratio = myS / theirS, opp = aiv(G, f, 'opp') ? openLand(G, f, o) : 0;
        if (G.turn < gene(G, f, 'firstWarTurn') || G.rel[f][o] > gene(G, f, 'friendGuard') || (ratio < gene(G, f, 'warRatio') - gene(G, f, 'warAggr') * P.aggression && !(opp >= 8 && ratio > 0.8))) return;
        score = P.aggression * Math.min(ratio - 1, 2) * gene(G, f, 'warGain') - G.rel[f][o] / 100 + gene(G, f, 'warAllies') * alliesIn + gene(G, f, 'warBusy') * busy + CFG.aiOpp * opp;
        if (isAlly) score -= P.loyalty * 2;
        if (CFG.cFinish && f !== G.player && ratio > 1.5) score += CFG.cFinish * clamp(1 - size(G, o) / 6, 0, 1);
        // Land-hungry factions look for wars once rebel land runs out.
        var rebelTargets = owned(G, f).some(function (p) { return p.adj.some(function (j) { return G.provinces[j].owner === REBELS; }); });
        if (rebelTargets) score -= gene(G, f, 'rebelPenalty');
      }
      if (score > bestScore) { bestScore = score; best = o; bestCoalition = isCoalition; }
    });
    var chance = bestCoalition ? Math.min(0.6, bestScore * 0.35) : Math.min(0.5, bestScore * gene(G, f, 'warEagerness') * 1.5 * (0.5 + P.aggression));
    if (best && aiv(G, f, 'opp') && !bestCoalition) chance = Math.max(chance, Math.min(0.6, CFG.aiOpp * openLand(G, f, best) * 0.5));
    if (best && G.rand() < chance) {
      if (aiv(G, f, 'strike')) F.intent = { o: best, since: G.turn, coalition: bestCoalition };
      else declareWar(G, f, best, { coalition: bestCoalition });
    }
  }
  // opp: worth of o's border land next to f that f's men next door would take at good odds.
  function openLand(G, f, o) {
    var v = 0;
    G.provinces.forEach(function (q) {
      if (q.owner !== o) return;
      var s = 0;
      q.adj.forEach(function (j) { var p = G.provinces[j]; if (p.owner === f) s += attackStrength(availableArmy(p), p.q, q.u) * 0.6; });
      if (s > 0 && winProb(s, defendStrength(q.u, q.q, null, boostOf(G, o)) * wall(q)) >= 0.85) v += q.wealth + q.level;
    });
    return v;
  }

  // What to raise in p: the faction's own taste blended with the job, then bent to counter the enemies next door.
  function aiMix(G, f, p, role) {
    var F = G.factions[f], mix = blendMix(role === 'defend' ? MIX_DEFEND : MIX_ATTACK, F.pers.mix || DEFAULT_MIX);
    var foe = {};
    p.adj.forEach(function (j) {
      var q = G.provinces[j];
      if (q.owner === f) return;
      if (role === 'defend' ? menace(G, f, q.owner, q) > 0 : hostile(G, f, q.owner)) addArmy(foe, q.u);
    });
    var m = total(foe);
    if (m >= 4) {
      var horse = 0, soft = 0, spear = 0;
      for (var k in foe) { if (UNITS[k].horse) horse += foe[k]; if (k === 'bow' || k === 'peas') soft += foe[k]; if (k === 'spear') spear += foe[k]; }
      horse /= m; soft /= m; spear /= m;
      if (horse > 0.35) { mix.spear = (mix.spear || 0.1) * 2.2; if (mix.cav) mix.cav *= 0.8; }
      if (soft > 0.35) { mix.cav = (mix.cav || 0.1) * 1.8; mix.lcav = (mix.lcav || 0.05) * 1.6; }
      if (spear > 0.35) { if (mix.cav) mix.cav *= 0.45; if (mix.lcav) mix.lcav *= 0.5; mix.bow = (mix.bow || 0.1) * 1.6; mix.maa = (mix.maa || 0.1) * 1.3; }
    }
    return ownMix(F, mix);
  }

  // Spending by payback rather than dice: defend first, then whatever returns most.
  function aiSpend(G, f) {
    var F = G.factions[f], P = F.pers;
    var mine = owned(G, f);
    if (!mine.length) return;
    var net = revenue(G, f) - upkeep(G, f);
    var reserve = Math.max(0, -net) + 2;          // never spend into desertion
    var atWarNow = enemies(G, f).some(function (e) { return borders(G, f, e); });
    var targets = mine.some(function (p) { return p.adj.some(function (j) { var q = G.provinces[j]; return q.owner !== f && hostile(G, f, q.owner); }); });
    var wantMen = revenue(G, f) * gene(G, f, 'armyShare') * (gene(G, f, 'armyBase') + gene(G, f, 'armyAggr') * P.aggression + (atWarNow ? gene(G, f, 'armyWar') : 0)) / CFG.upkeep;
    var TW = threatOf(G, f);
    if (TW.h && TW.h !== f && borders(G, f, TW.h)) wantMen *= 1 + (CFG.armsBoost - 1) * TW.a;   // an arms race on the hegemon's border
    var invaded = enemies(G, f).some(function (e) { return (F.lastLoss[e] || -99) >= G.turn - 4; });
    if (invaded) wantMen *= gene(G, f, 'mobilise');          // losing land: put the money into the army

    // Raises men of the mix in p, one at a time, until the gold, the budget or the defence wanted runs out.
    function raise(p, mix, budget, want) {
      var bought = {}, n = 0, got = 0;
      for (var guard = 0; guard < 400; guard++) {
        if (want != null && got >= want) break;
        var k = nextKind(F, mix, bought, Math.min(budget, F.gold - reserve));
        if (!k || !recruit(G, f, p.i, k, 1)) break;
        budget -= unitCost(F, k); bought[k] = (bought[k] || 0) + 1; n++;
        got += UNITS[k].def * qualityMult(F.tech);
      }
      return n;
    }

    // Troop quality first, for a court that puts it ahead of numbers.
    var save = 0;
    if (gene(G, f, 'techFirst') > 0) {
      var tg = Math.min(CFG.techMax, Math.floor(0.5 + P.tech * gene(G, f, 'techBias') + revenue(G, f) / gene(G, f, 'techAppetite')));
      if (F.tech < tg && F.gold - reserve >= techCost(F)) upgradeTech(G, f);
      // Still short of the quality wanted: the field army waits while it saves, unless the court is losing land.
      var hurt = enemies(G, f).some(function (e) { return (F.lastLoss[e] || -99) >= G.turn - 4; });
      if (F.tech < tg && !hurt) save = techCost(F);
    }
    // 1. Shore up provinces that would fall to the armies next to them.
    mine.map(function (p) { return { p: p, gap: garrisonNeed(G, f, p) - holding(p) }; })
      .filter(function (x) { return x.gap > 0 && threatAt(G, f, x.p) > 0; })
      .sort(function (a, b) { return b.gap * (b.p.wealth + b.p.level) - a.gap * (a.p.wealth + a.p.level); })
      .forEach(function (x) { if (force(G, f) < wantMen * gene(G, f, 'garrisonCap')) raise(x.p, aiMix(G, f, x.p, 'defend'), F.gold - reserve, x.gap); });

    // 2. Better troops once the army is big enough for it to matter.
    var techGoal = Math.min(CFG.techMax, Math.floor(0.5 + P.tech * gene(G, f, 'techBias') + revenue(G, f) / gene(G, f, 'techAppetite')));
    if (F.tech < techGoal && F.gold - reserve >= techCost(F)) upgradeTech(G, f);

    // 3. Development where it pays back soonest, in provinces that are safe.
    var keepRate = marginalKeep(G, f);
    var horizon = gene(G, f, 'devHorizon') + gene(G, f, 'devGrowth') * P.growth - (atWarNow ? gene(G, f, 'devWarCut') : 0) + gene(G, f, 'devTurnSlope') * G.turn / 100;
    for (var k = 0, kn = gene(G, f, 'devPerTurn'); k < kn; k++) {
      var best = null, bestPay = Infinity;
      mine.forEach(function (p) {
        if (p.level >= CFG.levelMax || threatAt(G, f, p) > holding(p) * wall(p)) return;
        var gain = p.wealth * 0.5 * keepRate * settled(p);
        var pay = improveCost(p) / gain;
        if (pay < bestPay) { bestPay = pay; best = p; }
      });
      if (!best || bestPay > horizon || F.gold - reserve < improveCost(best)) break;
      if (invaded && force(G, f) < wantMen) break;
      // Leave money for the army when it is short.
      if (force(G, f) < wantMen * gene(G, f, 'devArmyGuard') && targets && F.gold - improveCost(best) < manCost(F) * gene(G, f, 'devArmyReserve')) break;
      improve(G, f, best.i);
    }

    // Gold with nothing left to buy: more men, as many as income can keep.
    var idle = false;
    if (gene(G, f, 'spendIdle') > 0) {
      var rev = revenue(G, f), spare = F.gold - reserve - gene(G, f, 'spendIdleTurns') * rev;
      if (spare > manCost(F) * 2) {
        var keepable = Math.floor(rev * 0.9 / CFG.upkeep);
        var more = Math.min(keepable, force(G, f) + Math.floor(spare / manCost(F)));
        if (more > wantMen) { wantMen = more; idle = true; }
      }
    }
    // 4. The rest goes on troops at the staging point, up to what the treasury can keep.
    var room = Math.floor(wantMen - force(G, f));
    reserve += save;
    if (room > 1 && (targets || idle)) {
      var spot = F.stage != null && G.provinces[F.stage].owner === f ? G.provinces[F.stage] : null;
      if (!spot) spot = mine.slice().sort(function (a, b) { return threatAt(G, f, b) - threatAt(G, f, a); })[0];
      raise(spot, aiMix(G, f, spot, 'attack'), Math.min(F.gold - reserve, room * manCost(F)), null);
    }
  }

  // opts (used by the lookahead to try variations): threshDelta raises or lowers
  // the odds needed to attack, commit is the win chance each attack is sized for,
  // skip lists targets to leave alone, noAttack only repositions.
  // Returns the targets attacked, best first.
  // With a general unrest announced, the leader rides for the province that will rise, if he can reach it in time,
  // and stays there. Returns true when the leader is spoken for.
  function unrestRide(G, f) {
    var w = G.events && G.events.warn, t = w && w.type === 'unrest' && w.targets ? w.targets[f] : null;
    if (t == null || G.provinces[t].owner !== f) return false;
    var la = leaderAt(G, f);
    if (la == null) return false;
    if (la === t) return true;
    if (!orderableArmy(G, la).lead) return false;
    var road = roadThrough(G, f, la, t);
    if (!road || road.length - 1 > w.at - G.turn) return false;
    return !!addOrder(G, f, la, road[1], { lead: 1 });
  }
  function aiMilitary(G, f, opts) {
    opts = opts || {};
    var F = G.factions[f], P = F.pers;
    var thresh = gene(G, f, 'attackOdds') - gene(G, f, 'attackAggr') * P.aggression + (opts.threshDelta || 0), commit = opts.commit || gene(G, f, 'commit');
    var rt = gene(G, f, 'revengeTurns'), revenge = gene(G, f, 'revenge');
    var need = {}, avenge = {}, pinned = aiv(G, f, 'unrest') ? unrestRide(G, f) : false;
    owned(G, f).forEach(function (p) { need[p.i] = garrisonNeed(G, f, p); });
    underAttack(G, f).forEach(function (e) { avenge[e] = true; });
    // Men free to leave: this turn's recruits cannot march, but they do count towards the garrison left behind.
    // The best attackers go first and the best defenders stay.
    function spare(p, bold) {
      var keep = need[p.i] * (bold ? gene(G, f, 'counterGarrison') : 1);
      var stay = subArmy(copyArmy(p.u), reservedArmy(G, p.i)); delete stay.lead;   // the leader may ride off, so the garrison must hold without him
      var free = orderableArmy(G, p.i), D = defendStrength(stay, p.q, null), qm = qualityMult(p.q), send = {};
      ATTACKERS.forEach(function (k) {
        var have = free[k] || 0;
        if (!have) return;
        var v = UNITS[k].def * qm, n = Math.min(have, Math.floor((D - keep) / v + 1e-9));
        if (n > 0) { send[k] = n; D -= n * v; }
      });
      return send;
    }
    var intent = intentOf(G, f);
    function foe(o) { return hostile(G, f, o) || (intent != null && o === intent); }
    function hostileTargets() {
      var targets = {};
      owned(G, f).forEach(function (p) {
        p.adj.forEach(function (j) {
          var q = G.provinces[j];
          if (q.owner !== f && foe(q.owner)) targets[j] = true;
        });
      });
      return Object.keys(targets).map(Number);
    }

    if (aiv(G, f, 'guard2')) {
      owned(G, f).map(function (p) { return { p: p, gap: need[p.i] - holding(p) }; })
        .filter(function (x) { return x.gap > 0.5 && threatAt(G, f, x.p) > 0; })
        .sort(function (a, b) { return b.gap * (b.p.wealth + b.p.level) - a.gap * (a.p.wealth + a.p.level); })
        .forEach(function (x) {
          var gap = x.gap;
          x.p.adj.forEach(function (k) {
            var q = G.provinces[k];
            if (gap <= 0 || q.owner !== f || (q.wealth + q.level) > (x.p.wealth + x.p.level) && need[k] > 0) return;
            var u = spare(q), send = {};
            ATTACKERS.slice().reverse().forEach(function (kk) { var have = u[kk] || 0, v = UNITS[kk].def * qualityMult(q.q); while (have > 0 && gap > 0) { send[kk] = (send[kk] || 0) + 1; have--; gap -= v; } });
            if (total(send)) addOrder(G, f, k, x.p.i, send);
          });
        });
    }
    // 1. Attack orders, best prizes first, pooling troops from every adjacent province.
    //    Each is sized against the defence expected when it lands.
    var chosen = {}, attacked = [], TM = threatOf(G, f), LP = { adj: 0, best: 0, rode: 0, front: 0 };
    for (var round = 0; round < (opts.noAttack ? 0 : 8); round++) {
      var plans = [];
      hostileTargets().forEach(function (j) {
        if (chosen[j] || (opts.skip && opts.skip.indexOf(j) >= 0)) return;
        var t = G.provinces[j], counter = !!avenge[t.owner] || (t.prev === f && G.turn - t.prevTurn < rt);
        var srcs = [], pool = {}, qm = 0, men = 0, leadAt = null;
        t.adj.forEach(function (k) {
          var p = G.provinces[k];
          if (p.owner !== f) return;
          if (orderableArmy(G, k).lead && !pinned) leadAt = k;
          var u = spare(p, counter), n = total(u);
          if (n > 0) { srcs.push({ p: k, u: u, men: n, q: p.q }); addArmy(pool, u); qm += n * p.q; men += n; }
        });
        if (!men && leadAt == null) return;
        // Allies share their plans: a garrison facing several armies splits between them.
        var friends = balanced(G) ? alliedAttack(G, f, j) : 0;
        function odds(u, q) { var s = attackStrength(u, q, t.u, boostOf(G, f)), d = expectedDefence(G, f, t, u); if (friends) d *= s / (s + friends); return { tot: s, D: d, wp: winProb(s, d) }; }
        var o0 = men ? odds(pool, qm / men) : { tot: 0, D: 1, wp: 0 }, withLead = null;
        // The leader rides out only when he makes the attack nearly certain.
        if (leadAt != null) {
          var pool2 = copyArmy(pool); pool2.lead = 1;
          var o1 = odds(pool2, (qm + G.provinces[leadAt].q) / (men + 1));
          if (round === 0) { LP.adj = 1; if (t.owner !== REBELS) LP.front = 1; if (o1.wp > LP.best) LP.best = o1.wp; }
          var kNearOk = true;
          if (CFG.kNear && f !== G.player) { var kh = fullHegemon(G); t.adj.forEach(function (j) { var q = G.provinces[j], w = q.owner; if (w === f || w === REBELS || w === t.owner) return; if (!(atWar(G, f, w) || w === kh)) return; if (provStrength(q) > CFG.kNear * o1.tot) kNearOk = false; }); }
          if (kNearOk && o1.wp >= (aiv(G, f, 'camp') ? CFG.campOdds : CFG.cLead && f !== G.player ? CFG.cLead : gene(G, f, 'leaderOdds')) && o1.wp > o0.wp) { o0 = o1; withLead = leadAt; men++; }
        }
        if (!o0.tot) return;
        var tot = o0.tot, D = o0.D, wp = o0.wp;
        if (wp < thresh - (counter ? gene(G, f, 'counterOdds') : 0)) return;
        var value = (t.wealth + t.level) * (t.owner === REBELS ? 1 : gene(G, f, 'warPrize')) * wp;
        if (t.prev === f && G.turn - t.prevTurn < 30) value *= gene(G, f, 'retake');   // take back what was ours
        // At war, go for the provinces the enemy has left thinly held.
        if (t.owner !== REBELS && (atWar(G, f, t.owner) || t.owner === intent)) value *= 1 + gene(G, f, 'raid') * clamp(1 - 2 * D / tot, 0, 1);
        if (friends) value *= gene(G, f, 'jointAttack');
        if (avenge[t.owner]) value *= revenge;                           // hit back at whoever just took our land
        if (balanced(G) && t.owner !== REBELS) {
          if (t.owner === TM.h) value *= 1 + (CFG.focusLeader - 1) * TM.a;
          // Strike where a friend is also pressing, so the defender cannot hold both.
          if (t.adj.some(function (k) { var o = G.provinces[k].owner; return o !== f && o !== REBELS && o !== t.owner && atWar(G, o, t.owner) && !hostile(G, o, f); })) value *= 1.2;
        }
        var hunt = aiv(G, f, 'hunt') && t.owner !== REBELS && t.u.lead;
        if (CFG.cCard && withLead != null && f !== G.player) value += CFG.cCard * wp;
        if (CFG.cFinish && t.owner !== REBELS && f !== G.player) value *= 1 + CFG.cFinish * clamp(1 - size(G, t.owner) / 6, 0, 1);
        if (hunt) { var realm = 0; owned(G, t.owner).forEach(function (q) { realm += q.wealth + q.level; }); value += CFG.aiHunt * wp * wp * realm; }
        plans.push({ t: j, srcs: srcs, tot: tot, men: men, D: D, value: value, lead: withLead, hunt: hunt });
      });
      if (!plans.length) break;
      plans.sort(function (a, b) { return b.value - a.value; });
      var pl = plans[0];
      if (aiv(G, f, 'camp')) { var kpl = plans.filter(function (x) { return x.lead != null; })[0]; if (kpl) pl = kpl; }
      var frac = 1;
      for (var x = aiv(G, f, 'mass') ? 0.1 : 0.4; x < 1 && pl.lead == null && !pl.hunt; x += aiv(G, f, 'mass') ? 0.05 : 0.1) {
        var s = pl.tot * x, surv = pl.men * x * (1 - Math.min(0.9, CFG.winnerLoss * pl.D / s));
        if (winProb(s, pl.D) >= commit && surv >= 2) { frac = x; break; }
      }
      pl.srcs.forEach(function (s) { addOrder(G, f, s.p, pl.t, frac >= 1 ? s.u : drawArmy(s.u, Math.max(1, Math.round(s.men * frac)))); });
      if (pl.lead != null) { LP.rode = 1; addOrder(G, f, pl.lead, pl.t, { lead: 1 }); if (HOOK.plan && !G.clone) HOOK.plan(G, f, pl); }
      chosen[pl.t] = true; attacked.push(pl.t);
    }

    if (typeof CPROBE !== 'undefined' && !G.clone && leaderAt(G, f) != null) { var LS = CPROBE.S.lt = CPROBE.S.lt || {}, lk = f === G.player ? 'bot' : 'ai', L1 = LS[lk] = LS[lk] || { n: 0, war: 0, adj: 0, front: 0, b50: 0, b70: 0, b90: 0, rode: 0, hold: 0 };
      L1.n++; if (enemies(G, f).some(function (x) { return borders(G, f, x); })) L1.war++;
      var htg = hostileTargets(); if (!htg.length) L1.noT = (L1.noT || 0) + 1; else { var lz = leaderAt(G, f), near = G.provinces[lz].adj.concat([lz]).some(function (k) { return G.provinces[k].owner === f && G.provinces[k].adj.some(function (j) { return htg.indexOf(j) >= 0; }); }); if (near) L1.k1 = (L1.k1 || 0) + 1; } if (opts.noAttack) L1.hold++; L1.adj += LP.adj; L1.front += LP.front; if (LP.best >= 0.5) L1.b50++; if (LP.best >= 0.7) L1.b70++; if (LP.best >= 0.9) L1.b90++; L1.rode += LP.rode; }
    if (aiv(G, f, 'raid2') && !opts.noAttack) {
      hostileTargets().forEach(function (j) {
        var t = G.provinces[j];
        if (chosen[j] || t.owner === REBELS || !(atWar(G, f, t.owner) || t.owner === intent) || (opts.skip && opts.skip.indexOf(j) >= 0)) return;
        var D0 = defendStrength(t.u, t.q, null, boostOf(G, t.owner)) * wall(t);
        var best = null;
        t.adj.forEach(function (k) {
          var p = G.provinces[k];
          if (p.owner !== f) return;
          var free = orderableArmy(G, k); delete free.lead;
          var keep = need[k] * 0.6, stay = subArmy(copyArmy(p.u), reservedArmy(G, k)); delete stay.lead;
          var D = defendStrength(stay, p.q, null), send = {}, qm = qualityMult(p.q);
          for (var a = 0; a < ATTACKERS.length; a++) {
            var kk = ATTACKERS[a], have = free[kk] || 0, v = UNITS[kk].def * qm;
            while (have > 0 && D - v >= keep && winProb(attackStrength(send, p.q, t.u, boostOf(G, f)), D0) < CFG.aiRaidOdds) { send[kk] = (send[kk] || 0) + 1; have--; D -= v; }
          }
          if (total(send) && winProb(attackStrength(send, p.q, t.u, boostOf(G, f)), D0) >= CFG.aiRaidOdds && (!best || total(send) < total(best.u))) best = { k: k, u: send };
        });
        if (best) { addOrder(G, f, best.k, j, best.u); chosen[j] = true; attacked.push(j); }
      });
    }
    // The leader keeps out of harm's way: from a province that may well fall, or one with no road out,
    // he rides to the safest neighbour.
    // He heads for the safest province of the realm, a step a turn, through the court's own land.
    var la = leaderAt(G, f), depth = depthOf(G, f);
    if (la != null && orderableArmy(G, la).lead && !pinned) {
      var here = havenScore(G, f, la, depth);
      if (here > (aiv(G, f, 'camp') ? CFG.campFlee : CFG.kStay && f !== G.player ? CFG.kStay : gene(G, f, 'leaderSafe'))) {
        var go = null, low = here - 0.05;
        owned(G, f).forEach(function (p) { if (p.i === la) return; var sc = havenScore(G, f, p.i, depth); if (sc < low) { var road = roadThrough(G, f, la, p.i); if (road) { low = sc; go = road[1]; } } });
        if (go != null) addOrder(G, f, la, go, { lead: 1 });
      }
      else if (aiv(G, f, 'escort') && F.stage != null && F.stage !== la && G.provinces[F.stage].owner === f && havenScore(G, f, F.stage, depth) <= CFG.aiEscortSafe) {
        var rd = roadThrough(G, f, la, F.stage);
        if (rd && rd.length > 1 && havenScore(G, f, rd[1], depth) <= Math.max(CFG.aiEscortSafe, here)) addOrder(G, f, la, rd[1], { lead: 1 });
      }
    }

    // 2. Pick the next objective and mass troops beside it, favouring targets
    //    an ally is also fighting for.
    var best = null, bestScore = -1, camp = aiv(G, f, 'camp') && la != null && !pinned, kd = {};
    if (camp) { kd[la] = 0; var kq = [la]; while (kq.length) { var ki = kq.shift(); G.provinces[ki].adj.forEach(function (j) { if (G.provinces[j].owner === f && kd[j] == null) { kd[j] = kd[ki] + 1; kq.push(j); } }); } }
    function kdTo(j) { var m = 99; G.provinces[j].adj.forEach(function (k) { if (kd[k] != null && kd[k] < m) m = kd[k]; }); return m; }
    hostileTargets().forEach(function (j) {
      var t = G.provinces[j];
      var sc = (t.wealth + t.level + (t.owner === REBELS ? 0 : gene(G, f, 'stageWar'))) / (expectedDefence(G, f, t) + gene(G, f, 'stageDefence'));
      if (j === F.focus) sc *= gene(G, f, 'focusStick');     // stick with a plan
      if (avenge[t.owner]) sc *= revenge;
      else if (t.owner !== REBELS && (atWar(G, f, t.owner) || t.owner === intent)) sc *= gene(G, f, 'warFocus');
      if (TM.h && t.owner === TM.h) sc *= 1 + (CFG.focusLeader - 1) * TM.a;
      if (aiv(G, f, 'hunt') && t.owner !== REBELS && t.u.lead) sc *= 1 + CFG.aiHunt;
      if (camp) sc /= 1 + CFG.campNear * kdTo(j);
      if (sc > bestScore) { bestScore = sc; best = j; }
    });
    F.focus = best;
    if (best == null) return attacked;
    var stage = null;
    G.provinces[best].adj.forEach(function (k) {
      var p = G.provinces[k];
      if (p.owner !== f) return;
      if (camp && kd[k] != null) { if (!stage || kd[stage.i] == null || kd[k] < kd[stage.i] || kd[k] === kd[stage.i] && provStrength(p) > provStrength(stage)) stage = p; return; }
      if (!stage || (!camp || kd[stage.i] == null) && provStrength(p) > provStrength(stage)) stage = p;
    });
    if (!stage) return attacked;
    F.stage = stage.i;
    var dist = {}; dist[stage.i] = 0;
    var queue = [stage.i];
    while (queue.length) {
      var i = queue.shift();
      G.provinces[i].adj.forEach(function (j) {
        if (G.provinces[j].owner === f && dist[j] == null) { dist[j] = dist[i] + 1; queue.push(j); }
      });
    }
    owned(G, f).filter(function (p) { return dist[p.i] > 0; })
      .sort(function (a, b) { return dist[b.i] - dist[a.i]; })
      .forEach(function (p) {
        var u = spare(p);
        if (!total(u)) return;
        // Step towards the front, topping up any neighbour that is short on the way.
        var step = null;
        p.adj.forEach(function (j) {
          if (dist[j] !== dist[p.i] - 1) return;
          var q = G.provinces[j], gap = need[j] - holding(q);
          if (step == null || gap > need[step] - holding(G.provinces[step])) step = j;
        });
        if (step == null) return;
        if (orderableArmy(G, p.i).lead && havenScore(G, f, step, depth) <= (camp ? CFG.campSafe : gene(G, f, 'leaderSafe'))) u.lead = 1;   // the leader joins the army at the front, if it is safe there
        addOrder(G, f, p.i, step, u);
      });
    if (camp && dist[la] > 0 && orderableArmy(G, la).lead) {   // the king goes on alone to where the army gathers
      var kst = null; G.provinces[la].adj.forEach(function (j) { if (dist[j] === dist[la] - 1 && (kst == null || havenScore(G, f, j, depth) < havenScore(G, f, kst, depth))) kst = j; });
      if (kst != null && havenScore(G, f, kst, depth) <= CFG.campSafe) addOrder(G, f, la, kst, { lead: 1 });
    }
    return attacked;
  }

  // Strength f's allies have already ordered against province j.
  function alliedAttack(G, f, j) {
    var s = 0;
    G.orders.forEach(function (o) { if (o.to === j && o.f !== f && allied(G, f, o.f)) s += attackStrength(o.u, G.provinces[o.from].q, null); });
    return s;
  }

  // ---------- lookahead ----------
  // Before committing, the AI tries a few variations of its plan on copies of
  // the game. Each copy holds only what is visible on the map: other powers'
  // real orders are hidden, so it predicts them by assuming everyone, the human
  // included, plays the standard plan. It plays out this turn and the next
  // (everyone's replies), several times with different dice, and keeps the plan
  // that leaves it best off.
  var VARIANTS = [
    {},                                         // the standard plan
    { threshDelta: 0.12 },                      // cautious: only the surest attacks
    { threshDelta: -0.15, commit: 0.97 },       // bold: more attacks, sent in force
    { commit: 0.8 },                            // spread: more attacks with fewer men each
    { noAttack: true },                         // hold and gather
    { skipFirst: true }                         // go for the second-best prize instead
  ];

  function cloneState(G) {
    var C = {
      turn: G.turn, cfg: CFG, rs: G.rs, player: G.player, winner: G.winner, hegemon: G.hegemon, alarm: G.alarm, difficulty: G.difficulty,
      provinces: G.provinces.map(function (p) {
        return { i: p.i, id: p.id, name: p.name, wealth: p.wealth, level: p.level, owner: p.owner, men: p.men, u: copyArmy(p.u), q: p.q,
          fresh: copyArmy(p.fresh || {}), adj: p.adj, unrest: p.unrest, prev: p.prev, prevTurn: p.prevTurn };
      }),
      factions: {}, order: G.order, rel: {}, base: G.base,
      wars: copy(G.wars), alliances: copy(G.alliances), truces: copy(G.truces),
      orders: [], reports: [], log: [], history: [], proposals: [], marches: [], marchSeq: 0, threat: G.threat, pending: null
    };
    G.order.forEach(function (f) {
      var F = G.factions[f], D = {};
      for (var k in F) D[k] = F[k];
      D.lastGain = copy(F.lastGain); D.lastLoss = copy(F.lastLoss);
      C.factions[f] = D;
      C.rel[f] = copy(G.rel[f]);
    });
    C.rand = makeRand(C); C.clone = true;
    return C;
  }
  function copy(o) { var r = {}; for (var k in o) r[k] = o[k]; return r; }

  // A power's position in gold terms: land is worth ten turns of its income,
  // armies what they cost; enemy armies count against it.
  function evaluate(G, f) {
    if (!G.factions[f].alive) return -1e5;
    var v = 0, eLand = gene(G, f, 'evalLand'), eArmy = gene(G, f, 'evalArmy'), eEnemy = gene(G, f, 'evalEnemy');
    G.provinces.forEach(function (p) {
      if (p.owner === f) v += p.wealth * (1 + 0.5 * (p.level - 1)) * eLand + provStrength(p) * eArmy;
      else if (p.owner !== REBELS && atWar(G, f, p.owner)) v -= provStrength(p) * eEnemy;
    });
    return v;
  }

  function predictOthers(C, f) {
    C.order.forEach(function (o) { if (o !== f && C.factions[o].alive) aiMilitary(C, o); });
  }

  function aiMilitaryLookahead(G, f) {
    var base = cloneState(G); base.planner = f;
    predictOthers(base, f);                      // what everyone else will probably do
    var predicted = base.orders.slice();
    var best = null, bestScore = -Infinity, firstTarget = null, hit = underAttack(G, f).length > 0;
    VARIANTS.forEach(function (v, vi) {
      var opts = v;
      if (hit && (v.noAttack || v.threshDelta > 0)) return;      // under attack: no sitting it out
      if (v.skipFirst) { if (firstTarget == null) return; opts = { skip: [firstTarget] }; }
      var score = 0;
      for (var s = 0; s < CFG.lookaheadSamples; s++) {
        var C = cloneState(base); C.planner = f;
        C.orders = predicted.map(function (o) { var c = copy(o); c.u = copyArmy(o.u); return c; });
        C.rs = (G.rs ^ (0x9E3779B9 * (s + 1))) | 0;
        var took = aiMilitary(C, f, opts);
        if (vi === 0 && s === 0) firstTarget = took[0] != null ? took[0] : null;
        resolveOrders(C);
        // Everyone's replies next turn.
        C.turn++;
        C.provinces.forEach(function (p) { if (p.unrest > 0) p.unrest--; p.fresh = {}; });
        C.order.forEach(function (o) { if (C.factions[o].alive) aiMilitary(C, o); });
        resolveOrders(C);
        score += evaluate(C, f);
      }
      score /= CFG.lookaheadSamples;
      if (vi === 0) score += 5;                 // prefer the standard plan when it is a near tie
      if (score > bestScore) { bestScore = score; best = opts; }
    });
    G.factions[f].lastPlan = VARIANTS.indexOf(best) >= 0 ? VARIANTS.indexOf(best) : 5;
    aiMilitary(G, f, best);
  }

  return {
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
})();

if (typeof module !== 'undefined') module.exports = EENGINE;
