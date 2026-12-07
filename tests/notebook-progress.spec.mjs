import { expect, test } from '@playwright/test';

const chapterOrder = ['sort-your-life-with-algo', 'curalink', 'sendstream', 'rankforge', 'resumerocket'];

// Keep this suite on the exported portfolio, including when testing multiple tabs.
test.beforeEach(async ({ context, baseURL }) => {
  await context.route('**/*', (route) => (
    new URL(route.request().url()).origin === baseURL ? route.continue() : route.abort()
  ));
});

async function followLead(page, lead) {
  const stamp = page.getByRole('button', { name: 'Mark project explored' });
  await expect(stamp).toBeDisabled();
  await page.locator('main details summary').nth(lead).press('Enter');
  await expect(stamp).toBeEnabled();
  return stamp;
}

test('the static host serves the page data used when prefetching all five notebook links', async ({ request }) => {
  for (const slug of chapterOrder) {
    // On Windows a misplaced segment used to return the HTML 404 to the client router.
    const response = await request.get(`/projects/${slug}/__next.projects.$d$slug.__PAGE__.txt`);
    expect(response.status(), slug).toBe(200);
    expect(await response.text()).toContain(`"${slug}"`);
  }
});

test('only explicit stamps enter the reading list, and all five complete it in any order', async ({ page }) => {
  await page.goto('/#projects');
  const readingList = page.getByRole('region', { name: 'Project log' });
  await expect(readingList).toContainText('0 of 5 projects explored');
  await page.goto('/projects/curalink');
  await followLead(page, 1);
  await page.getByRole('link', { name: 'All projects', exact: true }).click();
  await expect(readingList).toContainText('0 of 5 projects explored');

  for (const [index, slug] of chapterOrder.entries()) {
    await page.goto(`/projects/${slug}`);
    const stamp = await followLead(page, index % 2);
    await stamp.press('Space');
    const marked = page.getByRole('button', { name: 'Project explored', exact: true });
    await expect(marked).toBeFocused();
    await marked.press('Enter');
    await expect(page.getByRole('main').getByRole('status')).toContainText(`${index + 1} of 5 projects explored`);
  }
  await expect(page.getByRole('main').getByRole('status')).toContainText('Collection complete');
  await page.getByRole('link', { name: 'All projects', exact: true }).click();
  await expect(page).toHaveURL(/\/#projects$/);
  await page.reload();
  await expect(readingList).toContainText('Collection complete');
  await readingList.locator('summary').press('Enter');
  await expect(readingList.getByRole('link')).toHaveCount(5);
  await readingList.getByRole('link', { name: 'CuraLink' }).click();
  await expect(page.getByRole('button', { name: 'Project explored', exact: true })).toBeDisabled();
  for (const summary of await page.locator('main details summary').all()) {
    await summary.press('Enter');
    await expect(summary.locator('..')).toHaveJSProperty('open', true);
  }
});

test('two tabs keep independent stamps and share a confirmed reset', async ({ page, context }) => {
  const other = await context.newPage();
  await Promise.all([page.goto('/projects/curalink'), other.goto('/projects/sendstream')]);
  const [first, second] = await Promise.all([followLead(page, 0), followLead(other, 1)]);
  await Promise.all([first.click(), second.click()]);
  for (const tab of [page, other]) {
    await expect(tab.getByRole('main').getByRole('status')).toContainText('2 of 5 projects explored');
  }

  await page.getByRole('link', { name: 'All projects', exact: true }).click();
  const readingList = page.getByRole('region', { name: 'Project log' });
  const reset = readingList.getByRole('button', { name: 'Reset progress' });
  await reset.click();
  const dialog = page.getByRole('dialog', { name: 'Clear your project log?' });
  await dialog.getByRole('button', { name: 'Cancel' }).press('Enter');
  await expect(reset).toBeFocused();
  await expect(readingList).toContainText('2 of 5 projects explored');
  await reset.press('Enter');
  await dialog.getByRole('button', { name: 'Clear project log' }).click();
  await expect(readingList.getByRole('status')).toBeFocused();
  await expect(readingList).toContainText('0 of 5 projects explored');
  await expect(other.getByRole('button', { name: 'Mark project explored' })).toBeEnabled();
  await page.reload();
  await expect(readingList).toContainText('0 of 5 projects explored');
});
