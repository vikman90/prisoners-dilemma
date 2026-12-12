from __future__ import annotations

from ..types import StrategyDefinition, StrategyMetadata
from .adaptive import ADAPTIVE_STRATEGIES
from .axelrod import AXELROD_STRATEGIES
from .basic import BASIC_STRATEGIES

STRATEGY_CATALOG: tuple[StrategyDefinition, ...] = tuple(
    AXELROD_STRATEGIES + ADAPTIVE_STRATEGIES + BASIC_STRATEGIES
)

_STRATEGY_MAP: dict[str, StrategyDefinition] = {
    defn.metadata.id: defn for defn in STRATEGY_CATALOG
}


def get_strategy(strategy_id: str) -> StrategyDefinition:
    """Returns a strategy definition by ID or raises ValueError if unknown."""
    defn = _STRATEGY_MAP.get(strategy_id)
    if defn is None:
        raise ValueError(f'Unknown strategy ID: "{strategy_id}"')
    return defn


def list_strategy_metadata() -> list[StrategyMetadata]:
    """Returns metadata for all built-in strategies."""
    return [defn.metadata for defn in STRATEGY_CATALOG]


def has_strategy(strategy_id: str) -> bool:
    """Returns True if a strategy ID exists in the catalog."""
    return strategy_id in _STRATEGY_MAP
