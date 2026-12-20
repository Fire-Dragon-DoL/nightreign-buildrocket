import type { RelicAvailability } from '../../core/builder/availability.ts';

/**
 * Under a build's relic: the saves of the pool that have it, with copies ("NR0000.co2 ×2 ·
 * wife.sl2"), a red mark when none has it, and a warning when the build needs more copies than
 * the pool has.
 */
export function AvailabilityNote({
  availability,
  sourceName,
}: {
  availability: RelicAvailability;
  sourceName: (source: string) => string;
}) {
  const { sources, have, need } = availability;
  if (sources.length === 0) {
    return (
      <div className="availability availability--missing" data-testid="availability">
        In no loaded save
      </div>
    );
  }
  return (
    <div className="availability" data-testid="availability">
      {sources.map((s, i) => (
        <span key={s.source} className="availability__source" data-testid="availability-source">
          {i > 0 && ' · '}
          {sourceName(s.source)}
          {s.count > 1 && ` ×${s.count}`}
        </span>
      ))}
      {have < need && (
        <span className="availability__short" data-testid="availability-short">
          {' '}
          — needs {need}, has {have}
        </span>
      )}
    </div>
  );
}
