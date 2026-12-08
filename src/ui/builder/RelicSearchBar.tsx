import { type EffectTerm, MAX_GROUPS, type RelicSearch } from '../../core/builder/filter.ts';
import { effectName } from '../../core/catalog/catalog.ts';
import type { EffectIndex } from '../../core/sell/effects.ts';
import { EffectPicker } from '../sell/controls.tsx';

/**
 * Search relics: up to 3 effect groups that must all be on the relic (AND); within a group any
 * effect will do (OR). Each effect counts at its level or higher unless set to "only". Plus a text
 * search over names, effects and curses, and favorites only.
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
            <span
              key={`${term.id}${term.exact ? '=' : ''}`}
              className="chip"
              data-testid="search-term"
            >
              {t > 0 && <span className="muted">or </span>}
              {effectName(term.id)}
              <button
                type="button"
                className="chip__toggle"
                title={
                  term.exact
                    ? 'Only this level (click: this level or higher)'
                    : 'This level or higher (click: only this level)'
                }
                data-testid="search-term-level"
                onClick={() =>
                  setGroup(
                    g,
                    group.map((x, i) => (i === t ? { id: x.id, exact: !x.exact } : x)),
                  )
                }
              >
                {term.exact ? 'only' : 'or higher'}
              </button>
              <button
                type="button"
                className="chip__remove"
                aria-label={`Remove ${effectName(term.id)}`}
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
          <EffectPicker
            index={index}
            placeholder={group.length === 0 ? 'Add an effect…' : '… or another effect'}
            testId="search-effect"
            onPick={(id) => {
              if (!group.some((x) => x.id === id)) setGroup(g, [...group, { id }]);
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
