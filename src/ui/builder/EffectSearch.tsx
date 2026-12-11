import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { EffectIndex } from '../../core/sell/effects.ts';
import { TIER_LABELS } from '../sell/controls.tsx';

/** One suggestion: an effect family with every level it comes in. */
interface FamilyOption {
  family: string;
  levels: number[];
  /** "normal", "deep", "normal, deep", "unique". */
  kinds: string;
}

/** "+0 to +2", "+3/+4" style range of a family's levels, or nothing for a single one. */
export const levelRange = (levels: number[]): string =>
  levels.length < 2 ? '' : `+${levels[0]} to +${levels[levels.length - 1]}`;

/** Suggestions shown at once (the list scrolls; type more to narrow it). */
const LIMIT = 60;

/**
 * Effect search box with its own suggestion list (not the browser's datalist, which some Chrome
 * versions don't show). Suggests effect families (all levels of an effect in one entry). Typing
 * shows those whose name has every word typed, anywhere; ▾ shows them all. Arrow keys move, Enter
 * or a click picks, Escape closes. Curses are left out.
 */
export function EffectSearch({
  index,
  onPick,
  placeholder,
  testId,
}: {
  index: EffectIndex;
  onPick: (family: string) => void;
  placeholder: string;
  testId?: string;
}) {
  const listId = useId();
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  // Keep the highlighted option visible while moving with the arrow keys.
  useEffect(() => {
    if (open) list.current?.children[active]?.scrollIntoView({ block: 'nearest' });
  }, [open, active]);

  // Normal effects first, then deep, then unique; by name.
  const families = useMemo(() => {
    const order = { normal: 0, deep: 1, special: 2, curse: 3 } as const;
    const options: (FamilyOption & { order: number })[] = [];
    for (const family of index.families()) {
      const members = index.family(family).filter((m) => m.tier !== 'curse');
      if (members.length === 0) continue;
      const tiers = [...new Set(members.map((m) => m.tier))].sort((a, b) => order[a] - order[b]);
      options.push({
        family,
        levels: [...new Set(members.map((m) => m.level))].sort((a, b) => a - b),
        kinds: tiers.map((t) => TIER_LABELS[t]).join(', '),
        order: Math.min(...tiers.map((t) => order[t])),
      });
    }
    return options.sort(
      (a, b) => a.order - b.order || a.family.localeCompare(b.family, undefined, { numeric: true }),
    );
  }, [index]);
  const matches = useMemo(() => {
    const words = text.toLowerCase().split(/\s+/).filter(Boolean);
    if (words.length === 0) return families;
    return families.filter((f) => {
      const name = f.family.toLowerCase();
      return words.every((w) => name.includes(w));
    });
  }, [families, text]);
  const shown = matches.slice(0, LIMIT);

  const pick = (f: FamilyOption) => {
    onPick(f.family);
    setText('');
    setOpen(false);
    setActive(0);
  };

  return (
    <span className="effect-search">
      <input
        ref={input}
        className="effect-search__input"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        value={text}
        placeholder={placeholder}
        data-testid={testId}
        onFocus={() => text !== '' && setOpen(true)}
        onBlur={() => setOpen(false)}
        onChange={(e) => {
          const value = e.target.value;
          // "… #7001400" picks that effect's family directly (pasted ids, tests).
          const id = Number(value.match(/#(\d+)$/)?.[1]);
          const meta = id ? index.meta(id) : undefined;
          const option = meta && families.find((f) => f.family === meta.family);
          if (option) return pick(option);
          setText(value);
          setOpen(value.trim() !== '');
          setActive(0);
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            if (!open) setOpen(true);
            else setActive((a) => Math.min(a + 1, shown.length - 1));
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActive((a) => Math.max(a - 1, 0));
          } else if (e.key === 'Enter' && open) {
            e.preventDefault();
            const f = shown[active];
            if (f) pick(f);
          } else if (e.key === 'Escape') {
            setOpen(false);
          }
        }}
      />
      <button
        type="button"
        className="effect-search__toggle"
        aria-label="Show all effects"
        tabIndex={-1}
        data-testid={testId ? `${testId}-all` : undefined}
        // Keep the focus in the box (blur would close the list again).
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => {
          setOpen(!open);
          input.current?.focus();
        }}
      >
        ▾
      </button>
      {open && (
        <div className="effect-search__list" id={listId} role="listbox" ref={list}>
          {shown.length === 0 && <div className="muted">No effect has "{text}"</div>}
          {shown.map((f, i) => (
            // Keyboard use goes through the box (combobox pattern), so options take no focus.
            // biome-ignore lint/a11y/useKeyWithClickEvents: arrows + Enter are handled on the input
            <div
              key={f.family}
              role="option"
              tabIndex={-1}
              aria-selected={i === active}
              className={i === active ? 'effect-search__option--active' : undefined}
              data-testid="effect-option"
              onMouseDown={(e) => e.preventDefault()}
              onMouseEnter={() => setActive(i)}
              onClick={() => pick(f)}
            >
              {f.family}{' '}
              <span className="muted">
                · {f.kinds}
                {f.levels.length > 1 && ` · ${levelRange(f.levels)}`}
              </span>
            </div>
          ))}
          {matches.length > LIMIT && (
            <div className="muted">{matches.length - LIMIT} more: type more to narrow it down</div>
          )}
        </div>
      )}
    </span>
  );
}
