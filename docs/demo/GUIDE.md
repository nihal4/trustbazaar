# TrustBazaar: a guided tour of the demonstration

TrustBazaar is a marketplace for second-hand goods in Bangladesh where the money is held in **escrow**: a buyer pays the platform, the seller is paid only after the buyer has the item, and a dispute is decided by staff from the evidence. This system is filled with invented people, items and pictures so that every part can be tried without waiting for real users.

**What is simulated.** No real money moves: payments go through a simulated provider page that asks you to choose "succeeded" or "failed". No SMS is sent, the identity check uses sample pictures and a staff review, and the courier is a simulator that staff move from one step to the next. Everything else (sign-in, listings, auctions, bids, orders, escrow, the handover code, chat, disputes, ratings, the staff console, the audit trail) is the real code.

The accounts, their passwords and the links to each scenario are in the tables at the end of this guide.

## A ten-minute tour

1. **Browse as a visitor.** Open the home page. There are about 60 items in ten categories, with photos, prices in taka, auctions with a countdown, and the seller's rating. Open a listing and read it: the condition, defects shown in a second photo, the meetup points, the courier option.
2. **Sign in as the buyer (Rahim Ahmed)** and open an auction. Place a bid higher than the price. A bid is a *maximum*: the system bids for you only as far as needed (proxy bidding), and a bid in the last minutes extends the auction (anti-sniping). Several demonstration buyers have already bid on the open auctions, so you may be outbid by another buyer.
3. **Buy a fixed-price item.** Choose "self-pickup" or "courier" (the courier price is shown before you pay), then pay on the simulated page. The money is now in escrow: the order page shows that the seller cannot touch it yet.
4. **The handover.** For a meetup, the buyer sees a one-time code; the seller (Karim Hossain, in another window or a private window) types it in at the meetup. Only then is the item marked handed over. For a courier order, staff move the simulated consignment (picked up, in transit, delivered).
5. **Release and rating.** After the delivery the buyer confirms receipt; the escrow releases the money and both sides may rate each other once. The completed orders in the list below show a finished example with a rating and the seller's reply.
6. **A dispute.** Open an order that was handed over by hand and choose *Open a dispute*: choose a reason, write what is wrong and add a photo or a short video. The seller answers with a statement; both sides can write in the dispute chat.
7. **The staff console** (`/staff`): sign in as the operator with the password and the six-digit code from the authenticator app (the setup key is in the table). There you see the **dispute queue** (claim a case, read the case file and the evidence, decide), the **identity-check queue** (three people waiting; compare the details with the sample pictures, approve or reject with a reason), listing review, and **Approvals**.
8. **Four eyes.** A decision on a dispute of BDT 20,000 or more is only *proposed* by one operator and takes effect when a *second* operator approves it. The scenario list shows one such decision waiting: sign in as the second operator, open **Approvals** and approve it. The audit log records who did what, and it cannot be changed afterwards.

**For the demonstration itself use [`DEMO-SCRIPT.md`](DEMO-SCRIPT.md)**: eight features that set TrustBazaar apart, each with the accounts, the links and the clicks. `node scripts/demo/make-script.js` fills in the accounts and links from the guide of the running system (the result, `demo-script.local.md`, holds passwords and is not in git).

## Things worth showing

| Feature | Where to see it | Why it matters |
|---|---|---|
| Escrow | any paid order | The seller is paid only after the buyer confirms, or after the dispute is decided. |
| Anti-fraud handover | the code on the buyer's order page | The seller cannot mark an item as handed over without the buyer's code. |
| Proxy bidding and anti-sniping | any open auction, and the three auctions that end within minutes | Fair auctions; a bid in the last minutes extends the end. |
| Disputes with evidence | the dispute scenarios | A decision is made from photos, videos and both sides' statements, not from who shouts louder. |
| Four-eyes approval | a large dispute decision waiting in Approvals | No single staff member can move a large amount of money. |
| Identity check | the identity-check queue | Documents are encrypted; staff must give a reason to view a picture, and every view is logged. |
| Trust | seller ratings and replies; the Pro Seller (Tanvir Alam) | Buyers see a seller's history before they pay. |
| Two languages | the language switch | The screens and the notifications are in English and Bangla. |
| Security | the staff sign-in with a second factor; the audit trail | Staff always use a second factor; sign-in answers never say whether an account exists. |

## Before you start the tour

- Auctions that "end in minutes" end about nine minutes after the data was made. To renew them, the owner runs `sh scripts/demo/seed.sh` again shortly before the demonstration (it keeps everything that exists and renews only those clocks).
- The three orders "reserved, waiting for payment" are held for 15 minutes only (the checkout hold, CP-13) and are then cancelled with "The payment was not made in time". Run the seed shortly before you show that step, which makes new ones; or buy an item with **Buy now** on the spot, which always works.
- A one-time code is asked of a new device only for accounts that did not come with this data; the demonstration accounts sign in with the password alone. If you register a new account, the system sends a real e-mail, so use an address you can read.
- Use two windows (one private) to be the buyer and the seller at once.
