const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { isHOD } = require('../middleware/auth');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = 'public/images/items';
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => cb(null, `item_${Date.now()}_${Math.round(Math.random()*9999)}${path.extname(file.originalname)}`)
});
const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 } });

router.get('/dashboard', isHOD, async (req, res) => {
  const id = req.session.user.id;
  const [[{ totalItems }]] = await db.query('SELECT COUNT(*) as totalItems FROM items WHERE hod_id=?', [id]);
  const [[{ pendingItems }]] = await db.query('SELECT COUNT(*) as pendingItems FROM items WHERE hod_id=? AND admin_status="pending"', [id]);
  const [[{ approvedItems }]] = await db.query('SELECT COUNT(*) as approvedItems FROM items WHERE hod_id=? AND admin_status="approved"', [id]);
  const [[{ auctionedItems }]] = await db.query('SELECT COUNT(*) as auctionedItems FROM items i JOIN auctions a ON i.id=a.item_id WHERE i.hod_id=?', [id]);
  const [recentItems] = await db.query(
    'SELECT i.*,c.name as category_name,a.status as auction_status,a.current_price,a.id as auction_id FROM items i LEFT JOIN categories c ON i.category_id=c.id LEFT JOIN auctions a ON i.id=a.item_id WHERE i.hod_id=? ORDER BY i.created_at DESC LIMIT 10', [id]
  );
  res.json({ totalItems, pendingItems, approvedItems, auctionedItems, recentItems });
});

router.get('/items', isHOD, async (req, res) => {
  const [items] = await db.query(
    'SELECT i.*,c.name as category_name,a.status as auction_status,a.current_price,a.end_time,a.id as auction_id FROM items i LEFT JOIN categories c ON i.category_id=c.id LEFT JOIN auctions a ON i.id=a.item_id WHERE i.hod_id=? ORDER BY i.created_at DESC',
    [req.session.user.id]
  );
  res.json(items);
});

router.get('/categories', isHOD, async (req, res) => {
  const [cats] = await db.query('SELECT * FROM categories');
  res.json(cats);
});

router.post('/items', isHOD, upload.fields([{ name:'image1' },{ name:'image2' },{ name:'image3' }]), async (req, res) => {
  const { title, description, category_id, condition_status, base_price, reserve_price, quantity } = req.body;
  const image1 = req.files['image1'] ? '/images/items/' + req.files['image1'][0].filename : null;
  const image2 = req.files['image2'] ? '/images/items/' + req.files['image2'][0].filename : null;
  const image3 = req.files['image3'] ? '/images/items/' + req.files['image3'][0].filename : null;
  await db.query(
    'INSERT INTO items (hod_id,category_id,title,description,condition_status,base_price,reserve_price,quantity,department,image1,image2,image3) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
    [req.session.user.id, category_id, title, description, condition_status, base_price, reserve_price||null, quantity||1, req.session.user.department, image1, image2, image3]
  );
  res.json({ success: true, message: 'Item submitted for review' });
});

router.put('/items/:id', isHOD, upload.fields([{ name:'image1' },{ name:'image2' },{ name:'image3' }]), async (req, res) => {
  const [[item]] = await db.query('SELECT * FROM items WHERE id=? AND hod_id=?', [req.params.id, req.session.user.id]);
  if (!item || item.admin_status !== 'pending') return res.status(400).json({ error: 'Cannot edit this item' });
  const { title, description, category_id, condition_status, base_price, reserve_price, quantity } = req.body;
  const image1 = req.files['image1'] ? '/images/items/' + req.files['image1'][0].filename : item.image1;
  const image2 = req.files['image2'] ? '/images/items/' + req.files['image2'][0].filename : item.image2;
  const image3 = req.files['image3'] ? '/images/items/' + req.files['image3'][0].filename : item.image3;
  await db.query('UPDATE items SET title=?,description=?,category_id=?,condition_status=?,base_price=?,reserve_price=?,quantity=?,image1=?,image2=?,image3=? WHERE id=?',
    [title, description, category_id, condition_status, base_price, reserve_price||null, quantity, image1, image2, image3, req.params.id]);
  res.json({ success: true });
});

router.delete('/items/:id', isHOD, async (req, res) => {
  const [[item]] = await db.query('SELECT * FROM items WHERE id=? AND hod_id=?', [req.params.id, req.session.user.id]);
  if (!item || item.admin_status !== 'pending') return res.status(400).json({ error: 'Cannot delete this item' });
  await db.query('DELETE FROM items WHERE id=?', [req.params.id]);
  res.json({ success: true });
});

module.exports = router;