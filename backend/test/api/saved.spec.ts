import { randomInt, randomUUID } from 'crypto';
import { startApp, TestApp } from '../support/app';
import { IdentityFixtures } from '../support/identity';

// U10-29, FR-LST-14: a member's private list of saved listings, over HTTP against PostgreSQL and Redis.
describe('saved listings', () => {
  let t: TestApp;
  let fx: IdentityFixtures;
  let category: number;

  beforeAll(async () => {
    t = await startApp();
    fx = await IdentityFixtures.open();
    [{ id: category }] = await fx.query<{ id: number }>(
      `INSERT INTO listings.categories (slug, name_en, name_bn, item_kind) VALUES ($1, 'c', 'বি', 'physical') RETURNING id`,
      [`saved-${randomUUID().slice(0, 8)}`],
    );
  });
  afterAll(async () => {
    await fx?.close();
    await t?.close();
  });

  async function member() {
    const userId = await fx.user({ kyc: 'verified' });
    const sid = await fx.session({ userId });
    const ip = `203.0.113.${randomInt(1, 255)}, 10.7.${randomInt(0, 255)}.${randomInt(1, 255)}`;
    const call = (method: string, path: string, body?: unknown, extra: Record<string, string> = {}) =>
      fetch(t.url(path), {
        method,
        redirect: 'manual',
        headers: { ...fx.headers(sid, userId, 'user'), 'x-forwarded-for': ip, ...(body !== undefined ? { 'content-type': 'application/json' } : {}), ...extra },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    return { userId, sid, call };
  }
  async function listing(sellerId: string, status = 'active', title = 'Desk lamp') {
    const [{ id }] = await fx.query<{ id: string }>(
      `INSERT INTO listings.listings (seller_id, item_kind, sale_format, category_id, title, description, condition, no_visible_defects,
          fulfilment_options, area_district, approx_lat, approx_lng, price, quantity_total, quantity_available)
       VALUES ($1, 'physical', 'fixed_price', $2, $3, 'A desk lamp in good condition, for the saved-listing tests.', 'used', true,
          'pickup_only', 'Dhaka', 23.81, 90.41, 500000, 1, 1) RETURNING id`,
      [sellerId, category, title],
    );
    for (const n of [1, 2])
      await fx.query(`INSERT INTO listings.listing_photos (listing_id, position, storage_key, width, height) VALUES ($1, $2, $3, 1, 1)`, [
        id,
        n,
        randomUUID().replace(/-/g, ''),
      ]);
    if (status !== 'draft') await fx.query(`UPDATE listings.listings SET status = $2, published_at = now() WHERE id = $1`, [id, status]);
    return id;
  }
  const list = async (m: { call: (a: string, b: string) => Promise<Response> }, qs = '') => (await m.call('GET', `/me/saved${qs}`)).json();

  it('FR-LST-14 a member saves a listing, the listing page says it is saved, and the list shows it', async () => {
    const seller = await member();
    const buyer = await member();
    const id = await listing(seller.userId);
    expect((await buyer.call('PUT', `/me/saved/${id}`)).status).toBe(204);
    expect((await (await buyer.call('GET', `/listings/${id}`)).json()).saved).toBe(true);
    const guest = await (await fetch(t.url(`/listings/${id}`))).json();
    expect(guest.saved).toBe(false);
    const l = await list(buyer);
    expect(l).toMatchObject({ count: 1, limit: 200, nextCursor: null });
    expect(l.items[0]).toMatchObject({ id, available: true, title: 'Desk lamp', saleFormat: 'fixed_price', price: '500000' });
    expect(l.items[0].thumbUrl).toMatch(/thumb/);
  });

  it('FR-LST-14 saving twice keeps one row and removing a listing that is not saved is not an error', async () => {
    const seller = await member();
    const buyer = await member();
    const id = await listing(seller.userId);
    expect((await buyer.call('PUT', `/me/saved/${id}`)).status).toBe(204);
    expect((await buyer.call('PUT', `/me/saved/${id}`)).status).toBe(204);
    expect((await list(buyer)).count).toBe(1);
    expect((await buyer.call('DELETE', `/me/saved/${id}`)).status).toBe(204);
    expect((await buyer.call('DELETE', `/me/saved/${id}`)).status).toBe(204);
    expect((await list(buyer)).count).toBe(0);
    expect((await (await buyer.call('GET', `/listings/${id}`)).json()).saved).toBe(false);
  });

  it('FR-LST-14 the list is private: another member sees none of it, and the seller learns nothing from it', async () => {
    const seller = await member();
    const buyer = await member();
    const other = await member();
    const id = await listing(seller.userId);
    await buyer.call('PUT', `/me/saved/${id}`);
    expect((await list(other)).count).toBe(0);
    expect((await (await other.call('GET', `/listings/${id}`)).json()).saved).toBe(false);
    const asSeller = await (await seller.call('GET', `/listings/${id}`)).json();
    expect(JSON.stringify(asSeller)).not.toMatch(/saved[A-Za-z]*"?:\s*[1-9]/); // no count of savers in what the seller reads
    expect(asSeller.saved).toBe(false);
  });

  it('FR-LST-14 a listing that is not public cannot be saved, and a malformed or unknown id is not found', async () => {
    const seller = await member();
    const buyer = await member();
    const draft = await listing(seller.userId, 'draft');
    expect((await buyer.call('PUT', `/me/saved/${draft}`)).status).toBe(404);
    expect((await buyer.call('PUT', `/me/saved/${randomUUID()}`)).status).toBe(404);
    expect((await buyer.call('PUT', '/me/saved/not-an-id')).status).toBe(404);
    expect((await list(buyer)).count).toBe(0);
  });

  it('FR-LST-14 a listing that ended stays in the list as no longer available; a cancelled one shows only its id', async () => {
    const seller = await member();
    const buyer = await member();
    const sold = await listing(seller.userId, 'active', 'Sold lamp');
    const gone = await listing(seller.userId, 'active', 'Gone lamp');
    await buyer.call('PUT', `/me/saved/${sold}`);
    await buyer.call('PUT', `/me/saved/${gone}`);
    await fx.query(`UPDATE listings.listings SET status = 'sold' WHERE id = $1`, [sold]);
    await fx.query(`UPDATE listings.listings SET status = 'cancelled' WHERE id = $1`, [gone]);
    const items = (await list(buyer)).items as { id: string; available: boolean; title: string | null; thumbUrl: string | null }[];
    expect(items).toHaveLength(2);
    expect(items.find((i) => i.id === sold)).toMatchObject({ available: false, title: 'Sold lamp' });
    expect(items.find((i) => i.id === gone)).toMatchObject({ available: false, title: null, thumbUrl: null });
    expect((await buyer.call('DELETE', `/me/saved/${gone}`)).status).toBe(204);
    expect((await list(buyer)).count).toBe(1);
  });

  it('FR-LST-14 the list is newest first and pages by a cursor', async () => {
    const seller = await member();
    const buyer = await member();
    const ids: string[] = [];
    for (let i = 0; i < 23; i++) {
      const id = await listing(seller.userId, 'active', `Lamp ${i}`);
      ids.push(id);
      await fx.query(`INSERT INTO listings.saved_listings (user_id, listing_id, saved_at) VALUES ($1, $2, now() - make_interval(secs => $3))`, [
        buyer.userId,
        id,
        100 - i,
      ]);
    }
    const first = await list(buyer);
    expect(first.items).toHaveLength(20);
    expect(first.items[0].id).toBe(ids[22]); // saved last, shown first
    expect(first.count).toBe(23);
    const second = await list(buyer, `?cursor=${encodeURIComponent(first.nextCursor)}`);
    expect(second.items.map((i: { id: string }) => i.id)).toEqual([ids[2], ids[1], ids[0]]);
    expect(second.nextCursor).toBeNull();
    expect((await buyer.call('GET', '/me/saved?cursor=garbage')).status).toBe(400);
  });

  it('FR-LST-14 at most 200 listings can be saved; the 201st is refused with a clear message and a removal makes room', async () => {
    const seller = await member();
    const buyer = await member();
    const ids: string[] = [];
    for (let i = 0; i < 200; i++) ids.push(await listing(seller.userId, 'active', `Lamp number ${i}`));
    await fx.query(`INSERT INTO listings.saved_listings (user_id, listing_id) SELECT $1, unnest($2::uuid[])`, [buyer.userId, ids]);
    const extra = await listing(seller.userId, 'active', 'The 201st');
    const refused = await buyer.call('PUT', `/me/saved/${extra}`);
    expect(refused.status).toBe(409);
    expect((await refused.json()).type).toBe('/problems/saved-limit');
    expect((await buyer.call('PUT', `/me/saved/${ids[0]}`)).status).toBe(204); // already saved: nothing changes
    expect((await buyer.call('DELETE', `/me/saved/${ids[0]}`)).status).toBe(204);
    expect((await buyer.call('PUT', `/me/saved/${extra}`)).status).toBe(204);
  }, 120_000);

  it('FR-LST-14 saving needs a session: no session, an expired session and a staff session are refused (SEC-SDL-09)', async () => {
    const seller = await member();
    const id = await listing(seller.userId);
    for (const [method, path] of [
      ['PUT', `/me/saved/${id}`],
      ['DELETE', `/me/saved/${id}`],
      ['GET', '/me/saved'],
    ] as const) {
      expect((await fetch(t.url(path), { method })).status).toBe(401);
    }
    const userId = await fx.user({ kyc: 'verified' });
    const expired = await fx.session({ userId }, { idleSeconds: -60 });
    const r = await fetch(t.url('/me/saved'), { headers: fx.headers(expired, userId, 'user') });
    expect(r.status).toBe(401);
    const staffId = await fx.staff('operator');
    const staffSid = await fx.session({ staffId });
    expect([401, 403]).toContain((await fetch(t.url('/me/saved'), { headers: fx.headers(staffSid, staffId, 'staff') })).status);
  });

  it('FR-PRV-03 the saved listings are part of the data export, without the member id', async () => {
    const seller = await member();
    const buyer = await member();
    const id = await listing(seller.userId);
    await buyer.call('PUT', `/me/saved/${id}`);
    const rows = await fx.query<{ r: unknown }>(`SELECT to_jsonb(s) - 'user_id' AS r FROM listings.saved_listings s WHERE user_id = $1`, [buyer.userId]);
    expect(rows).toHaveLength(1);
    const { ListingsDataExport } = await import('../../src/modules/listings/services/data-export');
    const section = await t.app.get(ListingsDataExport).exportFor(buyer.userId);
    expect(JSON.stringify(section)).toContain(id);
    expect(JSON.stringify(section)).not.toContain(buyer.userId);
  });

  it('FR-ACC-11 closing an account deletes its saved list, and a listing that was saved by others stays', async () => {
    const seller = await member();
    const buyer = await member();
    const other = await member();
    const id = await listing(seller.userId);
    await buyer.call('PUT', `/me/saved/${id}`);
    await other.call('PUT', `/me/saved/${id}`);
    const { ListingsClosure } = await import('../../src/modules/listings/services/closure.consumers');
    await t.app.get(ListingsClosure).onClosed({ payload: { userId: buyer.userId } } as never);
    const left = await fx.query<{ user_id: string }>(`SELECT user_id FROM listings.saved_listings WHERE listing_id = $1`, [id]);
    expect(left.map((r) => r.user_id)).toEqual([other.userId]);
  });
});
