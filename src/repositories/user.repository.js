const db = require('../config/database');

const userRepository = {
  async findByEmail(email, executor = db) {
    return executor.get('SELECT * FROM users WHERE LOWER(email) = LOWER(?)', [email]);
  },

  async findById(id, executor = db) {
    return executor.get(
      `SELECT id, name, email, phone, address, city, postal_code AS postalCode,
              role, created_at AS createdAt, updated_at AS updatedAt
       FROM users WHERE id = ?`,
      [id]
    );
  },

  async findAll(executor = db) {
    return executor.query(
      `SELECT u.id, u.name, u.email, u.phone, u.city, u.role,
              u.created_at AS createdAt,
              COUNT(o.id) AS orderCount,
              COALESCE(SUM(CASE WHEN o.payment_status = 'Paid' THEN o.grand_total ELSE 0 END), 0) AS totalSpent
       FROM users u
       LEFT JOIN orders o ON o.user_id = u.id
       GROUP BY u.id
       ORDER BY u.created_at DESC`
    );
  },

  async create({ name, email, passwordHash, phone = null, role = 'customer' }, executor = db) {
    const res = await executor.run(
      `INSERT INTO users (name, email, password_hash, phone, role)
       VALUES (?, ?, ?, ?, ?)`,
      [name, email.toLowerCase().trim(), passwordHash, phone, role]
    );
    return this.findById(res.insertId, executor);
  },

  async updateProfile(id, { name, phone, address, city, postalCode }, executor = db) {
    await executor.run(
      `UPDATE users
       SET name = ?, phone = ?, address = ?, city = ?, postal_code = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [name, phone || null, address || null, city || null, postalCode || null, id]
    );
    return this.findById(id, executor);
  },
};

module.exports = userRepository;
