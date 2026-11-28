# The reference load test (U9-03)

NFR-PERF-01 defines the reference load, NFR-PERF-02 to NFR-PERF-06 the latency targets measured under it, NFR-PERF-08 the guarantees that must hold under it, and
NFR-SCL-03 the size of the data. This folder is the test: a seed, a k6 script, a check of the database afterwards and a runner. The results of the last run are in
[`REPORT.md`](REPORT.md).

```sh
sh scripts/loadtest.sh all        # up, seed, run, verify: about five minutes the first time (the images are built)
sh scripts/loadtest.sh down       # remove the system and its volumes
```

Needs Docker, Node 20 and [k6](https://k6.io) (`brew install k6`). The runner starts its own copy of the Compose system (project `tbload`, web port 18081), so it can run beside the
development system. `sh scripts/loadtest.sh` with no argument lists the steps (`up`, `seed`, `run`, `verify`, `down`).

## What is in it

| File | What |
|---|---|
| `scripts/loadtest.sh` | the steps, and the scale (`LOAD_*` variables, see the top of the file) |
| `docker-compose.load.yml` | the override that publishes the ports the seed and the generator need (loopback only; never in production) |
| `../backend/test/load/seed.ts` | 100,000 active listings with two photos each, 1,000,000 stored bids on 500 closed auctions, 720 signed-in people, the auction, the last unit, the payers' listings, the chat pairs |
| `k6/reference.js` | the five scenarios, run at once |
| `verify.sql` | the guarantees of NFR-PERF-08 and acceptance criteria 1 to 4, read from the database that took the load |
| `env.mjs` | gives the seed the backend's keys, so its sessions are accepted by the system |

## The load

| Scenario | Load | Measures |
|---|---|---|
| browse | 500 signed-in users, arriving over 15 s, a step every 4 to 12 s (search with filters 40 %, a listing page 40 %, their own pages 20 %) | NFR-PERF-05: a filtered search in at most 2 s (p95) |
| viewers | 200 clients watching one auction over Socket.IO, arriving over 10 s | NFR-PERF-03: a change of state reaches every viewer in at most 1 s (p95) |
| bids | 20 bids a second for 60 s on that auction, by 150 bidders in turn | NFR-PERF-02: a bid is accepted or refused in at most 500 ms (p95) |
| race | 50 buyers at the same moment on the last unit of one listing | NFR-PERF-08, acceptance criterion 2 |
| pay | 20 buyers pay with the mock provider, the provider's confirmation reaching the server twice at once | NFR-PERF-06: held in at most 5 s (p95); acceptance criterion 4 |
| chat | 25 buyers write to 25 online sellers, a message every 4 s | NFR-PERF-04: a message reaches an online recipient in at most 1 s (p95) |

The catalogue is 100,000 listings and 1,000,000 bids are stored (NFR-SCL-03) before the load starts.

## How the targets are measured

- **p95** of the server-side response time as k6 sees it on the load generator's machine (the system and the generator share one machine, so the network adds almost nothing).
- **State push (PERF-03)**: from the `serverTime` the server stamps on the state it pushes (taken just after the bid is committed) to the moment the viewer's socket receives it. The
  server's clock against the generator's is measured first (15 samples, the half of the round trip removed) and subtracted; both run on one machine, so the correction is about a millisecond.
- **Chat (PERF-04)**: from the moment the buyer sends (the send time is in the message text) to the moment the seller's connection receives it, the whole path.
- **Payment held (PERF-06)**: from the provider's confirmation to the first time the order answers `paid`, asked every 100 ms (so the figure is rounded up by at most 100 ms).
- **A bid refused** because a better one came first (`below_minimum`, 422) is a proper answer within the target; a 429, a 5xx or a timeout is a failure and fails the run.

## What the test decides for itself, and why

1. **How often a "concurrent user" acts.** NFR-PERF-01 says 500 concurrent signed-in users and gives no rate. A person reads between steps; the reference profile is a step every 4 to 12 s
   (8 s on average), which is about 60 requests a second from 500 people. `LOAD_THINK_MIN=1 LOAD_THINK_MAX=3` is the stress profile, about four times that, to see where the system breaks.
   Both are in the report.
2. **The clients talk to the backend directly**, not through the web container. The limits of CP-35 and the sign-in limits count requests by source address, and in a real deployment
   every client has its own. Through nginx every client would be the one load generator's address and would meet the limit at once. Through the backend, each client sends its own
   `X-Forwarded-For` (`trust proxy` is 1). The limits themselves are not changed; the bidders are 150 (a bidder may place 10 bids a minute on an auction, so 20 a second need at least 120).
   The nginx hop is not in the numbers.
3. **No one signs in.** Sessions and CSRF values are made with the backend's keys (the same as the system under test), because a password check costs a deliberate 100 ms of
   Argon2 and the sign-in routes are rate limited, and neither is what is measured.
4. **The providers are the mock ones**, as everywhere in this project (U2-09 is closed).
5. **A run uses its own last unit**, so run `seed` before each `run` (the runner's `all` does).

## What it does not do

- It is one machine: the system under test, PostgreSQL, Redis and the generator share the cores of the Docker virtual machine and the host. A separate host would show less contention.
- The backend is one instance, as the Compose file runs it. NFR-SCL-01 lets more than one run, but the Compose system does not, and this test does not either.
- Acceptance criteria 5 and 6 (game accounts) are not exercised by this load; the existing test suites verify them (see the report).
