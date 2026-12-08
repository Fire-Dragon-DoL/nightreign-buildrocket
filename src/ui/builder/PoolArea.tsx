import { useId, useState } from 'react';
import { SAVE_OR_BUILDS_ACCEPT } from '../../storage/files.ts';
import { ProgressBar } from '../components/ProgressBar.tsx';
import { entryCharacter, type PoolState } from './usePool.ts';

const pad = (n: number) => String(n).padStart(2, '0');

/** Local date and time down to the second: 2026-12-07 22:30:05. */
export function fileTime(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(
    d.getMinutes(),
  )}:${pad(d.getSeconds())}`;
}

/**
 * The Builder's relic pool: drop (or click to add) any number of saves, each adds its relics.
 * "Exclude identical relics" treats a save as derived from the ones above it (Relics Diff rules).
 */
export function PoolArea({ state }: { state: PoolState }) {
  const { entries, pool } = state;
  const id = useId();
  const [over, setOver] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const addFiles = (files: File[]) => {
    const plans = files.filter((f) => /\.(rnp|rsp)$/i.test(f.name));
    const saves = files.filter((f) => !plans.includes(f));
    setMessage(
      plans.length > 0
        ? `Not added: ${plans.map((f) => f.name).join(', ')} (plans go in Relic Needs Plan at the top).`
        : null,
    );
    if (saves.length > 0) state.add(saves);
  };

  return (
    <section className="pool" data-testid="builder-pool">
      <label
        htmlFor={id}
        className={`pool__drop${over ? ' pool__drop--over' : ''}`}
        onDragOver={(e) => {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'copy';
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          addFiles(Array.from(e.dataTransfer.files));
        }}
      >
        <b>Relic pool</b>
        <span className="muted">
          Drop saves here (several at once is fine) or click to add them. Each adds its relics.
          {pool.relics.length > 0 && ` ${pool.relics.length} relics in the pool.`}
        </span>
        <input
          id={id}
          type="file"
          multiple
          hidden
          accept={SAVE_OR_BUILDS_ACCEPT}
          data-testid="builder-pool-input"
          onChange={(e) => {
            addFiles(Array.from(e.target.files ?? []));
            e.target.value = '';
          }}
        />
      </label>
      {message && <p className="error">{message}</p>}
      {entries.length > 0 && (
        <ul className="pool__list">
          {entries.map((entry, i) => {
            const counts = pool.counts[entry.id];
            const character = entryCharacter(entry);
            const characters = entry.file?.characters ?? [];
            return (
              <li key={entry.id} className="pool__entry" data-testid="builder-pool-entry">
                <button
                  type="button"
                  className="button--quiet pool__remove"
                  aria-label={`Remove ${entry.fileName}`}
                  title="Remove from the pool"
                  data-testid="builder-pool-remove"
                  onClick={() => state.remove(entry.id)}
                >
                  ✕
                </button>
                <span className="pool__name">
                  <b data-testid="builder-pool-name">{entry.fileName}</b>{' '}
                  <span className="muted" data-testid="builder-pool-time">
                    {fileTime(entry.lastModified)}
                  </span>
                  {entry.fromPrimary && <span className="muted"> · Primary Save File</span>}
                </span>
                {entry.status === 'loading' && <ProgressBar label="Reading…" />}
                {entry.status === 'error' && <span className="error">{entry.error}</span>}
                {entry.status === 'loaded' && characters.length > 1 && (
                  <select
                    aria-label="Character"
                    data-testid="builder-pool-character"
                    value={character?.key ?? ''}
                    onChange={(e) => state.setCharacter(entry.id, e.target.value)}
                  >
                    {characters.map((c) => (
                      <option key={c.key} value={c.key}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                )}
                {entry.status === 'loaded' && characters.length === 1 && (
                  <span className="muted">{character?.label}</span>
                )}
                {i > 0 && (
                  <label
                    className="pool__exclude"
                    title="Treat this save as derived from the ones above: relics the pool already has (same color, kind, effects and curses, any name or icon) are skipped, copy for copy"
                  >
                    <input
                      type="checkbox"
                      data-testid="builder-pool-exclude"
                      checked={entry.excludeIdentical}
                      onChange={(e) => state.setExclude(entry.id, e.target.checked)}
                    />{' '}
                    exclude identical relics
                  </label>
                )}
                {entry.status === 'loaded' && character?.relics === null && (
                  <span className="warning">This builds file has no relic list: adds nothing.</span>
                )}
                {counts && (
                  <span className="muted" data-testid="builder-pool-counts">
                    {counts.added} relic{counts.added === 1 ? '' : 's'}
                    {counts.skipped > 0 && `, ${counts.skipped} identical skipped`}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
