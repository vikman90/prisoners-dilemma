import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Eye, EyeOff, Handshake, RotateCcw, Swords } from 'lucide-react';
import {
  createSeededRng,
  flipAction,
  getStrategy,
  listStrategyMetadata,
  scoreRound,
  type Action,
  type PayoffMatrix,
  type StrategyInstance,
} from '../../engine';
import type { Locale } from '../i18n';
import { getLocalizedStrategyText, TRANSLATIONS } from '../i18n';

interface HumanArenaViewProps {
  locale: Locale;
  payoffs: PayoffMatrix;
  noise: number;
  seed: number;
}

interface HumanRound {
  round: number;
  humanAction: Action;
  botAction: Action;
  payoffHuman: number;
  payoffBot: number;
}

export function HumanArenaView({ locale, payoffs, noise, seed }: HumanArenaViewProps) {
  const t = TRANSLATIONS[locale];
  const strategies = useMemo(() => listStrategyMetadata(), []);

  const [botId, setBotId] = useState('tit-for-tat');
  const [mysteryMode, setMysteryMode] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [rounds, setRounds] = useState<HumanRound[]>([]);

  const botInstanceRef = useRef<StrategyInstance>(getStrategy(botId).create());
  const botRngRef = useRef<() => number>(createSeededRng(seed + 11));
  const noiseRngRef = useRef<() => number>(createSeededRng(seed + 29));

  const resetMatch = useCallback(
    (nextBotId = botId) => {
      botInstanceRef.current = getStrategy(nextBotId).create();
      botRngRef.current = createSeededRng(seed + 11);
      noiseRngRef.current = createSeededRng(seed + 29);
      setRounds([]);
      setRevealed(false);
    },
    [botId, seed],
  );

  useEffect(() => {
    resetMatch(botId);
  }, [botId, resetMatch]);

  const humanScore = rounds.reduce((acc, r) => acc + r.payoffHuman, 0);
  const botScore = rounds.reduce((acc, r) => acc + r.payoffBot, 0);

  const playRound = useCallback(
    (intendedHuman: Action) => {
      const ownHistory = rounds.map((r) => r.botAction);
      const opponentHistory = rounds.map((r) => r.humanAction);

      const intendedBot = botInstanceRef.current.decide({
        round: rounds.length,
        ownHistory,
        opponentHistory,
        ownScore: botScore,
        opponentScore: humanScore,
        payoffs,
        random: botRngRef.current,
      });

      const humanAction =
        noise > 0 && noiseRngRef.current() < noise ? flipAction(intendedHuman) : intendedHuman;
      const botAction =
        noise > 0 && noiseRngRef.current() < noise ? flipAction(intendedBot) : intendedBot;

      const [payoffHuman, payoffBot] = scoreRound(humanAction, botAction, payoffs);
      setRounds((prev) => [
        ...prev,
        {
          round: prev.length,
          humanAction,
          botAction,
          payoffHuman,
          payoffBot,
        },
      ]);
    },
    [rounds, botScore, humanScore, payoffs, noise],
  );

  const pickRandomOpponent = () => {
    const picked = strategies[Math.floor(Math.random() * strategies.length)]!;
    setBotId(picked.id);
    setMysteryMode(true);
    setRevealed(false);
  };

  const botMeta = getStrategy(botId).metadata;
  const botText = getLocalizedStrategyText(botMeta, locale);
  const lastRound = rounds[rounds.length - 1];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <section className="panel">
        <div className="panel-header">
          <h3 className="panel-title">{t.humanTitle}</h3>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-sm" onClick={pickRandomOpponent}>
              {t.mysteryMode}
            </button>
            <button type="button" className="btn btn-sm" onClick={() => resetMatch(botId)}>
              <RotateCcw size={14} />
              {t.resetMatch}
            </button>
          </div>
        </div>

        <div className="grid-2" style={{ alignItems: 'center' }}>
          <div className="field">
            <label className="field-label" htmlFor="human-bot-select">
              {t.playerB}
            </label>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              {!mysteryMode || revealed ? (
                <select
                  id="human-bot-select"
                  value={botId}
                  onChange={(e) => {
                    setMysteryMode(false);
                    setBotId(e.target.value);
                  }}
                >
                  {strategies.map((s) => (
                    <option key={s.id} value={s.id}>
                      {getLocalizedStrategyText(s, locale).name} ({s.shortName})
                    </option>
                  ))}
                </select>
              ) : (
                <div
                  style={{
                    flex: 1,
                    padding: '0.5rem 0.75rem',
                    borderRadius: 'var(--radius-sm)',
                    background: 'var(--bg-input)',
                    border: '1px solid var(--border)',
                    color: 'var(--text-muted)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                  }}
                >
                  <EyeOff size={15} />
                  <span>{t.mysteryPlaceholder}</span>
                </div>
              )}

              {mysteryMode && (
                <button type="button" className="btn btn-sm" onClick={() => setRevealed((r) => !r)}>
                  <Eye size={14} />
                  {t.revealIdentity}
                </button>
              )}
            </div>
            {(!mysteryMode || revealed) && (
              <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                {botText.summary}
              </span>
            )}
          </div>

          <div className="payoff-matrix-grid">
            <div />
            <div style={{ textAlign: 'center', color: 'var(--coop)', fontWeight: 700 }}>Bot: C</div>
            <div style={{ textAlign: 'center', color: 'var(--defect)', fontWeight: 700 }}>
              Bot: D
            </div>

            <div style={{ color: 'var(--coop)', fontWeight: 700 }}>{t.youLabel}: C</div>
            <div
              className={`matrix-box tabular ${
                lastRound?.humanAction === 'C' && lastRound.botAction === 'C'
                  ? 'active-outcome'
                  : ''
              }`}
            >
              +{payoffs.reward} / +{payoffs.reward}
            </div>
            <div
              className={`matrix-box tabular ${
                lastRound?.humanAction === 'C' && lastRound.botAction === 'D'
                  ? 'active-outcome'
                  : ''
              }`}
            >
              +{payoffs.sucker} / +{payoffs.temptation}
            </div>

            <div style={{ color: 'var(--defect)', fontWeight: 700 }}>{t.youLabel}: D</div>
            <div
              className={`matrix-box tabular ${
                lastRound?.humanAction === 'D' && lastRound.botAction === 'C'
                  ? 'active-outcome'
                  : ''
              }`}
            >
              +{payoffs.temptation} / +{payoffs.sucker}
            </div>
            <div
              className={`matrix-box tabular ${
                lastRound?.humanAction === 'D' && lastRound.botAction === 'D'
                  ? 'active-outcome'
                  : ''
              }`}
            >
              +{payoffs.punishment} / +{payoffs.punishment}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '0.85rem', marginTop: '1.1rem' }}>
          <button
            type="button"
            className="btn btn-coop"
            style={{ flex: 1, padding: '0.85rem' }}
            onClick={() => playRound('C')}
          >
            <Handshake size={18} />
            {t.cooperate}
          </button>
          <button
            type="button"
            className="btn btn-defect"
            style={{ flex: 1, padding: '0.85rem' }}
            onClick={() => playRound('D')}
          >
            <Swords size={18} />
            {t.defect}
          </button>
        </div>
      </section>

      <div className="grid-4">
        <div className="kpi-card">
          <div className="kpi-label">{t.yourScore}</div>
          <div className="kpi-value tabular" style={{ color: '#38bdf8' }}>
            {humanScore}
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">{t.botScore}</div>
          <div className="kpi-value tabular" style={{ color: '#a78bfa' }}>
            {botScore}
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">{t.rounds}</div>
          <div className="kpi-value tabular">{rounds.length}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">{t.coopRate}</div>
          <div className="kpi-value tabular">
            {rounds.length > 0
              ? `${((rounds.filter((r) => r.humanAction === 'C').length / rounds.length) * 100).toFixed(0)}%`
              : '—'}
          </div>
        </div>
      </div>

      {rounds.length > 0 && (
        <section className="panel">
          <h3 className="panel-title" style={{ marginBottom: '0.75rem' }}>
            {t.moveTimeline}
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
              <span
                style={{ minWidth: 46, fontSize: '0.75rem', fontWeight: 700, color: '#38bdf8' }}
              >
                {t.youUpper}
              </span>
              <div className="timeline-strip">
                {rounds.map((r) => (
                  <div
                    key={r.round}
                    className={`move-cell ${r.humanAction === 'C' ? 'c' : 'd'}`}
                    title={`R${r.round + 1}: +${r.payoffHuman}`}
                  >
                    {r.humanAction}
                  </div>
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
              <span
                style={{ minWidth: 46, fontSize: '0.75rem', fontWeight: 700, color: '#a78bfa' }}
              >
                BOT
              </span>
              <div className="timeline-strip">
                {rounds.map((r) => (
                  <div
                    key={r.round}
                    className={`move-cell ${r.botAction === 'C' ? 'c' : 'd'}`}
                    title={`R${r.round + 1}: +${r.payoffBot}`}
                  >
                    {r.botAction}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
