// The agents the tools can name on their command lines (see tools/arena.ts), and the networks they load.
import { existsSync } from 'node:fs';
import * as ort from 'onnxruntime-node';
import { type Agent, RandomAgent, ScriptedAgent } from '../../src/ai/agents.ts';
import { blueprintAgent } from '../../src/ai/blueprint.ts';
import { legacyAgent } from '../../src/ai/classic/agent.ts';
import { Model, type Runtime } from '../../src/ai/model.ts';
import { type SearchOptions, searchAgent } from '../../src/ai/search.ts';
import { BOT_NAMES, type BotName, bot } from './bots.ts';

const models = new Map<string, Promise<Model>>();
export function model(dir: string) {
  if (!models.has(dir))
    models.set(dir, Model.load(ort as unknown as Runtime, `${dir}/encoder.onnx`, `${dir}/step.onnx`, { intraOpNumThreads: 1 }));
  return models.get(dir)!;
}

/** The agent a spec names (see the head of tools/arena.ts). */
export async function agentOf(spec: string): Promise<Agent> {
  const [kind, arg, extra] = spec.split(':');
  switch (kind) {
    case 'scripted':
      return ScriptedAgent;
    case 'random':
      return RandomAgent;
    case 'legacy':
      return legacyAgent(false);
    case 'legacy+look':
      return legacyAgent(true);
    case 'blueprint':
      return blueprintAgent(await model(arg), extra ? +extra : 0.6, spec);
    case 'search':
      return searchAgent(await model(arg), await searchOptions(arg, extra), spec);
  }
  if ((BOT_NAMES as readonly string[]).includes(kind)) return bot(kind as BotName);
  throw new Error(`unknown agent ${spec}`);
}

/** Search settings from a spec's `k=8,iters=48` part, with the value network of <dir>/value if there is one. */
export async function searchOptions(dir: string, list?: string): Promise<Partial<SearchOptions>> {
  const o: Record<string, unknown> = { budgetMs: 1e9 };
  for (const kv of (list || '').split(',')) {
    const [k, v] = kv.split('=');
    if (k) o[k] = +v;
  }
  if (existsSync(`${dir}/value/encoder.onnx`)) o.value = await model(`${dir}/value`);
  return o as Partial<SearchOptions>;
}
