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
  await page.locator('#work').getByRole('button', { name: 'Outlier' }).click();
  await expect(page.getByRole('heading', { name: 'AI Prompt Engineer' })).toBeVisible();
  await expect(page.locator('canvas')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('the three WebGL scenes mount as their sections enter view', async ({ page }) => {
  test.slow();
  const supported = await page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return Boolean(gl);
  });
  test.skip(!supported, 'This browser cannot create a WebGL2 context with its software renderer.');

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
