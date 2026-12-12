# Strategy Catalog Reference

Every strategy implements `StrategyDefinition` in `backend/engine/strategies/` and receives a `StrategyContext` on each round containing its own history, the opponent's actual observed history, scores, payoff matrix, and a seeded PRNG stream.

## Axelrod & Reciprocal Strategies

- **Tit-for-Tat (`tit-for-tat`)**: Starts with `C`, then copies the opponent's previous move. Nice, retaliatory, and forgiving, though vulnerable to noise echo loops.
- **Suspicious Tit-for-Tat (`suspicious-tit-for-tat`)**: Starts with `D`, then copies the opponent's previous move. Often locks into alternating or mutual defection with TFT.
- **Tit-for-Two-Tats (`tit-for-two-tats`)**: Cooperates unless the opponent defected in **both** of the last two rounds. Robust to isolated noise, exploitable by alternating defectors.
- **Generous Tit-for-Tat (`generous-tit-for-tat`)**: Mirrors TFT, but forgives an opponent's defection with probability $0.15$ to break noise-induced retaliation cycles.
- **Grim Trigger (`grim-trigger`)**: Cooperates until the opponent defects once, then defects permanently. Strong deterrent against opportunists, unforgiving under noise.
- **Joss (`joss`)**: Plays TFT except it sneaks in an unprovoked defection with probability $0.10$.

## Adaptive & Modern Strategies

- **Pavlov / Win-Stay, Lose-Shift (`pavlov`)**: Repeats its previous move if its payoff was $\ge R$ (`CC` or `DC`), and switches if its payoff was $< R$ (`CD` or `DD`). Recovers from mutual defection against itself under noise, but gets exploited by `ALLD`.
- **Gradual (`gradual`)**: On the opponent's $k$-th defection (when not already punishing), defects $k$ consecutive times followed by two calming cooperations.
- **Detective / Prober (`detective`)**: Opens with `[C, D, C, C]`. If the opponent never retaliates, switches to `ALLD`; otherwise plays `TFT`.
- **ZD Extort-2 (`extort-2`)**: Press & Dyson (2012) Zero-Determinant memory-1 strategy with transition probabilities $P(C|CC)=8/9$, $P(C|CD)=1/2$, $P(C|DC)=1/3$, $P(C|DD)=0$. Enforces $S_A - P = 2(S_B - P)$ under standard payoffs.
- **Adaptive (`adaptive`)**: Plays 6 cooperations then 5 defections to measure mean payoff per action, then greedily selects whichever action yielded a higher running average.

## Baselines

- **Always Cooperate (`always-cooperate`)**: Plays `C` unconditionally.
- **Always Defect (`always-defect`)**: Plays `D` unconditionally.
- **Random (`random`)**: Plays `C` with probability $0.5$.
- **Alternator (`alternator`)**: Alternates `C`, `D`, `C`, `D`, ...
