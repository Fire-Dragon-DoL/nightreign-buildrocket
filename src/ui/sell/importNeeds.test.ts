import { describe, expect, it } from 'vitest';
import type { Need } from '../../core/sell/config.ts';
import { applyImport, importPreview, needTerms } from './importNeeds.ts';
import { planNeeds, sharedPlan } from './selection.ts';

const need = (effect: number, patch: Partial<Need> = {}): Need =>
  ({
    kind: 'effect',
    effect,
    copies: 1,
    colorScope: 'perColor',
    importance: 'normal',
    ...patch,
  }) as Need;

describe('import preview', () => {
  const mine = sharedPlan([need(1), need(2)]);

  it('leaves out needs you have and repeats in the file; keeps new ones and upgrades', () => {
    const p = importPreview(mine, 'x.rnp', [
      need(1), // same: left out
      need(2, { copies: 3 }), // raises copies
      need(3),
      need(3), // repeated in the file
    ]);
    expect(p.items.map((i) => [i.need.kind === 'effect' && i.need.effect, i.outcome])).toEqual([
      [2, 'updated'],
      [3, 'added'],
    ]);
    expect(p.duplicates).toBe(2);
  });

  it('a repeat in the file with more copies merges into one item', () => {
    const p = importPreview(mine, 'x.rnp', [need(4), need(4, { importance: 'mustKeep' })]);
    expect(p.items).toHaveLength(1);
    expect(p.items[0]?.need.importance).toBe('mustKeep');
    expect(p.duplicates).toBe(1);
  });

  it('imports only the chosen items', () => {
    const p = importPreview(mine, 'x.rnp', [need(2, { copies: 3 }), need(3), need(5)]);
    const chosen = p.items.filter((i) => !(i.need.kind === 'effect' && i.need.effect === 3));
    const r = applyImport(mine, chosen);
    expect(r).toMatchObject({ added: 1, updated: 1 });
    expect(planNeeds(r.config).map((n) => n.kind === 'effect' && [n.effect, n.copies])).toEqual([
      [1, 1],
      [2, 3],
      [5, 1],
    ]);
  });

  it('describes copies, colors and importance', () => {
    expect(needTerms(need(1, { copies: 2, importance: 'mustKeep' }))).toBe(
      '2 per color · Must keep',
    );
    expect(needTerms(need(1, { colorScope: 'any', colors: ['Red'] }))).toBe(
      '1 in total · Red · Normal',
    );
  });
});
