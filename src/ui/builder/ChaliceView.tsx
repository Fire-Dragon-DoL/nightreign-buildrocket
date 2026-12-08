import { vesselSlots } from '../../core/builder/fit.ts';
import type { PoolRelic } from '../../core/builder/pool.ts';
import { RELIC_COLOR_NAMES, type VesselInfo, vesselName } from '../../core/catalog/catalog.ts';
import { GameIcon } from '../components/GameIcon.tsx';
import { colorClass, RelicCell, RelicEffects } from '../components/RelicParts.tsx';
import { vesselIcon } from '../icons.ts';

const SLOT_LABELS = ['1', '2', '3', 'D1', 'D2', 'D3'];

/** "Deep red slot", "Any-color slot". */
export function slotText(vessel: VesselInfo, slot: number): string {
  const need = vesselSlots(vessel)[slot];
  if (!need) return '';
  const color = RELIC_COLOR_NAMES[need.color];
  return `${need.deep ? 'Deep of Night' : 'normal'} ${color === 'Any' ? 'any-color' : color.toLowerCase()} slot ${SLOT_LABELS[slot]}`;
}

/**
 * A chalice's 6 slots (3 normal, 3 deep) with the relics in them. With `onSelect`, a slot is
 * clicked to fill it; with `onClear`, a placed relic can be taken out.
 */
export function ChaliceView({
  vessel,
  slots,
  relicOf,
  active,
  onSelect,
  onClear,
  testId,
}: {
  vessel: VesselInfo;
  slots: (string | null)[];
  relicOf: (id: string) => PoolRelic | undefined;
  active?: number | null;
  onSelect?: (slot: number) => void;
  onClear?: (slot: number) => void;
  testId?: string;
}) {
  const needs = vesselSlots(vessel);
  return (
    <article className="build chalice" data-testid={testId ?? 'chalice'}>
      <header className="build__header named">
        <GameIcon src={vesselIcon(vessel.id)} />
        <span className="build__name">{vesselName(vessel.id)}</span>
      </header>
      <table className="build__relics">
        <tbody>
          {needs.map((need, slot) => {
            const id = slots[slot] ?? null;
            const relic = id === null ? undefined : relicOf(id);
            const label = SLOT_LABELS[slot];
            return (
              <tr
                // biome-ignore lint/suspicious/noArrayIndexKey: slots are positional
                key={slot}
                className={active === slot ? 'chalice__slot--active' : undefined}
                data-testid="chalice-slot"
              >
                <td className={`build__slot slot--${colorClass(need.color)}`}>
                  {onSelect ? (
                    <button
                      type="button"
                      className="chalice__pick"
                      title={`Choose a relic for the ${slotText(vessel, slot)}`}
                      data-testid="chalice-slot-pick"
                      aria-pressed={active === slot}
                      onClick={() => onSelect(slot)}
                    >
                      {label}
                    </button>
                  ) : (
                    label
                  )}
                </td>
                {relic ? (
                  <>
                    <RelicCell relic={relic.spec} />
                    <td>
                      <RelicEffects relic={relic.spec} />
                    </td>
                    {onClear && (
                      <td>
                        <button
                          type="button"
                          className="button--quiet"
                          aria-label={`Take the relic out of slot ${label}`}
                          data-testid="chalice-slot-clear"
                          onClick={() => onClear(slot)}
                        >
                          ✕
                        </button>
                      </td>
                    )}
                  </>
                ) : (
                  <td className="build__empty" colSpan={onClear ? 3 : 2}>
                    {id !== null ? (
                      'relic no longer in the pool'
                    ) : onSelect ? (
                      <button
                        type="button"
                        className="button--quiet"
                        data-testid="chalice-slot-empty"
                        onClick={() => onSelect(slot)}
                      >
                        empty: choose a relic
                      </button>
                    ) : (
                      'empty'
                    )}
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </article>
  );
}
