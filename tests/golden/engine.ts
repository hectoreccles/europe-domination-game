// The engine the golden tests check against the fixtures recorded from legacy/engine.js.
import E from '../../src/engine/index.ts';
import { loadLegacy } from './legacy.ts';

// Each test gets the same module instance, so tests must not change CFG.
const { EDATA } = loadLegacy();

export function engineUnderTest() {
  return { E, EDATA };
}
