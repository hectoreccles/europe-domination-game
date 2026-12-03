// tools/build-geo.ts must still draw exactly the map the game ships with.
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { buildGeometry, geometryJson } from '../../tools/build-geo.ts';

test('build-geo reproduces geometry.json byte for byte', () => {
  const { geo, problems } = buildGeometry();
  expect(problems).toEqual([]);
  expect(geometryJson(geo)).toBe(readFileSync(new URL('../../src/data/geometry.json', import.meta.url), 'utf8'));
});
