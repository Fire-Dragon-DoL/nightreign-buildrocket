import { useState } from 'react';
import type { PoolRelic } from '../../core/builder/pool.ts';
import { RelicCell, RelicEffects } from '../components/RelicParts.tsx';

/** Rows shown before "Show more" (a pool of several saves has thousands of relics). */
const PAGE = 100;

/**
 * Pool relics as rows, each with a button (pick / place / remove). Shows where each came from
 * and the favorite star.
 */
export function RelicList({
  relics,
  sourceName,
  action,
  isOn,
  isOutlined,
  disabled,
  onClick,
  empty,
}: {
  relics: PoolRelic[];
  sourceName: (source: string) => string;
  /** Button text for a relic (e.g. "Use", "Pick", "Remove"). */
  action: (relic: PoolRelic) => string;
  /** Highlight (e.g. already picked). */
  isOn?: (relic: PoolRelic) => boolean;
  /** Outline (e.g. would still fit a chalice with the picked ones). */
  isOutlined?: (relic: PoolRelic) => boolean;
  /** Why the button is off, or null when it's on. */
  disabled?: (relic: PoolRelic) => string | null;
  onClick: (relic: PoolRelic) => void;
  empty: string;
}) {
  const [shown, setShown] = useState(PAGE);
  if (relics.length === 0) return <p className="muted">{empty}</p>;
  return (
    <>
      <table className="relic-list" data-testid="relic-list">
        <tbody>
          {relics.slice(0, shown).map((relic) => {
            const why = disabled?.(relic) ?? null;
            return (
              <tr
                key={relic.id}
                className={
                  [
                    isOn?.(relic) && 'relic-list__row--on',
                    isOutlined?.(relic) && 'relic-list__row--fits',
                  ]
                    .filter(Boolean)
                    .join(' ') || undefined
                }
                data-testid="relic-row"
              >
                <td>
                  <button
                    type="button"
                    data-testid="relic-action"
                    disabled={why !== null}
                    title={why ?? undefined}
                    onClick={() => onClick(relic)}
                  >
                    {action(relic)}
                  </button>
                </td>
                <RelicCell relic={relic.spec} />
                <td>
                  <RelicEffects relic={relic.spec} />
                </td>
                <td className="relic-list__meta muted">
                  {relic.favorite && (
                    <span className="relic-list__star" title="Favorite in game">
                      ★{' '}
                    </span>
                  )}
                  {relic.deep ? 'Deep' : 'Normal'} · {sourceName(relic.source)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {relics.length > shown && (
        <p>
          <button type="button" className="button--quiet" onClick={() => setShown(shown + PAGE)}>
            Show more ({relics.length - shown} left)
          </button>
        </p>
      )}
    </>
  );
}
