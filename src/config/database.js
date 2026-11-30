const fs = require('node:fs');
const path = require('node:path');
const env = require('./env');
const { hashPassword } = require('../utils/crypto');
const { INITIAL_CATEGORIES, INITIAL_VOUCHERS, INITIAL_PRODUCTS } = require('./seedData');

let mysqlPool = null;
let sqliteDb = null;
let initialized = false;

const SQLITE_SCHEMA = `
  PRAGMA foreign_keys = ON;
  PRAGMA journal_mode = WAL;

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    phone TEXT DEFAULT NULL,
    address TEXT DEFAULT NULL,
    city TEXT DEFAULT NULL,
    postal_code TEXT DEFAULT NULL,
    role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'admin')),
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    pillar_title TEXT DEFAULT NULL,
    description TEXT DEFAULT NULL,
    image_url TEXT DEFAULT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category_id INTEGER NOT NULL,
    sku TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    origin_region TEXT DEFAULT 'Nusa Tenggara Timur',
    weaving_type TEXT DEFAULT 'Tenun Ikat Tradisional',
    material TEXT DEFAULT '100% Handwoven Cotton & Natural Dye',
    price INTEGER NOT NULL,
    stock INTEGER NOT NULL DEFAULT 0,
    sizes_json TEXT DEFAULT '["All Size"]',
    image_url TEXT DEFAULT NULL,
    gallery_json TEXT DEFAULT '[]',
    description TEXT DEFAULT NULL,
    care_instructions TEXT DEFAULT NULL,
    is_featured INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'draft', 'archived')),
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (category_id) REFERENCES categories(id) ON UPDATE CASCADE ON DELETE RESTRICT
  );

  CREATE TABLE IF NOT EXISTS vouchers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT NOT NULL UNIQUE,
    description TEXT NOT NULL,
    discount_type TEXT NOT NULL CHECK (discount_type IN ('percentage', 'fixed')),
    discount_value INTEGER NOT NULL,
    min_purchase INTEGER NOT NULL DEFAULT 0,
    max_discount INTEGER DEFAULT NULL,
    is_active INTEGER NOT NULL DEFAULT 1,
    expires_at TEXT DEFAULT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_number TEXT NOT NULL UNIQUE,
    user_id INTEGER NOT NULL,
    recipient_name TEXT NOT NULL,
    recipient_email TEXT NOT NULL,
    recipient_phone TEXT DEFAULT NULL,
    delivery_method TEXT NOT NULL DEFAULT 'Delivery' CHECK (delivery_method IN ('Delivery', 'Pickup')),
    shipping_address TEXT DEFAULT NULL,
    shipping_city TEXT DEFAULT NULL,
    shipping_postal_code TEXT DEFAULT NULL,
    courier_name TEXT DEFAULT 'Pickup',
    tracking_number TEXT DEFAULT NULL,
    shipping_cost INTEGER NOT NULL DEFAULT 0,
    subtotal INTEGER NOT NULL,
    discount_amount INTEGER NOT NULL DEFAULT 0,
    voucher_code TEXT DEFAULT NULL,
    grand_total INTEGER NOT NULL,
    payment_method TEXT NOT NULL,
    payment_status TEXT NOT NULL DEFAULT 'Pending' CHECK (payment_status IN ('Pending', 'Paid', 'Failed', 'Refunded')),
    shipping_status TEXT NOT NULL DEFAULT 'Pending' CHECK (shipping_status IN ('Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled')),
    notes TEXT DEFAULT NULL,
    paid_at TEXT DEFAULT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT
  );

  CREATE TABLE IF NOT EXISTS order_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL,
    product_id INTEGER DEFAULT NULL,
    product_name TEXT NOT NULL,
    product_sku TEXT NOT NULL,
    product_image TEXT DEFAULT NULL,
    selected_size TEXT NOT NULL DEFAULT 'All Size',
    unit_price INTEGER NOT NULL,
    quantity INTEGER NOT NULL,
    line_total INTEGER NOT NULL,
    FOREIGN KEY (order_id) REFERENCES orders(id) ON UPDATE CASCADE ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id) ON UPDATE CASCADE ON DELETE SET NULL
  );

  CREATE TABLE IF NOT EXISTS shipment_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL,
    stage_code TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    location TEXT NOT NULL,
    courier_note TEXT DEFAULT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (order_id) REFERENCES orders(id) ON UPDATE CASCADE ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS idempotency_keys (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    scope_key TEXT NOT NULL,
    idempotency_key TEXT NOT NULL,
    method TEXT NOT NULL,
    endpoint_path TEXT NOT NULL,
    request_hash TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'PROCESSING' CHECK (status IN ('PROCESSING', 'COMPLETED')),
    response_status INTEGER DEFAULT NULL,
    response_body TEXT DEFAULT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    expires_at TEXT NOT NULL,
    UNIQUE (scope_key, idempotency_key)
  );
`;

function createSqliteExecutor(conn) {
  return {
    driver: 'sqlite',
    async query(sql, params = []) {
      const stmt = conn.prepare(sql);
      return stmt.all(...params);
    },
    async get(sql, params = []) {
      const stmt = conn.prepare(sql);
      return stmt.get(...params) || null;
    },
    async run(sql, params = []) {
      const stmt = conn.prepare(sql);
      const info = stmt.run(...params);
      return {
        insertId: Number(info.lastInsertRowid || 0),
        affectedRows: Number(info.changes || 0),
      };
    },
  };
}

function createMysqlExecutor(poolOrConn) {
  return {
    driver: 'mysql',
    async query(sql, params = []) {
      const [rows] = await poolOrConn.execute(sql, params);
      return rows;
    },
    async get(sql, params = []) {
      const [rows] = await poolOrConn.execute(sql, params);
      return rows[0] || null;
    },
    async run(sql, params = []) {
      const [result] = await poolOrConn.execute(sql, params);
      return {
        insertId: Number(result.insertId || 0),
        affectedRows: Number(result.affectedRows || 0),
      };
    },
  };
}

async function seedDatabaseIfNeeded(executor) {
  const userCountRow = await executor.get('SELECT COUNT(*) AS cnt FROM users');
  if (Number(userCountRow?.cnt || 0) === 0) {
    const adminHash = hashPassword('Admin123!');
    const customerHash = hashPassword('Customer123!');

    await executor.run(
      `INSERT INTO users (name, email, password_hash, phone, address, city, postal_code, role)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        'KAINÈA Curator Admin',
        'admin@kainea.id',
        adminHash,
        '081234567890',
        'KAINÈA Atelier, Jl. Kemang Raya No. 18',
        'Jakarta Selatan',
        '12730',
        'admin',
      ]
    );

    await executor.run(
      `INSERT INTO users (name, email, password_hash, phone, address, city, postal_code, role)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        'Nadia Larasati',
        'customer@kainea.id',
        customerHash,
        '081398765432',
        'Jl. Senopati Dalam No. 42, Kebayoran Baru',
        'Jakarta Selatan',
        '12190',
        'customer',
      ]
    );
  }

  const catCountRow = await executor.get('SELECT COUNT(*) AS cnt FROM categories');
  if (Number(catCountRow?.cnt || 0) === 0) {
    for (const cat of INITIAL_CATEGORIES) {
      await executor.run(
        `INSERT INTO categories (id, name, slug, pillar_title, description, image_url, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [cat.id, cat.name, cat.slug, cat.pillar_title, cat.description, cat.image_url, cat.sort_order]
      );
    }
  }

  for (const v of INITIAL_VOUCHERS) {
    const existingV = await executor.get('SELECT id FROM vouchers WHERE code = ?', [v.code]);
    if (!existingV) {
      await executor.run(
        `INSERT INTO vouchers (code, description, discount_type, discount_value, min_purchase, max_discount, is_active)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [v.code, v.description, v.discount_type, v.discount_value, v.min_purchase, v.max_discount, v.is_active]
      );
    }
  }

  const productCountRow = await executor.get('SELECT COUNT(*) AS cnt FROM products');
  if (Number(productCountRow?.cnt || 0) === 0) {
    for (const p of INITIAL_PRODUCTS) {
      await executor.run(
        `INSERT INTO products (
          category_id, sku, name, slug, origin_region, weaving_type, material,
          price, stock, sizes_json, image_url, gallery_json, description,
          care_instructions, is_featured, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          p.category_id,
          p.sku,
          p.name,
          p.slug,
          p.origin_region,
          p.weaving_type,
          p.material,
          p.price,
          p.stock,
          JSON.stringify(p.sizes),
          p.image_url,
          JSON.stringify(p.gallery),
          p.description,
          p.care_instructions,
          p.is_featured,
          p.status,
        ]
      );
    }

    // Seed one sample historical order for Nadia so Admin & Customer dashboards showcase live order data
    const customer = await executor.get('SELECT * FROM users WHERE email = ?', ['customer@kainea.id']);
    const sampleProduct = await executor.get('SELECT * FROM products WHERE sku = ?', ['KNA-WMN-001']);
    if (customer && sampleProduct) {
      const shippingCost = 20000;
      const subtotal = Number(sampleProduct.price);
      const grandTotal = subtotal + shippingCost;
      const orderRes = await executor.run(
        `INSERT INTO orders (
          order_number, user_id, recipient_name, recipient_email, recipient_phone,
          delivery_method, shipping_address, shipping_city, shipping_postal_code,
          courier_name, tracking_number, shipping_cost, subtotal, discount_amount, voucher_code,
          grand_total, payment_method, payment_status, shipping_status, paid_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`,
        [
          'KNA-20261101-1001',
          customer.id,
          customer.name,
          customer.email,
          customer.phone,
          'Delivery',
          customer.address,
          customer.city,
          customer.postal_code,
          'SiCepat BEST',
          'SCP-20261101889',
          shippingCost,
          subtotal,
          0,
          null,
          grandTotal,
          'QRIS',
          'Paid',
          'Shipped',
        ]
      );

      const sampleEvents = [
        [
          orderRes.insertId,
          'ORDER_CREATED',
          'Pesanan Dibuat',
          'Pesanan Anda berhasil tercatat di sistem KAINÈA.',
          'Sistem Online KAINÈA',
          null,
        ],
        [
          orderRes.insertId,
          'PAYMENT_CONFIRMED',
          'Pembayaran Diterima & Dikemas',
          'Pembayaran QRIS terverifikasi. Produk sedang melewati pemeriksaan kualitas (QC) dan pengemasan di butik.',
          'KAINÈA Atelier, Kemang - Jakarta Selatan',
          null,
        ],
        [
          orderRes.insertId,
          'MANIFESTED',
          'Diserahkan ke Kurir SiCepat BEST',
          'Paket telah dijemput oleh kurir dan nomor resi SCP-20261101889 telah diterbitkan.',
          'Gerai SiCepat Mampang, Jakarta Selatan',
          'Resi: SCP-20261101889',
        ],
        [
          orderRes.insertId,
          'IN_TRANSIT',
          'Paket Dalam Perjalanan',
          'Paket sedang diproses di fasilitas sortir utama dan segera diantar ke alamat tujuan.',
          'Sorting Hub Kebayoran, Jakarta Selatan',
          'Estimasi tiba hari ini',
        ],
      ];

      for (const ev of sampleEvents) {
        await executor.run(
          `INSERT INTO shipment_events (order_id, stage_code, title, description, location, courier_note)
           VALUES (?, ?, ?, ?, ?, ?)`,
          ev
        );
      }

      await executor.run(
        `INSERT INTO order_items (
          order_id, product_id, product_name, product_sku, product_image,
          selected_size, unit_price, quantity, line_total
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          orderRes.insertId,
          sampleProduct.id,
          sampleProduct.name,
          sampleProduct.sku,
          sampleProduct.image_url,
          'M',
          subtotal,
          1,
          subtotal,
        ]
      );
    }
  }
}

async function initDatabase() {
  if (initialized) return;

  if (env.dbDriver === 'mysql') {
    // eslint-disable-next-line global-require
    const mysql = require('mysql2/promise');
    mysqlPool = mysql.createPool({
      host: env.mysql.host,
      port: env.mysql.port,
      user: env.mysql.user,
      password: env.mysql.password,
      database: env.mysql.database,
      waitForConnections: true,
      connectionLimit: env.mysql.connectionLimit,
      queueLimit: 0,
    });
    const executor = createMysqlExecutor(mysqlPool);
    await executor.run(`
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
      ) ENGINE=InnoDB
    `);
    await seedDatabaseIfNeeded(executor);
  } else {
    // Built-in Node 22+ SQLite driver
    // eslint-disable-next-line global-require
    const { DatabaseSync } = require('node:sqlite');
    if (env.sqlitePath !== ':memory:') {
      fs.mkdirSync(path.dirname(env.sqlitePath), { recursive: true });
    }
    sqliteDb = new DatabaseSync(env.sqlitePath);
    sqliteDb.exec(SQLITE_SCHEMA);
    // Seamless column migration for pre-existing local SQLite files
    const orderCols = sqliteDb.prepare('PRAGMA table_info(orders)').all();
    if (!orderCols.some((c) => c.name === 'tracking_number')) {
      sqliteDb.exec('ALTER TABLE orders ADD COLUMN tracking_number TEXT DEFAULT NULL;');
    }
    const executor = createSqliteExecutor(sqliteDb);
    await seedDatabaseIfNeeded(executor);
  }

  initialized = true;
}

function getExecutor() {
  if (!initialized) {
    throw new Error('Database has not been initialized. Call initDatabase() first.');
  }
  if (env.dbDriver === 'mysql') {
    return createMysqlExecutor(mysqlPool);
  }
  return createSqliteExecutor(sqliteDb);
}

const db = {
  init: initDatabase,
  get driver() {
    return env.dbDriver;
  },
  async query(sql, params = []) {
    return getExecutor().query(sql, params);
  },
  async get(sql, params = []) {
    return getExecutor().get(sql, params);
  },
  async run(sql, params = []) {
    return getExecutor().run(sql, params);
  },
  async transaction(workFn) {
    if (!initialized) await initDatabase();

    if (env.dbDriver === 'mysql') {
      const conn = await mysqlPool.getConnection();
      try {
        await conn.beginTransaction();
        const txExecutor = createMysqlExecutor(conn);
        const result = await workFn(txExecutor);
        await conn.commit();
        return result;
      } catch (err) {
        await conn.rollback();
        throw err;
      } finally {
        conn.release();
      }
    }

    sqliteDb.exec('BEGIN IMMEDIATE');
    try {
      const txExecutor = createSqliteExecutor(sqliteDb);
      const result = await workFn(txExecutor);
      sqliteDb.exec('COMMIT');
      return result;
    } catch (err) {
      sqliteDb.exec('ROLLBACK');
      throw err;
    }
  },
  async close() {
    if (mysqlPool) {
      await mysqlPool.end();
      mysqlPool = null;
    }
    if (sqliteDb) {
      sqliteDb.close();
      sqliteDb = null;
    }
    initialized = false;
  },
};

module.exports = db;
