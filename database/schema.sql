-- ============================================================================
-- KAINÈA Regional Heritage Textile E-Commerce Platform
-- Database Schema (MySQL 8.0+ / MariaDB 10.6+ - Normalized 3NF)
-- ============================================================================

CREATE DATABASE IF NOT EXISTS kainea_ecommerce
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE kainea_ecommerce;

-- ----------------------------------------------------------------------------
-- 1. USERS TABLE (Authentication, Profile, & Role-Based Access Control)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  phone VARCHAR(30) DEFAULT NULL,
  address TEXT DEFAULT NULL,
  city VARCHAR(100) DEFAULT NULL,
  postal_code VARCHAR(20) DEFAULT NULL,
  role ENUM('customer', 'admin') NOT NULL DEFAULT 'customer',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_users_role (role)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 2. CATEGORIES TABLE (Curated Product Collections)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS categories (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(80) NOT NULL,
  slug VARCHAR(80) NOT NULL UNIQUE,
  pillar_title VARCHAR(100) DEFAULT NULL,
  description TEXT DEFAULT NULL,
  image_url VARCHAR(255) DEFAULT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 3. PRODUCTS TABLE (Catalog, Inventory, Cultural Provenance, & Variants)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS products (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  category_id INT UNSIGNED NOT NULL,
  sku VARCHAR(40) NOT NULL UNIQUE,
  name VARCHAR(160) NOT NULL,
  slug VARCHAR(180) NOT NULL UNIQUE,
  origin_region VARCHAR(120) DEFAULT 'Nusa Tenggara Timur',
  weaving_type VARCHAR(120) DEFAULT 'Tenun Ikat Tradisional',
  material VARCHAR(160) DEFAULT '100% Handwoven Cotton & Natural Dye',
  price BIGINT UNSIGNED NOT NULL,
  stock INT UNSIGNED NOT NULL DEFAULT 0,
  sizes_json JSON DEFAULT NULL COMMENT 'Available garment sizes, e.g. ["S","M","L","XL"]',
  image_url LONGTEXT DEFAULT NULL,
  gallery_json JSON DEFAULT NULL COMMENT 'Additional product photography paths',
  description TEXT DEFAULT NULL,
  care_instructions TEXT DEFAULT NULL,
  is_featured TINYINT(1) NOT NULL DEFAULT 0,
  status ENUM('active', 'draft', 'archived') NOT NULL DEFAULT 'active',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_products_category
    FOREIGN KEY (category_id) REFERENCES categories(id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  INDEX idx_products_category_status (category_id, status),
  INDEX idx_products_price (price)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 4. VOUCHERS TABLE (Promotional Discounts)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS vouchers (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(40) NOT NULL UNIQUE,
  description VARCHAR(200) NOT NULL,
  discount_type ENUM('percentage', 'fixed') NOT NULL,
  discount_value BIGINT UNSIGNED NOT NULL,
  min_purchase BIGINT UNSIGNED NOT NULL DEFAULT 0,
  max_discount BIGINT UNSIGNED DEFAULT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  expires_at DATETIME DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 5. ORDERS TABLE (Checkout Header, Payment & Fulfillment State Machine)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS orders (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  order_number VARCHAR(40) NOT NULL UNIQUE,
  user_id INT UNSIGNED NOT NULL,
  recipient_name VARCHAR(120) NOT NULL,
  recipient_email VARCHAR(160) NOT NULL,
  recipient_phone VARCHAR(30) DEFAULT NULL,
  delivery_method ENUM('Delivery', 'Pickup') NOT NULL DEFAULT 'Delivery',
  shipping_address TEXT DEFAULT NULL,
  shipping_city VARCHAR(100) DEFAULT NULL,
  shipping_postal_code VARCHAR(20) DEFAULT NULL,
  courier_name VARCHAR(80) DEFAULT 'Pickup',
  tracking_number VARCHAR(60) DEFAULT NULL,
  shipping_cost BIGINT UNSIGNED NOT NULL DEFAULT 0,
  subtotal BIGINT UNSIGNED NOT NULL,
  discount_amount BIGINT UNSIGNED NOT NULL DEFAULT 0,
  voucher_code VARCHAR(40) DEFAULT NULL,
  grand_total BIGINT UNSIGNED NOT NULL,
  payment_method VARCHAR(60) NOT NULL,
  payment_status ENUM('Pending', 'Paid', 'Failed', 'Refunded') NOT NULL DEFAULT 'Pending',
  shipping_status ENUM('Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled') NOT NULL DEFAULT 'Pending',
  notes TEXT DEFAULT NULL,
  paid_at DATETIME DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_orders_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  INDEX idx_orders_user_created (user_id, created_at),
  INDEX idx_orders_status (payment_status, shipping_status)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 6. ORDER_ITEMS TABLE (Immutable Line-Item Snapshot per Order)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS order_items (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  order_id INT UNSIGNED NOT NULL,
  product_id INT UNSIGNED DEFAULT NULL,
  product_name VARCHAR(160) NOT NULL,
  product_sku VARCHAR(40) NOT NULL,
  product_image LONGTEXT DEFAULT NULL,
  selected_size VARCHAR(20) NOT NULL DEFAULT 'All Size',
  unit_price BIGINT UNSIGNED NOT NULL,
  quantity INT UNSIGNED NOT NULL,
  line_total BIGINT UNSIGNED NOT NULL,
  CONSTRAINT fk_order_items_order
    FOREIGN KEY (order_id) REFERENCES orders(id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_order_items_product
    FOREIGN KEY (product_id) REFERENCES products(id)
    ON UPDATE CASCADE ON DELETE SET NULL,
  INDEX idx_order_items_order (order_id)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 7. SHIPMENT_EVENTS TABLE (Real-Time Courier & Package Tracking Checkpoints)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS shipment_events (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  order_id INT UNSIGNED NOT NULL,
  stage_code VARCHAR(40) NOT NULL,
  title VARCHAR(140) NOT NULL,
  description TEXT NOT NULL,
  location VARCHAR(140) NOT NULL,
  courier_note VARCHAR(160) DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_shipment_events_order
    FOREIGN KEY (order_id) REFERENCES orders(id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  INDEX idx_shipment_events_order (order_id, created_at)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 8. IDEMPOTENCY_KEYS TABLE (At-Most-Once Transactional Request Deduplication)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS idempotency_keys (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  scope_key VARCHAR(80) NOT NULL,
  idempotency_key VARCHAR(128) NOT NULL,
  method VARCHAR(10) NOT NULL,
  endpoint_path VARCHAR(180) NOT NULL,
  request_hash VARCHAR(64) NOT NULL,
  status ENUM('PROCESSING', 'COMPLETED') NOT NULL DEFAULT 'PROCESSING',
  response_status INT DEFAULT NULL,
  response_body LONGTEXT DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at DATETIME NOT NULL,
  UNIQUE KEY uq_idempotency_scope_key (scope_key, idempotency_key),
  INDEX idx_idempotency_expires (expires_at)
) ENGINE=InnoDB;
