import { useState } from 'react';
import type { EffectIndex } from '../../core/sell/effects.ts';
import { draftLabel } from './builder.ts';
import type { ImportItem, ImportPreview } from './importNeeds.ts';
import { needTerms } from './importNeeds.ts';
import { clickSelect, emptySelection, isSelected, selectAll, selectedIn } from './selection.ts';

/**
 * What "Import needs…" would add, before adding it: duplicates already left out, everything else
 * ticked. Untick what you don't want (Shift-click unticks a range), then Import.
 */
export function ImportPanel({
  preview,
  index,
  onImport,
  onCancel,
}: {
  preview: ImportPreview;
  index: EffectIndex;
  onImport: (items: ImportItem[]) => void;
  onCancel: () => void;
}) {
  const { items } = preview;
  const [selection, setSelection] = useState(() =>
    selectAll(emptySelection(), 0, items.length, true),
  );
  const ticked = selectedIn(selection, 0);
  const chosen = items.filter((_, i) => isSelected(selection, 0, i));
  const added = items.filter((i) => i.outcome === 'added').length;
  const updated = items.length - added;

  return (
    <section className="import-panel" data-testid="import-panel">
      <div className="toolbar">
        <b data-testid="import-summary">
          From {preview.file}: {added} new
          {updated > 0 && `, ${updated} raising copies or importance of needs you have`}
        </b>
        {preview.duplicates > 0 && (
          <span className="muted" data-testid="import-duplicates">
            · {preview.duplicates} already in your plan (or repeated in the file), left out
          </span>
        )}
      </div>
      {items.length === 0 ? (
        <p className="muted">Nothing to import: your plan already has all of these.</p>
      ) : (
        <ul className="import-panel__list">
          <li className="import-panel__all">
            <label>
              <input
                type="checkbox"
                data-testid="import-select-all"
                checked={ticked === items.length}
                ref={(el) => {
                  if (el) el.indeterminate = ticked > 0 && ticked < items.length;
                }}
                onChange={(e) =>
                  setSelection((s) => selectAll(s, 0, items.length, e.target.checked))
                }
              />{' '}
              All
            </label>
          </li>
          {items.map((item, i) => {
            const label = draftLabel(item.need, index);
            return (
              // biome-ignore lint/suspicious/noArrayIndexKey: the same label can repeat
              <li key={`${label}#${i}`} data-testid="import-item">
                <label>
                  <input
                    type="checkbox"
                    data-testid="import-select"
                    checked={isSelected(selection, 0, i)}
                    // Click (not change) to see Shift; the state comes from the selection.
                    onChange={() => {}}
                    onClick={(e) => setSelection((s) => clickSelect(s, 0, i, e.shiftKey))}
                  />{' '}
                  {item.need.kind === 'combo' && <span className="combo__tag">Combo</span>} {label}{' '}
                  <span className="muted">· {needTerms(item.need)}</span>
                  {item.outcome === 'updated' && (
                    <span className="muted"> — in your plan: raises copies or importance</span>
                  )}
                </label>
              </li>
            );
          })}
        </ul>
      )}
      <div className="toolbar">
        <div className="toolbar__spacer" />
        <button
          type="button"
          className="button--quiet"
          data-testid="import-cancel"
          onClick={onCancel}
        >
          Cancel
        </button>
        <button
          type="button"
          data-testid="import-confirm"
          disabled={chosen.length === 0}
          onClick={() => onImport(chosen)}
        >
          Import {chosen.length}
        </button>
      </div>
    </section>
  );
}
