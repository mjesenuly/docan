import { expect, test } from '@playwright/test';

// The core Docan flow in a real browser: buyer orders on a phone → seller decides → buyer sees the next step.
test('buyer orders the last item in Chromium; shop shows sold out; seller accepts; buyer sees the pay step', async ({ page, request }) => {
  const handle = `e2e_${Date.now().toString(36)}`;
  // Seller setup through the public API (cookie session kept by the request context).
  const signup = await request.post('/api/v1/auth/signup', { data: { email: `${handle}@example.com`, password: 'password123', handle } });
  expect(signup.ok()).toBeTruthy();
  const product = await request.post('/api/v1/me/products', { data: { title: 'Платье E2E', priceKzt: 15000, stock: 1 } });
  expect(product.status()).toBe(201);

  // Buyer: open the shop, order, land on the order status page.
  await page.goto(`/${handle}`);
  await expect(page.getByRole('heading', { name: 'Платье E2E' })).toBeVisible();
  await expect(page.getByText('Осталось 1 шт.')).toBeVisible();
  await page.getByRole('button', { name: 'Заказать' }).click();
  await page.getByLabel('Ваше имя').fill('Дана');
  await page.getByLabel('Телефон для связи').fill('8 701 000 00 00');
  await page.getByRole('button', { name: 'Отправить заказ' }).click();
  await expect(page).toHaveURL(/\/order\//);
  await expect(page.getByText('Заказ отправлен продавцу')).toBeVisible();
  await page.screenshot({ path: 'test-results/1-order-sent.png' });
  const token = page.url().split('/order/')[1]!.split('?')[0]!;

  // The last item is reserved: the shop no longer offers it (#110).
  const shop = await page.context().newPage();
  await shop.goto(`/${handle}`);
  await expect(shop.getByText('Нет в наличии')).toBeVisible();
  await expect(shop.getByRole('button', { name: 'Заказать' })).toHaveCount(0);
  await shop.screenshot({ path: 'test-results/2-sold-out.png' });

  // Seller accepts; the buyer page refreshes by itself and offers the card payment.
  const orders = await (await request.get('/api/v1/me/orders')).json() as { id: string; status: string }[];
  const accept = await request.post(`/api/v1/me/orders/${orders[0]!.id}/status`, { data: { status: 'accepted' } });
  expect(accept.ok()).toBeTruthy();
  await expect(page.getByText('Продавец принял заказ')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole('button', { name: 'Оплатить картой' })).toBeVisible();
  await page.screenshot({ path: 'test-results/3-accepted.png' });
  expect(token.length).toBeGreaterThan(10);
});

test('#111 a product link from a DM opens the product with the order form', async ({ page, request }) => {
  const handle = `e2l_${Date.now().toString(36)}`;
  expect((await request.post('/api/v1/auth/signup', { data: { email: `${handle}@example.com`, password: 'password123', handle } })).ok()).toBeTruthy();
  const id = (await (await request.post('/api/v1/me/products', { data: { title: 'Кроссовки E2E', priceKzt: 30000 } })).json()).id as string;
  await page.goto(`/${handle}/p/${id}`);
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.locator('#dlg-title')).toHaveText('Кроссовки E2E');
  await page.screenshot({ path: 'test-results/4-product-link.png' });
});
