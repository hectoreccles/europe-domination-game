// DRAFT, not verified: this port does not yet print the same numbers as the original old-ai/stages.js
// (`cd old-ai && jsc stages.js -- 2 60 honest 0 "" - english,french` differs). The AI is due to be rewritten, so it was left here.
//
// Stage and exploit tester: plays one faction (the "bot") through many games and reports when it reaches each
// share of Europe's income, and how often it wins.
//
//   npm run stages -- --seeds 10 --turns 150 --mode honest --skill 0 [--cfg brain=1,cards=1] [--factions english,french]
//                     [--workers 8]
//
// --mode: honest  the AI's own brain with a bold personality
//         cheese  hit and run wars, ignoring truces
//         turtle  stop at `cap` provinces, then only develop, research and defend
//         chest   turtle and hoard gold until turn `at`, then spend it all and attack
//         park    grow to `park` share of income, sit there `hold` turns hoarding, then attack
//         (cfg brain=1 with honest: the bot plays the trained Cunning brain, as the computer courts do there)
// --skill: extra income as a multiple of real income, standing in for a human out-playing the AI.
// --cfg: engine rule overrides plus the bot's own settings (see BOT below).
import { parseArgs } from 'node:util';
import type { FactionId, GameState, Province } from '../src/engine/types.ts';
import { E, EDATA } from './lib/engine.ts';
import { defaultWorkers, isMainThread, runJobs, serveJobs, workerSettings } from './lib/pool.ts';

interface Settings {
  turns: number;
  mode: string;
  skill: number;
  cfg: string;
}
/** The bot's own settings, set from --cfg like the rules. */
interface Bot {
  cap: number;
  at: number;
  park: number;
  hold: number;
  tech: number;
  seedBase: number;
  /** 1: the bot plays its trained Cunning brain. */
  brain: number;
  /** The computer courts' style: 0 feudal, 1 cunning, 2 varied (-1: the engine's default). */
  style: number;
  /** 0: no leaders. */
  leaders: number;
  /** The bot's own leaderOdds / leaderFlee genes (-1: its brain's). */
  lodds: number;
  lflee: number;
  /** 1: the bot plays fortune cards (the computer's own choices); 2: every court does. */
  cards: number;
  /** 1: the computer courts value edicts over their lifetime. */
  aiup: number;
  /** a+b+k:v: upgrade switches for every computer court, never the bot. */
  aiv?: string;
  /** gene:value+gene:value: brain genes for every computer court, over its own brain. */
  aig?: string;
}

const STRONG: Record<string, number> = { aggression: 1, growth: 0.55, tech: 0.9, caution: 0.15, loyalty: 0.1 };
const TH = [0.15, 0.2, 0.25, 0.3, 0.45];
const SNAP_TURNS = [20, 40, 60, 80, 100, 150];

/** What one game adds to the totals. */
interface GameResult {
  offers: number;
  skips: number;
  lfights: number;
  lruin: number;
  lplans: number;
  /** For each share threshold reached: the turn and how the bot stood then. */
  hits: ({ t: number; size: number; gold: number; tech: number; lvl: number } | null)[];
  snaps: Record<number, { share: number; size: number; gold: number; map: number; tech: number; lvl: number; inc: number; men: number }>;
  cards: number;
  held: number;
  dead: boolean;
  fell: boolean;
  /** The turn the bot won, or 0. */
  win: number;
  hegT: number;
  /** The attack, for chest and park: its chest, its share at 0/10/20/30 turns, and whether the bot then met dominance. */
  blitz: { chest: number; at: Record<number, number>; won: boolean } | null;
}

function setup(s: Settings) {
  const MODE = s.mode,
    SKILL = s.skill,
    TURNS = s.turns;
  const B: Bot = {
    cap: 10,
    at: 60,
    park: 0.24,
    hold: 20,
    tech: 1,
    seedBase: 10000,
    brain: 0,
    style: -1,
    leaders: 1,
    lodds: -1,
    lflee: -1,
    cards: 0,
    aiup: 0,
  };
  for (const kv of s.cfg.split(',')) {
    if (!kv) continue;
    const p = kv.split('=') as [string, string];
    if (p[0] === 'aiv') B.aiv = p[1];
    else if (p[0] === 'aig') B.aig = p[1];
    else if (p[0] in B) (B as unknown as Record<string, number>)[p[0]] = +p[1];
    else (E.CFG as Record<string, unknown>)[p[0]] = +p[1];
  }
  const share = (G: GameState, f: FactionId) => E.hegemonTest(G, f).share;
  function mapIncome(G: GameState) {
    let t = 0;
    for (const p of G.provinces) if (p.owner === E.REBELS) t += E.provIncome(p);
    for (const f of G.order) t += E.income(G, f);
    return t;
  }
  function avgLevel(G: GameState, f: FactionId) {
    const ps = E.owned(G, f);
    let s = 0;
    for (const p of ps) s += p.level;
    return ps.length ? s / ps.length : 0;
  }

  function cheeseDiplomacy(G: GameState, f: FactionId) {
    const F = G.factions[f]!;
    for (const e of E.enemies(G, f)) if ((F.lastGain[e] || -99) >= G.turn - 3 && E.acceptsPeace(G, e, f)) E.makePeace(G, f, e);
    if (E.enemies(G, f).length) return;
    const mine = E.factionStrength(G, f);
    let best: FactionId | null = null,
      br = 1.3;
    for (const o of G.order) {
      if (o === f || !G.factions[o]!.alive || !E.borders(G, f, o)) continue;
      const r = mine / (E.factionStrength(G, o) + 1);
      if (r > br) {
        br = r;
        best = o;
      }
    }
    const rebelsLeft = E.owned(G, f).some((p) => p.adj.some((j) => G.provinces[j]!.owner === E.REBELS));
    if (best && (!rebelsLeft || br > 2.5)) E.declareWar(G, f, best);
  }
  // A human turtle: develop everything whatever the payback, buy troop quality, and keep
  // the garrisons the AI would. Everything else stays in the treasury.
  function turtleSpend(G: GameState, f: FactionId, develop?: boolean) {
    const F = G.factions[f]!;
    let again = develop !== false;
    while (again) {
      again = false;
      E.owned(G, f)
        .sort((a, b) => E.improveCost(a) / a.wealth - E.improveCost(b) / b.wealth)
        .forEach((p) => {
          if (p.level < E.CFG.levelMax && F.gold - 20 >= E.improveCost(p) && E.improve(G, f, p.i)) again = true;
        });
    }
    if (B.tech && F.tech < E.CFG.techMax && avgLevel(G, f) >= 2.5) E.upgradeTech(G, f);
    const allow = Math.min(F.gold, E.income(G, f) * 0.5),
      hidden = F.gold - allow;
    F.gold = allow;
    E.ai.spend(G, f);
    F.gold += hidden;
  }
  // All in: every coin on men at the front, keeping enough to pay them for six turns.
  function blitzSpend(G: GameState, f: FactionId) {
    const F = G.factions[f]!,
      C = E.CFG as Record<string, number>,
      c = C.manCost! + C.manTechCost! * F.tech;
    if (B.tech && F.tech < 3 && F.gold > 3 * C.techBase! * (F.tech + 1) ** 1.5) E.upgradeTech(G, f);
    E.ai.spend(G, f);
    const mine = E.owned(G, f);
    if (!mine.length) return;
    let spot: Province | null = F.stage != null && G.provinces[F.stage]!.owner === f ? G.provinces[F.stage]! : null;
    if (!spot) spot = mine.slice().sort((a, b) => E.ai.threatAt(G, f, b) - E.ai.threatAt(G, f, a))[0]!;
    const men = E.totalMen(G, f),
      inc = E.income(G, f),
      up = E.CFG.upkeep;
    let n = Math.floor(F.gold / c);
    if ((men + n) * up > inc) n = Math.floor((F.gold + 6 * inc - 6 * up * men) / (c + 6 * up));
    // biome-ignore lint/suspicious/noExplicitAny: the old tool's recruit(G, f, at, n), with no kind (kept as it was)
    if (n > 0) (E.recruit as any)(G, f, spot.i, n);
  }
  function proposals(G: GameState, f: FactionId, peaceful?: boolean) {
    for (const p of G.proposals) {
      if (p.type === 'alliance') E.formAlliance(G, f, p.from);
      if (p.type === 'peace' && (peaceful || E.enemies(G, f).length > 1)) E.makePeace(G, f, p.from);
    }
    G.proposals = [];
  }
  function setPers(G: GameState, f: FactionId, strong: boolean) {
    const P = G.factions[f]!.pers as unknown as Record<string, number>;
    if (strong) for (const k in STRONG) P[k] = STRONG[k]!;
    else {
      P.growth = 1;
      P.tech = 0.9;
      P.aggression = 0.2;
      P.caution = 0.5;
    }
  }

  interface BotState {
    parked?: number;
    blitz?: number;
    chest?: number;
    share0?: number;
    size0?: number;
  }
  function botTurn(G: GameState, f: FactionId, st: BotState) {
    const F = G.factions[f]!;
    if (!F.alive) return;
    F.gold += E.income(G, f) * SKILL;
    if (MODE === 'honest') {
      proposals(G, f);
      E.ai.diplomacy(G, f);
      E.ai.spend(G, f);
      E.ai.military(G, f);
      return;
    }
    if (MODE === 'cheese') {
      proposals(G, f);
      cheeseDiplomacy(G, f);
      E.ai.spend(G, f);
      E.ai.military(G, f);
      return;
    }
    let blitz: boolean | number | undefined = false,
      quiet: boolean | number | undefined = false;
    if (MODE === 'turtle') quiet = E.size(G, f) >= B.cap;
    else if (MODE === 'chest') {
      blitz = G.turn >= B.at;
      quiet = !blitz && E.size(G, f) >= B.cap;
    } else if (MODE === 'park') {
      if (!st.parked && share(G, f) >= B.park) st.parked = G.turn;
      blitz = st.parked && G.turn >= st.parked + B.hold;
      quiet = st.parked && !blitz;
    }
    if (blitz) {
      if (!st.blitz) {
        st.blitz = G.turn;
        st.chest = F.gold;
        st.share0 = share(G, f);
        st.size0 = E.size(G, f);
        setPers(G, f, true);
      }
      proposals(G, f);
      cheeseDiplomacy(G, f);
      blitzSpend(G, f);
      E.ai.military(G, f);
      return;
    }
    if (MODE === 'park' && !st.parked) {
      proposals(G, f);
      E.ai.diplomacy(G, f);
      E.ai.spend(G, f);
      E.ai.military(G, f);
      return;
    }
    proposals(G, f, true);
    for (const e of E.enemies(G, f)) if (E.acceptsPeace(G, e, f)) E.makePeace(G, f, e);
    // Parked just under the line: stop developing if that would carry us over it.
    turtleSpend(G, f, MODE !== 'park' || share(G, f) < B.park + 0.005);
    if (!quiet || E.enemies(G, f).length) E.ai.military(G, f);
    else E.ai.military(G, f, { noAttack: true });
  }

  return function play([f, i]: [FactionId, number]): GameResult {
    const res: GameResult = {
      offers: 0,
      skips: 0,
      lfights: 0,
      lruin: 0,
      lplans: 0,
      hits: TH.map(() => null),
      snaps: {},
      cards: 0,
      held: 0,
      dead: false,
      fell: false,
      win: 0,
      hegT: 0,
      blitz: null,
    };
    // The bot's card choices (start, and one after every battle its leader wins), taken by the computer's own
    // rule: the most valuable card it can use, played at once unless it is an edict, which it keeps.
    function takeOffers(G: GameState) {
      while (G.offer) {
        const o = G.offer,
          w = G.offerWhere,
          n = (G.offerQueue || []).shift();
        G.offer = n ? n.cards : null;
        G.offerWhere = n ? n.where : null;
        const before = G.factions[f]!.cards || 0;
        E.aiTakeCard(G, f, o, w ?? null);
        res.offers++;
        if ((G.factions[f]!.cards || 0) === before) res.skips++;
      }
    }
    const diff =
      (['easy', 'medium', 'hard', 'veryhard', 'extreme', 'outrageous', 'absurd', 'cunning'] as const)[E.CFG.difficulty as number] ||
      'medium';
    const G = E.newGame(EDATA, {
      seed: B.seedBase + i,
      player: f,
      difficulty: diff as never,
      style: (['feudal', 'cunning', 'varied'] as const)[B.style] as never,
      leaders: !!B.leaders,
      cards: B.cards > 0,
      cardsAll: B.cards > 1,
    });
    if (B.aiup) for (const o of G.order) if (o !== f) G.factions[o]!.aiv = { worthEdict: 1 };
    if (B.aig)
      for (const o of G.order) {
        if (o === f) continue;
        const br: Record<string, number> = G.factions[o]!.brain ? JSON.parse(JSON.stringify(G.factions[o]!.brain)) : {};
        for (const x of B.aig.split('+')) {
          const q = x.split(':');
          br[q[0]!] = +q[1]!;
        }
        G.factions[o]!.brain = br;
      }
    if (B.aiv)
      for (const o of G.order) {
        if (o === f) continue;
        G.factions[o]!.aiv = G.factions[o]!.aiv || {};
        const v = G.factions[o]!.aiv!;
        for (const x of B.aiv.split('+')) {
          const q = x.split(':');
          v[q[0]!] = q.length > 1 ? +q[1]! : 1;
        }
      }
    takeOffers(G);
    (E.HOOK as Record<string, unknown>).cardN = 0;
    if (B.brain && E.TRAINED[f]) G.factions[f]!.brain = E.TRAINED[f];
    else setPers(G, f, MODE === 'honest' || MODE === 'cheese' || MODE === 'park');
    if (B.lodds >= 0 || B.lflee >= 0) {
      const br: Record<string, number> = G.factions[f]!.brain ? JSON.parse(JSON.stringify(G.factions[f]!.brain)) : {};
      G.factions[f]!.brain = br;
      if (B.lodds >= 0) br.leaderOdds = B.lodds;
      if (B.lflee >= 0) br.leaderFlee = B.lflee;
    }
    E.HOOK.leader = (_G2: GameState, who: FactionId, _p: unknown, _outs: unknown, _role: unknown, got: unknown) => {
      if (who === f) {
        res.lfights++;
        if (!got) res.lruin++;
      }
    };
    E.HOOK.plan = (_G2: GameState, who: FactionId) => {
      if (who === f) res.lplans++;
    };
    const hit = TH.map(() => 0),
      st: BotState = {},
      at: Record<number, number> = {};
    let won = 0,
      hegT = 0;
    while (G.turn < TURNS && !G.winner) {
      takeOffers(G);
      botTurn(G, f, st);
      E.endTurn(G);
      const F = G.factions[f]!;
      if (!F.alive) break;
      const sh = share(G, f);
      TH.forEach((th, j) => {
        if (!hit[j] && sh >= th) {
          hit[j] = G.turn;
          res.hits[j] = { t: G.turn, size: E.size(G, f), gold: F.gold, tech: F.tech, lvl: avgLevel(G, f) };
        }
      });
      if (G.hegemon === f) hegT++;
      if (st.blitz) {
        for (const d of [10, 20, 30]) if (G.turn === st.blitz + d) at[d] = sh;
        if (at[0] == null) at[0] = st.share0!;
      }
      if (!won && E.dominance(G, f).met) won = G.turn;
      if (SNAP_TURNS.indexOf(G.turn) >= 0)
        res.snaps[G.turn] = {
          share: sh,
          size: E.size(G, f),
          gold: F.gold,
          map: mapIncome(G),
          tech: F.tech,
          lvl: avgLevel(G, f),
          inc: E.income(G, f),
          men: E.totalMen(G, f),
        };
      if (won) break;
    }
    const F = G.factions[f]!;
    res.cards = F.cards || 0;
    res.held = (F.held || []).length;
    res.dead = !F.alive;
    res.fell = !!F.fell;
    res.win = won || (G.winner === f ? G.turn : 0);
    res.hegT = hegT;
    if (st.blitz) res.blitz = { chest: st.chest!, at, won: !!won };
    return res;
  };
}

/** Adds the games up in the order they were dealt, exactly as the old tool did as it went, and reports. */
function report(s: Settings, results: GameResult[], cfgText: string) {
  const B = { cards: 0 };
  for (const kv of s.cfg.split(',')) if (kv.split('=')[0] === 'cards') B.cards = +kv.split('=')[1]!;
  const agg = {
    lfights: 0,
    lruin: 0,
    lplans: 0,
    fell: 0,
    n: 0,
    dead: 0,
    win: 0,
    winT: 0,
    heg: 0,
    hegT: 0,
    blitz: 0,
    chest: 0,
    b10: 0,
    b20: 0,
    b30: 0,
    bn: 0,
  } as Record<string, number>;
  const first = TH.map(() => ({ n: 0, t: 0, size: 0, gold: 0, tech: 0, lvl: 0 }));
  const snaps: Record<
    number,
    { n: number; share: number; size: number; gold: number; map: number; tech: number; lvl: number; inc: number; men: number }
  > = {};
  for (const t of SNAP_TURNS) snaps[t] = { n: 0, share: 0, size: 0, gold: 0, map: 0, tech: 0, lvl: 0, inc: 0, men: 0 };
  for (const r of results) {
    agg.offers = (agg.offers || 0) + r.offers;
    agg.skips = (agg.skips || 0) + r.skips;
    agg.lfights! += r.lfights;
    agg.lruin! += r.lruin;
    agg.lplans! += r.lplans;
    r.hits.forEach((h, j) => {
      if (!h) return;
      const o = first[j]!;
      o.n++;
      o.t += h.t;
      o.size += h.size;
      o.gold += h.gold;
      o.tech += h.tech;
      o.lvl += h.lvl;
    });
    for (const t of SNAP_TURNS) {
      const x = r.snaps[t];
      if (!x) continue;
      const sn = snaps[t]!;
      sn.n++;
      sn.share += x.share;
      sn.size += x.size;
      sn.gold += x.gold;
      sn.map += x.map;
      sn.tech += x.tech;
      sn.lvl += x.lvl;
      sn.inc += x.inc;
      sn.men += x.men;
    }
    agg.cards = (agg.cards || 0) + r.cards;
    agg.held = (agg.held || 0) + r.held;
    agg.n!++;
    if (r.dead) agg.dead!++;
    if (r.fell) agg.fell!++;
    if (r.win) {
      agg.win!++;
      agg.winT! += r.win;
    }
    if (r.hegT) agg.heg!++;
    agg.hegT! += r.hegT;
    if (r.blitz) {
      const at = r.blitz.at,
        won = r.blitz.won;
      agg.blitz!++;
      agg.chest! += r.blitz.chest;
      if (at[0] != null) {
        agg.bn!++;
        agg.b10! += (at[10] != null ? at[10] : won ? 0.45 : 0) - at[0];
        agg.b20! += (at[20] != null ? at[20] : won ? 0.45 : 0) - at[0];
        agg.b30! += (at[30] != null ? at[30] : won ? 0.45 : 0) - at[0];
        agg.b0 = (agg.b0 || 0) + at[0];
      }
    }
  }
  const A = agg as Record<string, number>,
    pc = (x: number) => `${Math.round(x * 100)}%`;
  if (B.cards)
    console.log(
      `  cards a game ${((A.cards || 0) / A.n!).toFixed(1)} (choices ${((A.offers || 0) / A.n!).toFixed(1)}, turned down for gold ${((A.skips || 0) / A.n!).toFixed(1)}, edicts held at the end ${((A.held || 0) / A.n!).toFixed(1)})`,
    );
  console.log(
    `${s.mode} skill ${s.skill} [${cfgText}] games ${A.n}: WINS ${pc(A.win! / A.n!)}${A.win ? ` at turn ${Math.round(A.winT! / A.win)}` : ''}, destroyed ${pc(A.dead! / A.n!)}, ever hegemon ${pc(A.heg! / A.n!)}, hegemon turns ${(A.hegT! / A.n!).toFixed(1)}, fell with leader ${pc(A.fell! / A.n!)}, leader attacks ${(A.lplans! / A.n!).toFixed(1)} a game, battles lost ${A.lfights}`,
  );
  if (A.blitz)
    console.log(
      `  attack launched in ${pc(A.blitz / A.n!)} with chest ${Math.round(A.chest! / A.blitz)} gold at share ${pc((A.b0 || 0) / Math.max(1, A.bn!))}; share change after 10/20/30 turns: ${[A.b10!, A.b20!, A.b30!].map((v) => ((v / Math.max(1, A.bn!)) * 100).toFixed(1)).join(' / ')} points`,
    );
  TH.forEach((th, j) => {
    const o = first[j]!;
    console.log(
      `  reach ${th * 100}%: ${pc(o.n / A.n!)} of games, turn ${o.n ? (o.t / o.n).toFixed(0) : '-'}, provs ${o.n ? (o.size / o.n).toFixed(1) : '-'}, level ${o.n ? (o.lvl / o.n).toFixed(2) : '-'}, gold ${o.n ? (o.gold / o.n).toFixed(0) : '-'}, tech ${o.n ? (o.tech / o.n).toFixed(1) : '-'}`,
    );
  });
  for (const t of Object.keys(snaps)) {
    const x = snaps[+t]!;
    if (x.n)
      console.log(
        `  turn ${t} (${x.n} still playing): share ${((x.share / x.n) * 100).toFixed(1)}% provs ${(x.size / x.n).toFixed(1)} level ${(x.lvl / x.n).toFixed(2)} income ${(x.inc / x.n).toFixed(0)} men ${(x.men / x.n).toFixed(0)} gold ${(x.gold / x.n).toFixed(0)} tech ${(x.tech / x.n).toFixed(1)} map income ${(x.map / x.n).toFixed(0)}`,
      );
  }
}

if (isMainThread) {
  const { values: a } = parseArgs({
    options: {
      seeds: { type: 'string', default: '10' },
      turns: { type: 'string', default: '150' },
      mode: { type: 'string', default: 'honest' },
      skill: { type: 'string', default: '0' },
      cfg: { type: 'string', default: '' },
      factions: { type: 'string', default: 'english,french,hre,byzantines,polish,spanish' },
      workers: { type: 'string', default: String(defaultWorkers()) },
    },
  });
  const settings: Settings = { turns: +a.turns, mode: a.mode, skill: +a.skill, cfg: a.cfg };
  const jobs: [FactionId, number][] = [];
  for (const f of a.factions.split(',')) for (let i = 0; i < +a.seeds; i++) jobs.push([f, i]);
  const results = await runJobs(import.meta.url, jobs, setup(settings), +a.workers, settings);
  report(settings, results, a.cfg);
} else serveJobs(setup(workerSettings<Settings>()));
