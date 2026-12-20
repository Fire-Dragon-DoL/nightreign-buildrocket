import { existsSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, type Page, test } from '@playwright/test';
import {
  buildProfile,
  buildSaveFile,
  buildSlot,
  type RelicInput,
} from '../test/helpers/save-builder.ts';

const APP = resolve(import.meta.dirname, '../dist/index.html');
const BUILDER_URL = `${pathToFileURL(APP).href}#/builder`;

const PHYS_2 = 7001402; // Physical Attack Up +2
const MAGIC_2 = 7001502; // Magic Attack Power Up +2
const VIGOR = 7000000;
const DEEP_PHYS_4 = 6001401; // Physical Attack Up +4 (deep)

// Normal red (Delicate Burning Scene), normal blue (Delicate Drizzly Scene), deep red.
const RED_PHYS: RelicInput = { handle: 0xc0800001, itemId: 100, effects: [PHYS_2, null, null] };
const BLUE_MAGIC: RelicInput = {
  handle: 0xc0800002,
  itemId: 109,
  effects: [MAGIC_2, null, null],
  favorite: true,
};
const DEEP_RED: RelicInput = {
  handle: 0xc0800003,
  itemId: 2000000,
  effects: [DEEP_PHYS_4, null, null],
};
// The second save: the same red relic on another item (another icon), and a new one.
const RED_PHYS_LOOKALIKE: RelicInput = { ...RED_PHYS, itemId: 103 };
const RED_VIGOR: RelicInput = { handle: 0xc0800004, itemId: 100, effects: [VIGOR, null, null] };

async function writeSave(name: string, relics: RelicInput[]): Promise<string> {
  const file = await buildSaveFile({
    0: buildSlot({ name: 'Hero', relics, presets: [] }),
    10: buildProfile(76561198000000001n),
  });
  const path = join(mkdtempSync(join(tmpdir(), 'nrbr-')), name);
  writeFileSync(path, file);
  return path;
}

async function stubSavePicker(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __written: string[]; showSaveFilePicker: unknown };
    w.__written = [];
    w.showSaveFilePicker = async (options: { suggestedName: string }) => ({
      name: options.suggestedName,
      createWritable: async () => ({
        write: async (data: string) => w.__written.push(data),
        close: async () => {},
      }),
    });
  });
}

const lastWritten = (page: Page) =>
  page.evaluate(() => (window as unknown as { __written: string[] }).__written.at(-1) ?? '');

test.beforeAll(() => {
  if (!existsSync(APP)) throw new Error('dist/index.html is missing: run `pnpm build` first.');
});

test('pools several saves, builds a chalice slot by slot and from chosen relics', async ({
  page,
}) => {
  await stubSavePicker(page);
  await page.goto(BUILDER_URL);

  // The Primary Save File joins the pool; another save is added, derived from it.
  await page
    .getByTestId('primary-input')
    .setInputFiles(await writeSave('old.sl2', [RED_PHYS, BLUE_MAGIC, DEEP_RED]));
  // The pool area is on the Builds Viewer too (hidden page): work in the Builder's.
  const builder = page.locator('.page', { has: page.getByTestId('traditional') });
  const entries = builder.getByTestId('builder-pool-entry');
  await expect(entries).toHaveCount(1);
  await expect(entries.first()).toContainText('Primary Save File');
  await expect(builder.getByTestId('builder-pool-time').first()).toHaveText(
    /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/,
  );
  await builder
    .getByTestId('builder-pool-input')
    .setInputFiles(await writeSave('new.sl2', [RED_PHYS_LOOKALIKE, RED_VIGOR]));
  await expect(entries).toHaveCount(2);
  const counts = builder.getByTestId('builder-pool-counts');
  await expect(counts.nth(1)).toHaveText('2 relics');
  await builder.getByTestId('builder-pool-exclude').check();
  await expect(counts.nth(1)).toHaveText('1 relic, 1 identical skipped');

  // Traditional: Wylder's Urn is red red blue / deep red red blue.
  const trad = page.getByTestId('traditional');
  await trad.getByTestId('trad-hero').selectOption({ label: 'Wylder' });
  await trad.getByTestId('trad-vessel').selectOption({ label: "[Wylder] Wylder's Urn" });
  await expect(trad.getByTestId('trad-slot-title')).toHaveText('Relic for the normal red slot 1');
  await expect(trad.getByTestId('trad-count')).toHaveText('2 relics fit this slot');
  // The effect box suggests as you type (any words, anywhere in the name); ▾ lists them all.
  const effectBox = trad.getByTestId('search-effect');
  await trad.getByTestId('search-effect-all').click();
  await expect(trad.getByTestId('effect-option').first()).toBeVisible();
  await effectBox.press('Escape');
  await expect(trad.getByTestId('effect-option')).toHaveCount(0);
  await effectBox.pressSequentially('attack physical');
  // One entry per effect, every level of it (normal +0 to +2 and deep +3/+4).
  await trad
    .getByTestId('effect-option')
    .filter({ hasText: /^Physical Attack Up · normal, deep · \+0 to \+4$/ })
    .click();
  await expect(trad.getByTestId('search-term')).toContainText('Physical Attack Up');
  await expect(effectBox).toHaveValue('');
  await expect(trad.getByTestId('trad-count')).toHaveText('1 relic fits this slot');
  // Levels can be narrowed: the red relic has +2.
  const level = trad.getByTestId('search-term-level');
  await expect(level).toHaveValue('');
  await level.selectOption({ label: '+1 only' });
  await expect(trad.getByTestId('trad-count')).toHaveText('0 relics fit this slot');
  await level.selectOption({ label: '+1 or higher' });
  await expect(trad.getByTestId('trad-count')).toHaveText('1 relic fits this slot');
  await trad.getByTestId('relic-action').click();
  await expect(trad.getByTestId('trad-slot-title')).toHaveText('Relic for the normal red slot 2');
  // The blue slot: favorites only.
  await trad.getByTestId('chalice-slot-pick').nth(2).click();
  await trad.getByTestId('search-clear').click();
  await trad.getByTestId('search-favorites').check();
  await expect(trad.getByTestId('relic-row')).toHaveCount(1);
  await trad.getByTestId('relic-action').click();
  await trad.getByTestId('trad-name').fill('Test build');
  await trad.getByTestId('trad-save').click();
  await page.getByTestId('builder-export-button').click();
  const doc = JSON.parse(await lastWritten(page));
  expect(doc.builds).toHaveLength(1);
  expect(doc.builds[0]).toMatchObject({ name: 'Test build', hero: { name: 'Wylder' } });
  expect(
    doc.builds[0].relics.map(
      (r: { effects: { id: number }[] } | null) => r?.effects[0]?.id ?? null,
    ),
  ).toEqual([PHYS_2, null, MAGIC_2, null, null, null]);

  // Relics-first: two reds and a deep red all fit Wylder's Urn.
  await page.getByTestId('builder-tab-first').click();
  const first = page.getByTestId('relics-first');
  await first.getByTestId('first-hero').selectOption({ label: 'Wylder' });
  const picker = first.locator('.builder-first__picker');
  await expect(picker.getByTestId('first-only-fitting')).toBeDisabled(); // nothing picked yet
  await picker.getByTestId('search-text').fill('physical');
  await expect(picker.getByTestId('relic-row')).toHaveCount(2);
  // Outlines show what still fits a chalice with the picks (none before the first pick).
  const rows = picker.getByTestId('relic-row');
  await expect(picker.locator('.relic-list__row--fits')).toHaveCount(0);
  await picker.getByTestId('relic-action').nth(0).click();
  await expect(rows.nth(0)).not.toHaveClass(/relic-list__row--fits/); // picked
  await expect(rows.nth(1)).toHaveClass(/relic-list__row--fits/); // deep red: Urn has deep red
  // Color filter: both relics are red.
  await picker.getByTestId('first-color-blue').click();
  await expect(rows).toHaveCount(0);
  await picker.getByTestId('first-color-red').click(); // blue + red
  await expect(rows).toHaveCount(2);
  await picker.getByTestId('first-color-blue').click(); // red only
  await expect(rows).toHaveCount(2);
  // Only what still fits with the pick: the deep red (the picked one isn't listed).
  await picker.getByTestId('first-only-fitting').check();
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText('Physical Attack Up +4');
  await picker.getByTestId('first-only-fitting').uncheck();
  await picker.getByTestId('relic-action').nth(1).click();
  await expect(first.getByTestId('first-counts')).toHaveText(
    'Picked: 1/3 normal · 1/3 Deep of Night',
  );
  await expect(first.getByTestId('first-fit-title')).toContainText('hold all 2 relics');
  await first.getByTestId('first-open').first().click();
  await expect(trad).toBeVisible();
  const slots = trad.getByTestId('chalice-slot');
  await expect(slots.nth(0)).toContainText('Physical Attack Up +2');
  await expect(slots.nth(3)).toContainText('Physical Attack Up +4');

  // Removing a save takes its relics out of the pool.
  await builder.getByTestId('builder-pool-remove').first().click();
  await expect(entries).toHaveCount(1);
  await expect(slots.nth(0)).toContainText('relic no longer in the pool');
});
