const db = require('../config/database');

const voucherRepository = {
  async findByCode(code, executor = db) {
    if (!code) return null;
    return executor.get('SELECT * FROM vouchers WHERE UPPER(code) = UPPER(?)', [code.trim()]);
  },

  async findAllActive(executor = db) {
    const rows = await executor.query(
      'SELECT * FROM vouchers WHERE is_active = 1 ORDER BY id ASC'
    );
    return rows.map((v) => ({
      id: Number(v.id),
      code: v.code,
      description: v.description,
      discountType: v.discount_type,
      discountValue: Number(v.discount_value),
      minPurchase: Number(v.min_purchase),
      maxDiscount: v.max_discount !== null ? Number(v.max_discount) : null,
      isActive: Boolean(v.is_active),
      expiresAt: v.expires_at,
    }));
  },
};

module.exports = voucherRepository;
