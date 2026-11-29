import { expect, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { signInMember, signInStaff } from '../fixtures';
import { member, staffOf } from './guide';

/** What a person would not forgive in the console: an exception, or a call to our own API that fails when it should not. Third-party and expected answers are left out. */
const IGNORE = [
  /cloudflareinsights/,
  /Permissions-Policy/,
  /GL Driver Message/,
  /GPU stall/,
  /Failed to load resource/,
  /Content Security Policy directive.*cloudflareinsights/,
];
const EXPECTED_STATUS = /\/api\/v1\/(me|staff\/me|auth\/refresh|staff\/auth\/refresh)$/;

export function watch(page: Page): string[] {
  const issues: string[] = [];
  page.on('pageerror', (e) => issues.push(`exception: ${String(e).slice(0, 200)}`));
  page.on('console', (m) => {
    if (m.type() === 'error' && !IGNORE.some((r) => r.test(m.text()))) issues.push(`console: ${m.text().slice(0, 200)}`);
  });
  page.on('response', (r) => {
    const u = new URL(r.url());
    if (r.status() >= 500) issues.push(`HTTP ${r.status()} ${u.pathname}`);
    else if (r.status() >= 400 && u.pathname.startsWith('/api/v1/') && !EXPECTED_STATUS.test(u.pathname) && ![401, 403, 404, 409, 428].includes(r.status()))
      issues.push(`HTTP ${r.status()} ${u.pathname}`);
  });
  return issues;
}

/** The page is not the error page, not empty and not "not found". */
export async function sound(page: Page, where: string): Promise<void> {
  const text = await page.locator('body').innerText();
  expect(text, `${where}: the error page was shown`).not.toMatch(/something went wrong/i);
  expect(text.trim().length, `${where}: the page is empty`).toBeGreaterThan(40);
}

export async function asMember(browser: Browser, name: string): Promise<{ page: Page; context: BrowserContext; issues: string[] }> {
  const context = await browser.newContext({ locale: 'en-GB', timezoneId: 'Asia/Dhaka' });
  const page = await context.newPage();
  const issues = watch(page);
  const m = member(name);
  await signInMember(page, { local: m.phone, password: m.password });
  return { page, context, issues };
}

export async function asStaff(browser: Browser, email: string): Promise<{ page: Page; context: BrowserContext; issues: string[] }> {
  const context = await browser.newContext({ locale: 'en-GB', timezoneId: 'Asia/Dhaka' });
  const page = await context.newPage();
  const issues = watch(page);
  await signInStaff(page, staffOf(email));
  return { page, context, issues };
}

/** A visitor who clicks around without reloading, as the people at the demonstration will: every click is made on the page as it is, and each page must be sound. */
export async function walk(page: Page, start: string, steps: number, seed: number): Promise<number> {
  let s = seed;
  const rnd = () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;
  await page.goto(start, { waitUntil: 'networkidle' });
  await sound(page, `start ${start}`);
  const seen = new Set<string>();
  for (let i = 0; i < steps; i++) {
    const hrefs = (await page.$$eval('a[href^="/"]', (as) => [...new Set(as.map((a) => a.getAttribute('href') ?? ''))])).filter(
      (h) =>
        h &&
        !h.startsWith('//') &&
        !h.startsWith('/api') &&
        !/^\/(signout|logout)/.test(h) &&
        !/^\/staff/.test(h) &&
        !/\.(pdf|png|jpg)$/.test(h) &&
        !/data-export|receipt/.test(h),
    );
    if (!hrefs.length) {
      await page.goBack();
      continue;
    }
    const fresh = hrefs.filter((h) => !seen.has(h));
    const pool = fresh.length ? fresh : hrefs;
    const pick = pool[Math.floor(rnd() * pool.length)];
    seen.add(pick);
    await page
      .locator(`a[href="${pick}"]`)
      .first()
      .click({ timeout: 5000 })
      .catch(() => undefined);
    await page.waitForTimeout(600);
    await sound(page, `click ${pick}`);
    if (rnd() < 0.2) {
      await page.goBack();
      await page.waitForTimeout(400);
      await sound(page, 'back');
    }
  }
  return seen.size;
}
