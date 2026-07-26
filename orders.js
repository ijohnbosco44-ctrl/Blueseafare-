const express = require('express');
const crypto = require('crypto');
const db = require('../db/db');
const config = require('../config');
const router = express.Router();

// Checkout page
router.get('/checkout/:productId', (req, res) => {
  const product = db.prepare(`
    SELECT products.*, users.name AS seller_name
    FROM products JOIN users ON users.id = products.seller_id
    WHERE products.id = ?
  `).get(req.params.productId);
  if (!product) return res.status(404).render('404');

  res.render('checkout', { product, refCode: req.session.refCode || null, error: null });
});

// Process checkout
router.post('/checkout/:productId', (req, res) => {
  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.productId);
  if (!product) return res.status(404).render('404');

  const { buyer_name, buyer_email } = req.body;
  if (!buyer_email) {
    return res.render('checkout', { product, refCode: req.session.refCode || null, error: 'Email is required.' });
  }

  const seller = db.prepare('SELECT * FROM users WHERE id = ?').get(product.seller_id);

  let affiliateLinkId = null;
  let affiliateId = null;
  let commissionCents = 0;
  let affiliatePlatformFeeCents = 0;
  let affiliateNetCents = 0;

  const refCode = req.session.refCode;
  if (refCode && product.affiliate_enabled) {
    const link = db.prepare('SELECT * FROM affiliate_links WHERE code = ? AND product_id = ?').get(refCode, product.id);
    if (link) {
      affiliateLinkId = link.id;
      affiliateId = link.affiliate_id;
      commissionCents = Math.round(product.price_cents * (product.commission_percent / 100));

      // Blueseafare platform fee: 10% of the affiliate's commission on the free
      // plan, 0% on pro plan (config.fees).
      const affiliate = db.prepare('SELECT plan FROM users WHERE id = ?').get(affiliateId);
      const affiliateFeePercent = affiliate && affiliate.plan === 'pro' ? config.fees.proPlanCommissionPercent : config.fees.freePlanCommissionPercent;
      affiliatePlatformFeeCents = Math.round(commissionCents * (affiliateFeePercent / 100));
      affiliateNetCents = commissionCents - affiliatePlatformFeeCents;
    }
  }

  // Blueseafare platform fee: 10% of the sale on the free plan, 0% on pro plan.
  const sellerFeePercent = seller && seller.plan === 'pro' ? config.fees.proPlanCommissionPercent : config.fees.freePlanCommissionPercent;
  const platformFeeCents = Math.round(product.price_cents * (sellerFeePercent / 100));

  const sellerEarnings = product.price_cents - commissionCents - platformFeeCents;

  /* ============================================================
     PAYMENT INTEGRATION POINT
     ------------------------------------------------------------
     This is where you plug in real payments. Right now the app
     runs in DEMO MODE: it marks the order "paid" immediately so
     you can test the full flow (checkout -> commission -> download).

     To go live with STRIPE:
       1. npm install stripe
       2. Create a Checkout Session here with product.price_cents,
          success_url pointing to /order/success/:orderId, and
          cancel_url back to /checkout/:productId.
       3. Insert the order with status 'pending' BEFORE redirecting
          to Stripe, storing the Stripe session id as payment_ref.
       4. Add a webhook route (POST /webhooks/stripe) that listens
          for 'checkout.session.completed' and updates the matching
          order's status to 'paid' using payment_ref.

     To go live with PAYSTACK:
       1. npm install axios (or use fetch)
       2. Call Paystack's /transaction/initialize endpoint with
          product.price_cents (Paystack expects amount in kobo),
          buyer_email, and a callback_url of /order/verify/:orderId.
       3. Insert the order as 'pending', store the Paystack
          reference as payment_ref, redirect the buyer to the
          authorization_url Paystack returns.
       4. On /order/verify/:orderId, call Paystack's /transaction/verify
          endpoint and update the order to 'paid' if verified.

     In both cases: only release the product download link and only
     count commissions/earnings toward payout AFTER status = 'paid'.
     ============================================================ */

  const DEMO_MODE = true; // flip to false once real payment code above is wired in

  const info = db.prepare(`
    INSERT INTO orders (product_id, seller_id, buyer_name, buyer_email, amount_cents, affiliate_link_id, affiliate_id, commission_cents, platform_fee_cents, affiliate_platform_fee_cents, affiliate_net_cents, seller_earnings_cents, status, payment_ref, payment_provider)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    product.id, product.seller_id, buyer_name || '', buyer_email.toLowerCase().trim(),
    product.price_cents, affiliateLinkId, affiliateId, commissionCents, platformFeeCents, affiliatePlatformFeeCents, affiliateNetCents, sellerEarnings,
    DEMO_MODE ? 'paid' : 'pending',
    crypto.randomBytes(8).toString('hex'),
    'demo'
  );

  delete req.session.refCode;

  if (DEMO_MODE) {
    return res.redirect(`/order/success/${info.lastInsertRowid}`);
  }
  // In real mode you'd redirect to the Stripe/Paystack hosted checkout URL instead.
  res.redirect(`/order/success/${info.lastInsertRowid}`);
});

router.get('/order/success/:orderId', (req, res) => {
  const order = db.prepare(`
    SELECT orders.*, products.title, products.file_path, products.file_original_name
    FROM orders JOIN products ON products.id = orders.product_id
    WHERE orders.id = ?
  `).get(req.params.orderId);
  if (!order) return res.status(404).render('404');
  res.render('order-success', { order });
});

module.exports = router;
