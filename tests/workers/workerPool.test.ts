import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PAYOFFS,
  buildTournamentTasks,
  executePairwiseBatch,
  runEvolutionSync,
  runTournamentSync,
} from '../../src/engine';
import type { WorkerBatchRequest, WorkerBatchResponse } from '../../src/workers/protocol';
import {
  partitionTasks,
  runEvolutionParallel,
  runTournamentParallel,
  type WorkerLike,
} from '../../src/workers/workerPool';

function createVirtualWorker(shouldFail = false): WorkerLike {
  const worker: WorkerLike = {
    onmessage: null,
    onerror: null,
    postMessage(req: WorkerBatchRequest) {
      queueMicrotask(() => {
        if (shouldFail) {
          const errRes: WorkerBatchResponse = {
            type: 'batch-error',
            jobId: req.jobId,
            error: 'Simulated worker failure',
          };
          worker.onmessage?.({ data: errRes } as MessageEvent<WorkerBatchResponse>);
          return;
        }
        const outputs = executePairwiseBatch(req.tasks, req.payoffs, req.horizon, req.noise);
        const res: WorkerBatchResponse = {
          type: 'batch-result',
          jobId: req.jobId,
          outputs,
        };
        worker.onmessage?.({ data: res } as MessageEvent<WorkerBatchResponse>);
      });
    },
    terminate() {},
  };
  return worker;
}

describe('workerPool parallel execution', () => {
  it('partitions tasks cleanly without dropping or duplicating any task', () => {
    const tasks = buildTournamentTasks({
      strategyIds: ['tit-for-tat', 'always-defect', 'pavlov', 'grim-trigger', 'joss'],
      payoffs: DEFAULT_PAYOFFS,
      horizon: { type: 'fixed', rounds: 20 },
      noise: 0,
      includeMirrorMatches: true,
      replicates: 1,
      seed: 9,
    });
    const chunks = partitionTasks(tasks, 4);
    expect(chunks.flat()).toHaveLength(tasks.length);
  });

  it('produces bit-for-bit identical tournament results to synchronous execution', async () => {
    const config = {
      strategyIds: [
        'tit-for-tat',
        'always-defect',
        'always-cooperate',
        'pavlov',
        'generous-tit-for-tat',
        'extort-2',
      ],
      payoffs: DEFAULT_PAYOFFS,
      horizon: { type: 'fixed' as const, rounds: 40 },
      noise: 0.05,
      includeMirrorMatches: true,
      replicates: 3,
      seed: 4242,
    };

    const syncRes = runTournamentSync(config);
    const progressEvents: Array<[number, number]> = [];
    const parallelRes = await runTournamentParallel(config, {
      workerCount: 4,
      workerFactory: () => createVirtualWorker(false),
      onProgress: (done, total) => progressEvents.push([done, total]),
    });

    expect(parallelRes.workersUsed).toBe(4);
    expect(parallelRes.leaderboard).toEqual(syncRes.leaderboard);
    expect(parallelRes.matrix).toEqual(syncRes.matrix);
    expect(parallelRes.totalMatchesSimulated).toBe(syncRes.totalMatchesSimulated);
    expect(progressEvents[progressEvents.length - 1]).toEqual([21, 21]);
  });

  it('produces identical evolutionary dynamics across virtual workers', async () => {
    const config = {
      strategyIds: ['tit-for-tat', 'always-defect', 'pavlov', 'detective'],
      initialShares: {
        'tit-for-tat': 0.4,
        'always-defect': 0.2,
        pavlov: 0.2,
        detective: 0.2,
      },
      generations: 8,
      payoffs: DEFAULT_PAYOFFS,
      horizon: { type: 'fixed' as const, rounds: 30 },
      noise: 0.02,
      replicatesPerGeneration: 2,
      selectionStrength: 1.2,
      mutationRate: 0.01,
      seed: 777,
    };

    const syncRes = runEvolutionSync(config);
    const parallelRes = await runEvolutionParallel(config, {
      workerCount: 3,
      workerFactory: () => createVirtualWorker(false),
    });

    expect(parallelRes.history).toEqual(syncRes.history);
    expect(parallelRes.workersUsed).toBe(3);
  });

  it('propagates worker errors and supports AbortController cancellation', async () => {
    const config = {
      strategyIds: ['tit-for-tat', 'always-defect', 'pavlov'],
      payoffs: DEFAULT_PAYOFFS,
      horizon: { type: 'fixed' as const, rounds: 10 },
      noise: 0,
      includeMirrorMatches: true,
      replicates: 1,
      seed: 1,
    };

    await expect(
      runTournamentParallel(config, {
        workerCount: 2,
        workerFactory: () => createVirtualWorker(true),
      }),
    ).rejects.toThrow(/Simulated worker failure/);

    const controller = new AbortController();
    controller.abort();
    await expect(
      runTournamentParallel(config, {
        workerCount: 2,
        signal: controller.signal,
        workerFactory: () => createVirtualWorker(false),
      }),
    ).rejects.toThrow(/aborted/i);
  });
});
