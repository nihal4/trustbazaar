import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { cursorAt, decodeCursor, encodeCursor } from '../../../kernel/http/cursor';
import { Problem } from '../../../kernel/http/problems';
import { ListingService, photoUrl } from './listing.service';

// Saved listings (U10-29, FR-LST-14; Decisions log, 2026-11-29): a member's private list of listings to come back to. The seller never sees it and no count is
// shown to anyone; it is part of the member's data export and is deleted when the account is closed (ListingsClosure). At most MAX_SAVED a member (DV-68). A listing
// that has ended or been removed stays in the list as "no longer available" until the member removes it; of a listing that is not public any more only its id is returned.
const MAX_SAVED = 200;
const PAGE = 20;

interface Row {
  id: string;
  saved_at: Date;
  cursor_at: string;
  status: string;
  seller_visible: boolean;
  title: string;
  item_kind: string;
  sale_format: string;
  condition: string | null;
  area_district: string | null;
  price: string | null;
  auction_end_at: Date | null;
  bid_count: number | null;
  photo_key: string | null;
}

const PUBLIC = ['active', 'sold', 'ended_unsold'];

@Injectable()
export class SavedService {
  constructor(
    private readonly db: DataSource,
    private readonly listings: ListingService,
  ) {}

  /** Saves a listing the member can see; saving it again changes nothing. A full list (MAX_SAVED) refuses a new one. */
  async save(userId: string, listingId: string): Promise<void> {
    await this.listings.visible(listingId, userId); // not-found for a listing the member may not see
    await this.db.transaction(async (m) => {
      await m.query(`SELECT pg_advisory_xact_lock(hashtextextended($1, 0))`, [`saved:${userId}`]); // two requests of one member count one after the other
      const [{ n, has }] = (await m.query(
        `SELECT count(*)::int AS n, coalesce(bool_or(listing_id = $2), false) AS has FROM listings.saved_listings WHERE user_id = $1`,
        [userId, listingId],
      )) as {
        n: number;
        has: boolean;
      }[];
      if (has) return;
      if (n >= MAX_SAVED) throw new Problem('saved-limit');
      await m.query(`INSERT INTO listings.saved_listings (user_id, listing_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [userId, listingId]);
    });
  }

  /** Removes a listing from the list; removing one that is not there is not an error. */
  async remove(userId: string, listingId: string): Promise<void> {
    await this.db.query(`DELETE FROM listings.saved_listings WHERE user_id = $1 AND listing_id = $2`, [userId, listingId]);
  }

  /** Whether this member saved the listing (the listing page's button). */
  async isSaved(userId: string, listingId: string): Promise<boolean> {
    const rows = (await this.db.query(`SELECT 1 FROM listings.saved_listings WHERE user_id = $1 AND listing_id = $2`, [userId, listingId])) as unknown[];
    return rows.length > 0;
  }

  /** The member's saved listings, newest first, a page at a time. */
  async list(userId: string, cursor: string | undefined) {
    const after = decodeCursor(cursor);
    const rows = (await this.db.query(
      `SELECT l.id, s.saved_at, ${cursorAt('s.saved_at')} AS cursor_at, l.status, l.seller_visible, l.title, l.item_kind, l.sale_format, l.condition, l.area_district,
              CASE WHEN l.sale_format = 'auction' THEN coalesce(a.current_price, a.start_price) ELSE l.price END AS price,
              a.end_at AS auction_end_at, a.bid_count, ph.storage_key AS photo_key
         FROM listings.saved_listings s
         JOIN listings.listings l ON l.id = s.listing_id
         LEFT JOIN auctions.auctions a ON a.listing_id = l.id
         LEFT JOIN LATERAL (SELECT storage_key FROM listings.listing_photos p WHERE p.listing_id = l.id AND p.removed_at IS NULL ORDER BY position LIMIT 1) ph ON true
        WHERE s.user_id = $1 AND ($2::timestamptz IS NULL OR (s.saved_at, s.listing_id) < ($2::timestamptz, $3::uuid))
        ORDER BY s.saved_at DESC, s.listing_id DESC
        LIMIT ${PAGE + 1}`,
      [userId, after?.at ?? null, after?.id ?? null],
    )) as Row[];
    const page = rows.slice(0, PAGE);
    const last = page[page.length - 1];
    const [{ n }] = (await this.db.query(`SELECT count(*)::int AS n FROM listings.saved_listings WHERE user_id = $1`, [userId])) as { n: number }[];
    return {
      items: page.map(card),
      nextCursor: rows.length > PAGE && last ? encodeCursor(last.cursor_at, last.id) : null,
      count: n,
      limit: MAX_SAVED,
    };
  }
}

/** A saved listing as the list shows it. Of a listing that is no longer public (cancelled, removed, its seller hidden) only the id and the time. */
function card(r: Row) {
  const shown = PUBLIC.includes(r.status) && r.seller_visible;
  return {
    id: r.id,
    savedAt: r.saved_at.toISOString(),
    available: shown && r.status === 'active',
    title: shown ? r.title : null,
    itemKind: shown ? r.item_kind : null,
    saleFormat: shown ? r.sale_format : null,
    condition: shown ? r.condition : null,
    district: shown ? r.area_district : null,
    price: shown ? r.price : null,
    thumbUrl: shown && r.photo_key ? photoUrl(r.photo_key, 'thumb') : null,
    auction: shown && r.sale_format === 'auction' ? { endAt: r.auction_end_at ? r.auction_end_at.toISOString() : null, bidCount: r.bid_count ?? 0 } : null,
  };
}
