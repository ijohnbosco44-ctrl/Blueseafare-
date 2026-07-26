const express = require('express');
const db = require('../db/db');
const config = require('../config');
const { requireAuth } = require('../middleware/auth');
const router = express.Router();

router.get('/billing/registration-fee', requireAuth, (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.session.user.id);
  if (user.registration_paid) return res.redirect('/dashboard');

  const pending = db.prepare(`
    SELECT * FROM payment_verifications WHERE user_id = ? AND type = 'registration' ORDER BY created_at DESC LIMIT 1
  `).get(user.id);

  res.render('billing/registration-fee', { config, pending, error: null });
});

router.post('/billing/registration-fee', requireAuth, (req, res) => {
  const { reference } = req.body;
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.session.user.id);

  if (user.registration_paid) return res.redirect('/dashboard');
  if (!reference || reference.trim().length < 3) {
    const pending = db.prepare(`SELECT * FROM payment_verifications WHERE user_id = ? AND type = 'registration' ORDER BY created_at DESC LIMIT 1`).get(user.id);
    return res.render('billing/registration-fee', { config, pending, error: 'Please enter the transaction reference or narration you used for the transfer.' });
  }

  db.prepare(`
    INSERT INTO payment_verifications (user_id, type, amount_naira, reference, status)
    VALUES (?, 'registration', ?, ?, 'pending')
  `).run(user.id, config.fees.registrationFeeNaira, reference.trim());

  res.redirect('/billing/registration-fee');
});

router.get('/billing/pro-upgrade', requireAuth, (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.session.user.id);
  if (!user.registration_paid) return res.redirect('/billing/registration-fee');
  if (user.plan === 'pro') return res.redirect('/dashboard');

  const pending = db.prepare(`
    SELECT * FROM payment_verifications WHERE user_id = ? AND type = 'pro_upgrade' ORDER BY created_at DESC LIMIT 1
  `).get(user.id);

  res.render('billing/pro-upgrade', { config, pending, error: null });
});

router.post('/billing/pro-upgrade', requireAuth, (req, res) => {
  const { reference } = req.body;
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.session.user.id);

  if (!user.registration_paid) return res.redirect('/billing/registration-fee');
  if (user.plan === 'pro') return res.redirect('/dashboard');
  if (!reference || reference.trim().length < 3) {
    const pending = db.prepare(`SELECT * FROM payment_verifications WHERE user_id = ? AND type = 'pro_upgrade' ORDER BY created_at DESC LIMIT 1`).get(user.id);
    return res.render('billing/pro-upgrade', { config, pending, error: 'Please enter the transaction reference or narration you used for the transfer.' });
  }

  db.prepare(`
    INSERT INTO payment_verifications (user_id, type, amount_naira, reference, status)
    VALUES (?, 'pro_upgrade', ?, ?, 'pending')
  `).run(user.id, config.fees.proUpgradeFeeNaira, reference.trim());

  res.redirect('/billing/pro-upgrade');
});

module.exports = router;
