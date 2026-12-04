import { expect, test } from '@playwright/test';

const certificatePath = '/documents/HackathonCertificate.pdf';
const linkedIn = 'https://www.linkedin.com/in/mohammed-shoaib-dev/';

test.use({ viewport: { width: 390, height: 844 } });

test.beforeEach(async ({ context, baseURL }) => {
  await context.route('**/*', (route) => (
    new URL(route.request().url()).origin === baseURL ? route.continue() : route.abort()
  ));
});

test('the certificate preview keeps keyboard focus inside and returns it on Escape', async ({ page }) => {
  await page.goto('/#certifications');
  await expect(page.getByRole('button', { name: 'Send Message' })).toBeEnabled();
  const trigger = page.getByRole('link', { name: 'CuraLink Hackathon', exact: true });
  await trigger.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'CuraLink Hackathon' });
  const close = dialog.getByRole('button', { name: 'Close' });
  await expect(close).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(dialog.getByRole('link', { name: 'Open PDF' })).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(close).toBeFocused();

  // A modal makes the background inert even if another control requests focus.
  await page.locator('#curalink-hackathon a').evaluate((link) => link.focus());
  await expect(close).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(trigger).toBeFocused();
});

test('a blocked embedded preview still offers the original certificate file', async ({ page, context }) => {
  await page.goto('/#certifications');
  await expect(page.getByRole('button', { name: 'Send Message' })).toBeEnabled();
  // Fail only the embedded request. The next top-level navigation serves the actual PDF.
  await page.route(`**${certificatePath}`, (route) => route.abort(), { times: 1 });
  const failed = page.waitForEvent('requestfailed', (request) => new URL(request.url()).pathname === certificatePath);
  await page.getByRole('link', { name: 'CuraLink Hackathon', exact: true }).click();
  await failed;

  const direct = page.getByRole('dialog').getByRole('link', { name: 'Open PDF' });
  await expect(direct).toHaveAttribute('href', certificatePath);
  const documentResponse = context.waitForEvent('response', (response) => (
    new URL(response.url()).pathname === certificatePath && response.request().isNavigationRequest()
  ));
  await direct.click();
  const response = await documentResponse;
  expect(response.status()).toBe(200);
  expect(response.headers()['content-type']).toContain('application/pdf');
});

test.describe('before hydration', () => {
  test.use({ javaScriptEnabled: false });

  test('certificates and direct contact remain accessible without JavaScript', async ({ page }) => {
    await page.goto('/#certifications');
    const credentials = page.locator('#certifications');
    await expect(credentials.getByRole('link', { name: 'CuraLink Hackathon' })).toHaveAttribute('href', certificatePath);
    const pdfLink = credentials.getByRole('link', { name: 'View certificate PDF' });
    await expect(pdfLink).toBeVisible();
    const file = await page.request.get(await pdfLink.getAttribute('href'));
    expect(file.ok()).toBe(true);
    expect((await file.body()).subarray(0, 5).toString()).toBe('%PDF-');
    const contact = page.locator('#contact');
    await expect(contact.getByRole('button', { name: 'Send Message' })).toBeDisabled();
    const link = contact.getByRole('link', { name: 'Contact me on LinkedIn' });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute('href', linkedIn);
  });
});
