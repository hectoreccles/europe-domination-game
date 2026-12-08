// A court's whole turn as a sequence of tokens: its Plan.
//
// The AI's policy network writes a plan one token at a time, like a sentence. Each token answers one
// decision step: which court to deal with, which province to improve, where the men of a province march
// and how many go. PlanBuilder walks those steps against the live game and offers, at each one, the set of
// tokens that are legal there (the mask), given what earlier tokens already spent or sent. Taking a token
// carries it out at once through the ordinary engine calls (addOrder, recruit, improve, playCard…), so a
// plan can never do anything a player could not.
//
// The same walk serves every use: the network samples plans with it, the search replays them on copies of
// the game with applyPlan, the recorder turns the old AI's moves into tokens, and the tests fuzz it.

import EDATA from '../data/index.ts';
import { improve, planMix, recruit, upgradeTech } from '../engine/actions.ts';
import { ATTACKERS, drawArmy, PRESETS, presetMix, total } from '../engine/army.ts';
import { cannotPlay, discardCard, mergeTarget, playCard, skipCourtOffer, takeOffer } from '../engine/cards.ts';
import { CFG, REBELS } from '../engine/config.ts';
import { breakAlliance, canSeek, declareWar, seek, seeking } from '../engine/diplomacy.ts';
import { chooseSide, hasChosenSide } from '../engine/events.ts';
import { leaderAt } from '../engine/leaders.ts';
import { addOrder, orderableArmy } from '../engine/orders.ts';
import { allied, atWar, improveCost, techCost, unitCost } from '../engine/queries.ts';
import { cloneState } from '../engine/sim.ts';
import type { Army, FactionId, GameState, ProvIndex } from '../engine/types.ts';

// ---------------------------------------------------------------------------------------------------------
// The vocabulary: every token any step can take. Ids are fixed, so a trained network keeps its meaning.

/** Provinces, in map order (their index in G.provinces). */
export const N_PROV = EDATA.provinces.length;
/** Courts, in the data's order. */
export const COURTS: FactionId[] = EDATA.factions.map((r) => r[0]);
export const N_COURT = COURTS.length;
/** How many troop shares a march can take, and how many shares of the treasury a levy can spend. */
export const FRACTIONS = [0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1];
export const AMOUNTS = [0.25, 0.5, 0.75, 1];
/** Odds of the attackers winning at which a garrison falls back rather than stand (2: never). */
export const RETREAT_AT = [2, 0.5, 0.65, 0.8, 0.9];
/** Diplomacy: declare war, seek peace, seek an alliance, break an alliance. */
export const DIP_ACTS = ['war', 'peace', 'alliance', 'break'] as const;
export type DipAct = (typeof DIP_ACTS)[number];
/** The popes a court may back in a schism. */
export const POPE_SIDES = ['rome', 'avignon'] as const;
/** Cards a court can hold, and cards in one offer. */
export const HELD_MAX = CFG.handMax;
export const OFFER_MAX = CFG.cardOffer;

let next = 0;
const seg = (n: number) => {
  const at = next;
  next += n;
  return at;
};
/** The token ids, by segment. STOP ends a list (or says no, or skips). */
export const T = {
  STOP: seg(1),
  PROV: seg(N_PROV),
  COURT: seg(N_COURT),
  DIP: seg(DIP_ACTS.length),
  YES: seg(1),
  FRAC: seg(FRACTIONS.length),
  AMT: seg(AMOUNTS.length),
  MIX: seg(PRESETS.length),
  OFFER: seg(OFFER_MAX),
  HELD: seg(HELD_MAX),
  RETREAT: seg(RETREAT_AT.length),
  POPE: seg(POPE_SIDES.length),
};
export const VOCAB = next;

/** The kinds of decision step. The network is told the step's kind and its subject (a province or court). */
export const STEPS = [
  'dipWho', // which court to act towards next (COURT), or STOP
  'dipWhat', // what to do about that court (DIP)
  'pope', // which pope to back in the schism announced (POPE)
  'discard', // with a full hand and a choice of cards waiting, a held card to throw away first (HELD), or STOP
  'offer', // which card of the choice waiting to take (OFFER), or STOP to turn it down for gold
  'play', // which held card to play next (HELD), or STOP
  'tech', // better troops this turn (YES), or STOP
  'improve', // which province to develop next (PROV), or STOP
  'recruitWhere', // which province to raise men in next (PROV), or STOP
  'recruitAmount', // what share of the treasury to spend there (AMT)
  'recruitMix', // in which ready-made mix (MIX)
  'move', // where the free men of the subject province go (PROV: itself to stay, or a neighbour)
  'moveShare', // what share of them (FRAC)
  'move2', // a second destination for a frontier province (PROV; itself for none)
  'move2Share', // and its share (FRAC)
  'leader', // where the ruler goes (PROV: where he is to stay, or a neighbour)
  'retreat', // at what odds garrisons fall back this turn (RETREAT)
] as const;
export type StepKind = (typeof STEPS)[number];

/** Steps whose subject is a court (an index into COURTS), and those whose subject is a province. */
export const COURT_SUBJECT: StepKind[] = ['dipWhat'];
export const PROV_SUBJECT: StepKind[] = ['recruitAmount', 'recruitMix', 'move', 'moveShare', 'move2', 'move2Share', 'leader'];

/** One decision: its kind, its subject (province index, court index, or -1), and the legal tokens. */
export interface Step {
  kind: StepKind;
  subject: number;
  mask: Uint8Array;
}

/** A plan: the tokens, with the step each answered (for training the network on it). */
export interface Plan {
  tokens: number[];
  steps: { kind: StepKind; subject: number }[];
  /** Each step's legal tokens, packed 8 to a byte (kept only when the builder is asked to, for training). */
  masks?: Uint8Array[];
}

/** Bytes in a packed mask. */
export const MASK_BYTES = Math.ceil(VOCAB / 8);
/** A mask packed 8 tokens to a byte, lowest token in the lowest bit. */
export function packMask(m: Uint8Array): Uint8Array {
  const b = new Uint8Array(MASK_BYTES);
  for (let t = 0; t < m.length; t++) if (m[t]) b[t >> 3] |= 1 << (t & 7);
  return b;
}

/** Most provinces a court develops, and raises men in, in one turn. */
export const MAX_IMPROVE = 3;
export const MAX_RECRUIT = 3;
/** Diplomatic acts a court can make in one turn. */
export const MAX_DIP = 3;

// ---------------------------------------------------------------------------------------------------------
// Diplomacy. War and breaking an alliance happen at once; peace and alliances are sought, and made at the
// end of the turn if the other court sought the same (src/engine/diplomacy.ts).

/** Whether f may make act `a` towards o now. */
export function dipLegal(G: GameState, f: FactionId, o: FactionId, a: DipAct) {
  if (o === f || !G.factions[o] || !G.factions[o].alive) return false;
  switch (a) {
    case 'war':
      return !atWar(G, f, o);
    case 'peace':
    case 'alliance':
      return canSeek(G, f, o, a) && seeking(G, f, o) !== a;
    case 'break':
      return allied(G, f, o);
  }
}
/** Carries out f's act `a` towards o. */
export function doDip(G: GameState, f: FactionId, o: FactionId, a: DipAct) {
  if (a === 'war') declareWar(G, f, o);
  else if (a === 'break') breakAlliance(G, f, o);
  else seek(G, f, o, a);
}

// ---------------------------------------------------------------------------------------------------------
// Cards on offer: whether a card of the choice waiting can be taken without throwing one away.
function canTake(G: GameState, f: FactionId, i: number) {
  const F = G.factions[f],
    c = F.offers?.[0]?.cards[i];
  return !!c && ((F.held || []).length < CFG.handMax || mergeTarget(G, f, c) != null);
}

// ---------------------------------------------------------------------------------------------------------
// Troops. Which men leave a province is fixed by rule, so a plan need only say how many: an attack takes
// the best attackers first and leaves the best defenders; a move within the realm takes a fair share of each.

/** n men drawn from `free` for a march to `to`. */
export function pickMen(G: GameState, f: FactionId, free: Army, n: number, to: ProvIndex): Army {
  delete free.lead;
  if (G.provinces[to].owner === f) return drawArmy(free, n);
  const u: Army = {};
  for (const k of ATTACKERS) {
    if (n <= 0) break;
    const m = Math.min(free[k] || 0, n);
    if (m > 0) {
      u[k] = m;
      n -= m;
    }
  }
  return u;
}
/** Free men in p that a plan can send, not counting the ruler. */
function freeMen(G: GameState, p: ProvIndex) {
  const u = orderableArmy(G, p);
  delete u.lead;
  return u;
}

// ---------------------------------------------------------------------------------------------------------
// The walk.

type Phase = 'dip' | 'pope' | 'offer' | 'play' | 'tech' | 'improve' | 'recruit' | 'move' | 'leader' | 'retreat' | 'done';

/**
 * Walks f's decision steps on G, carrying each token out as it is taken. Call step() for the next decision
 * (null when the plan is complete) and take(token) to answer it. G is changed as the plan goes: use a copy
 * when trying plans out.
 */
export class PlanBuilder {
  readonly plan: Plan = { tokens: [], steps: [] };
  private phase: Phase = 'dip';
  private cur: Step | null = null;
  private dipDone = 0;
  private discarded = false;
  private dipCourt = -1;
  private improved = 0;
  private recruited = 0;
  private recruitAt = -1;
  private recruitAmt = 0;
  /** Provinces still to order, in index order; and the one being ordered. */
  private moveQueue: ProvIndex[] | null = null;
  private moveAt = -1;
  private moveTo = -1;
  private sub: 'where' | 'share' | 'where2' | 'share2' = 'where';

  /** keepMasks: record each step's legal tokens in plan.masks (for training data). */
  constructor(
    readonly G: GameState,
    readonly f: FactionId,
    keepMasks = false,
  ) {
    if (keepMasks) this.plan.masks = [];
  }

  /** The next decision, or null when the plan is complete. */
  step(): Step | null {
    if (!this.cur) this.cur = this.advance();
    return this.cur;
  }

  /** Answers the current step with `token`, which must be legal (see Step.mask). */
  take(token: number) {
    const s = this.step();
    if (!s) throw new Error('plan is complete');
    if (!s.mask[token]) throw new Error(`token ${token} is not legal at step ${s.kind}`);
    this.plan.tokens.push(token);
    this.plan.steps.push({ kind: s.kind, subject: s.subject });
    this.plan.masks?.push(packMask(s.mask));
    this.cur = null;
    this.apply(s, token);
  }

  private mask(fill: (m: Uint8Array) => void): Uint8Array {
    const m = new Uint8Array(VOCAB);
    fill(m);
    return m;
  }

  private advance(): Step | null {
    const { G, f } = this,
      F = G.factions[f];
    for (;;) {
      switch (this.phase) {
        case 'dip': {
          if (this.dipCourt >= 0) {
            const o = COURTS[this.dipCourt];
            return {
              kind: 'dipWhat',
              subject: this.dipCourt,
              mask: this.mask((m) => {
                DIP_ACTS.forEach((a, i) => {
                  if (dipLegal(G, f, o, a)) m[T.DIP + i] = 1;
                });
              }),
            };
          }
          if (this.dipDone < MAX_DIP) {
            let any = false;
            const m = this.mask((m) => {
              m[T.STOP] = 1;
              COURTS.forEach((o, i) => {
                if (DIP_ACTS.some((a) => dipLegal(G, f, o, a))) {
                  m[T.COURT + i] = 1;
                  any = true;
                }
              });
            });
            if (any) return { kind: 'dipWho', subject: -1, mask: m };
          }
          this.phase = 'pope';
          break;
        }
        case 'pope': {
          this.phase = 'offer';
          const w = G.events?.warn;
          if (w?.type === 'schism' && w.sides?.[f] != null && !hasChosenSide(G, f))
            return {
              kind: 'pope',
              subject: -1,
              mask: this.mask((m) => {
                for (let i = 0; i < POPE_SIDES.length; i++) m[T.POPE + i] = 1;
              }),
            };
          break;
        }
        case 'offer': {
          const o = F.offers?.[0];
          if (!o) {
            this.phase = 'play';
            break;
          }
          const held = F.held || [];
          const takeable = o.cards.some((_, i) => i < OFFER_MAX && canTake(G, f, i));
          if (!takeable && !this.discarded && held.length)
            return {
              kind: 'discard',
              subject: -1,
              mask: this.mask((m) => {
                m[T.STOP] = 1;
                for (let i = 0; i < Math.min(held.length, HELD_MAX); i++) m[T.HELD + i] = 1;
              }),
            };
          return {
            kind: 'offer',
            subject: -1,
            mask: this.mask((m) => {
              m[T.STOP] = 1;
              for (let i = 0; i < Math.min(o.cards.length, OFFER_MAX); i++) if (canTake(G, f, i)) m[T.OFFER + i] = 1;
            }),
          };
        }
        case 'play': {
          const held = F.held || [];
          let any = false;
          const m = this.mask((m) => {
            m[T.STOP] = 1;
            held.forEach((c, i) => {
              if (i < HELD_MAX && !cannotPlay(G, f, c)) {
                m[T.HELD + i] = 1;
                any = true;
              }
            });
          });
          if (any) return { kind: 'play', subject: -1, mask: m };
          this.phase = 'tech';
          break;
        }
        case 'tech': {
          this.phase = 'improve';
          if (F.tech < CFG.techMax && F.gold >= techCost(F))
            return {
              kind: 'tech',
              subject: -1,
              mask: this.mask((m) => {
                m[T.STOP] = 1;
                m[T.YES] = 1;
              }),
            };
          break;
        }
        case 'improve': {
          if (this.improved < MAX_IMPROVE) {
            let any = false;
            const m = this.mask((m) => {
              m[T.STOP] = 1;
              for (const p of G.provinces)
                if (p.owner === f && p.level < CFG.levelMax && F.gold >= improveCost(p)) {
                  m[T.PROV + p.i] = 1;
                  any = true;
                }
            });
            if (any) return { kind: 'improve', subject: -1, mask: m };
          }
          this.phase = 'recruit';
          break;
        }
        case 'recruit': {
          if (this.recruitAt >= 0 && this.recruitAmt === 0)
            return {
              kind: 'recruitAmount',
              subject: this.recruitAt,
              mask: this.mask((m) => {
                for (let i = 0; i < AMOUNTS.length; i++) m[T.AMT + i] = 1;
              }),
            };
          if (this.recruitAt >= 0)
            return {
              kind: 'recruitMix',
              subject: this.recruitAt,
              mask: this.mask((m) => {
                for (let i = 0; i < PRESETS.length; i++) m[T.MIX + i] = 1;
              }),
            };
          if (this.recruited < MAX_RECRUIT && F.gold >= unitCost(F, 'peas')) {
            let any = false;
            const m = this.mask((m) => {
              m[T.STOP] = 1;
              for (const p of G.provinces)
                if (p.owner === f) {
                  m[T.PROV + p.i] = 1;
                  any = true;
                }
            });
            if (any) return { kind: 'recruitWhere', subject: -1, mask: m };
          }
          this.phase = 'move';
          break;
        }
        case 'move': {
          if (!this.moveQueue) this.moveQueue = G.provinces.filter((p) => p.owner === f && total(freeMen(G, p.i)) > 0).map((p) => p.i);
          if (this.moveAt < 0) {
            const p = this.moveQueue.shift();
            if (p == null) {
              this.phase = 'leader';
              break;
            }
            this.moveAt = p;
            this.sub = 'where';
          }
          const p = G.provinces[this.moveAt];
          if (this.sub === 'where' || this.sub === 'where2') {
            return {
              kind: this.sub === 'where' ? 'move' : 'move2',
              subject: p.i,
              mask: this.mask((m) => {
                m[T.PROV + p.i] = 1;
                // A second order cannot go where the first went (that would be one bigger order).
                for (const j of p.adj) if (this.sub === 'where' || j !== this.moveTo) m[T.PROV + j] = 1;
              }),
            };
          }
          return {
            kind: this.sub === 'share' ? 'moveShare' : 'move2Share',
            subject: p.i,
            mask: this.mask((m) => {
              for (let i = 0; i < FRACTIONS.length; i++) m[T.FRAC + i] = 1;
            }),
          };
        }
        case 'leader': {
          this.phase = 'retreat';
          const at = leaderAt(G, f);
          if (at != null && orderableArmy(G, at).lead) {
            const p = G.provinces[at];
            return {
              kind: 'leader',
              subject: at,
              mask: this.mask((m) => {
                m[T.PROV + at] = 1;
                for (const j of p.adj) m[T.PROV + j] = 1;
              }),
            };
          }
          break;
        }
        case 'retreat':
          this.phase = 'done';
          return {
            kind: 'retreat',
            subject: -1,
            mask: this.mask((m) => {
              for (let i = 0; i < RETREAT_AT.length; i++) m[T.RETREAT + i] = 1;
            }),
          };
        case 'done':
          return null;
      }
    }
  }

  private apply(s: Step, t: number) {
    const { G, f } = this,
      F = G.factions[f];
    switch (s.kind) {
      case 'dipWho':
        if (t === T.STOP) this.phase = 'pope';
        else this.dipCourt = t - T.COURT;
        return;
      case 'dipWhat':
        doDip(G, f, COURTS[this.dipCourt], DIP_ACTS[t - T.DIP]);
        this.dipCourt = -1;
        this.dipDone++;
        return;
      case 'pope':
        chooseSide(G, POPE_SIDES[t - T.POPE], f);
        return;
      case 'discard':
        this.discarded = true;
        if (t !== T.STOP) discardCard(G, f, t - T.HELD);
        return;
      case 'offer':
        this.discarded = false;
        if (t === T.STOP) skipCourtOffer(G, f);
        else takeOffer(G, f, t - T.OFFER);
        return;
      case 'play':
        if (t === T.STOP) this.phase = 'tech';
        else playCard(G, f, t - T.HELD);
        return;
      case 'tech':
        if (t === T.YES) upgradeTech(G, f);
        return;
      case 'improve':
        if (t === T.STOP) this.phase = 'recruit';
        else {
          improve(G, f, t - T.PROV);
          this.improved++;
        }
        return;
      case 'recruitWhere':
        if (t === T.STOP) this.phase = 'move';
        else this.recruitAt = t - T.PROV;
        return;
      case 'recruitAmount':
        this.recruitAmt = AMOUNTS[t - T.AMT];
        return;
      case 'recruitMix': {
        const mix = presetMix(G, f, PRESETS[t - T.MIX]),
          plan = planMix(F, mix, 1e6, Math.floor(F.gold * this.recruitAmt));
        for (const k in plan.u) recruit(G, f, this.recruitAt, k, plan.u[k]);
        this.recruitAt = -1;
        this.recruitAmt = 0;
        this.recruited++;
        return;
      }
      case 'move':
      case 'move2': {
        const to = t - T.PROV;
        if (to === this.moveAt) {
          // Stay: this province is done.
          this.moveAt = -1;
          this.moveTo = -1;
        } else {
          this.moveTo = to;
          this.sub = s.kind === 'move' ? 'share' : 'share2';
        }
        return;
      }
      case 'moveShare':
      case 'move2Share': {
        const from = this.moveAt,
          free = freeMen(G, from),
          n = Math.max(1, Math.round(total(free) * FRACTIONS[t - T.FRAC]));
        addOrder(G, f, from, this.moveTo, pickMen(G, f, free, n, this.moveTo));
        const second =
          s.kind === 'moveShare' &&
          total(freeMen(G, from)) > 0 &&
          G.provinces[from].adj.filter((j) => G.provinces[j].owner !== f).length >= 2;
        if (second) this.sub = 'where2';
        else {
          this.moveAt = -1;
          this.moveTo = -1;
        }
        return;
      }
      case 'leader': {
        const to = t - T.PROV;
        if (to !== s.subject) addOrder(G, f, s.subject, to, { lead: 1 });
        return;
      }
      case 'retreat':
        F.retreatAt = RETREAT_AT[t - T.RETREAT];
        return;
    }
  }
}

/**
 * Carries out a plan's tokens for f on G. A token that is no longer legal (the game changed since the plan
 * was made) is replaced by the step's first legal token, so any plan can be applied to any position.
 * Returns how many tokens had to be replaced.
 */
export function applyPlan(G: GameState, f: FactionId, tokens: readonly number[]) {
  const b = new PlanBuilder(G, f);
  let i = 0,
    replaced = 0;
  for (let s = b.step(); s; s = b.step()) {
    let t = i < tokens.length ? tokens[i++] : -1;
    if (t < 0 || !s.mask[t]) {
      t = s.mask.indexOf(1);
      replaced++;
    }
    b.take(t);
  }
  return replaced;
}

/**
 * The plan `tokens` become when carried out for f on a copy of G, with each step's legal tokens recorded (for
 * training data). A token no longer legal is replaced, by STOP where it may be.
 */
export function replayPlan(G: GameState, f: FactionId, tokens: readonly number[]): Plan {
  const b = new PlanBuilder(cloneState(G), f, true);
  let i = 0;
  for (let s = b.step(); s; s = b.step()) {
    let t = i < tokens.length ? tokens[i++] : -1;
    if (t < 0 || !s.mask[t]) t = s.mask[T.STOP] ? T.STOP : s.mask.indexOf(1);
    b.take(t);
  }
  return b.plan;
}

/** The legal tokens of a step, as a list. */
export function legal(s: Step): number[] {
  const r: number[] = [];
  for (let t = 0; t < VOCAB; t++) if (s.mask[t]) r.push(t);
  return r;
}

/** Whether f is a court a plan can be made for (alive, and not the rebels). */
export function plays(G: GameState, f: FactionId) {
  return f !== REBELS && !!G.factions[f] && G.factions[f].alive;
}
