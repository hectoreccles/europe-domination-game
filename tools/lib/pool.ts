// Runs a tool's games on several threads. A tool is one module that is both the command and the worker:
// it calls runJobs() from the main thread, and serveJobs() runs its game function in each worker thread.
// Results come back in the order of the jobs, so a tool that folds them in order prints the same numbers
// whatever the number of workers.
import { renameSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';

export { isMainThread };

/** The settings the main thread passed to the workers (its parsed command line). */
export function workerSettings<T>(): T {
  return workerData as T;
}

/** The default number of workers: every core but one. */
export function defaultWorkers() {
  return Math.max(1, availableParallelism() - 1);
}

/**
 * Plays every job with `play` (which may be async) and returns the results in job order. With one worker the jobs run on this
 * thread; otherwise `script` (the tool's own module, import.meta.url) is started `workers` times with
 * `settings` as its workerData, and must call serveJobs(play) at the top level. `onResult` hears of each game
 * as it finishes (for progress reports).
 */
export async function runJobs<J, R>(
  script: string,
  jobs: J[],
  play: (job: J) => R | Promise<R>,
  workers: number,
  settings: unknown,
  onResult?: (i: number, result: R, done: number) => void,
): Promise<R[]> {
  if (workers <= 1 || jobs.length <= 1) {
    const out: R[] = [];
    for (const j of jobs) {
      out.push(await play(j));
      onResult?.(out.length - 1, out[out.length - 1], out.length);
    }
    return out;
  }
  let done = 0;
  const out: R[] = new Array(jobs.length);
  let next = 0;
  const start = (w: Worker) => {
    if (next >= jobs.length) return w.terminate();
    const i = next++;
    w.postMessage({ i, job: jobs[i] });
  };
  await Promise.all(
    Array.from({ length: Math.min(workers, jobs.length) }, () => {
      const w = new Worker(new URL(script), { workerData: settings });
      return new Promise<void>((resolve, reject) => {
        w.on('message', ({ i, result }: { i: number; result: R }) => {
          out[i] = result;
          onResult?.(i, result, ++done);
          start(w);
        });
        w.on('error', reject);
        w.on('exit', () => resolve());
        start(w);
      });
    }),
  );
  return out;
}

/** In a worker thread: answers each job the main thread sends with play(job). */
export function serveJobs<J, R>(play: (job: J) => R | Promise<R>) {
  parentPort!.on('message', async ({ i, job }: { i: number; job: J }) => {
    parentPort!.postMessage({ i, result: await play(job) });
  });
}

/** Writes a tool's progress for watchers (the training dashboard): games done of total, and since when. */
export function writeProgress(path: string, done: number, total: number, started: number) {
  const tmp = `${path}.tmp`;
  writeFileSync(tmp, JSON.stringify({ done, total, started, updated: Date.now() }));
  renameSync(tmp, path);
}
