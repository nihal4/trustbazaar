// The read-only checks (U9-12): nothing is bought, paid, written or decided, so they are safe on the demonstration site and can run every night.
import { expect, test } from '@playwright/test';
import { guide, member, staffOf } from './guide';
import { asMember, asStaff, sound, walk, watch } from './helpers';

test('NFR-AVL-01 the home page, search and a listing answer, in English and in Bangla, and the 404 page says so', async ({ page }) => {
  const issues = watch(page);
  await page.goto('/', { waitUntil: 'networkidle' });
  await expect(page.getByRole('heading', { level: 1, name: 'Find it nearby. Pay when it is in your hands.' })).toBeVisible();
  await expect(page.getByText(/Demonstration site/)).toBeVisible();
  await page.getByRole('link', { name: /See everything new/ }).click();
  await expect(page).toHaveURL(/\/search\?sort=newest/);
  await expect(page.getByRole('heading', { level: 1, name: /Find used goods/ })).toBeVisible();
  await expect(page.locator('a[href^="/listings/"]').first()).toBeVisible();
  await page.locator('a[href^="/listings/"]').first().click();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /বাংলা/ }).first().click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('কাছেই খুঁজুন');
  await page.goto('/no-such-page', { waitUntil: 'networkidle' });
  await expect(page.getByText('Page not found').or(page.getByText('পাওয়া যায়নি')).first()).toBeVisible();
  expect(issues, issues.join('\n')).toEqual([]);
});

test('FR-ACC-13 the sign-in refuses a mistyped domain and accepts a demonstration account by phone and by e-mail', async ({ page }) => {
  const buyer = member('Rahim Ahmed');
  await page.goto('/signin');
  await page.getByLabel('Mobile number or e-mail').fill('nihal@examle.com');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByText(/Nothing can be delivered to examle\.com/)).toBeVisible();
  for (const login of [buyer.phone, buyer.email]) {
    await page.goto('/signin');
    await page.getByLabel('Mobile number or e-mail').fill(login);
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(
      page.getByLabel('Password', { exact: true }),
      `asked for the password after ${login.includes('@') ? 'the e-mail' : 'the phone number'}`,
    ).toBeVisible();
  }
});

test('IF-UI-01 each kind of member signs in and clicks around without an error: buyer, seller, a member not yet verified', async ({ browser }) => {
  for (const [name, seed] of [
    ['Rahim Ahmed', 3],
    ['Karim Hossain', 9],
    ['Sabbir Rahman', 5],
  ] as const) {
    const { page, context, issues } = await asMember(browser, name);
    const pages = await walk(page, '/', 30, seed);
    expect(pages, `${name} reached few pages`).toBeGreaterThan(10);
    await walk(page, '/orders', 15, seed + 1);
    expect(issues, `${name}: ${issues.join('\n')}`).toEqual([]);
    await context.close();
  }
});

test('FR-TNS-07 a member whose identity is not verified is told why when buying, not that the listing is their own', async ({ browser }) => {
  const { page, context } = await asMember(browser, 'Sabbir Rahman');
  await page.goto('/search?q=phone&saleFormat=fixed_price', { waitUntil: 'networkidle' });
  await page.locator('a[href^="/listings/"]').first().click();
  await page.getByRole('link', { name: 'Buy now' }).click();
  await page.getByRole('button', { name: 'Continue to payment' }).click();
  await expect(page.getByText('Only members with a verified identity and e-mail can buy.')).toBeVisible();
  await context.close();
});

test('IF-UI-04 every order of the guide opens for the person it is written for, and says where the money is', async ({ browser }) => {
  expect(guide.scenarios.length, 'the guide lists the scenario orders').toBeGreaterThan(10);
  const byWho = new Map<string, typeof guide.scenarios>();
  for (const s of guide.scenarios) byWho.set(s.who, [...(byWho.get(s.who) ?? []), s]);
  for (const [who, list] of byWho) {
    const { page, context, issues } = await asMember(browser, who);
    for (const s of list) {
      await page.goto(s.path, { waitUntil: 'networkidle' });
      await expect
        .soft(page.getByText(/something went wrong|was not found|no longer exists/i), `${who}: ${s.what.slice(0, 60)} is not shown to ${who}`)
        .toHaveCount(0);
      await expect.soft(page.getByRole('region', { name: 'Money for this order' }), `${who}: ${s.what.slice(0, 60)}`).toBeVisible({ timeout: 5000 });
    }
    expect(issues, `${who}: ${issues.join('\n')}`).toEqual([]);
    await context.close();
  }
});

test('FR-LST-01 every listing named in the guide opens with a price and a way to buy or bid', async ({ page }) => {
  expect(guide.listings.length).toBeGreaterThan(2);
  const issues = watch(page);
  for (const l of guide.listings) {
    await page.goto(l.path, { waitUntil: 'networkidle' });
    await sound(page, l.title);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.locator('body')).toContainText('৳');
  }
  expect(issues, issues.join('\n')).toEqual([]);
});

test('SEC-AUTH-07 the staff console: an operator signs in with the authenticator code and opens every queue', async ({ browser }) => {
  const { page, context, issues } = await asStaff(browser, 'operator@trustbazaar.test');
  for (const path of ['/staff/queues/disputes', '/staff/queues/kyc', '/staff/approvals']) {
    await page.goto(path, { waitUntil: 'networkidle' });
    await sound(page, path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  }
  expect(issues, issues.join('\n')).toEqual([]);
  await context.close();
  expect(staffOf('admin@trustbazaar.test').totpSecret.length).toBe(32);
});

test.describe('on a phone, in Bangla', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test('NFR-USE-04 NFR-USE-05 a visitor on a phone clicks around in Bangla without an error, and no page is wider than the screen', async ({ page }) => {
    const issues = watch(page);
    await page.goto('/', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: /বাংলা/ }).first().click();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('কাছেই খুঁজুন');
    for (const path of ['/', '/search?sort=newest', '/signin', '/help/terms']) {
      await page.goto(path, { waitUntil: 'networkidle' });
      await sound(page, `phone ${path}`);
      const wide = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      expect(wide, `${path} scrolls sideways on a phone`).toBe(false);
    }
    expect(await walk(page, '/', 15, 21)).toBeGreaterThan(6);
    expect(issues, issues.join('\n')).toEqual([]);
  });

  test('NFR-USE-05 a buyer on a phone reaches an order and the tab bar works', async ({ browser }) => {
    const { page, context, issues } = await asMember(browser, 'Rahim Ahmed');
    await page.goto('/', { waitUntil: 'networkidle' });
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Orders' }).click();
    await expect(page).toHaveURL(/\/orders/);
    await sound(page, 'orders on a phone');
    expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)).toBe(false);
    expect(issues, issues.join('\n')).toEqual([]);
    await context.close();
  });
});
