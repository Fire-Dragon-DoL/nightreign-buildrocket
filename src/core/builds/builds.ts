import { catalog } from '../catalog/catalog.ts';
import type { CharacterSlot, Relic, SaveFile } from '../save/types.ts';

/**
 * A relic described by what it IS, not by where it lives. Handles are only
 * meaningful inside one save; a spec can be looked for in any save, which is
 * what comparing two saves needs.
 */
export interface RelicSpec {
  itemId: number;
  effects: Relic['effects'];
  curses: Relic['curses'];
}

export interface Build {
  /** Character slot the build came from. */
  character: string;
  heroId: number;
  name: string;
  vesselId: number;
  /** Slots 0-2 normal relics, 3-5 deep relics; null = empty slot. */
  relics: (RelicSpec | null)[];
}

export const toSpec = (relic: Relic): RelicSpec => ({
  itemId: relic.itemId,
  effects: [...relic.effects],
  curses: [...relic.curses],
});

/** Stable string key for a spec: two relics with the same key are interchangeable. */
export const specKey = (spec: RelicSpec): string =>
  `${spec.itemId}|${spec.effects.map((e) => e ?? '-').join(',')}|${spec.curses
    .map((c) => c ?? '-')
    .join(',')}`;

/**
 * Key for relics that are the same in play: same color, same kind (normal / deep), same effects
 * with the same curses, whatever the relic's name and icon. Effect order doesn't matter and alias
 * ids count as the effect they copy. Relics missing from the catalog fall back to their item id.
 */
export function matchKey(spec: RelicSpec): string {
  const c = catalog();
  const info = c.relic(spec.itemId);
  const kind = info ? `${info.deep ? 'deep' : 'normal'}:${info.color}` : `item:${spec.itemId}`;
  const id = (x: number | null | undefined) => (x == null ? '-' : String(c.canonicalEffect(x)));
  const pairs = spec.effects
    .map((e, i) => (e == null && spec.curses[i] == null ? null : `${id(e)}/${id(spec.curses[i])}`))
    .filter((p): p is string => p !== null)
    .sort();
  return `${kind}|${pairs.join(',')}`;
}

/** The nightfarers that have builds, with how many each, in game order (Wylder first). */
export function buildHeroes(builds: Build[]): { heroId: number; count: number }[] {
  const counts = new Map<number, number>();
  for (const b of builds) counts.set(b.heroId, (counts.get(b.heroId) ?? 0) + 1);
  return [...counts]
    .map(([heroId, count]) => ({ heroId, count }))
    .sort((a, b) => a.heroId - b.heroId);
}

export function extractCharacterBuilds(character: CharacterSlot): Build[] {
  const byHandle = new Map(character.relics.map((r) => [r.handle, r]));
  return [...character.presets]
    .sort((a, b) => a.heroId - b.heroId || a.recency - b.recency)
    .map((preset) => ({
      character: character.name,
      heroId: preset.heroId,
      name: preset.name,
      vesselId: preset.vesselId,
      relics: preset.relics.map((handle) => {
        if (handle === null) return null;
        const relic = byHandle.get(handle);
        return relic ? toSpec(relic) : null;
      }),
    }));
}

export function extractBuilds(save: SaveFile): Build[] {
  return save.characters.flatMap(extractCharacterBuilds);
}
