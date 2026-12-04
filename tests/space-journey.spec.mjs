import { expect, test } from '@playwright/test';

const journeyName = 'Shoaib Mohammed';
const firstStop = 'ResumeRocket';
const lastStop = 'Sort Your Life with Algo';

test.use({ viewport: { width: 1440, height: 900 } });
test.beforeEach(async ({ context, baseURL }) => {
  await context.route('**/*', (route) => {
    const request = route.request();
    return ['GET', 'HEAD'].includes(request.method()) && new URL(request.url()).origin === baseURL
      ? route.continue()
      : route.abort();
  });
});

async function expectDestination(flight, name) {
  await expect(flight.getByRole('button', { name: `Fly to ${name}`, exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(flight.getByRole('button', { pressed: true })).toHaveCount(1);
  await expect(flight.getByRole('link', { name, exact: true })).toBeVisible();
}

test.describe('desktop flight', () => {
  test.use({ reducedMotion: 'no-preference' });

  test('scrolling forwards and backwards updates the destination in the pinned scene', async ({ page }) => {
    await page.goto('/');
    const journey = page.getByRole('region', { name: journeyName, exact: true });
    const flight = journey.getByRole('region', { name: 'Project flight path' });
    await expectDestination(flight, firstStop);
    const travel = await journey.evaluate((section) => section.offsetHeight - section.firstElementChild.offsetHeight);
    expect(travel).toBeGreaterThan(400);

    // Wheel the document as a visitor would; choosing a stop by script would bypass scroll handling.
    await page.mouse.move(700, 350);
    await page.mouse.wheel(0, Math.round(travel / 2));
    await expectDestination(flight, 'RankForge');
    await expect(journey.getByRole('heading', { name: journeyName })).toBeInViewport();
    await page.mouse.wheel(0, -Math.round(travel / 4));
    await expectDestination(flight, 'CuraLink');
  });

  test('manual stops and arrows stay in sync with the flight, and the AI link lands on usable controls', async ({ page }) => {
    await page.goto('/');
    const journey = page.getByRole('region', { name: journeyName, exact: true });
    const flight = journey.getByRole('region', { name: 'Project flight path' });
    const next = flight.getByRole('button', { name: 'Next project' });
    const previous = flight.getByRole('button', { name: 'Previous project' });
    for (const name of ['SendStream', 'CuraLink', 'RankForge', firstStop]) {
      await flight.getByRole('button', { name: `Fly to ${name}`, exact: true }).click();
      await expectDestination(flight, name);
    }
    await previous.press('Enter');
    await expectDestination(flight, lastStop);
    await next.press('Enter');
    await expectDestination(flight, firstStop);
    await next.press('Space');
    await expectDestination(flight, 'CuraLink');

    await journey.getByRole('link', { name: 'Play with AI' }).click();
    await expect(page).toHaveURL(/#signal-lab$/);
    const lab = page.getByRole('region', { name: 'Signal lab' });
    await expect(lab.getByRole('heading', { name: 'Signal lab' })).toBeInViewport();
    // Pointer hit-testing during a real click also catches a scene overlay intercepting the lab.
    const teach = lab.getByRole('button', { name: 'Teach noise' });
    await teach.click();
    await expect(teach).toHaveAttribute('aria-pressed', 'true');
  });
});

test('reduced motion removes the scroll runway while keeping all five stops selectable', async ({ page }) => {
  await page.goto('/');
  const journey = page.getByRole('region', { name: journeyName, exact: true });
  const flight = journey.getByRole('region', { name: 'Project flight path' });
  expect(await journey.evaluate((section) => section.offsetHeight - section.firstElementChild.offsetHeight)).toBeLessThanOrEqual(1);
  await expect(journey.locator('canvas')).toHaveCount(0);
  const stops = flight.getByRole('group', { name: 'Choose a destination' }).getByRole('button');
  await expect(stops).toHaveCount(5);
  for (const stop of await stops.all()) {
    const name = (await stop.getAttribute('aria-label')).replace('Fly to ', '');
    await stop.press('Enter');
    await expectDestination(flight, name);
  }
});

test.describe('static flight', () => {
  test.use({ javaScriptEnabled: false, reducedMotion: 'no-preference' });
  test('the featured project and the other destinations open without JavaScript', async ({ page }) => {
    await page.goto('/');
    const journey = page.getByRole('region', { name: journeyName, exact: true });
    const flight = journey.getByRole('region', { name: 'Project flight path' });
    await expect(flight.getByRole('button')).toHaveCount(0);
    await flight.getByRole('link', { name: firstStop }).click();
    await expect(page.getByRole('heading', { level: 1, name: firstStop })).toBeVisible();
    await page.getByRole('link', { name: 'All projects', exact: true }).click();
    const index = page.locator('#projects');
    await expect(index.getByRole('heading', { level: 3 })).toHaveCount(5);
    await index.getByRole('link', { name: 'SendStream', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'SendStream' })).toBeVisible();
  });
});
