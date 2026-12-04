import { expect, test } from '@playwright/test';

const endpoint = 'https://api.emailjs.com/api/v1.0/email/send';

test.beforeEach(async ({ context, baseURL, page }) => {
  await context.route('**/*', (route) => new URL(route.request().url()).origin === baseURL
    ? route.continue() : route.abort());
  await page.goto('/#contact');
  await expect(page.getByRole('button', { name: 'Send Message' })).toBeEnabled();
});

async function fillDraft(page) {
  await page.getByLabel('Your Name').fill('Test Visitor');
  await page.getByLabel('Your Email').fill('visitor@example.test');
  await page.getByLabel('Your Message').fill('An isolated contact form check.');
}

test('invalid fields associate their errors and rapid submissions send one request', async ({ page }) => {
  let deliveries = 0;
  let releaseResponse;
  const held = new Promise((resolve) => { releaseResponse = resolve; });
  await page.route(endpoint, async (route) => {
    deliveries++;
    const { template_params: fields } = route.request().postDataJSON();
    expect(fields.from_email).toBe('visitor@example.test');
    expect(fields.message).toContain('An isolated contact form check.');
    await held;
    await route.fulfill({ status: 200, body: 'OK' });
  });
  const send = page.getByRole('button', { name: 'Send Message' });
  await page.getByLabel('Your Name').fill('  ');
  await page.getByLabel('Your Email').fill('invalid');
  await send.click();
  await expect(page.getByLabel('Your Name')).toBeFocused();
  await expect(page.getByLabel('Your Email')).toHaveAccessibleDescription('Please enter a valid email');
  expect(deliveries).toBe(0);
  try {
    await fillDraft(page);
    const form = page.locator('#contact form');
    await form.evaluate((element) => {
      element.requestSubmit();
      element.requestSubmit();
    });
    await expect.poll(() => deliveries).toBe(1);
    await expect(form).toHaveAttribute('aria-busy', 'true');
    await expect(page.getByLabel('Your Message')).not.toBeEditable();
    await expect(page.getByRole('button', { name: 'Sending...' })).toBeDisabled();
  } finally {
    releaseResponse();
  }
  await expect(page.locator('#contact').getByRole('status')).toContainText('Thank you');
  expect(deliveries).toBe(1);
});

test('a timed-out request unlocks the draft and only an explicit retry can clear it', async ({ page }) => {
  await fillDraft(page);
  await page.clock.install();
  let deliveries = 0;
  let finishFirst;
  const holdFirst = new Promise((resolve) => { finishFirst = resolve; });
  await page.route(endpoint, async (route) => {
    deliveries++;
    if (deliveries === 1) await holdFirst;
    await route.fulfill({ status: 200, body: 'OK' });
  });
  const send = page.getByRole('button', { name: 'Send Message' });
  try {
    await send.click();
    await expect.poll(() => deliveries).toBe(1);
    await page.clock.fastForward(16_000);
    await expect(page.locator('#contact').getByRole('alert')).toContainText('Delivery could not be confirmed');
    await expect(send).toBeEnabled();
  } finally {
    finishFirst();
  }
  await page.clock.fastForward(60_000);
  await expect(page.locator('#contact').getByRole('alert')).toBeVisible();
  await expect(page.getByLabel('Your Message')).toHaveValue('An isolated contact form check.');
  expect(deliveries).toBe(1);
  await send.click();
  await expect(page.getByLabel('Your Message')).toHaveValue('');
  expect(deliveries).toBe(2);
});

test('provider rejection and an unexpected receipt keep the draft and provide another contact route', async ({ page }) => {
  let attempts = 0;
  await page.route(endpoint, async (route) => {
    attempts++;
    await route.fulfill(attempts === 1 ? { status: 429, body: 'Rate limited' } : { status: 200, body: 'Unexpected response' });
  });
  await fillDraft(page);
  const send = page.getByRole('button', { name: 'Send Message' });
  await send.click();
  await expect(page.locator('#contact').getByRole('alert')).toContainText('declined your message');
  await expect(page.getByRole('link', { name: 'Contact me on LinkedIn' })).toHaveAttribute('href', 'https://www.linkedin.com/in/mohammed-shoaib-dev/');
  await send.click();
  await expect(page.locator('#contact').getByRole('alert')).toContainText('Delivery could not be confirmed');
  await expect(page.getByLabel('Your Message')).toHaveValue('An isolated contact form check.');
  await page.getByRole('button', { name: 'Dismiss message' }).click();
  await expect(send).toBeFocused();
});
