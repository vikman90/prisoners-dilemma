import type { StrategyDefinition, StrategyMetadata } from '../types';
import { ADAPTIVE_STRATEGIES } from './adaptive';
import { AXELROD_STRATEGIES } from './axelrod';
import { BASIC_STRATEGIES } from './basic';

export const STRATEGY_CATALOG: readonly StrategyDefinition[] = [
  ...AXELROD_STRATEGIES,
  ...ADAPTIVE_STRATEGIES,
  ...BASIC_STRATEGIES,
];

const STRATEGY_MAP = new Map<string, StrategyDefinition>(
  STRATEGY_CATALOG.map((def) => [def.metadata.id, def]),
);

/** Returns a strategy definition by ID or throws if unknown. */
export function getStrategy(id: string): StrategyDefinition {
  const def = STRATEGY_MAP.get(id);
  if (!def) {
    throw new Error(`Unknown strategy ID: "${id}"`);
  }
  return def;
}

/** Returns metadata for all built-in strategies. */
export function listStrategyMetadata(): StrategyMetadata[] {
  return STRATEGY_CATALOG.map((def) => def.metadata);
}

/** Returns true if a strategy ID exists in the catalog. */
export function hasStrategy(id: string): boolean {
  return STRATEGY_MAP.has(id);
}
