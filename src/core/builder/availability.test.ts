import { describe, expect, it } from 'vitest';
import type { RelicSpec } from '../builds/builds.ts';
import { buildAvailability, indexPool } from './availability.ts';
import { buildPool } from './pool.ts';

const spec = (itemId: number, effect: number): RelicSpec => ({
  itemId,
  effects: [effect, null, null],
  curses: [null, null, null],
});

// Normal red relics (Delicate Burning Scene and a look-alike item of the same color).
const A = spec(100, 7001402);
const A_LOOKALIKE = spec(103, 7001402);
const B = spec(100, 7001502);
const C = spec(100, 7000000);

describe('build availability', () => {
  const pool = buildPool([
    { id: 'mine', relics: [A, B], favorites: null, excludeIdentical: false },
    { id: 'wife', relics: [A_LOOKALIKE, A], favorites: null, excludeIdentical: false },
  ]);
  const index = indexPool(pool);

  it('lists the saves that have each relic, with copies, look-alikes included', () => {
    const [a, b, empty, c] = buildAvailability([A, B, null, C], index);
    expect(a).toEqual({
      sources: [
        { source: 'mine', count: 1 },
        { source: 'wife', count: 2 },
      ],
      have: 3,
      need: 1,
    });
    expect(b).toEqual({ sources: [{ source: 'mine', count: 1 }], have: 1, need: 1 });
    expect(empty).toBeNull();
    expect(c).toEqual({ sources: [], have: 0, need: 1 });
  });

  it('a relic used twice in one build needs two copies', () => {
    const [b1, b2] = buildAvailability([B, B], index);
    expect(b1).toMatchObject({ have: 1, need: 2 });
    expect(b2).toMatchObject({ have: 1, need: 2 });
  });

  it('follows the pool: excluded identical relics are not counted', () => {
    const derived = indexPool(
      buildPool([
        { id: 'old', relics: [A, B], favorites: null, excludeIdentical: false },
        { id: 'new', relics: [A, A, B], favorites: null, excludeIdentical: true },
      ]),
    );
    const [a, b] = buildAvailability([A, B], derived);
    expect(a?.sources).toEqual([
      { source: 'old', count: 1 },
      { source: 'new', count: 1 },
    ]);
    expect(b?.sources).toEqual([{ source: 'old', count: 1 }]);
  });
});
