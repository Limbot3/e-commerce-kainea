const productService = require('../services/product.service');
const voucherService = require('../services/voucher.service');
const { sendSuccess, asyncHandler } = require('../utils/response');

const productController = {
  listCategories: asyncHandler(async (_req, res) => {
    const categories = await productService.listCategories();
    return sendSuccess(res, categories, 'Daftar kategori berhasil dimuat.');
  }),

  listPublicProducts: asyncHandler(async (req, res) => {
    const products = await productService.listPublicProducts(req.query);
    return sendSuccess(res, products, 'Katalog produk berhasil dimuat.', 200, {
      count: products.length,
    });
  }),

  listAdminProducts: asyncHandler(async (req, res) => {
    const products = await productService.listAdminProducts(req.query);
    return sendSuccess(res, products, 'Seluruh data produk berhasil dimuat.', 200, {
      count: products.length,
    });
  }),

  getProductDetail: asyncHandler(async (req, res) => {
    const detail = await productService.getProductDetail(req.params.identifier);
    return sendSuccess(res, detail, 'Detail produk berhasil dimuat.');
  }),

  createProduct: asyncHandler(async (req, res) => {
    const created = await productService.createProduct(req.body);
    return sendSuccess(res, created, 'Produk baru berhasil ditambahkan.', 201);
  }),

  updateProduct: asyncHandler(async (req, res) => {
    const updated = await productService.updateProduct(req.params.id, req.body);
    return sendSuccess(res, updated, 'Data produk berhasil diperbarui.');
  }),

  deleteProduct: asyncHandler(async (req, res) => {
    const result = await productService.deleteProduct(req.params.id);
    return sendSuccess(res, result, 'Produk berhasil dihapus.');
  }),

  listVouchers: asyncHandler(async (_req, res) => {
    const vouchers = await voucherService.listActiveVouchers();
    return sendSuccess(res, vouchers, 'Daftar promo aktif berhasil dimuat.');
  }),

  validateVoucher: asyncHandler(async (req, res) => {
    const result = await voucherService.validateVoucher(req.body.code, req.body.subtotal);
    return sendSuccess(res, result, `Kode promo ${result.code} berhasil diterapkan.`);
  }),
};

module.exports = productController;
