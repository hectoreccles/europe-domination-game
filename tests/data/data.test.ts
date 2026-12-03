// The typed data and geometry must be exactly what the original data.js and geometry.js held.
import { expect, test } from 'vitest';
import GEO from '../../src/data/geometry.ts';
import DATA from '../../src/data/index.ts';
import { loadLegacy } from '../golden/legacy.ts';

const legacy = loadLegacy();
const plain = (x: unknown) => JSON.parse(JSON.stringify(x));

test('game data matches the original data.js', () => {
  expect(plain(DATA)).toEqual(plain(legacy.EDATA));
  expect(Object.keys(DATA)).toEqual(Object.keys(legacy.EDATA));
});

test('geometry matches the original geometry.js', () => {
  expect(JSON.stringify(GEO)).toBe(JSON.stringify(legacy.EGEO));
});
