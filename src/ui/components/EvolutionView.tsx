import { useMemo, useRef, useState } from 'react';
import { Dna, Play, Square } from 'lucide-react';
import { runEvolutionApi } from '../../api/client';
import {
  normalizeShares,
  validatePayoffMatrix,
  type EvolutionaryResult,
  type HorizonConfig,
  type PayoffMatrix,
  type StrategyMetadata,
} from '../../types/simulation';
import { getStrategyColor } from '../colors';
import type { Locale } from '../i18n';
import { getLocalizedStrategyText, TRANSLATIONS } from '../i18n';
import { LineChart } from './LineChart';

interface EvolutionViewProps {
  locale: Locale;
  strategies: StrategyMetadata[];
  workersAvailable: number;
  payoffs: PayoffMatrix;
  horizon: HorizonConfig;
  noise: number;
  seed: number;
}

const DEFAULT_ECOSYSTEM = [
  'tit-for-tat',
  'pavlov',
  'generous-tit-for-tat',
  'grim-trigger',
  'always-defect',
  'always-cooperate',
  'detective',
];

export function EvolutionView({
  locale,
  strategies,
  workersAvailable,
  payoffs,
  horizon,
  noise,
  seed,
}: EvolutionViewProps) {
  const t = TRANSLATIONS[locale];
  const allIds = useMemo(() => strategies.map((s) => s.id), [strategies]);
  const strategyMap = useMemo(() => new Map(strategies.map((s) => [s.id, s])), [strategies]);
  const maxHardware = Math.max(1, workersAvailable);

  const [selectedIds, setSelectedIds] = useState<string[]>(DEFAULT_ECOSYSTEM);
  const [rawWeights, setRawWeights] = useState<Record<string, number>>(() => {
    const initial: Record<string, number> = {};
    for (const id of DEFAULT_ECOSYSTEM) {
      initial[id] = 10;
    }
    return initial;
  });

  const [generations, setGenerations] = useState(40);
  const [selectionStrength, setSelectionStrength] = useState(1.2);
  const [mutationRate, setMutationRate] = useState(0.005);
  const [replicates, setReplicates] = useState(2);
  const [workerCount, setWorkerCount] = useState(maxHardware);

  const [isRunning, setIsRunning] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number }>({ done: 0, total: 0 });
  const [result, setResult] = useState<EvolutionaryResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const validation = validatePayoffMatrix(payoffs);
  const normalized = useMemo(
    () => normalizeShares(selectedIds, rawWeights),
    [selectedIds, rawWeights],
  );

  const applyPreset = (preset: 'equal' | 'classic' | 'invasion') => {
    if (preset === 'equal') {
      setSelectedIds(DEFAULT_ECOSYSTEM);
      const w: Record<string, number> = {};
      for (const id of DEFAULT_ECOSYSTEM) w[id] = 10;
      setRawWeights(w);
    } else if (preset === 'classic') {
      const ids = ['tit-for-tat', 'tit-for-two-tats', 'grim-trigger', 'joss', 'always-defect'];
      setSelectedIds(ids);
      setRawWeights({
        'tit-for-tat': 25,
        'tit-for-two-tats': 20,
        'grim-trigger': 20,
        joss: 15,
        'always-defect': 20,
      });
    } else {
      const ids = ['always-cooperate', 'tit-for-tat', 'pavlov', 'always-defect'];
      setSelectedIds(ids);
      setRawWeights({
        'always-cooperate': 55,
        'tit-for-tat': 15,
        pavlov: 10,
        'always-defect': 20,
      });
    }
  };

  const toggleId = (id: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((x) => x !== id);
      }
      setRawWeights((w) => ({ ...w, [id]: w[id] ?? 10 }));
      return [...prev, id];
    });
  };

  const handleRun = async () => {
    if (!validation.valid || selectedIds.length < 2) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsRunning(true);
    setError(null);
    setProgress({ done: 0, total: generations });
    try {
      const res = await runEvolutionApi(
        {
          strategyIds: selectedIds,
          initialShares: normalized,
          generations,
          payoffs,
          horizon,
          noise,
          replicatesPerGeneration: replicates,
          selectionStrength,
          mutationRate,
          seed,
          workerCount,
        },
        {
          signal: controller.signal,
          onProgress: (done, total) => setProgress({ done, total }),
        },
      );
      setResult(res);
    } catch (err) {
      if (!(err instanceof DOMException && err.name === 'AbortError')) {
        setError(err instanceof Error ? err.message : String(err));
      }
    } finally {
      setIsRunning(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <section className="panel">
        <div className="panel-header">
          <h3 className="panel-title">
            <Dna size={16} color="#10b981" />
            {t.selectStrategies}
          </h3>
          <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-sm" onClick={() => applyPreset('equal')}>
              {t.presetEqual}
            </button>
            <button type="button" className="btn btn-sm" onClick={() => applyPreset('classic')}>
              {t.presetClassic}
            </button>
            <button type="button" className="btn btn-sm" onClick={() => applyPreset('invasion')}>
              {t.presetInvasion}
            </button>
          </div>
        </div>

        <div className="chip-grid" style={{ marginBottom: '1rem' }}>
          {strategies.map((s) => {
            const active = selectedIds.includes(s.id);
            return (
              <button
                key={s.id}
                type="button"
                className={`strategy-chip ${active ? 'selected' : ''}`}
                onClick={() => toggleId(s.id)}
              >
                <span
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: 999,
                    background: getStrategyColor(s.id, allIds),
                  }}
                />
                <span>{s.shortName}</span>
              </button>
            );
          })}
        </div>

        <div className="grid-4" style={{ marginBottom: '0.9rem' }}>
          {selectedIds.map((id) => {
            const meta = strategyMap.get(id);
            const pct = ((normalized[id] ?? 0) * 100).toFixed(1);
            return (
              <div key={id} className="field">
                <label className="field-label" htmlFor={`share-${id}`}>
                  <span>{meta?.shortName ?? id}</span>
                  <span className="tabular">{pct}%</span>
                </label>
                <input
                  id={`share-${id}`}
                  type="range"
                  min={0}
                  max={100}
                  value={rawWeights[id] ?? 10}
                  onChange={(e) =>
                    setRawWeights((prev) => ({ ...prev, [id]: Number(e.target.value) }))
                  }
                />
              </div>
            );
          })}
        </div>

        <div className="grid-4" style={{ alignItems: 'end' }}>
          <div className="field">
            <label className="field-label" htmlFor="evo-gen">
              <span>{t.generations}</span>
              <span className="tabular">{generations}</span>
            </label>
            <input
              id="evo-gen"
              type="range"
              min={10}
              max={120}
              step={5}
              value={generations}
              onChange={(e) => setGenerations(Number(e.target.value))}
            />
          </div>

          <div className="field">
            <label className="field-label" htmlFor="evo-beta">
              <span>{t.selectionStrength}</span>
              <span className="tabular">{selectionStrength.toFixed(1)}</span>
            </label>
            <input
              id="evo-beta"
              type="range"
              min={0.2}
              max={4}
              step={0.1}
              value={selectionStrength}
              onChange={(e) => setSelectionStrength(Number(e.target.value))}
            />
          </div>

          <div className="field">
            <label className="field-label" htmlFor="evo-mut">
              <span>{t.mutationRate}</span>
              <span className="tabular">{(mutationRate * 100).toFixed(1)}%</span>
            </label>
            <input
              id="evo-mut"
              type="range"
              min={0}
              max={0.05}
              step={0.005}
              value={mutationRate}
              onChange={(e) => setMutationRate(Number(e.target.value))}
            />
          </div>

          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <div className="field" style={{ width: 90 }}>
              <label className="field-label" htmlFor="evo-workers">
                {t.workers}
              </label>
              <input
                id="evo-workers"
                type="number"
                min={1}
                max={maxHardware}
                value={workerCount}
                onChange={(e) =>
                  setWorkerCount(Math.max(1, Math.min(maxHardware, Number(e.target.value) || 1)))
                }
              />
            </div>
            <div className="field" style={{ width: 70 }}>
              <label className="field-label" htmlFor="evo-rep">
                {t.repShort}
              </label>
              <input
                id="evo-rep"
                type="number"
                min={1}
                max={10}
                value={replicates}
                onChange={(e) =>
                  setReplicates(Math.max(1, Math.min(10, Number(e.target.value) || 1)))
                }
              />
            </div>
            <button
              type="button"
              className="btn btn-primary"
              style={{ flex: 1 }}
              disabled={isRunning || !validation.valid || selectedIds.length < 2}
              onClick={handleRun}
            >
              <Play size={14} />
              {t.runEvolution}
            </button>
            {isRunning && (
              <button
                type="button"
                className="btn btn-defect"
                onClick={() => abortRef.current?.abort()}
              >
                <Square size={14} />
              </button>
            )}
          </div>
        </div>

        {isRunning && (
          <div style={{ marginTop: '0.85rem' }}>
            <div className="progress-track">
              <div
                className="progress-fill"
                style={{
                  width: `${progress.total > 0 ? (progress.done / progress.total) * 100 : 0}%`,
                }}
              />
            </div>
          </div>
        )}
      </section>

      {error && <div className="alert alert-error">{error}</div>}

      {result && (
        <div className="grid-2">
          <section className="panel">
            <div className="panel-header">
              <h3 className="panel-title">{t.populationShares}</h3>
              <span className="badge badge-muted tabular">
                {result.elapsedMs.toFixed(1)} ms · {result.workersUsed}p
              </span>
            </div>
            <LineChart
              ariaLabel={t.chartAriaLabel}
              yMin={0}
              yMax={100}
              xLabels={result.history.map((h) => h.generation)}
              valueFormatter={(v) => `${v.toFixed(0)}%`}
              series={result.config.strategyIds.map((id) => {
                const meta = strategyMap.get(id);
                return {
                  id,
                  label: meta ? getLocalizedStrategyText(meta, locale).name : id,
                  color: getStrategyColor(id, allIds),
                  values: result.history.map((h) => (h.shares[id] ?? 0) * 100),
                };
              })}
            />
          </section>

          <section className="panel">
            <div className="panel-header">
              <h3 className="panel-title">{t.meanPayoffAndCoop}</h3>
            </div>
            <LineChart
              ariaLabel={t.chartAriaLabel}
              yMin={0}
              xLabels={result.history.map((h) => h.generation)}
              valueFormatter={(v) => v.toFixed(2)}
              series={[
                {
                  id: 'mean-payoff',
                  label: t.meanRound,
                  color: '#38bdf8',
                  values: result.history.map((h) => h.meanPopulationPayoff),
                },
                {
                  id: 'mean-coop',
                  label: `${t.coopRate} (×${payoffs.reward})`,
                  color: '#10b981',
                  values: result.history.map((h) => h.meanCooperationRate * payoffs.reward),
                },
              ]}
            />
          </section>
        </div>
      )}
    </div>
  );
}
