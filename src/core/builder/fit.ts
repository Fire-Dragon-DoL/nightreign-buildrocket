/**
 * Chalices for a nightfarer, and which of them can hold a set of chosen relics (Relics-first).
 */
import { catalog, type VesselInfo } from '../catalog/catalog.ts';
import { fitsSlot, type SlotNeed } from './filter.ts';
import type { PoolRelic } from './pool.ts';

/** Hero id of the chalices every nightfarer can use. */
export const ANY_HERO = 11;
/** Relics a build holds: 3 normal (slots 0-2), 3 deep (slots 3-5). */
export const SLOTS_PER_KIND = 3;

/** The nightfarer's own chalices, then the shared ones. */
export function vesselsFor(heroId: number): VesselInfo[] {
  const all = [...catalog().vessels()];
  return [
    ...all.filter((v) => v.hero === heroId),
    ...all.filter((v) => v.hero === ANY_HERO && heroId !== ANY_HERO),
  ];
}

/** What each of the 6 slots of a chalice takes. */
export const vesselSlots = (vessel: VesselInfo): SlotNeed[] => [
  ...vessel.slots.map((color) => ({ deep: false, color })),
  ...vessel.deepSlots.map((color) => ({ deep: true, color })),
];

export interface VesselFit {
  vesselId: number;
  /** Pool relic id in each of the 6 slots (null = empty). */
  slots: (string | null)[];
  /** How many chosen relics found a slot. */
  placed: number;
  /** Chosen relics this chalice can't hold. */
  unplaced: string[];
}

/** Most relics of `relics` placed in `slots` (all same kind), trying every arrangement. */
function bestArrangement(relics: PoolRelic[], slots: SlotNeed[]): (string | null)[] {
  let best: (string | null)[] = slots.map(() => null);
  let bestCount = 0;
  const current: (string | null)[] = slots.map(() => null);
  const walk = (i: number, count: number) => {
    if (count + (relics.length - i) <= bestCount) return; // can't beat the best any more
    if (i === relics.length) {
      best = [...current];
      bestCount = count;
      return;
    }
    const relic = relics[i] as PoolRelic;
    slots.forEach((slot, s) => {
      if (current[s] !== null || !fitsSlot(relic, slot)) return;
      current[s] = relic.id;
      walk(i + 1, count + 1);
      current[s] = null;
    });
    walk(i + 1, count); // leave this relic out
  };
  walk(0, 0);
  return best;
}

/** Where the chosen relics go in one chalice (as many as fit). */
export function fitVessel(relics: PoolRelic[], vessel: VesselInfo): VesselFit {
  const slots = vesselSlots(vessel);
  const normal = bestArrangement(
    relics.filter((r) => !r.deep),
    slots.slice(0, SLOTS_PER_KIND),
  );
  const deep = bestArrangement(
    relics.filter((r) => r.deep),
    slots.slice(SLOTS_PER_KIND),
  );
  const all = [...normal, ...deep];
  const placedIds = new Set(all.filter((id): id is string => id !== null));
  return {
    vesselId: vessel.id,
    slots: all,
    placed: placedIds.size,
    unplaced: relics.filter((r) => !placedIds.has(r.id)).map((r) => r.id),
  };
}

/**
 * Every chalice of the nightfarer with the chosen relics placed, the ones holding the most first
 * (then in game order). The first entries are the best: all of them when nothing holds everything.
 */
export function fitVessels(relics: PoolRelic[], heroId: number): VesselFit[] {
  return vesselsFor(heroId)
    .map((v, order) => ({ fit: fitVessel(relics, v), order }))
    .sort((a, b) => b.fit.placed - a.fit.placed || a.order - b.order)
    .map((x) => x.fit);
}

/** The chalices tied for holding the most chosen relics. */
export function bestFits(fits: VesselFit[]): VesselFit[] {
  const top = fits[0]?.placed ?? 0;
  return fits.filter((f) => f.placed === top);
}

/** First empty slot after `from` (wrapping around), or null when every slot is filled. */
export function nextEmptySlot(slots: (string | null)[], from: number): number | null {
  for (let k = 1; k <= slots.length; k++) {
    const i = (((from + k) % slots.length) + slots.length) % slots.length;
    if (slots[i] === null) return i;
  }
  return null;
}

/**
 * Test for relics that could join `picked` with all of them still fitting one chalice of the
 * nightfarer. Only a relic's kind and color matter, so each combination is worked out once.
 */
export function stillFits(picked: PoolRelic[], heroId: number): (relic: PoolRelic) => boolean {
  const vessels = vesselsFor(heroId);
  const known = new Map<string, boolean>();
  const ids = new Set(picked.map((r) => r.id));
  return (relic) => {
    if (ids.has(relic.id)) return false;
    const kind = picked.filter((r) => r.deep === relic.deep).length;
    if (kind >= SLOTS_PER_KIND) return false;
    const key = `${relic.deep}:${relic.color}`;
    let fits = known.get(key);
    if (fits === undefined) {
      const all = [...picked, relic];
      fits = vessels.some((v) => fitVessel(all, v).placed === all.length);
      known.set(key, fits);
    }
    return fits;
  };
}
