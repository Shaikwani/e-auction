const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { isAdmin } = require('../middleware/auth');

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
          [top.user_id, 'You Won the Auction!', `Congratulations! Your bid of ₹${top.amount} won. Contact admin for payment and pickup.`, 'winner', a.id]);
        const [[pe]] = await db.query('SELECT id FROM payments WHERE auction_id=?', [a.id]);
        if (!pe) await db.query('INSERT INTO payments (auction_id,user_id,amount) VALUES (?,?,?)', [a.id, top.user_id, top.amount]);
      }
    } else {
      await db.query("UPDATE auctions SET status='ended' WHERE id=?", [a.id]);
    }
  }
}

router.get('/dashboard', isAdmin, async (req, res) => {
  await syncAuctions();
  const [[{ totalUsers }]] = await db.query('SELECT COUNT(*) as totalUsers FROM users WHERE role="user"');
  const [[{ totalHods }]] = await db.query('SELECT COUNT(*) as totalHods FROM users WHERE role="hod" AND hod_approved=1');
  const [[{ pendingHods }]] = await db.query('SELECT COUNT(*) as pendingHods FROM users WHERE role="hod" AND hod_approved=0 AND status!="banned"');
  const [[{ pendingItems }]] = await db.query('SELECT COUNT(*) as pendingItems FROM items WHERE admin_status="pending"');
  const [[{ activeAuctions }]] = await db.query('SELECT COUNT(*) as activeAuctions FROM auctions WHERE status="active"');
  const [[{ totalRevenue }]] = await db.query('SELECT COALESCE(SUM(amount),0) as totalRevenue FROM payments WHERE status="verified"');
  const [recentItems] = await db.query('SELECT i.*,u.name as hod_name,u.department FROM items i JOIN users u ON i.hod_id=u.id ORDER BY i.created_at DESC LIMIT 6');
  const [recentBids] = await db.query('SELECT b.*,u.name as bidder,it.title FROM bids b JOIN users u ON b.user_id=u.id JOIN auctions a ON b.auction_id=a.id JOIN items it ON a.item_id=it.id ORDER BY b.bid_time DESC LIMIT 6');
  res.json({ totalUsers, totalHods, pendingHods, pendingItems, activeAuctions, totalRevenue, recentItems, recentBids });
});

router.get('/hods', isAdmin, async (req, res) => {
  const [hods] = await db.query('SELECT * FROM users WHERE role="hod" ORDER BY created_at DESC');
  res.json(hods);
});
router.post('/hods/:id/approve', isAdmin, async (req, res) => {
  await db.query('UPDATE users SET hod_approved=1,status="active" WHERE id=?', [req.params.id]);
  res.json({ success: true });
});
router.post('/hods/:id/reject', isAdmin, async (req, res) => {
  await db.query('UPDATE users SET hod_approved=0,status="banned" WHERE id=?', [req.params.id]);
  res.json({ success: true });
});

router.get('/items', isAdmin, async (req, res) => {
  const filter = req.query.status || 'pending';
  const [items] = await db.query(
    'SELECT i.*,u.name as hod_name,u.department,u.email as hod_email,c.name as category_name FROM items i JOIN users u ON i.hod_id=u.id LEFT JOIN categories c ON i.category_id=c.id WHERE i.admin_status=? ORDER BY i.created_at DESC',
    [filter]
  );
  res.json(items);
});
router.post('/items/:id/approve', isAdmin, async (req, res) => {
  await db.query('UPDATE items SET admin_status="approved",admin_note=? WHERE id=?', [req.body.note || 'Approved', req.params.id]);
  res.json({ success: true });
});
router.post('/items/:id/reject', isAdmin, async (req, res) => {
  await db.query('UPDATE items SET admin_status="rejected",admin_note=? WHERE id=?', [req.body.note, req.params.id]);
  res.json({ success: true });
});

router.get('/auctions', isAdmin, async (req, res) => {
  await syncAuctions();
  const [auctions] = await db.query(
    'SELECT a.*,i.title,i.base_price,u.name as hod_name,w.name as winner_name FROM auctions a JOIN items i ON a.item_id=i.id JOIN users u ON i.hod_id=u.id LEFT JOIN users w ON a.winner_id=w.id ORDER BY a.created_at DESC'
  );
  const [approvedItems] = await db.query(
    'SELECT i.* FROM items i WHERE i.admin_status="approved" AND i.id NOT IN (SELECT item_id FROM auctions)'
  );
  res.json({ auctions, approvedItems });
});
router.post('/auctions/schedule', isAdmin, async (req, res) => {
  const { item_id, start_time, end_time, min_increment } = req.body;
  const [[item]] = await db.query('SELECT base_price FROM items WHERE id=?', [item_id]);
  await db.query('INSERT INTO auctions (item_id,scheduled_by,start_time,end_time,current_price,min_increment,status) VALUES (?,?,?,?,?,?,?)',
    [item_id, req.session.user.id, start_time, end_time, item.base_price, min_increment || 50, 'scheduled']);
  res.json({ success: true });
});
router.post('/auctions/:id/cancel', isAdmin, async (req, res) => {
  await db.query('UPDATE auctions SET status="cancelled" WHERE id=?', [req.params.id]);
  res.json({ success: true });
});
router.post('/auctions/sync', isAdmin, async (req, res) => {
  await syncAuctions();
  res.json({ success: true });
});

router.get('/users', isAdmin, async (req, res) => {
  const [users] = await db.query('SELECT * FROM users WHERE role="user" ORDER BY created_at DESC');
  res.json(users);
});
router.post('/users/:id/ban', isAdmin, async (req, res) => {
  await db.query('UPDATE users SET status="banned" WHERE id=?', [req.params.id]);
  res.json({ success: true });
});
router.post('/users/:id/unban', isAdmin, async (req, res) => {
  await db.query('UPDATE users SET status="active" WHERE id=?', [req.params.id]);
  res.json({ success: true });
});

router.get('/payments', isAdmin, async (req, res) => {
  const [payments] = await db.query(
    'SELECT p.*,u.name as winner_name,u.email,i.title FROM payments p JOIN users u ON p.user_id=u.id JOIN auctions a ON p.auction_id=a.id JOIN items i ON a.item_id=i.id ORDER BY p.created_at DESC'
  );
  res.json(payments);
});
router.post('/payments/:id/verify', isAdmin, async (req, res) => {
  await db.query('UPDATE payments SET status="verified",admin_note=?,verified_at=NOW() WHERE id=?', [req.body.note || 'Verified', req.params.id]);
  res.json({ success: true });
});

module.exports = router;