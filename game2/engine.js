// Europe - Domination: game rules, diplomacy and computer opponents.
// Pure logic with no DOM access, so it runs in the browser and headless.

var EENGINE = (function () {
  var CFG = {
    // Troops come in kinds (see UNITS). Each kind has its own price and upkeep and fights some kinds better than others.
    qualityPrice: 0.375,  // a kind's price grows by this share of its base price per quality level (spearmen: 4 + 1.5 x quality)
    upkeepByKind: 1,      // 1: each kind pays its own upkeep rate; 0: every man pays CFG.upkeep
    cohesionFloor: 0.75,  // an army of the flimsiest troops fights at this share of its strength; steady troops at full
    retreatLoss: 0.25,    // share of a garrison lost when it falls back, per province the attackers came from (four or more: no way out)
    retreatHorse: 0.35,   // on the retreat, a horseman takes this share of a foot soldier's losses
    rebelLevy: 2.5,       // rebel garrisons are this many times the old count of men, since peasants are weak
    aiRetreatOdds: 0.2,   // computer garrisons fall back when their chance to hold is below this and the toll is at most half
    upkeep: 0.25,         // gold per man per turn
    manCost: 4,           // gold per man at quality 0
    manTechCost: 1.5,     // extra gold per man per quality level
    levelMax: 5,          // province economy levels
    techMax: 5,           // unit quality levels
    qualityBonus: 0.35,   // strength per quality level when qualityStep is 0 (additive ladder)
    qualityStep: 1.35,    // each quality level multiplies a man’s strength by this (0 = flat steps of qualityBonus)
    techPow: 1.5,         // how steeply the price of each quality level climbs
    techAppetite: 20,     // the computer wants one more quality level per this much income
    defenceBonus: 1.2,    // defenders fight from walls
    battlePower: 2.2,     // how sharply bigger armies win
    winnerLoss: 0.55,     // scales the winner's casualties
    improveBase: 15,
    improvePerLevel: 20,
    techBase: 45,
    growthWindow: 8,      // turns over which expansion is measured
    truceTurns: 15,
    maxAllies: 3,
    // Brakes on runaway empires (see stages.js for the experiments behind them).
    // Rich realms are taxed on what their provinces produce, however few or many they are,
    // so a handful of highly developed provinces pays like a sprawling empire of the same income.
    tax: 0.006,           // share of all income lost per gold produced beyond taxFree
    taxFree: 35,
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
    // Balance of power, on Hard only (see bot.js): the courts band together against
    // whoever leads, judged by the map alone, never by who plays them.
    // The alarm is gradual: nothing below balanceLow, rising steadily to full at balanceHigh.
    // The strengths below are what the courts do at the midpoint; at full alarm they double.
    balanceLow: 0.20,     // share of the map's income at which the courts start to worry...
    balanceHigh: 0.30,    // ...and at which they are fully united
    balanceShare: 0.25,   // the midpoint, where the leader is called the hegemon
    balanceRatio: 1.2,    // none of it applies unless the leader earns this many times the next power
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
    raid: 2
  };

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
  var KINDS = Object.keys(UNITS);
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
    KINDS.forEach(function (k) { if (!u[k]) return; var x = u[k] * n / m, f = Math.floor(x); if (f) r[k] = f; got += f; rem.push([k, x - f]); });
    rem.sort(function (a, b) { return b[1] - a[1]; });
    for (var i = 0; got < n && i < rem.length; i++) { r[rem[i][0]] = (r[rem[i][0]] || 0) + 1; got++; }
    return r;
  }
  function syncMen(p) { p.men = total(p.u); }
  // "12 spearmen, 4 knights"
  function describe(u) {
    var parts = [];
    KINDS.forEach(function (k) { if (u[k] > 0) parts.push(u[k] + ' ' + (u[k] === 1 ? UNITS[k].one : UNITS[k].name.toLowerCase())); });
    return parts.join(', ');
  }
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
    var seed = opts.seed != null ? opts.seed : Math.floor(Math.random() * 1e9);
    var G = {
      seed: seed, rs: seed | 0, turn: 0, cfg: CFG, orders: [], reports: [],
      provinces: [], byId: {}, factions: {}, order: [],
      rel: {}, base: {}, wars: {}, alliances: {}, truces: {},
      log: [], history: [], winner: null, player: opts.player || null,
      difficulty: opts.difficulty === 'fair' ? 'fair' : 'hard',
      proposals: [], manual: !!opts.manual, pending: null
    };
    G.rand = makeRand(G);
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
    // Starting garrisons: 4 men plus half the wealth, in the faction's own mix of kinds.
    Object.keys(data.start).forEach(function (f) {
      data.start[f].forEach(function (pid) {
        var F = G.factions[f];
        var p = G.byId[pid]; p.owner = f; p.q = F.tech;
        p.u = mixArmy(F.pers.mix || DEFAULT_MIX, Math.round((4 + p.wealth / 2) * (F.pers.startMen || 1))); syncMen(p);
      });
    });
    // Rebel land is held by peasant levies with a few spearmen among them.
    G.provinces.forEach(function (p) {
      if (p.owner === REBELS) { p.u = mixArmy(REBEL_MIX, Math.round((2 + p.wealth * 0.9 + G.rand() * 3) * CFG.rebelLevy)); syncMen(p); }
    });
    recordHistory(G);
    startTurn(G);
    return G;
  }

  // ---------- queries ----------
  // Both levels treat the player like any other power. Hard adds the balance of power.
  function balanced(G) { return G.difficulty !== 'fair'; }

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
  function armyStrength(u, q, vs, defending) {
    var s = 0;
    for (var k in u) if (u[k]) s += u[k] * (defending ? UNITS[k].def : UNITS[k].att) * matchup(k, vs);
    return s * qualityMult(q) * (CFG.cohesionFloor + (1 - CFG.cohesionFloor) * cohesion(u));
  }
  function attackStrength(u, q, vs) { return armyStrength(u, q, vs, false); }
  function defendStrength(u, q, vs) { return armyStrength(u, q, vs, true); }
  // A neutral measure of an army with nobody in particular to fight: the mean of attack and defence.
  function strengthOf(u, q) {
    if (typeof u === 'number') return u * qualityMult(q);
    var s = 0; for (var k in u) if (u[k]) s += u[k] * (UNITS[k].att + UNITS[k].def) / 2;
    return s * qualityMult(q);
  }
  function provStrength(p) { return strengthOf(p.u, p.q); }
  function factionStrength(G, f) {
    var s = 0; G.provinces.forEach(function (p) { if (p.owner === f) s += provStrength(p); }); return s;
  }
  function income(G, f) {
    var g = 0; G.provinces.forEach(function (p) { if (p.owner === f) g += provIncome(p); }); return g * efficiency(G, f);
  }
  function grossIncome(G, f) { var g = 0; G.provinces.forEach(function (p) { if (p.owner === f) g += provIncome(p); }); return g; }
  // Rich realms are harder to govern: every gold produced past taxFree costs a little of all income.
  function keepShare(gross, n) {
    var x = Math.max(0, n - CFG.sprawlFree);
    return 1 / (1 + CFG.tax * Math.max(0, gross - CFG.taxFree) + CFG.sprawl * x + CFG.sprawl2 * x * x);
  }
  function efficiency(G, f) { return keepShare(grossIncome(G, f), size(G, f)); }
  // What the realm keeps of one more gold of production, for judging what development is worth.
  function marginalKeep(G, f) {
    var g = grossIncome(G, f), n = size(G, f);
    return (g + 1) * keepShare(g + 1, n) - g * keepShare(g, n);
  }
  // Gold the treasury will lose to waste at the start of next turn if it holds this much.
  function hoardLoss(gold) { return Math.max(0, gold - CFG.hoardFree) * CFG.hoardTax; }
  function provIncome(p) { return p.wealth * (1 + 0.5 * (p.level - 1)) * settled(p); }
  // Share of its income a newly conquered province pays while it settles.
  function settled(p) {
    if (!(p.unrest > 0)) return 1;
    return CFG.unrestRamp ? CFG.unrestStart + (1 - CFG.unrestStart) * (1 - p.unrest / CFG.unrestTurns) : CFG.unrestStart;
  }
  function totalMen(G, f) { var n = 0; G.provinces.forEach(function (p) { if (p.owner === f) n += p.men; }); return n; }
  // Upkeep per turn of an army: each kind at its own rate.
  function upkeepOf(u) { var s = 0; for (var k in u) if (u[k]) s += u[k] * (CFG.upkeepByKind ? UNITS[k].up : 1); return s * CFG.upkeep; }
  function upkeep(G, f) { var s = 0; G.provinces.forEach(function (p) { if (p.owner === f) s += upkeepOf(p.u); }); return s; }
  function atWar(G, a, b) { return !!G.wars[pairKey(a, b)]; }
  function allied(G, a, b) { return !!G.alliances[pairKey(a, b)]; }
  function hostile(G, a, b) { return b === REBELS || a === REBELS || atWar(G, a, b); }
  // The men of a province who may march this turn: everyone but this turn's recruits.
  function availableArmy(p) { return subArmy(copyArmy(p.u), p.fresh || {}); }
  function available(p) { return total(availableArmy(p)); }
  function improveCost(p) { return CFG.improveBase + CFG.improvePerLevel * p.level; }
  function techCost(f) { return Math.round(CFG.techBase * Math.pow(f.tech + 1, CFG.techPow)); }
  // Price of one man of a kind at the faction's quality.
  function unitCost(f, k) { return Math.max(1, Math.round(UNITS[k].cost * (1 + CFG.qualityPrice * f.tech))); }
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
  function defenceOf(p) { return defendStrength(p.u, p.q, null) * wall(p); }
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
    if (!opts.defensive) {
      // Bullying a much smaller nation alarms everyone, most of all its neighbours.
      var bully = size(G, a) > 2 * size(G, b);
      G.order.forEach(function (x) {
        if (x === a || x === b) return;
        changeRel(G, x, a, -5 - (bully ? 5 : 0) - (bully && borders(G, x, b) ? 10 : 0));
      });
    }
    var how = opts.defensive ? ' honoured their alliance and joined the war against ' :
      opts.coalition ? ' joined the coalition against ' : ' declared war on ';
    log(G, opts.coalition ? 'coalition' : 'war', fname(G, a) + how + fname(G, b) + '.', [a, b]);
    if (!opts.noCall) callAllies(G, b, a);
    if (!opts.defensive && !opts.coalition) rally(G, a, b);
    return true;
  }

  // Punishing aggression: when the hegemon starts a new war, its other
  // neighbours may side with the victim.
  function rally(G, a, b) {
    if (!balanced(G) || a !== G.hegemon) return;
    var odds = CFG.rallyOdds * alarm(G);
    G.order.forEach(function (x) {
      var X = G.factions[x];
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
    var r = G.rel[b][a], h = G.hegemon;
    if (balanced(G) && h) {
      if (a === h || b === h) return r >= 35 + 35 * alarm(G);   // nobody wants to strengthen the hegemon
      if (G.rel[b][h] < 0 && G.rel[a][h] < 0 && r >= 0) return true;
    }
    var sharedFoe = G.order.some(function (x) {
      return x !== a && x !== b && G.factions[x].alive && G.rel[b][x] < -40 && G.rel[a][x] < -40;
    });
    return r >= 35 || (sharedFoe && r >= 15);
  }

  function acceptsPeace(G, b, a) {
    var w = G.wars[pairKey(a, b)];
    if (!w) return false;
    if (G.turn - w.since < 4) return false;
    var F = G.factions[b];
    var gainedRecently = (F.lastGain[a] || -99) > G.turn - 5;
    var lostRecently = (F.lastLoss[a] || -99) > G.turn - 5;
    var ratio = (factionStrength(G, b) + 1) / (factionStrength(G, a) + 1);
    // Against the hegemon, hold out while the coalition can still win.
    if (fullHegemon(G) === a && coalitionAgainst(G, a) > 0.5 * factionStrength(G, a)) return false;
    // Rivals both facing the hegemon settle their own quarrel.
    var h = fullHegemon(G);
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

  // u: men by kind, or a plain number for that many men drawn in the garrison's own proportions.
  function addOrder(G, f, from, to, u) {
    var p = G.provinces[from];
    if (!p || p.owner !== f || p.adj.indexOf(to) < 0) return null;
    var free = orderableArmy(G, from);
    if (typeof u === 'number') u = drawArmy(free, Math.floor(u));
    var m = {};
    for (var k in u) { var n = Math.min(Math.floor(u[k] || 0), free[k] || 0); if (n > 0) m[k] = n; }
    if (!total(m)) return null;
    var o = G.orders.filter(function (x) { return x.f === f && x.from === from && x.to === to; })[0];
    if (o) { addArmy(o.u, m); o.men = total(o.u); }
    else { o = { f: f, from: from, to: to, u: m, men: total(m) }; G.orders.push(o); }
    return o;
  }
  function removeOrder(G, o) { var i = G.orders.indexOf(o); if (i >= 0) G.orders.splice(i, 1); }
  function ordersOf(G, f) { return G.orders.filter(function (o) { return o.f === f; }); }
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
    var men = total(u), q = men ? qm / men : 0, odds = assaultOdds(G, u, q, t);
    return { men: men, u: u, q: q, strength: odds.strength, from: from, defence: odds.defence, chance: t.owner === f ? 1 : odds.chance };
  }
  // The odds of one army, by kind and quality, taking a province from its present garrison.
  function assaultOdds(G, u, q, t) {
    var str = attackStrength(u, q, t.u), def = defendStrength(t.u, t.q, u) * wall(t);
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

  // Everyone's orders are carried out in two halves: the marches and the fights in the field, then the
  // battles for provinces. Between them a garrison that is attacked may fall back (see beginResolve).
  function resolveOrders(G) { beginResolve(G); finishResolve(G); }

  // The first half. Returns true when the turn must wait for the player to say, for each of their
  // attacked provinces with a way out, whether the garrison stands or falls back.
  function beginResolve(G) {
    var orders = G.orders;
    G.orders = [];
    G.reports = [];

    // 1. Every army leaves home at once.
    var used = {}, armies = {}, list = [];
    orders.forEach(function (o) {
      var p = G.provinces[o.from];
      if (!G.factions[o.f] || !G.factions[o.f].alive || p.owner !== o.f || p.adj.indexOf(o.to) < 0) return;
      var free = subArmy(availableArmy(p), used[o.from] || {}), m = {};
      for (var k in o.u) { var n = Math.min(o.u[k], free[k] || 0); if (n > 0) m[k] = n; }
      var mm = total(m);
      if (mm <= 0) return;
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

    // 3. Attacking a neighbour you were at peace with is a declaration of war.
    attacks.forEach(function (a) {
      var d = G.provinces[a.to].owner;
      if (d !== REBELS && !atWar(G, a.f, d) && G.factions[d].alive) declareWar(G, a.f, d);
    });

    // 4. Armies marching on each other's homes meet in the field.
    attacks.forEach(function (a) {
      if (a.done) return;
      var home = a.from[0].p;
      attacks.forEach(function (b) {
        if (a.done || b.done || a === b || b.to !== home) return;
        if (!b.from.some(function (s) { return s.p === a.to; }) || !hostile(G, a.f, b.f)) return;
        var r = fight(G, attackStrength(a.u, a.q, b.u), attackStrength(b.u, b.q, a.u));
        var w = r.win ? a : b, l = r.win ? b : a;
        var text = fname(G, w.f) + ' (' + w.men + ') met ' + fname(G, l.f) + ' (' + l.men + ') in the field between ' +
          G.provinces[a.to].name + ' and ' + G.provinces[b.to].name + ' and destroyed them.';
        w.u = takeLosses(w.u, r.loss); w.men = total(w.u);
        l.u = {}; l.men = 0; l.done = true;
        G.factions[w.f].battlesWon++; G.factions[l.f].battlesLost++;
        log(G, 'clash', text, [w.f, l.f], a.to);
        G.reports.push({ type: 'clash', who: [a.f, b.f], where: a.to, text: text, winner: w.f });
      });
    });

    // 5. The battles for each province wait for the second half. First, every attacked garrison with a
    //    way out may fall back: the player is asked, the computer decides now.
    var byTarget = {};
    attacks.forEach(function (a) { if (!a.done && a.men > 0) (byTarget[a.to] = byTarget[a.to] || []).push(a); });
    var P = G.pending = { targets: Object.keys(byTarget).map(Number), armies: byTarget, lastTaker: {}, decisions: {}, queue: [] };
    P.targets.forEach(function (i) {
      var t = G.provinces[i], r = retreatOption(G, t, byTarget[i], P.targets);
      if (!r.can) return;
      if (G.manual && t.owner === G.player) P.queue.push(i);
      else if (aiRetreats(G, t, byTarget[i], r)) P.decisions[i] = r.to;
    });
    return P.queue.length > 0;
  }

  // The second half: retreats, then the battles for provinces.
  function finishResolve(G) {
    var P = G.pending;
    G.pending = null;
    if (P) {
      var fled = {};
      P.targets.forEach(function (i) {
        if (P.decisions[i] == null) return;
        var r = retreat(G, G.provinces[i], P.armies[i], P.decisions[i], P.targets);
        if (r) fled[i] = r;
      });
      P.targets.forEach(function (i) { siege(G, G.provinces[i], P.armies[i], P.lastTaker, fled[i]); });
    }
    G.order.forEach(function (f) {
      if (G.factions[f].alive && size(G, f) === 0) eliminate(G, f, (P && P.lastTaker[f]) || REBELS);
    });
    checkVictory(G);
  }

  // The defender's chance of holding t against every army marching on it.
  function holdChance(G, t, atk) {
    if (!t.men) return 0;
    var all = {}, qm = 0, n = 0;
    atk.forEach(function (a) { addArmy(all, a.u); qm += a.men * a.q; n += a.men; });
    return 1 - winProb(attackStrength(all, n ? qm / n : 0, t.u), defendStrength(t.u, t.q, all) * wall(t));
  }

  // Whether the garrison of t can fall back from the armies atk, where to, and what it would cost.
  // The toll is retreatLoss of the men for each province the attackers came from; at four or more
  // there is no way out. attacked lists every province under attack this turn: no falling back into those.
  function retreatOption(G, t, atk, attacked) {
    var d = t.owner, srcs = {};
    atk.forEach(function (a) { a.from.forEach(function (s) { srcs[s.p] = true; }); });
    var n = Object.keys(srcs).length, share = n * CFG.retreatLoss;
    var outs = d === REBELS || !t.men ? [] : t.adj.filter(function (j) { var q = G.provinces[j]; return q.owner === d && attacked.indexOf(j) < 0; });
    outs.sort(function (a, b) { return G.provinces[b].men - G.provinces[a].men || G.provinces[b].wealth - G.provinces[a].wealth; });
    var can = share < 1 && outs.length > 0;
    var left = can ? takeLosses(t.u, share, retreatWeights()) : null;
    return { can: can, blocked: share >= 1, noWayOut: !outs.length, share: share, sources: n, outs: outs, to: can ? outs[0] : null,
      left: left, lost: can ? t.men - total(left) : 0, hold: holdChance(G, t, atk) };
  }
  // The computer falls back from a hopeless fight when the toll is bearable.
  function aiRetreats(G, t, atk, r) {
    return r.can && r.share <= 0.5 && t.men >= 3 && r.hold < CFG.aiRetreatOdds;
  }
  // The garrison of t marches out to province `to` before the attackers arrive, paying the toll on the road.
  function retreat(G, t, atk, to, attacked) {
    var r = retreatOption(G, t, atk, attacked);
    if (!r.can) return null;
    if (r.outs.indexOf(to) < 0) to = r.to;
    var dest = G.provinces[to], before = t.men, u0 = copyArmy(t.u);
    merge(dest, r.left, t.q);
    t.u = {}; t.fresh = {}; syncMen(t);
    return { to: to, men: before, u: u0, left: total(r.left), lost: r.lost, share: r.share };
  }

  function siege(G, t, atk, lastTaker, fled) {
    var d = t.owner, Fd = G.factions[d], g = t.men, lines = [];
    var who = [d].concat(atk.map(function (a) { return a.f; }));
    var defMen0 = fled ? fled.men : g, defU0 = fled ? fled.u : copyArmy(t.u);
    atk.forEach(function (a) { a.vs = attackStrength(a.u, a.q, t.u); });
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
      var r = fight(G, attackStrength(a.u, a.q, su), defendStrength(su, t.q, a.u) * wall(t));
      a.chance = r.p;
      if (r.win) {
        var m0 = a.men;
        if (share > 0) { a.u = takeLosses(a.u, r.loss); a.men = total(a.u); }
        victors.push(a);
        Fa.battlesWon++; if (Fd) Fd.battlesLost++;
        if (atk.length > 1) lines.push(share ? fname(G, a.f) + ' (' + m0 + ') beat ' + men(share, 'defender') + ' and lost ' + (m0 - a.men) + '.' : fname(G, a.f) + ' (' + m0 + ') met no defenders.');
      } else {
        defWon = true;
        addArmy(defSurv, takeLosses(su, r.loss));
        Fa.battlesLost++; if (Fd) { Fd.battlesWon++; changeRel(G, d, a.f, -4); }
        if (atk.length > 1) lines.push(fname(G, a.f) + ' (' + a.men + ') were destroyed by ' + men(share, 'defender') + '.');
        a.u = {}; a.men = 0;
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
      var cs = champ.defender ? defendStrength(champ.u, champ.q, a.u) * wall(t) : attackStrength(champ.u, champ.q, a.u);
      var r = fight(G, attackStrength(a.u, a.q, champ.u), cs);
      if (r.win) {
        lines.push(fname(G, a.f) + ' (' + a.men + ') then beat ' + fname(G, champ.f) + ' (' + champ.men + ').');
        a.u = takeLosses(a.u, r.loss); a.men = total(a.u); champ = a;
      } else {
        lines.push(fname(G, champ.f) + ' (' + champ.men + ') then beat ' + fname(G, a.f) + ' (' + a.men + ').');
        champ.u = takeLosses(champ.u, r.loss); champ.men = total(champ.u);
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
      if (fled) text = fname(G, d) + ' fell back from ' + t.name + ' to ' + G.provinces[fled.to].name + ' before ' + names + ', losing ' + fled.lost + ' of ' + fled.men + ' men on the road. ' + fname(G, f) + ' took the province.';
      else text = fname(G, f) + ' took ' + t.name + ' from ' + fname(G, d) + (atk.length > 1 ? ' after a ' + (atk.length + 1) + '-way battle: ' + names + ' against ' + men(defMen0, 'defender') : ' (' + atkMen[0] + ' vs ' + defMen0 + ')') + '.';
    }
    var quiet = kind === 'repulse' && d === REBELS && atk.length === 1 && atkMen[0] < 6;
    if (!quiet) log(G, kind, text, who, t.i);
    G.reports.push({ type: kind, who: who, where: t.i, text: text, lines: lines, winner: t.owner, loser: kind === 'capture' ? d : null, fled: fled || null,
      armies: atk.map(function (a) { return { f: a.f, men: a.start, u: a.startU, left: a.men, chance: a.chance }; }), defMen: defMen0, defU: defU0 });
  }

  function sendHome(G, a) {
    var home = a.from.map(function (s) { return G.provinces[s.p]; }).filter(function (p) { return p.owner === a.f; })[0];
    if (home) merge(home, a.u, a.q);
    a.u = {}; a.men = 0;
  }
  // ---------- saving ----------
  function serialize(G) {
    var o = {};
    Object.keys(G).forEach(function (k) { if (k !== 'rand' && k !== 'cfg' && k !== 'byId') o[k] = G[k]; });
    return JSON.stringify(o);
  }
  function deserialize(str) {
    var G = JSON.parse(str);
    G.cfg = CFG; G.byId = {};
    G.provinces.forEach(function (p) { G.byId[p.id] = p; });
    G.orders = G.orders || []; G.reports = G.reports || [];
    G.rand = makeRand(G);
    return G;
  }

  // How close a faction is to an unassailable lead.
  function dominance(G, f) {
    var t = hegemonTest(G, f);
    return { share: t.share, ratio: t.ratio, rival: t.rival, met: t.share >= CFG.victoryShare && t.ratio >= CFG.victoryRatio };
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
  // Raise n men of one kind in a province. Returns how many were raised.
  function recruit(G, f, idx, kind, n) {
    var p = G.provinces[idx], F = G.factions[f];
    if (p.owner !== f || !UNITS[kind]) return 0;
    var c = unitCost(F, kind);
    n = Math.min(Math.floor(n), Math.floor(F.gold / c));
    if (n <= 0) return 0;
    F.gold -= n * c;
    p.q = (p.q * p.men + F.tech * n) / (p.men + n);
    p.u[kind] = (p.u[kind] || 0) + n; syncMen(p);
    if (CFG.recruitDelay) p.fresh[kind] = (p.fresh[kind] || 0) + n;   // they defend at once but march only from next turn
    return n;
  }
  // ---------- turn flow ----------
  function startTurn(G) {
    G.turn++;
    G.provinces.forEach(function (p) {
      p.fresh = {};
      // Rebel land slowly musters more levies, now and then a spearman among them.
      if (p.owner === REBELS && p.men < (3 + p.wealth) * CFG.rebelLevy && G.rand() < 0.25 * Math.min(2, CFG.rebelLevy)) { var k = G.rand() < 0.15 ? 'spear' : 'peas'; p.u[k] = (p.u[k] || 0) + 1; syncMen(p); }
      if (p.unrest > 0) p.unrest--;
    });
    G.order.forEach(function (f) {
      var F = G.factions[f];
      if (!F.alive) return;
      F.waste = hoardLoss(F.gold);                      // judged on what was left in the treasury at the end of the turn
      F.gold += income(G, f) - upkeep(G, f) - F.waste;
      // Unpaid troops desert, the dearest to keep first, from the biggest garrisons.
      while (F.gold < 0) {
        var ps = owned(G, f).sort(function (a, b) { return b.men - a.men; });
        if (!ps.length || ps[0].men <= 0) { F.gold = 0; break; }
        var p = ps[0], k = dearest(p.u);
        p.u[k]--; if (!p.u[k]) delete p.u[k]; syncMen(p); F.gold += UNITS[k].cost;
      }
    });
    Object.keys(G.truces).forEach(function (k) { if (G.truces[k] <= G.turn) delete G.truces[k]; });
    updateRelations(G);
  }
  function dearest(u) { var best = null; for (var k in u) if (u[k] > 0 && (best == null || UNITS[k].up > UNITS[best].up)) best = k; return best; }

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
  function endTurn(G) {
    if (G.winner) return false;
    if (G.pending) { finishTurn(G); return false; }
    var ais = shuffle(G, G.order.filter(function (f) { return G.factions[f].alive && !G.factions[f].isPlayer && !G.factions[f].external; }));
    ais.forEach(function (f) {
      if (!G.factions[f].alive || G.winner) return;
      aiDiplomacy(G, f);
      aiSpend(G, f);
      if (CFG.lookahead) aiMilitaryLookahead(G, f); else aiMilitary(G, f);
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
  // Returns true while more answers are needed; the turn completes with the last one.
  function decide(G, i, to) {
    var P = G.pending;
    if (!P) return false;
    var k = P.queue.indexOf(i);
    if (k < 0) return P.queue.length > 0;
    P.queue.splice(k, 1);
    if (to != null) P.decisions[i] = to;
    if (P.queue.length) return true;
    finishTurn(G);
    return false;
  }
  // The next battle the player must decide: the attackers, the odds and the way out.
  function pendingBattle(G) {
    var P = G.pending;
    if (!P || !P.queue.length) return null;
    var i = P.queue[0], t = G.provinces[i], atk = P.armies[i];
    return {
      where: i, left: P.queue.length, retreat: retreatOption(G, t, atk, P.targets),
      attackers: atk.map(function (a) { return { f: a.f, u: a.u, men: a.men, q: a.q, from: a.from.map(function (s) { return s.p; }), chance: assaultOdds(G, a.u, a.q, t).chance }; })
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
    var r = G.rel[o][f];
    if (r < -40) w = Math.max(w, 0.5); else if (r < -15) w = Math.max(w, 0.25);
    if (q && q.men >= 8 && provStrength(q) > 1.8 * avgStrength(G, o)) w += 0.25;   // an army massing on the border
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
    return top + 0.4 * rest;
  }

  // Defence (before walls) a province needs so a strike at it is likely to fail.
  function garrisonNeed(G, f, p) {
    var P = G.factions[f].pers, t = threatAt(G, f, p);
    return t > 0 ? t * (0.75 + 0.5 * P.caution) / wall(p) : 0;
  }

  // The defence an attack by the army vs should expect when it lands: the garrison, plus
  // reinforcements the owner could march in, less the help of allies attacking too.
  function expectedDefence(G, f, t, vs) {
    var D = defendStrength(t.u, t.q, vs || null) * wall(t), help = 0, reinf = 0;
    t.adj.forEach(function (j) {
      var q = G.provinces[j];
      if (t.owner !== REBELS && q.owner === t.owner) reinf += provStrength(q) * 0.35;
      else if (q.owner !== f && q.owner !== REBELS && q.owner !== t.owner && allied(G, f, q.owner) && hostile(G, q.owner, t.owner)) help += provStrength(q) * 0.25;
    });
    D += reinf * wall(t);
    return Math.max(D * 0.5, D - help);
  }

  // Enemies f should be hitting back at: those that took its land lately, or declared war on it.
  function underAttack(G, f) {
    var F = G.factions[f];
    return enemies(G, f).filter(function (e) {
      var w = G.wars[pairKey(f, e)];
      return (F.lastLoss[e] || -99) >= G.turn - CFG.revengeTurns || (w && w.aggressor === e && G.turn - w.since < CFG.revengeTurns);
    });
  }

  function aiDiplomacy(G, f) {
    var F = G.factions[f], P = F.pers, th = G.threat || {};
    var myS = factionStrength(G, f) + 1;
    var others = G.order.filter(function (o) { return o !== f && G.factions[o].alive; });
    var fronts = enemies(G, f).filter(function (e) { return borders(G, f, e); });

    // Peace with wars that are going badly, have gone stale, or make a second front.
    enemies(G, f).forEach(function (e) {
      var w = G.wars[pairKey(f, e)];
      if (!w || G.turn - w.since < 4) return;
      var losing = (F.lastLoss[e] || -99) > G.turn - 4 && factionStrength(G, e) > myS * 0.9;
      var stale = (F.lastGain[e] || -99) < G.turn - 12 && (F.lastLoss[e] || -99) < G.turn - 12;
      // On two fronts, settle the war that is paying least.
      var worstFront = fronts.length > 1 && fronts.slice().sort(function (a, b) {
        return ((F.lastGain[a] || -99) - (F.lastLoss[a] || -99) * 0.5) - ((F.lastGain[b] || -99) - (F.lastLoss[b] || -99) * 0.5);
      })[0] === e;
      var h = fullHegemon(G);
      var refocus = h && h !== f && e !== h && (atWar(G, f, h) || borders(G, f, h));
      if (h === e && coalitionAgainst(G, e) > 0.5 * factionStrength(G, e)) return;   // stay in the coalition
      if ((losing || stale || worstFront || refocus || !borders(G, f, e)) && G.rand() < (worstFront || refocus ? 0.7 : 0.4)) {
        if (G.factions[e].isPlayer) {
          if (!G.proposals.some(function (x) { return x.type === 'peace' && x.from === f; })) G.proposals.push({ type: 'peace', from: f, turn: G.turn });
        } else if (acceptsPeace(G, e, f)) makePeace(G, f, e);
      }
    });

    // Alliances with friends and fellow victims of a common threat.
    others.forEach(function (o) {
      if (allied(G, f, o) || atWar(G, f, o) || allies(G, f).length >= CFG.maxAllies) return;
      if (!acceptsAlliance(G, f, o)) return;
      if (G.rand() > 0.5) return;
      if (G.factions[o].isPlayer) {
        if (!G.proposals.some(function (x) { return x.type === 'alliance' && x.from === f; }))
          G.proposals.push({ type: 'alliance', from: f, turn: G.turn });
      } else if (acceptsAlliance(G, o, f)) formAlliance(G, f, o);
    });

    // Drop allies we have come to hate, and the hegemon once it threatens to swallow everyone.
    allies(G, f).forEach(function (o) {
      if (G.rel[f][o] < -20 && G.rand() < 0.3) breakAlliance(G, f, o);
      else if (balanced(G) && o === G.hegemon && G.rand() < 0.2 * alarm(G)) breakAlliance(G, f, o);
    });

    // Balance of power: join the war on the hegemon when the coalition can match it.
    var h = balanced(G) && G.hegemon;
    if (h && h !== f && !atWar(G, f, h) && !G.truces[pairKey(f, h)] && !allied(G, f, h) && borders(G, f, h)) {
      var c = coalitionAgainst(G, h, f);
      if (c > factionStrength(G, h) * CFG.balanceJoin && G.rand() < 0.35 * alarm(G)) { declareWar(G, f, h, { coalition: true }); return; }
    }
    h = fullHegemon(G);

    // No new war while one is being fought on our borders, except a coalition.
    var best = null, bestScore = 0, bestCoalition = false;
    others.forEach(function (o) {
      if (atWar(G, f, o) || G.truces[pairKey(f, o)] || !borders(G, f, o)) return;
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
        if (fronts.length) return;
        var ratio = myS / theirS;
        if (G.turn < 4 || G.rel[f][o] > 15 || ratio < CFG.warRatio - 0.6 * P.aggression) return;
        score = P.aggression * Math.min(ratio - 1, 2) * 0.5 - G.rel[f][o] / 100 + 0.3 * alliesIn + 0.15 * busy;
        if (isAlly) score -= P.loyalty * 2;
        // Land-hungry factions look for wars once rebel land runs out.
        var rebelTargets = owned(G, f).some(function (p) { return p.adj.some(function (j) { return G.provinces[j].owner === REBELS; }); });
        if (rebelTargets) score -= 0.4;
      }
      if (score > bestScore) { bestScore = score; best = o; bestCoalition = isCoalition; }
    });
    var chance = bestCoalition ? Math.min(0.6, bestScore * 0.35) : Math.min(0.5, bestScore * CFG.warEagerness * 1.5 * (0.5 + P.aggression));
    if (best && G.rand() < chance) declareWar(G, f, best, { coalition: bestCoalition });
  }

  // What to raise in p: the faction's own taste blended with the job, then bent to counter the enemies next door.
  function aiMix(G, f, p, role) {
    var F = G.factions[f], base = role === 'defend' ? MIX_DEFEND : MIX_ATTACK, own = F.pers.mix || DEFAULT_MIX, mix = {};
    KINDS.forEach(function (k) { var v = 0.6 * (base[k] || 0) + 0.4 * (own[k] || 0); if (v > 0) mix[k] = v; });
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
    return mix;
  }

  // Spending by payback rather than dice: defend first, then whatever returns most.
  function aiSpend(G, f) {
    var F = G.factions[f], P = F.pers;
    var mine = owned(G, f);
    if (!mine.length) return;
    var net = income(G, f) - upkeep(G, f);
    var reserve = Math.max(0, -net) + 2;          // never spend into desertion
    var atWarNow = enemies(G, f).some(function (e) { return borders(G, f, e); });
    var targets = mine.some(function (p) { return p.adj.some(function (j) { var q = G.provinces[j]; return q.owner !== f && hostile(G, f, q.owner); }); });
    // The army it wants, measured by what it costs to keep each turn.
    var wantUp = income(G, f) * CFG.armyShare * (0.7 + 0.5 * P.aggression + (atWarNow ? 0.25 : 0));
    if (balanced(G) && G.hegemon && G.hegemon !== f && borders(G, f, G.hegemon)) wantUp *= 1 + (CFG.armsBoost - 1) * alarm(G);   // an arms race on the hegemon's border
    var invaded = enemies(G, f).some(function (e) { return (F.lastLoss[e] || -99) >= G.turn - 4; });
    if (invaded) wantUp *= CFG.mobilise;          // losing land: put the money into the army
    function up() { return upkeep(G, f); }

    // The kind of the mix furthest below its share, among those the budget can still pay for.
    function nextKind(mix, bought, budget) {
      var tot = 0, nb = 0, k, best = null, bestGap = -Infinity;
      for (k in mix) tot += mix[k];
      for (k in bought) nb += bought[k];
      for (k in mix) {
        if (!mix[k] || unitCost(F, k) > budget) continue;
        var gap = mix[k] / tot - (bought[k] || 0) / Math.max(1, nb);
        if (gap > bestGap) { bestGap = gap; best = k; }
      }
      return best;
    }
    // Raises men of the mix in p, one at a time, until the gold or the defence wanted runs out. Returns men raised.
    function raise(p, mix, budget, want) {
      var bought = {}, n = 0, got = 0;
      for (var guard = 0; guard < 400; guard++) {
        if (want != null && got >= want) break;
        var k = nextKind(mix, bought, Math.min(budget, F.gold - reserve));
        if (!k || !recruit(G, f, p.i, k, 1)) break;
        budget -= unitCost(F, k); bought[k] = (bought[k] || 0) + 1; n++;
        got += UNITS[k].def * qualityMult(F.tech);
      }
      return n;
    }

    // 1. Shore up provinces that would fall to the armies next to them.
    mine.map(function (p) { return { p: p, gap: garrisonNeed(G, f, p) - holding(p) }; })
      .filter(function (x) { return x.gap > 0 && threatAt(G, f, x.p) > 0; })
      .sort(function (a, b) { return b.gap * (b.p.wealth + b.p.level) - a.gap * (a.p.wealth + a.p.level); })
      .forEach(function (x) { if (up() < wantUp * 1.3) raise(x.p, aiMix(G, f, x.p, 'defend'), F.gold - reserve, x.gap); });

    // 2. Better troops once the army is big enough for it to matter.
    var techGoal = Math.min(CFG.techMax, Math.floor(0.5 + P.tech * 1.5 + income(G, f) / CFG.techAppetite));
    if (F.tech < techGoal && F.gold - reserve >= techCost(F)) upgradeTech(G, f);

    // 3. Development where it pays back soonest, in provinces that are safe.
    var keepRate = marginalKeep(G, f);
    var horizon = 8 + 10 * P.growth - (atWarNow ? 4 : 0);
    for (var k = 0; k < 6; k++) {
      var best = null, bestPay = Infinity;
      mine.forEach(function (p) {
        if (p.level >= CFG.levelMax || threatAt(G, f, p) > holding(p) * wall(p)) return;
        var gain = p.wealth * 0.5 * keepRate * settled(p);
        var pay = improveCost(p) / gain;
        if (pay < bestPay) { bestPay = pay; best = p; }
      });
      if (!best || bestPay > horizon || F.gold - reserve < improveCost(best)) break;
      if (invaded && up() < wantUp) break;
      // Leave money for the army when it is short.
      if (up() < wantUp * 0.6 && targets && F.gold - improveCost(best) < manCost(F) * 6) break;
      improve(G, f, best.i);
    }

    // 4. The rest goes on troops at the staging point, up to what the treasury can keep paying for.
    var room = wantUp - up();
    if (room > CFG.upkeep && targets) {
      var spot = F.stage != null && G.provinces[F.stage].owner === f ? G.provinces[F.stage] : null;
      if (!spot) spot = mine.slice().sort(function (a, b) { return threatAt(G, f, b) - threatAt(G, f, a); })[0];
      raise(spot, aiMix(G, f, spot, 'attack'), Math.min(F.gold - reserve, room / CFG.upkeep * manCost(F)), null);
    }
  }

  // opts (used by the lookahead to try variations): threshDelta raises or lowers
  // the odds needed to attack, commit is the win chance each attack is sized for,
  // skip lists targets to leave alone, noAttack only repositions.
  // Returns the targets attacked, best first.
  function aiMilitary(G, f, opts) {
    opts = opts || {};
    var F = G.factions[f], P = F.pers;
    var thresh = CFG.attackOdds - 0.25 * P.aggression + (opts.threshDelta || 0), commit = opts.commit || 0.9;
    var need = {}, avenge = {};
    owned(G, f).forEach(function (p) { need[p.i] = garrisonNeed(G, f, p); });
    underAttack(G, f).forEach(function (e) { avenge[e] = true; });
    // Men free to leave p, keeping enough defence behind: this turn's recruits cannot march but still count
    // towards the garrison, the best attackers go first and the best defenders stay.
    function spare(p, bold) {
      var keep = need[p.i] * (bold ? CFG.counterGarrison : 1);
      var free = orderableArmy(G, p.i), D = holding(p), qm = qualityMult(p.q), send = {};
      ATTACKERS.forEach(function (k) {
        var have = free[k] || 0;
        if (!have) return;
        var v = UNITS[k].def * qm, n = Math.min(have, Math.floor((D - keep) / v + 1e-9));
        if (n > 0) { send[k] = n; D -= n * v; }
      });
      return send;
    }
    function hostileTargets() {
      var targets = {};
      owned(G, f).forEach(function (p) {
        p.adj.forEach(function (j) {
          var q = G.provinces[j];
          if (q.owner !== f && hostile(G, f, q.owner)) targets[j] = true;
        });
      });
      return Object.keys(targets).map(Number);
    }

    // 1. Attack orders, best prizes first, pooling troops from every adjacent province.
    //    Each is sized against the defence expected when it lands.
    var chosen = {}, attacked = [];
    for (var round = 0; round < (opts.noAttack ? 0 : 8); round++) {
      var plans = [];
      hostileTargets().forEach(function (j) {
        if (chosen[j] || (opts.skip && opts.skip.indexOf(j) >= 0)) return;
        var t = G.provinces[j], counter = !!avenge[t.owner] || (t.prev === f && G.turn - t.prevTurn < CFG.revengeTurns);
        var srcs = [], pool = {}, qm = 0, men = 0;
        t.adj.forEach(function (k) {
          var p = G.provinces[k];
          if (p.owner !== f) return;
          var u = spare(p, counter), n = total(u);
          if (n > 0) { srcs.push({ p: k, u: u, men: n, q: p.q }); addArmy(pool, u); qm += n * p.q; men += n; }
        });
        if (!men) return;
        var q = qm / men, tot = attackStrength(pool, q, t.u);
        var D = expectedDefence(G, f, t, pool);
        // Allies share their plans: a garrison facing several armies splits between them.
        var friends = balanced(G) ? alliedAttack(G, f, j) : 0;
        if (friends) D *= tot / (tot + friends);
        var wp = winProb(tot, D);
        if (wp < thresh - (counter ? CFG.counterOdds : 0)) return;
        var value = (t.wealth + t.level) * (t.owner === REBELS ? 1 : 1.25) * wp;
        if (t.prev === f && G.turn - t.prevTurn < 30) value *= CFG.retake;   // take back what was ours
        // At war, go for the provinces the enemy has left thinly held.
        if (t.owner !== REBELS && atWar(G, f, t.owner)) value *= 1 + CFG.raid * clamp(1 - 2 * D / tot, 0, 1);
        if (friends) value *= 1.3;
        if (avenge[t.owner]) value *= CFG.revenge;                           // hit back at whoever just took our land
        if (balanced(G) && t.owner !== REBELS) {
          if (t.owner === G.hegemon) value *= 1 + (CFG.focusLeader - 1) * alarm(G);
          // Strike where a friend is also pressing, so the defender cannot hold both.
          if (t.adj.some(function (k) { var o = G.provinces[k].owner; return o !== f && o !== REBELS && o !== t.owner && atWar(G, o, t.owner) && !hostile(G, o, f); })) value *= 1.2;
        }
        plans.push({ t: j, srcs: srcs, tot: tot, men: men, D: D, value: value });
      });
      if (!plans.length) break;
      plans.sort(function (a, b) { return b.value - a.value; });
      var pl = plans[0];
      var frac = 1;
      for (var x = 0.4; x < 1; x += 0.1) {
        var s = pl.tot * x, surv = pl.men * x * (1 - Math.min(0.9, CFG.winnerLoss * pl.D / s));
        if (winProb(s, pl.D) >= commit && surv >= 2) { frac = x; break; }
      }
      pl.srcs.forEach(function (s) { addOrder(G, f, s.p, pl.t, frac >= 1 ? s.u : drawArmy(s.u, Math.max(1, Math.round(s.men * frac)))); });
      chosen[pl.t] = true; attacked.push(pl.t);
    }

    // 2. Pick the next objective and mass troops beside it, favouring targets
    //    an ally is also fighting for.
    var best = null, bestScore = -1;
    hostileTargets().forEach(function (j) {
      var t = G.provinces[j];
      var sc = (t.wealth + t.level + (t.owner === REBELS ? 0 : 2)) / (expectedDefence(G, f, t) + 4);
      if (j === F.focus) sc *= 1.5;     // stick with a plan
      if (avenge[t.owner]) sc *= CFG.revenge;
      else if (t.owner !== REBELS && atWar(G, f, t.owner)) sc *= 1.5;
      if (balanced(G) && t.owner === G.hegemon) sc *= 1 + (CFG.focusLeader - 1) * alarm(G);
      if (sc > bestScore) { bestScore = sc; best = j; }
    });
    F.focus = best;
    if (best == null) return attacked;
    var stage = null;
    G.provinces[best].adj.forEach(function (k) {
      var p = G.provinces[k];
      if (p.owner === f && (!stage || provStrength(p) > provStrength(stage))) stage = p;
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
        if (step != null) addOrder(G, f, p.i, step, u);
      });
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
      orders: [], reports: [], log: [], history: [], proposals: [], threat: G.threat, pending: null
    };
    G.order.forEach(function (f) {
      var F = G.factions[f], D = {};
      for (var k in F) D[k] = F[k];
      D.lastGain = copy(F.lastGain); D.lastLoss = copy(F.lastLoss);
      C.factions[f] = D;
      C.rel[f] = copy(G.rel[f]);
    });
    C.rand = makeRand(C);
    return C;
  }
  function copy(o) { var r = {}; for (var k in o) r[k] = o[k]; return r; }

  // A power's position in gold terms: land is worth ten turns of its income,
  // armies what they cost; enemy armies count against it.
  function evaluate(G, f) {
    if (!G.factions[f].alive) return -1e5;
    var v = 0;
    G.provinces.forEach(function (p) {
      if (p.owner === f) v += p.wealth * (1 + 0.5 * (p.level - 1)) * 10 + provStrength(p) * 4;
      else if (p.owner !== REBELS && atWar(G, f, p.owner)) v -= provStrength(p) * 1.5;
    });
    return v;
  }

  function predictOthers(C, f) {
    C.order.forEach(function (o) { if (o !== f && C.factions[o].alive) aiMilitary(C, o); });
  }

  function aiMilitaryLookahead(G, f) {
    var base = cloneState(G);
    predictOthers(base, f);                      // what everyone else will probably do
    var predicted = base.orders.slice();
    var best = null, bestScore = -Infinity, firstTarget = null, hit = underAttack(G, f).length > 0;
    VARIANTS.forEach(function (v, vi) {
      var opts = v;
      if (hit && (v.noAttack || v.threshDelta > 0)) return;      // under attack: no sitting it out
      if (v.skipFirst) { if (firstTarget == null) return; opts = { skip: [firstTarget] }; }
      var score = 0;
      for (var s = 0; s < CFG.lookaheadSamples; s++) {
        var C = cloneState(base);
        C.orders = predicted.map(copy);
        C.rs = (G.rs ^ (0x9E3779B9 * (s + 1))) | 0;
        var hit = aiMilitary(C, f, opts);
        if (vi === 0 && s === 0) firstTarget = hit[0] != null ? hit[0] : null;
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
    CFG: CFG, REBELS: REBELS, UNITS: UNITS, KINDS: KINDS, VS: VS, newGame: newGame, endTurn: endTurn, finishTurn: finishTurn, startTurn: startTurn,
    decide: decide, pendingBattle: pendingBattle, retreatOption: retreatOption,
    addOrder: addOrder, removeOrder: removeOrder, ordersOf: ordersOf, orderable: orderable, orderableArmy: orderableArmy, reserved: reserved, reservedArmy: reservedArmy,
    attackPreview: attackPreview, assaultOdds: assaultOdds, holdChance: holdChance, resolveOrders: resolveOrders, serialize: serialize, deserialize: deserialize,
    hostile: hostile, dominance: dominance, hegemonTest: hegemonTest, claimVictory: claimVictory, efficiency: efficiency, keepShare: keepShare, marginalKeep: marginalKeep, hoardLoss: hoardLoss, alarm: alarm, fullHegemon: fullHegemon, settled: settled, grossIncome: grossIncome,
    threatLevels: threatLevels, ai: { diplomacy: aiDiplomacy, spend: aiSpend, military: aiMilitary, lookahead: aiMilitaryLookahead, threatAt: threatAt, garrisonNeed: garrisonNeed, mix: aiMix },
    improve: improve, upgradeTech: upgradeTech, recruit: recruit,
    declareWar: declareWar, makePeace: makePeace, formAlliance: formAlliance, breakAlliance: breakAlliance,
    acceptsAlliance: acceptsAlliance, acceptsPeace: acceptsPeace,
    size: size, income: income, upkeep: upkeep, upkeepOf: upkeepOf, totalMen: totalMen, factionStrength: factionStrength,
    provIncome: provIncome, provStrength: provStrength, defenceOf: defenceOf, strengthOf: strengthOf, qualityMult: qualityMult,
    attackStrength: attackStrength, defendStrength: defendStrength, cohesion: cohesion, matchup: matchup,
    total: total, copyArmy: copyArmy, addArmy: addArmy, subArmy: subArmy, drawArmy: drawArmy, mixArmy: mixArmy, describe: describe, takeLosses: takeLosses,
    winProb: winProb, available: available, availableArmy: availableArmy, improveCost: improveCost, techCost: techCost, manCost: manCost, unitCost: unitCost, armyCost: armyCost,
    atWar: atWar, allied: allied, allies: allies, enemies: enemies, borders: borders, owned: owned, fname: fname
  };
})();

if (typeof module !== 'undefined') module.exports = EENGINE;
