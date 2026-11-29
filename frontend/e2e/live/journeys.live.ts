// The journeys of the demonstration (U9-12), on the orders the seed leaves in each state. They pay, hand over, release, rate, dispute and decide, so they change the
// data: run them only on a copy of the system (LIVE_MUTATE=1), never on the demonstration site itself. Each step is a scenario of the guide, done by the person it is written for.
import { expect, test, type Browser, type Page } from '@playwright/test';
import { photo, totp } from '../fixtures';
import { listingPath, member, scenario, staffOf } from './guide';
import { asMember, asStaff, sound } from './helpers';

test.skip(process.env.LIVE_MUTATE !== '1', 'the journeys change data: set LIVE_MUTATE=1 on a copy of the system');
test.describe.configure({ mode: 'serial' });
test.use({ launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] } });

const SELLERS = ['Karim Hossain', 'Fatema Begum', 'Tanvir Alam', 'Shirin Sultana', 'Mahbub Khan', 'Rina Das', 'Habib Rahman', 'Nusrat Jahan'];
/** The seller of an order, whoever the seed gave the listing to: the first seller of the guide who can open it. */
async function sellerOf(browser: Browser, path: string, region: string) {
  for (const name of SELLERS) {
    const s = await asMember(browser, name);
    await s.page.goto(path, { waitUntil: 'networkidle' });
    if ((await s.page.getByRole('region', { name: region }).count()) > 0) return s;
    await s.context.close();
  }
  throw new Error(`the seller of ${path} is not among the sellers of the guide`);
}

/** The payment sheet: bKash, the test wallet number and PIN, pay, the wait, then on to the order. */
async function payInSheet(page: Page): Promise<void> {
  const sheet = page.getByRole('dialog');
  await sheet.getByRole('button', { name: /^bKash/ }).click();
  await sheet.getByLabel('bKash number').fill('01712345678');
  await sheet.getByLabel('bKash PIN').fill('1234');
  await sheet.getByRole('button', { name: /^Pay ৳/ }).click();
  await expect(page.getByRole('dialog', { name: 'Payment complete' })).toBeVisible({ timeout: 45_000 });
  await sheet.getByRole('button', { name: /^(Not now|Continue to your order)$/ }).click();
}

test('FR-PAY-01 FR-ESC-01 the buyer pays the reserved order on the simulated page and the order says the money is held', async ({ browser }) => {
  const { page, context, issues } = await asMember(browser, 'Rahim Ahmed');
  await page.goto(scenario('Rahim Ahmed', 'reserved, waiting for payment'), { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /^Pay ৳/ }).click();
  await payInSheet(page);
  await expect(page.getByRole('region', { name: 'Money for this order' })).toContainText('Held by TrustBazaar', { timeout: 20_000 });
  expect(issues, issues.join('\n')).toEqual([]);
  await context.close();
});

test('FR-HND-01 FR-HND-03 the buyer agrees a place, shows the one-time code at the meetup, the seller enters it with a photo, and the item is handed over', async ({
  browser,
}) => {
  const path = scenario('Nadia Islam', 'paid, money in escrow, waiting for the meetup');
  const buyer = await asMember(browser, 'Nadia Islam');
  await buyer.page.goto(path, { waitUntil: 'networkidle' });
  const handover = buyer.page.getByRole('region', { name: 'Meetup handover' });
  await expect(handover).toBeVisible({ timeout: 20_000 });
  const seller = await sellerOf(browser, path, 'Meetup handover');
  const sp = seller.page;
  // a place and a time, if none is agreed yet
  const propose = buyer.page.getByRole('button', { name: 'Propose a place and time' });
  if (await propose.count()) {
    await propose.click();
    const proposal = buyer.page.getByRole('dialog', { name: 'Propose a place and time' });
    const tomorrow = new Date(Date.now() + 6 * 3_600_000 + 24 * 3_600_000).toISOString().slice(0, 10);
    await proposal.getByLabel('Another public place').check();
    await proposal.getByLabel('Name of the place').fill('Dhanmondi Lake, near Rabindra Sarobar');
    await proposal.getByLabel('Date and time (Dhaka time)').fill(`${tomorrow}T16:00`);
    await proposal.getByRole('button', { name: 'Send the proposal' }).click();
    await expect(handover.getByRole('heading', { name: 'Your proposal' })).toBeVisible();
    await sp.goto(path);
    await sp.getByRole('region', { name: 'Meetup handover' }).getByRole('button', { name: 'Accept' }).click();
    await expect(sp.getByRole('region', { name: 'Meetup handover' }).getByText('Agreed', { exact: true })).toBeVisible();
  }
  await buyer.page.reload();
  await handover.getByRole('button', { name: 'Show code' }).click();
  const terms = buyer.page.getByRole('dialog', { name: 'Before you see the code' });
  await terms.getByRole('checkbox').check();
  await terms.getByRole('button', { name: 'I agree, show the code' }).click();
  const shown = buyer.page.getByRole('dialog', { name: 'Your handover code' });
  const spoken = await shown.getByText(/^\d( \d){5}$/).textContent();
  await shown.getByRole('button', { name: 'Done' }).click();
  await sp.goto(path);
  await sp.getByRole('region', { name: 'Meetup handover' }).getByRole('button', { name: 'Start the handover' }).click();
  const entering = sp.getByRole('dialog', { name: "Enter the buyer's code" });
  const chooser = sp.waitForEvent('filechooser');
  await entering.getByText('Add a photo of the item').click();
  await (await chooser).setFiles([photo(4)]);
  await expect(entering.getByText('1 / 3')).toBeVisible();
  await entering.getByRole('button', { name: 'Continue' }).click();
  await entering.getByLabel("Buyer's code").fill(spoken!.replace(/ /g, ''));
  await entering.getByRole('button', { name: 'Confirm the handover' }).click();
  await expect(sp.getByRole('region', { name: 'Money for this order' })).toContainText('Delivered. You are paid when the buyer confirms');
  // the buyer confirms receipt: the money goes to the seller
  await buyer.page.reload();
  await buyer.page.getByRole('button', { name: 'Confirm you received the item' }).click();
  const release = buyer.page.getByRole('dialog', { name: 'Confirm you received the item' });
  await release.getByRole('button', { name: /^Release ৳/ }).click();
  await expect(buyer.page.getByText('Completed', { exact: true })).toBeVisible();
  await expect(buyer.page.getByText(/^Your payment of ৳[\d,]+ was released to the seller on /)).toBeVisible();
  await sound(buyer.page, 'order after release');
  expect(buyer.issues, buyer.issues.join('\n')).toEqual([]);
  expect(seller.issues, seller.issues.join('\n')).toEqual([]);
  await Promise.all([buyer.context.close(), seller.context.close()]);
});

test('FR-TRU-01 after release the buyer rates the seller once', async ({ browser }) => {
  const { page, context } = await asMember(browser, 'Nadia Islam');
  await page.goto(scenario('Nadia Islam', 'paid, money in escrow, waiting for the meetup'), { waitUntil: 'networkidle' });
  const rate = page.getByRole('region', { name: 'Ratings' });
  await expect(rate).toBeVisible();
  await rate.getByRole('radio', { name: '4 of 5 stars' }).check({ force: true });
  await rate.getByRole('button', { name: 'Send the rating' }).click();
  await expect(rate.getByRole('radio')).toHaveCount(0, { timeout: 15_000 });
  await context.close();
});

test('FR-DSP-01 FR-DSP-02 the buyer opens a dispute on a handed-over order with a photo; the seller answers in the dispute chat; two operators decide it', async ({
  browser,
}) => {
  const path = scenario('Tasnim Akter', 'handed over by hand, no dispute yet');
  const buyer = await asMember(browser, 'Tasnim Akter');
  await buyer.page.goto(path, { waitUntil: 'networkidle' });
  const panel = buyer.page.getByRole('region', { name: 'Dispute' });
  await expect(panel).toBeVisible({ timeout: 20_000 });
  await panel.getByRole('button', { name: 'Open a dispute' }).click();
  const dispute = buyer.page.getByRole('dialog', { name: 'Open a dispute' });
  await dispute.getByLabel('The item is not as described').check();
  await dispute.getByLabel('Describe the problem').fill('The screen has a deep scratch that the listing did not show.');
  const chooser = buyer.page.waitForEvent('filechooser');
  await dispute.getByText('Choose files').click();
  await (await chooser).setFiles([photo(3)]);
  await dispute.getByRole('button', { name: 'Continue' }).click();
  const opening = buyer.page.getByRole('dialog', { name: 'Before you open a dispute' });
  await opening.getByRole('checkbox').check();
  await opening.getByRole('button', { name: 'Open the dispute' }).click();
  await expect(buyer.page.getByRole('region', { name: 'Money for this order' })).toContainText('is frozen while TrustBazaar reviews your dispute.');
  const disputeId = await buyer.page.evaluate(async (p) => {
    const r = await fetch(`/api/v1${p}/disputes`, { credentials: 'same-origin' });
    return ((await r.json()) as { items: { id: string }[] }).items[0].id;
  }, path);
  const ref = disputeId.slice(0, 8);

  // the seller answers in the dispute chat, which the order's Dispute panel opens
  const seller = await sellerOf(browser, path, 'Dispute');
  await seller.page
    .getByRole('region', { name: 'Dispute' })
    .getByRole('link', { name: /^Open dispute chat/ })
    .click();
  // the seller is shown what he is accused of: the buyer's description and the buyer's photo, read-only (U9-12)
  await expect(seller.page.getByRole('heading', { name: "The buyer's complaint" })).toBeVisible();
  await expect(seller.page.getByText('The screen has a deep scratch that the listing did not show.')).toBeVisible();
  const photoLink = seller.page.getByRole('link', { name: 'Photo 1' });
  await expect(photoLink).toBeVisible();
  expect((await seller.context.request.get((await photoLink.getAttribute('href'))!)).status()).toBe(200);
  await seller.page.getByLabel('Write a message').fill('The item was checked before the sale; the photos show it was in the condition described.');
  await seller.page.getByRole('button', { name: 'Send', exact: true }).click();
  await expect(seller.page.getByText('The item was checked before the sale; the photos show it was in the condition described.')).toBeVisible();
  await seller.context.close();

  // the first operator claims the case and decides
  const op = await asStaff(browser, 'operator@trustbazaar.test');
  await op.page.goto('/staff/queues/disputes', { waitUntil: 'networkidle' });
  await op.page.getByRole('button', { name: `Claim ${ref}` }).click();
  await op.page.getByRole('link', { name: `Open ${ref}` }).click();
  await expect(op.page.getByRole('heading', { name: `Dispute ${ref}` })).toBeVisible();
  const decide = op.page.getByRole('form', { name: 'Decide the dispute' });
  const needsSecond = await decide
    .getByText("This decision needs a second operator's approval.")
    .waitFor({ timeout: 8000 })
    .then(() => 1)
    .catch(() => 0);
  await decide.getByLabel('Refund after the item is returned').check();
  await decide.getByRole('group', { name: 'Who pays to send the item back' }).getByLabel('Buyer').check();
  await decide.getByLabel('Reason (recorded with the action)').fill('The buyer photo shows the scratch; the listing declared no defects.');
  await decide.getByRole('button', { name: 'Decide' }).click();
  await op.page.getByRole('dialog', { name: 'Decide the dispute' }).getByRole('button', { name: 'Decide' }).click();
  await expect(op.page.getByRole('dialog', { name: 'Decide the dispute' })).toBeHidden();
  if (needsSecond > 0) {
    const op2 = await asStaff(browser, 'operator2@trustbazaar.test');
    await op2.page.goto('/staff/approvals', { waitUntil: 'networkidle' });
    const proposal = op2.page.getByRole('listitem').filter({ hasText: `dispute ${ref}` });
    await proposal.getByLabel('Note (optional)').fill('Agree.');
    await proposal.getByRole('button', { name: 'Approve' }).click();
    await proposal
      .getByRole('dialog', { name: /^Approve:/ })
      .getByRole('button', { name: 'Approve' })
      .click();
    await expect(op2.page.getByRole('listitem').filter({ hasText: `dispute ${ref}` })).toHaveCount(0);
    await op2.context.close();
  }
  await buyer.page.goto(path, { waitUntil: 'networkidle' });
  await sound(buyer.page, 'the order after the decision');
  await expect(buyer.page.getByRole('region', { name: 'Dispute' })).toContainText(/decid|return|refund/i);
  expect(buyer.issues, buyer.issues.join('\n')).toEqual([]);
  await Promise.all([buyer.context.close(), op.context.close()]);
});

test('FR-DSP-03 a dispute waiting for the seller: the seller opens the dispute chat and answers', async ({ browser }) => {
  const { page, context, issues } = await asMember(browser, 'Fatema Begum');
  await page.goto(scenario('Fatema Begum', 'the same dispute as the seller'), { waitUntil: 'networkidle' });
  await page
    .getByRole('region', { name: 'Dispute' })
    .getByRole('link', { name: /^Open dispute chat/ })
    .click();
  await page.getByLabel('Write a message').fill('The laptop was checked before it was sold; the photos show the screen was clean.');
  await page.getByRole('button', { name: 'Send', exact: true }).click();
  await expect(page.getByText('The laptop was checked before it was sold; the photos show the screen was clean.')).toBeVisible();
  expect(issues, issues.join('\n')).toEqual([]);
  await context.close();
});

test('FR-DSP-07 FR-SEC-FOUR a decision of ৳20,000 or more waits in Approvals and the second operator approves it', async ({ browser }) => {
  const { page, context, issues } = await asStaff(browser, 'operator2@trustbazaar.test');
  await page.goto('/staff/approvals', { waitUntil: 'networkidle' });
  const first = page
    .getByRole('listitem')
    .filter({ has: page.getByRole('button', { name: 'Approve' }) })
    .first();
  await expect(first, 'the guide says one decision is waiting for a second operator').toBeVisible();
  await first.getByRole('button', { name: 'Approve' }).click();
  await page
    .getByRole('dialog', { name: /^Approve:/ })
    .getByRole('button', { name: 'Approve' })
    .click();
  await expect(page.getByRole('dialog', { name: /^Approve:/ })).toBeHidden();
  expect(issues, issues.join('\n')).toEqual([]);
  await context.close();
  expect(totp(staffOf('operator2@trustbazaar.test').totpSecret)).toMatch(/^\d{6}$/);
});

test('FR-AUC-11 FR-AUC-12 FR-AUC-13 a bidder is outbid by another member and told so on the page without reloading', async ({ browser }) => {
  const a = await asMember(browser, 'Rahim Ahmed');
  const b = await asMember(browser, 'Nadia Islam');
  await a.page.goto('/search?saleFormat=auction&sort=ending_soon', { waitUntil: 'networkidle' });
  const link = a.page.locator('a[href^="/listings/"]').nth(4);
  const path = await link.getAttribute('href');
  await Promise.all([a.page.goto(path!), b.page.goto(path!)]);
  const bid = async (p: Page, amount: string) => {
    await p.getByLabel('Your maximum bid (taka)').fill(amount);
    await p.getByRole('button', { name: 'Place bid' }).click();
    await p
      .getByRole('dialog', { name: 'Confirm your bid' })
      .getByRole('button', { name: /^Bid ৳/ })
      .click();
  };
  const now = Number((await a.page.locator('body').innerText()).match(/৳([\d,]+)/)?.[1].replace(/,/g, '') ?? '1000');
  const low = String(Math.ceil((now * 1.5) / 100) * 100);
  const high = String(Math.ceil((now * 3) / 100) * 100);
  await bid(a.page, low);
  await expect(a.page.getByText(/You are leading/).first()).toBeVisible({ timeout: 20_000 });
  await bid(b.page, high);
  await expect(a.page.getByText('You have been outbid.').first()).toBeVisible({ timeout: 20_000 });
  expect(a.issues, a.issues.join('\n')).toEqual([]);
  await Promise.all([a.context.close(), b.context.close()]);
});

test('FR-KYC-05 an operator claims an identity check from the queue, reads the sealed document with a reason, and approves the member', async ({ browser }) => {
  const op = await asStaff(browser, 'operator@trustbazaar.test');
  const page = op.page;
  await page.goto('/staff/queues/kyc', { waitUntil: 'networkidle' });
  const claim = page.getByRole('button', { name: /^Claim / }).first();
  await expect(claim, 'the guide says three people wait in the identity-check queue').toBeVisible();
  const ref = ((await claim.getAttribute('aria-label')) ?? (await claim.innerText())).replace(/^Claim /, '').trim();
  await claim.click();
  await page.getByRole('link', { name: `Open ${ref}` }).click();
  await expect(page.getByRole('heading', { name: `KYC submission ${ref}` })).toBeVisible();
  await page.getByRole('button', { name: 'Show' }).first().click();
  await page.getByLabel('Why you need to see the Front of the document').fill('Checking the document against the details typed');
  await page.getByRole('button', { name: 'Open with this reason' }).click();
  const link = page.getByRole('link', { name: 'Open the file' });
  const file = await op.context.request.get((await link.getAttribute('href'))!);
  expect(file.headers()['content-type']).toMatch(/^image\//);
  await page.getByLabel('Approve: the member is verified').check();
  await page.getByLabel('Reason (recorded with the action)').fill('Document and selfies match the details');
  await page.getByRole('button', { name: 'Decide' }).click();
  await page.getByRole('dialog', { name: 'Decide the submission' }).getByRole('button', { name: 'Decide' }).click();
  await expect(page.getByRole('dialog', { name: 'Decide the submission' })).toBeHidden();
  expect(op.issues, op.issues.join('\n')).toEqual([]);
  await op.context.close();
  expect(member('Rahim Ahmed').phone).toMatch(/^01\d{9}$/);
});

test("FR-GAM-05 FR-GAM-07 FR-GAM-10 SEC-GAM-01 the sealed game-account handover: the buyer's key is made in the buyer's browser, the seller seals the login details for it, only that browser opens them", async ({
  browser,
}) => {
  test.setTimeout(240_000);
  const buyer = await asMember(browser, 'Rahim Ahmed');
  const shopper = buyer.page;
  await shopper.goto(listingPath('eFootball account'), { waitUntil: 'networkidle' });
  await shopper.getByRole('link', { name: 'Buy now' }).click();
  await expect(shopper.getByText(/^Use this same browser on this device to open the credentials\./)).toBeVisible();
  await shopper.getByRole('button', { name: 'Continue to payment' }).click();
  await expect(shopper.getByText('Waiting for payment')).toBeVisible();
  const orderPath = new URL(shopper.url()).pathname;
  const orderId = orderPath.split('/').pop()!;
  // the publisher-risk notice, then the key is created in this browser, on the strict page
  await shopper.getByLabel(/^I have read this/).check();
  await shopper.getByRole('button', { name: 'Confirm' }).click();
  await shopper.getByRole('link', { name: 'Create the key in this browser' }).click();
  await shopper.waitForURL(`**/secure/orders/${orderId}/key`);
  await shopper.getByRole('button', { name: 'Create the key in this browser' }).click();
  await expect(shopper.getByText('Your key is created. You can go back to the order and pay.')).toBeVisible();
  const fingerprint = await shopper.getByText(/^[0-9a-f]{4}(-[0-9a-f]{4}){4}$/).textContent();
  await shopper.getByRole('link', { name: 'Back to the order' }).click();
  await expect(shopper.getByText('Your key is ready in this browser. You can pay now.')).toBeVisible();
  await shopper.getByRole('button', { name: /^Pay ৳/ }).click();
  await payInSheet(shopper);
  await shopper.waitForURL((u) => u.pathname === orderPath);

  // the seller is asked for the login details and seals them in their own browser, for the buyer's key
  const seller = await asMember(browser, 'Rina Das');
  await seller.page.goto(orderPath, { waitUntil: 'networkidle' });
  await seller.page.getByRole('link', { name: 'Send the login details' }).click({ timeout: 30_000 });
  await seller.page.waitForURL(`**/secure/orders/${orderId}/deliver`);
  await expect(seller.page.getByRole('region', { name: "The buyer's key" }).getByText(fingerprint!, { exact: true })).toBeVisible();
  await seller.page.getByLabel('Login (e-mail, phone or user name)').fill('division1.player@example.com');
  await seller.page.getByLabel('Password', { exact: true }).fill('Correct-Horse-Battery-9');
  await seller.page.getByLabel('Recovery or backup codes').fill('8F2K-11QX\n9Z3M-22RW');
  await seller.page.getByLabel('A note for the buyer').fill('Not linked to any phone number.');
  const sent = seller.page.waitForResponse((r) => r.url().includes(`/orders/${orderId}/game/`) && r.request().method() === 'POST');
  await seller.page.getByRole('button', { name: 'Lock and send' }).click();
  const body = (await sent).request().postData() ?? '';
  expect(body).not.toContain('Correct-Horse-Battery-9'); // only the sealed form leaves the seller's browser
  expect(body).not.toContain('division1.player@example.com');
  await expect(seller.page.getByText('The login details are sent. Nothing you typed is kept in this page.')).toBeVisible();

  // the buyer opens them in the browser that holds the key
  await shopper.goto(orderPath);
  await shopper.getByRole('link', { name: 'Open the login details' }).click({ timeout: 30_000 });
  const details = shopper.getByRole('region', { name: 'Login details' });
  await expect(details.getByRole('definition').filter({ hasText: 'division1.player@example.com' })).toBeVisible();
  await expect(details.getByRole('definition').filter({ hasText: 'Correct-Horse-Battery-9' })).toBeVisible();
  await expect(shopper.getByRole('button', { name: 'Done: Change the password' })).toBeVisible();

  // the same buyer in another browser, without the key, cannot read them
  const elsewhere = await asMember(browser, 'Rahim Ahmed');
  await elsewhere.page.goto(`/secure/orders/${orderId}/credentials`);
  await expect(elsewhere.page.getByRole('alert')).toHaveText('This browser does not have the key for these login details.');
  await expect(elsewhere.page.getByText('Correct-Horse-Battery-9')).toHaveCount(0);
  await Promise.all([buyer.context.close(), seller.context.close(), elsewhere.context.close()]);
});
