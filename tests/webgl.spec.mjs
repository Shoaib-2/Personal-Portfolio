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

async function samplePlanet(page, planet) {
  const bounds = await planet.boundingBox();
  // Capture inside the planet, away from its focus ring or text hints. A compositor screenshot
  // includes WebGL even when the GPU discarded its drawing buffer after presenting the frame.
  const clip = {
    x: Math.floor(bounds.x + bounds.width * .25),
    y: Math.floor(bounds.y + bounds.height * .25),
    width: Math.floor(bounds.width * .50),
    height: Math.floor(bounds.height * .50),
  };
  return thumbnail(page, await page.screenshot({ clip, scale: 'css' }));
}

async function thumbnail(page, image) {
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

async function sampleHorizon(page) {
  // Compare the composited Earth from a stationary viewport. Moving project
  // cards and waypoint labels would otherwise change these pixels on their own.
  const style = 'body * { visibility: hidden !important; } [data-site-background], [data-earth-horizon], [data-earth-horizon] * { visibility: visible !important; }';
  return thumbnail(page, await page.screenshot({ style, scale: 'css' }));
}

function poseDistance(first, next) {
  return Math.hypot(next.x - first.x, next.y - first.y, next.width - first.width);
}

function changedPixelFraction(first, next, threshold = 30) {
  let changed = 0;
  for (let i = 0; i < first.length; i += 4) {
    const delta = Math.abs(first[i] - next[i])
      + Math.abs(first[i + 1] - next[i + 1]) + Math.abs(first[i + 2] - next[i + 2]);
    if (delta > threshold) changed++;
  }
  return changed / (first.length / 4);
}

function meanLuminance(pixels) {
  let total = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    total += pixels[i] * .2126 + pixels[i + 1] * .7152 + pixels[i + 2] * .0722;
  }
  return total / (pixels.length / 4);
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
  const scene = page.getByRole('region', { name: 'Interactive planets' });
  await expect(scene.locator('img')).toBeVisible();
  await expect(scene.getByRole('button')).toHaveCount(0);
  await page.locator('#work').getByRole('button', { name: 'Outlier' }).click();
  await expect(page.getByRole('heading', { name: 'AI Prompt Engineer' })).toBeVisible();
  await page.locator('#projects').scrollIntoViewIfNeeded();
  await expect(page.locator('#projects [data-project-stop]')).toHaveCount(5);
  await expect(page.locator('#projects').getByRole('heading', { name: 'CuraLink' }).getByRole('link'))
    .toHaveAttribute('href', '/projects/curalink');
  await expect(page.locator('canvas')).toHaveCount(0);
  const route = page.locator('#projects [data-project-earth]');
  await route.getByRole('link', { name: 'Fly to Rio de Janeiro, Brazil' }).press('Enter');
  await expect(route).toHaveAttribute('data-active-stop', 'rankforge');
  await route.getByRole('link', { name: 'Open RankForge in Rio de Janeiro' }).press('Enter');
  await expect(page.getByRole('heading', { level: 1, name: 'RankForge' })).toBeVisible();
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

test('a planet stays dispersed while its dust is being explored and reforms after the pointer leaves', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'This check uses the Chromium software renderer.');
  test.slow();
  const errors = collectRenderingErrors(page);
  await page.goto('/');
  const scene = page.getByRole('region', { name: 'Interactive planets' });
  const ringed = scene.getByRole('button', { name: 'Disperse ringed planet' });
  await expect(ringed).toHaveAttribute('data-state', 'idle');
  await expect(scene.getByRole('link')).toHaveCount(0);
  await ringed.scrollIntoViewIfNeeded();
  const initialUrl = page.url();
  const initialScroll = await page.evaluate(() => window.scrollY);
  const original = await samplePlanet(page, ringed);

  await ringed.hover();
  await expect(ringed).toHaveAttribute('data-state', 'bursting');
  await expect(scene.getByRole('button', { name: 'Disperse blue planet' })).toHaveAttribute('data-state', 'idle');
  await expect.poll(async () => changedPixelFraction(original, await samplePlanet(page, ringed)), {
    message: 'a visible portion of the planet surface disperses',
    intervals: [80, 120, 180],
    timeout: 5000,
  }).toBeGreaterThan(.18);
  // Hold beyond the duration of the previous one-shot effect. A visitor must still be
  // able to reach the fragments without triggering a second destruction.
  await page.waitForTimeout(2400);
  const dust = await ringed.boundingBox();
  await page.mouse.move(dust.x + dust.width * .60, dust.y + dust.height * .55, { steps: 5 });
  await expect(ringed).toHaveAttribute('data-state', 'bursting');
  expect(changedPixelFraction(original, await samplePlanet(page, ringed))).toBeGreaterThan(.18);
  await page.mouse.move(0, 0);
  await expect(ringed).toHaveAttribute('data-state', 'idle', { timeout: 10000 });
  // Rotation can move individual cloud bands, but the reformed disc should regain its light.
  const originalLight = meanLuminance(original);
  await expect.poll(async () => Math.abs(meanLuminance(await samplePlanet(page, ringed)) - originalLight),
    { message: 'the illuminated planet surface returns after the burst' }
  ).toBeLessThan(Math.max(5, originalLight * .18));
  expect(page.url()).toBe(initialUrl);
  expect(await page.evaluate(() => window.scrollY)).toBe(initialScroll);

  await ringed.hover();
  await expect(ringed).toHaveAttribute('data-state', 'bursting');
  expect(errors).toEqual([]);
});

test('scrolling moves the hero camera forward and back without taking over the page', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Uses the Chromium software renderer.');
  const errors = collectRenderingErrors(page);
  await page.goto('/');
  const scene = page.getByRole('region', { name: 'Interactive planets' });
  const ringed = scene.getByRole('button', { name: 'Disperse ringed planet' });
  await expect(ringed).toBeEnabled();
  await expect(scene.getByRole('button', { name: /(?:start|stop) flyby/i })).toHaveCount(0);
  await page.mouse.move(4, 4);
  const openingWidth = (await ringed.boundingBox()).width;
  await page.mouse.wheel(0, 200);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(150);
  // Vertical DOM translation alone cannot change the apparent diameter. Measure
  // the projected globe to distinguish the camera from scrolling the canvas away.
  await expect.poll(async () => Math.abs((await ringed.boundingBox()).width - openingWidth))
    .toBeGreaterThan(6);
  await page.mouse.wheel(0, -360);
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  await expect.poll(async () => Math.abs((await ringed.boundingBox()).width - openingWidth)).toBeLessThan(2);
  await expect(page.getByRole('heading', { name: 'Shoaib Mohammed' })).toBeInViewport();
  await page.getByRole('link', { name: 'Explore my projects' }).click();
  await expect(page.getByRole('heading', { name: 'Selected projects' })).toBeInViewport();
  expect(errors).toEqual([]);
});

test('the photographed Earth follows all five project stops and retraces them when scrolling back', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Uses the Chromium software renderer for the shared Earth interaction.');
  test.slow();
  const errors = collectRenderingErrors(page);
  await page.goto('/#projects');
  await page.mouse.move(0, 0);
  const region = page.getByRole('region', { name: 'Selected projects' });
  const route = region.locator('[data-project-earth]');
  const sky = page.locator('[data-site-background]');
  const horizon = sky.locator('[data-earth-horizon]');
  const stops = region.locator('[data-project-stop]');
  await expect(stops).toHaveCount(5);
  await expect(region.locator('canvas')).toHaveCount(0);
  await expect(horizon.locator('div').first()).toHaveCSS('background-image', /earth-horizon\.webp/);

  async function visit(index) {
    const stop = stops.nth(index);
    await stop.evaluate((article) => article.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await expect(route).toHaveAttribute('data-active-stop', await stop.getAttribute('data-project-stop'));
    await expect(stop.getByRole('heading', { level: 3 })).toBeInViewport();
  }
  await visit(0);
  await visit(1);
  await expect(sky).toHaveAttribute('data-project-flight', 'active');
  const outboundPose = await horizon.boundingBox();
  const outboundFrame = await sampleHorizon(page);
  const spacing = await stops.evaluateAll((articles) => {
    const centre = (article) => { const box = article.getBoundingClientRect(); return box.top + box.height / 2; };
    return centre(articles[2]) - centre(articles[1]);
  });
  await page.mouse.wheel(0, Math.round(spacing * .23));
  // Measure the real, fixed background independently of the labels. Movement
  // during a leg distinguishes a continuous flyby from swapping on each stop.
  await expect.poll(async () => poseDistance(outboundPose, await horizon.boundingBox())).toBeGreaterThan(3);
  await expect(route).toHaveAttribute('data-active-stop', 'curalink');
  await visit(2);
  await visit(3);
  await expect.poll(async () => changedPixelFraction(outboundFrame, await sampleHorizon(page), 12),
    { message: 'travelling between projects changes the visible Earth photograph' }).toBeGreaterThan(.022);
  const restingScroll = await page.evaluate(() => scrollY);
  const restingPose = await horizon.boundingBox();
  await page.waitForTimeout(450);
  expect(poseDistance(restingPose, await horizon.boundingBox())).toBeLessThan(1);
  expect(await page.evaluate(() => scrollY)).toBe(restingScroll);
  await visit(4);
  await visit(1);
  await expect.poll(async () => poseDistance(outboundPose, await horizon.boundingBox())).toBeLessThan(1.5);
  await expect.poll(async () => changedPixelFraction(outboundFrame, await sampleHorizon(page), 12),
    { message: 'reverse scrolling restores the same Earth view', timeout: 8000 }).toBeLessThan(.012);
  await expect(route.getByRole('link', { name: 'Fly to New York, United States' })).toHaveAttribute('aria-current', 'location');

  const originalEarth = await horizon.elementHandle();
  try {
    await route.getByRole('link', { name: 'Open CuraLink in New York' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'CuraLink' })).toBeVisible();
    expect(await horizon.evaluate((node, previous) => node.isSameNode(previous), originalEarth)).toBe(true);
    await page.getByRole('button', { name: 'Disperse Earth' }).press('Enter');
    await expect(sky).toHaveAttribute('data-earth-state', 'bursting');
  } finally {
    await originalEarth.dispose();
  }
  expect(errors).toEqual([]);
});

test('each planet can also be activated with the keyboard', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'This check uses the Chromium software renderer.');
  const errors = collectRenderingErrors(page);
  await page.goto('/');
  const scene = page.getByRole('region', { name: 'Interactive planets' });
  await expect(scene.getByRole('button', { name: /^Disperse / })).toHaveCount(3);
  for (const [name, key] of [['ringed', 'Enter'], ['blue', 'Space'], ['rocky', 'Enter']]) {
    const planet = scene.getByRole('button', { name: `Disperse ${name} planet` });
    await planet.focus();
    await expect(planet).toHaveAttribute('data-state', 'idle');
    await planet.press(key);
    await expect(planet).toHaveAttribute('data-state', 'bursting');
    await expect(planet).toBeFocused();
  }
  await expect(scene.locator('button[data-state="bursting"]')).toHaveCount(0, { timeout: 10000 });
  expect(errors).toEqual([]);
});

test('pausing the scene suppresses hover bursts until motion resumes', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'This check uses the Chromium software renderer.');
  await page.goto('/');
  const scene = page.getByRole('region', { name: 'Interactive planets' });
  const rocky = scene.getByRole('button', { name: 'Disperse rocky planet' });
  await page.getByRole('button', { name: 'Pause planet motion' }).click();
  await expect(rocky).toBeDisabled();
  const bounds = await rocky.boundingBox();
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  await expect(rocky).toHaveAttribute('data-state', 'idle');
  const pausedFrame = await samplePlanet(page, rocky);
  await page.getByRole('button', { name: 'Resume planet motion' }).click();
  await rocky.hover();
  await expect(rocky).toHaveAttribute('data-state', 'bursting');
  await expect.poll(async () => changedPixelFraction(pausedFrame, await samplePlanet(page, rocky)), {
    message: 'resuming wakes the renderer and draws the dust from the rocky planet',
    intervals: [80, 120, 180],
  }).toBeGreaterThan(.18);
});

test('losing and restoring the graphics context recovers from an interrupted burst', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'This check uses the Chromium software renderer.');
  await page.goto('/');
  const scene = page.getByRole('region', { name: 'Interactive planets' });
  const blue = scene.getByRole('button', { name: 'Disperse blue planet' });
  await expect(blue).toHaveAttribute('data-state', 'idle');
  const loss = await scene.locator('canvas').evaluateHandle((canvas) =>
    canvas.getContext('webgl2').getExtension('WEBGL_lose_context')
  );
  await blue.press('Enter');
  await expect(blue).toHaveAttribute('data-state', 'bursting');
  try {
    await loss.evaluate((extension) => extension.loseContext());
    await expect(blue).toHaveCount(0);
    await expect(scene.locator('img')).toBeVisible();
    await loss.evaluate((extension) => extension.restoreContext());
    await expect(blue).toHaveAttribute('data-state', 'idle');
    await blue.press('Enter');
    await expect(blue).toHaveAttribute('data-state', 'bursting');
  } finally {
    await loss.dispose();
  }
});

test.describe('touch planets', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test('tapping a planet on a phone triggers a burst in place', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'This check uses the Chromium software renderer.');
    const errors = collectRenderingErrors(page);
    await page.goto('/');
    const scene = page.getByRole('region', { name: 'Interactive planets' });
    const rocky = scene.getByRole('button', { name: 'Disperse rocky planet' });
    await expect(rocky).toHaveAttribute('data-state', 'idle');
    await rocky.scrollIntoViewIfNeeded();
    const initialUrl = page.url();
    const initialScroll = await page.evaluate(() => window.scrollY);
    await rocky.tap();
    await expect(rocky).toHaveAttribute('data-state', 'bursting');
    await expect(rocky).toHaveAttribute('data-state', 'idle', { timeout: 10000 });
    expect(page.url()).toBe(initialUrl);
    expect(await page.evaluate(() => window.scrollY)).toBe(initialScroll);
    expect(errors).toEqual([]);
  });
});
