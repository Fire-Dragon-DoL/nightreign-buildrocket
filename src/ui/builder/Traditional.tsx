import { useMemo, useState } from 'react';
import { emptySearch, fitsSlot, relicMatcher } from '../../core/builder/filter.ts';
import { fitVessel, nextEmptySlot, vesselSlots, vesselsFor } from '../../core/builder/fit.ts';
import type { PoolRelic } from '../../core/builder/pool.ts';
import type { Build } from '../../core/builds/builds.ts';
import { catalog, HEROES, heroName } from '../../core/catalog/catalog.ts';
import type { EffectIndex } from '../../core/sell/effects.ts';
import { ChaliceView, slotText } from './ChaliceView.tsx';
import { RelicList } from './RelicList.tsx';
import { RelicSearchBar } from './RelicSearchBar.tsx';

/** A build being made: nightfarer → chalice → a relic per slot. */
export interface DraftBuild {
  heroId: number | null;
  vesselId: number | null;
  /** Pool relic id per slot (0-2 normal, 3-5 deep). */
  slots: (string | null)[];
  /** Slot being filled. */
  active: number | null;
  name: string;
}

export const EMPTY_SLOTS = (): (string | null)[] => [null, null, null, null, null, null];
export const emptyDraft = (): DraftBuild => ({
  heroId: null,
  vesselId: null,
  slots: EMPTY_SLOTS(),
  active: null,
  name: '',
});

const HERO_IDS = Object.keys(HEROES).map(Number);

/**
 * Traditional builder: choose the nightfarer, the chalice, then a relic for each slot from the
 * pool (only relics of the slot's kind and color are offered; search by effects or text).
 */
export function Traditional({
  draft,
  setDraft,
  relics,
  relicOf,
  sourceName,
  index,
  onSave,
}: {
  draft: DraftBuild;
  setDraft: (fn: (d: DraftBuild) => DraftBuild) => void;
  relics: PoolRelic[];
  relicOf: (id: string) => PoolRelic | undefined;
  sourceName: (source: string) => string;
  index: EffectIndex;
  onSave: (build: Build) => void;
}) {
  const [search, setSearch] = useState(emptySearch);
  const vessel = draft.vesselId === null ? undefined : catalog().vessel(draft.vesselId);
  const vessels = draft.heroId === null ? [] : vesselsFor(draft.heroId);
  const need = vessel && draft.active !== null ? vesselSlots(vessel)[draft.active] : undefined;

  const matches = useMemo(() => relicMatcher(search, index), [search, index]);
  const used = new Set(draft.slots.filter((s, i): s is string => s !== null && i !== draft.active));
  const offered = need
    ? relics.filter((r) => fitsSlot(r, need) && !used.has(r.id) && matches(r))
    : [];

  const chooseVessel = (id: number) =>
    setDraft((d) => {
      const next = catalog().vessel(id);
      if (!next) return d;
      // Keep the relics that still fit (rearranged to keep the most).
      const placed = d.slots
        .map((s) => (s === null ? undefined : relicOf(s)))
        .filter((r): r is PoolRelic => r !== undefined);
      const fit = fitVessel(placed, next);
      return { ...d, vesselId: id, slots: fit.slots, active: nextEmptySlot(fit.slots, -1) };
    });

  const place = (relic: PoolRelic) =>
    setDraft((d) => {
      if (d.active === null) return d;
      const slots = d.slots.map((s, i) => (i === d.active ? relic.id : s));
      return { ...d, slots, active: nextEmptySlot(slots, d.active) };
    });

  const filled = draft.slots.filter((s) => s !== null && relicOf(s)).length;
  const save = () => {
    if (draft.heroId === null || !vessel) return;
    onSave({
      character: 'Builder',
      heroId: draft.heroId,
      name: draft.name.trim() || `${heroName(draft.heroId)} build`,
      vesselId: vessel.id,
      relics: draft.slots.map((s) => (s === null ? null : (relicOf(s)?.spec ?? null))),
    });
  };

  return (
    <div className="builder-trad" data-testid="traditional">
      <div className="toolbar">
        <label className="field">
          <span>Nightfarer</span>
          <select
            data-testid="trad-hero"
            value={draft.heroId ?? ''}
            onChange={(e) =>
              setDraft(() => ({
                ...emptyDraft(),
                heroId: Number(e.target.value),
                name: draft.name,
              }))
            }
          >
            <option value="" disabled>
              Choose…
            </option>
            {HERO_IDS.map((id) => (
              <option key={id} value={id}>
                {heroName(id)}
              </option>
            ))}
          </select>
        </label>
        {draft.heroId !== null && (
          <label className="field">
            <span>Chalice</span>
            <select
              data-testid="trad-vessel"
              value={draft.vesselId ?? ''}
              onChange={(e) => chooseVessel(Number(e.target.value))}
            >
              <option value="" disabled>
                Choose…
              </option>
              {vessels.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {vessel && (
          <>
            <div className="toolbar__spacer" />
            <label className="field">
              <span>Build name</span>
              <input
                data-testid="trad-name"
                value={draft.name}
                placeholder={draft.heroId !== null ? `${heroName(draft.heroId)} build` : ''}
                onChange={(e) => {
                  const name = e.target.value;
                  setDraft((d) => ({ ...d, name }));
                }}
              />
            </label>
            <button type="button" data-testid="trad-save" disabled={filled === 0} onClick={save}>
              Add to export list
            </button>
            <button
              type="button"
              className="button--quiet"
              data-testid="trad-clear"
              onClick={() => setDraft((d) => ({ ...d, slots: EMPTY_SLOTS(), active: 0 }))}
            >
              Empty the chalice
            </button>
          </>
        )}
      </div>

      {draft.heroId === null && <p className="muted">Choose a nightfarer, then a chalice.</p>}
      {draft.heroId !== null && !vessel && <p className="muted">Choose a chalice.</p>}

      {vessel && (
        <div className="builder-trad__body">
          <ChaliceView
            vessel={vessel}
            slots={draft.slots}
            relicOf={relicOf}
            active={draft.active}
            onSelect={(slot) => setDraft((d) => ({ ...d, active: slot }))}
            onClear={(slot) =>
              setDraft((d) => ({
                ...d,
                slots: d.slots.map((s, i) => (i === slot ? null : s)),
                active: slot,
              }))
            }
            testId="trad-chalice"
          />
          <section className="builder-trad__picker">
            {draft.active === null ? (
              <p className="muted">Every slot is filled. Click a slot to change its relic.</p>
            ) : (
              <>
                <h3 data-testid="trad-slot-title">
                  Relic for the {slotText(vessel, draft.active)}
                </h3>
                <RelicSearchBar search={search} onChange={setSearch} index={index} />
                <p className="muted" data-testid="trad-count">
                  {offered.length} relic{offered.length === 1 ? ' fits' : 's fit'} this slot
                </p>
                <RelicList
                  relics={offered}
                  sourceName={sourceName}
                  action={() => 'Use'}
                  onClick={place}
                  empty={
                    relics.length === 0
                      ? 'The pool is empty: add saves above.'
                      : 'No relic of the pool fits this slot with this search.'
                  }
                />
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
