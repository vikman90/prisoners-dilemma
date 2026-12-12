import { useState } from 'react';
import { BookOpen, Dna, Gamepad2, Grid3x3, Scale, Swords } from 'lucide-react';
import { DEFAULT_PAYOFFS, type HorizonConfig, type PayoffMatrix } from './engine';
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

  const [payoffs, setPayoffs] = useState<PayoffMatrix>({ ...DEFAULT_PAYOFFS });
  const [horizon, setHorizon] = useState<HorizonConfig>({ type: 'fixed', rounds: 100 });
  const [noise, setNoise] = useState(0);
  const [seed, setSeed] = useState(2026);

  const [duelA, setDuelA] = useState('tit-for-tat');
  const [duelB, setDuelB] = useState('detective');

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
            payoffs={payoffs}
            horizon={horizon}
            noise={noise}
            seed={seed}
          />
        )}

        {activeTab === 'human' && (
          <HumanArenaView locale={locale} payoffs={payoffs} noise={noise} seed={seed} />
        )}

        {activeTab === 'catalog' && (
          <StrategiesView
            locale={locale}
            onSendToDuel={(id) => {
              setDuelA(id);
              setActiveTab('duel');
            }}
          />
        )}
      </main>

      <footer className="app-footer">
        MIT License · Prisoner&apos;s Dilemma Lab · Seeded deterministic engine &amp; parallel Web
        Workers
      </footer>
    </div>
  );
}

export default App;
