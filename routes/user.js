const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { isLoggedIn } = require('../middleware/auth');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const storage = multer.diskStorage({
  destination: (req, file, cb) => { const d='public/images/payments'; if(!fs.existsSync(d))fs.mkdirSync(d,{recursive:true}); cb(null,d); },
  filename: (req, file, cb) => cb(null, `pay_${Date.now()}${path.extname(file.originalname)}`)
});
const upload = multer({ storage });

router.get('/profile', isLoggedIn, async (req, res) => {
  const [[user]] = await db.query('SELECT id,name,email,phone,role,status,department,created_at FROM users WHERE id=?', [req.session.user.id]);
  res.json(user);
});

router.get('/bids', isLoggedIn, async (req, res) => {
  const [bids] = await db.query(
    `SELECT b.*,a.status as auction_status,a.end_time,a.winner_id,a.current_price,a.id as auction_id,i.title,i.image1
     FROM bids b JOIN auctions a ON b.auction_id=a.id JOIN items i ON a.item_id=i.id
     WHERE b.user_id=? ORDER BY b.bid_time DESC`, [req.session.user.id]
  );
  const seen = {}; const unique = bids.filter(b => { if(seen[b.auction_id]) return false; seen[b.auction_id]=true; return true; });
  res.json(unique);
});

router.get('/watchlist', isLoggedIn, async (req, res) => {
  const [items] = await db.query(
    `SELECT w.*,a.id as auction_id,a.status,a.current_price,a.end_time,i.title,i.image1,i.condition_status
     FROM watchlist w JOIN auctions a ON w.auction_id=a.id JOIN items i ON a.item_id=i.id
     WHERE w.user_id=? ORDER BY w.added_at DESC`, [req.session.user.id]
  );
  res.json(items);
});

router.get('/notifications', isLoggedIn, async (req, res) => {
  const [notifs] = await db.query('SELECT * FROM notifications WHERE user_id=? ORDER BY created_at DESC', [req.session.user.id]);
  await db.query('UPDATE notifications SET is_read=1 WHERE user_id=?', [req.session.user.id]);
  res.json(notifs);
});

router.get('/notifications/count', isLoggedIn, async (req, res) => {
  const [[{ count }]] = await db.query('SELECT COUNT(*) as count FROM notifications WHERE user_id=? AND is_read=0', [req.session.user.id]);
  res.json({ count });
});

router.get('/won', isLoggedIn, async (req, res) => {
  const [won] = await db.query(
    `SELECT a.*,i.title,i.image1,p.id as payment_id,p.status as payment_status,p.amount as pay_amount
     FROM auctions a JOIN items i ON a.item_id=i.id LEFT JOIN payments p ON p.auction_id=a.id AND p.user_id=?
     WHERE a.winner_id=? AND a.status='ended'`, [req.session.user.id, req.session.user.id]
  );
  res.json(won);
});

router.post('/payment/:auction_id/submit', isLoggedIn, upload.single('payment_proof'), async (req, res) => {
  const { payment_method, payment_reference } = req.body;
  const proof = req.file ? '/images/payments/' + req.file.filename : null;
  await db.query(
    'UPDATE payments SET status="submitted",payment_method=?,payment_reference=?,payment_proof=?,paid_at=NOW() WHERE auction_id=? AND user_id=?',
    [payment_method, payment_reference, proof, req.params.auction_id, req.session.user.id]
  );
  res.json({ success: true });
});

module.exports = router;