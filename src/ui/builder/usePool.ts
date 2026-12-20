import { useSyncExternalStore } from 'react';
import { buildPool, type Pool } from '../../core/builder/pool.ts';
import type { LoadedFile } from '../../core/builds/load-file.ts';
import { saveWorker } from '../../worker/client.ts';
import { primarySource } from '../useLoadedFile.ts';

/** One save (or builds file) in the relic pool. */
export interface PoolEntry {
  id: string;
  fileName: string;
  /** File's last modified time (ms since epoch). */
  lastModified: number;
  /** Came from the Primary Save File in the header (it follows the header). */
  fromPrimary: boolean;
  status: 'loading' | 'loaded' | 'error';
  file?: LoadedFile;
  error?: string;
  /** Which character's relics count (saves have several). */
  characterKey: string | null;
  /** Skip relics the entries above already put in the pool. */
  excludeIdentical: boolean;
}

export interface PoolState {
  entries: PoolEntry[];
  pool: Pool;
  add: (files: File[]) => void;
  remove: (id: string) => void;
  setExclude: (id: string, on: boolean) => void;
  setCharacter: (id: string, key: string) => void;
}

/** The character of an entry whose relics count. */
export const entryCharacter = (e: PoolEntry) =>
  e.file?.characters.find((c) => c.key === e.characterKey) ?? e.file?.characters[0];

/** Name to show for an entry's file ("?" when the entry is gone). */
export const entryName = (entries: PoolEntry[], id: string): string =>
  entries.find((e) => e.id === id)?.fileName ?? '?';

let nextId = 1;
let entries: PoolEntry[] = [];
// Primary files removed by the user: not added back until another file is loaded there.
const dismissed = new WeakSet<LoadedFile>();
const listeners = new Set<() => void>();

const computePool = (list: PoolEntry[]): Pool =>
  buildPool(
    list.flatMap((e) => {
      const character = entryCharacter(e);
      if (e.status !== 'loaded' || !character?.relics) return [];
      return [
        {
          id: e.id,
          relics: character.relics,
          favorites: character.favorites,
          excludeIdentical: e.excludeIdentical,
        },
      ];
    }),
  );

const setEntries = (fn: (list: PoolEntry[]) => PoolEntry[]) => {
  const next = fn(entries);
  if (next === entries) return;
  entries = next;
  snapshot = makeSnapshot();
  for (const l of listeners) l();
};

const update = (id: string, patch: Partial<PoolEntry>) =>
  setEntries((list) => list.map((e) => (e.id === id ? { ...e, ...patch } : e)));

function add(files: File[]): void {
  for (const file of files) {
    const id = `f${nextId++}`;
    setEntries((list) => [
      ...list,
      {
        id,
        fileName: file.name,
        lastModified: file.lastModified,
        fromPrimary: false,
        status: 'loading',
        characterKey: null,
        excludeIdentical: false,
      },
    ]);
    file
      .arrayBuffer()
      .then((bytes) => saveWorker.loadFile(bytes))
      .then(
        ({ file: loaded }) => update(id, { status: 'loaded', file: loaded }),
        (err: unknown) =>
          update(id, {
            status: 'error',
            error: err instanceof Error ? err.message : String(err),
          }),
      );
  }
}

function remove(id: string): void {
  setEntries((list) => {
    const gone = list.find((e) => e.id === id);
    if (gone?.fromPrimary && gone.file) dismissed.add(gone.file);
    return list.filter((e) => e.id !== id);
  });
}

const makeSnapshot = (): PoolState => ({
  entries,
  pool: computePool(entries),
  add,
  remove,
  setExclude: (id, on) => update(id, { excludeIdentical: on }),
  setCharacter: (id, key) => update(id, { characterKey: key }),
});
let snapshot = makeSnapshot();

/**
 * The header's Primary Save File joins the pool when it loads (first, or in place of the previous
 * header file), with the character picked in the header. Removed with ✕, it stays out until
 * another file is loaded there.
 */
function followPrimary(): void {
  const { state, selected } = primarySource.get();
  if (state.status !== 'loaded' || dismissed.has(state.file)) return;
  const primaryFile = state.file;
  setEntries((list) => {
    if (list.some((e) => e.file === primaryFile)) return list;
    const entry: PoolEntry = {
      id: `p${nextId++}`,
      fileName: state.fileName,
      lastModified: state.lastModified,
      fromPrimary: true,
      status: 'loaded',
      file: primaryFile,
      characterKey: selected?.key ?? null,
      excludeIdentical: false,
    };
    const at = list.findIndex((e) => e.fromPrimary);
    if (at < 0) return [entry, ...list];
    const next = [...list];
    next[at] = { ...entry, excludeIdentical: list[at]?.excludeIdentical ?? false };
    return next;
  });
}
primarySource.subscribe(followPrimary);
followPrimary();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/**
 * The relic pool shared by the Builder and the Builds Viewer: saves dropped on either page, plus
 * the header's Primary Save File. Lives outside React, so both pages see the same list.
 */
export const usePool = (): PoolState => useSyncExternalStore(subscribe, () => snapshot);
