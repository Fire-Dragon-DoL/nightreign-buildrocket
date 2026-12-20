import { existsSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, test } from '@playwright/test';
import {
  buildProfile,
  buildSaveFile,
  buildSlot,
  type PresetInput,
  type RelicInput,
} from '../test/helpers/save-builder.ts';

const APP = resolve(import.meta.dirname, '../dist/index.html');
const VIEWER_URL = `${pathToFileURL(APP).href}#/builds`;

// Normal red relics (Delicate Burning Scene); the look-alike is another item, same roll.
const PHYS: RelicInput = { handle: 0xc0800001, itemId: 100, effects: [7001402, null, null] };
const MAGIC: RelicInput = { handle: 0xc0800002, itemId: 100, effects: [7001502, null, null] };
const VIGOR: RelicInput = { handle: 0xc0800003, itemId: 100, effects: [7000000, null, null] };
const PHYS_LOOKALIKE: RelicInput = { ...PHYS, handle: 0xc0800011, itemId: 103 };
const PHYS_COPY: RelicInput = { ...PHYS, handle: 0xc0800012 };

async function writeSave(name: string, relics: RelicInput[], presets: PresetInput[] = []) {
  const file = await buildSaveFile({
    0: buildSlot({ name: 'Hero', relics, presets }),
    10: buildProfile(76561198000000001n),
  });
  const path = join(mkdtempSync(join(tmpdir(), 'nrbr-')), name);
  writeFileSync(path, file);
  return path;
}

test.beforeAll(() => {
  if (!existsSync(APP)) throw new Error('dist/index.html is missing: run `pnpm build` first.');
});

test('shows under each relic of a build which loaded saves have it', async ({ page }) => {
  await page.goto(VIEWER_URL);
  // My save: one build using Physical twice (two copies owned), Magic once, Vigor once.
  // Vigor was sold since the build was saved: the build still lists it.
  const mine = await writeSave(
    'mine.sl2',
    [PHYS, PHYS_COPY, MAGIC, VIGOR],
    [
      {
        heroId: 1,
        name: 'Twin phys',
        vesselId: 1000, // Wylder's Urn: red red blue
        relics: [PHYS.handle, PHYS_COPY.handle, null, null, null, null],
      },
      {
        heroId: 1,
        name: 'Magic',
        vesselId: 1000,
        relics: [MAGIC.handle, VIGOR.handle, null, null, null, null],
      },
    ],
  );
  await page.getByTestId('primary-input').setInputFiles(mine);
  const viewer = page.locator('.page', { has: page.getByTestId('build-table') });
  await expect(viewer.getByTestId('builder-pool-entry')).toHaveCount(1);
  const notes = viewer.getByTestId('availability');
  await expect(notes).toHaveCount(4);
  await expect(notes.nth(0)).toHaveText('mine.sl2 ×2');

  // Another save: the same Physical on a look-alike item, and Magic missing.
  await viewer
    .getByTestId('builder-pool-input')
    .setInputFiles(await writeSave('wife.sl2', [PHYS_LOOKALIKE]));
  await expect(viewer.getByTestId('builder-pool-entry')).toHaveCount(2);
  await expect(notes.nth(0)).toHaveText('mine.sl2 ×2 · wife.sl2');

  // Without my save in the pool: Physical is short (the build uses 2), Magic and Vigor missing.
  await viewer.getByTestId('builder-pool-remove').first().click();
  await expect(notes.nth(0)).toHaveText('wife.sl2 — needs 2, has 1');
  await expect(viewer.getByTestId('availability-short')).toHaveCount(2);
  await expect(notes.nth(2)).toHaveText('In no loaded save');

  // The pool is shared with the Builder.
  await page.getByLabel('Pages').getByRole('link', { name: 'Builder' }).click();
  const builder = page.locator('.page', { has: page.getByTestId('traditional') });
  await expect(builder.getByTestId('builder-pool-name')).toHaveText(['wife.sl2']);
});

test('exclude identical relics: a derived save only adds the copies it has beyond the ones above', async ({
  page,
}) => {
  await page.goto(VIEWER_URL);
  const old = await writeSave(
    'old.sl2',
    [PHYS, MAGIC],
    [
      {
        heroId: 1,
        name: 'Build',
        vesselId: 1000,
        relics: [PHYS.handle, MAGIC.handle, null, null, null, null],
      },
    ],
  );
  await page.getByTestId('primary-input').setInputFiles(old);
  const viewer = page.locator('.page', { has: page.getByTestId('build-table') });
  await viewer
    .getByTestId('builder-pool-input')
    .setInputFiles(await writeSave('new.sl2', [PHYS, PHYS_COPY, MAGIC]));
  const notes = viewer.getByTestId('availability');
  await expect(notes.nth(0)).toHaveText('old.sl2 · new.sl2 ×2');
  await viewer.getByTestId('builder-pool-exclude').check();
  await expect(notes.nth(0)).toHaveText('old.sl2 · new.sl2');
  await expect(notes.nth(1)).toHaveText('old.sl2');
});
