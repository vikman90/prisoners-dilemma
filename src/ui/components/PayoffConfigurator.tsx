import { AlertTriangle, RotateCcw, Shuffle } from 'lucide-react';
import {
  DEFAULT_PAYOFFS,
  validatePayoffMatrix,
  type HorizonConfig,
  type PayoffMatrix,
} from '../../types/simulation';
import type { Locale } from '../i18n';
import { TRANSLATIONS } from '../i18n';

interface PayoffConfiguratorProps {
  locale: Locale;
  payoffs: PayoffMatrix;
  onPayoffsChange: (next: PayoffMatrix) => void;
  horizon: HorizonConfig;
  onHorizonChange: (next: HorizonConfig) => void;
  noise: number;
  onNoiseChange: (next: number) => void;
  seed: number;
  onSeedChange: (next: number) => void;
}

export function PayoffConfigurator({
  locale,
  payoffs,
  onPayoffsChange,
  horizon,
  onHorizonChange,
  noise,
  onNoiseChange,
  seed,
  onSeedChange,
}: PayoffConfiguratorProps) {
  const t = TRANSLATIONS[locale];
  const validation = validatePayoffMatrix(payoffs);

  const updatePayoff = (key: keyof PayoffMatrix, raw: string) => {
    const val = Number(raw);
    if (!Number.isNaN(val)) {
      onPayoffsChange({ ...payoffs, [key]: val });
    }
  };

  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <h2 className="panel-title">{t.rulesTitle}</h2>
          <p className="panel-subtitle">T &gt; R &gt; P &gt; S &amp; 2R &gt; T + S</p>
        </div>
        <button
          type="button"
          className="btn btn-sm"
          onClick={() => onPayoffsChange({ ...DEFAULT_PAYOFFS })}
        >
          <RotateCcw size={14} />
          {t.resetDefaults}
        </button>
      </div>

      <div className="grid-4" style={{ marginBottom: '0.85rem' }}>
        <div className="field">
          <label className="field-label" htmlFor="payoff-t">
            {t.temptation}
          </label>
          <input
            id="payoff-t"
            type="number"
            step="0.5"
            value={payoffs.temptation}
            onChange={(e) => updatePayoff('temptation', e.target.value)}
          />
        </div>
        <div className="field">
          <label className="field-label" htmlFor="payoff-r">
            {t.reward}
          </label>
          <input
            id="payoff-r"
            type="number"
            step="0.5"
            value={payoffs.reward}
            onChange={(e) => updatePayoff('reward', e.target.value)}
          />
        </div>
        <div className="field">
          <label className="field-label" htmlFor="payoff-p">
            {t.punishment}
          </label>
          <input
            id="payoff-p"
            type="number"
            step="0.5"
            value={payoffs.punishment}
            onChange={(e) => updatePayoff('punishment', e.target.value)}
          />
        </div>
        <div className="field">
          <label className="field-label" htmlFor="payoff-s">
            {t.sucker}
          </label>
          <input
            id="payoff-s"
            type="number"
            step="0.5"
            value={payoffs.sucker}
            onChange={(e) => updatePayoff('sucker', e.target.value)}
          />
        </div>
      </div>

      <div className="grid-4">
        <div className="field">
          <label className="field-label" htmlFor="noise-range">
            <span>{t.noiseLabel}</span>
            <span className="tabular">{(noise * 100).toFixed(1)}%</span>
          </label>
          <input
            id="noise-range"
            type="range"
            min={0}
            max={0.35}
            step={0.005}
            value={noise}
            onChange={(e) => onNoiseChange(Number(e.target.value))}
          />
        </div>

        <div className="field">
          <label className="field-label" htmlFor="horizon-type">
            {t.horizonLabel}
          </label>
          <select
            id="horizon-type"
            value={horizon.type}
            onChange={(e) => {
              if (e.target.value === 'fixed') {
                onHorizonChange({ type: 'fixed', rounds: 100 });
              } else {
                onHorizonChange({
                  type: 'probabilistic',
                  continuationProbability: 0.99,
                  maxRounds: 400,
                });
              }
            }}
          >
            <option value="fixed">{t.fixedRounds}</option>
            <option value="probabilistic">{t.probabilistic}</option>
          </select>
        </div>

        {horizon.type === 'fixed' ? (
          <div className="field">
            <label className="field-label" htmlFor="fixed-rounds">
              <span>{t.rounds}</span>
              <span className="tabular">{horizon.rounds}</span>
            </label>
            <input
              id="fixed-rounds"
              type="number"
              min={5}
              max={1000}
              step={5}
              value={horizon.rounds}
              onChange={(e) =>
                onHorizonChange({
                  type: 'fixed',
                  rounds: Math.max(1, Math.min(2000, Number(e.target.value) || 50)),
                })
              }
            />
          </div>
        ) : (
          <div className="field">
            <label className="field-label" htmlFor="prob-w">
              <span>{t.continuationProb}</span>
              <span className="tabular">{horizon.continuationProbability.toFixed(3)}</span>
            </label>
            <input
              id="prob-w"
              type="range"
              min={0.8}
              max={0.995}
              step={0.005}
              value={horizon.continuationProbability}
              onChange={(e) =>
                onHorizonChange({
                  ...horizon,
                  continuationProbability: Number(e.target.value),
                })
              }
            />
          </div>
        )}

        <div className="field">
          <label className="field-label" htmlFor="sim-seed">
            {t.seed}
          </label>
          <div style={{ display: 'flex', gap: '0.4rem' }}>
            <input
              id="sim-seed"
              type="number"
              value={seed}
              onChange={(e) => onSeedChange(Number(e.target.value) || 1)}
            />
            <button
              type="button"
              className="btn btn-sm"
              title={t.randomizeSeed}
              onClick={() => onSeedChange(Math.floor(Math.random() * 900000) + 1000)}
            >
              <Shuffle size={14} />
            </button>
          </div>
        </div>
      </div>

      {!validation.valid && (
        <div className="alert alert-error" style={{ marginTop: '0.75rem' }}>
          <AlertTriangle size={16} />
          <span>{!validation.strictOrdering ? t.payoffOrderError : t.payoffFiniteError}</span>
        </div>
      )}
      {validation.valid && !validation.iteratedCondition && (
        <div className="alert alert-warn" style={{ marginTop: '0.75rem' }}>
          <AlertTriangle size={16} />
          <span>{t.payoffIteratedWarning}</span>
        </div>
      )}
    </section>
  );
}
