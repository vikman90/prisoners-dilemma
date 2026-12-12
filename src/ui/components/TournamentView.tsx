import { useEffect, useMemo, useRef, useState } from 'react';
import { Cpu, Play, Square, Trophy } from 'lucide-react';
import { runTournamentApi } from '../../api/client';
import {
  validatePayoffMatrix,
  type HorizonConfig,
  type LeaderboardEntry,
  type PairwiseSummary,
  type PayoffMatrix,
  type StrategyMetadata,
  type TournamentResult,
} from '../../types/simulation';
import type { Locale } from '../i18n';
import { getLocalizedStrategyText, TRANSLATIONS } from '../i18n';

interface TournamentViewProps {
  locale: Locale;
  strategies: StrategyMetadata[];
  workersAvailable: number;
  payoffs: PayoffMatrix;
  horizon: HorizonConfig;
  noise: number;
  seed: number;
  onInspectPair: (strategyAId: string, strategyBId: string) => void;
}

const CLASSIC_IDS = [
  'tit-for-tat',
  'tit-for-two-tats',
  'generous-tit-for-tat',
  'grim-trigger',
  'pavlov',
  'joss',
  'gradual',
  'detective',
  'always-cooperate',
  'always-defect',
];

function heatColor(score: number, min: number, max: number): string {
  const ratio = max > min ? Math.max(0, Math.min(1, (score - min) / (max - min))) : 0.5;
  if (ratio < 0.5) {
    const t = ratio * 2;
    const r = Math.round(220 - t * 20);
    const g = Math.round(60 + t * 120);
    const b = Math.round(80 - t * 30);
    return `rgba(${r}, ${g}, ${b}, 0.55)`;
  }
  const t = (ratio - 0.5) * 2;
  const r = Math.round(200 - t * 175);
  const g = Math.round(180 + t * 15);
  const b = Math.round(50 + t * 80);
  return `rgba(${r}, ${g}, ${b}, 0.6)`;
}

export function TournamentView({
  locale,
  strategies,
  workersAvailable,
  payoffs,
  horizon,
  noise,
  seed,
  onInspectPair,
}: TournamentViewProps) {
  const t = TRANSLATIONS[locale];
  const maxHardware = Math.max(1, workersAvailable);
  const strategyMap = useMemo(() => new Map(strategies.map((s) => [s.id, s])), [strategies]);

  const [selectedIds, setSelectedIds] = useState<string[]>(() => strategies.map((s) => s.id));
  useEffect(() => {
    if (selectedIds.length === 0 && strategies.length > 0) {
      setSelectedIds(strategies.map((s) => s.id));
    }
  }, [strategies, selectedIds.length]);

  const [includeMirrors, setIncludeMirrors] = useState(true);
  const [replicates, setReplicates] = useState(5);
  const [workerCount, setWorkerCount] = useState(maxHardware);

  const [isRunning, setIsRunning] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number }>({ done: 0, total: 0 });
  const [result, setResult] = useState<TournamentResult | null>(null);
  const [hoveredCell, setHoveredCell] = useState<PairwiseSummary | null>(null);
  const [sortBy, setSortBy] = useState<'rank' | 'coop' | 'wins'>('rank');
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const validation = validatePayoffMatrix(payoffs);

  const toggleId = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleRun = async () => {
    if (!validation.valid || selectedIds.length < 2) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsRunning(true);
    setError(null);
    setProgress({ done: 0, total: 1 });
    try {
      const res = await runTournamentApi(
        {
          strategyIds: selectedIds,
          payoffs,
          horizon,
          noise,
          includeMirrorMatches: includeMirrors,
          replicates,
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

  const sortedLeaderboard = useMemo<LeaderboardEntry[]>(() => {
    if (!result) return [];
    const copy = [...result.leaderboard];
    if (sortBy === 'coop') {
      copy.sort((a, b) => b.meanCooperationRate - a.meanCooperationRate);
    } else if (sortBy === 'wins') {
      copy.sort((a, b) => b.wins - a.wins);
    }
    return copy;
  }, [result, sortBy]);

  const orderedStrategyIds = useMemo(
    () => (result ? result.leaderboard.map((e) => e.strategyId) : []),
    [result],
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <section className="panel">
        <div className="panel-header">
          <h3 className="panel-title">{t.selectStrategies}</h3>
          <div style={{ display: 'flex', gap: '0.4rem' }}>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setSelectedIds(strategies.map((s) => s.id))}
            >
              {t.selectAll}
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setSelectedIds(CLASSIC_IDS)}
            >
              {t.selectClassic}
            </button>
            <button type="button" className="btn btn-sm" onClick={() => setSelectedIds([])}>
              {t.selectNone}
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
                <span>{s.shortName}</span>
                <span style={{ opacity: 0.75, fontWeight: 400 }}>
                  {getLocalizedStrategyText(s, locale).name}
                </span>
              </button>
            );
          })}
        </div>

        <div className="grid-4" style={{ alignItems: 'end' }}>
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              fontSize: '0.84rem',
              cursor: 'pointer',
              paddingBottom: '0.45rem',
            }}
          >
            <input
              type="checkbox"
              checked={includeMirrors}
              onChange={(e) => setIncludeMirrors(e.target.checked)}
            />
            <span>{t.includeMirrors}</span>
          </label>

          <div className="field">
            <label className="field-label" htmlFor="tourney-reps">
              <span>{t.replicates}</span>
              <span className="tabular">{replicates}</span>
            </label>
            <input
              id="tourney-reps"
              type="range"
              min={1}
              max={30}
              value={replicates}
              onChange={(e) => setReplicates(Number(e.target.value))}
            />
          </div>

          <div className="field">
            <label className="field-label" htmlFor="tourney-workers">
              <span>{t.workers}</span>
              <span className="tabular">
                {workerCount} / {maxHardware}
              </span>
            </label>
            <input
              id="tourney-workers"
              type="range"
              min={1}
              max={maxHardware}
              value={workerCount}
              onChange={(e) => setWorkerCount(Number(e.target.value))}
            />
          </div>

          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button
              type="button"
              className="btn btn-primary"
              style={{ flex: 1 }}
              disabled={isRunning || !validation.valid || selectedIds.length < 2}
              onClick={handleRun}
            >
              <Play size={15} />
              {t.runTournament}
            </button>
            {isRunning && (
              <button
                type="button"
                className="btn btn-defect"
                onClick={() => abortRef.current?.abort()}
              >
                <Square size={14} />
                {t.cancel}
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
        <>
          <div className="grid-4">
            <div className="kpi-card">
              <div className="kpi-label">{t.matchesSimulated}</div>
              <div className="kpi-value tabular">{result.totalMatchesSimulated}</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">{t.elapsedTime}</div>
              <div className="kpi-value tabular">{result.elapsedMs.toFixed(1)} ms</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">{t.workersActive}</div>
              <div
                className="kpi-value tabular"
                style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}
              >
                <Cpu size={18} color="#38bdf8" />
                {result.workersUsed}
              </div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">#1 {t.strategy}</div>
              <div className="kpi-value" style={{ color: '#10b981', fontSize: '1.15rem' }}>
                {result.leaderboard[0] && strategyMap.get(result.leaderboard[0].strategyId)
                  ? getLocalizedStrategyText(
                      strategyMap.get(result.leaderboard[0].strategyId)!,
                      locale,
                    ).name
                  : '-'}
              </div>
            </div>
          </div>

          <section className="panel">
            <div className="panel-header">
              <h3 className="panel-title">
                <Trophy size={16} color="#f59e0b" />
                {t.leaderboard}
              </h3>
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th onClick={() => setSortBy('rank')}>{t.rank}</th>
                    <th>{t.strategy}</th>
                    <th onClick={() => setSortBy('rank')}>{t.meanRound}</th>
                    <th>{t.totalScore}</th>
                    <th onClick={() => setSortBy('coop')}>{t.coopRate}</th>
                    <th onClick={() => setSortBy('wins')}>{t.wdl}</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedLeaderboard.map((entry) => {
                    const meta = strategyMap.get(entry.strategyId);
                    return (
                      <tr key={entry.strategyId}>
                        <td className="tabular">#{entry.rank}</td>
                        <td>
                          <strong>
                            {meta ? getLocalizedStrategyText(meta, locale).name : entry.strategyId}
                          </strong>{' '}
                          {meta && <span className="badge badge-muted">{meta.shortName}</span>}
                        </td>
                        <td className="tabular" style={{ fontWeight: 700, color: '#38bdf8' }}>
                          {entry.meanScorePerRound.toFixed(3)}
                        </td>
                        <td className="tabular">{entry.totalScore.toFixed(0)}</td>
                        <td className="tabular">{(entry.meanCooperationRate * 100).toFixed(1)}%</td>
                        <td className="tabular">
                          {entry.wins} / {entry.ties} / {entry.losses}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <section className="panel">
            <div className="panel-header">
              <div>
                <h3 className="panel-title">{t.heatmap}</h3>
                <p className="panel-subtitle">{t.heatmapHint}</p>
              </div>
              {hoveredCell && (
                <div className="badge badge-accent tabular">
                  {strategyMap.get(hoveredCell.strategyAId)?.shortName ?? hoveredCell.strategyAId}{' '}
                  vs{' '}
                  {strategyMap.get(hoveredCell.strategyBId)?.shortName ?? hoveredCell.strategyBId}:{' '}
                  {hoveredCell.meanScoreA.toFixed(2)} vs {hoveredCell.meanScoreB.toFixed(2)} (
                  {t.coopShort} {(hoveredCell.cooperationRateA * 100).toFixed(0)}% /{' '}
                  {(hoveredCell.cooperationRateB * 100).toFixed(0)}%)
                </div>
              )}
            </div>

            <div className="table-wrap">
              <table className="heatmap-table">
                <thead>
                  <tr>
                    <th />
                    {orderedStrategyIds.map((colId) => (
                      <th key={colId}>{strategyMap.get(colId)?.shortName ?? colId}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {orderedStrategyIds.map((rowId) => (
                    <tr key={rowId}>
                      <th>{strategyMap.get(rowId)?.shortName ?? rowId}</th>
                      {orderedStrategyIds.map((colId) => {
                        const cell = result.matrix[rowId]?.[colId];
                        if (!cell) {
                          return (
                            <td
                              key={colId}
                              className="heatmap-cell"
                              style={{ background: 'var(--bg-input)', color: 'var(--text-dim)' }}
                            >
                              —
                            </td>
                          );
                        }
                        return (
                          <td
                            key={colId}
                            className="heatmap-cell tabular"
                            style={{
                              background: heatColor(
                                cell.meanScoreA,
                                payoffs.sucker,
                                payoffs.temptation,
                              ),
                            }}
                            onMouseEnter={() => setHoveredCell(cell)}
                            onClick={() => onInspectPair(rowId, colId)}
                          >
                            {cell.meanScoreA.toFixed(2)}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
