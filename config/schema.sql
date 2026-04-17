CREATE DATABASE IF NOT EXISTS eauction_db;
USE eauction_db;

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(150) UNIQUE NOT NULL,
  password VARCHAR(255) NOT NULL,
  phone VARCHAR(20),
  role ENUM('admin','hod','user') DEFAULT 'user',
  status ENUM('active','pending','banned') DEFAULT 'active',
  department VARCHAR(100),
  employee_id VARCHAR(50),
  hod_approved TINYINT(1) DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS categories (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  description TEXT
);

CREATE TABLE IF NOT EXISTS items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  hod_id INT NOT NULL,
  category_id INT,
  title VARCHAR(200) NOT NULL,
  description TEXT NOT NULL,
  condition_status ENUM('good','fair','damaged','refurbished') DEFAULT 'fair',
  base_price DECIMAL(10,2) NOT NULL,
  reserve_price DECIMAL(10,2),
  quantity INT DEFAULT 1,
  department VARCHAR(100),
  image1 VARCHAR(255),
  image2 VARCHAR(255),
  image3 VARCHAR(255),
  admin_status ENUM('pending','approved','rejected') DEFAULT 'pending',
  admin_note TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (hod_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS auctions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  item_id INT NOT NULL UNIQUE,
  scheduled_by INT NOT NULL,
  start_time DATETIME NOT NULL,
  end_time DATETIME NOT NULL,
  current_price DECIMAL(10,2) NOT NULL,
  min_increment DECIMAL(10,2) DEFAULT 50.00,
  status ENUM('scheduled','active','ended','cancelled') DEFAULT 'scheduled',
  winner_id INT,
  winning_bid DECIMAL(10,2),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE CASCADE,
  FOREIGN KEY (scheduled_by) REFERENCES users(id),
  FOREIGN KEY (winner_id) REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS bids (
  id INT AUTO_INCREMENT PRIMARY KEY,
  auction_id INT NOT NULL,
  user_id INT NOT NULL,
  amount DECIMAL(10,2) NOT NULL,
  is_winning TINYINT(1) DEFAULT 0,
  bid_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (auction_id) REFERENCES auctions(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS watchlist (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  auction_id INT NOT NULL,
  added_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY unique_watch (user_id, auction_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (auction_id) REFERENCES auctions(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS notifications (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  title VARCHAR(200) NOT NULL,
  message TEXT NOT NULL,
  type ENUM('bid','auction','item','system','winner') DEFAULT 'system',
  is_read TINYINT(1) DEFAULT 0,
  auction_id INT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (auction_id) REFERENCES auctions(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS payments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  auction_id INT NOT NULL,
  user_id INT NOT NULL,
  amount DECIMAL(10,2) NOT NULL,
  payment_method ENUM('cash','upi','bank_transfer','other') DEFAULT 'cash',
  payment_reference VARCHAR(255),
  payment_proof VARCHAR(255),
  status ENUM('pending','submitted','verified','failed') DEFAULT 'pending',
  admin_note TEXT,
  paid_at TIMESTAMP NULL,
  verified_at TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (auction_id) REFERENCES auctions(id),
  FOREIGN KEY (user_id) REFERENCES users(id)
);

-- Default admin (password: admin123)
INSERT INTO users (name,email,password,role,status,hod_approved)
VALUES ('System Admin','admin@college.edu',
'$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi',
'admin','active',1)
ON DUPLICATE KEY UPDATE id=id;

INSERT INTO categories (name,description) VALUES
('Laboratory Equipment','Scientific instruments and lab tools'),
('Furniture','Chairs, tables, benches, desks'),
('Electronics','Computers, projectors, monitors, printers'),
('Books & Stationery','Textbooks and reference materials'),
('Sports Equipment','Indoor and outdoor sports gear'),
('Office Equipment','File cabinets, copiers etc.'),
('Miscellaneous','Other uncategorized items')
ON DUPLICATE KEY UPDATE id=id;