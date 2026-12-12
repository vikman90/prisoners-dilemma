# Game Theory Background: The Iterated Prisoner's Dilemma

## 1. The One-Shot Dilemma

Two players simultaneously choose between **Cooperate (`C`)** and **Defect (`D`)**. Payoffs are defined by four parameters satisfying:

$$T > R > P > S$$

| Player A \ Player B | Cooperate (`C`) | Defect (`D`) |
| ------------------- | --------------- | ------------ |
| **Cooperate (`C`)** | $(R, R)$        | $(S, T)$     |
| **Defect (`D`)**    | $(T, S)$        | $(P, P)$     |

In the classic Axelrod formulation: $T = 5$, $R = 3$, $P = 1$, $S = 0$.

Because $T > R$ and $P > S$, **Defection strictly dominates Cooperation** in a single round. Both rational players defect, landing at the unique Nash equilibrium $(D, D)$ with payoff $(1, 1)$, which is Pareto-inferior to mutual cooperation $(3, 3)$.

## 2. Iteration & The Shadow of the Future

When the game is repeated, an additional condition ensures mutual cooperation outperforms alternating exploitation:

$$2R > T + S$$

If the match has a known fixed length $N$, backward induction theoretically collapses cooperation from round $N$ back to round $1$. In practice, bounded rationality or an uncertain horizon—modeled via a continuation probability $w \in (0, 1)$—creates a **shadow of the future** where conditional cooperation becomes sustainable.

## 3. Trembling-Hand Noise

Real-world interactions suffer from miscommunication or execution errors. With noise $\epsilon > 0$, each intended move flips (`C` $\leftrightarrow$ `D`) independently with probability $\epsilon$.

- Rigid strategies like **Grim Trigger** suffer permanent collapse from a single accidental defection.
- **Tit-for-Tat** enters echo cycles (`CD` / `DC`) after one error.
- **Generous Tit-for-Tat**, **Tit-for-Two-Tats**, and **Pavlov (WSLS)** recover from isolated noise.

## 4. Evolutionary Replicator Dynamics

Given population shares $x_i(t)$ and pairwise expected score matrix $M_{ij}$, strategy $i$'s fitness is:

$$f_i(t) = \sum_j x_j(t) M_{ij}$$

And the population mean payoff is $\bar{f}(t) = \sum_i x_i(t) f_i(t)$. The simulator updates shares via discrete exponential replicator selection with intensity $\beta$ and optional uniform mutation $\mu$:

$$x_i'(t) \propto x_i(t) \exp\big(\beta (f_i(t) - \bar{f}(t))\big), \quad x_i(t+1) = (1 - \mu) x_i'(t) + \frac{\mu}{n}$$
