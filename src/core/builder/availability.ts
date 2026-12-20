/**
 * Where the relics of a build can be found in the pool: which saves have each one and how many
 * copies, against how many the build needs (a build can't use the same relic twice, so two
 * identical relics in one build need two copies). Matched like Relics Diff (`matchKey`).
 */
import { matchKey, type RelicSpec } from '../builds/builds.ts';
import type { Pool } from './pool.ts';

export interface SourceCount {
  /** Pool source id (the save it came from). */
  source: string;
  count: number;
}

/** Copies per save of each relic in the pool, by `matchKey`, saves in pool order. */
export type PoolIndex = Map<string, SourceCount[]>;

export function indexPool(pool: Pool): PoolIndex {
  const index: PoolIndex = new Map();
  for (const relic of pool.relics) {
    const key = matchKey(relic.spec);
    let sources = index.get(key);
    if (!sources) {
      sources = [];
      index.set(key, sources);
    }
    const last = sources.find((s) => s.source === relic.source);
    if (last) last.count++;
    else sources.push({ source: relic.source, count: 1 });
  }
  return index;
}

export interface RelicAvailability {
  /** Saves that have the relic, with their copies (pool order). Empty: no loaded save has it. */
  sources: SourceCount[];
  /** Copies in the whole pool. */
  have: number;
  /** Copies this build needs (how many of its slots hold this relic). */
  need: number;
}

/** Availability of each slot's relic (null for empty slots). */
export function buildAvailability(
  relics: (RelicSpec | null)[],
  index: PoolIndex,
): (RelicAvailability | null)[] {
  const keys = relics.map((r) => (r ? matchKey(r) : null));
  return keys.map((key) => {
    if (key === null) return null;
    const sources = index.get(key) ?? [];
    return {
      sources,
      have: sources.reduce((sum, s) => sum + s.count, 0),
      need: keys.filter((k) => k === key).length,
    };
  });
}
