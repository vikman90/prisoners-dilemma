import { useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, Pause, Play, RotateCcw, SkipForward } from 'lucide-react';
import { runMatchApi } from '../../api/client';
import {
  validatePayoffMatrix,
  type HorizonConfig,
  type MatchResult,
  type PayoffMatrix,
  type StrategyMetadata,
} from '../../types/simulation';
import type { Locale } from '../i18n';
import { getLocalizedStrategyText, TRANSLATIONS } from '../i18n';
import { LineChart } from './LineChart';

interface DuelViewProps {
  locale: Locale;
  strategies: StrategyMetadata[];
  strategyAId: string;
  strategyBId: string;
  onStrategyAChange: (id: string) => void;
  onStrategyBChange: (id: string) => void;
  payoffs: PayoffMatrix;
  horizon: HorizonConfig;
  noise: number;
  seed: number;
}

export function DuelView({
  locale,
  strategies,
  strategyAId,
  strategyBId,
  onStrategyAChange,
  onStrategyBChange,
  payoffs,
  horizon,
  noise,
  seed,
}: DuelViewProps) {
  const t = TRANSLATIONS[locale];
  const validation = validatePayoffMatrix(payoffs);

  const [matchResult, setMatchResult] = useState<MatchResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!validation.valid || strategies.length === 0) return;
    const controller = new AbortController();
    setError(null);

    runMatchApi(
      {
        strategyAId,
        strategyBId,
        payoffs,
        horizon,
        noise,
        seed,
      },
      controller.signal,
    )
      .then((res) => setMatchResult(res))
      .catch((err) => {
        if (!(err instanceof DOMException && err.name === 'AbortError')) {
          setError(err instanceof Error ? err.message : String(err));
        }
      });

    return () => controller.abort();
  }, [
    strategyAId,
    strategyBId,
    payoffs,
    horizon,
    noise,
    seed,
    validation.valid,
    strategies.length,
  ]);

  const totalRounds = matchResult?.rounds.length ?? 0;
  const [visibleRounds, setVisibleRounds] = useState<number>(totalRounds);
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    setVisibleRounds(totalRounds);
    setIsPlaying(false);
  }, [totalRounds, strategyAId, strategyBId, seed, noise]);

  useEffect(() => {
    if (!isPlaying) return;
    if (visibleRounds >= totalRounds) {
      setIsPlaying(false);
      return;
    }
    const timer = window.setInterval(() => {
      setVisibleRounds((prev) => {
        if (prev + 1 >= totalRounds) {
          setIsPlaying(false);
          return totalRounds;
        }
        return prev + 1;
      });
    }, 65);
    return () => window.clearInterval(timer);
  }, [isPlaying, visibleRounds, totalRounds]);

  const strategyMap = useMemo(() => new Map(strategies.map((s) => [s.id, s])), [strategies]);
  const defA = strategyMap.get(strategyAId);
  const defB = strategyMap.get(strategyBId);
  const textA = defA ? getLocalizedStrategyText(defA, locale) : null;
  const textB = defB ? getLocalizedStrategyText(defB, locale) : null;

  const slicedRounds = matchResult ? matchResult.rounds.slice(0, visibleRounds) : [];
  const lastVisible = slicedRounds[slicedRounds.length - 1];
  const currentScoreA = lastVisible?.cumulativeA ?? 0;
  const currentScoreB = lastVisible?.cumulativeB ?? 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <section className="panel">
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr auto 1fr',
            gap: '0.85rem',
            alignItems: 'end',
          }}
        >
          <div className="field">
            <label className="field-label" htmlFor="duel-a">
              {t.playerA}
            </label>
            <select
              id="duel-a"
              value={strategyAId}
              onChange={(e) => onStrategyAChange(e.target.value)}
            >
              {strategies.map((s) => (
                <option key={s.id} value={s.id}>
                  {getLocalizedStrategyText(s, locale).name} ({s.shortName})
                </option>
              ))}
            </select>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              {textA?.summary ?? ''}
            </span>
          </div>

          <button
            type="button"
            className="btn"
            style={{ marginBottom: '1.6rem' }}
            title={t.swap}
            onClick={() => {
              onStrategyAChange(strategyBId);
              onStrategyBChange(strategyAId);
            }}
          >
            <ArrowLeftRight size={16} />
          </button>

          <div className="field">
            <label className="field-label" htmlFor="duel-b">
              {t.playerB}
            </label>
            <select
              id="duel-b"
              value={strategyBId}
              onChange={(e) => onStrategyBChange(e.target.value)}
            >
              {strategies.map((s) => (
                <option key={s.id} value={s.id}>
                  {getLocalizedStrategyText(s, locale).name} ({s.shortName})
                </option>
              ))}
            </select>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              {textB?.summary ?? ''}
            </span>
          </div>
        </div>
      </section>

      {error && <div className="alert alert-error">{error}</div>}

      {matchResult && defA && defB && textA && textB && (
        <>
          <div className="grid-4">
            <div className="kpi-card">
              <div className="kpi-label">
                {t.scoreA} ({defA.shortName})
              </div>
              <div className="kpi-value tabular" style={{ color: '#38bdf8' }}>
                {currentScoreA.toFixed(0)}
              </div>
              <div className="kpi-sub tabular">
                {(visibleRounds > 0 ? currentScoreA / visibleRounds : 0).toFixed(3)} / {t.roundUnit}{' '}
                · {(matchResult.summary.cooperationRateA * 100).toFixed(1)}% {t.coopRate}
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-label">
                {t.scoreB} ({defB.shortName})
              </div>
              <div className="kpi-value tabular" style={{ color: '#a78bfa' }}>
                {currentScoreB.toFixed(0)}
              </div>
              <div className="kpi-sub tabular">
                {(visibleRounds > 0 ? currentScoreB / visibleRounds : 0).toFixed(3)} / {t.roundUnit}{' '}
                · {(matchResult.summary.cooperationRateB * 100).toFixed(1)}% {t.coopRate}
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-label">{t.winner}</div>
              <div className="kpi-value">
                {matchResult.summary.winner === 'A'
                  ? defA.shortName
                  : matchResult.summary.winner === 'B'
                    ? defB.shortName
                    : t.tie}
              </div>
              <div className="kpi-sub tabular">
                {matchResult.summary.roundsPlayed} {t.rounds} ·{' '}
                {matchResult.summary.noiseFlipsCount} {t.noiseFlips}
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-label">{t.outcomeMix}</div>
              <div
                style={{
                  display: 'flex',
                  gap: '0.4rem',
                  flexWrap: 'wrap',
                  marginTop: '0.4rem',
                }}
              >
                <span className="badge badge-coop tabular">
                  CC: {matchResult.summary.mutualCooperationCount}
                </span>
                <span className="badge badge-defect tabular">
                  DD: {matchResult.summary.mutualDefectionCount}
                </span>
                <span className="badge badge-accent tabular">
                  DC: {matchResult.summary.exploitationACount}
                </span>
                <span className="badge badge-warn tabular">
                  CD: {matchResult.summary.exploitationBCount}
                </span>
              </div>
            </div>
          </div>

          <section className="panel">
            <div className="panel-header">
              <h3 className="panel-title">{t.moveTimeline}</h3>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    setVisibleRounds(0);
                    setIsPlaying(true);
                  }}
                >
                  <RotateCcw size={13} />
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  onClick={() => {
                    if (visibleRounds >= totalRounds) setVisibleRounds(0);
                    setIsPlaying((p) => !p);
                  }}
                >
                  {isPlaying ? <Pause size={13} /> : <Play size={13} />}
                  <span className="tabular">
                    {visibleRounds}/{totalRounds}
                  </span>
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setVisibleRounds((v) => Math.min(totalRounds, v + 1))}
                >
                  <SkipForward size={13} />
                </button>
              </div>
            </div>

            <input
              type="range"
              min={1}
              max={Math.max(1, totalRounds)}
              value={Math.max(1, visibleRounds)}
              onChange={(e) => {
                setIsPlaying(false);
                setVisibleRounds(Number(e.target.value));
              }}
              style={{ marginBottom: '0.75rem' }}
            />

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <span
                  style={{
                    minWidth: 56,
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    color: '#38bdf8',
                  }}
                >
                  {defA.shortName}
                </span>
                <div className="timeline-strip">
                  {slicedRounds.map((r, idx) => (
                    <div
                      key={r.round}
                      className={`move-cell ${r.actionA === 'C' ? 'c' : 'd'} ${r.flippedA ? 'flipped' : ''} ${
                        idx === slicedRounds.length - 1 ? 'current' : ''
                      }`}
                      title={`R${r.round + 1}: ${r.actionA}${r.flippedA ? ` (${t.noiseFlippedFrom} ${r.intendedA})` : ''} (+${r.payoffA})`}
                    >
                      {r.actionA}
                    </div>
                  ))}
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <span
                  style={{
                    minWidth: 56,
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    color: '#a78bfa',
                  }}
                >
                  {defB.shortName}
                </span>
                <div className="timeline-strip">
                  {slicedRounds.map((r, idx) => (
                    <div
                      key={r.round}
                      className={`move-cell ${r.actionB === 'C' ? 'c' : 'd'} ${r.flippedB ? 'flipped' : ''} ${
                        idx === slicedRounds.length - 1 ? 'current' : ''
                      }`}
                      title={`R${r.round + 1}: ${r.actionB}${r.flippedB ? ` (${t.noiseFlippedFrom} ${r.intendedB})` : ''} (+${r.payoffB})`}
                    >
                      {r.actionB}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>

          <section className="panel">
            <div className="panel-header">
              <h3 className="panel-title">{t.scoreTrajectory}</h3>
            </div>
            <LineChart
              ariaLabel={t.chartAriaLabel}
              series={[
                {
                  id: 'playerA',
                  label: `${textA.name} (${defA.shortName})`,
                  color: '#38bdf8',
                  values: slicedRounds.map((r) => r.cumulativeA),
                },
                {
                  id: 'playerB',
                  label: `${textB.name} (${defB.shortName})`,
                  color: '#a78bfa',
                  values: slicedRounds.map((r) => r.cumulativeB),
                },
              ]}
              valueFormatter={(v) => v.toFixed(0)}
            />
          </section>
        </>
      )}
    </div>
  );
}
