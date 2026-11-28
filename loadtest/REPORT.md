# Reference load: results (U9-03)

Run on 2026-11-29 with `sh scripts/loadtest.sh all` from nothing (the system removed, rebuilt, seeded, loaded and checked). How the test is built and what it decides for itself:
[`README.md`](README.md).

## Where it ran

| | |
|---|---|
| Machine | Apple M1, 8 cores, 8 GiB, macOS 27.3; the load generator (k6 2.0.0) and the system on the same machine |
| Docker | 8 CPUs and 3.8 GiB for all containers |
| System | the Compose system of this repository: backend (Node 20.20, one instance), web, PostgreSQL 15.19, Redis 7.4; mock providers |
| Data | 100,000 active listings (two photos each), 1,000,000 stored bids on 500 closed auctions, 720 signed-in people; `VACUUM ANALYZE` after the load of the data |

## The reference load: every target is met

500 signed-in users (a step every 4 to 12 s, about 60 requests a second), 200 viewers of one auction, 20 bids a second for 60 s on it, 50 buyers at once on the last unit, 20 payments (each confirmation
delivered twice at once) and 25 chats.

| Requirement | Target (p95) | Measured p95 | Median | Max | |
|---|---|---|---|---|---|
| NFR-PERF-05 filtered search | 2 s | **83 ms** | 18 ms | 211 ms | met |
| NFR-PERF-02 a bid accepted or refused | 500 ms | **53 ms** | 15 ms | 244 ms | met |
| NFR-PERF-03 a state change reaches every viewer | 1 s | **12.5 ms** | 6.5 ms | 54 ms | met |
| NFR-PERF-04 a chat message reaches an online recipient | 1 s | **166 ms** | 117 ms | 184 ms | met |
| NFR-PERF-06 a confirmed payment is held | 5 s | **340 ms** | 317 ms | 346 ms | met |
| listing page, own pages (no target) | | 45 ms, 32 ms | 14 ms, 7 ms | 196 ms, 183 ms | |

All 200 viewers connected; 1,133 bids were accepted, each pushed to all 200 viewers (226,600 pushes seen: exactly 1,133 × 200); 68 were refused because a better bid came first (a proper answer);
none was rate limited and none failed. 20 of 20 payments were held; 375 of 375 chat messages arrived once. In the runs made after the script was fixed on the same data (five of them) the search p95 was
83 to 126 ms and the bid p95 53 to 109 ms.

## The guarantees (NFR-PERF-08) and the acceptance criteria under the load

Read from the database that took the load (`verify.sql`); all pass, after the reference run and after the stress run.

| Acceptance criterion | Under this load |
|---|---|
| 1. Two simultaneous bids never both register as the winning bid | **Held.** 20 bids a second by 150 bidders: every accepted bid recorded once (the auction counted 1,133, the table held 1,133), the price never fell from one bid to the next, the auction's price and leader are those of the last bid, the leader holds the highest maximum, one leader. |
| 2. Two simultaneous buyers can never both purchase the last unit | **Held.** 50 buyers at once: 1 order created, 49 refused (409); the stock adds up (0 available, 1 reserved, 0 sold of 1); no listing in the catalogue has more units in live orders than it has. |
| 3. An escrow is never released except by confirmation, a timeout or a dispute decision | **Held, as far as a load can show it.** No order of the load was confirmed, timed out or disputed, and no escrow left `held`. The release paths themselves are verified by the existing API and database suites (U2, U7), not by this load. |
| 4. A payment webhook delivered twice never results in the order being charged or settled twice | **Held.** Each of the 20 confirmations was sent twice at the same moment and answered both times; no order has two successful payments, every paid order has exactly one escrow, no attempt has more than one provider event, nothing is posted twice to the journal, every journal entry balances. |
| 5. Game-account login details are never stored in a readable form | **Not exercised** by this load; verified by the U5 suites (SEC-GAM-01, SEC-DAT-10). |
| 6. A game-account payment is never released before its protection period ends | **Not exercised** by this load; verified by the U5 suites (FR-GAM-16, FR-GAM-17). |

The 21 integration checks of the schema pass on the database as the load left it. NFR-SCL-03 (the targets hold with 100,000 listings and 1,000,000 bids stored): met, the numbers above are with both.

## How far it is from breaking: the stress run

The same load with a step every 1 to 3 s instead of 4 to 12 s: about 250 requests a second, four times the reference.

| Requirement | Target (p95) | Measured p95 | |
|---|---|---|---|
| search | 2 s | 2.36 s | **not met** |
| a bid | 500 ms | 4.0 s | **not met** |
| a chat message | 1 s | 5.5 s | **not met** |
| a state change reaches the viewers | 1 s | 68 ms | met |
| a payment is held | 5 s | 4.7 s | met (just) |

Under it, PostgreSQL used more than five cores (563 % in a sample) and the backend, which is one Node process, about 1.4; the backend's pool monitor logged 18 "database pool exhausted"
errors (20 connections, hundreds of requests waiting). The correctness guarantees held without exception even then, and no request failed: the latency grew, nothing broke. So the limit of this
deployment on this machine lies between about 60 and about 250 requests a second; it is the database, and a search costs most of it (about 18 ms of database time on its own, and the first page runs
a second ranked query for the featured list).

## What was learned on the way

- **After a bulk load, vacuum.** The first run on a database seeded a minute before it gave a search p95 of 2.6 s, because PostgreSQL was vacuuming and analysing what had just been loaded while the load ran;
  the same data a few minutes later gave 107 ms. The runner now does `VACUUM ANALYZE` at the end of the seed. A real import of many listings needs the same.
- **A bidder may place 10 bids a minute on an auction (CP-35),** so the reference's 20 bids a second need at least 120 bidders; the test uses 150.
- **Findings for later, not changed here** (this task measures, it does not tune): the featured query of the first search page repeats the ranking of the first (a candidate for U10-32 or a task of its own);
  `DB_POOL_MAX` is 20 by default and the pool monitor reports when it is too small; the load limit above is for one backend instance.
