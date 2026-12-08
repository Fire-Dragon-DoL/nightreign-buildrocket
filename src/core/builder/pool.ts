/**
 * The Builder's relic pool: the relics of several saves together. A save marked "exclude identical
 * relics" is treated as derived from the ones above it: relics the pool already has are skipped,
 * copy for copy, exactly like Relics Diff matches them (`matchKey`: same color, kind, effects and
 * curses, whatever the name or icon).
 */
import type { RelicSpec } from '../builds/builds.ts';
import { catalog, type RelicColor } from '../catalog/catalog.ts';
import { beyondOwned, countSpecs } from '../compare/missing.ts';

export interface PoolSource {
  /** Stable id of the source (e.g. the loaded file), used in relic ids. */
  id: string;
  relics: RelicSpec[];
  /** Favorite star per relic; null when unknown. */
  favorites: boolean[] | null;
  /** Skip relics the sources above already put in the pool. */
  excludeIdentical: boolean;
}

export interface PoolRelic {
  /** `<source id>:<index in that source>`: stays the same while the source is in the pool. */
  id: string;
  source: string;
  spec: RelicSpec;
  favorite: boolean;
  deep: boolean;
  color: RelicColor | undefined;
}

export interface Pool {
  relics: PoolRelic[];
  /** Per source id: relics added and skipped as identical. */
  counts: Record<string, { added: number; skipped: number }>;
}

/** Combine sources top to bottom. */
export function buildPool(sources: PoolSource[]): Pool {
  const relics: PoolRelic[] = [];
  const counts: Pool['counts'] = {};
  const c = catalog();
  for (const source of sources) {
    const kept = source.excludeIdentical
      ? beyondOwned(source.relics, countSpecs(relics.map((r) => r.spec)))
      : source.relics.map((_, i) => i);
    for (const i of kept) {
      const spec = source.relics[i] as RelicSpec;
      const info = c.relic(spec.itemId);
      relics.push({
        id: `${source.id}:${i}`,
        source: source.id,
        spec,
        favorite: source.favorites?.[i] ?? false,
        deep: info?.deep ?? false,
        color: info?.color,
      });
    }
    counts[source.id] = { added: kept.length, skipped: source.relics.length - kept.length };
  }
  return { relics, counts };
}
