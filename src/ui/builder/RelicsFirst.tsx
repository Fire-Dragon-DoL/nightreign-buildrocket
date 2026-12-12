import { useMemo, useState } from 'react';
import { emptySearch, relicMatcher } from '../../core/builder/filter.ts';
import {
  bestFits,
  fitVessels,
  SLOTS_PER_KIND,
  stillFits,
  type VesselFit,
} from '../../core/builder/fit.ts';
import type { PoolRelic } from '../../core/builder/pool.ts';
import {
  catalog,
  HEROES,
  heroName,
  RELIC_COLOR_NAMES,
  RelicColor,
  relicName,
} from '../../core/catalog/catalog.ts';
import type { EffectIndex } from '../../core/sell/effects.ts';
import { colorClass } from '../components/RelicParts.tsx';
import { ChaliceView } from './ChaliceView.tsx';
import { RelicList } from './RelicList.tsx';
import { RelicSearchBar } from './RelicSearchBar.tsx';

export interface RelicsFirstState {
  heroId: number | null;
  /** Pool relic ids, at most 3 normal and 3 deep. */
  picked: string[];
}

export const emptyRelicsFirst = (): RelicsFirstState => ({ heroId: null, picked: [] });

const HERO_IDS = Object.keys(HEROES).map(Number);
const PICKABLE_COLORS = [RelicColor.Red, RelicColor.Blue, RelicColor.Yellow, RelicColor.Green];
type Kind = 'all' | 'normal' | 'deep';

/**
 * Relics-first: choose the nightfarer and up to 3 normal + 3 deep relics; the builder finds the
 * chalices that hold them (or the most of them, saying which ones don't fit). Open one in the
 * Traditional builder to finish it.
 */
export function RelicsFirst({
  state,
  setState,
  relics,
  relicOf,
  sourceName,
  index,
  onOpen,
}: {
  state: RelicsFirstState;
  setState: (fn: (s: RelicsFirstState) => RelicsFirstState) => void;
  relics: PoolRelic[];
  relicOf: (id: string) => PoolRelic | undefined;
  sourceName: (source: string) => string;
  index: EffectIndex;
  onOpen: (heroId: number, fit: VesselFit) => void;
}) {
  const [search, setSearch] = useState(emptySearch);
  const [kind, setKind] = useState<Kind>('all');
  const [showAll, setShowAll] = useState(false);
  // Colors shown (none ticked = every color).
  const [colors, setColors] = useState<RelicColor[]>([]);
  const [onlyFitting, setOnlyFitting] = useState(false);

  const picked = state.picked
    .map((id) => relicOf(id))
    .filter((r): r is PoolRelic => r !== undefined);
  const normal = picked.filter((r) => !r.deep).length;
  const deep = picked.length - normal;

  const matches = useMemo(() => relicMatcher(search, index), [search, index]);

  const toggle = (relic: PoolRelic) =>
    setState((s) => ({
      ...s,
      picked: s.picked.includes(relic.id)
        ? s.picked.filter((id) => id !== relic.id)
        : [...s.picked, relic.id],
    }));
  const full = (relic: PoolRelic): string | null => {
    if (state.picked.includes(relic.id)) return null;
    if (relic.deep && deep >= SLOTS_PER_KIND) return 'Already 3 Deep of Night relics picked';
    if (!relic.deep && normal >= SLOTS_PER_KIND) return 'Already 3 normal relics picked';
    return null;
  };

  // 11 chalices × at most 6 relics: cheap enough to work out on every render.
  const fits = state.heroId === null || picked.length === 0 ? [] : fitVessels(picked, state.heroId);
  const best = bestFits(fits);
  // Outline the relics that could join the picks with all still fitting one chalice.
  const fitsWithPicks =
    state.heroId !== null && picked.length > 0 ? stillFits(picked, state.heroId) : undefined;
  const offered = relics.filter(
    (r) =>
      (kind === 'all' || r.deep === (kind === 'deep')) &&
      (colors.length === 0 || (r.color !== undefined && colors.includes(r.color))) &&
      (!onlyFitting || !fitsWithPicks || fitsWithPicks(r)) &&
      matches(r),
  );
  const allFit = best[0]?.placed === picked.length;
  const shown = showAll ? fits : best;

  return (
    <div className="builder-first" data-testid="relics-first">
      <div className="toolbar">
        <label className="field">
          <span>Nightfarer</span>
          <select
            data-testid="first-hero"
            value={state.heroId ?? ''}
            onChange={(e) => {
              const heroId = Number(e.target.value);
              setState((s) => ({ ...s, heroId }));
            }}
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
        <span className="muted" data-testid="first-counts">
          Picked: {normal}/3 normal · {deep}/3 Deep of Night
        </span>
        {picked.length > 0 && (
          <button
            type="button"
            className="button--quiet"
            data-testid="first-clear"
            onClick={() => setState((s) => ({ ...s, picked: [] }))}
          >
            Clear picks
          </button>
        )}
      </div>

      {/* Left: picks and the chalices that hold them (stays in view); right: relics to pick. */}
      <div className="builder-first__split">
        <div className="builder-first__left" data-testid="first-left">
          {picked.length === 0 && (
            <p className="muted builder-first__hint">
              Pick relics on the right: they show up here, with the chalices that hold them.
            </p>
          )}
          {picked.length > 0 && (
            <section className="builder-first__picked">
              <h3>Picked relics</h3>
              <RelicList
                relics={picked}
                sourceName={sourceName}
                action={() => 'Remove'}
                onClick={toggle}
                empty=""
              />
            </section>
          )}

          {state.heroId === null && picked.length > 0 && (
            <p className="muted">Choose a nightfarer to see which chalices hold these relics.</p>
          )}
          {state.heroId !== null && picked.length > 0 && (
            <section className="builder-first__fits" data-testid="first-fits">
              <h3 data-testid="first-fit-title">
                {allFit
                  ? `${best.length} chalice${best.length === 1 ? '' : 's'} hold${best.length === 1 ? 's' : ''} all ${picked.length} relics`
                  : `No chalice holds all ${picked.length}: ${best.length === 1 ? 'this one holds' : 'these hold'} ${best[0]?.placed ?? 0}`}
              </h3>
              <div className="build-grid">
                {shown.map((fit) => {
                  const vessel = catalog().vessel(fit.vesselId);
                  if (!vessel) return null;
                  return (
                    <div key={fit.vesselId} className="builder-first__fit" data-testid="first-fit">
                      <ChaliceView vessel={vessel} slots={fit.slots} relicOf={relicOf} />
                      {fit.unplaced.length > 0 && (
                        <p className="warning" data-testid="first-unplaced">
                          Can't use here:{' '}
                          {fit.unplaced
                            .map((id) => {
                              const r = relicOf(id);
                              return r ? relicName(r.spec.itemId) : id;
                            })
                            .join(', ')}
                        </p>
                      )}
                      <button
                        type="button"
                        data-testid="first-open"
                        onClick={() => state.heroId !== null && onOpen(state.heroId, fit)}
                      >
                        Open in Traditional{fit.placed < 6 ? ' to finish it' : ''}
                      </button>
                    </div>
                  );
                })}
              </div>
              {fits.length > best.length && (
                <button
                  type="button"
                  className="button--quiet"
                  data-testid="first-show-all"
                  onClick={() => setShowAll(!showAll)}
                >
                  {showAll ? 'Show only the best' : `Show all ${fits.length} chalices`}
                </button>
              )}
            </section>
          )}
        </div>

        <section className="builder-first__picker">
          <h3>Pick relics</h3>
          <div className="toolbar">
            {(['all', 'normal', 'deep'] as const).map((k) => (
              <button
                key={k}
                type="button"
                className="tabs__item"
                aria-pressed={kind === k}
                data-testid={`first-kind-${k}`}
                onClick={() => setKind(k)}
              >
                {k === 'all' ? 'All' : k === 'normal' ? 'Normal' : 'Deep of Night'}
              </button>
            ))}
            <span className="toolbar__gap" />
            {PICKABLE_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                className={`tabs__item color-filter color-filter--${colorClass(c)}`}
                aria-pressed={colors.includes(c)}
                title={`Show ${RELIC_COLOR_NAMES[c].toLowerCase()} relics (none on = every color)`}
                data-testid={`first-color-${RELIC_COLOR_NAMES[c].toLowerCase()}`}
                onClick={() =>
                  setColors((list) =>
                    list.includes(c) ? list.filter((x) => x !== c) : [...list, c],
                  )
                }
              >
                {RELIC_COLOR_NAMES[c]}
              </button>
            ))}
            <label
              className="first-only-fitting"
              title={
                fitsWithPicks
                  ? 'Hide relics that would stop your picks from fitting one chalice'
                  : 'Choose a nightfarer and pick a relic first'
              }
            >
              <input
                type="checkbox"
                data-testid="first-only-fitting"
                checked={onlyFitting}
                disabled={!fitsWithPicks}
                onChange={(e) => setOnlyFitting(e.target.checked)}
              />{' '}
              Only relics that still fit
            </label>
          </div>
          <RelicSearchBar search={search} onChange={setSearch} index={index} />
          <p className="muted" data-testid="first-count">
            {offered.length} relic{offered.length === 1 ? '' : 's'}
            {fitsWithPicks && (
              <>
                {' · '}
                <span className="relic-list__legend">outlined</span> = still fits a chalice with the
                relics picked
              </>
            )}
          </p>
          <RelicList
            relics={offered}
            sourceName={sourceName}
            action={(r) => (state.picked.includes(r.id) ? 'Remove' : 'Pick')}
            isOn={(r) => state.picked.includes(r.id)}
            {...(fitsWithPicks ? { isOutlined: fitsWithPicks } : {})}
            disabled={full}
            onClick={toggle}
            empty={
              relics.length === 0 ? 'The pool is empty: add saves above.' : 'No relic matches.'
            }
          />
        </section>
      </div>
    </div>
  );
}
