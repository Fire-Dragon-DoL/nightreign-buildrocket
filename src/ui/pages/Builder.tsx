import { useCallback, useMemo, useState } from 'react';
import { nextEmptySlot, type VesselFit } from '../../core/builder/fit.ts';
import type { PoolRelic } from '../../core/builder/pool.ts';
import type { Build } from '../../core/builds/builds.ts';
import { toBuildsDocument } from '../../core/builds/builds-json.ts';
import { catalog, heroName, vesselName } from '../../core/catalog/catalog.ts';
import { buildEffectIndex } from '../../core/sell/effects.ts';
import { BUILDS_FILE_TYPE, isAbortError, saveTextFile } from '../../storage/files.ts';
import { PoolArea } from '../builder/PoolArea.tsx';
import { emptyRelicsFirst, RelicsFirst, type RelicsFirstState } from '../builder/RelicsFirst.tsx';
import { type DraftBuild, emptyDraft, Traditional } from '../builder/Traditional.tsx';
import { usePool } from '../builder/usePool.ts';
import { BuildTable } from '../components/BuildTable.tsx';
import { BUILDS_EXTENSION } from '../primary/exportBuilds.ts';

type Tab = 'traditional' | 'first';

/**
 * Builder: make builds from the relics of one or more saves. Traditional (nightfarer → chalice →
 * a relic per slot) or Relics-first (pick relics, find the chalices that hold them). Finished
 * builds are collected and exported as a builds file (.jsl2).
 */
export function Builder() {
  const poolState = usePool();
  const { pool, entries } = poolState;
  const index = useMemo(() => buildEffectIndex(), []);
  const [tab, setTab] = useState<Tab>('traditional');
  const [draft, setDraftState] = useState<DraftBuild>(emptyDraft);
  const [first, setFirstState] = useState<RelicsFirstState>(emptyRelicsFirst);
  const [builds, setBuilds] = useState<Build[]>([]);
  const [message, setMessage] = useState<string | null>(null);

  const setDraft = useCallback((fn: (d: DraftBuild) => DraftBuild) => setDraftState(fn), []);
  const setFirst = useCallback(
    (fn: (s: RelicsFirstState) => RelicsFirstState) => setFirstState(fn),
    [],
  );

  const byId = useMemo(() => new Map(pool.relics.map((r) => [r.id, r])), [pool]);
  const relicOf = useCallback((id: string): PoolRelic | undefined => byId.get(id), [byId]);
  const sourceName = useCallback(
    (source: string) => entries.find((e) => e.id === source)?.fileName ?? '?',
    [entries],
  );

  const openInTraditional = (heroId: number, fit: VesselFit) => {
    setDraftState((d) => ({
      ...d,
      heroId,
      vesselId: fit.vesselId,
      slots: [...fit.slots],
      active: nextEmptySlot(fit.slots, -1),
    }));
    setTab('traditional');
  };

  const exportBuilds = async () => {
    try {
      const doc = toBuildsDocument(builds);
      await saveTextFile(
        JSON.stringify(doc, null, 2),
        `nightreign-builder${BUILDS_EXTENSION}`,
        BUILDS_FILE_TYPE,
      );
      setMessage(`Exported ${builds.length} build${builds.length === 1 ? '' : 's'}.`);
    } catch (err) {
      if (!isAbortError(err)) setMessage(`Export failed: ${(err as Error).message}`);
    }
  };

  return (
    <>
      <p className="intro">
        Make builds from the relics of one or more saves. The <b>Primary Save File</b> joins the
        pool by itself; add more saves below. <b>Traditional</b>: choose the nightfarer, the
        chalice, then a relic for each slot. <b>Relics-first</b>: pick the relics you want and see
        which chalices hold them.
      </p>
      <PoolArea state={poolState} />

      <nav className="tabs" aria-label="Builder modes">
        <button
          type="button"
          className="tabs__item"
          aria-pressed={tab === 'traditional'}
          data-testid="builder-tab-traditional"
          onClick={() => setTab('traditional')}
        >
          Traditional
        </button>
        <button
          type="button"
          className="tabs__item"
          aria-pressed={tab === 'first'}
          data-testid="builder-tab-first"
          onClick={() => setTab('first')}
        >
          Relics-first
        </button>
      </nav>

      {/* Both stay mounted (hidden) so searches and picks survive switching. */}
      <div hidden={tab !== 'traditional'}>
        <Traditional
          draft={draft}
          setDraft={setDraft}
          relics={pool.relics}
          relicOf={relicOf}
          sourceName={sourceName}
          index={index}
          onSave={(build) => {
            setBuilds((list) => [...list, build]);
            setMessage(`Added "${build.name}" to the export list.`);
          }}
        />
      </div>
      <div hidden={tab !== 'first'}>
        <RelicsFirst
          state={first}
          setState={setFirst}
          relics={pool.relics}
          relicOf={relicOf}
          sourceName={sourceName}
          index={index}
          onOpen={openInTraditional}
        />
      </div>

      {message && (
        <p className="message" data-testid="builder-message">
          {message}
        </p>
      )}
      {builds.length > 0 && (
        <section className="builder-export" data-testid="builder-export">
          <div className="toolbar">
            <h3>Export list</h3>
            <div className="toolbar__spacer" />
            <button type="button" data-testid="builder-export-button" onClick={exportBuilds}>
              Export {builds.length} build{builds.length === 1 ? '' : 's'} (.jsl2)
            </button>
          </div>
          <ul className="builder-export__list">
            {builds.map((b, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: list order is the identity
              <li key={i} data-testid="builder-export-item">
                <b>{b.name}</b>{' '}
                <span className="muted">
                  {heroName(b.heroId)} ·{' '}
                  {catalog().vessel(b.vesselId) ? vesselName(b.vesselId) : ''} ·{' '}
                  {b.relics.filter(Boolean).length}/6 relics
                </span>{' '}
                <button
                  type="button"
                  className="button--quiet"
                  aria-label={`Remove ${b.name}`}
                  onClick={() => setBuilds((list) => list.filter((_, j) => j !== i))}
                >
                  ✕
                </button>
              </li>
            ))}
          </ul>
          <BuildTable builds={builds} />
        </section>
      )}
    </>
  );
}
