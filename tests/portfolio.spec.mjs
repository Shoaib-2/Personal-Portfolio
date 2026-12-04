import { expect, test } from '@playwright/test';

const projects = [
  { name: 'ResumeRocket', slug: 'resumerocket', demo: 'https://resumerocketprol.vercel.app/' },
  { name: 'CuraLink', slug: 'curalink', demo: 'https://cura-link-hackathon-shoaib-mohammed.vercel.app/' },
  { name: 'RankForge', slug: 'rankforge', demo: 'https://seo-rankforge.vercel.app/' },
  { name: 'SendStream', slug: 'sendstream', demo: 'https://send-stream.vercel.app/' },
  { name: 'Sort Your Life with Algo', slug: 'sort-your-life-with-algo', demo: 'https://sort-yourlife-with-algo.vercel.app/' },
];

// Keep all browser traffic local, including popup navigations and contact submissions.
test.beforeEach(async ({ context, baseURL }) => {
  await context.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === baseURL) {
      await route.continue();
    } else if (projects.some(({ demo }) => url.href === demo)) {
      await route.fulfill({ contentType: 'text/html', body: '<title>Project demo</title>' });
    } else {
      await route.abort();
    }
  });
});

async function expectLocalPdf(page, path) {
  const url = new URL(path, page.url());
  expect(url.origin).toBe(new URL(page.url()).origin);
  const response = await page.request.get(url.href);
  expect(response.ok()).toBe(true);
  expect((await response.body()).subarray(0, 5).toString()).toBe('%PDF-');
}

async function downloadCv(page) {
  const link = page.getByRole('link', { name: 'Download CV' });
  await expectLocalPdf(page, await link.getAttribute('href'));
  const downloaded = page.waitForEvent('download');
  await link.click();
  expect((await downloaded).suggestedFilename()).toBe('MohammedShoaibCV.pdf');
}

test('desktop navigation, project demos, images and documents survive static export', async ({ page }) => {
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'Main navigation' });
  for (const label of ['About', 'Work', 'Projects', 'Certifications', 'Contact']) {
    const section = label.toLowerCase();
    await nav.getByRole('link', { name: label, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`#${section}$`));
    await expect(page.locator(`section#${section}`)).toHaveCount(1);
  }
  await expect(page.getByRole('contentinfo').getByRole('link', { name: 'GitHub' })).toHaveAttribute('href', 'https://github.com/Shoaib-2');
  await expect(page.getByRole('contentinfo').locator('a[href*="linkedin.com/"]')).toHaveAttribute('href', 'https://www.linkedin.com/in/mohammed-shoaib-dev/');
  await downloadCv(page);

  const cards = page.locator('#projects');
  await expect(cards.getByRole('heading', { level: 3 })).toHaveCount(projects.length);
  for (const { name, slug, demo } of projects) {
    const title = cards.getByRole('heading', { name, exact: true });
    await expect(title.getByRole('link')).toHaveAttribute('href', `/projects/${slug}`);
    const image = cards.getByRole('img', { name, exact: true });
    await image.scrollIntoViewIfNeeded();
    await expect(image).toBeVisible();
    await expect.poll(() => image.evaluate((element) => element.naturalWidth)).toBeGreaterThan(0);
    const opened = page.waitForEvent('popup');
    const demoLink = cards.getByRole('link', { name: `Open ${name} live demo` });
    await expect(demoLink).toHaveAttribute('href', demo);
    await demoLink.click();
    const popup = await opened;
    await expect(popup).toHaveURL(demo);
    await popup.close();
  }

  const credentials = page.locator('#certifications');
  await expect(credentials.getByText(/OpenAI/i)).toHaveCount(0);
  const certificate = credentials.getByRole('link', { name: 'CuraLink Hackathon' });
  await certificate.click();
  const dialog = page.getByRole('dialog');
  const preview = dialog.locator('iframe[title="CuraLink Hackathon"]');
  await expect(preview).toBeVisible();
  await expectLocalPdf(page, await preview.getAttribute('src'));
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(certificate).toBeFocused();
});

test('mobile menu downloads the CV and reaches interactive Work tabs', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();
  const menu = page.getByRole('navigation').locator('summary', { hasText: 'Menu' });
  const disclosure = page.getByRole('navigation').locator('details');
  await menu.press('Enter');
  await page.keyboard.press('Escape');
  await expect(disclosure).toHaveJSProperty('open', false);
  await expect(menu).toBeFocused();
  await menu.click();
  await page.getByRole('navigation').click({ position: { x: 1, y: 1 } });
  await expect(disclosure).toHaveJSProperty('open', false);
  await menu.click();
  await downloadCv(page);
  await menu.click();
  await page.getByRole('navigation').getByRole('link', { name: 'Work', exact: true }).click();
  await expect(page).toHaveURL(/#work$/);
  const work = page.locator('#work');
  for (const [company, title] of [
    ['Outlier', 'AI Prompt Engineer'],
    ['The Brandling Villa', 'Front-End Developer'],
    ['RadicalX AI', 'Software Engineer Intern'],
    ['Humanity Founders', 'Full Stack Developer'],
    ['University of Kent', 'AI Software Engineer'],
  ]) {
    await work.getByRole('button', { name: company }).click();
    await expect(work.getByRole('heading', { name: title })).toBeVisible();
    await expect.poll(() => work.locator('img').evaluate((image) => image.naturalWidth)).toBeGreaterThan(0);
  }
});

test('the tools section loads a local icon for every listed technology', async ({ page }) => {
  await page.goto('/#about');
  const tools = page.getByRole('region', { name: 'Tools I work with' });
  for (const [name, icons] of [
    ['React & Next.js', ['react', 'nextjs']], ['Node.js', ['nodejs']], ['TypeScript', ['typescript']],
    ['WebGL', ['webgl']], ['Python', ['python']], ['RAG', ['rag']], ['Codex', ['codex']],
    ['Claude', ['claude']], ['MongoDB', ['mongodb']], ['PostgreSQL', ['postgresql']],
    ['Docker & Git', ['docker', 'git']], ['Microsoft Azure', ['azure']], ['Google Cloud (GCP)', ['googlecloud']],
  ]) {
    const row = tools.locator('dl > div').filter({ has: page.getByText(name, { exact: true }) });
    await expect(row.locator('dt')).toHaveText(name);
    await expect(row.locator('img')).toHaveCount(icons.length);
    for (const id of icons) {
      const image = row.locator(`img[src="/tools/${id}.svg"]`);
      await image.scrollIntoViewIfNeeded();
      await expect(image).toHaveAttribute('alt', '');
      await expect.poll(() => image.evaluate((node) => node.naturalWidth)).toBeGreaterThan(0);
    }
  }
});

test('contact validates, keeps a failed draft and clears it after a successful retry', async ({ page }) => {
  let submissions = 0;
  await page.route('https://api.emailjs.com/api/v1.0/email/send', async (route) => {
    expect(route.request().method()).toBe('POST');
    submissions += 1;
    await route.fulfill({ status: submissions === 1 ? 503 : 200, body: submissions === 1 ? 'Unavailable' : 'OK' });
  });
  await page.goto('/#contact');
  const submit = page.getByRole('button', { name: 'Send Message' });
  await submit.click();
  await expect(page.getByText('Name is required')).toBeVisible();
  expect(submissions).toBe(0);
  const message = page.getByLabel('Your Message');
  await page.getByLabel('Your Name').fill('Test Visitor');
  await page.getByLabel('Your Email').fill('visitor@example.test');
  await message.fill('A local integration check.');
  await submit.click();
  await expect(page.locator('#contact').getByRole('alert')).toContainText('Delivery could not be confirmed');
  await expect(message).toHaveValue('A local integration check.');
  await submit.click();
  await expect(page.getByText('Thank you. I will get back to you as soon as possible')).toBeVisible();
  await expect(message).toHaveValue('');
  expect(submissions).toBe(2);
});

test('mobile flight controls open the chosen project and return to the project index', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const hero = page.locator('section').filter({ has: page.getByRole('heading', { level: 1 }) });
  const previous = hero.getByRole('button', { name: 'Previous project' });
  const next = hero.getByRole('button', { name: 'Next project' });
  await expect(hero.getByRole('link', { name: 'ResumeRocket' })).toBeVisible();
  await previous.focus();
  await page.keyboard.press('Enter');
  await expect(hero.getByRole('link', { name: 'Sort Your Life with Algo' })).toBeVisible();
  await next.click();
  await next.press('Space');
  await hero.getByRole('link', { name: 'CuraLink' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'CuraLink' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.getByRole('link', { name: 'All projects', exact: true }).click();
  await expect(page).toHaveURL(/\/#projects$/);

  const index = page.locator('#projects');
  await index.getByRole('heading', { name: 'RankForge' }).getByRole('link').click();
  await expect(page.getByRole('heading', { level: 1, name: 'RankForge' })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/#projects$/);
  await expect(index.getByRole('heading', { level: 3 })).toHaveCount(projects.length);
});

test.describe('statically exported notebook', () => {
  // A direct visit and both leads must work even before the Next.js client loads.
  test.use({ javaScriptEnabled: false });

  test('following a mobile menu link leaves the destination readable without JavaScript', async ({ page }) => {
    await page.setViewportSize({ width: 667, height: 375 });
    await page.goto('/');
    const nav = page.getByRole('navigation', { name: 'Main navigation' });
    await nav.locator('summary').click();
    await nav.getByRole('link', { name: 'Projects', exact: true }).click();
    await expect(page).toHaveURL(/#projects$/);
    const heading = page.locator('#projects h2').first();
    await expect(heading).toBeInViewport();
    // A sticky menu can cover the heading even when its bounds are inside the viewport.
    await expect.poll(() => heading.evaluate((element) => {
      const { left, top, width, height } = element.getBoundingClientRect();
      return element.contains(document.elementFromPoint(left + width / 2, top + height / 2));
    })).toBe(true);
  });

  for (const { name, slug, demo } of projects) {
    test(`${name}: direct case URL, screenshot, two keyboard leads and original demo`, async ({ page }) => {
      const response = await page.goto(`/projects/${slug}`);
      expect(response.status()).toBe(200);
      const main = page.getByRole('main');
      await expect(main.getByRole('heading', { name, level: 1 })).toBeVisible();
      await expect(main.getByRole('link', { name: `Open ${name} live demo` })).toHaveAttribute('href', demo);
      await expect(page.getByRole('link', { name: 'All projects', exact: true })).toHaveAttribute('href', '/#projects');
      const image = main.getByRole('img').first();
      await image.scrollIntoViewIfNeeded();
      await expect.poll(() => image.evaluate((element) => element.naturalWidth)).toBeGreaterThan(0);
      const leads = main.locator('details');
      await expect(leads).toHaveCount(2);
      for (const lead of await leads.all()) {
        const summary = lead.locator('summary');
        const explanation = lead.locator('p').first();
        await expect(lead).toHaveJSProperty('open', false);
        await summary.focus();
        await page.keyboard.press('Enter');
        await expect(explanation).toBeVisible();
        await expect(explanation).toHaveText(/\S/);
        await page.keyboard.press('Space');
        await expect(explanation).not.toBeVisible();
      }
    });
  }
});

test('an unavailable case image leaves the caption, leads and navigation usable', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route('**/*', (route) => {
    if (route.request().resourceType() === 'image') return route.abort();
    return route.fallback();
  });
  await page.goto('/projects/curalink');
  const main = page.getByRole('main');
  await main.locator('figure').scrollIntoViewIfNeeded();
  await expect(main.getByText('Screenshot unavailable', { exact: true })).toBeVisible();
  await expect(main.locator('figcaption')).toHaveText(/\S/);
  await main.locator('summary').first().press('Enter');
  await expect(main.locator('details').first()).toHaveJSProperty('open', true);
  await page.getByRole('link', { name: 'All projects', exact: true }).click();
  await expect(page).toHaveURL(/\/#projects$/);
});

test.describe('identity in the exported HTML', () => {
  test.use({ javaScriptEnabled: false });

  test('@identity the name, approved introduction and current role are available before hydration', async ({ page }) => {
    await page.goto('/');
    const hero = page.locator('section').filter({ has: page.getByRole('heading', { level: 1 }) });
    await expect(hero.getByRole('heading', { level: 1 })).toHaveText('Shoaib Mohammed');
    await expect(hero.locator('p')).toHaveText([
      'I’m an AI software engineer who likes making complicated things easier to use. I’ve built a tool that lets you watch a sorting algorithm work step by step and a desktop app that helps you tailor a CV to a role.',
      'My background in frontend and full-stack engineering shapes how I build with AI today. I care about what happens after the model responds. Can you understand the answer, check it and decide what to do next?',
    ]);
    // Framer Motion can leave prerendered text at zero opacity until JS runs.
    expect(await hero.locator('p').first().evaluate((p) => p.checkVisibility({ opacityProperty: true }))).toBe(true);
    await expect(hero.getByRole('link', { name: 'Explore my projects' })).toHaveAttribute('href', '#projects');
    await expect(hero).not.toContainText('AI@Kent');
    const work = page.locator('#work');
    const title = work.getByRole('heading', { name: 'AI Software Engineer', exact: true });
    await expect(title).toBeVisible();
    expect(await title.evaluate((heading) => heading.checkVisibility({ opacityProperty: true }))).toBe(true);
    await expect(work).toContainText('AI@Kent');
    await expect(work).toContainText('University of Kent');
  });
});
