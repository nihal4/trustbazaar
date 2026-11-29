# TrustBazaar: the demonstration script

**{{site}}**  ·  about 20 minutes  ·  nine features that other marketplaces in Bangladesh do not have

Other marketplaces (Bikroy, Facebook Marketplace and similar) are notice boards: the buyer and the seller meet, the buyer pays cash, and the site takes no part in the deal. If the item is not as described, or the seller never comes, the site cannot help. TrustBazaar is a marketplace that **holds the money**. Every feature below follows from that.

Sign-in is not part of the demonstration: sign in before the demonstration, with a normal window for one person and a private window for the other. Each feature says who to use. Passwords are the same for the whole demonstration. **No real money moves; the payment page, the courier and the SMS are simulated, and the screens say so.**

## Before you start (five minutes, do once)

1. Windows: **A** = normal window, **B** = private window. Keep both open side by side.
2. Staff console accounts need a six-digit code from an authenticator app. Add the setup keys below to an app on your phone, **or** print the current code on the laptop: `node scripts/demo/totp.js THE-KEY`.
3. Photo to upload where a step asks for one: `docs/demo/sample-photo.png`.
4. Mention at the start: "The people, items and payments are invented; the escrow, handover, dispute and approval logic is the real code."

| Who | Role in the story | Sign in with | Password |
|---|---|---|---|
| Rahim Ahmed | buyer | {{phone|Rahim Ahmed}} or {{email|Rahim Ahmed}} | `{{pw|Rahim Ahmed}}` |
| Nadia Islam | second buyer | {{phone|Nadia Islam}} | `{{pw|Nadia Islam}}` |
| Tasnim Akter | buyer | {{phone|Tasnim Akter}} | `{{pw|Tasnim Akter}}` |
| Karim Hossain | seller | {{phone|Karim Hossain}} | `{{pw|Karim Hossain}}` |
| Rina Das | seller | {{phone|Rina Das}} | `{{pw|Rina Das}}` |
| Jahid Hasan | new member, identity check waiting | {{phone|Jahid Hasan}} | `{{pw|Jahid Hasan}}` |

| Staff | E-mail | Password | Authenticator setup key |
|---|---|---|---|
| Operator | operator@trustbazaar.test | `{{staffpw|operator@trustbazaar.test}}` | `{{key|operator@trustbazaar.test}}` |
| Second operator | operator2@trustbazaar.test | `{{staffpw|operator2@trustbazaar.test}}` | `{{key|operator2@trustbazaar.test}}` |
| Administrator | admin@trustbazaar.test | `{{staffpw|admin@trustbazaar.test}}` | `{{key|admin@trustbazaar.test}}` |

Staff sign in at **{{site}}/staff/signin** (e-mail, password, then the code).

---

## Feature 1: Your money is held until the item is in your hands (escrow)

**Others:** you pay cash or send money first and hope. **Us:** the buyer pays TrustBazaar; the seller cannot touch it yet.

**Account:** Rahim Ahmed, window A.

1. Open **{{site}}/search?q=Pixel&saleFormat=fixed_price** and open the first result (Google Pixel 7).
2. Click **Buy now**. Keep **Pick it up from the seller**. **Point at:** the box on the right, **Your money waits with us**: *You pay, Money on hold, You confirm, the seller is paid.* Click **Continue to payment**.
3. In the payment sheet choose **bKash**. Number `01712345678`, PIN `1234` (any values work). Click **Pay ৳…**.
4. Say: "This is the simulated provider." When **Payment complete** appears, click **Continue to your order**.
5. **Point at:** the order page says **Held by TrustBazaar**, and the line under it: **Payment complete, Money on hold, Seller paid** (the last step is still empty).
6. Now the seller's side. Window B, **Rina Das**: open **{{order|Rina Das|the same order as the seller}}**. **Point at:** "Held by TrustBazaar. You are paid after the handover." (this is the seller's own paid order for a Samsung phone; the Pixel you just bought is the same story)

**Say:** "The seller knows the money exists, so he comes to the meetup. The buyer knows he is not paying for nothing."

---

## Feature 2: The one-time handover code (a seller cannot fake a delivery)

**Others:** the seller just says "delivered". **Us:** the item is handed over only when the buyer reads out a code that only he can see.

**Accounts:** Nadia Islam (window A) and Rina Das (window B), on the same order.

1. Window A, Nadia: open **{{order|Nadia Islam|paid, money in escrow}}**. In **Meetup handover** click **Propose a place and time**. Choose **Another public place**, name it *Dhanmondi Lake*, pick tomorrow 16:00, click **Send the proposal**.
2. Window B, Rina: open **{{order|Rina Das|the same order as the seller}}**. In **Meetup handover** click **Accept**.
3. Window A (this is "at the meetup"): click **Show code**. Tick the safety terms, click **I agree, show the code**. A six-digit code appears. Click **Done**.
4. Window B: click **Start the handover**. Click **Add a photo of the item**, choose `docs/demo/sample-photo.png`, click **Continue**. Type the code Nadia read out, click **Confirm the handover**.
5. **Point at:** the seller's page: "Delivered. You are paid when the buyer confirms." Try a wrong code first if you want to show it is refused.
6. Window A, Nadia: reload, click **Confirm you received the item**, then **Release ৳… to the seller**. **Point at:** **Completed**, "Your payment … was released to the seller".

**Say:** "Without the buyer's code the seller cannot mark it handed over, and the photo is kept as evidence."

---

## Feature 3: A dispute is decided from evidence, with the money frozen

**Others:** an argument in a chat. **Us:** the payment freezes, both sides are heard, staff decide from photos and statements.

**Accounts:** Tasnim Akter (window A), Karim Hossain (window B).

1. Window A, Tasnim: open **{{order|Tasnim Akter|handed over by hand}}** (a camera bought and handed over in person). In the **Dispute** panel click **Open a dispute**.
2. Choose **The item is not as described**. Write at least 20 characters, for example *The lens has a deep scratch and fungus that the listing did not show.* Click **Choose files** and add `docs/demo/sample-photo.png`. Click **Continue**.
3. Tick the box and click **Open the dispute**. **Point at:** "Your payment … is frozen while TrustBazaar reviews your dispute. Nobody is paid until it is decided."
4. Window B, Karim: open **{{order|Karim Hossain|the same order as the seller: answer in the dispute chat}}**. In **Dispute** click **Open dispute chat**, write an answer, click **Send**.
5. A richer case that is already there, with photos, a video and messages from both sides: Rahim **{{order|Rahim Ahmed|a dispute with messages}}**.

**Say:** "The decision is made by staff from the evidence, not by who shouts louder."

---

## Feature 4: Four eyes: no single staff member can move a large amount of money

**Others:** one admin can refund or release anything. **Us:** a decision of ৳20,000 or more is only *proposed* by one operator and takes effect when a *second* operator approves it. Every step is in an audit log that cannot be changed.

**Accounts:** Operator (window A), Second operator (window B), Administrator (for the log).

1. Window A, **Operator**, **{{site}}/staff/signin**. Open **Disputes** (**{{site}}/staff/queues/disputes**), click **Claim** on the Canon camera case you just opened (৳28,000), then **Open**. Read the evidence pack.
2. In **Decide the dispute** choose **Refund after the item is returned**, **Who pays to send the item back: Buyer**, write a reason (20 characters or more), click **Decide**, confirm. **Point at:** "This decision needs a second operator's approval." Open **Approvals**: the operator cannot approve his own proposal.
3. Window B, **Second operator**: open **{{site}}/staff/approvals**. Open the proposal, click **Approve**, confirm. **Point at:** "The action runs now and is recorded in the audit log with your name." (A proposal that is already waiting from the seed: **{{order|Nadia Islam|a dispute whose decision waits}}**.)
4. **Administrator**: open **{{site}}/admin/audit**. Show who did what, and when.

**Say:** "A dishonest or hacked staff account alone cannot take the customers' money."

---

## Feature 5: Every seller is identity-checked, and the documents are sealed

**Others:** anyone can post. **Us:** a seller must pass an identity check; the document images are encrypted, and staff must give a reason to look at one, which is logged.

**Accounts:** Operator (window A), Jahid Hasan (window B).

1. Window A, **Operator**: open **{{site}}/staff/queues/kyc**. Click **Claim** on Jahid Hasan's submission, then **Open**.
2. Click **Show** next to the front of the document. A box asks **Why you need to see the Front of the document**: type a reason, click **Open with this reason**, then **Open the file**. **Point at:** "Opening this submission is recorded in the audit log."
3. Choose **Approve: the member is verified**, write a reason, click **Decide**, confirm.
4. Window B, **Jahid Hasan**: open **{{site}}/account/kyc**. **Point at:** **Your identity is verified.**
5. Open any listing: the seller shows a green verified tick. The home page says it: "Every seller's identity is checked."

**Say:** "Buyers see who they are dealing with, and a stranger's ID can only be opened for a recorded reason."

---

## Feature 6: Fair live auctions: automatic bidding, anti-sniping, live outbid notice

**Others:** a plain highest-bid listing, no live updates. **Us:** you set a *maximum*; the system bids for you only as far as needed (proxy bidding); a bid in the last minutes extends the end; every watcher sees changes instantly.

**Accounts:** Rahim Ahmed (window A) and Nadia Islam (window B), on the same auction.

1. Open **{{site}}/search?saleFormat=auction&sort=ending_soon** in both windows and open the first auction (one that ends within minutes: see the countdown).
2. Window A, Rahim: enter a maximum in **Your maximum bid (taka)** (a little above the minimum), click **Place bid**, then **Bid ৳…** in the box. **Point at:** "You are leading at ৳…" (the price is lower than his maximum).
3. Window B, Nadia: bid clearly higher the same way.
4. **Look at window A without touching it:** it says **You have been outbid.** by itself, with the new price.
5. Anti-sniping: on an auction with seconds left, place a bid and watch the countdown jump back up.

**Say:** "Nobody wins by clicking in the last second, and nobody has to sit refreshing."

---

## Feature 7: Ratings only from real, finished deals, and the seller may reply

**Others:** reviews anyone can write, real or fake. **Us:** a rating exists only after the buyer received the item and the money was released, once per side.

**Accounts:** Nadia Islam (window A), Karim Hossain (window B).

1. Window A, Nadia: open **{{order|Nadia Islam|finished}}**. In **Ratings** show the five stars and the written review. In the order you handed over in Feature 2, after **Release**, the **Rate the seller** box appears; an order that is not finished has none.
2. Window B, Karim: open **{{order|Karim Hossain|the same order as the seller: the rating}}**. **Point at:** "Reply: …", the seller's public reply under the rating. A reply can be written once and cannot be changed.

**Say:** "A rating on TrustBazaar means someone really paid, really received and really finished."

---

## Feature 8: Fully in Bangla, with Bangla numbers, made for phones

**Others:** English screens, or Bangla only in part. **Us:** every screen, notification and message is in Bangla and English, with the taka sign and Bangla digits.

**Account:** any, on a phone if you can (or a narrow window).

1. Open **{{order|Nadia Islam|finished}}**. Click **বাংলা** (top right, or in the footer). **Point at:** the whole page, the digits (২৮,০০০), the buttons.
2. Open **{{site}}/** and show the home page in Bangla. Click **English** to go back.
3. On a phone: the bottom tab bar (Home, Search, Sell, Messages, Orders) and the same flows work with one thumb.

---

## Feature 9: Selling a game account safely (a sealed handover nobody can read but the buyer)

**Others:** game accounts are sold in Facebook groups: the buyer sends money first, the seller sends the password in a chat, and either side can cheat, or the seller can take the account back. **Us:** the money is held, and the login details travel *sealed*: they are locked in the seller's browser with a key that exists only in the buyer's browser, so even TrustBazaar cannot read them.

**Accounts:** Rahim Ahmed (window A, normal) and Rina Das (window B, private). Keep window A open all the way: the buyer's key lives in that browser.

1. Window A, Rahim: open **{{game|eFootball account}}** (an eFootball account at ৳2,500, seller Rina Das). Click **Buy now**. **Point at:** "Use this same browser on this device to open the credentials."
2. Click **Continue to payment**. The order says **Waiting for payment**. Tick **I have read this** (the notice says the game publisher may forbid account transfers) and click **Confirm**.
3. Click **Create the key in this browser**, then **Create the key in this browser** again on the strict page. **Point at:** "Your key is created", and the **fingerprint** (five groups of four letters and digits). Keep it in view.
4. Click **Back to the order**: "Your key is ready in this browser. You can pay now." Click **Pay ৳2,500**, choose **bKash**, `01712345678` / `1234`, pay, **Continue to your order**.
5. Copy the order's address from window A's address bar.
6. Window B, **Rina Das**: open that address. Click **Send the login details**. **Point at:** the box **The buyer's key** shows *the same fingerprint* as window A: the seller is sealing for the right buyer.
7. Type any login, password and recovery codes, for example `division1.player@example.com`, `Correct-Horse-Battery-9`, `8F2K-11QX`, and a note. Click **Lock and send**. **Point at:** "The login details are sent. Nothing you typed is kept in this page."
8. Window A, Rahim: reload the order, click **Open the login details**. The login, the password and the codes appear, with a **Done: Change the password** step.
9. Proof it is sealed: in window B sign out Rina and sign in as Rahim, then open **{{site}}/secure/orders/THE-ORDER-ID/credentials** (the order ID is the last part of the order's address). It says **This browser does not have the key for these login details.** The same buyer in another browser cannot read them either.

**Say:** "The seller cannot take the money without delivering, the buyer cannot take the account without paying, and the password is never visible to us or to anyone on the way." A second account is ready for a second run: **{{game|Free Fire account}}** (seller Fatema Begum).

---

## Bonus (one minute): your data is yours

Rahim Ahmed: **{{site}}/account/privacy**. Show the plain-language notice (what we keep and for how long), then the two buttons: **Ask for a copy** (your data as a file) and **Close my account** (it asks for a confirmation and cannot be undone: do not click it). **Say:** "Privacy rights are a screen, not a request letter."

---

## If asked: what is simulated and what is real

- **Simulated:** the payment provider page (bKash, Nagad, card), the courier, SMS, the identity-check pictures, staff moving a courier consignment.
- **Real code:** the sealed game-account handover (a real key made in the browser), sign-in, listings, auctions, bids, orders, escrow, the handover code, chat, disputes, ratings, the staff console, four-eyes approval, the audit trail, e-mail through a real mail service, encryption of identity documents.

## Right before you start (the person who runs the host does this)

1. `sh scripts/demo/seed.sh --demo-host --force` on the host, so the auctions end in minutes again and the demonstration data is fresh.
2. Then, on the laptop: `node scripts/demo/make-script.js` to rebuild this file with today's links.
3. The orders used in Features 2, 3, 4 and 9 are used up when you show them. Show each flow once; reseeding makes new ones.
