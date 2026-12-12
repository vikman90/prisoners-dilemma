import { executePairwiseBatch } from '../engine/tournament';
import type { WorkerBatchRequest, WorkerBatchResponse } from './protocol';

self.onmessage = (event: MessageEvent<WorkerBatchRequest>) => {
  const req = event.data;
  if (req.type !== 'run-batch') return;

  try {
    const outputs = executePairwiseBatch(req.tasks, req.payoffs, req.horizon, req.noise);
    const res: WorkerBatchResponse = {
      type: 'batch-result',
      jobId: req.jobId,
      outputs,
    };
    self.postMessage(res);
  } catch (err) {
    const res: WorkerBatchResponse = {
      type: 'batch-error',
      jobId: req.jobId,
      error: err instanceof Error ? err.message : String(err),
    };
    self.postMessage(res);
  }
};
