import { expect, test } from '@playwright/test';

test('renders a map canvas and responds to navigation and legend controls', async ({ page }) => {
  await page.route('https://api.mapbox.com/**', async (route) => {
    if (route.request().url().includes('/styles/v1/')) {
      await route.fulfill({
        json: {
          version: 8,
          name: 'Test map',
          sources: {},
          layers: [{ id: 'background', type: 'background', paint: { 'background-color': '#e6e6e6' } }],
        },
      });
    } else {
      await route.fulfill({ status: 200, json: {} });
    }
  });
  await page.goto('/iframe.html?id=mapcomponent--default&viewMode=story&args=token:pktest');
  const canvas = page.locator('.mapboxgl-canvas');
  await expect(canvas).toBeVisible();
  await expect(page.getByText('Boundaries')).toBeVisible();
  await page.getByText('Zones', { exact: true }).click();
  await expect(page.getByText('Zones', { exact: true })).toBeVisible();
  await page.getByText('Live Plants', { exact: true }).click();
  const marker = page.locator('.mapboxgl-marker').first();
  await expect(marker).toBeVisible();
  const initialPosition = await marker.getAttribute('style');
  const zoomIn = page.getByRole('button', { name: 'Zoom in' });
  await expect(zoomIn).toBeEnabled();
  await zoomIn.click();
  await expect.poll(() => marker.getAttribute('style')).not.toBe(initialPosition);
  await expect(canvas).toBeVisible();
});
