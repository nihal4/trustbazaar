// The reference load (NFR-PERF-01; U9-03): five scenarios at once, against the Compose system, with the data of backend/test/load/seed.ts.
//   browse   500 signed-in users: filtered search, listing pages, their own pages, with think time                         -> NFR-PERF-05 (search p95 <= 2 s)
//   viewers  200 clients watching one auction over Socket.IO (WebSocket)                                                  -> NFR-PERF-03 (state reaches every viewer in <= 1 s, p95)
//   bids     20 bids a second for SECONDS_RUN seconds on that auction, by 150 bidders in turn                              -> NFR-PERF-02 (accepted or refused in <= 500 ms, p95)
//   race     50 buyers at one moment on the last unit of one listing                                                       -> NFR-PERF-08 (one order, no over-sale; the database is checked afterwards)
//   pay      20 buyers pay with the mock provider: the confirmation (sent twice at once), then the order is asked until it is paid -> NFR-PERF-06 (held in <= 5 s, p95), acceptance criterion 4
//   chat     25 buyers write to 25 sellers who are online (a Socket.IO connection each), a message every 4 s               -> NFR-PERF-04 (reaches an online recipient in <= 1 s, p95)
// The catalogue is the 100,000 listings of the seed (NFR-PERF-01, NFR-SCL-03). Run it with scripts/loadtest.sh; k6 -e FIXTURES=... -e API=... -e WS=... -e SECONDS_RUN=60.
import http from 'k6/http';
import ws from 'k6/ws';
import exec from 'k6/execution';
import { check, sleep } from 'k6';
import { Counter, Trend } from 'k6/metrics';
import { SharedArray } from 'k6/data';

const FIXTURES = __ENV.FIXTURES || 'loadtest/fixtures.json';
const API = __ENV.API || 'http://localhost:13000/api/v1';
const WS = __ENV.WS || 'ws://localhost:13000';
const SECONDS_RUN = Number(__ENV.SECONDS_RUN || 60);
const BROWSERS = Number(__ENV.LOAD_BROWSERS || 500);
const VIEWERS = Number(__ENV.LOAD_VIEWERS || 200);
const BID_RATE = Number(__ENV.LOAD_BID_RATE || 20);
// What a browsing person does between two steps: they read. 4 to 12 s (8 s on average) is the reference profile; LOAD_THINK_MIN=1 LOAD_THINK_MAX=3 is the stress profile (about four times the requests).
const THINK_MIN = Number(__ENV.LOAD_THINK_MIN || 4);
const THINK_MAX = Number(__ENV.LOAD_THINK_MAX || 12);

const part = (key) => new SharedArray(key, () => JSON.parse(open(FIXTURES))[key]);
const browsers = part('browsers');
const bidders = part('bidders');
const buyers = part('buyers');
const payers = part('payers');
const listingIds = part('listingIds');
const payerListings = part('payerListings');
const chatBuyers = part('chatBuyers');
const chatSellers = part('chatSellers');
const chatListings = part('chatListings');
const categories = part('categories');
const words = part('words');
const nouns = part('nouns');
const ids = new SharedArray('ids', () => {
  const f = JSON.parse(open(FIXTURES));
  return [{ auctionId: f.auctionId, lastUnitId: f.lastUnitId, origin: f.origin, activeListings: f.activeListings }];
});
const { auctionId, lastUnitId, origin, activeListings } = ids[0];

const searchMs = new Trend('search_ms', true);
const listingMs = new Trend('listing_page_ms', true);
const ownMs = new Trend('own_pages_ms', true);
const bidMs = new Trend('bid_ms', true);
const statePushMs = new Trend('state_push_ms', true);
const payToHeldMs = new Trend('pay_to_held_ms', true);
const chatMs = new Trend('chat_delivery_ms', true);
const chatSent = new Counter('chat_messages_sent');
const chatReceived = new Counter('chat_messages_received');
const chatFailed = new Counter('chat_failed');
const chatDuplicates = new Counter('chat_duplicates');
const chatStatus = new Counter('chat_send_status');
const bidsAccepted = new Counter('bids_accepted');
const bidsRefused = new Counter('bids_refused');
const bidsRateLimited = new Counter('bids_rate_limited');
const bidsFailed = new Counter('bids_failed');
const pushesSeen = new Counter('state_pushes_seen');
const viewersConnected = new Counter('viewers_connected');
const raceCreated = new Counter('race_orders_created');
const raceRefused = new Counter('race_orders_refused');
const raceOther = new Counter('race_other_answers');
const paid = new Counter('payments_held');
const payFailed = new Counter('payments_failed');
const confirmTwiceOk = new Counter('confirmations_twice_answered');
const confirmTwiceBad = new Counter('confirmations_twice_refused');

export const options = {
  scenarios: {
    // the people arrive over 15 s (not all in one instant) and then stay for the run
    browse: {
      executor: 'ramping-vus', exec: 'browse', startVUs: 0, gracefulRampDown: '10s',
      stages: [{ duration: '15s', target: BROWSERS }, { duration: `${SECONDS_RUN + 25}s`, target: BROWSERS }, { duration: '5s', target: 0 }],
    },
    viewers: { executor: 'per-vu-iterations', exec: 'view', vus: VIEWERS, iterations: 1, maxDuration: `${SECONDS_RUN + 60}s`, startTime: '0s' },
    bids: {
      executor: 'constant-arrival-rate', exec: 'bid', rate: BID_RATE, timeUnit: '1s', duration: `${SECONDS_RUN}s`,
      preAllocatedVUs: 150, maxVUs: 300, startTime: '20s',
    },
    race: { executor: 'per-vu-iterations', exec: 'race', vus: buyers.length, iterations: 1, maxDuration: '60s', startTime: '25s' },
    pay: { executor: 'per-vu-iterations', exec: 'pay', vus: payers.length, iterations: 1, maxDuration: '90s', startTime: '30s' },
    chat: { executor: 'per-vu-iterations', exec: 'chat', vus: chatBuyers.length, iterations: 1, maxDuration: `${SECONDS_RUN + 60}s`, startTime: '15s' },
  },
  thresholds: {
    search_ms: ['p(95)<2000'], //                         NFR-PERF-05
    bid_ms: ['p(95)<500'], //                             NFR-PERF-02
    state_push_ms: ['p(95)<1000'], //                     NFR-PERF-03
    pay_to_held_ms: ['p(95)<5000'], //                    NFR-PERF-06
    chat_delivery_ms: ['p(95)<1000'], //                  NFR-PERF-04
    chat_failed: ['count==0'],
    race_orders_created: ['count==1'], //                 NFR-PERF-08: one unit, one order
    bids_rate_limited: ['count==0'],
    bids_failed: ['count==0'],
    payments_failed: ['count==0'],
    confirmations_twice_refused: ['count==0'],
  },
  summaryTrendStats: ['avg', 'med', 'p(90)', 'p(95)', 'p(99)', 'max'],
};

const head = (who, extra = {}) => ({
  headers: { ...who.headers, accept: 'application/json', ...extra },
});
const json = (who, extra = {}) => head(who, { 'content-type': 'application/json', ...extra });
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const HEX = '0123456789abcdef';
/** A version 4 UUID (the API validates client ids and idempotency keys as UUIDs). */
const uuid = () => {
  let out = '';
  for (let i = 0; i < 36; i++) {
    if (i === 8 || i === 13 || i === 18 || i === 23) out += '-';
    else if (i === 14) out += '4';
    else if (i === 19) out += HEX[((Math.random() * 4) | 0) + 8];
    else out += HEX[(Math.random() * 16) | 0];
  }
  return out;
};

/** The clock of the system under test against this one, in ms (server minus client), from the server time in an auction's state: the half of the round trip is removed. */
export function setup() {
  const samples = [];
  for (let i = 0; i < 15; i++) {
    const t0 = Date.now();
    const r = http.get(`${API}/auctions/${auctionId}/state`, head(browsers[0]));
    const t1 = Date.now();
    if (r.status === 200) samples.push(Date.parse(r.json('serverTime')) - (t0 + t1) / 2);
    sleep(0.05);
  }
  samples.sort((a, b) => a - b);
  const skew = samples.length ? samples[Math.floor(samples.length / 2)] : 0;
  console.log(`clock of the system minus this clock: ${skew.toFixed(1)} ms (from ${samples.length} samples); catalogue: ${activeListings} active listings`);
  return { skew };
}

// 500 signed-in users: what a person on the site does, with a pause between steps
export function browse() {
  const who = browsers[(exec.vu.idInTest - 1) % browsers.length];
  const dice = Math.random();
  if (dice < 0.4) {
    // a filtered search: words, a category, a price range and a condition, 20 cards a page
    const query = [`q=${pick(words)}%20${pick(nouns)}`, `category=${pick(categories).id}`, `minPrice=${50000 + Math.floor(Math.random() * 1000000)}`, `maxPrice=${5000000 + Math.floor(Math.random() * 40000000)}`];
    if (Math.random() < 0.5) query.push(`condition=${pick(['new', 'like_new', 'used'])}`);
    const r = http.get(`${API}/search?${query.join('&')}`, { ...head(who), tags: { name: 'search' } });
    searchMs.add(r.timings.duration);
    check(r, { 'search answers 200': (x) => x.status === 200 });
  } else if (dice < 0.8) {
    const r = http.get(`${API}/listings/${pick(listingIds)}`, { ...head(who), tags: { name: 'listing' } });
    listingMs.add(r.timings.duration);
    check(r, { 'listing answers 200': (x) => x.status === 200 });
  } else {
    const r = http.batch([
      ['GET', `${API}/me`, null, { ...head(who), tags: { name: 'me' } }],
      ['GET', `${API}/orders`, null, { ...head(who), tags: { name: 'orders' } }],
      ['GET', `${API}/notifications`, null, { ...head(who), tags: { name: 'notifications' } }],
    ]);
    for (const x of r) ownMs.add(x.timings.duration);
    check(r[0], { 'me answers 200': (x) => x.status === 200 });
  }
  sleep(THINK_MIN + Math.random() * (THINK_MAX - THINK_MIN));
}

// 200 viewers of one auction: a Socket.IO connection each, in the auction's room, measuring how long a pushed state took to arrive
export function view(data) {
  sleep(Math.random() * 10); // the viewers arrive over 10 s
  const who = browsers[(exec.vu.idInTest - 1) % browsers.length];
  const url = `${WS}/socket.io/?EIO=4&transport=websocket`;
  const res = ws.connect(url, { headers: { cookie: who.headers.cookie, origin: origin, 'x-forwarded-for': who.ip } }, (socket) => {
    socket.on('message', (msg) => {
      if (msg === '2') return socket.send('3'); // a ping from the server, answered
      if (msg.startsWith('0')) return socket.send('40'); // the Engine.IO open packet: connect to the default namespace
      if (msg.startsWith('40')) {
        viewersConnected.add(1);
        return socket.send(`42["join",{"room":"auction:${auctionId}"}]`);
      }
      if (msg.startsWith('42')) {
        const body = JSON.parse(msg.slice(msg.indexOf('[')));
        if (body[0] === 'auction.state' && body[1] && body[1].serverTime) {
          pushesSeen.add(1);
          statePushMs.add(Date.now() + 0 - Date.parse(body[1].serverTime) + (data ? -data.skew : 0));
        }
      }
    });
    socket.setTimeout(() => socket.close(), (SECONDS_RUN + 40) * 1000 - 5000);
  });
  check(res, { 'viewer connected (101)': (r) => r && r.status === 101 });
}

// 20 bids a second: a bidder in turn asks for the minimum next bid and places it
export function bid() {
  const who = bidders[exec.scenario.iterationInTest % bidders.length];
  const s = http.get(`${API}/auctions/${auctionId}/state`, { ...head(who), tags: { name: 'auction_state' } });
  if (s.status !== 200) return bidsFailed.add(1);
  const minimum = s.json('minimumBid');
  if (!minimum) return bidsFailed.add(1);
  const r = http.post(`${API}/auctions/${auctionId}/bids`, JSON.stringify({ maximum: String(minimum) }), {
    ...json(who, { 'idempotency-key': uuid() }),
    tags: { name: 'place_bid' },
  });
  bidMs.add(r.timings.duration);
  if (r.status === 201 || r.status === 200) bidsAccepted.add(1);
  else if (r.status === 422) bidsRefused.add(1); // below_minimum: another bid got in first, a proper answer
  else if (r.status === 429) bidsRateLimited.add(1);
  else bidsFailed.add(1);
}

// 50 buyers at the same moment on the last unit
export function race() {
  const who = buyers[exec.scenario.iterationInTest % buyers.length];
  const r = http.post(`${API}/orders`, JSON.stringify({ listingId: lastUnitId, quantity: 1 }), { ...json(who, { 'idempotency-key': uuid() }), tags: { name: 'race_checkout' } });
  if (r.status === 201) raceCreated.add(1);
  else if (r.status === 409 || r.status === 422) raceRefused.add(1);
  else raceOther.add(1);
}

// 20 payments: the provider's confirmation, then the order is asked every 100 ms until it is held
export function pay() {
  const who = payers[exec.scenario.iterationInTest % payers.length];
  const listingId = payerListings[exec.scenario.iterationInTest % payerListings.length];
  const o = http.post(`${API}/orders`, JSON.stringify({ listingId, quantity: 1, fulfilment: 'self_pickup' }), { ...json(who, { 'idempotency-key': uuid() }), tags: { name: 'pay_checkout' } });
  if (o.status !== 201) return payFailed.add(1);
  const orderId = o.json('id');
  const p = http.post(`${API}/orders/${orderId}/payments`, JSON.stringify({ provider: 'bkash' }), { ...json(who, { 'idempotency-key': uuid() }), tags: { name: 'pay_start' } });
  if (p.status !== 200 && p.status !== 201) return payFailed.add(1);
  const path = String(p.json('redirectUrl')).replace(/^https?:\/\/[^/]+/, ''); // the provider's page, on this system
  const t0 = Date.now();
  // the provider's confirmation reaches the server twice at the same moment (acceptance criterion 4: a payment confirmed twice is charged and settled once)
  const confirm = ['POST', `${API.replace(/\/api\/v1$/, '')}${path}`, { outcome: 'succeeded' }, { ...head(who, { 'content-type': 'application/x-www-form-urlencoded' }), redirects: 5, tags: { name: 'pay_confirm' } }];
  const both = http.batch([confirm, confirm]);
  if (both.every((r) => r.status < 400)) confirmTwiceOk.add(1);
  else confirmTwiceBad.add(1);
  for (let i = 0; i < 100; i++) {
    const s = http.get(`${API}/orders/${orderId}`, { ...head(who), tags: { name: 'pay_poll' } });
    if (s.status === 200 && s.json('status') === 'paid') {
      payToHeldMs.add(Date.now() - t0);
      return paid.add(1);
    }
    sleep(0.1);
  }
  payFailed.add(1);
}


// 25 chats: the buyer opens a conversation about a listing and writes every 4 s (15 a minute: under the limit of CP-35); the seller is online, and a message is timed from the moment it is sent
// until it reaches the seller's connection (the send time is in the text, and both clocks are this machine's)
export function chat() {
  const i = exec.scenario.iterationInTest; // 0 to 24, one for each chat (a VU number counts all scenarios, so two chats could share a buyer)
  const buyer = chatBuyers[i % chatBuyers.length];
  const seller = chatSellers[i % chatSellers.length];
  const listingId = chatListings[i % chatListings.length];
  const t = http.post(`${API}/listings/${listingId}/threads`, null, { ...json(buyer), tags: { name: 'chat_open' } });
  if (t.status !== 200 && t.status !== 201) return chatFailed.add(1);
  const threadId = t.json('id');
  const messages = Math.max(3, Math.floor(SECONDS_RUN / 4));
  let sent = 0;
  const seen = {};
  const sentTexts = {};
  const url = `${WS}/socket.io/?EIO=4&transport=websocket`;
  ws.connect(url, { headers: { cookie: seller.headers.cookie, origin: origin, 'x-forwarded-for': seller.ip } }, (socket) => {
    socket.on('message', (msg) => {
      if (msg === '2') return socket.send('3');
      if (msg.startsWith('0')) return socket.send('40');
      if (msg.startsWith('40')) {
        socket.setInterval(() => {
          if (sent >= messages) return;
          sent += 1;
          const text = `t${Date.now()}`;
          sentTexts[text] = true;
          const r = http.post(`${API}/threads/${threadId}/messages`, JSON.stringify({ clientId: uuid(), text }), { ...json(buyer), tags: { name: 'chat_send' } });
          chatStatus.add(1, { status: String(r.status) });
          if (r.status === 201 || r.status === 200) chatSent.add(1);
          else chatFailed.add(1);
        }, 4000);
        return;
      }
      if (msg.startsWith('42')) {
        const body = JSON.parse(msg.slice(msg.indexOf('[')));
        if (body[0] === 'chat.message' && body[1] && body[1].text && body[1].text[0] === 't') {
          chatReceived.add(1);
          if (!sentTexts[body[1].text] && __ENV.DEBUG_CHAT) console.log(`unexpected chat.message: ${JSON.stringify(body[1]).slice(0, 300)}`);
          if (seen[body[1].text]) chatDuplicates.add(1);
          seen[body[1].text] = true;
          chatMs.add(Date.now() - Number(body[1].text.slice(1)));
        }
      }
    });
    socket.setTimeout(() => socket.close(), (messages * 4 + 4) * 1000);
  });
}

if (__ENV.ONLY) for (const k of Object.keys(options.scenarios)) if (!__ENV.ONLY.split(',').includes(k)) delete options.scenarios[k];

const line = (name, m, unit = 'ms') => {
  const v = m.values;
  return `  ${name.padEnd(22)} avg ${v.avg.toFixed(1)}  med ${v.med.toFixed(1)}  p90 ${v['p(90)'].toFixed(1)}  p95 ${v['p(95)'].toFixed(1)}  p99 ${v['p(99)'].toFixed(1)}  max ${v.max.toFixed(1)} ${unit}`;
};
export function handleSummary(data) {
  const m = data.metrics;
  const c = (n) => (m[n] ? m[n].values.count : 0);
  const out = [];
  out.push('Reference load (NFR-PERF-01) - results');
  out.push(`  load: ${BROWSERS} browsing users (a step every ${THINK_MIN} to ${THINK_MAX} s), ${VIEWERS} viewers, ${BID_RATE} bids/s for ${SECONDS_RUN} s, ${buyers.length} buyers on one unit, ${payers.length} payers, ${chatBuyers.length} chats; catalogue ${activeListings} listings`);
  for (const [name, metric] of [['search (PERF-05)', 'search_ms'], ['listing page', 'listing_page_ms'], ['own pages', 'own_pages_ms'], ['bid (PERF-02)', 'bid_ms'], ['state push (PERF-03)', 'state_push_ms'], ['chat delivery (PERF-04)', 'chat_delivery_ms'], ['pay to held (PERF-06)', 'pay_to_held_ms']]) {
    if (m[metric]) out.push(line(name, m[metric]));
  }
  out.push(`  bids: ${c('bids_accepted')} accepted, ${c('bids_refused')} refused (a better bid came first), ${c('bids_rate_limited')} rate limited, ${c('bids_failed')} failed`);
  out.push(`  viewers connected: ${c('viewers_connected')}; state pushes seen: ${c('state_pushes_seen')}`);
  out.push(`  last unit: ${c('race_orders_created')} order created, ${c('race_orders_refused')} refused, ${c('race_other_answers')} other answers`);
  out.push(`  payments: ${c('payments_held')} held, ${c('payments_failed')} failed; ${c('confirmations_twice_answered')} of the confirmations sent twice at once were answered both times`);
  out.push(`  chat: ${c('chat_messages_sent')} sent, ${c('chat_messages_received')} received by the online seller (${c('chat_duplicates')} of them a second copy), ${c('chat_failed')} failed`);
  out.push(`  http: ${c('http_reqs')} requests; failed ${(m.http_req_failed.values.rate * 100).toFixed(2)} % (refusals such as a bid below the minimum count as failed here)`);
  const failed = Object.entries(data.metrics).filter(([, x]) => x.thresholds && Object.values(x.thresholds).some((t) => t.ok === false)).map(([k]) => k);
  out.push(failed.length ? `  THRESHOLDS NOT MET: ${failed.join(', ')}` : '  all thresholds met');
  return { stdout: out.join('\n') + '\n', 'loadtest/results/report.json': JSON.stringify(data, null, 1) };
}
