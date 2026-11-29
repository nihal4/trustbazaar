# TrustBazaar: the demonstration script

{{practice}}

**{{site}}**  ·  about 25 minutes  ·  seven features that fill the gaps of Bikroy, Facebook and Daraz

Other marketplaces in Bangladesh are notice boards: the buyer and the seller meet, the buyer pays cash, and the site takes no part in the deal. TrustBazaar is a marketplace that **holds the money**. Every feature below follows from that.

Sign-in is not part of the demonstration: sign in before you show each feature. **Each feature starts with the accounts it needs**: phone number, password and, for staff, the setup key. Use a normal window for one person and a private window for the other. **No real money moves; the payment page, the courier and the SMS are simulated, and the screens say so.**

## How to use this script (read this first)

**What this is.** A step-by-step script to show seven things TrustBazaar does that other marketplaces in Bangladesh do not. You will play several people yourself (a buyer, a seller, a staff member), so you work with **two browser windows** at once.

**What you need.**
- A laptop with Chrome, Edge or Firefox.
- For the staff features: an authenticator app on your phone (Google Authenticator, Microsoft Authenticator or Authy). In the app choose *add an account*, then *enter a setup key*, type the key printed in the feature, and choose *time based*. The app then shows a six-digit code that changes every 30 seconds.
- A picture to upload where a step asks for one: `sample-photo.png` (any photo from your computer also works).

**Two windows.** **Window A** is a normal browser window. **Window B** is a private window (Chrome: Ctrl+Shift+N, Mac: Cmd+Shift+N). Each window keeps one person signed in, so the two never get mixed up. To become somebody else in the same window, sign out first (the person icon at the top, then *Sign out*).

**How to read the steps.**

| You see | It means |
|---|---|
| **Bold text** | A word that appears on the screen (a button, a heading, a label). Look for exactly that. |
| `grey text` | Something you type, or a number to copy. Copy passwords exactly; they are case-sensitive. |
{{live}}| **Point at:** | Show the audience this part of the screen and read it out. |
{{live}}| **Say:** | The sentence to tell the audience. |
{{practice-only}}| **You will see:** | What the screen should show at this point. |
{{practice-only}}| **What you will see, step by step:** | The list at the end of each feature: the screens, in order. Compare it with what you really see. |
| *Italic text* | An explanation for you, not for the audience. |
| **Done when:** | What you should see at the end of the feature. If you do not see it, something went wrong. |

**Words you will meet.**

| Word | Meaning |
|---|---|
| **Escrow** | TrustBazaar holds the buyer's money. The seller is paid only after the buyer confirms he has the item. |
| **KYC / identity check** | Proving who you are with a national ID card and a selfie. |
| **Handover code** | A six-digit code only the buyer can see. The seller needs it to complete a meetup handover. |
| **Dispute** | A complaint about an order. The money is frozen while staff decide. |
| **Operator** | A staff member who decides disputes and identity checks. |
| **Four-eyes** | A big decision (৳20,000 or more) needs a second operator to approve it. |
| **Maximum / proxy bid** | In an auction you set the most you would pay. The system bids for you only as far as needed. |
| **Sealed** | Locked so that only one person can open it (used for game-account passwords). |

**Order and repeats.** Do the features in order, from Feature 1. Some features use something up (an order, a case, an auction). **Each can be done once** on a given copy of the site. To practise again, ask Nihal to reset the practice site (about five minutes) and send you the new file: the links in an old file stop working after a reset.

**If something does not work.**

| What you see | What to do |
|---|---|
| "This order was not found", or a link does nothing | The site was reset or the step was already done. Ask for the newest file. |
| A password is refused | Copy it from the sign-in block of that feature. Each person has their own. Sign in with the phone number (11 digits) or the e-mail. |
| The staff code is refused | A code works for about 30 seconds and only once. Wait for the next code and try again. |
| "The seller has not answered yet…", or no decision form | Do Feature 4 first, including the seller's answer, then Feature 5. |
| "Only members with a verified identity…" | That account is not verified yet. Use the accounts named in the feature. |
| A purchase is refused because of the amount | The demo accounts are new: **Buy now** is limited to ৳50,000. Choose a cheaper item. |
| Anything else | Take a screenshot (the whole window, with the address bar) and send it to Nihal with the step number. |

**Tips for the presentation.** Practise the whole script twice. Say one sentence about what is about to happen, then click; do not read the screen out. Keep to about 25 minutes. If a step fails in front of people, stay calm, say "this is a demonstration system", and move on to the next feature.

## The features at a glance (what we show, and the gap in the market each one fills)

The market analysis (`docs/supplementary/market_analysis.pdf`) follows a used-goods deal through six stages: identity, listing, contact, payment, handover, dispute. It finds that Bikroy controls the first three weakly and **none of the last three**, that Facebook has no verification and no payment handling, and that Daraz serves businesses selling new stock. The demonstration follows the same stages.

| # | Feature we show | What Bikroy / Jiji, Facebook and Daraz do today | What TrustBazaar does | Documented scam it stops | Time |
|---|---|---|---|---|---|
| 1 | **Identity-checked sellers** | Bikroy: phone OTP only (SIM cards cost Tk 350–500). Facebook: a Facebook account; fake national IDs have been used. Daraz: business registration | National ID and selfie check before listing or buying; the document is sealed and staff need a logged reason to open it | Fake seller on a bought SIM (Muktagacha gang) | 3 min |
| 2 | **Escrow: money held until you have the item** | Bikroy and Facebook: nobody holds the money. Daraz: platform checkout, for businesses and new stock | The buyer pays TrustBazaar; the seller is paid only after the buyer confirms | Advance-payment fraud (Muktagacha; a 2021 Facebook-page gang) | 3 min |
| 3 | **One-time handover code, no cash at the meeting** | Meet in person and pay cash (Bikroy's own advice) | No cash to rob or swap; the seller can only complete the handover with the code only the buyer sees, plus a photo | Lure and robbery (2014); counterfeit-note swap (2023 iPhone case) | 4 min |
| 4 | **Dispute while the money is frozen** | Bikroy: none, liability capped at BDT 6,700. Facebook: the group admin at best. Daraz: a returns process | Evidence (photos, video), both sides heard, a staff decision, the payment frozen until then | Fake or replica goods; non-delivery | 3 min |
| 5 | **Four-eyes approval and an audit log** | Facebook "admin deal": one unverified person holds money and password; a 2026 admin was arrested for demanding Tk 1 lakh | Decisions of ৳20,000 or more need a second operator; every action is in a log that cannot be changed | A dishonest or hacked middleman | 3 min |
| 6 | **Fair live auctions** | Bikroy: no. Daraz: no. Facebook: informal bidding in comments | Server-timed end, automatic (proxy) bidding, anti-sniping extension, instant outbid notice | Sniping, unclear winners | 3 min |
| 7 | **Game accounts with a sealed handover** | Facebook "admin deal"; Bikroy shows "inspect before paying" for a password | Ownership claim, money held, login details locked in the seller's browser for a key that only the buyer's browser holds; publisher-risk notice before payment | Fake and double-sold accounts (the publishers name them) | 4 min |
| – | Also on the site, not unique: ratings (ours only from finished deals), Bangla and English, your data | Others have these | Same, with the differences noted above | – | 1 min |

About 25 minutes for the seven features. Sources for every row: sections 2 to 4 of the market analysis; the features are specified in the SRS (`docs/srs.tex`).

## Before you start (five minutes, do once)

1. Windows: **A** = normal window, **B** = private window. Keep both open side by side.
2. Staff sign-in needs a six-digit code. Add the setup key (shown in Features 1 and 5) to an authenticator app on your phone. *(On the project laptop you can also print the current code with* `node scripts/demo/totp.js THE-KEY`*.)*
3. Photo to upload where a step asks for one: `docs/demo/sample-photo.png`.
4. Mention at the start: "The people, items and payments are invented; the escrow, handover, dispute and approval logic is the real code."

---
## Feature 1: Every seller is who they say they are: identity checked with a national ID and a selfie

**Others:** a phone number is enough to post (SIM cards for fake accounts cost Tk 350–500), and fake national IDs have been used to open accounts on Facebook pages. **Us:** a seller must pass an identity check; the document images are encrypted, and staff must give a reason to look at one, which is logged.

**Sign in** (exactly one person per window):
- **Window A, the operator:** open **{{site}}/staff/signin**. E-mail `operator@trustbazaar.test` · password `{{staffpw|operator@trustbazaar.test}}` · authenticator setup key `{{key|operator@trustbazaar.test}}` (put the key in your authenticator app: it then shows the six-digit code)
- **Window B:** open **{{site}}/signin**. Phone `{{phone|Jahid Hasan}}` · password `{{pw|Jahid Hasan}}` *(Window B is used only at step 5.)*

1. Window A, **Operator**: open **{{site}}/staff/queues/kyc**. **Point at:** the list shows only a **reference** and the **document type** (*Ref. f49dc5cd, Document: nid*): no name, no number. Staff see nobody's personal data until they take the case.
2. Click **Claim** on the first row (the list is oldest first), then **Open**. Now the case shows what the member typed: **Full name**, date of birth, document number, **18 or over**, and the safety checks. **Point at:** "Opening this submission is recorded in the audit log." **Note the name:** it should be **Jahid Hasan**.
3. Under **Images**, click **Show** next to the front of the document. A box asks **Why you need to see the Front of the document**: type a reason, click **Open with this reason**, then **Open the file**. Each picture needs its own reason, and every view is logged.
4. Under **Decide the submission** choose **Approve: the member is verified**, write a reason (10 characters or more), click **Decide**, confirm.
5. Window B: sign in as **Jahid Hasan** (the account listed above) and open **{{site}}/account/kyc**. **Point at:** **Your identity is verified.**
6. Open any listing: the seller shows a verified tick. The home page says it: "Every seller's identity is checked."

**What you will see, step by step:**
1. The queue lists three rows. Each shows only a reference such as `Ref. f49dc5cd`, `Document: nid` and `not claimed`. No names, no numbers.
2. After **Claim**, the message **Claimed. The case is yours.** and the row says `claimed by you`. After **Open**, a page **KYC submission …** with the full name **Jahid Hasan**, a date of birth, a document number, `18 or over: Yes`, and four pictures that each have a **Show** button. On a fresh site the oldest case is always Jahid Hasan's; if you see another name, the site was used before: ask for a reset.
3. After you type a reason: a link **Open the file**, and the document picture opens. The page says opening it is recorded in the audit log.
4. After **Decide** and the confirmation, the case is gone from the queue.
5. In Window B: the page **Verify your identity** says **Your identity is verified.**
6. On a listing, a verified tick sits next to the seller's name.

**Done when:** the member's own page (`/account/kyc`) says **Your identity is verified.**

{{live}}**Say:** "Buyers see who they are dealing with, and a stranger's ID can only be opened for a recorded reason."

---
## Feature 2: Your money is held until the item is in your hands (escrow)

**Others:** on Bikroy and Facebook nobody holds the money: you pay first and hope (the Muktagacha gang and a 2021 Facebook-page gang both took advance payments and vanished). Daraz holds payment, but it is built for businesses selling new stock. **Us:** the buyer pays TrustBazaar; the seller cannot touch it yet.

**Sign in** (exactly one person per window):
- **Window A:** open **{{site}}/signin**. Phone `{{phone|Rahim Ahmed}}` · password `{{pw|Rahim Ahmed}}`
- **Window B:** open **{{site}}/signin**. Phone `{{phone|Rina Das}}` · password `{{pw|Rina Das}}` *(Window B is used only at step 6.)*

1. Open **{{site}}/search?q=Pixel&saleFormat=fixed_price** and open the first result (Google Pixel 7).
2. Click **Buy now**. Keep **Pick it up from the seller**. **Point at:** the box on the right, **Your money waits with us**: *You pay, Money on hold, You confirm, the seller is paid.* Click **Continue to payment**.
3. In the payment sheet choose **bKash**. Number `01712345678`, PIN `1234` (any values work). Click **Pay ৳…**.
4. Say: "This is the simulated provider." When **Payment complete** appears, click **Continue to your order**.
5. **Point at:** the order page says **Held by TrustBazaar**, and the line under it: **Payment complete, Money on hold, Seller paid** (the last step is still empty).
6. Now the seller's side. Window B, **Rina Das**: open **{{order|Rina Das|the same order as the seller}}**. **Point at:** "Held by TrustBazaar. You are paid after the handover." (this is the seller's own paid order for a Samsung phone; the Pixel you just bought is the same story)

**What you will see, step by step:**
1. Search results with the Google Pixel 7; its page shows ৳35,000 and a **Buy now** button.
2. The checkout page: **Pick it up from the seller** is selected, and a box on the right says **Your money waits with us** with the total ৳35,000 and three empty balls: *You pay, Money on hold, You confirm, the seller is paid.*
3. A payment sheet with **bKash**, a number field, a PIN field and **Pay ৳35,000**.
4. After paying, a dialog **Payment complete**. After **Continue to your order** you are on the order page.
5. The order page: Status **Paid**, **Money for this order ৳35,000**, the line **Held by TrustBazaar**, and a row of three steps: *Payment complete (done), Money on hold (now), Seller paid (still to come).*
6. The seller's order page (Window B): **Held by TrustBazaar. You are paid after the handover.** with the same three steps.

**Done when:** the buyer's order says **Held by TrustBazaar**, and so does the seller's page.

{{live}}**Say:** "The seller knows the money exists, so he comes to the meetup. The buyer knows he is not paying for nothing."

---
## Feature 3: A handover nobody can fake: the one-time code, and no cash at the meeting

**Others:** the buyer and the seller meet and exchange cash; Bikroy's own safety advice is "meet in a public place and pay". That is where robbery and the counterfeit-note swap happen. **Us:** payment is already in escrow, so there is no cash to rob or swap, and the item is handed over only when the buyer reads out a code that only he can see.

**Sign in** (exactly one person per window):
- **Window A:** open **{{site}}/signin**. Phone `{{phone|Nadia Islam}}` · password `{{pw|Nadia Islam}}`
- **Window B:** open **{{site}}/signin**. Phone `{{phone|Rina Das}}` · password `{{pw|Rina Das}}`

1. Window A, Nadia: open **{{order|Nadia Islam|paid, money in escrow}}**. In **Meetup handover** click **Propose a place and time**. Choose **Another public place**, name it *Dhanmondi Lake*, pick tomorrow 16:00, click **Send the proposal**.
2. Window B, Rina: open **{{order|Rina Das|the same order as the seller}}**. In **Meetup handover** click **Accept**.
3. Window A (this is "at the meetup"): click **Show code**. Tick the safety terms, click **I agree, show the code**. A six-digit code appears. Click **Done**.
4. Window B: click **Start the handover**. Click **Add a photo of the item**, choose `docs/demo/sample-photo.png`, click **Continue**. Type the code Nadia read out, click **Confirm the handover**.
5. **Point at:** the seller's page: "Delivered. You are paid when the buyer confirms." Try a wrong code first if you want to show it is refused.
6. Window A, Nadia: reload, click **Confirm you received the item**, then **Release ৳… to the seller**. **Point at:** **Completed**, "Your payment … was released to the seller".

**What you will see, step by step:**
1. After **Send the proposal**, the Meetup handover panel shows the heading **Your proposal**.
2. In Window B, after **Accept**, the panel says **Agreed**.
3. In Window A, **Show code** opens a dialog **Before you see the code** with a checkbox. After **I agree, show the code**, a dialog **Your handover code** shows six digits, for example `4 8 2 9 1 7`. Note them, then **Done**.
4. In Window B, **Start the handover** opens **Enter the buyer's code**. After you choose the photo it shows `1 / 3`. After **Continue**, a field **Buyer's code**. If you type a wrong code first, the page refuses it and nothing changes.
5. After **Confirm the handover**, the seller's page says **Delivered. You are paid when the buyer confirms.**
6. In Window A, after **Release ৳… to the seller**: Status **Completed** and the line **Your payment of ৳… was released to the seller on …**.

**Done when:** the buyer's order says **Completed** and "Your payment … was released to the seller".

{{live}}**Say:** "Without the buyer's code the seller cannot mark it handed over, and the photo is kept as evidence."

---
## Feature 4: When something goes wrong there is recourse: a dispute is decided from evidence while the money is frozen

**Others:** none. Bikroy says it is not a party to the deal and caps its liability at BDT 6,700; on Facebook the group admin is the only referee. **Us:** the payment freezes, both sides are heard, staff decide from photos and statements.

**Sign in** (exactly one person per window):
- **Window A:** open **{{site}}/signin**. Phone `{{phone|Tasnim Akter}}` · password `{{pw|Tasnim Akter}}`
- **Window B:** open **{{site}}/signin**. Phone `{{phone|Karim Hossain}}` · password `{{pw|Karim Hossain}}` *(Window B is used from step 4.)*

1. Window A, Tasnim: open **{{order|Tasnim Akter|handed over by hand}}** (a camera bought and handed over in person). In the **Dispute** panel click **Open a dispute**.
2. Choose **The item is not as described**. Write at least 20 characters, for example *The lens has a deep scratch and fungus that the listing did not show.* Click **Choose files** and add `docs/demo/sample-photo.png`. Click **Continue**.
3. Tick the box and click **Open the dispute**. **Point at:** "Your payment … is frozen while TrustBazaar reviews your dispute. Nobody is paid until it is decided."
4. Window B, Karim: open **{{order|Karim Hossain|the same order as the seller: answer in the dispute chat}}**. In **Dispute** click **Open dispute chat**. **Point at:** **The buyer's complaint** in the left column: Tasnim's description and her photo (**Photo 1**, which opens), read-only. The seller knows exactly what he is accused of before he answers. Write an answer, click **Send**.
5. A richer case that is already there, with photos, a video and messages from both sides: Rahim **{{order|Rahim Ahmed|a dispute with messages}}**.

**What you will see, step by step:**
1. Tasnim's order page has a panel **Dispute** with a button **Open a dispute**.
2. A form with the reasons, a description box and **Choose files**; after **Continue**, a dialog **Before you open a dispute** with a checkbox.
3. After **Open the dispute**: **Your payment of ৳28,000 is frozen while TrustBazaar reviews your dispute. Nobody is paid until it is decided.** In the Dispute panel: Status **Sent**, *What went wrong:* **The item is not as described**, and a countdown for the seller's answer.
4. Karim's dispute chat: the left column has the heading **The buyer's complaint** with Tasnim's description and a link **Photo 1** that opens her picture. The chat shows **A complaint was filed about Canon EOS 1500D camera … Please send your cause or defence within 48 hours.** After **Send**, his message appears, and Tasnim's Dispute panel changes to Status **Under review**.
5. Rahim's ready-made case shows Status **Under review**, *TrustBazaar aims to decide by …*, and a chat with messages.

**Done when:** the buyer's order says the payment is **frozen**, and Karim's dispute chat shows **The buyer's complaint** and his own answer.

{{live}}**Say:** "The decision is made by staff from the evidence, not by who shouts louder."

---
## Feature 5: Nobody holds unchecked power: four-eyes approval and an audit log

**Others:** in a Facebook "admin deal" one unverified person holds both the money and the password, and in 2026 the admin of a Facebook group was arrested for demanding Tk 1 lakh to remove fake concert-ticket posts. **Us:** a decision of ৳20,000 or more is only *proposed* by one operator and takes effect when a *second* operator approves it. Every step is in an audit log that cannot be changed.

**Sign in** (exactly one person per window):
- **Window A, the operator:** open **{{site}}/staff/signin**. E-mail `operator@trustbazaar.test` · password `{{staffpw|operator@trustbazaar.test}}` · authenticator setup key `{{key|operator@trustbazaar.test}}` (put the key in your authenticator app: it then shows the six-digit code)
- **Window B, the second operator:** open **{{site}}/staff/signin**. E-mail `operator2@trustbazaar.test` · password `{{staffpw|operator2@trustbazaar.test}}` · authenticator setup key `{{key|operator2@trustbazaar.test}}` (put the key in your authenticator app: it then shows the six-digit code)

**Do Feature 4 first, all of it, including Karim's answer (step 4).** Staff can decide only after the seller has answered or his 48 hours are over; before that the console says *The seller has not answered yet and may answer until …* and shows no decision form.

1. Window A, **Operator**, **{{site}}/staff/signin**. Open **Disputes** (**{{site}}/staff/queues/disputes**), click **Claim** on the Canon camera case you just opened (৳28,000), then **Open**. Read the evidence pack.
2. In **Decide the dispute** choose **Refund after the item is returned**, **Who pays to send the item back: Buyer**, write a reason (20 characters or more), click **Decide**, confirm. **Point at:** "This decision needs a second operator's approval." Open **Approvals**: the operator cannot approve his own proposal.
3. Window B, **Second operator**: open **{{site}}/staff/approvals**. Open the proposal, click **Approve**, confirm. **Point at:** "The action runs now and is recorded in the audit log with your name."
4. Window A: sign out the operator, then sign in as the **administrator**: open **{{site}}/staff/signin**, e-mail `admin@trustbazaar.test` · password `{{staffpw|admin@trustbazaar.test}}` · authenticator setup key `{{key|admin@trustbazaar.test}}`. Then open **{{site}}/admin/audit** and look at who did what, and when.

**What you will see, step by step:**
1. The Disputes list has a row for the Canon camera case. After **Claim**: **Claimed. The case is yours.** After **Open**: a page **Dispute …** with the facts, Tasnim's description, the evidence pack and the form **Decide the dispute**.
2. The form says what each side gets, for example *The buyer gets back ৳…; the seller is paid ৳…*, and **This decision needs a second operator's approval.** After **Decide** and the confirmation: **Proposed. A second operator must approve it under Approvals.** In the operator's own **Approvals** list the proposal is **not** there: he cannot approve his own proposal.
3. In Window B, **Approvals** shows a card **Dispute decision of ৳20,000 or more** with a note box and **Approve**. The confirmation says **The action runs now and is recorded in the audit log with your name.** After **Approve** the card disappears.
4. The administrator's **Audit log** lists the actions with time, who did them and what: the claim, the decision, the approval.

**Done when:** the proposal has disappeared from the second operator's **Approvals** list, and the audit log shows who did what.

{{live}}**Say:** "A dishonest or hacked staff account alone cannot take the customers' money."

---
## Feature 6: Fair live auctions: automatic bidding, anti-sniping, live outbid notice

**Others:** Bikroy has no auctions, Daraz has none, and on Facebook bidding is informal comments. **Us:** you set a *maximum*; the system bids for you only as far as needed (proxy bidding); a bid in the last minutes extends the end; every watcher sees changes instantly.

**Sign in** (exactly one person per window):
- **Window A:** open **{{site}}/signin**. Phone `{{phone|Rahim Ahmed}}` · password `{{pw|Rahim Ahmed}}`
- **Window B:** open **{{site}}/signin**. Phone `{{phone|Nadia Islam}}` · password `{{pw|Nadia Islam}}`

1. Open **{{site}}/search?saleFormat=auction&sort=ending_soon** in both windows and open the first auction (one that ends within minutes: see the countdown).
2. Window A, Rahim: read the current price and enter a maximum **well above it** (about one and a half times) in **Your maximum bid (taka)** (in the live room: **Your maximum (taka)**), click **Place bid**, then **Bid ৳…** in the box. **Point at:** "You are leading at ৳…" (the price is lower than his maximum). *The seeded auctions already hold bids by other buyers whose maximums you cannot see. If you bid only a little above the minimum, the page may say* **You have been outbid** *at once, and the bid list marks your row* **outbid at once: another bidder's maximum is higher**. *That is proxy bidding working (the price rose to just above your maximum, not to theirs); say so, and bid again higher.*
3. Window B, Nadia: bid clearly higher than Rahim's maximum, the same way.
4. **Look at window A without touching it:** it says **You have been outbid.** by itself, with the new price.
5. Anti-sniping: on an auction with seconds left, place a bid and watch the countdown jump back up.

**What you will see, step by step:**
1. Search results ordered by time left; the auction page (or its live room) shows a countdown, **Current price** and **Leading: Bidder …**.
2. After Rahim's bid: **Leading: You** and **Your maximum: ৳… You are leading.** The price is lower than his maximum. His row in **Live bids** says *took the lead*. If another bidder's hidden maximum is higher, you see **You have been outbid.** and the row says *outbid at once: another bidder's maximum is higher*: bid again, higher.
3. After Nadia's higher bid, her window says **Leading: You**.
4. Rahim's window changes by itself, with no reload: **Leading: Bidder …**, **Your maximum: ৳… You have been outbid.** The price is Rahim's maximum plus one step (2%), not Nadia's maximum.
5. A bid in the last minutes pushes the end time forward: the countdown jumps back up.

**Done when:** Rahim's window says **You have been outbid.** by itself, without a reload.

{{live}}**Say:** "Nobody wins by clicking in the last second, and nobody has to sit refreshing."

---
## Feature 7: Game accounts sold safely: a sealed handover nobody can read but the buyer

**Others:** Facebook groups use an "admin deal": the buyer pays the admin, the seller gives the admin the password, and the admin passes both on, so one unverified person holds everything. Bikroy lists game accounts (a Free Fire account at BDT 9,500) with the same advice as for a phone: "inspect the item before paying", which cannot be done for a password. **Us:** the money is held, and the login details travel *sealed*: they are locked in the seller's browser with a key that exists only in the buyer's browser, so even TrustBazaar cannot read them.

**Sign in** (exactly one person per window):
- **Window A:** open **{{site}}/signin**. Phone `{{phone|Rahim Ahmed}}` · password `{{pw|Rahim Ahmed}}` *(a normal window; keep it open all the way: the buyer's key lives in this browser)*
- **Window B:** open **{{site}}/signin**. Phone `{{phone|Rina Das}}` · password `{{pw|Rina Das}}` *(a private window)*

1. Window A, Rahim: open **{{game|eFootball account}}** (an eFootball account at ৳2,500, seller Rina Das). Click **Buy now**. **Point at:** "Use this same browser on this device to open the credentials."
2. Click **Continue to payment**. The order says **Waiting for payment**. Tick **I have read this** (the notice says the game publisher may forbid account transfers) and click **Confirm**.
3. Click **Create the key in this browser**, then **Create the key in this browser** again on the strict page. **Point at:** "Your key is created", and the **fingerprint** (five groups of four letters and digits). Keep it in view.
4. Click **Back to the order**: "Your key is ready in this browser. You can pay now." Click **Pay ৳2,500**, choose **bKash**, `01712345678` / `1234`, pay, **Continue to your order**.
5. Copy the order's address from window A's address bar.
6. Window B, **Rina Das**: open that address. Click **Send the login details**. **Point at:** the box **The buyer's key** shows *the same fingerprint* as window A: the seller is sealing for the right buyer.
7. Type any login, password and recovery codes, for example `division1.player@example.com`, `Correct-Horse-Battery-9`, `8F2K-11QX`, and a note. Click **Lock and send**. **Point at:** "The login details are sent. Nothing you typed is kept in this page."
8. Window A, Rahim: reload the order, click **Open the login details**. The login, the password and the codes appear, with a **Done: Change the password** step.
9. Proof it is sealed: in Window B sign out Rina and sign in as **Rahim Ahmed** (phone `{{phone|Rahim Ahmed}}`, password `{{pw|Rahim Ahmed}}`), then open **{{site}}/secure/orders/THE-ORDER-ID/credentials** (the order ID is the last part of the order's address). It says **This browser does not have the key for these login details.** The same buyer in another browser cannot read them either.

**What you will see, step by step:**
1. The eFootball account listing: ৳2,500. After **Buy now**, the checkout says **Use this same browser on this device to open the credentials.**
2. After **Continue to payment**, the order says **Waiting for payment**, with a notice and a checkbox **I have read this…**. After **Confirm**, a link **Create the key in this browser**.
3. A strict page (its address contains `/secure/`). After the button: **Your key is created. You can go back to the order and pay.** and a fingerprint of five groups, like `3fa9-0c1d-77be-52a0-9e14`. Keep it in view.
4. Back on the order: **Your key is ready in this browser. You can pay now.** After paying, the order is paid.
5. The seller's page has a link **Send the login details**. It opens a page whose box **The buyer's key** shows **the same fingerprint**. After **Lock and send**: **The login details are sent. Nothing you typed is kept in this page.**
6. In Window A, the order has a link **Open the login details**. It shows a region **Login details** with the login, the password and the codes, and a button **Done: Change the password**.
7. In Window B, signed in as Rahim, the page says **This browser does not have the key for these login details.**

**Done when:** Rahim sees the login details on his order, and the same buyer in the other window sees **This browser does not have the key for these login details.**

{{live}}**Say:** "The seller cannot take the money without delivering, the buyer cannot take the account without paying, and the password is never visible to us or to anyone on the way." A second account is ready for a second run: **{{game|Free Fire account}}** (seller Fatema Begum, phone `{{phone|Fatema Begum}}`, password `{{pw|Fatema Begum}}`).

---
## Also on the site (other marketplaces have these too, so only a minute)

**Ratings.** Everyone has ratings; ours can only come from a deal that was really paid, received and finished, once per side, and the seller may reply.
- **Window A:** open **{{site}}/signin**. Phone `{{phone|Nadia Islam}}` · password `{{pw|Nadia Islam}}`. Open **{{order|Nadia Islam|finished}}**.
- **Window B:** open **{{site}}/signin**. Phone `{{phone|Karim Hossain}}` · password `{{pw|Karim Hossain}}`. Open **{{order|Karim Hossain|the same order as the seller: the rating}}**.
- **What you will see:** in Window A a section **Ratings** with *5 of 5 stars*, Nadia's written review and *Reply: …* from the seller; in Window B the same rating with the seller's public reply. After the release in Feature 3, a **Rate the seller** box appears on that order.

**Bangla and English.** In Window A click **বাংলা** on any page.
- **What you will see:** every screen, button and message in Bangla, with Bangla digits (২৮,০০০) and the taka sign; the button now says **English** to go back.

**Your data.** In Window A, sign out and sign in again with phone `{{phone|Rahim Ahmed}}` · password `{{pw|Rahim Ahmed}}`, then open **{{site}}/account/privacy**.
- **What you will see:** the plain-language notice (what we keep and for how long) and two buttons: **Ask for a copy** (your data as a file) and **Close my account** (it asks for a confirmation and cannot be undone: do not click it).

---

## If asked: what is simulated and what is real

- **Simulated:** the payment provider page (bKash, Nagad, card), the courier, SMS, the identity-check pictures, staff moving a courier consignment.
- **Real code:** the sealed game-account handover (a real key made in the browser), sign-in, listings, auctions, bids, orders, escrow, the handover code, chat, disputes, ratings, the staff console, four-eyes approval, the audit trail, e-mail through a real mail service, encryption of identity documents.

## Right before you start (the person who runs the host does this)

1. `sh scripts/demo/seed.sh --demo-host --force` on the host, so the auctions end in minutes again and the demonstration data is fresh.
2. Then, on the laptop: `node scripts/demo/make-script.js` to rebuild this file with today's links.
3. The orders used in Features 3, 4, 5 and 7 are used up when you show them. Show each flow once; reseeding makes new ones.

