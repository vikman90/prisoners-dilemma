import type { HorizonConfig, PayoffMatrix } from '../engine/types';
import type { PairwiseMatchTask, PairwiseTaskOutput } from '../engine/tournament';

export interface WorkerBatchRequest {
  type: 'run-batch';
  jobId: number;
  tasks: PairwiseMatchTask[];
  payoffs: PayoffMatrix;
  horizon: HorizonConfig;
  noise: number;
}

export type WorkerBatchResponse =
  | {
      type: 'batch-result';
      jobId: number;
      outputs: PairwiseTaskOutput[];
    }
  | {
      type: 'batch-error';
      jobId: number;
      error: string;
    };
