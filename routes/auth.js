const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const db = require('../config/db');

router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  try {
    const [rows] = await db.query('SELECT * FROM users WHERE email=?', [email]);
    if (!rows.length) return res.status(401).json({ error: 'Invalid email or password' });
    const user = rows[0];
    const match = await bcrypt.compare(password, user.password);
    if (!match) return res.status(401).json({ error: 'Invalid email or password' });
    if (user.status === 'banned') return res.status(403).json({ error: 'Your account has been banned' });
    if (user.role === 'hod' && !user.hod_approved) return res.status(403).json({ error: 'HOD account pending admin approval' });
    req.session.user = user;
    res.json({ success: true, user: { id: user.id, name: user.name, role: user.role, department: user.department, hod_approved: user.hod_approved } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

router.post('/register', async (req, res) => {
  const { name, email, password, phone } = req.body;
  try {
    const [existing] = await db.query('SELECT id FROM users WHERE email=?', [email]);
    if (existing.length) return res.status(400).json({ error: 'Email already registered' });
    const hashed = await bcrypt.hash(password, 10);
    await db.query('INSERT INTO users (name,email,password,phone,role,status) VALUES (?,?,?,?,"user","active")', [name, email, hashed, phone]);
    res.json({ success: true, message: 'Account created successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Registration failed' });
  }
});

router.post('/hod/register', async (req, res) => {
  const { name, email, password, phone, department, employee_id } = req.body;
  try {
    const [existing] = await db.query('SELECT id FROM users WHERE email=?', [email]);
    if (existing.length) return res.status(400).json({ error: 'Email already registered' });
    const hashed = await bcrypt.hash(password, 10);
    await db.query(
      'INSERT INTO users (name,email,password,phone,role,status,department,employee_id,hod_approved) VALUES (?,?,?,?,"hod","pending",?,?,0)',
      [name, email, hashed, phone, department, employee_id]
    );
    res.json({ success: true, message: 'HOD registration submitted. Awaiting admin approval.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Registration failed' });
  }
});

router.get('/me', (req, res) => {
  if (req.session.user) {
    const u = req.session.user;
    res.json({ loggedIn: true, user: { id: u.id, name: u.name, role: u.role, department: u.department, hod_approved: u.hod_approved } });
  } else {
    res.json({ loggedIn: false });
  }
});

router.post('/logout', (req, res) => {
  req.session.destroy();
  res.json({ success: true });
});

module.exports = router;