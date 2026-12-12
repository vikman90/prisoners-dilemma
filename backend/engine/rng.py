from __future__ import annotations

from collections.abc import Callable

MASK32 = 0xFFFFFFFF


def _imul32(a: int, b: int) -> int:
    """Emulates 32-bit signed/unsigned integer multiplication overflow like Math.imul."""
    return ((a & MASK32) * (b & MASK32)) & MASK32


def create_seeded_rng(seed: int) -> Callable[[], float]:
    """Mulberry32 deterministic 32-bit PRNG returning values in [0, 1)."""
    state = seed & MASK32

    def next_float() -> float:
        nonlocal state
        state = (state + 0x6D2B79F5) & MASK32
        t = _imul32(state ^ (state >> 15), 1 | state)
        t = (t + _imul32(t ^ (t >> 7), 61 | t)) ^ t
        t &= MASK32
        return ((t ^ (t >> 14)) & MASK32) / 4294967296.0

    return next_float


def derive_seed(base_seed: int, *parts: int) -> int:
    """Order-independent sub-seed derivation identical to the TypeScript engine."""
    h = (base_seed ^ 0x9E3779B9) & MASK32
    for part in parts:
        h = _imul32(h ^ (part & MASK32), 0x85EBCA6B)
        h = ((h << 13) | (h >> 19)) & MASK32
        h = (_imul32(h, 0xC2B2AE35) + 0x27D4EB2F) & MASK32
    return h & MASK32
