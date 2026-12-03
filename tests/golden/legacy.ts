// Loads the frozen pre-modernization game files (legacy/*.js) into an isolated VM context,
// exactly as the browser did with <script> tags, and returns their globals.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const LEGACY = join(dirname(fileURLToPath(import.meta.url)), '../../legacy');

export interface LegacyGlobals {
  // biome-ignore lint/suspicious/noExplicitAny: the legacy engine is untyped by definition
  EENGINE: any;
  // biome-ignore lint/suspicious/noExplicitAny: untyped legacy data
  EDATA: any;
  // biome-ignore lint/suspicious/noExplicitAny: untyped legacy geometry
  EGEO: any;
}

/** A fresh copy of the legacy engine each call, so CFG tweaks in one test never leak into another. */
export function loadLegacy(): LegacyGlobals {
  const ctx = vm.createContext({ console });
  for (const f of ['data.js', 'geometry.js', 'engine.js']) {
    vm.runInContext(readFileSync(join(LEGACY, f), 'utf8'), ctx, { filename: `legacy/${f}` });
  }
  return vm.runInContext('({ EENGINE, EDATA, EGEO })', ctx) as LegacyGlobals;
}
