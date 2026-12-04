import { expect, test } from '@playwright/test';

test.use({
  launchOptions: { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
  viewport: { width: 1100, height: 750 },
  reducedMotion: 'no-preference',
});

test.beforeEach(async ({ context, baseURL }) => {
  await context.route('**/*', (route) => {
    return new URL(route.request().url()).origin === baseURL ? route.continue() : route.abort();
  });
});

function collectRenderingErrors(page) {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error' && /WebGL|THREE|shader|React|hydrat/i.test(message.text())) {
      errors.push(message.text());
    }
  });
  return errors;
}

async function supportsWebGL2(page) {
  return page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return Boolean(gl);
  });
}

async function sampleFlightFrame(page, canvas) {
  const bounds = await canvas.boundingBox();
  // Sample from the sky between the header and the controls. Canvas screenshots use the
  // compositor, which also works when WebGL discards its drawing buffer after presenting.
  const clip = {
    x: Math.floor(bounds.x + bounds.width * .24),
    y: Math.floor(bounds.y + bounds.height * .14),
    width: Math.floor(bounds.width * .72),
    height: Math.floor(bounds.height * .51),
  };
  const image = await page.screenshot({ clip, scale: 'css' });
  return page.evaluate(async (base64) => {
    const source = new Image();
    source.src = 'data:image/png;base64,' + base64;
    await source.decode();
    const thumbnail = document.createElement('canvas');
    thumbnail.width = 64;
    thumbnail.height = 36;
    const context = thumbnail.getContext('2d');
    context.drawImage(source, 0, 0, thumbnail.width, thumbnail.height);
    return Array.from(context.getImageData(0, 0, thumbnail.width, thumbnail.height).data);
  }, image.toString('base64'));
}

function changedPixelFraction(first, next) {
  let changed = 0;
  for (let i = 0; i < first.length; i += 4) {
    const delta = Math.abs(first[i] - next[i])
      + Math.abs(first[i + 1] - next[i + 1]) + Math.abs(first[i + 2] - next[i + 2]);
    if (delta > 30) changed++;
  }
  return changed / (first.length / 4);
}

test('the page hydrates and remains interactive without a graphics context', async ({ page }) => {
  // Simulate GPU policy blocking contexts while the browser still exposes canvas APIs.
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...options) {
      if (type.includes('webgl')) return null;
      return getContext.call(this, type, ...options);
    };
  });
  const errors = collectRenderingErrors(page);
  await page.goto('/');
  expect(await page.evaluate(() => document.createElement('canvas').getContext('webgl2') === null)).toBe(true);
  await expect(page.getByRole('heading', { name: 'Shoaib Mohammed', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Start flyby' })).toHaveCount(0);
  await page.locator('#work').getByRole('button', { name: 'Outlier' }).click();
  await expect(page.getByRole('heading', { name: 'AI Prompt Engineer' })).toBeVisible();
  await expect(page.locator('canvas')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('the three WebGL scenes mount as their sections enter view', async ({ page }) => {
  test.slow();
  test.skip(!(await supportsWebGL2(page)), 'This browser cannot create a WebGL2 context with its software renderer.');

  const errors = collectRenderingErrors(page);
  await page.goto('/');
  const hero = page.locator('section').filter({ has: page.getByRole('heading', { level: 1 }) });
  for (const section of [hero, page.locator('#certifications'), page.locator('#contact')]) {
    await section.scrollIntoViewIfNeeded();
    const canvas = section.locator('canvas');
    await expect(canvas).toBeVisible();
    await expect.poll(() => canvas.evaluate((element) => {
      const gl = element.getContext('webgl2');
      return Boolean(gl && !gl.isContextLost() && gl.drawingBufferWidth > 0 && gl.drawingBufferHeight > 0);
    })).toBe(true);
  }
  expect(errors).toEqual([]);
});

test('the opt-in flyby moves through space and returns control on pause or Escape', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'This test uses the Chromium software graphics renderer.');
  test.slow();
  test.skip(!(await supportsWebGL2(page)), 'This browser cannot create a WebGL2 context with its software renderer.');
  const errors = collectRenderingErrors(page);
  await page.goto('/');
  const intro = page.locator('#portfolio-name');
  const journey = page.getByRole('region', { name: 'Project flight path' });
  const canvas = page.locator('section[aria-labelledby="portfolio-name"] canvas');
  await expect(intro).toBeVisible();
  await journey.getByRole('button', { name: 'Start flyby' }).click();
  const pause = journey.getByRole('button', { name: 'Pause flyby' });
  await expect(pause).toBeVisible();
  await expect(intro).toBeHidden();
  await expect(canvas).toBeVisible();

  const firstFrame = await sampleFlightFrame(page, canvas);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect(pause).toBeVisible();
  await expect.poll(async () => changedPixelFraction(firstFrame, await sampleFlightFrame(page, canvas)), {
    message: 'a visible part of the space rendering changes as the camera flies',
    timeout: 12000,
  }).toBeGreaterThan(.035);
  await expect(journey.getByRole('button', { name: 'Fly to ResumeRocket' })).toHaveAttribute('aria-pressed', 'false', { timeout: 12000 });

  await pause.click();
  await expect(intro).toBeVisible();
  await journey.getByRole('button', { name: 'Resume flyby' }).click();
  await expect(intro).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(intro).toBeVisible();
  await expect(journey.getByRole('button', { name: 'Resume flyby' })).toBeVisible();
  expect(errors).toEqual([]);
});

test.describe('touch flight', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test('tapping the sky steers without pausing the flyby', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'This test uses the Chromium software graphics renderer.');
    test.skip(!(await supportsWebGL2(page)), 'This browser cannot create a WebGL2 context with its software renderer.');
    await page.goto('/');
    const flight = page.getByRole('region', { name: 'Project flight path' });
    const intro = page.locator('#portfolio-name');
    const sky = page.locator('section[aria-labelledby="portfolio-name"] canvas');
    const pause = flight.getByRole('button', { name: 'Pause flyby' });
    await flight.getByRole('button', { name: 'Start flyby' }).tap();
    await expect(intro).toBeHidden();
    await expect(sky).toBeInViewport();
    const bounds = await sky.boundingBox();
    await page.touchscreen.tap(Math.round(bounds.x + .7 * bounds.width), Math.round(bounds.y + .3 * bounds.height));
    await expect(pause).toBeVisible();
    await expect(intro).toBeHidden();
    await pause.tap();
    await expect(intro).toBeVisible();
    await expect(flight.getByRole('button', { name: 'Resume flyby' })).toBeVisible();
  });
});
