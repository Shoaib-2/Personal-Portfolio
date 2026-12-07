import { expect, test } from '@playwright/test';

const backgroundSelector = '[data-site-background]';
test.use({
  launchOptions: async ({ browserName }, provide) => {
    const args = browserName === 'chromium' ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : [];
    await provide({ args });
  },
});

test.beforeEach(async ({ context, baseURL }) => {
  await context.route('**/*', (route) => {
    const request = route.request();
    return new URL(request.url()).origin === baseURL && ['GET', 'HEAD'].includes(request.method())
      ? route.continue() : route.abort();
  });
});

async function expectViewportBackground(page) {
  const layer = page.locator(backgroundSelector);
  await expect(layer).toHaveCount(1);
  await expect(layer).toHaveAttribute('aria-hidden', 'true');
  await expect(layer).toHaveCSS('pointer-events', 'none');
  await expect(layer).toHaveCSS('position', 'fixed');
  await expect(layer).toHaveCSS('background-image', /url\(/);
  expect(await layer.evaluate((element) => {
    const box = element.getBoundingClientRect();
    return box.top <= 1 && box.left <= 1 &&
      box.right >= document.documentElement.clientWidth - 1 && box.bottom >= innerHeight - 1;
  })).toBe(true);
  return layer;
}

test('the static background covers home and project pages alongside the ordinary controls', async ({ page }) => {
  await page.goto('/');
  const background = await expectViewportBackground(page);
  await expect(background.locator('canvas')).toHaveCount(0);
  await page.getByRole('link', { name: 'Explore my projects' }).click();
  await expect(page.getByRole('heading', { name: 'Selected projects' })).toBeInViewport();
  // The project log is hydrated, so the following click exercises client-side navigation.
  await expect(page.getByRole('region', { name: 'Project log' })).toBeAttached();
  const originalLayer = await background.elementHandle();
  await page.getByRole('link', { name: 'CuraLink', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'CuraLink' })).toBeVisible();
  await expectViewportBackground(page);
  expect(await background.evaluate((element, original) => element.isSameNode(original), originalLayer)).toBe(true);
  await originalLayer.dispose();
  await page.getByRole('link', { name: 'All projects', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Selected projects' })).toBeInViewport();
  const name = page.getByRole('textbox', { name: 'Your Name' });
  await name.click();
  await name.fill('Portfolio visitor');
  await expect(name).toHaveValue('Portfolio visitor');
  await expectViewportBackground(page);
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false, reducedMotion: 'no-preference' });
  test('a direct project URL and the exported 404 include the static background before hydration', async ({ page }) => {
    await page.goto('/projects/sendstream');
    const layer = await expectViewportBackground(page);
    await expect(layer.locator('canvas')).toHaveCount(0);
    await expect(page.getByRole('heading', { level: 1, name: 'SendStream' })).toBeVisible();
    await page.goto('/404.html');
    await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
    await expectViewportBackground(page);
  });
});

async function changedFraction(page, before, after, threshold) {
  return page.evaluate(async ([baseline, frame, threshold]) => {
    async function read(png) {
      const img = new Image();
      img.src = 'data:image/png;base64,' + png;
      await img.decode();
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const context = canvas.getContext('2d');
      context.drawImage(img, 0, 0);
      return context.getImageData(0, 0, img.width, img.height);
    }
    const [a, b] = await Promise.all([read(baseline), read(frame)]);
    let changed = 0;
    for (let i = 0; i < a.data.length; i += 4) {
      const difference = Math.abs(a.data[i] - b.data[i]) +
        Math.abs(a.data[i + 1] - b.data[i + 1]) + Math.abs(a.data[i + 2] - b.data[i + 2]);
      if (difference > threshold) changed++;
    }
    return changed / (a.width * a.height);
  }, [before.toString('base64'), after.toString('base64'), threshold]);
}

test.describe('graphics with a fine pointer', () => {
  test.use({
    viewport: { width: 1100, height: 750 },
    reducedMotion: 'no-preference',
  });
  test('empty sky stays still and only dust from the fractured Earth responds to the pointer', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'Uses the Chromium software WebGL renderer.');
    test.slow();
    await page.clock.install({ time: new Date('2030-01-01T12:00:00Z') });
    await page.goto('/404.html');
    const layer = await expectViewportBackground(page);
    const trigger = page.getByRole('button', { name: 'Disperse Earth' });
    await expect(trigger).toBeEnabled();
    await page.evaluate(() => document.fonts.ready);
    await page.clock.pauseAt(new Date('2030-01-01T12:05:00Z'));
    const snapshot = (clip) => page.screenshot({ clip, scale: 'css' });
    const sky = { x: 800, y: 310, width: 190, height: 120 };
    const stillSky = await snapshot(sky);
    for (const x of [820, 860, 900, 940]) {
      await page.mouse.move(x, 370);
      await page.clock.runFor(64);
    }
    await expect(layer).toHaveAttribute('data-earth-state', 'idle');
    expect(await changedFraction(page, stillSky, await snapshot(sky), 8)).toBeLessThan(.0005);

    const horizon = await layer.locator('[data-earth-horizon]').boundingBox();
    // This point lies inside the rectangular photograph, above its curved limb.
    await page.mouse.move(horizon.x + horizon.width * .20, horizon.y + horizon.height * .12);
    await page.clock.runFor(128);
    await expect(layer).toHaveAttribute('data-earth-state', 'idle');
    const startX = horizon.x + horizon.width * .38;
    const y = horizon.y + horizon.height * .55;
    const dust = { x: Math.round(startX + 28), y: Math.round(y - 38), width: 140, height: 76 };
    const original = await snapshot(dust);

    // Render two bursts at the same age. The second pointer path passes through the
    // sampled patch, so ordinary outward motion cannot by itself satisfy the test.
    async function renderBurst(stir) {
      await page.mouse.move(startX, y);
      await page.clock.runFor(640);
      await expect(layer).toHaveAttribute('data-earth-state', 'bursting');
      for (let i = 1; i <= 8; i++) {
        if (stir) await page.mouse.move(startX + i * 16, y);
        await page.clock.runFor(32);
      }
      const frame = await snapshot(dust);
      await page.mouse.move(900, 370);
      await page.clock.runFor(3200);
      await expect(layer).toHaveAttribute('data-earth-state', 'idle');
      return frame;
    }
    const untouched = await renderBurst(false);
    expect(await changedFraction(page, original, untouched, 10)).toBeGreaterThan(.04);
    const stirred = await renderBurst(true);
    expect(await changedFraction(page, untouched, stirred, 6)).toBeGreaterThan(.001);

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(layer.locator('canvas')).toHaveCount(0);
    await expect(trigger).toHaveCount(0);
  });

  test('Earth can be dispersed by keyboard from a project page and reforms on its own', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'Uses the Chromium software WebGL renderer.');
    await page.goto('/projects/curalink');
    const layer = await expectViewportBackground(page);
    const trigger = page.getByRole('button', { name: 'Disperse Earth' });
    await expect(trigger).toBeEnabled();
    const horizon = await layer.locator('[data-earth-horizon]').boundingBox();
    const covered = { x: horizon.x + horizon.width * .38, y: horizon.y + horizon.height * .55 };
    const screenshot = page.getByRole('img', { name: 'CuraLink interface' });
    expect(await screenshot.evaluate((element, { x, y }) =>
      element === document.elementFromPoint(x, y), covered)).toBe(true);
    await page.mouse.move(covered.x, covered.y);
    await page.evaluate(() => new Promise(requestAnimationFrame));
    await expect(layer).toHaveAttribute('data-earth-state', 'idle');
    await trigger.focus();
    await expect(layer).toHaveAttribute('data-earth-state', 'idle');
    await trigger.press('Space');
    await expect(layer).toHaveAttribute('data-earth-state', 'bursting');
    await expect(layer).toHaveAttribute('data-earth-state', 'idle', { timeout: 10000 });
    await expect(trigger).toBeFocused();
    await page.getByRole('link', { name: 'All projects', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Selected projects' })).toBeInViewport();
  });

  test('home pause suspends Earth hover and keyboard interaction until resume or project navigation', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'Uses the Chromium software WebGL renderer.');
    await page.goto('/');
    const layer = await expectViewportBackground(page);
    const trigger = page.getByRole('button', { name: 'Disperse Earth' });
    const pause = page.getByRole('button', { name: 'Pause planet motion' });
    const resume = page.getByRole('button', { name: 'Resume planet motion' });
    await expect(trigger).toBeEnabled();
    await expect(pause).toBeEnabled();
    const horizon = await layer.locator('[data-earth-horizon]').boundingBox();
    const x = horizon.x + horizon.width * .38;
    const y = horizon.y + horizon.height * .55;
    // First prove this is an exposed, active part of Earth on the actual home layout.
    await page.mouse.move(x, y);
    await expect(layer).toHaveAttribute('data-earth-state', 'bursting');
    await pause.click();
    await expect(trigger).toHaveCount(0);
    await page.mouse.move(x, y);
    await page.evaluate(() => new Promise(requestAnimationFrame));
    await expect(layer).toHaveAttribute('data-earth-state', 'idle');
    await resume.click();
    await expect(trigger).toBeEnabled();
    await page.mouse.move(x, y);
    await expect(layer).toHaveAttribute('data-earth-state', 'bursting');

    await pause.click();
    await expect(trigger).toHaveCount(0);
    await page.getByRole('link', { name: 'Explore my projects' }).click();
    await page.getByRole('link', { name: 'CuraLink', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'CuraLink' })).toBeVisible();
    await trigger.press('Enter');
    await expect(layer).toHaveAttribute('data-earth-state', 'bursting');
  });
});
