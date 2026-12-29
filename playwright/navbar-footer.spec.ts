import { expect, test } from '@playwright/test';

test('footer remains at the bottom and can be reached in a short viewport', async ({ page }) => {
  await page.goto('/iframe.html?id=navbar--with-footer&viewMode=story');
  const nav = page.locator('.navbar');
  const footer = page.locator('.nav-footer');
  await expect(footer).toBeVisible();
  const gap = await nav.evaluate(
    (element) =>
      element.getBoundingClientRect().bottom - element.querySelector('.nav-footer')!.getBoundingClientRect().bottom
  );
  expect(gap).toBeGreaterThanOrEqual(30);
  expect(gap).toBeLessThan(35);
  await page.goto('/iframe.html?id=navbar--with-footer-short-viewport&viewMode=story');
  const shortNav = page.locator('.navbar');
  expect(await shortNav.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true);
  await page.getByRole('button', { name: 'Sign out' }).scrollIntoViewIfNeeded();
  expect(await shortNav.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
  await expect(page.getByRole('button', { name: 'Sign out' })).toBeInViewport();
});
