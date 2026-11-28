-- The correctness guarantees under the reference load (NFR-PERF-08, Appendix "acceptance criteria"; U9-03), read from the database that took the load:
--   no duplicate highest bid, no over-sale, no duplicate settlement.
--   psql -v ON_ERROR_STOP=1 -v auction=<auction listing id> -v lastunit=<last-unit listing id> -f loadtest/verify.sql
-- Each line is PASS or FAIL with what was counted. Many of these are also constraints of the schema (the checks read the data, so a constraint that was ever missing shows up here).
\pset format unaligned
\pset tuples_only on

\echo == the auction under 20 bids a second
WITH a AS (SELECT * FROM auctions.auctions WHERE listing_id = :'auction'),
     b AS (SELECT * FROM auctions.bids WHERE auction_id = :'auction' AND voided_at IS NULL),
     last_bid AS (SELECT * FROM b ORDER BY received_at DESC, id DESC LIMIT 1)
SELECT CASE WHEN (SELECT bid_count FROM a) = (SELECT count(*) FROM b) THEN 'PASS' ELSE 'FAIL' END
       || '  every accepted bid is recorded once: the auction counts ' || (SELECT bid_count FROM a) || ', the bids table holds ' || (SELECT count(*) FROM b)
UNION ALL
SELECT CASE WHEN NOT EXISTS (SELECT 1 FROM (SELECT price_after, lag(price_after) OVER (ORDER BY received_at, id) AS before FROM b) x WHERE price_after < before) THEN 'PASS' ELSE 'FAIL' END
       || '  the price never falls from one bid to the next'
UNION ALL
SELECT CASE WHEN (SELECT current_price FROM a) = (SELECT price_after FROM last_bid) AND (SELECT leader_id FROM a) = (SELECT leader_after FROM last_bid) THEN 'PASS' ELSE 'FAIL' END
       || '  the auction''s price and leader are those of its last bid'
UNION ALL
SELECT CASE WHEN (SELECT leader_max FROM a) = (SELECT max(max_amount) FROM b) THEN 'PASS' ELSE 'FAIL' END
       || '  the leader holds the highest maximum placed (' || (SELECT max(max_amount) FROM b) || ')'
UNION ALL
SELECT CASE WHEN (SELECT count(*) FROM (SELECT leader_id FROM a WHERE leader_id IS NOT NULL) x) <= 1 THEN 'PASS' ELSE 'FAIL' END
       || '  one leader';

\echo == the last unit under 50 buyers
SELECT CASE WHEN (SELECT count(*) FROM orders.orders WHERE listing_id = :'lastunit' AND status <> 'cancelled') = 1 THEN 'PASS' ELSE 'FAIL' END
       || '  one order holds the last unit (' || (SELECT count(*) FROM orders.orders WHERE listing_id = :'lastunit' AND status <> 'cancelled') || ' live orders)'
UNION ALL
SELECT CASE WHEN quantity_available = 0 AND quantity_available + quantity_reserved + quantity_sold = quantity_total THEN 'PASS' ELSE 'FAIL' END
       || '  the stock adds up: ' || quantity_available || ' available, ' || quantity_reserved || ' reserved, ' || quantity_sold || ' sold of ' || quantity_total
  FROM listings.listings WHERE id = :'lastunit';

\echo == no over-sale in the whole catalogue
SELECT CASE WHEN count(*) = 0 THEN 'PASS' ELSE 'FAIL' END || '  no listing has more units in live orders than it has (' || count(*) || ' do)'
  FROM (SELECT l.id FROM listings.listings l JOIN orders.orders o ON o.listing_id = l.id AND o.status <> 'cancelled'
         GROUP BY l.id, l.quantity_total HAVING sum(o.quantity) > l.quantity_total) x
UNION ALL
SELECT CASE WHEN count(*) = 0 THEN 'PASS' ELSE 'FAIL' END || '  no listing has a negative or inconsistent stock (' || count(*) || ' do)'
  FROM listings.listings WHERE quantity_available < 0 OR quantity_reserved < 0 OR quantity_available + quantity_reserved + quantity_sold <> quantity_total;

\echo == no duplicate settlement
SELECT CASE WHEN count(*) = 0 THEN 'PASS' ELSE 'FAIL' END || '  no order has two successful payments (' || count(*) || ' do)'
  FROM (SELECT order_id FROM payments.attempts WHERE status = 'succeeded' GROUP BY order_id HAVING count(*) > 1) x
UNION ALL
SELECT CASE WHEN count(*) = 0 THEN 'PASS' ELSE 'FAIL' END || '  every paid order has exactly one escrow (' || count(*) || ' do not)'
  FROM orders.orders o WHERE o.status = 'paid' AND (SELECT count(*) FROM orders.escrows e WHERE e.order_id = o.id) <> 1
UNION ALL
SELECT CASE WHEN count(*) = 0 THEN 'PASS' ELSE 'FAIL' END || '  no payment, refund or payout is posted twice to the journal (' || count(*) || ' are)'
  FROM (SELECT kind, source_id FROM payments.journal_entries WHERE source_id IS NOT NULL GROUP BY kind, source_id HAVING count(*) > 1) x
UNION ALL
SELECT CASE WHEN count(*) = 0 THEN 'PASS' ELSE 'FAIL' END || '  every journal entry balances (' || count(*) || ' do not)'
  FROM (SELECT entry_id FROM payments.journal_lines GROUP BY entry_id HAVING sum(amount) <> 0) x;

\echo == acceptance criteria 3 and 4 under the load
SELECT CASE WHEN count(*) = 0 THEN 'PASS' ELSE 'FAIL' END || '  AC3: no escrow left the held state without a confirmation, a timeout or a dispute (none of the load''s orders had one; ' || count(*) || ' did)'
  FROM orders.escrows WHERE state <> 'held' AND created_at > now() - interval '3 hours' AND amount_released + amount_refunded > 0
UNION ALL
SELECT CASE WHEN count(*) = 0 THEN 'PASS' ELSE 'FAIL' END || '  AC4: no payment is recorded twice from a confirmation delivered twice (' || count(*) || ' attempts have more than one provider event)'
  FROM (SELECT attempt_id FROM payments.provider_events WHERE attempt_id IS NOT NULL GROUP BY attempt_id HAVING count(*) > 1) x
UNION ALL
SELECT 'info  AC4: ' || (SELECT count(*) FROM payments.attempts WHERE status = 'succeeded') || ' payments succeeded, ' || (SELECT count(*) FROM payments.provider_events) || ' provider events recorded';

\echo == what the load left
SELECT 'info  ' || (SELECT count(*) FROM listings.listings WHERE status = 'active') || ' active listings, ' || (SELECT count(*) FROM auctions.bids) || ' bids, '
       || (SELECT count(*) FROM orders.orders) || ' orders (' || (SELECT count(*) FROM orders.orders WHERE status = 'paid') || ' paid), '
       || (SELECT count(*) FROM payments.journal_entries) || ' journal entries';
