// The engine and data as the tools use them, and the command-line settings they share.
import EDATA from '../../src/data/index.ts';
import E from '../../src/engine/index.ts';

export { E, EDATA };

export const DIFFICULTIES = ['easy', 'medium', 'hard', 'veryhard', 'extreme', 'outrageous', 'absurd'] as const;
export const STYLES = ['feudal', 'cunning', 'varied'] as const;

/** Rule overrides written as name=value,name=value, applied to E.CFG (numbers only, as the old tools did). */
export function applyCfg(list: string | undefined) {
  for (const kv of (list || '').split(',')) {
    if (!kv) continue;
    const [k, v] = kv.split('=');
    (E.CFG as Record<string, unknown>)[k!] = +v!;
  }
}
