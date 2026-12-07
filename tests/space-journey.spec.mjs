import { expect, test } from '@playwright/test';

const destinations = [
  ['resumerocket', 'United Kingdom'],
  ['curalink', 'United States'],
  ['rankforge', 'Brazil'],
  ['sendstream', 'South Africa'],
  ['sort-your-life-with-algo', 'Japan'],
];

test.use({ viewport: { width: 1440, height: 900 } });
test.beforeEach(async ({ context, baseURL }) => {
  await context.route('**/*', (route) => {
    const request = route.request();
    return ['GET', 'HEAD'].includes(request.method()) && new URL(request.url()).origin === baseURL
      ? route.continue()
      : route.abort();
  });
});

async function expectStaticPlanets(page) {
  const scene = page.getByRole('region', { name: 'Interactive planets' });
  const artwork = scene.locator('img');
  await expect(artwork).toBeVisible();
  await expect.poll(() => artwork.evaluate((image) => image.naturalWidth)).toBeGreaterThan(0);
  await expect(scene.locator('canvas')).toHaveCount(0);
  await expect(scene.getByRole('button')).toHaveCount(0);
  await expect(scene.getByRole('link')).toHaveCount(0);
}

async function expectUncovered(link) {
  // A sticky waypoint panel can leave a link geometrically in view while covering it.
  await expect.poll(() => link.evaluate((anchor) => {
    const box = anchor.getBoundingClientRect();
    return anchor.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2));
  })).toBe(true);
}

test('a country bookmark lands on the requested project after the flight layout hydrates', async ({ context }) => {
  for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
    // Start with a fresh document so this exercises the browser's initial fragment
    // navigation against the shorter server-rendered version of the catalogue.
    const page = await context.newPage();
    await page.setViewportSize(viewport);
    await page.goto('/#stop-rankforge');
    const route = page.locator('[data-guided="true"] [data-project-earth]');
    await expect(route).toHaveAttribute('data-active-stop', 'rankforge');
    await expect(route.getByRole('link', { name: 'Fly to Rio de Janeiro, Brazil' })).toHaveAttribute('aria-current', 'location');
    await page.evaluate(() => document.fonts.ready);
    await expectUncovered(page.locator('#stop-rankforge').getByRole('heading').getByRole('link'));
    await expect(page).toHaveURL(/#stop-rankforge$/);
    await page.close();
  }
});

test('reduced motion presents static planets while the AI lab remains accessible', async ({ page }) => {
  await page.goto('/');
  await expectStaticPlanets(page);
  await page.getByRole('link', { name: 'Play with AI' }).click();
  await expect(page).toHaveURL(/#signal-lab$/);
  const lab = page.getByRole('region', { name: 'Signal lab' });
  const teach = lab.getByRole('button', { name: 'Teach noise' });
  await teach.click();
  await expect(teach).toHaveAttribute('aria-pressed', 'true');
});

test('a reduced-motion visitor can browse the five countries and use a case link with the keyboard on a narrow screen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#projects');
  const region = page.getByRole('region', { name: 'Selected projects' });
  const navigation = region.getByRole('navigation', { name: 'Project destinations' });
  const horizon = page.locator('[data-earth-horizon]');
  const stationaryView = await horizon.boundingBox();
  const jump = navigation.getByRole('link', { name: /Cape Town/ });
  await jump.focus();
  await jump.press('Enter');
  await expect(page).toHaveURL(/#stop-sendstream$/);
  const arrival = region.getByRole('heading', { name: 'SendStream' }).getByRole('link');
  await expectUncovered(arrival);
  for (const [slug, country] of destinations) {
    const card = region.locator(`[data-project-stop="${slug}"]`);
    await expect(card).toContainText(country, { ignoreCase: true });
    const link = card.getByRole('heading', { level: 3 }).getByRole('link');
    await link.focus();
    await expect(link).toBeInViewport();
    await expect(link).toBeFocused();
  }
  await expect(region.locator('canvas')).toHaveCount(0);
  expect(await horizon.boundingBox()).toEqual(stationaryView);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/projects\/sort-your-life-with-algo\/?$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Sort Your Life with Algo' })).toBeVisible();
});

test.describe('phone waypoint crossings', () => {
  test.use({ reducedMotion: 'no-preference' });
  test('the active project label stays clear of the passing label at narrow phone widths', async ({ page }) => {
    for (const [width, height] of [[320, 640], [390, 844]]) {
      await page.setViewportSize({ width, height });
      await page.goto('/#projects');
      // The server-rendered waypoint rail already exists, but hydration changes
      // card heights. Measure crossings only after the guided layout has mounted.
      const route = page.locator('[data-guided="true"] [data-project-earth]');
      await expect(route).toBeVisible();
      await expect(route.locator('[data-still]')).toHaveAttribute('data-still', 'false');
      await page.evaluate(() => document.fonts.ready);
      for (const progress of [.35, .55, 2.38, 3.35, 3.62]) {
        const from = Math.floor(progress);
        const target = await page.locator('[data-project-stop]').evaluateAll((articles, progress) => {
          const centres = articles.map((article) => {
            const box = article.getBoundingClientRect();
            return scrollY + box.top + box.height / 2;
          });
          const leg = Math.floor(progress);
          // Aim at the middle of the readable viewport below the sticky chart.
          const top = document.querySelector('header').offsetHeight + document.querySelector('[data-project-earth]').offsetHeight;
          return centres[leg] + (centres[leg + 1] - centres[leg]) * (progress - leg) - (top + innerHeight) / 2;
        }, progress);
        await page.evaluate(async (top) => {
          window.scrollTo({ top, behavior: 'instant' });
          await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        }, target);
        const current = Math.round(progress);
        const other = current === from ? from + 1 : from;
        const activeSlug = destinations[current][0];
        await expect(route).toHaveAttribute('data-active-stop', activeSlug);
        const [active, passing] = await Promise.all([activeSlug, destinations[other][0]].map(async (slug) => {
          const pin = route.locator(`[data-waypoint="${slug}"] [data-waypoint-pin]`);
          await expect(pin).toBeVisible();
          return pin.boundingBox();
        }));
        const overlapX = Math.min(active.x + active.width, passing.x + passing.width) - Math.max(active.x, passing.x);
        const overlapY = Math.min(active.y + active.height, passing.y + passing.height) - Math.max(active.y, passing.y);
        expect(Math.min(overlapX, overlapY), `${width}px, route position ${progress}`).toBeLessThanOrEqual(2);
        await expect(route.locator(`[data-waypoint="${activeSlug}"] [data-waypoint-pin]`)).toHaveAttribute('tabindex', '0');
        await expect(route.locator(`[data-waypoint="${destinations[other][0]}"] [data-waypoint-pin]`)).toHaveAttribute('aria-hidden', 'true');
      }
    }
  });
});

test.describe('static export', () => {
  test.use({ javaScriptEnabled: false, reducedMotion: 'no-preference' });

  test('visitors can reach all five projects without interacting with the planets', async ({ page }) => {
    await page.goto('/');
    await expectStaticPlanets(page);
    await page.getByRole('link', { name: 'Explore my projects' }).click();
    await expect(page).toHaveURL(/#projects$/);
    const index = page.getByRole('region', { name: 'Selected projects' });
    await expect(index.getByRole('heading', { level: 3 })).toHaveCount(5);
    for (const [slug, country] of destinations) {
      const card = index.locator(`[data-project-stop="${slug}"]`);
      await expect(card).toContainText(country, { ignoreCase: true });
      await expect(card.getByRole('heading').getByRole('link')).toHaveAttribute('href', `/projects/${slug}`);
    }
    await expect(index.locator('canvas')).toHaveCount(0);
    await index.getByRole('link', { name: 'SendStream', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'SendStream' })).toBeVisible();
  });
});
