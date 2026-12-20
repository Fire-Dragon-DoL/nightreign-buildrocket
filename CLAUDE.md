# CLAUDE.md

Conventions for working on Nightreign Buildrocket. Read README.md for what the
project is and docs/save-format.md before touching `src/core/save/`.

## Working mode

- Work autonomously. Commit and push straight to `main` (no PRs) once checks pass.
- Before pushing: `pnpm check` (lint, typecheck, unit, build, e2e) must pass.
- Package manager is **pnpm**. Never commit `package-lock.json` / `yarn.lock`.

## Commits

- [Conventional Commits](https://www.conventionalcommits.org/), enforced by
  commitlint (`.husky/commit-msg`). Format: `type(scope): summary`, imperative,
  lower case, no trailing period.
- Types: `feat`, `fix`, `perf`, `refactor`, `test`, `docs`, `build`, `ci`,
  `chore`, `style`, `revert`. Breaking change: `feat(scope)!: …`.
- Scopes (see `commitlint.config.js`): `save`, `catalog`, `builds`, `compare`,
  `sell`, `picks`, `builder`, `worker`, `storage`, `ui`, `build`, `ci`, `deps`, `release`, `docs`, `test`.
- One logical change per commit. `feat`/`fix`/`perf` commits become release
  notes, so write the summary for users.

## Hard constraints

- **Output is ONE HTML file** (`dist/index.html`) that works over `file://` in
  Chrome. No CDN links, no `fetch()` of local assets, no code splitting, no
  separate asset files. Everything is bundled inline.
- **Workers:** import as `./x.ts?worker&inline` and keep `worker.format: 'iife'`
  in `vite.config.ts`. Module workers from `blob:null` do not start on
  `file://`.
- **Heavy work never runs on the UI thread.** File parsing, comparisons and
  planning go through the worker (`src/worker/`). Transfer `ArrayBuffer`s
  instead of copying them.
- **User data is saved to files on disk** via the File System Access API
  (`src/storage/files.ts`). Never `localStorage`/`sessionStorage`. IndexedDB is
  only for remembering `FileSystemFileHandle`s (`src/storage/handle-store.ts`).
- **Chrome only.** Chrome-only APIs are fine; feature-detect and degrade if cheap.
- **Real save files are never committed** (they contain a Steam id). They live in
  `test/fixtures/local/` (gitignored) or are passed with `NR_SAVE_FILE`.

## Architecture

Three features (builds, compare, sell planner) share most logic, so keep it in
reusable modules:

- `src/core/**`: pure TypeScript with **no DOM and no React**. Must run in the
  worker, in Node and in tests. Each folder has an `index.ts` public API.
  - `binary/`: byte helpers. `save/`: save reader. `catalog/`: game data.
    `builds/`: builds + JSON format. New features get their own folder
    (e.g. `core/compare/`, `core/sell/`, `core/picks/`, `core/builder/`) built on `save`,
    `catalog`, `builds`.
- `src/worker/`: the worker entry and a typed request/response protocol.
  New heavy operations = a new message type in `protocol.ts`.
- `src/storage/`: file system access. `src/ui/`: React only; no parsing logic.
- Dependency direction: `ui → worker/storage → core`. `core` imports nothing outside `core`.
- Data crossing the worker boundary or written to JSON must be plain data
  (no classes, no `bigint`, no `Map`). See `src/core/save/types.ts`.
- Exported JSON formats carry `format` + `version` fields (see `builds-json.ts`).
  Bump the version on breaking changes and keep reading old versions.
- Relics are matched across saves by **content**, never by handle: handles only
  mean something inside one save. `specKey` = exact item + effects + curses;
  `matchKey` = what the relic does (color, normal/deep, effects + curses, any
  order), so look-alikes with another name/icon count as the same relic (Relics Diff).
- Platform support: new save platforms are a new `ContainerReader` producing
  entries in the PC decrypted layout (`src/core/save/container.ts`).

## Game rules (verified by the owner)

- One relic can be equipped in **several presets (builds) at once**: presets
  share relics, they don't consume them.
- A single build **cannot use the same relic twice**: two identical relics in
  one build need two copies.
- So the copies of a relic needed for a set of builds = the most copies any
  **single** build uses (`core/compare/missing.ts`), never the sum.

## Code style

- TypeScript strict (`noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`).
  Use `.ts`/`.tsx` extensions in relative imports.
- Biome formats and lints (`pnpm lint:fix`). Single quotes, 2 spaces, 100 cols.
- Binary parsing: name every offset in `format.ts` and document it in
  `docs/save-format.md`. In hot loops use the `DataView` helpers in
  `core/binary/bytes.ts`; avoid per-record allocations and copies (`subarray`, not `slice`).
- Fail loudly with `SaveFormatError` when a layout sanity check fails, rather
  than returning garbage.

## Tests

- **Unit (Vitest):** colocated `*.test.ts` next to the source. Save parsing is
  tested with synthetic saves from `test/helpers/save-builder.ts`. Extend the
  builder when the parser learns new fields.
- **Real save:** `test/real-save.test.ts` checks invariants that hold for any
  healthy save. It is skipped when no save is provided. Never assert
  values specific to one person's save.
- **E2E (Playwright):** `e2e/*.spec.ts` run against the **built**
  `dist/index.html` over `file://` with Google Chrome (`channel: 'chrome'`).
  Run `pnpm build` first. Use `<input type=file>` + `setInputFiles` to load
  files; stub `window.showSaveFilePicker` to capture written files.
- Every feature gets unit tests for its `core` logic and at least one e2e
  path through the UI.

## Licensing and game data

- The project is AGPL-3.0 (`LICENSE`). Dependencies and bundled data must be
  AGPL-compatible (MIT, BSD, Apache-2.0, LGPL, GPL-3.0, AGPL-3.0 are fine);
  check the license before adding any.
- If something we need is only available under an incompatible license, or
  must not be published, look for a compatible alternative first (another
  source, or generating it ourselves from the game's files). Changing the
  project's license or making the repository private are acceptable to the
  owner, but only as a last resort: propose them and let the owner decide.
- Game data lives in `data/game/` (see its README) and is committed.
  `relic_effects.json` (names) keeps its license file `relic_effects.LICENSE`
  next to it. `relic_effects_allowlist.json` and `icons.json` are generated
  from the game's files by `tools/game-data/extract.py`; regenerate them after
  a game patch instead of editing them by hand.
- Format knowledge may come from community projects, but never copy code or
  data from projects whose license does not allow it (e.g. GPL tools: take
  facts such as offsets and keys, write the code ourselves).

## Releasing

`pnpm release <patch|minor|major>` from a clean, synced `main`, with `gh` (see
README). The owner has no local development environment: Claude runs releases
when asked. The script builds the app into `docs/index.html` (served by GitHub
Pages from `main` `/docs`), commits it with the version bump and pushes `main`;
don't edit or refresh that file outside a release (each copy is ~3 MB of
history). It then creates the GitHub release (and its tag) through the REST API.
Claude's sessions may not push tags or create releases: the script then prints
the steps for the owner to create the release on github.com (notes in
`release/notes-vX.Y.Z.md`, file in `release/`); send them both. CI on GitHub
Actions only runs checks.
