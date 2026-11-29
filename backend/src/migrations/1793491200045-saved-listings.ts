import { MigrationInterface, QueryRunner } from 'typeorm';

// U10-29 (Decisions log, 2026-11-29; approved by the owner in advance): a member's private list of saved listings, on the server, so that the
// "Save for later" button keeps its mark between visits and devices. Runs as tb_owner (SEC-INF-03). docs/design/sql/03_listings_auctions.sql holds the result.
export class SavedListings1793491200045 implements MigrationInterface {
  name = 'SavedListings1793491200045';

  public async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE listings.saved_listings (
      user_id     uuid NOT NULL REFERENCES identity.users(id),
      listing_id  uuid NOT NULL REFERENCES listings.listings(id),
      saved_at    timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY (user_id, listing_id)
    )`);
    await q.query(`CREATE INDEX saved_listings_newest ON listings.saved_listings (user_id, saved_at DESC, listing_id DESC)`);
    await q.query(`GRANT SELECT, INSERT, UPDATE, DELETE ON listings.saved_listings TO tb_app`);
  }

  public async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE listings.saved_listings`);
  }
}
