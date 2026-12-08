import { useEffect, useMemo, useRef, useState } from 'react';
import { buildPool, type Pool } from '../../core/builder/pool.ts';
import type { LoadedFile } from '../../core/builds/load-file.ts';
import { saveWorker } from '../../worker/client.ts';
import { usePrimarySource } from '../useLoadedFile.ts';

/** One save (or builds file) in the Builder's relic pool. */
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

let nextId = 1;

/** The character of an entry whose relics count. */
export const entryCharacter = (e: PoolEntry) =>
  e.file?.characters.find((c) => c.key === e.characterKey) ?? e.file?.characters[0];

/**
 * The Builder's pool of saves: files dropped on it, plus the header's Primary Save File (added
 * when it loads, replaced when another one loads, removable like the others).
 */
export function usePool(): PoolState {
  const [entries, setEntries] = useState<PoolEntry[]>([]);
  const primary = usePrimarySource();
  // Primary files removed by the user: not added back until another file is loaded there.
  const dismissed = useRef(new WeakSet<LoadedFile>());

  const { state } = primary;
  const primaryFile = state.status === 'loaded' ? state.file : undefined;
  const selectedKey = primary.selected?.key ?? null;
  useEffect(() => {
    if (state.status !== 'loaded' || !primaryFile || dismissed.current.has(primaryFile)) return;
    setEntries((list) => {
      if (list.some((e) => e.file === primaryFile)) return list;
      const entry: PoolEntry = {
        id: `p${nextId++}`,
        fileName: state.fileName,
        lastModified: state.lastModified,
        fromPrimary: true,
        status: 'loaded',
        file: primaryFile,
        characterKey: selectedKey,
        excludeIdentical: false,
      };
      // Replaces the previous header file where it was; otherwise goes first.
      const at = list.findIndex((e) => e.fromPrimary);
      if (at < 0) return [entry, ...list];
      const next = [...list];
      next[at] = { ...entry, excludeIdentical: list[at]?.excludeIdentical ?? false };
      return next;
    });
  }, [state, primaryFile, selectedKey]);

  const update = (id: string, patch: Partial<PoolEntry>) =>
    setEntries((list) => list.map((e) => (e.id === id ? { ...e, ...patch } : e)));

  const add = (files: File[]) => {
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
  };

  const remove = (id: string) =>
    setEntries((list) => {
      const gone = list.find((e) => e.id === id);
      if (gone?.fromPrimary && gone.file) dismissed.current.add(gone.file);
      return list.filter((e) => e.id !== id);
    });

  const pool = useMemo(
    () =>
      buildPool(
        entries.flatMap((e) => {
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
      ),
    [entries],
  );

  return {
    entries,
    pool,
    add,
    remove,
    setExclude: (id, on) => update(id, { excludeIdentical: on }),
    setCharacter: (id, key) => update(id, { characterKey: key }),
  };
}
