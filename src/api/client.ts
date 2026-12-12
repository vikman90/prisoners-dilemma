import type {
  EvolutionaryConfig,
  EvolutionaryResult,
  HealthResponse,
  HumanStepRequest,
  HumanStepResponse,
  MatchConfig,
  MatchResult,
  StrategyMetadata,
  TournamentConfig,
  TournamentResult,
} from '../types/simulation';

async function postJson<TReq, TRes>(url: string, body: TReq, signal?: AbortSignal): Promise<TRes> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `Request failed with status ${res.status}`);
  }
  return (await res.json()) as TRes;
}

export async function fetchHealth(): Promise<HealthResponse> {
  const res = await fetch('/api/health');
  if (!res.ok) {
    throw new Error(`Health check failed (${res.status})`);
  }
  return (await res.json()) as HealthResponse;
}

export async function fetchStrategies(): Promise<StrategyMetadata[]> {
  const res = await fetch('/api/strategies');
  if (!res.ok) {
    throw new Error(`Failed to load strategies (${res.status})`);
  }
  return (await res.json()) as StrategyMetadata[];
}

export async function runMatchApi(config: MatchConfig, signal?: AbortSignal): Promise<MatchResult> {
  return postJson<MatchConfig, MatchResult>('/api/match', config, signal);
}

export async function playHumanStepApi(
  req: HumanStepRequest,
  signal?: AbortSignal,
): Promise<HumanStepResponse> {
  return postJson<HumanStepRequest, HumanStepResponse>('/api/human/step', req, signal);
}

function buildWsUrl(path: string): string {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}${path}`;
}

function runWithWebSocket<TReq, TRes>(
  wsPath: string,
  fallbackHttpPath: string,
  payload: TReq,
  options: {
    onProgress?: (done: number, total: number) => void;
    signal?: AbortSignal;
  } = {},
): Promise<TRes> {
  if (typeof WebSocket === 'undefined' || typeof window === 'undefined') {
    return postJson<TReq, TRes>(fallbackHttpPath, payload, options.signal);
  }

  return new Promise<TRes>((resolve, reject) => {
    if (options.signal?.aborted) {
      reject(new DOMException('Simulation aborted', 'AbortError'));
      return;
    }

    let settled = false;
    let receivedAnyMessage = false;
    const ws = new WebSocket(buildWsUrl(wsPath));

    const cleanup = () => {
      options.signal?.removeEventListener('abort', onAbort);
    };

    const onAbort = () => {
      if (settled) return;
      settled = true;
      cleanup();
      ws.close();
      reject(new DOMException('Simulation aborted', 'AbortError'));
    };

    options.signal?.addEventListener('abort', onAbort, { once: true });

    ws.onopen = () => {
      ws.send(JSON.stringify(payload));
    };

    ws.onmessage = (event) => {
      receivedAnyMessage = true;
      const msg = JSON.parse(event.data as string) as
        | { type: 'progress'; done: number; total: number }
        | { type: 'result'; data: TRes }
        | { type: 'error'; detail: string };

      if (msg.type === 'progress') {
        options.onProgress?.(msg.done, msg.total);
      } else if (msg.type === 'result') {
        if (!settled) {
          settled = true;
          cleanup();
          ws.close();
          resolve(msg.data);
        }
      } else if (msg.type === 'error') {
        if (!settled) {
          settled = true;
          cleanup();
          ws.close();
          reject(new Error(msg.detail));
        }
      }
    };

    ws.onerror = () => {
      if (settled) return;
      // Fallback transparently to HTTP POST if WebSocket upgrade fails
      if (!receivedAnyMessage) {
        settled = true;
        cleanup();
        postJson<TReq, TRes>(fallbackHttpPath, payload, options.signal).then(resolve, reject);
      } else {
        settled = true;
        cleanup();
        reject(new Error('WebSocket connection error'));
      }
    };

    ws.onclose = () => {
      if (!settled) {
        settled = true;
        cleanup();
        reject(new Error('WebSocket closed before result arrived'));
      }
    };
  });
}

export function runTournamentApi(
  config: TournamentConfig,
  options: {
    onProgress?: (done: number, total: number) => void;
    signal?: AbortSignal;
  } = {},
): Promise<TournamentResult> {
  return runWithWebSocket<TournamentConfig, TournamentResult>(
    '/api/ws/tournament',
    '/api/tournament',
    config,
    options,
  );
}

export function runEvolutionApi(
  config: EvolutionaryConfig,
  options: {
    onProgress?: (done: number, total: number) => void;
    signal?: AbortSignal;
  } = {},
): Promise<EvolutionaryResult> {
  return runWithWebSocket<EvolutionaryConfig, EvolutionaryResult>(
    '/api/ws/evolution',
    '/api/evolution',
    config,
    options,
  );
}
