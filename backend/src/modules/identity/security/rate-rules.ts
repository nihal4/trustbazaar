// The rate-limit rules of Unit 1 section 5.4 (SEC-ABU-01, SEC-ABU-03). A route names its rule with
// @RateLimit(rule); RateLimitGuard applies the limits below, per source address ('ip') or per signed-in
// principal ('principal'). Limits that need the request's content (per account, per phone number, per
// OTP challenge, per session refresh) are applied by the services that know it, with RateLimiter.hit():
//   signin: CP-04, 5 failures per account per 15 min, then DV-10's delay (U1-04)
//   otp-send: CP-05, 3 per number per hour and 10 per day (U1-03)
//   otp-verify: CP-05, 5 per challenge (also in PostgreSQL) and 20 per account per hour (U1-03, U1-04)
//   reset: 3 per account per hour (U1-05);  refresh: 60 per session per hour (U1-04)
export interface Limit {
  per: 'ip' | 'principal';
  limit: number;
  windowSeconds: number;
  /** Read the limit from a parameter instead (ConfigPort, U7-01): get(code)[field]. */
  cp?: { code: string; field: string };
  /** SEC-ABU-02 (U1-09): above this many requests in the window, each needs a solved challenge (HumanCheck). */
  challengeAfter?: number;
}

export const RATE_RULES: Record<string, Limit[]> = {
  // SEC-ABU-02: an unusual rate from one address meets the challenge before the limit (U1-09)
  signin: [{ per: 'ip', limit: 50, windowSeconds: 15 * 60, challengeAfter: 10 }],
  // U10-25: the check before the password (a format check and a DNS lookup, never an account)
  'login-check': [{ per: 'ip', limit: 60, windowSeconds: 60 }],
  register: [{ per: 'ip', limit: 5, windowSeconds: 60 * 60, challengeAfter: 2 }],
  'otp-send': [{ per: 'ip', limit: 10, windowSeconds: 60 * 60, challengeAfter: 4 }],
  'otp-verify': [],
  reset: [{ per: 'ip', limit: 10, windowSeconds: 60 * 60 }],
  token: [{ per: 'ip', limit: 20, windowSeconds: 60 * 60 }],
  refresh: [],
  kyc: [{ per: 'principal', limit: 10, windowSeconds: 24 * 60 * 60 }],
  files: [{ per: 'principal', limit: 120, windowSeconds: 60 * 60 }],
  // Unit 3 (SEC-ABU-01): listing creation per user per day from CP-35 (10 is the fallback), and photo uploads
  // per user per hour (Decisions log, U3-02: CP-33 bounds photos per listing, this bounds the work per user).
  'listing-create': [{ per: 'principal', limit: 10, windowSeconds: 24 * 60 * 60, cp: { code: 'CP-35', field: 'listings_per_day' } }],
  'listing-photo': [{ per: 'principal', limit: 100, windowSeconds: 60 * 60 }],
  // Unit 3 (U10-29): saving and removing saved listings per member per hour, so a script cannot fill and empty the list endlessly.
  saved: [{ per: 'principal', limit: 300, windowSeconds: 60 * 60 }],
  // Unit 2 (section 7.4, SEC-ABU-01): checkout and payment start per user per hour (Decisions log, U2-03).
  checkout: [{ per: 'principal', limit: 30, windowSeconds: 60 * 60 }],
  'payment-start': [{ per: 'principal', limit: 30, windowSeconds: 60 * 60 }],
  // Unit 3 (FR-AUC-17): bids per user per auction per minute from CP-35. No route names it: BidService consumes
  // it through RateLimiterPort with the subject user:auction (Decisions log, U3-04). 10 is the fallback.
  bid: [{ per: 'principal', limit: 10, windowSeconds: 60, cp: { code: 'CP-35', field: 'bids_per_min' } }],
  // Unit 6 (SEC-ABU-01): chat messages and images per user per minute from CP-35, consumed by ChatService through
  // RateLimiterPort (Decisions log, U6-02). 30 is the fallback.
  chat: [{ per: 'principal', limit: 30, windowSeconds: 60, cp: { code: 'CP-35', field: 'chat_per_min' } }],
  // Unit 6 (FR-CHT-06, SEC-ABU-01): reports from chat per user per day from CP-35 (U6-03). 20 is the fallback.
  'chat-report': [{ per: 'principal', limit: 20, windowSeconds: 24 * 60 * 60, cp: { code: 'CP-35', field: 'reports_per_day' } }],
  // Unit 4 (DV-23): binding delivery quotes per user per hour (U4-02).
  'delivery-quote': [{ per: 'principal', limit: 30, windowSeconds: 60 * 60 }],
  // Unit 4 (DV-28): handover-code entries per seller per minute (U4-03); CP-45 also locks the code after 5 wrong ones.
  'handover-code': [{ per: 'principal', limit: 10, windowSeconds: 60 }],
  // U10-23: a file sent to a dispute (a photo or a video of up to 50 MB is buffered before it is checked) and the seller's photos at a handover
  'dispute-evidence': [{ per: 'principal', limit: 30, windowSeconds: 60 * 60 }],
  'handover-photo': [{ per: 'principal', limit: 20, windowSeconds: 60 * 60 }],
  // CP-35, read from ConfigPort; 60 is only a fallback should the parameter be missing.
  search: [{ per: 'ip', limit: 60, windowSeconds: 60, cp: { code: 'CP-35', field: 'search_per_min' } }],
};
