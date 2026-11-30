/**
 * "Import needs…" preview: what another plan's needs would do to yours. Needs already in your plan
 * (or listed twice in the file) are left out upfront; the rest are new, or raise the copies /
 * importance of a need you have.
 */
import {
  IMPORTANCE_LABELS,
  type Need,
  RELIC_COLORS,
  type SellConfig,
} from '../../core/sell/config.ts';
import type { EffectIndex } from '../../core/sell/effects.ts';
import { mergeNeeds } from '../../core/sell/needs.ts';
import { addNeeds, listNeeds } from './configEdit.ts';

export interface ImportItem {
  need: Need;
  /** `updated`: you have it, this one has more copies or a higher importance. */
  outcome: 'added' | 'updated';
}

export interface ImportPreview {
  file: string;
  items: ImportItem[];
  /** Left out: already in your plan as is, or repeated in the file. */
  duplicates: number;
}

export function importPreview(
  config: SellConfig,
  file: string,
  incoming: Need[],
  index?: EffectIndex,
): ImportPreview {
  // Repeats inside the file first (merged like the builder does), then against your plan.
  const unique = mergeNeeds([], incoming, index).needs;
  const { outcomes } = mergeNeeds(listNeeds(config), unique, index);
  const items: ImportItem[] = [];
  unique.forEach((need, i) => {
    const outcome = outcomes[i];
    if (outcome === 'added' || outcome === 'updated') items.push({ need, outcome });
  });
  return { file, items, duplicates: incoming.length - items.length };
}

/** Add the chosen items to the plan. */
export const applyImport = (
  config: SellConfig,
  items: ImportItem[],
  index?: EffectIndex,
): ReturnType<typeof addNeeds> =>
  addNeeds(
    config,
    items.map((i) => i.need),
    index,
  );

/** "2 per color · Must keep" (or "3 in total · red, blue"). */
export function needTerms(need: Need): string {
  const count = need.colorScope === 'perColor' ? 'per color' : 'in total';
  const colors =
    need.colors && need.colors.length < RELIC_COLORS.length ? ` · ${need.colors.join(', ')}` : '';
  return `${need.copies} ${count}${colors} · ${IMPORTANCE_LABELS[need.importance]}`;
}
