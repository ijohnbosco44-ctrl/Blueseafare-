const express = require('express');
const multer = require('multer');
const path = require('path');
const crypto = require('crypto');
const db = require('../db/db');
const { requireRegistrationPaid } = require('../middleware/auth');
const router = express.Router();

function slugify(text) {
  const base = text.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  return `${base}-${crypto.randomBytes(3).toString('hex')}`;
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    if (file.fieldname === 'cover_image') cb(null, path.join(__dirname, '..', 'public', 'uploads', 'covers'));
    else cb(null, path.join(__dirname, '..', 'public', 'uploads', 'files'));
  },
  filename: (req, file, cb) => {
    const unique = crypto.randomBytes(8).toString('hex');
    cb(null, `${unique}-${file.originalname.replace(/[^a-zA-Z0-9.\-_]/g, '_')}`);
  }
});
const upload = multer({ storage, limits: { fileSize: 200 * 1024 * 1024 } });

// Browse all products
router.get('/', (req, res) => {
  const products = db.prepare(`
    SELECT products.*, users.name AS seller_name
    FROM products JOIN users ON users.id = products.seller_id
    WHERE products.status = 'active'
    ORDER BY products.created_at DESC
  `).all();
  res.render('home', { products });
});

// New product form
router.get('/products/new', requireRegistrationPaid, (req, res) => {
  res.render('product-new', { error: null });
});

router.post('/products/new', requireRegistrationPaid, upload.fields([
  { name: 'cover_image', maxCount: 1 },
  { name: 'product_file', maxCount: 1 }
]), (req, res) => {
  const { title, description, price, affiliate_enabled, commission_percent } = req.body;
  const files = req.files;

  if (!title || !price || !files || !files.product_file) {
    return res.render('product-new', { error: 'Title, price, and a product file are required.' });
  }

  const priceCents = Math.round(parseFloat(price) * 100);
  if (isNaN(priceCents) || priceCents <= 0) {
    return res.render('product-new', { error: 'Please enter a valid price.' });
  }

  const slug = slugify(title);
  const coverPath = files.cover_image ? `/uploads/covers/${files.cover_image[0].filename}` : null;
  const filePath = `/uploads/files/${files.product_file[0].filename}`;
  const affEnabled = affiliate_enabled === 'on' ? 1 : 0;
  let commission = parseInt(commission_percent, 10) || 0;
  if (commission < 0) commission = 0;
  if (commission > 90) commission = 90;

  db.prepare(`
    INSERT INTO products (seller_id, title, slug, description, price_cents, cover_image, file_path, file_original_name, affiliate_enabled, commission_percent)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(req.session.user.id, title.trim(), slug, description || '', priceCents, coverPath, filePath, files.product_file[0].originalname, affEnabled, commission);

  res.redirect('/dashboard');
});

// Product detail page. ?ref=CODE tracks affiliate clicks.
router.get('/p/:slug', (req, res) => {
  const product = db.prepare(`
    SELECT products.*, users.name AS seller_name
    FROM products JOIN users ON users.id = products.seller_id
    WHERE slug = ?
  `).get(req.params.slug);

  if (!product) return res.status(404).render('404');

  let refCode = req.query.ref || null;
  let affiliateLink = null;

  if (refCode) {
    affiliateLink = db.prepare('SELECT * FROM affiliate_links WHERE code = ? AND product_id = ?').get(refCode, product.id);
    if (affiliateLink) {
      db.prepare('UPDATE affiliate_links SET clicks = clicks + 1 WHERE id = ?').run(affiliateLink.id);
      // Remember the referral for this browser session through checkout
      req.session.refCode = refCode;
    }
  }

  res.render('product', { product, refCode: req.session.refCode || null });
});

module.exports = router;
