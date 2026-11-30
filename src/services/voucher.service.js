const voucherRepository = require('../repositories/voucher.repository');
const { AppError } = require('../utils/response');

const voucherService = {
  async listActiveVouchers() {
    return voucherRepository.findAllActive();
  },

  async validateVoucher(code, subtotal, executor) {
    if (!code || !String(code).trim()) {
      throw new AppError('Kode voucher wajib diisi.', 400, 'VOUCHER_EMPTY');
    }

    const voucher = await voucherRepository.findByCode(code, executor);
    if (!voucher || !voucher.is_active) {
      throw new AppError('Kode promo tidak ditemukan atau sudah tidak aktif.', 404, 'VOUCHER_INVALID');
    }

    if (voucher.expires_at && new Date(voucher.expires_at) < new Date()) {
      throw new AppError('Kode promo telah kedaluwarsa.', 400, 'VOUCHER_EXPIRED');
    }

    const numericSubtotal = Number(subtotal || 0);
    const minPurchase = Number(voucher.min_purchase || 0);
    if (numericSubtotal < minPurchase) {
      throw new AppError(
        `Minimum belanja untuk kode ${voucher.code} adalah Rp ${minPurchase.toLocaleString('id-ID')}.`,
        400,
        'VOUCHER_MIN_PURCHASE'
      );
    }

    let discountAmount = 0;
    if (voucher.discount_type === 'percentage') {
      discountAmount = Math.round((numericSubtotal * Number(voucher.discount_value)) / 100);
      if (voucher.max_discount !== null && discountAmount > Number(voucher.max_discount)) {
        discountAmount = Number(voucher.max_discount);
      }
    } else {
      discountAmount = Math.min(numericSubtotal, Number(voucher.discount_value));
    }

    return {
      code: voucher.code,
      description: voucher.description,
      discountType: voucher.discount_type,
      discountValue: Number(voucher.discount_value),
      discountAmount,
    };
  },
};

module.exports = voucherService;
