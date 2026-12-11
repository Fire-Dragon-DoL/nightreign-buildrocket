/**
 * Finding relics in the Builder pool: up to 3 effect groups that must all match (AND), each a list
 * of effects any of which will do (OR); a free-text search; favorites only; and the kind / color a
 * chalice slot takes.
 */
import { effectName, RelicColor, relicName } from '../catalog/catalog.ts';
import type { EffectIndex } from '../sell/effects.ts';
import type { PoolRelic } from './pool.ts';

/** Most effect groups (AND) a search can have. */
export const MAX_GROUPS = 3;

/**
 * One effect to look for, by family ("Improved Affinity Attack Power" = +0, +1 and +2): every level
 * by default, or from `level` up, or only `level` (`exact`).
 */
export interface EffectTerm {
  family: string;
  level?: number;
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

/** "any level", "+1 or higher", "+1 only". */
export function termLevelText(term: EffectTerm): string {
  if (term.level === undefined) return 'any level';
  return `+${term.level} ${term.exact ? 'only' : 'or higher'}`;
}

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

/** Does this effect satisfy the term? Alias ids count as the effect they copy. */
export function termMatches(term: EffectTerm, effect: number, index: EffectIndex): boolean {
  const meta = index.meta(effect);
  if (!meta || meta.family !== term.family) return false;
  if (term.level === undefined) return true;
  return term.exact ? meta.level === term.level : meta.level >= term.level;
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
