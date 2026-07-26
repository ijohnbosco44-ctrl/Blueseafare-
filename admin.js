const express = require('express');
const db = require('../db/db');
const { requireAdmin } = require('../middleware/auth');
const router = express.Router();

router.get('/admin/payments', requireAdmin, (req, res) => {
  const pending = db.prepare(`
    SELECT payment_verifications.*, users.name AS user_name, users.email AS user_email
    FROM payment_verifications JOIN users ON users.id = payment_verifications.user_id
    WHERE payment_verifications.status = 'pending'
    ORDER BY payment_verifications.created_at ASC
  `).all();

  const recent = db.prepare(`
    SELECT payment_verifications.*, users.name AS user_name, users.email AS user_email
    FROM payment_verifications JOIN users ON users.id = payment_verifications.user_id
    WHERE payment_verifications.status != 'pending'
    ORDER BY payment_verifications.verified_at DESC LIMIT 20
  `).all();

  res.render('admin/payments', { pending, recent });
});

router.post('/admin/payments/:id/verify', requireAdmin, (req, res) => {
  const record = db.prepare('SELECT * FROM payment_verifications WHERE id = ?').get(req.params.id);
  if (!record || record.status !== 'pending') return res.redirect('/admin/payments');

  db.prepare(`UPDATE payment_verifications SET status = 'verified', verified_at = CURRENT_TIMESTAMP WHERE id = ?`).run(record.id);

  if (record.type === 'registration') {
    db.prepare('UPDATE users SET registration_paid = 1 WHERE id = ?').run(record.user_id);
  } else if (record.type === 'pro_upgrade') {
    db.prepare(`UPDATE users SET plan = 'pro' WHERE id = ?`).run(record.user_id);
  }

  res.redirect('/admin/payments');
});

router.post('/admin/payments/:id/reject', requireAdmin, (req, res) => {
  db.prepare(`UPDATE payment_verifications SET status = 'rejected', verified_at = CURRENT_TIMESTAMP WHERE id = ? AND status = 'pending'`)
    .run(req.params.id);
  res.redirect('/admin/payments');
});

module.exports = router;
