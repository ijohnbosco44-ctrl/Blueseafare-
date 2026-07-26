const express = require('express');
const db = require('../db/db');
const config = require('../config');
const { requireAuth } = require('../middleware/auth');
const router = express.Router();

router.get('/dashboard', requireAuth, (req, res) => {
  const userId = req.session.user.id;
  const account = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);

  const myProducts = db.prepare('SELECT * FROM products WHERE seller_id = ? ORDER BY created_at DESC').all(userId);

  const sellerStats = db.prepare(`
    SELECT COUNT(*) AS sales, COALESCE(SUM(seller_earnings_cents), 0) AS earnings, COALESCE(SUM(platform_fee_cents), 0) AS fees_paid
    FROM orders WHERE seller_id = ? AND status = 'paid'
  `).get(userId);

  const recentSales = db.prepare(`
    SELECT orders.*, products.title FROM orders
    JOIN products ON products.id = orders.product_id
    WHERE orders.seller_id = ? ORDER BY orders.created_at DESC LIMIT 10
  `).all(userId);

  const affiliateStats = db.prepare(`
    SELECT COUNT(*) AS conversions, COALESCE(SUM(affiliate_net_cents), 0) AS earnings, COALESCE(SUM(affiliate_platform_fee_cents), 0) AS fees_paid
    FROM orders WHERE affiliate_id = ? AND status = 'paid'
  `).get(userId);

  const myLinks = db.prepare(`
    SELECT affiliate_links.*, products.title, products.slug
    FROM affiliate_links JOIN products ON products.id = affiliate_links.product_id
    WHERE affiliate_id = ? ORDER BY affiliate_links.created_at DESC
  `).all(userId);

  const payouts = db.prepare('SELECT * FROM payout_requests WHERE user_id = ? ORDER BY created_at DESC').all(userId);

  res.render('dashboard/index', {
    account, config, myProducts, sellerStats, recentSales, affiliateStats, myLinks, payouts
  });
});

router.post('/dashboard/payout', requireAuth, (req, res) => {
  const { role } = req.body;
  const userId = req.session.user.id;

  let amount = 0;
  if (role === 'seller') {
    const row = db.prepare(`SELECT COALESCE(SUM(seller_earnings_cents),0) AS total FROM orders WHERE seller_id = ? AND status = 'paid'`).get(userId);
    const alreadyRequested = db.prepare(`SELECT COALESCE(SUM(amount_cents),0) AS total FROM payout_requests WHERE user_id = ? AND role = 'seller'`).get(userId);
    amount = row.total - alreadyRequested.total;
  } else if (role === 'affiliate') {
    const row = db.prepare(`SELECT COALESCE(SUM(affiliate_net_cents),0) AS total FROM orders WHERE affiliate_id = ? AND status = 'paid'`).get(userId);
    const alreadyRequested = db.prepare(`SELECT COALESCE(SUM(amount_cents),0) AS total FROM payout_requests WHERE user_id = ? AND role = 'affiliate'`).get(userId);
    amount = row.total - alreadyRequested.total;
  }

  if (amount > 0) {
    db.prepare('INSERT INTO payout_requests (user_id, amount_cents, role) VALUES (?, ?, ?)').run(userId, amount, role);
  }

  res.redirect('/dashboard');
});

module.exports = router;
