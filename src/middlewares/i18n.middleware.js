const EN_MESSAGES_BY_EXACT = {
  'Autentikasi diperlukan. Silakan login terlebih dahulu.': 'Authentication required. Please sign in first.',
  'Autentikasi diperlukan.': 'Authentication required.',
  'Sesi tidak valid atau telah berakhir. Silakan login kembali.':
    'Your session is invalid or has expired. Please sign in again.',
  'Akses ditolak. Anda tidak memiliki hak akses untuk fitur ini.':
    'Access denied. You do not have permission for this action.',
  'Header Idempotency-Key tidak valid (maksimal 128 karakter).':
    'Invalid Idempotency-Key header (maximum 128 characters).',
  'Idempotency-Key tidak dapat digunakan ulang untuk payload transaksi yang berbeda.':
    'Idempotency-Key cannot be reused with a different request payload.',
  'Permintaan dengan Idempotency-Key ini sedang diproses. Mohon tunggu sebentar.':
    'A request with this Idempotency-Key is currently being processed. Please wait.',
  'Permintaan dengan Idempotency-Key ini sedang diproses.':
    'A request with this Idempotency-Key is currently in progress.',
  'Nama lengkap minimal 2 karakter.': 'Full name must be at least 2 characters.',
  'Format alamat email tidak valid.': 'Invalid email address format.',
  'Kata sandi minimal 6 karakter.': 'Password must be at least 6 characters.',
  'Email sudah terdaftar. Silakan gunakan email lain atau login.':
    'Email is already registered. Please use another email or sign in.',
  'Email dan kata sandi wajib diisi.': 'Email and password are required.',
  'Email atau kata sandi salah.': 'Incorrect email or password.',
  'Akun pengguna tidak ditemukan.': 'User account not found.',
  'Sesi pengguna tidak valid.': 'Invalid user session.',
  'Kode voucher wajib diisi.': 'Promo code is required.',
  'Kode promo tidak ditemukan atau sudah tidak aktif.':
    'Promo code was not found or is no longer active.',
  'Kode promo telah kedaluwarsa.': 'This promo code has expired.',
  'Keranjang belanja tidak boleh kosong.': 'Shopping bag cannot be empty.',
  'Metode pembayaran wajib dipilih.': 'Please select a payment method.',
  'Alamat lengkap pengiriman wajib diisi.': 'Complete shipping address is required.',
  'Jumlah kuantitas produk tidak valid.': 'Invalid product quantity.',
  'Pesanan tidak ditemukan.': 'Order not found.',
  'Anda tidak memiliki akses ke pesanan ini.': 'You do not have access to this order.',
  'Pesanan yang telah dibatalkan tidak dapat diproses.': 'Cancelled orders cannot be processed.',
  'Pesanan yang telah dibatalkan tidak dapat dibayar.': 'Cancelled orders cannot be paid.',
  'Hanya pesanan berstatus dikirim (Shipped) yang dapat dikonfirmasi selesai.':
    'Only shipped orders can be confirmed as received.',
  'Pesanan yang sudah dibayar hanya dapat dibatalkan melalui Admin.':
    'Paid orders can only be cancelled by an Administrator.',
  'Status pembayaran tidak valid.': 'Invalid payment status.',
  'Status pengiriman tidak valid.': 'Invalid shipping status.',
  'Masukkan Nomor Pesanan atau Nomor Resi untuk melacak paket.':
    'Please enter an Order Number or Tracking Number to track your package.',
  'Pesanan yang dibatalkan tidak dapat disimulasikan pengirimannya.':
    'Cancelled orders cannot simulate shipment progress.',
  'Payload webhook tidak lengkap.': 'Incomplete webhook payload.',
  'Signature webhook tidak valid.': 'Invalid webhook signature.',
  'Pesanan pada webhook tidak ditemukan.': 'Order referenced in webhook was not found.',
  'Produk tidak ditemukan.': 'Product not found.',
  'Nama produk wajib diisi.': 'Product name is required.',
  'Kategori produk tidak valid.': 'Invalid product category.',
  'Harga produk harus berupa angka valid.': 'Product price must be a valid number.',
  'Stok produk tidak boleh negatif.': 'Product stock cannot be negative.',
  'SKU sudah digunakan oleh produk lain.': 'SKU is already used by another product.',
  'Sesi pembayaran Snap berhasil dibuat.': 'Snap payment session created.',
  'Status transaksi pembayaran berhasil diperbarui.': 'Payment transaction status updated.',
  'Notifikasi webhook pembayaran diterima.': 'Payment webhook notification received.',
  'Pesanan berhasil dibuat.': 'Order placed successfully.',
  'Pembayaran berhasil dikonfirmasi.': 'Payment confirmed successfully.',
  'Terima kasih! Pesanan telah dikonfirmasi diterima.':
    'Thank you! Your order has been marked as received.',
  'Pesanan berhasil dibatalkan dan stok telah dikembalikan.':
    'Order cancelled and product stock has been restored.',
  'Status pesanan berhasil diperbarui.': 'Order status updated.',
  'Produk baru berhasil ditambahkan.': 'New product created successfully.',
  'Data produk berhasil diperbarui.': 'Product updated successfully.',
  'Produk berhasil dihapus.': 'Product deleted successfully.',
  'Terjadi kesalahan internal pada server.': 'An internal server error occurred.',
  'Terjadi kesalahan pada server.': 'A server error occurred.',
};

function translateMessageToEn(msg, code) {
  if (!msg || typeof msg !== 'string') return msg;
  if (EN_MESSAGES_BY_EXACT[msg]) return EN_MESSAGES_BY_EXACT[msg];

  if (msg.startsWith('Endpoint tidak ditemukan: ')) {
    return msg.replace('Endpoint tidak ditemukan: ', 'Endpoint not found: ');
  }

  const stockMatch = msg.match(/^Stok produk "(.+)" tidak mencukupi \(tersisa (\d+)\)\.$/);
  if (stockMatch) {
    return `Insufficient stock for "${stockMatch[1]}" (${stockMatch[2]} left).`;
  }

  const unavailMatch = msg.match(/^Produk "(.+)" tidak tersedia saat ini\.$/);
  if (unavailMatch) {
    return `Product "${unavailMatch[1]}" is currently unavailable.`;
  }

  const minPurchaseMatch = msg.match(/^Minimum belanja untuk kode (.+) adalah Rp (.+)\.$/);
  if (minPurchaseMatch) {
    return `Minimum purchase for code ${minPurchaseMatch[1]} is Rp ${minPurchaseMatch[2]}.`;
  }

  const trackMatch = msg.match(/^Nomor Pesanan atau Resi "(.+)" tidak ditemukan/);
  if (trackMatch) {
    return `Order or Tracking Number "${trackMatch[1]}" was not found. Please check the code and try again.`;
  }

  const voucherApplied = msg.match(/^Kode promo (.+) berhasil diterapkan\.$/);
  if (voucherApplied) {
    return `Promo code ${voucherApplied[1]} applied successfully.`;
  }

  if (code === 'UNAUTHORIZED') return 'Authentication required. Please sign in.';
  if (code === 'FORBIDDEN') return 'Access denied.';
  return msg;
}

function localizeResponseMiddleware(req, res, next) {
  const acceptLang = String(req.get('Accept-Language') || '').toLowerCase();
  const isEnglish = acceptLang.startsWith('en');
  if (!isEnglish) return next();

  const origJson = res.json.bind(res);
  res.json = (body) => {
    if (body && typeof body === 'object' && typeof body.message === 'string') {
      body = {
        ...body,
        message: translateMessageToEn(body.message, body.code),
      };
    }
    return origJson(body);
  };

  return next();
}

module.exports = {
  localizeResponseMiddleware,
};
