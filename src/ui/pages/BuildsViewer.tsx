import { useMemo, useState } from 'react';
import { buildAvailability, indexPool } from '../../core/builder/availability.ts';
import { type Build, buildHeroes } from '../../core/builds/builds.ts';
import { heroName } from '../../core/catalog/catalog.ts';
import { isAbortError } from '../../storage/files.ts';
import { AvailabilityNote } from '../builder/Availability.tsx';
import { PoolArea } from '../builder/PoolArea.tsx';
import { entryName, usePool } from '../builder/usePool.ts';
import { BuildTable, type SlotNote } from '../components/BuildTable.tsx';
import { exportBuildsFile } from '../primary/exportBuilds.ts';
import { usePrimarySource } from '../useLoadedFile.ts';

const ALL = '__all__';

/** Goal 1: show every build of a save (or builds file) and export them to JSON. */
export function BuildsViewer() {
  const source = usePrimarySource();
  const { characters, selected } = source;
  const [message, setMessage] = useState<string | null>(null);
  const [exportKey, setExportKey] = useState<string | null>(null);
  // Nightfarer filter; kept when switching characters, ignored where that nightfarer has no builds.
  const [hero, setHero] = useState<number | null>(null);
  const builds = selected?.builds ?? [];
  const heroes = buildHeroes(builds);
  const shownHero = heroes.some((h) => h.heroId === hero) ? hero : null;
  const shown = shownHero === null ? builds : builds.filter((b) => b.heroId === shownHero);

  // Which loaded saves have each relic (the same relic pool as the Builder).
  const poolState = usePool();
  const { pool, entries } = poolState;
  const index = useMemo(() => indexPool(pool), [pool]);
  const hasPool = entries.some((e) => e.status === 'loaded');
  const slotNote = useMemo((): SlotNote | undefined => {
    if (!hasPool) return undefined;
    const perBuild = new WeakMap<Build, ReturnType<typeof buildAvailability>>();
    return (build, slot) => {
      let list = perBuild.get(build);
      if (!list) {
        list = buildAvailability(build.relics, index);
        perBuild.set(build, list);
      }
      const availability = list[slot];
      return availability ? (
        <AvailabilityNote availability={availability} sourceName={(id) => entryName(entries, id)} />
      ) : null;
    };
  }, [hasPool, index, entries]);

  const exportChoice = exportKey ?? selected?.key ?? ALL;
  const exported =
    exportChoice === ALL ? characters : characters.filter((c) => c.key === exportChoice);
  const exportLabel = exportChoice === ALL ? 'all' : (exported[0]?.label ?? '');

  const exportJson = async () => {
    try {
      const n = await exportBuildsFile(exported, exportLabel);
      setMessage(`Exported ${n} builds.`);
    } catch (err) {
      if (!isAbortError(err)) setMessage(`Export failed: ${(err as Error).message}`);
    }
  };

  return (
    <>
      <p className="intro">
        All saved builds of the <b>Primary Save File</b>'s character (open a save or a builds file
        at the top, and pick the character there). Export them as a builds file (.jsl2) to back them
        up or send them to a friend: it opens anywhere a save does. Add saves to the{' '}
        <b>relic pool</b> (shared with the Builder) to see under each relic which saves have it.
      </p>
      <PoolArea state={poolState} />
      {!selected && (
        <p className="muted" data-testid="viewer-empty">
          Drop a save or a .jsl2 builds file on <b>Primary Save File</b> at the top.
        </p>
      )}
      {message && (
        <p className="message" data-testid="message">
          {message}
        </p>
      )}

      {selected && (
        <section className="builds-section">
          <div className="toolbar">
            {heroes.length > 1 && (
              <label className="field">
                <span>Nightfarer</span>
                <select
                  data-testid="hero-filter"
                  value={shownHero ?? ''}
                  onChange={(e) => setHero(e.target.value === '' ? null : Number(e.target.value))}
                >
                  <option value="">All · {builds.length} builds</option>
                  {heroes.map((h) => (
                    <option key={h.heroId} value={h.heroId}>
                      {heroName(h.heroId)} · {h.count}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {shownHero !== null && (
              <span className="muted" data-testid="hero-shown">
                Showing {shown.length} of {builds.length} builds
              </span>
            )}
            <div className="toolbar__spacer" />
            <label className="field">
              <span>Export</span>
              <select
                data-testid="export-character"
                value={exportChoice}
                onChange={(e) => setExportKey(e.target.value)}
              >
                {characters.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.label}
                  </option>
                ))}
                {characters.length > 1 && <option value={ALL}>All characters</option>}
              </select>
            </label>
            <button type="button" onClick={exportJson} disabled={exported.length === 0}>
              Export builds (.jsl2)
            </button>
          </div>
          <BuildTable builds={shown} {...(slotNote ? { slotNote } : {})} />
        </section>
      )}
    </>
  );
}
