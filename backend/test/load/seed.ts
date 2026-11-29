// The data of the reference load (NFR-PERF-01; U9-03), written straight to the database of a running Compose system and handed to k6 as one JSON file:
//   - a catalogue of LOAD_LISTINGS active listings (100,000 by default), two photos each, searchable by words, category, price and condition;
//   - LOAD_BROWSERS signed-in users for the browsing load (500), LOAD_BIDDERS bidders for one auction (150: one bidder may place CP-35's 10 bids a minute
//     on an auction, so 20 bids a second need at least 120), LOAD_BUYERS buyers who will all try the last unit of one listing (50) and LOAD_PAYERS who pay (20);
//   - LOAD_CHATS pairs for chat (25): a buyer who opens a conversation about a listing and its seller, who is online and receives the messages;
//   - LOAD_BIDS_STORED bids already stored (1,000,000: NFR-SCL-03), on 500 closed auctions of the past;
//   - one open auction and one fixed-price listing with one unit left.
// Sessions and CSRF values are made with the backend's own keys (the same as the system under test: the runner exports its values), so no one signs in:
// a password check costs a deliberate 100 ms of Argon2 and the sign-in routes are rate limited, and neither is what is measured here.
//
//   DATABASE_URL=postgres://tb_app:...@localhost:55440/trustbazaar REDIS_URL=redis://:...@localhost:56440/0 PUBLIC_ORIGIN=http://localhost:18081 \
//   LOAD_OUT=loadtest/fixtures.json npx ts-node --transpile-only test/load/seed.ts
import { randomUUID } from 'crypto';
import { writeFileSync } from 'fs';
import { DataSource } from 'typeorm';
import { seedAreas } from '../../src/areas-seed';
import { openAuction } from '../support/auctions';
import { IdentityFixtures } from '../support/identity';
import { requireEnv } from '../support/env';

const n = (name: string, fallback: number): number => Number(process.env[name] ?? fallback);
const LISTINGS = n('LOAD_LISTINGS', 100_000);
const BROWSERS = n('LOAD_BROWSERS', 500);
const BIDDERS = n('LOAD_BIDDERS', 150);
const BUYERS = n('LOAD_BUYERS', 50);
const PAYERS = n('LOAD_PAYERS', 20);
const CHATS = n('LOAD_CHATS', 25);
const BIDS_STORED = n('LOAD_BIDS_STORED', 1_000_000);
const HISTORY_AUCTIONS = 500;
const SELLERS = 20;
const SESSION_SECONDS = 6 * 60 * 60;

const CATEGORIES = [
  ['mobile-phones', 'Phones', 'ফোন'],
  ['laptops-computers', 'Laptops and computers', 'ল্যাপটপ ও কম্পিউটার'],
  ['cameras', 'Cameras', 'ক্যামেরা'],
  ['home-appliances', 'Home appliances', 'গৃহস্থালি সরঞ্জাম'],
  ['furniture', 'Furniture', 'আসবাবপত্র'],
  ['books', 'Books', 'বই'],
  ['bikes', 'Bikes', 'সাইকেল'],
  ['fashion', 'Fashion', 'ফ্যাশন'],
] as const;
const WORDS = [
  'Samsung',
  'Xiaomi',
  'Walton',
  'Apple',
  'Canon',
  'Sony',
  'Dell',
  'Lenovo',
  'Hero',
  'Singer',
  'Philips',
  'Nikon',
  'Realme',
  'Oppo',
  'Vivo',
  'Asus',
];
const NOUNS = ['phone', 'laptop', 'camera', 'fan', 'fridge', 'chair', 'table', 'book', 'bike', 'jacket', 'watch', 'speaker'];
const DISTRICTS = ['Dhaka', 'Chattogram', 'Sylhet', 'Rajshahi', 'Khulna', 'Barishal', 'Rangpur', 'Mymensingh'];

/** A source address of its own for every client, so the per-address limits are as they are for real visitors (the load generator is one machine). */
const ip = (i: number) => `10.${(i >> 16) & 255}.${(i >> 8) & 255}.${i & 255}`;

async function main() {
  const t0 = Date.now();
  const say = (m: string) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1)} s] ${m}`);
  const url = requireEnv('DATABASE_URL');
  const origin = process.env.PUBLIC_ORIGIN ?? 'http://localhost:8080';
  const fx = await IdentityFixtures.open();
  const ds = await new DataSource({ type: 'postgres', url }).initialize();
  await seedAreas(ds);

  // reference data the application's administrators keep: the categories
  for (const [i, [slug, en, bn]] of CATEGORIES.entries()) {
    await fx.query(
      `INSERT INTO listings.categories (slug, name_en, name_bn, item_kind, sort_order) VALUES ($1, $2, $3, 'physical', $4) ON CONFLICT (slug) DO NOTHING`,
      [slug, en, bn, i],
    );
  }
  const categories = await fx.query<{ id: number; slug: string }>(
    `SELECT id, slug FROM listings.categories WHERE item_kind = 'physical' AND NOT prohibited ORDER BY id`,
  );
  say(`${categories.length} categories`);

  const sellers: string[] = [];
  for (let i = 0; i < SELLERS; i++) sellers.push(await fx.user({ kyc: 'verified' }));

  // the catalogue: set-based SQL, drafts first (two photos each: the database refuses to publish fewer), then published in one statement
  const have = Number((await fx.query<{ c: string }>(`SELECT count(*) AS c FROM listings.listings WHERE title LIKE '%(load %'`))[0].c);
  if (have < LISTINGS) {
    const make = LISTINGS - have;
    await fx.query(
      `INSERT INTO listings.listings (seller_id, item_kind, sale_format, category_id, title, description, condition, no_visible_defects, fulfilment_options,
                                      area_district, approx_lat, approx_lng, price, quantity_total, quantity_available, status)
       SELECT ($1::uuid[])[1 + (g % $2::int)], 'physical', 'fixed_price', ($3::smallint[])[1 + (g % $4::int)],
              ($5::text[])[1 + (g % $6::int)] || ' ' || ($7::text[])[1 + ((g / 7) % $8::int)] || ' (load ' || (g + $9::int) || ')',
              'A used item in working order, listed for the reference load test, number ' || (g + $9::int) || '.',
              (ARRAY['new','like_new','used'])[1 + (g % 3)]::listings.item_condition, true, 'pickup_only',
              ($10::text[])[1 + (g % $11::int)], 23.5 + (g % 200) / 100.0, 90.0 + (g % 150) / 100.0,
              (50000 + (g * 7919) % 49950000)::bigint, 1 + (g % 3), 1 + (g % 3), 'draft'
         FROM generate_series(1, $12::int) AS g`,
      [
        sellers,
        sellers.length,
        categories.map((c) => c.id),
        categories.length,
        WORDS,
        WORDS.length,
        NOUNS,
        NOUNS.length,
        have,
        DISTRICTS,
        DISTRICTS.length,
        make,
      ],
    );
    say(`${make} listings inserted as drafts`);
    await fx.query(
      `INSERT INTO listings.listing_photos (listing_id, position, storage_key, width, height)
       SELECT l.id, p.position, md5(l.id::text || p.position), 800, 600 FROM listings.listings l CROSS JOIN (VALUES (1), (2)) AS p(position)
        WHERE l.status = 'draft' AND l.title LIKE '%(load %'`,
    );
    say('photos inserted');
    await fx.query(
      `UPDATE listings.listings SET status = 'active', published_at = now() - (random() * interval '30 days') WHERE status = 'draft' AND title LIKE '%(load %'`,
    );
    say('listings published');
    await fx.query('ANALYZE listings.listings');
  }
  const total = Number((await fx.query<{ c: string }>(`SELECT count(*) AS c FROM listings.listings WHERE status = 'active'`))[0].c);
  say(`${total} active listings in the catalogue`);

  // the people: each with a session of six hours and the cookies, Origin and CSRF header of a browser
  let seq = 1;
  const person = async (): Promise<{ userId: string; ip: string; headers: Record<string, string> }> => {
    const userId = await fx.user({ kyc: 'verified' });
    const sid = await fx.session({ userId }, { idleSeconds: SESSION_SECONDS, absoluteSeconds: SESSION_SECONDS });
    const headers = fx.headers(sid, userId, 'user', { ttlSeconds: SESSION_SECONDS });
    const address = ip(seq++);
    return { userId, ip: address, headers: { ...headers, 'x-forwarded-for': address } };
  };
  const many = async (count: number) => {
    const out: Awaited<ReturnType<typeof person>>[] = [];
    for (let i = 0; i < count; i++) out.push(await person());
    return out;
  };
  const browsers = await many(BROWSERS);
  const bidders = await many(BIDDERS);
  const buyers = await many(BUYERS);
  const payers = await many(PAYERS);
  const chatBuyers = await many(CHATS);
  const chatSellers = await many(CHATS);
  say(`${browsers.length + bidders.length + buyers.length + payers.length} signed-in people`);

  // the bids of the past (NFR-SCL-03: the targets hold with 1,000,000 bids stored): closed auctions without a winner, each with its share of the bids
  const haveBids = Number((await fx.query<{ c: string }>(`SELECT count(*) AS c FROM auctions.bids`))[0].c);
  if (haveBids < BIDS_STORED) {
    const haveHistory = Number((await fx.query<{ c: string }>(`SELECT count(*) AS c FROM listings.listings WHERE title LIKE '%(history %'`))[0].c);
    if (haveHistory < HISTORY_AUCTIONS) {
      // as the real flow makes them: a draft with two photos, published, the auction row, then ended
      await fx.query(
        `INSERT INTO listings.listings (seller_id, item_kind, sale_format, category_id, title, description, condition, no_visible_defects, fulfilment_options,
                                        area_district, approx_lat, approx_lng, quantity_total, quantity_available, status)
         SELECT $1::uuid, 'physical', 'auction', $2::smallint, 'Past auction (history ' || (g + $4::int) || ')', 'An auction of the past, with its bids, for the reference load test.',
                'used', true, 'pickup_only', 'Dhaka', 23.81, 90.41, 1, 1, 'draft'
           FROM generate_series(1, $3::int) AS g`,
        [sellers[3], categories[0].id, HISTORY_AUCTIONS - haveHistory, haveHistory],
      );
      await fx.query(
        `INSERT INTO listings.listing_photos (listing_id, position, storage_key, width, height)
         SELECT l.id, p.position, md5(l.id::text || p.position), 800, 600 FROM listings.listings l CROSS JOIN (VALUES (1), (2)) AS p(position)
          WHERE l.status = 'draft' AND l.title LIKE '%(history %'`,
      );
      await fx.query(
        `UPDATE listings.listings SET status = 'active', published_at = now() - interval '60 days' WHERE status = 'draft' AND title LIKE '%(history %'`,
      );
      await fx.query(
        `INSERT INTO auctions.auctions (listing_id, seller_id, start_price, inc_bps, inc_min, snipe_window, snipe_extension, starts_at, original_end_at, end_at, status,
                                        leader_id, leader_max, current_price, bid_count, version, closed_at)
         SELECT l.id, l.seller_id, 100000, 200, 5000, interval '2 minutes', interval '2 minutes', now() - interval '50 days', now() - interval '45 days', now() - interval '45 days',
                'unsold', $1::uuid, 500000000, 300000, 2000, 2000, now() - interval '45 days'
           FROM listings.listings l WHERE l.title LIKE '%(history %' AND l.status = 'active' AND NOT EXISTS (SELECT 1 FROM auctions.auctions x WHERE x.listing_id = l.id)`,
        [bidders[0].userId],
      );
      await fx.query(`UPDATE listings.listings SET status = 'ended_unsold' WHERE status = 'active' AND title LIKE '%(history %'`);
    }
    const perAuction = Math.ceil((BIDS_STORED - haveBids) / HISTORY_AUCTIONS);
    await fx.query(
      `INSERT INTO auctions.bids (auction_id, bidder_id, max_amount, received_at, outcome, price_after, leader_after)
       SELECT a.listing_id, ($1::uuid[])[1 + (g % $2::int)], 100000 + g * 10, now() - interval '50 days' + g * interval '3 minutes', 'outbid', 100000 + g * 10, ($1::uuid[])[1 + (g % $2::int)]
         FROM auctions.auctions a JOIN listings.listings l ON l.id = a.listing_id AND l.title LIKE '%(history %' CROSS JOIN generate_series(1, $3::int) AS g`,
      [bidders.map((b) => b.userId), bidders.length, perAuction],
    );
    await fx.query('ANALYZE auctions.bids');
    say(`${(await fx.query<{ c: string }>(`SELECT count(*) AS c FROM auctions.bids`))[0].c} bids stored`);
  }

  // one auction (a small increment, so the price stays in a sane range under 1,200 bids) and one fixed-price listing with one unit left
  const auctionId = await openAuction(fx, sellers[0], categories[0].id, { start: '100000', endsIn: '1 day' });
  await fx.query(`UPDATE auctions.auctions SET inc_bps = 1, inc_min = 100 WHERE listing_id = $1`, [auctionId]);
  const [{ id: lastUnitId }] = await fx.query<{ id: string }>(
    `INSERT INTO listings.listings (seller_id, item_kind, sale_format, category_id, title, description, condition, no_visible_defects, fulfilment_options,
                                    area_district, approx_lat, approx_lng, price, quantity_total, quantity_available, status)
     VALUES ($1, 'physical', 'fixed_price', $2, 'Canon camera, the last one', 'The last unit, for the purchase race of the reference load.', 'used', true,
             'pickup_only', 'Dhaka', 23.81, 90.41, 500000, 1, 1, 'draft') RETURNING id`,
    [sellers[1], categories[2].id],
  );
  for (const position of [1, 2])
    await fx.query(`INSERT INTO listings.listing_photos (listing_id, position, storage_key, width, height) VALUES ($1, $2, $3, 800, 600)`, [
      lastUnitId,
      position,
      randomUUID().replace(/-/g, ''),
    ]);
  await fx.query(`UPDATE listings.listings SET status = 'active', published_at = now() WHERE id = $1`, [lastUnitId]);
  // listings for the payers: one each, so no two payers meet on one unit
  const payerListings: string[] = [];
  for (let i = 0; i < PAYERS; i++) {
    const [{ id }] = await fx.query<{ id: string }>(
      `INSERT INTO listings.listings (seller_id, item_kind, sale_format, category_id, title, description, condition, no_visible_defects, fulfilment_options,
                                      area_district, approx_lat, approx_lng, price, quantity_total, quantity_available, status)
       VALUES ($1, 'physical', 'fixed_price', $2, $3, 'A listing for one payment of the reference load.', 'used', true, 'pickup_only', 'Dhaka', 23.81, 90.41, 120000,
               5, 5, 'draft') RETURNING id`,
      [sellers[2], categories[0].id, `Payment listing ${i + 1} (payer ${i + 1})`],
    );
    for (const position of [1, 2])
      await fx.query(`INSERT INTO listings.listing_photos (listing_id, position, storage_key, width, height) VALUES ($1, $2, $3, 800, 600)`, [
        id,
        position,
        randomUUID().replace(/-/g, ''),
      ]);
    await fx.query(`UPDATE listings.listings SET status = 'active', published_at = now() WHERE id = $1`, [id]);
    payerListings.push(id);
  }
  // a listing for each chat seller, owned by that seller (a conversation is opened with the seller of a listing)
  const chatListings: string[] = [];
  for (const seller of chatSellers) {
    const [{ id }] = await fx.query<{ id: string }>(
      `INSERT INTO listings.listings (seller_id, item_kind, sale_format, category_id, title, description, condition, no_visible_defects, fulfilment_options,
                                      area_district, approx_lat, approx_lng, price, quantity_total, quantity_available, status)
       VALUES ($1, 'physical', 'fixed_price', $2, $3, 'A listing that a chat of the reference load is about.', 'used', true, 'pickup_only', 'Dhaka', 23.81, 90.41, 90000,
               5, 5, 'draft') RETURNING id`,
      [seller.userId, categories[0].id, `Chat listing (chat ${chatListings.length + 1})`],
    );
    for (const position of [1, 2])
      await fx.query(`INSERT INTO listings.listing_photos (listing_id, position, storage_key, width, height) VALUES ($1, $2, $3, 800, 600)`, [
        id,
        position,
        randomUUID().replace(/-/g, ''),
      ]);
    await fx.query(`UPDATE listings.listings SET status = 'active', published_at = now() WHERE id = $1`, [id]);
    chatListings.push(id);
  }
  const sample = await fx.query<{ id: string }>(
    `SELECT id FROM listings.listings WHERE status = 'active' AND title LIKE '%(load %' ORDER BY random() LIMIT 3000`,
  );
  say("the auction, the last-unit listing and the payers' listings");

  writeFileSync(
    process.env.LOAD_OUT ?? 'loadtest/fixtures.json',
    JSON.stringify(
      {
        origin,
        activeListings: total,
        categories,
        words: WORDS,
        nouns: NOUNS,
        listingIds: sample.map((r) => r.id),
        auctionId,
        lastUnitId,
        payerListings,
        browsers,
        bidders,
        buyers,
        payers,
        chatBuyers,
        chatSellers,
        chatListings,
      },
      null,
      0,
    ),
  );
  say(`fixtures written to ${process.env.LOAD_OUT ?? 'loadtest/fixtures.json'}`);
  await ds.destroy();
  await fx.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
