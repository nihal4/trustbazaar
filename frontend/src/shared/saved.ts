// The saved listings of a member (U10-29, FR-LST-14): one place that knows the keys and the shapes of GET, PUT and DELETE /me/saved. The server keeps the list
// (browser storage is not used for it, SEC-SES-03); this file only reads and changes it.
export const SAVED_KEY = ['saved'] as const;

/** One saved listing as the list returns it; of a listing that is no longer public only the id and the time are filled. */
export interface SavedItem {
  id: string;
  savedAt: string;
  /** false once the listing has ended or been removed: the list still shows it, as "no longer available" */
  available: boolean;
  title: string | null;
  itemKind: 'physical' | 'game_account' | null;
  saleFormat: 'fixed_price' | 'auction' | null;
  condition: string | null;
  district: string | null;
  price: string | null;
  thumbUrl: string | null;
  auction: { endAt: string | null; bidCount: number } | null;
}
export interface SavedPageData {
  items: SavedItem[];
  nextCursor: string | null;
  /** how many the member has saved, and the most allowed */
  count: number;
  limit: number;
}
