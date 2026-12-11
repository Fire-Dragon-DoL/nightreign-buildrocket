import { describe, expect, it } from 'vitest';
import type { RelicSpec } from '../builds/builds.ts';
import { catalog, RelicColor } from '../catalog/catalog.ts';
import { buildEffectIndex } from '../sell/effects.ts';
import {
  emptySearch,
  fitsSlot,
  type RelicSearch,
  relicMatcher,
  termLevelText,
  termMatches,
} from './filter.ts';
import { bestFits, fitVessel, fitVessels, stillFits, vesselsFor } from './fit.ts';
import { buildPool, type PoolRelic } from './pool.ts';

const index = buildEffectIndex();

/** A relic item of that kind and color from the game data. */
function item(deep: boolean, color: RelicColor): number {
  const found = [...catalog().relics()].find((r) => r.deep === deep && r.color === color);
  if (!found) throw new Error(`no ${deep ? 'deep' : 'normal'} relic of color ${color}`);
  return found.id;
}
const other = (deep: boolean, color: RelicColor, not: number): number => {
  const found = [...catalog().relics()].find(
    (r) => r.deep === deep && r.color === color && r.id !== not,
  );
  if (!found) throw new Error('no second relic');
  return found.id;
};

const PHYS_0 = 7001400; // Physical Attack Up (+0)
const PHYS_2 = 7001402;
const MAGIC_2 = 7001502;
const DEEP_PHYS_4 = 6001401; // Physical Attack Up +4 (deep)
const spec = (itemId: number, effects: (number | null)[], curses: (number | null)[] = []) =>
  ({
    itemId,
    effects: [effects[0] ?? null, effects[1] ?? null, effects[2] ?? null],
    curses: [curses[0] ?? null, curses[1] ?? null, curses[2] ?? null],
  }) as RelicSpec;

const relic = (
  id: string,
  deep: boolean,
  color: RelicColor,
  effects: number[] = [],
): PoolRelic => ({
  id,
  source: 's',
  spec: spec(item(deep, color), effects),
  favorite: false,
  deep,
  color,
});

describe('builder pool', () => {
  const red = item(false, RelicColor.Red);
  const a = spec(red, [PHYS_2]);
  const b = spec(red, [MAGIC_2]);

  it('adds every relic of every save, with ids that stay per save', () => {
    const pool = buildPool([
      { id: 'one', relics: [a, b], favorites: [true, false], excludeIdentical: false },
      { id: 'two', relics: [a], favorites: null, excludeIdentical: false },
    ]);
    expect(pool.relics.map((r) => [r.id, r.favorite])).toEqual([
      ['one:0', true],
      ['one:1', false],
      ['two:0', false],
    ]);
    expect(pool.relics[0]).toMatchObject({ deep: false, color: RelicColor.Red });
  });

  it('exclude identical skips copies the saves above already have, copy for copy', () => {
    const pool = buildPool([
      { id: 'old', relics: [a, a, b], favorites: null, excludeIdentical: false },
      { id: 'new', relics: [a, a, a, b], favorites: null, excludeIdentical: true },
    ]);
    expect(pool.relics.filter((r) => r.source === 'new').map((r) => r.id)).toEqual(['new:2']);
    expect(pool.counts.new).toEqual({ added: 1, skipped: 3 });
  });

  it('matches look-alikes with another name or icon, like Relics Diff', () => {
    const lookAlike = spec(other(false, RelicColor.Red, red), [PHYS_2]);
    const pool = buildPool([
      { id: 'old', relics: [a], favorites: null, excludeIdentical: false },
      { id: 'new', relics: [lookAlike], favorites: null, excludeIdentical: true },
    ]);
    expect(pool.counts.new).toEqual({ added: 0, skipped: 1 });
  });

  it('compares with everything above, not just the save right above', () => {
    const pool = buildPool([
      { id: '1', relics: [a], favorites: null, excludeIdentical: false },
      { id: '2', relics: [b], favorites: null, excludeIdentical: false },
      { id: '3', relics: [a, b], favorites: null, excludeIdentical: true },
    ]);
    expect(pool.counts['3']).toEqual({ added: 0, skipped: 2 });
  });
});

describe('relic search', () => {
  const r = (effects: number[], favorite = false): PoolRelic => ({
    ...relic('x', false, RelicColor.Red, effects),
    favorite,
  });
  const search = (patch: Partial<RelicSearch>) =>
    relicMatcher({ ...emptySearch(), ...patch }, index);

  const PHYS = 'Physical Attack Up';
  const MAGIC = 'Magic Attack Power Up';

  it('an effect matches every level of its family by default, normal and deep', () => {
    for (const id of [PHYS_0, PHYS_2, DEEP_PHYS_4]) {
      expect(termMatches({ family: PHYS }, id, index)).toBe(true);
    }
    expect(termMatches({ family: PHYS }, MAGIC_2, index)).toBe(false);
  });

  it('a level makes it "+N or higher", or "+N only" when exact', () => {
    expect(termMatches({ family: PHYS, level: 1 }, PHYS_2, index)).toBe(true);
    expect(termMatches({ family: PHYS, level: 1 }, PHYS_0, index)).toBe(false);
    expect(termMatches({ family: PHYS, level: 1 }, DEEP_PHYS_4, index)).toBe(true);
    expect(termMatches({ family: PHYS, level: 2, exact: true }, PHYS_2, index)).toBe(true);
    expect(termMatches({ family: PHYS, level: 0, exact: true }, PHYS_2, index)).toBe(false);
    expect(termLevelText({ family: PHYS })).toBe('any level');
    expect(termLevelText({ family: PHYS, level: 1 })).toBe('+1 or higher');
    expect(termLevelText({ family: PHYS, level: 1, exact: true })).toBe('+1 only');
  });

  it('groups are AND, terms in a group are OR', () => {
    const both = r([PHYS_2, MAGIC_2]);
    const phys = r([PHYS_2]);
    const and = search({ groups: [[{ family: PHYS }], [{ family: MAGIC }]] });
    expect([and(both), and(phys)]).toEqual([true, false]);
    const or = search({ groups: [[{ family: PHYS }, { family: MAGIC }]] });
    expect([or(both), or(phys), or(r([MAGIC_2]))]).toEqual([true, true, true]);
    expect(or(r([]))).toBe(false);
  });

  it('text search wants every word in the name, effects or curses', () => {
    const phys = r([PHYS_2]);
    expect(search({ text: 'physical' })(phys)).toBe(true);
    expect(search({ text: 'PHYSICAL up' })(phys)).toBe(true);
    expect(search({ text: 'physical magic' })(phys)).toBe(false);
  });

  it('favorites only', () => {
    expect(search({ favoritesOnly: true })(r([], true))).toBe(true);
    expect(search({ favoritesOnly: true })(r([], false))).toBe(false);
  });

  it('slots take their kind and color; white slots take any color', () => {
    const red = { deep: false, color: RelicColor.Red as RelicColor };
    expect(fitsSlot(red, { deep: false, color: RelicColor.Red })).toBe(true);
    expect(fitsSlot(red, { deep: false, color: RelicColor.Blue })).toBe(false);
    expect(fitsSlot(red, { deep: false, color: RelicColor.Any })).toBe(true);
    expect(fitsSlot(red, { deep: true, color: RelicColor.Red })).toBe(false);
  });
});

describe('chalice fitting', () => {
  const urn = catalog().vessel(1000); // Wylder's Urn: normal red red blue, deep red red blue
  if (!urn) throw new Error('missing vessel 1000');

  it("offers the nightfarer's chalices, then the shared ones", () => {
    const ids = vesselsFor(1).map((v) => v.id);
    expect(ids.slice(0, 3)).toEqual([1000, 1001, 1002]);
    expect(ids).toContain(19000);
    expect(ids).not.toContain(2000);
  });

  it('places relics by kind and color, rearranging to fit the most', () => {
    const fit = fitVessel(
      [
        relic('b', false, RelicColor.Blue),
        relic('r1', false, RelicColor.Red),
        relic('r2', false, RelicColor.Red),
        relic('d', true, RelicColor.Blue),
      ],
      urn,
    );
    expect(fit.slots).toEqual(['r1', 'r2', 'b', null, null, 'd']);
    expect([fit.placed, fit.unplaced]).toEqual([4, []]);
  });

  it("says which relics a chalice can't hold", () => {
    const fit = fitVessel(
      [relic('b1', false, RelicColor.Blue), relic('b2', false, RelicColor.Blue)],
      urn,
    );
    expect(fit.placed).toBe(1);
    expect(fit.unplaced).toEqual(['b2']);
  });

  it('ranks chalices by relics held; the best ones can be several', () => {
    const chosen = [
      relic('g1', false, RelicColor.Green),
      relic('g2', false, RelicColor.Green),
      relic('g3', false, RelicColor.Green),
    ];
    const fits = fitVessels(chosen, 1);
    // Only the shared Spirit Shelter Grail is all green.
    expect(fits[0]).toMatchObject({ vesselId: 19001, placed: 3 });
    expect(bestFits(fits).map((f) => f.vesselId)).toEqual([19001]);
    const two = bestFits(fitVessels([...chosen, relic('y', false, RelicColor.Yellow)], 1));
    expect(two.every((f) => f.placed === two[0]?.placed)).toBe(true);
  });

  it('tells which relics could join the picks and still all fit one chalice', () => {
    // Same answer as fitting all of them (without hard-coding which chalices have which slots).
    const picked = [relic('b1', false, RelicColor.Blue), relic('b2', false, RelicColor.Blue)];
    const test = stillFits(picked, 1);
    for (const candidate of [
      relic('b3', false, RelicColor.Blue),
      relic('r', false, RelicColor.Red),
      relic('d', true, RelicColor.Green),
    ]) {
      const all = [...picked, candidate];
      const expected = fitVessels(all, 1)[0]?.placed === all.length;
      expect(test(candidate)).toBe(expected);
    }
    // Already picked, or a 4th of its kind: never.
    expect(test(picked[0] as PoolRelic)).toBe(false);
    const three = [...picked, relic('y', false, RelicColor.Yellow)];
    expect(stillFits(three, 1)(relic('r2', false, RelicColor.Red))).toBe(false);
  });
});
