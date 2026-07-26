# Blueseafare

A multi-vendor marketplace for selling ebooks and digital products, with a built-in affiliate program, a free/pro plan split, and a producer payout flow.

## What's included

- **Accounts** — one login for everyone; each user can be a seller, an affiliate, or both.
- **Selling** — upload a cover image + the actual file, set a price, and optionally open the product to affiliates with a commission percentage.
- **Affiliate program** — any activated user can browse affiliate-enabled products and generate a unique referral link (`/p/product-slug?ref=CODE`). Clicks are tracked, and commission is split automatically on every sale through that link.
- **Free / Pro plans** —
  - **Free plan** (default): Blueseafare takes **10%** of every sale and every affiliate commission.
  - **Pro plan**: a one-time ₦10,000 upgrade fee, after which Blueseafare takes **0%** — the seller/affiliate keeps everything.
- **Registration fee** — new accounts must pay a one-time ₦1,500 fee before they can list products or generate affiliate links. This is enforced by the `requireRegistrationPaid` middleware on those routes.
- **Producer payout & verification** — the platform owner's identity and Opay account are set in `config.js` / `.env`. Payments (registration fee and pro upgrade) are collected via manual bank transfer, then verified in a private `/admin/payments` panel only the configured admin account can reach.
- **Checkout** for buyers runs in demo mode (instantly marks sales as paid) so the buyer → affiliate → seller → platform-fee flow is fully testable today.

## Important: how payment verification actually works right now

No code — mine or anyone else's — can make money "automatically" land in a bank account without a licensed payment processor (Paystack, Flutterwave, or a business API from Opay itself), which requires its own signup and KYC. So this build ships with the **honest, working version** of what's possible without that:

1. A user submits ₦1,500 (registration) or ₦10,000 (pro upgrade) by bank transfer to the account configured below.
2. They type in the transaction reference/narration and submit it.
3. It appears as "pending" in `/admin/payments` — visible only to the account whose email matches `ADMIN_EMAIL` in `.env`.
4. You check your Opay account, confirm the transfer landed, and tap **Verify**. That instantly flips the user's `registration_paid` flag or `plan` to `pro`.

This is a common, legitimate pattern for small platforms without a merchant account yet — but it is manual, not automatic, and it relies on you actually checking your bank balance before verifying. Be aware that reusing a real transaction reference (e.g. from someone else's payment) is a known abuse vector for this pattern — treat any suspicious "reference" case-by-case.

**If you want real automatic verification**, sign up for Paystack or Flutterwave (both settle to Nigerian bank accounts, including many Opay accounts), and swap the manual submission form in `routes/billing.js` for their hosted checkout + webhook confirmation — the same pattern already sketched for buyer checkout in `routes/orders.js`.

## Configuration

Your identity and payout details live in `config.js`, populated from `.env`:

```
PRODUCER_NAME=Okafor Johnbosco Ifechukwu
PRODUCER_BANK_NAME=Opay
PRODUCER_ACCOUNT_NUMBER=7047087188
ADMIN_EMAIL=you@example.com   # <-- set this to the email you register on Blueseafare with
```

**Set `ADMIN_EMAIL` before you register your own account** — it's what grants access to `/admin/payments`. Nobody else can reach that page.

## Getting started (local)

```bash
cd blueseafare
cp .env.example .env      # fill in ADMIN_EMAIL and a random SESSION_SECRET
npm install
npm start
```

Visit `http://localhost:3000`. Register your own account first (using the email you put in `ADMIN_EMAIL`), then you'll see the **Admin** link in the nav to verify payments as they come in.

## Getting a real public link (deployment)

I can't host this myself — here's the fastest path to a live URL:

1. Push this folder to a GitHub repo.
2. Go to [render.com](https://render.com) (or Railway, or Fly.io) → "New Web Service" → connect the repo.
3. Build command: `npm install`. Start command: `npm start`.
4. Add your `.env` values (`SESSION_SECRET`, `ADMIN_EMAIL`, `PRODUCER_*`) as environment variables in the dashboard — don't commit real secrets to the repo.
5. Deploy. Render gives you a `https://your-app.onrender.com` link within a couple of minutes.

Note: the SQLite database and uploaded files live on local disk, which most free hosting tiers wipe on redeploy. Fine for testing; for anything real, move to a hosted Postgres database and S3-style file storage before relying on it.

## Project structure

```
config.js               Producer identity, admin email, fee amounts — single source of truth
server.js                App entry point, session setup, route mounting
db/db.js                 SQLite schema (users, products, affiliate_links, orders, payout_requests, payment_verifications)
middleware/auth.js       requireAuth, requireRegistrationPaid, requireAdmin guards
routes/auth.js           Register / login / logout
routes/products.js       Browse, list new product, product detail + referral tracking
routes/affiliate.js      Browse affiliate-enabled products, generate referral links
routes/orders.js         Buyer checkout + platform fee calculation (free vs pro)
routes/billing.js        Registration-fee and pro-upgrade payment pages (manual reference submission)
routes/admin.js          Payment verification panel (admin-only)
routes/dashboard.js      Seller + affiliate stats, plan status, payout requests
views/                   EJS templates
public/                  CSS + uploaded product files/covers
```

## How the platform fee is calculated

- On every paid order, if the **seller** is on the free plan, Blueseafare's cut (`platform_fee_cents`) is 10% of the sale price; 0% if they're Pro.
- If the sale came through an affiliate link, and that **affiliate** is on the free plan, Blueseafare's cut (`affiliate_platform_fee_cents`) is 10% of their commission; 0% if they're Pro.
- Seller and affiliate plans are independent — one being Pro doesn't affect the other's fee.
- Dashboards sum these directly from paid orders, so there's no separate ledger to keep in sync.

## Before going live for real

- Wire up real payments for both buyer checkout and the registration/pro fees (see notes above).
- Move file uploads to cloud storage (e.g. S3) instead of local disk, and gate the download URL behind a purchase check.
- Add email delivery so buyers get their download link and pending-verification users get notified once approved.
- Add rate limiting / CAPTCHA on auth and billing routes.
- Use a hosted database instead of local SQLite once deployed somewhere with ephemeral disk.
