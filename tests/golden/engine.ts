// The engine the golden tests check against the fixtures recorded from legacy/engine.js.
// Phase 0: the legacy engine itself (proves the harness). Phase 1 switches this to src/engine.
import { loadLegacy } from './legacy.ts';

export function engineUnderTest() {
  const { EENGINE, EDATA } = loadLegacy();
  return { E: EENGINE, EDATA };
}
