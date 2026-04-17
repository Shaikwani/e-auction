require('dotenv').config();
const express = require('express');
const session = require('express-session');
const cors = require('cors');
const path = require('path');

const app = express();

app.use(cors({ origin: true, credentials: true }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

app.use(session({
  secret: process.env.SESSION_SECRET || 'eauction_secret_2024',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 1000 * 60 * 60 * 24 }
}));

// API Routes
app.use('/api/auth',     require('./routes/auth'));
app.use('/api/admin',    require('./routes/admin'));
app.use('/api/hod',      require('./routes/hod'));
app.use('/api/auctions', require('./routes/auctions'));
app.use('/api/user',     require('./routes/user'));

// Serve HTML pages
app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'public/index.html')));
app.get('*', (req, res) => {
  const file = path.join(__dirname, 'public/pages', req.path.replace('/','') + '.html');
  const fs = require('fs');
  if (fs.existsSync(file)) res.sendFile(file);
  else res.sendFile(path.join(__dirname, 'public/pages/auctions.html'));
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`E-Auction running at http://localhost:${PORT}`));