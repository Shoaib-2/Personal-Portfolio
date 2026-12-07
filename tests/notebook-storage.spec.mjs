import { expect, test } from '@playwright/test';

const stampPrefix = 'shoaib.portfolio.notebook.v1.stamp.';

async function clearStamps(page) {
  await page.getByRole('button', { name: 'Reset progress' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Clear project log' }).click();
}

for (const failure of ['access denied', 'write refused']) {
  test(`${failure}: a temporary stamp survives navigation until reload`, async ({ page }) => {
    await page.addInitScript(({ failure, prefix }) => {
      if (failure === 'access denied') {
        Object.defineProperty(window, 'localStorage', {
          get() { throw new DOMException('Storage access blocked', 'SecurityError'); },
        });
        return;
      }

      const setItem = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key, value) {
        if (this === window.localStorage && key.startsWith(prefix)) {
          throw new DOMException('Storage is full', 'QuotaExceededError');
        }
        return setItem.call(this, key, value);
      };
    }, { failure, prefix: stampPrefix });

    await page.goto('/projects/curalink');
    await page.locator('main details summary').first().click();
    await page.getByRole('button', { name: 'Mark project explored' }).click();
    await expect(page.getByRole('button', { name: 'Project explored', exact: true })).toBeVisible();
    await expect(page.getByText(/until you reload this tab/i)).toBeVisible();

    // Navigation within this document must keep the tab's working copy alive.
    await page.getByRole('link', { name: 'All projects', exact: true }).click();
    const list = page.getByRole('region', { name: 'Project log' });
    await expect(list.getByText('1 of 5 projects explored')).toBeVisible();
    await list.locator('summary').click();
    await list.getByRole('link', { name: 'CuraLink' }).click();
    await expect(page.getByRole('button', { name: 'Project explored', exact: true })).toBeVisible();

    await page.reload();
    await expect(page.getByRole('button', { name: 'Mark project explored' })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Project explored', exact: true })).toHaveCount(0);
  });
}

test('a failed reset clears the visit and explains why a saved stamp can return', async ({ page }) => {
  await page.goto('/projects/sendstream');
  await page.locator('main details summary').last().click();
  await page.getByRole('button', { name: 'Mark project explored' }).click();
  await page.getByRole('link', { name: 'All projects', exact: true }).click();
  const list = page.getByRole('region', { name: 'Project log' });
  await expect(list.getByText('1 of 5 projects explored')).toBeVisible();

  // Refuse deletion only for this document. Reload can then read the real saved stamp.
  await page.evaluate((prefix) => {
    const removeItem = Storage.prototype.removeItem;
    Storage.prototype.removeItem = function (key) {
      if (this === window.localStorage && key.startsWith(prefix)) {
        throw new DOMException('Deletion blocked', 'SecurityError');
      }
      return removeItem.call(this, key);
    };
  }, stampPrefix);
  await clearStamps(page);
  await expect(list.getByText('0 of 5 projects explored')).toBeVisible();
  await expect(list.getByText(/earlier visits may return on reload/i)).toBeVisible();

  await page.reload();
  await expect(list.getByText('1 of 5 projects explored')).toBeVisible();
  await list.locator('summary').click();
  await expect(list.getByRole('link', { name: 'SendStream' })).toBeVisible();
});

test('the reading list validates saved stamps and reset touches only the current notebook namespace', async ({ page }) => {
  const oldVersion = 'shoaib.portfolio.notebook.v0.stamp.sendstream';
  const unrelated = 'visitor.display-preference';
  const records = {
    [stampPrefix + 'curalink']: 'explored',
    [stampPrefix + 'resumerocket']: '{"unexpected":true}',
    [stampPrefix + 'retired-project']: 'explored',
    [oldVersion]: 'explored',
    [unrelated]: 'compact',
  };

  // Seed the origin before rendering the notebook. These writes happen once.
  await page.goto('/portfolio-icon.svg');
  await page.evaluate((entries) => {
    for (const [key, value] of Object.entries(entries)) window.localStorage.setItem(key, value);
  }, records);
  await page.goto('/#projects');
  const list = page.getByRole('region', { name: 'Project log' });
  await expect(list.getByText('1 of 5 projects explored')).toBeVisible();
  await list.locator('summary').click();
  await expect(list.getByRole('link')).toHaveText(['CuraLink']);

  await clearStamps(page);
  await expect(list.getByText('0 of 5 projects explored')).toBeVisible();
  const values = await page.evaluate((keys) => {
    return Object.fromEntries(keys.map((key) => [key, window.localStorage.getItem(key)]));
  }, Object.keys(records));
  expect(values).toEqual({
    [stampPrefix + 'curalink']: null,
    [stampPrefix + 'resumerocket']: null,
    [stampPrefix + 'retired-project']: null,
    [oldVersion]: 'explored',
    [unrelated]: 'compact',
  });
});
