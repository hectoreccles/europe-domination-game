// The engine and data the golden tests check against the fixtures recorded from legacy/.
import EDATA from '../../src/data/index.ts';
import E from '../../src/engine/index.ts';

// Each test gets the same module instance, so tests must not change CFG.
export function engineUnderTest() {
  return { E, EDATA };
}
