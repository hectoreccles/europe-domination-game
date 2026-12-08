// Writes ai-train/spec.json: everything the Python side must agree on with the game, taken from the
// TypeScript that defines it: feature sizes, the plan vocabulary and its segments, the decision steps, the
// courts, and the map's neighbours.
//
//   npm run export-spec
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { COURT_ALIVE, COURT_F, COURT_ME, GLOB_F, PAIR_F, PROV_F, PROV_OWNER } from '../src/ai/encode.ts';
import {
  AMOUNTS,
  COURT_SUBJECT,
  COURTS,
  DIP_ACTS,
  FRACTIONS,
  MASK_BYTES,
  N_COURT,
  N_PROV,
  PROV_SUBJECT,
  RETREAT_AT,
  STEPS,
  T,
  VOCAB,
} from '../src/ai/plan.ts';
import { PRESETS } from '../src/engine/army.ts';
import { CARD_TYPES } from '../src/engine/cards.ts';
import { E, EDATA } from './lib/engine.ts';

const G = E.newGame(EDATA, { seed: 1, player: null });
const spec = {
  version: 1,
  nProv: N_PROV,
  nCourt: N_COURT,
  provF: PROV_F,
  courtF: COURT_F,
  pairF: PAIR_F,
  globF: GLOB_F,
  provOwner: PROV_OWNER,
  courtMe: COURT_ME,
  courtAlive: COURT_ALIVE,
  vocab: VOCAB,
  maskBytes: MASK_BYTES,
  tokens: T,
  steps: STEPS,
  courtSubject: COURT_SUBJECT,
  provSubject: PROV_SUBJECT,
  courts: COURTS,
  cardTypes: CARD_TYPES,
  dipActs: DIP_ACTS,
  fractions: FRACTIONS,
  amounts: AMOUNTS,
  presets: PRESETS,
  retreatAt: RETREAT_AT,
  adjacency: G.provinces.map((p) => p.adj),
};
const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'ai-train', 'spec.json');
writeFileSync(out, `${JSON.stringify(spec)}\n`);
console.log(`wrote ${out}: vocab ${VOCAB}, ${STEPS.length} step kinds, prov ${N_PROV}x${PROV_F}, court ${N_COURT}x${COURT_F}`);
