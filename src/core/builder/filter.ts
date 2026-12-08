/**
 * Finding relics in the Builder pool: up to 3 effect groups that must all match (AND), each a list
 * of effects any of which will do (OR); a free-text search; favorites only; and the kind / color a
 * chalice slot takes.
 */
import { catalog, effectName, RelicColor, relicName } from '../catalog/catalog.ts';
import type { EffectIndex } from '../sell/effects.ts';
import type { PoolRelic } from './pool.ts';

/** Most effect groups (AND) a search can have. */
export const MAX_GROUPS = 3;

/** One effect to look for: that level or higher of its family, or only that level (`exact`). */
export interface EffectTerm {
  id: number;
  exact?: boolean;
}

export interface RelicSearch {
  /** All groups must match; within a group, any term. Empty groups are ignored. */
  groups: EffectTerm[][];
  /** Every word must appear in the relic's name, effects or curses (any case). */
  text: string;
  favoritesOnly: boolean;
}

export const emptySearch = (): RelicSearch => ({ groups: [[]], text: '', favoritesOnly: false });

/** What a chalice slot takes. */
export interface SlotNeed {
  deep: boolean;
  /** `RelicColor.Any` takes every color. */
  color: RelicColor;
}

/** Can this relic go in that slot (normal / deep and color)? Relics of no color fit anywhere. */
export const fitsSlot = (relic: Pick<PoolRelic, 'deep' | 'color'>, slot: SlotNeed): boolean =>
  relic.deep === slot.deep &&
  (slot.color === RelicColor.Any ||
    relic.color === undefined ||
    relic.color === RelicColor.Any ||
    relic.color === slot.color);

/** Does one of the relic's effects satisfy the term? Alias ids count as the effect they copy. */
export function termMatches(term: EffectTerm, effect: number, index: EffectIndex): boolean {
  const c = catalog();
  const id = c.canonicalEffect(effect);
  const want = c.canonicalEffect(term.id);
  if (id === want) return true;
  if (term.exact) return false;
  const a = index.meta(id);
  const b = index.meta(want);
  return !!a && !!b && a.family === b.family && a.level >= b.level;
}

const words = (text: string) => text.toLowerCase().split(/\s+/).filter(Boolean);

/** Name, effects and curses of a relic, lower case, for the text search. */
export function relicText(relic: PoolRelic): string {
  const parts = [relicName(relic.spec.itemId)];
  for (const id of [...relic.spec.effects, ...relic.spec.curses]) {
    if (id !== null) parts.push(effectName(id));
  }
  return parts.join(' \n ').toLowerCase();
}

/** A ready-to-run test for one search (text is lowered once). */
export function relicMatcher(search: RelicSearch, index: EffectIndex): (r: PoolRelic) => boolean {
  const groups = search.groups.filter((g) => g.length > 0).slice(0, MAX_GROUPS);
  const want = words(search.text);
  return (relic) => {
    if (search.favoritesOnly && !relic.favorite) return false;
    const effects = relic.spec.effects.filter((e): e is number => e !== null);
    for (const group of groups) {
      if (!group.some((t) => effects.some((e) => termMatches(t, e, index)))) return false;
    }
    if (want.length > 0) {
      const text = relicText(relic);
      if (!want.every((w) => text.includes(w))) return false;
    }
    return true;
  };
}

/** True when the search filters nothing (no groups, no text, not favorites only). */
export const isEmptySearch = (s: RelicSearch): boolean =>
  !s.favoritesOnly && s.text.trim() === '' && s.groups.every((g) => g.length === 0);
