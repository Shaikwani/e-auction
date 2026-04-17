const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { isLoggedIn } = require('../middleware/auth');

async function syncAuctions() {
  const now = new Date();
  await db.query("UPDATE auctions SET status='active' WHERE status='scheduled' AND start_time<=?", [now]);
  const [toEnd] = await db.query("SELECT id FROM auctions WHERE status='active' AND end_time<=?", [now]);
  for (const a of toEnd) {
    const [[top]] = await db.query('SELECT * FROM bids WHERE auction_id=? ORDER BY amount DESC LIMIT 1', [a.id]);
    if (top) {
      await db.query("UPDATE auctions SET status='ended',winner_id=?,winning_bid=? WHERE id=?", [top.user_id, top.amount, a.id]);
      await db.query('UPDATE bids SET is_winning=0 WHERE auction_id=?', [a.id]);
      await db.query('UPDATE bids SET is_winning=1 WHERE id=?', [top.id]);
      const [[already]] = await db.query('SELECT id FROM notifications WHERE auction_id=? AND type="winner"', [a.id]);
      if (!already) {
        await db.query('INSERT INTO notifications (user_id,title,message,type,auction_id) VALUES (?,?,?,?,?)',
          [top.user_id, 'You Won!', `Your bid of ₹${top.amount} won. Contact admin for payment.`, 'winner', a.id]);
        const [[pe]] = await db.query('SELECT id FROM payments WHERE auction_id=?', [a.id]);
        if (!pe) await db.query('INSERT INTO payments (auction_id,user_id,amount) VALUES (?,?,?)', [a.id, top.user_id, top.amount]);
      }
    } else {
      await db.query("UPDATE auctions SET status='ended' WHERE id=?", [a.id]);
    }
  }
}

router.get('/', async (req, res) => {
  await syncAuctions();
  const { search, category, status } = req.query;
  let q = `SELECT a.*,i.title,i.description,i.image1,i.condition_status,i.department,c.name as category_name,u.name as hod_name
    FROM auctions a JOIN items i ON a.item_id=i.id LEFT JOIN categories c ON i.category_id=c.id JOIN users u ON i.hod_id=u.id WHERE 1=1`;
  const params = [];
  if (status && ['scheduled','active','ended'].includes(status)) { q += ' AND a.status=?'; params.push(status); }
  else q += " AND a.status IN ('scheduled','active','ended')";
  if (search) { q += ' AND i.title LIKE ?'; params.push(`%${search}%`); }
  if (category) { q += ' AND i.category_id=?'; params.push(category); }
  q += " ORDER BY FIELD(a.status,'active','scheduled','ended'), a.end_time ASC";
  const [auctions] = await db.query(q, params);
  const [categories] = await db.query('SELECT * FROM categories');
  res.json({ auctions, categories });
});

router.get('/:id', async (req, res) => {
  await syncAuctions();
  const [[auction]] = await db.query(
    `SELECT a.*,i.title,i.description,i.image1,i.image2,i.image3,i.condition_status,i.base_price,i.quantity,i.department,
     c.name as category_name,u.name as hod_name,w.name as winner_name
     FROM auctions a JOIN items i ON a.item_id=i.id LEFT JOIN categories c ON i.category_id=c.id
     JOIN users u ON i.hod_id=u.id LEFT JOIN users w ON a.winner_id=w.id WHERE a.id=?`, [req.params.id]
  );
  if (!auction) return res.status(404).json({ error: 'Auction not found' });
  const [bids] = await db.query('SELECT b.*,u.name as bidder_name FROM bids b JOIN users u ON b.user_id=u.id WHERE b.auction_id=? ORDER BY b.amount DESC', [req.params.id]);
  let isWatching = false, userBid = null;
  if (req.session.user) {
    const [[w]] = await db.query('SELECT id FROM watchlist WHERE user_id=? AND auction_id=?', [req.session.user.id, req.params.id]);
    isWatching = !!w;
    const [[ub]] = await db.query('SELECT MAX(amount) as amount FROM bids WHERE auction_id=? AND user_id=?', [req.params.id, req.session.user.id]);
    userBid = ub?.amount || null;
  }
  res.json({ auction, bids, isWatching, userBid });
});

router.post('/:id/bid', isLoggedIn, async (req, res) => {
  if (req.session.user.role !== 'user') return res.status(403).json({ error: 'Only users can bid' });
  await syncAuctions();
  const { amount } = req.body;
  const [[auction]] = await db.query('SELECT * FROM auctions WHERE id=?', [req.params.id]);
  if (!auction || auction.status !== 'active') return res.status(400).json({ error: 'Auction is not active' });
  const minBid = parseFloat(auction.current_price) + parseFloat(auction.min_increment);
  if (parseFloat(amount) < minBid) return res.status(400).json({ error: `Minimum bid is ₹${minBid.toFixed(2)}` });
  await db.query('INSERT INTO bids (auction_id,user_id,amount) VALUES (?,?,?)', [req.params.id, req.session.user.id, amount]);
  await db.query('UPDATE auctions SET current_price=? WHERE id=?', [amount, req.params.id]);
  const [[prev]] = await db.query('SELECT user_id FROM bids WHERE auction_id=? AND user_id!=? ORDER BY amount DESC LIMIT 1', [req.params.id, req.session.user.id]);
  if (prev) {
    const [[it]] = await db.query('SELECT i.title FROM items i JOIN auctions a ON i.id=a.item_id WHERE a.id=?', [req.params.id]);
    await db.query('INSERT INTO notifications (user_id,title,message,type,auction_id) VALUES (?,?,?,?,?)',
      [prev.user_id, 'You were outbid!', `Someone bid ₹${amount} on "${it.title}". Bid again to stay in!`, 'bid', req.params.id]);
  }
  res.json({ success: true, message: `Bid of ₹${amount} placed!` });
});

router.post('/:id/watch', isLoggedIn, async (req, res) => {
  const [[ex]] = await db.query('SELECT id FROM watchlist WHERE user_id=? AND auction_id=?', [req.session.user.id, req.params.id]);
  if (ex) { await db.query('DELETE FROM watchlist WHERE user_id=? AND auction_id=?', [req.session.user.id, req.params.id]); res.json({ watching: false }); }
  else { await db.query('INSERT INTO watchlist (user_id,auction_id) VALUES (?,?)', [req.session.user.id, req.params.id]); res.json({ watching: true }); }
});

module.exports = router;