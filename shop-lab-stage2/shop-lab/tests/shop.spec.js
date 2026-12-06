const { test, expect } = require('@playwright/test');

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('product-list').locator('li')).toHaveCount(6);
});

test('home page lists all plants', async ({ page }) => {
  await expect(page.getByText('Monstera')).toBeVisible();
});

test('search filters the plant list', async ({ page }) => {
  await page.getByLabel('Search plants').fill('lily');
  await expect(page.getByTestId('product-list').locator('li')).toHaveCount(1);
  await expect(page.getByText('Peace Lily')).toBeVisible();
});

test('one item shows the right total', async ({ page }) => {
  await page.getByTestId('add-1').click(); // Monstera, $24
  await expect(page.getByTestId('cart-total')).toHaveText('24');
});

test('adding the same plant twice doubles the total', async ({ page }) => {
  await page.getByTestId('add-1').click();
  await page.getByTestId('add-1').click(); // 2 x $24
  await expect(page.getByTestId('cart-list')).toContainText('Monstera x2');
  await expect(page.getByTestId('cart-total')).toHaveText('48');
});

test('a customer can place an order', async ({ page }) => {
  await page.getByTestId('add-3').click(); // Pothos, $12
  await page.getByTestId('checkout').click();
  await expect(page.getByTestId('message')).toContainText('placed');
});
