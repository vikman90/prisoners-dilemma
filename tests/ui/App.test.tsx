import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from '../../src/App';
import { listStrategyMetadata } from '../../src/engine';
import { getLocalizedStrategyText } from '../../src/ui/i18n';

describe('App UI integration', () => {
  it('renders 1v1 Duel by default and allows comparing two distinct strategies', () => {
    render(<App />);
    expect(screen.getByText("Prisoner's Dilemma Lab")).toBeInTheDocument();
    expect(screen.getByLabelText('Player A Strategy')).toHaveValue('tit-for-tat');
    expect(screen.getByLabelText('Player B Strategy')).toHaveValue('detective');

    fireEvent.change(screen.getByLabelText('Player B Strategy'), {
      target: { value: 'always-defect' },
    });
    expect(screen.getByLabelText('Player B Strategy')).toHaveValue('always-defect');
  });

  it('switches tabs across Tournament, Evolution, Play vs Bot, and Strategies', () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /Round-Robin Tournament/i }));
    expect(screen.getByRole('button', { name: /Run Parallel Tournament/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Evolutionary Dynamics/i }));
    expect(screen.getByRole('button', { name: /Simulate Evolution/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Play vs Bot/i }));
    fireEvent.click(screen.getByRole('button', { name: /Cooperate \(C\)/i }));
    expect(screen.getByText('YOU')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Strategies/i }));
    expect(screen.getByText(/ZD Extort-2/i)).toBeInTheDocument();
  });

  it('toggles between English and Spanish UI labels including strategy catalog', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Toggle language/i }));
    expect(screen.getByText('Laboratorio del Dilema del Prisionero')).toBeInTheDocument();
    expect(screen.getByText(/Ganadora de los dos torneos de Axelrod/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Estrategias/i }));
    expect(screen.getByText(/Siempre Cooperar/i)).toBeInTheDocument();
    expect(screen.getAllByText(/No amable/i).length).toBeGreaterThan(0);

    for (const meta of listStrategyMetadata()) {
      const es = getLocalizedStrategyText(meta, 'es');
      expect(es.summary, `Missing ES summary for ${meta.id}`).not.toBe(meta.summary);
      expect(es.rule, `Missing ES rule for ${meta.id}`).not.toBe(meta.rule);
    }
  });
});
