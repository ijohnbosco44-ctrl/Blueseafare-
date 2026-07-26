const express = require('express');
const crypto = require('crypto');
const db = require('../db/db');
const { requireRegistrationPaid } = require('../middleware/auth');
const router = express.Router();

// Browse products open for affiliate promotion
router.get('/affiliates/browse', requireRegistrationPaid, (req, res) => {
  const products = db.prepare(`
    SELECT products.*, users.name AS seller_name
    FROM products JOIN users ON users.id = products.seller_id
    WHERE products.affiliate_enabled = 1 AND products.status = 'active'
    ORDER BY products.created_at DESC
  `).all();

  const myLinks = db.prepare(`
    SELECT product_id, code FROM affiliate_links WHERE affiliate_id = ?
  `).all(req.session.user.id);
  const linkMap = {};
  myLinks.forEach(l => linkMap[l.product_id] = l.code);

  res.render('dashboard/affiliate-browse', { products, linkMap });
});

// Generate (or fetch existing) affiliate link for a product
router.post('/affiliates/generate/:productId', requireRegistrationPaid, (req, res) => {
  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.productId);
  if (!product || !product.affiliate_enabled) {
    return res.redirect('/affiliates/browse');
  }

  const existing = db.prepare('SELECT * FROM affiliate_links WHERE product_id = ? AND affiliate_id = ?')
    .get(product.id, req.session.user.id);

  if (!existing) {
    const code = crypto.randomBytes(5).toString('hex');
    db.prepare('INSERT INTO affiliate_links (product_id, affiliate_id, code) VALUES (?, ?, ?)')
      .run(product.id, req.session.user.id, code);
  }

  res.redirect('/affiliates/browse');
});

module.exports = router;
