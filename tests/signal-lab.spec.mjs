import { expect, test } from '@playwright/test';
import { predictSignal, signals } from '../src/lib/signalLab.js';

test('teaching changes the prediction for a similar, unlabelled signal', () => {
  expect(predictSignal(signals[1], {})).toBe('Beacon');
  expect(predictSignal(signals[1], { 0: 'Noise' })).toBe('Noise');
  expect(predictSignal(signals[2], { 0: 'Noise' })).toBe('Noise');
  expect(predictSignal(signals[1], {})).toBe('Beacon');
});

test('a visitor can teach, correct and reset the signal classifier', async ({ page, baseURL }) => {
  const unexpectedRequests = [];
  await page.route('**/*', async (route) => {
    const request = route.request();
    if (new URL(request.url()).origin === baseURL && ['GET', 'HEAD'].includes(request.method())) {
      return route.continue();
    }
    unexpectedRequests.push(request.method() + ' ' + request.url());
    return route.abort();
  });
  await page.goto('/#signal-lab');
  const lab = page.getByRole('region', { name: 'Signal lab' });
  const readout = lab.getByRole('status').filter({ hasText: 'Model predicts' });
  await expect(readout).toContainText('Beacon');
  const teachNoise = lab.getByRole('button', { name: 'Teach noise' });
  // Keyboard dispatch does not wait for the static export's disabled controls to hydrate.
  await expect(teachNoise).toBeEnabled();
  await teachNoise.press('Enter');
  await expect(readout).toContainText('Noise');
  await expect(lab.getByText('1 signal labelled by you')).toBeVisible();
  await lab.getByRole('button', { name: 'Next signal' }).click();
  await expect(readout).toContainText('02');
  await expect(readout).toContainText('Noise');
  const beacon = lab.getByRole('button', { name: 'Teach beacon' });
  await beacon.click();
  await beacon.click();
  await expect(lab.getByText('2 signals labelled by you')).toBeVisible();
  await lab.getByRole('button', { name: 'Teach noise' }).click();
  await expect(lab.getByText('2 signals labelled by you')).toBeVisible();
  await lab.getByRole('button', { name: 'Reset lab' }).click();
  await expect(readout).toContainText('01');
  await expect(readout).toContainText('Beacon');
  await expect(lab.getByText('0 signals labelled by you')).toBeVisible();

  await lab.getByRole('button', { name: 'Teach noise' }).click();
  await page.reload();
  await expect(readout).toContainText('Beacon');
  await expect(lab.getByText('0 signals labelled by you')).toBeVisible();
  expect(unexpectedRequests).toEqual([]);
});

test.describe('static signal lab', () => {
  test.use({ javaScriptEnabled: false });
  test('the first signal and learning explanation remain readable', async ({ page }) => {
    await page.goto('/#signal-lab');
    const lab = page.getByRole('region', { name: 'Signal lab' });
    await expect(lab.getByRole('img', { name: 'Signal trace with 6 pulses in one second' })).toBeVisible();
    await expect(lab.getByText('Enable JavaScript to teach the model or switch signals.')).toBeVisible();
    await expect(lab.getByRole('button', { name: 'Next signal' })).toHaveCount(0);
    await lab.locator('summary').press('Enter');
    await expect(lab.getByText(/The model starts with one example/)).toBeVisible();
  });
});
