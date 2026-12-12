import { useMemo, useState } from 'react';
import { Swords } from 'lucide-react';
import { listStrategyMetadata, type StrategyCategory } from '../../engine';
import type { Locale } from '../i18n';
import { getLocalizedStrategyText, TRANSLATIONS } from '../i18n';

interface StrategiesViewProps {
  locale: Locale;
  onSendToDuel: (strategyId: string) => void;
}

export function StrategiesView({ locale, onSendToDuel }: StrategiesViewProps) {
  const t = TRANSLATIONS[locale];
  const strategies = useMemo(() => listStrategyMetadata(), []);
  const [filter, setFilter] = useState<'all' | StrategyCategory>('all');

  const visible = strategies.filter((s) => filter === 'all' || s.category === filter);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <section className="panel">
        <div className="chip-grid">
          {(
            ['all', 'cooperative', 'retaliatory', 'adaptive', 'stochastic', 'defective'] as const
          ).map((cat) => (
            <button
              key={cat}
              type="button"
              className={`strategy-chip ${filter === cat ? 'selected' : ''}`}
              onClick={() => setFilter(cat)}
            >
              {cat === 'all' ? t.categoryAll : t.categories[cat].toUpperCase()}
            </button>
          ))}
        </div>
      </section>

      <div className="grid-2">
        {visible.map((s) => {
          const text = getLocalizedStrategyText(s, locale);
          return (
            <article key={s.id} className="panel">
              <div className="panel-header">
                <div>
                  <h3 className="panel-title">
                    {text.name} <span className="badge badge-muted">{s.shortName}</span>
                  </h3>
                  <p className="panel-subtitle">{text.author}</p>
                </div>
                <button type="button" className="btn btn-sm" onClick={() => onSendToDuel(s.id)}>
                  <Swords size={13} />
                  {t.sendToDuel}
                </button>
              </div>

              <div
                style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', marginBottom: '0.6rem' }}
              >
                <span className={`badge ${s.nice ? 'badge-coop' : 'badge-defect'}`}>
                  {s.nice ? t.nice : t.nonNice}
                </span>
                {s.forgiving && <span className="badge badge-accent">{t.forgiving}</span>}
                {s.stochastic && <span className="badge badge-warn">{t.stochastic}</span>}
                <span className="badge badge-muted">{t.categories[s.category]}</span>
              </div>

              <p style={{ margin: '0 0 0.55rem', fontSize: '0.86rem', color: '#cbd5e1' }}>
                {text.summary}
              </p>
              <div
                style={{
                  fontSize: '0.78rem',
                  color: 'var(--text-muted)',
                  background: 'var(--bg-elevated)',
                  padding: '0.5rem 0.65rem',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border)',
                }}
              >
                <code>{text.rule}</code>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
