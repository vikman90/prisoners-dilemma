import {
  aggregateTournamentOutputs,
  buildTournamentTasks,
  executePairwiseBatch,
  type PairwiseMatchTask,
  type PairwiseTaskOutput,
} from '../engine/tournament';
import { normalizeShares, stepReplicator } from '../engine/evolution';
import { deriveSeed } from '../engine/rng';
import type {
  EvolutionaryConfig,
  EvolutionaryResult,
  GenerationSnapshot,
  HorizonConfig,
  PayoffMatrix,
  TournamentConfig,
  TournamentResult,
} from '../engine/types';
import type { WorkerBatchRequest, WorkerBatchResponse } from './protocol';

/** Minimal Worker interface so tests can inject virtual workers cleanly. */
export interface WorkerLike {
  onmessage: ((event: MessageEvent<WorkerBatchResponse>) => void) | null;
  onerror: ((event: ErrorEvent) => void) | null;
  postMessage(message: WorkerBatchRequest): void;
  terminate(): void;
}

export interface ParallelRunOptions {
  /** Requested worker count; clamped to [1, tasks.length]. */
  workerCount?: number;
  /** Progress callback receiving (completedTasks, totalTasks). */
  onProgress?: (completed: number, total: number) => void;
  /** Optional abort signal to cancel execution and terminate workers. */
  signal?: AbortSignal;
  /** Optional custom worker factory (used in tests or custom environments). */
  workerFactory?: () => WorkerLike;
}

/** Splits tasks into chunks balanced across worker slots for dynamic queue dispatch. */
export function partitionTasks(
  tasks: readonly PairwiseMatchTask[],
  workerCount: number,
): PairwiseMatchTask[][] {
  if (tasks.length === 0) return [];
  const effectiveWorkers = Math.max(1, Math.min(workerCount, tasks.length));
  // Chunk slightly finer than 1-per-worker when many tasks exist so progress updates smoothly
  const targetChunks = Math.min(tasks.length, effectiveWorkers * 3);
  const chunks: PairwiseMatchTask[][] = [];
  const chunkSize = Math.ceil(tasks.length / targetChunks);

  for (let i = 0; i < tasks.length; i += chunkSize) {
    chunks.push(tasks.slice(i, i + chunkSize));
  }
  return chunks;
}

/** Returns detected hardware concurrency or a safe default. */
export function getRecommendedWorkerCount(): number {
  if (typeof navigator !== 'undefined' && typeof navigator.hardwareConcurrency === 'number') {
    return Math.max(1, Math.min(16, navigator.hardwareConcurrency));
  }
  return 4;
}

function createBrowserWorker(): WorkerLike {
  return new Worker(new URL('./simulation.worker.ts', import.meta.url), {
    type: 'module',
  }) as unknown as WorkerLike;
}

async function dispatchBatches(
  tasks: readonly PairwiseMatchTask[],
  payoffs: PayoffMatrix,
  horizon: HorizonConfig,
  noise: number,
  options: ParallelRunOptions = {},
): Promise<{ outputs: PairwiseTaskOutput[]; workersUsed: number }> {
  if (tasks.length === 0) {
    return { outputs: [], workersUsed: 1 };
  }

  const requestedWorkers = options.workerCount ?? getRecommendedWorkerCount();
  const canUseWorkers =
    requestedWorkers > 1 &&
    (typeof options.workerFactory === 'function' || typeof Worker !== 'undefined');

  if (!canUseWorkers) {
    const outputs = executePairwiseBatch(tasks, payoffs, horizon, noise);
    options.onProgress?.(tasks.length, tasks.length);
    return { outputs, workersUsed: 1 };
  }

  const chunks = partitionTasks(tasks, requestedWorkers);
  const workerCount = Math.min(requestedWorkers, chunks.length);
  const factory = options.workerFactory ?? createBrowserWorker;

  const workers: WorkerLike[] = [];
  for (let i = 0; i < workerCount; i += 1) {
    workers.push(factory());
  }

  const resultsByChunkIndex = new Array<PairwiseTaskOutput[] | undefined>(chunks.length).fill(
    undefined,
  );
  let nextChunkIndex = 0;
  let completedChunks = 0;
  let completedTasks = 0;
  let settled = false;

  return new Promise<{ outputs: PairwiseTaskOutput[]; workersUsed: number }>((resolve, reject) => {
    const cleanup = () => {
      for (const w of workers) {
        w.onmessage = null;
        w.onerror = null;
        w.terminate();
      }
      options.signal?.removeEventListener('abort', onAbort);
    };

    const fail = (err: Error) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(err);
    };

    const onAbort = () => {
      fail(new DOMException('Simulation aborted', 'AbortError'));
    };

    if (options.signal?.aborted) {
      onAbort();
      return;
    }
    options.signal?.addEventListener('abort', onAbort, { once: true });

    const assignNext = (worker: WorkerLike) => {
      if (settled) return;
      if (nextChunkIndex >= chunks.length) {
        if (completedChunks === chunks.length) {
          settled = true;
          cleanup();
          resolve({
            outputs: resultsByChunkIndex.flat() as PairwiseTaskOutput[],
            workersUsed: workerCount,
          });
        }
        return;
      }

      const jobId = nextChunkIndex;
      nextChunkIndex += 1;
      const chunk = chunks[jobId]!;

      worker.onmessage = (event: MessageEvent<WorkerBatchResponse>) => {
        const msg = event.data;
        if (msg.type === 'batch-error') {
          fail(new Error(msg.error));
          return;
        }
        if (msg.type === 'batch-result') {
          resultsByChunkIndex[msg.jobId] = msg.outputs;
          completedChunks += 1;
          completedTasks += chunks[msg.jobId]!.length;
          options.onProgress?.(completedTasks, tasks.length);
          assignNext(worker);
        }
      };

      worker.onerror = (event: ErrorEvent) => {
        fail(new Error(event.message || 'Worker execution failed'));
      };

      worker.postMessage({
        type: 'run-batch',
        jobId,
        tasks: chunk,
        payoffs,
        horizon,
        noise,
      });
    };

    for (const worker of workers) {
      assignNext(worker);
    }
  });
}

/** Runs a Round-Robin tournament across a pool of Web Workers. */
export async function runTournamentParallel(
  config: TournamentConfig,
  options: ParallelRunOptions = {},
): Promise<TournamentResult> {
  const start = performance.now();
  const tasks = buildTournamentTasks(config);
  const { outputs, workersUsed } = await dispatchBatches(
    tasks,
    config.payoffs,
    config.horizon,
    config.noise,
    options,
  );
  const elapsedMs = performance.now() - start;
  return aggregateTournamentOutputs(config, outputs, elapsedMs, workersUsed);
}

/** Runs evolutionary replicator dynamics using parallel worker batches per generation. */
export async function runEvolutionParallel(
  config: EvolutionaryConfig,
  options: ParallelRunOptions = {},
): Promise<EvolutionaryResult> {
  const start = performance.now();
  const strategyIds = config.strategyIds;
  let currentShares = normalizeShares(strategyIds, config.initialShares);
  const history: GenerationSnapshot[] = [];
  let maxWorkersUsed = 1;

  for (let gen = 0; gen < config.generations; gen += 1) {
    if (options.signal?.aborted) {
      throw new DOMException('Simulation aborted', 'AbortError');
    }

    const tournamentConfig: TournamentConfig = {
      strategyIds: [...strategyIds],
      payoffs: config.payoffs,
      horizon: config.horizon,
      noise: config.noise,
      includeMirrorMatches: true,
      replicates: config.replicatesPerGeneration,
      seed: deriveSeed(config.seed, gen),
    };

    const tasks = buildTournamentTasks(tournamentConfig);
    const { outputs, workersUsed } = await dispatchBatches(
      tasks,
      config.payoffs,
      config.horizon,
      config.noise,
      {
        workerCount: options.workerCount,
        signal: options.signal,
        workerFactory: options.workerFactory,
      },
    );
    maxWorkersUsed = Math.max(maxWorkersUsed, workersUsed);

    const tournament = aggregateTournamentOutputs(tournamentConfig, outputs, 0, workersUsed);
    const { nextShares, fitness, meanPopulationPayoff, meanCooperationRate } = stepReplicator(
      strategyIds,
      currentShares,
      tournament.matrix,
      config.selectionStrength,
      config.mutationRate,
    );

    history.push({
      generation: gen,
      shares: { ...currentShares },
      fitness,
      meanPopulationPayoff,
      meanCooperationRate,
    });

    currentShares = nextShares;
    options.onProgress?.(gen + 1, config.generations);
  }

  return {
    config,
    history,
    elapsedMs: performance.now() - start,
    workersUsed: maxWorkersUsed,
  };
}
