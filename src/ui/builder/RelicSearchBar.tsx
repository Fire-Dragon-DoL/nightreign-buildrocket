import {
  type EffectTerm,
  MAX_GROUPS,
  type RelicSearch,
  termLevelText,
} from '../../core/builder/filter.ts';
import type { EffectIndex } from '../../core/sell/effects.ts';
import { EffectSearch } from './EffectSearch.tsx';

/**
 * Search relics: up to 3 effect groups that must all be on the relic (AND); within a group any
 * effect will do (OR). An effect counts at every level unless its menu says "+N or higher" or
 * "+N only". Plus a text search over names, effects and curses, and favorites only.
 */
export function RelicSearchBar({
  search,
  onChange,
  index,
}: {
  search: RelicSearch;
  onChange: (s: RelicSearch) => void;
  index: EffectIndex;
}) {
  const setGroup = (g: number, terms: EffectTerm[]) =>
    onChange({ ...search, groups: search.groups.map((x, i) => (i === g ? terms : x)) });
  const removeGroup = (g: number) => {
    const groups = search.groups.filter((_, i) => i !== g);
    onChange({ ...search, groups: groups.length > 0 ? groups : [[]] });
  };

  return (
    <div className="relic-search" data-testid="relic-search">
      <div className="relic-search__row">
        <input
          type="search"
          className="relic-search__text"
          placeholder="Search names, effects, curses…"
          aria-label="Text search"
          data-testid="search-text"
          value={search.text}
          onChange={(e) => onChange({ ...search, text: e.target.value })}
        />
        <label>
          <input
            type="checkbox"
            data-testid="search-favorites"
            checked={search.favoritesOnly}
            onChange={(e) => onChange({ ...search, favoritesOnly: e.target.checked })}
          />{' '}
          ★ favorites only
        </label>
        {(search.text !== '' ||
          search.favoritesOnly ||
          search.groups.some((g) => g.length > 0)) && (
          <button
            type="button"
            className="button--quiet"
            data-testid="search-clear"
            onClick={() => onChange({ groups: [[]], text: '', favoritesOnly: false })}
          >
            Clear search
          </button>
        )}
      </div>
      {search.groups.map((group, g) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: groups are positional
        <div key={g} className="relic-search__group" data-testid="search-group">
          <span className="relic-search__op">{g === 0 ? 'Has' : 'AND'}</span>
          {group.map((term, t) => (
            <span key={term.family} className="chip" data-testid="search-term">
              {t > 0 && <span className="muted">or </span>}
              {term.family}
              <TermLevel
                term={term}
                index={index}
                onChange={(next) =>
                  setGroup(
                    g,
                    group.map((x, i) => (i === t ? next : x)),
                  )
                }
              />
              <button
                type="button"
                className="chip__remove"
                aria-label={`Remove ${term.family}`}
                onClick={() =>
                  setGroup(
                    g,
                    group.filter((_, i) => i !== t),
                  )
                }
              >
                ✕
              </button>
            </span>
          ))}
          <EffectSearch
            index={index}
            placeholder={group.length === 0 ? 'Add an effect…' : '… or another effect'}
            testId="search-effect"
            onPick={(family) => {
              if (!group.some((x) => x.family === family)) setGroup(g, [...group, { family }]);
            }}
          />
          {search.groups.length > 1 && (
            <button
              type="button"
              className="button--quiet"
              aria-label="Remove this group"
              onClick={() => removeGroup(g)}
            >
              ✕ group
            </button>
          )}
        </div>
      ))}
      {search.groups.length < MAX_GROUPS && search.groups.every((g) => g.length > 0) && (
        <button
          type="button"
          className="button--quiet"
          data-testid="search-and"
          onClick={() => onChange({ ...search, groups: [...search.groups, []] })}
        >
          + AND another effect
        </button>
      )}
    </div>
  );
}

/** Which levels of an effect count: any (default), "+N or higher" or "+N only". */
function TermLevel({
  term,
  index,
  onChange,
}: {
  term: EffectTerm;
  index: EffectIndex;
  onChange: (term: EffectTerm) => void;
}) {
  const levels = [
    ...new Set(
      index
        .family(term.family)
        .filter((m) => m.tier !== 'curse')
        .map((m) => m.level),
    ),
  ].sort((a, b) => a - b);
  if (levels.length < 2) return null;
  const value = term.level === undefined ? '' : `${term.level}${term.exact ? '=' : ''}`;
  return (
    <select
      className="chip__level"
      aria-label={`Levels of ${term.family}`}
      title="Which levels count"
      data-testid="search-term-level"
      value={value}
      onChange={(e) => {
        const v = e.target.value;
        onChange(
          v === ''
            ? { family: term.family }
            : { family: term.family, level: Number.parseInt(v, 10), exact: v.endsWith('=') },
        );
      }}
    >
      <option value="">{termLevelText({ family: term.family })}</option>
      {levels.map((l, i) => (
        <optgroup key={l} label={`+${l}`}>
          {/* "Or higher" from the lowest = any level; from the highest = only. */}
          {i > 0 && i < levels.length - 1 && (
            <option value={l}>{termLevelText({ family: term.family, level: l })}</option>
          )}
          <option value={`${l}=`}>
            {termLevelText({ family: term.family, level: l, exact: true })}
          </option>
        </optgroup>
      ))}
    </select>
  );
}
