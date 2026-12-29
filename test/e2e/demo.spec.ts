import { expect, test } from '@playwright/test';

test('the real model compares two titles', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await expect(page.locator('.bot')).toHaveCount(5);
  await page.getByRole('button', { name: 'Ask the crowd' }).click();
  await expect(page.locator('#results')).toBeVisible({ timeout: 100_000 });
  await expect(page.locator('#impressions')).toHaveText('10,000');
  await expect(page.locator('#list button')).toHaveCount(2);
  await expect(page.locator('#verdict')).not.toBeEmpty();
  expect(errors).toEqual([]);
});

for (const path of ['/', '/case-studies/']) test(`nothing sticks out sideways on ${path}`, async ({ page }) => {
  await page.goto(path);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('the embedded version hides the site menu', async ({ page }) => {
  await page.goto('/?embed=1');
  await expect(page.locator('nav')).toBeHidden();
});
