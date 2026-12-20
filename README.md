# Nightreign Buildrocket

A tool for **Elden Ring Nightreign** relic management that ships as **one HTML
file**. Download it, double-click it, and it runs in Google Chrome. No server,
no install, and your save never leaves your computer.

## Goals

1. **Builds:** read a save, extract every saved relic build, show it, export
   it as a builds file (`.jsl2`, JSON inside) and load it back.
2. **Missing relics:** take two saves (or `.jsl2` builds files), pick a
   "builds source" and a "relics pool" character, and list (on screen and as
   CSV) the relics the pool is missing to recreate the source's builds.
3. **Sell planner:** describe which effects you want to keep, how many copies
   per color and which combinations (optionally derived from your builds),
   and get a list of relics that are safe to sell.

Status: all three work: Builds Viewer, Relics Diff and Sell Planner, plus
Secondary Pool Picks (relics worth bringing over from another pool) and the
Builder (make builds from the relics of one or more saves).

## Using it

1. Download `nightreign-buildrocket-vX.Y.Z.html` from the
   [releases](https://github.com/Fire-Dragon-DoL/nightreign-buildrocket/releases),
   or use it online at https://fire-dragon-dol.github.io/nightreign-buildrocket/.
2. Open it in **Google Chrome** (other browsers are not supported).
3. Drop your save on **Primary Save File** at the top:
   `%APPDATA%\Nightreign\<steam id>\NR0000.sl2` (`NR0000.co2` with the
   Seamless Co-op mod), and pick the character there.

The **Primary Save File** and the **Relic Needs Plan** sit at the top of every
page, always ready to be replaced, and every page uses them. Anywhere the app
asks for a file, a save and a builds file exported by the app (`.jsl2`; older
`.json` exports open too) are interchangeable. _Export .jsl2_ (next to the
Primary Save File) saves the character's builds and every relic it owns, so a
friend can send you a `.jsl2` instead of their save. Drag a save (or `.jsl2`)
and a plan (`.rnp`) together anywhere on the page to load both at once (not on
the Builds Viewer and Builder pages, where dropped saves go to the relic pool).

**Builds Viewer:** every build of the Primary Save File's character, with a
_Nightfarer_ filter. Add saves to the **relic pool** (the same pool as the
Builder; the Primary Save File joins it by itself) to see under each relic of a
build which saves have it and how many copies (`NR0000.co2 ×2 · wife.sl2`),
_In no loaded save_ when none does, and _needs 2, has 1_ when a build uses more
copies than the pool has. _Exclude identical relics_ works as in the Builder.

**Relics Diff:** the builds come from the Primary Save File; open the save (or
`.jsl2`) whose relics you will use as _Secondary Save File_ and pick its
character. Relics match when they do the same thing (same color, normal or
Deep of Night, effects and curses), whatever their name or icon. A relic can sit in several presets, so it is
needed as many times as the single build using it most needs it. Each missing
relic lists the builds it blocks; untick builds you don't care about. _Export
CSV_ writes the list with names and ids (UTF-8, opens in Excel).

**Builder:** make builds from the relics of one or more saves. The Primary Save
File joins the relic pool by itself; drop more saves on the pool (each shows
its name and modified time; ✕ removes it). Tick _exclude identical relics_ on a
save derived from the ones above it (an older or newer copy of the same save):
relics the pool already has are skipped copy for copy, matched like Relics
Diff. _Traditional_: pick the nightfarer, the chalice, then click a slot and
choose a relic; only relics of the slot's kind and color are offered. Search by
up to 3 effects that must all be on the relic (AND), each with alternatives
(OR, e.g. Physical Attack Up or Affinity Attack Power), by text, or favorites
(★ in game) only. An effect counts at its level or higher unless set to
_only_. _Relics-first_: pick the nightfarer and up to 3 normal + 3 Deep of
Night relics; the Builder shows the chalices that hold them all, or the ones
that hold the most and which relics don't fit, and _Open in Traditional_
finishes one. Finished builds go to an export list saved as a `.jsl2` builds
file.

[![Video: the Builder's Relics-first mode (4 min, click to play)](docs/media/builder-relics-first.jpg)](https://fire-dragon-dol.github.io/nightreign-buildrocket/media/builder-relics-first.mp4)

_Video: Relics-first with two saves in the pool, searching by effects and
picking relics that fit a chalice (4 min, no sound;
[download](docs/media/builder-relics-first.mp4))._

**Relic needs plan and Needs Config:** one plan (`.rnp`) says what you want to
keep, for the whole app. The bar at the top of every page shows the open plan,
with _Save_, _Save as…_ and _New_; drop a plan on it (or click it) to open
another. In Chrome, _Save_ writes back to the file you opened or last saved
(_Save as…_ always asks); other browsers download it each time. Plans saved
before the rename (`.rsp`) still open. Closing the tab with unsaved changes asks
first. A plan holds only effects and rules, never anything from your save.
_Needs Config_ (top right) edits it; owned counts and build seeding use the
Primary Save File:

- **Normal effects / Deep of Night:** give an effect an importance (Low,
  Normal, High, Must keep) and how many copies to keep, per color or in
  total. Higher levels count fully toward a lower-level need; lower levels
  stand in, at a discount, for copies you lack. Effects you don't configure
  are worth nothing. Deep of Night also lists curses: set how much each one
  bothers you by default (a _dealbreaker_ stops a relic from counting), or
  want them like any effect.
- **Needs & combos:** one list of single effects and combos (effects wanted on the same
  relic). Effects that stack with themselves accept lower levels by default; the highest
  you own is kept first. Plans from older versions with several groups still load.
  A combo is effects you want on the **same** relic; relics with
  more effects match too, partial matches are weak backups. Each combo member
  (and each single effect) can accept lower levels ("Physical Attack Up +1 or
  higher"); higher levels are kept first. A need's _Relics_ setting says
  whether normal relics, Deep of Night relics or both count (deep relics also
  roll many normal effects). Each need can
  tolerate curses the default says are dealbreakers.
- **Combo builder** (Needs & combos, and the popup from any results row):
  _All of_ (effects every combo has), _any of_ slots (any option counts toward
  the same copies) and _permutations of_ rows: one separate combo for each
  effect in the row, and for every combination with other permutation rows
  (Physical / Magic +4 × Frost +2 / +1 / +0 = 6 combos). Several levels of one
  effect in a row make each combo count that level only. It previews how many
  combos it will add, and sets copies, per color / in total and importance for
  all of them. One effect alone adds a single-effect need.
- **Stacking:** which levels stack in one build, from community data; change
  a family with a preset or a grid.
- **Seed from builds:** add what builds use to the list once (merged, copies = the most any
  single build uses), then edit it.

**Sell Planner:** uses the Primary Save File and the open plan. It lists every
relic you can sell, grouped by Deep/normal, color and
size, from risk 0 (safe) to 99, with why it's safe or what it would hurt, and
a suggested in-game search per group. Selling everything up to a given risk
is safe in the order shown. Relics the game won't let you sell aren't listed
but still count toward your needs. Relics nothing in your plan wants whose every
slot holds a good attribute are flagged _possible godroll_ (3 slots) or _possible
good roll_ (2 slots) and kept for review.

**Secondary Pool Picks:** the Primary Save File is the pool you play on
(_Relic Pool_); open another one (another character, or a friend's save or
`.jsl2`) as _Secondary Save File_ (the _Secondary Pool_). It uses the open plan
too. The
Secondary Pool is treated as a copy of the Relic Pool that drifted apart: each
Relic Pool relic sets aside one matching Secondary copy (same color, deep or
normal, slot count, effects and curses; the name doesn't matter) (2 red Fire +2 on the
left and 3 on the right leave 1 available), so only relics really earned on the
other side are considered. With the
Sell Planner's counting rules (colors must match, dealbreaker curses don't count,
lower levels are backups, relics the game won't sell count too), it lists:

- **Fills what you lack:** the fewest available relics that bring every need your
  Relic Pool is short of up to its copies, each with what it fills (have → with
  picks, wanted). Needs the Secondary Pool can't fill either stay marked short.
- **Upgrades:** available relics better than a copy your Relic Pool counts for a
  need that is already met: a higher level, or the same levels with milder curses.
- **Possible godrolls and good rolls:** relics your plan doesn't mention with 3
  good attributes together (godroll) or 2 (good roll), unless your Relic Pool
  has the same relic. Godrolls first.

Unique relics your Relic Pool already has are skipped. _Export CSV_ writes the
three lists with names and ids.
_Export CSV_ writes the list sorted by risk.

Only PC saves are supported for now.

## Terms

- **Good attribute:** a strong effect. As far as the tool can tell from the game
  data, an effect at the top level of its family (e.g. Physical Attack Up +4,
  not +3); relics with a curse you call a dealbreaker don't count.
- **Godroll:** a relic with **3** good attributes together.
- **Good roll:** a relic with **2** good attributes together.
- **Combo:** effects you want on the same relic (Needs Config). Combos usually
  describe good rolls or godrolls: a 2-slot combo is labelled _good roll_, a
  3-slot one _godroll_ (an "any of" slot counts as one).
- **Relic Needs Plan (`.rnp`):** what you want to keep: effects, combos, copies.
- **Primary / Secondary Save File:** a save or builds file (`.jsl2`); the primary
  one is used by every page, a secondary one by Relics Diff and Secondary Pool
  Picks.

## Tech stack

| Concern         | Choice                                   | Why                                                           |
| --------------- | ---------------------------------------- | ------------------------------------------------------------- |
| Language        | TypeScript (strict)                      | Typed binary parsing catches offset/shape mistakes.           |
| UI              | React 19                                 | Component ecosystem for tables, filters and comparisons.      |
| Styling         | Plain CSS                                | Small file, no runtime.                                       |
| Build           | Vite + `vite-plugin-singlefile`          | Inlines JS, CSS and the worker into one `index.html`.         |
| Unit tests      | Vitest                                   | Same transform pipeline as Vite, fast, native TS.             |
| E2E tests       | Playwright on Google Chrome              | Tests the built file over `file://`, exactly as users run it. |
| Lint/format     | Biome                                    | One fast tool instead of ESLint + Prettier.                   |
| Commits         | Conventional Commits, commitlint + husky | Readable history; release notes are generated from it.        |
| Package manager | pnpm                                     |                                                               |

Runtime constraints that shaped the design:

- **`file://`:** everything is inlined; no network, no lazy-loaded chunks.
- **Parsing off the UI thread:** save parsing runs in a Web Worker that is
  inlined as a _classic_ worker started from a Blob URL. Chrome refuses
  _module_ workers from `blob:null` on `file://`, and the e2e tests guard this.
- **Decryption:** WebCrypto AES-CBC, available in Chrome on `file://` and in
  the worker.
- **User data lives in real files** through the File System Access API
  (Chrome). Never `localStorage`. IndexedDB only remembers _file handles_ so
  a file can be reopened without a picker.

## Development

Requires Node 22+, pnpm 10 and Google Chrome.

```sh
pnpm install
pnpm dev          # dev server with hot reload
pnpm test         # unit tests
pnpm build        # -> dist/index.html (the whole app)
pnpm test:e2e     # e2e against dist/index.html over file:// (build first)
pnpm check        # everything: lint, types, unit, build, e2e
```

### Game data

`data/game/` holds relic, effect and vessel names, the relic roll rules and
the game icons, bundled into the HTML file. The roll rules and icons are
generated from the game's own files with `tools/game-data/extract.py`; rerun
it after a game patch (see `tools/game-data/README.md`).

### Testing with your own save

Real saves are **never committed** (they contain your Steam id). To run the
real-save tests, either:

- copy your save into `test/fixtures/local/` (gitignored), or
- `NR_SAVE_FILE=/path/to/NR0000.sl2 pnpm test`

Without one, those tests are skipped and everything else uses synthetic saves
generated by `test/helpers/save-builder.ts`.

### Releasing and deploying

GitHub Actions only runs checks (free for public repos). Releases are cut
with the GitHub CLI:

```sh
pnpm release patch --dry-run   # preview notes, run checks
pnpm release patch             # or minor / major / 1.2.3
```

This bumps the version, builds the app into `docs/index.html`, commits,
pushes `main`, and creates a GitHub release (which creates the tag) with the
HTML file attached. Release notes are generated from conventional commits.
Only REST calls (`gh api`) are used. Where the release can't be created, the
script prints how to create it on github.com.

GitHub Pages serves `docs/` from `main` (Settings → Pages → Deploy from a
branch → `main` / `/docs`), so the site always shows the latest release.
`docs/index.html` is generated: don't edit it by hand.

## Project layout

```
src/
  core/        pure logic, no DOM: runs in the worker, Node and tests
    binary/    byte reading helpers, MD5
    save/      save file reader (container → entries → slots)
    catalog/   relic / effect / vessel / hero data
    builds/    build extraction, JSON import/export, save-or-JSON loading
    compare/   missing relics between two characters, CSV export
    sell/      sell planner: effect families, .rnp plans, risk ranking
  worker/      web worker + promise-based client
  storage/     files on disk (File System Access API)
  ui/          React components
e2e/           Playwright tests
test/          shared test helpers, real-save tests
data/game/     game data: names, roll rules, icons (see its README)
data/sell/     sell planner stacking rules and effect strengths
docs/          save format write-up
scripts/       release
docs/          GitHub Pages: the released app (generated) + format notes
tools/         game data extractor (Python + a small Rust decompressor),
               sell planner rules generator
```

## License

The code is free software under the [AGPL-3.0](LICENSE).

The game data in `data/game/` (names, roll rules, icons) describes Elden Ring
Nightreign and belongs to FromSoftware; the AGPL covers this project's code,
not that data. `relic_effects.json` is MIT-licensed community data (see
`data/game/relic_effects.LICENSE`). Kraken decompression in `tools/game-data`
uses the MIT-licensed oozextract crate.

Not affiliated with FromSoftware or Bandai Namco.
