import { useEffect, useState } from 'react';
import { BookOpen, Cpu, Dna, Gamepad2, Grid3x3, Scale, Swords } from 'lucide-react';
import { fetchHealth, fetchStrategies } from './api/client';
import {
  DEFAULT_PAYOFFS,
  type HorizonConfig,
  type PayoffMatrix,
  type StrategyMetadata,
} from './types/simulation';
import { DuelView } from './ui/components/DuelView';
import { EvolutionView } from './ui/components/EvolutionView';
import { HumanArenaView } from './ui/components/HumanArenaView';
import { PayoffConfigurator } from './ui/components/PayoffConfigurator';
import { StrategiesView } from './ui/components/StrategiesView';
import { TournamentView } from './ui/components/TournamentView';
import { TRANSLATIONS, type Locale } from './ui/i18n';

type ActiveTab = 'duel' | 'tournament' | 'evolution' | 'human' | 'catalog';

export function App() {
  const [locale, setLocale] = useState<Locale>('en');
  const [activeTab, setActiveTab] = useState<ActiveTab>('duel');

  const [strategies, setStrategies] = useState<StrategyMetadata[]>([]);
  const [workersAvailable, setWorkersAvailable] = useState<number>(4);
  const [apiError, setApiError] = useState<string | null>(null);

  const [payoffs, setPayoffs] = useState<PayoffMatrix>({ ...DEFAULT_PAYOFFS });
  const [horizon, setHorizon] = useState<HorizonConfig>({ type: 'fixed', rounds: 100 });
  const [noise, setNoise] = useState(0);
  const [seed, setSeed] = useState(2026);

  const [duelA, setDuelA] = useState('tit-for-tat');
  const [duelB, setDuelB] = useState('detective');

  useEffect(() => {
    Promise.all([fetchHealth(), fetchStrategies()])
      .then(([health, catalog]) => {
        setWorkersAvailable(health.workersAvailable);
        setStrategies(catalog);
        setApiError(null);
      })
      .catch((err) => {
        setApiError(err instanceof Error ? err.message : 'Unable to reach FastAPI backend');
      });
  }, []);

  const t = TRANSLATIONS[locale];

  const handleInspectPair = (a: string, b: string) => {
    setDuelA(a);
    setDuelB(b);
    setActiveTab('duel');
  };

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="header-inner">
          <div className="brand">
            <div className="brand-icon">
              <Scale size={20} />
            </div>
            <div>
              <div className="brand-title">{t.appTitle}</div>
              <div className="brand-sub">{t.appSubtitle}</div>
            </div>
          </div>

          <nav className="nav-tabs" aria-label="Simulation modes">
            <button
              type="button"
              className={`nav-tab ${activeTab === 'duel' ? 'active' : ''}`}
              onClick={() => setActiveTab('duel')}
            >
              <Swords size={15} />
              {t.tabDuel}
            </button>
            <button
              type="button"
              className={`nav-tab ${activeTab === 'tournament' ? 'active' : ''}`}
              onClick={() => setActiveTab('tournament')}
            >
              <Grid3x3 size={15} />
              {t.tabTournament}
            </button>
            <button
              type="button"
              className={`nav-tab ${activeTab === 'evolution' ? 'active' : ''}`}
              onClick={() => setActiveTab('evolution')}
            >
              <Dna size={15} />
              {t.tabEvolution}
            </button>
            <button
              type="button"
              className={`nav-tab ${activeTab === 'human' ? 'active' : ''}`}
              onClick={() => setActiveTab('human')}
            >
              <Gamepad2 size={15} />
              {t.tabHuman}
            </button>
            <button
              type="button"
              className={`nav-tab ${activeTab === 'catalog' ? 'active' : ''}`}
              onClick={() => setActiveTab('catalog')}
            >
              <BookOpen size={15} />
              {t.tabCatalog}
            </button>
          </nav>

          <div className="header-actions">
            <span className="badge badge-accent tabular" title="Python ProcessPoolExecutor cores">
              <Cpu size={12} />
              FastAPI · {workersAvailable}
            </span>
            <button
              type="button"
              className="lang-toggle"
              onClick={() => setLocale((l) => (l === 'en' ? 'es' : 'en'))}
              aria-label="Toggle language"
            >
              {locale === 'en' ? 'ES' : 'EN'}
            </button>
          </div>
        </div>
      </header>

      <main className="main-content">
        {apiError && (
          <div className="alert alert-error">
            FastAPI backend unreachable ({apiError}). Start it with:{' '}
            <code>.venv/bin/uvicorn backend.api.main:app --reload</code>
          </div>
        )}

        {activeTab !== 'catalog' && (
          <PayoffConfigurator
            locale={locale}
            payoffs={payoffs}
            onPayoffsChange={setPayoffs}
            horizon={horizon}
            onHorizonChange={setHorizon}
            noise={noise}
            onNoiseChange={setNoise}
            seed={seed}
            onSeedChange={setSeed}
          />
        )}

        {activeTab === 'duel' && (
          <DuelView
            locale={locale}
            strategies={strategies}
            strategyAId={duelA}
            strategyBId={duelB}
            onStrategyAChange={setDuelA}
            onStrategyBChange={setDuelB}
            payoffs={payoffs}
            horizon={horizon}
            noise={noise}
            seed={seed}
          />
        )}

        {activeTab === 'tournament' && (
          <TournamentView
            locale={locale}
            strategies={strategies}
            workersAvailable={workersAvailable}
            payoffs={payoffs}
            horizon={horizon}
            noise={noise}
            seed={seed}
            onInspectPair={handleInspectPair}
          />
        )}

        {activeTab === 'evolution' && (
          <EvolutionView
            locale={locale}
            strategies={strategies}
            workersAvailable={workersAvailable}
            payoffs={payoffs}
            horizon={horizon}
            noise={noise}
            seed={seed}
          />
        )}

        {activeTab === 'human' && (
          <HumanArenaView
            locale={locale}
            strategies={strategies}
            payoffs={payoffs}
            noise={noise}
            seed={seed}
          />
        )}

        {activeTab === 'catalog' && (
          <StrategiesView
            locale={locale}
            strategies={strategies}
            onSendToDuel={(id) => {
              setDuelA(id);
              setActiveTab('duel');
            }}
          />
        )}
      </main>

      <footer className="app-footer">{t.footerText}</footer>
    </div>
  );
}

export default App;
