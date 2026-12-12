import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../src/App';
import type { StrategyMetadata } from '../../src/types/simulation';
import { getLocalizedStrategyText } from '../../src/ui/i18n';

const MOCK_STRATEGIES: StrategyMetadata[] = [
  {
    id: 'tit-for-tat',
    name: 'Tit-for-Tat',
    shortName: 'TFT',
    category: 'retaliatory',
    nice: true,
    forgiving: true,
    stochastic: false,
    author: 'Anatol Rapoport (1980)',
    summary:
      'Winner of both Axelrod tournaments. Starts friendly and mirrors the opponent’s previous move.',
    rule: 'Round 0: C. Afterward, play opponent’s move from round t-1.',
  },
  {
    id: 'detective',
    name: 'Detective (Prober)',
    shortName: 'DET',
    category: 'adaptive',
    nice: false,
    forgiving: true,
    stochastic: false,
    author: 'Nicky Case / Axelrod Probers',
    summary:
      'Probes with [C, D, C, C] to test whether the opponent retaliates. Exploits pushovers; respects retaliators with TFT.',
    rule: 'Play C, D, C, C. If opponent never defected in rounds 0..3, play ALLD; otherwise play TFT.',
  },
  {
    id: 'always-cooperate',
    name: 'Always Cooperate',
    shortName: 'ALLC',
    category: 'cooperative',
    nice: true,
    forgiving: true,
    stochastic: false,
    author: 'Baseline',
    summary: 'Unconditionally cooperates in every round regardless of opponent behavior.',
    rule: 'Always play C.',
  },
  {
    id: 'always-defect',
    name: 'Always Defect',
    shortName: 'ALLD',
    category: 'defective',
    nice: false,
    forgiving: false,
    stochastic: false,
    author: 'Baseline',
    summary: 'Unconditionally defects in every round, seeking maximum exploitation.',
    rule: 'Always play D.',
  },
];

describe('App UI integration with FastAPI client', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.endsWith('/api/health')) {
          return new Response(
            JSON.stringify({ status: 'ok', workersAvailable: 4, strategiesCount: 15 }),
            { status: 200 },
          );
        }
        if (url.endsWith('/api/strategies')) {
          return new Response(JSON.stringify(MOCK_STRATEGIES), { status: 200 });
        }
        if (url.endsWith('/api/match')) {
          return new Response(
            JSON.stringify({
              strategyAId: 'tit-for-tat',
              strategyBId: 'detective',
              seed: 2026,
              rounds: [
                {
                  round: 0,
                  intendedA: 'C',
                  intendedB: 'C',
                  actionA: 'C',
                  actionB: 'C',
                  flippedA: false,
                  flippedB: false,
                  payoffA: 3,
                  payoffB: 3,
                  cumulativeA: 3,
                  cumulativeB: 3,
                },
              ],
              summary: {
                roundsPlayed: 1,
                totalScoreA: 3,
                totalScoreB: 3,
                meanScoreA: 3,
                meanScoreB: 3,
                cooperationRateA: 1,
                cooperationRateB: 1,
                mutualCooperationCount: 1,
                mutualDefectionCount: 0,
                exploitationACount: 0,
                exploitationBCount: 0,
                noiseFlipsCount: 0,
                winner: 'tie',
              },
            }),
            { status: 200 },
          );
        }
        if (url.endsWith('/api/human/step')) {
          return new Response(
            JSON.stringify({
              round: 0,
              intendedHuman: 'C',
              intendedBot: 'C',
              humanAction: 'C',
              botAction: 'C',
              flippedHuman: false,
              flippedBot: false,
              payoffHuman: 3,
              payoffBot: 3,
            }),
            { status: 200 },
          );
        }
        return new Response('Not found', { status: 404 });
      }),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('loads FastAPI strategies and renders 1v1 Duel by default', async () => {
    render(<App />);
    expect(screen.getByText("Prisoner's Dilemma Lab")).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByLabelText('Player A Strategy')).toHaveValue('tit-for-tat');
      expect(screen.getByText(/Round-by-Round Move Timeline/i)).toBeInTheDocument();
    });
    expect(screen.getByLabelText('Player B Strategy')).toHaveValue('detective');

    fireEvent.change(screen.getByLabelText('Player B Strategy'), {
      target: { value: 'always-defect' },
    });
    await waitFor(() => {
      expect(screen.getByLabelText('Player B Strategy')).toHaveValue('always-defect');
    });
  });

  it('switches tabs across Tournament, Evolution, Play vs Bot, and Strategies', async () => {
    render(<App />);
    await waitFor(() => {
      expect(screen.getByLabelText('Player A Strategy')).toHaveValue('tit-for-tat');
    });

    fireEvent.click(screen.getByRole('button', { name: /Round-Robin Tournament/i }));
    expect(screen.getByRole('button', { name: /Run Parallel Tournament/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Evolutionary Dynamics/i }));
    expect(screen.getByRole('button', { name: /Simulate Evolution/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Play vs Bot/i }));
    fireEvent.click(screen.getByRole('button', { name: /Cooperate \(C\)/i }));
    await waitFor(() => {
      expect(screen.getByText('YOU')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Strategies/i }));
    expect(screen.getByText(/Always Cooperate/i)).toBeInTheDocument();
  });

  it('toggles between English and Spanish UI labels including strategy descriptions', async () => {
    render(<App />);
    await waitFor(() => {
      expect(screen.getByLabelText('Player A Strategy')).toHaveValue('tit-for-tat');
    });

    fireEvent.click(screen.getByRole('button', { name: /Toggle language/i }));
    expect(screen.getByText('Laboratorio del Dilema del Prisionero')).toBeInTheDocument();
    expect(screen.getByText(/Ganadora de los dos torneos de Axelrod/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Estrategias/i }));
    expect(screen.getByText(/Siempre Cooperar/i)).toBeInTheDocument();
    expect(screen.getAllByText(/No amable/i).length).toBeGreaterThan(0);

    for (const meta of MOCK_STRATEGIES) {
      const es = getLocalizedStrategyText(meta, 'es');
      expect(es.summary).not.toBe(meta.summary);
      expect(es.rule).not.toBe(meta.rule);
    }
  });
});
